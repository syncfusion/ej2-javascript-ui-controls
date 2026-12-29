# Changelog

## [Unreleased]

## 36.1.32 (2026-12-29)

### PPTX Editor

#### Bug Fixes

- Resolved an issue where new slide insertion was not working properly on the Vue 3 platform.
- Fixed the slide background flickering issue that occurred while editing tables.

## 36.1.28 (2026-12-17)

### PPTX Editor

#### Features

The **Web PPTX Editor** now includes PowerPoint editing capabilities, enabling users to create and modify presentations directly in the browser. It supports presentation content such as text boxes, shapes, images, tables, and charts, and includes slide navigation, slideshow mode, and print and export options. The following editing features are now supported:
 
**Key Features**
- **Browser-based editing and viewing** - Create, edit, and view PowerPoint presentations directly in modern web browsers without Microsoft PowerPoint.
- **Slide management**- Add, delete, and reorder slides using predefined layout options.
- **Text editing** - Add, edit, resize, move, and format text boxes and placeholders.
- **Shape and image editing** - Add, edit, resize, move, and delete shapes and images.
- **Table editing** - Create and modify tables, including editing cell content and managing rows and columns.
- **Rich formatting support** - Apply font and paragraph formatting, including font family, font size, bold, italic, underline, strikethrough, text color, alignment, indentation, bullets, and numbering.
- **Clipboard support** - Cut, copy, and paste presentation content.
- **Undo and redo** - Easily reverse or reapply recent changes.
- **Speaker notes editing** - Add and edit speaker notes for slides.

## 35.2.15 (2026-12-01)

### PPTX Editor

#### Features

- Added support for `.pptm`, `.potx`, and `.potm` file formats.
- Added `keyDown` event support for keyboard shortcuts customization.

#### Bug Fixes

- Resolved Print and Download menu visibility issues when features were disabled.
- Fixed mobile layout issues.

## 35.2.12 (2026-11-18)

### PPTX Editor

#### Features

Introducing the new JavaScript PPTX Editor, a browser-based solution for viewing, navigating, presenting, printing, and exporting PowerPoint presentations entirely within client-side browser environments. Here are its key features.

- Open and view PowerPoint (PPTX) presentations directly in modern web browsers with high-fidelity rendering.
- Navigate slides using thumbnails, keyboard shortcuts, mouse interactions, and touch gestures, with built-in zoom support.
- Deliver smooth performance for large presentations through slide virtualization and optimized rendering.
- Present slides in full-screen slideshow mode and review speaker notes alongside slides.
- Print presentations and export presentations in PowerPoint (.pptx) format directly from the editor.