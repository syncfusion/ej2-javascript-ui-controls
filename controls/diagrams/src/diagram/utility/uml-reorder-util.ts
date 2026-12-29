/**
 * UML member reordering utilities.
 *
 * Reorders attributes, methods and enumeration members inside one compartment of a UML classifier.
 * The model collection, `children`, `wrapper.children`, own separators and `umlIndex` are kept in sync.
 */
import { Node } from '../objects/node';
import { NodeModel, UmlClassifierShapeModel } from '../objects/node-model';
import { ShapeStyleModel } from '../core/appearance-model';
import { Diagram } from '../diagram';
import { HistoryEntry } from '../diagram/history';
import { StackEntryObject } from '../objects/interface/IElement';
import { Size } from '../primitives/size';
import { Rect } from '../primitives/rect';
import { NodeConstraints } from '../enum/enum';
import { randomId } from './base-util';
import { DiagramElement } from '../core/elements/diagram-element';

/** @private */
export type UmlMemberKind = 'attributes' | 'methods' | 'members';

/** @private */
export interface UmlSeparatorSnapshot {
    /** Id of the row that owned the separator. */
    rowId: string;
    isSeparator: boolean;
    separatorStyle: ShapeStyleModel;
    separatorId: string;
}

/** @private */
export interface UmlReorderUnit {
    rowId: string;
    separatorId: string;
}

const SUFFIXES: { [key: string]: UmlMemberKind } = {
    '_umlProperty': 'attributes', '_umlMethods': 'methods', '_umlMember': 'members'
};

interface UmlSeparatorModel { isSeparator: boolean; separatorStyle: ShapeStyleModel; }

/**
 * Returns the kind of a UML member row, or undefined when the id carries no kind suffix.
 *
 * @param {string} id - row id.
 * @returns {UmlMemberKind} kind.
 * @private
 */
export function getUmlMemberKind(id: string): UmlMemberKind {
    if (!id) {
        return undefined;
    }
    const keys: string[] = Object.keys(SUFFIXES);
    for (let i: number = 0; i < keys.length; i++) {
        const suffix: string = keys[parseInt(i.toString(), 10)];
        if (id.length > suffix.length && id.lastIndexOf(suffix) === id.length - suffix.length) {
            return SUFFIXES[`${suffix}`];
        }
    }
    return undefined;
}

/**
 * Whether the node is an attribute, method or enumeration member row of a Stack UML classifier.
 *
 * @param {NodeModel} node - node to test.
 * @param {Diagram} diagram - diagram.
 * @returns {boolean} result.
 * @private
 */
export function isUmlMember(node: NodeModel, diagram: Diagram): boolean {
    if (!node || !(node as Node).parentId || !diagram || !getUmlMemberKind(node.id)) {
        return false;
    }
    const parent: Node = diagram.nameTable[(node as Node).parentId];
    return !!parent && !!parent.shape && parent.shape.type === 'UmlClassifier' && !!parent.container &&
        parent.container.type === 'Stack';
}

/**
 * Returns the collection of the classifier's own shape for the kind.
 *
 * @param {NodeModel} parent - classifier node.
 * @param {UmlMemberKind} kind - member kind.
 * @returns {UmlSeparatorModel[]} collection.
 * @private
 */
export function getUmlModelCollection(parent: NodeModel, kind: UmlMemberKind): UmlSeparatorModel[] {
    const shape: UmlClassifierShapeModel = parent.shape as UmlClassifierShapeModel;
    let own: any;
    if (shape.classifier === 'Class') {
        own = shape.classShape;
    } else if (shape.classifier === 'Interface') {
        own = shape.interfaceShape;
    } else if (shape.classifier === 'Enumeration') {
        own = shape.enumerationShape;
    }
    return own ? own[`${kind}`] : undefined;
}

/**
 * Whether the id is a live row of the kind.
 *
 * @param {Diagram} diagram - diagram.
 * @param {string} id - row id.
 * @param {UmlMemberKind} kind - member kind.
 * @returns {boolean} result.
 */
function isRowOfKind(diagram: Diagram, id: string, kind: UmlMemberKind): boolean {
    return getUmlMemberKind(id) === kind && !!diagram.nameTable[`${id}`];
}

/**
 * Builds the compartment units (row plus its own separator) of one kind, in order.
 * Returns undefined when the compartment fails the compartment check (D9).
 *
 * @param {Node} parent - classifier node.
 * @param {UmlMemberKind} kind - member kind.
 * @param {Diagram} diagram - diagram.
 * @returns {UmlReorderUnit[]} units.
 * @private
 */
export function getUmlCompartment(parent: Node, kind: UmlMemberKind, diagram: Diagram): UmlReorderUnit[] {
    if (!parent || !parent.children || !parent.wrapper || !parent.wrapper.children || parent.shape.type !== 'UmlClassifier' ||
        !parent.container || parent.container.type !== 'Stack') {
        return undefined;
    }
    const collection: UmlSeparatorModel[] = getUmlModelCollection(parent, kind);
    if (!collection) {
        return undefined;
    }
    const children: string[] = parent.children;
    const units: UmlReorderUnit[] = [];
    for (let i: number = 0; i < children.length; i++) {
        if (isRowOfKind(diagram, children[parseInt(i.toString(), 10)], kind)) {
            const unit: UmlReorderUnit = { rowId: children[parseInt(i.toString(), 10)], separatorId: '' };
            const next: string = children[i + 1];
            if (next && next.indexOf('_path') === next.length - 5 && isRowOfKind(diagram, children[i + 2], kind)) {
                unit.separatorId = next;
                i++;
            }
            units.push(unit);
        }
    }
    if (units.length !== collection.length) {
        return undefined;
    }
    // rows must be contiguous in children and appear in the same order in wrapper.children
    const first: number = children.indexOf(units[0] ? units[0].rowId : '');
    if (first < 0) {
        return undefined;
    }
    let cursor: number = first;
    for (let k: number = 0; k < units.length; k++) {
        const unit: UmlReorderUnit = units[parseInt(k.toString(), 10)];
        if (children[parseInt(cursor.toString(), 10)] !== unit.rowId) {
            return undefined;
        }
        cursor++;
        if (unit.separatorId) {
            if (children[parseInt(cursor.toString(), 10)] !== unit.separatorId) {
                return undefined;
            }
            cursor++;
        }
        const hasSeparator: boolean = !!unit.separatorId;
        const flagged: boolean = !!collection[parseInt(k.toString(), 10)].isSeparator;
        if (hasSeparator !== (flagged && k < units.length - 1)) {
            return undefined;
        }
    }
    let wrapperCursor: number = -1;
    for (let k: number = 0; k < units.length; k++) {
        const unit: UmlReorderUnit = units[parseInt(k.toString(), 10)];
        const ids: string[] = unit.separatorId ? [unit.rowId, unit.separatorId] : [unit.rowId];
        for (let m: number = 0; m < ids.length; m++) {
            const wrapper: DiagramElement = diagram.nameTable[ids[parseInt(m.toString(), 10)]].wrapper;
            const position: number = parent.wrapper.children.indexOf(wrapper);
            if (position < 0 || (wrapperCursor >= 0 && position !== wrapperCursor + 1)) {
                return undefined;
            }
            wrapperCursor = position;
        }
    }
    return units;
}

/**
 * Validates source and target and returns their positions in the compartment.
 *
 * @param {NodeModel} source - dragged row.
 * @param {NodeModel} target - row under the pointer.
 * @param {Diagram} diagram - diagram.
 * @returns {object} indices, or undefined when the pair is invalid.
 * @private
 */
export function validateUmlCompartment(
    source: NodeModel, target: NodeModel, diagram: Diagram): { parent: Node, kind: UmlMemberKind, from: number, targetIndex: number } {
    if (!source || !target || source.id === undefined || !isUmlMember(source, diagram) || !isUmlMember(target, diagram) ||
        (source as Node).parentId !== (target as Node).parentId) {
        return undefined;
    }
    const kind: UmlMemberKind = getUmlMemberKind(source.id);
    if (kind !== getUmlMemberKind(target.id)) {
        return undefined;
    }
    const parent: Node = diagram.nameTable[(source as Node).parentId];
    const units: UmlReorderUnit[] = getUmlCompartment(parent, kind, diagram);
    if (!units) {
        return undefined;
    }
    const from: number = units.map((u: UmlReorderUnit) => u.rowId).indexOf(source.id);
    const targetIndex: number = units.map((u: UmlReorderUnit) => u.rowId).indexOf(target.id);
    if (from < 0 || targetIndex < 0) {
        return undefined;
    }
    return { parent: parent, kind: kind, from: from, targetIndex: targetIndex };
}

/**
 * Calculates the final index of the moved row. Upper half of the target means before it; lower half and centre mean after it.
 *
 * @param {number} from - current index.
 * @param {number} targetIndex - index of the target row.
 * @param {NodeModel} target - target row.
 * @param {number} cursorY - pointer y.
 * @returns {number} final index.
 * @private
 */
export function calculateUmlDropIndex(from: number, targetIndex: number, target: NodeModel, cursorY: number): number {
    const bounds: Rect = (target as Node).wrapper.bounds;
    const gap: number = cursorY < bounds.y + bounds.height / 2 ? targetIndex : targetIndex + 1;
    return gap > from ? gap - 1 : gap;
}

/**
 * Tells whether a drop from the pointer position would change the order (used by the indicator).
 *
 * @param {NodeModel} source - dragged row.
 * @param {NodeModel} target - row under the pointer.
 * @param {number} cursorY - pointer y.
 * @param {Diagram} diagram - diagram.
 * @returns {boolean} result.
 * @private
 */
export function validateUmlReorder(source: NodeModel, target: NodeModel, cursorY: number, diagram: Diagram): boolean {
    const info: { from: number, targetIndex: number } = validateUmlCompartment(source, target, diagram);
    return !!info && calculateUmlDropIndex(info.from, info.targetIndex, target, cursorY || 0) !== info.from;
}

/**
 * Removes a node without events or history.
 *
 * @param {Diagram} diagram - diagram.
 * @param {Node} parent - classifier node.
 * @param {string} id - node id.
 * @returns {void}
 */
function removeNodeSilently(diagram: Diagram, parent: Node, id: string): void {
    const node: Node = diagram.nameTable[`${id}`];
    if (!node) {
        return;
    }
    const childIndex: number = parent.children.indexOf(id);
    if (childIndex > -1) {
        parent.children.splice(childIndex, 1);
    }
    const wrapperIndex: number = parent.wrapper.children.indexOf(node.wrapper);
    if (wrapperIndex > -1) {
        parent.wrapper.children.splice(wrapperIndex, 1);
    }
    diagram.removeObjectsFromLayer(node);
    const nodeIndex: number = (diagram.nodes as NodeModel[]).indexOf(node);
    if (nodeIndex > -1) {
        diagram.nodes.splice(nodeIndex, 1);
    }
    delete diagram.nameTable[`${id}`];
    diagram.removeElements(node);
    diagram.removeFromAQuad(node);
}

/**
 * Creates a separator node without events or history.
 *
 * @param {Diagram} diagram - diagram.
 * @param {Node} parent - classifier node.
 * @param {string} id - separator id.
 * @param {ShapeStyleModel} style - separator style.
 * @returns {Node} separator.
 */
function createSeparator(diagram: Diagram, parent: Node, id: string, style: ShapeStyleModel): Node {
    const line: Node = new Node(
        diagram, 'nodes', {
            id: id, height: 1, constraints: NodeConstraints.Default & ~(NodeConstraints.Select),
            verticalAlignment: 'Stretch', horizontalAlignment: 'Stretch',
            style: {
                strokeColor: (parent.style.strokeColor === 'black') ? '#ffffff00' : parent.style.strokeColor,
                fill: style && style.fill ? style.fill : 'white'
            }
        } as NodeModel,
        true);
    diagram.initObject(line);
    diagram.nodes.push(line);
    line.parentId = parent.id;
    return line;
}

/**
 * Renumbers `umlIndex` and re-measures the classifier.
 *
 * @param {Diagram} diagram - diagram.
 * @param {Node} parent - classifier node.
 * @returns {void}
 */
function refreshLayout(diagram: Diagram, parent: Node): void {
    const children: DiagramElement[] = parent.wrapper.children;
    for (let i: number = 0; i < children.length; i++) {
        const child: Node = diagram.nameTable[children[parseInt(i.toString(), 10)].id];
        if (child && child.umlIndex > -1) {
            child.umlIndex = i;
        }
    }
    parent.wrapper.measure(new Size());
    parent.wrapper.arrange(parent.wrapper.desiredSize);
    diagram.updateDiagramObject(parent);
    diagram.updateConnectorEdges(parent);
    diagram.updateDiagramElementQuad();
}

/**
 * Moves one member of a compartment to the final index `to`. The model collection, children and wrapper children move together.
 *
 * @param {Node} parent - classifier node.
 * @param {UmlMemberKind} kind - member kind.
 * @param {number} from - current index.
 * @param {number} to - final index.
 * @param {Diagram} diagram - diagram.
 * @param {UmlSeparatorSnapshot[]} restore - separators to recreate (undo only).
 * @returns {HistoryEntry} history entry, or null when nothing changed.
 * @private
 */
export function reorderUmlChild(
    parent: Node, kind: UmlMemberKind, from: number, to: number, diagram: Diagram, restore?: UmlSeparatorSnapshot[]): HistoryEntry {
    const units: UmlReorderUnit[] = getUmlCompartment(parent, kind, diagram);
    const collection: UmlSeparatorModel[] = getUmlModelCollection(parent, kind);
    if (!units || from === to || from < 0 || to < 0 || from >= units.length || to >= units.length) {
        return null;
    }
    const firstRow: number = parent.children.indexOf(units[0].rowId);
    const spanLength: number = units.length + units.filter((u: UmlReorderUnit) => !!u.separatorId).length;
    const order: number[] = units.map((u: UmlReorderUnit, i: number) => i);
    order.splice(to, 0, order.splice(from, 1)[0]);
    const newItems: UmlSeparatorModel[] = order.map((i: number) => collection[parseInt(i.toString(), 10)]);
    const newUnits: UmlReorderUnit[] = order.map((i: number) => units[parseInt(i.toString(), 10)]);
    const snapshots: UmlSeparatorSnapshot[] = [];
    const lastIndex: number = newUnits.length - 1;
    // the new last row never keeps an own separator (build rule, R8.3)
    const last: UmlReorderUnit = newUnits[parseInt(lastIndex.toString(), 10)];
    if (last.separatorId) {
        const item: UmlSeparatorModel = newItems[parseInt(lastIndex.toString(), 10)];
        snapshots.push({
            rowId: last.rowId, isSeparator: item.isSeparator,
            separatorStyle: item.separatorStyle, separatorId: last.separatorId
        });
        removeNodeSilently(diagram, parent, last.separatorId);
        last.separatorId = '';
        item.isSeparator = false;
    }
    // collection
    collection.splice(0, collection.length, ...newItems);
    // children and wrapper.children: rewrite the compartment span with the same instances
    const ids: string[] = [];
    const wrappers: DiagramElement[] = [];
    newUnits.forEach((u: UmlReorderUnit) => {
        ids.push(u.rowId); wrappers.push(diagram.nameTable[u.rowId].wrapper);
        if (u.separatorId) { ids.push(u.separatorId); wrappers.push(diagram.nameTable[u.separatorId].wrapper); }
    });
    const removedCount: number = spanLength - (last.separatorId === '' && snapshots.length ? 1 : 0);
    const wrapperStart: number = parent.wrapper.children.indexOf(diagram.nameTable[units[0].rowId].wrapper);
    parent.children.splice(firstRow, removedCount, ...ids);
    parent.wrapper.children.splice(wrapperStart, removedCount, ...wrappers);
    // recreate separators removed by an earlier reorder (undo)
    if (restore) {
        restore.forEach((snapshot: UmlSeparatorSnapshot) => {
            const position: number = newUnits.map((u: UmlReorderUnit) => u.rowId).indexOf(snapshot.rowId);
            const item: UmlSeparatorModel = collection[parseInt(position.toString(), 10)];
            item.isSeparator = snapshot.isSeparator;
            item.separatorStyle = snapshot.separatorStyle;
            const rowId: string = snapshot.rowId;
            const line: Node = createSeparator(diagram, parent, snapshot.separatorId, snapshot.separatorStyle);
            const at: number = parent.children.indexOf(rowId) + 1;
            parent.children.splice(at, 0, line.id);
            parent.wrapper.children.splice(parent.wrapper.children.indexOf(diagram.nameTable[`${rowId}`].wrapper) + 1, 0, line.wrapper);
        });
    }
    refreshLayout(diagram, parent);
    const moved: Node = diagram.nameTable[`${units[parseInt(from.toString(), 10)].rowId}`];
    const undoElement: StackEntryObject = {
        source: { id: parent.id } as NodeModel, sourceIndex: to, targetIndex: from,
        target: { id: kind, separators: snapshots } as unknown as NodeModel
    };
    const redoElement: StackEntryObject = {
        source: { id: parent.id } as NodeModel, sourceIndex: from, targetIndex: to,
        target: { id: kind, separators: snapshots } as unknown as NodeModel
    };
    (diagram as any).umlLastMoved = moved;
    return { type: 'UmlChildPositionChanged', undoObject: undoElement as NodeModel, redoObject: redoElement as NodeModel, category: 'Internal' };
}

/**
 * Applies an undo or redo of a reorder history entry.
 *
 * @param {HistoryEntry} entry - history entry.
 * @param {Diagram} diagram - diagram.
 * @param {boolean} isRedo - true for redo.
 * @returns {void}
 * @private
 */
export function recordUmlChildPositionChanged(entry: HistoryEntry, diagram: Diagram, isRedo: boolean): void {
    const data: any = isRedo ? entry.redoObject : entry.undoObject;
    const parent: Node = data && data.source ? diagram.nameTable[data.source.id] : undefined;
    if (!parent) {
        return;
    }
    const separators: UmlSeparatorSnapshot[] = data.target.separators;
    reorderUmlChild(parent, data.target.id, data.sourceIndex, data.targetIndex, diagram, isRedo ? undefined : separators);
    diagram.clearSelection();
}

interface UmlRemovalInfo {
    kind: UmlMemberKind;
    index: number;
    item: UmlSeparatorModel;
    ownSeparatorId: string;
    previous: UmlSeparatorSnapshot;
}

const removals: { [id: string]: UmlRemovalInfo } = {};

/**
 * Removes the model item and the own separator of a UML member row that is about to be removed (R11.6).
 * Does nothing when the compartment fails the compartment check.
 *
 * @param {Diagram} diagram - diagram.
 * @param {Node} row - row being removed.
 * @returns {void}
 * @private
 */
export function syncUmlMemberRemoval(diagram: Diagram, row: Node): void {
    if (!isUmlMember(row, diagram)) {
        return;
    }
    const parent: Node = diagram.nameTable[row.parentId];
    const kind: UmlMemberKind = getUmlMemberKind(row.id);
    const units: UmlReorderUnit[] = getUmlCompartment(parent, kind, diagram);
    const index: number = units ? units.map((u: UmlReorderUnit) => u.rowId).indexOf(row.id) : -1;
    if (index < 0) {
        return;
    }
    const collection: UmlSeparatorModel[] = getUmlModelCollection(parent, kind);
    const info: UmlRemovalInfo = {
        kind: kind, index: index, item: collection[parseInt(index.toString(), 10)],
        ownSeparatorId: units[parseInt(index.toString(), 10)].separatorId, previous: undefined
    };
    row.umlIndex = parent.children.indexOf(row.id);
    if (info.ownSeparatorId) {
        removeNodeSilently(diagram, parent, info.ownSeparatorId);
    }
    collection.splice(index, 1);
    if (index === units.length - 1 && index > 0) {
        const before: UmlReorderUnit = units[index - 1];
        const item: UmlSeparatorModel = collection[index - 1];
        if (before.separatorId) {
            info.previous = {
                rowId: before.rowId, isSeparator: item.isSeparator,
                separatorStyle: item.separatorStyle, separatorId: before.separatorId
            };
            removeNodeSilently(diagram, parent, before.separatorId);
            item.isSeparator = false;
        }
    }
    removals[row.id] = info;
}

/**
 * Restores the model item and the separators removed by `syncUmlMemberRemoval` when the row is added back by undo or redo.
 *
 * @param {Diagram} diagram - diagram.
 * @param {Node} row - row that was added back.
 * @returns {void}
 * @private
 */
export function restoreUmlMemberRemoval(diagram: Diagram, row: Node): void {
    const info: UmlRemovalInfo = removals[row.id];
    const parent: Node = diagram.nameTable[row.parentId];
    if (!info || !parent) {
        return;
    }
    delete removals[row.id];
    const collection: UmlSeparatorModel[] = getUmlModelCollection(parent, info.kind);
    collection.splice(info.index, 0, info.item);
    const addSeparatorAfter: (rowId: string, separatorId: string, style: ShapeStyleModel) => void =
        (rowId: string, separatorId: string, style: ShapeStyleModel): void => {
            // a separator that was added with the row has its own history entry and may already be restored
            if (parent.children.indexOf(separatorId) > -1) {
                return;
            }
            const line: Node = createSeparator(diagram, parent, separatorId, style);
            parent.children.splice(parent.children.indexOf(rowId) + 1, 0, line.id);
            parent.wrapper.children.splice(parent.wrapper.children.indexOf(diagram.nameTable[`${rowId}`].wrapper) + 1, 0, line.wrapper);
        };
    if (info.previous) {
        collection[info.index - 1].isSeparator = info.previous.isSeparator;
        collection[info.index - 1].separatorStyle = info.previous.separatorStyle;
        addSeparatorAfter(info.previous.rowId, info.previous.separatorId, info.previous.separatorStyle);
    }
    if (info.ownSeparatorId) {
        addSeparatorAfter(row.id, info.ownSeparatorId, info.item.separatorStyle);
    }
    refreshLayout(diagram, parent);
}

/**
 * Creates the id of a UML separator node.
 *
 * @returns {string} id.
 * @private
 */
export function newUmlSeparatorId(): string {
    return randomId() + '_path';
}
