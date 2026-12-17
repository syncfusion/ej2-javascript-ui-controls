import { ChildProperty, Property } from '@syncfusion/ej2-base';import { BulletListType, NumberListType } from '../../controller/interface';
import {NumberFormatList,NumberFormatListItem,BulletFormatList,BulletFormatListItem} from "./list-settings";

/**
 * Interface for a class ListSettings
 */
export interface ListSettingsModel {

    /**
     * Defines the items displayed in the `NumberFormatList` dropdown.
     *
     * @type {NumberFormatListItem[]}
     * @default NumberFormatLists
     */
    numberFormatListItems?: NumberFormatListItem[];

    /**
     * Defines the items displayed in the `BulletFormatList` dropdown.
     *
     * @type {BulletFormatListItem[]}
     * @default BulletFormatLists
     */
    bulletFormatListItems?: BulletFormatListItem[];

    /**
     * Defines the checkbox marker shape for checklist items.
     * Controls the visual appearance of the checkbox in task lists.
     *
     * @type {string}
     * @aspType string
     * @default 'Square'
     */
    checklistType?: 'Circle' | 'Square';

}