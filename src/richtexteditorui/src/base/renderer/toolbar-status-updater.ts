/**
 * Syncs toolbar UI with the current editor formatting state.
 * Uses the public HeadlessEditor API to read marks and block formatting.
 */

import { EditorCore } from '../../core/base/editor-core';
import { ToolbarRenderer } from './toolbar-renderer';
import { DropDownButton, SplitButton } from '@syncfusion/ej2-splitbuttons';
import { ColorPicker } from '@syncfusion/ej2-inputs';
import { HeadlessEditor } from '@syncfusion/ej2-headless-editor';
import { TableStyleEditor, TableStyleState, readTableStyleState } from '../../extensions/table/table-style';
import { BuiltInToolbarItem } from '../../richtexteditor-ui/model';

/**
 * Queries the current formatting state from the editor's selection and
 * updates the toolbar UI to reflect it.
 */
export class ToolbarStatusUpdater {
    private editorCore: EditorCore;
    private renderer: ToolbarRenderer;

    /** Most recently computed formatting state; null until first update. */
    private currentState: FormattingState | null;

    constructor(editorCore: EditorCore, renderer: ToolbarRenderer) {
        this.editorCore = editorCore;
        this.renderer = renderer;
        this.currentState = null;
    }

    /**
     * Returns the formatting state captured during the most recent
     * `updateToolbarStatus()` call. Returns `null` if no update has occurred.
     *
     * @returns {FormattingState | null} - Returns the current Formatting state.
     */
    public getCurrentState(): FormattingState | null {
        return this.currentState;
    }

    /**
     * Resolve the toolbar item root element for a built-in name.
     *
     * Looks the element up dynamically using the renderer's live DOM query,
     * so caller never needs to know about prefixes / wrapping.
     *
     * @param {string} itemName - The built-in name (e.g. 'Bold')
     * @returns {HTMLElement | null} The toolbar item element, or null
     * @private
     */
    private resolveItem(itemName: string): HTMLElement | null {
        const el: HTMLElement | null = this.renderer.getItemElement(itemName);
        return el;
    }

    /**
     * Apply formatting state to the toolbar UI.
     * Called by modules when formattingStateUpdated event fires.
     *
     * @param {FormattingState} state - The formatting state to apply
     * @returns {void}
     */
    public applyFormattingState(state: FormattingState): void {
        this.currentState = state;
        this.applyStateToToolbar(state);
    }

    /**
     * Legacy entry point for backwards compatibility.
     * No longer queries state internally; delegates to applyFormattingState.
     *
     * @deprecated Use applyFormattingState(state) instead
     * @returns {void}
     */
    public updateToolbarStatus(): void {
        if (this.currentState) {
            this.applyFormattingState(this.currentState);
        }
    }

    /**
     * Apply the formatting state to the toolbar UI.
     * Updates button active states, dropdown values, and color picker values.
     *
     * @param {FormattingState} state - The current formatting state
     * @returns {void}
     * @private
     */
    private applyStateToToolbar(state: FormattingState): void {
        // Inline format buttons
        this.updateButtonActivation('Bold', state.bold);
        this.updateButtonActivation('Italic', state.italic);
        this.updateButtonActivation('Underline', state.underline);
        this.updateButtonActivation('Strikethrough', state.strikethrough);
        this.updateButtonActivation('Superscript', state.superscript);
        this.updateButtonActivation('Subscript', state.subscript);
        this.updateButtonActivation('InlineCode', state.inlineCode);
        this.updateButtonActivation('Link', state.link);

        // List buttons
        this.updateButtonActivation('BulletList', state.bulletList);
        this.updateButtonActivation('NumberedList', state.orderedList);
        this.updateButtonActivation('Checklist', state.checklist);
        this.updateButtonActivation('BulletFormatList', state.bulletList);
        this.updateButtonActivation('NumberFormatList', state.orderedList);
        this.updateButtonActivation('Callout', state.callout);

        // Block format buttons
        this.updateButtonActivation('Quote', state.blockQuote);
        this.updateButtonActivation('CodeBlock', state.codeBlock);
        this.updateButtonActivation('Heading 1', state.heading === 'Heading 1');
        this.updateButtonActivation('Heading 2', state.heading === 'Heading 2');
        this.updateButtonActivation('Heading 3', state.heading === 'Heading 3');
        this.updateButtonActivation('Heading 4', state.heading === 'Heading 4');
        this.updateButtonActivation('Paragraph', state.paragraph);

        // Update alignment button icons
        this.updateAlignmentButtonIcons(state.alignLeft, state.alignCenter, state.alignRight, state.alignJustify);
        this.updateCollapsibleButtonIcon(state.collapsible ? state.collapsibleTrigger || null : null);

        // Undo/Redo follow the document history, but the source view does not
        // edit that history. Keep both disabled until the view closes, matching
        // the legacy editor, which disables every toolbar item except the toggle.
        const sourceOpen: boolean = !!(this.renderer.parent && this.renderer.parent.sourceCodeModule
            && this.renderer.parent.sourceCodeModule.isOpen);
        this.updateUndoRedoButtons(!sourceOpen && state.uno, !sourceOpen && state.redo);

        // Dropdown values
        this.updateFormatsDropdown(state.heading, state.paragraph);
        this.updateFontNameDropdown(state.fontFamily);
        this.updateFontSizeDropdown(state.fontSize);

        // Color picker values
        this.updateFontColorPicker(state.fontColor);
        this.updateBackgroundColorPicker(state.backgroundColor);
    }

    /**
     * Updates a toolbar button's active state.
     *
     * {@link ToolbarActionHandler.handleSelect} at the moment of selection.
     *
     * @param {BuiltInToolbarItem | string} itemName - The built-in toolbar item name (e.g. 'Bold')
     * @param {boolean} activation - Whether the format is active
     * @returns {void}
     * @private
     */
    private updateButtonActivation(itemName: BuiltInToolbarItem | string, activation: boolean): void {
        const el: HTMLElement | null = this.resolveItem(itemName);
        if (!el) {
            return;
        }
        if (activation) {
            el.classList.add(ACTIVE_CLASS);
        } else {
            el.classList.remove(ACTIVE_CLASS);
        }
    }

    /**
     * Updates the undo and redo button states by adding/removing the overlay class.
     * Buttons are disabled (overlay class added) when the corresponding action is unavailable.
     *
     * @param {boolean} canUndo - Whether undo is available
     * @param {boolean} canRedo - Whether redo is available
     * @returns {void}
     * @private
     */
    private updateUndoRedoButtons(canUndo: boolean, canRedo: boolean): void {
        this.updateButtonOverlay('Undo', canUndo);
        this.updateButtonOverlay('Redo', canRedo);
    }

    /**
     * Updates a toolbar button's enabled/disabled state using the overlay class.
     * Adds the overlay class to disable the button, removes it to enable.
     *
     * @param {string} itemName - The built-in toolbar item name (e.g. 'Undo', 'Redo')
     * @param {boolean} enabled - Whether the button should be enabled
     * @returns {void}
     * @private
     */
    private updateButtonOverlay(itemName: string, enabled: boolean): void {
        const el: HTMLElement | null = this.resolveItem(itemName);
        if (!el) {
            return;
        }
        if (enabled) {
            el.classList.remove(OVERLAY_CLASS);
        } else {
            el.classList.add(OVERLAY_CLASS);
        }
    }

    /**
     * Updates alignment button icons based on the current alignment state.
     * Updates the icon class for AlignLeft, AlignCenter, AlignRight, and AlignJustify buttons.
     *
     * @param {boolean} alignLeft - Whether left alignment is active
     * @param {boolean} alignCenter - Whether center alignment is active
     * @param {boolean} alignRight - Whether right alignment is active
     * @param {boolean} alignJustify - Whether justify alignment is active
     * @returns {void}
     * @private
     */
    private updateAlignmentButtonIcons(alignLeft: boolean, alignCenter: boolean, alignRight: boolean, alignJustify: boolean): void {
        this.updateAlignmentIcon('Alignment', 'e-align-left', alignLeft);
        this.updateAlignmentIcon('Alignment', 'e-align-center', alignCenter);
        this.updateAlignmentIcon('Alignment', 'e-align-right', alignRight);
        this.updateAlignmentIcon('Alignment', 'e-justify', alignJustify);
    }

    /**
     * Updates the Collapsible dropdown icon to the active trigger, or the default icon outside a collapsible.
     *
     * @param {string | null} trigger - The active collapsible trigger, if any.
     * @returns {void}
     * @private
     */
    private updateCollapsibleButtonIcon(trigger: string | null): void {
        const iconSpan: HTMLElement | null = this.resolveItem('Collapsible')?.querySelector('.e-btn-icon') as HTMLElement | null;
        if (!iconSpan) {
            return;
        }
        iconSpan.classList.remove('e-left-indent', 'e-collapsible-paragraph', 'e-collapsible-heading-1',
                                  'e-collapsible-heading-2', 'e-collapsible-heading-3', 'e-collapsible-heading-4');
        iconSpan.classList.add(trigger === 'Paragraph' ? 'e-collapsible-paragraph'
            : /^Heading [1-4]$/.test(trigger || '') ? 'e-collapsible-heading-' + trigger.charAt(8) : 'e-left-indent');
    }

    /**
     * Updates the icon span of an alignment button with the appropriate icon class.
     * Gets the first child element of the resolved toolbar item and updates the icon span
     * by removing alignment-specific classes and adding the appropriate one.
     *
     * @param {string} itemName - The alignment button name (e.g. 'AlignLeft', 'AlignCenter')
     * @param {string} iconClass - The icon class to apply (e.g. 'e-align-left', 'e-align-center')
     * @param {boolean} isActive - Whether the alignment is currently active
     * @returns {void}
     * @private
     */
    private updateAlignmentIcon(itemName: string, iconClass: string, isActive: boolean): void {
        const el: HTMLElement | null = this.resolveItem(itemName);
        if (!el) {
            return;
        }
        const firstChild: Element | null = el.firstElementChild;
        if (!firstChild) {
            return;
        }
        const iconSpan: HTMLElement | null = firstChild.querySelector('.e-btn-icon') as HTMLElement | null;
        if (!iconSpan) {
            return;
        }
        // Add the appropriate class if alignment is active
        if (isActive) {
            iconSpan.classList.remove('e-align-left', 'e-align-center', 'e-align-right', 'e-justify');
            iconSpan.classList.add(iconClass);
        }
    }

    /**
     * Updates the Formats dropdown with the current block format.
     *
     * @param {string | null} heading - The current heading label, or null
     * @param {boolean} paragraph - Whether the current block is a paragraph
     * @returns {void}
     * @private
     */
    private updateFormatsDropdown(heading: string | null, paragraph: boolean): void {
        let display: string;
        if (heading) {
            display = heading;
        } else if (paragraph) {
            display = 'Paragraph';
        } else {
            return; // No format to display
        }
        this.setDropdownContent('Formats', display);
    }

    /**
     * Update the Font Name dropdown to show the current font family.
     *
     * @param {string | null} family - The current font family, or null
     * @returns {void}
     * @private
     */
    private updateFontNameDropdown(family: string | null): void {
        if (!family) {
            this.setDropdownContent('FontName', 'Font Name');
            return;
        }
        this.setDropdownContent('FontName', family);
    }

    /**
     * Update the Font Size dropdown to show the current font size.
     *
     * @param {string | null} size - The current font size, or null
     * @returns {void}
     * @private
     */
    private updateFontSizeDropdown(size: string | null): void {
        if (!size) {
            this.setDropdownContent('FontSize', 'Font Size');
            return;
        }
        this.setDropdownContent('FontSize', size);
    }

    /**
     * Updates the displayed text of a dropdown toolbar item.
     *
     * For FontSize dropdowns, strips the trailing 'px' unit from the content
     * to display only the numeric value (e.g., '14' instead of '14px').
     *
     * @param {string} itemName - The built-in toolbar item name (e.g. 'Formats', 'FontName', 'FontSize')
     * @param {string} content - The text to display on the dropdown button
     * @returns {void}
     * @private
     */
    private setDropdownContent(itemName: string, content: string): void {
        const ddb: DropDownButton | null = this.renderer.getDropDown(itemName);
        if (ddb) {
            // For FontSize, strip trailing 'px' unit to show only numeric value
            let displayContent: string = content;
            if (itemName === 'FontSize' && content) {
                displayContent = content.replace(/px$/i, '').trim();
            }
            ddb.content = '<span class="e-rte-ui-dropdown-btn-text-wrapper"' + ((itemName === 'FontName') ? 'style="width: 72px"' : '') + '>' +
                '<span class="e-rte-ui-dropdown-btn-text">' + displayContent + '</span></span>';
            ddb.dataBind();
        }
    }

    /**
     * Update the Font Color picker to show the current font color.
     *
     * @param {string | null} color - The current font color (e.g. '#ff0000ff'), or null
     * @returns {void}
     * @private
     */
    private updateFontColorPicker(color: string | null): void {
        if (!color) {
            return;
        }
        this.setColorPickerValue('FontColor', color);
    }

    /**
     * Update the Background Color picker to show the current background color.
     *
     * @param {string | null} color - The current background color (e.g. '#ffff00ff'), or null
     * @returns {void}
     * @private
     */
    private updateBackgroundColorPicker(color: string | null): void {
        if (!color) {
            return;
        }
        this.setColorPickerValue('BackgroundColor', color);
    }

    /**
     * Set the value of a ColorPicker toolbar item.
     *
     * @param {string} itemName - The built-in toolbar item name (e.g. 'FontColor', 'BackgroundColor')
     * @param {string} color - The color value (e.g. '#ff0000ff')
     * @returns {void}
     * @private
     */
    private setColorPickerValue(itemName: string, color: string): void {
        const cp: ColorPicker | null = this.renderer.getColorPicker(itemName);
        if (cp) {
            const colorPickerValue: string = cp.getValue(color);
            const dropdownBtnText: HTMLElement|null|undefined = cp.element?.parentElement?.querySelector('.e-selected-color .e-split-preview');
            if (dropdownBtnText) {
                dropdownBtnText.style.backgroundColor = color;
            }
            cp.setProperties({ value: colorPickerValue + 'ff' }, true);
            cp.dataBind();
        }
    }

    /**
     * Updates dropdown popup selection before it opens.
     * Uses the cached formatting state (set by applyFormattingState).
     *
     * @param {string} kind  - Dropdown type.
     * @param {HTMLElement} popupElement - Popup root element.
     *
     * @returns {void}
     */
    public onDropdownBeforeOpen(kind: string, popupElement?: HTMLElement | null): void {
        const state: FormattingState | null = this.currentState;
        const popup: HTMLElement | null = popupElement ? popupElement : this.findDropdownPopup(kind);
        if (!popup) {
            return;
        }
        const items: NodeListOf<HTMLElement> = popup.querySelectorAll('li.e-item');
        const context: string | null = this.renderer.getToolbarContext();
        if ((context === 'Video' || context === 'Audio') && (kind === 'Align' || kind === 'Display' || kind === 'WrapText')) {
            this.updateVideoDropdownItems(kind, items);
            return;
        }
        if (kind === 'Styles' || kind === 'MergeCells') {
            this.updateTableActionItems(kind, items);
            return;
        }
        const matchId: string | null = state ? this.resolveActiveDropdownItemId(kind, state) : null;
        for (let i: number = 0; i < items.length; i++) {
            const li: HTMLElement = items[i as number];
            const liRecord: Record<string, unknown> = li as unknown as Record<string, unknown>;
            const liId: string | null = typeof liRecord['id'] === 'string'
                ? (liRecord['id'] as string).replace(/^_/, '')
                : null;
            if (matchId !== null && liId === matchId) {
                li.classList.add(ACTIVE_CLASS);
            } else {
                li.classList.remove(ACTIVE_CLASS);
            }
        }
    }

    /**
     * Marks the popup item that matches the selected video's or audio's alignment, display mode or wrap.
     * The values come from the video or audio node in the headless document.
     *
     * @param {string} kind - `Align`, `Display` or `WrapText`.
     * @param {NodeListOf<HTMLElement>} items - The popup list items.
     * @returns {void}
     * @private
     */
    private updateVideoDropdownItems(kind: string, items: NodeListOf<HTMLElement>): void {
        const editor: HeadlessEditor = this.editorCore && this.editorCore.editor;
        const selected: { node: { attrs: Record<string, unknown> } } | null = editor
            ? editor.getSelectedNode() as unknown as { node: { attrs: Record<string, unknown> } } | null : null;
        const attrs: Record<string, unknown> = selected && selected.node ? selected.node.attrs : {};
        const activeIds: { [kind: string]: { [value: string]: string } } = {
            Align: { left: 'JustifyLeft', center: 'JustifyCenter', right: 'JustifyRight' },
            Display: { inline: 'Inline', block: 'Break' },
            WrapText: { left: 'Leftwrap', right: 'Rightwrap' }
        };
        const attribute: string = kind === 'Align' ? 'align' : (kind === 'Display' ? 'display' : 'wrap');
        const activeId: string | undefined = activeIds[kind as string][String(attrs[attribute as string])];
        for (let i: number = 0; i < items.length; i++) {
            const li: HTMLElement = items[i as number];
            const id: string = ((li as unknown as { id?: string }).id || '').replace(/^_/, '');
            li.classList.toggle(ACTIVE_CLASS, !!activeId && id === activeId);
        }
    }

    /**
     * Reflects the headless editor's table answers on the Styles and Merge Cells popup items:
     * `e-active` for a style the whole table has, `e-disabled` for an action the editor cannot run.
     *
     * @param {string} kind - `Styles` or `MergeCells`.
     * @param {NodeListOf<HTMLElement>} items - The popup list items.
     * @returns {void}
     * @private
     */
    private updateTableActionItems(kind: string, items: NodeListOf<HTMLElement>): void {
        const editor: HeadlessEditor = this.editorCore && this.editorCore.editor;
        if (!editor) {
            return;
        }
        const styleState: TableStyleState = readTableStyleState(editor as unknown as TableStyleEditor);
        const multiCell: boolean = kind === 'MergeCells' && editor.getSelectedCells().length > 1;
        const payloads: { [id: string]: { command: 'mergeCells' | 'splitCell'; payload: Record<string, string> } } = {
            MergeSelectedCells: { command: 'mergeCells', payload: {} },
            MergeCellUp: { command: 'mergeCells', payload: { direction: 'top' } },
            MergeCellRight: { command: 'mergeCells', payload: { direction: 'right' } },
            MergeCellDown: { command: 'mergeCells', payload: { direction: 'bottom' } },
            MergeCellLeft: { command: 'mergeCells', payload: { direction: 'left' } },
            HorizontalSplit: { command: 'splitCell', payload: { direction: 'horizontal' } },
            VerticalSplit: { command: 'splitCell', payload: { direction: 'vertical' } }
        };
        for (let i: number = 0; i < items.length; i++) {
            const li: HTMLElement = items[i as number];
            const id: string = ((li as unknown as { id?: string }).id || '').replace(/^_/, '');
            if (kind === 'Styles') {
                const active: boolean = ((id === 'DashedBorders' && styleState.dashedBorders) ||
                    (id === 'AlternateRows' && styleState.alternateRows));
                li.classList.toggle(ACTIVE_CLASS, active);
            } else if (Object.prototype.hasOwnProperty.call(payloads, id)) {
                const action: { command: 'mergeCells' | 'splitCell'; payload: Record<string, string> } = payloads[id as string];
                const directional: boolean = !!action.payload.direction && action.command === 'mergeCells';
                const allowed: boolean = !(directional && multiCell) && (action.command === 'mergeCells'
                    ? editor.can().mergeCells(directional ? action.payload as { direction: 'top' } : undefined)
                    : editor.can().splitCell(action.payload as { direction: 'horizontal' }));
                li.classList.toggle('e-disabled', !allowed);
            }
        }
    }

    /**
     * Resolves the active popup item id from the current formatting state.
     *
     * @param {string} kind - Dropdown type.
     * @param {FormattingState} state - Current formatting state.
     * @returns {string | null} Matching item id, or `null` if none.
     * @private
     */
    private resolveActiveDropdownItemId(kind: string, state: FormattingState): string | null {
        switch (kind) {
        case 'Formats':
            if (state.heading) {
                return state.heading;
            }
            if (state.paragraph) {
                return 'Paragraph';
            }
            return null;
        case 'FontName':
            return state.fontFamily;
        case 'FontSize': {
            // The popup items use ids like '14' (matching the font size value).
            // Convert '14px' -> '14' to align with the configured sub-item id.
            const size: string | null = state.fontSize;
            if (!size) {
                return null;
            }
            const trimmed: string = size.replace(/px$/i, '').trim();
            return trimmed.length > 0 ? trimmed : null;
        }
        case 'LineHeight': {
            const current: string | null = state.lineHeight;
            if (!current) {
                return null;
            }
            const lineHeightConfig: { supportAllValues?: boolean; items?: { text?: string; value?: string }[] }
            | undefined = this.renderer.parent.lineHeight;
            if (lineHeightConfig.supportAllValues) {
                const configuredItems: { text?: string; value?: string }[] = lineHeightConfig.items;
                const isPreset: boolean = configuredItems.some((it: { text?: string; value?: string }): boolean => {
                    return it.value === current || it.text === current;
                });
                if (!isPreset) {
                    return 'CustomLineHeight';
                }
            }
            return current;
        }
        case 'Alignment':
            if (state.alignLeft) {
                return 'AlignLeft';
            }
            if (state.alignCenter) {
                return 'AlignCenter';
            }
            if (state.alignRight) {
                return 'AlignRight';
            }
            if (state.alignJustify) {
                return 'AlignJustify';
            }
            return null;
        case 'NumberFormatList':
            switch (state.orderedListType) {
            case 'decimal':
                return 'Number';
            case 'lower-greek':
                return 'Lower greek';
            case 'lower-roman':
                return 'Lower roman';
            case 'upper-alpha':
                return 'Upper alpha';
            case 'lower-alpha':
                return 'Lower alpha';
            case 'upper-roman':
                return 'Upper roman';
            default:
                return null;
            }
        case 'BulletFormatList':
            switch (state.bulletListType) {
            case 'disc':
                return 'Disc';
            case 'circle':
                return 'Circle';
            case 'square':
                return 'Square';
            default:
                return null;
            }
        case 'Collapsible':
            if (state.collapsible && (state.collapsibleTrigger === 'Paragraph'
                || /^Heading [1-4]$/.test(state.collapsibleTrigger || ''))) {
                return 'Collapsible ' + state.collapsibleTrigger;
            }
            return null;
        case 'Callout':
            if (state.calloutInfo) {
                return 'CalloutInfo';
            }
            if (state.calloutWarning) {
                return 'CalloutWarning';
            }
            if (state.calloutError) {
                return 'CalloutError';
            }
            if (state.calloutSuccess) {
                return 'CalloutSuccess';
            }
            if (state.calloutNote) {
                return 'CalloutNote';
            }
            return null;
        default:
            return null;
        }
    }

    /**
     * Returns the popup element for the specified dropdown.
     *
     * @param {string} kind - Toolbar item kind
     * @returns {HTMLElement | null} The popup root, or null
     * @private
     */
    private findDropdownPopup(kind: string): HTMLElement | null {
        let inst: DropDownButton | SplitButton | null = this.renderer.getDropDown(kind);
        if (!inst) {
            inst = this.renderer.getSplitButton(kind);
        }
        if (!inst || typeof (inst as { element?: HTMLElement }).element === 'undefined') {
            return null;
        }
        const anchor: HTMLElement | null = ((inst as { element: HTMLElement | null })?.element) || null;
        if (!anchor) {
            return null;
        }
        // EJ2 attaches the popup as a sibling of the dropdown wrapper, with a
        // stable class `.e-dropdown-popup` (DropDownButton) or `.e-menu-wrap`
        // (SplitButton). Look for both.
        const root: HTMLElement | null = anchor.parentElement;
        if (!root) {
            return null;
        }
        return root.querySelector('.e-dropdown-popup, .e-menu-wrap, .e-dropdown-menu') as HTMLElement | null;
    }
}

/**
 * Toolbar items that may host a popup which needs to sync its active item
 * with the editor's current state. Used by
 * {@link ToolbarStatusUpdater.onDropdownBeforeOpen}.
 */
export type ToolbarItemKind =
    | 'Formats'
    | 'FontName'
    | 'FontSize'
    | 'LineHeight'
    | 'Alignment'
    | 'NumberFormatList'
    | 'BulletFormatList'
    | 'Callout'
    | 'Collapsible';

/**
 * CSS class applied to a toolbar item button when its format is active
 * at the current selection. Mirrors EJ2's standard toolbar active style.
 */
const ACTIVE_CLASS: string = 'e-active';

/**
 * CSS class applied to a toolbar item button when it is disabled (action unavailable).
 * Used for undo/redo buttons to indicate they cannot be clicked.
 */
const OVERLAY_CLASS: string = 'e-overlay';

/**
 * Snapshot of formatting state at the current selection.
 * Used internally to drive toolbar UI updates; also surfaced via
 * {@link ToolbarStatusUpdater.getCurrentState} so consumers (such as the
 * `updatedToolbarStatus` event) can read the latest snapshot.
 */
export interface FormattingState {
    bold: boolean;
    italic: boolean;
    underline: boolean;
    strikethrough: boolean;
    superscript: boolean;
    subscript: boolean;
    inlineCode: boolean;
    link: boolean;
    fontColor: string | null;
    backgroundColor: string | null;
    fontSize: string | null;
    fontFamily: string | null;
    lineHeight: string | null;
    heading: string | null;
    paragraph: boolean;
    collapsible?: boolean;
    collapsibleTrigger?: string | null;
    codeBlock: boolean;
    blockQuote: boolean;
    orderedList: boolean;
    bulletList: boolean;
    alignLeft: boolean;
    alignCenter: boolean;
    alignRight: boolean;
    alignJustify: boolean;
    checklist: boolean;
    uno: boolean;
    redo: boolean;
    orderedListType: string | null;
    bulletListType: string | null;
    calloutInfo: boolean,
    calloutWarning: boolean;
    calloutError: boolean;
    calloutSuccess: boolean;
    calloutNote: boolean;
    callout: boolean;
}
