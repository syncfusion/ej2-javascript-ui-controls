import { PMCommandContext, PMCommandInternal } from '../../../core/commands/internal/pm-command-context';
import { selectionHasTextblock } from '../helpers/apply';
import { captureFormat } from '../helpers/capture';
import { formatPainterEditor, formatPainterStorage, isFormatPainterUnavailable } from '../helpers/command-context';
import { publishModeChange } from '../helpers/events';
import { getFormatPainterOptions } from '../helpers/options-registry';
import { CopyFormatPayload, FormatPainterMode, FormatPainterStorage } from '../types';
import type { HeadlessEditor } from '../../../headless-editor/headless-editor';

/** Copies formatting from the current selection or cursor without dispatching. */
export const copyFormatCommand: PMCommandInternal<CopyFormatPayload | void> = {
    name: 'copyFormat',
    meta: { label: 'Copy format', category: 'formatting', focusAfterDispatch: false, externalDispatch: true },

    canExecute(context: PMCommandContext): boolean {
        return formatPainterStorage(context) !== null
            && !isFormatPainterUnavailable(context)
            && selectionHasTextblock(context.pmState);
    },

    execute(context: PMCommandContext, payload?: CopyFormatPayload): void {
        const storage: FormatPainterStorage = formatPainterStorage(context) as FormatPainterStorage;
        const editor: HeadlessEditor = formatPainterEditor(context);
        storage.copied = captureFormat(context.pmState, getFormatPainterOptions(editor));
        const previousMode: FormatPainterMode = storage.mode;
        storage.mode = payload?.mode === 'sticky' ? 'sticky' : payload?.mode === 'none' ? 'idle' : 'once';
        publishModeChange(editor, storage, previousMode);
    }
};
