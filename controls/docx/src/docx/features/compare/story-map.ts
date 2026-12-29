import { Paragraph } from '../document/paragraph';
import { ParagraphItem } from '../document/paragraph-item';
import { Section } from '../document/section';
import { TextRange } from '../document/text-range';
import { Table } from '../tables/index';

/**
 * An object of a flattened story: what DocIO keeps as the value of a position in its `positionToObject` dictionary.
 *
 * - `run` is a text range, and spans as many positions as it has characters.
 * - `para` is a paragraph mark (DocIO keys the paragraph format; here the paragraph itself), two positions (`\r\n`).
 * - `sect` is a section mark (DocIO keys the section format), one position (`\x1C`).
 * - `table` is a whole table, one position.
 * - `field` is the start of a field, one position. Its other items are kept apart (see {@link FieldItems}).
 * - `item` is any other paragraph item, one position.
 *
 * @private
 */
export type StoryObject =
    | { readonly kind: 'run'; readonly node: TextRange }
    | { readonly kind: 'para'; node: Paragraph }
    | { readonly kind: 'sect'; node: Section }
    | { readonly kind: 'table'; readonly node: Table }
    | { readonly kind: 'field'; readonly node: ParagraphItem }
    | { readonly kind: 'item'; readonly node: ParagraphItem };

/**
 * The items DocIO keeps for a field: its start, its code and result items, paragraph marks and tables it spans.
 *
 * @private
 */
export type FieldPart =
    | { readonly kind: 'item'; readonly node: ParagraphItem }
    | { readonly kind: 'para'; readonly node: Paragraph }
    | { readonly kind: 'sect'; readonly node: Section }
    | { readonly kind: 'table'; readonly node: Table };

/**
 * One entry of a {@link StoryMap}.
 *
 * @private
 */
export interface StoryEntry {
    position: number;
    object: StoryObject;
}

/**
 * @param {StoryObject} object - The object.
 * @param {number} start - Its start position.
 * @returns {number} The position after the object (DocIO `GetObjectEndPosition`).
 * @private
 */
export function objectEnd(object: StoryObject, start: number): number {
    if (object.kind === 'run') {
        return start + object.node.text.length;
    }
    if (object.kind === 'para') {
        return start + 2;
    }
    return start + 1;
}

/**
 * Sorted position to object map of one flattened story (DocIO `Dictionary<int, object>`).
 *
 * @private
 */
export class StoryMap {
    private list: StoryEntry[] = [];

    /**
     * @returns {number} The number of entries.
     * @private
     */
    get count(): number {
        return this.list.length;
    }

    /**
     * @returns {StoryEntry[]} A copy of the entries in position order.
     * @private
     */
    entries(): StoryEntry[] {
        return this.list.slice();
    }

    /**
     * Sets the object at a position, replacing an existing one (DocIO `dictionary[position] = object`).
     *
     * @param {number} position - The position.
     * @param {StoryObject} object - The object.
     * @returns {void} Nothing is returned.
     * @private
     */
    set(position: number, object: StoryObject): void {
        const at: number = this.lowerBound(position);
        const current: StoryEntry | undefined = this.list[at as number];
        if (current !== undefined && current.position === position) {
            current.object = object;
            return;
        }
        this.list.splice(at, 0, { position, object });
    }

    /**
     * Removes every entry that holds the node (DocIO `RemoveObjectFromDictionary`).
     *
     * @param {object} node - The node.
     * @returns {void} Nothing is returned.
     * @private
     */
    removeNode(node: object): void {
        this.list = this.list.filter((entry: StoryEntry): boolean => entry.object.node !== node);
    }

    /**
     * @param {object} node - The node.
     * @returns {StoryEntry | undefined} The first entry that holds the node.
     * @private
     */
    findNode(node: object): StoryEntry | undefined {
        for (const entry of this.list) {
            if (entry.object.node === node) {
                return entry;
            }
        }
        return undefined;
    }

    /**
     * @param {number} start - Range start.
     * @param {number} end - Range end, exclusive.
     * @returns {StoryEntry[]} The entries whose object overlaps the range, in position order.
     * @private
     */
    overlapping(start: number, end: number): StoryEntry[] {
        const result: StoryEntry[] = [];
        for (const entry of this.list) {
            if (entry.position >= end) {
                break;
            }
            if (objectEnd(entry.object, entry.position) > start) {
                result.push(entry);
            }
        }
        return result;
    }

    /**
     * @param {number} position - A position.
     * @returns {StoryEntry | undefined} The entry whose object covers the position.
     * @private
     */
    entryAt(position: number): StoryEntry | undefined {
        const found: StoryEntry[] = this.overlapping(position, position + 1);
        return found[0];
    }

    /**
     * @param {number} position - A position.
     * @returns {StoryEntry | undefined} The first entry that starts at or after the position.
     * @private
     */
    firstAtOrAfter(position: number): StoryEntry | undefined {
        return this.list[this.lowerBound(position)];
    }

    /**
     * @returns {StoryEntry | undefined} The last entry.
     * @private
     */
    last(): StoryEntry | undefined {
        return this.list[this.list.length - 1];
    }

    private lowerBound(position: number): number {
        let low: number = 0;
        let high: number = this.list.length;
        while (low < high) {
            const mid: number = (low + high) >> 1;
            if ((this.list[mid as number] as StoryEntry).position < position) {
                low = mid + 1;
            }
            else {
                high = mid;
            }
        }
        return low;
    }
}
