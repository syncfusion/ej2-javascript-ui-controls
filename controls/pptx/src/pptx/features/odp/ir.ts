/**
 * Intermediate representation between ODF and the `Presentation` model.
 *
 * @remarks
 * The reader turns ODF XML into this plain data, and the writer turns this plain data into ODF
 * XML. Two adapters (`apply-to-presentation`, `read-from-presentation`) connect it to the public
 * `Presentation` API. All lengths are points (requirement 045, decision 4). Colours are
 * `rrggbb` hex without `#`.
 *
 * @packageDocumentation
 */

/** Character formatting. A field that is `undefined` is not set (inherit). */
export interface IrCharFormat {
    bold?: boolean;
    italic?: boolean;
    /** `none` switches underline off. */
    underline?: 'none' | 'single' | 'double';
    strike?: boolean;
    /** Font size in points. */
    sizePt?: number;
    fontName?: string;
    colorHex?: string;
    /** Highlight (character background) colour. */
    highlightHex?: string;
    /** `super` or `sub`. */
    baseline?: 'super' | 'sub';
}

/** One piece of text inside a paragraph. */
export interface IrRun {
    kind: 'text' | 'lineBreak' | 'field';
    /** Text for `text` runs, and the cached value for `field` runs. */
    text: string;
    format: IrCharFormat;
    /** External URL or `mailto:` target. */
    hyperlink?: string;
    /** For `field` runs. */
    field?: 'slideNumber' | 'date' | 'time' | 'footer' | 'header';
}

/** Bullet or number marker of a paragraph. */
export interface IrBullet {
    kind: 'bullet' | 'number' | 'none';
    /** Bullet character for `bullet`. */
    char?: string;
    /** ODF number format (`1`, `a`, `A`, `i`, `I`) for `number`. */
    numFormat?: string;
    /** Suffix text after the number, for example `.`. */
    suffix?: string;
    startAt?: number;
}

/** Paragraph formatting and content. */
export interface IrParagraph {
    runs: IrRun[];
    align?: 'left' | 'center' | 'right' | 'justify';
    /** Left margin in points. */
    marginLeftPt?: number;
    marginRightPt?: number;
    /** First-line indent in points (negative for hanging). */
    indentPt?: number;
    spaceBeforePt?: number;
    spaceAfterPt?: number;
    /** Proportional line spacing, 100 means single. */
    lineSpacingPercent?: number;
    /** Exact line spacing in points. */
    lineSpacingPt?: number;
    /** Zero-based list level when the paragraph is in a list. */
    listLevel?: number;
    bullet?: IrBullet;
    /** Character format that applies to the whole paragraph (paragraph style). */
    defaultFormat?: IrCharFormat;
}

/** Fill of a shape or background. */
export interface IrFill {
    kind: 'none' | 'solid';
    colorHex?: string;
    /** Opacity, 0 to 100. */
    opacityPercent?: number;
}

/** Outline of a shape. */
export interface IrLine {
    kind: 'none' | 'solid' | 'dash';
    colorHex?: string;
    widthPt?: number;
}

/** Properties shared by all shapes. Lengths are points from the top-left of the slide. */
export interface IrShapeBase {
    name: string;
    xPt?: number;
    yPt?: number;
    widthPt?: number;
    heightPt?: number;
    /** Clockwise rotation in degrees. */
    rotationDeg?: number;
    flipH?: boolean;
    flipV?: boolean;
    fill?: IrFill;
    line?: IrLine;
    title?: string;
    description?: string;
    /** `presentation:class` placeholder kind. */
    placeholder?: string;
    /** Source location for diagnostics. */
    location: string;
}

/** A frame with a text box, or a drawing shape that carries text. */
export interface IrTextShape extends IrShapeBase {
    kind: 'text';
    text: IrTextBody;
}

/** A preset drawing shape. */
export interface IrAutoShape extends IrShapeBase {
    kind: 'shape';
    /** ODF source element, for example `draw:rect` or `draw:custom-shape`. */
    source: string;
    /** `draw:type` of a custom shape (`rectangle`, `round-rectangle`, `diamond`, ...). */
    geometry?: string;
    /** Adjust values of a preset shape by guide name (`a:avLst`), for example `{ adj: 25000 }`. */
    adjustments?: { [name: string]: number };
    text?: IrTextBody;
}

/** A straight line or connector. */
export interface IrLineShape extends IrShapeBase {
    kind: 'line';
    x1Pt: number;
    y1Pt: number;
    x2Pt: number;
    y2Pt: number;
}

/** A picture. */
export interface IrPicture extends IrShapeBase {
    kind: 'picture';
    /** Package entry name, for example `Pictures/image1.png`. */
    entry: string;
    mediaType: string;
    data: Uint8Array;
    /** Crop in percent of the picture size. */
    crop?: { left: number; top: number; right: number; bottom: number };
}

/** A chart, read from or written to an ODF chart object. */
export interface IrChart extends IrShapeBase {
    kind: 'chart';
    chartType: 'bar' | 'column' | 'line' | 'area' | 'pie' | 'doughnut' | 'scatter' | 'radar';
    /** `clustered`, `stacked` or `percentStacked` for bar, column and area. */
    grouping?: 'clustered' | 'stacked' | 'percentStacked';
    title?: string;
    categories: string[];
    series: Array<{ name: string; values: Array<number | undefined>; colorHex?: string }>;
    legend?: boolean;
}

/** A table cell. A covered cell is part of a spanning cell and has no content. */
export interface IrTableCell {
    text: IrTextBody;
    columnSpan: number;
    rowSpan: number;
    covered: boolean;
    fillHex?: string;
}

/** A table. */
export interface IrTable extends IrShapeBase {
    kind: 'table';
    columnWidthsPt: number[];
    rows: Array<{ heightPt?: number; cells: IrTableCell[] }>;
    firstRow?: boolean;
    bandedRows?: boolean;
    firstColumn?: boolean;
    lastColumn?: boolean;
    lastRow?: boolean;
    bandedColumns?: boolean;
}

/** A group of shapes. */
export interface IrGroup extends IrShapeBase {
    kind: 'group';
    children: IrShape[];
}

/** Any shape. */
export type IrShape = IrTextShape | IrAutoShape | IrLineShape | IrPicture | IrTable | IrGroup | IrChart;

/** Slide transition (ODF `presentation:transition-*` and `smil:*`, PresentationML `p:transition`). */
export interface IrTransition {
    /** `fade`, `push`, `wipe`, `split`, `cover`, `uncover`, `zoom`, `none`, or another name that is reported and dropped. */
    type: string;
    /** `left`, `right`, `up`, `down`, `in`, `out`, `horizontal`, `vertical`. */
    direction?: string;
    speed?: 'slow' | 'medium' | 'fast';
    advanceOnClick?: boolean;
    advanceAfterSec?: number;
}

/** One slide. */
export interface IrSlide {
    name: string;
    /** `draw:master-page-name`. */
    masterName?: string;
    hidden?: boolean;
    background?: IrFill;
    shapes: IrShape[];
    /** Notes shapes, when the slide has notes. */
    notes?: IrShape[];
    transition?: IrTransition;
    /** Whether master page shapes show on this slide (`presentation:display-...` has no equivalent when false). */
    showMasterShapes?: boolean;
}

/** A master page. */
export interface IrMaster {
    name: string;
    background?: IrFill;
    shapes: IrShape[];
    /** Page layout dimensions in points. */
    widthPt?: number;
    heightPt?: number;
}

/** A whole presentation. */
export interface IrPresentation {
    /** Slide width and height in points, from the first master page's page layout. */
    widthPt?: number;
    heightPt?: number;
    masters: IrMaster[];
    slides: IrSlide[];
    title?: string;
    author?: string;
    subject?: string;
    keywords?: string;
    description?: string;
    /** ISO 8601. */
    created?: string;
    modified?: string;
}

/** Text frame properties. */
export interface IrTextBody {
    paragraphs: IrParagraph[];
    anchor?: 'top' | 'middle' | 'bottom';
    insetLeftPt?: number;
    insetTopPt?: number;
    insetRightPt?: number;
    insetBottomPt?: number;
    wrap?: boolean;
    autoFit?: 'none' | 'shrink' | 'resizeShape';
}
