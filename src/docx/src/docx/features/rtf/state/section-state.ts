import { LineNumberingMode, PageNumberStyle } from '../../document/page-setup';
import { SectionBreakCode } from '../../sections/section-break-code';

/**
 * The section settings that are collected while reading and applied to the section when it ends.
 * Defaults are the reference's, not the RTF specification's: 72 point margins and a Letter page.
 *
 * @private
 */
export class _RtfSectionFormat {
    leftMargin: number = 72;
    rightMargin: number = 72;
    topMargin: number = 72;
    bottomMargin: number = 72;
    headerDistance: number = 36;
    footerDistance: number = 36;
    defaultTabWidth: number = 36;
    pageWidth: number = 612;
    pageHeight: number = 792;
    /** Set by `\lndscpsxn`. The page size alone decides the orientation, as in the reference. */
    landscape: boolean = false;
    /** Undefined until a `\vertal*` word is read, so an absent alignment is not written. */
    verticalAlignment: 'top' | 'center' | 'both' | 'bottom' | undefined = undefined;
    facingPages: boolean = false;
    firstPageTray: number = 0;
    otherPagesTray: number = 0;

    /**
     * Copies every setting from another format.
     *
     * @param {_RtfSectionFormat} source - The format to copy.
     * @returns {void}
     */
    copyFrom(source: _RtfSectionFormat): void {
        this.leftMargin = source.leftMargin;
        this.rightMargin = source.rightMargin;
        this.topMargin = source.topMargin;
        this.bottomMargin = source.bottomMargin;
        this.headerDistance = source.headerDistance;
        this.footerDistance = source.footerDistance;
        this.defaultTabWidth = source.defaultTabWidth;
        this.pageWidth = source.pageWidth;
        this.pageHeight = source.pageHeight;
        this.landscape = source.landscape;
        this.verticalAlignment = source.verticalAlignment;
        this.facingPages = source.facingPages;
        this.firstPageTray = source.firstPageTray;
        this.otherPagesTray = source.otherPagesTray;
    }

    /**
     * Makes an independent copy.
     *
     * @returns {_RtfSectionFormat} The copy.
     */
    clone(): _RtfSectionFormat {
        const copy: _RtfSectionFormat = new _RtfSectionFormat();
        copy.copyFrom(this);
        return copy;
    }
}

/**
 * A text column of the section being read.
 *
 * @private
 */
export interface _RtfColumn {
    /** Width in points. */
    width: number;
    /** Space after the column in points. */
    space: number;
}

/**
 * Settings the reference writes straight to the section at the time the word is read. They belong to the section
 * being read, so they are collected here and written when the section ends.
 *
 * @private
 */
export class _RtfSectionDirect {
    breakCode: SectionBreakCode | undefined = undefined;
    titlePage: boolean = false;
    pageStart: number | undefined = undefined;
    restartPageNumbers: boolean = false;
    /** Undefined until a page number format word is read. */
    pageNumberStyle: PageNumberStyle | undefined = undefined;
    lineNumberStep: number | undefined = undefined;
    /** Points. */
    lineNumberDistance: number | undefined = undefined;
    lineNumberStart: number | undefined = undefined;
    lineNumberMode: LineNumberingMode | undefined = undefined;
    /** Points. */
    gutter: number | undefined = undefined;
    columns: _RtfColumn[] = [];
    /** False after `\colw`: the columns have their own widths. */
    equalWidth: boolean = true;
    separatorLine: boolean = false;
    /** Index of the column that `\colw` and `\colsr` change, or -1. */
    currentColumn: number = -1;
}

/**
 * Section state: the pending format, the snapshot `\sectd` returns to, and the settings of the section being read.
 * Behavior follows the reference; see `docs/rtf/decisions.md` (slice 6).
 *
 * @private
 */
export class _RtfSectionState {
    /** The format words change. */
    fmt: _RtfSectionFormat = new _RtfSectionFormat();
    /** The format as it was at the first `\sectd`: the document-level settings. */
    snapshot: _RtfSectionFormat | undefined = undefined;
    direct: _RtfSectionDirect = new _RtfSectionDirect();
    /** Counts `\sect` directly followed by `\sectd`. */
    sectionCount: number = 0;
    /** Set by `\sectd` and `\sbk*`. When false at the end of a section, the section takes the previous break type. */
    isSectionBreak: boolean = false;

    /**
     * `\sectd`. It resets the section settings only when the control word right before it was `\sect`;
     * otherwise it clears the columns and sets the break to a new page (owner decision, D-029: match DocIO).
     *
     * @param {string} previousWord - The control word read before `\sectd`.
     * @returns {void}
     */
    sectionDefaults(previousWord: string): void {
        if (this.snapshot === undefined) {
            // The first \sectd: the settings read so far are the document's. Header and footer distances restart at 36.
            this.fmt.headerDistance = 36;
            this.fmt.footerDistance = 36;
            this.snapshot = this.fmt.clone();
        }
        if (previousWord === 'sect') {
            this.sectionCount++;
            this.direct = new _RtfSectionDirect();
            this.fmt = new _RtfSectionFormat();
            this.fmt.copyFrom(this.snapshot);
        } else {
            this.direct.columns = [];
            this.direct.currentColumn = -1;
            this.direct.breakCode = SectionBreakCode.NewPage;
        }
        this.direct.equalWidth = true;
        this.isSectionBreak = true;
    }

    /**
     * Starts the settings of the next section after `\sect`. The pending format is kept: only a following `\sectd` resets it.
     *
     * @returns {void}
     */
    nextSection(): void {
        this.direct = new _RtfSectionDirect();
        this.isSectionBreak = false;
    }
}
