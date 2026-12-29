/**
 * Keyed view model of the history list.
 *
 * Holds the loaded versions by id, newest first, and their grouping. Every
 * change returns a `StoreDiff` that names only the groups and versions that
 * changed, so the panel updates those and nothing else. The list is rebuilt
 * only by `reset()` (first render, filter, document or storage change).
 */
import { VersionSnapshotMetadata } from '@syncfusion/ej2-headless-editor';
import { HistoryGroupModel, groupVersions } from './grouping';

/**
 * One loaded version.
 *
 * @hidden
 */
export interface HistoryEntry {
    /** Last known metadata. */
    meta: VersionSnapshotMetadata;
    /** Store clock when the entry was added. */
    addedAt: number;
}

/**
 * What a store change touched.
 *
 * @hidden
 */
export interface StoreDiff {
    /** Keys of new groups. */
    groupsAdded: string[];
    /** Keys of removed groups. */
    groupsRemoved: string[];
    /** Keys of groups whose members changed. */
    groupsChanged: string[];
    /** Ids whose metadata changed. */
    patched: string[];
    /** Ids added to the list. */
    inserted: string[];
    /** Ids removed from the list. */
    removed: string[];
    /** Whether `total` changed. */
    countChanged: boolean;
}

/**
 * One page from the storage.
 *
 * @hidden
 */
export interface StorePage {
    /** Versions, newest first. */
    items: VersionSnapshotMetadata[];
    /** Number of versions in the storage. */
    total: number;
}

/**
 * Compares two versions for the list order: newest first, then id descending.
 *
 * @param {VersionSnapshotMetadata} a - First version.
 * @param {VersionSnapshotMetadata} b - Second version.
 * @returns {number} Negative when `a` comes first.
 *
 * @hidden
 */
export function compareVersions(a: VersionSnapshotMetadata, b: VersionSnapshotMetadata): number {
    if (a.createdAt !== b.createdAt) {
        return b.createdAt - a.createdAt;
    }
    return a.id < b.id ? 1 : (a.id > b.id ? -1 : 0);
}

/**
 * @hidden
 */
export class HistoryStore {
    /** Only versions with a name are listed. */
    public namedOnly: boolean = false;
    /**
     * Returns the date section of a version, or null to list without sections. Called with the time of the change,
     * so `refresh()` moves versions to new sections after midnight.
     */
    public sectionOf: ((createdAt: number, now: number) => string) | null = null;
    /**
     * Clock of the sections. Replaced in tests.
     *
     * @returns {number} Current time in milliseconds.
     */
    public clockNow: () => number = (): number => Date.now();
    private byId: Map<string, HistoryEntry> = new Map();
    private order: string[] = [];
    private groups: HistoryGroupModel[] = [];
    private total: number = 0;
    private clock: number = 0;
    private gone: { [id: string]: boolean } = {};

    /**
     * Number of versions in the storage, adjusted by changes.
     *
     * @returns {number} Total.
     */
    public getTotal(): number {
        return this.total;
    }

    /**
     * Whether the storage has versions that are not loaded.
     *
     * @returns {boolean} `true` when another page exists.
     */
    public hasMore(): boolean {
        return this.order.length < this.total;
    }

    /**
     * Number of loaded versions.
     *
     * @returns {number} Count.
     */
    public size(): number {
        return this.order.length;
    }

    /**
     * Loaded ids, newest first.
     *
     * @returns {string[]} Ids.
     */
    public ids(): string[] {
        return this.order.slice();
    }

    /**
     * Current groups, newest first.
     *
     * @returns {HistoryGroupModel[]} Groups.
     */
    public getGroups(): HistoryGroupModel[] {
        return this.groups.slice();
    }

    /**
     * Group that holds a version.
     *
     * @param {string} id - Version id.
     * @returns {HistoryGroupModel | null} Group, or null when the id is not loaded.
     */
    public groupOf(id: string): HistoryGroupModel | null {
        for (let i: number = 0; i < this.groups.length; i++) {
            if (this.groups[i as number].ids.indexOf(id) !== -1) {
                return this.groups[i as number];
            }
        }
        return null;
    }

    /**
     * Entry of a loaded version.
     *
     * @param {string} id - Version id.
     * @returns {HistoryEntry | undefined} Entry.
     */
    public get(id: string): HistoryEntry | undefined {
        return this.byId.get(id);
    }

    /**
     * The next older loaded version.
     *
     * @param {string} id - Version id.
     * @returns {VersionSnapshotMetadata | null} Older version, or null.
     */
    public olderThan(id: string): VersionSnapshotMetadata | null {
        const index: number = this.order.indexOf(id);
        if (index === -1 || index + 1 >= this.order.length) {
            return null;
        }
        return this.byId.get(this.order[index + 1]).meta;
    }

    /**
     * Current store clock. Entries added later have a larger `addedAt`.
     *
     * @returns {number} Clock.
     */
    public now(): number {
        return this.clock;
    }

    /**
     * Empties the store. The only full rebuild of the list.
     *
     * @returns {void}
     */
    public reset(): void {
        this.byId.clear();
        this.order = [];
        this.groups = [];
        this.total = 0;
        this.gone = {};
    }

    /**
     * Adds a page loaded from Headless.
     *
     * @param {StorePage} page - Page.
     * @returns {StoreDiff} What changed.
     */
    public load(page: StorePage): StoreDiff {
        return this.mutate((): boolean => {
            let countChanged: boolean = false;
            for (let i: number = 0; i < page.items.length; i++) {
                this.put(page.items[i as number]);
            }
            const total: number = Math.max(page.total, this.order.length);
            if (total !== this.total) {
                this.total = total;
                countChanged = true;
            }
            return countChanged;
        });
    }

    /**
     * Inserts or updates a version.
     *
     * A version older than the oldest loaded one while more pages exist is not
     * inserted; only `total` changes, and it appears when that page is loaded.
     * An update with an unchanged `updatedAt` is ignored.
     *
     * @param {VersionSnapshotMetadata} meta - Version metadata.
     * @returns {StoreDiff} What changed.
     */
    public upsert(meta: VersionSnapshotMetadata): StoreDiff {
        return this.mutate((): boolean => {
            const entry: HistoryEntry | undefined = this.byId.get(meta.id);
            if (this.namedOnly && !meta.label) {
                if (entry) {
                    this.drop(meta.id);
                    this.total = Math.max(0, this.total - 1);
                    return true;
                }
                return false;
            }
            if (entry) {
                this.patch(entry, meta);
                return false;
            }
            // A version reported again after a delete still exists (for example a storage push that was late).
            delete this.gone[meta.id];
            const oldest: string = this.order[this.order.length - 1];
            if (this.hasMore() && oldest && compareVersions(meta, this.byId.get(oldest).meta) > 0) {
                this.total++;
                return true;
            }
            this.put(meta);
            this.total++;
            return true;
        });
    }

    /**
     * Removes a version. An id that is not loaded changes only `total`; a
     * repeated delete of the same id is ignored.
     *
     * @param {string} id - Version id.
     * @returns {StoreDiff} What changed.
     */
    public remove(id: string): StoreDiff {
        return this.mutate((): boolean => {
            if (this.gone[id as string]) {
                return false;
            }
            this.gone[id as string] = true;
            if (this.byId.has(id)) {
                this.drop(id);
            }
            this.total = Math.max(this.order.length, this.total - 1);
            return true;
        });
    }

    /**
     * Applies the first page from the storage to the loaded list: adds missing
     * versions, patches newer ones, removes loaded versions in the page window
     * that the storage no longer has.
     * Entries added after `since` are left alone (they are newer than the request).
     *
     * @param {StorePage} page - First page from the storage.
     * @param {number} limit - Page size that was requested.
     * @param {number} since - Store clock when the request started.
     * @returns {StoreDiff} What changed.
     */
    public reconcile(page: StorePage, limit: number, since: number): StoreDiff {
        return this.mutate((): boolean => {
            const found: { [id: string]: boolean } = {};
            for (let i: number = 0; i < page.items.length; i++) {
                const meta: VersionSnapshotMetadata = page.items[i as number];
                found[meta.id] = true;
                const entry: HistoryEntry | undefined = this.byId.get(meta.id);
                if (entry) {
                    this.patch(entry, meta);
                } else if (!this.gone[meta.id]) {
                    this.put(meta);
                }
            }
            const full: boolean = page.items.length >= limit;
            const boundary: VersionSnapshotMetadata | undefined = full ? page.items[page.items.length - 1] : undefined;
            const ids: string[] = this.order.slice();
            for (let i: number = 0; i < ids.length; i++) {
                const entry: HistoryEntry = this.byId.get(ids[i as number]);
                if (found[entry.meta.id] || entry.addedAt > since) {
                    continue;
                }
                if (boundary && compareVersions(entry.meta, boundary) > 0) {
                    continue;
                }
                this.drop(entry.meta.id);
            }
            const total: number = Math.max(page.total, this.order.length);
            const countChanged: boolean = total !== this.total;
            this.total = total;
            return countChanged;
        });
    }

    private put(meta: VersionSnapshotMetadata): void {
        const existing: HistoryEntry | undefined = this.byId.get(meta.id);
        if (existing) {
            this.patch(existing, meta);
            return;
        }
        this.byId.set(meta.id, { meta: meta, addedAt: ++this.clock });
        this.order.splice(this.insertIndex(meta), 0, meta.id);
        this.pending.inserted.push(meta.id);
    }

    private patch(entry: HistoryEntry, meta: VersionSnapshotMetadata): void {
        const changed: boolean = meta.updatedAt > entry.meta.updatedAt || differs(entry.meta, meta);
        if (changed) {
            entry.meta = meta;
        }
        if (changed && this.pending.patched.indexOf(meta.id) === -1) {
            this.pending.patched.push(meta.id);
        }
    }

    private drop(id: string): void {
        this.byId.delete(id);
        this.order.splice(this.order.indexOf(id), 1);
        this.pending.removed.push(id);
    }

    /**
     * Regroups the list with the current time, for example after midnight. No version changes.
     *
     * @returns {StoreDiff} Groups that moved or changed section.
     */
    public refresh(): StoreDiff {
        return this.mutate((): boolean => false);
    }

    private group(): HistoryGroupModel[] {
        const metaOf: (id: string) => VersionSnapshotMetadata = (id: string): VersionSnapshotMetadata => this.byId.get(id).meta;
        if (!this.sectionOf) {
            return groupVersions(this.order, metaOf);
        }
        const now: number = this.clockNow();
        const sectionOf: (createdAt: number, now: number) => string = this.sectionOf;
        return groupVersions(this.order, metaOf, (meta: VersionSnapshotMetadata): string => sectionOf(meta.createdAt, now));
    }

    private insertIndex(meta: VersionSnapshotMetadata): number {
        let low: number = 0;
        let high: number = this.order.length;
        while (low < high) {
            const mid: number = (low + high) >> 1;
            if (compareVersions(this.byId.get(this.order[mid as number]).meta, meta) < 0) {
                low = mid + 1;
            } else {
                high = mid;
            }
        }
        return low;
    }

    private pending: { inserted: string[]; removed: string[]; patched: string[] } = { inserted: [], removed: [], patched: [] };

    private mutate(change: () => boolean): StoreDiff {
        this.pending = { inserted: [], removed: [], patched: [] };
        const before: { [key: string]: string } = signatures(this.groups);
        const countChanged: boolean = change();
        this.groups = this.group();
        const after: { [key: string]: string } = signatures(this.groups);
        const diff: StoreDiff = {
            groupsAdded: [], groupsRemoved: [], groupsChanged: [], patched: this.pending.patched.filter(
                (id: string): boolean => this.byId.has(id)),
            inserted: this.pending.inserted.filter((id: string): boolean => this.byId.has(id)),
            removed: this.pending.removed, countChanged: countChanged
        };
        const afterKeys: string[] = Object.keys(after);
        for (let i: number = 0; i < afterKeys.length; i++) {
            const key: string = afterKeys[i as number];
            if (!Object.prototype.hasOwnProperty.call(before, key)) {
                diff.groupsAdded.push(key);
            } else if (before[key as string] !== after[key as string]) {
                diff.groupsChanged.push(key);
            }
        }
        const beforeKeys: string[] = Object.keys(before);
        for (let i: number = 0; i < beforeKeys.length; i++) {
            if (!Object.prototype.hasOwnProperty.call(after, beforeKeys[i as number])) {
                diff.groupsRemoved.push(beforeKeys[i as number]);
            }
        }
        return diff;
    }
}

/**
 * @param {HistoryGroupModel[]} groups - Groups.
 * @returns {object} Member list per group key.
 */
function signatures(groups: HistoryGroupModel[]): { [key: string]: string } {
    const map: { [key: string]: string } = {};
    for (let i: number = 0; i < groups.length; i++) {
        const group: HistoryGroupModel = groups[i as number];
        map[group.key] = group.ids.join('|') + (group.section ? '#' + group.section + (group.sectionStart ? '!' : '') : '');
    }
    return map;
}

/**
 * @param {VersionSnapshotMetadata} a - Known metadata.
 * @param {VersionSnapshotMetadata} b - Incoming metadata.
 * @returns {boolean} `true` when a displayed field differs.
 */
function differs(a: VersionSnapshotMetadata, b: VersionSnapshotMetadata): boolean {
    return a.label !== b.label || a.protected !== b.protected || a.source !== b.source || a.pending !== b.pending;
}
