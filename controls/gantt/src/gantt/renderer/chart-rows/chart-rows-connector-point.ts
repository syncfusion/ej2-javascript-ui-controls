import { isNullOrUndefined } from '@syncfusion/ej2-base';
import * as cls from '../../base/css-constants';
import { IGanttData, ITaskSegment } from '../../base/interface';
import { ChartRowsMetrics } from './chart-rows-metrics';

/**
 * Small, self-contained DOM node builders: the resizer handles glued to a
 * taskbar's edges and the left/right connector points used to draw
 * dependency lines. Depth 1 (each of these only reaches down to
 * `createDivElement` on `ChartRowsDom`).
 *
 * One layer of the `ChartRows` class, not a collaborator. `ChartRows` extends the
 * top of this chain, so every member below is part of `ChartRows` at runtime.
 * See ./chart-rows.ts for the full chain.
 */
export abstract class ChartRowsConnectorPoint extends ChartRowsMetrics {
    protected getSplitTaskbarLeftResizerNode(): string {
        const lResizerLeft: number = (!isNullOrUndefined( document.body.className) && document.body.className.includes('e-bigger')) ? 5 : - 2;
        const template: string = '<div class="' + cls.taskBarLeftResizer + ' ' + cls.icon + '"' +
            ' style="' + (this.parent.enableRtl ? 'right:' : 'left:') + lResizerLeft + 'px;height:' + (this.taskBarHeight) + 'px;z-index:1"></div>';
        return template;
    }

    protected getSplitTaskbarRightResizerNode(segment: ITaskSegment): string {
        const rResizerLeft: number = (!isNullOrUndefined( document.body.className) && document.body.className.includes('e-bigger')) ? -17 : -10;
        const template: string = '<div class="' + cls.taskBarRightResizer + ' ' + cls.icon + '"' +
            ' style="' + (this.parent.enableRtl ? 'right:' : 'left:') + (segment.width + rResizerLeft) + 'px;' +
            'height:' + (this.taskBarHeight) + 'px;z-index:1"></div>';
        return template;
    }

    protected getSplitProgressResizerNode(): string {
        const width: number = this.parent.enableRtl ? (this.templateData.ganttProperties.progressWidth + 8) :
            (this.templateData.ganttProperties.progressWidth - 6);
        const template: string = '<div class="' + cls.childProgressResizer + '"' +
            ' style="' + (this.parent.enableRtl ? 'right:' : 'left:') + width  + 'px;margin-top:' +
            (this.taskBarHeight - 4) + 'px;"><div class="' + cls.progressBarHandler + '"' +
            '><div class="' + cls.progressHandlerElement + '"></div>' +
            '<div class="' + cls.progressBarHandlerAfter + '"></div></div>';
        return template;
    }

    protected childTaskbarLeftResizer(): NodeList {
        const lResizerLeft: number = (!isNullOrUndefined( document.body.className) && document.body.className.includes('e-bigger')) ? 5 : - 2;
        const template: string = '<div class="' + cls.taskBarLeftResizer + ' ' + cls.icon + '"' +
            'style="' + (this.parent.enableRtl ? 'right:' : 'left:') + lResizerLeft + 'px;height:' + (this.taskBarHeight) + 'px;z-index:1"></div>';
        return this.createDivElement(template);
    }

    protected childTaskbarRightResizer(): NodeList {
        const rResizerLeft: number = (!isNullOrUndefined( document.body.className) && document.body.className.includes('e-bigger')) ? -17 : -11;
        const template: string = '<div class="' + cls.taskBarRightResizer + ' ' + cls.icon + '"' +
            'style="' + (this.parent.enableRtl ? 'right:' : 'left:') + (this.templateData.ganttProperties.width + rResizerLeft) + 'px;' +
            'height:' + (this.taskBarHeight) + 'px;z-index:1"></div>';
        return this.createDivElement(template);
    }

    protected childTaskbarProgressResizer(): NodeList {
        const width : number = this.parent.enableRtl ? (this.templateData.ganttProperties.progressWidth + 8) :
            (this.templateData.ganttProperties.progressWidth - 6);
        const template: string = '<div class="' + cls.childProgressResizer + '"' +
            'style="' + (this.parent.enableRtl ? 'right:' : 'left:') + width + 'px;margin-top:' +
            (this.taskBarHeight - 4) + 'px;"><div class="' + cls.progressBarHandler + '"' +
            '><div class="' + cls.progressHandlerElement + '"></div>' +
            '<div class="' + cls.progressBarHandlerAfter + '"></div></div>';
        return this.createDivElement(template);
    }

    protected getLeftPointNode(): NodeList {
        const data: IGanttData = this.templateData;
        const left: number = (!isNullOrUndefined( document.body.className) && document.body.className.includes('e-bigger')) ? 12 : 0;
        const mileStoneLeftValue: number = (!isNullOrUndefined( document.body.className) && document.body.className.includes('e-bigger')) ? 6 : 3;
        const pointerLeft: number = -(2 + this.connectorPointWidth + left);
        const mileStoneLeft: number = -(this.connectorPointWidth  + mileStoneLeftValue);
        const pointerTop: number = Math.floor(this.milesStoneRadius - (this.connectorPointWidth / 2));
        let marginTop: string;
        if ((!this.templateData.ganttProperties.isAutoSchedule && this.templateData.hasChildRecords) && this.parent.allowParentDependency) {
            marginTop =  '';
        }
        else {
            marginTop =  'margin-top:' + this.connectorPointMargin + 'px';
        }
        let canAdd: boolean = true;
        if (data.hasChildRecords && !this.parent.allowParentDependency) {
            canAdd = false;
        }
        const template: string = '<div class="' + cls.leftConnectorPointOuterDiv + '" style="' +
            ((data.ganttProperties.isMilestone) ? ('margin-top:' + pointerTop + 'px;left:' + mileStoneLeft +
                'px;') : (marginTop + ';left:' + pointerLeft + 'px;')) + '">' +
            '<div class="' + (canAdd ? cls.connectorPointLeft : '') + ' ' + this.parent.getUnscheduledTaskClass(data.ganttProperties) +
            '" style="width: ' + this.connectorPointWidth + 'px;' + (this.parent.enableRtl ? 'margin-right:2px;' : '') +
            'height: ' + this.connectorPointWidth + 'px;">' + this.touchLeftConnectorpoint + '</div></div>';
        return this.createDivElement(template);
    }

    protected getRightPointNode(): NodeList {
        const data: IGanttData = this.templateData;
        const right: number = (!isNullOrUndefined( document.body.className) && document.body.className.includes('e-bigger')) ? -12 : 0;
        const pointerRight: number = -(3 + right);
        const pointerTop: number = Math.floor(this.milesStoneRadius - (this.connectorPointWidth / 2));
        let marginTop: string;
        if ((!this.templateData.ganttProperties.isAutoSchedule && this.templateData.hasChildRecords) && this.parent.allowParentDependency) {
            marginTop =  '';
        }
        else {
            marginTop =  'margin-top:' + this.connectorPointMargin + 'px';
        }
        let canAdd: boolean = true;
        if (data.hasChildRecords && !this.parent.allowParentDependency) {
            canAdd = false;
        }
        const template: string = '<div class="' + cls.rightConnectorPointOuterDiv + '" style="' +
            ((data.ganttProperties.isMilestone) ? ('left:' + ((!isNullOrUndefined(document.body.className) && document.body.className.includes('e-bigger')) ? (this.milestoneHeight + 5) : this.milestoneHeight - 2) + 'px;margin-top:' +
                pointerTop + 'px;') : ('left:' + (data.ganttProperties.width + pointerRight) + 'px;' + marginTop + ';')) + '">' +
            '<div class="' + (canAdd ? cls.connectorPointRight : '') + ' ' + this.parent.getUnscheduledTaskClass(data.ganttProperties) +
            '" style="width:' + this.connectorPointWidth + 'px;height:' + this.connectorPointWidth + 'px;">' +
            this.touchRightConnectorpoint + '</div></div>';
        return this.createDivElement(template);
    }
}
