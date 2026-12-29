import { L10n, isNullOrUndefined as isNOU, closest } from '@syncfusion/ej2-base';
import { SelectEventArgs, PopupEventArgs, FilteringEventArgs } from '@syncfusion/ej2-dropdowns';
import { HeadlessEditor } from '@syncfusion/ej2-headless-editor';
import { RichTextEditorUI } from '../../richtexteditor-ui/richtexteditor-ui';
import { EditorMentionPopup, EditorMentionPopupModel, MentionDataItem } from '../../base/renderer/editor-mention-popup';
import { defaultLocale } from '../../richtexteditor-ui/model/default-locale';
import { MentionSettingsModel } from '../../richtexteditor-ui/model/mention-settings-model';
import {
    MentionClickEventArgs, MentionFilteringEventArgs, MentionInsertedEventArgs, MentionSelectingEventArgs
} from '../../common/interface';
import * as events from '../../common/constant';

/** CSS class of a rendered mention (set by the Headless Editor node view). */
export const MENTION_CLASS: string = 'e-mention-node';
/** CSS class added to mentions whose user is listed in `unavailableIds`. */
export const MENTION_UNAVAILABLE_CLASS: string = 'e-mention-unavailable';

/**
 * Private replacement range captured from the Mention control.
 *
 * `triggerPos` is the ProseMirror position of the trigger character, derived
 * when the control activates (popup open / filtering) from the caret and the
 * control's query, then mapped through every later transaction, local or
 * remote. At selection time the control's current query decides the range end,
 * and `insertMention` re-validates the text (stale-range protection).
 *
 * @hidden
 */
export interface MentionSession {
    /** Text after the trigger character, as last reported by the Mention control. */
    query: string;
    /** ProseMirror position of the trigger character, mapped through later transactions. */
    triggerPos: number;
}

/**
 * Normalizes a query reported by the Mention control (the DOM may contain
 * non-breaking spaces where the document has normal spaces).
 *
 * @param {string} query - Raw query.
 * @returns {string} Normalized query.
 * @hidden
 */
export function normalizeQuery(query: string | null | undefined): string {
    return (query || '').replace(/\u00a0/g, ' ');
}

/** Minimal structural view of the ProseMirror state/view the module reads. */
interface PMStateLike {
    doc: {
        content: { size: number };
        textBetween(from: number, to: number, blockSeparator?: string, leafText?: string): string;
        resolve(pos: number): {
            parent: { type: { spec: { code?: boolean } } };
            marks(): { type: { name: string } }[];
        };
    };
    selection: { from: number; to: number; empty: boolean };
}

/**
 * Mention module of the Rich Text Editor.
 *
 * Responsibilities (see the architecture proposal):
 * - passes the application-provided data source to the existing Syncfusion
 *   Mention control (through `EditorMentionPopup`), which detects the trigger,
 *   extracts the query, filters and renders the popup;
 * - keeps a private range session from the control's query, mapped through
 *   ProseMirror transactions;
 * - maps the selected application record to `{ id, label, kind }` and inserts
 *   it with the Headless Editor `insertMention` command (never by DOM edits);
 * - remote search with debounce, cancellation and stale-response protection;
 * - `mentionInserted` / `mentionClick` events and unavailable-user rendering.
 *
 * It never reads collaboration Awareness or the collaboration provider.
 */
export class MentionModule {
    private parent: RichTextEditorUI;
    private popup: EditorMentionPopup | null = null;
    private L10n: L10n;
    private session: MentionSession | null = null;
    private transactionSubscription: { dispose: () => void } | null = null;
    private requestId: number = 0;
    private abortController: AbortController | null = null;
    private filterTimer: number | null = null;
    private clickHandler: (e: MouseEvent) => void;
    private keyHandler: (e: KeyboardEvent) => void;
    private isDestroyed: boolean = false;

    constructor(parent: RichTextEditorUI) {
        this.parent = parent;
        this.L10n = new L10n('richtexteditor-ui', defaultLocale, this.parent.locale);
        this.parent.on(events.initialEnd, this.render, this);
        this.parent.on(events.modelChanged, this.onPropertyChanged, this);
        this.parent.on(events.destroy, this.destroy, this);
        if (this.parent.inputElement && this.editor) {
            this.render();
        }
    }

    /**
     * The Headless Editor instance, or null before it is created.
     *
     * @returns {HeadlessEditor | null} The editor instance.
     */
    private get editor(): HeadlessEditor | null {
        return this.parent && this.parent.baseEditorCore ? this.parent.baseEditorCore.editor : null;
    }

    private get settings(): MentionSettingsModel {
        return this.parent.mentionSettings || {};
    }

    /**
     * Creates the suggestion popup and the editor listeners. Idempotent.
     *
     * @returns {void}
     * @hidden
     */
    public render(): void {
        if (this.popup || this.isDestroyed || !this.parent.inputElement) {
            return;
        }
        this.popup = new EditorMentionPopup(this.parent, this.parent.element.id + '_mention', this.parent.element as HTMLElement, this.buildModel());
        this.attachEditorListeners();
        this.refreshUnavailable();
    }

    private buildModel(): EditorMentionPopupModel {
        const settings: MentionSettingsModel = this.settings;
        const fields: MentionSettingsModel['fields'] = settings.fields || { text: 'text', value: 'value' };
        return {
            mentionChar: settings.mentionChar || '@',
            dataSource: (settings.dataSource || []) as MentionDataItem[],
            fields: { text: fields.text || 'text', value: fields.value || 'value', iconCss: fields.iconCss, groupBy: fields.groupBy },
            // The Headless command performs the replacement from the mapped
            // session range; restoring the popup-open selection would be stale.
            restoreSelectionOnSelect: false,
            requireLeadingSpace: true,
            allowSpaces: settings.allowSpaces !== false,
            itemTemplate: settings.itemTemplate || undefined,
            noRecordsTemplate: settings.noRecordsTemplate || this.L10n.getConstant('mentionNoRecords'),
            popupWidth: settings.popupWidth,
            popupHeight: settings.popupHeight,
            minLength: settings.minLength || 0,
            suggestionCount: settings.suggestionCount || 25,
            ignoreCase: true,
            filterType: settings.filterType || 'Contains',
            highlight: true,
            cssClass: 'e-rte-mention e-rte-ui-elements',
            beforePopupOpen: this.onBeforeOpen.bind(this),
            opened: this.onOpened.bind(this),
            filtering: this.onFiltering.bind(this),
            select: this.onSelect.bind(this)
        };
    }

    // ── Session (control-provided query, mapped ProseMirror range) ───────────

    private state(): PMStateLike | null {
        const editor: HeadlessEditor | null = this.editor;
        return editor ? (editor.integration.getState() as unknown as PMStateLike) : null;
    }

    /**
     * Records the query the Mention control reported and the caret after it.
     * The caret is converted from the DOM selection by the editor view
     * (ProseMirror keeps its selection in sync with the DOM selection).
     *
     * @param {string} query - Text after the trigger character.
     * @param {boolean} fresh - Whether this is a fresh activation of the popup.
     * @returns {void}
     */
    private captureSession(query: string, fresh: boolean): void {
        const state: PMStateLike | null = this.state();
        if (!state || !state.selection.empty) {
            if (fresh) {
                this.session = null;
            }
            return;
        }
        const char: string = this.settings.mentionChar || '@';
        const text: string = normalizeQuery(query);
        const caret: number = state.selection.to;
        const triggerPos: number = caret - char.length - text.length;
        if (triggerPos < 0 || state.doc.textBetween(triggerPos, caret, '\n', '\ufffc') !== char + text) {
            // A late (debounced) report that no longer matches the caret keeps
            // the mapped session; a fresh activation that cannot be verified clears it.
            if (fresh) {
                this.session = null;
            }
            return;
        }
        this.session = { query: text, triggerPos: triggerPos };
    }

    /**
     * The query currently reported by the Mention control. The control may
     * debounce its `filtering` event, so the latest query is read from the
     * control itself when the user selects.
     *
     * @returns {string | null} The query, or null when unavailable.
     */
    private controlQuery(): string | null {
        const mention: { queryString?: string | null } | null = this.popup
            ? (this.popup.mention as unknown as { queryString?: string | null }) : null;
        return mention && typeof mention.queryString === 'string' ? normalizeQuery(mention.queryString) : null;
    }

    /**
     * Whether the caret is somewhere a mention must not be inserted: read-only
     * editor, IME composition, code block, inline code or a link.
     *
     * @returns {boolean} True when the popup must not open.
     * @hidden
     */
    public isSuppressedContext(): boolean {
        const editor: HeadlessEditor | null = this.editor;
        if (!editor || this.parent.readOnly || !this.parent.enabled) {
            return true;
        }
        const view: { composing?: boolean } | null = editor.integration.getView
            ? (editor.integration.getView() as unknown as { composing?: boolean }) : null;
        if (view && view.composing) {
            return true;
        }
        const state: PMStateLike | null = this.state();
        if (!state) {
            return true;
        }
        const $pos: ReturnType<PMStateLike['doc']['resolve']> = state.doc.resolve(state.selection.from);
        if ($pos.parent.type.spec.code) {
            return true;
        }
        return $pos.marks().some((mark: { type: { name: string } }): boolean => mark.type.name === 'code' || mark.type.name === 'link');
    }

    private onBeforeOpen(args: PopupEventArgs): void {
        if (this.isSuppressedContext()) {
            args.cancel = true;
            this.session = null;
            return;
        }
        // Every popup opening is a fresh activation by the Mention control.
        const query: string | null = this.controlQuery();
        this.captureSession(query || '', true);
    }

    private onOpened(): void {
        // Popup accessible name (the control keeps its listbox ARIA wiring).
        const popupEl: HTMLElement | null = this.popup && this.popup.mention
            ? document.getElementById(this.popup.mention.element.id + '_popup') as HTMLElement : null;
        if (popupEl) {
            popupEl.setAttribute('aria-label', this.L10n.getConstant('mentionPopupLabel'));
        }
    }

    // ── Filtering: local by the control, remote through the app (debounced) ──

    private onFiltering(args: FilteringEventArgs): void {
        this.captureSession(args.text, false);
        if (this.isSuppressedContext()) {
            args.cancel = true;
            this.hidePopup();
            return;
        }
        const handler: unknown = this.settings.filtering;
        if (!handler) {
            return; // local filtering by the Mention control
        }
        // The application performs the search. Take over the update so a slow
        // response for an older query can never overwrite newer results.
        args.preventDefaultAction = true;
        const id: number = ++this.requestId;
        if (this.abortController) {
            this.abortController.abort();
        }
        this.abortController = typeof AbortController !== 'undefined' ? new AbortController() : null;
        const signal: AbortSignal | null = this.abortController ? this.abortController.signal : null;
        if (this.filterTimer !== null) {
            clearTimeout(this.filterTimer);
        }
        const delay: number = typeof this.settings.filteringDelay === 'number' ? Math.max(0, this.settings.filteringDelay) : 300;
        this.filterTimer = window.setTimeout((): void => {
            this.filterTimer = null;
            if (this.isDestroyed || id !== this.requestId) {
                return;
            }
            const eventArgs: MentionFilteringEventArgs = {
                text: args.text,
                signal: signal,
                updateData: (data: { [key: string]: Object }[]): void => {
                    if (this.isDestroyed || id !== this.requestId || (signal && signal.aborted)) {
                        return; // stale response
                    }
                    args.updateData(data as unknown as { [key: string]: Object }[]);
                },
                cancel: false
            };
            // ChildProperty events are invoked directly (same as slashCommandSettings.itemSelect).
            const filtering: Function = this.settings.filtering as unknown as Function;
            if (typeof filtering === 'function') {
                filtering.call(this.parent, eventArgs);
            }
        }, delay);
    }

    /**
     * Whether a response for `id` would still be applied. Exposed for tests.
     *
     * @param {number} id - Request id.
     * @returns {boolean} True when `id` is the latest request.
     * @hidden
     */
    public isCurrentRequest(id: number): boolean {
        return id === this.requestId;
    }

    // ── Selection → Headless insertMention ───────────────────────────────────

    private onSelect(args: SelectEventArgs): void {
        // Never let the Mention control insert DOM into the ProseMirror surface.
        args.cancel = true;
        const editor: HeadlessEditor | null = this.editor;
        const session: MentionSession | null = this.session;
        this.session = null;
        if (!editor || !session) {
            this.hidePopup();
            return;
        }
        const item: { [key: string]: Object } = (args.itemData || {}) as { [key: string]: Object };
        const fields: MentionSettingsModel['fields'] = this.settings.fields || {};
        const valueField: string = fields.value || 'value';
        const textField: string = fields.text || 'text';
        const selecting: MentionSelectingEventArgs = {
            itemData: item,
            id: isNOU(item[valueField as string]) ? '' : String(item[valueField as string]),
            label: isNOU(item[textField as string]) ? '' : String(item[textField as string]),
            kind: fields.kind && !isNOU(item[fields.kind]) ? String(item[fields.kind]) : 'user',
            cancel: false
        };
        const onSelecting: Function = this.settings.mentionSelecting as unknown as Function;
        if (typeof onSelecting === 'function') {
            onSelecting.call(this.parent, selecting);
        }
        if (selecting.cancel) {
            this.hidePopup();
            this.parent.focusIn();
            return;
        }
        const inserted: boolean = this.insertFromSession(session, selecting.id, selecting.label, selecting.kind);
        this.hidePopup();
        this.parent.focusIn();
        if (inserted) {
            const insertedArgs: MentionInsertedEventArgs = { id: selecting.id.trim(), label: selecting.label.trim(), kind: selecting.kind, origin: 'user' };
            const onInserted: Function = this.settings.mentionInserted as unknown as Function;
            if (typeof onInserted === 'function') {
                onInserted.call(this.parent, insertedArgs);
            }
        }
    }

    /**
     * Replaces the session's `@query` with a mention through the Headless
     * command. The command re-validates the range and `expectedText`; when the
     * document changed so the query is no longer there, nothing is changed.
     *
     * @param {MentionSession} session - Captured session.
     * @param {string} id - Mention ID.
     * @param {string} label - Mention label.
     * @param {string} kind - Mention kind.
     * @returns {boolean} True when the mention was inserted.
     * @hidden
     */
    public insertFromSession(session: MentionSession, id: string, label: string, kind: string): boolean {
        const editor: HeadlessEditor | null = this.editor;
        if (!editor || !session) {
            return false;
        }
        const char: string = this.settings.mentionChar || '@';
        const state: PMStateLike | null = this.state();
        // After Arrow keys the control can report the text before the caret instead of the query; the document decides which one is valid.
        const isInDocument: (query: string) => boolean = (query: string): boolean => {
            const end: number = session.triggerPos + char.length + query.length;
            return !!state && end <= state.doc.content.size
                && state.doc.textBetween(session.triggerPos, end, '\n', '\ufffc') === char + query;
        };
        const live: string | null = this.controlQuery();
        const query: string = live !== null && isInDocument(live) ? live : session.query;
        const expectedText: string = char + query;
        return editor.commands.insertMention({
            id: id, label: label, kind: kind === 'user' ? undefined : kind,
            range: { from: session.triggerPos, to: session.triggerPos + expectedText.length },
            expectedText: expectedText
        });
    }

    /**
     * Returns the current session (for tests and diagnostics).
     *
     * @returns {MentionSession | null} The session.
     * @hidden
     */
    public getSession(): MentionSession | null {
        return this.session;
    }

    // ── Editor listeners: range mapping, click, unavailable users ────────────

    private attachEditorListeners(): void {
        const editor: HeadlessEditor | null = this.editor;
        if (editor && !this.transactionSubscription) {
            this.transactionSubscription = editor.on('transactionApplied', (payload: { transaction?: { mapping: { map: (pos: number, assoc?: number) => number } }; docChanged?: boolean }): void => {
                if (this.session && payload && payload.docChanged && payload.transaction) {
                    // Keep the trigger position valid through local and remote edits.
                    this.session.triggerPos = payload.transaction.mapping.map(this.session.triggerPos, 1);
                }
                if (payload && payload.docChanged) {
                    this.refreshUnavailable();
                }
            });
        }
        this.clickHandler = (e: MouseEvent): void => this.onMentionActivate(e);
        this.keyHandler = (e: KeyboardEvent): void => {
            if (e.key === 'Enter' && !this.isPopupOpen()) {
                const element: HTMLElement | null = this.selectedMentionElement();
                if (element) {
                    this.raiseClick(element, e);
                }
            }
        };
        this.parent.inputElement.addEventListener('click', this.clickHandler);
        this.parent.inputElement.addEventListener('keydown', this.keyHandler);
    }

    private isPopupOpen(): boolean {
        const mention: { isPopupOpen?: boolean } | null = this.popup ? (this.popup.mention as unknown as { isPopupOpen?: boolean }) : null;
        return !!(mention && mention.isPopupOpen);
    }

    private selectedMentionElement(): HTMLElement | null {
        return this.parent.inputElement.querySelector('.' + MENTION_CLASS + '.e-mention-node-selected') as HTMLElement;
    }

    private onMentionActivate(e: MouseEvent): void {
        const element: HTMLElement | null = e.target ? closest(e.target as Element, '.' + MENTION_CLASS) as HTMLElement : null;
        if (element && this.parent.inputElement.contains(element)) {
            this.raiseClick(element, e);
        }
    }

    private raiseClick(element: HTMLElement, originalEvent: MouseEvent | KeyboardEvent): void {
        const onClick: Function = this.settings.mentionClick as unknown as Function;
        if (typeof onClick !== 'function') {
            return;
        }
        const visible: Element | null = element.querySelector('[aria-hidden="true"]');
        const text: string = (visible ? visible.textContent : element.textContent) || '';
        const char: string = this.settings.mentionChar || '@';
        const args: MentionClickEventArgs = {
            id: element.getAttribute('data-mention-id') || '',
            label: text.indexOf(char) === 0 ? text.slice(char.length) : text,
            kind: element.getAttribute('data-mention-kind') || 'user',
            element: element,
            originalEvent: originalEvent
        };
        onClick.call(this.parent, args);
    }

    /**
     * Marks rendered mentions whose ID is in `unavailableIds`. Rendering only:
     * the stored document (ID and snapshot label) is never changed.
     *
     * @returns {void}
     * @hidden
     */
    public refreshUnavailable(): void {
        if (!this.parent || !this.parent.inputElement) {
            return;
        }
        const ids: string[] = (this.settings.unavailableIds || []) as string[];
        const nodes: NodeListOf<HTMLElement> = this.parent.inputElement.querySelectorAll('.' + MENTION_CLASS);
        for (let i: number = 0; i < nodes.length; i++) {
            const el: HTMLElement = nodes[i as number];
            const unavailable: boolean = ids.indexOf(el.getAttribute('data-mention-id') || '') !== -1;
            el.classList.toggle(MENTION_UNAVAILABLE_CLASS, unavailable);
        }
    }

    // ── Property changes / lifecycle ─────────────────────────────────────────

    private onPropertyChanged(e: {
        newProp: { mentionSettings?: MentionSettingsModel };
        oldProp?: { mentionSettings?: MentionSettingsModel };
    }): void {
        if (!e || !e.newProp || !e.newProp.mentionSettings || !this.popup) {
            return;
        }
        const changed: MentionSettingsModel = e.newProp.mentionSettings;
        const previous: MentionSettingsModel = e.oldProp && e.oldProp.mentionSettings ? e.oldProp.mentionSettings : {};
        if (!isNOU(changed.dataSource)) {
            this.popup.setDataSource((this.settings.dataSource || []) as MentionDataItem[]);
        }
        if (!isNOU(changed.popupWidth)) {
            this.popup.setPopupWidth(this.settings.popupWidth);
        }
        if (!isNOU(changed.popupHeight)) {
            this.popup.setPopupHeight(this.settings.popupHeight);
        }
        if (!isNOU(changed.unavailableIds)) {
            this.refreshUnavailable();
        }
        const rebuild: string[] = ['mentionChar', 'fields', 'itemTemplate', 'noRecordsTemplate', 'minLength', 'suggestionCount', 'allowSpaces', 'filterType'];
        if (rebuild.some((key: string): boolean => !isNOU((changed as { [key: string]: unknown })[key as string]) &&
            (key !== 'fields' || this.popupFieldsChanged(changed.fields, previous.fields)))) {
            this.popup.destroy();
            this.popup = new EditorMentionPopup(this.parent, this.parent.element.id + '_mention', this.parent.element as HTMLElement, this.buildModel());
        }
    }

    /**
     * Whether a `fields` change touches a field the suggestion popup uses. `kind`,
     * `avatarUrl` and `color` are read by the editor only, so changing them alone
     * does not rebuild the popup.
     *
     * @param {object} next - New fields.
     * @param {object} prev - Previous fields.
     * @returns {boolean} `true` when the popup must be rebuilt.
     */
    private popupFieldsChanged(next: MentionSettingsModel['fields'], prev: MentionSettingsModel['fields']): boolean {
        if (!prev) {
            return true;
        }
        const keys: string[] = ['text', 'value', 'iconCss', 'groupBy'];
        const a: { [key: string]: unknown } = (next || {}) as { [key: string]: unknown };
        const b: { [key: string]: unknown } = prev as { [key: string]: unknown };
        return keys.some((key: string): boolean => a[key as string] !== b[key as string]);
    }

    private hidePopup(): void {
        if (this.popup) {
            this.popup.hide();
        }
    }

    /**
     * Destroys the popup and listeners. Idempotent.
     *
     * @returns {void}
     */
    public destroy(): void {
        if (this.isDestroyed) {
            return;
        }
        this.isDestroyed = true;
        if (this.filterTimer !== null) {
            clearTimeout(this.filterTimer);
            this.filterTimer = null;
        }
        if (this.abortController) {
            this.abortController.abort();
            this.abortController = null;
        }
        if (this.transactionSubscription) {
            this.transactionSubscription.dispose();
            this.transactionSubscription = null;
        }
        if (this.parent && this.parent.inputElement) {
            if (this.clickHandler) {
                this.parent.inputElement.removeEventListener('click', this.clickHandler);
            }
            if (this.keyHandler) {
                this.parent.inputElement.removeEventListener('keydown', this.keyHandler);
            }
        }
        if (this.popup) {
            this.popup.destroy();
            this.popup = null;
        }
        if (this.parent && !this.parent.isDestroyed) {
            this.parent.off(events.initialEnd, this.render);
            this.parent.off(events.modelChanged, this.onPropertyChanged);
            this.parent.off(events.destroy, this.destroy);
        }
        this.session = null;
    }
}
