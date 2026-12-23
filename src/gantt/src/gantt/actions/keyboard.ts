import { Gantt } from '../base/gantt';
import { KeyboardEventArgs, isNullOrUndefined, getValue, removeClass, EventHandler, extend } from '@syncfusion/ej2-base';
import { IKeyPressedEventArgs, IGanttData } from '../base/interface';
import { ColumnModel } from '../models/column';
import { TextBox } from '@syncfusion/ej2-inputs';
import { ISelectedCell, IIndex } from '@syncfusion/ej2-grids';
import { isRemoteData, cloneTaskData, isAggregateRow } from '../base/utils';
import { ContextMenu } from '@syncfusion/ej2-navigations/src/context-menu';
interface EJ2Instance extends HTMLElement {
    // eslint-disable-next-line
    ej2_instances: Object[];
}
/**
 * Focus module is used to handle certain action on focus elements in keyboard navigations.
 */

export class FocusModule {
    private parent: Gantt;
    private activeElement: HTMLElement;
    private previousActiveElement: HTMLElement;
    private isFromKeyboardAction: boolean = false;
    private tabElement: object = {column: '', isTab: false };
    private copiedTaskData: Object[] = [];
    constructor(parent: Gantt) {
        this.parent = parent;
        this.activeElement = null;
        this.previousActiveElement = null;
    }

    public getActiveElement(isPreviousActiveElement?: boolean): HTMLElement {
        return isPreviousActiveElement ? this.previousActiveElement : this.activeElement;
    }

    public setActiveElement(element: HTMLElement): void {
        this.previousActiveElement = this.activeElement;
        this.activeElement = element;
    }

    /**
     * To perform key interaction in Gantt
     *
     * @param {KeyboardEventArgs} e .
     * @returns {void} .
     * @private
     */
    public onKeyPress(e: KeyboardEventArgs): void | boolean {
        const ganttObj: Gantt = this.parent;
        const ele: Element = e.target as Element;
        const expandedRecords: IGanttData[] = ganttObj.expandedRecords;
        if (isNullOrUndefined(this.parent.focusModule.getActiveElement()) && (e.action === 'expandAll' || e.action === 'collapseAll')) {
            const focussedElement: HTMLElement = this.parent.element.querySelector('.e-treegrid');
            focussedElement.focus();
        }
        if (!this.parent.isEdit && !isNullOrUndefined(ele) && ele.closest('.e-headercell') && (e.key === 'Enter') && this.parent.sortModule
        && this.parent.allowSorting) {
            e.action = 'enter';
            this.parent.treeGrid.grid.notify('key-pressed', e);
        }
        const targetElement: Element = this.parent.focusModule.getActiveElement();
        if (e.action === 'home' || e.action === 'end' || e.action === 'downArrow' || e.action === 'upArrow' || e.action === 'delete' ||
            e.action === 'rightArrow' || e.action === 'leftArrow' || e.action === 'focusTask' || e.action === 'focusSearch' ||
            e.action === 'expandAll' || e.action === 'collapseAll' || e.action === 'undo' || e.action === 'redo' || e.action === 'selectAll' ||
            e.action === 'copyTask' || e.action === 'pasteTask') {
            if (!isNullOrUndefined(ganttObj.editModule) && !isNullOrUndefined(ganttObj.editModule.cellEditModule) &&
                ganttObj.editModule.cellEditModule.isCellEdit === true) {
                return;
            }
        }
        if (ganttObj.isAdaptive) {
            if (e.action === 'addRowDialog' || e.action === 'editRowDialog' || e.action === 'delete'
                || e.action === 'addRow') {
                if (ganttObj.selectionModule && ganttObj.selectionSettings.type === 'Multiple') {
                    ganttObj.selectionModule.hidePopUp();
                    (<HTMLElement>document.getElementsByClassName('e-gridpopup')[0]).style.display = 'none';
                }
            }
        }
        switch (e.action) {
        case 'home':
            if (!ganttObj.selectionModule) {
                return;
            }
            if (ganttObj.selectionSettings.mode === 'Cell') {
                ganttObj.selectionModule.selectCell({ rowIndex: 0, cellIndex: 0 });
            }
            else {
                ganttObj.clearSelection();
                ganttObj.selectionModule.selectRow(0);
            }
            break;
        case 'end':
            if (ganttObj.selectionModule && ganttObj.selectionSettings.mode !== 'Cell') {
                const currentSelectingRecord: IGanttData = expandedRecords[expandedRecords.length - 1];
                if (ganttObj.selectedRowIndex === ganttObj.flatData.indexOf(currentSelectingRecord)) {
                    return;
                }
                if (ganttObj.selectionModule && ganttObj.selectionModule.getCellSelectedRecords().length === 0) {
                    ganttObj.selectionModule.selectRow(ganttObj.flatData.indexOf(currentSelectingRecord), false, true);
                }
            }
            break;
        case 'downArrow':
        case 'upArrow':
        {
            const searchElement: HTMLInputElement = ganttObj.element.querySelector('#' + ganttObj.element.id + '_searchbar');
            if (searchElement && searchElement.parentElement.classList.contains('e-input-focus')) {
                ganttObj.selectionModule.clearSelection();
            }
            if (!ganttObj.element.classList.contains('e-scroll-disabled')) {
                this.upDownKeyNavigate(e);
                if (!isNullOrUndefined(targetElement) && !isNullOrUndefined(targetElement.closest('.e-chart-row'))) {
                    ganttObj.ganttChartModule.manageFocus(this.getActiveElement(), 'remove', true, e.action);
                }
                if (ganttObj.selectionSettings && ganttObj.selectionSettings.mode === 'Both' && e.target instanceof HTMLElement && e.target.classList.contains('e-cellselectionbackground')) {
                    e.target.classList.remove('e-cellselectionbackground');
                }
            }
            break;
        }
        case 'expandAll':
            ganttObj.ganttChartModule.expandCollapseAll('expand');
            break;
        case 'collapseAll':
            ganttObj.ganttChartModule.expandCollapseAll('collapse');
            break;
        case 'expandRow':
        case 'collapseRow':
            this.expandCollapseKey(e);
            break;
        case 'saveRequest':
            if (!isNullOrUndefined(ganttObj.editModule) && !isNullOrUndefined(ganttObj.editModule.cellEditModule) &&
                ganttObj.editModule.cellEditModule.isCellEdit) {
                const col: ColumnModel = ganttObj.editModule.cellEditModule.editedColumn;
                if (col.field === ganttObj.columnMapping.duration && !isNullOrUndefined(col.edit) &&
                        !isNullOrUndefined(col.edit.read)) {
                    const textBox: TextBox = <TextBox>(<EJ2Instance>e.target).ej2_instances[0];
                    const textValue: string = (e.target as HTMLInputElement).value;
                    // const ganttProp: ITaskData = ganttObj.currentViewData[ganttObj.selectedRowIndex].ganttProperties;
                    let tempValue: string | Date | number;
                    if (col.field === ganttObj.columnMapping.duration) {
                        // tempValue = !isNullOrUndefined(col.edit) && !isNullOrUndefined(col.edit.read) ? (col.edit.read as Function)() :
                        //     // eslint-disable-next-line
                        //     !isNullOrUndefined(col.valueAccessor) ? (col.valueAccessor as Function)(ganttObj.columnMapping.duration, ganttObj.editedRecords, col) :
                        //         ganttObj.dataOperation.getDurationString(ganttProp.duration, ganttProp.durationUnit);
                        if (!isNullOrUndefined(col.edit) && !isNullOrUndefined(col.edit.read)) {
                            tempValue = (col.edit.read as Function)();
                        }
                        if (textValue !== tempValue.toString()) {
                            textBox.value = textValue;
                            textBox.dataBind();
                        }
                    }
                }
                if (ganttObj.editModule.dialogModule.dialogObj && getValue('dialogOpen', ganttObj.editModule.dialogModule.dialogObj)) {
                    return;
                }
                ganttObj.treeGrid.grid.saveCell();
                const focussedElement: HTMLElement = <HTMLElement>ganttObj.element.querySelector('.e-treegrid');
                focussedElement.focus();
            }
            // if (!isNullOrUndefined(this.parent.onTaskbarClick) && !isNullOrUndefined(targetElement)
            //     && !isNullOrUndefined(targetElement.closest('.e-chart-row'))) {
            //     const target: EventTarget = e.target;
            //     const taskbarElement: Element = targetElement.querySelector('.e-gantt-parent-taskbar,' +
            //             '.e-gantt-child-taskbar,.e-gantt-milestone');
            //     if (taskbarElement) {
            //         this.parent.ganttChartModule.onTaskbarClick(e, target, taskbarElement);
            //     }
            // }
            if (!isNullOrUndefined(targetElement)
                && !isNullOrUndefined(targetElement.closest('.e-chart-row'))) {
                const target: EventTarget = e.target;
                const taskbarElement: Element = targetElement.querySelector('.e-gantt-parent-taskbar,' +
                        '.e-gantt-child-taskbar,.e-gantt-milestone');
                if (taskbarElement) {
                    this.parent.ganttChartModule.onTaskbarClick(e, target, taskbarElement);
                }
            }
            break;
        case 'escape':
            // Check if taskbar draw operation is in progress
            if (!isNullOrUndefined(ganttObj.editModule) && !isNullOrUndefined(ganttObj.editModule.taskbarEditDrawModule) &&
                ganttObj.editModule.taskbarEditDrawModule['getIsDrawing'] && ganttObj.editModule.taskbarEditDrawModule['getIsDrawing']()) {
                // Let the taskbar draw module handle the ESC key
                // The module has its own keydown handler
                return;
            }
            if (!isNullOrUndefined(ganttObj.editModule) && !isNullOrUndefined(ganttObj.editModule.cellEditModule)) {
                ganttObj.editModule.cellEditModule.isCellEdit = false;
                if (!isNullOrUndefined(ganttObj.toolbarModule)) {
                    ganttObj.toolbarModule.refreshToolbarItems();
                }
            }
            break;
        case 'addRow':
        {
            if (ganttObj.editModule && ganttObj.editModule.cellEditModule && ganttObj.editModule.cellEditModule.isCellEdit) {
                e.stopPropagation();
            }
            else if (isNullOrUndefined(document.getElementById(this.parent.element.id + '_dialog'))) {
                e.preventDefault();
                ganttObj.addRecord(undefined, this.parent.editSettings.newRowPosition, this.parent.selectedRowIndex);
                const focussedElement: HTMLElement = <HTMLElement>ganttObj.element;
                focussedElement.focus();
            }
            break;
        }
        case 'addRowDialog':
            e.preventDefault();
            if (ganttObj.editModule && ganttObj.editModule.dialogModule && ganttObj.editSettings.allowAdding) {
                if (ganttObj.editModule.dialogModule.dialogObj && getValue('dialogOpen', ganttObj.editModule.dialogModule.dialogObj)) {
                    return;
                }
                ganttObj.editModule.dialogModule.openAddDialog();
            }
            break;
        case 'editRowDialog':
        {
            e.preventDefault();
            const focussedTreeElement: HTMLElement = <HTMLElement>ganttObj.element.querySelector('.e-treegrid');
            focussedTreeElement.focus();
            if (ganttObj.editModule && ganttObj.editModule.dialogModule && ganttObj.editSettings.allowEditing) {
                if (ganttObj.editModule.dialogModule.dialogObj && getValue('dialogOpen', ganttObj.editModule.dialogModule.dialogObj)) {
                    return;
                }
                ganttObj.editModule.dialogModule.openToolbarEditDialog();
            }
            break;
        }
        case 'delete':
            if (ganttObj.selectionModule && ganttObj.editModule && ganttObj.editModule.dialogModule &&
                (!ganttObj.editModule.dialogModule.dialogObj || (ganttObj.editModule.dialogModule.dialogObj &&
                    !ganttObj.editModule.dialogModule.dialogObj.visible)) && (!ganttObj.editSettings.allowTaskbarEditing
                    || (ganttObj.editSettings.allowTaskbarEditing && !ganttObj.editModule.taskbarEditModule.touchEdit))) {
                if ((ganttObj.selectionSettings.mode !== 'Cell' && ganttObj.selectionModule.selectedRowIndexes.length)
                        || (ganttObj.selectionSettings.mode === 'Cell' && ganttObj.selectionModule.getSelectedRowCellIndexes().length)) {
                    if (!isNullOrUndefined(e.target)) {
                        if (e.target['tagName'] !== 'INPUT' ){
                            ganttObj.editModule.startDeleteAction();
                        }
                    } else {
                        ganttObj.editModule.startDeleteAction();
                    }
                }
            }
            break;
        case 'focusTask':
        {
            e.preventDefault();
            let selectedId: string;
            if (ganttObj.selectionModule) {
                const currentViewData: IGanttData[] = ganttObj.currentViewData;
                if (ganttObj.selectionSettings.mode !== 'Cell' &&
                    !isNullOrUndefined(currentViewData[ganttObj.selectedRowIndex]) &&
                    !isAggregateRow(currentViewData[ganttObj.selectedRowIndex])) {
                    selectedId = ganttObj.currentViewData[ganttObj.selectedRowIndex].ganttProperties.rowUniqueID;
                } else if (ganttObj.selectionSettings.mode === 'Cell' &&
                        ganttObj.selectionModule.getSelectedRowCellIndexes().length > 0) {
                    const selectCellIndex: ISelectedCell[] = ganttObj.selectionModule.getSelectedRowCellIndexes();
                    const cellRecord: IGanttData = currentViewData[selectCellIndex[selectCellIndex.length - 1].rowIndex];
                    selectedId = !isAggregateRow(cellRecord) ? cellRecord.ganttProperties.rowUniqueID : undefined;
                }
            }
            if (selectedId) {
                ganttObj.scrollToTask(selectedId.toString());
            }
            break;
        }
        case 'focusSearch':
        {
            if (<HTMLInputElement>ganttObj.element.querySelector('#' + ganttObj.element.id + '_searchbar')) {
                const searchElement: HTMLInputElement =
                        <HTMLInputElement>ganttObj.element.querySelector('#' + ganttObj.element.id + '_searchbar');
                searchElement.setAttribute('tabIndex', '-1');
                searchElement.focus();
            }
            break;
        }
        case 'tab':
        case 'shiftTab':
        {
            let target: Element = e.target as Element;
            if (this.parent.element.querySelectorAll('.e-focused').length > 0) {
                target = this.parent.element.querySelectorAll('.e-focused')[0];
            }
            if (isRemoteData(this.parent.dataSource) && this.parent.element.querySelectorAll('.e-editedcell').length > 0) {
                const editedCell: Element = this.parent.element.querySelectorAll('.e-editedcell')[0];
                const column: Element | string = this.parent.ganttChartModule['getNextElement'](editedCell, e.action === 'tab' ? true : false, false);
                if (column !== 'noNextRow') {
                    const columnName: string = this.parent.ganttColumns[parseInt((column as Element).getAttribute('aria-colindex'), 10) - 1].field;
                    this.tabElement = {column: columnName, isTab: true };
                }
            }
            const nextElement: Element | string  = this.parent.ganttChartModule['getNextElement'](target, e.action === 'tab' ? true : false, false);
            if (!ganttObj.element.classList.contains('e-scroll-disabled')) {
                if ((target.classList.contains('e-headercell') && !nextElement) || (target.classList.contains('e-rowcell') && !nextElement)) {
                    this.parent.treeGrid.grid.notify('key-pressed', e);
                    return;
                }
                else if (target.classList.contains('e-headercell')){
                    this.parent.treeGrid.grid.notify('key-pressed', e);
                    return;
                }
                ganttObj.ganttChartModule.onTabAction(e);
            }
            break;
        }
        case 'contextMenu':
        {
            const contextMenu: ContextMenu = <ContextMenu>(<EJ2Instance>document.getElementById(this.parent.element.id +
                    '_contextmenu')).ej2_instances[0];
            const containerPosition: { top: number, left: number, width?: number, height?: number } =
                    this.parent.getOffsetRect(e.target as HTMLElement);
            const top: number = containerPosition.top + (containerPosition.height / 2);
            const left: number = containerPosition.left + (containerPosition.width / 2);
            this.setActiveElement(e.target as HTMLElement);
            contextMenu.open(top, left);
            e.preventDefault();
            break;
        }
        case 'undo':
        {
            if (this.parent.undoRedoModule && this.parent.undoRedoModule['getUndoCollection'].length > 0) {
                this.parent.undo();
            }
            break;
        }
        case 'redo':
        {
            if (this.parent.undoRedoModule && this.parent.undoRedoModule['getRedoCollection'].length > 0) {
                this.parent.redo();
            }
            break;
        }
        case 'copyTask':
        {
            this.copyTasks(e);
            break;
        }
        case 'pasteTask':
        {
            this.pasteTasks(e);
            break;
        }
        case 'selectAll':
        {
            e.preventDefault();
            const ganttRow: HTMLElement[] = [].slice.call(this.parent.ganttChartModule.chartBodyContent.querySelector('tbody').children);
            if (ganttRow.length > 0) {
                let firstRowElement: HTMLElement = ganttRow[0];
                let lastRowElement: HTMLElement = ganttRow[ganttRow.length - 1];
                if (firstRowElement.classList.contains('e-gantt-aggregate-row')) {
                    firstRowElement = <HTMLElement>ganttRow.find(
                        (row: HTMLElement) => !row.classList.contains('e-gantt-aggregate-row'));
                }
                if (lastRowElement.classList.contains('e-gantt-aggregate-row')) {
                    lastRowElement = <HTMLElement>[].slice.call(ganttRow).reverse().find(
                        (row: HTMLElement) => !row.classList.contains('e-gantt-aggregate-row'));
                }
                let firstRowIndex: number = parseInt(firstRowElement.getAttribute('aria-rowindex'), 10) - 1;
                let lastRowIndex: number = parseInt(lastRowElement.getAttribute('aria-rowindex'), 10) - 1;
                if (!isNullOrUndefined(firstRowIndex)) {
                    firstRowIndex = Number(firstRowIndex);
                }
                if (!isNullOrUndefined(lastRowIndex)) {
                    lastRowIndex = Number(lastRowIndex);
                }
                if (!isNullOrUndefined(firstRowIndex) && !isNullOrUndefined(lastRowIndex)) {
                    this.parent.selectionModule.selectRowsByRange(firstRowIndex, lastRowIndex);
                }
            }
            break;
        }
        default:
        {
            const eventArgs: IKeyPressedEventArgs = {
                requestType: 'keyPressed',
                action: e.action,
                keyEvent: e
            };
            ganttObj.trigger('actionComplete', eventArgs);
            break;
        }
        }
    }
    private upDownKeyNavigate(e: KeyboardEventArgs): void {
        e.preventDefault();
        const ganttObj: Gantt = this.parent;
        let expandedRecords: IGanttData[];
        const target : Element = e.target as Element;
        if (ganttObj.selectionModule) {
            if (ganttObj.selectedRowIndex !== -1 && (!target || ((!target.classList.contains('e-rowcell') &&
                !target.classList.contains('e-headercell')) || (this.parent.contextMenuModule && this.parent.contextMenuModule.isOpen))) && !(this.parent.filterModule && this.parent.filterModule.filterMenuElement != null)) {
                if ((e.action === 'downArrow' || e.action === 'upArrow') && this.parent.selectionModule && this.parent.allowSelection && this.parent.virtualScrollModule && this.parent.enableVirtualization) {
                    expandedRecords = ganttObj.getExpandedRecords(ganttObj.flatData);
                }
                else {
                    expandedRecords = ganttObj.expandedRecords;
                }
                let selectedItem: IGanttData;
                if ((e.action === 'downArrow' || e.action === 'upArrow') && this.parent.selectionModule && this.parent.allowSelection && this.parent.virtualScrollModule && this.parent.enableVirtualization) {
                    selectedItem = ganttObj.flatData[ganttObj.selectedRowIndex];
                }
                else {
                    selectedItem = ganttObj.currentViewData[ganttObj.selectedRowIndex];
                }
                const focussedElement: HTMLElement = <HTMLElement>ganttObj.element.querySelector('.e-focused');
                if (focussedElement) {
                    removeClass([focussedElement], 'e-focused');
                }
                const selectingRowIndex: number = expandedRecords.indexOf(selectedItem);
                const increment: number = e.action === 'downArrow' ? 1 : -1;
                let step: number = increment;
                let currentSelectingRecord: IGanttData = expandedRecords[selectingRowIndex + step];
                // Skip aggregate rows, but never step past the collection bounds.
                while (isAggregateRow(currentSelectingRecord) &&
                    selectingRowIndex + step + increment >= 0 &&
                    selectingRowIndex + step + increment < expandedRecords.length) {
                    step += increment;
                    currentSelectingRecord = expandedRecords[selectingRowIndex + step];
                }
                const activeElement: Element = this.parent['args'];
                if (document.activeElement !== activeElement) {
                    if ((e.action === 'downArrow' || e.action === 'upArrow') && this.parent.selectionModule && this.parent.allowSelection && this.parent.virtualScrollModule && this.parent.enableVirtualization) {
                        ganttObj.selectionModule.selectRow(ganttObj.flatData.indexOf(currentSelectingRecord), false, true);
                    }
                    else {
                        ganttObj.selectionModule.selectRow(ganttObj.currentViewData.indexOf(currentSelectingRecord), false, true);
                    }
                }
            }  else {
                this.parent.treeGrid.grid.notify('key-pressed', e);
            }
            this.parent.ganttChartModule.focusedRowIndex = this.parent.selectedRowIndex;
        } else {
            this.parent.treeGrid.grid.notify('key-pressed', e);
        }
    }
    private expandCollapseKey(e: KeyboardEventArgs): void {
        const ganttObj: Gantt = this.parent;
        if (ganttObj.selectionModule && ganttObj.selectedRowIndex !== -1) {
            let selectedRowIndex: number;
            if (ganttObj.selectionSettings.mode !== 'Cell') {
                selectedRowIndex = ganttObj.selectedRowIndex;
            } else if (ganttObj.selectionSettings.mode === 'Cell' && ganttObj.selectionModule.getSelectedRowCellIndexes().length > 0) {
                const selectCellIndex: ISelectedCell[] = ganttObj.selectionModule.getSelectedRowCellIndexes();
                selectedRowIndex = selectCellIndex[selectCellIndex.length - 1].rowIndex;
            }
            if (this.parent.virtualScrollModule && this.parent.enableVirtualization) {
                selectedRowIndex = this.parent.currentViewData.findIndex((obj: IGanttData) => obj.ganttProperties.rowUniqueID ===
                    selectedRowIndex.toString()) + 1;
            }
            if (e.action === 'expandRow') {
                this.isFromKeyboardAction = true;
                ganttObj.expandByIndex(selectedRowIndex);
                this.isFromKeyboardAction = false;
            } else {
                this.isFromKeyboardAction = true;
                ganttObj.collapseByIndex(selectedRowIndex);
                this.isFromKeyboardAction = false;
            }
        }
    }

    /**
     * Copy selected tasks to clipboard.
     * Guard conditions: allowTaskCopyPaste, selection exists, row mode, not in cell edit.
     *
     * @param {KeyboardEventArgs} e - The keyboard event.
     * @returns {void}
     * @private
     */
    private copyTasks(e: KeyboardEventArgs): void {
        const ganttObj: Gantt = this.parent;
        const ele: Element = e.target as Element;

        // Guard 1: allowTaskCopyPaste must be true
        if (!ganttObj.allowTaskCopyPaste) {
            return;
        }

        // Guard 2: Selection module must exist and allowSelection must be true
        if (!ganttObj.selectionModule || !ganttObj.allowSelection) {
            return;
        }

        // Guard 3: Selection mode must be 'Row' or 'Both', not 'Cell'
        if (ganttObj.selectionSettings.mode === 'Cell') {
            return;
        }

        // Guard 4: Ensure target is not an input/textarea/contenteditable (handled implicitly by not calling preventDefault)
        // Guard 5: Not in cell edit (already checked in the early-return list at L59-66)

        // Get selected row indexes
        const indexes: number[] = this.parent.selectionModule.getSelectedRowIndexes();
        if (indexes.length === 0) {
            return;
        }

        // Sort indexes ascending so pasted order equals on-screen order
        indexes.sort((a: number, b: number): number => a - b);

        // Guard 6: In ResourceView, prevent copying resource parent rows (level 0)
        if (ganttObj.viewType === 'ResourceView') {
            for (const index of indexes) {
                const record: IGanttData = ganttObj.updatedRecords[parseInt(index.toString(), 10) as number];
                if (!isNullOrUndefined(record) && record.level === 0) {
                    // Resource parent row selected - prevent copy
                    return;
                }
            }
        }

        // Clone each selected record
        this.copiedTaskData = [];
        for (const index of indexes) {
            const record: IGanttData = ganttObj.updatedRecords[parseInt(index.toString(), 10) as number];
            if (!isNullOrUndefined(record)) {
                this.copiedTaskData.push(cloneTaskData(record, ganttObj));
            }
        }

        // Do NOT call preventDefault, do NOT clear selection, do NOT refresh, do NOT trigger events
    }

    /**
     * Paste copied tasks below the selected row.
     * Guard conditions: allowTaskCopyPaste, selection exists, clipboard not empty, allowAdding.
     *
     * @param {KeyboardEventArgs} e - The keyboard event.
     * @returns {void}
     * @private
     */
    private pasteTasks(e: KeyboardEventArgs): void {
        const ganttObj: Gantt = this.parent;

        // Guard 1: allowTaskCopyPaste must be true
        if (!ganttObj.allowTaskCopyPaste) {
            return;
        }

        // Guard 2: Selection module must exist and allowSelection must be true
        if (!ganttObj.selectionModule || !ganttObj.allowSelection) {
            return;
        }

        // Guard 3: Selection mode must be 'Row' or 'Both', not 'Cell'
        if (ganttObj.selectionSettings.mode === 'Cell') {
            return;
        }

        // Guard 4: Not in cell edit (already checked in the early-return list at L59-66)

        // Guard 5: editSettings.allowAdding must be true and editModule must exist
        if (!ganttObj.editSettings.allowAdding || !ganttObj.editModule) {
            return;
        }

        // Guard 6: Clipboard must not be empty
        if (this.copiedTaskData.length === 0) {
            return;
        }

        // Get selected row indexes
        const selected: number[] = this.parent.selectionModule.getSelectedRowIndexes();
        if (selected.length === 0) {
            return;
        }

        // Anchor index = largest selected index (last selected row on screen)
        const anchorIndex: number = Math.max(...selected);

        // Store the current record count to track newly pasted rows
        const recordCountBeforePaste: number = ganttObj.updatedRecords.length;

        // Make fresh deep copies of stored clones so the stored array can be pasted repeatedly
        const clonesForPaste: any[] = extend([], [], this.copiedTaskData, true) as any[];

        // FIX for ID reversal (GitHub Issue): Pre-assign IDs in original copy order
        // before reversing for visual positioning. This ensures IDs follow the copy sequence,
        // not the insertion order. See: fix-paste-task-id-reversal design.md
        //
        // ENHANCEMENT: Depth-first ID assignment for hierarchies (hierarchy-aware-copy-paste)
        // All records in the tree (parent + descendants) receive unique new IDs.
        const firstNewId: number = ganttObj.editModule.getNewTaskId() as number;
        this.assignPasteIdsDepthFirst(clonesForPaste, firstNewId);
        this.updatePasteParentIds(clonesForPaste);

        // Assign target resource to pasted tasks in ResourceView
        if (ganttObj.viewType === 'ResourceView') {
            this.assignPasteResourcesFromTarget(clonesForPaste, anchorIndex);
        }

        // Resolve R1 (order reversal): Reverse the clones before passing to addRecord
        // Each item with the same rowIndex lands directly under the anchor, so later items
        // end up above earlier ones. Reversing corrects this.
        // NOTE: IDs are already assigned above, so addRecord will skip ID generation
        clonesForPaste.reverse();

        // Call addRecord once with position 'Below' to get a single refresh
        ganttObj.addRecord(clonesForPaste, 'Below', anchorIndex);

        // After paste, select all the newly pasted rows
        // Get the newly added record indexes
        const recordCountAfterPaste: number = ganttObj.updatedRecords.length;
        const newRowCount: number = recordCountAfterPaste - recordCountBeforePaste;

        if (newRowCount > 0) {
            // The newly pasted rows are at the end of updatedRecords
            // First, clear the current selection
            ganttObj.selectionModule.clearSelection();

            // Select all newly pasted rows starting from the first newly added row
            const firstNewRowIndex: number = recordCountBeforePaste;
            for (let i: number = 0; i < newRowCount; i++) {
                ganttObj.selectionModule.selectRow(firstNewRowIndex + i, i > 0);
            }
        }

        // Clipboard is NOT cleared after paste; repeated Ctrl+V pastes again.
    }

    /**
     * Depth-first ID assignment for a pasted hierarchy (parent + descendants).
     * Every record in the tree receives a fresh sequential ID so the pasted rows
     * never collide with source IDs, in copy order (pre-order traversal).
     *
     * @param {Object[]} records - Raw clone objects to assign IDs to.
     * @param {number} currentId - The next ID to assign.
     * @returns {number} The next unused ID (so sibling subtrees continue sequentially).
     * @private
     */
    private assignPasteIdsDepthFirst(records: Object[], currentId: number): number {
        const ganttObj: Gantt = this.parent;
        const idField: string = ganttObj.taskFields.id;
        const childField: string = ganttObj.taskFields.child as string;
        for (let i: number = 0; i < records.length; i++) {
            const record: Object = records[i as number];
            record[idField as string] = currentId;
            currentId++;
            const children: Object[] = record[childField as string] as Object[];
            if (children && children.length) {
                currentId = this.assignPasteIdsDepthFirst(children, currentId);
            }
        }
        return currentId;
    }

    /**
     * Re-point each pasted child's parentID field at its pasted parent's new ID.
     * parentID is only written when the mapping is configured; in pure child-field
     * (hierarchical) configs the field is absent and must not be written, or a
     * bogus "undefined" key lands on taskData.
     *
     * @param {Object[]} records - Raw clone objects whose children need re-linking.
     * @returns {void}
     * @private
     */
    private updatePasteParentIds(records: Object[]): void {
        const ganttObj: Gantt = this.parent;
        const idField: string = ganttObj.taskFields.id;
        const parentIDField: string = ganttObj.taskFields.parentID;
        const childField: string = ganttObj.taskFields.child as string;
        for (let i: number = 0; i < records.length; i++) {
            const record: Object = records[i as number];
            const children: Object[] = record[childField as string] as Object[];
            if (children && children.length) {
                for (let j: number = 0; j < children.length; j++) {
                    const child: Object = children[j as number];
                    if (parentIDField) {
                        child[parentIDField as string] = record[idField as string];
                    }
                    // Recursively update children's children
                    this.updatePasteParentIds(children);
                }
            }
        }
    }

    /**
     * Assigns the target resource to all pasted tasks in ResourceView.
     * Determines the resource from the anchor (target) row and applies it to pasted tasks.
     *
     * @param {Object[]} records - Raw clone objects to assign resources to.
     * @param {number} anchorIndex - The index of the target row where paste occurs.
     * @returns {void}
     * @private
     */
    private assignPasteResourcesFromTarget(records: Object[], anchorIndex: number): void {
        const ganttObj: Gantt = this.parent;

        // Get the target record from the anchor index
        // eslint-disable-next-line security/detect-object-injection
        const targetRecord: IGanttData = ganttObj.updatedRecords[anchorIndex];
        if (isNullOrUndefined(targetRecord)) {
            return;
        }

        // Determine the resource to assign based on target record type
        let targetResourceInfo: Object[] = null;

        if (ganttObj.viewType === 'ResourceView') {
            if (targetRecord.level === 0) {
                // Target is a resource parent row (level 0)
                // Assign this resource to all pasted tasks
                const resourceFieldId: string = ganttObj.resourceFields.id;
                const taskIdField: string = ganttObj.taskFields.id;
                targetResourceInfo = [{
                    [resourceFieldId as string]: targetRecord[taskIdField as string]
                } as any];
            } else if (!isNullOrUndefined(targetRecord.parentItem)) {
                // Target is a child task (level > 0)
                // Get the parent resource and assign it
                const parentResource: IGanttData = ganttObj.getParentTask(targetRecord.parentItem);
                if (!isNullOrUndefined(parentResource)) {
                    const resourceFieldId: string = ganttObj.resourceFields.id;
                    const taskIdField: string = ganttObj.taskFields.id;
                    targetResourceInfo = [{
                        [resourceFieldId as string]: parentResource[taskIdField as string]
                    } as any];
                }
            }
        }

        // If we have a target resource, apply it to all pasted tasks (depth-first)
        if (!isNullOrUndefined(targetResourceInfo)) {
            this.applyResourceToRecords(records, targetResourceInfo);
        }
    }

    /**
     * Recursively applies resource info to all records and their children (depth-first).
     * Used to assign the target resource to pasted task hierarchies.
     *
     * @param {Object[]} records - Records to assign resource to.
     * @param {Object[]} resourceInfo - The resource info to apply.
     * @returns {void}
     * @private
     */
    private applyResourceToRecords(records: Object[], resourceInfo: Object[]): void {
        const ganttObj: Gantt = this.parent;
        const resourceInfoField: string = ganttObj.taskFields.resourceInfo;
        const childField: string = ganttObj.taskFields.child as string;

        for (let i: number = 0; i < records.length; i++) {
            const record: Object = records[i as number];
            // Assign the resource to this record
            record[resourceInfoField as string] = resourceInfo;

            // Recursively assign to children
            const children: Object[] = record[childField as string] as Object[];
            if (children && children.length) {
                this.applyResourceToRecords(children, resourceInfo);
            }
        }
    }
}
