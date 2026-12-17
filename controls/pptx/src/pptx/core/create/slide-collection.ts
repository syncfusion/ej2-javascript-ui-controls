/**
 * Array-like slide list with collection `add` / `remove` (API-RULES R1.1, R5.5).
 */
import { Slide } from '../slideimplementation/slide';
import { AddSlideOptions } from './add-slide';
/**
 * Ordered slides from `p:sldIdLst` with append + remove APIs.
 *
 * @remarks
 * Supports index access (`slides[0]`), `length`, iteration, {@link SlideCollection.add},
 * and {@link SlideCollection.remove}. Enumeration order is **only** model
 * `sldIdLst` order — never part-name sort.
 */
import { arrayIncludes } from '../util/es5-compat';
export type SlideCollection = ReadonlyArray<Slide> & {
    /**
     * Appends a slide at the end of the presentation.
     *
     * @param options - Optional {@link AddSlideOptions.layout} (`SlideLayoutType` token; when omitted, title),
     *   {@link AddSlideOptions.index} (insert at a position instead of appending) and
     *   {@link AddSlideOptions.master} (layout family of that slide master).
     *   Set {@link AddSlideOptions.slide} (with {@link AddSlideOptions.pasteOption}) to import a copy from
     *   {@link Slide.clone} instead of creating a new slide.
     * @returns The created {@link Slide}.
     *
     * @throws {Error} When `slideCount` would be exceeded.
     * @throws {Error} With code `model/invalid-argument` when `pasteOption` is invalid or `slide` is already in this presentation.
     * @throws {TypeError} When `options.layout` is not a public layout token.
     * @throws {Error} With code `model/out-of-range` when `options.index` is outside `0..slides.length`.
     *
     * @example
     * ```ts
     * doc.slides.add({ layout: SlideLayoutType.TitleOnly });
     * doc.slides.add({ layout: SlideLayoutType.TwoContent, index: 1, master: doc.slides[0].layout.master });
     * // TitleOnly adds a title placeholder; Blank adds none.
     * doc.slides.add({ slide: other.slides[0].clone(), pasteOption: PasteOption.SourceFormatting });
     * ```
     */
    add(options?: AddSlideOptions): Slide;
    /**
     * Appends a copy of a detached slide, such as one returned by {@link Section.clone}.
     *
     * @param slide - Slide copy that is not already in this presentation.
     * @returns The imported {@link Slide}.
     */
    add(slide: Slide): Slide;
    /**
     * Removes a slide by instance from the presentation and tears down its
     * package part, the presentation→slide relationship, and its
     * `[Content_Types].xml` override.
     *
     * @param slide - Slide instance that must currently be in `presentation.slides`.
     *
     * @throws {Error} When `slide` is not a member of `presentation.slides`.
     *
     * @remarks
     * - Slide parts are **never renamed**: survivor part URIs stay exactly as
     *   authored; future `slides.add` continues scanning for the next free
     *   `slideN.xml` and is unaffected by freed names.
     * - Survivor `ST_SlideId` (`p:sldId/@id`) values are stable; enumeration order
     *   follows the new `p:sldIdLst`. The freed `ST_SlideId` of the removed slide
     *   is **not** reused by a subsequent `slides.add`.
     * - `slideNumber` (1-based; API-RULES R5.6) of survivors is recomputed by
     *   enumeration position automatically after removal.
     * - Parts only reachable from the removed slide (its notes slide, pictures, charts and their embedded
     *   workbooks) are deleted with it; a part any other slide or part still references stays, and layouts,
     *   masters, themes and notes masters are never deleted.
     *
     * **API-RULES R5.6**: `slideNumber` (1-based) is updated by `remove()` and
     * `removeAt()`.
     *
     * **Capability note:** the only resource-release path for a presentation is
     * `Presentation.close()`. There is no `IDisposable`; `remove` releases the
     * slide's package surface but does not dispose the document.
     *
     * Citation: `pml.xsd` `CT_SlideIdList` / `CT_SlideIdListEntry`; requirement 003 §3;
     * API-RULES R5.6; TASK-1077.
     *
     * @example
     * ```ts
     * const slide = doc.slides[0];
     * doc.slides.remove(slide);
     * ```
     */
    remove(slide: Slide): void;
    /**
     * Removes the slide at the given 0-based index, delegating to the same
     * shared teardown as {@link SlideCollection.remove}.
     *
     * @param index - 0-based position in enumeration order (the same order as
     *   `slides[i]` and `for...of`). `0` is the first slide; negative indices
     *   are not wrap-around and throw `model/out-of-range`.
     *
     * @throws {Error} With code `model/out-of-range` when
     *   `index` is not a valid slide position (`index < 0` or
     *   `index >= slides.length`).
     *
     * @remarks
     * Invariants and side effects are identical to {@link SlideCollection.remove}:
     * survivor part URIs are unchanged; survivor `ST_SlideId` values are stable;
     * the freed `ST_SlideId` is not reused by a subsequent `slides.add`;
     * `slideNumber` (1-based; API-RULES R5.6) of survivors is recomputed by
     * enumeration position automatically after removal.
     *
     * **API-RULES R5.6**: `slideNumber` (1-based) is updated by `remove()` and
     * `removeAt()`.
     *
     * Citation: `pml.xsd` `CT_SlideIdList` / `CT_SlideIdListEntry`; requirement 003 §3;
     * API-RULES R3.1 (indexed access), R5.5 (collection mutations), R5.6, R7.2
     * (`model/out-of-range`); TASK-1078.
     *
     * @example
     * ```ts
     * doc.slides.removeAt(0);   // removes the first slide
     * ```
     */
    removeAt(index: number): void;
    /**
     * Moves a slide to another position in the slide order.
     *
     * @param slide - Slide instance that is currently in `presentation.slides`.
     * @param toIndex - 0-based position the slide has afterwards (the index it will have in `slides[toIndex]`).
     *
     * @throws {Error} With code `model/invalid-argument` when `slide` is not a member of this presentation.
     * @throws {Error} With code `model/out-of-range` when `toIndex` is not an integer in `0..slides.length - 1`.
     *
     * @remarks
     * Only `p:sldIdLst` order changes: slide ids, relationship ids, part names and every other part stay as they
     * are. The index form is `slides.move(slides[from], to)`. When the presentation has sections the moved slide
     * joins the section of the slide now before it (the one after it when moved to the front).
     *
     * @example
     * ```ts
     * doc.slides.move(doc.slides[3], 0);   // fourth slide becomes the first
     * ```
     */
    move(slide: Slide, toIndex: number): void;
};
/**
 * Binds a live {@link SlideCollection} over the presentation model slide array.
 *
 * @param {*} getSlides - Returns the current mutable model slides array.
 * @param {*} addImpl - Implements append (limit checks, package mutation).
 * @param {*} removeImpl - Implements remove-by-instance teardown.
 * @param {*} moveImpl - Implements reordering.
 * @param {*} removeAtImpl - Implements remove-by-index teardown (bounds validation
 * @returns {SlideCollection} The result.
 */
export function bindSlideCollection(getSlides: () => ReadonlyArray<Slide>, addImpl: (options?: AddSlideOptions | Slide) => Slide,
                                    removeImpl: (slide: Slide) => void, removeAtImpl: (index: number) => void,
                                    moveImpl: (slide: Slide, toIndex: number) => void): SlideCollection {
    const add: (options?: AddSlideOptions | Slide) => Slide = (options?: AddSlideOptions | Slide): Slide => addImpl(options);
    const remove: (slide: Slide) => void = (slide: Slide): void => removeImpl(slide);
    const removeAt: (index: number) => void = (index: number): void => removeAtImpl(index);
    const move: (slide: Slide, toIndex: number) => void = (slide: Slide, toIndex: number): void => moveImpl(slide, toIndex);
    // Target must be an array so [[IsArray]] holds and `length` can be reported.
    // Vitest / chai deep-equal walks getOwnPropertyDescriptor('length'); a non-array
    // target cannot host a non-configurable length, and a configurable length that
    // disagrees with the target's own length also violates the proxy invariant.
    const target: Slide[] = [];
    return new Proxy(target as unknown as SlideCollection, {
        /**
         *
         * @param {SlideCollection} _target - The _target value.
         * @param {string | symbol} prop - The prop value.
         * @returns {*} The result.
         */
        get(_target: SlideCollection, prop: string | symbol): unknown {
            if (prop === 'add') {
                return add;
            }
            if (prop === 'remove') {
                return remove;
            }
            if (prop === 'removeAt') {
                return removeAt;
            }
            if (prop === 'move') {
                return move;
            }
            const slides: ReadonlyArray<Slide> = getSlides();
            const value: unknown = Reflect.get(slides, prop, slides);
            if (typeof value === 'function') {
                return (value as (...args: unknown[]) => unknown).bind(slides);
            }
            return value;
        },
        /**
         *
         * @param {SlideCollection} _target - The _target value.
         * @param {string | symbol} prop - The prop value.
         * @param {*} value - The value value.
         * @returns {boolean} The result.
         */
        set(_target: SlideCollection, prop: string | symbol, value: unknown): boolean {
            const slides: Array<Slide> = getSlides() as Slide[];
            return Reflect.set(slides, prop, value, slides);
        },
        /**
         *
         * @param {SlideCollection} _target - The _target value.
         * @param {string | symbol} prop - The prop value.
         * @returns {boolean} The result.
         */
        has(_target: SlideCollection, prop: string | symbol): boolean {
            if (prop === 'add' || prop === 'remove' || prop === 'removeAt' || prop === 'move') {
                return true;
            }
            return Reflect.has(getSlides(), prop);
        },
        /**
         *
         * @returns {*} The result.
         */
        ownKeys() : Array<string | symbol> {
            target.length = getSlides().length;
            const keys: Array<string | symbol> = Reflect.ownKeys(getSlides()).filter(
                (key: string | number | symbol): key is string | symbol => typeof key !== 'number'
            );
            const extra: Array<string | symbol> = [];
            if (!arrayIncludes(keys, 'add')) {
                extra.push('add');
            }
            if (!arrayIncludes(keys, 'remove')) {
                extra.push('remove');
            }
            if (!arrayIncludes(keys, 'removeAt')) {
                extra.push('removeAt');
            }
            if (!arrayIncludes(keys, 'move')) {
                extra.push('move');
            }
            return [...keys, ...extra];
        },
        /**
         *
         * @param {SlideCollection} _target - The _target value.
         * @param {string | symbol} prop - The prop value.
         * @returns {TypedPropertyDescriptor<any>} The result.
         */
        getOwnPropertyDescriptor(_target: SlideCollection, prop: string | symbol): PropertyDescriptor | undefined {
            if (prop === 'length') {
                const length: number = getSlides().length;
                target.length = length;
                return { value: length, writable: true, enumerable: false, configurable: false };
            }
            if (prop === 'add') {
                return {
                    configurable: true,
                    enumerable: false,
                    writable: false,
                    value: add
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
            if (prop === 'removeAt') {
                return {
                    configurable: true,
                    enumerable: false,
                    writable: false,
                    value: removeAt
                };
            }
            if (prop === 'move') {
                return {
                    configurable: true,
                    enumerable: false,
                    writable: false,
                    value: move
                };
            }
            return Reflect.getOwnPropertyDescriptor(getSlides(), prop);
        },
        /**
         *
         * @returns {*} The result.
         */
        getPrototypeOf(): object | null {
            return Object.getPrototypeOf(getSlides());
        }
    });
}
