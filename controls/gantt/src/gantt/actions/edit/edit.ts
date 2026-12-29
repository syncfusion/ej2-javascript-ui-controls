import { ConstraintType, ViolationType } from '../../base/enum';
import { Gantt } from '../../base/gantt';
import { IGanttData, IPredecessor, ITaskAddedEventArgs, ITaskbarEditedEventArgs, IValidateArgs } from '../../base/interface';
import { EditSettingsModel, TaskFieldsModel } from '../../models/models';
import { ConnectorLineEdit } from '../../task-dependency/connector-line-edit';
import { CellEdit } from '../cell-edit';
import { DialogEdit } from '../dialog-edit';
import { TaskbarEdit } from '../taskbar-edit';
import { TaskbarEditDraw } from '../taskbar-edit-draw';
import { createElement, getValue, initializeTelemetryFeature, isNullOrUndefined } from '@syncfusion/ej2-base';
import { Dialog } from '@syncfusion/ej2-popups';
import { Edit as TreeGridEdit, TreeGrid } from '@syncfusion/ej2-treegrid';
import { EditTaskWrite } from './edit-task-write';
import { isAggregateRow } from '../../base/utils';

/**
 * The Edit module: add, update, delete, indent/outdent, and the remote
 * data-source round trips behind them.
 *
 * One class split across seventeen files. The chain, bottom up, follows the
 * measured internal call graph so every reference points downward:
 *
 *   EditUtils              guards, fallbacks, module plumbing        (d0)
 *     EditTaskFields       per-task field and property writes        (d0)
 *       EditRecordTree     parent/child/index maintenance           (d0)
 *         EditPredecessor  dependency and constraint primitives     (d0)
 *           EditDataSource   real data-source reads and removals    (d0)
 *             EditAddRecord    add-record building blocks           (d1)
 *               EditDeleteRecord  delete-record building blocks     (d1)
 *                 EditCellEditors   column editor construction      (d1)
 *                   EditRecordUpdate  update and validation paths   (d1)
 *                     EditSaveValues    cell-save value validation  (d2)
 *                       EditIndentOutdent  indent/outdent mechanics (d2)
 *                         EditRecordRefresh  record refresh by id   (d3)
 *                           EditDeleteRows     delete + re-arrange  (d4)
 *                             EditSaveActions  save/delete/indent   (d5-6)
 *                               EditAddSave    addRecord, save      (d7)
 *                                 EditTaskWrite  edited-task write  (d8)
 *                                   Edit         public entry points (d9-11)
 *
 * Every member of every layer is inherited here, so all existing call sites,
 * `instanceof` checks and the published surface are unchanged.
 */
export class Edit extends EditTaskWrite {
    constructor(parent?: Gantt) {
        super();
        initializeTelemetryFeature('Edit', 'Gantt');
        this.parent = parent;
        this.parent.predecessorModule.validatedChildItems = [];
        if (this.parent.editSettings.allowEditing && this.parent.editSettings.mode === 'Auto') {
            this.cellEditModule = new CellEdit(this.parent);
        }
        if (this.parent.taskFields.dependency && this.parent.editSettings.allowEditing) {
            this.parent.connectorLineEditModule = new ConnectorLineEdit(this.parent);
        }
        if (this.parent.editSettings.allowAdding || (this.parent.editSettings.allowEditing &&
            (this.parent.editSettings.mode === 'Dialog' || this.parent.editSettings.mode === 'Auto'))) {
            this.dialogModule = new DialogEdit(this.parent);
        }
        if (this.parent.editSettings.allowTaskbarEditing) {
            this.taskbarEditModule = new TaskbarEdit(this.parent);
        }
        if (this.parent.editSettings.allowTaskbarDraw) {
            this.taskbarEditDrawModule = new TaskbarEditDraw(this.parent);
        }
        if (this.parent.editSettings.allowDeleting) {
            const confirmDialog: HTMLElement = createElement('div', {
                id: this.parent.element.id + '_deleteConfirmDialog'
            });
            this.parent.element.appendChild(confirmDialog);
            this.renderDeleteConfirmDialog();
        }
        this.parent.treeGrid.recordDoubleClick = this.recordDoubleClick.bind(this);
        this.parent.treeGrid.editSettings.allowAdding = this.parent.editSettings.allowAdding;
        this.parent.treeGrid.editSettings.allowDeleting = this.parent.editSettings.allowDeleting;
        this.parent.treeGrid.editSettings.showDeleteConfirmDialog = this.parent.editSettings.showDeleteConfirmDialog;
        this.parent.treeGrid.editSettings.allowNextRowEdit = this.parent.editSettings.allowNextRowEdit;
        if (this.parent.editSettings.mode === 'Dialog') {
            TreeGrid.Inject(TreeGridEdit);
        }
        this.updateDefaultColumnEditors();
    }

    /**
     * Method to update all dependent record on edit action
     *
     * @param {ITaskAddedEventArgs} args .
     * @returns {void} .
     * @private
     */
    public initiateUpdateAction(args: ITaskbarEditedEventArgs): void {
        let isValidatePredecessor: boolean = this.isCheckPredecessor(args.data);
        const isMilestone: boolean = this.isTaskToMilestone(args);
        if (isMilestone && args.data.ganttProperties.predecessor) {
            const predecessorArray: IPredecessor[] = args.data.ganttProperties.predecessor;
            const milestoneDate: Date = this.parent.predecessorModule.getPredecessorDate(args.data, predecessorArray, null);
            if (
                milestoneDate &&
                new Date(milestoneDate).getTime() !==
                new Date(args.data.ganttProperties.startDate).getTime()
            ) {
                this.parent.setRecordValue('startDate', new Date(milestoneDate.getTime()), args.data.ganttProperties, true);
                this.parent.setRecordValue('endDate', new Date(milestoneDate.getTime()), args.data.ganttProperties, true);
                this.parent.dataOperation.updateTaskData(args.data);
            }
        }
        let parentData: IGanttData;
        let childRecordIndex: number;
        if (!isNullOrUndefined(args.data.parentItem) && !isValidatePredecessor) {
            parentData = this.parent.getRecordByID(args.data.parentItem.taskId);
            if (this.isTaskbarMoved(args.data) && this.parent.predecessorModule.getValidPredecessor(parentData).length > 0
            && this.parent.isInPredecessorValidation) {
                isValidatePredecessor  = true;
            } else {
                isValidatePredecessor  = false;
            }
        } else if (args.data.childRecords.length > 0 && !isValidatePredecessor) {
            isValidatePredecessor = this.isCheckPredecessor(args.data);
            if (!isValidatePredecessor && this.isTaskbarMoved(args.data) ) {
                for (let i: number = 0; i < args.data.childRecords.length; i++) {
                    if (isAggregateRow(args.data.childRecords[i as number] as IGanttData)) {
                        // Aggregate rows do not have ganttProperties and should be skipped from scheduling calculations.
                        continue;
                    }
                    if (this.parent.predecessorModule.getValidPredecessor(args.data.childRecords[i as number]).length > 0) {
                        childRecordIndex = i;
                        isValidatePredecessor = true;
                    }
                }
            }
        }
        if (!this.parent.undoRedoModule || (this.parent.undoRedoModule && !this.parent.undoRedoModule['currentAction'] ||
        (this.parent.undoRedoModule['currentAction'] && this.parent.undoRedoModule['currentAction']['action'] !== 'indent' &&
        this.parent.undoRedoModule['currentAction']['action'] !== 'outdent'))) {
            this.taskbarMoved = this.isTaskbarMoved(args.data);
        }
        this.predecessorUpdated = this.isPredecessorUpdated(args.data);
        if (this.predecessorUpdated) {
            this.parent.isConnectorLineUpdate = true;
            this.parent.connectorLineEditModule.addRemovePredecessor(args.data);
        }
        let validateObject: object = {};
        if (isValidatePredecessor && this.parent.autoCalculateDateScheduling && !(this.parent.isLoad &&
            this.parent.treeGrid.loadChildOnDemand && this.parent.taskFields.hasChildMapping)) {
            if (!isNullOrUndefined(parentData)) {
                validateObject = this.parent.connectorLineEditModule.validateTypes(parentData, args.data);
            } else if (!isNullOrUndefined(childRecordIndex)) {
                validateObject = this.parent.connectorLineEditModule.validateTypes(
                    args.data.childRecords[childRecordIndex as number], args.data);
            } else {
                validateObject = this.parent.connectorLineEditModule.validateTypes(args.data);
            }
            this.parent.isConnectorLineUpdate = true;
            const isValidPredecessor: IPredecessor[] = this.parent.predecessorModule['filterPredecessorsByTarget'](
                args.data.ganttProperties.predecessor,
                args.data,
                this.parent.viewType
            );
            const constraintType: ConstraintType = args && args.data && args.data.ganttProperties
                ? args.data.ganttProperties.constraintType
                : null;
            const hasViolationType: boolean =
                !isNullOrUndefined(getValue('violationType', validateObject)) ||
                constraintType === ConstraintType.MustStartOn ||
                constraintType === ConstraintType.MustFinishOn;
            if (hasViolationType && isNullOrUndefined(getValue('violationType', validateObject))) {
                const predecessors: IPredecessor[] = args.data.ganttProperties.predecessor;
                let matchedPredecessor: IPredecessor = null;
                const currentTaskId: string = args.data.ganttProperties.taskId;
                for (let i: number = 0; i < predecessors.length; i++) {
                    const link: IPredecessor = predecessors[i as number];
                    if (link.to.toString() === currentTaskId.toString()) {
                        matchedPredecessor = link;
                        break;
                    }
                }
                if (matchedPredecessor) {
                    const parentItem: IGanttData = this.parent.connectorLineModule.getRecordByID(matchedPredecessor.from);
                    validateObject['parentTask'] = parentItem;
                }
            }
            if (hasViolationType && (isValidPredecessor.length !== 0 || !args.data.ganttProperties.predecessor)) {
                let newArgs: IValidateArgs;
                let showDialog: boolean = true;
                if (this.parent.taskFields.constraintDate && this.parent.taskFields.constraintType) {
                    this.taskViolation = this.parent.constraintViolationType;
                    this.parent.constraintViolationType = 'PredecessorLink';
                    newArgs = this.validateConstraintViolation(args);
                } else {
                    newArgs = this.validateTaskEvent(args);
                }
                let shouldRespectLink: boolean = false;
                let editedField: string = '';
                if (this.parent.editModule && this.parent.editModule.cellEditModule && this.parent.editModule.cellEditModule.editedColumn) {
                    editedField = this.resolveFallback<string>(
                        this.parent.editModule.cellEditModule.editedColumn.field,
                        ''
                    );
                }
                const constraintType: ConstraintType = newArgs.data.ganttProperties.constraintType;
                const taskFields: TaskFieldsModel = this.parent.taskFields;
                const action: string = args.taskBarEditAction;
                ({ shouldRespectLink, showDialog } = this.updateConstraintViolationAction(editedField, constraintType, taskFields,
                                                                                          shouldRespectLink, args, action, showDialog));
                if (showDialog && (editedField === taskFields.constraintType || editedField === taskFields.constraintDate) &&
                    (this.taskViolation === 'MustFinishOn' || this.taskViolation === 'MustStartOn')) {
                    showDialog = false;
                } else if (showDialog) {
                    showDialog = this.shouldShowDialog((this.taskViolation as ViolationType), newArgs.validateMode);
                }
                let dependencyValidationResult: {
                    isValid: boolean;
                } | null = null;
                if (
                    this.parent &&
                    this.parent.editModule &&
                    this.parent.editModule.taskbarEditModule &&
                    typeof this.parent.editModule.taskbarEditModule['isValidDependency'] === 'function'
                ) {
                    dependencyValidationResult = this.parent.editModule.taskbarEditModule['isValidDependency'](args.data);
                }
                if (dependencyValidationResult) {
                    const isValid: boolean = dependencyValidationResult.isValid;
                    if (!showDialog) {
                        const typeShouldLink: boolean = (newArgs.data.ganttProperties.constraintType ===
                            ConstraintType.MustStartOn && shouldRespectLink) ||
                            (newArgs.data.ganttProperties.constraintType === ConstraintType.MustFinishOn && shouldRespectLink);
                        if (
                            (this.parent.updateOffsetOnTaskbarEdit === false && isValid === false &&
                                 newArgs.validateMode.respectLink === false) ||
                            ((typeShouldLink) &&
                                newArgs.validateMode.respectLink === false)
                        ) {
                            newArgs.validateMode.respectLink = true;
                        }
                        if (
                            this.parent.updateOffsetOnTaskbarEdit === false &&
                            isValid === false &&
                            newArgs.validateMode.respectLink === false
                        ) {
                            newArgs.validateMode.respectLink = true;
                        }
                        if (
                            typeShouldLink
                        ) {
                            newArgs.validateMode.respectLink = true;
                        }
                    }
                }
                if ((newArgs.validateMode.preserveLinkWithEditing === false &&
                    newArgs.validateMode.removeLink === false &&
                    newArgs.validateMode.respectLink === false) || showDialog) {
                    this.violationArgs = {
                        matchedModifiedTask: args.data,
                        args: args
                    };
                    if (this.taskViolation && this.parent.taskFields.constraintDate && this.parent.taskFields.constraintType) {
                        validateObject['violationType'] = this.taskViolation;
                        validateObject['predecessorLink'] = true;
                    }
                    this.parent.connectorLineEditModule.openValidationDialog(validateObject);
                } else {
                    if (this.parent.editModule && this.parent.editModule.dialogModule &&
                        this.parent.editModule.dialogModule['isEdit'] && this.predecessorUpdated) {
                        this.isValidatedEditedRecord = true;
                        this.parent.predecessorModule.validatePredecessor(args.data, [], '');
                    }
                    this.parent.connectorLineEditModule.applyPredecessorOption();
                }
            } else {
                this.updateEditedTask(args);
            }
        } else {
            if (this.taskbarMoved) {
                this.parent.isConnectorLineUpdate = true;
            }
            this.updateEditedTask(args);
        }
    }

    /**
     * @returns {void} .
     * @private
     */
    public startDeleteAction(): void {
        if (this.parent.editSettings.allowDeleting && !this.parent.readOnly) {
            if (this.parent.editSettings.showDeleteConfirmDialog) {
                this.confirmDialog.show();
            } else {
                this.deleteSelectedItems();
                const focusingElement: HTMLElement = this.parent.element.querySelector('.e-treegrid');
                focusingElement.focus();
            }
        }
    }

    private confirmDeleteOkButton(): void {
        this.deleteSelectedItems();
        this.confirmDialog.hide();
        const focussedElement: HTMLElement = this.parent.element.querySelector('.e-treegrid');
        focussedElement.focus();
    }

    /**
     * Method to delete record.
     *
     * @param {number | string | number[] | string[] | IGanttData | IGanttData[]} taskDetail - Defines the details of data to delete.
     * @returns {void} .
     * @public
     */
    public deleteRecord(taskDetail: number | string | number[] | string[] | IGanttData | IGanttData[]): void {
        this.isFromDeleteMethod = true;
        const variableType: string = typeof (taskDetail);
        this.targetedRecords = [];
        switch (variableType) {
        case 'number':
        case 'string':
        {
            const taskId: string = taskDetail.toString();
            if (this.parent.viewType === 'ResourceView') {
                if (!isNullOrUndefined(taskId) && this.parent.getTaskIds().indexOf('T' + taskId) !== -1) {
                    this.targetedRecords.push(this.parent.flatData[this.parent.getTaskIds().indexOf('T' + taskId)]);
                }
            } else {
                if (!isNullOrUndefined(taskId) && this.parent.ids.indexOf(taskId) !== -1) {
                    this.targetedRecords.push(this.parent.getRecordByID(taskId));
                }
            }
            break;
        }
        case 'object':
            if (!Array.isArray(taskDetail)) {
                this.targetedRecords.push(taskDetail.valueOf());
            } else {
                this.updateTargetedRecords(taskDetail as object[]);
            }
            break;
        default:
        }
        this.startDeleteAction();
    }

    /**
     * To render delete confirmation dialog
     *
     * @returns {void} .
     */
    private renderDeleteConfirmDialog(): void {
        const dialogObj: Dialog = new Dialog({
            width: '320px',
            isModal: true,
            visible: false,
            enableRtl: this.parent.enableRtl,
            content: this.parent.localeObj.getConstant('confirmDelete'),
            buttons: [
                {
                    click: this.confirmDeleteOkButton.bind(this),
                    buttonModel: { content: this.parent.localeObj.getConstant('okText'), isPrimary: true }
                },
                {
                    click: this.closeConfirmDialog.bind(this),
                    buttonModel: { content: this.parent.localeObj.getConstant('cancel') }
                }],
            target: this.parent.element,
            animationSettings: { effect: 'None' }
        });
        dialogObj.appendTo('#' + this.parent.element.id + '_deleteConfirmDialog');
        this.confirmDialog = dialogObj;
    }

    /**
     * @returns {void} .
     * @private
     */
    public reUpdateEditModules(): void {
        const editSettings: EditSettingsModel = this.parent.editSettings;
        if (editSettings.allowEditing) {
            if (this.parent.editModule.cellEditModule && editSettings.mode === 'Dialog') {
                this.cellEditModule.destroy();
                this.parent.treeGrid.recordDoubleClick = this.recordDoubleClick.bind(this);
            } else if (isNullOrUndefined(this.parent.editModule.cellEditModule) && editSettings.mode === 'Auto') {
                this.cellEditModule = new CellEdit(this.parent);
            }
            if (this.parent.editModule.dialogModule && editSettings.mode === 'Auto') {
                this.parent.treeGrid.recordDoubleClick = undefined;
            } else if (isNullOrUndefined(this.parent.editModule.dialogModule)) {
                this.dialogModule = new DialogEdit(this.parent);
            }
        } else {
            if (this.cellEditModule) {
                this.cellEditModule.destroy();
            }
            if (this.dialogModule) {
                this.dialogModule.destroy();
            }
        }

        if (editSettings.allowDeleting && editSettings.showDeleteConfirmDialog) {
            if (isNullOrUndefined(this.confirmDialog)) {
                const confirmDialog: HTMLElement = createElement('div', {
                    id: this.parent.element.id + '_deleteConfirmDialog'
                });
                this.parent.element.appendChild(confirmDialog);
                this.renderDeleteConfirmDialog();
            }
        } else if (!editSettings.allowDeleting || !editSettings.showDeleteConfirmDialog) {
            if (this.confirmDialog && !this.confirmDialog.isDestroyed) {
                this.confirmDialog.destroy();
            }
        }

        if (editSettings.allowTaskbarEditing) {
            if (isNullOrUndefined(this.parent.editModule.taskbarEditModule)) {
                this.taskbarEditModule = new TaskbarEdit(this.parent);
            }
        } else {
            if (this.taskbarEditModule) {
                this.taskbarEditModule.destroy();
            }
        }
    }
}
