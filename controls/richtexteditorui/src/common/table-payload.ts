/**
 * Adapter type bridging the UI component layer and the headless
 * `insertTable` command.
 *
 * Mirrors `InsertTablePayload` from `@syncfusion/ej2-headless-editor` and is
 * declared locally so component code does not depend on a headless internal
 * path that is not re-exported from the package's public barrel. Keep these
 * fields in sync with the headless type whenever it changes.
 */
export interface InsertTablePayload {
    rows: number;
    columns: number;
    withHeaderRow?: boolean;
}

/**
 * Payload of the `setTableProperties` command.
 *
 * `attributes` is the map handed to the headless `setTableAttributes` command.
 * `paddingSteps` lists the cell paddings the cells currently carry. The headless
 * command keeps a cell's own padding when it differs from the table padding, so
 * each value is stepped through first to make the final `cellPadding` reach every cell.
 *
 * @hidden
 */
export interface TablePropertiesPayload {
    attributes: { [key: string]: string | null };
    paddingSteps?: string[];
}
