import { ChildProperty, Property } from '@syncfusion/ej2-base';
import {ToolbarOrientation,ToolbarPosition} from "./design-toolbar-settings";

/**
 * Interface for a class DesignToolbarSettings
 */
export interface DesignToolbarSettingsModel {

    /**
     * Specifies the toolbar orientation.
     *
     * @default 'Horizontal'
     */
    orientation?: ToolbarOrientation;

    /**
     * Specifies the toolbar anchor position.
     *
     * @default 'BottomCenter'
     */
    position?: ToolbarPosition;

}