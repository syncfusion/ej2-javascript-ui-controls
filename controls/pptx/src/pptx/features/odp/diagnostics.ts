/**
 * Conversion diagnostics collector.
 *
 * @remarks
 * Requirement 045: every construct that is dropped or approximated while converting is
 * reported, never lost silently. The list is exposed as `Presentation.conversionDiagnostics`.
 *
 * @packageDocumentation
 */
import { ConversionDiagnostic, ConversionSeverity } from '../../core/package/odp-bridge';

export { ConversionDiagnostic, ConversionSeverity };

/** Collects diagnostics and removes exact repeats. */
export class DiagnosticsCollector {
    private readonly items: ConversionDiagnostic[] = [];
    private readonly seen: { [key: string]: boolean } = {};

    /**
     * Records a diagnostic once.
     *
     * @param {ConversionDiagnostic} diagnostic - The entry to record.
     * @returns {void}
     */
    add(diagnostic: ConversionDiagnostic): void {
        const k: string = [diagnostic.code, diagnostic.element, diagnostic.location, diagnostic.severity].join('\u0000');
        if (!this.seen[k]) {
            this.seen[k] = true;
            this.items.push(diagnostic);
        }
    }

    /**
     * Returns a copy of the recorded entries in the order they were added.
     *
     * @returns {ConversionDiagnostic[]} The entries.
     */
    toArray(): ConversionDiagnostic[] {
        return this.items.slice();
    }
}
