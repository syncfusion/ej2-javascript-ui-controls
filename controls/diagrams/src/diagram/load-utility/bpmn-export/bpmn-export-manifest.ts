/**
 * One row of the approved mapping manifest (Spec Kit section 14).
 *
 * @private
 */
export interface BpmnExportRow {
    /** The manifest row, for example `M-T-04`. */
    row: string;
    /** The lookup key built from the EJ2 shape type, for example `task:Service`. */
    key: string;
    /** The class of the row. */
    cls: 'Native' | 'Approximated' | 'Unsupported' | 'NotApplicable';
    /** The BPMN element written, absent when nothing is written. */
    xml?: string;
    /** The diagnostic code raised when the row is not Native. */
    diagnostic?: string;
}

const row: (row: string, key: string, cls: BpmnExportRow['cls'], xml?: string, diagnostic?: string) => BpmnExportRow =
    (r: string, key: string, cls: BpmnExportRow['cls'], xml?: string, diagnostic?: string): BpmnExportRow => {
        return { row: r, key: key, cls: cls, xml: xml, diagnostic: diagnostic };
    };

/**
 * The mapping manifest as data. The writer takes element names and classes from here.
 *
 * @private
 */
export const bpmnExportManifest: BpmnExportRow[] = [
    row('M-T-01', 'task:None', 'Native', 'task'),
    row('M-T-02', 'task:User', 'Native', 'userTask'),
    row('M-T-03', 'task:Manual', 'Native', 'manualTask'),
    row('M-T-04', 'task:Service', 'Native', 'serviceTask'),
    row('M-T-05', 'task:BusinessRule', 'Native', 'businessRuleTask'),
    row('M-T-06', 'task:Script', 'Native', 'scriptTask'),
    row('M-T-07', 'task:Send', 'Native', 'sendTask'),
    row('M-T-08', 'task:Receive', 'Native', 'receiveTask'),
    row('M-T-09', 'task:InstantiatingReceive', 'Native', 'receiveTask'),
    row('M-T-10', 'task:Call', 'Native', 'callActivity'),
    row('M-E-13', 'event:Start', 'Native', 'startEvent'),
    row('M-E-14', 'event:Intermediate', 'Native', 'intermediateCatchEvent'),
    row('M-E-15', 'event:ThrowingIntermediate', 'Native', 'intermediateThrowEvent'),
    row('M-E-16', 'event:End', 'Native', 'endEvent'),
    row('M-E-17', 'event:NonInterruptingStart', 'Native', 'startEvent'),
    row('M-E-19', 'event:NonInterruptingIntermediate', 'Approximated', 'intermediateCatchEvent', 'UnattachedBoundaryEvent'),
    row('M-E-20', 'trigger:None', 'Native'),
    row('M-E-21', 'trigger:Message', 'Native', 'messageEventDefinition'),
    row('M-E-22', 'trigger:Timer', 'Native', 'timerEventDefinition'),
    row('M-E-23', 'trigger:Conditional', 'Approximated', 'conditionalEventDefinition', 'ConditionBodyMissing'),
    row('M-E-24', 'trigger:Signal', 'Native', 'signalEventDefinition'),
    row('M-E-25', 'trigger:Escalation', 'Native', 'escalationEventDefinition'),
    row('M-E-26', 'trigger:Error', 'Native', 'errorEventDefinition'),
    row('M-E-27', 'trigger:Compensation', 'Native', 'compensateEventDefinition'),
    row('M-E-28', 'trigger:Link', 'Native', 'linkEventDefinition'),
    row('M-E-29', 'trigger:Cancel', 'Native', 'cancelEventDefinition'),
    row('M-E-30', 'trigger:Terminate', 'Native', 'terminateEventDefinition'),
    row('M-E-31', 'trigger:Multiple', 'Approximated', undefined, 'EventDefinitionsMissing'),
    row('M-E-32', 'trigger:Parallel', 'Approximated', undefined, 'EventDefinitionsMissing'),
    row('M-E-73', 'event:SubEvent', 'Native', 'boundaryEvent'),
    row('M-G-33', 'gateway:Exclusive', 'Native', 'exclusiveGateway'),
    row('M-G-34', 'gateway:Inclusive', 'Native', 'inclusiveGateway'),
    row('M-G-35', 'gateway:Parallel', 'Native', 'parallelGateway'),
    row('M-G-36', 'gateway:Complex', 'Native', 'complexGateway'),
    row('M-G-37', 'gateway:EventBased', 'Native', 'eventBasedGateway'),
    row('M-G-38', 'gateway:ExclusiveEventBased', 'Native', 'eventBasedGateway'),
    row('M-G-39', 'gateway:ParallelEventBased', 'Native', 'eventBasedGateway'),
    row('M-G-40', 'gateway:None', 'Approximated', 'exclusiveGateway', 'ApproximatedGateway'),
    row('M-F-41', 'flow:Sequence', 'Native', 'sequenceFlow'),
    row('M-F-42', 'flow:Conditional', 'Native', 'sequenceFlow'),
    row('M-F-43', 'flow:Default', 'Native', 'sequenceFlow'),
    row('M-F-44', 'flow:Message', 'Native', 'messageFlow'),
    row('M-F-45', 'flow:Association', 'Native', 'association'),
    row('M-F-46', 'flow:Plain', 'Native', 'sequenceFlow'),
    row('M-F-81', 'flow:ConditionalEmpty', 'Approximated', 'sequenceFlow', 'ConditionBodyMissing'),
    row('M-D-47', 'data:DataObject', 'Native', 'dataObjectReference'),
    row('M-D-49', 'data:DataSource', 'Native', 'dataStoreReference'),
    row('M-C-52', 'container:process', 'Native', 'process'),
    row('M-C-53', 'container:pool', 'Native', 'participant'),
    row('M-C-54', 'container:lane', 'Native', 'lane'),
    row('M-C-55', 'container:phase', 'NotApplicable'),
    row('M-C-57', 'container:subProcess', 'Native', 'subProcess'),
    row('M-C-59', 'container:eventSubProcess', 'Native', 'subProcess'),
    row('M-C-60', 'container:transaction', 'Native', 'transaction'),
    row('M-C-61', 'container:adHoc', 'Native', 'adHocSubProcess'),
    row('M-C-76', 'container:transactionSuccess', 'Unsupported', undefined, 'UnsupportedNode'),
    row('M-C-80', 'container:blackBox', 'Approximated', 'participant', 'BlackBoxLanes'),
    row('M-A-62', 'artifact:Group', 'Native', 'group'),
    row('M-A-63', 'artifact:TextAnnotation', 'Native', 'textAnnotation'),
    row('M-A-64', 'artifact:EJ2Group', 'Unsupported', undefined, 'UnsupportedNode'),
    row('M-M-65', 'message:Message', 'Native', 'message'),
    row('M-M-72', 'message:Other', 'Unsupported', undefined, 'UnsupportedNode')
];

const index: { [key: string]: BpmnExportRow } = {};
bpmnExportManifest.forEach((r: BpmnExportRow) => { index[r.key] = r; });

/**
 * Finds the manifest row of an EJ2 shape type.
 *
 * @private
 * @param {string} key - The row key, for example `task:Service`.
 * @returns {BpmnExportRow} The row, or undefined when the manifest has none.
 */
export function findBpmnExportRow(key: string): BpmnExportRow {
    return index[key as string];
}

/**
 * The triggers BPMN 2.0.2 permits for each event type of the Diagram. Start events include the event sub-process triggers.
 *
 * @private
 */
export const bpmnPermittedTriggers: { [event: string]: string[] } = {
    Start: ['None', 'Message', 'Timer', 'Conditional', 'Signal', 'Multiple', 'Parallel', 'Escalation', 'Error', 'Compensation'],
    NonInterruptingStart: ['Message', 'Timer', 'Conditional', 'Signal', 'Multiple', 'Parallel', 'Escalation'],
    Intermediate: ['None', 'Message', 'Timer', 'Conditional', 'Link', 'Signal', 'Multiple', 'Parallel', 'Escalation', 'Error', 'Cancel', 'Compensation'],
    NonInterruptingIntermediate: ['Message', 'Timer', 'Conditional', 'Signal', 'Multiple', 'Parallel', 'Escalation'],
    ThrowingIntermediate: ['None', 'Message', 'Escalation', 'Link', 'Compensation', 'Signal', 'Multiple'],
    End: ['None', 'Message', 'Escalation', 'Error', 'Cancel', 'Compensation', 'Signal', 'Multiple', 'Terminate']
};
