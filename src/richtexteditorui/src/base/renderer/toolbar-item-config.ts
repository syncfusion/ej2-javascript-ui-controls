/* eslint-disable security/detect-object-injection */
/* eslint-disable valid-jsdoc */
/* eslint-disable jsdoc/require-returns */
/**
 * Toolbar item configuration registry.
 *
 * Maps all 34 BuiltInToolbarItem values to their rendering metadata.
 * This is the single source of truth for built-in toolbar item properties.
 */

import { BuiltInToolbarItem, LinkQuickToolbarItem, TableQuickToolbarItem, ImageQuickToolbarItem, VideoQuickToolbarItem, AudioQuickToolbarItem, CustomToolbarItem, BaseToolbarItem } from '../../richtexteditor-ui/model';
import { ItemModel } from '@syncfusion/ej2-navigations';

/**
 * Keyboard shortcut configuration for a toolbar item.
 */
export interface ShortcutConfig {
    /** Shortcut key text on Windows/Linux (e.g., 'Ctrl+B') */
    windows?: string[];
    /** Shortcut key text on macOS (e.g., '⌘B') */
    mac?: string[];
}

/**
 * Sub-item used in dropdown and split-button controls.
 *
 * Extends EJ2 ItemModel with editor command metadata.
 */
export interface ToolbarSubItem extends ItemModel {
    /** Command to execute on selection. */
    command?: string;
    /** Optional value to pass to the command. */
    value?: unknown;
    /** class name to render icons. */
    iconCss?: string;
    /** Renders the entry as a separator line. */
    separator?: boolean;
}

/**
 * Configuration metadata for a built-in toolbar item.
 */
export interface ToolbarItemConfig {
    /** Stable ID matching the BuiltInToolbarItem name or quick toolbar item */
    id: BuiltInToolbarItem | string;
    /** Editor command name to execute when item is clicked */
    command?: string;
    /** Control rendering type */
    controlType: 'button' | 'dropdown' | 'splitButton' | 'colorPicker' | 'template';
    /** Identifies the color picker variant used by the editor. Only applicable when controlType is 'colorPicker'. */
    editorColorPickerType?: 'FontColor' | 'BackgroundColor';
    /** CSS icon class */
    iconCss: string;
    /** Localization key for the tooltip text */
    tooltipKey: string;
    /**
     * Optional nested menu items for dropdown/splitButton controls.
     */
    items?: ToolbarSubItem[];
    /** Optional value to pass to `command` when this top-level button is clicked. */
    value?: unknown;
    /** Optional keyboard shortcut hints */
    shortcuts?: ShortcutConfig;
    /** Specify the rendering way for the dropdown button content */
    renderMode?: string;
}

/**
 * Registry of all built-in toolbar item configurations.
 */
export const TOOLBAR_ITEM_CONFIGS: Readonly<Record<BuiltInToolbarItem, ToolbarItemConfig>> = {
    'EmojiPicker': {
        id: 'EmojiPicker',
        command: 'emojiPicker',
        controlType: 'button',
        iconCss: 'e-icons e-emoji',
        tooltipKey: 'emojiPickerTooltip'
    },
    'Print': {
        id: 'Print',
        command: 'print',
        controlType: 'button',
        iconCss: 'e-icons e-print',
        tooltipKey: 'print'
    },
    'Undo': {
        id: 'Undo',
        command: 'undo',
        controlType: 'button',
        iconCss: 'e-icons e-undo',
        tooltipKey: 'Undo',
        shortcuts: { windows: ['Ctrl+Z'], mac: ['⌘ Z'] }
    },
    'Redo': {
        id: 'Redo',
        command: 'redo',
        controlType: 'button',
        iconCss: 'e-icons e-redo',
        tooltipKey: 'Redo',
        shortcuts: { windows: ['Ctrl+Shift+Z'], mac: ['⌘ ⇧ Z'] }
    },
    'Bold': {
        id: 'Bold',
        command: 'bold',
        controlType: 'button',
        iconCss: 'e-icons e-bold',
        tooltipKey: 'Bold',
        shortcuts: { windows: ['Ctrl+B'], mac: ['⌘ B'] }
    },
    'Italic': {
        id: 'Italic',
        command: 'italic',
        controlType: 'button',
        iconCss: 'e-icons e-italic',
        tooltipKey: 'Italic',
        shortcuts: { windows: ['Ctrl+I'], mac: ['⌘ I'] }
    },
    'Underline': {
        id: 'Underline',
        command: 'underline',
        controlType: 'button',
        iconCss: 'e-icons e-underline',
        tooltipKey: 'Underline',
        shortcuts: { windows: ['Ctrl+U'], mac: ['⌘ U'] }
    },
    'Strikethrough': {
        id: 'Strikethrough',
        command: 'strikethrough',
        controlType: 'button',
        iconCss: 'e-icons e-strikethrough',
        tooltipKey: 'Strikethrough',
        shortcuts: { windows: ['Ctrl+Shift+S'], mac: ['⌘ ⇧ S'] }
    },
    'Subscript': {
        id: 'Subscript',
        command: 'subscript',
        controlType: 'button',
        iconCss: 'e-icons e-subscript',
        tooltipKey: 'Subscript',
        shortcuts: { windows: ['Ctrl+='], mac: ['⌘ ='] }
    },
    'Superscript': {
        id: 'Superscript',
        command: 'superscript',
        controlType: 'button',
        iconCss: 'e-icons e-superscript',
        tooltipKey: 'Superscript',
        shortcuts: { windows: ['Ctrl+Shift+='], mac: ['⌘ ⇧ ='] }
    },
    'UpperCase': {
        id: 'UpperCase',
        command: 'uppercase',
        controlType: 'button',
        iconCss: 'e-icons e-upper-case',
        tooltipKey: 'uppercase',
        shortcuts: { windows: ['Ctrl+Shift+U'], mac: ['⌘ ⇧ U'] }
    },
    'LowerCase': {
        id: 'LowerCase',
        command: 'lowercase',
        controlType: 'button',
        iconCss: 'e-icons e-lower-case',
        tooltipKey: 'lowercase',
        shortcuts: { windows: ['Ctrl+Shift+L'], mac: ['⌘ ⇧ L'] }
    },
    'HorizontalLine': {
        id: 'HorizontalLine',
        command: 'horizontalRule',
        controlType: 'button',
        iconCss: 'e-horizontal-line',
        tooltipKey: 'horizontalline'
    },
    'InlineCode': {
        id: 'InlineCode',
        command: 'inlineCode',
        controlType: 'button',
        iconCss: 'e-icons e-insert-code',
        tooltipKey: 'InlineCode',
        shortcuts: { windows: ['Ctrl+E'], mac: ['⌘ E'] }
    },
    'Formats': {
        id: 'Formats',
        command: 'formats',
        controlType: 'dropdown',
        iconCss: 'e-icons e-paragraph',
        tooltipKey: 'Formats',
        renderMode: 'textContent',
        items: [
            { cssClass: 'e-paragraph', id: 'Paragraph', text: 'Paragraph', command: 'paragraph' },
            { cssClass: 'e-h1', id: 'Heading 1', text: 'Heading 1', command: 'heading1' },
            { cssClass: 'e-h2', id: 'Heading 2', text: 'Heading 2', command: 'heading2' },
            { cssClass: 'e-h3', id: 'Heading 3', text: 'Heading 3', command: 'heading3' },
            { cssClass: 'e-h4', id: 'Heading 4', text: 'Heading 4', command: 'heading4' }
        ]
    },
    'Collapsible': {
        id: 'Collapsible',
        command: 'collapsible',
        controlType: 'dropdown',
        iconCss: 'e-icons e-left-indent',
        tooltipKey: 'Collapsible',
        renderMode: 'iconContent',
        items: [
            { iconCss: 'e-icons e-collapsible-paragraph', id: 'Collapsible Paragraph', text: 'Collapsible paragraph', command: 'collapsible', value: { triggerType: 'paragraph' } },
            { iconCss: 'e-icons e-collapsible-heading-1', id: 'Collapsible Heading 1', text: 'Collapsible heading 1', command: 'collapsible', value: { triggerType: 'heading', level: 1 } },
            { iconCss: 'e-icons e-collapsible-heading-2', id: 'Collapsible Heading 2', text: 'Collapsible heading 2', command: 'collapsible', value: { triggerType: 'heading', level: 2 } },
            { iconCss: 'e-icons e-collapsible-heading-3', id: 'Collapsible Heading 3', text: 'Collapsible heading 3', command: 'collapsible', value: { triggerType: 'heading', level: 3 } },
            { iconCss: 'e-icons e-collapsible-heading-4', id: 'Collapsible Heading 4', text: 'Collapsible heading 4', command: 'collapsible', value: { triggerType: 'heading', level: 4 } }
        ]
    },
    'FontSize': {
        id: 'FontSize',
        command: 'fontSize',
        controlType: 'dropdown',
        iconCss: 'e-icons e-font-size',
        tooltipKey: 'FontSize',
        renderMode: 'customContent',
        items: [
            { id: 'Default', text: 'Default', command: 'setFontSize', value: {size: 'Default'}},
            { id: '8', text: '8', command: 'setFontSize', value: { size: '8px' } },
            { id: '10', text: '10', command: 'setFontSize', value: { size: '10px' } },
            { id: '12', text: '12', command: 'setFontSize', value: { size: '12px' } },
            { id: '14', text: '14', command: 'setFontSize', value: { size: '14px' } },
            { id: '16', text: '16', command: 'setFontSize', value: { size: '16px' } },
            { id: '18', text: '18', command: 'setFontSize', value: { size: '18px' } },
            { id: '24', text: '24', command: 'setFontSize', value: { size: '24px' } }
        ]
    },
    'LineHeight': {
        id: 'LineHeight',
        command: 'lineHeight',
        controlType: 'dropdown',
        iconCss: 'e-icons e-lineHeight',
        tooltipKey: 'LineHeight',
        renderMode: 'iconContent',
        items: [
            { id: 'Default', text: 'Default', command: 'setLineHeight', value: { lineHeight: 'Default' } },
            { id: '1', text: '1', command: 'setLineHeight', value: { lineHeight: '1' } },
            { id: '1.15', text: '1.15', command: 'setLineHeight', value: { lineHeight: '1.15' } },
            { id: '1.5', text: '1.5', command: 'setLineHeight', value: { lineHeight: '1.5' } },
            { id: '2', text: '2', command: 'setLineHeight', value: { lineHeight: '2' } },
            { id: '2.5', text: '2.5', command: 'setLineHeight', value: { lineHeight: '2.5' } },
            { id: '3', text: '3', command: 'setLineHeight', value: { lineHeight: '3' } }
        ]
    },
    'FontColor': {
        id: 'FontColor',
        command: 'fontColor',
        controlType: 'colorPicker',
        editorColorPickerType: 'FontColor',
        iconCss: 'e-icons e-font-name',
        tooltipKey: 'FontColor'
    },
    'BackgroundColor': {
        id: 'BackgroundColor',
        command: 'backgroundColor',
        controlType: 'colorPicker',
        editorColorPickerType: 'BackgroundColor',
        iconCss: 'e-icons e-paint-bucket',
        tooltipKey: 'BackgroundColor'
    },
    'FontName': {
        id: 'FontName',
        command: 'fontName',
        controlType: 'dropdown',
        iconCss: 'e-icons e-font',
        tooltipKey: 'FontName',
        renderMode: 'customContent',
        items: [
            { cssClass: 'e-default', id: 'Default', text: 'Default', command: 'setFontFamily', value: {family: 'Default'}},
            { cssClass: 'e-arial', id: 'Arial', text: 'Arial', command: 'setFontFamily', value: { family: 'Arial' } },
            { cssClass: 'e-helvetica', id: 'Helvetica', text: 'Helvetica', command: 'setFontFamily', value: { family: 'Helvetica' } },
            { cssClass: 'e-times-new-roman', id: 'Times New Roman', text: 'Times New Roman', command: 'setFontFamily', value: { family: 'Times New Roman' } },
            { cssClass: 'e-courier-new', id: 'Courier New', text: 'Courier New', command: 'setFontFamily', value: { family: 'Courier New' } }
        ]
    },
    'BulletList': {
        id: 'BulletList',
        command: 'bulletList',
        controlType: 'button',
        iconCss: 'e-icons e-list-unordered',
        tooltipKey: 'BulletList'
    },
    'NumberedList': {
        id: 'NumberedList',
        command: 'numberedList',
        controlType: 'button',
        iconCss: 'e-icons e-list-ordered',
        tooltipKey: 'NumberedList'
    },
    'NumberFormatList': {
        id: 'NumberFormatList',
        command: 'numberedList',
        controlType: 'splitButton',
        iconCss: 'e-icons e-list-ordered',
        tooltipKey: 'NumberFormatList',
        shortcuts: { windows: ['Ctrl+Shift+O'], mac: ['⌘ ⇧ O'] },
        renderMode: 'iconContent',
        items: [
            { id: 'NumberDecimal',    text: 'Number',      command: 'setListStyle', value: { listType: 'decimal' } },
            { id: 'NumberLowerGreek', text: 'Lower greek', command: 'setListStyle', value: { listType: 'lower-greek' } },
            { id: 'NumberLowerRoman', text: 'Lower roman', command: 'setListStyle', value: { listType: 'lower-roman' } },
            { id: 'NumberUpperAlpha', text: 'Upper alpha', command: 'setListStyle', value: { listType: 'upper-alpha' } },
            { id: 'NumberLowerAlpha', text: 'Lower alpha', command: 'setListStyle', value: { listType: 'lower-alpha' } },
            { id: 'NumberUpperRoman', text: 'Upper roman', command: 'setListStyle', value: { listType: 'upper-roman' } }
        ]
    },
    'BulletFormatList': {
        id: 'BulletFormatList',
        command: 'bulletList',
        controlType: 'splitButton',
        iconCss: 'e-icons e-list-unordered',
        tooltipKey: 'BulletFormatList',
        shortcuts: { windows: ['Ctrl+Alt+O'], mac: ['⌘ ⌥ O'] },
        renderMode: 'iconContent',
        items: [
            { id: 'BulletDisc',   text: 'Disc',   command: 'setListStyle', value: { listType: 'disc' } },
            { id: 'BulletCircle', text: 'Circle', command: 'setListStyle', value: { listType: 'circle' } },
            { id: 'BulletSquare', text: 'Square', command: 'setListStyle', value: { listType: 'square' } }
        ]
    },
    'Checklist': {
        id: 'Checklist',
        command: 'checklist',
        controlType: 'button',
        iconCss: 'e-icons e-checklist',
        tooltipKey: 'Checklist',
        shortcuts: { windows: ['Ctrl+Shift+7'], mac: ['⌘ ⇧ 7'] }
    },
    'Alignment': {
        id: 'Alignment',
        command: 'alignment',
        controlType: 'dropdown',
        iconCss: 'e-icons e-align-left',
        tooltipKey: 'Alignment',
        renderMode: 'iconContent',
        items: [
            { id: 'AlignLeft', text: 'Left', command: 'setTextAlign', value: { align: 'left' }, iconCss: 'e-icons e-align-left' },
            { id: 'AlignCenter', text: 'Center', command: 'setTextAlign', value: { align: 'center' }, iconCss: 'e-icons e-align-center' },
            { id: 'AlignRight', text: 'Right', command: 'setTextAlign', value: { align: 'right' }, iconCss: 'e-icons e-align-right' },
            { id: 'AlignJustify', text: 'Justify', command: 'setTextAlign', value: { align: 'justify' }, iconCss: 'e-icons e-justify' }
        ]
    },
    'Quote': {
        id: 'Quote',
        command: 'blockQuote',
        controlType: 'button',
        iconCss: 'e-icons e-blockquote ',
        tooltipKey: 'Blockquote'
    },
    'CodeBlock': {
        id: 'CodeBlock',
        command: 'codeBlock',
        controlType: 'button',
        iconCss: 'e-icons e-code-block e-preformat-code',
        tooltipKey: 'CodeBlock',
        shortcuts: { windows: ['Ctrl+Shift+B'], mac: ['⌘ ⇧ B'] }
    },
    'Callout': {
        id: 'Callout',
        command: 'callout',
        controlType: 'splitButton',
        iconCss: 'e-icons e-callout',
        renderMode: 'iconContent',
        tooltipKey: 'Callout',
        items: [
            { id: 'CalloutInfo',    text: 'Info',    command: 'callout', value: 'info',    iconCss: 'e-icons e-circle-info' },
            { id: 'CalloutWarning', text: 'Warning', command: 'callout', value: 'warning', iconCss: 'e-icons e-warning' },
            { id: 'CalloutError',   text: 'Error',   command: 'callout', value: 'error',   iconCss: 'e-icons e-circle-close' },
            { id: 'CalloutSuccess', text: 'Success', command: 'callout', value: 'success', iconCss: 'e-icons e-circle-check' },
            { id: 'CalloutNote',    text: 'Note',    command: 'callout', value: 'note',    iconCss: 'e-icons e-notes' }
        ]
    },
    'Link': {
        id: 'Link',
        command: 'createLink',
        controlType: 'button',
        iconCss: 'e-icons e-link',
        tooltipKey: 'Link',
        shortcuts: { windows: ['Ctrl+K'], mac: ['⌘K'] }
    },
    'Image': {
        id: 'Image',
        command: 'image',
        controlType: 'button',
        iconCss: 'e-icons e-image',
        tooltipKey: 'Image',
        shortcuts: { windows: ['Ctrl+Shift+I'], mac: ['⌘ ⇧ I'] }
    },
    'Video': {
        id: 'Video',
        command: 'video',
        controlType: 'button',
        iconCss: 'e-icons e-video',
        tooltipKey: 'video',
        shortcuts: { windows: ['Ctrl+Alt+V'], mac: ['⌘ ⌥ V'] }
    },
    'Audio': {
        id: 'Audio',
        command: 'audio',
        controlType: 'button',
        iconCss: 'e-icons e-audio',
        tooltipKey: 'audio',
        shortcuts: { windows: ['Ctrl+Shift+A'], mac: ['⌘ ⇧ A'] }
    },
    'Table': {
        id: 'Table',
        command: 'table',
        controlType: 'button',
        iconCss: 'e-icons e-table e-create-table',
        tooltipKey: 'Table',
        shortcuts: { windows: ['Ctrl+Shift+E'], mac: ['⌘ ⇧ E'] }
    },
    'ClearFormat': {
        id: 'ClearFormat',
        command: 'clearFormat',
        controlType: 'button',
        iconCss: 'e-icons e-clear-format',
        tooltipKey: 'ClearFormat',
        shortcuts: { windows: ['Ctrl+Shift+R'], mac: ['⌘ ⇧ R'] }
    },
    'FormatPainter': {
        id: 'FormatPainter',
        command: 'formatPainter',
        controlType: 'button',
        iconCss: 'e-icons e-format-painter',
        tooltipKey: 'FormatPainter',
        shortcuts: { windows: ['Alt+Shift+C', 'Alt+Shift+V'], mac: ['⌥ ⇧ C', '⌥ ⇧ V'] }
    },
    'Heading 1': {
        id: 'Heading 1',
        command: 'heading1',
        controlType: 'button',
        iconCss: 'e-icons e-h1',
        tooltipKey: 'Heading1'
    },
    'Heading 2': {
        id: 'Heading 2',
        command: 'heading2',
        controlType: 'button',
        iconCss: 'e-icons e-h2',
        tooltipKey: 'Heading2'
    },
    'Heading 3': {
        id: 'Heading 3',
        command: 'heading3',
        controlType: 'button',
        iconCss: 'e-icons e-h3',
        tooltipKey: 'Heading3'
    },
    'Heading 4': {
        id: 'Heading 4',
        command: 'heading4',
        controlType: 'button',
        iconCss: 'e-icons e-h4',
        tooltipKey: 'Heading4'
    },
    'Paragraph': {
        id: 'Paragraph',
        command: 'paragraph',
        controlType: 'button',
        iconCss: 'e-icons e-paragraph',
        tooltipKey: 'Paragraph'
    },
    'Indent': {
        id: 'Indent',
        command: 'indent',
        controlType: 'button',
        iconCss: 'e-icons e-indent',
        tooltipKey: 'Indent'
    },
    'Outdent': {
        id: 'Outdent',
        command: 'outdent',
        controlType: 'button',
        iconCss: 'e-icons e-outdent',
        tooltipKey: 'Outdent'
    },
    'AlignLeft': {
        id: 'AlignLeft',
        command: 'alignLeft',
        controlType: 'button',
        iconCss: 'e-icons e-align-left',
        tooltipKey: 'AlignLeft'
    },
    'AlignCenter': {
        id: 'AlignCenter',
        command: 'alignCenter',
        controlType: 'button',
        iconCss: 'e-icons e-align-center',
        tooltipKey: 'AlignCenter'
    },
    'AlignRight': {
        id: 'AlignRight',
        command: 'alignRight',
        controlType: 'button',
        iconCss: 'e-icons e-align-right',
        tooltipKey: 'AlignRight'
    },
    'AlignJustify': {
        id: 'AlignJustify',
        command: 'alignJustify',
        controlType: 'button',
        iconCss: 'e-icons e-align-justify',
        tooltipKey: 'AlignJustify'
    },
    'CalloutInfo': {
        id: 'CalloutInfo',
        command: 'calloutInfo',
        controlType: 'button',
        iconCss: 'e-icons e-circle-info',
        tooltipKey: 'calloutInfo',
        value: 'info'
    },
    'CalloutSuccess': {
        id: 'CalloutSuccess',
        command: 'calloutSuccess',
        controlType: 'button',
        iconCss: 'e-icons e-circle-check',
        tooltipKey: 'calloutSuccess',
        value: 'success'
    },
    'CalloutWarning': {
        id: 'CalloutWarning',
        command: 'calloutWarning',
        controlType: 'button',
        iconCss: 'e-icons e-warning',
        tooltipKey: 'calloutWarning',
        value: 'warning'
    },
    'CalloutError': {
        id: 'CalloutError',
        command: 'calloutError',
        controlType: 'button',
        iconCss: 'e-icons e-circle-close',
        tooltipKey: 'calloutError',
        value: 'error'
    },
    'CalloutNote': {
        id: 'CalloutNote',
        command: 'calloutNote',
        controlType: 'button',
        iconCss: 'e-icons e-notes',
        tooltipKey: 'calloutNote',
        value: 'note'
    },
    'SourceCode': {
        id: 'SourceCode',
        command: 'sourceCode',
        controlType: 'button',
        iconCss: 'e-icons e-source-code',
        tooltipKey: 'sourceCode',
        shortcuts: { windows: ['Ctrl+Shift+H'], mac: ['⌘ ⇧ H'] }
    },
    'AddComment': {
        id: 'AddComment',
        command: 'openCommentComposer',
        controlType: 'button',
        iconCss: 'e-icons e-comment-add',
        tooltipKey: 'addComment',
        value: 'openCommentComposer'
    },
    'ViewComments': {
        id: 'ViewComments',
        command: 'viewComments',
        controlType: 'button',
        iconCss: 'e-icons e-comment-show',
        tooltipKey: 'viewComments',
        value: 'viewComments'
    },
    'TrackChanges': {
        id: 'TrackChanges',
        command: 'trackChangesMenu',
        controlType: 'dropdown',
        iconCss: 'e-icons e-changes-track',
        tooltipKey: 'trackChanges',
        renderMode: 'iconContent',
        items: [
            { id: 'TrackChangesToggle', text: 'Track changes', command: 'trackChanges', value: 'trackChanges' },
            { separator: true },
            { id: 'AcceptAllChanges', text: 'Accept all changes', command: 'acceptAllTrackedChanges', value: 'acceptAllTrackedChanges', iconCss: 'e-icons e-changes-accept' },
            { id: 'DiscardAllChanges', text: 'Discard all changes', command: 'rejectAllTrackedChanges', value: 'rejectAllTrackedChanges', iconCss: 'e-icons e-changes-reject' },
            { id: 'AcceptSelectedChanges', text: 'Accept all selected suggestions', command: 'acceptSelectedTrackedChanges', value: 'acceptSelectedTrackedChanges', iconCss: 'e-icons e-changes-accept' },
            { id: 'DiscardSelectedChanges', text: 'Discard all selected suggestions', command: 'rejectSelectedTrackedChanges', value: 'rejectSelectedTrackedChanges', iconCss: 'e-icons e-changes-reject' },
            { separator: true },
            { id: 'ViewChanges', text: 'View changes', command: 'viewTrackedChanges', value: 'viewTrackedChanges', iconCss: 'e-icons e-changes-track' }
        ]
    },
    'VersionHistory': {
        id: 'VersionHistory',
        command: 'versionHistory',
        controlType: 'splitButton',
        iconCss: 'e-icons e-history',
        tooltipKey: 'versionHistory',
        renderMode: 'iconContent',
        items: [
            { id: 'VersionSaveRevision', text: 'Save current revision', command: 'saveVersion', value: 'saveVersion' },
            { id: 'VersionOpenHistory', text: 'Open version history', command: 'openVersionHistory', value: 'openVersionHistory' }
        ]
    },
    'Import': {
        id: 'Import',
        command: 'import',
        controlType: 'dropdown',
        iconCss: 'e-icons e-import',
        tooltipKey: 'import',
        renderMode: 'iconContent',
        items: [
            { id: 'ImportWord', text: 'Import Word', command: 'importWord', value: 'importWord', iconCss: 'e-icons e-import-word' },
            { id: 'ImportHTML', text: 'Import HTML', command: 'importHTML', value: 'importHTML', iconCss: 'e-icons e-import-html' },
            { id: 'ImportMarkdown', text: 'Import Markdown', command: 'importMarkdown', value: 'importMarkdown', iconCss: 'e-icons e-import-md' }
        ]
    },
    'Export': {
        id: 'Export',
        command: 'export',
        controlType: 'dropdown',
        iconCss: 'e-icons e-export',
        tooltipKey: 'export',
        renderMode: 'iconContent',
        items: [
            { id: 'ExportWord', text: 'Export Word', command: 'exportWord', value: 'exportWord', iconCss: 'e-icons e-export-word-1' },
            { id: 'ExportPDF', text: 'Export PDF', command: 'exportPdf', value: 'exportPdf', iconCss: 'e-icons e-export-pdf-1' },
            { id: 'ExportHTML', text: 'Export HTML', command: 'exportHTML', value: 'exportHTML', iconCss: 'e-icons e-export-html' },
            { id: 'ExportMarkdown', text: 'Export Markdown', command: 'exportMarkdown', value: 'exportMarkdown', iconCss: 'e-icons e-export-md' }
        ]
    },
    'ImportWord': {
        id: 'ImportWord',
        command: 'importWord',
        controlType: 'button',
        iconCss: 'e-icons e-import-word',
        tooltipKey: 'importWord',
        value: 'importWord'
    },
    'ImportHTML': {
        id: 'ImportHTML',
        command: 'importHTML',
        controlType: 'button',
        iconCss: 'e-icons e-import-html',
        tooltipKey: 'importHTML',
        value: 'importHTML'
    },
    'ImportMarkdown': {
        id: 'ImportMarkdown',
        command: 'importMarkdown',
        controlType: 'button',
        iconCss: 'e-icons e-import-md',
        tooltipKey: 'importMarkdown',
        value: 'importMarkdown'
    },
    'ExportWord': {
        id: 'ExportWord',
        command: 'exportWord',
        controlType: 'button',
        iconCss: 'e-icons e-export-word-1',
        tooltipKey: 'exportWord',
        value: 'exportWord'
    },
    'ExportPDF': {
        id: 'ExportPDF',
        command: 'exportPdf',
        controlType: 'button',
        iconCss: 'e-icons e-export-pdf-1',
        tooltipKey: 'exportPdf',
        value: 'exportPdf'
    },
    'ExportHTML': {
        id: 'ExportHTML',
        command: 'exportHTML',
        controlType: 'button',
        iconCss: 'e-icons e-export-html',
        tooltipKey: 'exportHTML',
        value: 'exportHTML'
    },
    'ExportMarkdown': {
        id: 'ExportMarkdown',
        command: 'exportMarkdown',
        controlType: 'button',
        iconCss: 'e-icons e-export-md',
        tooltipKey: 'exportMarkdown',
        value: 'exportMarkdown'
    },
    'FindReplace': {
        id: 'FindReplace',
        command: 'findReplace',
        controlType: 'button',
        iconCss: 'e-icons e-search',
        tooltipKey: 'findReplace',
        shortcuts: { windows: ['Ctrl+F'], mac: ['⌘ F'] }
    },
    'FullScreen': {
        id: 'FullScreen',
        command: 'fullScreen',
        controlType: 'button',
        iconCss: 'e-icons e-maximize',
        tooltipKey: 'fullScreen',
        shortcuts: { windows: ['Ctrl+Shift+F'], mac: ['⌘ ⇧ F'] }
    },
    'AIAssist': {
        id: 'AIAssist',
        command: 'aiAssist',
        controlType: 'button',
        iconCss: 'e-icons e-magic-wand',
        tooltipKey: 'aiAssist',
        value: 'aiAssist'
    },
    'AIQuickActions': {
        id: 'AIQuickActions',
        command: 'aiQuickActions',
        controlType: 'dropdown',
        iconCss: 'e-icons e-ai-chat',
        tooltipKey: 'aiQuickActions',
        renderMode: 'iconContent',
        items: []
    }
};

/**
 * Returns the configuration for a built-in toolbar item.
 *
 * @param {BuiltInToolbarItem} id - The built-in toolbar item name
 * @returns {ToolbarItemConfig} The item configuration
 */
export function getToolbarItemConfig(id: BuiltInToolbarItem): ToolbarItemConfig {
    return TOOLBAR_ITEM_CONFIGS[id as BuiltInToolbarItem];
}


export type LinkToolbarItem = Exclude<LinkQuickToolbarItem, '|' | CustomToolbarItem>;

export interface LinkToolbarItemConfig extends Omit<ToolbarItemConfig, 'id'> {
    id: LinkToolbarItem;
}

export const LINK_TOOLBAR_ITEM_CONFIGS: Readonly<
Record<LinkToolbarItem, LinkToolbarItemConfig>
> = {
    Open: {
        id: 'Open',
        command: 'openLink',
        controlType: 'button',
        iconCss: 'e-icons e-open-link',
        tooltipKey: 'OpenLink'
    },
    Copy: {
        id: 'Copy',
        command: 'copyLink',
        controlType: 'button',
        iconCss: 'e-icons e-copy',
        tooltipKey: 'CopyLink'
    },
    Edit: {
        id: 'Edit',
        command: 'editLink',
        controlType: 'button',
        iconCss: 'e-icons e-edit',
        tooltipKey: 'EditLink'
    },
    Remove: {
        id: 'Remove',
        command: 'removeLink',
        controlType: 'button',
        iconCss: 'e-icons e-remove-link',
        tooltipKey: 'RemoveLink'
    }
};

/**
 * @param id
 */
export function getLinkToolbarItemConfig(
    id: LinkToolbarItem
): LinkToolbarItemConfig {
    return LINK_TOOLBAR_ITEM_CONFIGS[id];
}

export type TableToolbarItem = Exclude<TableQuickToolbarItem, '|' | CustomToolbarItem>;

export interface TableToolbarItemConfig extends Omit<ToolbarItemConfig, 'id'> {
    id: TableToolbarItem;
}

export const TABLE_TOOLBAR_ITEM_CONFIGS: Readonly<
Record<TableToolbarItem, TableToolbarItemConfig>
> = {
    Row: {
        id: 'Row',
        command: 'tableRow',
        controlType: 'dropdown',
        iconCss: 'e-icons e-table-rows',
        tooltipKey: 'tableRows',
        renderMode: 'iconContent',
        items: [
            {
                id: 'InsertRowBefore',
                text: 'Insert row before',
                command: 'insertRowBefore',
                iconCss: 'e-icons e-insert-row-before'
            },
            {
                id: 'InsertRowAfter',
                text: 'Insert row after',
                command: 'insertRowAfter',
                iconCss: 'e-icons e-insert-row-after'
            },
            {
                id: 'DeleteRow',
                text: 'Delete row',
                command: 'deleteRow',
                iconCss: 'e-icons e-delete-row'
            }
        ]
    },

    Column: {
        id: 'Column',
        command: 'tableColumn',
        controlType: 'dropdown',
        iconCss: 'e-icons e-table-columns',
        tooltipKey: 'tableColumns',
        renderMode: 'iconContent',
        items: [
            {
                id: 'InsertColumnLeft',
                text: 'Insert column left',
                command: 'insertColumnBefore',
                iconCss: 'e-icons e-insert-column-left'
            },
            {
                id: 'InsertColumnRight',
                text: 'Insert column right',
                command: 'insertColumnAfter',
                iconCss: 'e-icons e-insert-column-right'
            },
            {
                id: 'DeleteColumn',
                text: 'Delete column',
                command: 'deleteColumn',
                iconCss: 'e-icons e-delete-column'
            }
        ]
    },

    Header: {
        id: 'Header',
        command: 'toggleHeaderRow',
        controlType: 'button',
        iconCss: 'e-icons e-table-header',
        tooltipKey: 'header'
    },

    ColumnHeader: {
        id: 'ColumnHeader',
        command: 'toggleHeaderColumn',
        controlType: 'button',
        iconCss: 'e-icons e-table-column-header',
        tooltipKey: 'tableColumnHeader'
    },

    CellBackgroundColor: {
        id: 'CellBackgroundColor',
        command: 'tableCellBackground',
        controlType: 'colorPicker',
        editorColorPickerType: 'BackgroundColor',
        iconCss: 'e-icons e-paint-bucket',
        tooltipKey: 'tableCellBackground'
    },

    VerticalAlign: {
        id: 'VerticalAlign',
        command: 'tableCellVerticalAlign',
        controlType: 'dropdown',
        iconCss: 'e-icons e-align-middle',
        tooltipKey: 'tableCellVerticalAlign',
        renderMode: 'iconContent',
        items: [
            {
                id: 'AlignTop',
                text: 'Align top',
                command: 'setTableCellVerticalAlign',
                value: { attribute: 'verticalAlign', value: 'top' },
                iconCss: 'e-icons e-align-top'
            },
            {
                id: 'AlignMiddle',
                text: 'Align middle',
                command: 'setTableCellVerticalAlign',
                value: { attribute: 'verticalAlign', value: 'middle' },
                iconCss: 'e-icons e-align-middle'
            },
            {
                id: 'AlignBottom',
                text: 'Align bottom',
                command: 'setTableCellVerticalAlign',
                value: { attribute: 'verticalAlign', value: 'bottom' },
                iconCss: 'e-icons e-align-bottom'
            }
        ]
    },

    Align: {
        id: 'Align',
        command: 'tableCellHorizontalAlign',
        controlType: 'dropdown',
        iconCss: 'e-icons e-align-left',
        tooltipKey: 'tableCellHorizontalAlign',
        renderMode: 'iconContent',
        items: [
            {
                id: 'AlignLeft',
                text: 'Align left',
                command: 'setTableCellHorizontalAlign',
                value: { attribute: 'align', value: 'left' },
                iconCss: 'e-icons e-align-left'
            },
            {
                id: 'AlignCenter',
                text: 'Align center',
                command: 'setTableCellHorizontalAlign',
                value: { attribute: 'align', value: 'center' },
                iconCss: 'e-icons e-align-center'
            },
            {
                id: 'AlignRight',
                text: 'Align right',
                command: 'setTableCellHorizontalAlign',
                value: { attribute: 'align', value: 'right' },
                iconCss: 'e-icons e-align-right'
            },
            {
                id: 'AlignJustify',
                text: 'Align justify',
                command: 'setTableCellHorizontalAlign',
                value: { attribute: 'align', value: 'justify' },
                iconCss: 'e-icons e-justify'
            }
        ]
    },

    Styles: {
        id: 'Styles',
        command: 'tableStyles',
        controlType: 'dropdown',
        iconCss: 'e-icons e-style',
        tooltipKey: 'tableStyles',
        renderMode: 'iconContent',
        items: [
            {
                id: 'DashedBorders',
                text: 'Dashed borders',
                command: 'toggleTableStyle',
                value: { style: 'dashedBorders' }
            },
            {
                id: 'AlternateRows',
                text: 'Alternate rows',
                command: 'toggleTableStyle',
                value: { style: 'alternateRows' }
            }
        ]
    },

    MergeCells: {
        id: 'MergeCells',
        command: 'mergeCells',
        controlType: 'splitButton',
        iconCss: 'e-icons e-table-cell',
        tooltipKey: 'tableMergeCells',
        renderMode: 'iconContent',
        items: [
            { id: 'MergeSelectedCells', text: 'Merge cells', command: 'mergeCells', iconCss: 'e-icons e-cell-merge' },
            { id: 'MergeCellRight', text: 'Merge right', command: 'mergeCells', value: { direction: 'right' }, iconCss: 'e-icons e-merge-cell-right' },
            { id: 'MergeCellLeft', text: 'Merge left', command: 'mergeCells', value: { direction: 'left' }, iconCss: 'e-icons e-merge-cell-left' },
            { id: 'MergeCellUp', text: 'Merge above', command: 'mergeCells', value: { direction: 'top' }, iconCss: 'e-icons e-merge-cell-up' },
            { id: 'MergeCellDown', text: 'Merge below', command: 'mergeCells', value: { direction: 'bottom' }, iconCss: 'e-icons e-merge-cell-down' },
            { separator: true },
            {
                id: 'HorizontalSplit',
                text: 'Horizontal split',
                command: 'splitCell',
                value: { direction: 'horizontal' },
                iconCss: 'e-icons e-cell-horizontal-split'
            },
            {
                id: 'VerticalSplit',
                text: 'Vertical split',
                command: 'splitCell',
                value: { direction: 'vertical' },
                iconCss: 'e-icons e-cell-vertical-split'
            }
        ]
    },

    CellProperties: {
        id: 'CellProperties',
        command: 'tableCellProperties',
        controlType: 'button',
        iconCss: 'e-icons e-table-editCell-properties',
        tooltipKey: 'tableCellProperties'
    },

    TableProperties: {
        id: 'TableProperties',
        command: 'tableProperties',
        controlType: 'button',
        iconCss: 'e-icons e-table-edit-properties',
        tooltipKey: 'tableProperties'
    },

    Remove: {
        id: 'Remove',
        command: 'deleteTable',
        controlType: 'button',
        iconCss: 'e-icons e-table-remove',
        tooltipKey: 'delete'
    }
};

/**
 * @param id
 */
export function getTableToolbarItemConfig(
    id: TableToolbarItem
): TableToolbarItemConfig {
    return TABLE_TOOLBAR_ITEM_CONFIGS[id];
}

export type ImageToolbarItem = Exclude<ImageQuickToolbarItem, '|' | CustomToolbarItem>;

export interface ImageToolbarItemConfig extends Omit<ToolbarItemConfig, 'id'> {
    id: ImageToolbarItem;
}

export const IMAGE_TOOLBAR_ITEM_CONFIGS: Readonly<
Record<ImageToolbarItem, ImageToolbarItemConfig>
> = {
    AltText: {
        id: 'AltText',
        command: 'altText',
        controlType: 'button',
        iconCss: 'e-icons e-alt-text',
        tooltipKey: 'alternativeText'
    },
    Caption: {
        id: 'Caption',
        command: 'caption',
        controlType: 'button',
        iconCss: 'e-icons e-caption',
        tooltipKey: 'imageCaption'
    },
    Align: {
        id: 'Align',
        command: 'alignImage',
        controlType: 'dropdown',
        iconCss: 'e-icons e-align-left',
        tooltipKey: 'align',
        renderMode: 'iconContent',
        items: [
            {
                id: 'JustifyLeft',
                text: 'Align left',
                command: 'setAlignImage',
                value: { attribute: 'alignImage', value: 'left' },
                iconCss: 'e-icons e-justify-left'
            },
            {
                id: 'JustifyCenter',
                text: 'Align center',
                command: 'setAlignImage',
                value: { attribute: 'alignImage', value: 'center' },
                iconCss: 'e-icons e-justify-center'
            },
            {
                id: 'JustifyRight',
                text: 'Align right',
                command: 'setAlignImage',
                value: { attribute: 'alignImage', value: 'right' },
                iconCss: 'e-icons e-justify-right'
            }
        ]
    },

    Display: {
        id: 'Display',
        command: 'displayImage',
        controlType: 'dropdown',
        iconCss: 'e-icons e-display',
        tooltipKey: 'display',
        renderMode: 'iconContent',
        items: [
            {
                id: 'Inline',
                text: 'Inline',
                command: 'inlineImage'
            },
            {
                id: 'Break',
                text: 'Break',
                command: 'breakImage'
            }
        ]
    },

    WrapText: {
        id: 'WrapText',
        command: 'wrapTextImage',
        controlType: 'dropdown',
        iconCss: 'e-icons e-left-wrap',
        tooltipKey: 'wrapText',
        renderMode: 'iconContent',
        items: [
            {
                id: 'Leftwrap',
                text: 'Wrap left',
                command: 'setWrapTextImage',
                value: { attribute: 'wrapTextImage', value: 'left' },
                iconCss: 'e-icons e-left-wrap'
            },
            {
                id: 'Rightwrap',
                text: 'Wrap right',
                command: 'setWrapTextImage',
                value: { attribute: 'wrapTextImage', value: 'right' },
                iconCss: 'e-icons e-right-wrap'
            }
        ]
    },

    Dimension: {
        id: 'Dimension',
        command: 'dimensionImage',
        controlType: 'button',
        iconCss: 'e-icons e-img-dimension',
        tooltipKey: 'changeSize'
    },

    Replace: {
        id: 'Replace',
        command: 'replaceImage',
        controlType: 'button',
        iconCss: 'e-icons e-replace',
        tooltipKey: 'replace'
    },

    Remove: {
        id: 'Remove',
        command: 'removeImage',
        controlType: 'button',
        iconCss: 'e-icons e-remove',
        tooltipKey: 'remove'
    }
};

/**
 * @param id
 */
export function getImageToolbarItemConfig(
    id: ImageToolbarItem
): ImageToolbarItemConfig {
    return IMAGE_TOOLBAR_ITEM_CONFIGS[id];
}

/**
 * Built-in video quick toolbar item names.
 *
 * @hidden
 */
export type VideoToolbarItem = Exclude<VideoQuickToolbarItem, '|' | CustomToolbarItem>;

/**
 * Configuration of a video quick toolbar item.
 *
 * @hidden
 */
export interface VideoToolbarItemConfig extends Omit<ToolbarItemConfig, 'id'> {
    id: VideoToolbarItem;
}

/**
 * Registry of the video quick toolbar item configurations.
 *
 * @hidden
 */
export const VIDEO_TOOLBAR_ITEM_CONFIGS: Readonly<
Record<VideoToolbarItem, VideoToolbarItemConfig>
> = {
    Caption: {
        id: 'Caption',
        command: 'captionVideo',
        controlType: 'button',
        iconCss: 'e-icons e-video-caption',
        tooltipKey: 'videoCaption'
    },
    Align: {
        id: 'Align',
        command: 'alignVideo',
        controlType: 'dropdown',
        iconCss: 'e-icons e-align-left',
        tooltipKey: 'align',
        renderMode: 'iconContent',
        items: [
            {
                id: 'JustifyLeft',
                text: 'Align left',
                command: 'setAlignVideo',
                value: { attribute: 'alignVideo', value: 'left' },
                iconCss: 'e-icons e-justify-left'
            },
            {
                id: 'JustifyCenter',
                text: 'Align center',
                command: 'setAlignVideo',
                value: { attribute: 'alignVideo', value: 'center' },
                iconCss: 'e-icons e-justify-center'
            },
            {
                id: 'JustifyRight',
                text: 'Align right',
                command: 'setAlignVideo',
                value: { attribute: 'alignVideo', value: 'right' },
                iconCss: 'e-icons e-justify-right'
            }
        ]
    },
    Display: {
        id: 'Display',
        command: 'displayVideo',
        controlType: 'dropdown',
        iconCss: 'e-icons e-display',
        tooltipKey: 'display',
        renderMode: 'iconContent',
        items: [
            {
                id: 'Inline',
                text: 'Inline',
                command: 'inlineVideo'
            },
            {
                id: 'Break',
                text: 'Break',
                command: 'breakVideo'
            }
        ]
    },
    WrapText: {
        id: 'WrapText',
        command: 'wrapTextVideo',
        controlType: 'dropdown',
        iconCss: 'e-icons e-left-wrap',
        tooltipKey: 'wrapText',
        renderMode: 'iconContent',
        items: [
            {
                id: 'Leftwrap',
                text: 'Wrap left',
                command: 'setWrapTextVideo',
                value: { attribute: 'wrapTextVideo', value: 'left' },
                iconCss: 'e-icons e-left-wrap'
            },
            {
                id: 'Rightwrap',
                text: 'Wrap right',
                command: 'setWrapTextVideo',
                value: { attribute: 'wrapTextVideo', value: 'right' },
                iconCss: 'e-icons e-right-wrap'
            }
        ]
    },
    Dimension: {
        id: 'Dimension',
        command: 'dimensionVideo',
        controlType: 'button',
        iconCss: 'e-icons e-img-dimension',
        tooltipKey: 'videoChangeSize'
    },
    Replace: {
        id: 'Replace',
        command: 'replaceVideo',
        controlType: 'button',
        iconCss: 'e-icons e-video-replace',
        tooltipKey: 'replace'
    },
    PlaybackSettings: {
        id: 'PlaybackSettings',
        command: 'playbackVideo',
        controlType: 'button',
        iconCss: 'e-icons e-settings',
        tooltipKey: 'videoPlaybackSettings'
    },
    Remove: {
        id: 'Remove',
        command: 'removeVideo',
        controlType: 'button',
        iconCss: 'e-icons e-remove',
        tooltipKey: 'remove'
    }
};

/**
 * Returns the configuration of a video quick toolbar item.
 *
 * @param {VideoToolbarItem} id - Item name.
 * @returns {VideoToolbarItemConfig} The item configuration.
 * @hidden
 */
export function getVideoToolbarItemConfig(
    id: VideoToolbarItem
): VideoToolbarItemConfig {
    return VIDEO_TOOLBAR_ITEM_CONFIGS[id];
}

/**
 * Built-in audio quick toolbar item names.
 *
 * @hidden
 */
export type AudioToolbarItem = Exclude<AudioQuickToolbarItem, '|' | CustomToolbarItem>;

/**
 * Configuration of an audio quick toolbar item.
 *
 * @hidden
 */
export interface AudioToolbarItemConfig extends Omit<ToolbarItemConfig, 'id'> {
    id: AudioToolbarItem;
}

/**
 * Registry of the audio quick toolbar item configurations.
 *
 * @hidden
 */
export const AUDIO_TOOLBAR_ITEM_CONFIGS: Readonly<
Record<AudioToolbarItem, AudioToolbarItemConfig>
> = {
    Caption: {
        id: 'Caption',
        command: 'captionAudio',
        controlType: 'button',
        iconCss: 'e-icons e-audio-caption',
        tooltipKey: 'audioCaption'
    },
    Align: {
        id: 'Align',
        command: 'alignAudio',
        controlType: 'dropdown',
        iconCss: 'e-icons e-align-left',
        tooltipKey: 'align',
        renderMode: 'iconContent',
        items: [
            {
                id: 'JustifyLeft',
                text: 'Align left',
                command: 'setAlignAudio',
                value: { attribute: 'alignAudio', value: 'left' },
                iconCss: 'e-icons e-justify-left'
            },
            {
                id: 'JustifyCenter',
                text: 'Align center',
                command: 'setAlignAudio',
                value: { attribute: 'alignAudio', value: 'center' },
                iconCss: 'e-icons e-justify-center'
            },
            {
                id: 'JustifyRight',
                text: 'Align right',
                command: 'setAlignAudio',
                value: { attribute: 'alignAudio', value: 'right' },
                iconCss: 'e-icons e-justify-right'
            }
        ]
    },
    Display: {
        id: 'Display',
        command: 'displayAudio',
        controlType: 'dropdown',
        iconCss: 'e-icons e-display',
        tooltipKey: 'display',
        renderMode: 'iconContent',
        items: [
            {
                id: 'Inline',
                text: 'Inline',
                command: 'inlineAudio'
            },
            {
                id: 'Break',
                text: 'Break',
                command: 'breakAudio'
            }
        ]
    },
    WrapText: {
        id: 'WrapText',
        command: 'wrapTextAudio',
        controlType: 'dropdown',
        iconCss: 'e-icons e-left-wrap',
        tooltipKey: 'wrapText',
        renderMode: 'iconContent',
        items: [
            {
                id: 'Leftwrap',
                text: 'Wrap left',
                command: 'setWrapTextAudio',
                value: { attribute: 'wrapTextAudio', value: 'left' },
                iconCss: 'e-icons e-left-wrap'
            },
            {
                id: 'Rightwrap',
                text: 'Wrap right',
                command: 'setWrapTextAudio',
                value: { attribute: 'wrapTextAudio', value: 'right' },
                iconCss: 'e-icons e-right-wrap'
            }
        ]
    },
    Replace: {
        id: 'Replace',
        command: 'replaceAudio',
        controlType: 'button',
        iconCss: 'e-icons e-audio-replace',
        tooltipKey: 'replace'
    },
    PlaybackSettings: {
        id: 'PlaybackSettings',
        command: 'playbackAudio',
        controlType: 'button',
        iconCss: 'e-icons e-settings',
        tooltipKey: 'audioPlaybackSettings'
    },
    Remove: {
        id: 'Remove',
        command: 'removeAudio',
        controlType: 'button',
        iconCss: 'e-icons e-remove',
        tooltipKey: 'remove'
    }
};

/**
 * Returns the configuration of an audio quick toolbar item.
 *
 * @param {AudioToolbarItem} id - Item name.
 * @returns {AudioToolbarItemConfig} The item configuration.
 * @hidden
 */
export function getAudioToolbarItemConfig(
    id: AudioToolbarItem
): AudioToolbarItemConfig {
    return AUDIO_TOOLBAR_ITEM_CONFIGS[id];
}
