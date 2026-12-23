import { isNullOrUndefined, isUndefined } from '@syncfusion/ej2-base';
import { WCharacterFormat } from './format/character-format';
import { defaultFont } from './base/constants';
import { Dictionary } from './base/dictionary';
import { TextElementBox, ListTextElementBox, ParagraphWidget } from './page';
import { LayoutHelperMethods, LtrRtlTextInfo, RtlInfo } from './helper/layout-helper-methods';
import { BaselineAlignment, BiDirectionalOverride, CharacterRangeType, FontScriptType, FontHintType } from './base/types';
import { MajorMinorFontScheme } from './themes/major-minor-font-scheme';
import { FontScheme, FontSchemeStruct } from './themes/font-scheme';
import { DocxRenderer } from './docx-renderer';
import { PdfDocument } from '@syncfusion/ej2-pdf';
import { PDFCanvasRenderingContext2D } from './pdf-canvas';
/**
 * @private
 */
export interface TextSizeInfo {
    Height?: number
    BaselineOffset?: number
    Width?: number
}
/**
 * @private
 */
export interface FontSizeInfo {
    HeightFactor?: number
    BaselineFactor?: number
}
/**
 * @private
 */
export interface TextHeightInfo {
    [key: string]: TextSizeInfo
}
/**
 * @private
 */
export interface FontHeightInfo {
    [key: string]: FontSizeInfo
}
export const RTF_SPACE_SCALING_FACTOR: number = 1.68;
/**
 * Checks whether the RTF space scaling applies to the character format. English locales (primary language id 9)
 * keep the regular space width.
 *
 * @private
 * @param {WCharacterFormat} format - the character format of the text.
 * @returns {boolean} - true when the scaling applies.
 */
export function isRtfSpaceScalingApplicable(format: WCharacterFormat): boolean {
    const localeId: number = format.localeIdAscii;
    return localeId !== undefined && localeId !== null && (localeId & 0x3ff) !== 9;
}
/**
 * Gets the number of spaces that are part of a run of multiple consecutive spaces. A single space is not counted.
 *
 * @private
 * @param {string} text - the text to check.
 * @returns {number} - the count of spaces in runs of two or more.
 */
export function getConsecutiveSpaceCount(text: string): number {
    const runs: RegExpMatchArray = text.match(/ {2,}/g);
    let count: number = 0;
    if (runs) {
        for (const run of runs) {
            count += run.length;
        }
    }
    return count;
}
/**
 * @private
 */
export class TextHelper {
    private documentHelper: DocxRenderer;
    private context: CanvasRenderingContext2D;
    private paragraphMarkInfo: TextHeightInfo = {};
    private _position: number = 0;
    /**
     * @private
     * Current position of the fulltext
     */
    public get position(): number {
        return this._position;
    }
    public set position(value: number) {
        this._position = value;
    }


    private static wordSplitCharacters: string[] = [String.fromCharCode(32), String.fromCharCode(33), String.fromCharCode(34),
        String.fromCharCode(35), String.fromCharCode(36), String.fromCharCode(37), String.fromCharCode(38), String.fromCharCode(39),
        String.fromCharCode(40), String.fromCharCode(41), String.fromCharCode(42), String.fromCharCode(43), String.fromCharCode(44),
        String.fromCharCode(45), String.fromCharCode(46), String.fromCharCode(47), String.fromCharCode(58), String.fromCharCode(59),
        String.fromCharCode(60), String.fromCharCode(61), String.fromCharCode(62), String.fromCharCode(63), String.fromCharCode(64),
        String.fromCharCode(91), String.fromCharCode(92), String.fromCharCode(93), String.fromCharCode(94), String.fromCharCode(95),
        String.fromCharCode(96), String.fromCharCode(123), String.fromCharCode(124), String.fromCharCode(125), String.fromCharCode(126),
        String.fromCharCode(1548), String.fromCharCode(1563), String.fromCharCode(8211), String.fromCharCode(8212),
        String.fromCharCode(8216), String.fromCharCode(8217), String.fromCharCode(8221), String.fromCharCode(12288),
        String.fromCharCode(8207), String.fromCharCode(169), String.fromCharCode(160)];

    private static numberNonReversingCharacters: string[] = [String.fromCharCode(44), String.fromCharCode(46), String.fromCharCode(47),
        String.fromCharCode(58), String.fromCharCode(1548)];

    private get paragraphMark(): string {
        return '¶';
    }
    private get lineBreakMark(): string {
        return '↲';
    }
    public getEnSpaceCharacter(): string {
        return String.fromCharCode(8194);
    }
    public repeatChar(char: string, count: number): string {
        let text: string = '';
        for (let i: number = 0; i < count; i++) {
            text += char;
        }
        return text;
    }
    public constructor(documentHelper: DocxRenderer) {
        this.documentHelper = documentHelper;
        if (typeof document === 'undefined') {
            // Node.js (PDF export only): no canvas exists, so measure with PDF font metrics.
            const pdfContext: PDFCanvasRenderingContext2D = new PDFCanvasRenderingContext2D();
            pdfContext.setDocument(new PdfDocument());
            this.context = pdfContext as unknown as CanvasRenderingContext2D;
            return;
        }
        const canvas: HTMLCanvasElement = document.createElement('canvas') as HTMLCanvasElement;
        const ctx: CanvasRenderingContext2D = canvas.getContext('2d');
        if (!ctx) {
            throw new Error('Failed to get 2D context');
        }
        this.context = ctx;
    }

    public getParagraphMarkWidth(characterFormat: WCharacterFormat): number {
        return this.getParagraphMarkSize(characterFormat).Width;
    }
    public getParagraphMarkSize(characterFormat: WCharacterFormat): TextSizeInfo {
        const format: string = this.getFormatText(characterFormat);
        if (this.paragraphMarkInfo[`${format}`]) {
            return this.paragraphMarkInfo[`${format}`];
        }
        // Gets the text element's width;
        const width: number = this.getWidth(this.paragraphMark, characterFormat);
        // Calculate the text element's height and baseline offset.
        const textHelper: TextSizeInfo = this.getHeight(characterFormat);
        const textSizeInfo: TextSizeInfo = {
            'Width': width, 'Height': textHelper.Height, 'BaselineOffset': textHelper.BaselineOffset
        };
        if (characterFormat.hidden) {
            return textSizeInfo;
        }
        return this.paragraphMarkInfo[`${format}`] = textSizeInfo;
    }
    public getTextSize(elementBox: TextElementBox, characterFormat: WCharacterFormat): number {
        // Gets the text element's width;
        let textTrimEndWidth: number = 0;
        const isRTL: boolean = characterFormat.bidi || this.isRTLText(elementBox.text);
        let text: string = this.setText(elementBox.text, isRTL, characterFormat.bdo);
        if (text === '\r') {
            text = String.fromCharCode(182);
        }
        const nextElement: TextElementBox = elementBox.nextElement as TextElementBox;
        if (nextElement && elementBox.scriptType !== FontScriptType.Hebrew &&
            this.documentHelper.layout.checkFormatToCombineText(elementBox.characterFormat, nextElement.characterFormat)
            && !LayoutHelperMethods.startsWith(elementBox.text, ' ') && !LayoutHelperMethods.endsWith(nextElement.text)
            && elementBox.characterFormat.bidi && nextElement.characterFormat.bidi
            && elementBox.characterRange === CharacterRangeType.RightToLeft
            && nextElement.characterRange === CharacterRangeType.RightToLeft) {
            text += '\u200D';
            textTrimEndWidth = this.getWidthWithZWJ(text, '\u200D', nextElement.text, characterFormat, elementBox.scriptType);
        }
        else {
            textTrimEndWidth = this.getWidth(text, characterFormat, elementBox.scriptType);
        }
        elementBox.width = textTrimEndWidth;
        // Calculate the text element's height and baseline offset.
        const textHelper: TextSizeInfo = this.getHeight(characterFormat, elementBox.scriptType);
        if (!(this.documentHelper.compatibilityMode === 'Word2003' && elementBox.isColumnBreak)) {
            elementBox.height = textHelper.Height;
        }
        elementBox.baselineOffset = textHelper.BaselineOffset;
        if (elementBox.text[elementBox.text.length - 1] === ' ') {
            textTrimEndWidth = this.getWidth(LayoutHelperMethods.trimEnd(elementBox.text), characterFormat, elementBox.scriptType);
        }
        elementBox.trimEndWidth = textTrimEndWidth;
        return textTrimEndWidth;
    }
    public getHeight(characterFormat: WCharacterFormat, scriptType?: FontScriptType): TextSizeInfo {
        const fontToRender: string = this.getFontNameToRender(scriptType, characterFormat);
        // Get character format property as  below predefined structure to make it easy to check and retrieve
        // Predefined static structure `[FontName];[FontSize];bold;italic` to maintain as key in the collection
        const key: string = this.getFormatText(characterFormat, fontToRender);
        if (!isNullOrUndefined(this.documentHelper.heightInfoCollection[`${key}`])) {
            if (characterFormat.hidden) {
                const heightInfo: any = { ...this.documentHelper.heightInfoCollection[`${key}`] };
                if (heightInfo.Height) {
                    heightInfo.Height = 0;
                }
                return heightInfo;
            }
            return this.documentHelper.heightInfoCollection[`${key}`];
        }
        const sizeInfo: TextSizeInfo = this.documentHelper.textMeasureHelper.getHeightInternal(characterFormat, fontToRender);
        this.documentHelper.heightInfoCollection[`${key}`] = { ...sizeInfo };
        if (characterFormat.hidden) {
            sizeInfo.Height = 0;
        }
        return sizeInfo;
    }
    public getFormatText(characterFormat: WCharacterFormat, fontToRender?: string): string {
        let formatText: string = '';
        if (!isNullOrUndefined(fontToRender)){
            formatText = fontToRender.toLocaleLowerCase();
        }else{
            formatText = characterFormat.fontFamily.toLocaleLowerCase();
        }
        const isBidi: boolean = characterFormat.bidi || characterFormat.complexScript;
        const font: number = isBidi ? characterFormat.fontSizeBidi : characterFormat.fontSize;
        const bold: boolean = isBidi ? characterFormat.boldBidi : characterFormat.bold;
        const italic: boolean = isBidi ? characterFormat.italicBidi : characterFormat.italic;
        formatText += ';' + font;
        if (bold) {
            formatText += ';' + 'bold';
        }
        if (italic) {
            formatText += ';' + 'italic';
        }
        return formatText;
    }
    public measureTextExcludingSpaceAtEnd(text: string, characterFormat: WCharacterFormat, scriptType: FontScriptType): number {
        return this.getWidth(LayoutHelperMethods.trimEnd(text), characterFormat, scriptType);
    }
    public getWidth(text: string, characterFormat: WCharacterFormat, scriptType?: FontScriptType): number {
        if (characterFormat.hidden) {
            return 0;
        }
        if (text.match('\v')) {
            text.replace('\v', this.lineBreakMark);
        }
        let bold: string = '';
        let italic: string = '';
        let fontFamily: string = '';
        const isBidi: boolean = characterFormat.bidi || characterFormat.complexScript;
        let fontSize: number = isBidi ? characterFormat.fontSizeBidi : characterFormat.fontSize;
        bold = isBidi ? (characterFormat.boldBidi ? 'bold' : '') : (characterFormat.bold ? 'bold' : '');
        italic = isBidi ? (characterFormat.italicBidi ? 'italic' : '') : (characterFormat.italic ? 'italic' : '');
        fontFamily = this.getFontNameToRender(scriptType, characterFormat);
        fontSize = fontSize === 0 ? 0.5 : fontSize / (characterFormat.baselineAlignment === 'Normal' ? 1 : 1.5);
        this.context.font = bold + ' ' + italic + ' ' + fontSize + 'pt' + ' ' + '"' + fontFamily + '"';
        (this.context as any).letterSpacing = characterFormat.characterSpacing + 'pt';
        const kernPairs: any = /(?:AV|VA|AW|WA|To|Ta|Te|Ty|Yo)/;
        (this.context as any).fontKerning = 'auto';
        if (!characterFormat.isKernFont && kernPairs.test(text)) {
            (this.context as any).fontKerning = 'none';
        }
        const scaleFactor: number = (characterFormat.scaling / 100);
        if (characterFormat.allCaps) {
            text = text.toUpperCase();
        }
        //ES-853789:For combine character we need  to add the base character to get the width of the text.
        if ( text === '\u0336')
        {
            text += 'A';
        }
        let width: number = this.context.measureText(text).width;
        if (this.documentHelper.hasRtfDefaultCharacterProperties && isRtfSpaceScalingApplicable(characterFormat)) {
            const spaceCount: number = getConsecutiveSpaceCount(text);
            if (spaceCount > 0) {
                width += spaceCount * this.context.measureText(' ').width * (RTF_SPACE_SCALING_FACTOR - 1);
            }
        }
        return Math.abs(width * scaleFactor);
    }

    public getWidthWithZWJ(firstText: string, zwj: string, nextText: string, characterFormat: WCharacterFormat,
                           scriptType?: FontScriptType): number {
        if (characterFormat.hidden)
        {
            return 0;
        }
        // Measure the combined text (accounts for proper Arabic shaping)
        const combinedWidth: number = this.getWidth(firstText + zwj + nextText, characterFormat, scriptType);
        // Measure only the next text in its isolated form
        const nextTextWidth: number = this.getWidth(nextText, characterFormat, scriptType);
        // The width of firstText + ZWJ is the difference // This accounts for the connection context
        return combinedWidth - nextTextWidth;
    }

    public setText(textToRender: string, isBidi: boolean, bdo: BiDirectionalOverride, isRender?: boolean): string {
        if (isNullOrUndefined(isRender)) {
            isRender = false;
        }
        if (!isNullOrUndefined(textToRender) && textToRender.length === 0) {
            return '';
        }
        const isRtlText: boolean = isBidi;
        if ((!isRtlText && (bdo === 'RTL')) || (isRtlText && (bdo === 'LTR'))) {
            textToRender = LayoutHelperMethods.reverseString(textToRender);
        } else if (isRender && isRtlText && LayoutHelperMethods.endsWith(textToRender)) {
            const spaceCount: number = textToRender.length - LayoutHelperMethods.trimEnd(textToRender).length;
            textToRender = LayoutHelperMethods.addSpace(spaceCount) + LayoutHelperMethods.trimEnd(textToRender);
        }
        return textToRender;
    }

    public measureText(text: string, characterFormat: WCharacterFormat, scriptType?: FontScriptType): TextSizeInfo {
        // Gets the text element's width;
        const width: number = this.getWidth(text, characterFormat, scriptType);
        // Calculate the text element's height and baseline offset.
        const textHelper: TextSizeInfo = this.getHeight(characterFormat, scriptType);
        return {
            'Width': width, 'Height': textHelper.Height, 'BaselineOffset': textHelper.BaselineOffset
        };
    }
    public updateTextSize(elementBox: ListTextElementBox, paragraph: ParagraphWidget): void {
        if (elementBox.characterFormat.hidden && paragraph.height === 0) {
            return;
        }
        const format: WCharacterFormat = new WCharacterFormat(undefined, this.documentHelper);
        const listCharacterFormat: WCharacterFormat = elementBox.listLevel.characterFormat;
        const breakCharacterFormat: WCharacterFormat = paragraph.characterFormat;
        format.fontSize = listCharacterFormat.hasValue('fontSize') ? listCharacterFormat.fontSize : breakCharacterFormat.fontSize;
        format.fontFamily = listCharacterFormat.hasValue('fontFamily') ? listCharacterFormat.fontFamily : breakCharacterFormat.fontFamily;
        let bold: string = '';
        let italic: string = '';
        const baselineAlignment: BaselineAlignment = listCharacterFormat.baselineAlignment === 'Normal' ?
            breakCharacterFormat.baselineAlignment : listCharacterFormat.baselineAlignment;
        bold = listCharacterFormat.hasValue('bold') ? listCharacterFormat.bold ? 'bold' : '' : breakCharacterFormat.bold ? 'bold' : '';
        italic = listCharacterFormat.hasValue('italic') ? listCharacterFormat.italic ? 'italic' : ''
            : breakCharacterFormat.italic ? 'italic' : '';
        format.baselineAlignment = baselineAlignment;
        if (bold) {
            format.bold = true;
        }
        if (italic) {
            format.italic = true;
        }
        const isRTL: boolean = format.bidi || this.isRTLText(elementBox.text);
        const text: string = this.setText(elementBox.text, isRTL, format.bdo);
        elementBox.width = this.getWidth(text, format);
        // Calculate the text element's height and baseline offset.
        const textHelper: TextSizeInfo = this.getHeight(format);
        elementBox.height = textHelper.Height;
        elementBox.baselineOffset = textHelper.BaselineOffset;
        format.destroy();
    }
    public containsSpecialCharAlone(text: string): boolean {
        /* eslint-disable */
        let specialChars: string = '*|.\:[]{}-`\;()@&$#%!~?,' + ' ' + "'";
        for (let i: number = 0; i < text.length; i++) {
            if (specialChars.indexOf(text.charAt(i)) === -1) {
                return false;
            }
        }
        return true;
    }
    public containsNumberAlone(text: string): boolean {
        /* eslint-disable */
        let number: string = '0123456789';
        if (text === '') {
            return false;
        }
        for (let i: number = 0; i < text.length; i++) {
            if (number.indexOf(text.charAt(i)) === -1) {
                return false;
            }
        }
        return true;
    }

    public containsCombinationText(element: TextElementBox): boolean {
        /* eslint-disable */
        if (element.text.match(/^[0-9]+$/) && element.paragraph.bidi) {
            return true;
        } else {
            return false;
        }
    }

    public inverseCharacter(ch: string): string {
        if (isNullOrUndefined(ch) || ch.length === 0) {
            return ch;
        }
        // If single character, keep existing behavior
        if (ch.length === 1) {
            switch (ch) {
                case '(':
                    return ')';
                case ')':
                    return '(';
                case '<':
                    return '>';
                case '>':
                    return '<';
                case '{':
                    return '}';
                case '}':
                    return '{';
                case '[':
                    return ']';
                case ']':
                    return '[';
                default:
                    return ch;
            }
        }

        // For multi-character strings: only inverse when all characters are word-split characters
        let allWordSplit: boolean = true;
        for (let i: number = 0; i < ch.length; i++) {
            if (!this.isWordSplitChar(ch[i])) {
                allWordSplit = false;
                break;
            }
        }
        if (!allWordSplit) {
            return ch;
        }

        // Map each character using single-char inverse and combine
        let result: string = '';
        for (let i: number = ch.length - 1; i >= 0; i--) {
            result += this.inverseCharacter(ch[i]);
        }
        return result;
    }

    public containsSpecialChar(text: string): boolean {
        let specialChars: string = '*|.\:[]{}-`\;()@&$#%!~?' + ' ';
        for (let i: number = 0; i < text.length; i++) {
            if (specialChars.indexOf(text.charAt(i)) !== -1) {
                return true;
            }
        }
        return false;
    }
    /**
     * @private
     * @param {string} text - Specifies the text
     * @returns {boolean} - Returns true if given text it right to left.
     */
    public isRTLText(text: string): boolean {
        let isRTL: boolean = false;
        if (!isNullOrUndefined(text)) {
            for (let i: number = 0; i < text.length; i++) {
                let temp: string = text[i];
                if ((temp >= String.fromCharCode(1424) && temp <= String.fromCharCode(1535)) ////Script-Hebr, Hebrew characters https://en.wikipedia.org/wiki/Hebrew_alphabet#Unicode_and_HTML (https://en.wikipedia.org/wiki/Hebrew_(Unicode_block))
                    || (temp >= String.fromCharCode(64285) && temp <= String.fromCharCode(64335)) //Script-Hebr, Hebrew Alphabetic Presentation Forms characters https://en.wikipedia.org/wiki/Alphabetic_Presentation_Forms 
                    || (temp >= String.fromCharCode(1536) && temp <= String.fromCharCode(1791)) //Arabic - Urdu characters
                    || (temp >= String.fromCharCode(1872) && temp <= String.fromCharCode(1919)) //Arabic - Urdu characters
                    || (temp >= String.fromCharCode(2208) && temp <= String.fromCharCode(2303)) //Arabic characters
                    || (temp >= String.fromCharCode(64336) && temp <= String.fromCharCode(65023)) //Arabic - Urdu characters
                    || (temp >= String.fromCharCode(65136) && temp <= String.fromCharCode(65279)) //Arabic - Urdu characters
                    || (temp >= String.fromCharCode(43392) && temp <= String.fromCharCode(43487)) //Javanese characters
                    || (temp >= String.fromCharCode(1792) && temp <= String.fromCharCode(1871)) //Syriac characters
                    || (temp >= String.fromCharCode(1920) && temp <= String.fromCharCode(1983)) //Thaana characters
                    || (temp >= String.fromCharCode(2112) && temp <= String.fromCharCode(2143)) //Mandiac characters
                    || (temp >= String.fromCharCode(1984) && temp <= String.fromCharCode(2047)) //N'Ko characters
                    || (temp >= String.fromCharCode(2048) && temp <= String.fromCharCode(2111)) //Samaritan characters
                    //Tifinag characters 
                    || (temp >= String.fromCharCode(11568) && temp <= String.fromCharCode(11647))) {
                    isRTL = true;
                    break;
                }
            }
        }
        return isRTL;
    }
    /**
     * @private
     * @param {string} text - Specifies the text
     * @param {FontScriptType} scriptType - Specifies the script type
     * @returns {boolean} - Returns true if given text is unicode text.
     */
    public isUnicodeText(text: string, scriptType: FontScriptType, isWordBreak: boolean = false): boolean {
        let isUnicode: boolean = false;
        if (!isNullOrUndefined(text)) {
            for (let i: number = 0; i < text.length; i++) {
                let temp: string = text[i];
                if ((temp >= '\u3000' && temp <= '\u30ff') // Japanese characters
                    || (temp >= '\uff00' && temp <= '\uffef') // Full-width roman characters and half-width katakana
                    || (temp >= '\u4e00' && temp <= '\u9faf') //CJK unifed ideographs - Common and uncommon kanji
                    || (temp >= '\u3400' && temp <= '\u4dbf') //CJK unified ideographs Extension A - Rare kanji
                    || ((temp >= '\uac00' && temp <= '\uffef')
                        && !(temp >= '\ufe70' && temp <= '\ufeff')) //Korean Hangul characters, excluding Arabic Presentation Forms (U+FE70-U+FEFF)
                    || (temp >= '\u0d80' && temp <= '\u0dff') //Sinhala characters
                    || (isWordBreak && ((temp >= '\u0590' && temp <= '\u05FF')  // Hebrew characters
                        || (temp >= '\u0400' && temp <= '\u04FF')  // Cyrillic characters
                        || (temp >= '\u00C0' && temp <= '\u00FF')  // Accented Latin characters (Latin-1 Supplement)
                        || (temp >= '\u0100' && temp <= '\u017F') // Latin Extended-A
                        || (temp >= '\u0180' && temp <= '\u024F') // Latin Extended-B
                        || (temp >= '\u1E00' && temp <= '\u1EFF')
                        || (temp >= '\u0E00' && temp <= '\u0E7F') // Thai
                        || (temp >= '\u0600' && temp <= '\u06FF')))) { // Arabic characters
                    if (isWordBreak || scriptType !== 0) {
                        isUnicode = true;
                        break;
                    }
                }
            }
        }
        return isUnicode;
    }

    /**
     * @private
     * @param {string} text - Specifies the text
     * @param {Dictionary<TextElementBox, number>} elements - Elements of the text
     * @param {boolean} isAutoWidth
     * @param {boolean} isAllColumnHasAutoWidthType 
     */
    public readWord(text: string, elements: Dictionary<TextElementBox, number>, isAutoWidth: boolean, isAllowAutoFit: boolean, isAllColumnHasAutoWidthType: boolean): string {
        let pos: number = this._position;
        let length: number = text.length;
        let char: string = '';
        while (pos < length) {
            char = text[pos];
            let isSplitChar = false;
            const code = char.charCodeAt(0);
            // \u2002 -- En Space, \u200C -- Zero Width Non-Joiner 
            if (char === '\u2002' || char === '\u200C' || (char === '\u00A0' && !isAutoWidth) || (isAllColumnHasAutoWidthType && (code >= 0x4E00 && code <= 0x9FFF))) {
                isSplitChar = true;
            }
            if ((char === '/' || char === '.' || char === ',' || char === '=' || char === '*' || char === '«' || char === '»' || char === '?' || char === '>' || char === '<') && !isAllColumnHasAutoWidthType  && !isAllowAutoFit) {
                isSplitChar = true;
            }
            switch (char) {
                case ' ':
                case '\t':
                case '\n':
                case '\r':
                case '\v':
                case '\f':
                case '\\':
                case ':':
                case '-':
                    isSplitChar = true;
            }
            if (isSplitChar) {
                if (char === ' ' && pos < LayoutHelperMethods.trimEnd(text).length && this.isTextContainsNonBreakingSpaceCharacter(text)
                    && this.isNonBreakingCharacterCombinedWithSpace(text, pos)) {
                    pos++;
                    continue;
                }
                if (pos === this._position || char === '-') {
                    pos++;
                }
                var text2 = text.substring(this._position, pos);
                this._position = pos;
                return text2;
            }
            let elementBox: TextElementBox = this.getElementBoxOfChar(pos, elements);
            //Check whether character is unicode if it is unicode it reads character from text
            if (this.isUnicodeText(char, elementBox.scriptType, !isAllColumnHasAutoWidthType)) {
                if (pos === this._position) {
                    pos++;
                }
                if (pos > this._position) {
                    const unicodeText = text.substring(this._position, pos);
                    this._position = pos;
                    return unicodeText;
                }

            }
            pos++;
        }
        // The remaining text.
        if (pos > this._position) {
            const remainingText: string = text.substring(this._position, pos);
            this._position = pos;
            return remainingText;
        }
        return '';
    }

    /**
    * @private
    * @param {number} pos - Current text position 
    * @param {Dictionary<TextElementBox, number>} elements - Elements of the text
    */
    public getElementBoxOfChar(pos: number, elements: Dictionary<TextElementBox, number>): TextElementBox {
        const keys: TextElementBox[] = elements.keys
        const values: number[] = elements.values
        let low: number = 0;
        let high: number = values.length - 1;
        while (low <= high) {
            const mid: number = Math.floor((low + high) / 2);
            const start: number = values[mid];
            const element: TextElementBox = keys[mid];
            if (pos >= start && pos < start + element.text.length) {
                return element;
            } else if (pos < start) {
                high = mid - 1;
            } else {
                low = mid + 1;
            }
        }
        return undefined;
    }


    /**
     * @private
     * @param {string} text - Text which contains non-breaking space character.
     */
    public isTextContainsNonBreakingSpaceCharacter(text: string): boolean {
        return (this.documentHelper.compatibilityMode === 'Word2013' || this.documentHelper.compatibilityMode === 'Word2010') && text.indexOf('\u00A0') >= 0;
    }

    /**
     * @private
     * @param {string} text - Text which contains non-breaking space character.
     * @param {number} pos - Position of the empty space character
     */
    public isNonBreakingCharacterCombinedWithSpace(text: string, pos: number): boolean {
        for (let i: number = pos + 1; i < text.length; i++) {
            if (text[i] == '\u00A0')
                return true;
            else if (text[i] == ' ')
                continue;
            else
                break;
        }
        for (let i: number = pos - 1; i >= 0; i--) {
            if (text[i] == '\u00A0')
                return true;
            else if (text[i] == ' ')
                continue;
            else
                return false;
        }
        return false;
    }
    /**
     * @private
     * @param {string} text - Specifies the text
     * @returns {RtlInfo} - Returns the text info.
     */
    public getRtlLanguage(text: string): RtlInfo {
        if (isNullOrUndefined(text) || text === '') {
            return { isRtl: false, id: 0 };
        }
        if (text >= String.fromCharCode(1424) && text <= String.fromCharCode(1535)) {
            return { isRtl: true, id: 1 };
            //Arabic - Urdu characters
        } else if ((text >= String.fromCharCode(1536) && text <= String.fromCharCode(1791))
            || (text >= String.fromCharCode(1872) && text <= String.fromCharCode(1919))
            || (text >= String.fromCharCode(2208) && text <= String.fromCharCode(2303))
            || (text >= String.fromCharCode(64336) && text <= String.fromCharCode(65023))
            || (text >= String.fromCharCode(65136) && text <= String.fromCharCode(65279))) {
            return { isRtl: true, id: 2 };
        } else if (text >= String.fromCharCode(43392) && text <= String.fromCharCode(43487)) {
            return { isRtl: true, id: 3 };
        } else if (text >= String.fromCharCode(1792) && text <= String.fromCharCode(1871)) {
            return { isRtl: true, id: 4 };
        } else if (text >= String.fromCharCode(1920) && text <= String.fromCharCode(1983)) {
            return { isRtl: true, id: 5 };
        } else if (text >= String.fromCharCode(2112) && text <= String.fromCharCode(2143)) {
            return { isRtl: true, id: 6 };
        } else if (text >= String.fromCharCode(1984) && text <= String.fromCharCode(2047)) {
            return { isRtl: true, id: 7 };
        } else if (text >= String.fromCharCode(2048) && text <= String.fromCharCode(2111)) {
            return { isRtl: true, id: 8 };
        } else if (text >= String.fromCharCode(11568) && text <= String.fromCharCode(11647)) {
            return { isRtl: true, id: 9 };
        }
        return { isRtl: false, id: 0 };
    }

    /**
     * @private
     */
    public splitTextByConsecutiveLtrAndRtl(text: string, isTextBidi: boolean, isRTLLang: boolean, characterRangeTypes: CharacterRangeType[], isPrevLTRText: LtrRtlTextInfo, hasRTLCharacter: LtrRtlTextInfo, isPrevLTRBidi: LtrRtlTextInfo, isPrevHebrewText?: LtrRtlTextInfo): string[] {
        let charTypeIndex: number = characterRangeTypes.length;
        let splittedText: string[] = [];
        if (isNullOrUndefined(text) || text === '') {
            return splittedText;
        }

        let lastLtrIndex: number = -1;
        let ltrText: string = '';
        let rtlText: string = '';
        let wordSplitChars: string = '';
        let numberText: string = '';
        const isHebrewText: boolean = !isNullOrUndefined(isPrevHebrewText) && isPrevHebrewText.value;
        // A hyphen between two numbers is kept as a single unit when it follows Hebrew text.
        const isHebrewHyphen: (separator: string) => boolean = (separator: string): boolean => isHebrewText && separator === '-';
        let hasNumberWithSeparatorPattern: boolean = !isNullOrUndefined(isPrevLTRText.value) && isPrevLTRText.value && isTextBidi && /^\d+(\.\d+)+$/.test(text);

        for (let i: number = 0; i < text.length; i++) {
            let currentCharacterType: number = 0;
            let separateEachWordSplitChars: boolean = false;

            if ((!isNullOrUndefined(isPrevLTRText.value) ? (!isPrevLTRText.value || (!isNullOrUndefined(isPrevLTRBidi.value) && !isPrevLTRBidi.value && isTextBidi && !hasNumberWithSeparatorPattern)) : isTextBidi) && this.isNumber(text[i])) {
                numberText += text[i];
                currentCharacterType = 4;
            } else if (this.isWordSplitChar(text[i])) {
                currentCharacterType = 2;
                if (separateEachWordSplitChars = (isTextBidi || (text.charCodeAt(i) == 32 && wordSplitChars == ''))) {
                    wordSplitChars += text[i];
                } else {
                    wordSplitChars += text[i];
                }
            } else if (this.isRTLText(text[i]) && !this.isNumber(text[i])) {
                isPrevLTRText.value = false;
                hasRTLCharacter.value = true;
                if (!isNullOrUndefined(isPrevHebrewText)) {
                    isPrevHebrewText.value = /[\u0590-\u05FF\uFB1D-\uFB4F]/.test(text[i]);
                }
                rtlText += text[i];
                currentCharacterType = 1;
            } else {
                isPrevLTRText.value = true;
                isPrevLTRBidi.value = isTextBidi;
                ltrText += text[i];
            }

            if (numberText != '' && currentCharacterType != 4) {
                splittedText.push(numberText);
                characterRangeTypes.push(CharacterRangeType.Number);
                numberText = '';
            }

            if (rtlText != '' && currentCharacterType != 1) {
                splittedText.push(rtlText);
                characterRangeTypes.push(CharacterRangeType.RightToLeft);
                rtlText = '';
            }

            if (ltrText != '' && currentCharacterType != 0) {
                splittedText.push(ltrText);
                lastLtrIndex = splittedText.length - 1;
                characterRangeTypes.push(CharacterRangeType.LeftToRight);
                ltrText = '';
            }

            if (wordSplitChars != '' && (currentCharacterType != 2 || separateEachWordSplitChars)) {
                splittedText.push(wordSplitChars);
                characterRangeTypes.push(CharacterRangeType.WordSplit);
                wordSplitChars = '';
            }
        }

        if (numberText != '') {
            splittedText.push(numberText);
            characterRangeTypes.push(CharacterRangeType.Number);
        } else if (rtlText != '') {
            splittedText.push(rtlText);
            characterRangeTypes.push(CharacterRangeType.RightToLeft);
        } else if (ltrText != '') {
            splittedText.push(ltrText);
            lastLtrIndex = splittedText.length - 1;
            characterRangeTypes.push(CharacterRangeType.LeftToRight);
        } else if (wordSplitChars != '') {
            splittedText.push(wordSplitChars);
            characterRangeTypes.push(CharacterRangeType.WordSplit);
        }

        if (hasRTLCharacter.value || (!isNullOrUndefined(isPrevLTRText.value) && !isPrevLTRText.value)) {
            for (let i = 1; i < splittedText.length; i++) {
                //Combines the consecutive LTR, RTL, and Number (Number get combined only if it's splitted by non reversing characters (.,:)) 
                //along with single in-between word split character.
                let charType: CharacterRangeType = characterRangeTypes[i + charTypeIndex];
                if (charType == CharacterRangeType.WordSplit && splittedText[i].length == 1
                    && i + charTypeIndex + 1 < characterRangeTypes.length
                    && characterRangeTypes[i + charTypeIndex - 1] != CharacterRangeType.WordSplit
                    && (characterRangeTypes[i + charTypeIndex - 1] != CharacterRangeType.Number
                        //Else handled to combine consecutive number when text bidi is false and middle word split character is not white space.
                        || TextHelper.isNumberNonReversingCharacter(splittedText[i], isTextBidi)
                        || isHebrewHyphen(splittedText[i]))
                    && characterRangeTypes[i + charTypeIndex - 1] == characterRangeTypes[i + charTypeIndex + 1]) {
                    splittedText[i - 1] = splittedText[i - 1] + splittedText[i] + splittedText[i + 1];
                    splittedText.splice(i, 1);
                    splittedText.splice(i, 1);
                    characterRangeTypes.splice(i + charTypeIndex, 1);
                    characterRangeTypes.splice(i + charTypeIndex, 1);
                    i--;
                }
            }
        } else if (lastLtrIndex != -1) {
            if (isTextBidi) {
                for (let i = 1; i < lastLtrIndex; i++) {
                    //Combines the first and last LTR along with all in-between splited text's.
                    let charType: CharacterRangeType = characterRangeTypes[i + charTypeIndex];
                    if (charType == CharacterRangeType.WordSplit && i < lastLtrIndex
                        && characterRangeTypes[i + charTypeIndex - 1] == CharacterRangeType.LeftToRight) {
                        ltrText = '';
                        for (let j = i + 1; j <= lastLtrIndex; j++) {
                            ltrText += splittedText[j];
                            splittedText.splice(j, 1);
                            characterRangeTypes.splice(j + charTypeIndex, 1);
                            j--;
                            lastLtrIndex--;
                        }

                        splittedText[i - 1] = splittedText[i - 1] + splittedText[i] + ltrText;
                        splittedText.splice(i, 1);
                        characterRangeTypes.splice(i + charTypeIndex, 1);
                        i--;
                        lastLtrIndex--;
                    }
                }
            } else {
                //Return the input text if text bidi is false.
                splittedText.length = 0;
                splittedText.push(text);
            }
        } else if (!isTextBidi) {
            //Return the input text if text bidi is false.
            splittedText.length = 0;
            splittedText.push(text);
        }


        if (isTextBidi) {
            for (let i = 1; i < splittedText.length; i++) {
                //Combines the consecutive LTR, RTL, and Number (Number get combined only if it's splitted by non reversing characters (.,:)
                //or if it's lang attribute is represent a RTL language)
                //along with single in-between number non reversing word split character.
                let charType: CharacterRangeType = characterRangeTypes[i + charTypeIndex];
                if (charType == CharacterRangeType.WordSplit && splittedText[i].length == 1
                    && i + charTypeIndex + 1 < characterRangeTypes.length
                    && characterRangeTypes[i + charTypeIndex - 1] != CharacterRangeType.WordSplit
                    && (characterRangeTypes[i + charTypeIndex - 1] != CharacterRangeType.Number
                        || TextHelper.isNumberNonReversingCharacter(splittedText[i], isTextBidi) || !isRTLLang
                        || isHebrewHyphen(splittedText[i]))
                    && characterRangeTypes[i + charTypeIndex - 1] == characterRangeTypes[i + charTypeIndex + 1]) {
                    splittedText[i - 1] = splittedText[i - 1] + splittedText[i] + splittedText[i + 1];
                    splittedText.splice(i, 1);
                    splittedText.splice(i, 1);
                    characterRangeTypes.splice(i + charTypeIndex, 1);
                    characterRangeTypes.splice(i + charTypeIndex, 1);
                    i--;
                }
                //Combines the Number along with single non-word split characters (% $ #).
                else if (charType == CharacterRangeType.WordSplit
                    && characterRangeTypes[i + charTypeIndex - 1] == CharacterRangeType.Number
                    && this.isNonWordSplitCharacter(splittedText[i]) && !isRTLLang) {
                    splittedText[i - 1] = splittedText[i - 1] + splittedText[i];
                    splittedText.splice(i, 1);
                    characterRangeTypes.splice(i + charTypeIndex, 1);
                    i--;
                }
                //Combines the consecutive LTR and Number
                else if (charType == CharacterRangeType.LeftToRight
                    && !(isHebrewText && /\d-\d$/.test(splittedText[i - 1]))
                    && (characterRangeTypes[i + charTypeIndex - 1] == CharacterRangeType.Number
                        || characterRangeTypes[i + charTypeIndex - 1] == CharacterRangeType.LeftToRight)) {
                    splittedText[i - 1] = splittedText[i - 1] + splittedText[i];
                    characterRangeTypes[i + charTypeIndex - 1] = CharacterRangeType.LeftToRight;
                    splittedText.splice(i, 1);
                    characterRangeTypes.splice(i + charTypeIndex, 1);
                    i--;
                }
            }
        }
        return splittedText;
    }

    /**
     * @private
     */
    public isRightToLeftLanguage(lang: number): boolean {
        return (lang == 14337 || lang == 15361 || lang == 5121 || lang == 3073 || lang == 2049 ||
            lang == 11265 || lang == 13313 || lang == 12289 || lang == 4097 || lang == 8193 ||
            lang == 16385 || lang == 1025 || lang == 10241 || lang == 7169 || lang == 9217 || lang == 10655);
    }

    private isNumber(ch: string): boolean {
        if (!isNaN(parseInt(ch, 10))) {
            //This logic works for universal digits 0 to 9.
            return true;
        } else if (ch >= String.fromCharCode(1632) && ch <= String.fromCharCode(1641)) {
            //This logic works for ARABIC-INDIC DIGIT
            return true;
        } else if (ch >= String.fromCharCode(1776) && ch <= String.fromCharCode(1785)) {
            //This logic works for EXTENDED ARABIC-INDIC DIGIT
            return true;
        } else {
            //TODO: Extend this for language specific 
            return false;
        }
    }
    /**
     * @private
     */
    public isWordSplitChar(character: string): boolean {
        for (let i: number = 0; i < TextHelper.wordSplitCharacters.length; i++) {
            if (TextHelper.wordSplitCharacters[i] === character) {
                return true;
            }
        }
        return false;
    }
    /**
     * @private
     */
    public static isNumberNonReversingCharacter(character: string, isTextBidi: boolean): boolean {
        for (let i: number = 0; i < TextHelper.numberNonReversingCharacters.length; i++) {
            let ch: string = TextHelper.numberNonReversingCharacters[i];
            if (character[0] == ch && (ch.charCodeAt(0) == 47 ? !isTextBidi : true)) {
                return true;
            }
        }
        return false;
    }
    /**
     * @private
     */
    public isNonWordSplitCharacter(character: string): boolean {
        let isNonWordSplitChar: boolean = false;
        for (let i = 0; i < character.length; i++) {
            let charCode: number = character.charCodeAt(i);
            //Consider a (% $ #) as non-word split characters
            if (charCode == 35 || charCode == 36 || charCode == 37) {
                isNonWordSplitChar = true;
            } else {
                isNonWordSplitChar = false;
                break;
            }
        }
        return isNonWordSplitChar;
    }
    public getFontNameToRender(scriptType: FontScriptType, charFormat: WCharacterFormat): string {
        if (!isNullOrUndefined(scriptType)) {
            if (charFormat.bidi || charFormat.complexScript) {
                return this.getFontNameBidiToRender(scriptType, charFormat);
            } else {
                if ((this.isEastAsiaScript(scriptType) || (charFormat.fontHintType === 'EastAsia' && scriptType === FontScriptType.SpecialCharacter)) && !isNullOrUndefined(charFormat.fontFamilyFarEast))
                    return this.getFontNameEAToRender(scriptType, charFormat);

                else
                    return this.getFontNameAsciiToRender(scriptType, charFormat);
            }
        } else {
            return charFormat.fontFamily;
        }
    }
    /// <summary>
    /// Check whether specified script is EastAsia script or not.
    /// </summary>
    /// <param name="scriptType">Represent a FontScriptType to check.</param>
    /// <returns></returns>
    private isEastAsiaScript(scriptType: FontScriptType): boolean
    {
        return scriptType == FontScriptType.Japanese || scriptType == FontScriptType.Korean
            || scriptType == FontScriptType.Chinese;
    }
            /// <summary>
        /// Get the font name East Asia to render
        /// </summary>
        /// <param name="scriptType">Represent a CharacterRangeType.</param>
        /// <returns>Returns a eastAsia font name to draw the text.</returns>
        private getFontNameEAToRender(scriptType: FontScriptType, charFormat: WCharacterFormat)
        {            
            let fontName: string = charFormat.fontFamilyFarEast;
            if (isNullOrUndefined(fontName) || LayoutHelperMethods.isThemeFont(fontName))
                return this.getFontNameFromTheme(charFormat, fontName, scriptType, "EastAsia");
            else
                return fontName;
        }
        private getFontNameAsciiToRender(scriptType: FontScriptType, charFormat: WCharacterFormat)
        {
            let fontName: string = charFormat.fontFamilyAscii;
            if (LayoutHelperMethods.isThemeFont(fontName))
                return this.getFontNameFromTheme(charFormat, fontName, scriptType, "Default");
            else
                return charFormat.fontFamily;
        }
    private getFontNameBidiToRender(scriptType: FontScriptType, charFormat: WCharacterFormat)
    
            {
                //If CharacterFormat.Bidi is true, then font is determined in the order: FontNameBidi, Script-Arab, font scheme(latin, ea, cs), default font (Times New Roman)
                //CharacterRangeType of a text and FontHintType (IdctHint) has no impact in this behavior.
                //Note: Behavior is traced using Word version 1808 (build 10730.20304)
                //Determines the font nmae to used for RTL characters based on its script from direct or font scheme (Document theme file)
                let fontName: string = charFormat.fontFamilyBidi;
                if (!isNullOrUndefined(fontName) || LayoutHelperMethods.isThemeFont(fontName))
                    return this.getFontNameFromTheme(charFormat, fontName, scriptType, "CS");
                else
                    return fontName;
            }

        private getFontNameFromTheme(charFormat: WCharacterFormat, fontName:string,  scriptType:FontScriptType, hintType: FontHintType): string
        {            
            let fontScheme: FontScheme;
            if(this.documentHelper.hasThemes && !isNullOrUndefined(this.documentHelper.themes) && !isUndefined(this.documentHelper.themes.fontScheme))
                 fontScheme = this.documentHelper.themes.fontScheme;

            if (fontName == "majorAscii" || fontName == "majorBidi" || fontName == "majorEastAsia" || fontName == "majorHAnsi")
            {
                let majorFontScheme: MajorMinorFontScheme;
                if (fontScheme != null && fontScheme.majorFontScheme != null) {
                    majorFontScheme = fontScheme.majorFontScheme;
                }
                fontName = this.updateFontNameFromTheme(charFormat, majorFontScheme, scriptType, fontName, hintType);
            }
            else if (fontName == "minorAscii" || fontName == "minorBidi" || fontName == "minorEastAsia" || fontName == "minorHAnsi")
            {
                let minorFontScheme: MajorMinorFontScheme;
                if (fontScheme != null && fontScheme.majorFontScheme != null) {
                    minorFontScheme = fontScheme.minorFontScheme;
                }
                fontName = this.updateFontNameFromTheme(charFormat, minorFontScheme, scriptType, fontName, hintType);
            }
            if (isNullOrUndefined(fontName) || fontName === '' || LayoutHelperMethods.isThemeFont(fontName))
                //Gets the default font (Times New Roman)
                fontName = defaultFont;
            return fontName;
        }

                /// <summary>
        /// Update a font name from theme, based on FontHintType.
        /// </summary>
        /// <param name="majorMinorFontScheme"></param>
        /// <param name="scriptType"></param>
        /// <param name="fontName"></param>
        /// <param name="hintType"></param>
        private updateFontNameFromTheme(charFormat: WCharacterFormat, majorMinorFontScheme: MajorMinorFontScheme, scriptType: FontScriptType, fontName: string, hintType: FontHintType): string 
        {
            //Script-Arab, font scheme(latin, ea, cs), default font (Times New Roman)
            let fontNameFromTheme: string = "";
            //Gets font from font scheme(latin, ea, cs) of document theme.
            if (majorMinorFontScheme != null && majorMinorFontScheme.fontSchemeList != null
                && majorMinorFontScheme.fontSchemeList.length > 0)
            {
                 majorMinorFontScheme.fontSchemeList.forEach((fontSchemeStruct: FontSchemeStruct) => {
                    
                        if (fontSchemeStruct.name == "cs" && (fontName == "majorBidi" || fontName == "minorBidi"))
                            fontNameFromTheme = fontSchemeStruct.typeface;
                        else if (fontSchemeStruct.name == "ea" && (fontName == "majorEastAsia" || fontName == "minorEastAsia"))
                            fontNameFromTheme = fontSchemeStruct.typeface;
                        else if (fontSchemeStruct.name == "latin" && (fontName == "majorAscii" || fontName == "majorHAnsi"
                            || fontName == "minorAscii" || fontName == "minorHAnsi"))
                            fontNameFromTheme = fontSchemeStruct.typeface;
                    
                 })
                
            }
            if (majorMinorFontScheme != null && majorMinorFontScheme.fontTypeface != null)
            {
                if (hintType == "CS")
                {
                    // //If it's an complex script and "themeFontLang" element has a "bidi" attribute, then we need to locate the font name
                    // //from the "theme.xml" for the language specified by the bidi attribute
                    // if (charFormat.complexScript && Document != null && Document.Settings.ThemeFontLanguages != null &&
                    //     Document.Settings.ThemeFontLanguages.HasValue(WCharacterFormat.LidBiKey))
                    // {
                    //     fontName = this.getFontNameWithFontScript(majorMinorFontScheme, Document.Settings.ThemeFontLanguages.LocaleIdBidi, hintType);
                    //     if (fontName != null)
                    //         fontNameFromTheme = fontName;
                    // }
                    //If the font name is mentioned as Ascii or HAnsi, then we need to get the font name from Latin.
                    if (!charFormat.complexScript && (!charFormat.bidi && (fontName === "majorAscii" || fontName === "majorHAnsi" || fontName === "minorAscii" || fontName === "minorHAnsi"))
                        || (charFormat.bidi && (fontName === "majorHAnsi" || fontName === "minorHAnsi"))) {
                        fontName = fontNameFromTheme;
                    }
                    //To-Do: Have to implement the font name retrieval behavior, when a bidi attribute is not available in theme.
                    else if (majorMinorFontScheme.fontTypeface.containsKey('Arab')) {
                        //map(object => object.id).indexOf('c');
                        //Gets the Arab-script (language) based font from font scheme (theme)
                        fontNameFromTheme = majorMinorFontScheme.fontTypeface.get('Arab');
                    }
                }
                else if (hintType == "EastAsia")
                {
                    if (!isNullOrUndefined(this.documentHelper.themeFontLanguage)) {
                        fontName = this.getFontNameWithFontScript(majorMinorFontScheme, this.documentHelper.themeFontLanguage.localeIdFarEast, hintType);
                        if (!isNullOrUndefined(fontName)) {
                            fontNameFromTheme = fontName;
                        }
                        //When font information is not available at the file level, Microsoft Word uses the following fonts as the default font for the respective language.
                        // else if (isNullOrUndefined(fontNameFromTheme))
                        // {
                        //     LocaleIDs lang = (LocaleIDs)Document.Settings.ThemeFontLanguages.LocaleIdFarEast;
                        //     if (lang == LocaleIDs.zh_CN)
                        //         fontNameFromTheme = "SimSun";
                        //     else if (lang == LocaleIDs.ko_KR)
                        //         fontNameFromTheme = "Batang";
                        //     else if (lang == LocaleIDs.ja_JP)
                        //         fontNameFromTheme = "MS Mincho";
                        // }
                    }
                }
                else if ((isNullOrUndefined(fontNameFromTheme) || fontNameFromTheme === '') && !isNullOrUndefined(this.documentHelper.themeFontLanguage) && (fontName === "minorBidi" || fontName === "majorBidi")) {
                    return fontName = this.getFontNameWithFontScript(majorMinorFontScheme, this.documentHelper.themeFontLanguage.localeIdBidi, hintType);
                }
            }
            
            if (isNullOrUndefined(fontNameFromTheme))
                //Gets the default font (Times New Roman)
                fontNameFromTheme = defaultFont;

            fontName = fontNameFromTheme;
            return fontName;
        }
        // /// <summary>
        // /// Gets the font name from a theme part for the specified font script.
        // /// </summary>
    private getFontNameWithFontScript(majorMinorFontScheme: MajorMinorFontScheme, localeID: number, hintType: FontHintType): string {
        let fontName: string = null;
        //To-Do: Should extend this behavior deponds on the localeID.
        let lang: string = localeID.toString();
        let fontTypeFaces: Dictionary<string, string> = majorMinorFontScheme.fontTypeface;
        //Gujarati
        //If lang script is "gu-IN" or "gu", we should retrive the "Gujr" font from a theme part.
        if ((lang == 'gu_IN' || localeID == 1095) && fontTypeFaces.containsKey("Gujr"))
            fontName = fontTypeFaces.get("Arab");
        //Hindi
        //If lang script is "hi-IN" or "hi", we should retrive the "Deva" font from a theme part.
        //Marathi
        //If lang script is "mr-IN" or "mr", we should retrive the "Deva" font from a theme part.
        else if ((lang == 'hi_IN' || lang == 'mr_IN' || localeID == 1081 || localeID == 1102)
            && fontTypeFaces.containsKey("Deva"))
            fontName = fontTypeFaces.get("Arab");
        //Korean
        //If lang script is "ko-KR" or "ko", we should retrive the "Hang" font from a theme part.
        else if ((lang == 'ko_KR' || localeID == 1042) && fontTypeFaces.containsKey("Hang"))
            fontName = fontTypeFaces.get("Arab");
        //Chinese - Simplified
        //If lang script is "zh-CN", "zh-SG" or "zh", we should retrive the "Hans" font from a theme part.
        else if ((lang == 'zh_CN' || lang == 'zh_SG' || localeID == 2052) && fontTypeFaces.containsKey("Hans"))
            fontName = fontTypeFaces.get("Hans");
        //Chinese - Traditional
        //If lang script is "zh-TW", "zh-HK", or "zh-MO", we should retrive the "Hant" font from a theme part.
        else if ((lang == 'zh_TW' || lang == 'zh_HK' || lang == 'zh_MO')
            && fontTypeFaces.containsKey("Hant"))
            fontName = fontTypeFaces.get("Arab");
        //Japanese
        //If lang script is "ja-JP" or "ja", we should retrive the "Jpan" font from a theme part.
        else if ((lang == 'ja_JP' || localeID == 1041) && fontTypeFaces.containsKey("Jpan"))
            fontName = fontTypeFaces.get("Arab");
        //Tamil
        //If lang script is "ta-IN" or "ta", we should retrive the "Taml" font from a theme part.
        else if ((lang == 'ta_IN' || localeID == 1097) && fontTypeFaces.containsKey("Taml"))
            fontName = fontTypeFaces.get("Arab");
        //Telugu
        //If lang script is "te-IN" or "te", we should retrive the "Telu" font from a theme part.
        else if ((lang == 'te_IN' || localeID == 1098) && fontTypeFaces.containsKey("Telu"))
            fontName = fontTypeFaces.get("Arab");
        //Hebrew
        //If lang script is "he-IL" or "he", we should retrive the "Hebr" font from a theme part.
        else if ((lang == 'he_IL' || lang == 'yi_Hebr' || localeID == 1037) && fontTypeFaces.containsKey("Hebr"))
            fontName = fontTypeFaces.get("Arab");
        //Thai
        //If lang script is "th_TH" or "th", we should retrive the "Thai" font from a theme part.
        else if ((lang == 'th_TH' || localeID == 1054) && fontTypeFaces.containsKey("Thai"))
            fontName = fontTypeFaces.get("Thai");
        //Arabic
        else if (hintType == "CS" && fontTypeFaces.containsKey("Arab"))
            fontName = fontTypeFaces.get("Arab");

        return fontName;
    }

    public destroy(): void {
        this.documentHelper = undefined;
        this.context = undefined;
        this.paragraphMarkInfo = {};
        this.paragraphMarkInfo = undefined;
    }
}