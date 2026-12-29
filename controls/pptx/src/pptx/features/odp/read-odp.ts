/**
 * Reads an ODF presentation package into the intermediate representation.
 *
 * @remarks
 * Document structure: ODF 1.4 Part 3 §3.1 (`office:document-content`, `office:document-styles`,
 * `office:document-meta`), §10.2.4 `draw:page`, §16.9 `style:master-page`, §16.19
 * `presentation:notes`, §17.25 `style:drawing-page-properties`, §16.3 `style:page-layout`.
 * The reader is tolerant: ODF 1.2 and later files are accepted, and schema validity is never used
 * as an acceptance test. Missing or unreadable parts are reported, not thrown, except that a
 * package without `content.xml` is not an ODP.
 *
 * @packageDocumentation
 */
import { PresentationError } from '../../core/errors';
import { OoxmlElement } from '../../core/xml/index';
import { DiagnosticsCollector } from './diagnostics';
import { IrFill, IrMaster, IrPresentation, IrShape, IrSlide, IrTransition } from './ir';
import { NS_ANIM, NS_DC, NS_DRAW, NS_META, NS_OFFICE, NS_PRESENTATION, NS_SMIL, NS_STYLE } from './odf-namespaces';
import { attr, childElements, firstChild, parseOdfPart, textContent } from './odf-xml';
import { parseShapes, readFill, ShapeContext } from './parse-shapes';
import { readLength } from './read-format';
import { StyleRegistry } from './style-registry';

const LEGACY_SIDES: { [side: string]: string } = { left: 'l', right: 'r', top: 'u', bottom: 'd' };
const SMIL_TYPES: { [name: string]: string } = {
    fade: 'fade', pushWipe: 'push', barWipe: 'wipe', slideWipe: 'cover', barnDoorWipe: 'split', irisWipe: 'zoom', dissolve: 'dissolve'
};
const SMIL_SIDES: { [name: string]: string } = { fromLeft: 'l', fromRight: 'r', fromTop: 'u', fromBottom: 'd', leftToRight: 'l', topToBottom: 'u' };

function transitionFromStyle(props: { [key: string]: string }, filter: OoxmlElement | undefined, diagnostics: DiagnosticsCollector,
                             location: string): IrTransition | undefined {
    const smilType: string | undefined = filter === undefined ? props['smil:type'] : attr(filter, NS_SMIL, 'type');
    const smilSubtype: string | undefined = filter === undefined ? props['smil:subtype'] : attr(filter, NS_SMIL, 'subtype');
    const legacy: string | undefined = props['presentation:transition-style'];
    const speed: string | undefined = props['presentation:transition-speed'];
    let transition: IrTransition | undefined;
    if (smilType !== undefined) {
        const mapped: string | undefined = SMIL_TYPES[smilType];
        transition = { type: mapped === undefined ? 'fade' : mapped };
        if (smilSubtype !== undefined && SMIL_SIDES[smilSubtype] !== undefined) {
            transition.direction = SMIL_SIDES[smilSubtype];
        }
        if (mapped === undefined) {
            diagnostics.add({
                code: 'odp.transition.approximated', element: 'smil:type="' + smilType + '"', location, severity: 'approximated',
                message: 'The transition "' + smilType + '" is read as a fade.'
            });
        }
    } else if (legacy !== undefined && legacy !== 'none') {
        const parts: RegExpExecArray | null = /^(move-from|fade-from|uncover-to)-([a-z]+)$/.exec(legacy);
        if (parts !== null && LEGACY_SIDES[parts[2]] !== undefined) {
            transition = { type: parts[1] === 'move-from' ? 'push' : (parts[1] === 'fade-from' ? 'wipe' : 'pull'), direction: LEGACY_SIDES[parts[2]] };
        } else if (legacy === 'open-vertical' || legacy === 'close-vertical') {
            transition = { type: 'split', direction: 'vert' };
        } else if (legacy === 'open-horizontal' || legacy === 'close-horizontal') {
            transition = { type: 'split', direction: 'horz' };
        } else if (legacy === 'fade-from-center') {
            transition = { type: 'zoom', direction: 'in' };
        } else if (legacy === 'fade-to-center') {
            transition = { type: 'zoom', direction: 'out' };
        } else if (legacy === 'dissolve' || legacy === 'random') {
            transition = { type: legacy };
        } else {
            transition = { type: 'fade' };
            diagnostics.add({
                code: 'odp.transition.approximated', element: 'presentation:transition-style="' + legacy + '"', location, severity: 'approximated',
                message: 'The transition "' + legacy + '" is read as a fade.'
            });
        }
    }
    const kind: string | undefined = props['presentation:transition-type'];
    const duration: RegExpExecArray | null = /^PT([0-9.]+)S$/.exec(props['presentation:duration'] || '');
    if (kind === 'automatic' || kind === 'semi-automatic') {
        transition = transition || { type: 'none' };
        if (duration !== null) {
            transition.advanceAfterSec = parseFloat(duration[1]);
        }
        transition.advanceOnClick = kind === 'semi-automatic';
    }
    if (transition !== undefined && (speed === 'slow' || speed === 'medium' || speed === 'fast')) {
        transition.speed = speed;
    }
    return transition;
}

function findDescendant(element: OoxmlElement, namespaceUri: string, local: string): OoxmlElement | undefined {
    const kids: OoxmlElement[] = childElements(element);
    for (let i: number = 0; i < kids.length; i++) {
        if (kids[i].namespaceUri === namespaceUri && kids[i].localName === local) {
            return kids[i];
        }
        const deeper: OoxmlElement | undefined = findDescendant(kids[i], namespaceUri, local);
        if (deeper !== undefined) {
            return deeper;
        }
    }
    return undefined;
}

function hasMainSequence(element: OoxmlElement): boolean {
    const kids: OoxmlElement[] = childElements(element);
    for (let i: number = 0; i < kids.length; i++) {
        if (kids[i].namespaceUri === NS_ANIM && attr(kids[i], NS_PRESENTATION, 'node-type') === 'main-sequence') {
            return true;
        }
        if (hasMainSequence(kids[i])) {
            return true;
        }
    }
    return false;
}

function pageBackground(props: { [key: string]: string }, diagnostics: DiagnosticsCollector, location: string): IrFill | undefined {
    return readFill(props, diagnostics, location);
}

/**
 * Reads an ODF package.
 *
 * @param {Map<string, Uint8Array>} entries - Package entries keyed by relative name.
 * @param {DiagnosticsCollector} diagnostics - Collector for constructs that are not converted.
 * @returns {IrPresentation} The presentation.
 * @throws {PresentationError} `package/missing-part` when `content.xml` is missing.
 */
export function readOdp(entries: Map<string, Uint8Array>, diagnostics: DiagnosticsCollector): IrPresentation {
    const contentBytes: Uint8Array | undefined = entries.get('content.xml');
    if (contentBytes === undefined) {
        throw new PresentationError('package/missing-part', 'The ODP package has no content.xml.');
    }
    const content: OoxmlElement = parseOdfPart(contentBytes, 'content.xml');
    const stylesBytes: Uint8Array | undefined = entries.get('styles.xml');
    const styles: OoxmlElement | undefined = stylesBytes === undefined ? undefined : parseOdfPart(stylesBytes, 'styles.xml');
    const registry: StyleRegistry = new StyleRegistry();
    if (styles !== undefined) {
        registry.addStylesPart(styles);
    }
    registry.addContentPart(content);
    const context: ShapeContext = { registry, diagnostics, entries };
    const result: IrPresentation = { masters: [], slides: [] };

    const masterStyles: OoxmlElement | undefined = styles === undefined ? undefined : firstChild(styles, NS_OFFICE, 'master-styles');
    const masterPages: OoxmlElement[] = masterStyles === undefined ? [] : childElements(masterStyles, NS_STYLE, 'master-page');
    const masterSizes: { [name: string]: { w?: number; h?: number } } = {};
    for (let i: number = 0; i < masterPages.length; i++) {
        const name: string = attr(masterPages[i], NS_STYLE, 'name') || 'Master' + (i + 1);
        const location: string = 'master page ' + name;
        const layout: { [key: string]: string } = registry.pageLayout(attr(masterPages[i], NS_STYLE, 'page-layout-name'));
        const master: IrMaster = {
            name,
            shapes: parseShapes(masterPages[i], context, location),
            widthPt: readLength(layout['fo:page-width'], diagnostics, 'fo:page-width', location),
            heightPt: readLength(layout['fo:page-height'], diagnostics, 'fo:page-height', location)
        };
        const background: IrFill | undefined = pageBackground(registry.resolve('drawing-page', attr(masterPages[i], NS_DRAW, 'style-name'),
                                                                               'drawing-page-properties'), diagnostics, location);
        if (background !== undefined) {
            master.background = background;
        }
        masterSizes[name] = { w: master.widthPt, h: master.heightPt };
        result.masters.push(master);
    }

    const body: OoxmlElement | undefined = firstChild(content, NS_OFFICE, 'body');
    const presentation: OoxmlElement | undefined = body === undefined ? undefined : firstChild(body, NS_OFFICE, 'presentation');
    if (presentation === undefined) {
        throw new PresentationError('package/missing-part', 'The ODP package has no office:presentation body.');
    }
    const pages: OoxmlElement[] = childElements(presentation, NS_DRAW, 'page');
    for (let i: number = 0; i < pages.length; i++) {
        const location: string = 'slide ' + (i + 1);
        const props: { [key: string]: string } = registry.resolve('drawing-page', attr(pages[i], NS_DRAW, 'style-name'), 'drawing-page-properties');
        const slide: IrSlide = {
            name: attr(pages[i], NS_DRAW, 'name') || 'page' + (i + 1),
            masterName: attr(pages[i], NS_DRAW, 'master-page-name'),
            shapes: parseShapes(pages[i], context, location)
        };
        if (props['presentation:visibility'] === 'hidden') {
            slide.hidden = true;
        }
        if (props['presentation:background-objects-visible'] === 'false') {
            slide.showMasterShapes = false;
        }
        const background: IrFill | undefined = pageBackground(props, diagnostics, location);
        if (background !== undefined) {
            slide.background = background;
        }
        const transition: IrTransition | undefined = transitionFromStyle(props, findDescendant(pages[i], NS_ANIM, 'transitionFilter'), diagnostics, location);
        if (transition !== undefined) {
            slide.transition = transition;
        }
        const notes: OoxmlElement | undefined = firstChild(pages[i], NS_PRESENTATION, 'notes');
        if (notes !== undefined) {
            const shapes: IrShape[] = parseShapes(notes, context, location + ' notes').filter((s: IrShape): boolean => s.placeholder === 'notes');
            if (shapes.length > 0) {
                slide.notes = shapes;
            }
        }
        if (hasMainSequence(pages[i])) {
            diagnostics.add({
                code: 'odp.animation.dropped', element: 'anim:par', location, severity: 'dropped',
                message: 'Shape animations are not converted.'
            });
        }
        result.slides.push(slide);
    }

    const first: { w?: number; h?: number } | undefined = result.masters.length === 0 ? undefined
        : masterSizes[result.slides.length > 0 && result.slides[0].masterName !== undefined && masterSizes[result.slides[0].masterName] !== undefined
            ? result.slides[0].masterName : result.masters[0].name];
    if (first !== undefined && first.w !== undefined && first.h !== undefined) {
        result.widthPt = first.w;
        result.heightPt = first.h;
    }
    const metaBytes: Uint8Array | undefined = entries.get('meta.xml');
    if (metaBytes !== undefined) {
        const meta: OoxmlElement | undefined = firstChild(parseOdfPart(metaBytes, 'meta.xml'), NS_OFFICE, 'meta');
        const pick: (ns: string, name: string) => string | undefined = (ns: string, name: string): string | undefined => {
            const found: OoxmlElement | undefined = meta === undefined ? undefined : firstChild(meta, ns, name);
            const value: string = found === undefined ? '' : textContent(found).trim();
            return value.length === 0 ? undefined : value;
        };
        result.title = pick(NS_DC, 'title');
        result.subject = pick(NS_DC, 'subject');
        result.description = pick(NS_DC, 'description');
        result.keywords = pick(NS_META, 'keyword');
        result.author = pick(NS_DC, 'creator') || pick(NS_META, 'initial-creator');
        result.created = pick(NS_META, 'creation-date');
        result.modified = pick(NS_DC, 'date');
    }
    return result;
}
