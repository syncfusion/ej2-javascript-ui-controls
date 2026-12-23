import { addClass, isNullOrUndefined, Observer, removeClass, EventHandler } from '@syncfusion/ej2-base';
import { IEditorCoreOptions } from './interface';
import { ValueFormat } from '../../richtexteditor-ui/interface';
import * as events from '../../common/constant';
import { HeadlessEditor, ExtensionDefinition, EditorConfig, DocumentRoot, placeholderExtension, InsertContentPayload } from '@syncfusion/ej2-headless-editor';
import * as classes from '../../common/classes';
import { EditorCommandName } from '../../controller/interface';
import * as coreEvents from '../constants';

/**
 * EditorCore - Headless editor runtime that handles document model and rendering.
 * This is the internal engine that powers the RichTextEditor component.
 */
export class EditorCore {
    // State management for the headless runtime per lifecycle spec section 7.2
    private isInitialized: boolean = false;
    private isMounted: boolean = false;
    private inputElement!: HTMLElement;
    private readonly inputHandler: EventListener = this.onInputHandler.bind(this);
    private readonly keyUpHandler: EventListener = this.onKeyUphandler.bind(this);
    private readonly keyDownHandler: EventListener = this.onKeyDownhandler.bind(this);

    public observer: Observer;
    public editor: HeadlessEditor;

    public lastSelection: any;

    constructor(options: IEditorCoreOptions) {
        this.observer = new Observer(this);
        this.mount(options.hostElement, options);
    }

    private wireEvents(): void {
        EventHandler.add(this.inputElement, 'input', this.inputHandler, this);
        EventHandler.add(this.inputElement, 'keyup', this.keyUpHandler, this);
        EventHandler.add(this.inputElement, 'keydown', this.keyDownHandler, this);
        EventHandler.add(this.inputElement, 'mouseup', this.onMouseUpHandler, this);
        this.observer.on(events.modelChanged, this.onPropertyChanged, this);
        this.observer.on(events.executeCommand, this.executeCommand, this);
        this.observer.on(events.selectRange, this.selectRangeHandler, this);
    }

    private unwireEvents(): void {
        if (!this.inputElement) {
            return;
        }
        EventHandler.remove(this.inputElement, 'input', this.inputHandler);
        EventHandler.remove(this.inputElement, 'keyup', this.keyUpHandler);
        EventHandler.remove(this.inputElement, 'keydown', this.keyDownHandler);
        EventHandler.remove(this.inputElement, 'mouseup', this.onMouseUpHandler);
        this.observer.off(events.modelChanged, this.onPropertyChanged);
        this.observer.off(events.executeCommand, this.executeCommand);
        this.observer.off(events.selectRange, this.selectRangeHandler);
    }

    /**
     * Mount the editor runtime into a host element.
     *
     * Per lifecycle spec section 4.2, called from EditorBase.render().
     *
     * @param {HTMLElement} hostElement - Editor host element
     * @param {IEditorCoreOptions} options - Mount options.
     * @returns {void} The mounted editable input element.
     */
    public mount(hostElement: HTMLElement, options: IEditorCoreOptions): void {
        const extensions: ExtensionDefinition<Object>[] = options.extensions;
        const editorOptions: EditorConfig = {
            extensions: extensions,
            autoSaveSelectionOnBlur: true,
            enableInputRules: options.enableAutoFormat !== false,
            enableTabKey: options.enableTabKeyIndent !== false,
            readOnly: options.readonly
        };
        if (options.clipboard) {
            editorOptions.clipboard = options.clipboard;
        }
        if (!isNullOrUndefined(options.content) && options.valueFormat === 'html') {
            editorOptions.content = options.content;
            editorOptions.contentFormat = 'html';
        } else if (!isNullOrUndefined(options.content) && options.valueFormat === 'markdown') {
            editorOptions.content = options.content;
            editorOptions.contentFormat = 'markdown';
        } else if (options.valueFormat === 'json' && options.documentRoot) {
            editorOptions.document = options.documentRoot;
        }
        this.editor = HeadlessEditor.create(editorOptions);
        this.editor.mount(hostElement);
        const contentElement: HTMLElement | null = hostElement.querySelector('.ProseMirror');
        if (!contentElement) {
            throw new Error('EditorCore: Contenteditable element not found after mounting.');
        }
        this.inputElement = contentElement;
        addClass([this.inputElement], 'e-content');
        this.inputElement.setAttribute('aria-label' , 'Rich Text Editor');
        this.inputElement.setAttribute('aria-multiline', 'true');
        this.inputElement.setAttribute('role', 'textbox');
        this.applyRtl(options.enableRtl);
        this.wireEvents();
        this.isMounted = true;
        this.isInitialized = true;
    }

    protected applyRtl(enableRtl: boolean): void {
        if (this.inputElement) {
            this.inputElement.setAttribute('dir', enableRtl ? 'rtl' : 'ltr');
            if (enableRtl) {
                addClass([this.inputElement], classes.CLS_RTL);
            } else {
                removeClass([this.inputElement], classes.CLS_RTL);
            }
        }
    }

    //  Onproperty changed
    private onPropertyChanged(props: { [key: string]: Object }): void {
        if (!this.isMounted || !this.isInitialized) {
            return;
        }
        const newProperties: IEditorCoreOptions = props.newProperties;
        const oldProperties: IEditorCoreOptions = props.oldProperties;
        for (const prop of Object.keys(newProperties)) {
            switch (prop) {
            case 'placeholder':
                if (!isNullOrUndefined(newProperties.placeholder) && newProperties.placeholder !== oldProperties?.placeholder) {
                    this.editor.setOptions({extensions: [placeholderExtension.configure({
                        placeholder: newProperties.placeholder,
                        emptyNodeClass: 'e-placeholder-enabled',
                        emptyEditorClass: 'e-rte-ui-empty',
                        dataAttribute: 'placeholder',
                        showOnlyCurrent: false,
                        showOnlyWhenEditable: false,
                        showOnlyWhenEditorEmpty: true
                    })]});
                }
                break;
            case 'value':
                if (!isNullOrUndefined(newProperties.value) && newProperties.value !== oldProperties?.value) {
                    // Resolve the target format from the change-set. The valueFormat
                    // change itself is handled in richtexteditor-ui.ts, so no format
                    // state is tracked here.
                    const nextFormat: ValueFormat = newProperties.valueFormat;
                    if (nextFormat === 'markdown' && typeof newProperties.value === 'string') {
                        this.editor.setMarkdown(newProperties.value);
                    } else if (nextFormat === 'html' && typeof newProperties.value === 'string') {
                        this.editor.setContent(newProperties.value);
                    } else {
                        this.editor.setDocument(newProperties.value as unknown as DocumentRoot);
                    }
                }
                break;
            case 'enableRtl':
                if (!isNullOrUndefined(newProperties.enableRtl)) {
                    this.applyRtl(newProperties.enableRtl);
                }
                break;
            case 'enableAutoFormat':
                if (!isNullOrUndefined(newProperties.enableAutoFormat)) {
                    this.editor.setOptions({
                        enableInputRules: newProperties.enableAutoFormat
                    });
                }
                break;
            case 'enableTabKeyIndent':
                if (!isNullOrUndefined(newProperties.enableTabKeyIndent)) {
                    this.editor.setOptions({
                        enableTabKey: newProperties.enableTabKeyIndent
                    });
                }
                break;
            case 'readonly':
                this.editor.setOptions({
                    readOnly: newProperties.readonly
                });
                break;
            default:
                break;
            }
        }
    }

    /**
     * Destroy the editor runtime and cleanup resources.
     *
     * Per lifecycle spec section 6.3, called from EditorBase.destroy().
     *
     * @returns {void}
     */
    public destroy(): void {
        // Idempotent guard per lifecycle spec section 7.2
        if (!this.isMounted) {
            return;
        }
        this.unwireEvents();
        this.editor.destroy();
        this.observer.notify(coreEvents.destroyCore, this);
        // Cleanup placeholder: In full implementation, would clean up
        // document model, event listeners, and rendering resources
        this.isInitialized = false;
        this.isMounted = false;
    }

    public getInputElement(): HTMLElement {
        return this.inputElement;
    }

    private selectRangeHandler(args: { range: Range }): void {
        const selection: Selection = window.getSelection();
        selection.removeAllRanges();
        selection.addRange(args.range);
    }

    /**
     * Observer-bound handler for the `executeCommand` event.
     *
     * Per the EJ2 Observer contract, the registered handler receives the
     * single `argument` object that was passed to `observer.notify`. The
     * callers (`EditorController.process` and `EditorController.execute`)
     * send `{ action, args, callBack }`, so we read the command from
     * `payload.action` and dispatch inline commands through the
     * `inline-executeAction` event. The bound inline plugin handles that event.
     *
     * @param payload - Observer payload from `notify('executeCommand', ...)`.
     * @returns {void}
     * @hidden
     */
    /* eslint-disable */
    public executeCommand(payload: { action: EditorCommandName; args?: unknown; callBack?: Function }): void {
        if (!payload || typeof payload.action !== 'string') {
            return;
        }
        const command: EditorCommandName = payload.action;
        switch (command) {
            case 'bold':
            case 'italic':
            case 'underline':
            case 'strikethrough':
            case 'subscript':
            case 'superscript':
            case 'lowercase':
            case 'uppercase':
            case 'fontColor':
            case 'backgroundColor':
            case 'setFontFamily':
                this.observer.notify(coreEvents.inlineExecution, {
                    command: command,
                    args: payload.args,
                    callBack: payload.callBack
                });
                break;
            case 'setFontSize':
                this.observer.notify(coreEvents.inlineExecution, {
                    command: command,
                    args: payload.args,
                    callBack: payload.callBack
                });
                break;
            case 'inlineCode':
            case 'clearFormat':
            case 'formatPainter':
            case 'copyFormat':
            case 'pasteFormat':
            case 'stopFormatPainter':
            case 'clearCopiedFormat':
            case 'indent':
            case 'outdent':
                this.observer.notify(coreEvents.inlineExecution, {
                    command: command,
                    args: payload.args,
                    callBack: payload.callBack
                });
                break;
            case 'setLineHeight':
                this.observer.notify(coreEvents.lineHeightExecution, {
                    command: command,
                    args: payload.args,
                    callBack: payload.callBack
                });
                break;
            case 'heading1':
            case 'heading2':
            case 'heading3':
            case 'heading4':
            case 'paragraph':
            case 'blockQuote':
            case 'codeBlock':
            case 'horizontalRule':
            case 'callout':
            case 'collapsible':
                this.observer.notify(coreEvents.blockExecution, {
                    command: command,
                    args: payload.args,
                    callBack: payload.callBack
                });
                break;
            case 'undo':
            case 'redo':
                this.observer.notify(coreEvents.undoRedoExecution, {
                    command: command,
                    args: payload.args,
                    callBack: payload.callBack
                });
                break;

            case 'numberedList':
            case 'bulletList':
            case 'setListStyle':
            case 'checklist':
                this.observer.notify(coreEvents.listExecution, {
                    command: command,
                    args: payload.args,
                    callBack: payload.callBack
                });
                break;
            case 'setTextAlign':
                this.observer.notify(coreEvents.alignmentxecution, {
                    command: command,
                    args: payload.args,
                    callBack: payload.callBack
                });
                break;
            case 'link':
                this.observer.notify(coreEvents.linkExecution, {
                    command: command,
                    args: payload.args,
                    callback: payload.callBack
                });
                break;
            case 'insertTable':
            case 'insertRowBefore':
            case 'insertRowAfter':
            case 'deleteRow':
            case 'insertColumnBefore':
            case 'insertColumnAfter':
            case 'deleteColumn':
            case 'toggleHeaderRow':
            case 'toggleHeaderColumn':
            case 'toggleRowNumbers':
            case 'tableCellBackground':
            case 'setTableCellVerticalAlign':
            case 'setTableCellHorizontalAlign':
            case 'tableCellProperties':
            case 'deleteTable':
            case 'toggleTableStyle':
            case 'mergeCells':
            case 'splitCell':
            case 'setTableProperties':
                this.observer.notify(coreEvents.tableExecution, {
                    command: command,
                    args: payload.args,
                    callback: payload.callBack
                });
                break;
            case 'audioInsert':
            case 'audioUpdate':
            case 'removeAudio':
            case 'captionAudio':
            case 'alignAudio':
            case 'setAlignAudio':
            case 'displayAudio':
            case 'inlineAudio':
            case 'breakAudio':
            case 'wrapTextAudio':
            case 'setWrapTextAudio':
            case 'replaceAudio':
            case 'playbackAudio':
                this.observer.notify(coreEvents.audioExecution, {
                    command: command,
                    args: payload.args,
                    callback: payload.callBack
                });
                break;
            case 'videoInsert':
            case 'videoUpdate':
            case 'removeVideo':
            case 'captionVideo':
            case 'alignVideo':
            case 'setAlignVideo':
            case 'displayVideo':
            case 'inlineVideo':
            case 'breakVideo':
            case 'wrapTextVideo':
            case 'setWrapTextVideo':
            case 'dimensionVideo':
            case 'replaceVideo':
            case 'playbackVideo':
                this.observer.notify(coreEvents.videoExecution, {
                    command: command,
                    args: payload.args,
                    callback: payload.callBack
                });
                break;
            case 'imageInsert':
            case 'imageUpdate':
            case 'removeImage':
            case 'altText':
            case 'caption':
            case 'alignImage':
            case 'setAlignImage':
            case 'displayImage':
            case 'inlineImage':
            case 'breakImage':
            case 'wrapTextImage':
            case 'setWrapTextImage':
            case 'dimensionImage':
            case 'replaceImage':
                this.observer.notify(coreEvents.imageExecution, {
                    command: command,
                    args: payload.args,
                    callback: payload.callBack
                });
                break;
            case 'insertContent':
                this.editor.commands.insertContent( payload.args as InsertContentPayload );
                break;
            case 'addComment':
            case 'replyComment':
            case 'editComment':
            case 'deleteComment':
            case 'deleteCommentThread':
            case 'resolveComment':
            case 'reopenComment':
                this.observer.notify(coreEvents.commentExecution, {
                    command: command,
                    args: payload.args,
                    callBack: payload.callBack
                });
                break;
            case 'trackChanges':
            case 'enableTrackChanges':
            case 'disableTrackChanges':
            case 'acceptTrackedChanges':
            case 'rejectTrackedChanges':
            case 'acceptAllTrackedChanges':
            case 'rejectAllTrackedChanges':
                this.observer.notify(coreEvents.trackChangesExecution, {
                    command: command,
                    args: payload.args,
                    callBack: payload.callBack
                });
                break;
            case 'codeBlockLanguage':
            case 'codeBlockCopy':
                this.observer.notify(coreEvents.codeBlockExecution, {
                    command: command,
                    args: payload.args,
                    callback: payload.callBack
                });
                break;
            default:
                break;
        }
    }

    private onKeyUphandler(args: KeyboardEvent): void {
        this.observer.notify('editor-keyup', { originalEvent: args} );
    }

    private onKeyDownhandler(args: KeyboardEvent): void {
        this.observer.notify('editor-keydown', { originalEvent: args });
    }

    private onMouseUpHandler(args: MouseEvent): void {
        this.observer.notify('editor-mouseup', { originalEvent: args });
    }

    private onInputHandler(args: InputEvent): void {
        this.observer.notify('editor-input', { originalEvent: args });
    }

    public saveSelection() {
        return this.editor.integration.getState().selection;
    }

    public restoreSelection(savedSelection: any) {
        const resolvedSelection = savedSelection.getBookmark().resolve(this.editor.integration.getState().doc);
        this.editor.integration.getView().dispatch(this.editor.integration.getState().tr.setSelection(resolvedSelection));
    }

    public focusEditorView(): void {
        this.inputElement.focus();
    }

    public updateLastSelection(): void {
        this.lastSelection = this.saveSelection();
    }
}

