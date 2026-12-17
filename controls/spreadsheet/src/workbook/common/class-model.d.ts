import { ChildProperty, Property, Complex, Collection } from '@syncfusion/ej2-base';import { FontFamily, TextAlign, VerticalAlign, FontWeight, FontStyle, TextDecoration, HighlightCell, ChartType, ChartTheme, AutoFillType, FormControlType, FormControlState } from './enum';import { ValidationType, ValidationOperator, TopBottom, DataBar, ColorScale, IconSet, CFColor } from './enum';import { CellModel } from '../base';import { LabelPosition, LegendPosition, ChartShape, ShapeType } from './enum';

/**
 * Interface for a class CellStyle
 */
export interface CellStyleModel {

    /**
     * Specifies font family to the cell.
     *
     * @default 'Calibri'
     */
    fontFamily?: FontFamily;

    /**
     * Specifies vertical align to the cell.
     *
     * @default 'bottom'
     */
    verticalAlign?: VerticalAlign;

    /**
     * Specifies text align style to the cell.
     *
     * @default 'left'
     */
    textAlign?: TextAlign;

    /**
     * Specifies text indent style to the cell.
     *
     * @default '0pt'
     */
    textIndent?: string;

    /**
     * Specifies font color to the cell.
     *
     * @default '#000000'
     */
    color?: string;

    /**
     * Specifies background color to the cell.
     *
     * @default '#ffffff'
     */
    backgroundColor?: string;

    /**
     * Specifies font weight to the cell.
     *
     * @default 'normal'
     */
    fontWeight?: FontWeight;

    /**
     * Specifies font style to the cell.
     *
     * @default 'normal'
     */
    fontStyle?: FontStyle;

    /**
     * Specifies font size to the cell.
     *
     * @default '11pt'
     */
    fontSize?: string;

    /**
     * Specifies text decoration to the cell.
     *
     * @default 'none'
     * @aspIgnore
     */
    textDecoration?: TextDecoration;

    /**
     * Specifies border of the cell.
     *
     * @default ''
     */
    border?: string;

    /**
     * Specifies top border of the cell.
     *
     * @default ''
     */
    borderTop?: string;

    /**
     * Specifies bottom border of the cell.
     *
     * @default ''
     */
    borderBottom?: string;

    /**
     * Specifies left border of the cell.
     *
     * @default ''
     */
    borderLeft?: string;

    /**
     * Specifies right border of the cell.
     *
     * @default ''
     */
    borderRight?: string;

}

/**
 * Interface for a class FilterCollection
 */
export interface FilterCollectionModel {

    /**
     * Specifies the sheet index of the filter collection.
     *
     * @default null
     */
    sheetIndex?: number;

    /**
     * Specifies the range of the filter collection.
     *
     * @default []
     */
    filterRange?: string;

    /**
     * Specifies the sheet has filter or not.
     *
     * @default false
     */
    hasFilter?: boolean;

    /**
     * Specifies the filtered column collection.
     *
     * @default []
     */
    column?: number[];

    /**
     * Specifies the condition for column filtering.
     *
     * @default []
     */
    criteria?: string[];

    /**
     * Specifies the value for column filtering.
     *
     * @default []
     */
    value?: (string | number | boolean | Date)[];

    /**
     * Specifies the data type of column filtering.
     *
     * @default []
     */
    dataType?: string[];

    /**
     * Specifies the predicate type of column filtering.
     *
     * @default []
     */
    predicates?: string[];

}

/**
 * Interface for a class SortCollection
 */
export interface SortCollectionModel {

    /**
     * Specifies the range of the sort collection.
     *
     */
    sortRange?: string;

    /**
     * Specifies the sorted column collection.
     *
     */
    columnIndex?: number;

    /**
     * Specifies the order for sorting.
     *
     */
    order?: string;

    /**
     * Specifies the order for sorting.
     *
     */
    sheetIndex?: number;

}

/**
 * Interface for a class DefineName
 */
export interface DefineNameModel {

    /**
     * Specifies a unique name for the defined name, which can be used in formulas.
     *
     * @default ''
     */
    name?: string;

    /**
     * Defines the scope of the name.
     * If not specified, the name is scoped to the entire workbook.
     * If a sheet name is provided, the name will be available only within that specific sheet.
     *
     * @default ''
     */
    scope?: string;

    /**
     * Provides a comment or description for the defined name.
     *
     * @default ''
     */
    comment?: string;

    /**
     * Specifies the cell or range reference associated with the defined name.
     * The reference can be provided with or without the `=` prefix.
     *
     * @default ''
     */
    refersTo?: string;

}

/**
 * Interface for a class ProtectSettings
 */
export interface ProtectSettingsModel {

    /**
     * Specifies to allow selection in spreadsheet.
     *
     * @default false
     */
    selectCells?: boolean;

    /**
     * Specifies to allow selection only for unlocked cells in spreadsheet.
     *
     * @default false
     */
    selectUnLockedCells?: boolean;

    /**
     * specifies to allow formating in cells.
     *
     * @default false
     */
    formatCells?: boolean;

    /**
     * Specifies to allow format rows in spreadsheet.
     *
     * @default false
     */
    formatRows?: boolean;

    /**
     * Specifies to allow format columns in spreadsheet.
     *
     * @default false
     */
    formatColumns?: boolean;

    /**
     * Specifies to allow insert Hyperlink in Spreadsheet.
     *
     * @default false
     */
    insertLink?: boolean;

}

/**
 * Interface for a class Hyperlink
 */
export interface HyperlinkModel {

    /**
     * Specifies Hyperlink Address.
     *
     * @default ''
     */
    address?: string;

}

/**
 * Interface for a class Validation
 */
export interface ValidationModel {

    /**
     * Specifies Validation Type.
     *
     * @default 'WholeNumber'
     */
    type?: ValidationType;

    /**
     * Specifies Validation Operator.
     *
     * @default 'Between'
     */
    operator?: ValidationOperator;

    /**
     * Specifies Validation Minimum Value.
     *
     * @default ''
     */
    value1?: string;

    /**
     * Specifies Validation Maximum Value.
     *
     * @default ''
     */
    value2?: string;

    /**
     * Specifies IgnoreBlank option in Data Validation.
     *
     * @default true
     */
    ignoreBlank?: boolean;

    /**
     * Specifies InCellDropDown option in Data Validation.
     *
     * @default true
     */
    inCellDropDown?: boolean;

    /**
     * specifies to allow Highlight Invalid Data.
     *
     * @default false
     */
    isHighlighted?: boolean;

    /**
     * Specifies address for validation within the same column.
     *
     * @default ''
     * @hidden
     */
    address?: string;

}

/**
 * Interface for a class Format
 */
export interface FormatModel {

    /**
     * Specifies the number format code to display value in specified number format.
     *
     * @default 'General'
     */
    format?: string;

    /**
     * Specifies the cell style options.
     *
     * @default {}
     */
    style?: CellStyleModel;

    /**
     * Specifies the range is locked or not, for allow edit range in spreadsheet protect option.
     *
     * @default true
     */
    isLocked?: boolean;

}

/**
 * Interface for a class ConditionalFormat
 */
export interface ConditionalFormatModel {

    /**
     * Specifies Conditional formatting Type.
     *
     * @default 'GreaterThan'
     * @aspIgnore
     */
    type?: HighlightCell | TopBottom | DataBar | ColorScale | IconSet;

    /**
     * Specifies format.
     *
     * @default {}
     */
    format?: FormatModel;

    /**
     * Specifies Conditional formatting Highlight Color.
     *
     * @default 'RedFT'
     */
    cFColor?: CFColor;

    /**
     * Specifies Conditional formatting Value.
     *
     * @default ''
     */
    value?: string;

    /**
     * Specifies Conditional formatting range.
     *
     * @default ''
     */
    range?: string;

    /**
     * Specifies Conditional formatting action.
     *
     * @hidden
     * @default ''
     */
    action?: string;

}

/**
 * Interface for a class LegendSettings
 */
export interface LegendSettingsModel {

    /**
     * If set to true, legend will be visible.
     *
     * @default true
     */
    visible?: boolean;

    /**
     * Position of the legend in the chart are,
     * * Auto: Places the legend based on area type.
     * * Top: Displays the legend at the top of the chart.
     * * Left: Displays the legend at the left of the chart.
     * * Bottom: Displays the legend at the bottom of the chart.
     * * Right: Displays the legend at the right of the chart.
     *
     * @default 'Auto'
     */
    position?: LegendPosition;

}

/**
 * Interface for a class DataLabelSettings
 */
export interface DataLabelSettingsModel {

    /**
     * If set true, data label for series renders.
     *
     * @default false
     */
    visible?: boolean;

    /**
     * Specifies the position of the data label. They are,
     * * Outer: Positions the label outside the point.
     * * top: Positions the label on top of the point.
     * * Bottom: Positions the label at the bottom of the point.
     * * Middle: Positions the label to the middle of the point.
     * * Auto: Positions the label based on series.
     *
     * @default 'Auto'
     */
    position?: LabelPosition;

}

/**
 * Interface for a class Border
 */
export interface BorderModel {

    /**
     * The color of the border that accepts value in hex and rgba as a valid CSS color string.
     *
     * @default ''
     */
    color?: string;

    /**
     * The width of the border in pixels.
     *
     * @default 1
     */
    width?: number;

}

/**
 * Interface for a class MarkerSettings
 */
export interface MarkerSettingsModel {

    /**
     * If set to true the marker for series is rendered. This is applicable only for line and area type series.
     *
     * @default false
     */
    visible?: boolean;

    /**
     * The different shape of a marker:
     * * Circle
     * * Triangle
     * * Diamond
     * * Plus
     * * None
     *
     * @default 'Circle'
     */
    shape?: ChartShape;

    /**
     * The size of the marker in pixels.
     *
     * @default 5
     */
    size?: number;

    /**
     * The fill color of the marker that accepts value in hex and rgba as a valid CSS color string. By default, it will take series color.
     * This property will work only if the `isFilled` property is set to true.
     *
     * @default null
     */
    fill?: string;

    /**
     * By default, the marker gets filled with the fill color. If set to false, the marker background will be transparent.
     *
     * @default true
     */
    isFilled?: boolean;

    /**
     * Options for customizing the border of a marker.
     *
     * @default {}
     */
    border?: BorderModel;

}

/**
 * Interface for a class MajorGridLines
 */
export interface MajorGridLinesModel {

    /**
     * The width of the line in pixels.
     *
     * @default 0
     */
    width?: number;

}

/**
 * Interface for a class MinorGridLines
 */
export interface MinorGridLinesModel {

    /**
     * The width of the line in pixels.
     *
     * @default 0
     */
    width?: number;

}

/**
 * Interface for a class Axis
 */
export interface AxisModel {

    /**
     * Specifies the title of an axis.
     *
     * @default ''
     */
    title?: string;

    /**
     * Options for customizing major grid lines.
     *
     * @default {}
     */
    majorGridLines?: MajorGridLinesModel;

    /**
     * Options for customizing minor grid lines.
     *
     * @default {}
     */
    minorGridLines?: MinorGridLinesModel;

    /**
     * If set to true, axis label will be visible.
     *
     * @default true
     */
    visible?: boolean;

}

/**
 * Interface for a class Chart
 */
export interface ChartModel {

    /**
     * Specifies the type of a chart.
     *
     * @default 'Line'
     */
    type?: ChartType;

    /**
     * Specifies the theme of a chart.
     *
     * @default 'Material'
     */
    theme?: ChartTheme;

    /**
     * Specifies to switch the row or a column.
     *
     * @default false
     */
    isSeriesInRows?: boolean;

    /**
     * Options to configure the marker
     *
     * @default {}
     */
    markerSettings?: MarkerSettingsModel;

    /**
     * Specifies the selected range or specified range.
     *
     * @default ''
     */
    range?: string;

    /**
     * Specifies chart element id.
     *
     * @default ''
     */
    id?: string;

    /**
     * Title of the chart
     *
     * @default ''
     */
    title?: string;

    /**
     * Specifies the height of the chart.
     *
     * @default 290
     */
    height?: number;

    /**
     * Specifies the width of the chart.
     *
     * @default 480
     */
    width?: number;

    /**
     * Specifies the top position of the chart.
     *
     * @default 0
     * @hidden
     */
    top?: number;

    /**
     * Specifies the left side of the chart.
     *
     * @default 0
     * @hidden
     */
    left?: number;

    /**
     * Options for customizing the legend of the chart.
     *
     * @default {}
     */
    legendSettings?: LegendSettingsModel;

    /**
     * Options to configure the horizontal axis.
     *
     * @default {}
     */
    primaryXAxis?: AxisModel;

    /**
     * Options to configure the vertical axis.
     *
     * @default {}
     */
    primaryYAxis?: AxisModel;

    /**
     * The data label for the series.
     *
     * @default {}
     */
    dataLabelSettings?: DataLabelSettingsModel;

}

/**
 * Interface for a class Image
 */
export interface ImageModel {

    /**
     * Specifies the image source.
     *
     * @default ''
     */
    src?: string;

    /**
     * Specifies image element id.
     *
     * @default ''
     */
    id?: string;

    /**
     * Specifies the height of the image.
     *
     * @default 300
     * @asptype double
     */
    height?: number;

    /**
     * Specifies the width of the image.
     *
     * @default 400
     * @asptype double
     */
    width?: number;

    /**
     * Specifies the height of the image.
     *
     * @default 0
     * @asptype double
     */
    top?: number;

    /**
     * Specifies the width of the image.
     *
     * @default 0
     * @asptype double
     */
    left?: number;

}

/**
 * Interface for a class RichText
 */
export interface RichTextModel {

    /**
     * Specifies the text content of the segment.
     *
     * @default ''
     */
    text?: string;

    /**
     * Specifies the style of the segment using CellStyleModel, which represents the general cell styling configuration.
     * However, in a rich text segment, only the superscript or subscript options are supported.
     *
     * @default {}
     */
    style?: CellStyleModel;

}

/**
 * Interface for a class CommentReply
 */
export interface CommentReplyModel {

    /**
     * Specifies the author of the reply.
     * If not set, the reply will not display an author name.
     *
     * @default ''
     */
    author?: string;

    /**
     * Defines the text content of the reply.
     *
     * @default ''
     */
    text?: string;

    /**
     * Indicates the date and time when the reply was created.
     * If not set, the reply will not show a time-stamp.
     *
     * @default null
     */
    createdTime?: string | Date;

}

/**
 * Interface for a class ThreadedComment
 */
export interface ThreadedCommentModel {

    /**
     * Specifies the author of the comment.
     * If not set, the comment will not display an author name.
     *
     * @default ''
     */
    author?: string;

    /**
     * Defines the text content of the comment.
     * If not set, the comment will appear blank until content is added.
     *
     * @default ''
     */
    text?: string;

    /**
     * Indicates the date and time when the comment was created.
     * If not set, the comment will not show a time-stamp.
     *
     * @default null
     */
    createdTime?: string | Date;

    /**
     * Indicates whether the comment thread is marked as resolved.
     * If not set, the thread remains active and unresolved.
     * Set this to `true` when the discussion in the thread is complete and no further replies are expected.
     *
     * @default false
     */
    isResolved?: boolean;

    /**
     * Contains the collection of replies associated with the comment.
     * If not set, the comment has no replies.
     *
     * @default []
     */
    replies?: CommentReplyModel[];

}

/**
 * Interface for a class ShapeStyle
 */
export interface ShapeStyleModel {

    /**
     * Specifies the fill color of the shape.
     * Accepts any valid CSS color value.
     *
     * @default '#ffffff'
     */
    backgroundColor?: string;

    /**
     * Specifies the outline settings of the shape.
     *
     * The value must be specified in the format:
     * '<width>px <style> <color>'.
     *
     * Examples:
     * '1px solid red'
     * '2px dashed #000000'
     * '3px dotted blue'
     *
     * @default ''
     */
    outline?: string;

    /**
     * Specifies the font color of the shape text.
     *
     * @default '#000000'
     */
    color?: string;

    /**
     * Specifies the font family of the shape text.
     *
     * @default 'Calibri'
     * @hidden
     */
    fontFamily?: FontFamily;

    /**
     * Specifies the font weight of the shape text.
     *
     * @default 'normal'
     */
    fontWeight?: FontWeight;

    /**
     * Specifies the font style of the shape text.
     *
     * @default 'normal'
     */
    fontStyle?: FontStyle;

    /**
     * Specifies the font size of the shape text.
     *
     * @default '11pt'
     */
    fontSize?: string;

    /**
     * Specifies the text decoration applied to the shape text.
     *
     * Supported values include:
     * 'none',
     * 'underline',
     * 'line-through',
     * and 'underline line-through'.
     *
     * @default 'none'
     */
    textDecoration?: TextDecoration;

}

/**
 * Interface for a class Shape
 */
export interface ShapeModel {

    /**
     * Specifies the unique shape identifier.
     *
     * @default ''
     */
    id?: string;

    /**
     * Specifies the workbook shape type.
     *
     * @default 'Rect'
     */
    type?: ShapeType;

    /**
     * Specifies the worksheet location where the shape is anchored.
     * The value can be provided as:
     * - A cell reference string (for example, 'C5')
     * - A zero-based row and column index array (for example, [0, 0])
     * If the `left` and `top` properties are not specified,
     * the shape position is automatically calculated from the referenced cell.
     *
     * @default null
     */
    address?: string | number[];

    /**
     * Specifies the left position of the shape, in pixels.
     *
     * @default 0
     */
    left?: number;

    /**
     * Specifies the top position of the shape, in pixels.
     *
     * @default 0
     */
    top?: number;

    /**
     * Specifies the width of the shape, in pixels.
     *
     * @default 0
     */
    width?: number;

    /**
     * Specifies the height of the shape, in pixels.
     *
     * @default 0
     */
    height?: number;

    /**
     * Specifies the text content of the shape.
     *
     * @default ''
     */
    text?: string;

    /**
     * Specifies whether the shape is a Text Box type.
     *
     * @default false
     */
    isTextBox?: boolean;

    /**
     * Specifies the visual style of the shape.
     *
     * @default {}
     */
    style?: ShapeStyleModel;

    /**
     * Specifies the rich text segments for shape text.
     *
     * @default []
     */
    richText?: RichTextModel[];

    /**
     * Specifies the shape rotation angle.
     *
     * @default 0
     */
    rotation?: number;

}

/**
 * Interface for a class AutoFillSettings
 */
export interface AutoFillSettingsModel {

    /**
     * Specifies the auto fill settings. The possible values are
     *
     * * CopyCells: To update the copied cells of the selected range.
     * * FillSeries: To update the filled series of the selected range.
     * * FillFormattingOnly: To fill the formats only for the selected range.
     * * FillWithoutFormatting: To fill without the format of the selected range.
     *
     * @default 'FillSeries'
     */
    fillType?: AutoFillType;

    /**
     * Specifies whether fill options need to shown or not.
     *
     * @default true
     */
    showFillOptions?: boolean;

}

/**
 * Interface for a class FormControl
 */
export interface FormControlModel {

    /**
     * Specifies the type of the form control.
     * The supported values are `CheckBox`, `RadioButton`, and `DropDown`.
     *
     * @default null
     */
    type?: FormControlType;

    /**
     * Specifies the cell address where the form control should be inserted.
     * The value can be provided as a cell reference string (for example, `C5`)
     * or as a zero-based row and column index array (for example, `[0, 0]`).
     * If the top and left properties are not set, those values will be calculated based on the specified cell address.
     *
     * @default null
     */
    address?: string | number[];

    /**
     * Specifies the top position of the form control in pixels.
     *
     * @default 0
     */
    top?: number;

    /**
     * Specifies the left position of the form control in pixels.
     *
     * @default 0
     */
    left?: number;

    /**
     * Specifies the width of the form control in pixels.
     *
     * @default 0
     */
    width?: number;

    /**
     * Specifies the height of the form control in pixels.
     *
     * @default 0
     */
    height?: number;

    /**
     * Specifies the linked cell reference (for example, `A1` or `Sheet1!A1`).
     * The linked cell is updated when the form control value changes.
     *
     * @default ''
     */
    cellLink?: string;

    /**
     * Specifies the label text displayed for the form control. Applicable to **CheckBox** and **RadioButton** controls.
     *
     * @default ''
     */
    text?: string;

    /**
     * Specifies the state of the form control. Applicable to **CheckBox** and **RadioButton** controls.
     * - For **CheckBox**, the supported values are `Checked`, `Unchecked`, and `Mixed`.
     * - For **RadioButton**, the supported values are `Checked` and `Unchecked`.
     *
     * @default 'Unchecked'
     */
    value?: FormControlState;

    /**
     * Specifies the cell range that provides the items for the **DropDown** control. Applicable to **DropDown** controls.
     *
     * @default ''
     */
    inputRange?: string;

    /**
     * Specifies the zero-based index of the selected item in the **DropDown** control. Applicable to **DropDown** controls.
     *
     * @default -1
     */
    selectedIndex?: number;

}