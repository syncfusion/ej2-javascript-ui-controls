import { DatePicker as EJ2DatePicker, DatePickerModel } from '@syncfusion/ej2-calendars';
import { Base } from './base-module';
import { InPlaceEditor } from '../base/inplace-editor';
import { NotifyParams, IComponent } from '../base/interface';

/**
 * The `DatePicker` module is used to configure the properties of Date type editor.
 */
export class DatePicker implements IComponent {
    private base: Base;
    public compObj: EJ2DatePicker = undefined;
    protected parent: InPlaceEditor;

    public constructor(parent?: InPlaceEditor) {
        this.parent = parent;
        this.parent.dateModule = this;
        this.base = new Base(this.parent, this);
    }

    public render(e: NotifyParams): void {
        this.compObj = new EJ2DatePicker(this.parent.model as DatePickerModel);
        this.compObj.appendTo(e.target as HTMLInputElement);
    }

    public focus(): void {
        this.compObj.element.focus();
    }

    /**
     * For internal use only - Get the module name.
     *
     * @returns {string} - returns the string
     */
    private getModuleName(): string {
        return 'date-picker';
    }

    public updateValue(e: NotifyParams): void {
        if (this.compObj && e.type === 'Date') {
            this.parent.setProperties({ value: this.compObj.value }, true);
            this.parent.extendModelValue(this.compObj.value);
        }
    }

    /**
     * Destroys the module.
     *
     * @function destroy
     * @returns {void}
     * @hidden
     */
    public destroy(): void {
        this.base.destroy();
    }
}
