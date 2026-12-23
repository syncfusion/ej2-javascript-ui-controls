import { IGanttData } from '../../base/interface';
import { Row } from '@syncfusion/ej2-grids';
import { ChartRowsEvents } from './chart-rows-events';
/**
 * Assembles one Gantt chart row: the `<tr>`/`<td>` shell and the full node
 * (taskbar, labels, connector points, indicators, baseline) appended into it.
 * Depth 7 - the last layer built purely from node builders below it, before
 * the refresh/render orchestration on top.
 *
 * One layer of the `ChartRows` class, not a collaborator. `ChartRows` extends the
 * top of this chain, so every member below is part of `ChartRows` at runtime.
 * See ./chart-rows.ts for the full chain.
 */
export declare abstract class ChartRowsRowBuilder extends ChartRowsEvents {
    private getRowClassName;
    private getExpandDisplayProp;
    /**
     * To get taskbar row('TR') node
     *
     * @param {number} i .
     * @param {IGanttData} tempTemplateData .
     * @param {Row<{}>[] | HTMLCollectionOf<HTMLTableRowElement>} gridRowData .
     * @returns {NodeList} .
     * @private
     */
    protected getTableTrNode(i?: number, tempTemplateData?: IGanttData, gridRowData?: Row<{}>[] | HTMLCollectionOf<HTMLTableRowElement>): NodeList;
    /**
     * To render taskbars.
     *
     * @param {number} i .
     * @param {IGanttData} tempTemplateData .
     * @param {Row<{}>[] | HTMLCollectionOf<HTMLTableRowElement>} gridRowData .
     * @returns {Node} .
     * @private
     */
    getGanttChartRow(i: number, tempTemplateData: IGanttData, gridRowData?: Row<{}>[] | HTMLCollectionOf<HTMLTableRowElement>): Node;
}
