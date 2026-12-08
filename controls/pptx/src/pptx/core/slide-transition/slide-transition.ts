/**
 * Slide transition object model.
 *
 * @packageDocumentation
 */
import { PresentationError } from '../errors';
import { PML_NS } from '../presentation/constants';
import { asMutable, findChild, getAttr } from '../shapes/dom-utils';
import { ownerNamespace } from '../xml/office-dialect';
import { MC_NS, OoxmlAttribute, OoxmlElement, OoxmlNamespaceDeclaration, OoxmlText } from '../xml/index';
import {
    attributesFor, effectFromElement, familyInfo, P14_TRANSITION_NS, P15_TRANSITION_NS, P159_TRANSITION_NS,
    ruleForOption, speedFromToken, speedToToken, TransitionAttributes, TransitionFamily, TransitionRule
} from './transition-mapping';
import { TransitionEffect, TransitionEffectOption, TransitionSpeed } from './transition-enums';

/** Largest `advTm` (`xsd:unsignedInt`, milliseconds). */
const MAX_MILLISECONDS: number = 4294967295;

type Child = OoxmlElement | OoxmlText;

/** Settings read from, or about to be written to, `p:transition`. */
interface TransitionState {
    effect: TransitionEffect;
    option: TransitionEffectOption;
    speed: TransitionSpeed;
    click: boolean;
    advanceMs: number | undefined;
    durationMs: number | undefined;
}

/** Where the transition lives on the slide root. */
interface Located {
    readonly index: number;
    /** `p:transition` read for values (the `mc:Choice` copy when wrapped). */
    readonly primary: OoxmlElement;
    /** `mc:Fallback` copy, when wrapped. */
    readonly fallback: OoxmlElement | undefined;
    readonly wrapped: boolean;
}

/**
 * Transition played when a slide appears, and how the show advances to the next slide.
 *
 * @remarks
 * A live view over `p:transition` on the slide: reads come from the slide markup and writes
 * update it, so there is no separate copy to keep in sync. `Slide.slideTransition` always
 * returns one, even when the slide has no `p:transition`; the element is created on first write.
 *
 * Effects from the Open XML standard are written as `p:transition`. Effects PowerPoint added later
 * (`p14`, `p15`, `p159`, and any transition with a duration) are written inside `mc:AlternateContent`
 * with a `p:fade` fallback, as PowerPoint does. Markup this class does not model (sound, extension
 * lists, unknown effects) is kept when other settings change.
 *
 * Reads report what is authored. A missing `spd` is {@link TransitionSpeed.None}, and a missing effect
 * attribute is {@link TransitionEffectOption.None}, not the schema default.
 *
 * Citation: `pml.xsd` `CT_SlideTransition`; `[MS-PPTX]` 2.2.1.
 */
export class SlideTransition {
    private readonly getRoot: () => OoxmlElement;
    private readonly notify: () => void;
    private pendingOption: TransitionEffectOption = TransitionEffectOption.None;
    private pendingDelay: number = 0;

    /**
     * @internal
     * @param {() => OoxmlElement} getRoot - Returns the live slide root.
     * @param {() => void} notify - Called after the markup changes.
     */
    constructor(getRoot: () => OoxmlElement, notify: () => void) {
        this.getRoot = getRoot;
        this.notify = notify;
    }

    /**
     * Whether a mouse click advances to the next slide (`advClick`, default `true`).
     *
     * @returns {boolean} `true` when a click advances.
     */
    get triggerOnClick(): boolean {
        return this.read().click;
    }
    set triggerOnClick(value: boolean) {
        requireBoolean(value, 'triggerOnClick');
        this.write({ click: value });
    }

    /**
     * Whether the slide advances automatically after {@link SlideTransition.timeDelay} (`advTm` present).
     *
     * @returns {boolean} `true` when automatic advance is on.
     */
    get triggerOnTimeDelay(): boolean {
        return this.read().advanceMs !== undefined;
    }
    set triggerOnTimeDelay(value: boolean) {
        requireBoolean(value, 'triggerOnTimeDelay');
        this.write({ advanceMs: value ? secondsToMs(this.pendingDelay) : undefined });
    }

    /**
     * Seconds to wait before advancing automatically (`advTm`). Kept and applied when
     * {@link SlideTransition.triggerOnTimeDelay} is turned on; not stored in the file while it is off.
     *
     * @returns {number} Delay in seconds, `0` when none is authored.
     */
    get timeDelay(): number {
        const advance: number | undefined = this.read().advanceMs;
        return advance === undefined ? this.pendingDelay : advance / 1000;
    }
    set timeDelay(value: number) {
        requireSeconds(value, 'timeDelay');
        this.pendingDelay = value;
        if (this.read().advanceMs !== undefined) { this.write({ advanceMs: secondsToMs(value) }); }
    }

    /**
     * Seconds the transition takes (`p14:dur`). `0` means no duration is authored and PowerPoint uses
     * the speed or the effect default.
     *
     * @returns {number} Duration in seconds.
     */
    get duration(): number {
        const duration: number | undefined = this.read().durationMs;
        return duration === undefined ? 0 : duration / 1000;
    }
    set duration(value: number) {
        requireSeconds(value, 'duration');
        this.write({ durationMs: value === 0 ? undefined : secondsToMs(value) });
    }

    /**
     * Visual effect. Setting a new effect clears an option the new effect does not support.
     * `None` removes the effect and keeps the other settings. An effect this library does not model reads as `None`.
     *
     * @returns {TransitionEffect} Current effect.
     */
    get transitionEffect(): TransitionEffect {
        return this.read().effect;
    }
    set transitionEffect(value: TransitionEffect) {
        requireMember(TransitionEffect, value, 'transitionEffect');
        const current: TransitionState = this.read();
        const wanted: TransitionEffectOption = current.effect === TransitionEffect.None ? this.pendingOption : current.option;
        const option: TransitionEffectOption = wanted !== TransitionEffectOption.None && ruleForOption(value, wanted) !== undefined
            ? wanted : TransitionEffectOption.None;
        this.pendingOption = value === TransitionEffect.None ? TransitionEffectOption.None : this.pendingOption;
        this.write({ effect: value, option }, true);
    }

    /**
     * Direction or variant of the effect. Without an effect the value is held and applied when an effect that
     * supports it is set. With an effect, an unsupported option throws.
     *
     * @returns {TransitionEffectOption} Current option, `None` when the markup does not set one.
     */
    get transitionEffectOption(): TransitionEffectOption {
        const current: TransitionState = this.read();
        return current.effect === TransitionEffect.None ? this.pendingOption : current.option;
    }
    set transitionEffectOption(value: TransitionEffectOption) {
        requireMember(TransitionEffectOption, value, 'transitionEffectOption');
        const current: TransitionState = this.read();
        if (current.effect === TransitionEffect.None) {
            this.pendingOption = value;
            return;
        }
        if (value !== TransitionEffectOption.None && ruleForOption(current.effect, value) === undefined) {
            throw new PresentationError('model/invalid-argument',
                `Option ${TransitionEffectOption[value]} is not supported by effect ${TransitionEffect[current.effect]}.`);
        }
        this.write({ option: value }, true);
    }

    /**
     * Transition speed (`spd`). `None` when the markup sets no speed.
     *
     * @returns {TransitionSpeed} Current speed.
     */
    get speed(): TransitionSpeed {
        return this.read().speed;
    }
    set speed(value: TransitionSpeed) {
        requireMember(TransitionSpeed, value, 'speed');
        this.write({ speed: value });
    }

    private read(): TransitionState {
        const located: Located | undefined = locate(this.getRoot());
        const state: TransitionState = {
            effect: TransitionEffect.None, option: TransitionEffectOption.None, speed: TransitionSpeed.None, click: true,
            advanceMs: undefined, durationMs: undefined
        };
        if (located === undefined) { return state; }
        const primary: OoxmlElement = located.primary;
        state.speed = speedFromToken(attr(primary, '', 'spd'));
        state.click = readBoolean(attr(primary, '', 'advClick'), true);
        state.advanceMs = parseUnsigned(attr(primary, '', 'advTm'));
        state.durationMs = parseOffset(attr(primary, P14_TRANSITION_NS, 'dur'));
        const found: { effect: TransitionEffect; option: TransitionEffectOption } | undefined = recognisedEffect(primary);
        if (found !== undefined) {
            state.effect = found.effect;
            state.option = found.option;
        }
        return state;
    }

    private write(patch: Partial<TransitionState>, effectChanged: boolean = false): void {
        const root: OoxmlElement = this.getRoot();
        const located: Located | undefined = locate(root);
        const current: TransitionState = this.read();
        const next: TransitionState = {
            effect: pick(patch.effect, current.effect), option: pick(patch.option, current.option),
            speed: pick(patch.speed, current.speed), click: pick(patch.click, current.click),
            advanceMs: 'advanceMs' in patch ? patch.advanceMs : current.advanceMs,
            durationMs: 'durationMs' in patch ? patch.durationMs : current.durationMs
        };
        if (located === undefined) {
            if (isDefault(next)) { return; }
            insertContainer(root, undefined, next, undefined, []);
            this.notify();
            return;
        }
        const needsWrapper: boolean = next.durationMs !== undefined && !located.wrapped;
        if (!effectChanged && !needsWrapper) {
            updateInPlace(located, next);
        }
        else {
            rebuild(root, located, next, effectChanged);
        }
        this.notify();
    }
}

function pick<T>(patched: T | undefined, current: T): T {
    return patched === undefined ? current : patched;
}

function isDefault(state: TransitionState): boolean {
    return state.effect === TransitionEffect.None && state.speed === TransitionSpeed.None && state.click &&
        state.advanceMs === undefined && state.durationMs === undefined;
}

function requireBoolean(value: boolean, name: string): void {
    if (typeof value !== 'boolean') {
        throw new PresentationError('model/invalid-argument', `${name} must be a boolean.`);
    }
}

function requireSeconds(value: number, name: string): void {
    if (typeof value !== 'number' || !isFinite(value) || value < 0 || value * 1000 > MAX_MILLISECONDS) {
        throw new PresentationError('model/out-of-range', `${name} must be a finite number of seconds from 0 to ${MAX_MILLISECONDS / 1000}.`);
    }
}

function requireMember(enumeration: { [key: number]: string }, value: number, name: string): void {
    if (typeof value !== 'number' || enumeration[value] === undefined) {
        throw new PresentationError('model/invalid-argument', `${name} is not a valid enumeration member.`);
    }
}

function secondsToMs(seconds: number): number {
    return Math.round(seconds * 1000);
}

function readBoolean(value: string | undefined, fallback: boolean): boolean {
    if (value === '1' || value === 'true') { return true; }
    if (value === '0' || value === 'false') { return false; }
    return fallback;
}

function parseUnsigned(value: string | undefined): number | undefined {
    if (value === undefined || !/^\d+$/.test(value)) { return undefined; }
    const parsed: number = parseInt(value, 10);
    return parsed > MAX_MILLISECONDS ? undefined : parsed;
}

/** Parses `ST_UniversalTimeOffset` (`[MS-PPTX]` 2.3.4.6); bare numbers are milliseconds. */
function parseOffset(value: string | undefined): number | undefined {
    if (value === undefined) { return undefined; }
    const match: RegExpExecArray | null = /^(\d+(?:\.\d+)?)(h|min|s|ms|µs|ns)?$/.exec(value);
    if (match === null) { return undefined; }
    const amount: number = parseFloat(match[1]);
    const unit: string = match[2] === undefined ? 'ms' : match[2];
    const perMs: { [unit: string]: number } = { h: 3600000, min: 60000, s: 1000, ms: 1, 'µs': 0.001, ns: 0.000001 };
    const total: number = Math.round(amount * perMs[unit]);
    return total > MAX_MILLISECONDS ? undefined : total;
}

/** Attribute value with booleans normalised to `1` / `0`. */
function attr(el: OoxmlElement, namespaceUri: string, name: string): string | undefined {
    const value: string | undefined = getAttr(el, namespaceUri, name);
    if (value === 'true') { return '1'; }
    if (value === 'false') { return '0'; }
    return value;
}

function isElement(node: Child, localName: string, namespaceUri: string): node is OoxmlElement {
    return node.kind === 'element' && node.localName === localName && node.namespaceUri === namespaceUri;
}

function pmlNs(root: OoxmlElement): string {
    return ownerNamespace(root.namespaceUri, PML_NS);
}

function familyOf(el: OoxmlElement, root: string): TransitionFamily | undefined {
    if (el.namespaceUri === root || el.namespaceUri === PML_NS) { return 'p'; }
    if (el.namespaceUri === P14_TRANSITION_NS) { return 'p14'; }
    if (el.namespaceUri === P15_TRANSITION_NS) { return 'p15'; }
    if (el.namespaceUri === P159_TRANSITION_NS) { return 'p159'; }
    return undefined;
}

/** Effect children of a transition: everything except `sndAc` and `extLst`. */
function effectChildren(transition: OoxmlElement): OoxmlElement[] {
    const result: OoxmlElement[] = [];
    for (let i: number = 0; i < transition.children.length; i++) {
        const child: Child = transition.children[i];
        if (child.kind === 'element' && child.localName !== 'sndAc' && child.localName !== 'extLst') { result.push(child); }
    }
    return result;
}

function recognisedEffect(transition: OoxmlElement): { effect: TransitionEffect; option: TransitionEffectOption } | undefined {
    const children: OoxmlElement[] = effectChildren(transition);
    for (let i: number = 0; i < children.length; i++) {
        const family: TransitionFamily | undefined = familyOf(children[i], transition.namespaceUri);
        if (family === undefined) { continue; }
        const child: OoxmlElement = children[i];
        const found: { effect: TransitionEffect; option: TransitionEffectOption } | undefined =
            effectFromElement(family, child.localName, (name: string): string | undefined => attr(child, '', name));
        if (found !== undefined) { return found; }
    }
    return undefined;
}

/** Finds `p:transition`, or the one wrapped in `mc:AlternateContent`. */
function locate(root: OoxmlElement): Located | undefined {
    const ns: string = pmlNs(root);
    for (let i: number = 0; i < root.children.length; i++) {
        const child: Child = root.children[i];
        if (isElement(child, 'transition', ns)) {
            return { index: i, primary: child, fallback: undefined, wrapped: false };
        }
        if (isElement(child, 'AlternateContent', MC_NS)) {
            const choice: OoxmlElement | undefined = wrappedTransition(child, 'Choice', ns);
            const fallback: OoxmlElement | undefined = wrappedTransition(child, 'Fallback', ns);
            if (choice !== undefined) {
                return { index: i, primary: choice, fallback, wrapped: true };
            }
            if (fallback !== undefined) {
                return { index: i, primary: fallback, fallback: undefined, wrapped: false };
            }
        }
    }
    return undefined;
}

function wrappedTransition(alternate: OoxmlElement, branch: string, ns: string): OoxmlElement | undefined {
    for (let i: number = 0; i < alternate.children.length; i++) {
        const child: Child = alternate.children[i];
        if (isElement(child, branch, MC_NS)) {
            const found: OoxmlElement | undefined = findChild(child, ns, 'transition');
            if (found !== undefined) { return found; }
        }
    }
    return undefined;
}

function setAttribute(el: OoxmlElement, namespaceUri: string, prefix: string, name: string, value: string | undefined): void {
    const attrs: OoxmlAttribute[] = asMutable(el).attributes as OoxmlAttribute[];
    for (let i: number = 0; i < attrs.length; i++) {
        if (attrs[i].localName === name && attrs[i].namespaceUri === namespaceUri) {
            if (value === undefined) { attrs.splice(i, 1); }
            else { attrs[i] = { namespaceUri, localName: name, value, prefix: attrs[i].prefix }; }
            return;
        }
    }
    if (value !== undefined) { attrs.push(namespaceUri === '' ? { namespaceUri, localName: name, value } : { namespaceUri, localName: name, value, prefix }); }
}

function writeManaged(el: OoxmlElement, state: TransitionState, withDuration: boolean): void {
    setAttribute(el, '', '', 'spd', speedToToken(state.speed));
    setAttribute(el, '', '', 'advClick', state.click ? undefined : '0');
    setAttribute(el, '', '', 'advTm', state.advanceMs === undefined ? undefined : String(state.advanceMs));
    setAttribute(el, P14_TRANSITION_NS, 'p14', 'dur', withDuration && state.durationMs !== undefined ? String(state.durationMs) : undefined);
}

/** Edits the managed attributes of the existing transition(s) and leaves the effect markup alone. */
function updateInPlace(located: Located, state: TransitionState): void {
    writeManaged(located.primary, state, true);
    if (located.fallback !== undefined) { writeManaged(located.fallback, state, false); }
}

function cloneNode(node: OoxmlElement): OoxmlElement {
    const children: Child[] = node.children.map((child: Child): Child => child.kind === 'element' ? cloneNode(child) : child);
    const copy: OoxmlElement = { kind: 'element', namespaceUri: node.namespaceUri, localName: node.localName, prefixHint: node.prefixHint,
        attributes: node.attributes.slice(), children };
    if (node.namespaceDeclarations !== undefined) { asMutable(copy).namespaceDeclarations = node.namespaceDeclarations.slice(); }
    return copy;
}

function newElement(namespaceUri: string, localName: string, prefix: string, attributes: TransitionAttributes,
                    children: Child[], declarations?: OoxmlNamespaceDeclaration[]): OoxmlElement {
    const list: OoxmlAttribute[] = [];
    const names: string[] = Object.keys(attributes);
    for (let i: number = 0; i < names.length; i++) { list.push({ namespaceUri: '', localName: names[i], value: attributes[names[i]] }); }
    const created: OoxmlElement = { kind: 'element', namespaceUri, localName, prefixHint: prefix, attributes: list, children };
    if (declarations !== undefined) { asMutable(created).namespaceDeclarations = declarations; }
    return created;
}

function newEffect(root: OoxmlElement, source: TransitionRule, option: TransitionEffectOption): OoxmlElement {
    const info: { uri: string; prefix: string } = familyInfo(source.family);
    return newElement(source.family === 'p' ? pmlNs(root) : info.uri, source.element, info.prefix,
        attributesFor(source, option), []);
}

/**
 * Replaces the transition (or creates it), keeping `sndAc`, `extLst`, unknown attributes and, when the effect is
 * unchanged, the existing effect markup.
 */
function rebuild(root: OoxmlElement, located: Located, state: TransitionState, effectChanged: boolean): void {
    const old: OoxmlElement = located.primary;
    const tail: OoxmlElement[] = [];
    for (let i: number = 0; i < old.children.length; i++) {
        const child: Child = old.children[i];
        if (child.kind === 'element' && (child.localName === 'sndAc' || child.localName === 'extLst')) { tail.push(child); }
    }
    const kept: OoxmlElement[] = effectChanged ? [] : effectChildren(old);
    insertContainer(root, located, state, effectChanged ? undefined : kept, tail);
}

/**
 * Builds the transition from `state` and puts it on the slide, replacing `located` when present.
 *
 * @param {OoxmlElement} root - Slide root.
 * @param {Located | undefined} located - Existing transition to replace.
 * @param {TransitionState} state - Values to write.
 * @param {OoxmlElement[] | undefined} keptEffects - Existing effect markup to keep; `undefined` writes the effect from `state`.
 * @param {OoxmlElement[]} tail - `sndAc` / `extLst` children to keep.
 */
function insertContainer(root: OoxmlElement, located: Located | undefined, state: TransitionState,
                         keptEffects: OoxmlElement[] | undefined, tail: OoxmlElement[]): void {
    const ns: string = pmlNs(root);
    const rule: TransitionRule | undefined = ruleForOption(state.effect, state.option);
    const effects: OoxmlElement[] = keptEffects !== undefined ? keptEffects
        : (rule === undefined || state.effect === TransitionEffect.None ? [] : [newEffect(root, rule, state.option)]);
    const extension: boolean = keptEffects === undefined ? effects.length > 0 && rule !== undefined && rule.family !== 'p'
        : effects.some((el: OoxmlElement): boolean => el.namespaceUri !== ns && el.namespaceUri !== PML_NS);
    const primary: OoxmlElement = newElement(ns, 'transition', 'p', {}, (effects as Child[]).concat(tail));
    if (located !== undefined) {
        const carried: OoxmlAttribute[] = located.primary.attributes.filter((a: OoxmlAttribute): boolean => !isManaged(a));
        asMutable(primary).attributes = carried.concat(primary.attributes);
        if (carried.length === 0 && effects.length === 0 && tail.length === 0 && isDefault(state)) {
            asMutable(root).children.splice(located.index, 1);
            return;
        }
    }
    writeManaged(primary, state, true);
    let replacement: OoxmlElement = primary;
    if (extension || state.durationMs !== undefined) {
        const families: TransitionFamily[] = [];
        if (state.durationMs !== undefined) { families.push('p14'); }
        for (let i: number = 0; i < effects.length; i++) {
            const family: TransitionFamily | undefined = familyOf(effects[i], ns);
            if (family !== undefined && family !== 'p' && families.indexOf(family) < 0) { families.push(family); }
        }
        replacement = wrap(ns, primary, effects, tail, families);
    }
    const children: Child[] = asMutable(root).children;
    if (located !== undefined) {
        children.splice(located.index, 1, replacement);
        return;
    }
    children.splice(insertionIndex(root, ns), 0, replacement);
}

function isManaged(a: OoxmlAttribute): boolean {
    return (a.namespaceUri === '' && (a.localName === 'spd' || a.localName === 'advClick' || a.localName === 'advTm')) ||
        (a.namespaceUri === P14_TRANSITION_NS && a.localName === 'dur');
}

/** `mc:AlternateContent` with the full transition as `mc:Choice` and a `p:fade` (or the standard effect) as `mc:Fallback`. */
function wrap(ns: string, primary: OoxmlElement, effects: OoxmlElement[], tail: OoxmlElement[],
              families: TransitionFamily[]): OoxmlElement {
    const standard: OoxmlElement[] = effects.filter((el: OoxmlElement): boolean => el.namespaceUri === ns || el.namespaceUri === PML_NS);
    const fallbackEffects: OoxmlElement[] = standard.length > 0
        ? standard.map(cloneNode) : (effects.length > 0 ? [newElement(ns, 'fade', 'p', {}, [])] : []);
    const fallbackTail: Child[] = tail.filter((c: OoxmlElement): boolean => c.localName === 'sndAc').map(cloneNode);
    const fallbackTransition: OoxmlElement = newElement(ns, 'transition', 'p', {}, (fallbackEffects as Child[]).concat(fallbackTail));
    asMutable(fallbackTransition).attributes = primary.attributes.filter((a: OoxmlAttribute): boolean =>
        !(a.namespaceUri === P14_TRANSITION_NS && a.localName === 'dur'));
    const declarations: OoxmlNamespaceDeclaration[] = families.map((family: TransitionFamily): OoxmlNamespaceDeclaration =>
        ({ prefix: familyInfo(family).prefix, uri: familyInfo(family).uri }));
    const choice: OoxmlElement = newElement(MC_NS, 'Choice', 'mc', { Requires: declarations.map((d: OoxmlNamespaceDeclaration): string => d.prefix).join(' ') },
        [primary], declarations);
    const fallback: OoxmlElement = newElement(MC_NS, 'Fallback', 'mc', {}, [fallbackTransition]);
    return newElement(MC_NS, 'AlternateContent', 'mc', {}, [choice, fallback], [{ prefix: 'mc', uri: MC_NS }]);
}

/** `CT_Slide` order: `cSld`, `clrMapOvr`, `transition`, `timing`, `extLst`. */
function insertionIndex(root: OoxmlElement, ns: string): number {
    for (let i: number = 0; i < root.children.length; i++) {
        const child: Child = root.children[i];
        if (child.kind === 'element' && child.namespaceUri === ns && (child.localName === 'timing' || child.localName === 'extLst')) {
            return i;
        }
    }
    return root.children.length;
}
