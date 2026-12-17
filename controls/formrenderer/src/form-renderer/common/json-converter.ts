import { FieldDataType } from '../form-renderer';
import { FormSchema, FormNode, ConditionalDataRule, ConditionRule, ButtonDefinition, visualMode, CustomValidationRule } from '../form-renderer/types/form-schema';
import { sanitizeId } from './utils';

// eslint-disable-next-line jsdoc/require-param, jsdoc/require-returns, valid-jsdoc
/**
 * @private
 */
export const generateId: any = (type: string): string => {
    const timestamp: number = Date.now();
    const random: number = Math.floor(Math.random() * 1000);
    return `${type}_${timestamp}_${random}`;
};

// eslint-disable-next-line jsdoc/require-param, jsdoc/require-returns, valid-jsdoc
/**
 * @private
 */
export const generateName: any = (type: string): string => {
    const random: number = Math.floor(Math.random() * 1000);
    return `${type}_${random}`;
};

/**
 * @private
 */
export interface UnifiedSchema {
    version: string;
    properties: Record<string, FieldProperties>;
    theme?: string;
    layout: LayoutNode[];
    settings?: any;
}

/**
 * @private
 */
export interface DataSchema {
    version: string;
    properties: Record<string, DataField>;
    settings?: any;
}

/**
 * Represents the properties provided to the form fields in the JSON schema.
 */
export interface FieldProperties {
    /**
     * Specifies the id of the form field.
     *
     * @private
     */
    id?: string;
    /**
     * Specifies the type of the form field. The values are `string`, `number`, `boolean`, `array`, and so on.
     */
    type?: 'string' | 'number' | 'boolean' | 'array' | 'any' | 'button' | 'message' | 'sign' | 'image' | 'file' | 'color' | 'grid' | 'matrix';
    /**
     * Specifies the name assigned to the form field, which is used in expressions and other form operations.
     */
    name?: string;
    /**
     * Specifies the label assigned to the form field for identification in the form UI.
     */
    label?: string;
    /**
     * Specifies an identifier for inputs such as Date Picker, DateTime Picker, TimePicker, and TextBox.
     * Takes values such as `date` for Date Picker, `date-time` for DateTime Picker, `time` for TimePicker, and `email` and `url` for TextBox.
     */
    format?: 'date' | 'date-time' | 'time' | 'email' | 'url';
    /**
     * Specifies the default value of the form field.
     */
    defaultValue?: FieldDataType;
    /**
     * Specifies the expression assigned to the form field.
     */
    expressionValue?: string;
    /**
     * Specifies the text content used for message fields.
     */
    content?: string;
    /**
     * Specifies the type of the button set on the button field.
     */
    buttonType?: string;
    /**
     * Specifies the type of the text box set on the text box field.
     * Takes values such as `text`, `password`, `email`, `number`, and `url`.
     */
    textboxType?: string;
    /**
     * Specifies the multiple choice options set on the form field.
     * This property applies to Radio Button, Dropdown List, MultiSelect, and Checkbox Group.
     */
    options?: string[] | unknown[] | object;
    /**
     * Specifies whether the current field is mandatory.
     */
    required?: boolean;
    /**
     * Specifies the minimum length of input allowed for the text box and text area.
     */
    minLength?: number;
    /**
     * Specifies the maximum length of input allowed for the text box and text area.
     */
    maxLength?: number;
    /**
     * Specifies the minimum value that can be set to the rating and range slider components.
     */
    minValue?: number;
    /**
     * Specifies the maximum value that can be set to the range slider component.
     */
    maxValue?: number;
    /**
     * Specifies the minimum date value that can be set to the DateRange Picker.
     */
    minDate?: string;
    /**
     * Specifies the maximum date value that can be set to the DateRange Picker.
     */
    maxDate?: string;
    /**
     * @private
     */
    minTime?: string;
    /**
     * @private
     */
    maxTime?: string;
    /**
     * Specifies the regular expression pattern used to validate the text box and text area form fields.
     */
    pattern?: string;
    /**
     * Specifies the widget used for the current component.
     */
    widget?: 'textbox' | 'textarea' | 'number' | 'checkbox' | 'checkboxGroup' | 'radio' | 'dropdown' | 'multiselect' | 'button' | 'date' | 'dateTime' | 'time' | 'dateRange' | 'switch' | 'signature' | 'rating' | 'imageEditor' | 'fileUpload' | 'rangeSlider' | 'colorPicker' | 'inputMask' | 'message' | 'panel' | 'table' | 'tabs' | 'dataGrid' | 'staticHtml' | 'card' | 'page' | 'splitButton' | 'richTextEditor' | 'matrix' | 'dynamicPanel';
    /**
     * @private
     */
    _configured?: boolean;
    /**
     * Specifies the description text displayed beneath the field for additional guidance across supported components.
     */
    description?: string | undefined;
    /**
     * Specifies the prefix content displayed before the input for textbox, textarea, number, and input mask fields.
     */
    prefix?: string | undefined;
    /**
     * Specifies the suffix content displayed after the input for textbox, textarea, number, and input mask fields.
     */
    suffix?: string | undefined;
    /**
     * Specifies the placeholder text displayed inside textbox, textarea, number, input mask, dropdown, and multiselect fields.
     */
    placeholder?: string;
    /**
     * Specifies whether the component is disabled in the form UI for all supported components.
     */
    disabled?: boolean;
    /**
     * Specifies whether the component is visible or hidden in the form UI for all supported components.
     */
    visible?: boolean;
    /**
     * Specifies the tooltip text displayed for the component label for all supported components.
     */
    tooltip?: string;
    /**
     * Specifies whether the border and padding of a table or panel component are hidden.
     */
    hideBorders?: boolean;
    /**
     * Specifies whether the form field label is hidden for all supported components.
     */
    hideLabel?: boolean;
    /**
     * Specifies the CSS class name applied to the component for styling.
     */
    cssClass?: string;
    /**
     * Specifies whether the textbox component is rendered as a multi-line input.
     */
    multiline?: boolean;
    /**
     * Specifies whether the input component shows a clear button to reset the current field value.
     */
    showClearButton?: boolean;
    /**
     * Specifies whether the message component shows a close button.
     */
    showCloseIcon?: boolean;
    /**
     * Specifies whether the message component shows its severity icon.
     */
    showIcon?: boolean;
    /**
     * Specifies the visual variant of the message component.
     */
    variant?: 'Standard' | 'Filled' | 'Outlined';
    /**
     * Specifies the severity of the message component.
     */
    severity?: 'Information' | 'Success' | 'Warning' | 'Error';
    /**
     * Specifies whether the calendar component shows a today button.
     */
    showTodayButton?: boolean;
    /**
     * Specifies additional HTML attributes applied to input-like components such as textbox, textarea, and file fields.
     */
    htmlAttributes?: Record<string, FieldDataType> | unknown | object;
    /**
     * Specifies the position of the field label for input components, such as top, bottom, left, or right.
     */
    labelPosition?: string;
    /**
     * Specifies the alignment of button and split button components.
     */
    position?: string;
    /**
     * Specifies the label position for radio button components, such as before or after the option.
     */
    fieldLabelPosition?: 'After' | 'Before';
    /**
     * Specifies the width of the field label for aligning labels when using left or right placement.
     */
    labelWidth?: string;
    /**
     * Specifies the float label behavior for input fields that support placeholder positioning when focused.
     */
    floatLabelType?: 'Never' | 'Always' | 'Auto';
    /**
     * Specifies whether the input component is read-only.
     */
    readOnly?: boolean;
    /**
     * Specifies whether the input component allows browser autocomplete.
     */
    autocomplete?: boolean;
    /**
     * Specifies the number of columns displayed by the textarea component.
     */
    cols?: number;
    /**
     * Specifies the number of rows displayed by the textarea component.
     */
    textareaRows?: number;
    /**
     * Specifies the checked state of checkbox and switch components.
     */
    checked?: boolean;
    /**
     * Specifies the indeterminate state of checkbox components.
     */
    indeterminate?: boolean;
    /**
     * Specifies the off label text displayed by switch components.
     */
    offLabel?: string;
    /**
     * Specifies the on label text displayed by switch components.
     */
    onLabel?: string;
    /**
     * Specifies the icon CSS class applied to button components.
     */
    iconCss?: string;
    /**
     * Specifies the icon position for button components.
     */
    iconPosition?: 'Left' | 'Right';
    /**
     * Specifies the visual style applied to button and split button components.
     */
    style?: 'primary' | 'flat' | 'information' | 'error' | 'success' | 'warning';
    /**
     * Specifies the collection of buttons for a button group component.
     */
    buttonsGroups?: ButtonDefinition[];
    /**
     * Specifies the spacing between buttons in button group and checkbox group components.
     */
    gap?: string;
    // Numeric-specific properties
    /**
     * Specifies the number of decimal places for numeric textbox components.
     */
    decimals?: number;
    /**
     * Specifies the currency format for numeric textbox components.
     */
    currency?: string;
    /**
     * Specifies the number format for numeric textbox components.
     */
    numberFormat?: string;
    /**
     * Specifies whether the rating component allows reset.
     */
    allowReset?: boolean;
    /**
     * Specifies the number of items displayed by the rating component.
     */
    itemsCount?: number;
    /**
     * Specifies the precision of the rating component.
     */
    precision?: number | string;
    /**
     * Specifies whether the rating component shows a tooltip.
     */
    showRatingTooltip?: boolean;
    /**
     * Specifies whether the rating component shows a label.
     */
    showRatingLabel?: boolean;
    /**
     * Specifies the position of the rating label.
     */
    ratingLabelPosition?: 'Top' | 'Bottom' | 'Left' | 'Right';
    /**
     * Specifies the height of the image editor component.
     */
    height?: number | null;
    /**
     * Specifies the width of the image editor component.
     */
    width?: number | null;
    /**
     * Specifies the background color of the signature component.
     */
    backgroundColor?: string;
    /**
     * Specifies the stroke color of the signature component.
     */
    strokeColor?: string;
    /**
     * Specifies the maximum stroke width of the signature component.
     */
    maximumStrokeWidth?: number;
    /**
     * Specifies the minimum stroke width of the signature component.
     */
    minimumStrokeWidth?: number;
    /**
     * Specifies the velocity of the signature component.
     */
    velocity?: number;
    /**
     * Specifies whether the color picker component enables opacity.
     */
    enableOpacity?: boolean;
    /**
     * Specifies whether the color picker shows a no-color option.
     */
    showNoColor?: boolean;
    /**
     * Specifies whether the color picker shows buttons.
     */
    showButtons?: boolean;
    /**
     * Specifies whether the color picker shows recent colors.
     */
    showRecentColors?: boolean;
    /**
     * Specifies the allowed file extensions for the uploader component.
     */
    allowExtensions?: string;
    /**
     * Specifies the save URL for the uploader component.
     */
    saveUrl?: string;
    /**
     * Specifies the remove URL for the uploader component.
     */
    removeUrl?: string;
    /**
     * Specifies the button configuration for the uploader component.
     */
    buttons?: object;
    /**
     * Specifies whether the uploader component allows multiple files.
     */
    allowMultiple?: boolean;
    /**
     * Specifies whether the uploader component shows a file list.
     */
    showFileList?: boolean;
    /**
     * Specifies the data source used by the data grid component.
     */
    dataSource?: [] | unknown;
    /**
     * Specifies the calendar system used by the DatePicker, DateTimePicker, or DateRangePicker component.
     */
    calendarMode?: 'Gregorian' | 'Islamic';
    /**
     * Specifies the format of the day names displayed in the calendar header of the DatePicker, DateTimePicker, or DateRangePicker component.
     */
    dayHeaderFormat?: 'Short' | 'Narrow' | 'Abbreviated' | 'Wide';
    /**
     * Specifies the maximum navigation depth available in the calendar view of the DatePicker, DateTimePicker, or DateRangePicker component.
     */
    depth?: 'Month' | 'Year' | 'Decade';
    /**
     * Specifies the first day of the week displayed in the calendar of the DatePicker, DateTimePicker, or DateRangePicker component.
     */
    firstDayOfWeek?: number;
    /**
     * Specifies the initial calendar view displayed when opening the DatePicker, DateTimePicker, or DateRangePicker component.
     */
    start?: 'Month' | 'Year' | 'Decade';
    /**
     * Specifies whether users can manually enter or edit values in the DateTimePicker input field.
     */
    allowEdit?: boolean;
    /**
     * Specifies whether the DateTimePicker component is enabled for user interaction.
     */
    enabled?: boolean;
    /**
     * Specifies the display format used for the time portion in the DateTimePicker component.
     */
    timeFormat?: string;
    /**
     * Specifies the interval, in minutes, between selectable time values in the DateTimePicker component.
     */
    step?: number;
    /**
     * Specifies the initial start date value of the DateRangePicker component.
     */
    startDate?: string;
    /**
     * Specifies the initial end date value of the DateRangePicker component.
     */
    endDate?: string;
    /**
     * Specifies the separator text displayed between the start and end dates in the DateRangePicker component.
     */
    separator?: string;
    /**
     * Specifies the input mask pattern used in the MaskedTextBox component.
     */
    mask?: string;
    /**
     * Specifies custom character definitions that can be used within the mask pattern of the MaskedTextBox component.
     */
    customCharacters?: Record<string, string>;
    /**
     * Specifies the placeholder character displayed for unfilled positions in the MaskedTextBox component.
     */
    promptChar?: string;
    /**
     * Specifies whether users can add custom values that are not present in the predefined list of the MultiSelect component.
     */
    allowCustomValue?: boolean;
    /**
     * Specifies whether a selected value is added as a tag when the MultiSelect component loses focus.
     */
    addTagOnBlur?: boolean;
    /**
     * Specifies the character used to separate selected values in the MultiSelect component.
     */
    delimiterChar?: string;
    /**
     * Specifies how selected values are visually displayed in the MultiSelect component.
     */
    visualMode?: visualMode;
    /**
     * Specifies whether the Select All option is displayed in the MultiSelect component.
     */
    showSelectAll?: boolean;
    /**
     * Specifies the text displayed for the Select All option in the MultiSelect component.
     */
    selectAllText?: string;
    /**
     * Specifies the text displayed for the Unselect All option in the MultiSelect component.
     */
    unSelectAllText?: string;
    /**
     * Specifies whether to display the dropdown icon in the MultiSelect component.
     */
    showDropDownIcon?: boolean;
    /**
     * Specifies the number of records displayed per page in the DataGrid component.
     */
    pageSize?: number;
    /**
     * Specifies the visual size of the component and is applicable to all input components.
     */
    size?: 'Default' | 'Small' | 'Bigger';
    /**
     * Specifies whether paging is enabled in the DataGrid component.
     */
    allowPaging?: boolean;
    /**
     * Specifies whether new records can be added in the DataGrid component.
     */
    allowAdding?: boolean;
    /**
     * Specifies whether existing records can be edited in the DataGrid component.
     */
    allowEditing?: boolean;
    /**
     * Specifies whether records can be deleted in the DataGrid component.
     */
    allowDeleting?: boolean;
    /**
     * Specifies the position of the label relative to the checkbox. Applicable to CheckBox and CheckBoxGroup components.
     */
    checkboxLabelPosition?: 'Before' | 'After';
    /**
     * Specifies the layout direction used to arrange checkboxes in the CheckBoxGroup component.
     */
    layoutDirection?: 'row' | 'column';
    /**
     * Specifies whether HTML content is sanitized before rendering in the Static HTML component.
     */
    enableHtmlSanitizer?: boolean;
    /**
     * Specifies whether virtualization is enabled to efficiently render large data sets in the DropDownList and MultiSelect components.
     */
    enableVirtualization?: boolean;
    /**
     * Specifies the height of the popup displayed by the DropDownList and MultiSelect components.
     */
    popupHeight?: string;
    /**
     * Specifies the width of the popup displayed by the DropDownList and MultiSelect components.
     */
    popupWidth?: string;
    /**
     * Specifies the visual style of the message displayed in the Message component.
     */
    messageType?: 'info' | 'success' | 'warning' | 'error';
    /**
     * Specifies the child form nodes contained within the Panel or Card layout component.
     */
    children?: FormNode[];
    /**
     * Specifies the number of rows in the Table layout component.
     */
    rows?: number;
    /**
     * Specifies the number of columns in the Table layout component.
     */
    columns?: number | FieldDataType;
    /**
     * Specifies the legend text displayed in the Panel layout component.
     */
    legend?: string;

    /**
     * Specifies the title displayed in the Card layout component.
     */
    cardTitle?: string;
    /**
     * Specifies the subtitle displayed in the Card layout component.
     */
    cardSubtitle?: string;
    /**
     * Specifies the width configuration for columns in the Table layout component.
     */
    columnWidths?: {
        /**
         * Specifies the total number of columns in the table.
         */
        columns: number;

        /**
         * Specifies the percentage width for each column in the table.
         */
        widths: number[];
    };
    /**
     * Specifies the tab items and their associated content in the Tab layout component.
     */
    tabItems?: Array<{
        header: string;
        content?: FormNode[];
    }>;
    /**
     * Specifies the table cell content used to render form nodes within the Table layout component.
     */
    tableCells?: FormNode[][][];
    /**
     * Specifies the header text for each tab in the Tab layout component.
     */
    tabOptions?: string[];
    /**
     * Specifies the settings to enable importing Word documents in the Rich Text Editor component.
     */
    enableImportFromWord?: {
        /**
         * Specifies whether the import from Word feature is enabled.
         */
        enabled: boolean;

        /**
         * Specifies the service endpoint used to process Word document imports in Rich Text Editor.
         */
        serviceUrl: string;
    };
    /**
     * Specifies the settings to enable exporting content as a Word document in the Rich Text Editor component.
     */
    enableExportToWord?: {
        /**
         * Specifies whether the export to Word feature is enabled.
         */
        enabled: boolean;

        /**
         * Specifies the service endpoint used to process Word document exports.
         */
        serviceUrl: string;
    };
    /**
     * Specifies the settings to enable exporting content as a PDF document in the Rich Text Editor component.
     */
    enableExportToPdf?: {
        /**
         * Specifies whether the export to PDF feature is enabled.
         */
        enabled: boolean;

        /**
         * Specifies the service endpoint used to process PDF exports.
         */
        serviceUrl: string;
    };
    /**
     * Specifies the conditional rules for the component, such as visibility, enablement, or other behavior based on form field values.
     * Applicable to all form components.
     */
    conditions?: ConditionRule | FieldDataType;
    /**
     * Specifies custom validation rules and validation messages for the component.
     * Applicable to all input form field components.
     */
    customValidation?: CustomValidationRule[] | FieldDataType;
    /**
     * Specifies the id name of the template which can be added using the `customWidgetSettings`.
     */
    templateId?: string;
    /**
     * Additional UI properties supported by the rendered component.
     */
    [key: string]: unknown;
}

/**
 * @private
 */
export interface DataField {
    id?: string;
    type: 'string' | 'number' | 'boolean' | 'array' | 'any' | 'button' | 'message' | 'sign' | 'image' | 'file' | 'color' | 'grid' | 'matrix';
    name?: string;

    label?: string;
    format?: 'date' | 'date-time' | 'time' | 'email' | 'url';
    defaultValue?: any;
    expressionValue?: string;

    content?: string;
    buttonType?: string;
    textboxType?: string;

    options?: string[] | any[] | string | any;

    required?: boolean;
    minLength?: number;
    maxLength?: number;
    minValue?: number;
    maxValue?: number;
    minDate?: string;
    maxDate?: string;
    minTime?: string;
    maxTime?: string;
    pattern?: string;
}

/**
 * @private
 */
export interface UISchema {
    properties: Record<string, UIField>;
    layout: LayoutNode[];
}

/**
 * @private
 */
export interface UIField {
    widget: string;
    _configured?: boolean;
    [key: string]: any;
}

/**
 * Specifies the layouts available in the form.
 */
export type LayoutNode = FieldNode | TableNode | PanelNode | TabsNode | CardNode | DynamicPanelNode | PageNode;

/**
 * Provides the properties to signify a field node.
 */
export interface FieldNode {
    /**
     * Specifies the type identifier of the layout node, set to `field`.
     */
    type: 'field';
    /**
     * Specifies the field id in the properties key, which is provided as a reference to the layout.
     */
    propertyId: string;
}

/**
 * Provides the properties to signify a table.
 */
export interface TableNode {
    /**
     * Specifies the type identifier of the layout node, set to `table`.
     */
    type: 'table';
    /**
     * Specifies the id of the table.
     */
    id: string;
    /**
     * Specifies the name assigned to the table, which is used in expressions and other form operations.
     */
    name: string;
    /**
     * Specifies the label assigned to the table for identification in the form UI.
     */
    label?: string;
    /**
     * Specifies the class name that can be added to the table for CSS styling.
     */
    cssClass?: string;
    /**
     * Specifies whether the border of the table is hidden.
     */
    hideBorders?: boolean;
    /**
     * Specifies the row count in the table.
     */
    rows: number;
    /**
     * Specifies the column count in the table.
     */
    cols: number;
    /**
     * Specifies the configuration set on the table cells.
     */
    cells: TableCell[][];
    /**
     * Specifies the configuration of the column widths.
     */
    columnWidths?: {
        widths: (number | null)[];
    };
    /**
     * Specifies the condition rules that are set on the table element.
     */
    conditions?: ConditionRule;
}

/**
 * Provides the properties to signify a table cell.
 */
export interface TableCell {
    /**
     * Specifies the row index of the table cell.
     */
    row: number;
    /**
     * Specifies the column index of the table cell.
     */
    col: number;
    /**
     * Specifies the fields or layouts that are available in the current cell.
     */
    children: LayoutNode[];
}

/**
 * Provides the properties to signify a panel.
 */
export interface PanelNode {
    /**
     * Specifies the type identifier of the layout node, set to `panel`.
     */
    type: 'panel';
    /**
     * Specifies the id of the panel.
     */
    id: string;
    /**
     * Specifies the name assigned to the panel, which is used in expressions and other form operations.
     */
    name: string;
    /**
     * Specifies the label assigned to the panel for identification in the form UI.
     */
    label?: string;
    /**
     * Specifies the class name that can be added to the panel for CSS styling.
     */
    cssClass?: string;
    /**
     * Specifies whether the border of the panel is hidden.
     */
    hideBorders?: boolean;
    /**
     * Specifies whether the label of the panel is hidden.
     */
    hideLabel?: boolean;
    /**
     * Specifies the fields or layouts that are available in the current panel.
     */
    children: LayoutNode[];
    /**
     * Specifies the condition rules that are set on the panel element.
     */
    conditions?: ConditionRule;
}

/**
 * Provides the properties to signify a tab.
 */
export interface TabsNode {
    /**
     * Specifies the type identifier of the layout node, set to `tabs`.
     */
    type: 'tabs';
    /**
     * Specifies the id of the tabs.
     */
    id: string;
    /**
     * Specifies the name assigned to the tabs, which is used in expressions and other form operations.
     */
    name: string;
    /**
     * Specifies the class name that can be added to the tabs for CSS styling.
     */
    cssClass?: string;
    /**
     * Specifies the label assigned to the tabs for identification in the form UI.
     */
    label?: string;
    /**
     * Specifies the name of each tab item.
     */
    tabOptions?: string[];
    /**
     * Specifies the configuration that has been set on each tab item.
     */
    tabs: TabItem[];
    /**
     * Specifies the condition rules that are set on the tabs element.
     */
    conditions?: ConditionRule;
}

/**
 * Provides the properties to signify a tab item.
 */
export interface TabItem {
    /**
     * Specifies the header name of the tab.
     */
    header: string;
    /**
     * Specifies the fields or layouts that are available in the current tab item.
     */
    children: LayoutNode[];
}

/**
 * Provides the properties to signify a card.
 */
export interface CardNode {
    /**
     * Specifies the type identifier of the layout node, set to `card`.
     */
    type: 'card';
    /**
     * Specifies the id of the card.
     */
    id: string;
    /**
     * Specifies the name assigned to the card, which is used in expressions and other form operations.
     */
    name: string;
    /**
     * Specifies the label assigned to the card for identification in the form UI.
     */
    label?: string;
    /**
     * Specifies the class name that can be added to the card for CSS styling.
     */
    cssClass?: string;
    /**
     * Specifies whether the label of the card is hidden.
     */
    hideLabel?: boolean;
    /**
     * Specifies the title of the card.
     */
    cardTitle?: string;
    /**
     * Specifies the subtitle of the card.
     */
    cardSubtitle?: string;
    /**
     * Specifies the fields or layouts that are available in the current card.
     */
    children: LayoutNode[];
    /**
     * Specifies the condition rules that are set on the card element.
     */
    conditions?: ConditionRule;
}

/**
 * Provides the properties to signify a dynamic panel — a repeatable group of fields.
 */
export interface DynamicPanelNode {
    /**
     * Specifies the type identifier of the layout node, set to `dynamicPanel`.
     */
    type: 'dynamicPanel';
    /**
     * Specifies the property key that contains the dynamic panel configuration.
     */
    propertyId?: string;
    /**
     * Specifies the id of the dynamic panel.
     */
    id?: string;
    /**
     * Specifies the name assigned to the dynamic panel, which is used as the key of the submitted collection.
     */
    name?: string;
    /**
     * Specifies the label assigned to the dynamic panel for identification in the form UI.
     */
    label?: string;
    /**
     * Specifies the class name that can be added to the dynamic panel for CSS styling.
     */
    cssClass?: string;
    /**
     * Specifies whether the label of the dynamic panel is hidden.
     */
    hideLabel?: boolean;
    /**
     * Specifies the minimum number of panels that must be present.
     */
    minPanels?: number;
    /**
     * Specifies the maximum number of panels that can be added.
     */
    maxPanels?: number;
    /**
     * Specifies the number of panels rendered when the form loads.
     */
    panelCount?: number;
    /**
     * Specifies whether the "Add new" button is displayed.
     */
    showAddButton?: boolean;
    /**
     * Specifies whether the "Remove" button is displayed.
     */
    showRemoveButton?: boolean;
    /**
     * Specifies the text of the "Add new" button.
     */
    addPanelText?: string;
    /**
     * Specifies the text of the "Remove" button.
     */
    removePanelText?: string;
    tabTitle?: string;
    viewType?: 'list' | 'page' | 'tab';
    /**
     * Specifies whether paging is enabled for the dynamic panel instances.
     */
    allowPaging?: boolean;
    /**
     * Specifies the number of dynamic panel instances displayed per page.
     */
    pageSize?: number;
    /**
     * Specifies the template group of fields that is duplicated for each panel instance.
     */
    children: LayoutNode[];
    /**
     * Specifies the condition rules that are set on the dynamic panel element.
     */
    conditions?: ConditionRule;
}

/**
 * Provides the properties to signify a form page.
 */
export interface PageNode {
    /**
     * Specifies the type identifier of the layout node, set to `page`.
     */
    type: 'page';
    /**
     * Specifies the id of the form page.
     */
    id: string;
    /**
     * Specifies the name assigned to the page, which is used in expressions and other form operations.
     */
    name: string;
    /**
     * Specifies the label assigned to the page for identification in the form UI.
     */
    label?: string;
    /**
     * Specifies the class name that can be added to the page for CSS styling.
     */
    cssClass?: string;
    /**
     * Specifies whether the label of the page is hidden.
     */
    hideLabel?: boolean;
    /**
     * Specifies the title of the page.
     */
    pageTitle?: string;
    /**
     * Specifies the subtitle of the page.
     */
    pageSubtitle?: string;
    /**
     * Specifies whether the page header is hidden.
     */
    hidePageHeader?: boolean;
    /**
     * Specifies the text displayed on the previous button for the page.
     */
    previousButtonText?: string;
    /**
     * Specifies the text displayed on the next button for the page.
     */
    nextButtonText?: string;
    /**
     * Specifies the style of the previous button.
     */
    previousButtonStyle?: 'primary' | 'flat' | 'information' | 'error' | 'success' | 'warning';
    /**
     * Specifies the style of the next button.
     */
    nextButtonStyle?: 'primary' | 'flat' | 'information' | 'error' | 'success' | 'warning';
    /**
     * Specifies the alignment of the page header actions.
     */
    position?: 'Left' | 'Right' | 'Center' | 'SpaceBetween';
    /**
     * Specifies the fields or layouts that are available in the current page.
     */
    children: LayoutNode[];
    /**
     * Specifies the condition rules that are set on the page element.
     */
    conditions?: ConditionRule;
}

// eslint-disable-next-line valid-jsdoc, jsdoc/require-param, jsdoc/require-returns
/**
 * @private
 */
export function labelToFieldKey(label: string, fallbackId?: string): string {
    if (!label || label.trim() === '') {
        return fallbackId || 'field';
    }

    // Remove special characters, keep letters, numbers, and spaces
    const cleaned: string = label
        .replace(/[^\w\s]/g, '') // Remove special chars
        .trim();

    if (cleaned === '') {
        return fallbackId || 'field';
    }

    // Split by spaces/underscores and convert to camelCase
    const words: string[] = cleaned.split(/[\s_]+/);

    if (words.length === 0) {
        return fallbackId || 'field';
    }

    // First word lowercase, rest title case
    const camelCase: string = words
        .map((word: string, index: number) => {
            if (index === 0) {
                return word.toLowerCase();
            }
            return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
        })
        .join('');

    return camelCase || fallbackId || 'field';
}

// eslint-disable-next-line valid-jsdoc, jsdoc/require-returns, jsdoc/require-param
/**
 * @private
 */
export function makeUniqueFieldKey(
    baseKey: string,
    existingKeys: Set<string>,
    originalId?: string
): string {
    if (!existingKeys.has(baseKey)) {
        return baseKey;
    }

    // Try with original ID suffix first
    if (originalId) {
        const withId: string = `${baseKey}_${originalId.split('_').pop()}`;
        if (!existingKeys.has(withId)) {
            return withId;
        }
    }

    // Fall back to numeric suffix
    let counter: number = 2;
    while (existingKeys.has(`${baseKey}${counter}`)) {
        counter++;
    }

    return `${baseKey}${counter}`;
}

/**
 * @private
 */
export const UI_TYPE_TO_SEMANTIC_TYPE: Record<string, { type: DataField['type']; format?: string } | null> = {
    // String types
    'textbox': { type: 'string' },
    'textarea': { type: 'string' },
    'email': { type: 'string', format: 'email' },
    'url': { type: 'string', format: 'url' },
    'phone': { type: 'string' },
    'password': { type: 'string' },
    'inputMask': { type: 'string' },

    // Numeric types
    'number': { type: 'number' },
    'rangeSlider': { type: 'number' },
    'rating': { type: 'number' },

    // Boolean types
    'checkbox': { type: 'boolean' },
    'switch': { type: 'boolean' },

    // Date/Time types
    'date': { type: 'string', format: 'date' },
    'dateTime': { type: 'string', format: 'date-time' },
    'time': { type: 'string', format: 'time' },
    'dateRange': { type: 'string', format: 'date' },

    // Array types
    'multiselect': { type: 'array' },
    'checkboxGroup': { type: 'array' },

    // Single-value selection (stored as string)
    'dropdown': { type: 'string' },
    'radio': { type: 'string' },
    'splitButton': { type: 'string' },

    // Special types (excluded from data schema)
    'button': { type: 'button' },
    'message': { type: 'message' },
    'signature': { type: 'sign' },
    'imageEditor': { type: 'image' },
    'fileUpload': { type: 'file' },
    'colorPicker': { type: 'color' },
    'dataGrid' : {type: 'grid'},
    'matrix': { type: 'matrix' },

    // Layout types (excluded from data schema)
    'staticHtml': { type: 'string' },
    'table': null,
    'panel': null,
    'tabs': null,
    'card': null,
    // Repeatable group of fields — carries an array value
    'dynamicPanel': { type: 'array' },
    'page': null
};

/**
 * @private
 *
 * @param {Record<string, UIField>} properties - UI field map
 * @returns {Record<string, FieldProperties>} UI field map with the `_configured` flag removed
 */
function stripConfiguredFlag(properties: Record<string, UIField>): Record<string, FieldProperties> {
    const out: Record<string, FieldProperties> = {};
    const keys: string[] = Object.keys(properties || {});
    for (const key of keys) {
        const val: UIField = (properties as Record<string, UIField>)[key as string];
        const copy: any = { ...val };
        if (copy && copy._configured !== undefined) {
            delete copy._configured;
        }
        out[key as string] = copy;
    }
    return out;
}

// eslint-disable-next-line valid-jsdoc, jsdoc/require-param, jsdoc/require-returns
/**
 * @private
 */
function cleanConditionRules(condition: any, validFieldIds: Set<string>): any | undefined {
    if (!condition || !condition.rules || !Array.isArray(condition.rules)) {
        return undefined;
    }

    const cleanedRules: any[] = condition.rules
        .map((rule: any) => {
            // If rule has nested rules (group), recursively clean
            if (rule.rules && Array.isArray(rule.rules)) {
                return cleanConditionRules(rule, validFieldIds);
            }

            // If rule references non-existent field, exclude it
            if (rule.field && !validFieldIds.has(rule.field)) {
                return null;
            }

            return rule;
        })
        .filter((rule: any) => rule !== null && rule !== undefined);

    // If no rules remain, return undefined
    if (cleanedRules.length === 0) {
        return undefined;
    }

    return {
        ...condition,
        rules: cleanedRules
    };
}

// eslint-disable-next-line valid-jsdoc, jsdoc/require-param, jsdoc/require-returns
/**
 * @private
 */
function getAllComponentIds(components: FormNode[]): Set<string> {
    const ids: Set<string> = new Set<string>();
    const stack: FormNode[] = [...components];

    while (stack.length) {
        const comp: FormNode = stack.pop()!;
        ids.add(comp.id);

        if (comp.children) {
            stack.push(...comp.children);
        }
        if (comp.tabItems) {
            comp.tabItems.forEach((tab: any) => {
                if (tab.content) {
                    stack.push(...tab.content);
                }
            });
        }
        if (comp.tableCells) {
            comp.tableCells.forEach((row: any) => {
                row.forEach((cell: any) => {
                    stack.push(...cell);
                });
            });
        }
    }

    return ids;
}

// eslint-disable-next-line valid-jsdoc, jsdoc/require-param, jsdoc/require-returns
/**
 * @private
 */
export function splitSchema(heartSchema: FormSchema): UnifiedSchema {
    const dataFields: Record<string, DataField> = {};
    const uiFields: Record<string, UIField> = {};
    const layout: LayoutNode[] = [];
    const usedFieldKeys: Set<string> = new Set<string>(); // Track unique field keys
    const seenComponentIds: Set<string> = new Set<string>(); // Track component IDs to prevent duplicates

    // ✅ Get all valid field IDs for condition validation
    const validFieldIds: Set<string> = getAllComponentIds(heartSchema.components);

    // Stack for iterative traversal (avoid recursion)
    const stack: Array<{
        component: FormNode;
        layoutParent: LayoutNode[];
    }> = heartSchema.components.map((c: FormNode) => ({
        component: c,
        layoutParent: layout
    }));

    while (stack.length > 0) {
        // Use shift() instead of pop() to maintain order (FIFO instead of LIFO)
        const { component, layoutParent } = stack.shift()!;
        // ✅ Clean conditions before processing
        if (component.conditions) {
            const cleanedConditions: any = {};
            let hasValidConditions: boolean = false;

            if (component.conditions.visibleWhen) {
                const cleaned: any = cleanConditionRules(component.conditions.visibleWhen, validFieldIds);
                if (cleaned) {
                    cleanedConditions.visibleWhen = cleaned;
                    hasValidConditions = true;
                }
            }

            if (component.conditions.hideWhen) {
                const cleaned: any = cleanConditionRules(component.conditions.hideWhen, validFieldIds);
                if (cleaned) {
                    cleanedConditions.hideWhen = cleaned;
                    hasValidConditions = true;
                }
            }

            if (component.conditions.readOnlyWhen) {
                const cleaned: any = cleanConditionRules(component.conditions.readOnlyWhen, validFieldIds);
                if (cleaned) {
                    cleanedConditions.readOnlyWhen = cleaned;
                    hasValidConditions = true;
                }
            }

            if (component.conditions.disabledWhen) {
                const cleaned: any = cleanConditionRules(component.conditions.disabledWhen, validFieldIds);
                if (cleaned) {
                    cleanedConditions.disabledWhen = cleaned;
                    hasValidConditions = true;
                }
            }

            if (component.conditions.requiredWhen) {
                const cleaned: any = cleanConditionRules(component.conditions.requiredWhen, validFieldIds);
                if (cleaned) {
                    cleanedConditions.requiredWhen = cleaned;
                    hasValidConditions = true;
                }
            }

            if (component.conditions.setValueWhen) {
                const cleaned: any = cleanConditionRules(component.conditions.setValueWhen.condition, validFieldIds);
                if (cleaned && component.conditions.setValueWhen.value !== undefined && component.conditions.setValueWhen.value !== '') {
                    cleanedConditions.setValueWhen = {
                        condition: cleaned,
                        value: component.conditions.setValueWhen.value
                    };
                    hasValidConditions = true;
                }
            }

            if ((component as any).conditions && (component as any).conditions.choiceBasedField) {
                const rule: any = (component as any).conditions.choiceBasedField;
                // Validate that primary field exists
                if (rule.primaryFieldId && validFieldIds.has(rule.primaryFieldId)) {
                    cleanedConditions.choiceBasedField = rule;
                    hasValidConditions = true;
                }
            }

            if (component.conditions.conditionalData && Array.isArray(component.conditions.conditionalData)) {
                const cleanedDataRules: any = component.conditions.conditionalData
                    .map((rule: ConditionalDataRule) => {
                        const cleaned: any = cleanConditionRules(rule.condition, validFieldIds);
                        if (cleaned && rule.dataSource) {
                            return {
                                condition: cleaned,
                                dataSource: rule.dataSource,
                                columns: rule.columns,
                                includeColumns: rule.includeColumns
                            };
                        }
                        return null;
                    })
                    .filter((rule: any) => rule !== null && rule !== undefined);

                if (cleanedDataRules.length > 0) {
                    cleanedConditions.conditionalData = cleanedDataRules as ConditionalDataRule[];
                    hasValidConditions = true;
                }
            }

            // Update component conditions (or remove if empty)
            component.conditions = hasValidConditions ? cleanedConditions : undefined;
        }

        // Get semantic type mapping (may be null for presentation-only widgets)
        // eslint-disable-next-line @typescript-eslint/tslint/config
        const semanticType = UI_TYPE_TO_SEMANTIC_TYPE[component.type];

        // Handle layout containers
        if (component.type === 'table') {
            const safeId: string = sanitizeId(component.id, generateId('table'));
            const tableNode: TableNode = {
                type: 'table',
                id: safeId,
                name: component.name,
                label: component.label,
                cssClass: component.cssClass,
                hideBorders: component.hideBorders,
                rows: (component.tableCells && component.tableCells.length) || 0,
                cols: (component.tableCells && component.tableCells[0] && component.tableCells[0].length) || 0,
                cells: [],
                columnWidths: component.columnWidths,
                ...(component.conditions ? { conditions: component.conditions } : {})
            };

            // Process table cells
            if (component.tableCells) {
                component.tableCells.forEach((row: any, rowIndex: number) => {
                    const cellRow: TableCell[] = [];
                    row.forEach((cellComponents: any, colIndex: number) => {
                        const cellChildren: LayoutNode[] = [];
                        // Reverse children and use unshift() to maintain order with depth-first processing
                        [...cellComponents].reverse().forEach((comp: FormNode) => {
                            stack.unshift({ component: comp, layoutParent: cellChildren });
                        });
                        cellRow.push({ row: rowIndex, col: colIndex, children: cellChildren });
                    });
                    tableNode.cells.push(cellRow);
                });
            }

            layoutParent.push(tableNode);
            continue;
        }

        if (component.type === 'panel') {
            const safeId: string = sanitizeId(component.id, generateId('panel'));
            const panelNode: PanelNode = {
                type: 'panel',
                id: safeId,
                name: component.name,
                label: component.label,
                cssClass: component.cssClass,
                hideBorders: component.hideBorders,
                hideLabel: component.hideLabel,
                children: [],
                ...(component.conditions ? { conditions: component.conditions } : {})
            };

            // Process panel children
            // Reverse children and use unshift() to maintain order with depth-first processing
            [...(component.children || [])].reverse().forEach((child: FormNode) => {
                stack.unshift({ component: child, layoutParent: panelNode.children });
            });

            layoutParent.push(panelNode);
            continue;
        }

        if (component.type === 'tabs') {
            const safeId: string = sanitizeId(component.id, generateId('tabs'));
            const tabsNode: TabsNode = {
                type: 'tabs',
                name: component.name,
                id: safeId,
                label: component.label,
                cssClass: component.cssClass,
                tabOptions: component.tabOptions,
                tabs: [],
                ...(component.conditions ? { conditions: component.conditions } : {})
            };

            // Process tabs
            if (component.tabItems) {
                component.tabItems.forEach((tab: any) => {
                    const tabChildren: LayoutNode[] = [];
                    // Reverse children and use unshift() to maintain order with depth-first processing
                    [...(tab.content || [])].reverse().forEach((comp: FormNode) => {
                        stack.unshift({ component: comp, layoutParent: tabChildren });
                    });
                    tabsNode.tabs.push({ header: tab.header, children: tabChildren });
                });
            }

            layoutParent.push(tabsNode);
            continue;
        }

        if (component.type === 'card') {
            const safeId: string = sanitizeId(component.id, generateId('card'));
            const cardNode: CardNode = {
                type: 'card',
                id: safeId,
                name: component.name,
                label: component.label,
                cssClass: component.cssClass,
                hideLabel: component.hideLabel,
                cardTitle: (component as any).cardTitle,
                cardSubtitle: (component as any).cardSubtitle,
                children: [],
                ...(component.conditions ? { conditions: component.conditions } : {})
            };

            // Process card children
            // Reverse children and use unshift() to maintain order with depth-first processing
            [...(component.children || [])].reverse().forEach((child: FormNode) => {
                stack.unshift({ component: child, layoutParent: cardNode.children });
            });

            layoutParent.push(cardNode);
            continue;
        }

        if (component.type === 'dynamicPanel') {
            const panelFieldKey: string = labelToFieldKey(component.label || component.id, component.id);
            const uniquePanelFieldKey: string = makeUniqueFieldKey(panelFieldKey, usedFieldKeys, component.id);
            usedFieldKeys.add(uniquePanelFieldKey);
            const panelNode: DynamicPanelNode = {
                type: 'dynamicPanel',
                propertyId: uniquePanelFieldKey,
                children: []
            };

            // Process the template group of children
            [...(component.children || [])].reverse().forEach((child: FormNode) => {
                stack.unshift({ component: child, layoutParent: panelNode.children });
            });

            layoutParent.push(panelNode);

            // The dynamic panel also carries a value — emit it into the properties map
            // so the renderer can resolve the field key and bind the collection.
            const panelDataField: DataField = extractDataField(component, UI_TYPE_TO_SEMANTIC_TYPE['dynamicPanel']);
            dataFields[uniquePanelFieldKey as string] = panelDataField;
            uiFields[uniquePanelFieldKey as string] = extractUIField(component);
            continue;
        }

        if (component.type === 'page') {
            const safeId: string = sanitizeId(component.id, generateId('page'));
            const pageNode: PageNode = {
                type: 'page',
                id: safeId,
                name: component.name,
                label: component.label,
                cssClass: component.cssClass,
                hideLabel: component.hideLabel,
                pageTitle: (component as any).pageTitle,
                pageSubtitle: (component as any).pageSubtitle,
                hidePageHeader: (component as any).hidePageHeader,
                previousButtonText: (component as any).previousButtonText,
                nextButtonText: (component as any).nextButtonText,
                previousButtonStyle: (component as any).previousButtonStyle,
                nextButtonStyle: (component as any).nextButtonStyle,
                position: (component as any).position,
                children: [],
                ...(component.conditions ? { conditions: component.conditions } : {})
            };

            [...(component.children || [])].reverse().forEach((child: FormNode) => {
                stack.unshift({ component: child, layoutParent: pageNode.children });
            });

            layoutParent.push(pageNode);
            continue;
        }

        // ✅ DEDUPLICATION: Skip if we've already processed this component ID
        if (seenComponentIds.has(component.id)) {
            //console.log(`⚠️ [splitSchema] Skipping duplicate component: ${component.id} (${component.label})`);
            continue;
        }
        seenComponentIds.add(component.id);

        // Generate semantic field key from label
        const baseFieldKey: string = labelToFieldKey(component.label || component.id, component.id);
        const fieldKey: string = makeUniqueFieldKey(baseFieldKey, usedFieldKeys, component.id);
        usedFieldKeys.add(fieldKey);

        // Extract data field properties (all components, no skipping)
        // If no semantic type mapping exists, use 'any' as the type
        const dataField: DataField = extractDataField(component, semanticType || { type: 'any' });
        dataFields[fieldKey as string] = dataField;

        // Extract UI field properties (all components)
        uiFields[fieldKey as string] = extractUIField(component);

        // Add property reference to layout (use fieldKey instead of component ID)
        layoutParent.push({ type: 'field', propertyId: fieldKey } as FieldNode);
    }

    // ✅ Merge data and UI fields into unified properties
    const unifiedProperties: Record<string, FieldProperties> = {};
    Object.keys(dataFields).forEach((fieldKey: string) => {
        const dataField: DataField = dataFields[fieldKey as string];
        const uiField: UIField = uiFields[fieldKey as string];
        unifiedProperties[fieldKey as string] = {
            ...dataField,
            ...uiField,
            // Ensure widget is always set
            widget: (uiField && uiField.widget) || inferWidgetFromType(dataField.type, dataField.format, dataField.options !== undefined)
        } as FieldProperties;
    });

    const settings: any = heartSchema.settings ? { ...heartSchema.settings } : {};
    const firstLayoutNode: LayoutNode | undefined = layout[0];
    const firstComponent: FormNode | undefined = heartSchema.components && heartSchema.components[0];
    if ((firstLayoutNode && firstLayoutNode.type === 'page') ||
        (firstComponent && firstComponent.type === 'page')) {
        if (!Object.prototype.hasOwnProperty.call(settings, 'formType')) {
            settings.formType = 'wizard';
        }
    }

    return {
        version: heartSchema.version,
        properties: stripConfiguredFlag(unifiedProperties as Record<string, UIField>),
        layout,
        ...(Object.keys(settings).length > 0 ? { settings } : {})
    };
}

// eslint-disable-next-line valid-jsdoc, jsdoc/require-returns, jsdoc/require-param
/**
 * @private
 */
function extractDataField(
    component: FormNode,
    semanticType: { type: string; format?: string }
): DataField {
    const safeId: string = sanitizeId(component.id, generateId(semanticType.type));
    const dataField: DataField = {
        id: safeId,
        name: component.name,
        type: semanticType.type as any
    };

    // Add format if present
    if (semanticType.format) {
        dataField.format = semanticType.format as any;
    }

    // Extract allowed properties only
    if (component.label !== undefined) {
        dataField.label = component.label;
    }
    if (component.defaultValue !== undefined) {
        dataField.defaultValue = component.defaultValue;
    }
    if ((component as any).expressionValue !== undefined) {
        dataField.expressionValue = (component as any).expressionValue;
    }
    if ((component as any).content !== undefined) {
        dataField.content = (component as any).content;
    }
    if ((component as any).buttonType !== undefined) {
        dataField.buttonType = (component as any).buttonType;
    }
    if ((component as any).textboxType !== undefined) {
        dataField.textboxType = (component as any).textboxType;
    }
    if (component.required !== undefined) {
        dataField.required = component.required;
    }

    // Extract options for selection fields (dropdown, radio, multiselect)
    if ((component as any).options !== undefined) {
        dataField.options = (component as any).options;
    }

    if (component.minLength !== undefined) {
        dataField.minLength = component.minLength as number;
    }
    if (component.maxLength !== undefined) {
        dataField.maxLength = component.maxLength as number;
    }

    // Handle numeric validation (use canonical names)
    if ((component as any).minValue !== undefined) {
        dataField.minValue = (component as any).minValue;
    }
    if ((component as any).maxValue !== undefined) {
        dataField.maxValue = (component as any).maxValue;
    }

    // Date/time validation
    if ((component as any).minDate !== undefined) {
        dataField.minDate = (component as any).minDate;
    }
    if ((component as any).maxDate !== undefined) {
        dataField.maxDate = (component as any).maxDate;
    }
    if ((component as any).minTime !== undefined) {
        dataField.minTime = (component as any).minTime;
    }
    if ((component as any).maxTime !== undefined) {
        dataField.maxTime = (component as any).maxTime;
    }

    // Pattern validation (rename from regex, convert RegExp to string)
    if ((component as any).regex !== undefined) {
        const regex: any = (component as any).regex;
        dataField.pattern = regex instanceof RegExp ? regex.source : regex;
    }
    if ((component as any).pattern !== undefined) {
        const pattern: any = (component as any).pattern;
        dataField.pattern = pattern instanceof RegExp ? pattern.source : pattern;
    }

    return dataField;
}

// eslint-disable-next-line valid-jsdoc, jsdoc/require-param, jsdoc/require-returns
/**
 * @private
 */
function extractUIField(component: FormNode): UIField {
    const uiField: UIField = {
        widget: component.type
    };

    // Copy all properties EXCEPT those in data schema allowed list
    const dataSchemaProps: Set<string> = new Set([
        'id', 'type', 'label', 'format', 'defaultValue', 'required', 'options', 'name', 'expressionValue',
        'minLength', 'maxLength', 'minimum', 'maximum', 'minValue', 'maxValue',
        'minDate', 'maxDate', 'minTime', 'maxTime', 'regex', 'pattern', 'content', 'buttonType', 'textboxType'
    ]);

    Object.keys(component).forEach((key: string) => {
        if (!dataSchemaProps.has(key) && key !== 'id' && key !== 'type') {
            (uiField as any)[key as string] = (component as any)[key as string];
        }
    });

    // Dynamic-panel template children belong in the layout node, while each
    // child also has its own root property entry. Keeping them on the panel
    // property duplicates the template in the unified schema.
    if (component.type === 'dynamicPanel') {
        delete (uiField as any).children;
    }

    // Special handling: Filter dataGrid columns to keep only required properties
    if (component.type === 'dataGrid' && uiField.columns && Array.isArray(uiField.columns)) {
        const requiredColumnProps: string[] = [
            'field',
            'headerText',
            'type',
            'width',
            'format',
            'editType',
            'validationRules',
            'allowEditing',
            'expression',
            'isPrimaryKey',
            'customValidation'
        ];

        uiField.columns = uiField.columns.map((col: any) => {
            const filteredCol: any = {};
            requiredColumnProps.forEach((prop: string) => {
                if (col[prop as string] !== undefined) {
                    filteredCol[prop as string] = col[prop as string];
                }
            });
            return filteredCol;
        });
    }

    return uiField;
}

// eslint-disable-next-line valid-jsdoc
/**
 * @private
 */
export function mergeSchema(
    unified: UnifiedSchema,
    dataModel?: Record<string, FieldDataType>
): FormSchema {
    // Create lookup map for O(1) access to unified properties
    const propertyMap: Map<string, FieldProperties> = new Map<string, FieldProperties>();
    const unifiedPropKeys: string[] = Object.keys(unified.properties);
    for (const id of unifiedPropKeys) {
        propertyMap.set(id, (unified.properties as Record<string, FieldProperties>)[id as string]);
    }

    // Track processed field IDs to prevent duplicates
    const processedFieldIds: Set<string> = new Set<string>();

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const processLayoutNodes: any = (layoutNodes: LayoutNode[]): FormNode[] => {
        const components: FormNode[] = [];

        for (const node of layoutNodes) {
            if (node.type === 'field') {
                const fieldNode: FieldNode = node as FieldNode;
                // ✅ DEDUPLICATION: Skip if we've already processed this field
                if (processedFieldIds.has(fieldNode.propertyId)) {
                    continue;
                }

                processedFieldIds.add(fieldNode.propertyId);

                const unifiedField: FieldProperties | undefined = propertyMap.get(fieldNode.propertyId);

                if (!unifiedField) {
                    // console.warn(`Field ${fieldNode.propertyId} in layout not found in schema`);
                    // Generate fallback component
                    const fallbackComponent: FormNode = {
                        id: fieldNode.propertyId || generateId('textbox'),
                        name: generateName(''),
                        type: 'textbox',
                        label: 'Unknown Field',
                        _configured: true
                    };
                    components.push(fallbackComponent);
                } else {
                    components.push(mergeUnifiedField(unifiedField, dataModel));
                }
            } else if (node.type === 'table') {
                const tableNode: TableNode = node as TableNode;
                const tableComponent: FormNode = {
                    id: tableNode.id || generateId('table'),
                    name: tableNode.name,
                    type: 'table',
                    label: tableNode.label || 'Table',
                    cssClass: tableNode.cssClass,
                    hideBorders: tableNode.hideBorders,
                    rows: tableNode.rows,
                    columns: tableNode.cols,
                    columnWidths: tableNode.columnWidths as any,
                    tableCells: [],
                    _configured: true,
                    ...(tableNode.conditions ? { conditions: tableNode.conditions } : {})
                };

                // Process table cells recursively
                tableNode.cells.forEach((row: TableCell[]) => {
                    const cellRow: FormNode[][] = [];
                    row.forEach((cell: TableCell) => {
                        const cellComponents: FormNode[] = processLayoutNodes(cell.children);
                        cellRow.push(cellComponents);
                    });
                    tableComponent.tableCells!.push(cellRow);
                });

                components.push(tableComponent);
            } else if (node.type === 'panel') {
                const panelNode: PanelNode = node as PanelNode;
                const panelComponent: FormNode = {
                    id: panelNode.id || generateId('panel'),
                    type: 'panel',
                    name: panelNode.name,
                    cssClass: panelNode.cssClass,
                    hideBorders: panelNode.hideBorders,
                    hideLabel: panelNode.hideLabel,
                    label: panelNode.label || 'Panel',
                    children: processLayoutNodes(panelNode.children),
                    _configured: true,
                    ...(panelNode.conditions ? { conditions: panelNode.conditions } : {})
                };

                components.push(panelComponent);
            } else if (node.type === 'tabs') {
                const tabsNode: TabsNode = node as TabsNode;
                const tabsComponent: FormNode = {
                    id: tabsNode.id || generateId('tabs'),
                    type: 'tabs',
                    name: tabsNode.name,
                    label: tabsNode.label || 'Tabs',
                    cssClass: tabsNode.cssClass,
                    tabOptions: tabsNode.tabOptions,
                    tabItems: [],
                    _configured: true,
                    ...(tabsNode.conditions ? { conditions: tabsNode.conditions } : {})
                };

                // Process tabs recursively
                tabsNode.tabs.forEach((tab: any) => {
                    tabsComponent.tabItems!.push({
                        header: tab.header,
                        content: processLayoutNodes(tab.children)
                    });
                });

                components.push(tabsComponent);
            } else if (node.type === 'card') {
                const cardNode: CardNode = node as CardNode;
                const cardComponent: FormNode = {
                    id: cardNode.id || generateId('card'),
                    type: 'card',
                    name: cardNode.name,
                    label: cardNode.label || 'Card',
                    cssClass: cardNode.cssClass,
                    hideLabel: cardNode.hideLabel,
                    children: processLayoutNodes(cardNode.children),
                    _configured: true,
                    ...(cardNode.conditions ? { conditions: cardNode.conditions } : {})
                };

                // Add card-specific properties
                if (cardNode.cardTitle !== undefined) {
                    (cardComponent as any).cardTitle = cardNode.cardTitle;
                }
                if (cardNode.cardSubtitle !== undefined) {
                    (cardComponent as any).cardSubtitle = cardNode.cardSubtitle;
                }

                components.push(cardComponent);
            } else if (node.type === 'dynamicPanel') {
                const dynamicPanelNode: DynamicPanelNode = node as DynamicPanelNode;
                const panelProperty: FieldProperties | undefined = dynamicPanelNode.propertyId
                    ? propertyMap.get(dynamicPanelNode.propertyId)
                    : Array.from(propertyMap.values()).find((field: FieldProperties) =>
                        field.id === dynamicPanelNode.id ||
                        (field as any).name === dynamicPanelNode.name);
                const dynamicPanelComponent: FormNode = panelProperty
                    ? mergeUnifiedField(panelProperty, dataModel)
                    : {
                        id: dynamicPanelNode.id || generateId('dynamicPanel'),
                        type: 'dynamicPanel',
                        name: dynamicPanelNode.name || dynamicPanelNode.propertyId || generateName('dynamicPanel'),
                        label: dynamicPanelNode.label || 'Dynamic Panel',
                        _configured: true,
                        ...(dynamicPanelNode.conditions ? { conditions: dynamicPanelNode.conditions } : {})
                    };
                dynamicPanelComponent.id = dynamicPanelNode.id || dynamicPanelComponent.id;
                dynamicPanelComponent.type = 'dynamicPanel';
                dynamicPanelComponent.name = dynamicPanelNode.name || dynamicPanelComponent.name;
                dynamicPanelComponent.label = dynamicPanelNode.label || dynamicPanelComponent.label || 'Dynamic Panel';

                if (dynamicPanelNode.cssClass !== undefined) { dynamicPanelComponent.cssClass = dynamicPanelNode.cssClass; }
                if (dynamicPanelNode.hideLabel !== undefined) { dynamicPanelComponent.hideLabel = dynamicPanelNode.hideLabel; }
                if (dynamicPanelNode.minPanels !== undefined) { dynamicPanelComponent.minPanels = dynamicPanelNode.minPanels; }
                if (dynamicPanelNode.maxPanels !== undefined) { dynamicPanelComponent.maxPanels = dynamicPanelNode.maxPanels; }
                if (dynamicPanelNode.panelCount !== undefined) { dynamicPanelComponent.panelCount = dynamicPanelNode.panelCount; }
                if (dynamicPanelNode.showAddButton !== undefined) { dynamicPanelComponent.showAddButton = dynamicPanelNode.showAddButton; }
                if (dynamicPanelNode.showRemoveButton !== undefined) { dynamicPanelComponent.showRemoveButton =
                    dynamicPanelNode.showRemoveButton; }
                if (dynamicPanelNode.addPanelText !== undefined) { dynamicPanelComponent.addPanelText = dynamicPanelNode.addPanelText; }
                if (dynamicPanelNode.removePanelText !== undefined) { dynamicPanelComponent.removePanelText =
                    dynamicPanelNode.removePanelText; }
                if (dynamicPanelNode.tabTitle !== undefined) { dynamicPanelComponent.tabTitle = dynamicPanelNode.tabTitle; }
                if (dynamicPanelNode.viewType !== undefined) {
                    dynamicPanelComponent.viewType = dynamicPanelNode.viewType;
                    dynamicPanelComponent.allowPaging = dynamicPanelNode.viewType === 'page';
                } else if (dynamicPanelNode.allowPaging !== undefined) {
                    dynamicPanelComponent.allowPaging = dynamicPanelNode.allowPaging;
                    dynamicPanelComponent.viewType = dynamicPanelNode.allowPaging ? 'page' : 'list';
                } else if (dynamicPanelComponent.viewType === undefined && dynamicPanelComponent.allowPaging === true) {
                    dynamicPanelComponent.viewType = 'page';
                } else if (dynamicPanelComponent.viewType === undefined) {
                    dynamicPanelComponent.viewType = 'list';
                }
                if (dynamicPanelNode.pageSize !== undefined) { dynamicPanelComponent.pageSize = dynamicPanelNode.pageSize; }
                dynamicPanelComponent.children = processLayoutNodes(dynamicPanelNode.children || []);
                dynamicPanelComponent._configured = true;

                components.push(dynamicPanelComponent);
            } else if (node.type === 'page') {
                const pageNode: PageNode = node as PageNode;
                const pageComponent: FormNode = {
                    id: pageNode.id || generateId('page'),
                    type: 'page',
                    name: pageNode.name,
                    label: pageNode.label || 'Page',
                    cssClass: pageNode.cssClass,
                    hideLabel: pageNode.hideLabel,
                    children: processLayoutNodes(pageNode.children),
                    _configured: true,
                    ...(pageNode.conditions ? { conditions: pageNode.conditions } : {})
                } as FormNode;

                if (pageNode.pageTitle !== undefined) {
                    (pageComponent as any).pageTitle = pageNode.pageTitle;
                }
                if (pageNode.pageSubtitle !== undefined) {
                    (pageComponent as any).pageSubtitle = pageNode.pageSubtitle;
                }
                if (pageNode.hidePageHeader !== undefined) {
                    (pageComponent as any).hidePageHeader = pageNode.hidePageHeader;
                }
                if (pageNode.previousButtonText !== undefined) {
                    (pageComponent as any).previousButtonText = pageNode.previousButtonText;
                }
                if (pageNode.nextButtonText !== undefined) {
                    (pageComponent as any).nextButtonText = pageNode.nextButtonText;
                }
                if (pageNode.previousButtonStyle !== undefined) {
                    (pageComponent as any).previousButtonStyle = pageNode.previousButtonStyle;
                }
                if (pageNode.nextButtonStyle !== undefined) {
                    (pageComponent as any).nextButtonStyle = pageNode.nextButtonStyle;
                }
                if (pageNode.position !== undefined) {
                    (pageComponent as any).position = pageNode.position;
                }

                components.push(pageComponent);
            }
        }

        return components;
    };

    // Process root layout nodes
    let components: FormNode[];

    if (!unified.layout || unified.layout.length === 0) {
        // If layout is undefined or empty, generate a flat layout from properties
        const flatPropKeys: string[] = Object.keys(unified.properties);
        components = flatPropKeys.map((key: string) => {
            return mergeUnifiedField(
                (unified.properties as Record<string, any>)[key as string],
                dataModel
            );
        });
    } else {
        components = processLayoutNodes(unified.layout);
    }

    const settings: any = unified.settings ? { ...unified.settings } : {};
    const firstLayoutNode: LayoutNode | undefined = unified.layout && unified.layout[0];
    const firstComponent: FormNode | undefined = components[0];
    if ((firstLayoutNode && firstLayoutNode.type === 'page') ||
        (firstComponent && firstComponent.type === 'page')) {
        if (!Object.prototype.hasOwnProperty.call(settings, 'formType')) {
            settings.formType = 'wizard';
        }
    }

    return {
        version: unified.version,
        components,
        ...(Object.keys(settings).length > 0 ? { settings } : {})
    };
}

// eslint-disable-next-line valid-jsdoc
/**
 * @private
 */
function mergeUnifiedField(
    unifiedField: FieldProperties,
    dataModel?: Record<string, FieldDataType>
): FormNode {
    const hasOptions: boolean = unifiedField.options !== undefined && (unifiedField.options as any).length > 0;

    const component: FormNode = {
        id: unifiedField.id || generateId(unifiedField.widget || inferWidgetFromType(unifiedField.type || 'string', unifiedField.format, hasOptions)),
        name: unifiedField.name || '',
        type: unifiedField.widget || inferWidgetFromType(unifiedField.type || 'string', unifiedField.format, hasOptions) as any,
        label: unifiedField.label || unifiedField.id || ''
    };

    // Copy all data and UI properties from unified field
    const dataSchemaProps: Set<string> = new Set([
        'id', 'type', 'name', 'label', 'format', 'widget', 'defaultValue', 'required', 'options', 'expressionValue',
        'minLength', 'maxLength', 'minimum', 'maximum', 'minValue', 'maxValue',
        'minDate', 'maxDate', 'minTime', 'maxTime', 'regex', 'pattern', 'content', 'buttonType', 'textboxType'
    ]);

    Object.keys(unifiedField).forEach((key: string) => {
        if (!dataSchemaProps.has(key) && key !== 'id' && key !== 'name' && key !== 'type' && key !== 'label') {
            (component as any)[key as string] = (unifiedField as any)[key as string];
        }
    });

    // Copy specific data properties
    if (unifiedField.defaultValue !== undefined) {
        (component as any).defaultValue = unifiedField.defaultValue;
    }
    if (unifiedField.expressionValue !== undefined) {
        (component as any).expressionValue = unifiedField.expressionValue;
    }
    if (unifiedField.required !== undefined) {
        component.required = unifiedField.required;
    }
    if (unifiedField.content !== undefined) {
        (component as any).content = unifiedField.content;
    }
    if (unifiedField.buttonType !== undefined) {
        (component as any).buttonType = unifiedField.buttonType;
    }
    if (unifiedField.textboxType !== undefined) {
        (component as any).textboxType = unifiedField.textboxType;
    }
    if (unifiedField.options !== undefined) {
        (component as any).options = unifiedField.options;
    }
    if (unifiedField.minLength !== undefined) {
        (component as any).minLength = unifiedField.minLength;
    }
    if (unifiedField.maxLength !== undefined) {
        (component as any).maxLength = unifiedField.maxLength;
    }
    if (unifiedField.minValue !== undefined) {
        (component as any).minValue = unifiedField.minValue;
    }
    if (unifiedField.maxValue !== undefined) {
        (component as any).maxValue = unifiedField.maxValue;
    }
    if (unifiedField.minDate !== undefined) {
        (component as any).minDate = unifiedField.minDate;
    }
    if (unifiedField.maxDate !== undefined) {
        (component as any).maxDate = unifiedField.maxDate;
    }
    if (unifiedField.minTime !== undefined) {
        (component as any).minTime = unifiedField.minTime;
    }
    if (unifiedField.maxTime !== undefined) {
        (component as any).maxTime = unifiedField.maxTime;
    }
    if (unifiedField.pattern !== undefined) {
        (component as any).regex = unifiedField.pattern;
    }
    if (unifiedField.name && dataModel && Object.prototype.hasOwnProperty.call(dataModel, unifiedField.name)) {
        if (component.type === 'checkbox' || component.type === 'switch') {
            (component as any).checked = dataModel[unifiedField.name];
        }
        if (component.type === 'dataGrid') {
            (component as any).dataSource = dataModel[unifiedField.name];
        } else {
            component.defaultValue = dataModel[unifiedField.name];
        }
    }
    return component as FormNode;
}

// eslint-disable-next-line valid-jsdoc
/**
 * @private
 */
export function inferWidgetFromType(type: string, format?: string, hasOptions?: boolean): string {
    if (type === 'string') {
        if (format === 'date') {
            return 'date';
        }
        if (format === 'date-time') {
            return 'dateTime';
        }
        if (format === 'time') {
            return 'time';
        }
        if (format === 'email') {
            return 'email';
        }
        if (format === 'url') {
            return 'url';
        }
        // If options are present, default to dropdown for string types
        if (hasOptions) {
            return 'dropdown';
        }
        return 'textbox';
    }
    if (type === 'number') {
        return 'number';
    }
    if (type === 'boolean') {
        return 'checkbox';
    }
    if (type === 'array') {
        // For array type with options, use multiselect
        return 'multiselect';
    }
    if (type === 'button') {
        return 'button';
    }
    if (type === 'message') {
        return 'message';
    }
    if (type === 'sign') {
        return 'signature';
    }
    if (type === 'image') {
        return 'imageEditor';
    }
    if (type === 'file') {
        return 'fileUpload';
    }
    if (type === 'color') {
        return 'colorPicker';
    }
    if (type === 'grid') {
        return 'dataGrid';
    }
    if (type === 'matrix') {
        return 'matrix';
    }
    if (type === 'any') {
        return 'textbox';
    }
    return 'textbox';
}

// eslint-disable-next-line valid-jsdoc
/**
 * @private
 */
export function inferTypeFromWidget(widget: string): string {
    switch (widget) {
    case 'number':
    case 'rangeSlider':
    case 'rating':
        return 'number';
    case 'checkbox':
    case 'switch':
        return 'boolean';
    case 'multiselect':
    case 'checkboxGroup':
    case 'dynamicPanel':
        return 'array';
    case 'button':
        return 'button';
    case 'message':
        return 'message';
    case 'signature':
        return 'sign';
    case 'imageEditor':
        return 'image';
    case 'fileUpload':
        return 'file';
    case 'colorPicker':
        return 'color';
    case 'dataGrid':
        return 'grid';
    case 'matrix':
        return 'matrix';
    default:
        return 'string';
    }
}

/**
 * @private
 */
export interface FieldMatchResult {
    existingId: string;
    newDataId: string;
    confidence: 'exact' | 'high' | 'medium' | 'low';
    method: 'id' | 'label-exact' | 'label-fuzzy' | 'new';
    similarity?: number;
}

// eslint-disable-next-line valid-jsdoc
/**
 * @private
 */
function levenshteinDistance(str1: string, str2: string): number {
    const len1: number = str1.length;
    const len2: number = str2.length;
    const matrix: number[][] = [];

    // Initialize matrix
    for (let i: number = 0; i <= len1; i++) {
        matrix[i as number] = [i as number];
    }
    for (let j: number = 0; j <= len2; j++) {
        matrix[0][j as number] = j;
    }

    // Fill matrix
    for (let i: number = 1; i <= len1; i++) {
        for (let j: number = 1; j <= len2; j++) {
            const cost: number = str1[i - 1] === str2[j - 1] ? 0 : 1;
            matrix[i as number][j as number] = Math.min(
                matrix[i as number - 1][j as number] + 1,
                matrix[i as number][j - 1] + 1,
                matrix[i - 1][j - 1] + cost
            );
        }
    }

    return matrix[len1 as number][len2 as number];
}

// eslint-disable-next-line valid-jsdoc
/**
 * @private
 */
function calculateSimilarity(str1: string, str2: string): number {
    const distance: number = levenshteinDistance(str1.toLowerCase(), str2.toLowerCase());
    const maxLen: number = Math.max(str1.length, str2.length);
    if (maxLen === 0) {
        return 100;
    }
    return Math.round(((maxLen - distance) / maxLen) * 100);
}

// eslint-disable-next-line valid-jsdoc
/**
 * @private
 */
export function matchFieldWithIDPreservation(
    newDataField: DataField,
    existingUISchema: UISchema
): FieldMatchResult {
    // 1. Try exact ID match first
    if (existingUISchema.properties[newDataField.id]) {
        return {
            existingId: newDataField.id,
            newDataId: newDataField.id,
            confidence: 'exact',
            method: 'id',
            similarity: 100
        };
    }

    // 2. Try fuzzy match by ID (check if existing ID starts with new ID or vice versa)
    let bestIdMatch: FieldMatchResult | null = null;
    let bestLabelMatch: FieldMatchResult | null = null;

    const idMatchKeys: string[] = Object.keys(existingUISchema.properties);
    for (const existingId of idMatchKeys) {
        const existingUIField: UIField = (existingUISchema.properties as Record<string, UIField>)[existingId as string];

        // Skip if this is a layout container
        if (existingUIField.widget === 'table' || existingUIField.widget === 'panel' || existingUIField.widget === 'tabs') {
            continue;
        }

        // Check if one ID is a prefix of the other (common case: radio_123 vs radio_123_456)
        const newId: string = newDataField.id || '';
        const isPrefix: boolean = existingId.indexOf(newId + '_') === 0 || newId.indexOf(existingId + '_') === 0;

        if (isPrefix) {
            const minLen: number = Math.min(newId.length, existingId.length);
            const maxLen: number = Math.max(newId.length, existingId.length);
            const similarity: number = Math.round((minLen / maxLen) * 100);

            if (!bestIdMatch || (bestIdMatch.similarity && similarity > bestIdMatch.similarity)) {
                bestIdMatch = {
                    existingId: existingId,  // PRESERVE EXISTING ID
                    newDataId: newDataField.id,
                    confidence: similarity >= 90 ? 'high' : similarity >= 70 ? 'medium' : 'low',
                    method: 'id',
                    similarity
                };
            }
        } else {
            // Try Levenshtein distance for ID similarity
            const idSimilarity: number = calculateSimilarity(existingId, newId);

            // Only consider as potential match if very similar (≥85%)
            if (idSimilarity >= 85) {
                if (!bestIdMatch || (bestIdMatch.similarity && idSimilarity > bestIdMatch.similarity)) {
                    bestIdMatch = {
                        existingId: existingId,
                        newDataId: newDataField.id,
                        confidence: idSimilarity >= 90 ? 'high' : 'medium',
                        method: 'id',
                        similarity: idSimilarity
                    };
                }
            }
        }
    }

    // If we found a good ID match, use it
    if (bestIdMatch && bestIdMatch.similarity && bestIdMatch.similarity >= 70) {
        //console.log(`ID fuzzy match: "${newDataField.id}" → "${bestIdMatch.existingId}" (${bestIdMatch.similarity}% similar)`);
        return bestIdMatch;
    }

    // 3. Try fuzzy match by label
    const labelMatchKeys: string[] = Object.keys(existingUISchema.properties);
    for (const existingId of labelMatchKeys) {
        const existingUIField: UIField = (existingUISchema.properties as Record<string, UIField>)[existingId as string];

        // Skip if this is a layout container
        if (existingUIField.widget === 'table' || existingUIField.widget === 'panel' || existingUIField.widget === 'tabs') {
            continue;
        }

        // Get label from UI field or try to extract from ID
        const existingLabel: string = (existingUIField as any).label || existingId;
        const newLabel: string = newDataField.label || newDataField.id;

        if (!existingLabel || !newLabel) {
            continue;
        }
        const similarity: number = calculateSimilarity(existingLabel, newLabel);

        // Update best match if this is better
        if (!bestLabelMatch || (bestLabelMatch.similarity && similarity > bestLabelMatch.similarity)) {
            bestLabelMatch = {
                existingId: existingId,  // PRESERVE EXISTING ID
                newDataId: newDataField.id,
                confidence: similarity >= 90 ? 'high' : similarity >= 70 ? 'medium' : 'low',
                method: similarity === 100 ? 'label-exact' : 'label-fuzzy',
                similarity
            };
        }
    }

    // 4. Return best label match if similarity is good enough (≥70%)
    if (bestLabelMatch && bestLabelMatch.similarity && bestLabelMatch.similarity >= 70) {
        //console.log(`Label fuzzy match: "${newDataField.label}" → "${bestLabelMatch.existingId}" (${bestLabelMatch.similarity}% similar)`);
        return bestLabelMatch;
    }

    // 5. No match found - use new ID
    return {
        existingId: newDataField.id,
        newDataId: newDataField.id,
        confidence: 'exact',
        method: 'new',
        similarity: 100
    };
}

// eslint-disable-next-line valid-jsdoc
/**
 * @private
 */
export function mergeWithIDRemapping(
    newDataSchema: DataSchema,
    existingUISchema: UISchema
): FormSchema {
    const idMap: Map<string, string> = new Map<string, string>(); // newId → canonicalId
    const matchResults: FieldMatchResult[] = [];

    // Build ID mapping table
    const newDataPropKeys: string[] = Object.keys(newDataSchema.properties);
    for (const newId of newDataPropKeys) {
        const dataField: DataField = (newDataSchema.properties as Record<string, DataField>)[newId as string];
        const match: FieldMatchResult = matchFieldWithIDPreservation(dataField, existingUISchema);
        matchResults.push(match);
        idMap.set(newId, match.existingId || generateId(labelToFieldKey(dataField.label || '')));

        // Log remapping if IDs differ
        if (match.newDataId !== match.existingId) {
            //console.log(`ID remapped: ${match.newDataId} → ${match.existingId} (${match.method}, ${match.similarity}% similar)`);
        }
    }

    // Remap all data field IDs to canonical IDs
    const remappedDataFields: Record<string, DataField> = {};
    const newDataPropKeys2: string[] = Object.keys(newDataSchema.properties);
    for (const newId of newDataPropKeys2) {
        const dataField: DataField = (newDataSchema.properties as Record<string, DataField>)[newId as string];
        const canonicalId: string = idMap.get(newId) || newId;
        remappedDataFields[canonicalId as string] = {
            ...dataField,
            id: canonicalId  // Use canonical ID
        };
    }

    // Get existing field IDs from the layout
    const existingFieldIds: Set<string> = extractFieldIdsFromLayout(existingUISchema.layout);
    const newFieldIds: string[] = Object.keys(remappedDataFields).filter((id: string) => !existingFieldIds.has(id));

    //console.log(`📋 Existing fields in layout: ${existingFieldIds.size}, New fields: ${newFieldIds.length}`);
    // ✅ CHECK IF SUBMIT BUTTON EXISTS: Prevent duplicate submit buttons
    const existingUIValues: UIField[] = Object.keys(existingUISchema.properties).map(
        (k: string) => (existingUISchema.properties as Record<string, UIField>)[k as string]
    );
    const hasExistingSubmitButton: boolean = existingUIValues.some(
        (uiField: UIField) => uiField.widget === 'button'
    );

    // Filter out new submit buttons if one already exists
    const filteredNewFieldIds: string[] = newFieldIds.filter((id: string) => {
        const dataField: DataField = remappedDataFields[id as string];
        if ((dataField.type === 'button' && dataField.buttonType === 'submit') && hasExistingSubmitButton) {
            //console.log(`⚠️ Skipping new button "${dataField.label}" - submit button already exists in layout`);
            return false;
        }
        return true;
    });

    //console.log(`📋 New fields after filtering: ${filteredNewFieldIds.length}`);

    // Update layout references to use canonical IDs
    let remappedLayout: LayoutNode[] = remapLayoutIds(existingUISchema.layout, idMap);

    // Create UI properties for new fields that don't have them yet
    // ✅ Ensure all existing UI properties have _configured flag (add if missing from imported JSON)
    const enhancedUIProperties: Record<string, UIField> = {};
    const existingUIKeys: string[] = Object.keys(existingUISchema.properties);
    for (const key of existingUIKeys) {
        const uiField: UIField = (existingUISchema.properties as Record<string, UIField>)[key as string];
        enhancedUIProperties[key as string] = {
            ...uiField,
            _configured: uiField._configured !== undefined ? uiField._configured : true
        };
    }

    if (filteredNewFieldIds.length > 0) {
        //console.log(`➕ Adding ${filteredNewFieldIds.length} new fields to layout`);

        // Check if submit button exists and is at the last position (not moved by user)
        const lastNode: LayoutNode | undefined = remappedLayout[remappedLayout.length - 1];
        const isSubmitAtEnd: boolean = lastNode && lastNode.type === 'field' &&
            enhancedUIProperties[(lastNode as FieldNode).propertyId] && enhancedUIProperties[(lastNode as FieldNode).propertyId].widget === 'button';

        const newFieldNodes: FieldNode[] = [];

        // Generate default UI properties for new fields
        filteredNewFieldIds.forEach((id: string) => {
            const dataField: DataField = remappedDataFields[id as string];
            const hasOptions: boolean = dataField.options !== undefined && (dataField.options as any).length > 0;
            const widget: string = inferWidgetFromType(dataField.type, dataField.format, hasOptions);

            // ✅ Add default button styling
            const uiProperties: any = {
                widget,
                label: dataField.label,
                _configured: true
            };

            // Add primary styling for buttons
            if (widget === 'button') {
                uiProperties.isPrimary = true;
                uiProperties.name = 'defaultFormSubmit';
                uiProperties.cssClass = 'e-primary';
            }

            enhancedUIProperties[id as string] = uiProperties;

            newFieldNodes.push({
                // eslint-disable-next-line @typescript-eslint/prefer-as-const
                type: 'field' as 'field',
                propertyId: id
            });
        });

        // Apply same logic as App.tsx: insert before submit if it's at the end
        if (isSubmitAtEnd) {
            // Insert new fields BEFORE the submit button
            remappedLayout = [...remappedLayout.slice(0, -1), ...newFieldNodes, remappedLayout[remappedLayout.length - 1]];
            //console.log(`📐 Layout rebuilt: new fields inserted before submit button at end`);
        } else {
            // Submit moved or doesn't exist - add new fields at end
            remappedLayout = [...remappedLayout, ...newFieldNodes];
            //console.log(`📐 Layout rebuilt: new fields added at end`);
        }
    }

    // Merge to FormSchema using unified schema
    const unifiedProperties: Record<string, FieldProperties> = {};
    Object.keys(remappedDataFields).forEach((fieldKey: string) => {
        const dataField: DataField = remappedDataFields[fieldKey as string];
        const uiField: UIField = enhancedUIProperties[fieldKey as string];

        unifiedProperties[fieldKey as string] = {
            ...dataField,
            ...uiField,
            widget: (uiField && uiField.widget) || inferWidgetFromType(dataField.type, dataField.format, dataField.options !== undefined)
        } as FieldProperties;
    });

    const mergedSchema: FormSchema = mergeSchema({
        version: newDataSchema.version,
        properties: unifiedProperties,
        layout: remappedLayout,
        ...(newDataSchema.settings ? { settings: newDataSchema.settings } : {})
    });

    return mergedSchema;
}

// eslint-disable-next-line valid-jsdoc
/**
 * @private
 */
function remapLayoutIds(layout: LayoutNode[], idMap: Map<string, string>): LayoutNode[] {
    return layout.map((node: LayoutNode) => {
        if (node.type === 'field') {
            const fieldNode: FieldNode = node as FieldNode;
            const canonicalId: string = idMap.get(fieldNode.propertyId) || fieldNode.propertyId;
            return {
                ...fieldNode,
                propertyId: canonicalId
            };
        } else if (node.type === 'table') {
            const tableNode: TableNode = node as TableNode;
            return {
                ...tableNode,
                cells: tableNode.cells.map((row: TableCell[]) =>
                    row.map((cell: TableCell) => ({
                        ...cell,
                        children: remapLayoutIds(cell.children, idMap)
                    }))
                )
            };
        } else if (node.type === 'panel') {
            const panelNode: PanelNode = node as PanelNode;
            return {
                ...panelNode,
                children: remapLayoutIds(panelNode.children, idMap)
            };
        } else if (node.type === 'tabs') {
            const tabsNode: TabsNode = node as TabsNode;
            return {
                ...tabsNode,
                tabs: tabsNode.tabs.map((tab: any) => ({
                    ...tab,
                    children: remapLayoutIds(tab.children, idMap)
                }))
            };
        } else if (node.type === 'card') {
            const cardNode: CardNode = node as CardNode;
            return {
                ...cardNode,
                children: remapLayoutIds(cardNode.children, idMap)
            };
        } else if (node.type === 'page') {
            const pageNode: PageNode = node as PageNode;
            return {
                ...pageNode,
                children: remapLayoutIds(pageNode.children, idMap)
            };
        } else if (node.type === 'dynamicPanel') {
            const dynamicPanelNode: DynamicPanelNode = node as DynamicPanelNode;
            return {
                ...dynamicPanelNode,
                propertyId: dynamicPanelNode.propertyId
                    ? (idMap.get(dynamicPanelNode.propertyId) || dynamicPanelNode.propertyId)
                    : undefined,
                children: remapLayoutIds(dynamicPanelNode.children, idMap)
            };
        }
        return node;
    });
}

// eslint-disable-next-line valid-jsdoc
/**
 * @private
 */
export function extractFieldIdsFromLayout(layout: LayoutNode[]): Set<string> {
    const fieldIds: Set<string> = new Set<string>();

    const stack: LayoutNode[] = [...layout];
    while (stack.length > 0) {
        const node: LayoutNode = stack.shift()!;

        if (node.type === 'field') {
            fieldIds.add((node as FieldNode).propertyId);
        } else if (node.type === 'table') {
            (node as TableNode).cells.forEach((row: TableCell[]) =>
                row.forEach((cell: TableCell) => stack.push(...cell.children))
            );
        } else if (node.type === 'panel') {
            stack.push(...(node as PanelNode).children);
        } else if (node.type === 'tabs') {
            (node as TabsNode).tabs.forEach((tab: any) => stack.push(...tab.children));
        } else if (node.type === 'card') {
            stack.push(...(node as CardNode).children);
        } else if (node.type === 'dynamicPanel') {
            const dynamicPanelNode: DynamicPanelNode = node as DynamicPanelNode;
            if (dynamicPanelNode.propertyId) {
                fieldIds.add(dynamicPanelNode.propertyId);
            }
            stack.push(...dynamicPanelNode.children);
        } else if (node.type === 'page') {
            stack.push(...(node as PageNode).children);
        }
    }

    return fieldIds;
}

// eslint-disable-next-line valid-jsdoc
/**
 * @private
 */
export function convertComponentsToDataSchema(components: FormNode[]): DataSchema {
    const properties: Record<string, DataField> = {};
    const seenComponentIds: Set<string> = new Set<string>(); // Track component IDs to prevent duplicates

    // Flatten all components (including nested ones)
    const stack: FormNode[] = [...components];

    while (stack.length > 0) {
        const comp: FormNode = stack.shift()!;

        // Infer semantic type from component
        // eslint-disable-next-line @typescript-eslint/tslint/config
        const semanticType = UI_TYPE_TO_SEMANTIC_TYPE[comp.type];

        // Skip presentation-only widgets (button, message, etc.) - they have null semantic type
        if (semanticType === null) {
            // Still process nested children for layout containers
            if (comp.children && comp.children.length) {
                stack.unshift(...comp.children);
            }
            if (comp.tabItems && comp.tabItems.length) {
                for (const tab of comp.tabItems) {
                    if (tab.content && tab.content.length) {
                        stack.unshift(...tab.content);
                    }
                }
            }
            if (comp.tableCells && comp.tableCells.length) {
                for (const row of comp.tableCells) {
                    for (const cell of row) {
                        if (cell.length) {
                            stack.unshift(...cell);
                        }
                    }
                }
            }
            continue; // Skip adding to data schema
        }

        // ✅ DEDUPLICATION: Skip if we've already processed this component ID
        if (seenComponentIds.has(comp.id)) {
            //console.log(`⚠️ Skipping duplicate component: ${comp.id} (${comp.label})`);
            // Still process nested children
            if (comp.children && comp.children.length) {
                stack.unshift(...comp.children);
            }
            if (comp.tabItems && comp.tabItems.length) {
                for (const tab of comp.tabItems) {
                    if (tab.content && tab.content.length) {
                        stack.unshift(...tab.content);
                    }
                }
            }
            if (comp.tableCells && comp.tableCells.length) {
                for (const row of comp.tableCells) {
                    for (const cell of row) {
                        if (cell.length) {
                            stack.unshift(...cell);
                        }
                    }
                }
            }
            continue;
        }

        seenComponentIds.add(comp.id);
        // Generate fieldKey from label or ID
        const baseFieldKey: string = labelToFieldKey(comp.label || comp.id, comp.id);
        const fieldKey: string = makeUniqueFieldKey(baseFieldKey, new Set(Object.keys(properties)), comp.id);
        const dataField: DataField = extractDataField(comp, semanticType || { type: 'any' });
        properties[fieldKey as string] = dataField;

        // Process nested children
        if (comp.children && comp.children.length) {
            stack.unshift(...comp.children);
        }

        // Process tab items
        if (comp.tabItems && comp.tabItems.length) {
            for (const tab of comp.tabItems) {
                if (tab.content && tab.content.length) {
                    stack.unshift(...tab.content);
                }
            }
        }

        // Process table cells
        if (comp.tableCells && comp.tableCells.length) {
            for (const row of comp.tableCells) {
                for (const cell of row) {
                    // cell is FormNode[], not an object with .components
                    if (cell.length) {
                        stack.unshift(...cell);
                    }
                }
            }
        }
    }

    return {
        version: '1.0',
        properties
    };
}
