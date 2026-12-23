import { IGanttData, ITaskData, IPredecessor, IParent, PdfExportProperties, FitToWidthSettings } from '../../base/interface';
import { getIndex, isAggregateRow, isScheduledTask } from '../../base/utils';
import { isNullOrUndefined, extend } from '@syncfusion/ej2-base';
import { PdfExport } from '../../actions/pdf-export';
import { ExportType } from '../../base/enum';
import { Edit } from '../../actions/edit';
import { CalendarContext } from '../../base/calendar-context';
import { DependencyHelpers } from './dependency-helpers';

export class DependencyCalculation extends DependencyHelpers {

    public validatedChildItems: IGanttData[];
    private cumulativePredecessorChanges: IPredecessor[];
    protected validatedOffsetIds: string[] = [];
    /**
     * Checks whether the specified dependency type is allowed
     * Uses the allowed dependency types cache for efficient dependency type validation
     * @param {string} dependencyType - The dependency type to validate
     * @returns {boolean} - Return `true` if the dependency type is allowed, `false` if restricted
     * @private
     */
    public isAllowedDependencyType(dependencyType: string): boolean {
        // If `allowedDependencyTypes` is empty ([]), all dependency types are allowed.
        if (!this.isAllowedDependencyActive()) {
            return true;
        }
        return this.allowedDependencyTypesCache.has(dependencyType);
    }
    // To check whether the predecessor drawn is valid for parent task
    public validateParentPredecessor(fromRecord: IGanttData, toRecord: IGanttData): boolean {
        if (fromRecord && toRecord) {
            if (toRecord.hasChildRecords && !fromRecord.hasChildRecords) {
                if (fromRecord.parentUniqueID === toRecord.uniqueID) {
                    return false;
                }
                else {
                    do {
                        if (fromRecord.parentItem) {
                            fromRecord = this.parent.flatData[this.parent.ids.indexOf(fromRecord.parentItem.taskId)];
                            if (fromRecord.uniqueID === toRecord.uniqueID) {
                                return false;
                            }
                        }
                    }
                    while (fromRecord.parentItem);
                }
            }
            else if (!toRecord.hasChildRecords && fromRecord.hasChildRecords) {
                if (toRecord.parentUniqueID === fromRecord.uniqueID) {
                    return false;
                }
                else {
                    do {
                        if (toRecord.parentItem) {
                            toRecord = this.parent.flatData[this.parent.ids.indexOf(toRecord.parentItem.taskId)];
                            if (toRecord.uniqueID === fromRecord.uniqueID) {
                                return false;
                            }
                        }
                    }
                    while (toRecord.parentItem);
                }
            }
            else if (toRecord.hasChildRecords && fromRecord.hasChildRecords) {
                if (toRecord.parentItem && fromRecord.parentItem) {
                    if (fromRecord.parentUniqueID === toRecord.uniqueID || fromRecord.uniqueID === toRecord.parentUniqueID) {
                        return false;
                    }

                }
                else {
                    if (!toRecord.parentItem && fromRecord.parentItem) {
                        const fromRootParent: IGanttData = this.getRootParent(fromRecord);
                        if (fromRootParent.uniqueID === toRecord.uniqueID) {
                            return false;
                        }
                    }
                    else if (toRecord.parentItem && !fromRecord.parentItem) {
                        const toRootParent: IGanttData = this.getRootParent(toRecord);
                        if (toRootParent.uniqueID === fromRecord.uniqueID) {
                            return false;
                        }
                    }
                }
            }
        }
        return true;
    }
    protected processPredecessorElement(
        el: string, idsSet: Set<string>, isResourceView: boolean,
        guidRegex: RegExp, alphaRegex: RegExp, validTypes: Set<string>
    ): { match: string[], predecessorText: string, offsetValue: string, values: string[] } | null {
        let values: string[] = [];
        let offsetValue: string = '+';
        let predecessorText: string = 'FS';
        const { isGuid, processedValues, processedOffset } = this.processElementFormat(el, guidRegex, idsSet, isResourceView, validTypes);
        values = processedValues;
        offsetValue = processedOffset;
        const match: string[] | null = this.extractAndValidateMatch(values[0], idsSet, isResourceView);
        if (!match) {
            return null;
        }
        predecessorText = this.determinePredecessorType(
            el, match, alphaRegex, validTypes
        );
        return { match, predecessorText, offsetValue, values };
    }
    private determinePredecessorType(
        el: string, match: string[], alphaRegex: RegExp, validTypes: Set<string>
    ): string {
        if (match.length > 1) {
            const type: string = match[1].toUpperCase();
            if (validTypes.has(type)) {
                return type;
            } else {
                let error: string;
                if (this.isAllowedDependencyActive()) {
                    error = `The dependency type ${type} is not allowed. Allowed dependency types: ${this.parent.allowedDependencyTypes}.`;
                }
                else {
                    error = `The provided dependency type, ${type}, is invalid. Please ensure that the Dependency Type is FS or FF or SS or SF`;
                }
                this.parent.trigger('actionFailure', { error });
                return 'FS';
            }
        }
        if (el.indexOf('-') !== -1 && alphaRegex.test(el)) {
            const type: string = el.slice(-2).toUpperCase();
            return validTypes.has(type) ? type : 'FS';
        }
        return 'FS';
    }
    protected handleParentDependency(
        obj: IPredecessor, collection: IPredecessor[], parentRecords: IGanttData[],
        flatDataMap: Map<string, IGanttData>, isProjectView: boolean
    ): void {
        let fromData: IGanttData = null;
        let toData: IGanttData = null;
        if (isProjectView && flatDataMap && flatDataMap.size > 0) {
            fromData = flatDataMap.get(obj.from);
            toData = flatDataMap.get(obj.to);
        } else {
            fromData = this.parent.connectorLineModule.getRecordByID(obj.from);
            toData = this.parent.connectorLineModule.getRecordByID(obj.to);
        }
        if (toData && fromData) {
            const isValid: boolean = this.validateParentPredecessor(fromData, toData);
            if (isValid) {
                collection.push(obj);
                if (fromData.hasChildRecords &&
                    parentRecords.indexOf(fromData) === -1 &&
                    this.parent.editModule && this.parent.editModule.cellEditModule && this.parent.editModule.cellEditModule.isCellEdit) {
                    parentRecords.push(extend([], [], [fromData], true)[0]);
                }
            }
        } else {
            collection.push(obj);
        }
    }
    /**
     * Update predecessor object in both from and to tasks collection
     *
     * @param {Map<string, IGanttData>} flatDataCollection .
     * @returns {void} .
     * @private
     */
    public updatePredecessors(flatDataCollection: Map<string, IGanttData> = null): void {
        const predecessorsCollection: IGanttData[] = this.parent.predecessorsCollection;
        let ganttRecord: IGanttData;
        const length: number = predecessorsCollection.length;
        for (let count: number = 0; count < length; count++) {
            ganttRecord = predecessorsCollection[count as number];
            if ((!ganttRecord.hasChildRecords && !this.parent.allowParentDependency) || this.parent.allowParentDependency) {
                this.updatePredecessorHelper(ganttRecord, predecessorsCollection, flatDataCollection);
                if (!this.parent.isInPredecessorValidation && this.parent.autoUpdatePredecessorOffset) {
                    this.calculateOffset(ganttRecord);
                }
                if (!ganttRecord.ganttProperties.isAutoSchedule && this.parent.editSettings.allowEditing) {
                    this.validatedOffsetIds = [];
                    this.calculateOffset(ganttRecord);
                }
            }
        }
    }
    /**
     *
     * @param {IGanttData} ganttRecord .
     * @param {IPredecessor[]} predecessorsCollection .
     * @param {Map<string, IGanttData>} flatDataCollection .
     * @returns {Date} .
     * @private
     */
    public getPredecessorDate(ganttRecord: IGanttData, predecessorsCollection: IPredecessor[],
                              flatDataCollection: Map<string, IGanttData> = null): Date {
        const validatedPredecessor: IPredecessor[] = this.filterPredecessorsByTarget(
            predecessorsCollection,
            ganttRecord,
            this.parent.viewType
        );
        if (!validatedPredecessor || validatedPredecessor.length === 0) {
            return null;
        }
        const isProjectView: boolean = this.parent.viewType === 'ProjectView';
        const hasValidFlatData: boolean = isProjectView && !isNullOrUndefined(flatDataCollection);
        const allowTaskbarDragAndDrop: boolean = this.parent.allowTaskbarDragAndDrop;
        const isConstraintMapped: boolean = !isNullOrUndefined(this.parent.taskFields.constraintDate) &&
            !isNullOrUndefined(this.parent.taskFields.constraintType);
        const editModule: Edit = this.parent.editModule;
        const shouldCheckOffset: boolean = !isConstraintMapped && editModule && editModule.cellEditModule &&
            !editModule.cellEditModule.isCellEdit &&
            !editModule.dialogModule['isFromEditDialog'] &&
            !this.parent.updateOffsetOnTaskbarEdit &&
            !this.parent.isLoad;
        let maxStartDate: Date = null;
        const length: number = validatedPredecessor.length;
        for (let i: number = 0; i < length; i++) {
            const predecessor: IPredecessor = validatedPredecessor[i as number];
            let parentGanttRecord: IGanttData;
            let childGanttRecord: IGanttData;
            if (hasValidFlatData) {
                parentGanttRecord = flatDataCollection.get(predecessor.from);
                childGanttRecord = flatDataCollection.get(predecessor.to);
            } else {
                parentGanttRecord = this.parent.connectorLineModule.getRecordByID(predecessor.from);
                childGanttRecord = this.parent.connectorLineModule.getRecordByID(predecessor.to);
            }
            if (isProjectView && allowTaskbarDragAndDrop &&
                !(isNullOrUndefined(childGanttRecord) && isNullOrUndefined(parentGanttRecord))) {

                if (isNullOrUndefined(childGanttRecord)) {
                    childGanttRecord = this.getRecord(parentGanttRecord, childGanttRecord, predecessor);
                }
                if (isNullOrUndefined(parentGanttRecord)) {
                    parentGanttRecord = this.getRecord(parentGanttRecord, childGanttRecord, predecessor);
                }
            }
            if (shouldCheckOffset) {
                const offset: number = this.getOffsetForPredecessor(
                    predecessor,
                    this.parent.connectorLineModule.getRecordByID(predecessor.from),
                    childGanttRecord
                );
                if (predecessor.offset <= offset && offset >= 0) {
                    const tempStartDate: Date = childGanttRecord.ganttProperties.startDate;
                    if (maxStartDate === null || this.dateValidateModule.compareDates(tempStartDate, maxStartDate) === 1) {
                        maxStartDate = tempStartDate;
                    }
                }
            }
            if (childGanttRecord && parentGanttRecord) {
                const tempStartDate: Date = this.getValidatedStartDate(
                    childGanttRecord.ganttProperties,
                    parentGanttRecord.ganttProperties,
                    predecessor
                );

                if (maxStartDate === null || this.dateValidateModule.compareDates(tempStartDate, maxStartDate) === 1) {
                    maxStartDate = tempStartDate;
                }
            }
        }
        if (isConstraintMapped) {
            maxStartDate = this.dateValidateModule.getDateByConstraint(
                ganttRecord.ganttProperties,
                maxStartDate,
                length > 0
            );
        }
        return maxStartDate;
    }
    /**
     * Get validated start date as per predecessor type
     *
     * @param {ITaskData} ganttProperty .
     * @param {ITaskData} parentRecordProperty .
     * @param {IPredecessor} predecessor .
     * @returns {Date} .
     */
    private getValidatedStartDate(ganttProperty: ITaskData, parentRecordProperty: ITaskData, predecessor: IPredecessor): Date {
        const type: string = predecessor.type;
        const offset: number = predecessor.offset;
        let tempDate: Date;
        let returnStartDate: Date;
        const calendarContext: CalendarContext = ganttProperty.calendarContext;
        switch (type) {
        case 'FS':
            tempDate = this.dateValidateModule.getValidEndDate(parentRecordProperty);
            if (!ganttProperty.isMilestone || offset !== 0) {
                tempDate = this.dateValidateModule.checkStartDate(tempDate, ganttProperty);
            }
            if (offset !== 0) {
                tempDate = this.updateDateByOffset(tempDate, predecessor, ganttProperty);
            }
            if (!ganttProperty.isMilestone) {
                returnStartDate = this.dateValidateModule.checkStartDate(tempDate, ganttProperty);
            } else {
                returnStartDate = tempDate;
            }
            break;
        case 'FF':
        case 'SF':
            tempDate = type === 'FF' ? this.dateValidateModule.getValidEndDate(parentRecordProperty) :
                this.dateValidateModule.getValidStartDate(parentRecordProperty);
            if (offset !== 0) {
                tempDate = this.updateDateByOffset(tempDate, predecessor, ganttProperty);
            }
            if (!ganttProperty.isMilestone) {
                if (this.parent.allowUnscheduledTasks && isNullOrUndefined(ganttProperty.endDate) &&
                                                            isNullOrUndefined(ganttProperty.duration)) {
                    tempDate = this.dateValidateModule.checkStartDate(tempDate, ganttProperty);
                } else {
                    tempDate = this.dateValidateModule.checkEndDate(tempDate, ganttProperty);
                }
            }
            if (ganttProperty.segments && ganttProperty.segments.length !== 0) {
                const duration: number = this.dateValidateModule.getDuration(ganttProperty.startDate, ganttProperty.endDate,
                                                                             ganttProperty.durationUnit, ganttProperty.isAutoSchedule,
                                                                             ganttProperty.isMilestone, undefined, calendarContext);
                returnStartDate = this.dateValidateModule.getStartDate(
                    tempDate, duration, ganttProperty.durationUnit, ganttProperty);
            } else {
                returnStartDate = this.dateValidateModule.getStartDate(
                    tempDate, ganttProperty.duration, ganttProperty.durationUnit, ganttProperty);
            }
            break;
        case 'SS':
            tempDate = this.dateValidateModule.getValidStartDate(parentRecordProperty);
            if (offset !== 0) {
                tempDate = this.updateDateByOffset(tempDate, predecessor, ganttProperty);
            }
            if (!ganttProperty.isMilestone) {
                returnStartDate = this.dateValidateModule.checkStartDate(tempDate, ganttProperty);
            } else {
                returnStartDate = tempDate;
            }
            break;
        }
        return returnStartDate;
    }
    /**
     *
     * @param {IGanttData} records .
     * @returns {void} .
     * @private
     */
    public createConnectorLinesCollection(records?: IGanttData[]): void {
        let ganttRecords: IGanttData [] = records ? records : this.parent.currentViewData;
        const pdfExportModule: PdfExport = this.parent.pdfExportModule;
        const isPdfExport: boolean = pdfExportModule && pdfExportModule.isPdfExport;
        if (isPdfExport) {
            const exportProps: PdfExportProperties  = pdfExportModule.helper && pdfExportModule.helper.exportProps;
            const fitToWidthSettings: FitToWidthSettings = exportProps && exportProps.fitToWidthSettings;
            if (exportProps && fitToWidthSettings && fitToWidthSettings.isFitToWidth) {
                const exportType: ExportType = exportProps.exportType;
                const beforeSinglePageExport: Object = pdfExportModule.helper.beforeSinglePageExport;
                ganttRecords = (exportType === 'CurrentViewData') ?
                    beforeSinglePageExport['cloneCurrentViewData'] :
                    beforeSinglePageExport['cloneFlatData'];
            }
        }
        const recordLength: number = ganttRecords.length;
        let count: number; let ganttRecord: IGanttData;
        let predecessorsCollection: object[];
        if (this.parent.pdfExportModule && this.parent.pdfExportModule.isPdfExport && this.parent.pdfExportModule.helper.exportProps &&
            this.parent.pdfExportModule.helper.exportProps.fitToWidthSettings &&
            this.parent.pdfExportModule.helper.exportProps.fitToWidthSettings.isFitToWidth && this.parent.pdfExportModule.isPdfExport) {
            this.parent.connectorLineModule.expandedRecords = this.parent.virtualScrollModule && this.parent.enableVirtualization ?
                this.parent.pdfExportModule.helper.beforeSinglePageExport['cloneFlatData'] : this.parent.getExpandedRecords(this.parent.pdfExportModule.helper.beforeSinglePageExport['cloneFlatData']);
        }
        else {
            this.parent.connectorLineModule.expandedRecords = this.parent.virtualScrollModule && this.parent.enableVirtualization ?
                this.parent.updatedRecords : this.parent.expandedRecords;
        }
        // FIX #4: Populate expandedRecordsSet for O(1) lookup instead of O(n) indexOf()
        this.parent.connectorLineModule.expandedRecordsSet.clear();
        for (const record of this.parent.connectorLineModule.expandedRecords) {
            this.parent.connectorLineModule.expandedRecordsSet.add(record);
        }
        const flatData: IGanttData[] = this.parent.flatData;
        const flatDataCollection: Map<string, IGanttData> = isPdfExport ? null : new Map();
        if (!isPdfExport && !isNullOrUndefined(flatData))
        {
            for (const record of flatData) {
                flatDataCollection.set(record.ganttProperties.rowUniqueID.toString(), record);
            }
        }
        const chartRows: NodeListOf<Element> = this.parent.ganttChartModule.getChartRows();
        const rowHeight: number = this.getSettledRowHeight(chartRows);
        for (count = 0; count < recordLength; count++) {
            if (this.parent.editModule && this.parent.editModule.deletedTaskDetails.length > 0) {
                const parentRecord: IParent = ganttRecords[count as number].parentItem;
                if (parentRecord) {
                    const parentItem: IGanttData = !isNullOrUndefined(flatDataCollection) ?
                        flatDataCollection.get(parentRecord.taskId.toString()) : this.parent.getRecordByID(parentRecord.taskId.toString());
                    this.parent.setRecordValue('parentItem', this.parent.dataOperation.getCloneParent(parentItem), ganttRecords[count as number]);
                }
            }
            // ganttRecord = ganttRecords[count as number];
            // predecessorsCollection = ganttRecord.ganttProperties.predecessor;
            // if (predecessorsCollection) {
            //     this.addPredecessorsCollection(predecessorsCollection, flatDataCollection, rowHeight);
            // }
        }
        // To render the cross page connector line in virtualization
        const predecessorRecords: IGanttData[] = flatData;
        const predecessorRecordLength: number = isNullOrUndefined(predecessorRecords) ? 0 : predecessorRecords.length;
        for (count = 0; count < predecessorRecordLength; count++) {
            ganttRecord = predecessorRecords[count as number];
            predecessorsCollection = ganttRecord.ganttProperties.predecessor;
            if (predecessorsCollection && predecessorsCollection.length > 0) {
                this.addPredecessorsCollection(predecessorsCollection, flatDataCollection, rowHeight);
            }
        }
    }
    /**
     *
     * @param {object[]} predecessorsCollection .
     * @param {Map<string, IGanttData>} flatDataCollection .
     * @param {number} rowHeight .
     * @returns {void} .
     */
    private addPredecessorsCollection(predecessorsCollection: object[],
                                      flatDataCollection: Map<string, IGanttData> = null, rowHeight: number = 0): void {
        let predecessorsLength: number;
        let predecessorCount: number;
        let predecessor: IPredecessor;
        let parentGanttRecord: IGanttData;
        let childGanttRecord: IGanttData;
        if (predecessorsCollection) {
            predecessorsLength = predecessorsCollection.length;
            for (predecessorCount = 0; predecessorCount < predecessorsLength; predecessorCount++) {
                predecessor = predecessorsCollection[predecessorCount as number];
                const from: string = 'from'; const to: string = 'to';
                if (predecessor[from as string] === predecessor[to as string]) {
                    break;
                }
                if (this.parent.viewType === 'ProjectView' && !isNullOrUndefined(flatDataCollection))
                {
                    parentGanttRecord = flatDataCollection.get(predecessor[from as string]);
                    childGanttRecord = flatDataCollection.get(predecessor[to as string]);
                }
                else
                {
                    parentGanttRecord = this.parent.connectorLineModule.getRecordByID(predecessor[from as string]);
                    childGanttRecord = this.parent.connectorLineModule.getRecordByID(predecessor[to as string]);
                }
                let isValid: boolean = true;
                if (((parentGanttRecord && parentGanttRecord.hasChildRecords && !parentGanttRecord.expanded) ||
                (childGanttRecord && childGanttRecord.hasChildRecords && !childGanttRecord.expanded)) &&
                   !this.parent.allowTaskbarOverlap && this.parent.viewType === 'ProjectView') {
                    isValid = false;
                }
                // FIX #4: Use Set.has() (O(1)) instead of indexOf() (O(n)) for expanded records lookup
                if (isValid && this.parent.connectorLineModule.expandedRecordsSet &&
                     this.parent.connectorLineModule.expandedRecordsSet.has(parentGanttRecord) &&
                    this.parent.connectorLineModule.expandedRecordsSet.has(childGanttRecord)) {
                    this.updateConnectorLineObject(parentGanttRecord, childGanttRecord, predecessor, rowHeight);
                }
            }
        }
    }
    /**
     *
     * @param {IGanttData} ganttRecord .
     * @returns {void} .
     */
    protected updateChildItems(ganttRecord: IGanttData): void {
        // Guard: Skip unscheduled parent tasks (consistent with load-time validation)
        if (isNullOrUndefined(ganttRecord.ganttProperties.startDate) &&
            isNullOrUndefined(ganttRecord.ganttProperties.endDate)) {
            return;
        }

        const calendarContext: CalendarContext = ganttRecord.ganttProperties.calendarContext;
        if (ganttRecord.childRecords.length > 0 && this.validatedChildItems && this.validatedChildItems.length > 0) {
            let isPresent: boolean = true;
            isPresent = !ganttRecord.childRecords.some((record: IGanttData) => {
                return this.validatedChildItems['includes'](record as Object);
            });
            if (!isPresent) {
                return;
            }
        }
        const previousData: IGanttData = this.parent.previousRecords[ganttRecord.uniqueID];
        let previousStartDate: Date;
        if (isNullOrUndefined(previousData) ||
            (isNullOrUndefined(previousData) && !isNullOrUndefined(previousData.ganttProperties))) {
            previousStartDate = new Date(ganttRecord.ganttProperties.startDate.getTime());
        } else {
            if (!isNullOrUndefined(previousData.ganttProperties.startDate)) {
                previousStartDate = new Date(previousData.ganttProperties.startDate.getTime());
            }
        }
        const currentStartDate: Date = ganttRecord.ganttProperties.startDate;
        const childRecords: IGanttData[] = [];
        let validStartDate: Date;
        let validEndDate: Date;
        let calcEndDate: Date;
        let isRightMove: boolean;
        let durationDiff: number;
        this.getUpdatableChildRecords(ganttRecord, childRecords);
        if (childRecords.length === 0) {
            return;
        }
        if (!isNullOrUndefined(previousStartDate) && !isNullOrUndefined(currentStartDate) &&
        previousStartDate.getTime() > currentStartDate.getTime()) {
            validStartDate = this.parent.dateValidationModule.checkStartDate(currentStartDate);
            validEndDate = this.parent.dateValidationModule.checkEndDate(previousStartDate, ganttRecord.ganttProperties);
            isRightMove = false;
        } else {
            validStartDate = this.parent.dateValidationModule.checkStartDate(previousStartDate);
            validEndDate = this.parent.dateValidationModule.checkEndDate(currentStartDate, ganttRecord.ganttProperties);
            isRightMove = true;
        }
        //Get Duration
        if (!isNullOrUndefined(validStartDate) && !isNullOrUndefined(validEndDate) && validStartDate.getTime() >= validEndDate.getTime()) {
            durationDiff = 0;
        } else {
            durationDiff = this.parent.dateValidationModule.getDuration(
                validStartDate, validEndDate, ganttRecord.ganttProperties.durationUnit, true, false, undefined, calendarContext
            );
        }
        for (let i: number = 0; i < childRecords.length; i++) {
            if (childRecords[i as number].ganttProperties.isAutoSchedule) {
                if (durationDiff > 0) {
                    const startDate: Date = isScheduledTask(childRecords[i as number].ganttProperties) ?
                        childRecords[i as number].ganttProperties.startDate : childRecords[i as number].ganttProperties.startDate ?
                            childRecords[i as number].ganttProperties.startDate : childRecords[i as number].ganttProperties.endDate ?
                                childRecords[i as number].ganttProperties.endDate : new Date(previousStartDate.toString());
                    if (isRightMove) {
                        calcEndDate = this.parent.dateValidationModule.getEndDate(
                            this.parent.dateValidationModule.checkStartDate(
                                startDate,
                                childRecords[i as number].ganttProperties,
                                childRecords[i as number].ganttProperties.isMilestone),
                            durationDiff,
                            childRecords[i as number].ganttProperties.durationUnit,
                            childRecords[i as number].ganttProperties,
                            false
                        );
                    } else {
                        calcEndDate = this.parent.dateValidationModule.getStartDate(
                            this.parent.dateValidationModule.checkEndDate(startDate, childRecords[i as number].ganttProperties),
                            durationDiff,
                            childRecords[i as number].ganttProperties.durationUnit,
                            childRecords[i as number].ganttProperties);
                    }
                    this.calculateDateByRoundOffDuration(childRecords[i as number], calcEndDate);
                    if (this.parent.isOnEdit && this.validatedChildItems.indexOf(childRecords[i as number]) === -1) {
                        this.validatedChildItems.push(childRecords[i as number]);
                    }
                } else if (isNullOrUndefined(previousData)) {
                    calcEndDate = previousStartDate;
                    if (!isNullOrUndefined(childRecords[i as number].ganttProperties.startDate)
                        && childRecords[i as number].ganttProperties.startDate.getTime() <= calcEndDate.getTime()) {
                        this.calculateDateByRoundOffDuration(childRecords[i as number], calcEndDate);
                    }
                    if (this.parent.isOnEdit && this.validatedChildItems.indexOf(childRecords[i as number]) === -1) {
                        this.validatedChildItems.push(childRecords[i as number]);
                    }
                }
            }
        }
    }
    protected calculateOffset(record: IGanttData, isRecursive?: boolean): void {
        if (!this.parent.autoCalculateDateScheduling || (this.parent.isLoad && this.parent.treeGrid.loadChildOnDemand
            && this.parent.taskFields.hasChildMapping)) {
            return;
        }
        if (record && isScheduledTask(record.ganttProperties) !== null) {
            const prevPredecessor: IPredecessor[] = extend([], record.ganttProperties.predecessor, [], true) as IPredecessor[];
            const validPredecessor: IPredecessor[] = this.parent.predecessorModule.getValidPredecessor(record);
            if (validPredecessor.length > 0) {
                this.cumulativePredecessorChanges = prevPredecessor;
                for (let i: number = 0; i < validPredecessor.length; i++) {
                    const predecessor: IPredecessor = validPredecessor[parseInt(i.toString(), 10)];
                    const parentTask: IGanttData = this.parent.connectorLineModule.getRecordByID(predecessor.from);
                    if (this.parent.undoRedoModule && this.parent.undoRedoModule['isUndoRedoPerformed'] && this.parent.viewType === 'ProjectView') {
                        const isPresent: IPredecessor[] = parentTask.ganttProperties.predecessor.filter((pred: IPredecessor) => {
                            return pred.from === validPredecessor[i as number].from && pred.to === validPredecessor[i as number].to;
                        });
                        if (isPresent.length === 0) {
                            parentTask.ganttProperties.predecessor.push(validPredecessor[i as number]);
                        }
                    }
                    const offset: number = this.getOffsetForPredecessor(predecessor, parentTask, record);
                    const preIndex: number = getIndex(predecessor, 'from', prevPredecessor, 'to');
                    if (preIndex !== -1) {
                        prevPredecessor[preIndex as number].offset = offset;
                    }
                    // Update predecessor in predecessor task
                    const parentPredecessors: IPredecessor = extend([], parentTask.ganttProperties.predecessor, [], true);
                    const parentPreIndex: number = getIndex(predecessor, 'from', parentPredecessors, 'to');
                    if (parentPreIndex !== -1) {
                        parentPredecessors[parentPreIndex as number].offset = offset;
                    }
                    this.parent.setRecordValue('predecessor', parentPredecessors, parentTask.ganttProperties, true);
                }
            } else {
                const validPredecessor: IPredecessor[] = record.ganttProperties.predecessor;
                if (validPredecessor) {
                    if (validPredecessor.length > 0) {
                        validPredecessor.forEach((element: IPredecessor) => {
                            if (this.validatedOffsetIds.indexOf(element.to) === -1) {
                                if (this.parent.viewType === 'ResourceView') {
                                    this.validatedOffsetIds.push(element.to);
                                    this.calculateOffset(this.parent.getRecordByID((this.parent.taskIds.indexOf('T' + element.to)).toString()), true);
                                }
                                else {
                                    this.calculateOffset(this.parent.getRecordByID(element.to), true);
                                }
                            }
                        });
                    }
                }
            }
            if (!isRecursive) {
                if (validPredecessor.length === 0) {
                    this.cumulativePredecessorChanges = [];
                }
                if (prevPredecessor && prevPredecessor.length > 0 && this.cumulativePredecessorChanges &&
                    this.cumulativePredecessorChanges.length > 0) {
                    const matchingObjects: IPredecessor[] = prevPredecessor.map((objectToCompare: IPredecessor) => {
                        const matchedObject: IPredecessor = this.cumulativePredecessorChanges.find(
                            (obj: IPredecessor) => this.compareObjects(obj, objectToCompare));
                        return matchedObject ? { ...matchedObject } : null;
                    }).filter((matchedObject: IPredecessor) => matchedObject !== null);
                    this.parent.setRecordValue('predecessor', matchingObjects, record.ganttProperties, true);
                }
            } else {
                this.parent.setRecordValue('predecessor', prevPredecessor, record.ganttProperties, true);
            }
            const predecessorString: string = this.parent.predecessorModule.getPredecessorStringValue(record);
            this.parent.setRecordValue('taskData.' + this.parent.taskFields.dependency, predecessorString, record);
            this.parent.setRecordValue(this.parent.taskFields.dependency, predecessorString, record);
            this.parent.setRecordValue('predecessorsName', predecessorString, record.ganttProperties, true);
            if (this.validatedOffsetIds.indexOf(record.ganttProperties.taskId.toString()) === -1) {
                this.validatedOffsetIds.push(record.ganttProperties.taskId.toString());
            }
            if (record.hasChildRecords) {
                for (let i: number = 0; i < record.childRecords.length; i++) {
                    if (isAggregateRow(record.childRecords[i as number] as IGanttData)) {
                        // Aggregate rows do not have ganttProperties and should be skipped from scheduling calculations.
                        continue;
                    }
                    if (this.validatedOffsetIds.indexOf(record.childRecords[i as number].ganttProperties.taskId.toString()) === -1 &&
                    record.childRecords[i as number].ganttProperties.predecessor &&
                    record.childRecords[i as number].ganttProperties.predecessor.length > 0) {
                        this.calculateOffset(record.childRecords[i as number]);
                    }
                }
            }
            if (record.parentItem) {
                let currentParent: IParent = record.parentItem;
                while (currentParent) {
                    const parentItem: IGanttData = this.parent.getRecordByID(currentParent.taskId);
                    const parentIdStr: string = parentItem.ganttProperties.taskId.toString();
                    if (
                        this.validatedOffsetIds.indexOf(parentIdStr) === -1 &&
                        parentItem.ganttProperties.predecessor &&
                        parentItem.ganttProperties.predecessor.length > 0
                    ) {
                        this.calculateOffset(parentItem);
                        break;
                    }
                    currentParent = parentItem.parentItem;
                }
            }
        }
    }
}
