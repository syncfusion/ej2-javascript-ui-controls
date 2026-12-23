/**
 * OLE object type system, ported from DocIO `OleObjectType` and `OleTypeConvertor`.
 *
 * @packageDocumentation
 */

/**
 * Specifies the type of an OLE object. Matches DocIO `OleObjectType`.
 *
 * @public
 */
export enum OleObjectType {
    /** Type is not defined. */
    Undefined = 0,
    /** Adobe Acrobat Document. File has ".pdf" extension. */
    AdobeAcrobatDocument = 1,
    /** Bitmap Image. File has ".png" extension. */
    BitmapImage = 2,
    /** Media Clip. */
    MediaClip = 3,
    /** Equation. */
    Equation = 4,
    /** Graph Chart. */
    GraphChart = 5,
    /** Excel 97-2003 Worksheet. File has ".xls" extension. */
    // eslint-disable-next-line camelcase
    Excel_97_2003_Worksheet = 6,
    /** Excel Binary Worksheet. File has ".xlsb" extension. */
    ExcelBinaryWorksheet = 7,
    /** Excel chart. File has ".xls" extension. */
    ExcelChart = 8,
    /** Excel Macro-Enabled Worksheet. File has ".xlsm" extension. */
    ExcelMacroWorksheet = 9,
    /** Excel Worksheet. File has ".xlsx" extension. */
    ExcelWorksheet = 10,
    /** PowerPoint 97-2003 Presentation. File has ".ppt" extension. */
    // eslint-disable-next-line camelcase
    PowerPoint_97_2003_Presentation = 11,
    /** PowerPoint 97-2003 Slide. File has ".sld" extension. */
    // eslint-disable-next-line camelcase
    PowerPoint_97_2003_Slide = 12,
    /** PowerPoint Macro-Enabled Presentation. File has ".pptm" extension. */
    PowerPointMacroPresentation = 13,
    /** PowerPoint Macro-Enabled Slide. File has ".sldm" extension. */
    PowerPointMacroSlide = 14,
    /** PowerPoint Presentation. File has ".pptx" extension. */
    PowerPointPresentation = 15,
    /** PowerPoint Slide. File has ".sldx" extension. */
    PowerPointSlide = 16,
    /** Word 97-2003 Document. File has ".doc" extension. */
    // eslint-disable-next-line camelcase
    Word_97_2003_Document = 17,
    /** Word Document. File has ".docx" extension. */
    WordDocument = 18,
    /** Word Macro-Enabled Document. File has ".docm" extension. */
    WordMacroDocument = 19,
    /** Visio Drawing. */
    VisioDrawing = 20,
    /** MIDI Sequence. */
    MIDISequence = 21,
    /** OpenDocument Presentation. */
    OpenDocumentPresentation = 22,
    /** OpenDocument Spreadsheet. */
    OpenDocumentSpreadsheet = 23,
    /** OpenDocument Text. */
    OpenDocumentText = 24,
    /** OpenOffice.org 1.1 Spreadsheet. */
    // eslint-disable-next-line camelcase
    OpenOfficeSpreadsheet1_1 = 25,
    /** OpenOffice.org 1.1 Text. */
    // eslint-disable-next-line camelcase
    OpenOfficeText_1_1 = 26,
    /** Package. */
    Package = 27,
    /** Video Clip. */
    VideoClip = 28,
    /** Wave Sound. */
    WaveSound = 29,
    /** WordPad Document. */
    WordPadDocument = 30,
    /** OpenOffice spreadsheet. */
    OpenOfficeSpreadsheet = 31,
    /** OpenOffice Text. */
    OpenOfficeText = 32
}

/**
 * Relationship type of an embedded package part (`word/embeddings/*.xlsx`, ...); DocIO `DocxConstants.PackageRelType`.
 *
 * @private
 */
export const PACKAGE_RELATIONSHIP_TYPE: string = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/package';

/**
 * Name of an embedding part (without its running number) and its extension.
 *
 * @private
 */
export interface EmbeddingFileName {
    /** File name without the running number and the extension. */
    readonly baseName: string;
    /** Extension without the dot. */
    readonly extension: string;
}

function startsWith(text: string, value: string): boolean {
    return text.indexOf(value) === 0;
}

function contains(text: string, value: string): boolean {
    return text.indexOf(value) !== -1;
}

/**
 * Converts the ProgID / description of an OLE object to {@link OleObjectType} and back, and derives the package
 * facts that depend on it. Ported from DocIO `OleTypeConvertor`.
 *
 * @private
 */
export class OleTypeConvertor {
    /**
     * Converts the string to {@link OleObjectType} (DocIO `OleTypeConvertor.ToOleType`).
     *
     * @param {string} oleTypeStr - The ProgID or the description of the object.
     * @returns {OleObjectType} The type, {@link OleObjectType.Undefined} when it is not known.
     */
    static toOleType(oleTypeStr: string): OleObjectType {
        const text: string = oleTypeStr === undefined || oleTypeStr === null ? '' : oleTypeStr.replace(/\0+$/, '');
        let oleType: OleObjectType = OleObjectType.Undefined;
        if (startsWith(text, 'Acrobat Document') || startsWith(text, 'AcroExch.Document.7')
            || startsWith(text, 'AcroExch.Document.11') || startsWith(text, 'AcroExch.Document.DC')) {
            oleType = OleObjectType.AdobeAcrobatDocument;
        } else if (startsWith(text, 'Package')) {
            oleType = OleObjectType.Package;
        } else if (startsWith(text, 'PBrush')) {
            oleType = OleObjectType.BitmapImage;
        } else if (startsWith(text, 'Media Clip') || startsWith(text, 'MPlayer')) {
            oleType = OleObjectType.MediaClip;
        } else if (startsWith(text, 'Microsoft Equation 3.0') || startsWith(text, 'Equation.3')) {
            oleType = OleObjectType.Equation;
        } else if (startsWith(text, 'Microsoft Graph Chart') || startsWith(text, 'MSGraph.Chart.8')) {
            oleType = OleObjectType.GraphChart;
        } else if (contains(text, 'Excel 2003 Worksheet') || startsWith(text, 'Excel.Sheet.8')) {
            oleType = OleObjectType.Excel_97_2003_Worksheet;
        } else if (contains(text, 'Excel Binary Worksheet') || startsWith(text, 'Excel.SheetBinaryMacroEnabled.12')) {
            oleType = OleObjectType.ExcelBinaryWorksheet;
        } else if (contains(text, 'Excel Chart') || startsWith(text, 'Excel.Chart.8')) {
            oleType = OleObjectType.ExcelChart;
        } else if (contains(text, 'Excel Worksheet (code)') || startsWith(text, 'Excel.SheetMacroEnabled.12')) {
            oleType = OleObjectType.ExcelMacroWorksheet;
        } else if (contains(text, 'Excel Worksheet') || startsWith(text, 'Excel.Sheet.12')) {
            oleType = OleObjectType.ExcelWorksheet;
        } else if (contains(text, 'PowerPoint 97-2003 Presentation') || startsWith(text, 'PowerPoint.Show.8')) {
            oleType = OleObjectType.PowerPoint_97_2003_Presentation;
        } else if (contains(text, 'PowerPoint 97-2003 Slide') || startsWith(text, 'PowerPoint.Slide.8')) {
            oleType = OleObjectType.PowerPoint_97_2003_Slide;
        } else if (contains(text, 'PowerPoint Macro-Enabled Presentation') || startsWith(text, 'PowerPoint.ShowMacroEnabled.12')) {
            oleType = OleObjectType.PowerPointMacroPresentation;
        } else if (contains(text, 'PowerPoint Macro-Enabled Slide') || startsWith(text, 'PowerPoint.SlideMacroEnabled.12')) {
            oleType = OleObjectType.PowerPointMacroSlide;
        } else if (contains(text, 'PowerPoint Presentation') || startsWith(text, 'PowerPoint.Show.12')) {
            oleType = OleObjectType.PowerPointPresentation;
        } else if (contains(text, 'PowerPoint Slide') || startsWith(text, 'PowerPoint.Slide.12')) {
            oleType = OleObjectType.PowerPointSlide;
        } else if (contains(text, 'Word 97-2003 Document') || startsWith(text, 'Word.Document.8')) {
            oleType = OleObjectType.Word_97_2003_Document;
        } else if (contains(text, 'Word Document') || startsWith(text, 'Word.Document.12')) {
            oleType = OleObjectType.WordDocument;
        } else if (contains(text, 'Word Macro-Enabled Document') || startsWith(text, 'Word.DocumentMacroEnabled.12')) {
            oleType = OleObjectType.WordMacroDocument;
        } else if (startsWith(text, 'Microsoft Visio Drawing') || startsWith(text, 'Visio.Drawing.11')) {
            oleType = OleObjectType.VisioDrawing;
        } else if (startsWith(text, 'OpenDocument Presentation') || startsWith(text, 'PowerPoint.OpenDocumentPresentation.12')) {
            oleType = OleObjectType.OpenDocumentPresentation;
        } else if (startsWith(text, 'OpenDocument Spreadsheet') || startsWith(text, 'Excel.OpenDocumentSpreadsheet.12')) {
            oleType = OleObjectType.OpenDocumentSpreadsheet;
        } else if (startsWith(text, 'opendocument.CalcDocument.1')) {
            oleType = OleObjectType.OpenOfficeSpreadsheet;
        } else if (startsWith(text, 'opendocument.WriterDocument.1')) {
            oleType = OleObjectType.OpenOfficeText;
        } else if (startsWith(text, 'soffice.StarCalcDocument.6')) {
            oleType = OleObjectType.OpenOfficeSpreadsheet1_1;
        } else if (startsWith(text, 'soffice.StarWriterDocument.6')) {
            oleType = OleObjectType.OpenOfficeText_1_1;
        } else if (startsWith(text, 'Video Clip') || startsWith(text, 'AVIFile')) {
            oleType = OleObjectType.VideoClip;
        } else if (startsWith(text, 'WaveSound') || startsWith(text, 'SoundRec')) {
            oleType = OleObjectType.WaveSound;
        } else if (startsWith(text, 'WordPad Document') || startsWith(text, 'WordPad.Document.1')) {
            oleType = OleObjectType.WordPadDocument;
        }
        return oleType;
    }

    /**
     * Converts {@link OleObjectType} to its ProgID, or to the Word 2003 description (DocIO `OleTypeConvertor.ToString`).
     *
     * @param {OleObjectType} oleType - The type.
     * @param {boolean} isWord2003 - True for the Word 2003 description.
     * @returns {string} The string, empty when the type has none.
     */
    static toString(oleType: OleObjectType, isWord2003: boolean): string {
        switch (oleType) {
        case OleObjectType.AdobeAcrobatDocument:
            return isWord2003 ? 'Acrobat Document' : 'AcroExch.Document.7';
        case OleObjectType.Package:
            return 'Package';
        case OleObjectType.BitmapImage:
            return 'PBrush';
        case OleObjectType.MediaClip:
            return isWord2003 ? 'Media Clip' : 'MPlayer';
        case OleObjectType.Equation:
            return isWord2003 ? 'Microsoft Equation 3.0' : 'Equation.3';
        case OleObjectType.GraphChart:
            return isWord2003 ? 'Microsoft Graph Chart' : 'MSGraph.Chart.8';
        case OleObjectType.Excel_97_2003_Worksheet:
            return isWord2003 ? 'Microsoft Office Excel 2003 Worksheet' : 'Excel.Sheet.8';
        case OleObjectType.ExcelBinaryWorksheet:
            return isWord2003 ? 'Microsoft Office Excel Binary Worksheet' : 'Excel.SheetBinaryMacroEnabled.12';
        case OleObjectType.ExcelChart:
            return isWord2003 ? 'Microsoft Office Excel Chart' : 'Excel.Chart.8';
        case OleObjectType.ExcelMacroWorksheet:
            return isWord2003 ? 'Microsoft Office Excel Worksheet (code)' : 'Excel.SheetMacroEnabled.12';
        case OleObjectType.ExcelWorksheet:
            return isWord2003 ? 'Microsoft Office Excel Worksheet' : 'Excel.Sheet.12';
        case OleObjectType.PowerPoint_97_2003_Presentation:
            return isWord2003 ? 'Microsoft Office PowerPoint 97-2003 Presentation' : 'PowerPoint.Show.8';
        case OleObjectType.PowerPoint_97_2003_Slide:
            return isWord2003 ? 'Microsoft Office PowerPoint 97-2003 Slide' : 'PowerPoint.Slide.8';
        case OleObjectType.PowerPointMacroPresentation:
            return isWord2003 ? 'Microsoft Office PowerPoint Macro-Enabled Presentation' : 'PowerPoint.ShowMacroEnabled.12';
        case OleObjectType.PowerPointMacroSlide:
            return isWord2003 ? 'Microsoft Office PowerPoint Macro-Enabled Slide' : 'PowerPoint.SlideMacroEnabled.12';
        case OleObjectType.PowerPointPresentation:
            return isWord2003 ? 'Microsoft Office PowerPoint Presentation' : 'PowerPoint.Show.12';
        case OleObjectType.PowerPointSlide:
            return isWord2003 ? 'Microsoft Office PowerPoint Slide' : 'PowerPoint.Slide.12';
        case OleObjectType.Word_97_2003_Document:
            return isWord2003 ? 'Microsoft Office Word 97-2003 Document' : 'Word.Document.8';
        case OleObjectType.WordDocument:
            return isWord2003 ? 'Microsoft Office Word Document' : 'Word.Document.12';
        case OleObjectType.WordMacroDocument:
            return isWord2003 ? 'Microsoft Office Word Macro-Enabled Document' : 'Word.DocumentMacroEnabled.12';
        case OleObjectType.VisioDrawing:
            return isWord2003 ? 'Microsoft Visio Drawing' : 'Visio.Drawing.11';
        case OleObjectType.OpenDocumentPresentation:
            return isWord2003 ? 'OpenDocument Presentation' : 'PowerPoint.OpenDocumentPresentation.12';
        case OleObjectType.OpenDocumentSpreadsheet:
            return isWord2003 ? 'OpenDocument Spreadsheet' : 'Excel.OpenDocumentSpreadsheet.12';
        case OleObjectType.OpenOfficeSpreadsheet:
            return 'opendocument.CalcDocument.1';
        case OleObjectType.OpenOfficeText:
            return 'opendocument.WriterDocument.1';
        case OleObjectType.OpenOfficeSpreadsheet1_1:
            return 'soffice.StarCalcDocument.6';
        case OleObjectType.OpenOfficeText_1_1:
            return 'soffice.StarWriterDocument.6';
        case OleObjectType.VideoClip:
            return isWord2003 ? 'Video Clip' : 'AVIFile';
        case OleObjectType.WaveSound:
            return isWord2003 ? 'WaveSound' : 'SoundRec';
        case OleObjectType.WordPadDocument:
            return isWord2003 ? 'WordPad Document' : 'WordPad.Document.1';
        case OleObjectType.MIDISequence:
            return 'MIDI Sequence';
        default:
            return '';
        }
    }

    /**
     * Whether the object is one of the Office documents whose file is stored as it is in the package
     * (DocIO `WOleObject.IsNativeItem`).
     *
     * @param {OleObjectType} type - The type.
     * @param {string} objectType - The object type string.
     * @returns {boolean} True for a native item.
     */
    static isNativeItem(type: OleObjectType, objectType: string): boolean {
        switch (type) {
        case OleObjectType.Word_97_2003_Document:
        case OleObjectType.WordDocument:
        case OleObjectType.WordMacroDocument:
        case OleObjectType.Excel_97_2003_Worksheet:
        case OleObjectType.ExcelBinaryWorksheet:
        case OleObjectType.ExcelChart:
        case OleObjectType.ExcelMacroWorksheet:
        case OleObjectType.ExcelWorksheet:
        case OleObjectType.PowerPoint_97_2003_Presentation:
        case OleObjectType.PowerPointMacroPresentation:
        case OleObjectType.PowerPointPresentation:
        case OleObjectType.PowerPointMacroSlide:
        case OleObjectType.PowerPointSlide:
            return true;
        case OleObjectType.Undefined:
            return objectType === 'Visio.Drawing.15';
        default:
            return false;
        }
    }

    /**
     * Name of the embedding part written for an object (DocIO `DocxDocumentBodySerializer.GetOleFileName`).
     *
     * @param {OleObjectType} type - The type.
     * @param {string} objectType - The object type string.
     * @returns {EmbeddingFileName} The base name and the extension.
     */
    static embeddingFileName(type: OleObjectType, objectType: string): EmbeddingFileName {
        switch (OleTypeConvertor.toString(type, false)) {
        case 'Excel.Chart.8':
        case 'Excel.Sheet.8':
            return { baseName: 'Microsoft_Office_Excel_97-2003_Worksheet', extension: 'xls' };
        case 'Excel.Sheet.12':
            return { baseName: 'Microsoft_Office_Excel_Worksheet', extension: 'xlsx' };
        case 'Excel.SheetMacroEnabled.12':
            return { baseName: 'Microsoft_Office_Excel_Macro-Enabled_Worksheet', extension: 'xlsm' };
        case 'Excel.SheetBinaryMacroEnabled.12':
            return { baseName: 'Microsoft_Office_Excel_Binary_Worksheet', extension: 'xlsb' };
        case 'PowerPoint.Show.8':
            return { baseName: 'Microsoft_Office_PowerPoint_97-2003_Presentation', extension: 'ppt' };
        case 'PowerPoint.Show.12':
            return { baseName: 'Microsoft_Office_PowerPoint_Presentation', extension: 'pptx' };
        case 'Word.Document.8':
            return { baseName: 'Microsoft_Office_Word_97-2003_Document', extension: 'doc' };
        case 'Word.Document.12':
            return { baseName: 'Microsoft_Office_Word_Document', extension: 'docx' };
        case 'Word.DocumentMacroEnabled.12':
            return { baseName: 'Microsoft_Office_Word_Macro-Enabled_Document', extension: 'docm' };
        case 'PowerPoint.ShowMacroEnabled.12':
            return { baseName: 'Microsoft_Office_PowerPoint_Macro-Enabled_Presentation', extension: 'pptm' };
        case 'PowerPoint.SlideMacroEnabled.12':
            return { baseName: 'Microsoft_Office_PowerPoint_Macro-Enabled_Slide', extension: 'sldm' };
        case 'PowerPoint.Slide.12':
            return { baseName: 'Microsoft_Office_PowerPoint_Slide', extension: 'sldx' };
        default:
            if (type === OleObjectType.Undefined && objectType === 'Visio.Drawing.15') {
                return { baseName: 'Microsoft_Visio_Drawing', extension: 'vsdx' };
            }
            return { baseName: 'oleObject', extension: 'bin' };
        }
    }

    /**
     * Whether the embedding part of the object is related with the package relationship type instead of the
     * `oleObject` one (DocIO `DocxDocumentBodySerializer.GetOleRelType`).
     *
     * @param {OleObjectType} type - The type.
     * @param {string} objectType - The object type string.
     * @returns {boolean} True for the package relationship type.
     */
    static usesPackageRelationship(type: OleObjectType, objectType: string): boolean {
        switch (OleTypeConvertor.toString(type, false)) {
        case 'Excel.Sheet.12':
        case 'Excel.SheetBinaryMacroEnabled.12':
        case 'PowerPoint.Show.12':
        case 'Word.Document.12':
        case 'Word.DocumentMacroEnabled.12':
        case 'Excel.SheetMacroEnabled.12':
        case 'PowerPoint.ShowMacroEnabled.12':
        case 'PowerPoint.SlideMacroEnabled.12':
        case 'PowerPoint.Slide.12':
            return true;
        default:
            return type === OleObjectType.Undefined && objectType === 'Visio.Drawing.15';
        }
    }

    /**
     * Content type of the embedding part (DocIO `DocxDocumentBodySerializer.UpdateOleContentType`).
     *
     * @param {string} objectType - The object type string (ProgID).
     * @returns {string} The content type.
     */
    static contentType(objectType: string): string {
        switch (objectType) {
        case 'Excel.Chart.8':
        case 'Excel.Sheet.8':
            return 'application/vnd.ms-excel';
        case 'Excel.Sheet.12':
            return 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
        case 'Excel.SheetBinaryMacroEnabled.12':
            return 'application/vnd.ms-excel.sheet.binary.macroEnabled.12';
        case 'Excel.SheetMacroEnabled.12':
            return 'application/vnd.ms-excel.sheet.macroEnabled.12';
        case 'PowerPoint.Show.8':
            return 'application/vnd.ms-powerpoint';
        case 'PowerPoint.Show.12':
            return 'application/vnd.openxmlformats-officedocument.presentationml.presentation';
        case 'Word.Document.8':
            return 'application/msword';
        case 'Word.Document.12':
            return 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
        case 'Word.DocumentMacroEnabled.12':
            return 'application/vnd.ms-word.document.macroEnabled.12';
        case 'PowerPoint.ShowMacroEnabled.12':
            return 'application/vnd.ms-powerpoint.presentation.macroEnabled.12';
        case 'PowerPoint.SlideMacroEnabled.12':
            return 'application/vnd.ms-powerpoint.slide.macroEnabled.12';
        case 'PowerPoint.Slide.12':
            return 'application/vnd.openxmlformats-officedocument.presentationml.slide';
        case 'Visio.Drawing.11':
            return 'application/vnd.visio';
        case 'Visio.Drawing.15':
            return 'application/vnd.ms-visio.drawing';
        default:
            return 'application/vnd.openxmlformats-officedocument.oleObject';
        }
    }
}
