import { PMCommandContext, PMCommandInternal } from '../../../core/commands/internal/pm-command-context';
import { wrapTransaction } from '../../../pm/adapters/editor-state-adapter';
import { PMTransaction } from '../../../pm/pm-guard';
import type { HeadlessEditor } from '../../../headless-editor/headless-editor';
import { appliedCopiedMarkNames, buildFormatPasteTransaction, selectionHasTextblock } from '../helpers/apply';
import { formatPainterEditor, formatPainterStorage, isFormatPainterUnavailable } from '../helpers/command-context';
import { publishFormatPainted, publishModeChange } from '../helpers/events';
import { getFormatPainterOptions } from '../helpers/options-registry';
import { CopiedFormat, FormatPainterMode, FormatPaintedEventArgs, FormatPainterStorage } from '../types';

/** Applies the retained format snapshot to the current selection in one transaction. */
export const pasteFormatCommand: PMCommandInternal<void> = {
    name: 'pasteFormat',
    meta: { label: 'Paste format', category: 'formatting' },

    canExecute(context: PMCommandContext): boolean {
        const storage: FormatPainterStorage | null = formatPainterStorage(context);
        const copied: CopiedFormat | null = storage?.copied ?? null;
        const requiresUnavailableTaskList: boolean = copied?.marks.length === 0
            && copied.block?.list?.type === 'task'
            && !Object.prototype.hasOwnProperty.call(context.pmState.schema.nodes, 'taskList');
        return storage !== null
            && copied !== null
            && !requiresUnavailableTaskList
            && !isFormatPainterUnavailable(context)
            && (context.pmState.selection.empty || selectionHasTextblock(context.pmState));
    },

    execute(context: PMCommandContext): void {
        const storage: FormatPainterStorage = formatPainterStorage(context) as FormatPainterStorage;
        const copied: CopiedFormat = storage.copied as CopiedFormat;
        const editor: HeadlessEditor = formatPainterEditor(context);
        const result: {
            transaction: PMTransaction;
            ranges: Array<{ from: number; to: number }>;
            blockApplied: boolean;
        } = buildFormatPasteTransaction(context.pmState, copied, getFormatPainterOptions(editor));
        const hasTransactionChange: boolean = result.transaction.docChanged || result.transaction.storedMarksSet;

        if (hasTransactionChange) {
            context.dispatch(wrapTransaction(result.transaction));
        }
        if (context.dryRun) {
            return;
        }

        const previousMode: FormatPainterMode = storage.mode;
        if (storage.mode === 'once') {
            storage.mode = 'idle';
            publishModeChange(editor, storage, previousMode);
        }
        const payload: FormatPaintedEventArgs = {
            ranges: result.ranges.map((range: { from: number; to: number }): { from: number; to: number } => ({
                from: result.transaction.mapping.map(range.from, 1),
                to: result.transaction.mapping.map(range.to, -1)
            })),
            marks: appliedCopiedMarkNames(result.transaction, copied, result.ranges),
            blockApplied: result.blockApplied,
            mode: storage.mode
        };
        publishFormatPainted(editor, payload);
    }
};
