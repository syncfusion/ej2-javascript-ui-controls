/**
 * table-attribute-validation.ts — Shared attribute-spec lookup and value
 * validation for the table and cell property helpers.
 *
 * Both the table-level and the cell-level property helpers validate their
 * patches against the declared schema attributes in exactly the same way, so
 * the lookup and the validation live here once and are consumed by both.
 *
 * The declared attributes come from the `AttributeDefinition` contract
 * (`name`, `type`, `default` and the optional `values` of an enum). The
 * ProseMirror node specification keeps that metadata on the raw spec, so the
 * validator can reject an unregistered attribute name and check the value
 * against the declared type without hardcoding an attribute allowlist.
 *
 * Validating an attribute against its declared type says nothing about
 * whether the attribute may be written by a given command: `colspan` is a
 * perfectly well-typed number, and writing it through a styling command
 * still breaks the table grid. The command therefore passes the attribute
 * names it refuses to write, and the validator rejects them.
 *
 * Sealed inside src/pm/. Nothing outside src/pm/ may import from this file.
 */
import { PMSchema, PMNodeType } from '../../../pm/pm-guard';

/**
 * The cell attributes that describe the table's GRID rather than the cell's
 * appearance.
 *
 * `colspan` and `rowspan` change how many grid columns / rows a cell spans,
 * and `colwidth` holds one pixel width per spanned column. Writing them
 * through an attribute command desynchronises the row widths: a cell that
 * claims to span three columns in a two-column table makes the rows add up to
 * different totals, and prosemirror-tables' grid map — which merge, split and
 * insert all rely on — no longer matches the document.
 *
 * These attributes therefore belong to the structural commands (merge, split,
 * insert and delete row / column), which maintain the grid as a whole. An
 * attribute command only styles the cells that are already there.
 * @hidden
 */
export const STRUCTURAL_CELL_ATTRIBUTES: readonly string[] = ['colspan', 'rowspan', 'colwidth'];

/**
 * One element of an attribute patch.
 * @hidden
 */
export interface AttributeChange {
    readonly name: string;
    readonly value: unknown;
}

/**
 * The metadata the validator needs from a declared attribute.
 * @hidden
 */
interface DeclaredAttribute {
    /** Declared value type — `string`, `number`, `boolean`, `enum` or `number[]`. */
    readonly type?: string;
    /** The allowed values of an enum attribute. */
    readonly values?: readonly string[];
}

/**
 * Look up a declared attribute of a node type.
 *
 * @param {PMSchema} schema The editor schema.
 * @param {string} nodeTypeName Name of the node type in the schema (for example `tableCell`).
 * @param {string} name Attribute name.
 * @returns {DeclaredAttribute | null} The declared attribute, or null when it is not declared.
 * @hidden
 */
export function getDeclaredAttribute(
    schema: PMSchema,
    nodeTypeName: string,
    name: string
): DeclaredAttribute | null {
    // `nodeTypeName` is a literal supplied by the caller inside src/pm/, not
    // user input, so the lookup cannot be used for object injection.
    // eslint-disable-next-line security/detect-object-injection
    const nodeType: PMNodeType | undefined = schema.nodes[nodeTypeName];
    if (!nodeType) { return null; }
    const attrs: Record<string, DeclaredAttribute> | undefined =
        (nodeType.spec as { attrs?: Record<string, DeclaredAttribute> }).attrs;
    if (!attrs) { return null; }
    // `name` comes from the caller's patch; the lookup table is the schema's
    // own attribute registry. Object-injection risk is bounded by the schema.
    // eslint-disable-next-line security/detect-object-injection
    return attrs[name] || null;
}

/**
 * Normalise an attribute value.
 *
 * An exact empty string is treated as a clearing value, exactly like `null`:
 * the attribute is removed from the node instead of being stored as `''`.
 * Only the exact empty string is converted — a whitespace-only string, `0`
 * and `false` keep their own meaning.
 *
 * @param {unknown} value The value supplied by the caller.
 * @returns {unknown} The value to validate and store.
 * @hidden
 */
export function normalizeAttributeValue(value: unknown): unknown {
    return value === '' ? null : value;
}

/**
 * Validate one attribute value against the declared attribute.
 *
 * A `null` or `undefined` value always clears the attribute and is therefore
 * always acceptable. An exact empty string is normalised to `null` first, so
 * it clears the attribute as well.
 *
 * @param {DeclaredAttribute | null} declared The declared attribute, or null when it is not declared.
 * @param {string} name Attribute name, used in the error message.
 * @param {unknown} value Proposed value.
 * @returns {string | null} Error message, or null when acceptable.
 * @hidden
 */
export function validateValue(declared: DeclaredAttribute | null, name: string, value: unknown): string | null {
    const normalized: unknown = normalizeAttributeValue(value);
    if (normalized === null || normalized === undefined) { return null; }

    if (!declared) {
        // The attribute is not declared on the node type — reject it instead
        // of silently storing a value that the schema does not know.
        return `Attribute "${name}" is not declared on this node type.`;
    }

    const attrType: string | undefined = declared.type;
    if (attrType === 'number') {
        if (typeof normalized !== 'number' || !Number.isFinite(normalized)) {
            return `Expected finite number, got ${JSON.stringify(normalized)}.`;
        }
        return null;
    }
    if (attrType === 'string') {
        if (typeof normalized !== 'string') {
            return `Expected string, got ${typeof normalized}.`;
        }
        return null;
    }
    if (attrType === 'boolean') {
        if (typeof normalized !== 'boolean') {
            return `Expected boolean, got ${typeof normalized}.`;
        }
        return null;
    }
    if (attrType === 'enum') {
        const allowed: readonly string[] | undefined = declared.values;
        if (allowed && allowed.indexOf(String(normalized)) === -1) {
            return `Value ${JSON.stringify(normalized)} not in [${allowed.join(', ')}].`;
        }
        return null;
    }
    if (attrType === 'number[]') {
        if (!Array.isArray(normalized)) {
            return `Expected an array of numbers, got ${typeof normalized}.`;
        }
        for (let i: number = 0; i < normalized.length; i++) {
            // The index is the loop counter of this array, so the access
            // cannot be used for object injection.
            // eslint-disable-next-line security/detect-object-injection
            const item: unknown = normalized[i];
            if (typeof item !== 'number' || !Number.isFinite(item)) {
                return 'Expected an array of finite numbers.';
            }
        }
        return null;
    }
    // An attribute whose declared type the validator does not know imposes no
    // constraint, so the value is accepted.
    return null;
}

/**
 * Validate a patch of attribute changes against one or more node types.
 *
 * Every change is validated against the declared attributes of the given node
 * type before anything is written, so a rejected value never reaches the
 * transaction and a batch is never applied partially. The patch is validated
 * once, before it is applied, so a multi-cell update does not repeat the
 * same work for every cell.
 *
 * When several node types are given, a change is accepted when at least one
 * of them declares the attribute with a compatible value — this is what lets
 * a cell update target `tableCell` and `tableHeader` alike, each validated
 * against the definition that actually applies to it.
 *
 * @param {PMSchema} schema The editor schema.
 * @param {string} nodeTypeNames Name, or names, of the node type(s) the attributes belong to.
 * @param {ReadonlyArray<AttributeChange>} patch The attribute changes.
 * @param {string} commandName Command name used in the error messages.
 * @param {string[]} [blockedAttributes] Attribute names the command refuses to write.
 * @returns {void}
 * @hidden
 */
export function validatePatch(
    schema: PMSchema,
    nodeTypeNames: string | readonly string[],
    patch: ReadonlyArray<AttributeChange>,
    commandName: string,
    blockedAttributes?: readonly string[]
): void {
    const error: string | null = collectPatchError(schema, nodeTypeNames, patch, commandName, blockedAttributes);
    if (error !== null) {
        throw new Error(error);
    }
}

/**
 * Validate a patch and report the first problem instead of throwing.
 *
 * This is the shared implementation behind {@link validatePatch} (which
 * throws) and the commands' `canExecute` guards (which must not throw, so
 * that `editor.can()` answers "no" rather than propagating an exception).
 * Keeping one implementation guarantees that `canExecute` and `execute` can
 * never disagree about whether a payload is acceptable.
 *
 * @param {PMSchema} schema The editor schema.
 * @param {string} nodeTypeNames Name, or names, of the node type(s) the attributes belong to.
 * @param {ReadonlyArray<AttributeChange>} patch The attribute changes.
 * @param {string} commandName Command name used in the error message.
 * @param {string[]} [blockedAttributes] Attribute names the command refuses to write.
 * @returns {string | null} The error message, or `null` when the patch is acceptable.
 * @hidden
 */
export function collectPatchError(
    schema: PMSchema,
    nodeTypeNames: string | readonly string[],
    patch: ReadonlyArray<AttributeChange>,
    commandName: string,
    blockedAttributes?: readonly string[]
): string | null {
    const typeNames: readonly string[] = typeof nodeTypeNames === 'string'
        ? [nodeTypeNames]
        : nodeTypeNames;
    for (let i: number = 0; i < patch.length; i++) {
        // The index is this loop's counter, so the access cannot be used for
        // object injection.
        // eslint-disable-next-line security/detect-object-injection
        const change: AttributeChange = patch[i];
        if (!change || typeof change.name !== 'string' || change.name === '') {
            return `${commandName}: every change must have a non-empty \`name\`.`;
        }
        // `change.name` is validated to be a non-empty string just above; the
        // lookup happens in the schema's own attribute registry.
        const name: string = change.name;
        if (blockedAttributes && blockedAttributes.indexOf(name) !== -1) {
            return `${commandName}: "${name}" describes the table grid and cannot be set with this command. `
                + 'Use the merge, split, insert or delete row / column commands to change the table structure.';
        }
        let error: string | null = null;
        for (let t: number = 0; t < typeNames.length; t++) {
            // eslint-disable-next-line security/detect-object-injection
            const declared: DeclaredAttribute | null = getDeclaredAttribute(schema, typeNames[t], name);
            const typeError: string | null = validateValue(declared, change.name, change.value);
            if (typeError === null) {
                // At least one of the target node types accepts the value.
                error = null;
                break;
            }
            if (error === null) {
                error = typeError;
            }
        }
        if (error !== null) {
            return `${commandName}: invalid value for "${change.name}" — ${error}`;
        }
    }
    return null;
}

/**
 * Merge a validated patch into an attribute bag.
 *
 * Unspecified attributes are preserved. Each value is normalised first, so an
 * exact empty string is stored as `null` — the attribute is cleared rather
 * than being written as an empty string.
 *
 * @param {Record<string, unknown>} currentAttrs The attribute bag to start from.
 * @param {ReadonlyArray<AttributeChange>} patch The validated attribute changes.
 * @returns {Record<string, unknown>} The merged attribute bag.
 * @hidden
 */
export function mergePatchedAttrs(
    currentAttrs: Record<string, unknown>,
    patch: ReadonlyArray<AttributeChange>
): Record<string, unknown> {
    const patched: Record<string, unknown> = { ...currentAttrs };
    for (let i: number = 0; i < patch.length; i++) {
        // The index is this loop's counter, so the access cannot be used for
        // object injection.
        // eslint-disable-next-line security/detect-object-injection
        const change: AttributeChange = patch[i];
        const name: string = change.name;
        // `name` was validated to be a non-empty string before the patch was
        // applied.
        // eslint-disable-next-line security/detect-object-injection
        patched[name] = normalizeAttributeValue(change.value);
    }
    return patched;
}
