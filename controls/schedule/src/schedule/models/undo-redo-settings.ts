import { Property, ChildProperty } from '@syncfusion/ej2-base';

/**
 * A class that holds the settings of the undo and redo support of the Scheduler.
 * The `UndoRedo` module needs to be injected to use these settings.
 */
export class UndoRedoSettings extends ChildProperty<UndoRedoSettings> {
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
    @Property(false)
    public enable: boolean;

    /**
     * Defines the maximum number of actions maintained in the undo and redo history. The oldest actions are removed when
     * the limit is exceeded. A value of `0` maintains an unlimited history.
     *
     * @default 100
     */
    @Property(100)
    public historyLimit: number;
}
