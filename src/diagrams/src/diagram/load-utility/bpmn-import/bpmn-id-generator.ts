import { BpmnIndex } from './bpmn-index';

/**
 * The target ids of the elements of one import.
 *
 * @private
 */
export interface BpmnTargetIds {
    /** `{ semanticId -> targetId }`, first occurrence only. Generated ids are never in it. */
    idMap: Map<string, string>;
    /** The elements that had no id and received a generated one, in document order. */
    generated: Element[];
    /** Returns the target id of an element, or undefined for an element excluded as a duplicate. */
    targetIdOf(element: Element): string;
}

const PREFIX: string = 'bpmnI_';

/**
 * Assigns the target id of every given element (design 5.6).
 * A source id gets the prefix `bpmnI_` and nothing else changes. An element without an id gets `bpmnI__g<n>`,
 * where `n` starts at 1 in document order and increases while the candidate collides with a prefixed source id
 * or an earlier generated id. The result does not depend on the order in which the elements are passed.
 *
 * @private
 * @param {BpmnIndex} index - The document index.
 * @param {Element[]} elements - The semantic elements that are mapped.
 * @returns {BpmnTargetIds} The target ids.
 */
export function assignBpmnTargetIds(index: BpmnIndex, elements: Element[]): BpmnTargetIds {
    const targets: Map<Element, string> = new Map<Element, string>();
    const idMap: Map<string, string> = new Map<string, string>();
    const taken: Map<string, boolean> = new Map<string, boolean>();
    const ordered: Element[] = elements.slice().sort((a: Element, b: Element) => index.positionOf(a) - index.positionOf(b));
    const idless: Element[] = [];
    ordered.forEach((element: Element) => {
        const id: string = element.getAttribute('id');
        if (!id) {
            idless.push(element);
        } else if (index.elementById(id) === element) {
            targets.set(element, PREFIX + id);
            idMap.set(id, PREFIX + id);
            taken.set(PREFIX + id, true);
        }
    });
    let counter: number = 0;
    idless.forEach((element: Element) => {
        let candidate: string;
        do {
            counter++;
            candidate = PREFIX + '_g' + counter;
        } while (taken.has(candidate) || index.elementById(candidate.substring(PREFIX.length)) !== undefined);
        taken.set(candidate, true);
        targets.set(element, candidate);
    });
    return {
        idMap: idMap,
        generated: idless,
        targetIdOf: (element: Element): string => targets.get(element)
    };
}
