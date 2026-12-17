import { ChildProperty, Event, Property, EmitType } from '@syncfusion/ej2-base';
import {CodeBlockLanguage,CodeBlockLanguageChangeEventArgs} from "./code-block-settings";

/**
 * Interface for a class CodeBlockSettings
 */
export interface CodeBlockSettingsModel {

    /**
     * Default language for new code blocks without an explicit language.
     * Existing language values are preserved even if the default changes.
     *
     * @type {string}
     * @default 'plaintext'
     */
    defaultLanguage?: string;

    /**
     * Dropdown options presented on each code block header.
     *
     * With an empty list, the dropdown is replaced by a read-only display of
     * the current language and selection is disabled.
     *
     * @type {CodeBlockLanguage[]}
     * @default []
     */
    languages?: CodeBlockLanguage[];

    /**
     * Raised once after a code block's language changed successfully
     * (via dropdown, API, or undo/redo).
     *
     * Non-cancelable. Cancellation remains in `beforeCommandExecute`.
     *
     * @event languageChange
     */
    languageChange?: EmitType<CodeBlockLanguageChangeEventArgs>;

}