/**
 * Insert tab and Undo group model builders for the editor ribbon.
 *
 * @module @syncfusion/ej2-pptxeditor/ribbon/insert-tab
 *
 * Both are always built; while editing is off (`RibbonHost.hasEditingModule` is not `true`) their items are disabled.
 */

import {
    RibbonGroupModel,
    RibbonItemModel,
    RibbonItemSize,
    RibbonItemType,
    RibbonTabModel
} from '@syncfusion/ej2-ribbon';
import { RibbonGroupId, RibbonItemId, RibbonTabId } from './types';
import { RibbonHost } from './ribbon-host';
import { applyMobileIconOnly } from './home-tab';
import { localize } from '../localization/localization';
import { findPreset, ShapePreset } from '../editing/shapes/preset-list';
import { buildShapesGallery, fitShapesPopup, focusShapesGallery } from './shapes-gallery';
import { buildTableGrid, focusTableGrid } from './table-grid';
import { LayoutEntry, SLIDE_LAYOUTS } from '../editing/slides/layout-list';

/**
 * Runs the choice made in a Shapes drop-down.
 *
 * @param {RibbonHost} host - Editor ribbon host
 * @param {string} presetId - Id of the shape picked
 * @returns {void}
 */
function chooseShape(host: RibbonHost, presetId: string): void {
    const preset: ShapePreset | undefined = findPreset(presetId);
    if (preset && preset.kind === 'textbox' && typeof host.insertTextBox === 'function') {
        host.insertTextBox();
    } else if (preset && typeof host.insertShape === 'function') {
        host.insertShape(presetId);
    }
}

/**
 * Closes the Shapes drop-down after a pick.
 *
 * @param {string} itemId - Ribbon item id (the id of the drop-down button)
 * @returns {void}
 * @private
 */
export function closeShapesDropDown(itemId: string): void {
    const button: HTMLElement | null = document.getElementById(itemId);
    const holder: { [key: string]: Array<{ toggle?: () => void; }> | undefined } =
        button ? button as unknown as { [key: string]: Array<{ toggle?: () => void; }> | undefined } : {};
    const instances: Array<{ toggle?: () => void; }> | undefined = holder['ej2_instances'];
    const instance: { toggle?: () => void; } | undefined = instances ? instances[0] : undefined;
    const popup: HTMLElement | null = document.getElementById(itemId + '-popup');
    if (instance && typeof instance.toggle === 'function' && popup && popup.classList.contains('e-popup-open')) {
        instance.toggle();
    }
}

/**
 * Builds a Shapes drop-down item: a gallery of every predefined shape (the panel of PowerPoint's Insert > Shapes).
 *
 * @param {RibbonHost} host - Editor ribbon host
 * @param {string} itemId - Ribbon item id
 * @returns {RibbonItemModel} Item model
 */
function shapesDropDown(host: RibbonHost, itemId: string): RibbonItemModel {
    const gallery: HTMLElement = buildShapesGallery(host, (presetId: string): void => {
        closeShapesDropDown(itemId);
        chooseShape(host, presetId);
    });
    return {
        id: itemId,
        type: RibbonItemType.DropDown,
        allowedSizes: RibbonItemSize.Large | RibbonItemSize.Medium | RibbonItemSize.Small,
        disabled: host.canInsertShapes !== true,
        dropDownSettings: {
            content: localize(host.locale, 'Shapes'),
            iconCss: 'e-icons e-shapes',
            cssClass: 'ej2-pptx-shapes-popup',
            target: gallery,
            open: (): void => {
                fitShapesPopup(gallery, host.element);
                focusShapesGallery(gallery);
            }
        },
        ribbonTooltipSettings: { title: localize(host.locale, 'ShapesTooltip') }
    };
}

/**
 * Builds the Home Drawing group: the same Shapes drop-down as Insert.
 *
 * @param {RibbonHost} host - Editor ribbon host
 * @returns {RibbonGroupModel} Group model
 * @private
 */
export function buildDrawingGroup(host: RibbonHost): RibbonGroupModel {
    return {
        id: RibbonGroupId.Drawing,
        header: localize(host.locale, 'ShapesGroup'),
        isCollapsible: true,
        collections: [{ items: [shapesDropDown(host, RibbonItemId.ShapesHome)] }]
    };
}

/**
 * Builds the Slides group: New Slide (adds a slide after the current one with the default layout) and a drop-down of the nine
 * layouts, each drawn as a small preview.
 *
 * @param {RibbonHost} host - Editor ribbon host
 * @param {boolean} home - True for the Home tab (item and group ids differ per tab)
 * @returns {RibbonGroupModel} Group model
 * @private
 */
export function buildSlidesGroup(host: RibbonHost, home: boolean): RibbonGroupModel {
    return {
        id: home ? RibbonGroupId.Slides : RibbonGroupId.Slides + '-insert',
        header: localize(host.locale, 'SlidesGroup'),
        isCollapsible: true,
        collections: [{
            items: [{
                id: home ? RibbonItemId.NewSlideHome : RibbonItemId.NewSlide,
                type: RibbonItemType.SplitButton,
                allowedSizes: RibbonItemSize.Large | RibbonItemSize.Medium | RibbonItemSize.Small,
                disabled: host.canInsertShapes !== true,
                splitButtonSettings: {
                    content: localize(host.locale, 'NewSlide'),
                    iconCss: 'e-icons e-ribbon-icon-pptx pptx-icon-new-slide',
                    items: SLIDE_LAYOUTS.map((layout: LayoutEntry): { id: string; text: string; iconCss: string } => ({
                        id: RibbonItemId.NewSlideLayoutPrefix + layout.id,
                        text: localize(host.locale, layout.labelKey),
                        iconCss: 'e-icons e-ribbon-icon-pptx ' + layout.iconCss
                    })),
                    click: (): void => {
                        if (typeof host.newSlide === 'function') {
                            host.newSlide();
                        }
                    },
                    select: (args: { item?: { id?: string } }): void => {
                        const id: string = args && args.item && args.item.id ? args.item.id : '';
                        if (id.indexOf(RibbonItemId.NewSlideLayoutPrefix) === 0 && typeof host.newSlide === 'function') {
                            host.newSlide(id.slice(RibbonItemId.NewSlideLayoutPrefix.length));
                        }
                    }
                },
                ribbonTooltipSettings: { title: localize(host.locale, 'NewSlideTooltip') + ' (Ctrl+M)' }
            }]
        }]
    };
}

/**
 * Builds the Images group: a Pictures drop-down (This Device).
 *
 * @param {RibbonHost} host - Editor ribbon host
 * @returns {RibbonGroupModel} Group model
 * @private
 */
export function buildImagesGroup(host: RibbonHost): RibbonGroupModel {
    return {
        id: RibbonGroupId.Images,
        header: localize(host.locale, 'ImagesGroup'),
        isCollapsible: true,
        collections: [{
            items: [{
                id: RibbonItemId.Pictures,
                type: RibbonItemType.DropDown,
                allowedSizes: RibbonItemSize.Large | RibbonItemSize.Medium | RibbonItemSize.Small,
                disabled: host.canInsertShapes !== true,
                dropDownSettings: {
                    content: localize(host.locale, 'Pictures'),
                    iconCss: 'e-icons e-image',
                    items: [{ id: RibbonItemId.PicturesDevice, text: localize(host.locale, 'ThisDevice'), iconCss: 'e-icons e-image' }],
                    select: (args: { item?: { id?: string } }): void => {
                        if (args && args.item && args.item.id === RibbonItemId.PicturesDevice && typeof host.pickPicture === 'function') {
                            host.pickPicture();
                        }
                    }
                },
                ribbonTooltipSettings: { title: localize(host.locale, 'PicturesTooltip') }
            }]
        }]
    };
}

/**
 * Builds the Text group, as PowerPoint's Insert tab has it: a Text Box button and a Table drop-down with a size grid.
 *
 * @param {RibbonHost} host - Editor ribbon host
 * @returns {RibbonGroupModel} Group model
 * @private
 */
export function buildTextGroup(host: RibbonHost): RibbonGroupModel {
    const tableGrid: HTMLElement = buildTableGrid({
        locale: host.locale,
        choose: (rows: number, columns: number): void => {
            closeShapesDropDown(RibbonItemId.Table);
            if (typeof host.insertTable === 'function') {
                host.insertTable(rows, columns);
            }
        }
    });
    return {
        id: RibbonGroupId.Text,
        header: localize(host.locale, 'TextGroup'),
        isCollapsible: true,
        collections: [{
            items: [{
                id: RibbonItemId.TextBox,
                type: RibbonItemType.Button,
                allowedSizes: RibbonItemSize.Large | RibbonItemSize.Medium | RibbonItemSize.Small,
                disabled: host.canInsertShapes !== true,
                buttonSettings: {
                    content: localize(host.locale, 'TextBox'),
                    iconCss: 'e-icons e-ribbon-icon-pptx pptx-icon-text-box',
                    clicked: (): void => {
                        if (typeof host.insertTextBox === 'function') {
                            host.insertTextBox();
                        }
                    }
                },
                ribbonTooltipSettings: { title: localize(host.locale, 'TextBoxTooltip') }
            }]
        }, {
            // A collection of its own, so that Classic lays the two large buttons side by side (items of one collection stack).
            items: [{
                id: RibbonItemId.Table,
                type: RibbonItemType.DropDown,
                allowedSizes: RibbonItemSize.Large | RibbonItemSize.Medium | RibbonItemSize.Small,
                disabled: host.canInsertShapes !== true,
                dropDownSettings: {
                    content: localize(host.locale, 'Table'),
                    iconCss: 'e-icons e-table',
                    cssClass: 'ej2-pptx-table-popup',
                    target: tableGrid,
                    open: (): void => focusTableGrid(tableGrid)
                },
                ribbonTooltipSettings: { title: localize(host.locale, 'TableTooltip') }
            }]
        }]
    };
}

/**
 * Builds the Illustrations group: a Shapes drop-down whose first entry is the Text Box.
 *
 * @param {RibbonHost} host - Editor ribbon host
 * @returns {RibbonGroupModel} Group model
 * @private
 */
export function buildIllustrationsGroup(host: RibbonHost): RibbonGroupModel {
    return {
        id: RibbonGroupId.Illustrations,
        header: localize(host.locale, 'Illustrations'),
        isCollapsible: true,
        collections: [{ items: [shapesDropDown(host, RibbonItemId.Shapes)] }]
    };
}

/**
 * Builds the complete Insert tab (Illustrations).
 *
 * @param {RibbonHost} host - Editor ribbon host
 * @returns {RibbonTabModel} Tab model
 * @private
 */
export function buildInsertTab(host: RibbonHost): RibbonTabModel {
    return applyMobileIconOnly({
        id: RibbonTabId.Insert,
        header: localize(host.locale, 'Insert'),
        groups: [buildSlidesGroup(host, false), buildTextGroup(host), buildImagesGroup(host), buildIllustrationsGroup(host)]
    }, host);
}

/**
 * Builds one Undo-group button.
 *
 * @param {RibbonHost} host - Editor ribbon host
 * @param {string} id - Item id
 * @param {string} labelKey - Localization key of the label
 * @param {string} tooltipKey - Localization key of the tooltip
 * @param {string} iconCss - Icon classes
 * @param {boolean} disabled - Initial disabled state
 * @param {Function} run - Click handler
 * @returns {RibbonItemModel} Item model
 */
function undoItem(
    host: RibbonHost, id: string, labelKey: string, tooltipKey: string, iconCss: string, disabled: boolean, run: () => void
): RibbonItemModel {
    return {
        id,
        type: RibbonItemType.Button,
        allowedSizes: RibbonItemSize.Small,
        disabled,
        buttonSettings: {
            content: localize(host.locale, labelKey),
            iconCss,
            clicked: (): void => {
                run();
            }
        },
        ribbonTooltipSettings: { title: localize(host.locale, tooltipKey) }
    };
}

/**
 * Builds the Undo group (Undo, Redo) shown on the Home tab while editing is enabled.
 *
 * @param {RibbonHost} host - Editor ribbon host
 * @returns {RibbonGroupModel} Group model
 * @private
 */
export function buildUndoGroup(host: RibbonHost): RibbonGroupModel {
    return {
        id: RibbonGroupId.Undo,
        header: localize(host.locale, 'UndoGroup'),
        isCollapsible: true,
        collections: [
            {
                items: [
                    undoItem(host, RibbonItemId.Undo, 'Undo', 'UndoTooltip', 'e-icons e-undo', host.canUndo !== true,
                             (): void => { host.undo(); }),
                    undoItem(host, RibbonItemId.Redo, 'Redo', 'RedoTooltip', 'e-icons e-redo', host.canRedo !== true,
                             (): void => { host.redo(); })
                ]
            }
        ]
    };
}
