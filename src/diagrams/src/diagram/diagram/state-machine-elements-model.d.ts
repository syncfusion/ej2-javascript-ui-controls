import { Property, ChildProperty, Complex, Collection } from '@syncfusion/ej2-base';import { ShapeStyle, StrokeStyle, TextStyle } from '../core/appearance';import { ShapeStyleModel, StrokeStyleModel, TextStyleModel } from '../core/appearance-model';import { DiagramAction, EventState, LayoutType, LayoutOrientation, Orientation, Segments } from '../enum/enum';
import {UmlStateBehaviorType,UmlStateEventType,UmlStatePseudostateType,UmlStateTransitionKind,UmlStateLabelDisplay,UmlRegionChildState,UmlStateType,UmlStateRegionOrientation,UmlStateValidationMode} from "./state-machine-elements";

/**
 * Interface for a class UmlStateBehavior
 */
export interface UmlStateBehaviorModel {

    /**
     * Defines the type of the behavior.
     *
     * @default 'Entry'
     */
    type?: UmlStateBehaviorType;

    /**
     * Defines the descriptive text shown after the UML keyword.
     *
     * @default ''
     */
    behavior?: string;

}

/**
 * Interface for a class UmlStateInternalTransition
 */
export interface UmlStateInternalTransitionModel {

    /**
     * Defines the ID, unique within the owning state.
     *
     * @default ''
     */
    id?: string;

    /**
     * Defines a single trigger.
     *
     * @default ''
     */
    trigger?: string;

    /**
     * Defines one or more triggers, shown comma-separated. It takes precedence over `trigger`.
     *
     * @aspDefaultValueIgnore
     * @default undefined
     */
    triggers?: string[];

    /**
     * Defines the guard condition, without brackets.
     *
     * @default ''
     */
    guard?: string;

    /**
     * Defines the effect text, without the slash. It is never executed.
     *
     * @default ''
     */
    effect?: string;

    /**
     * Defines the classification of the trigger event.
     *
     * @aspDefaultValueIgnore
     * @default undefined
     */
    eventType?: UmlStateEventType;

    /**
     * Defines the specification of a Time (`after(...)`) or Change (`when(...)`) event.
     *
     * @default ''
     */
    specification?: string;

    /**
     * Defines application information. It is stored but never read or drawn.
     *
     * @aspDefaultValueIgnore
     * @default undefined
     */
    addInfo?: Object;

}

/**
 * Interface for a class UmlStatePseudostate
 */
export interface UmlStatePseudostateModel {

    /**
     * Defines the unique ID referenced by transitions.
     *
     * @default ''
     */
    id?: string;

    /**
     * Defines the kind of the pseudostate.
     *
     * @default 'Initial'
     */
    type?: UmlStatePseudostateType;

    /**
     * Defines the name, shown beside entry and exit points.
     *
     * @default ''
     */
    name?: string;

    /**
     * Defines the horizontal position when automatic layout is not used.
     *
     * @aspDefaultValueIgnore
     * @default undefined
     */
    offsetX?: number;

    /**
     * Defines the vertical position when automatic layout is not used.
     *
     * @aspDefaultValueIgnore
     * @default undefined
     */
    offsetY?: number;

    /**
     * Defines the orientation of Fork and Join bars.
     *
     * @aspDefaultValueIgnore
     * @default undefined
     */
    orientation?: Orientation;

    /**
     * Defines the length of a horizontal Fork or Join bar. It is set when the user resizes the bar. Other pseudostates ignore it.
     *
     * @default undefined
     */
    width?: number;

    /**
     * Defines the length of a vertical Fork or Join bar. It is set when the user resizes the bar. Other pseudostates ignore it.
     *
     * @default undefined
     */
    height?: number;

    /**
     * Defines the style of the generated node.
     */
    style?: ShapeStyle;

    /**
     * Defines the font, size and color of the name.
     */
    textStyle?: TextStyle;

    /**
     * Defines application information. It is stored but never read or drawn.
     *
     * @aspDefaultValueIgnore
     * @default undefined
     */
    addInfo?: Object;

}

/**
 * Interface for a class UmlStateTransition
 */
export interface UmlStateTransitionModel {

    /**
     * Defines the unique ID of the transition.
     *
     * @default ''
     */
    id?: string;

    /**
     * Defines the ID of the source state or pseudostate.
     *
     * @default ''
     */
    sourceId?: string;

    /**
     * Defines the ID of the target state or pseudostate.
     *
     * @default ''
     */
    targetId?: string;

    /**
     * Defines a single trigger. Omit it for a completion transition.
     *
     * @default ''
     */
    trigger?: string;

    /**
     * Defines one or more triggers, shown comma-separated. It takes precedence over `trigger`.
     *
     * @aspDefaultValueIgnore
     * @default undefined
     */
    triggers?: string[];

    /**
     * Defines the guard condition, without brackets. The value `else` marks the default branch of a choice.
     *
     * @default ''
     */
    guard?: string;

    /**
     * Defines the effect text, without the slash. It is never executed.
     *
     * @default ''
     */
    effect?: string;

    /**
     * Defines the classification of the trigger event.
     *
     * @aspDefaultValueIgnore
     * @default undefined
     */
    eventType?: UmlStateEventType;

    /**
     * Defines the specification of a Time (`after(...)`) or Change (`when(...)`) event.
     *
     * @default ''
     */
    specification?: string;

    /**
     * Defines the kind of the transition.
     *
     * @default 'External'
     */
    kind?: UmlStateTransitionKind;

    /**
     * Defines an optional source port override.
     *
     * @default ''
     */
    sourcePortId?: string;

    /**
     * Defines an optional target port override.
     *
     * @default ''
     */
    targetPortId?: string;

    /**
     * Defines the routing of the connector.
     *
     * @default 'Orthogonal'
     */
    connectorType?: Segments;

    /**
     * Defines which parts of the label are shown. It overrides the value of the model.
     *
     * @aspDefaultValueIgnore
     * @default undefined
     */
    labelDisplay?: UmlStateLabelDisplay;

    /**
     * Defines the style of the generated connector.
     */
    style?: StrokeStyle;

    /**
     * Defines the font, size and color of the label.
     */
    textStyle?: TextStyle;

    /**
     * Defines application information. It is stored but never read or drawn.
     *
     * @aspDefaultValueIgnore
     * @default undefined
     */
    addInfo?: Object;

}

/**
 * Interface for a class UmlStateNote
 */
export interface UmlStateNoteModel {

    /**
     * Defines the unique ID of the note.
     *
     * @default ''
     */
    id?: string;

    /**
     * Defines the text of the note.
     *
     * @default ''
     */
    text?: string;

    /**
     * Defines the IDs of the elements the note is linked to with dashed lines.
     *
     * @aspDefaultValueIgnore
     * @default undefined
     */
    annotatedElementIds?: string[];

    /**
     * Defines the horizontal position.
     *
     * @aspDefaultValueIgnore
     * @default undefined
     */
    offsetX?: number;

    /**
     * Defines the vertical position.
     *
     * @aspDefaultValueIgnore
     * @default undefined
     */
    offsetY?: number;

    /**
     * Defines the width.
     *
     * @aspDefaultValueIgnore
     * @default undefined
     */
    width?: number;

    /**
     * Defines the height.
     *
     * @aspDefaultValueIgnore
     * @default undefined
     */
    height?: number;

    /**
     * Defines the style of the note.
     */
    style?: ShapeStyle;

    /**
     * Defines application information. It is stored but never read or drawn.
     *
     * @aspDefaultValueIgnore
     * @default undefined
     */
    addInfo?: Object;

}

/**
 * Interface for a class UmlStateRegion
 */
export interface UmlStateRegionModel {

    /**
     * Defines the ID, unique within the owning state.
     *
     * @default ''
     */
    id?: string;

    /**
     * Defines the title shown inside the region.
     *
     * @default ''
     */
    name?: string;

    /**
     * Defines the states owned by the region.
     */
    states?: UmlRegionChildState[];

    /**
     * Defines the pseudostates owned by the region. Entry and exit points are not allowed here.
     */
    pseudostates?: UmlStatePseudostateModel[];

    /**
     * Defines the transitions whose source and target are inside the region.
     */
    transitions?: UmlStateTransitionModel[];

    /**
     * Defines the font, size and color of the region title.
     */
    textStyle?: TextStyle;

    /**
     * Defines application information. It is stored but never read or drawn.
     *
     * @aspDefaultValueIgnore
     * @default undefined
     */
    addInfo?: Object;

}

/**
 * Interface for a class UmlState
 */
export interface UmlStateModel {

    /**
     * Defines the unique ID referenced by transitions.
     *
     * @default ''
     */
    id?: string;

    /**
     * Defines the name shown in the state. It is required except for final states.
     *
     * @default ''
     */
    name?: string;

    /**
     * Defines the kind of the state. When omitted it is derived from the region count.
     *
     * @aspDefaultValueIgnore
     * @default undefined
     */
    type?: UmlStateType;

    /**
     * Defines the entry, do and exit behaviors.
     */
    behaviors?: UmlStateBehaviorModel[];

    /**
     * Defines the internal transitions, shown after the behaviors.
     */
    internalTransitions?: UmlStateInternalTransitionModel[];

    /**
     * Defines the nested regions.
     */
    regions?: UmlStateRegionModel[];

    /**
     * Defines how the regions are divided.
     *
     * @default 'Vertical'
     */
    regionOrientation?: UmlStateRegionOrientation;

    /**
     * Defines the entry and exit points docked to the border of the state.
     */
    connectionPoints?: UmlStatePseudostateModel[];

    /**
     * Defines the ID of the referenced state machine when the type is Submachine.
     *
     * @default ''
     */
    submachineId?: string;

    /**
     * Defines the horizontal position when automatic layout is not used.
     *
     * @aspDefaultValueIgnore
     * @default undefined
     */
    offsetX?: number;

    /**
     * Defines the vertical position when automatic layout is not used.
     *
     * @aspDefaultValueIgnore
     * @default undefined
     */
    offsetY?: number;

    /**
     * Defines the width. When omitted the state fits its content.
     *
     * @aspDefaultValueIgnore
     * @default undefined
     */
    width?: number;

    /**
     * Defines the height. When omitted the state fits its content.
     *
     * @aspDefaultValueIgnore
     * @default undefined
     */
    height?: number;

    /**
     * Defines the style of the generated node.
     */
    style?: ShapeStyle;

    /**
     * Defines whether a composite or orthogonal state is expanded.
     *
     * @default true
     */
    isExpanded?: boolean;

    /**
     * Defines whether the behavior compartment is shown. It overrides the value of the model.
     *
     * @aspDefaultValueIgnore
     * @default undefined
     */
    showBehaviors?: boolean;

    /**
     * Defines the font, size and color of the name, behaviors and internal transitions.
     */
    textStyle?: TextStyle;

    /**
     * Defines application information. It is stored but never read or drawn.
     *
     * @aspDefaultValueIgnore
     * @default undefined
     */
    addInfo?: Object;

}

/**
 * Interface for a class UmlStateMachineLayout
 */
export interface UmlStateMachineLayoutModel {

    /**
     * Defines whether root elements without offsets are placed by layout.
     *
     * @default false
     */
    enabled?: boolean;

    /**
     * Defines the layout type.
     *
     * @default 'ComplexHierarchicalTree'
     */
    type?: LayoutType;

    /**
     * Defines the direction of the layout.
     *
     * @default 'TopToBottom'
     */
    orientation?: LayoutOrientation;

    /**
     * Defines the minimum horizontal space between laid out elements. It grows to the width of the widest transition label.
     *
     * @default 50
     */
    horizontalSpacing?: number;

    /**
     * Defines the minimum vertical space between laid out elements.
     *
     * @default 50
     */
    verticalSpacing?: number;

}

/**
 * Interface for a class UmlStateMachineDiagram
 */
export interface UmlStateMachineDiagramModel {

    /**
     * Defines the identifier of the state machine. It is stored but not drawn.
     *
     * @default ''
     */
    id?: string;

    /**
     * Defines the name of the state machine. It is stored but not drawn.
     *
     * @default ''
     */
    name?: string;

    /**
     * Defines the states at the root.
     */
    states?: UmlStateModel[];

    /**
     * Defines the pseudostates at the root.
     */
    pseudostates?: UmlStatePseudostateModel[];

    /**
     * Defines the transitions at the root, including every transition that crosses a state border.
     */
    transitions?: UmlStateTransitionModel[];

    /**
     * Defines the notes.
     */
    notes?: UmlStateNoteModel[];

    /**
     * Defines the state machines referenced by `submachineId`.
     */
    submachines?: UmlStateMachineDiagramModel[];

    /**
     * Defines how rule violations are handled.
     *
     * @default 'Strict'
     */
    validationMode?: UmlStateValidationMode;

    /**
     * Defines which parts of transition labels are shown.
     *
     * @default 'Full'
     */
    labelDisplay?: UmlStateLabelDisplay;

    /**
     * Defines whether behavior compartments are shown.
     *
     * @default true
     */
    showBehaviors?: boolean;

    /**
     * Defines the layout of the root elements.
     */
    layout?: UmlStateMachineLayoutModel;

    /**
     * Defines application information. It is stored but never read or drawn.
     *
     * @aspDefaultValueIgnore
     * @default undefined
     */
    addInfo?: Object;

}