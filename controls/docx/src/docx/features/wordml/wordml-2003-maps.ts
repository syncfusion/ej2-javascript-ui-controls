/**
 * Name and value maps between Word 2003 XML (WordprocessingML 2003) and ECMA-376 WordprocessingML.
 *
 * The Word 2003 vocabulary is taken from the way `Syncfusion.DocIO` `DocxParser` reads it with `IsWord2003ML`, plus
 * documents written by Microsoft Word with `wdFormatXML`.
 *
 * @private
 */

/** Word 2003 XML main namespace (`w:`). */
export const WORDML_2003_NAMESPACE: string = 'http://schemas.microsoft.com/office/word/2003/wordml';
/** Word 2003 auxiliary hint namespace (`wx:`). */
export const WX_NAMESPACE: string = 'http://schemas.microsoft.com/office/word/2003/auxHint';
/** Annotation namespace (`aml:`) holding bookmarks, comments and revisions. */
export const AML_NAMESPACE: string = 'http://schemas.microsoft.com/aml/2001/core';
/** Word 2003 revision save identifier namespace (`wsp:`). */
export const WSP_NAMESPACE: string = 'http://schemas.microsoft.com/office/word/2003/wordml/sp2';
/** Schema library namespace (`sl:`). */
export const SL_NAMESPACE: string = 'http://schemas.microsoft.com/schemaLibrary/2003/core';
/** Data type namespace (`dt:`). */
export const DT_NAMESPACE: string = 'uuid:C2F41010-65B3-11d1-A29F-00AA00C14882';
/** Office namespace (`o:`) holding the document properties. */
export const O_NAMESPACE: string = 'urn:schemas-microsoft-com:office:office';
/** VML namespace (`v:`). */
export const V_NAMESPACE: string = 'urn:schemas-microsoft-com:vml';
/** Word VML extension namespace (`w10:`). */
export const W10_NAMESPACE: string = 'urn:schemas-microsoft-com:office:word';
/** Word 2006 `wne` namespace, written by Word next to the 2003 vocabulary. */
export const WNE_NAMESPACE: string = 'http://schemas.microsoft.com/office/word/2006/wordml';
/** Relationships namespace (`r:`). */
export const R_NAMESPACE: string = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';

/** Namespaces whose elements are not content and are removed with their children. */
export const DROPPED_NAMESPACES: ReadonlyArray<string> = [WSP_NAMESPACE, SL_NAMESPACE, WNE_NAMESPACE];

/**
 * Elements of the 2003 vocabulary renamed to the ECMA-376 element of the same meaning.
 * Hyphenated names are converted by {@link camelCase}, so only real renames are listed here.
 */
export const ELEMENT_RENAMES: { readonly [name: string]: string } = {
    listPr: 'numPr',
    ilfo: 'numId',
    vmerge: 'vMerge',
    hmerge: 'hMerge',
    nfc: 'numFmt',
    plt: 'multiLevelType',
    listDef: 'abstractNum',
    list: 'num',
    ilst: 'abstractNumId',
    listPicBullet: 'numPicBullet',
    hlink: 'hyperlink',
    wordDocument: 'document'
};

/** Attributes of the 2003 vocabulary renamed to the ECMA-376 attribute of the same meaning. */
export const ATTRIBUTE_RENAMES: { readonly [name: string]: string } = {
    fareast: 'eastAsia',
    listDefId: 'abstractNumId',
    ilfo: 'numId'
};

/**
 * Elements whose attribute values are enumerations written in the lower hyphenated form (`line-rule="at-least"`) in
 * Word 2003 XML and in camel case (`atLeast`) in ECMA-376. Other elements hold identifiers or text that must not change.
 */
export const ENUMERATED_VALUE_ELEMENTS: ReadonlyArray<string> = [
    'jc', 'u', 'shd', 'br', 'top', 'left', 'bottom', 'right', 'between', 'bar', 'insideH', 'insideV', 'tl2br', 'tr2bl', 'bdr', 'tab',
    'vAlign', 'vertAlign', 'highlight', 'em', 'effect', 'spacing', 'trHeight', 'textDirection', 'textAlignment', 'type', 'pgNumType',
    'lnNumType', 'pos', 'numFmt', 'numRestart', 'tblLayout', 'framePr', 'tblpPr', 'tblStylePr', 'pgBorders', 'docGrid', 'view',
    'lvlJc', 'suff', 'characterSpacingControl', 'multiLevelType', 'vmerge', 'hmerge', 'vMerge', 'hMerge', 'wrap', 'cnfStyle', 'tblW',
    'tcW', 'tblInd', 'tblCellSpacing', 'zoom', 'cols', 'pgSz', 'tcFitText', 'lvlRestart', 'footnotePr', 'endnotePr', 'sdtPr'
];

/** Values that need an explicit mapping because they are not a plain hyphen to camel case conversion. */
export const VALUE_RENAMES: { readonly [value: string]: string } = {
    DontCompress: 'doNotCompress',
    CompressPunctuation: 'compressPunctuation',
    CompressPunctuationAndJapaneseKana: 'compressPunctuationAndJapaneseKana',
    Fixed: 'fixed',
    SingleLevel: 'singleLevel',
    HybridMultilevel: 'hybridMultilevel',
    Multilevel: 'multilevel'
};

/**
 * Converts a hyphenated Word 2003 name to its camel case form, for example `h-ansi` to `hAnsi`.
 *
 * @param {string} name - The hyphenated name.
 * @returns {string} The camel case name.
 * @private
 */
export function camelCase(name: string): string {
    return name.indexOf('-') < 0 ? name : name.replace(/-([a-zA-Z0-9])/g, (_match: string, letter: string) => letter.toUpperCase());
}

/**
 * List number format codes of the `w:nfc` element (the `nfc` values of the binary Word list format) and their
 * ECMA-376 `w:numFmt` value. DocIO maps the same codes with its `ListPatternType` conversion.
 */
export const NUMBER_FORMAT_CODES: { readonly [code: string]: string } = {
    0: 'decimal', 1: 'upperRoman', 2: 'lowerRoman', 3: 'upperLetter', 4: 'lowerLetter', 5: 'ordinal', 6: 'cardinalText',
    7: 'ordinalText', 8: 'hex', 9: 'chicago', 10: 'ideographDigital', 11: 'japaneseCounting', 12: 'aiueo', 13: 'iroha',
    14: 'decimalFullWidth', 15: 'decimalHalfWidth', 16: 'japaneseLegal', 17: 'japaneseDigitalTenThousand',
    18: 'decimalEnclosedCircle', 19: 'decimalFullWidth2', 20: 'aiueoFullWidth', 21: 'irohaFullWidth', 22: 'decimalZero',
    23: 'bullet', 24: 'ganada', 25: 'chosung', 26: 'decimalEnclosedFullstop', 27: 'decimalEnclosedParen',
    28: 'decimalEnclosedCircleChinese', 29: 'ideographEnclosedCircle', 30: 'ideographTraditional', 31: 'ideographZodiac',
    32: 'ideographZodiacTraditional', 33: 'taiwaneseCounting', 34: 'ideographLegalTraditional', 35: 'taiwaneseCountingThousand',
    36: 'taiwaneseDigital', 37: 'chineseCounting', 38: 'chineseLegalSimplified', 39: 'chineseCountingThousand', 40: 'koreanDigital',
    41: 'koreanCounting', 42: 'koreanLegal', 43: 'koreanDigital2', 44: 'hebrew1', 45: 'arabicAlpha', 46: 'hebrew2',
    47: 'arabicAbjad', 48: 'hindiVowels', 49: 'hindiConsonants', 50: 'hindiNumbers', 51: 'hindiCounting', 52: 'thaiLetters',
    53: 'thaiNumbers', 54: 'thaiCounting', 55: 'vietnameseCounting', 56: 'numberInDash', 57: 'russianLower', 58: 'russianUpper',
    255: 'none'
};

/** Content types of images by extension of the `w:binData` name. */
export const IMAGE_CONTENT_TYPES: { readonly [extension: string]: string } = {
    png: 'image/png',
    jpg: 'image/jpeg',
    jpeg: 'image/jpeg',
    gif: 'image/gif',
    bmp: 'image/bmp',
    tif: 'image/tiff',
    tiff: 'image/tiff',
    emf: 'image/x-emf',
    wmf: 'image/x-wmf'
};

/** `w:tblLook` flag bits of ECMA-376 and the 2003 attribute that sets each. */
export const TABLE_LOOK_FLAGS: ReadonlyArray<{ readonly name: string; readonly bit: number }> = [
    { name: 'firstRow', bit: 0x0020 },
    { name: 'lastRow', bit: 0x0040 },
    { name: 'firstColumn', bit: 0x0080 },
    { name: 'lastColumn', bit: 0x0100 },
    { name: 'noHBand', bit: 0x0200 },
    { name: 'noVBand', bit: 0x0400 }
];

/** Elements whose text content is data and must keep white space. */
export const TEXT_ELEMENTS: ReadonlyArray<string> = ['t', 'delText', 'instrText', 'delInstrText', 'fldData'];

/** `w:docPr` elements that are valid `w:settings` children in ECMA-376, in schema order. */
export const SETTINGS_ELEMENT_ORDER: ReadonlyArray<string> = [
    'view', 'zoom', 'mirrorMargins', 'trackRevisions', 'documentProtection', 'autoHyphenation', 'defaultTabStop',
    'evenAndOddHeaders', 'characterSpacingControl', 'footnotePr', 'endnotePr', 'compat'
];

/** Content types and relationship types of the parts the converter writes. */
export const PART_TYPES: { readonly [part: string]: { readonly contentType: string; readonly relationship: string } } = {
    styles: {
        contentType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml',
        relationship: 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles'
    },
    numbering: {
        contentType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.numbering+xml',
        relationship: 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/numbering'
    },
    settings: {
        contentType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.settings+xml',
        relationship: 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/settings'
    },
    fontTable: {
        contentType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.fontTable+xml',
        relationship: 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/fontTable'
    },
    header: {
        contentType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.header+xml',
        relationship: 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/header'
    },
    footer: {
        contentType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml',
        relationship: 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/footer'
    },
    footnotes: {
        contentType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.footnotes+xml',
        relationship: 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/footnotes'
    },
    endnotes: {
        contentType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.endnotes+xml',
        relationship: 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/endnotes'
    },
    comments: {
        contentType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.comments+xml',
        relationship: 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/comments'
    },
    image: {
        contentType: 'image/png',
        relationship: 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/image'
    },
    hyperlink: {
        contentType: '',
        relationship: 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/hyperlink'
    },
    core: {
        contentType: 'application/vnd.openxmlformats-package.core-properties+xml',
        relationship: 'http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties'
    },
    app: {
        contentType: 'application/vnd.openxmlformats-officedocument.extended-properties+xml',
        relationship: 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/extended-properties'
    },
    custom: {
        contentType: 'application/vnd.openxmlformats-officedocument.custom-properties+xml',
        relationship: 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/custom-properties'
    }
};
