/**
 * Internal `p:timing` XML helpers shared by the animation model classes.
 *
 * @remarks
 * Citation: `pml.xsd` `CT_SlideTiming`, `CT_TLCommonTimeNodeData`, `CT_TLTimeCondition`, `CT_BuildList`.
 *
 * @packageDocumentation
 */
import { PresentationError } from '../errors';
import { PML_NS } from '../presentation/constants';
import { ownerNamespace } from '../xml/office-dialect';
import { OoxmlAttribute, OoxmlElement, OoxmlText, parseXml } from '../xml/index';
import { asMutable } from '../shapes/dom-utils';
import { Shape } from '../shapes/shape';
import { EffectType } from './animation-enums';

type Child = OoxmlElement | OoxmlText;

/** Deepest `p:timing` nesting the reader follows. */
export const MAX_DEPTH: number = 64;

/** Behaviour element names (`CT_TimeNodeList` members that animate). */
export const BEHAVIOR_NAMES: string[] = ['set', 'anim', 'animEffect', 'animClr', 'animScale', 'animRot', 'animMotion', 'cmd'];

/** Shared state of one slide's timeline. */
export interface TimelineHost {
    readonly root: () => OoxmlElement;
    readonly notify: () => void;
    readonly shapes: () => Shape[];
}

/**
 * @internal
 * @param {string} message - Text.
 * @returns {PresentationError} Error.
 */
export function invalid(message: string): PresentationError {
    return new PresentationError('model/invalid-argument', message);
}

/**
 * Error for an effect type that cannot be written: `Custom` or a value that is not a member.
 *
 * @internal
 * @param {EffectType} value - The rejected value.
 * @returns {PresentationError} Error.
 */
export function badEffectType(value: EffectType): PresentationError {
    const label: string | undefined = EffectType[value];
    return invalid(`The EffectType ${label === undefined ? String(value) : label} is a not valid one`);
}

/**
 * @internal
 * @param {OoxmlElement} el - Element.
 * @param {string} name - Attribute.
 * @returns {string | undefined} Value.
 */
export function attr(el: OoxmlElement, name: string): string | undefined {
    for (let i: number = 0; i < el.attributes.length; i++) {
        if (el.attributes[i].localName === name && el.attributes[i].namespaceUri === '') { return el.attributes[i].value; }
    }
    return undefined;
}

/**
 * @internal
 * @param {OoxmlElement} el - Element.
 * @param {string} name - Attribute.
 * @param {string | undefined} value - New value; `undefined` removes it.
 */
export function setAttr(el: OoxmlElement, name: string, value: string | undefined): void {
    const attrs: OoxmlAttribute[] = asMutable(el).attributes as OoxmlAttribute[];
    for (let i: number = 0; i < attrs.length; i++) {
        if (attrs[i].localName === name && attrs[i].namespaceUri === '') {
            if (value === undefined) { attrs.splice(i, 1); } else { attrs[i] = { namespaceUri: '', localName: name, value }; }
            return;
        }
    }
    if (value !== undefined) { attrs.push({ namespaceUri: '', localName: name, value }); }
}

/**
 * @internal
 * @param {OoxmlElement} parent - Parent.
 * @param {string} name - Local name.
 * @returns {OoxmlElement[]} Matching element children.
 */
export function kids(parent: OoxmlElement, name?: string): OoxmlElement[] {
    const result: OoxmlElement[] = [];
    for (let i: number = 0; i < parent.children.length; i++) {
        const child: Child = parent.children[i];
        if (child.kind === 'element' && (name === undefined || child.localName === name)) { result.push(child); }
    }
    return result;
}

/**
 * @internal
 * @param {OoxmlElement} parent - Parent.
 * @param {string} name - Local name.
 * @returns {OoxmlElement | undefined} First match.
 */
export function kid(parent: OoxmlElement, name: string): OoxmlElement | undefined {
    return kids(parent, name)[0];
}

/**
 * @internal
 * @param {OoxmlElement} root - Slide root.
 * @returns {OoxmlElement | undefined} `p:timing`.
 */
export function findTiming(root: OoxmlElement): OoxmlElement | undefined {
    return kid(root, 'timing');
}

/**
 * Parses a fragment written with the `p` prefix into elements of the slide's namespace.
 *
 * @internal
 * @param {OoxmlElement} root - Slide root.
 * @param {string} xml - Fragment.
 * @returns {OoxmlElement} First element.
 */
export function fragment(root: OoxmlElement, xml: string): OoxmlElement {
    const ns: string = ownerNamespace(root.namespaceUri, PML_NS);
    const dml: string = ownerNamespace(root.namespaceUri, 'http://schemas.openxmlformats.org/drawingml/2006/main');
    return kids(parseXml(`<p:w xmlns:p="${ns}" xmlns:a="${dml}">${xml}</p:w>`))[0];
}

/**
 * @internal
 * @param {OoxmlElement} node - Start.
 * @param {(el: OoxmlElement) => boolean} match - Predicate.
 * @param {number} depth - Current depth.
 * @returns {OoxmlElement[]} Matching descendants, in document order; matches are not searched further.
 */
export function collect(node: OoxmlElement, match: (el: OoxmlElement) => boolean, depth: number = 0): OoxmlElement[] {
    let result: OoxmlElement[] = [];
    if (depth > MAX_DEPTH) { return result; }
    const list: OoxmlElement[] = kids(node);
    for (let i: number = 0; i < list.length; i++) {
        if (match(list[i])) { result.push(list[i]); } else { result = result.concat(collect(list[i], match, depth + 1)); }
    }
    return result;
}

/**
 * @internal
 * @param {OoxmlElement} el - Element.
 * @returns {boolean} Whether it is an effect `p:cTn`.
 */
export function isEffectNode(el: OoxmlElement): boolean {
    const type: string | undefined = attr(el, 'nodeType');
    return el.localName === 'cTn' && (type === 'clickEffect' || type === 'withEffect' || type === 'afterEffect');
}

/**
 * @internal
 * @param {OoxmlElement} seqCTn - Sequence `p:cTn`.
 * @returns {OoxmlElement[]} Effect `p:cTn` nodes in play order.
 */
export function effectNodes(seqCTn: OoxmlElement): OoxmlElement[] {
    return collect(seqCTn, isEffectNode);
}

/**
 * @internal
 * @param {OoxmlElement} timing - `p:timing`.
 * @param {string} nodeType - `mainSeq` or `interactiveSeq`.
 * @returns {OoxmlElement[]} `p:cTn` of each matching `p:seq`.
 */
export function sequenceNodes(timing: OoxmlElement, nodeType: string): OoxmlElement[] {
    const seqs: OoxmlElement[] = collect(timing, (el: OoxmlElement): boolean => el.localName === 'seq');
    const result: OoxmlElement[] = [];
    for (let i: number = 0; i < seqs.length; i++) {
        const cTn: OoxmlElement | undefined = kid(seqs[i], 'cTn');
        if (cTn !== undefined && attr(cTn, 'nodeType') === nodeType) { result.push(cTn); }
    }
    return result;
}

/**
 * Creates `p:timing` with an empty main sequence when missing.
 *
 * @internal
 * @param {OoxmlElement} root - Slide root.
 * @returns {OoxmlElement} `p:timing`.
 */
export function ensureTiming(root: OoxmlElement): OoxmlElement {
    let timing: OoxmlElement | undefined = findTiming(root);
    if (timing === undefined) {
        timing = fragment(root, '<p:timing><p:tnLst><p:par><p:cTn id="-1" dur="indefinite" restart="never" nodeType="tmRoot"><p:childTnLst/></p:cTn></p:par></p:tnLst></p:timing>');
        const children: Child[] = asMutable(root).children;
        let at: number = children.length;
        for (let i: number = 0; i < children.length; i++) {
            const c: Child = children[i];
            if (c.kind === 'element' && c.localName === 'extLst') { at = i; break; }
        }
        children.splice(at, 0, timing);
        assignIds(timing, timing);
    }
    return timing;
}

/**
 * @internal
 * @param {OoxmlElement} timing - `p:timing`.
 * @returns {OoxmlElement | undefined} Root `childTnLst`.
 */
export function rootChildList(timing: OoxmlElement, create: boolean = false): OoxmlElement | undefined {
    const roots: OoxmlElement[] = collect(timing, (el: OoxmlElement): boolean => el.localName === 'cTn' && attr(el, 'nodeType') === 'tmRoot');
    if (roots.length === 0) { return undefined; }
    return create ? ensureChildList(roots[0]) : kid(roots[0], 'childTnLst');
}

/**
 * PowerPoint reports a file as damaged when a sequence or the root node keeps an empty `p:childTnLst`, so an empty
 * main sequence is removed (and the root's child list with it); {@link ensureMainSequence} recreates both.
 *
 * @internal
 * @param {OoxmlElement} root - Slide root.
 * @param {OoxmlElement} seqCTn - Main sequence `p:cTn`.
 */
export function dropEmptyMainSequence(root: OoxmlElement, seqCTn: OoxmlElement): void {
    const timing: OoxmlElement | undefined = findTiming(root);
    const list: OoxmlElement | undefined = timing === undefined ? undefined : rootChildList(timing);
    if (list === undefined || effectNodes(seqCTn).length > 0) { return; }
    const children: Child[] = asMutable(list).children;
    for (let i: number = 0; i < children.length; i++) {
        const child: Child = children[i];
        if (child.kind === 'element' && child.localName === 'seq' && kid(child, 'cTn') === seqCTn) { children.splice(i, 1); break; }
    }
    dropEmptyRootList(root);
}

/**
 * Removes the root node's `p:childTnLst` when it has no sequence left.
 *
 * @internal
 * @param {OoxmlElement} root - Slide root.
 */
export function dropEmptyRootList(root: OoxmlElement): void {
    const timing: OoxmlElement | undefined = findTiming(root);
    const list: OoxmlElement | undefined = timing === undefined ? undefined : rootChildList(timing);
    if (timing === undefined || list === undefined || kids(list).length > 0) { return; }
    const owner: OoxmlElement | undefined = collect(timing, (el: OoxmlElement): boolean => kid(el, 'childTnLst') === list)[0];
    if (owner === undefined) { return; }
    const children: Child[] = asMutable(owner).children;
    children.splice(children.indexOf(list), 1);
}

/**
 * Creates the main sequence when missing.
 *
 * @internal
 * @param {OoxmlElement} root - Slide root.
 * @returns {OoxmlElement | undefined} Main sequence `p:cTn`.
 */
export function ensureMainSequence(root: OoxmlElement): OoxmlElement | undefined {
    const timing: OoxmlElement = ensureTiming(root);
    const found: OoxmlElement[] = sequenceNodes(timing, 'mainSeq');
    if (found.length > 0) { return found[0]; }
    const list: OoxmlElement | undefined = rootChildList(timing, true);
    if (list === undefined) { return undefined; }
    const seq: OoxmlElement = fragment(root, '<p:seq concurrent="1" nextAc="seek"><p:cTn id="-1" dur="indefinite" nodeType="mainSeq"><p:childTnLst/></p:cTn>' +
        '<p:prevCondLst><p:cond evt="onPrev" delay="0"><p:tgtEl><p:sldTgt/></p:tgtEl></p:cond></p:prevCondLst>' +
        '<p:nextCondLst><p:cond evt="onNext" delay="0"><p:tgtEl><p:sldTgt/></p:tgtEl></p:cond></p:nextCondLst></p:seq>');
    asMutable(list).children.splice(0, 0, seq);
    assignIds(timing, seq);
    return kid(seq, 'cTn');
}

/**
 * Replaces every `id="-1"` placeholder in `added` with a number unused in `timing`.
 *
 * @internal
 * @param {OoxmlElement} timing - `p:timing`.
 * @param {OoxmlElement} added - New subtree.
 */
export function assignIds(timing: OoxmlElement, added: OoxmlElement): void {
    let max: number = 0;
    const all: OoxmlElement[] = [];
    const walk: (el: OoxmlElement, depth: number) => void = (el: OoxmlElement, depth: number): void => {
        if (depth > MAX_DEPTH) { return; }
        if (el.localName === 'cTn') {
            all.push(el);
            const id: number = Number(attr(el, 'id'));
            if (id > max) { max = id; }
        }
        const list: OoxmlElement[] = kids(el);
        for (let i: number = 0; i < list.length; i++) { walk(list[i], depth + 1); }
    };
    walk(timing, 0);
    for (let i: number = 0; i < all.length; i++) {
        if (attr(all[i], 'id') === '-1') { max++; setAttr(all[i], 'id', String(max)); }
    }
    if (added === undefined) { return; }
}

/**
 * @internal
 * @param {OoxmlElement} cTn - Time node.
 * @returns {OoxmlElement} Its `childTnLst`, created when missing.
 */
export function ensureChildList(cTn: OoxmlElement): OoxmlElement {
    let list: OoxmlElement | undefined = kid(cTn, 'childTnLst');
    if (list === undefined) {
        list = { kind: 'element', namespaceUri: cTn.namespaceUri, localName: 'childTnLst', prefixHint: cTn.prefixHint, attributes: [], children: [] };
        asMutable(cTn).children.push(list);
    }
    return list;
}

/**
 * @internal
 * @param {OoxmlElement} effect - Effect `p:cTn`.
 * @returns {{ spid: string; paragraph?: number } | undefined} First target found below the effect.
 */
export function targetOf(effect: OoxmlElement): { spid: string; paragraph?: number } | undefined {
    const found: OoxmlElement[] = collect(effect, (el: OoxmlElement): boolean => el.localName === 'spTgt');
    if (found.length === 0) { return undefined; }
    const spid: string | undefined = attr(found[0], 'spid');
    if (spid === undefined) { return undefined; }
    const range: OoxmlElement[] = collect(found[0], (el: OoxmlElement): boolean => el.localName === 'pRg');
    return range.length === 0 ? { spid } : { spid, paragraph: Number(attr(range[0], 'st')) };
}

/**
 * Rebuilds the click / with / after group structure of a sequence from its effects in play order.
 *
 * @internal
 * @param {OoxmlElement} root - Slide root.
 * @param {OoxmlElement} seqCTn - Sequence `p:cTn`.
 * @param {OoxmlElement[]} effects - Effect `p:cTn` nodes in play order.
 * @param {boolean} interactive - Whether the sequence is interactive.
 */
export function regroup(root: OoxmlElement, seqCTn: OoxmlElement, effects: OoxmlElement[], interactive: boolean): void {
    const list: OoxmlElement = ensureChildList(seqCTn);
    const out: Child[] = [];
    let clickList: OoxmlElement | undefined;
    let groupList: OoxmlElement | undefined;
    let elapsed: number = 0;
    let span: number = 0;
    const make: (delay: string) => { par: OoxmlElement; list: OoxmlElement } = (delay: string): { par: OoxmlElement; list: OoxmlElement } => {
        const par: OoxmlElement = fragment(root, `<p:par><p:cTn id="-1" fill="hold"><p:stCondLst><p:cond delay="${delay}"/></p:stCondLst><p:childTnLst/></p:cTn></p:par>`);
        return { par, list: kid(kid(par, 'cTn') as OoxmlElement, 'childTnLst') as OoxmlElement };
    };
    for (let i: number = 0; i < effects.length; i++) {
        const type: string | undefined = attr(effects[i], 'nodeType');
        if (type === 'clickEffect' || clickList === undefined) {
            const click: { par: OoxmlElement; list: OoxmlElement } = make(interactive ? '0' : 'indefinite');
            out.push(click.par);
            clickList = click.list;
            groupList = undefined;
            elapsed = 0;
            span = 0;
        }
        if (groupList === undefined || type === 'afterEffect') {
            elapsed += span;
            span = 0;
            const group: { par: OoxmlElement; list: OoxmlElement } = make(String(elapsed));
            asMutable(clickList).children.push(group.par);
            groupList = group.list;
        }
        const wrap: OoxmlElement = fragment(root, '<p:par/>');
        asMutable(wrap).children.push(effects[i]);
        asMutable(groupList).children.push(wrap);
        span = Math.max(span, spanOf(effects[i]));
    }
    asMutable(list).children.splice(0, list.children.length, ...out);
    const timing: OoxmlElement | undefined = findTiming(root);
    if (timing !== undefined) { assignIds(timing, seqCTn); }
}

function spanOf(effect: OoxmlElement): number {
    let max: number = 0;
    const nodes: OoxmlElement[] = collect(effect, (el: OoxmlElement): boolean => el.localName === 'cTn');
    for (let i: number = 0; i < nodes.length; i++) {
        const d: number = Number(attr(nodes[i], 'dur'));
        if (d > max) { max = d; }
    }
    const stList: OoxmlElement | undefined = kid(effect, 'stCondLst');
    const cond: OoxmlElement | undefined = stList === undefined ? undefined : kid(stList, 'cond');
    const delay: number = cond === undefined ? 0 : Number(attr(cond, 'delay'));
    return max + (delay > 0 ? delay : 0);
}

/**
 * Removes `p:bldP` entries of shapes no effect targets any more, and an empty `p:bldLst`.
 *
 * @internal
 * @param {OoxmlElement} root - Slide root.
 */
export function pruneBuilds(root: OoxmlElement): void {
    const timing: OoxmlElement | undefined = findTiming(root);
    if (timing === undefined) { return; }
    const bld: OoxmlElement | undefined = kid(timing, 'bldLst');
    if (bld === undefined) { return; }
    const used: { [spid: string]: boolean } = {};
    const targets: OoxmlElement[] = collect(timing, (el: OoxmlElement): boolean => el.localName === 'spTgt');
    for (let i: number = 0; i < targets.length; i++) { used[attr(targets[i], 'spid') as string] = true; }
    const children: Child[] = asMutable(bld).children;
    for (let i: number = children.length - 1; i >= 0; i--) {
        const c: Child = children[i];
        if (c.kind === 'element' && c.localName === 'bldP' && !used[attr(c, 'spid') as string]) { children.splice(i, 1); }
    }
    if (kids(bld).length === 0) {
        const parent: Child[] = asMutable(timing).children;
        parent.splice(parent.indexOf(bld), 1);
    }
}

/**
 * Adds or replaces the `p:bldP` of a shape.
 *
 * @internal
 * @param {OoxmlElement} root - Slide root.
 * @param {string} spid - Shape id.
 * @param {string} build - `whole`, `allAtOnce` or `p`.
 * @param {number} level - Build level.
 * @param {boolean} text - Whether the shape has a text body.
 */
export function writeBuild(root: OoxmlElement, spid: string, build: string, level: number, text: boolean): void {
    const timing: OoxmlElement = ensureTiming(root);
    let bld: OoxmlElement | undefined = kid(timing, 'bldLst');
    if (bld === undefined) {
        bld = fragment(root, '<p:bldLst/>');
        const children: Child[] = asMutable(timing).children;
        let at: number = children.length;
        for (let i: number = 0; i < children.length; i++) {
            const c: Child = children[i];
            if (c.kind === 'element' && c.localName === 'extLst') { at = i; break; }
        }
        children.splice(at, 0, bld);
    }
    const existing: OoxmlElement[] = kids(bld, 'bldP').filter((el: OoxmlElement): boolean => attr(el, 'spid') === spid);
    const list: Child[] = asMutable(bld).children;
    for (let i: number = 0; i < existing.length; i++) { list.splice(list.indexOf(existing[i]), 1); }
    if (!text) { return; }
    list.push(fragment(root, `<p:bldP spid="${spid}" grpId="0"${build === 'whole' ? ' animBg="1"' : ` build="${build}"${level > 1 ? ` bldLvl="${level}"` : ''}`}/>`));
}

/**
 * @internal
 * @param {OoxmlElement} root - Slide root.
 * @param {string} spid - Shape id.
 * @returns {OoxmlElement | undefined} `p:bldP` of the shape.
 */
export function buildOf(root: OoxmlElement, spid: string): OoxmlElement | undefined {
    const timing: OoxmlElement | undefined = findTiming(root);
    const bld: OoxmlElement | undefined = timing === undefined ? undefined : kid(timing, 'bldLst');
    return bld === undefined ? undefined : kids(bld, 'bldP').filter((el: OoxmlElement): boolean => attr(el, 'spid') === spid)[0];
}
