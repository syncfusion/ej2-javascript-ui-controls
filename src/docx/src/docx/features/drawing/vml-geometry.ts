/**
 * VML geometry identification: maps a legacy `w:pict` shape to an `ST_ShapeType` token (the value behind
 * `AutoShapeType`). Pure functions over residual elements.
 *
 * Sources, in order: the VML primitive element (`v:rect`, `v:roundrect`, `v:oval`, `v:line`, `v:arc`), the
 * Office shape type (`o:spt`) of the referenced `v:shapetype` or, when the definition is not in the package
 * part, of the built-in `_x0000_tNNN` id Word writes, and finally the presence of custom path data.
 * Names, sizes and colors are never consulted.
 *
 * @private
 */
import { OpenXmlAttribute, OpenXmlElement } from '../../core/xml/model';
import { VML_NS } from './host-codec';

const O_NS: string = 'urn:schemas-microsoft-com:office:office';

/** Result of resolving VML geometry: a preset token, custom geometry, or not identifiable. */
export type VmlGeometry = { kind: 'preset'; token: string } | { kind: 'custom' } | { kind: 'unknown' };

const PRIMITIVE_TOKENS: { [name: string]: string } = {
    rect: 'rect',
    roundrect: 'roundRect',
    oval: 'ellipse',
    line: 'line',
    arc: 'arc'
};

/**
 * Office shape type (`o:spt`, MSOSPT) to `ST_ShapeType`. Types without a DrawingML preset (WordArt text
 * shapes, thick arrow, host control) are absent and resolve as unknown.
 */
const SPT_TOKENS: { [spt: number]: string } = {
    1: 'rect', 2: 'roundRect', 3: 'ellipse', 4: 'diamond', 5: 'triangle', 6: 'rtTriangle', 7: 'parallelogram',
    8: 'trapezoid', 9: 'hexagon', 10: 'octagon', 11: 'plus', 12: 'star5', 13: 'rightArrow', 15: 'homePlate',
    16: 'cube', 17: 'wedgeRoundRectCallout', 19: 'arc', 20: 'line', 21: 'plaque', 22: 'can', 23: 'donut',
    32: 'straightConnector1', 33: 'bentConnector2', 34: 'bentConnector3', 35: 'bentConnector4', 36: 'bentConnector5',
    37: 'curvedConnector2', 38: 'curvedConnector3', 39: 'curvedConnector4', 40: 'curvedConnector5',
    41: 'callout1', 42: 'callout2', 43: 'callout3', 44: 'accentCallout1', 45: 'accentCallout2', 46: 'accentCallout3',
    47: 'borderCallout1', 48: 'borderCallout2', 49: 'borderCallout3',
    50: 'accentBorderCallout1', 51: 'accentBorderCallout2', 52: 'accentBorderCallout3',
    53: 'ribbon', 54: 'ribbon2', 55: 'chevron', 56: 'pentagon', 57: 'noSmoking', 58: 'star8', 59: 'star16', 60: 'star32',
    61: 'wedgeRectCallout', 62: 'wedgeRoundRectCallout', 63: 'wedgeEllipseCallout', 64: 'wave', 65: 'foldedCorner',
    66: 'leftArrow', 67: 'downArrow', 68: 'upArrow', 69: 'leftRightArrow', 70: 'upDownArrow',
    71: 'irregularSeal1', 72: 'irregularSeal2', 73: 'lightningBolt', 74: 'heart', 75: 'frame', 76: 'quadArrow',
    77: 'leftArrowCallout', 78: 'rightArrowCallout', 79: 'upArrowCallout', 80: 'downArrowCallout',
    81: 'leftRightArrowCallout', 82: 'upDownArrowCallout', 83: 'quadArrowCallout', 84: 'bevel',
    85: 'leftBracket', 86: 'rightBracket', 87: 'leftBrace', 88: 'rightBrace', 89: 'leftUpArrow', 90: 'bentUpArrow',
    91: 'bentArrow', 92: 'star24', 93: 'stripedRightArrow', 94: 'notchedRightArrow', 95: 'blockArc', 96: 'smileyFace',
    97: 'verticalScroll', 98: 'horizontalScroll', 99: 'circularArrow', 101: 'uturnArrow', 102: 'curvedRightArrow',
    103: 'curvedLeftArrow', 104: 'curvedUpArrow', 105: 'curvedDownArrow', 106: 'cloudCallout',
    107: 'ellipseRibbon', 108: 'ellipseRibbon2',
    109: 'flowChartProcess', 110: 'flowChartDecision', 111: 'flowChartInputOutput', 112: 'flowChartPredefinedProcess',
    113: 'flowChartInternalStorage', 114: 'flowChartDocument', 115: 'flowChartMultidocument', 116: 'flowChartTerminator',
    117: 'flowChartPreparation', 118: 'flowChartManualInput', 119: 'flowChartManualOperation', 120: 'flowChartConnector',
    121: 'flowChartOffpageConnector', 122: 'flowChartPunchedCard', 123: 'flowChartPunchedTape',
    124: 'flowChartSummingJunction', 125: 'flowChartOr', 126: 'flowChartCollate', 127: 'flowChartSort',
    128: 'flowChartExtract', 129: 'flowChartMerge', 130: 'flowChartOfflineStorage', 131: 'flowChartOnlineStorage',
    132: 'flowChartMagneticTape', 133: 'flowChartMagneticDisk', 134: 'flowChartMagneticDrum', 135: 'flowChartDisplay',
    136: 'flowChartDelay', 183: 'sun', 184: 'moon', 185: 'bracketPair', 186: 'bracePair', 187: 'star4', 188: 'doubleWave',
    189: 'actionButtonBlank', 190: 'actionButtonHome', 191: 'actionButtonHelp', 192: 'actionButtonInformation',
    193: 'actionButtonForwardNext', 194: 'actionButtonBackPrevious', 195: 'actionButtonEnd',
    196: 'actionButtonBeginning', 197: 'actionButtonReturn', 198: 'actionButtonDocument', 199: 'actionButtonSound',
    200: 'actionButtonMovie',
    202: 'rect'
};

const SPT_TOKEN_MAP: Map<number, string> = new Map<number, string>(
    // The keys come from the constant table above, never from document input.
    // eslint-disable-next-line security/detect-object-injection
    Object.keys(SPT_TOKENS).map((key: string): [number, string] => [Number(key), SPT_TOKENS[Number(key)]]));

function attrOf(el: OpenXmlElement, namespaceUri: string, name: string): string | undefined {
    const found: OpenXmlAttribute | undefined = el.attributes.find(
        (a: OpenXmlAttribute) => a.namespaceUri === namespaceUri && a.localName === name);
    return found === undefined ? undefined : found.value;
}

function vmlElements(root: OpenXmlElement, names: ReadonlyArray<string>, out: OpenXmlElement[]): OpenXmlElement[] {
    if (root.namespaceUri === VML_NS && names.indexOf(root.localName) >= 0) {
        out.push(root);
    }
    for (const child of root.children) {
        if (child.kind === 'element') {
            vmlElements(child, names, out);
        }
    }
    return out;
}

function sptToResult(spt: number | undefined): VmlGeometry | undefined {
    if (spt === undefined || isNaN(spt)) {
        return undefined;
    }
    const token: string | undefined = SPT_TOKEN_MAP.get(spt);
    return token === undefined ? undefined : { kind: 'preset', token };
}

function resolveGenericShape(root: OpenXmlElement, shape: OpenXmlElement): VmlGeometry {
    if (vmlElements(shape, ['imagedata'], []).length > 0) {
        return { kind: 'unknown' };
    }
    const direct: string | undefined = attrOf(shape, O_NS, 'spt');
    const fromDirect: VmlGeometry | undefined = direct === undefined ? undefined : sptToResult(parseInt(direct, 10));
    if (fromDirect !== undefined) {
        return fromDirect;
    }
    const ref: string | undefined = attrOf(shape, '', 'type');
    if (ref !== undefined) {
        const id: string = ref.charAt(0) === '#' ? ref.substring(1) : ref;
        const definition: OpenXmlElement | undefined = vmlElements(root, ['shapetype'], [])
            .find((t: OpenXmlElement) => attrOf(t, '', 'id') === id);
        if (definition !== undefined) {
            const spt: string | undefined = attrOf(definition, O_NS, 'spt');
            const resolved: VmlGeometry | undefined = spt === undefined ? undefined : sptToResult(parseInt(spt, 10));
            if (resolved !== undefined) {
                return resolved;
            }
            return attrOf(definition, '', 'path') !== undefined ? { kind: 'custom' } : { kind: 'unknown' };
        }
        const builtIn: RegExpExecArray | null = /^_x0000_t(\d+)$/.exec(id);
        if (builtIn !== null) {
            return sptToResult(parseInt(builtIn[1], 10)) || { kind: 'unknown' };
        }
        return { kind: 'unknown' };
    }
    return attrOf(shape, '', 'path') !== undefined ? { kind: 'custom' } : { kind: 'unknown' };
}

/**
 * Resolves the geometry of the first VML shape under a `w:pict` host.
 *
 * @param {OpenXmlElement} root - The `w:pict` residual.
 * @returns {VmlGeometry} The preset token, custom geometry, or unknown (groups, pictures, unrecognized).
 * @private
 */
export function resolveVmlGeometry(root: OpenXmlElement): VmlGeometry {
    if (vmlElements(root, ['group'], []).length > 0) {
        return { kind: 'unknown' };
    }
    const shape: OpenXmlElement | undefined = vmlElements(root, ['rect', 'roundrect', 'oval', 'line', 'arc', 'curve', 'polyline', 'shape'], [])[0];
    if (shape === undefined) {
        return { kind: 'unknown' };
    }
    if (vmlElements(shape, ['imagedata'], []).length > 0) {
        return { kind: 'unknown' };
    }
    const primitive: string | undefined = PRIMITIVE_TOKENS[shape.localName];
    if (primitive !== undefined) {
        return { kind: 'preset', token: primitive };
    }
    if (shape.localName === 'curve' || shape.localName === 'polyline') {
        return { kind: 'custom' };
    }
    return resolveGenericShape(root, shape);
}
