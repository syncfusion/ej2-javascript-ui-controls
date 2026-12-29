/* eslint-disable security/detect-object-injection -- the indexes are loop counters and byte values over local tables and buffers */
/**
 * RTF picture writer: inline and floating pictures (`\pict`), the picture link, and the fill tokens and the colors of a shape
 * (RtfPictureWriter.cs of the reference). The shadow, 3-D and adjust value tokens of that file are in `rtf-shape-writer.ts`.
 *
 * Image data. The reference converts every raster image that is not a PNG into a metafile through GDI+ and P/Invoke
 * (`GetRtfImage`, `GdipEmfToWmfBits`), and writes a JPEG as `\jpegblip`. That conversion is not ported. The bytes of the
 * picture are written as they are, by their real format:
 * - PNG as `\pngblip`, JPEG as `\jpegblip`,
 * - WMF as `\wmetafile8`, without the 22 bytes of the placeable header, as the reference does,
 * - EMF as `\emfblip`. The reference tags it `\wmetafile8`, which describes other data; `\emfblip` is the control word of EMF.
 * - Any other format (GIF, BMP, TIFF, icon, unknown) and a picture without image bytes cannot be written without a conversion:
 *   the picture is left out (the function returns an empty string), so the file never holds invalid image data.
 * The `\nonshppict` group of an inline picture (the metafile copy for old readers, produced by GDI+) is not written; readers
 * use the `\shppict` group.
 *
 * Adaptations to the EJ2 model:
 * - The EJ2 picture size is the displayed size and `widthScale`/`heightScale` the percentage of the image size, so the
 *   reference `Size` (the unscaled size) is `width * 100 / widthScale`.
 * - `TextWrappingStyle.None` (`wp:wrapNone`) is written as behind the text when `behindDocument` is set, otherwise in front of
 *   the text, which is how the .NET reader reads wrapNone.
 * - The reference writes the hyperlink of a picture (`Href`) from `hyperlinkTarget`.
 * - Text written inside a property (the link and the external link) is escaped so that the file keeps only ASCII characters.
 * - The color of a shape is the 6 digit hex of the color formats; `Color` values are converted through their hex.
 *
 * Not supported by the EJ2 model (the token is not written):
 * - `WPicture.LinkType` (`pibFlags`),
 * - the picture border (`PictureDescriptor.Border*`): `fLine` is written as 0, the value of a picture without borders,
 * - `FillFormat.ForeColor` (`fillBackColor`), `SecondaryOpacity` (`fillBackOpacity`), `Focus` (`fillFocus`),
 *   `TextureHorizontalScale` (`fillAngle`), `ReColor` (`fRecolorFillAsPicture` is written as 0) and `FillRectangle`
 *   (`fillRectLeft` and the others) of a shape fill.
 *
 * @private
 */
import { Picture } from '../images/index';
import { ImageFormat, sniffImageFormat } from '../images/image-sniff';
import { HorizontalOrigin, TextWrappingStyle, VerticalOrigin } from '../images/layout-types';
import { Shape } from '../drawing/drawing-shape';
import { FillType } from '../drawing/fill-format';
import { Color, colorToHexWire } from '../document/color';
import { HeaderFooter } from '../document/headers-footers';
import { _RtfWriter } from './rtf-writer';

/** `RtfNavigator.c_thirtyfive`. */
const THIRTY_FIVE: number = 35.5;
/** The size of the placeable header of a WMF. */
const WMF_HEADER_SIZE: number = 22;
/** The picture size from which the scale is multiplied by 10 (the largest value a size in twips can have). */
const LARGE_PICTURE_SIZE: number = 1638;

/**
 * The text of a shape color as the reference writes it: `65536 * B + 256 * G + R`.
 *
 * @param {_RtfWriter} w - The writer.
 * @param {string} hex - The color as 6 hex digits (RRGGBB); anything else is 0 (the value of an empty color).
 * @returns {string} The text.
 * @private
 */
export function getRtfAutoShapeColorFromHex(w: _RtfWriter, hex: string | undefined): string {
    void w;
    if (hex === undefined || !/^[0-9a-fA-F]{6}$/.test(hex)) {
        return '0';
    }
    const red: number = parseInt(hex.substring(0, 2), 16);
    const green: number = parseInt(hex.substring(2, 4), 16);
    const blue: number = parseInt(hex.substring(4, 6), 16);
    return String(65536 * blue + 256 * green + red);
}

/**
 * Gets the RTF AutoShape Color (GetRTFAutoShapeColor).
 *
 * @param {_RtfWriter} w - The writer.
 * @param {Color} color - The color; the transparent color is the empty color, 0.
 * @returns {string} The text.
 * @private
 */
export function getRtfAutoShapeColor(w: _RtfWriter, color: Color): string {
    return getRtfAutoShapeColorFromHex(w, colorToHexWire(color));
}

/**
 * The name of a fill type: the reference writes `FillFormat.FillType.ToString()`, the name of the enumeration member.
 *
 * @param {FillType} fillType - The fill type.
 * @returns {string} The name.
 */
function fillTypeName(fillType: FillType): string {
    switch (fillType) {
    case FillType.FillBackground:
        return 'FillBackground';
    case FillType.FillGradient:
        return 'FillGradient';
    case FillType.FillMixed:
        return 'FillMixed';
    case FillType.FillPatterned:
        return 'FillPatterned';
    case FillType.FillPicture:
        return 'FillPicture';
    case FillType.FillSolid:
        return 'FillSolid';
    case FillType.FillTextured:
        return 'FillTextured';
    default:
        return 'None';
    }
}

/**
 * Write Shape Fill tokens (BuildShapeFillTokens).
 *
 * @param {_RtfWriter} w - The writer.
 * @param {Shape} shape - The shape.
 * @returns {string} The text.
 * @private
 */
export function buildShapeFillTokens(w: _RtfWriter, shape: Shape): string {
    const fill: Shape['fillFormat'] = shape.fillFormat;
    const prop: (name: string, value: string) => string = (name: string, value: string): string =>
        w.m.shape.buildShapeProp(w, name, value);
    const colorHex: string | undefined = fill.colorHex;
    let out: string = '\r\n';
    if (fill.fill) {
        out += prop('fillType', fillTypeName(fill.effectiveFillType));
        out += prop('fillColor', getRtfAutoShapeColorFromHex(w, colorHex));
    }
    if (fill.transparency !== 0) {
        out += prop('fillOpacity', String(w.m.shapeLayout.roundHalfEven(w, 65536 * (1 - (fill.transparency / 100)))));
    }
    out += prop('fRecolorFillAsPicture', '0');
    if (!fill.fill && colorHex === undefined) {
        out += prop('fFilled', '0');
    }
    return out;
}

/**
 * Builds the picture (BuildPicture).
 *
 * @param {_RtfWriter} w - The writer.
 * @param {Picture} pic - The picture.
 * @param {boolean} isFieldShape - True for the picture of the result of a shape field.
 * @returns {string} The text; empty when the image cannot be written (see the module header).
 * @private
 */
export function buildPicture(w: _RtfWriter, pic: Picture, isFieldShape: boolean): string {
    if (getImage(w, pic) === undefined) {
        return '';
    }
    if (pic.textWrappingStyle === TextWrappingStyle.Inline) {
        return buildInLineImage(w, pic, isFieldShape);
    }
    return buildShapeImage(w, pic, isFieldShape);
}

/**
 * The image of a picture as the control word of the picture type and the bytes to write.
 */
interface _PictureImage {
    /** The control word, for example `\pngblip`. */
    control: string;
    /** The bytes; a WMF without the placeable header. */
    bytes: Uint8Array;
    /** True for a WMF. */
    isWmf: boolean;
}

/**
 * The image bytes of a picture by their format.
 *
 * @param {_RtfWriter} w - The writer.
 * @param {Picture} pic - The picture.
 * @returns {_PictureImage | undefined} The image; undefined when the picture has no bytes or the format needs a conversion.
 */
function getImage(w: _RtfWriter, pic: Picture): _PictureImage | undefined {
    void w;
    const bytes: Uint8Array | undefined = pic.imageBytes;
    if (bytes === undefined) {
        return undefined;
    }
    switch (sniffImageFormat(bytes)) {
    case ImageFormat.Png:
        return { control: '\\pngblip', bytes: bytes, isWmf: false };
    case ImageFormat.Jpeg:
        return { control: '\\jpegblip', bytes: bytes, isWmf: false };
    case ImageFormat.Emf:
        return { control: '\\emfblip', bytes: bytes, isWmf: false };
    case ImageFormat.Wmf:
        // Removes the placeable header from Wmf image, because these 22 bytes are not need for RTF document.
        return {
            control: '\\wmetafile8', isWmf: true,
            bytes: bytes[0] === 0xD7 && bytes[1] === 0xCD && bytes[2] === 0xC6 && bytes[3] === 0x9A ? bytes.slice(WMF_HEADER_SIZE) : bytes
        };
    default:
        return undefined;
    }
}

/**
 * The unscaled size of a picture in points (`WPicture.Size` of the reference).
 *
 * @param {Picture} pic - The picture.
 * @returns {{ width: number, height: number }} The size.
 */
function unscaledSize(pic: Picture): { width: number; height: number; } {
    const scaleX: number = pic.widthScale;
    const scaleY: number = pic.heightScale;
    return {
        width: scaleX > 0 ? (pic.width * 100) / scaleX : pic.width,
        height: scaleY > 0 ? (pic.height * 100) / scaleY : pic.height
    };
}

/**
 * Whether a picture is in a header or a footer (`WPicture.IsHeaderPicture`).
 *
 * @param {Picture} pic - The picture.
 * @returns {boolean} True for a picture of a header or footer.
 */
function isHeaderPicture(pic: Picture): boolean {
    let current: unknown = pic.ownerParagraph;
    for (let depth: number = 0; depth < 64 && current !== undefined && current !== null; depth++) {
        if (current instanceof HeaderFooter) {
            return true;
        }
        current = (current as { owner?: unknown }).owner;
    }
    return false;
}

/**
 * The wrapping style of a picture for the rtf (wrapNone is behind or in front of the text).
 *
 * @param {Picture} pic - The picture.
 * @returns {TextWrappingStyle} The style.
 */
function pictureWrapStyle(pic: Picture): TextWrappingStyle {
    const style: TextWrappingStyle = pic.textWrappingStyle;
    if (style === TextWrappingStyle.None) {
        return pic.behindDocument ? TextWrappingStyle.BehindText : TextWrappingStyle.InFrontOfText;
    }
    return style;
}

/**
 * Escapes the text of a property: the backslash and the braces, and every character that is not ASCII (as `\uN?`).
 *
 * @param {string} text - The text.
 * @returns {string} The text with only ASCII characters.
 */
function escapeText(text: string): string {
    let out: string = '';
    for (let i: number = 0; i < text.length; i++) {
        const code: number = text.charCodeAt(i);
        if (text.charAt(i) === '\\' || text.charAt(i) === '{' || text.charAt(i) === '}') {
            out += '\\' + text.charAt(i);
        } else if (code < 32 || code > 126) {
            out += '\\u' + (code > 32767 ? code - 65536 : code) + '?';
        } else {
            out += text.charAt(i);
        }
    }
    return out;
}

/**
 * The origin tokens of a floating picture (`\shpbx...`, `\shpby...`).
 *
 * @param {Picture} pic - The picture.
 * @returns {string} The text.
 */
function buildPictureOrigins(pic: Picture): string {
    let out: string = '';
    const horizontal: HorizontalOrigin | undefined = pic.horizontalOrigin;
    if (horizontal === HorizontalOrigin.Page) {
        out += '\\shpbxpage';
    } else if (horizontal === HorizontalOrigin.Margin || horizontal === HorizontalOrigin.LeftMargin
        || horizontal === HorizontalOrigin.RightMargin || horizontal === HorizontalOrigin.InsideMargin
        || horizontal === HorizontalOrigin.OutsideMargin) {
        out += '\\shpbxmargin';
    } else if (horizontal === HorizontalOrigin.Column) {
        out += '\\shpbxcolumn';
    }
    const vertical: VerticalOrigin | undefined = pic.verticalOrigin;
    if (vertical === VerticalOrigin.Page) {
        out += '\\shpbypage';
    } else if (vertical === VerticalOrigin.Margin) {
        out += '\\shpbymargin';
    } else if (vertical === VerticalOrigin.Paragraph) {
        out += '\\shpbypara';
    }
    return out;
}

/**
 * Builds the shape image (BuildShapeImage): a floating picture.
 *
 * @param {_RtfWriter} w - The writer.
 * @param {Picture} pic - The picture.
 * @param {boolean} isFieldShape - True for the picture of the result of a shape field.
 * @returns {string} The text.
 * @private
 */
export function buildShapeImage(w: _RtfWriter, pic: Picture, isFieldShape: boolean): string {
    const twips: number = w.m.helper.TWENTIETH_OF_POINT;
    const round: (value: number) => number = (value: number): number => w.m.shapeLayout.roundHalfEven(w, value);
    const prop: (name: string, value: string) => string = (name: string, value: string): string =>
        w.m.shape.buildShapeProp(w, name, value);
    const style: TextWrappingStyle = pictureWrapStyle(pic);
    let out: string = '{' + w.m.section.buildCharacterFormat(w, pic.characterFormat) + '{\\shp{\\*\\shpinst';
    let horizontalPosition: number = pic.horizontalPosition === undefined ? 0 : pic.horizontalPosition;
    let verticalPosition: number = pic.verticalPosition === undefined ? 0 : pic.verticalPosition;
    let width: number = round(pic.width * twips);
    let height: number = round(pic.height * twips);
    // A picture with a rotation between these angles has the height and the width interchanged and different positions.
    if ((pic.rotation >= 44 && pic.rotation <= 134) || (pic.rotation >= 225 && pic.rotation <= 314)) {
        const difference: number = Math.abs(pic.width - pic.height) / 2;
        if (pic.width < pic.height) {
            horizontalPosition = horizontalPosition - difference;
            verticalPosition = verticalPosition + difference;
        } else if (pic.width > pic.height) {
            verticalPosition = verticalPosition - difference;
            horizontalPosition = horizontalPosition + difference;
        }
        width = round(pic.height * twips);
        height = round(pic.width * twips);
    }
    out += w.m.shapeLayout.buildShapePosition(w, horizontalPosition, verticalPosition, width, height);
    out += isHeaderPicture(pic) ? '\\shpfhdr1' : '\\shpfhdr0';
    out += buildPictureOrigins(pic);
    out += w.m.shape.buildWrappingStyle(w, style, pic.textWrappingType);
    out += '\\shpz' + Math.floor(pic.orderIndex / 1024);
    out += prop('shapeType', '75');
    const rotationValue: number = pic.rotation * 65536;
    if (rotationValue !== 0) {
        out += prop('rotation', w.m.shapeLayout.formatFloat(w, rotationValue));
    }
    out += buildPictureProperties(w, pic, isFieldShape);
    out += w.m.shapeLayout.buildHorAlignm(w, pic.horizontalAlignment);
    out += w.m.shapeLayout.buildHorPos(w, pic.horizontalOrigin);
    out += w.m.shapeLayout.buildVertAlignm(w, pic.verticalAlignment);
    out += w.m.shapeLayout.buildVertPos(w, pic.verticalOrigin);
    // Allows shape to anchor and position inside table cells.
    out += w.m.shapeLayout.buildLayoutInCell(w, pic.layoutInCell);
    if (style === TextWrappingStyle.BehindText) {
        out += prop('fBehindDocument', '1');
    }
    return out + '}}}\r\n';
}

/**
 * The link, hyperlink and image properties of a floating picture (`pibName`, `pihlShape`, `pib`, `fLine`).
 *
 * @param {_RtfWriter} w - The writer.
 * @param {Picture} pic - The picture.
 * @param {boolean} isFieldShape - True for the picture of the result of a shape field.
 * @returns {string} The text.
 */
function buildPictureProperties(w: _RtfWriter, pic: Picture, isFieldShape: boolean): string {
    let out: string = '';
    if (pic.externalLink !== undefined && pic.externalLink.length > 0) {
        out += '{\\sp{\\sn pibName}{\\sv ' + escapeText(pic.externalLink) + '}}';
    }
    // The LinkType (pibFlags) is not modeled.
    if (pic.hyperlinkTarget !== undefined && pic.hyperlinkTarget.length > 0) {
        out += w.m.shape.buildShapeProp(w, 'pihlShape', buildPictureLink(w, pic));
    }
    out += w.m.shape.buildShapeProp(w, 'pib', buildPictureProp(w, pic, isFieldShape));
    // The picture border is not modeled: a picture without borders has no line.
    out += w.m.shape.buildShapeProp(w, 'fLine', '0');
    return out;
}

/**
 * Builds the Inline Image (BuildInLineImage).
 *
 * @param {_RtfWriter} w - The writer.
 * @param {Picture} pic - The picture.
 * @param {boolean} isFieldShape - True for the picture of the result of a shape field.
 * @returns {string} The text.
 * @private
 */
export function buildInLineImage(w: _RtfWriter, pic: Picture, isFieldShape: boolean): string {
    const image: _PictureImage | undefined = getImage(w, pic);
    if (image === undefined) {
        return '';
    }
    let out: string = '{' + w.m.section.buildCharacterFormat(w, pic.characterFormat);
    if (image.isWmf) {
        out += buildMetafileProp(w, pic);
    } else {
        out += '{\\shppict';
        const size: { width: number; height: number; } = unscaledSize(pic);
        const scaleX: number = w.m.shapeLayout.roundHalfEven(w, pic.widthScale * 10);
        const scaleY: number = w.m.shapeLayout.roundHalfEven(w, pic.heightScale * 10);
        // The size is greater than 1638: the scale is multiplied by 10 and the size is divided by it.
        if ((size.height > LARGE_PICTURE_SIZE || size.width > LARGE_PICTURE_SIZE) && scaleX > 0 && scaleY > 0) {
            out += buildPictureData(w, image, isFieldShape, [pic.widthScale * 10, pic.heightScale * 10,
                (pic.width * 100) / scaleX, (pic.height * 100) / scaleY]);
        } else {
            out += buildPictureData(w, image, isFieldShape, [pic.widthScale, pic.heightScale, size.width, size.height]);
        }
        // The \nonshppict group (a metafile made with GDI+) is not written.
        out += '}';
    }
    return out + '}';
}

/**
 * The hexadecimal text of the bytes (BitConverter.ToString without the dashes).
 *
 * @param {Uint8Array} bytes - The bytes.
 * @returns {string} The upper case hexadecimal digits.
 */
function toHex(bytes: Uint8Array): string {
    const digits: string[] = [];
    for (let i: number = 0; i < 256; i++) {
        digits.push((i < 16 ? '0' : '') + i.toString(16).toUpperCase());
    }
    const parts: string[] = [];
    let chunk: string[] = [];
    for (let i: number = 0; i < bytes.length; i++) {
        chunk.push(digits[bytes[i]]);
        if (chunk.length === 8192) {
            parts.push(chunk.join(''));
            chunk = [];
        }
    }
    parts.push(chunk.join(''));
    return parts.join('');
}

/**
 * The size and scale control words of a picture.
 *
 * @param {_RtfWriter} w - The writer.
 * @param {number[]} values - The horizontal scale, the vertical scale, the width and the height of the unscaled picture.
 * @returns {string} The text, from `\picscalex` to `\pich`.
 */
function buildPictureSize(w: _RtfWriter, values: number[]): string {
    const twips: number = w.m.helper.TWENTIETH_OF_POINT;
    const round: (value: number) => number = (value: number): number => w.m.shapeLayout.roundHalfEven(w, value);
    return '\\picscalex' + round(values[0]) + '\\picscaley' + round(values[1])
        + '\\picwgoal' + round(values[2] * twips) + '\\pichgoal' + round(values[3] * twips)
        + '\\picw' + round(values[2] * THIRTY_FIVE) + '\\pich' + round(values[3] * THIRTY_FIVE);
}

/**
 * The `\pict` group of an image.
 *
 * @param {_RtfWriter} w - The writer.
 * @param {_PictureImage} image - The image.
 * @param {boolean} isFieldShape - True for the picture of the result of a shape field.
 * @param {number[]} values - The horizontal scale, the vertical scale, the width and the height of the unscaled picture.
 * @returns {string} The text.
 */
function buildPictureData(w: _RtfWriter, image: _PictureImage, isFieldShape: boolean, values: number[]): string {
    let out: string = '{\\pict';
    // Writes the defshp token for picture followed by the shape inside the field result of shape field
    // in order to preserve the shape wrapping style properly.
    if (isFieldShape) {
        out += '{\\*\\picprop\\defshp{\\sp{\\sn fPseudoInline}{\\sv 1}}{\\sp{\\sn fLayoutInCell}{\\sv 1}}'
            + '{\\sp{\\sn fLockPosition}{\\sv 1}}{\\sp{\\sn fLockRotation}{\\sv 1}}}';
    }
    out += buildPictureSize(w, values);
    // Write control word for picture type
    out += image.control + ' ' + toHex(image.bytes) + '}\r\n';
    return out;
}

/**
 * Determine whether the image is WMF format (IsWmfImage).
 *
 * @param {_RtfWriter} w - The writer.
 * @param {Picture} picture - The picture.
 * @returns {boolean} True when the image bytes are a WMF.
 * @private
 */
export function isWmfImage(w: _RtfWriter, picture: Picture): boolean {
    const image: _PictureImage | undefined = getImage(w, picture);
    return image !== undefined && image.isWmf;
}

/**
 * Builds the picture property (BuildPictureProp).
 *
 * @param {_RtfWriter} w - The writer.
 * @param {Picture} pic - The picture.
 * @param {boolean} isFieldShape - True for the picture of the result of a shape field.
 * @returns {string} The text; empty when the image cannot be written (see the module header).
 * @private
 */
export function buildPictureProp(w: _RtfWriter, pic: Picture, isFieldShape: boolean): string {
    const image: _PictureImage | undefined = getImage(w, pic);
    if (image === undefined) {
        return '';
    }
    const size: { width: number; height: number; } = unscaledSize(pic);
    return buildPictureData(w, image, isFieldShape, [pic.widthScale, pic.heightScale, size.width, size.height]);
}

/**
 * Builds the picture property (BuildPictureProp) of the picture of a picture watermark: the `WordPicture` of the reference is a
 * picture of the watermark size at the scale 100.
 *
 * @param {_RtfWriter} w - The writer.
 * @param {Uint8Array} bytes - The image bytes.
 * @param {number} width - The width in points.
 * @param {number} height - The height in points.
 * @returns {string} The text; empty when the image cannot be written (see the module header).
 * @private
 */
export function buildWatermarkPictureProp(w: _RtfWriter, bytes: Uint8Array, width: number, height: number): string {
    const holder: Picture = { imageBytes: bytes } as unknown as Picture;
    const image: _PictureImage | undefined = getImage(w, holder);
    if (image === undefined) {
        return '';
    }
    return buildPictureData(w, image, false, [100, 100, width, height]);
}

/**
 * Builds the picture link (BuildPictureLink): the hyperlink of the picture.
 *
 * @param {_RtfWriter} w - The writer.
 * @param {Picture} pic - The picture.
 * @returns {string} The text.
 * @private
 */
export function buildPictureLink(w: _RtfWriter, pic: Picture): string {
    void w;
    const href: string = escapeText(pic.hyperlinkTarget === undefined ? '' : pic.hyperlinkTarget);
    return '{\\*\\hl{\\hlfr ' + href + '}{\\hlsrc ' + href + '}}';
}

/**
 * Builds the metafile properties (BuildMetafileProp): the WMF of a picture. The reference converts other images to a metafile
 * with GDI+; that is not ported, so the text is empty for an image that is not a WMF.
 *
 * @param {_RtfWriter} w - The writer.
 * @param {Picture} pic - The picture.
 * @returns {string} The text.
 * @private
 */
export function buildMetafileProp(w: _RtfWriter, pic: Picture): string {
    const image: _PictureImage | undefined = getImage(w, pic);
    if (image === undefined || !image.isWmf) {
        return '';
    }
    const size: { width: number; height: number; } = unscaledSize(pic);
    return buildPictureData(w, image, false, [pic.widthScale, pic.heightScale, size.width, size.height]);
}
