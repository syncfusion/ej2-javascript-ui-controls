import { DialogFieldType } from '../../base/enum';
import { AddDialogFieldSettingsModel, EditDialogFieldSettingsModel } from '../../models/models';
import { Column, ColumnModel, ColumnModel as GridColumnModel } from '@syncfusion/ej2-grids';
import { DialogEditDom } from './dialog-edit-dom';
/**
 * Which columns and fields each dialog tab shows, and their models. Depth 0.
 *
 * One layer of the `DialogEdit` class, not a collaborator. `DialogEdit`
 * extends the top of this chain, so every member below is part of
 * `DialogEdit` at runtime. See ./dialog-edit.ts for the full chain.
 */
export declare abstract class DialogEditFieldModel extends DialogEditDom {
    /**
     * Get default dialog fields when fields are not defined for add and edit dialogs
     *
     * @returns {AddDialogFieldSettings} .
     */
    protected getDefaultDialogFields(): AddDialogFieldSettingsModel[];
    protected getAdvancedColumnFields(): string[];
    /**
     * Method to get general column fields
     *
     * @returns {string[]} .
     */
    protected getGeneralColumnFields(): string[];
    /**
     * Method to get custom column fields
     *
     * @returns {void} .
     */
    protected getCustomColumnFields(): string[];
    protected getFilteredDialogFields(): AddDialogFieldSettingsModel[] | EditDialogFieldSettingsModel[] | null;
    /**
     * Method to get current edit dialog fields value
     *
     * @returns {AddDialogFieldSettings} .
     */
    protected getEditFields(): AddDialogFieldSettingsModel[];
    protected filterGeneralTabs(dialogSettings: AddDialogFieldSettingsModel[]): AddDialogFieldSettingsModel[];
    protected getGridColumnByField(fieldName: string, columns: GridColumnModel[]): GridColumnModel;
    protected updateColumns(existingColumns: Column[], newColumns: Column[]): Column[] | string[] | ColumnModel[];
    getDialogTabIndex(tabName: DialogFieldType): number;
    protected getNotesModel(fields: string[]): Object;
    protected getResourcesModel(fields: string[]): Object;
    protected updateNotesTab(): void;
}
