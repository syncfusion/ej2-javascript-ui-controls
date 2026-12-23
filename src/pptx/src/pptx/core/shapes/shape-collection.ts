/**
 * Array-like shape list with collection `add*` methods (API-RULES R1.1).
 */
import { Shape } from './shape';
import { AddTextBoxOptions, ShapeBounds } from './add-text-box';
import { AddShapeOptions } from './add-shape';
import { AutoShapeTypeValue } from './auto-shape-type';
import { AddFragmentOptions, ShapeFragment } from './shape-fragment';
import { AddLineOptions, LinePoint } from './add-line';

/** Options for {@link ShapeCollection.remove}. */
export interface RemoveShapeOptions {
    /** Allow removing a placeholder shape (PowerPoint's second Delete on an empty placeholder). @defaultValue false */
    readonly allowPlaceholder?: boolean;
    /**
     * Keep the picture relationships and media parts of a removed picture (editor-only). The editor's undo restores slide XML
     * only, so the media must stay until {@link Presentation.pruneUnusedMedia} runs at export.
     *
     * @internal
     * @defaultValue false
     */
    readonly keepMedia?: boolean;
}
import { AddPictureOptions } from '../pictures/add-picture';
import { Picture } from '../pictures/picture';
import { AddChartOptions } from '../../features/charts/add-chart';
import { Chart } from '../../features/charts/chart';
import { AddTableOptions } from '../../features/tables/add-table';
import { Table } from '../../features/tables/table';
/**
 * Ordered shapes from a slide `p:spTree` walk with append API.
 *
 * @remarks
 * Supports index access (`shapes[0]`), `length`, iteration,
 * {@link ShapeCollection.addTextBox}, {@link ShapeCollection.addShape},
 * {@link ShapeCollection.addPicture}, {@link ShapeCollection.removePicture}, and
 * {@link ShapeCollection.remove}.
 * Enumeration order is document (z-order) walk order over the slide `p:spTree`.
 *
 * Adding a shape allocates a new `cNvPr/@id` and **never** renumbers existing ids.
 * Picture insert creates a new media part per call (no dedupe) and never fetches
 * `r:link` targets. Remove never renumbers remaining ids.
 */
import { arrayIncludes, arrayAt } from '../util/es5-compat';
export type ShapeCollection = ReadonlyArray<Shape> & {
    /**
     * Returns the first shape whose authored `cNvPr/@id` equals `id`, including nested
     * group descendants; `undefined` when not found.
     *
     * @param id - Drawing element id decimal string (`ST_DrawingElementId`).
     * @returns Matching {@link Shape}, or `undefined`.
     *
     * @remarks
     * Search order matches the flat depth-first `p:spTree` walk (document / z-order).
     * Does not throw on miss (contrast {@link Slide.getShapeById}). Never renumbers ids.
     * Depth / cycle / shape-count limits are enforced by the underlying walk when the
     * collection is materialized.
     *
     * Citation: `docs/specs/017-group-navigate-depth.md`.
     */
    getById(id: string): Shape | undefined;
    /**
     * Appends a text box (`p:sp` with `txBody`) under this slide's `p:spTree`.
     *
     * @param options - Optional text, name, and point-unit transform.
     * @returns The created {@link Shape}.
     *
     * @throws {Error} When `shapesPerSlide` would be exceeded.
     * @throws {Error} When the slide has no `p:spTree`.
     */
    addTextBox(options?: AddTextBoxOptions): Shape;
    /**
     * Appends a predefined auto-shape (`p:sp` + `a:prstGeom`) under this slide's
     * `p:spTree`.
     *
     * @param type - Public auto-shape kind ({@link AutoShapeType}).
     * @param bounds - Position and size in **points** (`a:off` / `a:ext` after EMU conversion).
     * @param options - Optional `cNvPr/@name` override.
     * @returns The created {@link Shape}.
     *
     * @throws {Error} When `shapesPerSlide` would be exceeded.
     * @throws {Error} When the slide has no `p:spTree` or `type`
     *   is not a known {@link AutoShapeType} kind.
     *
     * @remarks
     * Signature is **two positionals** (`type`, `bounds`) per API-RULES R2.2 / R2.4
     * R8.1 — not raw EMU numbers. Circle maps to wire `prst="ellipse"` (no
     * `circle` token in `ST_ShapeType`); pass equal width and height for a visual
     * circle. Line uses `p:sp` + `prst="line"`, not `p:cxnSp`.
     *
     * Does not set `cNvSpPr/@txBox` and does not emit `txBody`.
     *
     * Citation: Transitional `dml-main.xsd` `ST_ShapeType` / `CT_PresetGeometry2D`;
     * `docs/ooxml-mapping/add-auto-shape.md`.
     *
     * @example
     * ```ts
     * import { AutoShapeType, Presentation } from '@syncfusion/ej2-pptx';
     *
     * const doc = Presentation.create();
     * doc.slides.add();
     * const slide = doc.slides[0];
     * if (slide !== undefined) {
     *   slide.shapes.addShape(AutoShapeType.Rectangle, {
     *     x: 0,
     *     y: 0,
     *     width: 144,
     *     height: 72,
     *   });
     * }
     * ```
     */
    addShape(type: AutoShapeTypeValue, bounds: ShapeBounds, options?: AddShapeOptions): Shape;
    /**
     * Appends an embedded picture (`p:pic` + media part + image relationship).
     *
     * @param options - Image bytes, MIME type, optional name and point-unit transform.
     * @returns The created {@link Picture} bound to the new `p:pic`.
     *
     * @throws {Error} When shapes/media/part/rel limits would be exceeded.
     * @throws {Error} When MIME is disallowed or `p:spTree` is missing.
     *
     * @remarks
     * Allowed content types: `image/png`, `image/jpeg`, `image/gif`. Always adds a
     * **new** part under `/ppt/media/`. Emits Internal `r:embed` only — never
     * `r:link` and never fetches network targets.
     *
     * Citation: `docs/specs/012-pictures.md`; Transitional `pml.xsd` `CT_Picture`.
     */
    addPicture(options: AddPictureOptions): Picture;
    /**
     * Inserts a classic DrawingML chart graphic frame on this slide.
     *
     * @param options - {@link OfficeChartType}, optional bounds / name / Excel source.
     * @returns Bound {@link Chart} handle after parts and relationships are written.
     *
     * @throws {Error} The chart type is ChartEx/unknown, limits are exceeded, or the xlsx root is missing.
     *
     * @remarks
     * Synchronous; `Presentation.save()` remains the package await. Allocates one
     * new `cNvPr/@id`, never renumbers existing ids.
     *
     * @example
     * ```ts
     * const chart = slide.shapes.addChart({ type: OfficeChartType.ColumnClustered });
     * ```
     */
    addChart(options: AddChartOptions): Chart;
    /**
     * Appends an inline DrawingML table graphic frame and returns a live {@link Table}.
     *
     * @param options - Required `rows` / `columns`; optional `bounds`, widths, style, `title`.
     * @returns Bound table handle (synchronous).
     *
     * @throws {Error} Invalid rows / columns / style options, or `shapesPerSlide` is exceeded.
     *
     * @example
     * ```ts
     * const table = slide.shapes.addTable({ rows: 2, columns: 2, bounds: { x: 20, y: 20, width: 100, height: 100 }, title: 'Table' });
     * ```
     */
    addTable(options: AddTableOptions): Table;
    /**
     * Removes a picture from this slide’s shape tree and GCs unused image media.
     *
     * @param picture - Handle from {@link ShapeCollection.addPicture} or
     *   {@link Shape.asPicture} on this slide.
     *
     * @throws {Error} When the handle is detached, not on this
     *   slide, write access is missing, or master/layout rejects mutation.
     *
     * @remarks
     * Detaches the live `p:pic` only. Does **not** renumber remaining `cNvPr/@id`
     * values. Drops unused slide image relationships; deletes the media part and
     * its content-type Override when no package relationship still targets the
     * part name. Leaves image content-type Defaults. Link-only pictures may be
     * removed (External rel dropped when unused). Timing references to the
     * removed id are left as-is.
     *
     * Citation: `docs/specs/039-picture-remove-retarget.md`; TASK-1089 lock.
     */
    removePicture(picture: Picture): void;
    /**
     * Removes a supported drawing-tree child from this slide’s shape tree.
     *
     * @param shape - Handle from this collection (or nested group walk on this slide).
     *
     * @throws {Error} When the handle is foreign/detached, a
     *   placeholder, an unsupported kind (contentPart, OLE/unknown/chart/diagram
     *   graphicFrame), or picture GC write access is missing.
     * @throws {Error} When any id in the detach set is cited by
     *   `p:timing` / `p:spTgt/@spid` (refuse; tree unchanged).
     *
     * @remarks
     * **Kind matrix (req/spec 040 / TASK-1093):**
     * - `p:sp` / `p:cxnSp` — detach only; connector ends may dangle.
     * - `p:pic` — same media/rel GC as {@link ShapeCollection.removePicture}.
     * - `p:grpSp` — cascade whole subtree; nested pics GC’d; if **any** subtree id
     *   is animation-targeted, refuse the entire operation (no partial delete).
     * - Table `graphicFrame` — detach inline frame only (no `tableStyles` GC).
     * - Chart/diagram/OLE/unknown graphicFrame / `contentPart` / `p:ph` — refuse.
     *
     * Never renumbers remaining `cNvPr/@id`. Never rewrites timing markup.
     * `removePicture` remains a public typed alias for pictures.
     *
     * Citation: `docs/specs/040-generic-shape-remove.md`; TASK-1093 lock.
     */
    remove(shape: Shape, options?: RemoveShapeOptions): void;
    /**
     * PowerPoint's first Delete on a filled placeholder: replaces it with a fresh empty placeholder.
     *
     * @param shape - A placeholder on this slide (text, picture or table).
     * @returns The new empty placeholder: same `p:ph`, new id and name, top of the z-order, no direct transform or formatting.
     *
     * @throws {Error} When the shape is not a placeholder, is not directly on the slide, or an animation targets it.
     *
     * @remarks
     * The rule the editor applies on Delete: a placeholder with content is cleared with this method; an empty one
     * ({@link Shape.isEmptyPlaceholder}) is removed with `remove(shape, { allowPlaceholder: true })`. Behaviour verified
     * against PowerPoint for text placeholders; picture and table placeholders are replaced the same way (not verified).
     * See ADR 2026-11-27-placeholder-transform-reset-delete.
     */
    clearPlaceholder(shape: Shape): Shape;
    /**
     * Adds the shape held by a {@link ShapeFragment} (paste) and returns it.
     *
     * @param fragment - Value from {@link Shape.toFragment}, possibly round-tripped through JSON, from this or another presentation.
     * @param options - Optional offset in points.
     * @returns The new {@link Shape}; it keeps the copied name and gets fresh drawing ids.
     *
     * @throws {Error} When the fragment is invalid, a limit would be exceeded or write access is missing.
     *
     * @remarks
     * Allocates a fresh unique `cNvPr/@id` for the shape (and every shape inside a group) and never renumbers existing
     * ids. Image bytes are deduplicated against existing media parts; relationships are reused or added. Connector
     * attachments that point outside the pasted shapes are dropped. Slides only (layouts, masters and notes throw).
     * See ADR 2026-11-27-shape-fragment-import.
     */
    addFragment(fragment: ShapeFragment, options?: AddFragmentOptions): Shape;
    /**
     * Appends a straight line drawn as a connector (`p:cxnSp`, preset `line`) from `start` to `end`.
     *
     * @param start - Start point in points.
     * @param end - End point in points; may be above or left of the start.
     * @param options - Optional name and arrowheads.
     * @returns The created {@link Shape} (`elementKind` `cxnSp`).
     *
     * @remarks
     * The box is the bounding box of the two points; `flipH` / `flipV` on `a:xfrm` record that the end lies left of or
     * above the start, as PowerPoint writes. Read the ends back with {@link Shape.lineStart} / {@link Shape.lineEnd}.
     * Defaults match PowerPoint's Insert > Shapes > Line (theme `p:style`, no direct line). An arrow line has
     * `a:tailEnd type="triangle"`. Slides only.
     */
    addLine(start: LinePoint, end: LinePoint, options?: AddLineOptions): Shape;
};
/**
 * Implementations bound into a {@link ShapeCollection} proxy.
 *
 * @internal
 */
export interface ShapeCollectionMutators {
    readonly addTextBox: (options?: AddTextBoxOptions) => Shape;
    readonly addShape: (type: AutoShapeTypeValue, bounds: ShapeBounds, options?: AddShapeOptions) => Shape;
    readonly addPicture: (options: AddPictureOptions) => Picture;
    readonly addChart: (options: AddChartOptions) => Chart;
    readonly addTable: (options: AddTableOptions) => Table;
    readonly removePicture: (picture: Picture) => void;
    readonly remove: (shape: Shape, options?: RemoveShapeOptions) => void;
    readonly clearPlaceholder?: (shape: Shape) => Shape;
    readonly addFragment?: (fragment: ShapeFragment, options?: AddFragmentOptions) => Shape;
    readonly addLine?: (start: LinePoint, end: LinePoint, options?: AddLineOptions) => Shape;
}
/**
 * Binds a live {@link ShapeCollection} over a shape walk + add implementations.
 *
 * @internal
 * @param {*} getShapes - Returns the current walk result (re-evaluated on access).
 * @param {ShapeCollectionMutators} mutators - Host-provided add/remove implementations.
 * @returns {ShapeCollection} Array-like proxy exposing shapes plus collection methods.
 */
export function bindShapeCollection(getShapes: () => ReadonlyArray<Shape>, mutators: ShapeCollectionMutators): ShapeCollection {
    // Eager walk so accessing `slide.shapes` enforces shapesPerSlide / groupNestingDepth
    // (same semantics as the previous `ReadonlyArray<Shape>` getter).
    getShapes();
    const getById: (id: string) => Shape | undefined = (id: string): Shape | undefined => {
        const getShapesResult: any = getShapes(); // eslint-disable-line
        for (let i: number = 0; i < getShapesResult.length; i++) {
            const shape: any = arrayAt(getShapesResult, i);// eslint-disable-line
            if (shape.id === id) {
                return shape;
            }

        }
        return undefined;
    };
    const addTextBox: (options?: AddTextBoxOptions) => Shape = (options?: AddTextBoxOptions): Shape => mutators.addTextBox(options);
    const addShape: (
        type: AutoShapeTypeValue,
        bounds: ShapeBounds,
        options?: AddShapeOptions
    ) => Shape = (
        type: AutoShapeTypeValue,
        bounds: ShapeBounds,
        options?: AddShapeOptions
    ): Shape => mutators.addShape(type, bounds, options);
    const addPicture: (options: AddPictureOptions) => Picture = (options: AddPictureOptions): Picture => mutators.addPicture(options);
    const addChart: (options: AddChartOptions) => Chart = (options: AddChartOptions): Chart => mutators.addChart(options);
    const addTable: (options: AddTableOptions) => Table = (options: AddTableOptions): Table => mutators.addTable(options);
    const removePicture: (picture: Picture) => void = (picture: Picture): void => mutators.removePicture(picture);
    const remove: (shape: Shape, options?: RemoveShapeOptions) => void = (shape: Shape, options?: RemoveShapeOptions): void =>
        mutators.remove(shape, options);
    const clearPlaceholder: (shape: Shape) => Shape = (shape: Shape): Shape => {
        if (mutators.clearPlaceholder === undefined) {
            throw new Error('This shape collection does not support clearPlaceholder; use a slide');
        }
        return mutators.clearPlaceholder(shape);
    };
    const addLine: (start: LinePoint, end: LinePoint, options?: AddLineOptions) => Shape = (start: LinePoint, end: LinePoint,
                                                                                         options?: AddLineOptions): Shape => {
        if (mutators.addLine === undefined) {
            throw new Error('This shape collection does not support addLine; use a slide');
        }
        return mutators.addLine(start, end, options);
    };
    const addFragment: (fragment: ShapeFragment, options?: AddFragmentOptions) => Shape = (fragment: ShapeFragment,
                                                                                         options?: AddFragmentOptions): Shape => {
        if (mutators.addFragment === undefined) {
            throw new Error('This shape collection does not support addFragment; use a slide');
        }
        return mutators.addFragment(fragment, options);
    };
    const target: Shape[] = [];
    return new Proxy(target as unknown as ShapeCollection, {
        /**
         *
         * @param {ShapeCollection} _target - The _target value.
         * @param {string | symbol} prop - The prop value.
         * @returns {*} The result.
         */
        get(_target: ShapeCollection, prop: string | symbol): unknown {
            if (prop === 'getById') {
                return getById;
            }
            if (prop === 'addTextBox') {
                return addTextBox;
            }
            if (prop === 'addShape') {
                return addShape;
            }
            if (prop === 'addPicture') {
                return addPicture;
            }
            if (prop === 'addChart') {
                return addChart;
            }
            if (prop === 'addTable') {
                return addTable;
            }
            if (prop === 'removePicture') {
                return removePicture;
            }
            if (prop === 'remove') {
                return remove;
            }
            if (prop === 'addFragment') {
                return addFragment;
            }
            if (prop === 'addLine') {
                return addLine;
            }
            if (prop === 'clearPlaceholder') {
                return clearPlaceholder;
            }
            const shapes: ReadonlyArray<Shape> = getShapes();
            const value: unknown = Reflect.get(shapes, prop, shapes);
            if (typeof value === 'function') {
                return (value as (...args: unknown[]) => unknown).bind(shapes);
            }
            return value;
        },
        /**
         *
         * @param {ShapeCollection} _target - The _target value.
         * @param {string | symbol} prop - The prop value.
         * @param {*} value - The value value.
         * @returns {boolean} The result.
         */
        set(_target: ShapeCollection, prop: string | symbol, value: unknown): boolean {
            const shapes: Array<Shape> = getShapes() as Shape[];
            return Reflect.set(shapes, prop, value, shapes);
        },
        /**
         *
         * @param {ShapeCollection} _target - The _target value.
         * @param {string | symbol} prop - The prop value.
         * @returns {boolean} The result.
         */
        has(_target: ShapeCollection, prop: string | symbol): boolean {
            if (prop === 'getById' ||
                prop === 'addTextBox' ||
                prop === 'addShape' ||
                prop === 'addPicture' ||
                prop === 'addChart' ||
                prop === 'addTable' ||
                prop === 'removePicture' ||
                prop === 'addFragment' ||
                prop === 'addLine' ||
                prop === 'clearPlaceholder' ||
                prop === 'remove') {
                return true;
            }
            return Reflect.has(getShapes(), prop);
        },
        /**
         *
         * @param {ShapeCollection} _target - The _target value.
         * @returns {*} The result.
         */
        ownKeys(_target: ShapeCollection): Array<string | symbol> {
            void _target;
            target.length = getShapes().length;
            const keys: Array<string | symbol> = Reflect.ownKeys(getShapes()).filter(
                (k: string | symbol): k is string | symbol => typeof k === 'string' || typeof k === 'symbol'
            );
            const extra: Array<string | symbol> = [];
            if (!arrayIncludes(keys, 'getById')) {
                extra.push('getById');
            }
            if (!arrayIncludes(keys, 'addTextBox')) {
                extra.push('addTextBox');
            }
            if (!arrayIncludes(keys, 'addShape')) {
                extra.push('addShape');
            }
            if (!arrayIncludes(keys, 'addPicture')) {
                extra.push('addPicture');
            }
            if (!arrayIncludes(keys, 'addChart')) {
                extra.push('addChart');
            }
            if (!arrayIncludes(keys, 'addTable')) {
                extra.push('addTable');
            }
            if (!arrayIncludes(keys, 'removePicture')) {
                extra.push('removePicture');
            }
            if (!arrayIncludes(keys, 'remove')) {
                extra.push('remove');
            }
            if (!arrayIncludes(keys, 'addFragment')) {
                extra.push('addFragment');
            }
            if (!arrayIncludes(keys, 'addLine')) {
                extra.push('addLine');
            }
            if (!arrayIncludes(keys, 'clearPlaceholder')) {
                extra.push('clearPlaceholder');
            }
            return extra.length === 0 ? keys : keys.concat(extra);
        },
        /**
         *
         * @param {ShapeCollection} _target - The _target value.
         * @param {string | symbol} prop - The prop value.
         * @returns {TypedPropertyDescriptor<any>} The result.
         */
        getOwnPropertyDescriptor(_target: ShapeCollection, prop: string | symbol): PropertyDescriptor | undefined {
            if (prop === 'length') {
                const length: number = getShapes().length;
                target.length = length;
                return { value: length, writable: true, enumerable: false, configurable: false };
            }
            if (prop === 'getById') {
                return {
                    configurable: true,
                    enumerable: false,
                    writable: false,
                    value: getById
                };
            }
            if (prop === 'addTextBox') {
                return {
                    configurable: true,
                    enumerable: false,
                    writable: false,
                    value: addTextBox
                };
            }
            if (prop === 'addShape') {
                return {
                    configurable: true,
                    enumerable: false,
                    writable: false,
                    value: addShape
                };
            }
            if (prop === 'addPicture') {
                return {
                    configurable: true,
                    enumerable: false,
                    writable: false,
                    value: addPicture
                };
            }
            if (prop === 'addChart') {
                return { configurable: true, enumerable: false, writable: false, value: addChart };
            }
            if (prop === 'addTable') {
                return { configurable: true, enumerable: false, writable: false, value: addTable };
            }
            if (prop === 'removePicture') {
                return {
                    configurable: true,
                    enumerable: false,
                    writable: false,
                    value: removePicture
                };
            }
            if (prop === 'remove') {
                return {
                    configurable: true,
                    enumerable: false,
                    writable: false,
                    value: remove
                };
            }
            if (prop === 'addFragment') {
                return { configurable: true, enumerable: false, writable: false, value: addFragment };
            }
            if (prop === 'addLine') {
                return { configurable: true, enumerable: false, writable: false, value: addLine };
            }
            if (prop === 'clearPlaceholder') {
                return { configurable: true, enumerable: false, writable: false, value: clearPlaceholder };
            }
            return Reflect.getOwnPropertyDescriptor(getShapes(), prop);
        },
        /**
         *
         * @returns {*} The result.
         */
        getPrototypeOf(): object | null {
            return Object.getPrototypeOf(getShapes());
        }
    });
}
