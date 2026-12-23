/**
 * Lifecycle tokens for asynchronous Version History operations.
 *
 * An operation captures a token when it starts and checks it before it touches
 * the store, the UI or raises an event. A token is current only while the editor
 * generation and the module instance that started it are both still in place,
 * so a result that arrives after a destroy, a `documentId` or storage change or
 * any re-bind changes nothing.
 */

/**
 * Module members the lifecycle reads.
 *
 * @hidden
 */
export interface LifecycleModule {
    /** True after the module released its resources. */
    readonly isDisposed: boolean;
}

/**
 * Editor members the lifecycle reads.
 *
 * @hidden
 */
export interface LifecycleEditor {
    /** True after the editor was destroyed. */
    isDestroyed: boolean;
    /** The module of the current binding. */
    versionHistoryModule: unknown;
}

/**
 * Captured when an operation starts.
 *
 * @hidden
 */
export interface LifecycleToken {
    /** Editor generation at capture time. */
    readonly generation: number;
    /** Module instance that started the operation. */
    readonly module: LifecycleModule;
}

/** One lifecycle per editor, kept across re-binds. */
const lifecycles: WeakMap<object, VersionHistoryLifecycle> = new WeakMap();

/**
 * Editor-level generation counter. Survives re-binds, because a re-bind creates
 * a new module instance.
 *
 * @hidden
 */
export class VersionHistoryLifecycle {
    private readonly editor: LifecycleEditor;
    private generation: number = 0;

    /**
     * @param {LifecycleEditor} editor - Editor the lifecycle belongs to.
     */
    constructor(editor: LifecycleEditor) {
        this.editor = editor;
    }

    /**
     * Returns the lifecycle of an editor, creating it on first use.
     *
     * @param {LifecycleEditor} editor - Editor.
     * @returns {VersionHistoryLifecycle} The editor's lifecycle.
     */
    public static of(editor: LifecycleEditor): VersionHistoryLifecycle {
        let lifecycle: VersionHistoryLifecycle | undefined = lifecycles.get(editor);
        if (!lifecycle) {
            lifecycle = new VersionHistoryLifecycle(editor);
            lifecycles.set(editor, lifecycle);
        }
        return lifecycle;
    }

    /**
     * Captures a token for an operation started by `module`.
     *
     * @param {LifecycleModule} module - Module that starts the operation.
     * @returns {LifecycleToken} Token.
     */
    public capture(module: LifecycleModule): LifecycleToken {
        return { generation: this.generation, module: module };
    }

    /**
     * Whether an operation may still touch the editor.
     *
     * @param {LifecycleToken} token - Token captured when the operation started.
     * @returns {boolean} `true` when the generation and the module are unchanged and alive.
     */
    public isCurrent(token: LifecycleToken): boolean {
        return !!token && token.generation === this.generation && token.module === this.editor.versionHistoryModule &&
            !token.module.isDisposed && !this.editor.isDestroyed;
    }

    /**
     * Makes every captured token stale. Called on destroy, on a `documentId` or
     * storage change and on every re-bind.
     *
     * @returns {void}
     */
    public invalidate(): void {
        this.generation++;
    }
}
