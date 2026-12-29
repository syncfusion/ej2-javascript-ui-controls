/**
 * Tracking vocabulary: the mark and attribute names Track Changes stores in the
 * document, and the helpers that read and write them.
 *
 * Pending changes live in the document itself. A tracked insertion is a
 * `trackedInsertion` mark on the new text, a tracked deletion is a
 * `trackedDeletion` mark on text that stays, a format change is a
 * `trackedFormat` mark, and node-level changes are node attributes
 * (`trackedBlock`, `trackedAttr_<name>`). This module only knows that
 * vocabulary; it does not capture or resolve anything.
 *
 * @hidden
 */

import { PMMark, PMMarkType, PMNode, PMSchema } from '../../../pm/pm-guard';

/** Mark on text that a user proposed to add. */
export const TRACKED_INSERTION: string = 'trackedInsertion';
/** Mark on text that a user proposed to remove. The text stays until resolved. */
export const TRACKED_DELETION: string = 'trackedDeletion';
/** Mark on text whose formatting a user proposed to change. */
export const TRACKED_FORMAT: string = 'trackedFormat';
/** Node attribute on a block that is a pending insertion or deletion. */
export const TRACKED_BLOCK: string = 'trackedBlock';
/** Node attribute that keeps the original type of a block whose type changed. */
export const TRACKED_NODE_TYPE: string = 'trackedNodeType';
/** Prefix of the node attribute that keeps the original value of a changed attribute. */
export const TRACKED_ATTR_PREFIX: string = 'trackedAttr_';

/**
 * Attributes that may carry a pending change by default.
 *
 * @hidden
 */
export const DEFAULT_TRACKED_ATTRIBUTES: readonly string[] = [
    'align', 'indent', 'lineHeight', 'level', 'listStyleType', 'order', 'start', 'checked', 'collapsed',
    'language', 'variant', 'width', 'height', 'alt', 'title', 'caption', 'display', 'wrap',
    'backgroundColor', 'color', 'fontSize', 'fontFamily', 'colspan', 'rowspan'
];

/**
 * Metadata every tracking mark and tracking node attribute carries.
 *
 * @hidden
 */
export interface TrackStamp {
    changeId: string;
    author: string;
    capturedAt: number;
}

/**
 * The data stored in `trackedBlock`.
 *
 * @hidden
 */
export interface TrackedBlockInfo extends TrackStamp {
    /**
     * `insert` and `delete` describe a whole block. `split` marks a block boundary the user added and
     * `merge` marks a boundary the user removed; both sit on the block that follows the boundary.
     */
    kind: 'insert' | 'delete' | 'split' | 'merge';
    groupId?: string;
    /** For `split` and `merge`: how many levels of nesting the boundary crosses. Defaults to 1. */
    depth?: number;
}

/**
 * The data stored in `trackedAttr_<name>`.
 *
 * @hidden
 */
export interface TrackedAttrInfo extends TrackStamp {
    original: unknown;
}

/**
 * A resolution marker written on a tracking mark while a decision is pending.
 *
 * @hidden
 */
export interface ResolutionMarker {
    action: 'accept' | 'reject';
    lamport: number;
    clientId: string;
}

/**
 * Tells whether a mark name is one of the content-carrying tracking marks.
 *
 * @param {string} name - The mark name.
 * @returns {boolean} True for `trackedInsertion` and `trackedDeletion`.
 * @hidden
 */
export function isContentTrackingMark(name: string): boolean {
    return name === TRACKED_INSERTION || name === TRACKED_DELETION;
}

/**
 * Tells whether a mark name belongs to Track Changes.
 *
 * @param {string} name - The mark name.
 * @returns {boolean} True for every tracking mark.
 * @hidden
 */
export function isTrackingMark(name: string): boolean {
    return name === TRACKED_INSERTION || name === TRACKED_DELETION || name === TRACKED_FORMAT;
}

/**
 * Reads a JSON string attribute, returning undefined for empty or invalid values.
 *
 * @param {unknown} value - The attribute value.
 * @returns {T | undefined} The parsed value.
 * @hidden
 */
export function readJson<T>(value: unknown): T | undefined {
    if (typeof value !== 'string' || value.length === 0) {
        return undefined;
    }
    try {
        return JSON.parse(value) as T;
    } catch {
        return undefined;
    }
}

/**
 * Parses the resolution marker of a tracking mark.
 *
 * @param {PMMark} mark - The tracking mark.
 * @returns {ResolutionMarker | undefined} The marker, when one is set.
 * @hidden
 */
export function readResolution(mark: PMMark): ResolutionMarker | undefined {
    const raw: unknown = mark.attrs['resolution'];
    if (typeof raw !== 'string' || raw.length === 0) {
        return undefined;
    }
    const parts: string[] = raw.split('|');
    if (parts.length < 3 || (parts[0] !== 'accept' && parts[0] !== 'reject')) {
        return undefined;
    }
    return { action: parts[0], lamport: Number(parts[1]) || 0, clientId: parts.slice(2).join('|') };
}

/**
 * Serializes a resolution marker into the mark attribute string.
 *
 * @param {ResolutionMarker} marker - The marker.
 * @returns {string} The attribute value.
 * @hidden
 */
export function writeResolution(marker: ResolutionMarker): string {
    return marker.action + '|' + String(marker.lamport) + '|' + marker.clientId;
}

/**
 * Finds the tracking marks of one type on a node.
 *
 * @param {PMNode} node - The text node.
 * @param {string} type - The tracking mark name.
 * @returns {PMMark[]} The matching marks.
 * @hidden
 */
export function marksOf(node: PMNode, type: string): PMMark[] {
    return node.marks.filter((mark: PMMark): boolean => mark.type.name === type);
}

/**
 * Creates a tracking mark of a content type.
 *
 * @param {PMSchema} schema - The schema that holds the mark.
 * @param {string} type - `trackedInsertion` or `trackedDeletion`.
 * @param {TrackStamp} stamp - The change metadata.
 * @param {string} [groupId] - Links the two spans of a replacement.
 * @returns {PMMark | undefined} The mark, or undefined when the schema lacks the type.
 * @hidden
 */
export function createContentMark(schema: PMSchema, type: string, stamp: TrackStamp, groupId?: string): PMMark | undefined {
    const markType: PMMarkType | undefined = schema.marks[`${type}`];
    if (!markType) {
        return undefined;
    }
    return markType.create({
        changeId: stamp.changeId,
        author: stamp.author,
        capturedAt: stamp.capturedAt,
        groupId: groupId || ''
    });
}

/**
 * Reads the tracking data of a node attribute written as JSON.
 *
 * @param {PMNode} node - The node.
 * @param {string} key - The attribute name.
 * @returns {T | undefined} The parsed data.
 * @hidden
 */
export function readNodeInfo<T>(node: PMNode, key: string): T | undefined {
    return readJson<T>(node.attrs[`${key}`]);
}

/**
 * The data stored in `trackedNodeType`.
 *
 * @hidden
 */
export interface TrackedNodeTypeInfo extends TrackStamp {
    original: { type: string; attrs: Record<string, unknown> };
}

/**
 * Lists the `trackedAttr_*` keys a node carries.
 *
 * @param {PMNode} node - The node.
 * @returns {string[]} The attribute names that hold tracking data.
 * @hidden
 */
export function trackedAttrKeys(node: PMNode): string[] {
    return Object.keys(node.attrs).filter((key: string): boolean => {
        return key.indexOf(TRACKED_ATTR_PREFIX) === 0 && typeof node.attrs[`${key}`] === 'string' && node.attrs[`${key}`] !== '';
    });
}
