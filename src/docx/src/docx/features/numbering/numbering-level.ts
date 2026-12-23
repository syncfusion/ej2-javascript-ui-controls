import { elementChildren, isWml, wmlAttr, wmlElement, wValAttribute } from '../document/wml';
import { OpenXmlAttribute, OpenXmlChild, OpenXmlElement } from '../../core/xml/index';
import { WML_TRANSITIONAL_NAMESPACE } from '../../core/xml/index';
import {
    CharacterFormat,
    CharacterFormatHost,
    CharacterFormatSnapshot,
    parseCharacterFormat
} from '../document/character-format';
import {
    ParagraphFormat,
    ParagraphFormatHost,
    ParagraphFormatSnapshot,
    parseParagraphFormat
} from '../document/paragraph-format';
import { FollowCharacterType } from './list-style';

/** `CT_PPrBase` child order, used to keep a level's `w:pPr` valid. */
const PPR_ORDER: ReadonlyArray<string> = ['pStyle', 'keepNext', 'keepLines', 'pageBreakBefore', 'framePr', 'widowControl', 'numPr',
    'suppressLineNumbers', 'pBdr', 'shd', 'tabs', 'suppressAutoHyphens', 'kinsoku', 'wordWrap', 'overflowPunct', 'topLinePunct',
    'autoSpaceDE', 'autoSpaceDN', 'bidi', 'adjustRightInd', 'snapToGrid', 'spacing', 'ind', 'contextualSpacing', 'mirrorIndents',
    'suppressOverlap', 'jc', 'textDirection', 'textAlignment', 'textboxTightWrap', 'outlineLvl', 'divId', 'cnfStyle'];
/** `EG_RPrBase` child order, used to keep a level's `w:rPr` valid. */
const RPR_ORDER: ReadonlyArray<string> = ['rStyle', 'rFonts', 'b', 'bCs', 'i', 'iCs', 'caps', 'smallCaps', 'strike', 'dstrike',
    'outline', 'shadow', 'emboss', 'imprint', 'noProof', 'snapToGrid', 'vanish', 'webHidden', 'color', 'spacing', 'w', 'kern',
    'position', 'sz', 'szCs', 'highlight', 'u', 'effect', 'bdr', 'shd', 'fitText', 'vertAlign', 'rtl', 'cs', 'em', 'lang',
    'eastAsianLayout', 'specVanish', 'oMath'];

/**
 * Returns the property element with its children in schema order; unknown children keep their place at the end.
 *
 * @param {OpenXmlElement} element - The `w:pPr` or `w:rPr` element.
 * @param {ReadonlyArray<string>} order - The schema order of the child names.
 * @returns {OpenXmlElement} The same element when already ordered, otherwise a reordered copy.
 */
function inSchemaOrder(element: OpenXmlElement, order: ReadonlyArray<string>): OpenXmlElement {
    const kids: ReadonlyArray<OpenXmlElement> = elementChildren(element);
    const rank: (el: OpenXmlElement) => number = (el: OpenXmlElement): number => {
        const at: number = order.indexOf(el.localName);
        return at < 0 ? order.length : at;
    };
    let ordered: boolean = true;
    kids.reduce((previous: OpenXmlElement | undefined, el: OpenXmlElement) => {
        ordered = ordered && (previous === undefined || rank(previous) <= rank(el));
        return el;
    }, undefined);
    if (ordered) {
        return element;
    }
    const sorted: OpenXmlElement[] = kids
        .map((el: OpenXmlElement, at: number) => ({ el, at }))
        .sort((a: { el: OpenXmlElement; at: number }, b: { el: OpenXmlElement; at: number }) => rank(a.el) - rank(b.el) || a.at - b.at)
        .map((x: { el: OpenXmlElement; at: number }) => x.el);
    return wmlElement(element.localName, { attributes: element.attributes.slice(), children: sorted });
}

/**
 * One numbering level definition (`w:lvl` / `CT_Lvl`).
 *
 * Models `ilvl`, `start`, `numFmt`, `lvlRestart`, `pStyle`, `isLgl`, `suff`, `lvlText`,
 * `lvlPicBulletId`, `lvlJc`, `pPr` and `rPr` as typed state. Remaining `CT_Lvl` children
 * (for example `legacy`) and unknown attributes are preserved opaquely for round-trip.
 *
 * @private
 */
export class NumberingLevel implements CharacterFormatHost, ParagraphFormatHost {
    private readonly _ilvl: number;
    private _start: number | undefined;
    private _numFmt: string | undefined;
    private _lvlText: string | undefined;
    private _isLgl: boolean | undefined;
    private _lvlJc: string | undefined;
    private _lvlPicBulletId: number | undefined;
    private _suffix: FollowCharacterType | undefined;
    private _restart: number | undefined;
    private _paragraphStyle: string | undefined;
    private readonly _paragraphFormat: ParagraphFormat;
    private readonly _characterFormat: CharacterFormat;
    private suppressNotify: boolean;
    private changeListener: (() => void) | undefined;
    private readonly extraAttributes: ReadonlyArray<OpenXmlAttribute>;
    /** Unmodeled children in document order (`legacy`, unknown elements). */
    private extras: OpenXmlElement[];
    /**
     * @param {Object} init - The init.
     * @private
     */
    constructor(init: {
        readonly ilvl: number;
        readonly start?: number;
        readonly numFmt?: string;
        readonly lvlText?: string;
        readonly isLgl?: boolean;
        readonly lvlJc?: string;
        readonly lvlPicBulletId?: number;
        readonly suffix?: FollowCharacterType;
        readonly restart?: number;
        readonly paragraphStyle?: string;
        readonly paragraphFormat?: ParagraphFormatSnapshot;
        readonly characterFormat?: CharacterFormatSnapshot;
        readonly extraAttributes?: ReadonlyArray<OpenXmlAttribute>;
        readonly extras?: ReadonlyArray<OpenXmlElement>;
    }) {
        this._ilvl = init.ilvl;
        this._start = init.start;
        this._numFmt = init.numFmt;
        this._lvlText = init.lvlText;
        this._isLgl = init.isLgl;
        this._lvlJc = init.lvlJc;
        this._lvlPicBulletId = init.lvlPicBulletId;
        this._suffix = init.suffix;
        this._restart = init.restart;
        this._paragraphStyle = init.paragraphStyle;
        this.suppressNotify = true;
        this._paragraphFormat = new ParagraphFormat(this);
        this._characterFormat = new CharacterFormat(this);
        if (init.paragraphFormat !== undefined) {
            this._paragraphFormat.hydrate(init.paragraphFormat);
        }
        if (init.characterFormat !== undefined) {
            this._characterFormat.hydrate(init.characterFormat);
        }
        this.suppressNotify = false;
        this.changeListener = undefined;
        this.extraAttributes = init.extraAttributes != null ? init.extraAttributes : [];
        this.extras = init.extras != null ? init.extras.slice() : [];
    }
    /** Zero-based level index (`@w:ilvl`). */
    get ilvl(): number {
        return this._ilvl;
    }
    /** Starting value (`w:start/@w:val`), when present. */
    get start(): number | undefined {
        return this._start;
    }
    /**
     * @param {number | undefined} value - The value.
     * @returns {void} Nothing is returned.
     * @private
     */
    setStart(value: number | undefined): void {
        this._start = value;
    }
    /**
     * Number format token (`w:numFmt/@w:val`, `ST_NumberFormat`).
     * Values are not invented by this library.
     */
    get numFmt(): string | undefined {
        return this._numFmt;
    }
    /**
     * @param {string | undefined} value - The value.
     * @returns {void} Nothing is returned.
     * @private
     */
    setNumFmt(value: string | undefined): void {
        this._numFmt = value;
    }
    /** Level text pattern (`w:lvlText/@w:val`). */
    get lvlText(): string | undefined {
        return this._lvlText;
    }
    /**
     * @param {string | undefined} value - The value.
     * @returns {void} Nothing is returned.
     * @private
     */
    setLvlText(value: string | undefined): void {
        this._lvlText = value;
    }
    /** Legal style numbering (`w:isLgl`), when present. */
    get isLgl(): boolean | undefined {
        return this._isLgl;
    }
    /**
     * @param {boolean | undefined} value - The value.
     * @returns {void} Nothing is returned.
     * @private
     */
    setIsLgl(value: boolean | undefined): void {
        this._isLgl = value;
    }
    /**
     * @param {number | undefined} value - The picture bullet id.
     * @returns {void} Nothing is returned.
     * @private
     */
    setLvlPicBulletId(value: number | undefined): void {
        this._lvlPicBulletId = value;
    }
    /** Level justification token (`w:lvlJc/@w:val`, `ST_Jc`). */
    get lvlJc(): string | undefined {
        return this._lvlJc;
    }
    /**
     * @param {string | undefined} value - The value.
     * @returns {void} Nothing is returned.
     * @private
     */
    setLvlJc(value: string | undefined): void {
        this._lvlJc = value;
    }
    /** Picture bullet id reference (`w:lvlPicBulletId/@w:val`). */
    get lvlPicBulletId(): number | undefined {
        return this._lvlPicBulletId;
    }
    /**
     * Gets or sets the character that follows the number or bullet (`w:suff`).
     * `undefined` means the element is absent (consumers treat it as a tab).
     * .NET: `WListLevel.FollowCharacter` (always serialized there; omitted here when unset).
     */
    get suffix(): FollowCharacterType | undefined {
        return this._suffix;
    }
    set suffix(value: FollowCharacterType | undefined) {
        this._suffix = value;
        this.notifyChanged();
    }
    /**
     * Gets or sets the 1-based level number after which this level restarts (`w:lvlRestart`).
     * `0` means the level never restarts; `undefined` means the element is absent (restarts after any
     * higher level). .NET: `WListLevel.NoRestartByHigher` (`0`) / `restartLevel`.
     */
    get restart(): number | undefined {
        return this._restart;
    }
    set restart(value: number | undefined) {
        this._restart = value;
        this.notifyChanged();
    }
    /**
     * Gets or sets the identifier of the paragraph style linked to this level (`w:pStyle`).
     * .NET: `WListLevel.ParaStyleName`.
     */
    get paragraphStyle(): string | undefined {
        return this._paragraphStyle;
    }
    set paragraphStyle(value: string | undefined) {
        this._paragraphStyle = value;
        this.notifyChanged();
    }
    /**
     * Gets the paragraph format applied to paragraphs of this level (`w:pPr`).
     * .NET: `WListLevel.ParagraphFormat`.
     */
    get paragraphFormat(): ParagraphFormat {
        return this._paragraphFormat;
    }
    /**
     * Gets the character format of the number or bullet of this level (`w:rPr`).
     * .NET: `WListLevel.CharacterFormat`.
     */
    get characterFormat(): CharacterFormat {
        return this._characterFormat;
    }
    /**
     * @returns {void} Nothing is returned.
     * @private
     */
    notifyCharacterFormatMutation(): void {
        this.notifyChanged();
    }
    /**
     * @returns {void} Nothing is returned.
     * @private
     */
    notifyParagraphFormatMutation(): void {
        this.notifyChanged();
    }
    /**
     * @param {Function | undefined} listener - Called after any typed mutation.
     * @returns {void} Nothing is returned.
     * @private
     */
    setChangeListener(listener: (() => void) | undefined): void {
        this.changeListener = listener;
    }
    /**
     * @returns {OpenXmlElement | undefined} The `w:pPr` built from the typed paragraph format, or
     *  `undefined` when the format carries no values.
     * @private
     */
    buildPPr(): OpenXmlElement | undefined {
        const children: OpenXmlElement[] = this._paragraphFormat.buildPPrChildren();
        return children.length === 0 ? undefined : wmlElement('pPr', { children: children as any });
    }
    /**
     * @returns {OpenXmlElement | undefined} The `w:rPr` built from the typed character format, or
     *  `undefined` when the format carries no values.
     * @private
     */
    buildRPr(): OpenXmlElement | undefined {
        const children: OpenXmlElement[] = this._characterFormat.buildRPrChildren();
        return children.length === 0 ? undefined : wmlElement('rPr', { children: children as any });
    }
    /**
     * Replaces the typed paragraph format from a `w:pPr` element.
     *
     * @param {OpenXmlElement | undefined} pPr - The paragraph properties, or `undefined` to clear.
     * @returns {void} Nothing is returned.
     * @private
     */
    setParagraphFormatFromPPr(pPr: OpenXmlElement | undefined): void {
        this.suppressNotify = true;
        try {
            this._paragraphFormat.hydrate(parseParagraphFormat(pPr !== undefined ? pPr : wmlElement('pPr')));
        } finally {
            this.suppressNotify = false;
        }
        this.notifyChanged();
    }
    /**
     * Deep copy (formats are cloned, never shared). .NET: `WListLevel.Clone`.
     *
     * @returns {NumberingLevel} The copy.
     * @private
     */
    clone(): NumberingLevel {
        return new NumberingLevel({
            ilvl: this._ilvl,
            ...(this._start !== undefined ? { start: this._start } : {}),
            ...(this._numFmt !== undefined ? { numFmt: this._numFmt } : {}),
            ...(this._lvlText !== undefined ? { lvlText: this._lvlText } : {}),
            ...(this._isLgl !== undefined ? { isLgl: this._isLgl } : {}),
            ...(this._lvlJc !== undefined ? { lvlJc: this._lvlJc } : {}),
            ...(this._lvlPicBulletId !== undefined ? { lvlPicBulletId: this._lvlPicBulletId } : {}),
            ...(this._suffix !== undefined ? { suffix: this._suffix } : {}),
            ...(this._restart !== undefined ? { restart: this._restart } : {}),
            ...(this._paragraphStyle !== undefined ? { paragraphStyle: this._paragraphStyle } : {}),
            paragraphFormat: this._paragraphFormat.clone().snapshot(),
            characterFormat: this._characterFormat.clone().snapshot(),
            extraAttributes: this.extraAttributes,
            extras: this.extras
        });
    }
    /**
     * @returns {ReadonlyArray<OpenXmlElement>} The result. Unmodeled `CT_Lvl` children (for example `legacy`).
     * @private
     */
    getExtras(): ReadonlyArray<OpenXmlElement> {
        return this.extras;
    }
    // Fires the owner's change listener unless a bulk hydrate is in progress.
    private notifyChanged(): void {
        if (this.suppressNotify) {
            return;
        }
        if (this.changeListener !== undefined) {
            this.changeListener();
        }
    }
    /**
     * Element order follows the .NET serializer: start, numFmt, lvlRestart, pStyle, isLgl, suff,
     * lvlText, legacy, lvlPicBulletId, lvlJc, pPr, rPr.
     *
     * @returns {OpenXmlElement} The result.
     * @private
     */
    toOpenXml(): OpenXmlElement {
        const children: OpenXmlChild[] = [];
        if (this._start !== undefined) {
            children.push(wmlElement('start', { attributes: [wmlAttr('val', String(this._start))] }));
        }
        if (this._numFmt !== undefined) {
            children.push(wmlElement('numFmt', { attributes: [wmlAttr('val', this._numFmt)] }));
        }
        if (this._restart !== undefined) {
            children.push(wmlElement('lvlRestart', { attributes: [wmlAttr('val', String(this._restart))] }));
        }
        if (this._paragraphStyle !== undefined) {
            children.push(wmlElement('pStyle', { attributes: [wmlAttr('val', this._paragraphStyle)] }));
        }
        if (this._isLgl !== undefined) {
            children.push(serializeOnOffChild('isLgl', this._isLgl));
        }
        if (this._suffix !== undefined) {
            children.push(wmlElement('suff', { attributes: [wmlAttr('val', this._suffix)] }));
        }
        if (this._lvlText !== undefined) {
            children.push(wmlElement('lvlText', { attributes: [wmlAttr('val', this._lvlText)] }));
        }
        for (const extra of this.extras) {
            if (isWml(extra, 'legacy')) {
                children.push(extra);
            }
        }
        if (this._lvlPicBulletId !== undefined) {
            children.push(wmlElement('lvlPicBulletId', {
                attributes: [wmlAttr('val', String(this._lvlPicBulletId))]
            }));
        }
        if (this._lvlJc !== undefined) {
            children.push(wmlElement('lvlJc', { attributes: [wmlAttr('val', this._lvlJc)] }));
        }
        const pPr: OpenXmlElement | undefined = this.buildPPr();
        if (pPr !== undefined) {
            children.push(pPr);
        }
        const rPr: OpenXmlElement | undefined = this.buildRPr();
        if (rPr !== undefined) {
            children.push(rPr);
        }
        for (const extra of this.extras) {
            if (!isWml(extra, 'legacy')) {
                children.push(extra);
            }
        }
        return wmlElement('lvl', {
            attributes: [wmlAttr('ilvl', String(this._ilvl)), ...this.extraAttributes],
            children
        });
    }
}
/**
 * Parse a `w:lvl` element into {@link NumberingLevel}.
 *
 * @param {OpenXmlElement} element - The element.
 * @returns {NumberingLevel | undefined} The result.
 * @private
 */
export function parseNumberingLevel(element: OpenXmlElement): NumberingLevel | undefined {
    if (!isWml(element, 'lvl')) {
        return undefined;
    }
    const ilvl: number = decimalAttribute(element, 'ilvl');
    if (ilvl === undefined) {
        return undefined;
    }
    let start: number | undefined;
    let numFmt: string | undefined;
    let lvlText: string | undefined;
    let isLgl: boolean | undefined;
    let lvlJc: string | undefined;
    let lvlPicBulletId: number | undefined;
    let suffix: FollowCharacterType | undefined;
    let restart: number | undefined;
    let paragraphStyle: string | undefined;
    let paragraphFormat: ParagraphFormatSnapshot | undefined;
    let characterFormat: CharacterFormatSnapshot | undefined;
    const extras: OpenXmlElement[] = [];
    for (const child of elementChildren(element)) {
        if (isWml(child, 'start') && start === undefined) {
            const raw: string = wValAttribute(child);
            if (raw !== undefined && /^-?\d+$/.test(raw)) {
                start = Number.parseInt(raw, 10);
                continue;
            }
        }
        if (isWml(child, 'numFmt') && numFmt === undefined) {
            const raw: string = wValAttribute(child);
            if (raw !== undefined) {
                numFmt = raw;
                continue;
            }
        }
        if (isWml(child, 'lvlText') && lvlText === undefined) {
            const raw: string = wValAttribute(child);
            if (raw !== undefined) {
                lvlText = raw;
                continue;
            }
        }
        if (isWml(child, 'isLgl') && isLgl === undefined) {
            isLgl = parseOnOffChild(child);
            continue;
        }
        if (isWml(child, 'lvlJc') && lvlJc === undefined) {
            const raw: string = wValAttribute(child);
            if (raw !== undefined) {
                lvlJc = raw;
                continue;
            }
        }
        if (isWml(child, 'lvlPicBulletId') && lvlPicBulletId === undefined) {
            const raw: string = wValAttribute(child);
            if (raw !== undefined && /^-?\d+$/.test(raw)) {
                lvlPicBulletId = Number.parseInt(raw, 10);
                continue;
            }
        }
        if (isWml(child, 'lvlRestart') && restart === undefined) {
            const raw: string = wValAttribute(child);
            if (raw !== undefined && /^\d+$/.test(raw)) {
                restart = Number.parseInt(raw, 10);
                continue;
            }
        }
        if (isWml(child, 'pStyle') && paragraphStyle === undefined) {
            const raw: string = wValAttribute(child);
            if (raw !== undefined && raw.length > 0) {
                paragraphStyle = raw;
                continue;
            }
        }
        if (isWml(child, 'suff') && suffix === undefined) {
            // .NET GetFollowChar: tab / space, anything else (including a missing value) is Nothing.
            const raw: string = wValAttribute(child);
            suffix = (raw === 'tab' || raw === 'space' ? raw : 'nothing') as FollowCharacterType;
            continue;
        }
        if (isWml(child, 'pPr') && paragraphFormat === undefined) {
            paragraphFormat = parseParagraphFormat(child);
            continue;
        }
        if (isWml(child, 'rPr') && characterFormat === undefined) {
            characterFormat = parseCharacterFormat(child);
            continue;
        }
        extras.push(child);
    }
    const extraAttributes: OpenXmlAttribute[] = element.attributes.filter((a: OpenXmlAttribute) => !(a.localName === 'ilvl' && a.namespaceUri === WML_TRANSITIONAL_NAMESPACE));
    return new NumberingLevel({
        ilvl,
        ...(start !== undefined ? { start } : {}),
        ...(numFmt !== undefined ? { numFmt } : {}),
        ...(lvlText !== undefined ? { lvlText } : {}),
        ...(isLgl !== undefined ? { isLgl } : {}),
        ...(lvlJc !== undefined ? { lvlJc } : {}),
        ...(lvlPicBulletId !== undefined ? { lvlPicBulletId } : {}),
        ...(suffix !== undefined ? { suffix } : {}),
        ...(restart !== undefined ? { restart } : {}),
        ...(paragraphStyle !== undefined ? { paragraphStyle } : {}),
        ...(paragraphFormat !== undefined ? { paragraphFormat } : {}),
        ...(characterFormat !== undefined ? { characterFormat } : {}),
        extraAttributes,
        extras
    });
}
/**
 * Minimal level-0 bullet or decimal definition used by ensure/create paths.
 *
 * @param {number} ilvl - The ilvl.
 * @param {string | string} format - The format.
 * @returns {NumberingLevel} The result.
 * @private
 */
export function createMinimalNumberingLevel(ilvl: number, format: 'bullet' | 'decimal'): NumberingLevel {
    const numFmt: string = format === 'bullet' ? 'bullet' : 'decimal';
    const lvlText: string = format === 'bullet' ? '•' : '%1.';
    return new NumberingLevel({
        ilvl,
        start: 1,
        numFmt,
        lvlText,
        lvlJc: 'left',
        paragraphFormat: indentFormat('720', '360')
    });
}
/**
 * Bullet character, font name, and format token at a given 0-based position in the
 * three-slot repeating pattern follows the standard behaviour.
 */
const BULLET_PATTERN: ReadonlyArray<{
    readonly lvlText: string;
    readonly font: string;
}> = [
    { lvlText: '\uf0b7', font: 'Symbol' },
    { lvlText: 'o', font: 'Courier New' },
    { lvlText: '\uf0a7', font: 'Wingdings' }
];
/**
 * Number format and justification at a given 0-based position in the three-slot
 * repeating pattern follows the standard behaviour.
 */
const NUMBER_PATTERN: ReadonlyArray<{
    readonly numFmt: string;
    readonly lvlJc: string;
}> = [
    { numFmt: 'decimal', lvlJc: 'left' },
    { numFmt: 'lowerLetter', lvlJc: 'right' },
    { numFmt: 'lowerRoman', lvlJc: 'left' }
];
/**
 * Build one `w:lvl` for a default nine-level bullet abstract numbering definition.
 *
 * Word formula (points → twips): `left = (ilvl + 1) * 36 pt * 20 = (ilvl + 1) * 720`;
 * `hanging = 18 pt * 20 = 360` for all levels.
 *
 * @param {number} ilvl - The ilvl.
 * @returns {NumberingLevel} The result.
 * @private
 */
export function createDefaultBulletLevel(ilvl: number): NumberingLevel {
    let ts330: any;
    const slot: number = ilvl % 3;
    // slot is always 0, 1, or 2 because BULLET_PATTERN has exactly 3 entries.
    // Provide a safe fallback (slot=0) to avoid non-null assertion.
    // eslint-disable-next-line security/detect-object-injection -- slot is a bounded integer computed internally; table is a fixed constant array
    const pattern: { readonly lvlText: string; readonly font: string; } = ((ts330 = BULLET_PATTERN[slot] != null ? BULLET_PATTERN[slot] : BULLET_PATTERN[0]), ts330 != null ? ts330 : { lvlText: '\uf0b7', font: 'Symbol' });
    const leftTwips: number = (ilvl + 1) * 720;
    return new NumberingLevel({
        ilvl,
        start: 1,
        numFmt: 'bullet',
        lvlText: pattern.lvlText,
        lvlJc: 'left',
        paragraphFormat: indentFormat(String(leftTwips), '360'),
        characterFormat: fontFormat(pattern.font)
    });
}
/**
 * Build one `w:lvl` for a default nine-level numbered abstract numbering definition.
 *
 * Level text token: `%<N>.` where N = ilvl + 1 (1-based, matches Word `%N<suffix>`).
 *
 * @param {number} ilvl - The ilvl.
 * @returns {NumberingLevel} The result.
 * @private
 */
export function createDefaultNumberedLevel(ilvl: number): NumberingLevel {
    let ts331: any;
    const slot: number = ilvl % 3;
    // slot is always 0, 1, or 2 because NUMBER_PATTERN has exactly 3 entries.
    // eslint-disable-next-line security/detect-object-injection -- slot is a bounded integer computed internally; table is a fixed constant array
    const pattern: { readonly numFmt: string; readonly lvlJc: string; } = ((ts331 = NUMBER_PATTERN[slot] != null ? NUMBER_PATTERN[slot] : NUMBER_PATTERN[0]), ts331 != null ? ts331 : { numFmt: 'decimal', lvlJc: 'left' });
    const leftTwips: number = (ilvl + 1) * 720;
    return new NumberingLevel({
        ilvl,
        start: 1,
        numFmt: pattern.numFmt,
        lvlText: `%${String(ilvl + 1)}.`,
        lvlJc: pattern.lvlJc,
        paragraphFormat: indentFormat(String(leftTwips), '360')
    });
}
/**
 * HTML <ol> level: decimal at every level, matching browser rendering of nested
 * ordered lists (1. / 1.1-style nesting keeps plain numbers at each level).
 *
 * @param {number} ilvl - The ilvl.
 * @param {string} numFmt - The num fmt.
 * @returns {NumberingLevel} The result of the operation.
 * @private
 */
export function createHtmlDecimalLevel(ilvl: number, numFmt: string = 'decimal'): NumberingLevel {
    const leftTwips: number = (ilvl + 1) * 720;
    return new NumberingLevel({
        ilvl,
        start: 1,
        numFmt: numFmt,
        lvlText: `%${String(ilvl + 1)}.`,
        lvlJc: 'left',
        paragraphFormat: indentFormat(String(leftTwips), '360')
    });
}

function decimalAttribute(el: OpenXmlElement, localName: string): number | undefined {
    const found: OpenXmlAttribute = el.attributes.find(
        (a: OpenXmlAttribute) => a.localName === localName && a.namespaceUri === WML_TRANSITIONAL_NAMESPACE
    );
    if ((found == null ? undefined : found.value) === undefined || !/^-?\d+$/.test(found.value)) {
        return undefined;
    }
    return Number.parseInt(found.value, 10);
}
function parseOnOffChild(el: OpenXmlElement): boolean {
    const raw: string = wValAttribute(el);
    if (raw === undefined || raw === '' || raw === '1' || raw === 'true' || raw === 'on') {
        return true;
    }
    if (raw === '0' || raw === 'false' || raw === 'off') {
        return false;
    }
    return true;
}
function serializeOnOffChild(localName: string, value: boolean): OpenXmlElement {
    if (value) {
        return wmlElement(localName);
    }
    return wmlElement(localName, { attributes: [wmlAttr('val', '0')] });
}

// Typed paragraph format holding only a w:ind (left/hanging in twips).
function indentFormat(left: string, hanging: string): ParagraphFormatSnapshot {
    return parseParagraphFormat(wmlElement('pPr', {
        children: [wmlElement('ind', { attributes: [wmlAttr('left', left), wmlAttr('hanging', hanging)] })]
    }));
}
// Typed character format holding only w:rFonts ascii/hAnsi.
function fontFormat(font: string): CharacterFormatSnapshot {
    return parseCharacterFormat(wmlElement('rPr', {
        children: [wmlElement('rFonts', { attributes: [wmlAttr('ascii', font), wmlAttr('hAnsi', font)] })]
    }));
}
