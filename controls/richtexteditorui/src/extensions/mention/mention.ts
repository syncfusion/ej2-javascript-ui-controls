/**
 * Mention extension.
 *
 * Pairs the Headless Editor `mentionExtension` (inline atomic `mention` node,
 * `insertMention` command, serialization, paste policy) with the RTE
 * `MentionModule` (Syncfusion Mention popup, range session, events).
 *
 * It is part of `standardExtension` and loads without the slash command. Configure it with
 * `mentionSettings`. It is not part of the basic preset, because the list of users that may be
 * mentioned always comes from the application.
 */
import { ExtensionDefinition, mentionExtension as headlessMention, MentionOptions } from '@syncfusion/ej2-headless-editor';
import { L10n } from '@syncfusion/ej2-base';
import { RichTextEditorUI } from '../../richtexteditor-ui/richtexteditor-ui';
import { defaultLocale } from '../../richtexteditor-ui/model/default-locale';
import { EditorExtensionDefinition, bindExtension, defineExtensionExport } from '../define';
import { MentionModule } from './mention-module';

function createMentionExtension(editor: RichTextEditorUI): ExtensionDefinition<Object> {
    return bindExtension(editor, headlessMention as unknown as ExtensionDefinition<Object>, {
        defineOptions(): MentionOptions {
            const settings: RichTextEditorUI['mentionSettings'] = editor.mentionSettings;
            const l10n: L10n = new L10n('richtexteditor-ui', defaultLocale, editor.locale);
            return {
                char: settings.mentionChar || '@',
                pastePolicy: settings.pastePolicy === 'trusted' ? 'trusted' : 'text',
                ariaLabel: (label: string): string => l10n.getConstant('mentionAriaLabel').replace('{0}', label)
            };
        }
    }, (editor: RichTextEditorUI): void => {
        editor.mentionModule = new MentionModule(editor);
    });
}

/**
 * Mention extension for the `extensions` property. Configure it with `mentionSettings`.
 */
export const mentionExtension: EditorExtensionDefinition = defineExtensionExport(
    headlessMention as unknown as ExtensionDefinition<Object>, createMentionExtension
);
