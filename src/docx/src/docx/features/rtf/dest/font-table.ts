/* eslint-disable security/detect-object-injection -- lookups by integer index or by token into objects guarded by hasOwnProperty */
/**
 * Font table (`\fonttbl`). Behavior follows the reference implementation; see `docs/rtf/docio-analysis.md` section 3.2.
 *
 * @private
 */

/**
 * One font table entry.
 *
 * @private
 */
export class _RtfFont {
    /** The token that introduced the font, for example `f3` or `af3`. Null until `\fN` is read. */
    id: string | null = null;
    /** The font number. */
    fontNumber: number = 0;
    /** The font name, or null while no text was read. */
    name: string | null = null;
    /** The `\fcharsetN` value. Defaults to 1 (Windows-1252), as in the reference. */
    charset: number = 1;
    /** The name from the `\*\falt` destination, or null. */
    alternate: string | null = null;
}

/**
 * Strips a trailing `(Arabic)` or `(Hebrew)` qualifier from a font name. Other parenthesized suffixes are kept.
 *
 * @param {string | null} name - The font name.
 * @returns {string | null} The normalized name.
 * @private
 */
export function _normalizeFontName(name: string | null): string | null {
    if (name === null || name.length === 0) {
        return name;
    }
    const open: number = name.lastIndexOf('(');
    if (open <= 0) {
        return name;
    }
    const close: number = name.lastIndexOf(')');
    if (close !== name.length - 1) {
        return name;
    }
    const innerLength: number = close - open - 1;
    if (innerLength <= 0) {
        return name;
    }
    const inner: string = name.substring(open + 1, open + 1 + innerLength).trim();
    if (inner === 'Arabic' || inner === 'Hebrew') {
        return name.substring(0, open).replace(/\s+$/, '');
    }
    return name;
}

/**
 * The parsed fonts, keyed by the introducing token (`f0`, `af0`).
 * The same `current` pointer serves the table being read and the font selected in the body.
 *
 * @private
 */
export class _RtfFontTable {
    /** The font being read, or the font last selected with `\fN`. */
    current: _RtfFont | undefined = undefined;
    private readonly byId: { [id: string]: _RtfFont } = {};
    private readonly idList: string[] = [];
    private readonly onAlternate: (primary: string, alternate: string) => void;

    constructor(onAlternate: (primary: string, alternate: string) => void) {
        this.onAlternate = onAlternate;
    }

    /**
     * Gets the font ids in the order they were added.
     *
     * @returns {ReadonlyArray<string>} The ids.
     */
    get ids(): ReadonlyArray<string> {
        return this.idList;
    }

    /**
     * Starts reading a font table.
     *
     * @returns {void}
     */
    begin(): void {
        this.current = new _RtfFont();
    }

    /**
     * Looks up a font by its token.
     *
     * @param {string} id - The token, for example `f2`.
     * @returns {_RtfFont | undefined} The font, or undefined.
     */
    get(id: string): _RtfFont | undefined {
        return Object.prototype.hasOwnProperty.call(this.byId, id) ? this.byId[id] : undefined;
    }

    /**
     * Handles `\fN` or `\afN` inside the table: finishes the previous font when it has not been added, then starts a new one.
     *
     * @param {string} id - The token.
     * @param {number} fontNumber - The font number.
     * @returns {void}
     */
    start(id: string, fontNumber: number): void {
        this.flushPending();
        const font: _RtfFont = new _RtfFont();
        font.id = id;
        font.fontNumber = fontNumber;
        this.current = font;
    }

    /**
     * Adds the font being read when it has an id and is not in the table yet.
     *
     * @returns {void}
     */
    flushPending(): void {
        const font: _RtfFont | undefined = this.current;
        if (font !== undefined && font.id !== null && this.get(font.id) === undefined) {
            this.addCurrent();
        }
    }

    /**
     * Adds the font being read. A font with an id that is already present only replaces the stored name.
     * A font without a name or id is dropped.
     *
     * @returns {void}
     */
    addCurrent(): void {
        const font: _RtfFont | undefined = this.current;
        if (font === undefined) {
            return;
        }
        font.name = _normalizeFontName(font.name);
        if (font.name === null || font.id === null) {
            return;
        }
        const existing: _RtfFont | undefined = this.get(font.id);
        if (existing !== undefined) {
            existing.name = font.name;
        } else {
            this.byId[font.id] = font;
            this.idList.push(font.id);
        }
        if (font.alternate !== null) {
            this.onAlternate(font.name, font.alternate);
        }
    }
}
