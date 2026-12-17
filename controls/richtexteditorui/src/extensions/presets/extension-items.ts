/**
 * Maps toolbar and slash-menu items to the extension that owns them.
 *
 * Items with no entry are shell actions (undo, redo, separators, custom items)
 * and stay visible. A missing extension drops the item and warns in dev mode.
 */

/**
 * Toolbar item name to extension name.
 *
 * @hidden
 */
export const TOOLBAR_ITEM_EXTENSIONS: Record<string, string> = {
    EmojiPicker: 'emoji',
    Print: 'print',
    Bold: 'bold',
    Italic: 'italic',
    Underline: 'underline',
    Strikethrough: 'strikethrough',
    Subscript: 'subscript',
    Superscript: 'superscript',
    UpperCase: 'toUpperCase',
    LowerCase: 'toLowerCase',
    HorizontalLine: 'horizontalRule',
    InlineCode: 'inlineCode',
    Formats: 'heading',
    Collapsible: 'collapsible',
    FontSize: 'fontSize',
    LineHeight: 'lineHeight',
    FontColor: 'fontColor',
    BackgroundColor: 'backgroundColor',
    FontName: 'fontFamily',
    BulletList: 'list',
    NumberedList: 'list',
    NumberFormatList: 'list',
    BulletFormatList: 'list',
    Checklist: 'task-list',
    Alignment: 'textAlign',
    AlignLeft: 'textAlign',
    AlignCenter: 'textAlign',
    AlignRight: 'textAlign',
    AlignJustify: 'textAlign',
    Quote: 'blockquote',
    CodeBlock: 'codeBlock',
    Callout: 'callout',
    CalloutInfo: 'callout',
    CalloutSuccess: 'callout',
    CalloutWarning: 'callout',
    CalloutError: 'callout',
    CalloutNote: 'callout',
    Link: 'link',
    Image: 'image',
    Video: 'video',
    Audio: 'audio',
    Table: 'table',
    ClearFormat: 'clearFormatting',
    FormatPainter: 'formatPainter',
    Indent: 'indentOutdent',
    Outdent: 'indentOutdent',
    Import: 'importExport',
    Export: 'importExport',
    ImportWord: 'importExport',
    ImportHTML: 'importExport',
    ImportMarkdown: 'importExport',
    ExportWord: 'importExport',
    ExportPDF: 'importExport',
    ExportHTML: 'importExport',
    ExportMarkdown: 'importExport',
    AddComment: 'comments',
    ViewComments: 'comments',
    TrackChanges: 'trackChanges',
    'Heading 1': 'heading',
    'Heading 2': 'heading',
    'Heading 3': 'heading',
    'Heading 4': 'heading',
    Paragraph: 'heading',
    SourceCode: 'sourceCode',
    FindReplace: 'findReplace',
    FullScreen: 'fullScreen',
    AIAssist: 'aiAssist',
    AIQuickActions: 'aiAssist'
};

/**
 * Slash menu command name to extension name.
 *
 * @hidden
 */
export const SLASH_ITEM_EXTENSIONS: Record<string, string> = {
    Emoji: 'emoji',
    'Heading 1': 'heading',
    'Heading 2': 'heading',
    'Heading 3': 'heading',
    'Heading 4': 'heading',
    Paragraph: 'heading',
    Blockquote: 'blockquote',
    Info: 'callout',
    Warning: 'callout',
    Error: 'callout',
    Success: 'callout',
    Note: 'callout',
    NumberedList: 'list',
    BulletList: 'list',
    Checklist: 'task-list',
    'Collapsible Paragraph': 'collapsible',
    'Collapsible Heading 1': 'collapsible',
    'Collapsible Heading 2': 'collapsible',
    'Collapsible Heading 3': 'collapsible',
    'Collapsible Heading 4': 'collapsible',
    Table: 'table',
    Image: 'image',
    Video: 'video',
    Link: 'link'
};

/**
 * Returns the item name for a toolbar entry.
 *
 * @param {string | Object} item - Toolbar item.
 * @returns {string} Item name, or an empty string for separators and custom items.
 */
function readToolbarItemName(item: string | Object): string {
    if (typeof item === 'string') {
        return item;
    }
    if (item && typeof (item as { item?: string }).item === 'string') {
        return (item as { item: string }).item;
    }
    return '';
}

/**
 * Drops toolbar or slash items whose extension was not loaded.
 *
 * @param {Array<string | Object>} items - Configured items.
 * @param {string[]} loadedNames - Loaded extension names.
 * @param {Record<string, string>} featureMap - Item name to extension name.
 * @param {boolean} warn - Whether to warn and name the missing extension. Defaults to true.
 * @returns {Array<string | Object>} Items that can be shown.
 * @hidden
 */
export function filterItemsByLoadedExtensions(
    items: Array<string | Object>,
    loadedNames: string[],
    featureMap: Record<string, string>,
    warn: boolean = true
): Array<string | Object> {
    const kept: Array<string | Object> = [];
    const source: Array<string | Object> = items || [];
    for (let i: number = 0; i < source.length; i++) {
        const item: string | Object = source[parseInt(i.toString(), 10)];
        const name: string = typeof item === 'string' ? item : readToolbarItemName(item);
        // eslint-disable-next-line security/detect-object-injection
        const extensionName: string = name ? featureMap[name] : '';
        if (extensionName && loadedNames.indexOf(extensionName) === -1) {
            if (warn && typeof console !== 'undefined' && console.warn) {
                console.warn(
                    'RichTextEditorUI: toolbar item "' + name + '" was ignored because the "' +
                    extensionName + '" extension is not loaded.'
                );
            }
            continue;
        }
        kept.push(item);
    }
    return kept;
}
