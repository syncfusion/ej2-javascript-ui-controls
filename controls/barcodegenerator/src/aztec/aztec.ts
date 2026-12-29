import { Component, Property, L10n } from '@syncfusion/ej2-base';
import { INotifyPropertyChanged, Complex, Event, EmitType } from '@syncfusion/ej2-base';
import { RenderingMode, BarcodeExportType } from '../barcode/enum/enum';
import { DisplayTextModel } from '../barcode/primitives/displaytext-model';
import { MarginModel } from '../barcode/primitives/margin-model';
import { DisplayText } from '../barcode/primitives/displaytext';
import { Margin } from '../barcode/primitives/margin';
import { BarcodeRenderer } from '../barcode/rendering/renderer';
import { exportAsImage } from '../barcode/utility/barcode-util';
import { AztecGeneratorModel } from './aztec-model';
import { AztecSymbolForm } from './encoder/aztec-candidates';
import { encodeAztec, AztecEncodeResult } from './encoder/aztec-encoder';
import { AztecInvalidEventArgs, AztecInvalidReason, AztecRenderState } from './aztec-validator';
import { validateAztecInput, aztecLocaleKey } from './aztec-validator';
import { AztecCaption, AztecLayout, AZTEC_CANVAS_SCALE } from './rendering/aztec-renderer';
import { computeAztecLayout, drawAztec, measureAztecCaption } from './rendering/aztec-renderer';

// The repository's TypeScript lib predates ResizeObserver; this is the part of its API that is used.
declare class ResizeObserver {
    constructor(callback: () => void);
    public observe(target: Element): void;
    public disconnect(): void;
}

/**
 * Represents the Aztec barcode control
 * ```html
 * <div id='aztec'></div>
 * ```
 * ```typescript
 * let aztec: AztecGenerator = new AztecGenerator({ value: 'Syncfusion', width: '200px', height: '200px' });
 * aztec.appendTo('#aztec');
 * ```
 */
export class AztecGenerator extends Component<HTMLElement> implements INotifyPropertyChanged {

    /**
     * Defines the value of the Aztec barcode to be rendered.
     *
     * @default undefined
     */
    @Property(undefined)
    public value: string;

    /**
     * Defines the Aztec symbol form.
     * Auto - Chooses the smallest Compact or Full-range symbol. The layers value may restrict
     * selection to Compact or Full-range symbols.
     * Compact - Compact symbols only (1 to 4 layers).
     * Full - Full-range symbols only (1 to 32 layers).
     *
     * @default 'Auto'
     */
    @Property('Auto')
    public symbolForm: AztecSymbolForm;

    /**
     * Defines the number of data layers around the bullseye. Set 0 to choose it automatically.
     * Compact symbols have 1 to 4 layers and Full-range symbols 1 to 32.
     * With symbolForm set to Auto, a nonzero value of 1–4 restricts selection
     * to Compact symbols; 5–32 restricts it to Full-range symbols. The encoder
     * chooses the smallest fitting layer within the selected form.
     *
     * @default 0
     */
    @Property(0)
    public layers: number;

    /**
     * Defines the error correction as a percentage of the symbol, as a whole number from 5 to 95.
     * Three extra error correction codewords are always added, as ISO/IEC 24778 recommends.
     *
     * @default 23
     */
    @Property(23)
    public errorCorrectionPercentage: number;

    /**
     * Defines the width of the Aztec barcode.
     *
     * @default '100%'
     */
    @Property('100%')
    public width: string | number;

    /**
     * Defines the height of the Aztec barcode.
     *
     * @default '100%'
     */
    @Property('100%')
    public height: string | number;

    /**
     * Defines the rendering mode.
     * * SVG - Renders the symbol as SVG elements
     * * Canvas - Renders the symbol in a canvas
     *
     * @default 'SVG'
     */
    @Property('SVG')
    public mode: RenderingMode;

    /**
     * Defines the margin around the Aztec barcode.
     *
     * @default ''
     */
    @Complex<MarginModel>({}, Margin)
    public margin: MarginModel;

    /**
     * Defines the text properties for the Aztec barcode. Long text is shortened
     * with an ellipsis to fit the width.
     *
     * @default ''
     */
    @Complex<DisplayTextModel>({}, DisplayText)
    public displayText: DisplayTextModel;

    /**
     * Defines the color of the dark modules.
     *
     * @default 'black'
     */
    @Property('black')
    public foreColor: string;

    /**
     * Defines the background color of the Aztec barcode.
     *
     * @default 'white'
     */
    @Property('white')
    public backgroundColor: string;

    /**
     * Triggers when the value or a property is invalid or the value does not fit.
     * The arguments are of type AztecInvalidEventArgs.
     *
     * @event
     */
    @Event()
    public invalid: EmitType<AztecInvalidEventArgs>;

    /** @private */
    public localeObj: L10n;
    private defaultLocale: Object;
    private barcodeCanvas: HTMLElement;
    private matrix: Uint8Array;
    private symbolSize: number = 0;
    private renderState: AztecRenderState = 'Unrendered';
    private lastReason: AztecInvalidReason | null = null;
    private resizeObserver: ResizeObserver;
    private frameHandle: number = 0;
    private windowResizeHandler: () => void;
    private appliedAttributes: string[] = [];
    private lastWidth: number = -1;
    private lastHeight: number = -1;

    /**
     * Constructor for creating the widget
     *
     * @param {AztecGeneratorModel} options The Aztec generator model.
     * @param {HTMLElement | string} element The element.
     * @private
     * @hidden
     */
    constructor(options?: AztecGeneratorModel, element?: HTMLElement | string) {
        super(options, <HTMLElement | string>element);
    }

    /**
     * Returns the module name, used as the localization key.
     *
     * @returns {string} The module name.
     */
    public getModuleName(): string {
        return 'AztecGenerator';
    }

    /**
     * Gets the properties to be maintained in the persisted state.
     *
     * @returns {string} The persisted state.
     * @private
     */
    public getPersistData(): string {
        return this.addOnPersist(['loaded']);
    }

    /**
     * Destroys the Aztec barcode component.
     *
     * @returns {void}
     */
    public destroy(): void {
        this.notify('destroy', {});
        this.disconnectResize();
        this.clearAccessibility();
        this.removeRootElement();
        this.element.classList.remove('e-aztec');
        this.matrix = null;
        super.destroy();
    }

    /**
     * Exports the Aztec barcode as an image file.
     *
     * @param {string} fileName - Name of the file.
     * @param {BarcodeExportType} exportType - JPG or PNG.
     * @returns {void}
     */
    public exportImage(fileName: string, exportType: BarcodeExportType): void {
        if (this.renderState !== 'Valid' || !this.barcodeCanvas) { return; }
        exportAsImage(exportType, fileName, this.element, false, this);
    }

    /**
     * Exports the Aztec barcode as a Base64 image string.
     *
     * @param {BarcodeExportType} exportType - JPG or PNG.
     * @returns {Promise<string>} The Base64 string.
     */
    public exportAsBase64Image(exportType: BarcodeExportType): Promise<string> {
        if (this.renderState !== 'Valid' || !this.barcodeCanvas) { return Promise.resolve(''); }
        return exportAsImage(exportType, '', this.element, true, this).catch((): string => '');
    }

    protected preRender(): void {
        this.element.classList.add('e-aztec');
        this.defaultLocale = {
            ariaLabel: 'Aztec barcode',
            EmptyValue: 'Value is empty',
            InvalidValueType: 'Value type is invalid',
            InvalidSymbolForm: 'Symbol form is invalid',
            InvalidLayers: 'Layers are invalid or out of range',
            InvalidErrorCorrection: 'Error correction percentage is invalid',
            CapacityExceeded: 'Message is too large',
            CapacityExceededAll: 'Message is too large for any symbol',
            UnsupportedCharacters: 'Character encoding failed',
            InternalError: 'Encoding error occurred',
            InsufficientSize: 'Rendering area is too small'
        };
        this.setCulture();
    }

    private setCulture(): void {
        this.localeObj = new L10n(this.getModuleName(), this.defaultLocale, this.locale);
    }

    /**
     * Renders the control.
     *
     * @returns {void}
     * @private
     */
    public render(): void {
        this.notify('initial-load', {});
        this.trigger('load');
        this.notify('initial-end', {});
        this.element.style.display = 'block';
        this.applySize();
        this.observeResize();
        this.update(true);
        this.renderComplete();
    }

    /**
     * Called internally when a property changes.
     *
     * @param {AztecGeneratorModel} newProp - New values.
     * @param {AztecGeneratorModel} oldProp - Old values.
     * @returns {void}
     * @private
     */
    // eslint-disable-next-line @typescript-eslint/no-unused-vars -- why: the EJ2 Component contract requires this signature; oldProp is unused here
    public onPropertyChanged(newProp: AztecGeneratorModel, oldProp: AztecGeneratorModel): void {
        if (newProp.locale !== undefined) { this.setCulture(); }
        if (newProp.width !== undefined || newProp.height !== undefined) { this.applySize(); }
        const encodes: boolean = newProp.value !== undefined || newProp.symbolForm !== undefined ||
            newProp.layers !== undefined || newProp.errorCorrectionPercentage !== undefined;
        const semanticsOnly: boolean = newProp.locale !== undefined;
        const redraws: boolean = newProp.mode !== undefined || newProp.margin !== undefined || newProp.displayText !== undefined ||
            newProp.foreColor !== undefined || newProp.backgroundColor !== undefined || newProp.width !== undefined ||
            newProp.height !== undefined || newProp.enableRtl !== undefined;
        if (encodes) {
            this.update(true);
        } else if (redraws) {
            this.update(false);
        } else if (semanticsOnly) {
            this.applyAccessibility();
            // A locale change can alter an already reported message, never the symbol.
        }
    }

    private getElementSize(real: string | number): string {
        const value: string = real.toString();
        return (value.indexOf('px') > 0 || value.indexOf('%') > 0) ? value : value + 'px';
    }

    private applySize(): void {
        this.element.style.width = this.getElementSize(this.width || '100%');
        this.element.style.height = this.getElementSize(this.height || '100%');
    }

    // ---- state machine -------------------------------------------------------------------

    // Runs the cascade and draws. `encode` re-runs the encoder; otherwise the cached matrix is reused. Never throws.
    private update(encode: boolean): void {
        try {
            this.runCascade(encode);
        } catch (e) {
            this.fail('InternalError');
        }
    }

    private runCascade(encode: boolean): void {
        const hostWidth: number = this.element.clientWidth;
        const hostHeight: number = this.element.clientHeight;
        // C01-C09 do not depend on the rendering area, so they are reported even while it is hidden.
        if (encode || !this.matrix) {
            const input: AztecInvalidReason | null = validateAztecInput(this.value, this.symbolForm, this.layers,
                                                                        this.errorCorrectionPercentage);
            if (input !== null) { this.fail(input); return; }
            const result: AztecEncodeResult = encodeAztec(this.value, this.symbolForm, this.layers, this.errorCorrectionPercentage);
            if (!result.success) { this.fail(result.error as AztecInvalidReason); return; }
            this.matrix = result.matrix;
            this.symbolSize = result.size;
        }
        // C10: an area with no measurable size is Unrendered (no event); one that is measurable but too small is invalid.
        if (hostWidth <= 0 || hostHeight <= 0) {
            this.clearSymbol();
            this.renderState = 'Unrendered';
            this.lastReason = null;
            this.clearAccessibility();
            return;
        }
        const caption: AztecCaption | null = this.buildCaption();
        const layout: AztecLayout = computeAztecLayout({
            hostWidth, hostHeight, margin: this.margin, captionHeight: caption ? caption.reservedHeight : 0,
            captionOnTop: this.displayText.position === 'Top', symbolSize: this.symbolSize
        });
        if (layout.moduleSize < 1) { this.fail('InsufficientSize'); return; }
        this.lastWidth = hostWidth;
        this.lastHeight = hostHeight;
        this.draw(layout, caption, hostWidth, hostHeight);
        this.renderState = 'Valid';
        this.lastReason = null;
        this.applyAccessibility();
    }

    private buildCaption(): AztecCaption | null {
        const text: string = this.displayText.text || (this.value === undefined || this.value === null ? '' : String(this.value));
        const scale: number = this.mode === 'SVG' ? 1 : AZTEC_CANVAS_SCALE;
        return measureAztecCaption(text, this.displayText, this.foreColor, scale);
    }

    private draw(layout: AztecLayout, caption: AztecCaption | null, hostWidth: number, hostHeight: number): void {
        this.removeRootElement();
        const isSvg: boolean = this.mode === 'SVG';
        const scale: number = isSvg ? 1 : AZTEC_CANVAS_SCALE;
        const renderer: BarcodeRenderer = new BarcodeRenderer(this.element.id, isSvg);
        const root: HTMLElement = renderer.renderRootElement({
            id: this.element.id + 'content', height: hostHeight * scale, width: hostWidth * scale
        }, this.backgroundColor, hostWidth * scale, hostHeight * scale);
        // The graphic itself is decorative: the host element carries the semantics.
        root.setAttribute('aria-hidden', 'true');
        this.element.appendChild(root);
        this.barcodeCanvas = root;
        drawAztec({
            root, isSvg, matrix: this.matrix, size: this.symbolSize, layout, foreColor: this.foreColor,
            backgroundColor: this.backgroundColor, caption, displayText: this.displayText, margin: this.margin,
            hostWidth, enableRtl: this.enableRtl
        });
        if (!isSvg) {
            root.style.transform = 'scale(' + (2 / 3) + ')';
            root.style.transformOrigin = '0 0';
        }
    }

    // A rejected update removes the previously shown symbol and its semantics (AZT-BEH-024).
    private fail(reason: AztecInvalidReason): void {
        // A too-small area keeps the encoded matrix so that growing the area only needs a re-layout.
        if (reason !== 'InsufficientSize') {
            this.matrix = null;
            this.symbolSize = 0;
        }
        this.clearSymbol();
        this.clearAccessibility();
        this.renderState = 'Invalid';
        this.lastReason = reason;
        const key: string = aztecLocaleKey(reason, this.layers);
        const args: AztecInvalidEventArgs = { message: this.localeObj.getConstant(key), reason };
        this.trigger('invalid', args);
    }

    private clearSymbol(): void {
        this.removeRootElement();
    }

    private removeRootElement(): void {
        if (this.barcodeCanvas && this.barcodeCanvas.parentNode) {
            this.barcodeCanvas.parentNode.removeChild(this.barcodeCanvas);
        }
        this.barcodeCanvas = null;
    }

    // ---- resize --------------------------------------------------------------------------

    private observeResize(): void {
        this.disconnectResize();
        const scheduled: () => void = (): void => { this.scheduleResize(); };
        if (typeof ResizeObserver !== 'undefined') {
            this.resizeObserver = new ResizeObserver(scheduled);
            this.resizeObserver.observe(this.element);
        } else {
            // Fallback for browsers without ResizeObserver.
            this.windowResizeHandler = scheduled;
            window.addEventListener('resize', this.windowResizeHandler);
        }
    }

    private disconnectResize(): void {
        if (this.resizeObserver) {
            this.resizeObserver.disconnect();
            this.resizeObserver = null;
        }
        if (this.windowResizeHandler) {
            window.removeEventListener('resize', this.windowResizeHandler);
            this.windowResizeHandler = null;
        }
        if (this.frameHandle) {
            cancelAnimationFrame(this.frameHandle);
            this.frameHandle = 0;
        }
    }

    // Coalesces any number of resize notifications into one render on the next animation frame.
    private scheduleResize(): void {
        if (this.frameHandle || this.isDestroyed) { return; }
        this.frameHandle = requestAnimationFrame((): void => {
            this.frameHandle = 0;
            if (this.isDestroyed || !this.element) { return; }
            if (this.element.clientWidth === this.lastWidth && this.element.clientHeight === this.lastHeight &&
                this.renderState === 'Valid') { return; }
            // An input error (C01-C09) does not depend on the size, so a resize cannot fix it and must not
            // report it again. Leaving Unrendered is a full render (encode + layout); anything else reuses
            // the cached matrix and only re-lays out.
            if (this.renderState === 'Invalid' && this.lastReason !== 'InsufficientSize') { return; }
            this.update(this.renderState === 'Unrendered');
        });
    }

    // ---- accessibility -------------------------------------------------------------------

    // Default accessibility only: role="img" and a localized name that never contains the value.
    private applyAccessibility(): void {
        this.clearAccessibility();
        if (this.renderState !== 'Valid') { return; }
        this.setOwned('role', 'img');
        // A host-authored name is kept, never removed or overwritten.
        const authored: boolean = this.element.hasAttribute('aria-label') && this.appliedAttributes.indexOf('aria-label') < 0;
        if (!authored && !this.element.hasAttribute('aria-labelledby')) {
            this.setOwned('aria-label', this.localeObj.getConstant('ariaLabel'));
        }
    }

    private setOwned(name: string, value: string): void {
        this.element.setAttribute(name, value);
        if (this.appliedAttributes.indexOf(name) < 0) { this.appliedAttributes.push(name); }
    }

    // Removes only what the component set; attributes authored on the host are never touched.
    private clearAccessibility(): void {
        for (let i: number = 0; i < this.appliedAttributes.length; i++) {
            this.element.removeAttribute(this.appliedAttributes[parseInt(i.toString(), 10)]);
        }
        this.appliedAttributes = [];
    }
}
