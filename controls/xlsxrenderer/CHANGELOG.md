# Changelog

## [Unreleased]

## 36.1.28 (2026-12-17)

### XLSX Renderer

#### Features

The Excel to PDF Converter is a client-side library to convert Excel workbooks (`.xlsx`) into PDF documents while preserving workbook structure and formatting.

- **Workbook conversion:** Converts multi-sheet Excel workbooks to PDF while preserving fonts, formatting, number formats, alignments, borders, and merged cells.
- **Page setup:** Supports paper sizes, orientations (Portrait and Landscape), custom margins, page breaks, and fit-to-page options.
- **Headers and footers:** Expands standard header and footer tokens across left, centre, and right sections, including first-page and odd/even headers.
- **Row and column headings:** Renders row numbers and column letter headings matching Excel print settings.
- **Grid lines:** Controls grid line visibility based on worksheet view settings or explicit print options.
- **Images and shapes:** Supports PNG/JPEG images, auto shapes, call-outs, text boxes, and basic chart representations.
- **Conditional formatting:** Renders data bars, colour scales, and icon sets.
- **Comments:** Preserves cell comments and threaded comments in the exported PDF.
- **Rich text:** Supports multi-style inline rich text runs inside cells.
