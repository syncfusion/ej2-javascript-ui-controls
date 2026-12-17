
/** One copied inline mark, represented without ProseMirror types. */

export interface CopiedMarkModel {
    /** Mark type name, such as `bold` or `textStyle`. */
    type: string;
    /** Mark attributes. Empty for marks without attributes. */
    attrs: Record<string, unknown>;
}

/** Copied list formatting for a text block. */

export interface CopiedListFormatModel {
    /** Logical list type. */
    type: 'bullet' | 'ordered' | 'task';
    /** CSS list marker style, or `null` for task lists. */
    listStyleType: string | null;
}

/** Copied paragraph, heading or code-block formatting. */

export interface CopiedBlockFormatModel {
    /** Block type supported by the format painter. */
    type: 'paragraph' | 'heading' | 'codeBlock';
    /** Heading level, present only for headings. */
    level?: number;
    /** Block alignment. */
    align: string | null;
    /** Block indentation. */
    indent: number | null;
    /** Block line height. */
    lineHeight: string | null;
    /** Nearest enclosing list, or `null` outside a list. */
    list: CopiedListFormat | null;
    /** Nearest enclosing wrapper block, or `null` when the source is not wrapped. */
    wrapper: 'blockquote' | null;
}

/** Snapshot captured by `copyFormat`. */

export interface CopiedFormatModel {
    /** Inline marks captured at the source point. */
    marks: CopiedMark[];
    /** Captured paragraph or heading format, or `null` when not applicable. */
    block: CopiedBlockFormat | null;
}

/** Runtime storage owned by the format painter extension. */

export interface FormatPainterStorageModel {
    /** Current pointer mode. */
    mode: FormatPainterMode;
    /** Last copied format, retained after painting. */
    copied: CopiedFormat | null;
}

/** Mark, block and attribute names used by `include` and `exclude`. */

export interface FormatPainterFilterModel {
    /** Mark names, such as `bold` or `textStyle`. */
    marks?: string[];
    /** Block node names, such as `heading` or `blockquote`. `'*'` matches every block. */
    blocks?: string[];
    /** Attribute keys per mark or block name, such as `{ textStyle: ['color'] }`. */
    attributes?: Record<string, string[]>;
}

/** Item passed to the `filter` option. */

export interface FormatPainterFilterItemModel {
    /** Whether the item is an inline mark or a block. */
    kind: 'mark' | 'block';
    /** Mark or block type name. */
    type: string;
    /** Attributes being copied or applied. */
    attrs: Record<string, unknown>;
}

/** Key bindings of the format painter. `false` leaves the action unbound. */

export interface FormatPainterShortcutsModel {
    /** Copies the format without activating pointer painting. Defaults to `Mod-Alt-c`. */
    copy?: string | false;
    /** Pastes the copied format. Defaults to `Mod-Alt-v`. */
    paste?: string | false;
}

/** Configuration for the format painter extension. */

export interface FormatPainterOptionsModel {
    /** Narrows what can be copied and painted. Undefined parts allow everything eligible. */
    include?: FormatPainterFilter;
    /** Never copied or overwritten. Defaults to link, comment-thread and tracked-deletion marks. */
    exclude?: FormatPainterFilter;
    /** Final per-item decision applied after `include` and `exclude`. */
    filter?: (item: FormatPainterFilterItem) => boolean;
    /** Copy and paste key bindings. */
    shortcuts?: FormatPainterShortcuts;
    /** Escape behaviour while painting. Defaults to `stop`. */
    escape?: FormatPainterEscapeBehavior;
    /** Automatic paste after a pointer selection while painting. Defaults to `none`. */
    autoApplyOn?: FormatPainterAutoApply;
    /** Editor-root attribute that reflects an active painter mode, or `false`. Defaults to `data-format-painter`. */
    activeAttribute?: string | false;
}

/** Payload accepted by `copyFormat`. */

export interface CopyFormatPayloadModel {
    /** Painter mode after copying. `none` copies without activating painting mode. */
    mode?: 'once' | 'sticky' | 'none';
}

/** Payload for the format painter mode-change event. */

export interface FormatPainterModeChangeEventArgsModel {
    /** Mode before the change. */
    previousMode: FormatPainterMode;
    /** Mode after the change. */
    mode: FormatPainterMode;
    /** Whether a copied format is currently retained. */
    hasCopiedFormat: boolean;
}

/** Payload for the format-painted event. */

export interface FormatPaintedEventArgsModel {
    /** Document ranges that received inline formatting. */
    ranges: Array<{ from: number; to: number }>;
    /** Mark names applied by the painter. */
    marks: string[];
    /** Whether block formatting was applied. */
    blockApplied: boolean;
    /** Painter mode after applying the format. */
    mode: FormatPainterMode;
}

