import { DocxError } from '../../core/errors/docx-error';
import { WordDocument, FeaturePartState } from '../document/document';
import { FeaturePackagePart } from '../document/feature-package-part';
import { partName, PartName } from '../../core/opc/part-name';
import { PackagePart } from '../../core/opc/package';
import { featureId, registerFeature, registerFeaturePartHandler } from '../../core/registry/index';
import { FeaturePartLoadContext } from '../../core/registry/part-handlers';
import { parseXml, OpenXmlElement } from '../../core/xml/index';
import { DEFAULT_OFFICE_THEME_XML } from './default-theme';
import { FeatureId } from '../../core/registry/feature-registry';
import { OpenXmlAttribute, OpenXmlChild } from '../../core/xml/model';
const THEME: FeatureId = featureId('theme');
const utf8: TextEncoder = new TextEncoder();
/**
 *  DrawingML Main namespace (ECMA-376-1 §14.2.7).
 *
 * @private
 */
export const DML_MAIN_NAMESPACE: string = 'http://schemas.openxmlformats.org/drawingml/2006/main';
/**
 *  Transitional theme relationship (ECMA-376-4 §12.2.7).
 *
 * @private
 */
export const THEME_RELATIONSHIP_TYPE: string = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/theme';
/**
 *  Strict theme relationship (ECMA-376-1 §14.2.7).
 *
 * @private
 */
export const STRICT_THEME_RELATIONSHIP_TYPE: string = 'http://purl.oclc.org/ooxml/officeDocument/relationships/theme';
/**
 *  ECMA-376-1 §14.2.7 Theme part content type.
 *
 * @private
 */
export const THEME_CONTENT_TYPE: string = 'application/vnd.openxmlformats-officedocument.theme+xml';
/**
 * @private
 */
export const THEME_PART_NAME: PartName = partName('/word/theme/theme1.xml');
/**
 * @private
 */
const utf8Decoder: TextDecoder = new TextDecoder('utf-8');
/**
 * @private
 */
interface ThemeFontCollection {
    readonly latin: string | undefined;
    readonly ea: string | undefined;
    readonly cs: string | undefined;
    readonly panose: ThemeFontPanose;
    readonly scripts: ReadonlyArray<ThemeScriptTypeface>;
}
/**
 * One `a:font` override of a theme font collection: the ISO 15924 `@script` code exactly as read and its `@typeface`.
 *
 * @private
 */
export interface ThemeScriptTypeface {
    readonly script: string;
    readonly typeface: string;
}
/**
 * PANOSE font classification (`a:latin`, `a:ea`, `a:cs` `@panose`) of a theme font collection.
 *
 * Values are kept as the hexadecimal strings read from the file (leading zeros preserved, never parsed as numbers).
 * A slot is `undefined` when its element or attribute is absent; an explicit empty attribute is the empty string.
 * PANOSE is font classification metadata, not a font-family name.
 *
 * @private
 */
export interface ThemeFontPanose {
    readonly latin?: string;
    readonly eastAsia?: string;
    readonly complexScript?: string;
}
/**
 * @private
 */
interface ThemeFontScheme {
    readonly major: ThemeFontCollection;
    readonly minor: ThemeFontCollection;
}
/**
 * @private
 */
interface ThemeMetadata {
    readonly name: string | undefined;
    readonly colorSchemeName: string | undefined;
    readonly fontSchemeName: string | undefined;
    readonly formatSchemeName: string | undefined;
    readonly fontScheme: ThemeFontScheme | undefined;
    readonly schemeColors: { readonly [slot: string]: string };
    readonly formatStyles: ThemeFormatStyles;
}
/**
 * Style lists of `a:fmtScheme` (fill, line, effect and background fill), as raw elements in source order.
 *
 * @private
 */
export interface ThemeFormatStyles {
    readonly fill: ReadonlyArray<OpenXmlElement>;
    readonly line: ReadonlyArray<OpenXmlElement>;
    readonly effect: ReadonlyArray<OpenXmlElement>;
    readonly bgFill: ReadonlyArray<OpenXmlElement>;
}
/**
 * Kind of a theme format style list.
 *
 * @private
 */
export type ThemeFormatStyleKind = 'fill' | 'line' | 'effect' | 'bgFill';
/**
 * Color scheme slot of `a:clrScheme` (the keys .NET `Themes.SchemeColor` stores).
 *
 * @private
 */
export type ThemeColorSlot = 'dk1' | 'lt1' | 'dk2' | 'lt2' | 'accent1' | 'accent2' | 'accent3' | 'accent4' | 'accent5' | 'accent6' | 'hlink' | 'folHlink' | 'phClr';
const THEME_COLOR_SLOTS: ReadonlyArray<string> = ['dk1', 'lt1', 'dk2', 'lt2', 'accent1', 'accent2', 'accent3', 'accent4', 'accent5', 'accent6', 'hlink', 'folHlink', 'phClr'];
/** Theme font slot (`ST_Theme`, ECMA-376-1 §17.18.96).
 *
 * @private
 */
export type ThemeFontSlot = 'majorEastAsia' | 'majorBidi' | 'majorAscii' | 'majorHAnsi' | 'minorEastAsia' | 'minorBidi' | 'minorAscii' | 'minorHAnsi';
/**
 * @private
 */
const THEME_FONT_SLOTS: ReadonlyArray<ThemeFontSlot> = [
    'majorEastAsia',
    'majorBidi',
    'majorAscii',
    'majorHAnsi',
    'minorEastAsia',
    'minorBidi',
    'minorAscii',
    'minorHAnsi'
];
/**
 * Parse `ST_Theme` attribute value.
 *
 * @param {string | undefined} raw - The raw.
 * @returns {ThemeFontSlot | undefined} The result.
 * @private
 */
export function parseThemeFontSlot(raw: string | undefined): ThemeFontSlot | undefined {
    if (raw === undefined) {
        return undefined;
    }
    // TS 3.3 / ES5 parity: avoid Array.prototype.includes.
    return THEME_FONT_SLOTS.indexOf(raw as ThemeFontSlot) !== -1 ? (raw as ThemeFontSlot) : undefined;
}
const EMPTY_FONT_COLLECTION: ThemeFontCollection = {
    latin: undefined, ea: undefined, cs: undefined, scripts: [],
    panose: { latin: undefined, eastAsia: undefined, complexScript: undefined }
};
/** Scripts whose theme fallback is the East Asian (`a:ea`) typeface; every other script falls back to `a:cs`. */
const EAST_ASIAN_SCRIPTS: ReadonlyArray<string> = ['jpan', 'hang', 'hans', 'hant', 'hani', 'kore'];
function parseFontCollection(element: OpenXmlElement): ThemeFontCollection {
    let latin: string | undefined;
    let ea: string | undefined;
    let cs: string | undefined;
    let latinPanose: string | undefined;
    let eaPanose: string | undefined;
    let csPanose: string | undefined;
    const scripts: ThemeScriptTypeface[] = [];
    for (const child of childElements(element)) {
        if (isDml(child, 'latin')) {
            latin = dmlAttribute(child, 'typeface');
            latinPanose = dmlAttribute(child, 'panose');
            continue;
        }
        if (isDml(child, 'ea')) {
            ea = dmlAttribute(child, 'typeface');
            eaPanose = dmlAttribute(child, 'panose');
            continue;
        }
        if (isDml(child, 'cs')) {
            cs = dmlAttribute(child, 'typeface');
            csPanose = dmlAttribute(child, 'panose');
            continue;
        }
        if (isDml(child, 'font')) {
            const script: string | undefined = dmlAttribute(child, 'script');
            if (script !== undefined) {
                const typeface: string | undefined = dmlAttribute(child, 'typeface');
                scripts.push({ script, typeface: typeface === undefined ? '' : typeface });
            }
        }
    }
    return { latin, ea, cs, panose: { latin: latinPanose, eastAsia: eaPanose, complexScript: csPanose }, scripts };
}
function parseThemeFontScheme(root: OpenXmlElement): ThemeFontScheme | undefined {
    for (const child of childElements(root)) {
        if (!isDml(child, 'themeElements')) {
            continue;
        }
        let major: ThemeFontCollection | undefined;
        let minor: ThemeFontCollection | undefined;
        for (const scheme of childElements(child)) {
            if (isDml(scheme, 'fontScheme')) {
                for (const fontCollection of childElements(scheme)) {
                    if (isDml(fontCollection, 'majorFont')) {
                        major = parseFontCollection(fontCollection);
                    }
                    else if (isDml(fontCollection, 'minorFont')) {
                        minor = parseFontCollection(fontCollection);
                    }
                }
                break;
            }
        }
        if (major === undefined && minor === undefined) {
            return undefined;
        }
        return {
            major: major != null ? major : EMPTY_FONT_COLLECTION,
            minor: minor != null ? minor : EMPTY_FONT_COLLECTION
        };
    }
    return undefined;
}
function scriptMap(collection: ThemeFontCollection): ReadonlyMap<string, string> {
    const map: Map<string, string> = new Map<string, string>();
    for (const entry of collection.scripts) {
        map.set(entry.script, entry.typeface); // a later duplicate overrides an earlier one (last value wins)
    }
    return map;
}
function scriptTypeface(collection: ThemeFontCollection, script: string): string | undefined {
    const map: ReadonlyMap<string, string> = scriptMap(collection);
    if (map.has(script)) {
        return map.get(script);
    }
    const wanted: string = script.toLowerCase();
    let found: string | undefined;
    map.forEach((typeface: string, key: string) => {
        if (found === undefined && key.toLowerCase() === wanted) {
            found = typeface;
        }
    });
    return found;
}
/**
 * Maps a w:themeFontLang language tag to the ISO 15924 script key used by a:font/@script.
 *
 * @param {string} lang - The language tag.
 * @returns {string | undefined} The script key.
 */
function scriptForLanguage(lang: string | undefined): string | undefined {
    if (lang === undefined || lang.length === 0) {
        return undefined;
    }
    const tag: string = lang.toLowerCase();
    const map: Array<[RegExp, string]> = [[/^(ar|fa|ur)/, 'Arab'], [/^he/, 'Hebr'], [/^th/, 'Thai'], [/^ja/, 'Jpan'], [/^ko/, 'Hang'],
        [/^zh-(tw|hk|mo)|^zh-hant/, 'Hant'], [/^zh/, 'Hans'], [/^hi/, 'Deva']];
    const hit: [RegExp, string] | undefined = map.find((entry: [RegExp, string]) => entry[0].test(tag));
    return hit === undefined ? undefined : hit[1];
}
function nonEmpty(value: string | undefined): string | undefined {
    return value === undefined || value.length === 0 ? undefined : value;
}
function typefaceForSlot(scheme: ThemeFontScheme, slot: ThemeFontSlot): string | undefined {
    switch (slot) {
    case 'majorAscii':
    case 'majorHAnsi':
        return scheme.major.latin;
    case 'minorAscii':
    case 'minorHAnsi':
        return scheme.minor.latin;
    case 'majorEastAsia':
        return scheme.major.ea;
    case 'minorEastAsia':
        return scheme.minor.ea;
    case 'majorBidi':
        return scheme.major.cs;
    case 'minorBidi':
        return scheme.minor.cs;
    }
}
function isDml(element: OpenXmlElement, localName: string): boolean {
    return element.localName === localName && element.namespaceUri === DML_MAIN_NAMESPACE;
}
function dmlAttribute(element: OpenXmlElement, localName: string): string | undefined {
    const found: OpenXmlAttribute = element.attributes.find((attribute: OpenXmlAttribute) => attribute.localName === localName &&
        (attribute.namespaceUri === DML_MAIN_NAMESPACE || attribute.namespaceUri === ''));
    return found == null ? undefined : found.value;
}
function childElements(element: OpenXmlElement): ReadonlyArray<OpenXmlElement> {
    return element.children.filter((child: OpenXmlChild): child is OpenXmlElement => child.kind === 'element');
}
// Port of DocxFormatParser.ParseSchemeColor: the first definition of each slot wins; `srgbClr/@val` and
// `sysClr/@lastClr` are the color sources.
function parseSchemeColors(scheme: OpenXmlElement): { [slot: string]: string } {
    const colors: { [slot: string]: string } = {};
    for (const slot of childElements(scheme)) {
        if (THEME_COLOR_SLOTS.indexOf(slot.localName) < 0 || colors[slot.localName] !== undefined) {
            continue;
        }
        for (const model of childElements(slot)) {
            let hex: string | undefined;
            if (isDml(model, 'srgbClr')) {
                hex = dmlAttribute(model, 'val');
            } else if (isDml(model, 'sysClr')) {
                hex = dmlAttribute(model, 'lastClr');
            }
            if (hex !== undefined && /^[0-9a-fA-F]{6}$/.test(hex)) {
                colors[slot.localName] = hex.toUpperCase();
            }
            break;
        }
    }
    return colors;
}
function parseThemeMetadata(root: OpenXmlElement): ThemeMetadata | undefined {
    if (!isDml(root, 'theme')) {
        return undefined;
    }
    let colorSchemeName: string | undefined;
    let fontSchemeName: string | undefined;
    let formatSchemeName: string | undefined;
    let schemeColors: { [slot: string]: string } = {};
    let formatStyles: ThemeFormatStyles = { fill: [], line: [], effect: [], bgFill: [] };
    for (const child of childElements(root)) {
        if (!isDml(child, 'themeElements')) {
            continue;
        }
        for (const scheme of childElements(child)) {
            if (isDml(scheme, 'clrScheme')) {
                colorSchemeName = dmlAttribute(scheme, 'name');
                schemeColors = parseSchemeColors(scheme);
            }
            else if (isDml(scheme, 'fontScheme')) {
                fontSchemeName = dmlAttribute(scheme, 'name');
            }
            else if (isDml(scheme, 'fmtScheme')) {
                formatSchemeName = dmlAttribute(scheme, 'name');
                formatStyles = parseFormatStyles(scheme);
            }
        }
        break;
    }
    return {
        name: dmlAttribute(root, 'name'),
        colorSchemeName,
        fontSchemeName,
        formatSchemeName,
        fontScheme: parseThemeFontScheme(root),
        schemeColors,
        formatStyles
    };
}
function parseFormatStyles(scheme: OpenXmlElement): ThemeFormatStyles {
    const lists: { [name: string]: OpenXmlElement[] } = { fill: [], line: [], effect: [], bgFill: [] };
    const names: { [localName: string]: string } = { fillStyleLst: 'fill', lnStyleLst: 'line', effectStyleLst: 'effect', bgFillStyleLst: 'bgFill' };
    for (const list of childElements(scheme)) {
        if (Object.prototype.hasOwnProperty.call(names, list.localName)) {
            lists[names[list.localName]] = childElements(list).slice();
        }
    }
    return { fill: lists.fill, line: lists.line, effect: lists.effect, bgFill: lists.bgFill };
}
function parseThemeMetadataFromBytes(bytes: Uint8Array): ThemeMetadata | undefined {
    const root: OpenXmlElement = parseXml(utf8Decoder.decode(bytes));
    return parseThemeMetadata(root);
}
/**
 * In-memory Theme part (`word/theme/theme1.xml`).
 *
 * When no Theme package part exists on load or {@link WordDocument.create}, the library
 * materializes a Word-proven default Office Theme (`dirty = true`) so save emits
 * `/word/theme/theme1.xml`. Existing package bytes are preserved when `dirty` is
 * false. Full typed theme editors remain out of scope (ADR D13).
 *
 * @private
 */
export class ThemePart implements FeaturePackagePart {
    private readonly bytes: Uint8Array | undefined;
    private readonly metadata: ThemeMetadata | undefined;
    private readonly dirty: boolean;
    /**
     * @param {Uint8Array | undefined} bytes - The bytes.
     * @param {ThemeMetadata | undefined} metadata - The metadata.
     * @param {boolean} dirty - The dirty.
     * @private
     */
    constructor(bytes: Uint8Array | undefined, metadata: ThemeMetadata | undefined, dirty: boolean) {
        this.bytes = bytes;
        this.metadata = metadata;
        this.dirty = dirty;
    }
    /**
     * `a:theme/@name`, or `undefined` when metadata could not be parsed.
     *
     * @returns {string | undefined} The result.
     * @public
     */
    name(): string | undefined {
        return this.metadata == null ? undefined : this.metadata.name;
    }
    /**
     * `a:themeElements/a:clrScheme/@name`, or `undefined` when absent.
     *
     * @returns {string | undefined} The result.
     * @public
     */
    colorSchemeName(): string | undefined {
        return this.metadata == null ? undefined : this.metadata.colorSchemeName;
    }
    /**
     * `a:themeElements/a:fontScheme/@name`, or `undefined` when absent.
     *
     * @returns {string | undefined} The result.
     * @public
     */
    fontSchemeName(): string | undefined {
        return this.metadata == null ? undefined : this.metadata.fontSchemeName;
    }
    /**
     * `a:themeElements/a:fmtScheme/@name`, or `undefined` when absent.
     *
     * @returns {string | undefined} The result.
     * @public
     */
    formatSchemeName(): string | undefined {
        return this.metadata == null ? undefined : this.metadata.formatSchemeName;
    }
    /**
     * Gets the scheme color of the specified slot (`a:clrScheme`), as an uppercase `RRGGBB` string.
     * .NET: `Themes.SchemeColor[slot]`.
     *
     * Returns `undefined` when the part, color scheme, or slot is absent.
     *
     * @param {ThemeColorSlot} slot - The slot, for example `accent1`.
     * @returns {string | undefined} The result.
     * @public
     */
    colorFor(slot: ThemeColorSlot): string | undefined {
        if (this.metadata == null || THEME_COLOR_SLOTS.indexOf(slot) < 0) {
            return undefined;
        }
        return this.metadata.schemeColors[slot as string];
    }
    /**
     * Gets an entry of the `a:fmtScheme` style lists by its 1-based reference index (`a:fillRef/@idx`,
     * `a:lnRef/@idx`, `a:effectRef/@idx`). Fill indices from 1001 address `a:bgFillStyleLst`.
     *
     * @param {ThemeFormatStyleKind} kind - The style list.
     * @param {number} idx - The reference index.
     * @returns {OpenXmlElement | undefined} The raw style element; `undefined` when the theme, list or index is missing.
     * @private
     */
    formatStyleFor(kind: ThemeFormatStyleKind, idx: number): OpenXmlElement | undefined {
        if (this.metadata == null || !Number.isFinite(idx)) {
            return undefined;
        }
        let list: ReadonlyArray<OpenXmlElement>;
        let index: number = idx;
        if (kind === 'fill' && idx >= 1001) {
            list = this.metadata.formatStyles.bgFill;
            index = idx - 1000;
        } else {
            // eslint-disable-next-line security/detect-object-injection -- index/key from a local, controlled structure
            list = this.metadata.formatStyles[kind];
        }
        return index >= 1 && index <= list.length ? list[index - 1] : undefined;
    }
    /**
     * Resolve a theme font slot to a typeface name from `a:fontScheme`.
     *
     * Returns `undefined` when the part, font scheme, or slot typeface is absent.
     *
     * @param {ThemeFontSlot} slot - The slot.
     * @param {string} script - Optional ISO 15924 script code; resolves script entry, then a:ea / a:cs, then a:latin.
     * @returns {string | undefined} The result.
     * @public
     */
    languageHints: { eastAsia?: string; bidi?: string } = {};
    typefaceFor(slot: ThemeFontSlot, script?: string): string | undefined {
        const scheme: ThemeFontScheme = this.metadata == null ? undefined : this.metadata.fontScheme;
        if (scheme === undefined) {
            return undefined;
        }
        if (script === undefined || script.length === 0) {
            const direct: string | undefined = typefaceForSlot(scheme, slot);
            if (nonEmpty(direct) !== undefined) {
                return direct;
            }
            // An empty a:ea / a:cs typeface falls back to the script entry of the w:themeFontLang language (as Word does)
            const hintScript: string | undefined = slot.endsWith('EastAsia') ? scriptForLanguage(this.languageHints.eastAsia)
                : slot.endsWith('Bidi') ? scriptForLanguage(this.languageHints.bidi) : undefined;
            if (hintScript !== undefined) {
                const collection: ThemeFontCollection = slot.indexOf('major') === 0 ? scheme.major : scheme.minor;
                const hinted: string | undefined = nonEmpty(scriptTypeface(collection, hintScript));
                if (hinted !== undefined) {
                    return hinted;
                }
            }
            return direct;
        }
        // Fallback order: script entry, then the matching a:ea / a:cs slot, then a:latin, then the plain slot lookup.
        const collection: ThemeFontCollection = slot.indexOf('major') === 0 ? scheme.major : scheme.minor;
        const forScript: string | undefined = nonEmpty(scriptTypeface(collection, script));
        if (forScript !== undefined) {
            return forScript;
        }
        const east: boolean = EAST_ASIAN_SCRIPTS.indexOf(script.toLowerCase()) >= 0;
        const slotTypeface: string | undefined = nonEmpty(east ? collection.ea : collection.cs);
        if (slotTypeface !== undefined) {
            return slotTypeface;
        }
        const latin: string | undefined = nonEmpty(collection.latin);
        return latin !== undefined ? latin : typefaceForSlot(scheme, slot);
    }
    /**
     * Script-specific typefaces of `a:majorFont` (`a:font/@script` → `@typeface`), separate from the minor font map.
     *
     * Keys are the script codes as read (for example `Jpan`, `Hang`, `Arab`); a duplicate script keeps its last value.
     * Source order, including duplicates, is available through {@link ThemePart.majorScriptEntries}. These entries never
     * replace the `a:latin`, `a:ea` or `a:cs` typefaces.
     *
     * @example
     * ```ts
     * const japaneseHeadingFont = themePart.majorScriptTypefaces.get('Jpan');
     * ```
     * @private
     */
    get majorScriptTypefaces(): ReadonlyMap<string, string> {
        return scriptMap(this.fontCollection('major'));
    }
    /**
     * Script-specific typefaces of `a:minorFont`; see {@link ThemePart.majorScriptTypefaces}.
     *
     * @public
     */
    get minorScriptTypefaces(): ReadonlyMap<string, string> {
        return scriptMap(this.fontCollection('minor'));
    }
    /**
     * Every `a:font` entry of `a:majorFont` in source order (duplicates included).
     *
     * @private
     */
    get majorScriptEntries(): ReadonlyArray<ThemeScriptTypeface> {
        return this.fontCollection('major').scripts.map((e: ThemeScriptTypeface) => ({ script: e.script, typeface: e.typeface }));
    }
    /**
     * Every `a:font` entry of `a:minorFont` in source order (duplicates included).
     *
     * @public
     */
    get minorScriptEntries(): ReadonlyArray<ThemeScriptTypeface> {
        return this.fontCollection('minor').scripts.map((e: ThemeScriptTypeface) => ({ script: e.script, typeface: e.typeface }));
    }
    /**
     * Typeface for a script of the major font scheme (case-insensitive script code), or `undefined` when absent.
     *
     * @param {string} script - The ISO 15924 script code, such as `Jpan`.
     * @returns {string | undefined} The typeface.
     * @private
     */
    getMajorScriptTypeface(script: string): string | undefined {
        return scriptTypeface(this.fontCollection('major'), script);
    }
    /**
     * Typeface for a script of the minor font scheme (case-insensitive script code), or `undefined` when absent.
     *
     * @param {string} script - The ISO 15924 script code, such as `Arab`.
     * @returns {string | undefined} The typeface.
     * @public
     */
    getMinorScriptTypeface(script: string): string | undefined {
        return scriptTypeface(this.fontCollection('minor'), script);
    }
    /**
     * PANOSE strings of the major `a:latin`, `a:ea` and `a:cs` entries, exactly as read (leading zeros kept). A slot is
     * `undefined` when absent and `''` when the attribute is explicitly empty; values are never copied between slots.
     *
     * @private
     */
    get majorFontPanose(): ThemeFontPanose {
        return { ...this.fontCollection('major').panose };
    }
    /**
     * PANOSE strings of the minor `a:latin`, `a:ea` and `a:cs` entries; see {@link ThemePart.majorFontPanose}.
     *
     * @public
     */
    get minorFontPanose(): ThemeFontPanose {
        return { ...this.fontCollection('minor').panose };
    }
    private fontCollection(kind: 'major' | 'minor'): ThemeFontCollection {
        const scheme: ThemeFontScheme = this.metadata == null ? undefined : this.metadata.fontScheme;
        return scheme === undefined ? EMPTY_FONT_COLLECTION : (kind === 'major' ? scheme.major : scheme.minor);
    }
    /**
     * @returns {boolean} The result.
     * @private
     */
    isDirty(): boolean {
        return this.dirty;
    }
    /**
     * @returns {Uint8Array} The result.
     * @private
     */
    serialize(): Uint8Array {
        if (this.bytes !== undefined) {
            return this.bytes;
        }
        return new Uint8Array(0);
    }
}
/**
 * Build the Word-proven default Office Theme part used when no Theme package
 * part exists (create path and load without theme). Evidence:
 * `input-documents/Sample_With_All_word_Element.docx` → `word/theme/theme1.xml`
 * (ECMA-376-1 §14.2.7). Marked dirty so save emits the part.
 *
 * @returns {ThemePart} The result.
 * @private
 */
export function createDefaultThemePart(): ThemePart {
    const bytes: Uint8Array = utf8.encode(DEFAULT_OFFICE_THEME_XML);
    const metadata: ThemeMetadata = parseThemeMetadataFromBytes(bytes);
    return new ThemePart(bytes, metadata, true);
}
function loadThemePart(part: PackagePart | undefined): ThemePart {
    if (part === undefined) {
        return createDefaultThemePart();
    }
    const metadata: ThemeMetadata = parseThemeMetadataFromBytes(part.data);
    return new ThemePart(part.data, metadata, false);
}
let themeRegistered: boolean = false;
/**
 * Test hook
 *
 * @returns {void} Nothing is returned.
 * @private
 */
export function resetThemeFeatureForTests(): void {
    themeRegistered = false;
}
/**
 * Register the theme package-part handler. Idempotent.
 *
 * @returns {void} Nothing is returned.
 * @private
 */
export function registerThemeFeature(): void {
    if (themeRegistered) {
        return;
    }
    themeRegistered = true;
    registerFeature({ id: THEME });
    registerFeaturePartHandler({
        featureId: THEME,
        relationshipTypes: [THEME_RELATIONSHIP_TYPE, STRICT_THEME_RELATIONSHIP_TYPE],
        defaultRelativeTarget: 'theme/theme1.xml',
        partName: THEME_PART_NAME,
        contentType: THEME_CONTENT_TYPE,
        loadPart(part: PackagePart | undefined, ctx: FeaturePartLoadContext): ThemePart {
            void ctx;
            return loadThemePart(part);
        }
    });
}
/**
 * Theme catalog for a document. Requires {@link registerStylesFeature} or
 * {@link registerThemeFeature}.
 *
 * @param {WordDocument} document - The document.
 * @returns {ThemePart} The result.
 * @throws DocxError `UNKNOWN_FEATURE` when the theme handler was not registered before load.
 * @private
 */
export function themeFor(document: WordDocument): ThemePart {
    registerThemeFeature();
    const part: FeaturePartState = document.featurePart(THEME);
    if (part === undefined || !(part instanceof ThemePart)) {
        throw new DocxError('feature/not-registered', 'Theme part was not loaded; call registerStylesFeature() before WordDocument.open');
    }
    return part;
}
