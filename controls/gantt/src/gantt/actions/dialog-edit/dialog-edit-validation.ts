import { IGanttData, ITaskData, ITaskSegment } from '../../base/interface';
import { isScheduledTask } from '../../base/utils';
import { ColumnModel as GanttColumnModel } from '../../models/column';
import { TaskFieldsModel } from '../../models/models';
import { isNullOrUndefined } from '@syncfusion/ej2-base';
import { isAggregateRow } from '../../base/utils';
import { IPreData } from './dialog-edit-interface';
import { DialogEditFieldModel } from './dialog-edit-field-model';

/**
 * Field-level validators: duration, start/end date, parent and id checks. Depth 0.
 *
 * One layer of the `DialogEdit` class, not a collaborator. `DialogEdit`
 * extends the top of this chain, so every member below is part of
 * `DialogEdit` at runtime. See ./dialog-edit.ts for the full chain.
 */
export abstract class DialogEditValidation extends DialogEditFieldModel {
    public validateDuration(ganttData: IGanttData, isBaseline?: boolean): void {
        const ganttProp: ITaskData = ganttData.ganttProperties;
        if (!this.dialogEditValidationFlag) {
            if (!isBaseline && !isNullOrUndefined(ganttProp.startDate) && !isScheduledTask(ganttProp) &&
                isNullOrUndefined(ganttProp.duration)) {
                this.parent.setRecordValue('endDate', null, ganttProp, true);
                this.parent.setRecordValue('isMilestone', false, ganttProp, true);
            } else if (!isBaseline && (isScheduledTask(ganttProp) || !isNullOrUndefined(ganttProp.startDate))) {
                if (ganttData.ganttProperties.isMilestone && ganttData.ganttProperties.duration !== 0) {
                    const updatedStartDate: Date = this.parent.dateValidationModule.checkStartDate(ganttProp.startDate);
                    this.parent.setRecordValue('startDate', updatedStartDate, ganttProp, true);
                    if (this.parent.taskFields.startDate) {
                        this.parent.dataOperation.updateMappingData(ganttData, 'startDate');
                    }
                }
                this.parent.dateValidationModule.calculateEndDate(ganttData);
            }

            else if (isBaseline && !isNullOrUndefined(ganttProp.baselineStartDate)) {
                if (ganttData.ganttProperties.baselineDuration !== 0) {
                    const updatedStartDate: Date = this.parent.dateValidationModule.checkStartDate(ganttProp.baselineStartDate,
                                                                                                   undefined, undefined, undefined, true);
                    this.parent.setRecordValue('baselineStartDate', updatedStartDate, ganttProp, true);
                    if (this.parent.taskFields.baselineStartDate) {
                        this.parent.dataOperation.updateMappingData(ganttData, 'baselineStartDate');
                    }
                }
                this.parent.dateValidationModule.calculateEndDate(ganttData, isBaseline);
            } else if (!isScheduledTask(ganttProp) && !isNullOrUndefined(ganttProp.endDate)) {
                this.parent.dateValidationModule.calculateStartDate(ganttData, isBaseline);
            }
            else if (!isNullOrUndefined(ganttProp.endDate)) {
                this.parent.dateValidationModule.calculateStartDate(ganttData, isBaseline);
            }
            else if (isNullOrUndefined(ganttProp.baselineEndDate)) {
                this.parent.dateValidationModule.calculateStartDate(ganttData, isBaseline);
            }
            if (!isBaseline) {
                const milestone: boolean = ganttProp.duration === 0 ? true : false;
                this.parent.setRecordValue('isMilestone', milestone, ganttProp, true);
            }
            this.dialogEditValidationFlag = true;
        }
    }

    protected validateEndDate(ganttData: IGanttData, isBaseline?: boolean): void {
        const ganttProp: ITaskData = ganttData.ganttProperties;
        const tasks: TaskFieldsModel = this.parent.taskFields;
        if (!this.dialogEditValidationFlag) {
            const { startdateField, enddateField, durationField } = this.parent.dateValidationModule.getFieldMappings(isBaseline);
            // if (isNullOrUndefined(ganttProp[enddateField])) {
            //     this.parent.setRecordValue(durationField, null, ganttProp, true);
            //     if (!isBaseline) {
            //         this.parent.setRecordValue('isMilestone', false, ganttProp, true);
            //     }
            // }
            if (isScheduledTask(ganttProp) || isBaseline) {
                if (isNullOrUndefined(tasks[durationField as keyof TaskFieldsModel])) {
                    this.parent.dateValidationModule.calculateDuration(ganttData, isBaseline);
                } else if (isNullOrUndefined(ganttProp[startdateField as keyof ITaskData])) {
                    this.parent.dateValidationModule.calculateStartDate(ganttData, isBaseline);
                } else {
                    if (!isBaseline) {
                        if (!isNullOrUndefined(ganttProp.segments) && ganttProp.segments.length > 0 && this.parent.editModule
                        && this.parent.editModule.cellEditModule) {
                            ganttProp.segments = this.parent.editModule.cellEditModule.validateEndDateWithSegments(ganttProp);
                        }
                    }
                    this.parent.dateValidationModule.calculateDuration(ganttData, isBaseline);
                }
            } else {
                if (!isNullOrUndefined(ganttProp[durationField as keyof ITaskData])) {
                    this.parent.dateValidationModule.calculateStartDate(ganttData, isBaseline);
                } else if (!isNullOrUndefined(ganttProp[startdateField as keyof ITaskData])) {
                    this.parent.dateValidationModule.calculateDuration(ganttData, isBaseline);
                }
            }
            this.dialogEditValidationFlag = true;
        }
    }

    protected validateStartDate(ganttData: IGanttData, isBaseline?: boolean): void {
        const ganttProp: ITaskData = ganttData.ganttProperties;
        const tasks: TaskFieldsModel = this.parent.taskFields;
        const { startdateField, enddateField, durationField } = this.parent.dateValidationModule.getFieldMappings(isBaseline);
        if (!this.dialogEditValidationFlag) {
            if (isNullOrUndefined(ganttProp[startdateField as keyof ITaskData])) {
                this.parent.setRecordValue(durationField, null, ganttProp, true);
                if (!isBaseline) {
                    this.parent.setRecordValue('isMilestone', false, ganttProp, true);
                    if (this.parent.allowUnscheduledTasks && isNullOrUndefined(tasks.endDate)) {
                        this.parent.setRecordValue('endDate', null, ganttProp, true);
                    }
                }
            } else if (isScheduledTask(ganttProp) || isBaseline) {
                if (isNullOrUndefined(tasks[durationField as keyof TaskFieldsModel])) {
                    this.parent.dateValidationModule.calculateDuration(ganttData, isBaseline);
                } else if (isNullOrUndefined(tasks[enddateField as keyof TaskFieldsModel])) {
                    this.parent.dateValidationModule.calculateEndDate(ganttData, isBaseline);
                } else {
                    this.parent.dateValidationModule.calculateEndDate(ganttData, isBaseline);
                }
            }
            else {
                if (!isNullOrUndefined(ganttProp.endDate)) {
                    this.parent.dateValidationModule.calculateDuration(ganttData);
                } else if (!isNullOrUndefined(ganttProp.duration)) {
                    this.parent.dateValidationModule.calculateEndDate(ganttData);
                }
            }
            this.dialogEditValidationFlag = true;
        }
    }

    protected isParentValid(data: IGanttData[]): boolean {
        if (data.length > 0) {
            for (let i: number = 0; i < data.length; i++) {
                if (data[i as number].uniqueID === this.beforeOpenArgs.rowData['uniqueID']) {
                    this.isValidData = false;
                    break;
                }
                if (data[i as number].hasChildRecords) {
                    this.isParentValid(data[i as number].childRecords);
                }
                if (!this.isValidData) {
                    break;
                }
            }
        }
        return this.isValidData;
    }

    protected uniqueIdValidatorFn(ids: string[], viewType: string): (args: { [key: string]: string }) => boolean {
        return (args: { [key: string]: string }) => {
            if (viewType === 'ResourceView') {
                return ids.indexOf('T' + args['value']) === -1 && ids.indexOf('R' + args['value']) === -1;
            } else {
                return ids.indexOf(args['value']) === -1;
            }
        };
    }

    protected isCheckIsDisabled(column: GanttColumnModel): boolean {
        let disabled: boolean = false;
        let stringOrNumber: number | string;
        if (column.allowEditing === false || column.isPrimaryKey || this.parent.readOnly) {
            if (this.parent.customColumns.indexOf(column.field) !== -1) {
                disabled = true;
            } else {
                if (column.field === this.parent.taskFields.baselineStartDate || column.field === this.parent.taskFields.baselineEndDate ||
                    column.field === this.parent.taskFields.work || column.field === this.parent.taskFields.type ||
                    column.field === this.parent.taskFields.id || column.field === this.parent.taskFields.name ||
                    column.field === this.parent.taskFields.duration || column.field === this.parent.taskFields.progress ||
                    column.field === this.parent.taskFields.startDate || column.field === this.parent.taskFields.endDate ||
                    column.field === this.parent.taskFields.constraintDate || column.field === this.parent.taskFields.constraintType) {
                    for (let i: number = 0; i < this.parent.currentViewData['length']; i++) {
                        if (!isAggregateRow(this.parent.currentViewData[i as number]) &&
                            !isNullOrUndefined(this.parent.currentViewData[i as number].ganttProperties.taskId)) {
                            stringOrNumber = this.parent.currentViewData[i as number].ganttProperties.taskId;
                            break;
                        }
                    }
                    if (typeof(stringOrNumber) === 'string' && !this.parent.readOnly) {
                        disabled = false;
                    } else {
                        disabled = true;
                    }
                }
            }
        }
        if (this.isEdit) {
            if (column.field === this.parent.taskFields.id || (this.parent.viewType === 'ResourceView' && this.rowData.hasChildRecords)) {
                disabled = true;
            }
            if (this.editedRecord.hasChildRecords) {
                if ((column.field === this.parent.taskFields.endDate &&
                    ((!isNullOrUndefined(this.editedRecord[this.parent.taskFields.manual]) &&
                    this.editedRecord[this.parent.taskFields.manual] === false) ||
                    this.parent.taskMode === 'Auto')) || column.field === this.parent.taskFields.duration ||
                    column.field === this.parent.taskFields.progress || column.field === this.parent.taskFields.work ||
                    column.field === this.parent.taskFields.type) {
                    disabled = true;
                }
            }
        }
        if (!this.editedRecord.ganttProperties.isAutoSchedule) {
            const { constraintDate, constraintType } = this.parent.taskFields;
            if ([constraintDate, constraintType].indexOf(column.field) !== -1) {
                disabled = true;
            }
        }
        return disabled;
    }

    protected compareObjects(prevSegments: ITaskSegment[], currentSegments: ITaskSegment[]): boolean {
        if (!isNullOrUndefined(prevSegments)) {
            return prevSegments.every((obj1: ITaskSegment, index: number) => {
                const obj2: ITaskSegment = currentSegments[index as number];
                const key: string[] = Object.keys(obj1);
                if (!isNullOrUndefined(obj1) && !isNullOrUndefined(obj2)) {
                    for (let i: number = 0; i < key.length; i++) {
                        if (key[i as number] === 'startDate' || key[i as number] === 'endDate') {
                            if (obj1[key[i as number]].getTime() !== obj2[key[i as number]].getTime()) {
                                return true;
                            }
                        }
                        else if (key[i as number] === 'duration' && obj1[key[i as number]] !== obj2[key[i as number]]) {
                            return true;
                        }
                    }
                }
                return false;
            });
        }
        return false;
    }

    protected resolveCondition<T>(condition: boolean, ifTrue: T, ifFalse: T): T {
        return condition ? ifTrue : ifFalse;
    }

    protected shouldUpdatePreData(preData: IPreData, splitString: string[]): boolean {
        return (
            isNullOrUndefined(preData.id) ||
            (preData.id !== splitString[0] && !isNullOrUndefined(splitString[0]))
        );
    }

    protected shouldDisableUndo(
        predecessorString: string,
        rowData: IGanttData,
        disableUndo: boolean
    ): boolean {
        return (
            predecessorString !== '' ||
            (
                !isNullOrUndefined(rowData.ganttProperties.predecessorsName) &&
                rowData.ganttProperties.predecessorsName !== predecessorString
            ) &&
            !disableUndo
        );
    }
}
