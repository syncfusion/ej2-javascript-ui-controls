import { PMDOMParser, PMNodeType, PMSchema } from '../../pm-guard';

/**
 * Block-container normalization of HTML before it is parsed by the schema.
 *
 * Generic structural wrappers (`div`, `section`, `article`, ... and custom wrappers
 * that hold block content) become `blockContainer` nodes, so pasted and loaded HTML
 * keeps its structure. The pass works in place on a parsed DOM (no string round trip),
 * runs in linear time, and gives schema parse rules precedence: an element that a
 * schema node rule matches (a callout, a collapsible, a custom node such as
 * `div.e-note`) is never rewritten.
 *
 * Rules (paste fidelity specification R1-R12):
 * - R1 An element matched by a schema node rule is left untouched; its descendants are normalized.
 * - R2 A wrapper with inline-only content becomes a container holding one paragraph.
 * - R3 A wrapper with block content becomes a container that keeps the blocks.
 * - R4 Mixed content: each run of inline nodes becomes one paragraph.
 * - R5 The wrapper's `style`, `dir` and `lang` stay on the container.
 * - R6 A wrapper inside a textblock (paragraph, heading, code block) or inline element is unwrapped.
 * - R7 A wrapper in a slot where a container is not valid (first child of a list item,
 *      collapsible header) becomes a paragraph (inline content) or is unwrapped (blocks).
 * - R8 Nested wrappers are normalized at every level.
 * - R9 An empty wrapper is removed.
 * - R10 A wrapper holding only line breaks becomes a container with an empty paragraph.
 * - R11 Normalizing the editor's own output is idempotent.
 * - R12 A wrapper's `text-align` is pushed down to the textblocks and list items it holds.
 */

/** Generic structural wrapper tags. */
const STRUCTURAL_TAGS: ReadonlySet<string> = new Set([
    'div', 'section', 'article', 'aside', 'header', 'footer', 'main', 'nav'
]);

/** Tags with their own meaning: never treated as a custom wrapper. */
const SPECIAL_TAGS: ReadonlySet<string> = new Set([
    'address', 'blockquote', 'code', 'details', 'dialog', 'dl', 'dt', 'dd', 'fieldset', 'figcaption',
    'figure', 'form', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'hr', 'legend', 'li', 'ol', 'p', 'pre',
    'summary', 'table', 'tbody', 'td', 'template', 'tfoot', 'th', 'thead', 'tr', 'ul', 'caption',
    'colgroup', 'col', 'img', 'br'
]);

/** Tags that are block level by themselves. */
const BLOCK_TAGS: ReadonlySet<string> = new Set([
    'address', 'article', 'aside', 'blockquote', 'div', 'dl', 'fieldset', 'figure', 'footer',
    'form', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'header', 'hr', 'main', 'nav', 'ol', 'p',
    'pre', 'section', 'table', 'ul', 'li', 'details', 'summary', 'dd', 'dt'
]);

/** Elements whose `text-align` receives an alignment pushed down from a wrapper (R12). */
const ALIGNABLE_TAGS: ReadonlySet<string> = new Set(['p', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'li']);

/** Container marker read by the `blockContainer` parse rule. */
const CONTAINER_ATTRIBUTE: string = 'data-block-container';

/** Class of the `div` the table view renders around a table in the editor DOM. */
const TABLE_VIEW_WRAPPER_CLASS: string = 'tableWrapper';

/** One node parse rule of the schema, as used for precedence checks. */
interface IIndexedRule {
    readonly selector: string;
    readonly nodeType: PMNodeType;
    readonly getAttrs?: (node: HTMLElement) => unknown;
}

/** Raw tag rule of a ProseMirror `DOMParser`. */
interface IRawTagRule {
    readonly tag?: string;
    readonly node?: string;
    readonly mark?: string;
    readonly getAttrs?: (node: HTMLElement) => unknown;
}

/**
 * Parse-rule index of a schema, built once per schema.
 *
 * @hidden
 */
export interface ISchemaIndex {
    /** Node rules other than the generic paragraph and container rules, by lower-case tag (`*` for tag-less selectors). */
    readonly rulesByTag: ReadonlyMap<string, ReadonlyArray<IIndexedRule>>;
    /** All node rules (including paragraph), by lower-case tag, used to resolve the node type of a parent. */
    readonly allRulesByTag: ReadonlyMap<string, ReadonlyArray<IIndexedRule>>;
    /** The `blockContainer` node type, when registered. */
    readonly containerType: PMNodeType | null;
    /** The `paragraph` node type, when registered. */
    readonly paragraphType: PMNodeType | null;
    /** Attribute- or class-qualified selectors of node and mark rules (protected selectors). */
    readonly protectedSelectors: ReadonlyArray<string>;
}

const INDEX_CACHE: WeakMap<PMSchema, ISchemaIndex> = new WeakMap<PMSchema, ISchemaIndex>();

/** Normalization context of an element's children. */
interface IContext {
    /** `block`: holds blocks; `textblock`: inline content only; `inline`: inside an inline element. */
    readonly kind: 'block' | 'textblock' | 'inline';
    /** Node type the parent becomes, when known (used for the R7 slot check). */
    readonly type: PMNodeType | null;
    /** Alignment pushed down from an enclosing wrapper (R12). */
    readonly align: string;
}

/** Work item of the top-down pass. */
interface IWorkItem {
    readonly element: Element;
    readonly context: IContext;
    first: boolean;
}

/**
 * Returns the tag part of a CSS selector (`div` for `div.e-note`, `*` for `[data-x]`).
 *
 * @param {string} selector - Parse-rule selector.
 * @returns {string} Lower-case tag name, or `*`.
 */
function selectorTag(selector: string): string {
    const match: RegExpMatchArray | null = /^[a-zA-Z][a-zA-Z0-9-]*/.exec(selector.trim());
    return match ? match[0].toLowerCase() : '*';
}

/**
 * Adds a rule to a tag-keyed map.
 *
 * @param {Map<string, IIndexedRule[]>} map - Target map.
 * @param {IIndexedRule} rule - Rule.
 * @returns {void}
 */
function addRule(map: Map<string, IIndexedRule[]>, rule: IIndexedRule): void {
    const tag: string = selectorTag(rule.selector);
    const list: IIndexedRule[] | undefined = map.get(tag);
    if (list) {
        list.push(rule);
    } else {
        map.set(tag, [rule]);
    }
}

/**
 * Builds (or returns the cached) parse-rule index of a schema. Rules come from
 * `DOMParser.fromSchema(schema)` in ProseMirror priority order.
 *
 * @param {PMSchema} schema - Active schema.
 * @returns {ISchemaIndex} The index.
 * @hidden
 */
export function getSchemaIndex(schema: PMSchema): ISchemaIndex {
    const cached: ISchemaIndex | undefined = INDEX_CACHE.get(schema);
    if (cached) {
        return cached;
    }
    const parser: PMDOMParser = PMDOMParser.fromSchema(schema);
    const tagRules: ReadonlyArray<IRawTagRule> = (parser as unknown as { tags?: IRawTagRule[] }).tags || [];
    const containerType: PMNodeType | null = schema.nodes['blockContainer'] || null;
    const paragraphType: PMNodeType | null = schema.nodes['paragraph'] || null;
    const rulesByTag: Map<string, IIndexedRule[]> = new Map<string, IIndexedRule[]>();
    const allRulesByTag: Map<string, IIndexedRule[]> = new Map<string, IIndexedRule[]>();
    const protectedSelectors: string[] = [];
    for (let i: number = 0; i < tagRules.length; i++) {
        const rule: IRawTagRule = tagRules[i as number];
        if (!rule.tag) {
            continue;
        }
        const nodeType: PMNodeType | undefined = rule.node ? schema.nodes[rule.node] : undefined;
        if (/[.[]/.test(rule.tag) && nodeType !== containerType && protectedSelectors.indexOf(rule.tag) === -1) {
            protectedSelectors.push(rule.tag);
        }
        if (!nodeType) {
            continue;
        }
        const indexed: IIndexedRule = { selector: rule.tag, nodeType: nodeType, getAttrs: rule.getAttrs };
        addRule(allRulesByTag, indexed);
        if (nodeType === containerType || nodeType === paragraphType) {
            continue;
        }
        addRule(rulesByTag, indexed);
    }
    const index: ISchemaIndex = {
        rulesByTag: rulesByTag, allRulesByTag: allRulesByTag, containerType: containerType,
        paragraphType: paragraphType, protectedSelectors: protectedSelectors
    };
    INDEX_CACHE.set(schema, index);
    return index;
}

/**
 * Returns the node type of the first rule (in priority order) that matches `element`.
 *
 * @param {HTMLElement} element - Element.
 * @param {ReadonlyMap<string, ReadonlyArray<IIndexedRule>>} rulesByTag - Rules to test.
 * @returns {PMNodeType | null} Matched node type.
 */
function matchRule(element: HTMLElement, rulesByTag: ReadonlyMap<string, ReadonlyArray<IIndexedRule>>): PMNodeType | null {
    const lists: Array<ReadonlyArray<IIndexedRule> | undefined> = [
        rulesByTag.get(element.tagName.toLowerCase()), rulesByTag.get('*')
    ];
    for (let l: number = 0; l < lists.length; l++) {
        const list: ReadonlyArray<IIndexedRule> | undefined = lists[l as number];
        if (!list) {
            continue;
        }
        for (let i: number = 0; i < list.length; i++) {
            const rule: IIndexedRule = list[i as number];
            let matches: boolean = false;
            try {
                matches = element.matches(rule.selector);
            } catch (_e) {
                matches = false;
            }
            if (matches && !(rule.getAttrs && rule.getAttrs(element) === false)) {
                return rule.nodeType;
            }
        }
    }
    return null;
}

/**
 * Reads one declaration from a `style` attribute value.
 *
 * @param {string} style - Style attribute value.
 * @param {string} property - Lower-case property.
 * @returns {string} The value, or an empty string.
 */
function readDeclaration(style: string, property: string): string {
    const parts: string[] = style.split(';');
    let value: string = '';
    for (let i: number = 0; i < parts.length; i++) {
        const colon: number = parts[i as number].indexOf(':');
        if (colon !== -1 && parts[i as number].slice(0, colon).trim().toLowerCase() === property) {
            value = parts[i as number].slice(colon + 1).trim();
        }
    }
    return value;
}

/**
 * Removes one declaration from a `style` attribute value.
 *
 * @param {string} style - Style attribute value.
 * @param {string} property - Lower-case property.
 * @returns {string} The remaining declarations.
 */
function removeDeclaration(style: string, property: string): string {
    return style.split(';').filter((part: string): boolean => {
        const colon: number = part.indexOf(':');
        return part.trim() !== '' && !(colon !== -1 && part.slice(0, colon).trim().toLowerCase() === property);
    }).map((part: string): string => part.trim()).join('; ');
}

/**
 * Returns true when a node only holds whitespace text or is a line break.
 *
 * @param {Node} node - Node.
 * @returns {boolean} True for whitespace text and `br`.
 */
function isBlankInline(node: Node): boolean {
    if (node.nodeType === 3) {
        return !(node.nodeValue || '').replace(/[ \t\n\r\f]/g, '');
    }
    return node.nodeType === 1 && (node as Element).tagName.toLowerCase() === 'br';
}

/**
 * Returns true when a container may be placed in the parent's content (R7).
 *
 * @param {IContext} context - Parent context.
 * @param {PMNodeType} containerType - Container node type.
 * @param {PMNodeType | null} paragraphType - Paragraph node type.
 * @param {boolean} first - True when the wrapper is the parent's first element child.
 * @returns {boolean} True when a container is valid there.
 */
function acceptsContainer(context: IContext, containerType: PMNodeType, paragraphType: PMNodeType | null, first: boolean): boolean {
    if (!context.type) {
        return true;
    }
    const start: PMNodeType['contentMatch'] = context.type.contentMatch;
    if (start.matchType(containerType)) {
        return true;
    }
    if (first || !paragraphType) {
        return false;
    }
    const afterParagraph: PMNodeType['contentMatch'] | null = start.matchType(paragraphType);
    return !!(afterParagraph && afterParagraph.matchType(containerType));
}

/**
 * Returns the context for the children of an element that becomes `type`.
 *
 * @param {PMNodeType} type - Node type of the element.
 * @param {string} tag - Lower-case tag.
 * @param {string} align - Inherited alignment.
 * @returns {IContext} Child context.
 */
function childContext(type: PMNodeType, tag: string, align: string): IContext {
    if (type.isInline) {
        return { kind: 'inline', type: type, align: '' };
    }
    if (type.isTextblock) {
        return { kind: 'textblock', type: type, align: '' };
    }
    return { kind: 'block', type: type, align: tag === 'table' ? '' : align };
}

/**
 * Pushes an inherited alignment onto an alignable element without its own (R12).
 *
 * @param {HTMLElement} element - Element.
 * @param {string} tag - Lower-case tag.
 * @param {string} align - Inherited alignment.
 * @returns {void}
 */
function applyAlign(element: HTMLElement, tag: string, align: string): void {
    if (!align || !ALIGNABLE_TAGS.has(tag)) {
        return;
    }
    const style: string = (element.getAttribute('style') || '').trim();
    if (readDeclaration(style, 'text-align')) {
        return;
    }
    element.style.cssText = (style ? style.replace(/;?$/, '; ') : '') + 'text-align: ' + align;
}

/**
 * Creates an element of `tag`, moves the children of `element` into it and replaces `element`.
 *
 * @param {HTMLElement} element - Element to replace.
 * @param {string} tag - New tag.
 * @param {Document} doc - Owner document.
 * @returns {HTMLElement} The new element.
 */
function replaceElement(element: HTMLElement, tag: string, doc: Document): HTMLElement {
    const replacement: HTMLElement = doc.createElement(tag);
    const fragment: DocumentFragment = doc.createDocumentFragment();
    while (element.firstChild) {
        fragment.appendChild(element.firstChild);
    }
    replacement.appendChild(fragment);
    element.parentNode.replaceChild(replacement, element);
    return replacement;
}

/**
 * Copies `style` (already filtered), `dir` and `lang` to a replacement element (R5).
 *
 * @param {HTMLElement} from - Original element.
 * @param {HTMLElement} to - Replacement.
 * @param {string} style - Style to keep.
 * @returns {void}
 */
function copyAttributes(from: HTMLElement, to: HTMLElement, style: string): void {
    if (style) {
        to.style.cssText = style;
    }
    const names: string[] = ['dir', 'lang'];
    for (let i: number = 0; i < names.length; i++) {
        const value: string | null = from.getAttribute(names[i as number]);
        if (value) {
            to.setAttribute(names[i as number], value);
        }
    }
}

/**
 * Replaces an element with its children.
 *
 * @param {HTMLElement} element - Element.
 * @returns {void}
 */
function unwrapElement(element: HTMLElement): void {
    const parent: Node = element.parentNode;
    while (element.firstChild) {
        parent.insertBefore(element.firstChild, element);
    }
    parent.removeChild(element);
}

/**
 * Returns true when an element has a `table` element child.
 *
 * @param {Element} element - Element to check.
 * @returns {boolean} True when a direct child is a table.
 */
function hasTableChild(element: Element): boolean {
    for (let child: Element | null = element.firstElementChild; child; child = child.nextElementSibling) {
        if (child.tagName.toLowerCase() === 'table') {
            return true;
        }
    }
    return false;
}

/**
 * Wraps each run of inline nodes of a container in one paragraph (R2, R4, R10).
 * Whitespace-only text between blocks is dropped; a run of only line breaks becomes
 * an empty paragraph.
 *
 * @param {HTMLElement} container - Container.
 * @param {Document} doc - Owner document.
 * @param {Function} isBlockLevel - Block test.
 * @returns {void}
 */
function wrapInlineRuns(container: HTMLElement, doc: Document, isBlockLevel: (node: Node) => boolean): void {
    let run: Node[] = [];
    const flush: (before: Node | null) => void = (before: Node | null): void => {
        if (!run.length) {
            return;
        }
        const blank: boolean = run.every(isBlankInline);
        const hasBreak: boolean = run.some((node: Node): boolean => node.nodeType === 1);
        if (blank) {
            for (let i: number = 0; i < run.length; i++) {
                container.removeChild(run[i as number]);
            }
            if (hasBreak) {
                container.insertBefore(doc.createElement('p'), before);
            }
        } else {
            const paragraph: HTMLElement = doc.createElement('p');
            container.insertBefore(paragraph, before);
            for (let i: number = 0; i < run.length; i++) {
                paragraph.appendChild(run[i as number]);
            }
        }
        run = [];
    };
    for (let child: Node | null = container.firstChild; child;) {
        const next: Node | null = child.nextSibling;
        if (isBlockLevel(child)) {
            flush(child);
        } else if (child.nodeType === 1 || child.nodeType === 3) {
            run.push(child);
        } else {
            container.removeChild(child);
        }
        child = next;
    }
    flush(null);
}

/**
 * Normalizes structural wrappers of a parsed DOM in place (rules R1-R12).
 *
 * Does nothing when the schema has no `blockContainer` or `paragraph` node.
 * `root` itself is never rewritten; its descendants are.
 *
 * @param {HTMLElement} root - Parsed HTML root (for example a `body` or a clipboard wrapper).
 * @param {PMSchema} schema - Active schema.
 * @returns {void}
 * @hidden
 */
export function normalizeBlockContainerDom(root: HTMLElement, schema: PMSchema): void {
    if (!root || !schema.nodes['blockContainer'] || !schema.nodes['paragraph']) {
        return;
    }
    const index: ISchemaIndex = getSchemaIndex(schema);
    const containerType: PMNodeType = index.containerType as PMNodeType;
    const doc: Document = root.ownerDocument as Document;
    const isBlockElement: (element: Element) => boolean = (element: Element): boolean =>
        BLOCK_TAGS.has(element.tagName.toLowerCase()) || element.getAttribute(CONTAINER_ATTRIBUTE) === 'true';
    // Phase 1 (bottom-up, linear): which elements contain a block.
    const elements: NodeListOf<Element> = root.querySelectorAll('*');
    const hasBlock: WeakSet<Element> = new WeakSet<Element>();
    for (let i: number = elements.length - 1; i >= 0; i--) {
        const element: Element = elements[i as number];
        if (isBlockElement(element) || hasBlock.has(element)) {
            const parent: Element | null = element.parentElement;
            if (parent && parent !== root) {
                hasBlock.add(parent);
            }
        }
    }
    const isBlockLevel: (node: Node) => boolean = (node: Node): boolean =>
        node.nodeType === 1 && (isBlockElement(node as Element) || hasBlock.has(node as Element));
    // Phase 2 (top-down): rewrite with the parent context known.
    const stack: IWorkItem[] = [];
    const pushChildren: (parent: Element, context: IContext) => void = (parent: Element, context: IContext): void => {
        const firstElement: Element | null = parent.firstElementChild;
        for (let child: Element | null = parent.lastElementChild; child; child = child.previousElementSibling) {
            stack.push({ element: child, context: context, first: child === firstElement });
        }
    };
    pushChildren(root, { kind: 'block', type: null, align: '' });
    while (stack.length) {
        const item: IWorkItem = stack.pop();
        const element: HTMLElement = item.element as HTMLElement;
        const context: IContext = item.context;
        if (!element.parentNode) {
            continue;
        }
        const tag: string = element.tagName.toLowerCase();
        if (element.getAttribute(CONTAINER_ATTRIBUTE) === 'true') {
            // Already normalized (R11).
            pushChildren(element, { kind: 'block', type: containerType, align: context.align });
            continue;
        }
        if (tag === 'div' && element.classList.contains(TABLE_VIEW_WRAPPER_CLASS) && hasTableChild(element)) {
            // R13: the table view's own wrapper (editor DOM, for example a value read from
            // `innerHTML`) is not content. Parse the table it holds, not a container.
            pushChildren(element, context);
            unwrapElement(element);
            continue;
        }
        const protectedType: PMNodeType | null = matchRule(element, index.rulesByTag);
        if (protectedType) {
            // R1: schema precedence.
            applyAlign(element, tag, context.align);
            pushChildren(element, childContext(protectedType, tag, context.align));
            continue;
        }
        const wrapper: boolean = STRUCTURAL_TAGS.has(tag) || (!SPECIAL_TAGS.has(tag) && hasBlock.has(element));
        if (!wrapper) {
            const resolved: PMNodeType | null = matchRule(element, index.allRulesByTag);
            applyAlign(element, tag, context.align);
            if (resolved) {
                pushChildren(element, childContext(resolved, tag, context.align));
            } else {
                pushChildren(element, BLOCK_TAGS.has(tag) || hasBlock.has(element) ?
                    { kind: 'block', type: null, align: tag === 'table' ? '' : context.align } :
                    { kind: 'inline', type: null, align: '' });
            }
            continue;
        }
        let meaningful: boolean = false;
        for (let child: Node | null = element.firstChild; child && !meaningful; child = child.nextSibling) {
            meaningful = child.nodeType === 1 || (child.nodeType === 3 && !isBlankInline(child));
        }
        if (!meaningful) {
            // R9: empty wrapper.
            element.parentNode.removeChild(element);
            continue;
        }
        if (context.kind !== 'block') {
            // R6: a wrapper cannot live inside a textblock or an inline element.
            pushChildren(element, context);
            unwrapElement(element);
            continue;
        }
        const style: string = element.getAttribute('style') || '';
        const align: string = readDeclaration(style, 'text-align') || context.align;
        const keptStyle: string = removeDeclaration(style, 'text-align');
        if (!acceptsContainer(context, containerType, index.paragraphType, item.first)) {
            // R7: invalid slot for a container.
            if (hasBlock.has(element)) {
                pushChildren(element, { kind: 'block', type: context.type, align: align });
                unwrapElement(element);
            } else {
                const paragraph: HTMLElement = replaceElement(element, 'p', doc);
                copyAttributes(element, paragraph, keptStyle);
                applyAlign(paragraph, 'p', align);
            }
            continue;
        }
        // R2-R5, R10: container with paragraphs for inline runs.
        const container: HTMLElement = replaceElement(element, 'div', doc);
        container.setAttribute(CONTAINER_ATTRIBUTE, 'true');
        copyAttributes(element, container, keptStyle);
        wrapInlineRuns(container, doc, isBlockLevel);
        pushChildren(container, { kind: 'block', type: containerType, align: align });
    }
}

/**
 * String form of `normalizeBlockContainerDom`, kept for compatibility. Internal
 * paths normalize the DOM they already parsed instead.
 *
 * @param {string} html HTML that will be parsed by ProseMirror.
 * @param {PMSchema} schema Active ProseMirror schema.
 * @returns {string} HTML with generic structural wrappers marked for parsing.
 * @hidden
 */
export function normalizeBlockContainerHtml(html: string, schema: PMSchema): string {
    if (!html || !schema.nodes['blockContainer'] || !schema.nodes['paragraph']) {
        return html;
    }
    const document: Document = window.document.implementation.createHTMLDocument('');
    document.body.innerHTML = html;
    normalizeBlockContainerDom(document.body, schema);
    return document.body.innerHTML;
}

/**
 * Selectors and attributes the schema's parse rules depend on. Paste cleanup layers
 * keep these on matching elements so schema nodes (built-in and custom) survive.
 *
 * @param {PMSchema} schema - Active schema.
 * @returns {Object} `selectors`: attribute- or class-qualified rule selectors; `attributes`:
 *   per tag (`*` for any tag) the attribute names, including `class`, those selectors reference.
 * @hidden
 */
export function getSchemaProtectedSelectors(schema: PMSchema): { selectors: string[]; attributes: { [tag: string]: string[] } } {
    const index: ISchemaIndex = getSchemaIndex(schema);
    const attributes: { [tag: string]: string[] } = {};
    for (let i: number = 0; i < index.protectedSelectors.length; i++) {
        const selector: string = index.protectedSelectors[i as number];
        const tag: string = selectorTag(selector);
        const names: string[] = attributes[tag as string] || (attributes[tag as string] = []);
        if (/\.[a-zA-Z_-]/.test(selector) && names.indexOf('class') === -1) {
            names.push('class');
        }
        const attributePattern: RegExp = /\[\s*([a-zA-Z_:][-a-zA-Z0-9_:.]*)/g;
        let match: RegExpExecArray | null = attributePattern.exec(selector);
        while (match) {
            const name: string = match[1].toLowerCase();
            if (names.indexOf(name) === -1) {
                names.push(name);
            }
            match = attributePattern.exec(selector);
        }
    }
    return { selectors: index.protectedSelectors.slice(), attributes: attributes };
}
