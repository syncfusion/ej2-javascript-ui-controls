/**
 * Retention selection.
 *
 * Pure: no editor, no storage, no clock besides the `now` argument.
 */

import type { VersionSnapshotMetadata } from '../models/types';

/** One hour in milliseconds. */
const HOUR: number = 60 * 60 * 1000;
/** One day in milliseconds. */
const DAY: number = 24 * HOUR;

/**
 * Windows used when the host does not override them.
 *
 * @hidden
 */
export interface RetentionPolicy {
    /** Drop unprotected snapshots older than this. Defaults to 30 days. */
    maxAgeMs: number;
    /** After the time pass, drop oldest unprotected snapshots above this count. */
    maxCount?: number;
}

/**
 * Returns ids retention should delete.
 *
 * Protected snapshots are removed from the candidate set before bucketing,
 * in every tier. Buckets use UTC. The newest snapshot in a bucket is kept.
 *
 * @param {VersionSnapshotMetadata[]} items - Metadata to consider.
 * @param {number} now - Current time in milliseconds since the Unix epoch.
 * @param {RetentionPolicy} policy - Windows and optional count cap.
 * @returns {string[]} Ids to delete.
 * @hidden
 */
export function pruneIds(
    items: readonly VersionSnapshotMetadata[],
    now: number,
    policy: RetentionPolicy
): string[] {
    const unprotected: VersionSnapshotMetadata[] = items
        .filter((item: VersionSnapshotMetadata) => !item.protected)
        .slice()
        .sort((a: VersionSnapshotMetadata, b: VersionSnapshotMetadata) => b.createdAt - a.createdAt);
    const drop: Set<string> = new Set<string>();
    const seen: Set<string> = new Set<string>();

    for (const item of unprotected) {
        const age: number = now - item.createdAt;
        if (age <= HOUR) {
            continue;
        }
        if (age > policy.maxAgeMs) {
            drop.add(item.id);
            continue;
        }
        const bucket: string = bucketKey(item.createdAt, age);
        if (seen.has(bucket)) {
            drop.add(item.id);
        } else {
            seen.add(bucket);
        }
    }

    if (policy.maxCount !== undefined && policy.maxCount >= 0) {
        const survivors: VersionSnapshotMetadata[] = unprotected.filter((item: VersionSnapshotMetadata) => !drop.has(item.id));
        const overflow: number = survivors.length - policy.maxCount;
        if (overflow > 0) {
            survivors.slice(survivors.length - overflow).forEach((item: VersionSnapshotMetadata) => {
                drop.add(item.id);
            });
        }
    }

    return Array.from(drop);
}

/**
 * @param {number} createdAt - Snapshot time.
 * @param {number} age - Age in milliseconds.
 * @returns {string} UTC bucket key.
 * @private
 */
function bucketKey(createdAt: number, age: number): string {
    const date: Date = new Date(createdAt);
    if (age <= DAY) {
        return `h:${date.getUTCFullYear()}-${date.getUTCMonth()}-${date.getUTCDate()}-${date.getUTCHours()}`;
    }
    if (age <= 7 * DAY) {
        return `d:${date.getUTCFullYear()}-${date.getUTCMonth()}-${date.getUTCDate()}`;
    }
    const week: number = isoWeek(date);
    return `w:${isoWeekYear(date)}-${week}`;
}

/**
 * @param {Date} date - Instant.
 * @returns {number} ISO week number.
 * @private
 */
function isoWeek(date: Date): number {
    const utc: Date = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
    const day: number = utc.getUTCDay() || 7;
    utc.setUTCDate(utc.getUTCDate() + 4 - day);
    const yearStart: Date = new Date(Date.UTC(utc.getUTCFullYear(), 0, 1));
    return Math.ceil((((utc.getTime() - yearStart.getTime()) / DAY) + 1) / 7);
}

/**
 * @param {Date} date - Instant.
 * @returns {number} ISO week-year.
 * @private
 */
function isoWeekYear(date: Date): number {
    const utc: Date = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
    const day: number = utc.getUTCDay() || 7;
    utc.setUTCDate(utc.getUTCDate() + 4 - day);
    return utc.getUTCFullYear();
}
