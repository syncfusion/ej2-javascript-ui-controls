import { emojiData } from '@syncfusion/ej2-emoji-picker';
import { EmojiItemModel } from '../../richtexteditor-ui/interface';
import { specialCharacterData } from './data/special-character-data';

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
export function buildEmojiData(items: EmojiItemModel[], specialGroup: string): EmojiRow[] {
    const source: EmojiItemModel[] = items && items.length ? items : emojiData;
    const valid: EmojiItemModel[] = source.filter((item: EmojiItemModel) =>
        !!item && typeof item.value === 'string' && item.value.trim().length > 0);
    return valid.concat(specialCharacterData.map((item: EmojiItemModel) =>
        Object.assign({}, item, { groupBy: specialGroup }))).map((item: EmojiItemModel, index: number) =>
        Object.assign({}, item, { groupBy: item.groupBy || 'Other', rowKey: 'emoji-row-' + index }));
}

/**
 * Resolves distinct Recent values against the first matching effective row.
 *
 * @param {string[]} values - Most recently inserted values first.
 * @param {EmojiRow[]} rows - Effective data.
 * @returns {EmojiRow[]} At most sixteen surviving rows.
 * @hidden
 */
export function resolveEmojiRecent(values: string[], rows: EmojiRow[]): EmojiRow[] {
    const result: EmojiRow[] = [];
    values.forEach((value: string) => {
        const row: EmojiRow = rows.filter((item: EmojiRow) => item.value === value)[0];
        if (row && !result.some((item: EmojiRow) => item.value === value) && result.length < 16) {
            result.push(row);
        }
    });
    return result;
}
