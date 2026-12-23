/**
 * The nine slide layouts offered by New Slide (plan group 11): Title Slide, Title and Content, Section Header, Two Content,
 * Comparison, Title Only, Blank, Content with Caption and Picture with Caption. The two vertical layouts are not offered.
 *
 * @module @syncfusion/ej2-pptxeditor/editing
 *
 * The list is data: the ribbon gallery, the preview icons and the add-slide command all read it, so a layout is added or
 * removed here only.
 */

/**
 * One layout of the New Slide gallery.
 *
 * @private
 */
export interface LayoutEntry {
    /** Stable id (the library `SlideLayoutType` token, for example `obj`). */
    readonly id: string;
    /** Localization key of the name. */
    readonly labelKey: string;
    /** Icon class (theme-studio draws the preview). */
    readonly iconCss: string;
}

/**
 * The nine layouts, in the order PowerPoint lists them.
 *
 * @private
 */
export const SLIDE_LAYOUTS: ReadonlyArray<LayoutEntry> = [
    { id: 'title', labelKey: 'LayoutTitle', iconCss: 'pptx-icon-layout-title' },
    { id: 'obj', labelKey: 'LayoutTitleAndContent', iconCss: 'pptx-icon-layout-obj' },
    { id: 'secHead', labelKey: 'LayoutSectionHeader', iconCss: 'pptx-icon-layout-sechead' },
    { id: 'twoObj', labelKey: 'LayoutTwoContent', iconCss: 'pptx-icon-layout-twoobj' },
    { id: 'twoTxTwoObj', labelKey: 'LayoutComparison', iconCss: 'pptx-icon-layout-comparison' },
    { id: 'titleOnly', labelKey: 'LayoutTitleOnly', iconCss: 'pptx-icon-layout-titleonly' },
    { id: 'blank', labelKey: 'LayoutBlank', iconCss: 'pptx-icon-layout-blank' },
    { id: 'objTx', labelKey: 'LayoutContentWithCaption', iconCss: 'pptx-icon-layout-objtx' },
    { id: 'picTx', labelKey: 'LayoutPictureWithCaption', iconCss: 'pptx-icon-layout-pictx' }
];

/** Layout used when New Slide is pressed without choosing one (the Title layout, as requested). @private */
export const DEFAULT_NEW_SLIDE_LAYOUT: string = 'title';

/**
 * Finds a layout entry by id.
 *
 * @param {string} id - Layout id
 * @returns {LayoutEntry | undefined} The entry, or undefined for an unknown id
 * @private
 */
export function findLayout(id: string): LayoutEntry | undefined {
    for (let i: number = 0; i < SLIDE_LAYOUTS.length; i++) {
        if (SLIDE_LAYOUTS[i].id === id) {
            return SLIDE_LAYOUTS[i];
        }
    }
    return undefined;
}
