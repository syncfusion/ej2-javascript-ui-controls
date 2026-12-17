/**
 * Persistence adapters (source spec 12-core-runtime.md §9). Temporary threads are never persisted.
 */
import { ThreadState, ComposerState, Connector, RecentFile, PermissionMode } from './types';

export interface Preferences {
    model?: string;
    interactionMode?: 'agent' | 'plan' | 'ask';
    selectedAgentId?: string | null;
    colorScheme?: string;
    sidebar?: string;
    permissions?: { [connectorTool: string]: string };
    connectors?: { [connectorId: string]: boolean };
    /** MCP connectors added by the user (without their tokens). */
    customConnectors?: Connector[];
    /** Files the user uploaded recently (offered in the @ menu). */
    recentFiles?: RecentFile[];
    /** Selected permission mode (`auto`, `manual`, `plan`) when `enablePermissionMode` is true. */
    permissionMode?: PermissionMode;
}

export interface Draft {
    segments: ComposerState['segments'];
    quote: string | null;
    tools: string[];
}

export interface PersistenceAdapter {
    loadThreads(): Promise<ThreadState[]>;
    saveThread(thread: ThreadState): void;
    deleteThread(id: string): void;
    deleteAll(): void;
    loadPreferences(): Promise<Preferences>;
    savePreferences(p: Preferences): void;
    loadDraft(threadId: string): Promise<Draft | null>;
    saveDraft(threadId: string, d: Draft | null): void;
}

/** In-memory adapter (temporary chats, tests, SSR). */
export class MemoryPersistence implements PersistenceAdapter {
    protected threads: { [id: string]: ThreadState } = {};
    protected prefs: Preferences = {};
    protected drafts: { [id: string]: Draft } = {};

    public loadThreads(): Promise<ThreadState[]> {
        return Promise.resolve(Object.keys(this.threads).map((k: string): ThreadState => this.threads[k as string]));
    }

    public saveThread(thread: ThreadState): void {
        if (!thread.temporary) {
            this.threads[thread.id] = thread;
        }
    }

    public deleteThread(id: string): void {
        delete this.threads[id as string];
        delete this.drafts[id as string];
    }

    public deleteAll(): void {
        this.threads = {};
        this.drafts = {};
    }

    public loadPreferences(): Promise<Preferences> {
        return Promise.resolve(this.prefs);
    }

    public savePreferences(p: Preferences): void {
        this.prefs = Object.assign({}, this.prefs, p || {});
    }

    public loadDraft(threadId: string): Promise<Draft | null> {
        return Promise.resolve(this.drafts[threadId as string] || null);
    }

    public saveDraft(threadId: string, d: Draft | null): void {
        if (d) {
            this.drafts[threadId as string] = d;
        } else {
            delete this.drafts[threadId as string];
        }
    }
}

/** localStorage adapter. Every access is guarded; storage failures degrade to memory. */
export class LocalPersistence extends MemoryPersistence {
    private key: string;
    private loaded: boolean = false;

    constructor(namespace?: string) {
        super();
        this.key = 'aiassistview-' + (namespace || 'anonymous');
    }

    private read<T>(k: string, fallback: T): T {
        try {
            const text: string = window.localStorage.getItem(this.key + ':' + k);
            return text ? JSON.parse(text) : fallback;
        } catch (e) {
            return fallback;
        }
    }

    private write(k: string, v: unknown): void {
        try {
            window.localStorage.setItem(this.key + ':' + k, JSON.stringify(v));
        } catch (e) { /* quota or privacy mode */ }
    }

    private ensure(): void {
        if (!this.loaded) {
            this.loaded = true;
            this.threads = this.read('threads', {});
            this.prefs = this.read('prefs', {});
            this.drafts = this.read('drafts', {});
        }
    }

    public loadThreads(): Promise<ThreadState[]> {
        this.ensure();
        return super.loadThreads();
    }

    public saveThread(thread: ThreadState): void {
        this.ensure();
        super.saveThread(thread);
        this.write('threads', this.threads);
    }

    public deleteThread(id: string): void {
        this.ensure();
        super.deleteThread(id);
        this.write('threads', this.threads);
        this.write('drafts', this.drafts);
    }

    public deleteAll(): void {
        super.deleteAll();
        this.write('threads', {});
        this.write('drafts', {});
    }

    public loadPreferences(): Promise<Preferences> {
        this.ensure();
        return super.loadPreferences();
    }

    public savePreferences(p: Preferences): void {
        super.savePreferences(p);
        this.write('prefs', p);
    }

    public loadDraft(threadId: string): Promise<Draft | null> {
        this.ensure();
        return super.loadDraft(threadId);
    }

    public saveDraft(threadId: string, d: Draft | null): void {
        this.ensure();
        super.saveDraft(threadId, d);
        this.write('drafts', this.drafts);
    }
}
