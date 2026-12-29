/**
 * Home tab model builders for the editor ribbon.
 *
 * @module @syncfusion/ej2-pptxeditor/ribbon/home-tab
 */

import {
    RibbonItemModel,
    RibbonGroupModel,
    RibbonTabModel,
    RibbonItemType,
    RibbonItemSize,
    ItemOrientation,
    DisplayMode
} from '@syncfusion/ej2-ribbon';
import { RibbonGroupId, RibbonItemId, RibbonTabId } from './types';
import { RibbonHost } from './ribbon-host';
import { localize } from '../localization/localization';

/** Font families offered by the read-only Font group display. */
/**
 * @private
 */
export const HOME_FONT_FAMILIES: string[] = [
    'Algerian', 'Arial', 'Calibri', 'Cambria', 'Cambria Math', 'Candara', 'Courier New', 'Georgia', 'Impact', 'Segoe Print',
    'Segoe Script', 'Segoe UI', 'Symbol', 'Times New Roman', 'Verdana', 'Wingdings'
];

/** Family the Font group shows while no text is selected (PowerPoint's default body font). */
/**
 * @private
 */
export const DEFAULT_FONT_FAMILY: string = 'Calibri';

/** Size in points the Font group shows while no text is selected (PowerPoint's default body size). */
/**
 * @private
 */
export const DEFAULT_FONT_SIZE: string = '18';

/** Font sizes offered by the read-only Font group display. */
/**
 * @private
 */
export const HOME_FONT_SIZES: string[] = [
    '8', '9', '10', '11', '12', '14', '16', '18', '20', '22', '24', '26', '28', '32', '36', '40', '44', '48', '54', '60', '72', '96'
];

/**
 * Whether the viewport is phone-sized. Only then do Home groups get their own overflow
 * menu (as in the Document Editor); desktop group models are left exactly as before.
 *
 * @returns {boolean} True for small screens
 * @private
 */
export function isMobileViewport(): boolean {
    return typeof window !== 'undefined' && typeof window.matchMedia === 'function' &&
        window.matchMedia('(max-width: 767.98px)').matches;
}

/**
 * Phones using the Simplified layout show icon-only commands (names stay in the tooltips);
 * the Classic layout keeps its labels.
 *
 * @param {RibbonHost} host - Editor ribbon host
 * @returns {boolean} True when buttons should be icon-only
 * @private
 */
export function isMobileIconOnly(host: RibbonHost): boolean {
    return isMobileViewport() && host.ribbonLayout !== 'Classic';
}

/**
 * Forces button / drop-down items of a tab to the small (icon-only) size on phones in
 * Simplified layout. Desktop and Classic models are returned untouched.
 *
 * @param {RibbonTabModel} tab - Tab model
 * @param {RibbonHost} host - Editor ribbon host
 * @returns {RibbonTabModel} The same tab model
 * @private
 */
export function applyMobileIconOnly(tab: RibbonTabModel, host: RibbonHost): RibbonTabModel {
    if (!isMobileIconOnly(host)) {
        return tab;
    }
    (tab.groups || []).forEach((group: RibbonGroupModel): void => {
        (group.collections || []).forEach((collection: { items?: RibbonItemModel[] }): void => {
            (collection.items || []).forEach((item: RibbonItemModel): void => {
                if (item.type === RibbonItemType.Button || item.type === RibbonItemType.DropDown) {
                    item.allowedSizes = RibbonItemSize.Small;
                }
            });
        });
    });
    return tab;
}

/**
 * Builds a Home button item.
 *
 * @param {string} id - Stable item id
 * @param {string} content - Button label
 * @param {string} iconCss - Icon classes
 * @param {string} tooltip - Tooltip including keyboard shortcut hint
 * @param {Function} onClick - Click handler
 * @param {boolean} disabled - Initial disabled state
 * @returns {RibbonItemModel} Ribbon item model
 */
function homeButtonItem(
    id: string,
    content: string,
    iconCss: string,
    tooltip: string,
    onClick: () => void,
    disabled: boolean = false
): RibbonItemModel {
    return {
        id,
        type: RibbonItemType.Button,
        allowedSizes: RibbonItemSize.Large | RibbonItemSize.Medium | RibbonItemSize.Small,
        disabled,
        buttonSettings: {
            content,
            iconCss,
            clicked: (): void => {
                onClick();
            }
        },
        ribbonTooltipSettings: {
            title: tooltip
        }
    };
}

/**
 * Builds a read-only combo box that only displays the current font value.
 *
 * @param {string} id - Item id
 * @param {string[]} data - Offered values
 * @param {string} value - Displayed value
 * @param {string} width - CSS width
 * @param {string} label - Accessible label
 * @returns {RibbonItemModel} Ribbon item model
 */
function fontComboItem(
    id: string,
    data: string[],
    value: string,
    width: string,
    label: string
): RibbonItemModel {
    return {
        id,
        type: RibbonItemType.ComboBox,
        allowedSizes: RibbonItemSize.Medium,
        comboBoxSettings: {
            dataSource: data,
            value,
            width,
            allowFiltering: false,
            showClearButton: false,
            cssClass: 'ej2-pptx-ribbon-font-combo',
            // Status indicator only: never open the list or accept a change.
            beforeOpen: (args: { cancel?: boolean }): void => {
                args.cancel = true;
            },
            // `readonly` (not just aria) stops typing and the drop-down; the value is
            // driven only by the slide text selection (status indicator). `tabindex=-1`
            // keeps it out of the tab order so no text caret ever shows in it.
            htmlAttributes: { 'aria-label': label, 'aria-readonly': 'true', readonly: 'true', tabindex: '-1' }
        }
    };
}

/**
 * Builds a read-only character-format indicator button (B / I / U / S).
 *
 * @param {string} id - Item id
 * @param {string} content - Glyph label
 * @param {string} tooltip - Tooltip / aria label
 * @param {string} cssClass - Format modifier class
 * @param {boolean} pressed - Whether the format is shown as active
 * @param {boolean} iconOnly - Show the glyph only (compact layouts)
 * @returns {RibbonItemModel} Ribbon item model
 */
function fontFormatItem(
    id: string,
    content: string,
    tooltip: string,
    cssClass: string,
    pressed: boolean,
    iconOnly: boolean = false
): RibbonItemModel {
    return {
        id,
        type: RibbonItemType.Button,
        allowedSizes: RibbonItemSize.Small,
        // Phones: B / I / U / S live in the group's "..." menu; the glyph is drawn by CSS, so the
        // text label is dropped there (otherwise it renders next to the glyph, twice).
        ...(iconOnly ? { displayOptions: DisplayMode.Overflow } : {}),
        buttonSettings: {
            content: iconOnly ? '' : content,
            cssClass: 'ej2-pptx-ribbon-format ' + cssClass + (pressed ? ' ej2-pptx-ribbon-format--on' : ''),
            htmlAttributes: {
                'aria-label': tooltip,
                'aria-pressed': pressed ? 'true' : 'false',
                'aria-readonly': 'true',
                tabindex: '-1'
            }
        },
        ribbonTooltipSettings: { title: tooltip }
    };
}

/**
 * Builds the Clipboard group (Copy).
 *
 * @param {RibbonHost} host - Editor ribbon host
 * @returns {RibbonGroupModel} Group model
 * @private
 */
export function buildClipboardGroup(host: RibbonHost): RibbonGroupModel {
    const copyDisabled: boolean = host.enableCopy === false;
    const editing: boolean = host.hasEditingModule === true;
    const copyItem: RibbonItemModel = homeButtonItem(
        RibbonItemId.Copy,
        localize(host.locale, 'Copy'),
        'e-icons e-copy',
        localize(host.locale, 'CopyTooltip'),
        (): void => {
            host.copySelection();
        },
        copyDisabled
    );
    {
        // Paste, Cut and Copy always show; Paste and Cut are disabled while editing is off.
        const pasteItem: RibbonItemModel = homeButtonItem(
            RibbonItemId.Paste, localize(host.locale, 'Paste'), 'e-icons e-paste', localize(host.locale, 'PasteTooltip'),
            (): void => { if (editing && host.pasteFromClipboard) { host.pasteFromClipboard(); } },
            !editing || host.canInsertShapes !== true);
        const cutItem: RibbonItemModel = homeButtonItem(
            RibbonItemId.Cut, localize(host.locale, 'Cut'), 'e-icons e-cut', localize(host.locale, 'CutTooltip'),
            (): void => { if (editing && host.cutSelection) { host.cutSelection(); } }, !editing || (host.canCutEditing !== undefined ? host.canCutEditing : host.canCopyEditing) !== true);
        if (editing && copyItem.disabled !== undefined) {
            copyItem.disabled = host.canCopyEditing !== true;
        }
        // As in the reference ribbon: Paste is the large item (icon only on the single line), Cut and Copy are icon-only.
        pasteItem.allowedSizes = RibbonItemSize.Large | RibbonItemSize.Small;
        cutItem.allowedSizes = RibbonItemSize.Small;
        copyItem.allowedSizes = RibbonItemSize.Small;
        return {
            id: RibbonGroupId.Clipboard,
            header: localize(host.locale, 'Clipboard'),
            isCollapsible: true,
            ...(isMobileViewport() ? { enableGroupOverflow: true, overflowHeader: localize(host.locale, 'Clipboard') } : {}),
            collections: [{ items: [pasteItem] }, { items: [cutItem, copyItem] }]
        };
    }
}

/**
 * Builds the read-only Font group: family, size, B / I / U / S indicators and
 * the "Read-only" lock label (simplified layout only). The controls are status
 * indicators only; the ribbon fills them from the selected slide text.
 *
 * @param {RibbonHost} [host] - Editor ribbon host (supplies the locale)
 * @returns {RibbonGroupModel} Group model
 * @private
 */
export function buildFontGroup(host?: RibbonHost): RibbonGroupModel {
    const locale: string | undefined = host ? host.locale : undefined;
    // Phones in Simplified layout move B / I / U / S into the group menu; Classic keeps them inline.
    const iconOnly: boolean = !!host && isMobileIconOnly(host);
    const readOnly: RibbonItemModel = {
        id: RibbonItemId.FontReadOnly,
        type: RibbonItemType.Button,
        allowedSizes: RibbonItemSize.Small,
        displayOptions: iconOnly ? DisplayMode.Overflow : DisplayMode.Simplified,
        disabled: true,
        buttonSettings: { content: localize(locale, 'ReadOnly'), iconCss: 'e-icons e-lock' }
    };
    return {
        id: RibbonGroupId.Font,
        // Classic shows the group header (lock + label) under the rows; the header is HTML.
        header: '<span class="e-icons e-lock ej2-pptx-ribbon-group-lock" aria-hidden="true"></span>' +
            localize(locale, 'FontReadOnly'),
        isCollapsible: true,
        ...(iconOnly ? { overflowHeader: localize(locale, 'FontReadOnly') } : {}),
        orientation: ItemOrientation.Row,
        collections: [
            {
                items: [
                    fontComboItem(RibbonItemId.FontFamily, HOME_FONT_FAMILIES, DEFAULT_FONT_FAMILY, isMobileViewport() ? '120px' : '150px', 'Font family'),
                    fontComboItem(RibbonItemId.FontSize, HOME_FONT_SIZES, DEFAULT_FONT_SIZE, isMobileViewport() ? '56px' : '64px', 'Font size')
                ]
            },
            {
                items: [
                    fontFormatItem(RibbonItemId.FontBold, 'B', localize(locale, 'Bold'), 'ej2-pptx-ribbon-format--b', false, iconOnly),
                    fontFormatItem(RibbonItemId.FontItalic, 'I', localize(locale, 'Italic'), 'ej2-pptx-ribbon-format--i', false, iconOnly),
                    fontFormatItem(RibbonItemId.FontUnderline, 'U', localize(locale, 'Underline'), 'ej2-pptx-ribbon-format--u', false, iconOnly),
                    fontFormatItem(RibbonItemId.FontStrikethrough, 'S', localize(locale, 'Strikethrough'), 'ej2-pptx-ribbon-format--s', false, iconOnly),
                    readOnly
                ]
            }
        ]
    };
}

/**
 * Builds the complete Home tab model.
 *
 * @param {RibbonHost} host - Editor ribbon host
 * @returns {RibbonTabModel} Tab model
 * @private
 */
export function buildHomeTab(host: RibbonHost): RibbonTabModel {
    return applyMobileIconOnly({
        id: RibbonTabId.Home,
        header: localize(host.locale, 'Home'),
        groups: [
            buildClipboardGroup(host),
            buildFontGroup(host)
        ]
    }, host);
}
