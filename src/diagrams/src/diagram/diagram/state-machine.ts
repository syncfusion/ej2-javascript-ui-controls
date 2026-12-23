import { UmlStateMachineDiagramModel, UmlStateModel, UmlStateRegionModel, UmlStatePseudostateModel, UmlStateMachineLayoutModel,
    UmlStateInternalTransitionModel, UmlStateBehaviorModel,
    UmlStateTransitionModel } from './state-machine-elements-model';
import { UmlStateMachineElementType, UmlStateMachineOwner, UmlStateMachineRule, UmlStateType,
    UmlStatePseudostateType, UmlStateValidationMode, UmlStateMachineValidationResult,
    IUmlStateMachineValidationEventArgs, IUmlStateMachineElementChangeEventArgs, UmlStateTransitionKind, UmlStateEventType,
    UmlStateBehaviorType, UmlStateLabelDisplay, umlStateMachineMessages, UmlStateMachineElement, UmlStateMachineElementInfo,
    isEmptyUmlStateMachineModel } from './state-machine-elements';
import { createOwner, deriveStateType, getVertexDescription, umlStateMachineIds, computeSlots, UmlStateSlotItem,
    parseTransitionLabel, UmlStateLabelParseResult, formatTransition } from '../utility/state-machine-util';
import { createPseudostateNode, createTransitionConnector, buildStateNode, UmlStateBuild, connectionPointPortId,
    createNoteNode, createNoteAnchor, umlStateMachineSizes, getBarResizeConstraints } from './state-machine-renderer';
import { umlStateMachineSymbolKey } from './state-machine-palette';
import { NodeModel } from '../objects/node-model';
import { PointModel } from '../primitives/point-model';
import { ConnectorModel } from '../objects/connector-model';
import { Node } from '../objects/node';
import { Connector } from '../objects/connector';
import { getObjectType } from '../utility/diagram-util';
import { ICollectionChangeEventArgs, IConnectionChangeEventArgs } from '../objects/interface/IElement';
import { getPseudostateRules, getRegionRules, isNestedIn, commonOwner } from './state-machine-rules';
import { Diagram } from '../diagram';
import { HistoryEntry } from './history';
import { DiagramAction, NodeConstraints, ConnectorConstraints, LayoutType, DiagramTools } from '../enum/enum';
import { DiagramEvent } from '../enum/enum';

/**
 * One element of the model store with its type and owner.
 *
 * @private
 */
export interface UmlStateMachineStoreEntry {
    type: UmlStateMachineElementType;
    element: UmlStoredElement;
    owner: UmlStateMachineOwner;
}

/**
 * The properties that the elements of the different kinds have, optional on every kind: the store reads them by the type of the
 * entry, so one stored element is a `UmlStateMachineElement` with these properties readable.
 *
 * @private
 */
export interface UmlStoredElementFields {
    id?: string;
    name?: string;
    type?: string;
    text?: string;
    kind?: UmlStateTransitionModel['kind'];
    sourceId?: string;
    targetId?: string;
    eventType?: UmlStateInternalTransitionModel['eventType'];
    regions?: UmlStateModel['regions'];
    behaviors?: UmlStateModel['behaviors'];
    internalTransitions?: UmlStateModel['internalTransitions'];
    connectionPoints?: UmlStateModel['connectionPoints'];
    isExpanded?: boolean;
    submachineId?: string;
    offsetX?: number;
    offsetY?: number;
    annotatedElementIds?: string[];
}

/**
 * An element of the model as the store keeps it.
 *
 * @private
 */
export type UmlStoredElement = UmlStateMachineElement & UmlStoredElementFields;

/**
 * A copy of a stored element with a copy of its owner.
 *
 * @private
 */
export interface UmlStoredElementInfo {
    element: UmlStoredElement;
    owner: UmlStateMachineOwner;
}

const reservedKeys: string[] = ['__proto__', 'constructor', 'prototype'];

/**
 * Fills the placeholders of a message template.
 *
 * @param {string} template - The template with {0}, {1} placeholders.
 * @param {object} v - The violation.
 * @param {string} v.elementId - The element ID.
 * @param {string[]} v.relatedElementIds - The related element IDs.
 * @param {string[]} v.args - The explicit arguments.
 * @returns {string} The message.
 */
function formatMessage(template: string, v: { elementId: string; relatedElementIds?: string[]; args?: string[] }): string {
    const values: string[] = v.args || [v.elementId].concat(v.relatedElementIds || []);
    return (template || '').replace(/\{(\d+)\}/g, (_m: string, i: string): string => values[parseInt(i, 10)] || '');
}

/**
 * Indexes the elements of a state machine model by ID, with the owner of each.
 *
 * @private
 */
export class UmlStateMachineStore {
    /** The model the store was built from. */
    public model: UmlStateMachineDiagramModel;
    private entries: { [key: string]: UmlStateMachineStoreEntry } = {};
    private order: string[] = [];
    /** IDs that were used more than once. The first element keeps the ID in the index. */
    public duplicates: { id: string; type: UmlStateMachineElementType }[] = [];
    /** IDs of the `submachines` entries. */
    public submachineIds: string[] = [];
    /** The connection points generated for Submachine states, by state ID. */
    public generatedPoints: { [key: string]: UmlStatePseudostateModel[] } = {};
    private pendingPoints: { state: UmlStateModel; owner: UmlStateMachineOwner }[] = [];

    public constructor(model: UmlStateMachineDiagramModel) {
        this.build(model);
    }

    /**
     * Rebuilds the index from the model tree.
     *
     * @param {UmlStateMachineDiagramModel} model - The model; the current one when omitted.
     * @returns {void}
     */
    public build(model?: UmlStateMachineDiagramModel): void {
        this.model = model || this.model;
        this.entries = {};
        this.order = [];
        this.duplicates = [];
        this.submachineIds = [];
        this.generatedPoints = {};
        const m: UmlStateMachineDiagramModel = this.model;
        if (!m) {
            return;
        }
        this.addContainer(m.states, m.pseudostates, m.transitions, createOwner());
        (m.notes || []).forEach((note: { id: string }) => this.register(UmlStateMachineElementType.Note, note, createOwner()));
        (m.submachines || []).forEach((sub: UmlStateMachineDiagramModel) => {
            if (sub && sub.id && reservedKeys.indexOf(sub.id) === -1) {
                if (this.entries[sub.id as string]) {
                    this.duplicates.push({ id: sub.id, type: this.entries[sub.id as string].type });
                } else if (this.submachineIds.indexOf(sub.id) !== -1) {
                    this.duplicates.push({ id: sub.id, type: UmlStateMachineElementType.State });
                }
                this.submachineIds.push(sub.id);
            }
        });
        // The points of Submachine states are generated last so that an ID already in use is never taken.
        this.pendingPoints.forEach((p: { state: UmlStateModel; owner: UmlStateMachineOwner }) =>
            this.addGeneratedPoints(p.state, p.owner));
        this.pendingPoints = [];
    }

    private addContainer(states: UmlStateModel[], pseudostates: UmlStatePseudostateModel[],
                         transitions: UmlStateTransitionModel[], owner: UmlStateMachineOwner): void {
        (states || []).forEach((state: UmlStateModel) => this.addState(state, owner));
        (pseudostates || []).forEach((p: UmlStatePseudostateModel) => this.register(UmlStateMachineElementType.Pseudostate, p, owner));
        (transitions || []).forEach((t: UmlStateTransitionModel) => this.register(UmlStateMachineElementType.Transition, t, owner));
    }

    private addState(state: UmlStateModel, owner: UmlStateMachineOwner): void {
        if (!state || !this.register(UmlStateMachineElementType.State, state, owner)) {
            return;
        }
        const stateOwner: UmlStateMachineOwner = createOwner(state.id);
        (state.connectionPoints || []).forEach((p: UmlStatePseudostateModel) =>
            this.register(UmlStateMachineElementType.Pseudostate, p, stateOwner));
        this.pendingPoints.push({ state: state, owner: stateOwner });
        (state.internalTransitions || []).forEach((it: { id: string }) =>
            this.register(UmlStateMachineElementType.InternalTransition, it, stateOwner));
        (state.regions || []).forEach((region: UmlStateRegionModel) => {
            if (this.register(UmlStateMachineElementType.Region, region, stateOwner)) {
                this.addContainer(region.states, region.pseudostates, region.transitions, createOwner(state.id, region.id));
            }
        });
    }

    // A Submachine state gets the entry and exit points of the machine it refers to, with the IDs `<stateId>_<pointId>` and a
    // `_<n>` suffix when that ID is taken. A point of the state that has the same ID or name takes precedence (D9). The generated
    // points are only in the index, never in the model.
    private addGeneratedPoints(state: UmlStateModel, owner: UmlStateMachineOwner): void {
        const sub: UmlStateMachineDiagramModel = state.type === UmlStateType.Submachine && state.submachineId ?
            (this.model.submachines || []).filter((s: UmlStateMachineDiagramModel) => s.id === state.submachineId)[0] : undefined;
        if (!sub) {
            return;
        }
        ((sub.pseudostates || []) as UmlStatePseudostateModel[]).filter((p: UmlStatePseudostateModel) =>
            p.type === UmlStatePseudostateType.EntryPoint || p.type === UmlStatePseudostateType.ExitPoint).forEach(
            (p: UmlStatePseudostateModel) => {
                const explicit: boolean = ((state.connectionPoints || []) as UmlStatePseudostateModel[]).some(
                    (c: UmlStatePseudostateModel) => c.type === p.type && (c.id === p.id || c.id === state.id + '_' + p.id ||
                        (!!c.name && c.name === p.name)));
                if (explicit) {
                    return;
                }
                let id: string = state.id + '_' + p.id;
                let n: number = 0;
                while (this.entries[id as string]) {
                    id = state.id + '_' + p.id + '_' + (++n);
                }
                const generated: UmlStatePseudostateModel = { id: id, type: p.type, name: p.name, generated: true } as
                    UmlStatePseudostateModel;
                this.generatedPoints[state.id] = (this.generatedPoints[state.id] || []).concat([generated]);
                this.register(UmlStateMachineElementType.Pseudostate, generated, owner);
            });
    }

    private register(type: UmlStateMachineElementType, element: UmlStoredElement, owner: UmlStateMachineOwner): boolean {
        const id: string = element && element.id;
        if (!id || reservedKeys.indexOf(id) > -1) {
            return false;
        }
        if (this.entries[id as string]) {
            this.duplicates.push({ id: id, type: type });
            return false;
        }
        this.entries[id as string] = { type: type, element: element, owner: owner };
        this.order.push(id);
        return true;
    }

    /**
     * Returns the stored entry of an ID, or undefined.
     *
     * @param {string} id - The element ID.
     * @returns {UmlStateMachineStoreEntry} The live entry. Do not hand it out; use `get`.
     */
    public find(id: string): UmlStateMachineStoreEntry {
        const known: boolean = reservedKeys.indexOf(id) === -1 && Object.prototype.hasOwnProperty.call(this.entries, id);
        return known ? this.entries[id as string] : undefined;
    }

    /**
     * Returns a copy of an element with a copy of its owner.
     *
     * @param {UmlStateMachineElementType} type - The element type.
     * @param {string} id - The element ID.
     * @returns {object} The element and owner, or undefined when no element of that type has the ID.
     */
    public get(type: UmlStateMachineElementType, id: string): UmlStoredElementInfo {
        const entry: UmlStateMachineStoreEntry = this.find(id);
        if (!entry || entry.type !== type) {
            return undefined;
        }
        return { element: JSON.parse(JSON.stringify(entry.element)), owner: JSON.parse(JSON.stringify(entry.owner)) };
    }

    /**
     * Returns all entries in model order.
     *
     * @returns {UmlStateMachineStoreEntry[]} The entries.
     */
    public all(): (UmlStateMachineStoreEntry & { id: string })[] {
        return this.order.map((id: string) => {
            const e: UmlStateMachineStoreEntry = this.entries[id as string];
            return { id: id, type: e.type, element: e.element, owner: e.owner };
        });
    }

    /**
     * Returns the array of the model that holds elements of a type for an owner, or undefined when the owner cannot hold them.
     *
     * @param {UmlStateMachineElementType} type - The element type.
     * @param {UmlStateMachineOwner} owner - The owner.
     * @param {UmlStatePseudostateType} pseudostateType - The pseudostate type, to tell connection points from region pseudostates.
     * @returns {object[]} The array.
     */
    public getList(type: UmlStateMachineElementType, owner: UmlStateMachineOwner,
                   pseudostateType?: UmlStatePseudostateType): UmlStoredElement[] {
        const o: UmlStateMachineOwner = owner || {};
        const m: UmlStateMachineDiagramModel = this.model;
        const ensure: (host: object, key: string) => object[] = (host: object, key: string): object[] => {
            if (!host[key as string]) {
                host[key as string] = [];
            }
            return host[key as string];
        };
        const stateEntry: UmlStateMachineStoreEntry = o.stateId ? this.find(o.stateId) : undefined;
        if (o.stateId && (!stateEntry || stateEntry.type !== UmlStateMachineElementType.State)) {
            return undefined;
        }
        if (type === UmlStateMachineElementType.Region || type === UmlStateMachineElementType.InternalTransition) {
            const key: string = type === UmlStateMachineElementType.Region ? 'regions' : 'internalTransitions';
            return stateEntry && !o.regionId ? ensure(stateEntry.element, key) : undefined;
        }
        if (type === UmlStateMachineElementType.Note) {
            return !o.stateId && !o.regionId ? ensure(m, 'notes') : undefined;
        }
        const isPoint: boolean = type === UmlStateMachineElementType.Pseudostate &&
            (pseudostateType === UmlStatePseudostateType.EntryPoint || pseudostateType === UmlStatePseudostateType.ExitPoint);
        const key: string = type === UmlStateMachineElementType.State ? 'states' :
            type === UmlStateMachineElementType.Pseudostate ? 'pseudostates' : 'transitions';
        if (isPoint) {
            return stateEntry && !o.regionId ? ensure(stateEntry.element, 'connectionPoints') : undefined;
        }
        if (!o.stateId && !o.regionId) {
            return ensure(m, key);
        }
        const regionId: string = o.regionId;
        const region: UmlStateRegionModel = stateEntry && (stateEntry.element.regions || []).filter(
            (r: UmlStateRegionModel) => r.id === regionId)[0];
        return region ? ensure(region, key) : undefined;
    }

    /**
     * Adds an element to the model tree and rebuilds the index.
     *
     * @param {UmlStateMachineElementType} type - The element type.
     * @param {object} element - The element.
     * @param {UmlStateMachineOwner} owner - The owner; the root when omitted.
     * @returns {boolean} False when the owner cannot hold the element.
     */
    public add(type: UmlStateMachineElementType, element: UmlStoredElement, owner?: UmlStateMachineOwner): boolean {
        const list: UmlStoredElement[] = this.getList(type, owner, element && element.type as UmlStatePseudostateType);
        if (!list) {
            return false;
        }
        list.push(element);
        this.build();
        return true;
    }

    /**
     * Removes an element with its children from the model tree and rebuilds the index.
     *
     * @param {string} id - The element ID.
     * @returns {boolean} False when the element does not exist.
     */
    public remove(id: string): boolean {
        const entry: UmlStateMachineStoreEntry = this.find(id);
        if (!entry) {
            return false;
        }
        const list: object[] = this.getList(entry.type, entry.owner, entry.element.type as UmlStatePseudostateType);
        const index: number = list ? list.indexOf(entry.element) : -1;
        if (index === -1) {
            return false;
        }
        list.splice(index, 1);
        this.build();
        return true;
    }

    /**
     * Moves an element to another owner.
     *
     * @param {string} id - The element ID.
     * @param {UmlStateMachineOwner} owner - The new owner.
     * @returns {boolean} False when the element or the owner does not exist.
     */
    public move(id: string, owner: UmlStateMachineOwner): boolean {
        const entry: UmlStateMachineStoreEntry = this.find(id);
        if (!entry || !this.getList(entry.type, owner, entry.element.type as UmlStatePseudostateType)) {
            return false;
        }
        const element: object = entry.element;
        const type: UmlStateMachineElementType = entry.type;
        this.remove(id);
        return this.add(type, element, owner);
    }
}

/**
 * Describes one violation found by a rule.
 *
 * @private
 */
export interface UmlStateMachineViolation {
    rule: UmlStateMachineRule;
    elementType: UmlStateMachineElementType;
    elementId: string;
    relatedElementIds?: string[];
    /** Selects a message variant: the key is the rule name plus the variant. */
    variant?: string;
    /** Replaces the element IDs as the values of `{0}` and `{1}` in the message. */
    args?: string[];
}

/**
 * A validation rule with its severity and class (EB12).
 *
 * @private
 */
export interface UmlStateMachineRuleDefinition {
    rule: UmlStateMachineRule;
    /** The severity in Strict mode; Warn mode reports every violation as a Warning. */
    severity: 'Error' | 'Warning';
    /** Completeness rules run only on load and `validateStateMachine()`. */
    completeness?: boolean;
    /** True when a violation never blocks (warnings and the incomplete pseudostates of D19). */
    neverBlocks?: boolean;
    check: (store: UmlStateMachineStore) => UmlStateMachineViolation[];
}

/**
 * The outcome of a validation run.
 *
 * @private
 */
export interface UmlStateMachineValidationOutcome {
    results: UmlStateMachineValidationResult[];
    /** True when an Error with `cancel` true was found: the action must not be applied. */
    blocked: boolean;
    /** The IDs of the elements that have a blocking violation. */
    invalidIds: string[];
}

/**
 * Runs the rules against a model store in Strict, Warn or None mode.
 *
 * @private
 */
export class UmlStateMachineValidator {
    /** The current mode. A change applies from the next run. */
    public mode: UmlStateValidationMode = UmlStateValidationMode.Strict;
    /** The source reported by `report` when none is given. */
    public defaultSource: IUmlStateMachineValidationEventArgs['source'] = 'Api';
    private rules: UmlStateMachineRuleDefinition[] = [];
    /** Raises `stateMachineValidation`; the handler may change `cancel`. */
    public raise: (args: IUmlStateMachineValidationEventArgs) => void;
    /**
     * Builds the message of a violation.
     *
     * @param {UmlStateMachineViolation} v - The violation.
     * @returns {string} The message.
     */
    public message: (violation: UmlStateMachineViolation) => string = (v: UmlStateMachineViolation): string =>
        formatMessage(umlStateMachineMessages[v.rule + (v.variant || '')], v);

    /**
     * Sets the message source, for example the localization table of the Diagram.
     *
     * @param {Function} getTemplate - Returns the message template of a key (rule name plus variant).
     * @returns {void}
     */
    public setMessageSource(getTemplate: (key: string) => string): void {
        this.message = (v: UmlStateMachineViolation): string => formatMessage(getTemplate(v.rule + (v.variant || '')), v);
    }

    /**
     * Registers a rule.
     *
     * @param {UmlStateMachineRuleDefinition} definition - The rule.
     * @returns {void}
     */
    public register(definition: UmlStateMachineRuleDefinition): void {
        this.rules.push(definition);
    }

    /**
     * Reports one violation of an operation that cannot be done (an unknown ID, a wrong owner). The operation is always refused.
     *
     * @param {UmlStateMachineRule} rule - The violated rule.
     * @param {UmlStateMachineElementType} elementType - The element type.
     * @param {string} elementId - The element ID.
     * @param {string} attemptedAction - The action that was attempted.
     * @param {string} source - Where the violation was found; Api when omitted.
     * @param {string[]} related - The IDs of related elements.
     * @returns {void}
     */
    public report(rule: UmlStateMachineRule, elementType: UmlStateMachineElementType, elementId: string,
                  attemptedAction: IUmlStateMachineValidationEventArgs['attemptedAction'],
                  source?: IUmlStateMachineValidationEventArgs['source'], related?: string[]): void {
        if ((this.mode === UmlStateValidationMode.None && rule !== UmlStateMachineRule.LabelParse) || !this.raise) {
            return;
        }
        this.raise({
            rule: rule, severity: this.mode === UmlStateValidationMode.Warn ? 'Warning' : 'Error',
            message: this.message({ rule: rule, elementType: elementType, elementId: elementId, relatedElementIds: related,
                args: rule === UmlStateMachineRule.LabelParse ? related : undefined }),
            elementType: elementType, elementId: elementId, relatedElementIds: related || [], attemptedAction: attemptedAction,
            source: source || this.defaultSource, cancel: this.mode === UmlStateValidationMode.Strict
        });
    }

    /**
     * Evaluates the rules.
     *
     * @param {UmlStateMachineStore} store - The store to check.
     * @param {string} source - Api, Interaction, Load or Validate.
     * @param {string} attemptedAction - The action that is being checked.
     * @param {UmlStateMachineStore} before - The model before the change. A violation that it already has is not caused by the
     * change, so it is neither raised again nor allowed to block the change (EB2: the violations of one change).
     * @returns {UmlStateMachineValidationOutcome} The violations and whether the action must be blocked.
     */
    public evaluate(store: UmlStateMachineStore, source: IUmlStateMachineValidationEventArgs['source'],
                    attemptedAction?: IUmlStateMachineValidationEventArgs['attemptedAction'],
                    before?: UmlStateMachineStore): UmlStateMachineValidationOutcome {
        const outcome: UmlStateMachineValidationOutcome = { results: [], blocked: false, invalidIds: [] };
        if (this.mode === UmlStateValidationMode.None) {
            return outcome;
        }
        const full: boolean = source === 'Load' || source === 'Validate';
        const keyOf: (v: UmlStateMachineViolation) => string = (v: UmlStateMachineViolation): string =>
            [v.rule, v.variant || '', v.elementId, (v.relatedElementIds || []).slice().sort().join(',')].join('|');
        const existing: { [key: string]: boolean } = {};
        if (before && !full) {
            this.rules.filter((def: UmlStateMachineRuleDefinition) => !def.completeness).forEach((def: UmlStateMachineRuleDefinition) =>
                def.check(before).forEach((v: UmlStateMachineViolation) => {
                    existing[keyOf(v)] = true;
                }));
        }
        this.rules.forEach((def: UmlStateMachineRuleDefinition) => {
            if (def.completeness && !full) {
                return;
            }
            def.check(store).filter((v: UmlStateMachineViolation) => !existing[keyOf(v)]).forEach((v: UmlStateMachineViolation) => {
                const severity: 'Error' | 'Warning' = this.mode === UmlStateValidationMode.Warn ? 'Warning' : def.severity;
                const args: IUmlStateMachineValidationEventArgs = {
                    rule: v.rule, severity: severity, message: this.message(v), elementType: v.elementType,
                    elementId: v.elementId, relatedElementIds: v.relatedElementIds || [], attemptedAction: attemptedAction,
                    source: source, cancel: severity === 'Error' && !def.neverBlocks
                };
                if (this.raise) {
                    this.raise(args);
                }
                outcome.results.push({ rule: args.rule, severity: severity, message: args.message,
                    elementType: args.elementType, elementId: args.elementId, relatedElementIds: args.relatedElementIds });
                if (args.cancel && severity === 'Error' && source !== 'Validate') {
                    outcome.blocked = true;
                    outcome.invalidIds.push(args.elementId);
                }
            });
        });
        return outcome;
    }
}

const expectedRegions: { [key: string]: (count: number) => boolean } = {
    Simple: (n: number): boolean => n === 0,
    Composite: (n: number): boolean => n === 1,
    Orthogonal: (n: number): boolean => n >= 2,
    Submachine: (n: number): boolean => n === 0,
    Final: (n: number): boolean => n === 0
};

/**
 * Returns the structure rules of Phase 1 (step 9).
 *
 * @returns {UmlStateMachineRuleDefinition[]} The rules.
 * @private
 */
export function getStructureRules(): UmlStateMachineRuleDefinition[] {
    const ofType: (store: UmlStateMachineStore, type: UmlStateMachineElementType) => UmlStateMachineStoreEntry[] =
        (store: UmlStateMachineStore, type: UmlStateMachineElementType): (UmlStateMachineStoreEntry & { id: string })[] =>
            store.all().filter((e: UmlStateMachineStoreEntry) => e.type === type);
    return [
        {
            rule: UmlStateMachineRule.DuplicateId, severity: 'Error',
            check: (store: UmlStateMachineStore): UmlStateMachineViolation[] => {
                const found: UmlStateMachineViolation[] = store.duplicates.map((d: { id: string; type: UmlStateMachineElementType }) =>
                    ({ rule: UmlStateMachineRule.DuplicateId, elementType: d.type, elementId: d.id }));
                store.all().filter((e: { id: string }) => e.id.indexOf('sm_') === 0).forEach((e: { id: string; type: UmlStateMachineElementType }) =>
                    found.push({ rule: UmlStateMachineRule.DuplicateId, elementType: e.type, elementId: e.id }));
                return found;
            }
        },
        {
            rule: UmlStateMachineRule.UnresolvedEndpoint, severity: 'Error',
            check: (store: UmlStateMachineStore): UmlStateMachineViolation[] => {
                const found: UmlStateMachineViolation[] = [];
                const isVertex: (id: string) => boolean = (id: string): boolean => {
                    const e: UmlStateMachineStoreEntry = store.find(id);
                    return !!e && (e.type === UmlStateMachineElementType.State || e.type === UmlStateMachineElementType.Pseudostate);
                };
                ofType(store, UmlStateMachineElementType.Transition).forEach((e: UmlStateMachineStoreEntry) => {
                    const t: UmlStateTransitionModel = e.element;
                    [t.sourceId, t.targetId].forEach((end: string) => {
                        if (!isVertex(end)) {
                            found.push({ rule: UmlStateMachineRule.UnresolvedEndpoint, elementType: e.type, elementId: t.id,
                                relatedElementIds: [end] });
                        }
                    });
                    [t.sourcePortId, t.targetPortId].forEach((port: string) => {
                        if (port && !isVertex(port)) {
                            found.push({ rule: UmlStateMachineRule.UnresolvedEndpoint, elementType: e.type, elementId: t.id,
                                relatedElementIds: [port] });
                        }
                    });
                });
                ofType(store, UmlStateMachineElementType.Note).forEach((e: UmlStateMachineStoreEntry) => {
                    (e.element.annotatedElementIds || []).forEach((end: string) => {
                        if (!store.find(end)) {
                            found.push({ rule: UmlStateMachineRule.UnresolvedEndpoint, elementType: e.type, elementId: e.element.id,
                                relatedElementIds: [end] });
                        }
                    });
                });
                return found;
            }
        },
        {
            rule: UmlStateMachineRule.StateNameMissing, severity: 'Error',
            check: (store: UmlStateMachineStore): UmlStateMachineViolation[] =>
                ofType(store, UmlStateMachineElementType.State).filter((e: UmlStateMachineStoreEntry) => {
                    const s: UmlStateModel = e.element as UmlStateModel;
                    const type: UmlStateType = deriveStateType(s.type, (s.regions || []).length);
                    return type !== UmlStateType.Final && !(s.name || '').trim();
                }).map((e: UmlStateMachineStoreEntry): UmlStateMachineViolation =>
                    ({ rule: UmlStateMachineRule.StateNameMissing, elementType: e.type, elementId: e.element.id }))
        },
        {
            rule: UmlStateMachineRule.RegionCountMismatch, severity: 'Error',
            check: (store: UmlStateMachineStore): UmlStateMachineViolation[] =>
                ofType(store, UmlStateMachineElementType.State).filter((e: UmlStateMachineStoreEntry) => {
                    const s: UmlStateModel = e.element as UmlStateModel;
                    return !!s.type && !!expectedRegions[s.type as string] && !expectedRegions[s.type as string]((s.regions || []).length);
                }).map((e: UmlStateMachineStoreEntry): UmlStateMachineViolation =>
                    ({ rule: UmlStateMachineRule.RegionCountMismatch, elementType: e.type, elementId: e.element.id }))
        },
        {
            rule: UmlStateMachineRule.BehaviorDuplicate, severity: 'Error',
            check: (store: UmlStateMachineStore): UmlStateMachineViolation[] =>
                ofType(store, UmlStateMachineElementType.State).filter((e: UmlStateMachineStoreEntry) => {
                    const types: string[] = (e.element.behaviors || []).map((b: UmlStateBehaviorModel) => b.type);
                    return types.some((t: string, i: number) => types.indexOf(t) !== i);
                }).map((e: UmlStateMachineStoreEntry): UmlStateMachineViolation =>
                    ({ rule: UmlStateMachineRule.BehaviorDuplicate, elementType: e.type, elementId: e.element.id }))
        }
    ];
}

/**
 * Checks that an owner exists and can hold an element of the type (`InvalidOwner`).
 *
 * @param {UmlStateMachineStore} store - The store.
 * @param {UmlStateMachineElementType} type - The element type.
 * @param {UmlStateMachineOwner} owner - The owner.
 * @param {UmlStatePseudostateType} pseudostateType - The pseudostate type.
 * @returns {boolean} True when the owner is valid.
 * @private
 */
export function isValidOwner(store: UmlStateMachineStore, type: UmlStateMachineElementType, owner: UmlStateMachineOwner,
                             pseudostateType?: UmlStatePseudostateType): boolean {
    return !!store.getList(type, owner, pseudostateType);
}

interface UmlOperationContext {
    source: IUmlStateMachineElementChangeEventArgs['source'];
    cause: DiagramAction;
    interaction?: IUmlStateMachineElementChangeEventArgs['interaction'];
    textPart?: IUmlStateMachineElementChangeEventArgs['textPart'];
}

type UmlChangeArgs = Pick<IUmlStateMachineElementChangeEventArgs, 'elementType' | 'elementId' | 'action' | 'element' | 'owner'> &
Partial<Pick<IUmlStateMachineElementChangeEventArgs, 'oldValue' | 'newValue' | 'generatedIds' | 'oldOwner'>>;

/**
 * Copies a JSON value.
 *
 * @template T
 * @param {T} value - The value.
 * @returns {T} The copy.
 */
function copyValue<T>(value: T): T {
    return value === undefined ? undefined : JSON.parse(JSON.stringify(value));
}

/**
 * A live model object that is found by ID: the position and size are written by the layout and the resize.
 *
 * @private
 */
interface UmlLiveElement {
    id?: string;
    offsetX?: number;
    offsetY?: number;
    width?: number;
    height?: number;
    states?: UmlLiveElement[];
    pseudostates?: UmlLiveElement[];
    connectionPoints?: UmlLiveElement[];
    regions?: UmlLiveElement[];
    notes?: UmlLiveElement[];
}

/**
 * Tells whether the layout module of the type is injected into the Diagram (the hidden layout diagram needs it).
 *
 * @param {LayoutType} type - The layout type.
 * @returns {boolean} True when injected.
 */
function isLayoutInjected(type: LayoutType): boolean {
    const name: string = type === 'HierarchicalTree' ? 'OrganizationalChart' : 'ComplexHierarchicalTree';
    const injected: Function[] = (Diagram.prototype as unknown as { injectedModules?: Function[] }).injectedModules || [];
    return injected.some((m: Function) => !!m && !!m.prototype && typeof m.prototype.getModuleName === 'function' &&
        m.prototype.getModuleName() === name);
}

/**
 * Drops the IDs that no longer exist from the annotatedElementIds of every note.
 *
 * @param {UmlStateMachineStore} store - The store.
 * @returns {boolean} True when a note changed.
 */
function pruneNoteLinks(store: UmlStateMachineStore): boolean {
    let changed: boolean = false;
    store.all().filter((e: UmlStateMachineStoreEntry) => e.type === UmlStateMachineElementType.Note).forEach(
        (e: UmlStateMachineStoreEntry) => {
            const ids: string[] = e.element.annotatedElementIds || [];
            const kept: string[] = ids.filter((id: string) => !!store.find(id));
            if (kept.length !== ids.length) {
                e.element.annotatedElementIds = kept;
                changed = true;
            }
        });
    return changed;
}

/**
 * Copies an element as plain JSON and drops the keys that must never be read from a model.
 *
 * @param {object} element - The element.
 * @returns {object} The copy.
 */
function copyElement<T extends object>(element: T): T {
    return JSON.parse(JSON.stringify(element), (key: string, value: object): object =>
        reservedKeys.indexOf(key) > -1 ? undefined : value);
}

/** A model change that is undone and redone with one history entry. */
interface UmlStateMachineHistoryGroup {
    entry: HistoryEntry;
    before: UmlStateMachineDiagramModel;
    after: UmlStateMachineDiagramModel;
    applied: boolean;
}

/**
 * Converts any ChildProperty tree or plain value to plain JSON.
 *
 * @template T
 * @param {T} value - The value.
 * @returns {T} The plain copy.
 */
function toPlain<T>(value: T): T {
    const input: unknown = value;
    if (Array.isArray(input)) {
        return input.map(toPlain) as unknown as T;
    }
    if (input && typeof input === 'object') {
        // A ChildProperty keeps its values in `properties`; any other object is read as it is.
        const holder: { properties?: Record<string, unknown>; controlParent?: unknown } = input as
            { properties?: Record<string, unknown>; controlParent?: unknown };
        const source: Record<string, unknown> = holder.properties && holder.controlParent ? holder.properties :
            input as Record<string, unknown>;
        const result: Record<string, unknown> = {};
        Object.keys(source).forEach((key: string) => {
            if (typeof source[key as string] !== 'function' && source[key as string] !== undefined) {
                result[key as string] = toPlain(source[key as string]);
            }
        });
        return result as unknown as T;
    }
    return value;
}

/**
 * The state machine module of the Diagram. It is injected with `Diagram.Inject(UmlStateMachine)`.
 */
export class UmlStateMachine {
    private diagram: Diagram;
    private store: UmlStateMachineStore;
    private validator: UmlStateMachineValidator = new UmlStateMachineValidator();
    private signatures: { [key: string]: string } = {};
    private partIds: { [key: string]: string[] } = {};
    private adopting: boolean = false;
    private pasteCount: number = 0;
    private clipboard: { roots: { type: UmlStateMachineElementType; element: UmlStateMachineElement; owner: UmlStateMachineOwner }[];
        transitions: UmlStateTransitionModel[] };
    private groups: UmlStateMachineHistoryGroup[] = [];
    private dragOrigins: { [key: string]: { x: number; y: number; right: number; bottom: number } } = {};
    private generated: string[] = [];
    private skipped: string[] = [];
    private lastOk: boolean = false;
    private context: UmlOperationContext = { source: 'Api', cause: DiagramAction.PublicMethod };
    private busy: boolean = false;
    private layoutWarned: boolean = false;
    private drawRestore: { tool: DiagramTools; drawingObject: NodeModel | ConnectorModel };

    /**
     * Constructor for the state machine module.
     *
     * @param {Diagram} diagram - The Diagram that owns the module.
     * @private
     */
    public constructor(diagram: Diagram) {
        this.diagram = diagram;
        getStructureRules().concat(getPseudostateRules(), getRegionRules()).forEach((rule: UmlStateMachineRuleDefinition) =>
            this.validator.register(rule));
        this.validator.raise = (args: IUmlStateMachineValidationEventArgs): void => {
            this.diagram.triggerEvent(DiagramEvent.stateMachineValidation, args);
        };
        this.validator.setMessageSource((key: string): string => this.diagram.localeObj.getConstant(key));
    }

    /**
     * Rebuilds the store from the model property of the Diagram.
     *
     * @param {boolean} includeSkipped - True to keep the elements that the last load skipped.
     * @returns {UmlStateMachineStore} The store.
     * @private
     */
    public refresh(includeSkipped?: boolean): UmlStateMachineStore {
        const model: UmlStateMachineDiagramModel = toPlain(this.diagram.umlStateMachineDiagramModel);
        this.store = new UmlStateMachineStore(model);
        this.validator.mode = model.validationMode || UmlStateValidationMode.Strict;
        if (!includeSkipped) {
            this.skipped.forEach((id: string) => this.store.remove(id));
            this.removeDangling(this.store);
        }
        return this.store;
    }

    // The store of the model as it is now (without the elements the last load skipped), used as the baseline of a change.
    private baseline(): UmlStateMachineStore {
        const store: UmlStateMachineStore = new UmlStateMachineStore(toPlain(this.diagram.umlStateMachineDiagramModel));
        this.skipped.forEach((id: string) => store.remove(id));
        this.removeDangling(store);
        return store;
    }

    // Removes the transitions that have lost an end; returns their IDs.
    private removeDangling(store: UmlStateMachineStore): string[] {
        const removed: string[] = [];
        let found: boolean = true;
        while (found) {
            found = false;
            const dangling: UmlStateMachineStoreEntry & { id: string } = store.all().filter(
                (e: UmlStateMachineStoreEntry) => e.type === UmlStateMachineElementType.Transition &&
                    e.element.kind !== UmlStateTransitionKind.Internal &&
                    (!store.find(e.element.sourceId) || !store.find(e.element.targetId)))[0];
            if (dangling) {
                store.remove(dangling.id);
                removed.push(dangling.id);
                found = true;
            }
        }
        return removed;
    }

    /**
     * Forgets everything generated, for example before a diagram is cleared or loaded.
     *
     * @returns {void}
     * @private
     */
    public reset(): void {
        this.signatures = {};
        this.partIds = {};
        this.groups = [];
        this.skipped = [];
        this.store = undefined;
    }

    private within(context: UmlOperationContext, operation: () => void): boolean {
        const previous: UmlOperationContext = this.context;
        this.context = context;
        this.validator.defaultSource = context.source;
        this.lastOk = false;
        try {
            operation();
        } finally {
            this.context = previous;
            this.validator.defaultSource = previous.source;
        }
        return this.lastOk;
    }

    // Returns the model ID of a generated state or pseudostate node, or undefined for every other node.
    private vertexIdOf(nodeId: string): string {
        const node: Node = nodeId ? this.diagram.nameTable[nodeId as string] : undefined;
        const info: { umlStateMachine?: string; modelId?: string } = node && node.addInfo;
        return info && (info.umlStateMachine === 'State' || info.umlStateMachine === 'Pseudostate') ? info.modelId : undefined;
    }

    /**
     * Turns a connector that was drawn between generated states into a transition. The drawn connector is cancelled, so the
     * transition primitives come only from the model (R2.13, R2.25).
     *
     * @param {ICollectionChangeEventArgs} args - The Changing argument of `collectionChange`.
     * @returns {void}
     * @private
     */
    public onConnectorAdding(args: ICollectionChangeEventArgs): void {
        const element: ConnectorModel = args.element as ConnectorModel;
        const skip: number = DiagramAction.UndoRedo | DiagramAction.Clear;
        if (this.busy || args.cancel || (this.diagram.diagramActions & skip) || getObjectType(element) !== Connector ||
            (element.id || '').indexOf('sm_') === 0) {
            return;
        }
        const sourceId: string = this.vertexIdOf(element.sourceID);
        const targetId: string = this.vertexIdOf(element.targetID);
        const fromPalette: boolean = !!this.drawRestore;
        if (fromPalette) {
            this.endTransitionDrawing();
        }
        if (!sourceId && !targetId) {
            if (fromPalette) {
                // The transition symbol draws transitions only; a connector drawn between no vertices is not added.
                args.cancel = true;
            }
            return;
        }
        args.cancel = true;
        const context: UmlOperationContext = { source: 'Interaction', cause: DiagramAction.ToolAction, interaction: 'Draw' };
        // A drawing that starts on a state and ends inside the same state is a self-transition (R2.5): the drawing tool does not
        // connect the open end to the node it started from, so the end point decides.
        const loopId: string = this.selfLoopEnd(element, sourceId, targetId);
        if (loopId) {
            this.within(context, () => this.add(UmlStateMachineElementType.Transition, { sourceId: loopId, targetId: loopId } as
            UmlStateMachineElement));
            return;
        }
        if (!sourceId || !targetId) {
            this.refresh();
            this.within(context, () => this.validator.report(UmlStateMachineRule.UnresolvedEndpoint, UmlStateMachineElementType.Transition,
                                                             element.id, 'Add', undefined, [sourceId ? element.targetID : element.sourceID]));
            return;
        }
        this.within(context, () => this.add(UmlStateMachineElementType.Transition, { sourceId: sourceId, targetId: targetId } as
        UmlStateMachineElement));
    }

    // Returns the model ID of the state when one end of a drawn connector is on a state and the other end is open inside it.
    private selfLoopEnd(element: ConnectorModel, sourceId: string, targetId: string): string {
        if ((sourceId && targetId) || (!sourceId && !targetId)) {
            return undefined;
        }
        const nodeId: string = sourceId ? element.sourceID : element.targetID;
        const open: PointModel = sourceId ? element.targetPoint : element.sourcePoint;
        const node: Node = this.diagram.nameTable[nodeId as string];
        const info: { umlStateMachine?: string } = node && node.addInfo as { umlStateMachine?: string };
        if (!open || !node || !node.wrapper || !info || info.umlStateMachine !== 'State') {
            return undefined;
        }
        return node.wrapper.bounds.containsPoint(open) ? (sourceId || targetId) : undefined;
    }

    /**
     * Turns the removal of a generated primitive into the removal of its model element, with its children and the transitions
     * that lose an end (R2.19, R2.22). The primitive itself is not removed here; the model removes it.
     *
     * @param {ICollectionChangeEventArgs} args - The Changing argument of `collectionChange`.
     * @returns {void}
     * @private
     */
    public onElementRemoving(args: ICollectionChangeEventArgs): void {
        const element: NodeModel | ConnectorModel = args.element as NodeModel | ConnectorModel;
        const skip: number = DiagramAction.UndoRedo | DiagramAction.Clear;
        const info: { umlStateMachine?: string; modelId?: string } = element && element.addInfo;
        const generated: boolean = this.signatures[element.id as string] !== undefined || Object.keys(this.partIds).some(
            (unit: string) => this.partIds[unit as string].indexOf(element.id as string) > -1);
        if (this.busy || (this.diagram.diagramActions & skip) || !info || !info.modelId || !generated) {
            return;
        }
        const types: { [key: string]: UmlStateMachineElementType } = { State: UmlStateMachineElementType.State,
            Pseudostate: UmlStateMachineElementType.Pseudostate, Transition: UmlStateMachineElementType.Transition,
            Note: UmlStateMachineElementType.Note };
        const context: UmlOperationContext = { source: 'Interaction', cause: DiagramAction.ToolAction, interaction: 'Delete' };
        if (info.umlStateMachine === 'NoteAnchor') {
            // Deleting an anchor removes that one link from the note.
            args.cancel = true;
            const note: UmlStateMachineStoreEntry = this.refresh().find(info.modelId);
            const linked: string = (info as { annotatedId?: string }).annotatedId;
            if (note && note.type === UmlStateMachineElementType.Note) {
                const ids: string[] = (note.element.annotatedElementIds || []).filter((x: string) => x !== linked);
                this.within(context, () => this.update(UmlStateMachineElementType.Note, info.modelId,
                                                       { annotatedElementIds: ids } as Partial<UmlStateMachineElement>));
            }
            return;
        }
        if (!types[info.umlStateMachine]) {
            return;
        }
        args.cancel = true;
        this.within(context, () => this.remove(types[info.umlStateMachine], info.modelId));
    }

    /**
     * Maps the text that was typed into a generated annotation to a model update (R2.15, R2.16, EB16). Returns true when the
     * annotation belongs to the state machine; the Diagram must then not change the annotation itself, because the model draws it.
     *
     * @param {NodeModel | ConnectorModel} element - The node or connector that owns the annotation.
     * @param {string} annotationId - The ID of the edited annotation.
     * @param {string} text - The new text.
     * @returns {boolean} True when the edit was handled here.
     * @private
     */
    public onTextEdit(element: NodeModel | ConnectorModel, annotationId: string, text: string): boolean {
        const info: { umlStateMachine?: string; modelId?: string } = element && element.addInfo;
        if (!info || !info.umlStateMachine || !info.modelId || this.signatures[element.id as string] === undefined) {
            return false;
        }
        const id: string = info.modelId;
        const store: UmlStateMachineStore = this.refresh();
        const entry: UmlStateMachineStoreEntry = store.find(id);
        if (!entry) {
            return true;
        }
        const context: UmlOperationContext = { source: 'Interaction', cause: DiagramAction.TextEdit, interaction: 'TextEdit' };
        const reject: (type: UmlStateMachineElementType, elementId: string) => void =
            (type: UmlStateMachineElementType, elementId: string): void => {
                this.within(context, () => this.validator.report(UmlStateMachineRule.LabelParse, type, elementId, 'Update',
                                                                 'Interaction', [text]));
            };
        const run: (type: UmlStateMachineElementType, targetId: string, changes: Partial<UmlStateMachineElement>,
            part: UmlOperationContext['textPart']) => void = (type: UmlStateMachineElementType, targetId: string,
                                                              changes: Partial<UmlStateMachineElement>,
                                                              part: UmlOperationContext['textPart']): void => {
            this.within({ ...context, textPart: part }, () => this.update(type, targetId, changes));
        };
        const parsedChanges: (eventType: UmlStateEventType) => Partial<UmlStateMachineElement> =
            (eventType: UmlStateEventType): Partial<UmlStateMachineElement> => {
                const parsed: UmlStateLabelParseResult = parseTransitionLabel(text, eventType);
                return parsed.valid ? { trigger: parsed.trigger, triggers: parsed.triggers, guard: parsed.guard, effect: parsed.effect,
                    specification: parsed.specification } as Partial<UmlStateMachineElement> : undefined;
            };
        if (info.umlStateMachine === 'Transition') {
            const changes: Partial<UmlStateMachineElement> = parsedChanges(entry.element.eventType);
            if (changes) {
                run(UmlStateMachineElementType.Transition, id, changes, 'TransitionLabel');
            } else {
                reject(UmlStateMachineElementType.Transition, id);
            }
            return true;
        }
        if (annotationId === umlStateMachineIds.name(id)) {
            const isState: boolean = info.umlStateMachine === 'State';
            run(isState ? UmlStateMachineElementType.State : UmlStateMachineElementType.Pseudostate, id, { name: text } as
            Partial<UmlStateMachineElement>, isState ? 'StateName' : 'PseudostateName');
            return true;
        }
        const behavior: RegExpMatchArray = /^\s*(entry|do|exit)\s*\/\s?(.*)$/i.exec(text);
        const behaviorType: UmlStateBehaviorType = [UmlStateBehaviorType.Entry, UmlStateBehaviorType.Do, UmlStateBehaviorType.Exit].filter(
            (type: UmlStateBehaviorType) => annotationId === umlStateMachineIds.behavior(id, type))[0];
        if (behaviorType) {
            if (behavior && behavior[1].toLowerCase() === behaviorType.toLowerCase()) {
                const behaviors: UmlStateBehaviorModel[] = copyValue(entry.element.behaviors || []);
                const existing: UmlStateBehaviorModel = behaviors.filter(
                    (b: UmlStateBehaviorModel) => b.type === behaviorType)[0];
                if (existing) {
                    existing.behavior = behavior[2];
                } else {
                    behaviors.push({ type: behaviorType, behavior: behavior[2] });
                }
                run(UmlStateMachineElementType.State, id, { behaviors: behaviors } as Partial<UmlStateMachineElement>, 'Behavior');
            } else {
                reject(UmlStateMachineElementType.State, id);
            }
            return true;
        }
        const internal: UmlStateInternalTransitionModel = (entry.element.internalTransitions || []).filter(
            (it: UmlStateInternalTransitionModel) => annotationId === umlStateMachineIds.internalTransition(id, it.id))[0];
        if (internal) {
            const changes: Partial<UmlStateMachineElement> = parsedChanges(internal.eventType);
            if (changes) {
                run(UmlStateMachineElementType.InternalTransition, internal.id, changes, 'InternalTransition');
            } else {
                reject(UmlStateMachineElementType.InternalTransition, internal.id);
            }
            return true;
        }
        const region: UmlStateRegionModel = (entry.element.regions || []).filter(
            (r: UmlStateRegionModel) => annotationId === umlStateMachineIds.regionName(id, r.id))[0];
        if (region) {
            run(UmlStateMachineElementType.Region, region.id, { name: text } as Partial<UmlStateMachineElement>, 'RegionName');
        }
        return true;
    }

    /**
     * Applies the reconnection of a generated transition to the model, or puts the connector back (R2.14).
     *
     * @param {IConnectionChangeEventArgs} args - The argument of `connectionChange`.
     * @returns {void}
     * @private
     */
    public onConnectionChanged(args: IConnectionChangeEventArgs): void {
        const connector: ConnectorModel = args.connector;
        const live: Connector = connector && this.diagram.nameTable[connector.id as string];
        const info: { umlStateMachine?: string; modelId?: string } = live && live.addInfo;
        if (this.busy || args.state !== 'Changed' || !info || info.umlStateMachine !== 'Transition') {
            return;
        }
        const isSource: boolean = args.connectorEnd === 'ConnectorSourceEnd';
        const vertexId: string = this.vertexIdOf((args.newValue as { nodeId: string }).nodeId);
        const key: string = isSource ? 'sourceId' : 'targetId';
        const current: UmlStateMachineStoreEntry = this.refresh().find(info.modelId);
        let changed: boolean = false;
        if (vertexId && current && current.element[key as string] !== vertexId) {
            const context: UmlOperationContext = { source: 'Interaction', cause: DiagramAction.ToolAction, interaction: 'Reconnect' };
            changed = this.within(context, () => this.update(UmlStateMachineElementType.Transition, info.modelId,
                                                             { [key]: vertexId } as Partial<UmlStateMachineElement>));
        }
        if (!changed) {
            delete this.signatures[connector.id as string];
            this.render();
        }
    }

    /**
     * Treats an assignment of the model property as a load: the generated elements follow the new model (R7.9).
     *
     * @returns {void}
     * @private
     */
    public onModelPropertyChanged(): void {
        this.groups = [];
        this.load();
    }

    /**
     * Empties the model after the generated elements were removed by `clear()`. No event is raised (R7.10).
     *
     * @returns {void}
     * @private
     */
    public clearModel(): void {
        this.reset();
        const protectedChange: boolean = this.diagram['isProtectedOnChange'];
        this.diagram.protectPropertyChange(true);
        this.diagram.umlStateMachineDiagramModel = { states: [], pseudostates: [], transitions: [], notes: [], submachines: [] };
        this.diagram.protectPropertyChange(protectedChange);
    }

    /**
     * Validates the model as a load and draws it (EB2, EB3). In Strict mode an element with a blocking violation is skipped
     * with its descendants and the transitions that refer to it; the model itself is not changed.
     *
     * @returns {void}
     * @private
     */
    public load(): void {
        this.skipped = [];
        const full: UmlStateMachineStore = this.refresh(true);
        const outcome: UmlStateMachineValidationOutcome = this.validator.evaluate(full, 'Load');
        if (this.validator.mode === UmlStateValidationMode.Strict) {
            this.skipped = outcome.invalidIds.filter((id: string, i: number) => outcome.invalidIds.indexOf(id) === i && !!full.find(id));
            const trial: UmlStateMachineStore = new UmlStateMachineStore(toPlain(this.diagram.umlStateMachineDiagramModel));
            this.skipped.forEach((id: string) => trial.remove(id));
            this.removeDangling(trial).forEach((id: string) => {
                const entry: UmlStateMachineStoreEntry = full.find(id);
                if (entry && this.skipped.indexOf(id) === -1) {
                    const related: string[] = [entry.element.sourceId, entry.element.targetId].filter((x: string) => !trial.find(x));
                    this.skipped.push(id);
                    this.validator.report(UmlStateMachineRule.UnresolvedEndpoint, entry.type, id, undefined, 'Load', related);
                }
            });
        }
        this.render();
        const accepted: UmlStateMachineStore = this.refresh();
        accepted.all().forEach((e: UmlStateMachineStoreEntry & { id: string }) => {
            const primitive: string = umlStateMachineIds.element(e.id);
            const args: IUmlStateMachineElementChangeEventArgs = {
                elementType: e.type, elementId: e.id, action: 'Add', element: copyElement(e.element), owner: e.owner,
                source: 'Load', cause: DiagramAction.PublicMethod, state: 'Changed',
                generatedIds: this.diagram.nameTable[primitive as string] ? [primitive] : [], cancel: false
            };
            this.diagram.triggerEvent(DiagramEvent.stateMachineElementChange, args);
        });
    }

    /**
     * Prepares the cloned diagram for saving: the generated primitives are left out and the positions of the root elements
     * are written to the saved model, so the load regenerates them where the user left them (D7).
     *
     * @param {Diagram} cloned - The clone that is going to be saved.
     * @returns {void}
     * @private
     */
    public prepareSave(cloned: Diagram): void {
        const isGenerated: (o: { id?: string }) => boolean = (o: { id?: string }): boolean => this.signatures[o.id as string] !== undefined;
        // preventDefaults leaves out the empty collections; they must not come back.
        if (cloned.nodes) {
            cloned.nodes = cloned.nodes.filter((n: NodeModel) => !isGenerated(n));
        }
        if (cloned.connectors) {
            cloned.connectors = cloned.connectors.filter((c: ConnectorModel) => !isGenerated(c));
        }
        const saved: UmlStateMachineDiagramModel = cloned.umlStateMachineDiagramModel;
        if (!saved) {
            return;
        }
        if (isEmptyUmlStateMachineModel(saved)) {
            delete cloned.umlStateMachineDiagramModel;
            return;
        }
        new UmlStateMachineStore(saved).all().forEach((e: UmlStateMachineStoreEntry & { id: string }) => {
            const node: Node = this.diagram.nameTable[umlStateMachineIds.element(e.id) as string];
            if (node && !e.owner.stateId && (e.type === UmlStateMachineElementType.State ||
                e.type === UmlStateMachineElementType.Pseudostate)) {
                e.element.offsetX = node.offsetX;
                e.element.offsetY = node.offsetY;
            }
        });
    }

    // Runs the Diagram layout on a hidden diagram that holds only the elements without offsets, then places the result below the
    // elements that keep their offsets (so it never covers them), starting at the 50,50 origin when there are none.
    // The spacing grows with the widest transition label, so labels of neighbouring transitions do not overlap.
    // When the layout module is not injected, the elements get the next free slot (EB7) and one warning is written.
    private layoutSlots(items: UmlStateSlotItem[], transitions: UmlStateTransitionModel[], layout: UmlStateMachineLayoutModel,
                        labels: { [key: string]: string }): { [key: string]: { offsetX: number; offsetY: number } } {
        const free: UmlStateSlotItem[] = items.filter((i: UmlStateSlotItem) => i.offsetX === undefined || i.offsetY === undefined);
        const fixed: UmlStateSlotItem[] = items.filter((i: UmlStateSlotItem) => i.offsetX !== undefined && i.offsetY !== undefined);
        const result: { [key: string]: { offsetX: number; offsetY: number } } = {};
        if (!free.length) {
            return result;
        }
        const type: LayoutType = layout.type === 'HierarchicalTree' ? 'HierarchicalTree' : 'ComplexHierarchicalTree';
        if (!isLayoutInjected(type)) {
            if (!this.layoutWarned) {
                this.layoutWarned = true;
                console.warn('The ' + type + ' module is not injected, so the state machine is placed without a layout. ' +
                    'Use Diagram.Inject(' + type + ').');
            }
            return computeSlots(items, 50, 50, 600);
        }
        const ids: string[] = free.map((i: UmlStateSlotItem) => i.id);
        let edges: UmlStateTransitionModel[] = transitions.filter((t: UmlStateTransitionModel) => t.sourceId !== t.targetId &&
            ids.indexOf(umlStateMachineIds.element(t.sourceId)) > -1 && ids.indexOf(umlStateMachineIds.element(t.targetId)) > -1);
        if (type === 'HierarchicalTree') {
            // The tree layout cannot handle cycles, so an edge that closes a cycle is left out of the layout (it is still drawn).
            const kept: UmlStateTransitionModel[] = [];
            const reaches: (from: string, to: string, seen: string[]) => boolean = (from: string, to: string, seen: string[]): boolean => {
                if (from === to) {
                    return true;
                }
                seen.push(from);
                return kept.some((k: UmlStateTransitionModel) => k.sourceId === from && seen.indexOf(k.targetId) === -1 &&
                    reaches(k.targetId, to, seen));
            };
            edges.forEach((t: UmlStateTransitionModel) => {
                if (!reaches(t.targetId, t.sourceId, [])) {
                    kept.push(t);
                }
            });
            edges = kept;
        }
        // About 7 px per character of a 12 px label, plus a margin on each side.
        const widest: number = edges.reduce((w: number, t: UmlStateTransitionModel) =>
            Math.max(w, (labels[t.id as string] || '').length * 7 + 20), 0);
        const horizontal: number = Math.max(layout.horizontalSpacing || 50, widest);
        const vertical: number = Math.max(layout.verticalSpacing || 50, edges.length ? 50 : 0);
        const host: HTMLElement = document.createElement('div');
        host.style.cssText = 'position:absolute;left:-10000px;top:-10000px;visibility:hidden';
        document.body.appendChild(host);
        const temp: Diagram = new Diagram({
            width: 4000, height: 4000,
            nodes: free.map((i: UmlStateSlotItem) => ({ id: i.id, width: i.width, height: i.height })),
            connectors: edges.map((t: UmlStateTransitionModel) =>
                ({ id: t.id, type: 'Orthogonal', sourceID: umlStateMachineIds.element(t.sourceId),
                    targetID: umlStateMachineIds.element(t.targetId) }) as ConnectorModel),
            layout: { type: type, orientation: layout.orientation || 'TopToBottom', horizontalSpacing: horizontal,
                verticalSpacing: vertical }
        });
        try {
            temp.appendTo(host);
            const laid: Node[] = temp.nodes as Node[];
            const minX: number = Math.min(...laid.map((n: Node) => n.offsetX - n.width / 2));
            const minY: number = Math.min(...laid.map((n: Node) => n.offsetY - n.height / 2));
            const top: number = fixed.length ? Math.max(...fixed.map((i: UmlStateSlotItem) => i.offsetY + i.height / 2)) + vertical : 50;
            laid.forEach((n: Node) => {
                result[n.id as string] = { offsetX: n.offsetX - minX + 50, offsetY: n.offsetY - minY + top };
            });
        } finally {
            temp.destroy();
            host.remove();
        }
        return result;
    }

    // Elements without offsets get the next free slot, and the position is written to the model (EB7).
    private placeRootElements(desired: { [key: string]: { node: NodeModel; description: string;
        model?: { offsetX?: number; offsetY?: number } } },
                              transitions: UmlStateTransitionModel[], layout: UmlStateMachineLayoutModel): void {
        const items: UmlStateSlotItem[] = Object.keys(desired).map((id: string) => {
            const node: NodeModel = desired[id as string].node;
            // A container is drawn at 0,0 without offsets, so the model tells whether the element has a position.
            const model: { offsetX?: number; offsetY?: number } = desired[id as string].model || node;
            return { id: id, width: node.width, height: node.height, offsetX: model.offsetX, offsetY: model.offsetY };
        });
        const labels: { [key: string]: string } = {};
        transitions.forEach((t: UmlStateTransitionModel) => {
            labels[t.id as string] = formatTransition(t, t.labelDisplay || this.diagram.umlStateMachineDiagramModel.labelDisplay);
        });
        const slots: { [key: string]: { offsetX: number; offsetY: number } } = layout && layout.enabled ?
            this.layoutSlots(items, transitions, layout, labels) : computeSlots(items, 50, 50, 600);
        const live: UmlStateMachineDiagramModel = this.diagram.umlStateMachineDiagramModel;
        const protectedChange: boolean = this.diagram['isProtectedOnChange'];
        this.diagram.protectPropertyChange(true);
        Object.keys(slots).forEach((id: string) => {
            const node: NodeModel = desired[id as string].node;
            node.offsetX = slots[id as string].offsetX;
            node.offsetY = slots[id as string].offsetY;
            const modelId: string = (node.addInfo as { modelId: string }).modelId;
            const target: { id?: string; offsetX?: number; offsetY?: number } =
                (live.states as { id?: string }[]).concat(live.pseudostates as { id?: string }[]).filter(
                    (m: { id?: string }) => m.id === modelId)[0];
            if (target) {
                target.offsetX = node.offsetX;
                target.offsetY = node.offsetY;
            }
        });
        this.diagram.protectPropertyChange(protectedChange);
    }

    // Finds the live model object of an element by walking the Diagram property.
    private findLive(id: string): UmlLiveElement {
        const walk: (container: UmlLiveElement) => UmlLiveElement = (container: UmlLiveElement): UmlLiveElement => {
            const lists: string[] = ['states', 'pseudostates', 'connectionPoints', 'regions', 'notes'];
            for (const list of lists) {
                for (const item of ((container as { [key: string]: UmlLiveElement[] })[list as string] || [])) {
                    if (item.id === id) {
                        return item;
                    }
                    const found: UmlLiveElement = walk(item);
                    if (found) {
                        return found;
                    }
                }
            }
            return undefined;
        };
        return walk(this.diagram.umlStateMachineDiagramModel as UmlLiveElement);
    }

    /**
     * Writes the positions of the drawn states and pseudostates back to the model: root elements by their centre and nested
     * elements relative to the top-left corner of their region, below the region title. No event is raised and nothing is drawn.
     *
     * @param {string[]} sized - The IDs whose width and height are written as well.
     * @returns {boolean} True when a value changed.
     * @private
     */
    public syncGeometry(sized?: string[]): boolean {
        const store: UmlStateMachineStore = this.refresh();
        const protectedChange: boolean = this.diagram['isProtectedOnChange'];
        let changed: boolean = false;
        this.diagram.protectPropertyChange(true);
        store.all().forEach((e: UmlStateMachineStoreEntry & { id: string }) => {
            const node: Node = this.diagram.nameTable[umlStateMachineIds.element(e.id)];
            if (!node || (e.type !== UmlStateMachineElementType.State && e.type !== UmlStateMachineElementType.Pseudostate &&
                e.type !== UmlStateMachineElementType.Note) || (e.owner.stateId && !e.owner.regionId)) {
                return;
            }
            // The wrapper holds the drawn position; the property of a node that was carried along by its container may lag behind.
            let x: number = node.wrapper.offsetX;
            let y: number = node.wrapper.offsetY;
            if (e.owner.regionId) {
                const region: Node = this.diagram.nameTable[umlStateMachineIds.region(e.owner.stateId, e.owner.regionId)];
                const regionEntry: UmlStateMachineStoreEntry = store.find(e.owner.regionId);
                if (!region) {
                    return;
                }
                x -= region.wrapper.bounds.x;
                y -= region.wrapper.bounds.y + (regionEntry && regionEntry.element.name ? 18 : 0);
            }
            const live: UmlLiveElement = this.findLive(e.id);
            if (!live) {
                return;
            }
            if (live.offsetX === undefined || live.offsetY === undefined || Math.abs(live.offsetX - x) > 0.01 ||
                Math.abs(live.offsetY - y) > 0.01) {
                live.offsetX = x;
                live.offsetY = y;
                changed = true;
            }
            const isBar: boolean = e.type === UmlStateMachineElementType.Pseudostate &&
                (e.element.type === UmlStatePseudostateType.Fork || e.element.type === UmlStatePseudostateType.Join);
            if (sized && sized.indexOf(e.id) > -1 && isBar) {
                // Only the length of a bar is kept (C15); the thickness is drawn again at its fixed size.
                const horizontal: boolean = node.wrapper.bounds.width >= node.wrapper.bounds.height;
                const length: number = Math.max(umlStateMachineSizes.BarMinLong, Math.round(horizontal ? node.wrapper.bounds.width :
                    node.wrapper.bounds.height));
                const key: string = horizontal ? 'width' : 'height';
                if (live[key as string] !== length || Math.min(node.wrapper.bounds.width, node.wrapper.bounds.height) !==
                    umlStateMachineSizes.BarShort) {
                    live[key as string] = length;
                    changed = true;
                }
            }
            if (sized && sized.indexOf(e.id) > -1 && (e.type === UmlStateMachineElementType.State ||
                e.type === UmlStateMachineElementType.Note) && (e.element as UmlStateModel).type !== UmlStateType.Final &&
                (e.element as UmlStateModel).isExpanded !== false) {
                // A collapsed state keeps the size it has when expanded. The drawn size is written: a parent that cannot become smaller than its regions keeps its minimum size.
                const width: number = node.wrapper.bounds.width;
                const height: number = node.wrapper.bounds.height;
                if (live.width !== width || live.height !== height) {
                    live.width = width;
                    live.height = height;
                    changed = true;
                }
            }
        });
        this.diagram.protectPropertyChange(protectedChange);
        return changed;
    }

    /**
     * Called when a symbol of the UML state machine palette is dropped: the drop is cancelled and the matching model element is
     * added instead, to the region under the drop point or to the root. The model element is added after the drop has finished.
     *
     * @param {object} args - The drop event arguments.
     * @param {NodeModel | ConnectorModel} args.element - The dropped symbol.
     * @param {PointModel} args.position - The drop position.
     * @param {boolean} args.cancel - Set to true to cancel the raw drop.
     * @returns {void}
     * @private
     */
    public onDrop(args: { element: NodeModel | ConnectorModel; position: PointModel; cancel: boolean }): void {
        const info: { [key: string]: string } = args && args.element && args.element.addInfo as { [key: string]: string };
        const kind: string = info && info[umlStateMachineSymbolKey as string];
        if (!kind || !args.position) {
            return;
        }
        args.cancel = true;
        const position: { x: number; y: number } = { x: args.position.x, y: args.position.y };
        const connector: ConnectorModel = kind === 'Transition' ? args.element as ConnectorModel : undefined;
        const ends: string[] = connector ? [connector.sourceID, connector.targetID] : [];
        setTimeout((): void => {
            if (!this.diagram || this.diagram.isDestroyed) {
                return;
            }
            const store: UmlStateMachineStore = this.refresh();
            const generate: (prefix: string) => string = (prefix: string): string => {
                let n: number = 1;
                while (store.find(prefix + n)) {
                    n++;
                }
                return prefix + n;
            };
            this.within({ source: 'Interaction', cause: DiagramAction.ToolAction, interaction: 'Draw' }, () => {
                if (connector) {
                    const from: UmlStateMachineStoreEntry = ends[0] && store.find(this.modelIdOf(ends[0]));
                    const to: UmlStateMachineStoreEntry = ends[1] && store.find(this.modelIdOf(ends[1]));
                    if (from && to) {
                        this.add(UmlStateMachineElementType.Transition, { id: generate('transition_'), sourceId: from.element.id,
                            targetId: to.element.id } as never);
                    } else {
                        this.startTransitionDrawing();
                    }
                    return;
                }
                const hit: { owner: UmlStateMachineOwner; x: number; y: number } = this.locateDrop(position, kind);
                const isState: boolean = ['Simple', 'Composite', 'Orthogonal', 'Final', 'Submachine'].indexOf(kind) > -1;
                if (isState) {
                    const id: string = generate('state_');
                    const state: { [key: string]: unknown } = { id: id, offsetX: hit.x, offsetY: hit.y };
                    if (kind !== 'Final') {
                        state.name = 'State' + id.substring(6);
                    }
                    if (kind === 'Final' || kind === 'Submachine') {
                        state.type = kind;
                    }
                    if (kind === 'Composite') {
                        state.regions = [{ id: generate('region_'), states: [], pseudostates: [], transitions: [] }];
                    } else if (kind === 'Orthogonal') {
                        // The second region gets the next free number, not a suffix on the first.
                        const first: string = generate('region_');
                        const firstNumber: number = parseInt(first.substring(7), 10);
                        let second: number = firstNumber + 1;
                        while (store.find('region_' + second)) {
                            second++;
                        }
                        state.regions = [{ id: first, states: [], pseudostates: [], transitions: [] },
                            { id: 'region_' + second, states: [], pseudostates: [], transitions: [] }];
                    }
                    this.add(UmlStateMachineElementType.State, state as never, hit.owner);
                } else {
                    const prefix: string = kind.charAt(0).toLowerCase() + kind.substring(1) + '_';
                    this.add(UmlStateMachineElementType.Pseudostate, { id: generate(prefix), type: kind, offsetX: hit.x,
                        offsetY: hit.y } as never, hit.owner);
                }
            });
        }, 0);
    }

    // A transition cannot exist without both ends, so dropping the transition symbol on the page starts drawing one (R6.5): the next
    // drag from a vertex to a vertex draws it, and the tool and drawing object of the application are restored afterwards.
    private startTransitionDrawing(): void {
        if (!this.drawRestore) {
            this.drawRestore = { tool: this.diagram.tool, drawingObject: this.diagram.drawingObject };
        }
        this.diagram.drawingObject = { type: 'Orthogonal' } as ConnectorModel;
        this.diagram.tool = DiagramTools.DrawOnce;
        this.diagram.dataBind();
    }

    // Puts back the tool and drawing object that were active before the transition symbol was dropped.
    private endTransitionDrawing(): void {
        const previous: { tool: DiagramTools; drawingObject: NodeModel | ConnectorModel } = this.drawRestore;
        if (!previous) {
            return;
        }
        this.drawRestore = undefined;
        setTimeout((): void => {
            if (!this.diagram || this.diagram.isDestroyed) {
                return;
            }
            this.diagram.drawingObject = previous.drawingObject;
            this.diagram.tool = previous.tool;
            this.diagram.dataBind();
        }, 0);
    }

    // The model ID of the node or port that a connector end names.
    private modelIdOf(nodeId: string): string {
        const node: NodeModel = this.diagram.nameTable[nodeId as string];
        return node && (node.addInfo as { modelId?: string } || {}).modelId;
    }

    // Finds the owner of a dropped symbol: the innermost region that contains the point, and the point relative to that region.
    // An EntryPoint or ExitPoint is owned by the state under the point.
    private locateDrop(point: { x: number; y: number }, kind: string): { owner: UmlStateMachineOwner; x: number; y: number } {
        const store: UmlStateMachineStore = this.refresh();
        let best: { owner: UmlStateMachineOwner; x: number; y: number; area: number } = { owner: createOwner(), x: point.x, y: point.y,
            area: Infinity };
        const wantsState: boolean = kind === 'EntryPoint' || kind === 'ExitPoint';
        this.diagram.nodes.forEach((n: NodeModel) => {
            const info: { umlStateMachine?: string; modelId?: string; regionId?: string } = n.addInfo as { umlStateMachine?: string;
                modelId?: string; regionId?: string } || {};
            const bounds: { x: number; y: number; right: number; bottom: number; width: number; height: number } =
                (n as Node).wrapper.bounds;
            const inside: boolean = point.x >= bounds.x && point.x <= bounds.right && point.y >= bounds.y && point.y <= bounds.bottom;
            const area: number = bounds.width * bounds.height;
            if (!inside || area >= best.area) {
                return;
            }
            if (!wantsState && info.umlStateMachine === 'Region') {
                const region: UmlStateMachineStoreEntry = store.find(info.regionId);
                const title: number = region && region.element.name ? 18 : 0;
                best = { owner: createOwner(info.modelId, info.regionId), x: point.x - bounds.x, y: point.y - bounds.y - title,
                    area: area };
            } else if (wantsState && info.umlStateMachine === 'State') {
                best = { owner: createOwner(info.modelId), x: 0, y: 0, area: area };
            }
        });
        return best;
    }

    /**
     * Called on a click: a click on the [+] or [-] sign of the selected composite state collapses or expands it.
     *
     * @param {object} args - The position and the click count.
     * @param {object} args.position - The click position.
     * @param {number} args.position.x - The horizontal position.
     * @param {number} args.position.y - The vertical position.
     * @param {number} args.count - The click count.
     * @returns {void}
     * @private
     */
    public onClick(args: { position: { x: number; y: number }; count: number }): void {
        const node: NodeModel = this.diagram.selectedItems.nodes && this.diagram.selectedItems.nodes[0];
        const info: { umlStateMachine?: string; modelId?: string } = node && node.addInfo as { umlStateMachine?: string; modelId?: string };
        if (!node || !args || args.count !== 1 || !info || info.umlStateMachine !== 'State' || this.busy) {
            return;
        }
        const entry: UmlStateMachineStoreEntry = this.refresh().find(info.modelId);
        if (!entry || entry.type !== UmlStateMachineElementType.State || !(entry.element.regions || []).length) {
            return;
        }
        const collapsed: boolean = entry.element.isExpanded === false;
        const bounds: { x: number; y: number; right: number; bottom: number } = (node as Node).wrapper.bounds;
        const x: number = collapsed ? (bounds.x + bounds.right) / 2 : bounds.right - 14;
        const y: number = collapsed ? bounds.bottom - 10 : bounds.y + 10;
        if (Math.abs(args.position.x - x) <= 12 && Math.abs(args.position.y - y) <= 10) {
            this.within({ source: 'Interaction', cause: DiagramAction.ToolAction, interaction: 'Expand' },
                        () => this.update(UmlStateMachineElementType.State, info.modelId, { isExpanded: collapsed } as never));
        }
    }

    /**
     * Remembers the bounds of the parents of the states and pseudostates that are about to be dragged.
     *
     * @returns {void}
     * @private
     */
    public onInteractionStarted(): void {
        this.dragOrigins = {};
        const store: UmlStateMachineStore = this.refresh();
        (this.diagram.selectedItems.nodes || []).forEach((n: NodeModel) => {
            const id: string = (n.addInfo as { modelId?: string } || {}).modelId;
            const entry: UmlStateMachineStoreEntry = id && store.find(id);
            const parent: Node = entry && entry.owner.stateId && this.diagram.nameTable[umlStateMachineIds.element(entry.owner.stateId)];
            if (parent) {
                const b: { x: number; y: number; right: number; bottom: number } = parent.wrapper.bounds;
                this.dragOrigins[id as string] = { x: b.x, y: b.y, right: b.right, bottom: b.bottom };
            }
        });
    }

    /**
     * Writes the new geometry of the dragged or resized elements to the model and redraws what has to change.
     *
     * @param {boolean} resized - True after a resize.
     * @returns {void}
     * @private
     */
    public onInteractionCompleted(resized: boolean): void {
        if (this.busy || (this.diagram.diagramActions & DiagramAction.UndoRedo)) {
            return;
        }
        const ids: string[] = (this.diagram.selectedItems.nodes || []).map((n: NodeModel) =>
            (n.addInfo as { modelId?: string } || {}).modelId).filter((id: string) => !!id);
        const moves: { id: string; owner: UmlStateMachineOwner; x: number; y: number }[] = resized ? [] : this.findReparents();
        const before: UmlStateMachineDiagramModel = resized ? this.snapshot() : undefined;
        if (this.syncGeometry(resized ? ids : undefined) || moves.length) {
            const after: UmlStateMachineDiagramModel = resized ? this.snapshot() : undefined;
            // The tool that raised the event is still running, so a parent that has to grow is redrawn after it has finished.
            setTimeout((): void => {
                if (!this.diagram || this.diagram.isDestroyed) {
                    return;
                }
                // The size of a parent is restored with its regions only when the model is applied again on undo and redo.
                const entry: HistoryEntry = this.diagram.historyManager && this.diagram.historyManager.currentEntry;
                if (resized && entry && !this.groups.some((g: UmlStateMachineHistoryGroup) => g.entry === entry)) {
                    this.groups.push({ entry: entry, before: before, after: after, applied: true });
                }
                moves.forEach((m: { id: string; owner: UmlStateMachineOwner; x: number; y: number }) =>
                    this.reparent(m.id, m.owner, m.x, m.y));
                this.adopting = true;
                try {
                    this.render();
                } finally {
                    this.adopting = false;
                }
                if (resized) {
                    // A parent cannot become smaller than its regions; the model gets the size that is drawn.
                    this.syncGeometry(ids);
                }
            }, 0);
        }
    }

    /**
     * Remembers the selected generated states and pseudostates with everything they contain, and the transitions between them
     * (a transition with one end outside the selection is left out).
     *
     * @returns {void}
     * @private
     */
    public onCopy(): void {
        const store: UmlStateMachineStore = this.refresh();
        const ids: string[] = (this.diagram.selectedItems.nodes || []).map((n: NodeModel) =>
            (n.addInfo as { modelId?: string } || {}).modelId).filter((id: string) => !!id && !!store.find(id));
        const roots: string[] = ids.filter((id: string) => !ids.some((other: string) => other !== id && isNestedIn(store, id, other)));
        this.clipboard = undefined;
        this.pasteCount = 0;
        if (!roots.length) {
            return;
        }
        const inside: { [key: string]: boolean } = {};
        const collect: (el: UmlStoredElement) => void =
            (el: UmlStoredElement): void => {
                inside[el.id] = true;
                (el.connectionPoints || []).forEach(collect);
                (el.regions || []).forEach((r: UmlStateRegionModel) => {
                    ((r.states || []) as UmlStateModel[]).forEach(collect);
                    ((r.pseudostates || []) as UmlStatePseudostateModel[]).forEach(collect);
                });
            };
        roots.forEach((id: string) => collect(store.find(id).element));
        this.clipboard = {
            roots: roots.map((id: string) => ({ type: store.find(id).type, element: copyElement(store.find(id).element),
                owner: createOwner(store.find(id).owner.stateId, store.find(id).owner.regionId) })),
            transitions: store.all().filter((e: UmlStateMachineStoreEntry) => e.type === UmlStateMachineElementType.Transition &&
                inside[e.element.sourceId] && inside[e.element.targetId] && !e.owner.stateId)
                .map((e: UmlStateMachineStoreEntry) => copyElement(e.element))
        };
    }

    /**
     * Pastes what `onCopy` remembered as new model elements, 20 pixels further at each paste. Every element gets a new ID. The paste
     * is refused as a whole when it breaks a rule (R3.10).
     *
     * @returns {boolean} True when there was something remembered, whatever the result.
     * @private
     */
    public onPaste(): boolean {
        const clip: { roots: { type: UmlStateMachineElementType; element: UmlStateMachineElement; owner: UmlStateMachineOwner }[];
            transitions: UmlStateTransitionModel[] } = this.clipboard;
        if (!clip) {
            return false;
        }
        this.pasteCount++;
        const store: UmlStateMachineStore = this.refresh();
        const map: { [key: string]: string } = {};
        const fresh: (id: string) => string = (id: string): string => {
            let n: number = 1;
            let candidate: string = id + '_copy';
            while (store.find(candidate) || Object.keys(map).some((k: string) => map[k as string] === candidate)) {
                candidate = id + '_copy' + (++n);
            }
            return candidate;
        };
        const rename: (el: UmlStoredElement) => void = (el: UmlStoredElement): void => {
            map[el.id] = fresh(el.id);
            (el.connectionPoints || []).forEach(rename);
            (el.internalTransitions || []).forEach(rename);
            (el.regions || []).forEach((r: UmlStateRegionModel) => {
                rename(r);
                ((r.states || []) as UmlStateModel[]).forEach(rename);
                ((r.pseudostates || []) as UmlStatePseudostateModel[]).forEach(rename);
                ((r.transitions || []) as UmlStateTransitionModel[]).forEach(rename);
            });
        };
        const elements: { type: UmlStateMachineElementType; element: UmlStateMachineElement; owner: UmlStateMachineOwner }[] =
            clip.roots.map((r: { type: UmlStateMachineElementType; element: UmlStateMachineElement; owner: UmlStateMachineOwner }) =>
                ({ type: r.type, element: copyElement(r.element), owner: r.owner }));
        elements.forEach((r: { element: UmlStateMachineElement }) => rename(r.element));
        const transitions: UmlStateTransitionModel[] = clip.transitions.map((t: UmlStateTransitionModel) => copyElement(t));
        transitions.forEach(rename);
        const shift: number = 20 * this.pasteCount;
        const apply: (el: UmlStoredElement, root: boolean) => void = (el: UmlStoredElement, root: boolean): void => {
            el.id = map[el.id];
            if (root && el.offsetX !== undefined) {
                el.offsetX += shift;
                el.offsetY += shift;
            }
            (el.connectionPoints || []).forEach((p: UmlStatePseudostateModel) => apply(p, false));
            (el.internalTransitions || []).forEach((p: UmlStateInternalTransitionModel) => apply(p, false));
            (el.regions || []).forEach((r: UmlStateRegionModel) => {
                apply(r, false);
                ((r.states || []) as UmlStateModel[]).forEach((s: UmlStateModel) => apply(s, false));
                ((r.pseudostates || []) as UmlStatePseudostateModel[]).forEach((s: UmlStatePseudostateModel) => apply(s, false));
                r.transitions = ((r.transitions || []) as UmlStateTransitionModel[]).filter((t: UmlStateTransitionModel) =>
                    map[t.sourceId] && map[t.targetId]);
                (r.transitions as UmlStateTransitionModel[]).forEach((t: UmlStateTransitionModel) => {
                    t.id = map[t.id];
                    t.sourceId = map[t.sourceId];
                    t.targetId = map[t.targetId];
                });
            });
        };
        const origin: { [key: string]: UmlStateMachineOwner } = {};
        elements.forEach((r: { element: UmlStateMachineElement; owner: UmlStateMachineOwner }) => {
            origin[r.element.id] = r.owner;
        });
        const added: { type: UmlStateMachineElementType; element: UmlStateMachineElement; owner: UmlStateMachineOwner }[] = [];
        elements.forEach((r: { type: UmlStateMachineElementType; element: UmlStateMachineElement; owner: UmlStateMachineOwner }) => {
            const old: string = r.element.id;
            apply(r.element, true);
            // The owner of the original is kept when it still exists; otherwise the copy goes to the root.
            const from: UmlStateMachineOwner = origin[old as string];
            const owner: UmlStateMachineOwner = from.stateId && store.find(from.regionId) ? from : createOwner();
            added.push({ type: r.type, element: r.element, owner: owner });
        });
        transitions.forEach((t: UmlStateTransitionModel) => {
            t.id = map[t.id];
            t.sourceId = map[t.sourceId];
            t.targetId = map[t.targetId];
        });
        const mutate: (s: UmlStateMachineStore) => boolean = (s: UmlStateMachineStore): boolean => {
            let ok: boolean = true;
            added.forEach((a: { type: UmlStateMachineElementType; element: UmlStateMachineElement; owner: UmlStateMachineOwner }) => {
                ok = s.add(a.type, copyElement(a.element), a.owner) && ok;
            });
            s.build();
            transitions.forEach((t: UmlStateTransitionModel) => {
                ok = s.add(UmlStateMachineElementType.Transition, copyElement(t), commonOwner(s, t.sourceId, t.targetId)) && ok;
            });
            s.build();
            return ok;
        };
        const context: UmlOperationContext = { source: 'Interaction', cause: DiagramAction.ToolAction, interaction: 'Paste' };
        this.within(context, () => {
            if (!mutate(store) || this.validator.evaluate(store, 'Interaction', 'Add', this.baseline()).blocked) {
                return;
            }
            const addAction: UmlChangeArgs['action'] = 'Add';
            const events: UmlChangeArgs[] = added.map((a: { type: UmlStateMachineElementType; element: UmlStateMachineElement;
                owner: UmlStateMachineOwner }) => ({ elementType: a.type, elementId: a.element.id, action: addAction,
                element: copyElement(a.element), owner: a.owner }))
                .concat(transitions.map((t: UmlStateTransitionModel) => ({ elementType: UmlStateMachineElementType.Transition,
                    elementId: t.id, action: addAction, element: copyElement(t), owner: store.find(t.id).owner })));
            if (events.some((e: UmlChangeArgs) => this.fire(e, 'Changing'))) {
                return;
            }
            this.lastOk = true;
            this.execute((s: UmlStateMachineStore) => { mutate(s); });
            events.forEach((e: UmlChangeArgs) => {
                e.generatedIds = this.generated.slice();
                this.fire(e, 'Changed');
            });
        });
        return true;
    }

    // Finds the dragged vertices whose centre is now over another region (or over no region), as new owner with the offsets in it.
    private findReparents(): { id: string; owner: UmlStateMachineOwner; x: number; y: number }[] {
        const origins: { [key: string]: { x: number; y: number; right: number; bottom: number } } = this.dragOrigins;
        this.dragOrigins = {};
        const store: UmlStateMachineStore = this.refresh();
        const moves: { id: string; owner: UmlStateMachineOwner; x: number; y: number }[] = [];
        const regions: (UmlStateMachineStoreEntry & { id: string })[] = store.all().filter((e: UmlStateMachineStoreEntry) =>
            e.type === UmlStateMachineElementType.Region);
        (this.diagram.selectedItems.nodes || []).forEach((n: NodeModel) => {
            const info: { modelId?: string; umlStateMachine?: string } = n.addInfo || {};
            const entry: UmlStateMachineStoreEntry = info.modelId && store.find(info.modelId);
            if (!entry || (entry.type !== UmlStateMachineElementType.State && entry.type !== UmlStateMachineElementType.Pseudostate) ||
                (entry.owner.stateId && !entry.owner.regionId)) {
                return;
            }
            const centre: { x: number; y: number } = { x: (n as Node).wrapper.offsetX, y: (n as Node).wrapper.offsetY };
            let best: UmlStateMachineStoreEntry & { id: string };
            let bestArea: number = Infinity;
            let bestBounds: { x: number; y: number };
            regions.forEach((r: UmlStateMachineStoreEntry & { id: string }) => {
                const owner: string = r.owner.stateId;
                const region: Node = this.diagram.nameTable[umlStateMachineIds.region(owner, r.id)];
                const inside: boolean = owner === info.modelId || isNestedIn(store, owner, info.modelId);
                if (!region || inside) {
                    return;
                }
                const b: { x: number; y: number; width: number; height: number; right: number; bottom: number } = region.wrapper.bounds;
                if (centre.x >= b.x && centre.x <= b.right && centre.y >= b.y && centre.y <= b.bottom && b.width * b.height < bestArea) {
                    best = r;
                    bestArea = b.width * b.height;
                    bestBounds = { x: b.x, y: b.y };
                }
            });
            const old: UmlStateMachineOwner = entry.owner;
            const parent: Node = old.stateId && this.diagram.nameTable[umlStateMachineIds.element(old.stateId)];
            const first: { x: number; y: number; right: number; bottom: number } = origins[info.modelId as string];
            if (best && first && best.owner.stateId === old.stateId && best.id === old.regionId &&
                (centre.x < first.x || centre.x > first.right || centre.y < first.y || centre.y > first.bottom)) {
                // The region only contains the point because it grew while the element was dragged out of it.
                best = undefined;
            }
            // A parent grows while a child is dragged out of it, so the bounds from before the drag decide whether the child left.
            const area: { x: number; y: number; right: number; bottom: number } = origins[info.modelId as string] ||
                (parent && parent.wrapper.bounds);
            const stays: boolean = !best && !!area && centre.x >= area.x && centre.x <= area.right &&
                centre.y >= area.y && centre.y <= area.bottom;
            const owner: UmlStateMachineOwner = best ? createOwner(best.owner.stateId, best.id) : createOwner();
            if (stays || (owner.stateId === old.stateId && owner.regionId === old.regionId)) {
                return;
            }
            moves.push({ id: info.modelId, owner: owner,
                x: best ? centre.x - bestBounds.x : centre.x,
                y: best ? centre.y - bestBounds.y - (best.element.name ? 18 : 0) : centre.y });
        });
        return moves;
    }

    /**
     * Moves a state or pseudostate, with what it contains, to another region or to the root. Transitions are given to the innermost
     * region that holds both of their ends. A refused move puts the primitives back (R3.6, R3.7).
     *
     * @param {string} id - The element ID.
     * @param {UmlStateMachineOwner} owner - The new owner.
     * @param {number} offsetX - The offset in the new owner.
     * @param {number} offsetY - The offset in the new owner.
     * @returns {boolean} True when the element was moved.
     * @private
     */
    public reparent(id: string, owner: UmlStateMachineOwner, offsetX: number, offsetY: number): boolean {
        const store: UmlStateMachineStore = this.refresh();
        const entry: UmlStateMachineStoreEntry = store.find(id);
        const target: UmlStateMachineOwner = this.normalizeOwner(store, owner);
        const oldOwner: UmlStateMachineOwner = entry && entry.owner;
        const apply: (s: UmlStateMachineStore) => boolean = (s: UmlStateMachineStore): boolean => {
            const element: { offsetX?: number; offsetY?: number } = s.find(id).element;
            element.offsetX = offsetX;
            element.offsetY = offsetY;
            if (!s.move(id, target)) {
                return false;
            }
            s.build();
            s.all().filter((e: UmlStateMachineStoreEntry) => e.type === UmlStateMachineElementType.Transition).forEach(
                (e: UmlStateMachineStoreEntry & { id: string }) => {
                    const wanted: UmlStateMachineOwner = commonOwner(s, e.element.sourceId, e.element.targetId);
                    if (wanted.stateId !== e.owner.stateId || wanted.regionId !== e.owner.regionId) {
                        s.move(e.id, wanted);
                    }
                });
            s.build();
            return true;
        };
        const restore: () => void = (): void => {
            this.signatures = {};
            this.render();
        };
        if (!entry || !apply(store) || this.validator.evaluate(store, 'Interaction', 'Reparent', this.baseline()).blocked) {
            restore();
            return false;
        }
        const args: UmlChangeArgs = { elementType: entry.type, elementId: id, action: 'Reparent', element: copyElement(entry.element),
            owner: target, oldOwner: oldOwner };
        let cancelled: boolean = false;
        this.within({ source: 'Interaction', cause: DiagramAction.ToolAction, interaction: 'Drag' }, () => {
            cancelled = this.fire(args, 'Changing');
            if (!cancelled) {
                this.execute((s: UmlStateMachineStore) => { apply(s); });
                args.generatedIds = this.generated.slice();
                this.fire(args, 'Changed');
            }
        });
        if (cancelled) {
            restore();
        }
        return !cancelled;
    }

    /**
     * Returns a plain copy of the model as it is now.
     *
     * @returns {UmlStateMachineDiagramModel} The copy.
     * @private
     */
    public snapshot(): UmlStateMachineDiagramModel {
        return JSON.parse(JSON.stringify(toPlain(this.diagram.umlStateMachineDiagramModel)));
    }

    /**
     * Replaces the model with a plain copy and redraws it.
     *
     * @param {UmlStateMachineDiagramModel} model - The model to apply.
     * @param {boolean} recordHistory - True when the generated primitives are recorded in the history.
     * @returns {void}
     * @private
     */
    public applyModel(model: UmlStateMachineDiagramModel, recordHistory?: boolean): void {
        const protectedChange: boolean = this.diagram['isProtectedOnChange'];
        this.diagram.protectPropertyChange(true);
        this.diagram.setProperties({ umlStateMachineDiagramModel: JSON.parse(JSON.stringify(model)) }, true);
        this.diagram.protectPropertyChange(protectedChange);
        this.render(recordHistory);
    }

    /**
     * Changes the model and redraws it as one history group. Undo and redo restore the model from the snapshots of the group.
     *
     * @param {Function} mutate - Changes the store; the store holds a copy of the model.
     * @returns {void}
     * @private
     */
    public execute(mutate: (store: UmlStateMachineStore) => void): void {
        const before: UmlStateMachineDiagramModel = this.snapshot();
        const store: UmlStateMachineStore = new UmlStateMachineStore(JSON.parse(JSON.stringify(before)));
        mutate(store);
        const after: UmlStateMachineDiagramModel = store.model;
        this.diagram.startGroupAction();
        this.applyModel(after, true);
        this.diagram.endGroupAction();
        const entry: HistoryEntry = this.diagram.historyManager && this.diagram.historyManager.currentEntry;
        if (entry && entry.type === 'EndGroup') {
            this.groups.push({ entry: entry, before: before, after: after, applied: true });
        }
    }

    private isApplied(entry: HistoryEntry): boolean {
        let current: HistoryEntry = this.diagram.historyManager.currentEntry;
        while (current) {
            if (current === entry) {
                return true;
            }
            current = current.previous;
        }
        return false;
    }

    /**
     * Brings the model in line with the history after an undo or a redo.
     *
     * @returns {void}
     * @private
     */
    public onHistoryChange(): void {
        for (let i: number = this.groups.length - 1; i >= 0; i--) {
            const group: UmlStateMachineHistoryGroup = this.groups[i as number];
            if (group.applied && !this.isApplied(group.entry)) {
                group.applied = false;
                this.applyAndReport(group.before);
            }
        }
        this.groups.forEach((group: UmlStateMachineHistoryGroup) => {
            if (!group.applied && this.isApplied(group.entry)) {
                group.applied = true;
                this.applyAndReport(group.after);
            }
        });
        this.syncGeometry();
    }

    // Applies a snapshot and raises one Changed per element whose own properties differ, with the reversed action (EB2).
    private applyAndReport(model: UmlStateMachineDiagramModel): void {
        const own: (e: object) => string = (e: object): string => JSON.stringify(e, (key: string, value: object): object =>
            ['states', 'pseudostates', 'transitions', 'regions', 'connectionPoints', 'internalTransitions'].indexOf(key) > -1 ?
                undefined : value);
        const oldStore: UmlStateMachineStore = new UmlStateMachineStore(this.snapshot());
        this.applyModel(model);
        const newStore: UmlStateMachineStore = this.refresh();
        const generatedIds: string[] = this.generated.slice();
        const report: (e: UmlStateMachineStoreEntry & { id: string }, action: 'Add' | 'Update' | 'Remove') => void =
            (e: UmlStateMachineStoreEntry & { id: string }, action: 'Add' | 'Update' | 'Remove'): void => {
                const full: IUmlStateMachineElementChangeEventArgs = {
                    elementType: e.type, elementId: e.id, action: action, element: copyElement(e.element), owner: e.owner,
                    source: 'Interaction', cause: DiagramAction.UndoRedo, state: 'Changed', generatedIds: generatedIds, cancel: false
                };
                this.diagram.triggerEvent(DiagramEvent.stateMachineElementChange, full);
            };
        newStore.all().forEach((e: UmlStateMachineStoreEntry & { id: string }) => {
            const previous: UmlStateMachineStoreEntry = oldStore.find(e.id);
            if (!previous) {
                report(e, 'Add');
            } else if (own(previous.element) !== own(e.element)) {
                report(e, 'Update');
            }
        });
        oldStore.all().forEach((e: UmlStateMachineStoreEntry & { id: string }) => {
            if (!newStore.find(e.id)) {
                report(e, 'Remove');
            }
        });
    }

    /**
     * Draws the model: creates, replaces or removes only the generated nodes whose definition changed.
     *
     * @param {boolean} recordHistory - True when the generated primitives are recorded in the history.
     * @returns {void}
     * @private
     */
    public render(recordHistory?: boolean): void {
        const actions: number = this.diagram.diagramActions;
        if (!recordHistory) {
            this.diagram.diagramActions |= DiagramAction.PreventHistory;
        }
        const wasBusy: boolean = this.busy;
        this.busy = true;
        try {
            this.draw();
        } finally {
            this.busy = wasBusy;
            this.diagram.diagramActions = actions;
        }
    }

    private draw(): void {
        const diagram: Diagram = this.diagram;
        this.generated = [];
        const store: UmlStateMachineStore = this.refresh();
        const showBehaviors: boolean = store.model.showBehaviors !== false;
        const desired: { [key: string]: { node: NodeModel; description: string; parts?: NodeModel[]; model?: UmlStateModel } } = {};
        store.all().forEach((entry: UmlStateMachineStoreEntry & { id: string }) => {
            if (entry.owner.stateId) {
                return;
            }
            let node: NodeModel;
            let description: string;
            let parts: NodeModel[];
            if (entry.type === UmlStateMachineElementType.State) {
                const built: UmlStateBuild = buildStateNode(entry.element as UmlStateModel, showBehaviors, undefined, undefined,
                                                            store.generatedPoints);
                node = built.node;
                parts = built.parts;
                description = getVertexDescription(entry.element, true);
            } else if (entry.type === UmlStateMachineElementType.Pseudostate) {
                node = createPseudostateNode(entry.element as UmlStatePseudostateModel);
                description = getVertexDescription(entry.element, false);
            }
            if (node) {
                desired[node.id as string] = { node: node, description: description, parts: parts, model: entry.element as UmlStateModel };
            }
        });
        this.placeRootElements(desired, store.all().filter((e: UmlStateMachineStoreEntry) =>
            e.type === UmlStateMachineElementType.Transition).map((e: UmlStateMachineStoreEntry) => e.element), store.model.layout);
        store.all().filter((e: UmlStateMachineStoreEntry) => e.type === UmlStateMachineElementType.Note).forEach(
            (e: UmlStateMachineStoreEntry) => {
                const note: NodeModel = createNoteNode(e.element);
                desired[note.id as string] = { node: note, description: 'Note: ' + (e.element.text || '') };
            });
        const known: { [key: string]: boolean } = {};
        Object.keys(desired).forEach((id: string) => {
            known[id as string] = true;
            if (desired[id as string].parts && desired[id as string].parts.length) {
                const placed: NodeModel = desired[id as string].node;
                const built: UmlStateBuild = buildStateNode(desired[id as string].model, showBehaviors, placed.offsetX, placed.offsetY,
                                                            store.generatedPoints);
                desired[id as string].node = built.node;
                desired[id as string].parts = built.parts;
                built.parts.forEach((p: NodeModel) => known[p.id as string] = true);
            }
        });
        const barPorts: { [key: string]: { source?: string; target?: string } } = this.orientBars(store, desired);
        // The entry and exit points are ports of the node of their state.
        const pointPorts: { [key: string]: { node: string; port: string } } = {};
        store.all().filter((e: UmlStateMachineStoreEntry) => e.type === UmlStateMachineElementType.Pseudostate && !!e.owner.stateId &&
            !e.owner.regionId && (e.element.type === UmlStatePseudostateType.EntryPoint ||
            e.element.type === UmlStatePseudostateType.ExitPoint)).forEach((e: UmlStateMachineStoreEntry & { id: string }) => {
            if (known[umlStateMachineIds.element(e.owner.stateId)]) {
                pointPorts[e.id as string] = { node: umlStateMachineIds.element(e.owner.stateId),
                    port: connectionPointPortId(e.owner.stateId, e.id) };
            }
        });
        const names: { [key: string]: string } = {};
        store.all().forEach((e: UmlStateMachineStoreEntry & { id: string }) => {
            if (e.type === UmlStateMachineElementType.State || e.type === UmlStateMachineElementType.Pseudostate) {
                names[e.id as string] = e.element.name || e.element.type || 'state';
            }
        });
        const connectors: { [key: string]: { node: ConnectorModel; description: string } } = {};
        store.all().filter((e: UmlStateMachineStoreEntry) => e.type === UmlStateMachineElementType.Transition).forEach(
            (e: UmlStateMachineStoreEntry) => {
                const t: UmlStateTransitionModel = e.element;
                // An end inside a collapsed state is drawn on the border of the outermost state that is still drawn.
                const shown: (id: string) => string = (id: string): string => {
                    let current: string = id;
                    while (current) {
                        if (known[umlStateMachineIds.element(current)] || pointPorts[current as string]) {
                            return current;
                        }
                        const parent: UmlStateMachineStoreEntry = store.find(current);
                        current = parent && parent.owner.stateId;
                    }
                    return undefined;
                };
                const from: string = shown(t.sourceId);
                const to: string = shown(t.targetId);
                if (t.kind === UmlStateTransitionKind.Internal || !from || !to || (from === to && (from !== t.sourceId ||
                    to !== t.targetId))) {
                    return;
                }
                const connector: ConnectorModel = createTransitionConnector(t, store.model.labelDisplay || UmlStateLabelDisplay.Full);
                if (from !== t.sourceId) {
                    connector.sourceID = umlStateMachineIds.element(from);
                }
                if (to !== t.targetId) {
                    connector.targetID = umlStateMachineIds.element(to);
                }
                if (pointPorts[t.sourceId]) {
                    connector.sourceID = pointPorts[t.sourceId].node;
                    connector.sourcePortID = pointPorts[t.sourceId].port;
                }
                if (pointPorts[t.targetId]) {
                    connector.targetID = pointPorts[t.targetId].node;
                    connector.targetPortID = pointPorts[t.targetId].port;
                }
                const ports: { source?: string; target?: string } = barPorts[t.id as string];
                if (ports && ports.source) {
                    connector.sourcePortID = ports.source;
                }
                if (ports && ports.target) {
                    connector.targetPortID = ports.target;
                }
                const label: string = connector.annotations ? connector.annotations[0].content : '';
                connectors[connector.id as string] = { node: connector, description: 'Transition from ' + names[t.sourceId] +
                    ' to ' + names[t.targetId] + (label ? ': ' + label : '') };
            });
        this.spreadLabels(store, connectors);
        // A dashed anchor joins a note to each element it annotates; an ID that does not resolve gets no anchor.
        store.all().filter((e: UmlStateMachineStoreEntry) => e.type === UmlStateMachineElementType.Note).forEach(
            (e: UmlStateMachineStoreEntry) => {
                (e.element.annotatedElementIds || []).forEach((target: string) => {
                    const targetNode: string = pointPorts[target as string] ? pointPorts[target as string].node :
                        umlStateMachineIds.element(target);
                    if (known[targetNode as string]) {
                        const anchor: ConnectorModel = createNoteAnchor(e.element.id, target, umlStateMachineIds.element(e.element.id),
                                                                        targetNode);
                        connectors[anchor.id as string] = { node: anchor, description: 'Note ' + e.element.id + ' anchored to ' + target };
                    }
                });
            });
        const all: { [key: string]: { node: NodeModel | ConnectorModel; description: string; parts?: NodeModel[] } } =
            { ...desired, ...connectors };
        // A composite state owns its region containers and nested vertices; they are removed and added together with it.
        const removeWithParts: (id: string) => void = (id: string): void => {
            (this.partIds[id as string] || []).forEach((part: string) => {
                const partNode: NodeModel = diagram.nameTable[part as string];
                if (partNode) {
                    // Region containers cannot be deleted by the user, so the constraint is lifted for the model's own removal.
                    // The change is not queued: the node is removed at once and a queued change would meet a removed parent.
                    const keep: boolean = diagram['isProtectedOnChange'];
                    diagram.protectPropertyChange(true);
                    partNode.constraints = (partNode.constraints as number) | NodeConstraints.Delete;
                    diagram.protectPropertyChange(keep);
                    diagram.remove(partNode);
                }
            });
            const old: NodeModel = diagram.nameTable[id as string];
            if (old) {
                if (getObjectType(old) === Connector) {
                    // The anchor of a note cannot be deleted by the user, so the constraint is lifted for the model's own removal.
                    const anchor: ConnectorModel = old as unknown as ConnectorModel;
                    const keep: boolean = diagram['isProtectedOnChange'];
                    diagram.protectPropertyChange(true);
                    anchor.constraints = (anchor.constraints as number) | ConnectorConstraints.Delete;
                    diagram.protectPropertyChange(keep);
                }
                diagram.remove(old);
            }
            delete this.partIds[id as string];
        };
        Object.keys(this.signatures).forEach((id: string) => {
            if (!all[id as string]) {
                removeWithParts(id);
                this.generated.push(id);
                delete this.signatures[id as string];
            }
        });
        const apply: (id: string) => void = (id: string): void => {
            const parts: NodeModel[] = all[id as string].parts || [];
            const signature: string = JSON.stringify([all[id as string].node, parts]);
            const existing: Node = diagram.nameTable[id as string];
            // Removing a node disconnects the connectors that end on it, so a connector whose ends are no longer the ones of the
            // model is drawn again even when its definition has not changed.
            const wanted: ConnectorModel = connectors[id as string] && connectors[id as string].node;
            const attached: boolean = !wanted || !existing || ((existing as unknown as ConnectorModel).sourceID === wanted.sourceID &&
                (existing as unknown as ConnectorModel).targetID === wanted.targetID);
            if (existing && attached && this.signatures[id as string] === signature) {
                return;
            }
            // After a drag or resize the drawn primitives already have the new size, so they are kept.
            const sameSize: (n: NodeModel) => boolean = (n: NodeModel): boolean => {
                const drawn: Node = diagram.nameTable[n.id as string];
                return !!drawn && Math.abs(drawn.width - n.width) < 0.5 && Math.abs(drawn.height - n.height) < 0.5;
            };
            if (existing && this.adopting && sameSize(all[id as string].node as NodeModel) && parts.every(sameSize)) {
                this.signatures[id as string] = signature;
                return;
            }
            if (existing || this.partIds[id as string]) {
                removeWithParts(id);
            }
            parts.forEach((part: NodeModel) => diagram.add(part));
            this.partIds[id as string] = parts.map((p: NodeModel) => p.id as string);
            const created: Node = diagram.add(all[id as string].node) as Node;
            if (created && created.wrapper) {
                created.wrapper.description = all[id as string].description.trim();
                if (created.wrapper.children && created.wrapper.children.length) {
                    created.wrapper.children[0].description = created.wrapper.description;
                }
            }
            this.signatures[id as string] = signature;
            this.generated.push(id);
        };
        Object.keys(desired).forEach(apply);
        Object.keys(connectors).forEach(apply);
    }

    // Turns a Fork or Join without a declared orientation across the flow of its transitions and gives it one port for each
    // transition, spread along the bar on the side the other end lies on (R4.8). Returns the port of each transition end.
    private orientBars(store: UmlStateMachineStore, desired: { [key: string]: { node: NodeModel; parts?: NodeModel[] } }):
    { [key: string]: { source?: string; target?: string } } {
        const nodes: { [key: string]: NodeModel } = {};
        Object.keys(desired).forEach((id: string) => {
            nodes[id as string] = desired[id as string].node;
            (desired[id as string].parts || []).forEach((p: NodeModel) => { nodes[p.id as string] = p; });
        });
        const transitions: UmlStateTransitionModel[] = store.all().filter((e: UmlStateMachineStoreEntry) =>
            e.type === UmlStateMachineElementType.Transition).map((e: UmlStateMachineStoreEntry) => e.element);
        const result: { [key: string]: { source?: string; target?: string } } = {};
        Object.keys(nodes).forEach((nodeId: string) => {
            const bar: NodeModel = nodes[nodeId as string];
            const info: { autoBar?: boolean; modelId?: string } = (bar.addInfo || {}) as { autoBar?: boolean; modelId?: string };
            if (!info.modelId || !(bar.addInfo as { bar?: boolean }).bar) {
                return;
            }
            const links: { t: UmlStateTransitionModel; other: NodeModel; incoming: boolean }[] = [];
            transitions.forEach((t: UmlStateTransitionModel) => {
                const other: NodeModel = nodes[umlStateMachineIds.element(t.sourceId === info.modelId ? t.targetId : t.sourceId)];
                if ((t.sourceId === info.modelId || t.targetId === info.modelId) && other) {
                    links.push({ t: t, other: other, incoming: t.targetId === info.modelId });
                }
            });
            if (info.autoBar && links.length) {
                const dx: number = links.reduce((sum: number, l: { other: NodeModel }) => sum + Math.abs(l.other.offsetX - bar.offsetX), 0);
                const dy: number = links.reduce((sum: number, l: { other: NodeModel }) => sum + Math.abs(l.other.offsetY - bar.offsetY), 0);
                const long: number = Math.max(bar.width, bar.height);
                const short: number = Math.min(bar.width, bar.height);
                // The bar lies across the flow: a flow that runs down the page gets a horizontal bar.
                bar.width = dy >= dx ? long : short;
                bar.height = dy >= dx ? short : long;
            }
            const horizontal: boolean = bar.width >= bar.height;
            bar.constraints = getBarResizeConstraints(horizontal);
            const sides: { [key: string]: typeof links } = {};
            links.forEach((l: { t: UmlStateTransitionModel; other: NodeModel; incoming: boolean }) => {
                const side: string = horizontal ? (l.other.offsetY < bar.offsetY ? 'top' : 'bottom') :
                    (l.other.offsetX < bar.offsetX ? 'left' : 'right');
                sides[side as string] = (sides[side as string] || []).concat([l]);
            });
            bar.ports = [];
            Object.keys(sides).forEach((side: string) => {
                const list: typeof links = sides[side as string].sort((a: { other: NodeModel }, b: { other: NodeModel }) =>
                    horizontal ? a.other.offsetX - b.other.offsetX : a.other.offsetY - b.other.offsetY);
                list.forEach((l: { t: UmlStateTransitionModel; incoming: boolean }, index: number) => {
                    const along: number = (index + 1) / (list.length + 1);
                    const id: string = nodeId + '_port_' + l.t.id;
                    const offset: { x: number; y: number } = horizontal ? { x: along, y: side === 'top' ? 0 : 1 } :
                        { x: side === 'left' ? 0 : 1, y: along };
                    // The visibility value is PortVisibility.Hidden.
                    bar.ports.push({ id: id, offset: offset, visibility: 2, constraints: 24 });
                    result[l.t.id as string] = { ...(result[l.t.id as string] || {}) };
                    result[l.t.id as string][l.incoming ? 'target' : 'source'] = id;
                });
            });
        });
        return result;
    }

    // Transitions between the same two vertices run along the same path, so their labels are spread along it, between 20 and 80
    // percent of its length. Only the existing annotation offset is used (R2.24).
    private spreadLabels(store: UmlStateMachineStore, connectors: { [key: string]: { node: ConnectorModel; description: string } }): void {
        const groups: { [key: string]: { connector: ConnectorModel; reversed: boolean }[] } = {};
        store.all().filter((e: UmlStateMachineStoreEntry) => e.type === UmlStateMachineElementType.Transition).forEach(
            (e: UmlStateMachineStoreEntry) => {
                const entry: { node: ConnectorModel } = connectors[umlStateMachineIds.element(e.element.id)];
                if (entry && entry.node.annotations && entry.node.annotations.length) {
                    const key: string = [e.element.sourceId, e.element.targetId].sort().join('>');
                    groups[key as string] = (groups[key as string] || []).concat([{ connector: entry.node,
                        reversed: e.element.sourceId > e.element.targetId }]);
                }
            });
        Object.keys(groups).forEach((key: string) => {
            const members: { connector: ConnectorModel; reversed: boolean }[] = groups[key as string];
            members.forEach((member: { connector: ConnectorModel; reversed: boolean }, index: number) => {
                if (members.length > 1) {
                    // A transition in the opposite direction measures the offset from the other end of the same path.
                    const offset: number = 0.2 + 0.6 * (index / (members.length - 1));
                    (member.connector.annotations[0] as { offset: number }).offset = member.reversed ? 1 - offset : offset;
                }
            });
        });
    }

    /**
     * Checks the whole model and returns every violation without changing it.
     *
     * @returns {UmlStateMachineValidationResult[]} The violations.
     * @private
     */
    public validate(): UmlStateMachineValidationResult[] {
        return this.validator.evaluate(this.refresh(true), 'Validate').results;
    }

    /**
     * Returns a copy of an element and its owner.
     *
     * @param {UmlStateMachineElementType} type - The element type.
     * @param {string} id - The element ID.
     * @returns {object} The element and its owner, or undefined.
     * @private
     */
    public get(type: UmlStateMachineElementType, id: string): UmlStateMachineElementInfo {
        return this.refresh().get(type, id);
    }

    /**
     * Adds an element: validates, raises the events and draws it as one history group (EB1, EB2).
     *
     * @param {UmlStateMachineElementType} elementType - The element type.
     * @param {UmlStateMachineElement} element - The element.
     * @param {UmlStateMachineOwner} ownerHint - The owner.
     * @returns {void}
     * @private
     */
    public add(elementType: UmlStateMachineElementType, element: UmlStateMachineElement, ownerHint?: UmlStateMachineOwner): void {
        let plain: UmlStateMachineElement = copyElement(element);
        let type: UmlStateMachineElementType = elementType;
        let owner: UmlStateMachineOwner = ownerHint;
        const store: UmlStateMachineStore = this.refresh();
        const asTransition: UmlStateTransitionModel = plain as UmlStateTransitionModel;
        const internal: boolean = type === UmlStateMachineElementType.Transition &&
            asTransition.kind === UmlStateTransitionKind.Internal && asTransition.sourceId === asTransition.targetId;
        const own: UmlStateMachineStoreEntry = internal ? store.find(asTransition.sourceId) : undefined;
        if (own && own.type === UmlStateMachineElementType.State) {
            // An Internal transition is kept as a line of the state compartment, with the same ID (D3).
            type = UmlStateMachineElementType.InternalTransition;
            plain = { id: asTransition.id, trigger: asTransition.trigger, triggers: asTransition.triggers, guard: asTransition.guard,
                effect: asTransition.effect, eventType: asTransition.eventType } as UmlStateInternalTransitionModel;
            owner = createOwner(asTransition.sourceId);
        }
        if (!plain.id) {
            let n: number = 1;
            while (store.find(String(type).toLowerCase() + '_' + n)) {
                n++;
            }
            plain.id = String(type).toLowerCase() + '_' + n;
        }
        if (store.find(plain.id)) {
            this.validator.report(UmlStateMachineRule.DuplicateId, type, plain.id, 'Add');
            return;
        }
        const target: UmlStateMachineOwner = this.normalizeOwner(store, owner);
        if (!store.add(type, copyElement(plain), target)) {
            this.validator.report(UmlStateMachineRule.InvalidOwner, type, plain.id, 'Add');
            return;
        }
        if (this.validator.evaluate(store, this.context.source, 'Add', this.baseline()).blocked) {
            return;
        }
        const args: UmlChangeArgs = { elementType: type, elementId: plain.id, action: 'Add', element: copyElement(plain), owner: target };
        if (this.fire(args, 'Changing')) {
            return;
        }
        this.lastOk = true;
        this.execute((s: UmlStateMachineStore) => {
            s.add(type, copyElement(plain), target);
        });
        args.generatedIds = this.generated.slice();
        this.fire(args, 'Changed');
    }

    private normalizeOwner(store: UmlStateMachineStore, owner: UmlStateMachineOwner): UmlStateMachineOwner {
        const result: UmlStateMachineOwner = createOwner(owner && owner.stateId, owner && owner.regionId);
        if (result.regionId && !result.stateId) {
            const parent: UmlStateMachineStoreEntry & { id: string } = store.all().filter((e: UmlStateMachineStoreEntry) =>
                e.type === UmlStateMachineElementType.State && (e.element.regions || []).some(
                    (r: UmlStateRegionModel) => r.id === result.regionId))[0];
            if (parent) {
                result.stateId = parent.id;
            }
        }
        return result;
    }

    // Raises stateMachineElementChange. Returns true when a handler cancelled the change (Changing only).
    private fire(args: UmlChangeArgs, state: 'Changing' | 'Changed'): boolean {
        const full: IUmlStateMachineElementChangeEventArgs = {
            ...args, source: this.context.source, cause: this.context.cause, interaction: this.context.interaction,
            textPart: this.context.textPart, state: state, cancel: false
        } as IUmlStateMachineElementChangeEventArgs;
        this.diagram.triggerEvent(DiagramEvent.stateMachineElementChange, full);
        return state === 'Changing' && full.cancel;
    }

    /**
     * Updates properties of an element: validates, raises the events and redraws what changed as one history group.
     *
     * @param {UmlStateMachineElementType} type - The element type.
     * @param {string} id - The element ID.
     * @param {object} changes - The changed properties.
     * @returns {void}
     * @private
     */
    public update(type: UmlStateMachineElementType, id: string, changes: Partial<UmlStateMachineElement>): void {
        const store: UmlStateMachineStore = this.refresh();
        const entry: UmlStateMachineStoreEntry = store.find(id);
        if (!entry || entry.type !== type) {
            this.validator.report(UmlStateMachineRule.ElementNotFound, type, id, 'Update');
            return;
        }
        if (changes && Object.prototype.hasOwnProperty.call(changes, 'id')) {
            this.validator.report(UmlStateMachineRule.IdImmutable, type, id, 'Update');
            return;
        }
        const newValue: Partial<UmlStateMachineElement> = {};
        const oldValue: Partial<UmlStateMachineElement> = {};
        Object.keys(changes || {}).filter((key: string) => reservedKeys.indexOf(key) === -1).forEach((key: string) => {
            newValue[key as string] = copyValue(changes[key as string]);
            oldValue[key as string] = copyValue(entry.element[key as string]);
        });
        const applyChanges: (s: UmlStateMachineStore) => void = (s: UmlStateMachineStore): void => {
            const target: UmlStateMachineElement = s.find(id).element;
            Object.keys(newValue).forEach((key: string) => {
                if (newValue[key as string] === undefined || newValue[key as string] === null) {
                    delete target[key as string];
                } else {
                    target[key as string] = copyValue(newValue[key as string]);
                }
            });
            s.build();
        };
        applyChanges(store);
        if (this.validator.evaluate(store, this.context.source, 'Update', this.baseline()).blocked) {
            return;
        }
        const args: UmlChangeArgs = { elementType: type, elementId: id, action: 'Update', element: copyElement(store.find(id).element),
            oldValue: oldValue, newValue: newValue, owner: entry.owner };
        if (this.fire(args, 'Changing')) {
            return;
        }
        this.lastOk = true;
        this.execute(applyChanges);
        args.generatedIds = this.generated.slice();
        this.fire(args, 'Changed');
    }

    /**
     * Removes an element with its children and the transitions that would be left without an end.
     *
     * @param {UmlStateMachineElementType} type - The element type.
     * @param {string} id - The element ID.
     * @returns {void}
     * @private
     */
    public remove(type: UmlStateMachineElementType, id: string): void {
        const store: UmlStateMachineStore = this.refresh();
        const entry: UmlStateMachineStoreEntry = store.find(id);
        if (!entry || entry.type !== type) {
            this.validator.report(UmlStateMachineRule.ElementNotFound, type, id, 'Remove');
            return;
        }
        const before: (UmlStateMachineStoreEntry & { id: string })[] = store.all().map(
            (e: UmlStateMachineStoreEntry & { id: string }) => ({ ...e, element: copyElement(e.element) }));
        const removeAll: (s: UmlStateMachineStore) => void = (s: UmlStateMachineStore): void => {
            s.remove(id);
            let found: boolean = true;
            while (found) {
                found = false;
                const dangling: UmlStateMachineStoreEntry & { id: string } = s.all().filter(
                    (e: UmlStateMachineStoreEntry) => e.type === UmlStateMachineElementType.Transition &&
                        e.element.kind !== UmlStateTransitionKind.Internal &&
                        (!s.find(e.element.sourceId) || !s.find(e.element.targetId)))[0];
                if (dangling) {
                    s.remove(dangling.id);
                    found = true;
                }
            }
            // A note keeps no link to a removed element, so the removal does not leave an unresolved note link behind.
            pruneNoteLinks(s);
        };
        removeAll(store);
        if (this.validator.evaluate(store, this.context.source, 'Remove', this.baseline()).blocked) {
            return;
        }
        const removed: (UmlStateMachineStoreEntry & { id: string })[] = before.filter(
            (e: { id: string }) => !store.find(e.id)).sort((a: { id: string }, b: { id: string }) =>
            (a.id === id ? 1 : 0) - (b.id === id ? 1 : 0));
        const argsOf: (e: UmlStateMachineStoreEntry & { id: string }) => UmlChangeArgs = (e: UmlStateMachineStoreEntry & { id: string }):
        UmlChangeArgs => ({ elementType: e.type, elementId: e.id, action: 'Remove', element: e.element, owner: e.owner });
        const main: UmlChangeArgs = argsOf(removed.filter((e: { id: string }) => e.id === id)[0]);
        if (this.fire(main, 'Changing')) {
            return;
        }
        this.lastOk = true;
        this.execute(removeAll);
        const generated: string[] = this.generated.slice();
        removed.forEach((e: UmlStateMachineStoreEntry & { id: string }) => {
            const args: UmlChangeArgs = e.id === id ? main : argsOf(e);
            args.generatedIds = generated;
            this.fire(args, 'Changed');
        });
    }

    /**
     * Returns the module name.
     *
     * @returns {string} The module name.
     * @private
     */
    public getModuleName(): string {
        return 'UmlStateMachine';
    }

    /**
     * Releases the store and the references of the module.
     *
     * @returns {void}
     * @private
     */
    public destroy(): void {
        this.drawRestore = undefined;
        this.store = undefined;
        this.groups = [];
        this.generated = [];
        this.skipped = [];
        this.signatures = {};
        this.validator.raise = undefined;
        this.diagram = undefined;
    }
}
