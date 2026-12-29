import { RichTextEditorUI } from '../richtexteditor-ui/richtexteditor-ui';
import { IEditorCoreOptions } from '../core/base/interface';
import { EditorCommandName } from './interface';
import { CommandExecutedEventArgs, CommandSource } from '../common/command-catalog';
import { CommandPipeline, CommandRequest } from './command-pipeline';
import { HeadlessEditor, SelectedCell, SelectedNode, SelectionContext, SelectionMark } from '@syncfusion/ej2-headless-editor';


export class EditorController {
    private editorCore: IEditorCoreOptions;
    private pipeline: CommandPipeline;

    constructor(editorCore: IEditorCoreOptions) {
        this.editorCore = editorCore;
        this.pipeline = new CommandPipeline(editorCore);
    }

    /**
     * Runs a command through the command pipeline.
     *
     * @param  {RichTextEditorUI} self - specifies the self element.
     * @param  {CommandRequest} request - the command, value, source and originating event.
     * @returns {Promise<CommandExecutedEventArgs>} Resolves with the `commandExecuted` arguments.
     * @hidden
     */
    public run(self: RichTextEditorUI, request: CommandRequest): Promise<CommandExecutedEventArgs> {
        return this.pipeline.run(self, request);
    }

    /**
     * Runs a command from a UI entry point.
     *
     * @param  {RichTextEditorUI} self - specifies the self element.
     * @param  {EditorCommandName} command - the command name.
     * @param  {MouseEvent|KeyboardEvent} event - the originating DOM event.
     * @param  {unknown} value - optional command value.
     * @param  {Partial<CommandRequest>} options - source and request type; the source defaults to `api`.
     * @returns {void}
     * @hidden
     */
    public process(self: RichTextEditorUI, command: EditorCommandName, event?: MouseEvent | KeyboardEvent,
                   value?: unknown, options?: { source?: CommandSource; requestType?: string; context?: Object }): void {
        this.pipeline.run(self, {
            command: command,
            value: value,
            source: options && options.source ? options.source : 'api',
            originalEvent: event,
            requestType: options && options.requestType,
            context: options && options.context
        });
    }

    /**
     * Executes a built-in editor command without raising command events.
     *
     * @param {EditorCommandName}command - The built-in command name to execute.
     * @param {unknown}value - Optional value associated with the command.
     * @returns {void}
     * @hidden
     */
    public execute(command: EditorCommandName, value?: unknown): void {
        if (!this.editorCore || !this.editorCore.observer) {
            return;
        }
        this.pipeline.runInternal(command, value);
    }

    /**
     * Gets the command pipeline.
     *
     * @returns {CommandPipeline} The pipeline of this editor.
     * @hidden
     */
    public getPipeline(): CommandPipeline {
        return this.pipeline;
    }

    /**
     * Returns the first block at the current selection.
     *
     * @returns {object | null} The selected block, or null.
     * @private
     */
    private getSelectedBlock(): { node: { type: string; attrs: Record<string, unknown> }; source: string } | null {
        return this.editorCore.editor.getSelectedBlocks()[0];
    }

    /**
     * Returns the names of the marks that are currently active at the selection
     * or cursor position, based on the headless editor's selection context.
     *
     * @returns {Set<string>} The set of active mark names, or an empty set.
     * @private
     */
    private getActiveMarks(): Set<string> {
        const marks: Set<string> = new Set<string>();
        const editor: HeadlessEditor = this.editorCore.editor;
        if (!editor) {
            return marks;
        }
        const ctx: SelectionContext = editor.getSelectionContext();
        if (ctx && ctx.marks) {
            ctx.marks.forEach((mark: SelectionMark): void => {
                if (mark.state === 'active') {
                    marks.add(mark.type);
                }
            });
        }
        return marks;
    }

    /**
     * Returns whether the named mark is active at the current selection or
     * cursor position.
     *
     * @param {string} name - The mark name (e.g. 'bold', 'italic', 'underline')
     * @returns {boolean} `true` if the mark is active, otherwise `false`
     * @hidden
     */
    public isMarkActive(name: string): boolean {
        return this.getActiveMarks().has(name);
    }

    /**
     * Returns the attribute map of the named mark at the current selection
     * (e.g. color / backgroundColor / fontFamily / fontSize for 'textStyle').
     * Returns `null` if the mark is not present.
     *
     * @param {string} name - The mark name (e.g. 'textStyle')
     * @returns {Record<string, unknown> | null} The mark attribute map, or null
     * @hidden
     */
    public getMarkAttributes(name: string): Record<string, unknown> | null {
        const editor: HeadlessEditor = this.editorCore.editor;
        if (!editor) {
            return null;
        }
        const ctx: SelectionContext = editor.getSelectionContext();
        const mark: SelectionMark | undefined = ctx && ctx.marks
            ? ctx.marks.find((item: SelectionMark): boolean => item.type === name) : undefined;
        return mark ? mark.attrs : null;
    }

    /**
     * To get whether undo is able to be executed.
     *
     * @returns {boolean} Whether undo is able to be executed.
     * @hidden
     */
    public canUndo(): boolean {
        return this.editorCore.editor.can().undo();
    }

    /**
     * To get whether redo is able to be executed.
     *
     * @returns {boolean} Whether undo is able to be executed.
     * @hidden
     */
    public canRedo(): boolean {
        return this.editorCore.editor.can().redo();
    }

    /**
     * Returns the current undo/redo stack index.
     *
     * @returns {undefined | number} The stack index.
     * @private
     */
    private getCurrentStackIndex(): undefined | number {
        return 0;
    }

    /**
     * Returns the selection from the editor host document.
     *
     * @returns {Selection} The document selection.
     * @private
     */
    private getWindowSelection(): Selection {
        return this.editorCore.hostElement.ownerDocument.getSelection();
    }

    /**
     * Returns the DOM element for the first selected block.
     *
     * @returns {HTMLElement} The selected block element.
     * @hidden
     */
    public getSelectedBlockElem(): HTMLElement {
        return this.editorCore.editor.getSelectedBlocks()[0].dom;
    }

    /**
     * Returns the attributes of every selected table cell.
     *
     * @returns {Record<string, unknown>[]} One attribute map per selected cell.
     * @hidden
     */
    public getSelectedCellAttributes(): Record<string, unknown>[] {
        return this.editorCore.editor.getSelectedCells().map((cell: SelectedCell): Record<string, unknown> => cell.node.attrs);
    }

    /**
     * Returns the DOM elements for every selected block.
     *
     * @returns {HTMLElement[]} The selected block elements.
     * @hidden
     */
    public getSelectedBlockElements(): HTMLElement[] {
        const elementArray: HTMLElement[] = [];
        const blocks: SelectedNode[] = this.editorCore.editor.getSelectedBlocks();
        if (blocks.length === 0) {
            return elementArray;
        }
        for (let i: number = 0; i < blocks.length; i++) {
            const element: HTMLElement = blocks[i as number].dom;
            elementArray.push(element);
        }
        return elementArray;
    }
}
