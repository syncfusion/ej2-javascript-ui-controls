/* eslint-disable security/detect-object-injection -- integer indexes bounded by the length of the item lists and of the field stack */
/**
 * Paragraph items of the RTF writer: port of DocIO `RtfParagraphItemWriter.cs` (text ranges, breaks, symbols, bookmarks,
 * fields and field marks with the field stack, footnotes and endnotes, and the dispatch to the pictures, shapes, text boxes,
 * form fields and comments of the other modules).
 *
 * Every function takes the writer as its first parameter and returns the RTF text.
 *
 * Mapping from the reference model to the EJ2 model (the dispatch is by the actual class of the item):
 * - `WTextRange` is `TextRange` (and `TabCharacter`, which is a text range with a tab in the reference); `WField` is `Field`
 *   (the begin mark; the instruction text and the result are the following text ranges, as in the reference); the field marks
 *   are `FieldMark`; the field that a mark belongs to is the top of the field stack.
 * - The character format of the begin mark of a field is the format of its own run (`Field.wireGroup`), not the format of the
 *   result, which `Field.characterFormat` gives and creates when missing (the writer must not change the document).
 * - `w:hyperlink` (`Hyperlink`) is written as a HYPERLINK field with the runs of the link as the result.
 * - An `InlineContentControl` writes its items; an unexpanded `RunTrackChange` writes its runs.
 * - The footnote marker format is `Footnote.markerCharacterFormat`, which is also the format of the reference in the text.
 *
 * Not supported by the EJ2 model (nothing or the stated text is written):
 * - `TableOfContent` does not exist: a TOC is a complex field of the document and is written as a field.
 * - `FootnotePosition.PrintAsEndnotes` does not exist: the position tokens of the footnote properties are `\ftnbj` and `\ftntj`.
 * - `WordDocument.DisableDateTimeUpdating` does not exist: it is false (`\fldlock` only for a locked field).
 * - A positional tab (`AbsoluteTab`), a math (`Math`), a chart, a custom XML markup and the move range markers are not
 *   paragraph items of the reference (positional tab, chart) or are not modeled as paragraph items for RTF (math); nothing is
 *   written for them, as the reference writes nothing for an item type that its switch does not handle.
 * - An OLE object is written through its field structure (the field, the picture and the field marks are paragraph items);
 *   the object itself writes nothing.
 * - The symbol code of a footnote or a symbol is written as the decimal number of the code, which is what the SYMBOL field
 *   of RTF takes.
 */
import { _RtfWriter } from './rtf-writer';
import { ParagraphItem } from '../document/paragraph-item';
import { Paragraph } from '../document/paragraph';
import {
    Break,
    BreakClearType,
    BreakType,
    CarriageReturn,
    Symbol as SymbolItem,
    TextRange
} from '../document/text-range';
import { CharacterFormat } from '../document/character-format';
import {
    CheckBoxFormField,
    DropDownFormField,
    Field,
    FieldMark,
    FieldMarkType,
    FieldType,
    FormField,
    TextFormField
} from '../fields/paragraph-field';
import { Hyperlink, hyperlinkTarget } from '../fields/index';
import { BookmarkEnd, BookmarkStart } from '../bookmarks/index';
import { Comment, CommentRangeEnd, CommentRangeStart } from '../comments/index';
import { InlineContentControl } from '../content-controls/index';
import { Picture } from '../images/index';
import { Shape, TextBox } from '../drawing/drawing-shape';
import { Footnote } from '../notes/index';
import {
    EndnotePosition,
    EndnoteRestartIndex,
    FootEndnoteNumberFormat,
    FootnotePosition,
    FootnoteRestartIndex,
    FootnoteType
} from '../notes/note-types';
import { RunTrackChange } from '../revisions/index';
import { OpenXmlAttribute } from '../../core/xml/index';

const SLASH: string = '\\';
const CRLF: string = '\r\n';
/** The character that stands for the footnote reference in the text (`DEF_FOOTNOTE_SYMBOL`). */
const FOOTNOTE_SYMBOL: string = '\u0002';

/**
 * Builds the paragraph item.
 *
 * @param {_RtfWriter} w - The writer.
 * @param {ParagraphItem} item - The paragraph item.
 * @returns {string} The RTF text.
 * @private
 */
export function buildParagraphItem(w: _RtfWriter, item: ParagraphItem): string {
    // Track changes: the move bookmarks are written around the first and last items of the move revision.
    const startMarkers: string = w.m.section.getMoveStartMarkers(w, item);
    const itemText: string = buildParagraphItemCore(w, item);
    const endMarkers: string = w.m.section.getMoveEndMarkers(w, item);
    if (startMarkers.length === 0 && endMarkers.length === 0) {
        return itemText;
    }
    return startMarkers + itemText + endMarkers;
}

/**
 * Builds the paragraph item, without the move bookmarks.
 *
 * @param {_RtfWriter} w - The writer.
 * @param {ParagraphItem} item - The paragraph item.
 * @returns {string} The RTF text.
 * @private
 */
export function buildParagraphItemCore(w: _RtfWriter, item: ParagraphItem): string {
    if (item instanceof FormField) {
        return w.m.list.buildFormField(w, item);
    }
    if (item instanceof Field) {
        // A field (also a merge field and a sequence field) is written when it ends in the paragraph items.
        if (item.fieldEnd !== undefined) {
            w.currentField.push(item);
            return buildField(w, item);
        }
        return '';
    }
    if (item instanceof FieldMark) {
        return buildFieldMark(w, item);
    }
    if (item instanceof TextRange) {
        return buildTextRange(w, item);
    }
    if (item instanceof Break) {
        return insertLineBreak(w, item);
    }
    if (item instanceof CarriageReturn) {
        return '{' + w.m.section.buildCharacterFormat(w, item.characterFormat) + SLASH + 'line}';
    }
    if (item instanceof SymbolItem) {
        return buildSymbol(w, item.characterFormat, item.char, item.font);
    }
    if (item instanceof BookmarkStart) {
        return insertBkmkStart(w, item);
    }
    if (item instanceof BookmarkEnd) {
        return insertBkmkEnd(w, item);
    }
    if (item instanceof Picture) {
        return w.m.picture.buildPicture(w, item, false);
    }
    if (item instanceof TextBox) {
        return w.m.textBox.buildTextBox(w, item);
    }
    if (item instanceof Shape) {
        return w.m.shape.buildShape(w, item);
    }
    if (item instanceof Footnote) {
        return buildFootnoteEndnote(w, item);
    }
    if (item instanceof Hyperlink) {
        return buildHyperlink(w, item);
    }
    if (item instanceof CommentRangeStart || item instanceof CommentRangeEnd) {
        return w.m.list.buildCommentMark(w, item);
    }
    if (item instanceof Comment) {
        return w.m.list.buildComment(w, item);
    }
    if (item instanceof InlineContentControl) {
        let out: string = '';
        const items: InlineContentControl['paragraphItems'] = item.paragraphItems;
        for (let i: number = 0; i < items.count; i++) {
            out += buildParagraphItem(w, items[i]);
        }
        return out;
    }
    if (item instanceof RunTrackChange) {
        let out: string = '';
        const runs: ReadonlyArray<TextRange> = item.runs;
        for (let i: number = 0; i < runs.length; i++) {
            out += buildParagraphItem(w, runs[i]);
        }
        return out;
    }
    // A positional tab, a math, a chart, an OLE object (written through its field structure) and the other markers
    // write nothing.
    return '';
}

/**
 * Builds the symbol: a SYMBOL field with the character code and the font.
 *
 * @param {_RtfWriter} w - The writer.
 * @param {CharacterFormat | undefined} format - The character format of the symbol.
 * @param {string} char - The character code as hexadecimal digits.
 * @param {string} fontName - The name of the font.
 * @returns {string} The RTF text.
 * @private
 */
export function buildSymbol(w: _RtfWriter, format: CharacterFormat | undefined, char: string, fontName: string): string {
    const code: number = parseInt(char, 16);
    let out: string = '{';
    out += w.m.section.buildCharacterFormat(w, format);
    out += '{' + SLASH + 'field{' + SLASH + '*' + SLASH + 'fldinst SYMBOL ';
    out += isNaN(code) ? char : String(code);
    out += ' ' + SLASH + SLASH + 'f ' + '"' + w.m.helper.toAscii(fontName) + '"}';
    out += '{' + SLASH + 'fldrslt}';
    out += '}}';
    return out;
}

/**
 * Builds the footnote/endnote.
 *
 * @param {_RtfWriter} w - The writer.
 * @param {Footnote} footnote - The footnote.
 * @returns {string} The RTF text.
 * @private
 */
export function buildFootnoteEndnote(w: _RtfWriter, footnote: Footnote): string {
    const customMarker: string = footnote.customMarker;
    const symbolCode: string = footnote.symbolCode;
    const isSymbol: boolean = symbolCode !== '' && footnote.symbolFontName !== '';
    const isAuto: boolean = customMarker === '' && !isSymbol;
    const markerFormat: CharacterFormat = footnote.markerCharacterFormat;
    let out: string = '{';
    if (isAuto) {
        out += w.m.section.buildCharacterFormat(w, markerFormat);
        out += SLASH + 'chftn';
    } else if (isSymbol) {
        out += w.m.section.buildCharacterFormat(w, markerFormat);
        out += buildSymbol(w, undefined, symbolCode, footnote.symbolFontName);
    } else {
        out += w.m.section.buildCharacterFormat(w, markerFormat);
        out += ' ' + customMarker;
    }
    out += '{' + SLASH + 'footnote';
    if (footnote.footnoteType === FootnoteType.Endnote) {
        out += SLASH + 'ftnalt';
    }
    if (isAuto) {
        out += w.m.section.buildCharacterFormat(w, markerFormat);
        out += SLASH + 'chftn';
    }
    out += CRLF;
    out += w.buildBodyItems(footnote.body);
    out += '}}';
    out += CRLF;
    out += footnote.footnoteType === FootnoteType.Footnote ? buildFootnoteProp(w) : buildEndnoteProp(w);
    return out;
}

/**
 * Builds the footnote property (once per section).
 *
 * @param {_RtfWriter} w - The writer.
 * @returns {string} The RTF text.
 * @private
 */
export function buildFootnoteProp(w: _RtfWriter): string {
    if (w.hasFootnote) {
        return '';
    }
    w.hasFootnote = true;
    let out: string = '';
    const doc: _RtfWriter['doc'] = w.doc;
    if (doc.footnoteRestartIndex === FootnoteRestartIndex.DoNotRestart) {
        out += SLASH + 'sftnrstcont';
    } else if (doc.footnoteRestartIndex === FootnoteRestartIndex.RestartForEachPage) {
        out += SLASH + 'sftnrstpg';
    } else if (doc.footnoteRestartIndex === FootnoteRestartIndex.RestartForEachSection) {
        out += SLASH + 'sftnrestart';
    }
    out += SLASH + 'sftnstart';
    out += doc.initialFootnoteNumber;
    switch (doc.footnoteNumberFormat) {
    case FootEndnoteNumberFormat.Arabic:
        out += SLASH + 'sftnnar';
        break;
    case FootEndnoteNumberFormat.LowerCaseLetter:
        out += SLASH + 'sftnnalc';
        break;
    case FootEndnoteNumberFormat.LowerCaseRoman:
        out += SLASH + 'sftnnrlc';
        break;
    case FootEndnoteNumberFormat.UpperCaseLetter:
        out += SLASH + 'sftnnauc';
        break;
    case FootEndnoteNumberFormat.UpperCaseRoman:
        out += SLASH + 'sftnnruc';
        break;
    default:
        out += SLASH + 'sftnnchi';
        break;
    }
    if (doc.footnotePosition === FootnotePosition.PrintAtBottomOfPage) {
        out += SLASH + 'ftnbj';
    } else if (doc.footnotePosition === FootnotePosition.PrintImmediatelyBeneathText) {
        out += SLASH + 'ftntj';
    }
    return out;
}

/**
 * Builds the endnote property (once per section).
 *
 * @param {_RtfWriter} w - The writer.
 * @returns {string} The RTF text.
 * @private
 */
export function buildEndnoteProp(w: _RtfWriter): string {
    if (w.hasEndnote) {
        return '';
    }
    w.hasEndnote = true;
    let out: string = '';
    const doc: _RtfWriter['doc'] = w.doc;
    if (doc.endnoteRestartIndex === EndnoteRestartIndex.DoNotRestart) {
        out += SLASH + 'saftnrstcont';
    } else if (doc.endnoteRestartIndex === EndnoteRestartIndex.RestartForEachSection) {
        out += SLASH + 'saftnrestart';
    }
    out += SLASH + 'saftnstart';
    out += doc.initialEndnoteNumber;
    switch (doc.endnoteNumberFormat) {
    case FootEndnoteNumberFormat.Arabic:
        out += SLASH + 'saftnnar';
        break;
    case FootEndnoteNumberFormat.LowerCaseLetter:
        out += SLASH + 'saftnnalc';
        break;
    case FootEndnoteNumberFormat.LowerCaseRoman:
        out += SLASH + 'saftnnrlc';
        break;
    case FootEndnoteNumberFormat.UpperCaseLetter:
        out += SLASH + 'saftnnauc';
        break;
    case FootEndnoteNumberFormat.UpperCaseRoman:
        out += SLASH + 'saftnnruc';
        break;
    }
    if (doc.endnotePosition === EndnotePosition.DisplayEndOfDocument) {
        out += SLASH + 'aenddoc';
    } else if (doc.endnotePosition === EndnotePosition.DisplayEndOfSection) {
        out += SLASH + 'aendnotes';
    }
    return out;
}

/**
 * Gets the item before an item in its paragraph.
 *
 * @param {ParagraphItem} item - The item.
 * @returns {ParagraphItem | undefined} The previous item, or undefined for the first item.
 */
function previousSiblingOf(item: ParagraphItem): ParagraphItem | undefined {
    const paragraph: Paragraph | undefined = item.ownerParagraph;
    if (paragraph === undefined) {
        return undefined;
    }
    const items: ParagraphItem[] = paragraph.items.snapshot();
    const index: number = items.indexOf(item);
    return index > 0 ? items[index - 1] : undefined;
}

/**
 * Determines whether a field has a separator mark (the field has a result).
 *
 * @param {Field} field - The field.
 * @returns {boolean} True when the field has a separator.
 */
function fieldHasSeparator(field: Field): boolean {
    let paragraph: Paragraph | undefined = field.ownerParagraph;
    let depth: number = 0;
    let seen: boolean = false;
    while (paragraph !== undefined) {
        const items: ParagraphItem[] = paragraph.items.snapshot();
        for (let i: number = 0; i < items.length; i++) {
            const current: ParagraphItem = items[i];
            if (!seen) {
                seen = current === field;
                continue;
            }
            if (current instanceof Field) {
                depth++;
            } else if (current instanceof FieldMark) {
                if (current.fieldMarkType === FieldMarkType.Separator && depth === 0) {
                    return true;
                }
                if (current.fieldMarkType === FieldMarkType.End) {
                    if (depth === 0) {
                        return false;
                    }
                    depth--;
                }
            }
        }
        if (!seen) {
            return false;
        }
        const next: unknown = paragraph.nextSibling;
        paragraph = next instanceof Paragraph ? next : undefined;
    }
    return false;
}

/**
 * Determines whether the end mark of a field also writes the empty result of the field (`WriteFieldEnd`): the mark follows a
 * check box, a drop-down or a go-to button.
 *
 * @param {_RtfWriter} w - The writer.
 * @param {FieldMark} mark - The field mark.
 * @returns {boolean} True when the empty result is written.
 * @private
 */
export function writeFieldEnd(w: _RtfWriter, mark: FieldMark): boolean {
    return w.m.helper.writeFieldEnd(mark);
}

/**
 * Builds the field mark.
 *
 * @param {_RtfWriter} w - The writer.
 * @param {FieldMark} fieldMark - The field mark.
 * @returns {string} The RTF text.
 * @private
 */
export function buildFieldMark(w: _RtfWriter, fieldMark: FieldMark): string {
    if (w.currentField.length === 0) {
        return '';
    }
    const parent: Field = w.currentField[w.currentField.length - 1] as Field;
    const isSeparator: boolean = fieldMark.fieldMarkType === FieldMarkType.Separator;
    const hasSeparator: boolean = fieldHasSeparator(parent);
    let out: string = '';
    if (isSeparator || !hasSeparator) {
        let formFieldProperties: string = '';
        if (parent instanceof TextFormField) {
            formFieldProperties = w.m.list.buildTextFormField(parent);
        } else if (parent instanceof CheckBoxFormField) {
            formFieldProperties = w.m.list.buildCheckBox(parent);
        } else if (parent instanceof DropDownFormField) {
            formFieldProperties = w.m.list.buildDropDownField(parent);
        }
        if (formFieldProperties !== '') {
            out += formFieldProperties;
        }
    }
    if (isSeparator) {
        // Should write the end group mark for the field.
        if (!parent.isFormField()) {
            // MS Word writes an empty datafield for a hyperlink; without it Word reports an "Unknown Field Code Changed" revision.
            if (parent.fieldType === FieldType.Hyperlink) {
                out += '{' + SLASH + '*' + SLASH + 'datafield }';
            }
            out += '}';
        }
        out += '}{' + SLASH + 'fldrslt';
    } else if (!hasSeparator) {
        // Should write the end group mark for the field.
        if (!parent.isFormField()) {
            out += '}';
        }
        out += '}{' + SLASH + 'fldrslt}}';
        w.currentField.pop();
    } else if (!(previousSiblingOf(fieldMark) instanceof Field)) {
        out += '}}';
        w.currentField.pop();
    } else if (writeFieldEnd(w, fieldMark)) {
        out += '{' + SLASH + 'fldrslt}}';
        w.currentField.pop();
    } else {
        out += '}';
        w.currentField.pop();
    }
    if (w.isField && w.currentField.length === 0) {
        w.isField = false;
    }
    return out;
}

/**
 * Determines whether a field is locked (`w:fldLock` of its begin mark).
 *
 * @param {Field} field - The field.
 * @returns {boolean} True when the field is locked.
 */
function isLocked(field: Field): boolean {
    const attributes: ReadonlyArray<OpenXmlAttribute> = field.toOpenXml().attributes;
    for (let i: number = 0; i < attributes.length; i++) {
        if (attributes[i].localName === 'fldLock') {
            return attributes[i].value === '1' || attributes[i].value === 'true';
        }
    }
    return false;
}

/**
 * Builds the begin of a field (the field is on the field stack).
 *
 * @param {_RtfWriter} w - The writer.
 * @param {Field} field - The field.
 * @returns {string} The RTF text.
 * @private
 */
export function buildField(w: _RtfWriter, field: Field): string {
    w.isField = true;
    let out: string = '{' + SLASH + 'field';
    // The date and time fields are not preserved as static text (the document option does not exist in EJ2).
    if (isLocked(field)) {
        out += SLASH + 'fldlock';
    }
    out += '{' + SLASH + '*' + SLASH + 'fldinst{';
    // MS Word does not write the character formatting of the begin mark in an RTF file.
    if (field.fieldType !== FieldType.FieldNoteRef) {
        out += w.m.section.buildCharacterFormat(w, field.wireGroup.characterFormat);
    }
    return out;
}

/**
 * Builds a hyperlink item (`w:hyperlink`) as a HYPERLINK field whose result is the content of the link.
 *
 * @param {_RtfWriter} w - The writer.
 * @param {Hyperlink} link - The hyperlink.
 * @returns {string} The RTF text.
 * @private
 */
export function buildHyperlink(w: _RtfWriter, link: Hyperlink): string {
    const content: ReadonlyArray<ParagraphItem> = link.contentItems;
    // A text without a tracked change of its own goes first: a change on a part of the text is not one on the link.
    const texts: TextRange[] = content.filter((item: ParagraphItem): item is TextRange => item instanceof TextRange);
    const unchanged: TextRange | undefined = texts.filter((item: TextRange) => item.listRevisionsInternal().length === 0)[0];
    const source: TextRange | undefined = unchanged !== undefined ? unchanged : texts[0];
    const format: CharacterFormat | undefined = source === undefined ? undefined : source.characterFormat;
    let target: string | undefined;
    try {
        target = hyperlinkTarget(w.doc, link);
    } catch (error) {
        target = undefined;
    }
    let instruction: string = ' HYPERLINK';
    if (target !== undefined && target !== '') {
        instruction += ' "' + target + '"';
    }
    if (link.anchor !== undefined && link.anchor !== '') {
        instruction += ' ' + SLASH + 'l "' + link.anchor + '"';
    }
    if (link.tooltip !== undefined && link.tooltip !== '') {
        instruction += ' ' + SLASH + 'o "' + link.tooltip + '"';
    }
    if (link.tgtFrame !== undefined && link.tgtFrame !== '') {
        instruction += ' ' + SLASH + 't "' + link.tgtFrame + '"';
    }
    instruction += ' ';
    let out: string = '{' + SLASH + 'field{' + SLASH + '*' + SLASH + 'fldinst{';
    out += w.m.section.buildCharacterFormat(w, format);
    out += w.m.helper.buildTextRangeStr(w, format, w.m.helper.prepareText(w, instruction));
    out += '{' + SLASH + '*' + SLASH + 'datafield }';
    out += '}}{' + SLASH + 'fldrslt';
    for (let i: number = 0; i < content.length; i++) {
        out += buildParagraphItem(w, content[i]);
    }
    out += '}}';
    return out;
}

/**
 * Inserts the line break.
 *
 * @param {_RtfWriter} w - The writer.
 * @param {Break} brk - The break.
 * @returns {string} The RTF text.
 * @private
 */
export function insertLineBreak(w: _RtfWriter, brk: Break): string {
    let out: string = '{';
    out += w.m.section.buildCharacterFormat(w, brk.characterFormat);
    switch (brk.breakType) {
    case BreakType.LineBreak:
    case BreakType.TextWrappingBreak:
        // The clear type of a text wrapping break.
        switch (brk.clear) {
        case BreakClearType.Left:
            out += SLASH + 'lbr1';
            break;
        case BreakClearType.Right:
            out += SLASH + 'lbr2';
            break;
        case BreakClearType.All:
            out += SLASH + 'lbr3';
            break;
        default:
            break;
        }
        out += SLASH + 'line';
        break;
    case BreakType.PageBreak:
        out += SLASH + 'page';
        break;
    case BreakType.ColumnBreak:
        out += SLASH + 'column';
        break;
    }
    out += '}';
    return out;
}

/**
 * Builds the text range.
 *
 * @param {_RtfWriter} w - The writer.
 * @param {TextRange} textRange - The text range.
 * @returns {string} The RTF text.
 * @private
 */
export function buildTextRange(w: _RtfWriter, textRange: TextRange): string {
    // A special character (the reference mark of a footnote, a separator) is not text: the footnote writes its own mark.
    if (textRange.specialCharacter !== undefined) {
        return '';
    }
    const text: string = textRange.text.split(FOOTNOTE_SYMBOL).join('');
    if (text === '') {
        return '';
    }
    return w.m.helper.buildTextRangeStr(w, textRange.characterFormat, w.m.helper.prepareText(w, text));
}

/**
 * Inserts the bookmark end.
 *
 * @param {_RtfWriter} w - The writer.
 * @param {BookmarkEnd} bkmkEnd - The bookmark end.
 * @returns {string} The RTF text.
 * @private
 */
export function insertBkmkEnd(w: _RtfWriter, bkmkEnd: BookmarkEnd): string {
    void w;
    return '{' + SLASH + '*' + SLASH + 'bkmkend ' + w.m.helper.toAscii(bkmkEnd.name) + '}' + CRLF;
}

/**
 * Inserts the bookmark start.
 *
 * @param {_RtfWriter} w - The writer.
 * @param {BookmarkStart} bkmkStart - The bookmark start.
 * @returns {string} The RTF text.
 * @private
 */
export function insertBkmkStart(w: _RtfWriter, bkmkStart: BookmarkStart): string {
    void w;
    let out: string = '{' + SLASH + '*' + SLASH + 'bkmkstart ' + w.m.helper.toAscii(bkmkStart.name);
    if (bkmkStart.firstColumn >= 0) {
        out += SLASH + 'bkmkcolf' + bkmkStart.firstColumn;
    }
    if (bkmkStart.lastColumn >= 0) {
        out += SLASH + 'bkmkcoll' + (bkmkStart.lastColumn + 1);
    }
    out += '}' + CRLF;
    return out;
}

/**
 * Builds the begin of a TOC field (the TOC is a complex field in the EJ2 model).
 *
 * @param {_RtfWriter} w - The writer.
 * @param {Field} toc - The field of the table of contents.
 * @returns {string} The RTF text.
 * @private
 */
export function buildTocField(w: _RtfWriter, toc: Field): string {
    w.currentField.push(toc);
    return buildField(w, toc);
}
