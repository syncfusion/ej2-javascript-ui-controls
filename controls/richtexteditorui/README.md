# JavaScript Rich Text Editor | Modern WYSIWYG Editor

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
> The setup detects your project’s platform and loads the appropriate Syncfusion skill pack. No Syncfusion account or MCP key is required to install or read Syncfusion agent skills.
>
> **Platform reference:** [https://ai.syncfusion.com/javascript/llms.txt](https://ai.syncfusion.com/javascript/llms.txt)

The Syncfusion [JavaScript Rich Text Editor](https://www.syncfusion.com/rich-text-editor-sdk/javascript-modern-rich-text-editor?utm_medium=listing&utm_source=github) is a modern rich text editor and WYSIWYG HTML editor control built on the **Headless Editor** with **ProseMirror**. It includes an AI assistant, real-time collaboration, comments, track changes, version history, mentions, slash commands and Markdown support. Use it for document authoring, email composition, CMS platforms, blogs, knowledge bases and messaging.

<div align="center">
  <h4> <a href="https://help.syncfusion.com/rich-text-editor-sdk/typescript/rich-text-editor-ui/getting-started">📖Getting started</a> &#x2022; 
    <a href="https://ej2.syncfusion.com/demos/#/tailwind3/rich-text-editor-ui/full-featured-editing.html">🚀Online demos</a> &#x2022; 
    <a href="https://www.syncfusion.com/rich-text-editor-sdk/javascript-modern-rich-text-editor">🌐Learn more</a>
    </h4>
</div>

![JavaScript Modern Rich Text Editor](https://raw.githubusercontent.com/SyncfusionExamples/nuget-img/master/javascript/rich-text-editor-ui.webp)

<p align="center">
Trusted by the world's leading companies
  <a href="https://www.syncfusion.com">
    <img src="https://ej2.syncfusion.com/home/images/trusted_companies.png" alt="Trusted by the world's leading companies">
  </a>
</p>

## ⚡️ Quick Start

This guide uses Vite as the bundler and development environment for the JavaScript Modern Rich Text Editor. Install [Node.js](https://nodejs.org/) before proceeding. For detailed information about Vite's capabilities and configuration options, refer to the [Vite documentation](https://vitejs.dev/).

### Create a TypeScript application

To set up a TypeScript application, run the following command.

```sh
npm create vite@latest my-app -- --template vanilla-ts
```

This command will prompt you to install the required packages and start the application. As Syncfusion packages are not installed yet, select the `No` option.

Then, navigate to the project directory and install the dependencies:

```sh
cd my-app
npm install
```

### Install the Modern Rich Text Editor package

To install the Modern Rich Text Editor and its dependencies via npm, run the following command:

```sh
npm install @syncfusion/ej2-richtexteditor-ui --save
```

> The Modern Rich Text Editor requires the [`@syncfusion/ej2-headless-editor`](https://www.npmjs.com/package/@syncfusion/ej2-headless-editor) package, which provides the underlying ProseMirror-based document model and editing engine.

### Add the CSS reference

Install the Syncfusion<sup>®</sup> [Tailwind 3](https://www.npmjs.com/package/@syncfusion/ej2-tailwind3-theme) theme package:

```sh
npm install @syncfusion/ej2-tailwind3-theme --save
```

Then add the following CSS reference to the `src/style.css` file:

```css
@import "@syncfusion/ej2-tailwind3-theme/styles/richtexteditor-ui/index.css";
```

### Add the Modern Rich Text Editor Element

Replace the contents of the `index.html` file with the following, which adds a target element:

```html
<!DOCTYPE html>
<html>
    <head>
        <!-- Includes all CSS for the Modern Rich Text Editor -->
    </head>
    <body>
        <!-- Your Modern Rich Text Editor container -->
        <div id="editor"></div>
        <script type="module" src="./src/main.ts"></script>
    </body>
</html>
```

### Add the Modern Rich Text Editor control with required modules

Replace the contents of the `src/main.ts` file with the following code, which loads the features you need through the `extensions` property (here the standard preset) and renders the control in the target element:

```ts
import './style.css'
import { RichTextEditorUI, standardExtension } from '@syncfusion/ej2-richtexteditor-ui';

const editor: RichTextEditorUI = new RichTextEditorUI({
    height: '300px',
    extensions: [standardExtension],
    toolbarSettings: {
        items: [
            'Undo', 'Redo', '|', 'Bold', 'Italic', 'Underline', 'Strikethrough', 'Subscript', 'Superscript', '|', 'FontColor', 'BackgroundColor',  '|', 'Formats', 'Alignment', '|', 'Link', 'Image', 'Table' , '|', 'NumberedList', 'BulletList', '|', 'Quote', 'ClearFormat'
        ]    
    }
});
editor.appendTo('#editor');
```

### Run the Application

Start the Vite development server with the following command:

```sh
npm run dev
```

Now, open your project in a browser, and the Modern Rich Text Editor will be displayed! 🚀

<blockquote>
    <p>ℹ️ <b>Note:</b></p>
    <span>The example above registers the <code>standardExtension</code> preset, which loads most built-in extensions, including the Slash Commands extension. Comments, Track Changes, Version History, and Collaboration are not part of this preset. Register their extensions separately. Register only the extensions you need to keep the bundle size small. For detailed information on extension loading, refer to the Syncfusion<sup>®</sup> Modern Rich Text Editor <a href="https://help.syncfusion.com/rich-text-editor-sdk/typescript/rich-text-editor-ui/getting-started/?utm_source=npm&utm_medium=listing&utm_campaign=javascript-rich-text-editor-ui-npm">.</span>
</blockquote>

## 🛠️ Supported frameworks

The Modern Rich Text Editor control is also offered in the following list of frameworks.

| [<img src="https://ej2.syncfusion.com/github/images/angular-new.svg" height="50" />](https://www.syncfusion.com/rich-text-editor-sdk/angular-modern-rich-text-editor?utm_medium=listing&utm_source=github)<br/>&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;[Angular](https://www.syncfusion.com/rich-text-editor-sdk/angular-modern-rich-text-editor?utm_medium=listing&utm_source=github)&nbsp;&nbsp;&nbsp;&nbsp; | [<img src="https://ej2.syncfusion.com/github/images/react.svg"  height="50" />](https://www.syncfusion.com/rich-text-editor-sdk/react-modern-rich-text-editor?utm_medium=listing&utm_source=github)<br/>&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;[React](https://www.syncfusion.com/rich-text-editor-sdk/react-modern-rich-text-editor?utm_medium=listing&utm_source=github)&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp; | [<img src="https://ej2.syncfusion.com/github/images/vue.svg" height="50" />](https://www.syncfusion.com/rich-text-editor-sdk/vue-modern-rich-text-editor?utm_medium=listing&utm_source=github)<br/>&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;[Vue](https://www.syncfusion.com/rich-text-editor-sdk/vue-modern-rich-text-editor?utm_medium=listing&utm_source=github)&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp; | [<img src="https://ej2.syncfusion.com/github/images/netcore.svg" height="50" />](https://www.syncfusion.com/rich-text-editor-sdk/aspnet-core-modern-rich-text-editor?utm_medium=listing&utm_source=github)<br/>&nbsp;&nbsp;[ASP.NET&nbsp;Core](https://www.syncfusion.com/rich-text-editor-sdk/aspnet-core-modern-rich-text-editor?utm_medium=listing&utm_source=github)&nbsp;&nbsp; | [<img src="https://ej2.syncfusion.com/github/images/netmvc.svg" height="50" />](https://www.syncfusion.com/rich-text-editor-sdk/aspnet-mvc-rich-text-editor?utm_medium=listing&utm_source=github)<br/>&nbsp;&nbsp;[ASP.NET&nbsp;MVC](https://www.syncfusion.com/rich-text-editor-sdk/aspnet-mvc-rich-text-editor?utm_medium=listing&utm_source=github)&nbsp;&nbsp; | 
| :-----: | :-----: | :-----: | :-----: | :-----: |

**npm packages:** [Angular](https://www.npmjs.com/package/@syncfusion/ej2-angular-richtexteditor-ui) | [React](https://www.npmjs.com/package/@syncfusion/ej2-react-richtexteditor-ui) | [Vue](https://www.npmjs.com/package/@syncfusion/ej2-vue-richtexteditor-ui)

## 🏗️ Showcase samples

* [JavaScript Modern Rich Text Editor Email Composer demo](https://ej2.syncfusion.com/demos/?utm_source=npm&utm_medium=listing&utm_campaign=javascript-rich-text-editor-ui-npm/#/tailwind3/rich-text-editor-ui/email-composer.html)
* [JavaScript Modern Rich Text Editor editing Forum Post demo](https://ej2.syncfusion.com/demos/?utm_source=npm&utm_medium=listing&utm_campaign=javascript-rich-text-editor-ui-npm/#/tailwind3/rich-text-editor-ui/forum-discussion.html)
* [JavaScript Modern Rich Text Editor HTML Preview demo](https://ej2.syncfusion.com/demos/?utm_source=npm&utm_medium=listing&utm_campaign=javascript-rich-text-editor-ui-npm/#/tailwind3/rich-text-editor-ui/html-preview.html)

## ✨ Key features

* [AI Assistant](https://help.syncfusion.com/rich-text-editor-sdk/typescript/rich-text-editor-ui/ai-assist) - Chat with an AI writing assistant inside the editor, with Copy, Regenerate, Voice, conversation history, skills, and connectors support. It lets authors draft and rewrite content and insert the result directly into the document [View demo](https://ej2.syncfusion.com/demos/#/tailwind3/rich-text-editor-ui/ai-assistant.html).

* [Real-Time Collaboration](https://help.syncfusion.com/rich-text-editor-sdk/typescript/rich-text-editor-ui/collaboration/real-time-collaboration) - Let several users edit the same document at once, with live state synchronization, presence indicators, and remote cursors. It supports shared authoring with changes visible to everyone.

* [Comments](https://help.syncfusion.com/rich-text-editor-sdk/typescript/rich-text-editor-ui/collaboration/comments) - Add, reply to, resolve, and manage comment threads within the editor. It supports feedback and discussion inside the document [View demo](https://ej2.syncfusion.com/demos/#/tailwind3/rich-text-editor-ui/comments.html).

* [Version History](https://help.syncfusion.com/rich-text-editor-sdk/typescript/rich-text-editor-ui/collaboration/version-history) - Capture, browse, compare, and restore document snapshots and revisions. It makes it easy to recover earlier versions of content [View demo](https://ej2.syncfusion.com/demos/#/tailwind3/rich-text-editor-ui/version-history.html).

* [Track Changes](https://help.syncfusion.com/rich-text-editor-sdk/typescript/rich-text-editor-ui/collaboration/track-changes) - Record insertions, deletions, and formatting changes, review them in a Changes panel, and accept or discard them one by one or in bulk. It supports review workflows for shared documents [View demo](https://ej2.syncfusion.com/demos/#/tailwind3/rich-text-editor-ui/track-changes.html).

* [Import and Export](https://help.syncfusion.com/rich-text-editor-sdk/typescript/rich-text-editor-ui/import-and-export) - Import Word, HTML, and Markdown content, and export to Word, HTML, Markdown, and PDF. It moves content in and out of the editor while keeping its structure [View demo](https://ej2.syncfusion.com/demos/#/tailwind3/rich-text-editor-ui/word-import-export.html).

* [Markdown Extension](https://help.syncfusion.com/rich-text-editor-sdk/typescript/rich-text-editor-ui/editor-value#load-content-as-markdown) - Edit, parse, and render Markdown natively, with live Markdown shortcuts and two-way Markdown input and output. It suits authors who write in Markdown [View demo](https://ej2.syncfusion.com/javascript/demos/#/tailwind3/rich-text-editor-ui/markdown-import-export.html).

* [Paste Cleanup](https://help.syncfusion.com/rich-text-editor-sdk/typescript/rich-text-editor-ui/paste-cleanup) - Clean content pasted from Word, Excel, Outlook, OneNote, Google Docs, Google Sheets, Apple apps, web pages, IDEs, Markdown, and plain text, with keep-format, clean-format, and plain-text modes. It keeps pasted content consistent with the editor's styles [View demo](https://ej2.syncfusion.com/demos/#/tailwind3/rich-text-editor-ui/paste-cleanup.html).

* [Find and Replace](https://help.syncfusion.com/rich-text-editor-sdk/typescript/rich-text-editor-ui/tools/find-and-replace) - Search the document and replace one match or all matches. It speeds up editing of long content [View demo](https://ej2.syncfusion.com/demos/#/tailwind3/rich-text-editor-ui/find-replace.html).

* [Mentions](https://help.syncfusion.com/rich-text-editor-sdk/typescript/rich-text-editor-ui/smart-editing/mentions) - Type `@` to suggest users from a configurable data source and mention them in content. It tags people directly in the text [View demo](https://ej2.syncfusion.com/demos/#/tailwind3/rich-text-editor-ui/mention.html).

* [Source Code View](https://help.syncfusion.com/rich-text-editor-sdk/typescript/rich-text-editor-ui/tools/source-code-view) - Toggle an editable source view in JSON, HTML, or Markdown with the toolbar or Ctrl+Shift+H. Content is parsed, sanitized, and validated when the view closes; invalid content keeps the view open with an error and leaves the document unchanged. It lets advanced users edit markup safely [View demo](https://ej2.syncfusion.com/javascript/demos/#/tailwind3/rich-text-editor-ui/full-featured-editing.html).

* [Rich Text Formatting](https://help.syncfusion.com/rich-text-editor-sdk/typescript/rich-text-editor-ui/text-formatting/inline-formats) - Apply common text styles such as bold, italic, underline, strikethrough, subscript, superscript, fonts, and colors. It enables rich content authoring with a familiar formatting toolbar [View demo](https://ej2.syncfusion.com/javascript/demos/#/tailwind3/rich-text-editor-ui/full-featured-editing.html).

* [Block Formatting](https://help.syncfusion.com/rich-text-editor-sdk/typescript/rich-text-editor-ui/block-formatting/text-formats) - Format content using headings, paragraphs, block quotes, code blocks, callouts, horizontal rules, and collapsible sections. It helps structure long-form documents with semantic blocks. Code blocks include a header with a Copy button and a Language Selector [View demo](https://ej2.syncfusion.com/javascript/demos/#/tailwind3/rich-text-editor-ui/full-featured-editing.html).

* [Table Editing](https://help.syncfusion.com/rich-text-editor-sdk/typescript/rich-text-editor-ui/table) - Create and manage tables with row, column, header, cell formatting, alignment, and deletion options. It supports structured tabular content authoring. Enhancements include merging and splitting cells, table grippers, numbered rows, frozen headers, header row and column toggles, and progressive selection from a cell to the whole table with Ctrl+A [View demo](https://ej2.syncfusion.com/javascript/demos/#/tailwind3/rich-text-editor-ui/full-featured-editing.html).

* [Image Editing](https://help.syncfusion.com/rich-text-editor-sdk/typescript/rich-text-editor-ui/media/images) - Insert, update, replace, and remove images with support for captions, alt text, alignment, wrapping, and dimensions. It provides rich media control inside the editor [View demo](https://ej2.syncfusion.com/javascript/demos/#/tailwind3/rich-text-editor-ui/full-featured-editing.html).

* [Link Management](https://help.syncfusion.com/rich-text-editor-sdk/typescript/rich-text-editor-ui/links) - Insert, edit, open, copy, and remove links using contextual editing actions. It keeps link references accurate and easy to manage [View demo](https://ej2.syncfusion.com/javascript/demos/#/tailwind3/rich-text-editor-ui/full-featured-editing.html).

* [Lists](https://help.syncfusion.com/rich-text-editor-sdk/typescript/rich-text-editor-ui/lists) - Create bulleted, numbered, and checklist lists with multiple styles and indentation support. They are useful for organizing steps, items, and tasks in content [View demo](https://ej2.syncfusion.com/javascript/demos/#/tailwind3/rich-text-editor-ui/full-featured-editing.html).

* [Automatic Markdown Formatting](https://help.syncfusion.com/rich-text-editor-sdk/typescript/rich-text-editor-ui/editor-value#load-content-as-markdown) - Automatically apply rich text formatting when typing common Markdown syntax for headings, lists, emphasis, code, and other supported content. It bridges Markdown shortcuts with a WYSIWYG experience.

* [Text Alignment](https://help.syncfusion.com/rich-text-editor-sdk/typescript/rich-text-editor-ui/block-formatting/text-formats#align-text) - Align content to the left, center, right, or justify. It supports consistent visual presentation across documents [View demo](https://ej2.syncfusion.com/javascript/demos/#/tailwind3/rich-text-editor-ui/full-featured-editing.html).

* [Flexible Toolbar](https://help.syncfusion.com/rich-text-editor-sdk/typescript/rich-text-editor-ui/toolbar/toolbar-types) - Configure automatic, expanded, multi-row, or scrollable toolbar layouts to suit different screen sizes and editing needs. It keeps the editing experience responsive and uncluttered [View demo](https://ej2.syncfusion.com/javascript/demos/#/tailwind3/rich-text-editor-ui/toolbar.html).

* [Quick Toolbars](https://help.syncfusion.com/rich-text-editor-sdk/typescript/rich-text-editor-ui/quick-toolbar) - Provide contextual actions for links, images, tables, and other selected content. It speeds up common operations without leaving the editing area [View demo](https://ej2.syncfusion.com/javascript/demos/#/tailwind3/rich-text-editor-ui/inline-editing.html).

* [Slash Commands](https://help.syncfusion.com/rich-text-editor-sdk/typescript/rich-text-editor-ui/slash-command) - Quickly find and execute editor actions by typing `/` within the editing area. It enables keyboard-first content insertion and formatting [View demo](https://ej2.syncfusion.com/javascript/demos/#/tailwind3/rich-text-editor-ui/slash-commands.html).

* [Emoji](https://help.syncfusion.com/rich-text-editor-sdk/typescript/rich-text-editor-ui/smart-editing/emoji-picker) - Insert emoji and special characters from the toolbar, the Emoji slash command, or colon suggestions, with search, categories, custom data, and recently used emoji. It adds expressive characters without leaving the editor [View demo](https://ej2.syncfusion.com/javascript/demos/#/tailwind3/rich-text-editor-ui/full-featured-editing.html).

* [Format Painter](https://help.syncfusion.com/rich-text-editor-sdk/typescript/rich-text-editor-ui/text-formatting/format-painter) - Copy inline and block formatting from a selection and apply it to other content. It repeats a style without setting each option again [View demo](https://ej2.syncfusion.com/javascript/demos/#/tailwind3/rich-text-editor-ui/format-painter.html).

* [Video and Audio](https://help.syncfusion.com/rich-text-editor-sdk/typescript/rich-text-editor-ui/media/video) - Insert, embed, and manage dedicated video and audio blocks. It brings media beyond images into the document [View demo](https://ej2.syncfusion.com/javascript/demos/#/tailwind3/rich-text-editor-ui/full-featured-editing.html).

* [Undo and Redo](https://help.syncfusion.com/rich-text-editor-sdk/typescript/rich-text-editor-ui/editor-configuration/undo-redo) - Manage editing history with configurable undo and redo behavior. It improves editing confidence by making changes easier to correct [View demo](https://ej2.syncfusion.com/javascript/demos/#/tailwind3/rich-text-editor-ui/basic-editing.html).

* [Keyboard Shortcuts](https://help.syncfusion.com/rich-text-editor-sdk/typescript/rich-text-editor-ui/keyboard-shortcuts) - Configure custom keyboard shortcuts to support efficient editing workflows. It helps power users move faster through content.

* [Word and Character Counter](https://help.syncfusion.com/rich-text-editor-sdk/typescript/rich-text-editor-ui/tools/word-count) - Show word and character counts in real time as content changes. It helps with length limits [View demo](https://ej2.syncfusion.com/javascript/demos/#/tailwind3/rich-text-editor-ui/full-featured-editing.html).

* [Print](https://help.syncfusion.com/rich-text-editor-sdk/typescript/rich-text-editor-ui/tools/print) - Print the editor content, formatted for the active editor, through the browser's print workflow. It produces a printable copy of the document [View demo](https://ej2.syncfusion.com/javascript/demos/#/tailwind3/rich-text-editor-ui/full-featured-editing.html).

* [Full Screen and Resize](https://help.syncfusion.com/rich-text-editor-sdk/typescript/rich-text-editor-ui/editor-configuration/full-screen) - Expand the editor to a distraction-free full-screen mode or resize the editing area. It gives more room for long documents [View demo](https://ej2.syncfusion.com/javascript/demos/#/tailwind3/rich-text-editor-ui/resizable-editor.html).

* [Line Height](https://help.syncfusion.com/rich-text-editor-sdk/typescript/rich-text-editor-ui/text-formatting/line-height) - Configure and apply custom line spacing to text blocks. It matches the spacing that the target layout needs [View demo](https://ej2.syncfusion.com/javascript/demos/#/tailwind3/rich-text-editor-ui/full-featured-editing.html).

* [Clear Format Settings](https://help.syncfusion.com/rich-text-editor-sdk/typescript/rich-text-editor-ui/text-formatting/clear-format) - Choose which inline formatting, block formatting, and protected marks Clear Format removes. It keeps formatting cleanup predictable [View demo](https://ej2.syncfusion.com/javascript/demos/#/tailwind3/rich-text-editor-ui/full-featured-editing.html).

* [Form Validation](https://help.syncfusion.com/rich-text-editor-sdk/typescript/rich-text-editor-ui/editor-value#submit-editor-content-with-an-html-form) - Validate editor content inside HTML forms. It stops forms from submitting rich text that fails validation [View demo](https://ej2.syncfusion.com/javascript/demos/#/tailwind3/rich-text-editor-ui/form-validation.html).

* [Dialog Configuration](https://help.syncfusion.com/rich-text-editor-sdk/typescript/rich-text-editor-ui/dialogs) - Set `target`, `isModal`, and `zIndex` for the Image, Link, and Table dialogs. It places dialogs correctly in the host page layout [View demo](https://ej2.syncfusion.com/javascript/demos/#/tailwind3/rich-text-editor-ui/full-featured-editing.html).

* [Placeholder and Read-only](https://help.syncfusion.com/rich-text-editor-sdk/typescript/rich-text-editor-ui/editor-value#show-placeholder-text) - Display placeholder text for empty content and restrict editing when read-only mode is enabled. It supports templates, previews, and gated editing experiences.

* [Extensions](https://help.syncfusion.com/rich-text-editor-sdk/typescript/rich-text-editor-ui/extensions) - Features load through the `extensions` property, so the editor includes only what you list. It helps reduce bundle size and keeps the component more efficient.

* **ProseMirror-based engine** - Built on top of the Syncfusion Headless Editor, which uses ProseMirror for the underlying document model and editing engine. It provides a robust, extensible foundation for rich content.

## 📚 Resources

* [Documentation](https://help.syncfusion.com/rich-text-editor-sdk/typescript/rich-text-editor-ui/getting-started)
* [Theme Studio](https://ej2.syncfusion.com/themestudio/)
* [Custom Resource Generator](https://crg.syncfusion.com/)
* [What's New](https://www.syncfusion.com/products/whatsnew/rich-text-editor-sdk?utm_medium=listing&utm_source=github)
* [Road Map](https://www.syncfusion.com/products/roadmap/essential-js2?utm_medium=listing&utm_source=github)
* [E-Books](https://www.syncfusion.com/ebooks?tag=javascript&utm_medium=listing&utm_source=github)

## 🤝 Support

Product support is available through the following mediums.

* [Support ticket](https://support.syncfusion.com/support/tickets/create) - Guaranteed Response in 24 hours | Unlimited tickets | Holiday support
* [Community forum](https://www.syncfusion.com/forums/rich-text-editor-sdk?utm_source=npm&utm_medium=listing&utm_campaign=javascript-rich-text-editor-ui-npm)
* [GitHub issues](https://github.com/syncfusion/ej2-javascript-ui-controls/issues/new)
* [Request feature or report bug](https://www.syncfusion.com/feedback/javascript?utm_source=npm&utm_medium=listing&utm_campaign=javascript-rich-text-editor-ui-npm)
* Live chat

## 🔄 Change log
 
Check the changelog [here](https://github.com/syncfusion/ej2-javascript-ui-controls/blob/master/src/richtexteditorui/CHANGELOG.md). Get minor improvements and bug fixes every week to stay up to date with frequent updates.

## ⚖️ License and copyright

> This is a commercial product and requires a paid license for possession or use. Syncfusion<sup>®</sup> licensed software, including this component, is subject to the terms and conditions of Syncfusion<sup>®</sup> [EULA](https://www.syncfusion.com/eula/es/). To acquire a license for 140+ [JavaScript UI controls](https://www.syncfusion.com/javascript-ui-controls), you can [purchase](https://www.syncfusion.com/sales/products) or [start a free 30-day trial](https://www.syncfusion.com/account/manage-trials/start-trials).

> A [free community license](https://www.syncfusion.com/products/communitylicense) is also available for companies and individuals whose organizations have less than $1 million USD in annual gross revenue and five or fewer developers.

See [LICENSE FILE](https://github.com/syncfusion/ej2/blob/master/license?utm_source=npm&utm_medium=listing&utm_campaign=javascript-rich-text-editor-ui-npm) for more info.

© Copyright 2026 Syncfusion<sup>®</sup> Inc. All Rights Reserved. The Syncfusion<sup>®</sup> Essential Studio<sup>®</sup> license and copyright applies to this distribution.

