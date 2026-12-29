/**
 * Comments extension.
 *
 * `commentsExtension` is the unbound headless definition used by apps and `extend`.
 * `createCommentsExtension` configures the headless comments engine from
 * `commentSettings`, binds the add-comment shortcut, and creates the comments
 * module and the comment command plugin once `EditorCore` exists.
 *
 * The engine owns comment storage, anchors, history and persistence. A
 * read-only or disabled editor refuses every comment change through
 * `canPerform`; selecting and viewing threads stays available.
 */

import {
    CommentBeforeDeletePayload, CommentSyncStatePayload, CommentThreadsChangedPayload, ExtensionDefinition,
    commentsExtension as headlessComments
} from '@syncfusion/ej2-headless-editor';
import { RichTextEditorUI } from '../../richtexteditor-ui/richtexteditor-ui';
import { KeyBindingRegistry } from '../../richtexteditor-ui/module/keybindings';
import { CommentPermissionAction, CommentSettingsModel } from '../../richtexteditor-ui/model/index';
import { EditorExtensionDefinition, bindExtension, defineExtensionExport, shortcutsOf } from '../define';
import { CommentsModule } from './comments-module';
import { CommentCommandPlugin } from './plugin/comments';
import { threadDomId } from './ui/highlight-styles';

/**
 * Decides whether a comment change is allowed: a user is configured, the editor
 * is enabled and not read-only, and the app's `canPerform` hook allows it.
 *
 * @param {RichTextEditorUI} editor - Editor that owns the comments.
 * @param {CommentPermissionAction} action - Action the engine checks.
 * @param {object} actor - User performing the action.
 * @param {string} actor.id - Id of the user.
 * @returns {boolean} `true` when the change is allowed.
 */
function canPerform(editor: RichTextEditorUI, action: CommentPermissionAction, actor: { readonly id: string }): boolean {
    const settings: CommentSettingsModel = editor.commentSettings;
    if (!settings || !settings.user || editor.readOnly || editor.enabled === false) {
        return false;
    }
    return typeof settings.canPerform === 'function' ? settings.canPerform(action, actor) !== false : true;
}

/**
 * Builds the headless comments options from `commentSettings`. The engine
 * callbacks go to `editor.commentsModule`, which exists once `EditorCore` is created.
 *
 * @param {RichTextEditorUI} editor - Editor that owns the comments.
 * @returns {object} Headless comments options.
 */
function commentOptions(editor: RichTextEditorUI): Object {
    const settings: CommentSettingsModel = editor.commentSettings;
    const options: Record<string, unknown> = {
        documentId: settings.documentId || 'default',
        orphanPolicy: settings.orphanPolicy || 'resolve',
        canPerform: (action: CommentPermissionAction, actor: { readonly id: string }): boolean => canPerform(editor, action, actor),
        // Each highlight points to its thread card. The id also lets the resolved-thread styles target one thread.
        describedBy: (threadId: string): string => threadDomId(threadId),
        onThreadsChanged: (payload: CommentThreadsChangedPayload): void => {
            if (editor.commentsModule) {
                (editor.commentsModule as CommentsModule).onThreadsChanged(payload);
            }
        },
        onSyncStateChanged: (payload: CommentSyncStatePayload): void => {
            if (editor.commentsModule) {
                (editor.commentsModule as CommentsModule).onSyncStateChanged(payload);
            }
        },
        onBeforeThreadDelete: (payload: CommentBeforeDeletePayload, event: { cancel: boolean }): void => {
            if (editor.commentsModule) {
                (editor.commentsModule as CommentsModule).onBeforeThreadDelete(payload, event);
            }
        }
    };
    if (settings.user) {
        options['user'] = {
            id: settings.user.id,
            name: settings.user.name,
            avatarUrl: settings.user.avatarUrl,
            color: settings.user.color
        };
    }
    if (settings.provider) {
        options['provider'] = settings.provider;
    }
    return options;
}

/**
 * Binds comments to one editor.
 *
 * @param {RichTextEditorUI} editor - Editor that owns the comments.
 * @returns {ExtensionDefinition<Object>} Bound comments extension.
 */
function createCommentsExtension(editor: RichTextEditorUI): ExtensionDefinition<Object> {
    const configured: ExtensionDefinition<Object> = headlessComments.configure(commentOptions(editor));
    return bindExtension(editor, configured, {
        keyboardShortcuts: shortcutsOf(KeyBindingRegistry.getKeyboardShortcutMap(editor, 'comment'))
    }, (ed: RichTextEditorUI): void => {
        ed.commentsModule = new CommentsModule(ed);
        new CommentCommandPlugin(ed.baseEditorCore);
    });
}

/**
 * Comments extension. Pass it in `extensions` to load comments, and set
 * `commentSettings.user` to the local user.
 */
export const commentsExtension: EditorExtensionDefinition = defineExtensionExport(headlessComments, createCommentsExtension);
