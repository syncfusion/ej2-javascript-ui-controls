import { Component, INotifyPropertyChanged, Property, NotifyPropertyChanges, setStyleAttribute, formatUnit, L10n, Event, EmitType, removeClass, isNullOrUndefined as isNOU, addClass, Complex, print, ModuleDeclaration, EventHandler, isNullOrUndefined, closest, initializeTelemetry, select, Browser, attributes } from '@syncfusion/ej2-base';import { FormatPainterStateChangeEventArgs, FormatPaintedEventArgs } from './interface';import { BlurEventArgs, ChangeEventArgs, SelectionChangedEventArgs, FocusEventArgs, FullScreenMode, UpdatedToolbarStatusEventArgs } from './interface';import { ToolbarSettings, FontSize, FontFamily, Format, LineHeight } from './model/toolbar-settings';import { ToolbarSettingsModel, FontSizeModel, FontFamilyModel, FormatModel, LineHeightModel } from './model/toolbar-settings-model';import { FontColorModel, BackgroundColorModel } from './model/color-picker-settings-model';import { FontColor, BackgroundColor } from './model/color-picker-settings';import { ToolbarItemUpdate, ToolbarItem } from './model/toolbar.types';import { DocumentRoot, DocumentChangedEventArgs } from '@syncfusion/ej2-headless-editor';import { ListSettings } from './model/list-settings';import { ListSettingsModel } from './model/list-settings-model';import { ToolbarModule } from './module/toolbar';import { reconcileToolbarItems } from './model/toolbar-reconciler';import { IToolbar } from '../base/toolbar-interface';import { IEditorCoreOptions } from '../core/base/interface';import { EditorCore } from '../core/base/editor-core';import { updateInlineStyleProperties } from '../extensions/core/core';import { EditorController } from '../controller/editor-controller';import { BeforeCommandExecuteEventArgs, CommandExecutedEventArgs, BeforeKeyActionEventArgs } from '../common/command-catalog';import * as classes from '../common/classes';import * as constant from '../common/constant';import { BeforeDialogOpenEventArgs, BeforeDialogCloseEventArgs, BeforePopupOpenEventArgs, BeforePopupCloseEventArgs, BeforeFileUploadEventArgs, FileUploadingEventArgs, FileSelectedEventArgs, FileUploadSuccessEventArgs, FileUploadFailedEventArgs, FileRemovingEventArgs, BeforeFileDropEventArgs, ResizeStartEventArgs, ResizingEventArgs, ResizeStopEventArgs, ExportingEventArgs, PasteCleanupArgs, BeforeSidebarOpenEventArgs, BeforeSidebarCloseEventArgs , AIPromptContextType, AIPromptSendEventArgs, AIResponseErrorEventArgs } from '../common/interface';import { Locale } from '../base/service/locale';import { QuickToolbarSettings } from './model/quick-toolbar-settings';import { QuickToolbarSettingsModel } from './model/quick-toolbar-settings-model';import { LinkSettings } from './model/link-settings';import { LinkSettingsModel } from './model/link-settings-model';import { TableSettings } from './model/table-settings';import { TableSettingsModel } from './model/table-settings-model';import { getScrollableParent } from '@syncfusion/ej2-popups';import { QuickToolbarModule } from './module/quick-toolbar';import { ValueFormat } from './interface';import { EditorExtension } from '../extensions/ui-extension';import { ExtensionManager } from './extension';import { KeyBindingRegistry } from './module/keybindings';import { IExtensionInstances } from '../extensions/extension-instances';import { ImportExportModule } from '../extensions/import-export/import-export-module';import { EmojiSettings } from './model/emoji-settings';import { EmojiSettingsModel } from './model/emoji-settings-model';import type { EmojiModule } from '../extensions/emoji/emoji-module';import { SlashCommandSettings } from './model/slash-command-settings';import { SlashCommandSettingsModel } from './model';import { MentionSettings } from './model/mention-settings';import { MentionSettingsModel } from './model/mention-settings-model';import { InteractionSettings } from './model/interaction-settings';import { InteractionSettingsModel } from './model/interaction-settings-model';import { ImageSettings } from './model/image-settings';import { ImageSettingsModel } from './model/image-settings-model';import { VideoSettings } from './model/video-settings';import { VideoSettingsModel } from './model/video-settings-model';import { AudioSettings } from './model/audio-settings';import { AudioSettingsModel } from './model/audio-settings-model';import { DialogSettings } from './model/dialog-settings';import { DialogSettingsModel } from './model/dialog-settings-model';import { SidebarSettings } from './model/sidebar-settings';import { SidebarSettingsModel } from './model/sidebar-settings-model';import { CodeBlockSettings } from './model/code-block-settings';import { CodeBlockSettingsModel } from './model/code-block-settings-model';import { ImportExportSettings } from './model/import-export-settings';import { ImportExportSettingsModel } from './model/import-export-settings-model';import { PasteCleanupSettings } from './model/paste-cleanup-settings';import { PasteCleanupSettingsModel } from './model/paste-cleanup-settings-model';import { CounterSettings } from './model/counter-settings';import { CounterSettingsModel } from './model/counter-settings-model';import { CommentSettings } from './model/comment-settings';import { CommentSettingsModel } from './model/comment-settings-model';import { TrackChangesSettings } from './model/track-changes-settings';import { TrackChangesSettingsModel } from './model/track-changes-settings-model';import { VersionHistorySettings } from './model/version-history-settings';import { VersionHistorySettingsModel } from './model/version-history-settings-model';import { AIAssistSettings } from './model/ai-assist-settings';import { AIAssistSettingsModel } from './model/ai-assist-settings-model';import { CollaborationSettings } from './model/collaboration-settings';import { CollaborationSettingsModel } from './model/collaboration-settings-model';import { ResizeSettings } from './model/resize-settings';import { ResizeSettingsModel } from './model/resize-settings-model';import { ClearFormatSettings } from './model/clear-format-settings';import { ClearFormatSettingsModel, FormatPainterSettingsModel } from './model';import { FormatPainterSettings } from './model/format-painter-settings';import { EditorDocument } from './types/editor-document';import { ServiceLocator } from '../base/service/service-locator';import * as events from '../common/constant';import { CommandExecutor } from './command-builder';import { EditorUi } from './editor-ui';import { FormattingState, FormattingStateService } from '../common/services/formatting-state.service';import * as CLS from '../base/classes';import { EditorKeyBindingAction, EditorKeyBindingMap } from './model/key-bindings';import { BaseQuickToolbar } from '../base/renderer/base-quick-toolbar';import { CustomUserAgentData } from '../common/user-agent';import { DialogType, ModalMode } from '../common/enum';
import {ComponentModel} from '@syncfusion/ej2-base';

/**
 * Interface for a class RichTextEditorUI
 */
export interface RichTextEditorUIModel extends ComponentModel{

    /**
     * Defines whether the Rich Text Editor is enabled or disabled.
     * A disabled editor is non-interactive: all toolbar items are disabled and input is prevented.
     * The editable area is also disabled.
     *
     * @default true
     */
    enabled?: boolean;

    /**
     * Defines a boolean value that specifies whether the read-only mode is enabled for the Rich Text Editor,
     * which prevents the user from modifying the content but allows them to read it.
     * When set to `true`, the toolbar items are disabled.
     *
     * @default false
     */
    readOnly?: boolean;

    /**
     * Enable or disable form support for the Rich Text Editor UI. When set to `true`, a hidden backing `<textarea>`
     * element is created and maintained to support HTML form submission and framework bindings. The textarea acts
     * as the canonical value carrier for form submission and framework data binding, while the `inputElement`
     * property exposes the actual `contenteditable="true"` editable surface for framework bindings.
     *
     * When `enableFormSupport` is `true`:
     * - A hidden `<textarea>` is rendered alongside the editor (visually hidden with `display: none`).
     * - The textarea participates in form submission and carries the editor's current content.
     * - The textarea's value is synchronized with the editor on each `change` event.
     * - The form's native `reset` event listener is bound, restoring both the editor and textarea to `defaultValue`.
     * - A public `reset()` API provides programmatic access to the same reset behavior.
     *
     * When `enableFormSupport` is `false`:
     * - No `<textarea>` is created or rendered.
     * - No form-level listeners are wired.
     * - The component remains functional as a contenteditable editor.
     * - Framework bindings (e.g., `ngModel`, `v-model`) connect directly to the editor's root element.
     *
     * @default false
     */
    enableFormSupport?: boolean;

    /**
     * Sets the Rich Text Editor width. The width can be specified in pixels, percentages, or other valid CSS units.
     * When set to `'100%'`, the editor expands to fill its parent container width.
     *
     * @aspType string
     * @default '100%'
     */
    width?: string | number;

    /**
     * Sets the Rich Text Editor height. The height can be specified in pixels, percentages, or other valid CSS units.
     * When set to `'auto'`, the height adjusts automatically based on the content.
     *
     * @aspType string
     * @default 'auto'
     */
    height?: string | number;

    /**
     * Specifies the layout used by the editor while it is in full-screen mode.
     * The `'fullView'` mode lets the content use the full width of the viewport.
     * The `'document'` mode shows the content as a centred document surface.
     * The property can be changed while the editor is in full-screen mode; the
     * layout is updated without leaving full-screen mode.
     *
     * @default 'fullView'
     */
    fullScreenMode?: FullScreenMode;

    /**
     * Sets the placeholder text displayed in the editor's editable area when it is empty. The placeholder provides
     * a hint to users about the expected content or format.
     *
     * @default ''
     */
    placeholder?: string;

    /**
     * Sets custom HTML attributes on the Rich Text Editor root element. This property accepts a key-value pair
     * object where keys are attribute names and values are attribute values.
     *
     * @default {}
     */
    htmlAttributes?: { [key: string]: string };

    /**
     * Enables persistence for the Editor state. When set to `true`, the editor state (including content)
     * is persisted across page reloads using the browser's local storage.
     *
     * @default false
     */
    enablePersistence?: boolean;

    /**
     * Specifies custom CSS classes to be applied to the Rich Text Editor root element. Multiple classes can be
     * separated by spaces to apply multiple CSS classes for custom styling.
     *
     * @default ''
     */
    cssClass?: string;

    /**
     * Overrides the registered editor keyboard bindings.
     * On macOS, configured `ctrl` modifiers are mapped to the equivalent
     * Command modifier automatically; separate Mac bindings are not required.
     */
    keyBindings?: EditorKeyBindingMap;

    /**
     * Editor content.
     *
     * The accepted type depends on `valueFormat`:
     *  - `'html'`: an HTML string.
     *  - `'json'`: an `EditorDocument` object.
     *  - `'markdown'`: a Markdown string. Requires the `markdownExtension`.
     *
     * @see {@link ValueFormat}
     */
    value?: string | EditorDocument;

    /**
     * Specifies the format used by the `value` property and getter methods. Controls how the editor content
     * is serialized and deserialized.
     * ```props
     * html :- The value is an HTML string representation of the editor content.
     * json :- The value is an EditorDocument object representing the document structure.
     * markdown :- The value is a Markdown string representation of the editor content. Requires the `markdownExtension`.
     * ```
     *
     * @default 'json'
     */
    valueFormat?: ValueFormat;

    /**
     * Specifies the delay in milliseconds after the latest document edit before change fires.
     * Edits during the interval are coalesced. Blur immediately flushes a pending change.
     * Runtime updates apply to subsequent edits; an already scheduled change keeps its delay.
     * Non-positive or null values use the default interval.
     *
     * @default 10000
     */
    saveInterval?: number;

    /**
     * Sets the locale (language and region) for the Rich Text Editor. This affects the language of
     * toolbar tooltips, placeholder text, dialog labels, and error messages displayed in the editor.
     *
     * @default 'en-US'
     */
    locale?: string;

    /**
     * Enables right-to-left (RTL) text direction for the Rich Text Editor. When set to `true`, the editor layout,
     * toolbar, and content direction are flipped to support RTL languages like Arabic and Hebrew.
     *
     * @default false
     */
    enableRtl?: boolean;

    /**
     * Specifies the maximum number of undo history steps stored in the editor. Each step corresponds to a user action
     * or batch of compatible adjacent actions. The history can temporarily contain more entries than the configured limit.
     * Older entries are removed when the 20-entry overflow threshold is reached and the history is updated.
     *
     * @default 30
     */
    undoRedoSteps?: number;

    /**
     * Specifies the time interval in milliseconds used by the editor to group compatible adjacent changes into a
     * single undo/redo step. Changes that occur within this interval are grouped together, creating a single undoable action.
     * This improves the user experience by preventing excessive undo steps for rapid consecutive changes.
     *
     * @default 300
     */
    undoRedoTimer?: number;

    /**
     * Extensions loaded by this editor. An empty list loads `basicExtension`.
     *
     * Accepts extension handles (`EditorExtensionDefinition`): the built-in
     * extension exports, the presets, and the results of `editorDefineExtension()` and
     * `editorDefineUIExtension()`. A Headless Editor extension definition is passed to
     * the headless editor unchanged.
     *
     * @default [basicExtension]
     */
    extensions?: EditorExtension[];

    /**
     * Defines the Toolbar settings of the Rich Text Editor. This property controls the toolbar configuration,
     * including the items displayed, their grouping, and visibility. Use this to customize toolbar appearance
     * and behavior based on your application's requirements.
     *
     * {% codeBlock src='richtexteditor-ui/toolbar-settings/index.md' %}{% endcodeBlock %}
     *
     * @default
     * {
     *   items: ['Undo', 'Redo', '|', 'Bold', 'Italic', 'Underline', 'Strikethrough', '|', 'Formats', 'Quote', '|',
     *           'NumberFormatList', 'BulletFormatList', '|', 'Link', '|', 'HorizontalLine', 'InlineCode']
     *   enable: true,
     *   type: 'Auto',
     *   position: 'Top',
     *   enableFloating: true,
     *   floatingOffset: 0
     * }
     */
    toolbarSettings?: ToolbarSettingsModel;

    /**
     * Defines the font size settings of the Rich Text Editor. Configures the font size dropdown items,
     * default font size selection, and the width of the font size dropdown in the toolbar.
     *
     * {% codeBlock src='richtexteditor-ui/font-size/index.md' %}{% endcodeBlock %}
     *
     * @default
     * {
     *   items: [
     *     { text: 'Default', value: 'Default' },
     *     { text: '8', value: '8px' },
     *     { text: '10', value: '10px' },
     *     { text: '12', value: '12px' },
     *     { text: '14', value: '14px' },
     *     { text: '16', value: '16px' },
     *     { text: '18', value: '18px' },
     *     { text: '24', value: '24px' }
     *   ]
     * }
     */
    fontSize?: FontSizeModel;

    /**
     * Defines the font family settings of the Rich Text Editor. Configures the font family dropdown items,
     * default font family selection, and the width of the font family dropdown in the toolbar.
     *
     * {% codeBlock src='richtexteditor-ui/font-family/index.md' %}{% endcodeBlock %}
     *
     * @default
     * {
     *   items: [
     *     { text: 'Default', value:'Default' },
     *     { text: 'Arial', value: 'Arial' },
     *     { text: 'Helvetica', value: 'Helvetica' },
     *     { text: 'Times New Roman', value: 'Times New Roman' },
     *     { text: 'Courier New', value: 'Courier New' }
     *   ]
     * }
     */
    fontFamily?: FontFamilyModel;

    /**
     * Specifies the inline CSS style properties allowed when parsing content. This applies to the value
     * property, content inserted using commands().insertContent(), and pasted content. When null or
     * undefined, the default allowlist is used. A configured array replaces the default allowlist, while
     * an empty array retains only the structural list-style-type and list-style properties.
     * Layout properties such as position, top, left, right, overflow, visibility, display, and flex-direction
     * can cause content to escape or alter the editing surface, so add them only when necessary.
     *
     * @type {string[]}
     * @default ['background', 'background-color', 'border', 'border-bottom', 'border-left', 'border-radius', 'border-right', 'border-style', 'border-top', 'border-width', 'border-color', 'border-top-color', 'border-top-width', 'border-top-style', 'border-right-color', 'border-right-width', 'border-right-style', 'border-bottom-color', 'border-bottom-width', 'border-bottom-style', 'border-left-color', 'border-left-width', 'border-left-style', 'clear', 'color', 'direction', 'font', 'font-family', 'font-size', 'font-weight', 'font-style', 'font-variant', 'font-variant-caps', 'height', 'letter-spacing', 'word-spacing', 'line-height', 'list-style-type', 'margin', 'margin-top', 'margin-left', 'margin-right', 'margin-bottom', 'max-height', 'max-width', 'min-height', 'min-width', 'padding', 'padding-bottom', 'padding-left', 'padding-right', 'padding-top', 'table-layout', 'text-align', 'text-decoration', 'text-decoration-line', 'text-transform', 'text-indent', 'vertical-align', 'white-space', 'width', 'border-collapse', 'border-spacing']
     */
    allowedCssProperties?: string[];

    /**
     * Defines the line height settings of the Rich Text Editor. Configures the line height dropdown items,
     * the default line height, and the width of the line height dropdown in the toolbar.
     *
     * A numeric value is a unitless CSS multiplier (for example `1.5`). Selecting `Default` removes the
     * line-height attribute so the block inherits its stylesheet line height.
     *
     * {% codeBlock src='richtexteditor-ui/line-height/index.md' %}{% endcodeBlock %}
     *
     * @default
     * {
     *   supportAllValues: false,
     *   items: [
     *     { text: 'Default', value: 'Default' },
     *     { text: '1', value: '1' },
     *     { text: '1.15', value: '1.15' },
     *     { text: '1.5', value: '1.5' },
     *     { text: '2', value: '2' },
     *     { text: '2.5', value: '2.5' },
     *     { text: '3', value: '3' }
     *   ]
     * }
     */
    lineHeight?: LineHeightModel;

    /**
     * Defines the Quick Toolbar settings of the Rich Text Editor.
     *
     * The quick toolbar is a contextual popup toolbar that appears next to the
     * current text selection within the editable area, providing fast access to
     * the most relevant formatting commands without moving focus back to the
     * main toolbar.
     *
     * Use this property to:
     * * Toggle the quick toolbar on or off via {@link QuickToolbarSettings.enable|enable}.
     * * Configure the items displayed on text selection via
     *   {@link QuickToolbarSettings.text|text}.
     * * Control popup attachment via {@link QuickToolbarSettings.enableAppendToBody|appendToBody}
     *   to avoid clipping inside narrow or scroll-constrained containers.
     * * Configure the items displayed for selected images via
     *   {@link QuickToolbarSettings.image|image}.
     * * Configure the items displayed for selected links via
     *   {@link QuickToolbarSettings.link|link}.
     * * Configure the items displayed for selected tables via
     *   {@link QuickToolbarSettings.table|table}.
     *
     * {% codeBlock src='richtexteditor-ui/quicktoolbar-settings/index.md' %}{% endcodeBlock %}
     *
     * @default
     * {
     *   enable: true,
     *   text: null,
     *   image: ['AltText', 'Caption', '|', 'Align', 'Display', 'WrapText', '|', 'Dimension', 'Replace', 'Remove'],
     *   table: ['Row', 'Column', '|', 'CellBackgroundColor', 'Align', 'VerticalAlign', 'Styles', '|', 'Remove'],
     *   link: ['Open', 'Copy', 'Edit', 'Remove']
     * }
     */
    quickToolbarSettings?: QuickToolbarSettingsModel;

    /**
     * Defines the Link settings of the Editor.
     *
     * The link settings govern how hyperlinks are created, normalized, and
     * validated within the editable area — covering automatic link creation
     * when a URL is pasted over selected text, the default target applied
     * to newly created links, protocol normalization for external URLs,
     * and validation of accepted protocols.
     *
     * Use this property to:
     * * Toggle automatic link creation on paste via {@link LinkSettings.linkOnPaste|linkOnPaste}.
     * * Configure the default target for newly created links via
     *   {@link LinkSettings.defaultTarget|defaultTarget}.
     * * Control protocol normalization for URLs missing a protocol via
     *   {@link LinkSettings.autoPrependProtocol|autoPrependProtocol} and
     *   {@link LinkSettings.defaultProtocol|defaultProtocol}.
     * * Restrict accepted URL protocols via {@link LinkSettings.allowedProtocols|allowedProtocols}
     *   to guard against unsafe schemes such as `javascript:`.
     *
     * {% codeBlock src='richtexteditor-ui/link-settings/index.md' %}{% endcodeBlock %}
     *
     * @default
     * {
     *   linkOnPaste: true,
     *   defaultTarget: '_blank',
     *   autoPrependProtocol: true,
     *   defaultProtocol: 'https',
     *   allowedProtocols: ['http', 'https', 'mailto', 'tel']
     * }
     */
    linkSettings?: LinkSettingsModel;

    /**
     * Configures the Table insertion feature. Controls whether table cells can be resized after insertion and whether row numbers are shown on tables.
     *
     * {% codeBlock src='richtexteditor-ui/table-settings/index.md' %}{% endcodeBlock %}
     *
     * @default
     * {
     *   resize: true,
     *   freezeRowMode: 'pushOff',
     *   showRowNumbers: false
     * }
     */
    tableSettings?: TableSettingsModel;

    /**
     * Configures the font color picker settings in the Rich Text Editor. This property controls the color palette,
     * default color selection, color picker mode (Palette or Picker), number of columns in the palette, mode switcher
     * visibility, and recent colors functionality shown in the FontColor toolbar item.
     *
     * {% codeBlock src='richtexteditor-ui/font-color/index.md' %}{% endcodeBlock %}
     *
     * @default
     * {
     *   default: '#DC2626',
     *   mode: 'Palette',
     *   columns: 5,
     *   modeSwitcher: false,
     *   showRecentColors: true,
     *   preset: {
     *     'Custom': ['#000000', '#FFFFFF', '#DC2626', '#B8590D', '#8C7000', '#5B21B6', '#4D700F', '#1F7333', '#146B52', '#0D6666', '#0A6185', '#1A5499', '#2640A6', '#383399', '#612E9E', '#732494', '#941F6B', '#9E2447', '#992938', '#704724', '#7A612E', '#5C611F', '#404C61', '#4D4D4D', '#242947']
     *   }
     * }
     */
    fontColor?: FontColorModel;

    /**
     * Configures the background color (text highlight color) picker settings in the Rich Text Editor. This property
     * controls the color palette, default background color selection, color picker mode (Palette or Picker), number of
     * columns in the palette, mode switcher visibility, and recent colors functionality. Uses the same configuration
     * shape as {@link fontColor}.
     *
     * {% codeBlock src='richtexteditor-ui/background-color/index.md' %}{% endcodeBlock %}
     *
     * @default
     * {
     *   default: '#FFF7C7',
     *   mode: 'Palette',
     *   columns: 5,
     *   modeSwitcher: false,
     *   showRecentColors: true,
     *   preset: {
     *     'Custom': ['#000000', '#FFFFFF', '#FCE3E0', '#FFEDD4', '#EBF7D1', '#FFF7C7', '#DBF5E0', '#D6F5EB', '#D4F2F2', '#D4F0FA', '#DBEBFC', '#E0E5FC', '#E5E3FC', '#EDE0FC', '#F2E0FC', '#FAE0F2', '#FCE0E8', '#FCE0E3', '#F5EBDE', '#F7F2E0', '#F0F2DB', '#E5EBF0', '#EDEDED', '#E0E0E5', '#DEE0EB']
     *   }
     * }
     */
    backgroundColor?: BackgroundColorModel;

    /**
     * Defines the List settings of the Rich Text Editor. This property controls the items shown in the
     * `NumberFormatList` and `BulletFormatList` toolbar dropdowns, allowing customization of available
     * list formatting options.
     *
     * {% codeBlock src='richtexteditor-ui/list-settings/index.md' %}{% endcodeBlock %}
     *
     * @default
     * {
     *   numberFormatList: [{ id: 'NumberDecimal', text: 'Number', command: 'setListStyle', listType: 'decimal' }, ...],
     *   bulletFormatList: [{ id: 'BulletDisc', text: 'Disc', command: 'setListStyle', listType: 'disc' }, ...]
     * }
     */
    listSettings?: ListSettingsModel;

    /**
     * Defines the Format toolbar item configuration for the Rich Text Editor. This property controls the
     * formatting options available in the Format dropdown menu in the toolbar.
     *
     * {% codeBlock src='richtexteditor-ui/format/index.md' %}{% endcodeBlock %}
     *
     * @default
     * {
     *   items: [
     *     { id: 'Paragraph', text: 'Paragraph', command: 'paragraph' },
     *     { id: 'Heading 1', text: 'Heading 1', command: 'heading1' },
     *     { id: 'Heading 2', text: 'Heading 2', command: 'heading2' },
     *     { id: 'Heading 3', text: 'Heading 3', command: 'heading3' },
     *     { id: 'Heading 4', text: 'Heading 4', command: 'heading4' }
     *   ]
     * }
     */
    format?: FormatModel;

    /**
     * Configures the slash command settings of the Rich Text Editor. Typing `/` in the editor content opens
     * an inline command popup with predefined and custom formatting items. This feature enables quick access to
     * block-level formatting commands without accessing the main toolbar.
     *
     * Properties:
     * * `items` - An array specifying the items displayed in the slash command popup (e.g., 'Paragraph', 'Heading 1', 'BulletList').
     * * `popupWidth` - Width of the slash command popup. Accepts pixels, numbers, or percentages.
     * * `popupHeight` - Height of the slash command popup. Accepts pixels, numbers, or percentages.
     *
     * {% codeBlock src='richtexteditor-ui/slash-command-settings/index.md' %}{% endcodeBlock %}
     *
     * @default
     * {
     *   items: ['Paragraph', 'Emoji', 'Heading 1', 'Heading 2', 'Heading 3', 'Heading 4', 'NumberedList', 'BulletList', 'Checklist', 'Blockquote', 'Table', 'Link', 'Image', 'Collapsible Paragraph', 'Collapsible Heading 1', 'Collapsible Heading 2', 'Collapsible Heading 3', 'Collapsible Heading 4', 'Info', 'Warning', 'Error', 'Success', 'Note'],
     *   popupWidth: '300px',
     *   popupHeight: '320px'
     * }
     */
    slashCommandSettings?: SlashCommandSettingsModel;

    /**
     * Configures the Mention feature (requires `mentionExtension` in `extensions`).
     * The application supplies the users that may be mentioned through
     * `dataSource` or the `filtering` event; the editor stores only the
     * selected user's `id` and a snapshot of the label in the document.
     *
     * @default
     * {
     *   mentionChar: '@',
     *   dataSource: [],
     *   fields: { text: 'text', value: 'value' },
     *   popupWidth: '300px',
     *   popupHeight: '300px',
     *   minLength: 0,
     *   suggestionCount: 25,
     *   allowSpaces: true,
     *   filterType: 'Contains',
     *   filteringDelay: 300,
     *   pastePolicy: 'text',
     *   unavailableIds: []
     * }
     */
    mentionSettings?: MentionSettingsModel;

    /**
     * Configures emoji and special character insertion when emojiExtension is loaded.
     *
     * {% codeBlock src='richtexteditor-ui/emoji-settings/index.md' %}{% endcodeBlock %}
     *
     * @default {}
     */
    emojiSettings?: EmojiSettingsModel;

    /**
     * Configures the Clear Format behavior of the Rich Text Editor. The Clear
     * Format command reads these settings every time it fires, so runtime
     * changes take effect on the next invocation.
     *
     * `clearInlineFormat`: Removes inline formatting, including bold, italic, underline,
     * strikethrough, fonts, colors, and hyperlinks, when `true`; otherwise, inline marks remain unchanged.
     *
     * `clearBlockFormat`: Normalizes eligible block formatting, including
     * headings, blockquotes, alignment, indentation, and lists, to the default paragraph when `true`.
     *
     * `clearProtectedFormat`: Removes normally preserved marks, such as hyperlinks,
     * when `true`. Preserved marks are removed only when both
     * `clearInlineFormat` and `clearProtectedFormat` are enabled.
     *
     * {% codeBlock src='richtexteditor-ui/clear-format-settings/index.md' %}{% endcodeBlock %}
     *
     * @default { clearInlineFormat: true, clearBlockFormat: false, clearProtectedFormat: false }
     */
    clearFormatSettings?: ClearFormatSettingsModel;

    /**
     * Specifies which formatting the Format Painter copies and applies.
     * Requires `formatPainterExtension` in `extensions`. The settings are read when the editor is created.
     *
     * `include`: Narrows what is copied and applied by mark, block and attribute names.
     *
     * `exclude`: Removes marks, blocks and attributes. The `link`, `commentThread` and `trackedDeletion`
     * marks always stay excluded.
     *
     * @default { include: {}, exclude: {} }
     *
     * {% codeBlock src='richtexteditor-ui/format-painter-settings/index.md' %}{% endcodeBlock %}
     */
    formatPainterSettings?: FormatPainterSettingsModel;

    /**
     * Raised when the Format Painter mode changes between `idle`, `once` and `sticky`.
     *
     * @event formatPainterStateChange
     */
    formatPainterStateChange?: EmitType<FormatPainterStateChangeEventArgs>;

    /**
     * Raised after the Format Painter attempts to apply a copied format. It reports the attempt, not a
     * committed document change; a rejected or empty paste can still raise it.
     *
     * @event formatPainted
     */
    formatPainted?: EmitType<FormatPaintedEventArgs>;

    /**
     * Configures editor interaction behaviors and user interaction preferences. These settings control
     * interaction behavior only and must not change the persisted document format or content structure.
     * They affect how the editor responds to user actions like typing, pasting, and keyboard events.
     *
     * {% codeBlock src='richtexteditor-ui/interaction-settings/index.md' %}{% endcodeBlock %}
     *
     * @default
     * {
     *   enableAutoFormat: true,
     *   enableTabKeyIndent: true
     * }
     */
    interactionSettings?: InteractionSettingsModel;

    /**
     * Configures image upload, validation, storage, display, dimensions, and resize behavior in the Rich Text Editor.
     * This property controls all aspects of image handling including file type validation, size restrictions, server
     * endpoints for upload and removal, storage format, display mode, and resize capabilities.
     *
     * Properties:
     * * `allowedTypes` - Image file extensions that may be selected, dropped, pasted, or uploaded. Defaults to `['.jpg', '.jpeg', '.png', '.gif', '.bmp', '.webp']`.
     * * `maxFileSize` - Maximum image file size in bytes. Defaults to 30000000 (30 MB).
     * * `uploadUrl` - Server endpoint used to upload image files via POST request. When `null`, `editor.uploadFile()` fails with `fileUploadFailed` event.
     * * `removeUrl` - Server endpoint used to remove a previously uploaded image from the server.
     * * `imageUrl` - Base URL for resolving uploaded image names returned by the server into full image URLs.
     * * `saveFormat` - Storage format for inserted images: `'Blob'` (object URL) or `'Base64'` (data URI). Defaults to `'Blob'`.
     * * `display` - Display mode for images: `'inline'` (within text flow) or `'break'` (block-level). Defaults to `'inline'`.
     * * `dimension` - Plain object with `width`, `height`, `minWidth`, `maxWidth`, `minHeight`, `maxHeight` properties. Replace the whole object on update.
     * * `resize` - Whether users may resize images in the editor. Defaults to `true`.
     *
     * {% codeBlock src='richtexteditor-ui/image-settings/index.md' %}{% endcodeBlock %}
     *
     * @default
     * {
     *   allowedTypes: ['.jpg', '.jpeg', '.png', '.gif', '.bmp', '.webp'],
     *   maxFileSize: 30000000,
     *   uploadUrl: null,
     *   removeUrl: null,
     *   imageUrl: null,
     *   saveFormat: 'Blob',
     *   display: 'inline',
     *   dimension: {
     *     width: 'auto',
     *     height: 'auto',
     *     minWidth: 0,
     *     maxWidth: null,
     *     minHeight: 0,
     *     maxHeight: null
     *   },
     *   resize: true
     * }
     */
    imageSettings?: ImageSettingsModel;

    /**
     * Configures video upload, validation, storage, display, dimensions, playback, and resize behavior in the Rich Text Editor.
     *
     * * `allowedTypes` - Video file extensions that may be selected, dropped, or uploaded. Defaults to `['.mp4', '.mov', '.wmv', '.avi', '.webm', '.ogv']`.
     * * `maxFileSize` - Maximum video file size in bytes. Defaults to 30000000 (30 MB).
     * * `uploadUrl` - Server endpoint used to upload video files via POST request.
     * * `removeUrl` - Server endpoint used to remove a previously uploaded video from the server.
     * * `videoUrl` - Base URL for resolving uploaded video names returned by the server into full video URLs.
     * * `saveFormat` - Storage format for inserted videos: `'Blob'` (object URL) or `'Base64'` (data URI). Defaults to `'Blob'`.
     * * `display` - Display mode for videos: `'inline'` (within text flow) or `'break'` (block-level). Defaults to `'inline'`.
     * * `dimension` - Default and permitted dimensions of a video.
     * * `resize` - Whether users may resize videos in the editor. Defaults to `true`.
     * * `playback` - Default playback options (`controls`, `autoplay`, `loop`, `muted`) of inserted videos.
     *
     * The Video toolbar item is not part of the default toolbar. Add `'Video'` to `toolbarSettings.items` and load `videoExtension`.
     *
     * {% codeBlock src='richtexteditor-ui/video-settings/index.md' %}{% endcodeBlock %}
     *
     * @default {
     *   allowedTypes: ['.mp4', '.mov', '.wmv', '.avi', '.webm', '.ogv'],
     *   maxFileSize: 30000000,
     *   uploadUrl: null,
     *   removeUrl: null,
     *   videoUrl: null,
     *   saveFormat: 'Blob',
     *   display: 'inline',
     *   dimension: {
     *     width: 'auto',
     *     height: 'auto',
     *     minWidth: 0,
     *     maxWidth: null,
     *     minHeight: 0,
     *     maxHeight: null
     *   },
     *   resize: true,
     *   playback: { controls: true, autoplay: false, loop: false, muted: false }
     * }
     */
    videoSettings?: VideoSettingsModel;

    /**
     * Configures audio upload, validation, storage, layout, and playback behavior in the Rich Text Editor.
     *
     * * `allowedTypes` - Audio file extensions that may be selected, dropped, or uploaded. Defaults to `['.wav', '.mp3', '.m4a', '.wma']`.
     * * `maxFileSize` - Maximum audio file size in bytes. Defaults to 30000000 (30 MB).
     * * `uploadUrl` - Server endpoint used to upload audio files via POST request.
     * * `removeUrl` - Server endpoint used to remove a previously uploaded audio from the server.
     * * `audioUrl` - Base URL for resolving uploaded audio names returned by the server into full audio URLs.
     * * `saveFormat` - Storage format for inserted audio: `'Blob'` (object URL) or `'Base64'` (data URI). Defaults to `'Blob'`.
     * * `layoutOption` - Layout of the audio: `'Inline'` (within text flow) or `'Break'` (block-level). Defaults to `'Inline'`.
     * * `playback` - Default playback options (`autoplay`, `loop`, `muted`) of inserted audio.
     *
     * The Audio toolbar item is not part of the default toolbar. Add `'Audio'` to `toolbarSettings.items` and load `audioExtension`.
     *
     * {% codeBlock src='richtexteditor-ui/audio-settings/index.md' %}{% endcodeBlock %}
     *
     * @default {
     *   allowedTypes: ['.wav', '.mp3', '.m4a', '.wma'],
     *   maxFileSize: 30000000,
     *   uploadUrl: null,
     *   removeUrl: null,
     *   audioUrl: null,
     *   saveFormat: 'Blob',
     *   layoutOption: 'Inline',
     *   playback: { autoplay: false, loop: false, muted: false }
     * }
     */
    audioSettings?: AudioSettingsModel;

    /**
     * Defines the dialog settings of the Rich Text Editor. Configures how
     * editor-owned dialogs (link, image, table, etc.) are hosted, whether they
     * render as modal blocks, and their stacking order.
     *
     * * `target` - Dialog host. Accepts a CSS selector, an `HTMLElement`, or
     *   `null`. `null` keeps the dialog in the editor container; `'body'`
     *   mounts on `document.body` and centers within the viewport. Selectors
     *   resolve against the editor's owner document; unresolved selectors fall
     *   back to the editor container.
     * * `modalMode` - Modal behavior of the dialog
     *   (`ModalMode.Auto | ModalMode.Modal | ModalMode.NonModal`). `Auto` uses
     *   the component default (modal on mobile, non-modal on desktop);
     *   `Modal` forces a modal overlay; `NonModal` forces a modeless dialog.
     * * `zIndex` - Stacking order of the dialog. The modal overlay is one
     *   level below this value.
     *
     * @remarks
     * `target` is configurable only when the dialog opens as modeless (`modalMode`
     * is `NonModal`, or `Auto` on a desktop device, so `isModal` resolves to
     * `false`); the dialog is then hosted exactly where specified. When the dialog
     * opens as modal (`modalMode` is `Modal`, or `Auto` on a mobile device), `target`
     * is ignored and the dialog is always mounted on `document.body`.
     *
     * Settings are re-read every time a dialog opens, so changes take effect
     * on the next opening.
     *
     * {% codeBlock src='richtexteditor-ui/dialog-settings/index.md' %}{% endcodeBlock %}
     *
     * @default
     * {
     *   target: null,
     *   modalMode: 'Auto',
     *   zIndex: 1005
     * }
     */
    dialogSettings?: DialogSettingsModel;

    /**
     * Configures the sidebar of the Rich Text Editor. The sidebar hosts panels that
     * features register, such as AI AssistView, Comments and
     * Version History, and picks a docked, drawer or floating layout from the
     * editor size when its type is `'Auto'`.
     *
     * {% codeBlock src='richtexteditor-ui/sidebar-settings/index.md' %}{% endcodeBlock %}
     *
     * @default
     * {
     *   position: 'Right',
     *   type: 'Push',
     *   isOpen: false,
     *   zIndex: 1000,
     *   width: '360px',
     *   minHeight: '360px',
     *   dockBreakpoint: '960px',
     *   overlayBreakpoint: '600px'
     * }
     */
    sidebarSettings?: SidebarSettingsModel;

    /**
     * Configures the Code Block feature. Controls the language dropdown
     * shown on each code block header, the default language applied to
     * newly inserted code blocks, and the change-notification hook used
     * by application-level syntax highlighting.
     *
     * Properties:
     * * `defaultLanguage` - Default language applied to new code blocks
     *   without an explicit language. Defaults to `'plaintext'`. Existing
     *   language values are preserved even if the default changes.
     * * `languages` - Dropdown options presented on each code block
     *   header. Maps `label` to display text and `language` to the value
     *   passed to the language command. With an empty list, the dropdown
     *   is replaced by a read-only display of the current language and
     *   selection is disabled. Unlisted language values (set by API or
     *   undo/redo) are preserved.
     * * `languageChange` - Raised once after a code block's language
     *   changes successfully â€” through the dropdown, API calls, or
     *   undo/redo. Provides the new and previous language, plain code
     *   text, and the affected block element. The event is non-cancelable;
     *   cancellation remains in `beforeCommandExecute`.
     *
     * {% codeBlock src='richtexteditor-ui/code-block-settings/index.md' %}{% endcodeBlock %}
     *
     * @default
     * {
     *   defaultLanguage: 'plaintext',
     *   languages: [
     *     { language: 'plaintext', label: 'Plain text' },
     *     { language: 'c', label: 'C' },
     *     { language: 'csharp', label: 'C#' },
     *     { language: 'cpp', label: 'C++' },
     *     { language: 'css', label: 'CSS' },
     *     { language: 'diff', label: 'Diff' },
     *     { language: 'html', label: 'HTML' },
     *     { language: 'java', label: 'Java' },
     *     { language: 'javascript', label: 'JavaScript' },
     *     { language: 'php', label: 'PHP' },
     *     { language: 'python', label: 'Python' },
     *     { language: 'ruby', label: 'Ruby' },
     *     { language: 'sql', label: 'SQL' },
     *     { language: 'typescript', label: 'TypeScript' },
     *     { language: 'xml', label: 'XML' }
     *   ]
     * }
     */
    codeBlockSettings?: CodeBlockSettingsModel;

    /**
     * Configures the Word / PDF / HTML / Markdown flows for the Import and
     * Export toolbar actions.
     *
     * `importWord.serviceUrl` — endpoint that receives the selected
     * Word file for conversion.
     * `exportWord` / `exportPDF` — `serviceUrl`, `fileName`, `stylesheets`
     * and `inlineCss` for the conversion-based Word and PDF exports.
     * `exportHTML` — `fileName`, `stylesheets` and `inlineCss` for the local
     * HTML export.
     * `exportMarkdown` - `fileName` for local Markdown export.
     *
     * {% codeBlock src='richtexteditor-ui/import-export/index.md' %}{% endcodeBlock %}
     *
     * @default
     * {
     *   importWord: { serviceUrl: null },
     *   exportWord: { serviceUrl: null, fileName: 'Sample.docx', stylesheets: null, inlineCss: null },
     *   exportPDF: { serviceUrl: null, fileName: 'Sample.pdf', stylesheets: null, inlineCss: null },
     *   exportHTML: { fileName: 'Sample.html', stylesheets: null, inlineCss: null },
     *   exportMarkdown: { fileName: 'Sample.md' }
     * }
     */
    importExportSettings?: ImportExportSettingsModel;

    /**
     * Specifies how pasted content is cleaned before it is inserted.
     *
     * {% codeBlock src='richtexteditor-ui/paste-cleanup-settings/index.md' %}{% endcodeBlock %}
     *
     * @default
     * {
     *   prompt: false,
     *   plainText: false,
     *   keepFormat: true,
     *   deniedTags: null,
     *   deniedAttrs: null
     * }
     */
    pasteCleanupSettings?: PasteCleanupSettingsModel;

    /**
     * Configures the word and character counter of the editor.
     *
     * The `characters.limit` and `words.limit` values enforce the per-unit
     * limits. The built-in status footer is rendered only for the units whose
     * `enable` is `true`, and is hidden entirely when the counter extension
     * is not loaded.
     *
     * Properties:
     * * `characters` - Configures the character count, its limit, and whether
     *   it is rendered in the status footer.
     * * `words` - Configures the word count, its limit, and whether it is
     *   rendered in the status footer.
     *
     * {% codeBlock src='richtexteditor-ui/counter-settings/index.md' %}{% endcodeBlock %}
     *
     * @default
     * {
     *   characters: { enable: true, limit: -1, autoTrim: true },
     *   words: { enable: true, limit: -1, autoTrim: true }
     * }
     */
    counterSettings?: CounterSettingsModel;

    /**
     * Configures comments. Used when `commentsExtension` is loaded.
     *
     * Properties:
     * * `user` - Local user. Required: without it every comment change is refused.
     *   Only the author of a message can edit or delete it.
     * * `documentId` - Key the provider uses to load and save the threads of the document.
     * * `provider` - Persistence provider. Without one, comments live only in the editor session.
     * * `orphanPolicy` - What happens to a thread when its commented content is deleted.
     *   Defaults to `'resolve'`.
     * * `canPerform` - Permission hook. A read-only or disabled editor refuses every change on its own.
     *
     * {% codeBlock src='richtexteditor-ui/comment-settings/index.md' %}{% endcodeBlock %}
     *
     * @default
     * {
     *   user: null,
     *   documentId: 'default',
     *   provider: null,
     *   orphanPolicy: 'resolve',
     *   canPerform: null
     * }
     */
    commentSettings?: CommentSettingsModel;

    /**
     * Configures Track Changes. Used when `trackChangesExtension` is loaded.
     *
     * Properties:
     * * `user` - Local user; `id` is stored as the author of every change.
     *   Falls back to `collaborationSettings.cursor.user`.
     * * `canResolve` - Permission hook for accepting or discarding a change.
     * * `nodeTypeChanges` - Block types that can change type as one tracked change.
     * * `trackedAttributes` - Block attributes whose changes are tracked.
     * * `ignoredMarks` - Marks never tracked as format changes.
     *
     * Events: `changeRecorded`, `changeResolving` (cancelable) and `changeResolved`.
     *
     * Author names, avatars and colours come from `user`, `mentionSettings.dataSource`
     * and the collaboration presence list.
     *
     * @default
     * {
     *   user: null,
     *   canResolve: null,
     *   nodeTypeChanges: ['paragraph', 'heading', 'blockquote', 'codeBlock'],
     *   trackedAttributes: null,
     *   ignoredMarks: ['commentThread']
     * }
     */
    trackChangesSettings?: TrackChangesSettingsModel;

    /**
     * Configures Version History. Used when `versionHistoryExtension` is loaded, for example with
     * `[basicExtension, versionHistoryExtension]`.
     *
     * Properties:
     * - `storage` - Where versions are stored. Required.
     * - `documentId` - Document whose history the storage serves.
     * - `user` - User stored as the creator of new versions.
     *   Falls back to `collaborationSettings.cursor.user`, then `commentSettings.user`.
     * - `autoSnapshot` - Automatic versions: `enable`, `writer`, `debounceMs`, `maxIntervalMs`, `isWriter`.
     * - `retention` - Retention of automatic versions: `enable`, `maxAgeMs`, `maxCount`.
     * - `backupBeforeRestore` - Saves the current document before a restore.
     * - `refreshInterval` - Milliseconds between checks for versions saved elsewhere while the panel is open.
     * - `canPerform` - Permission hook.
     *
     * Events: `created`, `restoring` (cancelable), `restored`, `updated`, `deleted` and `operationFailed`.
     *
     * Changing `storage`, `documentId`, `autoSnapshot`, `retention` or `backupBeforeRestore` re-binds the extension.
     *
     * {% codeBlock src='richtexteditor-ui/version-history-settings/index.md' %}{% endcodeBlock %}
     *
     * @default
     * {
     *   storage: null,
     *   documentId: 'default',
     *   user: null,
     *   autoSnapshot: { enable: true, writer: 'auto', debounceMs: 3000, maxIntervalMs: 60000, isWriter: null },
     *   retention: { enable: false, maxAgeMs: 2592000000, maxCount: null },
     *   backupBeforeRestore: true,
     *   refreshInterval: 30000,
     *   canPerform: null
     * }
     */
    versionHistorySettings?: VersionHistorySettingsModel;

    /**
     * Configures Real-Time Collaboration. Used when `collaborationExtension` is loaded.
     *
     * Properties:
     * * `yjs` - The Yjs module namespace of the application. Required.
     *   The editor never imports Yjs, so it shares the Yjs runtime of the application.
     * * `fragment` - The shared `Y.XmlFragment` the editor binds to. Required.
     * * `awareness` - Presence channel, such as `provider.awareness`, for remote cursors and selections.
     * * `cursor` - Local user identity and remote cursor options.
     *
     * The application owns the `Y.Doc`, the provider and the persistence layer. The settings are read
     * when the editor renders, so set them at construction.
     *
     * {% codeBlock src='richtexteditor-ui/collaboration-settings/index.md' %}{% endcodeBlock %}
     *
     * @default
     * {
     *   yjs: null,
     *   fragment: null,
     *   awareness: null,
     *   cursor: null
     * }
     *
     * {% codeBlock src='richtexteditor-ui/collaboration-settings/index.md' %}{% endcodeBlock %}
     */
    collaborationSettings?: CollaborationSettingsModel;

    /**
     * Configures the resize direction and the minimum and maximum size of the editor.
     *
     * {% codeBlock src='richtexteditor-ui/resize-settings/index.md' %}{% endcodeBlock %}
     *
     * @default
     * {
     *   direction: 'vertical',
     *   minWidth: null,
     *   maxWidth: null,
     *   minHeight: null,
     *   maxHeight: null
     * }
     */
    resizeSettings?: ResizeSettingsModel;

    /**
     * Configures the AI AssistView shown in the editor sidebar. Applies when `aiAssistExtension` is in `extensions`.
     *
     * * `provider` - AI provider that answers prompts. Required.
     * * `models`, `selectedModel` - Model picker of the prompt input.
     * * `skills`, `connectors`, `allowCustomConnectors` - Items of the prompt `+` menu and the Skills & connectors view.
     * * `promptSuggestions`, `promptPlaceholder`, `disclaimerContent` - Text of the AI Chat panel.
     * * `enableHistory`, `persistenceAdapter` - Conversation history and where it is stored.
     * * `enableSpeechToText`, `attachmentSettings` - Prompt input options.
     * * `quickActions` - Items of the `AIQuickActions` toolbar dropdown.
     *
     * {% codeBlock src='richtexteditor-ui/ai-assist-settings/index.md' %}{% endcodeBlock %}
     *
     * @default
     * {
     *   provider: null,
     *   models: [],
     *   selectedModel: '',
     *   skills: [],
     *   connectors: [],
     *   allowCustomConnectors: false,
     *   promptSuggestions: null,
     *   promptPlaceholder: '',
     *   enableHistory: true,
     *   persistenceAdapter: null,
     *   enableSpeechToText: false,
     *   disclaimerContent: '',
     *   quickActions: null,
     *   attachmentSettings: { enable: true, allowedFileTypes: '', maxFileSize: 20971520, maximumCount: 5 }
     * }
     */
    aiAssistSettings?: AIAssistSettingsModel;

    /**
     * Raised when the Rich Text Editor has completed initialization and is ready for user interaction.
     * At this point, all internal modules have been initialized and the editor is fully operational.
     *
     * @event created
     */
    created?: EmitType<Object>;

    /**
     * Raised when the Rich Text Editor has been destroyed. This event fires after all resources
     * have been cleaned up and the Rich Text Editor is no longer functional.
     *
     * @event destroyed
     */
    destroyed?: EmitType<Object>;

    /**
     * Raised when focus enters the Rich Text Editor shell (editable area or toolbar). This event allows
     * applications to respond when the editor becomes the active element.
     *
     * @event focus
     */
    focus?: EmitType<FocusEventArgs>;

    /**
     * Raised when focus leaves the Rich Text Editor shell. This event fires when the user moves focus away
     * from the editor to another element.
     *
     * @event blur
     */
    blur?: EmitType<BlurEventArgs>;

    /**
     * Raised once before every command runs, whatever started it. Set `args.cancel = true` to stop the command.
     * For commands run by the Headless Editor the event wraps its `beforeCommandExecute` and the cancel must be set
     * synchronously. For actions handled by the editor itself (print, export, source view, full screen) a handler may
     * also change `args.value` or return a promise.
     *
     * @event beforeCommandExecute
     */
    beforeCommandExecute?: EmitType<BeforeCommandExecuteEventArgs>;

    /**
     * Raised once after every command that ran, with the `status` and `documentChanged` outcome. It also fires when
     * the command was aborted or failed, but not when it was cancelled in `beforeCommandExecute`.
     *
     * @event commandExecuted
     */
    commandExecuted?: EmitType<CommandExecutedEventArgs>;

    /**
     * Raised before the editor handles Enter, Backspace or Delete. Set `args.cancel = true` to skip the editor handling.
     *
     * @event beforeKeyAction
     */
    beforeKeyAction?: EmitType<BeforeKeyActionEventArgs>;

    /**
     * Raised after saveInterval elapses following the latest document edit, or on blur.
     * The value is serialized at notification time; JSON consumers read document.
     * Blur flushes a pending notification without raising a duplicate.
     *
     * @event change
     */
    change?: EmitType<ChangeEventArgs>;

    /**
     * Raised for every headless selection update, including selection-only moves.
     * Provides flat offsets, selected text, the model selection and docChanged.
     *
     * @event selectionChanged
     */
    selectionChanged?: EmitType<SelectionChangedEventArgs>;

    /**
     * This event triggers before a dialog is opened.
     *
     * Cancel this event to prevent the dialog from opening by setting the `cancel` argument to `true`.
     * `source` identifies the editor feature that owns the dialog, such as `Link`, `Image`, or `Table`.
     *
     * @event beforeDialogOpen
     */
    beforeDialogOpen?: EmitType<BeforeDialogOpenEventArgs>;

    /**
     * This event triggers before a dialog is closed.
     *
     * Cancel this event to prevent the dialog from closing by setting the `cancel` argument to `true`.
     * `source` identifies the editor feature that owns the dialog, such as `Link`, `Image`, or `Table`.
     *
     * @event beforeDialogClose
     */
    beforeDialogClose?: EmitType<BeforeDialogCloseEventArgs>;

    /**
     * Triggers before a file is uploaded to the server.
     *
     * Cancel this event to prevent the upload by setting the `cancel` argument to `true`.
     * The `source` field identifies the feature that owns the upload, such as `Image`.
     *
     * See {@link BeforeFileUploadEventArgs} for the complete list of event arguments.
     *
     * @event beforeFileUpload
     */
    beforeFileUpload?: EmitType<BeforeFileUploadEventArgs>;

    /**
     * Triggers while a file is being uploaded to the server.
     *
     * See {@link FileUploadingEventArgs} for the complete list of event arguments.
     *
     * @event fileUploading
     */
    fileUploading?: EmitType<FileUploadingEventArgs>;

    /**
     * Triggers when files are selected for upload.
     *
     * See {@link FileSelectedEventArgs} for the complete list of event arguments.
     *
     * @event fileSelected
     */
    fileSelected?: EmitType<FileSelectedEventArgs>;

    /**
     * This event triggers when file has been successfully uploaded to the server side.
     *
     * See {@link FileUploadSuccessEventArgs} for the complete list of event arguments.
     *
     * @event fileUploadSuccess
     */
    fileUploadSuccess?: EmitType<FileUploadSuccessEventArgs>;

    /**
     * This event triggers when there is an error during media upload.
     *
     * See {@link FileUploadFailedEventArgs} for the complete list of event arguments.
     *
     * @event fileUploadFailed
     */
    fileUploadFailed?: EmitType<FileUploadFailedEventArgs>;

    /**
     * Triggers before a previously-uploaded image is removed (client-side
     * `URL.revokeObjectURL` for `saveFormat: 'Blob'`, or before the
     * `removeUrl` POST is sent for server-side removal).
     *
     * Set `args.cancel = true` to keep the image in place; both the `Blob`
     * revocation and the `removeUrl` POST will be skipped.
     * The event args  are {@link FileRemovingEventArgs}.
     *
     * @event fileRemoving
     */
    fileRemoving?: EmitType<FileRemovingEventArgs>;

    /**
     * This event triggers when a Word document `import` is initiated by the
     * editor, letting you customize the outgoing HTTP request before it is sent.
     *
     * @event wordImporting
     */
    wordImporting?: EmitType<FileUploadingEventArgs>;

    /**
     * This event triggers just before PDF or Word export requests are dispatched
     * by the editor, allowing user to customize the outgoing request.
     *
     * @event documentExporting
     */
    documentExporting?: EmitType<ExportingEventArgs>;

    /**
     * Raised before drop/paste-inserted files are routed through the typed
     * command pipeline. Set `args.cancel = true` to keep the document
     * untouched. The event args are {@link BeforeFileDropEventArgs}.
     *
     * @event beforeFileDrop
     */
    beforeFileDrop?: EmitType<BeforeFileDropEventArgs>;

    /**
     * Triggers before pasted content is cleaned. Set `args.value` to replace the content.
     *
     * @event beforePasteCleanup
     */
    beforePasteCleanup?: EmitType<PasteCleanupArgs>;

    /**
     * Triggers after pasted content is cleaned and before it is inserted.
     * Set `args.value` to replace the cleaned content. `args.images` lists the images found in the paste.
     *
     * @event afterPasteCleanup
     */
    afterPasteCleanup?: EmitType<PasteCleanupArgs>;

    /**
     * Triggers when the user starts resizing an element. `args.element` is the element being resized. Set `args.cancel` to `true` to stop the resize.
     *
     * @event resizeStart
     */
    resizeStart?: EmitType<ResizeStartEventArgs>;

    /**
     * Triggers continuously while an element is being resized. `args.width` and `args.height` hold the new size, and `args.originalWidth` and `args.originalHeight` hold the size when the resize started.
     *
     * @event resizing
     */
    resizing?: EmitType<ResizingEventArgs>;

    /**
     * Triggers after an element is resized. `args.width` and `args.height` hold the final size.
     *
     * @event resizeStop
     */
    resizeStop?: EmitType<ResizeStopEventArgs>;

    /**
     * This event triggers before the sidebar opens.
     *
     * `panelId` is the panel that will be shown and `mode` is the layout the sidebar opens in.
     * Set the `cancel` argument to `true` to keep the sidebar closed.
     *
     * @event beforeSidebarOpen
     */
    beforeSidebarOpen?: EmitType<BeforeSidebarOpenEventArgs>;

    /**
     * This event triggers before the sidebar closes.
     *
     * `panelId` is the visible panel and `mode` is the current layout.
     * Set the `cancel` argument to `true` to keep the sidebar open.
     *
     * @event beforeSidebarClose
     */
    beforeSidebarClose?: EmitType<BeforeSidebarCloseEventArgs>;

    /**
     * Triggers before a prompt is sent from the AI Chat sidebar, a quick action or `executeAIPrompt`.
     * `args.context` holds the editor content sent with the prompt; change it, or set `args.cancel` to `true` to keep the prompt from being sent.
     *
     * @event beforeAIPromptSend
     */
    beforeAIPromptSend?: EmitType<AIPromptSendEventArgs>;

    /**
     * Triggers when an AI response fails.
     *
     * @event aiResponseError
     */
    aiResponseError?: EmitType<AIResponseErrorEventArgs>;

}