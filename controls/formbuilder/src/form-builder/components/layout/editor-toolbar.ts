/* eslint-disable @typescript-eslint/no-explicit-any */

import { createElement, L10n } from '@syncfusion/ej2-base';
import { ItemModel, Toolbar, ToolbarModel } from '@syncfusion/ej2-navigations';
import { Tooltip } from '@syncfusion/ej2-popups';
import { ToolbarOrientation, ToolbarPosition } from '../../model/design-toolbar-settings';
import { DropDownButton, ItemModel as DropDownItemModel } from '@syncfusion/ej2-splitbuttons';

/** @private */
export interface EditorPageNavigationItem {
    id: string;
    text: string;
}

/**
 * @private
 */
export interface EditorToolbarOptions {
    enablePreview: boolean;
    enableRtl: boolean;
    isDefaultSchema: boolean;
    showSplitView: boolean;
    isPreviewOpen: boolean;
    orientation: ToolbarOrientation;
    position: ToolbarPosition;
    isPageMode?: boolean;
    allPagesCollapsed?: boolean;
    pages?: EditorPageNavigationItem[];
    onNavigateToPage?: (pageId: string) => void;
    onToggleAllPages?: () => void;
    onCopySchema: () => void;
    onReset: () => void;
    onShowBuild: () => void;
    onShowJson: () => void;
    onShowPreview: () => void;
    onAddPage?: () => void;
    onUndo?: () => void;
    onRedo?: () => void;
    canUndo?: boolean;
    canRedo?: boolean;
    aiAssistanceInjected: boolean;
    aiAssistantSettings: unknown;
    aiAssistanceLabel: string;
    aiAssistantOpen: boolean;
    onToggleAiAssistant: () => void;
}

/**
 * @private
 */
export interface EditorToolbarOwners {
    toolbars: any[];
    tooltips: any[];
}

/**
 * Returns the positional modifier class for the given resolved position.
 *
 * @param {ToolbarPosition} position - The resolved toolbar position.
 * @returns {string} The positional modifier class name.
 * @private
 */
function getPositionClass(position: ToolbarPosition): string {
    switch (position) {
    case 'TopCenter':
        return 'editor-handle-position-top-center';
    case 'TopLeft':
        return 'editor-handle-position-top-left';
    case 'TopRight':
        return 'editor-handle-position-top-right';
    case 'BottomLeft':
        return 'editor-handle-position-bottom-left';
    case 'BottomRight':
        return 'editor-handle-position-bottom-right';
    default:
        return 'editor-handle-position-bottom-center';
    }
}

/**
 * @private
 */
export class EditorToolbar {
    private host: HTMLElement;
    private toolbarContainer: HTMLElement;
    private options: EditorToolbarOptions;
    private l10n: L10n;
    private toolbarInstance: Toolbar | null;
    private tooltipInstance: Tooltip | null;
    private pageNavigationDropDown: DropDownButton | null;
    private owners: EditorToolbarOwners | null;
    private undoButton: any;
    private redoButton: any;
    private canUndo: boolean;
    private canRedo: boolean;

    constructor(host: HTMLElement, options: EditorToolbarOptions, l10n: L10n, owners: EditorToolbarOwners | null) {
        this.host = host;
        this.options = options;
        this.l10n = l10n;
        this.owners = owners;
        this.toolbarInstance = null;
        this.tooltipInstance = null;
        this.pageNavigationDropDown = null;
        this.canUndo = !!options.canUndo;
        this.canRedo = !!options.canRedo;
        this.undoButton = null;
        this.redoButton = null;
        this.toolbarContainer = createElement('div', { attrs: { id: 'toolbar', class: 'e-formbuilder-toolbar' } });
        this.host.appendChild(this.toolbarContainer);
        this.render(options);
    }

    /* eslint-disable valid-jsdoc, jsdoc/require-param */
    /**
     * @private
     */
    public render(options: EditorToolbarOptions): void {
        this.options = options;
        this.canUndo = !!options.canUndo;
        this.canRedo = !!options.canRedo;
        this.ensureHostAttributes();
        this.destroyInstances();

        const items: ItemModel[] = [];
        if (options.aiAssistanceInjected) {
            items.push({
                prefixIcon: 'e-icons e-magic-wand',
                text: options.showSplitView || options.isPreviewOpen ? 'AI' : undefined,
                tooltipText: options.aiAssistanceLabel,
                disabled: options.aiAssistantSettings == null,
                cssClass: options.aiAssistantOpen ? 'e-toolbar-active' : '',
                click: options.onToggleAiAssistant
            });
            items.push({ type: 'Separator' } as ItemModel);
        }
        const isBuildMode: boolean = !options.showSplitView && !options.isPreviewOpen;
        if (isBuildMode) {
            items.push({
                prefixIcon: 'e-icons e-undo',
                tooltipText: this.l10n.getConstant('undo') || 'Undo',
                disabled: !this.canUndo,
                click: () => {
                    if (options.onUndo) {
                        options.onUndo();
                    }
                }
            });
            items.push({
                prefixIcon: 'e-icons e-redo',
                tooltipText: this.l10n.getConstant('redo') || 'Redo',
                disabled: !this.canRedo,
                click: () => {
                    if (options.onRedo) {
                        options.onRedo();
                    }
                }
            });
            items.push({ type: 'Separator' } as ItemModel);
            items.push({
                prefixIcon: 'e-icons e-copy',
                tooltipText: this.l10n.getConstant('copyCode') || 'Copy code',
                disabled: options.isDefaultSchema,
                click: options.onCopySchema
            });
            items.push({
                prefixIcon: 'e-icons e-trash',
                tooltipText: this.l10n.getConstant('resetForm') || 'Reset form',
                disabled: options.isDefaultSchema,
                click: options.onReset
            });
            items.push({ type: 'Separator' } as ItemModel);
        }

        if (isBuildMode) {
            items.push({
                prefixIcon: 'e-icons e-plus',
                tooltipText: this.l10n.getConstant('addPage') || 'Add page',
                click: options.onAddPage
            });
        }

        if (options.isPageMode && isBuildMode) {
            const collapseAll: boolean = !options.allPagesCollapsed;
            const pageNavigationHost: HTMLElement = createElement('div', {
                className: 'e-formbuilder-page-navigation'
            });
            const pageNavigationTooltip: string = this.l10n.getConstant('navigateToPage') || 'Go to page';
            pageNavigationHost.setAttribute('title', pageNavigationTooltip);
            pageNavigationHost.setAttribute('aria-label', pageNavigationTooltip);
            items.push({ template: pageNavigationHost, tooltipText: pageNavigationTooltip } as ItemModel);
            const pages: EditorPageNavigationItem[] = options.pages || [];
            const pageItems: DropDownItemModel[] = pages.map((page: EditorPageNavigationItem): DropDownItemModel => ({
                id: page.id,
                text: page.text
            }));
            this.pageNavigationDropDown = new DropDownButton({
                items: pageItems,
                iconCss: 'e-icons e-break-page',
                cssClass: 'e-caret-hide e-page-navigation-button',
                disabled: pages.length === 0,
                enableRtl: options.enableRtl,
                select: (args: any): void => {
                    if (args.item && args.item.id && options.onNavigateToPage) {
                        options.onNavigateToPage(args.item.id);
                    }
                }
            });
            items.push({
                prefixIcon: 'e-icons ' + (collapseAll ? 'e-collapse-2' : 'e-expand'),
                tooltipText: collapseAll
                    ? (this.l10n.getConstant('collapseAllPages') || 'Collapse all pages')
                    : (this.l10n.getConstant('expandAllPages') || 'Expand all pages'),
                click: options.onToggleAllPages
            });
            items.push({ type: 'Separator' } as ItemModel);
        }

        if (isBuildMode) {
            items.push({ type: 'Separator' } as ItemModel);
        }

        items.push({
            prefixIcon: 'e-icons e-edit',
            text: options.showSplitView || options.isPreviewOpen ? 'Build' : undefined,
            cssClass: !options.showSplitView && !options.isPreviewOpen ? 'e-toolbar-active' : '',
            tooltipText: this.l10n.getConstant('editForm') || 'Edit form',
            click: options.onShowBuild
        });
        items.push({
            prefixIcon: 'e-icons e-code-view',
            text: options.showSplitView || options.isPreviewOpen ? 'JSON' : undefined,
            cssClass: options.showSplitView && !options.isPreviewOpen ? 'e-toolbar-active' : '',
            tooltipText: this.l10n.getConstant('jsonview') || 'JSON view',
            click: options.onShowJson
        });

        if (options.enablePreview) {
            items.push({
                prefixIcon: 'e-icons e-eye',
                text: options.showSplitView || options.isPreviewOpen ? 'Preview' : undefined,
                cssClass: options.isPreviewOpen ? 'e-toolbar-active' : '',
                disabled: options.isDefaultSchema,
                tooltipText: this.l10n.getConstant('previewForm') || 'Preview form',
                click: options.onShowPreview
            });
        }

        const toolbarConfig: ToolbarModel = {
            enableRtl: this.options.enableRtl,
            items: items
        };
        if (this.options.orientation === 'Vertical') {
            toolbarConfig.overflowMode = 'MultiRow';
        }
        this.toolbarInstance = new Toolbar(toolbarConfig);
        this.toolbarInstance.appendTo(this.toolbarContainer);
        if (options.aiAssistanceInjected) {
            const buttons: NodeListOf<HTMLElement> = this.toolbarContainer.querySelectorAll('.e-toolbar-item .e-magic-wand');
            for (let index: number = 0; index < buttons.length; index++) {
                const button: HTMLElement = buttons[index as number].closest('button') as HTMLElement;
                if (button) {
                    button.setAttribute('aria-label', options.aiAssistanceLabel);
                }
            }
        }
        if (this.pageNavigationDropDown) {
            const pageNavigationHost: HTMLElement = this.toolbarContainer.querySelector('.e-formbuilder-page-navigation') as HTMLElement;
            if (pageNavigationHost) {
                this.pageNavigationDropDown.appendTo(pageNavigationHost);
                const pageNavigationButton: HTMLElement = pageNavigationHost.querySelector('button') as HTMLElement;
                if (pageNavigationButton) {
                    const pageNavigationTooltip: string = this.l10n.getConstant('navigateToPage') || 'Go to page';
                    pageNavigationButton.setAttribute('title', pageNavigationTooltip);
                    pageNavigationButton.setAttribute('aria-label', pageNavigationTooltip);
                }
            }
        }
        if (this.owners) {
            this.owners.toolbars.push(this.toolbarInstance);
        }

        this.undoButton = this.findToolbarItemByIcon('e-undo');
        this.redoButton = this.findToolbarItemByIcon('e-redo');

        this.tooltipInstance = new Tooltip({
            target: '#toolbar [title]',
            position: 'BottomCenter'
        });
        this.tooltipInstance.appendTo(this.host);
        if (this.owners) {
            this.owners.tooltips.push(this.tooltipInstance);
        }
    }

    private findToolbarItemByIcon(iconClass: string): any {
        if (!this.toolbarInstance) {
            return null;
        }
        const items: any[] = (this.toolbarInstance as any).items || [];
        for (let i: number = 0; i < items.length; i++) {
            const item: any = items[i as number];
            if (!item) { continue; }
            const prefixIcon: string = item.prefixIcon || '';
            if (prefixIcon.indexOf(iconClass) >= 0) {
                return item;
            }
        }
        return null;
    }

    private setToolbarButtonEnabledByIcon(iconClass: string, enabled: boolean): void {
        if (!this.toolbarContainer) {
            return;
        }
        const iconSpan: Element | null = this.toolbarContainer.querySelector('.e-icons.' + iconClass);
        if (!iconSpan) {
            return;
        }
        let el: HTMLElement | null = iconSpan.parentElement;
        while (el && el !== this.toolbarContainer && el.tagName !== 'BUTTON') {
            el = el.parentElement;
        }
        if (!el || el.tagName !== 'BUTTON') {
            return;
        }
        if (enabled) {
            el.removeAttribute('disabled');
            el.classList.remove('e-disabled');
        } else {
            el.setAttribute('disabled', 'disabled');
            el.classList.add('e-disabled');
        }
    }

    /**
     * @private
     */
    public updateUndoRedoButtonState(canUndo: boolean, canRedo: boolean): void {
        this.canUndo = !!canUndo;
        this.canRedo = !!canRedo;
        if (!this.toolbarInstance) {
            return;
        }
        if (this.undoButton) {
            if (this.canUndo) {
                delete this.undoButton.disabled;
            } else {
                this.undoButton.disabled = true;
            }
        }
        if (this.redoButton) {
            if (this.canRedo) {
                delete this.redoButton.disabled;
            } else {
                this.redoButton.disabled = true;
            }
        }
        this.setToolbarButtonEnabledByIcon('e-undo', this.canUndo);
        this.setToolbarButtonEnabledByIcon('e-redo', this.canRedo);
    }

    private ensureHostAttributes(): void {
        const existingClasses: string[] = Array.from(this.host.classList)
            .filter((className: string) => className !== 'editor-handle-center');
        this.host.className = 'editor-handle';
        for (let i: number = 0; i < existingClasses.length; i++) {
            this.host.classList.add(existingClasses[i as number]);
        }
        if (this.options.showSplitView || this.options.isPreviewOpen) {
            this.host.classList.add('editor-handle-center');
        }
        else {
            this.host.classList.remove('editor-handle-center');
        }
        this.applyOrientationClasses();
        this.host.setAttribute('role', 'toolbar');
        this.host.setAttribute('aria-label', 'Form Builder Actions');
        this.host.setAttribute('aria-orientation', this.options.orientation === 'Vertical' ? 'vertical' : 'horizontal');
        this.host.style.zIndex = this.options.isPreviewOpen || this.options.showSplitView ? '99999' : '999';
    }

    private applyOrientationClasses(): void {
        const stalePositionClasses: string[] = Array.from(this.host.classList)
            .filter((className: string) => className.indexOf('editor-handle-position-') === 0);
        for (let i: number = 0; i < stalePositionClasses.length; i++) {
            this.host.classList.remove(stalePositionClasses[i as number]);
        }
        this.host.classList.add(getPositionClass(this.options.position));
        if (this.options.orientation === 'Vertical') {
            this.host.classList.add('editor-handle-orientation-vertical');
        }
        else {
            this.host.classList.remove('editor-handle-orientation-vertical');
        }
    }

    private destroyInstances(): void {
        if (this.pageNavigationDropDown) {
            try {
                this.pageNavigationDropDown.destroy();
            } catch (e) {
                /* ignore */
            }
            this.pageNavigationDropDown = null;
        }
        this.undoButton = null;
        this.redoButton = null;
        if (this.tooltipInstance) {
            try {
                this.tooltipInstance.destroy();
            } catch (e) {
                /* ignore */
            }
            this.removeOwnerTooltip(this.tooltipInstance);
            this.tooltipInstance = null;
        }
        if (this.toolbarInstance) {
            try {
                this.toolbarInstance.destroy();
            } catch (e) {
                /* ignore */
            }
            this.removeOwnerToolbar(this.toolbarInstance);
            this.toolbarInstance = null;
        }
        while (this.toolbarContainer.firstChild) {
            this.toolbarContainer.removeChild(this.toolbarContainer.firstChild);
        }
    }

    private removeOwnerTooltip(instance: Tooltip): void {
        if (!this.owners) {
            return;
        }
        const index: number = this.owners.tooltips.indexOf(instance);
        if (index >= 0) {
            this.owners.tooltips.splice(index, 1);
        }
    }

    private removeOwnerToolbar(instance: Toolbar): void {
        if (!this.owners) {
            return;
        }
        const index: number = this.owners.toolbars.indexOf(instance);
        if (index >= 0) {
            this.owners.toolbars.splice(index, 1);
        }
    }

    /* eslint-disable valid-jsdoc */
    /**
     * @private
     */
    public destroy(): void {
        this.destroyInstances();
        if (this.toolbarContainer.parentNode === this.host) {
            this.host.removeChild(this.toolbarContainer);
        }
    }
}
