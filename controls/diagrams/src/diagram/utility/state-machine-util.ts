import { UmlStateEventType, UmlStateLabelDisplay, UmlStateBehaviorType, UmlStateType, UmlStateMachineOwner } from '../diagram/state-machine-elements';

/**
 * The parts of a transition or internal transition that make up its label.
 */
export interface UmlStateLabelParts {
    trigger?: string;
    triggers?: string[];
    guard?: string;
    effect?: string;
    eventType?: UmlStateEventType;
    specification?: string;
    labelDisplay?: UmlStateLabelDisplay;
}

/**
 * Returns the trigger part of a label. A Time or Change event with a specification shows the specification.
 *
 * @param {UmlStateLabelParts} t - The transition parts.
 * @returns {string} The trigger text.
 * @private
 */
export function getTriggerText(t: UmlStateLabelParts): string {
    if ((t.eventType === UmlStateEventType.Time || t.eventType === UmlStateEventType.Change) && t.specification) {
        return t.specification;
    }
    return (t.triggers && t.triggers.length ? t.triggers.join(', ') : t.trigger) || '';
}

/**
 * Formats the label of a transition as `trigger [guard] / effect`.
 *
 * @param {UmlStateLabelParts} t - The transition parts.
 * @param {UmlStateLabelDisplay} display - The label display. Pass Full for internal transition lines.
 * @returns {string} The label text. It is empty when the display is None.
 * @private
 */
export function formatTransition(t: UmlStateLabelParts, display?: UmlStateLabelDisplay): string {
    const mode: UmlStateLabelDisplay = display || t.labelDisplay || UmlStateLabelDisplay.Full;
    if (mode === UmlStateLabelDisplay.None) {
        return '';
    }
    const trigger: string = getTriggerText(t);
    const guard: string = t.guard && mode !== UmlStateLabelDisplay.TriggerOnly ? ' [' + t.guard + ']' : '';
    const effect: string = t.effect && mode === UmlStateLabelDisplay.Full ? ' / ' + t.effect : '';
    return (trigger + guard + effect).trim();
}

/**
 * The result of parsing label text.
 */
export interface UmlStateLabelParseResult {
    /** True when the text matches the label grammar. */
    valid: boolean;
    trigger?: string;
    triggers?: string[];
    guard?: string;
    effect?: string;
    specification?: string;
}

/**
 * Parses `trigger, trigger [guard] / effect` label text. Every part is optional.
 *
 * @param {string} text - The label text.
 * @param {UmlStateEventType} eventType - The event type; for Time and Change the trigger part is returned as specification.
 * @returns {UmlStateLabelParseResult} The parsed parts, or `valid` false when the text is rejected.
 * @private
 */
export function parseTransitionLabel(text: string, eventType?: UmlStateEventType): UmlStateLabelParseResult {
    const invalid: UmlStateLabelParseResult = { valid: false };
    const source: string = (text || '').trim();
    const open: number = source.indexOf('[');
    const slash: number = source.indexOf('/');
    const hasGuard: boolean = open > -1 && (slash === -1 || open < slash);
    const end: number = hasGuard ? open : (slash > -1 ? slash : source.length);
    const triggerText: string = source.substring(0, end).trim();
    if (triggerText.indexOf(']') > -1) {
        return invalid;
    }
    let guard: string;
    let rest: string = source.substring(end);
    if (hasGuard) {
        let depth: number = 0;
        let close: number = -1;
        for (let i: number = open; i < source.length; i++) {
            if (source[i as number] === '[') {
                depth++;
            } else if (source[i as number] === ']') {
                depth--;
                if (depth === 0) {
                    close = i;
                    break;
                }
            }
        }
        if (close === -1) {
            return invalid;
        }
        guard = source.substring(open + 1, close).trim();
        rest = source.substring(close + 1).trim();
        if (rest && rest[0] !== '/') {
            return invalid;
        }
    }
    let effect: string;
    if (rest) {
        effect = rest.substring(1).trim();
        // A bracketed group after whitespace at the end of the effect is a guard placed after the effect.
        if (/\s\[[^\]]*\]$/.test(effect)) {
            return invalid;
        }
    }
    const items: string[] = triggerText ? triggerText.split(',').map((item: string) => item.trim()) : [];
    if (items.some((item: string) => !item)) {
        return invalid;
    }
    const result: UmlStateLabelParseResult = { valid: true, guard: guard, effect: effect };
    if (eventType === UmlStateEventType.Time || eventType === UmlStateEventType.Change) {
        result.specification = triggerText;
    } else if (items.length > 1) {
        result.triggers = items;
    } else {
        result.trigger = triggerText;
    }
    return result;
}

/**
 * Builds the generated primitive IDs of a state machine. Every ID is derived from model IDs only.
 *
 * @private
 */
export const umlStateMachineIds: {
    element: (id: string) => string;
    region: (stateId: string, regionId: string) => string;
    separator: (stateId: string, index: number) => string;
    anchor: (noteId: string, elementId: string) => string;
    name: (id: string) => string;
    regionName: (stateId: string, regionId: string) => string;
    behavior: (stateId: string, type: UmlStateBehaviorType) => string;
    internalTransition: (stateId: string, id: string) => string;
} = {
    element: (id: string): string => 'sm_' + id,
    region: (stateId: string, regionId: string): string => 'sm_' + stateId + '_region_' + regionId,
    separator: (stateId: string, index: number): string => 'sm_' + stateId + '_sep_' + index,
    anchor: (noteId: string, elementId: string): string => 'sm_' + noteId + '_anchor_' + elementId,
    name: (id: string): string => 'sm_' + id + '_name',
    regionName: (stateId: string, regionId: string): string => 'sm_' + stateId + '_region_' + regionId + '_name',
    behavior: (stateId: string, type: UmlStateBehaviorType): string => 'sm_' + stateId + '_beh_' + type.toLowerCase(),
    internalTransition: (stateId: string, id: string): string => 'sm_' + stateId + '_it_' + id
};

/**
 * Derives the type of a state from its region count when the type is omitted.
 *
 * @param {UmlStateType} type - The declared type.
 * @param {number} regionCount - The number of regions.
 * @returns {UmlStateType} The declared type, or Simple, Composite or Orthogonal by region count.
 * @private
 */
export function deriveStateType(type: UmlStateType, regionCount: number): UmlStateType {
    if (type) {
        return type;
    }
    return regionCount === 0 ? UmlStateType.Simple : regionCount === 1 ? UmlStateType.Composite : UmlStateType.Orthogonal;
}

/**
 * Builds the accessibility text of a state or pseudostate (EB9).
 *
 * @param {object} vertex - The state or pseudostate model.
 * @param {string} vertex.type - The type.
 * @param {string} vertex.name - The name.
 * @param {object[]} vertex.regions - The regions.
 * @param {boolean} isState - True for a state.
 * @returns {string} The text.
 * @private
 */
export function getVertexDescription(vertex: { type?: string; name?: string; regions?: object[] }, isState: boolean): string {
    if (isState) {
        const type: UmlStateType = deriveStateType(vertex.type as UmlStateType, (vertex.regions || []).length);
        return type === UmlStateType.Final ? 'Final state' : type + ' state ' + (vertex.name || '');
    }
    return vertex.type + ' pseudostate' + (vertex.name ? ' ' + vertex.name : '');
}

/**
 * A rectangle of an element, by its center, for slot placement.
 *
 * @private
 */
export interface UmlStateSlotItem {
    id: string;
    width: number;
    height: number;
    offsetX?: number;
    offsetY?: number;
}

/**
 * Finds free positions for the items without offsets (EB7). Candidates start at (left, top), step right by the default state width
 * plus 20, and wrap to the next row when the item would end more than `wrapWidth` from `left`. The first candidate that
 * does not intersect a placed item is used. Items with offsets keep their position.
 *
 * @param {UmlStateSlotItem[]} items - The items in model order.
 * @param {number} left - The left edge of the area.
 * @param {number} top - The top edge of the area.
 * @param {number} wrapWidth - The width after which a row wraps.
 * @returns {object} The center position of every item without offsets, by ID.
 * @private
 */
export function computeSlots(items: UmlStateSlotItem[], left: number, top: number, wrapWidth: number):
{ [key: string]: { offsetX: number; offsetY: number } } {
    const stepX: number = 120 + 20;
    const stepY: number = 60 + 20;
    const placed: { x: number; y: number; w: number; h: number }[] = [];
    items.filter((i: UmlStateSlotItem) => i.offsetX !== undefined && i.offsetY !== undefined).forEach((i: UmlStateSlotItem) =>
        placed.push({ x: i.offsetX - i.width / 2, y: i.offsetY - i.height / 2, w: i.width, h: i.height }));
    const result: { [key: string]: { offsetX: number; offsetY: number } } = {};
    items.filter((i: UmlStateSlotItem) => i.offsetX === undefined || i.offsetY === undefined).forEach((item: UmlStateSlotItem) => {
        let x: number = left;
        let y: number = top;
        for (let guard: number = 0; guard < 10000; guard++) {
            if (x > left && x + item.width > left + wrapWidth) {
                x = left;
                y += stepY;
            }
            const cx: number = x;
            const cy: number = y;
            const hit: boolean = placed.some((p: { x: number; y: number; w: number; h: number }) =>
                cx < p.x + p.w && cx + item.width > p.x && cy < p.y + p.h && cy + item.height > p.y);
            if (!hit) {
                break;
            }
            x += stepX;
        }
        placed.push({ x: x, y: y, w: item.width, h: item.height });
        result[item.id as string] = { offsetX: x + item.width / 2, offsetY: y + item.height / 2 };
    });
    return result;
}

/**
 * Builds the owner of an element nested in a region, a state or the root.
 *
 * @param {string} stateId - The owning state.
 * @param {string} regionId - The owning region.
 * @returns {UmlStateMachineOwner} The owner; empty for the root.
 * @private
 */
export function createOwner(stateId?: string, regionId?: string): UmlStateMachineOwner {
    const owner: UmlStateMachineOwner = {};
    if (stateId) {
        owner.stateId = stateId;
    }
    if (regionId) {
        owner.regionId = regionId;
    }
    return owner;
}
