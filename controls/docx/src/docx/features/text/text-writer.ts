/**
 * Plain text writer: writes the text of a document, as DocIO `TextConverter.Write` does.
 *
 * Per section the text is the header, the body, a blank line between sections, then the footer. A paragraph ends with a line
 * break except the last paragraph of the document; a list paragraph starts with its label (`* ` for a bullet, the number and
 * two spaces otherwise); a field writes its result; a table writes the paragraphs of its cells in order; text boxes, shapes,
 * footnotes, endnotes and content controls write their text in place. Comments are not written.
 *
 * @private
 */
import '../numbering/index';
import { WordDocument } from '../document/document';
import { Paragraph } from '../document/paragraph';
import { Body } from '../document/body';
import { Section } from '../document/section';
import { HeaderFooter } from '../document/headers-footers';
import { ParagraphItem } from '../document/paragraph-item';
import { Break, BreakType, CarriageReturn, TextRange } from '../document/text-range';
import { Field, FieldMark, FieldMarkType } from '../fields/paragraph-field';
import { Hyperlink } from '../fields/index';
import { Table } from '../tables/index';
import { BlockContentControl, InlineContentControl } from '../content-controls/index';
import { Shape, TextBox } from '../drawing/drawing-shape';
import { Footnote } from '../notes/index';
import { RunTrackChange } from '../revisions/index';

const NEW_LINE: string = '\r\n';
/** Word removes the unit separator (char 31) from the text it writes. */
const UNIT_SEPARATOR: string = String.fromCharCode(31);

type Phase = 'instruction' | 'result';

class TextWriter {
    private readonly out: string[] = [];
    private readonly fields: Phase[] = [];
    private readonly doc: WordDocument;
    private lastParagraph: Paragraph | undefined;

    constructor(doc: WordDocument) {
        this.doc = doc;
    }

    write(): string {
        const sections: Section[] = [];
        for (let i: number = 0; i < this.doc.sections.count; i++) {
            // eslint-disable-next-line security/detect-object-injection
            sections.push(this.doc.sections[i]);
        }
        this.lastParagraph = this.findLastParagraph(sections);
        for (let i: number = 0; i < sections.length; i++) {
            // eslint-disable-next-line security/detect-object-injection
            const section: Section = sections[i];
            this.writeBody(this.storyOf(sections, i, false));
            this.writeBody(section.body);
            if (i < sections.length - 1) {
                this.out.push(NEW_LINE);
            }
            this.writeBody(this.storyOf(sections, i, true));
        }
        return this.out.join('');
    }

    // The last paragraph is the last one of the footer of the last section when that has content, else of the body.
    private findLastParagraph(sections: Section[]): Paragraph | undefined {
        const lastIndex: number = sections.length - 1;
        if (lastIndex < 0) {
            return undefined;
        }
        const footer: HeaderFooter | undefined = this.storyOf(sections, lastIndex, true);
        const fromFooter: Paragraph | undefined = footer === undefined ? undefined : lastOf(footer);
        // eslint-disable-next-line security/detect-object-injection
        return fromFooter !== undefined ? fromFooter : lastOf(sections[lastIndex].body);
    }

    // The header or footer a section shows (the first page one when the section has a different first page). An empty story
    // of a later section is linked to the previous section, so the nearest earlier section with content supplies it.
    private storyOf(sections: Section[], index: number, footer: boolean): HeaderFooter | undefined {
        // eslint-disable-next-line security/detect-object-injection
        const first: boolean = sections[index].pageSetup.differentFirstPage;
        let found: HeaderFooter | undefined;
        for (let i: number = index; i >= 0; i--) {
            // eslint-disable-next-line security/detect-object-injection
            const hf: HeaderFooter = sections[i].headersFooters[footer ? (first ? 'firstPageFooter' : 'oddFooter') : (first ? 'firstPageHeader' : 'oddHeader')];
            if (found === undefined) {
                found = hf;
            }
            if (hf.items.count > 0) {
                return hf;
            }
        }
        return found;
    }

    private writeBody(body: Body | undefined): void {
        if (body === undefined) {
            return;
        }
        for (let i: number = 0; i < body.items.count; i++) {
            // eslint-disable-next-line security/detect-object-injection
            const item: unknown = body.items[i];
            if (item instanceof Paragraph) {
                this.writeParagraph(item);
            } else if (item instanceof Table) {
                this.writeTable(item);
            } else if (item instanceof BlockContentControl) {
                this.writeBody(item.body);
            }
        }
    }

    private writeTable(table: Table): void {
        for (let r: number = 0; r < table.rows.count; r++) {
            // eslint-disable-next-line security/detect-object-injection
            const row: Table['rows'][number] = table.rows[r];
            for (let c: number = 0; c < row.cells.count; c++) {
                // eslint-disable-next-line security/detect-object-injection
                this.writeBody(row.cells[c]);
            }
        }
    }

    private writeParagraph(paragraph: Paragraph): void {
        const label: string = this.listLabel(paragraph);
        if (label !== '') {
            this.out.push(label);
        }
        this.writeItems(projected(paragraph.items));
        if (paragraph !== this.lastParagraph) {
            this.out.push(NEW_LINE);
        }
    }

    private listLabel(paragraph: Paragraph): string {
        if (paragraph.numId === undefined || !paragraph.listFormat.isList) {
            return '';
        }
        if (paragraph.listFormat.numberFormat === 'bullet') {
            return '* ';
        }
        const label: string = paragraph.listString;
        return label === '' ? '' : label + '  ';
    }

    private writeItems(items: ReadonlyArray<ParagraphItem>): void {
        for (const item of items) {
            this.writeItem(item);
        }
    }

    private writeItem(item: ParagraphItem): void {
        if (item instanceof Field) {
            this.fields.push('instruction');
            return;
        }
        if (item instanceof FieldMark) {
            if (item.fieldMarkType === FieldMarkType.Separator) {
                if (this.fields.length > 0) {
                    this.fields[this.fields.length - 1] = 'result';
                }
            } else if (item.fieldMarkType === FieldMarkType.End) {
                this.fields.pop();
            }
            return;
        }
        if (this.fields.length > 0 && this.fields[this.fields.length - 1] === 'instruction') {
            return;
        }
        if (item instanceof TextRange) {
            // A text range with a special character is a marker (for example the number of a footnote), not text.
            if (item.specialCharacter === undefined) {
                this.out.push(item.text.split(UNIT_SEPARATOR).join(''));
            }
        } else if (item instanceof Break || item instanceof CarriageReturn) {
            // Only line and text wrapping breaks write a line break; page and column breaks write nothing.
            if (item instanceof CarriageReturn || item.breakType === BreakType.LineBreak
                || item.breakType === BreakType.TextWrappingBreak) {
                this.out.push(NEW_LINE);
            }
        } else if (item instanceof Hyperlink) {
            this.writeItems(item.contentItems);
        } else if (item instanceof InlineContentControl) {
            this.writeItems(projected(item.paragraphItems));
        } else if (item instanceof RunTrackChange) {
            this.writeItems(item.runs);
        } else if (item instanceof TextBox) {
            this.writeBody(item.body);
        } else if (item instanceof Shape) {
            this.writeBody(item.textBody);
        } else if (item instanceof Footnote) {
            this.writeBody(item.body);
        }
    }
}

// The items as the collection indexer returns them: a note reference is a Footnote there, but a raw run in a snapshot.
function projected(items: Paragraph['items']): ParagraphItem[] {
    const list: ParagraphItem[] = [];
    for (let i: number = 0; i < items.count; i++) {
        // eslint-disable-next-line security/detect-object-injection
        list.push(items[i]);
    }
    return list;
}

function lastOf(body: Body): Paragraph | undefined {
    for (let i: number = body.items.count - 1; i >= 0; i--) {
        // eslint-disable-next-line security/detect-object-injection
        const item: unknown = body.items[i];
        if (item instanceof Paragraph) {
            return item;
        }
    }
    return undefined;
}

/**
 * Gets the text of a document as DocIO writes it to a text file.
 *
 * @param {WordDocument} doc - The document.
 * @returns {string} The text.
 * @private
 */
export function _documentText(doc: WordDocument): string {
    return new TextWriter(doc).write();
}

/**
 * Serializes the text of a document as UTF-8 without a byte order mark.
 *
 * @param {WordDocument} doc - The document.
 * @returns {Uint8Array} The bytes.
 * @private
 */
export function _saveText(doc: WordDocument): Uint8Array {
    return new TextEncoder().encode(_documentText(doc));
}
