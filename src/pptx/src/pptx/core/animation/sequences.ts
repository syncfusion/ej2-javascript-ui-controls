/**
 * Interactive animation sequences and the timeline that owns them.
 *
 * @packageDocumentation
 */
import { OoxmlElement } from '../xml/index';
import { asMutable } from '../shapes/dom-utils';
import { Shape } from '../shapes/shape';
import { checkIndex, mainSequenceFor, Sequence } from './sequence';
import { dropEmptyRootList, ensureTiming, findTiming, fragment, invalid, pruneBuilds, rootChildList, sequenceNodes, assignIds, TimelineHost } from './timeline-xml';

/**
 * The interactive sequences of a slide: each starts when its trigger shape is clicked.
 *
 * @remarks
 * Not a subclass of {@link Sequence} in this implementation: the effect members of `Sequence` do not apply to a
 * collection of sequences, so they are not exposed here. Citation: `pml.xsd` `CT_TLTimeNodeSequence`
 * (`nodeType="interactiveSeq"`).
 */
export class Sequences {
    private readonly host: TimelineHost;
    private readonly cache: Array<{ node: OoxmlElement; sequence: Sequence }> = [];

    /**
     * @internal
     * @param {TimelineHost} host - Timeline host.
     */
    constructor(host: TimelineHost) {
        this.host = host;
    }

    /**
     * Number of interactive sequences.
     *
     * @returns {number} Count.
     */
    get count(): number {
        return this.nodes().length;
    }

    /**
     * Sequence at an index.
     *
     * @param {number} index - Zero-based index.
     * @returns {Sequence} The sequence.
     * @throws {PresentationError} `model/invalid-argument` for a non-integer, `model/out-of-range` outside `0..count-1`.
     */
    at(index: number): Sequence {
        const nodes: OoxmlElement[] = this.nodes();
        checkIndex(index, nodes.length - 1);
        return this.wrap(nodes[index]);
    }

    /**
     * Adds an interactive sequence started by a click on a shape.
     *
     * @param {Shape} shapeTrigger - Shape on this slide.
     * @returns {Sequence} The new sequence.
     * @throws {PresentationError} `model/invalid-argument` when the shape is not on the slide.
     */
    add(shapeTrigger: Shape): Sequence {
        if (!(shapeTrigger instanceof Shape) || this.host.shapes().filter((s: Shape): boolean => s.id === shapeTrigger.id).length === 0) {
            throw invalid('shapeTrigger is not on this slide.');
        }
        const root: OoxmlElement = this.host.root();
        const timing: OoxmlElement = ensureTiming(root);
        const list: OoxmlElement | undefined = rootChildList(timing, true);
        if (list === undefined) { throw invalid('The slide timing has no root node.'); }
        const spid: string = shapeTrigger.id;
        const seq: OoxmlElement = fragment(root, '<p:seq concurrent="1" nextAc="seek"><p:cTn id="-1" restart="whenNotActive" fill="hold" evtFilter="cancelBubble" nodeType="interactiveSeq">' +
            `<p:stCondLst><p:cond evt="onClick" delay="0"><p:tgtEl><p:spTgt spid="${spid}"/></p:tgtEl></p:cond></p:stCondLst>` +
            '<p:endSync evt="end" delay="0"><p:rtn val="all"/></p:endSync><p:childTnLst/></p:cTn>' +
            `<p:nextCondLst><p:cond evt="onClick" delay="0"><p:tgtEl><p:spTgt spid="${spid}"/></p:tgtEl></p:cond></p:nextCondLst></p:seq>`);
        asMutable(list).children.push(seq);
        assignIds(timing, seq);
        this.host.notify();
        return this.at(this.count - 1);
    }

    /**
     * Removes every interactive sequence.
     */
    clear(): void {
        const nodes: OoxmlElement[] = this.nodes();
        for (let i: number = nodes.length - 1; i >= 0; i--) { this.detach(nodes[i]); }
        this.finish(nodes.length > 0);
    }

    /**
     * Removes a sequence of this collection; any other sequence changes nothing.
     *
     * @param {Sequence} sequence - Sequence.
     */
    remove(sequence: Sequence): void {
        const nodes: OoxmlElement[] = this.nodes();
        for (let i: number = 0; i < nodes.length; i++) {
            if (this.wrap(nodes[i]) === sequence) { this.detach(nodes[i]); this.finish(true); return; }
        }
    }

    /**
     * Removes the sequence at an index.
     *
     * @param {number} index - Zero-based index.
     */
    removeAt(index: number): void {
        const nodes: OoxmlElement[] = this.nodes();
        checkIndex(index, nodes.length - 1);
        this.detach(nodes[index]);
        this.finish(true);
    }

    private nodes(): OoxmlElement[] {
        const timing: OoxmlElement | undefined = findTiming(this.host.root());
        return timing === undefined ? [] : sequenceNodes(timing, 'interactiveSeq');
    }

    private wrap(node: OoxmlElement): Sequence {
        for (let i: number = 0; i < this.cache.length; i++) {
            if (this.cache[i].node === node) { return this.cache[i].sequence; }
        }
        const sequence: Sequence = new Sequence(this.host, true, (): OoxmlElement | undefined => (this.nodes().indexOf(node) >= 0 ? node : undefined));
        this.cache.push({ node, sequence });
        return sequence;
    }

    private detach(cTn: OoxmlElement): void {
        const list: OoxmlElement | undefined = rootChildList(ensureTiming(this.host.root()));
        if (list === undefined) { return; }
        const children: Array<OoxmlElement | { kind: 'text' }> = asMutable(list).children;
        for (let i: number = 0; i < children.length; i++) {
            const child: OoxmlElement | { kind: 'text' } = children[i];
            if (child.kind === 'element' && child.localName === 'seq' && child.children.some((c: { kind: string }): boolean => c === cTn)) {
                children.splice(i, 1);
                return;
            }
        }
    }

    private finish(changed: boolean): void {
        if (!changed) { return; }
        dropEmptyRootList(this.host.root());
        pruneBuilds(this.host.root());
        this.host.notify();
    }
}

/**
 * Animations of a slide.
 *
 * @remarks
 * Created lazily by `Slide.timeline`; a slide without `p:timing` reads as empty and is not changed until something is
 * added. Citation: `pml.xsd` `CT_SlideTiming`.
 */
export class AnimationTimeline {
    private readonly main: Sequence;
    private readonly interactive: Sequences;

    /**
     * @internal
     * @param {TimelineHost} host - Timeline host.
     */
    constructor(host: TimelineHost) {
        this.main = mainSequenceFor(host);
        this.interactive = new Sequences(host);
    }

    /**
     * The main (click-through) sequence.
     *
     * @returns {Sequence} Main sequence.
     */
    get mainSequence(): Sequence {
        return this.main;
    }

    /**
     * The interactive sequences.
     *
     * @returns {Sequences} Interactive sequences.
     */
    get interactiveSequences(): Sequences {
        return this.interactive;
    }
}
