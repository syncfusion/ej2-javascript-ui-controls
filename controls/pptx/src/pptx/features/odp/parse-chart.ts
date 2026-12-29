/**
 * Reads an ODF chart object (`draw:object` pointing at `Object N/content.xml`).
 *
 * @remarks
 * Elements: ODF 1.4 Part 3 §11 charts (`chart:chart` §11.1, `chart:plot-area` §11.3, `chart:series`
 * §11.14, `chart:title` §11.9, `chart:legend` §11.10), local data table `table:table` (§9), and
 * `chart:class` values (§19.15). Series values are taken from the local table that follows the chart
 * element. Charts that use the document's own tables or external data are reported and dropped.
 *
 * @packageDocumentation
 */
import { OoxmlElement } from '../../core/xml/index';
import { IrChart, IrShapeBase } from './ir';
import { NS_CHART, NS_OFFICE, NS_TABLE, NS_XLINK } from './odf-namespaces';
import { attr, childElements, firstChild, parseOdfPart, textContent } from './odf-xml';
import { ShapeContext } from './parse-shapes';
import { readColor } from './read-format';
import { StyleRegistry } from './style-registry';

const TYPES: { [odfClass: string]: IrChart['chartType'] } = {
    bar: 'column', line: 'line', area: 'area', circle: 'pie', ring: 'doughnut', scatter: 'scatter', radar: 'radar', 'filled-radar': 'radar'
};

function localName(token: string | undefined): string {
    return token === undefined ? '' : token.slice(token.indexOf(':') + 1);
}

function collectRows(parent: OoxmlElement, rows: OoxmlElement[]): void {
    const children: OoxmlElement[] = childElements(parent, NS_TABLE);
    for (let i: number = 0; i < children.length; i++) {
        if (children[i].localName === 'table-row') {
            const repeat: number = Math.min(parseInt(attr(children[i], NS_TABLE, 'number-rows-repeated') || '1', 10) || 1, 1024);
            for (let r: number = 0; r < repeat; r++) {
                rows.push(children[i]);
            }
        } else if (children[i].localName === 'table-header-rows' || children[i].localName === 'table-rows' || children[i].localName === 'table-row-group') {
            collectRows(children[i], rows);
        }
    }
}

function cellValues(row: OoxmlElement): Array<{ text: string; value: number | undefined }> {
    const values: Array<{ text: string; value: number | undefined }> = [];
    const cells: OoxmlElement[] = childElements(row, NS_TABLE, 'table-cell');
    for (let i: number = 0; i < cells.length; i++) {
        const raw: string | undefined = attr(cells[i], NS_OFFICE, 'value');
        const parsed: number = raw === undefined ? NaN : parseFloat(raw);
        const repeat: number = Math.min(parseInt(attr(cells[i], NS_TABLE, 'number-columns-repeated') || '1', 10) || 1, 256);
        for (let r: number = 0; r < repeat; r++) {
            values.push({ text: textContent(cells[i]), value: isNaN(parsed) ? undefined : parsed });
        }
    }
    return values;
}

function columnIndex(address: string | undefined): number | undefined {
    const match: RegExpExecArray | null = /\$?([A-Z]+)\$?[0-9]+\s*$/.exec(address || '');
    if (match === null) {
        return undefined;
    }
    let index: number = 0;
    for (let i: number = 0; i < match[1].length; i++) {
        index = index * 26 + (match[1].charCodeAt(i) - 64);
    }
    return index - 1;
}

/**
 * Reads a chart.
 *
 * @param {OoxmlElement} object - `draw:object` element.
 * @param {IrShapeBase} base - Geometry and name of the frame.
 * @param {ShapeContext} context - Package entries, styles and diagnostics.
 * @returns {IrChart | undefined} The chart, or undefined when it cannot be read.
 */
export function parseChart(object: OoxmlElement, base: IrShapeBase, context: ShapeContext): IrChart | undefined {
    const href: string | undefined = attr(object, NS_XLINK, 'href');
    const folder: string | undefined = href === undefined ? undefined : href.replace(/^\.\//, '').replace(/\/$/, '');
    const data: Uint8Array | undefined = folder === undefined ? undefined : context.entries.get(folder + '/content.xml');
    const dropped: (code: string, message: string) => undefined = (code: string, message: string): undefined => {
        context.diagnostics.add({ code, element: 'draw:object', location: base.location, severity: 'dropped', message });
        return undefined;
    };
    if (data === undefined) {
        return dropped('odp.object.not-embedded', 'The embedded object is missing or external; external objects are never fetched.');
    }
    const root: OoxmlElement = parseOdfPart(data, folder + '/content.xml');
    const body: OoxmlElement | undefined = firstChild(root, NS_OFFICE, 'body');
    const officeChart: OoxmlElement | undefined = body === undefined ? undefined : firstChild(body, NS_OFFICE, 'chart');
    const chart: OoxmlElement | undefined = officeChart === undefined ? undefined : firstChild(officeChart, NS_CHART, 'chart');
    if (officeChart === undefined || chart === undefined) {
        return dropped('odp.object.unsupported', 'Only chart objects are converted; other embedded objects (formulas, drawings, documents) are not.');
    }
    const kind: string = localName(attr(chart, NS_CHART, 'class'));
    let chartType: IrChart['chartType'] | undefined = TYPES[kind];
    if (chartType === undefined) {
        return dropped('odp.chart.unsupported', 'The chart class "' + kind + '" is not converted.');
    }
    const registry: StyleRegistry = new StyleRegistry();
    registry.addContentPart(root);
    const plot: OoxmlElement | undefined = firstChild(chart, NS_CHART, 'plot-area');
    const plotProps: { [key: string]: string } = registry.resolve('chart', plot === undefined ? undefined : attr(plot, NS_CHART, 'style-name'), 'chart-properties');
    if (chartType === 'column' && plotProps['chart:vertical'] === 'true') {
        chartType = 'bar';
    }
    const result: IrChart = Object.assign({}, base, { kind: 'chart' as 'chart', chartType, categories: [] as string[], series: [] as IrChart['series'] });
    if (chartType === 'column' || chartType === 'bar' || chartType === 'area' || chartType === 'line') {
        result.grouping = plotProps['chart:stacked'] === 'true' ? (plotProps['chart:percentage'] === 'true' ? 'percentStacked' : 'stacked') : 'clustered';
    }
    const table: OoxmlElement | undefined = firstChild(chart, NS_TABLE, 'table') || firstChild(officeChart, NS_TABLE, 'table');
    const rows: OoxmlElement[] = [];
    if (table !== undefined) {
        collectRows(table, rows);
    }
    if (rows.length === 0) {
        return dropped('odp.chart.no-data', 'The chart has no local data table; charts that read the document\'s own tables are not converted.');
    }
    const header: Array<{ text: string; value: number | undefined }> = cellValues(rows[0]);
    const dataRows: Array<Array<{ text: string; value: number | undefined }>> = rows.slice(1).map(cellValues);
    for (let r: number = 0; r < dataRows.length; r++) {
        result.categories.push(dataRows[r].length > 0 ? dataRows[r][0].text : String(r + 1));
    }
    const seriesElements: OoxmlElement[] = plot === undefined ? [] : childElements(plot, NS_CHART, 'series');
    for (let s: number = 0; s < seriesElements.length; s++) {
        const label: string | undefined = attr(seriesElements[s], NS_CHART, 'label-cell-address');
        const column: number = columnIndex(label) !== undefined ? columnIndex(label) : s + 1;
        const entry: IrChart['series'][0] = {
            name: header[column] === undefined || header[column].text.length === 0 ? 'Series ' + (s + 1) : header[column].text,
            values: dataRows.map((row: Array<{ text: string; value: number | undefined }>): number | undefined =>
                (row[column] === undefined ? undefined : row[column].value))
        };
        const styleName: string | undefined = attr(seriesElements[s], NS_CHART, 'style-name');
        const graphic: { [key: string]: string } = registry.resolve('chart', styleName, 'graphic-properties');
        const colour: string | undefined = readColor(graphic['draw:fill-color']) || readColor(graphic['svg:stroke-color']);
        if (colour !== undefined) {
            entry.colorHex = colour;
        }
        result.series.push(entry);
    }
    const title: OoxmlElement | undefined = firstChild(chart, NS_CHART, 'title');
    if (title !== undefined && textContent(title).trim().length > 0) {
        result.title = textContent(title).trim();
    }
    result.legend = firstChild(chart, NS_CHART, 'legend') !== undefined;
    return result;
}
