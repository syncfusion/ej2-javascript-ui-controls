import { defineExtension } from '../../core/extensions/define-extension';
import { ExtensionDefinition, ExtensionScope } from '../../core/extensions/types';
import type { Command } from '../../core/commands/types';
import type { HeadlessEditor } from '../../headless-editor/headless-editor';
import type { FindReplaceStorage } from './types';
import { createSearchPlugin, SearchPluginHandle } from './plugins/search-plugin';
import { clearSearchHandle, registerSearchHandle } from './search-handle';
import { clearSearchSession } from './commands/search-session';
import {    clearSearchCommand,    findCommand,    findNextCommand,    findPreviousCommand,    replaceAllCommand,    replaceCommand,    setMatchCaseCommand,    setReplaceTermCommand,    setSearchInSelectionCommand,    setSearchTermCommand,    setUseRegexCommand,    setWholeWordCommand} from './editor-commands';

/**
* Options for highlight class names. Colors live in the theme, not here.
*/

export interface FindReplaceOptionsModel {
    /** Class applied to the active match. */
    activeClass?: string;
    /** Class applied to inactive matches. */
    matchClass?: string;
}

