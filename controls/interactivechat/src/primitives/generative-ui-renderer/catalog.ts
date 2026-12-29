/**
 * Catalog model of the GenerativeUIRenderer primitive. The control ships no component: an application registers its own
 * catalogs (`registerCatalog`) or single components (`registerComponent`, wrapped as an application catalog), and the
 * control only mounts them into host elements. Nothing here touches the DOM beyond the types.
 */

import { GenerativeUIPropSchema } from './core';

/**
 * The pseudo catalog that holds the components of `registerComponent`.
 */
export const APP_CATALOG_ID: string = '@app';

const SUPPORTED: string[] = ['0.9.1', '1.0'];
const NAME: RegExp = /^[A-Z][A-Za-z0-9_]{0,63}$/;
const FORBIDDEN: string[] = ['__proto__', 'constructor', 'prototype'];

/**
 * Reads one own property of a map. Prototype keys are refused. This is the only place that reads a payload-chosen name.
 *
 * @param {Object} map - The map.
 * @param {string} key - The name.
 * @returns {Object} The value, or `undefined`.
 */
function pick<T>(map: { [key: string]: T }, key: string): T {
    if (FORBIDDEN.indexOf(key) !== -1 || !Object.prototype.hasOwnProperty.call(map, key)) {
        return undefined;
    }
    // eslint-disable-next-line security/detect-object-injection -- key is an own property and not a prototype key
    return map[key];
}

/**
 * Writes one own property of a map. Prototype keys are refused.
 *
 * @param {Object} map - The map.
 * @param {string} key - The name.
 * @param {Object} value - The value.
 * @returns {void}
 */
function put<T>(map: { [key: string]: T }, key: string, value: T): void {
    if (FORBIDDEN.indexOf(key) === -1) {
        // eslint-disable-next-line security/detect-object-injection -- key is checked against the prototype keys
        map[key] = value;
    }
}

/**
 * The context a catalog component receives. Every object in it is frozen.
 */
export interface GenerativeUICatalogContext {
    /**
     * The element id of the node.
     */
    nodeId: string;
    /**
     * The component name.
     */
    type: string;
    /**
     * The id of the catalog the component comes from.
     */
    catalogId: string;
    /**
     * The validated props with bindings resolved and URLs checked. Frozen.
     */
    props: { [name: string]: Object };
    /**
     * Host elements of the child nodes, in order. The control owns them; the component only places them.
     */
    children: HTMLElement[];
    /**
     * The message of the first failing A2UI check, `''` when a check fails without a message, `null` when all pass.
     */
    check: string;
    /**
     * Raises a component event. Only the names in the component's `events` are accepted.
     */
    emit: (eventName: string, payload?: Object) => void;
    /**
     * Writes a value for a prop that is bound to the data model. It follows the cancelable `dataChange` path.
     */
    setValue: (propName: string, value: Object) => void;
    /**
     * Aborted when the node is removed, changes type, or the control is destroyed.
     */
    signal: AbortSignal;
    /**
     * The locale of the control.
     */
    locale: string;
    /**
     * Whether the control renders right-to-left.
     */
    enableRtl: boolean;
}

/**
 * What `mount` returns: the way to keep a mounted component up to date.
 */
export interface GenerativeUICatalogHandle {
    /**
     * Applies a new context to the mounted component. The component is not mounted again.
     */
    update: (context: GenerativeUICatalogContext) => void;
    /**
     * Releases everything the component created.
     */
    destroy: () => void;
}

/**
 * One component of a catalog.
 */
export interface GenerativeUICatalogComponent {
    /**
     * The prop schemas. This is the allowlist: a prop that is not listed is dropped.
     */
    props?: { [name: string]: GenerativeUIPropSchema };
    /**
     * The event names the component may emit.
     */
    events?: string[];
    /**
     * Component names this component may be a child of. Absent means any.
     */
    allowedParents?: string[];
    /**
     * Component names that may be children of this component. Absent means any.
     */
    allowedChildren?: string[];
    /**
     * Marks the component as deprecated; its first use is reported once per catalog as a Warning.
     */
    deprecated?: boolean;
    /**
     * Creates the component inside `host`. Absent means the catalog describes the component but has no implementation, so
     * the control shows the unsupported fallback.
     */
    mount?: (host: HTMLElement, context: GenerativeUICatalogContext) => GenerativeUICatalogHandle;
}

/**
 * A synchronous, pure function a payload may call.
 */
export interface GenerativeUICatalogFunction {
    /**
     * The type of the return value. A value of another type is dropped with an issue.
     */
    returnType: 'string' | 'number' | 'boolean' | 'array' | 'object' | 'any';
    /**
     * Where a payload may call the function: `prop` (a bound prop), `check` (an A2UI check) or `action` (an action context).
     * Absent means everywhere.
     */
    allowedCallers?: ('prop' | 'check' | 'action')[];
    /**
     * Whether the function may only run while the user triggers an action.
     */
    requiresUserActivation?: boolean;
    /**
     * Computes the value. It must be synchronous and free of side effects.
     */
    call: (args: { [name: string]: Object }) => Object;
}

/**
 * A catalog an application registers.
 */
export interface GenerativeUICatalog {
    /**
     * The catalog id a payload names with `catalogId` or `@catalogId`.
     */
    id: string;
    /**
     * The A2UI versions the catalog serves: `'0.9.1'` and `'1.0'`.
     */
    versions: string[];
    /**
     * The components by name, `/^[A-Z][A-Za-z0-9_]{0,63}$/`.
     */
    components: { [name: string]: GenerativeUICatalogComponent };
    /**
     * The functions by name.
     */
    functions?: { [name: string]: GenerativeUICatalogFunction };
    /**
     * The JSON Schema the catalog was built from (`catalogFromSchema`); advertised in `inlineCatalogs`.
     */
    schema?: object;
}

/**
 * A short, public description of a registered catalog.
 */
export interface GenerativeUICatalogInfo {
    /**
     * The catalog id.
     */
    id: string;
    /**
     * The versions the catalog serves.
     */
    versions: string[];
    /**
     * The component names.
     */
    components: string[];
    /**
     * The function names.
     */
    functions: string[];
}

/**
 * What the control needs to know about the component of a node.
 */
export interface GenerativeUIResolved {
    /**
     * The catalog that holds the component.
     */
    catalogId: string;
    /**
     * The prop schemas.
     */
    schema: { [name: string]: GenerativeUIPropSchema };
    /**
     * The declared event names.
     */
    events: string[];
    /**
     * The component definition.
     */
    component: GenerativeUICatalogComponent;
}

/**
 * Maps the version names a payload or a schema may use onto `'0.9.1'` or `'1.0'`.
 *
 * @param {string} value - The version text.
 * @param {boolean} message - `true` for the `version` of a message: `"1.0"`, `"v0.9.1"` and `"v0.9"` only.
 * @returns {string} The normalized version, or an empty string.
 */
export function normalizeVersion(value: string, message?: boolean): string {
    if (value === '1.0') {
        return '1.0';
    }
    if (value === 'v0.9.1' || value === 'v0.9') {
        return '0.9.1';
    }
    if (!message && (value === '0.9.1' || value === '0.9')) {
        return '0.9.1';
    }
    return '';
}

/**
 * Checks a catalog object and returns a copy the registry keeps.
 *
 * @param {GenerativeUICatalog} catalog - The catalog.
 * @returns {GenerativeUICatalog} The checked copy.
 */
export function checkCatalog(catalog: GenerativeUICatalog): GenerativeUICatalog {
    if (!catalog || typeof catalog !== 'object' || typeof catalog.id !== 'string' || !catalog.id || catalog.id === APP_CATALOG_ID) {
        throw new Error('A catalog needs a non-empty id.');
    }
    if (!Array.isArray(catalog.versions) || !catalog.versions.length) {
        throw new Error('The catalog "' + catalog.id + '" needs at least one version.');
    }
    const versions: string[] = [];
    for (const version of catalog.versions) {
        const known: string = normalizeVersion(String(version));
        if (!known || SUPPORTED.indexOf(known) === -1) {
            throw new Error('The catalog "' + catalog.id + '" names the unsupported version "' + String(version) + '".');
        }
        if (versions.indexOf(known) === -1) {
            versions.push(known);
        }
    }
    if (!catalog.components || typeof catalog.components !== 'object') {
        throw new Error('The catalog "' + catalog.id + '" needs components.');
    }
    const components: { [name: string]: GenerativeUICatalogComponent } = {};
    for (const name of Object.keys(catalog.components)) {
        if (!isCatalogName(name)) {
            throw new Error('"' + name + '" is not a valid component name in the catalog "' + catalog.id + '".');
        }
        const component: GenerativeUICatalogComponent = pick(catalog.components, name);
        if (!component || typeof component !== 'object' || (component.mount !== undefined && typeof component.mount !== 'function')) {
            throw new Error('The component "' + name + '" needs a mount function.');
        }
        put(components, name, component);
    }
    const functions: { [name: string]: GenerativeUICatalogFunction } = {};
    for (const name of Object.keys(catalog.functions || {})) {
        const entry: GenerativeUICatalogFunction = pick(catalog.functions, name);
        if (FORBIDDEN.indexOf(name) !== -1 || !entry || typeof entry.call !== 'function') {
            throw new Error('The function "' + name + '" of the catalog "' + catalog.id + '" is not valid.');
        }
        put(functions, name, entry);
    }
    return { id: catalog.id, versions: versions, components: components, functions: functions, schema: catalog.schema };
}

/**
 * Tells whether a name is a legal component name of a catalog.
 *
 * @param {string} name - The name.
 * @returns {boolean} `true` when it matches `/^[A-Z][A-Za-z0-9_]{0,63}$/`.
 */
export function isCatalogName(name: string): boolean {
    return typeof name === 'string' && NAME.test(name);
}

/**
 * The catalogs of one control instance.
 */
export class CatalogRegistry {
    private catalogs: GenerativeUICatalog[] = [];
    private app: { [name: string]: GenerativeUICatalogComponent } = {};

    /**
     * Sets the components of `registerComponent`, which form the application catalog.
     *
     * @param {Object} components - The components by name.
     * @returns {void}
     */
    public setApp(components: { [name: string]: GenerativeUICatalogComponent }): void {
        this.app = components;
    }

    /**
     * Adds a catalog.
     *
     * @param {GenerativeUICatalog} catalog - The catalog.
     * @param {boolean} replace - `true` to replace a catalog with the same id.
     * @returns {void}
     */
    public register(catalog: GenerativeUICatalog, replace: boolean): void {
        const checked: GenerativeUICatalog = checkCatalog(catalog);
        const at: number = this.indexOf(checked.id);
        if (at !== -1 && !replace) {
            throw new Error('The catalog "' + checked.id + '" is already registered.');
        }
        if (at !== -1) {
            this.catalogs.splice(at, 1, checked);
        } else {
            this.catalogs.push(checked);
        }
    }

    /**
     * Removes a catalog.
     *
     * @param {string} id - The catalog id.
     * @returns {boolean} `true` when a catalog was removed.
     */
    public unregister(id: string): boolean {
        const at: number = this.indexOf(id);
        if (at === -1) {
            return false;
        }
        this.catalogs.splice(at, 1);
        return true;
    }

    /**
     * Returns a catalog.
     *
     * @param {string} id - The catalog id.
     * @returns {GenerativeUICatalog} The catalog, or `null`.
     */
    public get(id: string): GenerativeUICatalog {
        const at: number = this.indexOf(id);
        return at === -1 ? null : this.catalogs[at as number];
    }

    /**
     * Describes the registered catalogs.
     *
     * @returns {GenerativeUICatalogInfo[]} The descriptions.
     */
    public list(): GenerativeUICatalogInfo[] {
        return this.catalogs.map((catalog: GenerativeUICatalog): GenerativeUICatalogInfo => ({
            id: catalog.id, versions: catalog.versions.slice(), components: Object.keys(catalog.components),
            functions: Object.keys(catalog.functions || {})
        }));
    }

    /**
     * Returns the registered catalogs.
     *
     * @returns {GenerativeUICatalog[]} The catalogs.
     */
    public all(): GenerativeUICatalog[] {
        return this.catalogs.slice();
    }

    /**
     * Finds a component: first in the named catalog, then in the application catalog. A catalog component without a
     * `mount` function is described but not implemented, so it is not found.
     *
     * @param {string} type - The component name.
     * @param {string} catalogId - The catalog id from the component or the surface; may be empty.
     * @returns {GenerativeUIResolved} The component, or `null` when there is none.
     */
    public resolve(type: string, catalogId: string): GenerativeUIResolved {
        if (FORBIDDEN.indexOf(type) !== -1) {
            return null;
        }
        const catalog: GenerativeUICatalog = catalogId ? this.get(catalogId) : null;
        if (catalog && Object.prototype.hasOwnProperty.call(catalog.components, type)) {
            const own: GenerativeUICatalogComponent = pick(catalog.components, type);
            if (own.mount) {
                return { catalogId: catalogId, schema: own.props || {}, events: own.events || [], component: own };
            }
        }
        if (Object.prototype.hasOwnProperty.call(this.app, type)) {
            const shared: GenerativeUICatalogComponent = pick(this.app, type);
            return { catalogId: APP_CATALOG_ID, schema: shared.props || {}, events: shared.events || [], component: shared };
        }
        return null;
    }

    private indexOf(id: string): number {
        for (let index: number = 0; index < this.catalogs.length; index++) {
            if (this.catalogs[index as number].id === id) {
                return index;
            }
        }
        return -1;
    }
}

interface JsonSchema {
    [key: string]: Object;
}

const DYNAMIC_TYPES: { [ref: string]: { type: GenerativeUIPropSchema['type']; kind?: GenerativeUIPropSchema['kind'] } } = {
    ComponentId: { type: 'string', kind: 'componentId' }, ChildList: { type: 'any', kind: 'childList' },
    DynamicString: { type: 'string' }, DynamicNumber: { type: 'number' }, DynamicBoolean: { type: 'boolean' },
    DynamicStringList: { type: 'array' }, DynamicValue: { type: 'any' }, DynamicList: { type: 'array' }, Action: { type: 'object' },
    DataBinding: { type: 'any' }, FunctionCall: { type: 'any' }, String: { type: 'string' }, Number: { type: 'number' },
    Boolean: { type: 'boolean' }
};

const SKIPPED_PROPS: string[] = ['component', 'id', 'accessibility', 'checks', 'weight', 'action'];

/**
 * Builds a catalog from an A2UI catalog JSON Schema and the application's implementations. The schema is read as data:
 * a `$ref` that points to another document is never fetched.
 *
 * @param {Object} schema - The catalog schema (`catalogId`, `protocolVersion`, `components`, `functions`).
 * @param {Object} implementations - The implementation of each schema component by name.
 * @returns {GenerativeUICatalog} The catalog, ready for `registerCatalog`.
 */
export function catalogFromSchema(
    schema: object, implementations: { [name: string]: GenerativeUICatalogComponent }
): GenerativeUICatalog {
    const source: JsonSchema = schema as JsonSchema;
    if (!source || typeof source !== 'object' || typeof source.catalogId !== 'string' || !source.catalogId) {
        throw new Error('The catalog schema needs a catalogId.');
    }
    const protocol: string = typeof source.protocolVersion === 'string' ? normalizeVersion(source.protocolVersion as string) : '0.9.1';
    if (!protocol) {
        throw new Error('The catalog schema names the unsupported protocolVersion "' + String(source.protocolVersion) + '".');
    }
    const declared: JsonSchema = source.components && typeof source.components === 'object' ? source.components as JsonSchema : {};
    const impl: { [name: string]: GenerativeUICatalogComponent } = implementations || {};
    for (const name of Object.keys(impl)) {
        if (!Object.prototype.hasOwnProperty.call(declared, name)) {
            throw new Error('The implementation "' + name + '" has no component in the catalog schema.');
        }
    }
    const components: { [name: string]: GenerativeUICatalogComponent } = {};
    for (const name of Object.keys(declared)) {
        const entry: JsonSchema = declared[name as string] as JsonSchema;
        const own: GenerativeUICatalogComponent = Object.prototype.hasOwnProperty.call(impl, name) ? impl[name as string] : {};
        const read: { props: { [prop: string]: GenerativeUIPropSchema }; action: boolean; deprecated: boolean;
            allowedParents: string[]; allowedChildren: string[] } = readComponent(entry);
        const events: string[] = (own.events || []).slice();
        if (read.action && events.indexOf('press') === -1 && !own.events) {
            events.push('press');
        }
        components[name as string] = {
            props: read.props, events: events, deprecated: read.deprecated || own.deprecated,
            allowedParents: read.allowedParents || own.allowedParents, allowedChildren: read.allowedChildren || own.allowedChildren,
            mount: own.mount
        };
    }
    return { id: source.catalogId as string, versions: [protocol], components: components, schema: schema };
}

function readComponent(entry: JsonSchema): { props: { [prop: string]: GenerativeUIPropSchema }; action: boolean; deprecated: boolean;
    allowedParents: string[]; allowedChildren: string[] } {
    const parts: JsonSchema[] = [entry];
    if (Array.isArray(entry.allOf)) {
        for (const part of entry.allOf as Object[]) {
            if (part && typeof part === 'object') {
                parts.push(part as JsonSchema);
            }
        }
    }
    const props: { [prop: string]: GenerativeUIPropSchema } = {};
    const required: string[] = [];
    let action: boolean = false;
    for (const part of parts) {
        for (const name of Array.isArray(part.required) ? part.required as string[] : []) {
            required.push(name);
        }
        const properties: JsonSchema = part.properties && typeof part.properties === 'object' ? part.properties as JsonSchema : {};
        for (const name of Object.keys(properties)) {
            if (name === 'action') {
                action = true;
            }
            if (SKIPPED_PROPS.indexOf(name) === -1 && name.charAt(0) !== '@' && FORBIDDEN.indexOf(name) === -1) {
                put(props, name, propFrom(pick(properties as { [key: string]: Object }, name) as JsonSchema));
            }
        }
    }
    for (const name of required) {
        if (Object.prototype.hasOwnProperty.call(props, name)) {
            props[name as string].required = true;
        }
    }
    return {
        props: props, action: action, deprecated: entry.deprecated === true,
        allowedParents: stringList(entry.allowedParents), allowedChildren: stringList(entry.allowedChildren)
    };
}

function stringList(value: Object): string[] {
    return Array.isArray(value) ? (value as Object[]).filter((item: Object): boolean => typeof item === 'string') as string[] : undefined;
}

function propFrom(raw: JsonSchema): GenerativeUIPropSchema {
    const prop: GenerativeUIPropSchema = { type: 'any' };
    if (!raw || typeof raw !== 'object') {
        return prop;
    }
    if (typeof raw.$ref === 'string') {
        const name: string = (raw.$ref as string).split('/').pop() || '';
        // A reference is only a name for a known A2UI type; the target is never loaded.
        const known: { type: GenerativeUIPropSchema['type']; kind?: GenerativeUIPropSchema['kind'] } =
            Object.prototype.hasOwnProperty.call(DYNAMIC_TYPES, name) ? DYNAMIC_TYPES[name as string] : { type: 'any' };
        prop.type = known.type;
        if (known.kind) {
            prop.kind = known.kind;
        }
    } else if (raw.type === 'string' || raw.type === 'number' || raw.type === 'boolean' || raw.type === 'array' ||
        raw.type === 'object') {
        prop.type = raw.type as GenerativeUIPropSchema['type'];
    } else if (raw.type === 'integer') {
        prop.type = 'number';
    }
    if (Array.isArray(raw.enum)) {
        prop.enum = (raw.enum as Object[]).filter((item: Object): boolean => typeof item === 'string' || typeof item === 'number') as (string | number)[];
    }
    if (raw.format === 'uri') {
        prop.format = 'url';
    }
    for (const name of ['minimum', 'maximum', 'maxLength']) {
        if (typeof raw[name as string] === 'number') {
            put(prop as unknown as { [key: string]: Object }, name, pick(raw as { [key: string]: Object }, name));
        }
    }
    if (raw.deprecated === true) {
        prop.deprecated = true;
    }
    return prop;
}
