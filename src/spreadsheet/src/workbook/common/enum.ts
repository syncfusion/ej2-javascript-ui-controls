/**
 * Horizontal alignment type
 */
export type TextAlign = 'left' | 'center' | 'right' | 'justify';
/**
 * Vertical alignment type
 */
export type VerticalAlign = 'bottom' | 'middle' | 'top' | 'sub' | 'super';
/**
 * Font weight type
 */
export type FontWeight = 'bold' | 'normal';
/**
 * Font style type
 */
export type FontStyle = 'italic' | 'normal';
/**
 * Text decoration type
 *
 * @hidden
 */
export type TextDecoration = 'underline' | 'line-through' | 'underline line-through' | 'none';
/**
 * Font family type
 */
export type FontFamily = 'Arial' | 'Arial Black' | 'Axettac Demo' | 'Batang' | 'Book Antiqua' | 'Calibri' | 'Comic Sans MS' | 'Courier' |
'Courier New' | 'Din Condensed' | 'Georgia' | 'Helvetica' | 'Helvetica New' | 'Roboto' | 'Tahoma' | 'Times New Roman' | 'Verdana';
/**
 * Specifies the number format types in Spreadsheet.
 */
export type NumberFormatType = 'General' | 'Number' | 'Currency' | 'Accounting' | 'ShortDate' | 'LongDate' | 'Time' | 'Percentage' |
'Fraction' | 'Scientific' | 'Text';
/**
 * Specifies the option for save file type from Spreadsheet. By default, Excel save will be occur.
 */
export type SaveType = 'Xlsx' | 'Xls' | 'Xlsb' | 'Csv' | 'Pdf';
/**
 * Defines the order of Sorting. They are
 * * Ascending
 * * Descending
 */
export type SortOrder =
    /**  Defines SortDirection as Ascending */
    'Ascending' |
    /**  Defines SortDirection as Descending */
    'Descending';
/**
 * Cell format type
 */
export type FormatType = 'CellFormat' | 'NumberFormat';
/**
 * Border type
 */
export type BorderType = 'Vertical' | 'Horizontal' | 'Outer' | 'Inner';

/**
 * Sheet visibility state
 */
export type SheetState =
    /** Defines the state of sheet as visible. */
    'Visible' |
    /** Defines the state of sheet as hidden. It can be unhidden later. */
    'Hidden' |
    /** Defines the state of sheet as hidden. Once set, it cannot be unhidden. */
    'VeryHidden';

/**
 * Workbook model type
 */
export type ModelType = 'Sheet' | 'Row' | 'Column';

/**
 * validation type
 */
export type ValidationType = 'WholeNumber' | 'Decimal' | 'Date' | 'TextLength' | 'List' | 'Time' | 'Custom';

/**
 * validation operator
 */
export type ValidationOperator = 'Between' | 'NotBetween' | 'EqualTo' | 'NotEqualTo' | 'LessThan' |
'GreaterThan' | 'GreaterThanOrEqualTo' | 'LessThanOrEqualTo';

/**
 * Merge type
 */
export type MergeType =
    /** Merge all the cells between provided range. */
    'All' |
    /** Merge the cells row-wise. */
    'Horizontally' |
    /** Merge the cells column-wise. */
    'Vertically';

/**
 * Conditional formatting HighlightCell Type
 *
 * @hidden
 */
export type HighlightCell = 'GreaterThan' | 'LessThan' | 'Between' | 'EqualTo' | 'ContainsText' | 'DateOccur' | 'Duplicate' | 'Unique' | 'Formula';

/**
 * Conditional formatting TopBottom Type
 *
 * @hidden
 */
export type TopBottom = 'Top10Items' | 'Bottom10Items' | 'Top10Percentage' | 'Bottom10Percentage' | 'BelowAverage' | 'AboveAverage';

/**
 * Conditional formatting DataBar Type
 *
 * @hidden
 */
export type DataBar = 'BlueDataBar' | 'GreenDataBar' | 'RedDataBar' | 'OrangeDataBar' | 'LightBlueDataBar' | 'PurpleDataBar';

/**
 * Conditional formatting ColorScale Type
 *
 * @hidden
 */
export type ColorScale = 'GYRColorScale' | 'RYGColorScale' | 'GWRColorScale' | 'RWGColorScale' | 'BWRColorScale' | 'RWBColorScale' |
'WRColorScale' | 'RWColorScale' | 'GWColorScale' | 'WGColorScale' | 'GYColorScale' | 'YGColorScale';

/**
 * Conditional formatting IconSet Type
 *
 * @hidden
 */
export type IconSet = 'ThreeArrows' | 'ThreeArrowsGray' | 'FourArrowsGray' | 'FourArrows' | 'FiveArrowsGray' |
'FiveArrows' | 'ThreeTrafficLights1' | 'ThreeTrafficLights2' | 'ThreeSigns' | 'FourTrafficLights' |
'FourRedToBlack' | 'ThreeSymbols' | 'ThreeSymbols2' | 'ThreeFlags' | 'FourRating' | 'FiveQuarters' |
'FiveRating' | 'ThreeTriangles' | 'ThreeStars' | 'FiveBoxes';

export type CFColor = 'RedFT' | 'YellowFT' | 'GreenFT' | 'RedF' | 'RedT';

/**
 * Clear type
 */
export type ClearType =
    /** Clear the content, formats and hyperlinks applied in the provided range. */
    'Clear All' |
    /** Clear the formats applied in the provided range. */
    'Clear Formats' |
    /** Clear the content in the provided range. */
    'Clear Contents' |
    /** Clear the hyperlinks applied in the provided range. */
    'Clear Hyperlinks';

/**
 * Chart type
 */
export type ChartType =
/**  Define the Column series. */
'Column' |
/**  Define the StackingColumn series. */
'StackingColumn' |
/** Define the StackingColumn100 series */
'StackingColumn100' |
/**  Define the line series. */
'Line' |
/**  Define the StackingLine series. */
'StackingLine' |
/** Define the StackingLine100 series */
'StackingLine100' |
/**  Define the Bar series. */
'Bar' |
/**  Define the StackingBar series. */
'StackingBar' |
/** Define the StackingBar100 series */
'StackingBar100' |
/**  Define the Area series. */
'Area' |
/**  Define the StackingArea series. */
'StackingArea' |
/** Define the StackingArea100 series */
'StackingArea100' |
/**  Define the Scatter series. */
'Scatter' |
/**  Define the Pie series. */
'Pie' |
/**  Define the Doughnut series. */
'Doughnut' |
/**  Define the Waterfall series. */
'Waterfall' |
/**  Define the Funnel series. */
'Funnel';


/**
 * Chart theme
 */
export type ChartTheme =
/**  Render a chart with Material theme. */
'Material' |
/**  Render a chart with Fabric theme. */
'Fabric' |
/**  Render a chart with Bootstrap theme. */
'Bootstrap' |
/**  Render a chart with HighcontrastLight theme. */
'HighContrastLight'|
/**  Render a chart with MaterialDark theme. */
'MaterialDark' |
/**  Render a chart with FabricDark theme. */
'FabricDark' |
/**  Render a chart with HighContrast theme. */
'HighContrast'|
/**  Render a chart with BootstrapDark theme. */
'BootstrapDark' |
/**  Render a chart with Bootstrap4 theme. */
'Bootstrap4'|
/**  Render a chart with Bootstrap5Dark theme. */
'Bootstrap5Dark'|
/**  Render a chart with Bootstrap5 theme. */
'Bootstrap5' |
/**  Render a chart with Tailwind theme. */
'Tailwind' |
/**  Render a chart with TailwindDark theme. */
'TailwindDark' |
/**  Render a chart with Tailwind3 theme. */
'Tailwind3' |
/**  Render a chart with Tailwind3Dark theme. */
'Tailwind3Dark' |
/**  Render a chart with Fluent theme. */
'Fluent' |
/**  Render a chart with FluentDark theme. */
'FluentDark' |
/**  Render a chart with Fluent 2 theme. */
'Fluent2' |
/**  Render a chart with Fluent 2 dark theme. */
'Fluent2Dark' |
/**  Render a chart with Material3 theme. */
'Material3' |
/**  Render a chart with Material3Dark theme. */
'Material3Dark' ;

/**
 * Defines the position of the legend. They are
 * * auto - Places the legend based on area type.
 * * top - Displays the legend on the top of chart.
 * * left - Displays the legend on the left of chart.
 * * bottom - Displays the legend on the bottom of chart.
 * * right - Displays the legend on the right of chart.
 */
export type LegendPosition =
/** Places the legend based on area type. */
'Auto' |
/** Places the legend on the top of chart. */
'Top' |
/** Places the legend on the left of chart. */
'Left' |
/** Places the legend on the bottom of chart. */
'Bottom' |
/** Places the legend on the right of chart. */
'Right';

/**
 * Defines the LabelPosition, They are.
 * * outer - Position the label outside the point.
 * * top - Position the label on top of the point.
 * * bottom - Position the label on bottom of the point.
 * * middle - Position the label to middle of the point.
 * * auto - Position the label based on series.
 */
export type LabelPosition =
/** Position the label outside the point. */
'Outer' |
/** Position the label on top of the point. */
'Top' |
/** Position the label on bottom of the point. */
'Bottom' |
/** Position the label to middle of the point. */
'Middle' |
/** Position the label based on series. */
'Auto';

/**
 * Defines the shape of marker. They are
 * * circle - Renders a circle.
 * * rectangle - Renders a rectangle.
 * * triangle - Renders a triangle.
 * * diamond - Renders a diamond.
 * * cross - Renders a cross.
 * * horizontalLine - Renders a horizontalLine.
 * * verticalLine - Renders a verticalLine.
 * * pentagon- Renders a pentagon.
 * * invertedTriangle - Renders a invertedTriangle.
 * * image - Renders a image.
 */
export type ChartShape =
/** Render a circle. */
'Circle' |
/** Render a Triangle. */
'Triangle' |
/** Render a Diamond. */
'Diamond' |
/** Render a Plus. */
'Plus' |
/** Render a none */
'None';

/**
 * Defines fill type options.
 */
export type AutoFillType = 'FillSeries' | 'CopyCells' | 'FillFormattingOnly' | 'FillWithoutFormatting';
/**
 * Defines Auto fill direction options.
 */
export type AutoFillDirection = 'Down' | 'Right' | 'Up' | 'Left';

/**
 * Defines the types of page orientation.
 */
export type PdfPageOrientation =
/** Used to display content in a vertical layout. */
'Portrait' |
/** Used to display content in a horizontal layout. */
'Landscape';

/**
 * Defines the calculation modes for spreadsheet formulas.
 */
export type CalculationMode =
/**
 * Formulas are recalculated automatically whenever a change affecting a value occurs in the spreadsheet.
 */
'Automatic' |
/**
 * Formulas are recalculated only when explicitly triggered by the user.
 */
'Manual';

/**
 * Defines the form control types supported in the spreadsheet.
 */
export type FormControlType = 'CheckBox' | 'RadioButton' | 'DropDown';

/**
 * Defines the form control types supported in the spreadsheet.
 */
export type FormControlState = 'Unchecked' | 'Checked' | 'Mixed';

/**
 * Defines the supported shape types. They are:
 * ```props
 * Basic Shapes:
 * * Rect :- Defines a rectangle shape.
 * * RoundRect :- Defines a rounded rectangle shape.
 * * Snip1Rect :- Defines a rectangle with one snipped corner.
 * * Snip2SameRect :- Defines a rectangle with two identical snipped corners.
 * * Snip2DiagRect :- Defines a rectangle with two diagonal snipped corners.
 * * SnipRoundRect :- Defines a rectangle with snipped and rounded corners.
 * * Round1Rect :- Defines a rectangle with one rounded corner.
 * * Round2SameRect :- Defines a rectangle with two identical rounded corners.
 * * Round2DiagRect :- Defines a rectangle with two diagonal rounded corners.
 * * Ellipse :- Defines an ellipse shape.
 * * Parallelogram :- Defines a parallelogram shape.
 * * Trapezoid :- Defines a trapezoid shape.
 * * Diamond :- Defines a diamond shape.
 * * Pentagon :- Defines a pentagon shape.
 * * Hexagon :- Defines a hexagon shape.
 * * Heptagon :- Defines a heptagon shape.
 * * Octagon :- Defines an octagon shape.
 * * Decagon :- Defines a decagon shape.
 * * Dodecagon :- Defines a dodecagon shape.
 * * Pie :- Defines a pie shape.
 * * Chord :- Defines a chord shape.
 * * Teardrop :- Defines a teardrop shape.
 * * Plus :- Defines a plus shape.
 * * Donut :- Defines a donut shape.
 * * Heart :- Defines a heart shape.
 * * Frame :- Defines a frame shape.
 * * HalfFrame :- Defines a half-frame shape.
 *
 * Arrow Shapes:
 * * LeftArrow :- Defines a left arrow shape.
 * * RightArrow :- Defines a right arrow shape.
 * * UpArrow :- Defines an up arrow shape.
 * * DownArrow :- Defines a down arrow shape.
 * * LeftRightArrow :- Defines a left-right arrow shape.
 * * UpDownArrow :- Defines an up-down arrow shape.
 * * QuadArrow :- Defines a four-direction arrow shape.
 * * NotchedRightArrow :- Defines a notched right arrow shape.
 * * StripedRightArrow :- Defines a striped right arrow shape.
 *
 * Callout Shapes:
 * * LeftArrowCallout :- Defines a left arrow callout shape.
 * * RightArrowCallout :- Defines a right arrow callout shape.
 * * UpArrowCallout :- Defines an up arrow callout shape.
 * * DownArrowCallout :- Defines a down arrow callout shape.
 * * WedgeRectCallout :- Defines a rectangular callout shape.
 * * WedgeRoundRectCallout :- Defines a rounded rectangular callout shape.
 *
 * Other Shapes:
 * * HomePlate :- Defines a home plate shape.
 * * Chevron :- Defines a chevron shape.
 *
 * Mathematical Shapes:
 * * MathPlus :- Defines a plus operator shape.
 * * MathMinus :- Defines a minus operator shape.
 * * MathMultiply :- Defines a multiplication operator shape.
 * * MathDivide :- Defines a division operator shape.
 * * MathEqual :- Defines an equal operator shape.
 *
 * Star Shapes:
 * * Star4 :- Defines a 4-point star shape.
 * * Star5 :- Defines a 5-point star shape.
 * * Star6 :- Defines a 6-point star shape.
 * * Star7 :- Defines a 7-point star shape.
 * * Star8 :- Defines an 8-point star shape.
 * * Star10 :- Defines a 10-point star shape.
 * * Star12 :- Defines a 12-point star shape.
 * * Star16 :- Defines a 16-point star shape.
 * * Star24 :- Defines a 24-point star shape.
 * * Star32 :- Defines a 32-point star shape.
 *
 * Flowchart Shapes:
 * * FlowChartProcess :- Defines a process shape.
 * * FlowChartAlternateProcess :- Defines an alternate process shape.
 * * FlowChartDecision :- Defines a decision shape.
 * * FlowChartInputOutput :- Defines an input/output shape.
 * * FlowChartTerminator :- Defines a terminator shape.
 * * FlowChartConnector :- Defines a connector shape.
 * * FlowChartOffpageConnector :- Defines an off-page connector shape.
 * * FlowChartDelay :- Defines a delay shape.
 * ```
 */
export type ShapeType = 'Rect' | 'RoundRect' | 'Snip1Rect' | 'Snip2SameRect' | 'Snip2DiagRect' | 'SnipRoundRect' | 'Round1Rect'
| 'Round2SameRect' | 'Round2DiagRect' | 'TextBox' | 'Ellipse' | 'Parallelogram' | 'Trapezoid' | 'Diamond' | 'Pentagon' | 'Hexagon' | 'Heptagon'
| 'Octagon' | 'Decagon' | 'Dodecagon' | 'Pie' | 'Chord' | 'Teardrop' | 'Plus' | 'Donut' | 'Heart' | 'Frame' | 'HalfFrame' | 'LeftArrow'
| 'RightArrow' | 'UpArrow' | 'DownArrow' | 'LeftRightArrow' | 'UpDownArrow' | 'QuadArrow' | 'NotchedRightArrow' | 'StripedRightArrow'
| 'LeftArrowCallout' | 'RightArrowCallout' | 'UpArrowCallout' | 'DownArrowCallout' | 'HomePlate' | 'Chevron' | 'MathPlus' | 'MathMinus'
| 'MathMultiply' | 'MathDivide' | 'MathEqual' | 'Star4' | 'Star5' | 'Star6' | 'Star7' | 'Star8' | 'Star10' | 'Star12' | 'Star16'
| 'Star24' | 'Star32' | 'WedgeRectCallout' | 'WedgeRoundRectCallout' | 'FlowChartProcess' | 'FlowChartAlternateProcess'
| 'FlowChartDecision' | 'FlowChartInputOutput' | 'FlowChartTerminator' | 'FlowChartConnector' | 'FlowChartOffpageConnector'
| 'FlowChartDelay';
