/**
 * Trial-license shape applied on save when `validateLicense` fails.
 *
 * Same gate as `document.save` (`if (!validateLicense(...))`).
 * Kept out of the owning module so document serialization can call it without a
 * value-import cycle through the watermark barrel.
 *
 * @private
 */
import { WordDocument } from '../document/document';
import { Section } from '../document/section';
import { Sections } from '../document/sections';
import { Body } from '../document/body';
import { Paragraph } from '../document/paragraph';
import { Shape } from '../drawing/drawing-shape';
import { AutoShapeType } from '../drawing/shape-types';
import { TextWrappingStyle, HorizontalOrigin, VerticalOrigin, HorizontalAlignment, VerticalAlignment } from '../images/layout-types';
import { ParagraphAlignment } from '../document/alignment';
import { Color } from '../document/color';
import { TextRange } from '../document/text-range';
import { HyperlinkType } from '../fields/index';
import { Entity } from '../document/entity';
import { LicenseMessageSegment, getLicenseMessageSegments } from './license-message';
import '../document/augmentations';

/** Diagonal trial text stamped when the document library license is invalid. */
const LICENSE_WATERMARK_TEXT: string = 'Created with a trial version of Syncfusion Word library.';

/**
 * Stamp the trial watermark before package serialization.
 * Does not replace a watermark the caller already assigned.
 *
 * @param {WordDocument} document - The document to apply watermark to.
 * @returns {void} Nothing is returned.
 * @private
 */
export function applyLicenseWatermark(document: WordDocument): void {
    // Stamp a rotated, behind-text shape in every section (first paragraph anchors it).
    for (const section of document.sections) {
        addTrialShape(section);
    }

    // Add a paragraph at the beginning with the license message and its links
    addLicenseParagraphWithHyperlink(document);
}

/**
 * Add the floating trial text shape to the section headers.
 *
 * @param {Section} section - The section.
 * @returns {void} Nothing is returned.
 * @private
 */
function addTrialShape(section: Section): void {
    addTrialShapeToHeader(section, section.headersFooters.oddHeader);
    if (section.pageSetup.differentFirstPage) {
        addTrialShapeToHeader(section, section.headersFooters.firstPageHeader);
    }
}

/**
 * Add the floating trial text shape to a header, scaled to the section page size.
 *
 * @param {Section} section - The section.
 * @param {Body} body - The header body.
 * @returns {void} Nothing is returned.
 * @private
 */
function addTrialShapeToHeader(section: Section, body: Body): void {
    const paragraph: Paragraph = body.paragraphs.count > 0 ? body.paragraphs[0] : body.appendParagraph();
    const pageWidth: number = section.pageSetup.pageSize.width;
    const pageHeight: number = section.pageSetup.pageSize.height;
    const shortSide: number = Math.min(pageWidth, pageHeight);
    const width: number = Math.round(shortSide * 0.9);
    const height: number = Math.round(width * 0.1);
    const shape: Shape = paragraph.appendShape(AutoShapeType.Rectangle, width, height);
    shape.name = 'TrialWatermark';
    shape.rotation = 315;
    shape.isBelowText = true;
    shape.wrapFormat.textWrappingStyle = TextWrappingStyle.None;
    shape.horizontalOrigin = HorizontalOrigin.Page;
    shape.verticalOrigin = VerticalOrigin.Page;
    shape.horizontalAlignment = HorizontalAlignment.Center;
    shape.verticalAlignment = VerticalAlignment.Center;
    shape.fillFormat.fill = false;
    shape.lineFormat.line = false;
    const textParagraph: Paragraph = shape.textBody.paragraphs.count > 0
        ? shape.textBody.paragraphs[0]
        : shape.textBody.appendParagraph();
    textParagraph.paragraphFormat.horizontalAlignment = ParagraphAlignment.Center;
    const text: TextRange = textParagraph.appendText(LICENSE_WATERMARK_TEXT);
    text.characterFormat.textColor = Color.Red;
    text.characterFormat.bold = true;
    text.characterFormat.fontSize = Math.max(8, Math.round(width / 40));
}

/**
 * Add a paragraph at the beginning of the document with the license validation message.
 *
 * @param {WordDocument} document - The document to add paragraph to.
 * @returns {void} Nothing is returned.
 * @private
 */
function addLicenseParagraphWithHyperlink(document: WordDocument): void {
    try {
        const sections: Sections = document.sections;
        if (sections.count === 0) {
            return;
        }

        const section: Section | undefined = sections[0];
        if (section === undefined) {
            return;
        }

        const body: Body | undefined = section.body;
        if (body === undefined || body.rawBlocks().length === 0) {
            return;
        }

        // Create a new paragraph at the beginning
        const licenseParagraph: Paragraph = body.insertParagraph(0);

        for (const segment of getLicenseMessageSegments()) {
            appendLicenseSegment(licenseParagraph, segment);
        }
    } catch (e) {
        // Silently fail if paragraph insertion fails
        // This ensures the diagonal watermark is still applied
    }
}

/**
 * Append one run of the license message: red text, or a blue hyperlink.
 *
 * @param {Paragraph} paragraph - The license paragraph.
 * @param {LicenseMessageSegment} segment - The run to append.
 * @returns {void} Nothing is returned.
 * @private
 */
function appendLicenseSegment(paragraph: Paragraph, segment: LicenseMessageSegment): void {
    if (segment.url === undefined) {
        const text: TextRange = paragraph.appendText(segment.text);
        text.characterFormat.textColor = Color.Red;
        text.characterFormat.bold = true;
        return;
    }
    paragraph.appendHyperlink(segment.url, segment.text, HyperlinkType.WebLink);
    // The field result precedes the field end mark.
    const result: Entity = paragraph.items[paragraph.items.count - 2];
    if (result instanceof TextRange) {
        result.characterFormat.textColor = Color.Blue;
        result.characterFormat.bold = true;
    }
}
