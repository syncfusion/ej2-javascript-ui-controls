/**
 * Browser HTML, Apple Pages/Notes, IDE, plain-text, Markdown and generic normalizers.
 */

import { IClipboardContext, IPasteContext, ISourceNormalizer, ISourceProbe } from '../pipeline/types';
import { collectElements, readStyle, writeStyle, StyleDeclarations, removeNode, unwrap, hasStyleAttr, getStyleAttr } from '../pipeline/dom-utils';
import { plainTextToHtml, htmlToText } from '../pipeline/plain-text';
import { detectMarkdown, markdownToHtml, MARKDOWN_THRESHOLD } from '../pipeline/markdown';
import {
    removeTrackingPixels, removeHiddenElements, expandFontShorthand, convertChecklists, preservePreWhitespace
} from './shared';

/** Computed-style defaults that browsers serialize when copying from web pages. */
const BROWSER_DEFAULTS: { [prop: string]: RegExp } = {
    'font-variant-ligatures': /.*/,
    'font-variant-caps': /^normal$/i,
    'font-variant-numeric': /.*/,
    'font-variant-east-asian': /.*/,
    'font-variant-alternates': /.*/,
    'font-variant-position': /.*/,
    'font-variant': /^normal$/i,
    'font-stretch': /.*/,
    'font-optical-sizing': /.*/,
    'font-kerning': /.*/,
    'font-feature-settings': /.*/,
    'font-variation-settings': /.*/,
    'letter-spacing': /^normal$/i,
    'word-spacing': /^0(px)?$/i,
    'orphans': /.*/,
    'widows': /.*/,
    'text-indent': /^0(px)?$/i,
    'text-transform': /^none$/i,
    'text-decoration-thickness': /.*/,
    'text-decoration-style': /.*/,
    'text-decoration-color': /.*/,
    'text-decoration': /^none$/i,
    'white-space': /^normal$/i,
    'float': /^none$/i,
    'display': /^inline( !important)?$/i,
    'background-color': /^(transparent|rgba\(0,\s*0,\s*0,\s*0\))$/i,
    'font-style': /^normal$/i,
    'font-weight': /^(normal|400)$/i,
    'box-sizing': /.*/,
    'outline': /.*/,
    'scrollbar-color': /.*/,
    'overflow-wrap': /.*/,
    'word-break': /.*/,
    'text-wrap-mode': /.*/,
    'white-space-collapse': /.*/,
    'text-size-adjust': /.*/,
    'caret-color': /.*/,
    'clear': /^none$/i,
    'position': /.*/,
    'top': /.*/,
    'left': /.*/,
    'right': /.*/,
    'bottom': /.*/,
    'z-index': /.*/,
    'cursor': /.*/,
    'visibility': /^visible$/i
};

/**
 * Browser HTML (web pages, web apps).
 * @hidden
 */
export const browserNormalizer: ISourceNormalizer = {
    name: 'browser',
    priority: 5,
    detect: (_clipboard: IClipboardContext, probe: ISourceProbe): number => probe.hasHtml ? 0.35 : 0,
    normalize: (root: HTMLElement, context: IPasteContext): void => {
        normalizeBrowserHtml(root, context);
    }
};

/**
 * Shared browser cleanup (also used by the generic fallback).
 *
 * @param {HTMLElement} root - Root element.
 * @param {IPasteContext} context - Paste context.
 * @returns {void}
 * @hidden
 */
export function normalizeBrowserHtml(root: HTMLElement, context: IPasteContext): void {
    const newlines: NodeListOf<Element> = root.querySelectorAll('br.Apple-interchange-newline');
    for (let i: number = 0; i < newlines.length; i++) {
        removeNode(newlines[i as number]);
    }
    removeHiddenElements(root, context.diagnostics);
    removeTrackingPixels(root, context.diagnostics);
    const elements: Element[] = collectElements(root);
    for (let i: number = 0; i < elements.length; i++) {
        const element: Element = elements[i as number];
        if (!element.parentNode || !hasStyleAttr(element)) {
            continue;
        }
        const declarations: StyleDeclarations = readStyle(element);
        const kept: StyleDeclarations = [];
        for (let d: number = 0; d < declarations.length; d++) {
            const rule: RegExp | undefined = BROWSER_DEFAULTS[declarations[d as number][0]];
            if (!rule || !rule.test(declarations[d as number][1])) {
                kept.push(declarations[d as number]);
            }
        }
        writeStyle(element, kept);
    }
    // `<pre>` blocks copied from code sites: keep only reliable `language-*` classes (sanitizer).
    convertChecklists(root, context.diagnostics);
    context.diagnostics.rule('browser');
}

/**
 * Apple Pages, Notes and TextEdit (Cocoa HTML Writer).
 * @hidden
 */
export const appleNormalizer: ISourceNormalizer = {
    name: 'apple',
    priority: 20,
    usesClassStyles: true,
    detect: (_clipboard: IClipboardContext, probe: ISourceProbe): number => {
        if (probe.generator.indexOf('cocoa html writer') !== -1) {
            return 0.95;
        }
        return 0;
    },
    normalize: (root: HTMLElement, context: IPasteContext): void => {
        const elements: Element[] = collectElements(root);
        for (let i: number = 0; i < elements.length; i++) {
            const element: Element = elements[i as number];
            if (!element.parentNode) {
                continue;
            }
            const cls: string = element.getAttribute('class') || '';
            if (/(^|\s)Apple-converted-space(\s|$)/.test(cls)) {
                unwrap(element);
                continue;
            }
            if (/(^|\s)Apple-tab-span(\s|$)/.test(cls)) {
                element.textContent = (element.textContent || '').replace(/\t/g, '\u00a0\u00a0\u00a0\u00a0');
                unwrap(element);
                continue;
            }
            if (hasStyleAttr(element) && /(^|;)\s*font\s*:/.test(getStyleAttr(element) || '')) {
                expandFontShorthand(element);
            }
            // Cocoa writes `margin: 0.0px 0.0px 0.0px 0.0px` on every paragraph.
            const declarations: StyleDeclarations = readStyle(element);
            const kept: StyleDeclarations = [];
            for (let d: number = 0; d < declarations.length; d++) {
                const prop: string = declarations[d as number][0];
                if ((prop === 'margin' || prop === 'min-height') || prop === 'font-kerning' || prop === '-webkit-text-stroke') {
                    continue;
                }
                kept.push(declarations[d as number]);
            }
            writeStyle(element, kept);
        }
        preservePreWhitespace(root);
        convertChecklists(root, context.diagnostics);
        removeNodeList(root.querySelectorAll('br.Apple-interchange-newline'));
        context.diagnostics.rule('apple');
    }
};

/**
 * Removes every node of a list.
 *
 * @param {NodeListOf<Element>} list - Nodes.
 * @returns {void}
 */
function removeNodeList(list: NodeListOf<Element>): void {
    for (let i: number = 0; i < list.length; i++) {
        removeNode(list[i as number]);
    }
}

/** IDE language identifiers mapped to the editor's code-block languages (reliable mappings only). */
const IDE_LANGUAGES: { [mode: string]: string } = {
    plaintext: 'plaintext', c: 'c', cpp: 'cpp', csharp: 'csharp', css: 'css', diff: 'diff', html: 'html',
    java: 'java', javascript: 'javascript', javascriptreact: 'javascript', php: 'php', python: 'python',
    ruby: 'ruby', sql: 'sql', typescript: 'typescript', typescriptreact: 'typescript', xml: 'xml'
};

/** Monospace families used by IDEs. */
const MONOSPACE: RegExp = /consolas|menlo|monaco|courier|monospace|jetbrains|fira\s*code|source\s*code|cascadia|sf\s*mono|dejavu\s*sans\s*mono|ubuntu\s*mono/i;

/**
 * Collects code lines from an IDE fragment: VS Code writes one `<div>` per line.
 *
 * @param {Element} container - Code container.
 * @returns {string} Code text.
 */
function readCodeLines(container: Element): string {
    let hasLineDivs: boolean = false;
    for (let child: Element | null = container.firstElementChild; child; child = child.nextElementSibling) {
        if (child.tagName.toLowerCase() === 'div') {
            hasLineDivs = true;
            break;
        }
    }
    if (!hasLineDivs) {
        return (container.textContent || '').replace(/\r\n?/g, '\n');
    }
    const lines: string[] = [];
    for (let child: Node | null = container.firstChild; child; child = child.nextSibling) {
        if (child.nodeType === 1 && (child as Element).tagName.toLowerCase() === 'div') {
            lines.push((child.textContent || '').replace(/\r?\n$/, ''));
        } else if (child.nodeType === 1 && (child as Element).tagName.toLowerCase() === 'br') {
            lines.push('');
        } else if (child.nodeType === 3 && (child.nodeValue || '').trim()) {
            lines.push(child.nodeValue || '');
        }
    }
    return lines.join('\n');
}

/**
 * VS Code and other IDEs.
 * @hidden
 */
export const ideNormalizer: ISourceNormalizer = {
    name: 'ide',
    priority: 25,
    detect: (clipboard: IClipboardContext, probe: ISourceProbe): number => {
        if (clipboard.types.indexOf('vscode-editor-data') !== -1) {
            return 0.95;
        }
        const firstTag: number = probe.head.search(/<(div|pre)[^>]*style=/);
        if (firstTag !== -1) {
            const tagEnd: number = probe.head.indexOf('>', firstTag);
            const tag: string = probe.head.slice(firstTag, tagEnd === -1 ? firstTag + 1024 : tagEnd);
            if (/white-space\s*:\s*pre/.test(tag) && MONOSPACE.test(tag) && probe.head.slice(0, firstTag).replace(/<[^>]*>/g, '').trim() === '') {
                return 0.85;
            }
        }
        return 0;
    },
    normalize: (root: HTMLElement, context: IPasteContext): void => {
        let container: Element | null = null;
        const candidates: Element[] = collectElements(root);
        for (let i: number = 0; i < candidates.length; i++) {
            const style: string = getStyleAttr(candidates[i as number]) || '';
            if (/white-space\s*:\s*pre/i.test(style) || candidates[i as number].tagName.toLowerCase() === 'pre') {
                container = candidates[i as number];
                break;
            }
        }
        const code: string = container ? readCodeLines(container) : (context.clipboard.text || htmlToText(root));
        const language: string = IDE_LANGUAGES[(context.clipboard.ideLanguage || '').toLowerCase()] || '';
        const doc: Document = root.ownerDocument as Document;
        const pre: Element = doc.createElement('pre');
        const codeElement: Element = doc.createElement('code');
        if (language) {
            codeElement.setAttribute('class', 'language-' + language);
            pre.setAttribute('data-language', language);
            context.diagnostics.rule('ide:language');
        }
        codeElement.textContent = code;
        pre.appendChild(codeElement);
        while (root.firstChild) {
            root.removeChild(root.firstChild);
        }
        root.appendChild(pre);
        context.diagnostics.rule('ide:code-block');
    }
};

/**
 * Plain text (Notepad and other text-only sources).
 * @hidden
 */
export const plainTextNormalizer: ISourceNormalizer = {
    name: 'plainText',
    priority: 1,
    detect: (clipboard: IClipboardContext, probe: ISourceProbe): number => !probe.hasHtml && clipboard.text ? 0.5 : 0,
    fromText: (text: string): string => plainTextToHtml(text),
    normalize: (): void => { /* text was converted by fromText */ }
};

/**
 * Markdown in plain text.
 * @hidden
 */
export const markdownNormalizer: ISourceNormalizer = {
    name: 'markdown',
    priority: 2,
    detect: (clipboard: IClipboardContext, probe: ISourceProbe): number => {
        if (probe.hasHtml || !clipboard.text) {
            return 0;
        }
        const score: number = detectMarkdown(clipboard.text);
        return score >= MARKDOWN_THRESHOLD ? score : 0;
    },
    fromText: (text: string): string => markdownToHtml(text),
    normalize: (): void => { /* text was converted by fromText */ }
};

/**
 * Generic fallback for unknown, ambiguous or unsupported sources (PowerPoint,
 * LibreOffice, Notion, Confluence, PDF viewers...). Applies only the browser cleanup.
 * @hidden
 */
export const genericNormalizer: ISourceNormalizer = {
    name: 'generic',
    priority: 0,
    detect: (): number => 0,
    fromText: (text: string): string => plainTextToHtml(text),
    normalize: (root: HTMLElement, context: IPasteContext): void => {
        normalizeBrowserHtml(root, context);
    }
};
