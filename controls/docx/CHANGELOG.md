# Changelog

## [Unreleased]

## 36.1.28 (2026-12-17)

### Word

#### Features

- Added support for **footnote and endnote** in DOCX documents.
- Added support for **comments** in DOCX documents.
- Added support for **document protection in DOCX documents**, enabling control over document editing restrictions.
- Added support for **editable ranges in DOCX documents**, allowing specific regions to remain editable within protected documents.
- Added support for **textbox** in DOCX documents.
- Added support for **Watermark** in DOCX documents.
- Added support for **OLE Objects** in DOCX documents.
- Added support for **Updating Alternate Chunks** in DOCX documents.

## 35.2.15 (2026-12-01)

### Word

#### Features

- Added support for **accept and reject track changes** in DOCX documents.
- Added support for **navigating and manipulating bookmarks in DOCX documents through the `BookmarkNavigator` API**, enabling insertion, retrieval, replacement, and deletion of content within bookmarks while preserving document structure, formatting, tables, images, fields, and nested bookmark content.
- Added support for **advanced mail merge capabilities in DOCX documents**, including simple, group, and nested group mail merge, mail merge events for customizing field values and image merging, and mail merge options for controlling merge execution and document generation.

## 35.2.14 (2026-11-26)

### Word

#### Features

- Added support for **creating, modifying and updating fields** in DOCX documents.
- Added support for **cloning all document object model (DOM) elements** in DOCX documents.
- Added support for **importing content from one DOCX document to another**, enabling seamless document merging while preserving formatting, styles, lists, images, bookmarks, and document structure.
- Added support for **encryption and decryption** in DOCX documents.
- Added support for **footnote and endnote** in DOCX documents.

## 35.2.12 (2026-11-18)

### Word

#### Features

- Added support for **creating and modifying bookmarks** in DOCX documents.
- Added support for **creating and modifying legacy form fields** (CheckBox, Dropdown, TextInput) in DOCX documents.

## 35.1.43 (2026-11-03)

### Word

#### Features

- Added support for converting **HTML to DOCX** format.
- Added support for converting documents between **DOCX, DOCM, DOTX, and DOTM** formats.

## 35.1.42 (2026-10-27)

### Word

#### Bug Fixes

- Improved paragraph handling when text content contains line break characters (\r or \n).
- Improved preservation of section layout in DOCX documents containing multiple sections.
- Improved preservation of hyperlinks associated with appended pictures in DOCX documents.
- Improved support for appending picture content controls to DOCX documents.

#### Features

- Added support for **creating and modifying chart elements** in DOCX documents.
- Added support for **creating equations using LaTeX and Math DOM, and modifying MathML equations** in DOCX documents.
- Added support for **creating and modifying built-in and custom document properties** in DOCX documents.

## 35.1.39 (2026-10-07)

### Word

#### Key features

Introducing the new JavaScript Word Library, a lightweight solution for creating, editing, and saving Microsoft Word documents entirely within client-side browser environments. It enables comprehensive Word document processing without requiring Microsoft Word or server-side dependencies. Here are its key features:

- Create documents from scratch: Create Word documents programmatically using an intuitive document object model for better flexibility, control, and maintainability.
- Open, modify, and save: Load existing .docx files, update document content and formatting, and save changes seamlessly without requiring Microsoft Word installation.
- Work with rich document elements: Add and format paragraphs, lists, tables, images, hyperlinks, headers, footers, content controls to generate professional-quality Word documents.