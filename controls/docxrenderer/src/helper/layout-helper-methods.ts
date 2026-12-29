import { isNullOrUndefined, NumberFormatOptions, Internationalization, DateFormatOptions, SanitizeHtmlHelper } from '@syncfusion/ej2-base';
import { ZipArchive, ZipArchiveItem } from '@syncfusion/ej2-compression';
import { LineWidget, ElementBox, BodyWidget, ParagraphWidget, TextElementBox, TableRowWidget, TableCellWidget, TableWidget, ListTextElementBox, ImageElementBox, Widget, FieldElementBox, CommentCharacterElementBox, CommentElementBox, MentionDataEditInfo, ShapeBase } from '../page';
import { WCharacterFormat, WCellFormat, WParagraphFormat, WBorder, WBorders } from '../format/index';
import { HighlightColor, TextFormFieldType, CheckBoxSizeType, RevisionType, CollaborativeEditingAction, BaselineAlignment, Underline, Strikethrough, BiDirectionalOverride, BreakClearType, LineStyle, TextAlignment, LineSpacingType, OutlineLevel, VerticalAlignment, FontHintType } from '../base/types';
import { Dictionary } from '../base/dictionary';
import { boldProperty, italicProperty, fontSizeProperty, fontFamilyProperty, underlineProperty, underlineColorProperty, fontHintTypeProperty, strikethroughProperty, baselineAlignmentProperty, highlightColorProperty, fontColorProperty, styleNameProperty, bidiProperty, bdoProperty, boldBidiProperty, italicBidiProperty, fontSizeBidiProperty, fontFamilyBidiProperty, allCapsProperty, localeIdBidiProperty, localeIdProperty, complexScriptProperty, fontFamilyAsciiProperty, characterSpacingProperty, scalingProperty, hiddenProperty, fontFamilyFarEastProperty, fontFamilyNonFarEastProperty, bordersProperty, leftIndentProperty, rightIndentProperty, firstLineIndentProperty, textAlignmentProperty, beforeSpacingProperty, afterSpacingProperty, spaceBeforeAutoProperty, spaceAfterAutoProperty, lineSpacingProperty, lineSpacingTypeProperty, outlineLevelProperty, keepLinesTogetherProperty, keepWithNextProperty, contextualSpacingProperty, widowControlProperty, topProperty, leftProperty, rightProperty, bottomProperty, horizontalProperty, verticalProperty, colorProperty, hasNoneStyleProperty, lineStyleProperty, lineWidthProperty, shadowProperty, spaceProperty, inlinesProperty, characterFormatProperty, textProperty, fieldTypeProperty, hasFieldEndProperty, localeIdFarEastProperty, ligatureProperty,  specVanishProperty } from '../base/keywords';

/**
 * @private
 */
export class LayoutHelperMethods {
    /**
     * Check if the line widget has image with underline
     *
     * @private
     * @param {LineWidget} lineWidget input line widget to check if it has image with underline
     * @returns {boolean} weather line widget has image with underline or not
     */
    /* eslint-disable  */
    public static containsUnderlinedImage(lineWidget: LineWidget): boolean {
        let isImageHasUnderline: boolean = false;
        for (let i: number = 0; i < lineWidget.children.length; i++) {
            const elementBox: ElementBox = lineWidget.children[i] as ElementBox;
            if (elementBox instanceof TextElementBox || elementBox instanceof ListTextElementBox || elementBox instanceof FieldElementBox) {
                return false; //If line has text, no need to check for underline in image
            } else if (elementBox instanceof ImageElementBox) {
                // Check if the image has underline or track changes insertion
                isImageHasUnderline = (elementBox.getAllRevision().length > 0 && elementBox.getRevision(0).revisionType === 'Insertion')
                    || (elementBox.characterFormat && elementBox.characterFormat.underline !== 'None');
            }
        }
        return isImageHasUnderline;
    }
    /**
     * Check given string is a valid either roman or arabic number
     *
     * @private
     * @param {string} input input string value to check if it is a number
     * @returns {boolean} weather given string is a number or not
     */
    public static checkTextFormat(input: string): boolean {
        // Regular expression patterns for Roman and Arabic numerals
        const romanPattern: RegExp = /^(M{0,3})(CM|CD|D?C{0,3})(XC|XL|L?X{0,3})(IX|IV|V?I{0,3})$/i;
        const arabicPattern: RegExp = /^[0-9]+$/;
        // Check if the input matches either pattern
        if (romanPattern.test(input) || arabicPattern.test(input)) {
            return true;
        } else {
            return false;
        }
    }

        public static convertRgbToHex(value: number): string {
            const hex = value.toString(16);
            return hex.length === 1 ? '0' + hex : hex;
        }
    
        public static getHighlightColorCode(highlightColor: HighlightColor): string {
            let color: string = '#ffffff';
            switch (highlightColor) {
            case 'Yellow': color = '#ffff00';
                break;
            case 'BrightGreen': color = '#00ff00';
                break;
            case 'Turquoise': color = '#00ffff';
                break;
            case 'Pink': color = '#ff00ff';
                break;
            case 'Blue': color = '#0000ff';
                break;
            case 'Red': color = '#ff0000';
                break;
            case 'DarkBlue': color = '#000080';
                break;
            case 'Teal': color = '#008080';
                break;
            case 'Green': color = '#008000';
                break;
            case 'Violet': color = '#800080';
                break;
            case 'DarkRed': color = '#800000';
                break;
            case 'DarkYellow': color = '#808000';
                break;
            case 'Gray50': color = '#808080';
                break;
            case 'Gray25': color = '#c0c0c0';
                break;
            case 'Black': color = '#000000';
                break;
            }
            return color;
        }
        public static isVeryDark(backColor: string): boolean {
            const backgroundColor: string = backColor.substring(1);
            const r: number = parseInt(backgroundColor.substr(0, 2), 16);
            const g: number = parseInt(backgroundColor.substr(2, 2), 16);
            const b: number = parseInt(backgroundColor.substr(4, 2), 16);
            const contrast: number = ((r * 299) + (g * 587) + (b * 114)) / 1000;
            return contrast <= 60;
        }
        public static getColor(color: string): string {
            if (color.length > 0) {
                if (color[0] === '#') {
                    if (color.length > 7) {
                        return color.substr(0, 7);
                    }
                }
            }
            return color;
        }

    /**
     * @returns {any} returns any type
     * Get the SFDT document from the optimized SFDT.
     * @param {any} json accepts a json file
     * @public
     */
    public static getSfdtDocument(json: any): any {
        json = (json instanceof Object) ? json : JSON.parse(json);
        if (!isNullOrUndefined(json.sfdt)) {
            const zipArchive: ZipArchive = new ZipArchive();
            zipArchive.open(JSON.stringify(json.sfdt));
            const zipItem: ZipArchiveItem = zipArchive.items[0] as ZipArchiveItem;
            const value: Uint8Array = new Uint8Array(zipItem.data as ArrayBuffer);
            const str: string = new TextDecoder('utf-8').decode(value);
            json = JSON.parse(str);
        }
        // json = JSON.parse(this.sanitizeString(JSON.stringify(json)));
        return json;
    }

    /* eslint-disable @typescript-eslint/no-explicit-any */
    public static indexOfAny(text: string, wordSplitCharacter: string[]): any {
        let index: any = undefined;
        for (let j: number = 0; j < wordSplitCharacter.length; j++) {
            const temp: number = text.indexOf(wordSplitCharacter[parseInt(j.toString(), 10)]);
            if (temp !== -1 && isNullOrUndefined(index)) {
                index = temp;
            } else if (temp !== -1 && temp < index) {
                index = temp;
            }
        }
        return isNullOrUndefined(index) ? -1 : index;
    }

    public static convertHexToRgb(colorCode: string): any  {
        let r: number;
        let g: number;
        let b: number;
        if (colorCode) {
            colorCode = colorCode.replace(/[^0-9A-â€Œâ€‹F]/gi, '');   // To remove # from color code string.
            const colCodeNo: number = parseInt(colorCode, 16);
            if (colorCode.length === 8) {
                r = (colCodeNo >> 32) & 255;
                g = (colCodeNo >> 16) & 255;
                b = (colCodeNo >> 8) & 255;
            } else if (colorCode.length === 6) {
                r = (colCodeNo >> 16) & 255;
                g = (colCodeNo >> 8) & 255;
                b = colCodeNo & 255;
            }
            return { 'r': r, 'g': g, 'b': b };
        }
        return undefined;
    }
    public static convertPointToPixel(point?: number): number {
        const value: number = point !== undefined ? point : 0;
        const roundedPoint: number = LayoutHelperMethods.round(value, 5);
        const pixel: number = LayoutHelperMethods.round((roundedPoint * 96 / 72), 5);
        return pixel;
    }

    public static convertPixelToPoint(pixel?: number): number {
        const value: number = pixel !== undefined ? pixel : 0;
        const point: number = LayoutHelperMethods.round((value * 72 / 96), 5);
        return point;
    }

    public static isLinkedFieldCharacter(inline: ElementBox): boolean {
        if (inline instanceof FieldElementBox && (inline as FieldElementBox).fieldType === 0) {
            return !isNullOrUndefined(inline.fieldEnd);
        } else if (inline instanceof FieldElementBox && (inline as FieldElementBox).fieldType === 2) {
            return !isNullOrUndefined(inline.fieldBegin) && !isNullOrUndefined(inline.fieldEnd);
        } else {
            return !isNullOrUndefined((inline as FieldElementBox).fieldBegin);
        }
    }
    /**
     * Removes white space in a string.
     *
     * @private
     * @param {string} text - Specifies text to trim.
     * @returns {string} - Returns modified text.
     */
    public static removeSpace(text: string): string {
        if (!isNullOrUndefined(text) && text.length !== 0) {
            for (let i: number = 0; i < text.length; i++) {
                if (text.charAt(i) === ' ') {
                    //replace the space by empty string in string
                    text = text.replace(' ', '');
                }
            }
        }
        return text;
    }
    /**
     * Trims white space at start of the string.
     *
     * @private
     * @param {string} text - Specifies text to trim.
     * @returns {string} - Returns modified text.
     */
    public static trimStart(text: string): string {
        let i: number = 0;
        for (i; i < text.length; i++) {
            if (text[parseInt(i.toString(), 10)] !== ' ') {
                break;
            }
        }
        return text.substring(i, text.length);
    }
    /**
     * Trims white space at end of the string.
     *
     * @private
     * @param {string} text - Specifies text to trim.
     * @returns {string} - Returns modified text.
     */
    public static trimEnd(text: string): string {
        let i: number = text.length - 1;
        for (i; i >= 0; i--) {
            if (text[parseInt(i.toString(), 10)] !== ' ') {
                break;
            }
        }
        return text.substring(0, i + 1);
    }
    /**
     * Checks whether string ends with whitespace.
     *
     * @private
     * @param {string} text - Specifies the text.
     * @returns {boolean} - Returns true if text ends with specified text.
     */
    public static endsWith(text: string): boolean {
        if (!isNullOrUndefined(text) && text.length !== 0) {
            return text[text.length - 1] === ' ';
        }
        return false;
    }

    public static addSpace(length: number): string {
        let str: string = '';
        if (length > 0) {
            for (let i: number = 0; i < length; i++) {
                str += ' ';
            }
        }
        return str;
    }
    public static getBoolValue(value: boolean): number
    {
        return value ? 1 : 0;
    }
    public static getBoolInfo(value: boolean, keywordIndex: number): any
    {
        if (keywordIndex === 1) {
            return this.getBoolValue(value);
        }else {
            return value;
        }

    }
    public static parseBoolValue(value: any): boolean {
       if (typeof value === 'string' || value instanceof String) {
            value = value.toString().toLowerCase();
            if (value === '' || value === 'f' || value === '0' || value === 'off' || value === 'false' || value === 'off') {
                return false;
            } else {
                return true;
            }
        }
        /* eslint-disable eqeqeq */
        else {
            if (value == 1) {
                return true;
            } else {
                return false;
            }
        }
    }
    /* eslint-enable eqeqeq */
    public static getBaselineAlignmentEnumValue(baselineAlignment: BaselineAlignment): number {
        switch (baselineAlignment) {
        case 'Normal':
            return 0;
        case 'Superscript':
            return 1;
        case 'Subscript':
            return 2;
        }
    }
    public static getFontHintTypeEnumValue(fontHintType: FontHintType): number {
        switch (fontHintType) {
        case 'Default':
            return 0;
        case 'EastAsia':
            return 1;
        case 'CS':
            return 2;
        }
    }
    public static getUnderlineEnumValue(underline: Underline): number {
        switch (underline) {
        case 'None':
            return 0;
        case 'Single':
            return 1;
        case 'Words':
            return 2;
        case 'Double':
            return 3;
        case 'Dotted':
            return 4;
        case 'Thick':
            return 5;
        case 'Dash':
            return 6;
        case 'DashLong':
            return 7;
        case 'DotDash':
            return 8;
        case 'DotDotDash':
            return 9;
        case 'Wavy':
            return 10;
        case 'DottedHeavy':
            return 11;
        case 'DashHeavy':
            return 12;
        case 'DashLongHeavy':
            return 13;
        case 'DotDashHeavy':
            return 14;
        case 'DotDotDashHeavy':
            return 15;
        case 'WavyHeavy':
            return 16;
        case 'WavyDouble':
            return 17;
        }
    }
    /* eslint-disable */
    public static getStrikeThroughEnumValue(strikethrough: Strikethrough): number {
        switch (strikethrough) {
            case 'None':
                return 0;
            case 'SingleStrike':
                return 1;
            case 'DoubleStrike':
                return 2;
        }
    }
    public static getHighlightColorEnumValue(highlightColor: HighlightColor | string): number | string {
        switch (highlightColor) {
            case 'NoColor':
                return 0;
            case 'Yellow':
                return 1;
            case 'BrightGreen':
                return 2;
            case 'Turquoise':
                return 3;
            case 'Pink':
                return 4;
            case 'Blue':
                return 5;
            case 'Red':
                return 6;
            case 'DarkBlue':
                return 7;
            case 'Teal':
                return 8;
            case 'Green':
                return 9;
            case 'Violet':
                return 10;
            case 'DarkRed':
                return 11;
            case 'DarkYellow':
                return 12;
            case 'Gray50':
                return 13;
            case 'Gray25':
                return 14;
            case 'Black':
                return 15;
            default:
                return highlightColor;
        }
    }
    public static getBiDirectionalOverride(biDirectionalOverride: BiDirectionalOverride): number {
        switch (biDirectionalOverride) {
            case 'None':
                return 0;
            case 'LTR':
                return 1;
            case 'RTL':
                return 2;
        }
    }


    /* eslint-disable */
    public static getOutlineLevelEnumValue(outlineLevel: OutlineLevel): number {
        switch (outlineLevel) {
            case 'BodyText':
                return 0;
            case 'Level1':
                return 1;
            case 'Level2':
                return 2;
            case 'Level3':
                return 3;
            case 'Level4':
                return 4;
            case 'Level5':
                return 5;
            case 'Level6':
                return 6;
            case 'Level7':
                return 7;
            case 'Level8':
                return 8;
            case 'Level9':
                return 9;
        }
    }
    
    /* eslint-disable */
    public static getTextAlignmentEnumValue(textAlignment: TextAlignment): number {
        switch (textAlignment) {
            case 'Left':
                return 0;
            case 'Center':
                return 1;
            case 'Right':
                return 2;
            case 'Justify':
                return 3;
        }
    }

    /* eslint-disable */
    public static getLineStyleEnumValue(lineStyle: LineStyle): number {
        switch (lineStyle) {
            case 'Single':
                return 0;
            case 'None':
                return 1;
            case 'Dot':
                return 2;
            case 'DashSmallGap':
                return 3;
            case 'DashLargeGap':
                return 4;
            case 'DashDot':
                return 5;
            case 'DashDotDot':
                return 6;
            case 'Double':
                return 7;
            case 'Triple':
                return 8;
            case 'ThinThickSmallGap':
                return 9;
            case 'ThickThinSmallGap':
                return 10;
            case 'ThinThickThinSmallGap':
                return 11;
            case 'ThinThickMediumGap':
                return 12;
            case 'ThickThinMediumGap':
                return 13;
            case 'ThinThickThinMediumGap':
                return 14;
            case 'ThinThickLargeGap':
                return 15;
            case 'ThickThinLargeGap':
                return 16;
            case 'ThinThickThinLargeGap':
                return 17;
            case 'SingleWavy':
                return 18;
            case 'DoubleWavy':
                return 19;
            case 'DashDotStroked':
                return 20;
            case 'Emboss3D':
                return 21;
            case 'Engrave3D':
                return 22;
            case 'Outset':
                return 23;
            case 'Inset':
                return 24;
            case 'Thick':
                return 25;
            case 'Cleared':
                return 26;
        }
    }

    /* eslint-disable */
    public static getLineSpacingTypeEnumValue(lineSpacing: LineSpacingType): number {
        switch (lineSpacing) {
            case 'Multiple':
                return 0;
            case 'AtLeast':
                return 1;
            case 'Exactly':
                return 2;
            case 'Single':
                return 3;
            case 'Double':
                return 4;
        }
    }

    /* eslint-disable */
    public static writeBorder(wBorder: WBorder, keywordIndex: number): any {
        let border: any = {};
        border[colorProperty[keywordIndex]] = wBorder.hasValue('color') ? wBorder.color : undefined;
        border[hasNoneStyleProperty[keywordIndex]] = wBorder.hasValue('hasNoneStyle') ? LayoutHelperMethods.getBoolInfo(wBorder.hasNoneStyle, keywordIndex) : undefined;
        border[lineStyleProperty[keywordIndex]] = wBorder.hasValue('lineStyle') ? 
        keywordIndex == 1 ? this.getLineStyleEnumValue(wBorder.lineStyle) : wBorder.lineStyle : undefined;
        border[lineWidthProperty[keywordIndex]] = wBorder.hasValue('lineWidth') ? wBorder.lineWidth : undefined;
        border[shadowProperty[keywordIndex]] = wBorder.hasValue('shadow') ? LayoutHelperMethods.getBoolInfo(wBorder.shadow, keywordIndex) : undefined;
        border[spaceProperty[keywordIndex]] = wBorder.hasValue('space') ? wBorder.space : undefined;
        return border;
    }

    /* eslint-disable */
    public static writeBorders(wBorders: WBorders, keywordIndex: number): any {
        let borders: any = {};
        borders[topProperty[keywordIndex]] = this.writeBorder(wBorders.getBorder('top'), keywordIndex);
        borders[leftProperty[keywordIndex]] = this.writeBorder(wBorders.getBorder('left'), keywordIndex);
        borders[rightProperty[keywordIndex]] = this.writeBorder(wBorders.getBorder('right'), keywordIndex);
        borders[bottomProperty[keywordIndex]] = this.writeBorder(wBorders.getBorder('bottom'), keywordIndex);
        borders[horizontalProperty[keywordIndex]] = this.writeBorder(wBorders.getBorder('horizontal'), keywordIndex);
        borders[verticalProperty[keywordIndex]] = this.writeBorder(wBorders.getBorder('vertical'), keywordIndex);
        return borders;
    }

    /* eslint-disable */
    public static writeParagraphFormat(paragraphFormat: WParagraphFormat, isInline: boolean, format: WParagraphFormat, keywordIndex?: number): void {
        keywordIndex = isNullOrUndefined(keywordIndex) ? 0 : keywordIndex;
        paragraphFormat[bordersProperty[keywordIndex]] = this.writeBorders(format.borders, keywordIndex);
        paragraphFormat[leftIndentProperty[keywordIndex]] = isInline ? format.leftIndent : format.getValue('leftIndent');
        paragraphFormat[rightIndentProperty[keywordIndex]] = isInline ? format.rightIndent : format.getValue('rightIndent');
        paragraphFormat[firstLineIndentProperty[keywordIndex]] = isInline ? format.firstLineIndent : format.getValue('firstLineIndent');
        paragraphFormat[textAlignmentProperty[keywordIndex]] = isInline ? 
        keywordIndex == 1 ? this.getTextAlignmentEnumValue(format.textAlignment): format.textAlignment : 
        keywordIndex == 1 ? this.getTextAlignmentEnumValue(format.getValue('textAlignment') as TextAlignment) : format.getValue('textAlignment') as TextAlignment;
        paragraphFormat[beforeSpacingProperty[keywordIndex]] = isInline ? format.beforeSpacing : format.getValue('beforeSpacing');
        paragraphFormat[afterSpacingProperty[keywordIndex]] = isInline ? format.afterSpacing : format.getValue('afterSpacing');
        paragraphFormat[spaceBeforeAutoProperty[keywordIndex]] = isInline ? LayoutHelperMethods.getBoolInfo(format.spaceBeforeAuto, keywordIndex) : format.getValue('spaceBeforeAuto');
        paragraphFormat[spaceAfterAutoProperty[keywordIndex]] = isInline ? LayoutHelperMethods.getBoolInfo(format.spaceAfterAuto, keywordIndex) : format.getValue('spaceAfterAuto');
        paragraphFormat[lineSpacingProperty[keywordIndex]] = isInline ? format.lineSpacing : format.getValue('lineSpacing');
        paragraphFormat[lineSpacingTypeProperty[keywordIndex]] = isInline ? 
        keywordIndex == 1 ? this.getLineSpacingTypeEnumValue(format.lineSpacingType): format.lineSpacingType : 
        keywordIndex == 1 ? this.getLineSpacingTypeEnumValue(format.getValue('lineSpacingType') as LineSpacingType): format.getValue('lineSpacingType') as LineSpacingType;
        paragraphFormat[styleNameProperty[keywordIndex]] = !isNullOrUndefined(format.baseStyle) ? format.baseStyle.name : undefined;
        paragraphFormat[outlineLevelProperty[keywordIndex]] = isInline ? 
        keywordIndex == 1 ? this.getOutlineLevelEnumValue(format.outlineLevel):format.outlineLevel : 
        keywordIndex == 1 ? this.getOutlineLevelEnumValue(format.getValue('outlineLevel') as OutlineLevel) : format.getValue('outlineLevel') as OutlineLevel;
        paragraphFormat[bidiProperty[keywordIndex]] = isInline ? LayoutHelperMethods.getBoolInfo(format.bidi, keywordIndex) : format.getValue('bidi');
        paragraphFormat[keepLinesTogetherProperty[keywordIndex]] = isInline ? LayoutHelperMethods.getBoolInfo(format.keepLinesTogether, keywordIndex) : format.getValue('keepLinesTogether');
        paragraphFormat[keepWithNextProperty[keywordIndex]] = isInline ? LayoutHelperMethods.getBoolInfo(format.keepWithNext, keywordIndex) : format.getValue('keepWithNext');
        paragraphFormat[contextualSpacingProperty[keywordIndex]] = isInline ? LayoutHelperMethods.getBoolInfo(format.contextualSpacing, keywordIndex) : format.getValue('contextualSpacing');
        paragraphFormat[widowControlProperty[keywordIndex]] = isInline ? LayoutHelperMethods.getBoolInfo(format.widowControl, keywordIndex) : format.getValue('widowControl');
    }

    /* eslint-disable */
    public static writeCharacterFormat(characterFormat: any, isInline: boolean, format: WCharacterFormat, keywordIndex?: number, isWriteAllValues?: boolean): void {
        keywordIndex = isNullOrUndefined(keywordIndex) ? 0 : keywordIndex;
        characterFormat[boldProperty[keywordIndex]] = isWriteAllValues? LayoutHelperMethods.getBoolInfo(format.bold, keywordIndex) : isInline ? LayoutHelperMethods.getBoolInfo(format.bold, keywordIndex) : format.getValue('bold');
        characterFormat[italicProperty[keywordIndex]] =  isWriteAllValues? LayoutHelperMethods.getBoolInfo(format.italic, keywordIndex) : isInline ? LayoutHelperMethods.getBoolInfo(format.italic, keywordIndex) : format.getValue('italic');
        characterFormat[fontSizeProperty[keywordIndex]] = isWriteAllValues? format.fontSize :isInline ? this.toWriteInline(format, 'fontSize') : format.getValue('fontSize');
        characterFormat[fontFamilyProperty[keywordIndex]] = isWriteAllValues? format.fontFamily :isInline ? this.toWriteInline(format, 'fontFamily') : format.getValue('fontFamily');
        characterFormat[underlineProperty[keywordIndex]] = isWriteAllValues? format.underline :isInline ? 
        keywordIndex == 1 ? LayoutHelperMethods.getUnderlineEnumValue(format.underline): format.underline : 
        keywordIndex == 1 ? LayoutHelperMethods.getUnderlineEnumValue(format.getValue('underline') as Underline): format.getValue('underline') as Underline;
        characterFormat[underlineColorProperty[keywordIndex]] = isWriteAllValues? format.underlineColor :isInline ? this.toWriteInline(format, 'underlineColor') : format.getValue('underlineColor');
        characterFormat[fontHintTypeProperty[keywordIndex]] = isWriteAllValues ? format.fontHintType : isInline ?
        keywordIndex == 1 ? LayoutHelperMethods.getFontHintTypeEnumValue(format.fontHintType) : (format.fontHintType) :
        keywordIndex == 1 ? LayoutHelperMethods.getFontHintTypeEnumValue(format.getValue('fontHintType') as FontHintType) : (format.getValue('fontHintType') as FontHintType);
        characterFormat[strikethroughProperty[keywordIndex]] = isWriteAllValues? format.strikethrough :isInline ? 
        keywordIndex == 1 ? LayoutHelperMethods.getStrikeThroughEnumValue(format.strikethrough) :(format.strikethrough) : 
        keywordIndex == 1 ? LayoutHelperMethods.getStrikeThroughEnumValue(format.getValue('strikethrough') as Strikethrough):(format.getValue('strikethrough') as Strikethrough);
        characterFormat[baselineAlignmentProperty[keywordIndex]] = isWriteAllValues? format.baselineAlignment :isInline ? 
        keywordIndex == 1 ? LayoutHelperMethods.getBaselineAlignmentEnumValue(format.baselineAlignment) :(format.baselineAlignment) : 
        keywordIndex == 1 ? LayoutHelperMethods.getBaselineAlignmentEnumValue(format.getValue('baselineAlignment') as BaselineAlignment):(format.getValue('baselineAlignment') as BaselineAlignment);
        characterFormat[highlightColorProperty[keywordIndex]] = isWriteAllValues? format.highlightColor :isInline ? 
        keywordIndex == 1 ? LayoutHelperMethods.getHighlightColorEnumValue(format.highlightColor) :(format.highlightColor) : 
        keywordIndex == 1 ? LayoutHelperMethods.getHighlightColorEnumValue(format.getValue('highlightColor') as HighlightColor):(format.getValue('highlightColor') as HighlightColor);
        characterFormat[fontColorProperty[keywordIndex]] = isWriteAllValues? format.fontColor :isInline ? this.toWriteInline(format, 'fontColor') : format.getValue('fontColor');
        characterFormat[styleNameProperty[keywordIndex]] = !isNullOrUndefined(format.baseCharStyle) ? format.baseCharStyle.name : undefined;
        characterFormat[bidiProperty[keywordIndex]] = isWriteAllValues? format.bidi :isInline ? LayoutHelperMethods.getBoolInfo(format.bidi, keywordIndex) : format.getValue('bidi');
        characterFormat[bdoProperty[keywordIndex]] = isWriteAllValues? format.bdo :isInline ? 
        keywordIndex == 1 ? LayoutHelperMethods.getBiDirectionalOverride(format.bdo): (format.bdo) : 
        keywordIndex == 1 ? LayoutHelperMethods.getBiDirectionalOverride(format.getValue('bdo') as BiDirectionalOverride): (format.getValue('bdo') as BiDirectionalOverride);
        characterFormat[boldBidiProperty[keywordIndex]] = isWriteAllValues? format.boldBidi :isInline ? LayoutHelperMethods.getBoolInfo(format.boldBidi, keywordIndex) : format.getValue('boldBidi');
        characterFormat[italicBidiProperty[keywordIndex]] = isWriteAllValues? format.italicBidi :isInline ? LayoutHelperMethods.getBoolInfo(format.italicBidi, keywordIndex) : format.getValue('italicBidi');
        characterFormat[fontSizeBidiProperty[keywordIndex]] = isWriteAllValues? format.fontSizeBidi :isInline ? format.fontSizeBidi : format.getValue('fontSizeBidi');
        characterFormat[fontFamilyBidiProperty[keywordIndex]] = isWriteAllValues? format.fontFamilyBidi :isInline ? format.fontFamilyBidi : format.getValue('fontFamilyBidi');
        characterFormat[allCapsProperty[keywordIndex]] = isWriteAllValues? format.allCaps :isInline ? LayoutHelperMethods.getBoolInfo(format.allCaps, keywordIndex) : format.getValue('allCaps');
        characterFormat[localeIdBidiProperty[keywordIndex]] = isWriteAllValues ? format.localeIdBidi : isInline ? format.localeIdBidi : format.getValue('localeIdBidi');
        characterFormat[ligatureProperty[keywordIndex]] = isWriteAllValues ? format.ligature : isInline ? format.ligature : format.getValue('ligature');
        characterFormat[localeIdProperty[keywordIndex]] = isWriteAllValues ? format.localeIdBidi : isInline ? format.localeIdAscii : format.getValue('localeIdAscii');
        characterFormat[localeIdFarEastProperty[keywordIndex]] = isWriteAllValues ? format.localeIdFarEast : isInline ? format.localeIdFarEast : format.getValue('localeIdFarEast');
        characterFormat[complexScriptProperty[keywordIndex]] = isWriteAllValues? format.complexScript :isInline ? LayoutHelperMethods.getBoolInfo(format.complexScript, keywordIndex) : format.getValue('complexScript');
        if (format.hasValue('hidden')) {
            characterFormat[hiddenProperty[keywordIndex]] = isWriteAllValues? format.hidden :isInline ? LayoutHelperMethods.getBoolInfo(format.hidden, keywordIndex) : format.getValue('hidden');
        }
        if (format.hasValue('specVanish')) {
            characterFormat[specVanishProperty[keywordIndex]] = isWriteAllValues ? format.specVanish : isInline ? LayoutHelperMethods.getBoolInfo(format.specVanish, keywordIndex) : format.getValue('specVanish');
        }
        characterFormat[fontFamilyAsciiProperty[keywordIndex]] = isWriteAllValues? format.fontFamilyAscii :isInline ? this.toWriteInline(format, 'fontFamilyAscii') : format.getValue('fontFamilyAscii');
        characterFormat[fontFamilyNonFarEastProperty[keywordIndex]] = isWriteAllValues? format.fontFamilyNonFarEast :isInline ? this.toWriteInline(format, 'fontFamilyNonFarEast') : format.getValue('fontFamilyNonFarEast');
        characterFormat[fontFamilyFarEastProperty[keywordIndex]] = isWriteAllValues? format.fontFamilyFarEast :isInline ? this.toWriteInline(format, 'fontFamilyFarEast') : format.getValue('fontFamilyFarEast');
        characterFormat[characterSpacingProperty[keywordIndex]] = isWriteAllValues? format.characterSpacing :isInline ? this.toWriteInline(format, 'characterSpacing') : format.getValue('characterSpacing');
        characterFormat[scalingProperty[keywordIndex]] = isWriteAllValues? format.scaling :isInline ? this.toWriteInline(format, 'scaling') : format.getValue('scaling');
        if (format.hasValue('fontFamily') || isWriteAllValues) {
            if (isNullOrUndefined(characterFormat[fontFamilyAsciiProperty[keywordIndex]])) {
                characterFormat[fontFamilyAsciiProperty[keywordIndex]] = format.fontFamily;
            }
            if (isNullOrUndefined(characterFormat[fontFamilyNonFarEastProperty[keywordIndex]])) {
                characterFormat[fontFamilyNonFarEastProperty[keywordIndex]] = format.fontFamily;
            }
        }
    }
    /// <summary>
    /// To check whether the font name is theme font or not.
    /// </summary>
    /// <param name="fontName">Specify the font name.</param>
    /// <returns>Returns true if the font name is represent a theme font.</returns>
    public static isThemeFont(fontName: string): boolean {
        return (fontName == "majorAscii" || fontName == "majorBidi" || fontName == "majorEastAsia"
            || fontName == "majorHAnsi" || fontName == "minorAscii" || fontName == "minorBidi" || fontName == "minorEastAsia"
            || fontName == "minorHAnsi");
    }
    public static toWriteInline(format: WCharacterFormat, propertyName: string): any {
        if (!isNullOrUndefined(format.ownerBase) && (format.ownerBase instanceof ElementBox)) {
            return format.hasValue(propertyName) ? format[propertyName] : format.getValue(propertyName);
        } else {
            return format[propertyName];
        }
    }
    /* eslint-enable */
    public static round(value: number, decimalDigits: number): number {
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

    public static reverseString(text: string): string {
        if (!isNullOrUndefined(text) && text !== '') {

            // return a new array
            const splitString: string[] = text.split('');
            // reverse the new created array
            const reverseString: string[] = splitString.reverse();
            // join all elements of the array into a string
            text = reverseString.join('');
        }
        return text;
    }

    public static formatClippedString(base64ImageString: string): ImageFormatInfo {
        let extension: string = '';
        let formatClippedString: string = '';
        if (this.startsWith(base64ImageString, 'data:image/svg+xml;base64,')) {
            extension = '.svg';
            formatClippedString = base64ImageString.replace('data:image/svg+xml;base64,', '');
        } else if (this.startsWith(base64ImageString, 'data:image/svg+xml;utf8,')) {
            extension = '.svg';
            formatClippedString = base64ImageString.replace('data:image/svg+xml;utf8,', '');
        } else if (this.startsWith(base64ImageString, 'data:image/bmp;base64,')) {
            extension = '.bmp';
            formatClippedString = base64ImageString.replace('data:image/bmp;base64,', '');
        } else if (this.startsWith(base64ImageString, 'data:image/x-emf;base64,')) {
            extension = '.emf';
            formatClippedString = base64ImageString.replace('data:image/x-emf;base64,', '');
        } else if (this.startsWith(base64ImageString, 'data:image/exif;base64,')) {
            extension = '.exif';
            formatClippedString = base64ImageString.replace('data:image/exif;base64,', '');
        } else if (this.startsWith(base64ImageString, 'data:image/gif;base64,')) {
            extension = '.gif';
            formatClippedString = base64ImageString.replace('data:image/gif;base64,', '');
        } else if (this.startsWith(base64ImageString, 'data:image/icon;base64,')) {
            extension = '.ico';
            formatClippedString = base64ImageString.replace('data:image/icon;base64,', '');
        } else if (this.startsWith(base64ImageString, 'data:image/jpeg;base64,')) {
            extension = '.jpeg';
            formatClippedString = base64ImageString.replace('data:image/jpeg;base64,', '');
        } else if (this.startsWith(base64ImageString, 'data:image/jpg;base64,')) {
            extension = '.jpg';
            formatClippedString = base64ImageString.replace('data:image/jpg;base64,', '');
        } else if (this.startsWith(base64ImageString, 'data:image/png;base64,')) {
            extension = '.png';
            formatClippedString = base64ImageString.replace('data:image/png;base64,', '');
        } else if (this.startsWith(base64ImageString, 'data:image/tiff;base64,')) {
            extension = '.tif';
            formatClippedString = base64ImageString.replace('data:image/tiff;base64,', '');
        } else if (this.startsWith(base64ImageString, 'data:image/x-wmf;base64,')) {
            extension = '.wmf';
            formatClippedString = base64ImageString.replace('data:image/x-wmf;base64,', '');
        } else {
            extension = '.jpeg';
        }
        return { 'extension': extension, 'formatClippedString': formatClippedString };
    }
    /**
     * @private
     * @param {string} sourceString - Source string.
     * @param {string} startString - String to check.
     * @returns {boolean} Returns true if the source string starts with the specified string.
     */
    public static startsWith(sourceString: string, startString: string): boolean {
        return startString.length > 0 && sourceString.substring(0, startString.length) === startString;
    }
    public static getUtcDate(dateTime?: Date): string {
        if (isNullOrUndefined(dateTime)) {
            dateTime = new Date();
        }
        return new Date(dateTime.getTime() - dateTime.getTimezoneOffset() * 60000).toISOString();
    }
    /**
     * @private
     * @param element - element to be splitted of space
     * @param fromStart - weather to removed space from start or end
     * @returns {Boolean} - is the input element is splitted
     */
    /* eslint-disable  */
    public static splitSpaceInTextElementBox(element: TextElementBox, fromStart: boolean): void {
        let elementText: string = element.text;
        let emptySpace: string = "";
        if(fromStart) {
            while(LayoutHelperMethods.startsWith(elementText, " ")) {
                emptySpace += ' ';
                elementText = elementText.substring(1);
            }
        } else {
            while(LayoutHelperMethods.endsWith(elementText)) {
                emptySpace += ' ';
                elementText = elementText.slice(0, -1);
            }
        }
        if(emptySpace != "") {
            const textBox: TextElementBox = new TextElementBox();
            textBox.characterFormat.copyFormat(element.characterFormat);
            textBox.line = element.line;
            const lineChildren = textBox.line.children;
            if(fromStart) {
                element.text = emptySpace;
                textBox.text = elementText;
            } else {
                element.text = elementText;
                textBox.text = emptySpace;
            }
            lineChildren.splice(lineChildren.indexOf(element)+1, 0, textBox);
            if (element.revisionLength > 0) {
                for (let i: number = 0; i < element.revisionLength; i++) {
                    const currentRevision: any = element.getRevision(i);
                    textBox.addRevision(currentRevision);
                }
            }
        }
    }
    /* eslint-disable */
    private static getTextIndexAfterWhitespace(text: string, startIndex: number): number {
        const length: number = text.length;
        let index: number = 0;
        index = text.indexOf(' ', startIndex) + 1;
        let nextIndex: number = index;
        if (nextIndex === 0 || nextIndex === length) {
            return nextIndex;
        }
        while (text[nextIndex] === ' ') {
            nextIndex++;
            if (nextIndex === length) {
                break;
            }
        }
        return nextIndex;
    }
    /**
     * @private
     * @param {TextElementBox} textElementBox text element box to split the text based on max text length.
     * @param {LineWidget} lineWidget  line widget to add the splitted text element box.
     * @returns {void}
     */
    public static splitWordByMaxLength(textElementBox: TextElementBox, lineWidget: LineWidget, isInitialParsing?: boolean): void {
        const text: string = textElementBox.text;
        let index: number = 0;
        const textLength: number = text.length;
        const maxLength: number = 90;
        let splittedText: string = '';
        const characterFormat: WCharacterFormat = textElementBox.characterFormat;
        //const revisions: Revision[] = textElementBox.revisions;
        let spanIndex: number = lineWidget.children.indexOf(textElementBox);
        while (index < textLength) {
            let nextIndex: number = index + maxLength;
            if (nextIndex > textLength) {
                nextIndex = textLength;
            }
            let spaceIndex: number = LayoutHelperMethods.getTextIndexAfterWhitespace(text, nextIndex);
            if (spaceIndex === 0 || spaceIndex > textLength) {
                spaceIndex = nextIndex;
            }
            splittedText = text.substring(index, spaceIndex);
            if (index === 0) {
                textElementBox.text = splittedText;
                textElementBox.isWidthUpdated = false;
            } else {
                const splittedElement: TextElementBox = new TextElementBox();
                splittedElement.text = splittedText;
                splittedElement.line = lineWidget;
                splittedElement.characterFormat.copyFormat(characterFormat);
                if (isInitialParsing) {
                    lineWidget.children.push(splittedElement);
                } else {
                    lineWidget.children.splice(spanIndex + 1, 0, splittedElement);
                    spanIndex++;
                }
                if (textElementBox.revisionLength > 0) {
                    for (let i: number = 0; i < textElementBox.revisionLength; i++) {
                        splittedElement.addRevision(textElementBox.getRevision(i));
                    }
                }
            }
            index = spaceIndex;
        }
    }
}
/**
 * @private
 */
export class Point {
    private xIn: number = 0;
    private yIn: number = 0;

    public get x(): number {
        return this.xIn;
    }
    public set x(value: number) {
        this.xIn = value;
    }
    public get y(): number {
        return this.yIn;
    }
    public set y(value: number) {
        this.yIn = value;
    }

    public constructor(xPosition: number, yPosition: number) {
        this.xIn = xPosition;
        this.yIn = yPosition;
    }
    public copy(point: Point): void {
        this.xIn = point.xIn;
        this.yIn = point.yIn;
    }
    /**
     * Destroys the internal objects maintained.
     *
     * @returns {void}
     */
    public destroy(): void {
        this.xIn = undefined;
        this.yIn = undefined;
    }
}

/**
 * ListSearchResultInfo
 */
export interface ListSearchResultInfo {
    paragraph: ParagraphWidget
    listId: number
}

/**
 * @private
 */
export interface SubWidthInfo {
    trimmedSpaceWidth: number
    subWidth: number
    spaceCount: number
    totalSpaceCount: number
}
/**
 * @private
 */
export interface LineElementInfo {
    topMargin: number
    bottomMargin: number
    addSubWidth: boolean
    whiteSpaceCount: number
}

/**
 * @private
 */
export interface SizeInfo {
    width: number
    height: number
    topMargin: number
    bottomMargin: number
}

/**
 * @private
 */
export interface IndexInfo {
    index: string
}
/**
 * @private
 */
export interface ImagePointInfo {
    selectedElement: HTMLElement
    resizePosition: string
}
/**
 * @private
 */
export interface BodyWidgetInfo {
    bodyWidget: BodyWidget
    index: number
}
/**
 * @private
 */
export interface ParagraphInfo {
    paragraph: ParagraphWidget
    offset: number
}
/**
 * @private
 */
export interface ElementInfo {
    element: ElementBox
    index: number
}
/**
 * @private
 */
export interface CharacterFormatProperties {
    bold?: boolean;
    italic?: boolean;
    fontSize?: number;
    fontFamily?: string;
    underline?: string;
    strikethrough?: string;
    baselineAlignment?: string;
    fontColor?: string;
    highlightColor?: string;
    bidi?: boolean;
    allCaps?: boolean;
    [key: string]: Object;
}
/**
 * @private
 */
export interface ParagraphFormatProperties {
    leftIndent?: number;
    rightIndent?: number;
    firstLineIndent?: number;
    textAlignment?: string;
    afterSpacing?: number;
    beforeSpacing?: number;
    lineSpacing?: number;
    lineSpacingType?: string;
    outlineLevel?: string;
    bidi?: boolean;
    [key: string]: Object;
}
/**
 * @private
 */

/**
 * @private
 */
export interface ParagraphFormatInfo {
    docParagraphFormat: WParagraphFormat;
    isPaste: boolean;
    editorFormat: ParagraphFormatProperties | Object;
}
/**
 * @private
 */
export interface CharacterFormatInfo {
    editorFormat: CharacterFormatProperties | Object;
    documentFormat: WCharacterFormat;
}

/**
 * @private
 */
export interface TextPositionInfo {
    element: ElementBox
    index: number
    caretPosition: Point
    isImageSelected: boolean
}
/**
 * @private
 */
export interface BlockInfo {
    node: Widget
    position: IndexInfo
}
/**
 * @private
 */
export interface WidthInfo {
    minimumWordWidth: number
    maximumWordWidth: number
    maxParaWidth: number
}
/**
 * @private
 */
export interface RtlInfo {
    isRtl: boolean
    id: number
}

/**
 * @private
 */
export interface ImageFormatInfo {
    extension: string
    formatClippedString: string
}

/**
 * @private
 */
export interface BorderRenderInfo {
    skipTopBorder: boolean;
    skipBottomBorder: boolean
}
/**
 * @private
 */
export interface LineCountInfo {
    lineWidget: LineWidget
    lineCount: number
}

/**
 * Text form field info
 */

export interface TextFormFieldInfo {
    /**
     * Specifies text form field type.
     */
    type: TextFormFieldType
    /**
     * Text form field default value.
     */
    defaultValue: string
    /**
     * Text form field format
     */
    format: string
    /**
     * Maximum text length.
     */
    maxLength: number
    /**
     * Enable or disable form field.
     */
    enabled: boolean
    /**
     * Tooltip text.
     */
    helpText: string
    /**
     * Specifies the name of the form field.
     *
     * > If a form field already exists in the document with the new name specified, the old form field name property will be cleared and it will not be accessible. Ensure the new name is unique.
     */
    name?: string
}

/**
 * CheckBox form field info
 */

export interface CheckBoxFormFieldInfo {
    /**
     * CheckBox form field size type.
     */
    sizeType: CheckBoxSizeType
    /**
     * CheckBox form field size.
     */
    size: number
    /**
     * CheckBox form field default value.
     */
    defaultValue: boolean
    /**
     * Enable or disable form field.
     */
    enabled: boolean
    /**
     * Tooltip text.
     */
    helpText: string
    /**
     * Specifies the name of the form field.
     *
     * > If a form field already exists in the document with the new name specified, the old form field name property will be cleared and it will not be accessible. Ensure the new name is unique.
     */
    name?: string
}

/**
 * DropDown form field info
 */

export interface DropDownFormFieldInfo {
    /**
     * DropDown items
     */
    dropdownItems: string[]
    /**
     * Enable or disable form field.
     */
    enabled: boolean
    /**
     * Tooltip text.
     */
    helpText: string
    /**
     * Specifies the name of the form field.
     *
     * > If a form field already exists in the document with the new name specified, the old form field name property will be cleared and it will not be accessible. Ensure the new name is unique.
     */
    name?: string

}

/**
 * @private
 */
export interface BorderInfo {
    border: WBorder
    width: number
}

/**
 * @private
 */
 export interface LtrRtlTextInfo {
    value?: boolean
}

/**
 * @private
 */
export interface FootNoteWidgetsInfo {
    footNoteWidgets: BodyWidget[];
    toBodyWidget: BodyWidget;
    fromBodyWidget: BodyWidget;
}

/**
 * @private
 */
export interface ListCounterInfo {
    /**
     * Specifies the first counter
     *
     * @private
     */
    first: number;
    /**
     * Specifies the second counter
     *
     * @private
     */
    second: number;
}

/**
 * @private
 */
export class WrapPosition {
    x: number = 0;
    width: number = 0;
    get right(): number {
        return this.x + this.width;
    }
    constructor(x: number, width: number) {
        this.x = x;
        this.width = width;
    }
}

/**
 * Specifies the External font information.
 *
 * @private
 */
export interface ExternalFontInfo {
    /** 
     *  Specifies the font url.
     */
    fontFamily: string
    /** 
     *  Specifies the font name.
     */
    src: string
}
/**
 * @private
 */
export class SelectionWidgetInfo {
    private leftIn: number = 0;
    private widthIn: number = 0;
    /**
     * @private
     */
    public color: string = '';

    /**
     * @private
     * @returns {number} number
     */
    public floatingItems: ShapeBase[];
    /**
     * @private
     * @returns {number} number
     */
    public get left(): number {
        return this.leftIn;
    }
    /**
     * @private
     * @param {number} value - value
     */
    public set left(value: number) {
        this.leftIn = value;
    }
    /**
     * @private
     * @returns {number} number
     */
    public get width(): number {
        return this.widthIn;
    }
    /**
     * @private
     * @param {number} value - value
     */
    public set width(value: number) {
        this.widthIn = value;
    }

    /**
     * @private
     * @param {number} left - left
     * @param {number} width - width
     */
    public constructor(left: number, width: number) {
        this.leftIn = left;
        this.widthIn = width;
    }
    /**
     * @private
     * @returns {void}
     */
    public destroy(): void {
        this.widthIn = undefined;
        this.leftIn = undefined;
        this.floatingItems = [];
        this.floatingItems = undefined;
    }
}
/**
 * @private
 */
export class SearchWidgetInfo {
    /**
     * @private
     */
    public leftInternal: number = 0;
    /**
     * @private
     */
    public widthInternal: number = 0;

    /**
     * @private
     * @returns {number} number
     */
    public get left(): number {
        return this.leftInternal;
    }
    /**
     * @private
     * @param {number} value - value
     */
    public set left(value: number) {
        this.leftInternal = value;
    }
    /**
     * @private
     * @returns {number} number
     */
    public get width(): number {
        return this.widthInternal;
    }
    /**
     * @private
     * @param {number} value - value
     */
    public set width(value: number) {
        this.widthInternal = value;
    }

    /**
     * @private
     * @param {number} left - left
     * @param {number} width - width
     */
    public constructor(left: number, width: number) {
        this.leftInternal = left;
        this.widthInternal = width;
    }
}
