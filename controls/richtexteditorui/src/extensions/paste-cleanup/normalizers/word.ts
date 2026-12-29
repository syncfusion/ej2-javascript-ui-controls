/**
 * Microsoft Word (desktop and Word for the web) normalizer.
 *
 * - Converts Word "fake" lists (paragraphs styled `mso-list:lN levelM lfoK`) into
 *   nested semantic `<ul>`/`<ol>` lists, using the `@list` definitions of the raw
 *   style sheet for the list type and falling back to the marker text.
 * - Removes Office-only markup (`<o:p>`, comment lists, list markers, Word for the
 *   web run wrappers) and maps Word highlight to `background-color`.
 * - Maps `MsoTitle`/`MsoSubtitle` paragraphs to headings.
 * Images are handled by the shared image stage (RTF picture recovery).
 */

import { IClipboardContext, IPasteContext, ISourceNormalizer, ISourceProbe, IStyleSheet, ITagStyleRules } from '../pipeline/types';
import {
    collectElements, unwrap, removeNode, readStyle, writeStyle, StyleDeclarations, getDeclaration, renameElement,
    parseStyle, setDeclaration, getStyleAttr, setStyleAttr, removeStyleAttr
} from '../pipeline/dom-utils';
import { mergeAdjacentLists, unwrapWhere, semanticizeSpan, nestByAriaLevel } from './shared';

/**
 * Tag-name style-sheet rules applied for Word, Outlook and OneNote: headings only.
 * Word keeps the look of `Heading 1..6` in bare `h1 { ... }` rules, while its bare
 * `p { ... }` / `li { ... }` rules are fallbacks for unstyled paragraphs and are not applied.
 *
 * @hidden
 */
export const OFFICE_TAG_STYLE_RULES: ITagStyleRules = Object.freeze({
    tags: Object.freeze(['h1', 'h2', 'h3', 'h4', 'h5', 'h6'])
}) as ITagStyleRules;

/** Parsed `mso-list` reference of one paragraph. */
interface IListInfo {
    readonly id: string;
    readonly level: number;
}

/** Word `mso-level-number-format` -> CSS `list-style-type`. */
const NUMBER_FORMATS: { [format: string]: string } = {
    'alpha-lower': 'lower-alpha',
    'alpha-upper': 'upper-alpha',
    'roman-lower': 'lower-roman',
    'roman-upper': 'upper-roman',
    'arabic-leading-zero': 'decimal-leading-zero'
};

/**
 * Reads the `mso-list` reference from a paragraph style.
 *
 * @param {Element} element - Paragraph.
 * @returns {IListInfo | null} List info, or `null` when the paragraph is not a list item.
 * @hidden
 */
export function readListInfo(element: Element): IListInfo | null {
    const style: string = getStyleAttr(element) || '';
    if (style.indexOf('mso-list') === -1) {
        return null;
    }
    const match: RegExpMatchArray | null = /mso-list\s*:\s*(l\d+)\s+level(\d+)/i.exec(style);
    if (!match) {
        return null;
    }
    return { id: match[1].toLowerCase(), level: Math.max(1, Math.min(9, parseInt(match[2], 10))) };
}

/**
 * Determines list tag and style from the Word list definition or the marker text.
 *
 * @param {IListInfo} info - List reference.
 * @param {string} marker - Marker text removed from the paragraph.
 * @param {IStyleSheet} sheet - Raw style sheet.
 * @returns {Object} List description (`tag`, `styleType`, `start`).
 * @hidden
 */
export function describeList(info: IListInfo, marker: string, sheet: IStyleSheet): { tag: string; styleType: string; start: number } {
    const definition: string = sheet.lists[info.id + ':level' + info.level] || '';
    if (definition) {
        const declarations: StyleDeclarations = parseStyle(definition);
        const format: string = getDeclaration(declarations, 'mso-level-number-format').toLowerCase();
        const start: number = parseInt(getDeclaration(declarations, 'mso-level-start-at'), 10) || 1;
        if (format === 'bullet' || format === 'image' || (!format && /^[^\w\d]/.test(getDeclaration(declarations, 'mso-level-text').replace(/['"\\]/g, '')))) {
            return { tag: 'ul', styleType: '', start: 1 };
        }
        return { tag: 'ol', styleType: NUMBER_FORMATS[format as string] || '', start: start };
    }
    const text: string = marker.replace(/[\s\u00a0]+/g, '');
    const ordered: RegExpMatchArray | null = /^(\d+|[a-z]{1,3}|[ivxlcdm]+)[.)]$/i.exec(text);
    if (ordered) {
        const token: string = ordered[1];
        let styleType: string = '';
        let start: number = 1;
        if (/^\d+$/.test(token)) {
            start = parseInt(token, 10);
        } else if (/^[ivxlcdm]+$/i.test(token) && token.length > 1) {
            styleType = token === token.toLowerCase() ? 'lower-roman' : 'upper-roman';
        } else {
            styleType = token === token.toLowerCase() ? 'lower-alpha' : 'upper-alpha';
            start = token.toLowerCase().charCodeAt(0) - 96;
        }
        return { tag: 'ol', styleType: styleType, start: start > 0 ? start : 1 };
    }
    return { tag: 'ul', styleType: '', start: 1 };
}

/**
 * Removes the visible list marker from a Word list paragraph and returns its text.
 *
 * @param {Element} paragraph - Paragraph.
 * @returns {string} Marker text.
 */
function removeMarker(paragraph: Element): string {
    let marker: string = '';
    const ignored: Element[] = [];
    const spans: NodeListOf<Element> = paragraph.querySelectorAll('span');
    for (let i: number = 0; i < spans.length; i++) {
        const style: string = (getStyleAttr(spans[i as number]) || '').replace(/\s+/g, '').toLowerCase();
        if (style.indexOf('mso-list:ignore') !== -1) {
            ignored.push(spans[i as number]);
        }
    }
    for (let i: number = 0; i < ignored.length; i++) {
        if (ignored[i as number].parentNode) {
            marker += ignored[i as number].textContent || '';
            removeNode(ignored[i as number]);
        }
    }
    if (!ignored.length) {
        // No explicit marker span: strip a leading bullet/number token from the first text node.
        const doc: Document = paragraph.ownerDocument as Document;
        const walker: TreeWalker = doc.createTreeWalker(paragraph, 4);
        if (walker.nextNode()) {
            const textNode: Text = walker.currentNode as Text;
            const value: string = textNode.nodeValue || '';
            const match: RegExpMatchArray | null = /^[\s\u00a0]*([\u00b7\u2022\u25aa\u25cf\u25cb\u2013o\u00a7\uf0b7\uf0a7\uf0d8-]|\(?(?:\d+|[a-z]{1,3})[.)])[\s\u00a0]+/i.exec(value);
            if (match) {
                marker = match[1];
                textNode.nodeValue = value.slice(match[0].length);
            }
        }
    }
    return marker;
}

/**
 * Converts consecutive Word list paragraphs into nested lists.
 *
 * @param {HTMLElement} root - Root element.
 * @param {IPasteContext} context - Paste context.
 * @returns {void}
 * @hidden
 */
export function convertWordLists(root: HTMLElement, context: IPasteContext): void {
    const paragraphs: Element[] = collectElements(root).filter((element: Element): boolean =>
        /^(p|h[1-6]|div)$/i.test(element.tagName) && readListInfo(element) !== null);
    if (!paragraphs.length) {
        return;
    }
    const doc: Document = root.ownerDocument as Document;
    let stack: { level: number; list: Element; id: string }[] = [];
    let previous: Element | null = null;
    for (let i: number = 0; i < paragraphs.length; i++) {
        const paragraph: Element = paragraphs[i as number];
        const info: IListInfo = readListInfo(paragraph) as IListInfo;
        const contiguous: boolean = !!previous && previous.parentNode === paragraph.parentNode && nextNonEmpty(previous) === paragraph;
        if (!contiguous) {
            stack = [];
        }
        const marker: string = removeMarker(paragraph);
        const description: { tag: string; styleType: string; start: number } = describeList(info, marker, context.styleSheet);
        while (stack.length && (stack[stack.length - 1].level > info.level ||
            (stack[stack.length - 1].level === info.level && stack[stack.length - 1].list.tagName.toLowerCase() !== description.tag))) {
            stack.pop();
        }
        let list: Element;
        if (stack.length && stack[stack.length - 1].level === info.level) {
            list = stack[stack.length - 1].list;
        } else {
            list = doc.createElement(description.tag);
            if (description.styleType) {
                setStyleAttr(list, 'list-style-type: ' + description.styleType);
            }
            if (description.tag === 'ol' && description.start > 1) {
                list.setAttribute('start', String(description.start));
            }
            const parentItem: Element | null = stack.length ? stack[stack.length - 1].list.lastElementChild : null;
            if (parentItem) {
                parentItem.appendChild(list);
            } else {
                paragraph.parentNode.insertBefore(list, paragraph);
            }
            stack.push({ level: info.level, list: list, id: info.id });
        }
        const item: Element = doc.createElement('li');
        const declarations: StyleDeclarations = readStyle(paragraph);
        const align: string = getDeclaration(declarations, 'text-align');
        const kept: StyleDeclarations = [];
        if (align && align !== 'left' && align !== 'justify') {
            setDeclaration(kept, 'text-align', align);
        }
        writeStyle(item, kept);
        const heading: boolean = /^h[1-6]$/i.test(paragraph.tagName);
        if (heading) {
            item.appendChild(renameElement(paragraph, paragraph.tagName.toLowerCase(), ['style']));
            removeStyleAttr(item.firstChild as Element);
        } else {
            while (paragraph.firstChild) {
                item.appendChild(paragraph.firstChild);
            }
            removeNode(paragraph);
        }
        list.appendChild(item);
        // The next contiguous paragraph sits right after the outermost list of the current run.
        previous = stack[0].list;
        context.diagnostics.rule('word:list');
    }
}

/**
 * Returns the next sibling element, skipping whitespace-only text and empty `<o:p>` paragraphs.
 *
 * @param {Element} element - Element.
 * @returns {Element | null} Next element.
 */
function nextNonEmpty(element: Element): Element | null {
    let node: Node | null = element.nextSibling;
    while (node && node.nodeType !== 1) {
        if (node.nodeType === 3 && (node.nodeValue || '').trim()) {
            return null;
        }
        node = node.nextSibling;
    }
    return node as Element | null;
}

/**
 * Word-specific cleanup shared with Outlook and OneNote.
 *
 * @param {HTMLElement} root - Root element.
 * @param {IPasteContext} context - Paste context.
 * @returns {void}
 * @hidden
 */
export function cleanupOfficeMarkup(root: HTMLElement, context: IPasteContext): void {
    const elements: Element[] = collectElements(root);
    for (let i: number = 0; i < elements.length; i++) {
        const element: Element = elements[i as number];
        if (!element.parentNode) {
            continue;
        }
        const tag: string = element.tagName.toLowerCase();
        const style: string = (getStyleAttr(element) || '').toLowerCase();
        if (style.indexOf('mso-element:comment-list') !== -1 || style.indexOf('mso-element:comment') !== -1 ||
            (element.getAttribute('class') || '').toLowerCase() === 'msocommentreference') {
            removeNode(element);
            context.diagnostics.rule('word:comments');
            continue;
        }
        if (tag === 'div' && /^WordSection\d+$/i.test((element.getAttribute('class') || '').trim())) {
            // Word's page-section wrapper is layout, not content structure: it would
            // otherwise become one block container around the whole paste.
            unwrap(element);
            context.diagnostics.rule('word:section');
            continue;
        }
        if (tag === 'o:p') {
            if (!(element.textContent || '').replace(/[\s\u00a0]/g, '')) {
                // `<o:p>&nbsp;</o:p>` marks an empty paragraph; keep the paragraph empty.
                removeNode(element);
            } else {
                unwrap(element);
            }
            continue;
        }
        if (style.indexOf('mso-highlight') !== -1) {
            const declarations: StyleDeclarations = readStyle(element);
            const highlight: string = getDeclaration(declarations, 'mso-highlight');
            if (highlight && !getDeclaration(declarations, 'background-color') && highlight !== 'none') {
                declarations.push(['background-color', highlight]);
                writeStyle(element, declarations);
                context.diagnostics.rule('word:highlight');
            }
        }
        const className: string = (element.getAttribute('class') || '').toLowerCase();
        if (tag === 'p' && className === 'msotitle') {
            renameElement(element, 'h1', ['style']);
            context.diagnostics.rule('word:title');
        } else if (tag === 'p' && className === 'msosubtitle') {
            renameElement(element, 'h2', ['style']);
            context.diagnostics.rule('word:subtitle');
        }
    }
}

/** Blocks removed when a tracked deletion leaves them without content. */
const TRACKED_BLOCKS: { [tag: string]: boolean } = {
    p: true, li: true, tr: true, h1: true, h2: true, h3: true, h4: true, h5: true, h6: true, blockquote: true
};

/**
 * Returns true when `element` is inside one of `containers`.
 *
 * @param {Element} element - Element.
 * @param {Element[]} containers - Candidate ancestors.
 * @returns {boolean} True when an ancestor is listed.
 */
function containedIn(element: Element, containers: Element[]): boolean {
    for (let i: number = 0; i < containers.length; i++) {
        if (containers[i as number] !== element && containers[i as number].contains(element)) {
            return true;
        }
    }
    return false;
}

/**
 * Applies Word tracked changes as "accept all": the pasted content is the final text.
 *
 * Word, Outlook and OneNote export revisions as `<del cite datetime>` / `<ins cite datetime>`,
 * usually wrapped in `span.msoDel` / `span.msoIns` (export-only styles that draw red
 * strikethrough and teal underline), and formatting revisions as `span.msoChangeProp`.
 * - Deletions are removed together with their content. A paragraph, list item, row or
 *   heading left without text (and without images) by a deletion is removed too.
 * - Insertions are unwrapped: their content is kept without revision styling.
 * - Formatting revisions are unwrapped: the content is kept with its current formatting.
 * A `<del>` without revision metadata (`cite`/`datetime`) outside `span.msoDel` is a
 * real strikethrough and is kept.
 *
 * @param {HTMLElement} root - Root element.
 * @param {IPasteContext} context - Paste context.
 * @returns {void}
 * @hidden
 */
export function acceptTrackedChanges(root: HTMLElement, context: IPasteContext): void {
    const deletions: Element[] = [];
    const unwraps: Element[] = [];
    const elements: Element[] = collectElements(root);
    for (let i: number = 0; i < elements.length; i++) {
        const element: Element = elements[i as number];
        const tag: string = element.tagName.toLowerCase();
        const className: string = ' ' + (element.getAttribute('class') || '').toLowerCase() + ' ';
        const revision: boolean = element.hasAttribute('cite') || element.hasAttribute('datetime');
        if ((tag === 'del' && revision) || className.indexOf(' msodel ') !== -1) {
            // A `<del>` inside `span.msoDel` is the same revision: keep the outermost only.
            if (!containedIn(element, deletions)) {
                deletions.push(element);
            }
        } else if ((tag === 'ins' && revision) || className.indexOf(' msoins ') !== -1 ||
            className.indexOf(' msochangeprop ') !== -1) {
            unwraps.push(element);
        }
    }
    if (!deletions.length && !unwraps.length) {
        return;
    }
    const touched: Element[] = [];
    for (let i: number = 0; i < deletions.length; i++) {
        const deletion: Element = deletions[i as number];
        if (!deletion.parentNode) {
            continue;
        }
        let block: Element | null = deletion.parentElement;
        while (block && block !== root && !TRACKED_BLOCKS[block.tagName.toLowerCase()]) {
            block = block.parentElement;
        }
        if (block && block !== root && touched.indexOf(block) === -1) {
            touched.push(block);
        }
        removeNode(deletion);
    }
    // An `<ins>` inside `span.msoIns` is the same revision: count the outermost only.
    let accepted: number = 0;
    for (let i: number = 0; i < unwraps.length; i++) {
        if (!containedIn(unwraps[i as number], unwraps)) {
            accepted++;
        }
    }
    for (let i: number = 0; i < unwraps.length; i++) {
        if (unwraps[i as number].parentNode) {
            unwrap(unwraps[i as number]);
        }
    }
    for (let i: number = 0; i < touched.length; i++) {
        const block: Element = touched[i as number];
        if (block.parentNode && !(block.textContent || '').replace(/[\s\u00a0]/g, '') && !block.querySelector('img')) {
            removeNode(block);
        }
    }
    context.diagnostics.rule('word:tracked-changes:' + deletions.length + '-deleted:' + accepted + '-accepted');
}

/** Word for the web container elements (divs/spans) whose children are the content. */
const ONLINE_CONTAINER: RegExp = /(^|\s)(OutlineElement|ListContainerWrapper|TableContainer|TableCellContent|WACImageContainer|BlobObject|FieldRange|TextRun|NormalTextRun)(\s|$)/;

/** Word for the web decoration elements (cell border covers, insert handles, image frames). */
const ONLINE_DECORATION: RegExp = /(^|\s)(TableCell(Left|Right|Top|Bottom)BorderCover|TableInsert\w*|TableColumnResize\w*|WACImageBorder|WACImageOverlay)(\s|$)/;

/** Proofing marks: spelling/grammar squiggles drawn with backgrounds and borders. */
const ONLINE_PROOFING: RegExp = /(^|\s)(SpellingError\w*|ContextualSpellingAndGrammarError\w*|GrammarError\w*|AdvancedProofingIssue\w*|SimilarityHighlight\w*)(\s|$)/;

/** Style properties that only draw proofing marks. */
const PROOFING_PROPS: { [prop: string]: boolean } = {
    'background-image': true, 'background-repeat': true, 'background-position': true, 'background-size': true,
    'border-bottom': true, 'border-bottom-width': true, 'border-bottom-style': true, 'border-bottom-color': true
};

/** Run-level style properties that only reflect the Word for the web canvas. */
const ONLINE_RUN_NOISE: { [prop: string]: boolean } = {
    'line-height': true, 'font-variant-ligatures': true, 'font-kerning': true, 'user-select': true, 'padding': true,
    'margin': true, '-webkit-user-drag': true
};

/**
 * True when every value of a shorthand such as `padding: 0px 0px` is zero.
 *
 * @param {string} value - The declaration value.
 * @returns {boolean} - Whether all parts are zero.
 */
function isZeroLength(value: string): boolean {
    return value.trim().split(/\s+/).every((part: string): boolean => part === '0' || part === '0px');
}

/**
 * Collects the elements matching a class pattern, in document order.
 *
 * @param {HTMLElement} root - Root element.
 * @param {RegExp} pattern - Class pattern.
 * @returns {Element[]} Matching elements.
 */
function byClass(root: HTMLElement, pattern: RegExp): Element[] {
    const all: Element[] = collectElements(root);
    const result: Element[] = [];
    for (let i: number = 0; i < all.length; i++) {
        if (pattern.test(all[i as number].getAttribute('class') || '')) {
            result.push(all[i as number]);
        }
    }
    return result;
}

/**
 * Word for the web (Word Online) clipboard HTML.
 *
 * Every block sits in an `OutlineElement` div and every run in `TextRun` /
 * `NormalTextRun` spans carrying the formatting as inline style. Headings are
 * `p[role=heading][aria-level]`; each list item has its own `ListContainerWrapper`
 * with the level in `data-aria-level`; tables sit in `TableContainer` with
 * `TableCellContent` cell wrappers and empty border-cover divs; soft breaks are
 * `LineBreakBlob` spans; proofing squiggles are background images on the runs;
 * `EOP` spans mark paragraph ends.
 *
 * @param {HTMLElement} root - Root element.
 * @param {IPasteContext} context - Paste context.
 * @returns {void}
 */
function cleanupWordOnline(root: HTMLElement, context: IPasteContext): void {
    const diagnostics: IPasteContext['diagnostics'] = context.diagnostics;
    // End-of-paragraph markers carry only a non-breaking space.
    const eops: NodeListOf<Element> = root.querySelectorAll('span.EOP,span.eop');
    for (let i: number = 0; i < eops.length; i++) {
        if (!(eops[i as number].textContent || '').replace(/[\s\u00a0]/g, '')) {
            removeNode(eops[i as number]);
        }
    }
    // Decorations carry no content.
    const decorations: Element[] = byClass(root, ONLINE_DECORATION);
    for (let i: number = 0; i < decorations.length; i++) {
        const element: Element = decorations[i as number];
        if (!(element.textContent || '').trim() && !element.querySelector('img')) {
            removeNode(element);
        }
    }
    // Soft line breaks: keep only the <br>.
    const breaks: Element[] = byClass(root, /(^|\s)LineBreakBlob(\s|$)/);
    for (let i: number = 0; i < breaks.length; i++) {
        const blob: Element = breaks[i as number];
        const br: Element | null = blob.querySelector('br');
        if (br && blob.parentNode) {
            blob.parentNode.replaceChild(br, blob);
        }
    }
    // Proofing squiggles.
    const proofing: Element[] = byClass(root, ONLINE_PROOFING);
    for (let i: number = 0; i < proofing.length; i++) {
        const declarations: StyleDeclarations = readStyle(proofing[i as number]).filter(
            (d: [string, string]): boolean => !PROOFING_PROPS[d[0]]);
        writeStyle(proofing[i as number], declarations);
    }
    // Headings are paragraphs with an ARIA heading role.
    const headings: NodeListOf<Element> = root.querySelectorAll('p[role="heading"]');
    for (let i: number = 0; i < headings.length; i++) {
        const level: number = Math.min(6, Math.max(1, parseInt(headings[i as number].getAttribute('aria-level') || '1', 10) || 1));
        renameElement(headings[i as number], 'h' + level, ['style', 'dir']);
    }
    if (headings.length) {
        diagnostics.rule('word:online-headings');
    }
    // List levels.
    const items: NodeListOf<Element> = root.querySelectorAll('li[data-aria-level]');
    for (let i: number = 0; i < items.length; i++) {
        items[i as number].setAttribute('aria-level', items[i as number].getAttribute('data-aria-level') || '1');
        items[i as number].removeAttribute('data-aria-level');
    }
    // Runs: formatting becomes semantic marks; spans keep only meaningful styles.
    const runs: Element[] = byClass(root, /(^|\s)(TextRun|NormalTextRun)(\s|$)/);
    for (let i: number = runs.length - 1; i >= 0; i--) {
        const run: Element = runs[i as number];
        if (run.tagName.toLowerCase() !== 'span' || !run.parentNode) {
            continue;
        }
        writeStyle(run, readStyle(run).filter((d: [string, string]): boolean => !ONLINE_RUN_NOISE[d[0]]));
        semanticizeSpan(run, diagnostics);
        if (readStyle(run).length) {
            run.removeAttribute('class');
        } else {
            unwrap(run);
        }
    }
    // Blocks: zero padding and canvas-only properties.
    const blocks: NodeListOf<Element> = root.querySelectorAll('p,h1,h2,h3,h4,h5,h6,li,td,th,table');
    for (let i: number = 0; i < blocks.length; i++) {
        const style: string | null = getStyleAttr(blocks[i as number]);
        if (style && /padding|user-select/i.test(style)) {
            writeStyle(blocks[i as number], readStyle(blocks[i as number]).filter((d: [string, string]): boolean =>
                d[0] !== 'user-select' && !(d[0] === 'padding' && isZeroLength(d[1]))));
        }
    }
    // Containers (never list items, table parts, paragraphs or images).
    const unwrapped: number = unwrapWhere(root, (element: Element): boolean => {
        const tag: string = element.tagName.toLowerCase();
        return (tag === 'div' || tag === 'span') && ONLINE_CONTAINER.test(element.getAttribute('class') || '');
    });
    if (unwrapped || items.length) {
        nestByAriaLevel(root, diagnostics);
        mergeAdjacentLists(root);
        diagnostics.rule('word:online');
    }
}

/**
 * Word normalizer.
 * @hidden
 */
export const wordNormalizer: ISourceNormalizer = {
    name: 'word',
    priority: 20,
    usesClassStyles: true,
    tagStyleRules: OFFICE_TAG_STYLE_RULES,
    removeEmptyParagraphs: true,
    detect: (_clipboard: IClipboardContext, probe: ISourceProbe): number => {
        if (probe.progId.indexOf('word.document') !== -1) {
            return 0.95;
        }
        if (probe.generator.indexOf('microsoft word') !== -1 || probe.head.indexOf('urn:schemas-microsoft-com:office:word') !== -1) {
            return 0.9;
        }
        if (/class="?(outlineelement|textrun|normaltextrun)|data-ccp-props|paraid=/.test(probe.head)) {
            return 0.85;
        }
        if (/class=["']?mso(normal|listparagraph)/.test(probe.head)) {
            return 0.7;
        }
        return probe.head.indexOf('mso-') !== -1 ? 0.45 : 0;
    },
    normalize: (root: HTMLElement, context: IPasteContext): void => {
        acceptTrackedChanges(root, context);
        cleanupWordOnline(root, context);
        convertWordLists(root, context);
        cleanupOfficeMarkup(root, context);
    }
};
