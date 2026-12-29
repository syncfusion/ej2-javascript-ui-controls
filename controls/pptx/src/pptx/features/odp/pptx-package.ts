/**
 * Read access to an Office Open XML package held as a name to bytes map.
 *
 * @remarks
 * Part names carry a leading slash (`/ppt/slides/slide1.xml`), as the core ZIP reader returns them.
 * Relationship targets are resolved against the source part (ECMA-376 Part 2 §9.3). External
 * targets are never fetched.
 *
 * @packageDocumentation
 */
import { OoxmlElement, parseXml } from '../../core/xml/index';

export const REL_OFFICE_DOCUMENT: string = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument';

/** One relationship of a part. */
export interface OoxmlRelationship {
    id: string;
    /** Last path segment of the relationship type, for example `slide`, `image`, `hyperlink`. */
    type: string;
    /** Absolute part name for internal targets, the raw URL for external ones. */
    target: string;
    external: boolean;
}

function resolveTarget(source: string, target: string): string {
    if (target.charAt(0) === '/') {
        return target;
    }
    const base: string[] = source.split('/');
    base.pop();
    const parts: string[] = target.split('/');
    for (let i: number = 0; i < parts.length; i++) {
        if (parts[i] === '..') {
            base.pop();
        } else if (parts[i] !== '.' && parts[i] !== '') {
            base.push(parts[i]);
        }
    }
    return base.join('/').charAt(0) === '/' ? base.join('/') : '/' + base.join('/');
}

/** Package reader used by the PPTX to ODP direction. */
export class OoxmlPackage {
    private readonly trees: { [name: string]: OoxmlElement } = {};
    private readonly relCache: { [name: string]: OoxmlRelationship[] } = {};

    /**
     * @param {Map<string, Uint8Array>} entries - Parts by absolute name.
     */
    constructor(readonly entries: Map<string, Uint8Array>) {
    }

    /**
     * Returns the bytes of a part.
     *
     * @param {string} name - Absolute part name.
     * @returns {Uint8Array | undefined} The bytes, or undefined when missing.
     */
    bytes(name: string): Uint8Array | undefined {
        return this.entries.get(name);
    }

    /**
     * Parses a part as XML, once.
     *
     * @param {string} name - Absolute part name.
     * @returns {OoxmlElement | undefined} The root element, or undefined when the part is missing.
     */
    xml(name: string): OoxmlElement | undefined {
        if (this.trees[name] === undefined) {
            const data: Uint8Array | undefined = this.entries.get(name);
            if (data === undefined) {
                return undefined;
            }
            this.trees[name] = parseXml(new TextDecoder('utf-8').decode(data), { partName: name });
        }
        return this.trees[name];
    }

    /**
     * Lists the relationships of a part.
     *
     * @param {string} part - Absolute source part name, or `/` for the package.
     * @returns {OoxmlRelationship[]} The relationships.
     */
    relationships(part: string): OoxmlRelationship[] {
        if (this.relCache[part] !== undefined) {
            return this.relCache[part];
        }
        const slash: number = part.lastIndexOf('/');
        const relsName: string = part.slice(0, slash + 1) + '_rels/' + part.slice(slash + 1) + '.rels';
        const root: OoxmlElement | undefined = this.xml(relsName);
        const list: OoxmlRelationship[] = [];
        if (root !== undefined) {
            for (let i: number = 0; i < root.children.length; i++) {
                const node: OoxmlElement | { kind: 'text' } = root.children[i];
                if (node.kind !== 'element' || node.localName !== 'Relationship') {
                    continue;
                }
                const values: { [name: string]: string } = {};
                for (let a: number = 0; a < node.attributes.length; a++) {
                    values[node.attributes[a].localName] = node.attributes[a].value;
                }
                const type: string = (values.Type || '');
                const external: boolean = values.TargetMode === 'External';
                list.push({
                    id: values.Id || '',
                    type: type.slice(type.lastIndexOf('/') + 1),
                    target: external ? values.Target || '' : resolveTarget(part, values.Target || ''),
                    external
                });
            }
        }
        this.relCache[part] = list;
        return list;
    }

    /**
     * Finds a relationship by id.
     *
     * @param {string} part - Source part.
     * @param {string} id - Relationship id.
     * @returns {OoxmlRelationship | undefined} The relationship, or undefined.
     */
    relationship(part: string, id: string | undefined): OoxmlRelationship | undefined {
        const list: OoxmlRelationship[] = this.relationships(part);
        for (let i: number = 0; i < list.length; i++) {
            if (list[i].id === id) {
                return list[i];
            }
        }
        return undefined;
    }

    /**
     * Finds the first relationship of a type.
     *
     * @param {string} part - Source part.
     * @param {string} type - Relationship type suffix such as `slideLayout`.
     * @returns {OoxmlRelationship | undefined} The relationship, or undefined.
     */
    firstOfType(part: string, type: string): OoxmlRelationship | undefined {
        const list: OoxmlRelationship[] = this.relationships(part);
        for (let i: number = 0; i < list.length; i++) {
            if (list[i].type === type) {
                return list[i];
            }
        }
        return undefined;
    }

    /**
     * Returns the main presentation part name.
     *
     * @returns {string} Absolute part name, `/ppt/presentation.xml` when the package relationship is missing.
     */
    presentationPart(): string {
        const rels: OoxmlRelationship[] = this.relationships('/');
        for (let i: number = 0; i < rels.length; i++) {
            if (rels[i].type === 'officeDocument') {
                return rels[i].target;
            }
        }
        return '/ppt/presentation.xml';
    }
}

/**
 * Returns the first child element with a local name (any namespace).
 *
 * @param {OoxmlElement | undefined} parent - Parent element.
 * @param {string} local - Local name.
 * @returns {OoxmlElement | undefined} The child, or undefined.
 */
export function ox(parent: OoxmlElement | undefined, local: string): OoxmlElement | undefined {
    if (parent === undefined) {
        return undefined;
    }
    for (let i: number = 0; i < parent.children.length; i++) {
        const node: OoxmlElement | { kind: 'text' } = parent.children[i];
        if (node.kind === 'element' && node.localName === local) {
            return node;
        }
    }
    return undefined;
}

/**
 * Returns all child elements, optionally by local name.
 *
 * @param {OoxmlElement | undefined} parent - Parent element.
 * @param {string} local - Local name, or undefined for all.
 * @returns {OoxmlElement[]} The children.
 */
export function oxAll(parent: OoxmlElement | undefined, local?: string): OoxmlElement[] {
    const result: OoxmlElement[] = [];
    if (parent === undefined) {
        return result;
    }
    for (let i: number = 0; i < parent.children.length; i++) {
        const node: OoxmlElement | { kind: 'text' } = parent.children[i];
        if (node.kind === 'element' && (local === undefined || node.localName === local)) {
            result.push(node);
        }
    }
    return result;
}

/**
 * Reads an unprefixed attribute, or a prefixed one by local name when no unprefixed one exists.
 *
 * @param {OoxmlElement | undefined} element - Element.
 * @param {string} name - Attribute local name.
 * @returns {string | undefined} The value.
 */
export function oa(element: OoxmlElement | undefined, name: string): string | undefined {
    if (element === undefined) {
        return undefined;
    }
    let fallback: string | undefined;
    for (let i: number = 0; i < element.attributes.length; i++) {
        const a: { namespaceUri: string; localName: string; value: string } = element.attributes[i];
        if (a.localName === name) {
            if (a.namespaceUri === '') {
                return a.value;
            }
            fallback = a.value;
        }
    }
    return fallback;
}

/**
 * Concatenates the text below an element.
 *
 * @param {OoxmlElement | undefined} element - Element.
 * @returns {string} The text.
 */
export function oxText(element: OoxmlElement | undefined): string {
    if (element === undefined) {
        return '';
    }
    let text: string = '';
    for (let i: number = 0; i < element.children.length; i++) {
        const node: OoxmlElement | { kind: 'text'; text: string } = element.children[i];
        text += node.kind === 'text' ? node.text : oxText(node);
    }
    return text;
}
