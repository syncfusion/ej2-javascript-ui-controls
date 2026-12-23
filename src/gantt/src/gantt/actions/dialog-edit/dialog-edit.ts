import { Gantt } from '../../base/gantt';
import { IGanttData } from '../../base/interface';
import { isAggregateRow } from '../../base/utils';
import { extend, isNullOrUndefined } from '@syncfusion/ej2-base';
import { CheckBox } from '@syncfusion/ej2-buttons';
import { DatePicker, DateTimePicker } from '@syncfusion/ej2-calendars';
import { DropDownList } from '@syncfusion/ej2-dropdowns';
import { MaskedTextBox, NumericTextBox, TextBox } from '@syncfusion/ej2-inputs';
import { DialogEditTabs } from './dialog-edit-tabs';

/**
 * The edit-dialog module: builds the add/edit dialog, its tabs and fields, and
 * validates and saves the result.
 *
 * One class split across fourteen files. The chain, bottom up, follows the
 * measured internal call graph so every call points downward:
 *
 *   DialogEditDom             element, tooltip and event-wiring helpers  (d0)
 *     DialogEditFieldModel    which columns and fields the dialog shows  (d0)
 *       DialogEditValidation  field-level validators                     (d0)
 *         DialogEditTaskFields  schedule, constraint, dependency,
 *                               resource field primitives                (d0)
 *           DialogEditGeneralTab    General and Advanced tab content     (d1)
 *             DialogEditResourceTab Resource tab content                 (d1)
 *               DialogEditDependencyTab  Dependency tab content          (d1)
 *                 DialogEditNotesSegments  Notes and Segments content    (d1)
 *                   DialogEditFormEvents   grid/form event handlers      (d1)
 *                     DialogEditForm       form object and tab assembly  (d2)
 *                       DialogEditSave     validate, save, close         (d3)
 *                         DialogEditInput  input models and rendering    (d4)
 *                           DialogEditTabs tab construction, dialog      (d5-9)
 *                             DialogEdit   public open/close entry points (d10-11)
 *
 * Every member of every layer is inherited here, so all existing call sites,
 * `instanceof` checks and the published surface are unchanged.
 */
export class DialogEdit extends DialogEditTabs {
    constructor(parent: Gantt) {
        super();
        this.parent = parent;
        this.localeObj = this.parent.localeObj;
        this.beforeOpenArgs = { cancel: false };
        this.types = this.getPredecessorType();
        this.rowData = {};
        this.editedRecord = {};
        this.inputs = {
            booleanedit: CheckBox,
            dropdownedit: DropDownList,
            datepickeredit: DatePicker,
            datetimepickeredit: DateTimePicker,
            maskededit: MaskedTextBox,
            numericedit: NumericTextBox,
            stringedit: TextBox,
            defaultedit: TextBox
        };
        this.processDialogFields();
        this.wireEvents();
    }

    /**
     * @param { number | string | object} taskId .
     * @returns {void} .
     * @private
     */
    public openEditDialog(taskId: number | string | object): void {
        const ganttObj: Gantt = this.parent;
        if (!isNullOrUndefined(taskId)) {
            if (!isNullOrUndefined(taskId['ganttProperties'])) {
                if (typeof taskId['ganttProperties']['taskId'] === 'string') {
                    this.numericOrString = 'stringedit';
                } else {
                    this.numericOrString = 'numericedit';
                }
            }
            if (isNullOrUndefined(taskId['ganttProperties']) && !isNullOrUndefined(taskId)) {
                if (isNaN(Number(taskId)) || this.parent.columnByField[this.parent.taskFields.id].editType === 'stringedit') {
                    this.numericOrString = 'stringedit';
                } else {
                    this.numericOrString = 'numericedit';
                }
            }
        }
        if (typeof taskId === 'object' && !isNullOrUndefined(taskId)) {
            this.rowIndex = this.parent.currentViewData.indexOf(taskId);
            if (this.rowIndex > -1) {
                this.rowData = taskId;
            }
        } else if (!isNullOrUndefined(taskId)) {
            this.rowIndex = ganttObj.ids.indexOf(taskId.toString());
            if (this.rowIndex > -1) {
                this.rowData = ganttObj.flatData[this.rowIndex];
            }
        } else if (ganttObj.selectedRowIndex > -1) {
            this.rowData = ganttObj.currentViewData[ganttObj.selectedRowIndex];
            this.rowIndex = ganttObj.selectedRowIndex;
        }
        if (isAggregateRow(this.rowData as IGanttData)) {
            return;
        }
        this.isEdit = true;
        if (this.parent.viewType === 'ResourceView' && this.rowData.level === 0) {
            return;
        }
        if (Object.keys(this.rowData).length !== 0) {
            this.editedRecord = extend({}, {}, this.rowData, true);
            this.isFromEditDialog = true;
            this.createDialog();
        }
    }

    /**
     * @returns {void} .
     * @private
     */
    public openAddDialog(): void {
        this.isEdit = false;
        this.editedRecord = this.composeAddRecord();
        this.isFromAddDialog = true;
        this.createDialog();
    }

    /**
     * @returns {void} .
     * @private
     */
    public openToolbarEditDialog(): void {
        const gObj: Gantt = this.parent;
        if (gObj.editModule && gObj.editSettings.allowEditing) {
            if (gObj.selectionModule && this.parent.ganttChartModule.focusedRowIndex > -1) {
                gObj.selectionModule.selectRow(this.parent.ganttChartModule.focusedRowIndex, false, false);
            }
            const selectedRowId: number | string = gObj.selectionModule ?
                (gObj.selectionSettings.mode === 'Row' || gObj.selectionSettings.mode === 'Both') &&
                    gObj.selectionModule.selectedRowIndexes.length === 1 ?
                    gObj.updatedRecords[gObj.selectionModule.selectedRowIndexes[0]].ganttProperties.rowUniqueID :
                    gObj.selectionSettings.mode === 'Cell' &&
                        gObj.selectionModule.getSelectedRowCellIndexes().length === 1 ?
                        gObj.updatedRecords[gObj.selectionModule.getSelectedRowCellIndexes()[0].rowIndex].ganttProperties.rowUniqueID :
                        null : null;
            if (isAggregateRow(gObj.updatedRecords[gObj.selectionModule ? gObj.selectionModule.selectedRowIndexes[0] : -1])) {
                return;
            }
            if (!isNullOrUndefined(selectedRowId)) {
                this.openEditDialog(selectedRowId);
            }
        } else {
            return;
        }
    }

    private dblClickHandler(e: PointerEvent): void {
        const ganttData: IGanttData = this.parent.ganttChartModule.getRecordByTarget(e);
        if (!isNullOrUndefined(ganttData) && this.parent.editModule && this.parent.editSettings.allowEditing) {
            this.openEditDialog(ganttData);
        } else {
            return;
        }
    }

    /**
     * @returns {void} .
     * @private
     */
    public destroy(): void {
        this.resetValues();
        if (this.parent.isDestroyed) {
            return;
        }
        this.parent.off('chartDblClick', this.dblClickHandler);
        this.parent.editModule.dialogModule = undefined;
    }

    private wireEvents(): void {
        this.parent.on('chartDblClick', this.dblClickHandler, this);
    }
}
