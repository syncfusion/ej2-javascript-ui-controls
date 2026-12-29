import { defineExtension } from '../../core/extensions/define-extension';
import {    ExtensionDefinition,    ExtensionScope} from '../../core/extensions/types';

/**
* A list-type configuration: pairs a list-item type name with the names
* of the list-container node types it can live inside.
*
* Mirrors Tiptap's `listTypes: Array<{ itemName, wrapperNames }>` option.
*/

export interface ListKeymapTypeEntryModel {
    /**
    * A list-type configuration: pairs a list-item type name with the names
    * of the list-container node types it can live inside.
    *
    * Mirrors Tiptap's `listTypes: Array<{ itemName, wrapperNames }>` option.
    */
    itemName: string;
    wrapperNames: readonly string[];
}

/**
* Options accepted by the List Keymap extension.
*/

export interface ListKeymapExtensionOptionsModel {
    /**
    * List-type configurations. Each entry pairs an item node name with
    * the list wrappers it can live in. The keymap iterates the entries
    * in order and stops at the first one whose schema types exist and
    * whose commands succeed.
    */
    listTypes?: readonly ListKeymapTypeEntry[];
}

