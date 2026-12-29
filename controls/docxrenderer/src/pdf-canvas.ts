import {
    PdfGraphics, PdfPen, PdfBrush, PdfColor, PdfStandardFont, PdfFontFamily,
    PdfFontStyle, PdfBitmap, PdfPath, Size, PdfStringFormat,
    PdfFont, PdfTextAlignment,
    PdfTrueTypeFont, PdfDocument, PdfPageSettings, PdfMargins
} from '@syncfusion/ej2-pdf';
import { _TrueTypeReader, FontManager } from '@syncfusion/ej2-file-utils';
import { isNullOrUndefined } from '@syncfusion/ej2-base';
import { Page } from './page';
/**
 * Canvas-compatible surface that records Document Editor page draw ops onto PdfGraphics.
 *
 * @private
 */
export class PDFCanvasElement {
    /** Gets or sets the height of a canvas element on a document (layout pixels). */
    public height: number = 0;

    /** Gets or sets the width of a canvas element on a document (layout pixels). */
    public width: number = 0;

    public style: CSSStyleDeclaration = {} as any;

    private context: PDFCanvasRenderingContext2D;
    constructor(graphics?: PdfGraphics) {
        this.context = new PDFCanvasRenderingContext2D(graphics);
    }

    /**
     * Binds this canvas to a page's PdfGraphics target for the current export page.
     *
     * @param {PdfGraphics} graphics - Target PDF graphics.
     * @returns {void}
     */
    public setGraphics(graphics: PdfGraphics): void {
        this.context.setGraphics(graphics);
    }


    /**
     * Binds the owning PdfDocument so font/parse helpers can resolve document-scoped resources.
     *
     * @param {PdfDocument} document - Active PDF document for the current export.
     * @returns {void}
     */
    public setDocument(document: PdfDocument): void {
        this.context.setDocument(document);
    }

    /**
     * FontManager cache keys referenced via addFont during this export.
     *
     * @returns {string[]} Keys to pass to FontManager.removeFont after export.
     */
    public getUsedFontKeys(): string[] {
        return this.context.getUsedFontKeys();
    }

    /**
     * Clears tracked FontManager keys after removeFont cleanup.
     *
     * @returns {void}
     */
    public clearUsedFontKeys(): void {
        this.context.clearUsedFontKeys();
    }

    /**
     * @param {string} contextId - Specifies the type of context to create, 2d or webgl.
     * @param {CanvasRenderingContext2DSettings} options - Context creation options.
     * @private
     * @returns {PDFCanvasRenderingContext2D} - Returns the PDF canvas rendering context 2D.
     */
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    public getContext(contextId: '2d', options?: CanvasRenderingContext2DSettings): PDFCanvasRenderingContext2D {
        return this.context;
    }

    /**
     * @private
     * @returns {string} - Empty string; PDF content is written via PdfDocument.save.
     */
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    public toDataURL(type?: string, quality?: any): string {
        return '';
    }
}

/**
 * Maps CanvasRenderingContext2D-style calls used by Renderer onto PdfGraphics.
 *
 * Coordinates from Document Editor are layout pixels; values are converted to PDF points.
 *
 * @private
 */
export class PDFCanvasRenderingContext2D {
    private graphics: PdfGraphics;
    private pdfdocument: PdfDocument;
    /** FontManager keys added during export; removed in exportAsPdfBlob finally. */
    private usedFontKeys: string[] = [];
    private currentFillColor: PdfColor = { r: 0, g: 0, b: 0 };
    private currentStrokeColor: PdfColor = { r: 0, g: 0, b: 0 };
    private fontCache: { [key: string]: PdfTrueTypeFont | PdfStandardFont } = {};
    private penCache: { [key: string]: PdfPen } = {};
    private brushCache: { [key: string]: PdfBrush } = {};
    private bitmapCache: { [key: string]: PdfBitmap } = {};
    private currentFillBrush: PdfBrush = new PdfBrush(this.currentFillColor);
    private currentStrokePen: PdfPen = new PdfPen(this.currentStrokeColor, 1);
    private currentFont: PdfStandardFont | PdfTrueTypeFont = new PdfStandardFont(PdfFontFamily.helvetica, 11);
    private currentFontCss: string = '11pt Helvetica';
    private currentLineWidth: number = 1;
    private currentDash: number[] = [];
    private path: PdfPath;
    private pathStarted: boolean = false;
    private lastX: number = 0;
    private lastY: number = 0;
    private hasCurrentPoint: boolean = false;
    private scaleX: number = 1;
    private scaleY: number = 1;
    /** Canvas `letterSpacing` (for example "1.5pt"), set by the renderer before drawing a run. */
    public letterSpacing: string = '0pt';
    // Current transform [a, b, c, d, e, f] (pixels); only the path-building methods use it.
    private matrix: number[] = [1, 0, 0, 1, 0, 0];
    private stateStack: Array<{
        fillColor: PdfColor;
        strokeColor: PdfColor;
        fontCss: string;
        lineWidth: number;
        dash: number[];
        scaleX: number;
        scaleY: number;
        matrix: number[];
    }> = [];

    /** Tracks whether fillText used native PDF text APIs (for AC-TEXT-NATIVE tests). */
    public usedNativeText: boolean = false;
    /**
     * Offscreen 2D context used to measure layout (Calibri etc.) widths so PDF
     * placement can match exportAsPath / editor metrics instead of Helvetica spaces.
     */
    private layoutMeasureCtx: CanvasRenderingContext2D | null = null;
    private isRtlDirection: boolean = false;
    // Node.js only: layout measures words that carry spaces, and the PDF library leaves them out unless set.
    private measureFormat: PdfStringFormat;
    constructor(graphics?: PdfGraphics) {
        if (typeof document === 'undefined') {
            // Node.js has no canvas, so this context is the only text measurer. A browser keeps the default.
            this.measureFormat = new PdfStringFormat();
            this.measureFormat.measureTrailingSpaces = true;
        }
        if (graphics) {
            this.graphics = graphics;
        }
        this.path = new PdfPath();
    }

    public setGraphics(graphics: PdfGraphics): void {
        this.graphics = graphics;
        this.path = new PdfPath();
        this.pathStarted = false;
        this.hasCurrentPoint = false;
        this.usedNativeText = false;
        this.scaleX = 1;
        this.scaleY = 1;
        this.matrix = [1, 0, 0, 1, 0, 0];
        this.stateStack = [];
    }

    /**
     * Stores the active PdfDocument for use by parseFont and other document-scoped helpers.
     *
     * @param {PdfDocument} document - PdfDocument created by exportAsPdfBlob.
     * @returns {void}
     */
    public setDocument(document: PdfDocument): void {
        this.pdfdocument = document;
        this.fontCache = {};
        this.penCache = {};
        this.brushCache = {};
        this.bitmapCache = {};
    }
    /**
     * @returns {string[]} FontManager keys collected via addFont in this context.
     */
    public getUsedFontKeys(): string[] {
        return this.usedFontKeys.slice();
    }

    /**
     * @returns {void}
     */
    public clearUsedFontKeys(): void {
        this.usedFontKeys = [];
    }

    private trackFontKey(fontKey: string): void {
        if (!fontKey) {
            return;
        }
        if (this.usedFontKeys.indexOf(fontKey) === -1) {
            this.usedFontKeys.push(fontKey);
        }
    }

    /*

    /* eslint-disable @typescript-eslint/no-unused-vars */
    set globalAlpha(value: number) {
        // PdfGraphics transparency is not fully mirrored; no-op for export smoke.
    }
    set globalCompositeOperation(value: any) {
        // No-op
    }
    set direction(value: CanvasDirection) {
        // The renderer passes the right edge of a right-to-left run as x (canvas direction 'rtl').
        this.isRtlDirection = value === 'rtl';
    }
    set textAlign(value: CanvasTextAlign) {
        // Renderer positions text explicitly; default left alignment.
    }
    set textBaseline(value: CanvasTextBaseline) {
        // Document Editor uses alphabetic baseline; PDF drawString is top-left adjusted below.
    }
    /* eslint-enable @typescript-eslint/no-unused-vars */

    set fillStyle(value: string | CanvasGradient | CanvasPattern) {
        if (typeof value === 'string') {
            this.currentFillColor = this.parseColor(value);
            this.currentFillBrush = this.createBrush(this.currentFillColor);
        }
    }

    set strokeStyle(value: string | CanvasGradient | CanvasPattern) {
        if (typeof value === 'string') {
            this.currentStrokeColor = this.parseColor(value);
            this.currentStrokePen = this.createPen(this.currentStrokeColor, this.currentLineWidth);
        }
    }

    set font(value: string) {
        this.currentFontCss = value || this.currentFontCss;
        this.currentFont = this.parseFont(this.currentFontCss);
    }

    get font(): string {
        return this.currentFontCss;
    }

    set lineWidth(value: number) {
        this.currentLineWidth = value;
        this.currentStrokePen = this.createPen(this.currentStrokeColor, this.currentLineWidth);
    }

    set lineCap(value: number | CanvasLineCap) {
        // PdfPen line cap mapping omitted; default is acceptable for borders.
    }

    public drawImage(image: CanvasImageSource, sx: number, sy: number, sw?: number, sh?: number,
                     dx?: number, dy?: number, dw?: number, dh?: number): void {
        if (!this.graphics) {
            return;
        }
        try {
            let src: string = '';
            if ((image as HTMLImageElement).src) {
                src = (image as HTMLImageElement).src;
            } else if ((image as HTMLCanvasElement).toDataURL) {
                src = (image as HTMLCanvasElement).toDataURL();
            }
            if (!src) {
                return;
            }
            // Reuse one PdfBitmap per distinct image so it is decoded and embedded only once.
            let bitmap: PdfBitmap = this.bitmapCache[src as string];
            if (!bitmap) {
                const comma: number = src.indexOf(',');
                bitmap = new PdfBitmap(comma >= 0 ? src.substring(comma + 1) : src);
                this.bitmapCache[src as string] = bitmap;
            }
            // 9-arg form: sx,sy,sw,sh,dx,dy,dw,dh — else 5-arg sx,sy as dest with sw,sh size
            let destX: number;
            let destY: number;
            let destW: number;
            let destH: number;
            if (typeof dx === 'number' && typeof dy === 'number') {
                destX = dx;
                destY = dy;
                destW = typeof dw === 'number' ? dw : (sw as number);
                destH = typeof dh === 'number' ? dh : (sh as number);
            } else {
                destX = sx;
                destY = sy;
                destW = sw as number;
                destH = sh as number;
            }
            this.graphics.drawImage(bitmap, {
                x: this.toPoint(destX * this.scaleX),
                y: this.toPoint(destY * this.scaleY),
                width: this.toPoint(destW * this.scaleX),
                height: this.toPoint(destH * this.scaleY)
            });
        } catch (e) {
            // Skip undecodable images during export rather than failing the whole PDF.
        }
    }

    public beginPath(): void {
        this.path = new PdfPath();
        this.pathStarted = true;
        this.hasCurrentPoint = false;
    }

    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    public clip(fillRule?: CanvasFillRule): void {
        if (!this.graphics || !this.pathStarted) {
            return;
        }
        // Best-effort: clip to path bounds if a simple rect was last recorded — skip complex paths.
        try {
            this.graphics.save();
        } catch (e) {
            // ignore
        }
    }

    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    public fill(fillRule?: CanvasFillRule): void {
        if (!this.graphics || !this.pathStarted) {
            return;
        }
        try {
            this.graphics.drawPath(this.path, this.currentFillBrush);
        } catch (e) {
            // ignore path fill failures
        }
        this.pathStarted = false;
    }

    public stroke(): void {
        if (!this.graphics || !this.pathStarted) {
            return;
        }
        try {
            this.graphics.drawPath(this.path, this.currentStrokePen);
        } catch (e) {
            // ignore path stroke failures
        }
        this.pathStarted = false;
    }

    public closePath(): void {
        if (this.pathStarted) {
            this.path.closeFigure();
        }
    }

    private transformPoint(x: number, y: number): { x: number, y: number } {
        const m: number[] = this.matrix;
        return { x: this.toPoint(m[0] * x + m[2] * y + m[4]), y: this.toPoint(m[1] * x + m[3] * y + m[5]) };
    }

    public translate(x: number, y: number): void {
        const m: number[] = this.matrix;
        m[4] += m[0] * x + m[2] * y;
        m[5] += m[1] * x + m[3] * y;
    }

    public rotate(angle: number): void {
        const m: number[] = this.matrix;
        const cos: number = Math.cos(angle);
        const sin: number = Math.sin(angle);
        const a: number = m[0] * cos + m[2] * sin;
        const b: number = m[1] * cos + m[3] * sin;
        m[2] = m[2] * cos - m[0] * sin;
        m[3] = m[3] * cos - m[1] * sin;
        m[0] = a;
        m[1] = b;
    }

    public bezierCurveTo(x1: number, y1: number, x2: number, y2: number, x: number, y: number): void {
        const end: { x: number, y: number } = this.transformPoint(x, y);
        if (!this.hasCurrentPoint) {
            this.lastX = end.x;
            this.lastY = end.y;
            this.hasCurrentPoint = true;
        }
        this.path.addBezier({ x: this.lastX, y: this.lastY }, this.transformPoint(x1, y1), this.transformPoint(x2, y2), end);
        this.lastX = end.x;
        this.lastY = end.y;
        this.pathStarted = true;
    }

    public quadraticCurveTo(cpx: number, cpy: number, x: number, y: number): void {
        // Raise the quadratic to a cubic using the current point (kept in PDF points).
        const m: number[] = this.matrix;
        const det: number = m[0] * m[3] - m[1] * m[2];
        const sx: number = this.fromPoint(this.lastX);
        const sy: number = this.fromPoint(this.lastY);
        // Current point in local coordinates.
        const lx: number = det ? (m[3] * (sx - m[4]) - m[2] * (sy - m[5])) / det : sx;
        const ly: number = det ? (m[0] * (sy - m[5]) - m[1] * (sx - m[4])) / det : sy;
        this.bezierCurveTo(lx + 2 / 3 * (cpx - lx), ly + 2 / 3 * (cpy - ly),
                           x + 2 / 3 * (cpx - x), y + 2 / 3 * (cpy - y), x, y);
    }

    public arc(cx: number, cy: number, radius: number, startAngle: number, endAngle: number, counterclockwise?: boolean): void {
        const twoPi: number = Math.PI * 2;
        let sweep: number = endAngle - startAngle;
        if (counterclockwise) {
            if (sweep > 0) {
                sweep = sweep % twoPi - (sweep % twoPi === 0 ? 0 : twoPi);
            }
        } else if (sweep < 0) {
            sweep = sweep % twoPi + (sweep % twoPi === 0 ? 0 : twoPi);
        }
        if (Math.abs(sweep) > twoPi) {
            sweep = sweep > 0 ? twoPi : -twoPi;
        }
        const segments: number = Math.max(1, Math.ceil(Math.abs(sweep) / (Math.PI / 2)));
        const step: number = sweep / segments;
        const k: number = 4 / 3 * Math.tan(step / 4);
        let angle: number = startAngle;
        const start: { x: number, y: number } = this.transformPoint(cx + radius * Math.cos(angle), cy + radius * Math.sin(angle));
        if (this.hasCurrentPoint) {
            this.path.addLine({ x: this.lastX, y: this.lastY }, start);
        }
        this.lastX = start.x;
        this.lastY = start.y;
        this.hasCurrentPoint = true;
        for (let i: number = 0; i < segments; i++) {
            const cos0: number = Math.cos(angle);
            const sin0: number = Math.sin(angle);
            angle += step;
            const cos1: number = Math.cos(angle);
            const sin1: number = Math.sin(angle);
            this.bezierCurveTo(cx + radius * (cos0 - k * sin0), cy + radius * (sin0 + k * cos0),
                               cx + radius * (cos1 + k * sin1), cy + radius * (sin1 - k * cos1),
                               cx + radius * cos1, cy + radius * sin1);
        }
        this.pathStarted = true;
    }

    private fromPoint(point: number): number {
        return PDFCanvasRenderingContext2D.convertPointToPixel(point);
    }

    public lineTo(x: number, y: number): void {
        const target: { x: number, y: number } = this.transformPoint(x, y);
        const px: number = target.x;
        const py: number = target.y;
        if (this.hasCurrentPoint) {
            this.path.addLine({ x: this.lastX, y: this.lastY }, { x: px, y: py });
        } else {
            this.path.addLine({ x: px, y: py }, { x: px, y: py });
        }
        this.lastX = px;
        this.lastY = py;
        this.hasCurrentPoint = true;
        this.pathStarted = true;
    }

    public moveTo(x: number, y: number): void {
        const target: { x: number, y: number } = this.transformPoint(x, y);
        this.lastX = target.x;
        this.lastY = target.y;
        this.hasCurrentPoint = true;
        this.pathStarted = true;
    }

    public rect(x: number, y: number, w: number, h: number): void {
        const origin: { x: number, y: number } = this.transformPoint(x, y);
        this.path.addRectangle({
            x: origin.x,
            y: origin.y,
            width: this.toPoint(w * this.matrix[0]),
            height: this.toPoint(h * this.matrix[3])
        });
        this.pathStarted = true;
    }

    public setLineDash(segments: number[]): void {
        this.currentDash = segments ? segments.slice() : [];
        this.currentStrokePen = this.createPen(this.currentStrokeColor, this.currentLineWidth);
    }

    public clearRect(x: number, y: number, w: number, h: number): void {
        if (!this.graphics) {
            return;
        }
        const white: PdfBrush = new PdfBrush({ r: 255, g: 255, b: 255 });
        this.graphics.drawRectangle({
            x: this.toPoint(x * this.scaleX),
            y: this.toPoint(y * this.scaleY),
            width: this.toPoint(w * this.scaleX),
            height: this.toPoint(h * this.scaleY)
        }, white);
    }

    public fillRect(x: number, y: number, w: number, h: number): void {
        if (!this.graphics) {
            return;
        }
        this.graphics.drawRectangle({
            x: this.toPoint(x * this.scaleX),
            y: this.toPoint(y * this.scaleY),
            width: this.toPoint(w * this.scaleX),
            height: this.toPoint(h * this.scaleY)
        }, this.currentFillBrush);
    }

    public strokeRect(x: number, y: number, w: number, h: number): void {
        if (!this.graphics) {
            return;
        }
        this.graphics.drawRectangle({
            x: this.toPoint(x * this.scaleX),
            y: this.toPoint(y * this.scaleY),
            width: this.toPoint(w * this.scaleX),
            height: this.toPoint(h * this.scaleY)
        }, this.currentStrokePen);
    }

    public restore(): void {
        if (!this.graphics) {
            return;
        }
        try {
            this.graphics.restore();
        } catch (e) {
            // ignore
        }
        const state: {
            fillColor: PdfColor;
            strokeColor: PdfColor;
            fontCss: string;
            lineWidth: number;
            dash: number[];
            scaleX: number;
            scaleY: number;
            matrix: number[];
        } = this.stateStack.pop();
        if (state) {
            this.currentFillColor = state.fillColor;
            this.currentStrokeColor = state.strokeColor;
            this.currentFillBrush = this.createBrush(this.currentFillColor);
            this.currentLineWidth = state.lineWidth;
            this.currentDash = state.dash;
            this.currentStrokePen = this.createPen(this.currentStrokeColor, this.currentLineWidth);
            this.currentFontCss = state.fontCss;
            this.currentFont = this.parseFont(this.currentFontCss);
            this.scaleX = state.scaleX;
            this.scaleY = state.scaleY;
            this.matrix = state.matrix;
        }
    }

    public save(): void {
        if (!this.graphics) {
            return;
        }
        try {
            this.graphics.save();
        } catch (e) {
            // ignore
        }
        this.stateStack.push({
            fillColor: this.currentFillColor,
            strokeColor: this.currentStrokeColor,
            fontCss: this.currentFontCss,
            lineWidth: this.currentLineWidth,
            dash: this.currentDash.slice(),
            scaleX: this.scaleX,
            scaleY: this.scaleY,
            matrix: this.matrix.slice()
        });
    }

    public fillText(text: string, x: number, y: number, maxWidth?: number): void {
        this.drawCanvasText(text, x, y, maxWidth, true);
    }

    public measureText(text: string): TextMetrics {
        let width: number = 30;
        try {
            if (this.currentFont && text) {
                const size: Size = this.measureFormat ? this.currentFont.measureString(text, this.measureFormat)
                    : this.currentFont.measureString(text);
                // measureString returns points; canvas measureText expects CSS/layout pixels.
                width = PDFCanvasRenderingContext2D.convertPointToPixel(size.width);
            }
        } catch (e) {
            width = Math.max(30, (text ? text.length : 0) * (this.currentFont ? this.currentFont.size * 0.5 : 5));
        }
        return { width: width } as TextMetrics;
    }

    public strokeText(text: string, x: number, y: number, maxWidth?: number): void {
        this.drawCanvasText(text, x, y, maxWidth, false);
    }

    /**
     * Maps canvas fillText/strokeText onto PdfGraphics.drawString.
     *
     * HTML canvas maxWidth scales glyphs to fit; PdfGraphics treats bounds width as a
     * layout/clip limit and drops overflow (e.g. "hello" → "hell" when PDF standard
     * fonts measure wider than the editor layout width). Draw unclipped and optionally
     * apply horizontalScalingFactor so the full string is preserved.
     *
     * Leading spaces/tabs are advanced with layout (editor/CSS) metrics, then only the
     * visible tail is drawn. PDF standard-font space widths differ from Calibri layout,
     * so a single drawString("    hello") placed at the run origin shifts "hello" vs
     * exportAsPath / on-screen canvas.
     *
     * @param {string} text - Text to draw.
     * @param {number} x - Canvas X in layout pixels.
     * @param {number} y - Canvas alphabetic baseline Y in layout pixels.
     * @param {number | undefined} maxWidth - Optional canvas maxWidth (scale-to-fit).
     * @param {boolean} fill - true for fillText brush; false for strokeText pen.
     * @returns {void}
     */
    private drawCanvasText(text: string, x: number, y: number, maxWidth: number | undefined, fill: boolean): void {
        if (!this.graphics || this.isNullOrEmpty(text)) {
            return;
        }
        this.usedNativeText = true;
        // Geometric bullets (● ○ ■ □) are not in PDF base-14 fonts. Paint them
        // as shapes so the marker stays visible when no TTF face is embedded.
        if (fill && (this.drawCheckBoxShape(text, x, y) || this.drawBulletShape(text, x, y))) {
            return;
        }
        let drawText: string = this.remapBulletGlyphsForPdf(text, this.currentFont);
        let drawX: number = x;
        let drawMaxWidth: number | undefined = maxWidth;
        const fontToUse: PdfStandardFont | PdfTrueTypeFont = this.currentFont;
        let rtlBoxWidthPt: number = 0;

        // Match editor/path X: skip invisible leading WS using layout font widths, not Helvetica.
        const leadingWs: RegExpMatchArray = drawText.match(/^[ \t\u00a0\u1680\u2000-\u200a\u202f\u205f\u3000]+/);
        if (leadingWs) {
            const lead: string = leadingWs[0];
            if (lead.length >= drawText.length) {
                // Whitespace-only run: nothing visible to paint.
                return;
            }
            const leadWidthPx: number = this.measureLayoutWidth(lead);
            if (leadWidthPx > 0) {
                const scaleX: number = this.scaleX !== 0 ? this.scaleX : 1;
                // x is in the current user space (renderer divides by character scaleFactor).
                const leadAdvanceUser: number = leadWidthPx / scaleX;
                // For RTL, x is the right edge: the leading space sits at the right, so move left.
                drawX = this.isRtlDirection ? x - leadAdvanceUser : x + leadAdvanceUser;
                drawText = drawText.substring(lead.length);
                if (typeof maxWidth === 'number' && maxWidth > 0) {
                    drawMaxWidth = Math.max(0, maxWidth - leadAdvanceUser);
                }
            }
        }
        if (this.isRtlDirection) {
            // Canvas direction 'rtl' anchors the run at its right edge, while PdfGraphics.drawString
            // anchors at the left edge (it shapes and reorders Arabic itself). Move the origin left by the
            // run width, measured with the layout font and limited by maxWidth like canvas does.
            const scaleX: number = this.scaleX !== 0 ? this.scaleX : 1;
            // PdfGraphics resolves the string with a left-to-right base direction, so a trailing space
            // (visually at the left in RTL) is placed to the right of the Arabic glyphs and pushes the word
            // left, which shows as extra space between words. Draw the visible text only: the trailing
            // space is already accounted for by the layout, which advances the next run.
            const trailingWs: RegExpMatchArray = drawText.match(/[ \t\u00a0\u1680\u2000-\u200a\u202f\u205f\u3000]+$/);
            if (trailingWs) {
                const trailAdvanceUser: number = this.measureLayoutWidth(trailingWs[0]) / scaleX;
                drawText = drawText.substring(0, drawText.length - trailingWs[0].length);
                if (typeof drawMaxWidth === 'number' && drawMaxWidth > 0) {
                    drawMaxWidth = Math.max(0, drawMaxWidth - trailAdvanceUser);
                }
                if (drawText.length === 0) {
                    return;
                }
            }
            // The layout width comes from the browser's canvas font, which can differ from the PDF font
            // (Arabic falls back to another face). Anchor the right edge of the drawn glyphs instead of
            // guessing the left edge: draw into a box that ends at x, right aligned.
            let runWidth: number = this.measureLayoutWidth(drawText) / scaleX;
            if (typeof drawMaxWidth === 'number' && drawMaxWidth > 0) {
                runWidth = Math.min(runWidth, drawMaxWidth);
            }
            rtlBoxWidthPt = this.toPoint((runWidth * 2 + x) * this.scaleX) + 1000;
        }
        // Canvas alphabetic baseline → PDF drawString top-left: shift up by ascent (~0.8 * height).
        const ascent: number = fontToUse.height * 0.8;
        const px: number = this.toPoint(drawX * this.scaleX) - rtlBoxWidthPt;
        const py: number = this.toPoint(y * this.scaleY) - ascent;
        const format: PdfStringFormat = new PdfStringFormat();
        if (rtlBoxWidthPt > 0) {
            format.alignment = PdfTextAlignment.right;
        }
        // Layouter runs before horizontalScalingFactor. bounds.width > 0 clips/truncates
        // overflow (e.g. "hello" → "hell" when standard PDF fonts are wider than layout).
        // width 0 disables the width limit; noClip/lineLimit avoid residual clip drop.
        format.noClip = true;
        format.lineLimit = false;
        // Canvas letterSpacing ("1.5pt") adds space after every glyph; the PDF string format takes it in points.
        const spacingPt: number = parseFloat(this.letterSpacing) || 0;
        if (spacingPt !== 0) {
            format.characterSpacing = spacingPt;
        }
        // The renderer widens glyphs with ctx.scale (character scaling); PDF text needs the matching horizontal scaling.
        const glyphScale: number = this.scaleX > 0 ? this.scaleX : 1;
        if (glyphScale !== 1) {
            format.horizontalScalingFactor = glyphScale * 100;
        }
        try {
            let leftAnchoredX: number = NaN;
            if (typeof drawMaxWidth === 'number' && drawMaxWidth > 0) {
                const targetWidth: number = this.toPoint(drawMaxWidth * this.scaleX);
                let measuredWidth: number = 0;
                try {
                    // An explicit format is needed: without one Arabic is measured as complex script (about
                    // 1.7x wider than it is drawn), which would squeeze the text.
                    const plainWidth: number = fontToUse.measureString(drawText, new PdfStringFormat()).width;
                    measuredWidth = plainWidth * glyphScale + spacingPt * glyphScale * drawText.length;
                } catch (measureError) {
                    measuredWidth = 0;
                }
                if (measuredWidth > targetWidth && measuredWidth > 0) {
                    // Match canvas maxWidth: compress horizontally instead of dropping glyphs.
                    format.horizontalScalingFactor = (targetWidth / measuredWidth) * glyphScale * 100;
                    if (rtlBoxWidthPt > 0) {
                        // Right alignment is computed from the unscaled width, so place the scaled text by its left edge.
                        format.alignment = PdfTextAlignment.left;
                        leftAnchoredX = this.toPoint(drawX * this.scaleX) - targetWidth;
                    }
                }
            }
            const bounds: { x: number; y: number; width: number; height: number } = {
                x: isNaN(leftAnchoredX) ? px : leftAnchoredX,
                y: py,
                width: isNaN(leftAnchoredX) ? rtlBoxWidthPt : 0,
                height: 0
            };
            if (fill) {
                this.graphics.drawString(drawText, fontToUse, bounds, this.currentFillBrush, format);
            } else {
                this.graphics.drawString(drawText, fontToUse, bounds, this.currentStrokePen, format);
            }
        } catch (e) {
            // ignore text draw failures for unsupported glyphs
        }
    }


    /**
     * Paints a form-field check box (☐ ☑ ☒) as vector shapes, because these glyphs
     * are not available in the PDF base-14 fonts and would otherwise not render.
     *
     * @param {string} text - Run text; only a lone check box glyph is handled.
     * @param {number} x - Canvas X in layout pixels.
     * @param {number} y - Canvas alphabetic baseline Y in layout pixels.
     * @returns {boolean} true when the check box was drawn.
     */
    private drawCheckBoxShape(text: string, x: number, y: number): boolean {
        if (!this.graphics || !text || text.length !== 1) {
            return false;
        }
        const code: number = text.charCodeAt(0);
        if (code !== 9744 && code !== 9745 && code !== 9746) {
            return false;
        }
        const fontSize: number = this.currentFont && this.currentFont.size ? this.currentFont.size : 11;
        // Layout enlarges check box font by ~1.4; the visible box is roughly 0.55 of that size.
        const sizePt: number = fontSize * 0.55;
        const baselinePt: number = this.toPoint(y * this.scaleY);
        const leftPt: number = this.toPoint(x * this.scaleX) + fontSize * 0.1;
        const topPt: number = baselinePt - sizePt - fontSize * 0.12;
        const lineWidth: number = Math.max(0.6, sizePt * 0.08);
        try {
            const pen: PdfPen = new PdfPen(this.currentFillColor, lineWidth);
            this.graphics.drawRectangle({ x: leftPt, y: topPt, width: sizePt, height: sizePt }, pen);
            if (code !== 9744) {
                const markPen: PdfPen = new PdfPen(this.currentFillColor, Math.max(0.8, sizePt * 0.12));
                const mark: PdfPath = new PdfPath();
                if (code === 9746) {
                    mark.addLine({ x: leftPt, y: topPt }, { x: leftPt + sizePt, y: topPt + sizePt });
                    mark.addLine({ x: leftPt + sizePt, y: topPt }, { x: leftPt, y: topPt + sizePt });
                } else {
                    mark.addLine({ x: leftPt + sizePt * 0.15, y: topPt + sizePt * 0.55 },
                                 { x: leftPt + sizePt * 0.4, y: topPt + sizePt * 0.8 });
                    mark.addLine({ x: leftPt + sizePt * 0.4, y: topPt + sizePt * 0.8 },
                                 { x: leftPt + sizePt * 0.85, y: topPt + sizePt * 0.2 });
                }
                this.graphics.drawPath(mark, markPen);
            }
            return true;
        } catch (e) {
            return false;
        }
    }

    /**
     * Measures text width with the editor CSS font (e.g. Calibri) so leading whitespace
     * advances match layout/exportAsPath rather than PDF standard-font space metrics.
     *
     * @param {string} text - Text to measure.
     * @returns {number} Width in CSS/layout pixels.
     */
    private measureLayoutWidth(text: string): number {
        if (!text) {
            return 0;
        }
        try {
            if (typeof document !== 'undefined' && document.createElement) {
                if (!this.layoutMeasureCtx) {
                    const canvas: HTMLCanvasElement = document.createElement('canvas');
                    this.layoutMeasureCtx = canvas.getContext('2d');
                }
                if (this.layoutMeasureCtx) {
                    this.layoutMeasureCtx.font = this.currentFontCss;
                    const metrics: TextMetrics = this.layoutMeasureCtx.measureText(text);
                    if (metrics && typeof metrics.width === 'number' && metrics.width > 0) {
                        return metrics.width;
                    }
                }
            }
        } catch (e) {
            // fall through to PDF font metrics
        }
        try {
            if (this.currentFont) {
                const size: Size = this.measureFormat ? this.currentFont.measureString(text, this.measureFormat)
                    : this.currentFont.measureString(text);
                return PDFCanvasRenderingContext2D.convertPointToPixel(size.width);
            }
        } catch (e2) {
            // ignore
        }
        return 0;
    }

    public scale(x: number, y: number): void {
        this.scaleX *= x;
        this.scaleY *= y;
        this.matrix[0] *= x;
        this.matrix[1] *= x;
        this.matrix[2] *= y;
        this.matrix[3] *= y;
        // Apply scale only via logical multipliers. Calling graphics.scaleTransform here
        // would double-apply when draw* methods also multiply by scaleX/scaleY.
    }

    private toPoint(pixel: number): number {
        return PDFCanvasRenderingContext2D.convertPixelToPoint(pixel);
    }

    private createBrush(color: PdfColor): PdfBrush {
        const key: string = color.r + ',' + color.g + ',' + color.b + (color.isTransparent ? 't' : '');
        let brush: PdfBrush = this.brushCache[key as string];
        if (!brush) {
            brush = new PdfBrush(color);
            this.brushCache[key as string] = brush;
        }
        return brush;
    }

    private createPen(color: PdfColor, widthPx: number): PdfPen {
        const key: string = color.r + ',' + color.g + ',' + color.b + (color.isTransparent ? 't' : '') + '|' +
            widthPx * this.scaleX + '|' + (this.currentDash ? this.currentDash.join(',') : '');
        let cached: PdfPen = this.penCache[key as string];
        if (!cached) {
            cached = this.buildPen(color, widthPx);
            this.penCache[key as string] = cached;
        }
        return cached;
    }

    private buildPen(color: PdfColor, widthPx: number): PdfPen {
        const pen: PdfPen = new PdfPen(color, Math.max(PDFCanvasRenderingContext2D.convertPixelToPoint(widthPx * this.scaleX), 0.1));
        if (this.currentDash && this.currentDash.length > 0) {
            try {
                pen.dashPattern = this.currentDash.map((d: number) => PDFCanvasRenderingContext2D.convertPixelToPoint(d));
            } catch (e) {
                // ignore dash assignment
            }
        }
        return pen;
    }

    private parseColor(value: string): PdfColor {
        if (!value) {
            return { r: 0, g: 0, b: 0 };
        }
        const v: string = value.trim().toLowerCase();
        if (v === 'transparent' || v === 'rgba(0, 0, 0, 0)') {
            return { r: 255, g: 255, b: 255, isTransparent: true };
        }
        // #rgb / #rrggbb
        if (v.charAt(0) === '#') {
            let hex: string = v.substring(1);
            if (hex.length === 3) {
                hex = hex[0] + hex[0] + hex[1] + hex[1] + hex[2] + hex[2];
            }
            if (hex.length >= 6) {
                const r: number = parseInt(hex.substring(0, 2), 16);
                const g: number = parseInt(hex.substring(2, 4), 16);
                const b: number = parseInt(hex.substring(4, 6), 16);
                return { r: r, g: g, b: b };
            }
        }
        // rgb(r,g,b) / rgba(r,g,b,a)
        // eslint-disable-next-line security/detect-unsafe-regex
        const rgbMatch: RegExpMatchArray = v.match(/rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)(?:\s*,\s*([\d.]+))?\s*\)/);
        if (rgbMatch) {
            const r: number = Math.min(255, Math.max(0, Math.round(parseFloat(rgbMatch[1]))));
            const g: number = Math.min(255, Math.max(0, Math.round(parseFloat(rgbMatch[2]))));
            const b: number = Math.min(255, Math.max(0, Math.round(parseFloat(rgbMatch[3]))));
            if (rgbMatch[4] !== undefined) {
                const alpha: number = parseFloat(rgbMatch[4]);
                if (alpha <= 0) {
                    return { r: r, g: g, b: b, isTransparent: true };
                }
            }
            return { r: r, g: g, b: b };
        }
        // Named colors commonly used by renderer
        const named: { [key: string]: number[] } = {
            'white': [255, 255, 255],
            'black': [0, 0, 0],
            'red': [255, 0, 0],
            'green': [0, 128, 0],
            'blue': [0, 0, 255],
            'lightgray': [211, 211, 211],
            'lightgrey': [211, 211, 211],
            'gray': [128, 128, 128],
            'grey': [128, 128, 128],
            'yellow': [255, 255, 0],
            'orange': [255, 165, 0]
        };
        if (named[v as string]) {
            return { r: named[v as string][0], g: named[v as string][1], b: named[v as string][2] };
        }
        return { r: 0, g: 0, b: 0 };
    }

    private parseFont(cssFont: string): PdfTrueTypeFont | PdfStandardFont {
        let font: PdfTrueTypeFont | PdfStandardFont = this.fontCache[cssFont as string];
        if (!font) {
            font = this.createFont(cssFont);
            this.fontCache[cssFont as string] = font;
        }
        return font;
    }

    private createFont(cssFont: string): PdfTrueTypeFont | PdfStandardFont {
        let bold: boolean = false;
        let italic: boolean = false;
        const lower: string = (cssFont || '').toLowerCase();
        if (/\bbold\b/.test(lower)) {
            bold = true;
        }
        if (/\bitalic\b/.test(lower)) {
            italic = true;
        }

        let style: PdfFontStyle = PdfFontStyle.regular;
        if (bold) {
            style = style | PdfFontStyle.bold;
        }
        if (italic) {
            style = style | PdfFontStyle.italic;
        }

        let sizePt: number = 11;
        // eslint-disable-next-line security/detect-unsafe-regex
        const sizeMatch: RegExpMatchArray = cssFont.match(/(\d+(?:\.\d+)?)\s*pt/i)
            // eslint-disable-next-line security/detect-unsafe-regex
            || cssFont.match(/(\d+(?:\.\d+)?)\s*px/i);
        if (sizeMatch) {
            sizePt = parseFloat(sizeMatch[1]);
            if (/px/i.test(sizeMatch[0])) {
                sizePt = PDFCanvasRenderingContext2D.convertPixelToPoint(sizePt);
            }
        }
        sizePt = Math.max(sizePt, 1);

        // Family from quotes, or trailing token after pt/px
        let familyName: string = '';
        const famMatch: RegExpMatchArray = cssFont.match(/["']([^"']+)["']/)
            || cssFont.match(/(?:pt|px)\s+(.+)$/i);
        if (famMatch) {
            familyName = famMatch[1].replace(/["']/g, '').trim();
        }

        // 1) Prefer registered custom / TrueType (file-utils FontManager)
        if (familyName) {
            const resolved: { key: string; data: string } | null =
                this.resolveRegisteredFontData(familyName, bold, italic);
            if (resolved) {
                const fontKey: string = resolved.key;
                const fontData: string = resolved.data;
                const cached: any = FontManager.getFont(fontKey);
                if (!cached) {
                    FontManager.addFont(fontKey, fontData);
                    this.trackFontKey(fontKey);
                }
                if (this.pdfdocument) {
                    const shouldUnderline: boolean = (style & PdfFontStyle.underline) !== 0;
                    const shouldStrikeout: boolean = (style & PdfFontStyle.strikeout) !== 0;
                    return this.pdfdocument.embedFont(fontData, sizePt, {
                        shouldUnderline: shouldUnderline,
                        shouldStrikeout: shouldStrikeout
                    });
                }
                return new PdfTrueTypeFont(fontData, sizePt, style);
            }
        }

        // 2) Map known faces to PdfStandardFont
        let family: PdfFontFamily = PdfFontFamily.helvetica;
        const name: string = (familyName || '').toLowerCase();
        if (name.indexOf('times') >= 0 || name.indexOf('georgia') >= 0 || name.indexOf('cambria') >= 0
            || name.indexOf('garamond') >= 0 || name === 'serif') {
            family = PdfFontFamily.timesRoman;
        } else if (name.indexOf('courier') >= 0 || name.indexOf('consolas') >= 0
            || name.indexOf('monospace') >= 0) {
            family = PdfFontFamily.courier;
        } else if (name.indexOf('symbol') >= 0) {
            family = PdfFontFamily.symbol;
        } else if (name.indexOf('wingdings') >= 0 || name.indexOf('dingbat') >= 0
            || name.indexOf('webdings') >= 0) {
            // Word-style bullet fonts are not PDF base-14; ZapfDingbats is the
            // closest standard face for decorative bullets (square/flower/arrow/tick).
            family = PdfFontFamily.zapfDingbats;
        } else {
            // unknown / empty → Helvetica (your required fallback)
            family = PdfFontFamily.helvetica;
        }

        return new PdfStandardFont(family, sizePt, style);
    }

    /**
     * Maps Word/Document-Editor private-use bullet glyphs (Symbol / Wingdings F0xx)
     * onto single-byte codes that PDF Symbol / ZapfDingbats standard fonts can draw.
     *
     * Word stores bullets as U+F0xx with a symbolic face. PDF base-14 Symbol and
     * ZapfDingbats use 8-bit encodings, so raw PUA code points produce missing glyphs
     * (or nothing) unless remapped. When no symbolic face is active, substitute
     * Unicode geometric shapes that Helvetica can render.
     *
     * @param {string} text - Text that may contain bullet PUA characters.
     * @param {PdfStandardFont | PdfTrueTypeFont} font - Active PDF font for the run.
     * @returns {string} Text with bullet codes adjusted for the target face.
     */
    private remapBulletGlyphsForPdf(text: string, font: PdfStandardFont | PdfTrueTypeFont): string {
        if (!text) {
            return text;
        }
        let isSymbol: boolean = false;
        let isDingbats: boolean = false;
        if (font instanceof PdfStandardFont) {
            const fam: PdfFontFamily = font.fontFamily;
            isSymbol = fam === PdfFontFamily.symbol;
            isDingbats = fam === PdfFontFamily.zapfDingbats;
        }
        let result: string = '';
        for (let i: number = 0; i < text.length; i++) {
            const code: number = text.charCodeAt(i);
            // Skip trailing space that pairs with Symbol open-circle bullet (F08F + space).
            if (code === 32 && i > 0 && text.charCodeAt(i - 1) === 61551) {
                continue;
            }
            let mapped: number = code;
            if (isSymbol) {
                // Adobe Symbol encoding: low byte of Word F0xx PUA is the glyph slot.
                if (code >= 0xF000 && code <= 0xF0FF) {
                    mapped = code & 0xFF;
                }
            } else if (isDingbats) {
                // Wingdings PUA → nearest ZapfDingbats single-byte glyphs.
                switch (code) {
                case 61607: // square (Wingdings F0A7)
                    mapped = 0x6E; // filled square
                    break;
                case 61558: // flower (Wingdings F076)
                    mapped = 0xA8; // floral / star-like
                    break;
                case 61656: // arrow (Wingdings F0D8)
                    mapped = 0xD8; // right arrow
                    break;
                case 61692: // tick (Wingdings F0FC)
                    mapped = 0x33; // check mark
                    break;
                case 61608: // hollow square-ish (Wingdings F0A8)
                    mapped = 0x6F; // open square
                    break;
                default:
                    if (code >= 0xF000 && code <= 0xF0FF) {
                        mapped = code & 0xFF;
                    }
                    break;
                }
            } else {
                // Helvetica / TrueType fallback: Unicode shapes the layout already uses on iOS/Linux.
                switch (code) {
                case 61623: // filled bullet (Symbol)
                    mapped = 0x25CF; // ●
                    break;
                case 61551: // open circle (Symbol)
                    mapped = 0x25CB; // ○
                    break;
                case 61607: // square (Wingdings)
                    mapped = 0x25A0; // ■
                    break;
                case 61558: // flower
                    mapped = 0x273F; // ✿
                    break;
                case 61656: // arrow
                    mapped = 0x27A2; // ➢
                    break;
                case 61692: // tick
                    mapped = 0x2713; // ✓
                    break;
                case 61608:
                    mapped = 0x25A1; // □
                    break;
                default:
                    break;
                }
            }
            result += String.fromCharCode(mapped);
        }
        return result;
    }

    private isNullOrEmpty(text: string): boolean {
        return text === undefined || text === null || text === '';
    }

    private resolveRegisteredFontData(
        family: string,
        bold: boolean,
        italic: boolean
    ): { key: string; data: string } | null {
        const keys: string[] = [
            this.toRegisteredFontKey(family, bold, italic),
            // soften style if exact face missing
            this.toRegisteredFontKey(family, bold, false),
            this.toRegisteredFontKey(family, false, italic),
            this.toRegisteredFontKey(family, false, false),
            // Heavy faces such as "Aptos ExtraBold" are registered only as Bold, so a regular run finds no
            // Regular face. Use the family's heavier face rather than falling back to Helvetica.
            this.toRegisteredFontKey(family, true, italic),
            this.toRegisteredFontKey(family, true, false)
        ];
        // de-dupe while preserving order
        const seen: { [k: string]: boolean } = {};
        for (let i: number = 0; i < keys.length; i++) {
            const k: string = keys[i as number];
            const id: string = k.toLowerCase();
            if (seen[id as string]) {
                continue;
            }
            seen[id as string] = true;
            const data: string = FontManager.getRegisteredFontStream(k);
            if (data) {
                return { key: k, data: data };
            }
        }
        return null;
    }

    private toRegisteredFontKey(familyName: string, bold: boolean, italic: boolean): string {
        const family: string = (familyName || '').trim();
        let styleSuffix: string = 'Regular';
        if (bold && italic) {
            styleSuffix = 'BoldItalic';
        } else if (bold) {
            styleSuffix = 'Bold';
        } else if (italic) {
            styleSuffix = 'Italic';
        }
        return family + '_' + styleSuffix;
    }
    /**
     * Paints common unordered-list markers as PDF shapes.
     * Helvetica/Symbol cannot draw U+25CF, so drawString leaves a blank indent.
     *
     * @param {string} text - Marker text to render.
     * @param {number} x - X-coordinate of the marker.
     * @param {number} y - Y-coordinate of the marker.
     * @returns {boolean} true when the text was a marker and was painted.
     */
    private drawBulletShape(text: string, x: number, y: number): boolean {
        if (!this.graphics || !text) {
            return false;
        }
        const code: number = text.charCodeAt(0);
        const isFilledCircle: boolean = code === 0x25CF || code === 61623 || code === 0xB7 || code === 8226;
        const isOpenCircle: boolean = code === 0x25CB || code === 61551;
        const isFilledSquare: boolean = code === 0x25A0 || code === 61607 || code === 0x6E;
        const isOpenSquare: boolean = code === 0x25A1 || code === 61608;
        if (!isFilledCircle && !isOpenCircle && !isFilledSquare && !isOpenSquare) {
            return false;
        }
        // Skip if the string is a real word, not a lone marker.
        if (text.replace(/[ \t]/g, '').length > 1 && text.charCodeAt(1) > 32 && text.charCodeAt(1) < 0xF000) {
            return false;
        }
        const fontSize: number = this.currentFont && this.currentFont.size ? this.currentFont.size : 11;
        const sizePt: number = Math.max(2.5, fontSize * 0.28);
        const baselinePt: number = this.toPoint(y * this.scaleY);
        const leftPt: number = this.toPoint(x * this.scaleX);
        const cy: number = baselinePt - fontSize * 0.32;
        try {
            if (isFilledCircle || isOpenCircle) {
                const bounds: { x: number; y: number; width: number; height: number } = {
                    x: leftPt,
                    y: cy - sizePt / 2,
                    width: sizePt,
                    height: sizePt
                };
                if (isFilledCircle) {
                    this.graphics.drawEllipse(bounds, this.currentFillBrush);
                } else {
                    const pen: PdfPen = new PdfPen(this.currentFillColor, Math.max(0.6, sizePt * 0.12));
                    this.graphics.drawEllipse(bounds, pen);
                }
            } else {
                const bounds: { x: number; y: number; width: number; height: number } = {
                    x: leftPt,
                    y: cy - sizePt / 2,
                    width: sizePt,
                    height: sizePt
                };
                if (isFilledSquare) {
                    this.graphics.drawRectangle(bounds, this.currentFillBrush);
                } else {
                    const pen: PdfPen = new PdfPen(this.currentFillColor, Math.max(0.6, sizePt * 0.12));
                    this.graphics.drawRectangle(bounds, pen);
                }
            }
            return true;
        } catch (e) {
            return false;
        }
    }

    public static convertPointToPixel(point?: number): number {
        const value: number = point !== undefined ? point : 0;
        const roundedPoint: number = this.round(value, 5);
        const pixel: number = this.round((roundedPoint * 96 / 72), 5);
        return pixel;
    }

    public static convertPixelToPoint(pixel?: number): number {
        const value: number = pixel !== undefined ? pixel : 0;
        const point: number = this.round((value * 72 / 96), 5);
        return point;
    }

    private static round(value: number, decimalDigits: number): number {
        let temp: number = value;
        for (let i: number = 0; i < decimalDigits; i++) {
            temp = temp * 10;
        }
        temp = Math.round(temp);
        for (let i: number = 0; i < decimalDigits; i++) {
            temp = temp / 10;
        }
        return temp;
    }

}
