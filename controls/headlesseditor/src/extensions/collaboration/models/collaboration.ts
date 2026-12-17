/**
 * Collaboration — public types for real-time collaboration via Yjs.
 *
 * This module defines the public Headless Editor collaboration contract.
 * All types are PM-free and do not depend on y-protocols or y-prosemirror internals.
 * The consumer supplies the Yjs namespace (`yjs` option); Headless never imports Yjs at runtime.
 *
 * @module model/collaboration
 */

/**
 * YjsXmlFragment — structural type of a `Y.XmlFragment` created by the consumer's Yjs.
 *
 * Declared structurally so Headless's public typings never import `yjs` (whose newer typings require
 * a newer TypeScript than some consumers use). A real `Y.XmlFragment` satisfies this interface.
 *
 * @public
 */
export interface YjsXmlFragment {
    /** Number of child nodes. */
    readonly length: number;
    /** Serializes the fragment to an XML string. */
    toString(): string;
}

/**
 * YjsNamespace — structural type of the consumer's Yjs module namespace.
 *
 * Pass the namespace you already use to create your `Y.Doc`:
 * `import * as Y from 'yjs'`. Headless never imports Yjs itself, so the editor, your `Y.Doc`,
 * awareness and providers all share one Yjs runtime.
 *
 * @public
 */
export interface YjsNamespace {
    /** Y.Doc constructor. */
    Doc: new (...args: any[]) => any;
    /** Y.XmlFragment constructor. */
    XmlFragment: new (...args: any[]) => any;
    /** Y.UndoManager constructor. */
    UndoManager: new (...args: any[]) => any;
}

/**
 * CollaborationUser — user identity data shown to remote peers as cursor/selection attribution.
 *
 * @public
 */
export interface CollaborationUser {
    /** Unique ID of the current user. */
    id?: string;

    /**
     * Display name for this user. If omitted, y-prosemirror generates `User: {clientId}`.
     *
     * @example "Alice"
     */
    name?: string;

    /**
     * Hex color code (`#RRGGBB`) for cursor and selection decoration.
     * If omitted, y-prosemirror uses `#ffa500` (orange).
     *
     * @example "#ff0000"
     */
    color?: string;

    /**
     * Additional application-specific user data. Flowed through to remote peers as-is.
     *
     * @example { avatar: 'https://...', role: 'editor' }
     */
    [key: string]: unknown;
}

/**
 * AwarenessChange — metadata emitted by Awareness 'change' event.
 *
 * Describes which remote clients have joined, updated state, or left.
 *
 * @public
 */
export interface AwarenessChange {
    /**
     * Client IDs that have joined the collaboration session.
     */
    added: number[];

    /**
     * Client IDs whose awareness state has been updated (cursor, user data, etc).
     */
    updated: number[];

    /**
     * Client IDs that have left the collaboration session.
     */
    removed: number[];
}

/**
 * CollaborationAwareness — structural interface describing the awareness contract.
 *
 * This is NOT the `Awareness` class from `y-protocols/awareness`. Instead, it defines
 * only the minimal interface that Headless needs to integrate with yCursorPlugin.
 *
 * Any object satisfying this interface can be passed to `CollaborationOptions.awareness`.
 * Typically, this is an instance of `Awareness` from y-protocols, but it can be
 * any compatible implementation.
 *
 * @public
 */
export interface CollaborationAwareness {
    /**
     * This client's numeric id. The `Awareness` class from `y-protocols` has it.
     * Version history needs it to elect the client that writes automatic snapshots.
     */
    readonly clientID?: number;

    /**
     * Get the local awareness state (this client's user, cursor, etc).
     *
     * Returns `null` if not yet set.
     *
     * @returns {Record<string, unknown> | null}
     */
    getLocalState(): Record<string, unknown> | null;

    /**
     * Set a field in the local awareness state, merging with existing state.
     *
     * @param field - Field name (e.g., 'user', 'cursor')
     * @param value - New value for the field, or null to clear it
     */
    setLocalStateField(field: string, value: unknown): void;

    /**
     * Get the awareness state of all connected peers.
     *
     * @returns Map from client ID to awareness state object
     */
    getStates(): Map<number, Record<string, unknown>>;

    /**
     * Subscribe to awareness state changes (clients joining, updating, leaving).
     *
     * @param event - Event type (currently only 'change' is supported)
     * @param handler - Callback fired with change metadata and origin
     */
    on(
        event: 'change',
        handler: (changes: AwarenessChange, origin: unknown) => void
    ): void;

    /**
     * Unsubscribe from awareness state changes.
     *
     * @param event - Event type (currently only 'change' is supported)
     * @param handler - The handler to remove
     */
    off(
        event: 'change',
        handler: (changes: AwarenessChange, origin: unknown) => void
    ): void;
}

/**
 * CollaborationCursorOptions — configuration for remote cursor and selection rendering.
 *
 * @public
 */
export interface CollaborationCursorOptions {
    /**
     * Local user identity (name, color, custom data) sent to peers.
     *
     * If omitted, no local user identity is broadcast, and remote peers
     * will see only the client ID in cursor labels.
     *
     * @example { name: 'Alice', color: '#ff0000' }
     */
    user?: CollaborationUser;

    /**
     * Custom render function for remote cursor widgets (the caret).
     *
     * y-prosemirror provides a default that renders a colored vertical line with a label.
     * Override this to render custom cursor DOM (avatars, custom styling, etc).
     *
     * @param user - The remote user whose cursor is being rendered
     * @returns A DOM element representing the cursor (will be inserted as a PM widget decoration)
     *
     * @example
     * render: (user) => {
     *   const el = document.createElement('div');
     *   el.textContent = user.name || 'Anonymous';
     *   el.style.color = user.color || '#ffa500';
     *   return el;
     * }
     */
    render?: (user: CollaborationUser) => HTMLElement;

    /**
     * Custom render function for remote text selection (highlighted range).
     *
     * y-prosemirror provides a default that renders a semi-transparent colored background.
     * Override this to customize selection appearance (custom background, border, etc).
     *
     * @param user - The remote user whose selection is being rendered
     * @returns Decoration attributes (CSS style, class, etc) applied to the selection range
     *
     * @example
     * selectionRender: (user) => ({
     *   style: `background-color: ${user.color}40; border-left: 2px solid ${user.color}`,
     *   class: 'remote-selection'
     * })
     */
    selectionRender?: (user: CollaborationUser) => Record<string, string>;
}

/**
 * CollaborationOptions — configuration passed to `collaborationExtension.configure()`.
 *
 * @public
 */
export interface CollaborationOptions {
    /**
     * The Yjs module namespace used to create `fragment` (required).
     *
     * Headless does not bundle or import Yjs. It uses exactly this instance, so documents, awareness
     * and providers created from the same `yjs` package work without a duplicate Yjs runtime.
     *
     * @example
     * import * as Y from 'yjs';
     * collaborationExtension.configure({ yjs: Y, fragment: new Y.Doc().getXmlFragment('prosemirror') });
     */
    yjs: YjsNamespace;

    /**
     * Y.XmlFragment binding the collaborative document.
     *
     * This is the Yjs shared type that holds the collaborative document content.
     * Typically created via `ydoc.getXmlFragment('prosemirror')` or similar.
     *
     * The fragment's content is synchronized bidirectionally with the editor.
     * The fragment is treated as the source of truth — any existing content in the
     * fragment is used to seed the editor, and local edits are pushed back to the fragment.
     *
     * **Important:** If you want to initialize a collaborative document with content,
     * populate the fragment before creating the Headless Editor. The editor will use
     * the fragment's content as the initial document. `config.document` is ignored
     * when collaboration is active.
     *
     * @example
     * const ydoc = new Y.Doc();
     * const fragment = ydoc.getXmlFragment('prosemirror');
     * // Optionally populate fragment with initial content
     * // ...
     * const editor = HeadlessEditor.create({
     *   extensions: [collaborationExtension.configure({ fragment })]
     * });
     */
    fragment: YjsXmlFragment;

    /**
     * Optional Awareness binding for remote cursor and selection tracking.
     *
     * If provided, enables rendering of remote user cursors and selections.
     * Omit to disable remote cursor/selection features (document sync still works).
     *
     * Typically an instance of `Awareness` from `y-protocols/awareness`, but can be
     * any object satisfying the `CollaborationAwareness` interface.
     *
     * @example
     * import { Awareness } from 'y-protocols/awareness';
     * const awareness = new Awareness(ydoc);
     * const editor = HeadlessEditor.create({
     *   extensions: [collaborationExtension.configure({ fragment, awareness })]
     * });
     */
    awareness?: CollaborationAwareness;

    /**
     * Cursor and selection rendering options (name, color, custom render functions).
     *
     * Only used if `awareness` is also provided. Ignored otherwise.
     */
    cursor?: CollaborationCursorOptions;

    /**
     * Resolves when your provider has synchronized the shared document.
     *
     * Version history waits for it before it captures, restores or writes automatic
     * snapshots, so an unsynced (empty or partial) document is never stored.
     * Omit it when the document is already synchronized when the editor is created.
     *
     * @example
     * const provider = new WebsocketProvider(url, room, ydoc);
     * collaborationExtension.configure({ yjs: Y, fragment, synced: new Promise((r) => provider.once('sync', () => r())) });
     */
    synced?: Promise<void>;

    /**
     * Opts in to collaborative comments. Threads, replies and their status are kept in the shared `Y.Doc`
     * and every collaborator sees them. Comment anchors stay in the document, as before.
     *
     * Needs `commentsExtension`. An explicit `CommentsOptions.provider` always wins over this option.
     * Until `synced` resolves (when it is set), comments cannot be written.
     *
     * @default false
     */
    comments?: boolean;

    /** Validates whether the editor schema is compatible with the shared document schema. */
    schemaGuard?: boolean;

    /**
     * Triggered when the editor schema is incompatible with the shared document schema.
     *
     * @param mismatch - The affected node and mark type names.
     */
    onSchemaIncompatible?: (mismatch: {
        missingNodes: string[]; missingMarks: string[]; changedNodes: string[]; changedMarks: string[];
    }) => void;
}
