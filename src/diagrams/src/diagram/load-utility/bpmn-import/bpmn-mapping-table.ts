import { BpmnImportDiagnosticCode } from './bpmn-import-types';

/**
 * The classification of a manifest row (specification section 14, `-069`).
 *
 * @private
 */
export type BpmnMappingClass = 'Native' | 'Approximated' | 'PreservedOnly' | 'Unsupported';

/**
 * What the mapper builds for a row.
 *
 * @private
 */
export type BpmnMappingKind = 'Task' | 'SubProcess' | 'Event' | 'BoundaryEvent' | 'Gateway' | 'DataObject' | 'DataStore' |
'TextAnnotation' | 'Group' | 'SequenceFlow' | 'MessageFlow' | 'Association' | 'DataAssociation' | 'Participant' | 'Lane' |
'None';

/**
 * One row of the mapping manifest, keyed by BPMN local name in the MODEL namespace.
 *
 * @private
 */
export interface BpmnMappingRow {
    /** The BPMN local name. */
    localName: string;
    /** What the mapper builds. */
    kind: BpmnMappingKind;
    /** The manifest classification. */
    classification: BpmnMappingClass;
    /** The diagnostic the row names, if any. */
    diagnostic?: BpmnImportDiagnosticCode;
    /** For Unsupported rows: true when the element is in the importer's intended scope, so it makes the result partial. */
    inScope: boolean;
    /** Kind-specific value: the task type, event type, gateway type or data object type. */
    value?: string;
}

/**
 * The mapping manifest as data. Variants that depend on attributes (instantiate, isInterrupting, isSequential,
 * triggeredByEvent, eventGatewayType) are resolved by the element mapper from the row of their element.
 *
 * @private
 */
export const BPMN_MAPPING_TABLE: BpmnMappingRow[] = [
    { localName: 'task', kind: 'Task', classification: 'Native', inScope: true, value: 'None' },
    { localName: 'userTask', kind: 'Task', classification: 'Native', inScope: true, value: 'User' },
    { localName: 'serviceTask', kind: 'Task', classification: 'Native', inScope: true, value: 'Service' },
    { localName: 'sendTask', kind: 'Task', classification: 'Native', inScope: true, value: 'Send' },
    { localName: 'receiveTask', kind: 'Task', classification: 'Native', inScope: true, value: 'Receive' },
    { localName: 'manualTask', kind: 'Task', classification: 'Native', inScope: true, value: 'Manual' },
    { localName: 'businessRuleTask', kind: 'Task', classification: 'Native', inScope: true, value: 'BusinessRule' },
    { localName: 'scriptTask', kind: 'Task', classification: 'Native', inScope: true, value: 'Script' },
    { localName: 'callActivity', kind: 'Task', classification: 'Native', inScope: true, value: 'None' },
    { localName: 'subProcess', kind: 'SubProcess', classification: 'Native', inScope: true },
    { localName: 'transaction', kind: 'SubProcess', classification: 'Native', inScope: true },
    { localName: 'adHocSubProcess', kind: 'SubProcess', classification: 'Native', inScope: true },
    { localName: 'startEvent', kind: 'Event', classification: 'Native', inScope: true, value: 'Start' },
    { localName: 'intermediateCatchEvent', kind: 'Event', classification: 'Native', inScope: true, value: 'Intermediate' },
    { localName: 'intermediateThrowEvent', kind: 'Event', classification: 'Native', inScope: true, value: 'ThrowingIntermediate' },
    { localName: 'endEvent', kind: 'Event', classification: 'Native', inScope: true, value: 'End' },
    { localName: 'boundaryEvent', kind: 'BoundaryEvent', classification: 'Native', inScope: true, value: 'Intermediate' },
    { localName: 'exclusiveGateway', kind: 'Gateway', classification: 'Native', inScope: true, value: 'Exclusive' },
    { localName: 'inclusiveGateway', kind: 'Gateway', classification: 'Native', inScope: true, value: 'Inclusive' },
    { localName: 'parallelGateway', kind: 'Gateway', classification: 'Native', inScope: true, value: 'Parallel' },
    { localName: 'complexGateway', kind: 'Gateway', classification: 'Native', inScope: true, value: 'Complex' },
    { localName: 'eventBasedGateway', kind: 'Gateway', classification: 'Native', inScope: true, value: 'EventBased' },
    { localName: 'dataObjectReference', kind: 'DataObject', classification: 'Native', inScope: true, value: 'None' },
    // The semantic definition of a data object has no shape of its own: the dataObjectReference is the drawn element.
    { localName: 'dataObject', kind: 'None', classification: 'PreservedOnly', inScope: false },
    { localName: 'dataInput', kind: 'DataObject', classification: 'Native', inScope: true, value: 'Input' },
    { localName: 'dataOutput', kind: 'DataObject', classification: 'Native', inScope: true, value: 'Output' },
    { localName: 'dataStoreReference', kind: 'DataStore', classification: 'Native', inScope: true },
    { localName: 'textAnnotation', kind: 'TextAnnotation', classification: 'Native', inScope: true },
    { localName: 'group', kind: 'Group', classification: 'Native', inScope: true },
    { localName: 'sequenceFlow', kind: 'SequenceFlow', classification: 'Native', inScope: true },
    { localName: 'messageFlow', kind: 'MessageFlow', classification: 'Native', inScope: true },
    { localName: 'association', kind: 'Association', classification: 'Native', inScope: true },
    { localName: 'dataInputAssociation', kind: 'DataAssociation', classification: 'Native', inScope: true },
    { localName: 'dataOutputAssociation', kind: 'DataAssociation', classification: 'Native', inScope: true },
    { localName: 'participant', kind: 'Participant', classification: 'Native', inScope: true },
    { localName: 'lane', kind: 'Lane', classification: 'Native', inScope: true },
    { localName: 'choreography', kind: 'None', classification: 'Unsupported', diagnostic: 'UnsupportedElement', inScope: false },
    { localName: 'choreographyTask', kind: 'None', classification: 'Unsupported', diagnostic: 'UnsupportedElement', inScope: false },
    { localName: 'subChoreography', kind: 'None', classification: 'Unsupported', diagnostic: 'UnsupportedElement', inScope: false },
    { localName: 'callChoreography', kind: 'None', classification: 'Unsupported', diagnostic: 'UnsupportedElement', inScope: false },
    { localName: 'conversation', kind: 'None', classification: 'Unsupported', diagnostic: 'UnsupportedElement', inScope: false },
    { localName: 'subConversation', kind: 'None', classification: 'Unsupported', diagnostic: 'UnsupportedElement', inScope: false },
    { localName: 'callConversation', kind: 'None', classification: 'Unsupported', diagnostic: 'UnsupportedElement', inScope: false },
    { localName: 'conversationLink', kind: 'None', classification: 'Unsupported', diagnostic: 'UnsupportedElement', inScope: false },
    { localName: 'documentation', kind: 'None', classification: 'PreservedOnly', inScope: false },
    { localName: 'extensionElements', kind: 'None', classification: 'PreservedOnly', inScope: false },
    { localName: 'message', kind: 'None', classification: 'PreservedOnly', inScope: false },
    { localName: 'signal', kind: 'None', classification: 'PreservedOnly', inScope: false },
    { localName: 'error', kind: 'None', classification: 'PreservedOnly', inScope: false },
    { localName: 'escalation', kind: 'None', classification: 'PreservedOnly', inScope: false },
    { localName: 'itemDefinition', kind: 'None', classification: 'PreservedOnly', inScope: false },
    { localName: 'resource', kind: 'None', classification: 'PreservedOnly', inScope: false },
    { localName: 'ioSpecification', kind: 'None', classification: 'PreservedOnly', inScope: false },
    { localName: 'loopCardinality', kind: 'None', classification: 'PreservedOnly', inScope: false },
    { localName: 'completionCondition', kind: 'None', classification: 'PreservedOnly', inScope: false }
];

// Standard elements without a row that still belong to an in-scope family (process, collaboration, data, artifact).
const IN_SCOPE_FAMILY: string[] = ['activity', 'event', 'gateway', 'flowNode', 'implicitThrowEvent', 'dataState',
    'property', 'laneSet', 'childLaneSet', 'process', 'collaboration', 'category', 'categoryValue'];

/**
 * Returns the manifest row of a MODEL element by local name. A MODEL element with no row is Unsupported;
 * it is in scope when it belongs to an in-scope family (`-071`).
 *
 * @private
 * @param {string} localName - The BPMN local name.
 * @returns {BpmnMappingRow} The row.
 */
export function findBpmnMappingRow(localName: string): BpmnMappingRow {
    for (let i: number = 0; i < BPMN_MAPPING_TABLE.length; i++) {
        if (BPMN_MAPPING_TABLE[parseInt(i.toString(), 10)].localName === localName) {
            return BPMN_MAPPING_TABLE[parseInt(i.toString(), 10)];
        }
    }
    return {
        localName: localName, kind: 'None', classification: 'Unsupported', diagnostic: 'UnsupportedElement',
        inScope: IN_SCOPE_FAMILY.indexOf(localName) >= 0
    };
}
