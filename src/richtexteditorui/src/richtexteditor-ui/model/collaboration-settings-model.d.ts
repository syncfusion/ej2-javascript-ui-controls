import { ChildProperty, Property } from '@syncfusion/ej2-base';import { CollaborationAwareness, CollaborationCursorOptions, YjsNamespace, YjsXmlFragment } from '@syncfusion/ej2-headless-editor';
import {CollaboratorsPosition} from "./collaboration-settings";

/**
 * Interface for a class CollaborationSettings
 */
export interface CollaborationSettingsModel {

    /**
     * The Yjs module namespace of the application (the `yjs` package module object).
     * The editor never imports Yjs itself, so the editor, the `Y.Doc`, the awareness
     * and the provider share the one Yjs runtime of the application.
     *
     * @type {YjsNamespace}
     * @default null
     */
    yjs?: YjsNamespace;

    /**
     * The shared document fragment (a `Y.XmlFragment` created from the same `yjs`) to bind the editor to.
     * The fragment is the source of truth of the content: the `value` property is ignored while collaborating.
     *
     * @type {YjsXmlFragment}
     * @default null
     */
    fragment?: YjsXmlFragment;

    /**
     * The shared awareness channel (such as `provider.awareness`) used to broadcast presence.
     * Without it, the content syncs but remote cursors and selections are not shown.
     *
     * @type {CollaborationAwareness}
     * @default null
     */
    awareness?: CollaborationAwareness;

    /**
     * Cursor options: the local user identity (`user`) published to peers, and the
     * optional `render` and `selectionRender` functions for remote cursors and selections.
     * Requires `awareness`.
     *
     * @type {CollaborationCursorOptions}
     * @default null
     */
    cursor?: CollaborationCursorOptions;

    /**
     * Horizontal position of the active collaborators in the bar above the toolbar.
     * Possible values are `'Left'`, `'Center'` and `'Right'`. The bar is shown only when `awareness` is set.
     *
     * @type {CollaboratorsPosition}
     * @default 'Right'
     */
    avatarPosition?: CollaboratorsPosition;

    /**
     * Number of collaborator avatars shown before the rest move into the `+N` popup.
     *
     * @type {number}
     * @default 3
     */
    maxVisibleUsers?: number;

    /**
     * Resolves when the provider finished its first sync of the shared document, for example
     * `new Promise((resolve) => provider.once('sync', () => resolve()))`. Passed unchanged to the
     * Headless Editor, which waits for it before Version History captures, restores or lists.
     *
     * @type {Promise<void>}
     * @default null
     */
    synced?: Promise<void>;

    /**
     * Keeps comment threads, replies and their status in the shared `Y.Doc`, so every collaborator
     * sees them. Needs `commentsExtension`. A `commentSettings.provider` that is set takes precedence.
     * Until `synced` resolves (when it is set), comments cannot be added.
     *
     * @type {boolean}
     * @default false
     */
    comments?: boolean;

}