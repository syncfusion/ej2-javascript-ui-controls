/**
 * Predefined auto-shape kinds for {@link ShapeCollection.addShape}.
 *
 * @remarks
 * Public keys and values use PascalCase Office-facing names, aligned with the
 * .NET Presentation `AutoShapeType` names this library exposes. On write, each
 * kind maps to a Transitional DrawingML `ST_ShapeType` token on
 * `a:prstGeom/@prst` — never invented strings.
 *
 * There is **no** `circle` token in `ST_ShapeType`. {@link AutoShapeType.Circle}
 * maps to wire `ellipse`; callers supply equal width and height when a visual
 * circle is required. {@link AutoShapeType.Oval} also maps to `ellipse` but
 * keeps a distinct public identity and default `cNvPr/@name`.
 *
 * Connector kinds (`ElbowConnector`, `BentConnector2`, …) are written as
 * `p:sp` + the connector `prst` token, same element choice as {@link AutoShapeType.Line}.
 * They are not `p:cxnSp`.
 *
 * Citation: Transitional `dml-main.xsd` `ST_ShapeType` (~1717);
 * `CT_PresetGeometry2D` `@prst` required (`~2088`).
 */
/**
 * Public auto-shape kinds (string enum; string literals are rejected at compile time).
 *
 * @remarks
 * Values are **public kind identifiers** (not raw `ST_ShapeType` tokens) so
 * Circle and Oval remain distinguishable even though both write `prst="ellipse"`.
 * Use {@link autoShapePrst} for the OOXML token and {@link autoShapeTypeFromPrst}
 * to recover a kind on open.
 *
 * @example
 * ```ts
 * import { AutoShapeType, Presentation } from '@syncfusion/ej2-pptx';
 *
 * const doc = Presentation.create();
 * doc.slides.add();
 * const slide = doc.slides[0];
 * if (slide !== undefined) {
 *   slide.shapes.addShape(AutoShapeType.Heart, {
 *     x: 50,
 *     y: 200,
 *     width: 300,
 *     height: 300,
 *   });
 * }
 * ```
 */
import { arrayIncludes, objectValues, objectGet } from '../util/es5-compat';
export enum AutoShapeType {
    /** Rectangle → wire `rect`. */
    Rectangle = 'Rectangle',
    /** Oval → wire `ellipse`. */
    Oval = 'Oval',
    /**
     * Circle → wire `ellipse` (no `circle` in `ST_ShapeType`).
     * Use equal `width` and `height` for a visual circle.
     */
    Circle = 'Circle',
    /** Arc → wire `arc`. */
    Arc = 'Arc',
    /** Straight line auto-shape → wire `line` as `p:sp` + `prstGeom` (not `p:cxnSp`). */
    Line = 'Line',

    /** Elbow connector → wire `bentConnector3` (`p:sp`, not `p:cxnSp`). */
    ElbowConnector = 'ElbowConnector',
    /** Curved connector → wire `curvedConnector3`. */
    CurvedConnector = 'CurvedConnector',
    /** Two-segment bent connector → wire `bentConnector2`. */
    BentConnector2 = 'BentConnector2',
    /** Straight connector → wire `straightConnector1`. */
    StraightConnector = 'StraightConnector',
    /** Four-segment bent connector → wire `bentConnector4`. */
    BentConnector4 = 'BentConnector4',
    /** Five-segment bent connector → wire `bentConnector5`. */
    BentConnector5 = 'BentConnector5',
    /** Two-segment curved connector → wire `curvedConnector2`. */
    CurvedConnector2 = 'CurvedConnector2',
    /** Four-segment curved connector → wire `curvedConnector4`. */
    CurvedConnector4 = 'CurvedConnector4',
    /** Five-segment curved connector → wire `curvedConnector5`. */
    CurvedConnector5 = 'CurvedConnector5',

    /** Rounded rectangle → wire `roundRect`. */
    RoundedRectangle = 'RoundedRectangle',
    /** One snipped corner → wire `snip1Rect`. */
    SnipSingleCornerRectangle = 'SnipSingleCornerRectangle',
    /** Two snipped corners on the same side → wire `snip2SameRect`. */
    SnipSameSideCornerRectangle = 'SnipSameSideCornerRectangle',
    /** Two snipped diagonal corners → wire `snip2DiagRect`. */
    SnipDiagonalCornerRectangle = 'SnipDiagonalCornerRectangle',
    /** One snipped and one rounded corner → wire `snipRoundRect`. */
    SnipAndRoundSingleCornerRectangle = 'SnipAndRoundSingleCornerRectangle',
    /** One rounded corner → wire `round1Rect`. */
    RoundSingleCornerRectangle = 'RoundSingleCornerRectangle',
    /** Two rounded corners on the same side → wire `round2SameRect`. */
    RoundSameSideCornerRectangle = 'RoundSameSideCornerRectangle',
    /** Two rounded diagonal corners → wire `round2DiagRect`. */
    RoundDiagonalCornerRectangle = 'RoundDiagonalCornerRectangle',

    /** Isosceles triangle → wire `triangle`. */
    IsoscelesTriangle = 'IsoscelesTriangle',
    /** Right triangle → wire `rtTriangle`. */
    RightTriangle = 'RightTriangle',
    /** Parallelogram → wire `parallelogram`. */
    Parallelogram = 'Parallelogram',
    /** Trapezoid → wire `trapezoid`. */
    Trapezoid = 'Trapezoid',
    /** Diamond → wire `diamond`. */
    Diamond = 'Diamond',
    /** Regular pentagon → wire `pentagon` (not the arrow `homePlate`). */
    RegularPentagon = 'RegularPentagon',
    /** Hexagon → wire `hexagon`. */
    Hexagon = 'Hexagon',
    /** Heptagon → wire `heptagon`. */
    Heptagon = 'Heptagon',
    /** Octagon → wire `octagon`. */
    Octagon = 'Octagon',
    /** Decagon → wire `decagon`. */
    Decagon = 'Decagon',
    /** Dodecagon → wire `dodecagon`. */
    Dodecagon = 'Dodecagon',
    /** Pie → wire `pie`. */
    Pie = 'Pie',
    /** Chord → wire `chord`. */
    Chord = 'Chord',
    /** Teardrop → wire `teardrop`. */
    Teardrop = 'Teardrop',
    /** Frame → wire `frame`. */
    Frame = 'Frame',
    /** Half frame → wire `halfFrame`. */
    HalfFrame = 'HalfFrame',
    /** Diagonal stripe → wire `diagStripe`. */
    DiagonalStripe = 'DiagonalStripe',
    /** Cross → wire `plus` (no `cross` token in `ST_ShapeType`). */
    Cross = 'Cross',
    /** Plaque → wire `plaque`. */
    Plaque = 'Plaque',
    /** Can → wire `can`. */
    Can = 'Can',
    /** Cube → wire `cube`. */
    Cube = 'Cube',
    /** Bevel → wire `bevel`. */
    Bevel = 'Bevel',
    /** Donut → wire `donut`. */
    Donut = 'Donut',
    /** "No" symbol → wire `noSmoking`. */
    NoSymbol = 'NoSymbol',
    /** Block arc → wire `blockArc`. */
    BlockArc = 'BlockArc',
    /** Folded corner → wire `foldedCorner`. */
    FoldedCorner = 'FoldedCorner',
    /** Smiley face → wire `smileyFace`. */
    SmileyFace = 'SmileyFace',
    /** Heart → wire `heart`. */
    Heart = 'Heart',
    /** Lightning bolt → wire `lightningBolt`. */
    LightningBolt = 'LightningBolt',
    /** Sun → wire `sun`. */
    Sun = 'Sun',
    /** Moon → wire `moon`. */
    Moon = 'Moon',
    /** Cloud → wire `cloud`. */
    Cloud = 'Cloud',
    /** Double bracket → wire `bracketPair`. */
    DoubleBracket = 'DoubleBracket',
    /** Double brace → wire `bracePair`. */
    DoubleBrace = 'DoubleBrace',
    /** Left bracket → wire `leftBracket`. */
    LeftBracket = 'LeftBracket',
    /** Right bracket → wire `rightBracket`. */
    RightBracket = 'RightBracket',
    /** Left brace → wire `leftBrace`. */
    LeftBrace = 'LeftBrace',
    /** Right brace → wire `rightBrace`. */
    RightBrace = 'RightBrace',

    /** Right arrow → wire `rightArrow`. */
    RightArrow = 'RightArrow',
    /** Left arrow → wire `leftArrow`. */
    LeftArrow = 'LeftArrow',
    /** Up arrow → wire `upArrow`. */
    UpArrow = 'UpArrow',
    /** Down arrow → wire `downArrow`. */
    DownArrow = 'DownArrow',
    /** Left-right arrow → wire `leftRightArrow`. */
    LeftRightArrow = 'LeftRightArrow',
    /** Up-down arrow → wire `upDownArrow`. */
    UpDownArrow = 'UpDownArrow',
    /** Quad arrow → wire `quadArrow`. */
    QuadArrow = 'QuadArrow',
    /** Left-right-up arrow → wire `leftRightUpArrow`. */
    LeftRightUpArrow = 'LeftRightUpArrow',
    /** Bent arrow → wire `bentArrow`. */
    BentArrow = 'BentArrow',
    /** U-turn arrow → wire `uturnArrow`. */
    UTurnArrow = 'UTurnArrow',
    /** Left-up arrow → wire `leftUpArrow`. */
    LeftUpArrow = 'LeftUpArrow',
    /** Bent-up arrow → wire `bentUpArrow`. */
    BentUpArrow = 'BentUpArrow',
    /** Curved right arrow → wire `curvedRightArrow`. */
    CurvedRightArrow = 'CurvedRightArrow',
    /** Curved left arrow → wire `curvedLeftArrow`. */
    CurvedLeftArrow = 'CurvedLeftArrow',
    /** Curved up arrow → wire `curvedUpArrow`. */
    CurvedUpArrow = 'CurvedUpArrow',
    /** Curved down arrow → wire `curvedDownArrow`. */
    CurvedDownArrow = 'CurvedDownArrow',
    /** Striped right arrow → wire `stripedRightArrow`. */
    StripedRightArrow = 'StripedRightArrow',
    /** Notched right arrow → wire `notchedRightArrow`. */
    NotchedRightArrow = 'NotchedRightArrow',
    /** Arrow pentagon (home plate) → wire `homePlate`. */
    Pentagon = 'Pentagon',
    /** Chevron → wire `chevron`. */
    Chevron = 'Chevron',
    /** Right arrow callout → wire `rightArrowCallout`. */
    RightArrowCallout = 'RightArrowCallout',
    /** Down arrow callout → wire `downArrowCallout`. */
    DownArrowCallout = 'DownArrowCallout',
    /** Left arrow callout → wire `leftArrowCallout`. */
    LeftArrowCallout = 'LeftArrowCallout',
    /** Up arrow callout → wire `upArrowCallout`. */
    UpArrowCallout = 'UpArrowCallout',
    /** Left-right arrow callout → wire `leftRightArrowCallout`. */
    LeftRightArrowCallout = 'LeftRightArrowCallout',
    /** Up-down arrow callout → wire `upDownArrowCallout`. */
    UpDownArrowCallout = 'UpDownArrowCallout',
    /** Quad arrow callout → wire `quadArrowCallout`. */
    QuadArrowCallout = 'QuadArrowCallout',
    /** Circular arrow → wire `circularArrow`. */
    CircularArrow = 'CircularArrow',
    /** Left circular arrow → wire `leftCircularArrow`. */
    LeftCircularArrow = 'LeftCircularArrow',
    /** Swoosh arrow → wire `swooshArrow`. */
    SwooshArrow = 'SwooshArrow',

    /** Math plus → wire `mathPlus`. */
    MathPlus = 'MathPlus',
    /** Math minus → wire `mathMinus`. */
    MathMinus = 'MathMinus',
    /** Math multiply → wire `mathMultiply`. */
    MathMultiply = 'MathMultiply',
    /** Math division → wire `mathDivide` (no `mathDivision` token). */
    MathDivision = 'MathDivision',
    /** Math equal → wire `mathEqual`. */
    MathEqual = 'MathEqual',
    /** Math not-equal → wire `mathNotEqual`. */
    MathNotEqual = 'MathNotEqual',

    /** Flowchart process → wire `flowChartProcess`. */
    FlowChartProcess = 'FlowChartProcess',
    /** Flowchart alternate process → wire `flowChartAlternateProcess`. */
    FlowChartAlternateProcess = 'FlowChartAlternateProcess',
    /** Flowchart decision → wire `flowChartDecision`. */
    FlowChartDecision = 'FlowChartDecision',
    /** Flowchart data → wire `flowChartInputOutput`. */
    FlowChartData = 'FlowChartData',
    /** Flowchart predefined process → wire `flowChartPredefinedProcess`. */
    FlowChartPredefinedProcess = 'FlowChartPredefinedProcess',
    /** Flowchart internal storage → wire `flowChartInternalStorage`. */
    FlowChartInternalStorage = 'FlowChartInternalStorage',
    /** Flowchart document → wire `flowChartDocument`. */
    FlowChartDocument = 'FlowChartDocument',
    /** Flowchart multi-document → wire `flowChartMultidocument`. */
    FlowChartMultiDocument = 'FlowChartMultiDocument',
    /** Flowchart terminator → wire `flowChartTerminator`. */
    FlowChartTerminator = 'FlowChartTerminator',
    /** Flowchart preparation → wire `flowChartPreparation`. */
    FlowChartPreparation = 'FlowChartPreparation',
    /** Flowchart manual input → wire `flowChartManualInput`. */
    FlowChartManualInput = 'FlowChartManualInput',
    /** Flowchart manual operation → wire `flowChartManualOperation`. */
    FlowChartManualOperation = 'FlowChartManualOperation',
    /** Flowchart connector → wire `flowChartConnector`. */
    FlowChartConnector = 'FlowChartConnector',
    /** Flowchart off-page connector → wire `flowChartOffpageConnector`. */
    FlowChartOffPageConnector = 'FlowChartOffPageConnector',
    /** Flowchart card → wire `flowChartPunchedCard`. */
    FlowChartCard = 'FlowChartCard',
    /** Flowchart punched tape → wire `flowChartPunchedTape`. */
    FlowChartPunchedTape = 'FlowChartPunchedTape',
    /** Flowchart summing junction → wire `flowChartSummingJunction`. */
    FlowChartSummingJunction = 'FlowChartSummingJunction',
    /** Flowchart or → wire `flowChartOr`. */
    FlowChartOr = 'FlowChartOr',
    /** Flowchart collate → wire `flowChartCollate`. */
    FlowChartCollate = 'FlowChartCollate',
    /** Flowchart sort → wire `flowChartSort`. */
    FlowChartSort = 'FlowChartSort',
    /** Flowchart extract → wire `flowChartExtract`. */
    FlowChartExtract = 'FlowChartExtract',
    /** Flowchart merge → wire `flowChartMerge`. */
    FlowChartMerge = 'FlowChartMerge',
    /** Flowchart stored data → wire `flowChartOnlineStorage`. */
    FlowChartStoredData = 'FlowChartStoredData',
    /** Flowchart delay → wire `flowChartDelay`. */
    FlowChartDelay = 'FlowChartDelay',
    /** Flowchart sequential access storage → wire `flowChartMagneticTape`. */
    FlowChartSequentialAccessStorage = 'FlowChartSequentialAccessStorage',
    /** Flowchart magnetic disk → wire `flowChartMagneticDisk`. */
    FlowChartMagneticDisk = 'FlowChartMagneticDisk',
    /** Flowchart direct access storage → wire `flowChartMagneticDrum`. */
    FlowChartDirectAccessStorage = 'FlowChartDirectAccessStorage',
    /** Flowchart display → wire `flowChartDisplay`. */
    FlowChartDisplay = 'FlowChartDisplay',

    /** Explosion 1 → wire `irregularSeal1`. */
    Explosion1 = 'Explosion1',
    /** Explosion 2 → wire `irregularSeal2`. */
    Explosion2 = 'Explosion2',
    /** 4-point star → wire `star4`. */
    Star4Point = 'Star4Point',
    /** 5-point star → wire `star5`. */
    Star5Point = 'Star5Point',
    /** 6-point star → wire `star6`. */
    Star6Point = 'Star6Point',
    /** 7-point star → wire `star7`. */
    Star7Point = 'Star7Point',
    /** 8-point star → wire `star8`. */
    Star8Point = 'Star8Point',
    /** 10-point star → wire `star10`. */
    Star10Point = 'Star10Point',
    /** 12-point star → wire `star12`. */
    Star12Point = 'Star12Point',
    /** 16-point star → wire `star16`. */
    Star16Point = 'Star16Point',
    /** 24-point star → wire `star24`. */
    Star24Point = 'Star24Point',
    /** 32-point star → wire `star32`. */
    Star32Point = 'Star32Point',
    /** Up ribbon → wire `ribbon`. */
    UpRibbon = 'UpRibbon',
    /** Down ribbon → wire `ribbon2`. */
    DownRibbon = 'DownRibbon',
    /** Curved up ribbon → wire `ellipseRibbon`. */
    CurvedUpRibbon = 'CurvedUpRibbon',
    /** Curved down ribbon → wire `ellipseRibbon2`. */
    CurvedDownRibbon = 'CurvedDownRibbon',
    /** Vertical scroll → wire `verticalScroll`. */
    VerticalScroll = 'VerticalScroll',
    /** Horizontal scroll → wire `horizontalScroll`. */
    HorizontalScroll = 'HorizontalScroll',
    /** Wave → wire `wave`. */
    Wave = 'Wave',
    /** Double wave → wire `doubleWave`. */
    DoubleWave = 'DoubleWave',

    /** Rectangular callout → wire `wedgeRectCallout`. */
    RectangularCallout = 'RectangularCallout',
    /** Rounded rectangular callout → wire `wedgeRoundRectCallout`. */
    RoundedRectangularCallout = 'RoundedRectangularCallout',
    /** Oval callout → wire `wedgeEllipseCallout`. */
    OvalCallout = 'OvalCallout',
    /** Cloud callout → wire `cloudCallout`. */
    CloudCallout = 'CloudCallout',
    /** Line callout 1 → wire `borderCallout1`. */
    LineCallout1 = 'LineCallout1',
    /** Line callout 2 → wire `borderCallout2`. */
    LineCallout2 = 'LineCallout2',
    /** Line callout 3 → wire `borderCallout3`. */
    LineCallout3 = 'LineCallout3',
    /** Line callout 1 with accent bar → wire `accentCallout1`. */
    LineCallout1AccentBar = 'LineCallout1AccentBar',
    /** Line callout 2 with accent bar → wire `accentCallout2`. */
    LineCallout2AccentBar = 'LineCallout2AccentBar',
    /** Line callout 3 with accent bar → wire `accentCallout3`. */
    LineCallout3AccentBar = 'LineCallout3AccentBar',
    /** Line callout 1 with no border → wire `callout1`. */
    LineCallout1NoBorder = 'LineCallout1NoBorder',
    /** Line callout 2 with no border → wire `callout2`. */
    LineCallout2NoBorder = 'LineCallout2NoBorder',
    /** Line callout 3 with no border → wire `callout3`. */
    LineCallout3NoBorder = 'LineCallout3NoBorder',
    /** Line callout 1 with border and accent bar → wire `accentBorderCallout1`. */
    LineCallout1BorderAndAccentBar = 'LineCallout1BorderAndAccentBar',
    /** Line callout 2 with border and accent bar → wire `accentBorderCallout2`. */
    LineCallout2BorderAndAccentBar = 'LineCallout2BorderAndAccentBar',
    /** Line callout 3 with border and accent bar → wire `accentBorderCallout3`. */
    LineCallout3BorderAndAccentBar = 'LineCallout3BorderAndAccentBar',
    /** Corner → wire `corner`. */
    Corner = 'Corner',
    /** Pie wedge → wire `pieWedge`. */
    PieWedge = 'PieWedge',
    /** Left-right ribbon → wire `leftRightRibbon`. */
    LeftRightRibbon = 'LeftRightRibbon',
    /** Funnel → wire `funnel`. */
    Funnel = 'Funnel',
    /** 6-tooth gear → wire `gear6`. */
    Gear6 = 'Gear6',
    /** 9-tooth gear → wire `gear9`. */
    Gear9 = 'Gear9'
}
/**
 * One public predefined auto-shape kind identifier.
 */
export type AutoShapeTypeValue = AutoShapeType;
/**
 * OOXML `ST_ShapeType` tokens emitted by this API for `a:prstGeom/@prst`.
 *
 * @remarks
 * Subset of Transitional `dml-main.xsd` `ST_ShapeType` (~1717). Every token
 * below is an enumeration value in that simple type.
 */
export type AutoShapePrst =
    | 'rect' | 'ellipse' | 'arc' | 'line'
    | 'bentConnector3' | 'curvedConnector3' | 'bentConnector2' | 'straightConnector1'
    | 'bentConnector4' | 'bentConnector5' | 'curvedConnector2' | 'curvedConnector4' | 'curvedConnector5'
    | 'roundRect' | 'snip1Rect' | 'snip2SameRect' | 'snip2DiagRect' | 'snipRoundRect'
    | 'round1Rect' | 'round2SameRect' | 'round2DiagRect'
    | 'triangle' | 'rtTriangle' | 'parallelogram' | 'trapezoid' | 'diamond' | 'pentagon'
    | 'hexagon' | 'heptagon' | 'octagon' | 'decagon' | 'dodecagon'
    | 'pie' | 'chord' | 'teardrop' | 'frame' | 'halfFrame' | 'diagStripe' | 'plus'
    | 'plaque' | 'can' | 'cube' | 'bevel' | 'donut' | 'noSmoking' | 'blockArc'
    | 'foldedCorner' | 'smileyFace' | 'heart' | 'lightningBolt' | 'sun' | 'moon' | 'cloud'
    | 'bracketPair' | 'bracePair' | 'leftBracket' | 'rightBracket' | 'leftBrace' | 'rightBrace'
    | 'rightArrow' | 'leftArrow' | 'upArrow' | 'downArrow' | 'leftRightArrow' | 'upDownArrow'
    | 'quadArrow' | 'leftRightUpArrow' | 'bentArrow' | 'uturnArrow' | 'leftUpArrow' | 'bentUpArrow'
    | 'curvedRightArrow' | 'curvedLeftArrow' | 'curvedUpArrow' | 'curvedDownArrow'
    | 'stripedRightArrow' | 'notchedRightArrow' | 'homePlate' | 'chevron'
    | 'rightArrowCallout' | 'downArrowCallout' | 'leftArrowCallout' | 'upArrowCallout'
    | 'leftRightArrowCallout' | 'upDownArrowCallout' | 'quadArrowCallout'
    | 'circularArrow' | 'leftCircularArrow' | 'swooshArrow'
    | 'mathPlus' | 'mathMinus' | 'mathMultiply' | 'mathDivide' | 'mathEqual' | 'mathNotEqual'
    | 'flowChartProcess' | 'flowChartAlternateProcess' | 'flowChartDecision' | 'flowChartInputOutput'
    | 'flowChartPredefinedProcess' | 'flowChartInternalStorage' | 'flowChartDocument' | 'flowChartMultidocument'
    | 'flowChartTerminator' | 'flowChartPreparation' | 'flowChartManualInput' | 'flowChartManualOperation'
    | 'flowChartConnector' | 'flowChartOffpageConnector' | 'flowChartPunchedCard' | 'flowChartPunchedTape'
    | 'flowChartSummingJunction' | 'flowChartOr' | 'flowChartCollate' | 'flowChartSort'
    | 'flowChartExtract' | 'flowChartMerge' | 'flowChartOnlineStorage' | 'flowChartDelay'
    | 'flowChartMagneticTape' | 'flowChartMagneticDisk' | 'flowChartMagneticDrum' | 'flowChartDisplay'
    | 'irregularSeal1' | 'irregularSeal2'
    | 'star4' | 'star5' | 'star6' | 'star7' | 'star8' | 'star10' | 'star12' | 'star16' | 'star24' | 'star32'
    | 'ribbon' | 'ribbon2' | 'ellipseRibbon' | 'ellipseRibbon2'
    | 'verticalScroll' | 'horizontalScroll' | 'wave' | 'doubleWave'
    | 'wedgeRectCallout' | 'wedgeRoundRectCallout' | 'wedgeEllipseCallout' | 'cloudCallout'
    | 'borderCallout1' | 'borderCallout2' | 'borderCallout3'
    | 'accentCallout1' | 'accentCallout2' | 'accentCallout3'
    | 'callout1' | 'callout2' | 'callout3'
    | 'accentBorderCallout1' | 'accentBorderCallout2' | 'accentBorderCallout3'
    | 'corner' | 'pieWedge' | 'leftRightRibbon' | 'funnel' | 'gear6' | 'gear9';
const AUTO_SHAPE_TYPE_VALUES: ReadonlyArray<AutoShapeTypeValue> = Object.freeze(objectValues<AutoShapeTypeValue>(AutoShapeType));
/**
 * Returns `true` when `value` is one of the public {@link AutoShapeType} kind ids.
 *
 * @param {string} value - Candidate string (public kind name, not an OOXML `prst` token).
 * @returns {boolean} `true` when `value` is a known {@link AutoShapeType} kind.
 */
export function isAutoShapeType(value: string): value is AutoShapeTypeValue {
    return arrayIncludes(AUTO_SHAPE_TYPE_VALUES as ReadonlyArray<string>, value);
}
/**
 * Default `cNvPr/@name` for each public auto-shape kind.
 *
 * @remarks
 * Circle keeps the public name `"Circle"` even though the wire `prst` is
 * `ellipse`, so round-tripped handles remain distinguishable from Oval.
 * Names match the enum keys (the public kind id).
 */
export const DEFAULT_AUTO_SHAPE_NAMES: Readonly<Record<AutoShapeTypeValue, string>> = Object.freeze({
    Rectangle: 'Rectangle',
    Oval: 'Oval',
    Circle: 'Circle',
    Arc: 'Arc',
    Line: 'Line',
    ElbowConnector: 'ElbowConnector',
    CurvedConnector: 'CurvedConnector',
    BentConnector2: 'BentConnector2',
    StraightConnector: 'StraightConnector',
    BentConnector4: 'BentConnector4',
    BentConnector5: 'BentConnector5',
    CurvedConnector2: 'CurvedConnector2',
    CurvedConnector4: 'CurvedConnector4',
    CurvedConnector5: 'CurvedConnector5',
    RoundedRectangle: 'RoundedRectangle',
    SnipSingleCornerRectangle: 'SnipSingleCornerRectangle',
    SnipSameSideCornerRectangle: 'SnipSameSideCornerRectangle',
    SnipDiagonalCornerRectangle: 'SnipDiagonalCornerRectangle',
    SnipAndRoundSingleCornerRectangle: 'SnipAndRoundSingleCornerRectangle',
    RoundSingleCornerRectangle: 'RoundSingleCornerRectangle',
    RoundSameSideCornerRectangle: 'RoundSameSideCornerRectangle',
    RoundDiagonalCornerRectangle: 'RoundDiagonalCornerRectangle',
    IsoscelesTriangle: 'IsoscelesTriangle',
    RightTriangle: 'RightTriangle',
    Parallelogram: 'Parallelogram',
    Trapezoid: 'Trapezoid',
    Diamond: 'Diamond',
    RegularPentagon: 'RegularPentagon',
    Hexagon: 'Hexagon',
    Heptagon: 'Heptagon',
    Octagon: 'Octagon',
    Decagon: 'Decagon',
    Dodecagon: 'Dodecagon',
    Pie: 'Pie',
    Chord: 'Chord',
    Teardrop: 'Teardrop',
    Frame: 'Frame',
    HalfFrame: 'HalfFrame',
    DiagonalStripe: 'DiagonalStripe',
    Cross: 'Cross',
    Plaque: 'Plaque',
    Can: 'Can',
    Cube: 'Cube',
    Bevel: 'Bevel',
    Donut: 'Donut',
    NoSymbol: 'NoSymbol',
    BlockArc: 'BlockArc',
    FoldedCorner: 'FoldedCorner',
    SmileyFace: 'SmileyFace',
    Heart: 'Heart',
    LightningBolt: 'LightningBolt',
    Sun: 'Sun',
    Moon: 'Moon',
    Cloud: 'Cloud',
    DoubleBracket: 'DoubleBracket',
    DoubleBrace: 'DoubleBrace',
    LeftBracket: 'LeftBracket',
    RightBracket: 'RightBracket',
    LeftBrace: 'LeftBrace',
    RightBrace: 'RightBrace',
    RightArrow: 'RightArrow',
    LeftArrow: 'LeftArrow',
    UpArrow: 'UpArrow',
    DownArrow: 'DownArrow',
    LeftRightArrow: 'LeftRightArrow',
    UpDownArrow: 'UpDownArrow',
    QuadArrow: 'QuadArrow',
    LeftRightUpArrow: 'LeftRightUpArrow',
    BentArrow: 'BentArrow',
    UTurnArrow: 'UTurnArrow',
    LeftUpArrow: 'LeftUpArrow',
    BentUpArrow: 'BentUpArrow',
    CurvedRightArrow: 'CurvedRightArrow',
    CurvedLeftArrow: 'CurvedLeftArrow',
    CurvedUpArrow: 'CurvedUpArrow',
    CurvedDownArrow: 'CurvedDownArrow',
    StripedRightArrow: 'StripedRightArrow',
    NotchedRightArrow: 'NotchedRightArrow',
    Pentagon: 'Pentagon',
    Chevron: 'Chevron',
    RightArrowCallout: 'RightArrowCallout',
    DownArrowCallout: 'DownArrowCallout',
    LeftArrowCallout: 'LeftArrowCallout',
    UpArrowCallout: 'UpArrowCallout',
    LeftRightArrowCallout: 'LeftRightArrowCallout',
    UpDownArrowCallout: 'UpDownArrowCallout',
    QuadArrowCallout: 'QuadArrowCallout',
    CircularArrow: 'CircularArrow',
    LeftCircularArrow: 'LeftCircularArrow',
    SwooshArrow: 'SwooshArrow',
    MathPlus: 'MathPlus',
    MathMinus: 'MathMinus',
    MathMultiply: 'MathMultiply',
    MathDivision: 'MathDivision',
    MathEqual: 'MathEqual',
    MathNotEqual: 'MathNotEqual',
    FlowChartProcess: 'FlowChartProcess',
    FlowChartAlternateProcess: 'FlowChartAlternateProcess',
    FlowChartDecision: 'FlowChartDecision',
    FlowChartData: 'FlowChartData',
    FlowChartPredefinedProcess: 'FlowChartPredefinedProcess',
    FlowChartInternalStorage: 'FlowChartInternalStorage',
    FlowChartDocument: 'FlowChartDocument',
    FlowChartMultiDocument: 'FlowChartMultiDocument',
    FlowChartTerminator: 'FlowChartTerminator',
    FlowChartPreparation: 'FlowChartPreparation',
    FlowChartManualInput: 'FlowChartManualInput',
    FlowChartManualOperation: 'FlowChartManualOperation',
    FlowChartConnector: 'FlowChartConnector',
    FlowChartOffPageConnector: 'FlowChartOffPageConnector',
    FlowChartCard: 'FlowChartCard',
    FlowChartPunchedTape: 'FlowChartPunchedTape',
    FlowChartSummingJunction: 'FlowChartSummingJunction',
    FlowChartOr: 'FlowChartOr',
    FlowChartCollate: 'FlowChartCollate',
    FlowChartSort: 'FlowChartSort',
    FlowChartExtract: 'FlowChartExtract',
    FlowChartMerge: 'FlowChartMerge',
    FlowChartStoredData: 'FlowChartStoredData',
    FlowChartDelay: 'FlowChartDelay',
    FlowChartSequentialAccessStorage: 'FlowChartSequentialAccessStorage',
    FlowChartMagneticDisk: 'FlowChartMagneticDisk',
    FlowChartDirectAccessStorage: 'FlowChartDirectAccessStorage',
    FlowChartDisplay: 'FlowChartDisplay',
    Explosion1: 'Explosion1',
    Explosion2: 'Explosion2',
    Star4Point: 'Star4Point',
    Star5Point: 'Star5Point',
    Star6Point: 'Star6Point',
    Star7Point: 'Star7Point',
    Star8Point: 'Star8Point',
    Star10Point: 'Star10Point',
    Star12Point: 'Star12Point',
    Star16Point: 'Star16Point',
    Star24Point: 'Star24Point',
    Star32Point: 'Star32Point',
    UpRibbon: 'UpRibbon',
    DownRibbon: 'DownRibbon',
    CurvedUpRibbon: 'CurvedUpRibbon',
    CurvedDownRibbon: 'CurvedDownRibbon',
    VerticalScroll: 'VerticalScroll',
    HorizontalScroll: 'HorizontalScroll',
    Wave: 'Wave',
    DoubleWave: 'DoubleWave',
    RectangularCallout: 'RectangularCallout',
    RoundedRectangularCallout: 'RoundedRectangularCallout',
    OvalCallout: 'OvalCallout',
    CloudCallout: 'CloudCallout',
    LineCallout1: 'LineCallout1',
    LineCallout2: 'LineCallout2',
    LineCallout3: 'LineCallout3',
    LineCallout1AccentBar: 'LineCallout1AccentBar',
    LineCallout2AccentBar: 'LineCallout2AccentBar',
    LineCallout3AccentBar: 'LineCallout3AccentBar',
    LineCallout1NoBorder: 'LineCallout1NoBorder',
    LineCallout2NoBorder: 'LineCallout2NoBorder',
    LineCallout3NoBorder: 'LineCallout3NoBorder',
    LineCallout1BorderAndAccentBar: 'LineCallout1BorderAndAccentBar',
    LineCallout2BorderAndAccentBar: 'LineCallout2BorderAndAccentBar',
    LineCallout3BorderAndAccentBar: 'LineCallout3BorderAndAccentBar',
    Corner: 'Corner',
    PieWedge: 'PieWedge',
    LeftRightRibbon: 'LeftRightRibbon',
    Funnel: 'Funnel',
    Gear6: 'Gear6',
    Gear9: 'Gear9'
});
/**
 * Maps a public {@link AutoShapeType} kind to its `ST_ShapeType` wire token.
 *
 * @remarks Citation: Transitional `dml-main.xsd` `ST_ShapeType` (~1717). Circle has no distinct token and shares
 * `ellipse` with Oval. Several public names differ from the wire token
 * (`Cross` → `plus`, `NoSymbol` → `noSmoking`, `Pentagon` → `homePlate`,
 * `MathDivision` → `mathDivide`, flowchart and callout aliases listed in the
 * switch). ElbowConnector and CurvedConnector use the 3-segment connector tokens.
 * @param {AutoShapeTypeValue} type - Public kind (`AutoShapeType.Rectangle`, …).
 * @returns {AutoShapePrst} OOXML `a:prstGeom/@prst` token.
 */
export function autoShapePrst(type: AutoShapeTypeValue): AutoShapePrst {
    switch (type) {
    case AutoShapeType.Rectangle:
        return 'rect';
    case AutoShapeType.Oval:
    case AutoShapeType.Circle:
        return 'ellipse';
    case AutoShapeType.Arc:
        return 'arc';
    case AutoShapeType.Line:
        return 'line';
    case AutoShapeType.ElbowConnector:
        return 'bentConnector3';
    case AutoShapeType.CurvedConnector:
        return 'curvedConnector3';
    case AutoShapeType.BentConnector2:
        return 'bentConnector2';
    case AutoShapeType.StraightConnector:
        return 'straightConnector1';
    case AutoShapeType.BentConnector4:
        return 'bentConnector4';
    case AutoShapeType.BentConnector5:
        return 'bentConnector5';
    case AutoShapeType.CurvedConnector2:
        return 'curvedConnector2';
    case AutoShapeType.CurvedConnector4:
        return 'curvedConnector4';
    case AutoShapeType.CurvedConnector5:
        return 'curvedConnector5';
    case AutoShapeType.RoundedRectangle:
        return 'roundRect';
    case AutoShapeType.SnipSingleCornerRectangle:
        return 'snip1Rect';
    case AutoShapeType.SnipSameSideCornerRectangle:
        return 'snip2SameRect';
    case AutoShapeType.SnipDiagonalCornerRectangle:
        return 'snip2DiagRect';
    case AutoShapeType.SnipAndRoundSingleCornerRectangle:
        return 'snipRoundRect';
    case AutoShapeType.RoundSingleCornerRectangle:
        return 'round1Rect';
    case AutoShapeType.RoundSameSideCornerRectangle:
        return 'round2SameRect';
    case AutoShapeType.RoundDiagonalCornerRectangle:
        return 'round2DiagRect';
    case AutoShapeType.IsoscelesTriangle:
        return 'triangle';
    case AutoShapeType.RightTriangle:
        return 'rtTriangle';
    case AutoShapeType.Parallelogram:
        return 'parallelogram';
    case AutoShapeType.Trapezoid:
        return 'trapezoid';
    case AutoShapeType.Diamond:
        return 'diamond';
    case AutoShapeType.RegularPentagon:
        return 'pentagon';
    case AutoShapeType.Hexagon:
        return 'hexagon';
    case AutoShapeType.Heptagon:
        return 'heptagon';
    case AutoShapeType.Octagon:
        return 'octagon';
    case AutoShapeType.Decagon:
        return 'decagon';
    case AutoShapeType.Dodecagon:
        return 'dodecagon';
    case AutoShapeType.Pie:
        return 'pie';
    case AutoShapeType.Chord:
        return 'chord';
    case AutoShapeType.Teardrop:
        return 'teardrop';
    case AutoShapeType.Frame:
        return 'frame';
    case AutoShapeType.HalfFrame:
        return 'halfFrame';
    case AutoShapeType.DiagonalStripe:
        return 'diagStripe';
    case AutoShapeType.Cross:
        return 'plus';
    case AutoShapeType.Plaque:
        return 'plaque';
    case AutoShapeType.Can:
        return 'can';
    case AutoShapeType.Cube:
        return 'cube';
    case AutoShapeType.Bevel:
        return 'bevel';
    case AutoShapeType.Donut:
        return 'donut';
    case AutoShapeType.NoSymbol:
        return 'noSmoking';
    case AutoShapeType.BlockArc:
        return 'blockArc';
    case AutoShapeType.FoldedCorner:
        return 'foldedCorner';
    case AutoShapeType.SmileyFace:
        return 'smileyFace';
    case AutoShapeType.Heart:
        return 'heart';
    case AutoShapeType.LightningBolt:
        return 'lightningBolt';
    case AutoShapeType.Sun:
        return 'sun';
    case AutoShapeType.Moon:
        return 'moon';
    case AutoShapeType.Cloud:
        return 'cloud';
    case AutoShapeType.DoubleBracket:
        return 'bracketPair';
    case AutoShapeType.DoubleBrace:
        return 'bracePair';
    case AutoShapeType.LeftBracket:
        return 'leftBracket';
    case AutoShapeType.RightBracket:
        return 'rightBracket';
    case AutoShapeType.LeftBrace:
        return 'leftBrace';
    case AutoShapeType.RightBrace:
        return 'rightBrace';
    case AutoShapeType.RightArrow:
        return 'rightArrow';
    case AutoShapeType.LeftArrow:
        return 'leftArrow';
    case AutoShapeType.UpArrow:
        return 'upArrow';
    case AutoShapeType.DownArrow:
        return 'downArrow';
    case AutoShapeType.LeftRightArrow:
        return 'leftRightArrow';
    case AutoShapeType.UpDownArrow:
        return 'upDownArrow';
    case AutoShapeType.QuadArrow:
        return 'quadArrow';
    case AutoShapeType.LeftRightUpArrow:
        return 'leftRightUpArrow';
    case AutoShapeType.BentArrow:
        return 'bentArrow';
    case AutoShapeType.UTurnArrow:
        return 'uturnArrow';
    case AutoShapeType.LeftUpArrow:
        return 'leftUpArrow';
    case AutoShapeType.BentUpArrow:
        return 'bentUpArrow';
    case AutoShapeType.CurvedRightArrow:
        return 'curvedRightArrow';
    case AutoShapeType.CurvedLeftArrow:
        return 'curvedLeftArrow';
    case AutoShapeType.CurvedUpArrow:
        return 'curvedUpArrow';
    case AutoShapeType.CurvedDownArrow:
        return 'curvedDownArrow';
    case AutoShapeType.StripedRightArrow:
        return 'stripedRightArrow';
    case AutoShapeType.NotchedRightArrow:
        return 'notchedRightArrow';
    case AutoShapeType.Pentagon:
        return 'homePlate';
    case AutoShapeType.Chevron:
        return 'chevron';
    case AutoShapeType.RightArrowCallout:
        return 'rightArrowCallout';
    case AutoShapeType.DownArrowCallout:
        return 'downArrowCallout';
    case AutoShapeType.LeftArrowCallout:
        return 'leftArrowCallout';
    case AutoShapeType.UpArrowCallout:
        return 'upArrowCallout';
    case AutoShapeType.LeftRightArrowCallout:
        return 'leftRightArrowCallout';
    case AutoShapeType.UpDownArrowCallout:
        return 'upDownArrowCallout';
    case AutoShapeType.QuadArrowCallout:
        return 'quadArrowCallout';
    case AutoShapeType.CircularArrow:
        return 'circularArrow';
    case AutoShapeType.LeftCircularArrow:
        return 'leftCircularArrow';
    case AutoShapeType.SwooshArrow:
        return 'swooshArrow';
    case AutoShapeType.MathPlus:
        return 'mathPlus';
    case AutoShapeType.MathMinus:
        return 'mathMinus';
    case AutoShapeType.MathMultiply:
        return 'mathMultiply';
    case AutoShapeType.MathDivision:
        return 'mathDivide';
    case AutoShapeType.MathEqual:
        return 'mathEqual';
    case AutoShapeType.MathNotEqual:
        return 'mathNotEqual';
    case AutoShapeType.FlowChartProcess:
        return 'flowChartProcess';
    case AutoShapeType.FlowChartAlternateProcess:
        return 'flowChartAlternateProcess';
    case AutoShapeType.FlowChartDecision:
        return 'flowChartDecision';
    case AutoShapeType.FlowChartData:
        return 'flowChartInputOutput';
    case AutoShapeType.FlowChartPredefinedProcess:
        return 'flowChartPredefinedProcess';
    case AutoShapeType.FlowChartInternalStorage:
        return 'flowChartInternalStorage';
    case AutoShapeType.FlowChartDocument:
        return 'flowChartDocument';
    case AutoShapeType.FlowChartMultiDocument:
        return 'flowChartMultidocument';
    case AutoShapeType.FlowChartTerminator:
        return 'flowChartTerminator';
    case AutoShapeType.FlowChartPreparation:
        return 'flowChartPreparation';
    case AutoShapeType.FlowChartManualInput:
        return 'flowChartManualInput';
    case AutoShapeType.FlowChartManualOperation:
        return 'flowChartManualOperation';
    case AutoShapeType.FlowChartConnector:
        return 'flowChartConnector';
    case AutoShapeType.FlowChartOffPageConnector:
        return 'flowChartOffpageConnector';
    case AutoShapeType.FlowChartCard:
        return 'flowChartPunchedCard';
    case AutoShapeType.FlowChartPunchedTape:
        return 'flowChartPunchedTape';
    case AutoShapeType.FlowChartSummingJunction:
        return 'flowChartSummingJunction';
    case AutoShapeType.FlowChartOr:
        return 'flowChartOr';
    case AutoShapeType.FlowChartCollate:
        return 'flowChartCollate';
    case AutoShapeType.FlowChartSort:
        return 'flowChartSort';
    case AutoShapeType.FlowChartExtract:
        return 'flowChartExtract';
    case AutoShapeType.FlowChartMerge:
        return 'flowChartMerge';
    case AutoShapeType.FlowChartStoredData:
        return 'flowChartOnlineStorage';
    case AutoShapeType.FlowChartDelay:
        return 'flowChartDelay';
    case AutoShapeType.FlowChartSequentialAccessStorage:
        return 'flowChartMagneticTape';
    case AutoShapeType.FlowChartMagneticDisk:
        return 'flowChartMagneticDisk';
    case AutoShapeType.FlowChartDirectAccessStorage:
        return 'flowChartMagneticDrum';
    case AutoShapeType.FlowChartDisplay:
        return 'flowChartDisplay';
    case AutoShapeType.Explosion1:
        return 'irregularSeal1';
    case AutoShapeType.Explosion2:
        return 'irregularSeal2';
    case AutoShapeType.Star4Point:
        return 'star4';
    case AutoShapeType.Star5Point:
        return 'star5';
    case AutoShapeType.Star6Point:
        return 'star6';
    case AutoShapeType.Star7Point:
        return 'star7';
    case AutoShapeType.Star8Point:
        return 'star8';
    case AutoShapeType.Star10Point:
        return 'star10';
    case AutoShapeType.Star12Point:
        return 'star12';
    case AutoShapeType.Star16Point:
        return 'star16';
    case AutoShapeType.Star24Point:
        return 'star24';
    case AutoShapeType.Star32Point:
        return 'star32';
    case AutoShapeType.UpRibbon:
        return 'ribbon';
    case AutoShapeType.DownRibbon:
        return 'ribbon2';
    case AutoShapeType.CurvedUpRibbon:
        return 'ellipseRibbon';
    case AutoShapeType.CurvedDownRibbon:
        return 'ellipseRibbon2';
    case AutoShapeType.VerticalScroll:
        return 'verticalScroll';
    case AutoShapeType.HorizontalScroll:
        return 'horizontalScroll';
    case AutoShapeType.Wave:
        return 'wave';
    case AutoShapeType.DoubleWave:
        return 'doubleWave';
    case AutoShapeType.RectangularCallout:
        return 'wedgeRectCallout';
    case AutoShapeType.RoundedRectangularCallout:
        return 'wedgeRoundRectCallout';
    case AutoShapeType.OvalCallout:
        return 'wedgeEllipseCallout';
    case AutoShapeType.CloudCallout:
        return 'cloudCallout';
    case AutoShapeType.LineCallout1:
        return 'borderCallout1';
    case AutoShapeType.LineCallout2:
        return 'borderCallout2';
    case AutoShapeType.LineCallout3:
        return 'borderCallout3';
    case AutoShapeType.LineCallout1AccentBar:
        return 'accentCallout1';
    case AutoShapeType.LineCallout2AccentBar:
        return 'accentCallout2';
    case AutoShapeType.LineCallout3AccentBar:
        return 'accentCallout3';
    case AutoShapeType.LineCallout1NoBorder:
        return 'callout1';
    case AutoShapeType.LineCallout2NoBorder:
        return 'callout2';
    case AutoShapeType.LineCallout3NoBorder:
        return 'callout3';
    case AutoShapeType.LineCallout1BorderAndAccentBar:
        return 'accentBorderCallout1';
    case AutoShapeType.LineCallout2BorderAndAccentBar:
        return 'accentBorderCallout2';
    case AutoShapeType.LineCallout3BorderAndAccentBar:
        return 'accentBorderCallout3';
    case AutoShapeType.Corner:
        return 'corner';
    case AutoShapeType.PieWedge:
        return 'pieWedge';
    case AutoShapeType.LeftRightRibbon:
        return 'leftRightRibbon';
    case AutoShapeType.Funnel:
        return 'funnel';
    case AutoShapeType.Gear6:
        return 'gear6';
    case AutoShapeType.Gear9:
        return 'gear9';
    default: {
        const _exhaustive: any = type; // eslint-disable-line
        return _exhaustive;
    }
    }
}
/**
 * `ST_ShapeType` token → public kind, for tokens that map to exactly one kind.
 *
 * @remarks
 * `ellipse` is omitted: Circle and Oval share it. Callers disambiguate with
 * `cNvPr/@name === "Circle"`.
 */
const PRST_TO_AUTO_SHAPE: Readonly<Record<string, AutoShapeTypeValue>> = Object.freeze({
    rect: AutoShapeType.Rectangle,
    arc: AutoShapeType.Arc,
    line: AutoShapeType.Line,
    bentConnector3: AutoShapeType.ElbowConnector,
    curvedConnector3: AutoShapeType.CurvedConnector,
    bentConnector2: AutoShapeType.BentConnector2,
    straightConnector1: AutoShapeType.StraightConnector,
    bentConnector4: AutoShapeType.BentConnector4,
    bentConnector5: AutoShapeType.BentConnector5,
    curvedConnector2: AutoShapeType.CurvedConnector2,
    curvedConnector4: AutoShapeType.CurvedConnector4,
    curvedConnector5: AutoShapeType.CurvedConnector5,
    roundRect: AutoShapeType.RoundedRectangle,
    snip1Rect: AutoShapeType.SnipSingleCornerRectangle,
    snip2SameRect: AutoShapeType.SnipSameSideCornerRectangle,
    snip2DiagRect: AutoShapeType.SnipDiagonalCornerRectangle,
    snipRoundRect: AutoShapeType.SnipAndRoundSingleCornerRectangle,
    round1Rect: AutoShapeType.RoundSingleCornerRectangle,
    round2SameRect: AutoShapeType.RoundSameSideCornerRectangle,
    round2DiagRect: AutoShapeType.RoundDiagonalCornerRectangle,
    triangle: AutoShapeType.IsoscelesTriangle,
    rtTriangle: AutoShapeType.RightTriangle,
    parallelogram: AutoShapeType.Parallelogram,
    trapezoid: AutoShapeType.Trapezoid,
    diamond: AutoShapeType.Diamond,
    pentagon: AutoShapeType.RegularPentagon,
    hexagon: AutoShapeType.Hexagon,
    heptagon: AutoShapeType.Heptagon,
    octagon: AutoShapeType.Octagon,
    decagon: AutoShapeType.Decagon,
    dodecagon: AutoShapeType.Dodecagon,
    pie: AutoShapeType.Pie,
    chord: AutoShapeType.Chord,
    teardrop: AutoShapeType.Teardrop,
    frame: AutoShapeType.Frame,
    halfFrame: AutoShapeType.HalfFrame,
    diagStripe: AutoShapeType.DiagonalStripe,
    plus: AutoShapeType.Cross,
    plaque: AutoShapeType.Plaque,
    can: AutoShapeType.Can,
    cube: AutoShapeType.Cube,
    bevel: AutoShapeType.Bevel,
    donut: AutoShapeType.Donut,
    noSmoking: AutoShapeType.NoSymbol,
    blockArc: AutoShapeType.BlockArc,
    foldedCorner: AutoShapeType.FoldedCorner,
    smileyFace: AutoShapeType.SmileyFace,
    heart: AutoShapeType.Heart,
    lightningBolt: AutoShapeType.LightningBolt,
    sun: AutoShapeType.Sun,
    moon: AutoShapeType.Moon,
    cloud: AutoShapeType.Cloud,
    bracketPair: AutoShapeType.DoubleBracket,
    bracePair: AutoShapeType.DoubleBrace,
    leftBracket: AutoShapeType.LeftBracket,
    rightBracket: AutoShapeType.RightBracket,
    leftBrace: AutoShapeType.LeftBrace,
    rightBrace: AutoShapeType.RightBrace,
    rightArrow: AutoShapeType.RightArrow,
    leftArrow: AutoShapeType.LeftArrow,
    upArrow: AutoShapeType.UpArrow,
    downArrow: AutoShapeType.DownArrow,
    leftRightArrow: AutoShapeType.LeftRightArrow,
    upDownArrow: AutoShapeType.UpDownArrow,
    quadArrow: AutoShapeType.QuadArrow,
    leftRightUpArrow: AutoShapeType.LeftRightUpArrow,
    bentArrow: AutoShapeType.BentArrow,
    uturnArrow: AutoShapeType.UTurnArrow,
    leftUpArrow: AutoShapeType.LeftUpArrow,
    bentUpArrow: AutoShapeType.BentUpArrow,
    curvedRightArrow: AutoShapeType.CurvedRightArrow,
    curvedLeftArrow: AutoShapeType.CurvedLeftArrow,
    curvedUpArrow: AutoShapeType.CurvedUpArrow,
    curvedDownArrow: AutoShapeType.CurvedDownArrow,
    stripedRightArrow: AutoShapeType.StripedRightArrow,
    notchedRightArrow: AutoShapeType.NotchedRightArrow,
    homePlate: AutoShapeType.Pentagon,
    chevron: AutoShapeType.Chevron,
    rightArrowCallout: AutoShapeType.RightArrowCallout,
    downArrowCallout: AutoShapeType.DownArrowCallout,
    leftArrowCallout: AutoShapeType.LeftArrowCallout,
    upArrowCallout: AutoShapeType.UpArrowCallout,
    leftRightArrowCallout: AutoShapeType.LeftRightArrowCallout,
    upDownArrowCallout: AutoShapeType.UpDownArrowCallout,
    quadArrowCallout: AutoShapeType.QuadArrowCallout,
    circularArrow: AutoShapeType.CircularArrow,
    leftCircularArrow: AutoShapeType.LeftCircularArrow,
    swooshArrow: AutoShapeType.SwooshArrow,
    mathPlus: AutoShapeType.MathPlus,
    mathMinus: AutoShapeType.MathMinus,
    mathMultiply: AutoShapeType.MathMultiply,
    mathDivide: AutoShapeType.MathDivision,
    mathEqual: AutoShapeType.MathEqual,
    mathNotEqual: AutoShapeType.MathNotEqual,
    flowChartProcess: AutoShapeType.FlowChartProcess,
    flowChartAlternateProcess: AutoShapeType.FlowChartAlternateProcess,
    flowChartDecision: AutoShapeType.FlowChartDecision,
    flowChartInputOutput: AutoShapeType.FlowChartData,
    flowChartPredefinedProcess: AutoShapeType.FlowChartPredefinedProcess,
    flowChartInternalStorage: AutoShapeType.FlowChartInternalStorage,
    flowChartDocument: AutoShapeType.FlowChartDocument,
    flowChartMultidocument: AutoShapeType.FlowChartMultiDocument,
    flowChartTerminator: AutoShapeType.FlowChartTerminator,
    flowChartPreparation: AutoShapeType.FlowChartPreparation,
    flowChartManualInput: AutoShapeType.FlowChartManualInput,
    flowChartManualOperation: AutoShapeType.FlowChartManualOperation,
    flowChartConnector: AutoShapeType.FlowChartConnector,
    flowChartOffpageConnector: AutoShapeType.FlowChartOffPageConnector,
    flowChartPunchedCard: AutoShapeType.FlowChartCard,
    flowChartPunchedTape: AutoShapeType.FlowChartPunchedTape,
    flowChartSummingJunction: AutoShapeType.FlowChartSummingJunction,
    flowChartOr: AutoShapeType.FlowChartOr,
    flowChartCollate: AutoShapeType.FlowChartCollate,
    flowChartSort: AutoShapeType.FlowChartSort,
    flowChartExtract: AutoShapeType.FlowChartExtract,
    flowChartMerge: AutoShapeType.FlowChartMerge,
    flowChartOnlineStorage: AutoShapeType.FlowChartStoredData,
    flowChartDelay: AutoShapeType.FlowChartDelay,
    flowChartMagneticTape: AutoShapeType.FlowChartSequentialAccessStorage,
    flowChartMagneticDisk: AutoShapeType.FlowChartMagneticDisk,
    flowChartMagneticDrum: AutoShapeType.FlowChartDirectAccessStorage,
    flowChartDisplay: AutoShapeType.FlowChartDisplay,
    irregularSeal1: AutoShapeType.Explosion1,
    irregularSeal2: AutoShapeType.Explosion2,
    star4: AutoShapeType.Star4Point,
    star5: AutoShapeType.Star5Point,
    star6: AutoShapeType.Star6Point,
    star7: AutoShapeType.Star7Point,
    star8: AutoShapeType.Star8Point,
    star10: AutoShapeType.Star10Point,
    star12: AutoShapeType.Star12Point,
    star16: AutoShapeType.Star16Point,
    star24: AutoShapeType.Star24Point,
    star32: AutoShapeType.Star32Point,
    ribbon: AutoShapeType.UpRibbon,
    ribbon2: AutoShapeType.DownRibbon,
    ellipseRibbon: AutoShapeType.CurvedUpRibbon,
    ellipseRibbon2: AutoShapeType.CurvedDownRibbon,
    verticalScroll: AutoShapeType.VerticalScroll,
    horizontalScroll: AutoShapeType.HorizontalScroll,
    wave: AutoShapeType.Wave,
    doubleWave: AutoShapeType.DoubleWave,
    wedgeRectCallout: AutoShapeType.RectangularCallout,
    wedgeRoundRectCallout: AutoShapeType.RoundedRectangularCallout,
    wedgeEllipseCallout: AutoShapeType.OvalCallout,
    cloudCallout: AutoShapeType.CloudCallout,
    borderCallout1: AutoShapeType.LineCallout1,
    borderCallout2: AutoShapeType.LineCallout2,
    borderCallout3: AutoShapeType.LineCallout3,
    accentCallout1: AutoShapeType.LineCallout1AccentBar,
    accentCallout2: AutoShapeType.LineCallout2AccentBar,
    accentCallout3: AutoShapeType.LineCallout3AccentBar,
    callout1: AutoShapeType.LineCallout1NoBorder,
    callout2: AutoShapeType.LineCallout2NoBorder,
    callout3: AutoShapeType.LineCallout3NoBorder,
    accentBorderCallout1: AutoShapeType.LineCallout1BorderAndAccentBar,
    accentBorderCallout2: AutoShapeType.LineCallout2BorderAndAccentBar,
    accentBorderCallout3: AutoShapeType.LineCallout3BorderAndAccentBar,
    corner: AutoShapeType.Corner,
    pieWedge: AutoShapeType.PieWedge,
    leftRightRibbon: AutoShapeType.LeftRightRibbon,
    funnel: AutoShapeType.Funnel,
    gear6: AutoShapeType.Gear6,
    gear9: AutoShapeType.Gear9
});
/**
 * Resolves a public kind from an authored `a:prstGeom/@prst` token.
 *
 * @remarks
 * `ellipse` is ambiguous. When `cNvPrName` is `"Circle"` the result is
 * {@link AutoShapeType.Circle}; any other name (including a missing name)
 * is {@link AutoShapeType.Oval}. Tokens this library does not expose
 * (`actionButtonBlank`, `chartX`, …) return `undefined` — they are not
 * rewritten.
 *
 * @param {string} prst - `ST_ShapeType` token.
 * @param {string | undefined} cNvPrName - Authored `cNvPr/@name`, used only for `ellipse`.
 * @returns {AutoShapeTypeValue | undefined} Public kind, or `undefined` when unmapped.
 */
export function autoShapeTypeFromPrst(prst: string, cNvPrName: string | undefined): AutoShapeTypeValue | undefined {
    if (prst === 'ellipse') {
        return cNvPrName === 'Circle' ? AutoShapeType.Circle : AutoShapeType.Oval;
    }
    return objectGet<AutoShapeTypeValue>(PRST_TO_AUTO_SHAPE, prst);
}
/**
 * Resolves the default display name for a public auto-shape kind.
 *
 * @internal
 * @param {AutoShapeTypeValue} type - {@link AutoShapeType} kind.
 * @returns {string} Default `cNvPr/@name`.
 */
export function defaultAutoShapeName(type: AutoShapeTypeValue): string {
    const name: string | undefined = objectGet<string>(DEFAULT_AUTO_SHAPE_NAMES, String(type));
    return name === undefined ? String(type) : name;
}
