import { ChildProperty, Property, Complex, Collection } from '@syncfusion/ej2-base';
import { FontFamily, TextAlign, VerticalAlign, FontWeight, FontStyle, TextDecoration, HighlightCell, ChartType, ChartTheme, AutoFillType, FormControlType, FormControlState } from './enum';
import { ValidationType, ValidationOperator, TopBottom, DataBar, ColorScale, IconSet, CFColor } from './enum';
import { CellStyleModel, FormatModel, LegendSettingsModel, AxisModel, DataLabelSettingsModel, ChartModel, MarkerSettingsModel, BorderModel, ThreadedCommentModel, ShapeStyleModel, RichTextModel, ShapeModel } from './class-model';
import { CellModel } from '../base';
import { LabelPosition, LegendPosition, ChartShape, ShapeType } from './enum';
import { MajorGridLinesModel, MinorGridLinesModel, CommentReplyModel } from './class-model';

/**
 * Represents the cell style.
 */
export class CellStyle extends ChildProperty<CellStyle> {
    /**
     * Specifies font family to the cell.
     *
     * @default 'Calibri'
     */
    @Property('Calibri')
    public fontFamily: FontFamily;

    /**
     * Specifies vertical align to the cell.
     *
     * @default 'bottom'
     */
    @Property('bottom')
    public verticalAlign: VerticalAlign;

    /**
     * Specifies text align style to the cell.
     *
     * @default 'left'
     */
    @Property('left')
    public textAlign: TextAlign;

    /**
     * Specifies text indent style to the cell.
     *
     * @default '0pt'
     */
    @Property('0pt')
    public textIndent: string;

    /**
     * Specifies font color to the cell.
     *
     * @default '#000000'
     */
    @Property('#000000')
    public color: string;

    /**
     * Specifies background color to the cell.
     *
     * @default '#ffffff'
     */
    @Property('#ffffff')
    public backgroundColor: string;

    /**
     * Specifies font weight to the cell.
     *
     * @default 'normal'
     */
    @Property('normal')
    public fontWeight: FontWeight;

    /**
     * Specifies font style to the cell.
     *
     * @default 'normal'
     */
    @Property('normal')
    public fontStyle: FontStyle;

    /**
     * Specifies font size to the cell.
     *
     * @default '11pt'
     */
    @Property('11pt')
    public fontSize: string;

    /**
     * Specifies text decoration to the cell.
     *
     * @default 'none'
     * @aspIgnore
     */
    @Property('none')
    public textDecoration: TextDecoration;

    /**
     * Specifies border of the cell.
     *
     * @default ''
     */
    @Property('')
    public border: string;

    /**
     * Specifies top border of the cell.
     *
     * @default ''
     */
    @Property('')
    public borderTop: string;

    /**
     * Specifies bottom border of the cell.
     *
     * @default ''
     */
    @Property('')
    public borderBottom: string;

    /**
     * Specifies left border of the cell.
     *
     * @default ''
     */
    @Property('')
    public borderLeft: string;

    /**
     * Specifies right border of the cell.
     *
     * @default ''
     */
    @Property('')
    public borderRight: string;

    /** @hidden */
    public bottomPriority: boolean;
}

/**
 * Represents the Filter Collection.
 *
 */
export class FilterCollection extends ChildProperty<FilterCollection> {
    /**
     * Specifies the sheet index of the filter collection.
     *
     * @default null
     */
    @Property()
    public sheetIndex: number;

    /**
     * Specifies the range of the filter collection.
     *
     * @default []
     */
    @Property()
    public filterRange: string;

    /**
     * Specifies the sheet has filter or not.
     *
     * @default false
     */
    @Property(false)
    public hasFilter: boolean;

    /**
     * Specifies the filtered column collection.
     *
     * @default []
     */
    @Property()
    public column: number[];

    /**
     * Specifies the condition for column filtering.
     *
     * @default []
     */
    @Property()
    public criteria: string[];

    /**
     * Specifies the value for column filtering.
     *
     * @default []
     */
    @Property()
    public value: (string | number | boolean | Date)[];

    /**
     * Specifies the data type of column filtering.
     *
     * @default []
     */
    @Property()
    public dataType: string[];

    /**
     * Specifies the predicate type of column filtering.
     *
     * @default []
     */
    @Property()
    public predicates: string[];
}

/**
 * Represents the sort Collection.
 *
 */
export class SortCollection extends ChildProperty<SortCollection> {

    /**
     * Specifies the range of the sort collection.
     *
     */
    @Property()
    public sortRange: string;

    /**
     * Specifies the sorted column collection.
     *
     */
    @Property()
    public columnIndex: number;

    /**
     * Specifies the order for sorting.
     *
     */
    @Property()
    public order: string;

    /**
     * Specifies the order for sorting.
     *
     */
    @Property()
    public sheetIndex: number;

}

/**
 * Represents a defined name in the spreadsheet.
 * A defined name is a meaningful identifier that refers to a specific cell or range, and can be used in formulas.
 */
export class DefineName extends ChildProperty<DefineName> {
    /**
     * Specifies a unique name for the defined name, which can be used in formulas.
     *
     * @default ''
     */
    @Property('')
    public name: string;

    /**
     * Defines the scope of the name.
     * If not specified, the name is scoped to the entire workbook.
     * If a sheet name is provided, the name will be available only within that specific sheet.
     *
     * @default ''
     */
    @Property('')
    public scope: string;

    /**
     * Provides a comment or description for the defined name.
     *
     * @default ''
     */
    @Property('')
    public comment: string;

    /**
     * Specifies the cell or range reference associated with the defined name.
     * The reference can be provided with or without the `=` prefix.
     *
     * @default ''
     */
    @Property('')
    public refersTo: string;
}

/**
 * Configures the Protect behavior for the spreadsheet.
 *
 */
export class ProtectSettings extends ChildProperty<ProtectSettings> {
    /**
     * Specifies to allow selection in spreadsheet.
     *
     * @default false
     */
    @Property(false)
    public selectCells: boolean;

    /**
     * Specifies to allow selection only for unlocked cells in spreadsheet.
     *
     * @default false
     */
    @Property(false)
    public selectUnLockedCells: boolean;

    /**
     * specifies to allow formating in cells.
     *
     * @default false
     */
    @Property(false)
    public formatCells: boolean;

    /**
     * Specifies to allow format rows in spreadsheet.
     *
     * @default false
     */
    @Property(false)
    public formatRows: boolean;

    /**
     * Specifies to allow format columns in spreadsheet.
     *
     * @default false
     */
    @Property(false)
    public formatColumns: boolean;

    /**
     * Specifies to allow insert Hyperlink in Spreadsheet.
     *
     * @default false
     */
    @Property(false)
    public insertLink: boolean;
}

/**
 * Represents the Hyperlink.
 *
 */
export class Hyperlink extends ChildProperty<Hyperlink> {
    /**
     * Specifies Hyperlink Address.
     *
     * @default ''
     */
    @Property('')
    public address: string;

}

/**
 * Represents the DataValidation.
 */
export class Validation extends ChildProperty<Validation> {
    /**
     * Specifies Validation Type.
     *
     * @default 'WholeNumber'
     */
    @Property('WholeNumber')
    public type: ValidationType;

    /**
     * Specifies Validation Operator.
     *
     * @default 'Between'
     */
    @Property('Between')
    public operator: ValidationOperator;

    /**
     * Specifies Validation Minimum Value.
     *
     * @default ''
     */
    @Property('0')
    public value1: string;

    /**
     * Specifies Validation Maximum Value.
     *
     * @default ''
     */
    @Property('0')
    public value2: string;

    /**
     * Specifies IgnoreBlank option in Data Validation.
     *
     * @default true
     */
    @Property(true)
    public ignoreBlank: boolean;

    /**
     * Specifies InCellDropDown option in Data Validation.
     *
     * @default true
     */
    @Property(true)
    public inCellDropDown: boolean;

    /**
     * specifies to allow Highlight Invalid Data.
     *
     * @default false
     */
    @Property(false)
    public isHighlighted: boolean;

    /**
     * Specifies address for validation within the same column.
     *
     * @default ''
     * @hidden
     */
    @Property('')
    public address: string;
}

/**
 * Represents the Format.
 */
export class Format extends ChildProperty<FormatModel> {
    /**
     * Specifies the number format code to display value in specified number format.
     *
     * @default 'General'
     */
    @Property('General')
    public format: string;

    /**
     * Specifies the cell style options.
     *
     * @default {}
     */
    @Complex<CellStyleModel>({}, CellStyle)
    public style: CellStyleModel;

    /**
     * Specifies the range is locked or not, for allow edit range in spreadsheet protect option.
     *
     * @default true
     */
    @Property(true)
    public isLocked: boolean;
}

/**
 * Represents the Conditional Formatting.
 *
 */
export class ConditionalFormat extends ChildProperty<ConditionalFormat> {
    /**
     * Specifies Conditional formatting Type.
     *
     * @default 'GreaterThan'
     * @aspIgnore
     */
    @Property('GreaterThan')
    public type: HighlightCell | TopBottom | DataBar | ColorScale | IconSet;

    /**
     * Specifies format.
     *
     * @default {}
     */
    @Complex<FormatModel>({}, Format)
    public format: FormatModel;

    /**
     * Specifies Conditional formatting Highlight Color.
     *
     * @default 'RedFT'
     */
    @Property('RedFT')
    public cFColor: CFColor;

    /**
     * Specifies Conditional formatting Value.
     *
     * @default ''
     */
    @Property('')
    public value: string;

    /**
     * Specifies Conditional formatting range.
     *
     * @default ''
     */
    @Property('')
    public range: string;

    /**
     * Specifies Conditional formatting action.
     *
     * @hidden
     * @default ''
     */
    @Property('')
    public action: string;

    /** @hidden */
    public result: string[] | number[];
}

/**
 * Represents the Legend.
 *
 */
export class LegendSettings extends ChildProperty<ChartModel> {
    /**
     * If set to true, legend will be visible.
     *
     * @default true
     */
    @Property(true)
    public visible: boolean;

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
    @Property('Auto')
    public position: LegendPosition;

}

/**
 * Represents the DataLabelSettings.
 *
 */
export class DataLabelSettings extends ChildProperty<ChartModel> {
    /**
     * If set true, data label for series renders.
     *
     * @default false
     */
    @Property(false)
    public visible: boolean;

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
    @Property('Auto')
    public position: LabelPosition;
}

/**
 * Represents the Border.
 *
 */
export class Border extends ChildProperty<ChartModel>{

    /**
     * The color of the border that accepts value in hex and rgba as a valid CSS color string.
     *
     * @default ''
     */
    @Property('')
    public color: string;

    /**
     * The width of the border in pixels.
     *
     * @default 1
     */
    @Property(1)
    public width: number;

}

/**
 * Represents the MarkerSettings.
 *
 */
export class MarkerSettings extends ChildProperty<ChartModel> {
    /**
     * If set to true the marker for series is rendered. This is applicable only for line and area type series.
     *
     * @default false
     */
    @Property(false)
    public visible: boolean;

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
    @Property('Circle')
    public shape: ChartShape;

    /**
     * The size of the marker in pixels.
     *
     * @default 5
     */
    @Property(5)
    public size: number;

    /**
     * The fill color of the marker that accepts value in hex and rgba as a valid CSS color string. By default, it will take series color.
     * This property will work only if the `isFilled` property is set to true.
     *
     * @default null
     */
    @Property(null)
    public fill: string;

    /**
     * By default, the marker gets filled with the fill color. If set to false, the marker background will be transparent.
     *
     * @default true
     */
    @Property(true)
    public isFilled: boolean;

    /**
     * Options for customizing the border of a marker.
     *
     * @default {}
     */
    @Complex<BorderModel>({}, Border)
    public border: BorderModel;
}

/**
 * Specifies the major grid lines in the `axis`.
 *
 */
export class MajorGridLines extends ChildProperty<AxisModel> {

    /**
     * The width of the line in pixels.
     *
     * @default 0
     */
    @Property(0)
    public width: number;

}

/**
 * Specifies the minor grid lines in the `axis`.
 *
 */
export class MinorGridLines extends ChildProperty<AxisModel> {

    /**
     * The width of the line in pixels.
     *
     * @default 0
     */
    @Property(0)
    public width: number;

}


/**
 * Represents the axis.
 *
 */
export class Axis extends ChildProperty<ChartModel> {

    /**
     * Specifies the title of an axis.
     *
     * @default ''
     */
    @Property('')
    public title: string;

    /**
     * Options for customizing major grid lines.
     *
     * @default {}
     */
    @Complex<MajorGridLinesModel>({}, MajorGridLines)
    public majorGridLines: MajorGridLinesModel;

    /**
     * Options for customizing minor grid lines.
     *
     * @default {}
     */
    @Complex<MinorGridLinesModel>({}, MinorGridLines)
    public minorGridLines: MinorGridLinesModel;

    /**
     * If set to true, axis label will be visible.
     *
     * @default true
     */
    @Property(true)
    public visible: boolean;
}


/**
 * Represents the Chart.
 */
export class Chart extends ChildProperty<CellModel> {
    /**
     * Specifies the type of a chart.
     *
     * @default 'Line'
     */
    @Property('Line')
    public type: ChartType;

    /**
     * Specifies the theme of a chart.
     *
     * @default 'Material'
     */
    @Property('Material')
    public theme: ChartTheme;

    /**
     * Specifies to switch the row or a column.
     *
     * @default false
     */
    @Property(false)
    public isSeriesInRows: boolean;

    /**
     * Options to configure the marker
     *
     * @default {}
     */
    @Complex<MarkerSettingsModel>({}, MarkerSettings)
    public markerSettings: MarkerSettingsModel;

    /**
     * Specifies the selected range or specified range.
     *
     * @default ''
     */
    @Property('')
    public range: string;

    /**
     * Specifies chart element id.
     *
     * @default ''
     */
    @Property('')
    public id: string;

    /**
     * Title of the chart
     *
     * @default ''
     */
    @Property('')
    public title: string;

    /**
     * Specifies the height of the chart.
     *
     * @default 290
     */
    @Property(290)
    public height: number;

    /**
     * Specifies the width of the chart.
     *
     * @default 480
     */
    @Property(480)
    public width: number;

    /**
     * Specifies the top position of the chart.
     *
     * @default 0
     * @hidden
     */
    @Property(0)
    protected top: number;

    /**
     * Specifies the left side of the chart.
     *
     * @default 0
     * @hidden
     */
    @Property(0)
    protected left: number;

    /**
     * Options for customizing the legend of the chart.
     *
     * @default {}
     */
    @Complex<LegendSettingsModel>({}, LegendSettings)
    public legendSettings: LegendSettingsModel;

    /**
     * Options to configure the horizontal axis.
     *
     * @default {}
     */
    @Complex<AxisModel>({}, Axis)
    public primaryXAxis: AxisModel;

    /**
     * Options to configure the vertical axis.
     *
     * @default {}
     */
    @Complex<AxisModel>({}, Axis)
    public primaryYAxis: AxisModel;

    /**
     * The data label for the series.
     *
     * @default {}
     */
    @Complex<DataLabelSettingsModel>({}, DataLabelSettings)
    public dataLabelSettings: DataLabelSettingsModel;

    /**
     * The data label for the series.
     *
     * @default null
     * @hidden
     */
    series?: { range: string, name?: string, category?: string }[];

}

/**
 * Represents the Image.
 */
export class Image extends ChildProperty<CellModel> {
    /**
     * Specifies the image source.
     *
     * @default ''
     */
    @Property('')
    public src: string;

    /**
     * Specifies image element id.
     *
     * @default ''
     */
    @Property('')
    public id: string;

    /**
     * Specifies the height of the image.
     *
     * @default 300
     * @asptype double
     */
    @Property(300)
    public height: number;

    /**
     * Specifies the width of the image.
     *
     * @default 400
     * @asptype double
     */
    @Property(400)
    public width: number;

    /**
     * Specifies the height of the image.
     *
     * @default 0
     * @asptype double
     */
    @Property(0)
    public top: number;

    /**
     * Specifies the width of the image.
     *
     * @default 0
     * @asptype double
     */
    @Property(0)
    public left: number;
}


/**
 * Represents a segment of rich text within a cell.
 */
export class RichText extends ChildProperty<RichText> {
    /**
     * Specifies the text content of the segment.
     *
     * @default ''
     */
    @Property('')
    public text: string;

    /**
     * Specifies the style of the segment using CellStyleModel, which represents the general cell styling configuration.
     * However, in a rich text segment, only the superscript or subscript options are supported.
     *
     * @default {}
     */
    @Complex<CellStyleModel>({}, CellStyle)
    public style: CellStyleModel;
}

/**
 * Represents a reply in a cell comment.
 */
export class CommentReply extends ChildProperty<ThreadedCommentModel> {
    /**
     * Specifies the author of the reply.
     * If not set, the reply will not display an author name.
     *
     * @default ''
     */
    @Property('')
    public author: string;

    /**
     * Defines the text content of the reply.
     *
     * @default ''
     */
    @Property('')
    public text: string;

    /**
     * Indicates the date and time when the reply was created.
     * If not set, the reply will not show a time-stamp.
     *
     * @default null
     */
    @Property(null)
    public createdTime: string | Date;
}

/**
 * Represents a threaded comment in a cell.
 * A threaded comment includes the main comment and its associated replies.
 */
export class ThreadedComment extends ChildProperty<ThreadedComment> {
    /**
     * Specifies the author of the comment.
     * If not set, the comment will not display an author name.
     *
     * @default ''
     */
    @Property('')
    public author: string;

    /**
     * Defines the text content of the comment.
     * If not set, the comment will appear blank until content is added.
     *
     * @default ''
     */
    @Property('')
    public text: string;

    /**
     * Indicates the date and time when the comment was created.
     * If not set, the comment will not show a time-stamp.
     *
     * @default null
     */
    @Property(null)
    public createdTime: string | Date;

    /**
     * Indicates whether the comment thread is marked as resolved.
     * If not set, the thread remains active and unresolved.
     * Set this to `true` when the discussion in the thread is complete and no further replies are expected.
     *
     * @default false
     */
    @Property(false)
    public isResolved: boolean;

    /**
     * Contains the collection of replies associated with the comment.
     * If not set, the comment has no replies.
     *
     * @default []
     */
    @Collection([], CommentReply)
    public replies: CommentReplyModel[];
}

export class ShapeStyle extends ChildProperty<ShapeStyleModel> {

    /**
     * Specifies the fill color of the shape.
     * Accepts any valid CSS color value.
     *
     * @default '#ffffff'
     */
    @Property('#ffffff')
    public backgroundColor: string;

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
    @Property('')
    public outline: string;

    /**
     * Specifies the font color of the shape text.
     *
     * @default '#000000'
     */
    @Property('#000000')
    public color: string;

    /**
     * Specifies the font family of the shape text.
     *
     * @default 'Calibri'
     * @hidden
     */
    @Property('Calibri')
    public fontFamily: FontFamily;

    /**
     * Specifies the font weight of the shape text.
     *
     * @default 'normal'
     */
    @Property('normal')
    public fontWeight: FontWeight;

    /**
     * Specifies the font style of the shape text.
     *
     * @default 'normal'
     */
    @Property('normal')
    public fontStyle: FontStyle;

    /**
     * Specifies the font size of the shape text.
     *
     * @default '11pt'
     */
    @Property('11pt')
    public fontSize: string;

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
    @Property('none')
    public textDecoration: TextDecoration;
}

/**
 * Represents a workbook shape.
 */
export class Shape extends ChildProperty<ShapeModel> {
    /**
     * Specifies the unique shape identifier.
     *
     * @default ''
     */
    @Property('')
    public id: string;

    /**
     * Specifies the workbook shape type.
     *
     * @default 'Rect'
     */
    @Property('Rect')
    public type: ShapeType;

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
    @Property(null)
    public address: string | number[];

    /**
     * Specifies the left position of the shape, in pixels.
     *
     * @default 0
     */
    @Property(0)
    public left: number;

    /**
     * Specifies the top position of the shape, in pixels.
     *
     * @default 0
     */
    @Property(0)
    public top: number;

    /**
     * Specifies the width of the shape, in pixels.
     *
     * @default 0
     */
    @Property(0)
    public width: number;

    /**
     * Specifies the height of the shape, in pixels.
     *
     * @default 0
     */
    @Property(0)
    public height: number;

    /**
     * Specifies the text content of the shape.
     *
     * @default ''
     */
    @Property('')
    public text: string;

    /**
     * Specifies whether the shape is a Text Box type.
     *
     * @default false
     */
    @Property(false)
    public isTextBox: boolean;

    /**
     * Specifies the visual style of the shape.
     *
     * @default {}
     */
    @Complex<ShapeStyleModel>({}, ShapeStyle)
    public style: ShapeStyleModel;

    /**
     * Specifies the rich text segments for shape text.
     *
     * @default []
     */
    @Collection([], RichText)
    public richText: RichTextModel[];

    /**
     * Specifies the shape rotation angle.
     *
     * @default 0
     */
    @Property(0)
    public rotation: number;
}

/**
 * Represents the AutoFillSettings.
 */
export class AutoFillSettings extends ChildProperty<AutoFillSettings> {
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
    @Property('FillSeries')
    public fillType: AutoFillType;

    /**
     * Specifies whether fill options need to shown or not.
     *
     * @default true
     */
    @Property(true)
    public showFillOptions: boolean;
}

/**
 * Represents a form control (CheckBox, RadioButton, or DropDown) placed in a worksheet.
 * It contains the properties applicable to all supported form control types.
 */
export class FormControl extends ChildProperty<FormControl> {
    /**
     * Specifies the type of the form control.
     * The supported values are `CheckBox`, `RadioButton`, and `DropDown`.
     *
     * @default null
     */
    @Property(null)
    public type: FormControlType;

    /**
     * Specifies the cell address where the form control should be inserted.
     * The value can be provided as a cell reference string (for example, `C5`)
     * or as a zero-based row and column index array (for example, `[0, 0]`).
     * If the top and left properties are not set, those values will be calculated based on the specified cell address.
     *
     * @default null
     */
    @Property(null)
    public address: string | number[];

    /**
     * Specifies the top position of the form control in pixels.
     *
     * @default 0
     */
    @Property(0)
    public top: number;

    /**
     * Specifies the left position of the form control in pixels.
     *
     * @default 0
     */
    @Property(0)
    public left: number;

    /**
     * Specifies the width of the form control in pixels.
     *
     * @default 0
     */
    @Property(0)
    public width: number;

    /**
     * Specifies the height of the form control in pixels.
     *
     * @default 0
     */
    @Property(0)
    public height: number;

    /**
     * Specifies the linked cell reference (for example, `A1` or `Sheet1!A1`).
     * The linked cell is updated when the form control value changes.
     *
     * @default ''
     */
    @Property('')
    public cellLink: string;

    /**
     * Specifies the label text displayed for the form control. Applicable to **CheckBox** and **RadioButton** controls.
     *
     * @default ''
     */
    @Property('')
    public text: string;

    /**
     * Specifies the state of the form control. Applicable to **CheckBox** and **RadioButton** controls.
     * - For **CheckBox**, the supported values are `Checked`, `Unchecked`, and `Mixed`.
     * - For **RadioButton**, the supported values are `Checked` and `Unchecked`.
     *
     * @default 'Unchecked'
     */
    @Property('Unchecked')
    public value: FormControlState;

    /**
     * Specifies the cell range that provides the items for the **DropDown** control. Applicable to **DropDown** controls.
     *
     * @default ''
     */
    @Property('')
    public inputRange: string;

    /**
     * Specifies the zero-based index of the selected item in the **DropDown** control. Applicable to **DropDown** controls.
     *
     * @default -1
     */
    @Property(-1)
    public selectedIndex: number;
}
