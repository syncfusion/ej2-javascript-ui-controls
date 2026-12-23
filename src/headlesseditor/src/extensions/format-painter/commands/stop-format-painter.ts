import { PMCommandContext, PMCommandInternal } from '../../../core/commands/internal/pm-command-context';
import { formatPainterEditor, formatPainterStorage, isFormatPainterUnavailable } from '../helpers/command-context';
import { publishModeChange } from '../helpers/events';
import { FormatPainterMode, FormatPainterStorage } from '../types';

/** Stops active format painting while retaining the copied format. */
export const stopFormatPainterCommand: PMCommandInternal<void> = {
    name: 'stopFormatPainter',
    meta: { label: 'Stop format painter', category: 'formatting', focusAfterDispatch: false, externalDispatch: true },

    canExecute(context: PMCommandContext): boolean {
        const storage: FormatPainterStorage | null = formatPainterStorage(context);
        return storage !== null && !isFormatPainterUnavailable(context) && storage.mode !== 'idle';
    },

    execute(context: PMCommandContext): void {
        const storage: FormatPainterStorage = formatPainterStorage(context) as FormatPainterStorage;
        const previousMode: FormatPainterMode = storage.mode;
        storage.mode = 'idle';
        publishModeChange(formatPainterEditor(context), storage, previousMode);
    }
};
