/**
 * Font and Paragraph groups of the Home tab while editing is enabled (plan groups 8 and 9).
 *
 * @module @syncfusion/ej2-pptxeditor/ribbon/format-groups
 *
 * They replace the read-only Font group of the viewer: every control applies to the selection through the host, and the
 * ribbon shows the selection's effective formatting (see `EditorRibbon.syncEditingFormat`).
 */

import {
    DisplayMode, ItemOrientation, RibbonGroupModel, RibbonComboBoxSettingsModel, RibbonItemModel, RibbonItemSize, RibbonItemType
} from '@syncfusion/ej2-ribbon';
import { ColorPickerMode, ColorPickerEventArgs } from '@syncfusion/ej2-inputs';
import { RibbonGroupId, RibbonItemId } from './types';
import { RibbonHost } from './ribbon-host';
import { DEFAULT_FONT_FAMILY, DEFAULT_FONT_SIZE, HOME_FONT_FAMILIES, HOME_FONT_SIZES, isMobileViewport } from './home-tab';
import { buildListGallery, focusListGallery, markSelected } from './list-gallery';
import { closeShapesDropDown } from './insert-tab';
import { localize } from '../localization/localization';
import { ColorProp, FormatProps, ParagraphProps } from '../editing/commands/format-commands';
import { FONT_SIZE_STEPS, nextFontSize } from '../editing/formatting/font-steps';

export { FONT_SIZE_STEPS, nextFontSize };

/**
 * Colour shown under the Font Color icon when the selection has no single colour.
 *
 * @private
 */
export const DEFAULT_FONT_COLOR_INDICATOR: string = '#000000';

/** True while the picker is being updated from the selection, so that update is not applied back to the text. */
let syncingFontColor: boolean = false;

/** Minimal ColorPicker shape used to read and set its value. */
interface ColorPickerLike {
    value: string;
    isDestroyed?: boolean;
    dataBind(): void;
}

/**
 * Shows a colour on the Font Color button: the picker's own preview strip under the icon takes the colour.
 *
 * @param {ParentNode} root - Editor root holding the ribbon
 * @param {string} hex - Colour as `#RRGGBB`
 * @returns {void}
 * @private
 */
export function setFontColorIndicator(root: ParentNode, hex: string): void {
    const field: (Element & { ej2_instances?: ColorPickerLike[] }) | null = root.querySelector('#' + RibbonItemId.FontColor);
    const picker: ColorPickerLike | undefined = field && field.ej2_instances ? field.ej2_instances[0] : undefined;
    if (!picker || picker.isDestroyed || (picker.value || '').slice(0, 7).toUpperCase() === hex.toUpperCase()) {
        return;
    }
    syncingFontColor = true;
    try {
        picker.value = hex;
        picker.dataBind();
    } finally {
        syncingFontColor = false;
    }
}

/** One entry of the colour menu. @private */
export interface ColorChoice {
    /** Menu item id suffix. */
    readonly key: string;
    /** Localization key of its name. */
    readonly nameKey: string;
    /** The colour to apply (null clears to automatic). */
    readonly color: ColorProp | null;
    /** Display colour of the swatch when it is not a theme colour. */
    readonly swatch: string;
}

const THEME_COLORS: Array<[string, string, string]> = [
    ['tx1', 'ColorText1', '#000000'], ['bg1', 'ColorBackground1', '#FFFFFF'], ['tx2', 'ColorText2', '#44546A'],
    ['bg2', 'ColorBackground2', '#E7E6E6'], ['accent1', 'ColorAccent1', '#4472C4'], ['accent2', 'ColorAccent2', '#ED7D31'],
    ['accent3', 'ColorAccent3', '#A5A5A5'], ['accent4', 'ColorAccent4', '#FFC000'], ['accent5', 'ColorAccent5', '#5B9BD5'],
    ['accent6', 'ColorAccent6', '#70AD47']
];

const STANDARD_COLORS: Array<[string, string, string]> = [
    ['C00000', 'ColorDarkRed', '#C00000'], ['FF0000', 'ColorRed', '#FF0000'], ['FFC000', 'ColorOrange', '#FFC000'],
    ['FFFF00', 'ColorYellow', '#FFFF00'], ['92D050', 'ColorLightGreen', '#92D050'], ['00B050', 'ColorGreen', '#00B050'],
    ['00B0F0', 'ColorLightBlue', '#00B0F0'], ['0070C0', 'ColorBlue', '#0070C0'], ['002060', 'ColorDarkBlue', '#002060'],
    ['7030A0', 'ColorPurple', '#7030A0']
];

/**
 * The colours of the Font Color menu: theme colours (kept as theme references), standard colours, and Automatic.
 *
 * @returns {Array.<ColorChoice>} Choices in menu order
 * @private
 */
export function colorChoices(): ColorChoice[] {
    const out: ColorChoice[] = [{ key: 'automatic', nameKey: 'ColorAutomatic', color: null, swatch: '#000000' }];
    THEME_COLORS.forEach((c: [string, string, string]): void => {
        out.push({ key: 'theme-' + c[0], nameKey: c[1], color: { kind: 'theme', theme: c[0] }, swatch: c[2] });
    });
    STANDARD_COLORS.forEach((c: [string, string, string]): void => {
        out.push({ key: 'rgb-' + c[0], nameKey: c[1], color: { kind: 'rgb', rgb: '#' + c[0] }, swatch: c[2] });
    });
    return out;
}

/** Shade rows under the theme colours, as PowerPoint offers them: lighter 80 / 60 / 40 %, darker 25 / 50 %. */
const THEME_SHADES: ReadonlyArray<[number, number]> = [[20, 80], [40, 60], [60, 40], [75, 0], [50, 0]];

/**
 * A colour with luminance modulated the way `lumMod` / `lumOff` (percent) do, for the swatch only.
 *
 * @param {string} hex - `#RRGGBB`
 * @param {number} lumMod - Luminance multiplier in percent
 * @param {number} lumOff - Luminance offset in percent
 * @returns {string} `#RRGGBB`
 * @private
 */
export function shadeHex(hex: string, lumMod: number, lumOff: number): string {
    const r: number = parseInt(hex.slice(1, 3), 16) / 255;
    const g: number = parseInt(hex.slice(3, 5), 16) / 255;
    const b: number = parseInt(hex.slice(5, 7), 16) / 255;
    const max: number = Math.max(r, g, b);
    const min: number = Math.min(r, g, b);
    const l: number = (max + min) / 2;
    const d: number = max - min;
    let h: number = 0;
    let sat: number = 0;
    if (d > 0) {
        sat = d / (1 - Math.abs(2 * l - 1));
        h = max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
    }
    const nl: number = Math.min(1, Math.max(0, l * lumMod / 100 + lumOff / 100));
    const c: number = (1 - Math.abs(2 * nl - 1)) * sat;
    const x: number = c * (1 - Math.abs(h % 2 - 1));
    const m: number = nl - c / 2;
    const sector: number[][] = [[c, x, 0], [x, c, 0], [0, c, x], [0, x, c], [x, 0, c], [c, 0, x]];
    const rgb: number[] = sector[Math.min(5, Math.floor(h))];
    return '#' + rgb.map((v: number): string => ('0' + Math.round((v + m) * 255).toString(16)).slice(-2)).join('').toUpperCase();
}

/** The Font Color palette: hex values for the picker and the colour each one stands for. @private */
export interface ColorPalette {
    /** Theme colour columns, row by row (ten base colours, then each shade row). */
    readonly theme: string[];
    /** Standard colours. */
    readonly standard: string[];
    /** Colour applied for a picked hex (a theme reference for theme colours and their shades). */
    readonly lookup: { [hex: string]: ColorProp };
}

/**
 * Builds the picker palette: theme colours with shades (kept as theme references) and the standard colours.
 *
 * @returns {ColorPalette} The palette
 * @private
 */
export function buildColorPalette(): ColorPalette {
    const theme: string[] = [];
    const lookup: { [hex: string]: ColorProp } = {};
    const add: (hex: string, color: ColorProp) => void = (hex: string, color: ColorProp): void => {
        if (!lookup[hex]) { lookup[hex] = color; }
    };
    THEME_COLORS.forEach((c: [string, string, string]): void => {
        theme.push(c[2]);
        add(c[2], { kind: 'theme', theme: c[0] });
    });
    THEME_SHADES.forEach((shade: [number, number]): void => {
        THEME_COLORS.forEach((c: [string, string, string]): void => {
            const hex: string = shadeHex(c[2], shade[0], shade[1]);
            theme.push(hex);
            add(hex, { kind: 'theme', theme: c[0], lumMod: shade[0] * 1000, ...(shade[1] ? { lumOff: shade[1] * 1000 } : {}) });
        });
    });
    const standard: string[] = STANDARD_COLORS.map((c: [string, string, string]): string => c[2]);
    STANDARD_COLORS.forEach((c: [string, string, string]): void => add(c[2], { kind: 'rgb', rgb: '#' + c[0] }));
    return { theme, standard, lookup };
}

/**
 * Builds the editable family or size combo box.
 *
 * @param {string} id - Item id
 * @param {string[]} data - Offered values
 * @param {string} value - Value shown while nothing is selected
 * @param {string} width - CSS width
 * @param {string} label - Accessible label
 * @param {Function} onChange - Called with the chosen or typed value
 * @returns {RibbonItemModel} Item model
 */
function editableCombo(
    id: string, data: string[], value: string, width: string, label: string, onChange: (value: string) => void
): RibbonItemModel {
    // `allowCustom` is a ComboBox property missing from the pinned RibbonComboBoxSettingsModel typings.
    const comboBoxSettings: RibbonComboBoxSettingsModel & { allowCustom: boolean } = {
        dataSource: data,
        value,
        width,
        popupHeight: '250px',
        // The list is wider than the narrow box, so sizes and long family names are never cut off.
        popupWidth: parseInt(width, 10) < 100 ? '84px' : '180px',
        allowFiltering: false,
        allowCustom: true,
        showClearButton: false,
        cssClass: 'ej2-pptx-ribbon-font-combo ej2-pptx-ribbon-font-combo--editable',
        htmlAttributes: { 'aria-label': label },
        change: (args: { value?: string | number | null; isInteracted?: boolean }): void => {
            if (args && args.isInteracted && args.value !== null && args.value !== undefined && String(args.value).length > 0) {
                onChange(String(args.value));
            }
        }
    };
    return { id, type: RibbonItemType.ComboBox, allowedSizes: RibbonItemSize.Medium, comboBoxSettings };
}

/**
 * Builds a character-format toggle (B / I / U / S).
 *
 * @param {string} id - Item id
 * @param {string} glyph - Letter shown
 * @param {string} tooltip - Tooltip and aria label
 * @param {string} cssClass - Format modifier class
 * @param {boolean} iconOnly - Phones keep the glyph in the overflow menu
 * @param {Function} onClick - Click handler
 * @returns {RibbonItemModel} Item model
 */
function formatToggle(
    id: string, glyph: string, tooltip: string, cssClass: string, iconOnly: boolean, onClick: () => void
): RibbonItemModel {
    return {
        id,
        type: RibbonItemType.Button,
        allowedSizes: RibbonItemSize.Small,
        ...(iconOnly ? { displayOptions: DisplayMode.Overflow } : {}),
        buttonSettings: {
            content: iconOnly ? '' : glyph,
            cssClass: 'ej2-pptx-ribbon-format ej2-pptx-ribbon-format--live ' + cssClass,
            htmlAttributes: { 'aria-label': tooltip, 'aria-pressed': 'false' },
            clicked: onClick
        },
        ribbonTooltipSettings: { title: tooltip }
    };
}

/**
 * A plain icon button.
 *
 * @param {string} id - Item id
 * @param {string} iconCss - Icon classes
 * @param {string} tooltip - Tooltip and label
 * @param {Function} onClick - Click handler
 * @returns {RibbonItemModel} Item model
 */
function iconButton(id: string, iconCss: string, tooltip: string, onClick: () => void): RibbonItemModel {
    return {
        id,
        type: RibbonItemType.Button,
        allowedSizes: RibbonItemSize.Small,
        buttonSettings: { content: '', iconCss, clicked: onClick, htmlAttributes: { 'aria-label': tooltip } },
        ribbonTooltipSettings: { title: tooltip }
    };
}

/**
 * The colour picker options shared by the ribbon Font Color item and the Font dialog.
 */
export interface FontColorPickerSettings {
    /** Accessible name and tooltip attributes of the picker button. */
    htmlAttributes: { [key: string]: string };
    /** The initial colour. */
    value: string;
    /** CSS class of the picker. */
    cssClass: string;
    /** Palette or Picker mode. */
    mode: ColorPickerMode;
    /** Whether Apply and Cancel buttons are shown. */
    showButtons: boolean;
    /** Whether the opacity slider is shown. */
    enableOpacity: boolean;
    /** Raised once the picker is created. */
    created: (this: { element: HTMLElement }) => void;
    /** Raised when the user picks a colour. */
    change: (args: ColorPickerEventArgs) => void;
}

/**
 * Settings of the Font Color picker, shared by the ribbon and the Font dialog.
 *
 * @param {string | undefined} locale - Locale
 * @param {Function} onPick - Called with the chosen colour (a theme reference when it is a palette colour)
 * @returns {FontColorPickerSettings} The picker settings
 * @private
 */
export function fontColorPickerSettings(locale: string | undefined, onPick: (color: ColorProp) => void): FontColorPickerSettings {
    const palette: ColorPalette = buildColorPalette();
    return {
        htmlAttributes: { 'aria-label': localize(locale, 'FontColorTooltip') },
        value: DEFAULT_FONT_COLOR_INDICATOR,
        cssClass: 'ej2-pptx-font-color-picker',
        mode: 'Palette',
        showButtons: false,
        enableOpacity: false,
        created: function (this: { element: HTMLElement }): void {
            // The button shows the Font Color icon; the picker's preview strip underneath carries the colour.
            const wrapper: Element | null = this.element.closest('.e-colorpicker-wrapper') || this.element.parentElement;
            const button: Element | null = wrapper ? wrapper.querySelector('.e-split-colorpicker') : null;
            if (button) {
                button.classList.add('e-icons', 'e-font-color');
                button.setAttribute('aria-label', localize(locale, 'FontColorTooltip'));
            }
        },
        change: (args: ColorPickerEventArgs): void => {
            const hex: string = args && args.currentValue && args.currentValue.hex ? args.currentValue.hex.slice(0, 7).toUpperCase() : '';
            if (hex && !syncingFontColor) {
                onPick(palette.lookup[hex] || { kind: 'rgb', rgb: hex });
            }
        }
    };
}

/**
 * Builds the Home Font group for editing: family, size, grow/shrink, B/I/U/S and colour, all applying to the selection.
 *
 * @param {RibbonHost} host - Editor ribbon host
 * @returns {RibbonGroupModel} Group model
 * @private
 */
export function buildEditingFontGroup(host: RibbonHost): RibbonGroupModel {
    const locale: string | undefined = host.locale;
    const iconOnly: boolean = isMobileViewport();
    const apply: (props: FormatProps) => void = (props: FormatProps): void => {
        if (typeof host.applyFont === 'function') {
            host.applyFont(props);
        }
    };
    const state: () => ReturnType<NonNullable<RibbonHost['getFormatState']>> =
        (): ReturnType<NonNullable<RibbonHost['getFormatState']>> => host.getFormatState ? host.getFormatState() : undefined;
    const toggle: (key: 'bold' | 'italic' | 'underline' | 'strike') => void = (key: 'bold' | 'italic' | 'underline' | 'strike'): void => {
        const now: ReturnType<NonNullable<RibbonHost['getFormatState']>> = state();
        const on: boolean = !!now && now[key] === true;
        if (key === 'bold') { apply({ bold: !on }); }
        if (key === 'italic') { apply({ italic: !on }); }
        if (key === 'underline') { apply({ underline: on ? 'none' : 'sng' }); }
        if (key === 'strike') { apply({ strike: on ? 'noStrike' : 'sngStrike' }); }
    };
    const colorItem: RibbonItemModel = {
        id: RibbonItemId.FontColor,
        type: RibbonItemType.ColorPicker,
        allowedSizes: RibbonItemSize.Small,
        colorPickerSettings: {
            ...fontColorPickerSettings(locale, (color: ColorProp): void => apply({ color })),
            label: localize(locale, 'FontColorTooltip')
        },
        ribbonTooltipSettings: { title: localize(locale, 'FontColorTooltip') }
    };
    return {
        id: RibbonGroupId.Font,
        header: localize(locale, 'FontGroup'),
        isCollapsible: true,
        ...(iconOnly ? { overflowHeader: localize(locale, 'FontGroup') } : {}),
        orientation: ItemOrientation.Row,
        collections: [
            {
                items: [
                    editableCombo(RibbonItemId.FontFamily, HOME_FONT_FAMILIES, DEFAULT_FONT_FAMILY, iconOnly ? '120px' : '132px', localize(locale, 'FontFamilyLabel'),
                                  (value: string): void => apply({ fontName: value })),
                    editableCombo(RibbonItemId.FontSize, HOME_FONT_SIZES, DEFAULT_FONT_SIZE, '56px', localize(locale, 'FontSizeLabel'),
                                  (value: string): void => {
                                      const size: number = parseFloat(value);
                                      if (isFinite(size) && size >= 1 && size <= 4000) { apply({ fontSize: size }); }
                                  }),
                    iconButton(RibbonItemId.FontGrow, 'e-icons e-increase-fontsize', localize(locale, 'FontGrowTooltip') + ' (Ctrl+Shift+>)', (): void => {
                        apply({ fontSizeStep: 1 });
                    }),
                    iconButton(RibbonItemId.FontShrink, 'e-icons e-decrease-fontsize', localize(locale, 'FontShrinkTooltip') + ' (Ctrl+Shift+<)', (): void => {
                        apply({ fontSizeStep: -1 });
                    })
                ]
            },
            {
                items: [
                    formatToggle(RibbonItemId.FontBold, 'B', localize(locale, 'Bold') + ' (Ctrl+B)', 'ej2-pptx-ribbon-format--b', iconOnly, (): void => toggle('bold')),
                    formatToggle(RibbonItemId.FontItalic, 'I', localize(locale, 'Italic') + ' (Ctrl+I)', 'ej2-pptx-ribbon-format--i', iconOnly, (): void => toggle('italic')),
                    formatToggle(RibbonItemId.FontUnderline, 'U', localize(locale, 'Underline') + ' (Ctrl+U)', 'ej2-pptx-ribbon-format--u', iconOnly, (): void => toggle('underline')),
                    formatToggle(RibbonItemId.FontStrikethrough, 'S', localize(locale, 'Strikethrough'), 'ej2-pptx-ribbon-format--s', iconOnly, (): void => toggle('strike')),
                    colorItem
                ]
            }
        ]
    };
}

/** Bullet characters of the Bullets menu. @private */
export const BULLET_CHOICES: ReadonlyArray<[string, string, string]> = [
    ['none', 'BulletNone', ''], ['round', 'BulletRound', '•'], ['hollow', 'BulletHollow', 'o'], ['square', 'BulletSquare', '▪'],
    ['arrow', 'BulletArrow', '➢'], ['check', 'BulletCheck', '✓']
];

/** Numbering styles of the Numbering menu. @private */
export const NUMBER_CHOICES: ReadonlyArray<[string, string, string]> = [
    ['none', 'NumberNone', ''], ['arabicPeriod', 'NumberArabic', '1.'], ['alphaLcPeriod', 'NumberAlphaLower', 'a.'],
    ['alphaUcPeriod', 'NumberAlphaUpper', 'A.'], ['romanLcPeriod', 'NumberRomanLower', 'i.'], ['romanUcPeriod', 'NumberRomanUpper', 'I.']
];

/**
 * Builds the Home Paragraph group: bullets, numbering, indent, alignment.
 *
 * @param {RibbonHost} host - Editor ribbon host
 * @returns {RibbonGroupModel} Group model
 * @private
 */
export function buildParagraphGroup(host: RibbonHost): RibbonGroupModel {
    const locale: string | undefined = host.locale;
    const apply: (props: ParagraphProps) => void = (props: ParagraphProps): void => {
        if (typeof host.applyParagraphFormat === 'function') {
            void host.applyParagraphFormat(props);
        }
    };
    const align: (id: string, icon: string, key: string, value: string) => RibbonItemModel =
        (id: string, icon: string, key: string, value: string): RibbonItemModel => {
            const item: RibbonItemModel = iconButton(id, icon, localize(locale, key), (): void => apply({ align: value }));
            if (item.buttonSettings) {
                item.buttonSettings.isToggle = false;
                item.buttonSettings.htmlAttributes = { 'aria-label': localize(locale, key), 'aria-pressed': 'false' };
            }
            return item;
        };
    const bulletKind: (kind: 'bullet' | 'number') => 'character' | 'numbered' = (kind: 'bullet' | 'number'): 'character' | 'numbered' =>
        kind === 'bullet' ? 'character' : 'numbered';
    const menu: (id: string, icon: string, tooltip: string, list: ReadonlyArray<[string, string, string]>, kind: 'bullet' | 'number') => RibbonItemModel =
        (id: string, icon: string, tooltip: string, list: ReadonlyArray<[string, string, string]>, kind: 'bullet' | 'number'): RibbonItemModel => {
            const gallery: HTMLElement = buildListGallery({
                locale,
                kind,
                choices: list,
                label: tooltip,
                choose: (chosen: string): void => {
                    closeShapesDropDown(id);
                    if (chosen === 'none') {
                        apply({ bullet: { kind: 'none' } });
                    } else if (kind === 'number') {
                        apply({ bullet: { kind: 'numbered', style: chosen } });
                    } else {
                        const entry: [string, string, string] | undefined =
                            list.filter((e: [string, string, string]): boolean => e[0] === chosen)[0];
                        if (entry) { apply({ bullet: { kind: 'character', character: entry[2] } }); }
                    }
                }
            });
            return {
                id,
                type: RibbonItemType.SplitButton,
                allowedSizes: RibbonItemSize.Small,
                splitButtonSettings: {
                    content: '',
                    iconCss: icon,
                    cssClass: 'ej2-pptx-list-popup',
                    target: gallery,
                    click: (): void => {
                        // The main button toggles the default list: off when this kind is on already.
                        const now: ReturnType<NonNullable<RibbonHost['getFormatState']>> = host.getFormatState ? host.getFormatState() : undefined;
                        const on: boolean = !!now && now.bullet === bulletKind(kind);
                        apply({ bullet: on ? { kind: 'none' } : kind === 'bullet' ?
                            { kind: 'character', character: '•' } : { kind: 'numbered', style: 'arabicPeriod' } });
                    },
                    beforeOpen: (): void => {
                        const now: ReturnType<NonNullable<RibbonHost['getFormatState']>> = host.getFormatState ? host.getFormatState() : undefined;
                        let current: string | undefined;
                        if (now && now.bullet === 'none') {
                            current = 'none';
                        } else if (now && kind === 'number' && now.bullet === 'numbered') {
                            current = now.numberStyle;
                        }
                        markSelected(gallery, current);
                    },
                    open: (): void => focusListGallery(gallery)
                },
                ribbonTooltipSettings: { title: tooltip }
            };
        };
    return {
        id: RibbonGroupId.Paragraph,
        header: localize(locale, 'ParagraphGroup'),
        isCollapsible: true,
        orientation: ItemOrientation.Row,
        collections: [
            {
                items: [
                    menu(RibbonItemId.Bullets, 'e-icons e-list-unordered', localize(locale, 'BulletsTooltip'), BULLET_CHOICES, 'bullet'),
                    menu(RibbonItemId.Numbering, 'e-icons e-list-ordered', localize(locale, 'NumberingTooltip'), NUMBER_CHOICES, 'number'),
                    iconButton(RibbonItemId.IndentDecrease, 'e-icons e-decrease-indent', localize(locale, 'IndentDecreaseTooltip'), (): void => apply({ indent: -1 })),
                    iconButton(RibbonItemId.IndentIncrease, 'e-icons e-increase-indent', localize(locale, 'IndentIncreaseTooltip'), (): void => apply({ indent: 1 }))
                ]
            },
            {
                items: [
                    align(RibbonItemId.AlignLeft, 'e-icons e-align-left', 'AlignLeftTooltip', 'l'),
                    align(RibbonItemId.AlignCenter, 'e-icons e-align-center', 'AlignCenterTooltip', 'ctr'),
                    align(RibbonItemId.AlignRight, 'e-icons e-align-right', 'AlignRightTooltip', 'r')
                ]
            }
        ]
    };
}
