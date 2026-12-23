import { getScrollableParent } from '@syncfusion/ej2-popups';
import { CommandSource } from '../../common/command-catalog';
import { CommandPipeline } from '../../controller/command-pipeline';
import { RichTextEditorUI } from '../../richtexteditor-ui/richtexteditor-ui';
import { FullScreenMode } from '../../richtexteditor-ui/interface';
import { ToolbarRenderer } from '../../base/renderer/toolbar-renderer';
import { ToolbarModule } from '../../richtexteditor-ui/module/toolbar';
import { QuickToolbarModule } from '../../richtexteditor-ui/module/quick-toolbar';
import { EditorCore } from '../../core/base/editor-core';
import { KeyBindingRegistry } from '../../richtexteditor-ui/module/keybindings';
import { BaseQuickToolbar, QuickToolbarType } from '../../base/renderer/base-quick-toolbar';
import {
    CLS_FULL_SCREEN,
    CLS_FULL_SCREEN_DOCUMENT,
    CLS_FULL_SCREEN_FULL_VIEW,
    CLS_FULL_SCREEN_HOST,
    CLS_FULL_SCREEN_OVERFLOW
} from '../../base/classes';
import * as events from '../../common/constant';

/**
 * Full screen module.
 *
 * Moves the editor into a full-screen host that covers the viewport, and
 * restores it to its original container on exit. The editor content, the
 * selection and the toolbar state survive both transitions.
 *
 * @hidden
 */
export class FullScreenModule {
    private editor: RichTextEditorUI;

    /** The host the editor element is moved into while full screen is active. */
    private host: HTMLElement | null = null;

    /** The parent the editor element is returned to on exit. */
    private originalParent: HTMLElement | null = null;

    /** The next sibling the editor element is restored to on exit. */
    private originalNextSibling: Node | null = null;

    /** Whether the editor is currently in full-screen mode. */
    private active: boolean = false;

    /** The scrollable ancestors whose overflow is disabled while full screen is active. */
    private overflowElements: HTMLElement[] = [];

    /** The scrollable ancestors of the editor, read before it moves into the host. */
    private scrollParents: HTMLElement[] = [];

    constructor(editor: RichTextEditorUI) {
        this.editor = editor;
        const pipeline: CommandPipeline = this.editor.editorController.getPipeline();
        pipeline.registerHandler('enterFullScreen', { run: (): void => { this.doEnter(); } });
        pipeline.registerHandler('exitFullScreen', { run: (): void => { this.doExit(); } });
        this.addEventListener();
    }

    /**
     * Whether the editor is currently in full-screen mode.
     *
     * @returns {boolean} `true` when full screen is active.
     *
     * @hidden
     */
    public isActive(): boolean {
        return this.active;
    }

    /**
     * Enters full-screen mode, or leaves it when it is already active.
     *
     * @param {CommandSource} source - Where the command came from.
     * @returns {void}
     *
     * @private
     */
    public toggle(source: CommandSource = 'toolbar'): void {
        if (this.active) {
            this.exit(source);
        } else {
            this.enter(source);
        }
    }

    /**
     * Moves the editor into a full-screen host that covers the viewport.
     * Does nothing when full screen is already active.
     *
     * @param {CommandSource} source - Where the command came from.
     * @returns {void}
     *
     * @private
     */
    public enter(source: CommandSource = 'api'): void {
        if (this.active) {
            return;
        }
        this.editor.editorController.run(this.editor, { command: 'enterFullScreen', source: source });
    }

    private doEnter(): void {
        const element: HTMLElement = this.editor.element;
        this.originalParent = element.parentNode as HTMLElement;
        this.originalNextSibling = element.nextSibling;

        // The scrollable ancestors are read before the editor moves into the
        // full-screen host, because the host hides the original container.
        this.scrollParents = getScrollableParent(element) as HTMLElement[];

        this.host = document.createElement('div');
        this.host.className = CLS_FULL_SCREEN_HOST;
        this.host.setAttribute('role', 'region');
        this.host.setAttribute('aria-label', this.getEnterText());
        document.body.appendChild(this.host);
        this.host.appendChild(element);

        element.classList.add(CLS_FULL_SCREEN);
        this.applyModeClasses();
        this.active = true;

        this.disablePageScroll();
        this.refreshLayout();
        this.updateToolbarState();
        this.editor.notify(events.fullScreenStateChanged, { isFullScreen: true, mode: this.getMode() });
    }

    /**
     * Returns the editor to the container it was in before full screen.
     * Does nothing when full screen is not active.
     *
     * @param {CommandSource} source - Where the command came from.
     * @returns {void}
     *
     * @private
     */
    public exit(source: CommandSource = 'api'): void {
        if (!this.active) {
            return;
        }
        this.editor.editorController.run(this.editor, { command: 'exitFullScreen', source: source });
    }

    private doExit(): void {
        const element: HTMLElement = this.editor.element;
        element.classList.remove(CLS_FULL_SCREEN, CLS_FULL_SCREEN_FULL_VIEW, CLS_FULL_SCREEN_DOCUMENT);

        if (this.originalParent) {
            if (this.originalNextSibling && this.originalNextSibling.parentNode === this.originalParent) {
                this.originalParent.insertBefore(element, this.originalNextSibling);
            } else {
                this.originalParent.appendChild(element);
            }
        }
        if (this.host) {
            this.host.parentNode.removeChild(this.host);
        }
        this.host = null;
        this.originalParent = null;
        this.originalNextSibling = null;
        this.scrollParents = [];
        this.active = false;

        this.enablePageScroll();
        this.refreshLayout();
        this.updateToolbarState();
        this.editor.notify(events.fullScreenStateChanged, { isFullScreen: false, mode: this.getMode() });
    }

    /**
     * Applies the layout of the current `fullScreenMode` without leaving full-screen mode.
     *
     * @returns {void}
     *
     * @hidden
     */
    public refreshMode(): void {
        if (!this.active) {
            return;
        }
        this.applyModeClasses();
        this.refreshLayout();
        this.updateToolbarState();
        this.editor.notify(events.fullScreenStateChanged, { isFullScreen: true, mode: this.getMode() });
    }

    /**
     * Removes the full-screen host and restores the page scroll.
     *
     * @returns {void}
     *
     * @hidden
     */
    public destroy(): void {
        this.removeEventListener();
        if (this.active) {
            this.doExit();
        }
        this.enablePageScroll();
        this.host = null;
        this.originalParent = null;
        this.originalNextSibling = null;
    }

    /**
     * Subscribes to the toolbar action and to the editor keydown.
     *
     * @returns {void}
     */
    private addEventListener(): void {
        this.editor.on(events.toggleFullScreen, this.onToggleFullScreen, this);
        this.editor.on(events.editorKeydown, this.onKeyDown, this);
    }

    /**
     * Unsubscribes from the toolbar action and from the editor keydown.
     *
     * @returns {void}
     */
    private removeEventListener(): void {
        this.editor.off(events.toggleFullScreen, this.onToggleFullScreen);
        this.editor.off(events.editorKeydown, this.onKeyDown);
    }

    /**
     * Toggles full screen when the `FullScreen` toolbar item is clicked.
     *
     * @returns {void}
     */
    private onToggleFullScreen(): void {
        this.toggle();
    }

    /**
     * Enters full screen on `Ctrl + Shift + F` and leaves it on `Esc`.
     *
     * The shortcut is read from the editor key bindings, so an app can
     * replace it. The handler runs on the editor keydown, which the component
     * raises for every key press inside the editable area.
     *
     * @param {Object} args - The keydown notification arguments.
     * @returns {void}
     */
    private onKeyDown(args: { originalEvent?: KeyboardEvent }): void {
        const event: KeyboardEvent = args.originalEvent;
        if (!event) {
            return;
        }
        if (this.active) {
            if (event.key === 'Escape') {
                event.preventDefault();
                this.exit('keyboard');
            }
            return;
        }
        if (!this.editor.enabled || this.editor.readOnly) {
            return;
        }
        const binding: string | undefined = KeyBindingRegistry.getResolvedKeyBinding(this.editor, 'full-screen');
        if (!binding || !this.matchesBinding(binding, event)) {
            return;
        }
        event.preventDefault();
        // The toolbar item is added before full screen is entered, so the
        // toolbar state update of the entry finds it and renders it in the
        // state of the editor.
        this.ensureFullScreenToolbarItem();
        this.enter('keyboard');
    }

    /**
     * Checks whether a key press matches a normalized key binding.
     *
     * @param {string} binding - The normalized key binding.
     * @param {KeyboardEvent} event - The key press.
     * @returns {boolean} `true` when the key press matches the binding.
     */
    private matchesBinding(binding: string, event: KeyboardEvent): boolean {
        const tokens: string[] = binding.toLowerCase().split('+');
        const key: string = tokens.pop() || '';
        const hasCtrl: boolean = tokens.indexOf('ctrl') !== -1;
        const hasMeta: boolean = tokens.indexOf('meta') !== -1;
        const hasAlt: boolean = tokens.indexOf('alt') !== -1;
        const hasShift: boolean = tokens.indexOf('shift') !== -1;
        if (key !== (event.key || '').toLowerCase()) {
            return false;
        }
        // `ctrl` is mapped to `meta` on macOS, so a Ctrl binding accepts the Command key as well.
        if (hasCtrl) {
            if (!event.ctrlKey && !event.metaKey) {
                return false;
            }
        } else if (hasMeta) {
            if (!event.metaKey) {
                return false;
            }
        } else if (event.ctrlKey || event.metaKey) {
            return false;
        }
        return event.altKey === hasAlt && event.shiftKey === hasShift;
    }

    /**
     * Returns the full-screen mode the editor uses.
     *
     * @returns {FullScreenMode} The current mode.
     */
    private getMode(): FullScreenMode {
        const mode: FullScreenMode = this.editor.fullScreenMode;
        return mode === 'document' ? 'document' : 'fullView';
    }

    /**
     * Applies the class of the current mode and removes the class of the other mode.
     *
     * @returns {void}
     */
    private applyModeClasses(): void {
        const element: HTMLElement = this.editor.element;
        if (this.getMode() === 'document') {
            element.classList.remove(CLS_FULL_SCREEN_FULL_VIEW);
            element.classList.add(CLS_FULL_SCREEN_DOCUMENT);
        } else {
            element.classList.remove(CLS_FULL_SCREEN_DOCUMENT);
            element.classList.add(CLS_FULL_SCREEN_FULL_VIEW);
        }
    }

    /**
     * Disables the scroll of the page and of the scrollable ancestors of the editor.
     *
     * @returns {void}
     */
    private disablePageScroll(): void {
        this.overflowElements = [];
        for (let i: number = 0; i < this.scrollParents.length; i++) {
            const parent: HTMLElement = this.scrollParents[i as number];
            // The last entry of the list is the document, which has no class list.
            if (!parent || !parent.classList) {
                continue;
            }
            if (parent !== document.body) {
                parent.classList.add(CLS_FULL_SCREEN_OVERFLOW);
                this.overflowElements.push(parent);
            }
        }
        document.body.classList.add(CLS_FULL_SCREEN_OVERFLOW);
        this.overflowElements.push(document.body);
    }

    /**
     * Restores the scroll of the page and of the scrollable ancestors of the editor.
     *
     * @returns {void}
     */
    private enablePageScroll(): void {
        for (let i: number = 0; i < this.overflowElements.length; i++) {
            const element: HTMLElement = this.overflowElements[i as number];
            if (element) {
                element.classList.remove(CLS_FULL_SCREEN_OVERFLOW);
            }
        }
        this.overflowElements = [];
        document.body.classList.remove(CLS_FULL_SCREEN_OVERFLOW);
    }

    /**
     * Refreshes the toolbar overflow and the size of the editor content.
     *
     * @returns {void}
     */
    private refreshLayout(): void {
        const toolbarModule: ToolbarModule | null = this.editor.toolbarModule;
        if (toolbarModule) {
            toolbarModule.refreshOverflow();
        }
        const editorCore: EditorCore | null = this.editor.baseEditorCore;
        if (editorCore && editorCore.editor) {
            editorCore.editor.focusView();
        }
    }

    /**
     * Updates the icon and the tooltip of the `FullScreen` toolbar item.
     *
     * The item can sit in the main toolbar and in the text quick toolbar, and
     * both have their own renderer, so every renderer is updated.
     *
     * @returns {void}
     */
    private updateToolbarState(): void {
        const iconCss: string = this.active ? 'e-icons e-minimize' : 'e-icons e-maximize';
        const tooltipText: string = this.active ? this.getExitText() : this.getEnterText();
        const shortcutHint: string = this.active ? this.getExitHint() : this.getEnterHint();
        this.updateToolbarItem(this.getMainToolbarRenderer(), iconCss, tooltipText, shortcutHint);
        const quickToolbarModule: QuickToolbarModule | null = this.editor.quickToolbarModule;
        if (quickToolbarModule) {
            const types: QuickToolbarType[] = ['Text', 'Image', 'Link', 'Table'];
            for (let i: number = 0; i < types.length; i++) {
                const toolbar: BaseQuickToolbar | null = quickToolbarModule.getToolbar(types[i as number]);
                if (toolbar) {
                    const quickRenderer: ToolbarRenderer | null =
                        toolbar.quickTBarObj ? toolbar.quickTBarObj.getRenderer() : null;
                    this.updateToolbarItem(quickRenderer, iconCss, tooltipText, shortcutHint);
                }
            }
        }
    }

    /**
     * Adds the `FullScreen` item to the main toolbar when it is missing.
     *
     * The item is added as the first item of the toolbar, because the user
     * entered full screen without it and needs a way to leave full screen.
     * The item is added in the state of the editor, so it shows the exit icon
     * and the exit tooltip right away.
     *
     * @returns {void}
     */
    private ensureFullScreenToolbarItem(): void {
        const toolbarModule: ToolbarModule | null = this.editor.toolbarModule;
        if (!toolbarModule || !toolbarModule.mainToolbar) {
            return;
        }
        const renderer: ToolbarRenderer | null = toolbarModule.mainToolbar.getRenderer();
        if (!renderer || renderer.getItemElement('FullScreen')) {
            return;
        }
        toolbarModule.updateToolbarItems([{ action: 'add', index: 0, item: 'FullScreen' }]);
    }

    /**
     * Returns the renderer of the main toolbar.
     *
     * @returns {ToolbarRenderer | null} The renderer, or null when there is none.
     */
    private getMainToolbarRenderer(): ToolbarRenderer | null {
        const toolbarModule: ToolbarModule | null = this.editor.toolbarModule;
        if (!toolbarModule || !toolbarModule.mainToolbar) {
            return null;
        }
        return toolbarModule.mainToolbar.getRenderer();
    }

    /**
     * Updates the icon, the tooltip and the shortcut hint of the `FullScreen`
     * item of a toolbar.
     *
     * @param {ToolbarRenderer | null} renderer - The renderer of the toolbar, or null when there is none.
     * @param {string} iconCss - The icon classes of the item.
     * @param {string} tooltipText - The tooltip text of the item.
     * @param {string} shortcutHint - The shortcut hint of the item.
     * @returns {void}
     */
    private updateToolbarItem(
        renderer: ToolbarRenderer | null, iconCss: string, tooltipText: string, shortcutHint: string): void {
        if (!renderer) {
            return;
        }
        renderer.updateItemIconAndTooltip('FullScreen', iconCss, tooltipText, shortcutHint);
    }

    /**
     * Returns the localized label of the action that enters full screen.
     *
     * @returns {string} The label.
     */
    private getEnterText(): string {
        return this.editor.localeObj.getConstant('fullScreen');
    }

    /**
     * Returns the localized label of the action that leaves full screen.
     *
     * @returns {string} The label.
     */
    private getExitText(): string {
        return this.editor.localeObj.getConstant('exitFullScreen');
    }

    /**
     * Returns the shortcut hint of the action that enters full screen.
     *
     * The hint follows the key binding of the editor, so an app that replaces
     * the binding sees its own shortcut.
     *
     * @returns {string} The hint.
     */
    private getEnterHint(): string {
        const binding: string | undefined = KeyBindingRegistry.getResolvedKeyBinding(this.editor, 'full-screen');
        return binding ? this.toHint(binding) : '';
    }

    /**
     * Returns the shortcut hint of the action that leaves full screen.
     *
     * Full screen is always left with the Escape key.
     *
     * @returns {string} The hint.
     */
    private getExitHint(): string {
        return 'Esc';
    }

    /**
     * Formats a key binding the way the toolbar shows a shortcut hint.
     *
     * @param {string} binding - The normalized key binding.
     * @returns {string} The hint text.
     */
    private toHint(binding: string): string {
        const tokens: string[] = binding.split('+');
        const display: string[] = tokens.map((token: string): string => {
            switch (token) {
            case 'meta': return '\u2318';
            case 'ctrl': return 'Ctrl';
            case 'alt': return 'Alt';
            case 'shift': return 'Shift';
            case 'tab': return 'Tab';
            default: return token.toUpperCase();
            }
        });
        return tokens.indexOf('meta') !== -1 ? display.join(' ') : display.join('+');
    }
}
