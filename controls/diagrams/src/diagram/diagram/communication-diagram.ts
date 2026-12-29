import { Diagram } from '../diagram';
import { Node } from '../objects/node';
import { Connector } from '../objects/connector';
import { NodeModel } from '../objects/node-model';
import { ConnectorModel } from '../objects/connector-model';
import { PathAnnotationModel, ShapeAnnotationModel } from '../objects/annotation-model';
import { DiagramAction, AnnotationConstraints, PortVisibility } from '../enum/enum';
import { DiagramElement } from '../core/elements/diagram-element';
import { Size } from '../primitives/size';
import { PointModel } from '../primitives/point-model';
import { TextStyleModel } from '../core/appearance-model';
import { measureHtmlText } from '../utility/dom-util';
import { ChildProperty, Collection, Complex, Property } from '@syncfusion/ej2-base';
import { ShapeStyle, StrokeStyle, TextStyle } from '../core/appearance';
import { ShapeStyleModel, StrokeStyleModel } from '../core/appearance-model';
import { PointPort } from '../objects/port';
import { PointPortModel } from '../objects/port-model';
import { Segments } from '../enum/enum';
import { cloneObject } from '../utility/base-util';
import { UmlCommunicationParticipantModel, UmlCommunicationLinkModel, UmlCommunicationMessageModel } from './communication-diagram-model';
import { getParticipantShapePath } from './uml-participant-util';
import { HistoryEntry } from './history';

/**
 * Defines the kind of an element of a UML communication diagram that can be added, updated or removed at runtime.
 */
export type UmlCommunicationElementType = 'participant' | 'link' | 'message';

/**
 * Defines the model of any element of a UML communication diagram.
 */
export type UmlCommunicationElementModel = UmlCommunicationParticipantModel | UmlCommunicationLinkModel | UmlCommunicationMessageModel;

/**
 * Defines the kind of a participant in a UML communication diagram.
 * The shapes are shared with the UML sequence diagram stereotypes.
 */
export enum UmlCommunicationParticipantStereotype {
    /** Rendered as a labelled rectangle (Basic Rectangle). */
    Object = 'Object',
    /** Rendered as a UML actor. */
    Actor = 'Actor',
    /** Rendered as a UML boundary. */
    Boundary = 'Boundary',
    /** Rendered as a UML control. */
    Control = 'Control',
    /** Rendered as a UML entity. */
    Entity = 'Entity',
    /** Rendered as a database. */
    Database = 'Database',
    /** Rendered as a collection. */
    Collections = 'Collections',
    /** Rendered as a queue. */
    Queue = 'Queue'
}

/**
 * Defines the direction of a message relative to the link it belongs to.
 */
export enum UmlCommunicationMessageDirection {
    /** The message flows from the link source to the link target. */
    SourceToTarget = 'SourceToTarget',
    /** The message flows from the link target to the link source. */
    TargetToSource = 'TargetToSource'
}

/**
 * Defines the type of a message. Each type has its own arrow character.
 */
export enum UmlCommunicationMessageType {
    /** A synchronous call. */
    Synchronous = 'Synchronous',
    /** An asynchronous signal. */
    Asynchronous = 'Asynchronous',
    /** A reply to an earlier call. */
    Reply = 'Reply'
}

/**
 * Represents a participant (object) of a UML communication diagram.
 */
export class UmlCommunicationParticipant extends ChildProperty<UmlCommunicationParticipant> {
    /**
     * A unique identifier of the participant. It is also the id of the generated node.
     *
     * @default undefined
     */
    @Property(undefined)
    public id: string;

    /**
     * The label of the participant. When empty, `instanceName : classifierName` is used.
     *
     * @default ''
     */
    @Property('')
    public content: string;

    /**
     * The instance name, used to build the label when `content` is empty.
     *
     * @default ''
     */
    @Property('')
    public instanceName: string;

    /**
     * The classifier name, used to build the label when `content` is empty.
     *
     * @default ''
     */
    @Property('')
    public classifierName: string;

    /**
     * The stereotype that decides the shape of the participant.
     *
     * @default 'Object'
     */
    @Property('Object')
    public stereotype: UmlCommunicationParticipantStereotype;

    /**
     * Horizontal position of the participant center. Written back after the participant is dragged.
     *
     * @default undefined
     */
    @Property(undefined)
    public offsetX: number;

    /**
     * Vertical position of the participant center. Written back after the participant is dragged.
     *
     * @default undefined
     */
    @Property(undefined)
    public offsetY: number;

    /**
     * Width of the participant.
     *
     * @default 120
     */
    @Property(120)
    public width: number;

    /**
     * Height of the participant.
     *
     * @default 50
     */
    @Property(50)
    public height: number;

    /**
     * Visual style (fill, stroke) of the generated participant node.
     *
     * @default {}
     */
    @Complex<ShapeStyleModel>({}, ShapeStyle)
    public style: ShapeStyleModel;

    /**
     * Optional fixed connection points of the participant. Links can refer to them with sourcePortID and targetPortID.
     *
     * @aspDefaultValueIgnore
     * @default []
     */
    @Collection<PointPortModel>([], PointPort)
    public ports: PointPortModel[];

    /**
     * Application information. It does not affect the rendering.
     *
     * @aspDefaultValueIgnore
     * @default undefined
     */
    @Property()
    public addInfo: Object;
}

/**
 * Represents a link between two participants of a UML communication diagram.
 */
export class UmlCommunicationLink extends ChildProperty<UmlCommunicationLink> {
    /**
     * A unique identifier of the link. It is also the id of the generated connector.
     *
     * @default undefined
     */
    @Property(undefined)
    public id: string;

    /**
     * The id of the source participant.
     *
     * @default undefined
     */
    @Property(undefined)
    public sourceID: string;

    /**
     * The id of the target participant.
     *
     * @default undefined
     */
    @Property(undefined)
    public targetID: string;

    /**
     * Optional port id on the source participant. Advanced override only.
     *
     * @default undefined
     */
    @Property(undefined)
    public sourcePortID: string;

    /**
     * Optional port id on the target participant. Advanced override only.
     *
     * @default undefined
     */
    @Property(undefined)
    public targetPortID: string;

    /**
     * The routing type of the generated connector. A link from a participant to itself is always orthogonal.
     *
     * @default 'Straight'
     */
    @Property('Straight')
    public type: Segments;

    /**
     * Visual style (stroke) of the generated connector.
     *
     * @default {}
     */
    @Complex<StrokeStyleModel>({}, StrokeStyle)
    public style: StrokeStyleModel;

    /**
     * Text style of the direction arrows of the link, for example `color` and `fontSize`.
     * It applies to the arrows of both directions.
     *
     * @default {}
     */
    @Complex<TextStyleModel>({}, TextStyle)
    public arrowStyle: TextStyleModel;

    /**
     * Application information. It does not affect the rendering.
     *
     * @aspDefaultValueIgnore
     * @default undefined
     */
    @Property()
    public addInfo: Object;
}

/**
 * Represents a message sent over a link of a UML communication diagram.
 */
export class UmlCommunicationMessage extends ChildProperty<UmlCommunicationMessage> {
    /**
     * A unique identifier of the message.
     *
     * @default undefined
     */
    @Property(undefined)
    public id: string;

    /**
     * The id of the link that carries the message.
     *
     * @default undefined
     */
    @Property(undefined)
    public linkID: string;

    /**
     * The sequence number, for example `1.1` or `2a`. It is never parsed from the content.
     *
     * @default undefined
     */
    @Property(undefined)
    public sequenceNumber: string;

    /**
     * The text of the message.
     *
     * @default ''
     */
    @Property('')
    public content: string;

    /**
     * The direction of the message relative to its link.
     *
     * @default 'SourceToTarget'
     */
    @Property('SourceToTarget')
    public direction: UmlCommunicationMessageDirection;

    /**
     * The type of the message.
     *
     * @default 'Synchronous'
     */
    @Property('Synchronous')
    public type: UmlCommunicationMessageType;

    /**
     * Text style of the message annotation, for example `color`, `fontSize`, `bold` and `fontFamily`.
     *
     * @default {}
     */
    @Complex<TextStyleModel>({}, TextStyle)
    public style: TextStyleModel;
}

/**
 * Represents the model of a UML communication diagram. Participants, links and messages are
 * converted into nodes, connectors and path annotations of the diagram.
 */
export class UmlCommunicationDiagram extends ChildProperty<UmlCommunicationDiagram> {
    /**
     * @private
     */
    public diagram: Diagram;

    /**
     * Validation errors and warnings of the last generation. Each entry names the offending id.
     * Read it after the diagram is rendered or after a runtime method returned false.
     *
     * @default []
     */
    public validationMessages: string[] = [];

    /**
     * The participants of the communication diagram.
     *
     * @aspDefaultValueIgnore
     * @default []
     */
    @Collection<UmlCommunicationParticipantModel>([], UmlCommunicationParticipant)
    public participants: UmlCommunicationParticipantModel[];

    /**
     * The links between participants.
     *
     * @aspDefaultValueIgnore
     * @default []
     */
    @Collection<UmlCommunicationLinkModel>([], UmlCommunicationLink)
    public links: UmlCommunicationLinkModel[];

    /**
     * The messages carried by the links.
     *
     * @aspDefaultValueIgnore
     * @default []
     */
    @Collection<UmlCommunicationMessageModel>([], UmlCommunicationMessage)
    public messages: UmlCommunicationMessageModel[];

    /**
     * Distance in pixels between a link and its direction arrows; the messages are stacked behind the arrows.
     *
     * @default 0
     */
    @Property(0)
    public baseDistance: number;

    /**
     * Generates the nodes and connectors of the model into the diagram collections.
     * It is called before the diagram objects are initialized.
     *
     * @param {Diagram} diagram - the diagram.
     * @returns {void}
     * @private
     */
    public generate(diagram: Diagram): void {
        this.diagram = diagram;
        new CommunicationGenerator(this, diagram).generate();
    }

    /**
     * Recomputes the message annotations of the links (placement, lanes, collisions).
     *
     * @param {Diagram} diagram - the diagram.
     * @param {string[]} linkIds - restricts the update to these links.
     * @returns {void}
     * @private
     */
    public updateMessages(diagram: Diagram, linkIds?: string[]): void {
        this.diagram = diagram;
        new CommunicationGenerator(this, diagram, true).updateMessages(linkIds);
    }

    /**
     * After participants moved or were resized: moves the generated ports to the sides that now face each other
     * and places the messages again. Derived changes do not create history entries.
     *
     * @param {Diagram} diagram - the diagram.
     * @returns {void}
     * @private
     */
    public refreshAfterMove(diagram: Diagram): void {
        this.diagram = diagram;
        const generator: CommunicationGenerator = new CommunicationGenerator(this, diagram, true);
        const actions: number = diagram.diagramActions;
        diagram.diagramActions = actions | DiagramAction.PreventHistory;
        generator.syncGeneratedPorts();
        diagram.diagramActions = actions;
        generator.updateMessages();
    }

    /**
     * Writes the current node positions and sizes back to the participants of the model.
     *
     * @param {Diagram} diagram - the diagram.
     * @returns {boolean} true when a position or size changed.
     * @private
     */
    public writeBackPositions(diagram: Diagram): boolean {
        let changed: boolean = false;
        for (const participant of this.participants) {
            const node: Node = tableOf(diagram)[participant.id];
            if (!node || !node.addInfo || !infoOf(node).umlCommunication) {
                continue;
            }
            if (participant.offsetX !== node.offsetX || participant.offsetY !== node.offsetY) {
                participant.offsetX = node.offsetX;
                participant.offsetY = node.offsetY;
                changed = true;
            }
            if (participant.width !== node.width || participant.height !== node.height) {
                participant.width = node.width;
                participant.height = node.height;
                changed = true;
            }
        }
        return changed;
    }

    /**
     * Returns a plain copy of the model, used as the undo and redo state of a history entry.
     *
     * @returns {object} the copy.
     * @private
     */
    public snapshot(): object {
        const copy: (list: object[]) => object[] = (list: object[]): object[] => list.map((item: object) => cloneObject(item));
        return {
            participants: copy(this.participants), links: copy(this.links), messages: copy(this.messages),
            baseDistance: this.baseDistance
        };
    }

    /**
     * Replaces the participants, links and messages with a copy made by snapshot, without notifications.
     *
     * @param {Diagram} diagram - the diagram.
     * @param {object} state - the copy.
     * @returns {void}
     * @private
     */
    public setState(diagram: Diagram, state: object): void {
        const previous: boolean = protectedState(diagram);
        diagram.protectPropertyChange(true);
        this.setProperties(cloneObject(state) as object, true);
        diagram.protectPropertyChange(previous);
    }

    /**
     * Restores a copy made by snapshot and brings the generated objects in line with it. Used by undo and redo.
     *
     * @param {Diagram} diagram - the diagram.
     * @param {object} state - the copy to restore.
     * @returns {void}
     * @private
     */
    public restoreSnapshot(diagram: Diagram, state: object): void {
        this.diagram = diagram;
        this.setState(diagram, state);
        const actions: number = diagram.diagramActions;
        diagram.diagramActions = actions | DiagramAction.PreventHistory;
        new CommunicationGenerator(this, diagram, true).reconcile({ participants: {}, links: {} });
        diagram.diagramActions = actions;
    }

    /**
     * Adds, updates or removes an element of the model and refreshes the affected primitives.
     *
     * @param {string} action - add, update or remove.
     * @param {UmlCommunicationElementType} type - participant, link or message.
     * @param {object} element - the element, or its id for remove.
     * @param {Diagram} diagram - the diagram.
     * @returns {boolean} true when the model was changed.
     * @private
     */
    public changeElement(action: string, type: UmlCommunicationElementType, element: UmlCommunicationElementModel | string,
                         diagram: Diagram): boolean {
        this.diagram = diagram;
        return new CommunicationGenerator(this, diagram).changeElement(action, type, element);
    }

    /**
     * Updates the generated objects after the model changed through the property-change lifecycle.
     *
     * @param {Diagram} diagram - the diagram.
     * @param {object} changes - the changed part of the model.
     * @returns {void}
     * @private
     */
    public onModelChanged(diagram: Diagram, changes: object): void {
        this.diagram = diagram;
        new CommunicationGenerator(this, diagram).reconcile(changes);
    }

    /**
     * Tells whether an annotation is the editable text of a message.
     *
     * @param {PathAnnotationModel} annotation - the annotation.
     * @returns {boolean} true for a message annotation.
     * @private
     */
    public isMessageAnnotation(annotation: PathAnnotationModel): boolean {
        const info: ICommunicationInfo = infoOf(annotation);
        return !!(info.umlCommunication && info.messageId && !info.isArrow);
    }

    /**
     * Finds the participant whose label is edited.
     *
     * @param {Node} node - the edited node.
     * @returns {UmlCommunicationParticipantModel} the participant, or undefined for any other node.
     * @private
     */
    public findParticipant(node: Node): UmlCommunicationParticipantModel {
        const info: ICommunicationInfo = infoOf(node);
        return info.umlCommunication ? this.participants.filter((p: UmlCommunicationParticipantModel) => p.id === node.id)[0] : undefined;
    }

    /**
     * Checks an edited participant label against the signature of the participant: `instance : Classifier`,
     * `:Classifier` or `instance`. A participant with `content` accepts any text.
     *
     * @param {UmlCommunicationParticipantModel} participant - the edited participant.
     * @param {string} text - the edited text.
     * @returns {boolean} true when valid.
     * @private
     */
    public isValidParticipantText(participant: UmlCommunicationParticipantModel, text: string): boolean {
        return !!parseParticipantText(participant, text);
    }

    /**
     * Writes a valid participant label edit to the model.
     *
     * @param {Diagram} diagram - the diagram.
     * @param {string} participantId - the edited participant.
     * @param {string} text - the validated text.
     * @returns {void}
     * @private
     */
    public applyParticipantText(diagram: Diagram, participantId: string, text: string): void {
        this.diagram = diagram;
        new CommunicationGenerator(this, diagram, true).applyParticipantText(participantId, text);
    }

    /**
     * Tells whether an edited message text is acceptable: any text with a visible character.
     *
     * @param {string} text - the edited text.
     * @returns {boolean} true when valid.
     * @private
     */
    public isValidMessageText(text: string): boolean {
        return /\S/.test(text);
    }

    /**
     * Writes a valid message edit to the model and places the messages again.
     *
     * @param {Diagram} diagram - the diagram.
     * @param {string} messageId - the edited message.
     * @param {string} text - the validated text.
     * @returns {void}
     * @private
     */
    public applyMessageText(diagram: Diagram, messageId: string, text: string): void {
        this.diagram = diagram;
        new CommunicationGenerator(this, diagram, true).applyMessageText(messageId, text);
    }
}

const ARROWS: { [key: string]: string[] } = {
    Synchronous: ['\u27F6', '\u27F5'],
    Asynchronous: ['\u27F9', '\u27F8'],
    Reply: ['\u21E2', '\u21E0']
};
const MARK: string = 'umlCommunication';

const MESSAGE_FONT_SIZE: number = 12;
const ARROW_FONT_SIZE: number = 24;
const ARROW_GAP: number = 4;
const LOOP_LENGTH: number = 60;
const ANCHOR_NUDGE: number = 0.001;
const OFFSET_LIMIT: number = 0.05;
const COLUMN_GAP: number = 12;
const CHAR_WIDTH: number = 7;
const LINE_HEIGHT: number = 16;
// The corners used by the self links of one participant, in order: the port that leaves and the port that returns.
const LOOP_CORNERS: PointModel[][] = [
    [{ x: 0.75, y: 0 }, { x: 1, y: 0.25 }],
    [{ x: 1, y: 0.75 }, { x: 0.75, y: 1 }],
    [{ x: 0.25, y: 1 }, { x: 0, y: 0.75 }],
    [{ x: 0, y: 0.25 }, { x: 0.25, y: 0 }]
];

interface IPortPlan {
    ports: { [participantId: string]: PointPortModel[] };
    links: { [linkId: string]: { source?: string; target?: string } };
}

// What the generator writes to the addInfo of the objects it creates.
interface ICommunicationInfo {
    umlCommunication?: boolean;
    messageId?: string;
    isArrow?: boolean;
    stereotype?: string;
    styleKey?: string;
}

// The model items that can be rendered.
interface IValidModel {
    participants: UmlCommunicationParticipantModel[];
    links: UmlCommunicationLinkModel[];
    messages: UmlCommunicationMessageModel[];
}

// The part of a property change that decides what is refreshed.
interface IModelChanges {
    participants?: object;
    links?: object;
}

interface IIdentified {
    id: string;
}

interface IHasInfo {
    addInfo?: Object;
}

type PropertyBag = { [key: string]: Object };

/**
 * Reads the communication data of an object's addInfo.
 *
 * @param {IHasInfo} obj - the object.
 * @returns {ICommunicationInfo} the data, empty when there is none.
 * @private
 */
function infoOf(obj: IHasInfo): ICommunicationInfo {
    return (obj && obj.addInfo || {}) as ICommunicationInfo;
}

/**
 * Reads the name table of a diagram as a table of generated nodes and connectors.
 *
 * @param {Diagram} diagram - the diagram.
 * @returns {object} the table.
 * @private
 */
function tableOf(diagram: Diagram): { [id: string]: Node & Connector } {
    return diagram.nameTable as { [id: string]: Node & Connector };
}

/**
 * Reads the protected isProtectedOnChange flag; the generator restores the value that it found.
 *
 * @param {Diagram} diagram - the diagram.
 * @returns {boolean} the flag.
 * @private
 */
function protectedState(diagram: Diagram): boolean {
    return (diagram as unknown as { isProtectedOnChange: boolean }).isProtectedOnChange;
}

/**
 * Writes the given properties to an object, as an assignment of each key.
 *
 * @param {object} target - the object.
 * @param {PropertyBag} values - the values.
 * @returns {void}
 * @private
 */
function assignAll(target: object, values: PropertyBag): void {
    Object.keys(values).forEach((key: string) => { (target as PropertyBag)[`${key}`] = values[`${key}`]; });
}

interface IMessageItem {
    message: UmlCommunicationMessageModel;
    order: number;
}

interface ILinkGeometry {
    horizontal: boolean;
    positive: boolean;
    length: number;
    angle: number;
}

// seq_no: content, for example "1.1: Validate card". A trailing letter (3a) is a parallel message.
const SEQUENCE_NUMBER_FORMAT: RegExp = /^[\d.]+[A-Za-z]?$/;
const isSequenceNumber: (value: string) => boolean = (value: string): boolean =>
    SEQUENCE_NUMBER_FORMAT.test(value) && value.split(/[A-Za-z]$/)[0].split('.').every((part: string) => /^\d+$/.test(part));

/**
 * Splits the text of a message annotation into its sequence number and content.
 *
 * @param {string} text - the edited text, in the form `seq_no: content`.
 * @returns {{ sequenceNumber: string, content: string }} the parts, or undefined when the text has the wrong format.
 * @private
 */
export function parseMessageText(text: string): { sequenceNumber: string; content: string } {
    const colon: number = text.indexOf(':');
    const sequenceNumber: string = text.slice(0, Math.max(colon, 0));
    const content: string = text.slice(colon + 1).trim();
    return colon > 0 && isSequenceNumber(sequenceNumber) && content ? { sequenceNumber: sequenceNumber, content: content } :
        undefined;
}

/**
 * Splits the edited label of a participant into the model properties that it defines.
 * `content` precedes: a participant with content takes any text. Otherwise the text must have the
 * signature of the participant: `instance : Classifier`, `:Classifier` or `instance`.
 *
 * @param {UmlCommunicationParticipantModel} participant - the edited participant.
 * @param {string} text - the edited text.
 * @returns {object} the properties to write to the model, or undefined when the text has the wrong format.
 * @private
 */
export function parseParticipantText(participant: UmlCommunicationParticipantModel, text: string): {
    content?: string; instanceName?: string; classifierName?: string } {
    if (participant.content) {
        return /\S/.test(text) ? { content: text.trim() } : undefined;
    }
    // The text is split at the colon: the colon separates the instance from the classifier and appears once at most.
    const parts: string[] = text.split(':').map((part: string) => part.trim());
    if (participant.instanceName && participant.classifierName) {
        return parts.length === 2 && parts[0] && parts[1] ? { instanceName: parts[0], classifierName: parts[1] } : undefined;
    }
    if (participant.classifierName) {
        return parts.length === 2 && !parts[0] && parts[1] ? { classifierName: parts[1] } : undefined;
    }
    return parts.length === 1 && parts[0] ? { instanceName: parts[0] } : undefined;
}

/**
 * Compares hierarchical sequence numbers such as `1.2.10` and `3a`.
 *
 * @param {string} a - first number.
 * @param {string} b - second number.
 * @returns {number} negative, zero or positive.
 * @private
 */
export function compareSequenceNumbers(a: string, b: string): number {
    const split: Function = (value: string): { n: number; s: string }[] => String(value).split('.').map((part: string) => {
        const match: RegExpMatchArray = /^(\d*)(.*)$/.exec(part.trim());
        return { n: match[1] === '' ? -1 : parseInt(match[1], 10), s: match[2] };
    });
    const x: { n: number; s: string }[] = split(a);
    const y: { n: number; s: string }[] = split(b);
    for (let i: number = 0; i < Math.min(x.length, y.length); i++) {
        if (x[i as number].n !== y[i as number].n) {
            return x[i as number].n - y[i as number].n;
        }
        if (x[i as number].s !== y[i as number].s) {
            return x[i as number].s < y[i as number].s ? -1 : 1;
        }
    }
    return x.length - y.length;
}

/**
 * Orders messages by hierarchical sequence number, keeping the collection order for equal numbers.
 *
 * @param {UmlCommunicationMessageModel[]} messages - the messages.
 * @returns {UmlCommunicationMessageModel[]} a sorted copy.
 * @private
 */
function sortBySequence(messages: UmlCommunicationMessageModel[]): UmlCommunicationMessageModel[] {
    return messages.map((m: UmlCommunicationMessageModel, i: number) => ({ m: m, i: i }))
        .sort((x: { m: UmlCommunicationMessageModel; i: number }, y: { m: UmlCommunicationMessageModel; i: number }) =>
            compareSequenceNumbers(x.m.sequenceNumber, y.m.sequenceNumber) || x.i - y.i)
        .map((x: { m: UmlCommunicationMessageModel; i: number }) => x.m);
}

/**
 * Converts the model of a UML communication diagram into nodes and connectors and keeps them in step with it.
 *
 * @private
 */
class CommunicationGenerator {
    private model: UmlCommunicationDiagram;
    private diagram: Diagram;
    private messages: string[];

    private quiet: boolean;

    /**
     * Creates a generator for one operation.
     *
     * @param {UmlCommunicationDiagram} model - the model.
     * @param {Diagram} diagram - the diagram.
     * @param {boolean} quiet - does not collect or log validation messages.
     * @private
     */
    constructor(model: UmlCommunicationDiagram, diagram: Diagram, quiet?: boolean) {
        this.model = model;
        this.diagram = diagram;
        this.quiet = !!quiet;
        this.messages = quiet ? [] : model.validationMessages = [];
    }

    private report(text: string): void {
        if (this.messages.indexOf(text) !== -1) {
            return;
        }
        this.messages.push(text);
        if (!this.quiet && typeof console !== 'undefined') {
            console.warn('UML Communication Diagram: ' + text);
        }
    }

    // Validation: returns only the items that can be rendered.
    private validate(): IValidModel {
        const ids: { [key: string]: boolean } = {};
        const participants: UmlCommunicationParticipantModel[] = [];
        const links: UmlCommunicationLinkModel[] = [];
        const messages: UmlCommunicationMessageModel[] = [];
        const check: Function = (id: string, kind: string): boolean => {
            if (id === undefined || id === null || id === '') {
                this.report('error: a ' + kind + ' has no id and was skipped.');
                return false;
            }
            if (ids[id as string]) {
                this.report('error: duplicate id "' + id + '" (' + kind + ') was skipped.');
                return false;
            }
            ids[id as string] = true;
            return true;
        };
        const participantIds: { [key: string]: boolean } = {};
        for (const participant of this.model.participants) {
            if (check(participant.id, 'participant')) {
                participants.push(participant);
                participantIds[participant.id] = true;
            }
        }
        const linkIds: { [key: string]: boolean } = {};
        for (const link of this.model.links) {
            if (!check(link.id, 'link')) {
                continue;
            }
            if (!participantIds[link.sourceID] || !participantIds[link.targetID]) {
                this.report('error: link "' + link.id + '" references an unknown participant ("' +
                    (participantIds[link.sourceID] ? link.targetID : link.sourceID) + '") and was skipped.');
                continue;
            }
            links.push(link);
            linkIds[link.id] = true;
        }
        const numbers: { [key: string]: string } = {};
        const sides: { [key: string]: UmlCommunicationMessageModel[] } = {};
        for (const message of this.model.messages) {
            if (!check(message.id, 'message')) {
                continue;
            }
            if (!linkIds[message.linkID]) {
                this.report('error: message "' + message.id + '" references an unknown link ("' + message.linkID + '") and was skipped.');
                continue;
            }
            if (message.sequenceNumber === undefined || message.sequenceNumber === null || String(message.sequenceNumber) === '') {
                this.report('error: message "' + message.id + '" has no sequenceNumber and was skipped.');
                continue;
            }
            if (message.direction !== UmlCommunicationMessageDirection.SourceToTarget &&
                message.direction !== UmlCommunicationMessageDirection.TargetToSource) {
                this.report('warning: message "' + message.id + '" has an invalid direction; SourceToTarget is used.');
                message.direction = UmlCommunicationMessageDirection.SourceToTarget;
            }
            // A sequence number identifies one message in the whole interaction, whatever link carries it.
            const key: string = String(message.sequenceNumber);
            if (numbers[`${key}`]) {
                this.report('warning: messages "' + numbers[`${key}`] + '" and "' + message.id +
                    '" share the sequence number ' + message.sequenceNumber + '.');
            } else {
                numbers[`${key}`] = message.id;
            }
            if (!message.content || !/\S/.test(message.content)) {
                this.report('warning: message "' + message.id + '" has no content.');
            }
            const sideKey: string = message.linkID + '|' + message.direction;
            (sides[`${sideKey}`] = sides[`${sideKey}`] || []).push(message);
            messages.push(message);
        }
        // One arrow is drawn per link and direction; like the arrow, the check takes the lowest sequence number first.
        Object.keys(sides).forEach((sideKey: string) => {
            const side: UmlCommunicationMessageModel[] = sortBySequence(sides[`${sideKey}`]);
            const other: UmlCommunicationMessageModel = side.filter((m: UmlCommunicationMessageModel) => m.type !== side[0].type)[0];
            if (other) {
                this.report('warning: messages "' + side[0].id + '" and "' + other.id + '" go the same way on link "' +
                    side[0].linkID + '" with different types; the arrow shows the type of "' + side[0].id + '".');
            }
        });
        return { participants: participants, links: links, messages: messages };
    }

    private participantText(participant: UmlCommunicationParticipantModel): string {
        if (participant.content) {
            return participant.content;
        }
        if (participant.instanceName && participant.classifierName) {
            return participant.instanceName + ' : ' + participant.classifierName;
        }
        if (participant.classifierName) {
            return ':' + participant.classifierName;
        }
        return participant.instanceName || String(participant.id);
    }

    // The generated node of a participant; shared by the first render and by runtime additions.
    private nodeOf(participant: UmlCommunicationParticipantModel, x: number, y: number): NodeModel {
        const stereotype: string = participant.stereotype || UmlCommunicationParticipantStereotype.Object;
        const isObject: boolean = stereotype === UmlCommunicationParticipantStereotype.Object;
        const node: NodeModel = {
            id: participant.id, width: participant.width || 120, height: participant.height || 50, offsetX: x, offsetY: y,
            shape: isObject ? { type: 'Basic', shape: 'Rectangle' } : { type: 'Path', data: getParticipantShapePath(stereotype) },
            // The id has no underscore: the diagram finds an edited annotation by the text after the last underscore.
            annotations: [{ id: 'label', content: this.participantText(participant),
                offset: { x: 0.5, y: !isObject && stereotype !== 'Collections' && stereotype !== 'Queue' ? 1.2 : 0.5 } }],
            addInfo: Object.assign({}, participant.addInfo, { umlCommunication: true, stereotype: stereotype })
        };
        if (participant.style) {
            node.style = cloneObject(participant.style) as ShapeStyleModel;
        }
        if (participant.ports && participant.ports.length > 0) {
            node.ports = participant.ports.map((port: PointPortModel) => cloneObject(port) as PointPortModel);
        }
        return node;
    }

    private connectorOf(link: UmlCommunicationLinkModel): ConnectorModel {
        const connector: ConnectorModel = {
            id: link.id, sourceID: link.sourceID, targetID: link.targetID,
            // A link from a participant to itself is always drawn as an orthogonal loop.
            type: link.sourceID === link.targetID ? 'Orthogonal' : link.type || 'Straight', targetDecorator: { shape: 'None' },
            addInfo: Object.assign({}, link.addInfo, { umlCommunication: true }), annotations: []
        };
        if (link.style) {
            connector.style = cloneObject(link.style) as StrokeStyleModel;
        }
        return connector;
    }

    private isGenerated(obj: Node | Connector): boolean {
        return !!(obj && obj.addInfo && infoOf(obj).umlCommunication);
    }

    /**
     * Generates the nodes and connectors of the model into the diagram collections.
     *
     * @returns {void}
     * @private
     */
    public generate(): void {
        const diagram: Diagram = this.diagram;
        // Remove previously generated primitives (for example loaded from saved data): the model is the source of truth.
        for (let i: number = diagram.nodes.length - 1; i >= 0; i--) {
            if (this.isGenerated(diagram.nodes[i as number] as Node)) {
                diagram.nodes.splice(i, 1);
            }
        }
        for (let i: number = diagram.connectors.length - 1; i >= 0; i--) {
            if (this.isGenerated(diagram.connectors[i as number] as Connector)) {
                diagram.connectors.splice(i, 1);
            }
        }
        const valid: IValidModel = this.validate();
        const noOffsets: boolean = valid.participants.some((p: UmlCommunicationParticipantModel) =>
            p.offsetX === undefined || p.offsetY === undefined);
        if (noOffsets && valid.participants.length > 0) {
            this.report('warning: participants have no offsets; a spaced grid is used.');
        }
        const plainNodes: NodeModel[] = [];
        const nodeById: { [key: string]: NodeModel } = {};
        for (const participant of valid.participants) {
            const position: PointModel = this.position(participant, valid);
            const node: NodeModel = this.nodeOf(participant, position.x, position.y);
            plainNodes.push(node);
            nodeById[node.id] = node;
        }
        const plan: IPortPlan = this.planPorts(valid, (id: string) => nodeById[`${id}`], true);
        for (const n of plainNodes) {
            n.ports = (n.ports || []).concat(plan.ports[n.id] || []);
        }
        const plainConnectors: ConnectorModel[] = [];
        for (const link of valid.links) {
            const connector: ConnectorModel = this.connectorOf(link);
            const ports: { source?: string; target?: string } = plan.links[link.id] || {};
            if (ports.source) { connector.sourcePortID = ports.source; }
            if (ports.target) { connector.targetPortID = ports.target; }
            plainConnectors.push(connector);
        }
        for (const n of plainNodes) {
            diagram.nodes.push(new Node(diagram, 'nodes', n, true));
        }
        for (const c of plainConnectors) {
            diagram.connectors.push(new Connector(diagram, 'connectors', c, true));
        }
    }

    private gridGap(valid: IValidModel, horizontal: boolean): number {
        // Room for the longest label block on a link plus 20 px on each side.
        let longest: number = 0;
        for (const message of valid.messages) {
            const size: number = horizontal ? this.labelText(message).length * CHAR_WIDTH : LINE_HEIGHT;
            longest = Math.max(longest, size);
        }
        return Math.max(horizontal ? 80 : 60, longest + 40);
    }

    // The position of a participant: its offsets, or its cell in a spaced grid when it has none.
    private position(participant: UmlCommunicationParticipantModel, valid: IValidModel): PointModel {
        if (participant.offsetX !== undefined && participant.offsetY !== undefined) {
            return { x: participant.offsetX, y: participant.offsetY };
        }
        const index: number = valid.participants.indexOf(participant);
        const columns: number = Math.max(1, Math.ceil(Math.sqrt(valid.participants.length)));
        const cellWidth: number = Math.max.apply(null, valid.participants.map((p: UmlCommunicationParticipantModel) => p.width || 120));
        const cellHeight: number = Math.max.apply(null, valid.participants.map((p: UmlCommunicationParticipantModel) => p.height || 50));
        return {
            x: 100 + (index % columns) * (cellWidth + this.gridGap(valid, true)),
            y: 100 + Math.floor(index / columns) * (cellHeight + this.gridGap(valid, false))
        };
    }

    /**
     * Plans the generated ports. A self link uses two ports at one corner of its participant, a different corner
     * for each further self link. Links that join the same two participants without user ports get one port on
     * each of the facing sides, spread along them. User ports that exist are kept; others fall back with a warning.
     *
     * @param {object} valid - the validated model.
     * @param {Function} nodeOf - returns the node (or node model) of a participant id.
     * @param {boolean} report - reports invalid ports and parallel links.
     * @returns {IPortPlan} the ports per participant and the port ids per link.
     */
    private planPorts(valid: IValidModel, nodeOf: (id: string) => NodeModel,
                      report: boolean): IPortPlan {
        const plan: IPortPlan = { ports: {}, links: {} };
        const add: Function = (nodeId: string, id: string, offset: PointModel): void => {
            (plan.ports[`${nodeId}`] = plan.ports[`${nodeId}`] || []).push(
                { id: id, offset: { x: offset.x, y: offset.y }, visibility: PortVisibility.Hidden,
                    addInfo: { [MARK]: true } } as PointPortModel);
        };
        const participantOf: Function = (id: string): UmlCommunicationParticipantModel =>
            valid.participants.filter((p: UmlCommunicationParticipantModel) => p.id === id)[0];
        const userPort: Function = (link: UmlCommunicationLinkModel, end: string): string => {
            const portId: string = end === 'source' ? link.sourcePortID : link.targetPortID;
            if (!portId) {
                return undefined;
            }
            const owner: UmlCommunicationParticipantModel = participantOf(end === 'source' ? link.sourceID : link.targetID);
            if ((owner.ports || []).some((p: PointPortModel) => p.id === portId)) {
                return portId;
            }
            if (report) {
                this.report('warning: link "' + link.id + '" has an invalid ' + end + 'PortID "' + portId + '"; node docking is used.');
            }
            return undefined;
        };
        const loops: { [key: string]: number } = {};
        const pairs: { [key: string]: UmlCommunicationLinkModel[] } = {};
        for (const link of valid.links) {
            if (link.sourceID === link.targetID) {
                const k: number = loops[link.sourceID] = loops[link.sourceID] === undefined ? 0 : loops[link.sourceID] + 1;
                const corner: PointModel[] = LOOP_CORNERS[k % LOOP_CORNERS.length];
                const suffix: string = k === 0 ? '' : String(k);
                add(link.sourceID, link.sourceID + '_loop' + suffix + 'Out', corner[0]);
                add(link.sourceID, link.sourceID + '_loop' + suffix + 'In', corner[1]);
                plan.links[link.id] = {
                    source: userPort(link, 'source') || link.sourceID + '_loop' + suffix + 'Out',
                    target: userPort(link, 'target') || link.sourceID + '_loop' + suffix + 'In'
                };
            } else {
                const key: string = [link.sourceID, link.targetID].sort().join('|');
                (pairs[`${key}`] = pairs[`${key}`] || []).push(link);
                plan.links[link.id] = { source: userPort(link, 'source'), target: userPort(link, 'target') };
            }
        }
        for (const key of Object.keys(pairs)) {
            const group: UmlCommunicationLinkModel[] = pairs[`${key}`];
            if (group.length < 2) {
                continue;
            }
            if (report) {
                this.report('warning: links ' + group.map((l: UmlCommunicationLinkModel) => '"' + l.id + '"').join(', ') +
                    ' join the same participants; generated ports separate them.');
            }
            const free: UmlCommunicationLinkModel[] = group.filter((l: UmlCommunicationLinkModel) => !l.sourcePortID && !l.targetPortID);
            free.forEach((link: UmlCommunicationLinkModel, k: number) => {
                const fraction: number = (k + 1) / (free.length + 1);
                const a: NodeModel = nodeOf(link.sourceID);
                const b: NodeModel = nodeOf(link.targetID);
                const horizontal: boolean = this.isHorizontal(a, b);
                const forward: boolean = horizontal ? a.offsetX <= b.offsetX : a.offsetY <= b.offsetY;
                const point: Function = (facing: boolean): PointModel => {
                    const edge: number = facing ? 1 : 0;
                    return horizontal ? { x: edge, y: fraction } : { x: fraction, y: edge };
                };
                add(link.sourceID, link.id + '_src', point(forward));
                add(link.targetID, link.id + '_tgt', point(!forward));
                plan.links[link.id] = { source: link.id + '_src', target: link.id + '_tgt' };
            });
        }
        return plan;
    }

    /**
     * Brings the generated ports of the rendered participants and links in line with the current positions:
     * adds and moves the planned ports, points the links at them and removes generated ports no longer used.
     *
     * @param {object} valid - the validated model.
     * @param {boolean} report - reports invalid ports and parallel links.
     * @returns {void}
     * @private
     */
    public syncGeneratedPorts(valid?: IValidModel, report?: boolean): void {
        valid = valid || this.validate();
        const diagram: Diagram = this.diagram;
        const table: { [id: string]: Node & Connector } = tableOf(diagram);
        const plan: IPortPlan = this.planPorts(valid, (id: string) => table[`${id}`], !!report);
        const previous: boolean = protectedState(diagram);
        for (const participant of valid.participants) {
            const node: Node = table[participant.id];
            if (!node) {
                continue;
            }
            for (const port of plan.ports[participant.id] || []) {
                const index: number = (node.ports as PointPortModel[]).map((p: PointPortModel) => p.id).indexOf(port.id);
                if (index === -1) {
                    diagram.addPorts(node, [port]);
                } else {
                    const current: PointPortModel = node.ports[index as number] as PointPortModel;
                    if (current.offset.x !== port.offset.x || current.offset.y !== port.offset.y) {
                        diagram.protectPropertyChange(true);
                        current.offset = { x: port.offset.x, y: port.offset.y };
                        diagram.protectPropertyChange(previous);
                        diagram.nodePropertyChange(node, {} as Node, { ports: { [index]: { offset: port.offset } } } as unknown as Node);
                    }
                }
            }
        }
        for (const link of valid.links) {
            const connector: Connector = table[link.id];
            if (!connector) {
                continue;
            }
            const ports: { source?: string; target?: string } = plan.links[link.id] || {};
            const changed: { sourcePortID?: string; targetPortID?: string } = {};
            const old: PropertyBag = { sourceID: connector.sourceID, targetID: connector.targetID,
                sourcePortID: connector.sourcePortID, targetPortID: connector.targetPortID };
            if ((connector.sourcePortID || '') !== (ports.source || '')) { changed.sourcePortID = ports.source || ''; }
            if ((connector.targetPortID || '') !== (ports.target || '')) { changed.targetPortID = ports.target || ''; }
            if (Object.keys(changed).length > 0) {
                diagram.protectPropertyChange(true);
                assignAll(connector, changed);
                diagram.protectPropertyChange(previous);
                diagram.connectorPropertyChange(connector, old as unknown as Connector, changed as Connector);
            }
        }
        for (const participant of valid.participants) {
            const node: Node = table[participant.id];
            if (!node) {
                continue;
            }
            const wanted: string[] = (plan.ports[participant.id] || []).map((p: PointPortModel) => p.id);
            const stale: PointPortModel[] = (node.ports as PointPortModel[]).filter((p: PointPortModel) =>
                p.addInfo && infoOf(p).umlCommunication && wanted.indexOf(p.id) === -1);
            if (stale.length > 0) {
                diagram.removePorts(node, stale);
            }
        }
    }

    private isHorizontal(a: NodeModel, b: NodeModel): boolean {
        return Math.abs(a.offsetX - b.offsetX) >= Math.abs(a.offsetY - b.offsetY);
    }


    private labelText(message: UmlCommunicationMessageModel): string {
        return message.sequenceNumber + ': ' + (message.content || '');
    }

    private measure(text: string, fontSize: number = MESSAGE_FONT_SIZE, bold: boolean = false, fontFamily: string = 'Arial'): Size {
        return measureHtmlText({ fontFamily: fontFamily || 'Arial', fontSize: fontSize, bold: !!bold, italic: false,
            textWrapping: 'NoWrap', color: 'black', whiteSpace: 'CollapseSpace' } as TextStyleModel, text, undefined, undefined);
    }

    /**
     * Rebuilds the message annotations of the given links (all links when none is given).
     * Per link and direction there is one read-only arrow annotation in the middle of the link, and the
     * editable message annotations are stacked straight behind it, away from the link.
     *
     * @param {string[]} linkIds - link ids.
     * @returns {void}
     * @private
     */
    public updateMessages(linkIds?: string[]): void {
        const valid: IValidModel = this.validate();
        for (const link of valid.links) {
            if (linkIds && linkIds.indexOf(link.id) === -1) {
                continue;
            }
            const connector: Connector = tableOf(this.diagram)[link.id];
            const source: Node = tableOf(this.diagram)[link.sourceID];
            const target: Node = tableOf(this.diagram)[link.targetID];
            if (!connector || !source || !target) {
                continue;
            }
            const items: IMessageItem[] = sortBySequence(valid.messages.filter((m: UmlCommunicationMessageModel) => m.linkID === link.id))
                .map((m: UmlCommunicationMessageModel, i: number) => ({ message: m, order: i }));
            const geometry: ILinkGeometry = this.geometry(link, source, target, connector);
            const annotations: PathAnnotationModel[] = [];
            for (const direction of [UmlCommunicationMessageDirection.SourceToTarget,
                UmlCommunicationMessageDirection.TargetToSource]) {
                const stack: UmlCommunicationMessageModel[] = items.filter((i: IMessageItem) => i.message.direction === direction)
                    .map((i: IMessageItem) => i.message);
                if (stack.length > 0) {
                    annotations.push(...this.stackAnnotations(stack, direction, geometry, link));
                }
            }
            this.setAnnotations(connector, annotations);
            this.describe(connector, link, valid, items.map((i: IMessageItem) => i.message));
        }
    }

    // Accessible text of the generated annotations, without the arrow glyphs: "1.1: Check PIN, from atm to bank".
    private describe(connector: Connector, link: UmlCommunicationLinkModel, valid: IValidModel,
                     messages: UmlCommunicationMessageModel[]): void {
        const nameOf: (id: string) => string = (id: string): string => this.participantText(
            valid.participants.filter((p: UmlCommunicationParticipantModel) => p.id === id)[0]);
        const route: (m: UmlCommunicationMessageModel) => string = (m: UmlCommunicationMessageModel): string =>
            m.direction === UmlCommunicationMessageDirection.SourceToTarget ?
                'from ' + nameOf(link.sourceID) + ' to ' + nameOf(link.targetID) :
                'from ' + nameOf(link.targetID) + ' to ' + nameOf(link.sourceID);
        let changed: boolean = false;
        const apply: (id: string, text: string) => void = (id: string, text: string): void => {
            const element: DiagramElement = connector.wrapper.children.filter(
                (e: DiagramElement) => e.id === connector.id + '_' + id)[0];
            if (element && element.description !== text) {
                element.description = text;
                changed = true;
            }
        };
        messages.forEach((m: UmlCommunicationMessageModel) => {
            apply(this.annotationId(m, 'Content'), this.labelText(m) + ', ' + route(m));
        });
        [UmlCommunicationMessageDirection.SourceToTarget, UmlCommunicationMessageDirection.TargetToSource].forEach((d: string) => {
            const first: UmlCommunicationMessageModel = messages.filter((x: UmlCommunicationMessageModel) => x.direction === d)[0];
            if (first) {
                apply(d === UmlCommunicationMessageDirection.SourceToTarget ? 'forwardArrow' : 'reverseArrow',
                      first.type + ' message ' + route(first));
            }
        });
        if (changed) {
            this.diagram.updateDiagramObject(connector);
        }
    }

    // The side of the link that the labels use depends on which way the link runs on the screen. The orientation is
    // taken from the segment in the middle of the drawn link, where the annotations are anchored, so that an
    // orthogonal link is handled by the segment that carries its labels.
    private geometry(link: UmlCommunicationLinkModel, source: Node, target: Node, connector: Connector): ILinkGeometry {
        const loop: boolean = link.sourceID === link.targetID;
        // Offsets are fractions of the drawn link, which runs from the border of the source to the border of the target.
        // The length follows the real path, so a loop or an orthogonal link is measured along its segments.
        const points: PointModel[] = connector.intermediatePoints || [connector.sourcePoint, connector.targetPoint];
        let length: number = 0;
        for (let i: number = 1; i < points.length; i++) {
            length += this.distance(points[i - 1], points[i as number]);
        }
        length = length || LOOP_LENGTH;
        // The direction of the segment in the middle of the link: the arrow annotation follows it.
        let rest: number = length / 2;
        let angle: number = 0;
        for (let i: number = 1; i < points.length; i++) {
            const part: number = this.distance(points[i - 1], points[i as number]);
            angle = Math.atan2(points[i as number].y - points[i - 1].y, points[i as number].x - points[i - 1].x) * 180 / Math.PI;
            if (rest <= part) {
                break;
            }
            rest -= part;
        }
        const radians: number = angle * Math.PI / 180;
        const dx: number = Math.cos(radians);
        const dy: number = Math.sin(radians);
        const segmentHorizontal: boolean = points.length > 1 ? Math.abs(dx) >= Math.abs(dy) - 1e-9 : this.isHorizontal(source, target);
        const horizontal: boolean = loop || segmentHorizontal;
        const positive: boolean = loop || (points.length > 1 ? (horizontal ? dx > 0 : dy > 0) :
            (horizontal ? target.offsetX >= source.offsetX : target.offsetY >= source.offsetY));
        return { horizontal: horizontal, positive: positive, length: length, angle: (angle + 360) % 360 };
    }

    private distance(a: PointModel, b: PointModel): number {
        return Math.sqrt(Math.pow(a.x - b.x, 2) + Math.pow(a.y - b.y, 2));
    }

    // The diagram turns an annotation with segmentAngle by the direction of the link, and turns it back by 180
    // degrees when the text would be upside down. The glyph that points the way of the message is chosen from that.
    private arrowGlyph(type: string, forward: boolean, geometry: ILinkGeometry): string {
        const arrows: string[] = ARROWS[`${type}`] || ARROWS.Synchronous;
        const travel: number = forward ? geometry.angle : geometry.angle + 180;
        let rotation: number = geometry.angle > 180 ? geometry.angle - 360 : geometry.angle;
        if (rotation > 90) {
            rotation -= 180;
        } else if (rotation <= -90) {
            rotation += 180;
        }
        const difference: number = (((travel - rotation) % 360) + 360) % 360;
        return difference < 90 || difference > 270 ? arrows[0] : arrows[1];
    }

    // The diagram finds an edited annotation by the part of its id after the last underscore,
    // so the generated annotation ids must not contain one.
    private annotationId(message: UmlCommunicationMessageModel, kind: string): string {
        return String(message.id).replace(/_/g, '-') + kind;
    }

    // The side follows the way the message travels on the screen, whichever participant is the link source:
    // right goes above, left below, down to the right and up to the left.
    private travelsPositive(forward: boolean, geometry: ILinkGeometry): boolean {
        return forward === geometry.positive;
    }

    // Before alignment puts an annotation against the link, on the left of its direction of travel, and the
    // displacement then moves it away from the link (towards the other side when negative).
    // Along a horizontal link only displacement.y counts, along a vertical link only displacement.x.
    private displacement(forward: boolean, distance: number, thickness: number, geometry: ILinkGeometry): { x: number; y: number } {
        const positiveTravel: boolean = this.travelsPositive(forward, geometry);
        const side: number = geometry.horizontal ? (positiveTravel ? -1 : 1) : (positiveTravel ? 1 : -1);
        const beforeSide: number = geometry.positive ? -1 : 1;
        const across: number = side === beforeSide ? distance : -(distance + thickness);
        return geometry.horizontal ? { x: 0, y: across } : { x: across, y: 0 };
    }

    // One direction of one link: the arrow annotation and the messages stacked behind it.
    private stackAnnotations(stack: UmlCommunicationMessageModel[], direction: string, geometry: ILinkGeometry,
                             link: UmlCommunicationLinkModel): PathAnnotationModel[] {
        const forward: boolean = direction === UmlCommunicationMessageDirection.SourceToTarget;
        const base: number = this.model.baseDistance;
        const glyph: string = this.arrowGlyph(stack[0].type as string, forward, geometry);
        const arrowStyle: TextStyleModel = this.userStyle(link.arrowStyle);
        const arrow: Size = this.measure(glyph, arrowStyle.fontSize || ARROW_FONT_SIZE, arrowStyle.bold, arrowStyle.fontFamily);
        const sizes: Size[] = stack.map((m: UmlCommunicationMessageModel) => {
            const style: TextStyleModel = this.userStyle(m.style);
            return this.measure(this.labelText(m), style.fontSize || MESSAGE_FONT_SIZE, style.bold, style.fontFamily);
        });
        const lineHeight: number = Math.max.apply(null, sizes.map((s: Size) => s.height));
        const annotations: PathAnnotationModel[] = [];
        // The arrow annotation is turned with the link, so on a vertical link it is as thick as its height across the
        // link: its distance is corrected to keep the same gap from the link as on a horizontal one.
        annotations.push(this.arrowAnnotation(forward, glyph, arrowStyle, geometry.horizontal ?
            this.displacement(forward, base, arrow.height, geometry) :
            this.displacement(forward, base + (arrow.height - arrow.width) / 2, arrow.width, geometry)));
        const first: number = base + arrow.height + ARROW_GAP;
        const count: number = stack.length;
        // Beside a vertical link the messages form a column along the link. When the link is too short for one column,
        // the stack wraps into further columns, each farther from the link, so labels stay on the link and never overlap.
        const usable: number = geometry.length * (1 - 2 * OFFSET_LIMIT);
        const perColumn: number = Math.max(1, Math.min(count, Math.floor(usable / lineHeight)));
        const columnWidths: number[] = [];
        sizes.forEach((size: Size, i: number) => {
            const column: number = Math.floor(i / perColumn);
            columnWidths[column as number] = Math.max(columnWidths[column as number] || 0, size.width);
        });
        stack.forEach((message: UmlCommunicationMessageModel, i: number) => {
            const size: Size = sizes[i as number];
            if (geometry.horizontal) {
                // Reading from top to bottom follows the sequence: above the link the first message is the farthest.
                const row: number = this.travelsPositive(forward, geometry) ? count - 1 - i : i;
                annotations.push(this.contentAnnotation(message, 0.5,
                                                        this.displacement(forward, first + row * lineHeight, size.height, geometry)));
            } else {
                // The messages of a column start at the same distance from the link, one line below the other.
                const column: number = Math.floor(i / perColumn);
                const row: number = i % perColumn;
                const rows: number = Math.min(perColumn, count - column * perColumn);
                const half: number = (rows * lineHeight) / 2;
                const along: number = geometry.positive ? -half + row * lineHeight : half - (row + 1) * lineHeight;
                let offset: number = 0.5 + along / geometry.length;
                if (Math.abs(offset - 0.5) < ANCHOR_NUDGE) {
                    offset += ANCHOR_NUDGE;
                }
                let shift: number = 0;
                for (let k: number = 0; k < column; k++) {
                    shift += columnWidths[k as number] + COLUMN_GAP;
                }
                annotations.push(this.contentAnnotation(message, offset,
                                                        this.displacement(forward, first + shift, size.width, geometry)));
            }
        });
        return annotations;
    }

    // The style properties the user set; cloneObject leaves out the ones that still have their default.
    private userStyle(style: TextStyleModel): TextStyleModel {
        return style ? cloneObject(style) as TextStyleModel : {};
    }

    private contentAnnotation(message: UmlCommunicationMessageModel, offset: number,
                              displacement: { x: number; y: number }): PathAnnotationModel {
        const user: TextStyleModel = this.userStyle(message.style);
        return {
            id: this.annotationId(message, 'Content'), content: this.labelText(message), offset: offset, alignment: 'Before',
            displacement: displacement,
            style: Object.assign({ fontFamily: 'Arial', fontSize: MESSAGE_FONT_SIZE, fill: 'transparent', textWrapping: 'NoWrap' }, user),
            addInfo: { umlCommunication: true, messageId: message.id, styleKey: JSON.stringify(user) }
        } as PathAnnotationModel;
    }

    private arrowAnnotation(forward: boolean, glyph: string, user: TextStyleModel,
                            displacement: { x: number; y: number }): PathAnnotationModel {
        return {
            id: forward ? 'forwardArrow' : 'reverseArrow', content: glyph, offset: 0.5, alignment: 'Before',
            displacement: displacement, segmentAngle: true, constraints: AnnotationConstraints.ReadOnly,
            style: Object.assign({ fontFamily: 'Arial', fontSize: ARROW_FONT_SIZE, fill: 'transparent', textWrapping: 'NoWrap' }, user),
            addInfo: { umlCommunication: true, isArrow: true, styleKey: JSON.stringify(user) }
        } as PathAnnotationModel;
    }

    // Existing annotations are updated in place, so an edit in progress and the selection survive;
    // annotations are added or removed only when the set of messages changed.
    private setAnnotations(connector: Connector, annotations: PathAnnotationModel[]): void {
        const diagram: Diagram = this.diagram;
        const previous: boolean = protectedState(diagram);
        const actions: number = diagram.diagramActions;
        // The generated labels are derived data: they must not create history entries of their own.
        diagram.diagramActions = actions | DiagramAction.Group | DiagramAction.UndoRedo;
        const existing: PathAnnotationModel[] = connector.annotations as PathAnnotationModel[];
        // A changed text style rebuilds the annotation: a live annotation is not repainted by a style assignment.
        const sameSet: boolean = existing.length === annotations.length &&
            annotations.every((a: PathAnnotationModel, i: number) => existing[i as number].id === a.id &&
                infoOf(existing[i as number]).styleKey === infoOf(a).styleKey);
        if (sameSet) {
            diagram.protectPropertyChange(false);
            annotations.forEach((a: PathAnnotationModel, i: number) => {
                const current: PathAnnotationModel = existing[i as number];
                if (current.content !== a.content) { current.content = a.content; }
                if (current.offset !== a.offset) { current.offset = a.offset; }
                if (current.displacement.x !== a.displacement.x || current.displacement.y !== a.displacement.y) {
                    current.displacement = a.displacement;
                }
            });
            diagram.dataBind();
        } else {
            diagram.protectPropertyChange(true);
            if (existing.length > 0) {
                diagram.removeLabels(connector, existing.slice());
            }
            if (annotations.length > 0) {
                diagram.addLabels(connector, annotations);
            }
        }
        diagram.protectPropertyChange(previous);
        diagram.diagramActions = actions;
    }

    // Runtime add / update / remove. The model is changed without property-change notifications, the change is
    // validated, the affected objects are refreshed and one history entry records the model before and after.
    /**
     * Adds, updates or removes an element of the model and refreshes the affected primitives.
     *
     * @param {string} action - add, update or remove.
     * @param {UmlCommunicationElementType} type - participant, link or message.
     * @param {object} element - the element, or its id for remove.
     * @returns {boolean} true when the model was changed.
     * @private
     */
    public changeElement(action: string, type: UmlCommunicationElementType, element: UmlCommunicationElementModel | string): boolean {
        const names: { [key: string]: string } = { participant: 'participants', link: 'links', message: 'messages' };
        const name: string = names[type as string];
        if (!name) {
            this.report('error: unknown element type "' + type + '".');
            return false;
        }
        const collection: IIdentified[] = (this.model as unknown as { [key: string]: IIdentified[] })[`${name}`];
        const id: string = typeof element === 'object' && element !== null ? element.id : element as string;
        const index: number = collection.findIndex((e: IIdentified) => e.id === id);
        const diagram: Diagram = this.diagram;
        if (action === 'add') {
            const used: boolean = (this.model.participants as IIdentified[]).concat(
                this.model.links as IIdentified[], this.model.messages as IIdentified[])
                .some((e: IIdentified) => e.id === id);
            if (id === undefined || id === null || id === '' || used || tableOf(diagram)[`${id}`]) {
                this.report('error: cannot add ' + type + ' "' + id + '" because the id is missing or already used.');
                return false;
            }
        } else if (index === -1) {
            this.report('error: ' + type + ' "' + id + '" was not found.');
            return false;
        }
        const before: object = this.model.snapshot();
        const previous: boolean = protectedState(diagram);
        diagram.protectPropertyChange(true);
        if (action === 'add') {
            collection.push(this.childOf(type, element as UmlCommunicationElementModel) as IIdentified);
        } else if (action === 'update') {
            Object.keys(element).forEach((key: string) => {
                if (key !== 'id') {
                    (collection[index as number] as unknown as PropertyBag)[key as string] = (element as PropertyBag)[key as string];
                }
            });
        } else {
            this.removeElement(type, id);
        }
        diagram.protectPropertyChange(previous);
        if (action !== 'remove' && !(this.validate() as unknown as { [key: string]: IIdentified[] })[`${name}`]
            .some((e: IIdentified) => e.id === id)) {
            // The element cannot be rendered (for example a link to an unknown participant): the model is restored.
            this.report('error: ' + type + ' "' + id + '" was rejected; the model is unchanged.');
            this.model.setState(diagram, before);
            return false;
        }
        const actions: number = diagram.diagramActions;
        diagram.diagramActions = actions | DiagramAction.PreventHistory;
        this.reconcile({ participants: {}, links: {} });
        diagram.diagramActions = actions;
        this.addHistory(before);
        return true;
    }

    // A new collection item, created as a model object so that its defaults apply.
    private childOf(type: UmlCommunicationElementType, element: object): object {
        const plain: object = cloneObject(element);
        // The ChildProperty constructors declare the child type as the parent; the owner is the model itself.
        const parent: unknown = this.model;
        if (type === 'participant') {
            return new UmlCommunicationParticipant(parent as UmlCommunicationParticipant, 'participants', plain, true);
        }
        return type === 'link' ? new UmlCommunicationLink(parent as UmlCommunicationLink, 'links', plain, true) :
            new UmlCommunicationMessage(parent as UmlCommunicationMessage, 'messages', plain, true);
    }

    // One history entry restores the whole model, so undo and redo keep the model and the diagram in step.
    private addHistory(before: object): void {
        const diagram: Diagram = this.diagram;
        if (diagram.diagramActions & DiagramAction.UndoRedo) {
            return;
        }
        const entry: HistoryEntry = {
            type: 'CommunicationModelChanged', category: 'Internal', undoObject: before, redoObject: this.model.snapshot()
        };
        diagram.addHistoryEntry(entry);
    }

    private removeElement(type: UmlCommunicationElementType, id: string): void {
        const m: UmlCommunicationDiagram = this.model;
        const dropLinks: string[] = type === 'participant' ?
            m.links.filter((l: UmlCommunicationLinkModel) => l.sourceID === id || l.targetID === id)
                .map((l: UmlCommunicationLinkModel) => l.id) :
            type === 'link' ? [id] : [];
        const drop: <T>(list: T[], keep: (item: T) => boolean) => void = <T>(list: T[], keep: (item: T) => boolean): void => {
            for (let i: number = list.length - 1; i >= 0; i--) {
                if (!keep(list[i as number])) {
                    list.splice(i, 1);
                }
            }
        };
        drop(m.messages, (msg: UmlCommunicationMessageModel) => dropLinks.indexOf(msg.linkID) === -1 && !(type === 'message' && msg.id === id));
        drop(m.links, (l: UmlCommunicationLinkModel) => dropLinks.indexOf(l.id) === -1);
        drop(m.participants, (p: UmlCommunicationParticipantModel) => !(type === 'participant' && p.id === id));
    }

    /**
     * Brings the generated objects in line with the model after a property change.
     * Only the objects of changed elements are touched.
     *
     * @param {object} changes - the changed part of the model, as given to Diagram.onPropertyChanged.
     * @returns {void}
     * @private
     */
    public reconcile(changes: IModelChanges): void {
        const diagram: Diagram = this.diagram;
        const table: { [id: string]: Node & Connector } = tableOf(diagram);
        const valid: IValidModel = this.validate();
        const wanted: { [key: string]: boolean } = {};
        valid.participants.forEach((p: UmlCommunicationParticipantModel) => { wanted[p.id] = true; });
        valid.links.forEach((l: UmlCommunicationLinkModel) => { wanted[l.id] = true; });
        const stale: (Node | Connector)[] = [];
        for (const obj of (diagram.connectors as (Node | Connector)[]).concat(diagram.nodes as Node[])) {
            if (this.isGenerated(obj) && !wanted[obj.id]) {
                stale.push(obj);
            }
        }
        stale.forEach((obj: Node | Connector) => diagram.remove(obj));
        const structural: boolean = !!(changes && (changes.participants || changes.links)) || stale.length > 0;
        valid.participants.forEach((p: UmlCommunicationParticipantModel) => {
            if (!table[`${p.id}`]) {
                diagram.add(this.createNode(p, valid));
            } else if (structural) {
                this.updateNode(table[`${p.id}`], p);
            }
        });
        valid.links.forEach((l: UmlCommunicationLinkModel) => {
            const existing: Connector = table[`${l.id}`];
            if (existing && structural) {
                const type: Segments = l.sourceID === l.targetID ? 'Orthogonal' : l.type || 'Straight';
                const old: PropertyBag = { type: existing.type, sourceID: existing.sourceID, targetID: existing.targetID };
                const changed: PropertyBag = {};
                if (existing.type !== type) { changed.type = type; }
                if (existing.sourceID !== l.sourceID) { changed.sourceID = l.sourceID; }
                if (existing.targetID !== l.targetID) { changed.targetID = l.targetID; }
                const previous: boolean = protectedState(diagram);
                diagram.protectPropertyChange(true);
                assignAll(existing, changed);
                diagram.protectPropertyChange(previous);
                if (l.style) {
                    changed.style = cloneObject(l.style);
                }
                // the connector is repainted by the property-change path, not by plain assignment
                if (Object.keys(changed).length > 0) {
                    diagram.connectorPropertyChange(existing, old as unknown as Connector, changed as unknown as Connector);
                }
            }
            if (!existing) {
                diagram.add(this.connectorOf(l));
            }
        });
        // Loop ports, parallel-link ports and user ports are brought in line with the current positions.
        this.syncGeneratedPorts(valid, !this.quiet);
        // A message can change its link, be added or be removed, so every link is placed again; unchanged
        // annotations are left as they are by setAnnotations.
        this.updateMessages(valid.links.map((l: UmlCommunicationLinkModel) => l.id).filter((l: string) => !!table[`${l}`]));
    }

    /**
     * Writes a valid edit of a message annotation to the model and places the messages again.
     *
     * @param {string} messageId - the id of the edited message.
     * @param {string} text - the edited text, already validated.
     * @returns {void}
     * @private
     */
    public applyMessageText(messageId: string, text: string): void {
        // `seq_no: content` sets both; any other text replaces the content and keeps the sequence number.
        const parts: { sequenceNumber: string; content: string } = parseMessageText(text);
        const message: UmlCommunicationMessageModel = this.model.messages.filter((m: UmlCommunicationMessageModel) =>
            m.id === messageId)[0];
        if (!message) {
            return;
        }
        const diagram: Diagram = this.diagram;
        const before: object = this.model.snapshot();
        const previous: boolean = protectedState(diagram);
        diagram.protectPropertyChange(true);
        if (parts) {
            message.sequenceNumber = parts.sequenceNumber;
            message.content = parts.content;
        } else {
            message.content = text.trim();
        }
        diagram.protectPropertyChange(previous);
        this.updateMessages([message.linkID]);
        // Recorded inside the group action of the text edit, so one undo restores the label and the model.
        this.addHistory(before);
    }

    /**
     * Writes a valid edit of a participant label to the model.
     *
     * @param {string} participantId - the id of the edited participant.
     * @param {string} text - the edited text, already validated against the signature of the participant.
     * @returns {void}
     * @private
     */
    public applyParticipantText(participantId: string, text: string): void {
        const participant: UmlCommunicationParticipantModel = this.model.participants.filter(
            (p: UmlCommunicationParticipantModel) => p.id === participantId)[0];
        const parts: PropertyBag = participant && parseParticipantText(participant, text);
        if (!parts) {
            return;
        }
        const diagram: Diagram = this.diagram;
        const before: object = this.model.snapshot();
        const previous: boolean = protectedState(diagram);
        diagram.protectPropertyChange(true);
        assignAll(participant, parts);
        // The label shows the normalized text, for example `a:B` becomes `a : B`.
        const node: Node = tableOf(diagram)[`${participantId}`];
        node.annotations[0].content = this.participantText(participant);
        diagram.protectPropertyChange(previous);
        this.addHistory(before);
    }

    private createNode(p: UmlCommunicationParticipantModel, valid: IValidModel): NodeModel {
        if (p.offsetX === undefined || p.offsetY === undefined) {
            this.report('warning: participant "' + p.id + '" has no offsets; a spaced grid is used.');
        }
        const position: PointModel = this.position(p, valid);
        return this.nodeOf(p, position.x, position.y);
    }

    private updateNode(node: Node, p: UmlCommunicationParticipantModel): void {
        // Assigning to a live node does not repaint it. As EJ2 does for its own runtime updates, the changed
        // values go through nodePropertyChange, which updates the wrapper, the annotation and the connected links.
        const diagram: Diagram = this.diagram;
        const changes: PropertyBag = {};
        const width: number = p.width || 120;
        const height: number = p.height || 50;
        if (node.width !== width) { changes.width = width; }
        if (node.height !== height) { changes.height = height; }
        if (p.offsetX !== undefined && node.offsetX !== p.offsetX) { changes.offsetX = p.offsetX; }
        if (p.offsetY !== undefined && node.offsetY !== p.offsetY) { changes.offsetY = p.offsetY; }
        if (p.style) { changes.style = cloneObject(p.style); }
        const text: string = this.participantText(p);
        const generated: NodeModel = this.nodeOf(p, node.offsetX, node.offsetY);
        const stereotype: string = infoOf(generated).stereotype;
        const label: ShapeAnnotationModel = generated.annotations[0];
        const labelOffset: PointModel = node.annotations.length > 0 ? node.annotations[0].offset : undefined;
        const annotation: PropertyBag = {};
        if (node.annotations.length > 0 && node.annotations[0].content !== text) { annotation.content = text; }
        if (labelOffset && (labelOffset.x !== label.offset.x || labelOffset.y !== label.offset.y)) { annotation.offset = label.offset; }
        if (Object.keys(annotation).length > 0) { changes.annotations = { 0: annotation }; }
        // A changed stereotype changes the shape of the generated node; the shape update compares with the old shape.
        const old: PropertyBag = {};
        if (infoOf(node).stereotype !== stereotype) {
            changes.shape = generated.shape;
            old.shape = cloneObject(node.shape);
        }
        const previous: boolean = protectedState(diagram);
        diagram.protectPropertyChange(true);
        Object.keys(changes).forEach((key: string) => {
            if (key === 'style') {
                assignAll(node.style, changes.style as PropertyBag);
            } else if (key === 'annotations') {
                assignAll(node.annotations[0], annotation);
            } else {
                assignAll(node, { [key]: changes[`${key}`] });
            }
        });
        if (changes.shape) {
            infoOf(node).stereotype = stereotype;
        }
        diagram.protectPropertyChange(previous);
        if (Object.keys(changes).length > 0) {
            diagram.nodePropertyChange(node, old as unknown as Node, changes as unknown as Node);
        }
        this.updateUserPorts(node, p);
    }

    // The user ports of a participant: ports that are no longer in the model are removed, new or moved ones are added.
    private updateUserPorts(node: Node, p: UmlCommunicationParticipantModel): void {
        const diagram: Diagram = this.diagram;
        const key: (port: PointPortModel) => string = (port: PointPortModel): string => port.id + '@' + port.offset.x + ',' + port.offset.y;
        const current: PointPortModel[] = (node.ports as PointPortModel[]).filter((port: PointPortModel) =>
            !(port.addInfo && infoOf(port).umlCommunication));
        const wanted: PointPortModel[] = (p.ports || []) as PointPortModel[];
        const stale: PointPortModel[] = current.filter((port: PointPortModel) =>
            !wanted.some((w: PointPortModel) => key(w) === key(port)));
        const added: PointPortModel[] = wanted.filter((w: PointPortModel) =>
            !current.some((port: PointPortModel) => key(w) === key(port)));
        if (stale.length > 0) {
            diagram.removePorts(node, stale);
        }
        if (added.length > 0) {
            diagram.addPorts(node, added.map((port: PointPortModel) => cloneObject(port) as PointPortModel));
        }
    }
}
