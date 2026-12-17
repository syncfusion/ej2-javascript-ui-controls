/**
 * table-plugin-adapter.ts — Wraps prosemirror-tables plugins and provides
 * the cell focus plugin.
 *
 * Internal to the table extension; ProseMirror types remain behind pm-guard.
 * Exported via the table adapters barrel.
 */
import {
    PMPlugin,
    PMEditorState,
    PMTransaction,
    PMNode,
    PMResolvedPos,
    PMDecoration,
    PMDecorationSet,
    PMPluginKey,
    tableEditing,
    columnResizing,
    PMTableView
} from '../../../pm/pm-guard';

/**
 * Table-level CSS-property → schema-attribute map. Mirror of the table
 * serializer in `src/extensions/table/dom/table-dom-specs.ts` — kept local
 * here because the PM boundary does not allow importing from
 * `src/extensions/table/dom/`. The two maps must stay in sync.
 */
const TABLE_STYLE_PROPERTIES: ReadonlyArray<readonly [string, string]> = [
    ['width',           'width'],
    ['backgroundColor', 'background-color'],
    ['borderColor',     'border-color'],
    ['borderWidth',     'border-width'],
    ['borderStyle',     'border-style']
];

/**
 * Last explicit `width` value applied to a rendered `<table>` element.
 *
 * The column-resizing `TableView` re-asserts `style.width` / `style.minWidth`
 * on every update (its `updateColgroup` always writes one of the two), so the
 * attribute loop below must not blindly remove `width` when the table node's
 * `width` attribute is `null` — that would wipe the width the resizer just
 * established. Removal is only correct on a real transition from an explicit
 * width to `null`, and only while the inline `width` still holds the explicit
 * value (when the resizer has already re-asserted its own width in the same
 * update there is nothing explicit left to remove).
 */
const lastExplicitWidth: WeakMap<HTMLTableElement, string> = new WeakMap<HTMLTableElement, string>();

/**
 * Check whether a CSS length is zero.
 *
 * @param {string} value The CSS length value.
 * @returns {boolean} `true` when the value denotes zero.
 */
function isZeroLength(value: string): boolean {
    const trimmed: string = value.trim();
    if (trimmed === '') {
        return false;
    }
    // A unitless zero (for example `0px`, `0em`) is zero as well, so the
    // numeric part is compared instead of the whole declaration.
    const numeric: number = parseFloat(trimmed);
    if (isNaN(numeric) || numeric !== 0) {
        return false;
    }
    // Reject values whose numeric part is zero but that carry extra content
    // (for example `0 0`, which denotes two zero lengths).
    return trimmed.indexOf(' ') === -1;
}

/**
 * Reads a CSS length value from a node attribute bag.
 *
 * @param {Record<string, unknown>} attrs The node's attribute bag.
 * @param {string} name Attribute name.
 * @returns {string | null} The trimmed value, or null when unset / empty.
 */
function readCssValue(attrs: Record<string, unknown>, name: string): string | null {
    // `name` is a fixed key from the module-level lookup tables; injection
    // risk is bounded by the static constants.
    // eslint-disable-next-line security/detect-object-injection
    const value: unknown = attrs[name];
    if (value === null || value === undefined || value === '') {
        return null;
    }
    return String(value);
}

/**
 * Re-apply the table node's own attributes to the live `<table>` DOM
 * element.
 *
 * `prosemirror-tables`' base `TableView.update(node)` only refreshes the
 * `<colgroup>` (column resize). It never re-applies the table node's own
 * style / cellpadding / cellspacing to the rendered `<table>` element, so
 * without this helper any change to a table-level attribute (e.g. via
 * `setTableAttributes`) updates the PM document but leaves the visible
 * DOM stale.
 *
 * Called once at construction time and again on every `TableView.update`.
 * Uses additive `style.setProperty` / `style.removeProperty` so that the
 * tableView-managed declarations (`--default-cell-min-width`) and the
 * htmlAttributes-applied style are preserved.
 *
 * @param {HTMLElement} table The `<table>` DOM element.
 * @param {Record<string, unknown>} attrs The table node's attribute bag.
 * @param {PMNode | null} tableNode The table node, used to read each cell's own padding.
 * @returns {void}
 */
function applyTableNodeAttrsToDOM(table: HTMLTableElement, attrs: Record<string, unknown>, tableNode: PMNode | null): void {
    const cellSpacing: string | null = readCssValue(attrs, 'cellSpacing');
    if (cellSpacing !== null) {
        // `border-spacing` only separates the cells while the borders are NOT
        // collapsed. The theme collapses the table borders, which leaves the
        // cell spacing without any effect, so a configured spacing switches
        // the table to separated borders. A spacing of zero keeps the
        // collapsed borders, because separated borders with a zero spacing
        // would still change the table's height.
        if (isZeroLength(cellSpacing)) {
            table.style.removeProperty('border-collapse');
            table.style.setProperty('border-spacing', cellSpacing);
        } else {
            table.style.setProperty('border-collapse', 'separate');
            table.style.setProperty('border-spacing', cellSpacing);
        }
    } else {
        table.style.removeProperty('border-collapse');
        table.style.removeProperty('border-spacing');
    }

    for (let i: number = 0; i < TABLE_STYLE_PROPERTIES.length; i++) {
        const entry: readonly [string, string] = TABLE_STYLE_PROPERTIES[i as number];
        const attrName: string = entry[0];
        const cssProp: string  = entry[1];
        // attrName is a fixed key from the module-level TABLE_STYLE_PROPERTIES
        // constant; injection risk is bounded by the static lookup table.
        // eslint-disable-next-line security/detect-object-injection
        const v: unknown = attrs[attrName];
        if (v !== null && v !== undefined && v !== '') {
            if (attrName === 'width') {
                // Record the explicit width so a later `null` can be told
                // apart from a table that never had an explicit width.
                lastExplicitWidth.set(table, String(v));
            }
            table.style.setProperty(cssProp, String(v));
        } else if (attrName === 'width') {
            const previous: string | undefined = lastExplicitWidth.get(table);
            if (previous !== undefined) {
                // Real explicit → null transition. The resizer may have
                // re-asserted its own computed width / min-width in the same
                // update; only the explicit declaration is removed, and only
                // while it is still the one on the element. When the resizer
                // has already written its own width there is no explicit
                // declaration left to remove and the resizer's sizing is
                // left intact.
                const currentWidth: string = table.style.getPropertyValue('width');
                if (currentWidth === previous) {
                    table.style.removeProperty('width');
                }
                lastExplicitWidth.delete(table);
            }
            // A `width` that was already `null` (unchanged) must not clear
            // the width / min-width the column resizer manages.
        } else {
            table.style.removeProperty(cssProp);
        }
    }
}

/**
 * Creates the prosemirror-tables editing plugin.
 *
 * Preserve table NodeSelection so the common two-beat special-block
 * deletion can delete the whole table on the second keypress.
 *
 * @returns {PMPlugin} The configured table editing plugin.
 * @hidden
 */
export function createTableEditingPlugin(): PMPlugin {
    return tableEditing({ allowTableNodeSelection: true });
}

/**
 * Creates the prosemirror-tables column resize plugin.
 *
 * The plugin replaces the schema `toDOM` with its own `TableView`, so
 * `htmlAttributes` are re-applied to the `<table>` element here.
 *
 * @param {Readonly<Record<string, string>>} htmlAttributes - Attributes applied to the `<table>` element.
 * @returns {PMPlugin} The configured column resize plugin.
 * @hidden
 */
export function createColumnResizePlugin(htmlAttributes: Readonly<Record<string, string>> = {}): PMPlugin {
    // A factory (not a subclass) is used because TableView is a native class and cannot be
    // extended when the bundle is down-leveled to ES5. The View wrapper is
    // applied unconditionally so every table node re-renders its own
    // attributes on update — prosemirror-tables' base TableView only
    // refreshes the colgroup and never touches the table's own attrs.
    const AttributedTableView: new (node: unknown, defaultCellMinWidth: number) => unknown =
        function (node: unknown, defaultCellMinWidth: number): unknown {
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            const view: any = new (PMTableView as any)(node, defaultCellMinWidth);
            const table: HTMLTableElement = view.table as HTMLTableElement;

            // Re-apply the table node's own attributes to the live DOM at
            // construction time (the base TableView only initialises the
            // colgroup and the `--default-cell-min-width` style).
            const initialAttrs: Record<string, unknown> =
                (node as { attrs?: Record<string, unknown> }).attrs || {};
            applyTableNodeAttrsToDOM(table, initialAttrs, node as PMNode);

            // Override `update(node)` so every node change re-applies the
            // table's own attributes to the rendered `<table>`. The base
            // implementation only refreshes the colgroup.
            //
            // The table-level cell padding is published as a custom property
            // on the `<table>` element, so it reaches the cells added by this
            // very transaction without a second pass — the cells consume the
            // property themselves.
            const originalUpdate: (n: unknown) => boolean = view.update.bind(view);
            view.update = function (n: unknown): boolean {
                const result: boolean = originalUpdate(n);
                const updateAttrs: Record<string, unknown> =
                    (n as { attrs?: Record<string, unknown> }).attrs || {};
                applyTableNodeAttrsToDOM(table, updateAttrs, n as PMNode);
                return result;
            };

            if (Object.keys(htmlAttributes).length > 0) {
                for (const key of Object.keys(htmlAttributes)) {
                    const value: string = htmlAttributes[key as string];
                    if (key === 'class') {
                        // Add to the classes already on the element instead of replacing them.
                        table.classList.add(...value.split(/\s+/).filter(Boolean));
                    } else if (key === 'style') {
                        // Keep TableView-managed declarations (e.g. width, --default-cell-min-width): they come last and win.
                        table.style.cssText = `${value}; ${table.style.cssText}`;
                    } else {
                        table.setAttribute(key, value);
                    }
                }
            }
            return view;
        } as never;
    return columnResizing({ View: AttributedTableView as never });
}

// ── Cell focus highlight ──────────────────────────────────────────────────────

/**
 * CSS class added to the `<td>`/`<th>` element containing the cursor while the
 * cell has focus, and removed once focus leaves the cell.
 */
const CELL_FOCUS_CLASS: string = 'e-cell-focus';

/** Plugin key holding the cell focus decoration state. */
const CELL_FOCUS_PLUGIN_KEY: PMPluginKey = new PMPluginKey('cellFocus');

/**
 * Build the decoration set marking the focused table cell with
 * {@link CELL_FOCUS_CLASS}. No decorations when the cursor is outside a table.
 *
 * @param {PMEditorState} state - The current PM editor state.
 * @returns {PMDecorationSet} Node decoration adding the cell focus class.
 */
function buildCellFocusDecorations(state: PMEditorState): PMDecorationSet {
    const decorations: PMDecoration[] = [];
    const $pos: PMResolvedPos = state.doc.resolve(state.selection.from);
    for (let depth: number = $pos.depth; depth > 0; depth--) {
        const node: PMNode = $pos.node(depth);
        if (node.type.name === 'tableCell' || node.type.name === 'tableHeader') {
            const start: number = $pos.before(depth);
            decorations.push(PMDecoration.node(start, start + node.nodeSize, { class: CELL_FOCUS_CLASS }));
            break;
        }
    }
    return PMDecorationSet.create(state.doc, decorations);
}

/** Cell focus plugin state: the decoration set plus whether the editor has DOM focus. */
interface CellFocusState {
    focused: boolean;
    decorations: PMDecorationSet;
}

/**
 * Creates the cell focus plugin.
 *
 * Adds {@link CELL_FOCUS_CLASS} to the `<td>`/`<th>` element that receives
 * focus and removes it when the cell loses focus (the cursor moves outside
 * the cell, out of the table, or the editor itself is blurred).
 * Editor focus state is driven from outside via {@link createCellFocusTransaction},
 * which the table extension feeds from the EventBus FOCUS_ACQUIRED / FOCUS_LOST
 * events published by focusBlurPlugin; this plugin binds no DOM listeners.
 *
 * Internal to the table extension.
 *
 * @returns {PMPlugin} The configured ProseMirror plugin.
 * @hidden
 */
export function createCellFocusPlugin(): PMPlugin {
    return new PMPlugin({
        key: CELL_FOCUS_PLUGIN_KEY,
        state: {
            init(_: unknown, state: PMEditorState): CellFocusState {
                return { focused: true, decorations: buildCellFocusDecorations(state) };
            },
            apply(
                tr: PMTransaction,
                current: CellFocusState,
                _oldState: PMEditorState,
                newState: PMEditorState
            ): CellFocusState {
                const meta: boolean | undefined = tr.getMeta(CELL_FOCUS_PLUGIN_KEY);
                const focused: boolean = meta === undefined ? current.focused : meta;
                if (tr.docChanged || tr.selectionSet) {
                    return { focused, decorations: buildCellFocusDecorations(newState) };
                }
                return { focused, decorations: current.decorations.map(tr.mapping, tr.doc) };
            }
        },
        props: {
            decorations(state: PMEditorState): PMDecorationSet {
                const pluginState: CellFocusState = CELL_FOCUS_PLUGIN_KEY.getState(state) as CellFocusState;
                return pluginState.focused ? pluginState.decorations : PMDecorationSet.empty;
            }
        }
    });
}

/**
 * Builds a transaction that records whether the editor currently has focus,
 * so {@link createCellFocusPlugin} can show or hide the cell focus class.
 *
 * @param {PMEditorState} state - The current PM editor state.
 * @param {boolean} focused - True when the editor gained focus, false when it lost it.
 * @returns {PMTransaction} A selection-neutral transaction carrying the focus flag.
 * @hidden
 */
export function createCellFocusTransaction(state: PMEditorState, focused: boolean): PMTransaction {
    return state.tr.setMeta(CELL_FOCUS_PLUGIN_KEY, focused);
}
