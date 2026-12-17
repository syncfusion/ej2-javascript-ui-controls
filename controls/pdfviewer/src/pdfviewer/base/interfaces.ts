import { ContextMenu as Context } from '@syncfusion/ej2-navigations';
import { AnnotationType, DynamicStampItem, FormFieldType, SignStampItem, StandardBusinessStampItem } from './types';
import { ItemModel, RectangleBoundsModel } from '../pdfviewer-model';
import { IFormFieldBound } from '../form-designer';
import { IPoint } from '../annotation';
import { PointModel } from '../ej2-drawings/primitives';
import { Rectangle } from '@syncfusion/ej2-pdf';

/**
 * ContextMenu module is used to handle the context menus used in the control.
 *
 * @hidden
 */
export interface IContextMenu {
    contextMenuObj?: Context
    contextMenuElement: HTMLElement
    currentTarget: HTMLElement
    previousAction: string
    createContextMenu(): void
    updateContextMenuItems(items: string[], isEnable: boolean): void
    open(top: number, left: number, target: HTMLElement): void
    close(): void
    destroy(): void
    OnItemSelected(selectedMenu: string): void
}

/**
 * This event arguments to send the disabled or hidden contextmenu items details to the C# for blazor alone.
 *
 * @hidden
 */
export interface MouseDownEventArgs {
    /**
     * Specified the hidden contextmenu items to server.
     */
    hidenItems: string[]

    /**
     * Specified the disabled contextmenu items to server.
     */
    disabledItems: string[]

    /**
     * Specified the cancel the event.
     */
    isCancel: boolean
}

