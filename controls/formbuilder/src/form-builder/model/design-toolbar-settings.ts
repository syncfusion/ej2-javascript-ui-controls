import { ChildProperty, Property } from '@syncfusion/ej2-base';

/**
 * Defines the orientation of the design toolbar in central design canvas of Form Builder.
 */
export type ToolbarOrientation =
    | 'Horizontal'
    | 'Vertical';

/**
 * Defines the anchor position of the design toolbar in central design canvas of Form Builder.
 */
export type ToolbarPosition =
    | 'TopCenter'
    | 'BottomCenter'
    | 'TopLeft'
    | 'TopRight'
    | 'BottomLeft'
    | 'BottomRight';

/**
 * Configures the orientation and position of the design toolbar in the central design canvas of Form Builder.
 */
export class DesignToolbarSettings extends ChildProperty<DesignToolbarSettings> {
    /**
     * Specifies the toolbar orientation.
     *
     * @default 'Horizontal'
     */
    @Property('Horizontal')
    public orientation: ToolbarOrientation;

    /**
     * Specifies the toolbar anchor position.
     *
     * @default 'BottomCenter'
     */
    @Property('BottomCenter')
    public position: ToolbarPosition;
}
