import { ExportModes } from '../../enum/enum';

/**
 * The outcome of a BPMN export.
 */
export type BpmnExportStatus = 'Success' | 'SuccessWithWarnings' | 'Cancelled' | 'Failed' | 'Rejected';

/**
 * The group a diagnostic belongs to.
 */
export type BpmnExportDiagnosticCategory = 'Request' | 'Element' | 'Content' | 'Document' | 'Download' | 'Internal';

/**
 * Options of {@link Diagram.exportToBpmn}.
 */
export interface BpmnExportOptions {
    /**
     * `Download` saves the file, `Data` only returns the XML.
     *
     * @default 'Download'
     */
    mode?: ExportModes;
    /**
     * The name of the downloaded file. `.bpmn` is added when the name has no extension.
     *
     * @default 'Diagram.bpmn'
     */
    fileName?: string;
}

/**
 * One problem found while exporting.
 */
export interface BpmnExportDiagnostic {
    /** A stable code, for example `UnsupportedNode`. */
    code: string;
    /** The severity. */
    severity: 'Warning' | 'Error';
    /** The group the diagnostic belongs to. */
    category: BpmnExportDiagnosticCategory;
    /** A readable, localized message. */
    message: string;
    /** The id of the diagram element the diagnostic is about. */
    elementId?: string;
}

/**
 * The result of {@link Diagram.exportToBpmn}.
 */
export interface BpmnExportResult {
    /** The outcome. */
    status: BpmnExportStatus;
    /** The BPMN 2.0 XML document. Absent when the export was cancelled or failed. */
    xml?: string;
    /** The problems found. */
    diagnostics: BpmnExportDiagnostic[];
    /** True when the document was built but the file could not be saved. */
    downloadFailed?: boolean;
}
