/**
 * Ribbon public types and stable built-in IDs for the EJ2 PowerPoint Editor.
 *
 * @module @syncfusion/ej2-pptxeditor/ribbon
 */

/**
 * Public ribbon layout mode.
 * Maps to EJ2 `RibbonLayout.Classic` | `RibbonLayout.Simplified`.
 * Editor default is {@link RibbonLayoutMode.Simplified}.
 */
export type RibbonLayoutMode = 'Classic' | 'Simplified';

/**
 * Built-in ribbon tab identifiers (stable for customization APIs).
 */
export const RibbonTabId: { Home: string; Insert: string; SlideShow: string; View: string; } = {
    Home: 'pptx-ribbon-tab-home',
    Insert: 'pptx-ribbon-tab-insert',
    SlideShow: 'pptx-ribbon-tab-slideshow',
    View: 'pptx-ribbon-tab-view'
};

/**
 * Built-in Home, Slideshow and View tab group identifiers.
 */
interface RibbonGroupIds {
    Clipboard: string;
    StartSlideShow: string;
    Zoom: string;
    Show: string;
    Font: string;
    Presenter: string;
    Undo: string;
    Illustrations: string;
    Drawing: string;
    Images: string;
    Paragraph: string;
    Tables: string;
    Text: string;
    Slides: string;
}

/**
 * Stable built-in ribbon group identifiers for customization APIs.
 */
export const RibbonGroupId: RibbonGroupIds = {
    Clipboard: 'pptx-ribbon-group-clipboard',
    StartSlideShow: 'pptx-ribbon-group-start-slide-show',
    Zoom: 'pptx-ribbon-group-zoom',
    Show: 'pptx-ribbon-group-show',
    Font: 'pptx-ribbon-group-font',
    Presenter: 'pptx-ribbon-group-presenter',
    Undo: 'pptx-ribbon-group-undo',
    Illustrations: 'pptx-ribbon-group-illustrations',
    Drawing: 'pptx-ribbon-group-drawing',
    Images: 'pptx-ribbon-group-images',
    Paragraph: 'pptx-ribbon-group-paragraph',
    Tables: 'pptx-ribbon-group-tables',
    Text: 'pptx-ribbon-group-text',
    Slides: 'pptx-ribbon-group-slides'
};

/**
 * Built-in File menu, Home, Slideshow and View item identifiers.
 */
interface RibbonItemIds {
    NewDocument: string;
    OpenDevice: string;
    Download: string;
    PrintAll: string;
    Copy: string;
    StartFromBeginning: string;
    StartFromCurrent: string;
    PresenterView: string;
    FitWindow: string;
    ShowThumbnails: string;
    ShowNotes: string;
    ZoomDropdown: string;
    FontFamily: string;
    FontSize: string;
    FontBold: string;
    FontItalic: string;
    FontUnderline: string;
    FontStrikethrough: string;
    FontReadOnly: string;
    Undo: string;
    Redo: string;
    Shapes: string;
    ShapeTextBox: string;
    TextBox: string;
    Paste: string;
    Cut: string;
    ShapesHome: string;
    ShapePrefix: string;
    Pictures: string;
    PicturesDevice: string;
    Table: string;
    TablePrefix: string;
    NewSlide: string;
    NewSlideHome: string;
    NewSlideLayoutPrefix: string;
    FontGrow: string;
    FontShrink: string;
    FontColor: string;
    Bullets: string;
    Numbering: string;
    IndentDecrease: string;
    IndentIncrease: string;
    AlignLeft: string;
    AlignCenter: string;
    AlignRight: string;
    AlignJustify: string;
}

/**
 * Stable built-in ribbon item identifiers for customization APIs.
 */
export const RibbonItemId: RibbonItemIds = {
    NewDocument: 'pptx-ribbon-new-document',
    OpenDevice: 'pptx-ribbon-open-device',
    Download: 'pptx-ribbon-download',
    PrintAll: 'pptx-ribbon-print-all',
    Copy: 'pptx-ribbon-copy',
    StartFromBeginning: 'pptx-ribbon-start-from-beginning',
    StartFromCurrent: 'pptx-ribbon-start-from-current',
    PresenterView: 'pptx-ribbon-presenter-view',
    FitWindow: 'pptx-ribbon-fit-window',
    ShowThumbnails: 'pptx-ribbon-show-thumbnails',
    ShowNotes: 'pptx-ribbon-show-notes',
    ZoomDropdown: 'pptx-ribbon-zoom-dropdown',
    FontFamily: 'pptx-ribbon-font-family',
    FontSize: 'pptx-ribbon-font-size',
    FontBold: 'pptx-ribbon-font-bold',
    FontItalic: 'pptx-ribbon-font-italic',
    FontUnderline: 'pptx-ribbon-font-underline',
    FontStrikethrough: 'pptx-ribbon-font-strikethrough',
    FontReadOnly: 'pptx-ribbon-font-read-only',
    Undo: 'pptx-ribbon-undo',
    Redo: 'pptx-ribbon-redo',
    Shapes: 'pptx-ribbon-shapes',
    ShapeTextBox: 'pptx-ribbon-shape-text-box',
    TextBox: 'pptx-ribbon-text-box',
    Paste: 'pptx-ribbon-paste',
    Cut: 'pptx-ribbon-cut',
    ShapesHome: 'pptx-ribbon-shapes-home',
    ShapePrefix: 'pptx-ribbon-shape-',
    Pictures: 'pptx-ribbon-pictures',
    PicturesDevice: 'pptx-ribbon-pictures-device',
    Table: 'pptx-ribbon-table',
    TablePrefix: 'pptx-ribbon-table-',
    NewSlide: 'pptx-ribbon-new-slide',
    NewSlideHome: 'pptx-ribbon-new-slide-home',
    NewSlideLayoutPrefix: 'pptx-ribbon-new-slide-layout-',
    FontGrow: 'pptx-ribbon-font-grow',
    FontShrink: 'pptx-ribbon-font-shrink',
    FontColor: 'pptx-ribbon-font-color',
    Bullets: 'pptx-ribbon-bullets',
    Numbering: 'pptx-ribbon-numbering',
    IndentDecrease: 'pptx-ribbon-indent-decrease',
    IndentIncrease: 'pptx-ribbon-indent-increase',
    AlignLeft: 'pptx-ribbon-align-left',
    AlignCenter: 'pptx-ribbon-align-center',
    AlignRight: 'pptx-ribbon-align-right',
    AlignJustify: 'pptx-ribbon-align-justify'
};

/**
 * Integrator-facing ribbon item descriptor (Document Editor–style naming).
 * Used by public customization methods; not an EJ2 ChildProperty class.
 */
export interface RibbonItemInfo {
    /** Unique item id. */
    id: string;
    /** Visible label text. */
    text?: string;
    /** Icon CSS class list. */
    iconCss?: string;
    /** When true, item starts disabled. */
    disabled?: boolean;
    /** When false, item is hidden after add (optional). */
    visible?: boolean;
    /** Tooltip content. */
    tooltip?: string;
    /** Click handler for button items. */
    clicked?: () => void;
}

/**
 * Integrator-facing ribbon group descriptor.
 */
export interface RibbonGroupInfo {
    /** Unique group id. */
    id: string;
    /** Group header text. */
    header?: string;
    /** Items in the primary collection. */
    items?: RibbonItemInfo[];
    /** When false, group is hidden after add (optional). */
    visible?: boolean;
}

/**
 * Integrator-facing ribbon tab descriptor.
 */
export interface RibbonTabInfo {
    /** Unique tab id. */
    id: string;
    /** Tab header text. */
    header?: string;
    /** Groups on the tab. */
    groups?: RibbonGroupInfo[];
    /** When false, tab is hidden after add (optional). */
    visible?: boolean;
}
