# Changelog

## [Unreleased]

## 36.1.28 (2026-12-17)

### Emoji Picker

#### Features

The EmojiPicker provides a searchable emoji selection interface with built-in categories, custom items, recently selected emojis, and customizable item templates. Its flexible configuration supports popup customization, keyboard accessibility, localization, right-to-left layouts, and modular integration with EJ2 components. Please find the demo link [here](https://ej2.syncfusion.com/demos/emoji-picker/overview.html)

- **Built-in Categories:** Includes Smileys & People, Animals & Nature, Food & Drink, Activities, Travel & Places, Objects, and Symbols.
- **Custom Items:** Supply items with `value`, `name`, `keywords`, and `groupBy` properties through the `items` property. Items with a `groupBy` value appear in that category. Items without one appear in a flat grid.
- **Emoji Search:** Filters items by name, keywords, and code point. Search is enabled by default and can be turned off with `enableSearch`.
- **Recent Items:** Tracks recently selected items per instance and shows them in a recent category. Control the category with `showRecent`, and keep recent items across page loads with `enablePersistence`.
- **Item Templates:** Customize how each item renders with the `itemTemplate` property.
- **Button and Panel:** Show or hide the trigger button with `showButton`, set its icon with `iconCss`, size the panel with `popupWidth` and `popupHeight`, and adjust the control with `cssClass`, `disabled`, and `relateTo`.
- **Events and Methods:** Handle the `created`, `beforeOpen`, `open`, `beforeClose`, `close`, `select`, `search`, and `destroyed` events. Control the panel with `show`, `hide`, `toggle`, `focusIn`, and `destroy`.
- **Keyboard Accessibility:** Supports the arrow keys, Home, End, Enter, Space, Escape, and Tab. The palette has an accessible name for screen readers, and search results are announced through a polite live region.
- **Localization and Theming:** Supports localization, right-to-left layouts with `enableRtl`, and Syncfusion themes.
- **Modular Architecture:** Uses EJ2 `Button`, `Popup`, `TextBox`, and `Toolbar` modules and supports tree-shaking.
