import { ChildProperty, Property } from '@syncfusion/ej2-base';
import {CounterUnitSettings} from "./counter-settings";

/**
 * Interface for a class CounterSettings
 */
export interface CounterSettingsModel {

    /**
     * Character counter configuration.
     *
     * @type {CounterUnitSettings}
     * @default { enable: true, limit: -1, autoTrim: true }
     */
    characters?: CounterUnitSettings;

    /**
     * Word counter configuration.
     *
     * @type {CounterUnitSettings}
     * @default { enable: true, limit: -1, autoTrim: true }
     */
    words?: CounterUnitSettings;

}