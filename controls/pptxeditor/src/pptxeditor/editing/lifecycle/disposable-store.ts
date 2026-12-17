/**
 * Scope-owned resource store for editing features (plan section 5c).
 *
 * @module @syncfusion/ej2-pptxeditor/editing/lifecycle
 *
 * Every editing component registers listeners, timers, frames, observers and
 * child scopes here; one idempotent `dispose()` releases all of them.
 */

/**
 * Anything that can release its resources exactly once.
 *
 * @private
 */
export interface IDisposable {
    /**
     * Releases the resources. Calling it again is a no-op.
     *
     * @returns {void}
     */
    dispose(): void;
}

/**
 * Observer-like object with a `disconnect` method (ResizeObserver, IntersectionObserver, ...).
 *
 * @private
 */
export interface IDisconnectable {
    /**
     * Stops observing.
     *
     * @returns {void}
     */
    disconnect(): void;
}

/**
 * Live-scope registry used by development builds and tests to detect leaks.
 *
 * @private
 */
export class LeakTracker {
    private static enabled: boolean = false;
    private static live: DisposableStore[] = [];

    /**
     * Turns tracking on or off. Disabling clears the registry.
     *
     * @param {boolean} value - Whether new stores are tracked
     * @returns {void}
     */
    public static setEnabled(value: boolean): void {
        LeakTracker.enabled = value;
        if (!value) {
            LeakTracker.live = [];
        }
    }

    /**
     * Registers a store while tracking is enabled.
     *
     * @param {DisposableStore} store - Store created by a scope
     * @returns {void}
     */
    public static register(store: DisposableStore): void {
        if (LeakTracker.enabled) {
            LeakTracker.live.push(store);
        }
    }

    /**
     * Removes a disposed store from the registry.
     *
     * @param {DisposableStore} store - Store that was disposed
     * @returns {void}
     */
    public static unregister(store: DisposableStore): void {
        const index: number = LeakTracker.live.indexOf(store);
        if (index >= 0) {
            LeakTracker.live.splice(index, 1);
        }
    }

    /**
     * Describes every tracked scope that is not disposed yet, with its live resource count.
     *
     * @returns {string[]} One `name:count` entry per live scope
     */
    public static liveScopes(): string[] {
        return LeakTracker.live.map((store: DisposableStore): string => store.name + ':' + store.size);
    }
}

/**
 * Collects disposables and releases them in reverse registration order, so
 * child scopes and later resources are released before the ones they depend on.
 *
 * @private
 */
export class DisposableStore implements IDisposable {
    /**
     * Scope name, used in leak reports.
     */
    public readonly name: string;
    private items: IDisposable[] = [];
    private disposed: boolean = false;
    private owner: DisposableStore | null = null;

    /**
     * Creates a store.
     *
     * @param {string} name - Scope name for leak reports
     */
    public constructor(name: string) {
        this.name = name;
        LeakTracker.register(this);
    }

    /**
     * True once `dispose()` has run.
     *
     * @returns {boolean} Whether the store is disposed
     */
    public get isDisposed(): boolean {
        return this.disposed;
    }

    /**
     * Number of resources currently owned.
     *
     * @returns {number} Live resource count
     */
    public get size(): number {
        return this.items.length;
    }

    /**
     * Takes ownership of a disposable. When the store is already disposed the
     * item is disposed immediately, so late registrations cannot leak.
     *
     * @param {IDisposable} item - Resource to own
     * @returns {IDisposable} The same item
     */
    public add<T extends IDisposable>(item: T): T {
        if (this.disposed) {
            item.dispose();
        } else {
            this.items.push(item);
        }
        return item;
    }

    /**
     * Creates a child scope owned by this store. It is released with the parent, and
     * removes itself from the parent when it is disposed first.
     *
     * @param {string} name - Scope name for leak reports
     * @returns {DisposableStore} The child scope
     */
    public createChild(name: string): DisposableStore {
        const child: DisposableStore = new DisposableStore(name);
        child.owner = this;
        return this.add(child);
    }

    /**
     * Registers a cleanup callback that runs once on dispose or when the returned handle is disposed.
     *
     * @param {Function} callback - Cleanup to run
     * @returns {IDisposable} Handle that runs the callback early and removes it from the store
     */
    public addCallback(callback: () => void): IDisposable {
        let done: boolean = false;
        const handle: IDisposable = {
            dispose: (): void => {
                if (done) {
                    return;
                }
                done = true;
                this.remove(handle);
                callback();
            }
        };
        return this.add(handle);
    }

    /**
     * Adds an event listener that is removed when the store is disposed.
     *
     * @param {EventTarget} target - Event target
     * @param {string} type - Event type
     * @param {EventListenerOrEventListenerObject} listener - Handler
     * @param {boolean | AddEventListenerOptions} options - Listener options
     * @returns {IDisposable} Handle that removes the listener early
     */
    public listen(
        target: EventTarget,
        type: string,
        listener: EventListenerOrEventListenerObject,
        options?: boolean | AddEventListenerOptions
    ): IDisposable {
        target.addEventListener(type, listener, options);
        return this.addCallback((): void => target.removeEventListener(type, listener, options));
    }

    /**
     * Schedules a timeout that is cancelled when the store is disposed.
     *
     * @param {Function} callback - Function to run
     * @param {number} delay - Delay in milliseconds
     * @returns {IDisposable} Handle that cancels the timeout early
     */
    public timeout(callback: () => void, delay: number): IDisposable {
        const id: number = window.setTimeout((): void => {
            handle.dispose();
            callback();
        }, delay);
        const handle: IDisposable = this.addCallback((): void => window.clearTimeout(id));
        return handle;
    }

    /**
     * Runs a callback repeatedly until the handle or the store is disposed.
     *
     * @param {Function} callback - Function to run
     * @param {number} period - Period in milliseconds
     * @returns {IDisposable} Handle that stops the interval
     */
    public interval(callback: () => void, period: number): IDisposable {
        const id: number = window.setInterval(callback, period);
        return this.addCallback((): void => window.clearInterval(id));
    }

    /**
     * Schedules an animation frame that is cancelled when the store is disposed.
     *
     * @param {Function} callback - Function to run on the frame
     * @returns {IDisposable} Handle that cancels the frame early
     */
    public frame(callback: () => void): IDisposable {
        const id: number = window.requestAnimationFrame((): void => {
            handle.dispose();
            callback();
        });
        const handle: IDisposable = this.addCallback((): void => window.cancelAnimationFrame(id));
        return handle;
    }

    /**
     * Owns an observer and disconnects it on dispose.
     *
     * @param {IDisconnectable} observer - ResizeObserver, IntersectionObserver or similar
     * @returns {IDisconnectable} The same observer
     */
    public observe<T extends IDisconnectable>(observer: T): T {
        this.addCallback((): void => observer.disconnect());
        return observer;
    }

    /**
     * Releases every owned resource in reverse order. Idempotent. An error
     * thrown by one resource is reported and does not stop the others.
     *
     * @returns {void}
     */
    public dispose(): void {
        if (this.disposed) {
            return;
        }
        this.disposed = true;
        const items: IDisposable[] = this.items;
        this.items = [];
        for (let i: number = items.length - 1; i >= 0; i--) {
            try {
                items[i as number].dispose();
            } catch (error) {
                console.error('DisposableStore "' + this.name + '": a resource failed to dispose.', error);
            }
        }
        LeakTracker.unregister(this);
        if (this.owner) {
            this.owner.remove(this);
            this.owner = null;
        }
    }

    private remove(item: IDisposable): void {
        const index: number = this.items.indexOf(item);
        if (index >= 0) {
            this.items.splice(index, 1);
        }
    }
}
