import { Chart } from '../charts/index';
import { serializeXml, OpenXmlElement } from '../../core/xml/index';
import { Body } from '../document/body';
import { BodyItem } from '../document/body-item';
import { Paragraph } from '../document/paragraph';
import { ParagraphItem } from '../document/paragraph-item';
import { serializeParagraphItems, TextRange } from '../document/text-range';
import { ContentControlProperties } from '../content-controls/index';

/**
 * The XML of an item without its run formatting and without the identifiers that differ between two saves of the same
 * content, used to tell whether two drawings are the same (DocIO `WPicture.Compare`, `WTextBox.Compare`, `WChart.Compare`).
 *
 * @param {ParagraphItem} item - A stored paragraph item.
 * @returns {string} The signature.
 * @private
 */
export function drawingSignature(item: ParagraphItem): string {
    return serializeParagraphItems([item])
        .map((element: OpenXmlElement): string => serializeXml(element))
        .join('')
        // Where Word last broke the page is not content.
        .replace(/<w:lastRenderedPageBreak\/>/g, '')
        // A part saved with indentation holds the same drawing.
        .replace(/>\s+</g, '><')
        // What the fallback for older applications holds is not compared, only that there is one, as in DocIO.
        .replace(/<mc:Fallback>[\s\S]*?<\/mc:Fallback>/g, '<mc:Fallback/>')
        .replace(/<w:rPr>[\s\S]*?<\/w:rPr>/g, '')
        // Revision save ids say when text was typed, not what it looks like.
        .replace(/\sw:rsid\w*="[^"]*"/g, '')
        .replace(/<[\w:]*txbxContent[\s>][\s\S]*<\/[\w:]*txbxContent>/g, '')
        .replace(/\s[\w:]*(anchorId|editId|spid|gfxdata)="[^"]*"/g, '')
        .replace(/\sr:(embed|link|id|pict)="[^"]*"/g, '')
        .replace(/(<[\w:]*(docPr|cNvPr)\b[^>]*?)\sid="[^"]*"/g, '$1');
}

/**
 * @param {Body} body - A body, such as the text of a comment.
 * @returns {string} The text of its paragraphs, one line each.
 * @private
 */
export function plainTextOf(body: Body): string {
    return body.items.toArray().map((block: BodyItem): string => block instanceof Paragraph
        ? block.items.snapshot().map((item: ParagraphItem): string => item instanceof TextRange ? item.text : '').join('')
        : '').join('\n');
}

/**
 * The definition of a loaded chart, without the link to its workbook: the data and formatting it is drawn with.
 *
 * @param {Chart} chart - The chart.
 * @returns {string} The serialized chart part, or an empty string for a chart that was not read from a file.
 * @private
 */
export function chartSignature(chart: Chart): string {
    return chart.loadedPart === undefined ? ''
        : serializeXml(chart.loadedPart.original)
            .replace(/<c:externalData[\s\S]*?<\/c:externalData>|<c:externalData[^>]*\/>/g, '')
            // Word gives each series and point a new identifier when the chart is saved again.
            .replace(/<c16:uniqueId\b[^>]*\/>/g, '');
}

/**
 * The properties that make two content controls another control (DocIO `ContentControlProperties.Compare`). The tag,
 * the title and the identifier are not among them.
 *
 * @param {ContentControlProperties} left - The properties of a control.
 * @param {ContentControlProperties} right - The properties of another control.
 * @returns {boolean} True when the controls are of the same kind.
 * @private
 */
export function controlsOfSameKind(left: ContentControlProperties, right: ContentControlProperties): boolean {
    const state: (properties: ContentControlProperties) => string = (properties: ContentControlProperties): string =>
        JSON.stringify([properties.type, properties.appearance, properties.dateDisplayFormat, properties.dateCalendarType,
            properties.isChecked, properties.multiline, properties.isTemporary,
            properties.checkedState.font, properties.checkedState.value,
            properties.uncheckedState.font, properties.uncheckedState.value]);
    return state(left) === state(right);
}
