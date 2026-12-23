import { ConstraintType, ViolationType } from '../../base/enum';
import { IGanttData, IPredecessor, ITaskAddedEventArgs, ITaskbarEditedEventArgs, IValidateArgs, IValidateMode } from '../../base/interface';
import { isNullOrUndefined } from '@syncfusion/ej2-base';
import { EditAddSave } from './edit-add-save';
import { isAggregateRow } from '../../base/utils';

/**
 * Writing an edited task back, and deleting the selected set. Depth 8.
 *
 * One layer of the `Edit` class, not a collaborator. `Edit`
 * extends the top of this chain, so every member below is part of
 * `Edit` at runtime. See ./edit.ts for the full chain.
 */
export abstract class EditTaskWrite extends EditAddSave {
    /**
     *
     * @param {ITaskAddedEventArgs} args - Edited event args like taskbar editing, dialog editing, cell editing
     * @returns {void} .
     * @private
     */
    public updateEditedTask(args: ITaskbarEditedEventArgs): void {
        const ganttRecord: IGanttData = args.data;
        this.editedRecord = ganttRecord;
        if (this.parent.autoCalculateDateScheduling && !(this.parent.isLoad && this.parent.treeGrid.loadChildOnDemand &&
            this.parent.taskFields.hasChildMapping)) {
            this.updateParentChildRecord(ganttRecord);
        }
        if (this.parent.predecessorModule) {
            this.parent.predecessorModule.isValidatedParentTaskID = '';
        }
        if ((this.parent.isConnectorLineUpdate || (this.parent.undoRedoModule && this.parent.undoRedoModule['isUndoRedoPerformed'])) && this.parent.autoCalculateDateScheduling &&
            !(this.parent.isLoad && this.parent.treeGrid.loadChildOnDemand && this.parent.taskFields.hasChildMapping)) {
            /* validating predecessor for updated child items */
            this.validateChildPredecessors();
            /** validating predecessor for current edited records */
            if (ganttRecord.ganttProperties.predecessor) {
                this.parent.isMileStoneEdited = ganttRecord.ganttProperties.isMilestone;
                if (this.taskbarMoved) {
                    this.parent.editedPredecessorRecords.push(ganttRecord);
                }
                if (!this.isValidatedEditedRecord) {
                    this.isFirstCall = true;
                    if (args.action === 'DialogEditing') {
                        this.isDialogEditing = true;
                    }
                    this.parent.predecessorModule.validatePredecessor(ganttRecord, [], '');
                    this.parent.predecessorModule.isChildRecordValidated.clear();
                }
                this.isValidatedEditedRecord = false;
            }
            this.parent.predecessorModule.isValidatedParentTaskID = '';
            if (this.parent.allowParentDependency && this.parent.predecessorModule.isValidatedParentTaskID !==
                ganttRecord.ganttProperties.taskId && ganttRecord.hasChildRecords &&
                (this.parent.previousRecords[ganttRecord.uniqueID].ganttProperties.startDate) && (args.action !== 'TaskbarEditing') &&
                (!ganttRecord.hasChildRecords || (ganttRecord.hasChildRecords && ganttRecord.ganttProperties.isAutoSchedule))) {
                this.parent.predecessorModule['updateChildItems'](ganttRecord);
                this.validateChildPredecessors();
            }
            this.parent.predecessorModule.isValidatedParentTaskID = '';
            if (this.parent.undoRedoModule && this.parent.undoRedoModule['isUndoRedoPerformed']) {
                for (let i: number = 0; i < ganttRecord.childRecords.length; i++) {
                    if (ganttRecord.childRecords[i as number].ganttProperties.predecessor) {
                        this.parent.predecessorModule.validatePredecessor(ganttRecord.childRecords[i as number], [], '');
                    }
                }
            }
            this.updateParentItemOnEditing();
            this.parent.dataOperation.updateParentItems(ganttRecord, true);
        }
        /** Update parent up-to zeroth level */
        if (ganttRecord.parentItem) {
            if (this.parent.autoCalculateDateScheduling && !(this.parent.isLoad && this.parent.treeGrid.loadChildOnDemand &&
                this.parent.taskFields.hasChildMapping)) {
                this.parent.dataOperation.updateParentItems(ganttRecord, true);
            }
            let currentParent: IGanttData | null = this.parent.getRecordByID(ganttRecord.parentItem.taskId);
            // Traverse up the hierarchy to check for parent and grandparent
            while (!isNullOrUndefined(currentParent)) {
                if (!currentParent.ganttProperties.predecessorsName) {
                    this.isFirstCall = true;
                    this.parent.predecessorModule.validatePredecessor(currentParent, [], '');
                    this.updateParentItemOnEditing();
                }
                else if (currentParent.ganttProperties.predecessor && this.parent.updateOffsetOnTaskbarEdit &&
                    ((this.parent.undoRedoModule && !this.parent.undoRedoModule['isUndoRedoPerformed']) || !this.parent.undoRedoModule)) {
                    this.processSuccessorChainAndChildren(currentParent);
                }
                // Check if the current parent has its own parent (grandparent)
                if (currentParent.parentItem) {
                    currentParent = this.parent.getRecordByID(currentParent.parentItem.taskId);
                } else {
                    currentParent = null; // No further parent, exit the loop
                }
            }
        }
        if (this.parent.updateOffsetOnTaskbarEdit && args.data && this.parent.taskFields.dependency) {
            this.parent.predecessorModule['validatedOffsetIds'] = [];
            this.parent.predecessorModule['calculateOffset'](args.data);
        }
        this.parent.predecessorModule['validatedParentIds'] = [];
        if (isNullOrUndefined(this.dialogModule) || (this.dialogModule && !this.dialogModule['isFromDialogPredecessor'])) {
            let predecessorLinks: IPredecessor[] = args.data.ganttProperties.predecessor;
            const editedRecords: IGanttData[] = this.parent.editedRecords;
            let modifiedTask: IGanttData | undefined;
            let modifiedTaskIndex: number = -1;
            let pairedPredecessorTask: IGanttData | undefined;
            const constraintDateField: string = this.parent.taskFields.constraintDate;
            const constraintTypeField: string = this.parent.taskFields.constraintType;
            const constraintTypesToCheck: ConstraintType[] = [
                ConstraintType.MustStartOn,
                ConstraintType.MustFinishOn,
                ConstraintType.StartNoLaterThan,
                ConstraintType.FinishNoLaterThan
            ];
            if (constraintDateField && constraintTypeField && predecessorLinks && editedRecords) {
                for (let i: number = 0; i < predecessorLinks.length; i++) {
                    const predecessorTaskId: string = predecessorLinks[i as number].to;
                    const taskIndex: number = editedRecords.findIndex((task: IGanttData) =>
                        task.ganttProperties.taskId.toString() === predecessorTaskId &&
                        constraintTypesToCheck.indexOf(task.ganttProperties.constraintType) > -1
                    );
                    if (taskIndex !== -1) {
                        modifiedTask = editedRecords[taskIndex as number];
                        modifiedTaskIndex = taskIndex;
                        break;
                    }
                }
            } else if (editedRecords) {
                for (let i: number = 0; i < editedRecords.length; i++) {
                    const currentTask: IGanttData = editedRecords[i as number];
                    if (isAggregateRow(currentTask as IGanttData)) {
                        // Aggregate rows do not have ganttProperties and should be skipped from scheduling calculations.
                        continue;
                    }
                    if (constraintTypesToCheck.indexOf(currentTask.ganttProperties.constraintType) !== -1) {
                        modifiedTask = currentTask;
                        break;
                    }
                }
                if (
                    modifiedTask &&
                    modifiedTask.ganttProperties &&
                    modifiedTask.ganttProperties.predecessor
                ) {
                    predecessorLinks = modifiedTask.ganttProperties.predecessor;
                    for (let i: number = 0; i < predecessorLinks.length; i++) {
                        const predecessorTaskId: string = predecessorLinks[i as number].from;
                        const taskIndex: number = editedRecords.findIndex((task: IGanttData) =>
                            task.ganttProperties.taskId.toString() === predecessorTaskId
                        );
                        if (taskIndex !== -1) {
                            pairedPredecessorTask = editedRecords[taskIndex as number];
                            modifiedTaskIndex = taskIndex;
                            break;
                        }
                    }
                }
            }
            const currentTaskId: string | number = args.data.ganttProperties.taskId;
            const validationRuleDialog: Element | null = this.parent.validationDialogElement
                ? this.parent.validationDialogElement.element
                : null;
            let isDialogVisible: boolean = false;
            if (validationRuleDialog) {
                isDialogVisible = !validationRuleDialog['ej2_instances'][0].dialogOpen;
            }
            if (
                isDialogVisible &&
                modifiedTask &&
                (
                    modifiedTask.ganttProperties.taskId !== currentTaskId
                ) &&
                args.taskBarEditAction !== 'ProgressResizing'
            ) {
                this.violationArgs = {
                    matchedModifiedTask: modifiedTask,
                    matchedModifiedTaskIndex: modifiedTaskIndex,
                    args: args,
                    matchedParedRecord: pairedPredecessorTask
                };
                const record: IGanttData = modifiedTask;
                const parentGanttRecord: IGanttData = pairedPredecessorTask || args.data;
                if (isNullOrUndefined(this.parent.constraintViolationType) || this.parent.constraintViolationType === '') {
                    const constraintType: ConstraintType = modifiedTask.ganttProperties.constraintType;
                    this.updateConstraintViolationType(constraintType);
                }
                const validationResult: IValidateArgs = this.parent.editModule['validateConstraintViolation'](args);
                if (validationResult.violationType) {
                    const mode: IValidateMode = validationResult.validateMode;
                    const showDialog: boolean = this.shouldShowDialog(validationResult.violationType, mode);
                    if (showDialog) {
                        this.parent.connectorLineEditModule.openConstraintValidationDialog({
                            violationType: validationResult.violationType as ViolationType,
                            parentRecord: parentGanttRecord,
                            record: record,
                            predecessorLink: predecessorLinks
                        });
                    }
                    else {
                        validationResult.validateMode.respectLink = true;
                        this.parent.connectorLineEditModule.applyPredecessorOption();
                    }
                } else {
                    this.initiateSaveAction(args);
                }
            } else {
                this.initiateSaveAction(args);
            }
        }
    }

    protected deleteSelectedItems(): void {
        if (!this.isFromDeleteMethod) {
            let selectedRecords: IGanttData[] = [];
            if (this.parent.selectionSettings.mode !== 'Cell') {
                selectedRecords = this.parent.selectionModule.getSelectedRecords();
            } else if (this.parent.selectionSettings.mode === 'Cell') {
                selectedRecords = this.parent.selectionModule.getCellSelectedRecords();
            }
            if (this.parent.viewType === 'ResourceView') {
                this.deleteResourceRecords(selectedRecords);
            } else {
                this.deleteRow(selectedRecords);
            }
        } else {
            if (this.targetedRecords.length) {
                if (this.parent.viewType === 'ResourceView') {
                    this.deleteResourceRecords(this.targetedRecords);
                } else {
                    this.deleteRow(this.targetedRecords);
                }
            }
            this.isFromDeleteMethod = false;
        }
    }
}
