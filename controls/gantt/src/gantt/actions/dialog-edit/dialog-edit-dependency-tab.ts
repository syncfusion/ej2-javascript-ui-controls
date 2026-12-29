import { IDependencyEditData, IGanttData, IPredecessor } from '../../base/interface';
import { Filter, Grid } from '@syncfusion/ej2-grids';
import { EJ2Instance, IPreData } from './dialog-edit-interface';
import { DialogEditResourceTab } from './dialog-edit-resource-tab';

/**
 * Dependency (predecessor) tab content and its allowed dependency types. Depth 1.
 *
 * One layer of the `DialogEdit` class, not a collaborator. `DialogEdit`
 * extends the top of this chain, so every member below is part of
 * `DialogEdit` at runtime. See ./dialog-edit.ts for the full chain.
 */
export abstract class DialogEditDependencyTab extends DialogEditResourceTab {
    protected updatePredecessorTab(preElement: HTMLElement): void {
        const gridObj: Grid = <Grid>(<EJ2Instance>preElement).ej2_instances[0];
        if (gridObj.isEdit) {
            gridObj.endEdit();
        }
        this.parent['cyclicValidator'].resolve();
        const cycleSet: Set<string> = new Set();
        for (const item of gridObj.dataSource as IPreData[]) {
            const predObj: {
                from: string;
                to: any;
                offset: string | number;
                type: string;
            } = {
                from: item.id,
                to: this.editedRecord[this.parent.taskFields.id].toString(),
                offset: item.offset,
                type: item.type
            };
            const cycles: {
                wouldCreate: boolean;
                cycles: string[][];
            } = this.parent['cyclicValidator'].wouldCreateCycleWhenAdding((predObj as IPredecessor));
            this.collectCycleIds(cycles.cycles, cycleSet);
        }
        // Filter out items whose id is in cycleSet
        const dataSource: IPreData[] = (gridObj.dataSource as IPreData[]).filter(
            (item: IPreData) => !cycleSet.has(item.id)
        );
        const removedItems: IPreData[] = (gridObj.dataSource as IPreData[]).filter((item: IPreData) => cycleSet.has(item.id));
        if (removedItems.length > 0) {
            const removedIds: string = removedItems.map((item: IPreData) => item.id).join(', ');
            const err: string = `Cyclic Dependency detected. The following Task IDs were removed due to invalid dependencies: ${removedIds}. Please provide valid dependency.`;
            this.parent.trigger('actionFailure', { error: err });
        }
        const predecessorName: string[] = [];
        let newValues: IPredecessor[] = [];
        let predecessorString: string = '';
        const ids: string[] = [];
        const parentRecord: IGanttData[] = [];
        for (let i: number = 0; i < dataSource.length; i++) {
            const preData: IPreData = dataSource[i as number];
            const splitString: string[] = this.getMatchingPrefix(preData, this.parent.ids);
            if (this.shouldUpdatePreData(preData, splitString)) {
                preData.id = splitString[0];
            }
            if (ids.indexOf(preData.id) === -1) {
                if (this.parent.viewType === 'ProjectView') {
                    const currentRecord: IGanttData = this.parent.flatData[(this.parent.ids.indexOf(preData.id))];
                    if (currentRecord.hasChildRecords && parentRecord.indexOf(currentRecord) === -1) {
                        parentRecord.push(currentRecord);
                    }
                }
                let name: string = preData.id + preData.type;
                if (preData.offset && preData.offset.indexOf('-') !== -1) {
                    name += preData.offset;
                } else {
                    name += ('+' + preData.offset);
                }
                predecessorName.push(name);
                ids.push(preData.id);
            }
        }
        if (this.isEdit) {
            if (predecessorName.length > 0) {
                const maxLimits: number = this.parent.treeGridModule.maxLimits(this.parent.durationUnit);
                const fieldName: string = this.parent.taskFields.dependency;
                const predecessorStringValue: string = this.parent.treeGridModule.updatePredecessorLimits(predecessorName,
                                                                                                          this.rowData[fieldName as string],
                                                                                                          maxLimits);
                const ids: string[] = this.parent.viewType === 'ResourceView' ? this.parent.getTaskIds() : this.parent.ids;
                const idsSet: Set<string> = new Set(ids);
                newValues = this.parent.predecessorModule.calculatePredecessor(predecessorStringValue, this.rowData, null, idsSet);
                this.parent.setRecordValue('predecessor', newValues, this.rowData.ganttProperties, true);
                predecessorString = this.parent.predecessorModule.getPredecessorStringValue(this.rowData);
            } else {
                newValues = [];
                this.parent.setRecordValue('predecessor', newValues, this.rowData.ganttProperties, true);
                predecessorString = null;
            }
            if (this.parent.undoRedoModule && this.parent.undoRedoModule['getUndoCollection'].length > 0) {
                this.parent.undoRedoModule['getUndoCollection'][this.parent.undoRedoModule['getUndoCollection'].length - 1]['connectedRecords'] = parentRecord;
                if (this.shouldDisableUndo(predecessorString, this.rowData, this.disableUndo)) {
                    this.disableUndo = true;
                }
            }
            this.parent.setRecordValue('predecessorsName', predecessorString, this.rowData.ganttProperties, true);
            this.parent.setRecordValue(
                'taskData.' + this.parent.taskFields.dependency,
                predecessorString,
                this.rowData);
            this.parent.setRecordValue(
                this.parent.taskFields.dependency,
                predecessorString,
                this.rowData);
            this.parent.predecessorModule.updateUnscheduledDependency(this.rowData);
        } else {
            this.addedRecord[this.parent.taskFields.dependency] = predecessorName.length > 0 ? predecessorName.join(',') : '';
        }
    }

    protected updatePredecessorDropDownData(ganttData: IGanttData): void {
        this.processedId.length = 0;
        let index: number = -1;
        const id: string = this.parent.viewType === 'ResourceView' ? ganttData.ganttProperties.taskId.toString()
            : ganttData.ganttProperties.rowUniqueID.toString();
        index = this.preTaskIds.indexOf(id);
        this.preTableCollection.splice(index, 1);
        this.preTaskIds.splice(index, 1);
        this.validSuccessorTasks(ganttData, this.preTaskIds, this.preTableCollection);
    }

    /**
     * Gets the dependency types available for selection based on the configured `allowedDependencyTypes` property.
     *
     * Filters out allowed dependency types using the centralized dependency validation method.
     *
     * @returns {IDependencyEditData[]} Collection of allowed dependency types.
     * @private
     */
    protected getAvailableDependencyTypes(): IDependencyEditData[] {
        // Get all supported dependency types:
        const allDependencyTypes: IDependencyEditData[] = this.getPredecessorType();
        if (this.parent.predecessorModule['isAllowedDependencyActive']()) {
            // Include dependency types configured in allowDependencyTypes:
            return allDependencyTypes.filter((type: IDependencyEditData) => {
                return this.parent.predecessorModule.isAllowedDependencyType(type.id as string);
            });
        }
        else {
            return allDependencyTypes;
        }
    }
}
