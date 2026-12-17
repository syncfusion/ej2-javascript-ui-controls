import { defineExtension } from '../../core/extensions/define-extension';
import { ExtensionDefinition, ExtensionScope } from '../../core/extensions/types';
import { EditorNode } from '../../core/model/editor-node';
import { documentPlainText } from './count-text';
import { countWords } from './count-words';
import { CountMode, CounterExtensionOptions } from './count-options';
import { countCharacters, createCountLimitPlugin } from './plugins/count-limit-plugin';

/**
* Arguments that change one count read.
*
* Omit both fields to measure the whole document with the configured mode.
*
* @public
*/

export interface CountReadOptionsModel {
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

export interface CounterStorageModel {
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

