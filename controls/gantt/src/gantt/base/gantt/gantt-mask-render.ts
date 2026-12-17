import { closest, isNullOrUndefined, createElement, addClass, removeClass, formatUnit, append, remove } from '@syncfusion/ej2-base';
import { showSpinner, hideSpinner } from '@syncfusion/ej2-popups';
import { IGanttData } from '../interface';
import { TimelineTierSettingsModel } from '../../models/models';
import * as cls from '../css-constants';
import { GanttCore } from './gantt-core';

/**
 * Mask/shimmer row rendering during load, WBS code generation, and chart grid/vertical
 * line rendering.
 *
 * Depth 1 - everything here is self-contained or calls down into `GanttCore` (record
 * lookup and dimension primitives).
 *
 * One layer of the `Gantt` class, not a collaborator. `Gantt` extends the top of this
 * chain, so every member below is part of `Gantt` at runtime. See ./gantt.ts for the full
 * chain.
 */
export abstract class GanttMaskRender extends GanttCore {
    /**
     * Method used to show spinner.
     *
     * @returns {void} .
     */
    public showSpinner(): void {
        showSpinner(this.element);
    }
    /**
     * Method used to hide spinner.
     *
     * @returns {void} .
     */
    public hideSpinner(): void {
        hideSpinner(this.element);
    }
    protected showLoadingIndicator(): void {
        if (!isNullOrUndefined(this.loadingIndicator) && this.loadingIndicator.indicatorType === 'Shimmer') {
            this.showMaskRow();
        } else {
            this.showSpinner();
        }
    }
    protected hideLoadingIndicator(): void {
        if (!isNullOrUndefined(this.loadingIndicator) && this.loadingIndicator.indicatorType === 'Shimmer') {
            this.hideMaskRow();
        } else {
            this.hideSpinner();
        }
    }
    public hideMaskRow (): void {
        let isTablePresent: number = this.element.querySelectorAll('.e-masked-table').length;
        if (!isNullOrUndefined(this.contentMaskTable) && (isTablePresent !== 0 || this.contentMaskTable)) {
            const maskTable: Element = this.contentMaskTable;
            remove(maskTable);
            this.contentMaskTable = null;
        }
        isTablePresent = this.element.querySelectorAll('.e-masked-table').length;
        if (!isNullOrUndefined(this.headerMaskTable) && (isTablePresent !== 0 || this.headerMaskTable)) {
            const maskTable: Element = this.headerMaskTable;
            remove(maskTable);
            this.headerMaskTable = null;
        }
        while ((this.element.querySelectorAll('.e-table-background')).length !== 0) {
            this.element.querySelectorAll('.e-table-background')[0].remove();
        }
        while ((this.element.querySelectorAll('.e-temp-timeline')).length !== 0) {
            this.element.querySelectorAll('.e-temp-timeline')[0].remove();
        }
        if (this.element.querySelectorAll('.' + cls.timelineHeaderTableContainer).length !== 0) {
            for (let i: number = 0; i < this.singleTier; i++) {
                if (!isNullOrUndefined(this.element.querySelectorAll('.' + cls.timelineHeaderTableContainer)[parseInt(i.toString(), 10)])) {
                    this.element.querySelectorAll('.' + cls.timelineHeaderTableContainer)[parseInt(i.toString(), 10)]['style'].visibility = 'visible';
                }
            }
        }
        if (!isNullOrUndefined(this.element.querySelector('.' + cls.timelineHeaderContainer))) {
            this.element.querySelector('.' + cls.timelineHeaderContainer)['style'].position = 'relative';
        }
        if (!isNullOrUndefined(this.element.getElementsByClassName(cls.chartBodyContent)[0])) {
            this.element.getElementsByClassName(cls.chartBodyContent)[0]['style'].visibility  = 'visible';
        }
    }
    public showMaskRow (): void {
        const ganttHeader: Element = this.chartPane.childNodes[0].childNodes[0] as Element;
        this.scrollLeftValue = this.chartPane.childNodes[0].childNodes[0]['scrollLeft'];
        const ganttContent: Element = this.chartPane.childNodes[0].childNodes[1] as Element;
        if (this.treeGrid.element) {
            this.ganttChartModule['setVirtualHeight']();
        }
        if (!this.contentMaskTable) {
            if (ganttContent) {
                const content: Element = ganttContent;
                this.renderBackGround(content);
                if (this.ganttChartModule.scrollObject['isSetScrollLeft']) {
                    if (this.element.querySelectorAll('.' + cls.timelineHeaderTableContainer).length !== 0) {
                        this.singleTier = this.timelineModule.isSingleTier ? 1 : 2;
                        for (let i: number = 0; i < this.singleTier; i++) {
                            this.element.querySelectorAll('.' + cls.timelineHeaderTableContainer)[parseInt(i.toString(), 10)]['style'].visibility = 'hidden';
                        }
                    }
                    if (this.singleTier === 0) {
                        this.singleTier = 2;
                    }
                }
                this.element.getElementsByClassName(cls.chartBodyContent)[0]['style'].visibility = 'hidden';
                this.contentMaskTable = this.contentMaskTable = this.createMaskTable(content);
            }
            if (ganttHeader && this.ganttChartModule.scrollObject['isSetScrollLeft']) {
                this.element.querySelector('.' + cls.timelineHeaderContainer)['style'].position = 'static';
                const content: Element = ganttHeader;
                this.renderHeaderBackground(content);
                this.headerMaskTable = this.headerMaskTable = this.createMaskTable(content);
            }
        }
    }

    protected convertToWBSPredecessor(value: string, record: IGanttData): string {
        return value.split(',').map((item : string) => {
            const match: string[] = item.trim().match(/^(.*?)(FS|SS|FF|SF|\+|\s|$)(.*)/i);
            if (match) {
                const newId: string = this.connectorLineModule.getRecordByID(match[1]).ganttProperties.wbsCode; // New ID to replace
                const remaining: string = (match[2] + match[3]).trim(); // Keep original remaining part
                return newId + remaining; // Combine new ID + remaining
            } else {
                return item.trim(); // If no match, return as is
            }
        }).join(',');
    }

    protected updateWBSPredecessor(record: IGanttData): void {
        const wbsPredValue: string = ((record[this.taskFields.dependency] && record[this.taskFields.dependency] !== '') ? this.convertToWBSPredecessor(record[this.taskFields.dependency], record) : null);
        record['WBSPredecessor'] = wbsPredValue;
        record.ganttProperties.wbsPredecessor = wbsPredValue;
    }

    /* eslint-disable-next-line */
    protected updateWBSCodes(record: IGanttData, wbsMap: Map<IGanttData, string>, siblingCountMap: Map<IGanttData | null, number>,
                             avoidWBSCode?: boolean): { wbsMap: Map<IGanttData, string>; siblingCountMap: Map<IGanttData | null, number> } {
        const parent: IGanttData = this.getParentTask(record.parentItem);
        // Determine index of this record among siblings of same parent
        const currentIndex: number = (siblingCountMap.get(parent) || 0) + 1;
        siblingCountMap.set(parent, currentIndex);
        let wbsCode: string;
        if (!parent) {
            // Top-level task
            wbsCode = `${currentIndex}`;
        } else {
            // Use parent WBS code + current index
            const parentWBS: string = wbsMap.get(parent);
            wbsCode = `${parentWBS}.${currentIndex}`;
        }
        // Save WBS
        wbsMap.set(record, wbsCode);
        if (!avoidWBSCode) {
            record['WBSCode'] = wbsCode.toString();
            record.ganttProperties.wbsCode = wbsCode.toString();
        }
        return {wbsMap, siblingCountMap};
    }

    public getMaxRootWBSCode(parentDataCollection: IGanttData[], parentItem?: IGanttData): string {
        let maxCode: string = '';
        for (const item of parentDataCollection) {
            const current: string = item.ganttProperties.wbsCode;
            if (!current) {
                continue;
            }
            const maxParts: number[] = maxCode.split('.').map(Number);
            const currParts: number[] = current.split('.').map(Number);
            const len: number = Math.max(maxParts.length, currParts.length);
            let isGreater: boolean = false;
            for (let i: number = 0; i < len; i++) {
                const a: number = currParts[i as number] ? currParts[i as number] : 0;
                const b: number = maxParts[i as number] ? maxParts[i as number] : 0;
                if (a > b) {
                    isGreater = true;
                    break;
                } else if (a < b) {
                    break;
                }
            }
            if (!maxCode || isGreater) {
                maxCode = current;
            }
        }
        // Increment the last segment
        if (!maxCode) {
            return parentItem.ganttProperties.wbsCode + '.' + '1';
        }
        else {
            const parts: number[] = maxCode.split('.').map(Number);
            parts[parts.length - 1]++;
            return parts.join('.');
        }
    }

    public generateWBSCodes(flatDataCollection: IGanttData[]): void {
        let wbsMap: Map<IGanttData, string> = new Map<IGanttData, string>();
        const recordsWithDependencies: IGanttData[] = [];
        let siblingCountMap: Map<IGanttData | null, number> = new Map<IGanttData | null, number>();
        for (let i: number = 0; i < flatDataCollection.length; i++) {
            const record: IGanttData = flatDataCollection[i as number];
            // Assign 1-based serial number in the same pass when enableSerialNumber is true.
            if (this.enableSerialNumber && record && record.ganttProperties) {
                record['SerialNumber'] = i + 1;
                record.ganttProperties.serialNumber = i + 1;
            }
            if (this.enableWBS) {
                if (this.enableAutoWbsUpdate || this.isLoad) {
                    const result: { wbsMap: Map<IGanttData, string>, siblingCountMap: Map<IGanttData | null, number> } =
                        this.updateWBSCodes(record, wbsMap, siblingCountMap);
                    wbsMap = result.wbsMap;
                    siblingCountMap = result.siblingCountMap;
                }
                else if (!record.ganttProperties.wbsCode) {
                    let wbsCode: string;
                    if (record.parentItem) {
                        const parentTask: IGanttData = this.getParentTask(record.parentItem);
                        wbsCode = parentTask.ganttProperties.wbsCode;
                        wbsCode = this.getMaxRootWBSCode(parentTask.childRecords, parentTask);
                    }
                    else {
                        wbsCode = this.getMaxRootWBSCode(this.treeGrid.parentData);
                    }
                    record['WBSCode'] = wbsCode;
                    record.ganttProperties.wbsCode = wbsCode;
                }
                if (record[this.taskFields.dependency]) {
                    recordsWithDependencies.push(record);
                }
                else {
                    record['WBSPredecessor'] = null;
                    record.ganttProperties.wbsPredecessor = null;
                }
            }
        }
        if (this.enableWBS) {
            for (const record of recordsWithDependencies) {
                this.updateWBSPredecessor(record);
            }
        }
    }

    protected renderHeaderBackground (element: Element): void {
        const parentElement: Element = element;
        // const timelineHeight: any = element.getBoundingClientRect().height;
        const header: boolean = closest(parentElement, '.' + cls.timelineHeaderContainer) ? true : false;
        if (header) {
            const div: Element = this.createElement('div', { className: 'e-table-background' });
            // const tempRow: Element = this.createElement('tr', {
            //     className: 'e-masked-row e-row', attrs: {
            //         style: 'height: ' + timelineHeight + 'px;'
            //     }
            // });
            let backgroundLines: number = 0;
            let containerWidth: number = Math.round(element.getBoundingClientRect().width);
            for (let i: number = 0; i < 3; i++) {
                if (this.enableRtl) {
                    div.appendChild(this.createElement('div', { className: 'e-div-background', attrs: {
                        style: 'left: ' + (containerWidth -= (
                            (160))) + 'px; top:0px;'
                    }}));
                } else {
                    div.appendChild(this.createElement('div', { className: 'e-div-background', attrs: {
                        style: 'left: ' + (backgroundLines += (
                            (160))) + 'px; top:0px;'
                    }}));
                }

            }
            parentElement.insertBefore(div, parentElement.firstChild);
        }
    }
    protected assignTimeToDate(dateValue: Date, seconds: number): Date {
        const date: Date = new Date(dateValue);
        const hours: number = Math.floor(seconds / 3600);
        const minutes: number = Math.floor((seconds % 3600) / 60);
        const secs: number = seconds % 60;
        date.setHours(hours, minutes, secs, 0);
        return date;
    }
    protected renderBackGround (element: Element): void {
        const parentElement: Element = element;
        // const timelineHeight: number = element.getBoundingClientRect().height;
        const content: boolean = closest(parentElement, '.' + cls.chartBodyContainer) ? true : false;
        if (content) {
            const div: Element = this.createElement('div', { className: 'e-table-background' });
            // const tempRow: Element = this.createElement('tr', {
            //     className: 'e-masked-row e-row', attrs: {
            //         style: 'height: ' + timelineHeight + 'px;'
            //     }
            // });
            let backgroundLines: number = 0;
            let containerWidth: number = Math.round(element.getBoundingClientRect().width);
            for (let i: number = 0; i < 3; i++) {
                if (this.enableRtl) {
                    div.appendChild(this.createElement('div', { className: 'e-div-background', attrs: {
                        style: 'left: ' + (containerWidth -= (160)) + 'px;z-index:1;'
                    }}));
                } else {
                    div.appendChild(this.createElement('div', { className: 'e-div-background', attrs: {
                        style: 'left: ' + (backgroundLines += (160)) + 'px;z-index:1;'
                    }}));
                }
            }
            parentElement.insertBefore(div, parentElement.firstChild);
        }
    }
    /* eslint-disable-next-line */
    protected createMaskTable(element: Element): any {
        const parentElement: Element = element;
        const shimmerContainerHeight: number = element.getBoundingClientRect().height;
        const header: boolean = closest(parentElement, '.' + cls.timelineHeaderContainer) ? true : false;
        /* eslint-disable-next-line */
        let maskTable: any;
        if (header) {
            maskTable = this.createEmptyTimeLineTable(shimmerContainerHeight);
            maskTable.style.position = 'sticky';
            maskTable.style.left = 0 + 'px';
            if (this.enableRtl) {
                maskTable.style.removeProperty('left');
            }
        } else {
            maskTable = this.createEmptyMaskTable(shimmerContainerHeight);
            maskTable.style.position = 'absolute';
            maskTable.style.zIndex = 1;
        }
        if (!header) {
            maskTable.style.height = element.getBoundingClientRect().height + 'px';
            parentElement.insertBefore(maskTable, parentElement.firstChild);
        } else {
            maskTable.style.height = element.getBoundingClientRect().height + 'px';
            const div: HTMLElement = this.createElement('div', { className: 'e-temp-timeline' });
            div.style.width = this.element.getElementsByClassName('e-timeline-header-container')[0]['offsetWidth'] + 'px';
            div.style.position = 'sticky';
            if (this.enableRtl) {
                div.style['margin-right'] = Math.abs(this.scrollLeftValue) + 'px';
            } else {
                div.style['margin-left'] = this.scrollLeftValue + 'px';
            }
            div.appendChild(maskTable);
            parentElement.insertBefore(div, parentElement.firstChild);
        }
        (element as HTMLElement).style.height = shimmerContainerHeight + 'px';
        return maskTable;
    }
    protected createEmptyTimeLineTable(timelineHeight: number): Element {
        const table: Element = this.createElement('table', { className: 'e-table e-masked-table' });
        const tbody: Element = this.createElement('tbody', { className: 'e-masked-tbody' });
        /* eslint-disable-next-line */
        const row: any = [];
        const duplicateRow: Element = this.createElement('tr', {
            className: 'e-masked-row e-row', attrs: {
                style: 'height: ' + timelineHeight / 2 + 'px;'
            }
        });
        for (let i: number = 0; i < this.singleTier; i++) {
            row.push(duplicateRow.cloneNode(true));
        }
        this.topBottomHeader = 0;
        for (let i: number = 0; i < row.length; i++) {
            tbody.appendChild(this.applyTimelineMaskRow(row[parseInt(i.toString(), 10)]));
            this.topBottomHeader = this.topBottomHeader + 1;
        }
        table.appendChild(tbody);
        (table as HTMLElement).style.width = 100 + '%';
        return table;
    }
    protected applyTimelineMaskRow (row: Element): Element {
        const maskRow: Element = row;
        let num: number = 4;
        if (this.element.getElementsByClassName('e-timeline-header-container')[0]['offsetWidth'] / 166 > 4) {
            num = this.element.getElementsByClassName('e-timeline-header-container')[0]['offsetWidth'] / 166;
        }
        for (let i: number = 0; i < num; i++) {
            maskRow.appendChild(this.createElement('td', { className: 'e-timeline-masked-top-header-cell'}));
        }
        for (let i: number = 0; i < maskRow.childNodes.length - 1; i++) {
            maskRow.childNodes[parseInt(i.toString(), 10)]['style']['width'] = 166 + 'px';
        }
        const maskCells: Element[] = [].slice.call(maskRow.childNodes);
        for (let i: number = 0; i < maskCells.length; i++) {
            const maskCell: Element = maskCells[parseInt(i.toString(), 10)];
            switch (this.topBottomHeader) {
            case 0 :
            {
                if (this.enableRtl) {
                    maskCell.innerHTML = '<span class="e-mask e-skeleton e-skeleton-text e-shimmer-wave e-timelineHeader"></span>';
                    maskCell.children[0]['style'].left = -20 + 'px';
                } else {
                    maskCell.innerHTML = '<span class="e-mask e-skeleton e-skeleton-text e-shimmer-wave e-timelineHeader"></span>';
                }
                break;
            }
            case 1 :
            {
                maskCell.appendChild(this.createElement('td', { className: 'e-timeline-masked-top-header-cell'}));
                maskCell.appendChild(this.createElement('td', { className: 'e-timeline-masked-top-header-cell'}));
                maskCell.appendChild(this.createElement('td', { className: 'e-timeline-masked-top-header-cell'}));
                const innerMaskCells: Element[] = [].slice.call(maskCell.childNodes);
                for (let i: number = 0; i < innerMaskCells.length; i++) {
                    const htmlInner: Element = innerMaskCells[parseInt(i.toString(), 10)];
                    if (i === 0) {
                        if (this.enableRtl) {
                            htmlInner.innerHTML = '<span class="e-mask e-skeleton e-skeleton-text e-shimmer-wave e-innerHTML"></span>';
                            htmlInner.children[0]['style'].left = -14 + 'px';
                        } else {
                            htmlInner.innerHTML = '<span class="e-mask e-skeleton e-skeleton-text e-shimmer-wave e-innerHTML"></span>';
                        }
                    } else if (i === 1) {
                        if (this.enableRtl) {
                            htmlInner.innerHTML = '<span class="e-mask e-skeleton e-skeleton-text e-shimmer-wave e-innerHTML1"></span>';
                            htmlInner.children[0]['style'].left = -30 + 'px';
                        } else {
                            htmlInner.innerHTML = '<span class="e-mask e-skeleton e-skeleton-text e-shimmer-wave e-innerHTML1"></span>';
                        }
                    } else {
                        if (this.enableRtl) {
                            htmlInner.innerHTML = '<span class="e-mask e-skeleton e-skeleton-text e-shimmer-wave e-innerHTML2"></span>';
                            htmlInner.children[0]['style'].left = -60 + 'px';
                        } else {
                            htmlInner.innerHTML = '<span class="e-mask e-skeleton e-skeleton-text e-shimmer-wave e-innerHTML2"></span>';
                        }
                    }
                }
                break;
            }
            }
        }
        return maskRow;
    }
    protected createEmptyMaskTable (timelineHeight: number): HTMLElement {
        const table: Element = this.createElement('table', { className: 'e-table e-masked-table'});
        const tbody: Element = this.createElement('tbody', { className: 'e-masked-tbody'});
        /* eslint-disable-next-line */
        const row: any = [];
        const duplicateRow: Element = this.createElement('tr', { className: 'e-masked-row e-row', attrs: {
            style: 'height: ' + timelineHeight / 7 + 'px;'
        } });
        this.columnLoop = 0;
        for (let i: number = 0; i < 6; i++) {
            row.push(duplicateRow.cloneNode(true));
        }
        for (let j: number = 0; j < row.length; j++) {
            if (this.columnLoop < 4) {
                this.columnLoop = this.columnLoop + 1;
            }
            else if (this.columnLoop === 4) {
                this.columnLoop = 1;
            }
            tbody.appendChild(this.applyMaskRow(row[parseInt(j.toString(), 10)]));
        }
        table.appendChild(tbody);
        (table as HTMLElement).style.width = 100 + '%';
        const div: HTMLElement = this.createElement('div', { className: 'e-temp-container' });
        div.style.width = 'calc(100% - ' + 17 + 'px)';
        div.style.overflow = 'hidden';
        div.appendChild(table);
        return div;
    }
    protected applyMaskRow(row: Element): Element {
        const maskRow: Element = row;
        if (this.columnLoop < 4) {
            let num: number = 2;
            if (this.element.getElementsByClassName('e-timeline-header-container')[0]['offsetWidth'] / 300 > 2) {
                num = this.element.getElementsByClassName('e-timeline-header-container')[0]['offsetWidth'] / 300;
            }
            for (let i: number = 0; i < num; i++) {
                maskRow.appendChild(this.createElement('td', { className: 'e-masked-cell e-rowcell' }));
            }
        } else {
            maskRow.appendChild(this.createElement('td', { className: 'e-masked-cell e-rowcell' }));
        }
        const maskCells: Element[] = [].slice.call(maskRow.childNodes);
        for (let i: number = 0; i < maskCells.length; i++) {
            const maskCell: Element = maskCells[parseInt(i.toString(), 10)];
            switch (this.columnLoop) {
            case 1:
                if (i === 0) {
                    if (this.enableRtl) {
                        maskCell.innerHTML = '<span class="e-mask e-skeleton e-skeleton-text e-shimmer-wave e-maskcell01"></span>';
                        maskCell.children[0]['style'].left = -14 + 'px';
                    } else {
                        maskCell.innerHTML = '<span class="e-mask e-skeleton e-skeleton-text e-shimmer-wave e-maskcell01"></span>';
                    }
                }
                else {
                    maskCell.innerHTML = '<span class="e-mask e-skeleton e-skeleton-text e-shimmer-wave e-maskcell02"></span>';
                }
                break;
            case 2:
                if (i === 0) {
                    if (this.enableRtl) {
                        maskCell.innerHTML = '<span class="e-mask e-skeleton e-skeleton-text e-shimmer-wave e-maskcell03"></span>';
                        maskCell.children[0]['style'].left = -14 + 'px';
                    } else {
                        maskCell.innerHTML = '<span class="e-mask e-skeleton e-skeleton-text e-shimmer-wave e-maskcell03"></span>';
                    }
                }
                else {
                    maskCell.innerHTML = '<span class="e-mask e-skeleton e-skeleton-text e-shimmer-wave e-maskcell04"></span>';
                }
                break;
            case 3:
                if (i === 0) {
                    if (this.enableRtl) {
                        maskCell.innerHTML = '<span class="e-mask e-skeleton e-skeleton-text e-shimmer-wave e-maskcell05"></span>';
                        maskCell.children[0]['style'].left = -64 + 'px';
                    } else {
                        maskCell.innerHTML = '<span class="e-mask e-skeleton e-skeleton-text e-shimmer-wave e-maskcell05"></span>';
                    }
                }
                else {
                    if (this.enableRtl) {
                        maskCell.innerHTML = '<span class="e-mask e-skeleton e-skeleton-text e-shimmer-wave e-maskcell06"></span>';
                        maskCell.children[0]['style'].left = -192 + 'px';
                    } else {
                        maskCell.innerHTML = '<span class="e-mask e-skeleton e-skeleton-text e-shimmer-wave e-maskcell06"></span>';
                    }
                }
                break;
            case 4:
                if (this.enableRtl) {
                    maskCell.innerHTML = '<span class="e-mask e-skeleton e-skeleton-text e-shimmer-wave e-maskcell07"></span>';
                    maskCell.children[0]['style'].left = -388 + 'px';
                } else {
                    maskCell.innerHTML = '<span class="e-mask e-skeleton e-skeleton-text e-shimmer-wave e-maskcell07"></span>';
                }
                break;
            }
        }
        return maskRow;
    }
    /**
     * To validate and render chart horizontal and vertical lines in the Gantt
     *
     * @returns {void} .
     * @hidden
     */
    public renderChartGridLines(): void {
        const className: string = 'e-chart-row-border';
        const verticalLines: HTMLElement = this.chartVerticalLineContainer;
        const chartRowsTD: NodeListOf<HTMLTableDataCellElement> =
            document.getElementById(this.element.id + 'GanttTaskTableBody').querySelectorAll('td');
        if (this.gridLines === 'Vertical') {
            if (isNullOrUndefined(verticalLines) || this.enableInfiniteTimelineScroll) {
                this.renderChartVerticalLines();
            } else {
                if (window.getComputedStyle(verticalLines).display === 'none') {
                    verticalLines.style.display = 'block';
                }
            }
            if (chartRowsTD && chartRowsTD.length > 0 && chartRowsTD[0].classList.contains(className)) {
                for (let c: number = 0; c < chartRowsTD.length; c++) {
                    removeClass([chartRowsTD[c as number]], className);
                }
            }
        } else if (this.gridLines === 'Horizontal') {
            if (!isNullOrUndefined(verticalLines)) {
                verticalLines.style.display = 'none';
            }
            if (chartRowsTD && chartRowsTD.length > 0 && !chartRowsTD[0].classList.contains(className)) {
                for (let c: number = 0; c < chartRowsTD.length; c++) {
                    addClass([chartRowsTD[c as number]], className);
                }
            }
        } else if (this.gridLines === 'Both') {
            if (isNullOrUndefined(verticalLines) || this.enableInfiniteTimelineScroll) {
                this.renderChartVerticalLines();
            } else {
                if (window.getComputedStyle(verticalLines).display === 'none') {
                    verticalLines.style.display = 'block';
                }
            }
            if (chartRowsTD && chartRowsTD.length > 0 && !chartRowsTD[0].classList.contains(className)) {
                for (let c: number = 0; c < chartRowsTD.length; c++) {
                    addClass([chartRowsTD[c as number]], className);
                }
            }
        } else if (this.gridLines === 'None') {
            if (!isNullOrUndefined(verticalLines) && window.getComputedStyle(verticalLines).display !== 'none') {
                verticalLines.style.display = 'none';
            }
            if (chartRowsTD && chartRowsTD.length > 0 && chartRowsTD[0].classList.contains(className)) {
                for (let c: number = 0; c < chartRowsTD.length; c++) {
                    removeClass([chartRowsTD[c as number]], className);
                }
            }
        }
    }

    /**
     * To update height of the Grid lines in the Gantt chart side.
     *
     * @returns {void} .
     * @private
     */
    public updateGridLineContainerHeight(): void {
        if (this.chartVerticalLineContainer) {
            this.chartVerticalLineContainer.style.height = formatUnit(this.getContentHeight());
        }
    }

    /**
     * To render vertical lines in the Gantt chart side.
     *
     * @returns {void} .
     */
    protected renderChartVerticalLines(): void {
        if (!this.element.contains(this.chartVerticalLineContainer)) {
            this.chartVerticalLineContainer = createElement('div', {
                id: this.element.id + 'line-container',
                styles: 'position:absolute;height:100%;'
            });
            this.ganttChartModule.chartBodyContent.insertBefore(this.chartVerticalLineContainer,
                                                                this.ganttChartModule.chartBodyContent.lastChild);
        }
        this.chartVerticalLineContainer.innerHTML = '';
        let headerTable: Element = this.element.getElementsByClassName('e-timeline-header-table-container')[1];
        if (isNullOrUndefined(headerTable)) {
            headerTable = this.element.getElementsByClassName('e-timeline-header-table-container')[0];
        }
        const thElements: HTMLCollectionOf<HTMLTableHeaderCellElement> =
            headerTable.getElementsByTagName('th') as HTMLCollectionOf<HTMLTableHeaderCellElement>;
        const thLength: number = thElements.length;
        let thWidth: string;
        let leftPos: number = 0;
        const containerDiv: HTMLElement = createElement('div');
        for (let n: number = 0; n < thLength; n++) {
            leftPos = n === 0 ? -1 : (leftPos + parseFloat(thWidth));
            thWidth = (thElements[n as number] as HTMLElement).style.width;
            const divElement: HTMLElement = createElement('div', {
                className: 'e-line-container-cell',
                styles: (this.enableRtl ? 'right:' + (leftPos + 1) : 'left:' + (leftPos !== -1 ? (leftPos + 0.3) : leftPos)) + 'px'
            });
            containerDiv.appendChild(divElement);
        }
        while (containerDiv.firstChild) {
            this.chartVerticalLineContainer.appendChild(containerDiv.firstChild);
        }
    }
    protected createGanttPopUpElement(): void {
        const popup: Element = this.createElement('div', { className: 'e-ganttpopup', styles: 'display:none;' });
        const content: Element = this.createElement('div', { className: 'e-content', attrs: { tabIndex: '-1' } });
        append([content, this.createElement('div', { className: 'e-uptail e-tail' })], popup);
        content.appendChild(this.createElement('span'));
        append([content, this.createElement('div', { className: 'e-downtail e-tail' })], popup);
        document.getElementById(this.element.id + 'GanttChart').appendChild(popup);
    }
}
