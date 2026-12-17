/**
 * Creates immutable extension definitions.
 *
 */

import type { ExtensionConfig, ExtensionDefinition } from './types';

/**
 * Combines extension options, keeping nested option objects intact.
 *
 * A nested override replaces only the fields it sets. An array replaces the
 * whole array. This lets `configure({ characters: { limit: 5 } })` keep the
 * other fields of the default `characters` object.
 *
 * @param {Object} base - Options already defined.
 * @param {Object} override - Options supplied to `configure`.
 * @returns {Object} Combined options.
 */
function mergeOptions(
    base: Record<string, unknown>,
    override: Record<string, unknown>
): Record<string, unknown> {
    const merged: Record<string, unknown> = { ...base };
    for (const key of Object.keys(override)) {
        const next: unknown = override[key as string];
        const current: unknown = merged[key as string];
        if (isPlainObject(current) && isPlainObject(next)) {
            merged[key as string] = mergeOptions(current, next);
        } else {
            merged[key as string] = next;
        }
    }
    return merged;
}

/**
 * @param {*} value - Value to test.
 * @returns {boolean} True for a plain object, not an array or class instance.
 */
function isPlainObject(value: unknown): value is Record<string, unknown> {
    if (value === null || typeof value !== 'object' || Array.isArray(value)) {
        return false;
    }
    const prototype: object | null = Object.getPrototypeOf(value);
    return prototype === Object.prototype || prototype === null;
}

/**
 * Builds one storage factory that always returns an object.
 *
 * When both the parent and the child declare storage, the child object is
 * spread over the parent object. The child wins on matching keys. A child
 * that does not declare storage keeps the parent factory. An extension with
 * neither gets an empty object.
 *
 * @param {Function} [parent] - Parent storage factory, if any.
 * @param {Function} [child] - Child storage factory, if any.
 * @returns {Function} Combined storage factory.
 */
function mergeStorageFactories(
    parent?: (this: unknown) => object,
    child?: (this: unknown) => object
): (this: unknown) => object {
    if (!child) {
        return parent || function (this: unknown): object {
            return {};
        };
    }
    if (!parent) {
        return child;
    }
    return function (this: unknown): object {
        const parentStorage: object = parent.call(this);
        const childStorage: object = child.call(this);
        if (!isPlainObject(parentStorage) || !isPlainObject(childStorage)) {
            return childStorage;
        }
        return { ...parentStorage, ...childStorage };
    };
}

/**
 * Creates an immutable extension definition from the given configuration.
 *
 * @param {ExtensionConfig} config - Extension configuration.
 * @returns {ExtensionDefinition} Immutable extension definition.
 */
export function defineExtension<TOptions extends object = object, TStorage extends object = object>
(config: ExtensionConfig<TOptions, TStorage>): ExtensionDefinition<TOptions, TStorage> {
    // Validate the extension name.
    if (!config.name.trim()) {
        throw new Error('Extension name cannot be empty.');
    }

    // Create the immutable extension definition.
    const definition: ExtensionDefinition<TOptions, TStorage> = {
        // Unique extension name.
        name: config.name,
        // Store the original configuration.
        config: config,
        /**
         * Creates a new extension with updated options.
         *
         * Existing options are preserved and the supplied options override them.
         *
         * @param {Partial<TOptions>} options - Option overrides.
         * @returns {ExtensionDefinition} New configured extension.
         */
        configure(options: Partial<TOptions>): ExtensionDefinition<TOptions> {
            // Merge the option values with the supplied options.
            const updatedConfig: ExtensionConfig<TOptions> = {
                ...config,
                defineOptions: (): TOptions => mergeOptions(
                    (config.defineOptions?.() ?? {}) as Record<string, unknown>,
                    options as Record<string, unknown>
                ) as TOptions
            };
            // Return a new immutable extension.
            return defineExtension(updatedConfig);
        },
        /**
         * Creates a new extension by overriding its configuration.
         *
         * @param {Partial<ExtensionConfig<TOptions>>} overrides - Configuration overrides.
         * @returns {ExtensionDefinition} New extension definition.
         */
        extend(overrides: Partial<ExtensionConfig<TOptions, TStorage>>): ExtensionDefinition<TOptions, TStorage> {
            // Merge the current configuration with the overrides.
            const updatedConfig: ExtensionConfig<TOptions, TStorage> = {
                ...config,
                ...overrides
            };
            if (Object.prototype.hasOwnProperty.call(overrides, 'addStorage')) {
                updatedConfig.addStorage = mergeStorageFactories(
                    config.addStorage as ((this: unknown) => object) | undefined,
                    overrides.addStorage as ((this: unknown) => object) | undefined
                ) as ExtensionConfig<TOptions, TStorage>['addStorage'];
            }
            if (config.keyboardShortcuts && overrides.keyboardShortcuts) {
                const parentShortcuts: ExtensionConfig<TOptions, TStorage>['keyboardShortcuts'] = config.keyboardShortcuts;
                const overrideShortcuts: ExtensionConfig<TOptions, TStorage>['keyboardShortcuts'] = overrides.keyboardShortcuts;
                updatedConfig.keyboardShortcuts = function (this: unknown, ...args: unknown[]): Record<string, () => boolean> {
                    const ctx: unknown = args[0];
                    type ShortcutMapFn = (...a: unknown[]) => Record<string, () => boolean>;
                    const parentMap: Record<string, () => boolean> =
                        (parentShortcuts as ShortcutMapFn).call(this, ctx) ?? {};
                    const overrideMap: Record<string, () => boolean> =
                        (overrideShortcuts as ShortcutMapFn).call(this, ctx) ?? {};
                    return { ...parentMap, ...overrideMap };
                } as ExtensionConfig<TOptions, TStorage>['keyboardShortcuts'];
            }
            // Return a new immutable extension.
            return defineExtension(updatedConfig);
        }
    };
    // Prevent runtime modification of the definition.
    return Object.freeze(definition);
}
