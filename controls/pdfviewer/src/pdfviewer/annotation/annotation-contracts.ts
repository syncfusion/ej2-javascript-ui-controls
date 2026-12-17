import { AnnotationSelectorSettingsModel, AnnotationSettingsModel, ShapeLabelSettingsModel } from '../pdfviewer-model';
import { AllowedInteraction } from '../base/types';
import { AnnotationStatus } from '../base/pdfviewer-utlis';
import { PdfComment, PdfReview } from './sticky-notes-annotation';
import { AnnotBounds } from '../pdf-base/annotation-renderer';
import { Accordion } from '@syncfusion/ej2-navigations';
import { IRectangleAnnotation } from './annotation';

/**
 * Structural contracts shared by the annotation services.
 *
 * The annotation pipeline carries two different kinds of value:
 *
 * 1. **Runtime models** - instances of the classes declared in
 *    `pdf-base/annotation-renderer.ts` and `pdf-base/page-renderer.ts`
 *    (`PopupAnnotationBase`, `StampAnnotationBase`, `ShapeAnnotationBase`,
 *    `MeasureShapeAnnotationBase`, `FreeTextAnnotationBase`,
 *    `RedactionAnnotationBase`, `InkSignatureAnnotation`,
 *    `TextMarkupAnnotationBase`, `LinkAnnotationBase`,
 *    `SignatureAnnotationBase`) plus the client side `PdfAnnotationBaseModel`.
 * 2. **Payloads** - plain objects produced by import, export, print or the
 *    internal session store (`IStoredAnnotation`, `IStickyNotePayload`,
 *    `IImportedTextMarkupPayload`, `IStampInProgressAnnotation`,
 *    `IAnnotationCommentEntry`, ...). They carry the same information with the
 *    server casing and are not instances of the runtime classes.
 *
 * Because the runtime models are classes, TypeScript treats them nominally: a
 * payload is never assignable to a runtime model even when the members line
 * up. The services below only read a small, well defined slice of an
 * annotation, so the slice is declared here once as a structural contract and
 * the services accept the contract instead of a concrete runtime class.
 *
 * The contracts are intentionally narrow - they only contain the members the
 * services actually read - so the compiler still validates every access.
 * @hidden
 */

/**
 * The comment (popup) contract.
 *
 * A comment reaches the comment services in two shapes:
 *
 * 1. A runtime `PopupAnnotationBase` instance, which names its members in
 *    PascalCase (`Author`, `Note`, `AnnotName`, ...).
 * 2. A serialized comment payload (`PdfComment`), which names the
 *    same members in lowerCamelCase (`author`, `note`, `annotName`, ...).
 *
 * Both spellings are declared here so that a comment keeps its identity no
 * matter which of the two shapes it arrives in, and the readers pick
 * whichever spelling is present.
 * @hidden
 */
export interface IAnnotationCommentContract {
    Author?: string;
    author?: string;
    ModifiedDate?: string;
    modifiedDate?: string;
    Subject?: string;
    subject?: string;
    Note?: string;
    note?: string;
    AnnotName?: string;
    annotName?: string;
    AnnotType?: string;
    State?: string;
    state?: string;
    StateModel?: string;
    stateModel?: string;
    IsLock?: boolean;
    isLock?: boolean;
    IsCommentLock?: boolean;
    isCommentLock?: boolean;
    IsPrint?: boolean;
    isPrint?: boolean;
    CommentsIndex?: number;
    commentsIndex?: number;
    Opacity?: number;
    AnnotationIndex?: number;
    AnnotationSelectorSettings?: AnnotationSelectorSettingsModel | string;
    AnnotationSettings?: AnnotationSettingsModel;
    CustomData?: object | string;
    ExistingCustomData?: string;
    /** The runtime popup annotation holds its replies here. */
    Comments?: IAnnotationCommentContract[];
    /** The serialized comment holds its replies here. */
    comments?: IAnnotationCommentContract[];
    /** The review (status) block of a client side comment (`PdfComment.review`). */
    review?: PdfReview;
}

/**
 * The contract of the annotation that owns the comments. The services read the
 * annotation name and the type of the parent annotation from it.
 * @hidden
 */
export interface IAnnotationParentContract {
    AnnotName?: string;
    annotName?: string;
    AnnotType?: string;
    ShapeAnnotationType?: string;
    Author?: string;
    author?: string;
    Subject?: string;
    subject?: string;
    Comments?: IAnnotationCommentContract[];
    comments?: IAnnotationCommentContract[];
}

/**
 * The annotation contract shared by the settings, allowed interaction and
 * custom data services.
 * @hidden
 */
export interface IAnnotationSettingsContract {
    /** The runtime type of the annotation, e.g. 'sticky', 'stamp', 'shape'. */
    AnnotType?: string;
    /** The runtime type of an ink annotation, e.g. 'Ink'. */
    AnnotationType?: string;
    /** The annotation type, e.g. 'textMarkup' for a text markup annotation. */
    shapeAnnotationType?: string;
    /** The text markup specific type, e.g. 'Highlight'. */
    textMarkupAnnotationType?: string;
    /** The subject of the annotation, e.g. 'Line', 'Highlight', 'image'. */
    Subject?: string;
    subject?: string;
    /** The unique identifier of the annotation. */
    AnnotName?: string;
    annotName?: string;
    /** The identifier used by the client side annotation model. */
    id?: string;
    Author?: string;
    author?: string;
    ModifiedDate?: string;
    modifiedDate?: string;
    Opacity?: number;
    opacity?: number;
    IsPrint?: boolean;
    isPrint?: boolean;
    IsLocked?: boolean;
    IsLock?: boolean;
    isLocked?: boolean;
    IsCommentLock?: boolean;
    isCommentLock?: boolean;
    CustomData?: object | string;
    customData?: object;
    ExistingCustomData?: string;
    /** The shape kind of a shape annotation, e.g. 'Line', 'Rectangle'. */
    ShapeAnnotationType?: string;
    /** The icon of a stamp annotation. */
    icon?: string;
    /** Whether the stamp annotation renders a dynamic stamp. */
    isDynamicStamp?: boolean;
    AnnotationSettings?: AnnotationSettingsModel;
    annotationSettings?: AnnotationSettingsModel;
    AnnotationSelectorSettings?: AnnotationSelectorSettingsModel | string;
    annotationSelectorSettings?: AnnotationSelectorSettingsModel | string;
    allowedInteractions?: AllowedInteraction | AllowedInteraction[];
    Comments?: IAnnotationCommentContract[];
    comments?: IAnnotationCommentContract[];
    review?: PdfReview;
    /** The measurement type of a measure shape annotation. */
    measureType?: string;
    /** The redaction type of a redaction annotation. */
    RedactionType?: string;
    AnnotationIndex?: number;
    annotationIndex?: number;
    Status?: string;
    status?: string;
}

/**
 * The contract of the annotation that owns a shape label. The shape label
 * service reads the label members off the annotation.
 * @hidden
 */
export interface IShapeLabelAnnotationContract extends IAnnotationSettingsContract {
    ShapeAnnotationType?: string;
    LabelContent?: string;
    EnableShapeLabel?: boolean;
    FontColor?: string;
    FontSize?: number;
    FontFamily?: string;
    StrokeColor?: string;
    FillColor?: string;
    LabelFillColor?: string;
    LabelBorderColor?: string;
    LabelBounds?: AnnotBounds | IRectangleAnnotation;
    LabelSettings?: ShapeLabelSettingsModel;
}

/**
 * The contract used by the geometry helpers. The bounds arrive either as a
 * single rectangle or as a list of rectangles depending on the annotation
 * kind, so the helpers accept the list form and the callers normalise.
 * @hidden
 */
export interface IAnnotationBoundsContract {
    x?: number;
    y?: number;
    left?: number;
    top?: number;
    width?: number;
    height?: number;
    right?: number;
    bottom?: number;
    X?: number;
    Y?: number;
    Width?: number;
    Height?: number;
    Left?: number;
    Top?: number;
    Right?: number;
    Bottom?: number;
    rotation?: number;
}

/**
 * The signature annotation as it is held in the annotation collection.
 *
 * The signature annotations are exchanged with the server in their own
 * payload, which carries the members of the runtime signature model together
 * with the modification date that the comment panel displays.
 * @hidden
 */
export interface ISignatureAnnotationPayload {
    AnnotName?: string;
    annotName?: string;
    ModifiedDate?: string;
    modifiedDate?: string;
    Author?: string;
    author?: string;
    Subject?: string;
    subject?: string;
    Opacity?: number;
    opacity?: number;
    IsPrint?: boolean;
    isPrint?: boolean;
    AnnotationIndex?: number;
    annotationIndex?: number;
    Status?: AnnotationStatus;
    status?: AnnotationStatus;
    ShapeAnnotationType?: string;
    shapeAnnotationType?: string;
    Bounds?: object;
    PathData?: string;
    SignatureName?: string;
    PageNumber?: number;
    StrokeColor?: string;
    Thickness?: number;
    FontFamily?: string;
    FontSize?: number;
    AnnotationType?: string;
    ExistingCustomData?: string;
    AnnotationSettings?: AnnotationSettingsModel;
    AnnotationSelectorSettings?: AnnotationSelectorSettingsModel;
    CustomData?: object;
}

/**
 * The bounds of an annotation that is stored in the annotation collection.
 * The collection holds the bounds either as a single rectangle or as the list
 * of the text markup segments, so both shapes are declared and the readers
 * pick whichever is present.
 * @hidden
 */
export interface IStoredBoundsContract {
    bounds?: IAnnotationBoundsContract | IAnnotationBoundsContract[];
    rect?: IAnnotationBoundsContract | IAnnotationBoundsContract[];
}

/**
 * The slice of an annotation that the annotation settings resolver reads.
 *
 * The resolver picks the settings model from the type discriminators only.
 * It is called with runtime models (`ShapeAnnotationBase`,
 * `InkSignatureAnnotation`, ...), with the client side annotation models
 * (`ITextMarkupAnnotation`, `IRedactionAnnotation`, ...) and with the import
 * payloads (`IStickyNotePayload`, `IImportedTextMarkupPayload`, ...), which
 * all carry these discriminators, so the resolver accepts the discriminators
 * instead of one concrete model.
 * @hidden
 */
export type IAnnotationSettingsDiscriminator =
    Pick<IAnnotationSettingsContract, 'AnnotType' | 'AnnotationType' | 'Subject' | 'subject' | 'shapeAnnotationType'>;

/**
 * The slice of an annotation that the allowed interaction resolver reads: the
 * type discriminators that select the settings model and the interactions
 * that the annotation itself declares.
 * @hidden
 */
export type IAllowedInteractionsContract =
    Pick<IAnnotationSettingsContract, 'shapeAnnotationType' | 'textMarkupAnnotationType' | 'measureType' | 'allowedInteractions'>;

/**
 * The identity of an annotation, used to match an annotation against the
 * imported annotation collections.
 * @hidden
 */
export type IAnnotationIdentityContract = Pick<IAnnotationSettingsContract, 'AnnotName'>;

/**
 * The identifiers the drawing hit-test reads to decide whether an annotation is
 * hidden by the comment filter. A drawing object (`PdfAnnotationBaseModel`)
 * always carries `annotName`; objects that were created from a stored
 * `IAnnotationItem` payload additionally carry `annotationId`, which takes
 * precedence (it is the value `getHiddenAnnotationIds()` reports).
 *
 * @hidden
 */
export interface IAnnotationHitIdentityContract {
    annotationId?: string;
    annotName?: string;
}

/**
 * The appearance members of an annotation that is rendered from its PDF
 * appearance stream.
 *
 * The renderer sets these members on the runtime models
 * (`TextMarkupAnnotationBase`, `PopupAnnotationBase`, ...), so the import
 * payloads built from those models carry them as well and the annotation
 * modules copy them onto the stored `IAnnotationItem`.
 * @hidden
 */
export interface IAnnotationAppearanceContract {
    hasPdfAppearance?: boolean;
    templateAppearanceImage?: HTMLImageElement;
    templateAppearanceId?: string;
    isAppearanceStale?: boolean;
}

/**
 * The export record of an annotation.
 *
 * The save and export paths write the geometry members of an annotation as
 * JSON text (`bounds`, `rect`, ...) so that the server reads them in its own
 * format. The record carries every other member of the annotation unchanged
 * and declares the serialized members as text, so the stored annotation keeps
 * its runtime geometry type.
 * @hidden
 */
export type TSerializedAnnotation<T, K extends keyof T> = Pick<T, Exclude<keyof T, K>> & Record<K, string>;

/**
 * The author of an annotation, used to keep the author that an imported
 * annotation already carries.
 * @hidden
 */
export type IAnnotationAuthorContract = Pick<IAnnotationSettingsContract, 'Author'>;

/**
 * Replaces a member of an annotation record with its serialized (JSON text)
 * form, in place.
 *
 * The export, save and print paths rewrite the geometry and color members of
 * a stored annotation (`bounds`, `vertexPoints`, `labelBounds`, ...) as JSON
 * text before the record is handed to the server. The record keeps its
 * runtime type for every other reader, so the write is expressed here once
 * instead of re-typing the member at every call site. `Object.assign`
 * performs an ordinary `[[Set]]`, so a member setter (ej2 `ChildProperty`
 * models) runs exactly as it does for a direct assignment.
 *
 * @param {T} record - The annotation record that is being serialized.
 * @param {K} key - The member to replace.
 * @param {string} text - The serialized value of the member.
 * @returns {void}
 * @hidden
 */
export function setSerializedMember<T extends object, K extends keyof T>(record: T, key: K, text: string): void {
    Object.assign(record, { [key]: text });
}

/**
 * The host element of the comment panel accordion of a page. ej2 components
 * register their instance on the host element as `ej2_instances`.
 *
 * @hidden
 */
export interface IAccordionHostElement extends HTMLElement {
    // eslint-disable-next-line camelcase
    ej2_instances?: Accordion[];
}

/**
 * A 2D canvas context of a legacy Edge/IE browser, which exposes the fill rule
 * as the vendor property `msFillRule`.
 *
 * @hidden
 */
export interface ILegacyCanvasRenderingContext2D extends CanvasRenderingContext2D {
    msFillRule?: string;
}
