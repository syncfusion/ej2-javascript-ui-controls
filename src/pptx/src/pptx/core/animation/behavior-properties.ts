/**
 * Properties a behavior animates.
 *
 * @packageDocumentation
 */
import { OoxmlElement, OoxmlText } from '../xml/index';
import { PresentationError } from '../errors';
import { AnimationPropertyType } from './animation-enums';
import { kid, kids } from './timeline-xml';

/** `p:attrName` text to property; a name that is not listed reads as `NotDefined`. Same table as the .NET library. */
const PROPERTY_BY_NAME: { [name: string]: AnimationPropertyType } = {
    'style.opacity': AnimationPropertyType.Opacity,
    'style.rotation': AnimationPropertyType.Rotation,
    'style.visibility': AnimationPropertyType.Visibility,
    'style.color': AnimationPropertyType.Color,
    'style.fontSize': AnimationPropertyType.TextFontSize,
    'style.fontWeight': AnimationPropertyType.TextFontWeight,
    'style.fontStyle': AnimationPropertyType.TextFontStyle,
    'style.fontFamily': AnimationPropertyType.TextFontName,
    'style.textEffectEmboss': AnimationPropertyType.TextFontEmboss,
    'style.textShadow': AnimationPropertyType.TextFontShadow,
    'style.textDecorationUnderline': AnimationPropertyType.TextFontUnderline,
    'style.textDecorationLineThrough': AnimationPropertyType.TextFontStrikeThrough,
    'imageData.gain': AnimationPropertyType.ShapePictureBrightness,
    'imageData.blacklevel': AnimationPropertyType.ShapePictureContrast,
    'imageData.gamma': AnimationPropertyType.ShapePictureGamma,
    'imageData.grayscale': AnimationPropertyType.ShapePictureGrayscale,
    'fillon': AnimationPropertyType.ShapeFillOn,
    'fill.on': AnimationPropertyType.ShapeFillOn,
    'filltype': AnimationPropertyType.ShapeFillType,
    'fill.type': AnimationPropertyType.ShapeFillType,
    'fillcolor': AnimationPropertyType.ShapeFillColor,
    'fill.color': AnimationPropertyType.ShapeFillColor,
    'fillopacity': AnimationPropertyType.ShapeFillOpacity,
    'fill.opacity': AnimationPropertyType.ShapeFillOpacity,
    'fillcolor2': AnimationPropertyType.ShapeFillColor2,
    'fill.color2': AnimationPropertyType.ShapeFillColor2,
    'stroke.on': AnimationPropertyType.StrokeOn,
    'stroke.color': AnimationPropertyType.ShapeStrokeColor,
    'shadow.on': AnimationPropertyType.ShapeShadowOn,
    'shadow.type': AnimationPropertyType.ShapeShadowType,
    'shadow.color': AnimationPropertyType.ShapeShadowColor,
    'shadow.opacity': AnimationPropertyType.ShapeShadowOpacity,
    'shadow.offset.x': AnimationPropertyType.ShapeShadowOffsetX,
    'shadow.offset.y': AnimationPropertyType.ShapeShadowOffsetY,
    'ppt_x': AnimationPropertyType.PptX,
    'ppt_y': AnimationPropertyType.PptY,
    'ppt_x_ppt_y': AnimationPropertyType.PptXPptY,
    'ppt_h': AnimationPropertyType.PptHeight,
    'ppt_w': AnimationPropertyType.PptWidth,
    'r': AnimationPropertyType.RotationPPT
};

/**
 * The properties a behavior animates, in document order (`p:attrNameLst`). Read only.
 *
 * @remarks
 * A name that is not in the mapping reads as `AnimationPropertyType.NotDefined`; the markup is kept.
 * Citation: `pml.xsd` `CT_TLCommonBehaviorData` (`attrNameLst`).
 */
export class BehaviorProperties {
    private readonly common: () => OoxmlElement;

    /**
     * @internal
     * @param {() => OoxmlElement} common - Returns the behavior's `p:cBhvr`.
     */
    constructor(common: () => OoxmlElement) {
        this.common = common;
    }

    /**
     * Number of properties.
     *
     * @returns {number} Count.
     */
    get count(): number {
        return this.names().length;
    }

    /**
     * Property at an index.
     *
     * @param {number} index - Zero-based index.
     * @returns {AnimationPropertyType} The property.
     * @throws {PresentationError} `model/invalid-argument` for a non-integer, `model/out-of-range` outside `0..count-1`.
     */
    at(index: number): AnimationPropertyType {
        if (typeof index !== 'number' || Math.floor(index) !== index) { throw new PresentationError('model/invalid-argument', 'index must be an integer.'); }
        const names: string[] = this.names();
        if (index < 0 || index >= names.length) { throw new PresentationError('model/out-of-range', 'index is out of range.'); }
        const type: AnimationPropertyType | undefined = Object.prototype.hasOwnProperty.call(PROPERTY_BY_NAME, names[index]) ? PROPERTY_BY_NAME[names[index]] : undefined;
        return type === undefined ? AnimationPropertyType.NotDefined : type;
    }

    private names(): string[] {
        const list: OoxmlElement | undefined = kid(this.common(), 'attrNameLst');
        if (list === undefined) { return []; }
        return kids(list, 'attrName').map((el: OoxmlElement): string => el.children.map((c: OoxmlElement | OoxmlText): string => (c.kind === 'text' ? c.text : '')).join('').trim());
    }
}
