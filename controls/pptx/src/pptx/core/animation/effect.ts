/**
 * One animation effect.
 *
 * @packageDocumentation
 */
import { OoxmlElement, OoxmlText } from '../xml/index';
import { asMutable } from '../shapes/dom-utils';
import { BuildType, EffectPresetClassType, EffectSubtype, EffectTriggerType, EffectType } from './animation-enums';
import {
    acceptsSubtype, classFromToken, describeSubtypes, EffectParts, effectParts, EffectPreset, presetForId, presetForType, subtypeForValue
} from './animation-mapping';
import { Behaviors } from './behaviors';
import { Sequence } from './sequence';
import { Timing } from './timing';
import { assignIds, attr, badEffectType, buildOf, findTiming, fragment, invalid, kid, setAttr, targetOf, TimelineHost } from './timeline-xml';

type Child = OoxmlElement | OoxmlText;

/**
 * An animation effect of a shape: a live view over the effect's `p:cTn`.
 *
 * @remarks
 * `type`, `subtype` and `presetClassType` come from one mapping table. A preset that is not in the table reads as
 * `EffectType.Custom` and `EffectSubtype.NotDefined`, and its markup is kept. Citation: `pml.xsd` `CT_TLCommonTimeNodeData`.
 */
export class Effect {
    private readonly host: TimelineHost;
    private readonly cTn: OoxmlElement;
    private owner: Sequence;
    private readonly behaviorList: Behaviors;
    private readonly timingView: Timing;

    /**
     * @internal
     * @param {TimelineHost} host - Timeline host.
     * @param {Sequence} owner - Owning sequence.
     * @param {OoxmlElement} cTn - Effect `p:cTn`.
     */
    constructor(host: TimelineHost, owner: Sequence, cTn: OoxmlElement) {
        this.host = host;
        this.owner = owner;
        this.cTn = cTn;
        this.behaviorList = new Behaviors(host, (): OoxmlElement => this.cTn);
        this.timingView = new Timing(host, (): OoxmlElement => this.cTn, {
            get: (): EffectTriggerType => this.triggerType(),
            set: (value: EffectTriggerType): void => {
                setAttr(this.cTn, 'nodeType', value === EffectTriggerType.OnClick ? 'clickEffect' : (value === EffectTriggerType.WithPrevious ? 'withEffect' : 'afterEffect'));
                this.owner.reflow();
            }
        });
    }

    /**
     * The `p:cTn` of the effect.
     *
     * @internal
     * @returns {OoxmlElement} Node.
     */
    getNode(): OoxmlElement {
        return this.cTn;
    }

    /**
     * Moves the effect to another sequence object.
     *
     * @internal
     * @param {Sequence} owner - New owner.
     */
    setOwner(owner: Sequence): void {
        this.owner = owner;
    }

    /**
     * Sequence the effect belongs to.
     *
     * @returns {Sequence} Owning sequence.
     */
    get sequence(): Sequence {
        return this.owner;
    }

    /**
     * How the paragraphs of the shape are built, from `p:bldLst` (`AsOneObject` when none is authored).
     *
     * @returns {BuildType} Build type.
     */
    get buildType(): BuildType {
        const target: { spid: string; paragraph?: number } | undefined = targetOf(this.cTn);
        const bld: OoxmlElement | undefined = target === undefined ? undefined : buildOf(this.host.root(), target.spid);
        const build: string | undefined = bld === undefined ? undefined : attr(bld, 'build');
        if (build === 'allAtOnce') { return BuildType.AllParagraphsAtOnce; }
        if (build === 'p') {
            const level: number = Number(attr(bld as OoxmlElement, 'bldLvl') || 1);
            return level >= 1 && level <= 5 ? BuildType.ByLevelParagraphs1 + level - 1 : BuildType.AsOneObject;
        }
        return BuildType.AsOneObject;
    }

    /**
     * Behaviors of the effect.
     *
     * @returns {Behaviors} Collection.
     */
    get behaviors(): Behaviors {
        return this.behaviorList;
    }

    /**
     * Class of the effect (`presetClass`).
     *
     * @returns {EffectPresetClassType} Class.
     */
    get presetClassType(): EffectPresetClassType {
        return classFromToken(attr(this.cTn, 'presetClass'));
    }
    set presetClassType(value: EffectPresetClassType) {
        const preset: EffectPreset | undefined = this.preset();
        if (preset === undefined) { throw invalid('The effect is not in the mapping table; its class cannot be changed.'); }
        if (value !== preset.cls && !(value === EffectPresetClassType.Exit && preset.exitable)) {
            throw invalid('presetClassType is not supported by this effect.');
        }
        this.apply(preset, this.subtype, value);
    }

    /**
     * Direction or variant (`presetSubtype`). `None` for an effect without selectable subtypes, `NotDefined` for a preset that
     * is not in the mapping table.
     *
     * @returns {EffectSubtype} Subtype.
     */
    get subtype(): EffectSubtype {
        const preset: EffectPreset | undefined = this.preset();
        return preset === undefined ? EffectSubtype.NotDefined : subtypeForValue(preset, Number(attr(this.cTn, 'presetSubtype') || 0));
    }
    set subtype(value: EffectSubtype) {
        const preset: EffectPreset | undefined = this.preset();
        if (preset === undefined) { throw invalid('The effect is not in the mapping table; its subtype cannot be changed.'); }
        if (!acceptsSubtype(preset, value)) { throw invalid(`subtype is not supported by ${EffectType[preset.type]}; use one of: ${describeSubtypes(preset)}.`); }
        this.apply(preset, value, this.presetClassType);
    }

    /**
     * Timing of the effect.
     *
     * @returns {Timing} Live timing.
     */
    get timing(): Timing {
        return this.timingView;
    }

    /**
     * Kind of effect (`presetID`), `Custom` when it is not in the mapping table.
     *
     * @returns {EffectType} Type.
     */
    get type(): EffectType {
        const preset: EffectPreset | undefined = this.preset();
        return preset === undefined ? EffectType.Custom : preset.type;
    }
    set type(value: EffectType) {
        const preset: EffectPreset | undefined = presetForType(value);
        if (preset === undefined) { throw badEffectType(value); }
        const current: EffectSubtype = this.subtype;
        const subtype: EffectSubtype = current in preset.subtypes ? current : EffectSubtype.None;
        const cls: EffectPresetClassType = this.presetClassType === EffectPresetClassType.Exit && preset.exitable ? EffectPresetClassType.Exit : preset.cls;
        this.apply(preset, subtype, cls);
    }

    private preset(): EffectPreset | undefined {
        const raw: string | undefined = attr(this.cTn, 'presetID');
        return raw === undefined ? undefined : presetForId(Number(raw), attr(this.cTn, 'presetClass'));
    }

    private triggerType(): EffectTriggerType {
        const type: string | undefined = attr(this.cTn, 'nodeType');
        return type === 'clickEffect' ? EffectTriggerType.OnClick : (type === 'afterEffect' ? EffectTriggerType.AfterPrevious : EffectTriggerType.WithPrevious);
    }

    private apply(preset: EffectPreset, subtype: EffectSubtype, cls: EffectPresetClassType): void {
        const target: { spid: string; paragraph?: number } | undefined = targetOf(this.cTn);
        if (target === undefined) { throw invalid('The effect has no target.'); }
        const parts: EffectParts = effectParts(preset, subtype, cls, target);
        const root: OoxmlElement = this.host.root();
        const list: OoxmlElement = kid(this.cTn, 'childTnLst') as OoxmlElement;
        const xml: OoxmlElement = fragment(root, `<p:childTnLst>${parts.children}</p:childTnLst>`);
        const children: Child[] = asMutable(this.cTn).children as Child[];
        const old: OoxmlElement | undefined = kid(this.cTn, 'iterate');
        if (old !== undefined) { children.splice(children.indexOf(old), 1); }
        if (parts.iterate !== '') { children.splice(children.indexOf(list), 0, fragment(root, parts.iterate)); }
        setAttr(this.cTn, 'presetID', String(parts.presetId));
        setAttr(this.cTn, 'presetClass', parts.presetClass);
        setAttr(this.cTn, 'presetSubtype', String(parts.presetSubtype));
        (asMutable(list).children as Child[]).splice(0, list.children.length, ...xml.children);
        const timing: OoxmlElement | undefined = findTiming(root);
        if (timing !== undefined) { assignIds(timing, this.cTn); }
        this.owner.reflow();
    }
}
