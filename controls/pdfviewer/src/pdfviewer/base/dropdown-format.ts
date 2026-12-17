/**
 * DropDown Format Action helpers.
 *
 * The DropDown reuses the TextBox AF recognition, formatting and validation
 * functions from `af-format.ts`. This file only adds the DOM display handling for a
 * closed `<select>` and the text of the validation messages.
 *
 * @hidden
 */
import { AfFormatConfig, fieldConfig, formatPatternOf, formatTypeNameOf, formatValue, parseAfScripts, readActionScript,
    SEPARATOR_STYLE_CATALOG, specialSampleOf, validateItemText } from './af-format';

/**
 * Checks date or time text against a pattern.
 *
 * @private
 */
export type DateTimeTextValidator = (text: string, pattern: string) => boolean;

/**
 * Looks up a locale string.
 *
 * @private
 */
export type LocaleTextProvider = (key: string) => string;

/**
 * Item model used by the DropDown list.
 *
 * @private
 */
export interface DropDownItem {
    itemName?: string;
    itemValue?: string;
}

/**
 * Actions payload of a DropDown.
 *
 * @private
 */
export interface DropDownActions {
    format?: { script?: string };
    keyPressed?: { script?: string };
}

/**
 * Holder of the viewer-only apostrophe separator marker on a field model.
 *
 * @private
 */
export interface DropDownMarkerHolder {
    _afSeparator?: DropDownSeparatorMarker | null;
}

/**
 * Viewer-only marker for the apostrophe separator. It carries the format settings because no AF script is written.
 *
 * @private
 */
export interface DropDownSeparatorMarker {
    kind: 'number' | 'percent';
    value: 4;
    decimals: number;
    negative: number;
    currency: string;
    prepend: boolean;
    spacing: 'none' | 'space';
}

/**
 * Builds the config of a DropDown from its actions.
 *
 * @param {DropDownActions} actions - actions payload (may be null)
 * @param {DropDownSeparatorMarker} marker - viewer-only apostrophe separator marker (may be null)
 * @returns {AfFormatConfig} parsed config; kind `none` for no or unrecognized scripts
 * @private
 */
export function dropDownConfigOf(actions: DropDownActions, marker?: DropDownSeparatorMarker): AfFormatConfig {
    const config: AfFormatConfig = fieldConfig({ actions: actions, _afSeparator: marker });
    // Acrobat separator codes are 0-3. A script that carries the viewer-only apostrophe code is malformed.
    if ((config.kind === 'number' || config.kind === 'percent') && config.separator === 4 && !marker) {
        return parseAfScripts('', '');
    }
    return config;
}

/**
 * Finds the first item whose text does not match the format.
 *
 * @param {AfFormatConfig} config - active format
 * @param {DropDownItem[]} items - list items
 * @param {DateTimeTextValidator} isValidDateTime - date and time text check
 * @returns {string} the invalid item text, or null when every item matches
 * @private
 */
export function firstInvalidItem(config: AfFormatConfig, items: DropDownItem[], isValidDateTime: DateTimeTextValidator): string {
    if (!config || config.kind === 'none' || !items) {
        return null;
    }
    for (let i: number = 0; i < items.length; i++) {
        const text: string = items[parseInt(i.toString(), 10)].itemName;
        if (!validateItemText(config, text, isValidDateTime)) {
            return text == null ? '' : String(text);
        }
    }
    return null;
}

/**
 * Replaces the numbered placeholders of a locale string.
 *
 * @param {string} template - locale text
 * @param {string[]} args - values
 * @returns {string} the filled text
 * @private
 */
function fill(template: string, args: string[]): string {
    return template.replace(/\{(\d+)\}/g, (_match: string, index: string): string => {
        const value: string = args[parseInt(index, 10)];
        return value == null ? '' : value;
    });
}

/**
 * Escapes text for use inside the notification dialog markup.
 *
 * @param {string} text - raw text
 * @returns {string} escaped text
 * @private
 */
export function escapeMessageText(text: string): string {
    return String(text == null ? '' : text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

/**
 * Short localized description of the format used in the invalid item message.
 *
 * @param {AfFormatConfig} config - active format
 * @param {LocaleTextProvider} getText - locale lookup
 * @returns {string} format details
 * @private
 */
export function formatDetailsOf(config: AfFormatConfig, getText: LocaleTextProvider): string {
    if (config.kind === 'date' || config.kind === 'time') {
        return formatPatternOf(config);
    }
    if (config.kind === 'special') {
        return specialSampleOf(config);
    }
    let sample: string = '1,234.56';
    for (let i: number = 0; i < SEPARATOR_STYLE_CATALOG.length; i++) {
        if (SEPARATOR_STYLE_CATALOG[parseInt(i.toString(), 10)].value === config.separator) {
            sample = SEPARATOR_STYLE_CATALOG[parseInt(i.toString(), 10)].sample;
        }
    }
    const parts: string[] = [fill(getText('DropDown Decimal Places'), [String(config.decimals)]), sample];
    if (config.kind === 'number' && config.currency) {
        parts.push(fill(getText(config.prepend ? 'DropDown Currency Before' : 'DropDown Currency After'), [config.currency]));
    }
    return parts.join(', ');
}

/**
 * Builds the invalid item message. The item text is escaped and cut at 50 characters.
 *
 * @param {AfFormatConfig} config - active format
 * @param {string} item - the item text as entered
 * @param {LocaleTextProvider} getText - locale lookup
 * @returns {string} message markup-safe text
 * @private
 */
export function invalidItemMessage(config: AfFormatConfig, item: string, getText: LocaleTextProvider): string {
    const text: string = item == null ? '' : String(item);
    const shown: string = text.length > 50 ? text.substring(0, 50) + '\u2026' : text;
    return fill(getText('DropDown Invalid Item'), [
        escapeMessageText(shown), formatTypeLabel(config, getText), escapeMessageText(formatDetailsOf(config, getText))]);
}

/**
 * Lower-case format type name used inside validation messages (number, percentage, date, time, special).
 *
 * @param {AfFormatConfig} config - active format
 * @param {LocaleTextProvider} getText - locale lookup
 * @returns {string} the format type name
 * @private
 */
function formatTypeLabel(config: AfFormatConfig, getText: LocaleTextProvider): string {
    return getText(formatTypeNameOf(config)).toLowerCase();
}

/**
 * Builds the message for a selected value that does not match the format.
 *
 * @param {AfFormatConfig} config - active format
 * @param {string} item - the value as supplied
 * @param {LocaleTextProvider} getText - locale lookup
 * @returns {string} message markup-safe text
 * @private
 */
export function invalidValueMessage(config: AfFormatConfig, item: string, getText: LocaleTextProvider): string {
    const text: string = item == null ? '' : String(item);
    const shown: string = text.length > 50 ? text.substring(0, 50) + '\u2026' : text;
    return fill(getText('DropDown Invalid Value'), [
        escapeMessageText(shown), formatTypeLabel(config, getText), escapeMessageText(formatDetailsOf(config, getText))]);
}

/**
 * Builds the message shown when a format change is blocked by items that do not match the new format.
 *
 * @param {AfFormatConfig} config - the format being applied
 * @param {LocaleTextProvider} getText - locale lookup
 * @returns {string} message markup-safe text
 * @private
 */
export function formatMismatchMessage(config: AfFormatConfig, getText: LocaleTextProvider): string {
    return fill(getText('DropDown Format Mismatch'), [
        formatTypeLabel(config, getText), escapeMessageText(formatDetailsOf(config, getText))]);
}

/**
 * Returns the unformatted text of a list option.
 *
 * @param {HTMLOptionElement} option - list option
 * @returns {string} the item text as stored
 * @private
 */
export function optionRawText(option: HTMLOptionElement): string {
    return optionRaw(option);
}

/**
 * @param {HTMLOptionElement} option - list option
 * @returns {string} unformatted text
 * @private
 */
function optionRaw(option: HTMLOptionElement): string {
    const raw: string = option.dataset.afRaw;
    return raw != null ? raw : option.text;
}

/**
 * Shows the unformatted item text. Used when the field gets focus and before the list opens.
 *
 * @param {HTMLSelectElement} select - DropDown element
 * @returns {void}
 * @private
 */
export function showDropDownRaw(select: HTMLSelectElement): void {
    if (!select || !select.options) {
        return;
    }
    for (let i: number = 0; i < select.options.length; i++) {
        const option: HTMLOptionElement = select.options[parseInt(i.toString(), 10)];
        if (option.dataset.afRaw != null) {
            option.text = option.dataset.afRaw;
            delete option.dataset.afRaw;
        }
    }
    if (select.dataset.afBaseColor != null) {
        select.style.color = select.dataset.afBaseColor;
    }
}

/**
 * Stores the format scripts on the element and paints the closed display.
 * Scripts that are not recognized, or a list that does not match the format, leave the display unformatted.
 *
 * @param {HTMLSelectElement} select - DropDown element
 * @param {DropDownActions} actions - actions payload; null or undefined clears the format
 * @param {DateTimeTextValidator} isValidDateTime - date and time text check
 * @param {DropDownSeparatorMarker} marker - viewer-only apostrophe separator marker
 * @returns {void}
 * @private
 */
export function applyDropDownFormat(select: HTMLSelectElement, actions: DropDownActions, isValidDateTime: DateTimeTextValidator,
                                    marker?: DropDownSeparatorMarker): void {
    if (!select) {
        return;
    }
    showDropDownRaw(select);
    const format: string = readActionScript(actions, 'format');
    const keyPressed: string = readActionScript(actions, 'keyPressed');
    if (format || keyPressed || marker) {
        select.dataset.afFormat = format;
        select.dataset.afKey = keyPressed;
    } else {
        delete select.dataset.afFormat;
        delete select.dataset.afKey;
    }
    if (marker) {
        select.dataset.afMarker = JSON.stringify(marker);
    } else {
        delete select.dataset.afMarker;
    }
    paintDropDownFormat(select, isValidDateTime);
}

/**
 * Paints the formatted text of the selected item when the field is not focused.
 * A script error leaves the raw text in place.
 *
 * @param {HTMLSelectElement} select - DropDown element
 * @param {DateTimeTextValidator} isValidDateTime - date and time text check
 * @returns {void}
 * @private
 */
export function paintDropDownFormat(select: HTMLSelectElement, isValidDateTime: DateTimeTextValidator): void {
    if (!select || !select.options || (!select.dataset.afFormat && !select.dataset.afKey && !select.dataset.afMarker)) {
        return;
    }
    showDropDownRaw(select);
    if (typeof document !== 'undefined' && document.activeElement === select) {
        return;
    }
    try {
        const markerText: string = select.dataset.afMarker;
        const config: AfFormatConfig = dropDownConfigOf({
            format: { script: select.dataset.afFormat }, keyPressed: { script: select.dataset.afKey }
        }, markerText ? JSON.parse(markerText) as DropDownSeparatorMarker : undefined);
        if (config.kind !== 'number' && config.kind !== 'percent' && config.kind !== 'special') {
            return;
        }
        // A keystroke-only script formats the display only for an Arbitrary Mask.
        if (!select.dataset.afFormat && !select.dataset.afMarker && !(config.kind === 'special' && config.mask)) {
            return;
        }
        const items: DropDownItem[] = [];
        for (let i: number = 0; i < select.options.length; i++) {
            items.push({ itemName: select.options[parseInt(i.toString(), 10)].text, itemValue: '' });
        }
        // A loaded list that does not match the recognized format runs as Format None.
        if (firstInvalidItem(config, items, isValidDateTime) !== null) {
            return;
        }
        const selected: HTMLOptionElement = select.options[select.selectedIndex];
        if (!selected) {
            return;
        }
        const raw: string = optionRaw(selected);
        const formatted: { text: string, color?: string, rejected?: boolean } = formatValue(config, raw);
        if (formatted.rejected) {
            return;
        }
        selected.dataset.afRaw = raw;
        selected.text = formatted.text;
        if (select.dataset.afBaseColor == null) {
            select.dataset.afBaseColor = select.style.color || '';
        }
        select.style.color = formatted.color || select.dataset.afBaseColor;
    } catch (e) {
        showDropDownRaw(select);
    }
}
