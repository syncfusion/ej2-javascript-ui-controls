import { Diagram } from '../../diagram';
import { DiagramEvent } from '../../enum/enum';
import { IImportingEventArgs } from '../../objects/interface/IElement';
import {
    BpmnImportDiagnosticCode, BpmnImportOptions, BpmnImportResult
} from './bpmn-import-types';
import { readBpmnInput, BpmnReadResult } from './bpmn-input-reader';
import { parseBpmnXml, BpmnParseResult } from './bpmn-xml-reader';
import { buildBpmnIndex, BpmnIndexResult } from './bpmn-index';
import { BpmnDiagnosticCollector, computeBpmnStatus } from './bpmn-diagnostics';
import { buildBpmnPlan, BpmnPlan } from './bpmn-plan';
import { NodeModel } from '../../objects/node-model';
import { ConnectorModel } from '../../objects/connector-model';
import { BpmnExport } from '../bpmn-export/bpmn-export';
import { createBpmnExportDiagnostic, getBpmnExportLookup } from '../bpmn-export/bpmn-export-diagnostics';
import { BpmnExportOptions, BpmnExportResult } from '../bpmn-export/bpmn-export-types';

const bpmnRejectionMessages: { [code: string]: string } = {
    NotRendered: 'The diagram must be rendered before importing a BPMN document.',
    ImportInProgress: 'Another BPMN document is already being imported.',
    InvalidInput: 'The BPMN source must be a string or a Blob.',
    ModuleNotInjected: 'The ImportAndExportBPMN module is not injected.'
};

/**
 * Creates the result of a call that is rejected before the import starts.
 *
 * @private
 * @param {Diagram} diagram - The diagram that received the call.
 * @param {BpmnImportDiagnosticCode} code - The API-precondition code.
 * @returns {BpmnImportResult} A Rejected result.
 */
export function createBpmnImportRejectedResult(diagram: Diagram, code: BpmnImportDiagnosticCode): BpmnImportResult {
    const key: string = 'bpmnImport' + code;
    const text: string = diagram.localeObj ? diagram.localeObj.getConstant(key) : key;
    return {
        status: 'Rejected',
        diagnostics: [{ code: code, severity: 'Error', message: text && text !== key ? text : bpmnRejectionMessages[code as string] }],
        diagramModified: false
    };
}

/**
 * Handles BPMN 2.0 import and export for the diagram.
 * Inject it with `Diagram.Inject(ImportAndExportBPMN)`.
 */
export class ImportAndExportBPMN {
    private diagram: Diagram;
    private isRunning: boolean = false;
    private isExporting: boolean = false;

    /**
     * Imports a BPMN 2.0 XML document and replaces the diagram content with it.
     *
     * @private
     * @param {string | Blob} source - The XML text, a Blob or a File.
     * @param {Diagram} diagram - The diagram that receives the content.
     * @param {BpmnImportOptions} options - Import options.
     * @returns {Promise<BpmnImportResult>} The import result.
     */
    public async import(source: string | Blob, diagram: Diagram, options?: BpmnImportOptions): Promise<BpmnImportResult> {
        this.diagram = diagram;
        // The rendered check is made by Diagram.importFromBpmn, because an unrendered diagram has no modules yet.
        if (this.isRunning) {
            return createBpmnImportRejectedResult(diagram, 'ImportInProgress');
        }
        if (!(typeof source === 'string' || (typeof Blob !== 'undefined' && source instanceof Blob))) {
            return createBpmnImportRejectedResult(diagram, 'InvalidInput');
        }
        this.isRunning = true;
        try {
            return await this.run(source, options);
        } finally {
            this.isRunning = false;
        }
    }

    /**
     * Exports the diagram as a BPMN 2.0 XML document. The work is done by the export helper, which shares no code with import.
     *
     * @private
     * @param {Diagram} diagram - The diagram to export.
     * @param {BpmnExportOptions} options - Export options.
     * @returns {Promise<BpmnExportResult>} The export result.
     */
    public async exportToBpmn(diagram: Diagram, options?: BpmnExportOptions): Promise<BpmnExportResult> {
        if (this.isExporting) {
            return { status: 'Rejected', diagnostics: [createBpmnExportDiagnostic('ExportInProgress', getBpmnExportLookup(diagram))] };
        }
        this.isExporting = true;
        try {
            return await new BpmnExport(diagram).exportToBpmn(options);
        } finally {
            this.isExporting = false;
        }
    }

    private lookup(code: BpmnImportDiagnosticCode): string {
        return this.diagram.localeObj.getConstant('bpmnImport' + code);
    }

    private fail(code: BpmnImportDiagnosticCode, collector: BpmnDiagnosticCollector): BpmnImportResult {
        collector.add(code, {});
        this.diagram.triggerEvent(DiagramEvent.diagramImporting, { status: 'failed', format: 'Bpmn' } as IImportingEventArgs);
        return { status: 'Failed', diagnostics: collector.toList(), diagramModified: false };
    }

    private async run(source: string | Blob, options?: BpmnImportOptions): Promise<BpmnImportResult> {
        const collector: BpmnDiagnosticCollector = new BpmnDiagnosticCollector((code: BpmnImportDiagnosticCode) => this.lookup(code));
        let plan: BpmnPlan;
        const diagramIndex: number = options && options.diagramIndex !== undefined ? options.diagramIndex : 0;
        try {
            const read: BpmnReadResult = await readBpmnInput(source);
            if (read.code) { return this.fail(read.code, collector); }
            if (read.repaired) { collector.add('EncodingRepaired', {}); }
            const parsed: BpmnParseResult = parseBpmnXml(read.text);
            if (parsed.code) { return this.fail(parsed.code, collector); }
            const indexed: BpmnIndexResult = buildBpmnIndex(parsed.root, options ? options.diagramIndex : undefined);
            if (indexed.code) { return this.fail(indexed.code, collector); }
            plan = buildBpmnPlan(indexed.index, collector, !options || options.preserveUnsupportedContent !== false);
        } catch (error) {
            return this.fail('InvalidXml', collector);
        }
        const started: IImportingEventArgs = { status: 'started', format: 'Bpmn', diagramIndex: diagramIndex, cancel: false };
        this.diagram.triggerEvent(DiagramEvent.diagramImporting, started);
        if (started.cancel) {
            return { status: 'Cancelled', diagnostics: [], diagramModified: false };
        }
        try {
            this.commit(plan);
        } catch (error) {
            collector.add('CommitFailed', {});
            this.diagram.triggerEvent(DiagramEvent.diagramImporting, { status: 'failed', format: 'Bpmn' } as IImportingEventArgs);
            return { status: 'Failed', diagnostics: collector.toList(), diagramModified: true };
        }
        this.diagram.triggerEvent(DiagramEvent.diagramImporting, { status: 'completed', format: 'Bpmn' } as IImportingEventArgs);
        return { status: computeBpmnStatus(collector), diagnostics: collector.toList(), diagramModified: false };
    }

    /**
     * Replaces the diagram content with the plan (design 6.1). The application's defaults, layout, data source, snapping and
     * line routing are suspended for the duration (design 6.2) and never reassigned.
     *
     * @param {BpmnPlan} plan - The plan.
     * @returns {void}
     */
    private commit(plan: BpmnPlan): void {
        const diagram: Diagram = this.diagram;
        const previousInfo: Object = diagram.addInfo;
        diagram.isBpmnImportCommit = true;
        try {
            diagram.clear();
            diagram.clearSelection();
            diagram.addElements(plan.swimlanes as NodeModel[]);
            diagram.addElements(plan.nodes as NodeModel[]);
            // Sub-process children inside a swimlane: attached to their (already created) sub-process, parents first.
            // addProcess links only a node that already exists, so each child is added first and then attached.
            plan.contained.forEach((link: { parentId: string; model: Object }) => {
                diagram.add(link.model as NodeModel);
                diagram.addProcess(link.model as NodeModel, link.parentId);
            });
            diagram.addElements(plan.connectors as ConnectorModel[]);
            diagram.addInfo = Object.assign({}, previousInfo, { bpmn: plan.info });
            try {
                // What EJ2 drew for each element is recorded, so an untouched element exports with the box of its document.
                new BpmnExport(diagram).recordDrawnGeometry();
            } catch (error) {
                // Without the record the export writes the boxes EJ2 drew, which is still a valid document.
            }
            diagram.clearHistory();
            diagram.markAsCleanForImport();
        } finally {
            diagram.isBpmnImportCommit = false;
        }
    }

    /**
     * Returns the module name.
     *
     * @private
     * @returns {string} The module identifier.
     */
    protected getModuleName(): string {
        return 'ImportAndExportBPMN';
    }

    /**
     * Releases the references held by the module.
     *
     * @private
     * @returns {void}
     */
    public destroy(): void {
        this.diagram = undefined;
    }
}
