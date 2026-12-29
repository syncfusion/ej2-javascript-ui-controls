/**
 * Writes a DrawingML chart part (`c:chartSpace`) from an {@link IrChart}.
 *
 * @remarks
 * Elements: ECMA-376 Part 1 §21.2.2 (`c:chart`, `c:plotArea`, `c:barChart`, `c:lineChart`,
 * `c:areaChart`, `c:pieChart`, `c:doughnutChart`, `c:scatterChart`, `c:radarChart`, `c:ser`,
 * `c:cat`, `c:val`, `c:catAx`, `c:valAx`, `c:legend`). Values are written as caches only. No
 * workbook is embedded, so the data cannot be edited inside PowerPoint (reported as approximated).
 *
 * @packageDocumentation
 */
import { IrChart } from './ir';
import { escapeText } from './odf-xml';

function stringCache(formula: string, values: string[]): string {
    let points: string = '';
    for (let i: number = 0; i < values.length; i++) {
        points += '<c:pt idx="' + i + '"><c:v>' + escapeText(values[i]) + '</c:v></c:pt>';
    }
    return '<c:strRef><c:f>' + formula + '</c:f><c:strCache><c:ptCount val="' + values.length + '"/>' + points + '</c:strCache></c:strRef>';
}

function numberCache(formula: string, values: Array<number | undefined>, count: number): string {
    let points: string = '';
    for (let i: number = 0; i < count; i++) {
        if (values[i] !== undefined) {
            points += '<c:pt idx="' + i + '"><c:v>' + values[i] + '</c:v></c:pt>';
        }
    }
    return '<c:numRef><c:f>' + formula + '</c:f><c:numCache><c:formatCode>General</c:formatCode><c:ptCount val="' + count + '"/>' + points
        + '</c:numCache></c:numRef>';
}

function column(index: number): string {
    return String.fromCharCode(65 + index);
}

/**
 * Builds the chart part.
 *
 * @param {IrChart} chart - The chart.
 * @returns {string} Part XML.
 */
export function chartPartXml(chart: IrChart): string {
    const count: number = chart.categories.length;
    let series: string = '';
    for (let s: number = 0; s < chart.series.length; s++) {
        const entry: IrChart['series'][0] = chart.series[s];
        const col: string = column(s + 1);
        const colour: string = entry.colorHex === undefined ? ''
            : '<c:spPr><a:solidFill><a:srgbClr val="' + entry.colorHex + '"/></a:solidFill></c:spPr>';
        const name: string = '<c:tx>' + stringCache('Sheet1!$' + col + '$1', [entry.name]) + '</c:tx>';
        const categories: string = stringCache('Sheet1!$A$2:$A$' + (count + 1), chart.categories);
        const values: string = numberCache('Sheet1!$' + col + '$2:$' + col + '$' + (count + 1), entry.values, count);
        if (chart.chartType === 'scatter') {
            series += '<c:ser><c:idx val="' + s + '"/><c:order val="' + s + '"/>' + name + colour + '<c:xVal>' + categories + '</c:xVal><c:yVal>'
                + values + '</c:yVal><c:smooth val="0"/></c:ser>';
        } else {
            series += '<c:ser><c:idx val="' + s + '"/><c:order val="' + s + '"/>' + name + colour
                + (chart.chartType === 'line' ? '<c:marker><c:symbol val="none"/></c:marker>' : '')
                + '<c:cat>' + categories + '</c:cat><c:val>' + values + '</c:val>'
                + (chart.chartType === 'line' ? '<c:smooth val="0"/>' : '') + '</c:ser>';
        }
    }
    const axes: string = '<c:axId val="111111111"/><c:axId val="222222222"/>';
    let plot: string;
    let withAxes: boolean = true;
    const grouping: string = chart.grouping === undefined ? 'clustered' : chart.grouping;
    switch (chart.chartType) {
    case 'bar':
    case 'column':
        plot = '<c:barChart><c:barDir val="' + (chart.chartType === 'bar' ? 'bar' : 'col') + '"/><c:grouping val="' + grouping + '"/><c:varyColors val="0"/>'
            + series + '<c:gapWidth val="150"/>' + (grouping === 'clustered' ? '' : '<c:overlap val="100"/>') + axes + '</c:barChart>';
        break;
    case 'line':
        plot = '<c:lineChart><c:grouping val="' + (grouping === 'clustered' ? 'standard' : grouping) + '"/><c:varyColors val="0"/>' + series
            + '<c:marker val="1"/>' + axes + '</c:lineChart>';
        break;
    case 'area':
        plot = '<c:areaChart><c:grouping val="' + (grouping === 'clustered' ? 'standard' : grouping) + '"/><c:varyColors val="0"/>' + series + axes + '</c:areaChart>';
        break;
    case 'pie':
        plot = '<c:pieChart><c:varyColors val="1"/>' + series + '<c:firstSliceAng val="0"/></c:pieChart>';
        withAxes = false;
        break;
    case 'doughnut':
        plot = '<c:doughnutChart><c:varyColors val="1"/>' + series + '<c:firstSliceAng val="0"/><c:holeSize val="50"/></c:doughnutChart>';
        withAxes = false;
        break;
    case 'scatter':
        plot = '<c:scatterChart><c:scatterStyle val="lineMarker"/><c:varyColors val="0"/>' + series + axes + '</c:scatterChart>';
        break;
    default:
        plot = '<c:radarChart><c:radarStyle val="marker"/><c:varyColors val="0"/>' + series + axes + '</c:radarChart>';
        break;
    }
    let axisXml: string = '';
    if (withAxes) {
        const second: string = chart.chartType === 'scatter'
            ? '<c:valAx><c:axId val="111111111"/><c:scaling><c:orientation val="minMax"/></c:scaling><c:delete val="0"/><c:axPos val="b"/>'
              + '<c:numFmt formatCode="General" sourceLinked="0"/><c:majorTickMark val="out"/><c:minorTickMark val="none"/><c:tickLblPos val="nextTo"/>'
              + '<c:crossAx val="222222222"/><c:crosses val="autoZero"/><c:crossBetween val="midCat"/></c:valAx>'
            : '<c:catAx><c:axId val="111111111"/><c:scaling><c:orientation val="minMax"/></c:scaling><c:delete val="0"/><c:axPos val="'
              + (chart.chartType === 'bar' ? 'l' : 'b') + '"/><c:numFmt formatCode="General" sourceLinked="0"/><c:majorTickMark val="out"/>'
              + '<c:minorTickMark val="none"/><c:tickLblPos val="nextTo"/><c:crossAx val="222222222"/><c:crosses val="autoZero"/>'
              + '<c:auto val="1"/><c:lblAlgn val="ctr"/><c:lblOffset val="100"/><c:noMultiLvlLbl val="0"/></c:catAx>';
        axisXml = second + '<c:valAx><c:axId val="222222222"/><c:scaling><c:orientation val="minMax"/></c:scaling><c:delete val="0"/><c:axPos val="'
            + (chart.chartType === 'bar' ? 'b' : 'l') + '"/><c:majorGridlines/><c:numFmt formatCode="General" sourceLinked="0"/>'
            + '<c:majorTickMark val="out"/><c:minorTickMark val="none"/><c:tickLblPos val="nextTo"/><c:crossAx val="111111111"/>'
            + '<c:crosses val="autoZero"/><c:crossBetween val="between"/></c:valAx>';
    }
    const title: string = chart.title === undefined ? '<c:autoTitleDeleted val="1"/>'
        : '<c:title><c:tx><c:rich><a:bodyPr/><a:lstStyle/><a:p><a:r><a:rPr lang="en-US"/><a:t>' + escapeText(chart.title)
          + '</a:t></a:r></a:p></c:rich></c:tx><c:overlay val="0"/></c:title><c:autoTitleDeleted val="0"/>';
    return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><c:chartSpace xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart" '
        + 'xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">'
        + '<c:roundedCorners val="0"/><c:chart>' + title + '<c:plotArea><c:layout/>' + plot + axisXml + '</c:plotArea>'
        + (chart.legend ? '<c:legend><c:legendPos val="r"/><c:overlay val="0"/></c:legend>' : '') + '<c:plotVisOnly val="1"/><c:dispBlanksAs val="gap"/></c:chart></c:chartSpace>';
}
