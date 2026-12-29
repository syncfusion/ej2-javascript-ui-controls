import { OpenXmlAttribute, OpenXmlChild, OpenXmlElement, serializeXml } from '../../core/xml/index';
import { CharacterFormat } from '../document/character-format';
import { ParagraphFormat } from '../document/paragraph-format';
import { isWml, wmlElement } from '../document/wml';
import { DocDefaults } from '../styles/doc-defaults';
import { ParagraphStyle, Style } from '../styles/style-base';
import { adoptCharacterFormat, characterFormatsEqual, formattingChildren, stating, styleKey, literalColor } from './format-compare';
import { previousRunProperties, RevisionStamp } from './revision-marks';

/** `w:rPr` children in schema order; extension elements (`w14:*`) follow them. */
const RUN_ORDER: string[] = ['rStyle', 'rFonts', 'b', 'bCs', 'i', 'iCs', 'caps', 'smallCaps', 'strike', 'dstrike', 'outline', 'shadow',
    'emboss', 'imprint', 'noProof', 'snapToGrid', 'vanish', 'webHidden', 'color', 'spacing', 'w', 'kern', 'position', 'sz', 'szCs',
    'highlight', 'u', 'effect', 'bdr', 'shd', 'fitText', 'vertAlign', 'rtl', 'cs', 'em', 'lang', 'eastAsianLayout', 'specVanish', 'oMath'];

/** `w:pPr` children in schema order. */
const PARAGRAPH_ORDER: string[] = ['pStyle', 'keepNext', 'keepLines', 'pageBreakBefore', 'framePr', 'widowControl', 'numPr',
    'suppressLineNumbers', 'pBdr', 'shd', 'tabs', 'suppressAutoHyphens', 'kinsoku', 'wordWrap', 'overflowPunct', 'topLinePunct',
    'autoSpaceDE', 'autoSpaceDN', 'bidi', 'adjustRightInd', 'snapToGrid', 'spacing', 'ind', 'contextualSpacing', 'mirrorIndents',
    'suppressOverlap', 'jc', 'textDirection', 'textAlignment', 'textboxTightWrap', 'outlineLvl', 'divId', 'cnfStyle'];

/** How the lists of two paragraph styles compare, and how the revised list reaches the original. */
export interface StyleLists {
    differs(original: ParagraphStyle, revised: ParagraphStyle): boolean;
    adopt(original: ParagraphStyle, revised: ParagraphStyle): void;
}

/** The formatting a style had, its own first, then what it inherited. */
interface PreviousFormatting {
    run: OpenXmlElement[];
    paragraph: OpenXmlElement[];
}

/**
 * Merges property lists: an element of an earlier list wins, and only gains the attributes it does not state from a
 * later one (DocIO keeps one value per property).
 *
 * @param {Array<OpenXmlElement[]>} lists - The lists, nearest first.
 * @param {string[]} order - The schema order.
 * @returns {OpenXmlElement[]} The merged list, in schema order.
 * @private
 */
function mergeProperties(lists: OpenXmlElement[][], order: string[]): OpenXmlElement[] {
    const merged: Map<string, OpenXmlElement> = new Map<string, OpenXmlElement>();
    for (const list of lists) {
        for (const element of list) {
            const key: string = element.namespaceUri + ' ' + element.localName;
            const known: OpenXmlElement | undefined = merged.get(key);
            if (known === undefined) {
                merged.set(key, element);
                continue;
            }
            // An element without attributes states "on", which an inherited value must not turn off.
            const added: OpenXmlAttribute[] = element.attributes.filter((attribute: OpenXmlAttribute): boolean =>
                (attribute.localName !== 'val' || known.attributes.length > 0) &&
                !known.attributes.some((own: OpenXmlAttribute): boolean => own.localName === attribute.localName ||
                    // A font the style names must not be overruled by an inherited theme font.
                    own.localName + 'Theme' === attribute.localName || (own.localName === 'cs' && attribute.localName === 'cstheme')));
            if (added.length > 0) {
                merged.set(key, { ...known, attributes: known.attributes.concat(added) });
            }
        }
    }
    const rank: (element: OpenXmlElement) => number = (element: OpenXmlElement): number => {
        const at: number = order.indexOf(element.localName);
        return at < 0 || !isWml(element, element.localName) ? order.length : at;
    };
    return Array.from(merged.values()).sort((a: OpenXmlElement, b: OpenXmlElement): number => rank(a) - rank(b));
}

/**
 * The element children of the property container inside `w:rPrDefault` or `w:pPrDefault`.
 *
 * @param {OpenXmlElement | undefined} holder - The default holder.
 * @param {string} container - `rPr` or `pPr`.
 * @returns {OpenXmlElement[]} The properties.
 * @private
 */
function defaultsOf(holder: OpenXmlElement | undefined, container: string): OpenXmlElement[] {
    const elements: (child: OpenXmlChild) => child is OpenXmlElement =
        (child: OpenXmlChild): child is OpenXmlElement => child.kind === 'element';
    const found: OpenXmlElement | undefined = holder === undefined ? undefined :
        holder.children.filter(elements).filter((child: OpenXmlElement): boolean => isWml(child, container))[0];
    return found === undefined ? [] : found.children.filter(elements);
}

/**
 * The paragraph properties a style states itself, revision marks left out.
 *
 * @param {Style} style - The style.
 * @returns {OpenXmlElement[]} The `w:pPr` children.
 * @private
 */
function ownParagraphProperties(style: Style): OpenXmlElement[] {
    return style instanceof ParagraphStyle ? style.paragraphFormat.buildPPrChildren({ numPr: style.readStyleNumPr() })
        .filter((element: OpenXmlElement): boolean => !isWml(element, 'pPrChange')) : [];
}

/**
 * The styles a style is based on, nearest first.
 *
 * @param {Style} style - The style.
 * @returns {Style[]} The ancestors.
 * @private
 */
function ancestorsOf(style: Style): Style[] {
    const found: Style[] = [];
    let current: Style | undefined = style.baseStyle;
    while (current !== undefined && current !== style && found.indexOf(current) < 0) {
        found.push(current);
        current = current.baseStyle;
    }
    return found;
}

/**
 * What a style looked like: its own properties, those of the styles it is based on, then the document defaults
 * (DocIO `AddBasedOnStyleFormat`, `AddDefaultFormat`).
 *
 * A parent style revised before this one gives what it looked like. DocIO reads the "changed" flag through the style
 * chain, so an unchanged parent of a paragraph style whose own ancestor was revised before gives nothing.
 *
 * @param {Style} style - The style.
 * @param {DocDefaults | undefined} defaults - The document defaults.
 * @param {Map<Style, PreviousFormatting>} revisedBefore - What the styles revised before this one looked like.
 * @returns {PreviousFormatting} The formatting.
 * @private
 */
function previousFormatting(style: Style, defaults: DocDefaults | undefined,
                            revisedBefore: Map<Style, PreviousFormatting>): PreviousFormatting {
    const run: OpenXmlElement[][] = [formattingChildren(style.characterFormat).map(literalColor)];
    const paragraph: OpenXmlElement[][] = [ownParagraphProperties(style)];
    for (const parent of ancestorsOf(style)) {
        const before: PreviousFormatting | undefined = revisedBefore.get(parent);
        if (style instanceof ParagraphStyle && before !== undefined) {
            run.push(before.run);
            paragraph.push(before.paragraph);
        } else if (!(style instanceof ParagraphStyle) ||
            !ancestorsOf(parent).some((ancestor: Style): boolean => revisedBefore.has(ancestor))) {
            run.push(formattingChildren(parent.characterFormat).map(literalColor));
            paragraph.push(ownParagraphProperties(parent));
        }
    }
    // DocIO adds the document defaults to what a paragraph style looked like, not to a character style.
    if (defaults !== undefined && style instanceof ParagraphStyle) {
        run.push(defaultsOf(defaults.rPrDefault(), 'rPr'));
        paragraph.push(defaultsOf(defaults.pPrDefault(), 'pPr'));
    }
    return { run: mergeProperties(run, RUN_ORDER), paragraph: mergeProperties(paragraph, PARAGRAPH_ORDER) };
}

/**
 * The name of the style a style is based on.
 *
 * @param {Style} style - The style.
 * @returns {string | undefined} The result.
 * @private
 */
function baseName(style: Style): string | undefined {
    const base: Style | undefined = style.baseStyle;
    return base === undefined ? undefined : base.name;
}

/**
 * Whether two styles state the same formatting (DocIO `CompareStyleBetweenDocuments`).
 *
 * @param {Style} original - The original style.
 * @param {Style} revised - The revised style.
 * @returns {boolean} True when the revised style changes nothing.
 * @private
 */
function sameStyleFormatting(original: Style, revised: Style): boolean {
    const written: (style: Style) => string = (style: Style): string =>
        stating(ownParagraphProperties(style)).filter((element: OpenXmlElement): boolean => !isWml(element, 'numPr'))
            .map((element: OpenXmlElement): string => serializeXml(element)).join('');
    return styleKey(baseName(original) || '') === styleKey(baseName(revised) || '') &&
        characterFormatsEqual(original.characterFormat, revised.characterFormat) && written(original) === written(revised);
}

/**
 * Gives each style of the original the formatting of the revised style of the same name and records what it looked like
 * before (DocIO `CompareStylesBetweenDocuments`). Character and paragraph styles only.
 *
 * @param {Array<Style[]>} pairs - Original and revised style of the same name and type, as two-item lists.
 * @param {DocDefaults | undefined} defaults - The defaults of the original document, before they are replaced.
 * @param {RevisionStamp | undefined} stamp - The stamp of the changes, or `undefined` to record none.
 * @param {StyleLists} lists - The lists of the styles.
 * @param {Style[]} forced - Original styles that get a change record even when nothing differs.
 * @param {DocDefaults | undefined} forcedDefaults - The document defaults their change records state.
 * @param {Map<Style, Style>} basis - The style whose formatting a change record states, where it is another one.
 * @returns {void} Nothing is returned.
 * @private
 */
export function reviseStyles(pairs: Style[][], defaults: DocDefaults | undefined, stamp: RevisionStamp | undefined,
                             lists: StyleLists, forced: Style[] = [],
                             forcedDefaults?: DocDefaults, basis: Map<Style, Style> = new Map<Style, Style>()): void {
    const changed: Style[][] = pairs.filter((pair: Style[]): boolean => {
        const original: Style = pair[0] as Style;
        const revised: Style = pair[1] as Style;
        return forced.indexOf(original) >= 0 || !sameStyleFormatting(original, revised) ||
            (original instanceof ParagraphStyle && revised instanceof ParagraphStyle && lists.differs(original, revised));
    });
    // Read every previous value first: a style changed here must not be read as the base of the next one.
    // The order of the revised styles decides what a style takes from its parents.
    const revisedBefore: Map<Style, PreviousFormatting> = new Map<Style, PreviousFormatting>();
    const before: PreviousFormatting[] = changed.map((pair: Style[]): PreviousFormatting => {
        // A style recorded without having changed states the revised document defaults as what it was (DocIO).
        const unchanged: boolean = forced.indexOf(pair[0] as Style) >= 0 && !basis.has(pair[0] as Style);
        const found: PreviousFormatting = previousFormatting(
            basis.get(pair[0] as Style) || pair[0] as Style, unchanged ? forcedDefaults : defaults, revisedBefore);
        revisedBefore.set(pair[0] as Style, found);
        return found;
    });
    changed.forEach((pair: Style[], index: number): void => {
        const original: Style = pair[0] as Style;
        const revised: Style = pair[1] as Style;
        const previous: PreviousFormatting = before[index as number] as PreviousFormatting;
        if (styleKey(baseName(original) || '') !== styleKey(baseName(revised) || '') && revised.basedOnId !== undefined) {
            original.applyBaseStyle(revised.basedOnId);
        }
        adoptCharacterFormat(original.characterFormat, revised.characterFormat);
        if (stamp !== undefined) {
            const format: CharacterFormat = original.characterFormat;
            const snapshot: ReturnType<CharacterFormat['snapshot']> = format.snapshot();
            // DocIO writes the literal colour of a changed style, not the theme colour it came from.
            if (snapshot.textColorValue !== undefined) {
                snapshot.textColorTheme = undefined;
                snapshot.textColorThemeTint = undefined;
            }
            snapshot.rPrExtra = snapshot.rPrExtra.filter((element: OpenXmlElement): boolean => !isWml(element, 'rPrChange')).concat([
                wmlElement('rPrChange', { attributes: stamp.attributes(), children: [wmlElement('rPr', { children: previousRunProperties(previous.run) })] })
            ]);
            format.hydrate(snapshot);
        }
        if (original instanceof ParagraphStyle && revised instanceof ParagraphStyle) {
            const format: ParagraphFormat = original.paragraphFormat;
            const snapshot: ReturnType<ParagraphFormat['snapshot']> = revised.paragraphFormat.clone().snapshot();
            snapshot.pPrExtra = snapshot.pPrExtra.filter((element: OpenXmlElement): boolean => !isWml(element, 'pPrChange'));
            if (stamp !== undefined) {
                snapshot.pPrExtra.push(wmlElement('pPrChange', {
                    attributes: stamp.attributes(), children: [wmlElement('pPr', { children: previous.paragraph })]
                }));
            }
            format.hydrate(snapshot);
            lists.adopt(original, revised);
        }
        original.formattingReplaced();
    });
}
