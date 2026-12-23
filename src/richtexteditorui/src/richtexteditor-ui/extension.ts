/**
 * Extension lifecycle for one `RichTextEditorUI`.
 *
 * Owns everything the component does with its `extensions` property:
 *
 * - resolves the list (core, default preset, presets, built-in and custom
 *   extensions) and splits it into editor extensions, passed to `EditorCore`,
 *   and UI extensions, created by the component;
 * - opens and closes the module window in which editor extensions queue their
 *   UI modules (link, image, table, code block);
 * - creates and destroys UI extensions and the templates they render;
 * - destroys the extension modules stored in the component's module slots;
 * - reports the loaded extension names used by toolbar and slash-menu filtering.
 *
 * The component keeps the public `extensions` property, the module slots
 * (`linkModule`, `imageModule`, ...) and `getLoadedExtensionNames()`, and
 * delegates to this class.
 */

import { compile } from '@syncfusion/ej2-base';
import {
    ExtensionDefinition, ClipboardOptions, ClipboardContent, ClipboardTransformContext, inlineStylesExportExtension
} from '@syncfusion/ej2-headless-editor';
import { RichTextEditorUI } from './richtexteditor-ui';
import { beginModuleBinding, endModuleBinding, getDefaultExtensions } from '../extensions/define';
import { createCoreExtensions } from '../extensions/core/core';
import { resolveRequestedExtensions } from '../extensions/presets/resolve';
import { EditorExtension, EditorTemplateView, EditorUIExtensionContext, ResolvedExtension } from '../extensions/ui-extension';
import { EditorUIExtensionInstance, UIExtensionRecord, isUIExtension } from '../extensions/ui-extension';
import { EditorSidebar } from '../base/renderer/editor-sidebar';
import { SidebarPanel } from '../common/interface';
import * as events from '../common/constant';

interface SidebarPanelRequest {
    action: 'register' | 'open' | 'close' | 'remove' | 'update';
    panel?: SidebarPanel;
    panelId?: string;
}

interface SidebarModelChange {
    newProp?: {
        width?: unknown;
        height?: unknown;
        enableRtl?: unknown;
        toolbarSettings?: unknown;
        sidebarSettings?: unknown;
        locale?: unknown;
    };
}

/**
 * Template methods of the EJ2 `Component` that the template helper calls.
 * They are protected on `Component`; the Angular and React wrappers override them.
 */
interface TemplateHost {
    isReact: boolean;
    clearTemplate(templateNames: string[]): void;
    renderReactTemplates(): void;
}

/**
 * Resolves, creates and destroys the extensions of one editor.
 * @hidden
 */
export class ExtensionManager {
    private parent: RichTextEditorUI;

    private sidebar: EditorSidebar | null = null;
    /**
     * Resolved editor extensions passed to `EditorCore` by the last `render()`.
     * @hidden
     */
    public editorExtensions: ExtensionDefinition<Object>[] = null;

    /**
     * Resolved UI extensions of the last `render()`, in list order. A UI
     * extension whose `create` threw is removed.
     * @hidden
     */
    public uiExtensions: UIExtensionRecord[] = [];

    /**
     * UI extension instances created by the last `render()`, in creation order.
     */
    private uiInstances: EditorUIExtensionInstance[] = [];

    private clipboardOptions: ClipboardOptions | null = null;

    /**
     * Template property names used by UI extension templates, cleared on destroy.
     */
    private templateNames: string[] = [];

    /**
     * Counter that keeps UI extension template property names unique.
     */
    private templateCount: number = 0;

    constructor(parent: RichTextEditorUI) {
        this.parent = parent;
        this.parent.on(events.sidebarPanelRequest, this.onSidebarPanelRequest, this);
        this.parent.on(events.modelChanged, this.onParentModelChanged, this);
        this.parent.on(events.destroy, this.onParentDestroy, this);
    }

    /**
     * Returns the resolved `extensions` list: the always-on core followed by the
     * requested presets, extensions and custom extensions. Omitted or `[]`
     * resolves to the default preset. The list contains no extension-name
     * branch. It holds both editor and UI extensions.
     *
     * @returns {ResolvedExtension[]} Resolved extensions.
     * @hidden
     */
    public getResolvedExtensions(): ResolvedExtension[] {
        const extensions: EditorExtension[] = this.parent.extensions;
        const requested: EditorExtension[] = extensions && extensions.length ? extensions.slice() : getDefaultExtensions();
        const resolved: ResolvedExtension[] = (createCoreExtensions(this.parent) as ResolvedExtension[])
            .concat(resolveRequestedExtensions(this.parent, requested));
        if (resolved.some((item: ResolvedExtension): boolean => isUIExtension(item) && item.name === 'importExport')) {
            resolved.push(inlineStylesExportExtension as ResolvedExtension);
        }
        return resolved;
    }

    /**
     * Resolves the list and splits it into editor extensions and UI extensions.
     * Called once per render, before `EditorCore` is created.
     *
     * @returns {void}
     * @hidden
     */
    public resolve(): void {
        const resolved: ResolvedExtension[] = this.getResolvedExtensions();
        const editorExtensions: ExtensionDefinition<Object>[] = [];
        const uiExtensions: UIExtensionRecord[] = [];
        for (let i: number = 0; i < resolved.length; i++) {
            const item: ResolvedExtension = resolved[parseInt(i.toString(), 10)];
            if (isUIExtension(item)) {
                uiExtensions.push(item);
            } else {
                editorExtensions.push(item as ExtensionDefinition<Object>);
            }
        }
        this.editorExtensions = editorExtensions;
        this.uiExtensions = uiExtensions;
        this.clipboardOptions = this.composeClipboardOptions(uiExtensions);
    }

    /**
     * Gets the shared editor sidebar.
     * Creates it only when requested.
     *
     * @returns {EditorSidebar} The shared sidebar.
     * @hidden
     */
    public getSidebar(): EditorSidebar {
        if (!this.sidebar) {
            this.sidebar = new EditorSidebar(
                this.parent,
                this.parent.element.id + '_sidebar'
            );
        }

        return this.sidebar;
    }


    /**
     * Opens a sidebar panel.
     * Creates the sidebar only when a feature requests it.
     * Reuses the existing panel when it is already registered.
     *
     * @param {SidebarPanel} panel - Panel to display.
     * @returns {void}
     * @hidden
     */
    public openSidebarPanel(panel: SidebarPanel): void {
        if (!panel || !panel.id) {
            return;
        }

        const sidebar: EditorSidebar = this.getSidebar();
        const panelIds: string[] = sidebar.getPanelIds();

        if (panelIds.indexOf(panel.id) === -1) {
            sidebar.addPanel(panel);
        }

        sidebar.show(panel.id);
    }

    /**
     * Registers a sidebar panel without opening it.
     *
     * @param {SidebarPanel} panel - Panel to register.
     * @returns {void}
     * @hidden
     */
    public registerSidebarPanel(panel: SidebarPanel): void {
        if (!panel || !panel.id) {
            return;
        }
        const sidebar: EditorSidebar = this.getSidebar();
        if (sidebar.getPanelIds().indexOf(panel.id) === -1) {
            sidebar.addPanel(panel);
        }
    }

    /**
     * Closes the shared sidebar.
     *
     * @param {string} panelId - Panel that must be visible to close. Omit to close any panel.
     * @returns {void}
     * @hidden
     */
    public closeSidebarPanel(panelId?: string): void {
        if (this.sidebar) {
            this.sidebar.hide(panelId);
        }
    }

    /**
     * Removes a registered sidebar panel.
     *
     * @param {string} panelId - Panel identifier.
     * @returns {void}
     * @hidden
     */
    public removeSidebarPanel(panelId: string): void {
        if (this.sidebar) {
            this.sidebar.removePanel(panelId);
        }
    }

    /**
     * Destroys the shared sidebar instance.
     *
     * @returns {void}
     * @hidden
     */
    public destroySidebar(): void {
        if (this.sidebar) {
            this.sidebar.destroy();
            this.sidebar = null;
        }
    }

    private onSidebarPanelRequest(request: SidebarPanelRequest): void {
        if (!request) {
            return;
        }
        switch (request.action) {
        case 'register':
            this.registerSidebarPanel(request.panel);
            break;
        case 'open':
            this.openSidebarPanel(request.panel);
            break;
        case 'close':
            this.closeSidebarPanel(request.panelId);
            break;
        case 'remove':
            if (request.panelId) {
                this.removeSidebarPanel(request.panelId);
            }
            break;
        case 'update':
            if (request.panelId && this.sidebar) {
                this.sidebar.updatePanel(request.panelId);
            }
            break;
        }
    }

    private onParentDestroy(): void {
        this.parent.off(events.sidebarPanelRequest, this.onSidebarPanelRequest);
        this.parent.off(events.modelChanged, this.onParentModelChanged);
        this.parent.off(events.destroy, this.onParentDestroy);
        this.destroySidebar();
    }

    private onParentModelChanged(args: SidebarModelChange): void {
        if (!this.sidebar || !args || !args.newProp) {
            return;
        }
        const props: SidebarModelChange['newProp'] = args.newProp;
        if (Object.prototype.hasOwnProperty.call(props, 'locale')) {
            this.sidebar.updateLocale();
        }
        if (Object.prototype.hasOwnProperty.call(props, 'width') ||
            Object.prototype.hasOwnProperty.call(props, 'height') ||
            Object.prototype.hasOwnProperty.call(props, 'enableRtl') ||
            Object.prototype.hasOwnProperty.call(props, 'toolbarSettings') ||
            Object.prototype.hasOwnProperty.call(props, 'sidebarSettings')) {
            this.sidebar.refresh();
        }
    }
    /**
     * Returns the clipboard hooks contributed by the resolved UI extensions, or
     * `undefined` when none contributes (the headless default paste pipeline is kept).
     *
     * @returns {ClipboardOptions | undefined} Composed clipboard hooks.
     * @hidden
     */
    public getClipboardOptions(): ClipboardOptions | undefined {
        return this.clipboardOptions || undefined;
    }

    /**
     * Collects and chains the clipboard hooks of every UI extension that contributes them.
     *
     * @param {UIExtensionRecord[]} uiExtensions - Resolved UI extensions.
     * @returns {ClipboardOptions | null} Composed hooks.
     */
    private composeClipboardOptions(uiExtensions: UIExtensionRecord[]): ClipboardOptions | null {
        const contributions: ClipboardOptions[] = [];
        for (let i: number = 0; i < uiExtensions.length; i++) {
            const definition: UIExtensionRecord = uiExtensions[parseInt(i.toString(), 10)];
            if (typeof definition.config.clipboard !== 'function') {
                continue;
            }
            try {
                const options: ClipboardOptions | null = definition.config.clipboard(this.parent, definition.options);
                if (options) {
                    contributions.push(options);
                }
            } catch (error) {
                if (typeof console !== 'undefined' && console.error) {
                    console.error('RichTextEditorUI: UI extension "' + definition.name + '" failed to contribute clipboard hooks.', error);
                }
            }
        }
        if (!contributions.length) {
            return null;
        }
        if (contributions.length === 1) {
            return contributions[0];
        }
        return {
            transformHTML: (html: string, context: ClipboardTransformContext): string => {
                let result: string = html;
                for (let i: number = 0; i < contributions.length; i++) {
                    const hook: ClipboardOptions = contributions[parseInt(i.toString(), 10)];
                    if (hook.transformHTML) {
                        result = hook.transformHTML(result, context);
                    }
                }
                return result;
            },
            transformContent: (content: ClipboardContent, context: ClipboardTransformContext): ClipboardContent => {
                let result: ClipboardContent = content;
                for (let i: number = 0; i < contributions.length; i++) {
                    const hook: ClipboardOptions = contributions[parseInt(i.toString(), 10)];
                    if (hook.transformContent) {
                        result = hook.transformContent(result, context);
                    }
                }
                return result;
            }
        };
    }

    /**
     * Opens the module window. Editor extension plugins that run while
     * `EditorCore` compiles the extensions queue their UI modules.
     *
     * @returns {void}
     * @hidden
     */
    public beginModuleBinding(): void {
        beginModuleBinding(this.parent);
    }

    /**
     * Closes the module window: creates the queued editor extension modules,
     * then every UI extension, in list order. Called after `EditorCore`, the
     * toolbar and the quick toolbar exist.
     *
     * @returns {void}
     * @hidden
     */
    public endModuleBinding(): void {
        endModuleBinding(this.parent);
        this.createUIExtensions();
    }

    /**
     * Names of the loaded extensions: editor extensions, then UI extensions.
     *
     * @returns {string[]} Loaded extension names.
     * @hidden
     */
    public getLoadedNames(): string[] {
        const loaded: ResolvedExtension[] = (this.editorExtensions || [] as ResolvedExtension[]).concat(this.uiExtensions || []);
        const names: string[] = [];
        for (let i: number = 0; i < loaded.length; i++) {
            const item: ResolvedExtension = loaded[parseInt(i.toString(), 10)];
            const name: string = item && item.config ? item.config.name : '';
            if (name) {
                names.push(name);
            }
        }
        return names;
    }

    /**
     * Destroys every UI extension instance in reverse creation order, then
     * clears any template a UI extension left rendered. Called first in
     * `RichTextEditorUI.destroy()`, while the toolbar, the editor events and
     * `EditorCore` are still in place.
     *
     * @returns {void}
     * @hidden
     */
    public destroyUIExtensions(): void {
        for (let i: number = this.uiInstances.length - 1; i >= 0; i--) {
            const instance: EditorUIExtensionInstance = this.uiInstances[parseInt(i.toString(), 10)];
            try {
                if (instance && typeof instance.destroy === 'function') {
                    instance.destroy();
                }
            } catch (error) {
                if (typeof console !== 'undefined' && console.error) {
                    console.error('RichTextEditorUI: a UI extension failed to destroy.', error);
                }
            }
        }
        this.uiInstances = [];
        if (this.templateNames.length) {
            (this.parent as unknown as TemplateHost).clearTemplate(this.templateNames);
            this.templateNames = [];
        }
    }

    /**
     * Destroys the editor extension modules stored in the component's module
     * slots (link, image, table, code block, slash command) and clears the
     * slots. A missing module is allowed.
     *
     * @returns {void}
     * @hidden
     */
    public destroyModules(): void {
        const parent: RichTextEditorUI = this.parent;
        if (parent.linkModule) {
            parent.linkModule.destroy();
            parent.linkModule = null;
        }
        if (parent.imageModule) {
            parent.imageModule.destroy();
            parent.imageModule = null;
        }
        if (parent.videoModule) {
            parent.videoModule.destroy();
            parent.videoModule = null;
        }
        if (parent.audioModule) {
            parent.audioModule.destroy();
            parent.audioModule = null;
        }
        if (parent.tableModule) {
            parent.tableModule.destroy();
            parent.tableModule = null;
        }
        if (parent.codeBlockModule) {
            parent.codeBlockModule = null;
        }
        if (parent.slashCommandModule) {
            parent.slashCommandModule.destroy();
            parent.slashCommandModule = null;
        }
        if (parent.counterModule) {
            parent.counterModule.destroy();
            parent.counterModule = null;
        }
    }

    /**
     * Creates every UI extension in list order. A `create` that throws is
     * logged, skipped, and removed from the loaded names, so one feature cannot
     * stop the editor from rendering.
     *
     * @returns {void}
     */
    private createUIExtensions(): void {
        this.uiInstances = [];
        const created: UIExtensionRecord[] = [];
        for (let i: number = 0; i < this.uiExtensions.length; i++) {
            const definition: UIExtensionRecord = this.uiExtensions[parseInt(i.toString(), 10)];
            try {
                const context: EditorUIExtensionContext = this.createContext(definition.name);
                const instance: EditorUIExtensionInstance = definition.config.create(this.parent, context, definition.options);
                if (instance) {
                    this.uiInstances.push(instance);
                }
                created.push(definition);
            } catch (error) {
                if (typeof console !== 'undefined' && console.error) {
                    console.error('RichTextEditorUI: UI extension "' + definition.name + '" failed to create.', error);
                }
            }
        }
        this.uiExtensions = created;
    }

    /**
     * Builds the context passed to one UI extension's `create`.
     *
     * @param {string} name - UI extension name, used in template property names.
     * @returns {EditorUIExtensionContext} Context.
     */
    private createContext(name: string): EditorUIExtensionContext {
        return {
            renderTemplate: (template: string | Function | Object, data: Object, target: HTMLElement): EditorTemplateView => {
                return this.renderTemplate(name, template, data, target);
            }
        };
    }

    /**
     * Renders a UI extension template through the EJ2 template engine, so the
     * Angular, React and Vue wrappers render their own template types.
     *
     * @param {string} name - UI extension name.
     * @param {string | Function | Object} template - Template.
     * @param {Object} data - Template data.
     * @param {HTMLElement} target - Element that receives the nodes.
     * @returns {EditorTemplateView} The rendered view.
     */
    private renderTemplate(name: string, template: string | Function | Object, data: Object, target: HTMLElement): EditorTemplateView {
        const host: TemplateHost = this.parent as unknown as TemplateHost;
        const propName: string = 'uiExtension_' + name + '_' + this.templateCount++;
        this.templateNames.push(propName);
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const compiled: Function = compile(template as any);
        let nodes: Node[] = [];
        let destroyed: boolean = false;
        const clear: () => void = (): void => {
            host.clearTemplate([propName]);
            for (let i: number = 0; i < nodes.length; i++) {
                const node: Node = nodes[parseInt(i.toString(), 10)];
                if (node.parentNode) {
                    node.parentNode.removeChild(node);
                }
            }
            nodes = [];
        };
        const render: (value: Object) => void = (value: Object): void => {
            const result: ArrayLike<Node> = compiled(value, this.parent, propName) as ArrayLike<Node>;
            nodes = result ? Array.prototype.slice.call(result) : [];
            for (let i: number = 0; i < nodes.length; i++) {
                target.appendChild(nodes[parseInt(i.toString(), 10)]);
            }
            if (host.isReact) {
                host.renderReactTemplates();
            }
        };
        render(data);
        return {
            update: (value: Object): void => {
                if (destroyed) {
                    return;
                }
                clear();
                render(value);
            },
            destroy: (): void => {
                if (destroyed) {
                    return;
                }
                destroyed = true;
                clear();
                const index: number = this.templateNames.indexOf(propName);
                if (index !== -1) {
                    this.templateNames.splice(index, 1);
                }
            }
        };
    }
}
