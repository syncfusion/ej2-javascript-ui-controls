import { Diagram } from '../diagram';import { Node } from '../objects/node';import { Connector } from '../objects/connector';import { NodeModel } from '../objects/node-model';import { ConnectorModel } from '../objects/connector-model';import { PathAnnotationModel, ShapeAnnotationModel } from '../objects/annotation-model';import { DiagramAction, AnnotationConstraints, PortVisibility } from '../enum/enum';import { DiagramElement } from '../core/elements/diagram-element';import { Size } from '../primitives/size';import { PointModel } from '../primitives/point-model';import { TextStyleModel } from '../core/appearance-model';import { measureHtmlText } from '../utility/dom-util';import { ChildProperty, Collection, Complex, Property } from '@syncfusion/ej2-base';import { ShapeStyle, StrokeStyle, TextStyle } from '../core/appearance';import { ShapeStyleModel, StrokeStyleModel } from '../core/appearance-model';import { PointPort } from '../objects/port';import { PointPortModel } from '../objects/port-model';import { Segments } from '../enum/enum';import { cloneObject } from '../utility/base-util';import { getParticipantShapePath } from './uml-participant-util';import { HistoryEntry } from './history';
import {UmlCommunicationParticipantStereotype,UmlCommunicationMessageDirection,UmlCommunicationMessageType} from "./communication-diagram";

/**
 * Interface for a class UmlCommunicationParticipant
 */
export interface UmlCommunicationParticipantModel {

    /**
     * A unique identifier of the participant. It is also the id of the generated node.
     *
     * @default undefined
     */
    id?: string;

    /**
     * The label of the participant. When empty, `instanceName : classifierName` is used.
     *
     * @default ''
     */
    content?: string;

    /**
     * The instance name, used to build the label when `content` is empty.
     *
     * @default ''
     */
    instanceName?: string;

    /**
     * The classifier name, used to build the label when `content` is empty.
     *
     * @default ''
     */
    classifierName?: string;

    /**
     * The stereotype that decides the shape of the participant.
     *
     * @default 'Object'
     */
    stereotype?: UmlCommunicationParticipantStereotype;

    /**
     * Horizontal position of the participant center. Written back after the participant is dragged.
     *
     * @default undefined
     */
    offsetX?: number;

    /**
     * Vertical position of the participant center. Written back after the participant is dragged.
     *
     * @default undefined
     */
    offsetY?: number;

    /**
     * Width of the participant.
     *
     * @default 120
     */
    width?: number;

    /**
     * Height of the participant.
     *
     * @default 50
     */
    height?: number;

    /**
     * Visual style (fill, stroke) of the generated participant node.
     *
     * @default {}
     */
    style?: ShapeStyleModel;

    /**
     * Optional fixed connection points of the participant. Links can refer to them with sourcePortID and targetPortID.
     *
     * @aspDefaultValueIgnore
     * @default []
     */
    ports?: PointPortModel[];

    /**
     * Application information. It does not affect the rendering.
     *
     * @aspDefaultValueIgnore
     * @default undefined
     */
    addInfo?: Object;

}

/**
 * Interface for a class UmlCommunicationLink
 */
export interface UmlCommunicationLinkModel {

    /**
     * A unique identifier of the link. It is also the id of the generated connector.
     *
     * @default undefined
     */
    id?: string;

    /**
     * The id of the source participant.
     *
     * @default undefined
     */
    sourceID?: string;

    /**
     * The id of the target participant.
     *
     * @default undefined
     */
    targetID?: string;

    /**
     * Optional port id on the source participant. Advanced override only.
     *
     * @default undefined
     */
    sourcePortID?: string;

    /**
     * Optional port id on the target participant. Advanced override only.
     *
     * @default undefined
     */
    targetPortID?: string;

    /**
     * The routing type of the generated connector. A link from a participant to itself is always orthogonal.
     *
     * @default 'Straight'
     */
    type?: Segments;

    /**
     * Visual style (stroke) of the generated connector.
     *
     * @default {}
     */
    style?: StrokeStyleModel;

    /**
     * Text style of the direction arrows of the link, for example `color` and `fontSize`.
     * It applies to the arrows of both directions.
     *
     * @default {}
     */
    arrowStyle?: TextStyleModel;

    /**
     * Application information. It does not affect the rendering.
     *
     * @aspDefaultValueIgnore
     * @default undefined
     */
    addInfo?: Object;

}

/**
 * Interface for a class UmlCommunicationMessage
 */
export interface UmlCommunicationMessageModel {

    /**
     * A unique identifier of the message.
     *
     * @default undefined
     */
    id?: string;

    /**
     * The id of the link that carries the message.
     *
     * @default undefined
     */
    linkID?: string;

    /**
     * The sequence number, for example `1.1` or `2a`. It is never parsed from the content.
     *
     * @default undefined
     */
    sequenceNumber?: string;

    /**
     * The text of the message.
     *
     * @default ''
     */
    content?: string;

    /**
     * The direction of the message relative to its link.
     *
     * @default 'SourceToTarget'
     */
    direction?: UmlCommunicationMessageDirection;

    /**
     * The type of the message.
     *
     * @default 'Synchronous'
     */
    type?: UmlCommunicationMessageType;

    /**
     * Text style of the message annotation, for example `color`, `fontSize`, `bold` and `fontFamily`.
     *
     * @default {}
     */
    style?: TextStyleModel;

}

/**
 * Interface for a class UmlCommunicationDiagram
 */
export interface UmlCommunicationDiagramModel {

    /**
     * The participants of the communication diagram.
     *
     * @aspDefaultValueIgnore
     * @default []
     */
    participants?: UmlCommunicationParticipantModel[];

    /**
     * The links between participants.
     *
     * @aspDefaultValueIgnore
     * @default []
     */
    links?: UmlCommunicationLinkModel[];

    /**
     * The messages carried by the links.
     *
     * @aspDefaultValueIgnore
     * @default []
     */
    messages?: UmlCommunicationMessageModel[];

    /**
     * Distance in pixels between a link and its direction arrows; the messages are stacked behind the arrows.
     *
     * @default 0
     */
    baseDistance?: number;

}