import { UmlStateMachineStore, UmlStateMachineStoreEntry, UmlStateMachineViolation,
    UmlStateMachineRuleDefinition } from './state-machine';
import { UmlStateMachineOwner, UmlStateMachineElementType, UmlStateMachineRule as R, UmlStatePseudostateType as P, UmlStateType } from './state-machine-elements';
import { UmlStateTransitionModel } from './state-machine-elements-model';
import { UmlStateTransitionKind } from './state-machine-elements';
import { deriveStateType, getTriggerText } from '../utility/state-machine-util';

const T: typeof UmlStateMachineElementType = UmlStateMachineElementType;

/**
 * Tells whether a transition has a non-empty trigger.
 *
 * @param {UmlStateTransitionModel} t - The transition.
 * @returns {boolean} True when it has a trigger.
 */
function hasTrigger(t: UmlStateTransitionModel): boolean {
    return !!(t.trigger || '').trim() || (t.triggers || []).some((x: string) => !!(x || '').trim());
}

/**
 * Tells whether a transition has a non-empty guard.
 *
 * @param {UmlStateTransitionModel} t - The transition.
 * @returns {boolean} True when it has a guard.
 */
function hasGuard(t: UmlStateTransitionModel): boolean {
    return !!(t.guard || '').trim();
}

/**
 * Tells whether the guard of a transition is `else`.
 *
 * @param {UmlStateTransitionModel} t - The transition.
 * @returns {boolean} True for an else guard.
 */
function isElse(t: UmlStateTransitionModel): boolean {
    return (t.guard || '').trim().toLowerCase() === 'else';
}

/**
 * Lists the transitions of the store.
 *
 * @param {UmlStateMachineStore} store - The store.
 * @returns {UmlStateTransitionModel[]} The transitions.
 */
function transitions(store: UmlStateMachineStore): UmlStateTransitionModel[] {
    return store.all().filter((e: UmlStateMachineStoreEntry) => e.type === T.Transition).map((e: UmlStateMachineStoreEntry) => e.element);
}

/**
 * Lists the pseudostates of one type.
 *
 * @param {UmlStateMachineStore} store - The store.
 * @param {P} type - The pseudostate type.
 * @returns {UmlStateMachineStoreEntry[]} The entries.
 */
function pseudostates(store: UmlStateMachineStore, type: P): UmlStateMachineStoreEntry[] {
    return store.all().filter((e: UmlStateMachineStoreEntry) => e.type === T.Pseudostate && e.element.type === type);
}

/**
 * Lists the transitions that end at a vertex.
 *
 * @param {UmlStateTransitionModel[]} all - The transitions.
 * @param {string} id - The vertex ID.
 * @returns {UmlStateTransitionModel[]} The incoming transitions.
 */
function incoming(all: UmlStateTransitionModel[], id: string): UmlStateTransitionModel[] {
    return all.filter((t: UmlStateTransitionModel) => t.targetId === id);
}

/**
 * Lists the transitions that start at a vertex.
 *
 * @param {UmlStateTransitionModel[]} all - The transitions.
 * @param {string} id - The vertex ID.
 * @returns {UmlStateTransitionModel[]} The outgoing transitions.
 */
function outgoing(all: UmlStateTransitionModel[], id: string): UmlStateTransitionModel[] {
    return all.filter((t: UmlStateTransitionModel) => t.sourceId === id);
}

/**
 * Tells whether an ID belongs to a state.
 *
 * @param {UmlStateMachineStore} store - The store.
 * @param {string} id - The element ID.
 * @returns {boolean} True for a state.
 */
function isStateId(store: UmlStateMachineStore, id: string): boolean {
    const e: UmlStateMachineStoreEntry = store.find(id);
    return !!e && e.type === T.State;
}

/**
 * Builds a violation.
 *
 * @param {R} rule - The broken rule.
 * @param {UmlStateMachineElementType} type - The element type.
 * @param {string} id - The element ID.
 * @param {string[]} related - The related element IDs.
 * @param {string} variant - The message variant.
 * @param {string[]} args - The message arguments.
 * @returns {UmlStateMachineViolation} The violation.
 */
function violation(rule: R, type: UmlStateMachineElementType, id: string, related?: string[], variant?: string,
                   args?: string[]): UmlStateMachineViolation {
    return { rule: rule, elementType: type, elementId: id, relatedElementIds: related, variant: variant, args: args };
}

/**
 * Lists the final states.
 *
 * @param {UmlStateMachineStore} store - The store.
 * @returns {UmlStateMachineStoreEntry[]} The entries.
 */
function finalStates(store: UmlStateMachineStore): UmlStateMachineStoreEntry[] {
    return store.all().filter((e: UmlStateMachineStoreEntry) => e.type === T.State &&
        deriveStateType(e.element.type as UmlStateType, (e.element.regions || []).length) === UmlStateType.Final);
}

/**
 * Returns the pseudostate and transition rules of Phase 1 (step 10) and the overlapping guards rule (step 11).
 *
 * @returns {UmlStateMachineRuleDefinition[]} The rules.
 * @private
 */
export function getPseudostateRules(): UmlStateMachineRuleDefinition[] {
    return [
        {
            rule: R.InitialInvalid, severity: 'Error',
            check: (store: UmlStateMachineStore): UmlStateMachineViolation[] => {
                const all: UmlStateTransitionModel[] = transitions(store);
                const found: UmlStateMachineViolation[] = [];
                const scopes: { [key: string]: string } = {};
                pseudostates(store, P.Initial).forEach((e: UmlStateMachineStoreEntry) => {
                    const id: string = e.element.id;
                    const scope: string = JSON.stringify(e.owner);
                    if (scopes[scope as string]) {
                        found.push(violation(R.InitialInvalid, e.type, id, [scopes[scope as string]]));
                    }
                    scopes[scope as string] = id;
                    const out: UmlStateTransitionModel[] = outgoing(all, id);
                    const labelled: boolean = out.some((t: UmlStateTransitionModel) => hasTrigger(t) || hasGuard(t));
                    if (incoming(all, id).length || out.length > 1 || labelled) {
                        found.push(violation(R.InitialInvalid, e.type, id));
                    }
                });
                return found;
            }
        },
        {
            rule: R.InitialInvalid, severity: 'Error', completeness: true, neverBlocks: true,
            check: (store: UmlStateMachineStore): UmlStateMachineViolation[] => {
                const all: UmlStateTransitionModel[] = transitions(store);
                return pseudostates(store, P.Initial).filter((e: UmlStateMachineStoreEntry) => !outgoing(all, e.element.id).length)
                    .map((e: UmlStateMachineStoreEntry) => violation(R.InitialInvalid, e.type, e.element.id));
            }
        },
        {
            rule: R.FinalOutgoing, severity: 'Error',
            check: (store: UmlStateMachineStore): UmlStateMachineViolation[] => {
                const all: UmlStateTransitionModel[] = transitions(store);
                return finalStates(store).filter((e: UmlStateMachineStoreEntry) => outgoing(all, e.element.id).length > 0)
                    .map((e: UmlStateMachineStoreEntry) => violation(R.FinalOutgoing, e.type, e.element.id));
            }
        },
        {
            rule: R.FinalHasBehavior, severity: 'Error',
            check: (store: UmlStateMachineStore): UmlStateMachineViolation[] =>
                finalStates(store).filter((e: UmlStateMachineStoreEntry) =>
                    (e.element.behaviors || []).length > 0 || (e.element.internalTransitions || []).length > 0)
                    .map((e: UmlStateMachineStoreEntry) => violation(R.FinalHasBehavior, e.type, e.element.id))
        },
        {
            rule: R.TerminateOutgoing, severity: 'Error',
            check: (store: UmlStateMachineStore): UmlStateMachineViolation[] => {
                const all: UmlStateTransitionModel[] = transitions(store);
                return pseudostates(store, P.Terminate).filter((e: UmlStateMachineStoreEntry) => outgoing(all, e.element.id).length > 0)
                    .map((e: UmlStateMachineStoreEntry) => violation(R.TerminateOutgoing, e.type, e.element.id));
            }
        },
        {
            rule: R.ChoiceInvalid, severity: 'Error', completeness: true, neverBlocks: true,
            check: (store: UmlStateMachineStore): UmlStateMachineViolation[] => {
                const all: UmlStateTransitionModel[] = transitions(store);
                return pseudostates(store, P.Choice).filter((e: UmlStateMachineStoreEntry) =>
                    !incoming(all, e.element.id).length || !outgoing(all, e.element.id).length)
                    .map((e: UmlStateMachineStoreEntry) => violation(R.ChoiceInvalid, e.type, e.element.id));
            }
        },
        {
            rule: R.ChoiceElseCount, severity: 'Error',
            check: (store: UmlStateMachineStore): UmlStateMachineViolation[] => {
                const all: UmlStateTransitionModel[] = transitions(store);
                return pseudostates(store, P.Choice).filter((e: UmlStateMachineStoreEntry) =>
                    outgoing(all, e.element.id).filter(isElse).length > 1)
                    .map((e: UmlStateMachineStoreEntry) => violation(R.ChoiceElseCount, e.type, e.element.id));
            }
        },
        {
            rule: R.ChoiceGuardMissing, severity: 'Warning', neverBlocks: true,
            check: (store: UmlStateMachineStore): UmlStateMachineViolation[] => {
                const all: UmlStateTransitionModel[] = transitions(store);
                const found: UmlStateMachineViolation[] = [];
                pseudostates(store, P.Choice).forEach((e: UmlStateMachineStoreEntry) => {
                    outgoing(all, e.element.id).filter((t: UmlStateTransitionModel) => !hasGuard(t)).forEach((t: UmlStateTransitionModel) =>
                        found.push(violation(R.ChoiceGuardMissing, T.Transition, t.id, [e.element.id])));
                });
                return found;
            }
        },
        {
            rule: R.JunctionInvalid, severity: 'Error', completeness: true, neverBlocks: true,
            check: (store: UmlStateMachineStore): UmlStateMachineViolation[] => {
                const all: UmlStateTransitionModel[] = transitions(store);
                return pseudostates(store, P.Junction).filter((e: UmlStateMachineStoreEntry) =>
                    !incoming(all, e.element.id).length || !outgoing(all, e.element.id).length)
                    .map((e: UmlStateMachineStoreEntry) => violation(R.JunctionInvalid, e.type, e.element.id));
            }
        },
        {
            rule: R.ForkInvalid, severity: 'Error',
            check: (store: UmlStateMachineStore): UmlStateMachineViolation[] => {
                const all: UmlStateTransitionModel[] = transitions(store);
                const found: UmlStateMachineViolation[] = [];
                pseudostates(store, P.Fork).forEach((e: UmlStateMachineStoreEntry) => {
                    const id: string = e.element.id;
                    if (incoming(all, id).length > 1) {
                        found.push(violation(R.ForkInvalid, e.type, id, undefined, 'Incoming'));
                    }
                    outgoing(all, id).forEach((t: UmlStateTransitionModel) => {
                        if (!isStateId(store, t.targetId)) {
                            found.push(violation(R.ForkInvalid, T.Transition, t.id, [id], 'Target'));
                        } else if (hasTrigger(t) || hasGuard(t)) {
                            found.push(violation(R.ForkInvalid, T.Transition, t.id, [id], 'Label'));
                        }
                    });
                });
                return found;
            }
        },
        {
            rule: R.ForkInvalid, severity: 'Error', completeness: true, neverBlocks: true,
            check: (store: UmlStateMachineStore): UmlStateMachineViolation[] => {
                const all: UmlStateTransitionModel[] = transitions(store);
                return pseudostates(store, P.Fork).filter((e: UmlStateMachineStoreEntry) =>
                    incoming(all, e.element.id).length < 1 || outgoing(all, e.element.id).length < 2)
                    .map((e: UmlStateMachineStoreEntry) => violation(R.ForkInvalid, e.type, e.element.id));
            }
        },
        {
            rule: R.JoinInvalid, severity: 'Error',
            check: (store: UmlStateMachineStore): UmlStateMachineViolation[] => {
                const all: UmlStateTransitionModel[] = transitions(store);
                const found: UmlStateMachineViolation[] = [];
                pseudostates(store, P.Join).forEach((e: UmlStateMachineStoreEntry) => {
                    const id: string = e.element.id;
                    const out: UmlStateTransitionModel[] = outgoing(all, id);
                    if (out.length > 1) {
                        found.push(violation(R.JoinInvalid, e.type, id, undefined, 'Outgoing'));
                    }
                    out.filter(hasTrigger).forEach((t: UmlStateTransitionModel) =>
                        found.push(violation(R.JoinInvalid, T.Transition, t.id, [id], 'Trigger')));
                    incoming(all, id).forEach((t: UmlStateTransitionModel) => {
                        if (!isStateId(store, t.sourceId) || hasTrigger(t) || hasGuard(t)) {
                            found.push(violation(R.JoinInvalid, T.Transition, t.id, [id], 'Source'));
                        }
                    });
                });
                return found;
            }
        },
        {
            rule: R.JoinInvalid, severity: 'Error', completeness: true, neverBlocks: true,
            check: (store: UmlStateMachineStore): UmlStateMachineViolation[] => {
                const all: UmlStateTransitionModel[] = transitions(store);
                return pseudostates(store, P.Join).filter((e: UmlStateMachineStoreEntry) =>
                    incoming(all, e.element.id).length < 2 || outgoing(all, e.element.id).length < 1)
                    .map((e: UmlStateMachineStoreEntry) => violation(R.JoinInvalid, e.type, e.element.id));
            }
        },
        {
            rule: R.PseudostateTrigger, severity: 'Error',
            check: (store: UmlStateMachineStore): UmlStateMachineViolation[] => {
                const all: UmlStateTransitionModel[] = transitions(store);
                const found: UmlStateMachineViolation[] = [];
                [P.Choice, P.Junction].forEach((type: P) => pseudostates(store, type).forEach((e: UmlStateMachineStoreEntry) =>
                    outgoing(all, e.element.id).filter(hasTrigger).forEach((t: UmlStateTransitionModel) =>
                        found.push(violation(R.PseudostateTrigger, T.Transition, t.id, [e.element.id])))));
                return found;
            }
        },
        {
            rule: R.LabelParse, severity: 'Error',
            check: (store: UmlStateMachineStore): UmlStateMachineViolation[] => {
                const unreadable: (t: UmlStateTransitionModel) => boolean = (t: UmlStateTransitionModel): boolean =>
                    [getTriggerText(t)].concat(t.triggers || []).some((x: string) => /[[\]/]/.test(x || ''));
                return transitions(store).filter(unreadable).map((t: UmlStateTransitionModel) =>
                    violation(R.LabelParse, T.Transition, t.id, undefined, undefined, [getTriggerText(t)]));
            }
        },
        {
            rule: R.OverlappingGuards, severity: 'Warning', neverBlocks: true,
            check: (store: UmlStateMachineStore): UmlStateMachineViolation[] => {
                const all: UmlStateTransitionModel[] = transitions(store);
                const found: UmlStateMachineViolation[] = [];
                const triggerKey: (t: UmlStateTransitionModel) => string = (t: UmlStateTransitionModel): string =>
                    (t.triggers && t.triggers.length ? t.triggers : (t.trigger ? [t.trigger] : []))
                        .map((x: string) => x.trim()).sort().join('\u0000');
                // The outgoing transitions of a fork all fire together, so they are not alternatives.
                const forks: string[] = pseudostates(store, P.Fork).map((e: UmlStateMachineStoreEntry) => e.element.id);
                // Only transitions with the same source and trigger set can overlap, so pairs are formed inside those groups.
                const groups: { [key: string]: UmlStateTransitionModel[] } = {};
                const order: string[] = [];
                all.forEach((t: UmlStateTransitionModel) => {
                    if (forks.indexOf(t.sourceId) > -1) {
                        return;
                    }
                    const key: string = t.sourceId + '\u0001' + triggerKey(t);
                    if (!groups[key as string]) {
                        groups[key as string] = [];
                        order.push(key);
                    }
                    groups[key as string].push(t);
                });
                order.forEach((key: string) => {
                    const list: UmlStateTransitionModel[] = groups[key as string];
                    for (let i: number = 0; i < list.length; i++) {
                        for (let j: number = i + 1; j < list.length; j++) {
                            const a: UmlStateTransitionModel = list[i as number];
                            const b: UmlStateTransitionModel = list[j as number];
                            if (a.id === b.id || isElse(a) || isElse(b)) {
                                continue;
                            }
                            if (!hasGuard(a) || !hasGuard(b) || a.guard.trim() === b.guard.trim()) {
                                found.push(violation(R.OverlappingGuards, T.Transition, a.id, [b.id]));
                            }
                        }
                    }
                });
                return found;
            }
        }
    ];
}

interface UmlRegionRef {
    stateId: string;
    regionId: string;
}

/**
 * Lists the regions that contain a vertex, from the innermost to the outermost.
 *
 * @param {UmlStateMachineStore} store - The store.
 * @param {string} id - The vertex ID.
 * @returns {UmlRegionRef[]} The regions.
 */
function regionChain(store: UmlStateMachineStore, id: string): UmlRegionRef[] {
    const chain: UmlRegionRef[] = [];
    let entry: UmlStateMachineStoreEntry = store.find(id);
    let guard: number = 0;
    while (entry && entry.owner.stateId && guard++ < 100) {
        if (entry.owner.regionId) {
            chain.push({ stateId: entry.owner.stateId, regionId: entry.owner.regionId });
        }
        entry = store.find(entry.owner.stateId);
    }
    return chain;
}

/**
 * True when a state is nested, at any depth, in another state.
 *
 * @param {UmlStateMachineStore} store - The model index.
 * @param {string} id - The state to test.
 * @param {string} ancestorId - The possible ancestor.
 * @returns {boolean} True when `id` is inside `ancestorId`.
 * @private
 */
export function isNestedIn(store: UmlStateMachineStore, id: string, ancestorId: string): boolean {
    return regionChain(store, id).some((r: UmlRegionRef) => r.stateId === ancestorId);
}

/**
 * Returns the owner a transition belongs to: the innermost region that holds both ends, or the root.
 *
 * @param {UmlStateMachineStore} store - The model index.
 * @param {string} sourceId - The source vertex.
 * @param {string} targetId - The target vertex.
 * @returns {UmlStateMachineOwner} The owner.
 * @private
 */
export function commonOwner(store: UmlStateMachineStore, sourceId: string, targetId: string): UmlStateMachineOwner {
    const a: UmlRegionRef[] = regionChain(store, sourceId).reverse();
    const b: UmlRegionRef[] = regionChain(store, targetId).reverse();
    let owner: UmlStateMachineOwner = {};
    for (let i: number = 0; i < Math.min(a.length, b.length) && a[i as number].stateId === b[i as number].stateId &&
        a[i as number].regionId === b[i as number].regionId; i++) {
        owner = { stateId: a[i as number].stateId, regionId: a[i as number].regionId };
    }
    return owner;
}

/**
 * Tells whether the vertex is the state or is nested in it, in a region or as one of its connection points.
 *
 * @param {UmlStateMachineStore} store - The store.
 * @param {string} vertexId - The vertex ID.
 * @param {string} stateId - The state ID.
 * @returns {boolean} True when inside.
 */
function isInside(store: UmlStateMachineStore, vertexId: string, stateId: string): boolean {
    const entry: UmlStateMachineStoreEntry = store.find(vertexId);
    return !!entry && (vertexId === stateId || regionChain(store, vertexId).some((r: UmlRegionRef) => r.stateId === stateId) ||
        entry.owner.stateId === stateId);
}

/**
 * Tells whether an ID belongs to a fork or join.
 *
 * @param {UmlStateMachineStore} store - The store.
 * @param {string} id - The element ID.
 * @returns {boolean} True for a bar.
 */
function isBar(store: UmlStateMachineStore, id: string): boolean {
    const e: UmlStateMachineStoreEntry = store.find(id);
    return !!e && e.type === T.Pseudostate && (e.element.type === P.Fork || e.element.type === P.Join);
}

/**
 * Finds the first state whose regions two vertices enter differently.
 *
 * @param {UmlStateMachineStore} store - The store.
 * @param {string} a - The first vertex ID.
 * @param {string} b - The second vertex ID.
 * @returns {string} The state ID, or undefined.
 */
function crossingState(store: UmlStateMachineStore, a: string, b: string): string {
    const chainB: UmlRegionRef[] = regionChain(store, b);
    for (const ref of regionChain(store, a)) {
        const other: UmlRegionRef = chainB.filter((r: UmlRegionRef) => r.stateId === ref.stateId)[0];
        if (other && other.regionId !== ref.regionId) {
            return ref.stateId;
        }
    }
    return undefined;
}

/**
 * Tells whether an entry is a history pseudostate.
 *
 * @param {UmlStateMachineStoreEntry} e - The entry.
 * @returns {boolean} True for a history pseudostate.
 */
function isHistory(e: UmlStateMachineStoreEntry): boolean {
    return e.type === T.Pseudostate && (e.element.type === P.ShallowHistory || e.element.type === P.DeepHistory);
}

/**
 * Tells whether an entry is an entry or exit point.
 *
 * @param {UmlStateMachineStoreEntry} e - The entry.
 * @returns {boolean} True for a connection point.
 */
function isPoint(e: UmlStateMachineStoreEntry): boolean {
    return e.type === T.Pseudostate && (e.element.type === P.EntryPoint || e.element.type === P.ExitPoint);
}

/**
 * Tells whether an entry is an orthogonal state.
 *
 * @param {UmlStateMachineStoreEntry} e - The entry.
 * @returns {boolean} True for an orthogonal state.
 */
function isOrthogonal(e: UmlStateMachineStoreEntry): boolean {
    return deriveStateType(e.element.type as UmlStateType, (e.element.regions || []).length) === UmlStateType.Orthogonal;
}

/**
 * Returns the rules of regions, history, entry and exit points, internal transitions and submachines.
 *
 * @returns {UmlStateMachineRuleDefinition[]} The rules.
 * @private
 */
export function getRegionRules(): UmlStateMachineRuleDefinition[] {
    const of: (store: UmlStateMachineStore, type: UmlStateMachineElementType) => UmlStateMachineStoreEntry[] =
        (store: UmlStateMachineStore, type: UmlStateMachineElementType): UmlStateMachineStoreEntry[] =>
            store.all().filter((e: UmlStateMachineStoreEntry) => e.type === type);
    return [
        {
            rule: R.ChildOffsetMissing, severity: 'Warning', completeness: true, neverBlocks: true,
            check: (store: UmlStateMachineStore): UmlStateMachineViolation[] =>
                store.all().filter((e: UmlStateMachineStoreEntry) => (e.type === T.State || e.type === T.Pseudostate) &&
                    e.owner.regionId && (e.element.offsetX === undefined || e.element.offsetY === undefined))
                    .map((e: UmlStateMachineStoreEntry) => violation(R.ChildOffsetMissing, e.type, e.element.id))
        },
        {
            rule: R.InvalidInternalTransition, severity: 'Error',
            check: (store: UmlStateMachineStore): UmlStateMachineViolation[] => {
                const found: UmlStateMachineViolation[] = [];
                of(store, T.Transition).forEach((e: UmlStateMachineStoreEntry) => {
                    const t: UmlStateTransitionModel = e.element;
                    const source: UmlStateMachineStoreEntry = store.find(t.sourceId);
                    if (t.kind === UmlStateTransitionKind.Local) {
                        const composite: boolean = !!source && source.type === T.State &&
                            (source.element.regions || []).length > 0;
                        if (!composite || !isInside(store, t.targetId, t.sourceId) || t.targetId === t.sourceId) {
                            found.push(violation(R.InvalidInternalTransition, T.Transition, t.id, [t.sourceId, t.targetId], 'Local'));
                        }
                    } else if (t.kind === UmlStateTransitionKind.Internal && (t.sourceId !== t.targetId || !isStateId(store, t.sourceId))) {
                        found.push(violation(R.InvalidInternalTransition, T.Transition, t.id, [t.sourceId, t.targetId], 'Internal'));
                    }
                });
                return found;
            }
        },
        {
            rule: R.CrossRegionTransition, severity: 'Error',
            check: (store: UmlStateMachineStore): UmlStateMachineViolation[] =>
                of(store, T.Transition).filter((e: UmlStateMachineStoreEntry) => !isBar(store, e.element.sourceId) &&
                    !isBar(store, e.element.targetId) && !!crossingState(store, e.element.sourceId, e.element.targetId))
                    .map((e: UmlStateMachineStoreEntry) => violation(R.CrossRegionTransition, T.Transition, e.element.id,
                                                                     [e.element.sourceId, e.element.targetId]))
        },
        {
            rule: R.ForkSameRegion, severity: 'Error',
            check: (store: UmlStateMachineStore): UmlStateMachineViolation[] => {
                const all: UmlStateTransitionModel[] = transitions(store);
                const found: UmlStateMachineViolation[] = [];
                pseudostates(store, P.Fork).forEach((e: UmlStateMachineStoreEntry) => {
                    const seen: { [key: string]: string } = {};
                    outgoing(all, e.element.id).forEach((t: UmlStateTransitionModel) => {
                        regionChain(store, t.targetId).filter((r: UmlRegionRef) => isOrthogonal(store.find(r.stateId))).forEach(
                            (r: UmlRegionRef) => {
                                const key: string = r.stateId + '/' + r.regionId;
                                if (seen[key as string]) {
                                    found.push(violation(R.ForkSameRegion, T.Transition, t.id, [e.element.id, seen[key as string]]));
                                }
                                seen[key as string] = t.id;
                            });
                    });
                });
                return found;
            }
        },
        {
            rule: R.JoinSameRegion, severity: 'Error',
            check: (store: UmlStateMachineStore): UmlStateMachineViolation[] => {
                const all: UmlStateTransitionModel[] = transitions(store);
                const found: UmlStateMachineViolation[] = [];
                pseudostates(store, P.Join).forEach((e: UmlStateMachineStoreEntry) => {
                    const seen: { [key: string]: string } = {};
                    incoming(all, e.element.id).forEach((t: UmlStateTransitionModel) => {
                        regionChain(store, t.sourceId).filter((r: UmlRegionRef) => isOrthogonal(store.find(r.stateId))).forEach(
                            (r: UmlRegionRef) => {
                                const key: string = r.stateId + '/' + r.regionId;
                                if (seen[key as string]) {
                                    found.push(violation(R.JoinSameRegion, T.Transition, t.id, [e.element.id, seen[key as string]]));
                                }
                                seen[key as string] = t.id;
                            });
                    });
                });
                return found;
            }
        },
        {
            rule: R.HistoryOwner, severity: 'Error',
            check: (store: UmlStateMachineStore): UmlStateMachineViolation[] =>
                store.all().filter((e: UmlStateMachineStoreEntry) => isHistory(e) && !e.owner.regionId)
                    .map((e: UmlStateMachineStoreEntry) => violation(R.HistoryOwner, e.type, e.element.id))
        },
        {
            rule: R.HistoryDuplicate, severity: 'Error',
            check: (store: UmlStateMachineStore): UmlStateMachineViolation[] => {
                const found: UmlStateMachineViolation[] = [];
                const seen: { [key: string]: string } = {};
                store.all().filter(isHistory).forEach((e: UmlStateMachineStoreEntry) => {
                    const key: string = JSON.stringify(e.owner) + e.element.type;
                    if (seen[key as string]) {
                        found.push(violation(R.HistoryDuplicate, e.type, e.element.id, [seen[key as string]]));
                    }
                    seen[key as string] = e.element.id;
                });
                return found;
            }
        },
        {
            rule: R.HistoryOutgoing, severity: 'Error',
            check: (store: UmlStateMachineStore): UmlStateMachineViolation[] => {
                const all: UmlStateTransitionModel[] = transitions(store);
                const found: UmlStateMachineViolation[] = [];
                store.all().filter(isHistory).forEach((e: UmlStateMachineStoreEntry) => {
                    const out: UmlStateTransitionModel[] = outgoing(all, e.element.id);
                    out.forEach((t: UmlStateTransitionModel, index: number) => {
                        const target: UmlStateMachineStoreEntry = store.find(t.targetId);
                        if (index > 0) {
                            found.push(violation(R.HistoryOutgoing, T.Transition, t.id, [e.element.id], 'Count'));
                        } else if (target && JSON.stringify(target.owner) !== JSON.stringify(e.owner)) {
                            found.push(violation(R.HistoryOutgoing, T.Transition, t.id, [e.element.id], 'Region'));
                        }
                        if (hasTrigger(t)) {
                            found.push(violation(R.PseudostateTrigger, T.Transition, t.id, [e.element.id]));
                        }
                    });
                });
                return found;
            }
        },
        {
            rule: R.ConnectionPointOwner, severity: 'Error',
            check: (store: UmlStateMachineStore): UmlStateMachineViolation[] =>
                store.all().filter((e: UmlStateMachineStoreEntry) => isPoint(e)).filter((e: UmlStateMachineStoreEntry) => {
                    const owner: UmlStateMachineStoreEntry = e.owner.stateId && !e.owner.regionId ? store.find(e.owner.stateId) : undefined;
                    const type: UmlStateType = owner && deriveStateType(
                        owner.element.type as UmlStateType, (owner.element.regions || []).length);
                    return !owner || [UmlStateType.Composite, UmlStateType.Orthogonal, UmlStateType.Submachine].indexOf(type) === -1;
                }).map((e: UmlStateMachineStoreEntry) => violation(R.ConnectionPointOwner, e.type, e.element.id))
        },
        {
            rule: R.ConnectionPointDirection, severity: 'Error',
            check: (store: UmlStateMachineStore): UmlStateMachineViolation[] => {
                const all: UmlStateTransitionModel[] = transitions(store);
                const found: UmlStateMachineViolation[] = [];
                store.all().filter(isPoint).forEach((e: UmlStateMachineStoreEntry) => {
                    const owner: string = e.owner.stateId;
                    const ownerEntry: UmlStateMachineStoreEntry = owner && store.find(owner);
                    if (!ownerEntry || ownerEntry.type !== T.State) {
                        return;
                    }
                    const entryPoint: boolean = e.element.type === P.EntryPoint;
                    const sub: boolean = ownerEntry.element.type === UmlStateType.Submachine;
                    const bad: (t: UmlStateTransitionModel, variant: string) => void =
                        (t: UmlStateTransitionModel, variant: string): void => {
                            found.push(violation(R.ConnectionPointDirection, T.Transition, t.id, [e.element.id], variant));
                        };
                    incoming(all, e.element.id).forEach((t: UmlStateTransitionModel) => {
                        const inside: boolean = isInside(store, t.sourceId, owner) && t.sourceId !== e.element.id;
                        if (entryPoint ? inside : (!inside || sub)) {
                            bad(t, entryPoint ? 'EntryIncoming' : 'ExitIncoming');
                        }
                    });
                    const regions: { [key: string]: string } = {};
                    outgoing(all, e.element.id).forEach((t: UmlStateTransitionModel) => {
                        const inside: boolean = isInside(store, t.targetId, owner);
                        if (entryPoint ? (!inside || sub) : inside) {
                            bad(t, entryPoint ? 'EntryOutgoing' : 'ExitOutgoing');
                        } else if (entryPoint) {
                            const target: UmlStateMachineStoreEntry = store.find(t.targetId);
                            const region: string = target && JSON.stringify(target.owner);
                            if (regions[region as string]) {
                                bad(t, 'EntryRegion');
                            }
                            regions[region as string] = t.id;
                        }
                        if (hasTrigger(t)) {
                            found.push(violation(R.PseudostateTrigger, T.Transition, t.id, [e.element.id]));
                        }
                    });
                });
                return found;
            }
        },
        {
            rule: R.SubmachineHasRegions, severity: 'Error',
            check: (store: UmlStateMachineStore): UmlStateMachineViolation[] =>
                of(store, T.State).filter((e: UmlStateMachineStoreEntry) => e.element.type === UmlStateType.Submachine &&
                    (e.element.regions || []).length > 0).map((e: UmlStateMachineStoreEntry) =>
                    violation(R.SubmachineHasRegions, e.type, e.element.id))
        },
        {
            rule: R.SubmachineUnresolved, severity: 'Error', completeness: true, neverBlocks: true,
            check: (store: UmlStateMachineStore): UmlStateMachineViolation[] =>
                of(store, T.State).filter((e: UmlStateMachineStoreEntry) => e.element.type === UmlStateType.Submachine &&
                    store.submachineIds.indexOf(e.element.submachineId) === -1)
                    .map((e: UmlStateMachineStoreEntry) => violation(R.SubmachineUnresolved, e.type, e.element.id, undefined, undefined,
                                                                     [e.element.submachineId || '']))
        }
    ];
}
