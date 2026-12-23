import { registerAlternateChunkPictureNormalizer, registerAlternateChunkShapeAdopter, registerAlternateChunkSource, registerAlternateChunkTextBoxExpander, TextBoxChunkExpander } from './alt-chunk';
import { Body } from './body';
import { WordDocument } from './document';
import { HeaderFooter } from './headers-footers';
import { Paragraph } from './paragraph';
import { PartName } from '../../core/opc/part-name';
import { footersInDocument, headersFootersFor, headersInDocument } from '../headers-footers/index';
import { notesFor, notesInDocument } from '../notes/index';
import { commentsFor } from '../comments/index';
import { picturesInParagraph } from '../images/index';
import { TextWrappingStyle } from '../images/layout-types';
import { drawingsInParagraph } from '../drawing/parse-register';
import { remapResidualRelationshipIds } from '../drawing/residual-utils';
import { OpenXmlElement } from '../../core/xml/index';
import { visitBlocksInDocumentOrder } from '../../core/registry/index';

// Wires the stories that can hold Alternate Chunks besides the section bodies. The modules are not imported by the
// chunk itself, so that it does not depend on every feature that has stories of its own.

registerAlternateChunkSource('headers-footers', {
    bodies(document: WordDocument): ReadonlyArray<Body> {
        return [...headersInDocument(document), ...footersInDocument(document)];
    },
    ownerPart(body: Body, document: WordDocument): PartName | undefined {
        if (!(body instanceof HeaderFooter)) {
            return undefined;
        }
        const entry: { readonly partName: PartName } | undefined = headersFootersFor(document).entryForRelationship(body.relationshipId);
        return entry === undefined ? undefined : entry.partName;
    }
});

registerAlternateChunkSource('notes', {
    bodies(document: WordDocument): ReadonlyArray<Body> {
        return [...notesInDocument(document, 'footnote'), ...notesInDocument(document, 'endnote')].map((note: { readonly body: Body }): Body => note.body);
    },
    ownerPart(body: Body, document: WordDocument): PartName | undefined {
        return notesFor(document).partNameForBody(body);
    }
});

registerAlternateChunkSource('comments', {
    bodies(document: WordDocument): ReadonlyArray<Body> {
        return commentsFor(document).chunkBodies(document);
    },
    ownerPart(body: Body, document: WordDocument): PartName | undefined {
        return commentsFor(document).partNameForBody(body);
    },
    changed(_body: Body, document: WordDocument): void {
        commentsFor(document).markChanged();
    }
});

registerAlternateChunkPictureNormalizer((paragraph: Paragraph): void => {
    for (const picture of picturesInParagraph(paragraph)) {
        if (picture.textWrappingStyle !== TextWrappingStyle.Inline) {
            picture.textWrappingStyle = TextWrappingStyle.Inline;
        }
    }
});

registerAlternateChunkShapeAdopter((body: Body, map: (id: string) => string | undefined): void => {
    // Each shape rewrites its whole preserved subtree, so the paragraphs inside text boxes are not visited again.
    visitBlocksInDocumentOrder(body.listBlocks(), (paragraph: Paragraph): void => {
        for (const shape of drawingsInParagraph(paragraph)) {
            shape.remapRelationshipIds(map);
        }
    }, false);
});

registerAlternateChunkTextBoxExpander((paragraph: Paragraph, expand: TextBoxChunkExpander): void => {
    for (const shape of drawingsInParagraph(paragraph)) {
        shape.replaceVmlAltChunks((id: string): OpenXmlElement[] | undefined => {
            const expanded: { elements: OpenXmlElement[]; map: (id: string) => string | undefined } | undefined = expand(id);
            return expanded === undefined ? undefined
                : expanded.elements.map((element: OpenXmlElement): OpenXmlElement => remapResidualRelationshipIds(element, expanded.map));
        });
    }
});
