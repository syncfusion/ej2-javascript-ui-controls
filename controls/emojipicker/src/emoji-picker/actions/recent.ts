import { isNullOrUndefined } from '@syncfusion/ej2-base';
import { EMOJI_PICKER_MAX_RECENT } from '../common/config';

/**
 * Tracks the recently selected values of an Emoji Picker instance.
 * Values are kept in memory and, when a storage key is provided, in the local storage of the browser.
 *
 * @hidden
 */
export class RecentItems {
    /**
     * Recently selected values, most recent first.
     */
    public values: string[] = [];
    private storageKey: string;

    /**
     * Creates the recent items tracker.
     *
     * @param {string} storageKey - Specifies the local storage key. Pass `null` to keep the values in memory only.
     */
    constructor(storageKey: string) {
        this.storageKey = storageKey;
        this.load();
    }

    /**
     * Moves the value to the front of the list and removes duplicates.
     *
     * @param {string} value - Specifies the selected value.
     * @returns {void}
     */
    public add(value: string): void {
        const index: number = this.values.indexOf(value);
        if (index > -1) {
            this.values.splice(index, 1);
        }
        this.values.unshift(value);
        if (this.values.length > EMOJI_PICKER_MAX_RECENT) {
            this.values.length = EMOJI_PICKER_MAX_RECENT;
        }
        this.save();
    }

    /**
     * Removes the values that are not available in the given lookup.
     *
     * @param {object} lookup - Specifies the available values.
     * @returns {void}
     */
    public prune(lookup: { [key: string]: Object }): void {
        const values: string[] = this.values.filter((value: string) => !isNullOrUndefined(lookup[`${value}`]));
        if (values.length !== this.values.length) {
            this.values = values;
            this.save();
        }
    }

    /**
     * Changes the local storage key and reloads the values.
     *
     * @param {string} storageKey - Specifies the local storage key, or `null` for memory only.
     * @returns {void}
     */
    public setStorageKey(storageKey: string): void {
        this.storageKey = storageKey;
        if (storageKey) {
            const stored: string[] = this.read();
            this.values = stored.length ? stored : this.values;
            this.save();
        }
    }

    private load(): void {
        this.values = this.read();
    }

    private read(): string[] {
        if (!this.storageKey) {
            return [];
        }
        try {
            const data: string = window.localStorage.getItem(this.storageKey);
            const parsed: string[] = data ? JSON.parse(data) : [];
            return Array.isArray(parsed) ? parsed.filter((value: string) => typeof value === 'string').slice(0, EMOJI_PICKER_MAX_RECENT) : [];
        } catch (e) {
            return [];
        }
    }

    private save(): void {
        if (!this.storageKey) {
            return;
        }
        try {
            window.localStorage.setItem(this.storageKey, JSON.stringify(this.values));
        } catch (e) {
            /** Storage is not available (private mode or quota exceeded); the values stay in memory. */
        }
    }
}
