/**
 * Compatibility-mode state owned by the settings feature but kept outside `WordDocument`:
 * the `settings.maintainCompatibilityMode` flag and the effective output mode of the save in progress.
 * Settings serialization and picture serialization read the same save-scoped mode, whatever the part order.
 */
const maintainFlags: WeakMap<object, boolean> = new WeakMap<object, boolean>();

interface SaveScope {
    readonly mode: string | undefined;
    readonly cleanup: () => void;
}
const saveScopes: WeakMap<object, SaveScope> = new WeakMap<object, SaveScope>();

/**
 * Whether the document keeps its source compatibility mode on save. Defaults to `false`.
 *
 * @param {object} document - The document.
 * @returns {boolean} The flag.
 * @private
 */
export function getMaintainCompatibilityMode(document: object): boolean {
    return maintainFlags.get(document) === true;
}

/**
 * Sets whether the document keeps its source compatibility mode on save.
 *
 * @param {object} document - The document.
 * @param {boolean} value - The flag.
 * @returns {void} Nothing is returned.
 * @private
 */
export function setMaintainCompatibilityMode(document: object, value: boolean): void {
    maintainFlags.set(document, value === true);
}

/**
 * Opens the save scope: `mode` is the effective output mode (`undefined` when the source mode is preserved as it is).
 *
 * @param {object} document - The document.
 * @param {string | undefined} mode - The effective output mode.
 * @param {Function} cleanup - Releases save-only state held elsewhere; run by {@link endSaveCompatibility}.
 * @returns {void} Nothing is returned.
 * @private
 */
export function beginSaveCompatibility(document: object, mode: string | undefined, cleanup: () => void): void {
    endSaveCompatibility(document);
    saveScopes.set(document, { mode: mode, cleanup: cleanup });
}

/**
 * The effective output mode of the save in progress, or `undefined` outside a save.
 *
 * @param {object} document - The document.
 * @returns {string | undefined} The mode.
 * @private
 */
export function saveCompatibilityMode(document: object): string | undefined {
    const scope: SaveScope | undefined = saveScopes.get(document);
    return scope === undefined ? undefined : scope.mode;
}

/**
 * Closes the save scope and releases save-only state. Safe to call when no scope is open (also after a failed save).
 *
 * @param {object} document - The document.
 * @returns {void} Nothing is returned.
 * @private
 */
export function endSaveCompatibility(document: object): void {
    const scope: SaveScope | undefined = saveScopes.get(document);
    if (scope !== undefined) {
        saveScopes.delete(document);
        scope.cleanup();
    }
}
