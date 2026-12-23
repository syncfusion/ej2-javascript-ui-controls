/**
 * Emoji Picker configuration constants
 */

/**
 * Number of items rendered in one row of the emoji grid. It is used for row grouping and
 * up/down keyboard navigation.
 *
 * @hidden
 */
export const EMOJI_GRID_COLUMNS: number = 8;

/**
 * Maximum number of recently selected items that are kept for an Emoji Picker instance.
 *
 * @hidden
 */
export const EMOJI_PICKER_MAX_RECENT: number = 16;

/**
 * Identifier of the recently used category.
 *
 * @hidden
 */
export const EMOJI_PICKER_RECENT_ID: string = 'recent';

/**
 * Glyph used as the icon of the recently used category.
 *
 * @hidden
 */
export const EMOJI_PICKER_RECENT_ICON: string = '🕘';

/**
 * Default locale strings of the Emoji Picker.
 *
 * @hidden
 */
export const EMOJI_CATEGORY_ICONS: { [key: string]: string } = {
    'Smileys & People': 'e-emoji',
    'Animals & Nature': 'e-animals',
    'Food & Drink': 'e-food-and-drinks',
    'Activities': 'e-activities',
    'Travel & Places': 'e-travel-and-places',
    'Objects': 'e-objects',
    'Symbols': 'e-symbols'
};

/**
 * Icon class of the recently used category.
 *
 * @hidden
 */
export const EMOJI_CATEGORY_RECENT_ICON: string = 'e-clock';

/**
 * Default locale strings of the Emoji Picker.
 *
 * @hidden
 */
export const emojiPickerLocale: { [key: string]: string } = {
    emojiPicker: 'Emoji Picker',
    searchEmoji: 'Search emoji',
    noResultsFound: 'No results found',
    recentlyUsed: 'Recently Used',
    searchResults: 'Search results',
    resultsFound: '{0} results found',
    emojiCategories: 'Emoji categories',
    escToClose: 'Esc to close',
    other: 'Other'
};

/**
 * CSS class names used by the Emoji Picker.
 *
 * @hidden
 */
export const emojiPickerClassNames: { [key: string]: string } = {
    ROOT: 'e-emoji-picker',
    POPUP: 'e-emoji-picker-popup',
    WRAPPER: 'e-emoji-picker-wrapper',
    FLAT: 'e-emoji-picker-flat',
    HEADER: 'e-emoji-picker-header',
    SEARCH: 'e-emoji-picker-search',
    TOOLBAR: 'e-emoji-picker-toolbar',
    RAIL: 'e-rte-emoji-rail',
    RAIL_ITEM: 'e-rte-emoji-rail-item',
    GROUP: 'e-rte-emoji-group',
    GROUP_HEADER: 'e-rte-emoji-group-header',
    CATEGORY: 'e-emoji-picker-category',
    CATEGORY_ACTIVE: 'e-emoji-picker-category-active',
    TITLE: 'e-emoji-picker-title',
    CONTENT: 'e-emoji-picker-content',
    GRID: 'e-emoji-picker-grid',
    ROW: 'e-emoji-picker-row',
    ITEM: 'e-emoji-picker-item',
    NO_RESULT: 'e-emoji-picker-no-result',
    LIVE: 'e-emoji-picker-live',
    FOOTER: 'e-emoji-picker-footer',
    FOOTER_EMOJI: 'e-emoji-picker-footer-emoji',
    FOOTER_TEXT: 'e-emoji-picker-footer-text',
    FOOTER_HINT: 'e-emoji-picker-footer-hint',
    ACTIVE: 'e-active',
    FOCUSED: 'e-focused',
    SELECTED: 'e-emoji-picker-selected',
    DISABLED: 'e-disabled',
    RTL: 'e-rtl',
    HIDE: 'e-hidden',
    POPUP_CLOSE: 'e-popup-close'
};
