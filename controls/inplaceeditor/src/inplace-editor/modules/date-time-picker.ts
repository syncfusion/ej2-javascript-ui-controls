import { DateTimePicker as EJ2DateTimePicker, DateTimePickerModel } from '@syncfusion/ej2-calendars';
import { Base } from './base-module';
import { InPlaceEditor } from '../base/inplace-editor';
import { NotifyParams, IComponent } from '../base/interface';

/**
 * The `DateTimePicker` module is used to configure the properties of DateTime type editor.
 */
export class DateTimePicker implements IComponent {
    private base: Base;
    public compObj: EJ2DateTimePicker = undefined;
    protected parent: InPlaceEditor;

    public constructor(parent?: InPlaceEditor) {
        this.parent = parent;
        this.parent.dateTimeModule = this;
        this.base = new Base(this.parent, this);
    }

    public render(e: NotifyParams): void {
        this.compObj = new EJ2DateTimePicker(this.parent.model as DateTimePickerModel);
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
        return 'date-time-picker';
    }

    public updateValue(e: NotifyParams): void {
        if (this.compObj && e.type === 'DateTime') {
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
