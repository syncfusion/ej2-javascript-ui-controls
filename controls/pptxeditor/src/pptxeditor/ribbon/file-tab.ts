/**
 * File menu model builders for the editor ribbon.
 *
 * The File entry is the EJ2 Ribbon `fileMenu` (a drop-down in the tab row), not
 * a tab: New, Open, Export and Print.
 *
 * @module @syncfusion/ej2-pptxeditor/ribbon/file-tab
 */

import { FileMenuSettingsModel } from '@syncfusion/ej2-ribbon';
import { MenuItemModel } from '@syncfusion/ej2-navigations';
import { RibbonItemId } from './types';
import { RibbonHost } from './ribbon-host';
import { localize } from '../localization/localization';

/**
 * Actions the File menu delegates back to the ribbon owner.
 * @private
 */
export interface FileMenuActions {
    /** Opens the device file picker. */
    openDevice(): void;
}

/**
 * Export formats listed under File → Export: file extension and menu text.
 *
 * @private
 */
export const EXPORT_FORMATS: ReadonlyArray<{ readonly extension: string; readonly text: string }> = [
    { extension: 'pptx', text: 'PowerPoint Presentation (*.pptx)' },
    { extension: 'potx', text: 'PowerPoint Template (*.potx)' },
    { extension: 'pptm', text: 'PowerPoint Macro-Enabled Presentation (*.pptm)' },
    { extension: 'potm', text: 'PowerPoint Macro-Enabled Template (*.potm)' }
];

/** Id prefix of the Export sub-menu items; the file extension follows. */
const EXPORT_FORMAT_ID_PREFIX: string = RibbonItemId.Download + '-';

/**
 * Builds the File menu item list.
 *
 * @param {RibbonHost} host - Editor ribbon host
 * @returns {MenuItemModel[]} Menu items (New, Open, Export, Print)
 * @private
 */
export function buildFileMenuItems(host: RibbonHost): MenuItemModel[] {
    // `disabled` is honoured by the menu at run time but missing from the pinned MenuItemModel typings.
    const newItem: MenuItemModel & { disabled: boolean } = {
        id: RibbonItemId.NewDocument,
        text: localize(host.locale, 'New'),
        iconCss: 'e-icons e-plus',
        // A new presentation is made to be edited, so the item needs the editing feature.
        disabled: host.hasEditingModule !== true
    };
    const items: MenuItemModel[] = [
        newItem,
        { id: RibbonItemId.OpenDevice, text: localize(host.locale, 'Open'), iconCss: 'e-icons e-folder-open' }
    ];
    if (host.enableDownload === true) {
        items.push({
            id: RibbonItemId.Download,
            text: localize(host.locale, 'Export'),
            iconCss: 'e-icons e-export',
            items: EXPORT_FORMATS.map((format: { extension: string; text: string }): MenuItemModel => ({
                id: EXPORT_FORMAT_ID_PREFIX + format.extension,
                text: format.text
            }))
        });
    }
    if (host.enablePrint === true && host.hasPrintModule === true) {
        items.push({
            id: RibbonItemId.PrintAll,
            text: localize(host.locale, 'Print'),
            iconCss: 'e-icons e-print'
        });
    }
    return items;
}

/**
 * Builds the EJ2 Ribbon `fileMenu` settings and routes selections to the host.
 *
 * @param {RibbonHost} host - Editor ribbon host
 * @param {FileMenuActions} actions - Actions owned by the ribbon
 * @returns {FileMenuSettingsModel} File menu settings
 * @private
 */
export function buildFileMenu(
    host: RibbonHost,
    actions: FileMenuActions
): FileMenuSettingsModel {
    return {
        visible: true,
        text: localize(host.locale, 'File'),
        menuItems: buildFileMenuItems(host),
        // The ribbon copies only some fields of each item (not `disabled`), so New is disabled here, from the live host state.
        beforeItemRender: (args: { element?: HTMLElement; item?: { id?: string } }): void => {
            if (args && args.element && args.item && args.item.id === RibbonItemId.NewDocument && host.hasEditingModule !== true) {
                args.element.classList.add('e-disabled');
                args.element.setAttribute('aria-disabled', 'true');
            }
        },
        select: (args: { item?: { id?: string } }): void => {
            const id: string | undefined = args && args.item ? args.item.id : undefined;
            if (id && id.indexOf(EXPORT_FORMAT_ID_PREFIX) === 0) {
                const extension: string = id.slice(EXPORT_FORMAT_ID_PREFIX.length);
                const known: boolean = EXPORT_FORMATS.some((format: { extension: string }): boolean => format.extension === extension);
                if (known && host.enableDownload === true) {
                    host.download(extension);
                }
                return;
            }
            switch (id) {
                case RibbonItemId.NewDocument:
                    if (host.hasEditingModule === true && typeof host.newPresentation === 'function') {
                        host.newPresentation();
                    }
                    break;
                case RibbonItemId.OpenDevice:
                    actions.openDevice();
                    break;
                case RibbonItemId.PrintAll:
                    if (host.enablePrint === true && host.hasPrintModule === true) {
                        host.print();
                    }
                    break;
                default:
                    break;
            }
        }
    };
}
