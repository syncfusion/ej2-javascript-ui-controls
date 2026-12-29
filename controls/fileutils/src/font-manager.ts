import { _TrueTypeReader} from './true-type-font-reader';

/**
 * Provides centralized management of shared font resources used across document
 * (Word/Excel/PPTX/PDF). Font streams are exchanged as base64 `string` / `string[]`.
 *
 * ```typescript
 * FontManager.registerFonts([fontBase64_1, fontBase64_2]);
 * const names: string[] = FontManager.registeredFontNames();
 * FontManager.delay = 30000;
 * FontManager.clearRegisteredFonts();
 * FontManager.clearCache();
 * ```
 */
export class FontManager {
    /**
     * Registered font streams (base64) keyed case-insensitively.
     *
     * @private
     */
    private static _registeredEntries: { key: string; data: string }[] = null;

    /**
     * Registered keys in order (`Arial_Regular`, `Arial_Bold`, …).
     *
     * @private
     */
    private static _registeredFontNames: string[] = null;

    /**
     * Shared _TrueTypeReadercache (ordered key/value list).
     *
     * @private
     */
    private static _readerCache: _CacheSlot[] = null;

    /**
     * Disposal delay in ms for unreferenced cache entries. Default `30000`.
     *
     * @private
     */
    private static _delay: number = 30000;

    /**
     * @private
     */
    // eslint-disable-next-line @typescript-eslint/no-empty-function
    constructor() {
    }

    /**
     * Gets the delay (ms) before disposing unreferenced cache entries.
     * are automatically disposed.
     * Default is `30000`. Valid range: `1` … `2147483646`.
     *
     * @returns {number} Current delay in milliseconds.
     */
    public static get delay(): number {
        return FontManager._delay;
    }

    /**
     * Sets the delay, in milliseconds, before unreferenced font cache entries
     * are automatically disposed.
     *
     * @param {number} value - Delay between 1 and 2147483646 ms.
     */
    public static set delay(value: number) {
        if (value <= 0 || value >= 2147483647) {
            throw new Error(
                'Delay must be between 1 millisecond and 2,147,483,647 milliseconds.'
            );
        }
        FontManager._delay = value;
    }

    /**
     * Gets the names of all fonts currently registered with the font manager.
     *
     * @returns {string[]} Array containing the registered font keys.
     */
    public static registeredFontNames(): string[] {
        if (FontManager._registeredFontNames === null) {
            FontManager._registeredFontNames = [];
        }
        return FontManager._registeredFontNames.slice();
    }

    /**
     * Registers one or more TrueType (TTF) fonts from
     * Base64-encoded font data.
     *
     * @param {string[]} fonts - An array of Base64-encoded font data strings.
     * @returns {void} Nothing is returned.
     */
    public static registerFonts(fonts: string[]): void {
        if (fonts === null || typeof fonts === 'undefined') {
            return;
        }
        for (let i: number = 0; i < fonts.length; i++) {
            const fontData: string = fonts[i as number];
            if (fontData === null || typeof fontData === 'undefined' || fontData === '') {
                continue;
            }
            FontManager._registerFont(fontData);
        }
    }

    /**
     * Clears all registered fonts.
     *
     * @returns {void} Nothing.
     */
    public static clearRegisteredFonts(): void {
        FontManager._registeredEntries = null;
        FontManager._registeredFontNames = null;
    }

    /**
     * Returns the registered base64 font data for `fontKey`, or `null`.
     * Key comparison is case-insensitive.
     *
     * @param {string} fontKey - Font key (`Family_Style`).
     * @returns {string} Base64 font data, or `null`.
     * @private
     */
    public static getRegisteredFontStream(fontKey: string): string {
        if (FontManager._registeredEntries === null || fontKey === null || typeof fontKey === 'undefined') {
            return null;
        }
        const lookup: string = fontKey.toLowerCase();
        for (let i: number = 0; i < FontManager._registeredEntries.length; i++) {
            const entry: { key: string; data: string } = FontManager._registeredEntries[i as number];
            if (entry.key.toLowerCase() === lookup) {
                return entry.data;
            }
        }
        return null;
    }

    /**
     * Immediately clears all font caches managed by {@link FontManager}.
     *
     * @remarks
     * This method removes and disposes all font instances maintained in the
     * shared caches. Use it to reclaim memory immediately instead of waiting
     * for the timeout defined by the {@link FontManager.delay} property.
     *
     * This method can be useful when shutting down an application or after
     * completing a batch conversion operation.
     *
     * Even if this method is not called, unused cached fonts are automatically
     * disposed after the timeout defined by the {@link FontManager.delay}
     * property.
     *
     * @returns {void} Does not return a value.
     */
    public static clearCache(): void {
        if (FontManager._readerCache !== null) {
            for (let i: number = 0; i < FontManager._readerCache.length; i++) {
                const entry: _ReaderCacheEntry = FontManager._readerCache[i as number].value;
                if (entry !== null && typeof entry !== 'undefined') {
                    entry.dispose();
                }
            }
            FontManager._readerCache = null;
        }
    }

    /**
     * Returns the cached {@link TrueTypeReader} for `fontKey`, or `null`.
     * Does not change the reference count.
     *
     * @param {string} fontKey - Cache key.
     * @returns {TrueTypeReader} Cached reader, or `null`.
     * @private
     */
    public static getFont(fontKey: string): _TrueTypeReader{
        if (FontManager._readerCache === null || fontKey === null || typeof fontKey === 'undefined') {
            return null;
        }
        const index: number = FontManager._findCacheIndex(fontKey);
        if (index >= 0) {
            return FontManager._readerCache[index as number].value.reader;
        }
        return null;
    }

    /**
     * Caches a {@link TrueTypeReader} built from `fontData`, or increments the
     * reference count when `fontKey` already exists.
     *
     * On miss: decode base64 `fontData`, `new TrueTypeReader(bytes)`, store and return.
     * On hit: ref++, cancel pending dispose, return existing reader (`fontData` ignored).
     *
     * @param {string} fontKey - Cache key.
     * @param {string} fontData - Base64 font stream (required on miss).
     * @returns {TrueTypeReader} Cached reader, or `null` if key is empty or miss without data.
     * @private
     */
    public static addFont(fontKey: string, fontData: string = null): _TrueTypeReader{
        if (fontKey === null || typeof fontKey === 'undefined' || fontKey === '') {
            return null;
        }
        if (FontManager._readerCache === null) {
            FontManager._readerCache = [];
        }
        const index: number = FontManager._findCacheIndex(fontKey);
        if (index >= 0) {
            const existing: _ReaderCacheEntry = FontManager._readerCache[index as number].value;
            existing.referenceCount++;
            if (existing.timer !== null) {
                clearTimeout(existing.timer);
                existing.timer = null;
            }
            return existing.reader;
        }
        if (fontData === null || typeof fontData === 'undefined' || fontData === '') {
            return null;
        }
        const bytes: Uint8Array = FontManager._stringToBytes(fontData);
        if (bytes === null || bytes.length === 0) {
            return null;
        }
        const reader: _TrueTypeReader = new _TrueTypeReader(bytes);
        const entry: _ReaderCacheEntry = new _ReaderCacheEntry(reader);
        entry.referenceCount = 1;
        FontManager._readerCache.push({ key: fontKey, value: entry });
        return reader;
    }

    /**
     * Decrements the reference count for `fontKey`. At zero, schedules disposal
     * after {@link delay} ms (cancelled if the key is referenced again).
     *
     * @param {string} fontKey - Cache key.
     * @returns {void} Nothing.
     * @private
     */
    public static removeFont(fontKey: string): void {
        if (FontManager._readerCache === null || fontKey === null || typeof fontKey === 'undefined') {
            return;
        }
        const index: number = FontManager._findCacheIndex(fontKey);
        if (index < 0) {
            return;
        }
        const matched: _ReaderCacheEntry = FontManager._readerCache[index as number].value;
        matched.referenceCount--;
        if (matched.referenceCount <= 0) {
            if (matched.timer !== null) {
                clearTimeout(matched.timer);
                matched.timer = null;
            }
            const delayMs: number = FontManager._delay;
            matched.timer = setTimeout((): void => {
                FontManager._disposeCacheEntry(fontKey);
            }, delayMs);
        }
    }

    /**
     * Removes and disposes a cache entry when still unreferenced.
     *
     * @param {string} fontKey - Cache key.
     * @returns {void} Nothing.
     * @private
     */
    private static _disposeCacheEntry(fontKey: string): void {
        if (FontManager._readerCache === null) {
            return;
        }
        const index: number = FontManager._findCacheIndex(fontKey);
        if (index < 0) {
            return;
        }
        const matched: _ReaderCacheEntry = FontManager._readerCache[index as number].value;
        if (matched !== null && matched.referenceCount <= 0) {
            FontManager._readerCache.splice(index, 1);
            matched.dispose();
            if (FontManager._readerCache.length === 0) {
                FontManager._readerCache = null;
            }
        } else if (matched !== null && matched.timer !== null) {
            clearTimeout(matched.timer);
            matched.timer = null;
        }
    }

    /**
     * Index of `fontKey` in the reader cache, or `-1` (case-sensitive).
     *
     * @param {string} fontKey - Cache key.
     * @returns {number} Index or -1.
     * @private
     */
    private static _findCacheIndex(fontKey: string): number {
        if (FontManager._readerCache === null) {
            return -1;
        }
        for (let i: number = 0; i < FontManager._readerCache.length; i++) {
            if (FontManager._readerCache[i as number].key === fontKey) {
                return i;
            }
        }
        return -1;
    }

    /**
     * Registers one base64 font under its `{family}_{style}` key.
     *
     * @param {string} fontData - Base64 font data.
     * @returns {void} Nothing.
     * @private
     */
    private static _registerFont(fontData: string): void {
        const key: string = FontManager.getFontKey(fontData);
        if (key === null || typeof key === 'undefined' || key === '') {
            return;
        }
        if (FontManager._registeredEntries === null) {
            FontManager._registeredEntries = [];
        }
        if (FontManager._registeredFontNames === null) {
            FontManager._registeredFontNames = [];
        }
        const lookup: string = key.toLowerCase();
        for (let i: number = 0; i < FontManager._registeredEntries.length; i++) {
            const entry: { key: string; data: string } = FontManager._registeredEntries[i as number];
            if (entry.key.toLowerCase() === lookup) {
                entry.data = fontData;
                return;
            }
        }
        FontManager._registeredEntries.push({ key: key, data: fontData });
        FontManager._registeredFontNames.push(key);
    }

    /**
     * Builds `{fontFamily}_{Regular|Bold|Italic|BoldItalic}` from TrueType metrics.
     *
     * @param {string} fontData - Base64 font data.
     * @returns {string} Registration key, or `null`.
     * @private
     */
    public static getFontKey(fontData: string): string {
        const bytes: Uint8Array = FontManager._stringToBytes(fontData);
        if (bytes === null || bytes.length === 0) {
            return null;
        }
        const reader: _TrueTypeReader = new _TrueTypeReader(bytes);
        let style: string = 'Regular';
        if (reader._metrics._isBold && reader._metrics._isItalic) {
            style = 'BoldItalic';
        } else if (reader._metrics._isBold) {
            style = 'Bold';
        } else if (reader._metrics._isItalic) {
            style = 'Italic';
        }
        const family: string = reader._metrics._fontFamily;
        if (family === null || typeof family === 'undefined' || family === '') {
            return null;
        }
        return family + '_' + style;
    }

    /**
     * Decodes a base64 string to bytes for {@link TrueTypeReader}.
     *
     * @param {string} value - Base64 font data.
     * @returns {Uint8Array} Decoded bytes, or `null`.
     * @private
     */
    private static _stringToBytes(value: string): Uint8Array {
        if (value === null || typeof value === 'undefined' || value === '') {
            return null;
        }
        try {
            const binary: string = atob(value);
            const bytes: Uint8Array = new Uint8Array(binary.length);
            for (let i: number = 0; i < binary.length; i++) {
                bytes[i as number] = binary.charCodeAt(i);
            }
            return bytes;
        } catch (e) {
            return null;
        }
    }
}

/**
 * Internal cache entry: reader + ref count + dispose timer.
 *
 * @private
 */
class _ReaderCacheEntry {
    public reader: _TrueTypeReader;
    public referenceCount: number = 0;
    public timer: ReturnType<typeof setTimeout> = null;

    constructor(reader: _TrueTypeReader) {
        this.reader = reader;
    }

    public dispose(): void {
        if (this.reader !== null && typeof this.reader !== 'undefined') {
            this.reader._fontData = null;
            this.reader = null;
        }
        if (this.timer !== null) {
            clearTimeout(this.timer);
            this.timer = null;
        }
        this.referenceCount = 0;
    }
}

/**
 * One slot in the shared _TrueTypeReadercache.
 *
 * @private
 */
interface _CacheSlot {
    key: string;
    value: _ReaderCacheEntry;
}
