import { visitBlocksInDocumentOrder } from '../../core/registry/index';
import { OpenXmlElement } from '../../core/xml/index';
import { WordDocument, registerAfterLoadHandler } from '../document/document';
import { Paragraph } from '../document/paragraph';
import { elementChildren, isWml, wValAttribute } from '../document/wml';
import { bodiesInDocument } from '../revisions/collection';
import { DocxStyle } from '../styles/style';
import { visitStyleDefinitions } from '../styles/index';
import { numberingFor, NumberingPart } from './index';

/**
 * The `w:numId` of a style definition, when the style links to a list.
 *
 * @param {DocxStyle} style - The style.
 * @returns {number | undefined} The numbering instance id.
 * @private
 */
function styleListId(style: DocxStyle): number | undefined {
    let level: ReadonlyArray<OpenXmlElement> = style.listOpaqueChildren();
    for (const name of ['pPr', 'numPr', 'numId']) {
        const found: OpenXmlElement = level.find((child: OpenXmlElement) => isWml(child, name));
        if (found === undefined) {
            return undefined;
        }
        if (name === 'numId') {
            const raw: string = wValAttribute(found);
            return raw !== undefined && /^\d+$/.test(raw) ? Number(raw) : undefined;
        }
        level = elementChildren(found);
    }
    return undefined;
}

/**
 * Defines the lists that a loaded document uses but `numbering.xml` does not hold. Word shows such a list with Arabic
 * numbers on every level, and so does DocIO (`UpdateListStyleForInvalidNumId`): all of them share one definition, and
 * each one after the first starts again at 1.
 *
 * @param {WordDocument} document - The loaded document.
 * @returns {void} Nothing is returned.
 * @private
 */
function defineUndefinedLists(document: WordDocument): void {
    let part: NumberingPart | undefined;
    let abstractNumId: number | undefined;
    const define: (numId: number | undefined) => void = (numId: number | undefined): void => {
        // `w:numId` 0 means that the paragraph is in no list.
        if (numId === undefined || numId < 1) {
            return;
        }
        part = part === undefined ? numberingFor(document) : part;
        if (!part.hasInstance(numId)) {
            abstractNumId = part.defineUndefinedInstance(numId, abstractNumId);
        }
    };
    visitStyleDefinitions(document, (style: DocxStyle): void => define(styleListId(style)));
    for (const body of bodiesInDocument(document)) {
        visitBlocksInDocumentOrder(body.listBlocks(), (paragraph: Paragraph): void => define(paragraph.numId), false);
    }
}

registerAfterLoadHandler(defineUndefinedLists);
