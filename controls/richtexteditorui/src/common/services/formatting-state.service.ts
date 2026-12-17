/**
 * Centralized service for querying and caching the editor's formatting state.
 * Used by toolbar and quick-toolbar modules to avoid duplicate state queries.
 */

import { EditorCore } from '../../core/base/editor-core';
import { EditorController } from '../../controller/editor-controller';
import { HeadlessEditor, SelectionContext, SelectionNode } from '@syncfusion/ej2-headless-editor';

/**
 * Snapshot of formatting state at the current selection.
 * Used by toolbar modules to sync UI with the editor's current formatting.
 */
export interface FormattingState {
    bold: boolean;
    italic: boolean;
    underline: boolean;
    strikethrough: boolean;
    superscript: boolean;
    subscript: boolean;
    link: boolean;
    inlineCode: boolean;
    fontColor: string | null;
    backgroundColor: string | null;
    fontSize: string | null;
    fontFamily: string | null;
    lineHeight: string | null;
    heading: string | null;
    paragraph: boolean;
    collapsible: boolean;
    collapsibleTrigger?: string | null;
    codeBlock: boolean;
    blockQuote: boolean;
    orderedList: boolean;
    bulletList: boolean;
    checklist: boolean;
    alignLeft: boolean;
    alignCenter: boolean;
    alignRight: boolean;
    alignJustify: boolean;
    calloutInfo: boolean,
    calloutWarning: boolean;
    calloutError: boolean;
    calloutSuccess: boolean;
    calloutNote: boolean;
    callout: boolean;
    uno: boolean;
    redo: boolean;
    orderedListType: string | null;
    bulletListType: string | null;
}

/**
 * Service for querying and caching the editor's formatting state.
 * Ensures formatting state is queried only once per command,
 * and the result is shared to both toolbar and quick-toolbar modules.
 */
export class FormattingStateService {
    /** Cached formatting state from the most recent query. */
    private currentState: FormattingState | null = null;

    /**
     * Returns the most recently cached formatting state.
     *
     * @returns {FormattingState | null} The cached state, or null if not yet queried
     */
    public getCurrentState(): FormattingState | null {
        return this.currentState;
    }

    /**
     * Queries the current formatting state from the editor and caches it.
     * This is the single query point for all toolbar UI updates.
     *
     * @param {EditorCore} editorCore - The editor core instance
     * @returns {FormattingState} The current formatting state
     */
    public refreshFormattingState(editorCore: EditorCore): FormattingState {
        const state: FormattingState = createEmptyFormattingState();

        try {
            // Check if editor is destroyed
            const editor: { isDestroyed?: boolean } = editorCore.editor as unknown as { isDestroyed?: boolean };
            if (editor && editor.isDestroyed) {
                this.currentState = state;
                return state;
            }

            // Create access point to the editor's public API
            const editorAccess: EditorController = new EditorController(editorCore);

            // Query active marks (bold, italic, etc.)
            this.readActiveMarks(state, editorAccess);

            // Query selected block and its attributes
            this.readSelectedBlock(state, editor as HeadlessEditor, editorCore.getInputElement());

            // Query undo/redo availability
            this.updateUndoRedoState(editorAccess, state);
        } catch (e) {
            // Silently fail if we cannot query state
            // eslint-disable-next-line no-console
            console.debug('FormattingStateService: Could not query formatting state', e);
        }

        // Cache and return
        this.currentState = state;
        return state;
    }

    /**
     * Reads the active marks from the editor and updates the formatting state.
     *
     * @param {FormattingState} state - The state to update
     * @param {EditorController} editorAccess - Access surface for the public API
     * @returns {void}
     * @private
     */
    private readActiveMarks(state: FormattingState, editorAccess: EditorController): void {
        if (!editorAccess) {
            return;
        }

        if (editorAccess.isMarkActive('bold')) {
            state.bold = true;
        }
        if (editorAccess.isMarkActive('link')) {
            state.link = true;
        }
        if (editorAccess.isMarkActive('italic')) {
            state.italic = true;
        }
        if (editorAccess.isMarkActive('underline')) {
            state.underline = true;
        }
        if (editorAccess.isMarkActive('strikethrough')) {
            state.strikethrough = true;
        }
        if (editorAccess.isMarkActive('superscript')) {
            state.superscript = true;
        }
        if (editorAccess.isMarkActive('subscript')) {
            state.subscript = true;
        }
        if (editorAccess.isMarkActive('code')) {
            state.inlineCode = true;
        }

        // Read attributes of the shared textStyle mark (color, backgroundColor, fontFamily, fontSize)
        const textStyle: Record<string, unknown> | null = editorAccess.getMarkAttributes('textStyle');
        state.fontColor = readStringAttr(textStyle, 'color');
        state.backgroundColor = readStringAttr(textStyle, 'backgroundColor');
        state.fontSize = readStringAttr(textStyle, 'fontSize');
        state.fontFamily = readStringAttr(textStyle, 'fontFamily');
    }

    /**
     * Reads the selected block and updates formatting state.
     *
     * @param {FormattingState} state - The state to update
     * @param {HeadlessEditor} editor - Access surface for the public API
     * @param {HTMLElement} inputElement - Editable DOM used to resolve omitted collapsible slots
     * @returns {void}
     * @private
     */
    private readSelectedBlock(state: FormattingState, editor: HeadlessEditor, inputElement: HTMLElement): void {
        const selected: SelectionContext = editor.getSelectionContext();
        if (!selected || !selected.node) {
            return;
        }

        let currentNode: SelectionNode | null | undefined = selected.node;
        while (currentNode) {
            const nodeType: string = currentNode.type;
            const attrs: Record<string, unknown> = currentNode.attrs || {};

            switch (nodeType) {
            case 'heading': {
                const level: string | null = readLevelAttr(attrs);
                if (level) {
                    state.heading = 'Heading ' + level;
                }
                break;
            }
            case 'paragraph':
                state.paragraph = true;
                break;
            case 'collapsible':
                state.collapsible = true;
                break;
            case 'codeBlock':
                state.codeBlock = true;
                break;
            case 'blockquote':
                state.blockQuote = true;
                break;
            case 'orderedList':
                state.orderedList = true;
                state.orderedListType = readStringAttr(attrs, 'listStyleType');
                break;
            case 'bulletList':
                state.bulletList = true;
                state.bulletListType = readStringAttr(attrs, 'listStyleType');
                break;
            case 'callout': {
                const variant: string | null = readStringAttr(attrs, 'variant');
                if (variant === 'info') {
                    state.calloutInfo = true;
                } else if (variant === 'warning') {
                    state.calloutWarning = true;
                } else if (variant === 'error') {
                    state.calloutError = true;
                } else if (variant === 'success') {
                    state.calloutSuccess = true;
                } else if (variant === 'note') {
                    state.calloutNote = true;
                }
                state.callout = true;
                break;
            }
            case 'checklist':
            case 'taskList':
                state.checklist = true;
                break;
            default:
                break;
            }

            const lineHeight: string | null = readStringAttr(attrs, 'lineHeight');
            if (lineHeight) {
                state.lineHeight = lineHeight;
            }

            const align: string | null = readAlignAttr(attrs);
            switch (align) {
            case 'left':
                state.alignLeft = true;
                break;
            case 'center':
                state.alignCenter = true;
                break;
            case 'right':
                state.alignRight = true;
                break;
            case 'justify':
                state.alignJustify = true;
                break;
            default:
                break;
            }
            currentNode = currentNode.parent;
        }
        if (state.collapsible) {
            state.collapsibleTrigger = this.readCollapsibleTrigger(inputElement);
        }
    }

    /**
     * Reads the trigger type of the collapsible that contains the selection, from the header or the body.
     * The public selection context omits the header and body wrappers, so the editor's own DOM is read.
     *
     * @param {HTMLElement} inputElement - Editable DOM of this editor
     * @returns {string | null} 'Paragraph', 'Heading 1' to 'Heading 4', or null when it cannot be resolved
     * @private
     */
    private readCollapsibleTrigger(inputElement: HTMLElement): string | null {
        const anchor: Node | null = inputElement ? inputElement.ownerDocument.getSelection().anchorNode : null;
        const element: Element | null = anchor && (anchor.nodeType === 1 ? anchor as Element : anchor.parentElement);
        const wrapper: Element | null = element && element.closest('[data-type="collapsible"]');
        if (!wrapper || !inputElement.contains(wrapper)) {
            return null;
        }
        const trigger: Element | null = wrapper.querySelector(
            '[data-role="collapsible-header"] > :is(p, h1, h2, h3, h4), [data-role="collapsible-header"] :is(p, h1, h2, h3, h4)');
        const tag: string = trigger ? trigger.tagName.toLowerCase() : '';
        return tag === 'p' ? 'Paragraph' : /^h[1-4]$/.test(tag) ? 'Heading ' + tag.charAt(1) : null;
    }

    /**
     * Updates the undo/redo button enable/disable state.
     *
     * @param {EditorController} editorAccess - Access surface for the editor
     * @param {FormattingState} state - The formatting state to update
     * @returns {void}
     * @private
     */
    private updateUndoRedoState(editorAccess: EditorController, state: FormattingState): void {
        if (!editorAccess) {
            return;
        }
        state.uno = editorAccess.canUndo();
        state.redo = editorAccess.canRedo();
    }
}

/**
 * Read a numeric value from a node's attributes and convert to a level string.
 *
 * @param {Object | null} attrs - The node attributes
 * @returns {string | null} The level string (e.g. '1', '2'), or null
 */
function readLevelAttr(attrs: Record<string, unknown> | null): string | null {
    if (attrs === null || attrs === undefined) {
        return null;
    }
    const value: unknown = attrs.level;
    if (typeof value === 'number' && value > 0) {
        return String(value);
    }
    return null;
}

/**
 * Read the alignment value from a node's attributes.
 *
 * @param {Object | null} attrs - The node attributes
 * @returns {string | null} The alignment value (left/center/right/justify), or null
 */
function readAlignAttr(attrs: Record<string, unknown> | null): string | null {
    if (attrs === null || attrs === undefined) {
        return null;
    }
    const value: unknown = attrs.align;
    if (typeof value === 'string' && value.length > 0) {
        return value;
    }
    return null;
}

/**
 * Reads a string attribute from a record.
 *
 * @param {Object | null} attrs - The record to read from
 * @param {string} key - The key to read
 * @returns {string | null} The string value, or null if not present
 */
function readStringAttr(attrs: Record<string, unknown> | null, key: string): string | null {
    if (attrs === null || attrs === undefined) {
        return null;
    }
    // Safe: `key` is always a known mark attribute literal, not user input.
    // eslint-disable-next-line security/detect-object-injection
    const value: unknown = attrs[key];
    if (typeof value === 'string' && value.length > 0) {
        return value;
    }
    return null;
}

/**
 * Default (empty) formatting state — used as the initial value before
 * querying the editor.
 *
 * @returns {FormattingState} The empty state
 */
function createEmptyFormattingState(): FormattingState {
    return {
        bold: false,
        italic: false,
        underline: false,
        strikethrough: false,
        superscript: false,
        subscript: false,
        inlineCode: false,
        link: false,
        fontColor: null,
        backgroundColor: null,
        fontSize: null,
        fontFamily: null,
        lineHeight: null,
        heading: null,
        paragraph: false,
        collapsible: false,
        collapsibleTrigger: null,
        codeBlock: false,
        blockQuote: false,
        orderedList: false,
        bulletList: false,
        checklist: false,
        alignLeft: false,
        alignCenter: false,
        alignRight: false,
        alignJustify: false,
        calloutInfo: false,
        calloutWarning: false,
        calloutError: false,
        calloutSuccess: false,
        calloutNote: false,
        callout: false,
        uno: false,
        redo: false,
        orderedListType: null,
        bulletListType: null
    };
}
