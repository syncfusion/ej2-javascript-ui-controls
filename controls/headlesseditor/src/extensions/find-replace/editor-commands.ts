/**
 * Editor commands for Find and Replace.
 *
 * These are the TipTap-shaped entry points: `editor.commands.setSearchTerm`,
 * `goToNextResult` equivalent `findNext`, `replace`, `replaceAll`, and
 * `clearSearch`. The command facade returns a boolean. Match lists stay on
 * `editor.storage.findReplace`.
 */

import { PMCommandInternal, PMCommandContext } from '../../core/commands/internal/pm-command-context';
import type { HeadlessEditor } from '../../headless-editor/headless-editor';
import type { FindOptions, FindReplaceStorage, ReplacePayload, SetSearchTermPayload } from './types';
import { executeFind, findNext, findPrevious, replace, replaceAll, clearSearch } from './commands';
import { isEditorReadOnly } from './commands/replace-commands';
import { readSearchSession, SearchSession } from './commands/search-session';

/**
 * Reads the editor the command is running against.
 *
 * @param {PMCommandContext} ctx - Command context.
 * @returns {HeadlessEditor | undefined} Editor bound by CommandManager.
 */
function editorFrom(ctx: PMCommandContext): HeadlessEditor | undefined {
    const editor: HeadlessEditor | undefined = ctx.editor as HeadlessEditor | undefined;
    return editor && typeof editor.getDocument === 'function' ? editor : undefined;
}

/**
 * Keeps DOM focus on the element that had it when the command started.
 *
 * `CommandManager` refocuses the editor view after commands that do not set
 * `focusAfterDispatch`. Search commands run while the user types in an input that lives
 * outside the editor, so that input must keep focus. The restore runs in a microtask,
 * after the manager's refocus.
 *
 * @returns {void}
 */
function keepFocusedElement(): void {
    const active: Element | null = document.activeElement;
    if (!(active instanceof HTMLElement) || active === document.body) {
        return;
    }
    Promise.resolve().then((): void => {
        if (document.activeElement !== active && active.isConnected) {
            active.focus({ preventScroll: true });
        }
    });
}

/**
 * Term, match options, and optional stored replacement from one command payload.
 */
interface NormalizedSearch {
    term: string;
    options: FindOptions;
    replaceTerm?: string;
}

/**
 * Resolves a string or object payload into a search term and options.
 *
 * @param {string | SetSearchTermPayload | undefined} payload - Command payload.
 * @param {FindReplaceStorage} storage - Current extension storage.
 * @returns {NormalizedSearch} Normalized search.
 */
function normalizeSearch(
    payload: string | SetSearchTermPayload | undefined,
    storage: FindReplaceStorage
): NormalizedSearch {
    if (typeof payload === 'string') {
        return {
            term: payload,
            options: {
                matchCase: storage.matchCase,
                regex: storage.useRegex,
                wholeWord: storage.wholeWord,
                searchInSelection: storage.searchInSelection
            }
        };
    }
    return {
        term: payload?.term ?? '',
        options: {
            matchCase: payload?.matchCase ?? storage.matchCase,
            regex: payload?.regex ?? storage.useRegex,
            wholeWord: payload?.wholeWord ?? storage.wholeWord,
            searchInSelection: payload?.searchInSelection ?? storage.searchInSelection
        },
        replaceTerm: payload?.replaceTerm
    };
}

/**
 * Sets the search term and highlights every match.
 * A string payload is the term. An object payload can also change match options.
 */
export const setSearchTermCommand: PMCommandInternal<string | SetSearchTermPayload | undefined> = {
    name: 'setSearchTerm',
    meta: { label: 'Find', category: 'selection', focusAfterDispatch: false, externalDispatch: true, reportsExecuted: true },

    canExecute(ctx: PMCommandContext): boolean {
        return editorFrom(ctx)?.storage.findReplace !== undefined;
    },

    execute(ctx: PMCommandContext, payload?: string | SetSearchTermPayload): void {
        keepFocusedElement();
        const editor: HeadlessEditor | undefined = editorFrom(ctx);
        if (!editor || editor.storage.findReplace === undefined) {
            return;
        }
        const storage: FindReplaceStorage = editor.storage.findReplace as FindReplaceStorage;
        const normalized: NormalizedSearch = normalizeSearch(payload, storage);
        storage.matchCase = normalized.options.matchCase === true;
        storage.useRegex = normalized.options.regex === true;
        storage.wholeWord = normalized.options.wholeWord === true;
        storage.searchInSelection = normalized.options.searchInSelection === true;
        if (normalized.replaceTerm !== undefined) {
            storage.replaceTerm = normalized.replaceTerm;
        }
        executeFind(editor, normalized.term, normalized.options);
    }
};

/**
 * Alias for the search-term command.
 */
export const findCommand: PMCommandInternal<string | SetSearchTermPayload | undefined> = {
    name: 'find',
    meta: { label: 'Find', category: 'selection', focusAfterDispatch: false, externalDispatch: true, reportsExecuted: true },
    canExecute(ctx: PMCommandContext, payload?: string | SetSearchTermPayload): boolean {
        return setSearchTermCommand.canExecute?.(ctx, payload) ?? false;
    },
    execute(ctx: PMCommandContext, payload?: string | SetSearchTermPayload): void {
        setSearchTermCommand.execute(ctx, payload);
    }
};

/**
 * Applies a stored option and refreshes the active search when a term exists.
 *
 * @param {HeadlessEditor} editor - Editor that owns the search storage.
 * @param {Function} update - Stored option update.
 * @returns {void}
 */
function updateSearchOption(editor: HeadlessEditor, update: (storage: FindReplaceStorage) => void): void {
    const storage: FindReplaceStorage | undefined = editor.storage.findReplace as FindReplaceStorage | undefined;
    if (!storage) {
        return;
    }
    update(storage);
    if (storage.searchTerm) {
        executeFind(editor, storage.searchTerm, {
            matchCase: storage.matchCase,
            regex: storage.useRegex,
            wholeWord: storage.wholeWord,
            searchInSelection: storage.searchInSelection
        });
    }
}

/** Stores the replacement text used by `replace` and `replaceAll`. */
export const setReplaceTermCommand: PMCommandInternal<string> = {
    name: 'setReplaceTerm',
    meta: { label: 'Set replace term', category: 'content', focusAfterDispatch: false, externalDispatch: true, reportsExecuted: true },
    canExecute(ctx: PMCommandContext): boolean {
        return editorFrom(ctx)?.storage.findReplace !== undefined;
    },
    execute(ctx: PMCommandContext, payload: string): void {
        keepFocusedElement();
        const editor: HeadlessEditor | undefined = editorFrom(ctx);
        const storage: FindReplaceStorage | undefined = editor?.storage.findReplace as FindReplaceStorage | undefined;
        if (storage) {
            storage.replaceTerm = payload;
        }
    }
};

/** Sets case-sensitive matching and refreshes an active search. */
export const setMatchCaseCommand: PMCommandInternal<boolean> = {
    name: 'setMatchCase',
    meta: { label: 'Set match case', category: 'selection', focusAfterDispatch: false, externalDispatch: true, reportsExecuted: true },
    canExecute(ctx: PMCommandContext): boolean {
        return editorFrom(ctx)?.storage.findReplace !== undefined;
    },
    execute(ctx: PMCommandContext, payload: boolean): void {
        keepFocusedElement();
        const editor: HeadlessEditor | undefined = editorFrom(ctx);
        if (editor) {
            updateSearchOption(editor, (storage: FindReplaceStorage): void => { storage.matchCase = payload; });
        }
    }
};

/** Sets regular-expression matching and refreshes an active search. */
export const setUseRegexCommand: PMCommandInternal<boolean> = {
    name: 'setUseRegex',
    meta: { label: 'Set regex search', category: 'selection', focusAfterDispatch: false, externalDispatch: true, reportsExecuted: true },
    canExecute(ctx: PMCommandContext): boolean {
        return editorFrom(ctx)?.storage.findReplace !== undefined;
    },
    execute(ctx: PMCommandContext, payload: boolean): void {
        keepFocusedElement();
        const editor: HeadlessEditor | undefined = editorFrom(ctx);
        if (editor) {
            updateSearchOption(editor, (storage: FindReplaceStorage): void => { storage.useRegex = payload; });
        }
    }
};

/** Sets whole-word matching and refreshes an active search. */
export const setWholeWordCommand: PMCommandInternal<boolean> = {
    name: 'setWholeWord',
    meta: { label: 'Set whole word', category: 'selection', focusAfterDispatch: false, externalDispatch: true, reportsExecuted: true },
    canExecute(ctx: PMCommandContext): boolean {
        return editorFrom(ctx)?.storage.findReplace !== undefined;
    },
    execute(ctx: PMCommandContext, payload: boolean): void {
        keepFocusedElement();
        const editor: HeadlessEditor | undefined = editorFrom(ctx);
        if (editor) {
            updateSearchOption(editor, (storage: FindReplaceStorage): void => { storage.wholeWord = payload; });
        }
    }
};

/** Sets selection-scoped matching and refreshes an active search. */
export const setSearchInSelectionCommand: PMCommandInternal<boolean> = {
    name: 'setSearchInSelection',
    meta: { label: 'Set search in selection', category: 'selection', focusAfterDispatch: false, externalDispatch: true, reportsExecuted: true },
    canExecute(ctx: PMCommandContext): boolean {
        return editorFrom(ctx)?.storage.findReplace !== undefined;
    },
    execute(ctx: PMCommandContext, payload: boolean): void {
        keepFocusedElement();
        const editor: HeadlessEditor | undefined = editorFrom(ctx);
        if (editor) {
            updateSearchOption(editor, (storage: FindReplaceStorage): void => { storage.searchInSelection = payload; });
        }
    }
};

/**
 * Moves the active highlight to the next match.
 */
export const findNextCommand: PMCommandInternal<void> = {
    name: 'findNext',
    meta: { label: 'Find Next', category: 'selection', focusAfterDispatch: false, externalDispatch: true, reportsExecuted: true },

    canExecute(ctx: PMCommandContext): boolean {
        const editor: HeadlessEditor | undefined = editorFrom(ctx);
        return !!editor && !!readSearchSession(editor);
    },

    execute(ctx: PMCommandContext): void {
        keepFocusedElement();
        const editor: HeadlessEditor | undefined = editorFrom(ctx);
        if (editor) {
            findNext(editor);
        }
    }
};

/**
 * Moves the active highlight to the previous match.
 */
export const findPreviousCommand: PMCommandInternal<void> = {
    name: 'findPrevious',
    meta: { label: 'Find Previous', category: 'selection', focusAfterDispatch: false, externalDispatch: true, reportsExecuted: true },

    canExecute(ctx: PMCommandContext): boolean {
        const editor: HeadlessEditor | undefined = editorFrom(ctx);
        return !!editor && !!readSearchSession(editor);
    },

    execute(ctx: PMCommandContext): void {
        keepFocusedElement();
        const editor: HeadlessEditor | undefined = editorFrom(ctx);
        if (editor) {
            findPrevious(editor);
        }
    }
};

/**
 * Replaces the active match. Uses the payload text, or the stored replace term.
 */
export const replaceCommand: PMCommandInternal<string | ReplacePayload | undefined> = {
    name: 'replace',
    meta: { label: 'Replace', category: 'content', focusAfterDispatch: false, externalDispatch: true, reportsExecuted: true },

    canExecute(ctx: PMCommandContext): boolean {
        const editor: HeadlessEditor | undefined = editorFrom(ctx);
        if (!editor || isEditorReadOnly(editor)) {
            return false;
        }
        const session: SearchSession | undefined = readSearchSession(editor);
        return !!session;
    },

    execute(ctx: PMCommandContext, payload?: string | ReplacePayload): void {
        keepFocusedElement();
        const editor: HeadlessEditor | undefined = editorFrom(ctx);
        if (!editor) {
            return;
        }
        const text: string = typeof payload === 'string'
            ? payload
            : payload?.text ?? (editor.storage?.findReplace as FindReplaceStorage | undefined)?.replaceTerm ?? '';
        replace(editor, text);
    }
};

/**
 * Replaces every match in one undo step.
 */
export const replaceAllCommand: PMCommandInternal<string | ReplacePayload | undefined> = {
    name: 'replaceAll',
    meta: { label: 'Replace All', category: 'content', focusAfterDispatch: false, externalDispatch: true, reportsExecuted: true },

    canExecute(ctx: PMCommandContext, payload?: string | ReplacePayload): boolean {
        return replaceCommand.canExecute?.(ctx, payload) ?? false;
    },

    execute(ctx: PMCommandContext, payload?: string | ReplacePayload): void {
        keepFocusedElement();
        const editor: HeadlessEditor | undefined = editorFrom(ctx);
        if (!editor) {
            return;
        }
        const text: string = typeof payload === 'string'
            ? payload
            : payload?.text ?? (editor.storage?.findReplace as FindReplaceStorage | undefined)?.replaceTerm ?? '';
        replaceAll(editor, text);
    }
};

/**
 * Clears the search term and the highlights.
 */
export const clearSearchCommand: PMCommandInternal<void> = {
    name: 'clearSearch',
    meta: { label: 'Clear Search', category: 'selection', focusAfterDispatch: false, externalDispatch: true, reportsExecuted: true },

    canExecute(ctx: PMCommandContext): boolean {
        return editorFrom(ctx)?.storage.findReplace !== undefined;
    },

    execute(ctx: PMCommandContext): void {
        keepFocusedElement();
        const editor: HeadlessEditor | undefined = editorFrom(ctx);
        if (editor) {
            clearSearch(editor);
        }
    }
};
