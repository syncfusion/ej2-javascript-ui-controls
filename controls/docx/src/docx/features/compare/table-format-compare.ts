import { OpenXmlAttribute, OpenXmlChild, OpenXmlElement, serializeXml } from '../../core/xml/index';
import { isWml, wmlElement } from '../document/wml';
import { RevisionStamp } from './revision-marks';

/**
 * The property containers of a table that are compared, and the elements that belong to the container's own
 * revision marks rather than to its formatting.
 *
 * @private
 */
export type TableContainer = 'tblPr' | 'tblPrEx' | 'trPr' | 'tcPr';

const MARKS: { [container: string]: string[] } = {
    tblPr: ['tblPrChange'],
    tblPrEx: ['tblPrExChange'],
    trPr: ['ins', 'del', 'trPrChange'],
    tcPr: ['cellIns', 'cellDel', 'cellMerge', 'tcPrChange']
};

/**
 * The formatting children of a property container (its revision marks left out).
 *
 * @param {OpenXmlElement | undefined} element - The container.
 * @param {TableContainer} container - Which container it is.
 * @returns {OpenXmlElement[]} The formatting children.
 * @private
 */
function formattingOf(element: OpenXmlElement | undefined, container: TableContainer): OpenXmlElement[] {
    if (element === undefined) {
        return [];
    }
    const marks: string[] = MARKS[container as string] as string[];
    return element.children.filter((child: OpenXmlChild): child is OpenXmlElement =>
        child.kind === 'element' && !marks.some((name: string): boolean => isWml(child, name)));
}

/**
 * The own revision marks of a property container (row and cell insertions and deletions).
 *
 * @param {OpenXmlElement | undefined} element - The container.
 * @param {TableContainer} container - Which container it is.
 * @returns {OpenXmlElement[]} The marks that stay when the formatting changes.
 * @private
 */
function marksOf(element: OpenXmlElement | undefined, container: TableContainer): OpenXmlElement[] {
    if (element === undefined) {
        return [];
    }
    const marks: string[] = (MARKS[container as string] as string[]).filter((name: string): boolean => !/Change$/.test(name));
    return element.children.filter((child: OpenXmlChild): child is OpenXmlElement =>
        child.kind === 'element' && marks.some((name: string): boolean => isWml(child, name)));
}

/** Containers that say nothing when the revised side lists them empty. */
const CONTAINERS: string[] = ['tcMar', 'tblCellMar', 'tcBorders', 'tblBorders'];

/** Table properties that describe a table without formatting it. */
const DESCRIPTIONS: string[] = ['tblCaption', 'tblDescription', 'tblLook', 'cnfStyle'];

/**
 * Whether two lists of property elements look the same.
 *
 * @param {OpenXmlElement[]} left - The original properties.
 * @param {OpenXmlElement[]} right - The revised properties.
 * @returns {boolean} True when the revised ones change nothing.
 * @private
 */
function sameFormatting(left: OpenXmlElement[], right: OpenXmlElement[]): boolean {
    const unstated: string[] = right.filter((element: OpenXmlElement): boolean =>
        CONTAINERS.some((name: string): boolean => isWml(element, name)) && element.children.length === 0)
        .map((element: OpenXmlElement): string => element.localName);
    const written: (list: OpenXmlElement[]) => string = (list: OpenXmlElement[]): string => list
        .filter((element: OpenXmlElement): boolean => unstated.indexOf(element.localName) < 0 &&
            DESCRIPTIONS.indexOf(element.localName) < 0 && !isDefault(element))
        .map((element: OpenXmlElement): string => serializeXml(canonical(element))).sort().join('');
    return written(left) === written(right);
}

/**
 * The value of an attribute of an element, by local name.
 *
 * @param {OpenXmlElement} element - The element.
 * @param {string} name - The local name.
 * @returns {string | undefined} The value.
 * @private
 */
function valueOf(element: OpenXmlElement, name: string): string | undefined {
    return element.attributes.filter((attribute: OpenXmlAttribute): boolean => attribute.localName === name)
        .map((attribute: OpenXmlAttribute): string => attribute.value)[0];
}

/**
 * A property written one way only: a clear shading pattern, a black or automatic border colour and a zero top or
 * bottom margin are left out, which is what their absence means.
 *
 * @param {OpenXmlElement} element - The property.
 * @returns {OpenXmlElement} The property to compare.
 * @private
 */
function canonical(element: OpenXmlElement): OpenXmlElement {
    if (isWml(element, 'shd')) {
        // A shading without a pattern is a clear one, and a colour may be written in either letter case. Shading that is
        // stated differs from none at all (DocIO).
        return {
            ...element,
            attributes: element.attributes
                .filter((attribute: OpenXmlAttribute): boolean => attribute.localName !== 'val' || attribute.value !== 'clear')
                .map((attribute: OpenXmlAttribute): OpenXmlAttribute => attribute.localName === 'fill' || attribute.localName === 'color' ?
                    { ...attribute, value: attribute.value.toUpperCase() } : attribute)
        };
    }
    if (isWml(element, 'trHeight')) {
        // DocIO compares the height of a row, not whether it is exact or a minimum.
        return { ...element, attributes: element.attributes.filter((attribute: OpenXmlAttribute): boolean => attribute.localName !== 'hRule') };
    }
    const borders: boolean = isWml(element, 'tblBorders') || isWml(element, 'tcBorders');
    const margins: boolean = isWml(element, 'tcMar') || isWml(element, 'tblCellMar');
    if (!borders && !margins) {
        return element;
    }
    const children: OpenXmlChild[] = [];
    for (const child of element.children) {
        if (child.kind !== 'element') {
            continue;
        }
        // A negative margin is one DocIO reads as not stated.
        if (margins && (child.localName === 'top' || child.localName === 'bottom') &&
            (valueOf(child, 'w') === '0' || valueOf(child, 'w') === '-1')) {
            continue;
        }
        children.push(borders ? {
            ...child, attributes: child.attributes.filter((attribute: OpenXmlAttribute): boolean =>
                attribute.localName !== 'color' || (attribute.value !== 'auto' && attribute.value !== '000000'))
        } : child);
    }
    return { ...element, children };
}

/**
 * Whether a property only states its default: top alignment.
 *
 * @param {OpenXmlElement} element - The property.
 * @returns {boolean} True when leaving it out looks the same.
 * @private
 */
function isDefault(element: OpenXmlElement): boolean {
    return isWml(element, 'vAlign') && valueOf(element, 'val') === 'top';
}

/**
 * Gives a table, row or cell the properties of its revised counterpart (DocIO `CompareTableFormat`,
 * `CompareRowFormat`, `CompareCellFormat`).
 *
 * @param {OpenXmlElement | undefined} original - The original `w:tblPr`, `w:trPr` or `w:tcPr`.
 * @param {OpenXmlElement | undefined} revised - The revised one.
 * @param {TableContainer} container - Which container it is.
 * @param {RevisionStamp | undefined} stamp - The stamp of the format change to record, or `undefined` to record none.
 * @param {boolean} recordSame - Whether to record the change even when the formatting is the same.
 * @returns {OpenXmlElement | undefined} The new container, or `undefined` when nothing changes.
 * @private
 */
export function adoptTableProperties(original: OpenXmlElement | undefined, revised: OpenXmlElement | undefined,
                                     container: TableContainer, stamp: RevisionStamp | undefined,
                                     recordSame: boolean = false): OpenXmlElement | undefined {
    const before: OpenXmlElement[] = formattingOf(original, container);
    const after: OpenXmlElement[] = formattingOf(revised, container);
    if (sameFormatting(before, after) && !(recordSame && stamp !== undefined)) {
        return undefined;
    }
    const children: OpenXmlElement[] = after.concat(marksOf(original, container));
    if (stamp !== undefined) {
        children.push(wmlElement(container + 'Change', {
            attributes: stamp.attributes(),
            children: [wmlElement(container, { children: before })]
        }));
    }
    return wmlElement(container, { children });
}

/** The table properties a row may override (CT_TblPrExBase, without width and look), in schema order. */
const EXCEPTIONS: string[] = ['jc', 'tblCellSpacing', 'tblInd', 'tblBorders', 'shd', 'tblLayout', 'tblCellMar'];

/** The sides of the exception containers that are merged side by side, in schema order. */
const SIDES: string[] = ['top', 'start', 'left', 'bottom', 'end', 'right', 'insideH', 'insideV'];

/**
 * The child of a container with one of the given names.
 *
 * @param {OpenXmlElement[]} children - The children.
 * @param {string} name - The local name.
 * @returns {OpenXmlElement | undefined} The child, if any.
 * @private
 */
function named(children: OpenXmlElement[], name: string): OpenXmlElement | undefined {
    return children.filter((child: OpenXmlElement): boolean => isWml(child, name))[0];
}

/**
 * The property exceptions of a deleted row whose table takes new properties: the original table properties, with the
 * row's own exceptions over them, so the row keeps its original look (DocIO writes its whole row format).
 *
 * @param {OpenXmlElement | undefined} tblPr - The original `w:tblPr`.
 * @param {OpenXmlElement} tblPrEx - The row's `w:tblPrEx`.
 * @returns {OpenXmlElement} The new `w:tblPrEx`.
 * @private
 */
export function keepTableProperties(tblPr: OpenXmlElement | undefined, tblPrEx: OpenXmlElement): OpenXmlElement {
    const table: OpenXmlElement[] = formattingOf(tblPr, 'tblPr');
    const own: OpenXmlElement[] = formattingOf(tblPrEx, 'tblPr');
    const children: OpenXmlElement[] = [];
    for (const name of EXCEPTIONS) {
        const base: OpenXmlElement | undefined = named(table, name);
        const override: OpenXmlElement | undefined = named(own, name);
        if (base !== undefined && override !== undefined && (name === 'tblBorders' || name === 'tblCellMar')) {
            const overrides: OpenXmlElement[] = formattingOf(override, 'tblPr');
            const baseSides: OpenXmlElement[] = formattingOf(base, 'tblPr');
            const sides: OpenXmlElement[] = [];
            for (const side of SIDES) {
                const merged: OpenXmlElement | undefined = named(overrides, side) || named(baseSides, side);
                if (merged !== undefined) {
                    sides.push(merged);
                }
            }
            children.push(wmlElement(name, { children: sides }));
        } else {
            const kept: OpenXmlElement | undefined = override || base;
            if (kept !== undefined) {
                children.push(kept);
            }
        }
    }
    const others: OpenXmlElement[] = own.filter((child: OpenXmlElement): boolean =>
        !EXCEPTIONS.some((name: string): boolean => isWml(child, name)));
    const width: OpenXmlElement | undefined = named(others, 'tblW');
    const rest: OpenXmlElement[] = others.filter((child: OpenXmlElement): boolean => child !== width);
    return wmlElement('tblPrEx', { children: (width === undefined ? [] : [width]).concat(children, rest) });
}
