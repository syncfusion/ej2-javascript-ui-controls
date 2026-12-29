/**
 * Per-instance extension storage.
 *
 * Storage is created once for every extension and shared by
 * `editor.storage[name]` and that extension's `this.storage`. A missing
 * `addStorage` becomes an empty object. Storage is not part of the
 * document and is discarded when the editor is destroyed.
 *
 * @module extensions/extension-storage
 */

import type { ExtensionConfig, ExtensionScope, FlattenedExtension } from './types';

/**
 * Readonly map of extension name to that extension's mutable storage object.
 *
 * The map itself cannot gain, lose, or replace keys. Each value remains the
 * object the extension owns.
 */
export type EditorStorage = Readonly<Record<string, object>>;

/**
 * Builds the editor storage record and installs each value on its scope.
 *
 * Every extension receives a storage object. A factory that throws fails
 * editor creation and names the extension.
 *
 * @param {FlattenedExtension[]} extensions - Registered extensions.
 * @param {Function} resolveScope - Shared scope lookup.
 * @returns {EditorStorage} Frozen storage keyed by extension name.
 * @hidden
 */
export function createExtensionStorage(
    extensions: readonly FlattenedExtension[],
    resolveScope: (name: string) => ExtensionScope
): EditorStorage {
    const storage: Record<string, object> = {};
    for (const extension of extensions) {
        const config: ExtensionConfig<object, object> = extension.definition.config;
        const scope: ExtensionScope<object, object> = resolveScope(config.name);
        const factory: (this: ExtensionScope<object, object>) => object =
            config.addStorage || ((): object => ({}));
        let value: object;
        try {
            value = factory.call(scope);
        } catch (error: unknown) {
            const message: string = error instanceof Error ? error.message : String(error);
            throw new Error(`Extension "${config.name}" failed to create storage: ${message}`);
        }
        if (value === null || typeof value !== 'object') {
            throw new Error(`Extension "${config.name}" failed to create storage: addStorage must return an object.`);
        }
        scope.storage = value;
        storage[config.name] = value;
    }
    return Object.freeze(storage);
}
