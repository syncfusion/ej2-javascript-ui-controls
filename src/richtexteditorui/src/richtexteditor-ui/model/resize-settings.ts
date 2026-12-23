import { ChildProperty, Property } from '@syncfusion/ej2-base';

/**
 * Axes along which the editor can be resized.
 *
 * @public
 */
export type ResizeDirection = 'vertical' | 'horizontal' | 'both';

/**
 * Configures how the editor container is resized.
 *
 * - `direction` - Axes the resize handle can change.
 * - `minWidth` / `maxWidth` - Width bounds.
 * - `minHeight` / `maxHeight` - Height bounds.
 *
 * Bounds accept a number (pixels) or a CSS length string such as `'300px'`.
 *
 * @public
 */
export class ResizeSettings extends ChildProperty<ResizeSettings> {
    /**
     * Specifies the axes along which the editor can be resized.
     *
     * @type {ResizeDirection}
     * @default 'vertical'
     */
    @Property('vertical')
    public direction: ResizeDirection;

    /**
     * Specifies the minimum width of the editor while resizing.
     *
     * @aspType string
     * @type {number | string}
     * @default null
     */
    @Property(null)
    public minWidth: number | string;

    /**
     * Specifies the maximum width of the editor while resizing.
     *
     * @aspType string
     * @type {number | string}
     * @default null
     */
    @Property(null)
    public maxWidth: number | string;

    /**
     * Specifies the minimum height of the editor while resizing.
     *
     * @aspType string
     * @type {number | string}
     * @default null
     */
    @Property(null)
    public minHeight: number | string;

    /**
     * Specifies the maximum height of the editor while resizing.
     *
     * @aspType string
     * @type {number | string}
     * @default null
     */
    @Property(null)
    public maxHeight: number | string;
}
