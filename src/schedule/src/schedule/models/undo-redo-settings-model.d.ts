import { Property, ChildProperty } from '@syncfusion/ej2-base';

/**
 * Interface for a class UndoRedoSettings
 */
export interface UndoRedoSettingsModel {

    /**
     * When set to `true`, enables the undo and redo of the event add, edit, delete, drag, resize and clipboard actions,
     * including the recurring events. When `allowKeyboardInteraction` is also enabled, the `Ctrl + Z` shortcut undoes
     * and the `Ctrl + Y` or `Ctrl + Shift + Z` shortcut redoes the last action.
     *
     * @remarks
     * The `UndoRedo` module is created when the Scheduler is rendered with this value set to `true`.
     *
     * @default false
     */
    enable?: boolean;

    /**
     * Defines the maximum number of actions maintained in the undo and redo history. The oldest actions are removed when
     * the limit is exceeded. A value of `0` maintains an unlimited history.
     *
     * @default 100
     */
    historyLimit?: number;

}