/**
 * Localization (L10n) support for the EJ2 PowerPoint Editor.
 *
 * Follows the Document Editor pattern: a single `defaultLocale` dictionary of
 * English strings, an `L10n` instance created with the control name
 * `pptxeditor`, and translations supplied through `L10n.load` for a culture.
 * Missing translations fall back to the English default.
 *
 * @module @syncfusion/ej2-pptxeditor/localization
 */

import { L10n } from '@syncfusion/ej2-base';

/**
 * Control name used for every `L10n` instance and locale resource section.
 * @private
 */
export const PPTX_EDITOR_L10N_NAME: string = 'pptxeditor';

/**
 * English default strings, keyed by localization key.
 * Placeholders use `{0}`, `{1}` and are filled by {@link formatLocale}.
 * @private
 */
export const DEFAULT_PPTX_LOCALE: Record<string, string> = {
    // Ribbon tabs and File menu
    File: 'File',
    Home: 'Home',
    SlideShow: 'Slide Show',
    View: 'View',
    Insert: 'Insert',
    New: 'New',
    NewPresentationConfirm: 'Discard the changes made to this presentation and create a new one?',
    Open: 'Open',
    Export: 'Export',
    Print: 'Print',
    // Insert tab
    Illustrations: 'Illustrations',
    Shapes: 'Shapes',
    ShapesTooltip: 'Insert shapes',
    TextBox: 'Text Box',
    TextBoxTooltip: 'Insert a text box',
    // Editing announcements (screen readers)
    ShapeSelected: '{0} selected',
    EditingTextIn: 'Editing text in {0}',
    TextInShape: 'Text in {0}',
    SlideText: 'Slide text',
    TextBoxAdded: 'Text box added',
    PlaceTextBox: 'Draw a text box on the slide. Press Escape to cancel.',
    PlacementCancelled: 'Text box placement cancelled',
    ShapeMoved: '{0} moved',
    ShapeDeleted: '{0} deleted',
    ShapeResized: '{0} resized',
    UnnamedShape: 'Shape',
    // Keyboard shortcuts dialog (editing)
    ShortcutEditText: 'Edit text of the selected box / leave text editing',
    ShortcutSelectAllText: 'Select all text in the box',
    ShortcutWordMove: 'Move the caret by word',
    ShortcutNudge: 'Nudge the selected box',
    ShortcutDelete: 'Delete the selected box (or text while editing)',
    ShortcutResizeRatio: 'Resize keeping the aspect ratio',
    ShortcutCancelPlacement: 'Cancel text box placement',
    SlideShapes: 'Slide shapes',
    EmptyShapeText: 'empty',
    Paste: 'Paste',
    PasteTooltip: 'Paste (Ctrl+V)',
    Cut: 'Cut',
    CutTooltip: 'Cut (Ctrl+X)',
    // Shapes
    ShapeCategoryLines: 'Lines',
    ShapeCategoryRectangles: 'Rectangles',
    ShapeCategoryBasic: 'Basic Shapes',
    ShapeCategoryBlockArrows: 'Block Arrows',
    ShapeCategoryEquation: 'Equation Shapes',
    ShapeCategoryFlowchart: 'Flowchart',
    ShapeCategoryStarsBanners: 'Stars and Banners',
    ShapeCategoryCallouts: 'Callouts',
    ShapeLine: 'Line',
    ShapeLineArrow: 'Line Arrow',
    ShapeLineDoubleArrow: 'Line Arrow: Double',
    ShapeElbow: 'Connector: Elbow',
    ShapeElbowArrow: 'Connector: Elbow Arrow',
    ShapeElbowDoubleArrow: 'Connector: Elbow Double-Arrow',
    ShapeCurved: 'Connector: Curved',
    ShapeCurvedArrow: 'Connector: Curved Arrow',
    ShapeCurvedDoubleArrow: 'Connector: Curved Double-Arrow',
    ShapeRect: 'Rectangle',
    ShapeRoundRect: 'Rectangle: Rounded Corners',
    ShapeSnip1Rect: 'Rectangle: Single Corner Snipped',
    ShapeSnip2SameRect: 'Rectangle: Top Corners Snipped',
    ShapeSnip2DiagRect: 'Rectangle: Diagonal Corners Snipped',
    ShapeSnipRoundRect: 'Rectangle: Snipped and Rounded Single Corner',
    ShapeRound1Rect: 'Rectangle: Single Corner Rounded',
    ShapeRound2SameRect: 'Rectangle: Top Corners Rounded',
    ShapeRound2DiagRect: 'Rectangle: Diagonal Corners Rounded',
    ShapeEllipse: 'Oval',
    ShapeTriangle: 'Triangle: Isosceles',
    ShapeRtTriangle: 'Triangle: Right',
    ShapeParallelogram: 'Parallelogram',
    ShapeTrapezoid: 'Trapezoid',
    ShapeDiamond: 'Diamond',
    ShapePentagon: 'Pentagon: Regular',
    ShapeHexagon: 'Hexagon',
    ShapeHeptagon: 'Heptagon',
    ShapeOctagon: 'Octagon',
    ShapeDecagon: 'Decagon',
    ShapeDodecagon: 'Dodecagon',
    ShapePie: 'Partial Circle',
    ShapeChord: 'Chord',
    ShapeTeardrop: 'Teardrop',
    ShapeFrame: 'Frame',
    ShapeHalfFrame: 'Half Frame',
    ShapeCorner: 'L-Shape',
    ShapeDiagStripe: 'Diagonal Stripe',
    ShapePlus: 'Cross',
    ShapePlaque: 'Plaque',
    ShapeCan: 'Cylinder',
    ShapeCube: 'Cube',
    ShapeBevel: 'Bevel',
    ShapeDonut: 'Donut',
    ShapeNoSmoking: '"No" Symbol',
    ShapeBlockArc: 'Block Arc',
    ShapeFoldedCorner: 'Folded Corner',
    ShapeSmileyFace: 'Smiley Face',
    ShapeHeart: 'Heart',
    ShapeLightningBolt: 'Lightning Bolt',
    ShapeSun: 'Sun',
    ShapeMoon: 'Moon',
    ShapeCloud: 'Cloud',
    ShapeArc: 'Arc',
    ShapeBracketPair: 'Double Bracket',
    ShapeBracePair: 'Double Brace',
    ShapeLeftBracket: 'Left Bracket',
    ShapeRightBracket: 'Right Bracket',
    ShapeLeftBrace: 'Left Brace',
    ShapeRightBrace: 'Right Brace',
    ShapeRightArrow: 'Arrow: Right',
    ShapeLeftArrow: 'Arrow: Left',
    ShapeUpArrow: 'Arrow: Up',
    ShapeDownArrow: 'Arrow: Down',
    ShapeLeftRightArrow: 'Arrow: Left-Right',
    ShapeUpDownArrow: 'Arrow: Up-Down',
    ShapeQuadArrow: 'Arrow: Four Directions',
    ShapeLeftRightUpArrow: 'Arrow: Left-Right-Up',
    ShapeBentArrow: 'Arrow: Bent',
    ShapeUturnArrow: 'Arrow: U-Turn',
    ShapeLeftUpArrow: 'Arrow: Left-Up',
    ShapeBentUpArrow: 'Arrow: Bent-Up',
    ShapeCurvedRightArrow: 'Arrow: Curved Right',
    ShapeCurvedLeftArrow: 'Arrow: Curved Left',
    ShapeCurvedUpArrow: 'Arrow: Curved Up',
    ShapeCurvedDownArrow: 'Arrow: Curved Down',
    ShapeStripedRightArrow: 'Arrow: Striped Right',
    ShapeNotchedRightArrow: 'Arrow: Notched Right',
    ShapeHomePlate: 'Arrow: Pentagon',
    ShapeChevron: 'Arrow: Chevron',
    ShapeRightArrowCallout: 'Callout: Right Arrow',
    ShapeDownArrowCallout: 'Callout: Down Arrow',
    ShapeLeftArrowCallout: 'Callout: Left Arrow',
    ShapeUpArrowCallout: 'Callout: Up Arrow',
    ShapeLeftRightArrowCallout: 'Callout: Left and Right Arrow',
    ShapeQuadArrowCallout: 'Callout: Four Arrows',
    ShapeCircularArrow: 'Arrow: Circular',
    ShapeMathPlus: 'Plus Sign',
    ShapeMathMinus: 'Minus Sign',
    ShapeMathMultiply: 'Multiplication Sign',
    ShapeMathDivide: 'Division Sign',
    ShapeMathEqual: 'Equal Sign',
    ShapeMathNotEqual: 'Not Equal Sign',
    ShapeFlowChartProcess: 'Flowchart: Process',
    ShapeFlowChartAlternateProcess: 'Flowchart: Alternate Process',
    ShapeFlowChartDecision: 'Flowchart: Decision',
    ShapeFlowChartInputOutput: 'Flowchart: Data',
    ShapeFlowChartPredefinedProcess: 'Flowchart: Predefined Process',
    ShapeFlowChartInternalStorage: 'Flowchart: Internal Storage',
    ShapeFlowChartDocument: 'Flowchart: Document',
    ShapeFlowChartMultidocument: 'Flowchart: Multidocument',
    ShapeFlowChartTerminator: 'Flowchart: Terminator',
    ShapeFlowChartPreparation: 'Flowchart: Preparation',
    ShapeFlowChartManualInput: 'Flowchart: Manual Input',
    ShapeFlowChartManualOperation: 'Flowchart: Manual Operation',
    ShapeFlowChartConnector: 'Flowchart: Connector',
    ShapeFlowChartOffpageConnector: 'Flowchart: Off-page Connector',
    ShapeFlowChartPunchedCard: 'Flowchart: Card',
    ShapeFlowChartPunchedTape: 'Flowchart: Punched Tape',
    ShapeFlowChartSummingJunction: 'Flowchart: Summing Junction',
    ShapeFlowChartOr: 'Flowchart: Or',
    ShapeFlowChartCollate: 'Flowchart: Collate',
    ShapeFlowChartSort: 'Flowchart: Sort',
    ShapeFlowChartExtract: 'Flowchart: Extract',
    ShapeFlowChartMerge: 'Flowchart: Merge',
    ShapeFlowChartOnlineStorage: 'Flowchart: Stored Data',
    ShapeFlowChartDelay: 'Flowchart: Delay',
    ShapeFlowChartMagneticTape: 'Flowchart: Sequential Access Storage',
    ShapeFlowChartMagneticDisk: 'Flowchart: Magnetic Disk',
    ShapeFlowChartMagneticDrum: 'Flowchart: Direct Access Storage',
    ShapeFlowChartDisplay: 'Flowchart: Display',
    ShapeIrregularSeal1: 'Explosion: 8 Points',
    ShapeIrregularSeal2: 'Explosion: 14 Points',
    ShapeStar4: 'Star: 4 Points',
    ShapeStar5: 'Star: 5 Points',
    ShapeStar6: 'Star: 6 Points',
    ShapeStar7: 'Star: 7 Points',
    ShapeStar8: 'Star: 8 Points',
    ShapeStar10: 'Star: 10 Points',
    ShapeStar12: 'Star: 12 Points',
    ShapeStar16: 'Star: 16 Points',
    ShapeStar24: 'Star: 24 Points',
    ShapeStar32: 'Star: 32 Points',
    ShapeRibbon2: 'Banner: Tilted Up',
    ShapeRibbon: 'Banner: Tilted Down',
    ShapeEllipseRibbon2: 'Banner: Curved and Tilted Up',
    ShapeEllipseRibbon: 'Banner: Curved and Tilted Down',
    ShapeVerticalScroll: 'Scroll: Vertical',
    ShapeHorizontalScroll: 'Scroll: Horizontal',
    ShapeWave: 'Wave',
    ShapeDoubleWave: 'Double Wave',
    ShapeWedgeRectCallout: 'Speech Bubble: Rectangle',
    ShapeWedgeRoundRectCallout: 'Speech Bubble: Rectangle with Corners Rounded',
    ShapeWedgeEllipseCallout: 'Speech Bubble: Oval',
    ShapeCloudCallout: 'Thought Bubble: Cloud',
    ShapeBorderCallout1: 'Callout: Line',
    ShapeBorderCallout2: 'Callout: Bent Line',
    ShapeBorderCallout3: 'Callout: Double Bent Line',
    ShapeAccentCallout1: 'Callout: Line with Accent Bar',
    ShapeAccentCallout2: 'Callout: Bent Line with Accent Bar',
    ShapeAccentCallout3: 'Callout: Double Bent Line with Accent Bar',
    ShapeCallout1: 'Callout: Line with No Border',
    ShapeCallout2: 'Callout: Bent Line with No Border',
    ShapeCallout3: 'Callout: Double Bent Line with No Border',
    ShapeAccentBorderCallout1: 'Callout: Line with Border and Accent Bar',
    ShapeAccentBorderCallout2: 'Callout: Bent Line with Border and Accent Bar',
    ShapeAccentBorderCallout3: 'Callout: Double Bent Line with Border and Accent Bar',
    ShapesGroup: 'Drawing',
    PlaceShape: 'Draw the {0} on the slide. Press Escape to cancel.',
    ShapeAdded: '{0} added',
    ShapesPasted: 'Pasted',
    PictureAdded: 'Picture added',
    CellEntered: 'Row {0}, column {1}',
    PictureChanged: 'Picture changed',
    PictureFailed: 'The picture could not be inserted',
    Pictures: 'Pictures',
    PicturesTooltip: 'Insert a picture',
    ThisDevice: 'This Device...',
    ImagesGroup: 'Images',
    TablesGroup: 'Tables',
    TextGroup: 'Text',
    SlidesGroup: 'Slides',
    NewSlide: 'New Slide',
    NewSlideTooltip: 'Add New Slide',
    LayoutTitle: 'Title Slide',
    LayoutTitleAndContent: 'Title and Content',
    LayoutSectionHeader: 'Section Header',
    LayoutTwoContent: 'Two Content',
    LayoutComparison: 'Comparison',
    LayoutTitleOnly: 'Title Only',
    LayoutBlank: 'Blank',
    LayoutContentWithCaption: 'Content with Caption',
    LayoutPictureWithCaption: 'Picture with Caption',
    SlideAdded: 'Slide {0} added',
    SlideDeleted: 'Slide {0} deleted',
    SlideMoved: 'Slide moved to position {0}',
    SlideSelected: 'Slide {0} of {1} selected',
    NotesEditing: 'Editing speaker notes',
    Table: 'Table',
    TableTooltip: 'Insert a table',
    TableSize: '{0} × {1} Table',
    TableGridHeading: '{0}x{1} Table',
    TableGridCell: '{0} columns by {1} rows',
    // Font and paragraph groups
    FontGroup: 'Font',
    FontFamilyLabel: 'Font family',
    FontSizeLabel: 'Font size',
    FontGrowTooltip: 'Increase font size',
    FontShrinkTooltip: 'Decrease font size',
    FontColorTooltip: 'Font color',
    ColorAutomatic: 'Automatic',
    ColorThemeColors: 'Theme Colors',
    ColorStandardColors: 'Standard Colors',
    ColorText1: 'Text 1', ColorBackground1: 'Background 1', ColorText2: 'Text 2', ColorBackground2: 'Background 2',
    ColorAccent1: 'Accent 1', ColorAccent2: 'Accent 2', ColorAccent3: 'Accent 3', ColorAccent4: 'Accent 4',
    ColorAccent5: 'Accent 5', ColorAccent6: 'Accent 6',
    ColorDarkRed: 'Dark Red', ColorRed: 'Red', ColorOrange: 'Orange', ColorYellow: 'Yellow', ColorLightGreen: 'Light Green',
    ColorGreen: 'Green', ColorLightBlue: 'Light Blue', ColorBlue: 'Blue', ColorDarkBlue: 'Dark Blue', ColorPurple: 'Purple',
    ParagraphGroup: 'Paragraph',
    BulletsTooltip: 'Bullets',
    NumberingTooltip: 'Numbering',
    BulletNone: 'None', BulletRound: 'Filled Round Bullets', BulletHollow: 'Hollow Round Bullets', BulletSquare: 'Filled Square Bullets',
    BulletArrow: 'Arrow Bullets', BulletCheck: 'Checkmark Bullets',
    NumberNone: 'None', NumberArabic: '1. 2. 3.', NumberAlphaLower: 'a. b. c.', NumberAlphaUpper: 'A. B. C.',
    NumberRomanLower: 'i. ii. iii.', NumberRomanUpper: 'I. II. III.',
    IndentDecreaseTooltip: 'Decrease list level', IndentIncreaseTooltip: 'Increase list level',
    AlignLeftTooltip: 'Align left', AlignCenterTooltip: 'Center', AlignRightTooltip: 'Align right', AlignJustifyTooltip: 'Justify',
    // Undo group
    UndoGroup: 'Undo',
    UndoTooltip: 'Undo (Ctrl+Z)',
    RedoTooltip: 'Redo (Ctrl+Y)',
    // Home tab
    Clipboard: 'Clipboard',
    Copy: 'Copy',
    CopyTooltip: 'Copy (Ctrl+C)',
    ReadOnly: 'Read-only',
    FontReadOnly: 'Font \u00B7 read-only',
    Bold: 'Bold',
    Italic: 'Italic',
    Underline: 'Underline',
    Strikethrough: 'Strikethrough',
    // Slide Show tab
    StartSlideShowGroup: 'Start Slide Show',
    FromBeginning: 'From Beginning',
    FromCurrentSlide: 'From Current Slide',
    StartFromBeginningTooltip: 'Start From Beginning (F5)',
    FromCurrentSlideTooltip: 'From Current Slide (Shift+F5)',
    Presenter: 'Presenter',
    PresenterView: 'Presenter View',
    // View tab
    Show: 'Show',
    Notes: 'Notes',
    Thumbnails: 'Thumbnails',
    ShowNotes: 'Show Notes',
    HideNotes: 'Hide Notes',
    ShowThumbnails: 'Show Thumbnails',
    HideThumbnails: 'Hide Thumbnails',
    ThumbnailPanelUnavailable: 'Thumbnail panel is not available',
    Zoom: 'Zoom',
    ZoomEllipsis: 'Zoom\u2026',
    FitToWindowTitle: 'Fit to Window',
    // Zoom dialog and shared dialog buttons
    FitToWindow: 'Fit to window',
    FitToWidth: 'Fit to width',
    Percent: 'Percent',
    Cancel: 'Cancel',
    Ok: 'OK',
    // Status bar
    SlideCounter: 'Slide {0} of {1}',
    PreviousSlide: 'Previous slide',
    NextSlide: 'Next slide',
    StartSlideShow: 'Start slide show',
    ZoomOut: 'Zoom out',
    ZoomIn: 'Zoom in',
    // Notes pane
    NotesTitle: 'Notes \u00b7 Slide {0}',
    NoNotes: 'No notes available for this slide.',
    NotesPlaceholder: 'Click to add notes',
    NotesResize: 'Resize notes pane',
    RibbonScrollPrevious: 'Scroll ribbon left',
    RibbonScrollNext: 'Scroll ribbon right',
    ExpandNotes: 'Expand notes',
    CollapseNotes: 'Collapse notes',
    NotesShown: 'Notes pane shown',
    NotesHidden: 'Notes pane hidden',
    // Title bar
    Present: 'Present',
    Presentation: 'Presentation',
    // Main slide and thumbnail panel
    Slide: 'Slide',
    CopyText: 'Copy Text',
    // Slide context menu
    ContextFont: 'Font',
    ContextParagraph: 'Paragraph',
    ContextInsert: 'Insert',
    ContextInsertAbove: 'Insert Above',
    ContextInsertBelow: 'Insert Below',
    ContextInsertLeft: 'Insert Left',
    ContextInsertRight: 'Insert Right',
    ContextDelete: 'Delete',
    ContextDeleteTable: 'Delete Table',
    ContextDeleteRow: 'Delete Row',
    ContextDeleteColumn: 'Delete Column',
    ParagraphAlignment: 'Alignment',
    ParagraphIndentation: 'Indentation',
    // Slide show and presenter view
    SlideShowEnd: 'End of slide show, click to exit.',
    SlideShowEndLive: 'End of slide show. Press any navigation key to exit.',
    SlideShowExitHint: 'Press Esc to exit the slide show',
    SlideShowLive: 'Slide {0}',
    PresenterViewLabel: 'Presenter view',
    ExitSlideShow: 'Exit slide show',
    CannotStartSlideShow: 'Cannot start slideshow',
    Elapsed: 'Elapsed',
    EndShow: 'End show',
    CurrentSlide: 'Current slide',
    DecreaseNotesFontSize: 'Decrease notes font size',
    IncreaseNotesFontSize: 'Increase notes font size',
    Previous: 'Previous',
    Next: 'Next',
    PauseTimer: 'Pause timer',
    ResumeTimer: 'Resume timer',
    ResetTimer: 'Reset timer',
    // Editor messages, Help dialogs
    NothingToCopy: 'Nothing to copy',
    NothingToUndo: 'Nothing to undo',
    NothingToRedo: 'Nothing to redo',
    Undo: 'Undo',
    Redo: 'Redo',
    FindNotAvailable: 'Find is not available',
    FindInPresentation: 'Find in presentation',
    FindNotAvailableYet: 'Find for "{0}" is not available yet',
    FitToWindowNotAvailable: 'Fit to Window is not available yet',
    FitToWidthNotAvailable: 'Fit Width is not available yet',
    ReadingViewActive: 'Reading View is active',
    CopiedToClipboard: 'Copied to clipboard',
    UnableToCopy: 'Unable to copy',
    // Loading overlay and errors
    Loading: 'Loading presentation',
    LoadingPercent: 'Loading presentation {0}%',
    Retry: 'Retry',
    LoadErrorTitle: 'Unable to open presentation',
    LoadErrorNetwork: 'The presentation could not be downloaded. Check the network connection and try again.',
    LoadErrorCors: 'The loaded presentation could not be accessed from this site.',
    LoadErrorHttp: 'Unable to load the presentation from the specified path.',
    LoadErrorNotZip: 'The selected file is not a valid ZIP package.',
    LoadErrorNotPptx: 'The selected package is not a PowerPoint presentation.',
    LoadErrorCorrupt: 'The presentation is damaged or incomplete.',
    LoadErrorEncrypted: 'Password-protected presentations are not supported.',
    LoadErrorUnsupported: 'This presentation uses an unsupported format or feature.',
    LoadErrorTooLarge: 'The presentation exceeds the configured safety limits.',
    LoadErrorAborted: 'Loading was canceled.'
};

/**
 * Creates the `pptxeditor` L10n instance for a locale. Translations registered
 * with `L10n.load({ [locale]: { pptxeditor: {...} } })` are used when present;
 * every missing key falls back to {@link DEFAULT_PPTX_LOCALE}.
 *
 * @param {string} locale - Culture name such as `de` or `fr`
 * @returns {L10n} Localization instance
 * @private
 */
export function createL10n(locale: string): L10n {
    const l10n: L10n = new L10n(PPTX_EDITOR_L10N_NAME, DEFAULT_PPTX_LOCALE, locale);
    l10n.setLocale(locale);
    return l10n;
}

/**
 * Replaces `{0}`, `{1}` ... placeholders in a localized template.
 *
 * @param {string} template - Localized text
 * @param {Array<string|number>} args - Replacement values
 * @returns {string} Formatted text
 * @private
 */
export function formatLocale(template: string, ...args: Array<string | number>): string {
    return template.replace(/\{(\d+)\}/g, (match: string, index: string): string => {
        const value: string | number | undefined = args[Number(index)];
        return value === undefined ? match : String(value);
    });
}

/**
 * Returns the localized text for a key (English fallback) with placeholders filled.
 *
 * @param {string|undefined} locale - Culture name; defaults to `en-US`
 * @param {string} key - Key in {@link DEFAULT_PPTX_LOCALE}
 * @param {Array<string|number>} args - Placeholder values
 * @returns {string} Localized text
 * @private
 */
export function localize(locale: string | undefined, key: string, ...args: Array<string | number>): string {
    return formatLocale(createL10n(locale || 'en-US').getConstant(key), ...args);
}

/**
 * Escapes localized text for safe insertion into an HTML string.
 *
 * @param {string} text - Localized text
 * @returns {string} HTML-escaped text
 * @private
 */
export function escapeLocaleHtml(text: string): string {
    return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
