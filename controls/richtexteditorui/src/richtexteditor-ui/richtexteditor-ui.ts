import { Component, INotifyPropertyChanged, Property, NotifyPropertyChanges, setStyleAttribute, formatUnit, L10n, Event, EmitType, removeClass, isNullOrUndefined as isNOU, addClass, Complex, print, ModuleDeclaration, EventHandler, isNullOrUndefined, closest, initializeTelemetry, select, Browser, attributes } from '@syncfusion/ej2-base';
import { FormatPainterStateChangeEventArgs, FormatPaintedEventArgs } from './interface';
import { BlurEventArgs, ChangeEventArgs, SelectionChangedEventArgs, FocusEventArgs, FullScreenMode, UpdatedToolbarStatusEventArgs } from './interface';
import { ToolbarSettings, FontSize, FontFamily, Format, LineHeight } from './model/toolbar-settings';
import { ToolbarSettingsModel, FontSizeModel, FontFamilyModel, FormatModel, LineHeightModel } from './model/toolbar-settings-model';
import { FontColorModel, BackgroundColorModel } from './model/color-picker-settings-model';
import { FontColor, BackgroundColor } from './model/color-picker-settings';
import { ToolbarItemUpdate, ToolbarItem } from './model/toolbar.types';
import { DocumentRoot, DocumentChangedEventArgs } from '@syncfusion/ej2-headless-editor';
import { ListSettings } from './model/list-settings';
import { ListSettingsModel } from './model/list-settings-model';
import { ToolbarModule } from './module/toolbar';
import { RichTextEditorUIModel } from './richtexteditor-ui-model';
import { reconcileToolbarItems } from './model/toolbar-reconciler';
import { IToolbar } from '../base/toolbar-interface';
import { IEditorCoreOptions } from '../core/base/interface';
import { EditorCore } from '../core/base/editor-core';
import { updateInlineStyleProperties } from '../extensions/core/core';
import { EditorController } from '../controller/editor-controller';
import { BeforeCommandExecuteEventArgs, CommandExecutedEventArgs, BeforeKeyActionEventArgs } from '../common/command-catalog';
import * as classes from '../common/classes';
import * as constant from '../common/constant';
import { BeforeDialogOpenEventArgs, BeforeDialogCloseEventArgs, BeforePopupOpenEventArgs, BeforePopupCloseEventArgs, BeforeFileUploadEventArgs, FileUploadingEventArgs, FileSelectedEventArgs, FileUploadSuccessEventArgs, FileUploadFailedEventArgs, FileRemovingEventArgs, BeforeFileDropEventArgs, ResizeStartEventArgs, ResizingEventArgs, ResizeStopEventArgs, ExportingEventArgs, PasteCleanupArgs, BeforeSidebarOpenEventArgs, BeforeSidebarCloseEventArgs , AIPromptContextType, AIPromptSendEventArgs, AIResponseErrorEventArgs } from '../common/interface';
import { Locale } from '../base/service/locale';
import { QuickToolbarSettings } from './model/quick-toolbar-settings';
import { QuickToolbarSettingsModel } from './model/quick-toolbar-settings-model';
import { LinkSettings } from './model/link-settings';
import { LinkSettingsModel } from './model/link-settings-model';
import { TableSettings } from './model/table-settings';
import { TableSettingsModel } from './model/table-settings-model';
import { getScrollableParent } from '@syncfusion/ej2-popups';
import { QuickToolbarModule } from './module/quick-toolbar';
import { ValueFormat } from './interface';
import { EditorExtension } from '../extensions/ui-extension';
import { ExtensionManager } from './extension';
import { KeyBindingRegistry } from './module/keybindings';
import { IExtensionInstances } from '../extensions/extension-instances';
import { ImportExportModule } from '../extensions/import-export/import-export-module';
import { EmojiSettings } from './model/emoji-settings';
import { EmojiSettingsModel } from './model/emoji-settings-model';
import type { EmojiModule } from '../extensions/emoji/emoji-module';
import { SlashCommandSettings } from './model/slash-command-settings';
import { SlashCommandSettingsModel } from './model';
import { MentionSettings } from './model/mention-settings';
import { MentionSettingsModel } from './model/mention-settings-model';

import { InteractionSettings } from './model/interaction-settings';
import { InteractionSettingsModel } from './model/interaction-settings-model';
import { ImageSettings } from './model/image-settings';
import { ImageSettingsModel } from './model/image-settings-model';
import { VideoSettings } from './model/video-settings';
import { VideoSettingsModel } from './model/video-settings-model';
import { AudioSettings } from './model/audio-settings';
import { AudioSettingsModel } from './model/audio-settings-model';
import { DialogSettings } from './model/dialog-settings';
import { DialogSettingsModel } from './model/dialog-settings-model';
import { SidebarSettings } from './model/sidebar-settings';
import { SidebarSettingsModel } from './model/sidebar-settings-model';
import { CodeBlockSettings } from './model/code-block-settings';
import { CodeBlockSettingsModel } from './model/code-block-settings-model';
import { ImportExportSettings } from './model/import-export-settings';
import { ImportExportSettingsModel } from './model/import-export-settings-model';
import { PasteCleanupSettings } from './model/paste-cleanup-settings';
import { PasteCleanupSettingsModel } from './model/paste-cleanup-settings-model';
import { CounterSettings } from './model/counter-settings';
import { CounterSettingsModel } from './model/counter-settings-model';
import { CommentSettings } from './model/comment-settings';
import { CommentSettingsModel } from './model/comment-settings-model';
import { TrackChangesSettings } from './model/track-changes-settings';
import { TrackChangesSettingsModel } from './model/track-changes-settings-model';
import { VersionHistorySettings } from './model/version-history-settings';
import { VersionHistorySettingsModel } from './model/version-history-settings-model';
import { AIAssistSettings } from './model/ai-assist-settings';
import { AIAssistSettingsModel } from './model/ai-assist-settings-model';
import { CollaborationSettings } from './model/collaboration-settings';
import { CollaborationSettingsModel } from './model/collaboration-settings-model';
import { ResizeSettings } from './model/resize-settings';
import { ResizeSettingsModel } from './model/resize-settings-model';
import { ClearFormatSettings } from './model/clear-format-settings';
import { ClearFormatSettingsModel, FormatPainterSettingsModel } from './model';
import { FormatPainterSettings } from './model/format-painter-settings';
import { EditorDocument } from './types/editor-document';
import { ServiceLocator } from '../base/service/service-locator';
import * as events from '../common/constant';
import { CommandExecutor } from './command-builder';
import { EditorUi } from './editor-ui';
import { FormattingState, FormattingStateService } from '../common/services/formatting-state.service';
import * as CLS from '../base/classes';

import { EditorKeyBindingAction, EditorKeyBindingMap } from './model/key-bindings';
import { BaseQuickToolbar } from '../base/renderer/base-quick-toolbar';
import { CustomUserAgentData } from '../common/user-agent';
import { DialogType, ModalMode } from '../common/enum';

/**
 * The Rich Text Editor component is a feature-rich, WYSIWYG (What You See Is What You Get) editor
 * that enables users to create and format rich HTML content with an intuitive user interface.
 * It provides comprehensive text formatting, media insertion, table creation, and content management capabilities.
 *
 * ## Usage Examples
 *
 * ### Default Setup
 *
 * ```html
 * <div id="editor"></div>
 * <script>
 *   var editor = new RichTextEditorUI({});
 *   editor.appendTo('#editor');
 * </script>
 * ```
 *
 * ### With Toolbar Customization
 *
 * ```html
 * <div id="editor"></div>
 * <script>
 *   var editor = new RichTextEditorUI({
 *     toolbarSettings: {
 *       items: ['Undo', 'Redo', '|', 'Bold', 'Italic', 'Underline', 'Strikethrough', '|', 'Formats', 'Quote', '|',
 *               'NumberFormatList', 'BulletFormatList', '|', 'Link', '|', 'HorizontalLine', 'InlineCode']
 *     }
 *   });
 *   editor.appendTo('#editor');
 * </script>
 * ```
 *
 * @class RichTextEditorUI
 * @extends Component
 */
@NotifyPropertyChanges
export class RichTextEditorUI extends Component<HTMLElement> implements INotifyPropertyChanged {

    /**
     * Defines whether the Rich Text Editor is enabled or disabled.
     * A disabled editor is non-interactive: all toolbar items are disabled and input is prevented.
     * The editable area is also disabled.
     *
     * @default true
     */
    @Property(true)
    public enabled: boolean;

    /**
     * Defines a boolean value that specifies whether the read-only mode is enabled for the Rich Text Editor,
     * which prevents the user from modifying the content but allows them to read it.
     * When set to `true`, the toolbar items are disabled.
     *
     * @default false
     */
    @Property(false)
    public readOnly: boolean;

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
    @Property(false)
    public enableFormSupport: boolean;

    /**
     * Sets the Rich Text Editor width. The width can be specified in pixels, percentages, or other valid CSS units.
     * When set to `'100%'`, the editor expands to fill its parent container width.
     *
     * @aspType string
     * @default '100%'
     */
    @Property('100%')
    public width: string | number;

    /**
     * Sets the Rich Text Editor height. The height can be specified in pixels, percentages, or other valid CSS units.
     * When set to `'auto'`, the height adjusts automatically based on the content.
     *
     * @aspType string
     * @default 'auto'
     */
    @Property('auto')
    public height: string | number;

    /**
     * Specifies the layout used by the editor while it is in full-screen mode.
     * The `'fullView'` mode lets the content use the full width of the viewport.
     * The `'document'` mode shows the content as a centred document surface.
     * The property can be changed while the editor is in full-screen mode; the
     * layout is updated without leaving full-screen mode.
     *
     * @default 'fullView'
     */
    @Property<FullScreenMode>('fullView')
    public fullScreenMode: FullScreenMode;

    /**
     * Sets the placeholder text displayed in the editor's editable area when it is empty. The placeholder provides
     * a hint to users about the expected content or format.
     *
     * @default ''
     */
    @Property('')
    public placeholder: string;

    /**
     * Sets custom HTML attributes on the Rich Text Editor root element. This property accepts a key-value pair
     * object where keys are attribute names and values are attribute values.
     *
     * @default {}
     */
    @Property({})
    public htmlAttributes: { [key: string]: string };

    /**
     * Enables persistence for the Editor state. When set to `true`, the editor state (including content)
     * is persisted across page reloads using the browser's local storage.
     *
     * @default false
     */
    @Property(false)
    public enablePersistence: boolean;

    /**
     * Specifies custom CSS classes to be applied to the Rich Text Editor root element. Multiple classes can be
     * separated by spaces to apply multiple CSS classes for custom styling.
     *
     * @default ''
     */
    @Property('')
    public cssClass: string;

    /**
     * Overrides the registered editor keyboard bindings.
     * On macOS, configured `ctrl` modifiers are mapped to the equivalent
     * Command modifier automatically; separate Mac bindings are not required.
     */
    @Property({})
    public keyBindings: EditorKeyBindingMap;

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
    @Property<string | EditorDocument>()
    public value: string | EditorDocument;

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
    @Property('json')
    public valueFormat: ValueFormat;

    /**
     * Specifies the delay in milliseconds after the latest document edit before change fires.
     * Edits during the interval are coalesced. Blur immediately flushes a pending change.
     * Runtime updates apply to subsequent edits; an already scheduled change keeps its delay.
     * Non-positive or null values use the default interval.
     *
     * @default 10000
     */
    @Property(10000)
    public saveInterval: number;

    /**
     * Sets the locale (language and region) for the Rich Text Editor. This affects the language of
     * toolbar tooltips, placeholder text, dialog labels, and error messages displayed in the editor.
     *
     * @default 'en-US'
     */
    @Property('en-US')
    public locale: string;

    /**
     * Enables right-to-left (RTL) text direction for the Rich Text Editor. When set to `true`, the editor layout,
     * toolbar, and content direction are flipped to support RTL languages like Arabic and Hebrew.
     *
     * @default false
     */
    @Property(false)
    public enableRtl: boolean;

    /**
     * Specifies the maximum number of undo history steps stored in the editor. Each step corresponds to a user action
     * or batch of compatible adjacent actions. The history can temporarily contain more entries than the configured limit.
     * Older entries are removed when the 20-entry overflow threshold is reached and the history is updated.
     *
     * @default 30
     */
    @Property(30)
    public undoRedoSteps: number;

    /**
     * Specifies the time interval in milliseconds used by the editor to group compatible adjacent changes into a
     * single undo/redo step. Changes that occur within this interval are grouped together, creating a single undoable action.
     * This improves the user experience by preventing excessive undo steps for rapid consecutive changes.
     *
     * @default 300
     */
    @Property(300)
    public undoRedoTimer: number;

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
    @Property([])
    public extensions: EditorExtension[];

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
    @Complex<ToolbarSettingsModel>({}, ToolbarSettings)
    public toolbarSettings: ToolbarSettingsModel;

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
    @Complex<FontSizeModel>({}, FontSize)
    public fontSize: FontSizeModel;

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
    @Complex<FontFamilyModel>({}, FontFamily)
    public fontFamily: FontFamilyModel;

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
    @Property(['background', 'background-color', 'border', 'border-bottom', 'border-left', 'border-radius', 'border-right', 'border-style', 'border-top', 'border-width', 'border-color', 'border-top-color', 'border-top-width', 'border-top-style', 'border-right-color', 'border-right-width', 'border-right-style', 'border-bottom-color', 'border-bottom-width', 'border-bottom-style', 'border-left-color', 'border-left-width', 'border-left-style', 'clear', 'color', 'direction', 'font', 'font-family', 'font-size', 'font-weight', 'font-style', 'font-variant', 'font-variant-caps', 'height', 'letter-spacing', 'word-spacing', 'line-height', 'list-style-type', 'margin', 'margin-top', 'margin-left', 'margin-right', 'margin-bottom', 'max-height', 'max-width', 'min-height', 'min-width', 'padding', 'padding-bottom', 'padding-left', 'padding-right', 'padding-top', 'table-layout', 'text-align', 'text-decoration', 'text-decoration-line', 'text-transform', 'text-indent', 'vertical-align', 'white-space', 'width', 'border-collapse', 'border-spacing'])
    public allowedCssProperties: string[];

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
    @Complex<LineHeightModel>({}, LineHeight)
    public lineHeight: LineHeightModel;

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
    @Complex<QuickToolbarSettingsModel>({}, QuickToolbarSettings)
    public quickToolbarSettings: QuickToolbarSettingsModel;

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
    @Complex<LinkSettingsModel>({}, LinkSettings)
    public linkSettings: LinkSettingsModel;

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
    @Complex<TableSettingsModel>({ resize: true, freezeRowMode: 'pushOff', showRowNumbers: false }, TableSettings)
    public tableSettings: TableSettingsModel;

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
    @Complex<FontColorModel>({}, FontColor)
    public fontColor: FontColorModel;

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
    @Complex<BackgroundColorModel>({}, BackgroundColor)
    public backgroundColor: BackgroundColorModel;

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
    @Complex<ListSettingsModel>({}, ListSettings)
    public listSettings: ListSettingsModel;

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
    @Complex<FormatModel>({}, Format)
    public format: FormatModel;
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
    @Complex<SlashCommandSettingsModel>({}, SlashCommandSettings)
    public slashCommandSettings: SlashCommandSettingsModel;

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
    @Complex<MentionSettingsModel>({}, MentionSettings)
    public mentionSettings: MentionSettingsModel;

    /**
     * Configures emoji and special character insertion when emojiExtension is loaded.
     *
     * {% codeBlock src='richtexteditor-ui/emoji-settings/index.md' %}{% endcodeBlock %}
     *
     * @default {}
     */
    @Complex<EmojiSettingsModel>({}, EmojiSettings)
    public emojiSettings: EmojiSettingsModel;

    /**
     * Owns the emoji UI for this editor.
     *
     * @hidden
     */
    public emojiModule: EmojiModule;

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
    @Complex<ClearFormatSettingsModel>({}, ClearFormatSettings)
    public clearFormatSettings: ClearFormatSettingsModel;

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
    @Complex<FormatPainterSettingsModel>({}, FormatPainterSettings)
    public formatPainterSettings: FormatPainterSettingsModel;

    /**
     * Raised when the Format Painter mode changes between `idle`, `once` and `sticky`.
     *
     * @event formatPainterStateChange
     */
    @Event()
    public formatPainterStateChange: EmitType<FormatPainterStateChangeEventArgs>;

    /**
     * Raised after the Format Painter attempts to apply a copied format. It reports the attempt, not a
     * committed document change; a rejected or empty paste can still raise it.
     *
     * @event formatPainted
     */
    @Event()
    public formatPainted: EmitType<FormatPaintedEventArgs>;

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
    @Complex<InteractionSettingsModel>({}, InteractionSettings)
    public interactionSettings: InteractionSettingsModel;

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
    @Complex<ImageSettingsModel>({}, ImageSettings)
    public imageSettings: ImageSettingsModel;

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
    @Complex<VideoSettingsModel>({}, VideoSettings)
    public videoSettings: VideoSettingsModel;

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
    @Complex<AudioSettingsModel>({}, AudioSettings)
    public audioSettings: AudioSettingsModel;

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
    @Complex<DialogSettingsModel>({}, DialogSettings)
    public dialogSettings: DialogSettingsModel;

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
    @Complex<SidebarSettingsModel>({}, SidebarSettings)
    public sidebarSettings: SidebarSettingsModel;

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
    @Complex<CodeBlockSettingsModel>({}, CodeBlockSettings)
    public codeBlockSettings: CodeBlockSettingsModel;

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
    @Complex<ImportExportSettingsModel>({}, ImportExportSettings)
    public importExportSettings: ImportExportSettingsModel;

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
    @Complex<PasteCleanupSettingsModel>({}, PasteCleanupSettings)
    public pasteCleanupSettings: PasteCleanupSettingsModel;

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
    @Complex<CounterSettingsModel>({}, CounterSettings)
    public counterSettings: CounterSettingsModel;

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
    @Complex<CommentSettingsModel>({}, CommentSettings)
    public commentSettings: CommentSettingsModel;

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
    @Complex<TrackChangesSettingsModel>({}, TrackChangesSettings)
    public trackChangesSettings: TrackChangesSettingsModel;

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
    @Complex<VersionHistorySettingsModel>({}, VersionHistorySettings)
    public versionHistorySettings: VersionHistorySettingsModel;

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
    @Complex<CollaborationSettingsModel>({}, CollaborationSettings)
    public collaborationSettings: CollaborationSettingsModel;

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
    @Complex<ResizeSettingsModel>({}, ResizeSettings)
    public resizeSettings: ResizeSettingsModel;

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
    @Complex<AIAssistSettingsModel>({}, AIAssistSettings)
    public aiAssistSettings: AIAssistSettingsModel;

    /**
     * Raised when the Rich Text Editor has completed initialization and is ready for user interaction.
     * At this point, all internal modules have been initialized and the editor is fully operational.
     *
     * @event created
     */
    @Event()
    public created: EmitType<Object>;

    /**
     * Raised when the Rich Text Editor has been destroyed. This event fires after all resources
     * have been cleaned up and the Rich Text Editor is no longer functional.
     *
     * @event destroyed
     */
    @Event()
    public destroyed: EmitType<Object>;

    /**
     * Raised when focus enters the Rich Text Editor shell (editable area or toolbar). This event allows
     * applications to respond when the editor becomes the active element.
     *
     * @event focus
     */
    @Event()
    public focus: EmitType<FocusEventArgs>;

    /**
     * Raised when focus leaves the Rich Text Editor shell. This event fires when the user moves focus away
     * from the editor to another element.
     *
     * @event blur
     */
    @Event()
    public blur: EmitType<BlurEventArgs>;

    /**
     * Raised once before every command runs, whatever started it. Set `args.cancel = true` to stop the command.
     * For commands run by the Headless Editor the event wraps its `beforeCommandExecute` and the cancel must be set
     * synchronously. For actions handled by the editor itself (print, export, source view, full screen) a handler may
     * also change `args.value` or return a promise.
     *
     * @event beforeCommandExecute
     */
    @Event()
    public beforeCommandExecute: EmitType<BeforeCommandExecuteEventArgs>;

    /**
     * Raised once after every command that ran, with the `status` and `documentChanged` outcome. It also fires when
     * the command was aborted or failed, but not when it was cancelled in `beforeCommandExecute`.
     *
     * @event commandExecuted
     */
    @Event()
    public commandExecuted: EmitType<CommandExecutedEventArgs>;

    /**
     * Raised before the editor handles Enter, Backspace or Delete. Set `args.cancel = true` to skip the editor handling.
     *
     * @event beforeKeyAction
     */
    @Event()
    public beforeKeyAction: EmitType<BeforeKeyActionEventArgs>;

    /**
     * Raised after saveInterval elapses following the latest document edit, or on blur.
     * The value is serialized at notification time; JSON consumers read document.
     * Blur flushes a pending notification without raising a duplicate.
     *
     * @event change
     */
    @Event()
    public change: EmitType<ChangeEventArgs>;

    /**
     * Raised for every headless selection update, including selection-only moves.
     * Provides flat offsets, selected text, the model selection and docChanged.
     *
     * @event selectionChanged
     */
    @Event()
    public selectionChanged: EmitType<SelectionChangedEventArgs>;

    /**
     * This event triggers before a dialog is opened.
     *
     * Cancel this event to prevent the dialog from opening by setting the `cancel` argument to `true`.
     * `source` identifies the editor feature that owns the dialog, such as `Link`, `Image`, or `Table`.
     *
     * @event beforeDialogOpen
     */
    @Event()
    public beforeDialogOpen: EmitType<BeforeDialogOpenEventArgs>;

    /**
     * This event triggers before a dialog is closed.
     *
     * Cancel this event to prevent the dialog from closing by setting the `cancel` argument to `true`.
     * `source` identifies the editor feature that owns the dialog, such as `Link`, `Image`, or `Table`.
     *
     * @event beforeDialogClose
     */
    @Event()
    public beforeDialogClose: EmitType<BeforeDialogCloseEventArgs>;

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
    @Event()
    public beforeFileUpload: EmitType<BeforeFileUploadEventArgs>;

    /**
     * Triggers while a file is being uploaded to the server.
     *
     * See {@link FileUploadingEventArgs} for the complete list of event arguments.
     *
     * @event fileUploading
     */
    @Event()
    public fileUploading: EmitType<FileUploadingEventArgs>;

    /**
     * Triggers when files are selected for upload.
     *
     * See {@link FileSelectedEventArgs} for the complete list of event arguments.
     *
     * @event fileSelected
     */
    @Event()
    public fileSelected: EmitType<FileSelectedEventArgs>;

    /**
     * This event triggers when file has been successfully uploaded to the server side.
     *
     * See {@link FileUploadSuccessEventArgs} for the complete list of event arguments.
     *
     * @event fileUploadSuccess
     */
    @Event()
    public fileUploadSuccess: EmitType<FileUploadSuccessEventArgs>;

    /**
     * This event triggers when there is an error during media upload.
     *
     * See {@link FileUploadFailedEventArgs} for the complete list of event arguments.
     *
     * @event fileUploadFailed
     */
    @Event()
    public fileUploadFailed: EmitType<FileUploadFailedEventArgs>;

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
    @Event()
    public fileRemoving: EmitType<FileRemovingEventArgs>;

    /**
     * This event triggers when a Word document `import` is initiated by the
     * editor, letting you customize the outgoing HTTP request before it is sent.
     *
     * @event wordImporting
     */
    @Event()
    public wordImporting: EmitType<FileUploadingEventArgs>;

    /**
     * This event triggers just before PDF or Word export requests are dispatched
     * by the editor, allowing user to customize the outgoing request.
     *
     * @event documentExporting
     */
    @Event()
    public documentExporting: EmitType<ExportingEventArgs>;

    /**
     * Raised before drop/paste-inserted files are routed through the typed
     * command pipeline. Set `args.cancel = true` to keep the document
     * untouched. The event args are {@link BeforeFileDropEventArgs}.
     *
     * @event beforeFileDrop
     */
    @Event()
    public beforeFileDrop: EmitType<BeforeFileDropEventArgs>;

    /**
     * Triggers before pasted content is cleaned. Set `args.value` to replace the content.
     *
     * @event beforePasteCleanup
     */
    @Event()
    public beforePasteCleanup: EmitType<PasteCleanupArgs>;

    /**
     * Triggers after pasted content is cleaned and before it is inserted.
     * Set `args.value` to replace the cleaned content. `args.images` lists the images found in the paste.
     *
     * @event afterPasteCleanup
     */
    @Event()
    public afterPasteCleanup: EmitType<PasteCleanupArgs>;

    /**
     * Triggers when the user starts resizing an element. `args.element` is the element being resized. Set `args.cancel` to `true` to stop the resize.
     *
     * @event resizeStart
     */
    @Event()
    public resizeStart: EmitType<ResizeStartEventArgs>;

    /**
     * Triggers continuously while an element is being resized. `args.width` and `args.height` hold the new size, and `args.originalWidth` and `args.originalHeight` hold the size when the resize started.
     *
     * @event resizing
     */
    @Event()
    public resizing: EmitType<ResizingEventArgs>;

    /**
     * Triggers after an element is resized. `args.width` and `args.height` hold the final size.
     *
     * @event resizeStop
     */
    @Event()
    public resizeStop: EmitType<ResizeStopEventArgs>;

    /**
     * This event triggers before the sidebar opens.
     *
     * `panelId` is the panel that will be shown and `mode` is the layout the sidebar opens in.
     * Set the `cancel` argument to `true` to keep the sidebar closed.
     *
     * @event beforeSidebarOpen
     */
    @Event()
    public beforeSidebarOpen: EmitType<BeforeSidebarOpenEventArgs>;

    /**
     * This event triggers before the sidebar closes.
     *
     * `panelId` is the visible panel and `mode` is the current layout.
     * Set the `cancel` argument to `true` to keep the sidebar open.
     *
     * @event beforeSidebarClose
     */
    @Event()
    public beforeSidebarClose: EmitType<BeforeSidebarCloseEventArgs>;

    /**
     * Triggers before a prompt is sent from the AI Chat sidebar, a quick action or `executeAIPrompt`.
     * `args.context` holds the editor content sent with the prompt; change it, or set `args.cancel` to `true` to keep the prompt from being sent.
     *
     * @event beforeAIPromptSend
     */
    @Event()
    public beforeAIPromptSend: EmitType<AIPromptSendEventArgs>;

    /**
     * Triggers when an AI response fails.
     *
     * @event aiResponseError
     */
    @Event()
    public aiResponseError: EmitType<AIResponseErrorEventArgs>;

    // Lifecycle state fields
    protected isInitialized: boolean = false;
    /**
     * @private
     */
    public isDestroyed: boolean = false;
    protected hasCreatedEventBeenRaised: boolean = false;
    private isHeadlessEventsWired: boolean = false;
    private isUiEventsWired: boolean = false;
    private pendingChangeArgs: Omit<ChangeEventArgs, 'value'> | null = null;
    private changeTimer: number | null = null;
    private readonly beforeKeyActionHandler: (payload: { key: BeforeKeyActionEventArgs['key']; event: KeyboardEvent;
        cancel: boolean }) => void = this.onBeforeKeyAction.bind(this);
    private readonly documentChangedHandler: (payload: DocumentChangedEventArgs) => void = this.documentChanged.bind(this);
    private readonly selectionUpdatedHandler: (payload: Pick<SelectionChangedEventArgs, 'selection' | 'docChanged'>) => void = this.selectionUpdated.bind(this);
    // Internal references
    /**
     * @private
     */
    public baseEditorCore: EditorCore | null = null;
    /**
     * The editor controller - the sole mutation gateway between UI modules
     * and the headless {@link EditorCore}. Initialized in {@link render}
     * after `baseEditorCore` and destroyed in {@link destroy}.
     *
     * @private
     */
    public editorController: EditorController;
    protected editorHost: HTMLElement | null = null;
    /**
     * @private
     */
    public inputElement: HTMLElement | null = null;
    private valueContainer: HTMLTextAreaElement | null = null;
    private formElement: HTMLFormElement | null = null;
    private readonly resetHandler: EventListener = this.onFormReset.bind(this);
    private defaultValue: string | EditorDocument | null = null;
    /**
     * @private
     */
    public localeObj: L10n | null = null;
    /**
     * @private
     */
    public rootElement: HTMLElement | null = null;
    /**
     * Link module. Created only when the link extension is loaded.
     *
     * @private
     */
    public linkModule: IExtensionInstances['linkModule'] = null;
    /**
     * @private
     */
    public isBlur: boolean;
    /**
     * @private
     */
    public serviceLocator: ServiceLocator;
    /**
     * @private
     */
    public isEditorFocused: boolean;
    private isInternalFocusTransition: boolean = false;

    /**
     * Reference to the Toolbar module instance.
     * Set by the Toolbar module when it initializes.
     * Implements the IToolbar interface for toolbar operations.
     *
     * @private
     */
    public toolbar: IToolbar | null = null;
    /**
     * @private
     */
    public toolbarModule: ToolbarModule | null;
    /**
     * @private
     */
    public quickToolbarModule: QuickToolbarModule | null;
    /**
     * @private
     */
    public slashCommandModule: IExtensionInstances['slashCommandModule'];
    /**
     * @private
     */
    public mentionModule: IExtensionInstances['mentionModule'];
    /**
     * Reference to the import-export UI extension module.
     *
     * Set by the `importExportExtension` UI extension when the editor
     * loads. `null` when the extension is omitted.
     *
     * @private
     */
    public importExportModule: ImportExportModule | null = null;

    /**
     * Paste cleanup controller created by `pasteCleanupExtension`.
     *
     * @private
     */
    public pasteCleanupModule: IExtensionInstances['pasteCleanupModule'] = null;
    /**
     * Source code view created by `sourceCodeExtension`.
     *
     * @private
     */
    public sourceCodeModule: IExtensionInstances['sourceCodeModule'] = null;
    /**
     * @private
     */
    public tableModule: IExtensionInstances['tableModule'];
    /**
     * Service for querying and caching the editor's formatting state.
     * Shared by toolbar and quick-toolbar modules to avoid duplicate queries.
     *
     * @private
     */
    public formattingStateService: FormattingStateService | null = null;
    private readonly documentSelectionChangeHandler: EventListener = this.notifyEditorSelectionChange.bind(this);
    private readonly documentMouseDownHandler: EventListener = this.notifyDocumentMouseDown.bind(this);
    private readonly documentMouseUpHandler: EventListener = this.notifyDocumentMouseUp.bind(this);
    private readonly windowResizeHandler: EventListener = this.handleWindowResize.bind(this);
    private resizeObserver: ResizeObserver | null = null;
    private resizeObserverHandler: ResizeObserverCallback | null = null;
    /**
     * @private
     */
    public scrollParentElements: HTMLElement[]
    /**
     * Image module. Created only when the image extension is loaded.
     *
     * @private
     */
    public imageModule: IExtensionInstances['imageModule'];
    /**
     * Video module. Created only when the video extension is loaded.
     *
     * @private
     */
    public videoModule: IExtensionInstances['videoModule'];
    /**
     * Audio module. Created only when the audio extension is loaded.
     *
     * @private
     */
    public audioModule: IExtensionInstances['audioModule'];
    /**
     * Code block header. Created only when the code block extension is loaded.
     *
     * @private
     */
    public codeBlockModule: IExtensionInstances['codeBlockModule'];
    /**
     * Word and character counter module. Created only when `counterExtension`
     * is loaded. Renders the built-in status footer.
     *
     * @private
     */
    public counterModule: IExtensionInstances['counterModule'];
    /**
     * Comments module. Created only when `commentsExtension` is loaded.
     *
     * @private
     */
    public commentsModule: IExtensionInstances['commentsModule'] = null;

    /**
     * Track Changes module. Created only when `trackChangesExtension` is loaded.
     *
     * @private
     */
    public trackChangesModule: IExtensionInstances['trackChangesModule'] = null;

    /**
     * Version History module. Created only when `versionHistoryExtension` is loaded.
     *
     * @private
     */
    public versionHistoryModule: IExtensionInstances['versionHistoryModule'] = null;

    /**
     * Set by the `resizeExtension` UI extension when the editor is created.
     *
     * @private
     */
    public resizeModule: IExtensionInstances['resizeModule'];

    /**
     * Set by the `fullScreenExtension` UI extension when the editor is created.
     *
     * @private
     */
    public fullScreenModule: IExtensionInstances['fullScreenModule'];

    /**
     * Set by the `aiAssistExtension` UI extension when the editor is created.
     *
     * @private
     */
    public aiAssistModule: IExtensionInstances['aiAssistModule'] = null;
    /** Action selected by the headless keymap for the current native keydown. */
    /**
     * @private
     */
    public keyboardShortcutAction: EditorKeyBindingAction | undefined;
    /**
     * Function pointer installed by {@link ImageModule} so the toolbar's
     * action handler can dispatch a click on the `Image` toolbar item into
     * the module's `show()` method without taking a direct dependency on
     * the module class. Cleared on destroy.
     *
     * @private
     */
    public openImageDialog: (() => void) | null | undefined;
    /**
     * Function pointer installed by the video module so the toolbar's action
     * handler can open the Insert Video dialog. Cleared on destroy.
     *
     * @private
     */
    public openVideoDialog: (() => void) | null | undefined;
    /**
     * Function pointer installed by the audio module so the toolbar's action
     * handler can open the Insert Audio dialog. Cleared on destroy.
     *
     * @private
     */
    public openAudioDialog: (() => void) | null | undefined;

    /**
     * @private
     */
    public userAgentData: CustomUserAgentData;

    constructor(options?: RichTextEditorUIModel, element?: string | HTMLElement) {
        super(options, element as HTMLElement);
        initializeTelemetry('RichTextEditor UI');
        // State initialized in constructor per lifecycle spec section 2
        this.isInitialized = false;
        this.isDestroyed = false;
        this.baseEditorCore = null;
        this.editorController = null;
        this.editorHost = null;
        this.localeObj = null;
        this.isEditorFocused = false;
        this.hasCreatedEventBeenRaised = false;
        this.formattingStateService = new FormattingStateService();
        // Validate initial valueFormat per spec
        this.codeBlockModule = null;
    }

    /**
     * Extension lifecycle: resolution, module binding, UI extensions and their
     * templates. Created on first use, so it also exists when the EJ2 base
     * constructor renders before this class's constructor body runs.
     */
    private extensionManagerInstance: ExtensionManager;

    /**
     * Returns this editor's extension manager.
     *
     * @returns {ExtensionManager} Extension manager.
     */
    private get extensionManager(): ExtensionManager {
        if (!this.extensionManagerInstance) {
            this.extensionManagerInstance = new ExtensionManager(this);
        }
        return this.extensionManagerInstance;
    }

    /**
     * Names of the extensions loaded by this editor.
     *
     * Toolbar and slash-menu filtering uses this list. Shell modules do not
     * branch on a extension name themselves.
     *
     * @returns {string[]} Loaded extension names.
     * @private
     */
    public getLoadedExtensionNames(): string[] {
        return this.extensionManager.getLoadedNames();
    }

    public onPropertyChanged(newProp: RichTextEditorUIModel, oldProp: RichTextEditorUIModel): void {
        if (!this.isInitialized || this.isDestroyed) {
            return;
        }
        let isValueFormatChanged: boolean = false;
        for (const prop of Object.keys(newProp)) {
            switch (prop) {
            case 'enabled':
                if (!isNOU(newProp.enabled)) {
                    this.updateEnabled(newProp.enabled);
                    this.updatReadOnlyState();
                    this.notify(constant.modelChanged, { newProp: { enabled: newProp.enabled }, oldProp: { enabled: oldProp.enabled } });
                    if (this.baseEditorCore) {
                        this.baseEditorCore.observer.notify(constant.modelChanged,
                                                            { newProperties: { readonly: !newProp.enabled },
                                                                oldProperties: { readonly: !oldProp.enabled } });
                    }
                } else {
                    // null keeps the current state; keep the model in step with it.
                    this.setProperties({ enabled: isNOU(oldProp.enabled) ? true : oldProp.enabled }, true);
                }
                break;
            case 'width':
                if (!isNOU(newProp.width)) {
                    this.applyWidth(newProp.width);
                }
                break;
            case 'height':
                if (!isNOU(newProp.height)) {
                    this.applyHeight(newProp.height);
                }
                break;
            case 'fullScreenMode':
                if (!isNOU(newProp.fullScreenMode)) {
                    this.fullScreenMode = newProp.fullScreenMode;
                    if (this.fullScreenModule) {
                        this.fullScreenModule.refreshMode();
                    }
                }
                break;
            case 'value': {
                const incomingValue: string | EditorDocument | undefined = newProp.value;
                // Headless Editor validates the document on mount.
                const nextValue: string | EditorDocument = incomingValue !== undefined
                    ? incomingValue
                    : (oldProp ? oldProp.value : this.value);
                if ((this.valueFormat === 'html' || this.valueFormat === 'markdown') && typeof nextValue === 'string') {
                    const nextContent: string = nextValue;
                    newProp.value = nextContent;
                } else {
                    const nextDocumentRoot: EditorDocument | null = nextValue as EditorDocument;
                    newProp.value = nextDocumentRoot;
                }
                // The core layer resolves the payload format from the change-set, and a
                // `value`-only change-set does not carry `valueFormat`. Forward the
                // active format so the payload is parsed against the format the editor
                // is currently using. `this.valueFormat` already reflects an incoming
                // `valueFormat` change, because the property setter stores it before
                // this handler runs.
                if (isNOU(newProp.valueFormat)) {
                    newProp.valueFormat = this.valueFormat;
                }
                this.baseEditorCore.observer.notify(constant.modelChanged, { newProperties: newProp, oldProperties: oldProp });
                // Inform component-level listeners (e.g. the source code view)
                // as well; the value may be applied by the core asynchronously,
                // so consumers should re-read on their own tick.
                this.notify(constant.modelChanged, {
                    newProp: { value: newProp.value },
                    oldProp: { value: oldProp ? oldProp.value : undefined }
                });
                if (this.enableFormSupport) {
                    this.updateValueContainer();
                }
                this.value = nextValue;
                break;
            }
            case 'valueFormat':
                assertValidValueFormat(newProp.valueFormat);
                // Compare against `oldProp` — the property setter has already stored
                // the new value, so `this.valueFormat` already equals the incoming one.
                if (newProp.valueFormat !== oldProp?.valueFormat) {
                    isValueFormatChanged = true;
                }
                this.valueFormat = newProp.valueFormat as ValueFormat;
                break;
            case 'placeholder':
                if (this.baseEditorCore) {
                    this.baseEditorCore.observer.notify(constant.modelChanged,
                                                        { newProperties: newProp, oldProperties: oldProp });
                }
                break;
            case 'htmlAttributes':
                if (!isNOU(newProp.htmlAttributes)) {
                    this.applyHtmlAttributes(newProp.htmlAttributes);
                }
                break;
            case 'cssClass':
                this.applyCssClass(newProp.cssClass, oldProp?.cssClass);
                this.notify(constant.bindCssClass, { cssClass: newProp.cssClass, oldCssClass: oldProp?.cssClass });
                break;
            case 'locale':
                this.initializeLocale();
                this.notify(constant.modelChanged, { newProp: { locale: newProp.locale }, oldProp: { locale: oldProp.locale } });
                if (this.aiAssistModule) {
                    this.aiAssistModule.updateLocale();
                }
                if (this.toolbarModule) {
                    this.toolbarModule.updateLocale();
                }
                if (this.quickToolbarModule) {
                    this.quickToolbarModule.updateLocale();
                }
                break;
            case 'enablePersistence':
                this.enablePersistence = newProp.enablePersistence;
                break;
            case 'enableRtl':
                if (!isNOU(newProp.enableRtl)) {
                    this.applyRtlClass(newProp.enableRtl);
                    this.notify(constant.modelChanged, {
                        newProp: { enableRtl: newProp.enableRtl }, oldProp: { enableRtl: oldProp.enableRtl }
                    });
                    if (this.baseEditorCore) {
                        this.baseEditorCore.observer.notify(constant.modelChanged,
                                                            { newProperties: newProp, oldProperties: oldProp });
                    }
                }
                break;
            case 'saveInterval':
                if (!isNOU(newProp.saveInterval)) {
                    this.saveInterval = newProp.saveInterval;
                }
                break;
            case 'toolbarSettings':
                if (!isNOU(newProp.toolbarSettings)) {
                    this.applyToolbarSettings(
                        newProp.toolbarSettings as ToolbarSettingsModel,
                        oldProp?.toolbarSettings as ToolbarSettingsModel | undefined
                    );
                    if (this.aiAssistModule) {
                        this.aiAssistModule.refreshToolbar();
                    }
                }
                break;
            case 'fontColor':
                if (!isNOU(newProp.fontColor)) {
                    this.notify(constant.modelChanged, { newProp: newProp, oldProp: oldProp });
                }
                break;
            case 'backgroundColor':
                if (!isNOU(newProp.backgroundColor)) {
                    this.notify(constant.modelChanged, { newProp: newProp, oldProp: oldProp });
                }
                break;
            case 'format':
                if (!isNOU(newProp.format)) {
                    this.notify(constant.modelChanged, { newProp: newProp, oldProp: oldProp });
                }
                break;
            case 'readOnly':
                this.updatReadOnlyState();
                this.notify(constant.modelChanged, { newProp: newProp, oldProp: oldProp });
                if (this.baseEditorCore) {
                    // The core option is named `readonly`; translate from the public `readOnly`.
                    this.baseEditorCore.observer.notify(constant.modelChanged,
                                                        { newProperties: { readonly: newProp.readOnly },
                                                            oldProperties: { readonly: oldProp.readOnly } });
                }
                break;
            case 'quickToolbarSettings':
                if (!isNOU(newProp.quickToolbarSettings)) {
                    this.notify(constant.modelChanged, { newProp: newProp, oldProp: oldProp });
                }
                break;
            case 'fontSize':
                if (!isNOU(newProp.fontSize)) {
                    this.notify(constant.modelChanged, { newProp: newProp, oldProp: oldProp });
                }
                break;
            case 'fontFamily':
                if (!isNOU(newProp.fontFamily)) {
                    this.notify(constant.modelChanged, { newProp: newProp, oldProp: oldProp });
                }
                break;
            case 'lineHeight':
                if (!isNOU(newProp.lineHeight)) {
                    this.notify(constant.modelChanged, { newProp: newProp, oldProp: oldProp });
                }
                break;
            case 'emojiSettings':
            case 'mentionSettings':
            case 'slashCommandSettings':
                this.notify(constant.modelChanged, { newProp: newProp, oldProp: oldProp });
                break;
            case 'sidebarSettings':
                this.notify(constant.modelChanged, { newProp: newProp, oldProp: oldProp });
                break;
            case 'formatPainterSettings':
            case 'clearFormatSettings':
                // Clear Format settings are read by the clear-format extension
                // every time the command fires, so no extra wiring is needed
                // beyond notifying subscribers for tests and external listeners.
                this.notify(constant.modelChanged, { newProp: newProp, oldProp: oldProp });
                break;
            case 'listSettings':
                if (newProp.listSettings !== undefined) {
                    this.notify(constant.modelChanged, {
                        newProp: newProp,
                        oldProp: oldProp
                    });
                }
                break;
            case 'tableSettings':
                if (!isNOU(newProp.tableSettings) && !isNOU(newProp.tableSettings.resize)) {
                    // Column resizing is set up when the editor is built; rebuild with the current content.
                    this.save();
                    this.refresh();
                }
                break;
            case 'interactionSettings':
                if (!isNOU(newProp.interactionSettings)) {
                    this.baseEditorCore.observer.notify(constant.modelChanged, {
                        newProperties: newProp.interactionSettings,
                        oldProperties: oldProp.interactionSettings
                    });
                }
                break;
            case 'imageSettings':
                if (!isNOU(newProp.imageSettings)) {
                    this.applyImageSettings(
                        newProp.imageSettings as ImageSettingsModel,
                        oldProp ? (oldProp.imageSettings as ImageSettingsModel) : undefined
                    );
                }
                break;
            case 'videoSettings':
                if (!isNOU(newProp.videoSettings)) {
                    this.applyVideoSettings(
                        newProp.videoSettings as VideoSettingsModel,
                        oldProp ? (oldProp.videoSettings as VideoSettingsModel) : undefined
                    );
                }
                break;
            case 'audioSettings':
                if (!isNOU(newProp.audioSettings)) {
                    this.applyAudioSettings(
                        newProp.audioSettings as AudioSettingsModel,
                        oldProp ? (oldProp.audioSettings as AudioSettingsModel) : undefined
                    );
                }
                break;
            case 'pasteCleanupSettings':
                if (!isNOU(newProp.pasteCleanupSettings) && this.isInitialized && !this.isDestroyed) {
                    this.notify(constant.pasteCleanupModelChanged, { settings: this.pasteCleanupSettings });
                }
                break;
            case 'allowedCssProperties':
                if (this.isInitialized && !this.isDestroyed) {
                    updateInlineStyleProperties(this);
                }
                break;
            case 'linkSettings':
                if (!isNOU(newProp.linkSettings)) {
                    this.linkSettings = newProp.linkSettings as LinkSettingsModel;
                    if (this.isInitialized && !this.isDestroyed && this.linkModule) {
                        this.notify(constant.linkModelChanged, this.linkSettings);
                    }
                }
                break;
            case 'enableFormSupport':
                if (!isNOU((newProp as RichTextEditorUIModel).enableFormSupport)) {
                    if ((newProp as RichTextEditorUIModel).enableFormSupport && !this.valueContainer) {
                        // Enable form support: create the hidden textarea
                        this.createValueContainer();
                        this.bindFormResetListener();
                    } else if (!(newProp as RichTextEditorUIModel).enableFormSupport && this.valueContainer) {
                        // Disable form support: remove the hidden textarea and unbind listeners
                        this.unbindFormResetListener();
                        if (this.element && this.element.contains(this.valueContainer)) {
                            this.element.removeChild(this.valueContainer);
                        }
                        this.valueContainer = null;
                    }
                    this.enableFormSupport = (newProp as RichTextEditorUIModel).enableFormSupport;
                }
                break;
            case 'codeBlockSettings':
                if (newProp.codeBlockSettings !== undefined) {
                    this.codeBlockSettings = newProp.codeBlockSettings as CodeBlockSettingsModel;
                    if (this.isInitialized && !this.isDestroyed && this.codeBlockModule) {
                        this.codeBlockModule.refreshSettings();
                    }
                }
                break;
            case 'commentSettings':
                if (newProp.commentSettings !== undefined) {
                    this.notify(constant.modelChanged, { newProp: newProp, oldProp: oldProp });
                }
                break;
            case 'trackChangesSettings':
                if (newProp.trackChangesSettings !== undefined) {
                    this.notify(constant.modelChanged, { newProp: newProp, oldProp: oldProp });
                }
                break;
            case 'versionHistorySettings':
                if (newProp.versionHistorySettings !== undefined) {
                    this.notify(constant.modelChanged, { newProp: newProp, oldProp: oldProp });
                }
                break;
            case 'aiAssistSettings':
                if (this.aiAssistModule) {
                    this.aiAssistModule.refreshSettings();
                }
                break;
            case 'collaborationSettings':
                if (newProp.collaborationSettings !== undefined) {
                    this.notify(constant.modelChanged, { newProp: newProp, oldProp: oldProp });
                }
                break;
            case 'resizeSettings':
                if (this.resizeModule) {
                    this.resizeModule.refresh();
                }
                break;
            case 'counterSettings':
                if (newProp.counterSettings !== undefined) {
                    // `counterSettings` is a complex property: the payload holds
                    // only the changed child, so the model is not replaced here.
                    this.notify(constant.modelChanged, { newProp: newProp, oldProp: oldProp });
                }
                break;
            default:
                break;
            }
        }
        // `valueFormat` may be reassigned together with the existing `value` in
        // the same data-binding cycle. The `value` case above runs before the
        // format is known (key order is not guaranteed), so the pushed payload is
        // normalized to the previous format. Re-serialize from the live headless
        // document once the loop has settled, so the getter immediately reflects
        // the current `valueFormat` without waiting for a user edit.
        if (isValueFormatChanged && this.baseEditorCore && this.baseEditorCore.editor) {
            if (this.valueFormat === 'json') {
                this.value = this.baseEditorCore.editor.getDocument() as unknown as EditorDocument;
            } else if (this.valueFormat === 'html') {
                this.value = this.baseEditorCore.editor.getHtml();
            } else {
                this.value = this.baseEditorCore.editor.getMarkdown();
            }
        }
    }

    /**
     * Routes `imageSettings` mutations to the live `EditorUploadPopup` inside
     * the image module. Each property is diffed against the previous value
     * inside `imageModelChanged` so the module can re-wire only what changed.
     *
     * No-op when the editor has not finished initializing or has already
     * been destroyed.
     *
     * @param {ImageSettingsModel} next - Incoming image settings.
     * @param {ImageSettingsModel} [prev] - Previous image settings, when known.
     * @returns {void}
     */
    private applyImageSettings(next: ImageSettingsModel, prev?: ImageSettingsModel): void {
        if (!this.isInitialized || this.isDestroyed) {
            return;
        }
        if (!this.imageModule) {
            // No module registered; mutate the model silently so reads stay
            // consistent even when the image module is not in use.
            return;
        }
        const diff: { kind: string; value: unknown }[] = [];
        const trackedKeys: (keyof ImageSettingsModel)[] = [
            'allowedTypes', 'maxFileSize', 'uploadUrl', 'removeUrl', 'imageUrl',
            'saveFormat', 'display', 'dimension', 'resize'
        ];
        for (const key of trackedKeys) {
            const nextVal: unknown = (next as Record<string, unknown>)[key as string];
            const prevVal: unknown = prev ? ((prev as Record<string, unknown>)[key as string]) : undefined;
            if (nextVal !== prevVal) {
                diff.push({ kind: key, value: nextVal });
            }
        }
        // Single notify covers all kinds so subscribers can iterate.
        this.notify(constant.imageModelChanged, { changes: diff });
    }

    /**
     * Routes `videoSettings` mutations to the live upload popup inside the video module.
     *
     * @param {VideoSettingsModel} next - Incoming video settings.
     * @param {VideoSettingsModel} [prev] - Previous video settings, when known.
     * @returns {void}
     */
    private applyVideoSettings(next: VideoSettingsModel, prev?: VideoSettingsModel): void {
        if (!this.isInitialized || this.isDestroyed || !this.videoModule) {
            return;
        }
        const diff: { kind: string; value: unknown }[] = [];
        const trackedKeys: (keyof VideoSettingsModel)[] = [
            'allowedTypes', 'maxFileSize', 'uploadUrl', 'removeUrl', 'videoUrl',
            'saveFormat', 'display', 'dimension', 'resize', 'playback'
        ];
        for (const key of trackedKeys) {
            const nextVal: unknown = (next as Record<string, unknown>)[key as string];
            const prevVal: unknown = prev ? ((prev as Record<string, unknown>)[key as string]) : undefined;
            if (nextVal !== prevVal) {
                diff.push({ kind: key, value: nextVal });
            }
        }
        this.notify(constant.videoModelChanged, { changes: diff });
    }

    /**
     * Routes `audioSettings` mutations to the live upload popup inside the audio module.
     *
     * @param {AudioSettingsModel} next - Incoming audio settings.
     * @param {AudioSettingsModel} [prev] - Previous audio settings, when known.
     * @returns {void}
     */
    private applyAudioSettings(next: AudioSettingsModel, prev?: AudioSettingsModel): void {
        if (!this.isInitialized || this.isDestroyed || !this.audioModule) {
            return;
        }
        const diff: { kind: string; value: unknown }[] = [];
        const trackedKeys: (keyof AudioSettingsModel)[] = [
            'allowedTypes', 'maxFileSize', 'uploadUrl', 'removeUrl', 'audioUrl',
            'saveFormat', 'layoutOption', 'playback'
        ];
        for (const key of trackedKeys) {
            const nextVal: unknown = (next as Record<string, unknown>)[key as string];
            const prevVal: unknown = prev ? ((prev as Record<string, unknown>)[key as string]) : undefined;
            if (nextVal !== prevVal) {
                diff.push({ kind: key, value: nextVal });
            }
        }
        this.notify(constant.audioModelChanged, { changes: diff });
    }

    protected preRender(): void {
        // Validate host element is attached to DOM per lifecycle spec section 3.2
        if (!this.element) {
            throw new Error('EditorBase: Host element must be attached to the DOM');
        }
        this.initializeLocale();
        this.isBlur = true;
        // Build the editor wrapper hierarchy and pass the content wrapper to EditorCore.
        const editorContainer: HTMLElement = this.createElement('div', { className: 'e-rte-ui-container' });
        const contentContainer: HTMLElement = this.createElement('div', { className: 'e-rte-ui-content-container' });
        editorContainer.appendChild(contentContainer);
        this.editorHost = contentContainer;
        this.element.appendChild(editorContainer);
        this.rootElement = editorContainer;
        attributes(this.element, { role: 'application', 'aria-label': 'Rich Text Editor' });
        this.applyHostConfiguration();
        // Store the initial value as defaultValue for reset behavior
        this.defaultValue = this.value;
        // Create hidden textarea for form support if enabled
        if (this.enableFormSupport) {
            this.createValueContainer();
        }
    }

    private initializeModules(): void {
        this.editorController = new EditorController(this.baseEditorCore);
        if (this.toolbarSettings.enable) {
            this.toolbarModule = new ToolbarModule(this, this.localeObj);
        }
        this.quickToolbarModule = new QuickToolbarModule(this, this.localeObj);
        // linkModule, tableModule, imageModule, and other modules are created by their respective extension contributors
    }
    protected render(): void {
        // Mount the runtime inside the editor host
        assertValidValueFormat(this.valueFormat);
        // Resolve once per render. Editor extensions go to EditorCore; their plugins
        // queue RTE modules that are created after the core exists. UI extensions
        // never reach EditorCore; they are created after the modules.
        this.extensionManager.resolve();
        this.extensionManager.beginModuleBinding();
        if (this.editorHost) {
            const initialDocumentRoot: EditorDocument | null = this.valueFormat === 'json' ? this.value as EditorDocument : null;
            const initialContent: string | null = (this.valueFormat === 'html' || this.valueFormat === 'markdown') && typeof this.value === 'string'
                ? this.value : null;
            const editorCoreOptions: IEditorCoreOptions = {
                hostElement: this.editorHost,
                value: this.value as string,
                content: initialContent,
                valueFormat: this.valueFormat,
                enableRtl: this.enableRtl,
                placeholder: this.placeholder,
                enableAutoFormat: this.interactionSettings ? this.interactionSettings.enableAutoFormat : true,
                enableTabKeyIndent: this.interactionSettings ? this.interactionSettings.enableTabKeyIndent : true,
                extensions: this.extensionManager.editorExtensions,
                documentRoot: initialDocumentRoot as DocumentRoot,
                readonly: this.readOnly || this.enabled === false,
                clipboard: this.extensionManager.getClipboardOptions()
            };
            this.baseEditorCore = new EditorCore(editorCoreOptions);
            this.inputElement = this.baseEditorCore.getInputElement();
            this.inputElement.id = this.element.id + '_edit-view';
        }
        this.isInitialized = true;
        this.applyRtlClass(this.enableRtl);
        if (isNOU(this.enabled)) {
            // null or undefined means the default: enabled.
            this.setProperties({ enabled: true }, true);
        }
        this.updateEnabled(this.enabled);
        this.initializeModules();
        // Creates the queued extension modules, then the UI extensions.
        this.extensionManager.endModuleBinding();
        this.updatReadOnlyState(true);
        this.wireResizeObserver();
        this.notify(events.initialEnd, {});
        if (this.element.dataset.rteUnitTesting === 'true') {
            this.userAgentData = new CustomUserAgentData(Browser.userAgent, true);
        } else {
            this.userAgentData = new CustomUserAgentData(Browser.userAgent, false);
        }
        this.renderComplete();

    }
    // Initializes and attaches a ResizeObserver to monitor element size changes.
    private wireResizeObserver(): void {
        this.unwireResizeObserver();
        this.resizeObserverHandler = this.handleResizeObserverEntries.bind(this);
        this.resizeObserver = new ResizeObserver(this.resizeObserverHandler);
        this.resizeObserver.observe(this.element);
    }
    // Refreshes toolbar overflow when the observed element is resized.
    private handleResizeObserverEntries(): void {
        if (this.toolbarModule) {
            this.toolbarModule.refreshOverflow();
        }
    }
    // Disconnects and clears the existing ResizeObserver instance.
    private unwireResizeObserver(): void {
        if (this.resizeObserver) {
            this.resizeObserver.disconnect();
            this.resizeObserver = null;
        }
        this.resizeObserverHandler = null;
    }

    /**
     * Provides chainable command builder for executing editor commands.
     * Enables fluent API for type-safe command execution.
     *
     * @example
     * // Toggle formatting
     * editor.commands().bold().apply();
     * editor.commands().italic().apply();
     *
     * // Commands with options
     * editor.commands().link().url('https://example.com').text('Link').apply();
     * editor.commands().fontColor().color('#FF0000').apply();
     * editor.commands().setTextAlign().align('center').apply();
     *
     * @returns {CommandExecutor} Command builder instance
     * @public
     */
    public commands(): CommandExecutor {
        return new CommandExecutor(this);
    }

    /**
     * Provides UI actions for the editor.
     *
     * @public
     */
    public ui: EditorUi = new EditorUi(this);

    /**
     * Sets focus on the editor's editable element.
     *
     * Triggers the editor's focus-in handling after the editable element
     * receives focus.
     *
     * @returns {void}
     * @public
     */
    public focusIn(): void {
        if (this.inputElement && typeof this.inputElement.focus === 'function') {
            this.inputElement.focus();
            this.handleFocusIn({} as FocusEvent);
        }
    }

    /**
     * Removes focus from the editor's editable element.
     *
     * Triggers the editor's focus-out handling after the editable element
     * loses focus.
     *
     * @returns {void}
     * @public
     */
    public focusOut(): void {
        if (this.inputElement) {
            this.inputElement.blur();
            this.handleFocusOut({} as FocusEvent);
        }
    }

    /**
     * Saves the current editor content programmatically to the `value` property.
     *
     * The content is saved as an editor document when `valueFormat` is `json`,
     * as an HTML string when it is `html`, and as a Markdown string when it is
     * `markdown`.
     *
     * @returns {void}
     * @public
     */
    public save(): void {
        if (this.valueFormat === 'json') {
            this.setProperties(
                { value: this.baseEditorCore.editor.getDocument() },
                true
            );
        } else if (this.valueFormat === 'html') {
            this.setProperties(
                { value: this.baseEditorCore.editor.getHtml() },
                true
            );
        } else {
            this.setProperties(
                { value: this.baseEditorCore.editor.getMarkdown() },
                true
            );
        }
    }

    /**
     * Uploads the supplied binary file data using the endpoint configured
     * through `imageSettings.uploadUrl`. The method validates file type and
     * size, then either:
     *
     * - Fires `fileUploadFailed` synchronously with a configuration /
     *   validation error message when the upload cannot proceed
     *   (`uploadUrl` is `null`, the extension is not in `allowedTypes`, or
     *   `blobData.size > maxFileSize`); or
     * - Fires cancelable `beforeFileUpload`, then delegates to the image
     *   module's `EditorUploadPopup.show(file)`. From that point the popup's
     *   existing pipeline takes over: it emits `fileUploading` (NOT
     *   cancellable) and ultimately `fileUploadSuccess` or
     *   `fileUploadFailed`.
     *
     * The method does NOT mutate the editor document directly. Consumers
     * observing `fileUploadSuccess` are responsible for inserting the
     * resulting image (typically via the controller execute command
     * `insertImage`).
     *
     * @param {string} fileType - File extension (`.png`) or MIME type
     *   (`image/png`).
     * @param {Blob} blobData - Binary data to upload.
     * @returns {void}
     *
     * @private
     */
    public uploadFile(fileType: string, blobData: Blob): void {
        const settings: ImageSettingsModel = this.imageSettings;
        if (!settings || !blobData) {
            return;
        }
        const ext: string = this.normalizeImageExtension(fileType);
        if (settings.allowedTypes && settings.allowedTypes.indexOf(ext) === -1) {
            this.trigger('fileUploadFailed', {
                name: 'fileUploadFailed',
                source: 'Image',
                message: 'Image type not allowed: ' + ext
            });
            return;
        }
        if (typeof blobData.size === 'number' &&
            typeof settings.maxFileSize === 'number' &&
            blobData.size > settings.maxFileSize) {
            this.trigger('fileUploadFailed', {
                name: 'fileUploadFailed',
                source: 'Image',
                message: 'Image size exceeds ' + settings.maxFileSize + ' bytes.'
            });
            return;
        }
        if (!settings.uploadUrl) {
            this.trigger('fileUploadFailed', {
                name: 'fileUploadFailed',
                source: 'Image',
                message: 'uploadUrl is not configured.'
            });
            return;
        }
        // Cancelable hook so app code can abort the network path.
        this.trigger('beforeFileUpload', { name: 'beforeFileUpload', source: 'Image' });
        // After exposing `beforeFileUpload` consumers can set args.cancel =
        // true on the args object; emulation is done by throwing a
        // `trigger` listener that returns false. Here we keep the simple
        // form: the consumer observes `fileUploading`/`fileUploadSuccess`
        // explicitly to learn about state.
        if (this.imageModule &&
            typeof (this.imageModule as { uploadFileShow?: unknown }).uploadFileShow === 'function') {
            (this.imageModule as unknown as { uploadFileShow(blob: Blob, type: string): void })
                .uploadFileShow(blobData, fileType);
        }
    }

    /**
     * Normalizes a file-type argument to a `.ext` token compatible with
     * `ImageSettings.allowedTypes`. Accepts either a leading-dot extension
     * (`.png`) or a MIME type (`image/png`).
     *
     * @param {string} fileType - File extension or MIME type.
     * @returns {string} Normalized extension starting with `.`.
     */
    private normalizeImageExtension(fileType: string): string {
        const lower: string = (fileType || '').toLowerCase();
        if (lower.charAt(0) === '.') { return lower; }
        const tail: string = (lower.split('/').pop() || '').trim();
        return '.' + tail;
    }

    /**
     * Get the current document as an `EditorDocument`.
     *
     * @returns {EditorDocument | null} The public document, or `null` if the
     *   editor is not mounted.
     * @public
     *
     */
    public getDocument(): EditorDocument | null {

        if (isNOU(this.baseEditorCore.editor)) {
            return null;
        }
        // Headless Editor's `DocumentRoot` IS the public `EditorDocument`.
        return this.baseEditorCore.editor.getDocument() as unknown as EditorDocument;
    }

    /**
     * Get the current document as an HTML string.
     *
     * Delegates to the Headless Editor (`getHtml()`).
     *
     * @returns {string} The HTML representation, or '' if not mounted.
     * @public
     */
    public getHtml(): string {
        if (!this.baseEditorCore.editor) {
            return '';
        }
        return this.baseEditorCore.editor.getHtml();
    }

    /**
     * Get the current document as a Markdown string.
     *
     * Requires the Markdown extension (`markdownExtension`) to be loaded.
     *
     * @returns {string} The Markdown representation, or '' if not mounted
     * or the Markdown extension is not loaded.
     * @public
     */
    public getMarkdown(): string {
        if (!this.baseEditorCore.editor) {
            return '';
        }
        return this.baseEditorCore.editor.getMarkdown();
    }

    /**
     * Get the current document as plain text.
     *
     * Delegates to the Headless Editor (`getText()`).
     *
     * @returns {string} The plain text, or '' if not mounted.
     * @public
     */
    public getText(): string {
        if (!this.baseEditorCore.editor) {
            return '';
        }
        return this.baseEditorCore.editor.getText();
    }

    /**
     * Get the currently selected content as plain text.
     *
     * The editor keeps its selection when the focus moves out of the content, so the last selection is still returned.
     *
     * @returns {string} The selected text, or '' if nothing is selected or the editor is not mounted.
     * @public
     */
    public getSelection(): string {
        if (!this.baseEditorCore || !this.baseEditorCore.editor) {
            return '';
        }
        return this.baseEditorCore.editor.getSelectionText();
    }

    /**
     * Returns the CSS class.
     *
     * @param {boolean} [isSpace] - Specifies whether to include a space before the CSS class.
     * @returns {string} The CSS class.
     * @private
     */
    public getCssClass(isSpace?: boolean): string {
        return (isNullOrUndefined(this.cssClass) ? '' : isSpace ? ' ' + this.cssClass : this.cssClass);
    }

    protected getPersistData(): string {
        return this.addOnPersist(['value']);
    }

    protected getModuleName(): string {
        return 'richtexteditor-ui';
    }

    /**
     * Declares the modules this instance needs that are routed through
     * EJ2's `Component.Inject` machinery. Toolbar and quick toolbar are
     * created in `render()`. Extension modules are created by the extension
     * that owns them. Slash command is not an injectable module.
     *
     * @returns {ModuleDeclaration[]} - the module declarations to inject.
     * @private
     */
    public requiredModules(): ModuleDeclaration[] {
        return [];
    }

    private applyHostConfiguration(): void {
        if (!this.element) {
            return;
        }
        this.applyHtmlAttributes(this.htmlAttributes);
        this.applyWidth(this.width);
        this.applyHeight(this.height);
        this.applyCssClass(this.cssClass);
    }

    private applyWidth(width: string | number): void {
        if (width !== 'auto') {
            setStyleAttribute(this.element, { 'width': formatUnit(width) });
        } else {
            this.element.style.width = 'auto';
        }
        this.width = width;
    }

    private applyHeight(height: string | number): void {
        if (height !== 'auto') {
            setStyleAttribute(this.element, { 'height': formatUnit(height) });
        } else {
            this.element.style.height = 'auto';
        }
        this.height = height;
    }

    private applyHtmlAttributes(htmlAttributes?: { [key: string]: string }): void {
        for (const htmlAttr of Object.keys(htmlAttributes)) {
            const value: string = htmlAttributes[htmlAttr as string];
            if (htmlAttr === 'class') {
                this.element.classList.add(value);
            } else if (htmlAttr === 'id') {
                this.element.id = value;
            } else if (htmlAttr === 'disabled' && value === 'disabled') {
                this.enabled = false;
            } else if (htmlAttr === 'readonly' && value === 'readonly') {
                this.readOnly = true;
            } else if (htmlAttr === 'style') {
                this.element.style.cssText = value;
                this.applyWidth(this.width);
                this.applyHeight(this.height);
            } else if (htmlAttr === 'width') {
                this.applyWidth(value);
            } else if (htmlAttr === 'height') {
                this.applyHeight(value);
            } else {
                this.element.setAttribute(htmlAttr, value);
            }
        }
    }

    private applyCssClass(cssClass?: string, oldCssClass?: string): void {
        if (oldCssClass) {
            this.updateCssClass(oldCssClass, false);
        }
        if (cssClass) {
            this.updateCssClass(cssClass, true);
        }
    }

    private applyRtlClass(enableRtl: boolean): void {
        if (enableRtl) {
            addClass([this.element], classes.CLS_RTL);
        } else if (this.element.classList.contains(classes.CLS_RTL)) {
            removeClass([this.element], classes.CLS_RTL);
        }
    }

    private updateCssClass(cssClass: string, setCssClass: boolean): void {
        const allClassName: string[] = cssClass.split(' ');
        for (let i: number = 0; i < allClassName.length; i++) {
            const className: string = allClassName[i as number].trim();
            if (className !== '') {
                if (setCssClass) {
                    this.element.classList.add(className);
                } else {
                    this.element.classList.remove(className);
                }
            }
        }
    }

    private wireEvents(): void {
        if (!this.inputElement || !this.element || this.readOnly || !this.enabled ||
            !this.baseEditorCore || !this.baseEditorCore.observer || this.isUiEventsWired) {
            return;
        }
        EventHandler.add(this.element, 'focusin', this.handleFocusIn, this);
        EventHandler.add(this.element, 'focusout', this.handleFocusOut, this);
        this.baseEditorCore.observer.on('editor-mouseup', this.editorMouseUpHandler, this);
        this.baseEditorCore.observer.on('editor-keyup', this.onKeyUpHandler, this);
        this.baseEditorCore.observer.on('editor-keydown', this.notifyEditorKeydown, this);
        this.scrollParentElements = getScrollableParent(this.element);
        for (const element of this.scrollParentElements) {
            EventHandler.add(element, 'scroll', this.scrollHandler, this);
        }
        const ownerDocument: Document | null = this.inputElement.ownerDocument || null;
        if (ownerDocument) {
            EventHandler.add(ownerDocument, 'selectionchange', this.documentSelectionChangeHandler, this);
            EventHandler.add(ownerDocument, 'mousedown', this.documentMouseDownHandler, this);
            EventHandler.add(ownerDocument, 'mouseup', this.documentMouseUpHandler, this);
            const ownerWindow: Window = ownerDocument.defaultView;
            ownerWindow.addEventListener('resize', this.windowResizeHandler);
        }
        EventHandler.add(this.inputElement, 'scroll', this.contentScrollHandler, this);
        this.isUiEventsWired = true;
        // Bind form reset listener if form support is enabled
        this.bindFormResetListener();
    }

    private editorMouseUpHandler(args: Event): void {
        if (this.isSelectionInEditor()) {
            this.notify(constant.editorMouseup, { originalEvent: args });
        }
        const state: FormattingState = this.formattingStateService.refreshFormattingState(this.baseEditorCore);
        this.triggerUpdatedToolbarStatus(state);
    }

    /**
     * Utility to check if selection is within RTE
     *
     * @private
     * @returns {boolean} `true` if the selection is within the RTE; otherwise, `false`.
     */
    public isSelectionInEditor(): boolean {
        const selection: Selection = this.inputElement.ownerDocument.getSelection();
        if (selection.rangeCount > 0) {
            const range: Range = selection.getRangeAt(0);
            if (range && (this.inputElement.contains(range.startContainer) &&
                this.inputElement.contains(range.endContainer))) {
                return true;
            }
        }
        return false;
    }

    private onDocumentClick(args: MouseEvent): void {
        const target: HTMLElement = args.target as HTMLElement;
        const editorUIElement: Element = closest(target, '.' + classes.CLS_EDITOR_UI);
        if (!this.element.contains(target as Node) && document !== args.target && editorUIElement !== this.element &&
            !closest(target, '[aria-owns="' + this.element.id + '"]')) {
            this.isBlur = true;
        }
        const hideQuickToolbarChecker: boolean = this.quickToolbarModule && this.quickToolbarSettings.enable;
        if ((hideQuickToolbarChecker && !isNOU(closest(target, '.' + 'e-rte-ui-toolbar-wrapper')) && !isNOU(closest(target, '.' + 'e-rte-ui-elements')))) {
            this.quickToolbarModule.hideQuickToolbars();
        }
    }

    private scrollHandler(e: Event): void {
        if (this.element) {
            this.notify(constant.parentScroll, { args: e });
        }
    }

    /**
     * Forwards `keyup` events from the editor input element to internal
     * observers via the {@link constant.editorKeyup|editorKeyup} event.
     *
     * @param {KeyboardEvent} e - The native keyboard event.
     * @returns {void}
     * @private
     */
    private onKeyUpHandler(e: KeyboardEvent | { originalEvent?: KeyboardEvent }): void {
        // EditorCore sends { originalEvent }; pass the keyboard event itself on.
        const keyEvent: KeyboardEvent = (e && (e as { originalEvent?: KeyboardEvent }).originalEvent) || e as KeyboardEvent;
        this.notify(constant.editorKeyup, { originalEvent: keyEvent });
        const state: FormattingState = this.formattingStateService.refreshFormattingState(this.baseEditorCore);
        this.triggerUpdatedToolbarStatus(state);
    }

    /**
     * Raises `beforeKeyAction` from the Headless Editor `beforeKeyAction` event, which covers Enter, Backspace
     * and Delete and skips IME composition. A `cancel` set by the handler is written back to the Headless
     * payload, so Headless stops every editor handler for the key and prevents the browser default.
     *
     * @param {Object} payload - The Headless event payload.
     * @param {string} payload.key - The pressed key.
     * @param {KeyboardEvent} payload.event - The keydown event.
     * @param {boolean} payload.cancel - Set to `true` to stop the key action.
     * @returns {void}
     */
    private onBeforeKeyAction(payload: { key: BeforeKeyActionEventArgs['key']; event: KeyboardEvent; cancel: boolean }): void {
        const args: BeforeKeyActionEventArgs = { name: 'beforeKeyAction', key: payload.key, originalEvent: payload.event, cancel: false };
        this.trigger('beforeKeyAction', args);
        if (args.cancel) {
            payload.cancel = true;
        }
    }

    /**
     * Forwards `keydown` events from the editor input element to internal
     * observers via the {@link constant.editorKeydown|editorKeydown} event.
     *
     * @param {KeyboardEvent} e - The native keyboard event.
     * @param {{name}}e.name - Describes the name.
     * @param {{originalEvent}}e.originalEvent - Specifies the original event.
     * @returns {void}
     * @private
     */

    private notifyEditorKeydown(e: {name: string, originalEvent: KeyboardEvent}): void {
        const action: EditorKeyBindingAction | undefined = this.keyboardShortcutAction;
        this.keyboardShortcutAction = undefined;
        const event: KeyboardEvent = e.originalEvent;
        this.toolbarFocusKeydownHandler(event);
        this.notify(constant.editorKeydown, { originalEvent: event, action: action });
    }

    private toolbarFocusKeydownHandler(event: KeyboardEvent): void {
        const binding: string | undefined = KeyBindingRegistry.getResolvedKeyBinding(this, 'toolbar-focus');
        if (!binding) {
            return;
        }
        const tokens: string[] = binding.toLowerCase().split('+');
        const key: string = tokens.pop() || '';
        const hasCtrl: boolean = tokens.indexOf('ctrl') !== -1;
        const hasMeta: boolean = tokens.indexOf('meta') !== -1;
        const hasAlt: boolean = tokens.indexOf('alt') !== -1;
        const hasShift: boolean = tokens.indexOf('shift') !== -1;
        if (key !== (event.key || '').toLowerCase() || event.ctrlKey !== hasCtrl ||
            event.metaKey !== hasMeta || event.altKey !== hasAlt || event.shiftKey !== hasShift) {
            return;
        }
        // Only proceed if toolbar is enabled
        if (!this.toolbarSettings || !this.toolbarSettings.enable) {
            return;
        }

        // Check if cursor is on a link; if so, show link quick toolbar
        const selection: Selection = this.inputElement.ownerDocument.getSelection();
        if (selection && selection.rangeCount > 0) {
            const range: Range = selection.getRangeAt(0);
            const selectedStartNode: HTMLElement = range.startContainer.nodeName === '#text' ?
                (range.startContainer.parentElement as HTMLElement) : (range.startContainer as HTMLElement);
            const selectedEndNode: HTMLElement = range.endContainer.nodeName === '#text' ?
                (range.endContainer.parentElement as HTMLElement) : (range.endContainer as HTMLElement);
            // Check if both start and end are within <a> elements and range is collapsed
            if (selectedStartNode && selectedEndNode && selectedStartNode.closest('a') &&
                selectedEndNode.closest('a') && range.collapsed) {
                const linkElement: HTMLElement | null = selectedStartNode.closest('a') as HTMLElement;
                if (linkElement && this.quickToolbarModule) {
                    const linkToolbar: BaseQuickToolbar | null = this.quickToolbarModule.getToolbar('Link');
                    if (linkToolbar) {
                        linkToolbar.showPopup(linkElement, event);
                    }
                }
            }
        }
        // Determine which toolbar to focus (quick toolbar if rendered, else main toolbar)
        const quickToolbarTypes: string[] = ['Text', 'Image', 'Link', 'Table'];
        let toolbarElement: HTMLElement | null = null;
        if (this.quickToolbarModule) {
            for (const type of quickToolbarTypes) {
                const quickToolbar: { isRendered?: boolean; element?: HTMLElement } | null =
                    this.quickToolbarModule.getToolbar(type as 'Text' | 'Image' | 'Link' | 'Table');
                if (quickToolbar && quickToolbar.isRendered && quickToolbar.element) {
                    toolbarElement = quickToolbar.element;
                    break;
                }
            }
        }
        if (!toolbarElement && this.toolbarModule) {
            toolbarElement = this.toolbarModule.element;
        }
        if (!toolbarElement) {
            return;
        }

        // Focus the first toolbar item
        const firstItem: HTMLElement = toolbarElement.querySelector(
            '.e-toolbar-item:not(.e-overlay)[title]'
        ) as HTMLElement;
        if (firstItem && firstItem.firstElementChild) {
            event.preventDefault();
            const firstChild: HTMLElement = firstItem.firstElementChild as HTMLElement;
            firstChild.removeAttribute('tabindex');
            firstChild.focus();
        }
    }

    /**
     * Forwards `selectionchange` events from the owner document to internal
     * observers via the {@link constant.editorSelectionChange|editorSelectionChange} event.
     *
     * @param {Event} e - The native selectionchange event.
     * @returns {void}
     * @private
     */
    private notifyEditorSelectionChange(e: Event): void {
        if (!this.isSelectionInEditor()) {
            return;
        }
        this.baseEditorCore.updateLastSelection();
        this.notify(constant.editorSelectionChange, { originalEvent: e });
    }

    /**
     * Forwards `mousedown` events from the owner document to internal
     * observers via the {@link constant.documentMouseDown|documentMouseDown} event.
     *
     * @param {MouseEvent} e - The native mouse event.
     * @returns {void}
     * @private
     */
    private notifyDocumentMouseDown(e: MouseEvent): void {
        this.notify(constant.documentMouseDown, { originalEvent: e });
    }

    /**
     * Forwards `mouseup` events from the owner document to internal
     * observers via the {@link constant.documentMouseUp|documentMouseUp} event.
     *
     * @param {MouseEvent} e - The native mouse event.
     * @returns {void}
     * @private
     */
    private notifyDocumentMouseUp(e: MouseEvent): void {
        this.notify(constant.documentMouseUp, { originalEvent: e });
    }

    /**
     * Forwards `resize` events from the owner window to internal observers
     * via the {@link constant.windowResize|windowResize} event.
     *
     * @param {Event} e - The native resize event.
     * @returns {void}
     * @private
     */
    private handleWindowResize(e: Event): void {
        this.notify(constant.windowResize, { originalEvent: e });
    }

    // Subscribe to the Headless Editor's `contentChanged` event.
    private wireHeadlessEditorEvents(): void {
        if (this.isHeadlessEventsWired || !this.baseEditorCore || !this.baseEditorCore.editor) {
            return;
        }
        // Forward the Headless Editor's contentChanged payload directly.
        this.baseEditorCore.editor.on('documentChanged', this.documentChangedHandler);
        this.editorController.getPipeline().updateInputRuleRelay(this);
        this.baseEditorCore.editor.on('beforeKeyAction', this.beforeKeyActionHandler);
        this.baseEditorCore.editor.on('selectionUpdated', this.selectionUpdatedHandler);
        this.isHeadlessEventsWired = true;
    }

    private selectionUpdated(payload: { selection: SelectionChangedEventArgs['selection']; docChanged: boolean }): void {
        const range: { from: number; to: number; empty: boolean } = this.baseEditorCore.editor.getSelection();
        this.trigger('selectionChanged', {
            name: 'selectionChanged',
            from: range.from,
            to: range.to,
            empty: range.empty,
            text: this.baseEditorCore.editor.getSelectionText(),
            selection: payload.selection,
            docChanged: payload.docChanged
        } as SelectionChangedEventArgs);
    }

    private documentChanged(payload: DocumentChangedEventArgs): void {
        // Triggered for both the command then keyboard exection.
        this.editorController.getPipeline().noteDocumentChanged();
        const state: FormattingState = this.formattingStateService.refreshFormattingState(this.baseEditorCore);
        this.triggerUpdatedToolbarStatus(state);
        if (this.quickToolbarModule) {
            this.quickToolbarModule.hideQuickToolbarsKeepingText();
        }
        this.pendingChangeArgs = {
            name: 'change',
            action: payload.action,
            affectedNodes: payload.affectedNodes
        };
        this.scheduleChange();
    }

    private unwireHeadlessEditorEvents(): void {
        if (!this.isHeadlessEventsWired || !this.baseEditorCore || !this.baseEditorCore.editor) {
            return;
        }
        // Forward the Headless Editor's contentChanged payload directly.
        this.baseEditorCore.editor.off('documentChanged', this.documentChangedHandler);
        this.baseEditorCore.editor.off('beforeKeyAction', this.beforeKeyActionHandler);
        this.editorController.getPipeline().removeInputRuleRelay(this);
        this.baseEditorCore.editor.off('selectionUpdated', this.selectionUpdatedHandler);
        this.isHeadlessEventsWired = false;
    }

    private unwireEvents(): void {
        if (!this.inputElement || !this.element || !this.baseEditorCore || !this.baseEditorCore.observer) {
            this.isUiEventsWired = false;
            return;
        }
        EventHandler.remove(this.element, 'focusin', this.handleFocusIn);
        EventHandler.remove(this.element, 'focusout', this.handleFocusOut);
        this.baseEditorCore.observer.off('editor-mouseup', this.editorMouseUpHandler);
        this.baseEditorCore.observer.off('editor-keyup', this.onKeyUpHandler);
        this.baseEditorCore.observer.off('editor-keydown', this.notifyEditorKeydown);
        if (this.scrollParentElements && this.scrollParentElements.length > 0) {
            for (const element of this.scrollParentElements) {
                EventHandler.remove(element, 'scroll', this.scrollHandler);
            }
        }
        this.inputElement.removeEventListener('mouseup', this.editorMouseUpHandler);
        const ownerDocument: Document | null = this.inputElement.ownerDocument || null;
        if (ownerDocument) {
            EventHandler.remove(ownerDocument, 'selectionchange', this.documentSelectionChangeHandler);
            EventHandler.remove(ownerDocument, 'mousedown', this.documentMouseDownHandler);
            EventHandler.remove(ownerDocument, 'mouseup', this.documentMouseUpHandler);
            const ownerWindow: Window = ownerDocument.defaultView;
            ownerWindow.removeEventListener('resize', this.windowResizeHandler);
        }
        EventHandler.remove(this.inputElement, 'scroll', this.contentScrollHandler);
        this.isUiEventsWired = false;
        // Unbind form reset listener if form support is enabled
        this.unbindFormResetListener();
    }

    private createValueContainer(): void {
        // Create hidden textarea element
        const textarea: HTMLTextAreaElement = document.createElement('textarea');
        textarea.value = (this.valueFormat === 'html' || this.valueFormat === 'markdown')
            ? (this.value as string || '')
            : JSON.stringify(this.value || {});
        textarea.className = CLS.CLS_EDITOR_HIDDEN;
        // Get name attribute from htmlAttributes or element
        let name: string = '';
        if (this.htmlAttributes && this.htmlAttributes['name']) {
            name = this.htmlAttributes['name'];
        } else if (this.element.getAttribute('name')) {
            name = this.element.getAttribute('name');
        } else {
            // Default to element id if no name is specified
            name = this.element.id || '';
        }
        textarea.name = name;
        // Initialize textarea value with current value
        this.updateValueContainer();
        // Append textarea to the component element
        this.element.appendChild(textarea);
        this.valueContainer = textarea;
    }

    private updateValueContainer(): void {
        if (!this.valueContainer || !this.enableFormSupport) {
            return;
        }
        let textareaValue: string = '';
        if (this.valueFormat === 'html') {
            textareaValue = typeof this.value === 'string' ? this.value : this.baseEditorCore.editor.getHtml();
        } else if (this.valueFormat === 'markdown') {
            textareaValue = typeof this.value === 'string' ? this.value : this.baseEditorCore.editor.getMarkdown();
        } else {
            // JSON format - get the current document from the editor
            const docValue: EditorDocument = this.baseEditorCore.editor.getDocument() as unknown as EditorDocument;
            textareaValue = JSON.stringify(docValue);
        }
        this.valueContainer.value = textareaValue;
    }

    private bindFormResetListener(): void {
        if (!this.enableFormSupport || !this.valueContainer) {
            return;
        }
        // Find the closest parent form element
        this.formElement = closest(this.valueContainer, 'form') as HTMLFormElement;
        if (this.formElement) {
            // Bind the reset listener directly on the form element
            EventHandler.add(this.formElement, 'reset', this.resetHandler, this);
        }
    }

    private unbindFormResetListener(): void {
        if (this.formElement) {
            EventHandler.remove(this.formElement, 'reset', this.resetHandler);
            this.formElement = null;
        }
    }

    private onFormReset(): void {
        if (!this.enableFormSupport || this.isDestroyed) {
            return;
        }
        this.resetEditorContent();
    }

    public reset(): void {
        if (this.isDestroyed) {
            return;
        }
        this.resetEditorContent();
    }

    private resetEditorContent(): void {
        if (!this.baseEditorCore) {
            return;
        }
        // Determine the value to restore
        const valueToRestore: string | EditorDocument | null = this.defaultValue;
        if ( this.defaultValue === undefined)
        {
            if (this.valueFormat === 'html')
            {
                this.baseEditorCore.editor.setContent('');
            }
            else if (this.valueFormat === 'markdown')
            {
                this.baseEditorCore.editor.setMarkdown('');
            }
            else if (this.valueFormat === 'json')
            {
                const restoredValue: string | DocumentRoot = { type: 'document', schemaVersion: 1, attrs: {}, marks: [], children: [{ type: 'paragraph', attrs: {}, marks: [], children: [] }] };
                this.baseEditorCore.editor.setDocument(restoredValue);
            }
        }
        else {
            // Update the editor's value
            this.setProperties({ value: valueToRestore }, false);
        }
        // Update the textarea value
        if (this.enableFormSupport && this.valueContainer) {
            if (this.valueFormat === 'html' || this.valueFormat === 'markdown') {
                this.valueContainer.value = typeof valueToRestore === 'string' ? valueToRestore : '';
            } else {
                // Without an initial value the editor was reset to an empty document; store that, not "undefined".
                this.valueContainer.value = JSON.stringify(valueToRestore === undefined
                    ? this.baseEditorCore.editor.getDocument() : valueToRestore);
            }
        }
    }

    private contentScrollHandler(e: Event): void {
        this.notify(events.contentscroll, { args: e });
    }

    private scheduleChange(): void {
        this.clearChangeTimer();
        const interval: number = this.saveInterval > 0 ? this.saveInterval : 10000;
        this.changeTimer = window.setTimeout(() => this.commitPendingChange(), interval);
    }

    private clearChangeTimer(): void {
        if (this.changeTimer !== null) {
            window.clearTimeout(this.changeTimer);
            this.changeTimer = null;
        }
    }

    private commitPendingChange(): void {
        this.clearChangeTimer();
        if (!this.pendingChangeArgs || this.isDestroyed || !this.baseEditorCore) {
            return;
        }
        const document: EditorDocument = this.baseEditorCore.editor.getDocument() as unknown as EditorDocument;
        if (this.valueFormat === 'json') {
            this.setProperties({ value: document }, true);
        } else if (this.valueFormat === 'markdown') {
            this.setProperties({ value: this.baseEditorCore.editor.getMarkdown() }, true);
        } else {
            this.setProperties({ value: this.baseEditorCore.editor.getHtml() }, true);
        }
        // Update the hidden textarea with the latest value
        this.updateValueContainer();
        const args: ChangeEventArgs = {
            ...this.pendingChangeArgs,
            value: this.value
        };
        // Clear before notifying: a consumer can synchronously make another edit.
        this.pendingChangeArgs = null;
        this.trigger(constant.change, args);
    }

    private initializeLocale(): void {
        this.serviceLocator = new ServiceLocator;
        this.localeObj = new L10n(this.getModuleName(), Locale.getDefaultLocale(), this.locale);
        this.serviceLocator.register('rteLocale', this.localeObj = new L10n(this.getModuleName(), Locale.getDefaultLocale(), this.locale));
    }

    private handleFocusIn(event: FocusEvent): void {
        if (!this.isInitialized || this.isDestroyed) {
            return;
        }
        if (this.isInternalFocusTransition) {
            return;
        }
        if (!this.isEditorFocused) {
            const target: HTMLElement = event && event.target as HTMLElement;
            this.isBlur = false;
            this.updateFocusState(target);
            this.handleInternalFocus(target);
            this.triggerFocusedEvent(event);
            EventHandler.add(this.element.ownerDocument, 'click', this.onDocumentClick, this);
            this.isEditorFocused = true;
        }
    }
    public beginInternalFocusTransition(): void {
        this.isInternalFocusTransition = true;
    }

    public endInternalFocusTransition(): void {
        this.isInternalFocusTransition = false;
    }

    /**
     * Resolves the host element for the next editor-owned dialog from
     * `dialogSettings.target`: `'body'` -> `document.body`; HTMLElement -> that
     * element; string selector -> first match in the editor's owner document
     * (falls back to the editor container); `null` -> editor container.
     *
     * @returns {HTMLElement} The element the next dialog should mount into.
     * @hidden
     */
    public getDialogTarget(): HTMLElement {
        const settings: DialogSettingsModel = this.dialogSettings;
        if (settings && settings.target === 'body') {
            return document.body;
        }
        if (settings && typeof settings.target === 'string' && settings.target.length > 0) {
            const ownerDocument: Document = (this.element && this.element.ownerDocument) || document;
            const resolved: HTMLElement = ownerDocument.querySelector(settings.target) as HTMLElement;
            if (resolved) {
                return resolved;
            }
        }
        if (settings && settings.target instanceof HTMLElement) {
            return settings.target;
        }
        return this.element;
    }

    /**
     * Returns the modal and z-index options derived from the current
     * `dialogSettings` for use when constructing the underlying `Dialog`.
     *
     * `modalMode` maps to `isModal` as follows:
     * * `ModalMode.Modal`    -> `true`
     * * `ModalMode.NonModal` -> `false`
     * * `ModalMode.Auto`     -> `Browser.isDevice` (default)
     *
     * @returns {Object} `{ isModal, zIndex }` with safe defaults.
     * @hidden
     */
    public getDialogOverlayOptions(): { isModal: boolean; zIndex: number } {
        const settings: DialogSettingsModel = this.dialogSettings;

        let isModal: boolean;
        if (settings && settings.modalMode === ModalMode.Modal) {
            isModal = true;
        } else if (settings && settings.modalMode === ModalMode.NonModal) {
            isModal = false;
        } else {
            isModal = Browser.isDevice;
        }

        return {
            isModal: isModal,
            zIndex: settings && typeof settings.zIndex === 'number'
                ? settings.zIndex
                : 1005
        };
    }

    /**
     * Opens the AI Chat sidebar and sends a prompt with the editor content. Requires `aiAssistExtension`.
     *
     * @param {string} prompt - Prompt text.
     * @param {AIPromptContextType} context - Editor content sent with the prompt. `'Auto'` (default) sends the selection
     * when text is selected, otherwise the document.
     * @returns {void}
     */
    public executeAIPrompt(prompt: string, context?: AIPromptContextType): void {
        if (this.aiAssistModule) {
            this.aiAssistModule.executePrompt(prompt, { context: context });
        }
    }




    private updateFocusState(target: HTMLElement): void {
        if (target && target.nodeName !== '#text' && target.closest('.e-content')) {
            this.isEditorFocused = true;
        }
        addClass([this.element], [classes.CLS_FOCUS]);
    }

    private handleInternalFocus(target: HTMLElement): void {
        const active: Element = document.activeElement;
        const toolbarElement: HTMLElement = this.getToolbarElement() as HTMLElement;
        if (active === this.element || active === toolbarElement || active === this.inputElement ||
             (!isNOU(toolbarElement) && closest(active, '.e-rte-ui-toolbar') === toolbarElement)) {
            if (!isNOU(toolbarElement)) {
                toolbarElement.setAttribute('tabindex', '-1');
                const items: NodeList = toolbarElement.querySelectorAll('[tabindex="0"]');
                for (let i: number = 0; i < items.length; i++) {
                    (items[i as number] as HTMLElement).setAttribute('tabindex', '-1');
                }
            }
        }
    }

    private handleFocusOut(event: FocusEvent): void {
        if (!this.isInitialized || this.isDestroyed) {
            return;
        }
        if (this.isInternalFocusTransition) {
            this.isBlur = false;
            return;
        }
        let target: Element = event && event.relatedTarget as Element;
        if (target) {
            const editorUIElement: Element = closest(target, '.' + classes.CLS_EDITOR_UI);
            if (editorUIElement && editorUIElement === this.element) {
                this.isBlur = false;
                if (target === this.getToolbarElement()) {
                    target.setAttribute('tabindex', '-1');
                }
            } else if (closest(target, '[aria-owns="' + this.element.id + '"]') || closest(target, '.' + CLS.CLS_EDITOR_ELEMENTS)) {
                this.isBlur = false;
            } else {
                this.isBlur = true;
                target = null;
            }
        } else {
            this.isBlur = true;
        }
        if (this.isBlur && isNOU(target)) {
            this.commitPendingChange();
            this.triggerBlurredEvent(event);
            this.isEditorFocused = false;
            this.isBlur = false;
        }
        EventHandler.remove(this.element.ownerDocument, 'click', this.onDocumentClick);
    }

    private triggerFocusedEvent(e: FocusEvent): void {
        const eventSource: 'Event' | 'Method' = e instanceof FocusEvent ? 'Event' : 'Method';
        const focusEventArgs: FocusEventArgs = {
            name: 'focus',
            isInteracted: false,
            event: e,
            source: eventSource
        };
        this.trigger(constant.focused, focusEventArgs);
    }

    private triggerBlurredEvent(e: FocusEvent): void {
        const eventSource: 'Event' | 'Method' = e instanceof FocusEvent ? 'Event' : 'Method';
        const blurEventArgs: BlurEventArgs = {
            name: 'blur',
            isInteracted: false,
            event: e,
            source: eventSource
        };
        // Modules listen on the internal channel; `trigger` only reaches the public `blur` event.
        this.notify(constant.blurred, { originalEvent: e });
        this.trigger(constant.blurred, blurEventArgs);
    }

    private updateEnabled(enabled: boolean): void {
        if (enabled) {
            removeClass([this.element], classes.CLS_DISABLED);
            this.element.setAttribute('aria-disabled', 'false');
            if (!isNOU(this.htmlAttributes.tabindex)) {
                this.inputElement.setAttribute('tabindex', this.htmlAttributes.tabindex);
            } else {
                this.inputElement.setAttribute('tabindex', '0');
            }
        } else {
            addClass([this.element], classes.CLS_DISABLED);
            this.element.tabIndex = -1;
            this.element.setAttribute('aria-disabled', 'true');
        }
    }

    private removeHtmlAttributes(): void {
        if (this.htmlAttributes) {
            const keys: string[] = Object.keys(this.htmlAttributes);
            for (let i: number = 0; i < keys.length; i++) {
                if (this.element.hasAttribute(keys[i as number])) {
                    this.element.removeAttribute(keys[i as number]);
                }
            }
        }
    }

    private removeAttributes(): void {
        if (!this.enabled) {
            removeClass([this.element], classes.CLS_DISABLED);
        }
        if (this.enableRtl) {
            removeClass([this.element], classes.CLS_RTL);
        }
        // if (this.readOnly) {
        //     removeClass([this.element], classes.CLS_RTE_READONLY);
        // }
        if (this.element.style.width !== '') {
            this.element.style.removeProperty('width');
        }
        if (this.element.style.height !== '') {
            this.element.style.removeProperty('height');
        }
        this.element.removeAttribute('aria-disabled');
        this.element.removeAttribute('role');
        this.element.removeAttribute('tabindex');
        this.element.removeAttribute('aria-label');
    }

    public destroy(): void {
        // Idempotent guard per lifecycle spec section 6.3
        if (this.isDestroyed) {
            return;
        }
        // UI extensions go first, in reverse order, while the toolbar, the
        // editor events and EditorCore are still in place.
        this.extensionManager.destroyUIExtensions();
        this.removeHtmlAttributes();
        this.removeAttributes();
        this.notify(events.destroy, {});
        this.unwireEvents();
        this.unwireHeadlessEditorEvents();
        // Destroy the controller before the core so the controller can
        // release its listeners and references first.
        if (this.editorController) {
            this.editorController = null;
        }
        // Extension modules (link, image, table, code block, slash command) go
        // before the core, like UI extensions.
        this.extensionManager.destroyModules();
        // Core command plugins listen for `destroyCore` and remove their own
        // listeners when the core is destroyed.
        if (this.baseEditorCore) {
            this.baseEditorCore.destroy();
            this.baseEditorCore = null;
        }
        // Cancel any pending rAF and disconnect the observer in one step.
        this.unwireResizeObserver();
        this.clearChangeTimer();
        // Clean up form support resources
        if (this.valueContainer && this.element && this.element.contains(this.valueContainer)) {
            this.element.removeChild(this.valueContainer);
        }
        this.valueContainer = null;
        this.defaultValue = null;
        // Clear host reference
        this.editorHost = null;
        this.isEditorFocused = false;
        this.inputElement = null;
        this.localeObj = null;
        this.pendingChangeArgs = null;
        this.changeTimer = null;
        this.isInitialized = false;
        this.isHeadlessEventsWired = false;
        if (this.element) {
            this.element.innerHTML = '';
        }
        if (!isNOU(this.cssClass)) {
            const allClassName: string[] = this.cssClass.split(' ');
            for (let i: number = 0; i < allClassName.length; i++) {
                if (allClassName[i as number].trim() !== '') {
                    removeClass([this.element], allClassName[i as number]);
                }
            }
        }
        super.destroy();
    }

    /**
     * Applies a batch of toolbar item updates (add, remove, show, hide, enable, disable).
     *
     * Delegates to the injected Toolbar module if present.
     *
     * @param {ToolbarItemUpdate[]} updates - Array of discriminated-union update operations
     * @returns {void}
     * @public
     */
    public updateToolbarItems(updates: ToolbarItemUpdate[]): void {
        if (this.toolbarModule) {
            this.toolbarModule.updateToolbarItems(updates);
        }
    }

    /**
     * Applies toolbar settings changes to the toolbar module.
     *
     * Orchestrates all toolbar-related property changes:
     * - Items: Uses reconciliation algorithm to detect adds/removes/reorders
     * - Type: Validates and applies toolbar display type
     * - Position: Validates and applies toolbar positioning
     * - Floating: Applies floating behavior and offset
     *
     * Guard clauses prevent operations if:
     * - Editor hasn't finished initializing
     * - Toolbar module hasn't been initialized
     *
     * @param {ToolbarSettingsModel} newSettings - New toolbar settings to apply
     * @param {ToolbarSettingsModel} oldSettings - Previous toolbar settings (for change detection)
     * @returns {void}
     */
    private applyToolbarSettings(newSettings: ToolbarSettingsModel, oldSettings?: ToolbarSettingsModel): void {
        // Guard: Check if editor is ready
        if (!this.baseEditorCore) {
            console.warn('EditorBase.applyToolbarSettings: Editor core not initialized');
            return;
        }
        if (!isNOU(newSettings.enable)) {
            this.applyToolbarEnable(newSettings.enable);
        }
        // Guard: Check if toolbar exists (Toolbar module may not be initialized yet)
        if (!this.toolbar) {
            console.warn('EditorBase.applyToolbarSettings: Toolbar module not initialized. Settings will be applied when toolbar is ready.');
            return;
        }

        // Reconcile items array if changed
        if (newSettings.items !== undefined && oldSettings?.items !== newSettings.items) {
            this.reconcileToolbarItems(newSettings.items, oldSettings?.items ?? []);
        }

        // Apply toolbar type if changed
        if (newSettings.type !== undefined && oldSettings?.type !== newSettings.type) {
            this.applyToolbarType(newSettings.type);
        }

        // Apply toolbar position if changed
        if (newSettings.position !== undefined && oldSettings?.position !== newSettings.position) {
            this.applyToolbarPosition(newSettings.position);
        }

        // Apply floating behavior if changed
        if (newSettings.enableFloating !== undefined || newSettings.floatingOffset !== undefined) {
            this.applyFloatingBehavior(
                newSettings.enableFloating ?? true,
                newSettings.floatingOffset ?? 0
            );
        }
    }

    /**
     * Applies the toolbar type change to the toolbar module.
     *
     * Validates the type value before delegation to prevent invalid states.
     * Gracefully degrades on validation failure (no exception thrown).
     *
     * Valid types: 'Auto', 'Expanded', 'MultiRow', 'Scrollable'
     *
     * Note: `Popup` is intentionally not supported by the Modern Rich Text Editor.
     * `Auto` resolves to `Expanded` on desktop and `Scrollable` on device.
     *
     * @param {string} type - The toolbar type to apply
     * @returns {void}
     */
    private applyToolbarType(type: string): void {
        // Validate against allowed values
        const validTypes: string[] = ['Auto', 'Expanded', 'MultiRow', 'Scrollable'];
        if (validTypes.indexOf(type) === -1) {
            console.warn(`EditorBase.applyToolbarType: Invalid toolbar type "${type}". Valid types: ${validTypes.join(', ')}`);
            return;
        }

        // Delegate to toolbar module
        if (this.toolbar) {
            try {
                this.toolbar.updateType(type as 'Auto' | 'Expanded' | 'MultiRow' | 'Scrollable');
            } catch (error) {
                console.error(`EditorBase.applyToolbarType: Failed to apply toolbar type: ${error}`);
            }
        }
    }

    /**
     * Applies the toolbar position change to the toolbar module.
     *
     * Validates the position value before delegation to prevent invalid states.
     * Gracefully degrades on validation failure (no exception thrown).
     *
     * Valid positions: 'Top', 'Bottom'
     *
     * @param {string} position - The toolbar position to apply
     * @returns {void}
     */
    private applyToolbarPosition(position: string): void {
        // Validate against allowed values
        const validPositions: string[] = ['Top', 'Bottom'];
        if (validPositions.indexOf(position) === -1) {
            console.warn(`EditorBase.applyToolbarPosition: Invalid toolbar position "${position}". Valid positions: ${validPositions.join(', ')}`);
            return;
        }

        // Delegate to toolbar module
        if (this.toolbar) {
            try {
                this.toolbar.updatePosition(position as 'Top' | 'Bottom');
            } catch (error) {
                console.error(`EditorBase.applyToolbarPosition: Failed to apply toolbar position: ${error}`);
            }
        }
    }

    private applyToolbarEnable(enable: boolean): void {
        if (enable) {
            this.toolbarModule = new ToolbarModule(this, this.localeObj);
            this.toolbarModule.refreshOverflow();
        } else {
            this.toolbarModule.destroyModule();
            this.toolbarModule = null;
        }
    }

    /**
     * Applies floating behavior configuration to the toolbar module.
     *
     * @param {boolean} enableFloating - Whether to enable floating mode
     * @param {number} floatingOffset - Offset in pixels when floating (default: 0)
     * @returns {void}
     */
    private applyFloatingBehavior(enableFloating: boolean, floatingOffset: number): void {
        if (this.toolbar) {
            try {
                this.toolbar.updateFloating(enableFloating, floatingOffset);
            } catch (error) {
                console.error(`EditorBase.applyFloatingBehavior: Failed to apply floating behavior: ${error}`);
            }
        }
    }

    /**
     * Reconciles toolbar items array changes and applies to toolbar module.
     *
     * Process:
     * 1. Runs reconciliation algorithm to detect adds, removes, reorders (O(n))
     * 2. Generates ToolbarItemUpdate operations
     * 3. Passes operations to toolbar module for smart diffing
     * 4. Toolbar module applies changes to DOM selectively
     *
     * Benefits of reconciliation:
     * - Detects only changed items (efficient)
     * - Maintains item state across updates
     * - Handles separators and custom items
     * - Prevents unnecessary DOM operations
     *
     * @param {ToolbarItem[]} newItems - New toolbar items array
     * @param {ToolbarItem[]} oldItems - Previous toolbar items array (for diffing)
     * @returns {void}
     */
    private reconcileToolbarItems(newItems: ToolbarItem[], oldItems: ToolbarItem[]): void {
        if (!newItems || !Array.isArray(newItems)) {
            console.warn('EditorBase.reconcileToolbarItems: newItems must be an array');
            return;
        }

        // Run reconciliation algorithm to detect adds, removes, reorders
        const operations: ToolbarItemUpdate[] = reconcileToolbarItems(newItems, oldItems);

        // Apply operations via toolbar module. No operations means the item IDs are
        // unchanged, so there is nothing to update (re-adding them would be rejected
        // as duplicates).
        if (this.toolbar) {
            try {
                if (operations && operations.length > 0) {
                    this.toolbar.updateToolbarItems(operations);
                }
            } catch (error) {
                console.error(`EditorBase.reconcileToolbarItems: Failed to update toolbar items: ${error}`);
            }
        }
    }

    /**
     * Selects a specific content range or element.
     *
     * @param {Range} range - Specify the range you want to select within the content.
     * This method is used to select a particular sentence, word, or the entire document.
     *
     * @returns {void}
     * @public
     */
    public selectRange(range: Range): void {
        this.baseEditorCore.observer.notify(events.selectRange, { range: range });
    }

    /**
     *
     * @param {FormattingState} state - Represesnts the state.
     * @returns {void}
     * @private
     */
    public triggerUpdatedToolbarStatus(state: FormattingState): void {
        if (!this.toolbarModule) {
            return;
        }
        const eventArgs: UpdatedToolbarStatusEventArgs = {
            name: 'updatedToolbarStatus',
            activeMarks: {
                bold: state.bold,
                italic: state.italic,
                underline: state.underline,
                strikethrough: state.strikethrough,
                superscript: state.superscript,
                subscript: state.subscript,
                inlineCode: state.inlineCode
            },
            blockFormats: {
                paragraph: state.paragraph,
                heading: state.heading,
                codeBlock: state.codeBlock,
                blockQuote: state.blockQuote,
                orderedList: state.orderedList,
                bulletList: state.bulletList,
                alignLeft: state.alignLeft,
                alignCenter: state.alignCenter,
                alignRight: state.alignRight,
                alignJustify: state.alignJustify,
                calloutInfo: state.calloutInfo,
                calloutWarning: state.calloutWarning,
                calloutError: state.calloutError,
                calloutSuccess: state.calloutSuccess,
                calloutNote: state.calloutNote,
                checklist: state.checklist
            },
            styles: {
                fontColor: state.fontColor,
                backgroundColor: state.backgroundColor,
                fontSize: state.fontSize,
                fontFamily: state.fontFamily,
                lineHeight: state.lineHeight
            }
        };
        if (this.toolbarSettings && this.toolbarSettings.updatedToolbarStatus) {
            this.toolbarSettings.updatedToolbarStatus.call(this, eventArgs);
        }
        this.toolbarModule.toolbarStatusUpdater.applyFormattingState(state);
        this.quickToolbarModule.applyFormattingState(state);
    }
    /**
     * getToolbarElement method
     *
     * @returns {void}
     * @hidden
     */
    public getToolbarElement(): Element {
        return this.element ? select('.' + CLS.CLS_TOOLBAR, this.element) : null;
    }

    /**
     * Closes a specified dialog within the Rich Text Editor.
     *
     * @param {DialogType} type - The type of dialog to close.
     * @returns {void}
     * @public
     */
    public closeDialog(type: DialogType): void {
        if (type === 'InsertLink') {
            this.notify(events.closeLinkDialog, {});
        } else if (type === 'InsertImage') {
            this.notify(events.closeImageDialog, {});
        } else if (type === 'InsertVideo') {
            this.notify(events.closeVideoDialog, {});
        } else if (type === 'InsertAudio') {
            this.notify(events.closeAudioDialog, {});
        } else if (type === 'InsertTable') {
            this.notify(events.closeTableDialog, {});
        }
    }

    private closeDialogDropdownandQuicktoolbars(): void {
        if (this.quickToolbarModule) {
            this.quickToolbarModule.hideQuickToolbars();
        }
        if (this.linkModule && this.linkModule.dialogModel) {
            this.closeDialog(DialogType.InsertLink);
        }
        if (this.imageModule && this.imageModule.dialog) {
            this.closeDialog(DialogType.InsertImage);
        }
        if (this.videoModule && this.videoModule.dialog) {
            this.closeDialog(DialogType.InsertVideo);
        }
        if (this.audioModule && this.audioModule.hasOpenDialog()) {
            this.closeDialog(DialogType.InsertAudio);
        }
        if (this.tableModule && this.tableModule.tableDialog) {
            this.closeDialog(DialogType.InsertTable);
        }
        this.notify(events.closeCellPropertiesDialog, {});
    }

    private updatReadOnlyState(initialLoad?: boolean): void {
        if (!this.isInitialized || this.isDestroyed || !this.baseEditorCore || !this.inputElement) {
            return;
        }
        // Read-only editors still allow selection and programmatic document updates.
        this.wireHeadlessEditorEvents();
        if (this.readOnly || !this.enabled) {
            this.unwireEvents();
        } else {
            this.wireEvents();
        }
        if (!this.toolbarSettings || !this.toolbarSettings.enable || !this.toolbar) {
            return;
        }
        if ((this.readOnly || !this.enabled) && this.toolbarSettings.enable && !isNOU(this.getToolbarElement())) {
            this.closeDialogDropdownandQuicktoolbars();
            this.toolbarModule.mainToolbar.getRenderer().enableToolbarItems(this.toolbarSettings.items as string[], false);
            this.toolbarModule.mainToolbar.getRenderer().ej2Toolbar.disable(true);
            if (this.readOnly && this.enabled) {
                this.toolbarModule.mainToolbar.getRenderer().ej2Toolbar.disable(false);
                this.toolbarModule.mainToolbar.getRenderer().enableToolbarItems(['Print'], true);
            }
        } else if (this.isRendered && !initialLoad && !this.readOnly && this.enabled &&
            this.toolbarSettings.enable && !isNOU(this.getToolbarElement())) {
            this.toolbarModule.mainToolbar.getRenderer().enableToolbarItems(this.toolbarSettings.items as string[], true);
            this.toolbarModule.mainToolbar.getRenderer().ej2Toolbar.disable(false);
        }
        this.notify('printToolbarRefresh', {});
    }
}

/**
 * Configuration error raised when an invalid option is supplied to the
 * Rich Text Editor.
 */
class EditorConfigurationError extends Error {
    constructor(message: string) {
        super(message);
        this.name = 'RTEConfigurationError';
        // Ensure prototype chain is correct for instanceof checks
        Object.setPrototypeOf(this, EditorConfigurationError.prototype);
    }
}

/**
 * Assert the supplied string is one of the supported `valueFormat` values.
 *
 * No-op when valueFormat is `undefined` / `null` so the caller can pass
 * through the default.
 *
 * @param {string | null | undefined} valueFormat - ValueFormat
 * @returns {void}
 */
function assertValidValueFormat(valueFormat: string | null | undefined): void {
    if (valueFormat === undefined || valueFormat === null) {
        return;
    }
    if (valueFormat !== 'html' && valueFormat !== 'json' && valueFormat !== 'markdown') {
        throw new EditorConfigurationError('Invalid valueFormat. Allowed values are `html`, `json`, or `markdown`.');
    }
}
