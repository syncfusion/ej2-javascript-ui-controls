import { RichTextEditorUI } from '../../richtexteditor-ui/richtexteditor-ui';
import { ResizeSettingsModel } from '../../richtexteditor-ui/model/resize-settings-model';
import { ResizeStartEventArgs, ResizingEventArgs, ResizeStopEventArgs } from '../../common/interface';
import { acquireFooter, releaseFooter } from '../../base/renderer/status-footer';
import { CLS_RTE_RES_HANDLE, CLS_RTE_RES_EAST, CLS_RTE_RES_WEST, CLS_RESIZE_ENABLED } from '../../base/classes';

const KEY_STEP: number = 10;
const KEY_STEP_LARGE: number = 50;
const DEFAULT_MIN_WIDTH: number = 200;
const DEFAULT_MIN_HEIGHT: number = 100;

type Axis = 'width' | 'height';

/**
 * Renders the resize handle and resizes the editor container.
 *
 * @hidden
 */
export class ResizeModule {
    private editor: RichTextEditorUI;
    private handle: HTMLElement | null = null;
    private startX: number = 0;
    private startY: number = 0;
    private startWidth: number = 0;
    private startHeight: number = 0;
    private startStyleWidth: string = '';
    private startStyleHeight: string = '';
    private pointerId: number = -1;
    private dragging: boolean = false;
    private keyResizing: boolean = false;

    private onPointerDown: (e: PointerEvent) => void = this.handlePointerDown.bind(this);
    private onPointerMove: (e: PointerEvent) => void = this.handlePointerMove.bind(this);
    private onPointerUp: (e: PointerEvent) => void = this.handlePointerUp.bind(this);
    private onPointerCancel: (e: PointerEvent) => void = this.handlePointerCancel.bind(this);
    private onKeyDown: (e: KeyboardEvent) => void = this.handleKeyDown.bind(this);
    private onKeyUp: (e: KeyboardEvent) => void = this.handleKeyUp.bind(this);

    constructor(editor: RichTextEditorUI) {
        this.editor = editor;
        this.refresh();
    }

    /**
     * Adds, updates or removes the handle to match `resizeSettings`.
     *
     * @returns {void}
     * @hidden
     */
    public refresh(): void {
        if (!this.editor.rootElement) {
            this.removeHandle();
            return;
        }
        if (!this.handle) {
            this.renderHandle();
        }
        this.updateHandle();
    }

    /**
     * Removes the handle and its listeners.
     *
     * @returns {void}
     * @hidden
     */
    public destroy(): void {
        this.removeHandle();
    }

    private renderHandle(): void {
        const handle: HTMLElement = this.editor.createElement('div', { className: CLS_RTE_RES_HANDLE });
        handle.setAttribute('role', 'separator');
        handle.setAttribute('tabindex', '0');
        handle.addEventListener('pointerdown', this.onPointerDown);
        handle.addEventListener('pointermove', this.onPointerMove);
        handle.addEventListener('pointerup', this.onPointerUp);
        handle.addEventListener('pointercancel', this.onPointerCancel);
        handle.addEventListener('keydown', this.onKeyDown);
        handle.addEventListener('keyup', this.onKeyUp);
        acquireFooter(this.editor).appendChild(handle);
        this.editor.element.classList.add(CLS_RESIZE_ENABLED);
        this.handle = handle;
    }

    private removeHandle(): void {
        if (!this.handle) {
            return;
        }
        this.handle.removeEventListener('pointerdown', this.onPointerDown);
        this.handle.removeEventListener('pointermove', this.onPointerMove);
        this.handle.removeEventListener('pointerup', this.onPointerUp);
        this.handle.removeEventListener('pointercancel', this.onPointerCancel);
        this.handle.removeEventListener('keydown', this.onKeyDown);
        this.handle.removeEventListener('keyup', this.onKeyUp);
        if (this.handle.parentNode) {
            this.handle.parentNode.removeChild(this.handle);
        }
        this.editor.element.classList.remove(CLS_RESIZE_ENABLED);
        releaseFooter(this.editor);
        this.handle = null;
        this.dragging = false;
        this.keyResizing = false;
    }

    private updateHandle(): void {
        const handle: HTMLElement = this.handle;
        const rtl: boolean = this.editor.enableRtl;
        const direction: string = this.direction();
        handle.classList.toggle(CLS_RTE_RES_EAST, !rtl);
        handle.classList.toggle(CLS_RTE_RES_WEST, rtl);
        handle.setAttribute('aria-label', this.editor.localeObj.getConstant('resizeHandle'));
        handle.setAttribute('aria-orientation', direction === 'horizontal' ? 'vertical' : 'horizontal');
        handle.style.cursor = direction === 'vertical' ? 'ns-resize' : direction === 'horizontal' ? 'ew-resize' : rtl ? 'nesw-resize' : 'nwse-resize';
        this.updateAria();
    }

    private updateAria(): void {
        const axis: Axis = this.direction() === 'horizontal' ? 'width' : 'height';
        const rect: DOMRect = this.editor.element.getBoundingClientRect();
        const max: number = this.bound(axis, 'max');
        this.handle.setAttribute('aria-valuenow', Math.round(axis === 'width' ? rect.width : rect.height).toString());
        this.handle.setAttribute('aria-valuemin', this.bound(axis, 'min').toString());
        if (isFinite(max)) {
            this.handle.setAttribute('aria-valuemax', max.toString());
        } else {
            this.handle.removeAttribute('aria-valuemax');
        }
    }

    private direction(): string {
        const settings: ResizeSettingsModel = this.editor.resizeSettings;
        return settings && settings.direction ? settings.direction : 'vertical';
    }

    private bound(axis: Axis, kind: 'min' | 'max'): number {
        const settings: ResizeSettingsModel = this.editor.resizeSettings;
        const key: string = kind + (axis === 'width' ? 'Width' : 'Height');
        const raw: number | string = settings ? (settings as unknown as { [key: string]: number | string })[key as string] : null;
        const parsed: number = typeof raw === 'number' ? raw : raw ? parseFloat(raw) : NaN;
        if (!isNaN(parsed)) {
            return parsed;
        }
        if (kind === 'max') {
            return Infinity;
        }
        return axis === 'width' ? DEFAULT_MIN_WIDTH : DEFAULT_MIN_HEIGHT;
    }

    private clamp(axis: Axis, value: number): number {
        return Math.min(Math.max(value, this.bound(axis, 'min')), this.bound(axis, 'max'));
    }

    private captureStart(): void {
        const rect: DOMRect = this.editor.element.getBoundingClientRect();
        this.startWidth = rect.width;
        this.startHeight = rect.height;
        this.startStyleWidth = this.editor.element.style.width;
        this.startStyleHeight = this.editor.element.style.height;
    }

    private canChange(axis: Axis): boolean {
        const direction: string = this.direction();
        return direction === 'both' || (axis === 'width' ? direction === 'horizontal' : direction === 'vertical');
    }

    private apply(width: number, height: number): void {
        const style: CSSStyleDeclaration = this.editor.element.style;
        if (this.canChange('width')) {
            style.width = this.clamp('width', width) + 'px';
        }
        if (this.canChange('height')) {
            style.height = this.clamp('height', height) + 'px';
        }
    }

    private raiseStart(): ResizeStartEventArgs {
        const rect: DOMRect = this.editor.element.getBoundingClientRect();
        const args: ResizeStartEventArgs = {
            element: this.editor.element,
            cancel: false,
            width: Math.round(rect.width),
            height: Math.round(rect.height)
        };
        this.editor.trigger('resizeStart', args);
        return args;
    }

    private raise(name: 'resizing' | 'resizeStop'): void {
        const rect: DOMRect = this.editor.element.getBoundingClientRect();
        const args: ResizingEventArgs | ResizeStopEventArgs = {
            element: this.editor.element,
            width: Math.round(rect.width),
            height: Math.round(rect.height),
            originalWidth: Math.round(this.startWidth),
            originalHeight: Math.round(this.startHeight)
        };
        this.editor.trigger(name, args);
    }

    private handlePointerDown(e: PointerEvent): void {
        if (e.button !== undefined && e.button !== 0) {
            return;
        }
        e.preventDefault();
        this.captureStart();
        if (this.raiseStart().cancel) {
            return;
        }
        this.startX = e.clientX;
        this.startY = e.clientY;
        this.pointerId = e.pointerId;
        this.dragging = true;
        this.handle.setPointerCapture(e.pointerId);
    }

    private handlePointerMove(e: PointerEvent): void {
        if (!this.dragging || e.pointerId !== this.pointerId) {
            return;
        }
        const dx: number = this.editor.enableRtl ? this.startX - e.clientX : e.clientX - this.startX;
        this.apply(this.startWidth + dx, this.startHeight + (e.clientY - this.startY));
        this.raise('resizing');
    }

    private handlePointerUp(e: PointerEvent): void {
        if (!this.dragging || e.pointerId !== this.pointerId) {
            return;
        }
        this.endDrag(e.pointerId);
        this.updateAria();
        this.raise('resizeStop');
    }

    private handlePointerCancel(e: PointerEvent): void {
        if (this.dragging && e.pointerId === this.pointerId) {
            this.endDrag(e.pointerId);
            this.restoreStart();
            this.raise('resizeStop');
        }
    }

    private endDrag(pointerId: number): void {
        this.dragging = false;
        if (this.handle.hasPointerCapture(pointerId)) {
            this.handle.releasePointerCapture(pointerId);
        }
    }

    private restoreStart(): void {
        this.editor.element.style.width = this.startStyleWidth;
        this.editor.element.style.height = this.startStyleHeight;
    }

    private handleKeyDown(e: KeyboardEvent): void {
        if (e.key === 'Escape' && this.dragging) {
            this.endDrag(this.pointerId);
            this.restoreStart();
            this.raise('resizeStop');
            return;
        }
        const step: number = e.shiftKey ? KEY_STEP_LARGE : KEY_STEP;
        const rtl: boolean = this.editor.enableRtl;
        let dx: number = 0;
        let dy: number = 0;
        switch (e.key) {
        case 'ArrowDown': dy = step; break;
        case 'ArrowUp': dy = -step; break;
        case 'ArrowRight': dx = rtl ? -step : step; break;
        case 'ArrowLeft': dx = rtl ? step : -step; break;
        default: return;
        }
        e.preventDefault();
        if ((dx !== 0 && !this.canChange('width')) || (dy !== 0 && !this.canChange('height'))) {
            return;
        }
        if (!this.keyResizing) {
            this.captureStart();
            if (this.raiseStart().cancel) {
                return;
            }
            this.keyResizing = true;
        }
        const rect: DOMRect = this.editor.element.getBoundingClientRect();
        this.apply(rect.width + dx, rect.height + dy);
        this.updateAria();
        this.raise('resizing');
    }

    private handleKeyUp(e: KeyboardEvent): void {
        if (this.keyResizing && e.key.indexOf('Arrow') === 0) {
            this.keyResizing = false;
            this.raise('resizeStop');
        }
    }
}
