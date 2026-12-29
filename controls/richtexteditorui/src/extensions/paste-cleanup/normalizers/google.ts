/**
 * Google Docs and Google Sheets normalizers.
 *
 * Google Docs wraps the whole fragment in `<b style="font-weight:normal" id="docs-internal-guid-...">`
 * and expresses every inline format as CSS on spans. The normalizer removes the
 * wrapper, converts span CSS into semantic elements, rebuilds list nesting from
 * `aria-level`, converts checklists and preserves `white-space: pre-wrap` spacing.
 * Hosted `googleusercontent.com` images are kept (never uploaded).
 *
 * Google Sheets keeps the table and removes the origin wrapper and `data-sheets-*` attributes.
 */

import { IClipboardContext, IPasteContext, ISourceNormalizer, ISourceProbe } from '../pipeline/types';
import { collectElements, unwrap, readStyle, writeStyle, StyleDeclarations, getDeclaration } from '../pipeline/dom-utils';
import { semanticizeSpan, nestByAriaLevel, convertChecklists, preservePreWhitespace } from './shared';

/** Google Docs defaults that carry no formatting. */
const DOCS_DEFAULTS: { [prop: string]: RegExp } = {
    'font-variant': /^normal$/i,
    'font-variant-ligatures': /.*/,
    'font-variant-east-asian': /.*/,
    'font-variant-alternates': /.*/,
    'font-variant-numeric': /.*/,
    'font-variant-position': /.*/,
    'text-decoration-skip-ink': /.*/,
    'background-color': /^transparent$/i,
    'vertical-align': /^baseline$/i,
    'margin-top': /^0(px|pt)?$/i,
    'margin-bottom': /^0(px|pt)?$/i,
    'font-weight': /^(normal|400)$/i,
    'font-style': /^normal$/i,
    'text-decoration': /^none$/i
};

/**
 * Google Docs.
 * @hidden
 */
export const googleDocsNormalizer: ISourceNormalizer = {
    name: 'googleDocs',
    priority: 30,
    detect: (_clipboard: IClipboardContext, probe: ISourceProbe): number =>
        probe.head.indexOf('id="docs-internal-guid') !== -1 || probe.head.indexOf('id=docs-internal-guid') !== -1 ? 0.95 : 0,
    normalize: (root: HTMLElement, context: IPasteContext): void => {
        // 1. Remove the internal wrapper (a `<b>` that is NOT bold).
        const wrappers: NodeListOf<Element> = root.querySelectorAll('[id^="docs-internal-guid"]');
        for (let i: number = 0; i < wrappers.length; i++) {
            unwrap(wrappers[i as number]);
            context.diagnostics.rule('gdocs:wrapper');
        }
        preservePreWhitespace(root);
        const elements: Element[] = collectElements(root);
        for (let i: number = 0; i < elements.length; i++) {
            const element: Element = elements[i as number];
            if (!element.parentNode) {
                continue;
            }
            const declarations: StyleDeclarations = readStyle(element);
            if (declarations.length) {
                const kept: StyleDeclarations = [];
                for (let d: number = 0; d < declarations.length; d++) {
                    const rule: RegExp | undefined = DOCS_DEFAULTS[declarations[d as number][0]];
                    if (!rule || !rule.test(declarations[d as number][1])) {
                        kept.push(declarations[d as number]);
                    }
                }
                writeStyle(element, kept);
            }
            const tag: string = element.tagName.toLowerCase();
            if (tag === 'span') {
                semanticizeSpan(element, context.diagnostics);
            } else if ((tag === 'b' || tag === 'strong') && /^(normal|400)$/.test(getDeclaration(readStyle(element), 'font-weight'))) {
                unwrap(element);
            }
        }
        nestByAriaLevel(root, context.diagnostics);
        convertChecklists(root, context.diagnostics);
        context.diagnostics.rule('gdocs');
    }
};

/**
 * Google Sheets.
 * @hidden
 */
export const googleSheetsNormalizer: ISourceNormalizer = {
    name: 'googleSheets',
    priority: 35,
    detect: (_clipboard: IClipboardContext, probe: ISourceProbe): number =>
        probe.head.indexOf('google-sheets-html-origin') !== -1 ? 0.95 : 0,
    normalize: (root: HTMLElement, context: IPasteContext): void => {
        const origin: NodeListOf<Element> = root.querySelectorAll('google-sheets-html-origin');
        for (let i: number = 0; i < origin.length; i++) {
            unwrap(origin[i as number]);
        }
        const elements: Element[] = collectElements(root);
        for (let i: number = 0; i < elements.length; i++) {
            const element: Element = elements[i as number];
            const tag: string = element.tagName.toLowerCase();
            if (tag !== 'td' && tag !== 'th' && tag !== 'table') {
                continue;
            }
            const declarations: StyleDeclarations = readStyle(element);
            const kept: StyleDeclarations = [];
            for (let d: number = 0; d < declarations.length; d++) {
                const prop: string = declarations[d as number][0];
                if (prop === 'overflow' || prop.indexOf('padding') === 0 || prop === 'wrap-strategy' || prop === 'table-layout') {
                    continue;
                }
                kept.push(declarations[d as number]);
            }
            writeStyle(element, kept);
        }
        context.diagnostics.rule('gsheets');
    }
};
