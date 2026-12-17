/**
 * Comments command plugin.
 *
 * Routes the comment commands sent by `EditorController.process` on the
 * `comment-executeAction` channel to the headless comment commands, so every
 * user change raises `beforeCommandExecute` and `commandExecuted`. Selecting a thread
 * is not routed here: it does not change the document and stays available in
 * a read-only editor.
 */

import {
    CommentContentCommand, CommentEditCommand, CommentMessageCommand, CommentReplyCommand, CommentThreadCommand
} from '../../../controller/interface';
import { IEditorCoreOptions } from '../../../core/base/interface';
import * as events from '../../../core/constants';
import { CommandHandler, CommandPlugin } from '../../command-plugin';

/** Headless comment commands used by the plugin. */
interface CommentCommandsLike {
    createThread(payload: Object): boolean;
    createComment(payload: Object): boolean;
    updateComment(payload: Object): boolean;
    removeComment(payload: Object): boolean;
    deleteThread(payload: Object): boolean;
    resolveThread(payload: Object): boolean;
    reopenThread(payload: Object): boolean;
}

/**
 * Returns the headless comment commands.
 *
 * @param {IEditorCoreOptions} core - Editor core.
 * @returns {CommentCommandsLike} Commands.
 */
function commandsOf(core: IEditorCoreOptions): CommentCommandsLike {
    return core.editor.commands as unknown as CommentCommandsLike;
}

/** Command name to headless call. */
const COMMENT_HANDLERS: Record<string, CommandHandler> = {
    addComment: (core: IEditorCoreOptions, args: Object): void => {
        commandsOf(core).createThread({ content: (args as CommentContentCommand).content });
    },
    replyComment: (core: IEditorCoreOptions, args: Object): void => {
        const value: CommentReplyCommand = args as CommentReplyCommand;
        commandsOf(core).createComment({ threadId: value.threadId, content: value.content });
    },
    editComment: (core: IEditorCoreOptions, args: Object): void => {
        const value: CommentEditCommand = args as CommentEditCommand;
        commandsOf(core).updateComment({ threadId: value.threadId, messageId: value.messageId, content: value.content });
    },
    deleteComment: (core: IEditorCoreOptions, args: Object): void => {
        const value: CommentMessageCommand = args as CommentMessageCommand;
        commandsOf(core).removeComment({ threadId: value.threadId, messageId: value.messageId });
    },
    deleteCommentThread: (core: IEditorCoreOptions, args: Object): void => {
        commandsOf(core).deleteThread({ id: (args as CommentThreadCommand).threadId });
    },
    resolveComment: (core: IEditorCoreOptions, args: Object): void => {
        commandsOf(core).resolveThread({ id: (args as CommentThreadCommand).threadId });
    },
    reopenComment: (core: IEditorCoreOptions, args: Object): void => {
        commandsOf(core).reopenThread({ id: (args as CommentThreadCommand).threadId });
    }
};

/**
 * Comment command plugin. Created by `commentsExtension` once `EditorCore` exists.
 *
 * @hidden
 */
export class CommentCommandPlugin extends CommandPlugin {
    constructor(parent: IEditorCoreOptions) {
        super(parent, events.commentExecution, COMMENT_HANDLERS, true);
    }
}
