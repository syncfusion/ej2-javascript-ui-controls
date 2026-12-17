## JavaScript DOCX Renderer

The Syncfusion® JavaScript DOCX Renderer is a lightweight, high-performance layout and rendering engine written natively in JavaScript and TypeScript. It opens Microsoft Word (.docx) documents in the browser, lays them out into pages the way Word does, and draws those pages on HTML canvas elements, without relying on Microsoft Word. It is the layout engine of the Syncfusion® JavaScript DOCX Editor (Document Editor), packaged as an independent component, and it can be used on its own for viewing documents. Rich content such as formatted text, paragraphs, lists, tables, images, shapes, charts, headers, footers, footnotes, fields, comments, and tracked changes is laid out and drawn.

### Key features

The following are the key features of the Syncfusion® JavaScript DOCX Renderer:

- Open DOCX files from bytes (`Uint8Array`, `ArrayBuffer`), Base64 text, `Blob`, or `File`
- Open Syncfusion® Document Text (SFDT) JSON and HTML text
- Print layout (pages) and web layout
- Layout of paragraphs, lines, tables, columns, headers, footers, footnotes, endnotes, and page breaks
- Lists, styles, themes, fields, bookmarks, content controls, and form fields
- Images, shapes, and charts
- Comments and tracked changes (revisions)
- Canvas drawing of every page, with text measuring based on the registered fonts

### Setup

To install the DOCX Renderer and its dependent packages, use the following command:

```bash
npm install @syncfusion/ej2-docx-renderer
```

### Add the DOCX Renderer

To open a document and render its pages, place the following code in the **App.ts** file:

```typescript
import { DocxRenderer } from '@syncfusion/ej2-docx-renderer';

const renderer: DocxRenderer = new DocxRenderer();

const response: Response = await fetch('sample.docx');
await renderer.open(new Uint8Array(await response.arrayBuffer()));
```

The `open` method accepts the following inputs:

| Input | Meaning |
| ----- | ------- |
| `WordDocument` | An ej2-docx Word document instance |
| `Uint8Array` or `ArrayBuffer` | DOCX file bytes |
| `string` with `'Docx'` as the second argument | Base64 text of a DOCX file |
| `string` with `'Html'` as the second argument | HTML text, converted to a document |
| `string` with `'Sfdt'` as the second argument, or no format | SFDT JSON text |
| `Blob` or `File` | A DOCX file or SFDT text |

> Text is measured with the fonts that are registered in the browser, so register the fonts your documents use before opening them. If a font is missing, line breaks and page counts can differ from Word.

### Dependencies

| Package | Use |
| ------- | --- |
| `@syncfusion/ej2-base` | Base utilities and localization |
| `@syncfusion/ej2-docx` | DOCX and HTML parsing |
| `@syncfusion/ej2-pdf` | PDF canvas support |
| `@syncfusion/ej2-office-chart` | Chart rendering |

### Limitations

- It is a viewer engine. It does not edit documents; editing is done by the DOCX Editor.
- It does not export to PDF or DOCX.
- It needs a browser, because it uses `HTMLCanvasElement`, `CanvasRenderingContext2D`, `window`, and `FileReader`.

### Resources

- [Theme Studio](https://ej2.syncfusion.com/themestudio/)
- [Custom Resource Generator](https://crg.syncfusion.com/)
- [What's New](https://www.syncfusion.com/products/whatsnew/document-sdk?utm_medium=listing&utm_source=github)
- [Road Map](https://www.syncfusion.com/products/roadmap/document-sdk?utm_medium=listing&utm_source=github)
- [E-Books](https://www.syncfusion.com/ebooks?tag=javascript&utm_medium=listing&utm_source=github)

### Support

Product support is available through the following mediums:

- [Support ticket](https://support.syncfusion.com/support/tickets/create) - Guaranteed response in 24 hours, unlimited tickets, and holiday support
- [Community forum](https://www.syncfusion.com/forums/document-sdk?utm_source=npm&utm_medium=listing&utm_campaign=javascript-docx-renderer-npm)
- [GitHub issues](https://github.com/syncfusion/ej2-javascript-ui-controls/issues/new)
- [Request a feature or report a bug](https://www.syncfusion.com/feedback/document-sdk?utm_source=npm&utm_medium=listing&utm_campaign=javascript-docx-renderer-npm)
- Live chat

### Changelog

Check the changelog [here](https://github.com/syncfusion/ej2-javascript-ui-controls/issues/new). Get minor improvements and bug fixes every week to stay up to date with frequent updates.

### License and copyright

This is a commercial product and requires a paid license for possession or use. Syncfusion® licensed software, including this library, is subject to the terms and conditions of the Syncfusion® [EULA](https://www.syncfusion.com/eula/es/). To acquire a license for 140+ [JavaScript UI controls](https://www.syncfusion.com/javascript-ui-controls), you can [purchase](https://www.syncfusion.com/sales/products) or [start a free 30-day trial](https://www.syncfusion.com/account/manage-trials/start-trials).  
A [free community license](https://www.syncfusion.com/products/communitylicense) is also available for companies and individuals whose organizations have less than $1 million USD in annual gross revenue and five or fewer developers.  
© Copyright 2026 Syncfusion<sup>®</sup> Inc. All Rights Reserved. The Syncfusion<sup>®</sup> Essential Studio<sup>®</sup> license and copyright applies to this distribution.

### Keywords

- ej2
- syncfusion
- ej2-docx-renderer
- web-components
- javascript
- typescript
- word
- docx
- document-viewer
- canvas
