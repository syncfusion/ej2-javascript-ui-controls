import { isNullOrUndefined } from '@syncfusion/ej2-base';
import { FontManager } from '@syncfusion/ej2-file-utils';
import { PdfFontStyle, PdfTrueTypeFont } from '@syncfusion/ej2-pdf';
import { WCharacterFormat } from '../format/character-format';
import { TextSizeInfo } from '../text-helper';
import { ITextMeasurer } from './i-text-measurer';

/**
 * Text measurer which calculates width and height of text from the font data registered in `FontManager`.
 * Text that uses a font which is not registered is measured by the fallback measurer.
 */
export class TextMeasurer implements ITextMeasurer {
    private static readonly pointToPixel: number = 96 / 72;
    private fallback: ITextMeasurer;
    private fontCache: { [key: string]: PdfTrueTypeFont } = {};

    /**
     * Constructor to initialize TextMeasurer.
     *
     * @param {ITextMeasurer} fallback - measurer used when the font is not registered in FontManager.
     */
    public constructor(fallback?: ITextMeasurer) {
        this.fallback = fallback;
    }

    /**
     * @private
     * @param {WCharacterFormat} characterFormat - character format to apply.
     * @param {string} fontToRender - font to render.
     * @returns {TextSizeInfo} returns text size information.
     */
    public getHeightInternal(characterFormat: WCharacterFormat, fontToRender?: string): TextSizeInfo {
        const font: PdfTrueTypeFont = this.getFont(characterFormat, fontToRender);
        if (isNullOrUndefined(font)) {
            return this.fallback ? this.fallback.getHeightInternal(characterFormat, fontToRender) : this.approximateHeight(characterFormat);
        }
        const height: number = font.height * TextMeasurer.pointToPixel;
        // Baseline sits at ~80% of the line height, same convention used by the PDF canvas.
        return { Height: height, BaselineOffset: height * 0.8 };
    }

    /**
     * @private
     * @param {string} text - text to measure.
     * @param {WCharacterFormat} characterFormat - character format to apply.
     * @param {string} fontToRender - font to render.
     * @returns {number} returns the text width in pixels.
     */
    public getWidth(text: string, characterFormat: WCharacterFormat, fontToRender?: string): number {
        const font: PdfTrueTypeFont = this.getFont(characterFormat, fontToRender);
        if (isNullOrUndefined(font)) {
            /* eslint-disable-next-line max-len */
            return this.fallback && this.fallback.getWidth ? this.fallback.getWidth(text, characterFormat, fontToRender) : this.approximateWidth(text, characterFormat);
        }
        if (characterFormat.allCaps) {
            text = text.toUpperCase();
        }
        const width: number = font.measureString(text).width * TextMeasurer.pointToPixel;
        return Math.abs(width * (characterFormat.scaling / 100));
    }

    private approximateHeight(characterFormat: WCharacterFormat): TextSizeInfo {
        const height: number = Math.max(characterFormat.fontSize, 0.5) * 1.2 * TextMeasurer.pointToPixel;
        return { Height: height, BaselineOffset: height * 0.8 };
    }

    private approximateWidth(text: string, characterFormat: WCharacterFormat): number {
        return text.length * Math.max(characterFormat.fontSize, 0.5) * 0.5 * TextMeasurer.pointToPixel;
    }

    private getFont(characterFormat: WCharacterFormat, fontToRender?: string): PdfTrueTypeFont {
        const family: string = (!isNullOrUndefined(fontToRender) && fontToRender !== '') ? fontToRender : characterFormat.fontFamily;
        const isBidi: boolean = characterFormat.bidi || characterFormat.complexScript;
        const bold: boolean = isBidi ? characterFormat.boldBidi : characterFormat.bold;
        const italic: boolean = isBidi ? characterFormat.italicBidi : characterFormat.italic;
        let size: number = isBidi ? characterFormat.fontSizeBidi : characterFormat.fontSize;
        if (size <= 0.5) {
            size = 0.5;
        }
        const fontKey: string = family + '_' + (bold && italic ? 'BoldItalic' : bold ? 'Bold' : italic ? 'Italic' : 'Regular');
        const cacheKey: string = fontKey + ';' + size;
        if (!isNullOrUndefined(this.fontCache[`${cacheKey}`])) {
            return this.fontCache[`${cacheKey}`];
        }
        const data: string = FontManager.getRegisteredFontStream(fontKey);
        if (!data) {
            return undefined;
        }
        let style: number = PdfFontStyle.regular;
        if (bold) {
            style |= PdfFontStyle.bold;
        }
        if (italic) {
            style |= PdfFontStyle.italic;
        }
        const font: PdfTrueTypeFont = new PdfTrueTypeFont(data, size, style);
        this.fontCache[`${cacheKey}`] = font;
        return font;
    }

    /**
     * @private
     * @returns {void}
     */
    public destroy(): void {
        this.fontCache = undefined;
        this.fallback = undefined;
    }
}
