import { isNullOrUndefined } from '@syncfusion/ej2-base';
import { EmojiPickerItemModel } from '../models/models-model';

/**
 * Filters Emoji Picker items by name, keywords and code point.
 *
 * @hidden
 */
export class EmojiSearch {
    /**
     * Returns the items that match the query, ordered by relevance.
     * Exact name matches come first, then name prefixes, word prefixes in the name, keyword prefixes, word prefixes in keywords
     * and code points. Matches in the middle of a word are ignored.
     *
     * @param {EmojiPickerItemModel[]} items - Specifies the items to search.
     * @param {string} query - Specifies the search text.
     * @returns {EmojiPickerItemModel[]} - Matching items.
     */
    public filter(items: EmojiPickerItemModel[], query: string): EmojiPickerItemModel[] {
        const text: string = EmojiSearch.normalize(query);
        if (!text) {
            return [];
        }
        const ranked: { item: EmojiPickerItemModel, rank: number, index: number }[] = [];
        for (let i: number = 0; i < items.length; i++) {
            const rank: number = this.getRank(items[i as number], text);
            if (rank > -1) {
                ranked.push({ item: items[i as number], rank: rank, index: i });
            }
        }
        ranked.sort((a: { rank: number, index: number }, b: { rank: number, index: number }) => {
            return a.rank === b.rank ? a.index - b.index : a.rank - b.rank;
        });
        return ranked.map((entry: { item: EmojiPickerItemModel }) => entry.item);
    }

    /**
     * Normalizes a string for comparison: lower case, trimmed and without diacritics.
     *
     * @param {string} text - Specifies the text.
     * @returns {string} - Normalized text.
     */
    public static normalize(text: string): string {
        if (isNullOrUndefined(text)) {
            return '';
        }
        let value: string = text.toString().toLowerCase().trim();
        if (typeof value.normalize === 'function') {
            value = value.normalize('NFD').replace(/[̀-ͯ]/g, '');
        }
        return value;
    }

    /**
     * Returns the code points of a value in `1f44d` form, separated by spaces.
     *
     * @param {string} value - Specifies the value.
     * @returns {string} - Code points.
     */
    public static getCodePoints(value: string): string {
        const points: string[] = [];
        for (let i: number = 0; i < value.length; i++) {
            const code: number = value.charCodeAt(i);
            if (code >= 0xD800 && code <= 0xDBFF && i + 1 < value.length) {
                const low: number = value.charCodeAt(i + 1);
                points.push((((code - 0xD800) * 0x400) + (low - 0xDC00) + 0x10000).toString(16));
                i++;
            } else {
                points.push(code.toString(16));
            }
        }
        return points.join(' ');
    }

    private getRank(item: EmojiPickerItemModel, text: string): number {
        const name: string = EmojiSearch.normalize(item.name);
        if (name === text) {
            return 0;
        }
        if (name.indexOf(text) === 0) {
            return 1;
        }
        if (name.indexOf(' ' + text) > -1) {
            return 2;
        }
        const keywords: string[] = (item.keywords || []).map((keyword: string) => EmojiSearch.normalize(keyword));
        for (let i: number = 0; i < keywords.length; i++) {
            if (keywords[i as number].indexOf(text) === 0) {
                return 3;
            }
        }
        if ((' ' + keywords.join(' ')).indexOf(' ' + text) > -1) {
            return 4;
        }
        const codePoint: string = text.replace(/^u\+/, '').replace(/^0+/, '');
        if (text.replace(/^u\+/, '').length >= 4 && /^[0-9a-f]+$/.test(codePoint) && item.value &&
            EmojiSearch.getCodePoints(item.value).split(' ').indexOf(codePoint) > -1) {
            return 5;
        }
        return -1;
    }
}
