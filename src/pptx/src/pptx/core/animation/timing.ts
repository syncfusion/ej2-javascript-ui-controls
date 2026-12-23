/**
 * Timing settings of an animation time node.
 *
 * @packageDocumentation
 */
import { OoxmlElement, OoxmlText } from '../xml/index';
import { asMutable } from '../shapes/dom-utils';
import { EffectRestartType, EffectTriggerType } from './animation-enums';
import { attr, fragment, invalid, kid, setAttr, TimelineHost } from './timeline-xml';

const MAX_MS: number = 4294967295;

/** @internal */
export interface TriggerAccess {
    get(): EffectTriggerType;
    set(value: EffectTriggerType): void;
}

/**
 * Timing of an effect or behavior: a live view over its `p:cTn`. Times are in seconds; the file stores milliseconds.
 *
 * @remarks
 * A missing attribute reads as its schema default and is not written until set. Invalid values throw
 * `PresentationError` (`model/invalid-argument`) and leave the markup unchanged.
 * Citation: `pml.xsd` `CT_TLCommonTimeNodeData`.
 */
export class Timing {
    private readonly node: () => OoxmlElement;
    private readonly host: TimelineHost;
    private readonly trigger: TriggerAccess | undefined;

    /**
     * @internal
     * @param {TimelineHost} host - Timeline host.
     * @param {() => OoxmlElement} node - Returns the `p:cTn`.
     * @param {TriggerAccess} trigger - Trigger access; absent for behaviors.
     */
    constructor(host: TimelineHost, node: () => OoxmlElement, trigger?: TriggerAccess) {
        this.host = host;
        this.node = node;
        this.trigger = trigger;
    }

    /**
     * Fraction of the duration spent speeding up, `0` to `1` (`accel`).
     *
     * @returns {number} Fraction.
     */
    get accelerate(): number {
        return this.readFraction('accel');
    }
    set accelerate(value: number) {
        if (!isFraction(value) || value + this.readFraction('decel') > 1) { throw invalid('accelerate must be between 0 and 1, and accelerate + decelerate at most 1.'); }
        this.write('accel', String(Math.round(value * 100000)));
    }

    /**
     * Whether the effect plays backwards after playing forwards (`autoRev`).
     *
     * @returns {boolean} `true` when it reverses.
     */
    get autoReverse(): boolean {
        const raw: string | undefined = attr(this.node(), 'autoRev');
        return raw === '1' || raw === 'true';
    }
    set autoReverse(value: boolean) {
        if (typeof value !== 'boolean') { throw invalid('autoReverse must be a boolean.'); }
        this.write('autoRev', value ? '1' : undefined);
    }

    /**
     * Fraction of the duration spent slowing down, `0` to `1` (`decel`).
     *
     * @returns {number} Fraction.
     */
    get decelerate(): number {
        return this.readFraction('decel');
    }
    set decelerate(value: number) {
        if (!isFraction(value) || value + this.readFraction('accel') > 1) { throw invalid('decelerate must be between 0 and 1, and accelerate + decelerate at most 1.'); }
        this.write('decel', String(Math.round(value * 100000)));
    }

    /**
     * Seconds one play takes (`dur`). `0` when not authored; `Infinity` for `indefinite`.
     *
     * @returns {number} Seconds.
     */
    get duration(): number {
        return this.readTime(attr(this.node(), 'dur'), 0);
    }
    set duration(value: number) {
        this.write('dur', String(toMs(value, 'duration')));
    }

    /**
     * Number of plays (`repeatCount`, default `1`); `Infinity` for `indefinite`.
     *
     * @returns {number} Count.
     */
    get repeatCount(): number {
        const raw: string | undefined = attr(this.node(), 'repeatCount');
        if (raw === undefined) { return 1; }
        if (raw === 'indefinite') { return Infinity; }
        const n: number = Number(raw);
        return isFinite(n) ? n / 1000 : 1;
    }
    set repeatCount(value: number) {
        if (typeof value !== 'number' || !isFinite(value) || value < 0 || value * 1000 > MAX_MS) { throw invalid('repeatCount must be a finite number of at least 0.'); }
        this.write('repeatCount', String(Math.round(value * 1000)));
    }

    /**
     * Seconds to keep repeating (`repeatDur`). `0` when not authored.
     *
     * @returns {number} Seconds.
     */
    get repeatDuration(): number {
        return this.readTime(attr(this.node(), 'repeatDur'), 0);
    }
    set repeatDuration(value: number) {
        this.write('repeatDur', String(toMs(value, 'repeatDuration')));
    }

    /**
     * Whether the node may restart (`restart`).
     *
     * @returns {EffectRestartType} Restart rule, `NotDefined` when absent.
     */
    get restart(): EffectRestartType {
        switch (attr(this.node(), 'restart')) {
        case 'always': return EffectRestartType.Always;
        case 'whenNotActive': return EffectRestartType.WhenNotActive;
        case 'never': return EffectRestartType.Never;
        default: return EffectRestartType.NotDefined;
        }
    }
    set restart(value: EffectRestartType) {
        const tokens: { [value: number]: string | undefined } = {};
        tokens[EffectRestartType.NotDefined] = undefined;
        tokens[EffectRestartType.Always] = 'always';
        tokens[EffectRestartType.WhenNotActive] = 'whenNotActive';
        tokens[EffectRestartType.Never] = 'never';
        if (!(value in tokens)) { throw invalid('restart is not an EffectRestartType member.'); }
        this.write('restart', tokens[value]);
    }

    /**
     * Playback speed as a multiple of normal, `1` by default (`spd`).
     *
     * @returns {number} Speed.
     */
    get speed(): number {
        const raw: string | undefined = attr(this.node(), 'spd');
        if (raw === undefined) { return 1; }
        const n: number = raw.charAt(raw.length - 1) === '%' ? Number(raw.slice(0, -1)) / 100 : Number(raw) / 100000;
        return isFinite(n) ? n : 1;
    }
    set speed(value: number) {
        if (typeof value !== 'number' || !isFinite(value) || value <= 0 || value * 100000 > 2147483647) { throw invalid('speed must be a finite number above 0.'); }
        this.write('spd', String(Math.round(value * 100000)));
    }

    /**
     * Seconds to wait before the node starts (`p:stCondLst/p:cond/@delay`). `0` when not authored.
     *
     * @returns {number} Seconds.
     */
    get triggerDelayTime(): number {
        const cond: OoxmlElement | undefined = this.condition(false);
        return cond === undefined ? 0 : this.readTime(attr(cond, 'delay'), 0);
    }
    set triggerDelayTime(value: number) {
        const ms: number = toMs(value, 'triggerDelayTime');
        const cond: OoxmlElement = this.condition(true) as OoxmlElement;
        setAttr(cond, 'delay', String(ms));
        this.host.notify();
    }

    /**
     * What starts the effect. Setting it moves the effect to the matching group and keeps play order.
     * A behavior's timing has no trigger: it reads `WithPrevious` and cannot be set.
     *
     * @returns {EffectTriggerType} Trigger.
     */
    get triggerType(): EffectTriggerType {
        return this.trigger === undefined ? EffectTriggerType.WithPrevious : this.trigger.get();
    }
    set triggerType(value: EffectTriggerType) {
        if (this.trigger === undefined || (value !== EffectTriggerType.AfterPrevious && value !== EffectTriggerType.OnClick && value !== EffectTriggerType.WithPrevious)) {
            throw invalid('triggerType cannot be set here or is not an EffectTriggerType member.');
        }
        this.trigger.set(value);
    }

    /**
     * Copies every value but the trigger from another timing.
     *
     * @internal
     * @param {Timing} other - Source.
     */
    copyFrom(other: Timing): void {
        this.accelerate = 0;
        this.decelerate = 0;
        this.accelerate = other.accelerate;
        this.decelerate = other.decelerate;
        this.autoReverse = other.autoReverse;
        this.duration = other.duration;
        this.repeatCount = other.repeatCount;
        this.repeatDuration = other.repeatDuration;
        this.restart = other.restart;
        this.speed = other.speed;
        this.triggerDelayTime = other.triggerDelayTime;
    }

    private readFraction(name: string): number {
        const n: number = Number(attr(this.node(), name) || 0) / 100000;
        return isFinite(n) ? n : 0;
    }

    private readTime(raw: string | undefined, fallback: number): number {
        if (raw === undefined) { return fallback; }
        if (raw === 'indefinite') { return Infinity; }
        const n: number = Number(raw);
        return isFinite(n) ? n / 1000 : fallback;
    }

    private write(name: string, value: string | undefined): void {
        setAttr(this.node(), name, value);
        this.host.notify();
    }

    private condition(create: boolean): OoxmlElement | undefined {
        const cTn: OoxmlElement = this.node();
        let list: OoxmlElement | undefined = kid(cTn, 'stCondLst');
        if (list === undefined) {
            if (!create) { return undefined; }
            list = fragment(this.host.root(), '<p:stCondLst><p:cond delay="0"/></p:stCondLst>');
            (asMutable(cTn).children as Array<OoxmlElement | OoxmlText>).splice(0, 0, list);
        }
        return kid(list, 'cond');
    }
}

function isFraction(value: number): boolean {
    return typeof value === 'number' && isFinite(value) && value >= 0 && value <= 1;
}

function toMs(value: number, name: string): number {
    if (typeof value !== 'number' || !isFinite(value) || value < 0 || value * 1000 > MAX_MS) { throw invalid(`${name} must be a finite number of seconds of at least 0.`); }
    return Math.round(value * 1000);
}
