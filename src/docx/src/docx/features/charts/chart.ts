/**
 * Public chart paragraph item for ej2-docx.
 *
 * A chart is a proper paragraph item that inherits from ParagraphItem,
 * stored directly in the paragraph.items collection.
 *
 * Internally, it maintains a real XLSX workbook, worksheet, and chart handle.
 * All XLSX-specific types and properties are kept private.
 *
 * @public
 */

import { DrawingShape } from '../drawing/drawing-shape';
import { cloneResidualElement } from '../drawing/residual-utils';
import { EntityType } from '../document/entity-type';
import { ChartBackendState, createChartBackendState } from './backend-state';
import {
    Workbook as XlsxWorkbook, Chart as XlsxChart, ChartAxis, ChartFrameFormat, ChartLegend, ChartSeries, ChartTextArea
} from '@syncfusion/ej2-xlsx';


type ScatterStyle = NonNullable<XlsxChart['scatterStyle']>;
import { ChartData } from './chart-data';
import { LoadedChartPart } from './chart-merge';


import { buildChartDrawing, buildChartRun } from './chart-drawing';
import { createChartWithBackend } from './backend-adapter';
import { requireDocument } from '../drawing/document-init';
import { WordDocument } from '../document/document';
import { ChartType } from '@syncfusion/ej2-xlsx';
import { OpenXmlAttribute, OpenXmlChild, OpenXmlElement } from '../../core/xml/index';
import { A_NS, findFirstElement } from '../drawing/host-codec';
import { pointToCoordinateEmus, pointToEmus } from '../document/length';
import { wmlElement } from '../document/wml';


const WPG_NS: string = 'http://schemas.microsoft.com/office/word/2010/wordprocessingGroup';

/**
 * Host of a new chart: an inline chart of the default Word size (6 x 3.5 inches).
 *
 * @param {WordDocument} document - The owning document.
 * @returns {OpenXmlElement} The `w:drawing` element.
 * @private
 */
function newChartHost(document: WordDocument): OpenXmlElement {
    requireDocument(document);
    return buildChartDrawing('rId1', 432, 252, 0, 'Chart 1');
}

function withChartRelationship(drawing: OpenXmlElement, relationshipId: string): OpenXmlElement {
    const copy: OpenXmlElement = cloneResidualElement(drawing);
    const patch: (el: OpenXmlElement) => boolean = (el: OpenXmlElement): boolean => {
        if (el.localName === 'chart' && el.namespaceUri.indexOf('drawingml/2006/chart') >= 0 || el.localName === 'chart' && el.namespaceUri.indexOf('drawingml/chart') >= 0) {
            for (let i: number = 0; i < el.attributes.length; i++) {
                // eslint-disable-next-line security/detect-object-injection -- integer index bounded by the attribute list length
                const attribute: OpenXmlAttribute = el.attributes[i];
                if (attribute.localName === 'id' && attribute.namespaceUri.indexOf('relationships') >= 0) {
                    // eslint-disable-next-line security/detect-object-injection -- integer index bounded by the attribute list length
                    (el.attributes as OpenXmlAttribute[])[i] = { ...attribute, value: relationshipId };
                    return true;
                }
            }
        }
        for (const child of el.children) {
            if (child.kind === 'element' && patch(child)) {
                return true;
            }
        }
        return false;
    };
    patch(copy);
    return copy;
}

/**
 * Live chart in a paragraph.
 *
 * Represents a DrawingML chart with embedded XLSX workbook and data.
 * The chart is a proper paragraph item and participates in normal
 * paragraph-item traversal, cloning, importing, and destruction.
 *
 * @public
 */
export class Chart extends DrawingShape {
    /**
     * Gets the entity type of the item.
     *
     * @returns {EntityType} The entity type.
     * @public
     */
    get entityType(): EntityType {
        return EntityType.Chart;
    }

    /**
     * Relationship ID linking to the chart part in the owning story.
     *
     * @private
     */
    private relationshipIdValue: string;

    /**
     * Internal XLSX backend state.
     * Encapsulates workbook, worksheet, and chart handle.
     *
     * @private
     */
    private backendStateValue: ChartBackendState;

    /**
     * Series collection.
     *
     * @private
     */

    /**
     * Chart data accessor wrapper.
     *
     * @private
     */
    private chartDataValue: ChartData;
    private groupLeftValue: number = 0;
    private groupTopValue: number = 0;
    private packageIndexValue: number | undefined;
    private isClonedValue: boolean = false;
    /**
     * True while a newly created chart has no explicit title, so Word shows an automatic one.
     *
     * @private
     */
    autoTitle: boolean = false;
    /**
     * Original chart part and baseline model export captured on load; merged with the
     * current model export on save so DrawingML the model does not cover survives.
     *
     * @private
     */
    loadedPart: LoadedChartPart | undefined;

    /**
     * Create a chart paragraph item.
     *
     * @param {string} relationshipId - The relationship id.
     * @param {number} widthPt - The width pt.
     * @param {number} heightPt - The height pt.
     * @param {string} name - The name.
     * @param {number} docPrId - The doc pr id.
     * @param {ChartBackendState} backendState - The backend state.
     * @param {any} preservedHost - The preserved host.
     * @private
     */
    constructor(
        relationshipId: string,
        widthPt: number,
        heightPt: number,
        name: string,
        docPrId: number,
        backendState: ChartBackendState,
        preservedHost?: OpenXmlElement
    );
    /**
     * Initializes a new, detached chart that belongs to the document (.NET `WChart(WordDocument)`). The chart is a
     * clustered column chart with default data and is inline until its wrapping style is changed. It is not part of
     * a paragraph; add it with `paragraph.items.add(chart)` or {@link GroupShape.add}.
     *
     * @param {WordDocument} document - The owning document.
     * @throws DocxError `argument/invalid` when the document is null or undefined.
     * @public
     */
    constructor(document: WordDocument);
    /**
     * @param {string | WordDocument} relationshipIdOrDocument - The relationship id, or the owning document.
     * @param {number} widthPt - The width pt.
     * @param {number} heightPt - The height pt.
     * @param {string} name - The name.
     * @param {number} docPrId - The doc pr id.
     * @param {ChartBackendState} backendState - The backend state.
     * @param {OpenXmlElement} preservedHost - The preserved host.
     * @private
     */
    constructor(
        relationshipIdOrDocument: string | WordDocument,
        widthPt?: number,
        heightPt?: number,
        name?: string,
        docPrId?: number,
        backendState?: ChartBackendState,
        preservedHost?: OpenXmlElement
    ) {
        // The drawing host is the shape's markup, so position, wrapping and size use the DrawingShape members; a chart
        // read from a document keeps its own host (inline or `wp:anchor`).
        super('drawingml', typeof relationshipIdOrDocument !== 'string'
            ? newChartHost(relationshipIdOrDocument)
            : preservedHost !== undefined
                ? preservedHost
                : buildChartDrawing(relationshipIdOrDocument, widthPt as number, heightPt as number, docPrId as number, name as string));
        if (typeof relationshipIdOrDocument === 'string') {
            this.relationshipIdValue = relationshipIdOrDocument;
            this.backendStateValue = backendState as ChartBackendState;
        } else {
            this.setDocumentContext(relationshipIdOrDocument);
            this.relationshipIdValue = 'rId1';
            this.backendStateValue = createChartWithBackend(ChartType.ColumnClustered);
            this.autoTitle = true;
            // Word charts show gridlines on the value axis only; xlsx defaults both axes on.
            this.backendStateValue.backendChart.primaryCategoryAxis.hasMajorGridLines = false;
        }
        this.chartDataValue = new ChartData(this.backendStateValue.worksheet);
    }

    // ========================================================================
    // Public Properties
    // ========================================================================

    /**
     * Gets or sets the type of the chart (for example {@link ChartType | ChartType.ColumnClustered}).
     *
     * @public
     */
    get chartType(): XlsxChart['type'] {
        this.assertAttached();
        return this.backendStateValue.backendChart.type;
    }

    set chartType(value: XlsxChart['type']) {
        this.mutate();
        this.backendStateValue.backendChart.type = value;
    }

    /**
     * Gets or sets the title of the chart.
     *
     * @public
     */
    get chartTitle(): string | undefined {
        this.assertAttached();
        return this.backendStateValue.backendChart.chartTitle;
    }

    set chartTitle(value: string | undefined) {
        this.mutate();
        this.autoTitle = false;
        this.backendStateValue.backendChart.chartTitle = value;
    }

    /**
     * Gets or sets the width of the chart, in points.
     *
     * @public
     */
    get width(): number {
        return this.readWidthValue();
    }

    set width(value: number) {
        this.mutate();
        if (value <= 0 || !isFinite(value)) {
            throw new Error('Chart width must be a positive number');
        }
        this.writeWidthValue(value);
    }

    /**
     * Gets or sets the height of the chart, in points.
     *
     * @public
     */
    get height(): number {
        return this.readHeightValue();
    }

    set height(value: number) {
        this.mutate();
        if (value <= 0 || !isFinite(value)) {
            throw new Error('Chart height must be a positive number');
        }
        this.writeHeightValue(value);
    }

    /**
     * Gets or sets the name of the chart.
     *
     * @public
     */
    get name(): string {
        return this.readNameValue();
    }

    set name(value: string) {
        this.mutate();
        this.writeNameValue(value);
    }

    /**
     * Gets the {@link ChartData} used to read and write the cells of the chart data worksheet. Read-only.
     *
     * Rows and columns are 1-based, as in Excel.
     *
     * @example
     * ```typescript
     * chart.chartData.setValue(1, 1, 'Category');
     * chart.chartData.setValue(1, 2, 'Sales');
     * chart.chartData.setValue(2, 1, 'Q1');
     * chart.chartData.setValue(2, 2, 100);
     * ```
     *
     * @public
     */
    get chartData(): ChartData {
        this.assertAttached();
        return this.chartDataValue;
    }

    /**
     * Gets the format (fill and border) of the chart area. Read-only.
     *
     * @remarks
     * Returns the {@link ChartFrameFormat} instance.
     *
     * @public
     */
    get chartArea(): ChartFrameFormat {
        this.assertAttached();
        return this.xlsxChart.chartArea;
    }

    /**
     * Gets the format (fill and border) of the plot area. Read-only.
     *
     * @remarks
     * Returns the {@link ChartFrameFormat} instance.
     *
     * @public
     */
    get plotArea(): ChartFrameFormat {
        this.assertAttached();
        return this.xlsxChart.plotArea;
    }

    /**
     * Gets the text format (font name, size, color, bold, italic) of the chart title. Read-only.
     *
     * @remarks
     * Returns the {@link ChartTextArea} instance.
     *
     * @public
     */
    get chartTitleArea(): ChartTextArea {
        this.assertAttached();
        return this.xlsxChart.chartTitleArea;
    }

    /**
     * Gets or sets a value indicating whether the chart has a title.
     *
     * @public
     */
    get hasTitle(): boolean {
        this.assertAttached();
        return this.backendStateValue.backendChart.hasTitle;
    }
    set hasTitle(value: boolean) {
        this.mutate();
        this.autoTitle = false;
        this.backendStateValue.backendChart.hasTitle = value;
    }

    /**
     * Gets or sets a value indicating whether the chart shows a data table below the plot area.
     *
     * @public
     */
    get hasDataTable(): boolean {
        this.assertAttached();
        return this.backendStateValue.backendChart.hasDataTable;
    }
    set hasDataTable(value: boolean) {
        this.mutate();
        this.backendStateValue.backendChart.hasDataTable = value;
    }

    /**
     * Gets or sets a value indicating whether each worksheet row is a series. When false, each column is a series.
     *
     * @public
     */
    get isSeriesInRows(): boolean {
        this.assertAttached();
        return this.backendStateValue.backendChart.isSeriesInRows;
    }
    set isSeriesInRows(value: boolean) {
        this.mutate();
        this.backendStateValue.backendChart.isSeriesInRows = value;
    }

    /**
     * Gets or sets the scatter chart style: "none", "line", "lineMarker", "marker", "smooth" or "smoothMarker".
     *
     * @public
     */
    get scatterStyle(): string | undefined {
        this.assertAttached();
        return this.backendStateValue.backendChart.scatterStyle;
    }
    set scatterStyle(value: string | undefined) {
        this.mutate();
        this.backendStateValue.backendChart.scatterStyle = value as ScatterStyle | undefined;
    }

    /**
     * Gets or sets a value indicating whether the chart has a legend.
     *
     * @public
     */
    get hasLegend(): boolean {
        this.assertAttached();
        return this.backendStateValue.backendChart.hasLegend;
    }
    set hasLegend(value: boolean) {
        this.mutate();
        this.backendStateValue.backendChart.hasLegend = value;
    }

    /**
     * Gets the primary category (X) axis of the chart. Read-only.
     *
     * @remarks
     * Returns the {@link ChartAxis} instance.
     *
     * @public
     */
    get primaryCategoryAxis(): ChartAxis {
        this.assertAttached();
        return this.xlsxChart.primaryCategoryAxis;
    }

    /**
     * Gets the primary value (Y) axis of the chart. Read-only.
     *
     * @remarks
     * Returns the {@link ChartAxis} instance.
     *
     * @public
     */
    get primaryValueAxis(): ChartAxis {
        this.assertAttached();
        return this.xlsxChart.primaryValueAxis;
    }

    /**
     * Gets the legend of the chart. Read-only.
     *
     * @remarks
     * Returns the {@link ChartLegend} instance.
     *
     * @public
     */
    get legend(): ChartLegend {
        this.assertAttached();
        return this.xlsxChart.legend;
    }

    /**
     * Gets the collection of {@link ChartSeries} present in the chart. Read-only.
     *
     * @remarks
     * Add or remove series with {@link Chart.addSeries} and {@link Chart.removeSeries}.
     *
     * @public
     */
    get series(): ReadonlyArray<ChartSeries> {
        this.assertAttached();
        return this.xlsxChart.series;
    }

    /**
     * Adds a new series to the chart.
     *
     * @param {string} title - Specifies the name of the series.
     * @returns {ChartSeries} - Returns the newly added series.
     */
    addSeries(title?: string): ChartSeries {
        this.mutate();
        return this.xlsxChart.addSeries(title);
    }

    /**
     * Removes a series from the chart.
     *
     * @param {ChartSeries | number} target - Specifies the series to remove, or its zero-based index.
     * @returns {void}
     */
    removeSeries(target: ChartSeries | number): void {
        this.mutate();
        this.xlsxChart.removeSeries(target);
    }

    private get xlsxChart(): XlsxChart {
        return this.backendStateValue.backendChart;
    }

    // ========================================================================
    // Internal Properties (for feature layer only)
    // ========================================================================

    /**
     * Relationship ID to the chart part.
     *
     * @private
     */
    get relationshipId(): string {
        return this.relationshipIdValue;
    }

    /**
     * Drawing object ID.
     *
     * @private
     */
    get docPrId(): number {
        return this.shapeID;
    }

    /**
     * Internal backend XLSX state.
     *
     * @private
     */
    get backendState(): ChartBackendState {
        return this.backendStateValue;
    }

    /**
     * Adopt data and series from a chart parsed from an existing document.
     *
     * @param {Object} cells - The cells.
     * @returns {void} Nothing is returned.
     * @private
     */
    adoptLoadedState(cells: ReadonlyArray<{ row: number; column: number; value: string | number | boolean }>): void {
        this.chartDataValue.adopt(cells);
    }

    /**
     * Package identity assigned at save time.
     *
     * @param {string} relationshipId - The relationship id.
     * @param {number} docPrId - The doc pr id.
     * @param {number} packageIndex - The package index.
     * @returns {void} Nothing is returned.
     * @private
     */
    assignPackageIdentity(relationshipId: string, docPrId: number, packageIndex: number): void {
        this.relationshipIdValue = relationshipId;
        if (this.shapeID !== docPrId) {
            this.shapeID = docPrId;
        }
        this.packageIndexValue = packageIndex;
    }

    /**
     * 1-based index used in `charts/chartN.xml` once the chart has been saved.
     *
     * @private
     */
    get packageIndex(): number | undefined {
        return this.packageIndexValue;
    }

    /**
     * Creates a detached deep copy of this chart.
     *
     * The copy owns an independent XLSX chart model and worksheet data, is marked as
     * cloned, and has no package identity: its relationship id, drawing object id
     * (`docPr/@id`, shape id) and package index are reset and allocated again on save,
     * so the original and the copy never share an identifier.
     *
     * @returns {Chart} The copy.
     * ```typescript
     * let document: WordDocument = WordDocument.open(data);
     * let paragraph: Paragraph = document.sections[0].body.paragraphs[0];
     * let chart: Chart = paragraph.appendChart(ChartType.Column_Clustered, 400, 300);
     * let clonedChart: Chart = chart.clone();
     * paragraph.items.add(clonedChart);
     * document.save('Result.docx');
     * ```
     * @public
     */
    clone(): Chart {
        const source: ChartBackendState = this.backendStateValue;
        const backendChart: XlsxChart = source.backendChart.clone();
        const workbook: XlsxWorkbook = XlsxWorkbook.create();
        const state: ChartBackendState = createChartBackendState(workbook, workbook.worksheets[0], backendChart);
        state.dataDirty = source.dataDirty;
        state.chartDirty = source.chartDirty;
        // The copy keeps the position, wrapping and size of this chart (its markup is copied), but not its identifiers.
        const copy: Chart = new Chart(
            this.relationshipIdValue, this.width, this.height, this.name, 0, state, cloneResidualElement(this.toOpenXml())
        );
        copy.shapeID = 0;
        copy.autoTitle = this.autoTitle;
        copy.loadedPart = this.loadedPart;
        copy.isClonedValue = true;
        for (const cell of this.chartDataValue.cellEntries()) {
            copy.chartDataValue.setValue(cell.row, cell.column, cell.value);
        }
        return copy;
    }

    /**
     * True for a chart produced by {@link Chart.clone}.
     *
     * @private
     */
    get isCloned(): boolean {
        return this.isClonedValue;
    }

    /**
     * Inline `w:r` for this chart.
     *
     * @returns {OpenXmlElement} The result.
     * @private
     */
    toRunOpenXml(): OpenXmlElement {
        return wmlElement('r', { attributes: this.runAttributes, children: [...this.runLeadingChildren, this.toOpenXml()] });
    }

    private runAttributes: ReadonlyArray<OpenXmlAttribute> = [];
    private runLeadingChildren: ReadonlyArray<OpenXmlElement> = [];

    /**
     * Keeps what the source `w:r` held next to the drawing (run properties, layout markers and attributes), so a
     * loaded chart is written back in the same run.
     *
     * @param {ReadonlyArray<OpenXmlAttribute>} attributes - The run attributes.
     * @param {ReadonlyArray<OpenXmlElement>} leadingChildren - The run children written before the drawing.
     * @returns {void} Nothing is returned.
     * @private
     */
    adoptRunContent(attributes: ReadonlyArray<OpenXmlAttribute>, leadingChildren: ReadonlyArray<OpenXmlElement>): void {
        this.runAttributes = attributes;
        this.runLeadingChildren = leadingChildren;
    }

    /**
     * X position, in points, of the chart in the coordinate space of its parent group.
     *
     * @private
     */
    get groupLeft(): number {
        return this.groupLeftValue;
    }

    set groupLeft(value: number) {
        if (!isFinite(value)) {
            throw new RangeError('groupLeft must be a finite number');
        }
        this.groupLeftValue = value;
    }

    /**
     * Y position, in points, of the chart in the coordinate space of its parent group.
     *
     * @private
     */
    get groupTop(): number {
        return this.groupTopValue;
    }

    set groupTop(value: number) {
        if (!isFinite(value)) {
            throw new RangeError('groupTop must be a finite number');
        }
        this.groupTopValue = value;
    }

    /**
     * A chart that is a child of a group is attached through the group.
     *
     * @returns {void} Nothing is returned.
     * @private
     */
    assertAttached(): void {
        if (this.parentGroup !== undefined) {
            return;
        }
        this.mutate();
    }

    /**
     * @returns {void} Nothing is returned.
     * @private
     */
    protected mutate(): void {
        if (this.parentGroup !== undefined) {
            return;
        }
        super.mutate();
    }

    /**
     * The chart as a child of a `wpg:wgp` group: a `wpg:graphicFrame` with the group-local offset and the same
     * `a:graphic` (chart relationship) as the hosted chart. It has no `wp:inline` / `wp:anchor` of its own, the group owns
     * the wrapping.
     *
     * @returns {OpenXmlElement} The `wpg:graphicFrame` element.
     * @private
     */
    toNestedOpenXml(): OpenXmlElement {
        const hosted: OpenXmlElement = this.toOpenXml();
        const graphic: OpenXmlElement | undefined = findFirstElement(hosted, A_NS, 'graphic');
        const attribute: (name: string, value: string) => OpenXmlAttribute = (name: string, value: string): OpenXmlAttribute =>
            ({ namespaceUri: '', localName: name, prefix: '', value });
        const element: (ns: string, prefix: string, name: string, attributes: OpenXmlAttribute[], children: OpenXmlChild[]) =>
        OpenXmlElement =
            (ns: string, prefix: string, name: string, attributes: OpenXmlAttribute[], children: OpenXmlChild[]): OpenXmlElement =>
                ({ kind: 'element', namespaceUri: ns, localName: name, prefix, attributes, namespaceDeclarations: [], children });
        // `wpg:CT_GraphicFrame` declares `xfrm` as its own element ([MS-ODRAWXML] 2.16.3.1), so it is `wpg:xfrm`, not `a:xfrm`.
        const xfrm: OpenXmlElement = element(WPG_NS, 'wpg', 'xfrm', [], [
            element(A_NS, 'a', 'off', [attribute('x', String(pointToCoordinateEmus(this.groupLeftValue))), attribute('y', String(pointToCoordinateEmus(this.groupTopValue)))], []),
            element(A_NS, 'a', 'ext', [attribute('cx', String(pointToEmus(this.width))), attribute('cy', String(pointToEmus(this.height)))], [])
        ]);
        const frame: OpenXmlElement = element(WPG_NS, 'wpg', 'graphicFrame', [], [
            element(WPG_NS, 'wpg', 'cNvPr', [attribute('id', String(this.docPrId)), attribute('name', this.name === undefined ? '' : this.name)], []),
            element(WPG_NS, 'wpg', 'cNvFrPr', [], []),
            xfrm,
            ...(graphic === undefined ? [] : [cloneResidualElement(graphic)])
        ]);
        return {
            ...frame,
            namespaceDeclarations: [{ prefix: 'wpg', namespaceUri: WPG_NS }, { prefix: 'a', namespaceUri: A_NS }]
        };
    }

    /**
     * The `w:drawing` of this chart: inline or anchored, with the chart relationship id of the saved part.
     *
     * @returns {OpenXmlElement} The `w:drawing` element.
     * @private
     */
    toOpenXml(): OpenXmlElement {
        return withChartRelationship(super.toOpenXml(), this.relationshipIdValue);
    }
}
