/* eslint-disable security/detect-object-injection -- the indexes are loop counters over local arrays and keys of fixed tables */
/**
 * RTF shape writer: a drawing shape as `\shp` (RtfShapeWriter.cs of the reference, plus the shadow, 3-D and adjust value
 * tokens of RtfPictureWriter.cs).
 *
 * Placement: `buildShapeAdjustValuesTokens`, `buildShapeShadowTokens`, `generateOffsetXandY`, `buildShape3DTokens`,
 * `buildRenderMode` and `buildExtrusionplane` are declared in RtfPictureWriter.cs in the reference; they are in this module
 * because they need the shape geometry. The fill tokens, the colors and the pictures are in `rtf-picture-writer.ts`.
 *
 * Adaptations to the EJ2 model:
 * - The reference mutates the shape (the wrapping style of an inline shape, width/height/position of a rotated shape, the
 *   guide list). The writer only reads the document, so the changed values are kept in a local {@link _ShapeGeometry}.
 * - `FallbackPic` does not exist, so an inline shape is always written as top and bottom (`\shpwr1`), as the reference
 *   does for a shape without a fallback picture.
 * - `ShapeGuide` (the adjust values of the preset geometry, `a:prstGeom/a:avLst`) is read from the serialized shape
 *   (`toOpenXml()`), because the EJ2 shape does not expose it for preset geometries.
 * - `TextWrappingStyle.None` (`wp:wrapNone`) is written like in-front-of-text, the .NET reader reads wrapNone as in front of
 *   or behind the text; the shape reports behind-text/in-front-of-text itself when `behindDoc` is set.
 *
 * Not supported by the EJ2 model (the token is not written):
 * - `FallbackPic` (the picture written after the shape),
 * - `EffectList` (shadow and 3-D effect): the formatting functions are complete and are driven by {@link _ShapeShadow} and
 *   {@link _ShapeThreeD}; no EJ2 property provides them, so `readShapeShadow` and `readShapeThreeD` return undefined,
 * - `WrapFormat.WrapPolygon` (`pWrapPolygonVertices`, `fEditedWrap`),
 * - `LineFormat.LineJoin`, `MiterJoinLimit`, compound `Style` other than single, `BeginArrowheadLength`,
 *   `EndArrowheadLength` (all are written only when they differ from the default, and the model holds the default),
 * - `LineFormat.ForeColor` (`lineBackColor` is written as 0, the value of an empty color).
 *
 * @private
 */
import { Shape } from '../drawing/drawing-shape';
import { AutoShapeType } from '../drawing/shape-types';
import { ArrowheadStyle, LineCap, LineDashing } from '../drawing/sp-pr';
import { LineFormat, LineFormatType } from '../drawing/line-format';
import { Color } from '../document/color';
import { OpenXmlAttribute, OpenXmlElement } from '../../core/xml/index';
import { OpenXmlChild } from '../../core/xml/model';
import {
    HorizontalOrigin, TextWrappingStyle, TextWrappingType, VerticalOrigin, HorizontalAlignment
} from '../images/layout-types';
import { _RtfWriter } from './rtf-writer';

/** The values of EMUs per point (DLSConstants.EmusPerPoint). */
const EMUS_PER_POINT: number = 12700;
/** DLSConstants.FixedPointsUnit. */
const FIXED_POINTS_UNIT: number = 65536;
/** DLSConstants.ImageScalingFactor. */
const IMAGE_SCALING_FACTOR: number = 10;

/**
 * An adjust value of the preset geometry (an entry of `ShapeGuide`).
 *
 * @private
 */
export interface _ShapeGuide {
    /** The name of the guide, for example `adj1`. */
    key: string;
    /** The formula of the guide, for example `val 25000`. */
    value: string;
}

/**
 * The geometry of a shape as the writer needs it: the values the reference changes on the shape itself.
 *
 * @private
 */
export interface _ShapeGeometry {
    /** The width in points (swapped for a rotated shape). */
    width: number;
    /** The height in points (swapped for a rotated shape). */
    height: number;
    /** The horizontal position in points. */
    horizontalPosition: number;
    /** The vertical position in points. */
    verticalPosition: number;
    /** The wrapping style (an inline shape is top and bottom). */
    wrapStyle: TextWrappingStyle;
    /** The adjust values. */
    guides: _ShapeGuide[];
}

/**
 * The shadow of a shape (`EffectList[0].ShadowFormat` of the reference). The EJ2 model has no shadow.
 *
 * @private
 */
export interface _ShapeShadow {
    /** The .NET `ShadowType` value; 0 is `Single`. */
    shadowType: number;
    /** The shadow color. */
    color: Color;
    transparency: number;
    nonChoiceShadowOffsetX: number;
    nonChoiceShadowOffsetY: number;
    shadowOffsetX: number;
    shadowOffsetY: number;
    shadowOffset2X: number;
    shadowOffset2Y: number;
    horizontalSkewAngle: number;
    verticalSkewAngle: number;
    verticalScalingFactor: number;
    horizontalScalingFactor: number;
    shadowPerspectiveMatrix: string | undefined;
    originX: number;
    originY: number;
    obscured: boolean;
    visible: boolean;
}

/**
 * The 3-D format of a shape (`EffectList[1].ThreeDFormat` of the reference). An undefined property is a property that is not in
 * `PropertiesHash`. The EJ2 model has no 3-D format.
 *
 * @private
 */
export interface _ShapeThreeD {
    specularity?: number;
    diffusity?: number;
    shininess?: number;
    edge?: number;
    foreDepth?: number;
    /** The back depth in points. */
    backDepth?: number;
    /** `xy`, `yz` or `zx`. */
    extrusionPlane?: string;
    extrusionColor?: Color;
    colorMode?: number;
    visible?: boolean;
    metal?: boolean;
    /** `ThreeDFormat.HasExtrusionColor`. */
    hasExtrusionColor: boolean;
    /** `ThreeDFormat.HasLightRigEffect`. */
    hasLightRigEffect: boolean;
    rotationAngleY?: number;
    rotationAngleX?: number;
    rotationX?: number;
    rotationY?: number;
    rotationZ?: number;
    orientationAngle?: number;
    autoRotationCenter?: boolean;
    rotationCenterX?: number;
    rotationCenterY?: number;
    rotationCenterZ?: number;
    /** `solid`, `wireframe` or `boundingCube`. */
    extrusionRenderMode?: string;
    viewPointX?: number;
    viewPointY?: number;
    viewPointZ?: number;
    viewPointOriginX?: number;
    viewPointOriginY?: number;
    skewAngle?: number;
    skewAmount?: number;
    brightness?: number;
    lightRigRotationX?: number;
    lightRigRotationY?: number;
    lightRigRotationZ?: number;
    lightLevel?: number;
    lightRigRotation2X?: number;
    lightRigRotation2Y?: number;
    lightRigRotation2Z?: number;
    lightLevel2?: number;
    lightHarsh?: boolean;
    lightHarsh2?: boolean;
    /** The name of the camera preset. */
    cameraPresetType?: string;
}

/**
 * Builds the shape property (BuildShapeProp).
 *
 * @param {_RtfWriter} w - The writer.
 * @param {string} name - The name of the property.
 * @param {string} value - The property value.
 * @returns {string} The text.
 * @private
 */
export function buildShapeProp(w: _RtfWriter, name: string, value: string): string {
    void w;
    return '{\\sp{\\sn ' + name + '}{\\sv ' + value + '}}';
}

/**
 * The text of a rounded number.
 *
 * @param {_RtfWriter} w - The writer.
 * @param {number} value - The value.
 * @returns {string} `Math.Round(value).ToString()`.
 */
function rnd(w: _RtfWriter, value: number): string {
    return String(w.m.shapeLayout.roundHalfEven(w, value));
}

/**
 * The text of a number.
 *
 * @param {_RtfWriter} w - The writer.
 * @param {number} value - The value.
 * @returns {string} `value.ToString()`.
 */
function num(w: _RtfWriter, value: number): string {
    return w.m.shapeLayout.formatFloat(w, value);
}

/**
 * The number of a name, 0 for an undefined value.
 *
 * @param {number | undefined} value - The value.
 * @returns {number} The value.
 */
function orZero(value: number | undefined): number {
    return value === undefined ? 0 : value;
}

/**
 * Reads the adjust values of the preset geometry (`a:prstGeom/a:avLst/a:gd`) of a shape (ShapeGuide).
 *
 * @param {Shape} shape - The shape.
 * @returns {_ShapeGuide[]} The adjust values in document order; empty when the shape has none.
 */
function readShapeGuides(shape: Shape): _ShapeGuide[] {
    let root: OpenXmlElement;
    try {
        root = shape.toOpenXml();
    } catch (e) {
        return [];
    }
    const geometry: OpenXmlElement | undefined = findElement(root, 'prstGeom');
    const list: OpenXmlElement | undefined = geometry === undefined ? undefined : findElement(geometry, 'avLst');
    const guides: _ShapeGuide[] = [];
    if (list === undefined) {
        return guides;
    }
    for (let i: number = 0; i < list.children.length; i++) {
        const child: OpenXmlChild = list.children[i];
        if (child.kind === 'element' && child.localName === 'gd') {
            const name: OpenXmlAttribute | undefined = findAttribute(child, 'name');
            const formula: OpenXmlAttribute | undefined = findAttribute(child, 'fmla');
            guides.push({ key: name === undefined ? '' : name.value, value: formula === undefined ? '' : formula.value });
        }
    }
    return guides;
}

/**
 * The first element with a local name, searching the element itself and its descendants.
 *
 * @param {OpenXmlElement} root - The element.
 * @param {string} localName - The local name.
 * @returns {OpenXmlElement | undefined} The element.
 */
function findElement(root: OpenXmlElement, localName: string): OpenXmlElement | undefined {
    if (root.localName === localName) {
        return root;
    }
    for (let i: number = 0; i < root.children.length; i++) {
        const child: OpenXmlChild = root.children[i];
        if (child.kind === 'element') {
            const found: OpenXmlElement | undefined = findElement(child, localName);
            if (found !== undefined) {
                return found;
            }
        }
    }
    return undefined;
}

/**
 * The attribute of an element without a namespace.
 *
 * @param {OpenXmlElement} element - The element.
 * @param {string} localName - The name of the attribute.
 * @returns {OpenXmlAttribute | undefined} The attribute.
 */
function findAttribute(element: OpenXmlElement, localName: string): OpenXmlAttribute | undefined {
    for (let i: number = 0; i < element.attributes.length; i++) {
        if (element.attributes[i].localName === localName) {
            return element.attributes[i];
        }
    }
    return undefined;
}

/**
 * The shadow of a shape (`EffectList[0]`). The EJ2 shape has no shadow property.
 *
 * @param {_RtfWriter} w - The writer.
 * @param {Shape} shape - The shape.
 * @returns {_ShapeShadow | undefined} Always undefined.
 * @private
 */
export function readShapeShadow(w: _RtfWriter, shape: Shape): _ShapeShadow | undefined {
    void w;
    void shape;
    return undefined;
}

/**
 * The 3-D format of a shape (`EffectList[1]`). The EJ2 shape has no 3-D property.
 *
 * @param {_RtfWriter} w - The writer.
 * @param {Shape} shape - The shape.
 * @returns {_ShapeThreeD | undefined} Always undefined.
 * @private
 */
export function readShapeThreeD(w: _RtfWriter, shape: Shape): _ShapeThreeD | undefined {
    void w;
    void shape;
    return undefined;
}

/**
 * The wrapping style of a shape for the rtf: an inline shape without a fallback picture is top and bottom, wrapNone is in front
 * of the text.
 *
 * @param {Shape} shape - The shape.
 * @returns {TextWrappingStyle} The style.
 */
function effectiveWrapStyle(shape: Shape): TextWrappingStyle {
    const style: TextWrappingStyle = shape.wrapFormat.textWrappingStyle;
    if (style === TextWrappingStyle.Inline) {
        return TextWrappingStyle.TopAndBottom;
    }
    return style === TextWrappingStyle.None ? TextWrappingStyle.InFrontOfText : style;
}

/**
 * Builds the shape (BuildShape).
 *
 * @param {_RtfWriter} w - The writer.
 * @param {Shape} shape - The shape.
 * @returns {string} The text; empty for a shape without a known auto shape type.
 * @private
 */
export function buildShape(w: _RtfWriter, shape: Shape): string {
    if (shape.autoShapeType === AutoShapeType.Unknown) {
        return '';
    }
    const geo: _ShapeGeometry = {
        width: orZero(shape.width), height: orZero(shape.height), horizontalPosition: orZero(shape.horizontalPosition),
        verticalPosition: orZero(shape.verticalPosition), wrapStyle: effectiveWrapStyle(shape), guides: readShapeGuides(shape)
    };
    let out: string = '{\\shp{\\*\\shpinst';
    out += buildShapeBasicTokens(w, shape, geo);
    out += buildShapePositionTokens(w, shape, geo);
    out += buildShapeObjectTypeTokens(w, shape, geo);
    out += buildShapeHorizontalLineTokens(w, shape);
    out += buildShapeLineTokens(w, shape);
    if (shape.fillInternal !== undefined) {
        out += w.m.picture.buildShapeFillTokens(w, shape);
    }
    if (geo.guides.length !== 0) {
        out += buildShapeAdjustValuesTokens(w, geo, shape.autoShapeType);
    }
    const shadow: _ShapeShadow | undefined = readShapeShadow(w, shape);
    if (shadow !== undefined) {
        out += buildShapeShadowTokens(w, shadow);
    }
    const threeD: _ShapeThreeD | undefined = readShapeThreeD(w, shape);
    if (threeD !== undefined) {
        out += buildShape3DTokens(w, threeD);
    }
    // Allows shape to anchor and position inside table cells.
    out += w.m.shapeLayout.buildLayoutInCell(w, shape.layoutInCell);
    out += '}';
    out += buildShapeText(w, shape);
    // Writes "shp" end
    out += '}';
    return out + '\r\n';
}

/**
 * The text of the shape (`\shptxt`): written only when the text body has items.
 *
 * @param {_RtfWriter} w - The writer.
 * @param {Shape} shape - The shape.
 * @returns {string} The text.
 */
function buildShapeText(w: _RtfWriter, shape: Shape): string {
    const tempNestedLevel: number = w.tableNestedLevel;
    w.tableNestedLevel = 0;
    let out: string = '';
    // If the shape has no items from textbody then the shptxt properties need not to write.
    if (shape.isTextBox() && shape.textBody.items.count > 0) {
        out = '{\\shptxt' + w.buildBodyItems(shape.textBody) + '}';
    }
    w.tableNestedLevel = tempNestedLevel;
    return out;
}

/**
 * Checks whether the substring starting at the given index matches the specified value (IsSubstringEqual).
 *
 * @param {_RtfWriter} w - The writer.
 * @param {string} str - The source string.
 * @param {number} start - The starting index.
 * @param {string} value - The value to compare.
 * @returns {boolean} True if the rest of the string is equal to the value.
 * @private
 */
export function isSubstringEqual(w: _RtfWriter, str: string, start: number, value: string): boolean {
    void w;
    if (str === undefined || value === undefined) {
        return false;
    }
    return str.length - start === value.length && str.substring(start) === value;
}

/**
 * Builds the wrapping style (BuildWrappingStyle).
 *
 * @param {_RtfWriter} w - The writer.
 * @param {TextWrappingStyle} style - The wrapping style.
 * @param {TextWrappingType} type - The wrapping type.
 * @returns {string} The text.
 * @private
 */
export function buildWrappingStyle(w: _RtfWriter, style: TextWrappingStyle, type: TextWrappingType): string {
    const wrapType: string = buildWrappingType(w, type);
    switch (style) {
    case TextWrappingStyle.TopAndBottom:
        return '\\shpwr1' + wrapType;
    case TextWrappingStyle.Square:
        return '\\shpwr2' + wrapType;
    case TextWrappingStyle.InFrontOfText:
    case TextWrappingStyle.None:
        return '\\shpwr3' + wrapType + '\\shpfblwtxt0';
    case TextWrappingStyle.Tight:
        return '\\shpwr4' + wrapType;
    case TextWrappingStyle.Through:
        return '\\shpwr5' + wrapType;
    case TextWrappingStyle.BehindText:
    case TextWrappingStyle.Inline:
        return '\\shpwr3' + wrapType + '\\shpfblwtxt1';
    default:
        return '';
    }
}

/**
 * Builds the wrapping type (BuildWrappingType).
 *
 * @param {_RtfWriter} w - The writer.
 * @param {TextWrappingType} type - The text wrapping type.
 * @returns {string} The text.
 * @private
 */
export function buildWrappingType(w: _RtfWriter, type: TextWrappingType): string {
    void w;
    switch (type) {
    case TextWrappingType.Both:
        return '\\shpwrk0';
    case TextWrappingType.Left:
        return '\\shpwrk1';
    case TextWrappingType.Right:
        return '\\shpwrk2';
    case TextWrappingType.Largest:
        return '\\shpwrk3';
    default:
        return '';
    }
}

/**
 * Whether the origin is one of the margin origins (`ToString().Contains("Margin")` of the reference).
 *
 * @param {string} origin - The origin token.
 * @returns {boolean} True for margin, leftMargin, topMargin and the other margin origins.
 */
function isMarginOrigin(origin: string): boolean {
    return origin.toLowerCase().indexOf('margin') >= 0;
}

/**
 * Write the Basic Shape Tokens (BuildShapeBasicTokens). A shape with a rotation between these angles has the height and the
 * width interchanged and different positions, so the values of the geometry are corrected here.
 *
 * @param {_RtfWriter} w - The writer.
 * @param {Shape} shape - The shape.
 * @param {_ShapeGeometry} geo - The geometry, changed for a rotated shape.
 * @returns {string} The text.
 * @private
 */
export function buildShapeBasicTokens(w: _RtfWriter, shape: Shape, geo: _ShapeGeometry): string {
    const rotation: number = shape.rotation;
    if ((rotation >= 44 && rotation <= 134) || (rotation >= 225 && rotation <= 314)) {
        const oldHeight: number = geo.height;
        geo.height = geo.width;
        geo.width = oldHeight;
        const difference: number = Math.abs(geo.height - geo.width) / 2;
        if (geo.height < geo.width) {
            geo.horizontalPosition = geo.horizontalPosition - difference;
            geo.verticalPosition = geo.verticalPosition + difference;
        }
        if (geo.height > geo.width) {
            geo.verticalPosition = geo.verticalPosition - difference;
            geo.horizontalPosition = geo.horizontalPosition + difference;
        }
    }
    const twips: number = w.m.helper.TWENTIETH_OF_POINT;
    const width: number = w.m.shapeLayout.roundHalfEven(w, geo.width * twips);
    const height: number = w.m.shapeLayout.roundHalfEven(w, geo.height * twips);
    let out: string = w.m.shapeLayout.buildShapePosition(w, geo.horizontalPosition, geo.verticalPosition, width, height);
    out += buildOriginTokens(w, shape);
    out += buildWrappingStyle(w, geo.wrapStyle, shape.wrapFormat.textWrappingType);
    out += '\\shpz' + shape.zOrderPosition + '\\shplid' + shape.shapeID;
    if (shape.lockAnchor) {
        out += '\\shplockanchor';
    }
    out += buildShapeProp(w, 'shapeType', String(w.m.shapeLayout.getAutoShapeType(w, shape.autoShapeType)));
    return out;
}

/**
 * The anchor tokens of the horizontal and vertical origin (`\shpbx...`, `\shpby...`).
 *
 * @param {_RtfWriter} w - The writer.
 * @param {Shape} shape - The shape.
 * @returns {string} The text.
 */
function buildOriginTokens(w: _RtfWriter, shape: Shape): string {
    void w;
    let out: string = '';
    const horizontal: HorizontalOrigin = shape.horizontalOrigin;
    if (horizontal === HorizontalOrigin.Page) {
        out += '\\shpbxpage';
    } else if (isMarginOrigin(horizontal)) {
        out += '\\shpbxmargin';
    } else if (horizontal === HorizontalOrigin.Column) {
        out += '\\shpbxcolumn';
    }
    if (horizontal === HorizontalOrigin.Character || isMarginOrigin(horizontal) || shape.isRelativeHeight
        || shape.isRelativeHorizontalPosition) {
        out += '\\shpbxignore';
    }
    const vertical: VerticalOrigin = shape.verticalOrigin;
    if (vertical === VerticalOrigin.Page) {
        out += '\\shpbypage';
    } else if (vertical === VerticalOrigin.Margin) {
        out += '\\shpbymargin';
    } else if (vertical === VerticalOrigin.Paragraph) {
        out += '\\shpbypara';
    }
    if (isMarginOrigin(vertical) || shape.isRelativeWidth || shape.isRelativeVerticalPosition) {
        out += '\\shpbyignore';
    }
    return out;
}

/**
 * Write the Shape Position tokens (BuildShapePositionTokens).
 *
 * @param {_RtfWriter} w - The writer.
 * @param {Shape} shape - The shape.
 * @param {_ShapeGeometry} geo - The geometry.
 * @returns {string} The text.
 * @private
 */
export function buildShapePositionTokens(w: _RtfWriter, shape: Shape, geo: _ShapeGeometry): string {
    const layout: _RtfWriter['m']['shapeLayout'] = w.m.shapeLayout;
    let out: string = '\r\n';
    out += layout.buildHorAlignm(w, shape.horizontalAlignment);
    out += layout.buildVertAlignm(w, shape.verticalAlignment);
    const horizontalOrigin: HorizontalOrigin = shape.isRelativeHorizontalPosition ? shape.relativeHorizontalOrigin : shape.horizontalOrigin;
    out += buildShapeProp(w, 'posrelh', String(layout.getHorizontalOriginValue(w, horizontalOrigin)));
    const verticalOrigin: VerticalOrigin = shape.isRelativeVerticalPosition ? shape.relativeHeightVerticalOrigin : shape.verticalOrigin;
    out += buildShapeProp(w, 'posrelv', String(layout.getVerticalOriginValue(w, verticalOrigin)));
    if (shape.relativeWidth !== 0) {
        out += buildShapeProp(w, 'pctHoriz', num(w, shape.relativeWidth * IMAGE_SCALING_FACTOR));
    }
    if (shape.relativeHeight !== 0) {
        out += buildShapeProp(w, 'pctVert', num(w, shape.relativeHeight * IMAGE_SCALING_FACTOR));
    }
    if (shape.relativeVerticalPosition !== 0) {
        out += buildShapeProp(w, 'pctVertPos', num(w, shape.relativeVerticalPosition * IMAGE_SCALING_FACTOR));
    }
    if (shape.relativeHorizontalPosition !== 0) {
        out += buildShapeProp(w, 'pctHorizPos', num(w, shape.relativeHorizontalPosition * IMAGE_SCALING_FACTOR));
    }
    if (shape.isRelativeHeight) {
        out += buildShapeProp(w, 'sizerelv', String(layout.getVerticalOriginValue(w, shape.relativeHeightVerticalOrigin)));
    }
    if (shape.isRelativeWidth) {
        out += buildShapeProp(w, 'sizerelh', String(layout.getHorizontalOriginValue(w, shape.relativeWidthHorizontalOrigin)));
    }
    if (!shape.wrapFormat.allowOverlap) {
        out += buildShapeProp(w, 'fAllowOverlap', '0');
    }
    if (geo.wrapStyle === TextWrappingStyle.Inline) {
        out += buildShapeProp(w, 'fPseudoInline', '1');
    }
    return out;
}

/**
 * Write Shape Object Type tokens (BuildShapeObjectTypeTokens).
 *
 * @param {_RtfWriter} w - The writer.
 * @param {Shape} shape - The shape.
 * @param {_ShapeGeometry} geo - The geometry.
 * @returns {string} The text.
 * @private
 */
export function buildShapeObjectTypeTokens(w: _RtfWriter, shape: Shape, geo: _ShapeGeometry): string {
    let out: string = '\r\n';
    const rotationValue: number = shape.rotation * FIXED_POINTS_UNIT;
    if (rotationValue !== 0) {
        out += buildShapeProp(w, 'rotation', num(w, rotationValue));
    }
    out += buildShapeProp(w, 'fFlipV', shape.flipVertical === false ? '0' : '1');
    out += buildShapeProp(w, 'fFlipH', shape.flipHorizontal === false ? '0' : '1');
    // The wrap polygon (pWrapPolygonVertices) is not modeled.
    const distances: Array<[string, number]> = [
        ['dxWrapDistLeft', shape.wrapFormat.distanceLeft], ['dyWrapDistTop', shape.wrapFormat.distanceTop],
        ['dxWrapDistRight', shape.wrapFormat.distanceRight], ['dyWrapDistBottom', shape.wrapFormat.distanceBottom]
    ];
    for (let i: number = 0; i < distances.length; i++) {
        if (distances[i][1] !== 0) {
            const emu: number = w.m.shapeLayout.roundHalfEven(w, distances[i][1] * EMUS_PER_POINT * 100) / 100;
            out += buildShapeProp(w, distances[i][0], num(w, emu));
        }
    }
    if (geo.wrapStyle === TextWrappingStyle.BehindText) {
        out += buildShapeProp(w, 'fBehindDocument', '1');
    }
    if (!shape.visible) {
        out += buildShapeProp(w, 'fHidden', '1');
    }
    return out;
}

/**
 * Write Shape Horizontal Line tokens (BuildShapeHorizontalLineTokens).
 *
 * @param {_RtfWriter} w - The writer.
 * @param {Shape} shape - The shape.
 * @returns {string} The text.
 * @private
 */
export function buildShapeHorizontalLineTokens(w: _RtfWriter, shape: Shape): string {
    let out: string = '\r\n';
    switch (shape.horizontalAlignment) {
    case HorizontalAlignment.Left:
        out += buildShapeProp(w, 'alignHR', '0');
        break;
    case HorizontalAlignment.Center:
        out += buildShapeProp(w, 'alignHR', '1');
        break;
    case HorizontalAlignment.Right:
        out += buildShapeProp(w, 'alignHR', '2');
        break;
    default:
        break;
    }
    if (shape.isHorizontalRule) {
        out += buildShapeProp(w, 'fHorizRule', '1');
        const rule: Shape['horizontalRuleFormat'] = shape.horizontalRuleFormat;
        if (rule !== undefined && rule.standard === true) {
            out += buildShapeProp(w, 'fStandardHR', '1');
        }
        if (rule !== undefined && rule.noShade === true) {
            out += buildShapeProp(w, 'fNoShadeHR', '1');
        }
    }
    if (shape.widthScale !== 0) {
        out += buildShapeProp(w, 'pctHR', num(w, shape.widthScale * 10));
    }
    return out;
}

/**
 * The number of a dash style in the .NET `LineDashing` enumeration.
 *
 * @param {LineDashing} dash - The dash style.
 * @returns {number} The number; 0 for solid and unknown.
 */
function dashingValue(dash: LineDashing): number {
    switch (dash) {
    case LineDashing.SystemDash:
        return 1;
    case LineDashing.SystemDot:
        return 2;
    case LineDashing.SystemDashDot:
        return 3;
    case LineDashing.SystemDashDotDot:
        return 4;
    case LineDashing.Dot:
        return 5;
    case LineDashing.Dash:
        return 6;
    case LineDashing.LargeDash:
        return 7;
    case LineDashing.DashDot:
        return 8;
    case LineDashing.LargeDashDot:
        return 9;
    case LineDashing.LargeDashDotDot:
        return 10;
    default:
        return 0;
    }
}

/**
 * The number of an arrowhead style in the .NET `ArrowheadStyle` enumeration.
 *
 * @param {ArrowheadStyle} style - The style.
 * @returns {number} The number.
 */
function arrowheadValue(style: ArrowheadStyle): number {
    switch (style) {
    case ArrowheadStyle.Triangle:
        return 1;
    case ArrowheadStyle.Stealth:
        return 2;
    case ArrowheadStyle.Diamond:
        return 3;
    case ArrowheadStyle.Oval:
        return 4;
    case ArrowheadStyle.Arrow:
        return 5;
    default:
        return 0;
    }
}

/**
 * The number of an arrowhead width in the .NET `LineEndWidth` enumeration (narrow 0, medium 1, wide 2).
 *
 * @param {string | undefined} size - The size token (`sm`, `med` or `lg`).
 * @returns {number} The number; medium when the size is not set.
 */
function arrowSizeValue(size: string | undefined): number {
    if (size === 'sm') {
        return 0;
    }
    return size === 'lg' ? 2 : 1;
}

/**
 * Write Shape Line tokens (BuildShapeLineTokens).
 *
 * @param {_RtfWriter} w - The writer.
 * @param {Shape} shape - The shape.
 * @returns {string} The text.
 * @private
 */
export function buildShapeLineTokens(w: _RtfWriter, shape: Shape): string {
    const line: Shape['lineFormat'] = shape.lineFormat;
    let out: string = '\r\n';
    out += buildShapeProp(w, 'fLine', line.line ? '1' : '0');
    // If the shape has no line then the line properties need not to write.
    if (!line.line) {
        return out;
    }
    const color: string | undefined = line.colorHex;
    out += buildShapeProp(w, 'lineColor', color === undefined ? w.m.picture.getRtfAutoShapeColor(w, line.color)
        : w.m.picture.getRtfAutoShapeColorFromHex(w, color));
    out += buildShapeProp(w, 'lineBackColor', '0');
    if (line.lineFormatType !== LineFormatType.Solid) {
        out += buildShapeProp(w, 'lineType', String(line.lineFormatType - 1));
    }
    const weight: number = orZero(line.weight);
    if (weight !== 0) {
        out += buildShapeProp(w, 'lineWidth', num(w, weight * EMUS_PER_POINT));
    }
    out += buildShapeLineStyleTokens(w, line);
    if (line.transparency !== 0) {
        out += buildShapeProp(w, 'lineOpacity', num(w, line.transparency));
    }
    return out;
}

/**
 * The dash, arrowhead and cap tokens of the line (the end of BuildShapeLineTokens). The join, the miter limit, the compound
 * style and the arrowhead lengths are not modeled; they are written by the reference only when they differ from the default.
 *
 * @param {_RtfWriter} w - The writer.
 * @param {LineFormat} line - The line format.
 * @returns {string} The text.
 */
function buildShapeLineStyleTokens(w: _RtfWriter, line: LineFormat): string {
    let out: string = '';
    if (line.dashStyle !== LineDashing.Solid) {
        out += buildShapeProp(w, 'lineDashing', String(dashingValue(line.dashStyle)));
    }
    if (line.beginArrowheadStyle !== ArrowheadStyle.None) {
        out += buildShapeProp(w, 'lineStartArrowhead', String(arrowheadValue(line.beginArrowheadStyle)));
    }
    if (line.endArrowheadStyle !== ArrowheadStyle.None) {
        out += buildShapeProp(w, 'lineEndArrowhead', String(arrowheadValue(line.endArrowheadStyle)));
    }
    if (arrowSizeValue(line.beginArrowheadSize) !== 1) {
        out += buildShapeProp(w, 'lineStartArrowWidth', String(arrowSizeValue(line.beginArrowheadSize)));
    }
    if (line.capStyle !== LineCap.Flat) {
        out += buildShapeProp(w, 'lineEndCapStyle', line.capStyle === LineCap.Round ? '0' : '1');
    }
    if (arrowSizeValue(line.endArrowheadSize) !== 1) {
        out += buildShapeProp(w, 'lineEndArrowWidth', String(arrowSizeValue(line.endArrowheadSize)));
    }
    return out;
}

/**
 * Write Shape Adjust Values tokens (BuildShapeAdjustValuesTokens): a guide named `adjust...` is written as it is, the others are
 * converted from the docx adjust values.
 *
 * @param {_RtfWriter} w - The writer.
 * @param {_ShapeGeometry} geo - The geometry with the guides.
 * @param {AutoShapeType} type - The auto shape type.
 * @returns {string} The text.
 * @private
 */
export function buildShapeAdjustValuesTokens(w: _RtfWriter, geo: _ShapeGeometry, type: AutoShapeType): string {
    let out: string = '\r\n';
    for (let i: number = 0; i < geo.guides.length; i++) {
        if (geo.guides[i].key.indexOf('adjust') >= 0) {
            out += buildShapeProp(w, geo.guides[i].key, geo.guides[i].value);
        } else {
            out += convertDocxAdjustValues(w, geo, type);
            break;
        }
    }
    return out;
}

/**
 * The adjust values of a guide list as numbers (`int.Parse(value.Substring(4))`); a guide that does not have the `val n` form
 * is left out.
 *
 * @param {_ShapeGuide[]} guides - The guides.
 * @returns {_ShapeGuide[]} The guides with a numeric value.
 */
function numericGuides(guides: _ShapeGuide[]): _ShapeGuide[] {
    return guides.filter((guide: _ShapeGuide): boolean => /^-?\d+$/.test(guide.value.substring(4)));
}

/**
 * The number of a guide (`int.Parse(value.Substring(4))`).
 *
 * @param {_ShapeGuide} guide - The guide.
 * @returns {number} The number.
 */
function guideNumber(guide: _ShapeGuide): number {
    return parseInt(guide.value.substring(4), 10);
}

/**
 * If the document parsed from docx then the adjust value format is different, so convert the docx adjust values to rtf adjust
 * values for each shape (ConvertDocxAdjustValues).
 *
 * @param {_RtfWriter} w - The writer.
 * @param {_ShapeGeometry} geo - The geometry with the guides, in the corrected width and height.
 * @param {AutoShapeType} type - The auto shape type.
 * @returns {string} The text.
 * @private
 */
export function convertDocxAdjustValues(w: _RtfWriter, geo: _ShapeGeometry, type: AutoShapeType): string {
    const guides: _ShapeGuide[] = numericGuides(geo.guides);
    switch (type) {
    case AutoShapeType.BentConnector3:
    case AutoShapeType.CurvedConnector3:
    case AutoShapeType.RoundedRectangle:
    case AutoShapeType.Octagon:
    case AutoShapeType.IsoscelesTriangle:
    case AutoShapeType.Cross:
    case AutoShapeType.Cube:
    case AutoShapeType.Bevel:
    case AutoShapeType.Sun:
    case AutoShapeType.Moon:
    case AutoShapeType.DoubleBracket:
    case AutoShapeType.DoubleBrace:
    case AutoShapeType.Plaque:
        return guides.map((guide: _ShapeGuide): string => buildShapeProp(w, 'adjustValue', rnd(w, guideNumber(guide) / 4.63))).join('');
    case AutoShapeType.FoldedCorner:
        return guides.map((guide: _ShapeGuide): string =>
            buildShapeProp(w, 'adjustValue', rnd(w, Math.abs(guideNumber(guide) / 4.63 - 21600)))).join('');
    case AutoShapeType.SmileyFace:
        return adjustSmileyFace(w, guides);
    case AutoShapeType.Parallelogram:
    case AutoShapeType.Hexagon:
        return adjustParallelogram(w, geo, guides);
    case AutoShapeType.Can:
        return adjustCan(w, geo, guides);
    case AutoShapeType.LeftBracket:
    case AutoShapeType.RightBracket:
        return adjustBracket(w, geo, guides);
    case AutoShapeType.LeftBrace:
    case AutoShapeType.RightBrace:
        return adjustBrace(w, geo, guides);
    default:
        return convertDocxAdjustValuesOfStarsAndRibbons(w, guides, type);
    }
}

/**
 * The adjust values of the stars, ribbons, scrolls, waves and callouts (the second half of ConvertDocxAdjustValues).
 *
 * @param {_RtfWriter} w - The writer.
 * @param {_ShapeGuide[]} guides - The numeric guides.
 * @param {AutoShapeType} type - The auto shape type.
 * @returns {string} The text.
 */
function convertDocxAdjustValuesOfStarsAndRibbons(w: _RtfWriter, guides: _ShapeGuide[], type: AutoShapeType): string {
    switch (type) {
    case AutoShapeType.Star4Point:
    case AutoShapeType.Star8Point:
    case AutoShapeType.Star16Point:
    case AutoShapeType.Star24Point:
    case AutoShapeType.Star32Point:
        return guides.map((guide: _ShapeGuide): string =>
            buildShapeProp(w, 'adjustValue', rnd(w, (50000 - guideNumber(guide)) / 4.62962963))).join('');
    case AutoShapeType.UpRibbon:
        return adjustUpRibbon(w, guides);
    case AutoShapeType.DownRibbon:
        return adjustDownRibbon(w, guides);
    case AutoShapeType.CurvedUpRibbon:
        return adjustCurvedRibbon(w, guides, true);
    case AutoShapeType.CurvedDownRibbon:
        return adjustCurvedRibbon(w, guides, false);
    case AutoShapeType.VerticalScroll:
    case AutoShapeType.HorizontalScroll:
        return guides.map((guide: _ShapeGuide): string =>
            buildShapeProp(w, 'adjustValue', rnd(w, guideNumber(guide) / 4.62962963))).join('');
    case AutoShapeType.Wave:
    case AutoShapeType.DoubleWave:
        return adjustWave(w, guides);
    case AutoShapeType.RectangularCallout:
    case AutoShapeType.RoundedRectangularCallout:
    case AutoShapeType.OvalCallout:
    case AutoShapeType.CloudCallout:
        return adjustCallout(w, guides);
    case AutoShapeType.LineCallout1:
    case AutoShapeType.LineCallout1AccentBar:
    case AutoShapeType.LineCallout1NoBorder:
        return adjustLineCallout(w, guides, 4);
    case AutoShapeType.LineCallout2:
    case AutoShapeType.LineCallout2AccentBar:
    case AutoShapeType.LineCallout2NoBorder:
        return adjustLineCallout(w, guides, 6);
    case AutoShapeType.LineCallout3:
    case AutoShapeType.LineCallout3AccentBar:
    case AutoShapeType.LineCallout3NoBorder:
        return adjustLineCallout(w, guides, 8);
    default:
        return '';
    }
}

/**
 * The name of the n-th adjust value property (`adjustValue`, `adjust2Value`, ...).
 *
 * @param {number} index - The number of the adjust value, from 1.
 * @returns {string} The name.
 */
function adjustName(index: number): string {
    return index === 1 ? 'adjustValue' : 'adjust' + index + 'Value';
}

/**
 * The smiley face adjust value.
 *
 * @param {_RtfWriter} w - The writer.
 * @param {_ShapeGuide[]} guides - The guides.
 * @returns {string} The text.
 */
function adjustSmileyFace(w: _RtfWriter, guides: _ShapeGuide[]): string {
    let out: string = '';
    for (let i: number = 0; i < guides.length; i++) {
        let adjustValue: number = Math.abs(guideNumber(guides[i]));
        if (adjustValue !== 4653) {
            adjustValue = Math.abs(((adjustValue + 4563) / 4.63) - 17520);
            out += buildShapeProp(w, 'adjustValue', rnd(w, adjustValue));
        }
    }
    return out;
}

/**
 * The adjust value of a parallelogram or a hexagon.
 *
 * @param {_RtfWriter} w - The writer.
 * @param {_ShapeGeometry} geo - The geometry.
 * @param {_ShapeGuide[]} guides - The guides.
 * @returns {string} The text.
 */
function adjustParallelogram(w: _RtfWriter, geo: _ShapeGeometry, guides: _ShapeGuide[]): string {
    if (guides.length === 0) {
        return '';
    }
    const parsed: number = guideNumber(guides[0]);
    if (geo.height < geo.width) {
        const difference: number = Math.fround(geo.width - geo.height);
        const calculation: number = Math.fround(25000 / Math.fround(geo.height));
        const isWhichCalculation: number = w.m.shapeLayout.roundHalfEven(w, calculation * difference + 25000);
        if (parsed === isWhichCalculation) {
            return '';
        }
        const eachPoint: number = (4.62962963 / geo.height) * difference + 4.62962963;
        return buildShapeProp(w, 'adjustValue', rnd(w, parsed / eachPoint));
    }
    return parsed === 25000 ? '' : buildShapeProp(w, 'adjustValue', rnd(w, parsed / 4.63));
}

/**
 * The adjust value of a can.
 *
 * @param {_RtfWriter} w - The writer.
 * @param {_ShapeGeometry} geo - The geometry.
 * @param {_ShapeGuide[]} guides - The guides.
 * @returns {string} The text.
 */
function adjustCan(w: _RtfWriter, geo: _ShapeGeometry, guides: _ShapeGuide[]): string {
    if (geo.height > geo.width) {
        const difference: number = Math.fround(geo.height - geo.width);
        const calculation: number = Math.fround(25000 / Math.fround(geo.width));
        const isWhichCalculation: number = w.m.shapeLayout.roundHalfEven(w, calculation * difference + 25000);
        for (let i: number = 0; i < guides.length; i++) {
            const parsed: number = guideNumber(guides[i]);
            if (isWhichCalculation !== parsed) {
                const eachPoint: number = (4.62962963 / geo.width) * difference + 4.62962963;
                return buildShapeProp(w, 'adjustValue', rnd(w, parsed / eachPoint));
            }
        }
        return '';
    }
    if (guides.length === 0 || guideNumber(guides[0]) === 25000) {
        return '';
    }
    return buildShapeProp(w, 'adjustValue', rnd(w, guideNumber(guides[0]) / 4.63));
}

/**
 * The adjust values of a left or right bracket.
 *
 * @param {_RtfWriter} w - The writer.
 * @param {_ShapeGeometry} geo - The geometry.
 * @param {_ShapeGuide[]} guides - The guides.
 * @returns {string} The text.
 */
function adjustBracket(w: _RtfWriter, geo: _ShapeGeometry, guides: _ShapeGuide[]): string {
    let out: string = '';
    if (geo.height > geo.width) {
        const difference: number = Math.fround(geo.height - geo.width);
        const calculationValue: number = Math.fround(8333 / Math.fround(geo.width));
        const isWhichCalculation: number = w.m.shapeLayout.roundHalfEven(w, calculationValue * difference + 8333);
        for (let i: number = 0; i < guides.length; i++) {
            if (isWhichCalculation !== guideNumber(guides[i])) {
                const eachPoint: number = (4.62962963 / geo.width) * difference + 4.62962963;
                out += buildShapeProp(w, 'adjustValue', rnd(w, guideNumber(guides[i]) / eachPoint));
            }
        }
        return out;
    }
    for (let i: number = 0; i < guides.length; i++) {
        if (isSubstringEqual(w, guides[i].value, 4, '8333')) {
            break;
        }
        out += buildShapeProp(w, 'adjustValue', rnd(w, guideNumber(guides[i]) / 4.63));
    }
    return out;
}

/**
 * The adjust values of a left or right brace.
 *
 * @param {_RtfWriter} w - The writer.
 * @param {_ShapeGeometry} geo - The geometry.
 * @param {_ShapeGuide[]} guides - The guides.
 * @returns {string} The text.
 */
function adjustBrace(w: _RtfWriter, geo: _ShapeGeometry, guides: _ShapeGuide[]): string {
    let out: string = '';
    if (geo.height > geo.width) {
        const difference: number = Math.fround(geo.height - geo.width);
        const calculationValue: number = Math.fround(8333 / Math.fround(geo.width));
        const isWhichCalculation: number = w.m.shapeLayout.roundHalfEven(w, calculationValue * difference + 8333);
        for (let i: number = 0; i < guides.length; i++) {
            const parsed: number = guideNumber(guides[i]);
            if (isWhichCalculation === parsed) {
                continue;
            }
            if (guides[i].key === 'adj1') {
                const eachPoint: number = (4.62962963 / geo.width) * difference + 4.62962963;
                out += buildShapeProp(w, 'adjustValue', rnd(w, parsed / eachPoint));
            } else {
                out += buildShapeProp(w, 'adjust2Value', rnd(w, parsed / 4.63));
            }
        }
        return out;
    }
    for (let i: number = 0; i < guides.length; i++) {
        if (isSubstringEqual(w, guides[i].value, 4, '8333')) {
            break;
        }
        const adjustValue: number = guideNumber(guides[i]) / 4.63;
        if (guides[i].key === 'adj1') {
            out += buildShapeProp(w, 'adjustValue', rnd(w, adjustValue));
        } else if (guides[i].key === 'adj2' && isSubstringEqual(w, guides[i].value, 4, '50000')) {
            out += buildShapeProp(w, 'adjust2Value', rnd(w, adjustValue));
        }
    }
    return out;
}

/**
 * The adjust values of an up ribbon.
 *
 * @param {_RtfWriter} w - The writer.
 * @param {_ShapeGuide[]} guides - The guides.
 * @returns {string} The text.
 */
function adjustUpRibbon(w: _RtfWriter, guides: _ShapeGuide[]): string {
    let adj1Value: number = -1;
    let adj2Value: number = -1;
    for (let i: number = 0; i < guides.length; i++) {
        const calculationValue: number = guideNumber(guides[i]);
        if (guides[i].key === 'adj2') {
            adj1Value = w.m.shapeLayout.roundHalfEven(w, 2700 + Math.abs((calculationValue - 75000) / 9.25925926));
        } else {
            adj2Value = w.m.shapeLayout.roundHalfEven(w, 21600 - calculationValue / 4.62962963);
        }
    }
    return (adj1Value >= 0 ? buildShapeProp(w, 'adjustValue', String(adj1Value)) : '')
        + (adj2Value >= 0 ? buildShapeProp(w, 'adjust2Value', String(adj2Value)) : '');
}

/**
 * The adjust values of a down ribbon.
 *
 * @param {_RtfWriter} w - The writer.
 * @param {_ShapeGuide[]} guides - The guides.
 * @returns {string} The text.
 */
function adjustDownRibbon(w: _RtfWriter, guides: _ShapeGuide[]): string {
    let adj1Value: number = -1;
    let adj2Value: number = -1;
    for (let i: number = 0; i < guides.length; i++) {
        if (guides[i].value !== 'val 12500' && guides[i].value !== 'val 50000') {
            const adjValue: number = w.m.shapeLayout.roundHalfEven(w, 2700 + Math.abs((guideNumber(guides[i]) - 75000) / 9.25925926));
            if (guides[i].key === 'adj2') {
                adj1Value = adjValue;
            } else {
                adj2Value = adjValue;
            }
        }
    }
    return (adj1Value >= 0 ? buildShapeProp(w, 'adjustValue', String(adj1Value)) : '')
        + (adj2Value >= 0 ? buildShapeProp(w, 'adjust2Value', String(adj2Value)) : '');
}

/**
 * The adjust values of a curved up or curved down ribbon.
 *
 * @param {_RtfWriter} w - The writer.
 * @param {_ShapeGuide[]} guides - The guides.
 * @param {boolean} isUp - True for the curved up ribbon.
 * @returns {string} The text.
 */
function adjustCurvedRibbon(w: _RtfWriter, guides: _ShapeGuide[], isUp: boolean): string {
    let adj1Value: number = -1;
    let adj2Value: number = -1;
    let adj3Value: number = -1;
    const round: (value: number) => number = (value: number): number => w.m.shapeLayout.roundHalfEven(w, value);
    for (let i: number = 0; i < guides.length; i++) {
        const calculationValue: number = guideNumber(guides[i]);
        if (guides[i].key === 'adj1' && calculationValue !== 25000) {
            const calculation: number = (41667 - calculationValue) / 4.62962963;
            adj2Value = isUp ? round(12600 + calculation) : round(9000 - calculation);
        } else if (guides[i].key === 'adj2' && calculationValue !== 50000) {
            adj1Value = round(2700 + (75000 - calculationValue) / 9.25925926);
        } else if (guides[i].key === 'adj3' && calculationValue !== 12500) {
            adj3Value = isUp ? round(calculationValue / 4.62962963) : round(20925 - (calculationValue - 3125) / 4.62962963);
        }
    }
    return (adj1Value >= 0 ? buildShapeProp(w, 'adjustValue', String(adj1Value)) : '')
        + (adj2Value >= 0 ? buildShapeProp(w, 'adjust2Value', String(adj2Value)) : '')
        + (adj3Value >= 0 ? buildShapeProp(w, 'adjust3Value', String(adj3Value)) : '');
}

/**
 * The adjust values of a wave and a double wave.
 *
 * @param {_RtfWriter} w - The writer.
 * @param {_ShapeGuide[]} guides - The guides.
 * @returns {string} The text.
 */
function adjustWave(w: _RtfWriter, guides: _ShapeGuide[]): string {
    let out: string = '';
    for (let i: number = 0; i < guides.length; i++) {
        const calculationValue: number = guideNumber(guides[i]);
        const rounded: number = w.m.shapeLayout.roundHalfEven(w, calculationValue / 4.62962963);
        out += buildShapeProp(w, 'adjustValue', String(guides[i].key === 'adj1' ? rounded : 10800 + rounded));
    }
    return out;
}

/**
 * The adjust values of the rectangular, rounded rectangular, oval and cloud callouts.
 *
 * @param {_RtfWriter} w - The writer.
 * @param {_ShapeGuide[]} guides - The guides.
 * @returns {string} The text.
 */
function adjustCallout(w: _RtfWriter, guides: _ShapeGuide[]): string {
    let out: string = '';
    for (let i: number = 0; i < guides.length; i++) {
        const adjValue: string = rnd(w, (guideNumber(guides[i]) + 50000) / 4.62962963);
        if (guides[i].key === 'adj1') {
            out += buildShapeProp(w, 'adjustValue', adjValue);
        } else if (guides[i].key === 'adj2') {
            out += buildShapeProp(w, 'adjust2Value', adjValue);
        }
    }
    return out;
}

/**
 * The adjust values of the line callouts: the guide n of the file is the adjust value (count - n + 1) of the rtf.
 *
 * @param {_RtfWriter} w - The writer.
 * @param {_ShapeGuide[]} guides - The guides.
 * @param {number} count - The number of adjust values: 4, 6 or 8.
 * @returns {string} The text.
 */
function adjustLineCallout(w: _RtfWriter, guides: _ShapeGuide[], count: number): string {
    const values: number[] = [];
    for (let i: number = 0; i < count; i++) {
        values.push(0);
    }
    for (let i: number = 0; i < guides.length; i++) {
        for (let n: number = 1; n <= count; n++) {
            if (guides[i].key === 'adj' + n) {
                values[count - n] = w.m.shapeLayout.roundHalfEven(w, guideNumber(guides[i]) / 4.62962963);
            }
        }
    }
    let out: string = '';
    for (let i: number = 0; i < count; i++) {
        out += buildShapeProp(w, adjustName(i + 1), String(values[i]));
    }
    return out;
}

/**
 * Write Shape Shadow tokens (BuildShapeShadowTokens).
 *
 * @param {_RtfWriter} w - The writer.
 * @param {_ShapeShadow} shadow - The shadow.
 * @returns {string} The text.
 * @private
 */
export function buildShapeShadowTokens(w: _RtfWriter, shadow: _ShapeShadow): string {
    let out: string = '\r\n';
    if (shadow.shadowType !== 0) {
        out += buildShapeProp(w, 'shadowType', String(shadow.shadowType));
    }
    out += buildShapeProp(w, 'shadowColor', w.m.picture.getRtfAutoShapeColor(w, shadow.color));
    if (shadow.transparency !== 0) {
        out += buildShapeProp(w, 'shadowOpacity', '32768');
    }
    if (shadow.nonChoiceShadowOffsetX !== 0 || shadow.nonChoiceShadowOffsetY !== 0) {
        out += generateOffsetXandY(w, shadow);
    } else {
        out += buildShapeProp(w, 'shadowOffsetX', num(w, shadow.shadowOffsetX));
        out += buildShapeProp(w, 'shadowOffsetY', num(w, shadow.shadowOffsetY));
    }
    out += buildShapeProp(w, 'shadowSecondOffsetX', num(w, shadow.shadowOffset2X));
    out += buildShapeProp(w, 'shadowSecondOffsetY', num(w, shadow.shadowOffset2Y));
    if (shadow.horizontalSkewAngle !== 0) {
        out += buildShapeProp(w, 'shadowScaleYToX', num(w, shadow.horizontalSkewAngle));
    }
    if (shadow.verticalSkewAngle !== 0) {
        out += buildShapeProp(w, 'shadowScaleXToY', num(w, shadow.verticalSkewAngle));
    }
    if (shadow.verticalScalingFactor !== 100) {
        out += buildShapeProp(w, 'shadowScaleYToY', num(w, shadow.verticalScalingFactor));
    }
    if (shadow.horizontalScalingFactor !== 100) {
        out += buildShapeProp(w, 'shadowScaleXToX', num(w, shadow.horizontalScalingFactor));
    }
    if (shadow.shadowPerspectiveMatrix !== undefined) {
        out += buildShapeProp(w, 'shadowPerspectiveY', shadow.shadowPerspectiveMatrix);
    }
    out += buildShapeProp(w, 'shadowOriginX', num(w, shadow.originX));
    out += buildShapeProp(w, 'ShadowOriginY', num(w, shadow.originY));
    if (shadow.obscured) {
        // The reference writes the .NET text of the boolean.
        out += buildShapeProp(w, 'fshadowObscured', 'True');
    }
    if (shadow.visible) {
        out += buildShapeProp(w, 'fShadow', '1');
    }
    return out;
}

/**
 * Gets Offset X and Y if the parsing done in docx (GenerateOffsetXandY).
 *
 * @param {_RtfWriter} w - The writer.
 * @param {_ShapeShadow} shadow - The shadow.
 * @returns {string} The text.
 * @private
 */
export function generateOffsetXandY(w: _RtfWriter, shadow: _ShapeShadow): string {
    if (String(shadow.nonChoiceShadowOffsetX).indexOf('25400') < 0 || String(shadow.nonChoiceShadowOffsetY).indexOf('25400') < 0) {
        return buildShapeProp(w, 'shadowOffsetX', num(w, 12700 * shadow.nonChoiceShadowOffsetX))
            + buildShapeProp(w, 'shadowOffsetY', num(w, 12700 * shadow.nonChoiceShadowOffsetY));
    }
    return '';
}

/**
 * The properties of the 3-D format, in the order of the reference: the field of the format, the name of the property and how the
 * value is written (`n` number, `b` flag, `e` emu rounded, `p` extrusion plane, `c` color, `r` render mode, `f` camera).
 */
const THREE_D_PROPERTIES: Array<[keyof _ShapeThreeD, string, string]> = [
    ['specularity', 'c3DSpecularAmt', 'n'], ['diffusity', 'c3DDiffuseAmt', 'n'], ['shininess', 'c3DShininess', 'n'],
    ['edge', 'c3DEdgeThickness', 'n'], ['foreDepth', 'c3DExtrudeForward', 'n'], ['backDepth', 'c3DExtrudeBackward', 'e'],
    ['extrusionPlane', 'c3DExtrudePlane', 'p'], ['extrusionColor', 'c3DExtrusionColor', 'c'],
    ['colorMode', 'c3DExtrusionColorExtMod', 'n'], ['visible', 'f3D', 'b'], ['metal', 'fc3DMetallic', 'b'],
    ['hasExtrusionColor', 'fc3DUseExtrusionColor', 'x'], ['hasLightRigEffect', 'fc3DLightFace', 'y'],
    ['rotationAngleY', 'c3DYRotationAngle', 'n'], ['rotationAngleX', 'c3DXRotationAngle', 'n'],
    ['rotationX', 'c3DRotationAxisX', 'n'], ['rotationY', 'c3DRotationAxisY', 'n'], ['rotationZ', 'c3DRotationAxisZ', 'n'],
    ['orientationAngle', 'c3DRotationAngle', 'n'], ['autoRotationCenter', 'fc3DRotationCenterAuto', 'b'],
    ['rotationCenterX', 'c3DRotationCenterX', 'n'], ['rotationCenterY', 'c3DRotationCenterY', 'n'],
    ['rotationCenterZ', 'c3DRotationCenterZ', 'n'], ['extrusionRenderMode', 'c3DRenderMode', 'r'],
    ['viewPointX', 'c3DXViewpoint', 'n'], ['viewPointY', 'c3DYViewpoint', 'n'], ['viewPointZ', 'c3DZViewpoint', 'n'],
    ['viewPointOriginX', 'c3DOriginX', 'n'], ['viewPointOriginY', 'c3DOriginY', 'n'], ['skewAngle', 'c3DSkewAngle', 'n'],
    ['skewAmount', 'c3DSkewAmount', 'n'], ['brightness', 'c3DAmbientIntensity', 'n'], ['lightRigRotationX', 'c3DKeyX', 'n'],
    ['lightRigRotationY', 'c3DKeyY', 'n'], ['lightRigRotationZ', 'c3DKeyZ', 'n'], ['lightLevel', 'c3DKeyIntensity', 'n'],
    ['lightRigRotation2X', 'c3DFillX', 'n'], ['lightRigRotation2Y', 'c3DFillY', 'n'], ['lightRigRotation2Z', 'c3DFillZ', 'n'],
    ['lightLevel2', 'c3DFillIntensity', 'n'], ['lightHarsh', 'fc3DKeyHarsh', 'b'], ['lightHarsh2', 'fc3DFillHarsh', 'b'],
    ['cameraPresetType', 'fc3DParallel', 'f']
];

/**
 * Write Shape 3D tokens (BuildShape3DTokens).
 *
 * @param {_RtfWriter} w - The writer.
 * @param {_ShapeThreeD} threeD - The 3-D format.
 * @returns {string} The text.
 * @private
 */
export function buildShape3DTokens(w: _RtfWriter, threeD: _ShapeThreeD): string {
    let out: string = '\r\n';
    for (let i: number = 0; i < THREE_D_PROPERTIES.length; i++) {
        const field: keyof _ShapeThreeD = THREE_D_PROPERTIES[i][0];
        const name: string = THREE_D_PROPERTIES[i][1];
        const kind: string = THREE_D_PROPERTIES[i][2];
        const value: number | boolean | string | undefined = threeD[field];
        if (kind === 'x') {
            out += value === true ? buildShapeProp(w, name, '1') : '';
        } else if (kind === 'y') {
            out += value === true ? '' : buildShapeProp(w, name, '0');
        } else if (value !== undefined) {
            out += buildThreeDProperty(w, name, kind, value);
        }
    }
    return out;
}

/**
 * One property of the 3-D format.
 *
 * @param {_RtfWriter} w - The writer.
 * @param {string} name - The name of the shape property.
 * @param {string} kind - How the value is written.
 * @param {number | boolean | string} value - The value.
 * @returns {string} The text.
 */
function buildThreeDProperty(w: _RtfWriter, name: string, kind: string, value: number | boolean | string): string {
    switch (kind) {
    case 'b':
        return buildShapeProp(w, name, value === false ? '0' : '1');
    case 'e':
        return buildShapeProp(w, name, rnd(w, (value as number) * EMUS_PER_POINT));
    case 'p':
        return buildExtrusionplane(w, value as string);
    case 'c':
        return buildShapeProp(w, name, w.m.helper.getRtfPageBackgroundColor(value as Color));
    case 'r':
        return buildRenderMode(w, value as string);
    case 'f':
        return buildShapeProp(w, name, String(value).toLowerCase().indexOf('oblique') >= 0 ? '1' : '0');
    default:
        return buildShapeProp(w, name, num(w, value as number));
    }
}

/**
 * Builds the extrusion render mode (BuildRenderMode).
 *
 * @param {_RtfWriter} w - The writer.
 * @param {string} extrusionRenderMode - `solid`, `wireframe` or `boundingCube`.
 * @returns {string} The text.
 * @private
 */
export function buildRenderMode(w: _RtfWriter, extrusionRenderMode: string): string {
    switch (extrusionRenderMode) {
    case 'solid':
        return buildShapeProp(w, 'c3DRenderMode', '0');
    case 'wireframe':
        return buildShapeProp(w, 'c3DRenderMode', '1');
    case 'boundingCube':
        return buildShapeProp(w, 'c3DRenderMode', '2');
    default:
        return '';
    }
}

/**
 * Builds the extrusion from plane (BuildExtrusionplane).
 *
 * @param {_RtfWriter} w - The writer.
 * @param {string} extrusionPlane - `xy`, `yz` or `zx`.
 * @returns {string} The text.
 * @private
 */
export function buildExtrusionplane(w: _RtfWriter, extrusionPlane: string): string {
    switch (extrusionPlane) {
    case 'xy':
        return buildShapeProp(w, 'c3DExtrudePlane', '0');
    case 'yz':
        return buildShapeProp(w, 'c3DExtrudePlane', '1');
    case 'zx':
        return buildShapeProp(w, 'c3DExtrudePlane', '2');
    default:
        return '';
    }
}
