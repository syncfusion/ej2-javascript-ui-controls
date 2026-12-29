/**
 * Code block settings model and language event definitions.
 *
 * Consumed by `RichTextEditorUI.codeBlockSettings` and by the injectable
 * `CodeBlock` UI module.
 */
import { ChildProperty, Event, Property, EmitType } from '@syncfusion/ej2-base';

/**
 * Single entry exposed in the {@link CodeBlockSettings.languages} dropdown.
 */
export interface CodeBlockLanguage {
    /**
     * Stable identifier passed to the headless editor language command.
     */
    language: string;
    /**
     * Display label for the dropdown item.
     */
    label: string;
}

/**
 * Payload raised when the language applied to a particular code block changes
 * successfully. Fired once per successful language change.
 */
export interface CodeBlockLanguageChangeEventArgs {
    /**
     * New language applied to the block.
     */
    language: string;
    /**
     * Language that was applied before the change.
     *
     * `null` indicates the block had no prior language.
     */
    previousLanguage: string;
    /**
     * Plain text content of the block (whitespace and line breaks preserved).
     */
    code: string;
    /**
     * DOM element wrapping the affected code block.
     */
    codeBlock: HTMLElement;
    /**
     * `true` when the change was caused by direct user interaction
     * (dropdown selection). `false` when triggered through API, undo/redo,
     * or initial program-state sync.
     */
    isInteracted?: boolean;
}

/**
 * Configuration object for code-block language selection and copy behavior.
 *
 * Owned by `RichTextEditorUI.codeBlockSettings`. Used by the injectable
 * `CodeBlock` UI module.
 */
export class CodeBlockSettings extends ChildProperty<CodeBlockSettings> {

    /**
     * Default language for new code blocks without an explicit language.
     * Existing language values are preserved even if the default changes.
     *
     * @type {string}
     * @default 'plaintext'
     */
    @Property('plaintext')
    public defaultLanguage: string;

    /**
     * Dropdown options presented on each code block header.
     *
     * With an empty list, the dropdown is replaced by a read-only display of
     * the current language and selection is disabled.
     *
     * @type {CodeBlockLanguage[]}
     * @default []
     */
    @Property([])
    public languages: CodeBlockLanguage[];

    /**
     * Raised once after a code block's language changed successfully
     * (via dropdown, API, or undo/redo).
     *
     * Non-cancelable. Cancellation remains in `beforeCommandExecute`.
     *
     * @event languageChange
     */
    @Event()
    public languageChange: EmitType<CodeBlockLanguageChangeEventArgs>;
}

/**
 * Default list of code block languages supported by the editor.
 *
 * Exposed so consumers can spread/extend it without redefining the array.
 */
export const codeBlockList: CodeBlockLanguage[] = [
    { language: 'plaintext', label: 'Plain text' },
    { language: 'c', label: 'C' },
    { language: 'csharp', label: 'C#' },
    { language: 'cpp', label: 'C++' },
    { language: 'css', label: 'CSS' },
    { language: 'diff', label: 'Diff' },
    { language: 'html', label: 'HTML' },
    { language: 'java', label: 'Java' },
    { language: 'javascript', label: 'JavaScript' },
    { language: 'php', label: 'PHP' },
    { language: 'python', label: 'Python' },
    { language: 'ruby', label: 'Ruby' },
    { language: 'sql', label: 'SQL' },
    { language: 'typescript', label: 'TypeScript' },
    { language: 'xml', label: 'XML' }
];
