/**
 * Builds the {@link DrawingShapeInit} behind the public `new Shape(document)`, `new TextBox(document)` and
 * `new GroupShape(document)` constructors. It reuses the authoring encoders of `appendShape` / `appendGroup`,
 * so a constructed shape serializes exactly like an appended one, without being placed in a paragraph.
 *
 * @private
 */
import { Emus, pointToCoordinateEmus, pointToEmus, emuToPoint } from '../document/length';
import { WordDocument } from '../document/document';
import { DocxError } from '../../core/errors/docx-error';
import { TextWrappingStyle } from '../images/layout-types';
import { OpenXmlElement } from '../../core/xml/model';
import { encodeAuthoredDrawingShape, encodeAuthoredGroup } from './host-codec';
import { AutoShapeType } from './shape-types';
import { ANCHOR_DEFAULT_SIDE_DIST_EMU } from './types';
import { DrawingShapeInit } from './drawing-shape';
import { drawingShapeInit, encodeDrawingShapeInput, encodeGroupInput, modeledFillForEncode, modeledLineForEncode } from './encode-builders';
import { defaultAuthoredShapeFill } from './fill-format';
import { defaultAuthoredShapeLine } from './line-format';
import { allocateDocPrIdForDocument } from './parse-register';
import { ShapeLine } from './sp-pr';

/** Default size, in points, of a constructed shape until the caller assigns one. */
const DEFAULT_SIZE_POINTS: number = 72;
const SIDE_DISTANCE_POINTS: number = emuToPoint(ANCHOR_DEFAULT_SIDE_DIST_EMU);

/**
 * Whether the constructor argument is an owning document rather than an encoding or an init.
 *
 * @param {unknown} value - The constructor argument.
 * @returns {boolean} True for a document.
 * @private
 */
export function isDocumentArgument(value: unknown): value is WordDocument {
    return typeof value === 'object' && value !== null && !('residual' in (value as object)) && !('encoding' in (value as object));
}

/**
 * Validates the document passed to a public constructor.
 *
 * @param {unknown} document - The document.
 * @returns {WordDocument} The document.
 * @throws DocxError `argument/invalid` when the document is null or undefined.
 * @private
 */
export function requireDocument(document: unknown): WordDocument {
    if (document === null || document === undefined) {
        throw new DocxError('argument/invalid', 'document must not be null or undefined');
    }
    return document as WordDocument;
}

/**
 * Creates the init of a new, detached shape / text box / group for the document.
 *
 * @param {WordDocument} document - The owning document.
 * @param {string} kind - `shape`, `textBox` or `group`.
 * @returns {DrawingShapeInit} The init.
 * @private
 */
export function createInitForDocument(document: WordDocument, kind: 'shape' | 'textBox' | 'group'): DrawingShapeInit {
    const docPrId: number = allocateDocPrIdForDocument(document);
    const widthEmu: Emus = pointToEmus(DEFAULT_SIZE_POINTS);
    const heightEmu: Emus = pointToEmus(DEFAULT_SIZE_POINTS);
    const wrapping: typeof TextWrappingStyle.None = TextWrappingStyle.None;
    const common: { rotation: number; lockAspectRatio: boolean; flipHorizontal: boolean; flipVertical: boolean; } = {
        rotation: 0, lockAspectRatio: true, flipHorizontal: false, flipVertical: false
    };
    if (kind === 'group') {
        const residual: OpenXmlElement = encodeAuthoredGroup(encodeGroupInput({
            placement: 'anchor', widthEmu, heightEmu, docPrId, name: 'Group', title: undefined, description: undefined,
            ...common, wrapping, layoutDirty: true, children: []
        }));
        return drawingShapeInit({
            encoding: 'drawingml', residual, dirty: 'structure', name: 'Group', title: undefined, description: undefined,
            docPrId, placement: 'anchor', width: DEFAULT_SIZE_POINTS, height: DEFAULT_SIZE_POINTS, ...common, wrapping, children: []
        });
    }
    const fill: { readonly kind: 'solid'; readonly srgb: string; } = defaultAuthoredShapeFill();
    const line: ShapeLine = defaultAuthoredShapeLine();
    const residual: OpenXmlElement = encodeAuthoredDrawingShape(encodeDrawingShapeInput({
        placement: 'anchor', widthEmu, heightEmu, presetGeometry: AutoShapeType.Rectangle, docPrId, name: kind === 'textBox' ? 'Text Box' : 'Shape',
        title: undefined, description: undefined, ...common, wrapping,
        distanceTopEmu: pointToCoordinateEmus(0), distanceBottomEmu: pointToCoordinateEmus(0),
        distanceLeftEmu: ANCHOR_DEFAULT_SIDE_DIST_EMU, distanceRightEmu: ANCHOR_DEFAULT_SIDE_DIST_EMU,
        behindDocument: false, lockAnchor: false, allowOverlap: true, layoutInCell: true, layoutDirty: true,
        txbxContent: undefined, bodyPr: undefined, fill: modeledFillForEncode(fill), line: modeledLineForEncode(line)
    }));
    return drawingShapeInit({
        encoding: 'drawingml', residual, dirty: 'structure', name: kind === 'textBox' ? 'Text Box' : 'Shape',
        title: undefined, description: undefined, docPrId, placement: 'anchor', width: DEFAULT_SIZE_POINTS,
        height: DEFAULT_SIZE_POINTS, presetGeometry: AutoShapeType.Rectangle, ...common, wrapping,
        distanceTop: 0, distanceBottom: 0, distanceLeft: SIDE_DISTANCE_POINTS, distanceRight: SIDE_DISTANCE_POINTS,
        behindDocument: false, lockAnchor: false, allowOverlap: true, layoutInCell: true,
        txbxContent: undefined, bodyPrElement: undefined, fill, line
    });
}
