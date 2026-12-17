/**
 * Counter extension.
 *
 * Stores live character and word counts on `editor.storage.counter`. Each
 * count is recomputed when it is read, so it stays current without a document
 * transaction. Optional per-unit limits stop the document from growing past
 * the configured number of characters, words, or nodes.
 */

import { defineExtension } from '../../core/extensions/define-extension';
import { ExtensionDefinition, ExtensionScope } from '../../core/extensions/types';
import { EditorNode } from '../../core/model/editor-node';
import { documentPlainText } from './count-text';
import { countWords } from './count-words';
import { CountMode, CounterExtensionOptions } from './count-options';
import { countCharacters, createCountLimitPlugin } from './plugins/count-limit-plugin';

export { CountMode, CountUnitOptions, CounterExtensionOptions } from './count-options';

/**
 * Arguments that change one count read.
 *
 * Omit both fields to measure the whole document with the configured mode.
 *
 * @public
 */
export interface CountReadOptions {
    /**
     * Measurement for this read. Overrides the mode configured on the extension.
     */
    mode?: CountMode;

    /**
     * Node to measure instead of the whole document.
     *
     * The count covers that node and its children. Limit enforcement always
     * measures the live document, never this node.
     */
    node?: EditorNode;
}

/**
 * Runtime storage for {@link counterExtension}.
 *
 * @public
 */
export interface CounterStorage {
    /**
     * Characters in the document, or in the node passed to this call.
     *
     * In `textSize` mode this counts every code point in the plain text,
     * including spaces. A newline between blocks counts as one character.
     * In `nodeSize` mode this is the ProseMirror node size.
     *
     * @param {CountReadOptions} [options] - Optional mode or node override.
     * @returns {number} Character or node-size count. `0` when the editor has no document.
     */
    characters(options?: CountReadOptions): number;

    /**
     * Words in the document, or in the node passed to this call.
     *
     * In `textSize` mode a word is a run of letters or numbers. In `nodeSize`
     * mode this returns the ProseMirror node size, the same value as
     * {@link characters}.
     * A word is a run of letters or numbers in both modes. The selected mode
     * affects character counts only
     *
     * @param {CountReadOptions} [options] - Optional mode or node override.
     * @returns {number} Word or node-size count. `0` when the editor has no document.
     */
    words(options?: CountReadOptions): number;
}

/**
 * Counter extension.
 *
 * Read the counts with `editor.storage.counter.characters()` and
 * `editor.storage.counter.words()`. Both calls measure the whole document
 * unless a node is passed. The counts are not written into the document and
 * are discarded when the editor is destroyed.
 *
 * Configure limits with `counterExtension.configure({ mode, characters, words })`.
 *
 * @public
 */
export const counterExtension: ExtensionDefinition<CounterExtensionOptions, CounterStorage> = defineExtension({
    name: 'counter',

    defineOptions(): CounterExtensionOptions {
        return { mode: 'textSize' };
    },

    addStorage(this: ExtensionScope<CounterExtensionOptions, CounterStorage>): CounterStorage {
        return {
            characters: (options?: CountReadOptions): number => measure(this, 'characters', options),
            words: (options?: CountReadOptions): number => measure(this, 'words', options)
        };
    },

    plugins(this: ExtensionScope<CounterExtensionOptions, CounterStorage>): readonly unknown[] {
        const options: CounterExtensionOptions = this.options || { mode: 'textSize' };
        return [createCountLimitPlugin(this.name || 'counter', {
            mode: options.mode === 'nodeSize' ? 'nodeSize' : 'textSize',
            characters: options.characters,
            words: options.words
        })];
    }
});

/**
 * Reads one count from the live document or from a caller-supplied node.
 *
 * @param {ExtensionScope<CounterExtensionOptions, CounterStorage>} scope - Extension scope.
 * @param {'characters' | 'words'} unit - Count to read.
 * @param {CountReadOptions} [read] - Optional mode or node override.
 * @returns {number} Current count.
 */
function measure(
    scope: ExtensionScope<CounterExtensionOptions, CounterStorage>,
    unit: 'characters' | 'words',
    read?: CountReadOptions
): number {
    const mode: CountMode = resolveMode(scope, read);
    if (mode === 'nodeSize' && unit === 'characters') {
        return nodeSize(scope, read);
    }
    const source: EditorNode | null = read?.node || scope.editor?.getDocument() || null;
    if (!source) {
        return 0;
    }
    const text: string = documentPlainText(source);
    return unit === 'words' ? countWords(text) : countCharacters(text);
}

/**
 * @param {ExtensionScope<CounterExtensionOptions, CounterStorage>} scope - Extension scope.
 * @param {CountReadOptions} [read] - Optional mode override.
 * @returns {CountMode} Mode for this read.
 */
function resolveMode(
    scope: ExtensionScope<CounterExtensionOptions, CounterStorage>,
    read?: CountReadOptions
): CountMode {
    if (read && read.mode === 'nodeSize') {
        return 'nodeSize';
    }
    if (read && read.mode === 'textSize') {
        return 'textSize';
    }
    return scope.options && scope.options.mode === 'nodeSize' ? 'nodeSize' : 'textSize';
}

/**
 * Reads a ProseMirror node size.
 *
 * The whole document uses the live document size. A caller-supplied node is
 * matched in that document and measured there, so the size includes the same
 * structural overhead ProseMirror assigns to the live node.
 *
 * @param {ExtensionScope<CounterExtensionOptions, CounterStorage>} scope - Extension scope.
 * @param {CountReadOptions} [read] - Optional node override.
 * @returns {number} Node size, or `0` when the editor or node is unavailable.
 */
function nodeSize(
    scope: ExtensionScope<CounterExtensionOptions, CounterStorage>,
    read?: CountReadOptions
): number {
    if (!scope.editor) {
        return 0;
    }
    const doc: {
        nodeSize: number;
        content: { size: number };
        descendants: (visitor: (node: LiveNode) => boolean | void) => void;
    } = scope.editor.integration.getState().doc;
    if (!read || !read.node) {
        return doc.nodeSize;
    }
    const signature: string = nodeSignature(read.node);
    let size: number = 0;
    let found: boolean = false;
    doc.descendants((node: LiveNode): boolean | void => {
        if (found) {
            return false;
        }
        if (nodeSignature(publicShape(node)) === signature) {
            size = node.nodeSize;
            found = true;
            return false;
        }
        return undefined;
    });
    return found ? size : 0;
}

/**
 * Minimal live-node shape needed to match a public node and read its size.
 */
interface LiveNode {
    nodeSize: number;
    isText: boolean;
    text?: string;
    type: { name: string };
    attrs: Record<string, unknown>;
    marks: readonly { type: { name: string }; attrs: Record<string, unknown> }[];
    forEach: (visitor: (child: LiveNode) => void) => void;
}

/**
 * @param {LiveNode} node - Live document node.
 * @returns {EditorNode} Public shape used only for signature comparison.
 */
function publicShape(node: LiveNode): EditorNode {
    if (node.isText) {
        return {
            type: 'text',
            text: node.text || '',
            attrs: {},
            children: [],
            marks: node.marks.map((mark: LiveNode['marks'][number]): EditorNode['marks'][number] => ({
                type: mark.type.name,
                attrs: mark.attrs || {}
            }))
        } as EditorNode;
    }
    const children: EditorNode[] = [];
    node.forEach((child: LiveNode): void => {
        children.push(publicShape(child));
    });
    return {
        type: node.type.name,
        attrs: node.attrs || {},
        children,
        marks: []
    };
}

/**
 * Drops attributes a node type fills in by default. A caller-built node does
 * not carry those, so they must not keep it from matching the live node.
 *
 * @param {Object} attrs - Attributes to reduce.
 * @returns {Object} Attributes the caller would have set.
 */
function meaningfulAttrs(attrs: EditorNode['attrs']): Record<string, unknown> {
    const kept: Record<string, unknown> = {};
    const source: Record<string, unknown> = attrs || {};
    for (const key of Object.keys(source)) {
        const value: unknown = source[key as string];
        if (value === null || value === undefined || value === 0 || value === false || value === '') {
            continue;
        }
        kept[key as string] = value;
    }
    return kept;
}

/**
 * Stable comparison key for a public node and its subtree.
 *
 * @param {EditorNode} node - Node to describe.
 * @returns {string} Signature.
 */
function nodeSignature(node: EditorNode): string {
    const textValue: unknown = (node as unknown as { text?: unknown }).text;
    const text: string = typeof textValue === 'string' ? textValue : '';
    const children: EditorNode[] = node.children || [];
    const childKeys: string[] = children.map((child: EditorNode): string => nodeSignature(child));
    return node.type + '|' + text + '|' + JSON.stringify(meaningfulAttrs(node.attrs)) + '|[' + childKeys.join(',') + ']';
}

export default counterExtension;
