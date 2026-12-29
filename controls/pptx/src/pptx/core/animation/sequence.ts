/**
 * Animation sequence.
 *
 * @packageDocumentation
 */
import { PresentationError } from '../errors';
import { OoxmlElement } from '../xml/index';
import { asMutable } from '../shapes/dom-utils';
import { Shape } from '../shapes/shape';
import { BuildType, EffectSubtype, EffectTriggerType, EffectType } from './animation-enums';
import { acceptsSubtype, describeSubtypes, EffectParts, effectParts, EffectPreset, presetForType } from './animation-mapping';
import { Effect } from './effect';
import {
    assignIds, attr, badEffectType, collect, dropEmptyMainSequence, effectNodes, ensureMainSequence, findTiming, fragment, invalid, kid, pruneBuilds,
    regroup, TimelineHost, writeBuild
} from './timeline-xml';

/**
 * A list of effects in play order: the main sequence, or one interactive sequence.
 *
 * @remarks
 * A live view over the sequence's `p:cTn`; markup is created on the first write. Citation: `pml.xsd` `CT_TLTimeNodeSequence`.
 */
export class Sequence {
    private readonly host: TimelineHost;
    private readonly locate: (create: boolean) => OoxmlElement | undefined;
    private readonly interactive: boolean;
    private readonly cache: Array<{ node: OoxmlElement; effect: Effect }> = [];

    /**
     * @internal
     * @param {TimelineHost} host - Timeline host.
     * @param {boolean} interactive - Whether this is an interactive sequence.
     * @param {(create: boolean) => OoxmlElement | undefined} locate - Returns the sequence `p:cTn`.
     */
    constructor(host: TimelineHost, interactive: boolean, locate: (create: boolean) => OoxmlElement | undefined) {
        this.host = host;
        this.interactive = interactive;
        this.locate = locate;
    }

    /**
     * Number of effects.
     *
     * @returns {number} Count.
     */
    get count(): number {
        return this.nodes().length;
    }

    /**
     * Shape whose click starts an interactive sequence. `undefined` on the main sequence, where setting it throws.
     *
     * @returns {Shape} Trigger shape.
     */
    get triggerShape(): Shape {
        const seq: OoxmlElement | undefined = this.interactive ? this.locate(false) : undefined;
        const list: OoxmlElement | undefined = seq === undefined ? undefined : kid(seq, 'stCondLst');
        const found: OoxmlElement[] = list === undefined ? [] : collect(list, (el: OoxmlElement): boolean => el.localName === 'spTgt');
        const spid: string | undefined = found.length === 0 ? undefined : attr(found[0], 'spid');
        return this.host.shapes().filter((s: Shape): boolean => s.id === spid)[0];
    }
    set triggerShape(value: Shape) {
        const seq: OoxmlElement | undefined = this.interactive ? this.locate(false) : undefined;
        if (seq === undefined) { throw invalid('Only an interactive sequence has a trigger shape.'); }
        this.requireShape(value);
        const list: OoxmlElement = kid(seq, 'stCondLst') as OoxmlElement;
        const targets: OoxmlElement[] = collect(list, (el: OoxmlElement): boolean => el.localName === 'spTgt');
        for (let i: number = 0; i < targets.length; i++) {
            asMutable(targets[i]).attributes = [{ namespaceUri: '', localName: 'spid', value: value.id }];
        }
        this.host.notify();
    }

    /**
     * Effect at an index.
     *
     * @param {number} index - Zero-based index.
     * @returns {Effect} The effect.
     * @throws {PresentationError} `model/invalid-argument` for a non-integer, `model/out-of-range` outside `0..count-1`.
     */
    at(index: number): Effect {
        const nodes: OoxmlElement[] = this.nodes();
        checkIndex(index, nodes.length - 1);
        return this.wrap(nodes[index]);
    }

    /**
     * Adds an effect for a shape at the end of the sequence.
     *
     * @param {Shape} shape - Shape on this slide.
     * @param {EffectType} effectType - Effect kind.
     * @param {EffectSubtype} subtype - Direction or variant.
     * @param {EffectTriggerType} triggerType - What starts the effect.
     * @param {BuildType} buildType - Paragraph build; `AsOneObject` when omitted. `ByLevelParagraphsN` adds one effect per paragraph of level N or less and returns the first.
     * @returns {Effect} The new (first) effect.
     * @throws {PresentationError} `model/invalid-argument` for a shape not on the slide, an unsupported effect, subtype or build, or a build by paragraph on a shape without text. The slide is then unchanged.
     */
    addEffect(shape: Shape, effectType: EffectType, subtype: EffectSubtype, triggerType: EffectTriggerType, buildType?: BuildType): Effect {
        const build: BuildType = buildType === undefined ? BuildType.AsOneObject : buildType;
        this.requireShape(shape);
        const preset: EffectPreset | undefined = presetForType(effectType);
        if (preset === undefined) { throw badEffectType(effectType); }
        if (!acceptsSubtype(preset, subtype)) { throw invalid(`subtype is not supported by ${EffectType[preset.type]}; use one of: ${describeSubtypes(preset)}.`); }
        if (triggerType !== EffectTriggerType.AfterPrevious && triggerType !== EffectTriggerType.OnClick && triggerType !== EffectTriggerType.WithPrevious) {
            throw invalid('triggerType is not an EffectTriggerType member.');
        }
        if (!(build >= BuildType.AsOneObject && build <= BuildType.ByLevelParagraphs5) || Math.floor(build) !== build) { throw invalid('buildType is not a BuildType member.'); }
        const paragraphs: Array<number | undefined> = [];
        const text: boolean = shape.textBody !== undefined;
        if (build >= BuildType.ByLevelParagraphs1) {
            const body: Shape['textBody'] = shape.textBody;
            const limit: number = build - BuildType.ByLevelParagraphs1 + 1;
            for (let i: number = 0; body !== undefined && i < body.paragraphs.length; i++) {
                const level: number | undefined = body.paragraphs[i].level;
                if ((level === undefined ? 0 : level) + 1 <= limit) { paragraphs.push(i); }
            }
            if (paragraphs.length === 0) { throw invalid('The shape has no paragraph to build.'); }
        } else {
            paragraphs.push(undefined);
        }
        const root: OoxmlElement = this.host.root();
        const seq: OoxmlElement = this.locate(true) as OoxmlElement;
        const existing: OoxmlElement[] = effectNodes(seq);
        const created: OoxmlElement[] = [];
        for (let i: number = 0; i < paragraphs.length; i++) {
            const type: string = triggerType === EffectTriggerType.OnClick ? 'clickEffect' : (triggerType === EffectTriggerType.WithPrevious ? 'withEffect' : 'afterEffect');
            const parts: EffectParts = effectParts(preset, subtype, preset.cls, { spid: shape.id, paragraph: paragraphs[i] });
            created.push(fragment(root, `<p:cTn id="-1" presetID="${parts.presetId}" presetClass="${parts.presetClass}" presetSubtype="${parts.presetSubtype}" fill="hold" grpId="0" nodeType="${type}">` +
                `<p:stCondLst><p:cond delay="0"/></p:stCondLst>${parts.iterate}<p:childTnLst>${parts.children}</p:childTnLst></p:cTn>`));
        }
        if (text) {
            writeBuild(root, shape.id, build === BuildType.AsOneObject ? 'whole' : (build === BuildType.AllParagraphsAtOnce ? 'allAtOnce' : 'p'),
                       build >= BuildType.ByLevelParagraphs1 ? build - BuildType.ByLevelParagraphs1 + 1 : 1, true);
        }
        this.commit(seq, existing.concat(created));
        return this.wrap(created[0]);
    }

    /**
     * Removes every effect.
     */
    clear(): void {
        const seq: OoxmlElement | undefined = this.locate(false);
        if (seq !== undefined && this.nodes().length > 0) { this.commit(seq, []); }
    }

    /**
     * Number of effects on a shape.
     *
     * @param {Shape} shape - Shape.
     * @returns {number} Count.
     */
    getCount(shape: Shape): number {
        return this.getEffectsByShape(shape).length;
    }

    /**
     * Effects on a shape, in play order, as a new array.
     *
     * @param {Shape} shape - Shape.
     * @returns {Effect[]} Effects.
     */
    getEffectsByShape(shape: Shape): Effect[] {
        const result: Effect[] = [];
        const nodes: OoxmlElement[] = this.nodes();
        for (let i: number = 0; i < nodes.length; i++) {
            const effect: Effect = this.wrap(nodes[i]);
            if (this.spidOf(nodes[i]) === shape.id) { result.push(effect); }
        }
        return result;
    }

    /**
     * Places an effect at an index; an effect of another sequence is moved.
     *
     * @param {number} index - Zero-based position, `0..count`.
     * @param {Effect} effect - Effect.
     */
    insert(index: number, effect: Effect): void {
        const nodes: OoxmlElement[] = this.nodes();
        checkIndex(index, nodes.length);
        if (!(effect instanceof Effect)) { throw invalid('effect must be an Effect.'); }
        const node: OoxmlElement = effect.getNode();
        const from: Sequence = effect.sequence;
        if (from !== this) { from.remove(effect); }
        const seq: OoxmlElement = this.locate(true) as OoxmlElement;
        const list: OoxmlElement[] = effectNodes(seq).filter((n: OoxmlElement): boolean => n !== node);
        list.splice(Math.min(index, list.length), 0, node);
        this.cache.push({ node, effect });
        effect.setOwner(this);
        this.commit(seq, list);
    }

    /**
     * Removes an effect; one that is not in this sequence changes nothing.
     *
     * @param {Effect} effect - Effect.
     */
    remove(effect: Effect): void {
        const nodes: OoxmlElement[] = this.nodes();
        const at: number = nodes.indexOf(effect.getNode());
        if (at >= 0) { this.removeNodes((n: OoxmlElement): boolean => n === nodes[at]); }
    }

    /**
     * Removes the effect at an index.
     *
     * @param {number} index - Zero-based index.
     */
    removeAt(index: number): void {
        const nodes: OoxmlElement[] = this.nodes();
        checkIndex(index, nodes.length - 1);
        this.removeNodes((n: OoxmlElement): boolean => n === nodes[index]);
    }

    /**
     * Removes every effect of a shape.
     *
     * @param {Shape} shape - Shape.
     */
    removeByShape(shape: Shape): void {
        this.removeNodes((n: OoxmlElement): boolean => this.spidOf(n) === shape.id);
    }

    /**
     * Rebuilds the group markup from the current effect order.
     *
     * @internal
     */
    reflow(): void {
        const seq: OoxmlElement | undefined = this.locate(false);
        if (seq !== undefined) { this.commit(seq, effectNodes(seq)); }
    }

    private removeNodes(match: (node: OoxmlElement) => boolean): void {
        const seq: OoxmlElement | undefined = this.locate(false);
        if (seq === undefined) { return; }
        const all: OoxmlElement[] = effectNodes(seq);
        const kept: OoxmlElement[] = all.filter((n: OoxmlElement): boolean => !match(n));
        if (kept.length !== all.length) { this.commit(seq, kept); }
    }

    private commit(seq: OoxmlElement, effects: OoxmlElement[]): void {
        const root: OoxmlElement = this.host.root();
        regroup(root, seq, effects, this.interactive);
        if (!this.interactive) { dropEmptyMainSequence(root, seq); }
        pruneBuilds(root);
        const timing: OoxmlElement | undefined = findTiming(root);
        if (timing !== undefined) { assignIds(timing, seq); }
        this.host.notify();
    }

    private nodes(): OoxmlElement[] {
        const seq: OoxmlElement | undefined = this.locate(false);
        return seq === undefined ? [] : effectNodes(seq);
    }

    private wrap(node: OoxmlElement): Effect {
        for (let i: number = 0; i < this.cache.length; i++) {
            if (this.cache[i].node === node) { return this.cache[i].effect; }
        }
        const effect: Effect = new Effect(this.host, this, node);
        this.cache.push({ node, effect });
        return effect;
    }

    private spidOf(node: OoxmlElement): string | undefined {
        const spTgt: OoxmlElement[] = collect(node, (el: OoxmlElement): boolean => el.localName === 'spTgt');
        return spTgt.length === 0 ? undefined : attr(spTgt[0], 'spid');
    }

    private requireShape(shape: Shape): void {
        if (!(shape instanceof Shape) || this.host.shapes().filter((s: Shape): boolean => s.id === shape.id).length === 0) {
            throw invalid('shape is not on this slide.');
        }
    }
}

/**
 * @internal
 * @param {number} index - Index.
 * @param {number} max - Highest valid index.
 */
export function checkIndex(index: number, max: number): void {
    if (typeof index !== 'number' || Math.floor(index) !== index) { throw new PresentationError('model/invalid-argument', 'index must be an integer.'); }
    if (index < 0 || index > max) { throw new PresentationError('model/out-of-range', 'index is out of range.'); }
}

/**
 * @internal
 * @param {TimelineHost} host - Host.
 * @returns {Sequence} Main sequence.
 */
export function mainSequenceFor(host: TimelineHost): Sequence {
    return new Sequence(host, false, (create: boolean): OoxmlElement | undefined => {
        if (create) { return ensureMainSequence(host.root()); }
        const timing: OoxmlElement | undefined = findTiming(host.root());
        if (timing === undefined) { return undefined; }
        const seqs: OoxmlElement[] = collect(timing, (el: OoxmlElement): boolean => el.localName === 'seq');
        return seqs.map((s: OoxmlElement): OoxmlElement | undefined => kid(s, 'cTn')).filter((c: OoxmlElement | undefined): boolean => c !== undefined && attr(c, 'nodeType') === 'mainSeq')[0];
    });
}
