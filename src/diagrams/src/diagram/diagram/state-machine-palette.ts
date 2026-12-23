import { extend } from '@syncfusion/ej2-base';
import { NodeModel } from '../objects/node-model';
import { ConnectorModel } from '../objects/connector-model';
import { ShapeAnnotationModel } from '../objects/annotation-model';
import { TextStyleModel } from '../core/appearance-model';
import { UmlStateModel, UmlStatePseudostateModel } from './state-machine-elements-model';
import { UmlStatePseudostateType, UmlStateType } from './state-machine-elements';
import { createPseudostateNode, createSimpleStateNode, createFinalStateNode } from './state-machine-renderer';

/**
 * The marker that a palette symbol carries in its `addInfo`; the UML state machine module turns a symbol with this marker into a
 * model element when it is dropped on the diagram.
 *
 * @private
 */
export const umlStateMachineSymbolKey: string = 'umlStateMachineSymbol';

/**
 * Describes one symbol of the UML state machine palette.
 *
 * @private
 */
interface UmlSymbolDefinition {
    kind: string;
    title: string;
    state?: UmlStateType;
    pseudostate?: UmlStatePseudostateType;
}

const definitions: UmlSymbolDefinition[] = [
    { kind: 'Simple', title: 'Simple state', state: UmlStateType.Simple },
    { kind: 'Composite', title: 'Composite state', state: UmlStateType.Composite },
    { kind: 'Orthogonal', title: 'Orthogonal state', state: UmlStateType.Orthogonal },
    { kind: 'Final', title: 'Final state', state: UmlStateType.Final },
    { kind: 'Submachine', title: 'Submachine state', state: UmlStateType.Submachine },
    { kind: 'Initial', title: 'Initial', pseudostate: UmlStatePseudostateType.Initial },
    { kind: 'Choice', title: 'Choice', pseudostate: UmlStatePseudostateType.Choice },
    { kind: 'Junction', title: 'Junction', pseudostate: UmlStatePseudostateType.Junction },
    { kind: 'Fork', title: 'Fork', pseudostate: UmlStatePseudostateType.Fork },
    { kind: 'Join', title: 'Join', pseudostate: UmlStatePseudostateType.Join },
    { kind: 'ShallowHistory', title: 'Shallow history', pseudostate: UmlStatePseudostateType.ShallowHistory },
    { kind: 'DeepHistory', title: 'Deep history', pseudostate: UmlStatePseudostateType.DeepHistory },
    { kind: 'EntryPoint', title: 'Entry point', pseudostate: UmlStatePseudostateType.EntryPoint },
    { kind: 'ExitPoint', title: 'Exit point', pseudostate: UmlStatePseudostateType.ExitPoint },
    { kind: 'Terminate', title: 'Terminate', pseudostate: UmlStatePseudostateType.Terminate }
];

/**
 * Returns the symbols of the UML state machine palette: the five state kinds, every pseudostate type and a transition. Pass the
 * result as `symbols` of a palette of the symbol palette. When a symbol is dropped on a diagram that has the `UmlStateMachine`
 * module, the module adds the matching model element with a generated ID; dropped on a region, the element belongs to that region.
 *
 * @returns {(NodeModel | ConnectorModel)[]} The symbols.
 */
export function getUmlStateMachineSymbols(): (NodeModel | ConnectorModel)[] {
    const symbols: (NodeModel | ConnectorModel)[] = definitions.map((d: UmlSymbolDefinition): NodeModel => {
        let node: NodeModel;
        if (d.state === UmlStateType.Final) {
            node = createFinalStateNode({ id: 'symbol', type: d.state } as UmlStateModel);
        } else if (d.state) {
            node = createSimpleStateNode({ id: 'symbol', name: d.title, type: d.state === UmlStateType.Submachine ? d.state : undefined } as
                UmlStateModel, false);
        } else {
            node = createPseudostateNode({ id: 'symbol', type: d.pseudostate } as UmlStatePseudostateModel);
        }
        if (!node) {
            // Entry and exit points are ports of a state when drawn; the palette shows them as a small circle, with a cross for an exit.
            node = { width: 14, height: 14, shape: { type: 'Basic', shape: 'Ellipse' },
                style: { fill: '#ffffff', strokeColor: '#000000', strokeWidth: 1 },
                annotations: d.pseudostate === UmlStatePseudostateType.ExitPoint ? [{ content: 'x' }] : [] };
        }
        node.id = 'uml_' + d.kind;
        // A palette symbol shows plain text: the IDs and the interaction constraints of the generated annotations are left out.
        node.annotations = (node.annotations || []).map((a: ShapeAnnotationModel): ShapeAnnotationModel =>
            ({ content: a.content, offset: a.offset, horizontalAlignment: a.horizontalAlignment, verticalAlignment: a.verticalAlignment,
                margin: a.margin, style: extend({}, a.style, { fontSize: 10 }, true) as TextStyleModel }));
        node.offsetX = node.width / 2;
        node.offsetY = node.height / 2;
        node.addInfo = { [umlStateMachineSymbolKey]: d.kind };
        return node;
    });
    symbols.push({
        id: 'uml_Transition', type: 'Straight', sourcePoint: { x: 0, y: 0 }, targetPoint: { x: 50, y: 50 },
        style: { strokeColor: '#000000', strokeWidth: 1 },
        targetDecorator: { shape: 'OpenArrow', style: { fill: '#000000', strokeColor: '#000000', strokeWidth: 1 } },
        addInfo: { [umlStateMachineSymbolKey]: 'Transition' }
    } as ConnectorModel);
    return symbols;
}
