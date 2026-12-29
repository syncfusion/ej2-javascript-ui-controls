/**
 * Writes an ODF chart object (`Object N/content.xml`).
 *
 * @remarks
 * Elements: ODF 1.4 Part 3 §11 charts (`office:chart`, `chart:chart`, `chart:plot-area`,
 * `chart:series`, `chart:categories`) with the data in a local `table:table` (§9). `chart:class`
 * values are listed in §19.15 (`chart:bar`, `chart:line`, `chart:area`, `chart:circle`, `chart:ring`,
 * `chart:scatter`, `chart:radar`). Bar direction and stacking are chart properties
 * (`chart:vertical` §20.72, `chart:stacked` §20.59, `chart:percentage` §20.43).
 *
 * @packageDocumentation
 */
import { IrChart } from './ir';
import { NS_CHART, NS_DRAW, NS_FO, NS_OFFICE, NS_STYLE, NS_SVG, NS_TABLE, NS_TEXT, NS_XLINK } from './odf-namespaces';
import { escapeText } from './odf-xml';
import { ODF_VERSION, XML_DECLARATION } from './write-support';

const CLASSES: { [type: string]: string } = {
    bar: 'chart:bar', column: 'chart:bar', line: 'chart:line', area: 'chart:area', pie: 'chart:circle', doughnut: 'chart:ring',
    scatter: 'chart:scatter', radar: 'chart:radar'
};

function column(index: number): string {
    let name: string = '';
    let n: number = index;
    do {
        name = String.fromCharCode(65 + n % 26) + name;
        n = Math.floor(n / 26) - 1;
    } while (n >= 0);
    return name;
}

/**
 * Builds the chart document.
 *
 * @param {IrChart} chart - The chart.
 * @returns {string} `content.xml` of the chart object.
 */
export function chartContentXml(chart: IrChart): string {
    const rows: number = chart.categories.length;
    let styles: string = '<style:style style:name="ch1" style:family="chart"><style:chart-properties'
        + (chart.chartType === 'bar' ? ' chart:vertical="true"' : '')
        + (chart.grouping === 'stacked' ? ' chart:stacked="true"' : '')
        + (chart.grouping === 'percentStacked' ? ' chart:stacked="true" chart:percentage="true"' : '') + '/></style:style>';
    let seriesXml: string = '';
    for (let s: number = 0; s < chart.series.length; s++) {
        const series: IrChart['series'][0] = chart.series[s];
        const col: string = column(s + 1);
        let styleAttr: string = '';
        if (series.colorHex !== undefined) {
            styles += '<style:style style:name="ser' + (s + 1) + '" style:family="chart"><style:graphic-properties draw:fill="solid" draw:fill-color="#'
                + series.colorHex + '" svg:stroke-color="#' + series.colorHex + '"/></style:style>';
            styleAttr = ' chart:style-name="ser' + (s + 1) + '"';
        }
        seriesXml += '<chart:series chart:values-cell-range-address="local-table.' + col + '2:.' + col + (rows + 1)
            + '" chart:label-cell-address="local-table.' + col + '1" chart:class="' + CLASSES[chart.chartType] + '"' + styleAttr + '/>';
    }
    let header: string = '<table:table-row><table:table-cell/>';
    for (let s: number = 0; s < chart.series.length; s++) {
        header += '<table:table-cell office:value-type="string"><text:p>' + escapeText(chart.series[s].name) + '</text:p></table:table-cell>';
    }
    header += '</table:table-row>';
    let body: string = '';
    for (let r: number = 0; r < rows; r++) {
        body += '<table:table-row><table:table-cell office:value-type="string"><text:p>' + escapeText(chart.categories[r]) + '</text:p></table:table-cell>';
        for (let s: number = 0; s < chart.series.length; s++) {
            const value: number | undefined = chart.series[s].values[r];
            body += value === undefined ? '<table:table-cell/>'
                : '<table:table-cell office:value-type="float" office:value="' + value + '"><text:p>' + value + '</text:p></table:table-cell>';
        }
        body += '</table:table-row>';
    }
    return XML_DECLARATION
        + '<office:document-content xmlns:office="' + NS_OFFICE + '" xmlns:style="' + NS_STYLE + '" xmlns:text="' + NS_TEXT
        + '" xmlns:table="' + NS_TABLE + '" xmlns:draw="' + NS_DRAW + '" xmlns:fo="' + NS_FO + '" xmlns:xlink="' + NS_XLINK
        + '" xmlns:svg="' + NS_SVG + '" xmlns:chart="' + NS_CHART + '" office:version="' + ODF_VERSION + '">'
        + '<office:automatic-styles>' + styles + '</office:automatic-styles>'
        + '<office:body><office:chart><chart:chart svg:width="' + Math.round((chart.widthPt || 360) * 100) / 100 + 'pt" svg:height="'
        + Math.round((chart.heightPt || 216) * 100) / 100 + 'pt" chart:class="' + CLASSES[chart.chartType] + '">'
        + (chart.title === undefined ? '' : '<chart:title><text:p>' + escapeText(chart.title) + '</text:p></chart:title>')
        + (chart.legend ? '<chart:legend chart:legend-position="end"/>' : '')
        + '<chart:plot-area chart:style-name="ch1" table:cell-range-address="local-table.A1:.' + column(chart.series.length) + (rows + 1) + '">'
        + '<chart:axis chart:dimension="x" chart:name="primary-x"><chart:categories table:cell-range-address="local-table.A2:.A' + (rows + 1)
        + '"/></chart:axis><chart:axis chart:dimension="y" chart:name="primary-y"/>' + seriesXml + '</chart:plot-area>'
        + '<table:table table:name="local-table"><table:table-header-columns><table:table-column/></table:table-header-columns>'
        + '<table:table-columns><table:table-column table:number-columns-repeated="' + Math.max(1, chart.series.length) + '"/></table:table-columns>'
        + '<table:table-header-rows>' + header + '</table:table-header-rows><table:table-rows>' + body + '</table:table-rows></table:table>'
        + '</chart:chart></office:chart></office:body></office:document-content>';
}
