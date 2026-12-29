/**
 * Reads a DrawingML chart part (`c:chartSpace`) into the intermediate representation.
 *
 * @remarks
 * Only the cached values of the chart are read (ECMA-376 Part 1 §21.2.2.61 `c:numCache`, §21.2.2.200
 * `c:strCache`). The embedded workbook is never opened. Chart types without an ODF counterpart are
 * reported and the frame is dropped.
 *
 * @packageDocumentation
 */
import { OoxmlElement } from '../../core/xml/index';
import { DiagnosticsCollector } from './diagnostics';
import { IrChart, IrShapeBase } from './ir';
import { OoxmlPackage, OoxmlRelationship, oa, ox, oxAll, oxText } from './pptx-package';
import { ThemeContext } from './pptx-theme';

const CHART_ELEMENTS: { [name: string]: IrChart['chartType'] } = {
    barChart: 'column', bar3DChart: 'column', lineChart: 'line', line3DChart: 'line', areaChart: 'area', area3DChart: 'area',
    pieChart: 'pie', pie3DChart: 'pie', doughnutChart: 'doughnut', scatterChart: 'scatter', radarChart: 'radar'
};

function cachePoints(cache: OoxmlElement | undefined): string[] {
    const result: string[] = [];
    const points: OoxmlElement[] = oxAll(cache, 'pt');
    for (let i: number = 0; i < points.length; i++) {
        const index: number = parseInt(oa(points[i], 'idx') || '', 10);
        if (!isNaN(index)) {
            result[index] = oxText(ox(points[i], 'v'));
        }
    }
    return result;
}

function referenceCache(holder: OoxmlElement | undefined): string[] {
    const ref: OoxmlElement | undefined = ox(holder, 'strRef') || ox(holder, 'numRef');
    const direct: OoxmlElement | undefined = ox(holder, 'strLit') || ox(holder, 'numLit');
    return cachePoints(ox(ref, 'strCache') || ox(ref, 'numCache') || direct);
}

/**
 * Reads the chart referenced by a graphic frame.
 *
 * @param {OoxmlElement} chartReference - `c:chart` element inside the frame.
 * @param {IrShapeBase} base - Geometry and name of the frame.
 * @param {OoxmlPackage} pkg - Package.
 * @param {string} slidePart - Part that holds the frame.
 * @param {ThemeContext} theme - Theme used to resolve series colours.
 * @param {DiagnosticsCollector} diagnostics - Collector.
 * @returns {IrChart | undefined} The chart, or undefined when it cannot be read.
 */
export function readChart(chartReference: OoxmlElement, base: IrShapeBase, pkg: OoxmlPackage, slidePart: string, theme: ThemeContext,
                          diagnostics: DiagnosticsCollector): IrChart | undefined {
    const rel: OoxmlRelationship | undefined = pkg.relationship(slidePart, oa(chartReference, 'id'));
    const space: OoxmlElement | undefined = rel === undefined || rel.external ? undefined : pkg.xml(rel.target);
    const chart: OoxmlElement | undefined = ox(space, 'chart');
    const plot: OoxmlElement | undefined = ox(chart, 'plotArea');
    let typed: OoxmlElement | undefined;
    const kids: OoxmlElement[] = oxAll(plot);
    for (let i: number = 0; typed === undefined && i < kids.length; i++) {
        if (CHART_ELEMENTS[kids[i].localName] !== undefined) {
            typed = kids[i];
        }
    }
    if (typed === undefined) {
        diagnostics.add({
            code: 'odp.chart.unsupported', element: 'c:chart', location: base.location, severity: 'dropped',
            message: 'This chart type (for example bubble, stock, surface) is not converted.'
        });
        return undefined;
    }
    let chartType: IrChart['chartType'] = CHART_ELEMENTS[typed.localName];
    if (typed.localName.indexOf('bar') === 0 && oa(ox(typed, 'barDir'), 'val') === 'bar') {
        chartType = 'bar';
    }
    const grouping: string | undefined = oa(ox(typed, 'grouping'), 'val');
    const result: IrChart = Object.assign({}, base, {
        kind: 'chart' as 'chart', chartType, categories: [] as string[], series: [] as IrChart['series']
    });
    if (grouping === 'stacked' || grouping === 'percentStacked' || grouping === 'clustered') {
        result.grouping = grouping;
    }
    const series: OoxmlElement[] = oxAll(typed, 'ser');
    for (let i: number = 0; i < series.length; i++) {
        const name: string = referenceCache(ox(series[i], 'tx'))[0] || oxText(ox(ox(series[i], 'tx'), 'v')) || 'Series ' + (i + 1);
        const valueHolder: OoxmlElement | undefined = ox(series[i], 'val') || ox(series[i], 'yVal');
        const raw: string[] = referenceCache(valueHolder);
        const values: Array<number | undefined> = [];
        for (let v: number = 0; v < raw.length; v++) {
            const parsed: number = parseFloat(raw[v]);
            values[v] = isNaN(parsed) ? undefined : parsed;
        }
        const entry: { name: string; values: Array<number | undefined>; colorHex?: string } = { name, values };
        const colour: { hex: string } | undefined = theme.resolve(oxAll(ox(ox(series[i], 'spPr'), 'solidFill'))[0]);
        if (colour !== undefined) {
            entry.colorHex = colour.hex;
        }
        result.series.push(entry);
        if (i === 0) {
            const categoryHolder: OoxmlElement | undefined = ox(series[i], 'cat') || ox(series[i], 'xVal');
            const categories: string[] = referenceCache(categoryHolder);
            for (let c: number = 0; c < Math.max(categories.length, values.length); c++) {
                result.categories.push(categories[c] === undefined ? String(c + 1) : categories[c]);
            }
        }
    }
    const title: OoxmlElement | undefined = ox(ox(chart, 'title'), 'tx');
    const titleText: string = oxText(ox(title, 'rich')).trim();
    if (titleText.length > 0 && oa(ox(chart, 'autoTitleDeleted'), 'val') !== '1') {
        result.title = titleText;
    }
    result.legend = ox(chart, 'legend') !== undefined;
    return result;
}
