/**
 * Public types of the BPMN 2.0 XML import.
 */

/**
 * Options of `Diagram.importFromBpmn`.
 */
export interface BpmnImportOptions {
    /** Zero-based index of the BPMNDiagram to import, in document order. Default 0. */
    diagramIndex?: number;
    /** Keep content the Diagram does not draw on the model. Default true. */
    preserveUnsupportedContent?: boolean;
}

/** The outcome of a BPMN import call. 'Rejected' means the call did not start. */
export type BpmnImportStatus = 'Success' | 'Partial' | 'Failed' | 'Cancelled' | 'Rejected';

/** The severity of a BPMN import diagnostic. */
export type BpmnDiagnosticSeverity = 'Error' | 'Warning';

/** The stable codes of BPMN import diagnostics. */
export type BpmnImportDiagnosticCode = 'InvalidXml' | 'DoctypeNotAllowed' | 'UnsupportedEncoding' | 'EncodingConflict' |
'NotBpmnDefinitions' | 'MissingDiagramInterchange' | 'InvalidDiagramIndex' | 'CommitFailed' | 'UnsupportedElement' |
'UnsupportedAttribute' | 'UnsupportedExtension' | 'MissingDiagramInfo' | 'InvalidColor' | 'DanglingReference' |
'DuplicateId' | 'DuplicateDiRecord' | 'FlattenedLane' | 'MissingId' | 'DerivedSubProcessShell' |
'ApproximatedLabelPosition' | 'ApproximatedBoundaryPosition' | 'BoundaryEventNotAttached' |
'MessageFlowNotConnected' | 'NodeRepositioned' | 'LaneMembershipConflict' | 'NotRendered' | 'ImportInProgress' |
'InvalidInput' | 'ModuleNotInjected' | 'EncodingRepaired';

/** A single diagnostic reported by the BPMN import. */
export interface BpmnImportDiagnostic {
    /** Stable diagnostic code. */
    code: BpmnImportDiagnosticCode;
    /** Severity of the diagnostic. */
    severity: BpmnDiagnosticSeverity;
    /** Source semantic id, as written. */
    elementId?: string;
    /** BPMN local name, for example 'userTask'. */
    elementType?: string;
    /** Dangling-reference cases only. */
    unresolvedReference?: string;
    /** UnsupportedExtension only. */
    namespace?: string;
    /** UnsupportedExtension only. */
    count?: number;
    /** Localized message. */
    message: string;
}

/** The result of a BPMN import call. */
export interface BpmnImportResult {
    /** Import outcome. */
    status: BpmnImportStatus;
    /** One ordered list of diagnostics. */
    diagnostics: BpmnImportDiagnostic[];
    /** True only for status 'Failed' after the commit began. */
    diagramModified: boolean;
}
