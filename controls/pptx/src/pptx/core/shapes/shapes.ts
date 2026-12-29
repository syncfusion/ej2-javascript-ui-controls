/**
 * Array-like shape list with collection `add*` methods (API-RULES R1.1).
 */
import { Shape } from './shape';
import { AddTextBoxOptions, ShapeBounds } from './add-text-box';
import { AddShapeOptions } from './add-shape';
import { AutoShapeTypeValue } from './auto-shape-type';
import { AddFragmentOptions, ShapeFragment } from './shape-fragment';
import { AddLineOptions, LinePoint } from './add-line';
import { AddPictureOptions } from '../pictures/add-picture';
import { Picture } from '../pictures/picture';
import { AddChartOptions } from '../../features/charts/add-chart';
import { Chart } from '../../features/charts/chart';
import { AddTableOptions } from '../../features/tables/add-table';
import { Table } from '../../features/tables/table';
import { arrayAt } from '../util/es5-compat';

/** Options for {@link Shapes.remove}. */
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

/**
 * Implementations bound into a {@link Shapes} instance.
 *
 * @internal
 */
export interface ShapesMutators {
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
 * Ordered shapes from a slide `p:spTree` walk with append API.
 *
 * @remarks
 * Supports index access (`shapes[0]`), `length`, iteration, {@link Shapes.addTextBox},
 * {@link Shapes.addShape}, {@link Shapes.addPicture}, {@link Shapes.addChart},
 * {@link Shapes.addTable}, {@link Shapes.removePicture} and {@link Shapes.remove}.
 * Enumeration order is document (z-order) walk order over the slide `p:spTree`.
 *
 * Every access re-walks the tree, so a `Shapes` instance always reflects the current
 * document. Adding a shape allocates a new `cNvPr/@id` and **never** renumbers existing
 * ids. Picture insert creates a new media part per call (no dedupe) and never fetches
 * `r:link` targets. Remove never renumbers remaining ids.
 *
 * Use `instanceof Shapes` to test for this collection. Each element is a {@link Shape};
 * narrow it with `instanceof Table`, `instanceof Chart` or `instanceof Picture`.
 */
export class Shapes {
    /** The walk result; re-evaluated on every access. */
    private readonly walk: () => ReadonlyArray<Shape>;
    /** Host-provided add/remove implementations. */
    private readonly mutators: ShapesMutators;

    /**
     * Binds a live shape list over a walk and the host's add/remove implementations.
     *
     * @internal
     * @param {*} walk - Returns the current walk result (re-evaluated on access).
     * @param {ShapesMutators} mutators - Host-provided add/remove implementations.
     * @returns {Shapes} Array-like proxy exposing shapes plus collection methods.
     */
    constructor(walk: () => ReadonlyArray<Shape>, mutators: ShapesMutators) {
        // Eager walk so accessing `slide.shapes` enforces shapesPerSlide / groupNestingDepth.
        walk();
        this.walk = walk;
        this.mutators = mutators;
        return new Proxy(this, {
            get: (target: Shapes, prop: string | symbol, receiver: unknown): unknown => {
                if (prop in target) {
                    return Reflect.get(target, prop, receiver);
                }
                const shapes: ReadonlyArray<Shape> = target.walk();
                const value: unknown = Reflect.get(shapes, prop, shapes);
                return typeof value === 'function' ? (value as (...args: unknown[]) => unknown).bind(shapes) : value;
            },
            set: (target: Shapes, prop: string | symbol, value: unknown): boolean => {
                const shapes: Shape[] = target.walk() as Shape[];
                return Reflect.set(shapes, prop, value, shapes);
            },
            has: (target: Shapes, prop: string | symbol): boolean => prop in target || Reflect.has(target.walk(), prop),
            ownKeys: (target: Shapes): Array<string | symbol> => {
                const keys: Array<string | symbol> = [];
                for (const key of Reflect.ownKeys(target.walk())) {
                    keys.push(typeof key === 'number' ? String(key) : key);
                }
                return keys;
            },
            getOwnPropertyDescriptor: (target: Shapes, prop: string | symbol): PropertyDescriptor | undefined => {
                const shapes: ReadonlyArray<Shape> = target.walk();
                if (prop === 'length') {
                    // Not configurable on an array, but the proxy target has no `length`; report it as configurable.
                    return { value: shapes.length, writable: true, enumerable: false, configurable: true };
                }
                return Reflect.getOwnPropertyDescriptor(shapes, prop);
            }
        });
    }

    /**
     * Returns the first shape whose authored `cNvPr/@id` equals `id`, including nested
     * group descendants; `undefined` when not found.
     *
     * @param {string} id - Drawing element id decimal string (`ST_DrawingElementId`).
     * @returns {Shape | undefined} Matching {@link Shape}, or `undefined`.
     *
     * @remarks
     * Search order matches the flat depth-first `p:spTree` walk (document / z-order).
     * Does not throw on miss (contrast {@link Slide.getShapeById}). Never renumbers ids.
     * Depth / cycle / shape-count limits are enforced by the underlying walk when the
     * collection is materialized.
     *
     * Citation: `docs/specs/017-group-navigate-depth.md`.
     */
    getById(id: string): Shape | undefined {
        const shapes: ReadonlyArray<Shape> = this.walk();
        for (let i: number = 0; i < shapes.length; i++) {
            const shape: Shape = arrayAt(shapes, i);
            if (shape.id === id) {
                return shape;
            }
        }
        return undefined;
    }

    /**
     * Appends a text box (`p:sp` with `txBody`) under this slide's `p:spTree`.
     *
     * @param {AddTextBoxOptions} [options] - Optional text, name, and point-unit transform.
     * @returns {Shape} The created {@link Shape}.
     *
     * @throws {Error} When `shapesPerSlide` would be exceeded.
     * @throws {Error} When the slide has no `p:spTree`.
     */
    addTextBox(options?: AddTextBoxOptions): Shape {
        return this.mutators.addTextBox(options);
    }

    /**
     * Appends a predefined auto-shape (`p:sp` + `a:prstGeom`) under this slide's
     * `p:spTree`.
     *
     * @param {AutoShapeTypeValue} type - Public auto-shape kind ({@link AutoShapeType}).
     * @param {ShapeBounds} bounds - Position and size in **points** (`a:off` / `a:ext` after EMU conversion).
     * @param {AddShapeOptions} [options] - Optional `cNvPr/@name` override.
     * @returns {Shape} The created {@link Shape}.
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
    addShape(type: AutoShapeTypeValue, bounds: ShapeBounds, options?: AddShapeOptions): Shape {
        return this.mutators.addShape(type, bounds, options);
    }

    /**
     * Appends an embedded picture (`p:pic` + media part + image relationship).
     *
     * @param {AddPictureOptions} options - Image bytes, MIME type, optional name and point-unit transform.
     * @returns {Picture} The created {@link Picture} bound to the new `p:pic`.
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
    addPicture(options: AddPictureOptions): Picture {
        return this.mutators.addPicture(options);
    }

    /**
     * Inserts a classic DrawingML chart graphic frame on this slide.
     *
     * @param {AddChartOptions} options - {@link OfficeChartType}, optional bounds / name / Excel source.
     * @returns {Chart} Bound {@link Chart} handle after parts and relationships are written.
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
    addChart(options: AddChartOptions): Chart {
        return this.mutators.addChart(options);
    }

    /**
     * Appends an inline DrawingML table graphic frame and returns a live {@link Table}.
     *
     * @param {AddTableOptions} options - Required `rows` / `columns`; optional `bounds`, widths, style, `title`.
     * @returns {Table} Bound table handle (synchronous).
     *
     * @throws {Error} Invalid rows / columns / style options, or `shapesPerSlide` is exceeded.
     *
     * @example
     * ```ts
     * const table = slide.shapes.addTable({ rows: 2, columns: 2, bounds: { x: 20, y: 20, width: 100, height: 100 }, title: 'Table' });
     * ```
     */
    addTable(options: AddTableOptions): Table {
        return this.mutators.addTable(options);
    }

    /**
     * Removes a picture from this slide’s shape tree and GCs unused image media.
     *
     * @param {Picture} picture - Handle from {@link Shapes.addPicture} or
     *   {@link Shape.asPicture} on this slide.
     * @returns {void}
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
    removePicture(picture: Picture): void {
        this.mutators.removePicture(picture);
    }

    /**
     * Removes a supported drawing-tree child from this slide’s shape tree.
     *
     * @param {Shape} shape - Handle from this collection (or nested group walk on this slide).
     * @param {RemoveShapeOptions} [options] - Removal options.
     * @returns {void}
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
     * - `p:pic` — same media/rel GC as {@link Shapes.removePicture}.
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
    remove(shape: Shape, options?: RemoveShapeOptions): void {
        this.mutators.remove(shape, options);
    }

    /**
     * PowerPoint's first Delete on a filled placeholder: replaces it with a fresh empty placeholder.
     *
     * @param {Shape} shape - A placeholder on this slide (text, picture or table).
     * @returns {Shape} The new empty placeholder: same `p:ph`, new id and name, top of the z-order, no direct transform or formatting.
     *
     * @throws {Error} When the shape is not a placeholder, is not directly on the slide, or an animation targets it.
     *
     * @remarks
     * The rule the editor applies on Delete: a placeholder with content is cleared with this method; an empty one
     * ({@link Shape.isEmptyPlaceholder}) is removed with `remove(shape, { allowPlaceholder: true })`. Behaviour verified
     * against PowerPoint for text placeholders; picture and table placeholders are replaced the same way (not verified).
     * See ADR 2026-11-27-placeholder-transform-reset-delete.
     */
    clearPlaceholder(shape: Shape): Shape {
        if (this.mutators.clearPlaceholder === undefined) {
            throw new Error('This shape collection does not support clearPlaceholder; use a slide');
        }
        return this.mutators.clearPlaceholder(shape);
    }

    /**
     * Adds the shape held by a {@link ShapeFragment} (paste) and returns it.
     *
     * @param {ShapeFragment} fragment - Value from {@link Shape.toFragment}, possibly round-tripped through JSON, from this or another presentation.
     * @param {AddFragmentOptions} [options] - Optional offset in points.
     * @returns {Shape} The new {@link Shape}; it keeps the copied name and gets fresh drawing ids.
     *
     * @throws {Error} When the fragment is invalid, a limit would be exceeded or write access is missing.
     *
     * @remarks
     * Allocates a fresh unique `cNvPr/@id` for the shape (and every shape inside a group) and never renumbers existing
     * ids. Image bytes are deduplicated against existing media parts; relationships are reused or added. Connector
     * attachments that point outside the pasted shapes are dropped. Slides only (layouts, masters and notes throw).
     * See ADR 2026-11-27-shape-fragment-import.
     */
    addFragment(fragment: ShapeFragment, options?: AddFragmentOptions): Shape {
        if (this.mutators.addFragment === undefined) {
            throw new Error('This shape collection does not support addFragment; use a slide');
        }
        return this.mutators.addFragment(fragment, options);
    }

    /**
     * Appends a straight line drawn as a connector (`p:cxnSp`, preset `line`) from `start` to `end`.
     *
     * @param {LinePoint} start - Start point in points.
     * @param {LinePoint} end - End point in points; may be above or left of the start.
     * @param {AddLineOptions} [options] - Optional name and arrowheads.
     * @returns {Shape} The created {@link Shape} (`elementKind` `cxnSp`).
     *
     * @remarks
     * The box is the bounding box of the two points; `flipH` / `flipV` on `a:xfrm` record that the end lies left of or
     * above the start, as PowerPoint writes. Read the ends back with {@link Shape.lineStart} / {@link Shape.lineEnd}.
     * Defaults match PowerPoint's Insert > Shapes > Line (theme `p:style`, no direct line). An arrow line has
     * `a:tailEnd type="triangle"`. Slides only.
     */
    addLine(start: LinePoint, end: LinePoint, options?: AddLineOptions): Shape {
        if (this.mutators.addLine === undefined) {
            throw new Error('This shape collection does not support addLine; use a slide');
        }
        return this.mutators.addLine(start, end, options);
    }
}

/**
 * Array-like access on {@link Shapes}: `length`, index access, iteration and the read-only array methods.
 *
 * @remarks
 * Declared as a merged interface so `Shapes` is assignable to `ReadonlyArray<Shape>`, as the previous type alias was.
 */
// eslint-disable-next-line no-redeclare -- class/interface merge gives array typing
export interface Shapes extends ReadonlyArray<Shape> {}
