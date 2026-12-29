import { OpenXmlAttribute, OpenXmlElement, serializeXml } from '../../core/xml/index';
import { CharacterFormat } from '../document/character-format';
import { Paragraph } from '../document/paragraph';
import { elementChildren, isWml, wmlAttr, wmlElement } from '../document/wml';
import { DocDefaults } from '../styles/doc-defaults';
import { stylesFor } from '../styles/index';
import { DocxStyle } from '../styles/style';
import { WordDocument } from '../document/document';

const TRACKED_MARK_CHILDREN: string[] = ['ins', 'del', 'moveFrom', 'moveTo', 'rPrChange'];

/**
 * Serializes elements to one string, for comparing them.
 *
 * @param {ReadonlyArray<OpenXmlElement>} elements - The elements.
 * @returns {string} The serialized elements.
 * @private
 */
function serializeAll(elements: ReadonlyArray<OpenXmlElement>): string {
    return elements.map((element: OpenXmlElement): string => serializeXml(element)).join('');
}

/**
 * The `w:rPr` children of a character format that describe formatting only: revision marks are left out, so two
 * formats are equal when they look the same.
 *
 * @param {CharacterFormat} format - The format.
 * @returns {OpenXmlElement[]} The children.
 * @private
 */
export function formattingChildren(format: CharacterFormat): OpenXmlElement[] {
    return format.buildRPrChildren().filter((element: OpenXmlElement): boolean =>
        !TRACKED_MARK_CHILDREN.some((name: string): boolean => isWml(element, name)));
}

/**
 * DocIO reads and records the colour of a run, not the theme colour it came from.
 *
 * @param {OpenXmlElement} element - A run property.
 * @returns {OpenXmlElement} The property without its theme reference.
 * @private
 */
export function literalColor(element: OpenXmlElement): OpenXmlElement {
    return !isWml(element, 'color') ? element : {
        ...element,
        attributes: element.attributes.filter((attribute: OpenXmlAttribute): boolean => attribute.localName.indexOf('theme') !== 0)
    };
}

/**
 * The run properties DocIO compares: the colour without its theme, and not the Latin language of `w:lang`, which DocIO
 * never compares (its `Compare(LocaleIdASCII, ...)` passes the language as the property key).
 *
 * @param {CharacterFormat} format - The format.
 * @returns {OpenXmlElement[]} The properties to compare.
 * @private
 */
function compared(format: CharacterFormat): OpenXmlElement[] {
    return formattingChildren(format).map(literalColor).map((element: OpenXmlElement): OpenXmlElement => !isWml(element, 'lang') ?
        element : { ...element, attributes: element.attributes.filter((attribute: OpenXmlAttribute): boolean => attribute.localName !== 'val') })
        .filter((element: OpenXmlElement): boolean => !isWml(element, 'lang') || element.attributes.length > 0);
}

/**
 * @param {CharacterFormat} left - A format.
 * @param {CharacterFormat} right - Another format.
 * @returns {boolean} True when both formats describe the same formatting (DocIO `WCharacterFormat.Compare`).
 * @private
 */
export function characterFormatsEqual(left: CharacterFormat, right: CharacterFormat): boolean {
    return serializeAll(compared(left)) === serializeAll(compared(right));
}

/**
 * Gives the original character format the formatting of the revised format. Revision marks of the original format (an
 * inserted or deleted paragraph mark, a format change) stay.
 *
 * @param {CharacterFormat} original - The original format.
 * @param {CharacterFormat} revised - The revised format.
 * @returns {OpenXmlElement[] | undefined} The formatting the original had, or `undefined` when both are the same.
 * @private
 */
export function adoptCharacterFormat(original: CharacterFormat, revised: CharacterFormat): OpenXmlElement[] | undefined {
    if (characterFormatsEqual(original, revised)) {
        return undefined;
    }
    const previous: OpenXmlElement[] = formattingChildren(original);
    const snapshot: ReturnType<CharacterFormat['snapshot']> = revised.clone().snapshot();
    const isMark: (element: OpenXmlElement) => boolean = (element: OpenXmlElement): boolean =>
        TRACKED_MARK_CHILDREN.some((name: string): boolean => isWml(element, name));
    const keep: OpenXmlElement[] = original.snapshot().rPrExtra.filter(isMark);
    snapshot.rPrExtra = snapshot.rPrExtra.filter((element: OpenXmlElement): boolean => !isMark(element)).concat(keep);
    // DocIO copies the colour itself, not the theme colour it came from. The literal colour already has its shade, which the
    // theme reference alone would lose.
    snapshot.textColorTheme = undefined;
    snapshot.textColorThemeTint = undefined;
    original.hydrate(snapshot);
    return previous;
}

/** The values DocIO records for run properties that the revised paragraph mark of a field no longer states. */
const MARK_DEFAULTS: { [name: string]: { [attribute: string]: string } } = {
    kern: { val: '0' }, lang: { val: 'en-US', eastAsia: 'en-US' }, ligatures: { val: 'none' }
};

/**
 * DocIO compares the paragraph mark of a paragraph inside a field twice, so the recorded previous value of a property is
 * the new one, and a removed property shows its default.
 *
 * @param {OpenXmlElement[]} original - The run formatting the mark had.
 * @param {OpenXmlElement[]} current - The run formatting the mark has now.
 * @returns {OpenXmlElement[]} The previous formatting to record.
 * @private
 */
export function previousOfFieldMark(original: OpenXmlElement[], current: OpenXmlElement[]): OpenXmlElement[] {
    const removed: OpenXmlElement[] = original.filter((element: OpenXmlElement): boolean =>
        !current.some((kept: OpenXmlElement): boolean => kept.localName === element.localName));
    return current.concat(removed.map((element: OpenXmlElement): OpenXmlElement => {
        const defaults: { [attribute: string]: string } | undefined = MARK_DEFAULTS[element.localName];
        return defaults === undefined ? element : {
            ...element,
            attributes: element.attributes.filter((attribute: OpenXmlAttribute): boolean => defaults[attribute.localName] !== undefined)
                .map((attribute: OpenXmlAttribute): OpenXmlAttribute => ({ ...attribute, value: defaults[attribute.localName] }))
        };
    }));
}

/**
 * The `w:pPr` children (without the paragraph mark properties and section properties) a paragraph has: its style, its
 * numbering and its paragraph formatting.
 *
 * @param {Paragraph} paragraph - The paragraph.
 * @returns {OpenXmlElement[]} The children, in `w:pPr` order.
 * @private
 */
export function paragraphFormattingChildren(paragraph: Paragraph): OpenXmlElement[] {
    const children: OpenXmlElement[] = [];
    if (paragraph.styleId !== undefined) {
        children.push(wmlElement('pStyle', { attributes: [wmlAttr('val', paragraph.styleId)] }));
    }
    let numPr: OpenXmlElement | undefined;
    const numId: number | undefined = paragraph.numId;
    const level: number | undefined = paragraph.listLevel;
    if (numId !== undefined || level !== undefined) {
        const numPrChildren: OpenXmlElement[] = [];
        if (level !== undefined) {
            numPrChildren.push(wmlElement('ilvl', { attributes: [wmlAttr('val', String(level))] }));
        }
        if (numId !== undefined) {
            numPrChildren.push(wmlElement('numId', { attributes: [wmlAttr('val', String(numId))] }));
        }
        numPr = wmlElement('numPr', { children: numPrChildren });
    }
    const rest: OpenXmlElement[] = paragraph.paragraphFormat.buildPPrChildren({ numPr });
    return children.concat(rest.filter((element: OpenXmlElement): boolean => !isWml(element, 'pPrChange')));
}

/**
 * @param {Paragraph} left - A paragraph.
 * @param {Paragraph} right - A paragraph of another document.
 * @param {WordDocument} leftDocument - The document of the first paragraph.
 * @param {WordDocument} rightDocument - The document of the second paragraph.
 * @returns {boolean} True when both paragraphs have the same paragraph formatting. Styles are the same when their names
 * are, whatever their identifiers (DocIO `CompareParagraphFormat`).
 * @private
 */
export function paragraphFormatsEqual(left: Paragraph, right: Paragraph, leftDocument: WordDocument,
                                      rightDocument: WordDocument): boolean {
    return comparable(left, leftDocument) === comparable(right, rightDocument);
}

/**
 * @param {Paragraph} paragraph - A paragraph.
 * @param {WordDocument} document - Its document.
 * @returns {string} The formatting the paragraph states, with its style given by name.
 * @private
 */
function comparable(paragraph: Paragraph, document: WordDocument): string {
    const styleId: string | undefined = paragraph.styleId;
    const style: DocxStyle | undefined = styleId === undefined ? undefined : stylesFor(document).getStyle(styleId);
    const name: string = styleKey((style && style.name) || styleId || 'Normal');
    return name + serializeAll(stating(paragraphFormattingChildren(paragraph))
        .filter((element: OpenXmlElement): boolean => !isWml(element, 'pStyle')));
}

/** The names of the built-in styles that documents spell with either case. */
const BUILT_IN_NAME: RegExp = /^(normal|(heading|toc|index) [1-9]|header|footer|caption|title|subtitle|hyperlink|list paragraph)$/i;

/**
 * @param {string} name - A style name.
 * @returns {string} The name styles are matched by: a built-in name in lower case (DocIO reads built-in names as one).
 * @private
 */
export function styleKey(name: string): string {
    return BUILT_IN_NAME.test(name) ? name.toLowerCase() : name;
}

/** The paragraph properties that only hold other properties, so that an empty one states nothing. */
const CONTAINER_PROPERTIES: ReadonlyArray<string> = ['pBdr', 'spacing', 'ind', 'tabs', 'numPr'];

/**
 * @param {OpenXmlElement[]} children - Paragraph formatting children.
 * @returns {OpenXmlElement[]} The children that state something: an empty container states no property (DocIO compares
 * the properties, not the elements).
 * @private
 */
export function stating(children: OpenXmlElement[]): OpenXmlElement[] {
    return children.filter((element: OpenXmlElement): boolean => element.attributes.length > 0 ||
        elementChildren(element).length > 0 || !CONTAINER_PROPERTIES.some((name: string): boolean => isWml(element, name)));
}

/** The paragraph properties that are either on or off. */
const ON_OFF_PROPERTIES: ReadonlyArray<string> = ['keepNext', 'keepLines', 'pageBreakBefore', 'widowControl',
    'contextualSpacing', 'suppressAutoHyphens', 'suppressLineNumbers', 'mirrorIndents', 'bidi'];

/**
 * DocIO records no change of formatting for a paragraph holding a field that stays: it compares such a paragraph
 * twice, so the recorded previous value of a property is the new one. Only a property that the revised paragraph
 * no longer states shows a previous value, which is the default of the property and not the original value.
 *
 * @param {OpenXmlElement[]} original - The formatting children of the paragraph before the revised ones were taken.
 * @param {OpenXmlElement[]} current - The formatting children of the paragraph afterwards.
 * @param {DocDefaults | undefined} defaults - The document defaults.
 * @returns {OpenXmlElement[] | undefined} The previous formatting to record, or undefined to record no change.
 * @private
 */
export function previousOfFieldParagraph(original: OpenXmlElement[], current: OpenXmlElement[],
                                         defaults: DocDefaults | undefined): OpenXmlElement[] | undefined {
    const previous: OpenXmlElement[] = [];
    let removed: boolean = false;
    for (const element of original) {
        const stated: OpenXmlElement | undefined = stating(current).filter((child: OpenXmlElement): boolean =>
            child.localName === element.localName)[0];
        if (stated !== undefined) {
            previous.push(stated);
            continue;
        }
        const unstated: OpenXmlElement | undefined = defaultOf(element, defaults);
        if (unstated !== undefined) {
            previous.push(unstated);
            removed = true;
        }
    }
    return removed ? previous : undefined;
}

/**
 * @param {OpenXmlElement | undefined} element - An element.
 * @param {string} name - A local name.
 * @returns {OpenXmlElement | undefined} The child element of that name, when there is one.
 * @private
 */
function childNamed(element: OpenXmlElement | undefined, name: string): OpenXmlElement | undefined {
    return element === undefined ? undefined :
        elementChildren(element).filter((child: OpenXmlElement): boolean => isWml(child, name))[0];
}

/**
 * @param {OpenXmlElement} element - A paragraph property.
 * @param {DocDefaults | undefined} defaults - The document defaults.
 * @returns {OpenXmlElement | undefined} The element stating the default of the property, when it has one here.
 * @private
 */
function defaultOf(element: OpenXmlElement, defaults: DocDefaults | undefined): OpenXmlElement | undefined {
    const name: string = element.localName;
    if (name === 'jc') {
        return wmlElement(name, { attributes: [wmlAttr('val', 'left')] });
    }
    if (ON_OFF_PROPERTIES.indexOf(name) >= 0) {
        return wmlElement(name, { attributes: [wmlAttr('val', '0')] });
    }
    if (name === 'pBdr') {
        return wmlElement(name, {});
    }
    if (name !== 'ind' && name !== 'spacing') {
        return undefined;
    }
    const inherited: OpenXmlElement | undefined = childNamed(childNamed(defaults && defaults.pPrDefault(), 'pPr'), name);
    return wmlElement(name, {
        attributes: element.attributes.map((attribute: OpenXmlAttribute): OpenXmlAttribute => {
            const local: string = attribute.localName;
            const stated: OpenXmlAttribute | undefined = inherited === undefined ? undefined :
                inherited.attributes.filter((other: OpenXmlAttribute): boolean => other.localName === local)[0];
            return wmlAttr(local, stated === undefined ? '0' : stated.value);
        })
    });
}
