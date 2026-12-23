import { LineHeightCommand } from '../../../controller/interface';
import { IEditorCoreOptions } from '../../../core/base/interface';
import * as events from '../../../core/constants';

/**
 * Closed set of unitless multipliers accepted by the headless line-height extension.
 * Anything else is ignored so the document is not mutated with an unsupported style.
 */
const SUPPORTED_LINE_HEIGHTS: string[] = ['1', '1.15', '1.5', '2', '2.5', '3'];

interface LineHeightExecutionPayload {
    command: string;
    args: LineHeightCommand;
    callBack?: Function;
}

/**
 * Applies or clears a unitless line-height multiplier on the selected text block.
 *
 * @hidden
 */
export class LineHeight {
    public parent: IEditorCoreOptions;

    constructor(parent?: IEditorCoreOptions) {
        this.parent = parent;
        this.addEventListener();
    }

    private addEventListener(): void {
        this.parent.observer.on(events.lineHeightExecution, this.applyLineHeight, this);
        this.parent.observer.on(events.destroyCore, this.destroy, this);
    }

    private removeEventListener(): void {
        this.parent.observer.off(events.lineHeightExecution, this.applyLineHeight);
        this.parent.observer.off(events.destroyCore, this.destroy);
    }

    /**
     * Applies or clears line height. Unsupported multipliers are ignored.
     *
     * @param {LineHeightExecutionPayload} args - Command payload from the editor core
     * @returns {void}
     * @private
     */
    public applyLineHeight(args: LineHeightExecutionPayload): void {
        const value: string = args.args && args.args.lineHeight ? args.args.lineHeight.trim() : '';
        if (!value || value === 'Default') {
            this.parent.editor.commands.unsetLineHeight();
        } else if (SUPPORTED_LINE_HEIGHTS.indexOf(value) !== -1) {
            this.parent.editor.commands.setLineHeight({ lineHeight: value });
        }
    }

    /**
     * Clean up line height plugin resources.
     *
     * @returns {void}
     * @private
     */
    public destroy(): void {
        this.removeEventListener();
    }
}
