/**
 * Public section page-setup contract (architecture §4–10).
 *
 * Core types `Section.pageSetup` against this surface so consumers see the live
 * API without the core package importing the sections feature. The
 * feature `PageSetup` class implements this interface plus internal
 * {@link SectionPropertiesModel} serialization.
 *
 * @public
 */

import { Color } from './color';
import { FootEndnoteNumberFormat, FootnoteRestartIndex, EndnoteRestartIndex, FootnotePosition, EndnotePosition } from '../notes/note-types';
/**
 * Page orientation.
 *
 * @public
 */
export enum PageOrientation {
    /** Specifies the portrait orientation. */
    Portrait = 'portrait',
    /** Specifies the landscape orientation. */
    Landscape = 'landscape',
}

/**
 * Specifies the number format used for page numbers.
 *
 * @public
 */
export enum PageNumberStyle {
    /** Arabic decimal numerals (`decimal`). */
    Arabic = 'decimal',
    /** Specifies uppercase Roman numerals (I, II, III, …) for the page numbers. */
    UpperRoman = 'upperRoman',
    /** Specifies lowercase Roman numerals (i, ii, iii, …) for the page numbers. */
    LowerRoman = 'lowerRoman',
    /** Specifies uppercase letters (A, B, C, …) for the page numbers. */
    UpperLetter = 'upperLetter',
    /** Specifies lowercase letters (a, b, c, …) for the page numbers. */
    LowerLetter = 'lowerLetter',
    /** Ordinal numbers (`1st`, `2nd`, …). */
    Ordinal = 'ordinal',
    /** Cardinal text (`One`, `Two`, …). */
    CardinalText = 'cardinalText',
    /** Ordinal text (`First`, `Second`, …). */
    OrdinalText = 'ordinalText',
    /** Specifies numbers surrounded by dashes (- 1 -) for the page numbers. */
    NumberInDash = 'numberInDash',
    /** Specifies the Chicago style, which uses the symbols *, †, ‡, and § for the page numbers. */
    Chicago = 'chicago',
}

/**
 * Specifies when line numbering restarts.
 *
 * @public
 */
export enum LineNumberingMode {
    /** Specifies the continuous mode. */
    Continuous = 'continuous',
    /** Specifies the restart page mode. */
    RestartPage = 'newPage',
    /** Specifies the restart section mode. */
    RestartSection = 'newSection',
}

/**
 * Printer paper tray codes.
 *
 * Unknown loaded codes are preserved internally and are not forced into an
 * incorrect public member.
 *
 * @private
 */
export enum PrinterPaperTray {
    /** Default / only bin (typically `1`). */
    DefaultBin = 1,
    /** Specifies the upper bin (`1`). */
    UpperBin = 1,
    /** Specifies the lower bin (`2`). */
    LowerBin = 2,
    /** Specifies the middle bin (`3`). */
    MiddleBin = 3,
    /** Specifies the manual feed tray (`4`). */
    ManualFeed = 4,
    /** Specifies the envelope feed tray (`5`). */
    EnvelopeFeed = 5,
    /** Envelope manual feed (`6`). */
    EnvelopeManualFeed = 6,
    /** Auto sheet feed (`7`). */
    AutoSheetFeed = 7,
    /** Specifies the tractor feed tray (`8`). */
    TractorFeed = 8,
    /** Specifies the small-format bin (`9`). */
    SmallFormatBin = 9,
    /** Specifies the large-format bin (`10`). */
    LargeFormatBin = 10,
    /** Specifies the large-capacity bin (`11`). */
    LargeCapacityBin = 11,
    /** Specifies the cassette tray (`14`). */
    Cassette = 14,
    /** Specifies the form source tray (`15`). */
    FormSource = 15,
}

/**
 * Vertical text alignment on the page (`ST_VerticalJc` / `w:vAlign`).
 *
 * EJ2 member names; wire tokens are the enum values.
 *
 * @public
 */
export enum VerticalAlignment {
    Top = 'top',
    Center = 'center',
    Both = 'both',
    Bottom = 'bottom',
}

/**
 * Page border offset origin.
 *
 * @private
 */
export enum PageBorderOffsetFrom {
    /** Measure border space from the text area (`text`). */
    Text = 'text',
    /** Measure border space from the page edge (`page`). */
    PageEdge = 'page',
}

/**
 * Which pages receive page borders.
 *
 * @public
 */
export enum PageBordersApplyType {
    /** All pages in the section (`allPages`). */
    AllPages = 'allPages',
    /** First page only (`firstPage`). */
    FirstPage = 'firstPage',
    /** All pages except the first (`notFirstPage`). */
    NotFirstPage = 'notFirstPage',
}

/**
 * Specifies the line style of the border.
 *
 * @public
 */
export enum BorderStyle {
    /** Cleared border. */
    Cleared = 'nil',
    /** No border. */
    None = 'none',
    /** A single solid line. */
    Single = 'single',
    /** Thick solid lines. */
    Thick = 'thick',
    /** Double solid lines. */
    Double = 'double',
    /** Dots. */
    Dotted = 'dotted',
    /** A dash followed by a large gap. */
    Dashed = 'dashed',
    /** A dash followed by a dot. */
    DotDash = 'dotDash',
    /** A dash followed by two dots. */
    DotDotDash = 'dotDotDash',
    /** Three solid thin lines. */
    Triple = 'triple',
    /** An internal single thin solid line surrounded by a single thick solid line with a small gap between them. */
    ThinThickSmallGap = 'thinThickSmallGap',
    /** An internal single thick solid line surrounded by a single thin solid line with a small gap between them. */
    ThickThinSmallGap = 'thickThinSmallGap',
    /** An internal single thin solid line surrounded by a single thick solid line surrounded by a single thin solid line with a small gap between all lines. */
    ThinThickThinSmallGap = 'thinThickThinSmallGap',
    /** An internal single thin solid line surrounded by a single thick solid line with a medium gap between them. */
    ThinThickMediumGap = 'thinThickMediumGap',
    /** An internal single thick solid line surrounded by a single thin solid line with a medium gap between them. */
    ThickThinMediumGap = 'thickThinMediumGap',
    /** An internal single thin solid line surrounded by a single thick solid line surrounded by a single thin solid line with a medium gap between all lines. */
    ThinThickThinMediumGap = 'thinThickThinMediumGap',
    /** An internal single thin solid line surrounded by a single thick solid line with a large gap between them. */
    ThinThickLargeGap = 'thinThickLargeGap',
    /** An internal single thick solid line surrounded by a single thin solid line with a large gap between them. */
    ThickThinLargeGap = 'thickThinLargeGap',
    /** An internal single thin solid line surrounded by a single thick solid line surrounded by a single thin solid line with a large gap between all lines. */
    ThinThickThinLargeGap = 'thinThickThinLargeGap',
    /** A single wavy solid line. */
    Wave = 'wave',
    /** Double wavy solid lines. */
    DoubleWave = 'doubleWave',
    /** A dash followed by a small gap. */
    DashSmallGap = 'dashSmallGap',
    /** A dash followed by a dot stroke, thus rendering a border similar to a barber pole. */
    DashDotStroked = 'dashDotStroked',
    /** The border appears to have a 3-D embossed look. */
    ThreeDEmboss = 'threeDEmboss',
    /** The border appears to have a 3-D engraved look. */
    ThreeDEngrave = 'threeDEngrave',
    /** The border appears to be outset. */
    Outset = 'outset',
    /** The border appears to be inset. */
    Inset = 'inset',
}

/**
 * Mutable page size dimensions in points (`CT_PageSz` width/height only).
 *
 * Orientation is owned by {@link PageSetup}. Mutating width/height notifies the
 * owning setup (when attached) so orientation stays in sync.
 *
 * @public
 */
export class SizeF {
    private widthValue: number;
    private heightValue: number;
    private changeListener: ((width: number, height: number) => void) | undefined;

    /**
     * @param {number} width - Specifies the width in points.
     * @param {number} height - Specifies the height in points.
     */
    constructor(width: number, height: number) {
        this.widthValue = width;
        this.heightValue = height;
        this.changeListener = undefined;
    }

    /**
     * Owned by {@link PageSetup} so dimension edits can recompute orientation.
     *
     * @param {Function} listener - The listener.
     * @returns {void} Nothing is returned.
     * @private
     */
    setChangeListener(listener: ((width: number, height: number) => void) | undefined): void {
        this.changeListener = listener;
    }

    /**
     * Replace both dimensions without re-entry through public setters.
     *
     * @param {number} width - The width.
     * @param {number} height - The height.
     * @param {boolean} notify - The notify.
     * @returns {void} Nothing is returned.
     * @private
     */
    replace(width: number, height: number, notify: boolean): void {
        this.widthValue = width;
        this.heightValue = height;
        if (notify && this.changeListener !== undefined) {
            this.changeListener(width, height);
        }
    }

    get width(): number {
        return this.widthValue;
    }

    set width(value: number) {
        this.widthValue = value;
        if (this.changeListener !== undefined) {
            this.changeListener(this.widthValue, this.heightValue);
        }
    }

    get height(): number {
        return this.heightValue;
    }

    set height(value: number) {
        this.heightValue = value;
        if (this.changeListener !== undefined) {
            this.changeListener(this.widthValue, this.heightValue);
        }
    }
}

/**
 * Live page margins surface (`CT_PageMar` left/top/right/bottom).
 *
 * @public
 */
export interface PageMargins {
    all: number;
    left: number;
    top: number;
    right: number;
    bottom: number;
}

/**
 * One live page-border edge (`w:top` / `w:left` / `w:bottom` / `w:right`).
 *
 * Edge style, color, and width are owned by {@link PageBorders}; only
 * per-edge space is public here.
 *
 * @public
 */
export interface PageBorder {
    space: number;
}

/**
 * Live page borders surface (`CT_PageBorders`).
 *
 * `borderType`, `color`, and `lineWidth` apply to all four edges.
 *
 * @public
 */
export interface PageBorders {
    /**
     * Gets or sets the border style applied to all the page borders.
     */
    borderType: BorderStyle;
    /** Common edge color (named {@link Color} or mapped wire). */
    color: Color;
    /**
     * Gets or sets the line width, in points, applied to all the page borders.
     */
    lineWidth: number;
    /**
     * Gets the top page border.
     */
    readonly top: PageBorder;
    /**
     * Gets the bottom page border.
     */
    readonly bottom: PageBorder;
    /**
     * Gets the left page border.
     */
    readonly left: PageBorder;
    /**
     * Gets the right page border.
     */
    readonly right: PageBorder;
}

/**
 * Public live page-setup API for a document section.
 *
 * Always returned from {@link Section.pageSetup} when the sections feature is
 * registered (never `undefined`, never {@link SectionPropertiesModel} alone).
 *
 * @public
 */
export interface PageSetup {
    /**
     * Page orientation. Setter swaps width/height only when needed.
     */
    orientation: PageOrientation;

    /**
     * Live page size (stable identity). Setter copies width/height and derives orientation.
     */
    pageSize: SizeF;

    /**
     * Live margins instance (stable identity for the life of this page setup).
     */
    readonly margins: PageMargins;

    /**
     * Distance from page top to header (`w:pgMar/@w:header`), points.
     */
    headerDistance: number;

    /**
     * Distance from page bottom to footer (`w:pgMar/@w:footer`), points.
     */
    footerDistance: number;

    /**
     * Gutter margin (`w:pgMar/@w:gutter`), points.
     *
     * @private
     */
    gutter: number;

    /**
     * Vertical text alignment on the page (`w:vAlign` / `ST_VerticalJc`).
     */
    verticalAlignment: VerticalAlignment;

    /**
     * Right-to-left section layout (`w:bidi`, ECMA-376-1 §17.6.1).
     */
    bidi: boolean;

    /**
     * Live page borders (stable identity).
     */
    readonly borders: PageBorders;

    /**
     * Page border offset origin (`w:pgBorders/@w:offsetFrom`).
     */
    pageBorderOffsetFrom: PageBorderOffsetFrom;

    /**
     * Which pages receive page borders (`w:pgBorders/@w:display`).
     */
    pageBordersApplyType: PageBordersApplyType;

    /**
     * First-page printer tray (`w:paperSrc/@w:first`).
     */
    firstPageTray: PrinterPaperTray;

    /**
     * Other-pages printer tray (`w:paperSrc/@w:other`).
     */
    otherPagesTray: PrinterPaperTray;

    /**
     * Different first page (`w:titlePg`).
     */
    differentFirstPage: boolean;

    /**
     * Where footnotes of this section are placed (`w:sectPr/w:footnotePr/w:pos`). Section value, else the
     * document value, else `PrintAtBottomOfPage`.
     */
    footnotePosition: FootnotePosition;

    /**
     * Number format of footnotes in this section (`w:footnotePr/w:numFmt`). Section value, else document value, else `Arabic`.
     */
    footnoteNumberFormat: FootEndnoteNumberFormat;

    /**
     * First footnote number in this section (`w:footnotePr/w:numStart`), one-based. Section value, else document value, else 1.
     */
    initialFootnoteNumber: number;

    /**
     * When footnote numbering restarts in this section (`w:footnotePr/w:numRestart`). Section value, else document value, else `DoNotRestart`.
     */
    restartIndexForFootnotes: FootnoteRestartIndex;

    /**
     * Where endnotes of this section are placed (`w:sectPr/w:endnotePr/w:pos`). Section value, else the
     * document value, else `DisplayEndOfDocument`.
     */
    endnotePosition: EndnotePosition;

    /**
     * Number format of endnotes in this section (`w:endnotePr/w:numFmt`). Section value, else document value, else `Arabic`.
     */
    endnoteNumberFormat: FootEndnoteNumberFormat;

    /**
     * First endnote number in this section (`w:endnotePr/w:numStart`), one-based. Section value, else document value, else 1.
     */
    initialEndnoteNumber: number;

    /**
     * When endnote numbering restarts in this section (`w:endnotePr/w:numRestart`). Section value, else document value, else `DoNotRestart`.
     */
    restartIndexForEndnote: EndnoteRestartIndex;

    /**
     * Removes the explicit section footnote settings, so the section inherits the document values again.
     */
    clearFootnoteProperties(): void;

    /**
     * Removes the explicit section endnote settings, so the section inherits the document values again.
     */
    clearEndnoteProperties(): void;

    /**
     * Different odd and even pages (document settings `w:evenAndOddHeaders`).
     */
    differentOddAndEvenPages: boolean;

    /**
     * Starting page number when restart is enabled (`w:pgNumType/@w:start`).
     */
    pageStartingNumber: number;

    /**
     * When `true`, write `w:start` with {@link pageStartingNumber}.
     */
    restartPageNumbering: boolean;

    /**
     * Page number format (`w:pgNumType/@w:fmt`).
     */
    pageNumberStyle: PageNumberStyle;

    /**
     * Distance from text to line numbers (`w:lnNumType/@w:distance`), points.
     */
    lineNumberingDistanceFromText: number;

    /**
     * Line-number restart mode (`w:lnNumType/@w:restart`).
     */
    lineNumberingMode: LineNumberingMode;

    /**
     * Line-number start value (`w:lnNumType/@w:start`).
     */
    lineNumberingStartValue: number;

    /**
     * Line-number count-by step (`w:lnNumType/@w:countBy`).
     */
    lineNumberingStep: number;
}
