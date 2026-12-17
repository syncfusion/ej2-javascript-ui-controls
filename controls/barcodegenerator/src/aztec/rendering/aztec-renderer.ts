import { BarcodeRenderer } from '../../barcode/rendering/renderer';
import { BaseAttributes } from '../../barcode/rendering/canvas-interface';
import { DisplayTextModel } from '../../barcode/primitives/displaytext-model';
import { MarginModel } from '../../barcode/primitives/margin-model';
import { getBaseAttributes } from '../../barcode/utility/barcode-util';
import { createMeasureElements, measureText } from '../../barcode/utility/dom-util';
import { Size } from '../../barcode/primitives/size';

/**
 * Aztec layout and drawing (Technical Design 8).
 *
 * The matrix is a flat row-major array (1 = dark). Geometry is computed in CSS pixels; the canvas
 * mode multiplies every coordinate by 1.5 and the component scales the canvas back down.
 *
 * @private
 */

/** Canvas mode draws at this multiple of the CSS size for sharper output. @private */
export const AZTEC_CANVAS_SCALE: number = 1.5;

/** @private */
export interface AztecLayoutInput {
    hostWidth: number;
    hostHeight: number;
    margin: MarginModel;
    /** Height reserved for the caption, including its own margins (0 when hidden). */
    captionHeight: number;
    /** Reserve the caption above (true) or below (false) the symbol. */
    captionOnTop: boolean;
    /** Modules per side. */
    symbolSize: number;
}

/** @private */
export interface AztecLayout {
    /** Whole CSS pixels per module; 0 when the area cannot hold the symbol. */
    moduleSize: number;
    /** Symbol side in CSS pixels. */
    symbolPixels: number;
    /** Left edge of the symbol. */
    symbolX: number;
    /** Top edge of the symbol. */
    symbolY: number;
    availableWidth: number;
    availableHeight: number;
}

/**
 * Module size = floor(min(availableWidth, availableHeight) / symbolSize), where the available area
 * is the host minus margins and the caption. The symbol is centered in that area and never stretched.
 * There is no quiet zone (AZT-GEN-006).
 *
 * @param {AztecLayoutInput} input - The host size, margins, caption height and symbol size.
 * @returns {AztecLayout} The layout; moduleSize is 0 when fewer than one whole pixel per module fits.
 * @private
 */
export function computeAztecLayout(input: AztecLayoutInput): AztecLayout {
    const margin: MarginModel = input.margin;
    const availableWidth: number = Math.max(0, input.hostWidth - margin.left - margin.right);
    const availableHeight: number = Math.max(0, input.hostHeight - margin.top - margin.bottom - input.captionHeight);
    const moduleSize: number = Math.floor(Math.min(availableWidth, availableHeight) / input.symbolSize);
    const symbolPixels: number = moduleSize * input.symbolSize;
    const top: number = margin.top + (input.captionOnTop ? input.captionHeight : 0);
    return {
        moduleSize: moduleSize > 0 ? moduleSize : 0,
        symbolPixels: moduleSize > 0 ? symbolPixels : 0,
        symbolX: margin.left + (availableWidth - symbolPixels) / 2,
        symbolY: top + (availableHeight - symbolPixels) / 2,
        availableWidth,
        availableHeight
    };
}

/**
 * Run-length encodes the dark modules into SVG sub-paths: one rectangle per horizontal run.
 *
 * @param {Uint8Array} matrix - size * size modules, row-major, 1 = dark.
 * @param {number} size - Modules per side.
 * @param {number} module - Pixels per module.
 * @param {number} x - Left edge of the symbol.
 * @param {number} y - Top edge of the symbol.
 * @returns {string} The path data.
 * @private
 */
export function aztecPathData(matrix: Uint8Array, size: number, module: number, x: number, y: number): string {
    const parts: string[] = [];
    for (let row: number = 0; row < size; row++) {
        let column: number = 0;
        while (column < size) {
            if (matrix[(row * size) + column] !== 1) {
                column++;
                continue;
            }
            const start: number = column;
            while (column < size && matrix[(row * size) + column] === 1) { column++; }
            parts.push('M' + (x + (start * module)) + ' ' + (y + (row * module)) + 'h' + ((column - start) * module) + 'v' + module +
                'h-' + ((column - start) * module) + 'z');
        }
    }
    return parts.join('');
}

/** @private */
export interface AztecCaption {
    options: BaseAttributes;
    /** Height in CSS pixels including the caption margins. */
    reservedHeight: number;
}

/**
 * Measures the caption, or returns null when it is hidden or empty.
 *
 * @param {string} text - The caption text (displayText.text or the value).
 * @param {DisplayTextModel} displayText - The display text settings.
 * @param {string} color - The text color.
 * @param {number} scale - 1 for SVG, 1.5 for canvas.
 * @returns {AztecCaption | null} The measured caption.
 * @private
 */
export function measureAztecCaption(text: string, displayText: DisplayTextModel, color: string, scale: number): AztecCaption | null {
    if (!displayText.visibility || !text) { return null; }
    createMeasureElements();
    const options: BaseAttributes = getBaseAttributes(0, 0, 0, 0, color);
    options.string = text;
    options.fontStyle = displayText.font;
    options.stringSize = displayText.size;
    options.visibility = displayText.visibility;
    const size: Size = measureText(options);
    options.width = size.width * scale;
    options.height = size.height * scale;
    options.stringSize = displayText.size * scale;
    return { options, reservedHeight: size.height + displayText.margin.top + displayText.margin.bottom };
}

// Shortens the caption with an ellipsis when it is wider than the available width.
function fitCaption(options: BaseAttributes, maxWidth: number): void {
    if (options.width <= maxWidth) { return; }
    const full: string = options.string;
    let low: number = 0;
    let high: number = full.length;
    while (low < high) {
        const mid: number = Math.ceil((low + high) / 2);
        options.string = full.substring(0, mid) + '\u2026';
        if (measureText(options).width <= maxWidth) { low = mid; } else { high = mid - 1; }
    }
    options.string = low > 0 ? full.substring(0, low).replace(/\s+$/, '') + '\u2026' : '';
    options.width = options.string ? measureText(options).width : 0;
}

/** @private */
export interface AztecDrawInput {
    root: HTMLElement;
    isSvg: boolean;
    matrix: Uint8Array;
    size: number;
    layout: AztecLayout;
    foreColor: string;
    backgroundColor: string;
    caption: AztecCaption | null;
    displayText: DisplayTextModel;
    margin: MarginModel;
    hostWidth: number;
    enableRtl: boolean;
}

/**
 * Draws the symbol and caption into the root element.
 *
 * @param {AztecDrawInput} input - What to draw.
 * @returns {void}
 * @private
 */
export function drawAztec(input: AztecDrawInput): void {
    const scale: number = input.isSvg ? 1 : AZTEC_CANVAS_SCALE;
    const layout: AztecLayout = input.layout;
    const module: number = layout.moduleSize * scale;
    const x: number = layout.symbolX * scale;
    const y: number = layout.symbolY * scale;
    const side: number = layout.symbolPixels * scale;
    const renderer: BarcodeRenderer = new BarcodeRenderer(input.root.id, input.isSvg);
    renderer.renderRectElement(input.root as HTMLCanvasElement, getBaseAttributes(side, side, x, y, input.backgroundColor));
    if (input.isSvg) {
        const path: SVGPathElement = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        path.setAttribute('d', aztecPathData(input.matrix, input.size, module, x, y));
        path.setAttribute('fill', input.foreColor);
        path.setAttribute('shape-rendering', 'crispEdges');
        input.root.appendChild(path);
    } else {
        const ctx: CanvasRenderingContext2D = (input.root as HTMLCanvasElement).getContext('2d');
        ctx.fillStyle = input.foreColor;
        for (let row: number = 0; row < input.size; row++) {
            let column: number = 0;
            while (column < input.size) {
                if (input.matrix[(row * input.size) + column] !== 1) { column++; continue; }
                const start: number = column;
                while (column < input.size && input.matrix[(row * input.size) + column] === 1) { column++; }
                ctx.fillRect(x + (start * module), y + (row * module), (column - start) * module, module);
            }
        }
    }
    if (input.caption) { drawCaption(input, renderer, x, y, side, scale); }
}

function drawCaption(input: AztecDrawInput, renderer: BarcodeRenderer, x: number, y: number, side: number, scale: number): void {
    const options: BaseAttributes = input.caption.options;
    const textMargin: MarginModel = input.displayText.margin;
    fitCaption(options, (input.hostWidth - input.margin.left - input.margin.right - textMargin.left - textMargin.right) * scale);
    // In right-to-left layouts the caption alignment is mirrored; the symbol never is.
    let alignment: string = input.displayText.alignment;
    if (input.enableRtl && alignment !== 'Center') { alignment = alignment === 'Left' ? 'Right' : 'Left'; }
    if (alignment === 'Left') {
        options.x = x + (textMargin.left * scale);
    } else if (alignment === 'Right') {
        options.x = x + side - options.width - (textMargin.right * scale);
    } else {
        options.x = x + ((side - options.width) / 2);
    }
    options.x = Math.max(input.margin.left * scale, options.x);
    const baseline: number = options.height * 0.8;
    options.y = input.displayText.position === 'Top' ?
        y - (textMargin.bottom * scale) - options.height + baseline :
        y + side + (textMargin.top * scale) + baseline;
    if (options.string) { renderer.renderTextElement(input.root as HTMLCanvasElement, options); }
}
