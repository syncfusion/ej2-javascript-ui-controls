/** Pointer mode of the format painter. */
export type FormatPainterMode = 'idle' | 'once' | 'sticky';

/** One copied inline mark, represented without ProseMirror types. */
export interface CopiedMark {
    /** Mark type name, such as `bold` or `textStyle`. */
    type: string;
    /** Mark attributes. Empty for marks without attributes. */
    attrs: Record<string, unknown>;
}

/** Copied list formatting for a text block. */
export interface CopiedListFormat {
    /** Logical list type. */
    type: 'bullet' | 'ordered' | 'task';
    /** CSS list marker style, or `null` for task lists. */
    listStyleType: string | null;
}

/** Copied paragraph, heading or code-block formatting. */
export interface CopiedBlockFormat {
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
export interface CopiedFormat {
    /** Inline marks captured at the source point. */
    marks: CopiedMark[];
    /** Captured paragraph or heading format, or `null` when not applicable. */
    block: CopiedBlockFormat | null;
}

/** Runtime storage owned by the format painter extension. */
export interface FormatPainterStorage {
    /** Current pointer mode. */
    mode: FormatPainterMode;
    /** Last copied format, retained after painting. */
    copied: CopiedFormat | null;
}

/** Mark, block and attribute names used by `include` and `exclude`. */
export interface FormatPainterFilter {
    /** Mark names, such as `bold` or `textStyle`. */
    marks?: string[];
    /** Block node names, such as `heading` or `blockquote`. `'*'` matches every block. */
    blocks?: string[];
    /** Attribute keys per mark or block name, such as `{ textStyle: ['color'] }`. */
    attributes?: Record<string, string[]>;
}

/** Item passed to the `filter` option. */
export interface FormatPainterFilterItem {
    /** Whether the item is an inline mark or a block. */
    kind: 'mark' | 'block';
    /** Mark or block type name. */
    type: string;
    /** Attributes being copied or applied. */
    attrs: Record<string, unknown>;
}

/** Key bindings of the format painter. `false` leaves the action unbound. */
export interface FormatPainterShortcuts {
    /** Copies the format without activating pointer painting. Defaults to `Mod-Alt-c`. */
    copy?: string | false;
    /** Pastes the copied format. Defaults to `Mod-Alt-v`. */
    paste?: string | false;
}

/** Escape behaviour while a painter mode is active. */
export type FormatPainterEscapeBehavior = 'stop' | 'clear' | 'none';

/** Pointer gesture that pastes automatically while a painter mode is active. */
export type FormatPainterAutoApply = 'pointerup' | 'none';

/** Configuration for the format painter extension. */
export interface FormatPainterOptions {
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
export interface CopyFormatPayload {
    /** Painter mode after copying. `none` copies without activating painting mode. */
    mode?: 'once' | 'sticky' | 'none';
}

/** Payload for the format painter mode-change event. */
export interface FormatPainterModeChangeEventArgs {
    /** Mode before the change. */
    previousMode: FormatPainterMode;
    /** Mode after the change. */
    mode: FormatPainterMode;
    /** Whether a copied format is currently retained. */
    hasCopiedFormat: boolean;
}

/** Payload for the format-painted event. */
export interface FormatPaintedEventArgs {
    /** Document ranges that received inline formatting. */
    ranges: Array<{ from: number; to: number }>;
    /** Mark names applied by the painter. */
    marks: string[];
    /** Whether block formatting was applied. */
    blockApplied: boolean;
    /** Painter mode after applying the format. */
    mode: FormatPainterMode;
}

/** Event raised when the painter mode changes. */
export const FORMAT_PAINTER_MODE_CHANGE: string = 'formatPainterModeChange';

/** Event raised after `pasteFormat` applies a copied format. */
export const FORMAT_PAINTED: string = 'formatPainted';

declare module '../../core/commands/typed-surface' {
    interface TypedCommandsFacade {
        /** Copies formatting from the current selection or cursor. */
        copyFormat(payload?: CopyFormatPayload): boolean;
        /** Applies the retained format snapshot to the current selection. */
        pasteFormat(): boolean;
        /** Stops active format painting while retaining the copied format. */
        stopFormatPainter(): boolean;
        /** Clears the copied format and stops active format painting. */
        clearCopiedFormat(): boolean;
    }

    interface TypedCanFacade {
        /** Checks whether formatting can be copied from the current selection or cursor. */
        copyFormat(payload?: CopyFormatPayload): boolean;
        /** Checks whether the retained format snapshot can be pasted. */
        pasteFormat(): boolean;
        /** Checks whether active format painting can be stopped. */
        stopFormatPainter(): boolean;
        /** Checks whether the copied format can be cleared. */
        clearCopiedFormat(): boolean;
    }
}
