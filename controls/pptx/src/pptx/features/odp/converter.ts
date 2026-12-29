import { OdpConversionResult, OdpConverter } from '../../core/package/odp-bridge';
import { readZipEntries } from '../../core/package/zip-reader';
import { SecurityLimits } from '../../core/security/limits';
import { DiagnosticsCollector } from './diagnostics';
import { IrParagraph, IrPresentation, IrRun, IrShape } from './ir';
import { readOdfPackage } from './odf-package';
import { readOdp } from './read-odp';
import { readPptx } from './read-pptx';
import { writeOdp } from './write-odp';
import { writePptx } from './write-pptx';

export const odpConverter: OdpConverter = {
    async odpToPptx(odp: Uint8Array, template: Uint8Array, limits: SecurityLimits): Promise<OdpConversionResult> {
        const diagnostics: DiagnosticsCollector = new DiagnosticsCollector();
        const entries: Map<string, Uint8Array> = await readOdfPackage(odp, limits);
        const ir: IrPresentation = readOdp(entries, diagnostics);
        const templateEntries: Map<string, Uint8Array> = await readZipEntries(template, limits);
        const bytes: Uint8Array = writePptx(ir, templateEntries, diagnostics);
        const notes: Array<{ slide: number; text: string }> = [];
        for (let i: number = 0; i < ir.slides.length; i++) {
            const shapes: IrShape[] = ir.slides[i].notes || [];
            const lines: string[] = [];
            for (let s: number = 0; s < shapes.length; s++) {
                const shape: IrShape = shapes[s];
                if (shape.kind === 'text') {
                    shape.text.paragraphs.forEach((p: IrParagraph): void => {
                        lines.push(p.runs.map((r: IrRun): string => (r.kind === 'lineBreak' ? '\n' : r.text)).join(''));
                    });
                }
            }
            if (lines.join('').length > 0) {
                notes.push({ slide: i, text: lines.join('\n') });
            }
        }
        return { bytes, diagnostics: diagnostics.toArray(), notes };
    },
    async pptxToOdp(pptx: Uint8Array, limits: SecurityLimits): Promise<OdpConversionResult> {
        const diagnostics: DiagnosticsCollector = new DiagnosticsCollector();
        const entries: Map<string, Uint8Array> = await readZipEntries(pptx, limits);
        const ir: IrPresentation = readPptx(entries, diagnostics);
        return { bytes: writeOdp(ir, diagnostics), diagnostics: diagnostics.toArray() };
    }
};
