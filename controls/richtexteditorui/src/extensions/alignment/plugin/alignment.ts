import { IEditorCoreOptions } from '../../../core/base/interface';
import * as events from '../../../core/constants';

export interface AlignmentPayload {
    align: 'left' | 'center' | 'right' | 'justify';
}

interface AlignmentExecutionPayload {
    command: string;
    args: AlignmentPayload;
    callBack: Function;
}

/**
 * Handles alignment command execution.
 *
 * @hidden
 */
export class Alignment {
    public parent: IEditorCoreOptions;

    constructor(parent?: IEditorCoreOptions) {
        this.parent = parent;
        this.addEventListener();
    }

    private addEventListener(): void {
        this.parent.observer.on(events.alignmentxecution, this.applyAlignment, this);
        this.parent.observer.on(events.destroyCore, this.destroy, this);
    }

    private removeEventListener(): void {
        this.parent.observer.off(events.alignmentxecution, this.applyAlignment);
        this.parent.observer.off(events.destroyCore, this.destroy);
    }

    private applyAlignment(args: AlignmentExecutionPayload): void {
        this.parent.editor.commands.setTextAlign(args.args);
        if (args.callBack) {
            args.callBack({ commmand: args.command });
        }
    }

    /**
     * Clean up alignment plugin resources
     *
     * @returns {void}
     * @private
     */
    public destroy(): void {
        this.removeEventListener();
    }
}
