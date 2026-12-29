/**
 * Behaviors of an effect.
 *
 * @packageDocumentation
 */
import { OoxmlElement } from '../xml/index';
import { PresentationError } from '../errors';
import { BehaviorAdditiveType } from './animation-enums';
import { BehaviorProperties } from './behavior-properties';
import { Timing } from './timing';
import { attr, BEHAVIOR_NAMES, kid, kids, setAttr, TimelineHost } from './timeline-xml';

/**
 * One behavior of an effect (`p:set`, `p:anim`, `p:animEffect`, ...): a live view over its `p:cBhvr`.
 *
 * @remarks
 * Behavior markup this class does not model is kept when settings change.
 * Citation: `pml.xsd` `CT_TLCommonBehaviorData`.
 */
export class Behavior {
    private readonly node: () => OoxmlElement;
    private readonly host: TimelineHost;
    private readonly timingView: Timing;
    private readonly propertyList: BehaviorProperties;

    /**
     * @internal
     * @param {TimelineHost} host - Timeline host.
     * @param {() => OoxmlElement} node - Returns the behavior element.
     */
    constructor(host: TimelineHost, node: () => OoxmlElement) {
        this.host = host;
        this.node = node;
        this.timingView = new Timing(host, (): OoxmlElement => kid(this.common(), 'cTn') as OoxmlElement);
        this.propertyList = new BehaviorProperties((): OoxmlElement => this.common());
    }

    /**
     * Whether the value accumulates over repeats: `true` for `always`, `false` for `none`, `null` when absent.
     *
     * @returns {boolean | null} Accumulate setting.
     */
    get accumulate(): boolean | null {
        const raw: string | undefined = attr(this.common(), 'accumulate');
        return raw === 'always' ? true : (raw === 'none' ? false : null);
    }
    set accumulate(value: boolean | null) {
        if (value !== null && typeof value !== 'boolean') { throw new PresentationError('model/invalid-argument', 'accumulate must be a boolean or null.'); }
        setAttr(this.common(), 'accumulate', value === null ? undefined : (value ? 'always' : 'none'));
        this.host.notify();
    }

    /**
     * How the value combines with the base value (`additive`); `NotDefined` when absent.
     *
     * @returns {BehaviorAdditiveType} Additive type.
     */
    get additive(): BehaviorAdditiveType {
        switch (attr(this.common(), 'additive')) {
        case 'base': return BehaviorAdditiveType.Base;
        case 'sum': return BehaviorAdditiveType.Sum;
        case 'repl': return BehaviorAdditiveType.Replace;
        case 'mult': return BehaviorAdditiveType.Multiply;
        case 'none': return BehaviorAdditiveType.None;
        default: return BehaviorAdditiveType.NotDefined;
        }
    }
    set additive(value: BehaviorAdditiveType) {
        const tokens: { [value: number]: string | undefined } = {};
        tokens[BehaviorAdditiveType.NotDefined] = undefined;
        tokens[BehaviorAdditiveType.None] = 'none';
        tokens[BehaviorAdditiveType.Base] = 'base';
        tokens[BehaviorAdditiveType.Sum] = 'sum';
        tokens[BehaviorAdditiveType.Replace] = 'repl';
        tokens[BehaviorAdditiveType.Multiply] = 'mult';
        if (!(value in tokens)) { throw new PresentationError('model/invalid-argument', 'additive is not a BehaviorAdditiveType member.'); }
        setAttr(this.common(), 'additive', tokens[value]);
        this.host.notify();
    }

    /**
     * Timing of the behavior. Setting copies the values of the given timing; no state is shared.
     *
     * @returns {Timing} Live timing.
     */
    get timing(): Timing {
        return this.timingView;
    }
    set timing(value: Timing) {
        if (!(value instanceof Timing)) { throw new PresentationError('model/invalid-argument', 'timing must be a Timing.'); }
        if (value !== this.timingView) { this.timingView.copyFrom(value); }
    }

    /**
     * Properties the behavior animates (`p:attrNameLst`). Read only.
     *
     * @returns {BehaviorProperties} Live properties.
     */
    get properties(): BehaviorProperties {
        return this.propertyList;
    }

    private common(): OoxmlElement {
        return kid(this.node(), 'cBhvr') as OoxmlElement;
    }
}

/**
 * The behaviors of an effect, in document order. Read only.
 */
export class Behaviors {
    private readonly host: TimelineHost;
    private readonly effect: () => OoxmlElement;
    private readonly cache: Array<{ node: OoxmlElement; item: Behavior }> = [];

    /**
     * @internal
     * @param {TimelineHost} host - Timeline host.
     * @param {() => OoxmlElement} effect - Returns the effect `p:cTn`.
     */
    constructor(host: TimelineHost, effect: () => OoxmlElement) {
        this.host = host;
        this.effect = effect;
    }

    /**
     * Number of behaviors.
     *
     * @returns {number} Count.
     */
    get count(): number {
        return this.nodes().length;
    }

    /**
     * Behavior at an index.
     *
     * @param {number} index - Zero-based index.
     * @returns {Behavior} The behavior.
     * @throws {PresentationError} `model/invalid-argument` for a non-integer, `model/out-of-range` outside `0..count-1`.
     */
    at(index: number): Behavior {
        if (typeof index !== 'number' || Math.floor(index) !== index) { throw new PresentationError('model/invalid-argument', 'index must be an integer.'); }
        const nodes: OoxmlElement[] = this.nodes();
        if (index < 0 || index >= nodes.length) { throw new PresentationError('model/out-of-range', 'index is out of range.'); }
        for (let i: number = 0; i < this.cache.length; i++) {
            if (this.cache[i].node === nodes[index]) { return this.cache[i].item; }
        }
        const node: OoxmlElement = nodes[index];
        const item: Behavior = new Behavior(this.host, (): OoxmlElement => node);
        this.cache.push({ node, item });
        return item;
    }

    /**
     * Position of a behavior, or `-1`.
     *
     * @param {Behavior} item - Behavior.
     * @returns {number} Index or `-1`.
     */
    indexOf(item: Behavior): number {
        const count: number = this.count;
        for (let i: number = 0; i < count; i++) {
            if (this.at(i) === item) { return i; }
        }
        return -1;
    }

    private nodes(): OoxmlElement[] {
        const list: OoxmlElement | undefined = kid(this.effect(), 'childTnLst');
        return list === undefined ? [] : kids(list).filter((el: OoxmlElement): boolean => BEHAVIOR_NAMES.indexOf(el.localName) >= 0 && kid(el, 'cBhvr') !== undefined);
    }
}
