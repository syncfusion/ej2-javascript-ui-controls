/**
 * Track Changes view model.
 *
 * Builds read-only `TrackedChangeView` snapshots from the Headless pending list:
 * author display data, the localized card label and the permission flags. It
 * keeps only UI state (the active change); positions are read from the
 * Headless Editor each time and never stored across refreshes.
 */

import { L10n, isNullOrUndefined } from '@syncfusion/ej2-base';
import { AttributeChange, ChangeOperation } from '@syncfusion/ej2-headless-editor';
import { TrackChangeAction, TrackedChangeAuthor, TrackedChangeView, TrackedChangesFilter, TrackedChangeType } from '../interface';
import { AuthorResolver } from './author-resolver';

/** Longest quoted text on a card. */
const MAX_TEXT: number = 120;

/** Change types accepted by the filter. */
const TYPES: readonly TrackedChangeType[] = ['insert', 'delete', 'replace', 'mark', 'attribute', 'structure'];

/** English names of common marks, nodes and attributes. A `tc<Name>` locale key overrides each one. */
const NAMES: { [key: string]: string } = {
    bold: 'Bold', italic: 'Italic', underline: 'Underline', strikethrough: 'Strikethrough', code: 'Inline Code',
    subscript: 'Subscript', superscript: 'Superscript', link: 'Link', textStyle: 'Text Style', highlight: 'Highlight',
    fontColor: 'Font Color', backgroundColor: 'Background Color', fontSize: 'Font Size', fontFamily: 'Font Name',
    paragraph: 'Paragraph', heading: 'Heading', blockquote: 'Quote', codeBlock: 'Code Block', bulletList: 'Bulleted List',
    orderedList: 'Numbered List', listItem: 'List Item', taskList: 'Checklist', taskItem: 'Checklist Item', table: 'Table',
    tableRow: 'Table Row', tableCell: 'Table Cell', tableHeader: 'Table Header', image: 'Image', video: 'Video', audio: 'Audio',
    horizontalRule: 'Horizontal Line', callout: 'Callout', collapsible: 'Collapsible Block', align: 'Alignment',
    textAlign: 'Alignment', indent: 'Indent', lineHeight: 'Line Height', level: 'Level', listStyleType: 'List Style',
    width: 'Width', height: 'Height', language: 'Language', checked: 'Checked'
};

/** Document members used to name a block. */
interface DocLike {
    nodeAt(pos: number): { type: { name: string }; attrs?: { [key: string]: unknown } } | null;
}

/**
 * Sources the view model reads.
 *
 * @hidden
 */
export interface TrackChangesViewModelHost {
    /** Localized strings. */
    l10n: L10n;
    /** Author resolver. */
    authors: AuthorResolver;
    /** Pending changes from the Headless Editor, in document order (deep copies). */
    getOperations(): ChangeOperation[];
    /** Current document, or `null`. */
    getDoc(): DocLike | null;
    /** Whether accept and discard are allowed for the change, before the `canResolve` hook. */
    canModify(): boolean;
    /** The `canResolve` hook, or `null`. */
    getCanResolve(): ((change: TrackedChangeView, action: TrackChangeAction) => boolean) | null;
}

/**
 * Track Changes view model.
 *
 * @hidden
 */
export class TrackChangesViewModel {
    private host: TrackChangesViewModelHost;
    private views: TrackedChangeView[] = [];
    private activeId: string | null = null;

    /**
     * @param {TrackChangesViewModelHost} host - Data sources.
     */
    constructor(host: TrackChangesViewModelHost) {
        this.host = host;
    }

    /**
     * Rebuilds the snapshots from the Headless pending list.
     *
     * @returns {TrackedChangeView[]} The pending changes in document order.
     */
    public refresh(): TrackedChangeView[] {
        const operations: ChangeOperation[] = this.host.getOperations();
        const views: TrackedChangeView[] = [];
        for (let i: number = 0; i < operations.length; i++) {
            views.push(this.toView(operations[i as number]));
        }
        this.views = views;
        if (this.activeId && !this.get(this.activeId)) {
            this.activeId = null;
        }
        return views;
    }

    /**
     * Returns the snapshots of the last refresh.
     *
     * @returns {TrackedChangeView[]} Pending changes.
     */
    public getAll(): TrackedChangeView[] {
        return this.views.slice();
    }

    /**
     * Returns the snapshot of one change from the last refresh.
     *
     * @param {string} id - Change id.
     * @returns {TrackedChangeView | null} Snapshot, or `null`.
     */
    public get(id: string): TrackedChangeView | null {
        for (let i: number = 0; i < this.views.length; i++) {
            if (this.views[i as number].id === id) {
                return this.views[i as number];
            }
        }
        return null;
    }

    /**
     * Builds fresh snapshots and filters them.
     *
     * @param {TrackedChangesFilter} filter - Optional filter.
     * @returns {TrackedChangeView[]} Matching changes in document order.
     */
    public query(filter?: TrackedChangesFilter): TrackedChangeView[] {
        const views: TrackedChangeView[] = this.refresh();
        if (!filter) {
            return views.slice();
        }
        const ids: string[] | null = Array.isArray(filter.ids) ? filter.ids : null;
        const type: TrackedChangeType | null = filter.type && TYPES.indexOf(filter.type) !== -1 ? filter.type : null;
        if (filter.type && !type) {
            // An unknown type matches nothing.
            return [];
        }
        return views.filter((view: TrackedChangeView): boolean =>
            (isNullOrUndefined(filter.author) || view.author.id === filter.author) &&
            (!type || view.type === type) &&
            (!ids || ids.indexOf(view.id) !== -1));
    }

    /**
     * Converts operations to snapshots, for the `changeRecorded` event.
     *
     * @param {ChangeOperation[]} operations - Operations.
     * @returns {TrackedChangeView[]} Snapshots.
     */
    public toViews(operations: ChangeOperation[]): TrackedChangeView[] {
        return (operations || []).map((op: ChangeOperation): TrackedChangeView => this.toView(op));
    }

    /**
     * Returns the change that contains a position, or `null`. The innermost (shortest) change wins.
     *
     * @param {number} pos - Document position.
     * @returns {TrackedChangeView | null} Change, or `null`.
     */
    public findAt(pos: number): TrackedChangeView | null {
        let found: TrackedChangeView | null = null;
        for (let i: number = 0; i < this.views.length; i++) {
            const view: TrackedChangeView = this.views[i as number];
            if (pos >= view.from && pos <= view.to && (!found || (view.to - view.from) < (found.to - found.from))) {
                found = view;
            }
        }
        return found;
    }

    /**
     * Active (selected) change id.
     *
     * @returns {string | null} Id, or `null`.
     */
    public getActiveId(): string | null {
        return this.activeId;
    }

    /**
     * Sets the active change.
     *
     * @param {string | null} id - Change id, or `null`.
     * @returns {boolean} `true` when the active change changed.
     */
    public setActiveId(id: string | null): boolean {
        const next: string | null = id && this.get(id) ? id : null;
        if (next === this.activeId) {
            return false;
        }
        this.activeId = next;
        return true;
    }

    /**
     * Clears the state.
     *
     * @returns {void}
     */
    public destroy(): void {
        this.views = [];
        this.activeId = null;
    }

    private toView(op: ChangeOperation): TrackedChangeView {
        const meta: { [key: string]: unknown } = (op.metadata || {}) as { [key: string]: unknown };
        const range: { from: number; to: number } = this.rangeOf(op);
        let author: TrackedChangeAuthor = this.host.authors.resolve(isNullOrUndefined(meta['author']) ? '' : String(meta['author']));
        if (!author.id) {
            author = { id: '', name: this.host.l10n.getConstant('tcUnknownAuthor'), color: author.color };
        }
        const view: TrackedChangeView = {
            id: op.id,
            type: op.type,
            author: author,
            capturedAt: typeof meta['capturedAt'] === 'number' ? meta['capturedAt'] as number : 0,
            description: '',
            from: range.from,
            to: range.to,
            canAccept: false,
            canReject: false,
            operation: op
        };
        const added: string = textOf(meta['text']);
        const removed: string = textOf(meta['removedText']);
        if (added && (op.type === 'insert' || op.type === 'replace' || op.type === 'mark')) {
            view.text = truncate(added);
        }
        if (removed && (op.type === 'delete' || op.type === 'replace')) {
            view.originalText = truncate(removed);
        }
        view.description = this.describe(op, view);
        const editable: boolean = this.host.canModify();
        const hook: ((change: TrackedChangeView, action: TrackChangeAction) => boolean) | null = this.host.getCanResolve();
        view.canAccept = editable && (!hook || this.allowed(hook, view, 'accept'));
        view.canReject = editable && (!hook || this.allowed(hook, view, 'reject'));
        return view;
    }

    private allowed(hook: (change: TrackedChangeView, action: TrackChangeAction) => boolean, view: TrackedChangeView,
                    action: TrackChangeAction): boolean {
        try {
            return hook(view, action) !== false;
        } catch (e) {
            // A failing hook refuses the action rather than breaking the panel.
            return false;
        }
    }

    private rangeOf(op: ChangeOperation): { from: number; to: number } {
        if (op.type === 'attribute') {
            return { from: op.nodePos, to: op.nodePos };
        }
        const range: { from: number; to: number } | undefined = (op as { range?: { from: number; to: number } }).range;
        return range ? { from: range.from, to: range.to } : { from: 0, to: 0 };
    }

    private describe(op: ChangeOperation, view: TrackedChangeView): string {
        const t: (key: string) => string = (key: string): string => this.host.l10n.getConstant(key);
        switch (op.type) {
        case 'insert':
            return t('tcInsert') + ': "' + (view.text || '') + '"';
        case 'delete':
            return t('tcRemove') + ': "' + (view.originalText || '') + '"';
        case 'replace':
            return t('tcReplace') + ': "' + (view.originalText || '') + '" ' + t('tcWith') + ' "' + (view.text || '') + '"';
        case 'mark':
            return t(op.action === 'removed' ? 'tcRemoveFormat' : 'tcSetFormat') + ': ' + this.name(op.markType) +
                (view.text ? ' ' + t('tcOn') + ' "' + view.text + '"' : '');
        case 'attribute':
            return this.describeAttributes(op.nodeType, op.attrs || []);
        default: {
            const meta: { [key: string]: unknown } = (op.metadata || {}) as { [key: string]: unknown };
            const action: string = String(meta['action'] || 'inserted');
            const key: string = action === 'deleted' ? 'tcRemoveBlock' : action === 'split' ? 'tcSplit'
                : action === 'merge' ? 'tcMerge' : 'tcInsertBlock';
            return t(key) + ': ' + this.blockName(view.from);
        }
        }
    }

    private describeAttributes(nodeType: string, attrs: AttributeChange[]): string {
        const t: (key: string) => string = (key: string): string => this.host.l10n.getConstant(key);
        const typeChange: AttributeChange | undefined = attrs.filter((a: AttributeChange): boolean => a.name === 'type')[0];
        if (typeChange) {
            const proposed: unknown = typeChange.proposed;
            return t('tcChangeType') + ': ' + this.name(valueText(typeChange.original)) + ' → ' +
                this.name(isNullOrUndefined(proposed) || proposed === '' ? nodeType : valueText(proposed));
        }
        const parts: string[] = attrs.map((a: AttributeChange): string =>
            this.name(a.name) + ': ' + valueText(a.original) + ' → ' + valueText(a.proposed));
        return t('tcSetAttribute') + ' ' + parts.join(', ');
    }

    private blockName(pos: number): string {
        const doc: DocLike | null = this.host.getDoc();
        let name: string = '';
        if (doc) {
            try {
                const node: { type: { name: string } } | null = doc.nodeAt(pos);
                name = node ? node.type.name : '';
            } catch (e) {
                name = '';
            }
        }
        return name ? this.name(name) : this.name('paragraph');
    }

    /* Localized label for a mark, node or attribute name; unknown names show as they are. */
    private name(raw: string): string {
        if (!raw) {
            return '';
        }
        const key: string = 'tc' + raw.charAt(0).toUpperCase() + raw.slice(1);
        const localized: string = this.host.l10n.getConstant(key);
        if (localized) {
            return localized;
        }
        return Object.prototype.hasOwnProperty.call(NAMES, raw) ? NAMES[raw as string] : raw;
    }
}

/**
 * Converts a value to display text.
 *
 * @param {unknown} value - Value.
 * @returns {string} Text, or `''`.
 */
function textOf(value: unknown): string {
    return typeof value === 'string' ? value : '';
}

/**
 * Converts an attribute value to display text. An empty value shows as `—`.
 *
 * @param {unknown} value - Attribute value.
 * @returns {string} Text.
 */
function valueText(value: unknown): string {
    if (isNullOrUndefined(value) || value === '') {
        return '—';
    }
    return typeof value === 'object' ? JSON.stringify(value) : String(value);
}

/**
 * Cuts a text to the card length.
 *
 * @param {string} value - Text.
 * @returns {string} Text of at most 120 characters plus an ellipsis.
 */
function truncate(value: string): string {
    const single: string = value.replace(/\s+/g, ' ');
    return single.length > MAX_TEXT ? single.slice(0, MAX_TEXT) + '…' : single;
}
