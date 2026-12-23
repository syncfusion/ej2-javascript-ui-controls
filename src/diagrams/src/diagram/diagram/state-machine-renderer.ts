import { NodeModel } from '../objects/node-model';
import { ConnectorModel } from '../objects/connector-model';
import { ShapeAnnotationModel } from '../objects/annotation-model';
import { TextStyleModel } from '../core/appearance-model';
import { AnnotationConstraints, NodeConstraints, ConnectorConstraints } from '../enum/enum';

// Generated states and pseudostates cannot be rotated: the rotate handle is hidden and the rotate command is ignored (R2.21).
const noRotate: number = NodeConstraints.Default & ~NodeConstraints.Rotate;
import { UmlStatePseudostateModel, UmlStateModel, UmlStateBehaviorModel, UmlStateInternalTransitionModel, UmlStateTransitionModel, UmlStateRegionModel, UmlStateNoteModel } from './state-machine-elements-model';
import { UmlStatePseudostateType, UmlStateBehaviorType, UmlStateLabelDisplay, UmlStateType, UmlStateRegionOrientation } from './state-machine-elements';
import { umlStateMachineIds, formatTransition, deriveStateType } from '../utility/state-machine-util';

/**
 * Gives the constraints of a Fork or Join bar: it can be resized along its length only and cannot be rotated.
 *
 * @param {boolean} horizontal - True for a horizontal bar.
 * @returns {number} The node constraints.
 * @private
 */
export function getBarResizeConstraints(horizontal: boolean): number {
    const alongLength: number = horizontal ? NodeConstraints.ResizeEast | NodeConstraints.ResizeWest :
        NodeConstraints.ResizeNorth | NodeConstraints.ResizeSouth;
    return (noRotate & ~NodeConstraints.Resize) | alongLength;
}

/** The marker stored in `addInfo` of every generated primitive. */
const marker: string = 'umlStateMachine';

/**
 * Fixed sizes of the small vertices, in pixels (EB6). The bar of a fork or join is the long side by the short side.
 *
 * @private
 */
export const umlStateMachineSizes: { [key: string]: number } = {
    Initial: 20, Junction: 12, Choice: 36, FinalOuter: 28, BarLong: 80, BarMinLong: 40, BarShort: 8, StateWidth: 120, StateHeight: 60,
    CornerRadius: 10, History: 24, Terminate: 20
};

/**
 * Builds the node of a pseudostate. The size is fixed (no resize handles), except the length of a Fork or Join bar (C15).
 *
 * @param {UmlStatePseudostateModel} pseudostate - The pseudostate model.
 * @returns {NodeModel} The node definition, or undefined for a type that is not mapped yet.
 * @private
 */
export function createPseudostateNode(pseudostate: UmlStatePseudostateModel): NodeModel {
    const black: object = { fill: '#000000', strokeColor: '#000000', strokeWidth: 1 };
    const white: object = { fill: '#ffffff', strokeColor: '#000000', strokeWidth: 1 };
    const node: NodeModel = {
        id: umlStateMachineIds.element(pseudostate.id), offsetX: pseudostate.offsetX, offsetY: pseudostate.offsetY,
        constraints: noRotate, addInfo: { [marker]: 'Pseudostate', modelId: pseudostate.id }
    };
    let style: object;
    // Pseudostates have a fixed size (EB6), so only the Fork and Join bars keep the resize handles.
    let resizable: boolean = false;
    switch (pseudostate.type) {
    case UmlStatePseudostateType.Initial:
        node.width = node.height = umlStateMachineSizes.Initial;
        node.shape = { type: 'Basic', shape: 'Ellipse' };
        style = black;
        break;
    case UmlStatePseudostateType.Junction:
        node.width = node.height = umlStateMachineSizes.Junction;
        node.shape = { type: 'Basic', shape: 'Ellipse' };
        style = black;
        break;
    case UmlStatePseudostateType.Choice:
        node.width = node.height = umlStateMachineSizes.Choice;
        node.shape = { type: 'Basic', shape: 'Diamond' };
        style = white;
        break;
    case UmlStatePseudostateType.Fork:
    case UmlStatePseudostateType.Join: {
        const vertical: boolean = pseudostate.orientation === 'Vertical';
        // The bar can be resized along its length (C15); the length is stored in width (horizontal) or height (vertical).
        // Without an orientation the bar turns with the flow, so the larger stored value is its length.
        const stored: number = pseudostate.orientation ? (vertical ? pseudostate.height : pseudostate.width) :
            Math.max(pseudostate.width || 0, pseudostate.height || 0);
        const length: number = stored ? Math.max(umlStateMachineSizes.BarMinLong, stored) : umlStateMachineSizes.BarLong;
        node.width = vertical ? umlStateMachineSizes.BarShort : length;
        node.height = vertical ? length : umlStateMachineSizes.BarShort;
        resizable = true;
        node.shape = { type: 'Basic', shape: 'Rectangle' };
        node.addInfo = { ...(node.addInfo as object), bar: true, autoBar: !pseudostate.orientation };
        style = black;
        break;
    }
    case UmlStatePseudostateType.ShallowHistory:
    case UmlStatePseudostateType.DeepHistory:
        node.width = node.height = umlStateMachineSizes.History;
        node.shape = { type: 'Basic', shape: 'Ellipse' };
        node.annotations = [{
            id: umlStateMachineIds.element(pseudostate.id) + '_mark', constraints: 0 as AnnotationConstraints,
            content: pseudostate.type === UmlStatePseudostateType.DeepHistory ? 'H*' : 'H',
            style: { fontSize: 12, bold: true, color: '#000000' } as TextStyleModel
        }];
        style = white;
        break;
    case UmlStatePseudostateType.Terminate:
        node.width = node.height = umlStateMachineSizes.Terminate;
        node.shape = { type: 'Path', data: 'M 0 0 L 20 20 M 20 0 L 0 20' };
        style = { fill: 'transparent', strokeColor: '#000000', strokeWidth: 2 };
        break;
    default:
        return undefined;
    }
    if (resizable) {
        node.constraints = getBarResizeConstraints(node.width >= node.height);
    } else {
        node.constraints = (noRotate | NodeConstraints.HideThumbs) & ~NodeConstraints.Resize;
    }
    node.style = { ...style, ...(pseudostate.style || {}) };
    if (pseudostate.name) {
        node.annotations = (node.annotations || []).concat([{
            id: umlStateMachineIds.name(pseudostate.id), content: pseudostate.name, constraints: 0 as AnnotationConstraints,
            offset: { x: 0.5, y: 1 }, verticalAlignment: 'Top', margin: { top: 4 },
            style: { fontSize: 12, color: '#000000', ...(pseudostate.textStyle || {}) } as TextStyleModel
        }]);
    }
    return node;
}

const lineHeight: number = 18;
const headerHeight: number = 30;
const padding: number = 10;
const charWidth: number = 7;

/**
 * Counts the lines a text needs in a given width.
 *
 * @param {string} text - The text.
 * @param {number} width - The available width.
 * @returns {number} The number of lines.
 */
function wrapCount(text: string, width: number): number {
    const perLine: number = Math.max(1, Math.floor((width - 2 * padding) / charWidth));
    return Math.max(1, Math.ceil(text.length / perLine));
}

/**
 * Builds the text lines of the compartment of a state: the behaviors in the order Entry, Do, Exit, then the internal transitions.
 *
 * @param {UmlStateModel} state - The state model.
 * @returns {object[]} The lines with their annotation IDs.
 * @private
 */
export function getCompartmentLines(state: UmlStateModel): { id: string; text: string }[] {
    const lines: { id: string; text: string }[] = [];
    [UmlStateBehaviorType.Entry, UmlStateBehaviorType.Do, UmlStateBehaviorType.Exit].forEach((type: UmlStateBehaviorType) => {
        const behavior: UmlStateBehaviorModel = (state.behaviors || []).filter((b: UmlStateBehaviorModel) => b.type === type)[0];
        if (behavior) {
            lines.push({ id: umlStateMachineIds.behavior(state.id, type),
                text: (type.toLowerCase() + ' / ' + (behavior.behavior || '')).trim() });
        }
    });
    (state.internalTransitions || []).forEach((it: UmlStateInternalTransitionModel) =>
        lines.push({ id: umlStateMachineIds.internalTransition(state.id, it.id),
            text: formatTransition(it, UmlStateLabelDisplay.Full) }));
    return lines;
}

/**
 * Creates the small boxed sign that expands a collapsed state or collapses an expanded one when it is clicked.
 *
 * @param {string} stateId - The state ID.
 * @param {string} sign - The text: + to expand, - to collapse.
 * @param {number} x - The horizontal offset of the sign inside the node, from 0 to 1.
 * @param {number} y - The vertical offset of the sign inside the node, from 0 to 1.
 * @param {object} margin - The margin of the sign.
 * @returns {ShapeAnnotationModel} The annotation.
 * @private
 */
export function createExpandIndicator(stateId: string, sign: string, x: number, y: number, margin: object): ShapeAnnotationModel {
    return {
        id: umlStateMachineIds.element(stateId) + '_expand', content: '[' + sign + ']', constraints: 0 as AnnotationConstraints,
        offset: { x: x, y: y }, horizontalAlignment: x === 1 ? 'Right' : 'Center', verticalAlignment: y === 1 ? 'Bottom' : 'Top',
        margin: margin, style: { fontSize: 11, color: '#000000' } as TextStyleModel
    } as ShapeAnnotationModel;
}

/**
 * Builds the node of a Simple state: a rounded rectangle with the name and, below it, the behavior and internal transition lines.
 * The size fits the content when `width` or `height` is omitted.
 *
 * @param {UmlStateModel} state - The state model.
 * @param {boolean} showBehaviors - True when the compartment is shown (the state value overrides the model value).
 * @returns {NodeModel} The node definition.
 * @private
 */
export function createSimpleStateNode(state: UmlStateModel, showBehaviors: boolean): NodeModel {
    const show: boolean = (state.showBehaviors === undefined ? showBehaviors : state.showBehaviors) !== false;
    const lines: { id: string; text: string }[] = show ? getCompartmentLines(state) : [];
    const name: string = state.name || '';
    const longest: number = Math.max(name.length, ...lines.map((l: { text: string }) => l.text.length));
    const width: number = state.width || Math.max(umlStateMachineSizes.StateWidth, longest * charWidth + 2 * padding);
    const counts: number[] = lines.map((l: { text: string }) => wrapCount(l.text, width));
    const content: number = counts.reduce((sum: number, n: number) => sum + n * lineHeight, 0);
    const height: number = state.height ||
        Math.max(umlStateMachineSizes.StateHeight, headerHeight + (lines.length ? content + padding : 0));
    const textStyle: object = { fontSize: 12, color: '#000000', ...(state.textStyle || {}) };
    const annotations: ShapeAnnotationModel[] = [{
        id: umlStateMachineIds.name(state.id), content: name, constraints: 0 as AnnotationConstraints,
        offset: { x: 0.5, y: 0 }, horizontalAlignment: 'Center', verticalAlignment: 'Top',
        margin: { top: 5 }, width: width - 2 * padding, height: 20,
        style: { ...textStyle, bold: true, textAlign: 'Center', textWrapping: 'NoWrap' } as TextStyleModel
    }];
    let top: number = headerHeight + 4;
    lines.forEach((line: { id: string; text: string }, index: number) => {
        annotations.push({
            id: line.id, content: line.text, constraints: 0 as AnnotationConstraints,
            offset: { x: 0.5, y: 0 }, horizontalAlignment: 'Center', verticalAlignment: 'Top',
            margin: { top: top }, width: width - 2 * padding, height: counts[index as number] * lineHeight,
            style: { ...textStyle, textAlign: 'Left', textWrapping: 'Wrap' } as TextStyleModel
        });
        top += counts[index as number] * lineHeight;
    });
    const node: NodeModel = {
        id: umlStateMachineIds.element(state.id), offsetX: state.offsetX, offsetY: state.offsetY, width: width, height: height,
        shape: { type: 'Basic', shape: 'Rectangle', cornerRadius: umlStateMachineSizes.CornerRadius },
        style: { fill: '#ffffff', strokeColor: '#000000', strokeWidth: 1, ...(state.style || {}) },
        annotations: annotations, constraints: noRotate, addInfo: { [marker]: 'State', modelId: state.id }
    };
    if (state.type === UmlStateType.Submachine) {
        // The marker of a submachine state: a small boxed plus in the lower right corner.
        node.annotations.push({
            id: umlStateMachineIds.element(state.id) + '_submachine', content: '\u229E', constraints: 0 as AnnotationConstraints,
            offset: { x: 1, y: 1 }, horizontalAlignment: 'Right', verticalAlignment: 'Bottom', margin: { right: 4, bottom: 2 },
            style: { fontSize: 14, color: '#000000' } as TextStyleModel
        });
    }
    return node;
}

/**
 * Builds the connector of a transition with an arrow at the target and one path annotation with the label.
 *
 * @param {UmlStateTransitionModel} transition - The transition model.
 * @param {UmlStateLabelDisplay} labelDisplay - The label display of the model; the transition value overrides it.
 * @returns {ConnectorModel} The connector definition.
 * @private
 */
export function createTransitionConnector(transition: UmlStateTransitionModel, labelDisplay: UmlStateLabelDisplay): ConnectorModel {
    const label: string = formatTransition(transition, transition.labelDisplay || labelDisplay);
    const connector: ConnectorModel = {
        id: umlStateMachineIds.element(transition.id),
        sourceID: umlStateMachineIds.element(transition.sourceId), targetID: umlStateMachineIds.element(transition.targetId),
        type: transition.connectorType || 'Orthogonal',
        style: { strokeColor: '#000000', strokeWidth: 1, ...(transition.style || {}) },
        targetDecorator: { shape: 'OpenArrow', style: { fill: '#000000', strokeColor: '#000000', strokeWidth: 1 } },
        addInfo: { [marker]: 'Transition', modelId: transition.id }
    };
    if (transition.sourcePortId) {
        connector.sourcePortID = transition.sourcePortId;
    }
    if (transition.targetPortId) {
        connector.targetPortID = transition.targetPortId;
    }
    if (label) {
        connector.annotations = [{
            id: umlStateMachineIds.name(transition.id), content: label, offset: 0.5, alignment: 'Center',
            constraints: 0 as AnnotationConstraints,
            style: { fontSize: 12, color: '#000000', fill: '#ffffff', textWrapping: 'NoWrap', ...(transition.textStyle || {}) } as
            TextStyleModel
        }];
    }
    return connector;
}

/**
 * Builds the node of a Final state: the ring with the inner disc, without a name or compartment.
 *
 * @param {UmlStateModel} state - The state model.
 * @returns {NodeModel} The node definition.
 * @private
 */
export function createFinalStateNode(state: UmlStateModel): NodeModel {
    return {
        id: umlStateMachineIds.element(state.id), offsetX: state.offsetX, offsetY: state.offsetY,
        width: umlStateMachineSizes.FinalOuter, height: umlStateMachineSizes.FinalOuter,
        shape: { type: 'UmlActivity', shape: 'FinalNode' },
        style: { fill: '#000000', strokeColor: '#000000', strokeWidth: 1, ...(state.style || {}) },
        constraints: (noRotate | NodeConstraints.HideThumbs) & ~NodeConstraints.Resize,
        addInfo: { [marker]: 'State', modelId: state.id }
    };
}

/**
 * Creates the node of a note: a rectangle with a folded upper right corner and the text inside. The note is not a vertex of the
 * machine, so it has no ports.
 *
 * @param {UmlStateNoteModel} note - The note model.
 * @returns {NodeModel} The node definition.
 * @private
 */
export function createNoteNode(note: UmlStateNoteModel): NodeModel {
    return {
        id: umlStateMachineIds.element(note.id), offsetX: note.offsetX || 100, offsetY: note.offsetY || 100,
        width: note.width || 140, height: note.height || 60,
        shape: { type: 'Path', data: 'M 0 0 L 85 0 L 100 25 L 100 100 L 0 100 Z M 85 0 L 85 25 L 100 25' },
        style: { fill: '#fffbe6', strokeColor: '#000000', strokeWidth: 1, ...(note.style || {}) },
        annotations: [{
            id: umlStateMachineIds.element(note.id) + '_text', content: note.text || '', constraints: 0 as AnnotationConstraints,
            // The text wraps at the spaces and keeps clear of the folded corner.
            width: (note.width || 140) - 30, margin: { right: 8, bottom: 4 },
            style: { fontSize: 12, color: '#000000', textWrapping: 'WrapWithOverflow' } as TextStyleModel
        }],
        // The anchors are connectors that start at the note, so the note stays connectable.
        constraints: noRotate,
        addInfo: { [marker]: 'Note', modelId: note.id }
    };
}

/**
 * Creates the dashed connector that joins a note to an element it annotates.
 *
 * @param {string} noteId - The note ID.
 * @param {string} elementId - The ID of the annotated element.
 * @param {string} sourceNodeId - The node ID of the note.
 * @param {string} targetNodeId - The node ID of the annotated element.
 * @returns {ConnectorModel} The connector definition.
 * @private
 */
export function createNoteAnchor(noteId: string, elementId: string, sourceNodeId: string, targetNodeId: string): ConnectorModel {
    return {
        id: umlStateMachineIds.anchor(noteId, elementId), sourceID: sourceNodeId, targetID: targetNodeId,
        type: 'Straight', style: { strokeColor: '#000000', strokeWidth: 1, strokeDashArray: '4 3' },
        // An anchor can be selected and deleted (which removes the link from the note); its ends cannot be dragged.
        targetDecorator: { shape: 'None' }, constraints: ConnectorConstraints.Select | ConnectorConstraints.Delete |
            ConnectorConstraints.InheritTooltip,
        addInfo: { [marker]: 'NoteAnchor', modelId: noteId, annotatedId: elementId }
    };
}

/**
 * Builds the ports that are the entry and exit points of a state. Entry points are spread along the left border and exit points
 * along the right border (EB11); the ports stay on the border when the state is resized.
 *
 * @param {UmlStateModel} state - The state model.
 * @param {UmlStatePseudostateModel[]} points - The explicit and generated connection points of the state.
 * @returns {object[]} The port definitions, with the model ID of the point in `addInfo`.
 * @private
 */
export function createConnectionPorts(state: UmlStateModel, points: UmlStatePseudostateModel[]): object[] {
    const ports: object[] = [];
    [UmlStatePseudostateType.EntryPoint, UmlStatePseudostateType.ExitPoint].forEach((kind: UmlStatePseudostateType) => {
        const list: UmlStatePseudostateModel[] = points.filter((p: UmlStatePseudostateModel) => p.type === kind);
        const entry: boolean = kind === UmlStatePseudostateType.EntryPoint;
        list.forEach((p: UmlStatePseudostateModel, index: number) => {
            ports.push({
                id: connectionPointPortId(state.id, p.id), width: 12, height: 12,
                offset: { x: entry ? 0 : 1, y: (index + 1) / (list.length + 1) }, shape: entry ? 'Circle' : 'X', visibility: 1,
                constraints: 24, style: { fill: '#ffffff', strokeColor: '#000000', strokeWidth: 1, ...(p.style || {}) },
                addInfo: { [marker]: 'Pseudostate', modelId: p.id }
            });
        });
    });
    return ports;
}

/**
 * Returns the ID of the port that draws a connection point of a state.
 *
 * @param {string} stateId - The state ID.
 * @param {string} pointId - The connection point ID.
 * @returns {string} The port ID.
 * @private
 */
export function connectionPointPortId(stateId: string, pointId: string): string {
    return umlStateMachineIds.element(stateId) + '_port_' + pointId;
}

/**
 * A generated state with the primitives it contains: the region containers and every nested vertex, in the order they must be added
 * (leaves first, the state node itself last).
 *
 * @private
 */
export interface UmlStateBuild {
    /** The node of the state. */
    node: NodeModel;
    /** The nodes inside the state, added before it. */
    parts: NodeModel[];
}

interface UmlStateChild {
    model: UmlStateModel | UmlStatePseudostateModel;
    cx: number;
    cy: number;
    node: UmlStateBuild;
}

const regionTitleHeight: number = 18;
const minRegionWidth: number = 150;
const minRegionHeight: number = 80;

/**
 * Builds a state of any type at a centre point. Composite and Orthogonal states become a container with one region container per
 * region; the children are nodes placed by their offsets relative to the top-left corner of their region (EB6).
 *
 * @param {UmlStateModel} state - The state model.
 * @param {boolean} showBehaviors - True when the behavior compartment is shown.
 * @param {number} offsetX - The horizontal centre; the model value when omitted.
 * @param {number} offsetY - The vertical centre; the model value when omitted.
 * @param {object} generated - The connection points generated for Submachine states, by state ID.
 * @returns {UmlStateBuild} The node and the nodes inside it.
 * @private
 */
export function buildStateNode(state: UmlStateModel, showBehaviors: boolean, offsetX?: number, offsetY?: number,
                               generated?: { [key: string]: UmlStatePseudostateModel[] }): UmlStateBuild {
    const build: UmlStateBuild = buildStateShape(state, showBehaviors, offsetX, offsetY, generated || {});
    const points: UmlStatePseudostateModel[] = ((state.connectionPoints || []) as UmlStatePseudostateModel[])
        .concat((generated || {})[state.id] || []);
    if (points.length && build.node.shape.type !== 'UmlActivity') {
        build.node.ports = createConnectionPorts(state, points) as never;
        // The name of a point is written inside the state, next to its port.
        [UmlStatePseudostateType.EntryPoint, UmlStatePseudostateType.ExitPoint].forEach((kind: UmlStatePseudostateType) => {
            const list: UmlStatePseudostateModel[] = points.filter((p: UmlStatePseudostateModel) => p.type === kind);
            list.filter((p: UmlStatePseudostateModel) => !!p.name).forEach((p: UmlStatePseudostateModel) => {
                const entry: boolean = kind === UmlStatePseudostateType.EntryPoint;
                build.node.annotations = (build.node.annotations || []).concat([{
                    id: umlStateMachineIds.name(p.id), content: p.name, constraints: 0 as AnnotationConstraints,
                    offset: { x: entry ? 0 : 1, y: (list.indexOf(p) + 1) / (list.length + 1) },
                    horizontalAlignment: entry ? 'Left' : 'Right', verticalAlignment: 'Center', margin: { left: entry ? 10 : 0,
                        right: entry ? 0 : 10 }, style: { fontSize: 10, color: '#000000', ...(p.textStyle || {}) } as TextStyleModel
                }]);
            });
        });
    }
    return build;
}

/**
 * Builds the node of a state, with the parts of its regions.
 *
 * @param {UmlStateModel} state - The state model.
 * @param {boolean} showBehaviors - True to show the behavior compartment.
 * @param {number} offsetX - The horizontal centre; the model value when undefined.
 * @param {number} offsetY - The vertical centre; the model value when undefined.
 * @param {object} generated - The generated entry and exit points by state ID.
 * @returns {UmlStateBuild} The node and its parts.
 */
function buildStateShape(state: UmlStateModel, showBehaviors: boolean, offsetX: number, offsetY: number,
                         generated: { [key: string]: UmlStatePseudostateModel[] }): UmlStateBuild {
    const regions: UmlStateRegionModel[] = (state.regions || []) as UmlStateRegionModel[];
    const type: UmlStateType = deriveStateType(state.type as UmlStateType, regions.length);
    const place: (node: NodeModel) => NodeModel = (node: NodeModel): NodeModel => {
        if (offsetX !== undefined) {
            node.offsetX = offsetX;
            node.offsetY = offsetY;
        }
        return node;
    };
    if (type === UmlStateType.Final) {
        return { node: place(createFinalStateNode(state)), parts: [] };
    }
    const decomposed: boolean = type === UmlStateType.Composite || type === UmlStateType.Orthogonal;
    if (decomposed && state.isExpanded === false) {
        // A collapsed state is as large as a Simple state with the same name, and has no compartments; a small box marks it.
        const collapsed: NodeModel = createSimpleStateNode({ ...state, width: undefined, height: undefined, behaviors: [],
            internalTransitions: [] } as UmlStateModel, false);
        collapsed.annotations.push(createExpandIndicator(state.id, '+', 0.5, 1, { bottom: 3 }));
        return { node: place(collapsed), parts: [] };
    }
    if (!decomposed) {
        return { node: place(createSimpleStateNode(state, showBehaviors)), parts: [] };
    }
    const header: NodeModel = createSimpleStateNode({ ...state, width: undefined, height: undefined } as UmlStateModel, showBehaviors);
    const horizontal: boolean = state.regionOrientation === UmlStateRegionOrientation.Horizontal;
    const children: UmlStateChild[][] = [];
    const sizes: { width: number; height: number }[] = regions.map((region: UmlStateRegionModel, index: number) => {
        const title: number = region.name ? regionTitleHeight : 0;
        const items: { state?: UmlStateModel; pseudostate?: UmlStatePseudostateModel }[] =
            ((region.states || []) as UmlStateModel[]).map((s: UmlStateModel) => ({ state: s } as { state?: UmlStateModel;
                pseudostate?: UmlStatePseudostateModel })).concat(((region.pseudostates || []) as UmlStatePseudostateModel[]).map(
                (p: UmlStatePseudostateModel) => ({ pseudostate: p } as { state?: UmlStateModel;
                    pseudostate?: UmlStatePseudostateModel })));
        let right: number = 0;
        let bottom: number = 0;
        let nextX: number = padding;
        children[index as number] = items.map((item: { state?: UmlStateModel; pseudostate?: UmlStatePseudostateModel }) => {
            const model: UmlStateModel | UmlStatePseudostateModel = item.state || item.pseudostate;
            const probe: UmlStateBuild = item.state ? buildStateNode(item.state, showBehaviors, 0, 0, generated) :
                { node: createPseudostateNode(item.pseudostate), parts: [] };
            const width: number = probe.node.width;
            const height: number = probe.node.height;
            const cx: number = model.offsetX === undefined ? nextX + width / 2 : model.offsetX;
            const cy: number = model.offsetY === undefined ? padding + height / 2 : model.offsetY;
            nextX = Math.max(nextX, cx + width / 2 + padding);
            right = Math.max(right, cx + width / 2);
            bottom = Math.max(bottom, cy + height / 2);
            return { model: model, cx: cx, cy: cy, node: item.state ? probe : undefined };
        });
        return { width: Math.max(minRegionWidth, right + padding), height: Math.max(minRegionHeight, title + bottom + padding) };
    });
    const minWidth: number = Math.max(...sizes.map((s: { width: number }) => s.width), minRegionWidth);
    const minHeight: number = Math.max(...sizes.map((s: { height: number }) => s.height), minRegionHeight);
    const minAreaWidth: number = horizontal ? minWidth : minWidth * regions.length;
    const minAreaHeight: number = horizontal ? minHeight * regions.length : minHeight;
    const width: number = Math.max(state.width || 0, header.width, minAreaWidth + 2 * padding);
    const height: number = Math.max(state.height || 0, header.height + minAreaHeight + padding);
    // Every region has the same size; space beyond the minimum is shared equally between them.
    const areaWidth: number = width - 2 * padding;
    const areaHeight: number = height - header.height - padding;
    const regionWidth: number = horizontal ? areaWidth : areaWidth / regions.length;
    const regionHeight: number = horizontal ? areaHeight / regions.length : areaHeight;
    const cx: number = offsetX === undefined ? state.offsetX || 0 : offsetX;
    const cy: number = offsetY === undefined ? state.offsetY || 0 : offsetY;
    const left: number = cx - width / 2 + (width - areaWidth) / 2;
    const top: number = cy - height / 2 + header.height;
    const parts: NodeModel[] = [];
    const regionIds: string[] = [];
    regions.forEach((region: UmlStateRegionModel, index: number) => {
        const originX: number = left + (horizontal ? 0 : index * regionWidth);
        const originY: number = top + (horizontal ? index * regionHeight : 0);
        const title: number = region.name ? regionTitleHeight : 0;
        const ids: string[] = [];
        children[index as number].forEach((child: UmlStateChild) => {
            const isState: boolean = !!child.node;
            const built: UmlStateBuild = isState ?
                buildStateNode(child.model as UmlStateModel, showBehaviors, originX + child.cx, originY + title + child.cy,
                               generated) :
                { node: createPseudostateNode(child.model as UmlStatePseudostateModel), parts: [] };
            if (!isState) {
                built.node.offsetX = originX + child.cx;
                built.node.offsetY = originY + title + child.cy;
            }
            // A container places its children by their margin from its top-left corner (a zero margin is replaced by 10).
            built.node.margin = { left: Math.max(1, child.cx - built.node.width / 2),
                top: Math.max(1, title + child.cy - built.node.height / 2) };
            parts.push(...built.parts, built.node);
            ids.push(built.node.id);
        });
        const container: NodeModel = {
            id: umlStateMachineIds.region(state.id, region.id), offsetX: originX + regionWidth / 2, offsetY: originY + regionHeight / 2,
            width: regionWidth, height: regionHeight, shape: { type: 'Container', children: ids } as never,
            margin: { left: Math.max(1, originX - (cx - width / 2)), top: Math.max(1, originY - (cy - height / 2)) }, style: { fill: 'transparent', strokeColor: 'transparent', strokeWidth: 0 },
            constraints: NodeConstraints.Default & ~NodeConstraints.Rotate & ~NodeConstraints.Select & ~NodeConstraints.Delete &
                ~NodeConstraints.Drag,
            addInfo: { [marker]: 'Region', modelId: state.id, regionId: region.id }
        };
        if (region.name) {
            container.annotations = [{
                id: umlStateMachineIds.regionName(state.id, region.id), content: region.name, constraints: 0 as AnnotationConstraints,
                offset: { x: 0, y: 0 }, horizontalAlignment: 'Left', verticalAlignment: 'Top', margin: { left: 6, top: 2 },
                style: { fontSize: 12, color: '#000000', bold: true, textAlign: 'Left', ...(region.textStyle || {}) } as TextStyleModel
            }];
        }
        parts.push(container);
        regionIds.push(container.id);
    });
    // The dashed separator between two regions is a thin node of its own, which cannot be selected, moved or deleted.
    const separators: string[] = [];
    for (let i: number = 1; i < regions.length; i++) {
        const sx: number = horizontal ? left + areaWidth / 2 : left + i * regionWidth;
        const sy: number = horizontal ? top + i * regionHeight : top + areaHeight / 2;
        const separator: NodeModel = {
            id: umlStateMachineIds.separator(state.id, i - 1), offsetX: sx, offsetY: sy,
            width: horizontal ? areaWidth : 2, height: horizontal ? 2 : areaHeight,
            shape: { type: 'Path', data: horizontal ? 'M 0 1 L 100 1' : 'M 1 0 L 1 100' },
            style: { fill: 'transparent', strokeColor: '#000000', strokeWidth: 1, strokeDashArray: '6 4' },
            margin: { left: Math.max(1, sx - (horizontal ? areaWidth : 2) / 2 - (cx - width / 2)),
                top: Math.max(1, sy - (horizontal ? 2 : areaHeight) / 2 - (cy - height / 2)) },
            constraints: NodeConstraints.None, addInfo: { [marker]: 'Separator', modelId: state.id }
        };
        parts.push(separator);
        separators.push(separator.id);
    }
    const node: NodeModel = {
        ...header, offsetX: cx, offsetY: cy, width: width, height: height, shape: { type: 'Container', children: regionIds.concat(separators) } as never,
        style: { fill: '#ffffff', strokeColor: '#000000', strokeWidth: 1, ...(state.style || {}) }, cornerRadius: umlStateMachineSizes.CornerRadius,
        addInfo: { [marker]: 'State', modelId: state.id }
    } as NodeModel;
    node.annotations = (node.annotations || []).concat([createExpandIndicator(state.id, '-', 1, 0, { right: 4, top: 3 })]);
    return { node: node, parts: parts };
}
