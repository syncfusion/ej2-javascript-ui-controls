import { OpenXmlElement } from '../../core/xml/index';
import { ParagraphItem } from './paragraph-item';
import { Paragraph } from './paragraph';
/**
 * Serializable body block provided by an optional feature module.
 *
 * Required on the public surface: feature body items
 * implement this type under `stripInternal`.
 *
 * @private
 */
export interface FeatureBlock {
    toOpenXml(): OpenXmlElement;
    /**
     * Elements written in place of {@link toOpenXml} when the block also owns sibling markup (for example the
     * bookmark markers around an Alternate Chunk).
     *
     * @private
     */
    toOpenXmlElements?(): OpenXmlElement[];
    /**
     * Whether the block is written inside the paragraph that precedes it.
     *
     * @private
     */
    isParagraphLevel?(): boolean;
    /**
     * Records that the block was written inside the paragraph that precedes it.
     *
     * @private
     */
    markAsParagraphItem?(): void;
    /**
     * Takes bookmark markers that sit directly before or after the block; returns false when not supported.
     *
     * @private
     */
    adoptBookmarkMarker?(marker: ParagraphItem): boolean;
    /**
     * Release nested modeled content when the parent body detaches the block.
     *
     * @private
     */
    releaseContent?(): void;
    /**
     * The paragraph that ends the block and carries `w:pPr/w:sectPr` (a section break written inside a block
     * content control); undefined when the block does not end with a section-closing paragraph.
     *
     * @private
     */
    sectionClosingParagraph?(): Paragraph | undefined;
}
