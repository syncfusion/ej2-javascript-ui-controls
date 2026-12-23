/* eslint-disable security/detect-object-injection -- keys are list style names and integer list ids/levels of fixed tables, not user paths */
/**
 * The list, form field and comment part of the RTF writer: a port of DocIO's `RtfListWriter.cs`.
 *
 * Mapping of the model: a DocIO list style (`WListStyle`) is an abstract numbering (`w:abstractNum`) of the EJ2 numbering part, a
 * DocIO list level is a `NumberingLevel`, the override style of a list (`ListOverrideStyle`) is a numbering instance (`w:num`) whose
 * generated name is `LfoStyle_<numId>`. The list style name of the reference (key of `listsIds`) is `getListStyleName`: the
 * `w:name` of the abstract numbering, else its `w:styleLink`, else `List<abstractNumId>`. The id of a list in the paragraph tokens
 * (`\lsN`) is the index of the list in the list table plus one; `getListLsId` gives it for a numbering instance and
 * `getListOverrideName` the name that goes to `listOverride`.
 *
 * Differences from the reference:
 * - `\listid` is the `w:nsid` of the abstract numbering read as a hex number; when there is none it is `abstractNumId + 1`.
 * - A list text and a level text go through ASCII encoding in the reference; every character above 0x7F that is not escaped
 *   there is written as `?` here.
 * - The label of a numbered paragraph comes from `computeListStringWith`, which counts the lists that paragraphs get from their style too.
 * - The date of a comment is read in UTC.
 *
 * Not supported by the EJ2 model: the `WListLevel.Word6Legacy`, `LegacySpace` and `LegacyIndent` values are read from the
 * `w:legacy` element of the level, kept as it is (twips); a numbering level override that has only a start value (no level
 * definition) is written with the level of the abstract numbering and the overridden start value.
 */
import { Paragraph } from '../document/paragraph';
import { Body } from '../document/body';
import { ParagraphItem } from '../document/paragraph-item';
import { isWml } from '../document/wml';
import { OpenXmlElement, OpenXmlChild } from '../../core/xml/index';
import {
    numberingFor, NumberingPart, AbstractNumbering, NumberingLevel, NumberingInstance, NumberingLevelOverride,
    ListOverrideStyle, LIST_OVERRIDE_STYLE_NAME_PREFIX, computeListStringWith, ParagraphListRef
} from '../numbering/index';
import { resolveLevelDefinition } from '../numbering/list-format';
import {
    FormField, TextFormField, TextFormFieldType, TextFormat, CheckBoxFormField, CheckBoxSizeType, DropDownFormField
} from '../fields/index';
import { Comment, CommentRangeStart, CommentRangeEnd, CommentMarkType } from '../comments/index';
import * as helper from './rtf-helper-method';
import { _RtfWriter } from './rtf-writer';

/** The start of a RTF control: the backslash. */
const SLASH: string = '\\';
/** `Environment.NewLine`. */
const NEW_LINE: string = '\r\n';

/**
 * Whether an object has an own property.
 *
 * @param {Object} target - The object.
 * @param {string} key - The property name.
 * @returns {boolean} True when the object has the property.
 */
function has(target: object, key: string): boolean {
    return Object.prototype.hasOwnProperty.call(target, key);
}

// ---------------------------------------------------------------------------------------------------------------------
// Level text, as the reference reads it from a `WListLevel`
// ---------------------------------------------------------------------------------------------------------------------

/** The parts of a level text. */
interface LevelTextParts {
    prefix: string;
    body: string;
    suffix: string;
}

/**
 * Splits `w:lvlText` around the token of the level itself, `%(ilvl + 1)`; the placeholders of the levels before it stay in the
 * prefix. With no such token the first `%n` is used.
 *
 * @param {string | undefined} lvlText - The level text.
 * @param {number} levelNumber - The level.
 * @returns {LevelTextParts} The parts.
 */
function splitLevelText(lvlText: string | undefined, levelNumber: number): LevelTextParts {
    if (lvlText === undefined || lvlText.length === 0) {
        return { prefix: '', body: '', suffix: '' };
    }
    if (levelNumber >= 0 && levelNumber <= 8) {
        const token: string = '%' + String(levelNumber + 1);
        const at: number = lvlText.indexOf(token);
        if (at >= 0) {
            return { prefix: lvlText.substring(0, at), body: token, suffix: lvlText.substring(at + token.length) };
        }
    }
    const match: RegExpExecArray | null = /%([1-9])/.exec(lvlText);
    if (match === null) {
        return { prefix: '', body: lvlText, suffix: '' };
    }
    return {
        prefix: lvlText.substring(0, match.index),
        body: match[0],
        suffix: lvlText.substring(match.index + match[0].length)
    };
}

/**
 * Converts the `%1` to `%9` placeholders of OOXML to the characters 0 to 8 that the reference model keeps in the level text.
 *
 * @param {string} value - The text.
 * @returns {string} The text with the placeholder characters.
 */
function placeholdersToChars(value: string): string {
    let result: string = '';
    let i: number = 0;
    while (i < value.length) {
        if (value.charAt(i) === '%' && i + 1 < value.length) {
            const digit: string = value.charAt(i + 1);
            if (digit >= '1' && digit <= '9') {
                result += String.fromCharCode(digit.charCodeAt(0) - '1'.charCodeAt(0));
                i += 2;
                continue;
            }
        }
        result += value.charAt(i);
        i += 1;
    }
    return result;
}

/**
 * The prefix of the number of a level (`WListLevel.NumberPrefix`).
 *
 * @param {NumberingLevel} level - The level.
 * @returns {string} The prefix.
 */
function numberPrefixOf(level: NumberingLevel): string {
    return placeholdersToChars(splitLevelText(level.lvlText, level.ilvl).prefix);
}

/**
 * The suffix of the number of a level (`WListLevel.NumberSuffix`).
 *
 * @param {NumberingLevel} level - The level.
 * @returns {string} The suffix.
 */
function numberSuffixOf(level: NumberingLevel): string {
    // The reference keeps the text after the number as it is: the placeholders of the other levels stay literal.
    return splitLevelText(level.lvlText, level.ilvl).suffix;
}

/**
 * The first number of a level (`WListLevel.StartAt`).
 *
 * @param {NumberingLevel} level - The level.
 * @returns {number} The number.
 */
function startAtOf(level: NumberingLevel): number {
    return level.start !== undefined ? level.start : 0;
}

/**
 * Reads an attribute of an element by its local name.
 *
 * @param {OpenXmlElement} element - The element.
 * @param {string} localName - The attribute name.
 * @returns {string | undefined} The value.
 */
function attributeOf(element: OpenXmlElement, localName: string): string | undefined {
    for (let i: number = 0; i < element.attributes.length; i++) {
        if (element.attributes[i].localName === localName) {
            return element.attributes[i].value;
        }
    }
    return undefined;
}

/**
 * Reads a value of the `w:legacy` element of a level.
 *
 * @param {NumberingLevel} level - The level.
 * @param {string} localName - The attribute name: `legacy`, `legacySpace` or `legacyIndent`.
 * @returns {string | undefined} The value, or `undefined` when the level has no such value.
 */
function legacyValue(level: NumberingLevel, localName: string): string | undefined {
    const extras: ReadonlyArray<OpenXmlElement> = level.getExtras();
    for (let i: number = 0; i < extras.length; i++) {
        if (isWml(extras[i], 'legacy')) {
            return attributeOf(extras[i], localName);
        }
    }
    return undefined;
}

/**
 * The kind of the number format of a level in the terms of the reference's `ListPatternType`.
 *
 * @param {NumberingLevel} level - The level.
 * @returns {string} The `w:numFmt` value; `decimal` when the level has none.
 */
function numFmtOf(level: NumberingLevel): string {
    return level.numFmt !== undefined && level.numFmt.length > 0 ? level.numFmt : 'decimal';
}

/**
 * Whether the level is a bullet level.
 *
 * @param {NumberingLevel} level - The level.
 * @returns {boolean} True for a bullet.
 */
function isBullet(level: NumberingLevel): boolean {
    return level.numFmt === 'bullet';
}

// ---------------------------------------------------------------------------------------------------------------------
// List names and ids
// ---------------------------------------------------------------------------------------------------------------------

/**
 * Gets the name of a list style (`ListStyle.Name`): the `w:name` of the abstract numbering, else its `w:styleLink`, else
 * `List<abstractNumId>`.
 *
 * @param {AbstractNumbering} abstract - The abstract numbering.
 * @returns {string} The name.
 */
export function getListStyleName(abstract: AbstractNumbering): string {
    if (abstract.name !== undefined && abstract.name.length > 0) {
        return abstract.name;
    }
    if (abstract.styleLink !== undefined && abstract.styleLink.length > 0) {
        return abstract.styleLink;
    }
    // A list without a name gets a generated one (a GUID in the reference; derived from the id here to be reproducible).
    const first: NumberingLevel | undefined = abstract.levels.length > 0 ? abstract.levels[0] : undefined;
    const prefix: string = first !== undefined && first.numFmt === 'bullet' ? 'Bulleted_' : 'Numbered_';
    return prefix + guidOf(abstract.abstractNumId);
}

/**
 * Builds a reproducible GUID text from a number.
 *
 * @param {number} seed - The number.
 * @returns {string} The GUID text.
 */
function guidOf(seed: number): string {
    let state: number = (seed * 2654435761 + 12345) % 4294967296;
    let hex: string = '';
    while (hex.length < 32) {
        state = (state * 1103515245 + 12345) % 2147483648;
        hex += ('0000' + (state % 65536).toString(16)).slice(-4);
    }
    return hex.substring(0, 8) + '-' + hex.substring(8, 12) + '-4' + hex.substring(13, 16) + '-8' + hex.substring(17, 20) + '-'
        + hex.substring(20, 32);
}

/** The ids of the lists in the order of their first use. */
const listUseOrder: WeakMap<_RtfWriter, number[]> = new WeakMap<_RtfWriter, number[]>();

/**
 * Notes the first use of a list by a paragraph or style (keeps the order of the override table).
 *
 * @param {_RtfWriter} w - The writer.
 * @param {number} listId - The list id (\\ls value).
 * @returns {void}
 */
export function noteListUse(w: _RtfWriter, listId: number): void {
    let order: number[] | undefined = listUseOrder.get(w);
    if (order === undefined) {
        order = [];
        listUseOrder.set(w, order);
    }
    if (order.indexOf(listId) < 0) {
        order.push(listId);
    }
}

/** The number of levels of a list style (a list style always has nine levels). */
const LIST_LEVEL_COUNT: number = 9;

/**
 * Gets the level of a list style, or the default level of the reference when the abstract numbering does not define it.
 *
 * @param {AbstractNumbering} abstract - The abstract numbering.
 * @param {number} ilvl - The level index.
 * @returns {NumberingLevel} The level.
 */
function levelOrDefault(abstract: AbstractNumbering, ilvl: number): NumberingLevel {
    for (let i: number = 0; i < abstract.levels.length; i++) {
        if (abstract.levels[i].ilvl === ilvl) {
            return abstract.levels[i];
        }
    }
    return new NumberingLevel({ ilvl: ilvl, start: 0, numFmt: 'decimal' });
}

/**
 * Gets the list id (`ListStyle.ListID`): the `w:nsid` of the abstract numbering as a number, or `abstractNumId + 1`.
 *
 * @param {AbstractNumbering} abstract - The abstract numbering.
 * @returns {number} The id.
 */
function listIdOf(abstract: AbstractNumbering): number {
    const element: OpenXmlElement = abstract.toOpenXml();
    const children: ReadonlyArray<OpenXmlChild> = element.children;
    for (let i: number = 0; i < children.length; i++) {
        const child: OpenXmlChild = children[i];
        if (child.kind === 'element' && isWml(child, 'nsid')) {
            const text: string | undefined = attributeOf(child, 'val');
            const parsed: number = text === undefined ? NaN : parseInt(text, 16);
            if (isFinite(parsed)) {
                // A 32 bit signed number, as the reference writes it.
                return parsed > 2147483647 ? parsed - 4294967296 : parsed;
            }
        }
    }
    return abstract.abstractNumId + 1;
}

/**
 * Reads the numbering part of the document.
 *
 * @param {_RtfWriter} w - The writer.
 * @returns {NumberingPart | undefined} The part, or `undefined` when the document has no numbering.
 */
function numberingPartOf(w: _RtfWriter): NumberingPart | undefined {
    try {
        return numberingFor(w.doc);
    } catch (error) {
        return undefined;
    }
}

/**
 * Gets the id the paragraph tokens use for a list (`\lsN`): the position of its list style in the list table plus one.
 *
 * @param {_RtfWriter} w - The writer.
 * @param {number} numId - The numbering instance id of the paragraph.
 * @returns {number | undefined} The id, or `undefined` when the list is not in the list table.
 */
export function getListLsId(w: _RtfWriter, numId: number): number | undefined {
    const part: NumberingPart | undefined = numberingPartOf(w);
    const instance: NumberingInstance | undefined = part === undefined ? undefined : part.getNumbering(numId);
    const abstract: AbstractNumbering | undefined = instance === undefined ? undefined : part.getAbstractNumbering(instance.abstractNumId);
    if (abstract === undefined) {
        return undefined;
    }
    const name: string = getListStyleName(abstract);
    return has(w.listsIds, name) ? w.listsIds[name] + 1 : undefined;
}

/**
 * Gets the name of the list override style of a numbering instance (`LFOStyleName`): `LfoStyle_<numId>` when the instance overrides
 * levels, otherwise an empty string.
 *
 * @param {_RtfWriter} w - The writer.
 * @param {number} numId - The numbering instance id.
 * @returns {string} The name.
 */
export function getListOverrideName(w: _RtfWriter, numId: number): string {
    const part: NumberingPart | undefined = numberingPartOf(w);
    const instance: NumberingInstance | undefined = part === undefined ? undefined : part.getNumbering(numId);
    return instance !== undefined && instance.levelOverrides.length > 0 ? LIST_OVERRIDE_STYLE_NAME_PREFIX + String(numId) : '';
}

// ---------------------------------------------------------------------------------------------------------------------
// List table
// ---------------------------------------------------------------------------------------------------------------------

/**
 * Appends the list styles to the list table (`AppendListStyles`): fills `listTableText`, `listsIds` and `listsLongIds`. A document
 * without list styles has no list table.
 *
 * @param {_RtfWriter} w - The writer.
 * @returns {void}
 */
export function appendListStyles(w: _RtfWriter): void {
    const part: NumberingPart | undefined = numberingPartOf(w);
    if (part === undefined || part.abstractNumberings.length === 0) {
        return;
    }
    const abstracts: ReadonlyArray<AbstractNumbering> = part.abstractNumberings;
    let text: string = '{' + SLASH + '*' + SLASH + 'listtable';
    for (let i: number = 0; i < abstracts.length; i++) {
        const abstract: AbstractNumbering = abstracts[i];
        text += NEW_LINE + '{' + SLASH + 'list';
        text += abstract.multiLevelType === 'singleLevel' ? SLASH + 'listsimple1' : SLASH + 'listsimple0';
        if (abstract.multiLevelType === 'hybridMultilevel') {
            text += SLASH + 'listhybrid';
        }
        for (let j: number = 0; j < LIST_LEVEL_COUNT; j++) {
            text += buildListLevel(w, levelOrDefault(abstract, j));
        }
        const name: string = getListStyleName(abstract);
        const listId: number = listIdOf(abstract);
        text += '{' + SLASH + 'listname ' + helper.toAscii(name) + ' ;}';
        text += SLASH + 'listid' + listId;
        text += NEW_LINE;
        text += '}';
        if (!has(w.listsIds, name)) {
            w.listsIds[name] = i;
        }
        w.listsLongIds[i] = listId;
    }
    text += '}';
    w.listTableText = text;
}

/**
 * Builds the list level (`BuildListLevel`).
 *
 * @param {_RtfWriter} w - The writer.
 * @param {NumberingLevel} listLevel - The level.
 * @param {number} startOverride - The first number to write instead of the one of the level (the start override of a numbering
 * instance).
 * @returns {string} The text of the level.
 */
export function buildListLevel(w: _RtfWriter, listLevel: NumberingLevel, startOverride?: number): string {
    let text: string = '{' + SLASH + 'listlevel';
    text += buildLevelFormatting(listLevel);
    const jc: string | undefined = listLevel.lvlJc;
    if (jc === 'center') {
        text += SLASH + 'leveljc1' + SLASH + 'leveljcn1';
    } else if (jc === 'right') {
        text += SLASH + 'leveljc2' + SLASH + 'leveljcn2';
    } else {
        text += SLASH + 'leveljc0' + SLASH + 'leveljcn0';
    }
    if (listLevel.suffix === 'space') {
        text += SLASH + 'levelfollow1';
    } else if (listLevel.suffix === 'nothing') {
        text += SLASH + 'levelfollow2';
    } else {
        text += SLASH + 'levelfollow0';
    }
    text += SLASH + 'levelstartat';
    text += String(startOverride !== undefined ? startOverride : startAtOf(listLevel));
    //If this level was converted from Word 6.0 or 7.0
    const legacy: string | undefined = legacyValue(listLevel, 'legacy');
    if (legacy === '1' || legacy === 'true' || legacy === 'on') {
        text += SLASH + 'levelold';
    }
    const legacySpace: string | undefined = legacyValue(listLevel, 'legacySpace');
    const legacyIndent: string | undefined = legacyValue(listLevel, 'legacyIndent');
    text += SLASH + 'levelspace' + (legacySpace !== undefined && isFinite(parseInt(legacySpace, 10)) ? parseInt(legacySpace, 10) : 0);
    text += SLASH + 'levelindent' + (legacyIndent !== undefined && isFinite(parseInt(legacyIndent, 10)) ? parseInt(legacyIndent, 10) : 0);
    text += NEW_LINE;
    text += buildLevelText(listLevel);
    text += NEW_LINE;
    text += buildLevelNumbers(listLevel);
    text += NEW_LINE;
    text += w.m.paragraphFormat.buildParagraphFormatFull(w, listLevel.paragraphFormat, undefined, true, true);
    text += w.m.section.buildCharacterFormat(w, listLevel.characterFormat);
    text += '}';
    text += NEW_LINE;
    return helper.toAscii(text);
}

/**
 * Updates the number prefix: the placeholder characters 0 to 8 of the levels become `\'00` to `\'08`.
 *
 * @param {string} prefix - The prefix.
 * @returns {string} The prefix with the level references.
 */
function updateNumberPrefix(prefix: string): string {
    let result: string = prefix;
    for (let level: number = 0; level <= 8; level++) {
        result = result.split(String.fromCharCode(level)).join(SLASH + '\'0' + level);
    }
    return result;
}

/**
 * Gets the level text length (`GetLevelTextLeng`): the text without the `\'0` of the level references.
 *
 * @param {string} levelText - The level text.
 * @returns {number} The length.
 */
function getLevelTextLeng(levelText: string): number {
    return levelText.split(SLASH + '\'0').join('').length;
}

/**
 * Formats a number as at least two upper case hex digits (`ToString("X2")`).
 *
 * @param {number} value - The number.
 * @returns {string} The text.
 */
function hex2(value: number): string {
    const text: string = value.toString(16).toUpperCase();
    return text.length < 2 ? '0' + text : text;
}

/**
 * Gets the level text (`GetLevelText`).
 *
 * @param {NumberingLevel} listLevel - The level.
 * @param {boolean} isLevelNumbers - True when the number suffix is not added.
 * @returns {string} The text.
 */
function getLevelText(listLevel: NumberingLevel, isLevelNumbers: boolean): string {
    const prefix: string = numberPrefixOf(listLevel);
    const numberPrefix: string = prefix.length === 0 ? prefix : updateNumberPrefix(prefix);
    return numberPrefix + SLASH + '\'0' + listLevel.ilvl + (isLevelNumbers ? '' : numberSuffixOf(listLevel));
}

/**
 * Builds the level text (`BuildLevelText`).
 *
 * @param {NumberingLevel} listLevel - The level.
 * @returns {string} The text.
 */
function buildLevelText(listLevel: NumberingLevel): string {
    let text: string = '{' + SLASH + 'leveltext';
    if (isBullet(listLevel)) {
        text += SLASH + '\'01';
        const bullet: string = listLevel.lvlText !== undefined ? listLevel.lvlText : '';
        const changed: string = bullet.split(helper.SYMBOL_8226).join(SLASH + '\'95');
        if (changed !== bullet) {
            text += changed;
        } else if (bullet.length === 1 && bullet.charCodeAt(0) !== 59 && bullet.charCodeAt(0) > 31 && bullet.charCodeAt(0) < 65) {
            //As per MS word behavior, the bullet character is written directly when its code is between 32 and 64 except 59.
            text += bullet;
        } else {
            text += buildBulletSymbol(listLevel, bullet);
        }
    } else {
        //Get the level text
        const levelText: string = getLevelText(listLevel, false);
        text += SLASH + '\'' + hex2(getLevelTextLeng(levelText)) + levelText;
    }
    text += ';}';
    return text;
}

/**
 * Builds the bullet character of a level text that is neither replaced nor written directly.
 *
 * @param {NumberingLevel} listLevel - The level.
 * @param {string} bullet - The bullet character text.
 * @returns {string} The text.
 */
function buildBulletSymbol(listLevel: NumberingLevel, bullet: string): string {
    const symbol: number = bullet.length === 0 ? 0 : bullet.charCodeAt(0) & 0xFF;
    if (bullet.length > 0 && (listLevel.characterFormat.fontName === 'Symbol'
        || (!(symbol > 64 && symbol < 91) && !(symbol > 96 && symbol < 123)))) {
        if (bullet.charCodeAt(0) > 0x7F) {
            return SLASH + 'u' + bullet.charCodeAt(0) + '?';
        }
        return SLASH + 'u-' + (4096 - symbol) + ' ?';
    }
    if (bullet.length > 0) {
        //roman alphabet
        return bullet.charAt(0);
    }
    return '';
}

/**
 * Whether the prefix has references to other levels (`IsComplexList`).
 *
 * @param {string} prefix - The number prefix.
 * @returns {boolean} True for an empty prefix or a prefix with level placeholders.
 */
function isComplexList(prefix: string): boolean {
    if (prefix.length === 0) {
        return true;
    }
    for (let level: number = 0; level <= 8; level++) {
        if (prefix.indexOf(String.fromCharCode(level)) >= 0) {
            return true;
        }
    }
    return false;
}

/**
 * Builds the level numbers (`BuildLevelNumbers`).
 *
 * @param {NumberingLevel} listLevel - The level.
 * @returns {string} The text.
 */
function buildLevelNumbers(listLevel: NumberingLevel): string {
    let levelText: string = getLevelText(listLevel, true);
    let text: string = '{' + SLASH + 'levelnumbers';
    if (!isBullet(listLevel) && levelText !== '') {
        levelText = levelText.trim();
        //Split the level text for the placeholders of the level numbers
        const levelTextLeng: number = getLevelTextLeng(levelText);
        const prefix: string = numberPrefixOf(listLevel);
        if (prefix.length > 0 && !isComplexList(prefix)) {
            for (let i: number = prefix.length + 1; i <= levelTextLeng; i += 2) {
                text += SLASH + '\'' + hex2(i);
            }
        } else {
            for (let i: number = 1; i <= levelTextLeng; i += 2) {
                text += SLASH + '\'' + hex2(i);
            }
        }
    }
    text += ';}';
    return text;
}

/**
 * Builds the level formatting: `\levelnfcN\levelnfcnN` (`BuildLevelFormatting`).
 *
 * @param {NumberingLevel} listLevel - The level.
 * @returns {string} The text.
 */
function buildLevelFormatting(listLevel: NumberingLevel): string {
    let code: number;
    switch (numFmtOf(listLevel)) {
    case 'decimal':
        code = 0;
        break;
    case 'upperRoman':
        code = 1;
        break;
    case 'lowerRoman':
        code = 2;
        break;
    case 'upperLetter':
        code = 3;
        break;
    case 'lowerLetter':
        code = 4;
        break;
    case 'ordinal':
        code = 5;
        break;
    case 'cardinalText':
        code = 6;
        break;
    case 'ordinalText':
        code = 7;
        break;
    case 'decimalZero':
        code = 22;
        break;
    case 'bullet':
        code = 23;
        break;
    default:
        code = 255;
        break;
    }
    return SLASH + 'levelnfc' + code + SLASH + 'levelnfcn' + code;
}

// ---------------------------------------------------------------------------------------------------------------------
// List override table
// ---------------------------------------------------------------------------------------------------------------------

/**
 * Appends the override list styles (`AppendOverrideList`): fills `listOverrideTableText` from `listOverride` (list id to the name
 * of its override style) once the body is written. The table is written even without list styles (then empty).
 *
 * @param {_RtfWriter} w - The writer.
 * @returns {void}
 */
export function appendOverrideList(w: _RtfWriter): void {
    const part: NumberingPart | undefined = numberingPartOf(w);
    let text: string = '{' + SLASH + '*' + SLASH + 'listoverridetable';
    // The overrides are listed in the order the lists were first used.
    const ids: number[] = [];
    const used: number[] | undefined = listUseOrder.get(w);
    for (let u: number = 0; used !== undefined && u < used.length; u++) {
        if (has(w.listOverride, String(used[u])) && ids.indexOf(used[u]) < 0) {
            ids.push(used[u]);
        }
    }
    for (const key in w.listOverride) {
        if (has(w.listOverride, key) && ids.indexOf(parseInt(key, 10)) < 0) {
            ids.push(parseInt(key, 10));
        }
    }
    for (let i: number = 0; i < ids.length; i++) {
        const id: number = ids[i];
        if (!has(w.listsLongIds, String(id - 1))) {
            continue;
        }
        text += NEW_LINE + '{' + SLASH + 'listoverride';
        text += SLASH + 'listid' + w.listsLongIds[id - 1];
        const overrideName: string = w.listOverride[id];
        const overrideStyle: ListOverrideStyle | undefined = overrideName !== undefined && overrideName.length > 0 && part !== undefined
            ? part.findListOverrideByName(overrideName) : undefined;
        const instance: NumberingInstance | undefined = overrideStyle === undefined ? undefined : part.getNumbering(overrideStyle.numId);
        if (instance !== undefined) {
            text += SLASH + 'listoverridecount' + instance.levelOverrides.length;
            text += '{' + SLASH + 'lfolevel' + SLASH + 'listoverrideformat';
            text += NEW_LINE;
            text += buildOverrideLevels(w, instance);
            text += '}';
        } else {
            text += SLASH + 'listoverridecount0';
        }
        text += SLASH + 'ls' + id;
        text += '}';
    }
    text += '}';
    text += NEW_LINE;
    w.listOverrideTableText = text;
}

/**
 * Builds the levels of the overrides of a numbering instance.
 *
 * @param {_RtfWriter} w - The writer.
 * @param {NumberingInstance} instance - The numbering instance.
 * @returns {string} The text.
 */
function buildOverrideLevels(w: _RtfWriter, instance: NumberingInstance): string {
    let text: string = '';
    for (let i: number = 0; i < instance.levelOverrides.length; i++) {
        const override: NumberingLevelOverride = instance.levelOverrides[i];
        if (override.level !== undefined) {
            text += buildListLevel(w, override.level, override.startOverride);
        } else {
            // A level override with only a start value has no level definition: the reference writes its default level.
            text += buildListLevel(w, new NumberingLevel({ ilvl: override.ilvl, start: 0, numFmt: 'decimal' }));
        }
    }
    return text;
}

// ---------------------------------------------------------------------------------------------------------------------
// List text of a paragraph
// ---------------------------------------------------------------------------------------------------------------------

/**
 * The numbering of a paragraph: the list it is in and its level.
 *
 * @private
 */
export interface _RtfParagraphNumbering {
    numId: number;
    level: number;
}

/**
 * Gets the list format of a paragraph (`GetListFormatValue`): the numbering the paragraph has itself, else the numbering of its
 * paragraph style. A numbering id of 0 means no list.
 *
 * @param {_RtfWriter} w - The writer.
 * @param {Paragraph} para - The paragraph.
 * @returns {_RtfParagraphNumbering | undefined} The numbering, or `undefined` when the paragraph is not in a list.
 */
export function getListFormatValue(w: _RtfWriter, para: Paragraph): _RtfParagraphNumbering | undefined {
    if (para.numId !== undefined) {
        return para.numId === 0 ? undefined : { numId: para.numId, level: para.listLevel !== undefined ? para.listLevel : 0 };
    }
    if (para.styleId === undefined) {
        return undefined;
    }
    const style: { listFormat: { listId: number | undefined; listLevelNumber: number } } | undefined =
        w.doc.styles.getParagraphStyle(para.styleId);
    if (style !== undefined && style.listFormat.listId !== undefined) {
        return { numId: style.listFormat.listId, level: style.listFormat.listLevelNumber };
    }
    return undefined;
}

/**
 * Builds the list text for a paragraph: `{\listtext ...}` with the number or bullet of the paragraph
 * (`BuildListText(para, para.GetListFormatValue())`).
 *
 * @param {_RtfWriter} w - The writer.
 * @param {Paragraph} para - The paragraph.
 * @returns {string} The text, or an empty string when the paragraph is not in a list.
 */
export function buildListText(w: _RtfWriter, para: Paragraph): string {
    const numbering: _RtfParagraphNumbering | undefined = getListFormatValue(w, para);
    const part: NumberingPart | undefined = numberingPartOf(w);
    if (numbering === undefined || part === undefined) {
        return '';
    }
    const listLevel: NumberingLevel | undefined = resolveLevelDefinition(part, numbering.numId, numbering.level);
    if (listLevel === undefined) {
        return '';
    }
    let text: string = '{' + SLASH + 'listtext';
    text += w.m.paragraphFormat.buildParagraphFormatFull(w, listLevel.paragraphFormat, undefined, true, true);
    text += w.m.section.buildCharacterFormat(w, para.breakCharacterFormat);
    text += w.m.section.buildCharacterFormat(w, listLevel.characterFormat);
    text += buildListLevelText(w, part, listLevel, numbering, para);
    text += SLASH + 'tab}';
    text += NEW_LINE;
    return helper.toAscii(text);
}

/**
 * Builds the text of the number or bullet of a list level for a paragraph (`BuildListText(listLevel, listFormat, paragraph)`).
 *
 * @param {_RtfWriter} w - The writer.
 * @param {NumberingPart} part - The numbering part.
 * @param {NumberingLevel} listLevel - The level.
 * @param {_RtfParagraphNumbering} numbering - The numbering of the paragraph.
 * @param {Paragraph} para - The paragraph.
 * @returns {string} The text.
 */
function buildListLevelText(w: _RtfWriter, part: NumberingPart, listLevel: NumberingLevel,
                            numbering: _RtfParagraphNumbering, para: Paragraph): string {
    const format: string = numFmtOf(listLevel);
    if (format === 'lowerLetter' || format === 'upperLetter') {
        return buildLstLetterSymbol(w, part, listLevel, numbering);
    }
    //The text of a bullet is "* ", the text of a number is the number and two spaces.
    const listText: string = isBullet(listLevel) ? '* ' : computeListStringWith(para, (p: Paragraph): ParagraphListRef | undefined => {
        const found: _RtfParagraphNumbering | undefined = getListFormatValue(w, p);
        return found === undefined ? undefined : { numId: found.numId, ilvl: found.level };
    }) + '  ';
    return format === 'decimal' ? SLASH + listText : ' ' + listText;
}

/**
 * Gets the list start value (`GetLstStartVal`): the number of the next paragraph of the list at the level.
 *
 * @param {_RtfWriter} w - The writer.
 * @param {string} listName - The name of the list style (`CustomStyleName`).
 * @param {number} levelNumber - The level of the paragraph.
 * @param {number} levelStart - The first number of that level of the list style.
 * @returns {number} The value.
 */
function getLstStartVal(w: _RtfWriter, listName: string, levelNumber: number, levelStart: number): number {
    if (!has(w.listStart, listName)) {
        const startVal: { [level: number]: number } = {};
        w.listStart[listName] = startVal;
        startVal[levelNumber] = levelStart + 1;
        return levelStart;
    }
    const lstStyle: { [level: number]: number } = w.listStart[listName];
    if (has(lstStyle, String(levelNumber))) {
        const startAt: number = lstStyle[levelNumber];
        lstStyle[levelNumber] = startAt + 1;
        return startAt;
    }
    lstStyle[levelNumber] = levelStart + 1;
    return levelStart + 1;
}

/**
 * Builds the list letter symbol (`BuildLstLetterSymbol`): the prefix, the letter (repeated for numbers above 26) and the suffix.
 *
 * @param {_RtfWriter} w - The writer.
 * @param {NumberingPart} part - The numbering part.
 * @param {NumberingLevel} listLevel - The level.
 * @param {_RtfParagraphNumbering} numbering - The numbering of the paragraph.
 * @returns {string} The text.
 */
function buildLstLetterSymbol(w: _RtfWriter, part: NumberingPart, listLevel: NumberingLevel,
                              numbering: _RtfParagraphNumbering): string {
    const index: number = numFmtOf(listLevel) === 'lowerLetter' ? 96 : 64;
    const instance: NumberingInstance | undefined = part.getNumbering(numbering.numId);
    const abstract: AbstractNumbering | undefined = instance === undefined ? undefined : part.getAbstractNumbering(instance.abstractNumId);
    let styleLevel: NumberingLevel = listLevel;
    if (abstract !== undefined) {
        for (let i: number = 0; i < abstract.levels.length; i++) {
            if (abstract.levels[i].ilvl === numbering.level) {
                styleLevel = abstract.levels[i];
            }
        }
    }
    const listName: string = abstract === undefined ? 'List' : getListStyleName(abstract);
    let text: string = numberPrefixOf(listLevel);
    let startAt: number = getLstStartVal(w, listName, numbering.level, startAtOf(styleLevel));
    let count: number = 1;
    while (startAt > 26) {
        startAt -= 26;
        count++;
    }
    const letter: string = String.fromCharCode(startAt + index);
    for (let i: number = 0; i < count; i++) {
        text += letter;
    }
    text += numberSuffixOf(listLevel);
    return text;
}

// ---------------------------------------------------------------------------------------------------------------------
// Form fields
// ---------------------------------------------------------------------------------------------------------------------

/**
 * Builds the text form field (`BuildTextFormField`).
 *
 * @param {TextFormField} textField - The text field.
 * @returns {string} The text.
 */
export function buildTextFormField(textField: TextFormField): string {
    let text: string = '{' + SLASH + 'formfield';
    text += '{' + SLASH + 'fftype0';
    switch (textField.type) {
    case TextFormFieldType.RegularText:
        text += SLASH + 'fftypetxt0';
        break;
    case TextFormFieldType.NumberText:
        text += SLASH + 'fftypetxt1';
        break;
    case TextFormFieldType.DateText:
        text += SLASH + 'fftypetxt2';
        break;
    case TextFormFieldType.CurrentDateText:
        text += SLASH + 'fftypetxt3';
        break;
    case TextFormFieldType.CurrentTimeText:
        text += SLASH + 'fftypetxt4';
        break;
    case TextFormFieldType.Calculation:
        text += SLASH + 'fftypetxt5';
        break;
    default:
        break;
    }
    if (textField.calculateOnExit) {
        text += SLASH + 'ffrecalc';
    }
    if (textField.maximumLength !== 0) {
        text += SLASH + 'ffmaxlen' + String(textField.maximumLength);
    }
    text += SLASH + 'ffhps20';
    if (textField.name !== undefined && textField.name.length > 0) {
        text += '{' + SLASH + 'ffname ';
        text += textField.name + '}';
    }
    if (textField.defaultText !== undefined && textField.defaultText.length > 0) {
        text += '{' + SLASH + 'ffdeftext ';
        text += textField.defaultText + '}';
    }
    if (textField.textFormat !== TextFormat.None) {
        text += '{' + SLASH + 'ffformat ';
        switch (textField.textFormat) {
        case TextFormat.Uppercase:
            text += 'Uppercase';
            break;
        case TextFormat.Lowercase:
            text += 'Lowercase';
            break;
        case TextFormat.Titlecase:
            text += 'Titlecase';
            break;
        case TextFormat.FirstCapital:
            text += 'FirstCapital';
            break;
        default:
            break;
        }
        text += '}';
    }
    text += '}}';
    return helper.toAscii(text);
}

/**
 * Builds the check box (`BuildCheckBox`).
 *
 * @param {CheckBoxFormField} checkBox - The check box.
 * @returns {string} The text.
 */
export function buildCheckBox(checkBox: CheckBoxFormField): string {
    let text: string = '{' + SLASH + 'formfield';
    text += '{' + SLASH + 'fftype1';
    // Need investigation
    text += SLASH + 'ffres25';
    text += checkBox.sizeType === CheckBoxSizeType.Auto ? SLASH + 'ffsize0' : SLASH + 'ffsize1';
    text += SLASH + 'fftypetxt0';
    if (checkBox.calculateOnExit) {
        text += SLASH + 'ffrecalc';
    }
    text += SLASH + 'ffhps' + String(checkBox.checkBoxSize * 2);
    if (checkBox.name !== undefined && checkBox.name.length > 0) {
        text += '{' + SLASH + 'ffname ';
        text += checkBox.name + '}';
    }
    text += checkBox.checked ? SLASH + 'ffdefres1' : SLASH + 'ffdefres0';
    text += '}}';
    return helper.toAscii(text);
}

/**
 * Builds the drop down field (`BuildDropDownField`).
 *
 * @param {DropDownFormField} dropDownField - The drop down field.
 * @returns {string} The text.
 */
export function buildDropDownField(dropDownField: DropDownFormField): string {
    let text: string = '{' + SLASH + 'formfield';
    text += '{' + SLASH + 'fftype2';
    // Need investigation.
    // Result item for list field. Values from 0 to n - 1, where n is the number of <ffl> entries.
    if (dropDownField.selectedIndex >= 0) {
        text += SLASH + 'ffres' + String(dropDownField.selectedIndex);
    }
    text += SLASH + 'fftypetxt0';
    if (dropDownField.calculateOnExit) {
        text += SLASH + 'ffrecalc';
    }
    text += SLASH + 'ffhaslistbox';
    text += SLASH + 'ffhps20';
    if (dropDownField.name !== undefined && dropDownField.name.length > 0) {
        text += '{' + SLASH + 'ffname ';
        text += dropDownField.name + '}';
    }
    text += SLASH + 'ffdefres0';
    for (let i: number = 0, count: number = dropDownField.dropDownItems.count; i < count; i++) {
        text += '{' + SLASH + 'ffl ';
        text += dropDownField.dropDownItems.itemAt(i).text;
        text += '}';
    }
    text += '}}';
    return helper.toAscii(text);
}

/**
 * Builds the start of a form field (`BuildFormField`): the field becomes the current field.
 *
 * @param {_RtfWriter} w - The writer.
 * @param {FormField} formField - The form field.
 * @returns {string} The text, `{\field{\*\fldinst`.
 */
export function buildFormField(w: _RtfWriter, formField: FormField): string {
    w.currentField.push(formField);
    return '{' + SLASH + 'field' + '{' + SLASH + '*' + SLASH + 'fldinst';
}

// ---------------------------------------------------------------------------------------------------------------------
// Comments
// ---------------------------------------------------------------------------------------------------------------------

/**
 * Builds the text of a comment range mark for a comment key (the core of `BuildCommentMark`): a start gets a new id that is kept for
 * the end of the comment.
 *
 * @param {_RtfWriter} w - The writer.
 * @param {boolean} isStart - True for the start of the range.
 * @param {string} key - The comment key.
 * @returns {string} The text.
 */
function commentMarkText(w: _RtfWriter, isStart: boolean, key: string): string {
    let text: string = '';
    if (isStart) {
        text += '{' + SLASH + '*' + SLASH + 'atrfstart ';
        const id: string = String(helper.getNextId(w));
        text += id;
        // Add the comment ID to the comment ids if it is not already present
        if (!has(w.commentIds, key)) {
            w.commentIds[key] = id;
        }
    } else {
        text += '{' + SLASH + '*' + SLASH + 'atrfend ';
        // Use the id that the start of the comment got
        if (has(w.commentIds, key)) {
            text += w.commentIds[key];
        }
    }
    return text + '}';
}

/**
 * Builds the comment mark (`BuildCommentMark`).
 *
 * @param {_RtfWriter} w - The writer.
 * @param {CommentRangeStart | CommentRangeEnd} cMark - The comment range start or end.
 * @returns {string} The text, or an empty string for a mark without a comment.
 */
export function buildCommentMark(w: _RtfWriter, cMark: CommentRangeStart | CommentRangeEnd): string {
    if (cMark.commentId !== -1 && cMark.comment !== undefined) {
        return commentMarkText(w, cMark.commentMarkType === CommentMarkType.CommentStart, String(cMark.commentId));
    }
    return '';
}

/**
 * Builds the date of a comment as the packed value `\atndate` takes.
 *
 * @param {Date} commentDate - The date.
 * @returns {number} The packed minutes, hours, day, month and year.
 */
function packCommentDate(commentDate: Date): number {
    return commentDate.getUTCMinutes() | (commentDate.getUTCHours() << 6) | (commentDate.getUTCDate() << 11)
        | ((commentDate.getUTCMonth() + 1) << 16) | ((commentDate.getUTCFullYear() - 1900) << 20);
}

/**
 * Builds the comment (`BuildComment`).
 *
 * @param {_RtfWriter} w - The writer.
 * @param {Comment} comment - The comment.
 * @returns {string} The text.
 */
export function buildComment(w: _RtfWriter, comment: Comment): string {
    const key: string = String(comment.commentId);
    let commentId: string | undefined;
    if (has(w.commentIds, key)) {
        commentId = w.commentIds[key];
    }
    const commentedItems: ReadonlyArray<ParagraphItem> = comment.commentedItems;
    if (commentId === undefined && commentedItems.length !== 0) {
        commentId = String(helper.getNextId(w));
    }
    let text: string = '';
    if (comment.appendItems) {
        text += buildComItems(w, commentedItems, commentId);
    }
    text += '{';
    if (comment.format.userInitials !== undefined && comment.format.userInitials.length > 0) {
        text += w.m.section.buildCharacterFormat(w, comment.characterFormat);
        text += '{' + SLASH + '*' + SLASH + 'atnid ';
        text += comment.format.userInitials;
        text += '}';
    }
    if (comment.format.user !== undefined && comment.format.user.length > 0) {
        text += '{' + SLASH + '*' + SLASH + 'atnauthor ';
        text += comment.format.user;
        text += '}';
    }
    const commentDate: Date | undefined = comment.format.dateTime;
    if (commentDate !== undefined && commentDate.getUTCFullYear() >= 1900 && commentDate.getUTCFullYear() <= 2411) {
        text += '{' + SLASH + '*' + SLASH + 'atndate ' + String(packCommentDate(commentDate)) + '}';
    }
    text += SLASH + 'chatn ';
    text += '{' + SLASH + '*' + SLASH + 'annotation';
    //As per Microsoft Word behavior, if there is no paragraph items between comment range start and end, then skip to write
    //the atnref token. Then, only comment will be preserved properly for empty commented items.
    if (commentId !== undefined && !helper.hasEmptyCommentedItems(comment)) {
        text += '{' + SLASH + '*' + SLASH + 'atnref ';
        text += commentId;
        text += '}';
    }
    const body: Body = comment.textBody;
    text += w.buildBodyItems(body);
    text += '}}';
    return helper.toAscii(text);
}

/**
 * Builds the commented items (`BuildComItems`): the items between a start and an end mark.
 *
 * @param {_RtfWriter} w - The writer.
 * @param {ReadonlyArray<ParagraphItem>} items - The commented items.
 * @param {string | undefined} id - The comment id.
 * @returns {string} The text.
 */
function buildComItems(w: _RtfWriter, items: ReadonlyArray<ParagraphItem>, id: string | undefined): string {
    const key: string = id !== undefined ? id : '';
    let text: string = commentMarkText(w, true, key);
    for (let i: number = 0; i < items.length; i++) {
        text += w.m.paragraphItem.buildParagraphItem(w, items[i]);
    }
    text += commentMarkText(w, false, key);
    return text;
}
