import { OpenXmlAttribute, OpenXmlChild, OpenXmlElement } from '../../core/xml/index';
import { CharacterFormat, CharacterFormatSnapshot } from '../document/character-format';
import { Paragraph } from '../document/paragraph';
import { ParagraphItem } from '../document/paragraph-item';
import { TextRange } from '../document/text-range';
import { isWml, wmlAttr, wmlElement } from '../document/wml';
import { RunTrackChange } from '../revisions/index';
import { Hyperlink } from '../fields/index';
import { PageSetup } from '../sections/index';
import { TableRow } from '../tables/index';

/**
 * Author, date and revision-id source shared by every tracked change that one comparison writes.
 *
 * @private
 */
export class RevisionStamp {
    /** The author written on every change. */
    readonly author: string;
    /** The date written on every change, in `yyyy-MM-ddTHH:mm:ssZ` form. */
    readonly date: string;
    private nextId: number;

    /**
     * @param {string} author - The author name.
     * @param {Date} dateTime - The date and time.
     * @param {number} firstId - The first revision id.
     * @private
     */
    constructor(author: string, dateTime: Date, firstId: number) {
        this.author = author;
        this.date = formatRevisionDate(dateTime);
        this.nextId = firstId;
    }

    /**
     * @returns {number} A new unique revision id.
     * @private
     */
    allocateId(): number {
        const id: number = this.nextId;
        this.nextId += 1;
        return id;
    }

    /**
     * @returns {OpenXmlAttribute[]} The `w:id`, `w:author` and `w:date` attributes of a new change.
     * @private
     */
    attributes(): OpenXmlAttribute[] {
        return [wmlAttr('id', String(this.allocateId())), wmlAttr('author', this.author), wmlAttr('date', this.date)];
    }
}

/**
 * The run properties a format change records. DocIO leaves complex-script bold and italic out of them
 * (`FormatBase.IsNeedToConsideredKey`).
 *
 * @param {OpenXmlElement[]} properties - The `w:rPr` children before the change.
 * @returns {OpenXmlElement[]} The children to write inside `w:rPrChange`.
 * @private
 */
export function previousRunProperties(properties: OpenXmlElement[]): OpenXmlElement[] {
    return properties.filter((element: OpenXmlElement): boolean => !isWml(element, 'bCs') && !isWml(element, 'iCs'));
}

/**
 * Formats a date as the `xsd:dateTime` value Word writes in `w:date`.
 *
 * @param {Date} date - The date.
 * @returns {string} The formatted date, for example `2026-12-20T10:15:30Z`.
 * @private
 */
export function formatRevisionDate(date: Date): string {
    const pad: (value: number, width?: number) => string = (value: number, width: number = 2): string => {
        let text: string = String(value);
        while (text.length < width) {
            text = '0' + text;
        }
        return text;
    };
    // DocIO writes the local date and time of the supplied value; the trailing Z is the schema's date form.
    return pad(date.getFullYear(), 4) + '-' + pad(date.getMonth() + 1) + '-' + pad(date.getDate()) + 'T' +
        pad(date.getHours()) + ':' + pad(date.getMinutes()) + ':' + pad(date.getSeconds()) + 'Z';
}

/**
 * Writes tracked changes onto the model: insertions and deletions of paragraph items, paragraph marks and table rows,
 * and format changes of runs and paragraphs.
 *
 * @private
 */
export class RevisionMarker {
    private readonly stamp: RevisionStamp;
    private readonly created: RunTrackChange[] = [];

    /**
     * @param {RevisionStamp} stamp - The author, date and id source.
     * @private
     */
    constructor(stamp: RevisionStamp) {
        this.stamp = stamp;
    }

    /**
     * @returns {RevisionStamp} The stamp.
     * @private
     */
    get revisionStamp(): RevisionStamp {
        return this.stamp;
    }

    /**
     * Marks an item as inserted. An item that follows an item inserted by this comparison joins that change, so the
     * saved file holds one `w:ins` for a run of inserted items.
     *
     * @param {ParagraphItem} item - The item, already in its paragraph.
     * @param {ParagraphItem | undefined} previous - The item before it, if any.
     * @returns {void} Nothing is returned.
     * @private
     */
    markInserted(item: ParagraphItem, previous: ParagraphItem | undefined): void {
        this.mark(item, previous, 'ins');
    }

    /**
     * Marks an item as deleted.
     *
     * @param {ParagraphItem} item - The item.
     * @param {ParagraphItem | undefined} previous - The item before it, if any.
     * @returns {void} Nothing is returned.
     * @private
     */
    markDeleted(item: ParagraphItem, previous: ParagraphItem | undefined): void {
        this.mark(item, previous, 'del');
    }

    /**
     * @param {ParagraphItem} item - The item.
     * @param {'ins' | 'del'} kind - The kind.
     * @returns {boolean} True when the item carries a change of this kind.
     * @private
     */
    hasMark(item: ParagraphItem, kind: 'ins' | 'del'): boolean {
        return item.listRevisionsInternal().some((revision: { kind: string }): boolean => revision.kind === kind);
    }

    /**
     * Takes the deletion this comparison recorded off an item.
     *
     * @param {ParagraphItem} item - The item.
     * @returns {void} Nothing is returned.
     * @private
     */
    unmarkDeleted(item: ParagraphItem): void {
        this.unmark(item, 'del');
    }

    /**
     * Takes the insertion this comparison recorded off an item.
     *
     * @param {ParagraphItem} item - The item.
     * @returns {void} Nothing is returned.
     * @private
     */
    unmarkInserted(item: ParagraphItem): void {
        this.unmark(item, 'ins');
    }

    private unmark(item: ParagraphItem, kind: 'ins' | 'del'): void {
        for (const revision of item.listRevisionsInternal().slice()) {
            if (revision.kind === kind && this.created.indexOf(revision as RunTrackChange) >= 0) {
                item.removeContentRevision(revision);
            }
        }
    }

    private mark(item: ParagraphItem, previous: ParagraphItem | undefined, kind: 'ins' | 'del'): void {
        if (this.hasMark(item, kind)) {
            return;
        }
        let change: RunTrackChange | undefined;
        // A hyperlink writes its change inside itself, so it needs a change (and id) of its own.
        if (previous !== undefined && !(item instanceof Hyperlink) && !(previous instanceof Hyperlink)) {
            for (const candidate of previous.listRevisionsInternal()) {
                if (candidate.kind === kind && this.created.indexOf(candidate as RunTrackChange) >= 0) {
                    change = candidate as RunTrackChange;
                    break;
                }
            }
        }
        if (change === undefined) {
            change = RunTrackChange.createForItems(kind, this.stamp.allocateId(), this.stamp.author, this.stamp.date);
            this.created.push(change);
        }
        change.addMember(item);
        item.addContentRevision(change);
    }

    /**
     * Removes the format change record a copied paragraph mark brought along.
     *
     * @param {Paragraph} paragraph - The paragraph.
     * @returns {void} Nothing is returned.
     * @private
     */
    dropParagraphMarkFormatChange(paragraph: Paragraph): void {
        const format: CharacterFormat = paragraph.breakCharacterFormat;
        const snapshot: ReturnType<CharacterFormat['snapshot']> = format.snapshot();
        snapshot.rPrExtra = snapshot.rPrExtra.filter((element: OpenXmlElement): boolean => !isWml(element, 'rPrChange'));
        format.hydrate(snapshot);
    }

    /**
     * Marks the paragraph mark of a paragraph as inserted.
     *
     * @param {Paragraph} paragraph - The paragraph.
     * @returns {void} Nothing is returned.
     * @private
     */
    markParagraphMarkInserted(paragraph: Paragraph): void {
        this.setParagraphMarkChange(paragraph, 'ins');
    }

    /**
     * Marks the paragraph mark as deleted.
     *
     * @param {Paragraph} paragraph - The paragraph.
     * @returns {void} Nothing is returned.
     * @private
     */
    markParagraphMarkDeleted(paragraph: Paragraph): void {
        this.setParagraphMarkChange(paragraph, 'del');
    }

    /**
     * @param {Paragraph} paragraph - The paragraph.
     * @param {'ins' | 'del'} kind - The kind.
     * @returns {boolean} True when the paragraph mark carries a change of this kind.
     * @private
     */
    hasParagraphMarkChange(paragraph: Paragraph, kind: 'ins' | 'del'): boolean {
        return paragraph.breakCharacterFormat.snapshot().rPrExtra.some((element: OpenXmlElement): boolean => isWml(element, kind));
    }

    /**
     * Records an inserted paragraph mark as deleted instead.
     *
     * @param {Paragraph} paragraph - The paragraph.
     * @returns {void} Nothing is returned.
     * @private
     */
    turnParagraphMarkDeleted(paragraph: Paragraph): void {
        const format: CharacterFormat = paragraph.breakCharacterFormat;
        const snapshot: CharacterFormatSnapshot = format.snapshot();
        snapshot.rPrExtra = snapshot.rPrExtra.filter((element: OpenXmlElement): boolean => !isWml(element, 'ins'));
        format.hydrate(snapshot);
        this.setParagraphMarkChange(paragraph, 'del');
    }

    /**
     * Records a paragraph mark as inserted in place of a formatting change.
     *
     * @param {Paragraph} paragraph - The paragraph.
     * @returns {void} Nothing is returned.
     * @private
     */
    turnParagraphMarkInserted(paragraph: Paragraph): void {
        const format: CharacterFormat = paragraph.breakCharacterFormat;
        const snapshot: CharacterFormatSnapshot = format.snapshot();
        snapshot.rPrExtra = snapshot.rPrExtra.filter((element: OpenXmlElement): boolean => !isWml(element, 'rPrChange'));
        format.hydrate(snapshot);
        this.setParagraphMarkChange(paragraph, 'ins');
    }

    /**
     * Takes the deletion of a paragraph mark back.
     *
     * @param {Paragraph} paragraph - The paragraph.
     * @returns {void} Nothing is returned.
     * @private
     */
    keepParagraphMark(paragraph: Paragraph): void {
        const format: CharacterFormat = paragraph.breakCharacterFormat;
        const snapshot: CharacterFormatSnapshot = format.snapshot();
        snapshot.rPrExtra = snapshot.rPrExtra.filter((element: OpenXmlElement): boolean => !isWml(element, 'del'));
        format.hydrate(snapshot);
    }

    private setParagraphMarkChange(paragraph: Paragraph, kind: 'ins' | 'del'): void {
        const format: CharacterFormat = paragraph.breakCharacterFormat;
        const snapshot: CharacterFormatSnapshot = format.snapshot();
        if (snapshot.rPrExtra.some((element: OpenXmlElement): boolean => isWml(element, kind))) {
            return;
        }
        snapshot.rPrExtra = [wmlElement(kind, { attributes: this.stamp.attributes() })].concat(snapshot.rPrExtra);
        format.hydrate(snapshot);
    }

    /**
     * Records a character format change on a run: the properties the run had are kept in `w:rPrChange`.
     *
     * @param {TextRange} run - The run, which already has its new format.
     * @param {OpenXmlElement[]} previousProperties - The `w:rPr` children before the change.
     * @returns {void} Nothing is returned.
     * @private
     */
    markRunFormatChange(run: TextRange, previousProperties: OpenXmlElement[]): void {
        this.markFormatChange(run.characterFormat, previousProperties);
    }

    /**
     * Records a character format change (`w:rPrChange`) on the format of a run or a style.
     *
     * @param {CharacterFormat} format - The format, which already has its new values.
     * @param {OpenXmlElement[]} previousProperties - The `w:rPr` children before the change.
     * @returns {void} Nothing is returned.
     * @private
     */
    markFormatChange(format: CharacterFormat, previousProperties: OpenXmlElement[]): void {
        const snapshot: CharacterFormatSnapshot = format.snapshot();
        const change: OpenXmlElement = wmlElement('rPrChange', {
            attributes: this.stamp.attributes(),
            children: [wmlElement('rPr', { children: previousRunProperties(previousProperties) })]
        });
        snapshot.rPrExtra = snapshot.rPrExtra.filter((element: OpenXmlElement): boolean => !isWml(element, 'rPrChange')).concat([change]);
        format.hydrate(snapshot);
    }

    /**
     * Records a paragraph format change: the properties the paragraph had are kept in `w:pPrChange`.
     *
     * @param {Paragraph} paragraph - The paragraph, which already has its new format.
     * @param {OpenXmlElement[]} previousProperties - The `w:pPr` children before the change.
     * @returns {void} Nothing is returned.
     * @private
     */
    markParagraphFormatChange(paragraph: Paragraph, previousProperties: OpenXmlElement[]): void {
        paragraph.paragraphPropertyChange = wmlElement('pPrChange', {
            attributes: this.stamp.attributes(),
            children: [wmlElement('pPr', { children: previousProperties })]
        });
    }

    /**
     * Records a section format change (`w:sectPrChange`).
     *
     * @param {PageSetup} setup - The section properties that now hold the revised values.
     * @param {OpenXmlElement[]} previousProperties - The properties before the change.
     * @returns {void} Nothing is returned.
     * @private
     */
    markSectionFormatChange(setup: PageSetup, previousProperties: OpenXmlElement[]): void {
        setup.setSectionPropertyChange(wmlElement('sectPrChange', {
            attributes: this.stamp.attributes(),
            children: [wmlElement('sectPr', { children: previousProperties })]
        }));
    }

    /**
     * Marks a table row as inserted (`w:trPr/w:ins`).
     *
     * @param {TableRow} row - The row.
     * @returns {void} Nothing is returned.
     * @private
     */
    markRowInserted(row: TableRow): void {
        this.setRowChange(row, 'ins');
    }

    /**
     * Marks a table row as deleted (`w:trPr/w:del`).
     *
     * @param {TableRow} row - The row.
     * @returns {void} Nothing is returned.
     * @private
     */
    markRowDeleted(row: TableRow): void {
        this.setRowChange(row, 'del');
    }

    private setRowChange(row: TableRow, kind: 'ins' | 'del'): void {
        const current: OpenXmlElement | undefined = row.readTrPr();
        const children: OpenXmlChild[] = current === undefined ? [] : current.children.slice();
        if (children.some((child: OpenXmlChild): boolean => child.kind === 'element' && isWml(child, kind))) {
            return;
        }
        const change: OpenXmlElement = wmlElement(kind, { attributes: this.stamp.attributes() });
        // CT_TrPr: the row insertion and deletion follow the row properties and precede w:trPrChange.
        const at: number = children.findIndex((child: OpenXmlChild): boolean => child.kind === 'element' && isWml(child, 'trPrChange'));
        if (at < 0) {
            children.push(change);
        }
        else {
            children.splice(at, 0, change);
        }
        const next: OpenXmlElement = current === undefined
            ? wmlElement('trPr', { children })
            : { ...current, children };
        row.writeTrPr(next);
    }
}
