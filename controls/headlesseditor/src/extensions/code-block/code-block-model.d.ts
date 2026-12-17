import { defineExtension } from '../../core/extensions/define-extension';
import { HeadlessEditor } from '../../headless-editor/index';
import type { NodeDefinition } from '../../core/schema/types/node-definition';
import type { AttributeDefinition } from '../../core/schema/types/attribute-definition';
import { NodeContent } from '../../core/schema/types/content-expression';
import type { Command } from '../../core/commands/types';
import {    DOMOutputDescriptor,    ExtensionDefinition,    ExtensionDOMSpecs,    ExtensionScope,    InputRuleDefinition,    NodeViewConstructor,    NodeViewDescriptor} from '../../core/extensions/types';
import { setCodeBlockCommand } from './commands/set-code-block';
import { toggleCodeBlockCommand } from './commands/toggle-code-block';
import { setCodeBlockLanguageCommand } from './commands/set-code-block-language';
import { indentCodeBlockCommand } from './commands/indent-code-block';
import { outdentCodeBlockCommand } from './commands/outdent-code-block';
import { clearCodeBlockCommand } from './commands/clear-code-block';
import { exitCodeCommand } from './commands/exit-code';
import { PMEditorState, PMResolvedPos, PMSelection } from '../../pm/pm-guard';
import { findCodeBlockDepth } from './helper';
import { createNodeRule } from '../inputrules/insert-input-rule';

/**
* Configuration object for the code block extension.
*/

export interface CodeBlockOptionsModel {
    /**
    * Prefix prepended to the language identifier when rendering the
    * `<code>` class attribute (e.g. `'language-'`).
    * Set to `null` to disable language class emission entirely.
    */
    languageClassPrefix?: string | null;
    /**
    * Default language applied when a code block has no language set.
    * Always defined; defaults to `'plaintext'`.
    */
    defaultLanguage?: string;
    /**
    * Whether Tab / Shift-Tab indent the current line. Default `false`.
    */
    enableTabIndentation?: boolean;
    /**
    * Number of spaces a single Tab keypress inserts / Shift-Tab removes.
    */
    tabSize?: number;
    /**
    * Whether triple-Enter exits the code block. Default `true`.
    */
    exitOnTripleEnter?: boolean;
    /**
    * Whether ArrowUp at the first line exits upward. Default `true`.
    */
    exitOnArrowUp?: boolean;
    /**
    * Whether ArrowDown at the last line exits downward. Default `true`.
    */
    exitOnArrowDown?: boolean;
    /**
    * HTML attributes merged onto the outer `<pre>` element.
    */
    htmlAttributes?: Readonly<Record<string, string>>;
    /**
    * Optional custom NodeView factory for rendering code block headers.
    * Receives PM attrs and returns a `Record<string, NodeViewConstructor>`
    * keyed by node type name (same signature as the `nodeViews` capability).
    */
    addNodeView?: () => Record<string, NodeViewConstructor>;
}

