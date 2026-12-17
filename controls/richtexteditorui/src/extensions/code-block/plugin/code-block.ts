// Handles code block commands and NodeView registration.
import { IEditorCoreOptions } from '../../../core/base/interface';
import * as events from '../../../core/constants';
import { CodeBlockLanguageCommand, CodeBlockCopyCommand } from '../../../controller/interface';

// Payload for code block actions.
interface CodeBlockExecutionPayload {
    command: 'codeBlockLanguage' | 'codeBlockCopy';
    args: CodeBlockLanguageCommand | CodeBlockCopyCommand;
}


/**
 * Routes code block commands and NodeView registration.
 *
 * @hidden
 */
export class CodeBlockFormats {

    /** Editor core boundary this plugin is attached to. */
    public parent: IEditorCoreOptions;

    constructor(parent?: IEditorCoreOptions) {
        this.parent = parent;
        this.addEventListener();
    }

    private addEventListener(): void {
        this.parent.observer.on(events.codeBlockExecution, this.applyCodeBlockCommand, this);
        this.parent.observer.on(events.destroyCore, this.destroy, this);
    }

    private removeEventListener(): void {
        this.parent.observer.off(events.codeBlockExecution, this.applyCodeBlockCommand);
        this.parent.observer.off(events.destroyCore, this.destroy);
    }

    // Returns the selected code block text.
    public getCopyText(): string {
        return this.parent.editor.getCodeBlockContent();
    }

    // Handles code block actions.
    private applyCodeBlockCommand(args: CodeBlockExecutionPayload): void {
        switch (args.command) {
        case 'codeBlockLanguage': {
            const value: CodeBlockLanguageCommand = (args.args as CodeBlockLanguageCommand);
            this.parent.editor.commands.setCodeBlock({ language: value.language });
            break;
        }
        case 'codeBlockCopy': {
            this.copyTextToClipboard(this.getCopyText());
            break;
        }
        }
    }

    // Copy text using the Clipboard API.
    private copyTextToClipboard(text: string): void {
        navigator.clipboard.writeText(text);
    }

    /**
     * Clean up code block plugin resources.
     *
     * @returns {void}
     * @private
     */
    public destroy(): void {
        this.removeEventListener();
    }
}
