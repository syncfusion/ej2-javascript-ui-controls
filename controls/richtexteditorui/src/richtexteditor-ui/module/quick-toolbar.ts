import { EventHandler, isNullOrUndefined, L10n } from '@syncfusion/ej2-base';
import { BaseQuickToolbar, QuickToolbarType } from '../../base/renderer/base-quick-toolbar';
import { QuickToolbarSettings } from '../model/quick-toolbar-settings';
import { QuickToolbarSettingsModel } from '../model/quick-toolbar-settings-model';
import { RichTextEditorUI } from '../richtexteditor-ui';
import { BaseModule } from './base-module';
import { ToolbarStatusUpdater } from '../../base/renderer/toolbar-status-updater';
import { ToolbarRenderer } from '../../base/renderer/toolbar-renderer';
import { EditorCore } from '../../core/base/editor-core';
import { FormattingState } from '../../common/services/formatting-state.service';
import * as classes from '../../base/classes';
import * as constant from '../../common/constant';
import { BaseToolbarItem } from '../model/toolbar.types';
import { filterItemsByLoadedExtensions, TOOLBAR_ITEM_EXTENSIONS } from '../../extensions/presets/extension-items';

/**
 * Coordinates the base quick-toolbar instances for each RTE context.
 *
 * @private
 **/
export class QuickToolbarModule extends BaseModule {
    public quickToolbars: Record<QuickToolbarType, BaseQuickToolbar> = {
        Audio: undefined,
        Image: undefined,
        Inline: undefined,
        Link: undefined,
        Table: undefined,
        Text: undefined,
        Video: undefined
    };
    /** Per-type ToolbarStatusUpdater bound to each quick toolbar's renderer. */
    private quickToolbarStatusUpdaters: Record<string, ToolbarStatusUpdater | null> = {};
    private isToolbarInteracting: boolean = false;
    /**
     * When `true`, the next `hideQuickToolbars` call is skipped.
     *
     * The Table header switches change the document, and every document change
     * tears the quick toolbar down. The switch lives inside the Table Quick
     * Toolbar dropdown, so tearing it down would close the dropdown the user
     * is interacting with. The switch sets this flag for the duration of its
     * synchronous dispatch so the dropdown stays open and the user can toggle the
     * other axis without reopening it.
     */
    private suppressHides: boolean = false;
    private skipBlurClose: boolean = false;
    private ignoreNextEnterKeyUp: boolean = false;

    constructor(parent: RichTextEditorUI, locale: L10n) {
        super(parent, locale);
        parent.quickToolbarModule = this;
        this.render();
    }

    public getModuleName(): string {
        return 'quickToolbar';
    }

    protected addEventListener(): void {
        this.parent.on(constant.editorMouseup, this.mouseUpHandler, this);
        this.parent.on(constant.blurred, this.blurHandler, this);
        this.parent.on(constant.parentScroll, this.viewportChangeHandler, this);
        this.parent.on(constant.editorKeyup, this.editorKeyUpHandler, this);
        this.parent.on(constant.editorSelectionChange, this.selectionChangeHandler, this);
        this.parent.on(constant.documentMouseDown, this.documentMouseDownHandler, this);
        this.parent.on(constant.documentMouseUp, this.documentMouseUpHandler, this);
        this.parent.on(constant.contentscroll, this.viewportChangeHandler, this);
        this.parent.on(constant.windowResize, this.viewportChangeHandler, this);
    }

    protected removeEventListener(): void {
        this.parent.off(constant.editorMouseup, this.mouseUpHandler);
        this.parent.off(constant.blurred, this.blurHandler);
        this.parent.off(constant.parentScroll, this.viewportChangeHandler);
        this.parent.off(constant.editorKeyup, this.editorKeyUpHandler);
        this.parent.off(constant.editorSelectionChange, this.selectionChangeHandler);
        this.parent.off(constant.documentMouseDown, this.documentMouseDownHandler);
        this.parent.off(constant.documentMouseUp, this.documentMouseUpHandler);
        this.parent.off(constant.windowResize, this.viewportChangeHandler);
        this.parent.off(constant.contentscroll, this.viewportChangeHandler);
        this.unwireToolbarEvents();
    }

    protected onReadOnlyChange(readOnly: boolean): void {
        if (readOnly) {
            this.hideQuickToolbars(true);
        }
    }

    protected onEnabledChange(enabled: boolean): void {
        if (!enabled) {
            this.hideQuickToolbars(true);
        }
    }

    private mouseUpHandler(args: { originalEvent?: MouseEvent }): void {
        const event: MouseEvent | undefined = args && args.originalEvent ? args.originalEvent : undefined;
        const selectedBlock: HTMLElement = this.parent.editorController.getSelectedBlockElem();
        const clickTarget: HTMLElement | null = (event as any) && (event as any).originalEvent ? (event as any).originalEvent.target : null;
        const audioElement: HTMLElement | null = this.resolveAudioElement(clickTarget);
        if (audioElement && this.canRenderAudioToolbar(this.parent.quickToolbarSettings)) {
            this.showAudioQuickToolbar(audioElement, event);
            return;
        }
        const videoElement: HTMLElement | null = clickTarget && clickTarget.closest ? clickTarget.closest('.e-video-core-element') : null;
        if (videoElement && this.canRenderVideoToolbar(this.parent.quickToolbarSettings)) {
            this.showVideoQuickToolbar(videoElement, event);
            return;
        }
        const imgElement: boolean = (event as any).originalEvent && (event as any).originalEvent.target.tagName.toUpperCase() === 'IMG';
        if (imgElement && this.canRenderImageToolbar(this.parent.quickToolbarSettings)) {
            const target: HTMLElement | null = (event as any).originalEvent.target;
            this.showImageQuickToolbar(target, event);
            const imageToolbar: BaseQuickToolbar | null = this.getToolbar('Image');
            if (imageToolbar && imageToolbar.isRendered) {
                if (this.parent.imageModule) {
                    this.parent.imageModule.setSelectedImage(target as HTMLImageElement);
                }
            }
            return;
        }
        const tableWrapper: HTMLElement | null = selectedBlock.classList?.contains(classes.CLS_TABLE_WRAPPER) ? selectedBlock : selectedBlock.closest('.' + classes.CLS_TABLE_WRAPPER);
        if (tableWrapper && !this.hasValidTextSelection()) {
            return;
        }
        const linkToolbar: BaseQuickToolbar | null = this.getToolbar('Link');
        if (linkToolbar && linkToolbar.isRendered && this.canRenderLinkToolbar(this.parent.quickToolbarSettings)) {
            return;
        }
        this.showTextQuickToolbar(event);
    }

    public render(): void {
        const settings: QuickToolbarSettingsModel = this.parent.quickToolbarSettings;
        this.unwireToolbarEvents();
        this.destroyToolbars();
        if (!this.canRenderTextToolbar(settings)) {
            if (!this.canRenderImageToolbar(settings)) {
                if (!this.canRenderLinkToolbar(settings)) {
                    if (!this.canRenderTableToolbar(settings) && !this.canRenderVideoToolbar(settings) &&
                        !this.canRenderAudioToolbar(settings)) {
                        return;
                    }
                }
            }
        }
        const loaded: string[] = this.parent.getLoadedExtensionNames();
        if (this.canRenderTextToolbar(settings)) {
            this.createToolbar('Text', filterItemsByLoadedExtensions(
                settings.text as Array<string | Object>,
                loaded,
                TOOLBAR_ITEM_EXTENSIONS
            ) as BaseToolbarItem);
        }
        if (this.canRenderImageToolbar(settings) && loaded.indexOf('image') !== -1) {
            this.createToolbar('Image', settings.image);
        }
        if (this.canRenderVideoToolbar(settings) && loaded.indexOf('video') !== -1) {
            this.createToolbar('Video', settings.video);
        }
        if (this.canRenderAudioToolbar(settings) && loaded.indexOf('audio') !== -1) {
            this.createToolbar('Audio', settings.audio);
        }
        if (this.canRenderLinkToolbar(settings) && loaded.indexOf('link') !== -1) {
            this.createToolbar('Link', settings.link);
        }
        if (this.canRenderTableToolbar(settings) && loaded.indexOf('table') !== -1) {
            this.createToolbar('Table', settings.table);
        }
        this.wireToolbarEvents();
    }

    public updateLocale(): void {
        this.render();
    }

    protected onModelPropertyChanged(prop: string, e: { newProp: { quickToolbarSettings?: QuickToolbarSettingsModel } }): void {
        const newProp: { quickToolbarSettings?: QuickToolbarSettingsModel } = e && e.newProp ? e.newProp : undefined;
        const settings: QuickToolbarSettingsModel = newProp && newProp.quickToolbarSettings;
        if (prop !== 'quickToolbarSettings' || !settings) {
            return;
        }
        if (!this.canRenderTextToolbar(settings) && !this.canRenderLinkToolbar(settings) &&
            !this.canRenderTableToolbar(settings) && !this.canRenderImageToolbar(settings) &&
            !this.canRenderVideoToolbar(settings) && !this.canRenderAudioToolbar(settings)) {
            this.hideQuickToolbars(true);
        }
        this.render();
    }

    public getToolbar(type: QuickToolbarType): BaseQuickToolbar | null {
        return this.quickToolbars[type as QuickToolbarType] || null;
    }

    public destroyModule(): void {
        this.hideQuickToolbars(true);
        this.destroyToolbars();
        this.removeEventListener();
    }

    private createToolbar(type: QuickToolbarType, items: BaseToolbarItem): void {
        const toolbar: BaseQuickToolbar = new BaseQuickToolbar(type, this.parent);
        const refresh: () => void = (): void => {
            this.updateQuickToolbarStatus(type);
        };
        toolbar.render({
            popupType: type,
            mode: 'MultiRow',
            toolbarItems: items,
            cssClass: this.parent.cssClass,
            statusRefresh: refresh
        });
        this.quickToolbars[type as QuickToolbarType] = toolbar;
        this.createQuickToolbarStatusUpdater(type);
    }

    private destroyToolbars(): void {
        for (const type of Object.keys(this.quickToolbars) as QuickToolbarType[]) {
            if (!isNullOrUndefined(this.quickToolbars[type as QuickToolbarType])) {
                this.quickToolbars[type as QuickToolbarType].destroy();
            }
        }
        this.quickToolbars = {} as Record<QuickToolbarType, BaseQuickToolbar>;
        this.quickToolbarStatusUpdaters = {};
    }

    /**
     * Builds and caches a {@link ToolbarStatusUpdater} for the quick toolbar
     * of the given type. The updater reuses the toolbar's own
     * {@link ToolbarRenderer} so active/disabled/dropdown states are applied
     * only to quick-toolbar items (never the main toolbar).
     *
     * @param {QuickToolbarType} type - The quick toolbar type identifier
     * @returns {void}
     * @private
     */
    private createQuickToolbarStatusUpdater(type: QuickToolbarType): void {
        const toolbar: BaseQuickToolbar | null = this.getToolbar(type);
        const editorCore: EditorCore | null = this.getEditorCore();
        const editorToolbar: { getRenderer?: () => ToolbarRenderer | null } | null =
            toolbar.quickTBarObj as unknown as { getRenderer?: () => ToolbarRenderer | null } | null;
        const renderer: ToolbarRenderer | null =
            editorToolbar && typeof editorToolbar.getRenderer === 'function'
                ? editorToolbar.getRenderer()
                : null;
        this.quickToolbarStatusUpdaters[type as QuickToolbarType] = new ToolbarStatusUpdater(editorCore, renderer);
        renderer.setPopupSync((kind: string, popup: HTMLElement | null | undefined): void => {
            const updater: ToolbarStatusUpdater | null = this.quickToolbarStatusUpdaters[type as QuickToolbarType];
            if (!updater) {
                return;
            }
            updater.onDropdownBeforeOpen(kind, popup);
        });
    }

    /**
     * Handles the formattingStateUpdated event from EditorController.onSuccess.
     * Applies the shared formatting state to all rendered quick toolbars.
     *
     * @param {FormattingState} state - The formatting state to apply
     * @returns {void}
     * @private
     */
    public applyFormattingState(state: FormattingState): void {
        for (const type of Object.keys(this.quickToolbarStatusUpdaters) as QuickToolbarType[]) {
            const toolbar: BaseQuickToolbar | null = this.quickToolbars[type as QuickToolbarType];
            if (!toolbar || !toolbar.isRendered) {
                continue;
            }
            const updater: ToolbarStatusUpdater | null = this.quickToolbarStatusUpdaters[type as QuickToolbarType];
            if (updater) {
                updater.applyFormattingState(state);
            }
        }
    }

    private getEditorCore(): EditorCore | null {
        const host: { baseEditorCore?: EditorCore } = this.parent as unknown as { baseEditorCore?: EditorCore };
        const candidate: EditorCore | undefined = host.baseEditorCore;
        if (!candidate) {
            return null;
        }
        return candidate;
    }

    private canRenderTextToolbar(settings: QuickToolbarSettingsModel): boolean {
        return !!(settings && settings.enable && settings.text && settings.text.length > 0);
    }

    private canRenderImageToolbar(settings: QuickToolbarSettingsModel): boolean {
        return !!(settings && settings.enable && settings.image && settings.image.length > 0);
    }

    private canRenderVideoToolbar(settings: QuickToolbarSettingsModel): boolean {
        return !!(settings && settings.enable && settings.video && settings.video.length > 0);
    }

    /**
     * Finds the audio element for a click. The player is inert until it is selected, so a click on a
     * block audio lands on its figure and a click on an inline audio lands on its host span. A click on
     * the caption keeps normal text editing.
     *
     * @param {HTMLElement | null} target - The clicked element.
     * @returns {HTMLElement | null} The audio element, or null when the click is not on an audio.
     */
    private resolveAudioElement(target: HTMLElement | null): HTMLElement | null {
        if (!target || !target.closest || target.closest('.e-audio-figcaption')) {
            return null;
        }
        const direct: HTMLElement | null = target.closest('.e-audio-core-element');
        if (direct) {
            return direct;
        }
        const host: HTMLElement | null = target.closest('.e-audio-figure, .e-audio-inline-host');
        return host ? host.querySelector('.e-audio-core-element') as HTMLElement | null : null;
    }

    private canRenderAudioToolbar(settings: QuickToolbarSettingsModel): boolean {
        return !!(settings && settings.enable && settings.audio && settings.audio.length > 0);
    }

    private canRenderLinkToolbar(settings: QuickToolbarSettingsModel): boolean {
        return !!(settings && settings.enable && settings.link && settings.link.length > 0);
    }

    private canRenderTableToolbar(settings: QuickToolbarSettingsModel): boolean {
        return !!(settings && settings.enable && settings.table && settings.table.length > 0);
    }

    private wireToolbarEvents(): void {
        for (const type of Object.keys(this.quickToolbars) as QuickToolbarType[]) {
            const toolbar: BaseQuickToolbar = this.quickToolbars[type as QuickToolbarType];
            if (!toolbar || !toolbar.element) {
                continue;
            }
            EventHandler.add(toolbar.element, 'keyup', this.onQuickToolbarKeyUp, this);
            EventHandler.add(toolbar.element, 'mousedown', this.onQuickToolbarMouseDown, this);
        }
    }

    private unwireToolbarEvents(): void {
        for (const type of Object.keys(this.quickToolbars) as QuickToolbarType[]) {
            const toolbar: BaseQuickToolbar = this.quickToolbars[type as QuickToolbarType];
            if (!toolbar || !toolbar.element) {
                continue;
            }
            EventHandler.remove(toolbar.element, 'keyup', this.onQuickToolbarKeyUp);
            EventHandler.remove(toolbar.element, 'mousedown', this.onQuickToolbarMouseDown);
        }
    }

    /**
     * Ignores the next Enter keyup on the editor. Enter submits a comment on keydown; focus then
     * returns to the editor and its keyup would reopen the text toolbar for the still-selected text.
     *
     * @returns {void}
     * @hidden
     */
    public suppressNextEnterKeyUp(): void {
        this.ignoreNextEnterKeyUp = true;
    }

    private editorKeyUpHandler(args: { originalEvent?: KeyboardEvent }): void {
        const eventArgs: KeyboardEvent | undefined = args && args.originalEvent;
        const e: KeyboardEvent = eventArgs && (eventArgs as any).originalEvent
            ? (eventArgs as any).originalEvent
            : eventArgs;
        if (this.ignoreNextEnterKeyUp) {
            this.ignoreNextEnterKeyUp = false;
            if (e && (e.which === 13 || e.key === 'Enter')) {
                return;
            }
        }
        if (e && (e.which === 27 || e.key === 'Escape')) {
            this.hideQuickToolbars(false, 'Escape', e);
            return;
        }

        const linkToolbar: BaseQuickToolbar | null = this.getToolbar('Link');
        if (linkToolbar && linkToolbar.isRendered) {
            return;
        }
        const tableToolbar: BaseQuickToolbar | null = this.getToolbar('Table');
        if (tableToolbar && tableToolbar.isRendered && !this.hasValidTextSelection()) {
            return;
        }
        const imageToolbar: BaseQuickToolbar | null = this.getToolbar('Image');
        if (imageToolbar && imageToolbar.isRendered) {
            return;
        }
        const videoToolbar: BaseQuickToolbar | null = this.getToolbar('Video');
        if (videoToolbar && videoToolbar.isRendered) {
            return;
        }
        const audioToolbar: BaseQuickToolbar | null = this.getToolbar('Audio');
        if (audioToolbar && audioToolbar.isRendered) {
            return;
        }
        if (this.hasValidTextSelection()) {
            this.showTextQuickToolbar(e);
            return;
        }
        this.hideQuickToolbars(false, 'SelectionChange', e);
    }

    private selectionChangeHandler(): void {
        if (!this.isAnyToolbarOpen() || this.isToolbarInteracting) {
            return;
        }
        // The link and table popups are governed by `<a>` / `<table>` presence
        // at the cursor, not by selection state. Selection-change-driven
        // dismiss only applies to the Text toolbar.
        const linkToolbar: BaseQuickToolbar | null = this.getToolbar('Link');
        if (linkToolbar && linkToolbar.isRendered) {
            return;
        }
        const tableToolbar: BaseQuickToolbar | null = this.getToolbar('Table');
        if (tableToolbar && tableToolbar.isRendered) {
            return;
        }
        if (!this.hasValidTextSelection()) {
            this.hideQuickToolbars(false, 'SelectionChange');
        }
        const imageToolbar: BaseQuickToolbar | null = this.getToolbar('Image');
        if (imageToolbar && imageToolbar.isRendered) {
            return;
        }
        const videoToolbar: BaseQuickToolbar | null = this.getToolbar('Video');
        if (videoToolbar && videoToolbar.isRendered) {
            return;
        }
        const audioToolbar: BaseQuickToolbar | null = this.getToolbar('Audio');
        if (audioToolbar && audioToolbar.isRendered) {
            return;
        }
    }

    private documentMouseDownHandler(args: { originalEvent?: MouseEvent }): void {
        const e: MouseEvent = args && args.originalEvent ? args.originalEvent : undefined;
        if (!e) {
            return;
        }
        const target: Node = e.target as Node;
        if (this.isToolbarElement(target) || this.isEditorSubComponentElement(target)) {
            this.isToolbarInteracting = true;
            this.skipBlurClose = true;
            this.parent.beginInternalFocusTransition();
            return;
        }
        this.isToolbarInteracting = false;
        this.skipBlurClose = false;
        if (this.isAnyToolbarOpen() && !this.isEditorElement(target)) {
            this.hideQuickToolbars(false, 'OutsideInteraction', e);
        }
        if (this.parent.tableModule) {
            this.parent.tableModule.hideTablePopup();
        }
    }

    private documentMouseUpHandler(): void {
        const activeElement: Element | null = this.parent.inputElement && this.parent.inputElement.ownerDocument
            ? this.parent.inputElement.ownerDocument.activeElement as Element | null
            : null;
        const isInternalFocus: boolean = !!(activeElement && (this.isToolbarElement(activeElement) ||
            this.isEditorElement(activeElement) || this.isEditorSubComponentElement(activeElement)));
        if (isInternalFocus) {
            this.isToolbarInteracting = true;
            this.skipBlurClose = true;
            return;
        }
        this.isToolbarInteracting = false;
        this.skipBlurClose = false;
        this.parent.endInternalFocusTransition();
    }

    private onQuickToolbarKeyUp(e: KeyboardEvent): void {
        if (e.which === 27 || e.key === 'Escape') {
            this.hideQuickToolbars(false, 'Escape', e);
        }
    }

    private onQuickToolbarMouseDown(): void {
        this.isToolbarInteracting = true;
        this.skipBlurClose = true;
    }

    /**
     * Whether the selection holds text that the Text quick toolbar can act on.
     *
     * @returns {boolean} `true` for a non-collapsed text selection.
     * @hidden
     */
    public hasValidTextSelection(): boolean {
        if (!this.parent.inputElement || !this.isEnabled || this.parent.readOnly ||
            !this.canRenderTextToolbar(this.parent.quickToolbarSettings)) {
            return false;
        }
        if (!this.parent.isSelectionInEditor()) {
            return false;
        }
        const ownerDocument: Document = this.parent.inputElement.ownerDocument;
        const selection: Selection = ownerDocument ? ownerDocument.getSelection() : null;
        if (!selection || selection.rangeCount === 0 || selection.getRangeAt(0).collapsed) {
            return false;
        }

        const range: Range = selection.getRangeAt(0);
        const selectedContent: DocumentFragment = range.cloneContents();

        // Prevent the text toolbar from appearing when the selection contains
        // structural elements such as images or tables.
        if (selectedContent.querySelector('img, table, code')) {
            return false;
        }

        if (this.isCellOrTableSelection(range, selection.toString().trim())) {
            return false;
        }

        return selection.toString().trim().length > 0;
    }

    /**
     * A selection that covers whole cells (cell selection, several cells, or all the text of one cell)
     * belongs to the Table quick toolbar; only part of a cell's text belongs to the Text quick toolbar.
     *
     * @param {Range} range - The current selection range.
     * @param {string} selectedText - The trimmed selected text.
     * @returns {boolean} `true` when the selection is a cell or table selection.
     */
    private isCellOrTableSelection(range: Range, selectedText: string): boolean {
        if (this.parent.inputElement.querySelector('td.selectedCell, th.selectedCell')) {
            return true;
        }
        const startCell: Element | null = this.closestCell(range.startContainer);
        const endCell: Element | null = this.closestCell(range.endContainer);
        if (!startCell && !endCell) {
            return false;
        }
        if (startCell !== endCell) {
            return true;
        }
        return selectedText.length > 0 && selectedText === startCell.textContent.trim();
    }

    private closestCell(node: Node): Element | null {
        const element: Element | null = node.nodeType === Node.TEXT_NODE ? node.parentElement : node as Element;
        return element ? element.closest('td, th') : null;
    }

    private showTextQuickToolbar(originalEvent?: MouseEvent | KeyboardEvent): void {
        const textToolbar: BaseQuickToolbar = this.getToolbar('Text');
        const blockNode: HTMLElement = this.parent.editorController.getSelectedBlockElem();
        if (!textToolbar || !blockNode || !this.hasValidTextSelection() || blockNode.classList.contains(classes.CLS_CODEBLOCK_WRAPPER)) {
            return;
        }
        this.updateQuickToolbarStatus('Text');
        textToolbar.showPopup(blockNode, originalEvent);
    }

    private updateQuickToolbarStatus(type: QuickToolbarType): void {
        const updater: ToolbarStatusUpdater | null = this.quickToolbarStatusUpdaters[type as string];
        updater.updateToolbarStatus();
    }
    private showImageQuickToolbar(target: HTMLElement, originalEvent?: MouseEvent): void {
        const imageToolbar: BaseQuickToolbar = this.getToolbar('Image');
        if (!imageToolbar || !this.parent.inputElement.contains(target)) {
            return;
        }
        imageToolbar.showPopup(target, originalEvent);
    }

    private showAudioQuickToolbar(target: HTMLElement, originalEvent?: MouseEvent): void {
        const audioToolbar: BaseQuickToolbar = this.getToolbar('Audio');
        if (!audioToolbar || !this.parent.inputElement.contains(target)) {
            return;
        }
        this.updateQuickToolbarStatus('Audio');
        audioToolbar.showPopup(target, originalEvent);
    }

    /**
     * Opens the Audio quick toolbar for an audio that was just inserted.
     *
     * @param {HTMLElement} audio - The inserted audio element.
     * @returns {void}
     * @hidden
     */
    public showAudioToolbarAfterInsert(audio: HTMLElement): void {
        if (!audio || !this.parent.inputElement.contains(audio) ||
            !this.canRenderAudioToolbar(this.parent.quickToolbarSettings)) {
            return;
        }
        this.showAudioQuickToolbar(audio);
    }

    private showVideoQuickToolbar(target: HTMLElement, originalEvent?: MouseEvent): void {
        const videoToolbar: BaseQuickToolbar = this.getToolbar('Video');
        if (!videoToolbar || !this.parent.inputElement.contains(target)) {
            return;
        }
        this.updateQuickToolbarStatus('Video');
        videoToolbar.showPopup(target, originalEvent);
    }

    /**
     * Opens the Video quick toolbar for a video that was just inserted.
     *
     * @param {HTMLElement} video - The inserted video element.
     * @returns {void}
     * @hidden
     */
    public showVideoToolbarAfterInsert(video: HTMLElement): void {
        if (!video || !this.parent.inputElement.contains(video) ||
            !this.canRenderVideoToolbar(this.parent.quickToolbarSettings)) {
            return;
        }
        this.showVideoQuickToolbar(video);
    }

    /**
     * Suppresses synchronous hides while a dropdown control dispatches a change.
     *
     * @param {Function} action - Synchronous document update.
     * @returns {boolean} Whether the update changed the document.
     * @hidden
     */
    public withQuickToolbarOpen(action: () => boolean): boolean {
        const previous: boolean = this.suppressHides;
        this.suppressHides = true;
        try {
            return action();
        } finally {
            this.suppressHides = previous;
        }
    }

    /**
     * Selects an inserted image after its load event and opens its quick
     * toolbar using the same path as a user mouse-up interaction.
     *
     * @param {HTMLImageElement} image - Loaded image to select.
     * @returns {void}
     */
    public showImageToolbarAfterLoad(image: HTMLImageElement): void {
        if (!image || !this.parent.inputElement.contains(image) ||
            !this.canRenderImageToolbar(this.parent.quickToolbarSettings)) {
            return;
        }
        if (this.parent.imageModule) {
            this.parent.imageModule.setSelectedImage(image);
        }
        this.showImageQuickToolbar(image);
    }

    /**
     * Closes every open quick toolbar except the given type so only one is open at a time.
     *
     * @param {QuickToolbarType} activeType - The quick toolbar that is about to open.
     * @returns {void}
     * @hidden
     */
    public hideOtherQuickToolbars(activeType: QuickToolbarType): void {
        for (const type of Object.keys(this.quickToolbars) as QuickToolbarType[]) {
            const toolbar: BaseQuickToolbar = this.quickToolbars[type as QuickToolbarType];
            if (type === activeType || !toolbar || !toolbar.isRendered) {
                continue;
            }
            toolbar.hidePopup();
            if (type === 'Image' && this.parent.imageModule) {
                this.parent.imageModule.clearSelectedImage();
            }
        }
    }

    /**
     * Closes every quick toolbar except the Text quick toolbar, which stays open while formatting is applied.
     *
     * @returns {void}
     * @hidden
     */
    public hideQuickToolbarsKeepingText(): void {
        if (this.suppressHides) {
            return;
        }
        this.hideOtherQuickToolbars('Text');
    }

    public hideQuickToolbars(force: boolean = false, reason: string = 'SelectionChange', originalEvent?: Event): void {
        if (this.suppressHides) {
            return;
        }
        for (const type of Object.keys(this.quickToolbars) as QuickToolbarType[]) {
            const toolbar: BaseQuickToolbar = this.quickToolbars[type as QuickToolbarType];
            if (!toolbar || !toolbar.isRendered) {
                continue;
            }
            if (force) {
                toolbar.hidePopup();
                if (type === 'Image') {
                    if (this.parent.imageModule) {
                        this.parent.imageModule.clearSelectedImage();
                    }
                }
                continue;
            }
            const eventArgs: {
                cancel: boolean;
                element: HTMLElement;
                target: HTMLElement;
                originalEvent: Event;
                event: Event;
                reason: string;
                source: string;
            } = {
                cancel: false,
                element: toolbar.element,
                target: toolbar.previousTarget || this.parent.inputElement,
                originalEvent: originalEvent,
                event: originalEvent,
                reason: reason,
                source: type
            };
            this.parent.trigger('beforePopupClose', eventArgs as never, (closeArgs: { cancel?: boolean }): void => {
                if (!closeArgs.cancel) {
                    toolbar.hidePopup();
                    if (type === 'Image') {
                        if (this.parent.imageModule) {
                            this.parent.imageModule.clearSelectedImage();
                        }
                    }
                }
            });
        }
        this.isToolbarInteracting = false;
    }

    private isAnyToolbarOpen(): boolean {
        return Object.keys(this.quickToolbars).some((type: string) => {
            const toolbar: BaseQuickToolbar = this.quickToolbars[type as QuickToolbarType];
            return !!(toolbar && toolbar.isRendered);
        });
    }

    private isEditorElement(target: Node): boolean {
        return !!(target && this.parent.element && this.parent.element.contains(target));
    }

    private isToolbarElement(target: Node): boolean {
        return Object.keys(this.quickToolbars).some((type: string) => {
            const toolbar: BaseQuickToolbar = this.quickToolbars[type as QuickToolbarType];
            return !!(toolbar && toolbar.element && target && toolbar.element.contains(target));
        });
    }

    private isEditorSubComponentElement(target: Node): boolean {
        if (!(target instanceof Element)) {
            return false;
        }
        return !!target.closest('.' + classes.CLS_EDITOR_ELEMENTS);
    }

    private viewportChangeHandler(args: { originalEvent: MouseEvent} ): void {
        this.refreshQuickToolbarPopup(args.originalEvent);
    }

    private blurHandler(args: { originalEvent?: FocusEvent }): void {
        const focusEvent: FocusEvent = args && args.originalEvent ? args.originalEvent : undefined;
        const relatedTarget: Node = focusEvent && focusEvent.relatedTarget ? focusEvent.relatedTarget as Node : null;
        const activeElement: Element | null = this.parent.inputElement && this.parent.inputElement.ownerDocument
            ? this.parent.inputElement.ownerDocument.activeElement as Element | null
            : null;
        const focusTarget: Node | null = relatedTarget || activeElement;
        if (this.parent.tableModule && !this.isEditorElement(focusTarget) && !this.isToolbarElement(focusTarget)
            && !this.isEditorSubComponentElement(focusTarget)) {
            this.parent.tableModule.hideTablePopup();
        }
        if (!this.isAnyToolbarOpen()) {
            return;
        }
        if (this.skipBlurClose || this.isToolbarInteracting || this.isToolbarElement(focusTarget) ||
            this.isEditorElement(focusTarget) || this.isEditorSubComponentElement(focusTarget)) {
            if (this.skipBlurClose) {
                this.skipBlurClose = false;
            }
            this.isToolbarInteracting = true;
            return;
        }
        this.hideQuickToolbars(false, 'EditorBlur', focusEvent);
    }

    /**
     * Refreshes the quick toolbar popups by hiding and then displaying them again
     * at a target element's location. This method iterates over all available quick
     * toolbars, checking their rendered state and visibility. If a toolbar is
     * currently visible, it is hidden and then shown again to refresh its position
     * based on the specified mouse event. Additionally, for text toolbars, any
     * previously stored status is restored after the refresh.
     *
     * @param {MouseEvent} e - The mouse event that triggers the refresh, used to
     *                         determine the new position for the toolbars.
     * @returns {void}
     */
    public refreshQuickToolbarPopup(e?: MouseEvent): void {
        for (const type of Object.keys(this.quickToolbars) as QuickToolbarType[]) {
            const toolbar: BaseQuickToolbar = this.quickToolbars[type as QuickToolbarType];
            if (toolbar && toolbar.isRendered && toolbar.element && toolbar.element.classList.contains('e-popup-open')) {
                toolbar.hidePopup();
                const target: HTMLElement = toolbar.previousTarget as HTMLElement;
                toolbar.showPopup(target, e);
                if (toolbar.type === 'Text') {
                    this.updateQuickToolbarStatus('Text');
                }
            }
        }
    }
}
