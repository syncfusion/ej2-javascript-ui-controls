/**
 * table-dom-specs.ts — PM-free DOM rendering descriptors for table nodes.
 *
 * Defines how `table`, `tableRow`, `tableCell`, and `tableHeader` nodes render
 * to the DOM. The cell style attributes (`align`, `verticalAlign`,
 * `backgroundColor`, `color`, `borderColor`, `width`, `height`, `padding`,
 * `borderWidth`, `borderStyle`) are serialized as inline `style` declarations;
 * structural attributes (`colspan`, `rowspan`) remain HTML attributes.
 *
 * The table node carries its own attribute set (`width`, `backgroundColor`,
 * `cellPadding`, `cellSpacing`, `borderColor`, `borderWidth`, `borderStyle`)
 * rendered as inline `style` plus the legacy HTML `cellpadding` /
 * `cellspacing` attributes.
 *
 * `DOMOutputDescriptor` uses the same tag-name / array spec format as
 * ProseMirror's `DOMOutputSpec` — the compiler converts them before passing
 * to PM.
 *
 * SCOPE — the two style maps below cover the BUILT-IN attributes only. They
 * are module-private constants, so they cannot be extended from outside the
 * extension: `configure()` and `extend()` do not reach them. A custom
 * attribute is still accepted by the table commands and stored in the
 * document, but it is only serialised when the extension that contributed it
 * supplies the DOM hooks — `renderHTML` and `parseHTML`. Without those hooks
 * the attribute stays in the document model and never appears in the HTML.
 */
import { inferHeaderClassification, HeaderClassification, HeaderGrid, HeaderSlot } from '../schema/header-inference';
import type { ExtensionDOMSpecs, NodeDOMDescriptor, InternalNodeDOMDescriptor, DOMOutputDescriptor } from '../../../core/extensions/types';
import { CLIPBOARD_ROW_NUMBERS_ATTRIBUTE, CLIPBOARD_FREEZE_ROW_MODE_ATTRIBUTE } from '../table-constants';
import { BorderSide, resolveUniformBorder } from '../../../core/utils/css-declarations';

/**
 * Sets `borderWidth`, `borderStyle` and `borderColor` from the dominant border of a
 * `style` attribute (shorthands and per-side declarations included).
 *
 * @param {Record<string, unknown>} attrs - Attribute bag to update.
 * @param {string} style - Style attribute value.
 * @returns {void}
 */
function applyUniformBorder(attrs: Record<string, unknown>, style: string): void {
    const border: BorderSide | null = resolveUniformBorder(style);
    if (!border) {
        return;
    }
    if (border.width) {
        attrs['borderWidth'] = border.width;
    }
    if (border.style) {
        attrs['borderStyle'] = border.style;
    }
    if (border.color) {
        attrs['borderColor'] = border.color;
    }
}

// ── Helpers ───────────────────────────────────────────────────────────────────

/**
 * The CSS-property → cell-attribute name map. Used both for parsing
 * (inline style → node attr) and for rendering (node attr → inline style).
 */
const CELL_STYLE_MAP: Readonly<Record<string, string>> = {
    'text-align': 'align',
    'vertical-align': 'verticalAlign',
    'background-color': 'backgroundColor',
    'color': 'color',
    'border-color': 'borderColor',
    'padding': 'padding',
    'border-width': 'borderWidth',
    'border-style': 'borderStyle',
    'width': 'width',
    'height': 'height'
};

/**
 * CSS property order used when serialising inline `style`. Order is stable so
 * `getHtml()` produces deterministic output for round-trip tests.
 */
const CELL_STYLE_ORDER: ReadonlyArray<readonly [string, string]> = [
    ['align',           'text-align'],
    ['verticalAlign',   'vertical-align'],
    ['width',           'width'],
    ['height',          'height'],
    ['padding',         'padding'],
    ['backgroundColor', 'background-color'],
    ['color',           'color'],
    ['borderColor',     'border-color'],
    ['borderWidth',     'border-width'],
    ['borderStyle',     'border-style']
];

/**
 * The CSS-property → table-attribute name map (subset of the above plus
 * `border-spacing` for `cellSpacing`).
 */
const TABLE_STYLE_MAP: Readonly<Record<string, string>> = {
    'width': 'width',
    'background-color': 'backgroundColor',
    'border-color': 'borderColor',
    'border-width': 'borderWidth',
    'border-style': 'borderStyle',
    // `border-spacing` is the CSS form of `cellSpacing`; the deprecated HTML
    // `cellspacing` attribute is imported below, after the style declarations.
    'border-spacing': 'cellSpacing'
};

/**
 * CSS property order for table inline `style`.
 */
const TABLE_STYLE_ORDER: ReadonlyArray<readonly [string, string]> = [
    ['width',           'width'],
    ['backgroundColor', 'background-color'],
    ['borderColor',     'border-color'],
    ['borderWidth',     'border-width'],
    ['borderStyle',     'border-style']
];

/**
 * Parse a `data-colwidth` attribute into a `colwidth` array.
 *
 * The format is prosemirror-tables': a comma-separated list of pixel widths,
 * with one entry per spanned column. An array whose length does not match
 * the cell's `colspan` is rejected, matching prosemirror-tables' own parser.
 *
 * @param {string | null} raw The raw attribute value.
 * @param {number} colspan The cell's column span.
 * @returns {number[] | null} The parsed widths, or null.
 */
function parseColWidths(raw: string | null, colspan: number): number[] | null {
    if (!raw) { return null; }
    const parts: string[] = raw.split(',');
    if (parts.length !== colspan) { return null; }
    const widths: number[] = [];
    for (let i: number = 0; i < parts.length; i++) {
        const width: number = parseFloat(parts[i as number]);
        if (isNaN(width) || !Number.isFinite(width)) { return null; }
        widths.push(width);
    }
    return widths;
}

/**
 * Parse cell attributes from a DOM element's HTML attributes and inline styles.
 *
 * Extracts colspan, rowspan, the column widths (`data-colwidth`) and the
 * style properties (align, verticalAlign, backgroundColor, color,
 * borderColor, width, height, padding, borderWidth, borderStyle) from the DOM
 * element.
 *
 * @param {HTMLTableCellElement} dom - The table cell DOM element.
 * @returns {Record<string, unknown>} Attributes for the cell node.
 */
function parseCellAttrs(dom: HTMLTableCellElement): Record<string, unknown> {
    const colspan: number = +(dom.getAttribute('colspan') || '1');
    const rowspan: number = +(dom.getAttribute('rowspan') || '1');
    const attrs: Record<string, unknown> = {
        colspan: colspan,
        rowspan: rowspan,
        colwidth: parseColWidths(dom.getAttribute('data-colwidth'), colspan),
        align: null,
        verticalAlign: null,
        backgroundColor: null,
        color: null,
        borderColor: null,
        width: null,
        height: null,
        padding: null,
        borderWidth: null,
        borderStyle: null
    };

    const style: string = dom.getAttribute('style') || '';
    if (style) {
        const declarations: string[] = style.split(';');
        for (const decl of declarations) {
            const trimmed: string = decl.trim();
            if (!trimmed) { continue; }

            const colonIdx: number = trimmed.indexOf(':');
            if (colonIdx === -1) { continue; }

            const prop: string = trimmed.substring(0, colonIdx).trim().toLowerCase();
            const value: string = trimmed.substring(colonIdx + 1).trim();

            // styleMap is a static readonly record; key access is safe here.
            // eslint-disable-next-line security/detect-object-injection
            const attrName: string | undefined = CELL_STYLE_MAP[prop];
            if (attrName && value) {
                // eslint-disable-next-line security/detect-object-injection
                attrs[attrName] = value;
            }
        }
        // `border`, `border-<side>` and 1-4 value lists (Word, Google Docs, Excel)
        // resolve to the uniform border attributes; differing sides stay inline styles.
        applyUniformBorder(attrs, style);
    }

    return attrs;
}

/**
 * Build the DOM attribute map shared by both cell types.
 *
 * Merges structural attributes (`colspan`, `rowspan`) and emits a single
 * `style` attribute from every declared cell style attribute. Any attribute
 * whose value is `null` / `undefined` / empty-string is omitted.
 *
 * @param {Record<string, unknown>} attrs - The PM node attribute bag.
 * @returns {Record<string, string>} DOM attributes ready to spread into a spec tuple.
 */
function buildCellDOMAttrs(attrs: Record<string, unknown>): Record<string, string> {
    const domAttrs: Record<string, string> = {};

    // ── Structural attributes ─────────────────────────────────────────────────
    const colspan: number = typeof attrs['colspan'] === 'number' ? (attrs['colspan'] as number) : 1;
    const rowspan: number = typeof attrs['rowspan'] === 'number' ? (attrs['rowspan'] as number) : 1;
    if (colspan !== 1) { domAttrs['colspan'] = String(colspan); }
    if (rowspan !== 1) { domAttrs['rowspan'] = String(rowspan); }

    // ── Column widths ─────────────────────────────────────────────────────────
    // `colwidth` is prosemirror-tables' column-resize contract: an array with
    // one pixel width per spanned column. It travels in the `data-colwidth`
    // attribute, the format prosemirror-tables itself uses, so the widths
    // survive an HTML export / import round-trip.
    const colwidth: unknown = attrs['colwidth'];
    if (Array.isArray(colwidth) && colwidth.length > 0) {
        const widths: string[] = [];
        for (let i: number = 0; i < colwidth.length; i++) {
            // The index is this loop's counter of the array.
            // eslint-disable-next-line security/detect-object-injection
            const width: unknown = colwidth[i];
            if (typeof width === 'number' && Number.isFinite(width)) {
                widths.push(String(width));
            }
        }
        if (widths.length > 0) {
            domAttrs['data-colwidth'] = widths.join(',');
        }
    }

    // ── Style attributes → inline `style` ─────────────────────────────────────
    const stylePairs: string[] = [];
    for (let i: number = 0; i < CELL_STYLE_ORDER.length; i++) {
        const entry: readonly [string, string] = CELL_STYLE_ORDER[i as number];
        const attrName: string = entry[0];
        const cssProp: string  = entry[1];
        const v: unknown = attrs[`${attrName}`];
        if (v !== null && v !== undefined && v !== '') {
            stylePairs.push(`${cssProp}: ${String(v)}`);
        }
    }
    if (stylePairs.length > 0) {
        domAttrs['style'] = stylePairs.join('; ');
    }

    return domAttrs;
}

/**
 * Parse table-level attributes from a `<table>` DOM element.
 *
 * Reads the deprecated HTML `cellpadding` / `cellspacing` attributes and the
 * inline `style` declarations that match the table-level CSS properties.
 *
 * @param {HTMLTableElement} dom - The table DOM element.
 * @returns {Record<string, unknown>} Attributes for the table node.
 */
function parseTableAttrs(dom: HTMLTableElement): Record<string, unknown> {
    const attrs: Record<string, unknown> = {
        width: null,
        backgroundColor: null,
        cellPadding: null,
        cellSpacing: null,
        borderColor: null,
        borderWidth: null,
        borderStyle: null
    };

    const cellPadding: string | null = dom.getAttribute('cellpadding');
    if (cellPadding !== null && cellPadding !== '') {
        attrs['cellPadding'] = cellPadding;
    }

    const cellSpacing: string | null = dom.getAttribute('cellspacing');
    if (cellSpacing !== null && cellSpacing !== '') {
        attrs['cellSpacing'] = cellSpacing;
    }

    const style: string = dom.getAttribute('style') || '';
    if (style) {
        const declarations: string[] = style.split(';');
        for (const decl of declarations) {
            const trimmed: string = decl.trim();
            if (!trimmed) { continue; }

            const colonIdx: number = trimmed.indexOf(':');
            if (colonIdx === -1) { continue; }

            const prop: string = trimmed.substring(0, colonIdx).trim().toLowerCase();
            const value: string = trimmed.substring(colonIdx + 1).trim();

            // TABLE_STYLE_MAP is a static readonly record; key access is safe.
            // eslint-disable-next-line security/detect-object-injection
            const attrName: string | undefined = TABLE_STYLE_MAP[prop];
            if (attrName && value) {
                // eslint-disable-next-line security/detect-object-injection
                attrs[attrName] = value;
            }
        }
        // `border`, `border-<side>` and 1-4 value lists (Word, Google Docs, Excel)
        // resolve to the uniform border attributes; differing sides stay inline styles.
        applyUniformBorder(attrs, style);
    }

    return attrs;
}

/**
 * Derive the table-level `cellPadding` from the parsed cells.
 *
 * The table-level padding is materialised onto the individual cells when it
 * is configured, so the serialized HTML carries it as an inline `padding`
 * declaration per cell instead of as a `cellpadding` attribute on the
 * `<table>`. When every body cell of the imported table declares the same
 * padding, that value is adopted as the table-level `cellPadding` — which
 * keeps the attribute available to the table-properties dialog and lets a
 * later table-level change re-materialise it.
 *
 * @param {HTMLTableElement} dom The parsed `<table>` element.
 * @param {Record<string, unknown>} attrs The attribute bag produced by `parseTableAttrs`.
 * @returns {void}
 */
function deriveCellPaddingFromCells(dom: HTMLTableElement, attrs: Record<string, unknown>): void {
    if (attrs['cellPadding'] !== null && attrs['cellPadding'] !== undefined) {
        // An explicit `cellpadding` attribute wins.
        return;
    }
    const cells: NodeListOf<HTMLTableCellElement> = dom.querySelectorAll('td');
    if (cells.length === 0) { return; }
    let common: string | null = null;
    for (let i: number = 0; i < cells.length; i++) {
        // The index is the loop counter of this collection.
        const padding: string = cells[i as number].style.padding.trim();
        if (padding === '') {
            // A cell without padding means the table has no uniform padding.
            return;
        }
        if (common === null) {
            common = padding;
        } else if (padding !== common) {
            return;
        }
    }
    if (common !== null) {
        attrs['cellPadding'] = common;
    }
}

/**
 * Build the DOM attribute map for a table node.
 *
 * Emits an inline `style` string from the table-level style attributes.
 * `cellSpacing` is rendered as `border-spacing` together with
 * `border-collapse: separate` — the standard CSS table-spacing representation
 * (the deprecated `cellspacing` HTML attribute is a user-agent presentational
 * hint only and is defeated by any author `padding`/`border-spacing` rule).
 * `cellPadding` is NOT emitted here: it is materialised onto the individual
 * cells by the `setTableAttributes` command, so each cell carries its own
 * `padding` declaration.
 *
 * Returns an empty record when no table attributes are set, so the caller can
 * emit the compact `['table', 0]` form (the regression-protected shape that
 * keeps PM's renderSpec path stable when a table has no styling).
 *
 * @param {Record<string, unknown>} attrs - The PM node attribute bag.
 * @returns {Record<string, string>} DOM attributes ready to spread into a spec tuple.
 */
function buildTableDOMAttrs(attrs: Record<string, unknown>): Record<string, string> {
    const domAttrs: Record<string, string> = {};

    // ── Inline `style` ────────────────────────────────────────────────────────
    const stylePairs: string[] = [];
    for (let i: number = 0; i < TABLE_STYLE_ORDER.length; i++) {
        const entry: readonly [string, string] = TABLE_STYLE_ORDER[i as number];
        const attrName: string = entry[0];
        const cssProp: string  = entry[1];
        const v: unknown = attrs[`${attrName}`];
        if (v !== null && v !== undefined && v !== '') {
            stylePairs.push(`${cssProp}: ${String(v)}`);
        }
    }

    // ── Cell spacing → border-spacing (+ separated borders) ───────────────────
    // `border-spacing` only separates the cells while the borders are NOT
    // collapsed. The editor theme collapses table borders, so a configured
    // spacing switches the table to separated borders. A spacing of zero
    // keeps the collapsed borders, because separated borders with a zero
    // spacing would still change the table's height.
    const cellSpacing: unknown = attrs['cellSpacing'];
    if (cellSpacing !== null && cellSpacing !== undefined && cellSpacing !== '') {
        stylePairs.push(`border-spacing: ${String(cellSpacing)}`);
        if (!isZeroLength(String(cellSpacing))) {
            stylePairs.push('border-collapse: separate');
        }
    }

    if (stylePairs.length > 0) {
        domAttrs['style'] = stylePairs.join('; ');
    }

    return domAttrs;
}

/**
 * Check whether a CSS length denotes zero.
 *
 * @param {string} value The CSS length value.
 * @returns {boolean} `true` when the value denotes zero.
 */
function isZeroLength(value: string): boolean {
    const trimmed: string = value.trim();
    return trimmed === '0' || trimmed === '0px' || trimmed === '0em'
        || trimmed === '0rem' || trimmed === '0%';
}

/**
 * Reads the logical grid of an HTML table (spans expanded): `true` where a
 * `<th>` covers a slot, `false` for a `<td>`.
 *
 * @param {HTMLTableElement} table - The table element.
 * @returns {HeaderGrid} One array of slots per row.
 */
function readHeaderGrid(table: HTMLTableElement): HeaderGrid {
    const rows: HTMLTableRowElement[] = Array.prototype.slice.call(table.rows);
    const grid: HeaderGrid = rows.map((): HeaderSlot[] => []);
    for (let r: number = 0; r < rows.length; r++) {
        let col: number = 0;
        const cells: HTMLTableCellElement[] = Array.prototype.slice.call(rows[r as number].cells);
        for (let i: number = 0; i < cells.length; i++) {
            while ((grid[r as number][col as number]) !== undefined) { col++; }
            const colspan: number = Math.min(Math.max(1, +(cells[i as number].getAttribute('colspan') || '1') || 1), 1000);
            const rowspan: number = Math.min(Math.max(1, +(cells[i as number].getAttribute('rowspan') || '1') || 1), rows.length - r);
            const header: boolean = cells[i as number].tagName.toLowerCase() === 'th';
            for (let dr: number = 0; dr < rowspan; dr++) {
                const covered: HeaderSlot[] = grid[r + dr];
                for (let dc: number = 0; dc < colspan; dc++) { covered[col + dc] = header; }
            }
            col += colspan;
        }
    }
    return grid.map((row: HeaderSlot[]): HeaderSlot[] =>
        Array.from(row, (slot: HeaderSlot | undefined): HeaderSlot => slot === undefined ? null : slot));
}

const inferredByTable: WeakMap<HTMLTableElement, HeaderClassification> = new WeakMap();

/**
 * Header classification inferred from the `<th>` cells of an HTML table.
 * Computed once per table element and shared by the `table` and `tr` rules.
 *
 * @param {HTMLTableElement} table - The table element.
 * @returns {HeaderClassification} The inferred classification.
 */
function inferTableHeaders(table: HTMLTableElement): HeaderClassification {
    let found: HeaderClassification | undefined = inferredByTable.get(table);
    if (!found) {
        found = inferHeaderClassification(readHeaderGrid(table));
        inferredByTable.set(table, found);
    }
    return found;
}

// ── Node descriptors ──────────────────────────────────────────────────────────

const tableDescriptor: InternalNodeDOMDescriptor = {
    /**
     * Render a table node as a `<table>` element.
     *
     * Emits `cellpadding` / `cellspacing` HTML attributes for `cellPadding` /
     * `cellSpacing`, plus an inline `style` declaration built from the table's
     * declared style attributes (`width`, `backgroundColor`, `borderColor`,
     * `borderWidth`, `borderStyle`).
     *
     * When the table has no style attributes and no cellpadding/cellspacing, the
     * descriptor emits the compact `['table', 0]` form so the regression-
     * protected renderSpec path stays valid (a nested array form previously
     * crashed ProseMirror's DOMSerializer on copy-paste of an unstyled table).
     *
     * @param {Record<string, unknown>} attrs - Table node attributes.
     * @returns {DOMOutputDescriptor} DOM output spec for the table element.
     */
    toDOM(attrs: Record<string, unknown>): DOMOutputDescriptor {
        const domAttrs: Record<string, string> = buildTableDOMAttrs(attrs);
        if (Object.keys(domAttrs).length === 0) {
            return ['table', 0];
        }
        return ['table', domAttrs, 0];
    },
    clipboardAttributes(attrs: Record<string, unknown>): Record<string, string> {
        const written: Record<string, string> = {};
        if (typeof attrs['showRowNumbers'] === 'boolean') {
            Object.assign(written, { [CLIPBOARD_ROW_NUMBERS_ATTRIBUTE]: String(attrs['showRowNumbers']) });
        }
        if (attrs['freezeRowMode'] === 'pushOff' || attrs['freezeRowMode'] === 'none') {
            Object.assign(written, { [CLIPBOARD_FREEZE_ROW_MODE_ATTRIBUTE]: attrs['freezeRowMode'] });
        }
        return written;
    },
    parseDOM: [
        {
            tag: 'table',
            getAttrs: (dom: any): Record<string, unknown> => {
                const table: HTMLTableElement = dom as HTMLTableElement;
                const attrs: Record<string, unknown> = parseTableAttrs(table);
                // Written by the clipboard serializer only; absent or unknown values leave the configured default.
                const copied: string | null = table.getAttribute(CLIPBOARD_ROW_NUMBERS_ATTRIBUTE);
                if (copied === 'true' || copied === 'false') {
                    attrs['showRowNumbers'] = copied === 'true';
                }
                const copiedFreeze: string | null = table.getAttribute(CLIPBOARD_FREEZE_ROW_MODE_ATTRIBUTE);
                if (copiedFreeze === 'pushOff' || copiedFreeze === 'none') {
                    attrs['freezeRowMode'] = copiedFreeze;
                }
                deriveCellPaddingFromCells(table, attrs);
                const columns: number[] = inferTableHeaders(table).columns;
                attrs['headerColumns'] = columns.length > 0 ? columns : null;
                return attrs;
            }
        }
    ]
};

const tableRowDescriptor: NodeDOMDescriptor = {
    /**
     * Render a tableRow node as a `<tr>` element.
     *
     * @param {Record<string, unknown>} _attrs - Row node attributes (unused).
     * @returns {DOMOutputDescriptor} DOM output spec for the row element.
     */
    toDOM(_attrs: Record<string, unknown>): DOMOutputDescriptor {
        return ['tr', 0];
    },
    parseDOM: [
        {
            tag: 'tr',
            getAttrs: (dom: any): Record<string, unknown> => {
                const row: HTMLTableRowElement = dom as HTMLTableRowElement;
                const table: HTMLTableElement | null = row.closest('table');
                if (table) {
                    const index: number = Array.prototype.indexOf.call(table.rows, row);
                    return { isHeader: index >= 0 && inferTableHeaders(table).rows[index as number] === true };
                }
                // A row pasted without its table: judged on its own cells.
                const cells: HTMLTableCellElement[] = Array.prototype.slice.call(row.cells);
                return { isHeader: cells.length > 0 && cells.every((c: HTMLTableCellElement): boolean => c.tagName.toLowerCase() === 'th') };
            }
        }
    ]
};

const tableCellDescriptor: NodeDOMDescriptor = {
    /**
     * Render a tableCell node as `<td>`.
     *
     * Emits `colspan`/`rowspan` as HTML attributes, plus a single inline
     * `style` declaration built from every declared cell style attribute
     * (`align`, `verticalAlign`, `backgroundColor`, `color`, `borderColor`,
     * `width`, `height`, `padding`, `borderWidth`, `borderStyle`).
     *
     * @param {Record<string, unknown>} attrs - Cell node attributes.
     * @returns {DOMOutputDescriptor} DOM output spec for the cell element.
     */
    toDOM(attrs: Record<string, unknown>): DOMOutputDescriptor {
        const domAttrs: Record<string, string> = buildCellDOMAttrs(attrs);
        if (Object.keys(domAttrs).length === 0) {
            // Nothing to render — emit the compact form so the cell carries no
            // empty `style` attribute.
            return ['td', 0];
        }
        return ['td', domAttrs, 0];
    },
    parseDOM: [
        {
            tag: 'td',
            getAttrs: (dom: any) => parseCellAttrs(dom as HTMLTableCellElement)
        }
    ]
};

const tableHeaderDescriptor: NodeDOMDescriptor = {
    /**
     * Render a tableHeader node as `<th>`.
     *
     * Emits `colspan`/`rowspan` as HTML attributes, plus a single inline
     * `style` declaration built from every declared cell style attribute.
     *
     * @param {Record<string, unknown>} attrs - Header cell node attributes.
     * @returns {DOMOutputDescriptor} DOM output spec for the header cell element.
     */
    toDOM(attrs: Record<string, unknown>): DOMOutputDescriptor {
        const domAttrs: Record<string, string> = buildCellDOMAttrs(attrs);
        if (Object.keys(domAttrs).length === 0) {
            // Nothing to render — emit the compact form so the header cell
            // carries no empty `style` attribute.
            return ['th', 0];
        }
        return ['th', domAttrs, 0];
    },
    parseDOM: [
        {
            tag: 'th',
            getAttrs: (dom: any) => parseCellAttrs(dom as HTMLTableCellElement)
        }
    ]
};

// ── Composite spec ────────────────────────────────────────────────────────────

/**
 * DOM rendering specs contributed by the table extension.
 *
 * Contributed via `domSpecs()` in `table-extension.ts`.
 */
export const tableDOMSpecs: ExtensionDOMSpecs = {
    nodes: {
        table: tableDescriptor,
        tableRow: tableRowDescriptor,
        tableCell: tableCellDescriptor,
        tableHeader: tableHeaderDescriptor
    }
};
