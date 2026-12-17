import { DocumentHelper } from '../viewer';
import { ITextMeasurer, TextSizeInfo, WCharacterFormat } from '@syncfusion/ej2-docx-renderer';

/**
 * Base class of the HTML DOM based text measurers. `Regular` and `Optimized` implement the height logic,
 * this class provides the shared width measuring and cleanup.
 */
export abstract class HtmlTextMeasurer implements ITextMeasurer {
    /**
     * @private
     */
    public documentHelper: DocumentHelper;
    private context: CanvasRenderingContext2D;

    /**
     * Constructor to initialize HtmlTextMeasurer.
     *
     * @param {DocumentHelper} documentHelper - the document helper object.
     */
    public constructor(documentHelper: DocumentHelper) {
        this.documentHelper = documentHelper;
    }

    /**
     * @private
     * @param {WCharacterFormat} characterFormat - character format to apply.
     * @param {string} fontToRender - font to render.
     * @returns {TextSizeInfo} returns text size information.
     */
    public abstract getHeightInternal(characterFormat: WCharacterFormat, fontToRender?: string): TextSizeInfo;

    /**
     * @private
     * @param {string} text - text to measure.
     * @param {WCharacterFormat} characterFormat - character format to apply.
     * @param {string} fontToRender - font to render.
     * @returns {number} returns the width in pixels.
     */
    public getWidth(text: string, characterFormat: WCharacterFormat, fontToRender?: string): number {
        if (!this.context) {
            this.context = document.createElement('canvas').getContext('2d');
        }
        const isBidi: boolean = characterFormat.bidi || characterFormat.complexScript;
        const fontSize: number = isBidi ? characterFormat.fontSizeBidi : characterFormat.fontSize;
        const bold: boolean = isBidi ? characterFormat.boldBidi : characterFormat.bold;
        const italic: boolean = isBidi ? characterFormat.italicBidi : characterFormat.italic;
        this.context.font = (bold ? 'bold ' : '') + (italic ? 'italic ' : '') + (fontSize === 0 ? 0.5 : fontSize) + 'pt "'
            + (fontToRender || characterFormat.fontFamily) + '"';
        return Math.abs(this.context.measureText(text).width * (characterFormat.scaling / 100));
    }

    /**
     * @private
     * @returns {void}
     */
    public destroy(): void {
        this.documentHelper = undefined;
        this.context = undefined;
    }
}
