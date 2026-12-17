import { ChildProperty, Property } from '@syncfusion/ej2-base';

/**
 * Names of marks, blocks and attributes that the Format Painter includes or excludes.
 */
export interface FormatPainterFilterModel {
    /**
     * Mark names, such as `bold` or `textStyle`.
     */
    marks?: string[];
    /**
     * Block node names, such as `heading` or `blockquote`. `'*'` matches every block.
     */
    blocks?: string[];
    /**
     * Attribute keys per mark or block name, such as `{ textStyle: ['color'] }`.
     */
    attributes?: Record<string, string[]>;
}

/**
 * Configures which formatting the Format Painter copies and applies.
 *
 * The settings are read when the editor is created. The `link`, `commentThread` and `trackedDeletion`
 * marks are always excluded, even when `exclude.marks` is set.
 */
export class FormatPainterSettings extends ChildProperty<FormatPainterSettings> {
    /**
     * Narrows what the Format Painter copies and applies. A missing part allows everything eligible.
     *
     * @type {FormatPainterFilterModel}
     * @default {}
     */
    @Property({})
    public include: FormatPainterFilterModel;

    /**
     * Removes marks, blocks and attributes from copying and applying. The `link`, `commentThread`
     * and `trackedDeletion` marks stay excluded in addition to the values given here.
     *
     * @type {FormatPainterFilterModel}
     * @default {}
     */
    @Property({})
    public exclude: FormatPainterFilterModel;
}
