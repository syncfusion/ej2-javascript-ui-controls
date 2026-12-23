/**
 * Output format dispatch for `Workbook.save(filePath)` and `Worksheet.save(filePath)`.
 *
 * The format comes from the file extension, case-insensitively. Adding a format
 * means adding one entry to {@link EXTENSION_FORMATS}.
 *
 * @private
 */

/** The formats a save can produce. */
export type SaveFormat = 'xlsx' | 'csv';

/** Extensions that select a format other than the default. */
const EXTENSION_FORMATS: Map<string, SaveFormat> = new Map<string, SaveFormat>([
    ['csv', 'csv'],
]);

/**
 * The extension of a path's last segment, lower-cased, without the dot.
 * Returns an empty string when there is none: no dot, a trailing dot, or a
 * hidden-file style name such as `.csv`.
 *
 * @param {string} filePath - The file path.
 * @returns {string} - The extension.
 * @private
 */
function fileExtension(filePath: string): string {
    const segment: string = filePath.substring(Math.max(filePath.lastIndexOf('/'), filePath.lastIndexOf('\\')) + 1);
    const dot: number = segment.lastIndexOf('.');
    if (dot <= 0 || dot === segment.length - 1) {
        return '';
    }
    return segment.substring(dot + 1).toLowerCase();
}

/**
 * Choose the save format for a path. `.csv` selects CSV; every other path,
 * including `.xlsx` and a path with no extension, selects XLSX (the behavior
 * `save(filePath)` always had).
 *
 * @param {string} filePath - The destination path.
 * @returns {SaveFormat} - The format to write.
 * @private
 */
export function resolveSaveFormat(filePath: string): SaveFormat {
    if (typeof filePath !== 'string') {
        return 'xlsx';
    }
    const format: SaveFormat | undefined = EXTENSION_FORMATS.get(fileExtension(filePath));
    return format === undefined ? 'xlsx' : format;
}
