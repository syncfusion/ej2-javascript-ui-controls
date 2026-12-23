/**
 * Editor undo/redo support for a slide's notes slide part, including the case where it does not exist.
 *
 * @remarks
 * The notes part bytes are authoritative (a {@link NotesSlide} publishes every canonical mutation to the package
 * part), so a snapshot is the part text plus the part name and relationship id needed to re-create it. Restoring a
 * snapshot that says "absent" removes the notes slide, its relationship, and its content-type Override again.
 *
 * @packageDocumentation
 */
import { PackagePartAccess } from '../../core/package/package-part-access';
import { PackageRelationship } from '../../core/package/relationships';
import { Slide } from '../../core/slideimplementation/slide';
import { InvalidPackageError } from '../../core/security/errors';
import { officeRootNamespace, officeRelationshipType } from '../../core/xml/office-dialect';
import { parseXml, OoxmlElement } from '../../core/xml/index';
import { PML_NS } from '../../core/presentation/constants';
import { NOTES_SLIDE_REL_TYPE } from './constants';
import { storeNotesSlidePart } from './ensure-notes';

/**
 * Serialized notes slide state of one slide for editor undo history.
 *
 * @internal
 */
export interface NotesPartSnapshot {
    /** Absolute part URI of the slide that owns the notes. */
    readonly slidePartName: string;
    /** `false` when the slide had no notes slide when the snapshot was taken. */
    readonly exists: boolean;
    /** Absolute part URI of the notes slide (only when `exists`). */
    readonly partName?: string;
    /** Relationship id of the slide to notes slide relationship (only when `exists`). */
    readonly relationshipId?: string;
    /** Serialized `p:notes` document (only when `exists`). */
    readonly xml?: string;
}

/**
 * Finds the Internal notesSlide relationship of a slide.
 *
 * @param {Slide} slide - Host slide.
 * @param {PackagePartAccess} access - Live package access.
 * @returns {PackageRelationship | undefined} The relationship, when present.
 */
function notesRelationship(slide: Slide, access: PackagePartAccess): PackageRelationship | undefined {
    const rels: ReadonlyArray<PackageRelationship> = access.getRelationships(slide.partName);
    for (let i: number = 0; i < rels.length; i++) {
        const rel: PackageRelationship = rels[i] as PackageRelationship;
        if (officeRelationshipType(rel.type, NOTES_SLIDE_REL_TYPE) && rel.targetMode === 'Internal' && rel.targetPartName !== undefined) {
            return rel;
        }
    }
    return undefined;
}

/**
 * Captures the current notes slide state of `slide`.
 *
 * @param {Slide} slide - Host slide.
 * @param {PackagePartAccess} access - Live package access.
 * @returns {NotesPartSnapshot} The snapshot.
 */
export function snapshotNotesPart(slide: Slide, access: PackagePartAccess): NotesPartSnapshot {
    const rel: PackageRelationship | undefined = notesRelationship(slide, access);
    if (rel === undefined) {
        return { slidePartName: slide.partName, exists: false };
    }
    const part: { data: Uint8Array } | undefined = access.getPart(rel.targetPartName as string);
    if (part === undefined) {
        return { slidePartName: slide.partName, exists: false };
    }
    return {
        slidePartName: slide.partName,
        exists: true,
        partName: rel.targetPartName as string,
        relationshipId: rel.id,
        xml: new TextDecoder('utf-8').decode(part.data)
    };
}

/**
 * Validates a snapshot without changing anything.
 *
 * @param {NotesPartSnapshot} snapshot - Snapshot to check.
 * @param {PackagePartAccess} access - Live package access (limits).
 * @returns {void} Nothing.
 */
export function validateNotesSnapshot(snapshot: NotesPartSnapshot, access: PackagePartAccess): void {
    if (!snapshot.exists) {
        return;
    }
    const name: string | undefined = snapshot.partName;
    if (name === undefined || snapshot.xml === undefined || !/^\/ppt\/notesSlides\/[^/]+\.xml$/u.test(name)) {
        throw new InvalidPackageError('Notes snapshot needs a /ppt/notesSlides/*.xml part name and xml', { partName: snapshot.slidePartName });
    }
    const root: OoxmlElement = parseXml(snapshot.xml, { limits: access.limits, partName: name });
    if (root.localName !== 'notes' || !officeRootNamespace(root.namespaceUri, PML_NS)) {
        throw new InvalidPackageError('Notes snapshot root must be p:notes', { partName: name });
    }
}

/**
 * Brings the notes slide of `slide` back to a snapshot (already validated).
 *
 * @param {Slide} slide - Host slide.
 * @param {PackagePartAccess} access - Live package access.
 * @param {NotesPartSnapshot} snapshot - State to restore.
 * @returns {void} Nothing.
 */
export function restoreNotesPart(slide: Slide, access: PackagePartAccess, snapshot: NotesPartSnapshot): void {
    const current: PackageRelationship | undefined = notesRelationship(slide, access);
    if (!snapshot.exists) {
        if (current !== undefined) {
            slide.removeNotesSlide();
        }
        return;
    }
    const partName: string = snapshot.partName as string;
    const xml: string = snapshot.xml as string;
    if (current !== undefined && current.targetPartName === partName) {
        access.setPart({ name: partName, contentType: (access.getPart(partName) as { contentType: string }).contentType, data: new TextEncoder().encode(xml) });
        return;
    }
    if (current !== undefined) {
        slide.removeNotesSlide();
    }
    if (access.getPart(partName) !== undefined) {
        throw new InvalidPackageError('Notes part name is taken by another part', { partName });
    }
    storeNotesSlidePart(slide, access, partName, xml, snapshot.relationshipId);
}
