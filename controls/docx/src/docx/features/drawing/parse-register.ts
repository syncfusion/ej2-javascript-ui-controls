/**
 * Drawing feature registration, parse handlers, and document/paragraph queries.
 *
 * @private
 */
import { WordDocument } from '../document/document';
import { Paragraph } from '../document/paragraph';
import { Body } from '../document/body';
import { FeatureRunParagraphItem, ParagraphItem } from '../document/text-range';
import { isWml } from '../document/wml';
import { MARKUP_COMPATIBILITY_NAMESPACE } from '../../core/mc/index';
import { registerFeature, registerFeatureRunLeafHandler, registerParagraphItemBodyWalker, registerParagraphItemBodiesProvider } from '../../core/registry/index';
import { visitBlocksInDocumentOrder } from '../../core/registry/materialize-handlers';
import { OpenXmlElement } from '../../core/xml/index';
import { A_NS, attributeValue, findFirstElement, preferredDrawingElement, readDocPrIdentity, R_NS, WP_NS } from './host-codec';
import { CHART_GRAPHIC_DATA_URI, CHART_GRAPHIC_DATA_URI_STRICT, DIAGRAM_GRAPHIC_DATA_URI, DIAGRAM_GRAPHIC_DATA_URI_STRICT, DRAWING, WORDML_2010_NAMESPACE, WORDPROCESSING_INK_URI } from './types';
import { createDrawingShape, DrawingShape } from './drawing-shape';

const PIC_NS: string = 'http://schemas.openxmlformats.org/drawingml/2006/picture';
export function isInlinePictureDrawing(element: OpenXmlElement): boolean {
    if (!isWml(element, 'drawing')) {
        return false;
    }
    // The outermost graphic decides: a shape or group whose text box holds a picture is not a picture.
    const outerGraphicData: OpenXmlElement = findFirstElement(element, A_NS, 'graphicData');
    const outerUri: string = outerGraphicData === undefined ? undefined : attributeValue(outerGraphicData, '', 'uri');
    if (outerUri !== undefined && outerUri !== PIC_NS) {
        return false;
    }
    const inline: OpenXmlElement = findFirstElement(element, WP_NS, 'inline');
    if (inline === undefined) {
        // Anchored pictures are pictures too; groups and shapes use another graphicData URI.
        const anchor: OpenXmlElement = findFirstElement(element, WP_NS, 'anchor');
        const graphicData: OpenXmlElement = anchor === undefined ? undefined : findFirstElement(anchor, A_NS, 'graphicData');
        if (graphicData === undefined || attributeValue(graphicData, '', 'uri') !== PIC_NS) {
            return false;
        }
    }
    const blip: OpenXmlElement = findFirstElement(element, A_NS, 'blip');
    if (blip === undefined) {
        return false;
    }
    const embed: string = attributeValue(blip, R_NS, 'embed');
    return embed !== undefined && embed.length > 0;
}
/**
 * Ink hosts (`wordprocessingInk` graphicData, or group/canvas with `w14:contentPart`).
 * No public ink API — decline so the host stays an opaque run leaf and its
 * package parts are not rewritten ([MS-ODRAWXML] §2.2.7.6).
 *
 * @param {OpenXmlElement} element - The element.
 * @returns {boolean} The result.
 */
function isInkOwnedDrawing(element: OpenXmlElement): boolean {
    const graphicData: OpenXmlElement = findFirstElement(element, A_NS, 'graphicData');
    if (graphicData !== undefined) {
        const uri: string = attributeValue(graphicData, '', 'uri');
        if (uri === WORDPROCESSING_INK_URI) {
            return true;
        }
    }
    return findFirstElement(element, WORDML_2010_NAMESPACE, 'contentPart') !== undefined;
}
/**
 * SmartArt / diagram hosts. No public diagrams API — always decline so drawing
 * does not surface them as {@link DrawingShape} (which would rewrite the host).
 *
 * @param {OpenXmlElement} element - The element.
 * @returns {boolean} The result.
 */
function isDiagramOwnedDrawing(element: OpenXmlElement): boolean {
    const graphicData: OpenXmlElement = findFirstElement(element, A_NS, 'graphicData');
    if (graphicData === undefined) {
        return false;
    }
    const uri: string = attributeValue(graphicData, '', 'uri');
    return uri === DIAGRAM_GRAPHIC_DATA_URI || uri === DIAGRAM_GRAPHIC_DATA_URI_STRICT;
}
/**
 * Chart hosts. No public charts API — decline chart graphicData so the host
 * stays opaque and chart package parts are not rewritten.
 *
 * @param {OpenXmlElement} element - The element.
 * @returns {boolean} The result.
 */
function isChartOwnedDrawing(element: OpenXmlElement): boolean {
    const graphicData: OpenXmlElement = findFirstElement(element, A_NS, 'graphicData');
    if (graphicData === undefined) {
        return false;
    }
    const uri: string = attributeValue(graphicData, '', 'uri');
    return uri === CHART_GRAPHIC_DATA_URI || uri === CHART_GRAPHIC_DATA_URI_STRICT;
}
export function drawingIsOwnedByOtherFeature(drawing: OpenXmlElement): boolean {
    return (isInlinePictureDrawing(drawing) ||
        isInkOwnedDrawing(drawing) ||
        isDiagramOwnedDrawing(drawing) ||
        isChartOwnedDrawing(drawing));
}
export function parseDrawingShape(element: OpenXmlElement): DrawingShape | undefined {
    if (!isWml(element, 'drawing')) {
        return undefined;
    }
    if (drawingIsOwnedByOtherFeature(element)) {
        return undefined;
    }
    return createDrawingShape('drawingml', element);
}
export function parseVmlPict(element: OpenXmlElement): DrawingShape | undefined {
    if (!isWml(element, 'pict')) {
        return undefined;
    }
    return createDrawingShape('vml', element);
}
/**
 * Parse run-level `mc:AlternateContent` that hosts a non-picture drawing Choice.
 * Residual root remains the full AC element for clean serialize (Policy B).
 *
 * @param {OpenXmlElement} element - The element.
 * @returns {DrawingShape | undefined} The result.
 * @private
 */
export function parseAlternateContentDrawing(element: OpenXmlElement): DrawingShape | undefined {
    if (element.namespaceUri !== MARKUP_COMPATIBILITY_NAMESPACE ||
        element.localName !== 'AlternateContent') {
        return undefined;
    }
    const drawing: OpenXmlElement = preferredDrawingElement(element);
    if (drawing === undefined) {
        return undefined;
    }
    if (drawingIsOwnedByOtherFeature(drawing)) {
        return undefined;
    }
    return createDrawingShape('drawingml', element);
}
export function drawingShapesFromLeaves(items: ReadonlyArray<ParagraphItem>): DrawingShape[] {
    const found: DrawingShape[] = [];
    for (const item of items) {
        if (item instanceof DrawingShape) {
            found.push(item);
            continue;
        }
        if (item instanceof FeatureRunParagraphItem && item.featureId === DRAWING && item.value instanceof DrawingShape) {
            found.push(item.value);
        }
    }
    return found;
}
/**
 * The largest `wp:docPr/@id` below a drawing host, not counting the host's own (first) one when `skipFirst` is set.
 *
 * @param {OpenXmlElement} node - The node to search.
 * @param {boolean} skipFirst - True to leave out the first `docPr` found, which is the host's own identity.
 * @returns {number} The largest identifier, or 0.
 */
function maxNestedDocPrId(node: OpenXmlElement, skipFirst: boolean): number {
    let max: number = 0;
    let skip: boolean = skipFirst;
    const visit: (element: OpenXmlElement) => void = (element: OpenXmlElement): void => {
        if (element.localName === 'docPr') {
            if (skip) {
                skip = false;
            } else {
                for (const attribute of element.attributes) {
                    const value: number = attribute.localName === 'id' ? Number(attribute.value) : 0;
                    if (value > max) {
                        max = value;
                    }
                }
            }
        }
        for (const child of element.children) {
            if (child.kind === 'element') {
                visit(child);
            }
        }
    };
    visit(node);
    return max;
}
export function maxDocPrIdInDocument(document: WordDocument): number {
    let max: number = 0;
    // The children of a group carry ids of their own (shapes, text boxes, charts, pictures).
    const visit: (shape: DrawingShape) => void = (shape: DrawingShape): void => {
        for (const child of shape.children()) {
            const nested: number = child instanceof DrawingShape ? child.shapeID : 0;
            if (nested > max) {
                max = nested;
            }
            if (child instanceof DrawingShape) {
                visit(child);
            }
        }
    };
    for (const shape of drawingsInDocument(document)) {
        const host: OpenXmlElement = shape.toOpenXml();
        const id: number = readDocPrIdentity(host).docPrId;
        if (id !== undefined && id > max) {
            max = id;
        }
        visit(shape);
        // Shapes inside the text of this shape (at any depth) own identifiers too.
        max = Math.max(max, maxNestedDocPrId(host, true));
    }
    return max;
}
// Highest drawing id handed out per document; keeps ids unique for shapes that are not placed in a paragraph yet.
const reservedDocPrIds: WeakMap<WordDocument, number> = new WeakMap<WordDocument, number>();
/**
 * Allocates a drawing id that is unique in the document, also against shapes that were constructed but not
 * inserted yet.
 *
 * @param {WordDocument} document - The owning document.
 * @returns {number} The new id.
 * @private
 */
export function allocateDocPrIdForDocument(document: WordDocument): number {
    const reserved: number | undefined = reservedDocPrIds.get(document);
    const next: number = Math.max(maxDocPrIdInDocument(document), reserved === undefined ? 0 : reserved) + 1;
    reservedDocPrIds.set(document, next);
    return next;
}
export function allocateDocPrId(paragraph: Paragraph): number {
    return allocateDocPrIdForDocument(paragraph.owningDocument());
}
let registered: boolean = false;
/**
 * Test hook
 *
 * @returns {void} Nothing is returned.
 * @private
 */
export function resetDrawingFeatureForTests(): void {
    registered = false;
}
/**
 * Register non-picture DrawingML, VML, and MC drawing run-leaf handlers. Idempotent.
 *
 * @returns {void} Nothing is returned.
 * @private
 */
export function registerDrawingFeature(): void {
    if (registered) {
        return;
    }
    registered = true;
    registerFeature({ id: DRAWING });
    registerFeatureRunLeafHandler({
        featureId: DRAWING,
        wmlLocalName: 'drawing',
        tryParse: parseDrawingShape
    });
    registerFeatureRunLeafHandler({
        featureId: DRAWING,
        wmlLocalName: 'pict',
        tryParse: parseVmlPict
    });
    registerFeatureRunLeafHandler({
        featureId: DRAWING,
        wmlLocalName: 'AlternateContent',
        namespaceUri: MARKUP_COMPATIBILITY_NAMESPACE,
        tryParse: parseAlternateContentDrawing
    });
}
/**
 * Whether a paragraph item is a modeled drawing shape (projected leaf or wrapper).
 *
 * @param {ParagraphItem | DrawingShape} item - The item.
 * @returns {Object} The result.
 * @private
 */
export function isDrawingShapeLeaf(
    item: ParagraphItem | DrawingShape
): item is (FeatureRunParagraphItem & { value: DrawingShape }) | DrawingShape {
    if (item instanceof DrawingShape) {
        return true;
    }
    return item instanceof FeatureRunParagraphItem && item.featureId === DRAWING && item.value instanceof DrawingShape;
}
/**
 * Drawing shapes in a paragraph, in document order.
 *
 * @param {Paragraph} paragraph - The paragraph.
 * @returns {ReadonlyArray<DrawingShape>} The result.
 * @private
 */
export function drawingsInParagraph(paragraph: Paragraph): ReadonlyArray<DrawingShape> {
    const shapes: ReadonlyArray<DrawingShape> = drawingShapesFromLeaves(paragraph.items.toArray());
    // Shapes read from a package are not bound at parse time; bind the anchoring paragraph when
    // they are surfaced so text-box bodies can resolve their owning document.
    for (const shape of shapes) {
        if (shape.getAnchoringParagraph() === undefined) {
            shape.bindAnchoringParagraph(paragraph);
        }
    }
    return shapes;
}
/**
 * Drawing shapes in the Main Document body, in document order.
 *
 * @param {WordDocument} document - The document.
 * @returns {ReadonlyArray<DrawingShape>} The result.
 * @private
 */
export function drawingsInDocument(document: WordDocument): ReadonlyArray<DrawingShape> {
    const found: DrawingShape[] = [];
    for (const block of document.listBlocks()) {
        if (block.type !== 'paragraph') {
            continue;
        }
        found.push(...drawingsInParagraph(block.paragraph));
    }
    return found;
}

/**
 * Visits the paragraphs of the text box bodies of a shape and of its nested shapes.
 *
 * @param {DrawingShape} shape - The shape.
 * @param {Function} visit - The visit.
 * @returns {void} Nothing is returned.
 */
function visitShapeParagraphs(shape: DrawingShape, visit: (paragraph: Paragraph) => void): void {
    if (shape.isTextBox()) {
        visitBlocksInDocumentOrder(shape.textBody.rawBlocks(), visit);
    }
    for (const child of shape.children()) {
        if (child instanceof DrawingShape) {
            visitShapeParagraphs(child, visit);
        }
    }
}
registerParagraphItemBodyWalker((item: ParagraphItem, visit: (paragraph: Paragraph) => void): void => {
    for (const shape of drawingShapesFromLeaves([item])) {
        visitShapeParagraphs(shape, visit);
    }
});

function shapeBodies(shape: DrawingShape): Body[] {
    const bodies: Body[] = shape.isTextBox() ? [shape.textBody] : [];
    for (const child of shape.children()) {
        if (child instanceof DrawingShape) {
            bodies.push(...shapeBodies(child));
        }
    }
    return bodies;
}
registerParagraphItemBodiesProvider((item: ParagraphItem): ReadonlyArray<Body> => {
    const bodies: Body[] = [];
    for (const shape of drawingShapesFromLeaves([item])) {
        bodies.push(...shapeBodies(shape));
    }
    return bodies;
});
