/**
 * Local dictionary used by TrueType font parsing (file-utils, no PDF dependency).
 *
 * @private
 */
interface _ITrueTypeDictionaryPair<K, V> {
    key: K;
    value: V;
}
/**
 * Structural dictionary contract used at the TrueType reader public boundary.
 * Compatible with both the file-utils local Dictionary and PDF primitives Dictionary.
 *
 * @private
 */
export interface _ITrueTypeDictionary<K, V> {
    getValue(key: K): V;
    setValue(key: K, value: V): V;
    keys(): K[];
    containsKey(key: K): boolean;
    _size(): number;
}
/**
 * Converts a dictionary key to a deterministic string form.
 *
 * @param {string | number | string[] | number[] | Object | Object[] | boolean} item - Key value to stringify.
 * @returns {string} Prefixed string representation of the key.
 * @private
 */
function _trueTypeDefaultToString(item: string | number | string[] | number[] | Object | Object[] | boolean): string {
    if (Object.prototype.toString.call(item) === '[object String]') {
        return '$s' + item;
    } else {
        return '$o' + item.toString();
    }
}
/**
 * Lightweight dictionary for TrueType parsing in the file-utils layer.
 * Not exported — avoids collision with PDF primitives Dictionary.
 *
 * @private
 */
export class Dictionary<K, V> implements _ITrueTypeDictionary<K, V> {
    protected table: { [key: string]: _ITrueTypeDictionaryPair<K, V> };
    protected nElements: number;
    protected toStr: (key: K) => string;
    public constructor(toStringFunction?: (key: K) => string) {
        this.table = {};
        this.nElements = 0;
        this.toStr = toStringFunction || _trueTypeDefaultToString;
    }
    public getValue(key: K): V {
        const pair: _ITrueTypeDictionaryPair<K, V> = this.table['$' + this.toStr(key)];
        if (typeof pair === 'undefined') {
            return undefined;
        }
        return pair.value;
    }
    public setValue(key: K, value: V): V {
        const ret: V = undefined;
        const k: string = '$' + this.toStr(key);
        this.nElements++;
        this.table[<string>k] = {
            key: key,
            value: value
        };
        return ret;
    }
    public keys(): K[] {
        const keysArray: K[] = [];
        const namesOfKeys: string[] = Object.keys(this.table);
        for (let index1: number = 0; index1 < namesOfKeys.length; index1++) {
            const pair1: _ITrueTypeDictionaryPair<K, V> = this.table[namesOfKeys[<number>index1]];
            keysArray.push(pair1.key);
        }
        return keysArray;
    }
    public containsKey(key: K): boolean {
        let retutnValue: boolean = true;
        if (typeof this.getValue(key) === 'undefined') {
            retutnValue = true;
        } else {
            retutnValue = false;
        }
        return !retutnValue;
    }
    _size(): number {
        return this.nElements;
    }
}
/**
 * Enum for TrueType 'cmap' table format types.
 * Local copy for file-utils self-containment (not re-exported).
 *
 * @private
 */
export enum _TrueTypeCMapFormat{
    apple = 0,
    microsoft = 4,
    trimmed = 6
}
/**
 * Enum for TrueType 'cmap' encoding types.
 *
 * @private
 */
export enum _TrueTypeCMapEncoding {
    unknown = 0,
    symbol = 1,
    unicode = 2,
    macintosh = 3
}
/**
 * Enum for TrueType platform identifiers.
 *
 * @private
 */
export enum _TrueTypePlatformID {
    appleUnicode = 0,
    macintosh = 1,
    iSO = 2,
    microsoft = 3
}
/**
 * Enum for TrueType Microsoft encoding identifiers.
 *
 * @private
 */
export enum _TrueTypeMicrosoftEncodingID {
    undefined = 0,
    unicode = 1
}
/**
 * Enum for TrueType Macintosh encoding identifiers.
 *
 * @private
 */
export enum _TrueTypeMacintoshEncodingID {
    roman = 0,
    japanese = 1,
    chinese = 2
}
/**
 * Enum for TrueType composite glyph flags.
 *
 * @private
 */
export enum _TrueTypeCompositeGlyphFlag {
    Arg1And2AreWords = 0x0001,
    ArgsAreXyValues = 0x0002,
    RoundXyToGrid = 0x0004,
    WeHaveScale = 0x0008,
    Reserved = 0x0010,
    MoreComponents = 0x0020,
    WeHaveAnXyScale = 0x0040,
    WeHaveTwoByTwo = 0x0080,
    WeHaveInstructions = 0x0100,
    UseMyMetrics = 0x0200
}
/**
 * Holds a single name record entry from the name table.
 *
 * @private
 */
export class _TrueTypeNameRecord {
    /**
     * Platform identifier (e.g., Macintosh, Microsoft).
     *
     * @private
     */
    _platformID: number;
    /**
     * Platform-specific encoding identifier.
     *
     * @private
     */
    _encodingID: number;
    /**
     * Language identifier code.
     *
     * @private
     */
    _languageID: number;
    /**
     * Name record identifier.
     *
     * @private
     */
    _nameID: number;
    /**
     * Length of the name string in bytes.
     *
     * @private
     */
    _length: number;
    /**
     * Offset to the name string within the storage area.
     *
     * @private
     */
    _offset: number;
    /**
     * Decoded name string value.
     *
     * @private
     */
    _name: string;
}
/**
 * Stores computed truetype metrics including ascents descents widths and box data.
 *
 * @private
 */
export class _TrueTypeMetrics {
    /**
     * Gap between lines added to ascent and descent.
     *
     * @private
     */
    _lineGap: number;
    /**
     * Indicates whether the font contains the requested character.
     *
     * @private
     */
    _contains: boolean;
    /**
     * Indicates whether the font is a symbol font.
     *
     * @private
     */
    _isSymbol: boolean;
    /**
     * Indicates whether the font is fixed pitch.
     *
     * @private
     */
    _isFixedPitch: boolean;
    /**
     * Italic angle of the font in degrees.
     *
     * @private
     */
    _italicAngle: number;
    /**
     * PostScript name of the font.
     *
     * @private
     */
    _postScriptName: string;
    /**
     * Font family name.
     *
     * @private
     */
    _fontFamily: string;
    /**
     * Cap height value of the font.
     *
     * @private
     */
    _capHeight: number;
    /**
     * Leading (line spacing) value.
     *
     * @private
     */
    _leading: number;
    /**
     * Macintosh ascent metric.
     *
     * @private
     */
    _macAscent: number;
    /**
     * Macintosh descent metric.
     *
     * @private
     */
    _macDescent: number;
    /**
     * Windows descent metric.
     *
     * @private
     */
    _winDescent: number;
    /**
     * Windows ascent metric.
     *
     * @private
     */
    _winAscent: number;
    /**
     * Stem thickness value (vertical).
     *
     * @private
     */
    _stemV: number;
    /**
     * Table of glyph advance widths.
     *
     * @private
     */
    _widthTable: number[];
    /**
     * Macintosh style flags.
     *
     * @private
     */
    _macStyle: number;
    /**
     * Subscript size scale factor.
     *
     * @private
     */
    _subScriptSizeFactor: number;
    /**
     * Superscript size scale factor.
     *
     * @private
     */
    _superscriptSizeFactor: number;
    /**
     * Font bounding box values [xMin, yMin, xMax, yMax].
     *
     * @private
     */
    _fontBox: number[];
    /**
     * Indicates whether the font style includes italic according to mac style flags.
     *
     * @private
     * @returns {boolean} `true` if italic; otherwise `false`.
     */
    get _isItalic(): boolean {
        return ((this._macStyle & 2) !== 0);
    }
    /**
     * Indicates whether the font style includes bold according to mac style flags.
     *
     * @private
     * @returns {boolean} `true` if bold; otherwise `false`
     */
    get _isBold(): boolean {
        return ((this._macStyle & 1) !== 0);
    }
}
/**
 * Represents an entry of the horizontal metrics table with advance width and side bearing.
 *
 * @private
 */
export class _TrueTypeLongHorizontalMetric {
    /**
     * Advance width for the glyph.
     *
     * @private
     */
    _advanceWidth: number;
    /**
     * Left side bearing value.
     *
     * @private
     */
    _lsb: number;
}
/**
 * Represents a glyph mapping with index width and source character code.
 *
 * @private
 */
export class _TrueTypeGlyph {
    /**
     * Glyph index in the font.
     *
     * @private
     */
    _index: number;
    /**
     * Advance width of the glyph.
     *
     * @private
     */
    _width: number;
    /**
     * Source character code mapped to this glyph.
     *
     * @private
     */
    _charCode: number;
    /**
     * Indicates whether the glyph entry is empty with zero index width and code.
     *
     * @private
     * @returns {boolean} `true` if empty; otherwise `false`.
     */
    get _empty(): boolean {
        return (this._index === this._width && this._width === this._charCode && this._charCode === 0);
    }
}
/**
 * Holds the glyph location offsets used to address entries in the glyf table.
 *
 * @private
 */
export class _TrueTypeLocalTable  {
    /**
     * Offsets to glyph data within the 'glyf' table.
     *
     * @private
     */
    _offsets: number[];
}
/**
 * Represents the glyph header fields for contour count and bounds.
 *
 * @private
 */
export class _TrueTypeGlyphHeader {
    numberOfContours: number;
    xMin: number;
    yMin: number;
    xMax: number;
    yMax: number;
}
/**
 * Writes big endian values into an internal buffer with position tracking.
 *
 * @private
 */
export class _BigEndianBinaryWriter {
    readonly int32Size: number = 4;
    readonly int16Size: number = 2;
    readonly int64Size: number = 8;
    /**
     * Internal byte buffer for assembled output.
     *
     * @private
     */
    _buffer: number[];
    /**
     * Current length of the internal buffer.
     *
     * @private
     */
    _bufferLength: number;
    /**
     * Current write position within the buffer.
     *
     * @private
     */
    _internalPosition: number;
    /**
     * Gets the internal buffer extended to the reserved capacity with zero padding.
     *
     * @private
     * @returns {number[]} The internal byte buffer.
     */
    get _data(): number[] {
        if (this._buffer.length < this._bufferLength) {
            const length: number = this._bufferLength - this._buffer.length;
            for (let i: number = 0; i < length; i++) {
                this._buffer.push(0);
            }
        }
        return this._buffer;
    }
    /**
     * Gets the current write position within the internal buffer with lazy init.
     *
     * @private
     * @returns {number} The current write position.
     */
    get _position(): number {
        if (typeof this._internalPosition === 'undefined' || this._internalPosition === null) {
            this._internalPosition = 0;
        }
        return this._internalPosition;
    }
    constructor(capacity: number) {
        this._bufferLength = capacity;
        this._buffer = [];
    }
    /**
     * Writes a sixteen bit signed value in big endian order to the buffer.
     *
     * @private
     * @param {number} value - Value to write.
     * @returns {void} nothing.
     */
    _writeShort(value: number): void {
        const bytes: number[] = [((value & 0x0000ff00) >> 8), value & 0x000000ff];
        this._flush(bytes);
    }
    /**
     * Writes a thirty two bit signed value in big endian order to the buffer.
     *
     * @private
     * @param {number} value - Value to write.
     * @returns {void} nothing.
     */
    _writeInt(value: number): void {
        const bytes: number[] = [(value & 0xff000000) >> 24, (value & 0x00ff0000) >> 16, (value & 0x0000ff00) >> 8, value & 0x000000ff];
        this._flush(bytes);
    }
    /**
     * Writes a thirty two bit unsigned value in big endian order to the buffer.
     *
     * @private
     * @param {number} value - Unsigned value to write.
     * @returns {void} nothing.
     */
    _writeUInt(value: number): void {
        const buff: number[] = [(value & 0xff000000) >> 24, (value & 0x00ff0000) >> 16, (value & 0x0000ff00) >> 8, value & 0x000000ff];
        this._flush(buff);
    }
    /**
     * Writes an ascii string as raw bytes to the buffer.
     *
     * @private
     * @param {string} value - ASCII string.
     * @returns {void} nothing.
     */
    _writeString(value: string): void {
        if (value !== null && typeof value !== 'undefined') {
            const bytes: number[] = [];
            for (let i: number = 0; i < value.length; i++) {
                bytes.push(value.charCodeAt(i));
            }
            this._flush(bytes);
        }
    }
    /**
     * Writes a sequence of bytes to the buffer.
     *
     * @private
     * @param {number[]} value - Bytes to write.
     * @returns {void} nothing.
     */
    _writeBytes(value: number[]): void {
        this._flush(value);
    }
    /**
     * Flushes the provided bytes into the internal buffer and advances the position.
     *
     * @private
     * @param {number[]} buff - Bytes to flush.
     * @returns {void} nothing.
     */
    _flush(buff: number[]): void {
        if (buff !== null && typeof buff !== 'undefined') {
            let position: number = this._position;
            for (let i: number = 0; i < buff.length; i++) {
                this._buffer[<number>position] = buff[<number>i];
                position++;
            }
            this._internalPosition += buff.length;
        }
    }
}
