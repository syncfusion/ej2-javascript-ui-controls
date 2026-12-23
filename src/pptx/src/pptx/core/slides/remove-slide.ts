/**
 * Slide removal — package teardown shared by `slides.remove` (instance) and
 * `slides.removeAt` (index) (TASK-1077 / TASK-1078).
 *
 * @remarks
 * Algorithm (TASK-1077 / requirement 003 §3):
 * 1. Locate the slide by instance identity in the model slide array.
 * 2. Drop the slide part, its part relationships map entry, and its
 *    `[Content_Types].xml` Override.
 * 3. Drop the presentation→slide relationship whose `@id` is the slide's
 *    `relationshipId`.
 * 4. Splice the slide out of the model slide array; `p:sldIdLst` is rebuilt
 *    from survivors on the next `save()` via `flushPresentationModel`.
 *
 * No slide part URIs are renamed. Survivor `ST_SlideId` values are stable and
 * enumeration order follows the new `p:sldIdLst` (requirement 003 §3). The freed
 * `ST_SlideId` of the removed slide is **not** reused on a subsequent
 * `slides.add` because `addSlideToPresentation` allocates the next id as
 * `max(existing, ST_SLIDE_ID_MIN - 1) + 1`.
 *
 * Citations: `pml.xsd` `CT_Presentation` / `CT_SlideIdList` / `CT_SlideIdListEntry`;
 * OPC `[Content_Types].xml` Override slice (ECMA-376-1 §15.2); relationship
 * schema under `opc-relationships.xsd`.
 *
 * @packageDocumentation
 */
import { OpcPackage } from '../package/package-model';
import { PresentationModel } from '../presentation/load';
import { Slide } from '../slideimplementation/slide';
import { PresentationError, PresentationErrorCode } from '../errors';
import { arrayAt } from '../util/es5-compat';
import { PackageRelationship } from '../package/relationships';
import { relationshipsPartName } from '../package/paths';

/** Relationship type tails that point at shared structure, never at slide-owned content. */
const SHARED_RELATIONSHIP_TAILS: ReadonlyArray<string> = ['slideLayout', 'slideMaster', 'theme', 'notesMaster', 'handoutMaster', 'slide'];
/** Content-type fragments of parts that are never deleted with a slide. */
const SHARED_CONTENT_TYPE_FRAGMENTS: ReadonlyArray<string> = ['slideLayout+xml', 'slideMaster+xml', 'theme+xml', 'notesMaster+xml',
    'handoutMaster+xml', 'presentationml.slide+xml', 'presentationml.presentation.main+xml'];

/**
 * Parts reachable from a slide through Internal relationships that no other part needs.
 *
 * @remarks Walks the relationship graph from the slide, skipping shared structure (slide layout, slide master, theme, notes
 * master, handout master and slide to slide references). With `onlyUnshared` the result is reduced to a fixpoint: a part that is also
 * targeted by a part outside the set (another slide, a layout, ...) stays, and so does everything reachable only through it. The result
 * is sorted, so the outcome is deterministic. Without `onlyUnshared` the full owned closure is returned (what a slide snapshot needs).
 * @internal
 * @param {OpcPackage} pkg - Package.
 * @param {string} slidePartName - Slide part URI.
 * @param {boolean} onlyUnshared - Drop parts that other parts still reference.
 * @returns {string[]} Sorted part URIs, excluding the slide itself.
 */
export function collectOwnedParts(pkg: OpcPackage, slidePartName: string, onlyUnshared: boolean): string[] {
    const owned: Set<string> = new Set<string>();
    const queue: string[] = [slidePartName];
    while (queue.length > 0) {
        const source: string = queue.shift() as string;
        const rels: Array<PackageRelationship> | undefined = pkg.partRelationships.get(source);
        if (rels === undefined) {
            continue;
        }
        for (let i: number = 0; i < rels.length; i++) {
            const rel: PackageRelationship = arrayAt(rels, i);
            const target: string | undefined = rel.targetPartName;
            if (rel.targetMode !== 'Internal' || target === undefined || target === slidePartName || owned.has(target)) {
                continue;
            }
            const part: { contentType: string } | undefined = pkg.parts.get(target);
            if (part === undefined || isSharedStructure(rel.type, part.contentType)) {
                continue;
            }
            owned.add(target);
            queue.push(target);
        }
    }
    if (onlyUnshared) {
        let changed: boolean = true;
        while (changed) {
            changed = false;
            pkg.partRelationships.forEach((rels: PackageRelationship[], source: string): void => {
                if (source === slidePartName || owned.has(source)) {
                    return;
                }
                for (let i: number = 0; i < rels.length; i++) {
                    const target: string | undefined = arrayAt(rels, i).targetPartName;
                    if (target !== undefined && owned.has(target)) {
                        owned.delete(target);
                        changed = true;
                    }
                }
            });
        }
    }
    return Array.from(owned).sort();
}

/**
 * @param {string} relType - Relationship type URI.
 * @param {string} contentType - Target part content type.
 * @returns {boolean} `true` for layouts, masters, themes and slide references.
 */
function isSharedStructure(relType: string, contentType: string): boolean {
    const tail: string = relType.slice(relType.lastIndexOf('/') + 1);
    for (let i: number = 0; i < SHARED_RELATIONSHIP_TAILS.length; i++) {
        if (arrayAt(SHARED_RELATIONSHIP_TAILS, i) === tail) {
            return true;
        }
    }
    for (let i: number = 0; i < SHARED_CONTENT_TYPE_FRAGMENTS.length; i++) {
        if (contentType.indexOf(arrayAt(SHARED_CONTENT_TYPE_FRAGMENTS, i)) >= 0) {
            return true;
        }
    }
    return false;
}
/**
 * Removes `slide` from `model.slides` and tears down its package part,
 * presentation→slide relationship, and `[Content_Types].xml` override.
 *
 * @throws {Error} When `slide` is not present in `model.slides` (instance identity).
 * @remarks Idempotent-safe by instance check: passing a slide already removed does nothing destructive at the package map level because the
 * relationship id lookup in the presentation relationships is filtered to a no-op. Callers are expected to guard against double removal by
 * checking the collection first; this helper throws to make the caller's mistake visible. Parts only reachable from the removed
 * slide (notes slide, pictures, charts and their embedded workbooks, other slide-owned parts) are deleted with it; a part that any other
 * part still references stays, and layouts, masters, themes and notes/handout masters are never deleted ({@link collectOwnedParts}).
 * @internal
 * @param {OpcPackage} pkg - Mutable package owned by the document.
 * @param {PresentationModel} model - Live presentation model (slides array is mutated).
 * @param {Slide} slide - Slide instance that must currently be in `model.slides`.
 * @returns {void} Nothing.
 */
export function removeSlideFromPresentation(pkg: OpcPackage, model: PresentationModel, slide: Slide): void {
    const index: number = model.slides.indexOf(slide);
    if (index < 0) {
        throw new Error('Slide is not a member of this presentation; cannot remove. Use a slide from presentation.slides.');
    }
    const partName: string = slide.partName;
    const relationshipId: string = slide.relationshipId;
    // 0. Parts only this slide owns (notes slide, pictures, charts, embeddings, ...) go with it.
    const orphaned: string[] = collectOwnedParts(pkg, partName, true);
    for (let i: number = 0; i < orphaned.length; i++) {
        const owned: string = arrayAt(orphaned, i);
        pkg.parts.delete(owned);
        pkg.parts.delete(relationshipsPartName(owned));
        pkg.partRelationships.delete(owned);
        pkg.contentTypes.overrides.delete(owned);
    }
    // 1. Drop the slide package part (no ZIP entry will be written on save).
    pkg.parts.delete(partName);
    pkg.parts.delete(relationshipsPartName(partName));
    // 2. Drop the slide part's relationships map entry (and thus its .rels).
    pkg.partRelationships.delete(partName);
    // 3. Drop the slide's [Content_Types].xml Override; the save path also
    //    strips overrides for parts no longer present, but we keep the in-memory
    //    model consistent so a no-mutation probe does not regress.
    pkg.contentTypes.overrides.delete(partName);
    // 4. Drop the presentation→slide relationship row identified by @id.
    const presentationRels: Array<PackageRelationship> = pkg.partRelationships.get(model.presentationPartName);
    if (presentationRels !== undefined) {
        const filtered: Array<PackageRelationship> = presentationRels.filter((rel: PackageRelationship) => rel.id !== relationshipId);
        if (filtered.length !== presentationRels.length) {
            pkg.partRelationships.set(model.presentationPartName, filtered);
        }
    }
    // 5. Detach the slide from the model list. `flushPresentationModel`
    //    rebuilds `p:sldIdLst` from `model.slides` and recomputes
    //    `/docProps/app.xml` slide count on the next save.
    (model.slides as Slide[]).splice(index, 1);
}
/**
 * Removes the slide at the given 0-based `index` from the presentation and
 * tears down its package surface. This is the index-based entry point that
 * reuses {@link removeSlideFromPresentation} for the shared teardown.
 *
 * @throws {Error} With code `model/out-of-range` when `index` is not a valid slide position (`index < 0` or `index >=
 * model.slides.length`), per API-RULES R3.1 / R7.2.
 * @remarks Bounds are checked against the live model slide array **before** any package mutation. A negative `index` is out-of-range (no
 * wrap-around), and any valid signed integer below `length` is permitted. The shared teardown guarantees are inherited from {@link
 * removeSlideFromPresentation}: survivor part URIs unchanged; survivor `ST_SlideId` values stable; freed id not reused; `slideNumber`
 * recomputed by enumeration position on the next save. Citation: `pml.xsd` `CT_SlideIdList` / `CT_SlideIdListEntry`; requirement 003 §3;
 * API-RULES R3.1 (indexed access), R5.5, R5.6, R7.2; TASK-1078.
 * @internal
 * @param {OpcPackage} pkg - Mutable package owned by the document.
 * @param {PresentationModel} model - Live presentation model (slides array is mutated).
 * @param {number} index - 0-based position in enumeration order.
 * @returns {void} Nothing.
 */
export function removeSlideAtIndex(pkg: OpcPackage, model: PresentationModel, index: number): void {
    if (!Number.isInteger(index) || index < 0 || index >= model.slides.length) {
        throw new PresentationError(OUT_OF_RANGE_CODE,
                                    `Slide index ${String(index)} is out of range (length ${String(model.slides.length)}).`);
    }
    const slide: Slide = arrayAt(model.slides, index);
    if (slide === undefined) {
        // Defensive: bounds check above guarantees membership; kept explicit because
        // `noUncheckedIndexedAccess` types index access as `T | undefined`.
        throw new PresentationError(OUT_OF_RANGE_CODE,
                                    `Slide index ${String(index)} is out of range (length ${String(model.slides.length)}).`);
    }
    removeSlideFromPresentation(pkg, model, slide);
}
/**
 * Stable error code surfaced via {@link PresentationError.code} for the
 * out-of-range contract on {@link removeSlideAtIndex}.
 */
const OUT_OF_RANGE_CODE: PresentationErrorCode = 'model/out-of-range';
