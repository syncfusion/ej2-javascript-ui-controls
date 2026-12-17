/* eslint-disable @typescript-eslint/no-explicit-any */
import { createElement, L10n } from '@syncfusion/ej2-base';
import { Button } from '@syncfusion/ej2-buttons';
import { ItemModel, Toolbar } from '@syncfusion/ej2-navigations';
import { Tooltip } from '@syncfusion/ej2-popups';
import { FieldDataType, FormRenderer, FormSchema, UnifiedSchema } from '@syncfusion/ej2-form-renderer';
import {
    MobileDeviceIconSvg,
    TabletDeviceIconSvg,
    DesktopDeviceIconSvg
} from '../icons/component-icons';
import FormBuilder from '../../form-builder';

/** @private */
export interface PreviewPaneOwners {
    buttons: Button[];
    toolbars: Toolbar[];
    tooltips: Tooltip[];
    dialogs: any[];
    grids: any[];
    formRenderers: FormRenderer[];
    docListeners: Array<{
        target: EventTarget;
        event: string;
        handler: EventListener;
        opts?: AddEventListenerOptions | boolean;
    }>;
    timers: number[];
}

/** @private */
export interface PreviewPaneOptions {
    isOpen: boolean;
    onClose: () => void;
    schema?: UnifiedSchema | null;
    enableRtl?: boolean;
    formSchema: FormSchema;
    locale?: string;
    owners?: PreviewPaneOwners;
    /**
     * The owning `FormBuilder.toolboxItems` entries to forward to the
     * preview `FormRenderer` as its `customWidgetSettings`. Whatever the
     * builder received (`template` / `type` / `templateId`) is passed to
     * the renderer as-is so custom templates render identically in preview.
     */
    toolboxItems?: any[];
    formBuilder: FormBuilder;
    l10n?: L10n;
}

/** @private */
export type PreviewDeviceMode = 'desktop' | 'tablet' | 'mobile';

/**
 * Outer-frame height (in px) shared by mobile and tablet device frames
 * when sufficient preview space is available.
 *
 * @private
 */
const MAX_DEVICE_FRAME_HEIGHT: number = 532;

/**
 * Fields shared by both mobile and tablet geometry entries. Used by
 * `applyDeviceFrame` to read frame dimensions without depending on the
 * union type narrowing.
 *
 * @private
 */
type DeviceFrameCommon = {
    outer: number;
    viewport: number;
    sideBezel: number;
    topBezel: number;
    bottomBezel: number;
    radius: number;
};

/**
 * Exact pixel geometry for the mobile and tablet device frames. Desktop
 * mode does not render a frame. Values come from the spec delta
 * (openspec/changes/responsive-form-rendering-preview/specs/form-builder-preview/spec.md).
 *
 * @private
 */
const DEVICE_GEOMETRY: any = {
    mobile: {
        outer: 430,
        viewport: 390,
        sideBezel: 8,
        topBezel: 14,
        bottomBezel: 14,
        radius: 24,
        island: { width: 110, height: 8, topGap: 3 },
        homeIndicator: { width: 134, height: 4 }
    },
    tablet: {
        outer: 840,
        viewport: 818,
        sideBezel: 11,
        topBezel: 18,
        bottomBezel: 18,
        radius: 18,
        camera: { width: 80, height: 6, lens: 6, topGap: 6 },
        homeIndicator: { width: 0, height: 0 }
    }
};

/** @private */
export class PreviewPane {

    private host: HTMLElement;
    private options: PreviewPaneOptions;

    private mainEl: HTMLElement | null;
    private formAreaEl: HTMLElement | null;
    private formHostEl: HTMLElement | null;
    private closeButton: Button | null;
    private formRenderer: FormRenderer | null;
    private formKey: number;
    private formBuilder: FormBuilder;

    private deviceMode: PreviewDeviceMode;
    private deviceBtnEls: {
        mobile: HTMLButtonElement | null;
        tablet: HTMLButtonElement | null;
        desktop: HTMLButtonElement | null;
    };
    private deviceToolbar: Toolbar | null;
    private deviceTooltip: Tooltip | null;
    private deviceFrameEl: HTMLElement | null;
    private deviceViewportClipEl: HTMLElement | null;
    private deviceViewportEl: HTMLElement | null;
    private l10n: L10n | null;

    private currentFormName: string;

    private owners: PreviewPaneOwners;
    private localListeners: Array<{
        target: EventTarget;
        event: string;
        handler: EventListener;
        opts?: AddEventListenerOptions | boolean;
    }>;
    private isMounted: boolean;
    private isDestroyed: boolean;

    private handlers: {
        handleClose: () => void;
    };

    constructor(host: HTMLElement, options: PreviewPaneOptions) {
        this.host = host;
        this.options = options;
        this.mainEl = null;
        this.formBuilder = options.formBuilder;
        this.formAreaEl = null;
        this.formHostEl = null;
        this.closeButton = null;
        this.formRenderer = null;
        this.formKey = 0;

        this.currentFormName = (options.formSchema && options.formSchema.settings && options.formSchema.settings.name)
            ? String(options.formSchema.settings.name)
            : 'Untitled Form';

        this.owners = (options.owners) ? options.owners : {
            buttons: [],
            toolbars: [],
            tooltips: [],
            dialogs: [],
            grids: [],
            formRenderers: [],
            docListeners: [],
            timers: []
        };
        this.localListeners = [];
        this.isMounted = false;
        this.isDestroyed = false;

        this.deviceMode = 'desktop';
        this.deviceBtnEls = { mobile: null, tablet: null, desktop: null };
        this.deviceToolbar = null;
        this.deviceTooltip = null;
        this.deviceFrameEl = null;
        this.deviceViewportClipEl = null;
        this.deviceViewportEl = null;
        this.l10n = options.l10n || null;

        // eslint-disable-next-line @typescript-eslint/no-this-alias
        const self: PreviewPane = this;
        this.handlers = {
            handleClose: function (): void { self.close(); }
        };

        this.buildShell();
    }

    // eslint-disable-next-line jsdoc/require-param, valid-jsdoc
    /** @private */
    public render(options: PreviewPaneOptions): void {
        if (this.isDestroyed) {
            return;
        }
        this.options = options;
        if (options.formSchema) {
            this.currentFormName = (options.formSchema.settings && options.formSchema.settings.name)
                ? String(options.formSchema.settings.name)
                : 'Untitled Form';
        }
        this.updateDeviceSwitcherVisibility();
        this.applyVisibility();
        if (this.options.isOpen) {
            this.mountPreview();
            this.requestToolbarReposition();
        } else if (!this.options.isOpen) {
            this.unmountPreview();
        }
    }

    private requestToolbarReposition(): void {
        const fb: any = this.formBuilder;
        if (fb && typeof fb.repositionToolbar === 'function') {
            fb.repositionToolbar();
        }
    }

    // eslint-disable-next-line valid-jsdoc
    /** @private */
    public close(): void {
        if (this.isDestroyed) {
            return;
        }
        if (this.options.onClose) {
            this.options.onClose();
        }
    }

    /**
     * Programmatically sets a form field's value for user edits.
     *
     * @private
     * @param  {string} fieldName - The field's `name` (the schema property's `name`).
     * @param  {any} value - The new value to set.
     * @returns {void}
     */
    public setFieldValue(fieldName: string, value: any): void {
        if (this.formRenderer) {
            this.formRenderer.setFieldValue(fieldName, value);
        }
    }

    // eslint-disable-next-line jsdoc/require-param, valid-jsdoc
    /**
     * @private
     */
    public setFormData(data: Record<string, FieldDataType>): void {
        if (this.formRenderer) {
            this.formRenderer.setFormData(data);
        }
    }

    /**
     * Validates all fields in the preview form.
     *
     * @private
     * @returns {boolean} Whether the form is valid.
     */
    public validate(): boolean {
        return this.formRenderer ? this.formRenderer.validate() : false;
    }

    /**
     * Validates one field in the preview form.
     *
     * @private
     * @param  {string} fieldName - The field name to validate.
     * @returns {boolean} Whether the field is valid.
     */
    public validateField(fieldName: string): boolean {
        return this.formRenderer ? this.formRenderer.validateField(fieldName) : false;
    }

    // eslint-disable-next-line valid-jsdoc
    /** @private */
    public destroy(): void {
        if (this.isDestroyed) {
            return;
        }
        this.isDestroyed = true;
        this.unmountPreview();
        if (this.closeButton) {
            try {
                this.closeButton.destroy();
            } catch (err) {
                /* ignore */
            }
            this.removeFromOwners('buttons', this.closeButton);
            this.closeButton = null;
        }
        if (this.deviceTooltip) {
            try {
                this.deviceTooltip.destroy();
            } catch (err) {
                /* ignore */
            }
            this.removeFromOwners('tooltips', this.deviceTooltip);
            this.deviceTooltip = null;
        }
        if (this.deviceToolbar) {
            try {
                this.deviceToolbar.destroy();
            } catch (err) {
                /* ignore */
            }
            this.removeFromOwners('toolbars', this.deviceToolbar);
            this.deviceToolbar = null;
        }
        this.removeLocalListeners();
        if (this.mainEl && this.mainEl.parentNode === this.host) {
            this.host.removeChild(this.mainEl);
        }
        this.mainEl = null;
        this.formAreaEl = null;
        this.formHostEl = null;
    }

    // eslint-disable-next-line jsdoc/require-returns, valid-jsdoc
    /** @private */
    public getFormRenderer(): FormRenderer | null {
        return this.formRenderer;
    }

    // eslint-disable-next-line jsdoc/require-returns, valid-jsdoc
    /** @private */
    public getHostEl(): HTMLElement | null {
        return this.mainEl;
    }

    private buildShell(): void {
        const root: HTMLElement = createElement('main', {
            className: 'preview-main-section',
            attrs: {
                'role': 'dialog',
                'aria-modal': 'true'
            },
            styles: 'position: absolute; left: 0; width: 100%; display: none;'
        });

        // Header
        const header: HTMLElement = createElement('div', {
            className: 'main-header'
        });
        const left: HTMLElement = createElement('div', {
            className: 'left-section',
            styles: 'font-size: 14px;'
        });
        left.textContent = this.currentFormName;
        const center: HTMLElement = createElement('div', {
            className: 'center-section',
            styles: 'display: flex; align-items: center;'
        });
        const right: HTMLElement = createElement('div', {
            className: 'right-section'
        });
        const deviceSwitcher: HTMLElement = createElement('div', {
            id: 'preview-device-switcher-' + String(Date.now()),
            className: 'preview-device-switcher'
        });
        center.appendChild(deviceSwitcher);
        const closeButtonHost: HTMLButtonElement = createElement('button', {
            attrs: { type: 'button' }
        }) as HTMLButtonElement;
        right.appendChild(closeButtonHost);
        header.appendChild(left);
        header.appendChild(center);
        header.appendChild(right);

        // Content
        const content: HTMLElement = createElement('div', {
            className: 'preview-main-content',
            styles: 'width: 100%; position: relative; z-index: 9999; margin-top: 48px;'
        });
        const formArea: HTMLElement = createElement('div', {
            className: 'form-preview-area'
        });
        content.appendChild(formArea);

        // Set the preview area from the builder height so the device frame
        // can use the available space when the preview is mounted.
        const container: HTMLElement | null = this.getBuilderContainer();
        if (container) {
            formArea.style.height = Math.max(0, container.offsetHeight - 48) + 'px';
        }

        root.appendChild(header);
        root.appendChild(content);
        // Insert <main class="preview-main-section"> into the host
        // BEFORE the Editor-Toolbar so the DOM order matches the
        // React reference: canvas → preview → toolbar.
        const toolbarHost: HTMLElement | null = this.host.querySelector('#Editor-Tooltip');
        if (toolbarHost && toolbarHost.parentNode === this.host) {
            this.host.insertBefore(root, toolbarHost);
        } else {
            this.host.appendChild(root);
        }

        // Close button (EJ2 Button)
        const closeBtn: Button = new Button({
            enableRtl: this.options.enableRtl,
            cssClass: 'action-btn e-flat',
            content: this.localize('closePreview', 'Close Preview')
        });
        closeBtn.appendTo(closeButtonHost);
        closeBtn.element.onclick = (event: Event): void => {
            event.preventDefault();
            this.handlers.handleClose();
        };
        this.closeButton = closeBtn;
        this.owners.buttons.push(closeBtn);

        const mobileLabel: string = this.localize('mobileView', 'Mobile');
        const tabletLabel: string = this.localize('tabletView', 'Tablet');
        const desktopLabel: string = this.localize('desktopView', 'Desktop');
        const buttonDetails: Array<{
            mode: PreviewDeviceMode;
            label: string;
            icon: string;
            id: string;
        }> = [
            {
                mode: 'mobile',
                label: mobileLabel,
                icon: MobileDeviceIconSvg,
                id: deviceSwitcher.id + '-mobile'
            },
            {
                mode: 'tablet',
                label: tabletLabel,
                icon: TabletDeviceIconSvg,
                id: deviceSwitcher.id + '-tablet'
            },
            {
                mode: 'desktop',
                label: desktopLabel,
                icon: DesktopDeviceIconSvg,
                id: deviceSwitcher.id + '-desktop'
            }
        ];
        // eslint-disable-next-line @typescript-eslint/no-this-alias
        const self: PreviewPane = this;
        const deviceItems: ItemModel[] = buttonDetails.map(
            (details: { mode: PreviewDeviceMode; label: string; icon: string; id: string }): ItemModel => ({
                id: details.id,
                prefixIcon: 'e-icons',
                click: function (): void { self.setDeviceMode(details.mode); }
            })
        );
        const deviceToolbar: Toolbar = new Toolbar({
            enableRtl: this.options.enableRtl,
            height: 'auto',
            cssClass: 'preview-device-toolbar',
            items: deviceItems
        });
        deviceToolbar.appendTo(deviceSwitcher);
        deviceToolbar.element.setAttribute('role', 'toolbar');
        deviceToolbar.element.setAttribute(
            'aria-label',
            this.localize('previewDeviceSize', 'Preview device size')
        );
        this.deviceToolbar = deviceToolbar;
        this.owners.toolbars.push(deviceToolbar);

        for (let i: number = 0; i < buttonDetails.length; i++) {
            const details: {
                mode: PreviewDeviceMode;
                label: string;
                icon: string;
                id: string;
            } = buttonDetails[i as number];
            const button: HTMLButtonElement | null = deviceToolbar.element.querySelector(
                'button[id="' + details.id + '"]'
            ) as HTMLButtonElement | null;
            if (!button) {
                throw new Error('PreviewPane: device toolbar button was not rendered.');
            }
            button.innerHTML = details.icon;
            button.classList.add('preview-device-btn');
            button.setAttribute('aria-label', details.label);
            button.setAttribute('aria-pressed', 'false');
            button.setAttribute('title', details.label);
            this.deviceBtnEls[details.mode] = button;
        }

        this.deviceTooltip = new Tooltip({
            target: '#' + deviceToolbar.element.id + ' .preview-device-btn',
            position: 'BottomCenter'
        });
        this.deviceTooltip.appendTo(this.host);
        this.owners.tooltips.push(this.deviceTooltip);

        this.updateDeviceButtons();
        this.updateDeviceSwitcherVisibility();
        this.addTrackedListener(window, 'resize', (() => {
            this.updateDeviceSwitcherVisibility();
        }) as EventListener);

        this.mainEl = root;
        this.formAreaEl = formArea;
        this.formHostEl = formArea;
    }

    private localize(key: string, fallback: string): string {
        if (this.l10n) {
            const value: string = this.l10n.getConstant(key);
            if (value) {
                return value;
            }
        }
        return fallback;
    }

    private setDeviceMode(mode: PreviewDeviceMode): void {
        if (this.isDestroyed || this.deviceMode === mode) {
            return;
        }
        this.deviceMode = mode;
        this.updateDeviceButtons();
        this.applyDeviceFrame();
        this.applyPreviewWidth();
    }

    private updateDeviceSwitcherVisibility(): void {
        if (!this.deviceToolbar || !this.deviceToolbar.element.parentElement) {
            return;
        }
        const centerSection: HTMLElement | null =
            this.deviceToolbar.element.parentElement.parentElement as HTMLElement | null;
        if (centerSection) {
            const builderWidth: number = this.getBuilderContainer().getBoundingClientRect().width;
            centerSection.style.display = builderWidth > 0 && builderWidth <= 1024 ? 'none' : 'flex';
        }
    }

    private updateDeviceButtons(): void {
        const entries: Array<[PreviewDeviceMode, HTMLButtonElement | null]> = [
            ['mobile', this.deviceBtnEls.mobile],
            ['tablet', this.deviceBtnEls.tablet],
            ['desktop', this.deviceBtnEls.desktop]
        ];
        for (let i: number = 0; i < entries.length; i++) {
            const pair: [PreviewDeviceMode, HTMLButtonElement | null] = entries[i as number];
            const btn: HTMLButtonElement | null = pair[1];
            if (!btn) {
                continue;
            }
            const active: boolean = pair[0] === this.deviceMode;
            btn.setAttribute('aria-pressed', active ? 'true' : 'false');
            const toolbarItem: HTMLElement | null = btn.parentElement;
            if (active) {
                btn.classList.add('e-active');
                if (toolbarItem) {
                    toolbarItem.classList.add('e-toolbar-active');
                }
            } else {
                btn.classList.remove('e-active');
                if (toolbarItem) {
                    toolbarItem.classList.remove('e-toolbar-active');
                }
            }
        }
    }

    private applyDeviceFrame(): void {
        const formContainer: HTMLElement | null = this.getPreviewFormContainer();
        if (!formContainer || !this.formAreaEl) {
            return;
        }

        if (this.deviceMode === 'desktop') {
            if (this.deviceFrameEl && this.deviceFrameEl.parentNode === this.formAreaEl) {
                this.formAreaEl.removeChild(this.deviceFrameEl);
            }
            this.formAreaEl.style.removeProperty('overflow-y');
            this.deviceFrameEl = null;
            this.deviceViewportClipEl = null;
            this.deviceViewportEl = null;
            if (formContainer.parentNode !== this.formAreaEl) {
                this.formAreaEl.appendChild(formContainer);
            }
            return;
        }

        const common: DeviceFrameCommon =
            DEVICE_GEOMETRY[this.deviceMode as 'mobile' | 'tablet'];
        this.formAreaEl.style.overflowY = 'hidden';

        if (formContainer.parentNode === this.formAreaEl) {
            this.formAreaEl.removeChild(formContainer);
        }

        if (!this.deviceFrameEl) {
            this.deviceFrameEl = createElement('div', {
                className: 'preview-device-frame'
            });
            this.deviceViewportClipEl = createElement('div', {
                className: 'preview-device-viewport-clip'
            });
            this.deviceViewportEl = createElement('div', {
                className: 'preview-device-viewport'
            });
            this.deviceFrameEl.appendChild(this.deviceViewportClipEl);
            this.deviceViewportClipEl.appendChild(this.deviceViewportEl);
        }

        const frame: HTMLElement = this.deviceFrameEl;
        const viewportClip: HTMLElement = this.deviceViewportClipEl;
        const viewport: HTMLElement = this.deviceViewportEl;
        frame.classList.remove('preview-device-frame--mobile', 'preview-device-frame--tablet');
        frame.classList.add('preview-device-frame--' + this.deviceMode);
        frame.style.setProperty('--preview-device-frame-max-width', common.outer + 'px');
        frame.style.setProperty('--preview-device-frame-radius', common.radius + 'px');
        frame.style.setProperty('--preview-device-viewport-radius', Math.max(0, common.radius - 4) + 'px');
        frame.style.setProperty('--preview-device-top-bezel', common.topBezel + 'px');
        frame.style.setProperty('--preview-device-side-bezel', common.sideBezel + 'px');
        frame.style.setProperty('--preview-device-bottom-bezel', common.bottomBezel + 'px');
        this.updateDeviceViewportHeight();

        while (frame.firstChild) {
            frame.removeChild(frame.firstChild);
        }
        frame.appendChild(viewportClip);

        if (this.deviceMode === 'mobile') {
            const geom: any = DEVICE_GEOMETRY.mobile;
            const island: HTMLElement = createElement('div', {
                className: 'preview-device-island',
                attrs: { 'aria-hidden': 'true' }
            });
            island.style.setProperty('--preview-device-island-top', geom.island.topGap + 'px');
            island.style.setProperty('--preview-device-island-width', geom.island.width + 'px');
            island.style.setProperty('--preview-device-island-height', geom.island.height + 'px');
            frame.appendChild(island);

            const home: HTMLElement = createElement('div', {
                className: 'preview-device-home',
                attrs: { 'aria-hidden': 'true' }
            });
            home.style.setProperty(
                '--preview-device-home-bottom',
                Math.max(8, common.bottomBezel - 12) + 'px'
            );
            home.style.setProperty('--preview-device-home-width', geom.homeIndicator.width + 'px');
            home.style.setProperty('--preview-device-home-height', geom.homeIndicator.height + 'px');
            frame.appendChild(home);
        } else {
            const geom: any = DEVICE_GEOMETRY.tablet;
            const cam: HTMLElement = createElement('div', {
                className: 'preview-device-camera',
                attrs: { 'aria-hidden': 'true' }
            });
            cam.style.setProperty('--preview-device-camera-top', geom.camera.topGap + 'px');
            cam.style.setProperty('--preview-device-camera-width', geom.camera.width + 'px');
            cam.style.setProperty('--preview-device-camera-height', geom.camera.height + 'px');
            frame.appendChild(cam);
        }

        if (viewportClip.parentNode !== frame) {
            frame.appendChild(viewportClip);
        }
        if (viewport.parentNode !== viewportClip) {
            viewportClip.appendChild(viewport);
        }
        if (formContainer.parentNode !== viewport) {
            viewport.appendChild(formContainer);
        }
        if (frame.parentNode !== this.formAreaEl) {
            this.formAreaEl.appendChild(frame);
        }
    }

    private getPreviewFormContainer(): HTMLElement | null {
        if (!this.formAreaEl) {
            return null;
        }
        return this.formAreaEl.querySelector('.preview-form') as HTMLElement | null;
    }

    private resolvePreviewWidth(viewportPxOverride?: number): string {
        const authored: string = (this.options.formSchema && this.options.formSchema.settings && this.options.formSchema.settings.width)
            ? String(this.options.formSchema.settings.width)
            : '500px';
        if (this.deviceMode === 'desktop') {
            return authored;
        }
        if (this.deviceMode === 'tablet') {
            return '100%';
        }
        const common: DeviceFrameCommon =
            DEVICE_GEOMETRY[this.deviceMode as 'mobile' | 'tablet'];
        const viewportPx: number = (typeof viewportPxOverride === 'number' && viewportPxOverride > 0)
            ? viewportPxOverride
            : common.viewport;
        const trimmed: string = authored.trim();
        if (trimmed.endsWith('%')) {
            const pct: number = parseFloat(trimmed.slice(0, -1));
            if (!isNaN(pct)) {
                const resolved: number = Math.min(viewportPx, Math.max(0, (pct / 100) * viewportPx));
                return Math.floor(resolved) + 'px';
            }
            return viewportPx + 'px';
        }
        const px: number = parseFloat(trimmed);
        if (!isNaN(px)) {
            return Math.min(viewportPx, px) + 'px';
        }
        return viewportPx + 'px';
    }

    private applyPreviewWidth(): void {
        const formContainer: HTMLElement | null = this.getPreviewFormContainer();
        if (!formContainer) {
            return;
        }
        const measured: number = (this.deviceViewportClipEl) ? this.deviceViewportClipEl.clientWidth : 0;
        formContainer.style.maxWidth = this.resolvePreviewWidth(measured);
        if (!this.options.schema) {
            formContainer.style.minHeight = '200px';
        }
    }

    private applyVisibility(): void {
        if (!this.mainEl) {
            return;
        }
        this.mainEl.style.display = this.options.isOpen ? '' : 'none';
    }

    private mountPreview(): void {
        if (!this.mainEl || !this.formHostEl) {
            return;
        }
        this.isMounted = true;
        this.updatePreviewHeight();
        this.renderForm();
    }

    private unmountPreview(): void {
        if (!this.isMounted) {
            this.applyVisibility();
            return;
        }
        this.isMounted = false;
        this.destroyFormRenderer();
        if (this.formHostEl) {
            while (this.formHostEl.firstChild) {
                this.formHostEl.removeChild(this.formHostEl.firstChild);
            }
        }
        this.applyVisibility();
    }

    private renderForm(): void {
        if (!this.formHostEl) {
            return;
        }
        while (this.formHostEl.firstChild) {
            this.formHostEl.removeChild(this.formHostEl.firstChild);
        }
        const formContainer: HTMLElement = createElement('div', {
            attrs: {
                'role': 'region',
                'aria-label': this.currentFormName || 'Untitled Form'
            },
            className: 'preview-form',
            styles: (this.options.schema ? '' : 'min-height: 200px;')
        });
        formContainer.style.maxWidth = this.resolvePreviewWidth();
        this.formHostEl.appendChild(formContainer);
        if (this.deviceMode !== 'desktop') {
            this.applyDeviceFrame();
            this.applyPreviewWidth();
        }

        if (!this.options.schema) {
            const placeholder: HTMLElement = createElement('div', {
                styles: 'padding: 24px; color: #64748b; font-size: 14px;'
            });
            placeholder.textContent = 'Preview not available: schema not yet rendered.';
            formContainer.appendChild(placeholder);
            return;
        }

        this.formKey = this.formKey + 1;
        formContainer.id = 'preview-form-' + String(this.formKey);
        // eslint-disable-next-line @typescript-eslint/no-this-alias
        const self: PreviewPane = this;
        let renderer: FormRenderer | null = null;
        try {
            renderer = new FormRenderer({
                schema: this.options.schema as any,
                className: 'preview-form',
                locale: this.options.locale || 'en-US',
                enableRtl: !!(this.options as any).enableRtl,
                customWidgetSettings: (this.options.toolboxItems || []).map((entry: any) => ({
                    template: entry.template,
                    type: entry.type,
                    templateId: entry.templateId
                })),
                submit: () => self.handleSubmit()
            } as any);
        } catch (err) {
            console.error('PreviewPane: FormRenderer ctor failed', err);
            const errBox: HTMLElement = createElement('div', {
                styles: 'padding: 24px; color: #b91c1c; font-size: 14px;'
            });
            errBox.textContent = 'Preview render error (ctor): ' + (err && (err as any).message ? (err as any).message : String(err));
            formContainer.appendChild(errBox);
            return;
        }
        try {
            if (this.formBuilder.isReact && this.formBuilder.portals) {
                renderer.isReact = true;
                renderer.portals = this.formBuilder.portals;
            }
            renderer.root = this.formBuilder ? this.formBuilder : this;
            renderer.appendTo(formContainer);
            this.formRenderer = renderer;
            this.owners.formRenderers.push(renderer);
        } catch (err) {
            console.error('PreviewPane: FormRenderer.appendTo failed', err);
            const errBox: HTMLElement = createElement('div', {
                styles: 'padding: 24px; color: #b91c1c; font-size: 14px;'
            });
            errBox.textContent = 'Preview render error (appendTo): ' + (err && (err as any).message ? (err as any).message : String(err));
            formContainer.appendChild(errBox);
        }
    }

    private destroyFormRenderer(): void {
        if (this.formRenderer) {
            try {
                this.formRenderer.destroy();
            } catch (err) {
                /* ignore */
            }
            this.removeFromOwners('formRenderers', this.formRenderer);
            this.formRenderer = null;
        }
    }

    private handleSubmit(): void {
        // Intentionally left empty.
    }

    private getBuilderContainer(): HTMLElement {
        return (this.host.closest('.builder-container') as HTMLElement) || this.host;
    }

    private updateDeviceViewportHeight(): void {
        if (!this.deviceViewportEl || !this.formAreaEl || this.deviceMode === 'desktop') {
            return;
        }
        const common: DeviceFrameCommon =
            DEVICE_GEOMETRY[this.deviceMode as 'mobile' | 'tablet'];
        const viewportCap: number = Math.max(
            0,
            MAX_DEVICE_FRAME_HEIGHT - common.topBezel - common.bottomBezel - 2
        );
        const formAreaStyle: CSSStyleDeclaration = window.getComputedStyle(this.formAreaEl);
        const formAreaHeight: number = this.formAreaEl.clientHeight ||
            parseFloat(this.formAreaEl.style.height) || 0;
        const verticalPadding: number =
            (parseFloat(formAreaStyle.paddingTop) || 0) +
            (parseFloat(formAreaStyle.paddingBottom) || 0);
        const availableViewportHeight: number = Math.max(
            0,
            formAreaHeight - verticalPadding - 48 -
                common.topBezel - common.bottomBezel - 2
        );
        const viewportHeight: number = Math.min(viewportCap, availableViewportHeight);
        this.deviceViewportEl.style.setProperty('--preview-device-viewport-height', viewportHeight + 'px');
    }

    private updatePreviewHeight(): void {
        if (!this.isMounted) {
            return;
        }
        const target: HTMLElement | null =
            (this.mainEl && this.mainEl.querySelector('.form-preview-area')) as HTMLElement | null;
        if (!target) {
            return;
        }
        target.style.height = Math.max(0, this.getBuilderContainer().offsetHeight - 48) + 'px';
        this.updateDeviceViewportHeight();
    }

    private addTrackedListener(
        target: EventTarget,
        event: string,
        handler: EventListener,
        opts?: AddEventListenerOptions | boolean
    ): void {
        target.addEventListener(event, handler, opts);
        const entry: {
            target: EventTarget;
            event: string;
            handler: EventListener;
            opts?: AddEventListenerOptions | boolean;
        } = { target: target, event: event, handler: handler, opts: opts };
        this.localListeners.push(entry);
        if (this.owners.docListeners) {
            this.owners.docListeners.push(entry);
        }
    }

    private removeTrackedListener(
        target: EventTarget,
        event: string,
        handler: EventListener,
        opts?: AddEventListenerOptions | boolean
    ): void {
        try {
            target.removeEventListener(event, handler, opts);
        } catch (err) {
            /* ignore */
        }
        for (let i: number = this.localListeners.length - 1; i >= 0; i--) {
            const l: {
                target: EventTarget;
                event: string;
                handler: EventListener;
                opts?: AddEventListenerOptions | boolean;
            } = this.localListeners[i as number];
            if (l.target === target && l.event === event && l.handler === handler) {
                this.localListeners.splice(i, 1);
            }
        }
        if (this.owners.docListeners) {
            for (let i: number = this.owners.docListeners.length - 1; i >= 0; i--) {
                const l: {
                    target: EventTarget;
                    event: string;
                    handler: EventListener;
                    opts?: AddEventListenerOptions | boolean;
                } = this.owners.docListeners[i as number];
                if (l.target === target && l.event === event && l.handler === handler) {
                    this.owners.docListeners.splice(i, 1);
                }
            }
        }
    }

    private removeLocalListeners(): void {
        for (let i: number = this.localListeners.length - 1; i >= 0; i--) {
            const l: {
                target: EventTarget;
                event: string;
                handler: EventListener;
                opts?: AddEventListenerOptions | boolean;
            } = this.localListeners[i as number];
            try {
                l.target.removeEventListener(l.event, l.handler, l.opts);
            } catch (err) {
                /* ignore */
            }
        }
        this.localListeners = [];
    }

    private removeFromOwners(
        key: 'buttons' | 'toolbars' | 'tooltips' | 'dialogs' | 'grids' | 'formRenderers',
        instance: any
    ): void {
        if (!this.owners || !instance) {
            return;
        }
        const list: any[] = (this.owners as any)[key as string];
        if (!list) {
            return;
        }
        for (let i: number = list.length - 1; i >= 0; i--) {
            if (list[i as number] === instance) {
                list.splice(i, 1);
            }
        }
    }
}

export default PreviewPane;
