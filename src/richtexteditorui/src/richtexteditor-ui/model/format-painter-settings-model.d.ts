import { ChildProperty, Property } from '@syncfusion/ej2-base';
import {FormatPainterFilterModel} from "./format-painter-settings";

/**
 * Interface for a class FormatPainterSettings
 */
export interface FormatPainterSettingsModel {

    /**
     * Narrows what the Format Painter copies and applies. A missing part allows everything eligible.
     *
     * @type {FormatPainterFilterModel}
     * @default {}
     */
    include?: FormatPainterFilterModel;

    /**
     * Removes marks, blocks and attributes from copying and applying. The `link`, `commentThread`
     * and `trackedDeletion` marks stay excluded in addition to the values given here.
     *
     * @type {FormatPainterFilterModel}
     * @default {}
     */
    exclude?: FormatPainterFilterModel;

}