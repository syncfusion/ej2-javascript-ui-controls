import { EmojiItemModel } from '../../richtexteditor-ui/interface';
/** Internal identity is row based rather than value based.
 *
 * @hidden
 */
export interface EmojiRow extends EmojiItemModel {
    rowKey: string;
}
/**
 * Builds data without mutating consumer items or dropping duplicate values.
 *
 * @param {EmojiItemModel[]} items - Custom data, or an empty array for defaults.
 * @param {string} specialGroup - Localized special character group.
 * @returns {EmojiRow[]} Effective rows.
 * @hidden
 */
export declare function buildEmojiData(items: EmojiItemModel[], specialGroup: string): EmojiRow[];
/**
 * Resolves distinct Recent values against the first matching effective row.
 *
 * @param {string[]} values - Most recently inserted values first.
 * @param {EmojiRow[]} rows - Effective data.
 * @returns {EmojiRow[]} At most sixteen surviving rows.
 * @hidden
 */
export declare function resolveEmojiRecent(values: string[], rows: EmojiRow[]): EmojiRow[];
