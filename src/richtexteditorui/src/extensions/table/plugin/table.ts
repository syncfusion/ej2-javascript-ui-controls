import { InsertTablePayload, TablePropertiesPayload } from '../../../common/table-payload';
import { IEditorCoreOptions } from '../../../core/base/interface';
import * as events from '../../../core/constants';
import {
    TableStyleEditor, TableStyleKeeper, TableStyleName, toggleTableStyle
} from '../table-style';


// Payload for table commands dispatched through the `tableExecution` channel.
export interface TableExecutionPayload {
    command: string;
    args?: InsertTablePayload | TablePropertiesPayload | { align?: string } | { background?: string } | unknown;
    callBack?: Function;
}

/**
 * Handles table command execution.
 *
 * @hidden
 */
export class Table {
    public parent: IEditorCoreOptions;
    private styleKeeper: TableStyleKeeper;
    private documentChanged: () => void;

    constructor(parent?: IEditorCoreOptions) {
        this.parent = parent;
        this.addEventListener();
    }

    private addEventListener(): void {
        this.parent.observer.on(events.tableExecution, this.applyTable, this);
        this.parent.observer.on(events.destroyCore, this.destroy, this);
        // Rows and columns can arrive from the quick toolbar or the inline `+` controls; both end in a document change.
        const headless: { on?: Function; off?: Function } =
            (this.parent as unknown as { editor?: { on?: Function; off?: Function } }).editor;
        if (headless && typeof headless.on === 'function') {
            this.styleKeeper = new TableStyleKeeper(headless as unknown as TableStyleEditor);
            this.documentChanged = (): void => this.styleKeeper.onDocumentChanged();
            headless.on('documentChanged', this.documentChanged);
        }
    }

    private removeEventListener(): void {
        this.parent.observer.off(events.tableExecution, this.applyTable);
        this.parent.observer.off(events.destroyCore, this.destroy);
        const headless: { off?: Function } = (this.parent as unknown as { editor?: { off?: Function } }).editor;
        if (this.documentChanged && headless && typeof headless.off === 'function') {
            headless.off('documentChanged', this.documentChanged);
        }
    }

    private applyTable(args: TableExecutionPayload): void {
        const parentRecord: { editor?: { commands?: Record<string, (...payload: unknown[]) => unknown> } } =
            this.parent as unknown as { editor?: { commands?: Record<string, (...payload: unknown[]) => unknown> } };
        const editor: { commands?: Record<string, (...payload: unknown[]) => unknown> } | undefined =
            parentRecord && parentRecord.editor;
        if (args.command === 'setTableProperties') {
            this.applyTableProperties(editor, args.args as TablePropertiesPayload);
            return;
        }
        if (args.command === 'toggleTableStyle') {
            toggleTableStyle(editor as unknown as TableStyleEditor, (args.args as { style: TableStyleName }).style);
            return;
        }
        // Translate toolbar commands to their headless editor equivalents.
        const dispatch: { command: string; args?: unknown } = this.translate(args);
        if (dispatch.command === 'mergeCells' || dispatch.command === 'splitCell') {
            // The headless editor decides whether the merge or split applies; an unavailable action is ignored.
            const can: Record<string, (payload?: unknown) => boolean> =
                (editor as unknown as { can: () => Record<string, (payload?: unknown) => boolean> }).can();
            const directional: boolean = dispatch.command === 'mergeCells' && !!dispatch.args;
            const multiCell: boolean = (editor as unknown as { getSelectedCells: () => unknown[] }).getSelectedCells().length > 1;
            if ((directional && multiCell) || !can[dispatch.command](dispatch.args)) {
                return;
            }
        }
        editor.commands[dispatch.command](dispatch.args);
    }

    // Applies every Table Properties change as one chained, single-transaction edit.
    private applyTableProperties(editor: { chain?: () => unknown; commands?: unknown }, payload: TablePropertiesPayload): void {
        type TableChain = { setTableAttributes: (attrs: unknown) => TableChain; run: () => unknown };
        let chain: TableChain = editor.chain() as TableChain;
        const steps: string[] = payload.paddingSteps || [];
        for (let i: number = 0; i < steps.length; i++) {
            chain = chain.setTableAttributes({ cellPadding: steps[i as number] });
        }
        chain.setTableAttributes(payload.attributes).run();
    }

    // Maps Table Quick Toolbar commands to headless editor commands.
    private translate(args: TableExecutionPayload): { command: string; args?: unknown } {
        const unknownArgs: unknown = args.args;
        const cellAttrs: { attribute?: string; value?: unknown; color?: string } =
         (unknownArgs as { attribute?: string; value?: unknown; color?: string });
        switch (args.command) {
        case 'tableCellBackground': {
            // Map color picker output to a cell background attribute.
            const color: string = cellAttrs.color;
            return { command: 'setCellAttributes', args: { backgroundColor: color } };
        }
        case 'setTableCellVerticalAlign': {
            const typed: { attribute?: string; value?: unknown } = cellAttrs;
            return { command: 'setCellAttributes', args: { [typed.attribute]: typed.value } };
        }
        case 'setTableCellHorizontalAlign': {
            const typed: { attribute?: string; value?: unknown } = cellAttrs;
            return { command: 'setCellAttributes', args: { [typed.attribute]: typed.value } };
        }
        case 'mergeCells':
        case 'splitCell': {
            // The primary button passes the action event; only a payload with a direction is forwarded.
            const direction: unknown = (unknownArgs as { direction?: unknown } | undefined)?.direction;
            return { command: args.command, args: direction ? { direction } : undefined };
        }
        case 'tableCellProperties':
            // The dialog sends only the modified attributes; one command keeps undo to a single step.
            return { command: 'setCellAttributes', args: args.args };
        default:
            return { command: args.command, args: args.args };
        }
    }

    /**
     * Detaches the `tableExecution` listener. Called by `EditorCore.destroy`.
     *
     * @returns {void}
     * @private
     */
    public destroy(): void {
        this.removeEventListener();
    }
}
