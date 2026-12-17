/**
 * Paging and filtering shared by the built-in storages.
 */
import type { SnapshotQuery, VersionSnapshotMetadata, VersionSnapshotPage } from '../models/types';

/**
 * Applies the `SnapshotQuery` filters, newest first, and pages the result.
 *
 * @param {VersionSnapshotMetadata[]} all - Every record the storage holds for the document.
 * @param {SnapshotQuery} [query] - Page and filters.
 * @returns {VersionSnapshotPage<VersionSnapshotMetadata>} One page plus the total match count.
 * @hidden
 */
export function pageMetadata(all: readonly VersionSnapshotMetadata[], query?: SnapshotQuery): VersionSnapshotPage<VersionSnapshotMetadata> {
    const matched: VersionSnapshotMetadata[] = all
        .filter((item: VersionSnapshotMetadata): boolean => {
            if (query?.labeledOnly && item.label.trim().length === 0) {
                return false;
            }
            return !(query?.protectedOnly && !item.protected);
        })
        .sort((a: VersionSnapshotMetadata, b: VersionSnapshotMetadata): number => b.createdAt - a.createdAt);
    const offset: number = query?.offset ?? 0;
    const limit: number = query?.limit ?? 50;
    return { items: matched.slice(offset, offset + limit), total: matched.length };
}
