import { Component, INotifyPropertyChanged, NotifyPropertyChanges, Property, L10n, compile, select } from '@syncfusion/ej2-base';
import { PrimitiveBaseModel } from './base-model';
import { ExecutionStatus, RiskLevel, PRIMITIVE_STATUS_STRINGS } from './status';
import { setState, StateValue } from './dom';

/**
 * Context passed to every region template of a primitive.
 */
export interface PrimitiveTemplateContext {
    /**
     * The redacted public data of the region.
     */
    data: Object;
    /**
     * Read-only state flags of the primitive (for example `status` or `expanded`).
     */
    state: Object;
    /**
     * Bound actions (for example `retry`, `cancel`, `toggle`). Each raises the same cancelable event as the
     * built-in control.
     */
    actions: { [name: string]: Function };
}

interface RegionKey {
    name: string;
    host: HTMLElement;
    key: string;
}

interface RenderedRegion {
    key: string;
    host: HTMLElement;
    nodes: Node[];
}

/**
 * Base class of every AI primitive. It owns the root classes (`e-lib e-primitive-root e-<name>`, `cssClass`,
 * `e-rtl`), the `data-*` state attributes, localization (with the shared status and risk labels), region templates
 * and the polite or assertive live region. `destroy()` removes only what the base added.
 */
@NotifyPropertyChanges
export abstract class PrimitiveBase extends Component<HTMLElement> implements INotifyPropertyChanged {
    /**
     * Specifies one or more CSS classes (separated by spaces) added to the root element.
     * Changing it swaps the classes without re-rendering.
     *
     * @default ''
     */
    @Property('')
    public cssClass: string;

    /**
     * Localization of the primitive, created from `defaultLocale()` plus the shared status and risk labels.
     *
     * @hidden
     */
    protected l10n: L10n;

    private addedClasses: string[];
    private appliedCssClasses: string[];
    private stateAttributes: string[];
    private regions: RenderedRegion[];
    private regionKeys: RegionKey[];
    private liveRegion: HTMLElement;
    private lastAnnouncement: string;
    private announceSuffix: boolean;

    /**
     * Constructor of the primitive base.
     *
     * @param {PrimitiveBaseModel} options - The primitive model.
     * @param {string | HTMLElement} element - The element or selector to render the primitive on.
     * @private
     */
    public constructor(options?: PrimitiveBaseModel, element?: string | HTMLElement) {
        super(options, element);
    }

    /**
     * Returns the short component name used for the root class `e-<name>` and the `L10n` name (e.g. `toolcall`).
     *
     * @returns {string} The component name.
     */
    protected abstract getComponentName(): string;

    /**
     * Returns the default English strings of the primitive.
     *
     * @returns {Object} The default strings by key.
     */
    protected abstract defaultLocale(): { [key: string]: string };

    /**
     * Returns the module name, which is the component name.
     *
     * @returns {string} The module name.
     * @private
     */
    public getModuleName(): string {
        return this.getComponentName();
    }

    /**
     * Returns the persisted state.
     *
     * @returns {string} The persisted data.
     * @private
     */
    protected getPersistData(): string {
        return this.addOnPersist([]);
    }

    /**
     * Creates the localization and applies the root classes before the primitive renders.
     *
     * @returns {void}
     * @private
     */
    protected preRender(): void {
        this.addedClasses = [];
        this.appliedCssClasses = [];
        this.stateAttributes = [];
        this.regions = [];
        this.regionKeys = [];
        const strings: { [key: string]: string } = {};
        const own: { [key: string]: string } = this.defaultLocale() || {};
        for (const key of Object.keys(PRIMITIVE_STATUS_STRINGS)) {
            strings[key as string] = PRIMITIVE_STATUS_STRINGS[key as string];
        }
        for (const key of Object.keys(own)) {
            strings[key as string] = own[key as string];
        }
        this.l10n = new L10n(this.getComponentName(), strings, this.locale);
        this.applyRootClasses();
        this.createLiveRegion();
    }

    /**
     * Adds `e-lib e-primitive-root e-<name>`, the `cssClass` classes and, under `enableRtl`, `e-rtl` to the root.
     *
     * @returns {void}
     * @hidden
     */
    protected applyRootClasses(): void {
        this.addRootClasses(['e-lib', 'e-primitive-root', 'e-' + this.getComponentName()]);
        this.updateCssClass(this.cssClass);
        this.updateRtl();
    }

    /**
     * Writes state as lower-cased `data-*` attributes on the root; `null` removes an attribute.
     *
     * @param {Object} state - State values by name, e.g. `{ status: 'Running' }`.
     * @returns {void}
     * @hidden
     */
    protected setState(state: { [name: string]: StateValue }): void {
        for (const attribute of setState(this.element, state)) {
            if (this.stateAttributes.indexOf(attribute) === -1) {
                this.stateAttributes.push(attribute);
            }
        }
    }

    /**
     * Returns a localized string.
     *
     * @param {string} key - The string key.
     * @returns {string} The localized string.
     * @hidden
     */
    protected getLocaleString(key: string): string {
        return this.l10n.getConstant(key);
    }

    /**
     * Returns the localized label of a status (`status.<status>`).
     *
     * @param {ExecutionStatus} status - The status.
     * @returns {string} The label.
     * @hidden
     */
    protected getStatusLabel(status: ExecutionStatus): string {
        return this.getLocaleString('status.' + String(status).toLowerCase());
    }

    /**
     * Returns the localized label of a risk level (`risk.<level>`).
     *
     * @param {RiskLevel} risk - The risk level.
     * @returns {string} The label.
     * @hidden
     */
    protected getRiskLabel(risk: RiskLevel): string {
        return this.getLocaleString('risk.' + String(risk).toLowerCase());
    }

    /**
     * Renders a region. With a template, the template is compiled with the EJ2 template engine, called with
     * `context` and its nodes replace the content of `host`; React templates go through the EJ2 React template
     * lifecycle. Without a template, `fallback` renders the built-in content. Regions are keyed by host and template
     * name, so one template property can render into several hosts; each host gets its own template id
     * (`<templateName>`, then `<templateName>_1`, …).
     *
     * @param {HTMLElement} host - The region wrapper.
     * @param {string | Function} template - The template, or empty for the built-in rendering.
     * @param {PrimitiveTemplateContext} context - The `{ data, state, actions }` context.
     * @param {string} templateName - The template property name.
     * @param {Function} fallback - Renders the built-in content.
     * @returns {void}
     * @hidden
     */
    protected renderRegion(host: HTMLElement, template: string | Function, context: PrimitiveTemplateContext,
                           templateName: string, fallback: () => void): void {
        const key: string = this.getRegionKey(host, templateName);
        this.clearRegion(key);
        if (!template) {
            fallback();
            return;
        }
        while (host.firstChild) {
            host.removeChild(host.firstChild);
        }
        const templateFn: Function = this.compileTemplate(template);
        const result: NodeList = templateFn(context, this, key, this.element.id + key, false, undefined, host);
        const nodes: Node[] = result ? Array.prototype.slice.call(result) : [];
        for (const node of nodes) {
            host.appendChild(node);
        }
        this.regions.push({ key: key, host: host, nodes: nodes });
        this.renderReactTemplates();
    }

    /**
     * Clears every rendered region template.
     *
     * @returns {void}
     * @hidden
     */
    protected clearRegions(): void {
        const keys: string[] = (this.regions || []).map((region: RenderedRegion): string => region.key);
        for (const key of keys) {
            this.clearRegion(key);
        }
    }

    /**
     * Clears the rendered region templates whose host is inside a container and keeps the others.
     *
     * @param {HTMLElement} container - The container.
     * @returns {void}
     * @hidden
     */
    protected clearRegionsIn(container: HTMLElement): void {
        const inside: RenderedRegion[] = (this.regions || []).filter((region: RenderedRegion): boolean => container.contains(region.host));
        for (const region of inside.map((entry: RenderedRegion): string => entry.key)) {
            this.clearRegion(region);
        }
    }

    /**
     * Releases every region whose host is inside `root`: its template nodes are removed and its key is forgotten, so a
     * primitive that discards and rebuilds hosts does not keep the old ones alive.
     *
     * @param {HTMLElement} root - The element that is about to be discarded.
     * @returns {void}
     * @hidden
     */
    protected releaseRegions(root: HTMLElement): void {
        const entries: RegionKey[] = (this.regionKeys || []).filter((entry: RegionKey): boolean =>
            root === entry.host || root.contains(entry.host));
        for (const entry of entries) {
            this.clearRegion(entry.key);
            this.regionKeys.splice(this.regionKeys.indexOf(entry), 1);
        }
    }

    /**
     * Announces a message through the visually hidden live region (`.e-primitive-live`, `role="status"`), which
     * is created empty before the primitive renders so screen readers register it. Repeating the previous message
     * toggles a trailing zero-width space, so the identical text is announced again.
     *
     * @param {string} message - The message.
     * @param {boolean} assertive - `true` for an assertive announcement (failures), otherwise polite.
     * @returns {void}
     * @hidden
     */
    protected announce(message: string, assertive?: boolean): void {
        if (!this.liveRegion) {
            this.createLiveRegion();
        }
        this.announceSuffix = message === this.lastAnnouncement ? !this.announceSuffix : false;
        this.lastAnnouncement = message;
        this.liveRegion.setAttribute('aria-live', assertive ? 'assertive' : 'polite');
        this.liveRegion.textContent = message + (this.announceSuffix ? '\u200b' : '');
    }

    /**
     * Handles changes of the base properties (`cssClass`, `enableRtl`, `locale`). Derived primitives call it
     * from their own `onPropertyChanged`.
     *
     * @param {PrimitiveBaseModel} newProp - The new values.
     * @param {PrimitiveBaseModel} oldProp - The old values.
     * @returns {void}
     * @private
     */
    public onPropertyChanged(newProp: PrimitiveBaseModel, oldProp: PrimitiveBaseModel): void {
        for (const prop of Object.keys(newProp)) {
            switch (prop) {
            case 'cssClass':
                this.updateCssClass(newProp.cssClass);
                break;
            case 'enableRtl':
                this.updateRtl();
                break;
            case 'locale':
                this.l10n.setLocale(this.locale);
                break;
            }
        }
    }

    /**
     * Destroys the primitive: clears region templates, removes the live region, the `data-*` attributes and the
     * classes the base added. Classes the application added to the host are kept.
     *
     * @returns {void}
     */
    public destroy(): void {
        if (this.isDestroyed) {
            return;
        }
        this.clearRegions();
        if (this.liveRegion) {
            if (this.liveRegion.parentNode) {
                this.liveRegion.parentNode.removeChild(this.liveRegion);
            }
            this.liveRegion = null;
            this.lastAnnouncement = null;
        }
        for (const attribute of this.stateAttributes || []) {
            this.element.removeAttribute(attribute);
        }
        this.stateAttributes = [];
        this.updateCssClass('');
        for (const className of this.addedClasses || []) {
            this.element.classList.remove(className);
        }
        this.addedClasses = [];
        super.destroy();
    }

    private addRootClasses(classes: string[]): void {
        for (const className of classes) {
            if (!this.element.classList.contains(className)) {
                this.element.classList.add(className);
                this.addedClasses.push(className);
            }
        }
    }

    private updateCssClass(cssClass: string): void {
        for (const className of this.appliedCssClasses) {
            this.element.classList.remove(className);
        }
        this.appliedCssClasses = [];
        const classes: string[] = (cssClass || '').split(/\s+/).filter((name: string): boolean => !!name);
        for (const className of classes) {
            if (!this.element.classList.contains(className)) {
                this.element.classList.add(className);
                this.appliedCssClasses.push(className);
            }
        }
    }

    private updateRtl(): void {
        if (this.enableRtl) {
            this.addRootClasses(['e-rtl']);
        } else if (this.addedClasses.indexOf('e-rtl') !== -1) {
            this.element.classList.remove('e-rtl');
            this.addedClasses.splice(this.addedClasses.indexOf('e-rtl'), 1);
        }
    }

    private createLiveRegion(): void {
        this.liveRegion = this.createElement('span', { className: 'e-primitive-live', attrs: { role: 'status', 'aria-live': 'polite' } });
        this.element.appendChild(this.liveRegion);
        this.lastAnnouncement = null;
        this.announceSuffix = false;
    }

    private getRegionKey(host: HTMLElement, templateName: string): string {
        let count: number = 0;
        for (const entry of this.regionKeys) {
            if (entry.name === templateName) {
                if (entry.host === host) {
                    return entry.key;
                }
                count++;
            }
        }
        const key: string = count ? templateName + '_' + count : templateName;
        this.regionKeys.push({ name: templateName, host: host, key: key });
        return key;
    }

    private clearRegion(key: string): void {
        const kept: RenderedRegion[] = [];
        let found: boolean = false;
        for (const region of this.regions || []) {
            if (region.key !== key) {
                kept.push(region);
                continue;
            }
            found = true;
            for (const node of region.nodes) {
                if (node.parentNode === region.host) {
                    region.host.removeChild(node);
                }
            }
        }
        this.regions = kept;
        if (found && this.isReact) {
            this.clearTemplate([key]);
        }
    }

    private compileTemplate(template: string | Function): Function {
        if (typeof template === 'function') {
            return compile(template);
        }
        let content: string = template;
        try {
            const source: HTMLElement = select(template, document);
            if (source) {
                content = source.tagName === 'SCRIPT' ? source.textContent : source.outerHTML;
            }
        } catch (e) {
            content = template;
        }
        return compile(content);
    }
}
