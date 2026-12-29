/**
 * Paragraph operations over an index range of one text body (task 9.1): alignment, bullets and numbering, indent level
 * with the margin/indent helper.
 *
 * @remarks Every operation plans the new `a:pPr` of each paragraph first (cloned, never edited in place), then publishes
 * all paragraphs at once and calls the mutation hook exactly once; when nothing differs, nothing is written and the hook
 * does not run. See `docs/ooxml-mapping/paragraph-operations.md` for the PowerPoint margin numbers.
 */
import { OoxmlAttribute, OoxmlElement, OoxmlText, serializeXml } from '../xml/dom';
import { asMutable, findChild } from '../shapes/dom-utils';
import { ShapeTextError, partNameOptions } from '../shapes/errors';
import { DEFAULT_SECURITY_LIMITS, SecurityLimits } from '../security/limits';
import { cloneElement } from './text-range-write-utils';
import { listParagraphElements } from './text-span';
import { Paragraph } from './paragraph';
import { ListFormat, ListType, isNumberedListStyle } from './list-format';
import { HorizontalAlignmentTypeValue, isHorizontalAlignmentType } from './paragraph-format-types';
import { ParagraphBullet, ParagraphFormatMixed, ParagraphRangeState, ResolvedParagraphFormat } from './paragraph-range-types';

/** Points per PowerPoint hanging-indent step, see {@link BULLET_HANGING_EMU}. */
const EMU_PER_POINT: number = 12700;
/**
 * Hanging indent PowerPoint writes when a bullet is switched on for a paragraph whose list style gives it none:
 * `marL = 342900 + level * 457200`, `indent = -342900`. Internal constant; documented in the mapping doc.
 *
 * @internal
 */
export const BULLET_HANGING_EMU: number = 342900;
/** Step between list levels in PowerPoint's default text styles (`lvl2pPr marL = lvl1pPr marL + 457200`). @internal */
export const LEVEL_STEP_EMU: number = 457200;
const MAX_LEVEL: number = 8;
const START_AT_MAX: number = 32767;
const MIXED: ParagraphFormatMixed = 'mixed';

/** Optional inherited paragraph values, supplied by the owning slide. @internal */
export type ParagraphResolver = (paragraphIndex: number) => ResolvedParagraphFormat;

/**
 * @param {Paragraph} paragraph - Paragraph handle.
 * @returns {ParagraphBullet | undefined} Direct bullet, read through the existing {@link ListFormat} getters.
 */
function readBullet(paragraph: Paragraph): ParagraphBullet | undefined {
    const list: ListFormat = paragraph.listFormat;
    switch (list.type) {
    case ListType.None: return { kind: 'none' };
    case ListType.Picture: return { kind: 'picture' };
    case ListType.Bulleted: {
        const character: string | undefined = list.bulletCharacter;
        const fontName: string | undefined = list.fontName;
        return character === undefined ? undefined : fontName === undefined ? { kind: 'character', character } :
            { kind: 'character', character, fontName };
    }
    case ListType.Numbered: {
        const style = list.numberStyle; const startAt: number | undefined = list.startValue;
        return style === undefined ? undefined : startAt === undefined ? { kind: 'numbered', style } : { kind: 'numbered', style, startAt };
    }
    default: return undefined;
    }
}

/**
 * Clears named direct children / attributes that the existing setters cannot clear.
 *
 * @param {OoxmlElement | undefined} element - Detached `pPr` or `buAutoNum`.
 * @param {ReadonlyArray<string>} children - Child local names to remove.
 * @param {string} attribute - Attribute to remove, or empty.
 * @returns {void} Mutates the detached element.
 */
function clearParts(element: OoxmlElement | undefined, children: ReadonlyArray<string>, attribute: string): void {
    if (element === undefined) { return; }
    if (children.length > 0) {
        asMutable(element).children = element.children.filter((child: OoxmlElement | OoxmlText): boolean =>
            !(child.kind === 'element' && children.indexOf(child.localName) >= 0));
    }
    if (attribute.length > 0) {
        asMutable(element).attributes = element.attributes.filter((a: OoxmlAttribute): boolean =>
            !(a.namespaceUri === '' && a.localName === attribute));
    }
}

/**
 * @param {Paragraph} paragraph - Detached paragraph handle.
 * @returns {OoxmlElement | undefined} Its `pPr`.
 */
function pPrOf(paragraph: Paragraph): OoxmlElement | undefined {
    const element: OoxmlElement = paragraph.getElement();
    return findChild(element, element.namespaceUri, 'pPr');
}

/**
 * Paragraph operations for paragraphs `firstIndex` to `lastIndex` of one text body. Obtain through
 * {@link TextBody.getParagraphRange}, or {@link Slide.getParagraphRange} to make bullet and indent decisions with
 * the inherited list styles.
 *
 * @remarks Assigning a property writes the **direct** value on every paragraph of the range; assigning `undefined`
 * clears it back to inherited. Reading a property returns the common direct value, or `undefined` when no paragraph
 * authors one or the paragraphs differ; {@link ParagraphRange.state} tells those apart with `'mixed'`. Inherited
 * values are read with {@link Slide.resolveParagraphFormat}, never from here.
 *
 * @public
 */
export class ParagraphRange {
    /** Zero-based first paragraph. */
    readonly firstIndex: number;
    /** Zero-based last paragraph, inclusive. */
    readonly lastIndex: number;
    private readonly txBody: OoxmlElement;
    private readonly partName: string | undefined;
    private readonly onMutate: (() => void) | undefined;
    private readonly resolver: ParagraphResolver | undefined;
    private readonly limits: SecurityLimits;
    /**
     * @param {OoxmlElement} txBody - Live text body.
     * @param {number} firstIndex - First paragraph.
     * @param {number} lastIndex - Last paragraph (inclusive).
     * @param {string} partName - Diagnostic owner.
     * @param {Function} onMutate - Document mutation hook.
     * @param {Function} resolver - Optional inherited-format lookup from the owning slide.
     * @param {SecurityLimits} limits - Owning body limits.
     * @internal
     */
    constructor(txBody: OoxmlElement, firstIndex: number, lastIndex: number, partName?: string, onMutate?: () => void,
                resolver?: ParagraphResolver, limits: SecurityLimits = DEFAULT_SECURITY_LIMITS) {
        this.txBody = txBody; this.firstIndex = firstIndex; this.lastIndex = lastIndex; this.partName = partName;
        this.onMutate = onMutate; this.resolver = resolver; this.limits = limits;
        this.paragraphs();
    }
    /**
     * Direct paragraph state with a `'mixed'` marker per property.
     *
     * @returns {ParagraphRangeState} Snapshot at call time.
     */
    get state(): ParagraphRangeState {
        const handles: Paragraph[] = this.paragraphs().map((element: OoxmlElement): Paragraph => this.handle(element));
        const common = <T>(read: (paragraph: Paragraph) => T | undefined): T | undefined | ParagraphFormatMixed => {
            const first: string = JSON.stringify(read(handles[0]));
            for (let i: number = 1; i < handles.length; i++) { if (JSON.stringify(read(handles[i])) !== first) { return MIXED; } }
            return read(handles[0]);
        };
        return {
            horizontalAlignment: common<HorizontalAlignmentTypeValue>((p: Paragraph) => p.horizontalAlignment),
            indentLevel: common<number>((p: Paragraph) => p.level),
            leftIndent: common<number>((p: Paragraph) => p.leftIndent),
            firstLineIndent: common<number>((p: Paragraph) => p.firstLineIndent),
            bullet: common<ParagraphBullet>(readBullet)
        };
    }
    /**
     * Horizontal alignment (`a:pPr/@algn`): `l`, `ctr`, `r`, `just` (and the other `ST_TextAlignType` tokens);
     * `undefined` clears it back to inherited.
     *
     * @returns {HorizontalAlignmentTypeValue | undefined} Common direct value.
     */
    get horizontalAlignment(): HorizontalAlignmentTypeValue | undefined { return only(this.state.horizontalAlignment); }
    set horizontalAlignment(value: HorizontalAlignmentTypeValue | undefined) {
        if (value !== undefined && value !== null && !isHorizontalAlignmentType(value)) {
            throw new ShapeTextError('horizontalAlignment must be a HorizontalAlignmentType token', partNameOptions(this.partName));
        }
        const next: HorizontalAlignmentTypeValue | undefined = value === null ? undefined : value;
        this.edit((paragraph: Paragraph): void => { paragraph.horizontalAlignment = next; });
    }
    /**
     * Direct bullet: none, character (with optional bullet typeface) or auto-numbered (scheme, optional start number).
     * `undefined` removes the direct bullet (and its typeface) so the paragraph inherits.
     *
     * @remarks Written through the existing `Paragraph.listFormat` setters. Switching a bullet on gives a paragraph
     * without a hanging indent PowerPoint's (`marL = 342900 + level * 457200`, `indent = -342900`); an inherited or
     * direct hanging indent is kept. Switching it off writes `marL=0` and `indent=0` when a bullet or margins were in
     * effect. Bullet colour and size are preserved. Through {@link Slide.getParagraphRange} the decisions use the
     * inherited list styles; from {@link TextBody.getParagraphRange} only direct values are known. Assigning
     * `{ kind: 'picture' }` throws.
     * @returns {ParagraphBullet | undefined} Common direct bullet.
     */
    get bullet(): ParagraphBullet | undefined { return only(this.state.bullet); }
    set bullet(value: ParagraphBullet | undefined) {
        const bullet: ParagraphBullet | undefined = value === null ? undefined : value;
        this.validateBullet(bullet);
        this.edit((paragraph: Paragraph, index: number): void => { this.applyBullet(paragraph, bullet, index); });
    }
    /**
     * Direct list level (`a:pPr/@lvl`, 0 to 8); `undefined` clears it. Only the level attribute changes; use
     * {@link ParagraphRange.increaseIndentLevel} / {@link ParagraphRange.decreaseIndentLevel} to move margins with it.
     *
     * @returns {number | undefined} Common direct level.
     */
    get indentLevel(): number | undefined { return only(this.state.indentLevel); }
    set indentLevel(value: number | undefined) {
        if (value !== undefined && value !== null && (!Number.isInteger(value) || value < 0 || value > MAX_LEVEL)) {
            throw new ShapeTextError('indentLevel must be an integer from 0 to 8', partNameOptions(this.partName));
        }
        this.edit((paragraph: Paragraph): void => {
            if (value === undefined || value === null) { clearParts(pPrOf(paragraph), [], 'lvl'); } else { paragraph.indentLevelNumber = value; }
        });
    }
    /**
     * Moves each paragraph one level deeper (Tab / "Increase List Level"), up to level 8.
     *
     * @remarks Sets `lvl`; a paragraph that authors `marL` has it moved by one level step (457200 EMU, 36 pt), as
     * PowerPoint's default styles space levels; otherwise margins keep coming from the inherited level style.
     * @returns {boolean} Whether any paragraph changed.
     */
    increaseIndentLevel(): boolean { return this.shiftLevel(1); }
    /**
     * Moves each paragraph one level up (Shift+Tab / "Decrease List Level"), down to level 0.
     *
     * @remarks The reverse of {@link ParagraphRange.increaseIndentLevel}; an authored `marL` never goes below 0.
     * @returns {boolean} Whether any paragraph changed.
     */
    decreaseIndentLevel(): boolean { return this.shiftLevel(-1); }
    /**
     * Starts the numbering of the selected paragraphs at `startAt`: sets `startAt` on every numbered paragraph of the range.
     *
     * @remarks OOXML has no restart flag. A numbered run is consecutive paragraphs of the same level with the same
     * scheme and start value, so a different `startAt` begins a new run. The value is always written explicitly,
     * including 1. Paragraphs that are not numbered are left alone.
     * @param {number} startAt - Start number, 1 to 32767.
     * @returns {boolean} Whether any paragraph changed.
     */
    restartNumbering(startAt: number = 1): boolean {
        if (!Number.isInteger(startAt) || startAt < 1 || startAt > START_AT_MAX) {
            throw new ShapeTextError('startAt must be an integer from 1 to 32767', partNameOptions(this.partName));
        }
        return this.edit((paragraph: Paragraph): void => {
            if (paragraph.listFormat.type === ListType.Numbered) { paragraph.listFormat.startValue = startAt; }
        });
    }
    /**
     * Makes the selected numbered paragraphs continue the preceding list: removes their explicit `startAt`.
     *
     * @returns {boolean} Whether any paragraph changed.
     */
    continueNumbering(): boolean {
        return this.edit((paragraph: Paragraph): void => {
            const pPr: OoxmlElement | undefined = pPrOf(paragraph);
            clearParts(pPr === undefined ? undefined : findChild(pPr, pPr.namespaceUri, 'buAutoNum'), [], 'startAt');
        });
    }
    private shiftLevel(delta: number): boolean {
        return this.edit((paragraph: Paragraph): void => {
            const direct: number | undefined = paragraph.level;
            const level: number = direct === undefined ? 0 : direct;
            const next: number = Math.max(0, Math.min(MAX_LEVEL, level + delta));
            if (next === level) { return; }
            paragraph.indentLevelNumber = next;
            const marL: number | undefined = paragraph.leftIndent;
            if (marL !== undefined) { paragraph.leftIndent = Math.max(0, marL + delta * LEVEL_STEP_EMU / EMU_PER_POINT); }
        });
    }
    private validateBullet(bullet: ParagraphBullet | undefined): void {
        if (bullet === undefined) { return; }
        const fail = (message: string): ShapeTextError => new ShapeTextError(message, partNameOptions(this.partName));
        if (bullet.kind === 'character') {
            if (typeof bullet.character !== 'string' || bullet.character.length === 0) { throw fail('bullet character must be a non-empty string'); }
            if (bullet.fontName !== undefined && (typeof bullet.fontName !== 'string' || bullet.fontName.length === 0)) {
                throw fail('bullet fontName must be a non-empty string');
            }
        } else if (bullet.kind === 'numbered') {
            if (!isNumberedListStyle(bullet.style)) { throw fail('numbered bullet style must be a NumberedListStyle token'); }
            if (bullet.startAt !== undefined && (!Number.isInteger(bullet.startAt) || bullet.startAt < 1 || bullet.startAt > START_AT_MAX)) {
                throw fail('startAt must be an integer from 1 to 32767');
            }
        } else if (bullet.kind !== 'none') { throw fail('Only none, character and numbered bullets can be assigned'); }
    }
    private applyBullet(paragraph: Paragraph, bullet: ParagraphBullet | undefined, paragraphIndex: number): void {
        const list: ListFormat = paragraph.listFormat;
        const before: ParagraphBullet | undefined = readBullet(paragraph);
        const inherited: ResolvedParagraphFormat | undefined = this.resolver === undefined ? undefined : this.resolver(paragraphIndex);
        const hadMargins: boolean = paragraph.leftIndent !== undefined || paragraph.firstLineIndent !== undefined;
        const wasBulleted: boolean = before !== undefined ? before.kind !== 'none' : inherited !== undefined && inherited.isBulleted;
        const typeface = (): void => { clearParts(pPrOf(paragraph), ['buFont', 'buFontTx'], ''); };
        if (bullet === undefined) { list.type = undefined; typeface(); return; }
        if (bullet.kind === 'none') {
            list.type = ListType.None;
            if (hadMargins || wasBulleted) { paragraph.leftIndent = 0; paragraph.firstLineIndent = 0; }
            return;
        }
        typeface();
        if (bullet.kind === 'character') {
            list.bulletCharacter = bullet.character;
            if (bullet.fontName !== undefined) { list.fontName = bullet.fontName; }
        } else if (bullet.kind === 'numbered') {
            list.numberStyle = bullet.style;
            if (bullet.startAt !== undefined) { list.startValue = bullet.startAt; } else {
                const pPr: OoxmlElement | undefined = pPrOf(paragraph);
                clearParts(pPr === undefined ? undefined : findChild(pPr, pPr.namespaceUri, 'buAutoNum'), [], 'startAt');
            }
        }
        const direct: number | undefined = paragraph.firstLineIndent;
        const effective: number = direct !== undefined ? direct : inherited === undefined ? 0 : inherited.firstLineIndent;
        if (effective >= 0) {
            const level: number = paragraph.level === undefined ? 0 : paragraph.level;
            paragraph.leftIndent = (BULLET_HANGING_EMU + level * LEVEL_STEP_EMU) / EMU_PER_POINT;
            paragraph.firstLineIndent = -BULLET_HANGING_EMU / EMU_PER_POINT;
        }
    }
    private handle(element: OoxmlElement): Paragraph {
        return new Paragraph(element, this.limits, this.partName, undefined);
    }
    private paragraphs(): OoxmlElement[] {
        const all: OoxmlElement[] = listParagraphElements(this.txBody);
        if (!Number.isSafeInteger(this.firstIndex) || !Number.isSafeInteger(this.lastIndex) || this.firstIndex < 0 ||
            this.lastIndex < this.firstIndex || this.lastIndex >= all.length) {
            throw new ShapeTextError('Invalid paragraph range', partNameOptions(this.partName));
        }
        return all.slice(this.firstIndex, this.lastIndex + 1);
    }
    /**
     * Runs the existing `Paragraph` setters on a detached copy of each paragraph, then publishes only the changed
     * `pPr` elements, so runs keep their identity and the hook runs once.
     *
     * @param {Function} mutator - Edit applied through a hook-less `Paragraph` over the copy.
     * @returns {boolean} Whether any paragraph changed.
     */
    private edit(mutator: (paragraph: Paragraph, paragraphIndex: number) => void): boolean {
        const plans: Array<{ readonly paragraph: OoxmlElement; readonly children: Array<OoxmlElement | OoxmlText> }> = [];
        this.paragraphs().forEach((live: OoxmlElement, offset: number): void => {
            const copy: OoxmlElement = cloneElement(live);
            mutator(this.handle(copy), this.firstIndex + offset);
            const before: OoxmlElement | undefined = findChild(live, live.namespaceUri, 'pPr');
            const after: OoxmlElement | undefined = findChild(copy, copy.namespaceUri, 'pPr');
            const emptied: boolean = after !== undefined && after.attributes.length === 0 && after.children.length === 0;
            const next: OoxmlElement | undefined = emptied && before === undefined ? undefined : after;
            const same: boolean = before === undefined ? next === undefined : next !== undefined && serializeXml(before) === serializeXml(next);
            if (same) { return; }
            const children: Array<OoxmlElement | OoxmlText> = [];
            if (before === undefined && next !== undefined) { children.push(next); }
            live.children.forEach((child: OoxmlElement | OoxmlText): void => {
                if (child === before) { if (next !== undefined) { children.push(next); } } else { children.push(child); }
            });
            plans.push({ paragraph: live, children });
        });
        plans.forEach((plan): void => { asMutable(plan.paragraph).children = plan.children; });
        if (plans.length > 0 && this.onMutate) { this.onMutate(); }
        return plans.length > 0;
    }
}

/**
 * @param {*} value - Common-or-mixed value.
 * @returns {*} The value, or `undefined` for mixed.
 */
function only<T>(value: T | undefined | ParagraphFormatMixed): T | undefined {
    return value === MIXED ? undefined : value;
}
