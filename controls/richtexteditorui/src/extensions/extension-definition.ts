/**
 * Public extension contract.
 *
 * `ExtensionDefinition` is the config passed to `editorDefineExtension()`. Every field
 * keeps the type the Headless Editor declares for it in `ExtensionConfig`, so the
 * config is valid input for the headless `defineExtension()` and no field type
 * is copied here. The types those fields use are re-exported from this module,
 * so an app imports them from `@syncfusion/ej2-richtexteditor-ui` alone.
 */

import { ExtensionConfig } from '@syncfusion/ej2-headless-editor';

/**
 * Config of a custom extension, passed to `editorDefineExtension()`.
 *
 * It is the headless `ExtensionConfig` limited to nine fields: `name`, `priority`,
 * `nodes`, `marks`, `inputRules`, `domSpecs`, `nodeViews`, `keyboardShortcuts`
 * and `commands`. Each field keeps its headless type.
 *
 * ```ts
 * const note: ExtensionDefinition = {
 *     name: 'note',
 *     nodes: () => [{ name: 'note', group: 'block', content: NodeContent.inline().zeroOrMore() }],
 *     domSpecs: () => ({ nodes: { note: { toDOM: () => ['div', { class: 'e-note' }, 0] } } })
 * };
 * new RichTextEditorUI({ extensions: [basicExtension, editorDefineExtension(note)] });
 * ```
 */
// eslint-disable-next-line @typescript-eslint/no-empty-interface
export interface ExtensionDefinition extends Pick<ExtensionConfig<object>,
'name' | 'priority' | 'nodes' | 'marks' | 'inputRules' | 'domSpecs' | 'nodeViews' | 'keyboardShortcuts' | 'commands' | 'selectNodeOnDelete'> {}

/**
 * Names of the fields `ExtensionDefinition` accepts. `editorDefineExtension()` rejects
 * any other key at run time, for JavaScript callers.
 *
 * @hidden
 */
export const EXTENSION_DEFINITION_FIELDS: string[] = [
    'name', 'priority', 'nodes', 'marks', 'inputRules', 'domSpecs', 'nodeViews', 'keyboardShortcuts', 'commands', 'selectNodeOnDelete'
];

/**
 * A command contributed by `ExtensionDefinition.commands`.
 *
 * This is the Headless Editor's own `Command` type, read from the `commands`
 * field of `ExtensionConfig`, because the Headless Editor does not export it
 * from its package entry.
 */
export type Command = ReturnType<NonNullable<ExtensionConfig<object>['commands']>>[number];

/**
 * Context passed to `Command.execute` and `Command.canExecute`: the Headless
 * Editor's own `CommandContext` type.
 */
export type CommandContext = Parameters<Command['execute']>[0];

/**
 * Optional metadata of a `Command`: the Headless Editor's own `CommandMeta` type.
 */
export type CommandMeta = NonNullable<Command['meta']>;

export type {
    NodeDefinition,
    NodeGroup,
    AttributeDefinition,
    MarkDefinition,
    InputRuleDefinition,
    InputRuleContext,
    ExtensionDOMSpecs,
    NodeDOMDescriptor,
    MarkDOMDescriptor,
    DOMOutputDescriptor,
    NodeViewConstructor,
    NodeViewDescriptor,
    ExtensionScope
} from '@syncfusion/ej2-headless-editor';

export { NodeContent } from '@syncfusion/ej2-headless-editor';
