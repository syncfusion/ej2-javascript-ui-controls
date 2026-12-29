# Changelog

## [Unreleased]

## 36.1.30 (2026-12-23)

### RichTextEditorUI

#### Features

- **Table Freeze Row:** Keeps table header rows visible during editor scrolling, with `pushOff` as the default mode and `none` to disable freezing, configurable through `tableSettings.freezeRowMode`.
- **Table Row Numbers:** Displays visual row numbers in tables that can be enabled through `tableSettings.showRowNumbers`, disabled by default, or toggled using the table Quick Toolbar.

## 36.1.28 (2026-12-17)

### RichTextEditorUI

#### Features

- **AI Assistant:** Provides an interactive chat interface with AI-powered writing capabilities, including Copy, Regenerate, Conversation History, Skills, and Connectors support. The RTE UI also provides custom Insert and Replace actions to apply AI-generated content directly to the editor.
- **Real-Time Collaboration:** Enable simultaneous editing by multiple users with live state synchronization, shared presence indicators, and remote cursors.
- **Real-Time Collaboration:** Enable simultaneous editing by multiple users with live state synchronization, shared presence indicators, and remote cursors.
- **Version History:** Capture, browse, compare, and restore historical document snapshots and revisions.
- **Track Changes:** Record insertions, deletions, and formatting changes, review modifications in a dedicated Changes panel, and accept or discard individual changes or all changes in bulk.
- **Comments:** Add, reply to, resolve, and manage contextual comment threads directly within the editor UI.
- **Find and Replace:** Search for text across the document and replace individual matches or all matching occurrences.
- **Import & Export:** Import content from Word, HTML, and Markdown formats, and export editor content to Word, HTML, Markdown, and PDF formats.
- **Mentions:** Trigger inline `@` suggestions from a configurable data source to mention and tag users within document content.
- **Video & Audio:** Insert, embed, and manage dedicated video and audio blocks within document content.
- **Paste Cleanup:** Clean content pasted from Word, Excel, Outlook, OneNote, Google Docs, Google Sheets, Apple apps, web pages, IDEs, Markdown, and plain text. Supports keep-format, clean-format, and plain-text modes, an optional paste prompt, `beforePasteCleanup` and `afterPasteCleanup` events, and local image processing with upload progress, retry, and cancel options.
- **Format Painter:** Copy inline and block-level formatting from a source selection and apply it to target text selections.
- **Markdown Extension:** Edit, parse, and render Markdown natively within the editor, with support for real-time Markdown shortcuts, live formatting conversion, and bidirectional Markdown input and output.
- **Table Enhancements:** Create and manage tables with options to add or delete rows and columns, merge or split cells, toggle header rows and columns, and customize cell backgrounds, borders, alignment, and formatting. Resize columns, use table grippers to select and manipulate rows and columns, progressively select content from a single cell to the entire table using Ctrl+A, organize structured information efficiently, maintain consistent table layouts, and improve content readability.
- **Print:** Trigger the browser's print workflow with content formatted for the active editor.
- **Word and Character Counter:** Track word and character counts in real time as document content changes.
- **Full Screen & Resize:** Expand the editor into a distraction-free full-screen mode or dynamically adjust the editing area's dimensions.
- **Line Height:** Configure and apply custom line-height spacing to text blocks.
- **Emoji:** Insert emojis and special characters using the emoji popup, accessible from the toolbar, the `Emoji` slash command, or colon-triggered suggestions. Supports search, categories, custom emoji data, and recently used emojis.
- **Clear Format Settings:** Configure which inline formatting, block-level formatting, and protected marks are removed when clearing formatting.
- **Source Code View:** Toggle an editable source view using the toolbar or the `Ctrl+Shift+H` shortcut. Displays the document in the format specified by `valueFormat` (JSON, HTML, or Markdown) with beautified indentation. When the view is closed, the source is parsed, sanitized, and validated before being applied. Unsupported content is removed, while invalid JSON or an invalid document keeps the source view open with an inline error, leaving the existing document unchanged.
- **Extensions:** Load editor features through the `extensions` property to include only the required features and reduce bundle size. Supports creating and registering custom extensions to embed interactive, non-editable components as self-contained blocks within the document.
- **Code Block Improvements:** Added support for code block headers with an integrated Copy button and a Language Selector dropdown.
- **Dialog Settings Enhancements:** Added support for configuring `target`, `isModal`, and `zIndex` properties across dialog modules, including Image, Link, and Table dialogs.
- **Selected Text:** Added the `getSelection` method, which returns the currently selected content as plain text.
- **Form Validation Support:** Added integration with form validation workflows, enabling validation of editor content within HTML forms.

#### Breaking API changes

1. **Renamed public properties:** Renamed two top-level public properties on `RichTextEditorUI` to state-based camelCase names that follow DOM API conventions:
   - `enable` → `enabled`
   - `readonly` → `readOnly`
2. **Removed `slashCommandSettings.enable`:** Slash commands are now enabled by registering `slashCommandExtension` through the `extensions` property.
3. **Removed `actionBegin` and `actionComplete` events:** Replace `actionBegin` with `beforeCommandExecute` and `actionComplete` with `commandExecuted` in existing implementations.

| Platform   | Demo                                   |
| ---------- | ----------------------------------------------- |
| JavaScript | [View Demo](https://ej2.syncfusion.com/javascript/demos/#/tailwind3/rich-text-editor-ui/full-featured-editing.html) |
| TypeScript | [View Demo](https://ej2.syncfusion.com/demos/#/tailwind3/rich-text-editor-ui/full-featured-editing.html) |
| Angular | [View Demo](https://ej2.syncfusion.com/angular/demos/#/tailwind3/rich-text-editor-ui/full-featured-editing) |
| Vue | [View Demo](https://ej2.syncfusion.com/vue/demos/#/tailwind3/rich-text-editor-ui/full-featured-editing) |
| React | [View Demo](https://ej2.syncfusion.com/react/demos/#/tailwind3/rich-text-editor-ui/full-featured-editing) |

## 35.1.43 (2026-11-03)

### RichTextEditorUI

#### Features

The Modern Rich Text Editor introduces a modern, extensible WYSIWYG editing experience built on the Headless Editor, with ProseMirror providing the underlying document model and editing engine. It is designed for applications such as document authoring, email composition, CMS platforms, blogs, knowledge bases, messaging, and business applications, offering a flexible foundation for creating and managing rich content.

- **Inline Formats:** Bold, Italic, Underline, Strikethrough, Subscript, Superscript, Font Family, Font Size, Font Color, Background Color, Inline Code, and case formatting options.
- **Block Formats:** Paragraph, Headings, Code Block, Horizontal Line, and Blockquote.
- **Lists:** Bullet, Numbered, Checklist, and configurable list styles support.
- **Links:** Insert, edit, open, copy, and remove links with contextual actions.
- **Image:** Insert, replace, resize, caption, alternative text, alignment, wrapping, and dimension controls.
- **Table:** Create and manage tables with rows, columns, headers, alignment, and content formatting.
- **Toolbar:** Configurable built-in toolbar items with flexible layouts and custom item support.
- **Quick Toolbar:** Contextual actions for text selection, links, images, and tables.
- **Slash Commands:** Insert and format content using slash command actions for headings, lists, links, tables, and media.
- **More formatting options:** Collapsible Headings, Code Blocks, Callout, Blockquotes, and Horizontal Rules.

#### Bug Fixes

- `#I1058430` - Now, the Modern Rich Text Editor README displays images correctly by using valid image paths and ensuring proper image rendering.

- `#I1063128` - Now, the `enable` property of the Modern Rich Text Editor enables or disables the editor dynamically when the property value is changed at runtime.

- `#I1063129` - Now, the `value` property of the Modern Rich Text Editor is re-serialized into the current `valueFormat` when the `valueFormat` property is changed at runtime.
