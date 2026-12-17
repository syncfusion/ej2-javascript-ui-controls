import { CheckBox } from '@syncfusion/ej2-buttons';
import { DatePicker, DateTimePicker } from '@syncfusion/ej2-calendars';
import { DropDownList } from '@syncfusion/ej2-dropdowns';
import { MaskedTextBox, NumericTextBox, TextBox } from '@syncfusion/ej2-inputs';

/**
 * Types and interfaces the original module declared outside the class body,
 * kept in their own module so every layer can reference them.
 *
 * They cannot live in the top of the chain: the layers below it would then have
 * to import upward. Declarations that were file-local are exported here so the
 * layers can import them - the barrel still re-exports only the symbols the
 * original path exported.
 */
export interface EJ2Instance extends HTMLElement {
    // eslint-disable-next-line
    ej2_instances: Object[];
}

/**
 * @hidden
 */
export type Inputs =
    CheckBox |
    DropDownList |
    TextBox |
    NumericTextBox |
    DatePicker |
    DateTimePicker |
    MaskedTextBox;

/**
 * @hidden
 */
export interface IPreData {
    id?: string;
    name?: string;
    type?: string;
    offset?: string;
    uniqueId?: number;
}
