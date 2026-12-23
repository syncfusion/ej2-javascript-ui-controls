/**
 * Package snapshot carried by a cloned slide so it can be imported into another presentation.
 *
 * @remarks
 * Holds copies (never live references) of every part a slide reaches through its relationships, and the slide
 * layout, slide master, theme and notes master the slide depends on. Citation: ECMA-376-1 Part 2 (OPC) relationships.
 *
 * @packageDocumentation
 */
import { OpcPackage } from '../package/package-model';
import { PackageRelationship } from '../package/relationships';
import { collectOwnedParts } from '../slides/remove-slide';
import { arrayAt } from '../util/es5-compat';

/** One copied package part with its outgoing relationships. */
export interface SnapshotPart {
    readonly partName: string;
    readonly contentType: string;
    readonly data: Uint8Array;
    readonly relationships: ReadonlyArray<PackageRelationship>;
}

/** Snapshot of the package content of one slide. */
export interface SlidePackageSnapshot {
    /** Slide part name in the source package. */
    readonly slidePartName: string;
    /** All relationships of the slide part. */
    readonly slideRelationships: ReadonlyArray<PackageRelationship>;
    /** Parts owned by the slide (media, charts, notes slide, ...) and everything they reach. */
    readonly parts: ReadonlyArray<SnapshotPart>;
    /** Layout, master, theme and the parts they reach (other layouts of the master are left out). */
    readonly shared: ReadonlyArray<SnapshotPart>;
    /** Notes master, its theme and media, when the slide has notes. */
    readonly notesShared: ReadonlyArray<SnapshotPart>;
    readonly layoutPartName: string | undefined;
    readonly masterPartName: string | undefined;
    readonly themePartName: string | undefined;
    readonly notesMasterPartName: string | undefined;
}

/**
 * @param {string} relType - Relationship type URI.
 * @returns {string} Last path segment of the type.
 */
export function relationshipTail(relType: string): string {
    return relType.slice(relType.lastIndexOf('/') + 1);
}

/**
 * @param {SnapshotPart} part - Part to copy.
 * @returns {SnapshotPart} Deep copy.
 */
function copyPart(part: SnapshotPart): SnapshotPart {
    return {
        partName: part.partName,
        contentType: part.contentType,
        data: part.data.slice(),
        relationships: part.relationships.map((rel: PackageRelationship): PackageRelationship => ({ ...rel }))
    };
}

/**
 * @param {SlidePackageSnapshot} snapshot - Snapshot to copy.
 * @returns {SlidePackageSnapshot} Deep copy sharing no bytes or relationship records.
 */
export function copySlidePackageSnapshot(snapshot: SlidePackageSnapshot): SlidePackageSnapshot {
    return {
        ...snapshot,
        slideRelationships: snapshot.slideRelationships.map((rel: PackageRelationship): PackageRelationship => ({ ...rel })),
        parts: snapshot.parts.map(copyPart),
        shared: snapshot.shared.map(copyPart),
        notesShared: snapshot.notesShared.map(copyPart)
    };
}

/**
 * @param {OpcPackage} pkg - Package.
 * @param {string} name - Part name.
 * @returns {SnapshotPart | undefined} Copy of the part, or `undefined` when it is absent.
 */
function snapshotPart(pkg: OpcPackage, name: string): SnapshotPart | undefined {
    const part: { contentType: string; data: Uint8Array } | undefined = pkg.parts.get(name);
    if (part === undefined) {
        return undefined;
    }
    const rels: Array<PackageRelationship> | undefined = pkg.partRelationships.get(name);
    return {
        partName: name,
        contentType: part.contentType,
        data: part.data.slice(),
        relationships: rels === undefined ? [] : rels.map((rel: PackageRelationship): PackageRelationship => ({ ...rel }))
    };
}

/**
 * Collects the parts reachable from `start`, without following slide-to-slide, notes master, handout master or
 * (from a master) other layout relationships.
 *
 * @param {OpcPackage} pkg - Package.
 * @param {string} start - Start part.
 * @returns {SnapshotPart[]} Copies including `start`.
 */
function collectReachable(pkg: OpcPackage, start: string): SnapshotPart[] {
    const seen: Set<string> = new Set<string>();
    const queue: string[] = [start];
    const result: SnapshotPart[] = [];
    while (queue.length > 0) {
        const name: string = queue.shift() as string;
        if (seen.has(name)) {
            continue;
        }
        seen.add(name);
        const copy: SnapshotPart | undefined = snapshotPart(pkg, name);
        if (copy === undefined) {
            continue;
        }
        result.push(copy);
        const isMaster: boolean = copy.contentType.indexOf('slideMaster+xml') >= 0;
        for (let i: number = 0; i < copy.relationships.length; i++) {
            const rel: PackageRelationship = arrayAt(copy.relationships, i) as PackageRelationship;
            const tail: string = relationshipTail(rel.type);
            if (rel.targetMode !== 'Internal' || rel.targetPartName === undefined || tail === 'slide' || tail === 'notesMaster' ||
                tail === 'handoutMaster' || (isMaster && tail === 'slideLayout')) {
                continue;
            }
            queue.push(rel.targetPartName);
        }
    }
    return result;
}

/**
 * Captures the package content of one slide.
 *
 * @param {OpcPackage} pkg - Package that owns the slide.
 * @param {string} slidePartName - Slide part name.
 * @returns {SlidePackageSnapshot} Snapshot (all bytes are copies).
 */
export function captureSlidePackage(pkg: OpcPackage, slidePartName: string): SlidePackageSnapshot {
    const rels: ReadonlyArray<PackageRelationship> = pkg.partRelationships.get(slidePartName) || [];
    const owned: string[] = collectOwnedParts(pkg, slidePartName, false);
    const parts: SnapshotPart[] = [];
    let notesMasterPartName: string | undefined = undefined;
    for (let i: number = 0; i < owned.length; i++) {
        const copy: SnapshotPart | undefined = snapshotPart(pkg, arrayAt(owned, i) as string);
        if (copy === undefined) {
            continue;
        }
        parts.push(copy);
        for (let j: number = 0; j < copy.relationships.length; j++) {
            const rel: PackageRelationship = arrayAt(copy.relationships, j) as PackageRelationship;
            if (relationshipTail(rel.type) === 'notesMaster' && rel.targetMode === 'Internal' && rel.targetPartName !== undefined) {
                notesMasterPartName = rel.targetPartName;
            }
        }
    }
    let layoutPartName: string | undefined = undefined;
    for (let i: number = 0; i < rels.length; i++) {
        const rel: PackageRelationship = arrayAt(rels, i) as PackageRelationship;
        if (relationshipTail(rel.type) === 'slideLayout' && rel.targetMode === 'Internal' && rel.targetPartName !== undefined) {
            layoutPartName = rel.targetPartName;
            break;
        }
    }
    const shared: SnapshotPart[] = layoutPartName === undefined ? [] : collectReachable(pkg, layoutPartName);
    let masterPartName: string | undefined = undefined;
    let themePartName: string | undefined = undefined;
    for (let i: number = 0; i < shared.length; i++) {
        const part: SnapshotPart = arrayAt(shared, i) as SnapshotPart;
        if (part.contentType.indexOf('slideMaster+xml') >= 0) {
            masterPartName = part.partName;
            for (let j: number = 0; j < part.relationships.length; j++) {
                const rel: PackageRelationship = arrayAt(part.relationships, j) as PackageRelationship;
                if (relationshipTail(rel.type) === 'theme' && rel.targetPartName !== undefined) {
                    themePartName = rel.targetPartName;
                }
            }
        }
    }
    return {
        slidePartName,
        slideRelationships: rels.map((rel: PackageRelationship): PackageRelationship => ({ ...rel })),
        parts,
        shared,
        notesShared: notesMasterPartName === undefined ? [] : collectReachable(pkg, notesMasterPartName),
        layoutPartName,
        masterPartName,
        themePartName,
        notesMasterPartName
    };
}
