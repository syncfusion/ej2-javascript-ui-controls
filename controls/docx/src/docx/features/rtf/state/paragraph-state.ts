/* eslint-disable security/detect-object-injection -- integer indexes and fixed edge names into small arrays and objects this module creates */
import { _RtfFrame } from './frame-state';
import { BorderStyle, ShadingPattern, TabJustification, TabLeader } from '../../document/paragraph-format';

/**
 * One border of a paragraph. A field is undefined until a word sets it.
 *
 * @private
 */
export interface _RtfParagraphBorder {
    /** DOM border style, for example `single`. */
    style: BorderStyle | undefined;
    /** Width in points. */
    width: number | undefined;
    /** `RRGGBB`, `auto`, or undefined when not set. */
    color: string | undefined;
    /** Space between border and text in points. */
    space: number | undefined;
    shadow: boolean | undefined;
}

/**
 * The borders a paragraph can have. `between` and `bar` are written only when a word sets them.
 *
 * @private
 */
export type _RtfBorderEdge = 'top' | 'left' | 'bottom' | 'right' | 'bar' | 'between';

/**
 * @private
 */
export const _RTF_BORDER_EDGES: _RtfBorderEdge[] = ['top', 'left', 'bottom', 'right', 'bar', 'between'];

/**
 * How a line height is read: `multiple` means a multiple of single spacing (12 points is one line).
 *
 * @private
 */
export type _RtfLineRule = 'multiple' | 'atLeast' | 'exactly';

/**
 * A bag of paragraph properties; an unset property is undefined. This mirrors the reference's paragraph format:
 * it is written to the paragraph at paragraph end, and defaults are filled in explicitly by {@link resetDefaults}.
 *
 * @private
 */
export class _RtfParagraphFormat {
    alignment: 'left' | 'center' | 'right' | 'justify' | undefined = undefined;
    leftIndent: number | undefined = undefined;
    rightIndent: number | undefined = undefined;
    firstLineIndent: number | undefined = undefined;
    spaceBefore: number | undefined = undefined;
    spaceAfter: number | undefined = undefined;
    spaceBeforeAuto: boolean | undefined = undefined;
    spaceAfterAuto: boolean | undefined = undefined;
    /** Points; negative together with the `exactly` rule until `\slmult` follows (as in the reference). */
    lineSpacing: number | undefined = undefined;
    lineRule: _RtfLineRule | undefined = undefined;
    keepLines: boolean | undefined = undefined;
    keepFollow: boolean | undefined = undefined;
    pageBreakBefore: boolean | undefined = undefined;
    pageBreakAfter: boolean | undefined = undefined;
    widowControl: boolean | undefined = undefined;
    suppressLineNumbers: boolean | undefined = undefined;
    suppressAutoHyphens: boolean | undefined = undefined;
    wordWrap: boolean | undefined = undefined;
    autoSpaceDE: boolean | undefined = undefined;
    autoSpaceDN: boolean | undefined = undefined;
    contextualSpacing: boolean | undefined = undefined;
    mirrorIndents: boolean | undefined = undefined;
    bidi: boolean | undefined = undefined;
    /** 0-8 for heading levels 1-9, 9 for body text. */
    outlineLevel: number | undefined = undefined;
    /** `RRGGBB`. */
    backColor: string | undefined = undefined;
    /** `RRGGBB`. */
    foreColor: string | undefined = undefined;
    /** DOM shading pattern. */
    shadingPattern: ShadingPattern | undefined = undefined;
    top: _RtfParagraphBorder | undefined = undefined;
    left: _RtfParagraphBorder | undefined = undefined;
    bottom: _RtfParagraphBorder | undefined = undefined;
    right: _RtfParagraphBorder | undefined = undefined;
    bar: _RtfParagraphBorder | undefined = undefined;
    between: _RtfParagraphBorder | undefined = undefined;
    /** Positioned-paragraph (text frame) properties; undefined when no frame word was read. */
    frame: _RtfFrame | undefined = undefined;

    /**
     * Gets a border for update, creating it when missing.
     *
     * @param {_RtfBorderEdge} edge - The border.
     * @returns {_RtfParagraphBorder} The border.
     */
    border(edge: _RtfBorderEdge): _RtfParagraphBorder {
        let b: _RtfParagraphBorder | undefined = this.read(edge);
        if (b === undefined) {
            b = { style: undefined, width: undefined, color: undefined, space: undefined, shadow: undefined };
            this.write(edge, b);
        }
        return b;
    }

    /**
     * Reads a border without creating it.
     *
     * @param {_RtfBorderEdge} edge - The border.
     * @returns {_RtfParagraphBorder | undefined} The border, or undefined.
     */
    read(edge: _RtfBorderEdge): _RtfParagraphBorder | undefined {
        switch (edge) {
        case 'top': return this.top;
        case 'left': return this.left;
        case 'bottom': return this.bottom;
        case 'right': return this.right;
        case 'bar': return this.bar;
        default: return this.between;
        }
    }

    private write(edge: _RtfBorderEdge, value: _RtfParagraphBorder | undefined): void {
        switch (edge) {
        case 'top': this.top = value; break;
        case 'left': this.left = value; break;
        case 'bottom': this.bottom = value; break;
        case 'right': this.right = value; break;
        case 'bar': this.bar = value; break;
        default: this.between = value; break;
        }
    }

    /**
     * Copies every property that is set in `source` over this format. Properties the source lacks are kept.
     *
     * @param {_RtfParagraphFormat} source - The format to copy from.
     * @returns {void}
     */
    copyFrom(source: _RtfParagraphFormat): void {
        this.alignment = pick(source.alignment, this.alignment);
        this.leftIndent = pick(source.leftIndent, this.leftIndent);
        this.rightIndent = pick(source.rightIndent, this.rightIndent);
        this.firstLineIndent = pick(source.firstLineIndent, this.firstLineIndent);
        this.spaceBefore = pick(source.spaceBefore, this.spaceBefore);
        this.spaceAfter = pick(source.spaceAfter, this.spaceAfter);
        this.spaceBeforeAuto = pick(source.spaceBeforeAuto, this.spaceBeforeAuto);
        this.spaceAfterAuto = pick(source.spaceAfterAuto, this.spaceAfterAuto);
        this.lineSpacing = pick(source.lineSpacing, this.lineSpacing);
        this.lineRule = pick(source.lineRule, this.lineRule);
        this.keepLines = pick(source.keepLines, this.keepLines);
        this.keepFollow = pick(source.keepFollow, this.keepFollow);
        this.pageBreakBefore = pick(source.pageBreakBefore, this.pageBreakBefore);
        this.pageBreakAfter = pick(source.pageBreakAfter, this.pageBreakAfter);
        this.widowControl = pick(source.widowControl, this.widowControl);
        this.suppressLineNumbers = pick(source.suppressLineNumbers, this.suppressLineNumbers);
        this.suppressAutoHyphens = pick(source.suppressAutoHyphens, this.suppressAutoHyphens);
        this.wordWrap = pick(source.wordWrap, this.wordWrap);
        this.autoSpaceDE = pick(source.autoSpaceDE, this.autoSpaceDE);
        this.autoSpaceDN = pick(source.autoSpaceDN, this.autoSpaceDN);
        this.contextualSpacing = pick(source.contextualSpacing, this.contextualSpacing);
        this.mirrorIndents = pick(source.mirrorIndents, this.mirrorIndents);
        this.bidi = pick(source.bidi, this.bidi);
        this.outlineLevel = pick(source.outlineLevel, this.outlineLevel);
        this.backColor = pick(source.backColor, this.backColor);
        this.foreColor = pick(source.foreColor, this.foreColor);
        this.shadingPattern = pick(source.shadingPattern, this.shadingPattern);
        if (source.frame !== undefined) {
            this.frame = source.frame.clone();
        }
        for (let i: number = 0; i < _RTF_BORDER_EDGES.length; i++) {
            const edge: _RtfBorderEdge = _RTF_BORDER_EDGES[i];
            const from: _RtfParagraphBorder | undefined = source.read(edge);
            if (from !== undefined) {
                const to: _RtfParagraphBorder = this.border(edge);
                to.style = pick(from.style, to.style);
                to.width = pick(from.width, to.width);
                to.color = pick(from.color, to.color);
                to.space = pick(from.space, to.space);
                to.shadow = pick(from.shadow, to.shadow);
            }
        }
    }

    /**
     * Makes an independent copy.
     *
     * @returns {_RtfParagraphFormat} The copy.
     */
    clone(): _RtfParagraphFormat {
        const copy: _RtfParagraphFormat = new _RtfParagraphFormat();
        copy.copyFrom(this);
        return copy;
    }

    /**
     * Fills every property that is not set with an explicit default, as the reference does at each paragraph end.
     * Properties that are already set are kept. These defaults override values a paragraph style would give.
     *
     * @returns {void}
     */
    resetDefaults(): void {
        this.spaceBefore = pick(this.spaceBefore, 0);
        this.spaceAfter = pick(this.spaceAfter, 0);
        this.bidi = pick(this.bidi, false);
        this.contextualSpacing = pick(this.contextualSpacing, false);
        this.firstLineIndent = pick(this.firstLineIndent, 0);
        this.alignment = pick(this.alignment, 'left');
        this.keepLines = pick(this.keepLines, false);
        this.keepFollow = pick(this.keepFollow, false);
        this.leftIndent = pick(this.leftIndent, 0);
        this.lineSpacing = pick(this.lineSpacing, 12);
        this.lineRule = pick(this.lineRule, 'multiple');
        this.outlineLevel = pick(this.outlineLevel, 9);
        this.pageBreakAfter = pick(this.pageBreakAfter, false);
        this.pageBreakBefore = pick(this.pageBreakBefore, false);
        this.rightIndent = pick(this.rightIndent, 0);
        this.spaceBeforeAuto = pick(this.spaceBeforeAuto, false);
        this.spaceAfterAuto = pick(this.spaceAfterAuto, false);
        this.widowControl = pick(this.widowControl, false);
        this.wordWrap = pick(this.wordWrap, true);
        this.shadingPattern = pick(this.shadingPattern, 'clear');
        const edges: _RtfBorderEdge[] = ['top', 'left', 'bottom', 'right'];
        for (let i: number = 0; i < edges.length; i++) {
            const b: _RtfParagraphBorder = this.border(edges[i]);
            // A border that no word defined gets an explicit "none".
            if (b.style === undefined) {
                b.style = 'none';
                b.width = pick(b.width, 0);
                b.space = pick(b.space, 0);
                b.shadow = pick(b.shadow, false);
            }
        }
    }
}

/**
 * Returns the preferred value when it is set, otherwise the fallback.
 *
 * @template T
 * @param {T | undefined} preferred - The preferred value.
 * @param {T | undefined} fallback - The value used when the preferred one is undefined.
 * @returns {T | undefined} The chosen value.
 */
function pick<T>(preferred: T | undefined, fallback: T | undefined): T | undefined {
    return preferred !== undefined ? preferred : fallback;
}

/**
 * A tab stop waiting to be attached to a paragraph.
 *
 * @private
 */
export interface _RtfTabStop {
    /** Position in points. */
    position: number;
    justification: TabJustification;
    leader: TabLeader;
}

/**
 * Creates the tab stop the reference starts every pending stop from: 36 points, left, no leader.
 *
 * @returns {_RtfTabStop} A new stop.
 * @private
 */
export function _newTabStop(): _RtfTabStop {
    return { position: 36, justification: TabJustification.Left, leader: TabLeader.NoLeader };
}

/**
 * Paragraph state that is scoped by groups: the paragraph format, the tab stops, and the words that build them.
 * Behavior follows the reference; see `docs/rtf/decisions.md` (slice 5).
 *
 * @private
 */
export class _RtfParagraphState {
    /** The format that paragraph words change. */
    pf: _RtfParagraphFormat = new _RtfParagraphFormat();
    /** Saved formats, one per open group (outside tables). The bottom entry is never removed. */
    private pfStack: _RtfParagraphFormat[] = [];
    /** Tab stops collected for the next paragraph. */
    tabs: _RtfTabStop[] = [];
    private tabStack: _RtfTabStop[][] = [];
    /** The stop that modifier words (`\tqr`, `\tldot`) change until `\tx` adds it. */
    pendingTab: _RtfTabStop = _newTabStop();
    /** Tab characters seen in the current paragraph. */
    tabCount: number = 0;
    /** Tab stops already attached to the current paragraph by tab characters. */
    paragraphTabs: _RtfTabStop[] = [];
    /** Which borders the border words change. They are cleared only by `\pard`. */
    borderTargets: { [edge: string]: boolean } = {};
    /** The list the paragraph belongs to: the `\lsN` token, or undefined. Cleared by `\pard`. */
    listKey: string | undefined = undefined;
    /** The list level from `\ilvlN`. It does not depend on the order of `\ls` and `\ilvl` (owner decision, DV-032). */
    listLevel: number | undefined = undefined;
    /** Set by `\sl`, `\sl-` and `\slmult`; makes every copy force the line spacing. Cleared by `\pard`. */
    lineSpacingRule: boolean = false;

    /**
     * An opening brace outside a table: saves the format and the tabs.
     *
     * @returns {void}
     */
    groupStart(): void {
        const copy: _RtfParagraphFormat = this.pfStack.length > 0 ? this.pf.clone() : new _RtfParagraphFormat();
        this.pfStack.push(copy);
        this.pf = copy;
        this.tabStack.push(this.tabs.slice());
        this.tabs = this.tabStack[this.tabStack.length - 1];
    }

    /**
     * A closing brace outside a table: restores the format and the tabs of the enclosing group.
     *
     * @returns {void}
     */
    groupEnd(): void {
        if (this.pfStack.length > 1) {
            this.pfStack.pop();
        }
        if (this.pfStack.length > 0) {
            this.pf = this.pfStack[this.pfStack.length - 1];
        }
        if (this.tabStack.length > 1) {
            this.tabStack.pop();
        }
        if (this.tabStack.length > 0) {
            this.tabs = this.tabStack[this.tabStack.length - 1];
        }
    }

    /**
     * After a section break: forgets the saved formats and starts from a fresh one.
     *
     * @returns {void}
     */
    resetStack(): void {
        if (this.pfStack.length > 0) {
            this.pf = new _RtfParagraphFormat();
            this.pfStack = [this.pf];
        }
    }

    /**
     * `\pard`: starts a new paragraph format and an empty tab list, and forgets the border targets.
     *
     * @returns {void}
     */
    pard(): void {
        this.lineSpacingRule = false;
        this.tabCount = 0;
        this.tabs.length = 0;
        this.pendingTab = _newTabStop();
        this.paragraphTabs = [];
        this.pf = new _RtfParagraphFormat();
        if (this.pfStack.length > 0) {
            this.pfStack.pop();
        }
        this.pfStack.push(this.pf);
        this.borderTargets = {};
        this.listKey = undefined;
        this.listLevel = undefined;
    }

    /**
     * `\pard` inside `{\*\oldpprops}`: the group starts the old formatting over. Only the format and the tab stops of the group
     * are replaced; the state that is not scoped by groups (list, line spacing rule, border targets) is left alone.
     *
     * @returns {void}
     */
    restartGroupFormat(): void {
        this.pf = new _RtfParagraphFormat();
        if (this.pfStack.length > 0) {
            this.pfStack[this.pfStack.length - 1] = this.pf;
        }
        this.tabs.length = 0;
    }

    /**
     * Starts a style entry: a fresh format that is not on the stack.
     *
     * @returns {void}
     */
    startStyle(): void {
        this.pf = new _RtfParagraphFormat();
    }

    /**
     * Forgets collected tab stops. The reference does this at the end of each style sheet group.
     *
     * @returns {void}
     */
    clearTabs(): void {
        this.tabs.length = 0;
        this.tabCount = 0;
        this.tabStack = [this.tabs.slice()];
    }

    /**
     * Sorts the collected stops by position.
     *
     * @returns {void}
     */
    sortTabs(): void {
        this.tabs.sort((a: _RtfTabStop, b: _RtfTabStop): number => a.position - b.position);
    }

    /**
     * A tab character: the k-th tab character of a paragraph takes the k-th smallest stop, if there is one.
     *
     * @returns {void}
     */
    tabCharacter(): void {
        this.tabCount++;
        if (this.tabs.length > 0 && this.tabCount <= this.tabs.length) {
            this.sortTabs();
            this.paragraphTabs.push(this.tabs[this.tabCount - 1]);
        }
    }

    /**
     * The stops a style entry defines: all collected stops in position order.
     *
     * @returns {_RtfTabStop[]} A sorted copy.
     */
    styleTabs(): _RtfTabStop[] {
        this.sortTabs();
        return this.tabs.slice();
    }

    /**
     * At paragraph end: attaches the stops that no tab character used yet, in sorted order.
     *
     * @returns {_RtfTabStop[]} The tab stops of the paragraph.
     */
    finishTabs(): _RtfTabStop[] {
        this.sortTabs();
        if (this.tabs.length > 0 && this.paragraphTabs.length === 0) {
            this.paragraphTabs = this.tabs.slice();
        } else if (this.tabs.length > this.paragraphTabs.length) {
            for (let i: number = this.paragraphTabs.length; i < this.tabs.length; i++) {
                this.paragraphTabs.push(this.tabs[i]);
            }
        }
        const result: _RtfTabStop[] = this.paragraphTabs;
        this.paragraphTabs = [];
        this.tabCount = 0;
        return result;
    }
}
