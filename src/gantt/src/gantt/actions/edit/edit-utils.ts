import { RowPosition, ViolationType } from '../../base/enum';
import { Gantt } from '../../base/gantt';
import { IGanttData, ITaskAddedEventArgs, IValidateMode } from '../../base/interface';
import { CellEdit } from '../cell-edit';
import { DialogEdit } from '../dialog-edit';
import { TaskbarEdit } from '../taskbar-edit';
import { TaskbarEditDraw } from '../taskbar-edit-draw';
import { extend, getValue, isNullOrUndefined } from '@syncfusion/ej2-base';
import { DataManager } from '@syncfusion/ej2-data';
import { RecordDoubleClickEventArgs } from '@syncfusion/ej2-grids';
import { Dialog } from '@syncfusion/ej2-popups';
import { ITreeData } from '@syncfusion/ej2-treegrid';

/**
 * Guards, fallback resolution, dialog close, and module plumbing. Depth 0.
 *
 * One layer of the `Edit` class, not a collaborator. `Edit`
 * extends the top of this chain, so every member below is part of
 * `Edit` at runtime. See ./edit.ts for the full chain.
 */
export abstract class EditUtils {
    protected parent: Gantt;
    protected isFromDeleteMethod: boolean = false;
    protected targetedRecords: IGanttData[] = [];
    protected isValidatedEditedRecord: boolean = false;
    protected createArray: boolean = true;
    public isFirstCall: boolean;
    protected violationArgs: object = {};
    public isAdded: boolean;
    public deletedRecord: IGanttData[] = [];
    protected taskViolation: string;
    protected canReset: boolean = false;
    protected isFlatDataHaveUnAsignedTask: boolean = false;
    /**
     * @private
     */
    /** @hidden */
    protected ganttData: Object[] | DataManager;
    /** @hidden */
    protected treeGridData: ITreeData[];
    /** @hidden */
    protected draggedRecord: IGanttData;
    /** @hidden */
    protected updateParentRecords: IGanttData[] = [];
    /** @hidden */
    protected droppedRecord: IGanttData;
    /** @hidden */
    protected isTreeGridRefresh: boolean;
    /** @hidden */
    public isaddtoBottom: boolean = false;
    /** @hidden */
    public addRowPosition: RowPosition;
    /** @hidden */
    public addRowIndex: number;
    /** @hidden */
    protected dropPosition: string;
    public confirmDialog: Dialog = null;
    protected taskbarMoved: boolean = false;
    protected predecessorUpdated: boolean = false;
    public newlyAddedRecordBackup: IGanttData;
    public isBreakLoop: boolean = false;
    public addRowSelectedItem: IGanttData;
    public cellEditModule: CellEdit;
    public taskbarEditModule: TaskbarEdit;
    public dialogModule: DialogEdit;
    public isDialogEditing: boolean = false;
    protected remoteCrud: boolean = false;
    protected editedRecord: IGanttData;
    public taskbarEditDrawModule: TaskbarEditDraw;






    /**
     * @private
     */
    public deletedTaskDetails: IGanttData[] = [];

    protected resolveCondition<T>(condition: boolean, ifTrue: T, ifFalse: T): T {
        return condition ? ifTrue : ifFalse;
    }

    protected resolveFallback<T>(primary: T | undefined | null, fallback: T): T {
        return primary ? primary : fallback;
    }

    protected getValueOrFallback<T>(
        record: T | null | undefined,
        key: keyof T,
        fallback: T[keyof T]
    ): T[keyof T] {
        if (record) {
            // eslint-disable-next-line security/detect-object-injection
            return record[key];
        } else {
            return fallback;
        }
    }

    protected resetValidateArgs(): void {
        this.parent.dialogValidateMode.preserveLinkWithEditing = true;
        this.parent.dialogValidateMode.removeLink = false;
        this.parent.dialogValidateMode.respectLink = false;
        this.parent.dialogValidateMode.respectMustFinishOn = false;
        this.parent.dialogValidateMode.respectMustFinishOn = false;
        this.parent.dialogValidateMode.respectStartNoLaterThan = false;
        this.parent.dialogValidateMode.respectFinishNoLaterThan = false;
    }

    /**
     * Method to reset the flag after adding new record
     *
     * @returns {void} .
     */
    protected _resetProperties(): void {
        this.parent.isOnEdit = false;
        this.parent.hideSpinner();
        this.addRowSelectedItem = null;
        this.newlyAddedRecordBackup = null;
        this.isBreakLoop = false;
        this.parent.element.tabIndex = 0;
        this.parent.initiateEditAction(false);
    }

    protected triggerDuplicateIdError(taskId: string): boolean {
        const isDuplicateID: boolean = this.parent.ids.some((id: string) => id === taskId);
        if (isDuplicateID) {
            const err: string = `The provided ID value ${taskId} already exists. Please provide a unique ID value.`;
            this.parent.trigger('actionFailure', { error: err });
        }
        return isDuplicateID;
    }

    protected getModuleName(): string {
        return 'edit';
    }

    protected shouldShowDialog(taskViolation: ViolationType, validateMode?: IValidateMode): boolean {
        if (!validateMode) {
            return false;
        }
        if (taskViolation === 'MustStartOn') {
            return !validateMode.respectMustStartOn;
        }
        if (taskViolation === 'MustFinishOn') {
            return !validateMode.respectMustFinishOn;
        }
        if (taskViolation === 'StartNoLaterThan') {
            return !validateMode.respectStartNoLaterThan;
        }
        if (taskViolation === 'FinishNoLaterThan') {
            return !validateMode.respectFinishNoLaterThan;
        }
        return false;
    }

    protected closeConfirmDialog(): void {
        this.confirmDialog.hide();
    }

    protected indentFailure(e: { result: Object[] }): void {
        this.parent.trigger('actionFailure', { error: e });
    }

    protected recordDoubleClick(args: RecordDoubleClickEventArgs): void {
        if (this.parent.editSettings.allowEditing && this.parent.editSettings.mode === 'Dialog') {
            let ganttData: IGanttData;
            if (args.row) {
                const rowIndex: number = getValue('rowIndex', args.row);
                ganttData = this.parent.currentViewData[rowIndex as number];
            }
            if (!isNullOrUndefined(ganttData)) {
                this.dialogModule.openEditDialog(ganttData);
            }
        }
        this.parent.ganttChartModule.recordDoubleClick(args);
    }

    public add(record: IGanttData, totalRecords: IGanttData[]): void {
        totalRecords.push(record);
        if (record.hasChildRecords) {
            const child: IGanttData[] = record.childRecords;
            for (let i: number = 0; i < child.length; i++) {
                this.add(child[i as number], totalRecords);
            }
        }
        else {
            if (totalRecords.indexOf(record) === -1) {
                totalRecords.push(record);
            }
        }
    }

    /**
     * @returns {void} .
     * @private
     */
    public destroy(): void {
        if (this.cellEditModule) {
            this.cellEditModule.destroy();
        }
        if (this.taskbarEditModule) {
            this.taskbarEditModule.destroy();
        }
        if (this.dialogModule) {
            this.dialogModule.destroy();
        }
        if (this.confirmDialog && !this.confirmDialog.isDestroyed) {
            this.confirmDialog.destroy();
        }
    }

    protected addNewUndoCollection(record: Object, args: ITaskAddedEventArgs): void {
        if (this.parent.undoRedoModule && (!this.parent.undoRedoModule['isUndoRedoPerformed'] || (this.parent.undoRedoModule['isUndoRedoPerformed'] && this.parent.undoRedoModule['currentAction']['action'] === 'Add' && this.parent.viewType === 'ResourceView'))
            && this.parent['isUndoRedoItemPresent']('Add')) {
            record['action'] = 'Add';
            const tempArray: IGanttData[] = (args.data as IGanttData[]).length > 0 ?
                extend([], [], args.data as IGanttData[], true) as IGanttData[] : [args.data as IGanttData];
            let addedRec: IGanttData[] = [];
            for (let i: number = 0; i < tempArray.length; i++) {
                addedRec = (this.parent.flatData.filter((data: IGanttData) => {
                    return (tempArray[i as number].index === data.index && tempArray[i as number]['ganttProperties'].taskId === data.ganttProperties.taskId);
                }));
            }
            record['addedRecords'] = extend([], [], addedRec, true);
            (this.parent.undoRedoModule['getUndoCollection'][this.parent.undoRedoModule['getUndoCollection'].length - 1] as object) = record;
        }
    }
}
