import { Diagram } from '../../diagram';
import { BpmnExportDiagnostic, BpmnExportDiagnosticCategory } from './bpmn-export-types';

interface CatalogueEntry {
    severity: 'Warning' | 'Error';
    category: BpmnExportDiagnosticCategory;
    message: string;
}

/**
 * The stable diagnostic codes of the BPMN export. The message is the English fallback of the locale key `bpmnExport<Code>`.
 *
 * @private
 */
export const bpmnExportCatalogue: { [code: string]: CatalogueEntry } = {
    NotRendered: { severity: 'Error', category: 'Request', message: 'The diagram must be rendered before it is exported to BPMN.' },
    ModuleNotInjected: { severity: 'Error', category: 'Request', message: 'The ImportAndExportBPMN module is not injected.' },
    ExportInProgress: { severity: 'Error', category: 'Request', message: 'Another BPMN export is already running on this diagram.' },
    ExportCancelled: { severity: 'Warning', category: 'Request', message: 'The BPMN export was cancelled.' },
    InternalError: { severity: 'Error', category: 'Internal', message: 'The diagram could not be exported to BPMN.' },
    DownloadFailed: { severity: 'Warning', category: 'Download', message: 'The BPMN document was created but the file could not be saved.' },
    UnsupportedNode: { severity: 'Warning', category: 'Element', message: 'The node is not a BPMN shape and was not exported.' },
    ApproximatedGateway: { severity: 'Warning', category: 'Element', message: 'The gateway has no kind and was written as exclusive.' },
    RotationIgnored: { severity: 'Warning', category: 'Element', message: 'The rotation of the element is not written.' },
    ConnectorNotExported: { severity: 'Warning', category: 'Element', message: 'The connector is not connected to two exported nodes.' },
    InvalidId: { severity: 'Warning', category: 'Element', message: 'The id of the element is not a valid XML name and a new id was written.' },
    ExtraAnnotation: { severity: 'Warning', category: 'Element', message: 'Only the first annotation of an element is written.' },
    BlackBoxLanes: { severity: 'Warning', category: 'Element', message: 'The pool has no members, so it was written without a process and its lanes were not written.' },
    DefaultFlowNotWritten: { severity: 'Warning', category: 'Element', message: 'The default flow was not written because its source cannot hold a default flow or already has one.' },
    EventTriggerNotPermitted: { severity: 'Warning', category: 'Element', message: 'BPMN does not permit this event type with this trigger. The trigger was written as set in the diagram, so the exported document does not follow BPMN for this event.' },
    InvalidXmlCharacter: { severity: 'Warning', category: 'Content', message: 'Characters that XML 1.0 does not allow were removed from the text of the element.' },
    CarriedIdNotKept: { severity: 'Warning', category: 'Element', message: 'The id the element had in the imported document was invalid or taken, so a new id was written.' },
    PreservedContentTypeChanged: { severity: 'Warning', category: 'Content', message: 'The element type changed after import. Only the preserved documentation and extensions were written; the content specific to the old type was discarded.' },
    PreservedContentDiscarded: { severity: 'Warning', category: 'Content', message: 'Preserved content could not be written back because the model no longer has the part it belongs to, or its id is already used.' },
    PreservedReferenceUnresolved: { severity: 'Warning', category: 'Content', message: 'Preserved content refers to an element that no longer exists, so that content was not written.' },
    PreservedNamespaceRemapped: { severity: 'Warning', category: 'Content', message: 'A namespace prefix of the preserved content was already used for another namespace, so a new prefix was written.' },
    PreservedContentIgnored: { severity: 'Warning', category: 'Content', message: 'The preserved content is of an unknown version or form, so it was not written.' },
    PreservedContentMalformed: { severity: 'Error', category: 'Content', message: 'The preserved content of the element is not well-formed, so the export failed.' },
    BoundaryEventUnattached: { severity: 'Warning', category: 'Element', message: 'The boundary event is not attached to an activity, so it was written as an intermediate catch event.' },
    ColourNotWritten: { severity: 'Warning', category: 'Content', message: 'The colour is neither a hexadecimal colour nor a colour name, so it was not written.' },
    ConditionBodyMissing: { severity: 'Warning', category: 'Element', message: 'EJ2 holds no condition text, so an empty condition was written.' },
    MessageShapeNoDiagram: { severity: 'Warning', category: 'Element', message: 'This message was written as a message definition. BPMN has no diagram shape for it, so its position was not written.' },
    ConnectorCrossesContainers: { severity: 'Warning', category: 'Element', message: 'The two ends belong to different processes or sub-processes, so the connector was not exported.' },
    MessageFlowInsidePool: { severity: 'Warning', category: 'Element', message: 'A message flow cannot join two elements of the same pool and was not exported.' },
    MessageFlowWithoutPools: { severity: 'Warning', category: 'Element', message: 'A message flow needs pools and was not exported.' },
    EventDefinitionsMissing: { severity: 'Warning', category: 'Element', message: 'The trigger is Multiple or Parallel but the diagram does not say which triggers it combines, so a message and a signal definition were written in their place.' },
    ApproximatedDataObject: { severity: 'Warning', category: 'Element', message: 'A data input or data output shape was written as a data object reference.' }
};

/**
 * Builds a diagnostic from the catalogue.
 *
 * @private
 * @param {string} code - A key of the catalogue.
 * @param {Function} lookup - Returns the localized text of a locale key, or the key itself when there is none.
 * @param {string} elementId - The element the diagnostic is about.
 * @returns {BpmnExportDiagnostic} The diagnostic.
 */
export function createBpmnExportDiagnostic(code: string, lookup?: (key: string) => string, elementId?: string): BpmnExportDiagnostic {
    const entry: CatalogueEntry = bpmnExportCatalogue[code as string];
    const key: string = 'bpmnExport' + code;
    const text: string = lookup ? lookup(key) : key;
    const diagnostic: BpmnExportDiagnostic = {
        code: code, severity: entry.severity, category: entry.category, message: text && text !== key ? text : entry.message
    };
    if (elementId !== undefined) { diagnostic.elementId = elementId; }
    return diagnostic;
}

/**
 * Returns the function that reads a locale key of the diagram.
 *
 * @private
 * @param {Diagram} diagram - The diagram.
 * @returns {Function} The lookup.
 */
export function getBpmnExportLookup(diagram: Diagram): (key: string) => string {
    return (key: string) => diagram.localeObj ? diagram.localeObj.getConstant(key) : key;
}
