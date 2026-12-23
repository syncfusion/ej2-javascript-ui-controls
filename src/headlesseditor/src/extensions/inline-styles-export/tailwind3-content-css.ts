/**
 * Content-styles CSS of the `tailwind3` theme. It is the source CSS that `getHtmlWithInlineStyles()` applies
 * when the caller does not provide `stylesheets`.
 */
export const TAILWIND3_CONTENT_CSS: string = `/* ======== Headless Editor Styles ======== */
/* ======== Block level syles ======== */
/* ======== Collapsible Styles ======== */
/* ======== Quote and Callout Block ======== */
/* ======== Divider Block ======== */
/* ======== Link syles ======== */
/* ======== Inline content syles ======== */
/* ======== Check Box syles ======== */
/* ======== Table syles ======== */
/* ======== Heading syles ======== */
/* ======== Code Block Styles ======== */
/* ======== Root custom properties (static variables) ======== */
/* ======== Main Editor ======== */
.e-headless-editor::after {
  content: "tailwind3";
  display: none;
}
.e-headless-editor {
  font-family: var(--editor-content-font-family);
  font-size: 14px;
  font-weight: 400;
  padding: 12px;
  /* Use a unitless value so the line-height scales proportionally with each element's font size. */
  line-height: 1.428571;
  overflow: auto;
  overflow-x: hidden;
  outline: none;
}
.e-headless-editor > :first-child {
  outline: none;
  position: relative;
  word-wrap: break-word;
  white-space: pre-wrap;
  white-space: break-spaces;
  -moz-tab-size: 4;
       tab-size: 4;
  padding: 0 10px;
}
.e-headless-editor h1,
.e-headless-editor h2,
.e-headless-editor h3,
.e-headless-editor h4,
.e-headless-editor h5,
.e-headless-editor h6,
.e-headless-editor p {
  margin: 0;
  padding: 5px 0;
}
.e-headless-editor h1 {
  font-size: 36px;
  font-weight: 600;
  line-height: 40px;
}
.e-headless-editor h2 {
  font-size: 30px;
  font-weight: 600;
  line-height: 36px;
}
.e-headless-editor h3 {
  font-size: 24px;
  font-weight: 600;
  line-height: 32px;
}
.e-headless-editor h4 {
  font-size: 20px;
  font-weight: 600;
  line-height: 28px;
}
.e-headless-editor h5 {
  font-size: 16px;
  font-weight: 600;
  line-height: 24px;
}
.e-headless-editor h6 {
  font-size: 14px;
  line-height: 600;
  line-height: 22px;
}
.e-headless-editor blockquote {
  font-size: inherit;
  border-left-width: 3px;
  border-left-style: solid;
  padding: 0 0 0 8px;
  margin: 8px 0;
}
.e-headless-editor {
  }
.e-headless-editor ul[data-type=taskList] {
  list-style: none;
  margin-left: 0;
}
.e-headless-editor ul[data-type=taskList] > li {
  -ms-flex-direction: row;
      flex-direction: row;
  -ms-flex-align: start;
      align-items: flex-start;
  display: -ms-flexbox;
  display: flex;
  left: -25px;
}
.e-headless-editor ul[data-type=taskList] > li > label {
  padding-top: 5px;
  padding-right: 8px;
  position: relative;
}
.e-headless-editor ul[data-type=taskList] > li > label input {
  width: 14px;
  height: 14px;
}
.e-headless-editor ul[data-type=taskList] > li div {
  -ms-flex: 1 1 auto;
      flex: 1 1 auto;
  min-width: 0;
}
.e-headless-editor {
  }
.e-headless-editor [data-type=callout] {
  display: -ms-flexbox;
  display: flex;
  -ms-flex-align: center;
      align-items: center;
  gap: 8px;
  padding: 12px;
  border-radius: 6px;
  margin: 8px 0;
}
.e-headless-editor [data-type=callout] .e-callout-icon {
  -ms-flex: 0 0 auto;
      flex: 0 0 auto;
  cursor: default;
  -webkit-user-select: none;
     -moz-user-select: none;
      -ms-user-select: none;
          user-select: none;
  padding: unset;
  border: none;
  background-color: transparent;
  display: -ms-flexbox;
  display: flex;
  -ms-flex-align: center;
      align-items: center;
  -ms-flex-pack: center;
      justify-content: center;
  -ms-flex-item-align: start;
      align-self: flex-start;
  width: 16px;
  height: 16px;
  padding-top: 12px;
}
.e-headless-editor [data-type=callout] .e-callout-icon svg {
  width: 16px;
  height: 16px;
}
.e-headless-editor [data-type=callout] .e-callout-content {
  -ms-flex: 1;
      flex: 1;
  min-width: 0;
}
.e-headless-editor [data-type=callout] .e-callout-content > *:first-child {
  margin-top: 0;
}
.e-headless-editor [data-type=callout] .e-callout-content > *:last-child {
  margin-bottom: 0;
}
.e-headless-editor {
  }
.e-headless-editor [data-type=collapsible] {
  margin: 8px 0;
}
.e-headless-editor [data-type=collapsible] .e-collapsible-body-content {
  padding-left: 23px;
}
.e-headless-editor [data-type=collapsible][data-collapsed=true] .e-collapsible-body-content {
  display: none;
}
.e-headless-editor [data-role=collapsible-header] {
  display: -ms-flexbox;
  display: flex;
  -ms-flex-align: center;
      align-items: center;
  gap: 8px;
  }
.e-headless-editor [data-role=collapsible-header] .e-toggle-btn {
  -ms-flex: 0 0 auto;
      flex: 0 0 auto;
  display: -ms-inline-flexbox;
  display: inline-flex;
  -ms-flex-align: center;
      align-items: center;
  -ms-flex-pack: center;
      justify-content: center;
  width: 15px;
  height: 15px;
  padding: 0;
  border-radius: 4px;
  font: inherit;
  cursor: pointer;
  -webkit-user-select: none;
     -moz-user-select: none;
      -ms-user-select: none;
          user-select: none;
}
.e-headless-editor [data-role=collapsible-header] .e-toggle-btn svg {
  width: 15px;
  height: 15px;
}
.e-headless-editor [data-role=collapsible-header] .e-collapsible-header-content {
  -ms-flex: 1;
      flex: 1;
}
.e-headless-editor [data-role=collapsible-header] .e-collapsible-header-content > * {
  margin: 0;
}
.e-headless-editor {
  }
.e-headless-editor ul,
.e-headless-editor ol {
  margin: unset;
}
.e-headless-editor li {
  margin: unset;
  position: relative;
}
.e-headless-editor a {
  text-decoration: none;
  -webkit-user-select: auto;
     -moz-user-select: auto;
      -ms-user-select: auto;
          user-select: auto;
  cursor: pointer;
}
.e-headless-editor a:hover {
  text-decoration: underline;
}
.e-headless-editor {
  }
.e-headless-editor code:not(pre *) {
  font-size: inherit;
  font-weight: inherit;
  line-height: inherit;
  padding: 2px 4px;
  border-radius: var(--editor-content-inline-code-border-radius);
  white-space: pre-wrap;
}
.e-headless-editor {
  }
.e-headless-editor pre {
  min-height: 100px;
  max-height: 200px;
  padding: 24px;
  overflow-x: auto;
  font-size: 14px;
  line-height: 20px;
  white-space: break-spaces;
  word-break: inherit;
  word-wrap: break-word;
  font-family: var(--e-mono-font-name);
}
.e-headless-editor pre:not(.e-code-block pre) {
  border-radius: var(--editor-content-code-block-border-radius);
  margin: 8px 0;
}
.e-headless-editor .e-code-block {
  border-radius: var(--editor-content-code-block-border-radius);
  overflow: hidden;
  margin: 8px 0;
}
.e-headless-editor .e-code-block pre {
  margin: 0;
  border: 0;
  border-radius: var(--editor-content-code-block-pre-radius);
}
.e-headless-editor {
  /* ======== Divider Blocks Level styles ======== */
}
.e-headless-editor hr[contenteditable=false] {
  margin-block: 14px;
}
.e-headless-editor {
  }
.e-headless-editor .tableWrapper {
  overflow-x: auto;
  margin: 24px 0;
}
.e-headless-editor .tableWrapper table {
  border-collapse: collapse;
  table-layout: fixed;
  width: 100%;
  overflow: hidden;
}
.e-headless-editor .tableWrapper table td,
.e-headless-editor .tableWrapper table th {
  min-width: 60px;
  box-sizing: border-box;
  vertical-align: top;
  position: relative;
  text-align: left;
}
.e-headless-editor .tableWrapper table th {
  height: 40px;
  padding: 4px 6px;
  font-weight: 600;
  font-size: 14px;
  line-height: 20px;
  text-overflow: ellipsis;
  overflow: hidden;
  white-space: nowrap;
}
.e-headless-editor .tableWrapper table td {
  height: 40px;
  padding: 4px 6px;
  font-weight: 400;
  font-size: 14px;
  line-height: 20px;
}
.e-headless-editor .tableWrapper table td:not([data-colwidth]):not(.column-resize-dragging),
.e-headless-editor .tableWrapper table th:not([data-colwidth]):not(.column-resize-dragging) {
  min-width: var(--default-cell-min-width);
}
.e-headless-editor {
  /* ======== Placeholder Styles ======== */
}
.e-headless-editor .e-placeholder-is-empty::before {
  content: attr(data-placeholder);
  float: left;
  height: 0;
  pointer-events: none;
}
.e-headless-editor .e-mention-node {
  border-radius: 4px;
  cursor: pointer;
  padding: 0 2px;
  white-space: nowrap;
}
.e-headless-editor .e-mention-node.e-mention-unavailable {
  font-style: italic;
}
.e-headless-editor {
    }
.e-headless-editor .e-resizable-wrapper {
  position: relative;
  display: inline-block;
  overflow: visible;
  line-height: 0;   }
.e-headless-editor .e-resizable-wrapper.e-img-wrap-left {
  float: left;
  margin-right: 16px;
  margin-bottom: 8px;
}
.e-headless-editor .e-resizable-wrapper.e-img-wrap-right {
  float: right;
  margin-left: 16px;
  margin-bottom: 8px;
}
.e-headless-editor .e-resizable-wrapper {
  }
.e-headless-editor .e-resizable-wrapper.e-img-align-left {
  display: block;
  width: -moz-fit-content;
  width: fit-content;
  margin-left: 0;
  margin-right: 0;
}
.e-headless-editor .e-resizable-wrapper.e-img-align-center {
  display: block;
  width: -moz-fit-content;
  width: fit-content;
  margin-left: auto;
  margin-right: auto;
}
.e-headless-editor .e-resizable-wrapper.e-img-align-right {
  display: block;
  width: -moz-fit-content;
  width: fit-content;
  margin-left: auto;
  margin-right: 0;
}
.e-headless-editor .e-resizable-wrapper:has(> img.e-img-inline).e-img-align-left, .e-headless-editor .e-resizable-wrapper:has(> img.e-img-inline).e-img-align-center, .e-headless-editor .e-resizable-wrapper:has(> img.e-img-inline).e-img-align-right,
.e-headless-editor img.e-img-inline.e-img-align-left,
.e-headless-editor img.e-img-inline.e-img-align-center,
.e-headless-editor img.e-img-inline.e-img-align-right {
  display: block;
  width: -moz-fit-content;
  width: fit-content;
}
.e-headless-editor {
  }
.e-headless-editor .e-img-core-element {
  max-width: 100%;
  height: auto;
  display: inline-block;
  vertical-align: middle;
}
.e-headless-editor {
  }
.e-headless-editor .e-img-figure,
.e-headless-editor .e-video-figure,
.e-headless-editor .e-audio-figure {
  display: block;
  position: relative;
  width: -moz-fit-content;
  width: fit-content;
  max-width: 100%;
  margin: 14px 0;
  clear: both;
  text-align: left;
}
.e-headless-editor .e-img-figcaption,
.e-headless-editor .e-video-figcaption,
.e-headless-editor .e-audio-figcaption {
  display: block;
  width: auto;
  clear: none;
  text-align: center;
}
.e-headless-editor .e-img-figcaption .e-placeholder-widget,
.e-headless-editor .e-video-figcaption .e-placeholder-widget,
.e-headless-editor .e-audio-figcaption .e-placeholder-widget {
  display: -ms-flexbox;
  display: flex;
  width: 100%;
  -ms-flex-align: center;
      align-items: center;
  -ms-flex-pack: center;
      justify-content: center;
}
.e-headless-editor .e-img-figure:has(> .e-resizable-wrapper.e-img-align-center), .e-headless-editor .e-img-figure:has(> img.e-img-align-center) {
  margin-left: auto;
  margin-right: auto;
}
.e-headless-editor .e-img-figure:has(> .e-resizable-wrapper.e-img-align-right), .e-headless-editor .e-img-figure:has(> img.e-img-align-right) {
  margin-left: auto;
  margin-right: 0;
}
.e-headless-editor .e-img-figure {
  }
.e-headless-editor .e-img-figure:has(> img.e-img-wrap-left), .e-headless-editor .e-img-figure:has(> .e-resizable-wrapper.e-img-wrap-left) {
  float: left;
  width: -moz-fit-content;
  width: fit-content;
  max-width: 100%;
  clear: none;
  margin-right: 20px;
  margin-bottom: 12px;
}
.e-headless-editor .e-img-figure:has(> img.e-img-wrap-right), .e-headless-editor .e-img-figure:has(> .e-resizable-wrapper.e-img-wrap-right) {
  float: right;
  width: auto;
  width: -moz-fit-content;
  width: fit-content;
  max-width: 100%;
  clear: none;
  margin-left: 20px;
  margin-bottom: 12px;
}
.e-headless-editor .e-img-figure > .e-resizable-wrapper .e-img-wrap-left,
.e-headless-editor .e-img-figure > .e-resizable-wrapper .e-img-wrap-right {
  float: none;
  margin-left: 0;
  margin-right: 0;
}
.e-headless-editor {
  }
.e-headless-editor .e-img-inline {
  display: inline-block;
  vertical-align: middle;
  margin: 0 4px;
  max-width: 100%;
  height: auto;
}
.e-headless-editor .e-img-inline.e-img-wrap-left {
  float: left;
  margin-right: 16px;
  margin-bottom: 8px;
}
.e-headless-editor .e-img-inline.e-img-wrap-right {
  float: right;
  margin-left: 16px;
  margin-bottom: 8px;
}
.e-headless-editor {
  /* ======== Video Styles ======== */
}
.e-headless-editor .e-video-figure > .e-resizable-wrapper {
  display: block;
}
.e-headless-editor .e-video-figure.e-video-align-center, .e-headless-editor .e-video-figure:has(> .e-video-align-center) {
  margin-inline: auto;
}
.e-headless-editor .e-video-figure.e-video-align-right, .e-headless-editor .e-video-figure:has(> .e-video-align-right) {
  margin-inline-start: auto;
}
.e-headless-editor .e-video-figure {
  }
.e-headless-editor .e-video-figure.e-video-wrap-left, .e-headless-editor .e-video-figure:has(> .e-video-wrap-left) {
  float: left;
  margin-inline: 0 12px;
}
.e-headless-editor .e-video-figure.e-video-wrap-right, .e-headless-editor .e-video-figure:has(> .e-video-wrap-right) {
  float: right;
  margin-inline: 12px 0;
}
.e-headless-editor .e-video-figure > .e-video-wrap-left,
.e-headless-editor .e-video-figure > .e-video-wrap-right {
  float: none;
  margin: 0;
}
.e-headless-editor {
  }
.e-headless-editor .e-video-core-element {
  display: block;
  max-width: 100%;
}
.e-headless-editor .e-video-core-element.e-video-inline {
  display: inline-block;
  vertical-align: middle;
}
.e-headless-editor video.e-video-core-element {
  object-fit: fill;
}
.e-headless-editor iframe.e-video-core-element {
  width: 640px;
  height: auto;
  aspect-ratio: 16/9;
  border: 0;
}
.e-headless-editor .e-resizable-wrapper:has(> .e-video-core-element) {
  max-width: 100%;
}
.e-headless-editor .e-resizable-wrapper:has(> .e-video-inline) {
  width: -moz-fit-content;
  width: fit-content;
}
.e-headless-editor .e-resizable-wrapper {
  }
.e-headless-editor .e-resizable-wrapper.e-video-align-left:has(> .e-video-inline) {
  display: block;
  margin-inline: 0;
}
.e-headless-editor .e-resizable-wrapper.e-video-align-center:has(> .e-video-inline) {
  display: block;
  margin-inline: auto;
}
.e-headless-editor .e-resizable-wrapper.e-video-align-right:has(> .e-video-inline) {
  display: block;
  margin-inline-start: auto;
}
.e-headless-editor .e-video-inline.e-video-align-left {
  display: block;
  margin-inline: 0;
}
.e-headless-editor .e-video-inline.e-video-align-center {
  display: block;
  margin-inline: auto;
}
.e-headless-editor .e-video-inline.e-video-align-right {
  display: block;
  margin-inline-start: auto;
}
.e-headless-editor .e-video-wrap-left,
.e-headless-editor .e-video-wrap-right {
  margin-block: 0 8px;
}
.e-headless-editor .e-video-wrap-left {
  float: left;
  margin-inline: 0 12px;
}
.e-headless-editor .e-video-wrap-right {
  float: right;
  margin-inline: 12px 0;
}
.e-headless-editor {
  /* ======== Audio Styles ======== */
}
.e-headless-editor .e-audio-figure.e-audio-align-center {
  margin-inline: auto;
}
.e-headless-editor .e-audio-figure.e-audio-align-right {
  margin-inline-start: auto;
}
.e-headless-editor .e-audio-figure.e-audio-wrap-left {
  float: left;
  clear: none;
  margin-inline: 0 20px;
  margin-bottom: 12px;
}
.e-headless-editor .e-audio-figure.e-audio-wrap-right {
  float: right;
  clear: none;
  margin-inline: 20px 0;
  margin-bottom: 12px;
}
.e-headless-editor .e-audio-core-element {
  display: block;
  max-width: 100%;
}
.e-headless-editor .e-audio-core-element.e-audio-inline {
  display: inline-block;
  vertical-align: middle;
  margin: 0 4px;
}
.e-headless-editor .e-audio-inline.e-audio-align-left {
  display: block;
  margin-inline: 0;
  text-align: left;
}
.e-headless-editor .e-audio-inline.e-audio-align-center {
  display: block;
  margin-inline: auto;
  text-align: center;
}
.e-headless-editor .e-audio-inline.e-audio-align-right {
  display: block;
  margin-inline-start: auto;
  text-align: right;
}
.e-headless-editor .e-audio-inline.e-audio-wrap-left {
  float: left;
  margin-inline: 0 16px;
  margin-bottom: 8px;
}
.e-headless-editor .e-audio-inline.e-audio-wrap-right {
  float: right;
  margin-inline: 16px 0;
  margin-bottom: 8px;
}
.e-headless-editor {
  /* ======== RTL Styles ======== */
}
.e-headless-editor.e-rtl .e-placeholder-is-empty::before {
  float: right;
}
.e-headless-editor.e-rtl {
  }
.e-headless-editor.e-rtl ul[data-type=taskList] li > label {
  padding-right: unset;
  padding-left: 8px;
}
.e-headless-editor.e-rtl ul[data-type=taskList] > li {
  left: unset;
  right: -25px;
}
.e-headless-editor.e-rtl blockquote {
  border-left-width: unset;
  border-left-style: unset;
  border-right-width: 3px;
  border-right-style: solid;
  padding: 0 8px 0 0;
}
.e-headless-editor.e-rtl {
  }
.e-headless-editor.e-rtl [data-type=collapsible] .e-collapsible-body-content {
  padding-left: unset;
  padding-right: 23px;
}
/* ======== Main Editor ======== */
.e-headless-editor {
  background: var(--editor-content-bg-color);
  color: var(--editor-content-text-color);
  }
.e-headless-editor ul[data-type=taskList] li > label input:checked {
  accent-color: var(--editor-content-checklist-marker-checked-bg-color);
}
.e-headless-editor [data-role=collapsible-header] {
  display: -ms-flexbox;
  display: flex;
  -ms-flex-align: center;
      align-items: center;
  gap: 8px;
  }
.e-headless-editor [data-role=collapsible-header] .e-toggle-btn {
  border: none;
  background: none;
  color: none;
  transition: background-color 0.15s ease, color 0.15s ease, border-color 0.15s ease;
}
.e-headless-editor blockquote {
  border-left-color: var(--editor-content-blockquote-border-color);
}
.e-headless-editor {
  }
.e-headless-editor [data-type=callout][data-variant=tip] {
  color: var(--editor-content-callout-tip-text-color);
  background-color: var(--editor-content-callout-tip-bg-color);
}
.e-headless-editor [data-type=callout][data-variant=tip] svg path {
  fill: var(--editor-content-callout-tip-text-color);
}
.e-headless-editor [data-type=callout][data-variant=note] {
  color: var(--editor-content-callout-note-text-color);
  background-color: var(--editor-content-callout-note-bg-color);
}
.e-headless-editor [data-type=callout][data-variant=note] svg path {
  fill: var(--editor-content-callout-note-text-color);
}
.e-headless-editor [data-type=callout][data-variant=info] {
  color: var(--editor-content-callout-info-text-color);
  background-color: var(--editor-content-callout-info-bg-color);
}
.e-headless-editor [data-type=callout][data-variant=info] svg path {
  fill: var(--editor-content-callout-info-text-color);
}
.e-headless-editor [data-type=callout][data-variant=warning] {
  color: var(--editor-content-callout-warning-text-color);
  background-color: var(--editor-content-callout-warning-bg-color);
}
.e-headless-editor [data-type=callout][data-variant=warning] svg path {
  fill: var(--editor-content-callout-warning-text-color);
}
.e-headless-editor [data-type=callout][data-variant=error] {
  color: var(--editor-content-callout-error-text-color);
  background-color: var(--editor-content-callout-error-bg-color);
}
.e-headless-editor [data-type=callout][data-variant=error] svg path {
  fill: var(--editor-content-callout-error-text-color);
}
.e-headless-editor [data-type=callout][data-variant=success] {
  color: var(--editor-content-callout-success-text-color);
  background-color: var(--editor-content-callout-success-bg-color);
}
.e-headless-editor [data-type=callout][data-variant=success] svg path {
  fill: var(--editor-content-callout-success-text-color);
}
.e-headless-editor a {
  color: var(--editor-content-link-anchor-color);
}
.e-headless-editor {
  }
.e-headless-editor code:not(pre *) {
  background: var(--editor-content-inline-code-bg-color);
  color: var(--editor-content-inline-code-text-color);
}
.e-headless-editor {
  /* ======== Code Block Styles ======== */
}
.e-headless-editor pre {
  background: var(--editor-content-code-block-container-bg-color);
  color: var(--editor-content-text-color);
}
.e-headless-editor pre code {
  background: transparent;
}
.e-headless-editor pre:not(.e-code-block pre) {
  border: 1px solid var(--editor-content-code-block-container-border-color);
}
.e-headless-editor .e-code-block {
  background: var(--editor-content-code-block-container-bg-color);
  border: 1px solid var(--editor-content-code-block-container-border-color);
}
.e-headless-editor {
  /* ======== Divider Blocks Level styles ======== */
}
.e-headless-editor hr[contenteditable=false] {
  border: 2px solid var(--editor-content-divider-border-color);
}
.e-headless-editor {
  /* ======== Table Block Styles ======== */
}
.e-headless-editor .tableWrapper th,
.e-headless-editor .tableWrapper td {
  border: 1px solid var(--editor-content-table-border-color);
}
.e-headless-editor .tableWrapper th {
  background: var(--editor-content-table-header-row-bg-color);
  color: var(--editor-content-table-header-color);
}
.e-headless-editor .tableWrapper tr:has(th) {
  background: var(--editor-content-table-header-row-bg-color);
  color: var(--editor-content-table-header-color);
}
.e-headless-editor .tableWrapper tr:has(td) {
  background: var(--editor-content-table-body-row-bg-color);
  color: var(--editor-content-table-body-color);
}
.e-headless-editor {
  /* ======== Placeholder Styles ======== */
}
.e-headless-editor .e-placeholder-is-empty::before {
  color: var(--editor-content-block-placeholder-color);
}
.e-headless-editor .e-mention-node {
  background-color: rgba(59, 130, 246, 0.14);
  color: inherit;
}
.e-headless-editor .e-mention-node.e-mention-unavailable {
  opacity: 0.6;
}
.e-headless-editor {
  /* ======== RTL Styles ======== */
}
.e-headless-editor.e-rtl blockquote {
  border-left-color: unset;
  border-right-color: var(--editor-content-blockquote-border-color);
}
.e-bigger.e-headless-editor,
.e-bigger .e-headless-editor {
  font-size: 16px;
  font-weight: 400;
  line-height: 1.5;
}
.e-bigger.e-headless-editor blockquote,
.e-bigger .e-headless-editor blockquote {
  border-left-width: 3px;
  padding-left: 8px;
  margin: 8px 0;
}
.e-bigger.e-headless-editor,
.e-bigger .e-headless-editor {
  }
.e-bigger.e-headless-editor ul[data-type=taskList] li > label,
.e-bigger .e-headless-editor ul[data-type=taskList] li > label {
  padding-top: 6px;
  padding-right: 8px;
}
.e-bigger.e-headless-editor ul[data-type=taskList] li > label input,
.e-bigger .e-headless-editor ul[data-type=taskList] li > label input {
  width: 16px;
  height: 16px;
}
.e-bigger.e-headless-editor,
.e-bigger .e-headless-editor {
  }
.e-bigger.e-headless-editor [data-type=collapsible],
.e-bigger .e-headless-editor [data-type=collapsible] {
  margin: 8px 0;
}
.e-bigger.e-headless-editor [data-type=collapsible] .e-collapsible-body-content,
.e-bigger .e-headless-editor [data-type=collapsible] .e-collapsible-body-content {
  padding-left: 28px;
}
.e-bigger.e-headless-editor [data-role=collapsible-header],
.e-bigger .e-headless-editor [data-role=collapsible-header] {
  gap: 12px;
  }
.e-bigger.e-headless-editor [data-role=collapsible-header] .e-toggle-btn,
.e-bigger .e-headless-editor [data-role=collapsible-header] .e-toggle-btn {
  width: 16px;
  height: 16px;
}
.e-bigger.e-headless-editor [data-role=collapsible-header] .e-toggle-btn svg,
.e-bigger .e-headless-editor [data-role=collapsible-header] .e-toggle-btn svg {
  width: 16px;
  height: 16px;
}
.e-bigger.e-headless-editor,
.e-bigger .e-headless-editor {
  }
.e-bigger.e-headless-editor [data-type=callout],
.e-bigger .e-headless-editor [data-type=callout] {
  margin: 8px 0;
}
.e-bigger.e-headless-editor [data-type=callout] .e-callout-icon,
.e-bigger .e-headless-editor [data-type=callout] .e-callout-icon {
  width: 18px;
  height: 18px;
  padding-top: 15px;
}
.e-bigger.e-headless-editor [data-type=callout] .e-callout-icon svg,
.e-bigger .e-headless-editor [data-type=callout] .e-callout-icon svg {
  width: 18px;
  height: 18px;
}
.e-bigger.e-headless-editor,
.e-bigger .e-headless-editor {
  }
.e-bigger.e-headless-editor code:not(pre *),
.e-bigger .e-headless-editor code:not(pre *) {
  font-size: inherit;
  line-height: inherit;
  padding: 2px 4px;
}
.e-bigger.e-headless-editor,
.e-bigger .e-headless-editor {
  }
.e-bigger.e-headless-editor pre,
.e-bigger .e-headless-editor pre {
  padding-left: 24px;
  overflow-x: auto;
  font-size: 16px;
  line-height: 24px;
}
.e-bigger.e-headless-editor pre:not(.e-code-block pre),
.e-bigger .e-headless-editor pre:not(.e-code-block pre) {
  margin: 8px 0;
}
.e-bigger.e-headless-editor .e-code-block,
.e-bigger .e-headless-editor .e-code-block {
  margin: 8px 0;
}
.e-bigger.e-headless-editor .e-code-block pre,
.e-bigger .e-headless-editor .e-code-block pre {
  margin: 0;
}
.e-bigger.e-headless-editor,
.e-bigger .e-headless-editor {
  /* ======== Divider Blocks Level styles ======== */
}
.e-bigger.e-headless-editor hr[contenteditable=false],
.e-bigger .e-headless-editor hr[contenteditable=false] {
  margin-block: 14px;
}
.e-bigger.e-headless-editor,
.e-bigger .e-headless-editor {
  /* ======== Table Block Styles ======== */
}
.e-bigger.e-headless-editor .tableWrapper table th,
.e-bigger .e-headless-editor .tableWrapper table th {
  height: 44px;
  padding: 4px 8px;
  font-size: 16px;
  line-height: 24px;
}
.e-bigger.e-headless-editor .tableWrapper table td,
.e-bigger .e-headless-editor .tableWrapper table td {
  height: 44px;
  padding: 4px 8px;
  font-size: 16px;
  line-height: 24px;
}
.e-bigger.e-headless-editor,
.e-bigger .e-headless-editor {
  /* ======== RTL Styles ======== */
}
.e-bigger.e-headless-editor.e-rtl blockquote,
.e-bigger .e-headless-editor.e-rtl blockquote {
  border-left-width: unset;
  border-right-width: 3px;
  padding: 0 8px 0 0;
}
.e-bigger.e-headless-editor.e-rtl,
.e-bigger .e-headless-editor.e-rtl {
  }
.e-bigger.e-headless-editor.e-rtl [data-type=collapsible] .e-collapsible-body-content,
.e-bigger .e-headless-editor.e-rtl [data-type=collapsible] .e-collapsible-body-content {
  padding-left: unset;
  padding-right: 28px;
}
.e-bigger.e-headless-editor.e-rtl,
.e-bigger .e-headless-editor.e-rtl {
  }
.e-bigger.e-headless-editor.e-rtl ul[data-type=taskList] li > label,
.e-bigger .e-headless-editor.e-rtl ul[data-type=taskList] li > label {
  padding-right: unset;
  padding-left: 8px;
}
`;
