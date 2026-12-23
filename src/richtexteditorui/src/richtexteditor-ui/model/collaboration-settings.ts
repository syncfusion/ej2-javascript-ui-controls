import { ChildProperty, Property } from '@syncfusion/ej2-base';
import { CollaborationAwareness, CollaborationCursorOptions, YjsNamespace, YjsXmlFragment } from '@syncfusion/ej2-headless-editor';

/**
 * Position of the collaborators bar content.
 *
 */
export type CollaboratorsPosition = 'Left' | 'Center' | 'Right';

/**
 * Configures Real-Time Collaboration. Read when `collaborationExtension` is bound,
 * so changes made after render take effect after the editor is re-rendered.
 *
 * - `yjs` - The Yjs module namespace of the application. Required.
 * - `fragment` - The shared `Y.XmlFragment` the editor binds to. Required.
 * - `awareness` - Presence channel used for remote cursors and selections.
 * - `cursor` - Local user identity and remote cursor options.
 * - `avatarPosition` - Alignment of the active collaborators bar.
 * - `maxVisibleUsers` - Avatars shown before the `+N` popup.
 * - `comments` - Keeps comment threads in the shared document, so every collaborator sees them.
 *
 * The application owns the `Y.Doc`, the provider and the persistence layer.
 */
export class CollaborationSettings extends ChildProperty<CollaborationSettings> {
    /**
     * The Yjs module namespace of the application (the `yjs` package module object).
     * The editor never imports Yjs itself, so the editor, the `Y.Doc`, the awareness
     * and the provider share the one Yjs runtime of the application.
     *
     * @type {YjsNamespace}
     * @default null
     */
    @Property(null)
    public yjs: YjsNamespace;

    /**
     * The shared document fragment (a `Y.XmlFragment` created from the same `yjs`) to bind the editor to.
     * The fragment is the source of truth of the content: the `value` property is ignored while collaborating.
     *
     * @type {YjsXmlFragment}
     * @default null
     */
    @Property(null)
    public fragment: YjsXmlFragment;

    /**
     * The shared awareness channel (such as `provider.awareness`) used to broadcast presence.
     * Without it, the content syncs but remote cursors and selections are not shown.
     *
     * @type {CollaborationAwareness}
     * @default null
     */
    @Property(null)
    public awareness: CollaborationAwareness;

    /**
     * Cursor options: the local user identity (`user`) published to peers, and the
     * optional `render` and `selectionRender` functions for remote cursors and selections.
     * Requires `awareness`.
     *
     * @type {CollaborationCursorOptions}
     * @default null
     */
    @Property(null)
    public cursor: CollaborationCursorOptions;

    /**
     * Horizontal position of the active collaborators in the bar above the toolbar.
     * Possible values are `'Left'`, `'Center'` and `'Right'`. The bar is shown only when `awareness` is set.
     *
     * @type {CollaboratorsPosition}
     * @default 'Right'
     */
    @Property('Right')
    public avatarPosition: CollaboratorsPosition;

    /**
     * Number of collaborator avatars shown before the rest move into the `+N` popup.
     *
     * @type {number}
     * @default 3
     */
    @Property(3)
    public maxVisibleUsers: number;

    /**
     * Resolves when the provider finished its first sync of the shared document, for example
     * `new Promise((resolve) => provider.once('sync', () => resolve()))`. Passed unchanged to the
     * Headless Editor, which waits for it before Version History captures, restores or lists.
     *
     * @type {Promise<void>}
     * @default null
     */
    @Property(null)
    public synced: Promise<void>;

    /**
     * Keeps comment threads, replies and their status in the shared `Y.Doc`, so every collaborator
     * sees them. Needs `commentsExtension`. A `commentSettings.provider` that is set takes precedence.
     * Until `synced` resolves (when it is set), comments cannot be added.
     *
     * @type {boolean}
     * @default false
     */
    @Property(false)
    public comments: boolean;
}
