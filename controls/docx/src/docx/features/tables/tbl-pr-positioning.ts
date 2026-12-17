/**
 * `w:tblpPr` read/write helpers for floating table position.
 *
 * Citations: ECMA-376 CT_TblPPr; Transitional wml.xsd.
 *
 * @private
 */
import { elementChildren, isWml, wmlAttr, wmlElement } from '../document/wml';
import { OpenXmlElement, OpenXmlAttribute } from '../../core/xml/index';
import {
    emptyPropsToUndefined,
    parseDecimalVal,
    pointToTwips,
    twipsToPoint,
    upsertPropChild,
    wmlAttrVal
} from './tbl-pr';
import { TableHorizontalOrigin, TableVerticalOrigin } from './format';
import { HorizontalAlignment, VerticalAlignment } from '../images/layout-types';

/**
 * Internal bag for floating table position (public units: points).
 *
 * @private
 */
export interface TablePositioningBag {
    readonly horizontalPosition?: number;
    readonly verticalPosition?: number;
    readonly horizontalOrigin?: TableHorizontalOrigin;
    readonly verticalOrigin?: TableVerticalOrigin;
    readonly horizontalAlignment?: HorizontalAlignment;
    readonly verticalAlignment?: VerticalAlignment;
    readonly distanceFromTop?: number;
    readonly distanceFromBottom?: number;
    readonly distanceFromLeft?: number;
    readonly distanceFromRight?: number;
    /** `false` when `w:tblOverlap` is `never`; `true` removes the element. */
    readonly allowOverlap?: boolean;
    /** Unmodeled attributes preserved on rewrite. */
    readonly unknownAttributes?: ReadonlyArray<OpenXmlAttribute>;
}

const KNOWN_ATTRS: { [local: string]: true } = {
    leftFromText: true,
    rightFromText: true,
    topFromText: true,
    bottomFromText: true,
    vertAnchor: true,
    horzAnchor: true,
    tblpX: true,
    tblpY: true,
    tblpXSpec: true,
    tblpYSpec: true
};

function findWmlChild(parent: OpenXmlElement, localName: string): OpenXmlElement | undefined {
    for (const child of elementChildren(parent)) {
        if (isWml(child, localName)) {
            return child;
        }
    }
    return undefined;
}

// Port of DocxTableRelationParser.ParseTableHorizontalRelation: `page` / `margin` map
// directly; every other present value (including `text`) is Column.
function parseHorzAnchor(raw: string | undefined): TableHorizontalOrigin | undefined {
    if (raw === undefined || raw.length === 0) {
        return undefined;
    }
    if (raw === 'page') {
        return TableHorizontalOrigin.Page;
    }
    if (raw === 'margin') {
        return TableHorizontalOrigin.Margin;
    }
    return TableHorizontalOrigin.Column;
}

// Port of DocxTableRelationParser.ParseTableVerticalRelation: `page` -> Page,
// `text` -> Paragraph, every other present value -> Margin.
function parseVertAnchor(raw: string | undefined): TableVerticalOrigin | undefined {
    if (raw === undefined || raw.length === 0) {
        return undefined;
    }
    if (raw === 'page') {
        return TableVerticalOrigin.Page;
    }
    if (raw === 'text') {
        return TableVerticalOrigin.Paragraph;
    }
    return TableVerticalOrigin.Margin;
}

// tblpXSpec / tblpYSpec tokens that are written (.NET writes none for Left / None).
const XSPEC_WIRE: ReadonlyArray<HorizontalAlignment> = [
    HorizontalAlignment.Center,
    HorizontalAlignment.Right,
    HorizontalAlignment.Inside,
    HorizontalAlignment.Outside
];
const YSPEC_WIRE: ReadonlyArray<VerticalAlignment> = [
    VerticalAlignment.Top,
    VerticalAlignment.Center,
    VerticalAlignment.Bottom,
    VerticalAlignment.Inside,
    VerticalAlignment.Outside
];

// Port of ParseTableHorizontalPosition (unknown present value -> Left).
function parseXSpec(raw: string | undefined): HorizontalAlignment | undefined {
    if (raw === undefined || raw.length === 0) {
        return undefined;
    }
    if (raw === 'center') {
        return HorizontalAlignment.Center;
    }
    if (raw === 'right') {
        return HorizontalAlignment.Right;
    }
    if (raw === 'inside') {
        return HorizontalAlignment.Inside;
    }
    if (raw === 'outside') {
        return HorizontalAlignment.Outside;
    }
    return HorizontalAlignment.Left;
}

// Port of ParseTableVerticalPosition (unknown present value -> None).
function parseYSpec(raw: string | undefined): VerticalAlignment | undefined {
    if (raw === undefined || raw.length === 0) {
        return undefined;
    }
    if (raw === 'top') {
        return VerticalAlignment.Top;
    }
    if (raw === 'center') {
        return VerticalAlignment.Center;
    }
    if (raw === 'bottom') {
        return VerticalAlignment.Bottom;
    }
    if (raw === 'inside') {
        return VerticalAlignment.Inside;
    }
    if (raw === 'outside') {
        return VerticalAlignment.Outside;
    }
    return VerticalAlignment.None;
}

// Port of SerializeTableHorizRelation (Column is written as `text`).
function horzAnchorWire(origin: TableHorizontalOrigin): string {
    return origin === TableHorizontalOrigin.Column ? 'text' : origin;
}

// Port of SerializeTableVertRelation (Paragraph is written as `text`).
function vertAnchorWire(origin: TableVerticalOrigin): string {
    return origin === TableVerticalOrigin.Paragraph ? 'text' : origin;
}

function twipAttrPoints(el: OpenXmlElement, localName: string): number | undefined {
    const raw: string = wmlAttrVal(el, localName);
    const n: number = parseDecimalVal(raw);
    return n !== undefined ? twipsToPoint(n) : undefined;
}

// Port of DocxTableParser `tblOverlap`: only `never` is honored (AllowOverlap = false); other values keep the default.
function readAllowOverlap(tblPr: OpenXmlElement): boolean | undefined {
    const overlap: OpenXmlElement = findWmlChild(tblPr, 'tblOverlap');
    if (overlap === undefined) {
        return undefined;
    }
    const val: string = wmlAttrVal(overlap, 'val');
    return val !== undefined && val.toLowerCase() === 'never' ? false : undefined;
}

// Port of SerializeTableFormat: `tblOverlap=never` is written right after `tblpPr` only when AllowOverlap is false.
function writeAllowOverlap(tblPr: OpenXmlElement, allowOverlap: boolean | undefined): OpenXmlElement {
    if (allowOverlap === undefined) {
        return tblPr;
    }
    const children: OpenXmlElement[] = elementChildren(tblPr).filter((child: OpenXmlElement) => !isWml(child, 'tblOverlap'));
    if (!allowOverlap) {
        let insertAt: number = 0;
        for (let i: number = 0; i < children.length; i++) {
            if (isWml(children[i as number], 'tblStyle') || isWml(children[i as number], 'tblpPr')) {
                insertAt = i + 1;
            }
        }
        children.splice(insertAt, 0, wmlElement('tblOverlap', { attributes: [wmlAttr('val', 'never')] }));
    }
    return wmlElement('tblPr', {
        attributes: tblPr.attributes,
        namespaceDeclarations: tblPr.namespaceDeclarations,
        children
    });
}

/**
 * @param {OpenXmlElement} tblPr - The tbl pr.
 * @returns {TablePositioningBag | undefined} The result.
 * @private
 */
export function readTablePositioning(tblPr: OpenXmlElement): TablePositioningBag | undefined {
    const el: OpenXmlElement = findWmlChild(tblPr, 'tblpPr');
    if (el === undefined) {
        return undefined;
    }
    const unknown: OpenXmlAttribute[] = [];
    for (const a of el.attributes) {
        if (KNOWN_ATTRS[a.localName] !== true) {
            unknown.push(a);
        }
    }
    const bag: TablePositioningBag = {
        horizontalPosition: twipAttrPoints(el, 'tblpX'),
        verticalPosition: twipAttrPoints(el, 'tblpY'),
        horizontalOrigin: parseHorzAnchor(wmlAttrVal(el, 'horzAnchor')),
        verticalOrigin: parseVertAnchor(wmlAttrVal(el, 'vertAnchor')),
        horizontalAlignment: parseXSpec(wmlAttrVal(el, 'tblpXSpec')),
        verticalAlignment: parseYSpec(wmlAttrVal(el, 'tblpYSpec')),
        distanceFromTop: twipAttrPoints(el, 'topFromText'),
        distanceFromBottom: twipAttrPoints(el, 'bottomFromText'),
        distanceFromLeft: twipAttrPoints(el, 'leftFromText'),
        distanceFromRight: twipAttrPoints(el, 'rightFromText'),
        allowOverlap: readAllowOverlap(tblPr),
        ...(unknown.length > 0 ? { unknownAttributes: unknown } : {})
    };
    return bag;
}

function pushTwip(attrs: OpenXmlAttribute[], localName: string, points: number | undefined): void {
    if (points === undefined) {
        return;
    }
    attrs.push(wmlAttr(localName, String(pointToTwips(points))));
}

/**
 * @param {OpenXmlElement} tblPr - The tbl pr.
 * @param {TablePositioningBag | undefined} bag - The bag.
 * @returns {OpenXmlElement} The result.
 * @private
 */
export function writeTablePositioning(
    tblPr: OpenXmlElement,
    bag: TablePositioningBag | undefined
): OpenXmlElement {
    if (bag === undefined) {
        return upsertPropChild(upsertPropChild(tblPr, 'tblPr', 'tblpPr', undefined), 'tblPr', 'tblOverlap', undefined);
    }
    const existing: OpenXmlElement = findWmlChild(tblPr, 'tblpPr');
    const attrs: OpenXmlAttribute[] = [];
    pushTwip(attrs, 'leftFromText', bag.distanceFromLeft);
    pushTwip(attrs, 'rightFromText', bag.distanceFromRight);
    pushTwip(attrs, 'topFromText', bag.distanceFromTop);
    pushTwip(attrs, 'bottomFromText', bag.distanceFromBottom);
    if (bag.verticalOrigin !== undefined) {
        attrs.push(wmlAttr('vertAnchor', vertAnchorWire(bag.verticalOrigin)));
    }
    if (bag.horizontalOrigin !== undefined) {
        attrs.push(wmlAttr('horzAnchor', horzAnchorWire(bag.horizontalOrigin)));
    }
    // .NET keeps the absolute alignment and the numeric offset in one field, so the
    // serializer writes tblpXSpec when the alignment is not Left and tblpX otherwise.
    const xSpec: string = bag.horizontalAlignment !== undefined && XSPEC_WIRE.indexOf(bag.horizontalAlignment) >= 0
        ? bag.horizontalAlignment : undefined;
    if (xSpec !== undefined) {
        attrs.push(wmlAttr('tblpXSpec', xSpec));
    } else {
        pushTwip(attrs, 'tblpX', bag.horizontalPosition);
    }
    const ySpec: string = bag.verticalAlignment !== undefined && YSPEC_WIRE.indexOf(bag.verticalAlignment) >= 0
        ? bag.verticalAlignment : undefined;
    if (ySpec !== undefined) {
        attrs.push(wmlAttr('tblpYSpec', ySpec));
    } else {
        pushTwip(attrs, 'tblpY', bag.verticalPosition);
    }

    // Preserve unknown attributes from the existing element and bag.
    const seen: { [k: string]: true } = {};
    for (const attribute of attrs) {
        seen[attribute.localName] = true;
    }
    const preserveFrom: ReadonlyArray<OpenXmlAttribute> = bag.unknownAttributes !== undefined
        ? bag.unknownAttributes
        : existing !== undefined
            ? existing.attributes
            : [];
    for (const a of preserveFrom) {
        if (KNOWN_ATTRS[a.localName] === true) {
            continue;
        }
        if (seen[a.localName] === true) {
            continue;
        }
        attrs.push(a);
        seen[a.localName] = true;
    }

    const element: OpenXmlElement = wmlElement('tblpPr', {
        attributes: attrs,
        namespaceDeclarations: existing !== undefined ? existing.namespaceDeclarations : undefined,
        children: existing !== undefined ? elementChildren(existing) : undefined
    });
    const next: OpenXmlElement = writeAllowOverlap(upsertPropChild(tblPr, 'tblPr', 'tblpPr', element), bag.allowOverlap);
    return emptyPropsToUndefined(next) !== undefined ? next : tblPr;
}
