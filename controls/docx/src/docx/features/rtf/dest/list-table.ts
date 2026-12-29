/* eslint-disable security/detect-object-injection -- lookups by list and override tokens into objects created without inherited keys */
import { WordDocument } from '../../document/document';
import {
    FollowCharacterType, ListLevel, ListNumberAlignment, ListPatternType, ListStyle, ListType
} from '../../numbering/list-style';
import { _RtfTextFormat } from '../state/text-format';
import { _copyTextFormat } from '../writers/char-format-writer';

/**
 * A level of a list as the RTF describes it. Defaults follow the RTF specification (the numbering starts at 1),
 * not the reference (owner decision, DV-030).
 *
 * @private
 */
export interface _RtfListLevel {
    pattern: ListPatternType;
    alignment: ListNumberAlignment;
    follow: FollowCharacterType;
    startAt: number;
    noRestart: boolean;
    legacy: boolean;
    /** Text before the number. A character 0-7 stands for the number of that earlier level. */
    prefix: string;
    /** Text after the number. */
    suffix: string;
    bullet: string | undefined;
    /** The whole decoded level text with `%N` placeholders; undefined until a `\\leveltext` was read. */
    text: string | undefined;
    /** `\\levellegalN` was explicitly on. */
    legal: boolean;
    /** `\\levelnfcN` as read (the `ST_NumberFormat` index), or undefined. */
    nfc: number | undefined;
    /** `\\levelpictureN`: the index of the list picture. */
    pictureIndex: number | undefined;
    /** `\\sN` of the level: the paragraph style linked to it. */
    styleRef: string | undefined;
    /** Points. */
    leftIndent: number | undefined;
    /** Points; negative for a hanging number. */
    firstLineIndent: number | undefined;
    /** Tab stop positions in points. */
    tabs: number[];
    /** The character state read in the level group. */
    format: _RtfTextFormat | undefined;
}

/**
 * A list definition (`\list`).
 *
 * @private
 */
export interface _RtfListDef {
    /** The `\listid` token, for example `listid123`. */
    key: string | undefined;
    levels: _RtfListLevel[];
    /** Bulleted when the first level is a bullet, as in the reference. */
    listType: ListType;
    /** The name of the DOM list style, once built. */
    styleName: string | undefined;
    /** `\\listsimpleN` (1) or `\\listhybrid`, as read. Undefined when neither word was read. */
    simple?: boolean;
    hybrid?: boolean;
    /** `\\listtemplateidN`, kept as source identity metadata. */
    templateId?: string;
    /** `\\listname`: the name of the list. */
    listName?: string;
}

/**
 * One `\lfolevel` of a list override.
 *
 * @private
 */
export interface _RtfLfoLevel {
    overrideStartAt: boolean;
    overrideFormat: boolean;
    startAt: number | undefined;
}

/**
 * A list override (`\listoverride`).
 *
 * @private
 */
export interface _RtfListOverride {
    listKey: string | undefined;
    count: number;
    levels: _RtfLfoLevel[];
}

/**
 * What `\lsN` in the body selects.
 *
 * @private
 */
export interface _RtfListEntry {
    styleName: string;
    /** Start value for numbering that restarts with this `\ls`, or undefined when it just continues the list. */
    restartAt: number | undefined;
    /** True once the first paragraph of this `\ls` has been given its restart. */
    restarted: boolean;
    /** The numbering instance the restart created; later paragraphs of this `\ls` join it. */
    instanceId: number | undefined;
}

/**
 * Creates a level with the RTF defaults.
 *
 * @returns {_RtfListLevel} A new level.
 * @private
 */
export function _newListLevel(): _RtfListLevel {
    return {
        pattern: ListPatternType.Arabic, alignment: ListNumberAlignment.Left, follow: FollowCharacterType.Tab, startAt: 1,
        noRestart: false, legacy: false, prefix: '', suffix: '', bullet: undefined, text: undefined, legal: false, nfc: undefined,
        pictureIndex: undefined, styleRef: undefined, leftIndent: undefined,
        firstLineIndent: undefined, tabs: [], format: undefined
    };
}

/**
 * Maps `\levelnfc` to the DOM pattern. East Asian counting systems (8-21 and 24-44) become the DOM's far-east
 * pattern; a value no pattern matches becomes Arabic (owner decision, DV-030).
 *
 * @param {number} code - The `\levelnfc` value.
 * @returns {ListPatternType} The pattern.
 * @private
 */
/** `w:numFmt` values in the order of `\\levelnfcN` (`ST_NumberFormat`). */
const NUMBER_FORMATS: string[] = ['decimal', 'upperRoman', 'lowerRoman', 'upperLetter', 'lowerLetter', 'ordinal', 'cardinalText',
    'ordinalText', 'hex', 'chicago', 'ideographDigital', 'japaneseCounting', 'aiueo', 'iroha', 'decimalFullWidth', 'decimalHalfWidth',
    'japaneseLegal', 'japaneseDigitalTenThousand', 'decimalEnclosedCircle', 'decimalFullWidth2', 'aiueoFullWidth', 'irohaFullWidth',
    'decimalZero', 'bullet', 'ganada', 'chosung', 'decimalEnclosedFullstop', 'decimalEnclosedParen', 'decimalEnclosedCircleChinese',
    'ideographEnclosedCircle', 'ideographTraditional', 'ideographZodiac', 'ideographZodiacTraditional', 'taiwaneseCounting',
    'ideographLegalTraditional', 'taiwaneseCountingThousand', 'taiwaneseDigital', 'chineseCounting', 'chineseLegalSimplified',
    'chineseCountingThousand', 'koreanDigital', 'koreanCounting', 'koreanLegal', 'koreanDigital2', 'vietnameseCounting', 'russianLower',
    'russianUpper', 'none', 'numberInDash', 'hebrew1', 'hebrew2', 'arabicAlpha', 'arabicAbjad', 'hindiVowels', 'hindiConsonants',
    'hindiNumbers', 'hindiCounting', 'thaiLetters', 'thaiNumbers', 'thaiCounting'];

/**
 * The `w:numFmt` token of a `\\levelnfcN` value.
 *
 * @param {number} code - The value.
 * @returns {string | undefined} The token, or undefined for a value that has none.
 * @private
 */
export function _numberFormatOf(code: number): string | undefined {
    if (code === 255) {
        return 'none';
    }
    return code >= 0 && code < NUMBER_FORMATS.length ? NUMBER_FORMATS[code] : undefined;
}

/**
 * @param {number} code - The RTF number format code.
 * @returns {ListPatternType} The pattern type.
 * @private
 */
export function _patternOf(code: number): ListPatternType {
    switch (code) {
    case 0: return ListPatternType.Arabic;
    case 1: return ListPatternType.Roman;
    case 2: return ListPatternType.RomanLow;
    case 3: return ListPatternType.Letter;
    case 4: return ListPatternType.LetterLow;
    case 5: return ListPatternType.Ordinal;
    case 6: return ListPatternType.CardinalText;
    case 7: return ListPatternType.OrdinalText;
    case 22: return ListPatternType.LeadingZero;
    case 23: return ListPatternType.Bullet;
    case 255: return ListPatternType.NoNumber;
    default:
        return (code >= 8 && code <= 21) || (code >= 24 && code <= 44) ? ListPatternType.FarEast : ListPatternType.Arabic;
    }
}

/**
 * Reads the bullet character of a `\leveltext` token such as `'b7`. The length byte (`'00` to `'08`) gives nothing,
 * code 149 is the bullet U+2022, and anything that is not a hexadecimal code gives nothing.
 *
 * @param {string} raw - The raw control token without the backslash.
 * @returns {string} The character, or an empty string.
 * @private
 */
export function _bulletOf(raw: string): string {
    if (raw.charAt(0) !== '\'') {
        return '';
    }
    const body: string = raw.substring(1);
    if (/^0[0-8]/.test(body)) {
        return '';
    }
    if (!/^[0-9a-fA-F]+$/.test(body)) {
        return '';
    }
    const code: number = parseInt(body, 16);
    return code === 149 ? '•' : String.fromCharCode(code & 0xFFFF);
}

/**
 * The lists of a document: the list table, the override table, and the `\ls` numbers the body uses.
 * Behavior follows the reference where the owner chose that; see `docs/rtf/decisions.md` (slice 7).
 *
 * @private
 */
export class _RtfListTable {
    private readonly defs: { [key: string]: _RtfListDef } = Object.create(null);
    /** The pictures of the `\\listpicture` groups, in source order (picture bullets). */
    readonly pictures: Array<{ bytes: Uint8Array; kind: 'png' | 'jpeg'; width: number; height: number }> = [];
    /** Levels linked to a paragraph style (`\\sN` inside a level), resolved when the document ends. */
    readonly styleLinks: Array<{ style: ListStyle; level: number; ref: string; listName: string | undefined }> = [];
    /** Every list style built, in source order. */
    readonly listStyles: ListStyle[] = [];
    private readonly builtDefs: _RtfListDef[] = [];
    private readonly entries: { [ls: string]: _RtfListEntry } = Object.create(null);
    private styleCount: number = 0;
    /** The list being read. */
    list: _RtfListDef | undefined = undefined;
    /** The level being read. */
    level: _RtfListLevel | undefined = undefined;
    /** The override being read. */
    override: _RtfListOverride | undefined = undefined;
    /** True inside `\leveltext` until its `;`. */
    inLevelText: boolean = false;
    private lengthRead: boolean = false;
    private expectLength: boolean = false;
    private firstPlaceholder: boolean = false;
    private previousPlaceholder: string = '';
    /** The level text decoded so far (placeholders as `%N`), and whether any byte of it was read. */
    private textBuf: string = '';
    private textSeen: boolean = false;
    private textLengthSeen: boolean = false;

    /**
     * `\list`: starts a list definition.
     *
     * @returns {void}
     */
    beginList(): void {
        this.list = { key: undefined, levels: [], listType: ListType.Numbered, styleName: undefined };
        this.level = undefined;
    }

    /**
     * `\listid` in the list table.
     *
     * @param {string} key - The token, for example `listid123`.
     * @returns {void}
     */
    setListId(key: string): void {
        if (this.list !== undefined) {
            this.list.key = key;
            this.defs[key] = this.list;
        }
    }

    /**
     * `\listlevel` in the list table: starts the next level of the list.
     *
     * @returns {_RtfListLevel} The new level.
     */
    beginLevel(): _RtfListLevel {
        const level: _RtfListLevel = _newListLevel();
        if (this.list !== undefined) {
            this.list.levels.push(level);
        }
        this.level = level;
        this.endLevelText();
        return level;
    }

    /**
     * Gets whether the level being read is the first of its list.
     *
     * @returns {boolean} True for the first level.
     */
    get isFirstLevel(): boolean {
        return this.list !== undefined && this.level !== undefined && this.list.levels[0] === this.level;
    }

    /**
     * `\leveltext`: starts reading the level text.
     *
     * @returns {void}
     */
    beginLevelText(): void {
        this.inLevelText = true;
        this.lengthRead = false;
        this.expectLength = true;
        this.firstPlaceholder = false;
        this.previousPlaceholder = '';
        this.textBuf = '';
        this.textSeen = false;
        this.textLengthSeen = false;
    }

    /**
     * Adds literal text of the level text (text between the hexadecimal escapes, or a Unicode character).
     *
     * @param {string} text - The text.
     * @returns {void}
     */
    levelTextPlain(text: string): void {
        if (this.inLevelText && this.level !== undefined && this.level.pattern !== ListPatternType.Bullet) {
            this.textBuf += text.replace(/%/g, '%%');
            this.textSeen = true;
        }
    }

    /**
     * Ends the level text (a `;`, the end of its group, or the next level).
     *
     * @returns {void}
     */
    endLevelText(): void {
        if (this.inLevelText && this.textSeen && this.level !== undefined && this.level.pattern !== ListPatternType.Bullet) {
            this.level.text = this.textBuf;
        }
        this.inLevelText = false;
        this.lengthRead = false;
        this.expectLength = false;
        this.firstPlaceholder = false;
        this.previousPlaceholder = '';
    }

    /**
     * A hexadecimal escape inside `\leveltext`. The first one is the length byte; text glued to it is the prefix.
     * Each later one is a number placeholder: the text glued to the last one is the suffix, and a placeholder that
     * directly follows the one for the level before it puts that level's number into the prefix.
     * Separators that end a token (colon, slash, comma, brackets, percent sign, space) are lost, as in the reference
     * (owner decision, D-033).
     *
     * @param {string} raw - The raw control token without the backslash, such as `'00.`.
     * @returns {void}
     */
    levelTextToken(raw: string): void {
        const level: _RtfListLevel | undefined = this.level;
        if (level === undefined || raw.charAt(0) !== '\'') {
            return;
        }
        if (level.pattern === ListPatternType.Bullet) {
            const bullet: string = _bulletOf(raw);
            if (bullet.length > 0) {
                level.bullet = bullet;
            }
            return;
        }
        this.decodeToken(raw);
        if (!this.lengthRead && this.expectLength) {
            this.lengthRead = true;
            level.prefix = raw.length > 3 ? raw.substring(3) : '';
            level.suffix = '';
            return;
        }
        if (!this.lengthRead) {
            return;
        }
        const previous: string = this.previousPlaceholder;
        if (this.firstPlaceholder && previous.length >= 3) {
            const before: number = parseInt(previous.substring(1, 3), 10);
            const now: number = parseInt(raw.substring(1, 3), 10);
            if (/^'0[0-7]/.test(previous) && now === before + 1) {
                level.prefix += String.fromCharCode(before) + (previous.length > 3 ? previous.substring(3) : '');
            }
        }
        this.firstPlaceholder = true;
        level.suffix = raw.length > 3 ? raw.substring(3) : '';
        this.previousPlaceholder = raw;
    }

    /**
     * `\lsN` in the override table: records what the body's `\lsN` selects.
     *
     * @param {string} lsKey - The token, for example `ls2`.
     * @returns {void}
     */
    /**
     * Decodes one hexadecimal escape of the level text. The first one is the length byte; a later one with a value of
     * 0 to 8 is a placeholder for that (zero-based) level, any other is a literal character. Text that follows the
     * escape in the same token is literal.
     *
     * @param {string} raw - The token, such as `'00.`.
     * @returns {void}
     */
    private decodeToken(raw: string): void {
        const code: number = parseInt(raw.substring(1, 3), 16);
        const tail: string = raw.substring(3);
        if (!this.textLengthSeen) {
            this.textLengthSeen = true;
        } else if (!isNaN(code) && code <= 8) {
            this.textBuf += '%' + (code + 1);
        } else if (!isNaN(code)) {
            this.textBuf += String.fromCharCode(code).replace(/%/g, '%%');
        }
        this.textBuf += tail.replace(/%/g, '%%');
        this.textSeen = true;
    }

    registerOverride(lsKey: string): void {
        const override: _RtfListOverride | undefined = this.override;
        if (override === undefined || override.listKey === undefined) {
            return;
        }
        const def: _RtfListDef | undefined = this.defs[override.listKey];
        if (def === undefined || def.styleName === undefined) {
            return;
        }
        // Only an override with levels can restart the numbering, as in the reference.
        let restartAt: number | undefined;
        if (override.count > 0) {
            for (let i: number = 0; i < override.levels.length && restartAt === undefined; i++) {
                const lfo: _RtfLfoLevel = override.levels[i];
                if (lfo.overrideStartAt && lfo.startAt !== undefined) {
                    restartAt = lfo.startAt;
                }
            }
        }
        this.entries[lsKey] = { styleName: def.styleName, restartAt: restartAt, restarted: false, instanceId: undefined };
    }

    /**
     * The lists read so far, for naming them once the document has been read.
     *
     * @returns {ReadonlyArray<_RtfListDef>} The lists.
     */
    definitions(): ReadonlyArray<_RtfListDef> {
        return this.builtDefs;
    }

    /**
     * Finds what a body `\lsN` selects.
     *
     * @param {string} lsKey - The token, for example `ls2`.
     * @returns {_RtfListEntry | undefined} The entry, or undefined for an unknown list.
     */
    find(lsKey: string): _RtfListEntry | undefined {
        return this.entries[lsKey];
    }

    /**
     * Creates the DOM list style for the list that was just read.
     *
     * @param {WordDocument} doc - The document.
     * @returns {void}
     */
    buildList(doc: WordDocument): void {
        const def: _RtfListDef | undefined = this.list;
        if (def === undefined || def.levels.length === 0) {
            return;
        }
        // The list type is decided by the first level only.
        def.listType = def.levels[0].pattern === ListPatternType.Bullet ? ListType.Bulleted : ListType.Numbered;
        def.styleName = this.nextName('RtfList');
        const style: ListStyle = doc.addListStyle(def.listType, def.styleName);
        writeListStyle(style, def);
        this.listStyles.push(style);
        this.builtDefs.push(def);
        for (let i: number = 0; i < def.levels.length && i < style.levels.count; i++) {
            const level: _RtfListLevel = def.levels[i];
            const picture: { bytes: Uint8Array; kind: 'png' | 'jpeg'; width: number; height: number } | undefined =
                level.pictureIndex === undefined ? undefined : this.pictures[level.pictureIndex];
            if (picture !== undefined && picture.bytes.length > 0) {
                const pictureId: number = style._addPictureBullet(picture.bytes, picture.kind, picture.width, picture.height);
                style.levels.getItem(i)._setPictureBulletId(pictureId);
            }
            if (level.styleRef !== undefined) {
                this.styleLinks.push({ style: style, level: i, ref: level.styleRef, listName: def.styleName });
            }
        }
        if (def.simple === true) {
            style._setMultiLevelType('singleLevel');
        } else if (def.hybrid === true) {
            style._setMultiLevelType('hybridMultilevel');
        } else if (def.levels.length > 1) {
            style._setMultiLevelType('multilevel');
        }
    }

    /**
     * Creates a style name that is the same on every run (the reference uses random names).
     *
     * @param {string} prefix - The name start.
     * @returns {string} The name.
     */
    nextName(prefix: string): string {
        this.styleCount++;
        return prefix + this.styleCount;
    }
}

/**
 * Copies a list definition into a DOM list style, level by level.
 *
 * @param {ListStyle} style - The DOM list style.
 * @param {_RtfListDef} def - The definition.
 * @returns {void}
 * @private
 */
export function writeListStyle(style: ListStyle, def: _RtfListDef): void {
    const count: number = Math.min(def.levels.length, style.levels.count);
    for (let i: number = 0; i < count; i++) {
        writeLevel(style.levels.getItem(i), def.levels[i], i);
    }
}

/**
 * Implementation helper.
 *
 * @param {ListLevel} target - The target.
 * @param {_RtfListLevel} source - The source.
 * @param {number} index - The index.
 * @returns {void}
 */
/**
 * Turns the characters 0-7 in a prefix (the numbers of earlier levels) into level text placeholders `%1` to `%8`.
 *
 * @param {string} prefix - The prefix.
 * @returns {string | undefined} The text, or undefined when the prefix holds no such character.
 */
function withPlaceholders(prefix: string): string | undefined {
    let text: string = '';
    let found: boolean = false;
    for (let i: number = 0; i < prefix.length; i++) {
        const code: number = prefix.charCodeAt(i);
        if (code <= 7) {
            text += '%' + (code + 1);
            found = true;
        } else {
            text += prefix.charAt(i);
        }
    }
    return found ? text : undefined;
}

/**
 * Copies one level into a DOM list level.
 *
 * @param {ListLevel} target - The DOM level.
 * @param {_RtfListLevel} source - The level as read.
 * @param {number} index - The level number (0-8).
 * @returns {void}
 */
function writeLevel(target: ListLevel, source: _RtfListLevel, index: number): void {
    target.patternType = source.pattern;
    const numFmt: string | undefined = source.nfc === undefined || source.pattern === ListPatternType.Bullet
        ? undefined : _numberFormatOf(source.nfc);
    if (numFmt !== undefined) {
        target._setNumberFormat(numFmt);
    }
    target.followCharacter = source.follow;
    target.numberAlignment = source.alignment;
    target.startAt = Math.max(0, Math.floor(source.startAt));
    if (source.pattern === ListPatternType.Bullet) {
        if (source.bullet !== undefined) {
            target.bulletCharacter = source.bullet;
        }
    } else if (source.text !== undefined) {
        target.levelText = source.text;
    } else if (withPlaceholders(source.prefix) !== undefined) {
        // A number of an earlier level inside the prefix is written as a placeholder of the level text.
        target.levelText = withPlaceholders(source.prefix) + '%' + (index + 1) + source.suffix;
    } else {
        target.numberPrefix = source.prefix;
        target.numberSuffix = source.suffix;
    }
    if (source.legal) {
        target.isLegalStyleNumbering = true;
    }
    if (source.noRestart) {
        // `w:lvlRestart` 0 means the level never restarts.
        target.restartLevel = 0;
    }
    if (source.leftIndent !== undefined || source.firstLineIndent !== undefined) {
        // The number sits at left + first line (hanging is negative); the text sits at the left indent.
        const left: number = source.leftIndent !== undefined ? source.leftIndent : 0;
        target.numberPosition = left + (source.firstLineIndent !== undefined ? source.firstLineIndent : 0);
        target.textPosition = left;
    }
    for (let i: number = 0; i < source.tabs.length; i++) {
        target.tabSpaceAfter = source.tabs[i];
    }
    if (source.format !== undefined) {
        // The level keeps all its character formatting (owner decision, DV-031).
        _copyTextFormat(target.characterFormat, source.format, { styleExplicit: undefined, record: undefined, defaultFontName: undefined });
    }
}
