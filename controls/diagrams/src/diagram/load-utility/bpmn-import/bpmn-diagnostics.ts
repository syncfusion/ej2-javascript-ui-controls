import { BpmnImportDiagnosticCode, BpmnDiagnosticSeverity, BpmnImportDiagnostic, BpmnImportStatus } from './bpmn-import-types';

/**
 * One row of the diagnostic table of design 5.11.
 *
 * @private
 */
export interface BpmnDiagnosticRule {
    /** The diagnostic code. */
    code: BpmnImportDiagnosticCode;
    /** The severity of every diagnostic with this code. */
    severity: BpmnDiagnosticSeverity;
    /** True when the diagnostic makes the import fail. */
    fatal: boolean;
    /** True when the diagnostic makes the import partial. */
    partial: boolean;
}

/**
 * The diagnostic table of design 5.11. The row order is the `ruleOrder` used to sort diagnostics at one position.
 * `UnsupportedElement` sets partial only when its manifest row is in scope, so it is decided per diagnostic.
 *
 * @private
 */
export const BPMN_DIAGNOSTIC_RULES: BpmnDiagnosticRule[] = [
    { code: 'InvalidXml', severity: 'Error', fatal: true, partial: false },
    { code: 'DoctypeNotAllowed', severity: 'Error', fatal: true, partial: false },
    { code: 'UnsupportedEncoding', severity: 'Error', fatal: true, partial: false },
    { code: 'EncodingConflict', severity: 'Error', fatal: true, partial: false },
    { code: 'NotBpmnDefinitions', severity: 'Error', fatal: true, partial: false },
    { code: 'MissingDiagramInterchange', severity: 'Error', fatal: true, partial: false },
    { code: 'InvalidDiagramIndex', severity: 'Error', fatal: true, partial: false },
    { code: 'CommitFailed', severity: 'Error', fatal: true, partial: false },
    { code: 'UnsupportedElement', severity: 'Warning', fatal: false, partial: false },
    { code: 'UnsupportedAttribute', severity: 'Warning', fatal: false, partial: false },
    { code: 'UnsupportedExtension', severity: 'Warning', fatal: false, partial: false },
    { code: 'MissingDiagramInfo', severity: 'Warning', fatal: false, partial: false },
    { code: 'InvalidColor', severity: 'Warning', fatal: false, partial: false },
    { code: 'DanglingReference', severity: 'Warning', fatal: false, partial: true },
    { code: 'DuplicateId', severity: 'Warning', fatal: false, partial: true },
    { code: 'DuplicateDiRecord', severity: 'Warning', fatal: false, partial: false },
    { code: 'FlattenedLane', severity: 'Warning', fatal: false, partial: false },
    { code: 'MissingId', severity: 'Warning', fatal: false, partial: false },
    { code: 'DerivedSubProcessShell', severity: 'Warning', fatal: false, partial: false },
    { code: 'ApproximatedLabelPosition', severity: 'Warning', fatal: false, partial: false },
    { code: 'ApproximatedBoundaryPosition', severity: 'Warning', fatal: false, partial: false },
    { code: 'BoundaryEventNotAttached', severity: 'Warning', fatal: false, partial: false },
    { code: 'MessageFlowNotConnected', severity: 'Warning', fatal: false, partial: true },
    { code: 'NodeRepositioned', severity: 'Warning', fatal: false, partial: false },
    { code: 'LaneMembershipConflict', severity: 'Warning', fatal: false, partial: false },
    { code: 'NotRendered', severity: 'Error', fatal: false, partial: false },
    { code: 'ImportInProgress', severity: 'Error', fatal: false, partial: false },
    { code: 'InvalidInput', severity: 'Error', fatal: false, partial: false },
    { code: 'ModuleNotInjected', severity: 'Error', fatal: false, partial: false },
    { code: 'EncodingRepaired', severity: 'Warning', fatal: false, partial: false }
];

/**
 * What a caller knows about a diagnostic. The severity is never given by the caller.
 *
 * @private
 */
export interface BpmnDiagnosticInfo {
    /** Source semantic id, as written. */
    elementId?: string;
    /** BPMN local name. */
    elementType?: string;
    /** The reference that could not be resolved. */
    unresolvedReference?: string;
    /** Text for the `{2}` placeholder when the code has no unresolved reference, for example the attribute of an `InvalidColor`. Not public. */
    detail?: string;
    /** The document position of the element. A diagnostic without an element has position -1. */
    position?: number;
    /** `UnsupportedElement` only: whether its manifest row is in scope. Internal; false until the mapping manifest supplies it. */
    inScope?: boolean;
}

/**
 * Looks up the message template of a code, with the placeholders {0}, {1} and {2}.
 *
 * @private
 */
export type BpmnMessageLookup = (code: BpmnImportDiagnosticCode) => string;

interface StoredDiagnostic {
    diagnostic: BpmnImportDiagnostic;
    position: number;
    ruleOrder: number;
    sequence: number;
    fatal: boolean;
    partial: boolean;
}

/**
 * Replaces {0}, {1} and {2} in a message template. Values are inserted as they are and never expanded again.
 *
 * @private
 * @param {string} template - The message template.
 * @param {string} first - Replaces {0}: the element type or the namespace.
 * @param {string} second - Replaces {1}: the element id.
 * @param {string} third - Replaces {2}: the unresolved reference or the count.
 * @returns {string} The message.
 */
export function formatBpmnMessage(template: string, first?: string, second?: string, third?: string): string {
    const values: string[] = [first || '', second || '', third || ''];
    return template.replace(/\{([012])\}/g, (_match: string, index: string): string => values[parseInt(index, 10)]);
}

/**
 * Collects the diagnostics of one import and returns them in one deterministic order.
 *
 * @private
 */
export class BpmnDiagnosticCollector {
    private lookup: BpmnMessageLookup;
    private stored: StoredDiagnostic[] = [];
    private extensions: { [namespace: string]: StoredDiagnostic } = {};
    private counter: number = 0;

    constructor(lookup: BpmnMessageLookup) {
        this.lookup = lookup;
    }

    /**
     * Adds a diagnostic.
     *
     * @private
     * @param {BpmnImportDiagnosticCode} code - The diagnostic code.
     * @param {BpmnDiagnosticInfo} info - What is known about the diagnostic.
     * @returns {void}
     */
    public add(code: BpmnImportDiagnosticCode, info: BpmnDiagnosticInfo): void {
        const ruleOrder: number = ruleOrderOf(code);
        const rule: BpmnDiagnosticRule = BPMN_DIAGNOSTIC_RULES[ruleOrder as number];
        const placeholderThree: string = info.unresolvedReference !== undefined ? info.unresolvedReference : info.detail;
        const diagnostic: BpmnImportDiagnostic = {
            code: code,
            severity: rule.severity,
            message: formatBpmnMessage(this.lookup(code), info.elementType, info.elementId, placeholderThree)
        };
        if (info.elementId !== undefined) { diagnostic.elementId = info.elementId; }
        if (info.elementType !== undefined) { diagnostic.elementType = info.elementType; }
        if (info.unresolvedReference !== undefined) { diagnostic.unresolvedReference = info.unresolvedReference; }
        this.stored.push({
            diagnostic: diagnostic,
            position: info.position === undefined ? -1 : info.position,
            ruleOrder: ruleOrder,
            sequence: this.counter++,
            fatal: rule.fatal,
            partial: rule.partial || (code === 'UnsupportedElement' && info.inScope === true)
        });
    }

    /**
     * Counts one use of a foreign namespace. There is one `UnsupportedExtension` Warning per namespace, at the smallest position.
     *
     * @private
     * @param {string} namespace - The namespace URI.
     * @param {number} position - The document position of the element that uses it.
     * @returns {void}
     */
    public addExtension(namespace: string, position: number): void {
        const existing: StoredDiagnostic = Object.prototype.hasOwnProperty.call(this.extensions, namespace) ?
            this.extensions[namespace as string] : undefined;
        if (existing) {
            existing.diagnostic.count++;
            if (position < existing.position) { existing.position = position; }
        } else {
            const ruleOrder: number = ruleOrderOf('UnsupportedExtension');
            const created: StoredDiagnostic = {
                diagnostic: { code: 'UnsupportedExtension', severity: 'Warning', namespace: namespace, count: 1, message: '' },
                position: position, ruleOrder: ruleOrder, sequence: this.counter++, fatal: false, partial: false
            };
            this.extensions[namespace as string] = created;
            this.stored.push(created);
        }
    }

    /**
     * True when a fatal diagnostic was collected.
     *
     * @private
     * @returns {boolean} Whether the import failed.
     */
    public hasFatal(): boolean {
        return this.stored.some((s: StoredDiagnostic) => s.fatal);
    }

    /**
     * True when a diagnostic that makes the import partial was collected.
     *
     * @private
     * @returns {boolean} Whether the import is partial.
     */
    public hasPartial(): boolean {
        return this.stored.some((s: StoredDiagnostic) => s.partial);
    }

    /**
     * Returns the diagnostics sorted by document position, then rule table order, then insertion sequence.
     *
     * @private
     * @returns {BpmnImportDiagnostic[]} A new list.
     */
    public toList(): BpmnImportDiagnostic[] {
        return this.stored.slice().sort((a: StoredDiagnostic, b: StoredDiagnostic) =>
            (a.position - b.position) || (a.ruleOrder - b.ruleOrder) || (a.sequence - b.sequence)
        ).map((s: StoredDiagnostic) => {
            if (s.diagnostic.code === 'UnsupportedExtension') {
                s.diagnostic.message = formatBpmnMessage(this.lookup('UnsupportedExtension'), s.diagnostic.namespace, '', String(s.diagnostic.count));
            }
            return s.diagnostic;
        });
    }
}

/**
 * Returns the row of the rule table for a code.
 *
 * @param {BpmnImportDiagnosticCode} code - The diagnostic code.
 * @returns {number} The row index.
 */
function ruleOrderOf(code: BpmnImportDiagnosticCode): number {
    for (let i: number = 0; i < BPMN_DIAGNOSTIC_RULES.length; i++) {
        if (BPMN_DIAGNOSTIC_RULES[i as number].code === code) { return i; }
    }
    return -1;
}

/**
 * Computes the status of an import that was not cancelled (design 5.12).
 *
 * @private
 * @param {BpmnDiagnosticCollector} collector - The collected diagnostics.
 * @returns {BpmnImportStatus} 'Failed', 'Partial' or 'Success'.
 */
export function computeBpmnStatus(collector: BpmnDiagnosticCollector): BpmnImportStatus {
    if (collector.hasFatal()) { return 'Failed'; }
    return collector.hasPartial() ? 'Partial' : 'Success';
}
