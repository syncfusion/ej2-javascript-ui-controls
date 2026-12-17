/**
 * Run-based grouping of the history list.
 *
 * A group is one Timeline item. Consecutive automatic versions (`auto`,
 * `safety`) without a name form a run; every other version is a group of its
 * own. A group's key is the id of its oldest version, so new automatic versions
 * join the newest run without changing its key. A run never spans two date
 * sections; the first group of each section carries the section heading.
 */
import { VersionSnapshotMetadata } from '@syncfusion/ej2-headless-editor';

/**
 * One group of the history list.
 *
 * @hidden
 */
export interface HistoryGroupModel {
    /** Id of the oldest version of the group. */
    key: string;
    /** `run` for automatic versions, `single` for any other version. */
    kind: 'run' | 'single';
    /** Version ids, newest first. The first one is the group header. */
    ids: string[];
    /** Date section key of the group. Not set when sections are off. */
    section?: string;
    /** Whether the group is the first of its section and shows the section heading. */
    sectionStart?: boolean;
}

/**
 * Whether a version joins a run of automatic versions.
 *
 * @param {VersionSnapshotMetadata} meta - Version metadata.
 * @returns {boolean} `true` for an unnamed automatic version.
 *
 * @hidden
 */
export function isRunMember(meta: VersionSnapshotMetadata): boolean {
    return (meta.source === 'auto' || meta.source === 'safety') && !meta.label;
}

/**
 * Groups an ordered list of versions.
 *
 * @param {string[]} order - Version ids, newest first.
 * @param {Function} metaOf - Returns the metadata of an id.
 * @param {Function} [sectionOf] - Returns the date section of a version. Sections are off when omitted.
 * @returns {HistoryGroupModel[]} Groups, newest first.
 *
 * @hidden
 */
export function groupVersions(order: string[], metaOf: (id: string) => VersionSnapshotMetadata,
                              sectionOf?: (meta: VersionSnapshotMetadata) => string): HistoryGroupModel[] {
    const groups: HistoryGroupModel[] = [];
    let run: HistoryGroupModel | null = null;
    let previous: string | null = null;
    for (let i: number = 0; i < order.length; i++) {
        const id: string = order[i as number];
        const meta: VersionSnapshotMetadata = metaOf(id);
        const section: string = sectionOf ? sectionOf(meta) : '';
        const start: boolean = !!sectionOf && section !== previous;
        previous = section;
        if (isRunMember(meta) && !start && run) {
            run.ids.push(id);
            run.key = id;
            continue;
        }
        const group: HistoryGroupModel = { key: id, kind: 'single', ids: [id] };
        if (sectionOf) {
            group.section = section;
            group.sectionStart = start;
        }
        groups.push(group);
        run = null;
        if (isRunMember(meta)) {
            group.kind = 'run';
            run = group;
        }
    }
    return groups;
}
