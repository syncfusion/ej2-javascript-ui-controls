# Changelog

## [Unreleased]

## 36.1.32 (2026-12-29)

### Headless Editor

#### Features

- **Configurable `Shift+Enter` Behavior:** Added the `shiftEnterKey` option to choose whether `Shift+Enter` inserts a line break or starts a new paragraph. Code blocks continue to insert line breaks. The option can be changed at runtime with `editor.setOptions()`.

## 36.1.30 (2026-12-23)

### Headless Editor

#### Bug Fixes

- Fixed row control spacing and alignment in nested tables.

## 36.1.28 (2026-12-17)

### Headless Editor

#### Features

##### Collaboration and Content Management

- **Real-Time Collaboration:** Added real-time collaborative editing, allowing multiple users to work on the same document simultaneously.

- **Comments:** Added contextual commenting support, enabling users to add comments to selected content, reply to discussions, resolve comments, and manage comment threads.

- **Track Changes and Version History:** Added support for tracking document changes and maintaining document versions, making it easier to review edits and work with previous versions.

- **@Mention Support:** Added support for @mentions within editor content, including mention data handling and rendering.

##### Content Import, Export, and Formatting

- **Markdown Import and Export:** Added support for importing Markdown content into the Headless Editor and exporting editor content to Markdown format.

- **Enhanced HTML Export:** Improved HTML export with support for inline styles, preserving content formatting in the exported HTML.

- **Content Insertion Commands:** Added commands to insert HTML, plain text, and JSON content at the current selection position.

- **Format Painter:** Added the Format Painter extension to copy formatting from one section of content and apply it to another.

- **Clear Format:** Added the Clear Format extension for clearing formatting at the block level.

- **Line Height:** Added the Line Height extension to customize line spacing within editor content.

##### Enhanced Table Editing

- **Table Attribute Management:** Added support for setting multiple attributes on table cells and tables in a single transaction, including custom schema-registered attributes.

- **Quick Row and Column Addition:** Added quick actions to insert rows and columns, making table editing more efficient.

- **Merge and Split Cells:** Added support for merging multiple table cells and splitting merged cells.

- **Numbered Rows:** Added support for numbered rows in tables.

- **Table Gripper:** Added table gripper support to simplify table row and column selection and manipulation.

- **Freeze Rows:** Added support for freezing table rows.

- **Flexible Table Layout:** Added support for enabling a default header row or column.

##### Media and Productivity Extensions

- **Video Extension:** Added support for inserting and managing video content.

- **Audio Extension:** Added support for inserting and managing audio content.

- **Find and Replace:** Added support for finding and replacing text within editor content.

- **Character and Word Count:** Introduced Character Count and Word Count extensions to track content length.

##### Editor API and Interaction Improvements

- **RTL Support and Dynamic Direction Updates:** Added right-to-left (RTL) support and the ability to dynamically update the editor's text direction.

- **Command Execution Events:** Added `beforeCommandExecute` and `commandExecuted` events, allowing applications to handle actions before and after command execution.

- **Enhanced Selection Context:** Improved the `getSelectionContext()` API to provide more detailed information about the current selection and its hierarchy.

- **Public Mark Toggle Commands:** Enhanced public mark-toggle commands, such as `toggleBold`, `toggleItalic`, and `toggleUnderline`, with the optional `removeWhenPresent` property.

- **Dynamic Placeholder Updates:** Added support for dynamically updating the placeholder after the editor has been initialized.

#### Breaking Changes

- **Updated `getSelectionContext()` API:** Enhanced the selection context structure to provide richer information and simplify access to the selected node.

    - Added `listDepth` to identify the nesting level of list nodes, starting at `0` for the outermost list.
    - Added the `parent` property to `SelectionNode` to expose the parent node hierarchy.
    - Replaced the `nodes[]` array in `SelectionContext` with a single `node` property.
    - Added selection state information to identify whether the selection is `active` or `mixed`.

- **Renamed Table Cell Attribute API:** Replaced `setCellAttribute()` with `setCellAttributes()` to support setting multiple attributes on the current table cell or cells.

## 35.1.43 (2026-11-03)

### Headless Editor

#### Features

The Headless Editor introduces a UI-independent, extensible editing engine built on ProseMirror. It provides the core document model, editing operations, commands, extensions, events, and structured content capabilities required to build customized rich-text and structured-content editing experiences.

- **Headless Editing:** Provides a UI-independent editing engine that can be integrated with different editor interfaces and application frameworks.
- **ProseMirror-Based Editing:** Uses ProseMirror as the underlying document model and editing engine for nodes, transactions, selections, and plugins.
- **Extension Architecture:** Provides an extensible architecture for adding, configuring, and composing editor functionality.
- **Command Framework:** Provides centralized commands for content manipulation, formatting, selection, list operations, and document transformations.
- **Document Model:** Supports nodes, inline marks, nested content, and schema-based document structures.
- **Rich Content:** Provides built-in support for headings, paragraphs, lists, links, images, tables, code blocks, callouts, and collapsible sections.
- **Custom NodeViews:** Supports custom NodeViews for rendering and interacting with complex document nodes such as images, tables, and other structured content.
- **Event System:** Provides events for editor lifecycle, content changes, selection changes, focus, paste, delete, and file operations.
- **Schema Management:** Provides schema definition, validation, and migration capabilities for maintaining structured and consistent document content.
- **Real-time Collaboration:** Provides a collaboration extension that binds the editor to a document owned by the application. The editor does not bundle its own copy of the collaboration library, so documents, awareness, and providers share a single runtime. The published output contains only JavaScript that older build tools can parse.
- **File and Upload Handling:** Provides reusable file handling and upload-state infrastructure for media and other file-based editing scenarios.
- **Keyboard Support:** Provides configurable keyboard bindings for implementing customized editing interactions.
- **Selection Management:** Provides selection APIs for managing and customizing document selections.
- **Reusable Editing Foundation:** Provides a common editing foundation for building rich-text and structured-content editor experiences with customized user interfaces.

| Platform   | Demo                                   |
| ---------- | ----------------------------------------------- |
| JavaScript | [View Demo](https://ej2.syncfusion.com/javascript/demos/#/tailwind3/headless-editor/full-featured-editing.html) |
| TypeScript | [View Demo](https://ej2.syncfusion.com/demos/#/tailwind3/headless-editor/full-featured-editing.html) |