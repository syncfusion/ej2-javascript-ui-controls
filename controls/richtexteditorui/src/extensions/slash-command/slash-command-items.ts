import { ISlashCommandModel, IModuleSlashCommandModel } from './interface';

/**
 * The default predefined slash command data model.
 *
 * The `subCommand` for each item mirrors the canonical
 * {@link EditorCommandName} (see `src/controller/interface.ts`) consumed by
 * the headless editor's block / list plugins
 * (see `src/extensions/formats/plugin/block-formats.ts` and `src/extensions/list/plugin/list-formats.ts`). Mapping
 * the slash command directly to the editor command name lets
 * `SlashCommand.handleSelect` dispatch the action through the editor's
 * `executeCommand` gateway so it actually mutates the document.
 *
 * The `iconCss` values reference glyphs defined in
 * `@syncfusion/ej2-base/styles/<theme>.css` (e.g. `e-icons e-paragraph`,
 * `e-icons e-heading-1`). The `e-icons` base class is required for the
 * icon font to render; omitting it produces an empty icon box.
 *
 * @hidden
 */
export const defaultSlashCommandDataModel: ISlashCommandModel[] = [
    { command: 'Emoji', subCommand: 'emojiPicker', type: 'Inline', iconCss: 'e-icons e-emoji' },
    { command: 'Paragraph', subCommand: 'paragraph', type: 'Basic Block', iconCss: 'e-icons e-paragraph' },
    { command: 'Heading 1', subCommand: 'heading1', type: 'Basic Block', iconCss: 'e-icons e-heading-1' },
    { command: 'Heading 2', subCommand: 'heading2', type: 'Basic Block', iconCss: 'e-icons e-heading-2' },
    { command: 'Heading 3', subCommand: 'heading3', type: 'Basic Block', iconCss: 'e-icons e-heading-3' },
    { command: 'Heading 4', subCommand: 'heading4', type: 'Basic Block', iconCss: 'e-icons e-heading-4' },
    { command: 'NumberedList', subCommand: 'numberedList', type: 'Basic Block', iconCss: 'e-icons e-list-ordered' },
    { command: 'BulletList', subCommand: 'bulletList', type: 'Basic Block', iconCss: 'e-icons e-list-unordered' },
    { command: 'Blockquote', subCommand: 'blockQuote', type: 'Basic Block', iconCss: 'e-icons e-blockquote' },
    { command: 'Checklist', subCommand: 'checklist', type: 'Basic Block', iconCss: 'e-icons e-checklist' },
    { command: 'Info', subCommand: 'calloutInfo', type: 'Basic Block', iconCss: 'e-icons e-circle-info'},
    { command: 'Warning', subCommand: 'calloutWarning', type: 'Basic Block', iconCss: 'e-icons e-warning'},
    { command: 'Error', subCommand: 'calloutError', type: 'Basic Block', iconCss: 'e-icons e-circle-close'},
    { command: 'Success', subCommand: 'calloutSuccess', type: 'Basic Block', iconCss: 'e-icons e-circle-check'},
    { command: 'Note', subCommand: 'calloutNote', type: 'Basic Block', iconCss: 'e-icons e-notes'},
    { command: 'Collapsible Paragraph', subCommand: 'collapsibleParagraph', type: 'Basic Block', iconCss: 'e-icons e-collapsible-paragraph' },
    { command: 'Collapsible Heading 1', subCommand: 'collapsibleHeading1', type: 'Basic Block', iconCss: 'e-icons e-collapsible-heading-1' },
    { command: 'Collapsible Heading 2', subCommand: 'collapsibleHeading2', type: 'Basic Block', iconCss: 'e-icons e-collapsible-heading-2' },
    { command: 'Collapsible Heading 3', subCommand: 'collapsibleHeading3', type: 'Basic Block', iconCss: 'e-icons e-collapsible-heading-3' },
    { command: 'Collapsible Heading 4', subCommand: 'collapsibleHeading4', type: 'Basic Block', iconCss: 'e-icons e-collapsible-heading-4' }
];

/**
 * The injectible slash command data model for media and insertion modules.
 *
 * @hidden
 */
export const injectableSlashCommandDataModel: IModuleSlashCommandModel[] = [
    { command: 'Link', subCommand: 'InsertLink', type: 'Inline', module: 'Link', iconCss: 'e-icons e-link' },
    { command: 'Image', subCommand: 'InsertImage', type: 'Media', module: 'Image', iconCss: 'e-icons e-image' },
    { command: 'Table', subCommand: 'InsertTable', type: 'Basic Block', module: 'Table', iconCss: 'e-icons e-table' }
];
