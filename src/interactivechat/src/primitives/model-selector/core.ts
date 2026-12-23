/**
 * DOM-free core of the ModelSelector primitive: which models are visible, search matching, provider grouping, the
 * thinking-level choice and the text of an item's second line, meta, profile description and initial glyph.
 */

/**
 * How models with a `lockedReason` are shown.
 * ```props
 * Disable :- Locked models are shown dimmed, with their reason, and cannot be selected.
 * Hide :- Locked models are not shown.
 * ```
 */
export type RestrictedModelsMode = 'Disable' | 'Hide';

/**
 * A capability of a model: a name, or a name with its own icon class.
 */
export type ModelCapabilityLike = string | { name: string; iconCss?: string };

/**
 * The fields of a model option that the core reads.
 */
export interface ModelOptionLike {
    /** The model id. */
    id?: string;
    /** The display name. */
    name?: string;
    /** The provider id, or a provider display name when no providers are given. */
    provider?: string;
    /** The description. */
    description?: string;
    /** The second line used when there is no description. */
    info?: string;
    /** The context window, e.g. `1M`. */
    contextWindow?: string;
    /** The price, e.g. `$3 / $15`. */
    price?: string;
    /** Free meta text; wins over the context window and price. */
    meta?: string;
    /** The capabilities. */
    capabilities?: ModelCapabilityLike[];
    /** The supported thinking levels, lowest first. */
    thinkingLevels?: string[];
    /** The default thinking level. */
    defaultThinking?: string;
    /** The reason the model is locked; non-empty means locked. */
    lockedReason?: string;
    /** Whether the model is never shown. */
    hidden?: boolean;
    /** Extra search keywords. */
    keywords?: string[];
}

/**
 * The fields of a provider that the core reads.
 */
export interface ModelProviderLike {
    /** The provider id. */
    id?: string;
    /** The display name. */
    name?: string;
}

/**
 * The fields of a profile that the core reads.
 */
export interface ModelProfileLike {
    /** The profile description; empty means it is derived. */
    description?: string;
    /** The model id the profile selects. */
    model?: string;
    /** The thinking level the profile selects. */
    thinking?: string;
}

/**
 * A provider group of visible models.
 */
export interface ModelGroup {
    /** The provider id (the model's `provider` string). */
    id: string;
    /** The group label: the provider name from `providers`, otherwise the `provider` string. */
    name: string;
    /** The models of the group, in their original order. */
    models: ModelOptionLike[];
}

const COMBINING_MARKS: RegExp = /[̀-ͯ]/g;

/**
 * Lower-cases a text and removes its accents.
 *
 * @param {string} text - The text.
 * @returns {string} The folded text.
 */
function fold(text: string): string {
    let result: string = (text || '').toLowerCase();
    if (typeof result.normalize === 'function') {
        result = result.normalize('NFD').replace(COMBINING_MARKS, '');
    }
    return result;
}

/**
 * Returns the name of a capability.
 *
 * @param {ModelCapabilityLike} capability - The capability.
 * @returns {string} Its name, or an empty string.
 */
export function modelCapabilityName(capability: ModelCapabilityLike): string {
    if (!capability) {
        return '';
    }
    return typeof capability === 'string' ? capability : (capability.name || '');
}

/**
 * Returns the display name of a provider id.
 *
 * @param {string} provider - The provider id.
 * @param {ModelProviderLike[]} providers - The providers, or null.
 * @returns {string} The name from `providers`, otherwise the id itself.
 */
export function modelProviderName(provider: string, providers: ModelProviderLike[]): string {
    const list: ModelProviderLike[] = providers || [];
    for (let i: number = 0; i < list.length; i++) {
        if (list[i as number] && list[i as number].id === provider && list[i as number].name) {
            return list[i as number].name;
        }
    }
    return provider || '';
}

/**
 * Tells whether a model is locked.
 *
 * @param {ModelOptionLike} model - The model.
 * @returns {boolean} `true` when the model has a lock reason.
 */
export function isModelLocked(model: ModelOptionLike): boolean {
    return !!(model && model.lockedReason);
}

/**
 * Tells whether a model matches a search query. Matching is case- and accent-insensitive, and every
 * whitespace-separated term must appear in the name, the provider name, the description, a capability name or a keyword.
 *
 * @param {ModelOptionLike} model - The model.
 * @param {string} provider - The model's provider display name.
 * @param {string} query - The query; an empty query matches every model.
 * @returns {boolean} `true` when every term matches.
 */
export function modelMatches(model: ModelOptionLike, provider: string, query: string): boolean {
    const terms: string[] = fold(query).split(/\s+/).filter((term: string) => term.length > 0);
    if (!terms.length) {
        return true;
    }
    const fields: string[] = [model.name, provider, model.description];
    (model.capabilities || []).forEach((capability: ModelCapabilityLike) => { fields.push(modelCapabilityName(capability)); });
    (model.keywords || []).forEach((keyword: string) => { fields.push(keyword); });
    const haystack: string = fields.map((field: string) => fold(field)).join('\n');
    return terms.every((term: string) => haystack.indexOf(term) !== -1);
}

/**
 * Returns the models to show, in their original order: hidden models are removed, locked models are removed in `Hide`
 * mode, and the rest are filtered by the search query and the provider filter.
 *
 * @param {ModelOptionLike[]} models - The models.
 * @param {RestrictedModelsMode} mode - How locked models are shown.
 * @param {string} query - The search query.
 * @param {string} providerFilter - The provider id to keep, or an empty string for all.
 * @param {ModelProviderLike[]} providers - The providers, used to search by provider name; may be null.
 * @returns {ModelOptionLike[]} The visible models.
 */
export function visibleModels(models: ModelOptionLike[], mode: RestrictedModelsMode, query: string, providerFilter: string,
                              providers?: ModelProviderLike[]): ModelOptionLike[] {
    return (models || []).filter((model: ModelOptionLike) => {
        if (!model || model.hidden || (mode === 'Hide' && isModelLocked(model))) {
            return false;
        }
        if (providerFilter && model.provider !== providerFilter) {
            return false;
        }
        return modelMatches(model, modelProviderName(model.provider, providers), query);
    });
}

/**
 * Groups models by provider, in the order the providers are first seen.
 *
 * @param {ModelOptionLike[]} models - The models.
 * @param {ModelProviderLike[]} providers - The providers, used for the group names; may be null.
 * @returns {ModelGroup[]} The groups.
 */
export function modelGroups(models: ModelOptionLike[], providers: ModelProviderLike[]): ModelGroup[] {
    const result: ModelGroup[] = [];
    const byId: { [id: string]: ModelGroup } = {};
    (models || []).forEach((model: ModelOptionLike) => {
        const id: string = model.provider || '';
        let group: ModelGroup = Object.prototype.hasOwnProperty.call(byId, id) ? byId[id as string] : null;
        if (!group) {
            group = { id: id, name: modelProviderName(id, providers), models: [] };
            byId[id as string] = group;
            result.push(group);
        }
        group.models.push(model);
    });
    return result;
}

/**
 * Resolves the thinking level for a model: the current level if the model supports it, otherwise the last level the
 * user chose, otherwise the model's `defaultThinking`, otherwise its highest (last) level.
 *
 * @param {ModelOptionLike} model - The model.
 * @param {string} current - The current thinking level.
 * @param {string} last - The last level the user chose.
 * @returns {string} The level, or an empty string when the model has no levels.
 */
export function resolveModelThinking(model: ModelOptionLike, current: string, last: string): string {
    const levels: string[] = (model && model.thinkingLevels) || [];
    if (!levels.length) {
        return '';
    }
    const candidates: string[] = [current, last, model.defaultThinking];
    for (let i: number = 0; i < candidates.length; i++) {
        if (candidates[i as number] && levels.indexOf(candidates[i as number]) !== -1) {
            return candidates[i as number];
        }
    }
    return levels[levels.length - 1];
}

/**
 * Returns a profile's description: its own `description`, otherwise "{model name} · {thinking}".
 *
 * @param {ModelProfileLike} profile - The profile.
 * @param {ModelOptionLike[]} models - The models, used to find the model name.
 * @returns {string} The description; the model id stands in for a missing model's name.
 */
export function modelProfileDescription(profile: ModelProfileLike, models: ModelOptionLike[]): string {
    if (profile.description) {
        return profile.description;
    }
    const model: ModelOptionLike = (models || []).filter((item: ModelOptionLike) => item && item.id === profile.model)[0];
    const name: string = (model && model.name) || profile.model || '';
    return [name, profile.thinking].filter((part: string) => !!part).join(' · ');
}

/**
 * Returns an item's second line: the lock reason, otherwise the description (when shown), otherwise `info`.
 *
 * @param {ModelOptionLike} model - The model.
 * @param {boolean} showDescription - Whether descriptions are shown.
 * @returns {string} The second line, or an empty string.
 */
export function modelSecondLine(model: ModelOptionLike, showDescription: boolean): string {
    if (model.lockedReason) {
        return model.lockedReason;
    }
    if (showDescription && model.description) {
        return model.description;
    }
    return model.info || '';
}

/**
 * Returns an item's meta text: `meta`, otherwise "{contextWindow} · {price}", otherwise whichever of the two is set.
 *
 * @param {ModelOptionLike} model - The model.
 * @returns {string} The meta, or an empty string.
 */
export function modelMeta(model: ModelOptionLike): string {
    if (model.meta) {
        return model.meta;
    }
    return [model.contextWindow, model.price].filter((part: string) => !!part).join(' · ');
}

/**
 * Returns the initial glyph text of a name: its first non-space character, upper-cased.
 *
 * @param {string} name - The name.
 * @returns {string} The glyph text, or an empty string.
 */
export function modelInitial(name: string): string {
    const text: string = (name || '').replace(/^\s+/, '');
    if (!text) {
        return '';
    }
    const code: number = text.charCodeAt(0);
    const length: number = code >= 0xD800 && code <= 0xDBFF && text.length > 1 ? 2 : 1;
    return text.substr(0, length).toUpperCase();
}
