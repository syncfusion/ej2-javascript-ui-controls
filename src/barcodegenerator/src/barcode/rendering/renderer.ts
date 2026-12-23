import { BarcodeCanvasRenderer } from './canvas-renderer';
import { IBarcodeRenderer } from './IRenderer';
import { BarcodeSVGRenderering } from './svg-renderer';

/**
 * Renderer
 */

/**
 * Renderer module is used to render basic barcode elements
 */

/** @private */
export class BarcodeRenderer {

    /**   @private  */
    public renderer: IBarcodeRenderer = null;
    public isSvgMode: boolean = null;
    constructor(name: string, isSvgMode: boolean) {
        this.isSvgMode = isSvgMode;
        this.renderer = isSvgMode ? new BarcodeSVGRenderering() : new BarcodeCanvasRenderer();

    }

    /**
     * Draw the root element for the barcode.\
     *
     * @returns {HTMLElement} Draw the barcode SVG .
     * @param {Object} attribute - Provide the canvas element .
     * @param {string} backGroundColor - Provide the canvas element .
     * @param {number} width - Provide the canvas element .
     * @param {number} height - Provide the canvas element .
     * @private
     */
    // eslint-disable-next-line
    public renderRootElement(attribute: Object, backGroundColor: string, width: number, height: number): HTMLElement {
        const canvasObj: HTMLElement = this.renderer.renderRootElement(attribute, backGroundColor, width, height) as HTMLCanvasElement;
        return canvasObj;
    }

    public expandRootElement(canvas: HTMLElement, width: number, height: number): void {
        const currentWidth: number = this.isSvgMode ? Number(canvas.getAttribute('width')) :
            (canvas as HTMLCanvasElement).width;
        const currentHeight: number = this.isSvgMode ? Number(canvas.getAttribute('height')) :
            (canvas as HTMLCanvasElement).height;
        const expandedWidth: number = Math.ceil(Math.max(currentWidth, width));
        const expandedHeight: number = Math.ceil(Math.max(currentHeight, height));
        if (expandedWidth === currentWidth && expandedHeight === currentHeight) {
            return;
        }
        if (this.isSvgMode) {
            canvas.setAttribute('width', expandedWidth.toString());
            canvas.setAttribute('height', expandedHeight.toString());
            return;
        }
        const surface: HTMLCanvasElement = canvas as HTMLCanvasElement;
        const context: CanvasRenderingContext2D = surface.getContext('2d');
        const transform: any = (context as any).getTransform ? (context as any).getTransform() : null;
        const backgroundColor: Uint8ClampedArray = context.getImageData(0, 0, 1, 1).data;
        const background: HTMLCanvasElement = document.createElement('canvas');
        background.width = surface.width;
        background.height = surface.height;
        background.getContext('2d').drawImage(surface, 0, 0);
        surface.width = expandedWidth;
        surface.height = expandedHeight;
        const expandedContext: CanvasRenderingContext2D = surface.getContext('2d');
        expandedContext.fillStyle = 'rgba(' + backgroundColor[0] + ',' + backgroundColor[1] + ',' +
            backgroundColor[2] + ',' + (backgroundColor[3] / 255) + ')';
        expandedContext.fillRect(0, 0, expandedWidth, expandedHeight);
        expandedContext.drawImage(background, 0, 0);
        if (transform) {
            expandedContext.setTransform(transform.a, transform.b, transform.c, transform.d, transform.e, transform.f);
        }
    }


    /**
     * Draw the rect for the barcode.\
     *
     * @returns {HTMLElement} Draw the barcode SVG .
     *  @param {Object} canvas - Provide the canvas element .
     *  @param {Object} attribute - Provide the canvas element .
     * @private
     */
    // eslint-disable-next-line
    public renderRectElement(canvas: HTMLCanvasElement, attribute: Object): HTMLElement {
        const canvasObj: HTMLElement = this.renderer.renderRect(canvas, attribute) as HTMLCanvasElement;
        return canvasObj;
    }

    /**
     * Draw the text for the barcode.\
     *
     * @returns {HTMLElement} Draw the barcode SVG .
     *  @param {Object} canvas - Provide the canvas element .
     *  @param {Object} attribute - Provide the canvas element .
     * @private
     */
    // eslint-disable-next-line
    public renderTextElement(canvas: HTMLCanvasElement, attribute: Object): HTMLElement {
        const canvasObj: HTMLElement = this.renderer.renderText(canvas, attribute) as HTMLCanvasElement;
        return canvasObj;
    }
}
