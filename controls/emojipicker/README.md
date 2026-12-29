# JavaScript Emoji Picker

> **Using this package with an AI coding agent**
>
> Before generating Syncfusion code, ask your AI coding agent to run the Syncfusion setup using the following prompt:
>
> ```text
> Set up this project for Syncfusion before generating code. Fetch
> and follow the official instructions at https://ai.syncfusion.com,
> then report the detected platform, installed skill pack, MCP
> status, and any required licensing action.
> ```
> The setup detects your project's platform and loads the appropriate Syncfusion skill pack. No Syncfusion account or MCP key is required to install or read Syncfusion agent skills.
>
> **Platform reference:** [https://ai.syncfusion.com/javascript/llms.txt](https://ai.syncfusion.com/javascript/llms.txt)

The Essential JS 2 **Emoji Picker** opens a searchable, categorized emoji palette from a button. It is designed for chat, social, and messaging experiences, while leaving the host application in control of where the selected emoji is inserted.

<div align="center">
  <h4>
    <a href="#quick-start">Getting started</a> &#x2022;
    <a href="#showcase-samples">Examples</a> &#x2022;
    <a href="#resources">Resources</a>
  </h4>
</div>

![JavaScript Emoji Picker](https://raw.githubusercontent.com/SyncfusionExamples/nuget-img/master/javascript/javascript-emoji-picker.webp)

<p align="center">
Trusted by the world's leading companies
  <a href="https://www.syncfusion.com">
    <img src="https://ej2.syncfusion.com/home/images/trusted_companies.png" alt="Trusted by the world's leading companies">
  </a>
</p>

## ⚡️ Quick Start

This guide uses Vite as the bundler and development environment. Install [Node.js](https://nodejs.org/) before proceeding.

### Create a TypeScript application

Create a vanilla TypeScript application and install its dependencies:

```sh
npm create vite@latest my-app -- --template vanilla-ts
cd my-app
npm install
```

### Install the Emoji Picker package

```sh
npm install @syncfusion/ej2-emoji-picker
```

### Add the theme CSS

Add the Tailwind 3 theme styles for the Emoji Picker and its dependent EJ2 components to `src/style.css`:

```css
@import "@syncfusion/ej2-tailwind3-theme/styles/emoji-picker/index.css";
```

### Add the Emoji Picker element

Add a button for the picker in `index.html`:

```html
<button id="emoji-picker"></button>
```

### Create the Emoji Picker control

Create the picker in `src/main.ts`:

```ts
import './style.css';
import { EmojiPicker } from '@syncfusion/ej2-emoji-picker';

const picker: EmojiPicker = new EmojiPicker({});
picker.appendTo('#emoji-picker');
```

### Run the application

Start the Vite development server:

```sh
npm run dev
```

Open the application in a browser, then open the emoji palette to choose an emoji.

## Supported frameworks

The Emoji Picker control is also offered in the following list of frameworks.

| [<img src="https://ej2.syncfusion.com/github/images/angular-new.svg" height="50" />](https://www.syncfusion.com/angular-ui-components?utm_medium=listing&utm_source=github)<br/>&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;[Angular](https://www.syncfusion.com/angular-ui-components?utm_medium=listing&utm_source=github)&nbsp;&nbsp;&nbsp;&nbsp; | [<img src="https://ej2.syncfusion.com/github/images/react.svg"  height="50" />](https://www.syncfusion.com/react-ui-components?utm_medium=listing&utm_source=github)<br/>&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;[React](https://www.syncfusion.com/react-ui-components?utm_medium=listing&utm_source=github)&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp; | [<img src="https://ej2.syncfusion.com/github/images/vue.svg" height="50" />](https://www.syncfusion.com/vue-ui-components?utm_medium=listing&utm_source=github)<br/>&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;[Vue](https://www.syncfusion.com/vue-ui-components?utm_medium=listing&utm_source=github)&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp; | [<img src="https://ej2.syncfusion.com/github/images/netcore.svg" height="50" />](https://www.syncfusion.com/aspnet-core-ui-controls?utm_medium=listing&utm_source=github)<br/>&nbsp;&nbsp;[ASP.NET&nbsp;Core](https://www.syncfusion.com/aspnet-core-ui-controls?utm_medium=listing&utm_source=github)&nbsp;&nbsp; | [<img src="https://ej2.syncfusion.com/github/images/netmvc.svg" height="50" />](https://www.syncfusion.com/aspnet-mvc-ui-controls?utm_medium=listing&utm_source=github)<br/>&nbsp;&nbsp;[ASP.NET&nbsp;MVC](https://www.syncfusion.com/aspnet-mvc-ui-controls?utm_medium=listing&utm_source=github)&nbsp;&nbsp; | 
| :-----: | :-----: | :-----: | :-----: | :-----: |

## 🏗️ Showcase samples

The repository includes examples for common Emoji Picker scenarios:

* [JavaScript Emoji Picker Overview](https://ej2.syncfusion.com/demos/#/tailwind3/emoji-picker/overview.html)
* [JavaScript Emoji Picker APIs](https://ej2.syncfusion.com/demos/#/tailwind3/emoji-picker/api.html)
* [JavaScript Emoji Picker Chat UI demo](https://ej2.syncfusion.com/demos/#/tailwind3/emoji-picker/chat-ui.html)

## ✨ Key features

* **Categorized Emoji Palette** - Provides built-in categories for Smileys & People, Animals & Nature, Food & Drink, Activities, Travel & Places, Objects, and Symbols.

* **Custom Items and Categories** - Supply items with `value`, `name`, `keywords`, and `groupBy` properties. Items are grouped by category or displayed in a flat grid when no group is specified.

* **Emoji Search** - Filters items by name, keywords, and code point. Search is enabled by default and can be disabled with `enableSearch`.

* **Quick Access** - Tracks recently selected items per instance and displays them in a recent category. Configure it with `showRecent` and use `enablePersistence` to preserve recent items across page loads.

* **Item Templates** - Customize how emoji items are rendered with the `itemTemplate` property.

* **Scrollable Categories** - Uses an EJ2 Toolbar to navigate categories when they do not fit within the popup.

* **Accessible Keyboard Navigation** - Supports arrow keys, Home, End, Enter, Space, Escape, and a Tab focus loop. ARIA roles and live announcements communicate search results to assistive technologies.

* **Localization and Theming** - Supports localization, right-to-left layouts, and Syncfusion themes.

* **Modular Architecture** - Uses EJ2 Button, Popup, TextBox, and Toolbar modules and supports tree-shaking.

## 📚 Resources

* [npm package](https://www.npmjs.com/package/@syncfusion/ej2-emoji-picker)
* [Theme Studio](https://ej2.syncfusion.com/themestudio/)
* [Changelog](https://github.com/syncfusion/ej2-javascript-ui-controls/blob/master/controls/emoji-picker/CHANGELOG.md)
* [Syncfusion Essential JS 2 source repository](https://github.com/syncfusion/ej2-javascript-ui-controls)

## 🤝 Support

Product support is available through the following channels:

* [Support ticket](https://support.syncfusion.com/support/tickets/create)
* [Community forum](https://www.syncfusion.com/forums/essential-js2)
* [GitHub issues](https://github.com/syncfusion/ej2-javascript-ui-controls/issues/new)
* [Request a feature or report a bug](https://www.syncfusion.com/feedback/javascript)

## Change log

Check the [changelog](https://github.com/syncfusion/ej2-javascript-ui-controls/blob/master/controls/emoji-picker/CHANGELOG.md) for the features and fixes in each release.

## ⚖️ License and copyright

This is a commercial product and requires a paid license for possession or use. Syncfusion licensed software is subject to the [Syncfusion EULA](https://www.syncfusion.com/eula/es/). A [free community license](https://www.syncfusion.com/products/communitylicense) is available to qualifying organizations and developers.

See the [license file](https://github.com/syncfusion/ej2-javascript-ui-controls/blob/master/license) for details.

© Copyright 2026 Syncfusion<sup>®</sup> Inc. All Rights Reserved. The Syncfusion<sup>®</sup> Essential Studio<sup>®</sup> license and copyright applies to this distribution.
