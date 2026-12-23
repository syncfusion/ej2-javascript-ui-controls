
export {
    PICTURE_WATERMARK_ID_PREFIX,
    PICTURE_WATERMARK_TYPE,
    PICTURE_WATERMARK_TYPE_DOUBLE_HASH,
    TEXT_WATERMARK_ID_PREFIX,
    TEXT_WATERMARK_TYPE,
    hasWatermarkPositionPattern,
    isAcceptedPictureWatermarkType,
    isVml,
    parseVmlStyle,
    vmlAttribute
} from './detect';
export * from './model';
export * from './parse';
export * from './serialize';
/**
 * Optional watermark feature module (text and picture).
 *
 * Watermarks are owned by headers and footers (`HeaderFooter.watermark`). The document
 * `watermark` property reads and writes the watermark of the document headers, and the
 * watermark markup is generated from the watermark on save.
 *
 * OOXML ownership: docs/ooxml-mapping/watermark.md. Requirement:
 * docs/requirements/watermark-basic.md. Spec: the format specification
 *
 * @packageDocumentation
 */
import { WordDocument } from '../document/document';
import { OpcPackage } from '../../core/opc/index';
import { featureId, registerFeature, registerFeatureMaterializeHandler, registerFeaturePackagePartHandler } from '../../core/registry/index';
import { isPictureWatermarkShape, isTextWatermarkShape } from './detect';
import { ImageType, PictureWatermark, TextWatermark, Watermark, WatermarkLayout, WatermarkType, PictureWatermarkOptions, SemitransparentState, WatermarkShapeResidual } from './model';
import { loadWatermarkPackageParts, materializeWatermarks, WatermarkPackageParts } from './serialize';
import { MaterializableDocument } from '../../core/registry/materialize-handlers';
import { FeatureId } from '../../core/registry/feature-registry';
export {
    ImageType,
    PictureWatermark,
    TextWatermark,
    Watermark,
    WatermarkLayout,
    WatermarkType,
    isPictureWatermarkShape,
    isTextWatermarkShape
};
export { PictureWatermarkOptions, SemitransparentState, WatermarkShapeResidual };
const WATERMARK: FeatureId = featureId('watermark');
let registered: boolean = false;
/**
 * Test hook
 *
 * @returns {void} Nothing is returned.
 * @private
 */
export function resetWatermarkFeatureForTests(): void {
    registered = false;
}
/**
 * Register the watermark feature. Idempotent.
 *
 * Header and footer parts are read into `HeaderFooter.watermark` when they are loaded.
 * On save the watermark VML of each header and footer is generated from its
 * `watermark`; the image relationship and media part of a removed or replaced
 * picture watermark are dropped when nothing else uses them. Picture media is
 * applied via a package-level feature part after header multi-part writes.
 *
 * @returns {void} Nothing is returned.
 * @private
 */
export function registerWatermarkFeature(): void {
    if (registered) {
        return;
    }
    registered = true;
    registerFeature({ id: WATERMARK });
    registerFeatureMaterializeHandler({
        featureId: WATERMARK,
        materialize(document: MaterializableDocument): void {
            materializeWatermarks(document as WordDocument);
        }
    });
    registerFeaturePackagePartHandler({
        featureId: WATERMARK,
        loadParts(pkg: OpcPackage): WatermarkPackageParts {
            return loadWatermarkPackageParts(pkg);
        }
    });
}
registerWatermarkFeature();
