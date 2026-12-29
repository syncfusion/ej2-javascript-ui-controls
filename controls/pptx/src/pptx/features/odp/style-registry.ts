/**
 * ODF style registry.
 *
 * @remarks
 * ODF 1.4 Part 3 §16.2 `<style:style>`: a style has a family, an optional parent and groups of
 * formatting properties (`style:text-properties`, `style:paragraph-properties`,
 * `style:graphic-properties`, ...). `<style:default-style>` supplies a family default (§16.4).
 * Automatic styles in `content.xml` and in `styles.xml` live in separate scopes; a lookup tries
 * the content scope first. A parent chain that loops is cut at the first repeated name.
 *
 * Property keys are `prefix:localName` with the fixed prefixes in {@link PREFIXES}, so reading
 * does not depend on the prefixes the producer chose.
 *
 * @packageDocumentation
 */
import { OoxmlElement } from '../../core/xml/index';
import { NS_CHART, NS_DRAW, NS_FO, NS_OFFICE, NS_PRESENTATION, NS_SMIL, NS_STYLE, NS_SVG, NS_TABLE, NS_TEXT } from './odf-namespaces';
import { attr, childElements } from './odf-xml';

const PREFIXES: { [uri: string]: string } = {
    [NS_CHART]: 'chart',
    [NS_SMIL]: 'smil',
    [NS_DRAW]: 'draw',
    [NS_FO]: 'fo',
    [NS_PRESENTATION]: 'presentation',
    [NS_STYLE]: 'style',
    [NS_SVG]: 'svg',
    [NS_TABLE]: 'table',
    [NS_TEXT]: 'text'
};

interface StoredStyle {
    parent?: string;
    groups: { [group: string]: { [key: string]: string } };
}

type Scope = { [familyAndName: string]: StoredStyle };

function key(family: string, name: string): string {
    return family + '\u0000' + name;
}

function readGroups(style: OoxmlElement): { [group: string]: { [key: string]: string } } {
    const groups: { [group: string]: { [key: string]: string } } = {};
    const children: OoxmlElement[] = childElements(style, NS_STYLE);
    for (let i: number = 0; i < children.length; i++) {
        const child: OoxmlElement = children[i];
        if (child.localName.slice(-11) !== '-properties') {
            continue;
        }
        const values: { [key: string]: string } = groups[child.localName] || {};
        for (let j: number = 0; j < child.attributes.length; j++) {
            const a: { namespaceUri: string; localName: string; value: string } = child.attributes[j];
            const prefix: string | undefined = PREFIXES[a.namespaceUri];
            if (prefix !== undefined) {
                values[prefix + ':' + a.localName] = a.value;
            }
        }
        groups[child.localName] = values;
    }
    return groups;
}

/** Marker of one list level (ODF 1.4 Part 3 §16.31 list level styles). */
export interface ListLevelStyle {
    kind: 'bullet' | 'number' | 'image' | 'none';
    /** `text:bullet-char`. */
    char?: string;
    /** `style:num-format`. */
    numFormat?: string;
    /** `style:num-suffix`. */
    suffix?: string;
    /** `text:start-value`. */
    startAt?: number;
}

/** Named, automatic and default styles from `styles.xml` and `content.xml`. */
export class StyleRegistry {
    private readonly lists: { [name: string]: { [level: number]: ListLevelStyle } } = {};
    private readonly pageLayouts: { [name: string]: { [key: string]: string } } = {};
    private readonly common: Scope = {};
    private readonly stylesAutomatic: Scope = {};
    private readonly contentAutomatic: Scope = {};
    private readonly defaults: { [family: string]: StoredStyle } = {};

    /**
     * Adds `styles.xml`: named styles, default styles and its automatic styles.
     *
     * @param {OoxmlElement} root - `office:document-styles`.
     * @returns {void}
     */
    addStylesPart(root: OoxmlElement): void {
        this.collect(root, NS_OFFICE, 'styles', this.common, true);
        this.collect(root, NS_OFFICE, 'automatic-styles', this.stylesAutomatic, false);
    }

    /**
     * Adds `content.xml`: its automatic styles, which are used by slide content.
     *
     * @param {OoxmlElement} root - `office:document-content`.
     * @returns {void}
     */
    addContentPart(root: OoxmlElement): void {
        this.collect(root, NS_OFFICE, 'automatic-styles', this.contentAutomatic, false);
    }

    /**
     * Tells whether a style of this family and name exists in any scope.
     *
     * @param {string} family - Style family such as `paragraph`.
     * @param {string} name - Style name.
     * @returns {boolean} `true` when found.
     */
    has(family: string, name: string): boolean {
        return this.find(family, name) !== undefined;
    }

    /**
     * Returns the parent style name, if the style has one.
     *
     * @param {string} family - Style family.
     * @param {string} name - Style name.
     * @returns {string | undefined} Parent name or undefined.
     */
    parentOf(family: string, name: string): string | undefined {
        const found: StoredStyle | undefined = this.find(family, name);
        return found === undefined ? undefined : found.parent;
    }

    /**
     * Resolves one property group through the parent chain and the family default.
     *
     * @param {string} family - Style family.
     * @param {string | undefined} name - Style name, or undefined for the default alone.
     * @param {string} group - Group local name, for example `text-properties`.
     * @returns {{ [key: string]: string }} Merged properties keyed `prefix:local`.
     */
    resolve(family: string, name: string | undefined, group: string): { [key: string]: string } {
        const chain: StoredStyle[] = [];
        const seen: { [name: string]: boolean } = {};
        let current: string | undefined = name;
        while (current !== undefined && !seen[current]) {
            seen[current] = true;
            const found: StoredStyle | undefined = this.find(family, current);
            if (found === undefined) {
                break;
            }
            chain.push(found);
            current = found.parent;
        }
        if (this.defaults[family] !== undefined) {
            chain.push(this.defaults[family]);
        }
        const merged: { [key: string]: string } = {};
        for (let i: number = chain.length - 1; i >= 0; i--) {
            const values: { [key: string]: string } | undefined = chain[i].groups[group];
            if (values !== undefined) {
                for (const k in values) {
                    if (Object.prototype.hasOwnProperty.call(values, k)) {
                        merged[k] = values[k];
                    }
                }
            }
        }
        return merged;
    }

    /**
     * Returns the marker style for one level of a list style.
     *
     * @param {string} name - `text:list-style` name.
     * @param {number} level - One-based list level.
     * @returns {ListLevelStyle | undefined} The level, or undefined when not defined.
     */
    listLevel(name: string, level: number): ListLevelStyle | undefined {
        const levels: { [level: number]: ListLevelStyle } | undefined = this.lists[name];
        return levels === undefined ? undefined : levels[level];
    }

    /**
     * Returns the page layout properties (`fo:page-width`, `fo:page-height`, ...) of a page layout.
     *
     * @param {string} name - `style:page-layout` name, as given by `style:page-layout-name`.
     * @returns {{ [key: string]: string }} Properties keyed `prefix:local`, empty when unknown.
     */
    pageLayout(name: string | undefined): { [key: string]: string } {
        return name === undefined || this.pageLayouts[name] === undefined ? {} : this.pageLayouts[name];
    }

    private collectPageLayouts(container: OoxmlElement): void {
        const layouts: OoxmlElement[] = childElements(container, NS_STYLE, 'page-layout');
        for (let i: number = 0; i < layouts.length; i++) {
            const name: string | undefined = attr(layouts[i], NS_STYLE, 'name');
            if (name !== undefined) {
                const groups: { [group: string]: { [key: string]: string } } = readGroups(layouts[i]);
                this.pageLayouts[name] = groups['page-layout-properties'] || {};
            }
        }
    }

    private collectLists(container: OoxmlElement): void {
        const styles: OoxmlElement[] = childElements(container, NS_TEXT, 'list-style');
        for (let i: number = 0; i < styles.length; i++) {
            const name: string | undefined = attr(styles[i], NS_STYLE, 'name');
            if (name === undefined) {
                continue;
            }
            const levels: { [level: number]: ListLevelStyle } = {};
            const children: OoxmlElement[] = childElements(styles[i], NS_TEXT);
            for (let j: number = 0; j < children.length; j++) {
                const child: OoxmlElement = children[j];
                const level: number = parseInt(attr(child, NS_TEXT, 'level') || '', 10);
                if (isNaN(level)) {
                    continue;
                }
                const start: number = parseInt(attr(child, NS_TEXT, 'start-value') || '', 10);
                if (child.localName === 'list-level-style-bullet') {
                    levels[level] = { kind: 'bullet', char: attr(child, NS_TEXT, 'bullet-char') };
                } else if (child.localName === 'list-level-style-number') {
                    const format: string | undefined = attr(child, NS_STYLE, 'num-format');
                    levels[level] = {
                        kind: format === undefined || format === '' ? 'none' : 'number',
                        numFormat: format,
                        suffix: attr(child, NS_STYLE, 'num-suffix'),
                        startAt: isNaN(start) ? undefined : start
                    };
                } else if (child.localName === 'list-level-style-image') {
                    levels[level] = { kind: 'image' };
                }
            }
            this.lists[name] = levels;
        }
    }

    private find(family: string, name: string): StoredStyle | undefined {
        const k: string = key(family, name);
        return this.contentAutomatic[k] || this.stylesAutomatic[k] || this.common[k];
    }

    private collect(root: OoxmlElement, ns: string, local: string, scope: Scope, withDefaults: boolean): void {
        const containers: OoxmlElement[] = childElements(root, ns, local);
        for (let c: number = 0; c < containers.length; c++) {
            this.collectLists(containers[c]);
            this.collectPageLayouts(containers[c]);
            const styles: OoxmlElement[] = childElements(containers[c], NS_STYLE);
            for (let i: number = 0; i < styles.length; i++) {
                const style: OoxmlElement = styles[i];
                const family: string | undefined = attr(style, NS_STYLE, 'family');
                if (family === undefined) {
                    continue;
                }
                const stored: StoredStyle = { groups: readGroups(style) };
                if (style.localName === 'default-style' && withDefaults) {
                    this.defaults[family] = stored;
                } else if (style.localName === 'style') {
                    const name: string | undefined = attr(style, NS_STYLE, 'name');
                    if (name !== undefined) {
                        stored.parent = attr(style, NS_STYLE, 'parent-style-name');
                        scope[key(family, name)] = stored;
                    }
                }
            }
        }
    }
}
