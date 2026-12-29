import { PMCommandContext, PMCommandInternal } from '../../../core/commands/internal/pm-command-context';
import { formatPainterEditor, formatPainterStorage, isFormatPainterUnavailable } from '../helpers/command-context';
import { publishModeChange } from '../helpers/events';
import { FormatPainterMode, FormatPainterStorage } from '../types';

/** Clears the copied format and stops active format painting. */
export const clearCopiedFormatCommand: PMCommandInternal<void> = {
    name: 'clearCopiedFormat',
    meta: { label: 'Clear copied format', category: 'formatting', focusAfterDispatch: false, externalDispatch: true },

    canExecute(context: PMCommandContext): boolean {
        const storage: FormatPainterStorage | null = formatPainterStorage(context);
        return storage !== null
            && !isFormatPainterUnavailable(context)
            && (storage.copied !== null || storage.mode !== 'idle');
    },

    execute(context: PMCommandContext): void {
        const storage: FormatPainterStorage = formatPainterStorage(context) as FormatPainterStorage;
        const previousMode: FormatPainterMode = storage.mode;
        storage.mode = 'idle';
        storage.copied = null;
        publishModeChange(formatPainterEditor(context), storage, previousMode);
    }
};
