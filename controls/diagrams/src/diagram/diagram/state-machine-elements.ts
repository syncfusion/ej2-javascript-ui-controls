import { Property, ChildProperty, Complex, Collection } from '@syncfusion/ej2-base';
import { ShapeStyle, StrokeStyle, TextStyle } from '../core/appearance';
import { ShapeStyleModel, StrokeStyleModel, TextStyleModel } from '../core/appearance-model';
import { UmlStateModel, UmlStatePseudostateModel, UmlStateTransitionModel, UmlStateRegionModel, UmlStateInternalTransitionModel, UmlStateNoteModel, UmlStateBehaviorModel, UmlStateMachineDiagramModel, UmlStateMachineLayoutModel } from './state-machine-elements-model';
import { DiagramAction, EventState, LayoutType, LayoutOrientation, Orientation, Segments } from '../enum/enum';

/**
 * Defines the kind of a UML state.
 */
export enum UmlStateType {
    /** A state without regions. */
    Simple = 'Simple',
    /** A state with one region. */
    Composite = 'Composite',
    /** A state with two or more regions. */
    Orthogonal = 'Orthogonal',
    /** A final state. */
    Final = 'Final',
    /** A state that refers to another state machine. */
    Submachine = 'Submachine'
}

/**
 * Defines the kind of a state behavior.
 */
export enum UmlStateBehaviorType {
    /** Entry behavior. */
    Entry = 'Entry',
    /** Do behavior. */
    Do = 'Do',
    /** Exit behavior. */
    Exit = 'Exit'
}

/**
 * Defines how the regions of a state are divided.
 */
export enum UmlStateRegionOrientation {
    /** Regions are stacked top to bottom and separators run horizontally. */
    Horizontal = 'Horizontal',
    /** Regions are side by side and separators run vertically. */
    Vertical = 'Vertical'
}

/**
 * Defines the kind of a UML pseudostate.
 */
export enum UmlStatePseudostateType {
    /** Initial pseudostate. */
    Initial = 'Initial',
    /** Choice pseudostate. */
    Choice = 'Choice',
    /** Junction pseudostate. */
    Junction = 'Junction',
    /** Fork pseudostate. */
    Fork = 'Fork',
    /** Join pseudostate. */
    Join = 'Join',
    /** Shallow history pseudostate. */
    ShallowHistory = 'ShallowHistory',
    /** Deep history pseudostate. */
    DeepHistory = 'DeepHistory',
    /** Entry point docked to a state border. */
    EntryPoint = 'EntryPoint',
    /** Exit point docked to a state border. */
    ExitPoint = 'ExitPoint',
    /** Terminate pseudostate. */
    Terminate = 'Terminate'
}

/**
 * Defines the classification of the event that triggers a transition.
 */
export enum UmlStateEventType {
    /** Call event. */
    Call = 'Call',
    /** Change event, specified as `when(...)`. */
    Change = 'Change',
    /** Signal event. */
    Signal = 'Signal',
    /** Time event, specified as `after(...)`. */
    Time = 'Time',
    /** Any receive event. */
    AnyReceive = 'AnyReceive'
}

/**
 * Defines the kind of a transition.
 */
export enum UmlStateTransitionKind {
    /** External transition. */
    External = 'External',
    /** Local transition. */
    Local = 'Local',
    /** Internal transition, shown in the state compartment. */
    Internal = 'Internal'
}

/**
 * Defines which parts of a transition are shown in its label.
 */
export enum UmlStateLabelDisplay {
    /** Shows trigger, guard and effect. */
    Full = 'Full',
    /** Shows trigger and guard. */
    TriggerGuard = 'TriggerGuard',
    /** Shows the trigger only. */
    TriggerOnly = 'TriggerOnly',
    /** Shows no label. */
    None = 'None'
}

/**
 * Defines how rule violations are handled.
 */
export enum UmlStateValidationMode {
    /** Blocks an action that violates an error rule. */
    Strict = 'Strict',
    /** Reports violations and applies the action. */
    Warn = 'Warn',
    /** Does not validate. */
    None = 'None'
}

/**
 * Defines the types of elements managed by the state machine runtime APIs.
 */
export enum UmlStateMachineElementType {
    /** A state. */
    State = 'State',
    /** A pseudostate. */
    Pseudostate = 'Pseudostate',
    /** A transition. */
    Transition = 'Transition',
    /** A region of a state. */
    Region = 'Region',
    /** An internal transition of a state. */
    InternalTransition = 'InternalTransition',
    /** A note. */
    Note = 'Note'
}

/**
 * Defines the validation rules of a state machine.
 */
export enum UmlStateMachineRule {
    /** An ID is used twice or uses the reserved `sm_` prefix. */
    DuplicateId = 'DuplicateId',
    /** A transition or note link refers to an element that does not exist. */
    UnresolvedEndpoint = 'UnresolvedEndpoint',
    /** An element is added to an owner that cannot own it. */
    InvalidOwner = 'InvalidOwner',
    /** A state other than a final state has no name. */
    StateNameMissing = 'StateNameMissing',
    /** The state type does not match its region count. */
    RegionCountMismatch = 'RegionCountMismatch',
    /** A state has more than one behavior of the same type. */
    BehaviorDuplicate = 'BehaviorDuplicate',
    /** An initial pseudostate breaks the rules of UML. */
    InitialInvalid = 'InitialInvalid',
    /** A final state has an outgoing transition. */
    FinalOutgoing = 'FinalOutgoing',
    /** A final state has behaviors or internal transitions. */
    FinalHasBehavior = 'FinalHasBehavior',
    /** A terminate pseudostate has an outgoing transition. */
    TerminateOutgoing = 'TerminateOutgoing',
    /** A choice has no incoming or no outgoing transition. */
    ChoiceInvalid = 'ChoiceInvalid',
    /** A choice has more than one else branch. */
    ChoiceElseCount = 'ChoiceElseCount',
    /** An outgoing transition of a choice has no guard. */
    ChoiceGuardMissing = 'ChoiceGuardMissing',
    /** A junction has no incoming or no outgoing transition. */
    JunctionInvalid = 'JunctionInvalid',
    /** A fork breaks the rules of UML. */
    ForkInvalid = 'ForkInvalid',
    /** A join breaks the rules of UML. */
    JoinInvalid = 'JoinInvalid',
    /** A transition leaving a pseudostate has a trigger. */
    PseudostateTrigger = 'PseudostateTrigger',
    /** Two transitions from one source may both fire. */
    OverlappingGuards = 'OverlappingGuards',
    /** A label cannot be parsed. */
    LabelParse = 'LabelParse',
    /** An element in a region has no offset. */
    ChildOffsetMissing = 'ChildOffsetMissing',
    /** An internal or local transition is not valid for its state. */
    InvalidInternalTransition = 'InvalidInternalTransition',
    /** A transition connects two regions directly. */
    CrossRegionTransition = 'CrossRegionTransition',
    /** Fork outgoing transitions target the same region. */
    ForkSameRegion = 'ForkSameRegion',
    /** Join incoming transitions come from the same region. */
    JoinSameRegion = 'JoinSameRegion',
    /** A history pseudostate is not in a composite or orthogonal region. */
    HistoryOwner = 'HistoryOwner',
    /** A region has more than one history pseudostate of one kind. */
    HistoryDuplicate = 'HistoryDuplicate',
    /** A history pseudostate has an invalid outgoing transition. */
    HistoryOutgoing = 'HistoryOutgoing',
    /** An entry or exit point is not owned by a valid state. */
    ConnectionPointOwner = 'ConnectionPointOwner',
    /** A transition uses an entry or exit point in the wrong direction. */
    ConnectionPointDirection = 'ConnectionPointDirection',
    /** A submachine reference cannot be resolved. */
    SubmachineUnresolved = 'SubmachineUnresolved',
    /** A submachine state has regions. */
    SubmachineHasRegions = 'SubmachineHasRegions',
    /** An element to update or remove does not exist. */
    ElementNotFound = 'ElementNotFound',
    /** An update tried to change an ID. */
    IdImmutable = 'IdImmutable'
}

/**
 * The default English validation messages, keyed by rule name (or by rule name plus a variant).
 * `{0}` is the element ID and `{1}` the first related element ID. They are copied into the Diagram localization table.
 *
 * @private
 */
export const umlStateMachineMessages: { [key: string]: string } = {
    DuplicateId: 'The ID "{0}" is already used or reserved by the sm_ prefix.',
    UnresolvedEndpoint: 'Element "{0}" refers to "{1}", which does not exist.',
    InvalidOwner: 'Element "{0}" cannot be placed in the given owner.',
    ElementNotFound: 'Element "{0}" does not exist.',
    IdImmutable: 'The ID of element "{0}" cannot be changed.',
    StateNameMissing: 'State "{0}" needs a name.',
    RegionCountMismatch: 'The type of state "{0}" does not match its number of regions.',
    BehaviorDuplicate: 'State "{0}" has more than one behavior of the same type.',
    InitialInvalid: 'Initial pseudostate "{0}" needs exactly one outgoing transition without trigger or guard, no incoming transition, and must be the only initial pseudostate of its region.',
    FinalOutgoing: 'Final state "{0}" cannot have outgoing transitions.',
    FinalHasBehavior: 'Final state "{0}" cannot have entry, do or exit behaviors or internal transitions.',
    TerminateOutgoing: 'Terminate pseudostate "{0}" cannot have outgoing transitions.',
    ChoiceInvalid: 'Choice "{0}" needs at least one incoming and one outgoing transition.',
    ChoiceElseCount: 'Choice "{0}" has more than one else branch.',
    ChoiceGuardMissing: 'Transition "{0}" leaves choice "{1}" and should have a guard.',
    JunctionInvalid: 'Junction "{0}" needs at least one incoming and one outgoing transition.',
    ForkInvalid: 'Fork "{0}" needs one incoming and at least two outgoing transitions.',
    ForkInvalidIncoming: 'Fork "{0}" can have only one incoming transition.',
    ForkInvalidTarget: 'Transition "{0}" leaves fork "{1}" and must target a state.',
    ForkInvalidLabel: 'Transition "{0}" leaves fork "{1}" and cannot have a trigger or guard.',
    JoinInvalid: 'Join "{0}" needs at least two incoming transitions and one outgoing transition.',
    JoinInvalidOutgoing: 'Join "{0}" can have only one outgoing transition.',
    JoinInvalidSource: 'Transition "{0}" enters join "{1}" and must come from a state without a trigger or guard.',
    JoinInvalidTrigger: 'Transition "{0}" leaves join "{1}" and cannot have a trigger.',
    PseudostateTrigger: 'Transition "{0}" leaves pseudostate "{1}" and cannot have a trigger.',
    OverlappingGuards: 'Transitions "{0}" and "{1}" can both fire for the same trigger.',
    LabelParse: 'The label "{0}" cannot be read. Use: trigger [guard] / effect.',
    ChildOffsetMissing: 'Element "{0}" is in a region and has no offsetX and offsetY; it was placed automatically.',
    InvalidInternalTransition: 'Transition "{0}" cannot be a local or internal transition between "{1}" and "{2}".',
    InvalidInternalTransitionLocal: 'Local transition "{0}" must leave a composite or orthogonal state "{1}" to a vertex inside it ("{2}").',
    InvalidInternalTransitionInternal: 'Internal transition "{0}" must start and end at the same state ("{1}", "{2}").',
    CrossRegionTransition: 'Transition "{0}" crosses regions of one state directly ("{1}" to "{2}"). Use a fork or a join.',
    ForkSameRegion: 'Transition "{0}" leaves fork "{1}" into the same region as transition "{2}".',
    JoinSameRegion: 'Transition "{0}" enters join "{1}" from the same region as transition "{2}".',
    HistoryOwner: 'History pseudostate "{0}" must be inside a region.',
    HistoryDuplicate: 'History pseudostate "{0}" repeats "{1}" in the same region.',
    HistoryOutgoingCount: 'Transition "{0}" is a second transition leaving history "{1}".',
    HistoryOutgoingRegion: 'Transition "{0}" leaves the region of history "{1}".',
    ConnectionPointOwner: 'Entry or exit point "{0}" must belong to a composite, orthogonal or submachine state.',
    ConnectionPointDirectionEntryIncoming: 'Transition "{0}" enters entry point "{1}" from inside its state.',
    ConnectionPointDirectionEntryOutgoing: 'Transition "{0}" leaves entry point "{1}" and must end inside its state.',
    ConnectionPointDirectionEntryRegion: 'Transition "{0}" is a second transition from entry point "{1}" into the same region.',
    ConnectionPointDirectionExitIncoming: 'Transition "{0}" enters exit point "{1}" and must start inside its state.',
    ConnectionPointDirectionExitOutgoing: 'Transition "{0}" leaves exit point "{1}" and must end outside its state.',
    SubmachineHasRegions: 'Submachine state "{0}" cannot have regions.',
    SubmachineUnresolved: 'Submachine state "{0}" refers to "{1}", which is not in the submachines list.'
};

/**
 * Defines a behavior (entry, do or exit) of a state. The text is descriptive and is never executed.
 */
export class UmlStateBehavior extends ChildProperty<UmlStateBehavior> {
    /**
     * Defines the type of the behavior.
     *
     * @default 'Entry'
     */
    @Property('Entry')
    public type: UmlStateBehaviorType;

    /**
     * Defines the descriptive text shown after the UML keyword.
     *
     * @default ''
     */
    @Property('')
    public behavior: string;
}

/**
 * Defines an internal transition of a state.
 */
export class UmlStateInternalTransition extends ChildProperty<UmlStateInternalTransition> {
    /**
     * Defines the ID, unique within the owning state.
     *
     * @default ''
     */
    @Property('')
    public id: string;

    /**
     * Defines a single trigger.
     *
     * @default ''
     */
    @Property('')
    public trigger: string;

    /**
     * Defines one or more triggers, shown comma-separated. It takes precedence over `trigger`.
     *
     * @aspDefaultValueIgnore
     * @default undefined
     */
    @Property()
    public triggers: string[];

    /**
     * Defines the guard condition, without brackets.
     *
     * @default ''
     */
    @Property('')
    public guard: string;

    /**
     * Defines the effect text, without the slash. It is never executed.
     *
     * @default ''
     */
    @Property('')
    public effect: string;

    /**
     * Defines the classification of the trigger event.
     *
     * @aspDefaultValueIgnore
     * @default undefined
     */
    @Property()
    public eventType: UmlStateEventType;

    /**
     * Defines the specification of a Time (`after(...)`) or Change (`when(...)`) event.
     *
     * @default ''
     */
    @Property('')
    public specification: string;

    /**
     * Defines application information. It is stored but never read or drawn.
     *
     * @aspDefaultValueIgnore
     * @default undefined
     */
    @Property()
    public addInfo: Object;
}

/**
 * Defines a UML pseudostate.
 */
export class UmlStatePseudostate extends ChildProperty<UmlStatePseudostate> {
    /**
     * Defines the unique ID referenced by transitions.
     *
     * @default ''
     */
    @Property('')
    public id: string;

    /**
     * Defines the kind of the pseudostate.
     *
     * @default 'Initial'
     */
    @Property('Initial')
    public type: UmlStatePseudostateType;

    /**
     * Defines the name, shown beside entry and exit points.
     *
     * @default ''
     */
    @Property('')
    public name: string;

    /**
     * Defines the horizontal position when automatic layout is not used.
     *
     * @aspDefaultValueIgnore
     * @default undefined
     */
    @Property()
    public offsetX: number;

    /**
     * Defines the vertical position when automatic layout is not used.
     *
     * @aspDefaultValueIgnore
     * @default undefined
     */
    @Property()
    public offsetY: number;

    /**
     * Defines the orientation of Fork and Join bars.
     *
     * @aspDefaultValueIgnore
     * @default undefined
     */
    @Property()
    public orientation: Orientation;

    /**
     * Defines the length of a horizontal Fork or Join bar. It is set when the user resizes the bar. Other pseudostates ignore it.
     *
     * @default undefined
     */
    @Property()
    public width: number;

    /**
     * Defines the length of a vertical Fork or Join bar. It is set when the user resizes the bar. Other pseudostates ignore it.
     *
     * @default undefined
     */
    @Property()
    public height: number;

    /**
     * Defines the style of the generated node.
     */
    @Complex<ShapeStyleModel>({}, ShapeStyle)
    public style: ShapeStyle;

    /**
     * Defines the font, size and color of the name.
     */
    @Complex<TextStyleModel>({}, TextStyle)
    public textStyle: TextStyle;

    /**
     * Defines application information. It is stored but never read or drawn.
     *
     * @aspDefaultValueIgnore
     * @default undefined
     */
    @Property()
    public addInfo: Object;
}

/**
 * Defines a UML transition.
 */
export class UmlStateTransition extends ChildProperty<UmlStateTransition> {
    /**
     * Defines the unique ID of the transition.
     *
     * @default ''
     */
    @Property('')
    public id: string;

    /**
     * Defines the ID of the source state or pseudostate.
     *
     * @default ''
     */
    @Property('')
    public sourceId: string;

    /**
     * Defines the ID of the target state or pseudostate.
     *
     * @default ''
     */
    @Property('')
    public targetId: string;

    /**
     * Defines a single trigger. Omit it for a completion transition.
     *
     * @default ''
     */
    @Property('')
    public trigger: string;

    /**
     * Defines one or more triggers, shown comma-separated. It takes precedence over `trigger`.
     *
     * @aspDefaultValueIgnore
     * @default undefined
     */
    @Property()
    public triggers: string[];

    /**
     * Defines the guard condition, without brackets. The value `else` marks the default branch of a choice.
     *
     * @default ''
     */
    @Property('')
    public guard: string;

    /**
     * Defines the effect text, without the slash. It is never executed.
     *
     * @default ''
     */
    @Property('')
    public effect: string;

    /**
     * Defines the classification of the trigger event.
     *
     * @aspDefaultValueIgnore
     * @default undefined
     */
    @Property()
    public eventType: UmlStateEventType;

    /**
     * Defines the specification of a Time (`after(...)`) or Change (`when(...)`) event.
     *
     * @default ''
     */
    @Property('')
    public specification: string;

    /**
     * Defines the kind of the transition.
     *
     * @default 'External'
     */
    @Property('External')
    public kind: UmlStateTransitionKind;

    /**
     * Defines an optional source port override.
     *
     * @default ''
     */
    @Property('')
    public sourcePortId: string;

    /**
     * Defines an optional target port override.
     *
     * @default ''
     */
    @Property('')
    public targetPortId: string;

    /**
     * Defines the routing of the connector.
     *
     * @default 'Orthogonal'
     */
    @Property('Orthogonal')
    public connectorType: Segments;

    /**
     * Defines which parts of the label are shown. It overrides the value of the model.
     *
     * @aspDefaultValueIgnore
     * @default undefined
     */
    @Property()
    public labelDisplay: UmlStateLabelDisplay;

    /**
     * Defines the style of the generated connector.
     */
    @Complex<StrokeStyleModel>({}, StrokeStyle)
    public style: StrokeStyle;

    /**
     * Defines the font, size and color of the label.
     */
    @Complex<TextStyleModel>({}, TextStyle)
    public textStyle: TextStyle;

    /**
     * Defines application information. It is stored but never read or drawn.
     *
     * @aspDefaultValueIgnore
     * @default undefined
     */
    @Property()
    public addInfo: Object;
}

/**
 * Defines a UML note.
 */
export class UmlStateNote extends ChildProperty<UmlStateNote> {
    /**
     * Defines the unique ID of the note.
     *
     * @default ''
     */
    @Property('')
    public id: string;

    /**
     * Defines the text of the note.
     *
     * @default ''
     */
    @Property('')
    public text: string;

    /**
     * Defines the IDs of the elements the note is linked to with dashed lines.
     *
     * @aspDefaultValueIgnore
     * @default undefined
     */
    @Property()
    public annotatedElementIds: string[];

    /**
     * Defines the horizontal position.
     *
     * @aspDefaultValueIgnore
     * @default undefined
     */
    @Property()
    public offsetX: number;

    /**
     * Defines the vertical position.
     *
     * @aspDefaultValueIgnore
     * @default undefined
     */
    @Property()
    public offsetY: number;

    /**
     * Defines the width.
     *
     * @aspDefaultValueIgnore
     * @default undefined
     */
    @Property()
    public width: number;

    /**
     * Defines the height.
     *
     * @aspDefaultValueIgnore
     * @default undefined
     */
    @Property()
    public height: number;

    /**
     * Defines the style of the note.
     */
    @Complex<ShapeStyleModel>({}, ShapeStyle)
    public style: ShapeStyle;

    /**
     * Defines application information. It is stored but never read or drawn.
     *
     * @aspDefaultValueIgnore
     * @default undefined
     */
    @Property()
    public addInfo: Object;
}

/**
 * Defines a state owned by a region. It is the same type as `UmlStateModel`.
 *
 * A state holds regions and a region holds states. The wrapper generators follow only collections whose type name
 * contains "Model", so this name ends that loop for them.
 */
export type UmlRegionChildState = UmlStateModel;

/**
 * Defines a region of a composite or orthogonal state.
 */
export class UmlStateRegion extends ChildProperty<UmlStateRegion> {
    /**
     * Defines the ID, unique within the owning state.
     *
     * @default ''
     */
    @Property('')
    public id: string;

    /**
     * Defines the title shown inside the region.
     *
     * @default ''
     */
    @Property('')
    public name: string;

    /**
     * Defines the states owned by the region.
     */
    @Collection<UmlRegionChildState>([], undefined)
    public states: UmlRegionChildState[];

    /**
     * Defines the pseudostates owned by the region. Entry and exit points are not allowed here.
     */
    @Collection<UmlStatePseudostateModel>([], UmlStatePseudostate)
    public pseudostates: UmlStatePseudostateModel[];

    /**
     * Defines the transitions whose source and target are inside the region.
     */
    @Collection<UmlStateTransitionModel>([], UmlStateTransition)
    public transitions: UmlStateTransitionModel[];

    /**
     * Defines the font, size and color of the region title.
     */
    @Complex<TextStyleModel>({}, TextStyle)
    public textStyle: TextStyle;

    /**
     * Defines application information. It is stored but never read or drawn.
     *
     * @aspDefaultValueIgnore
     * @default undefined
     */
    @Property()
    public addInfo: Object;
}

/**
 * Defines a UML state.
 */
export class UmlState extends ChildProperty<UmlState> {
    /**
     * Defines the unique ID referenced by transitions.
     *
     * @default ''
     */
    @Property('')
    public id: string;

    /**
     * Defines the name shown in the state. It is required except for final states.
     *
     * @default ''
     */
    @Property('')
    public name: string;

    /**
     * Defines the kind of the state. When omitted it is derived from the region count.
     *
     * @aspDefaultValueIgnore
     * @default undefined
     */
    @Property()
    public type: UmlStateType;

    /**
     * Defines the entry, do and exit behaviors.
     */
    @Collection<UmlStateBehaviorModel>([], UmlStateBehavior)
    public behaviors: UmlStateBehaviorModel[];

    /**
     * Defines the internal transitions, shown after the behaviors.
     */
    @Collection<UmlStateInternalTransitionModel>([], UmlStateInternalTransition)
    public internalTransitions: UmlStateInternalTransitionModel[];

    /**
     * Defines the nested regions.
     */
    @Collection<UmlStateRegionModel>([], UmlStateRegion)
    public regions: UmlStateRegionModel[];

    /**
     * Defines how the regions are divided.
     *
     * @default 'Vertical'
     */
    @Property('Vertical')
    public regionOrientation: UmlStateRegionOrientation;

    /**
     * Defines the entry and exit points docked to the border of the state.
     */
    @Collection<UmlStatePseudostateModel>([], UmlStatePseudostate)
    public connectionPoints: UmlStatePseudostateModel[];

    /**
     * Defines the ID of the referenced state machine when the type is Submachine.
     *
     * @default ''
     */
    @Property('')
    public submachineId: string;

    /**
     * Defines the horizontal position when automatic layout is not used.
     *
     * @aspDefaultValueIgnore
     * @default undefined
     */
    @Property()
    public offsetX: number;

    /**
     * Defines the vertical position when automatic layout is not used.
     *
     * @aspDefaultValueIgnore
     * @default undefined
     */
    @Property()
    public offsetY: number;

    /**
     * Defines the width. When omitted the state fits its content.
     *
     * @aspDefaultValueIgnore
     * @default undefined
     */
    @Property()
    public width: number;

    /**
     * Defines the height. When omitted the state fits its content.
     *
     * @aspDefaultValueIgnore
     * @default undefined
     */
    @Property()
    public height: number;

    /**
     * Defines the style of the generated node.
     */
    @Complex<ShapeStyleModel>({}, ShapeStyle)
    public style: ShapeStyle;

    /**
     * Defines whether a composite or orthogonal state is expanded.
     *
     * @default true
     */
    @Property(true)
    public isExpanded: boolean;

    /**
     * Defines whether the behavior compartment is shown. It overrides the value of the model.
     *
     * @aspDefaultValueIgnore
     * @default undefined
     */
    @Property()
    public showBehaviors: boolean;

    /**
     * Defines the font, size and color of the name, behaviors and internal transitions.
     */
    @Complex<TextStyleModel>({}, TextStyle)
    public textStyle: TextStyle;

    /**
     * Defines application information. It is stored but never read or drawn.
     *
     * @aspDefaultValueIgnore
     * @default undefined
     */
    @Property()
    public addInfo: Object;
}

/**
 * Defines the root layout settings of a state machine.
 */
export class UmlStateMachineLayout extends ChildProperty<UmlStateMachineLayout> {
    /**
     * Defines whether root elements without offsets are placed by layout.
     *
     * @default false
     */
    @Property(false)
    public enabled: boolean;

    /**
     * Defines the layout type.
     *
     * @default 'ComplexHierarchicalTree'
     */
    @Property('ComplexHierarchicalTree')
    public type: LayoutType;

    /**
     * Defines the direction of the layout.
     *
     * @default 'TopToBottom'
     */
    @Property('TopToBottom')
    public orientation: LayoutOrientation;

    /**
     * Defines the minimum horizontal space between laid out elements. It grows to the width of the widest transition label.
     *
     * @default 50
     */
    @Property(50)
    public horizontalSpacing: number;

    /**
     * Defines the minimum vertical space between laid out elements.
     *
     * @default 50
     */
    @Property(50)
    public verticalSpacing: number;
}

/**
 * Defines a UML state machine diagram.
 */
export class UmlStateMachineDiagram extends ChildProperty<UmlStateMachineDiagram> {
    /**
     * Defines the identifier of the state machine. It is stored but not drawn.
     *
     * @default ''
     */
    @Property('')
    public id: string;

    /**
     * Defines the name of the state machine. It is stored but not drawn.
     *
     * @default ''
     */
    @Property('')
    public name: string;

    /**
     * Defines the states at the root.
     */
    @Collection<UmlStateModel>([], UmlState)
    public states: UmlStateModel[];

    /**
     * Defines the pseudostates at the root.
     */
    @Collection<UmlStatePseudostateModel>([], UmlStatePseudostate)
    public pseudostates: UmlStatePseudostateModel[];

    /**
     * Defines the transitions at the root, including every transition that crosses a state border.
     */
    @Collection<UmlStateTransitionModel>([], UmlStateTransition)
    public transitions: UmlStateTransitionModel[];

    /**
     * Defines the notes.
     */
    @Collection<UmlStateNoteModel>([], UmlStateNote)
    public notes: UmlStateNoteModel[];

    /**
     * Defines the state machines referenced by `submachineId`.
     */
    @Collection<UmlStateMachineDiagramModel>([], UmlStateMachineDiagram)
    public submachines: UmlStateMachineDiagramModel[];

    /**
     * Defines how rule violations are handled.
     *
     * @default 'Strict'
     */
    @Property('Strict')
    public validationMode: UmlStateValidationMode;

    /**
     * Defines which parts of transition labels are shown.
     *
     * @default 'Full'
     */
    @Property('Full')
    public labelDisplay: UmlStateLabelDisplay;

    /**
     * Defines whether behavior compartments are shown.
     *
     * @default true
     */
    @Property(true)
    public showBehaviors: boolean;

    /**
     * Defines the layout of the root elements.
     */
    @Complex<UmlStateMachineLayoutModel>({} as UmlStateMachineLayoutModel, UmlStateMachineLayout)
    public layout: UmlStateMachineLayoutModel;

    /**
     * Defines application information. It is stored but never read or drawn.
     *
     * @aspDefaultValueIgnore
     * @default undefined
     */
    @Property()
    public addInfo: Object;
}

// The decorators above run before the referenced class exists, so the collection types are registered again here.
Collection<UmlState>([], UmlState)(UmlStateRegion.prototype, 'states');
Collection<UmlStateRegion>([], UmlStateRegion)(UmlState.prototype, 'regions');
Collection<UmlStateMachineDiagram>([], UmlStateMachineDiagram)(UmlStateMachineDiagram.prototype, 'submachines');

/**
 * Returns true when a saved state machine model holds no element and no setting that differs from its default, so it can be
 * left out of the saved diagram (R7.2). It is a plain check on JSON data and needs no injected module.
 *
 * @param {object} model - The cloned or parsed model.
 * @returns {boolean} True when the model is empty.
 * @private
 */
export function isEmptyUmlStateMachineModel(model: object): boolean {
    if (!model) {
        return true;
    }
    // A model that still is a ChildProperty (the preventDefaults clone) holds a reference to its Diagram, so its values are read.
    const plain: { [key: string]: unknown } = JSON.parse(JSON.stringify(model, (key: string, value: unknown): unknown => {
        const child: { properties?: object; controlParent?: object } = value as { properties?: object; controlParent?: object };
        return child && typeof child === 'object' && child.properties && child.controlParent ? child.properties : value;
    }));
    const defaults: { [key: string]: unknown } = { id: '', name: '', validationMode: 'Strict', labelDisplay: 'Full', showBehaviors: true };
    const layoutDefaults: { [key: string]: unknown } = { enabled: false, type: 'ComplexHierarchicalTree', orientation: 'TopToBottom',
        horizontalSpacing: 50, verticalSpacing: 50 };
    return Object.keys(plain).every((key: string) => {
        const value: unknown = plain[key as string];
        if (value === undefined || value === null) {
            return true;
        }
        if (Array.isArray(value)) {
            return value.length === 0;
        }
        if (key === 'layout') {
            const layout: { [key: string]: unknown } = value as { [key: string]: unknown };
            return Object.keys(layout).every((k: string) => layout[k as string] === undefined ||
                layout[k as string] === layoutDefaults[k as string]);
        }
        return Object.prototype.hasOwnProperty.call(defaults, key) && defaults[key as string] === value;
    });
}

/**
 * Identifies the owner of a state machine element. Both values empty means the root.
 */
export interface UmlStateMachineOwner {
    /** The owning state, for a region or a connection point. */
    stateId?: string;
    /** The owning region. */
    regionId?: string;
}

/**
 * Any element managed by the state machine runtime APIs.
 */
export type UmlStateMachineElement = UmlStateModel | UmlStatePseudostateModel | UmlStateTransitionModel |
UmlStateRegionModel | UmlStateInternalTransitionModel | UmlStateNoteModel;

/**
 * An element of the state machine with its owner, as returned by `getStateMachineElement`.
 */
export interface UmlStateMachineElementInfo {
    /** A copy of the element. */
    element: UmlStateMachineElement;
    /** The owner of the element. */
    owner: UmlStateMachineOwner;
}

/**
 * Describes one violation of a state machine rule.
 */
export interface UmlStateMachineValidationResult {
    /** The violated rule. */
    rule: UmlStateMachineRule;
    /** The severity of the violation. */
    severity: 'Error' | 'Warning';
    /** The localized message. */
    message: string;
    /** The type of the element the violation belongs to. */
    elementType: UmlStateMachineElementType;
    /** The ID of the element the violation belongs to. */
    elementId: string;
    /** The IDs of other elements involved. */
    relatedElementIds: string[];
}

/**
 * Event arguments of the `stateMachineElementChange` event.
 */
export interface IUmlStateMachineElementChangeEventArgs {
    /** The type of the changed element. */
    elementType: UmlStateMachineElementType;
    /** The ID of the changed element. */
    elementId: string;
    /** The kind of change. */
    action: 'Add' | 'Update' | 'Remove' | 'Reparent';
    /** The element after the change, or before it for Remove. */
    element: UmlStateMachineElement;
    /** The changed properties before the change. */
    oldValue?: Partial<UmlStateMachineElement>;
    /** The changed properties after the change. */
    newValue?: Partial<UmlStateMachineElement>;
    /** The previous owner, for Reparent only. */
    oldOwner?: UmlStateMachineOwner;
    /** The owner of the element. */
    owner: UmlStateMachineOwner;
    /** Where the change comes from. */
    source: 'Api' | 'Interaction' | 'Load';
    /** The user interaction, when the source is Interaction. */
    interaction?: 'Draw' | 'Reconnect' | 'TextEdit' | 'Drag' | 'Delete' | 'Paste' | 'Expand';
    /** The edited text part, for text edits only. */
    textPart?: 'StateName' | 'Behavior' | 'InternalTransition' | 'TransitionLabel' | 'PseudostateName' | 'RegionName';
    /** The action that caused the change. */
    cause: DiagramAction;
    /** Changing or Changed. */
    state: EventState;
    /** The IDs of the generated primitives, in the Changed state only. */
    generatedIds?: string[];
    /** Set to true in the Changing state to cancel the change. */
    cancel: boolean;
}

/**
 * Event arguments of the `stateMachineValidation` event.
 */
export interface IUmlStateMachineValidationEventArgs {
    /** The violated rule. */
    rule: UmlStateMachineRule;
    /** The severity of the violation. */
    severity: 'Error' | 'Warning';
    /** The localized message. */
    message: string;
    /** The type of the element the violation belongs to. */
    elementType: UmlStateMachineElementType;
    /** The ID of the element the violation belongs to. */
    elementId: string;
    /** The IDs of other elements involved. */
    relatedElementIds: string[];
    /** The action that was attempted. */
    attemptedAction?: 'Add' | 'Update' | 'Remove' | 'Reparent';
    /** Where the violation was found. */
    source: 'Api' | 'Interaction' | 'Load' | 'Validate';
    /** True blocks the action. The default is true in Strict mode and false in Warn mode. */
    cancel: boolean;
}
