/**
 * Find and Replace extension.
 *
 * TipTap-style optional feature. The editor core does not import this module.
 * Registering `findReplaceExtension` installs the search plugin, commands,
 * and `editor.storage.findReplace`. Without it, the editor still edits and
 * the storage entry is undefined.
 */

import { defineExtension } from '../../core/extensions/define-extension';
import { ExtensionDefinition, ExtensionScope } from '../../core/extensions/types';
import type { Command } from '../../core/commands/types';
import type { HeadlessEditor } from '../../headless-editor/headless-editor';
import type { FindReplaceStorage } from './types';
import { createSearchPlugin, SearchPluginHandle } from './plugins/search-plugin';
import { clearSearchHandle, registerSearchHandle } from './search-handle';
import { clearSearchSession } from './commands/search-session';
import {
    clearSearchCommand,
    findCommand,
    findNextCommand,
    findPreviousCommand,
    replaceAllCommand,
    replaceCommand,
    setMatchCaseCommand,
    setReplaceTermCommand,
    setSearchInSelectionCommand,
    setSearchTermCommand,
    setUseRegexCommand,
    setWholeWordCommand
} from './editor-commands';

/**
 * Options for highlight class names. Colors live in the theme, not here.
 */
export interface FindReplaceOptions {
    /** Class applied to the active match. */
    activeClass?: string;
    /** Class applied to inactive matches. */
    matchClass?: string;
}

/**
 * Find and Replace extension definition.
 *
 * Hosts opt in the same way TipTap hosts add `FindAndReplace`:
 *
 * ```typescript
 * HeadlessEditor.create({
 *   extensions: [basicExtensions, findReplaceExtension]
 * });
 * editor.commands.setSearchTerm('cat');
 * editor.storage.findReplace.results;
 * ```
 */
export const findReplaceExtension: ExtensionDefinition<FindReplaceOptions, FindReplaceStorage> =
    defineExtension<FindReplaceOptions, FindReplaceStorage>({
        name: 'findReplace',

        defineOptions(): FindReplaceOptions {
            return {
                activeClass: 'e-find-active-match',
                matchClass: 'e-find-match'
            };
        },

        addStorage(): FindReplaceStorage {
            return {
                searchTerm: '',
                replaceTerm: '',
                matchCase: false,
                useRegex: false,
                wholeWord: false,
                searchInSelection: false,
                results: [],
                currentIndex: null,
                valid: true
            };
        },

        commands(): Command[] {
            return [
                setSearchTermCommand,
                findCommand,
                findNextCommand,
                findPreviousCommand,
                replaceCommand,
                replaceAllCommand,
                clearSearchCommand,
                setReplaceTermCommand,
                setMatchCaseCommand,
                setUseRegexCommand,
                setWholeWordCommand,
                setSearchInSelectionCommand
            ];
        },

        plugins(this: ExtensionScope<FindReplaceOptions, FindReplaceStorage>): readonly unknown[] {
            const editor: HeadlessEditor | undefined = this.editor;
            const handle: SearchPluginHandle = createSearchPlugin();
            if (editor) {
                registerSearchHandle(editor, handle);
            }
            return handle.plugins;
        },


        onDestroy(this: ExtensionScope<FindReplaceOptions, FindReplaceStorage>): void {
            const editor: HeadlessEditor | undefined = this.editor;
            if (!editor) {
                return;
            }
            clearSearchSession(editor);
            clearSearchHandle(editor);
        }
    });

export default findReplaceExtension;
