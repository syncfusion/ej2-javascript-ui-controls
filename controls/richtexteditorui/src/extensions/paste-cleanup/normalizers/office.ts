/**
 * Excel, Outlook and OneNote normalizers.
 *
 * Excel keeps table structure, cell text, fills, borders, alignment and font
 * formatting resolved from the class style sheet. Outlook reuses the Word rules
 * and additionally flattens signature layout tables and drops tracking pixels.
 * OneNote reuses the Word rules and flattens its single-cell outline tables.
 */

import { IClipboardContext, IPasteContext, ISourceNormalizer, ISourceProbe, ITagStyleRules } from '../pipeline/types';
import { collectElements, StyleDeclarations, removeNode, isVisuallyEmpty, rewriteStyle, StyleMemo } from '../pipeline/dom-utils';
import { convertWordLists, cleanupOfficeMarkup, acceptTrackedChanges, OFFICE_TAG_STYLE_RULES } from './word';
import { flattenLayoutTables, mergeAdjacentLists, removeTrackingPixels } from './shared';

/**
 * Excel-specific cell cleanup: resolves Office colour keywords and removes values
 * that only express Excel defaults.
 *
 * @param {HTMLElement} root - Root element.
 * @param {IPasteContext} context - Paste context.
 * @returns {void}
 */
function normalizeExcelCells(root: HTMLElement, context: IPasteContext): void {
    const elements: Element[] = collectElements(root);
    const memo: StyleMemo = {};
    let widths: number = 0;
    for (let i: number = 0; i < elements.length; i++) {
        const element: Element = elements[i as number];
        const tag: string = element.tagName.toLowerCase();
        if (tag === 'col') {
            widths++;
            continue;
        }
        if (tag !== 'td' && tag !== 'th' && tag !== 'table' && tag !== 'tr') {
            continue;
        }
        rewriteStyle(element, memo, (declarations: StyleDeclarations): StyleDeclarations => {
            const kept: StyleDeclarations = [];
            for (let d: number = 0; d < declarations.length; d++) {
                const prop: string = declarations[d as number][0];
                let value: string = declarations[d as number][1];
                if (prop === 'text-align' && /^general$/i.test(value)) {
                    continue;
                }
                if (prop === 'white-space' || prop === 'padding' || prop.indexOf('padding-') === 0) {
                    continue;
                }
                if (prop.indexOf('border') === 0) {
                    value = value.replace(/windowtext/gi, '#000000');
                    if (/^\s*none\s*$/i.test(value)) {
                        continue;
                    }
                }
                kept.push([prop, value]);
            }
            return kept;
        });
    }
    if (widths) {
        // The editor table schema does not model column widths; record the limitation.
        context.diagnostics.rule('excel:column-widths-not-modelled');
    }
    context.diagnostics.rule('excel:cells');
}

/**
 * Tag-name style-sheet rules applied for Excel: the workbook font and colour of cells.
 *
 * @hidden
 */
export const EXCEL_TAG_STYLE_RULES: ITagStyleRules = Object.freeze({
    tags: Object.freeze(['td', 'th']),
    properties: Object.freeze(['font-family', 'font-size', 'color'])
}) as ITagStyleRules;

/**
 * Excel and Excel for the web.
 * @hidden
 */
export const excelNormalizer: ISourceNormalizer = {
    name: 'excel',
    priority: 25,
    usesClassStyles: true,
    // Cells with default formatting have no class: the workbook font lives only in the
    // bare `td { ... }` rule. Only font and colour are taken from it (not the bottom
    // alignment, nowrap, borders or padding of Excel's defaults).
    tagStyleRules: EXCEL_TAG_STYLE_RULES,
    detect: (_clipboard: IClipboardContext, probe: ISourceProbe): number => {
        if (probe.progId.indexOf('excel.sheet') !== -1 || probe.generator.indexOf('microsoft excel') !== -1 ||
            probe.head.indexOf('urn:schemas-microsoft-com:office:excel') !== -1) {
            return 0.95;
        }
        if (/<td[^>]*\sx:(num|str|fmla)/.test(probe.head)) {
            return 0.8;
        }
        return 0;
    },
    normalize: (root: HTMLElement, context: IPasteContext): void => {
        normalizeExcelCells(root, context);
    }
};

/**
 * Outlook desktop / Outlook on the web and other Word-based email clients.
 * @hidden
 */
export const outlookNormalizer: ISourceNormalizer = {
    name: 'outlook',
    priority: 30,
    usesClassStyles: true,
    tagStyleRules: OFFICE_TAG_STYLE_RULES,
    removeEmptyParagraphs: true,
    detect: (_clipboard: IClipboardContext, probe: ISourceProbe): number => {
        // Outlook writes a Word generator marked "filtered" and usually a `Word.Document`
        // ProgId, which the Word detector scores 0.95: report a higher confidence so
        // Outlook mail is not cleaned as a Word document (layout tables are kept there).
        if (probe.generator.indexOf('microsoft word') !== -1 && probe.generator.indexOf('filtered') !== -1) {
            return 0.97;
        }
        if (/x_msonormal|elementtoproof|divrplyfwdmsg|appendonsend|ms-outlook|x_wordsection/.test(probe.head)) {
            return 0.92;
        }
        if (probe.head.indexOf('src="cid:') !== -1 || probe.head.indexOf('src=cid:') !== -1) {
            return 0.75;
        }
        return 0;
    },
    normalize: (root: HTMLElement, context: IPasteContext): void => {
        acceptTrackedChanges(root, context);
        removeTrackingPixels(root, context.diagnostics);
        convertWordLists(root, context);
        cleanupOfficeMarkup(root, context);
        flattenLayoutTables(root, context.diagnostics, true);
        context.diagnostics.rule('outlook');
    }
};

/**
 * OneNote.
 * @hidden
 */
export const oneNoteNormalizer: ISourceNormalizer = {
    name: 'oneNote',
    priority: 30,
    usesClassStyles: true,
    tagStyleRules: OFFICE_TAG_STYLE_RULES,
    detect: (_clipboard: IClipboardContext, probe: ISourceProbe): number => {
        if (probe.generator.indexOf('onenote') !== -1 || probe.progId.indexOf('onenote') !== -1 ||
            probe.head.indexOf('urn:schemas-microsoft-com:office:onenote') !== -1) {
            return 0.95;
        }
        return 0;
    },
    normalize: (root: HTMLElement, context: IPasteContext): void => {
        acceptTrackedChanges(root, context);
        convertWordLists(root, context);
        cleanupOfficeMarkup(root, context);
        // OneNote outlines are nested single-cell tables (often with a border).
        flattenLayoutTables(root, context.diagnostics, false);
        const items: NodeListOf<Element> = root.querySelectorAll('li');
        for (let i: number = items.length - 1; i >= 0; i--) {
            if (isVisuallyEmpty(items[i as number]) && !items[i as number].querySelector('ul,ol')) {
                removeNode(items[i as number]);
            }
        }
        mergeAdjacentLists(root);
        context.diagnostics.rule('onenote');
    }
};
