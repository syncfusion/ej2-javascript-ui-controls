/**
 * The data-driven list of insertable preset shapes (plan task 4.9, widened to every predefined shape of PowerPoint's Insert > Shapes
 * gallery except Freeform).
 *
 * @module @syncfusion/ej2-pptxeditor/editing
 *
 * The ribbon gallery, the insert gesture, the drag preview and the command all read this list, so a new preset is one entry here
 * (plus its English name in the localization table). Closed shapes are inserted by the library's `addShape` (a shape with a text body);
 * lines and connectors by `addLine` (no text body). Generated from the library's `AutoShapeType` table and PowerPoint's gallery order.
 */

/**
 * One section of the Shapes gallery.
 *
 * @private
 */
export interface ShapeCategory {
    /** Stable id. */
    readonly id: string;
    /** Localization key of the heading. */
    readonly labelKey: string;
}

/**
 * One insertable preset.
 *
 * @private
 */
export interface ShapePreset {
    /** Stable id (the OOXML preset name; `textBox` and the line ids are the exceptions), also the ribbon item id suffix. */
    readonly id: string;
    /** Localization key of the display name. */
    readonly labelKey: string;
    /** Gallery section. */
    readonly category: string;
    /** Library `AutoShapeType` member name (`kind: 'shape'`); empty for lines and the text box. */
    readonly autoShapeType: string;
    /** OOXML preset geometry name (`rect`, `bentConnector3`, ...); empty for the text box. */
    readonly prst: string;
    /** `shape` is a closed shape with a text body, `line` a connector drawn from a start point to an end point, `textbox` the text box. */
    readonly kind: 'shape' | 'line' | 'textbox';
    /** Shape of the connector for `kind: 'line'`. */
    readonly connector: 'straight' | 'elbow' | 'curved' | undefined;
    /** An arrow head at the start of a line. */
    readonly startArrow: boolean;
    /** An arrow head at the end of a line. */
    readonly endArrow: boolean;
    /** The gallery icon is drawn wider than tall (rectangles, banners, flowchart boxes). */
    readonly wide: boolean;
    /** The gallery icon is drawn taller than wide (up and down arrows, braces, the cylinder). */
    readonly tall: boolean;
    /** Whether Shift keeps a 1:1 box (shapes) or snaps to 45 degree steps (lines). */
    readonly constrainable: boolean;
}

/**
 * The gallery sections, in PowerPoint's order.
 *
 * @private
 */
export const SHAPE_CATEGORIES: ReadonlyArray<ShapeCategory> = [
    { id: 'lines', labelKey: 'ShapeCategoryLines' },
    { id: 'rectangles', labelKey: 'ShapeCategoryRectangles' },
    { id: 'basic', labelKey: 'ShapeCategoryBasic' },
    { id: 'blockArrows', labelKey: 'ShapeCategoryBlockArrows' },
    { id: 'equation', labelKey: 'ShapeCategoryEquation' },
    { id: 'flowchart', labelKey: 'ShapeCategoryFlowchart' },
    { id: 'starsBanners', labelKey: 'ShapeCategoryStarsBanners' },
    { id: 'callouts', labelKey: 'ShapeCategoryCallouts' }
];

/**
 * Ids of the shapes in the first gallery section until others are used (a used shape moves to the front).
 *
 * @private
 */
export const DEFAULT_RECENT_PRESET_IDS: ReadonlyArray<string> = [
    'textBox',
    'rect',
    'roundRect',
    'ellipse',
    'wedgeRoundRectCallout',
    'star5',
    'triangle',
    'can',
    'cube',
    'line',
    'lineArrow',
    'lineDoubleArrow',
    'rightArrow',
    'downArrow',
    'leftArrow',
    'upArrow',
    'upDownArrow',
    'leftRightArrow'
];

/**
 * The presets: nine lines and connectors, then the closed shapes by section, in PowerPoint's gallery order.
 *
 * @private
 */
export const SHAPE_PRESETS: ReadonlyArray<ShapePreset> = [
    { id: 'line', labelKey: 'ShapeLine', category: 'lines', autoShapeType: '', prst: 'line', kind: 'line', connector: 'straight', startArrow: false, endArrow: false, wide: false, tall: false, constrainable: true },
    { id: 'lineArrow', labelKey: 'ShapeLineArrow', category: 'lines', autoShapeType: '', prst: 'line', kind: 'line', connector: 'straight', startArrow: false, endArrow: true, wide: false, tall: false, constrainable: true },
    { id: 'lineDoubleArrow', labelKey: 'ShapeLineDoubleArrow', category: 'lines', autoShapeType: '', prst: 'line', kind: 'line', connector: 'straight', startArrow: true, endArrow: true, wide: false, tall: false, constrainable: true },
    { id: 'elbow', labelKey: 'ShapeElbow', category: 'lines', autoShapeType: '', prst: 'bentConnector3', kind: 'line', connector: 'elbow', startArrow: false, endArrow: false, wide: false, tall: false, constrainable: true },
    { id: 'elbowArrow', labelKey: 'ShapeElbowArrow', category: 'lines', autoShapeType: '', prst: 'bentConnector3', kind: 'line', connector: 'elbow', startArrow: false, endArrow: true, wide: false, tall: false, constrainable: true },
    { id: 'elbowDoubleArrow', labelKey: 'ShapeElbowDoubleArrow', category: 'lines', autoShapeType: '', prst: 'bentConnector3', kind: 'line', connector: 'elbow', startArrow: true, endArrow: true, wide: false, tall: false, constrainable: true },
    { id: 'curved', labelKey: 'ShapeCurved', category: 'lines', autoShapeType: '', prst: 'curvedConnector3', kind: 'line', connector: 'curved', startArrow: false, endArrow: false, wide: false, tall: false, constrainable: true },
    { id: 'curvedArrow', labelKey: 'ShapeCurvedArrow', category: 'lines', autoShapeType: '', prst: 'curvedConnector3', kind: 'line', connector: 'curved', startArrow: false, endArrow: true, wide: false, tall: false, constrainable: true },
    { id: 'curvedDoubleArrow', labelKey: 'ShapeCurvedDoubleArrow', category: 'lines', autoShapeType: '', prst: 'curvedConnector3', kind: 'line', connector: 'curved', startArrow: true, endArrow: true, wide: false, tall: false, constrainable: true },
    { id: 'rect', labelKey: 'ShapeRect', category: 'rectangles', autoShapeType: 'Rectangle', prst: 'rect', kind: 'shape', connector: undefined, startArrow: false, endArrow: false, wide: true, tall: false, constrainable: true },
    { id: 'roundRect', labelKey: 'ShapeRoundRect', category: 'rectangles', autoShapeType: 'RoundedRectangle', prst: 'roundRect', kind: 'shape', connector: undefined, startArrow: false, endArrow: false, wide: true, tall: false, constrainable: true },
    { id: 'snip1Rect', labelKey: 'ShapeSnip1Rect', category: 'rectangles', autoShapeType: 'SnipSingleCornerRectangle', prst: 'snip1Rect', kind: 'shape', connector: undefined, startArrow: false, endArrow: false, wide: true, tall: false, constrainable: true },
    { id: 'snip2SameRect', labelKey: 'ShapeSnip2SameRect', category: 'rectangles', autoShapeType: 'SnipSameSideCornerRectangle', prst: 'snip2SameRect', kind: 'shape', connector: undefined, startArrow: false, endArrow: false, wide: true, tall: false, constrainable: true },
    { id: 'snip2DiagRect', labelKey: 'ShapeSnip2DiagRect', category: 'rectangles', autoShapeType: 'SnipDiagonalCornerRectangle', prst: 'snip2DiagRect', kind: 'shape', connector: undefined, startArrow: false, endArrow: false, wide: true, tall: false, constrainable: true },
    { id: 'snipRoundRect', labelKey: 'ShapeSnipRoundRect', category: 'rectangles', autoShapeType: 'SnipAndRoundSingleCornerRectangle', prst: 'snipRoundRect', kind: 'shape', connector: undefined, startArrow: false, endArrow: false, wide: true, tall: false, constrainable: true },
    { id: 'round1Rect', labelKey: 'ShapeRound1Rect', category: 'rectangles', autoShapeType: 'RoundSingleCornerRectangle', prst: 'round1Rect', kind: 'shape', connector: undefined, startArrow: false, endArrow: false, wide: true, tall: false, constrainable: true },
    { id: 'round2SameRect', labelKey: 'ShapeRound2SameRect', category: 'rectangles', autoShapeType: 'RoundSameSideCornerRectangle', prst: 'round2SameRect', kind: 'shape', connector: undefined, startArrow: false, endArrow: false, wide: true, tall: false, constrainable: true },
    { id: 'round2DiagRect', labelKey: 'ShapeRound2DiagRect', category: 'rectangles', autoShapeType: 'RoundDiagonalCornerRectangle', prst: 'round2DiagRect', kind: 'shape', connector: undefined, startArrow: false, endArrow: false, wide: true, tall: false, constrainable: true },
    { id: 'textBox', labelKey: 'TextBox', category: 'basic', autoShapeType: '', prst: '', kind: 'textbox', connector: undefined, startArrow: false, endArrow: false, wide: false, tall: false, constrainable: true },
    { id: 'ellipse', labelKey: 'ShapeEllipse', category: 'basic', autoShapeType: 'Oval', prst: 'ellipse', kind: 'shape', connector: undefined, startArrow: false, endArrow: false, wide: true, tall: false, constrainable: true },
    { id: 'triangle', labelKey: 'ShapeTriangle', category: 'basic', autoShapeType: 'IsoscelesTriangle', prst: 'triangle', kind: 'shape', connector: undefined, startArrow: false, endArrow: false, wide: false, tall: false, constrainable: true },
    { id: 'rtTriangle', labelKey: 'ShapeRtTriangle', category: 'basic', autoShapeType: 'RightTriangle', prst: 'rtTriangle', kind: 'shape', connector: undefined, startArrow: false, endArrow: false, wide: false, tall: false, constrainable: true },
    { id: 'parallelogram', labelKey: 'ShapeParallelogram', category: 'basic', autoShapeType: 'Parallelogram', prst: 'parallelogram', kind: 'shape', connector: undefined, startArrow: false, endArrow: false, wide: true, tall: false, constrainable: true },
    { id: 'trapezoid', labelKey: 'ShapeTrapezoid', category: 'basic', autoShapeType: 'Trapezoid', prst: 'trapezoid', kind: 'shape', connector: undefined, startArrow: false, endArrow: false, wide: true, tall: false, constrainable: true },
    { id: 'diamond', labelKey: 'ShapeDiamond', category: 'basic', autoShapeType: 'Diamond', prst: 'diamond', kind: 'shape', connector: undefined, startArrow: false, endArrow: false, wide: false, tall: false, constrainable: true },
    { id: 'pentagon', labelKey: 'ShapePentagon', category: 'basic', autoShapeType: 'RegularPentagon', prst: 'pentagon', kind: 'shape', connector: undefined, startArrow: false, endArrow: false, wide: false, tall: false, constrainable: true },
    { id: 'hexagon', labelKey: 'ShapeHexagon', category: 'basic', autoShapeType: 'Hexagon', prst: 'hexagon', kind: 'shape', connector: undefined, startArrow: false, endArrow: false, wide: false, tall: false, constrainable: true },
    { id: 'heptagon', labelKey: 'ShapeHeptagon', category: 'basic', autoShapeType: 'Heptagon', prst: 'heptagon', kind: 'shape', connector: undefined, startArrow: false, endArrow: false, wide: false, tall: false, constrainable: true },
    { id: 'octagon', labelKey: 'ShapeOctagon', category: 'basic', autoShapeType: 'Octagon', prst: 'octagon', kind: 'shape', connector: undefined, startArrow: false, endArrow: false, wide: false, tall: false, constrainable: true },
    { id: 'decagon', labelKey: 'ShapeDecagon', category: 'basic', autoShapeType: 'Decagon', prst: 'decagon', kind: 'shape', connector: undefined, startArrow: false, endArrow: false, wide: false, tall: false, constrainable: true },
    { id: 'dodecagon', labelKey: 'ShapeDodecagon', category: 'basic', autoShapeType: 'Dodecagon', prst: 'dodecagon', kind: 'shape', connector: undefined, startArrow: false, endArrow: false, wide: false, tall: false, constrainable: true },
    { id: 'pie', labelKey: 'ShapePie', category: 'basic', autoShapeType: 'Pie', prst: 'pie', kind: 'shape', connector: undefined, startArrow: false, endArrow: false, wide: false, tall: false, constrainable: true },
    { id: 'chord', labelKey: 'ShapeChord', category: 'basic', autoShapeType: 'Chord', prst: 'chord', kind: 'shape', connector: undefined, startArrow: false, endArrow: false, wide: false, tall: false, constrainable: true },
    { id: 'teardrop', labelKey: 'ShapeTeardrop', category: 'basic', autoShapeType: 'Teardrop', prst: 'teardrop', kind: 'shape', connector: undefined, startArrow: false, endArrow: false, wide: false, tall: false, constrainable: true },
    { id: 'frame', labelKey: 'ShapeFrame', category: 'basic', autoShapeType: 'Frame', prst: 'frame', kind: 'shape', connector: undefined, startArrow: false, endArrow: false, wide: true, tall: false, constrainable: true },
    { id: 'halfFrame', labelKey: 'ShapeHalfFrame', category: 'basic', autoShapeType: 'HalfFrame', prst: 'halfFrame', kind: 'shape', connector: undefined, startArrow: false, endArrow: false, wide: true, tall: false, constrainable: true },
    { id: 'corner', labelKey: 'ShapeCorner', category: 'basic', autoShapeType: 'Corner', prst: 'corner', kind: 'shape', connector: undefined, startArrow: false, endArrow: false, wide: false, tall: false, constrainable: true },
    { id: 'diagStripe', labelKey: 'ShapeDiagStripe', category: 'basic', autoShapeType: 'DiagonalStripe', prst: 'diagStripe', kind: 'shape', connector: undefined, startArrow: false, endArrow: false, wide: false, tall: false, constrainable: true },
    { id: 'plus', labelKey: 'ShapePlus', category: 'basic', autoShapeType: 'Cross', prst: 'plus', kind: 'shape', connector: undefined, startArrow: false, endArrow: false, wide: false, tall: false, constrainable: true },
    { id: 'plaque', labelKey: 'ShapePlaque', category: 'basic', autoShapeType: 'Plaque', prst: 'plaque', kind: 'shape', connector: undefined, startArrow: false, endArrow: false, wide: true, tall: false, constrainable: true },
    { id: 'can', labelKey: 'ShapeCan', category: 'basic', autoShapeType: 'Can', prst: 'can', kind: 'shape', connector: undefined, startArrow: false, endArrow: false, wide: false, tall: true, constrainable: true },
    { id: 'cube', labelKey: 'ShapeCube', category: 'basic', autoShapeType: 'Cube', prst: 'cube', kind: 'shape', connector: undefined, startArrow: false, endArrow: false, wide: false, tall: false, constrainable: true },
    { id: 'bevel', labelKey: 'ShapeBevel', category: 'basic', autoShapeType: 'Bevel', prst: 'bevel', kind: 'shape', connector: undefined, startArrow: false, endArrow: false, wide: false, tall: false, constrainable: true },
    { id: 'donut', labelKey: 'ShapeDonut', category: 'basic', autoShapeType: 'Donut', prst: 'donut', kind: 'shape', connector: undefined, startArrow: false, endArrow: false, wide: false, tall: false, constrainable: true },
    { id: 'noSmoking', labelKey: 'ShapeNoSmoking', category: 'basic', autoShapeType: 'NoSymbol', prst: 'noSmoking', kind: 'shape', connector: undefined, startArrow: false, endArrow: false, wide: false, tall: false, constrainable: true },
    { id: 'blockArc', labelKey: 'ShapeBlockArc', category: 'basic', autoShapeType: 'BlockArc', prst: 'blockArc', kind: 'shape', connector: undefined, startArrow: false, endArrow: false, wide: false, tall: false, constrainable: true },
    { id: 'foldedCorner', labelKey: 'ShapeFoldedCorner', category: 'basic', autoShapeType: 'FoldedCorner', prst: 'foldedCorner', kind: 'shape', connector: undefined, startArrow: false, endArrow: false, wide: true, tall: false, constrainable: true },
    { id: 'smileyFace', labelKey: 'ShapeSmileyFace', category: 'basic', autoShapeType: 'SmileyFace', prst: 'smileyFace', kind: 'shape', connector: undefined, startArrow: false, endArrow: false, wide: false, tall: false, constrainable: true },
    { id: 'heart', labelKey: 'ShapeHeart', category: 'basic', autoShapeType: 'Heart', prst: 'heart', kind: 'shape', connector: undefined, startArrow: false, endArrow: false, wide: false, tall: false, constrainable: true },
    { id: 'lightningBolt', labelKey: 'ShapeLightningBolt', category: 'basic', autoShapeType: 'LightningBolt', prst: 'lightningBolt', kind: 'shape', connector: undefined, startArrow: false, endArrow: false, wide: false, tall: false, constrainable: true },
    { id: 'sun', labelKey: 'ShapeSun', category: 'basic', autoShapeType: 'Sun', prst: 'sun', kind: 'shape', connector: undefined, startArrow: false, endArrow: false, wide: false, tall: false, constrainable: true },
    { id: 'moon', labelKey: 'ShapeMoon', category: 'basic', autoShapeType: 'Moon', prst: 'moon', kind: 'shape', connector: undefined, startArrow: false, endArrow: false, wide: false, tall: false, constrainable: true },
    { id: 'cloud', labelKey: 'ShapeCloud', category: 'basic', autoShapeType: 'Cloud', prst: 'cloud', kind: 'shape', connector: undefined, startArrow: false, endArrow: false, wide: true, tall: false, constrainable: true },
    { id: 'arc', labelKey: 'ShapeArc', category: 'basic', autoShapeType: 'Arc', prst: 'arc', kind: 'shape', connector: undefined, startArrow: false, endArrow: false, wide: false, tall: false, constrainable: true },
    { id: 'bracketPair', labelKey: 'ShapeBracketPair', category: 'basic', autoShapeType: 'DoubleBracket', prst: 'bracketPair', kind: 'shape', connector: undefined, startArrow: false, endArrow: false, wide: true, tall: false, constrainable: true },
    { id: 'bracePair', labelKey: 'ShapeBracePair', category: 'basic', autoShapeType: 'DoubleBrace', prst: 'bracePair', kind: 'shape', connector: undefined, startArrow: false, endArrow: false, wide: true, tall: false, constrainable: true },
    { id: 'leftBracket', labelKey: 'ShapeLeftBracket', category: 'basic', autoShapeType: 'LeftBracket', prst: 'leftBracket', kind: 'shape', connector: undefined, startArrow: false, endArrow: false, wide: false, tall: true, constrainable: true },
    { id: 'rightBracket', labelKey: 'ShapeRightBracket', category: 'basic', autoShapeType: 'RightBracket', prst: 'rightBracket', kind: 'shape', connector: undefined, startArrow: false, endArrow: false, wide: false, tall: true, constrainable: true },
    { id: 'leftBrace', labelKey: 'ShapeLeftBrace', category: 'basic', autoShapeType: 'LeftBrace', prst: 'leftBrace', kind: 'shape', connector: undefined, startArrow: false, endArrow: false, wide: false, tall: true, constrainable: true },
    { id: 'rightBrace', labelKey: 'ShapeRightBrace', category: 'basic', autoShapeType: 'RightBrace', prst: 'rightBrace', kind: 'shape', connector: undefined, startArrow: false, endArrow: false, wide: false, tall: true, constrainable: true },
    { id: 'rightArrow', labelKey: 'ShapeRightArrow', category: 'blockArrows', autoShapeType: 'RightArrow', prst: 'rightArrow', kind: 'shape', connector: undefined, startArrow: false, endArrow: false, wide: true, tall: false, constrainable: true },
    { id: 'leftArrow', labelKey: 'ShapeLeftArrow', category: 'blockArrows', autoShapeType: 'LeftArrow', prst: 'leftArrow', kind: 'shape', connector: undefined, startArrow: false, endArrow: false, wide: true, tall: false, constrainable: true },
    { id: 'upArrow', labelKey: 'ShapeUpArrow', category: 'blockArrows', autoShapeType: 'UpArrow', prst: 'upArrow', kind: 'shape', connector: undefined, startArrow: false, endArrow: false, wide: false, tall: true, constrainable: true },
    { id: 'downArrow', labelKey: 'ShapeDownArrow', category: 'blockArrows', autoShapeType: 'DownArrow', prst: 'downArrow', kind: 'shape', connector: undefined, startArrow: false, endArrow: false, wide: false, tall: true, constrainable: true },
    { id: 'leftRightArrow', labelKey: 'ShapeLeftRightArrow', category: 'blockArrows', autoShapeType: 'LeftRightArrow', prst: 'leftRightArrow', kind: 'shape', connector: undefined, startArrow: false, endArrow: false, wide: true, tall: false, constrainable: true },
    { id: 'upDownArrow', labelKey: 'ShapeUpDownArrow', category: 'blockArrows', autoShapeType: 'UpDownArrow', prst: 'upDownArrow', kind: 'shape', connector: undefined, startArrow: false, endArrow: false, wide: false, tall: true, constrainable: true },
    { id: 'quadArrow', labelKey: 'ShapeQuadArrow', category: 'blockArrows', autoShapeType: 'QuadArrow', prst: 'quadArrow', kind: 'shape', connector: undefined, startArrow: false, endArrow: false, wide: false, tall: false, constrainable: true },
    { id: 'leftRightUpArrow', labelKey: 'ShapeLeftRightUpArrow', category: 'blockArrows', autoShapeType: 'LeftRightUpArrow', prst: 'leftRightUpArrow', kind: 'shape', connector: undefined, startArrow: false, endArrow: false, wide: false, tall: false, constrainable: true },
    { id: 'bentArrow', labelKey: 'ShapeBentArrow', category: 'blockArrows', autoShapeType: 'BentArrow', prst: 'bentArrow', kind: 'shape', connector: undefined, startArrow: false, endArrow: false, wide: false, tall: false, constrainable: true },
    { id: 'uturnArrow', labelKey: 'ShapeUturnArrow', category: 'blockArrows', autoShapeType: 'UTurnArrow', prst: 'uturnArrow', kind: 'shape', connector: undefined, startArrow: false, endArrow: false, wide: false, tall: false, constrainable: true },
    { id: 'leftUpArrow', labelKey: 'ShapeLeftUpArrow', category: 'blockArrows', autoShapeType: 'LeftUpArrow', prst: 'leftUpArrow', kind: 'shape', connector: undefined, startArrow: false, endArrow: false, wide: false, tall: false, constrainable: true },
    { id: 'bentUpArrow', labelKey: 'ShapeBentUpArrow', category: 'blockArrows', autoShapeType: 'BentUpArrow', prst: 'bentUpArrow', kind: 'shape', connector: undefined, startArrow: false, endArrow: false, wide: false, tall: true, constrainable: true },
    { id: 'curvedRightArrow', labelKey: 'ShapeCurvedRightArrow', category: 'blockArrows', autoShapeType: 'CurvedRightArrow', prst: 'curvedRightArrow', kind: 'shape', connector: undefined, startArrow: false, endArrow: false, wide: false, tall: true, constrainable: true },
    { id: 'curvedLeftArrow', labelKey: 'ShapeCurvedLeftArrow', category: 'blockArrows', autoShapeType: 'CurvedLeftArrow', prst: 'curvedLeftArrow', kind: 'shape', connector: undefined, startArrow: false, endArrow: false, wide: false, tall: true, constrainable: true },
    { id: 'curvedUpArrow', labelKey: 'ShapeCurvedUpArrow', category: 'blockArrows', autoShapeType: 'CurvedUpArrow', prst: 'curvedUpArrow', kind: 'shape', connector: undefined, startArrow: false, endArrow: false, wide: false, tall: false, constrainable: true },
    { id: 'curvedDownArrow', labelKey: 'ShapeCurvedDownArrow', category: 'blockArrows', autoShapeType: 'CurvedDownArrow', prst: 'curvedDownArrow', kind: 'shape', connector: undefined, startArrow: false, endArrow: false, wide: false, tall: false, constrainable: true },
    { id: 'stripedRightArrow', labelKey: 'ShapeStripedRightArrow', category: 'blockArrows', autoShapeType: 'StripedRightArrow', prst: 'stripedRightArrow', kind: 'shape', connector: undefined, startArrow: false, endArrow: false, wide: true, tall: false, constrainable: true },
    { id: 'notchedRightArrow', labelKey: 'ShapeNotchedRightArrow', category: 'blockArrows', autoShapeType: 'NotchedRightArrow', prst: 'notchedRightArrow', kind: 'shape', connector: undefined, startArrow: false, endArrow: false, wide: true, tall: false, constrainable: true },
    { id: 'homePlate', labelKey: 'ShapeHomePlate', category: 'blockArrows', autoShapeType: 'Pentagon', prst: 'homePlate', kind: 'shape', connector: undefined, startArrow: false, endArrow: false, wide: true, tall: false, constrainable: true },
    { id: 'chevron', labelKey: 'ShapeChevron', category: 'blockArrows', autoShapeType: 'Chevron', prst: 'chevron', kind: 'shape', connector: undefined, startArrow: false, endArrow: false, wide: false, tall: false, constrainable: true },
    { id: 'rightArrowCallout', labelKey: 'ShapeRightArrowCallout', category: 'blockArrows', autoShapeType: 'RightArrowCallout', prst: 'rightArrowCallout', kind: 'shape', connector: undefined, startArrow: false, endArrow: false, wide: true, tall: false, constrainable: true },
    { id: 'downArrowCallout', labelKey: 'ShapeDownArrowCallout', category: 'blockArrows', autoShapeType: 'DownArrowCallout', prst: 'downArrowCallout', kind: 'shape', connector: undefined, startArrow: false, endArrow: false, wide: false, tall: true, constrainable: true },
    { id: 'leftArrowCallout', labelKey: 'ShapeLeftArrowCallout', category: 'blockArrows', autoShapeType: 'LeftArrowCallout', prst: 'leftArrowCallout', kind: 'shape', connector: undefined, startArrow: false, endArrow: false, wide: true, tall: false, constrainable: true },
    { id: 'upArrowCallout', labelKey: 'ShapeUpArrowCallout', category: 'blockArrows', autoShapeType: 'UpArrowCallout', prst: 'upArrowCallout', kind: 'shape', connector: undefined, startArrow: false, endArrow: false, wide: false, tall: true, constrainable: true },
    { id: 'leftRightArrowCallout', labelKey: 'ShapeLeftRightArrowCallout', category: 'blockArrows', autoShapeType: 'LeftRightArrowCallout', prst: 'leftRightArrowCallout', kind: 'shape', connector: undefined, startArrow: false, endArrow: false, wide: true, tall: false, constrainable: true },
    { id: 'quadArrowCallout', labelKey: 'ShapeQuadArrowCallout', category: 'blockArrows', autoShapeType: 'QuadArrowCallout', prst: 'quadArrowCallout', kind: 'shape', connector: undefined, startArrow: false, endArrow: false, wide: false, tall: false, constrainable: true },
    { id: 'circularArrow', labelKey: 'ShapeCircularArrow', category: 'blockArrows', autoShapeType: 'CircularArrow', prst: 'circularArrow', kind: 'shape', connector: undefined, startArrow: false, endArrow: false, wide: false, tall: false, constrainable: true },
    { id: 'mathPlus', labelKey: 'ShapeMathPlus', category: 'equation', autoShapeType: 'MathPlus', prst: 'mathPlus', kind: 'shape', connector: undefined, startArrow: false, endArrow: false, wide: false, tall: false, constrainable: true },
    { id: 'mathMinus', labelKey: 'ShapeMathMinus', category: 'equation', autoShapeType: 'MathMinus', prst: 'mathMinus', kind: 'shape', connector: undefined, startArrow: false, endArrow: false, wide: true, tall: false, constrainable: true },
    { id: 'mathMultiply', labelKey: 'ShapeMathMultiply', category: 'equation', autoShapeType: 'MathMultiply', prst: 'mathMultiply', kind: 'shape', connector: undefined, startArrow: false, endArrow: false, wide: false, tall: false, constrainable: true },
    { id: 'mathDivide', labelKey: 'ShapeMathDivide', category: 'equation', autoShapeType: 'MathDivision', prst: 'mathDivide', kind: 'shape', connector: undefined, startArrow: false, endArrow: false, wide: false, tall: false, constrainable: true },
    { id: 'mathEqual', labelKey: 'ShapeMathEqual', category: 'equation', autoShapeType: 'MathEqual', prst: 'mathEqual', kind: 'shape', connector: undefined, startArrow: false, endArrow: false, wide: true, tall: false, constrainable: true },
    { id: 'mathNotEqual', labelKey: 'ShapeMathNotEqual', category: 'equation', autoShapeType: 'MathNotEqual', prst: 'mathNotEqual', kind: 'shape', connector: undefined, startArrow: false, endArrow: false, wide: false, tall: false, constrainable: true },
    { id: 'flowChartProcess', labelKey: 'ShapeFlowChartProcess', category: 'flowchart', autoShapeType: 'FlowChartProcess', prst: 'flowChartProcess', kind: 'shape', connector: undefined, startArrow: false, endArrow: false, wide: true, tall: false, constrainable: true },
    { id: 'flowChartAlternateProcess', labelKey: 'ShapeFlowChartAlternateProcess', category: 'flowchart', autoShapeType: 'FlowChartAlternateProcess', prst: 'flowChartAlternateProcess', kind: 'shape', connector: undefined, startArrow: false, endArrow: false, wide: true, tall: false, constrainable: true },
    { id: 'flowChartDecision', labelKey: 'ShapeFlowChartDecision', category: 'flowchart', autoShapeType: 'FlowChartDecision', prst: 'flowChartDecision', kind: 'shape', connector: undefined, startArrow: false, endArrow: false, wide: false, tall: false, constrainable: true },
    { id: 'flowChartInputOutput', labelKey: 'ShapeFlowChartInputOutput', category: 'flowchart', autoShapeType: 'FlowChartData', prst: 'flowChartInputOutput', kind: 'shape', connector: undefined, startArrow: false, endArrow: false, wide: true, tall: false, constrainable: true },
    { id: 'flowChartPredefinedProcess', labelKey: 'ShapeFlowChartPredefinedProcess', category: 'flowchart', autoShapeType: 'FlowChartPredefinedProcess', prst: 'flowChartPredefinedProcess', kind: 'shape', connector: undefined, startArrow: false, endArrow: false, wide: true, tall: false, constrainable: true },
    { id: 'flowChartInternalStorage', labelKey: 'ShapeFlowChartInternalStorage', category: 'flowchart', autoShapeType: 'FlowChartInternalStorage', prst: 'flowChartInternalStorage', kind: 'shape', connector: undefined, startArrow: false, endArrow: false, wide: true, tall: false, constrainable: true },
    { id: 'flowChartDocument', labelKey: 'ShapeFlowChartDocument', category: 'flowchart', autoShapeType: 'FlowChartDocument', prst: 'flowChartDocument', kind: 'shape', connector: undefined, startArrow: false, endArrow: false, wide: true, tall: false, constrainable: true },
    { id: 'flowChartMultidocument', labelKey: 'ShapeFlowChartMultidocument', category: 'flowchart', autoShapeType: 'FlowChartMultiDocument', prst: 'flowChartMultidocument', kind: 'shape', connector: undefined, startArrow: false, endArrow: false, wide: true, tall: false, constrainable: true },
    { id: 'flowChartTerminator', labelKey: 'ShapeFlowChartTerminator', category: 'flowchart', autoShapeType: 'FlowChartTerminator', prst: 'flowChartTerminator', kind: 'shape', connector: undefined, startArrow: false, endArrow: false, wide: true, tall: false, constrainable: true },
    { id: 'flowChartPreparation', labelKey: 'ShapeFlowChartPreparation', category: 'flowchart', autoShapeType: 'FlowChartPreparation', prst: 'flowChartPreparation', kind: 'shape', connector: undefined, startArrow: false, endArrow: false, wide: false, tall: false, constrainable: true },
    { id: 'flowChartManualInput', labelKey: 'ShapeFlowChartManualInput', category: 'flowchart', autoShapeType: 'FlowChartManualInput', prst: 'flowChartManualInput', kind: 'shape', connector: undefined, startArrow: false, endArrow: false, wide: true, tall: false, constrainable: true },
    { id: 'flowChartManualOperation', labelKey: 'ShapeFlowChartManualOperation', category: 'flowchart', autoShapeType: 'FlowChartManualOperation', prst: 'flowChartManualOperation', kind: 'shape', connector: undefined, startArrow: false, endArrow: false, wide: true, tall: false, constrainable: true },
    { id: 'flowChartConnector', labelKey: 'ShapeFlowChartConnector', category: 'flowchart', autoShapeType: 'FlowChartConnector', prst: 'flowChartConnector', kind: 'shape', connector: undefined, startArrow: false, endArrow: false, wide: false, tall: false, constrainable: true },
    { id: 'flowChartOffpageConnector', labelKey: 'ShapeFlowChartOffpageConnector', category: 'flowchart', autoShapeType: 'FlowChartOffPageConnector', prst: 'flowChartOffpageConnector', kind: 'shape', connector: undefined, startArrow: false, endArrow: false, wide: false, tall: true, constrainable: true },
    { id: 'flowChartPunchedCard', labelKey: 'ShapeFlowChartPunchedCard', category: 'flowchart', autoShapeType: 'FlowChartCard', prst: 'flowChartPunchedCard', kind: 'shape', connector: undefined, startArrow: false, endArrow: false, wide: true, tall: false, constrainable: true },
    { id: 'flowChartPunchedTape', labelKey: 'ShapeFlowChartPunchedTape', category: 'flowchart', autoShapeType: 'FlowChartPunchedTape', prst: 'flowChartPunchedTape', kind: 'shape', connector: undefined, startArrow: false, endArrow: false, wide: true, tall: false, constrainable: true },
    { id: 'flowChartSummingJunction', labelKey: 'ShapeFlowChartSummingJunction', category: 'flowchart', autoShapeType: 'FlowChartSummingJunction', prst: 'flowChartSummingJunction', kind: 'shape', connector: undefined, startArrow: false, endArrow: false, wide: false, tall: false, constrainable: true },
    { id: 'flowChartOr', labelKey: 'ShapeFlowChartOr', category: 'flowchart', autoShapeType: 'FlowChartOr', prst: 'flowChartOr', kind: 'shape', connector: undefined, startArrow: false, endArrow: false, wide: false, tall: false, constrainable: true },
    { id: 'flowChartCollate', labelKey: 'ShapeFlowChartCollate', category: 'flowchart', autoShapeType: 'FlowChartCollate', prst: 'flowChartCollate', kind: 'shape', connector: undefined, startArrow: false, endArrow: false, wide: false, tall: false, constrainable: true },
    { id: 'flowChartSort', labelKey: 'ShapeFlowChartSort', category: 'flowchart', autoShapeType: 'FlowChartSort', prst: 'flowChartSort', kind: 'shape', connector: undefined, startArrow: false, endArrow: false, wide: false, tall: false, constrainable: true },
    { id: 'flowChartExtract', labelKey: 'ShapeFlowChartExtract', category: 'flowchart', autoShapeType: 'FlowChartExtract', prst: 'flowChartExtract', kind: 'shape', connector: undefined, startArrow: false, endArrow: false, wide: false, tall: false, constrainable: true },
    { id: 'flowChartMerge', labelKey: 'ShapeFlowChartMerge', category: 'flowchart', autoShapeType: 'FlowChartMerge', prst: 'flowChartMerge', kind: 'shape', connector: undefined, startArrow: false, endArrow: false, wide: false, tall: false, constrainable: true },
    { id: 'flowChartOnlineStorage', labelKey: 'ShapeFlowChartOnlineStorage', category: 'flowchart', autoShapeType: 'FlowChartStoredData', prst: 'flowChartOnlineStorage', kind: 'shape', connector: undefined, startArrow: false, endArrow: false, wide: true, tall: false, constrainable: true },
    { id: 'flowChartDelay', labelKey: 'ShapeFlowChartDelay', category: 'flowchart', autoShapeType: 'FlowChartDelay', prst: 'flowChartDelay', kind: 'shape', connector: undefined, startArrow: false, endArrow: false, wide: true, tall: false, constrainable: true },
    { id: 'flowChartMagneticTape', labelKey: 'ShapeFlowChartMagneticTape', category: 'flowchart', autoShapeType: 'FlowChartSequentialAccessStorage', prst: 'flowChartMagneticTape', kind: 'shape', connector: undefined, startArrow: false, endArrow: false, wide: false, tall: false, constrainable: true },
    { id: 'flowChartMagneticDisk', labelKey: 'ShapeFlowChartMagneticDisk', category: 'flowchart', autoShapeType: 'FlowChartMagneticDisk', prst: 'flowChartMagneticDisk', kind: 'shape', connector: undefined, startArrow: false, endArrow: false, wide: false, tall: true, constrainable: true },
    { id: 'flowChartMagneticDrum', labelKey: 'ShapeFlowChartMagneticDrum', category: 'flowchart', autoShapeType: 'FlowChartDirectAccessStorage', prst: 'flowChartMagneticDrum', kind: 'shape', connector: undefined, startArrow: false, endArrow: false, wide: false, tall: true, constrainable: true },
    { id: 'flowChartDisplay', labelKey: 'ShapeFlowChartDisplay', category: 'flowchart', autoShapeType: 'FlowChartDisplay', prst: 'flowChartDisplay', kind: 'shape', connector: undefined, startArrow: false, endArrow: false, wide: true, tall: false, constrainable: true },
    { id: 'irregularSeal1', labelKey: 'ShapeIrregularSeal1', category: 'starsBanners', autoShapeType: 'Explosion1', prst: 'irregularSeal1', kind: 'shape', connector: undefined, startArrow: false, endArrow: false, wide: false, tall: false, constrainable: true },
    { id: 'irregularSeal2', labelKey: 'ShapeIrregularSeal2', category: 'starsBanners', autoShapeType: 'Explosion2', prst: 'irregularSeal2', kind: 'shape', connector: undefined, startArrow: false, endArrow: false, wide: false, tall: false, constrainable: true },
    { id: 'star4', labelKey: 'ShapeStar4', category: 'starsBanners', autoShapeType: 'Star4Point', prst: 'star4', kind: 'shape', connector: undefined, startArrow: false, endArrow: false, wide: false, tall: false, constrainable: true },
    { id: 'star5', labelKey: 'ShapeStar5', category: 'starsBanners', autoShapeType: 'Star5Point', prst: 'star5', kind: 'shape', connector: undefined, startArrow: false, endArrow: false, wide: false, tall: false, constrainable: true },
    { id: 'star6', labelKey: 'ShapeStar6', category: 'starsBanners', autoShapeType: 'Star6Point', prst: 'star6', kind: 'shape', connector: undefined, startArrow: false, endArrow: false, wide: false, tall: false, constrainable: true },
    { id: 'star7', labelKey: 'ShapeStar7', category: 'starsBanners', autoShapeType: 'Star7Point', prst: 'star7', kind: 'shape', connector: undefined, startArrow: false, endArrow: false, wide: false, tall: false, constrainable: true },
    { id: 'star8', labelKey: 'ShapeStar8', category: 'starsBanners', autoShapeType: 'Star8Point', prst: 'star8', kind: 'shape', connector: undefined, startArrow: false, endArrow: false, wide: false, tall: false, constrainable: true },
    { id: 'star10', labelKey: 'ShapeStar10', category: 'starsBanners', autoShapeType: 'Star10Point', prst: 'star10', kind: 'shape', connector: undefined, startArrow: false, endArrow: false, wide: false, tall: false, constrainable: true },
    { id: 'star12', labelKey: 'ShapeStar12', category: 'starsBanners', autoShapeType: 'Star12Point', prst: 'star12', kind: 'shape', connector: undefined, startArrow: false, endArrow: false, wide: false, tall: false, constrainable: true },
    { id: 'star16', labelKey: 'ShapeStar16', category: 'starsBanners', autoShapeType: 'Star16Point', prst: 'star16', kind: 'shape', connector: undefined, startArrow: false, endArrow: false, wide: false, tall: false, constrainable: true },
    { id: 'star24', labelKey: 'ShapeStar24', category: 'starsBanners', autoShapeType: 'Star24Point', prst: 'star24', kind: 'shape', connector: undefined, startArrow: false, endArrow: false, wide: false, tall: false, constrainable: true },
    { id: 'star32', labelKey: 'ShapeStar32', category: 'starsBanners', autoShapeType: 'Star32Point', prst: 'star32', kind: 'shape', connector: undefined, startArrow: false, endArrow: false, wide: false, tall: false, constrainable: true },
    { id: 'ribbon2', labelKey: 'ShapeRibbon2', category: 'starsBanners', autoShapeType: 'DownRibbon', prst: 'ribbon2', kind: 'shape', connector: undefined, startArrow: false, endArrow: false, wide: true, tall: false, constrainable: true },
    { id: 'ribbon', labelKey: 'ShapeRibbon', category: 'starsBanners', autoShapeType: 'UpRibbon', prst: 'ribbon', kind: 'shape', connector: undefined, startArrow: false, endArrow: false, wide: true, tall: false, constrainable: true },
    { id: 'ellipseRibbon2', labelKey: 'ShapeEllipseRibbon2', category: 'starsBanners', autoShapeType: 'CurvedDownRibbon', prst: 'ellipseRibbon2', kind: 'shape', connector: undefined, startArrow: false, endArrow: false, wide: true, tall: false, constrainable: true },
    { id: 'ellipseRibbon', labelKey: 'ShapeEllipseRibbon', category: 'starsBanners', autoShapeType: 'CurvedUpRibbon', prst: 'ellipseRibbon', kind: 'shape', connector: undefined, startArrow: false, endArrow: false, wide: true, tall: false, constrainable: true },
    { id: 'verticalScroll', labelKey: 'ShapeVerticalScroll', category: 'starsBanners', autoShapeType: 'VerticalScroll', prst: 'verticalScroll', kind: 'shape', connector: undefined, startArrow: false, endArrow: false, wide: true, tall: false, constrainable: true },
    { id: 'horizontalScroll', labelKey: 'ShapeHorizontalScroll', category: 'starsBanners', autoShapeType: 'HorizontalScroll', prst: 'horizontalScroll', kind: 'shape', connector: undefined, startArrow: false, endArrow: false, wide: true, tall: false, constrainable: true },
    { id: 'wave', labelKey: 'ShapeWave', category: 'starsBanners', autoShapeType: 'Wave', prst: 'wave', kind: 'shape', connector: undefined, startArrow: false, endArrow: false, wide: true, tall: false, constrainable: true },
    { id: 'doubleWave', labelKey: 'ShapeDoubleWave', category: 'starsBanners', autoShapeType: 'DoubleWave', prst: 'doubleWave', kind: 'shape', connector: undefined, startArrow: false, endArrow: false, wide: true, tall: false, constrainable: true },
    { id: 'wedgeRectCallout', labelKey: 'ShapeWedgeRectCallout', category: 'callouts', autoShapeType: 'RectangularCallout', prst: 'wedgeRectCallout', kind: 'shape', connector: undefined, startArrow: false, endArrow: false, wide: true, tall: false, constrainable: true },
    { id: 'wedgeRoundRectCallout', labelKey: 'ShapeWedgeRoundRectCallout', category: 'callouts', autoShapeType: 'RoundedRectangularCallout', prst: 'wedgeRoundRectCallout', kind: 'shape', connector: undefined, startArrow: false, endArrow: false, wide: true, tall: false, constrainable: true },
    { id: 'wedgeEllipseCallout', labelKey: 'ShapeWedgeEllipseCallout', category: 'callouts', autoShapeType: 'OvalCallout', prst: 'wedgeEllipseCallout', kind: 'shape', connector: undefined, startArrow: false, endArrow: false, wide: false, tall: false, constrainable: true },
    { id: 'cloudCallout', labelKey: 'ShapeCloudCallout', category: 'callouts', autoShapeType: 'CloudCallout', prst: 'cloudCallout', kind: 'shape', connector: undefined, startArrow: false, endArrow: false, wide: false, tall: false, constrainable: true },
    { id: 'borderCallout1', labelKey: 'ShapeBorderCallout1', category: 'callouts', autoShapeType: 'LineCallout1', prst: 'borderCallout1', kind: 'shape', connector: undefined, startArrow: false, endArrow: false, wide: true, tall: false, constrainable: true },
    { id: 'borderCallout2', labelKey: 'ShapeBorderCallout2', category: 'callouts', autoShapeType: 'LineCallout2', prst: 'borderCallout2', kind: 'shape', connector: undefined, startArrow: false, endArrow: false, wide: true, tall: false, constrainable: true },
    { id: 'borderCallout3', labelKey: 'ShapeBorderCallout3', category: 'callouts', autoShapeType: 'LineCallout3', prst: 'borderCallout3', kind: 'shape', connector: undefined, startArrow: false, endArrow: false, wide: true, tall: false, constrainable: true },
    { id: 'accentCallout1', labelKey: 'ShapeAccentCallout1', category: 'callouts', autoShapeType: 'LineCallout1AccentBar', prst: 'accentCallout1', kind: 'shape', connector: undefined, startArrow: false, endArrow: false, wide: true, tall: false, constrainable: true },
    { id: 'accentCallout2', labelKey: 'ShapeAccentCallout2', category: 'callouts', autoShapeType: 'LineCallout2AccentBar', prst: 'accentCallout2', kind: 'shape', connector: undefined, startArrow: false, endArrow: false, wide: true, tall: false, constrainable: true },
    { id: 'accentCallout3', labelKey: 'ShapeAccentCallout3', category: 'callouts', autoShapeType: 'LineCallout3AccentBar', prst: 'accentCallout3', kind: 'shape', connector: undefined, startArrow: false, endArrow: false, wide: true, tall: false, constrainable: true },
    { id: 'callout1', labelKey: 'ShapeCallout1', category: 'callouts', autoShapeType: 'LineCallout1NoBorder', prst: 'callout1', kind: 'shape', connector: undefined, startArrow: false, endArrow: false, wide: true, tall: false, constrainable: true },
    { id: 'callout2', labelKey: 'ShapeCallout2', category: 'callouts', autoShapeType: 'LineCallout2NoBorder', prst: 'callout2', kind: 'shape', connector: undefined, startArrow: false, endArrow: false, wide: true, tall: false, constrainable: true },
    { id: 'callout3', labelKey: 'ShapeCallout3', category: 'callouts', autoShapeType: 'LineCallout3NoBorder', prst: 'callout3', kind: 'shape', connector: undefined, startArrow: false, endArrow: false, wide: true, tall: false, constrainable: true },
    { id: 'accentBorderCallout1', labelKey: 'ShapeAccentBorderCallout1', category: 'callouts', autoShapeType: 'LineCallout1BorderAndAccentBar', prst: 'accentBorderCallout1', kind: 'shape', connector: undefined, startArrow: false, endArrow: false, wide: true, tall: false, constrainable: true },
    { id: 'accentBorderCallout2', labelKey: 'ShapeAccentBorderCallout2', category: 'callouts', autoShapeType: 'LineCallout2BorderAndAccentBar', prst: 'accentBorderCallout2', kind: 'shape', connector: undefined, startArrow: false, endArrow: false, wide: true, tall: false, constrainable: true },
    { id: 'accentBorderCallout3', labelKey: 'ShapeAccentBorderCallout3', category: 'callouts', autoShapeType: 'LineCallout3BorderAndAccentBar', prst: 'accentBorderCallout3', kind: 'shape', connector: undefined, startArrow: false, endArrow: false, wide: true, tall: false, constrainable: true }
];

/**
 * The ids the first ten presets had before the list covered every shape; `insertShape` keeps accepting them.
 *
 * @private
 */
const LEGACY_PRESET_IDS: { readonly [id: string]: string } = {
    rectangle: 'rect',
    'rounded-rectangle': 'roundRect',
    oval: 'ellipse',
    'right-triangle': 'rtTriangle',
    'right-arrow': 'rightArrow',
    'arrow-line': 'lineArrow'
};

/**
 * Whether PowerPoint inserts the shape without a fill: brackets and braces are lines in the shape of a bracket, so only their outline shows.
 *
 * @param {string} prst - OOXML preset name
 * @returns {boolean} True for the bracket and brace shapes
 * @private
 */
export function insertedWithoutFill(prst: string): boolean {
    return /^((left|right)(Bracket|Brace)|(bracket|brace)Pair)$/.test(prst);
}

/**
 * Finds a preset by id.
 *
 * @param {string} id - Preset id
 * @returns {ShapePreset | undefined} The preset
 * @private
 */
export function findPreset(id: string): ShapePreset | undefined {
    const wanted: string = LEGACY_PRESET_IDS[id] === undefined ? id : LEGACY_PRESET_IDS[id];
    for (const preset of SHAPE_PRESETS) {
        if (preset.id === wanted) {
            return preset;
        }
    }
    return undefined;
}

/**
 * Result of {@link dragBounds}.
 *
 * @private
 */
export interface DragBounds {
    /** Left. */
    readonly x: number;
    /** Top. */
    readonly y: number;
    /** Width. */
    readonly width: number;
    /** Height. */
    readonly height: number;
    /** End X after constraining. */
    readonly endX: number;
    /** End Y after constraining. */
    readonly endY: number;
}

/**
 * Box of a drag for a preset, honouring Shift: shapes keep a 1:1 box, lines snap to 45 degree steps.
 *
 * @param {ShapePreset} preset - Preset
 * @param {number} startX - Press X in points
 * @param {number} startY - Press Y in points
 * @param {number} endX - Current X in points
 * @param {number} endY - Current Y in points
 * @param {boolean} constrain - Shift held
 * @returns {DragBounds} Bounds and the (possibly snapped) end point
 * @private
 */
export function dragBounds(
    preset: ShapePreset, startX: number, startY: number, endX: number, endY: number, constrain: boolean
): DragBounds {
    let toX: number = endX;
    let toY: number = endY;
    const dx: number = endX - startX;
    const dy: number = endY - startY;
    if (constrain && preset.constrainable) {
        if (preset.kind === 'line') {
            const length: number = Math.sqrt(dx * dx + dy * dy);
            const step: number = Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) * (Math.PI / 4);
            toX = startX + length * Math.cos(step);
            toY = startY + length * Math.sin(step);
        } else {
            const side: number = Math.max(Math.abs(dx), Math.abs(dy));
            toX = startX + (dx < 0 ? -side : side);
            toY = startY + (dy < 0 ? -side : side);
        }
    }
    return {
        x: Math.min(startX, toX), y: Math.min(startY, toY), width: Math.abs(toX - startX), height: Math.abs(toY - startY),
        endX: toX, endY: toY
    };
}
