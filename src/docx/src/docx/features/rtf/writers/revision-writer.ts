/* eslint-disable security/detect-object-injection -- lookups by move tag into maps created without a prototype, and by integer index */
import { CharacterFormat } from '../../document/character-format';
import { ParagraphFormat } from '../../document/paragraph-format';
import { Paragraph } from '../../document/paragraph';
import { ParagraphItem } from '../../document/text-range';
import { wmlAttr, wmlElement } from '../../document/wml';
import { OpenXmlAttribute, OpenXmlElement } from '../../../core/xml/index';
import { tryParseFeatureInline } from '../../../core/registry/inline-handlers';
import { MoveRangeEnd, MoveRangeStart, RunTrackChange, TrackChangeKind } from '../../revisions/index';
import { _dttmToIso, _RtfRevisionTable } from '../dest/revision-table';
import { _RtfParagraphFormat, _RtfTabStop } from '../state/paragraph-state';
import { _RtfTextFormat } from '../state/text-format';
import { _copyTextFormat, _RtfCopyContext } from './char-format-writer';
import { _writeParagraphFormat, _writeTabs } from './paragraph-format-writer';

/**
 * A piece of the document that was read while a tracked change was in effect: a run or another item of a paragraph, or the
 * paragraph mark. Tracked changes are written to the document when it has been read (see {@link _RtfRevisionWriter.apply}).
 *
 * @private
 */
export interface _RtfRevisionEntry {
    readonly paragraph: Paragraph;
    /** The position among the runs of the paragraph, or -1 for the paragraph mark. */
    readonly slot: number;
    /** The item, or undefined for the paragraph mark. */
    readonly item: ParagraphItem | undefined;
    /** The character state in effect. */
    readonly format: _RtfTextFormat;
    /** The tags of the move ranges that were open (`\*\mvfmf`, `\*\mvtof`). */
    readonly fromTag: string | undefined;
    readonly toTag: string | undefined;
}

/**
 * The old paragraph formatting of a `{\*\oldpprops}` group.
 *
 * @private
 */
export interface _RtfOldParagraph {
    readonly pf: _RtfParagraphFormat;
    readonly tabs: _RtfTabStop[];
    readonly lineSpacingRule: boolean;
}

interface Mark {
    readonly kind: TrackChangeKind;
    readonly author: string;
    readonly date: string | undefined;
    readonly name: string | undefined;
}

interface Group {
    readonly paragraph: Paragraph;
    readonly key: string;
    readonly change: RunTrackChange;
    lastSlot: number;
}

const NOOP_CHARACTER_HOST: { notifyCharacterFormatMutation(): void } = {
    notifyCharacterFormatMutation(): void {
        // A format that is only built for comparison has nothing to notify.
    }
};

/**
 * Writes tracked changes to the document through the same objects the DOCX loader fills: a `RunTrackChange` on each item
 * of an insertion, deletion or move, `w:ins` and `w:del` and the move elements in the properties of a paragraph mark,
 * `w:rPrChange` in the character properties and `w:pPrChange` of a paragraph.
 *
 * @private
 */
export class _RtfRevisionWriter {
    private readonly table: _RtfRevisionTable;
    private nextId: number = 1;

    constructor(table: _RtfRevisionTable) {
        this.table = table;
    }

    /**
     * The attributes of a tracked change element.
     *
     * @param {string} author - The author.
     * @param {string | undefined} date - The date, or undefined.
     * @returns {OpenXmlAttribute[]} The attributes.
     */
    private attributes(author: string, date: string | undefined): OpenXmlAttribute[] {
        const attributes: OpenXmlAttribute[] = [wmlAttr('id', String(this.nextId++)), wmlAttr('author', author)];
        if (date !== undefined) {
            attributes.push(wmlAttr('date', date));
        }
        return attributes;
    }

    /**
     * Gives a run the `w:rPrChange` of a character formatting change: the old formatting is the state read in
     * `{\*\oldcprops}`. Nothing is recorded when the old formatting equals the new one.
     *
     * @param {CharacterFormat} target - The format of the run or the paragraph mark, already filled.
     * @param {_RtfTextFormat} current - The state of the run.
     * @param {_RtfCopyContext} context - The inputs the format was filled with.
     * @returns {void}
     */
    characterChange(target: CharacterFormat, current: _RtfTextFormat, context: _RtfCopyContext): void {
        if (!current.hasFormatChange || current.oldFormat === undefined) {
            return;
        }
        const old: CharacterFormat = new CharacterFormat(NOOP_CHARACTER_HOST);
        _copyTextFormat(old, current.oldFormat, context);
        const oldChildren: OpenXmlElement[] = old.buildRPrChildren();
        if (JSON.stringify(oldChildren) === JSON.stringify(target.buildRPrChildren())) {
            return;
        }
        const change: OpenXmlElement = wmlElement('rPrChange', {
            attributes: this.attributes(this.table.author(current.crAuthor), _dttmToIso(current.crDttm)),
            children: [wmlElement('rPr', { children: oldChildren })]
        });
        const snapshot: ReturnType<CharacterFormat['snapshot']> = target.snapshot();
        snapshot.rPrExtra = snapshot.rPrExtra.concat([change]);
        target.hydrate(snapshot);
    }

    /**
     * Gives a paragraph the `w:pPrChange` of a paragraph formatting change: the old formatting is the state read in
     * `{\*\oldpprops}`. Nothing is recorded when the old formatting equals the new one.
     *
     * @param {Paragraph} target - The paragraph, with its format already written.
     * @param {_RtfOldParagraph} old - The old formatting.
     * @param {number} author - The author index.
     * @param {number} dttm - The packed date.
     * @param {boolean} final - True for the last paragraph of the document, which gets no explicit defaults.
     * @param {ReadonlyArray<number>} styleTabs - The tab stops of the paragraph style.
     * @returns {void}
     */
    paragraphChange(target: Paragraph, old: _RtfOldParagraph, author: number, dttm: number, final: boolean,
                    styleTabs: ReadonlyArray<number>): void {
        const pf: _RtfParagraphFormat = old.pf.clone();
        if (!final) {
            pf.resetDefaults();
        }
        const scratch: ParagraphFormat = new ParagraphFormat({ notifyParagraphFormatMutation: (): void => undefined });
        _writeParagraphFormat(scratch, pf, old.lineSpacingRule);
        if (!final) {
            _writeTabs(scratch, old.tabs, styleTabs);
        }
        const oldChildren: OpenXmlElement[] = scratch.buildPPrChildren();
        if (JSON.stringify(oldChildren) === JSON.stringify(target.paragraphFormat.buildPPrChildren())) {
            return;
        }
        target.paragraphPropertyChange = wmlElement('pPrChange', {
            attributes: this.attributes(this.table.author(author), _dttmToIso(dttm)),
            children: [wmlElement('pPr', { children: oldChildren })]
        });
    }

    /**
     * The tracked changes (insertion, deletion, move) of an entry. A move is only a move when both of its ranges were
     * announced and the entry is inside one; otherwise it is a plain insertion or deletion. The author and the date of a
     * move are those of its range.
     *
     * @param {_RtfRevisionEntry} entry - The entry.
     * @returns {Mark[]} The changes, the insertion first.
     */
    private marksOf(entry: _RtfRevisionEntry): Mark[] {
        const format: _RtfTextFormat = entry.format;
        const table: _RtfRevisionTable = this.table;
        const marks: Mark[] = [];
        if (format.revInserted) {
            const range: string | undefined = format.moveTo && table.isMove(entry.toTag) ? entry.toTag : undefined;
            if (range !== undefined) {
                const data: { author: number | undefined; dttm: number | undefined } = table.toRanges[range];
                marks.push({
                    kind: 'moveTo', name: range,
                    author: table.author(data.author !== undefined ? data.author : format.revInsAuthor),
                    date: _dttmToIso(data.dttm !== undefined ? data.dttm : format.revInsDttm)
                });
            } else {
                marks.push({ kind: 'ins', name: undefined, author: table.author(format.revInsAuthor), date: _dttmToIso(format.revInsDttm) });
            }
        }
        if (format.revDeleted) {
            const range: string | undefined = format.moveFrom && table.isMove(entry.fromTag) ? entry.fromTag : undefined;
            if (range !== undefined) {
                const data: { author: number | undefined; dttm: number | undefined } = table.fromRanges[range];
                marks.push({
                    kind: 'moveFrom', name: range,
                    author: table.author(data.author !== undefined ? data.author : format.revDelAuthor),
                    date: _dttmToIso(data.dttm !== undefined ? data.dttm : format.revDelDttm)
                });
            } else {
                marks.push({ kind: 'del', name: undefined, author: table.author(format.revDelAuthor), date: _dttmToIso(format.revDelDttm) });
            }
        }
        return marks;
    }

    /**
     * Creates the tracked change that covers adjacent items.
     *
     * @param {Mark} mark - The change.
     * @returns {RunTrackChange | undefined} The change, with no item yet.
     */
    private createChange(mark: Mark): RunTrackChange | undefined {
        // A deletion written back by the DOCX saver keeps deleted text as w:delText only when a run of that kind was parsed into it,
        // so the change is parsed from an element with such a (dummy) run; the run is dropped again below.
        const dummy: OpenXmlElement[] = mark.kind === 'del'
            ? [wmlElement('r', { children: [wmlElement('delText'), wmlElement('delInstrText')] })] : [];
        const element: OpenXmlElement = wmlElement(mark.kind, { attributes: this.attributes(mark.author, mark.date), children: dummy });
        const inline: ReturnType<typeof tryParseFeatureInline> = tryParseFeatureInline(element);
        const parsed: unknown = inline === undefined ? undefined : inline.value;
        if (!(parsed instanceof RunTrackChange)) {
            return undefined;
        }
        // Spread over no items yet: the change is stored on the items that are added to it, as the DOCX loader does.
        parsed.expandToItems();
        (parsed.members() as ParagraphItem[]).length = 0;
        if (mark.name !== undefined) {
            const id: number = this.nextId++;
            parsed.absorbMoveRange(
                new MoveRangeStart(mark.kind === 'moveFrom' ? 'moveFrom' : 'moveTo', id, mark.name, mark.author, mark.date),
                new MoveRangeEnd(mark.kind === 'moveFrom' ? 'moveFrom' : 'moveTo', id));
        }
        return parsed;
    }

    /**
     * Writes the tracked changes of the entries. Adjacent items of one paragraph with the same type, author, date (and move)
     * share one change.
     *
     * @param {_RtfRevisionEntry[]} entries - The entries, in document order.
     * @returns {void}
     */
    apply(entries: ReadonlyArray<_RtfRevisionEntry>): void {
        const open: { ins: Group | undefined; del: Group | undefined } = { ins: undefined, del: undefined };
        for (let i: number = 0; i < entries.length; i++) {
            const entry: _RtfRevisionEntry = entries[i];
            const marks: Mark[] = this.marksOf(entry);
            if (entry.item === undefined) {
                this.markChanges(entry.paragraph, marks);
                continue;
            }
            // The deletion goes first: the DOCX saver writes the first change of an item only, and a text that is inserted and
            // deleted must not come out as plain inserted text.
            for (let m: number = marks.length - 1; m >= 0; m--) {
                const mark: Mark = marks[m];
                const insertSide: boolean = mark.kind === 'ins' || mark.kind === 'moveTo';
                const key: string = mark.kind + '|' + mark.author + '|' + (mark.date === undefined ? '' : mark.date) + '|'
                    + (mark.name === undefined ? '' : mark.name);
                let group: Group | undefined = insertSide ? open.ins : open.del;
                const continues: boolean = group !== undefined && group.paragraph === entry.paragraph && group.key === key
                    && (entry.slot === group.lastSlot + 1 || entry.slot === group.lastSlot);
                if (group !== undefined && continues) {
                    group.lastSlot = entry.slot;
                } else {
                    const change: RunTrackChange | undefined = this.createChange(mark);
                    group = change === undefined ? undefined
                        : { paragraph: entry.paragraph, key: key, change: change, lastSlot: entry.slot };
                    if (insertSide) { open.ins = group; } else { open.del = group; }
                }
                if (group !== undefined) {
                    entry.item.addContentRevision(group.change);
                    group.change.addMember(entry.item);
                }
            }
        }
    }

    /**
     * Writes the tracked changes of a paragraph mark: `w:ins`, `w:del`, `w:moveTo` or `w:moveFrom` in its run properties.
     *
     * @param {Paragraph} paragraph - The paragraph.
     * @param {Mark[]} marks - The changes.
     * @returns {void}
     */
    private markChanges(paragraph: Paragraph, marks: Mark[]): void {
        if (marks.length === 0) {
            return;
        }
        const format: CharacterFormat = paragraph.breakCharacterFormat;
        const snapshot: ReturnType<CharacterFormat['snapshot']> = format.snapshot();
        const added: OpenXmlElement[] = marks.map((mark: Mark): OpenXmlElement =>
            wmlElement(mark.kind, { attributes: this.attributes(mark.author, mark.date) }));
        snapshot.rPrExtra = added.concat(snapshot.rPrExtra);
        format.hydrate(snapshot);
    }
}
