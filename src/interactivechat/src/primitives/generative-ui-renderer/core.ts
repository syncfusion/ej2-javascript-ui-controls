/**
 * DOM-free core of the GenerativeUIRenderer primitive: payload detection, the A2UI v1.0 and v0.9.1 readers, schema
 * validation, JSON Pointer binding, JSON-Patch application and render-state resolution. Nothing here touches the DOM,
 * and nothing here knows a component: components come from the application's catalogs.
 */

import { isSafeUrl } from '../common/url';
import { GenerativeUIResolved, normalizeVersion } from './catalog';

/**
 * The newest A2UI protocol version this control reads.
 */
export const A2UI_VERSION: string = '1.0';

/**
 * Every A2UI protocol version this control reads. Other versions (v0.8 included) are rejected, never translated.
 */
export const A2UI_SUPPORTED_VERSIONS: string[] = ['0.9.1', '1.0'];

/**
 * How a payload is read.
 * ```props
 * Auto :- Detect Elements or A2UI from the shape (design G-1).
 * Elements :- A flat element tree (`root` + `elements`).
 * A2UI :- A2UI v1.0 messages.
 * ```
 */
export type GenerativeUIFormat = 'Auto' | 'Elements' | 'A2UI';

/**
 * Resolved rendering state of the control (design G-3).
 * ```props
 * Empty :- No payload.
 * Loading :- Streaming with no root yet.
 * Partial :- Streaming with a root.
 * Ready :- A valid tree and streaming has ended.
 * Invalid :- The payload cannot be shown.
 * Error :- The app set `errorText`.
 * ```
 */
export type GenerativeUIRenderState = 'Empty' | 'Loading' | 'Partial' | 'Ready' | 'Invalid' | 'Error';

/**
 * What an invalid node does to the rest of the surface.
 * ```props
 * Lenient :- Only the invalid node is replaced by a fallback.
 * Strict :- Any error issue rejects the whole payload.
 * ```
 */
export type GenerativeUIValidationMode = 'Lenient' | 'Strict';

/**
 * One JSON-Patch operation the control accepts (`add`, `replace` or `remove`).
 */
export interface GenerativeUIPatchOperation {
    /**
     * The operation.
     */
    op: 'add' | 'replace' | 'remove';
    /**
     * A JSON Pointer into the element tree or the data model.
     */
    path: string;
    /**
     * The value for `add` and `replace`.
     */
    value?: Object;
}

/**
 * A2UI v1.0 error code attached to an issue of an A2UI payload.
 */
export interface GenerativeUIA2uiError {
    /**
     * The v1.0 error code.
     */
    code: 'VALIDATION_FAILED' | 'INTEGRITY_ERROR' | 'INVALID_FUNCTION_CALL' | 'EXPRESSION_ERROR' | 'EXECUTION_ERROR' |
    'UNALLOWED_PARENT' | 'UNALLOWED_CHILD';
    /**
     * The surface the issue belongs to, when known.
     */
    surfaceId?: string;
    /**
     * The path the issue refers to, when known.
     */
    path?: string;
    /**
     * The same message as the issue.
     */
    message: string;
}

/**
 * One problem found while reading or validating a payload.
 */
export interface GenerativeUIIssue {
    /**
     * The machine-readable code.
     */
    code: 'format' | 'parse' | 'limit' | 'unknownComponent' | 'notAllowed' | 'schema' | 'requiredProp' |
    'unsafeUrl' | 'forbiddenKey' | 'forbiddenProp' | 'unknownAction' | 'unknownEvent' | 'binding' |
    'cycle' | 'missingRoot' | 'truncated' | 'render' | 'a2uiVersion' | 'a2uiMessage' | 'catalog' | 'function' |
    'unallowedParent' | 'unallowedChild' | 'deprecated';
    /**
     * `Error` blocks the node (and the surface in Strict mode); `Warning` does not.
     */
    severity: 'Error' | 'Warning';
    /**
     * The element id, when the issue belongs to one node.
     */
    nodeId?: string;
    /**
     * A JSON Pointer to the offending value.
     */
    path?: string;
    /**
     * A human-readable description.
     */
    message: string;
    /**
     * The A2UI v1.0 error, present only for A2UI payloads.
     */
    a2uiError?: GenerativeUIA2uiError;
}

/**
 * Caps applied before and during normalization.
 */
export interface GenerativeUILimitsModel {
    /**
     * Maximum UTF-16 length of a string payload. Default `262144`.
     */
    maxPayloadBytes?: number;
    /**
     * Maximum number of elements, including template expansions. Default `500`.
     */
    maxNodes?: number;
    /**
     * Maximum nesting depth. Default `16`.
     */
    maxDepth?: number;
    /**
     * Maximum children of one node. Default `100`.
     */
    maxChildren?: number;
    /**
     * Maximum length of one string value; longer strings are cut. Default `4000`.
     */
    maxStringLength?: number;
}

/**
 * Schema of one prop of a catalog component.
 */
export interface GenerativeUIPropSchema {
    /**
     * The expected JSON type.
     */
    type: 'string' | 'number' | 'boolean' | 'array' | 'object' | 'any';
    /**
     * Marks a prop that names other components: `componentId` is one component id, `childList` is an array of ids or a
     * template. The control renders those components and hands their hosts to the component as `children`.
     */
    kind?: 'componentId' | 'childList';
    /**
     * Whether a missing value is an error.
     */
    required?: boolean;
    /**
     * The only accepted values.
     */
    enum?: (string | number)[];
    /**
     * The smallest accepted number.
     */
    minimum?: number;
    /**
     * The largest accepted number.
     */
    maximum?: number;
    /**
     * The longest accepted string, before the global string limit.
     */
    maxLength?: number;
    /**
     * A URL check. `image-url` also accepts raster data URLs when the policy allows them.
     */
    format?: 'url' | 'image-url';
    /**
     * Marks the prop as deprecated; its first use is reported once per catalog as a Warning.
     */
    deprecated?: boolean;
    /**
     * Schema of each array item.
     */
    items?: GenerativeUIPropSchema;
    /**
     * Schema of each object property.
     */
    properties?: { [name: string]: GenerativeUIPropSchema };
    /**
     * Whether `{ "$bind": pointer }` is accepted. Default `true`.
     */
    bindable?: boolean;
}

/**
 * One element of the internal tree.
 */
export interface GenerativeUIElement {
    /**
     * The component name.
     */
    type: string;
    /**
     * The catalog the component was resolved from. Empty for an unsupported node.
     */
    catalogId?: string;
    /**
     * The catalog id the payload named for this node (`@catalogId`), kept until the node is resolved.
     */
    namedCatalog?: string;
    /**
     * Validated props. Bindings are kept until resolve time.
     */
    props: { [name: string]: Object };
    /**
     * Ordered child ids.
     */
    children?: string[];
    /**
     * Whether the node renders. A binding is resolved against the data model.
     */
    visible?: boolean | { $bind: string };
    /**
     * Named actions, keyed by the component event name.
     */
    on?: { [eventName: string]: { action: string; params?: Object } };
    /**
     * A2UI checks, already translated to the internal function form.
     */
    checks?: Object[];
    /**
     * An A2UI child template. `expandTemplates` replaces it with one clone of `componentId` per array item.
     */
    template?: { path: string; componentId: string };
    /**
     * The A2UI accessibility metadata of the node.
     */
    accessibility?: { label?: string; description?: string };
}

/**
 * The normalized element tree.
 */
export interface GenerativeUITree {
    /**
     * The root element id, or an empty string when there is none.
     */
    root: string;
    /**
     * Elements keyed by id.
     */
    elements: { [id: string]: GenerativeUIElement };
    /**
     * The effective data model.
     */
    data: Object;
}

/**
 * What the payload may do: the registered catalogs, the accepted versions, the allowed actions and the limits.
 */
export interface GenerativeUIPolicy {
    /**
     * Action names that may be wired. Default none.
     */
    allowedActions: string[];
    /**
     * Lenient keeps the surface; Strict rejects it on any error.
     */
    validationMode: GenerativeUIValidationMode;
    /**
     * The limits, with defaults already applied.
     */
    limits: GenerativeUILimitsModel;
    /**
     * Whether raster `data:image` URLs are accepted for `image-url` props.
     */
    allowDataImageUrls: boolean;
    /**
     * Accepted A2UI catalog ids. Empty accepts every registered catalog.
     */
    a2uiCatalogIds: string[];
    /**
     * Accepted A2UI protocol versions.
     */
    a2uiVersions: string[];
    /**
     * The registered catalogs and the versions each serves.
     */
    catalogs: { [id: string]: string[] };
    /**
     * The surface id this control owns. An empty string accepts the first surface seen.
     */
    a2uiSurfaceId: string;
    /**
     * The catalog id of the surface, used when a node names none.
     */
    surfaceCatalogId?: string;
    /**
     * Finds the component of a node in the registered catalogs.
     */
    resolve?: (type: string, catalogId: string) => GenerativeUIResolved;
    /**
     * Deprecation warnings already reported, so each is reported once per catalog. Owned by the control.
     */
    warned?: { [key: string]: boolean };
}

/**
 * One node of the safe Markdown subset.
 */
export interface GenerativeUIMarkdownNode {
    /**
     * The node kind.
     */
    type: 'paragraph' | 'heading' | 'list' | 'text' | 'strong' | 'em' | 'code' | 'link' | 'break';
    /**
     * The literal text, for text, code and link labels.
     */
    text?: string;
    /**
     * The heading level, 1 to 6.
     */
    level?: number;
    /**
     * Whether a list is ordered.
     */
    ordered?: boolean;
    /**
     * The link URL, present only when `isSafeUrl` accepted it.
     */
    url?: string;
    /**
     * Child nodes.
     */
    children?: GenerativeUIMarkdownNode[];
}

/**
 * The A2UI surface state the reducer threads through messages.
 */
export interface GenerativeUIA2uiState {
    /**
     * The surface id, once `createSurface` has been accepted.
     */
    surfaceId: string;
    /**
     * Whether the surface asked for its data model on actions.
     */
    sendDataModel: boolean;
    /**
     * The catalog id declared by the surface.
     */
    catalogId: string;
    /**
     * The A2UI protocol version of the surface, fixed by `createSurface`: `'0.9.1'` or `'1.0'`. Empty before it.
     */
    version: string;
    /**
     * Components as received, before mapping.
     */
    components: { [id: string]: Object };
    /**
     * The surface data model.
     */
    data: Object;
    /**
     * Whether `deleteSurface` cleared the surface.
     */
    deleted: boolean;
}

const DEFAULT_LIMITS: GenerativeUILimitsModel = {
    maxPayloadBytes: 262144,
    maxNodes: 500,
    maxDepth: 16,
    maxChildren: 100,
    maxStringLength: 4000
};

const FORBIDDEN_KEYS: string[] = ['__proto__', 'constructor', 'prototype'];
const FORBIDDEN_PROPS: string[] = ['class', 'classname', 'style', 'html', 'innerhtml', 'dangerouslysetinnerhtml'];
const A2UI_MESSAGE_KEYS: string[] = ['createSurface', 'updateComponents', 'updateDataModel', 'deleteSurface'];
const A2UI_LEGACY_KEYS: string[] = ['surfaceUpdate', 'dataModelUpdate', 'beginRendering', 'userAction'];
const A2UI_FUNCTION_KEYS: string[] = ['callRendererFunction', 'callAgentFunction', 'rendererFunctionResponse',
    'agentFunctionResponse'];
const FUNCTIONS: string[] = ['formatString', 'formatNumber', 'formatCurrency', 'formatDate', 'pluralize', 'and', 'or', 'not'];
const VALIDATORS: string[] = ['required', 'regex', 'length', 'numeric', 'email', 'and', 'or', 'not'];
// Keys of an A2UI component that are structure, not props: its id and type, its children and its action.
const A2UI_NODE_KEYS: string[] = ['id', 'component', 'action', 'weight', 'child', 'children'];
const DATA_IMAGE: RegExp = /^data:image\/(png|jpeg|gif|webp);base64,[a-z0-9+/=\s]+$/i;
const POINTER_TOKEN: RegExp = /\$\{(\/[^}]*)\}/g;
const COMPONENT_NAME: RegExp = /^[A-Z][A-Za-z0-9_]{0,63}$/;
const MAX_PARSE_DEPTH: number = 256;

interface TemplateContext {
    path: string;
    index: number;
    offset: number;
    limits: GenerativeUILimitsModel;
    issues: GenerativeUIIssue[];
    seen: string[];
}

const MAX_REGEX_INPUT: number = 200;
const CANONICAL_INDEX: RegExp = /^(0|[1-9][0-9]*)$/;

/**
 * Tells whether a component name is a legal registration name.
 *
 * @param {string} name - The name.
 * @returns {boolean} `true` when it matches `/^[A-Z][A-Za-z0-9_]{0,63}$/`.
 */
export function isComponentName(name: string): boolean {
    return typeof name === 'string' && COMPONENT_NAME.test(name);
}

/**
 * Fills missing limit fields with the defaults of REQ-PRIM-GENUI-006.
 *
 * @param {GenerativeUILimitsModel} limits - The limits from the control.
 * @returns {GenerativeUILimitsModel} A complete limits object.
 */
export function resolveLimits(limits?: GenerativeUILimitsModel): GenerativeUILimitsModel {
    const source: GenerativeUILimitsModel = limits || {};
    return {
        maxPayloadBytes: numberOr(source.maxPayloadBytes, DEFAULT_LIMITS.maxPayloadBytes),
        maxNodes: numberOr(source.maxNodes, DEFAULT_LIMITS.maxNodes),
        maxDepth: numberOr(source.maxDepth, DEFAULT_LIMITS.maxDepth),
        maxChildren: numberOr(source.maxChildren, DEFAULT_LIMITS.maxChildren),
        maxStringLength: numberOr(source.maxStringLength, DEFAULT_LIMITS.maxStringLength)
    };
}

/**
 * Detects the payload format (design G-1). Legacy A2UI keys are detected as A2UI so they receive the version error
 * rather than a generic format error.
 *
 * @param {Object} payload - The parsed payload.
 * @returns {string} `Elements`, `A2UI`, or an empty string when the shape matches neither.
 */
export function detectFormat(payload: Object): 'Elements' | 'A2UI' | '' {
    if (Array.isArray(payload)) {
        return payload.length && isPlainObject(payload[0]) ? 'A2UI' : '';
    }
    if (!isPlainObject(payload)) {
        return '';
    }
    const record: { [key: string]: Object } = payload as { [key: string]: Object };
    if (record.elements && isPlainObject(record.elements)) {
        return 'Elements';
    }
    if (typeof record.version === 'string' || hasAnyKey(record, A2UI_MESSAGE_KEYS) || hasAnyKey(record, A2UI_LEGACY_KEYS)) {
        return 'A2UI';
    }
    return '';
}

/**
 * Parses a string payload with `JSON.parse` only, after the size check.
 *
 * @param {string} text - The JSON text.
 * @param {GenerativeUILimitsModel} limits - The limits.
 * @returns {Object} The parsed value, or an issue when parsing fails or the text is too long.
 */
export function parsePayload(text: string, limits?: GenerativeUILimitsModel): { value?: Object; issue?: GenerativeUIIssue } {
    const resolved: GenerativeUILimitsModel = resolveLimits(limits);
    if (typeof text !== 'string') {
        return { issue: issue('parse', 'Error', 'The payload is not a JSON string.') };
    }
    if (text.length > resolved.maxPayloadBytes) {
        return {
            issue: issue('limit', 'Error', 'The payload exceeds maxPayloadBytes (' + resolved.maxPayloadBytes + ').', undefined, '/payload')
        };
    }
    try {
        const value: Object = JSON.parse(text);
        if (exceedsDepth(value, MAX_PARSE_DEPTH)) {
            return { issue: issue('limit', 'Error', 'The payload is nested deeper than ' + MAX_PARSE_DEPTH + ' levels.', undefined, '/payload') };
        }
        return { value: value };
    } catch (error) {
        const message: string = error instanceof Error ? error.message : 'The payload is not valid JSON.';
        return { issue: issue('parse', 'Error', message) };
    }
}

/**
 * Reads a JSON Pointer (RFC 6901). Segments `__proto__`, `constructor` and `prototype` resolve to `undefined`.
 *
 * @param {Object} data - The document. It is not mutated.
 * @param {string} pointer - The pointer, or an empty string for the document itself.
 * @returns {Object} The value, or `undefined` when the path is missing or refused.
 */
export function resolvePointer(data: Object, pointer: string): Object {
    if (pointer === '' || pointer === undefined || pointer === null) {
        return data;
    }
    if (typeof pointer !== 'string' || pointer.charAt(0) !== '/') {
        return undefined;
    }
    const segments: string[] = pointer.split('/').slice(1).map(unescapePointer);
    let current: Object = data;
    for (let index: number = 0; index < segments.length; index++) {
        const segment: string = readAt(segments, index);
        if (isForbiddenKey(segment) || current === null || current === undefined || typeof current !== 'object') {
            return undefined;
        }
        current = readKey(current, segment);
    }
    return current;
}

/**
 * Returns a new document with the value set at the pointer. The input is not mutated. A forbidden segment is refused
 * and the original document is returned unchanged.
 *
 * @param {Object} data - The document.
 * @param {string} pointer - The pointer.
 * @param {Object} value - The value. `undefined` deletes the key.
 * @returns {Object} The new document.
 */
export function setPointer(data: Object, pointer: string, value: Object): Object {
    if (!pointer) {
        return value === undefined ? {} : clone(value);
    }
    const segments: string[] = pointer.charAt(0) === '/' ? pointer.split('/').slice(1).map(unescapePointer) : [];
    if (!segments.length || segments.some(isForbiddenKey)) {
        return clone(data);
    }
    return writePointer(clone(data === undefined || data === null ? {} : data), segments, value);
}

/**
 * Resolves `{ "$bind": pointer }` values inside props. The input props are not mutated.
 *
 * @param {Object} props - The props.
 * @param {Object} data - The data model.
 * @returns {Object} Props with bindings replaced by their values.
 */
export function resolveBindings(props: { [name: string]: Object }, data: Object): { [name: string]: Object } {
    const resolved: { [name: string]: Object } = {};
    const source: { [name: string]: Object } = props || {};
    const names: string[] = Object.keys(source);
    for (let index: number = 0; index < names.length; index++) {
        const name: string = readAt(names, index);
        writeKey(resolved, name, resolveBindingValue(readKey(source, name), data));
    }
    return resolved;
}

/**
 * Applies JSON-Patch operations to a tree copy. A failing operation is skipped and reported; earlier operations stay.
 *
 * @param {GenerativeUITree} tree - The current tree. It is not mutated.
 * @param {GenerativeUIPatchOperation[]} ops - The operations, in order.
 * @param {GenerativeUILimitsModel} limits - The limits.
 * @returns {Object} The new tree and the issues of skipped operations.
 */
export function applyPatchOps(
    tree: GenerativeUITree, ops: GenerativeUIPatchOperation[], limits?: GenerativeUILimitsModel
): { tree: GenerativeUITree; issues: GenerativeUIIssue[] } {
    const next: GenerativeUITree = {
        root: tree && tree.root ? tree.root : '',
        elements: clone(tree && tree.elements ? tree.elements : {}) as { [id: string]: GenerativeUIElement },
        data: clone(tree && tree.data ? tree.data : {})
    };
    const issues: GenerativeUIIssue[] = [];
    const operations: GenerativeUIPatchOperation[] = Array.isArray(ops) ? ops : [];
    for (let index: number = 0; index < operations.length; index++) {
        const failure: string = applyOnePatch(next, readAt(operations, index), resolveLimits(limits));
        if (failure) {
            issues.push(issue('schema', 'Error', failure, undefined, readAt(operations, index) && readAt(operations, index).path));
        }
    }
    return { tree: next, issues: issues };
}

/**
 * Resolves the render state. The first matching row of design G-3 wins.
 *
 * @param {Object} input - The inputs.
 * @param {Object} input.payload - The payload, or a falsy value when none is set.
 * @param {boolean} input.streaming - Whether more data is coming.
 * @param {string} input.errorText - The app-level error text.
 * @param {boolean} input.valid - Whether Strict mode would accept the tree.
 * @param {boolean} input.hasRoot - Whether the tree has a root element.
 * @param {GenerativeUIValidationMode} input.validationMode - The validation mode.
 * @param {GenerativeUIIssue[]} input.issues - The issues of the current tree.
 * @returns {GenerativeUIRenderState} The state.
 */
export function resolveRenderState(input: { payload?: Object; streaming?: boolean; errorText?: string; valid?: boolean;
    hasRoot?: boolean; validationMode?: GenerativeUIValidationMode; issues?: GenerativeUIIssue[] }): GenerativeUIRenderState {
    const source: { payload?: Object; streaming?: boolean; errorText?: string; valid?: boolean; hasRoot?: boolean;
        validationMode?: GenerativeUIValidationMode; issues?: GenerativeUIIssue[] } = input || {};
    if (source.errorText) {
        return 'Error';
    }
    const issues: GenerativeUIIssue[] = source.issues || [];
    const fatal: boolean = issues.some((item: GenerativeUIIssue): boolean =>
        item.code === 'parse' || item.code === 'format' || item.code === 'limit' || item.code === 'missingRoot' ||
        item.code === 'cycle' || item.code === 'a2uiVersion' || (item.code === 'catalog' && item.severity === 'Error'));
    const strictError: boolean = source.validationMode === 'Strict' &&
        issues.some((item: GenerativeUIIssue): boolean => item.severity === 'Error');
    if ((strictError || fatal) && !source.streaming) {
        return 'Invalid';
    }
    if (!source.payload) {
        return source.streaming ? 'Loading' : 'Empty';
    }
    if (source.streaming && !source.hasRoot) {
        return 'Loading';
    }
    if (source.streaming) {
        return 'Partial';
    }
    if (!source.hasRoot || source.valid === false) {
        return 'Invalid';
    }
    return 'Ready';
}

/**
 * Reduces one A2UI v1.0 message onto a surface state (design G-17).
 *
 * @param {GenerativeUIA2uiState} state - The current surface state.
 * @param {Object} message - One message.
 * @param {GenerativeUIPolicy} policy - The catalog and surface policy.
 * @returns {Object} The next state and the issues of this message.
 */
export function fromA2ui(
    state: GenerativeUIA2uiState, message: Object, policy?: GenerativeUIPolicy
): { state: GenerativeUIA2uiState; issues: GenerativeUIIssue[] } {
    const current: GenerativeUIA2uiState = cloneState(state);
    const rules: GenerativeUIPolicy = policy || emptyPolicy();
    const issues: GenerativeUIIssue[] = [];
    if (!isPlainObject(message)) {
        issues.push(a2uiIssue('a2uiMessage', 'Error', 'An A2UI message must be an object.', current.surfaceId));
        return { state: current, issues: issues };
    }
    const original: { [key: string]: Object } = message as { [key: string]: Object };
    const version: { version: string; issue: GenerativeUIIssue } = checkA2uiVersion(original, rules);
    if (version.issue) {
        version.issue.a2uiError = toA2uiError(version.issue, current.surfaceId);
        issues.push(version.issue);
        return { state: current, issues: issues };
    }
    const functionKey: string = A2UI_FUNCTION_KEYS.filter((key: string): boolean => readKey(original, key) !== undefined)[0];
    const hasMessage: boolean = A2UI_MESSAGE_KEYS.some((key: string): boolean => readKey(original, key) !== undefined);
    if (functionKey && !hasMessage) {
        const ignored: string = 'The message "' + functionKey + '" is ignored; the control runs no functions.';
        issues.push(a2uiIssue('a2uiMessage', 'Warning', ignored, current.surfaceId));
        return { state: current, issues: issues };
    }
    const record: { [key: string]: Object } = version.version === '0.9.1' ? readV091(original, issues, current.surfaceId) : original;
    const present: string[] = A2UI_MESSAGE_KEYS.filter((key: string): boolean => readKey(record, key) !== undefined);
    if (present.length !== 1) {
        issues.push(a2uiIssue('a2uiMessage', 'Error', 'An A2UI message must contain exactly one of ' +
            A2UI_MESSAGE_KEYS.join(', ') + '.', current.surfaceId));
        return { state: current, issues: issues };
    }
    const body: Object = readKey(record, present[0]);
    if (!isPlainObject(body)) {
        issues.push(a2uiIssue('a2uiMessage', 'Error', present[0] + ' must be an object.', current.surfaceId));
        return { state: current, issues: issues };
    }
    const bodyRecord: { [key: string]: Object } = body as { [key: string]: Object };
    if (present[0] === 'createSurface') {
        applyCreateSurface(current, bodyRecord, rules, issues, version.version);
        return { state: current, issues: issues };
    }
    if (!acceptsSurface(current, bodyRecord, rules, issues, present[0] !== 'deleteSurface')) {
        return { state: current, issues: issues };
    }
    if (current.version && current.version !== version.version) {
        issues.push(a2uiIssue('a2uiVersion', 'Error', 'The surface "' + current.surfaceId + '" is A2UI v' + current.version +
            '; a message of v' + version.version + ' was ignored.', current.surfaceId));
        return { state: current, issues: issues };
    }
    if (present[0] === 'updateComponents') {
        applyComponents(current, bodyRecord.components, rules, issues);
    } else if (present[0] === 'updateDataModel') {
        applyDataModel(current, bodyRecord, issues);
    } else {
        current.deleted = true;
        current.components = {};
        current.data = {};
    }
    return { state: current, issues: issues };
}

/**
 * Reads an A2UI v0.9.1 (or `"v0.9"`) message into the v1.0 shape. The input is not changed: `checks`, `accessibility` and
 * `catalogId` of a component become `@checks`, `@accessibility` and `@catalogId`, `{ path }` becomes `{ "@path" }`,
 * `{ call, args }` becomes `{ "@call", args }`, a missing `value` of `updateDataModel` becomes a delete, and
 * `action.functionCall` is dropped with a Warning.
 *
 * @param {Object} message - The v0.9.1 message.
 * @param {GenerativeUIIssue[]} issues - Receives the warnings of the reader.
 * @param {string} surfaceId - The surface id, for the issues.
 * @returns {Object} A new message in the v1.0 shape.
 */
export function readV091(
    message: { [key: string]: Object }, issues?: GenerativeUIIssue[], surfaceId?: string
): { [key: string]: Object } {
    const found: GenerativeUIIssue[] = issues || [];
    const result: { [key: string]: Object } = {};
    for (const key of Object.keys(message)) {
        if (isForbiddenKey(key)) {
            continue;
        }
        const value: Object = readKey(message, key);
        if (key === 'createSurface' && isPlainObject(value)) {
            result[key as string] = readSurface091(value as { [key: string]: Object }, found, surfaceId || '');
        } else if (key === 'updateComponents' && isPlainObject(value)) {
            const body: { [key: string]: Object } = clone(value) as { [key: string]: Object };
            body.components = readComponents091(body.components, found, surfaceId || '');
            result[key as string] = body;
        } else if (key === 'updateDataModel' && isPlainObject(value)) {
            const body: { [key: string]: Object } = clone(value) as { [key: string]: Object };
            if (!('value' in body)) {
                body.value = null;
            }
            result[key as string] = readRefs091(body);
        } else {
            result[key as string] = clone(value);
        }
    }
    return result;
}

function readSurface091(body: { [key: string]: Object }, issues: GenerativeUIIssue[], surfaceId: string): Object {
    const copy: { [key: string]: Object } = clone(body) as { [key: string]: Object };
    if (copy.components !== undefined) {
        copy.components = readComponents091(copy.components, issues, surfaceId);
    }
    if (copy.dataModel !== undefined) {
        copy.dataModel = readRefs091(copy.dataModel);
    }
    return copy;
}

function readComponents091(components: Object, issues: GenerativeUIIssue[], surfaceId: string): Object {
    if (!Array.isArray(components)) {
        return components;
    }
    return (components as Object[]).map((item: Object): Object => {
        if (!isPlainObject(item)) {
            return item;
        }
        const source: { [key: string]: Object } = item as { [key: string]: Object };
        const copy: { [key: string]: Object } = {};
        for (const name of Object.keys(source)) {
            if (isForbiddenKey(name)) {
                continue;
            }
            const value: Object = name === 'checks' ? readChecks091(readKey(source, name)) : readRefs091(readKey(source, name));
            const target: string = name === 'checks' || name === 'accessibility' || name === 'catalogId' ? '@' + name : name;
            copy[target as string] = value;
        }
        const action: Object = copy.action;
        if (isPlainObject(action) && readKey(action, 'functionCall') !== undefined) {
            const kept: { [key: string]: Object } = {};
            for (const name of Object.keys(action as Object)) {
                if (name !== 'functionCall' && !isForbiddenKey(name)) {
                    kept[name as string] = readKey(action, name);
                }
            }
            copy.action = kept;
            issues.push(a2uiIssue('a2uiMessage', 'Warning', 'The action.functionCall of "' + String(copy.id) +
                '" is ignored; the control runs no functions.', surfaceId));
        }
        return copy;
    });
}

/**
 * Reads the checks of a v0.9.1 component. A check is either `{ call, args, message }` (a function call with a message) or
 * `{ condition, message }`; both become `{ condition: { '@call', args }, message }`.
 *
 * @param {Object} checks - The `checks` value.
 * @returns {Object} The checks in the v1.0 shape.
 */
function readChecks091(checks: Object): Object {
    if (!Array.isArray(checks)) {
        return readRefs091(checks);
    }
    return (checks as Object[]).map((entry: Object): Object => {
        if (!isPlainObject(entry)) {
            return entry;
        }
        const record: { [key: string]: Object } = entry as { [key: string]: Object };
        if (typeof record.call === 'string' && record.condition === undefined) {
            const condition: { [key: string]: Object } = { call: record.call };
            if (record.args !== undefined) {
                condition.args = record.args;
            }
            const check: { [key: string]: Object } = { condition: readRefs091(condition) };
            if (record.message !== undefined) {
                check.message = record.message;
            }
            return check;
        }
        return readRefs091(entry);
    });
}

function readRefs091(value: Object): Object {
    if (Array.isArray(value)) {
        return (value as Object[]).map(readRefs091);
    }
    if (!isPlainObject(value)) {
        return value;
    }
    const record: { [key: string]: Object } = value as { [key: string]: Object };
    const names: string[] = Object.keys(record).filter((name: string): boolean => !isForbiddenKey(name));
    if (names.length === 1 && names[0] === 'path' && typeof record.path === 'string') {
        return { '@path': record.path };
    }
    if (typeof record.call === 'string' && names.every((name: string): boolean => name === 'call' || name === 'args' || name === 'returnType')) {
        const call: { [key: string]: Object } = { '@call': record.call };
        if (record.args !== undefined) {
            call.args = readRefs091(record.args);
        }
        return call;
    }
    const copy: { [key: string]: Object } = {};
    for (const name of names) {
        copy[name as string] = readRefs091(readKey(record, name));
    }
    return copy;
}

/**
 * Replays A2UI messages from an empty surface.
 *
 * @param {Object[]} messages - The messages.
 * @param {GenerativeUIPolicy} policy - The policy.
 * @returns {Object} The final surface state and every issue.
 */
export function reduceA2ui(messages: Object[], policy?: GenerativeUIPolicy): { state: GenerativeUIA2uiState;
    issues: GenerativeUIIssue[] } {
    let state: GenerativeUIA2uiState = emptyA2uiState();
    const issues: GenerativeUIIssue[] = [];
    const list: Object[] = Array.isArray(messages) ? messages : [messages];
    for (let index: number = 0; index < list.length; index++) {
        const reduced: { state: GenerativeUIA2uiState; issues: GenerativeUIIssue[] } =
            fromA2ui(state, readAt(list, index), policy);
        state = reduced.state;
        pushAll(issues, reduced.issues);
    }
    return { state: state, issues: issues };
}

/**
 * Converts an A2UI surface into the internal element tree (REQ-PRIM-GENUI-027).
 *
 * @param {GenerativeUIA2uiState} state - The surface state.
 * @returns {GenerativeUITree} The element tree. Unsupported catalog types keep their A2UI type name.
 */
export function a2uiToTree(state: GenerativeUIA2uiState): GenerativeUITree {
    const tree: GenerativeUITree = { root: '', elements: {}, data: clone(state && state.data ? state.data : {}) };
    if (!state || state.deleted) {
        return tree;
    }
    const ids: string[] = Object.keys(state.components || {});
    for (let index: number = 0; index < ids.length; index++) {
        const id: string = readAt(ids, index);
        const mapped: GenerativeUIElement = mapA2uiComponent(readKey(state.components, id));
        if (mapped) {
            writeKey(tree.elements as { [name: string]: Object }, id, mapped);
        }
    }
    if (tree.elements.root) {
        tree.root = 'root';
    }
    return tree;
}

/**
 * Tells whether a name is a function of the A2UI protocol (a format function, a logic function or a validator).
 *
 * @param {string} name - The function name.
 * @returns {boolean} `true` for a protocol function.
 */
export function isA2uiFunction(name: string): boolean {
    return FUNCTIONS.indexOf(name) !== -1 || VALIDATORS.indexOf(name) !== -1;
}

/**
 * Evaluates one A2UI function or validator. Unknown names return `undefined` and an issue. Nothing here navigates or
 * evaluates payload code.
 *
 * @param {string} name - The function name.
 * @param {Object} args - The arguments. Bindings inside them are resolved first.
 * @param {Object} data - The data model.
 * @param {string} locale - The locale for `Intl`.
 * @returns {Object} The result and any issue.
 */
export function evalCall(name: string, args: Object, data?: Object, locale?: string): { value: Object;
    issue?: GenerativeUIIssue } {
    const resolved: Object = resolveBindingValue(args, data);
    const record: { [key: string]: Object } = isPlainObject(resolved) ? resolved as { [key: string]: Object } : {};
    if (VALIDATORS.indexOf(name) !== -1 && FUNCTIONS.indexOf(name) === -1) {
        return { value: evalValidator(name, record) };
    }
    if (name === 'and' || name === 'or' || name === 'not') {
        return { value: evalLogic(name, record) };
    }
    if (FUNCTIONS.indexOf(name) === -1) {
        return { value: undefined, issue: issue('function', 'Error', 'Unknown function "' + name + '".', undefined, name) };
    }
    if (name === 'formatString') {
        return { value: formatString(String(record.value === undefined ? '' : record.value), data) };
    }
    if (name === 'formatNumber') {
        return { value: formatIntlNumber(record.value, locale, {}) };
    }
    if (name === 'formatCurrency') {
        return { value: formatIntlNumber(record.value, locale, { style: 'currency', currency: String(record.currency || 'USD') }) };
    }
    if (name === 'formatDate') {
        return { value: formatIntlDate(record.value, locale) };
    }
    return { value: pluralize(record) };
}

/**
 * Evaluates an A2UI validator. An invalid regex fails the check and reports a `function` issue; it never throws.
 *
 * @param {string} name - The validator name.
 * @param {Object} args - The resolved arguments.
 * @returns {Object} Whether the check passes, and an issue for a bad regex.
 */
export function evalValidator(name: string, args: { [key: string]: Object }): { passed: boolean; issue?: GenerativeUIIssue } {
    const value: Object = args ? args.value : undefined;
    if (name === 'required') {
        return { passed: value !== undefined && value !== null && value !== '' };
    }
    if (name === 'email') {
        return { passed: typeof value === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value) };
    }
    if (name === 'numeric') {
        return { passed: typeof value === 'number' || (typeof value === 'string' && value !== '' && !isNaN(Number(value))) };
    }
    if (name === 'length') {
        const length: number = value === undefined || value === null ? 0 : String(value).length;
        const min: number = typeof args.min === 'number' ? args.min : 0;
        const max: number = typeof args.max === 'number' ? args.max : Infinity;
        return { passed: length >= min && length <= max };
    }
    if (name === 'regex') {
        return evalRegex(String(args.pattern === undefined ? '' : args.pattern), value);
    }
    if (name === 'and' || name === 'or' || name === 'not') {
        return { passed: !!evalLogic(name, args) };
    }
    return { passed: false, issue: issue('function', 'Error', 'Unknown validator "' + name + '".') };
}

/**
 * Parses the safe Markdown subset (REQ-PRIM-GENUI-030) into a node list. Raw HTML stays text.
 *
 * @param {string} text - The source, already cut to the string limit.
 * @returns {GenerativeUIMarkdownNode[]} The nodes.
 */
export function parseMarkdown(text: string): GenerativeUIMarkdownNode[] {
    const source: string = typeof text === 'string' ? text : '';
    const lines: string[] = source.split(/\r\n|\n|\r/);
    const nodes: GenerativeUIMarkdownNode[] = [];
    let paragraph: string[] = [];
    let list: GenerativeUIMarkdownNode = null;
    const flushParagraph: () => void = (): void => {
        if (paragraph.length) {
            nodes.push({ type: 'paragraph', children: parseInline(paragraph.join('\n')) });
            paragraph = [];
        }
    };
    const flushList: () => void = (): void => {
        if (list) {
            nodes.push(list);
            list = null;
        }
    };
    for (let index: number = 0; index < lines.length; index++) {
        const line: string = readAt(lines, index);
        const heading: RegExpMatchArray = /^(#{1,6})\s+(.*)$/.exec(line);
        const bullet: RegExpMatchArray = /^[-*]\s+(.*)$/.exec(line);
        const ordered: RegExpMatchArray = /^\d+\.\s+(.*)$/.exec(line);
        if (heading) {
            flushParagraph();
            flushList();
            nodes.push({ type: 'heading', level: heading[1].length, children: parseInline(heading[2]) });
        } else if (bullet || ordered) {
            flushParagraph();
            const isOrdered: boolean = !!ordered;
            if (!list || list.ordered !== isOrdered) {
                flushList();
                list = { type: 'list', ordered: isOrdered, children: [] };
            }
            list.children.push({ type: 'paragraph', children: parseInline((bullet || ordered)[1]) });
        } else if (!line.trim()) {
            flushParagraph();
            flushList();
        } else {
            flushList();
            paragraph.push(line);
        }
    }
    flushParagraph();
    flushList();
    return nodes;
}

/**
 * Validates props against a schema. Unknown props are dropped with a warning. Forbidden props and keys are rejected
 * before the schema check.
 *
 * @param {Object} props - The raw props.
 * @param {Object} schema - The prop schemas.
 * @param {GenerativeUILimitsModel} limits - The limits.
 * @param {boolean} allowDataImageUrls - Whether raster data URLs pass `image-url`.
 * @returns {Object} The kept props and the issues.
 */
export function validateProps(
    props: { [name: string]: Object }, schema: { [name: string]: GenerativeUIPropSchema },
    limits?: GenerativeUILimitsModel, allowDataImageUrls?: boolean
): { props: { [name: string]: Object }; issues: GenerativeUIIssue[] } {
    const resolved: GenerativeUILimitsModel = resolveLimits(limits);
    const issues: GenerativeUIIssue[] = [];
    const kept: { [name: string]: Object } = {};
    const source: { [name: string]: Object } = isPlainObject(props) ? props : {};
    const names: string[] = Object.keys(source);
    for (let index: number = 0; index < names.length; index++) {
        const name: string = readAt(names, index);
        if (isForbiddenKey(name)) {
            issues.push(issue('forbiddenKey', 'Error', 'The key "' + name + '" is not allowed.', undefined, name));
            continue;
        }
        if (isForbiddenProp(name)) {
            issues.push(issue('forbiddenProp', 'Error', 'The prop "' + name + '" is not allowed.', undefined, name));
            continue;
        }
        const rule: GenerativeUIPropSchema = schema ? readKey(schema, name) as GenerativeUIPropSchema : undefined;
        if (!rule) {
            issues.push(issue('schema', 'Warning', 'Unknown prop "' + name + '" was dropped.', undefined, name));
            continue;
        }
        if (rule.deprecated === true) {
            issues.push(issue('deprecated', 'Warning', 'The prop "' + name + '" is deprecated.', undefined, name));
        }
        const checked: { value?: Object; issues: GenerativeUIIssue[] } =
            checkValue(readKey(source, name), rule, resolved, allowDataImageUrls, name);
        pushAll(issues, checked.issues);
        if (checked.value !== undefined) {
            writeKey(kept, name, checked.value);
        }
    }
    const required: string[] = schema ? Object.keys(schema) : [];
    for (let index: number = 0; index < required.length; index++) {
        const requiredName: string = readAt(required, index) as string;
        const rule: GenerativeUIPropSchema = readKey(schema, requiredName) as GenerativeUIPropSchema;
        if (rule && rule.required && !rule.kind && readKey(kept, requiredName) === undefined) {
            issues.push(issue('requiredProp', 'Error', 'The prop "' + requiredName + '" is required.', undefined, requiredName));
        }
    }
    return { props: kept, issues: issues };
}

/**
 * Normalizes an element tree: forbidden keys, limits, cycles, the catalog, schemas, URLs and actions.
 *
 * @param {Object} tree - The raw `{ root, elements, data? }`.
 * @param {GenerativeUIPolicy} policy - The policy.
 * @returns {Object} The normalized tree and the issues.
 */
export function normalize(
    tree: { root?: string; elements?: { [id: string]: Object }; data?: Object },
    policy: GenerativeUIPolicy
): { tree: GenerativeUITree; issues: GenerativeUIIssue[] } {
    const rules: GenerativeUIPolicy = policy || emptyPolicy();
    const limits: GenerativeUILimitsModel = resolveLimits(rules.limits);
    const issues: GenerativeUIIssue[] = [];
    const resolver: (type: string, catalogId: string) => GenerativeUIResolved = rules.resolve ||
        ((): GenerativeUIResolved => null);
    const source: { [id: string]: Object } = tree && isPlainObject(tree.elements) ? tree.elements : {};
    const cleaned: { [id: string]: Object } = {};
    const ids: string[] = Object.keys(source);
    if (ids.length > limits.maxNodes) {
        issues.push(issue('limit', 'Error', 'The payload exceeds maxNodes (' + limits.maxNodes + ').'));
        return { tree: { root: '', elements: {}, data: {} }, issues: issues };
    }
    for (let index: number = 0; index < ids.length; index++) {
        const id: string = readAt(ids, index);
        writeKey(cleaned, id, dropForbidden(readKey(source, id), issues, '/elements/' + id));
    }
    const elements: { [id: string]: GenerativeUIElement } = {};
    for (let index: number = 0; index < ids.length; index++) {
        const id: string = readAt(ids, index);
        writeKey(elements as { [name: string]: Object }, id, normalizeElement(id, readKey(cleaned, id), rules, limits, resolver, rules.surfaceCatalogId || '', issues));
    }
    const root: string = tree && typeof tree.root === 'string' ? tree.root : '';
    const normalized: GenerativeUITree = { root: root, elements: elements, data: clone(tree && tree.data ? tree.data : {}) };
    if (root && !readKey(elements, root)) {
        issues.push(issue('missingRoot', 'Error', 'The root element "' + root + '" is missing.', root, '/root'));
    }
    if (root) {
        walkDepth(normalized, root, [], 1, limits, issues);
    }
    checkComposition(normalized, resolver, rules.surfaceCatalogId || '', issues);
    return { tree: normalized, issues: issues };
}

/**
 * Expands A2UI child templates (`children: { path, componentId }`) into concrete elements.
 *
 * @param {GenerativeUITree} tree - The tree. It is not mutated.
 * @param {Object} templates - Template descriptors keyed by the parent element id.
 * @param {GenerativeUILimitsModel} limits - The limits.
 * @returns {Object} The expanded tree and any issues.
 */
export function expandTemplates(tree: GenerativeUITree, templates: { [id: string]: { path: string; componentId: string;
    offset?: number } }, limits?: GenerativeUILimitsModel): { tree: GenerativeUITree; issues: GenerativeUIIssue[] } {
    const next: GenerativeUITree = {
        root: tree.root, elements: clone(tree.elements) as { [id: string]: GenerativeUIElement }, data: clone(tree.data)
    };
    const resolved: GenerativeUILimitsModel = resolveLimits(limits);
    const issues: GenerativeUIIssue[] = [];
    const parents: string[] = Object.keys(templates || {});
    for (let index: number = 0; index < parents.length; index++) {
        const parentId: string = readAt(parents, index);
        expandOne(next, parentId, readKey(templates, parentId) as { path: string; componentId: string; offset?: number }, resolved, issues);
    }
    return { tree: next, issues: issues };
}

function normalizeElement(
    id: string, raw: Object, policy: GenerativeUIPolicy, limits: GenerativeUILimitsModel,
    resolve: (type: string, catalogId: string) => GenerativeUIResolved, surfaceCatalog: string, issues: GenerativeUIIssue[]
): GenerativeUIElement {
    const record: { [key: string]: Object } = isPlainObject(raw) ? raw as { [key: string]: Object } : {};
    const type: string = typeof record.type === 'string' ? record.type : '';
    const element: GenerativeUIElement = { type: type, props: {} };
    if (Array.isArray(record.children)) {
        element.children = record.children.filter((child: Object): boolean => typeof child === 'string').slice(0, limits.maxChildren) as string[];
        if (record.children.length > limits.maxChildren) {
            issues.push(issue('truncated', 'Warning', 'Children of "' + id + '" were cut to maxChildren.', id));
        }
    }
    if (isPlainObject(record.template)) {
        element.template = record.template as { path: string; componentId: string };
    }
    if (typeof record.visible === 'boolean' || isBinding(record.visible)) {
        element.visible = record.visible as boolean | { $bind: string };
    }
    if (Array.isArray(record.checks)) {
        element.checks = record.checks as Object[];
    }
    if (isPlainObject(record.accessibility)) {
        element.accessibility = record.accessibility as { label?: string; description?: string };
    }
    const named: string = typeof record.namedCatalog === 'string' ? record.namedCatalog as string : '';
    if (named) {
        element.namedCatalog = named;
    }
    const found: GenerativeUIResolved = type ? resolve(type, named || surfaceCatalog) : null;
    if (!found) {
        // An unsupported node never renders a component; its props are kept (without forbidden names) for the unsupported template.
        const severity: 'Error' | 'Warning' = policy.validationMode === 'Strict' ? 'Error' : 'Warning';
        issues.push(issue('unknownComponent', severity, 'Unsupported component: ' + type, id));
        element.props = unsupportedProps(record.props);
        return element;
    }
    element.catalogId = found.catalogId;
    warnDeprecated(id, type, found, policy, issues);
    const checked: { props: { [name: string]: Object }; issues: GenerativeUIIssue[] } = validateProps(
        record.props as { [name: string]: Object }, found.schema, limits, policy.allowDataImageUrls);
    element.props = checked.props;
    for (let index: number = 0; index < checked.issues.length; index++) {
        const problem: GenerativeUIIssue = readAt(checked.issues, index) as GenerativeUIIssue;
        problem.nodeId = id;
        problem.path = '/elements/' + id + '/props/' + problem.path;
        if (problem.code === 'deprecated') {
            const key: string = found.catalogId + '\u0000' + type + '\u0000' + (problem.path || '').replace(/^.*\/props\//, '');
            if (policy.warned && policy.warned[key as string] === true) {
                continue;
            }
            if (policy.warned) {
                writeKey(policy.warned as { [name: string]: Object }, key, true);
            }
        }
        issues.push(problem);
    }
    if (isPlainObject(record.on)) {
        element.on = normalizeActions(id, type, record.on as { [name: string]: Object }, found.events, policy, issues);
    }
    return element;
}

function warnDeprecated(
    id: string, type: string, found: GenerativeUIResolved, policy: GenerativeUIPolicy, issues: GenerativeUIIssue[]
): void {
    if (found.component.deprecated !== true) {
        return;
    }
    const key: string = found.catalogId + '\u0000' + type;
    if (policy.warned && policy.warned[key as string] === true) {
        return;
    }
    if (policy.warned) {
        writeKey(policy.warned as { [name: string]: Object }, key, true);
    }
    issues.push(issue('deprecated', 'Warning', 'The component "' + type + '" is deprecated.', id));
}

function unsupportedProps(raw: Object): { [name: string]: Object } {
    const kept: { [name: string]: Object } = {};
    if (!isPlainObject(raw)) {
        return kept;
    }
    const names: string[] = Object.keys(raw as Object);
    for (let index: number = 0; index < names.length; index++) {
        const name: string = readAt(names, index);
        if (!isForbiddenKey(name) && !isForbiddenProp(name)) {
            writeKey(kept, name, clone(readKey(raw, name)));
        }
    }
    return kept;
}

function normalizeActions(
    id: string, type: string, on: { [name: string]: Object }, events: string[], policy: GenerativeUIPolicy,
    issues: GenerativeUIIssue[]
): { [eventName: string]: { action: string; params?: Object } } {
    const result: { [eventName: string]: { action: string; params?: Object } } = {};
    const names: string[] = Object.keys(on);
    for (let index: number = 0; index < names.length; index++) {
        const eventName: string = readAt(names, index);
        const bodyRaw: Object = readKey(on, eventName);
        const body: { [key: string]: Object } = isPlainObject(bodyRaw) ? bodyRaw as { [key: string]: Object } : {};
        if (events.indexOf(eventName) === -1) {
            issues.push(issue('unknownEvent', 'Warning', 'Unknown event "' + eventName + '" on ' + type + '.', id));
            continue;
        }
        const action: string = typeof body.action === 'string' ? body.action : '';
        if (policy.allowedActions.indexOf(action) === -1) {
            issues.push(issue('unknownAction', 'Warning', 'Action "' + action + '" is not allowed.', id));
        }
        writeKey(result as { [name: string]: Object }, eventName, { action: action, params: body.params as Object });
    }
    return result;
}

/**
 * Applies `allowedParents` and `allowedChildren` of the catalog components. A child that breaks a rule is taken out of its
 * parent, so it is not rendered, and the issue names it.
 *
 * @param {GenerativeUITree} tree - The normalized tree, changed in place.
 * @param {Function} resolve - Finds the component of a node.
 * @param {string} surfaceCatalog - The catalog of the surface.
 * @param {GenerativeUIIssue[]} issues - Receives the issues.
 * @returns {void}
 */
function checkComposition(
    tree: GenerativeUITree, resolve: (type: string, catalogId: string) => GenerativeUIResolved, surfaceCatalog: string,
    issues: GenerativeUIIssue[]
): void {
    const ids: string[] = Object.keys(tree.elements);
    for (let index: number = 0; index < ids.length; index++) {
        const parentId: string = readAt(ids, index);
        const parent: GenerativeUIElement = readKey(tree.elements, parentId) as GenerativeUIElement;
        if (!parent || !parent.children || !parent.type) {
            continue;
        }
        const parentRule: GenerativeUIResolved = resolve(parent.type, parent.namedCatalog || surfaceCatalog);
        parent.children = parent.children.filter((childId: string): boolean => {
            const child: GenerativeUIElement = readKey(tree.elements, childId) as GenerativeUIElement;
            const childRule: GenerativeUIResolved = child && child.type ? resolve(child.type, child.namedCatalog || surfaceCatalog) : null;
            const allowedChildren: string[] = parentRule ? parentRule.component.allowedChildren : undefined;
            if (allowedChildren && child && allowedChildren.indexOf(child.type) === -1) {
                issues.push(issue('unallowedChild', 'Error', '"' + child.type + '" may not be a child of "' + parent.type + '".', childId));
                return false;
            }
            if (childRule && childRule.component.allowedParents && childRule.component.allowedParents.indexOf(parent.type) === -1) {
                issues.push(issue('unallowedParent', 'Error', '"' + child.type + '" may not be a child of "' + parent.type + '".', childId));
                return false;
            }
            return true;
        });
    }
}

function walkDepth(
    tree: GenerativeUITree, id: string, path: string[], depth: number, limits: GenerativeUILimitsModel, issues: GenerativeUIIssue[]
): void {
    if (path.indexOf(id) !== -1) {
        issues.push(issue('cycle', 'Error', 'Element "' + id + '" is part of a cycle.', id));
        return;
    }
    if (depth > limits.maxDepth) {
        issues.push(issue('limit', 'Error', 'The payload exceeds maxDepth (' + limits.maxDepth + ').', id));
        return;
    }
    const element: GenerativeUIElement = readKey(tree.elements, id) as GenerativeUIElement;
    if (!element || !element.children) {
        return;
    }
    const nextPath: string[] = path.concat([id]);
    for (let index: number = 0; index < element.children.length; index++) {
        const childId: string = readAt(element.children, index) as string;
        walkDepth(tree, childId, nextPath, depth + 1, limits, issues);
    }
}

function checkValue(
    value: Object, rule: GenerativeUIPropSchema, limits: GenerativeUILimitsModel, allowDataImageUrls: boolean, path: string
): { value?: Object; issues: GenerativeUIIssue[] } {
    const issues: GenerativeUIIssue[] = [];
    if (isBinding(value)) {
        if (rule.bindable === false) {
            issues.push(issue('schema', 'Error', 'The prop "' + path + '" is not bindable.', undefined, path));
            return { issues: issues };
        }
        return { value: value, issues: issues };
    }
    if (isCall(value)) {
        return { value: value, issues: issues };
    }
    if (!matchesType(value, rule.type)) {
        issues.push(issue('schema', 'Error', 'The prop "' + path + '" must be a ' + rule.type + '.', undefined, path));
        return { issues: issues };
    }
    if (rule.type === 'object') {
        const nested: { props: { [name: string]: Object }; issues: GenerativeUIIssue[] } = validateProps(
            value as { [name: string]: Object }, rule.properties || {}, limits, allowDataImageUrls);
        pushAll(issues, nested.issues);
        return { value: nested.props, issues: issues };
    }
    if (rule.enum && rule.enum.indexOf(value as string) === -1) {
        issues.push(issue('schema', 'Error', 'The prop "' + path + '" must be one of ' + rule.enum.join(', ') + '.', undefined, path));
        return { issues: issues };
    }
    if (rule.type === 'number') {
        const numeric: number = value as number;
        if ((typeof rule.minimum === 'number' && numeric < rule.minimum) || (typeof rule.maximum === 'number' && numeric > rule.maximum)) {
            issues.push(issue('schema', 'Error', 'The prop "' + path + '" is outside its range.', undefined, path));
            return { issues: issues };
        }
    }
    if (rule.type === 'string') {
        return checkString(String(value), rule, limits, allowDataImageUrls, path);
    }
    if (rule.type === 'array' && Array.isArray(value)) {
        return checkArray(value as Object[], rule, limits, allowDataImageUrls, path);
    }
    return { value: value, issues: issues };
}

function checkArray(
    items: Object[], rule: GenerativeUIPropSchema, limits: GenerativeUILimitsModel, allowDataImageUrls: boolean, path: string
): { value?: Object; issues: GenerativeUIIssue[] } {
    const issues: GenerativeUIIssue[] = [];
    const kept: Object[] = [];
    const cap: number = limits.maxChildren;
    const capped: Object[] = items.slice(0, cap);
    if (items.length > cap) {
        issues.push(issue('truncated', 'Warning', 'The list "' + path + '" was cut to ' + 'maxChildren.',
                          undefined, path));
    }
    for (let index: number = 0; index < capped.length; index++) {
        if (!rule.items) {
            kept.push(readAt(capped, index));
            continue;
        }
        const itemPath: string = path + '/' + index;
        const checked: { value?: Object; issues: GenerativeUIIssue[] } =
            checkValue(readAt(capped, index), rule.items, limits, allowDataImageUrls, itemPath);
        pushAll(issues, checked.issues);
        if (checked.value !== undefined) {
            kept.push(checked.value);
        }
    }
    return { value: kept, issues: issues };
}

function checkString(
    value: string, rule: GenerativeUIPropSchema, limits: GenerativeUILimitsModel, allowDataImageUrls: boolean, path: string
): { value?: Object; issues: GenerativeUIIssue[] } {
    const issues: GenerativeUIIssue[] = [];
    let text: string = value;
    const max: number = typeof rule.maxLength === 'number' ? Math.min(rule.maxLength, limits.maxStringLength) : limits.maxStringLength;
    if (text.length > max) {
        text = text.slice(0, Math.max(0, max - 1)) + '…';
        issues.push(issue('truncated', 'Warning', 'The string "' + path + '" was cut to ' + max + ' characters.', undefined, path));
    }
    if (rule.format === 'url' || rule.format === 'image-url') {
        if (!isSafeUrl(text) && !(rule.format === 'image-url' && allowDataImageUrls && DATA_IMAGE.test(text))) {
            issues.push(issue('unsafeUrl', 'Error', 'The URL "' + path + '" is not allowed.', undefined, path));
            return { issues: issues };
        }
    }
    return { value: text, issues: issues };
}

function applyOnePatch(tree: GenerativeUITree, operation: GenerativeUIPatchOperation, limits: GenerativeUILimitsModel): string {
    if (!operation || (operation.op !== 'add' && operation.op !== 'replace' && operation.op !== 'remove') ||
        typeof operation.path !== 'string' || operation.path.charAt(0) !== '/') {
        return 'The patch operation is not valid.';
    }
    const segments: string[] = operation.path.split('/').slice(1).map(unescapePointer);
    if (segments.some(isForbiddenKey)) {
        return 'The patch path contains a forbidden segment.';
    }
    if (segments[0] === 'root' && segments.length === 1) {
        if (operation.op === 'remove') {
            tree.root = '';
        } else if (typeof operation.value === 'string') {
            tree.root = operation.value;
        } else {
            return 'The root must be a string.';
        }
        return '';
    }
    if (segments[0] === 'data') {
        if (segments.length === 1) {
            if (operation.op === 'remove') {
                tree.data = {};
            } else if (isPlainObject(operation.value)) {
                tree.data = clone(operation.value);
            } else {
                return 'The data model must be an object.';
            }
            return '';
        }
        const pointer: string = '/' + segments.slice(1).map(escapePointer).join('/');
        tree.data = setPointer(tree.data, pointer, operation.op === 'remove' ? undefined : operation.value);
        return '';
    }
    if (segments[0] !== 'elements' || !segments[1]) {
        return 'The patch path "' + operation.path + '" is not supported.';
    }
    return patchElement(tree, segments, operation, limits);
}

function patchElement(
    tree: GenerativeUITree, segments: string[], operation: GenerativeUIPatchOperation, limits: GenerativeUILimitsModel
): string {
    const id: string = segments[1];
    if (segments.length === 2) {
        if (operation.op === 'remove') {
            writeKey(tree.elements as { [name: string]: Object }, id, undefined);
            return '';
        }
        if (!isPlainObject(operation.value)) {
            return 'An element value must be an object.';
        }
        writeKey(tree.elements as { [name: string]: Object }, id, operation.value);
        return '';
    }
    const element: GenerativeUIElement = readKey(tree.elements, id) as GenerativeUIElement;
    if (!element) {
        return 'The element "' + id + '" does not exist.';
    }
    if (segments[2] === 'props' && segments.length === 4) {
        element.props = element.props || {};
        writeKey(element.props, segments[3], operation.op === 'remove' ? undefined : operation.value);
        return '';
    }
    if (segments[2] === 'children' && segments.length === 4) {
        element.children = element.children ? element.children.slice() : [];
        return patchChildren(element, segments[3], operation, limits);
    }
    return 'The patch path is not supported.';
}

function patchChildren(
    element: GenerativeUIElement, token: string, operation: GenerativeUIPatchOperation, limits: GenerativeUILimitsModel
): string {
    const children: string[] = element.children;
    if (token !== undefined && token === '-') {
        if (operation.op === 'remove' || typeof operation.value !== 'string') {
            return 'A child value must be an element id.';
        }
        if (children.length >= limits.maxChildren) {
            return 'The element already has maxChildren children.';
        }
        children.push(operation.value);
        return '';
    }
    const index: number = Number(token);
    if (!isFinite(index) || index < 0 || String(index) !== token) {
        return 'The child index is not valid.';
    }
    if (operation.op === 'remove') {
        if (index >= children.length) {
            return 'The child index is outside the list.';
        }
        children.splice(index, 1);
        return '';
    }
    if (typeof operation.value !== 'string') {
        return 'A child value must be an element id.';
    }
    if (operation.op === 'add') {
        children.splice(index, 0, operation.value);
    } else if (index >= children.length) {
        return 'The child index is outside the list.';
    } else {
        writeKey(children as unknown as { [name: string]: Object }, String(index), operation.value);
    }
    return '';
}

function applyCreateSurface(
    state: GenerativeUIA2uiState, body: { [key: string]: Object }, policy: GenerativeUIPolicy, issues: GenerativeUIIssue[],
    version: string
): void {
    const surfaceId: string = typeof body.surfaceId === 'string' ? body.surfaceId : '';
    if (!surfaceId) {
        issues.push(a2uiIssue('a2uiMessage', 'Error', 'createSurface requires surfaceId.', state.surfaceId));
        return;
    }
    if (policy.a2uiSurfaceId && surfaceId !== policy.a2uiSurfaceId) {
        return;
    }
    if (!policy.a2uiSurfaceId && state.surfaceId && surfaceId !== state.surfaceId) {
        return;
    }
    if (state.surfaceId === surfaceId && state.version && state.version !== version) {
        issues.push(a2uiIssue('a2uiVersion', 'Error', 'The surface "' + surfaceId + '" is A2UI v' + state.version +
            '; a message of v' + version + ' was ignored.', surfaceId));
        return;
    }
    if (version === '0.9.1' && state.surfaceId === surfaceId && !state.deleted) {
        issues.push(a2uiIssue('a2uiMessage', 'Error', 'The surface "' + surfaceId + '" already exists.', surfaceId));
        return;
    }
    if (body.theme !== undefined) {
        if (version === '1.0') {
            issues.push(a2uiIssue('a2uiMessage', 'Error', 'A2UI v1.0 createSurface no longer accepts theme.', surfaceId));
            return;
        }
        issues.push(a2uiIssue('a2uiMessage', 'Warning', 'The theme of createSurface is ignored; the control applies no style from it.', surfaceId));
    }
    const catalogId: string = typeof body.catalogId === 'string' ? body.catalogId : '';
    if (!catalogId) {
        issues.push(a2uiIssue('a2uiMessage', 'Error', 'createSurface requires catalogId.', surfaceId));
        return;
    }
    if (!catalogAccepted(catalogId, policy, version)) {
        issues.push(a2uiIssue('catalog', 'Error', 'The catalog "' + catalogId + '" is not accepted for A2UI v' + version + '.', surfaceId));
        return;
    }
    state.surfaceId = surfaceId;
    state.catalogId = catalogId;
    state.version = version;
    state.sendDataModel = body.sendDataModel === true;
    state.deleted = false;
    state.components = {};
    state.data = {};
    if (body.components !== undefined) {
        applyComponents(state, body.components, policy, issues);
    }
    if (body.dataModel !== undefined) {
        state.data = clone(body.dataModel);
    }
}

function applyComponents(
    state: GenerativeUIA2uiState, components: Object, policy: GenerativeUIPolicy, issues: GenerativeUIIssue[]
): void {
    if (!Array.isArray(components)) {
        issues.push(a2uiIssue('a2uiMessage', 'Error', 'updateComponents requires a components array.', state.surfaceId));
        return;
    }
    for (let index: number = 0; index < components.length; index++) {
        const component: { [key: string]: Object } = readAt(components, index) as { [key: string]: Object };
        if (!isPlainObject(component) || typeof component.id !== 'string' || typeof component.component !== 'string') {
            issues.push(a2uiIssue('a2uiMessage', 'Error', 'A component needs an id and a component name.', state.surfaceId));
            continue;
        }
        const catalogId: string = typeof component['@catalogId'] === 'string' ? component['@catalogId'] as string : '';
        if (catalogId && !catalogAccepted(catalogId, policy, state.version)) {
            const catalogPath: string = '/components/' + component.id;
            issues.push(a2uiIssue('catalog', 'Error', 'The catalog "' + catalogId + '" is not accepted.', state.surfaceId, catalogPath));
            continue;
        }
        writeKey(state.components, component.id as string, dropForbidden(component, issues, '/components/' + String(component.id)));
    }
}

function applyDataModel(state: GenerativeUIA2uiState, body: { [key: string]: Object }, issues: GenerativeUIIssue[]): void {
    if (!('value' in body)) {
        issues.push(a2uiIssue('a2uiMessage', 'Error', 'updateDataModel requires value.', state.surfaceId));
        return;
    }
    const path: string = typeof body.path === 'string' && body.path ? body.path : '/';
    if (body.value === null) {
        state.data = deletePointer(state.data, path);
        return;
    }
    state.data = setPointer(state.data, path === '/' ? '' : path, body.value);
}

function acceptsSurface(
    state: GenerativeUIA2uiState, body: { [key: string]: Object }, policy: GenerativeUIPolicy,
    issues: GenerativeUIIssue[], requiresSurface: boolean
): boolean {
    const surfaceId: string = typeof body.surfaceId === 'string' ? body.surfaceId : '';
    if (!surfaceId) {
        issues.push(a2uiIssue('a2uiMessage', 'Error', 'The message requires surfaceId.', state.surfaceId));
        return false;
    }
    const owned: string = policy.a2uiSurfaceId || state.surfaceId;
    if (owned && surfaceId !== owned) {
        return false;
    }
    if (requiresSurface && !state.surfaceId) {
        issues.push(a2uiIssue('a2uiMessage', 'Error', 'The message arrived before createSurface.', surfaceId));
        return false;
    }
    return true;
}

function mapA2uiComponent(raw: Object): GenerativeUIElement {
    const record: { [key: string]: Object } = isPlainObject(raw) ? raw as { [key: string]: Object } : {};
    const component: string = String(record.component || '');
    const element: GenerativeUIElement = { type: component, props: translateProps(record) };
    const named: Object = readKey(record, '@catalogId');
    if (typeof named === 'string' && named) {
        element.namedCatalog = named as string;
    }
    if (isPlainObject(record.children) && typeof readKey(record.children, 'path') === 'string' &&
        typeof readKey(record.children, 'componentId') === 'string') {
        element.template = { path: readKey(record.children, 'path') as string, componentId: readKey(record.children, 'componentId') as string };
        element.children = [];
    } else if (Array.isArray(record.children)) {
        element.children = (record.children as Object[]).filter((child: Object): boolean => typeof child === 'string') as string[];
    } else if (typeof record.child === 'string') {
        element.children = [record.child as string];
    }
    const action: { [key: string]: Object } = isPlainObject(record.action) ? record.action as { [key: string]: Object } : null;
    const event: { [key: string]: Object } = action && isPlainObject(action.event) ? action.event as { [key: string]: Object } : null;
    if (event && typeof event.name === 'string') {
        element.on = { press: { action: event.name as string, params: translateValue(event.context) as Object } };
    }
    if (Array.isArray(readKey(record, '@checks'))) {
        element.checks = translateValue(readKey(record, '@checks')) as Object[];
    }
    const accessibilityRaw: Object = readKey(record, '@accessibility');
    const accessibility: { [key: string]: Object } = isPlainObject(accessibilityRaw) ?
        accessibilityRaw as { [key: string]: Object } : null;
    if (accessibility) {
        element.accessibility = {};
        if (typeof accessibility.label === 'string') {
            element.accessibility.label = accessibility.label;
        }
        if (typeof accessibility.description === 'string') {
            element.accessibility.description = accessibility.description;
        }
    }
    return element;
}

function translateProps(record: { [key: string]: Object }): { [name: string]: Object } {
    const props: { [name: string]: Object } = {};
    const names: string[] = Object.keys(record);
    for (let index: number = 0; index < names.length; index++) {
        const name: string = readAt(names, index);
        if (A2UI_NODE_KEYS.indexOf(name) === -1 && name.charAt(0) !== '@') {
            writeKey(props, name, translateValue(readKey(record, name)));
        }
    }
    return props;
}

function translateValue(value: Object): Object {
    if (Array.isArray(value)) {
        return (value as Object[]).map(translateValue);
    }
    if (!isPlainObject(value)) {
        return value;
    }
    const record: { [key: string]: Object } = value as { [key: string]: Object };
    if (typeof readKey(record, '@path') === 'string') {
        return { $bind: readKey(record, '@path') };
    }
    if (typeof readKey(record, '@call') === 'string') {
        const call: { [key: string]: Object } = {};
        call['@call'] = readKey(record, '@call');
        call.args = translateValue(readKey(record, 'args'));
        return call;
    }
    const copy: { [key: string]: Object } = {};
    const names: string[] = Object.keys(record);
    for (let index: number = 0; index < names.length; index++) {
        const name: string = readAt(names, index);
        writeKey(copy, name, translateValue(readKey(record, name)));
    }
    return copy;
}

function expandOne(
    tree: GenerativeUITree, parentId: string, template: { path: string; componentId: string; offset?: number },
    limits: GenerativeUILimitsModel, issues: GenerativeUIIssue[]
): void {
    const items: Object = resolvePointer(tree.data, template.path);
    if (!Array.isArray(items)) {
        issues.push(issue('binding', 'Warning', 'The template path "' + template.path + '" is not an array.', parentId, template.path));
        return;
    }
    const parent: GenerativeUIElement = readKey(tree.elements, parentId) as GenerativeUIElement;
    if (!parent) {
        return;
    }
    parent.children = [];
    const offset: number = typeof template.offset === 'number' ? template.offset : 0;
    for (let index: number = 0; index < (items as Object[]).length && parent.children.length < limits.maxChildren; index++) {
        if (!readKey(tree.elements, template.componentId)) {
            issues.push(issue('binding', 'Warning', 'The template component "' + template.componentId + '" is missing.', parentId));
            return;
        }
        const context: TemplateContext = { path: template.path, index: index, offset: offset, limits: limits, issues: issues, seen: [] };
        const cloneId: string = cloneTemplate(tree, template.componentId, context);
        if (!cloneId) {
            return;
        }
        parent.children.push(cloneId);
    }
}

/**
 * Clones a template component and every descendant, suffixing each id with `:<index>`, so each item gets its own subtree
 * and every relative pointer resolves against that item.
 *
 * @param {GenerativeUITree} tree - The tree, changed in place.
 * @param {string} id - The component to clone.
 * @param {Object} context - The item path, index, offset, limits, issues and the ids on the current path.
 * @returns {string} The clone id, or an empty string when the limit stopped the expansion.
 */
function cloneTemplate(tree: GenerativeUITree, id: string, context: TemplateContext): string {
    const source: GenerativeUIElement = readKey(tree.elements, id) as GenerativeUIElement;
    if (!source || context.seen.indexOf(id) !== -1) {
        return id;
    }
    if (Object.keys(tree.elements).length >= context.limits.maxNodes) {
        context.issues.push(issue('limit', 'Error', 'Template expansion exceeds maxNodes.', id));
        return '';
    }
    const cloneId: string = id + ':' + context.index;
    const copy: GenerativeUIElement = retarget(source, context.path, context.index, context.offset);
    writeKey(tree.elements as { [name: string]: Object }, cloneId, copy);
    if (source.children) {
        const seen: string[] = context.seen.concat(id);
        copy.children = [];
        for (const childId of source.children) {
            const childClone: string = cloneTemplate(tree, childId, { ...context, seen: seen });
            if (childClone) {
                copy.children.push(childClone);
            }
        }
    }
    return cloneId;
}

function retarget(source: GenerativeUIElement, path: string, index: number, offset: number): GenerativeUIElement {
    const copy: GenerativeUIElement = clone(source) as GenerativeUIElement;
    copy.props = retargetValue(copy.props, path, index, offset) as { [name: string]: Object };
    if (copy.on) {
        copy.on = retargetValue(copy.on, path, index, offset) as { [eventName: string]: { action: string; params?: Object } };
    }
    if (copy.checks) {
        copy.checks = retargetValue(copy.checks, path, index, offset) as Object[];
    }
    if (copy.visible && typeof copy.visible === 'object') {
        copy.visible = retargetValue(copy.visible, path, index, offset) as { $bind: string };
    }
    return copy;
}

function retargetValue(value: Object, path: string, index: number, offset: number): Object {
    if (Array.isArray(value)) {
        return (value as Object[]).map((item: Object): Object => retargetValue(item, path, index, offset));
    }
    if (!isPlainObject(value)) {
        return value;
    }
    const record: { [key: string]: Object } = value as { [key: string]: Object };
    if (typeof record.$bind === 'string' && (record.$bind as string).charAt(0) !== '/') {
        return { $bind: path.replace(/\/$/, '') + '/' + index + '/' + record.$bind };
    }
    if (readKey(record, '@index') === true) {
        return index + offset;
    }
    const copy: { [key: string]: Object } = {};
    const names: string[] = Object.keys(record);
    for (let nameIndex: number = 0; nameIndex < names.length; nameIndex++) {
        const name: string = readAt(names, nameIndex);
        writeKey(copy, name, retargetValue(readKey(record, name), path, index, offset));
    }
    return copy;
}

function resolveBindingValue(value: Object, data: Object): Object {
    if (isBinding(value)) {
        return resolvePointer(data, (value as { $bind: string }).$bind);
    }
    if (Array.isArray(value)) {
        return (value as Object[]).map((item: Object): Object => resolveBindingValue(item, data));
    }
    if (!isPlainObject(value)) {
        return value;
    }
    const copy: { [key: string]: Object } = {};
    const names: string[] = Object.keys(value as Object);
    for (let index: number = 0; index < names.length; index++) {
        const name: string = readAt(names, index);
        writeKey(copy, name, resolveBindingValue(readKey(value, name), data));
    }
    return copy;
}

function evalRegex(pattern: string, value: Object): { passed: boolean; issue?: GenerativeUIIssue } {
    if (pattern.length > 200) {
        return { passed: false, issue: issue('function', 'Error', 'The regex pattern exceeds 200 characters.') };
    }
    if (/\([^)]*[+*][^)]*\)\s*[+*{]/.test(pattern)) {
        // A group with a quantifier that is itself repeated can backtrack catastrophically.
        return { passed: false, issue: issue('function', 'Error', 'The regex pattern repeats a repeated group and is refused.') };
    }
    try {
        // eslint-disable-next-line security/detect-non-literal-regexp -- pattern is length-capped and the constructor is inside try/catch
        const expression: RegExp = new RegExp(pattern);
        return { passed: expression.test(String(value === undefined ? '' : value).slice(0, MAX_REGEX_INPUT)) };
    } catch (error) {
        return { passed: false, issue: issue('function', 'Error', 'The regex pattern is not valid.') };
    }
}

function formatString(template: string, data: Object): string {
    return template.replace(POINTER_TOKEN, (match: string, pointer: string): string => {
        const value: Object = resolvePointer(data, pointer);
        return value === undefined || value === null ? '' : String(value);
    });
}

function formatIntlNumber(value: Object, locale: string, options: Intl.NumberFormatOptions): string {
    const numeric: number = typeof value === 'number' ? value : Number(value);
    if (!isFinite(numeric)) {
        return '';
    }
    try {
        return new Intl.NumberFormat(locale || undefined, options).format(numeric);
    } catch (error) {
        return String(numeric);
    }
}

function formatIntlDate(value: Object, locale: string): string {
    const date: Date = value instanceof Date ? value : new Date(String(value === undefined ? '' : value));
    if (isNaN(date.getTime())) {
        return '';
    }
    try {
        return new Intl.DateTimeFormat(locale || undefined, { year: 'numeric', month: 'short', day: 'numeric',
            hour: 'numeric', minute: '2-digit' }).format(date);
    } catch (error) {
        return date.toISOString();
    }
}

function pluralize(args: { [key: string]: Object }): string {
    const count: number = typeof args.value === 'number' ? args.value : Number(args.value);
    if (!isFinite(count)) {
        return '';
    }
    return String(count === 1 ? (args.one === undefined ? '' : args.one) : (args.other === undefined ? '' : args.other));
}

function evalLogic(name: string, args: { [key: string]: Object }): Object {
    const values: Object[] = Array.isArray(args.values) ? args.values as Object[] : [];
    if (name === 'not') {
        return !args.value;
    }
    if (name === 'and') {
        return values.every((value: Object): boolean => !!value);
    }
    return values.some((value: Object): boolean => !!value);
}

function parseInline(text: string): GenerativeUIMarkdownNode[] {
    const nodes: GenerativeUIMarkdownNode[] = [];
    const pattern: RegExp = /\[([^\]\n]+)\]\(([^)\s]+)\)|\*\*([^*\n]+)\*\*|\*([^*\n]+)\*|`([^`\n]+)`/g;
    let cursor: number = 0;
    let match: RegExpExecArray = pattern.exec(text);
    while (match) {
        if (match[1] !== undefined && match.index > 0 && text.charAt(match.index - 1) === '!') {
            // An image stays literal text, including its `!`.
            nodes.push({ type: 'text', text: text.slice(cursor, match.index + match[0].length) });
            cursor = match.index + match[0].length;
            match = pattern.exec(text);
            continue;
        }
        if (match.index > cursor) {
            nodes.push({ type: 'text', text: text.slice(cursor, match.index) });
        }
        if (match[1] !== undefined) {
            const link: GenerativeUIMarkdownNode = { type: 'link', text: match[1] };
            if (isSafeUrl(match[2])) {
                link.url = match[2];
            }
            nodes.push(link);
        } else if (match[3] !== undefined) {
            nodes.push({ type: 'strong', text: match[3] });
        } else if (match[4] !== undefined) {
            nodes.push({ type: 'em', text: match[4] });
        } else {
            nodes.push({ type: 'code', text: match[5] });
        }
        cursor = match.index + match[0].length;
        match = pattern.exec(text);
    }
    if (cursor < text.length) {
        nodes.push({ type: 'text', text: text.slice(cursor) });
    }
    return nodes;
}

function checkA2uiVersion(
    record: { [key: string]: Object }, policy: GenerativeUIPolicy
): { version: string; issue: GenerativeUIIssue } {
    const accepted: string = policy.a2uiVersions.map((entry: string): string => 'v' + entry).join(' and ');
    if (hasAnyKey(record, A2UI_LEGACY_KEYS)) {
        return { version: '', issue: issue('a2uiVersion', 'Error', 'A2UI v0.8 was detected. Only ' + accepted + ' is supported.') };
    }
    const raw: Object = readKey(record, 'version');
    const version: string = typeof raw === 'string' ? normalizeVersion(raw as string, true) : '';
    if (!version || policy.a2uiVersions.indexOf(version) === -1) {
        const found: string = typeof raw === 'string' ? raw as string : 'none';
        return { version: '', issue: issue('a2uiVersion', 'Error', 'A2UI version "' + found + '" was detected. Only ' + accepted + ' is supported.') };
    }
    return { version: version, issue: null };
}

function catalogAccepted(catalogId: string, policy: GenerativeUIPolicy, version: string): boolean {
    if (policy.a2uiCatalogIds && policy.a2uiCatalogIds.length && policy.a2uiCatalogIds.indexOf(catalogId) === -1) {
        return false;
    }
    const versions: Object = readKey(policy.catalogs || {}, catalogId);
    return Array.isArray(versions) && (!version || (versions as string[]).indexOf(version) !== -1);
}

/**
 * Maps an issue to its A2UI v1.0 error object (REQ-PRIM-GENUI-029).
 *
 * @param {GenerativeUIIssue} item - The issue.
 * @param {string} surfaceId - The surface id, when known.
 * @returns {GenerativeUIA2uiError} The error with its v1.0 code.
 */
export function a2uiErrorFor(item: GenerativeUIIssue, surfaceId: string): GenerativeUIA2uiError {
    return toA2uiError(item, surfaceId);
}

function toA2uiError(item: GenerativeUIIssue, surfaceId: string): GenerativeUIA2uiError {
    const codes: { [code: string]: GenerativeUIA2uiError['code'] } = {
        cycle: 'INTEGRITY_ERROR', missingRoot: 'INTEGRITY_ERROR', function: 'INVALID_FUNCTION_CALL',
        binding: 'EXPRESSION_ERROR', render: 'EXECUTION_ERROR', unallowedParent: 'UNALLOWED_PARENT',
        unallowedChild: 'UNALLOWED_CHILD'
    };
    return { code: codes[item.code] || 'VALIDATION_FAILED', surfaceId: surfaceId || undefined, path: item.path,
        message: item.message };
}

function a2uiIssue(
    code: GenerativeUIIssue['code'], severity: 'Error' | 'Warning', message: string, surfaceId: string, path?: string
): GenerativeUIIssue {
    const item: GenerativeUIIssue = issue(code, severity, message, undefined, path);
    item.a2uiError = toA2uiError(item, surfaceId);
    return item;
}

function dropForbidden(value: Object, issues: GenerativeUIIssue[], path: string): Object {
    if (Array.isArray(value)) {
        return (value as Object[]).map((item: Object, index: number): Object => dropForbidden(item, issues, path + '/' + index));
    }
    if (!isPlainObject(value)) {
        return value;
    }
    const copy: { [key: string]: Object } = {};
    const names: string[] = Object.keys(value as Object);
    for (let index: number = 0; index < names.length; index++) {
        if (isForbiddenKey(readAt(names, index))) {
            const keyPath: string = path + '/' + readAt(names, index);
            issues.push(issue('forbiddenKey', 'Error', 'The key "' + readAt(names, index) + '" is not allowed.', undefined, keyPath));
            continue;
        }
        const name: string = readAt(names, index);
        writeKey(copy, name, dropForbidden(readKey(value, name), issues, path + '/' + name));
    }
    return copy;
}

function writePointer(target: Object, segments: string[], value: Object): Object {
    if (!segments.length) {
        return value === undefined ? {} : clone(value);
    }
    const current: { [key: string]: Object } = isPlainObject(target) || Array.isArray(target) ?
        target as { [key: string]: Object } : {};
    const key: string = segments[0];
    if (Array.isArray(current)) {
        return writeIndex(current as unknown as Object[], key, segments.slice(1), value);
    }
    if (segments.length === 1) {
        writeKey(current, key, value === undefined ? undefined : clone(value));
        return current;
    }
    const child: Object = readKey(current, key);
    writeKey(current, key, writePointer(child === undefined ? {} : child, segments.slice(1), value));
    return current;
}

/**
 * Writes into an array. Only a canonical index up to the length is accepted (an append), so `length`, negative and sparse
 * indexes can neither throw nor grow the array without bound. A delete removes the item.
 *
 * @param {Object[]} list - The array, changed in place (the caller works on a copy).
 * @param {string} key - The path segment.
 * @param {string[]} rest - The remaining segments.
 * @param {Object} value - The value to set, or `undefined` to delete.
 * @returns {Object} The array.
 */
function writeIndex(list: Object[], key: string, rest: string[], value: Object): Object {
    if (!CANONICAL_INDEX.test(key) || Number(key) > list.length || (Number(key) === list.length && value === undefined)) {
        return list;
    }
    const index: number = Number(key);
    if (rest.length) {
        // eslint-disable-next-line security/detect-object-injection -- index is a canonical non-negative integer within the length
        const child: Object = list[index];
        const written: Object = writePointer(child === undefined ? {} : child, rest, value);
        list.splice(index, 1, written);
    } else if (value === undefined) {
        list.splice(index, 1);
    } else {
        list.splice(index, 1, clone(value));
    }
    return list;
}

function deletePointer(data: Object, pointer: string): Object {
    if (!pointer || pointer === '/') {
        return {};
    }
    return setPointer(data, pointer, undefined);
}

function emptyA2uiState(): GenerativeUIA2uiState {
    return { surfaceId: '', sendDataModel: false, catalogId: '', version: '', components: {}, data: {}, deleted: false };
}

function cloneState(state: GenerativeUIA2uiState): GenerativeUIA2uiState {
    const source: GenerativeUIA2uiState = state || emptyA2uiState();
    return { surfaceId: source.surfaceId, sendDataModel: source.sendDataModel, catalogId: source.catalogId, version: source.version,
        components: clone(source.components || {}) as { [id: string]: Object }, data: clone(source.data || {}),
        deleted: source.deleted };
}

function emptyPolicy(): GenerativeUIPolicy {
    return { allowedActions: [], validationMode: 'Lenient', limits: resolveLimits(), allowDataImageUrls: false,
        a2uiCatalogIds: [], a2uiVersions: A2UI_SUPPORTED_VERSIONS.slice(), catalogs: {}, a2uiSurfaceId: '' };
}

function issue(
    code: GenerativeUIIssue['code'], severity: 'Error' | 'Warning', message: string, nodeId?: string, path?: string
): GenerativeUIIssue {
    const item: GenerativeUIIssue = { code: code, severity: severity, message: message };
    if (nodeId) {
        item.nodeId = nodeId;
    }
    if (path) {
        item.path = path;
    }
    return item;
}

function pushAll<T>(target: T[], source: T[]): void {
    for (let index: number = 0; index < source.length; index++) {
        const item: T = readAt(source, index);
        target.push(item);
    }
}

function numberOr(value: number, fallback: number): number {
    return typeof value === 'number' && isFinite(value) && value >= 0 ? value : fallback;
}

/**
 * Reads one array slot. Counted indexes are confined here so the security lint rule has one place to review.
 *
 * @param {Object[]} list - The array.
 * @param {number} index - The counted index.
 * @returns {Object} The value at that index.
 */
function readAt<T>(list: T[], index: number): T {
    // eslint-disable-next-line security/detect-object-injection -- index is a counted loop variable over an array length
    return list[index];
}

function readKey(record: Object, key: string): Object {
    if (!isPlainObject(record) && !Array.isArray(record)) {
        return undefined;
    }
    if (isForbiddenKey(key) || !Object.prototype.hasOwnProperty.call(record, key)) {
        return undefined;
    }
    // eslint-disable-next-line security/detect-object-injection -- key is an own property and not a forbidden prototype key
    return (record as { [name: string]: Object })[key];
}

/**
 * Writes one own property. A forbidden key is refused.
 *
 * @param {Object} record - The record.
 * @param {string} key - The key.
 * @param {Object} value - The value. `undefined` deletes the key.
 * @returns {void}
 */
function writeKey(record: { [name: string]: Object }, key: string, value: Object): void {
    if (isForbiddenKey(key) || !record) {
        return;
    }
    if (value === undefined) {
        // eslint-disable-next-line security/detect-object-injection -- key is checked against the forbidden-key list
        delete record[key];
        return;
    }
    // eslint-disable-next-line security/detect-object-injection -- key is checked against the forbidden-key list
    record[key] = value;
}

function matchesType(value: Object, type: GenerativeUIPropSchema['type']): boolean {
    if (type === 'any') {
        return true;
    }
    if (type === 'string') {
        return typeof value === 'string';
    }
    if (type === 'number') {
        return typeof value === 'number' && isFinite(value as number);
    }
    if (type === 'boolean') {
        return typeof value === 'boolean';
    }
    if (type === 'array') {
        return Array.isArray(value);
    }
    return isPlainObject(value);
}

function isPlainObject(value: Object): boolean {
    if (value === null || typeof value !== 'object' || Array.isArray(value)) {
        return false;
    }
    const prototype: Object = Object.getPrototypeOf(value);
    return prototype === Object.prototype || prototype === null;
}

function isForbiddenKey(key: string): boolean {
    return FORBIDDEN_KEYS.indexOf(key) !== -1;
}

function isForbiddenProp(name: string): boolean {
    const lower: string = name.toLowerCase();
    return FORBIDDEN_PROPS.indexOf(lower) !== -1 || lower.slice(0, 2) === 'on';
}

function isBinding(value: Object): boolean {
    return isPlainObject(value) && typeof (value as { $bind?: Object }).$bind === 'string' &&
        Object.keys(value as Object).length === 1;
}

function isCall(value: Object): boolean {
    return isPlainObject(value) && typeof (value as { '@call'?: Object })['@call'] === 'string';
}

function hasAnyKey(record: { [key: string]: Object }, keys: string[]): boolean {
    return keys.some((key: string): boolean => readKey(record, key) !== undefined);
}

function escapePointer(segment: string): string {
    return segment.replace(/~/g, '~0').replace(/\//g, '~1');
}

function exceedsDepth(value: Object, limit: number): boolean {
    let level: Object[] = [value];
    for (let depth: number = 0; level.length; depth++) {
        if (depth > limit) {
            return true;
        }
        const next: Object[] = [];
        for (const item of level) {
            if (item && typeof item === 'object') {
                for (const name of Object.keys(item)) {
                    // eslint-disable-next-line security/detect-object-injection -- name comes from Object.keys of the item itself
                    next.push((item as { [key: string]: Object })[name]);
                }
            }
        }
        level = next;
    }
    return false;
}

function unescapePointer(segment: string): string {
    return segment.replace(/~1/g, '/').replace(/~0/g, '~');
}

function clone(value: Object): Object {
    if (Array.isArray(value)) {
        return (value as Object[]).map(clone);
    }
    if (!isPlainObject(value)) {
        return value;
    }
    const copy: { [key: string]: Object } = {};
    const names: string[] = Object.keys(value as Object);
    for (let index: number = 0; index < names.length; index++) {
        const name: string = readAt(names, index);
        writeKey(copy, name, clone(readKey(value, name)));
    }
    return copy;
}
