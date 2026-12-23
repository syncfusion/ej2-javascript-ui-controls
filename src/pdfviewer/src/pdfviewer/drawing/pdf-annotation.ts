import { ChildProperty, Property, Complex } from '@syncfusion/ej2-base';
import { Container, Size, Point, PointModel, DecoratorShapes } from './../ej2-drawings/index';
import { PdfBoundsModel, PdfAnnotationBaseModel, PdfFontModel } from './pdf-annotation-model';
import { PdfAnnotationType, FormFieldAnnotationType } from './enum';
import { PdfComment, PdfReview, AnnotationSelectorSettingsModel, AllowedInteraction, ItemModel, SignatureIndicatorSettingsModel, Visibility, ActionsSettingsModel, RGBA, BarcodeValueFormat, Pdf417ErrorCorrectionLevel, QRErrorCorrectionLevel, BarcodeSymbology, CustomStampTextModel } from '../index';
import { AnnotationStatus } from '../base/pdfviewer-utlis';

/**
 * The `PdfBounds` is base for annotation bounds.
 *
 * @hidden
 */
export abstract class PdfBounds extends ChildProperty<PdfBounds> {
    /**
     * Represents the the x value of the annotation.
     *
     * @default 0
     */
    @Property(0)
    public x: number;

    /**
     * Represents the the y value of the annotation.
     *
     * @default 0
     */
    @Property(0)
    public y: number;

    /**
     * Represents the the width value of the annotation.
     *
     * @default 0
     */
    @Property(0)
    public width: number;

    /**
     * Represents the the height value of the annotation.
     *
     * @default 0
     */
    @Property(0)
    public height: number;

    /**
     * Represents the the left value of the annotation.
     *
     * @default 0
     */
    @Property(0)
    public left: number;

    /**
     * Represents the the top value of the annotation.
     *
     * @default 0
     */
    @Property(0)
    public top: number;

    /**
     * Represents the the right value of the annotation.
     *
     * @default 0
     */
    @Property(0)
    public right: number;

    /**
     * Represents the the bottom value of the annotation.
     *
     * @default 0
     */
    @Property(0)
    public bottom: number;

    /**
     * Sets the reference point, that will act as the offset values(offsetX, offsetY) of a node
     *
     * @default new Point(0,0)
     */
    @Complex<PointModel>({ x: 0, y: 0 }, Point)
    public location: PointModel;

    /**
     * Sets the size of the annotation
     *
     * @default new Size(0, 0)
     */
    @Complex<Size>(new Size(0, 0), Size)
    public size: Size;
}

/**
 * The `PdfFont` is base for annotation Text styles.
 *
 * @hidden
 */
export abstract class PdfFont extends ChildProperty<PdfFont> {
    /**
     * Represents the the font Bold style of annotation text content.
     *
     * @default 'false'
     */
    @Property(false)
    public isBold: boolean;

    /**
     * Represents the the font Italic style of annotation text content.
     *
     * @default 'false'
     */
    @Property(false)
    public isItalic: boolean;

    /**
     * Represents the the font Underline style of annotation text content.
     *
     * @default 'false'
     */
    @Property(false)
    public isUnderline: boolean;

    /**
     * Represents the the font Strikeout style of annotation text content.
     *
     * @default 'false'
     */
    @Property(false)
    public isStrikeout: boolean;
}

/**
 * Defines the common behavior of PdfAnnotationBase
 *
 * @hidden
 */
export class PdfAnnotationBase extends ChildProperty<PdfAnnotationBase> {
    /**
     * Represents the unique id of annotation
     *
     * @default ''
     */
    @Property('')
    public id: string;

    /**
     * Represents the annotation type of the pdf
     *
     * @default 'Rectangle'
     */
    @Property('Rectangle')
    public shapeAnnotationType: PdfAnnotationType;

    /**
     * Represents the annotation type of the form field
     *
     * @default ''
     */
    @Property(null)
    public formFieldAnnotationType: FormFieldAnnotationType;

    /**
     * Represents the measure type of the annotation
     *
     * @default ''
     */
    @Property('')
    public measureType: string;

    /**
     * Represents the auther value of the annotation
     *
     * @default ''
     */
    @Property('')
    public author: string;

    /**
     * Represents the overlayText value of the annotation
     *
     * @default ''
     */
    @Property('')
    public overlayText: string;
    /**
     * Represents the modified date of the annotation
     *
     * @default ''
     */
    @Property('')
    public modifiedDate: string;

    /**
     * Represents the subject of the annotation
     *
     * @default ''
     */
    @Property('')
    public subject: string;

    /**
     * Represents the notes of the annotation
     *
     * @default ''
     */
    @Property('')
    public notes: string;

    /**
     * specifies the locked action of the comment
     *
     * @default 'false'
     */
    @Property(false)
    public isCommentLock: boolean;

    /**
     * Represents the stroke color of the annotation
     *
     * @default 'black'
     */
    @Property('black')
    public strokeColor: string;

    /**
     * Represents the fill color of the annotation
     *
     * @default 'tranparent'
     */
    @Property('#ffffff00')
    public fillColor: string;

    /**
     * Represents the isRepeat of the annotation.
     *
     * @default false
     */
    @Property(false)
    public isRepeat: boolean;

    /**
     * Represents the useOverlayText of the annotation.
     *
     * @default false
     */
    @Property(false)
    public useOverlayText: boolean;

    /**
     * Represents the opacity of the fill color (0-100).
     *
     * @default 1
     */
    @Property(1)
    public markerOpacity: number;

    /**
     * Represents the outline color of the redaction.
     *
     * @default 'rgba(255, 0, 0, 1)'
     */
    @Property('rgba(255, 0, 0, 1)')
    public markerBorderColor : string;

    /**
     * Represents the outline color of the redaction.
     *
     * @default 'rgba(0, 0, 0, 1)'
     */
    @Property('rgba(0, 0, 0, 1)')
    public originalFillColor : string;

    /**
     * Represents the outline color of the redaction.
     *
     * @default 'rgba(255, 255, 255, 1)'
     */
    @Property('rgba(255, 255, 255, 1)')
    public markerFillColor: string;

    /**
     * Represents the fill color of the annotation
     *
     * @default 'tranparent'
     */
    @Property('#ffffff00')
    public stampFillColor: string;

    /**
     * Represents the stroke color of the annotation
     *
     * @default 'black'
     */
    @Property('black')
    public stampStrokeColor: string;

    /**
     * Represents the path data of the annotation
     *
     * @default ''
     */
    @Property('')
    public data: string;
    /**
     * Represents the opecity value of the annotation
     *
     * @default 1
     */
    @Property(1)
    public opacity: number;

    /**
     * Represents the thickness value of annotation
     *
     * @default 1
     */
    @Property(1)
    public thickness: number;

    /**
     * Represents the border style of annotation
     *
     * @default ''
     */
    @Property('')
    public borderStyle: string;

    /**
     * Represents the border dash array of annotation
     *
     * @default ''
     */
    @Property('')
    public borderDashArray: string | number[];

    /**
     * Represents the rotate angle of annotation
     *
     * @default 0
     */
    @Property(0)
    public rotateAngle: number;

    /**
     * Represents the annotation as cloud shape
     *
     * @default false
     */
    @Property(false)
    public isCloudShape: boolean;


    /**
     * Represents the cloud intensity
     *
     * @default 0
     */
    @Property(0)
    public cloudIntensity: number;

    /**
     * Represents the height of the leader of distance shapes
     *
     * @default 40
     */
    @Property(40)
    public leaderHeight: number;

    /**
     * Represents the line start shape style
     *
     * @default null
     */
    @Property(null)
    public lineHeadStart: string;

    /**
     * Represents the line end shape style
     *
     * @default null
     */
    @Property(null)
    public lineHeadEnd: string;

    /**
     * Represents vertex points in the line annotation or shape annotation.
     *
     * @default []
     */
    @Property([])
    public vertexPoints: PointModel[];

    /**
     * Represents vertex points in the line annotation or shape annotation.
     *
     * @default []
     */
    @Property([])
    public calloutLines: PointModel[];

    /**
     * Represents vertex points in the line annotation or shape annotation.
     *
     * @default null
     */
    @Property(null)
    public sourcePoint: PointModel;

    /**
     * Represents vertex points in the line annotation or shape annotation.
     *
     * @default None
     */
    @Property('None')
    public sourceDecoraterShapes: DecoratorShapes;

    /**
     * Represents vertex points in the line annotation or shape annotation.
     *
     * @default None
     */
    @Property('None')
    public taregetDecoraterShapes: DecoratorShapes;

    /**
     * Represents vertex points in the line annotation or shape annotation.
     *
     * @default null
     */
    @Property(null)
    public targetPoint: PointModel;

    /**
     * Represents vertex points in the line annotation or shape annotation.
     *
     * @default []
     */
    @Property([])
    public segments: PointModel[];

    /**
     * Represents bounds of the annotation
     *
     * @default new Point(0,0)
     */
    @Complex<PdfBoundsModel>({ x: 0, y: 0 }, PdfBounds)
    public bounds: PdfBoundsModel;

    /**
     * Represents the cloud intensity
     *
     * @default 0
     */
    @Property(0)
    public pageIndex: number;

    /**
     * Represents the cloud intensity
     *
     * @default -1
     */

    @Property(-1)
    public zIndex: number;

    /**
     * Represents the cloud intensity
     *
     * @default null
     */
    @Property(null)
    public wrapper: Container;

    /**
     * Represents the callout lines canvas.
     *
     * @private
     */
    @Property(null)
    public calloutLinesWrapper: Container;

    /**
     * Represents the dynamic stamp
     *
     * @default false
     */
    @Property(false)
    public isDynamicStamp: boolean;

    /**
     * Represents the dynamic text.
     *
     * @default ''
     */
    @Property('')
    public dynamicText: string;

    /**
     * Represents the unique annotName of the annotation
     *
     * @default ''
     */
    @Property('')
    public annotName: string;

    /**
     * Represents the review collection of the annotation
     *
     * @default ''
     */
    @Property({})
    public review: PdfReview;

    /**
     * Represents the comments collection of the annotation
     *
     * @default []
     */
    @Property([])
    public comments: PdfComment[];

    /**
     * Represents the comments collection of the annotation
     *
     * @default '#000'
     */
    @Property('#000')
    public fontColor: string;

    /**
     * Represents the font size of the annotation content
     *
     * @default '16'
     */
    @Property(16)
    public fontSize: number;

    /**
     * Represents the font family of the annotation content
     *
     * @default 'Helvetica'
     */
    @Property('Helvetica')
    public fontFamily: string;

    /**
     * Represents the font style of the annotation content
     *
     * @default 'None'
     */
    @Property('None')
    public fontStyle: string;

    /**
     * Represents the shape annotation label add flag
     *
     * @default 'false'
     */
    @Property(false)
    public enableShapeLabel: boolean;

    /**
     * Represents the shape annotation label name
     *
     * @default 'None'
     */
    @Property('')
    public shapeLabelName: string;

    /**
     * Represents the shape annotation label content
     *
     * @default 'label'
     */
    @Property('label')
    public labelContent: string;

    /**
     * Represents the shape annotation label content fill color
     *
     * @default '#ffffff00'
     */
    @Property('#ffffff00')
    public labelFillColor: string;

    /**
     * Represents the shape annotation label content max-length
     *
     * @default '15'
     */
    @Property(15)
    public labelMaxLength: number;

    /**
     * Specifies the custom stamp template of the annotation.
     *
     * @deprecated - This API is obsolete. Use `templateModel` instead.
     */
    @Property('')
    public template: any;

    /**
     * Specifies the custom stamp template of the annotation.
     */
    @Property({})
    public templateModel: CustomStampTextModel;

    /**
     * Specifies the custom stamp template size of the annotation.
     *
     * @deprecated - This API is obsolete. Use `templateModelSize` instead.
     */
    @Property('')
    public templateSize: any;

    /**
     * Specifies the custom stamp template size of the annotation.
     * The value is a single number, not a width and height pair.
     */
    @Property(0)
    public templateModelSize: number;

    /**
     * Represents the opecity value of the annotation
     *
     * @default 1
     */
    @Property(1)
    public labelOpacity: number;

    /**
     * Represents the selection settings of the annotation
     *
     * @default ''
     */
    @Property('')
    public annotationSelectorSettings: AnnotationSelectorSettingsModel;

    /**
     * Represents the shape annotation label content border color
     *
     * @default '#ffffff00'
     */
    @Property('#ffffff00')
    public labelBorderColor: string;

    /**
     * Represents the text anlignment style of annotation
     *
     * @default 'left'
     */
    @Property('left')
    public textAlign: string;

    /**
     * Represents the unique Name of the annotation
     *
     * @default ''
     */
    @Property('')
    public signatureName: string;

    /**
     * specifies the minHeight of the annotation.
     *
     * @default 0
     */
    @Property(0)
    public minHeight: number;

    /**
     * specifies the minWidth of the annotation.
     *
     * @default 0
     */
    @Property(0)
    public minWidth: number;

    /**
     * specifies the minHeight of the annotation.
     *
     * @default 0
     */
    @Property(0)
    public maxHeight: number;

    /**
     * specifies the maxWidth of the annotation.
     *
     * @default 0
     */
    @Property(0)
    public maxWidth: number;

    /**
     * specifies the locked action of the annotation.
     *
     * @default 'false'
     */
    @Property(false)
    public isLock: boolean;

    /**
     * specifies the particular annotation mode.
     *
     * @default 'UI Drawn Annotation'
     */
    @Property('UI Drawn Annotation')
    public annotationAddMode: string;

    /**
     * specifies the default settings of the annotation.
     *
     * @default ''
     */
    @Property('')
    public annotationSettings: object;

    /**
     * specifies the previous font size  of the annotation.
     *
     * @default '16'
     */
    @Property(16)
    public previousFontSize: number;

    /**
     * Represents the text style of annotation
     *
     * @default ''
     */
    @Complex<PdfFontModel>({ isBold: false, isItalic: false, isStrikeout: false, isUnderline: false }, PdfFont)
    public font: PdfFontModel;

    /**
     * Represents the shape annotation label content bounds
     *
     * @default ''
     */
    @Complex<PdfBoundsModel>({ x: 0, y: 0 }, PdfBounds)
    public labelBounds: PdfBoundsModel;

    /**
     * specifies the custom data of the annotation.
     */
    @Property(null)
    public customData: object;

    /**
     * specifies the allowed interactions of the locked annotation.
     */
    @Property(['None'])
    public allowedInteractions: AllowedInteraction[];

    /**
     * specifies whether the annotations are included or not in print actions.
     */
    @Property(true)
    public isPrint: boolean;

    /**
     * Specifies whether the ink annotation should be rendered as a Freehand
     * Highlight (drawn on the highlight blend canvas). Set by `addInk()` for
     * ink annotations created through the Freehand Highlight toolbar or with
     * `enableInkHighlight: true` in the programmatic add path; read by the
     * drawing layer to route rendering to the blend canvas.
     *
     * @default false
     */
    @Property(false)
    public enableInkHighlight: boolean;

    /**
     * Allows to edit the free text annotation
     */
    @Property(false)
    public isReadonly: boolean;

    /**
     * Represents the page rotation angle
     *
     * @private
     *
     */
    @Property(0)
    public pageRotation: number;

    /**
     * Represents the unique id of annotation
     *
     * @private
     */
    @Property(0)
    public annotationIndex: number;

    /**
     * Represents the unique id of annotation
     *
     * @private
     */
    @Property(null)
    public status: AnnotationStatus;

    /**
     * Represents the destinationPageIndex of link annotation
     *
     * @default null
     *
     */
    @Property(null)
    public destinationPageIndex: number;

    /**
     * Represents destinationLocation of docuemnt link annotation
     *
     * @default new Point(0,0)
     */
    @Complex<PointModel>({ x: 0, y: 0 }, Point)
    public destinationLocation: PointModel;

    /**
     * Represents the zoomValue of Document link annotation
     *
     * @default 0
     *
     */
    @Property(0)
    public zoomValue: number;

    /**
     * Represents the url of web link annotation
     *
     * @default ''
     *
     */
    @Property('')
    public url: string;

    /**
     * Represents the stamp icon name
     *
     * @private
     *
     */
    @Property('')
    public icon: string;

    /**
     * Represents the annotation is added programmatically.
     *
     * @private
     *
     */
    @Property(false)
    public isAddAnnotationProgrammatically: boolean;

    /**
     * Represents the type signature.
     *
     * @private
     *
     */
    @Property(false)
    public isSignatureText: boolean;

    /**
     * Represents the annotation is transparent.
     *
     * @private
     *
     */
    @Property(false)
    public isTransparentSet: boolean;

    /**
     * Gets or sets the layer associated with the annotation.
     * @private
     * @default undefined
     */
    @Property('')
    public layer: string;
    constructor(parent: any, propName: string, defaultValue: Object, isArray?: boolean) {
        super(parent, propName, defaultValue, isArray);
    }

    /**
     * Represents the annotation has appearance.
     *
     * @private
     *
     */
    @Property(false)
    public hasPdfAppearance: boolean;

    /**
     * Represents the annotation appearance image.
     *
     * @private
     *
     */
    @Property(null)
    public templateAppearanceImage: HTMLImageElement | null;

    /**
     * Represents the serialized (base64 data URL) form of the annotation appearance
     * image, so that it survives JSON export and session storage.
     *
     * @private
     *
     */
    @Property('')
    public templateAppearanceId: string;

    /**
     * Represents whether the cached appearance image no longer matches the current
     * annotation state after a user edit. When stale, the renderer falls back to the
     * default geometry for that annotation.
     *
     * @private
     *
     */
    @Property(false)
    public isAppearanceStale: boolean;

    /**
     * Represents the unique identifier of the annotation.
     *
     * @default ''
     *
     */
    @Property('')
    public annotationId: string;

}

/**
 *
 * @hidden
 */
export interface PdfFormFieldBoundModel {
    X: number;
    Y: number;
    Width: number;
    Height: number;
}

/**
 * Defines the common behavior of PdfFormFieldBase
 *
 * @hidden
 */
export class PdfFormFieldBase extends ChildProperty<PdfFormFieldBase> {
    /**
     * Represents the unique id of formField
     *
     * @default ''
     */
    @Property('')
    public id: string;

    /**
     * specifies the type of the signature.
     */
    @Property('')
    public signatureType: string;

    /**
     * Represents the name of the formField
     *
     * @default ''
     */
    @Property('')
    public name: string;

    /**
     * Represents the value of the formField
     *
     * @default ''
     */
    @Property('')
    public value: string;

    /**
     * Represents the annotation type of the form field
     *
     * @default ''
     */
    @Property(null)
    public formFieldAnnotationType: FormFieldAnnotationType;

    /**
     * Represents the fill color of the form field
     *
     * @default '#daeaf7ff'
     */
    @Property('#daeaf7ff')
    public backgroundColor: string | RGBA;

    /**
     * Represents the text color of the form field
     *
     * @default 'black'
     */
    @Property('black')
    public color: string;

    /**
     * Represents the border color of the form field
     *
     * @default '#303030'
     */
    @Property('#303030')
    public borderColor: string | RGBA;

    /**
     * Represents the tooltip of the form field
     *
     * @default ''
     */
    @Property('')
    public tooltip: string;

    /**
     * Represents the opecity value of the formField
     *
     * @default 1
     */
    @Property(1)
    public opacity: number;

    /**
     * Represents the thickness value of FormField
     *
     * @default 1
     */
    @Property(1)
    public thickness: number;

    /**
     * Represents the rotate angle of formField
     *
     * @default 0
     */
    @Property(0)
    public rotateAngle: number;

    /**
     * Represents bounds of the formField
     *
     * @default new Point(0,0)
     */
    @Complex<PdfBoundsModel>({ x: 0, y: 0 }, PdfBounds)
    public bounds: PdfBoundsModel;

    /**
     * Represents the page-space bounds of a form field.
     */
    @Property({ X: 0, Y: 0, Width: 0, Height: 0 })
    public lineBound: PdfFormFieldBoundModel;

    /**
     * Represents the bounds of signature content within a form field.
     */
    @Complex<PdfBoundsModel>({ x: 0, y: 0 }, PdfBounds)
    public signatureBound: PdfBoundsModel;

    /**
     * Represents the cloud intensity
     *
     * @default 0
     */
    @Property(0)
    public pageIndex: number;

    /**
     * Represents the page number
     *
     * @default 1
     */
    @Property(1)
    public pageNumber: number;

    /**
     * Represents the cloud intensity
     *
     * @default -1
     */

    @Property(-1)
    public zIndex: number;

    /**
     * Represents the cloud intensity
     *
     * @default null
     */
    @Property(null)
    public wrapper: Container;

    /**
     * Represents the font size of the formField content
     *
     * @default 16
     */
    @Property(16)
    public fontSize: number;

    /**
     * Represents the font family of the formField content
     *
     * @default 'Helvetica'
     */
    @Property('Helvetica')
    public fontFamily: string;

    /**
     * Represents the font style of the formField content
     *
     * @default 'None'
     */
    @Property('None')
    public fontStyle: string;

    /**
     * Represents the text anlignment style of formField
     *
     * @default 'left'
     */
    @Property('left')
    public alignment: string;

    /**
     * specifies the minHeight of the formField.
     *
     * @default 0
     */
    @Property(0)
    public minHeight: number;

    /**
     * specifies the minWidth of the formField.
     *
     * @default 0
     */
    @Property(0)
    public minWidth: number;

    /**
     * specifies the minHeight of the formField.
     *
     * @default 0
     */
    @Property(0)
    public maxHeight: number;

    /**
     * specifies the maxWidth of the formField.
     *
     * @default 0
     */
    @Property(0)
    public maxWidth: number;

    /**
     * specifies the maxLength of the textbox/password.
     *
     * @default 0
     */
    @Property(0)
    public maxLength: number;

    /**
     * If it is set as Hidden, Html element will be hide in the UI. By default it is visible.
     */
    @Property('visible')
    public visibility: Visibility;

    /**
     * specifies whether the form field are included or not in print actions.
     */
    @Property(true)
    public isPrint: boolean;

    /**
     * Allows to edit the form Field text.
     */
    @Property(false)
    public isReadonly: boolean;

    /**
     * Enable or disable the checkbox state.
     */
    @Property(false)
    public isChecked: boolean;

    /**
     * Enable or disable the RadioButton state.
     */
    @Property(false)
    public isSelected: boolean;

    /**
     * Specified whether an form field element is mandatory.
     */
    @Property(false)
    public isRequired: boolean;

    /**
     * Enable or disable the Multiline Textbox.
     */
    @Property(false)
    public isMultiline: boolean;

    /**
     * Specifies whether the text field is a date/time capable field.
     * @default false
     */
    @Property(false)
    public isDateField: boolean;

    /**
     * Symbology rendered when the field is a BarcodeField.
     * Mirrors `PdfBarcodeSymbology`: `PDF417`, `QRCode` or `DataMatrix`.
     * @default 'PDF417'
     */
    @Property('PDF417')
    public symbology: BarcodeSymbology;

    /**
     * Module (x-dimension) size in points used to generate the barcode.
     * @default 4
     */
    @Property(4)
    public xDimension: number;

    /**
     * Error correction level for the selected symbology.
     * QR Code accepts `Low`, `Medium`, `Quartile` or `High`.
     * PDF417 accepts `Level0` through `Level8`. Ignored for Data Matrix.
     * @default 'Level5'
     */
    @Property('Level5')
    public errorCorrectionLevel: Pdf417ErrorCorrectionLevel | QRErrorCorrectionLevel;

    /**
     * Format used to combine the referenced field values into the barcode payload.
     * `TabDelimited` joins values with a tab, `Xml` produces XFDF and `CustomValue`
     * encodes `customValue` verbatim.
     * @default 'TabDelimited'
     */
    @Property('TabDelimited')
    public valueFormat: BarcodeValueFormat;

    /**
     * Includes the referenced field names in the generated barcode payload.
     * @default true
     */
    @Property(true)
    public includeFieldNames: boolean;

    /**
     * Names of the form fields whose values are encoded in the barcode.
     * Used by `TabDelimited` and `Xml` formats; ignored by `CustomValue`.
     * @default []
     */
    @Property([])
    public fields: string[];

    /**
     * Caption drawn at the bottom of the barcode.
     * @default ''
     */
    @Property('')
    public caption: string;

    /**
     * Compresses the barcode data before it is encoded.
     * @default false
     */
    @Property(false)
    public compressData: boolean;

    /**
     * Plain string payload used when `valueFormat` is `CustomValue`.
     * @default ''
     */
    @Property('')
    public customValue: string;

    /**
     * Get or set the actions associated with the form field (format script).
     * @default null
     */
    @Property(null)
    public actions: ActionsSettingsModel;

    /**
     * Enable or disable the isTransparent state.
     */
    @Property(false)
    private isTransparent: boolean;

    /**
     * Meaningful only if the MaxLength property is set and the Multiline, Password properties are false.
     * If set, the field is automatically divided into as many equally spaced position, or  combs, as the value of MaxLength, and the text is laid out into the combs.
     *
     * @default false
     */
    @Property(false)
    private insertSpaces: boolean;

    /**
     * Gets or sets the items to be displayed for drop down/ listbox.
     */
    @Property('')
    public options: ItemModel[];

    /**
     * Specifies the properties of the signature indicator in the signature field.
     */
    @Property()
    public signatureIndicatorSettings: SignatureIndicatorSettingsModel;

    /**
     * Represents the text style of annotation
     *
     * @default ''
     */
    @Complex<PdfFontModel>({ isBold: false, isItalic: false, isStrikeout: false, isUnderline: false }, PdfFont)
    public font: PdfFontModel;

    /**
     * Gets or sets the items selected in the drop down/ listbox.
     */
    @Property()
    public selectedIndex: number[];
    /**
     * specifies the custom data of the form field.
     */
    @Property(null)
    public customData: object;

    /**
     * Represents the annotation has appearance.
     *
     * @private
     *
     */
    @Property(false)
    public hasPdfAppearance: boolean;

    /**
     * Represents the annotation appearance image.
     *
     * @private
     *
     */
    @Property(null)
    public templateAppearanceImage: HTMLImageElement | null;

    /**
     * Represents the serialized (base64 data URL) form of the annotation appearance
     * image, so that it survives JSON export and session storage.
     *
     * @private
     *
     */
    @Property('')
    public templateAppearanceId: string;

    /**
     * Represents whether the cached appearance image no longer matches the current
     * annotation state after a user edit. When stale, the renderer falls back to the
     * default geometry for that annotation.
     *
     * @private
     *
     */
    @Property(false)
    public isAppearanceStale: boolean;

    /**
     * specifies the unison selection of the form field.
     */
    @Property(false)
    public isUnisonSelected: boolean;
    constructor(parent: any, propName: string, defaultValue: Object, isArray?: boolean) {
        super(parent, propName, defaultValue, isArray);
    }
}

/**
 * @hidden
 */
export class ZOrderPageTable {
    private pageIdTemp: number = 0;

    /**
     * @private
     * @returns {number} - Returns the page Id.
     */
    public get pageId(): number {
        return this.pageIdTemp;
    }

    /**
     * @private
     * @param {number} offset - The page offset value.
     */
    public set pageId(offset: number) {
        this.pageIdTemp = offset;
    }

    private zIndexTemp: number = -1;

    /**
     * @private
     * @returns {number} - Returns the z-index value.
     */
    public get zIndex(): number {
        return this.zIndexTemp;
    }

    /**
     * @private
     * @param {number} offset - The page offset value.
     */
    public set zIndex(offset: number) {
        this.zIndexTemp = offset;
    }

    private childNodesTemp: PdfAnnotationBaseModel[] = [];

    /**
     * @private
     * @returns {PdfAnnotationBaseModel[]} - Returns the annotation childNodes.
     */
    public get objects(): PdfAnnotationBaseModel[] {
        return this.childNodesTemp;
    }

    /**
     * @private
     * @param {PdfAnnotationBaseModel[]} childNodes - Specified the annotation child nodes.
     */
    public set objects(childNodes: PdfAnnotationBaseModel[]) {
        this.childNodesTemp = childNodes;

    }

    constructor() {
        this.objects = [];
        this.zIndexTemp = -1;
        this.pageIdTemp = 0;
    }
}
