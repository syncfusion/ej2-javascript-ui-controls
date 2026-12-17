import { L10n } from '@syncfusion/ej2-base';
import { OptionsEditor } from './options-editor';

/**
 * Specifies a single question (row) of a matrix.
 *
 * @private
 */
export interface MatrixRow {
    /** The unique key of the row. The answer map is keyed by this name. */
    name: string;
    /** The display label of the row. */
    label: string;
    /** The answer applied to this row on first render. */
    defaultValue?: string | string[];
}

/**
 * Options for the `MatrixRowsEditor`.
 *
 * @private
 */
export interface MatrixRowsEditorOptions {
    host: HTMLElement;
    rows: MatrixRow[];
    l10n: L10n;
    onChange: (rows: MatrixRow[]) => void;
}

/**
 * The property-panel editor for the matrix rows.
 *
 * It reuses the existing `OptionsEditor` — the rows are edited as a list of
 * labels, and the label list is mapped back onto the row objects. A row keeps
 * its name and default value when its label is edited.
 *
 * @private
 */
export class MatrixRowsEditor {
    private host: HTMLElement;
    private rows: MatrixRow[];
    private l10n: L10n;
    private onChange: (rows: MatrixRow[]) => void;
    private optionsEditor: OptionsEditor;

    constructor(opts: MatrixRowsEditorOptions) {
        this.host = opts.host;
        this.rows = Array.isArray(opts.rows) ? opts.rows.slice() : [];
        this.l10n = opts.l10n;
        this.onChange = opts.onChange;
        this.optionsEditor = new OptionsEditor({
            host: this.host,
            l10n: this.l10n,
            options: this.rows.map((row: MatrixRow) => row.label),
            type: 'matrixRows',
            onChange: (labels: string[]) => { this.handleLabels(labels); }
        });
    }

    /**
     * Maps the edited labels back onto the matrix rows and notifies the host.
     *
     * @param {string[]} labels - The edited row labels.
     * @returns {void}
     */
    private handleLabels(labels: string[]): void {
        const next: MatrixRow[] = [];
        const labelsToUse: string[] = Array.isArray(labels) ? labels : [];
        for (let i: number = 0; i < labelsToUse.length; i++) {
            const existing: MatrixRow | undefined = this.rows[i as number];
            const label: string = labelsToUse[i as number];
            if (existing) {
                next.push({
                    name: existing.name,
                    label: label,
                    ...(existing.defaultValue !== undefined ? { defaultValue: existing.defaultValue } : {})
                });
            } else {
                next.push({
                    name: this.slugify(label, i),
                    label: label
                });
            }
        }
        this.rows = next;
        this.onChange(this.rows);
    }

    /**
     * Builds a unique row key from a label.
     *
     * @param {string} label - The row label.
     * @param {number} index - The row index, used to keep the key unique.
     * @returns {string} The generated row key.
     */
    private slugify(label: string, index: number): string {
        const base: string = (label || '').toString().trim().toLowerCase()
            .replace(/[^a-z0-9]+/g, '_')
            .replace(/^_+|_+$/g, '');
        return base || `row_${index + 1}`;
    }

    /**
     * Renders the editor.
     *
     * @returns {void}
     */
    public render(): void {
        this.optionsEditor.render();
    }

    /**
     * Destroys the editor.
     *
     * @returns {void}
     */
    public destroy(): void {
        this.optionsEditor.destroy();
    }
}
