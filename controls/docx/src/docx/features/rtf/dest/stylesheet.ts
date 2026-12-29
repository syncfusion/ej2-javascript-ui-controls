/* eslint-disable security/detect-object-injection -- lookups by style token into objects created without inherited keys or guarded by hasOwnProperty */
import { WordDocument } from '../../document/document';
import { CharacterStyle, ParagraphStyle, Style } from '../../styles/style-base';
import { getBuiltinStyleTemplateByDisplayName } from '../../styles/builtin-catalog';
import { _RTF_BUILTIN_STYLE_NAMES, _rtfBuiltinKind } from './builtin-style-names';
import { _englishBuiltinName } from './localized-style-names';
import { wmlAttr, wmlElement } from '../../document/wml';
import { TableStyle } from '../../styles/table-style';
import { getBuiltinStyleTemplate } from '../../styles/builtin-catalog';
import { _copyTextFormat } from '../writers/char-format-writer';
import { _RtfTextFormat } from '../state/text-format';
import { _RtfParagraphState, _RtfTabStop } from '../state/paragraph-state';
import { _writeParagraphFormat, _writeTabs } from '../writers/paragraph-format-writer';

/**
 * Style sheet (`\stylesheet`). Behavior follows the reference implementation; see `docs/rtf/docio-analysis.md` section 3.4.
 * An entry is a group such as `{\s3 ... Heading 1;}`: the style kind and id come from `\sN` or `\csN`,
 * the name is the text up to `;`. Formatting words inside an entry are applied by the formatting slices.
 * `\sbasedon`, `\snext`, `\slink` and the style behavior words are kept per entry and resolved once the whole sheet is read.
 *
 * @private
 */
interface _StyleMeta {
    basedOn?: string; next?: string; link?: string;
    autoRedefine?: boolean; hidden?: boolean; semiHidden?: boolean; unhideWhenUsed?: boolean; qFormat?: boolean; locked?: boolean;
    uiPriority?: number; personal?: boolean; compose?: boolean; reply?: boolean; rsid?: number;
}

/**
 * @private
 */
export class _RtfStyleSheet {
    private pendingTable: boolean = false;
    private pendingSection: boolean = false;
    private meta: _StyleMeta = {};
    private number: string | undefined;
    private readonly entries: Array<{ style: Style; meta: _StyleMeta; number: string | undefined }> = [];
    private readonly byNumber: { [n: string]: Style } = Object.create(null);

    private readonly paragraphById: { [id: string]: ParagraphStyle } = Object.create(null);
    private readonly characterById: { [id: string]: CharacterStyle } = Object.create(null);
    private pendingParagraph: boolean = false;
    private pendingCharacter: boolean = false;
    /** The id of the current entry. Like the reference it is not cleared between entries. */
    private currentId: string | null = null;
    private name: string = '';
    private anonymous: number = 0;
    private total: number = 0;
    /** For each paragraph style, the positions of the tab stops its entry defined. */
    private readonly tabsById: { [styleId: string]: number[] } = Object.create(null);
    /** True when the last bind created a new style. */
    private lastCreated: boolean = false;
    /** Paragraph styles that carry a list (`\\lsN`, `\\ilvlN`): resolved when the list table is complete. */
    readonly numbered: Array<{ style: ParagraphStyle; key: string; level: number }> = [];
    /** For each style, the color, bold and italic values written into it. Runs skip values the style already has. */
    private readonly explicitById: { [styleId: string]: { [key: string]: string } } = Object.create(null);

    /**
     * Gets how many styles the sheet produced.
     *
     * @returns {number} The count.
     */
    get count(): number {
        return this.total;
    }

    /**
     * Starts a paragraph style entry (`\sN` inside the style sheet).
     *
     * @param {string} id - The token, for example `s3`.
     * @returns {void}
     */
    startParagraph(id: string): void {
        this.beginEntry(id);
        this.currentId = id;
        this.pendingParagraph = true;
        this.name = '';
    }

    /**
     * Starts a character style entry (`\csN` inside the style sheet).
     *
     * @param {string} id - The token, for example `cs10`.
     * @returns {void}
     */
    startCharacter(id: string): void {
        this.beginEntry(id);
        this.currentId = id;
        this.pendingCharacter = true;
        this.name = '';
    }

    /**
     * Starts a table style entry (`\\tsN` inside the style sheet).
     *
     * @param {string} id - The token, for example `ts11`.
     * @returns {void}
     */
    startTable(id: string): void {
        this.beginEntry(id);
        this.currentId = id;
        this.pendingTable = true;
        this.name = '';
    }

    /**
     * Starts a section style entry (`\\dsN`). DOCX has no section style, so the entry is read and dropped.
     *
     * @param {string} id - The token, for example `ds2`.
     * @returns {void}
     */
    startSection(id: string): void {
        this.beginEntry(id);
        this.currentId = id;
        this.pendingSection = true;
        this.name = '';
    }

    private beginEntry(id: string): void {
        this.meta = {};
        this.number = id.replace(/[^0-9]/g, '');
    }

    /**
     * Reads a style behavior or relation word of the entry being read.
     *
     * @param {string} key - The control word without its number.
     * @param {string | null} text - The number of the word, when it has one.
     * @returns {boolean} True when the word is a style word.
     */
    readMeta(key: string, text: string | null): boolean {
        const parsed: number = text === null ? NaN : Number(text);
        const value: number | undefined = isFinite(parsed) && parsed >= 0 && parsed < 2147483647 ? parsed : undefined;
        const flag: boolean = value === undefined || value !== 0;
        switch (key) {
        case 'sbasedon': this.meta.basedOn = value === undefined ? undefined : String(value); return true;
        case 'snext': this.meta.next = value === undefined ? undefined : String(value); return true;
        case 'slink': this.meta.link = value === undefined ? undefined : String(value); return true;
        case 'sautoupd': this.meta.autoRedefine = flag; return true;
        case 'shidden': this.meta.hidden = flag; return true;
        case 'ssemihidden': this.meta.semiHidden = flag; return true;
        case 'sunhideused': this.meta.unhideWhenUsed = flag; return true;
        case 'sqformat': this.meta.qFormat = flag; return true;
        case 'slocked': this.meta.locked = flag; return true;
        case 'spriority': this.meta.uiPriority = value; return true;
        case 'spersonal': this.meta.personal = flag; return true;
        case 'scompose': this.meta.compose = flag; return true;
        case 'sreply': this.meta.reply = flag; return true;
        case 'styrsid': this.meta.rsid = value; return true;
        // A character style in DOCX always adds to the formatting underneath it, so \additive needs no output.
        case 'additive': return true;
        default: return false;
        }
    }

    /**
     * Resolves the `\sbasedon`, `\snext` and `\slink` numbers of all entries to style ids. Call once the sheet is complete.
     *
     * @returns {void}
     */
    resolveRelations(): void {
        for (const entry of this.entries) {
            const style: Style = entry.style;
            const m: _StyleMeta = entry.meta;
            const base: Style | undefined = m.basedOn === undefined || m.basedOn === '222' ? undefined : this.byNumber[m.basedOn];
            if (base !== undefined && base !== style && base.type === style.type) {
                style.setBasedOnIdInternal(base.styleId);
            }
            const next: Style | undefined = m.next === undefined ? undefined : this.byNumber[m.next];
            if (next !== undefined && next.type === style.type) {
                style.setMetaInternal({ nextId: next.styleId });
            }
            const link: Style | undefined = m.link === undefined ? undefined : this.byNumber[m.link];
            if (link !== undefined && link !== style && link.type !== style.type && link.type !== 'table' && style.type !== 'table') {
                style.setMetaInternal({ linkId: link.styleId });
                if (link.linkIdInternal === undefined) {
                    link.setMetaInternal({ linkId: style.styleId });
                }
            }
        }
    }

    /**
     * Adds text to the style name. The first chunk is trimmed, later chunks are kept as they are.
     *
     * @param {string} text - The text.
     * @returns {void}
     */
    appendName(text: string): void {
        this.name = this.name.length === 0 ? text.trim() : this.name + text;
    }

    /**
     * The positions of the tab stops a paragraph style defines in the RTF.
     *
     * @param {string | undefined} styleId - The DOM style id.
     * @returns {ReadonlyArray<number>} The positions, empty when none.
     */
    tabsFor(styleId: string | undefined): ReadonlyArray<number> {
        const found: number[] | undefined = styleId === undefined ? undefined : this.tabsById[styleId];
        return found === undefined ? [] : found;
    }

    /**
     * The values a style stores explicitly (TextColor, Bold, Italic), or undefined.
     *
     * @param {string | undefined} styleId - The DOM style id.
     * @returns {object | undefined} The recorded values.
     */
    explicitFor(styleId: string | undefined): { [key: string]: string } | undefined {
        return styleId === undefined ? undefined : this.explicitById[styleId];
    }

    /**
     * Finds the paragraph style registered for a `\sN` token.
     *
     * @param {string} id - The token.
     * @returns {ParagraphStyle | undefined} The style, or undefined.
     */
    paragraphStyle(id: string): ParagraphStyle | undefined {
        return this.paragraphById[id];
    }

    /**
     * Finds the character style registered for a `\csN` token.
     *
     * @param {string} id - The token.
     * @returns {CharacterStyle | undefined} The style, or undefined.
     */
    characterStyle(id: string): CharacterStyle | undefined {
        return this.characterById[id];
    }

    /**
     * Ends the current entry (the `;`): creates the style in the document, or reuses a style of the same name and kind.
     *
     * @param {WordDocument} doc - The document that receives the styles.
     * @param {_RtfTextFormat} format - The character state read for this entry; it is copied into the style.
     * @param {_RtfParagraphState} para - The paragraph state read for this entry; a paragraph style takes its format and tab stops.
     * @returns {void}
     */
    finishEntry(doc: WordDocument, format: _RtfTextFormat, para: _RtfParagraphState): void {
        let name: string = this.name;
        if (name.length === 0) {
            this.anonymous++;
            name = 'Style' + this.anonymous;
        }
        if (!this.pendingParagraph && !this.pendingCharacter && !this.pendingTable && !this.pendingSection && this.currentId === null) {
            // The first entry of a sheet has no \sN: it is the default paragraph style.
            this.currentId = '';
            this.pendingParagraph = true;
        }
        if (this.pendingParagraph) {
            const canonical: string | undefined = Object.prototype.hasOwnProperty.call(_RTF_BUILTIN_STYLE_NAMES, name.toLowerCase())
                ? _RTF_BUILTIN_STYLE_NAMES[name.toLowerCase()].trim() : undefined;
            const paragraphName: string = canonical !== undefined ? canonical : name;
            const style: ParagraphStyle = this.bindParagraph(doc, paragraphName);
            // A style of the same name is overwritten in place.
            const record: { [key: string]: string } = {};
            _copyTextFormat(style.characterFormat, format, { styleExplicit: undefined, record: record, defaultFontName: undefined });
            this.explicitById[style.styleId] = record;
            // Only the properties the entry sets are copied (no defaults), then its tab stops.
            _writeParagraphFormat(style.paragraphFormat, para.pf, para.lineSpacingRule);
            const stops: _RtfTabStop[] = para.styleTabs();
            _writeTabs(style.paragraphFormat, stops, []);
            if (para.listKey !== undefined) {
                this.numbered.push({ style: style, key: para.listKey, level: para.listLevel === undefined ? 0 : para.listLevel });
            }
            this.tabsById[style.styleId] = stops.map((stop: _RtfTabStop): number => stop.position);
            this.total++;
            if (this.currentId !== null && this.currentId.length > 0 && this.paragraphById[this.currentId] === undefined) {
                this.paragraphById[this.currentId] = style;
            }
            this.register(style, this.lastCreated);
        }
        if (this.pendingCharacter) {
            const style: CharacterStyle = this.bindCharacter(doc, name);
            if (this.lastCreated) {
                // An existing character style is left as it is, as in the reference.
                const record: { [key: string]: string } = {};
                _copyTextFormat(style.characterFormat, format, { styleExplicit: undefined, record: record, defaultFontName: undefined });
                this.explicitById[style.styleId] = record;
            }
            this.total++;
            if (this.currentId !== null && this.currentId.length > 0 && this.characterById[this.currentId] === undefined) {
                this.characterById[this.currentId] = style;
            }
            this.register(style, this.lastCreated);
        }
        if (this.pendingTable) {
            const style: TableStyle = this.bindTable(doc, name);
            this.total++;
            this.register(style, this.lastCreated);
        }
        if (this.pendingSection) {
            // The section style is read and counted; its formatting has no style home in DOCX.
            this.total++;
        }
        this.name = '';
        this.pendingParagraph = false;
        this.pendingCharacter = false;
        this.pendingTable = false;
        this.pendingSection = false;
    }

    private register(style: Style, created: boolean): void {
        const m: _StyleMeta = this.meta;
        if (this.number !== undefined && this.number.length > 0 && this.byNumber[this.number] === undefined) {
            this.byNumber[this.number] = style;
        }
        this.entries.push({ style: style, meta: m, number: this.number });
        if (!created) {
            return;
        }
        style.setMetaInternal({
            autoRedefine: m.autoRedefine, hidden: m.hidden, semiHidden: m.semiHidden, unhideWhenUsed: m.unhideWhenUsed,
            qFormat: m.qFormat, locked: m.locked, uiPriority: m.uiPriority
        });
        const flags: Array<[string, boolean | undefined]> = [['personal', m.personal], ['personalCompose', m.compose], ['personalReply', m.reply]];
        for (const [tag, on] of flags) {
            if (on !== undefined) {
                style._addOpaqueChild(on ? wmlElement(tag) : wmlElement(tag, { attributes: [wmlAttr('val', '0')] }));
            }
        }
        if (m.rsid !== undefined) {
            const hex: string = (m.rsid >>> 0).toString(16).toUpperCase();
            style._addOpaqueChild(wmlElement('rsid', { attributes: [wmlAttr('val', '00000000'.substring(hex.length) + hex)] }));
        }
    }

    private bindTable(doc: WordDocument, name: string): TableStyle {
        const existing: Style | undefined = this.findSameName(doc, name);
        if (existing instanceof TableStyle) {
            this.lastCreated = false;
            return existing;
        }
        this.lastCreated = true;
        const builtinId: string | undefined = this.builtinId(doc, name, 'table');
        if (builtinId !== undefined) {
            const built: TableStyle = doc.styles.ensureTableStyle(builtinId);
            built.name = name;
            return built;
        }
        const style: TableStyle = doc.styles.addTableStyle(name);
        if (this.isBuiltinName(name, 'table')) {
            style._setCustomStyle(false);
        }
        return style;
    }

    /**
     * Finds a style of the same name. `Heading1` and `Heading 1` are different names, so a custom style
     * is never mistaken for the built-in one.
     *
     * @param {WordDocument} doc - The document.
     * @param {string} name - The style name.
     * @returns {Style | undefined} The style, or undefined.
     */
    private findSameName(doc: WordDocument, name: string): Style | undefined {
        const found: Style | undefined = doc.styles.findByName(name);
        const words: (text: string) => string = (text: string): string => text.trim().toLowerCase().replace(/\s+/g, ' ');
        return found !== undefined && found.name !== undefined && words(found.name) !== words(name) ? undefined : found;
    }

    private bindParagraph(doc: WordDocument, name: string): ParagraphStyle {
        const existing: Style | undefined = this.findSameName(doc, name);
        if (existing instanceof ParagraphStyle) {
            this.lastCreated = false;
            return existing;
        }
        this.lastCreated = true;
        const builtinId: string | undefined = this.builtinId(doc, name, 'paragraph');
        const style: ParagraphStyle = doc.styles.addParagraphStyle(builtinId !== undefined ? builtinId : this.uniqueId(doc, name));
        style.name = name;
        if (builtinId !== undefined || this.isBuiltinName(name, 'paragraph')) {
            style._setCustomStyle(false);
        }
        return style;
    }

    private bindCharacter(doc: WordDocument, name: string): CharacterStyle {
        const existing: Style | undefined = this.findSameName(doc, name);
        if (existing instanceof CharacterStyle) {
            this.lastCreated = false;
            return existing;
        }
        this.lastCreated = true;
        const builtinId: string | undefined = this.builtinId(doc, name, 'character');
        const style: CharacterStyle = doc.styles.addCharacterStyle(builtinId !== undefined ? builtinId : this.uniqueId(doc, name));
        style.name = name;
        if (builtinId !== undefined || this.isBuiltinName(name, 'character')) {
            style._setCustomStyle(false);
        }
        return style;
    }

    /**
     * The canonical built-in style id for a name and style type, when the id is free in the document.
     * The decision uses the built-in catalog (type must match); the RTF style number and the formatting play no part.
     *
     * @param {WordDocument} doc - The document.
     * @param {string} name - The style name.
     * @param {string} type - The style type.
     * @returns {string | undefined} The id, or undefined.
     */
    private builtinId(doc: WordDocument, name: string, type: string): string | undefined {
        const template: { styleId: string; type: string } | undefined = this.catalogTemplate(name);
        if (template === undefined || template.type !== type || doc.styles.hasStyle(template.styleId)) {
            return undefined;
        }
        return template.styleId;
    }

    /**
     * The catalog template for a name. A name matches when it equals a built-in display name (ignoring case and
     * spacing between words) or a known localized built-in name. A name that only matches after its spaces are removed
     * (`Heading1`) is a custom name.
     *
     * @param {string} name - The style name.
     * @returns {object | undefined} The template, or undefined.
     */
    private catalogTemplate(name: string): { styleId: string; displayName: string; type: string } | undefined {
        const english: string = _englishBuiltinName(name) || name;
        const template: { styleId: string; displayName: string; type: string } | undefined = getBuiltinStyleTemplateByDisplayName(english);
        if (template === undefined) {
            return undefined;
        }
        const words: (text: string) => string = (text: string): string => text.trim().toLowerCase().replace(/\s+/g, ' ');
        const listed: boolean = Object.prototype.hasOwnProperty.call(_RTF_BUILTIN_STYLE_NAMES, words(english));
        return words(template.displayName) === words(english) || listed ? template : undefined;
    }

    /**
     * Whether a name is a built-in style of the given type: the catalog decides when it knows the name,
     * otherwise the RTF built-in name list.
     *
     * @param {string} name - The style name.
     * @param {string} type - The style type.
     * @returns {boolean} True for a built-in style.
     */
    private isBuiltinName(name: string, type: string): boolean {
        const template: { type: string } | undefined = this.catalogTemplate(name);
        if (template !== undefined) {
            return template.type === type;
        }
        return _rtfBuiltinKind(name.trim().toLowerCase()) === type;
    }

    /**
     * Builds a style id from a name: letters, digits, `_` and `-` only, made unique in the document.
     *
     * @param {WordDocument} doc - The document.
     * @param {string} name - The name.
     * @returns {string} The result.
     */
    private uniqueId(doc: WordDocument, name: string): string {
        let base: string = name.replace(/[^A-Za-z0-9_-]/g, '');
        if (base.length === 0) {
            base = 'Style';
        }
        let id: string = base;
        let counter: number = 1;
        // A custom style never takes the id of a built-in style.
        while (doc.styles.hasStyle(id) || getBuiltinStyleTemplate(id) !== undefined) {
            counter++;
            id = base + counter;
        }
        return id;
    }
}
