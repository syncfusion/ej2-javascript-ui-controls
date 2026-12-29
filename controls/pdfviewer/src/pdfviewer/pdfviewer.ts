import { Component, INotifyPropertyChanged, NotifyPropertyChanges, ChildProperty, L10n, Collection, Complex, isBlazor, Browser, DomElements } from '@syncfusion/ej2-base';
import { PdfViewerModel, HighlightSettingsModel, UnderlineSettingsModel, SquigglySettingsModel, StrikethroughSettingsModel, LineSettingsModel, AnnotationDrawingOptionsModel, ArrowSettingsModel, RectangleSettingsModel, RedactionSettingsModel, PdfAnnotationSettingsModel, CircleSettingsModel, PolygonSettingsModel, PolylineSettingsModel, StampSettingsModel, StickyNotesSettingsModel, CustomStampSettingsModel, VolumeSettingsModel, RadiusSettingsModel, AreaSettingsModel, PerimeterSettingsModel, DistanceSettingsModel, MeasurementSettingsModel, FreeTextSettingsModel, AnnotationSelectorSettingsModel, TextSearchColorSettingsModel, PageInfoModel, DocumentTextCollectionSettingsModel, TextDataSettingsModel, RectangleBoundsModel, SignatureFieldSettingsModel, InitialFieldSettingsModel, SignatureIndicatorSettingsModel, TextFieldSettingsModel, PasswordFieldSettingsModel, CheckBoxFieldSettingsModel, RadioButtonFieldSettingsModel, DropdownFieldSettingsModel, ListBoxFieldSettingsModel, ButtonFieldSettingsModel, GoToActionModel, ItemModel, SignatureDialogSettingsModel, PageOrganizerSettingsModel, CustomStampTextModel, WebLinkSettingsModel, DocumentLinkSettingsModel, CloudSettingsModel, ActionModel, CalloutSettingsModel, BarcodeFieldSettingsModel, JavaScriptActionModel} from './pdfviewer-model';
import { ModuleDeclaration, isNullOrUndefined, Property, Event, EmitType, SanitizeHtmlHelper, initializeTelemetry, initializeTelemetryFeature } from '@syncfusion/ej2-base';
import { ToolbarSettingsModel, ShapeLabelSettingsModel, KeyGestureModel, KeyboardCommandModel, CommandManagerModel } from './pdfviewer-model';
import { ServerActionSettingsModel, AjaxRequestSettingsModel, CustomStampModel, CustomToolbarItemModel, HandWrittenSignatureSettingsModel, AnnotationSettingsModel, TileRenderingSettingsModel, ScrollSettingsModel, ReadOnlySettingsModel, FormFieldModel, InkAnnotationSettingsModel, ActionsSettingsModel } from './pdfviewer-model';
import { TextSelectionStartEventArgs, TextSelectionEndEventArgs, DownloadStartEventArgs, DownloadEndEventArgs, ExtractTextCompletedEventArgs, PrintStartEventArgs, PrintEndEventArgs, TextSelection, BookmarkView, LayerView, Layer, ThumbnailView, LinkAnnotation, Navigation, Magnification, Toolbar, AnnotationToolbar, ToolbarItem, PdfRenderer, Annotation, CustomContextMenuSelectEventArgs, CustomContextMenuBeforeOpenEventArgs, IAnnotationPoint, IPoint, IPageAnnotations, PdfViewerBase, PdfiumRunner, TextMarkupAnnotation, PageRenderer, ThumbnailClickEventArgs, PageOrganizer, Print, CalibrationUnit, FormDesigner, FormFields, AccessibilityTags, TextSearch, SemanticTextComparison, SyncManager, UnloadEventArgs, LoadEventArgs, LoadFailedEventArgs, AjaxRequestFailureEventArgs, PageChangeEventArgs, PageClickEventArgs, ZoomChangeEventArgs, HyperlinkClickEventArgs, HyperlinkMouseOverArgs, ImportStartEventArgs, ImportSuccessEventArgs, ImportFailureEventArgs, ExportStartEventArgs, ExportSuccessEventArgs, ExportFailureEventArgs, AjaxRequestInitiateEventArgs, PageRenderInitiateEventArgs, AjaxRequestSuccessEventArgs, PageRenderCompleteEventArgs, PageOrganizerSaveAsEventArgs, PageOrganizerSavedEventArgs, PageOrganizerZoomChangedEventArgs, AnnotationAddEventArgs, AnnotationRemoveEventArgs, AnnotationPropertiesChangeEventArgs, AnnotationChangedEventArgs, AnnotationResizeEventArgs, AnnotationSelectEventArgs, AnnotationMoveEventArgs, AnnotationDoubleClickEventArgs, AnnotationMouseoverEventArgs, PageMouseoverEventArgs, AnnotationMouseLeaveEventArgs, ButtonFieldClickEventArgs, FormFieldChangedEventArgs, TextSearchStartEventArgs, TextSearchCompleteEventArgs, TextSearchHighlightEventArgs, RGBA, PdfAnnotationItem, IMeasureShapeAnnotation, ILinkAnnotation, ITextMarkupAnnotation, IPopupAnnotation, IStampAnnotation, IShapeAnnotation, ICommentEditor, SignatureDialogEventArgs, SignatureDialogTabChangeEventArgs, LayerAddedEventArgs, LayerRemovedEventArgs, LayerMovedEventArgs, LayerVisibilityChangingEventArgs, LayerVisibilityChangedEventArgs, LayerPropertyChangedEventArgs, IAnnotationItem } from './index';
import { PdfRenderedFields, TextItem } from './pdf-base/form-fields-base';
import { PdfAnnotationBase, PdfFormFieldBase, ZOrderPageTable } from './drawing/pdf-annotation';
import { PdfAnnotationBaseModel, PdfBoundsModel, PdfFormFieldBaseModel, PdfFontModel } from './drawing/pdf-annotation-model';
import { Drawing, ClipBoardObject } from './drawing/drawing';
import { Selector } from './drawing/selector';
import { SelectorModel } from './drawing/selector-model';
import { PointModel, IElement, Rect, Point, Size, processPathData, splitArrayCollection, getPathString } from './ej2-drawings/index';
import { renderAdornerLayer } from './drawing/dom-util';
import { ValidateFormFieldsArgs, BookmarkClickEventArgs, AnnotationUnSelectEventArgs, BeforeAddFreeTextEventArgs, FormFieldFocusOutEventArgs, CommentEventArgs, FormFieldClickArgs, FormFieldAddArgs, FormFieldRemoveArgs, FormFieldPropertiesChangeArgs, FormFieldMouseLeaveArgs, FormFieldMouseoverArgs, FormFieldMoveArgs, FormFieldResizeArgs, FormFieldSelectArgs, FormFieldUnselectArgs, FormFieldDoubleClickArgs, AnnotationMovingEventArgs, KeyboardCustomCommandsEventArgs, ISize, CollaborationUser, IAnnotationCollection, IDocumentLoadRequest, IDocumentLoadResult, IFormFieldCollection, IRectBounds, PdfSignAnnotation } from './base';
import { AddSignatureEventArgs, RemoveSignatureEventArgs, MoveSignatureEventArgs, SignaturePropertiesChangeEventArgs, ResizeSignatureEventArgs, SignatureSelectEventArgs, SignatureUnselectEventArgs } from './base';
import { ContextMenuSettingsModel } from './pdfviewer-model';
import { IFormField, IFormFieldBound, IFormFieldSessionData } from './form-designer/form-designer';
import { ClickEventArgs, MenuItemModel } from '@syncfusion/ej2-navigations';
import { PdfViewerUtils, PdfiumTaskScheduler, TaskPriorityLevel, OrganizeDetails } from './base/pdfviewer-utlis';
import { PdfListBoxField, Rectangle } from '@syncfusion/ej2-pdf';
import { PdfDocument, PdfPageImportOptions, PdfFont } from '@syncfusion/ej2-pdf';
import { ActionType, AllowedInteraction, AnnotationDataFormat, AnnotationResizerLocation, AnnotationResizerShape, AnnotationToolbarItem, AnnotationType, BarcodeSymbology, BarcodeValueFormat, BorderStyle, CommentStatus, ContextMenuAction, ContextMenuItem, CursorType, DisplayMode, DynamicStampItem, EditAction, ExtractTextOption, FontStyle, FormDesignerToolbarItem, FormFieldDataFormat, FormFieldType, InteractionMode, LineHeadStyle, LinkTarget, ModifierKeys, Pdf417ErrorCorrectionLevel, PdfKeys, PrintMode, QRErrorCorrectionLevel, RedactionToolbarItem, SignatureFitMode, SignatureItem, SignatureType, SignStampItem, StandardBusinessStampItem, TextAlignment, TextDiffType, Visibility, ZoomMode } from './base/types';
import { ContextMenu } from '../pdfviewer/base/context-menu';
import { IRedactionAnnotation } from './annotation/redaction-annotation';

/**
 * The `ToolbarSettings` module is used to provide the toolbar settings of PDF viewer.
 *
 * ```html
 * <div id="pdfViewer" style="height: 100%;width: 100%;"></div>
 * ```
 * ```ts
 *  let viewer: PdfViewer = new PdfViewer();
 *  // Change the tool bar settings.
 *  viewer.toolbarSettings = {
 *      showTooltip: false,
 *      toolbarItems: [
 *          "OpenOption",
 *          "UndoRedoTool",
 *          "PageNavigationTool",
 *          "MagnificationTool",
 *          "PanTool",
 *          "SelectionTool",
 *          "CommentTool",
 *          "SubmitForm",
 *          "AnnotationEditTool",
 *          "FormDesignerEditTool",
 *          "FreeTextAnnotationOption",
 *          "InkAnnotationOption",
 *          "ShapeAnnotationOption",
 *          "StampAnnotation",
 *          "SignatureOption",
 *          "SearchOption",
 *          "PrintOption",
 *          "DownloadOption"
 *      ],
 *      annotationToolbarItems: [
 *          "HighlightTool",
 *          "UnderlineTool",
 *          "StrikethroughTool",
 *          "SquigglyTool",
 *          "ColorEditTool",
 *          "OpacityEditTool",
 *          "AnnotationDeleteTool",
 *          "StampAnnotationTool",
 *          "HandWrittenSignatureTool",
 *          "InkAnnotationTool",
 *          "ShapeTool",
 *          "CalibrateTool",
 *          "StrokeColorEditTool",
 *          "ThicknessEditTool",
 *          "FreeTextAnnotationTool",
 *          "FontFamilyAnnotationTool",
 *          "FontSizeAnnotationTool",
 *          "FontStylesAnnotationTool",
 *          "FontAlignAnnotationTool",
 *          "FontColorAnnotationTool",
 *          "CommentPanelTool"
 *      ],
 *      formDesignerToolbarItems: [
 *          "TextboxTool",
 *          "PasswordTool",
 *          "CheckBoxTool",
 *          "RadioButtonTool",
 *          "DropdownTool",
 *          "ListboxTool",
 *          "DrawSignatureTool",
 *          "DeleteTool"
 *      ]
 *  };
 *  viewer.appendTo("#pdfViewer");
 * ```
 *
 */
export class ToolbarSettings extends ChildProperty<ToolbarSettings> {
    /**
     * Enable or disables the tooltip of the toolbars.
     * @default true
     */
    @Property(true)
    public showTooltip: boolean;

    /**
     * shows only the defined options in the PdfViewer.
     * @default []
     */
    @Property()
    public toolbarItems: (CustomToolbarItemModel | ToolbarItem)[];

    /**
     * Provide option to customize the annotation toolbar of the PDF Viewer.
     * @default []
     */
    @Property()
    public annotationToolbarItems: AnnotationToolbarItem[];

    /**
     * Provide option to customize the redaction toolbar of the PDF Viewer.
     * This redaction customization feature shall be available only when the PDF Viewer is operating in Standalone Mode.
     * @default []
     */
    @Property()
    public redactionToolbarItems: RedactionToolbarItem[];

    /**
     * Customize the tools to be exposed in the form designer toolbar.
     * @default []
     */
    @Property()
    public formDesignerToolbarItems: FormDesignerToolbarItem[];
}
/**
 * Defines customized toolbar items.
 */
export class CustomToolbarItem extends ChildProperty<CustomToolbarItem> {

    /**
     * Defines single/multiple classes separated by space used to specify an icon for the button.
     * The icon will be positioned before the text content if text is available, otherwise the icon alone will be rendered.
     * @default ''
     */
    @Property('')
    public prefixIcon: string;

    /**
     * Specifies the text to be displayed on the Toolbar button.
     * @default ''
     */
    @Property('')
    public tooltipText: string;

    /**
     * Specifies the unique ID to be used with button or input element of Toolbar items.
     * @default ''
     */
    @Property('')
    public id: string;

    /**
     * Specifies the text to be displayed on the Toolbar button.
     * @default ''
     */
    @Property('')
    public text: string;

    /**
     * Defines single/multiple classes (separated by space) to be used for customization of commands.
     * @default ''
     */
    @Property('')
    public cssClass: string;

    /**
     * Define which side(right/left) to use for customizing the icon.
     * @default 'left'
     */
    @Property('left')
    public align: string;

    /**
     * Specifies the HTML element/element ID as a string that can be added as a Toolbar command.
     * @default ''
     */
    @Property('')
    public template: string | object | Function;

    /**
     * Specify the type or category of the Toolbar item.
     * @default 'Button'
     */
    @Property('Button')
    public type: string;

}
/**
 * The `AjaxRequestSettings` module is used to set the ajax Request Headers of PDF viewer.
 *
 * ```html
 * <div id="pdfViewer" style="height: 100%;width: 100%;"></div>
 * ```
 * ```ts
 *  let viewer: PdfViewer = new PdfViewer();
 *  // HTTP header "X-Custom-Header": "Custom header value" // Custom HTTP header
 *  viewer.ajaxRequestSettings = {
 *      ajaxHeaders: [
 *          {
 *              headerName : "Authorization",
 *              headerValue : "Bearer"
 *          }
 *      ],
 *      withCredentials: false
 *  };
 *  viewer.appendTo("#pdfViewer");
 * ```
 *
 */
export class AjaxRequestSettings extends ChildProperty<AjaxRequestSettings> {

    /**
     * set the ajax Header values in the PdfViewer.
     * @default []
     */
    @Property()
    public ajaxHeaders: IAjaxHeaders[];

    /**
     * set the ajax credentials for the pdfviewer.
     * @default false
     */
    @Property(false)
    public withCredentials: boolean;
}

export interface IAjaxHeaders {

    /**
     * specifies the ajax Header Name of the PdfViewer.
     */
    headerName: string

    /**
     * specifies the ajax Header Value of the PdfViewer.
     */
    headerValue: string
}

/**
 * @private
 */
interface FrameworkHost {
    isAngular?: boolean
    isReact?: boolean
    isVue?: boolean
    isVue3?: boolean
    parent?: FrameworkHost;
}

/**
 * @private
 */
interface WindowWithRunningScript extends Window {
    getRunningScript?: () => () => string;
}
/**
 * The `CustomStamp` module is used to provide the custom stamp added in stamp menu of the PDF Viewer toolbar.
 *
 * ```html
 * <div id="pdfViewer" style="height: 100%;width: 100%;"></div>
 * ```
 * ```ts
 *  let viewer: PdfViewer = new PdfViewer();
 *  // Add your custom stamp image source as base64 image.
 *  viewer.customStamp = [
 *       {
 *          customStampName: 'Sample',
 *          customStampImageSource: "data:image/png;base64, Syncfusion pdf viewer"
 *      }
 *  ];
 *  viewer.appendTo("#pdfViewer");
 * ```
 *
 */
export class CustomStamp extends ChildProperty<CustomStamp> {
    /**
     * Defines the custom stamp name to be added in stamp menu of the PDF Viewer toolbar.
     * @default ''
     */
    @Property('')
    public customStampName: string;

    /**
     * Defines the custom stamp images source to be added in stamp menu of the PDF Viewer toolbar.
     * @default ''
     */
    @Property('')
    public customStampImageSource: string;
}

/**
 * The `CustomStampText` module is used to define custom text stamp templates
 * that are displayed in the PDF Viewer Text Stamp menu.
 * ```html
 * <div id="pdfViewer" style="height: 100%;width: 100%;"></div>
 * ```
 * ```ts
 *  let viewer: PdfViewer = new PdfViewer();
 *  // Add your custom text stamp.
 *  viewer.customStampSettings = {
 *      customTextStamps: [
 *          {
 *              title: 'DRAFT',
 *              subtitle: '[By $author at] h:mm:ss a, MMMM D, YYYY',
 *              bold: true,
 *              textColor: '#000000',
 *              backgroundColor: '#FFFF00',
 *              italic: false,
 *              underline: false,
 *              strikeout: false
 *          }
 *      ]
 *  };
 *  viewer.appendTo("#pdfViewer");
 * ```
 *
 */
export class CustomStampText extends ChildProperty<CustomStampText> {
    /**
     * Main text displayed prominently on the stamp.
     *
     * @default ''
     */
    @Property('')
    public title: string;

    /**
     * Secondary text displayed below the title.
     * Supports a single `[$ ... ]` block (author/literal) and date/time format tokens outside.
     *
     * @default ''
     */
    @Property('')
    public subtitle: string;

    /**
     * Font family applied to the title and subtitle.
     *
     * @default 'Helvetica'
     */
    @Property('Helvetica')
    public fontFamily: string;

    /**
     * Applies bold styling to the title.
     *
     * @default false
     */
    @Property(false)
    public bold: boolean;

    /**
     * Applies italic styling to the title.
     *
     * @default false
     */
    @Property(false)
    public italic: boolean;

    /**
     * Applies underline styling to the title.
     *
     * @default false
     */
    @Property(false)
    public underline: boolean;

    /**
     * Applies strikeout styling to the title.
     *
     * @default false
     */
    @Property(false)
    public strikeout: boolean;

    /**
     * Hex color (`#RRGGBB`) of the stamp text.
     * Falls back to `#000000` if an invalid value is provided.
     *
     * @default '#000000'
     */
    @Property('#000000')
    public textColor: string;

    /**
     * Hex color (`#RRGGBB`) of the stamp background fill.
     * Falls back to `#ADD8E6` if an invalid value is provided.
     *
     * @default '#ADD8E6'
     */
    @Property('#ADD8E6')
    public backgroundColor: string;
}

/**
 * The `AnnotationToolbarSettings` module is used to provide the annotation toolbar settings of the PDF viewer.
 *
 * ```html
 * <div id="pdfViewer" style="height: 100%;width: 100%;"></div>
 * ```
 * ```ts
 *  let viewer: PdfViewer = new PdfViewer();
 *  // Change the annotation tool bar settings.
 *  viewer.toolbarSettings = {
 *      showTooltip: false,
 *      annotationToolbarItems: [
 *          "HighlightTool",
 *          "UnderlineTool",
 *          "StrikethroughTool",
 *          "SquigglyTool",
 *          "ColorEditTool",
 *          "OpacityEditTool",
 *          "AnnotationDeleteTool",
 *          "StampAnnotationTool",
 *          "HandWrittenSignatureTool",
 *          "InkAnnotationTool",
 *          "ShapeTool",
 *          "CalibrateTool",
 *          "StrokeColorEditTool",
 *          "ThicknessEditTool",
 *          "FreeTextAnnotationTool",
 *          "FontFamilyAnnotationTool",
 *          "FontSizeAnnotationTool",
 *          "FontStylesAnnotationTool",
 *          "FontAlignAnnotationTool",
 *          "FontColorAnnotationTool",
 *          "CommentPanelTool"
 *      ],
 *  };
 * viewer.appendTo("#pdfViewer");
 * ```
 *
 */
export class AnnotationToolbarSettings extends ChildProperty<AnnotationToolbarSettings> {
    /**
     * Enable or disables the tooltip of the toolbar.
     * @default true
     */
    @Property(true)
    public showTooltip: boolean;

    /**
     * shows only the defined options in the PdfViewer.
     * @default []
     */
    @Property()
    public annotationToolbarItem: AnnotationToolbarItem[];
}

/**
 * The `FormDesignerToolbarSettings` module is used to provide the Form designer toolbar settings of the PDF viewer.
 *
 * ```html
 * <div id="pdfViewer" style="height: 100%;width: 100%;"></div>
 * ```
 * ```ts
 *  let viewer: PdfViewer = new PdfViewer();
 *  // Change the form field tool bar settings.
 *  viewer.toolbarSettings = {
 *      showTooltip: false,
 *      formDesignerToolbarItems: [
 *          "TextboxTool",
 *          "PasswordTool",
 *          "CheckBoxTool",
 *          "RadioButtonTool",
 *          "DropdownTool",
 *          "ListboxTool",
 *          "DrawSignatureTool",
 *          "DeleteTool"
 *      ]
 *  };
 * viewer.appendTo("#pdfViewer");
 * ```
 *
 */
export class FormDesignerToolbarSettings extends ChildProperty<FormDesignerToolbarSettings> {
    /**
     * Enable or disables the tooltip of the toolbar.
     * @default true
     */
    @Property(true)
    public showTooltip: boolean;

    /**
     * shows only the defined options in the PdfViewer.
     * @default []
     */
    @Property()
    public formDesignerToolbarItem: FormDesignerToolbarItem[];
}

/**
 * The `RedactionToolbarSettings` module is used to provide the Redaction toolbar settings of the PDF viewer.
 * This redaction customization feature shall be available only when the PDF Viewer is operating in Standalone Mode.
 *
 * ```html
 * <div id="pdfViewer" style="height: 100%;width: 100%;"></div>
 * ```
 * ```ts
 *  let viewer: PdfViewer = new PdfViewer();
 *  // Change the form field tool bar settings.
 *  viewer.toolbarSettings = {
 *      showTooltip: false,
 *      redactionToolbarItems: [
            'MarkForRedaction',
            'RedactPages',
            'RedactionPanel',
            'Redact',
            'RemoveAnnotation',
            'CommentPanel',
            'Close'
 *      ]
 *  };
 * viewer.appendTo("#pdfViewer");
 * ```
 *
 */
export class RedactionToolbarSettings extends ChildProperty<RedactionToolbarSettings> {
    /**
     * Enable or disables the tooltip of the toolbar.
     * @default true
     */
    @Property(true)
    public showTooltip: boolean;

    /**
     * Gets or sets the toolbar items available in the redaction toolbar of the PDF Viewer.
     * @default []
     */
    @Property()
    public redactionToolbarItem: RedactionToolbarItem[];
}

/**
 * The `SignatureFieldSettings` module is used to set the properties of signature field in PDF Viewer
 *
 * ```html
 * <div id="pdfViewer" style="height: 100%;width: 100%;"></div>
 * ```
 * ```ts
 *  let viewer: PdfViewer = new PdfViewer();
 *  // Change the signature field settings.
 *  viewer.signatureFieldSettings = {
 *      bounds: {x:0, y:0, width:0, height:0},
 *      name: "",
 *      isReadOnly: true,
 *      visibility: "visible",
 *      isRequired: true,
 *      isPrint: false,
 *      tooltip: "",
 *      thickness: 1,
 *      pageNumber: 0,
 *      signatureIndicatorSettings: {
 *          opacity: 1,
 *          backgroundColor: "orange",
 *          width: 19,
 *          height: 10,
 *          fontSize: 10,
 *          text: null,
 *          color: "black"
 *      },
 *      signatureDialogSettings: {
 *          displayMode: DisplayMode.Draw | DisplayMode.Text | DisplayMode.Upload,
 *          hideSaveSignature: false
 *      },
 *      customData: null,
 *      typeSignatureFonts: ['arial']
 *  };
 *  viewer.appendTo("#pdfViewer");
 * ```
 *
 */
export class SignatureFieldSettings extends ChildProperty<SignatureFieldSettings> {

    /**
     * Get or set the form field bounds.
     * @default { x: 0, y: 0, width: 0, height: 0 }
     */
    @Property({ x: 0, y: 0, width: 0, height: 0 })
    public bounds: IFormFieldBound;

    /**
     * Get or set the name of the form field element.
     * @default ''
     */
    @Property('')
    public name: string;

    /**
     * Specifies whether the signature field is in read-only or read-write mode. FALSE by default.
     * @default false
     */
    @Property(false)
    public isReadOnly: boolean;

    /**
     * Gets or set the visibility of the form field.
     * @default 'visible'
     */
    @Property('visible')
    public visibility: Visibility;

    /**
     * If it is set as true, consider as mandatory field in the PDF document. By default it is false.
     * @default false
     */
    @Property(false)
    public isRequired: boolean;

    /**
     * Get or set the boolean value to print the signature field. TRUE by default.
     * @default false
     */
    @Property(false)
    public isPrint: boolean;

    /**
     * Get or set the text to be displayed as tooltip. By default it is empty.
     * @default ''
     */
    @Property('')
    public tooltip: string;

    /**
     * Get or set the thickness of the Signature field. Default value is 1. To hide the borders, set the value to 0 (zero).
     * @default 1
     */
    @Property(1)
    public thickness: number;

    /**
     * specifies the page number of the form field.
     * @default 0
     */
    @Property(0)
    public pageNumber: number;

    /**
     * Specifies the properties of the signature Dialog Settings in the signature field.
     */
    @Property()
    public signatureDialogSettings: SignatureDialogSettingsModel;

    /**
     * Specifies the properties of the signature indicator in the signature field.
     */
    @Property()
    public signatureIndicatorSettings: SignatureIndicatorSettingsModel;

    /**
     * specifies the custom data of the form fields.
     * @default null
     */
    @Property(null)
    public customData: object;

    /**
     * Allows setting the font name for typed signatures at specific indices. The maximum number of font names is limited to 4, so the key values should range from 0 to 3.
     */
    @Property()
    public typeSignatureFonts: { [key: number]: string };
}

/**
 * The `InitialFieldSettings` module is used to set the properties of initial field in PDF Viewer
 *
 * ```html
 * <div id="pdfViewer" style="height: 100%;width: 100%;"></div>
 * ```
 * ```ts
 *  let viewer: PdfViewer = new PdfViewer();
 *  // Changes the initial field settings.
 *  viewer.initialFieldSettings = {
 *      bounds: {x:0, y:0, width:0, height:0},
 *      name: "",
 *      isReadOnly: true,
 *      visibility: "visible",
 *      isRequired: true,
 *      isPrint: true,
 *      tooltip: "",
 *      thickness: 1,
 *      pageNumber: 0,
 *      isInitialField: false,
 *      initialIndicatorSettings: {
 *          opacity: 1,
 *          backgroundColor: "orange",
 *          width: 19,
 *          height: 10,
 *          fontSize: 10,
 *          text: null,
 *          color: "black"
 *      },
 *      initialDialogSettings: {
 *         displayMode: DisplayMode.Draw | DisplayMode.Text | DisplayMode.Upload,
 *          hideSaveSignature: false
 *      },
 *      customData: null,
 *      typeInitialFonts: ['arial']
 *  };
 *  viewer.appendTo("#pdfViewer");
 * ```
 *
 */
export class InitialFieldSettings extends ChildProperty<InitialFieldSettings> {

    /**
     * Get or set the form field bounds.
     * @default { x: 0, y: 0, width: 0, height: 0 }
     */
    @Property({ x: 0, y: 0, width: 0, height: 0 })
    public bounds: IFormFieldBound;

    /**
     * Get or set the name of the form field element.
     * @default ''
     */
    @Property('')
    public name: string;

    /**
     * Specifies whether the initial field is in read-only or read-write mode. FALSE by default.
     * @default false
     */
    @Property(false)
    public isReadOnly: boolean;

    /**
     * Gets or set the visibility of the form field.
     * @default 'visible'
     */
    @Property('visible')
    public visibility: Visibility;

    /**
     * If it is set as true, consider as mandatory field in the PDF document. By default it is false.
     * @default false
     */
    @Property(false)
    public isRequired: boolean;

    /**
     * Get or set the boolean value to print the initial field. TRUE by default.
     * @default false
     */
    @Property(false)
    public isPrint: boolean;

    /**
     * Get or set the text to be displayed as tooltip. By default it is empty.
     * @default ''
     */
    @Property('')
    public tooltip: string;

    /**
     * Get or set the thickness of the Initial field. Default value is 1. To hide the borders, set the value to 0 (zero).
     * @default 1
     */
    @Property(1)
    public thickness: number;

    /**
     * specifies the page number of the form field.
     * @default 0
     */
    @Property(0)
    public pageNumber: number;

    /**
     * Gets or sets the initial field type of the signature field.
     * @default false
     */
    @Property(false)
    public isInitialField: boolean;

    /**
     * Get or set the signature dialog settings for initial field.
     */
    @Property()
    public initialDialogSettings: SignatureDialogSettingsModel;

    /**
     * Specifies the properties of the signature indicator in the initial field.
     */
    @Property()
    public initialIndicatorSettings: SignatureIndicatorSettingsModel;

    /**
     * specifies the custom data of the form fields.
     * @default null
     */
    @Property(null)
    public customData: object;

    /**
     * Allows setting the font name for typed initials at specific indices. The maximum number of font names is limited to 4, so the key values should range from 0 to 3.
     */
    @Property()
    public typeInitialFonts: { [key: number]: string };
}

/**
 * The `SignatureIndicatorSettings` module is used to provide the properties of signature Indicator in the signature field.
 *
 * ```html
 * <div id="pdfViewer" style="height: 100%;width: 100%;"></div>
 * ```
 * ```ts
 *  let viewer: PdfViewer = new PdfViewer();
 *  // Change the signature indicator settings.
 *  viewer.signatureFieldSettings = {
 *      signatureIndicatorSettings: {
 *          opacity: 1,
 *          backgroundColor: 'orange',
 *          width: 19,
 *          height: 10,
 *          fontSize: 10,
 *          text: null,
 *          color: 'black'
 *      }
 *  };
 *  viewer.appendTo("#pdfViewer");
 * ```
 *
 */
export class SignatureIndicatorSettings extends ChildProperty<SignatureIndicatorSettings> {

    /**
     * Specifies the opacity of the signature indicator.
     * @default 1
     */
    @Property(1)
    public opacity: number;

    /**
     * Specifies the color of the signature indicator.
     * @default 'orange'
     */
    @Property('orange')
    public backgroundColor: string;

    /**
     * Specifies the width of the signature indicator. Maximum width is half the width of the signature field.
     * Minimum width is the default value.
     * @default 19
     */
    @Property(19)
    public width: number;

    /**
     * Specifies the height of the signature indicator. Maximum height is half the height of the signature field.
     * Minimum height is the default value.
     * @default 10
     */
    @Property(10)
    public height: number;

    /**
     * Specifies the signature Indicator's font size. The maximum size of the font is half the height of the signature field.
     * @default 10
     */
    @Property(10)
    public fontSize: number;

    /**
     * Specifies the text of the signature Indicator.
     * @default null
     */
    @Property(null)
    public text: string;

    /**
     * Specifies the color of the text of signature indicator.
     * @default 'black'
     */
    @Property('black')
    public color: string;

}

/**
 * The `SignatureDialogSettings` module is used to customize the signature dialog box.
 *
 *
 * ```html
 * <div id="pdfViewer" style="height: 100%;width: 100%;"></div>
 * ```
 * ```ts
 *  let viewer: PdfViewer = new PdfViewer();
 *  // Change the signature dialog settings.
 *  viewer.signatureDialogSettings = {
 *      displayMode: DisplayMode.Draw | DisplayMode.Text | DisplayMode.Upload,
 *      hideSaveSignature: true
 *  };
 *  viewer.appendTo("#pdfViewer");
 * ```
 *
 */
export class SignatureDialogSettings extends ChildProperty<SignatureDialogSettings> {
    /**
     * Get or set the required signature options will be enabled in the signature dialog.
     * @default DisplayMode.Draw | DisplayMode.Text | DisplayMode.Upload
     */
    @Property(DisplayMode.Draw | DisplayMode.Text | DisplayMode.Upload)
    public displayMode: DisplayMode;

    /**
     * Get or set a boolean value to show or hide the save signature check box option in the signature dialog. FALSE by default.
     * @default false
     */
    @Property(false)
    public hideSaveSignature: boolean;

    /**
     * Get or set a boolean value that specifies the initial checked state of the save signature or save initial check box
     * in the signature dialog. When the check box is checked, the created signature or initial is saved. FALSE by default.
     * @default false
     */
    @Property(false)
    public isSaveSignatureChecked: boolean;
    /**
     * Get or set a boolean value to enable or disable the save signature or save initial check box in the signature dialog.
     * A disabled check box stays visible and keeps its checked state. TRUE by default.
     * @default true
     */
    @Property(true)
    public enableSaveSignature: boolean;
}
/**
 * The `ServerActionSettings` module is used to provide the server action methods of PDF viewer.
 *
 * ```html
 * <div id="pdfViewer" style="height: 100%;width: 100%;"></div>
 * ```
 * ```ts
 *  let viewer: PdfViewer = new PdfViewer();
 *  // Change the server action settings.
 *  viewer.serverActionSettings = {
 *      load: "Load",
 *      renderPages: "RenderPdfPages",
 *      unload: "Unload",
 *      download: "Download",
 *      renderThumbnail: "RenderThumbnailImages",
 *      print: "PrintImages",
 *      renderComments: "RenderAnnotationComments",
 *      importAnnotations: "ImportAnnotations",
 *      exportAnnotations: "ExportAnnotations",
 *      importFormFields: "ImportFormFields",
 *      exportFormFields: "ExportFormFields",
 *      renderTexts: "RenderPdfTexts",
 *      validatePassword: "ValidatePassword"
 *  };
 *  viewer.appendTo("#pdfViewer");
 * ```
 *
 */
export class ServerActionSettings extends ChildProperty<ServerActionSettings> {
    /**
     * specifies the load action of PdfViewer.
     * @default 'Load'
     */
    @Property('Load')
    public load: string;

    /**
     * specifies the unload action of PdfViewer.
     * @default 'Unload'
     */
    @Property('Unload')
    public unload: string;

    /**
     * specifies the render action of PdfViewer.
     * @default 'RenderPdfPages'
     */
    @Property('RenderPdfPages')
    public renderPages: string;

    /**
     * specifies the print action of PdfViewer.
     * @default 'Print'
     */
    @Property('Print')
    public print: string;

    /**
     * specifies the download action of PdfViewer.
     * @default 'Download'
     */
    @Property('Download')
    public download: string;

    /**
     * specifies the render thumbnail action of PdfViewer.
     * @default 'RenderThumbnailImages'
     */
    @Property('RenderThumbnailImages')
    public renderThumbnail: string;

    /**
     * specifies the annotation comments action of PdfViewer.
     * @default 'RenderAnnotationComments'
     */
    @Property('RenderAnnotationComments')
    public renderComments: string;

    /**
     * specifies the imports annotations action of PdfViewer.
     * @default 'ImportAnnotations'
     */
    @Property('ImportAnnotations')
    public importAnnotations: string;

    /**
     * specifies the export annotations action of PdfViewer.
     * @default 'ExportAnnotations'
     */
    @Property('ExportAnnotations')
    public exportAnnotations: string;

    /**
     * specifies the imports form fields action of PdfViewer.
     * @default 'ImportFormFields'
     */
    @Property('ImportFormFields')
    public importFormFields: string;

    /**
     * specifies the export form fields action of PdfViewer.
     * @default 'ExportFormFields'
     */
    @Property('ExportFormFields')
    public exportFormFields: string;

    /**
     * specifies the render pdf texts action of PdfViewer.
     * @default 'RenderPdfTexts'
     */
    @Property('RenderPdfTexts')
    public renderTexts: string;

    /**
     * Specifies the password validation action of PDF Viewer.
     * @default 'ValidatePassword'
     */
    @Property('ValidatePassword')
    public validatePassword: string;

}

/**
 * The `StrikethroughSettings` module is used to provide the properties to Strikethrough annotation.
 *
 * ```html
 * <div id="pdfViewer" style="height: 100%;width: 100%;"></div>
 * ```
 * ```ts
 *  let viewer: PdfViewer = new PdfViewer();
 *  // Change the strike through annotation settings.
 *  viewer.strikethroughSettings = {
 *      pageNumber: 1,
 *      bounds: [],
 *      opacity: 1,
 *      color: '#ff0000',
 *      author: 'Guest',
 *      annotationSelectorSettings: {
 *          selectionBorderColor: '',
 *          resizerBorderColor: 'black',
 *          resizerFillColor: '#FF4081',
 *          resizerSize: 8,
 *          selectionBorderThickness: 1,
 *          resizerShape: 'Square',
 *          selectorLineDashArray: [],
 *          resizerLocation: AnnotationResizerLocation.Corners | AnnotationResizerLocation.Edges
 *      },
 *      customData: null,
 *      isLock: false,
 *      enableMultiPageAnnotation: false,
 *      enableTextMarkupResizer: false,
 *      allowedInteractions: ['None'],
 *      isPrint: true,
 *      subject: ''
 *  };
 *  viewer.appendTo("#pdfViewer");
 * ```
 *
 */
export class StrikethroughSettings extends ChildProperty<StrikethroughSettings> {

    /**
     * Get or set page number of the annotation.
     * @default 1
     */
    @Property(1)
    public pageNumber: number;

    /**
     * Get or set bounds of the annotation.
     *
     * @default []
     */
    public bounds: IAnnotationPoint[];

    /**
     * specifies the opacity of the annotation.
     * @default 1
     */
    @Property(1)
    public opacity: number;

    /**
     * specifies the color of the annotation.
     * @default '#ff0000'
     */
    @Property('#ff0000')
    public color: string;

    /**
     * specifies the author of the annotation.
     * @default 'Guest'
     */
    @Property('Guest')
    public author: string;

    /**
     * specifies the annotation selector settings of the annotation.
     * @default ''
     */
    @Property('')
    public annotationSelectorSettings: AnnotationSelectorSettingsModel;

    /**
     * specifies the custom data of the annotation.
     * @default null
     */
    @Property(null)
    public customData: object;

    /**
     * specifies the locked action of the annotation.
     * @default false
     */
    @Property(false)
    public isLock: boolean;

    /**
     * Enables or disables the multi-page text markup annotation selection in UI.
     *
     * @default false
     */
    @Property(false)
    public enableMultiPageAnnotation: boolean;

    /**
     * Enable or disable the text markup resizer to modify the bounds in UI.
     *
     * @default false
     */
    @Property(false)
    public enableTextMarkupResizer: boolean;

    /**
     * Gets or sets the allowed interactions for the locked strikethrough annotations.
     * IsLock can be configured using strikethrough settings.
     *
     * @default ['None']
     */
    @Property(['None'])
    public allowedInteractions: AllowedInteraction[];

    /**
     * specifies whether the individual annotations are included or not in print actions.
     * @default true
     */
    @Property(true)
    public isPrint: boolean;

    /**
     * specifies the subject of the annotation.
     * @default ''
     */
    @Property('')
    public subject: string;

    /**
     * Specifies the layer assigned to the annotation.
     * Omitting the property does not assign a layer.
     */
    @Property(null)
    public layer: Layer;

}

/**
 * The `SquigglySettings` module is used to provide the properties to Squiggly annotation.
 *
 * ```html
 * <div id="pdfViewer" style="height: 100%;width: 100%;"></div>
 * ```
 * ```ts
 *  let viewer: PdfViewer = new PdfViewer();
 *  // Change the squiggly annotation settings.
 *  viewer.squigglySettings = {
 *      pageNumber: 1,
 *      bounds: [],
 *      opacity: 1,
 *      color: '#ff0000',
 *      author: 'Guest',
 *      annotationSelectorSettings: {
 *          selectionBorderColor: '',
 *          resizerBorderColor: 'black',
 *          resizerFillColor: '#FF4081',
 *          resizerSize: 8,
 *          selectionBorderThickness: 1,
 *          resizerShape: 'Square',
 *          selectorLineDashArray: [],
 *          resizerLocation: AnnotationResizerLocation.Corners | AnnotationResizerLocation.Edges
 *      },
 *      customData: null,
 *      isLock: false,
 *      enableMultiPageAnnotation: false,
 *      enableTextMarkupResizer: false,
 *      allowedInteractions: ['None'],
 *      isPrint: true,
 *      subject: ''
 *  };
 *  viewer.appendTo("#pdfViewer");
 * ```
 *
 */
export class SquigglySettings extends ChildProperty<SquigglySettings> {

    /**
     * Get or set page number of the annotation.
     * @default 1
     */
    @Property(1)
    public pageNumber: number;

    /**
     * Get or set bounds of the annotation.
     *
     * @default []
     */
    public bounds: IAnnotationPoint[];

    /**
     * specifies the opacity of the annotation.
     * @default 1
     */
    @Property(1)
    public opacity: number;

    /**
     * specifies the color of the annotation.
     * @default '#ff0000'
     */
    @Property('#ff0000')
    public color: string;

    /**
     * specifies the author of the annotation.
     * @default 'Guest'
     */
    @Property('Guest')
    public author: string;

    /**
     * specifies the annotation selector settings of the annotation.
     * @default ''
     */
    @Property('')
    public annotationSelectorSettings: AnnotationSelectorSettingsModel;

    /**
     * specifies the custom data of the annotation.
     * @default null
     */
    @Property(null)
    public customData: object;

    /**
     * specifies the locked action of the annotation.
     * @default false
     */
    @Property(false)
    public isLock: boolean;

    /**
     * Enables or disables the multi-page text markup annotation selection in UI.
     *
     * @default false
     */
    @Property(false)
    public enableMultiPageAnnotation: boolean;

    /**
     * Enable or disable the text markup resizer to modify the bounds in UI.
     *
     * @default false
     */
    @Property(false)
    public enableTextMarkupResizer: boolean;

    /**
     * Gets or sets the allowed interactions for the locked squiggly annotations.
     * IsLock can be configured using squiggly settings.
     *
     * @default ['None']
     */
    @Property(['None'])
    public allowedInteractions: AllowedInteraction[];

    /**
     * specifies whether the individual annotations are included or not in print actions.
     * @default true
     */
    @Property(true)
    public isPrint: boolean;

    /**
     * specifies the subject of the annotation.
     * @default ''
     */
    @Property('')
    public subject: string;

    /**
     * Specifies the layer assigned to the annotation.
     * Omitting the property does not assign a layer.
     */
    @Property(null)
    public layer: Layer;

}

/**
 * The `UnderlineSettings` module is used to provide the properties to Underline annotation.
 *
 * ```html
 * <div id="pdfViewer" style="height: 100%;width: 100%;"></div>
 * ```
 * ```ts
 *  let viewer: PdfViewer = new PdfViewer();
 *  // Change the underline annotation settings.
 *  viewer.underlineSettings = {
 *      pageNumber: 1,
 *      bounds: [],
 *      opacity: 1,
 *      color: '#9c2592',
 *      author: 'Guest',
 *      annotationSelectorSettings: {
 *          selectionBorderColor: '',
 *          resizerBorderColor: 'black',
 *          resizerFillColor: '#FF4081',
 *          resizerSize: 8,
 *          selectionBorderThickness: 1,
 *          resizerShape: 'Square',
 *          selectorLineDashArray: [],
 *          resizerLocation: AnnotationResizerLocation.Corners | AnnotationResizerLocation.Edges
 *      },
 *      customData: null,
 *      isLock: false,
 *      enableMultiPageAnnotation: false,
 *      enableTextMarkupResizer: false,
 *      allowedInteractions: ['None'],
 *      isPrint: true,
 *      subject: ''
 *  };
 *  viewer.appendTo("#pdfViewer");
 * ```
 *
 */
export class UnderlineSettings extends ChildProperty<UnderlineSettings> {

    /**
     * Get or set page number of the annotation.
     * @default 1
     */
    @Property(1)
    public pageNumber: number;

    /**
     * Get or set bounds of the annotation.
     *
     * @default []
     */
    public bounds: IAnnotationPoint[];

    /**
     * specifies the opacity of the annotation.
     * @default 1
     */
    @Property(1)
    public opacity: number;

    /**
     * specifies the color of the annotation.
     * @default '#00ff00'
     */
    @Property('#00ff00')
    public color: string;

    /**
     * specifies the author of the annotation.
     * @default 'Guest'
     */
    @Property('Guest')
    public author: string;

    /**
     * specifies the annotation selector settings of the annotation.
     * @default ''
     */
    @Property('')
    public annotationSelectorSettings: AnnotationSelectorSettingsModel;

    /**
     * specifies the custom data of the annotation.
     * @default null
     */
    @Property(null)
    public customData: object;

    /**
     * specifies the locked action of the annotation.
     * @default false
     */
    @Property(false)
    public isLock: boolean;

    /**
     * Enables or disables the multi-page text markup annotation selection in UI.
     *
     * @default false
     */
    @Property(false)
    public enableMultiPageAnnotation: boolean;

    /**
     * Enable or disable the text markup resizer to modify the bounds in UI.
     *
     * @default false
     */
    @Property(false)
    public enableTextMarkupResizer: boolean;

    /**
     * Gets or sets the allowed interactions for the locked underline annotations.
     * IsLock can be configured using underline settings.
     *
     * @default ['None']
     */
    @Property(['None'])
    public allowedInteractions: AllowedInteraction[];

    /**
     * specifies whether the individual annotations are included or not in print actions.
     * @default true
     */
    @Property(true)
    public isPrint: boolean;

    /**
     * specifies the subject of the annotation.
     * @default ''
     */
    @Property('')
    public subject: string;

    /**
     * Specifies the layer assigned to the annotation.
     * Omitting the property does not assign a layer.
     */
    @Property(null)
    public layer: Layer;

}

/**
 * The `HighlightSettings` module is used to provide the properties to Highlight annotation.
 *
 * ```html
 * <div id="pdfViewer" style="height: 100%;width: 100%;"></div>
 * ```
 * ```ts
 *  let viewer: PdfViewer = new PdfViewer();
 *  // Change the highlight annotation settings.
 *  viewer.highlightSettings = {
 *      pageNumber: 1,
 *      bounds: [],
 *      opacity: 1,
 *      color: '#ff0000',
 *      author: 'Guest',
 *      annotationSelectorSettings: {
 *          selectionBorderColor: '',
 *          resizerBorderColor: 'black',
 *          resizerFillColor: '#FF4081',
 *          resizerSize: 8,
 *          selectionBorderThickness: 1,
 *          resizerShape: 'Square',
 *          selectorLineDashArray: [],
 *          resizerLocation: AnnotationResizerLocation.Corners | AnnotationResizerLocation.Edges
 *      },
 *      customData: null,
 *      isLock: false,
 *      enableMultiPageAnnotation: false,
 *      enableTextMarkupResizer: false,
 *      allowedInteractions: ['None'],
 *      isPrint: true,
 *      subject: ''
 *  };
 *  viewer.appendTo("#pdfViewer");
 * ```
 *
 */
export class HighlightSettings extends ChildProperty<HighlightSettings> {

    /**
     * Get or set page number of the annotation.
     * @default 1
     */
    @Property(1)
    public pageNumber: number;

    /**
     * Get or set bounds of the annotation.
     *
     * @default []
     */
    public bounds: IAnnotationPoint[];

    /**
     * specifies the opacity of the annotation.
     * @default 1
     */
    @Property(1)
    public opacity: number;

    /**
     * specifies the color of the annotation.
     * @default '#FFDF56'
     */
    @Property('#FFDF56')
    public color: string;

    /**
     * specifies the author of the annotation.
     * @default 'Guest'
     */
    @Property('Guest')
    public author: string;

    /**
     * specifies the annotation selector settings of the annotation.
     * @default ''
     */
    @Property('')
    public annotationSelectorSettings: AnnotationSelectorSettingsModel;

    /**
     * specifies the custom data of the annotation.
     * @default null
     */
    @Property(null)
    public customData: object;

    /**
     * specifies the locked action of the annotation.
     * @default false
     */
    @Property(false)
    public isLock: boolean;

    /**
     * Enables or disables the multi-page text markup annotation selection in UI.
     *
     * @default false
     */
    @Property(false)
    public enableMultiPageAnnotation: boolean;

    /**
     * Enable or disable the text markup resizer to modify the bounds in UI.
     *
     * @default false
     */
    @Property(false)
    public enableTextMarkupResizer: boolean;

    /**
     * Gets or sets the allowed interactions for the locked highlight annotations.
     * IsLock can be configured using highlight settings.
     *
     * @default ['None']
     */
    @Property(['None'])
    public allowedInteractions: AllowedInteraction[];

    /**
     * specifies whether the individual annotations are included or not in print actions.
     * @default true
     */
    @Property(true)
    public isPrint: boolean;

    /**
     * specifies the subject of the annotation.
     * @default ''
     */
    @Property('')
    public subject: string;

    /**
     * Specifies the layer assigned to the annotation.
     * @default null
     */
    @Property(null)
    public layer: Layer;
}

/**
 * The `LineSettings` module is used to provide the properties to line annotation.
 *
 * ```html
 * <div id="pdfViewer" style="height: 100%;width: 100%;"></div>
 * ```
 * ```ts
 *  let viewer: PdfViewer = new PdfViewer();
 *  // Change the line annotation settings.
 *  viewer.lineSettings = {
 *      offset: { x:0, y:0 },
 *      pageNumber: 1,
 *      vertexPoints: [],
 *      opacity: 1,
 *      fillColor: 'ffffff00',
 *      strokeColor: '#ff0000',
 *      author: 'Guest',
 *      thickness: 1,
 *      lineHeadStartStyle: 'None',
 *      lineHeadEndStyle: 'None',
 *      borderDashArray: 0,
 *      annotationSelectorSettings: {
 *          selectionBorderColor: '',
 *          resizerBorderColor: 'black',
 *          resizerFillColor: '#FF4081',
 *          resizerSize: 8,
 *          selectionBorderThickness: 1,
 *          resizerShape: 'Square',
 *          selectorLineDashArray: [],
 *          resizerLocation: AnnotationResizerLocation.Corners | AnnotationResizerLocation.Edges
 *      },
 *      minHeight: 0,
 *      minWidth: 0,
 *      maxHeight: 0,
 *      maxWidth: 0,
 *      isLock: false,
 *      customData: null,
 *      allowedInteractions: ['None'],
 *      isPrint: true,
 *      subject: ''
 *  };
 *  viewer.appendTo("#pdfViewer");
 * ```
 *
 */
export class LineSettings extends ChildProperty<LineSettings> {
    /**
     * Get or set offset of the annotation.
     * @default { x: 0, y: 0 }
     */
    @Property({ x: 0, y: 0})
    public offset: IPoint;

    /**
     * Get or set page number of the annotation.
     * @default 1
     */
    @Property(1)
    public pageNumber: number;

    /**
     * Get or set vertex points of the annotation.
     *
     * @default []
     */
    public vertexPoints?: PointModel[];

    /**
     * specifies the opacity of the annotation.
     * @default 1
     */
    @Property(1)
    public opacity: number;

    /**
     * specifies the fill color of the annotation.
     * @default '#ffffff00'
     */
    @Property('#ffffff00')
    public fillColor: string;

    /**
     * specifies the stroke color of the annotation.
     * @default '#ff0000'
     */
    @Property('#ff0000')
    public strokeColor: string;

    /**
     * specifies the author of the annotation.
     * @default 'Guest'
     */
    @Property('Guest')
    public author: string;

    /**
     * specified the thickness of the annotation.
     * @default 1
     */
    @Property(1)
    public thickness: number;

    /**
     * specifies the line head start style of the annotation.
     * @default 'None'
     */
    @Property('None')
    public lineHeadStartStyle: LineHeadStyle;

    /**
     * specifies the line head end style of the annotation.
     * @default 'None'
     */
    @Property('None')
    public lineHeadEndStyle: LineHeadStyle;

    /**
     * specifies the border dash array of the annotation.
     * @default []
     */
    @Property([])
    public borderDashArray: number[];

    /**
     * specifies the annotation selector settings of the annotation.
     * @default ''
     */
    @Property('')
    public annotationSelectorSettings: AnnotationSelectorSettingsModel;

    /**
     * specifies the minHeight of the annotation.
     * @default 0
     */
    @Property(0)
    public minHeight: number;

    /**
     * specifies the minWidth of the annotation.
     * @default 0
     */
    @Property(0)
    public minWidth: number;

    /**
     * specifies the maxHeight of the annotation.
     * @default 0
     */
    @Property(0)
    public maxHeight: number;

    /**
     * specifies the maxWidth of the annotation.
     * @default 0
     */
    @Property(0)
    public maxWidth: number;

    /**
     * specifies the locked action of the annotation.
     * @default false
     */
    @Property(false)
    public isLock: boolean;

    /**
     * specifies the custom data of the annotation.
     * @default null
     */
    @Property(null)
    public customData: object;

    /**
     * Gets or sets the allowed interactions for the locked line annotations.
     * IsLock can be configured using line settings.
     *
     * @default ['None']
     */
    @Property(['None'])
    public allowedInteractions: AllowedInteraction[];

    /**
     * specifies whether the individual annotations are included or not in print actions.
     * @default true
     */
    @Property(true)
    public isPrint: boolean;

    /**
     * specifies the subject of the annotation.
     * @default ''
     */
    @Property('')
    public subject: string;

    /**
     * Specifies the border style of the annotation. The Cloud border style is not supported for line annotations.
     * @default Solid
     */
    @Property('Solid')
    public borderStyle: BorderStyle;

    /**
     * Specifies the layer assigned to the annotation.
     * Omitting the property does not assign a layer.
     */
    @Property(null)
    public layer: Layer;

}

/**
 * Options for configuring line type annotation drawing behavior.
 *
 * ```html
 * <div id="pdfViewer" style="height: 100%;width: 100%;"></div>
 * ```
 * ```ts
 *  let viewer: PdfViewer = new PdfViewer();
 *  viewer.annotationDrawingOptions = {
 *      enableLineAngleConstraints: true,
 *      restrictLineAngleTo: 90
 *  };
 *  viewer.appendTo("#pdfViewer");
 * ```
 *
 */
export class AnnotationDrawingOptions extends ChildProperty<AnnotationDrawingOptions> {
    /**
     * Enables angular constraints for line-type annotations.
     *
     * When set to `true`, lines and arrows are restricted to fixed angles defined by the `restrictLineAngleTo` property.
     * On desktop platforms, holding the **Shift** key while drawing also activates angle constraints,
     * allowing precise control over line orientation.
     * @default false
     */
    @Property(false)
    public enableLineAngleConstraints: boolean;

    /**
     * Specifies the angle (in degrees) to which line-type annotations are constrained.
     *
     * - The initial drawing direction is treated as the 0° reference point.
     * - Snapped angles are calculated based on the specified increment.
     *   - If the increment is not a divisor of 360, angles reset after reaching 360°.
     *   - Example:
     *     - `restrictLineAngleTo: 45` → Snapped angles: 0°, 45°, 90°, ..., 360°
     *     - `restrictLineAngleTo: 100` → Snapped angles: 0°, 100°, 200°, 300°, 360°
     * - Angular constraints apply only to lines and arrows when adjusted using the selector.
     * - The original direction of the line is used as the reference during selector-based modifications.
     * @default 45
     */
    @Property(45)
    public restrictLineAngleTo: number;
}

/**
 * The `ArrowSettings` module is used to provide the properties to arrow annotation.
 *
 * ```html
 * <div id="pdfViewer" style="height: 100%;width: 100%;"></div>
 * ```
 * ```ts
 *  let viewer: PdfViewer = new PdfViewer();
 *  // Change the arrow annotation settings.
 *  viewer.arrowSettings = {
 *      offset: { x:0, y:0 },
 *      pageNumber: 1,
 *      vertexPoints: [],
 *      opacity: 1,
 *      fillColor: '#9c2592',
 *      strokeColor: '#ff0000',
 *      author: 'Guest',
 *      thickness: 1,
 *      borderDashArray: 0,
 *      lineHeadStartStyle: 'Closed',
 *      lineHeadEndStyle: 'Closed',
 *      annotationSelectorSettings: {
 *          selectionBorderColor: '',
 *          resizerBorderColor: 'black',
 *          resizerFillColor: '#FF4081',
 *          resizerSize: 8,
 *          selectionBorderThickness: 1,
 *          resizerShape: 'Square',
 *          selectorLineDashArray: [],
 *          resizerLocation: AnnotationResizerLocation.Corners | AnnotationResizerLocation.Edges,
 *          resizerCursorType: null
 *      },
 *      minHeight: 0,
 *      minWidth: 0,
 *      maxWidth: 0,
 *      maxHeight: 0,
 *      isLock: false,
 *      customData: null,
 *      allowedInteractions: ['None'],
 *      isPrint: true,
 *      subject: ''
 *  };
 *  viewer.appendTo("#pdfViewer");
 * ```
 *
 */
export class ArrowSettings extends ChildProperty<ArrowSettings> {
    /**
     * Get or set offset of the annotation.
     * @default { x: 0, y: 0 }
     */
    @Property({ x: 0, y: 0})
    public offset: IPoint;

    /**
     * Get or set page number of the annotation.
     * @default 1
     */
    @Property(1)
    public pageNumber: number;

    /**
     * Get or set vertex points of the annotation.
     *
     * @default []
     */
    public vertexPoints?: PointModel[];

    /**
     * specifies the opacity of the annotation.
     * @default 1
     */
    @Property(1)
    public opacity: number;

    /**
     * specifies the fill color of the annotation.
     * @default '#ffffff00'
     */
    @Property('#ffffff00')
    public fillColor: string;

    /**
     * specifies the stroke color of the annotation.
     * @default '#ff0000'
     */
    @Property('#ff0000')
    public strokeColor: string;

    /**
     * specifies the author of the annotation.
     * @default 'Guest'
     */
    @Property('Guest')
    public author: string;

    /**
     * specified the thickness of the annotation.
     * @default 1
     */
    @Property(1)
    public thickness: number;

    /**
     * specifies the line head start style of the annotation.
     * @default 'None'
     */
    @Property('None')
    public lineHeadStartStyle: LineHeadStyle;

    /**
     * specifies the line head end style of the annotation.
     * @default 'None'
     */
    @Property('None')
    public lineHeadEndStyle: LineHeadStyle;

    /**
     * specifies the border dash array of the annotation.
     * @default []
     */
    @Property([])
    public borderDashArray: number[];

    /**
     * specifies the annotation selector settings of the annotation.
     * @default ''
     */
    @Property('')
    public annotationSelectorSettings: AnnotationSelectorSettingsModel;

    /**
     * specifies the minHeight of the annotation.
     * @default 0
     */
    @Property(0)
    public minHeight: number;

    /**
     * specifies the minWidth of the annotation.
     * @default 0
     */
    @Property(0)
    public minWidth: number;

    /**
     * specifies the maxHeight of the annotation.
     * @default 0
     */
    @Property(0)
    public maxHeight: number;

    /**
     * specifies the maxWidth of the annotation.
     * @default 0
     */
    @Property(0)
    public maxWidth: number;

    /**
     * specifies the locked action of the annotation.
     * @default false
     */
    @Property(false)
    public isLock: boolean;

    /**
     * specifies the custom data of the annotation.
     * @default null
     */
    @Property(null)
    public customData: object;

    /**
     * Gets or sets the allowed interactions for the locked arrow annotations.
     * IsLock can be configured using arrow settings.
     *
     * @default ['None']
     */
    @Property(['None'])
    public allowedInteractions: AllowedInteraction[];

    /**
     * specifies whether the individual annotations are included or not in print actions.
     * @default true
     */
    @Property(true)
    public isPrint: boolean;

    /**
     * specifies the subject of the annotation.
     * @default ''
     */
    @Property('')
    public subject: string;

    /**
     * Specifies the border style of the annotation. The Cloud border style is not supported for arrow annotations.
     * @default Solid
     */
    @Property('Solid')
    public borderStyle: BorderStyle;

    /**
     * Specifies the layer assigned to the annotation.
     * Omitting the property does not assign a layer.
     */
    @Property(null)
    public layer: Layer;

}

/**
 * The `RectangleSettings` module is used to provide the properties to rectangle annotation.
 *
 * ```html
 * <div id="pdfViewer" style="height: 100%;width: 100%;"></div>
 * ```
 * ```ts
 *  let viewer: PdfViewer = new PdfViewer();
 *  // Change the rectangle annotation settings.
 *  viewer.rectangleSettings = {
 *      offset: { x:0, y:0 },
 *      pageNumber: 1,
 *      width: 100,
 *      height: 50,
 *      opacity: 1,
 *      fillColor: '#9c2592',
 *      strokeColor: '#ff0000',
 *      author: 'Guest',
 *      thickness: 1,
 *      annotationSelectorSettings: {
 *          selectionBorderColor: '',
 *          resizerBorderColor: 'black',
 *          resizerFillColor: '#FF4081',
 *          resizerSize: 8,
 *          selectionBorderThickness: 1,
 *          resizerShape: 'Square',
 *          selectorLineDashArray: [],
 *          resizerLocation: AnnotationResizerLocation.Corners | AnnotationResizerLocation.Edges,
 *          resizerCursorType: null
 *      },
 *      minHeight: 0,
 *      minWidth: 0,
 *      maxWidth: 0,
 *      maxHeight: 0,
 *      isLock: false,
 *      customData: null,
 *      allowedInteractions: ['None'],
 *      isPrint: true,
 *      subject: ''
 *  };
 *  viewer.appendTo("#pdfViewer");
 * ```
 *
 */
export class RectangleSettings extends ChildProperty<RectangleSettings> {
    /**
     * Get or set offset of the annotation.
     * @default { x: 0, y: 0 }
     */
    @Property({ x: 0, y: 0})
    public offset: IPoint;

    /**
     * Get or set page number of the annotation.
     * @default 1
     */
    @Property(1)
    public pageNumber: number;

    /**
     * specifies the width of the annotation.
     * @default 100
     */
    @Property(100)
    public width: number;

    /**
     * specifies the height of the annotation.
     * @default 50
     */
    @Property(50)
    public height: number;

    /**
     * specifies the opacity of the annotation.
     * @default 1
     */
    @Property(1)
    public opacity: number;

    /**
     * specifies the fill color of the annotation.
     * @default '#ffffff00'
     */
    @Property('#ffffff00')
    public fillColor: string;

    /**
     * specifies the stroke color of the annotation.
     * @default '#ff0000'
     */
    @Property('#ff0000')
    public strokeColor: string;

    /**
     * specifies the author of the annotation.
     * @default 'Guest'
     */
    @Property('Guest')
    public author: string;

    /**
     * specified the thickness of the annotation.
     * @default 1
     */
    @Property(1)
    public thickness: number;

    /**
     * specifies the annotation selector settings of the annotation.
     * @default ''
     */
    @Property('')
    public annotationSelectorSettings: AnnotationSelectorSettingsModel;

    /**
     * specifies the minHeight of the annotation.
     * @default 0
     */
    @Property(0)
    public minHeight: number;

    /**
     * specifies the minWidth of the annotation.
     * @default 0
     */
    @Property(0)
    public minWidth: number;

    /**
     * specifies the maxHeight of the annotation.
     * @default 0
     */
    @Property(0)
    public maxHeight: number;

    /**
     * specifies the maxWidth of the annotation.
     * @default 0
     */
    @Property(0)
    public maxWidth: number;

    /**
     * specifies the locked action of the annotation.
     * @default false
     */
    @Property(false)
    public isLock: boolean;

    /**
     * specifies the custom data of the annotation.
     * @default null
     */
    @Property(null)
    public customData: object;

    /**
     * Gets or sets the allowed interactions for the locked rectangle annotations.
     * IsLock can be configured using rectangle settings.
     *
     * @default ['None']
     */
    @Property(['None'])
    public allowedInteractions: AllowedInteraction[];

    /**
     * specifies whether the individual annotations are included or not in print actions.
     * @default true
     */
    @Property(true)
    public isPrint: boolean;

    /**
     * specifies the subject of the annotation.
     * @default ''
     */
    @Property('')
    public subject: string;

    /**
     * specifies the border style of the annotation.
     * @default Solid
     */
    @Property('Solid')
    public borderStyle: BorderStyle;

    /**
     * Specifies the cloud intensity of the annotation. The minimum allowed value is 1, and the maximum allowed value is 2.
     * @default 1
     */
    @Property(1)
    public cloudIntensity: number;

    /**
     * specifies the border dash array of the annotation.
     * @default []
     */
    @Property([])
    public borderDashArray: number[];

    /**
     * Specifies the layer assigned to the annotation.
     * Omitting the property does not assign a layer.
     */
    @Property(null)
    public layer: Layer;

}

/**
 * The `CloudSettings` module is used to provide the properties to cloud annotation.
 *
 * ```html
 * <div id="pdfViewer" style="height: 100%;width: 100%;"></div>
 * ```
 * ```ts
 *  let viewer: PdfViewer = new PdfViewer();
 *  // Change the cloud annotation settings.
 *  viewer.cloudSettings = {
 *      offset: { x:0, y:0 },
 *      pageNumber: 1,
 *      vertexPoints: [],
 *      opacity: 1,
 *      fillColor: '#4070FF',
 *      strokeColor: '#ff0000',
 *      author: 'Guest',
 *      thickness: 1,
 *      annotationSelectorSettings: {
 *          selectionBorderColor: '',
 *          resizerBorderColor: 'black',
 *          resizerFillColor: '#FF4081',
 *          resizerSize: 8,
 *          selectionBorderThickness: 1,
 *          resizerShape: 'Square',
 *          selectorLineDashArray: [],
 *          resizerLocation: AnnotationResizerLocation.Corners | AnnotationResizerLocation.Edges,
 *          resizerCursorType: null
 *      },
 *      minHeight: 0,
 *      minWidth: 0,
 *      maxWidth: 0,
 *      maxHeight: 0,
 *      isLock: false,
 *      customData: null,
 *      allowedInteractions: ['None'],
 *      isPrint: true,
 *      subject: '',
 *      cloudIntensity: 2
 *  };
 *  viewer.appendTo("#pdfViewer");
 * ```
 *
 */
export class CloudSettings extends ChildProperty<CloudSettings> {
    /**
     * Get or set offset of the annotation.
     * @default { x: 0, y: 0 }
     */
    @Property({ x: 0, y: 0})
    public offset: IPoint;

    /**
     * Get or set page number of the annotation.
     * @default 1
     */
    @Property(1)
    public pageNumber: number;

    /**
     * specifies the width of the annotation.
     * @default 100
     */
    @Property(100)
    public width: number;

    /**
     * specifies the height of the annotation.
     * @default 50
     */
    @Property(50)
    public height: number;

    /**
     * specifies the opacity of the annotation.
     * @default 1
     */
    @Property(1)
    public opacity: number;

    /**
     * specifies the fill color of the annotation.
     * @default '#ffffff00'
     */
    @Property('#ffffff00')
    public fillColor: string;

    /**
     * specifies the stroke color of the annotation.
     * @default '#ff0000'
     */
    @Property('#ff0000')
    public strokeColor: string;

    /**
     * specifies the author of the annotation.
     * @default 'Guest'
     */
    @Property('Guest')
    public author: string;

    /**
     * specified the thickness of the annotation.
     * @default 1
     */
    @Property(1)
    public thickness: number;

    /**
     * specifies the border style of the annotation.
     * @default 'Cloud'
     */
    @Property('Cloud')
    public borderStyle: BorderStyle;

    /**
     * specifies the annotation selector settings of the annotation.
     * @default ''
     */
    @Property('')
    public annotationSelectorSettings: AnnotationSelectorSettingsModel;

    /**
     * specifies the minHeight of the annotation.
     * @default 0
     */
    @Property(0)
    public minHeight: number;

    /**
     * specifies the minWidth of the annotation.
     * @default 0
     */
    @Property(0)
    public minWidth: number;

    /**
     * specifies the maxHeight of the annotation.
     * @default 0
     */
    @Property(0)
    public maxHeight: number;

    /**
     * specifies the maxWidth of the annotation.
     * @default 0
     */
    @Property(0)
    public maxWidth: number;

    /**
     * specifies the locked action of the annotation.
     * @default false
     */
    @Property(false)
    public isLock: boolean;

    /**
     * specifies the custom data of the annotation.
     * @default null
     */
    @Property(null)
    public customData: object;

    /**
     * Gets or sets the allowed interactions for the locked cloud annotations.
     * @default ['None']
     */
    @Property(['None'])
    public allowedInteractions: AllowedInteraction[];

    /**
     * specifies whether the individual annotations are included or not in print actions.
     * @default true
     */
    @Property(true)
    public isPrint: boolean;

    /**
     * specifies the subject of the annotation.
     * @default ''
     */
    @Property('')
    public subject: string;

    /**
     * Specifies the cloud intensity of the annotation. The minimum allowed value is 1, and the maximum allowed value is 2.
     * @default 1
     */
    @Property(1)
    public cloudIntensity: number;

    /**
     * Specifies the layer assigned to the annotation.
     * Omitting the property does not assign a layer.
     */
    @Property(null)
    public layer: Layer;

}

/**
 * Represents the base class for annotation-specific information.
 * This class serves as a foundation for specialized annotation information classes that provide additional properties and functionality for specific annotation types.
 */
export class PdfAnnotationSettings extends ChildProperty<PdfAnnotationSettings> {
    /**
     * Get or set the bounds of the annotation.
     * @default { x: 0, y: 0, width: 0, height: 0 }
     */
    @Property({ x: 0, y: 0, width: 0, height: 0 })
    public bound: Rectangle;

    /**
     * Get or set page number of the annotation.
     * @default 1
     */
    @Property(1)
    public pageNumber: number;

    /**
     * Gets or sets the fill color of the redacted area.
     * @default '#ffffff00'
     */
    @Property('#ffffff00')
    public fillColor: string;

    /**
     * specifies the author of the annotation.
     * @default 'Guest'
     */
    @Property('Guest')
    public author: string;

    /**
     * specified the thickness of the annotation.
     * @default 1
     */
    @Property(1)
    public thickness: number;

    /**
     * specifies the annotation selector settings of the annotation.
     * @default ''
     */
    @Property('')
    public annotationSelectorSettings: AnnotationSelectorSettingsModel;

    /**
     * specifies the minHeight of the annotation.
     * @default 0
     */
    @Property(0)
    public minHeight: number;

    /**
     * specifies the minWidth of the annotation.
     * @default 0
     */
    @Property(0)
    public minWidth: number;

    /**
     * specifies the minHeight of the annotation.
     * @default 0
     */
    @Property(0)
    public maxHeight: number;

    /**
     * specifies the maxWidth of the annotation.
     * @default 0
     */
    @Property(0)
    public maxWidth: number;

    /**
     * specifies the locked action of the annotation.
     * @default false
     */
    @Property(false)
    public isLock: boolean;

    /**
     * specifies the custom data of the annotation.
     * @default null
     */
    @Property(null)
    public customData: object;

    /**
     * Gets or sets the allowed interactions for the locked rectangle annotations.
     * IsLock can be configured using rectangle settings.
     *
     * @default ['None']
     */
    @Property(['None'])
    public allowedInteractions: AllowedInteraction[];

    /**
     * specifies whether the individual annotations are included or not in print actions.
     * @default true
     */
    @Property(true)
    public isPrint: boolean;

    /**
     * specifies the subject of the annotation.
     * @default ''
     */
    @Property('')
    public subject: string;

}

/**
 * Provides customization options for redaction annotations in the PDF Viewer.
 * The RedactionSettingsModel class extends PdfViewerShapeSettings and includes additional properties specifically designed to control the appearance and behavior of redaction annotations.
 * These settings include overlay text, fill color, font settings, and alignment, allowing users to configure how redacted content should be displayed in the PDF document.
 * This redaction customization feature shall be available only when the PDF Viewer is operating in Standalone Mode.
 *
 * ```html
 * <div id="pdfViewer" style="height: 100%;width: 100%;"></div>
 * ```
 * ```ts
 *  let viewer: PdfViewer = new PdfViewer();
 *  // Change the rectangle annotation settings.
 *  viewer.redactionSettings = {
 *      markerOpacity: 1,
 *      markerBorderColor: '#ff0000',
 *      markerFillColor: '#9c2592',
 *      overlayText: 'Redact',
 *      isRepeat: false,
 *      fontColor: '#000',
 *      fontColor: 16,
 *      fontFamily: 'Helvetica',
 *      textAlignment: 'Center',
 *      fillColor: '#9c2592',
 *      author: 'Guest',
 *      thickness: 1,
 *      annotationSelectorSettings: {
 *          selectionBorderColor: '',
 *          resizerBorderColor: 'black',
 *          resizerFillColor: '#FF4081',
 *          resizerSize: 8,
 *          selectionBorderThickness: 1,
 *          resizerShape: 'Square',
 *          selectorLineDashArray: [],
 *          resizerLocation: AnnotationResizerLocation.Corners | AnnotationResizerLocation.Edges,
 *          resizerCursorType: null
 *      },
 *      minHeight: 0,
 *      minWidth: 0,
 *      maxWidth: 0,
 *      maxHeight: 0,
 *      isLock: false,
 *      allowedInteractions: ['None'],
 *      isPrint: true
 *  };
 *  viewer.appendTo("#pdfViewer");
 * ```
 */
export class RedactionSettings extends PdfAnnotationSettings {
    /**
     * If true, disables the default redaction confirmation popup.
     * @default false
     */
    @Property(false)
    public disableConfirmationPopup: boolean;

    /**
     * Gets or sets the opacity of the redaction marker.
     * This property controls the transparency of the redaction marker's fill and border.
     * @default 1
     */
    @Property(1)
    public markerOpacity: number;

    /**
     * Gets or sets the border color of the redaction marker.
     * This property defines the color of the border surrounding the redaction area.
     * @default 'rgba(255, 0, 0, 1)'
     */
    @Property('rgba(255, 0, 0, 1)')
    public markerBorderColor : string;

    /**
     * Gets or sets the fill color of the redaction marker.
     * This property defines the color used to fill the redaction area.
     * @default 'rgba(255, 255, 255, 1)'
     */
    @Property('rgba(255, 255, 255, 1)')
    public markerFillColor: string;

    /**
     * Gets or sets the text to be displayed as an overlay in the redaction annotation.
     * Specifies the string that will appear over the redacted area.
     * @default ''
     */
    @Property('')
    public overlayText : string;

    /**
     * Gets or sets a value indicating whether the overlay text should repeat to fill the redaction area.
     * @default false
     */
    @Property(false)
    public isRepeat: boolean;

    /**
     * Gets or sets the font color of the overlay text in the redaction annotation.
     * Specifies the color used for the overlay text displayed within the redacted area.
     * @default '#000'
     */
    @Property('#000')
    public fontColor: string;

    /**
     * Gets or sets the font size of the overlay text in the redaction annotation.
     * This property determines the size of the overlay text displayed within the redacted area.
     * @default 16
     */
    @Property(16)
    public fontSize: number;

    /**
     * Gets or sets the font family used for the overlay text in the redaction annotation.
     * Defines the font style of the overlay text that appears on the redacted area.
     * @default 'Helvetica'
     */
    @Property('Helvetica')
    public fontFamily: string;

    /**
     * Gets or sets the alignment of the overlay text displayed in the redaction annotation.
     * This property defines how the overlay text is aligned within the bounds of the redaction area.
     * @default 'Center'
     */
    @Property('Center')
    public textAlignment: TextAlignment;

    /**
     * Specifies the layer assigned to the annotation.
     * Omitting the property does not assign a layer.
     */
    @Property(null)
    public layer: Layer;

}

/**
 * The `CircleSettings` module is used to provide the properties to circle annotation.
 *
 * ```html
 * <div id="pdfViewer" style="height: 100%;width: 100%;"></div>
 * ```
 * ```ts
 *  let viewer: PdfViewer = new PdfViewer();
 *  // Change the circle annotation settings.
 *  viewer.circleSettings = {
 *      offset: { x:0, y:0 },
 *      pageNumber: 1,
 *      width: 100,
 *      height: 100,
 *      opacity: 1,
 *      fillColor: '#9c2592',
 *      strokeColor: '#ff0000',
 *      author: 'Guest',
 *      thickness: 1,
 *      annotationSelectorSettings: {
 *          selectionBorderColor: '',
 *          resizerBorderColor: 'black',
 *          resizerFillColor: '#FF4081',
 *          resizerSize: 8,
 *          selectionBorderThickness: 1,
 *          resizerShape: 'Square',
 *          selectorLineDashArray: [],
 *          resizerLocation: AnnotationResizerLocation.Corners | AnnotationResizerLocation.Edges,
 *          resizerCursorType: null
 *      },
 *      minHeight: 0,
 *      minWidth: 0,
 *      maxWidth: 0,
 *      maxHeight: 0,
 *      isLock: false,
 *      customData: null,
 *      allowedInteractions: ['None'],
 *      isPrint: true,
 *      subject: ''
 *  };
 *  viewer.appendTo("#pdfViewer");
 * ```
 *
 */
export class CircleSettings extends ChildProperty<CircleSettings> {
    /**
     * Get or set offset of the annotation.
     * @default { x: 0, y: 0}
     */
    @Property({ x: 0, y: 0})
    public offset: IPoint;

    /**
     * Get or set page number of the annotation.
     * @default 1
     */
    @Property(1)
    public pageNumber: number;

    /**
     * specifies the width of the annotation.
     * @default 100
     */
    @Property(100)
    public width: number;

    /**
     * specifies the height of the annotation.
     * @default 100
     */
    @Property(100)
    public height: number;

    /**
     * specifies the opacity of the annotation.
     * @default 1
     */
    @Property(1)
    public opacity: number;

    /**
     * specifies the fill color of the annotation.
     * @default '#ffffff00'
     */
    @Property('#ffffff00')
    public fillColor: string;

    /**
     * specifies the stroke color of the annotation.
     * @default '#ff0000'
     */
    @Property('#ff0000')
    public strokeColor: string;

    /**
     * specifies the author of the annotation.
     * @default 'Guest'
     */
    @Property('Guest')
    public author: string;

    /**
     * specified the thickness of the annotation.
     * @default 1
     */
    @Property(1)
    public thickness: number;

    /**
     * specifies the annotation selector settings of the annotation.
     * @default ''
     */
    @Property('')
    public annotationSelectorSettings: AnnotationSelectorSettingsModel;

    /**
     * specifies the minHeight of the annotation.
     * @default 0
     */
    @Property(0)
    public minHeight: number;

    /**
     * specifies the minWidth of the annotation.
     * @default 0
     */
    @Property(0)
    public minWidth: number;

    /**
     * specifies the maxHeight of the annotation.
     * @default 0
     */
    @Property(0)
    public maxHeight: number;

    /**
     * specifies the maxWidth of the annotation.
     * @default 0
     */
    @Property(0)
    public maxWidth: number;

    /**
     * specifies the locked action of the annotation.
     * @default false
     */
    @Property(false)
    public isLock: boolean;

    /**
     * specifies the custom data of the annotation.
     * @default null
     */
    @Property(null)
    public customData: object;

    /**
     * Gets or sets the allowed interactions for the locked circle annotations.
     * IsLock can be configured using circle settings.
     *
     * @default ['None']
     */
    @Property(['None'])
    public allowedInteractions: AllowedInteraction[];

    /**
     * specifies whether the individual annotations are included or not in print actions.
     * @default true
     */
    @Property(true)
    public isPrint: boolean;

    /**
     * specifies the subject of the annotation.
     * @default ''
     */
    @Property('')
    public subject: string;

    /**
     * specifies the border style of the annotation.
     * @default Solid
     */
    @Property('Solid')
    public borderStyle: BorderStyle;

    /**
     * Specifies the cloud intensity of the annotation. The minimum allowed value is 1, and the maximum allowed value is 2.
     * @default 1
     */
    @Property(1)
    public cloudIntensity: number;

    /**
     * specifies the border dash array of the annotation.
     * @default []
     */
    @Property([])
    public borderDashArray: number[];

    /**
     * Specifies the layer assigned to the annotation.
     * Omitting the property does not assign a layer.
     */
    @Property(null)
    public layer: Layer;

}

/**
 * The `ShapeLabelSettings` module is used to provide the properties to rectangle annotation.
 *
 * ```html
 * <div id="pdfViewer" style="height: 100%;width: 100%;"></div>
 * ```
 * ```ts
 *  let viewer: PdfViewer = new PdfViewer();
 *  // Change the shape label settings.
 *  viewer.shapeLabelSettings = {
 *      opacity: 1,
 *      fillColor: '#9c2592',
 *      fontColor: '#000',
 *      fontSize: 16,
 *      fontFamily: 'Helvetica'
 *      labelContent: 'Label',
 *      notes: ''
 *  };
 *  viewer.appendTo("#pdfViewer");
 * ```
 *
 */
export class ShapeLabelSettings extends ChildProperty<ShapeLabelSettings> {
    /**
     * specifies the opacity of the label.
     * @default 1
     */
    @Property(1)
    public opacity: number;

    /**
     * specifies the fill color of the label.
     * @default '#ffffff00'
     */
    @Property('#ffffff00')
    public fillColor: string;

    /**
     * specifies the font color of the label.
     * @default '#000'
     */
    @Property('#000')
    public fontColor: string;
    /**
     * specifies the font size of the label.
     * @default 16
     */
    @Property(16)
    public fontSize: number;
    /**
     * specifies the font family of the label.
     * @default 'Helvetica'
     */
    @Property('Helvetica')
    public fontFamily: string;
    /**
     * Specifies the default content of the label.
     *
     * @remarks
     * The labelContent is replaced with the calibrate measurement value for the calibrate annotation.
     * @default 'Label'
     */
    @Property('Label')
    public labelContent: string;
    /**
     * specifies the default content of the label.
     * @default ''
     */
    @Property('')
    public notes: string;
}

/**
 * The `WebLinkSettings` module is used to provide the properties to Web link annotation.
 *
 * ```html
 * <div id="pdfViewer" style="height: 100%;width: 100%;"></div>
 * ```
 * ```ts
 *  let viewer: PdfViewer = new PdfViewer();
 *  // Change the webLink annotation settings.
 *  viewer.webLinkSettings = {
 *      offset: { x:0, y:0 },
 *      pageNumber: 1,
 *      width: 100,
 *      height: 50,
 *      strokeColor: '#0A7EE4',
 *      thickness: 1,
 *      subject: '',
 *      url: ''
 *  };
 *  viewer.appendTo("#pdfViewer");
 * ```
 *
 */
export class WebLinkSettings extends ChildProperty<WebLinkSettings> {
    /**
     * Defines the position of the web link annotation on the page.
     * @default { x: 0, y: 0 }
     */
    @Property({ x: 0, y: 0})
    public offset: IPoint;

    /**
     * Defines the page number on which the web link annotation is added.
     * @default 1
     */
    @Property(1)
    public pageNumber: number;

    /**
     * Defines the width of the web link annotation.
     * @default 100
     */
    @Property(100)
    public width: number;

    /**
     * Defines the height of the web link annotation.
     * @default 50
     */
    @Property(50)
    public height: number;

    /**
     * Defines the stroke color of the web link annotation.
     * @default '#0A7EE4'
     */
    @Property('#0A7EE4')
    public strokeColor: string;

    /**
     * Defines the border thickness of the web link annotation.
     * @default 1
     */
    @Property(1)
    public thickness: number;

    /**
     * Defines the subject of the web link annotation.
     * @default ''
     */
    @Property('')
    public subject: string;

    /**
     * Defines the destination URL that is opened when the web link annotation is clicked.
     * @default ''
     */
    @Property('')
    public url: string;

    /**
     * Specifies the layer assigned to the annotation.
     * Omitting the property does not assign a layer.
     */
    @Property(null)
    public layer: Layer;

}

/**
 * The `DocumentLinkSettings` module is used to provide the properties to Document link annotation.
 *
 * ```html
 * <div id="pdfViewer" style="height: 100%;width: 100%;"></div>
 * ```
 * ```ts
 *  let viewer: PdfViewer = new PdfViewer();
 *  // Change the documentLink annotation settings.
 *  viewer.documentLinkSettings = {
 *      offset: { x:0, y:0 },
 *      pageNumber: 1,
 *      width: 100,
 *      height: 50,
 *      strokeColor: '#0A7EE4',
 *      thickness: 1,
 *      subject: '',
 *      destinationPageIndex: 0,
 *      destinationLocation: { x:0, y:0 },
 *      zoomValue: 0,
 *  };
 *  viewer.appendTo("#pdfViewer");
 * ```
 *
 */
export class DocumentLinkSettings extends ChildProperty<DocumentLinkSettings> {
    /**
     * Defines the position of the document link annotation on the page.
     * @default { x: 0, y: 0 }
     */
    @Property({ x: 0, y: 0})
    public offset: IPoint;

    /**
     * Defines the page number where the document link annotation is added.
     * @default 1
     */
    @Property(1)
    public pageNumber: number;

    /**
     * Defines the width of the document link annotation.
     * @default 100
     */
    @Property(100)
    public width: number;

    /**
     * Defines the height of the document link annotation.
     * @default 50
     */
    @Property(50)
    public height: number;

    /**
     * Defines the border color of the document link annotation.
     * @default '#0A7EE4'
     */
    @Property('#0A7EE4')
    public strokeColor: string;

    /**
     * Defines the border thickness of the document link annotation.
     * @default 1
     */
    @Property(1)
    public thickness: number;

    /**
     * Defines the subject of the document link annotation.
     * @default ''
     */
    @Property('')
    public subject: string;

    /**
     * Defines the destination page index to which the document link navigates.
     * @default 0
     */
    @Property(0)
    public destinationPageIndex: number;

    /**
     * Defines the destination location within the target page.
     * @default { x: 0, y: 0}
     */
    @Property({ x: 0, y: 0 })
    public destinationLocation: IPoint;

    /**
     * Defines the zoom level applied when navigating through the document link.
     * @default 0
     */
    @Property(0)
    public zoomValue: number;

    /**
     * Specifies the layer assigned to the annotation.
     * Omitting the property does not assign a layer.
     */
    @Property(null)
    public layer: Layer;

}

/**
 * The `PolygonSettings` module is used to provide the properties to polygon annotation.
 *
 * ```html
 * <div id="pdfViewer" style="height: 100%;width: 100%;"></div>
 * ```
 * ```ts
 *  let viewer: PdfViewer = new PdfViewer();
 *  // Change the polygon annotation settings.
 *  viewer.polygonSettings = {
 *      offset: { x:0, y:0 },
 *      pageNumber: 1,
 *      vertexPoints: [],
 *      opacity: 1,
 *      fillColor: '#4070FF',
 *      strokeColor: '#ff0000',
 *      author: 'Guest',
 *      thickness: 1,
 *      annotationSelectorSettings: {
 *          selectionBorderColor: '',
 *          resizerBorderColor: 'black',
 *          resizerFillColor: '#FF4081',
 *          resizerSize: 8,
 *          selectionBorderThickness: 1,
 *          resizerShape: 'Square',
 *          selectorLineDashArray: [],
 *          resizerLocation: AnnotationResizerLocation.Corners | AnnotationResizerLocation.Edges,
 *          resizerCursorType: null
 *      },
 *      minHeight: 0,
 *      minWidth: 0,
 *      maxWidth: 0,
 *      maxHeight: 0,
 *      isLock: false,
 *      customData: null,
 *      allowedInteractions: ['None'],
 *      isPrint: true,
 *      subject: ''
 *  };
 *  viewer.appendTo("#pdfViewer");
 * ```
 *
 */
export class PolygonSettings extends ChildProperty<PolygonSettings> {
    /**
     * Get or set offset of the annotation.
     * @default { x: 0, y: 0}
     */
    @Property({ x: 0, y: 0})
    public offset: IPoint;

    /**
     * Get or set page number of the annotation.
     * @default 1
     */
    @Property(1)
    public pageNumber: number;

    /**
     * Get or set vertex points of the annotation.
     *
     * @default []
     */
    public vertexPoints?: PointModel[];

    /**
     * specifies the opacity of the annotation.
     * @default 1
     */
    @Property(1)
    public opacity: number;

    /**
     * specifies the fill color of the annotation.
     * @default '#ffffff00'
     */
    @Property('#ffffff00')
    public fillColor: string;

    /**
     * specifies the stroke color of the annotation.
     * @default '#ff0000'
     */
    @Property('#ff0000')
    public strokeColor: string;

    /**
     * specifies the author of the annotation.
     * @default 'Guest'
     */
    @Property('Guest')
    public author: string;

    /**
     * specified the thickness of the annotation.
     * @default 1
     */
    @Property(1)
    public thickness: number;

    /**
     * specifies the annotation selector settings of the annotation.
     * @default ''
     */
    @Property('')
    public annotationSelectorSettings: AnnotationSelectorSettingsModel;

    /**
     * specifies the minHeight of the annotation.
     * @default 0
     */
    @Property(0)
    public minHeight: number;

    /**
     * specifies the minWidth of the annotation.
     * @default 0
     */
    @Property(0)
    public minWidth: number;

    /**
     * specifies the maxHeight of the annotation.
     * @default 0
     */
    @Property(0)
    public maxHeight: number;

    /**
     * specifies the maxWidth of the annotation.
     * @default 0
     */
    @Property(0)
    public maxWidth: number;

    /**
     * specifies the locked action of the annotation.
     * @default false
     */
    @Property(false)
    public isLock: boolean;

    /**
     * specifies the custom data of the annotation.
     * @default null
     */
    @Property(null)
    public customData: object;

    /**
     * Gets or sets the allowed interactions for the locked polygon annotations.
     * IsLock can be configured using polygon settings.
     *
     * @default ['None']
     */
    @Property(['None'])
    public allowedInteractions: AllowedInteraction[];

    /**
     * specifies whether the individual annotations are included or not in print actions.
     * @default true
     */
    @Property(true)
    public isPrint: boolean;

    /**
     * specifies the subject of the annotation.
     * @default ''
     */
    @Property('')
    public subject: string;

    /**
     * specifies the border style of the annotation.
     * @default Solid
     */
    @Property('Solid')
    public borderStyle: BorderStyle;

    /**
     * Specifies the cloud intensity of the annotation. The minimum allowed value is 1, and the maximum allowed value is 2.
     * @default 1
     */
    @Property(1)
    public cloudIntensity: number;

    /**
     * specifies the border dash array of the annotation.
     * @default []
     */
    @Property([])
    public borderDashArray: number[];

    /**
     * Specifies the layer assigned to the annotation.
     * Omitting the property does not assign a layer.
     */
    @Property(null)
    public layer: Layer;

}

/**
 * The `PolylineSettings` module is used to provide the properties to polyline annotation.
 *
 * A polyline is an open path of connected segments: the last vertex is never joined back to the
 * first one and no fill colour is applied. Only stroke related properties are supported.
 *
 * ```html
 * <div id="pdfViewer" style="height: 100%;width: 100%;"></div>
 * ```
 * ```ts
 *  let viewer: PdfViewer = new PdfViewer();
 *  // Change the polyline annotation settings.
 *  viewer.polylineSettings = {
 *      offset: { x:0, y:0 },
 *      pageNumber: 1,
 *      vertexPoints: [],
 *      opacity: 1,
 *      strokeColor: '#ff0000',
 *      author: 'Guest',
 *      thickness: 1,
 *      annotationSelectorSettings: {
 *          selectionBorderColor: '',
 *          resizerBorderColor: 'black',
 *          resizerFillColor: '#FF4081',
 *          resizerSize: 8,
 *          selectionBorderThickness: 1,
 *          resizerShape: 'Square',
 *          selectorLineDashArray: [],
 *          resizerLocation: AnnotationResizerLocation.Corners | AnnotationResizerLocation.Edges,
 *          resizerCursorType: null
 *      },
 *      minHeight: 0,
 *      minWidth: 0,
 *      maxWidth: 0,
 *      maxHeight: 0,
 *      isLock: false,
 *      customData: null,
 *      allowedInteractions: ['None'],
 *      isPrint: true,
 *      subject: 'Polyline',
 *      borderStyle: BorderStyle.Solid,
 *      borderDashArray: []
 *  };
 *  viewer.appendTo("#pdfViewer");
 * ```
 *
 */
export class PolylineSettings extends ChildProperty<PolylineSettings> {
    /**
     * Get or set offset of the annotation.
     * @default { x: 0, y: 0}
     */
    @Property({ x: 0, y: 0})
    public offset: IPoint;

    /**
     * Get or set page number of the annotation.
     * @default 1
     */
    @Property(1)
    public pageNumber: number;

    /**
     * Get or set vertex points of the annotation.
     *
     * A polyline requires at least two vertex points.
     * @default []
     */
    public vertexPoints?: PointModel[];

    /**
     * specifies the opacity of the annotation.
     * @default 1
     */
    @Property(1)
    public opacity: number;

    /**
     * specifies the stroke color of the annotation.
     * @default '#ff0000'
     */
    @Property('#ff0000')
    public strokeColor: string;

    /**
     * specifies the author of the annotation.
     * @default 'Guest'
     */
    @Property('Guest')
    public author: string;

    /**
     * specified the thickness of the annotation.
     * @default 1
     */
    @Property(1)
    public thickness: number;

    /**
     * specifies the annotation selector settings of the annotation.
     * @default ''
     */
    @Property('')
    public annotationSelectorSettings: AnnotationSelectorSettingsModel;

    /**
     * specifies the minHeight of the annotation.
     * @default 0
     */
    @Property(0)
    public minHeight: number;

    /**
     * specifies the minWidth of the annotation.
     * @default 0
     */
    @Property(0)
    public minWidth: number;

    /**
     * specifies the maxHeight of the annotation.
     * @default 0
     */
    @Property(0)
    public maxHeight: number;

    /**
     * specifies the maxWidth of the annotation.
     * @default 0
     */
    @Property(0)
    public maxWidth: number;

    /**
     * specifies the locked action of the annotation.
     * @default false
     */
    @Property(false)
    public isLock: boolean;

    /**
     * specifies the custom data of the annotation.
     * @default null
     */
    @Property(null)
    public customData: object;

    /**
     * Gets or sets the allowed interactions for the locked polyline annotations.
     * IsLock can be configured using polyline settings.
     *
     * @default ['None']
     */
    @Property(['None'])
    public allowedInteractions: AllowedInteraction[];

    /**
     * specifies whether the individual annotations are included or not in print actions.
     * @default true
     */
    @Property(true)
    public isPrint: boolean;

    /**
     * specifies the subject of the annotation.
     * @default ''
     */
    @Property('')
    public subject: string;

    /**
     * specifies the line head style of the start vertex of the polyline.
     * @default 'None'
     */
    @Property('None')
    public lineHeadStartStyle: LineHeadStyle;

    /**
     * specifies the line head style of the end vertex of the polyline.
     * @default 'None'
     */
    @Property('None')
    public lineHeadEndStyle: LineHeadStyle;

    /**
     * specifies the border style of the annotation.
     *
     * `BorderStyle.Cloud` is not applicable to a polyline because it is an open path
     * and the cloud effect requires a closed shape.
     * @default Solid
     */
    @Property('Solid')
    public borderStyle: BorderStyle;

    /**
     * specifies the border dash array of the annotation.
     * @default []
     */
    @Property([])
    public borderDashArray: number[];

    /**
     * specifies the default content of the label rendered for the annotation.
     * @default ''
     */
    @Property('')
    public labelContent: string;

    /**
     * specifies the fill color of the label rendered for the annotation.
     * @default '#ffffff00'
     */
    @Property('#ffffff00')
    public labelFillColor: string;

    /**
     * specifies the font color of the label rendered for the annotation.
     * @default '#000'
     */
    @Property('#000')
    public fontColor: string;

    /**
     * specifies the font size of the label rendered for the annotation.
     * @default 16
     */
    @Property(16)
    public fontSize: number;

    /**
     * specifies the font family of the label rendered for the annotation.
     * @default 'Helvetica'
     */
    @Property('Helvetica')
    public fontFamily: string;
}

/**
 * The `stampSettings` module is used to provide the properties to stamp annotation.
 *
 * ```html
 * <div id="pdfViewer" style="height: 100%;width: 100%;"></div>
 * ```
 * ```ts
 *  let viewer: PdfViewer = new PdfViewer();
 *  // Change the stamp annotation settings.
 *  viewer.stampSettings = {
 *      offset: { x:0, y:0 },
 *      pageNumber: 1,
 *      width: 150,
 *      height: 50,
 *      opacity: 1,
 *      author: 'Guest',
 *      annotationSelectorSettings: {
 *          selectionBorderColor: '',
 *          resizerBorderColor: 'red',
 *          resizerFillColor: '#FF4081',
 *          resizerSize: 8,
 *          selectionBorderThickness: 5,
 *          resizerShape: 'Circle',
 *          selectorLineDashArray: [],
 *          resizerLocation: AnnotationResizerLocation.Corners | AnnotationResizerLocation.Edges,
 *          resizerCursorType: null
 *      },
 *      minHeight: 0,
 *      minWidth: 0,
 *      maxWidth: 0,
 *      maxHeight: 0,
 *      isLock: false,
 *      customData: null,
 *      dynamicStamps: [
 *          DynamicStampItem.Revised,
 *          DynamicStampItem.Reviewed,
 *          DynamicStampItem.Received,
 *          DynamicStampItem.Confidential,
 *          DynamicStampItem.Approved,
 *          DynamicStampItem.NotApproved
 *      ],
 *      signStamps: [
 *          SignStampItem.Witness,
 *          SignStampItem.InitialHere,
 *          SignStampItem.SignHere,
 *          SignStampItem.Accepted,
 *          SignStampItem.Rejected
 *      ],
 *      standardBusinessStamps: [
 *          StandardBusinessStampItem.Approved,
 *          StandardBusinessStampItem.NotApproved,
 *          StandardBusinessStampItem.Draft,
 *          StandardBusinessStampItem.Final,
 *          StandardBusinessStampItem.Completed,
 *          StandardBusinessStampItem.Confidential,
 *          StandardBusinessStampItem.ForPublicRelease,
 *          StandardBusinessStampItem.NotForPublicRelease,
 *          StandardBusinessStampItem.ForComment,
 *          StandardBusinessStampItem.Void,
 *          StandardBusinessStampItem.PreliminaryResults,
 *          StandardBusinessStampItem.InformationOnly
 *      ],
 *      allowedInteractions: ['None'],
 *      isPrint: true,
 *      subject: ''
 *  };
 *  viewer.appendTo("#pdfViewer");
 * ```
 *
 */
export class StampSettings extends ChildProperty<StampSettings> {
    /**
     * Get or set offset of the annotation.
     * @default { x: 0, y: 0}
     */
    @Property({ x: 0, y: 0})
    public offset: IPoint;

    /**
     * Get or set page number of the annotation.
     * @default 1
     */
    @Property(1)
    public pageNumber: number;

    /**
     * specifies the width of the annotation.
     * The final rendered size preserves the base aspect ratio and is scaled
     * to fit within the requested width × height.
     *
     * - If only width is provided, height is computed from the aspect ratio.
     * - If both width and height are provided, the smaller limiting dimension
     *   is used so the annotation fits entirely within the container.
     * @default 150
     */
    @Property(150)
    public width: number;

    /**
     * specifies the height of the annotation.
     * The final rendered size preserves the base aspect ratio and is scaled
     * to fit within the requested width × height.
     *
     * - If only height is provided, height is computed from the aspect ratio.
     * - If both width and height are provided, the smaller limiting dimension
     *   is used so the annotation fits entirely within the container.
     * @default 50
     */
    @Property(50)
    public height: number;

    /**
     * specifies the opacity of the annotation.
     * @default 1
     */
    @Property(1)
    public opacity: number;

    /**
     * specifies the author of the annotation.
     * @default 'Guest'
     */
    @Property('Guest')
    public author: string;

    /**
     * specifies the annotation selector settings of the annotation.
     * @default ''
     */
    @Property('')
    public annotationSelectorSettings: AnnotationSelectorSettingsModel;

    /**
     * specifies the minHeight of the annotation.
     * @default 0
     */
    @Property(0)
    public minHeight: number;

    /**
     * specifies the minWidth of the annotation.
     * @default 0
     */
    @Property(0)
    public minWidth: number;

    /**
     * specifies the maxHeight of the annotation.
     * @default 0
     */
    @Property(0)
    public maxHeight: number;

    /**
     * specifies the maxWidth of the annotation.
     * @default 0
     */
    @Property(0)
    public maxWidth: number;

    /**
     * specifies the locked action of the annotation.
     * @default false
     */
    @Property(false)
    public isLock: boolean;

    /**
     * specifies the custom data of the annotation.
     * @default null
     */
    @Property(null)
    public customData: object;

    /**
     * Provide option to define the required dynamic stamp items to be displayed in annotation toolbar menu.
     * @default []
     */
    @Property([])
    public dynamicStamps: DynamicStampItem[];

    /**
     * Provide option to define the required sign stamp items to be displayed in annotation toolbar menu.
     * @default []
     */
    @Property([])
    public signStamps: SignStampItem[];

    /**
     * Provide option to define the required standard business stamp items to be displayed in annotation toolbar menu.
     * @default []
     */
    @Property([])
    public standardBusinessStamps: StandardBusinessStampItem[];

    /**
     * Gets or sets the allowed interactions for the locked stamp annotations.
     * IsLock can be configured using stamp settings.
     *
     * @default ['None']
     */
    @Property(['None'])
    public allowedInteractions: AllowedInteraction[];

    /**
     * specifies whether the individual annotations are included or not in print actions.
     * @default true
     */
    @Property(true)
    public isPrint: boolean;

    /**
     * specifies the subject of the annotation.
     * @default ''
     */
    @Property('')
    public subject: string;

    /**
     * Specifies the layer assigned to the annotation.
     * Omitting the property does not assign a layer.
     */
    @Property(null)
    public layer: Layer;

}

/**
 * The `CustomStampSettings` module is used to provide the properties to customstamp annotation.
 *
 * ```html
 * <div id="pdfViewer" style="height: 100%;width: 100%;"></div>
 * ```
 * ```ts
 *
 *  let viewer: PdfViewer = new PdfViewer();
 *  // Change the custom stamp annotation settings.
 *  viewer.customStampSettings = {
 *      offset: { x:0, y:0 },
 *      pageNumber: 1,
 *      opacity: 1,
 *      author: 'Guest',
 *      width: 0,
 *      height: 0,
 *      left: 0,
 *      top: 0,
 *      isAddToMenu: true,
 *      minHeight: 0,
 *      minWidth: 0,
 *      maxWidth: 0,
 *      maxHeight: 0,
 *      isLock: false,
 *      customStamps: '',
 *      enableCustomStamp: true,
 *      allowedInteractions: ['None'],
 *      isPrint: true,
 *      subject: ''
 *  };
 *  viewer.appendTo("#pdfViewer");
 * ```
 *
 */
export class CustomStampSettings extends ChildProperty<CustomStampSettings> {
    /**
     * Get or set offset of the annotation.
     * @default { x: 0, y: 0}
     */
    @Property({ x: 0, y: 0})
    public offset: IPoint;

    /**
     * Get or set page number of the annotation.
     * @default 1
     */
    @Property(1)
    public pageNumber: number;

    /**
     * specifies the opacity of the annotation.
     * @default 1
     */
    @Property(1)
    public opacity: number;

    /**
     * specifies the author of the annotation.
     * @default 'Guest'
     */
    @Property('Guest')
    public author: string;

    /**
     * specifies the width of the annotation.
     * @default 0
     */
    @Property(0)
    public width: number;

    /**
     * specifies the height of the annotation.
     * @default 0
     */
    @Property(0)
    public height: number;

    /**
     * specifies the left position of the annotation.
     * @default 0
     */
    @Property(0)
    public left: number;
    /**
     * specifies the top position of the annotation.
     * @default 0
     */
    @Property(0)
    public top: number;
    /**
     * Specifies to maintain the newly added custom stamp element in the menu items.
     * @default true
     */
    @Property(true)
    public isAddToMenu: boolean;

    /**
     * specifies the minHeight of the annotation.
     * @default 0
     */
    @Property(0)
    public minHeight: number;

    /**
     * specifies the minWidth of the annotation.
     * @default 0
     */
    @Property(0)
    public minWidth: number;

    /**
     * specifies the maxHeight of the annotation.
     * @default 0
     */
    @Property(0)
    public maxHeight: number;

    /**
     * specifies the maxWidth of the annotation.
     * @default 0
     */
    @Property(0)
    public maxWidth: number;

    /**
     * specifies the locked action of the annotation.
     * @default false
     */
    @Property(false)
    public isLock: boolean;

    /**
     * Define the custom image path and it's name to be displayed in the menu items.
     * @default ''
     */
    @Property('')
    public customStamps: CustomStampModel[];

    /**
     * Define the custom text stamps to be displayed in the menu items.
     * @default []
     */
    @Property([])
    public customTextStamps: CustomStampTextModel[];

    /**
     * Specifies the font family names available in the Custom Text Stamp dialog.
     * Add the desired font family names to customize the font family dropdown
     * displayed when creating custom text stamps.
     *
     * Example:
     * ['Arial', 'Calibri', 'Roboto']
     *
     * To explore and select font family names, refer to:
     * https://fonts.google.com
     * @default['Calibri', 'Helvetica', 'Times New Roman', 'Courier New', 'Symbol']
     */
    @Property(['Calibri', 'Helvetica', 'Times New Roman', 'Courier New', 'Symbol'])
    public fontFamilyCollection: string[];

    /**
     * If it is set as false. then the custom stamp items won't be visible in the annotation toolbar stamp menu items.
     * @default true
     */
    @Property(true)
    public enableCustomStamp: boolean;

    /**
     * Gets or sets the allowed interactions for the locked custom stamp annotations.
     * IsLock can be configured using custom stamp settings.
     *
     * @default ['None']
     */
    @Property(['None'])
    public allowedInteractions: AllowedInteraction[];

    /**
     * specifies whether the individual annotations are included or not in print actions.
     * @default true
     */
    @Property(true)
    public isPrint: boolean;

    /**
     * specifies the subject of the annotation.
     * @default ''
     */
    @Property('')
    public subject: string;

    /**
     * Internal flag indicating that the stamp being created is a text stamp
     * @private
     * @default false
     */
    @Property(false)
    public isTextStamp: boolean;


    /**
     * Specifies the layer assigned to the annotation.
     * Omitting the property does not assign a layer.
     */
    @Property(null)
    public layer: Layer;

}

/**
 * The `DistanceSettings` module is used to provide the properties to distance calibrate annotation.
 *
 * ```html
 * <div id="pdfViewer" style="height: 100%;width: 100%;"></div>
 * ```
 * ```ts
 *
 *  let viewer: PdfViewer = new PdfViewer();
 *  // Change the distance annotation settings.
 *  viewer.distanceSettings = {
 *      offset: { x:0, y:0 },
 *      pageNumber: 1,
 *      vertexPoints: [],
 *      opacity: 1,
 *      fillColor: '#4070FF',
 *      strokeColor: '#ff0000',
 *      author: 'Guest',
 *      thickness: 1,
 *      borderDashArray: 0,
 *      lineHeadStartStyle: 'Closed',
 *      lineHeadEndStyle: 'Closed',
 *      annotationSelectorSettings: {
 *          selectionBorderColor: '',
 *          resizerBorderColor: 'black',
 *          resizerFillColor: '#FF4081',
 *          resizerSize: 8,
 *          selectionBorderThickness: 1,
 *          resizerShape: 'Square',
 *          selectorLineDashArray: [],
 *          resizerLocation: AnnotationResizerLocation.Corners | AnnotationResizerLocation.Edges,
 *          resizerCursorType: null
 *      },
 *      minHeight: 0,
 *      minWidth: 0,
 *      maxWidth: 0,
 *      maxHeight: 0,
 *      isLock: false,
 *      customData: null,
 *      leaderLength: 40,
 *      resizeCursorType: CursorType.move,
 *      allowedInteractions: ['None'],
 *      isPrint: true,
 *      subject: ''
 *  };
 *  viewer.appendTo("#pdfViewer");
 * ```
 *
 */
export class DistanceSettings extends ChildProperty<DistanceSettings> {
    /**
     * Get or set offset of the annotation.
     * @default { x: 0, y: 0}
     */
    @Property({ x: 0, y: 0})
    public offset: IPoint;

    /**
     * Get or set page number of the annotation.
     * @default 1
     */
    @Property(1)
    public pageNumber: number;

    /**
     * Get or set vertex points of the annotation.
     *
     * @default []
     */
    public vertexPoints?: PointModel[];

    /**
     * specifies the opacity of the annotation.
     * @default 1
     */
    @Property(1)
    public opacity: number;

    /**
     * specifies the fill color of the annotation.
     * @default '#ff0000'
     */
    @Property('#ff0000')
    public fillColor: string;

    /**
     * specifies the stroke color of the annotation.
     * @default '#ff0000'
     */
    @Property('#ff0000')
    public strokeColor: string;

    /**
     * specifies the author of the annotation.
     * @default 'Guest'
     */
    @Property('Guest')
    public author: string;

    /**
     * specified the thickness of the annotation.
     * @default 1
     */
    @Property(1)
    public thickness: number;

    /**
     * specifies the line head start style of the annotation.
     * @default 'None'
     */
    @Property('None')
    public lineHeadStartStyle: LineHeadStyle;

    /**
     * specifies the line head end style of the annotation.
     * @default 'None'
     */
    @Property('None')
    public lineHeadEndStyle: LineHeadStyle;

    /**
     * specifies the border dash array of the annotation.
     * @default []
     */
    @Property([])
    public borderDashArray: number[];

    /**
     * specifies the annotation selector settings of the annotation.
     * @default ''
     */
    @Property('')
    public annotationSelectorSettings: AnnotationSelectorSettingsModel;

    /**
     * specifies the minHeight of the annotation.
     * @default 0
     */
    @Property(0)
    public minHeight: number;

    /**
     * specifies the minWidth of the annotation.
     * @default 0
     */
    @Property(0)
    public minWidth: number;

    /**
     * specifies the maxHeight of the annotation.
     * @default 0
     */
    @Property(0)
    public maxHeight: number;

    /**
     * specifies the maxWidth of the annotation.
     * @default 0
     */
    @Property(0)
    public maxWidth: number;

    /**
     * specifies the locked action of the annotation.
     * @default false
     */
    @Property(false)
    public isLock: boolean;

    /**
     * specifies the custom data of the annotation.
     * @default null
     */
    @Property(null)
    public customData: object;

    /**
     * specifies the leader length of the annotation.
     * @default 40
     */
    @Property(40)
    public leaderLength: number;

    /**
     * Defines the cursor type for distance annotation.
     * @default 'move'
     */
    @Property('move')
    public resizeCursorType: CursorType;

    /**
     * Gets or sets the allowed interactions for the locked distance annotations.
     * IsLock can be configured using distance settings.
     *
     * @default ['None']
     */
    @Property(['None'])
    public allowedInteractions: AllowedInteraction[];

    /**
     * specifies whether the individual annotations are included or not in print actions.
     * @default true
     */
    @Property(true)
    public isPrint: boolean;
    /**
     * specifies the subject of the annotation.
     * @default ''
     */
    @Property('')
    public subject: string;

    /**
     * Specifies the border style of the annotation. The Cloud border style is not supported for distance annotations.
     * @default Solid
     */
    @Property('Solid')
    public borderStyle: BorderStyle;

    /**
     * Specifies the layer assigned to the annotation.
     * Omitting the property does not assign a layer.
     */
    @Property(null)
    public layer: Layer;

}

/**
 * The `PerimeterSettings` module is used to provide the properties to perimeter calibrate annotation.
 *
 * ```html
 * <div id="pdfViewer" style="height: 100%;width: 100%;"></div>
 * ```
 * ```ts
 *  let viewer: PdfViewer = new PdfViewer();
 *  // Change the perimeter annotation settings.
 *  viewer.perimeterSettings = {
 *      offset: { x:0, y:0 },
 *      pageNumber: 1,
 *      vertexPoints: [],
 *      opacity: 1,
 *      fillColor: '#4070FF',
 *      strokeColor: '#ff0000',
 *      author: 'Guest',
 *      thickness: 1,
 *      borderDashArray: 0,
 *      lineHeadStartStyle: 'Open',
 *      lineHeadEndStyle: 'Open',
 *      minHeight: 0, minWidth: 0,
 *      maxWidth: 0,
 *      maxHeight: 0,
 *      isLock: false,
 *      annotationSelectorSettings: {
 *          selectionBorderColor: '',
 *          resizerBorderColor: 'black',
 *          resizerFillColor: '#4070FF',
 *          resizerSize: 8,
 *          selectionBorderThickness: 1,
 *          resizerShape: 'Circle',
 *          selectorLineDashArray: [],
 *          resizerLocation: AnnotationResizerLocation.Corners | AnnotationResizerLocation.Edges,
 *          resizerCursorType: null
 *      },
 *      allowedInteractions: ['None'],
 *      isPrint: true,
 *      subject: ''
 *  };
 *  viewer.appendTo("#pdfViewer");
 * ```
 *
 */
export class PerimeterSettings extends ChildProperty<PerimeterSettings> {
    /**
     * Get or set offset of the annotation.
     * @default { x: 0, y: 0}
     */
    @Property({ x: 0, y: 0})
    public offset: IPoint;

    /**
     * Get or set page number of the annotation.
     * @default 1
     */
    @Property(1)
    public pageNumber: number;

    /**
     * Get or set vertex points of the annotation.
     *
     * @default []
     */
    public vertexPoints?: PointModel[];

    /**
     * specifies the opacity of the annotation.
     * @default 1
     */
    @Property(1)
    public opacity: number;

    /**
     * specifies the fill color of the annotation.
     * @default '#ffffff00'
     */
    @Property('#ffffff00')
    public fillColor: string;

    /**
     * specifies the stroke color of the annotation.
     * @default '#ff0000'
     */
    @Property('#ff0000')
    public strokeColor: string;

    /**
     * specifies the author of the annotation.
     * @default 'Guest'
     */
    @Property('Guest')
    public author: string;

    /**
     * specified the thickness of the annotation.
     * @default 1
     */
    @Property(1)
    public thickness: number;

    /**
     * specifies the line head start style of the annotation.
     * @default 'None'
     */
    @Property('None')
    public lineHeadStartStyle: LineHeadStyle;

    /**
     * specifies the line head end style of the annotation.
     * @default 'None'
     */
    @Property('None')
    public lineHeadEndStyle: LineHeadStyle;

    /**
     * specifies the border dash array of the annotation.
     * @default []
     */
    @Property([])
    public borderDashArray: number[];

    /**
     * specifies the minHeight of the annotation.
     * @default 0
     */
    @Property(0)
    public minHeight: number;

    /**
     * specifies the minWidth of the annotation.
     * @default 0
     */
    @Property(0)
    public minWidth: number;

    /**
     * specifies the maxHeight of the annotation.
     * @default 0
     */
    @Property(0)
    public maxHeight: number;

    /**
     * specifies the maxWidth of the annotation.
     * @default 0
     */
    @Property(0)
    public maxWidth: number;

    /**
     * specifies the locked action of the annotation.
     * @default false
     */
    @Property(false)
    public isLock: boolean;

    /**
     * specifies the annotation selector settings of the annotation.
     * @default ''
     */
    @Property('')
    public annotationSelectorSettings: AnnotationSelectorSettingsModel;

    /**
     * Gets or sets the allowed interactions for the locked perimeter annotations.
     * IsLock can be configured using perimeter settings.
     *
     * @default ['None']
     */
    @Property(['None'])
    public allowedInteractions: AllowedInteraction[];

    /**
     * specifies whether the individual annotations are included or not in print actions.
     * @default true
     */
    @Property(true)
    public isPrint: boolean;

    /**
     * specifies the subject of the annotation.
     * @default ''
     */
    @Property('')
    public subject: string;

    /**
     * Specifies the border style of the annotation. The Cloud border style is not supported for perimeter annotations.
     * @default Solid
     */
    @Property('Solid')
    public borderStyle: BorderStyle;

    /**
     * Specifies the layer assigned to the annotation.
     * Omitting the property does not assign a layer.
     */
    @Property(null)
    public layer: Layer;

}

/**
 * The `AreaSettings` module is used to provide the properties to area calibrate annotation.
 *
 * ```html
 * <div id="pdfViewer" style="height: 100%;width: 100%;"></div>
 * ```
 * ```ts
 *  let viewer: PdfViewer = new PdfViewer();
 *  // Change the area annotation settings.
 *  viewer.areaSettings = {
 *      offset: { x:0, y:0 },
 *      pageNumber: 1,
 *      vertexPoints: [],
 *      opacity: 1,
 *      fillColor: '#4070FF',
 *      strokeColor: '#ff0000',
 *      author: 'Guest',
 *      thickness: 1,
 *      minHeight: 0,
 *      minWidth: 0,
 *      maxWidth: 0,
 *      maxHeight: 0,
 *      isLock: false,
 *      annotationSelectorSettings: {
 *          selectionBorderColor: '',
 *          resizerBorderColor: 'black',
 *          resizerFillColor: '#4070FF',
 *          resizerSize: 8,
 *          selectionBorderThickness: 1,
 *          resizerShape: 'Circle',
 *          selectorLineDashArray: [],
 *          resizerLocation: AnnotationResizerLocation.Corners | AnnotationResizerLocation.Edges,
 *          resizerCursorType: null
 *      },
 *      allowedInteractions: ['None'],
 *      isPrint: true,
 *      subject: ''
 *  };
 *  viewer.appendTo("#pdfViewer");
 * ```
 *
 */
export class AreaSettings extends ChildProperty<AreaSettings> {
    /**
     * Get or set offset of the annotation.
     * @default { x: 0, y: 0}
     */
    @Property({ x: 0, y: 0})
    public offset: IPoint;

    /**
     * Get or set page number of the annotation.
     * @default 1
     */
    @Property(1)
    public pageNumber: number;

    /**
     * Get or set vertex points of the annotation.
     *
     * @default []
     */
    public vertexPoints?: PointModel[];

    /**
     * specifies the opacity of the annotation.
     * @default 1
     */
    @Property(1)
    public opacity: number;

    /**
     * specifies the fill color of the annotation.
     * @default '#ffffff00'
     */
    @Property('#ffffff00')
    public fillColor: string;

    /**
     * specifies the stroke color of the annotation.
     * @default '#ff0000'
     */
    @Property('#ff0000')
    public strokeColor: string;

    /**
     * specifies the author of the annotation.
     * @default 'Guest'
     */
    @Property('Guest')
    public author: string;

    /**
     * specified the thickness of the annotation.
     * @default 1
     */
    @Property(1)
    public thickness: number;

    /**
     * specifies the minHeight of the annotation.
     * @default 0
     */
    @Property(0)
    public minHeight: number;

    /**
     * specifies the minWidth of the annotation.
     * @default 0
     */
    @Property(0)
    public minWidth: number;

    /**
     * specifies the maxHeight of the annotation.
     * @default 0
     */
    @Property(0)
    public maxHeight: number;

    /**
     * specifies the maxWidth of the annotation.
     * @default 0
     */
    @Property(0)
    public maxWidth: number;

    /**
     * specifies the locked action of the annotation.
     * @default false
     */
    @Property(false)
    public isLock: boolean;

    /**
     * specifies the annotation selector settings of the annotation.
     * @default ''
     */
    @Property('')
    public annotationSelectorSettings: AnnotationSelectorSettingsModel;

    /**
     * Gets or sets the allowed interactions for the locked area annotations.
     * IsLock can be configured using area settings.
     *
     * @default ['None']
     */
    @Property(['None'])
    public allowedInteractions: AllowedInteraction[];

    /**
     * specifies whether the individual annotations are included or not in print actions.
     * @default true
     */
    @Property(true)
    public isPrint: boolean;

    /**
     * specifies the subject of the annotation.
     * @default ''
     */
    @Property('')
    public subject: string;

    /**
     * specifies the border style of the annotation.
     * @default Solid
     */
    @Property('Solid')
    public borderStyle: BorderStyle;

    /**
     * Specifies the cloud intensity of the annotation. The minimum allowed value is 1, and the maximum allowed value is 2.
     * @default 1
     */
    @Property(1)
    public cloudIntensity: number;

    /**
     * specifies the border dash array of the annotation.
     * @default []
     */
    @Property([])
    public borderDashArray: number[];

    /**
     * Specifies the layer assigned to the annotation.
     * Omitting the property does not assign a layer.
     */
    @Property(null)
    public layer: Layer;

}

/**
 * The `RadiusSettings` module is used to provide the properties to radius calibrate annotation.
 *
 * ```html
 * <div id="pdfViewer" style="height: 100%;width: 100%;"></div>
 * ```
 * ```ts
 *  let viewer: PdfViewer = new PdfViewer();
 *  // Change the radius annotation settings.
 *  viewer.radiusSettings = {
 *      offset: { x:0, y:0 },
 *      pageNumber: 1,
 *      width: 100,
 *      height: 90,
 *      opacity: 1,
 *      fillColor: '#4070FF',
 *      strokeColor: '#ff0000',
 *      author: 'Guest',
 *      thickness: 1,
 *      annotationSelectorSettings: {
 *          selectionBorderColor: '',
 *          resizerBorderColor: 'red',
 *          resizerFillColor: '#4070FF',
 *          resizerSize: 8,
 *          selectionBorderThickness: 1,
 *          resizerShape: 'Circle',
 *          selectorLineDashArray: [],
 *          resizerLocation: AnnotationResizerLocation.Corners | AnnotationResizerLocation.Edges,
 *          resizerCursorType: null
 *      },
 *      minHeight: 0,
 *      minWidth: 0,
 *      maxWidth: 0,
 *      maxHeight: 0,
 *      isLock: false,
 *      customData: null,
 *      allowedInteractions: ['None'],
 *      isPrint: true,
 *      subject: ''
 *  };
 *  viewer.appendTo("#pdfViewer");
 * ```
 *
 */
export class RadiusSettings extends ChildProperty<RadiusSettings> {
    /**
     * Get or set offset of the annotation.
     * @default { x: 0, y: 0}
     */
    @Property({ x: 0, y: 0})
    public offset: IPoint;

    /**
     * Get or set page number of the annotation.
     * @default 1
     */
    @Property(1)
    public pageNumber: number;

    /**
     * specifies the width of the annotation.
     * @default 100
     */
    @Property(100)
    public width: number;

    /**
     * specifies the height of the annotation.
     * @default 90
     */
    @Property(90)
    public height: number;

    /**
     * specifies the opacity of the annotation.
     * @default 1
     */
    @Property(1)
    public opacity: number;

    /**
     * specifies the fill color of the annotation.
     * @default '#ffffff00'
     */
    @Property('#ffffff00')
    public fillColor: string;

    /**
     * specifies the stroke color of the annotation.
     * @default '#ff0000'
     */
    @Property('#ff0000')
    public strokeColor: string;

    /**
     * specifies the author of the annotation.
     * @default 'Guest'
     */
    @Property('Guest')
    public author: string;

    /**
     * specified the thickness of the annotation.
     * @default 1
     */
    @Property(1)
    public thickness: number;

    /**
     * specifies the annotation selector settings of the annotation.
     * @default ''
     */
    @Property('')
    public annotationSelectorSettings: AnnotationSelectorSettingsModel;

    /**
     * specifies the minHeight of the annotation.
     * @default 0
     */
    @Property(0)
    public minHeight: number;

    /**
     * specifies the minWidth of the annotation.
     * @default 0
     */
    @Property(0)
    public minWidth: number;

    /**
     * specifies the maxHeight of the annotation.
     * @default 0
     */
    @Property(0)
    public maxHeight: number;

    /**
     * specifies the maxWidth of the annotation.
     * @default 0
     */
    @Property(0)
    public maxWidth: number;

    /**
     * specifies the locked action of the annotation.
     * @default false
     */
    @Property(false)
    public isLock: boolean;

    /**
     * specifies the custom data of the annotation.
     * @default null
     */
    @Property(null)
    public customData: object;

    /**
     * Gets or sets the allowed interactions for the locked radius annotations.
     * IsLock can be configured using area settings.
     *
     * @default ['None']
     */
    @Property(['None'])
    public allowedInteractions: AllowedInteraction[];

    /**
     * specifies whether the individual annotations are included or not in print actions.
     * @default true
     */
    @Property(true)
    public isPrint: boolean;

    /**
     * specifies the subject of the annotation.
     * @default ''
     */
    @Property('')
    public subject: string;

    /**
     * specifies the border style of the annotation.
     * @default Solid
     */
    @Property('Solid')
    public borderStyle: BorderStyle;

    /**
     * Specifies the cloud intensity of the annotation. The minimum allowed value is 1, and the maximum allowed value is 2.
     * @default 1
     */
    @Property(1)
    public cloudIntensity: number;

    /**
     * specifies the border dash array of the annotation.
     * @default []
     */
    @Property([])
    public borderDashArray: number[];

    /**
     * Specifies the layer assigned to the annotation.
     * Omitting the property does not assign a layer.
     */
    @Property(null)
    public layer: Layer;

}

/**
 * The `VolumeSettings` module is used to provide the properties to volume calibrate annotation.
 *
 * ```html
 * <div id="pdfViewer" style="height: 100%;width: 100%;"></div>
 * ```
 * ```ts
 *  let viewer: PdfViewer = new PdfViewer();
 *  // Change the volume annotation settings.
 *  viewer.volumeSettings = {
 *      offset: { x:0, y:0 },
 *      pageNumber: 1,
 *      vertexPoints: [],
 *      opacity: 1,
 *      fillColor: '#4070FF',
 *      strokeColor: '#ff0000',
 *      author: 'Guest',
 *      thickness: 1,
 *      minHeight: 0,
 *      minWidth: 0,
 *      maxWidth: 0,
 *      maxHeight: 0,
 *      isLock: false,
 *      annotationSelectorSettings: {
 *          selectionBorderColor: '',
 *          resizerBorderColor: 'black',
 *          resizerFillColor: '#4070FF',
 *          resizerSize: 8,
 *          selectionBorderThickness: 1,
 *          resizerShape: 'Circle',
 *          selectorLineDashArray: [],
 *          resizerLocation: AnnotationResizerLocation.Corners | AnnotationResizerLocation.Edges,
 *          resizerCursorType: null
 *      },
 *      allowedInteractions: ['None'],
 *      isPrint: true,
 *      subject: ''
 *  };
 *  viewer.appendTo("#pdfViewer");
 * ```
 *
 */
export class VolumeSettings extends ChildProperty<VolumeSettings> {
    /**
     * Get or set offset of the annotation.
     * @default { x: 0, y: 0}
     */
    @Property({ x: 0, y: 0})
    public offset: IPoint;

    /**
     * Get or set page number of the annotation.
     * @default 1
     */
    @Property(1)
    public pageNumber: number;

    /**
     * Get or set vertex points of the annotation.
     *
     * @default []
     */
    public vertexPoints?: PointModel[];

    /**
     * specifies the opacity of the annotation.
     * @default 1
     */
    @Property(1)
    public opacity: number;

    /**
     * specifies the fill color of the annotation.
     * @default '#ffffff00'
     */
    @Property('#ffffff00')
    public fillColor: string;

    /**
     * specifies the stroke color of the annotation.
     * @default '#ff0000'
     */
    @Property('#ff0000')
    public strokeColor: string;

    /**
     * specifies the author of the annotation.
     * @default 'Guest'
     */
    @Property('Guest')
    public author: string;

    /**
     * specified the thickness of the annotation.
     * @default 1
     */
    @Property(1)
    public thickness: number;

    /**
     * specifies the minHeight of the annotation.
     * @default 0
     */
    @Property(0)
    public minHeight: number;

    /**
     * specifies the minWidth of the annotation.
     * @default 0
     */
    @Property(0)
    public minWidth: number;

    /**
     * specifies the maxHeight of the annotation.
     * @default 0
     */
    @Property(0)
    public maxHeight: number;

    /**
     * specifies the maxWidth of the annotation.
     * @default 0
     */
    @Property(0)
    public maxWidth: number;

    /**
     * specifies the locked action of the annotation.
     * @default false
     */
    @Property(false)
    public isLock: boolean;

    /**
     * specifies the annotation selector settings of the annotation.
     * @default ''
     */
    @Property('')
    public annotationSelectorSettings: AnnotationSelectorSettingsModel;

    /**
     * Gets or sets the allowed interactions for the locked volume annotations.
     * IsLock can be configured using volume settings.
     *
     * @default ['None']
     */
    @Property(['None'])
    public allowedInteractions: AllowedInteraction[];

    /**
     * specifies whether the individual annotations are included or not in print actions.
     * @default true
     */
    @Property(true)
    public isPrint: boolean;

    /**
     * specifies the subject of the annotation.
     * @default ''
     */
    @Property('')
    public subject: string;

    /**
     * specifies the border style of the annotation.
     * @default Solid
     */
    @Property('Solid')
    public borderStyle: BorderStyle;

    /**
     * Specifies the cloud intensity of the annotation. The minimum allowed value is 1, and the maximum allowed value is 2.
     * @default 1
     */
    @Property(1)
    public cloudIntensity: number;

    /**
     * specifies the border dash array of the annotation.
     * @default []
     */
    @Property([])
    public borderDashArray: number[];

    /**
     * Specifies the layer assigned to the annotation.
     * Omitting the property does not assign a layer.
     */
    @Property(null)
    public layer: Layer;

}
/**
 * The `Ink` module is used to provide the properties to Ink annotation.
 *
 * ```html
 * <div id="pdfViewer" style="height: 100%;width: 100%;"></div>
 * ```
 * ```ts
 *  let viewer: PdfViewer = new PdfViewer();
 *  // Change the ink annotation settings.
 *  viewer.inkAnnotationSettings = {
 *      offset: { x:0, y:0 },
 *      pageNumber: 1,
 *      width: 0,
 *      height: 0,
 *      path: '',
 *      author: 'Guest',
 *      opacity: 1,
 *      strokeColor: '#ff0000',
 *      thickness: 1,
 *      annotationSelectorSettings: {
 *          selectionBorderColor: '',
 *          resizerBorderColor: 'black',
 *          resizerFillColor: '#FF4081',
 *          resizerSize: 8,
 *          selectionBorderThickness: 1,
 *          resizerShape: 'Circle',
 *          selectorLineDashArray: [],
 *          resizerLocation: AnnotationResizerLocation.Corners | AnnotationResizerLocation.Edges,
 *          resizerCursorType: null
 *      },
 *      isLock: false,
 *      customData: null,
 *      allowedInteractions: ['None'],
 *      isPrint: true,
 *      subject: ''
 *  };
 *  viewer.appendTo("#pdfViewer");
 * ```
 *
 */
export class InkAnnotationSettings extends ChildProperty<InkAnnotationSettings> {
    /**
     * Get or set offset of the annotation.
     * @default { x: 0, y: 0}
     */
    @Property({ x: 0, y: 0})
    public offset: IPoint;

    /**
     * Get or set page number of the annotation.
     * @default 1
     */
    @Property(1)
    public pageNumber: number;

    /**
     * specifies the width of the annotation.
     * @default 0
     */
    @Property(0)
    public width: number;

    /**
     * specifies the height of the annotation.
     * @default 0
     */
    @Property(0)
    public height: number;

    /**
     * Gets or sets the path of the ink annotation.
     * @default ''
     */
    @Property('')
    public path: string;

    /**
     * Sets the opacity value for ink annotation.By default value is 1. It range varies from 0 to 1.
     * @default 1
     */
    @Property(1)
    public opacity: number;

    /**
     * Sets the stroke color for ink annotation.By default values is #FF0000.
     * @default '#ff0000'
     */
    @Property('#ff0000')
    public strokeColor: string;

    /**
     * Sets the thickness for the ink annotation. By default value is 1. It range varies from 1 to 10.
     * @default 1
     */
    @Property(1)
    public thickness: number;

    /**
     * Define the default option to customize the selector for ink annotation.
     * @default ''
     */
    @Property('')
    public annotationSelectorSettings: AnnotationSelectorSettingsModel;

    /**
     * If it is set as true, can't interact with annotation. Otherwise can interact the annotations. By default it is false.
     * @default false
     */
    @Property(false)
    public isLock: boolean;

    /**
     * specifies the author of the annotation.
     * @default 'Guest'
     */
    @Property('Guest')
    public author: string;

    /**
     * Gets or sets the allowed interactions for the locked ink annotations.
     * IsLock can be configured using ink settings.
     *
     * @default ['None']
     */
    @Property(['None'])
    public allowedInteractions: AllowedInteraction[];
    /**
     * specifies the custom data of the annotation
     * @default null
     */
    @Property(null)
    public customData: object;

    /**
     * specifies whether the individual annotations are included or not in print actions.
     * @default true
     */
    @Property(true)
    public isPrint: boolean;

    /**
     * specifies the subject of the annotation.
     * @default ''
     */
    @Property('')
    public subject: string;


    /**
     * Specifies the layer assigned to the annotation.
     * Omitting the property does not assign a layer.
     */
    @Property(null)
    public layer: Layer;
    /**
     * Specifies whether the ink annotation should be rendered as a freehand highlight.
     * When `true`, the annotation is rendered on the highlight blend canvas so the
     * underlying page content remains visible. The runtime canvas-routing flag also
     * drives the Freehand Highlight toolbar item's behavior.
     * @default false
     */
    @Property(false)
    public enableInkHighlight: boolean;

}
/**
 * The `stickyNotesSettings` module is used to provide the properties to sticky notes annotation.
 *
 * ```html
 * <div id="pdfViewer" style="height: 100%;width: 100%;"></div>
 * ```
 * ```ts
 *  let viewer: PdfViewer = new PdfViewer();
 *  // Change the sticky notes annotation settings.
 *  viewer.stickyNotesSettings = {
 *      offset: { x:0, y:0 },
 *      pageNumber: 1,
 *      author: 'Guest',
 *      opacity: 1,
 *      annotationSelectorSettings: {
 *          selectionBorderColor: '',
 *          resizerBorderColor: 'red',
 *          resizerFillColor: '#4070FF',
 *          resizerSize: 8,
 *          selectionBorderThickness: 1,
 *          resizerShape: 'Circle',
 *          selectorLineDashArray: [],
 *          resizerLocation: AnnotationResizerLocation.Corners | AnnotationResizerLocation.Edges,
 *          resizerCursorType: null
 *      },
 *      isLock: false,
 *      customData: null,
 *      allowedInteractions: ['None'],
 *      isPrint: true,
 *      subject: ''
 *  };
 *  viewer.appendTo("#pdfViewer");
 * ```
 *
 */
export class StickyNotesSettings extends ChildProperty<StickyNotesSettings> {

    /**
     * Get or set offset of the annotation.
     * @default { x: 0, y: 0}
     */
    @Property({ x: 0, y: 0})
    public offset: IPoint;

    /**
     * Get or set page number of the annotation.
     * @default 1
     */
    @Property(1)
    public pageNumber: number;

    /**
     * specifies the author of the annotation.
     * @default 'Guest'
     */
    @Property('Guest')
    public author: string;

    /**
     * specifies the opacity of the annotation.
     * @default 1
     */
    @Property(1)
    public opacity: number;

    /**
     * specifies the annotation selector settings of the annotation.
     * @default ''
     */
    @Property('')
    public annotationSelectorSettings: AnnotationSelectorSettingsModel;

    /**
     * specifies the custom data of the annotation.
     * @default null
     */
    @Property(null)
    public customData: object;

    /**
     * specifies the lock action of the annotation.
     * @default false
     */
    @Property(false)
    public isLock: boolean;

    /**
     * Gets or sets the allowed interactions for the locked sticky notes annotations.
     * IsLock can be configured using sticky notes settings.
     *
     * @default ['None']
     */
    @Property(['None'])
    public allowedInteractions: AllowedInteraction[];

    /**
     * specifies whether the individual annotations are included or not in print actions.
     * @default true
     */
    @Property(true)
    public isPrint: boolean;

    /**
     * specifies the subject of the annotation.
     * @default ''
     */
    @Property('')
    public subject: string;

    /**
     * Specifies the layer assigned to the annotation.
     * Omitting the property does not assign a layer.
     */
    @Property(null)
    public layer: Layer;

}

/**
 * The `MeasurementSettings` module is used to provide the settings to measurement annotations.
 *
 * ```html
 * <div id="pdfViewer" style="height: 100%;width: 100%;"></div>
 * ```
 * ```ts
 *  let viewer: PdfViewer = new PdfViewer();
 *  // Change the measurement annotation settings.
 *  viewer.measurementSettings = {
 *      conversionUnit: 'cm',
 *      displayUnit: 'cm',
 *      scaleRatio: 1,
 *      depth: 96
 *  };
 *  viewer.appendTo("#pdfViewer");
 * ```
 *
 */
export class MeasurementSettings extends ChildProperty<MeasurementSettings> {
    /**
     * specifies the scale ratio of the annotation.
     * @default 1
     */
    @Property(1)
    public scaleRatio: number;

    /**
     * specifies the unit of the annotation.
     * @default 'in'
     */
    @Property('in')
    public conversionUnit: CalibrationUnit;

    /**
     * specifies the unit of the annotation in UI.
     * @default 'in'
     */
    @Property('in')
    public displayUnit: CalibrationUnit;

    /**
     * specifies the depth of the volume annotation.
     *
     * @remarks
     * Applicable only for the volume annotation.
     * @default 96
     */
    @Property(96)
    public depth: number;
}

/**
 * The `FreeTextSettings` module is used to provide the properties to free text annotation.
 *
 * ```html
 * <div id="pdfViewer" style="height: 100%;width: 100%;"></div>
 * ```
 * ```ts
 *  let viewer: PdfViewer = new PdfViewer();
 *  // Change the free text annotation settings.
 *  viewer.freeTextSettings = {
 *      offset: { x:0, y:0 },
 *      pageNumber: 1,
 *      opacity: 1,
 *      fillColor: '#4070FF',
 *      borderColor: '#4070FF',
 *      author: 'Guest',
 *      borderWidth: 1,
 *      borderStyle: 'solid',
 *      width: 151,
 *      fontSize: 16,
 *      height: 24.6,
 *      fontColor: '#000',
 *      fontFamily: 'Courier',
 *      defaultText: 'Type Here',
 *      fontStyle: 'None',
 *      textAlignment: 'Right',
 *      fontStyle: FontStyle.Italic,
 *      allowTextOnly: false,
 *      annotationSelectorSettings: {
 *          selectionBorderColor: '',
 *          resizerBorderColor: 'black',
 *          resizerFillColor: '#FF4081',
 *          resizerSize: 8,
 *          selectionBorderThickness: 1,
 *          resizerShape: 'Circle',
 *          selectorLineDashArray: [],
 *          resizerLocation: AnnotationResizerLocation.Corners | AnnotationResizerLocation.Edges,
 *          resizerCursorType: null
 *      },
 *      minHeight: 0,
 *      minWidth: 0,
 *      maxWidth: 0,
 *      maxHeight: 0,
 *      isLock: false,
 *      customData: null,
 *      allowedInteractions: ['None'],
 *      isPrint: true,
 *      isReadonly: false,
 *      enableAutoFit: false,
 *      subject: ''
 *  };
 *  viewer.appendTo("#pdfViewer");
 * ```
 *
 */
export class FreeTextSettings extends ChildProperty<FreeTextSettings> {
    /**
     * Get or set offset of the annotation.
     * @default { x: 0, y: 0}
     */
    @Property({ x: 0, y: 0})
    public offset: IPoint;

    /**
     * Get or set page number of the annotation.
     * @default 1
     */
    @Property(1)
    public pageNumber: number;

    /**
     * specifies the opacity of the annotation.
     * @default 1
     */
    @Property(1)
    public opacity: number;

    /**
     * specifies the border color of the annotation.
     * @default '#000000'
     */
    @Property('#000000')
    public borderColor: string;

    /**
     * specifies the border with of the annotation.
     * @default 0
     */
    @Property(0)
    public borderWidth: number;

    /**
     * specifies the border style of the annotation.
     * @default Solid
     */
    @Property('Solid')
    public borderStyle: BorderStyle;

    /**
     * specifies the author of the annotation.
     * @default 'Guest'
     */
    @Property('Guest')
    public author: string;

    /**
     * specifies the background fill color of the annotation.
     * @default '#ffffff00'
     */
    @Property('#ffffff00')
    public fillColor: string;

    /**
     * specifies the text box font size of the annotation.
     * @default 16
     */
    @Property(16)
    public fontSize: number;
    /**
     * specifies the width of the annotation.
     * @default 151
     */
    @Property(151)
    public width: number;

    /**
     * specifies the height of the annotation.
     * @default 24.6
     */
    @Property(24.6)
    public height: number;

    /**
     * specifies the text box font color of the annotation.
     * @default '#000'
     */
    @Property('#000')
    public fontColor: string;

    /**
     * specifies the text box font family of the annotation.
     * @default 'Helvetica'
     */
    @Property('Helvetica')
    public fontFamily: string;

    /**
     * setting the default text for annotation.
     * @default 'TypeHere'
     */
    @Property('TypeHere')
    public defaultText: string;

    /**
     * applying the font styles for the text.
     * @default 'None'
     */
    @Property('None')
    public fontStyle: FontStyle;

    /**
     * Aligning the text in the annotation.
     * @default 'Left'
     */
    @Property('Left')
    public textAlignment: TextAlignment;

    /**
     * specifies the allow text only action of the free text annotation.
     * @default false
     */
    @Property(false)
    public allowEditTextOnly: boolean;

    /**
     * specifies the annotation selector settings of the annotation.
     * @default ''
     */
    @Property('')
    public annotationSelectorSettings: AnnotationSelectorSettingsModel;

    /**
     * specifies the minHeight of the annotation.
     * @default 0
     */
    @Property(0)
    public minHeight: number;

    /**
     * specifies the minWidth of the annotation.
     * @default 0
     */
    @Property(0)
    public minWidth: number;

    /**
     * specifies the maxHeight of the annotation.
     * @default 0
     */
    @Property(0)
    public maxHeight: number;

    /**
     * specifies the maxWidth of the annotation.
     * @default 0
     */
    @Property(0)
    public maxWidth: number;

    /**
     * specifies the locked action of the annotation.
     * @default false
     */
    @Property(false)
    public isLock: boolean;

    /**
     * specifies the custom data of the annotation.
     * @default null
     */
    @Property(null)
    public customData: object;

    /**
     * Gets or sets the allowed interactions for the locked free text annotations.
     * IsLock can be configured using free text settings.
     *
     * @default ['None']
     */
    @Property(['None'])
    public allowedInteractions: AllowedInteraction[];

    /**
     * specifies whether the individual annotations are included or not in print actions.
     * @default true
     */
    @Property(true)
    public isPrint: boolean;

    /**
     * Enables or disables text editing for the annotation. FALSE, by default.
     * @default false
     */
    @Property(false)
    public isReadonly: boolean;

    /**
     * Enable or disable auto fit mode for FreeText annotation in the Pdfviewer. FALSE by default.
     * @default false
     */
    @Property(false)
    public enableAutoFit: boolean;

    /**
     * specifies the subject of the annotation.
     * @default ''
     */
    @Property('')
    public subject: string;

    /**
     * Specifies the cloud intensity of the annotation. The minimum allowed value is 1, and the maximum allowed value is 2.
     * @default 1
     */
    @Property(1)
    public cloudIntensity: number;

    /**
     * specifies the border dash array of the annotation.
     * @default []
     */
    @Property([])
    public borderDashArray: number[];


    /**
     * Specifies the layer assigned to the annotation.
     * Omitting the property does not assign a layer.
     */
    @Property(null)
    public layer: Layer;

}

/**
 * The `CalloutSettings` module is used to provide the properties to callout annotation.
 * A callout is a free text annotation augmented with a leader-line and an arrowhead
 * anchored to a fixed point on the page (PDF 32000-1:2008 § 12.5.6.6).
 *
 * ```ts
 *  let viewer: PdfViewer = new PdfViewer();
 *  // Change the callout annotation settings.
 *  viewer.calloutSettings = {
 *      offset: { x: 0, y: 0 },
 *      pageNumber: 1,
 *      opacity: 1,
 *      borderColor: '#000000',
 *      borderWidth: 1,
 *      borderStyle: 'solid',
 *      author: 'Guest',
 *      calloutLines: null,
 *      lineEndingStyle: 'Open',
 *      subject: 'Callout'
 *  };
 *  viewer.appendTo("#pdfViewer");
 * ```
 *
 */
export class CalloutSettings extends ChildProperty<CalloutSettings> {
    /**
     * Get or set offset of the annotation.
     * @default { x: 0, y: 0}
     */
    @Property({ x: 0, y: 0 })
    public offset: IPoint;

    /**
     * Get or set page number of the annotation.
     * @default 1
     */
    @Property(1)
    public pageNumber: number;

    /**
     * specifies the opacity of the annotation.
     * @default 1
     */
    @Property(1)
    public opacity: number;

    /**
     * specifies the border color of the annotation.
     * @default '#000000'
     */
    @Property('#000000')
    public borderColor: string;

    /**
     * specifies the border width of the annotation.
     * @default 1
     */
    @Property(1)
    public borderWidth: number;

    /**
     * specifies the border style of the annotation.
     * @default 'solid'
     */
    @Property('solid')
    public borderStyle: string;

    /**
     * specifies the author of the annotation.
     * @default 'Guest'
     */
    @Property('Guest')
    public author: string;

    /**
     * specifies the background fill color of the annotation.
     * @default '#ffffff00'
     */
    @Property('#ffffff00')
    public fillColor: string;

    /**
     * specifies the text box font size of the annotation.
     * @default 16
     */
    @Property(16)
    public fontSize: number;

    /**
     * specifies the width of the annotation.
     * @default 151
     */
    @Property(151)
    public width: number;

    /**
     * specifies the height of the annotation.
     * @default 24.6
     */
    @Property(24.6)
    public height: number;

    /**
     * specifies the text box font color of the annotation.
     * @default '#000'
     */
    @Property('#000')
    public fontColor: string;

    /**
     * specifies the text box font family of the annotation.
     * @default 'Helvetica'
     */
    @Property('Helvetica')
    public fontFamily: string;

    /**
     * setting the default text for annotation.
     * @default 'Type Here'
     */
    @Property('Type Here')
    public defaultText: string;

    /**
     * Aligning the text in the annotation.
     * @default 'Left'
     */
    @Property('Left')
    public textAlignment: TextAlignment;

    /**
     * applying the font styles for the text.
     * @default 'None'
     */
    @Property(FontStyle.None)
    public fontStyle: FontStyle;

    /**
     * specifies the allow text only action of the callout text annotation.
     * @default false
     */
    @Property(false)
    public allowEditTextOnly: boolean;

    /**
     * specifies the annotation selector settings of the annotation.
     */
    @Property({ selectionBorderColor: '', resizerBorderColor: 'black', resizerFillColor: '#FF4081', resizerSize: 8, selectionBorderThickness: 1, resizerShape: 'Square', selectorLineDashArray: [], resizerLocation: AnnotationResizerLocation.Corners | AnnotationResizerLocation.Edges, resizerCursorType: null })
    public annotationSelectorSettings: AnnotationSelectorSettingsModel;

    /**
     * specifies the minHeight of the annotation.
     * @default 0
     */
    @Property(0)
    public minHeight: number;

    /**
     * specifies the minWidth of the annotation.
     * @default 0
     */
    @Property(0)
    public minWidth: number;

    /**
     * specifies the maxWidth of the annotation.
     * @default 2000
     */
    @Property(2000)
    public maxWidth: number;

    /**
     * specifies the maxHeight of the annotation.
     * @default 2000
     */
    @Property(2000)
    public maxHeight: number;

    /**
     * specifies the locked action of the annotation.
     * @default false
     */
    @Property(false)
    public isLock: boolean;

    /**
     * specifies the custom data of the annotation.
     * @default null
     */
    @Property(null)
    public customData: object;

    /**
     * Gets or sets the allowed interactions for the locked callout annotations.
     * IsLock can be configured using callout settings.
     *
     * @default ['None']
     */
    @Property(['None'])
    public allowedInteractions: AllowedInteraction[];

    /**
     * specifies whether the individual annotations are included or not in print actions.
     * @default true
     */
    @Property(true)
    public isPrint: boolean;

    /**
     * Enables or disables text editing for the annotation. FALSE, by default.
     * @default false
     */
    @Property(false)
    public isReadonly: boolean;

    /**
     * Enable or disable auto fit mode for callout annotation in the Pdfviewer. FALSE by default.
     * @default false
     */
    @Property(false)
    public enableAutoFit: boolean;

    /**
     * specifies the subject of the annotation.
     * @default 'Callout'
     */
    @Property('Callout')
    public subject: string;

    /**
     * Three-point geometry of the callout leader line:
     * `[origin, knee, target]`. When `null` the viewer auto-computes the geometry
     * from the click offset supplied to `addAnnotation('Callout', options)`.
     * @default null
     */
    @Property(null)
    public calloutLines: IPoint[] | null;

    /**
     * Specifies the line-ending style rendered at the leader origin (arrowhead).
     * Reuses the existing `LineHeadStyle` enum.
     * @default 'Open'
     */
    @Property('Open')
    public lineEndingStyle: LineHeadStyle;

    /**
     * Specifies the cloud intensity of the callout annotation when rendered with a
     * cloud border style. The minimum allowed value is 1, and the maximum allowed value is 2.
     * Inherited from `FreeTextSettings` because callouts are
     * @default 1
     */
    @Property(1)
    public cloudIntensity: number;

    /**
     * Specifies the border dash array of the callout annotation when rendered with a
     * dashed border style. Inherited from `FreeTextSettings` because callouts are
     * @default []
     */
    @Property([])
    public borderDashArray: number[];

    /**
     * Specifies the layer assigned to the annotation.
     * Omitting the property does not assign a layer.
     */
    @Property(null)
    public layer: Layer;

}

/**
 * The `AnnotationSelectorSettings` module is used to provide the properties to annotation selectors.
 *
 * ```html
 * <div id="pdfViewer" style="height: 100%;width: 100%;"></div>
 * ```
 * ```ts
 *  let viewer: PdfViewer = new PdfViewer();
 *  // Change the annotation selector settings.
 *  viewer.annotationSelectorSettings = {
 *      selectionBorderColor: '',
 *      resizerBorderColor: 'Circle',
 *      resizerFillColor: '#4070FF',
 *      resizerSize: 8,
 *      selectionBorderThickness: 1,
 *      resizerShape: 'Square',
 *      selectorLineDashArray: [],
 *      resizerLocation: AnnotationResizerLocation.Corners | AnnotationResizerLocation.Edges,
 *      resizerCursorType: null
 *  };
 *  viewer.appendTo("#pdfViewer");
 * ```
 *
 */
export class AnnotationSelectorSettings extends ChildProperty<AnnotationSelectorSettings> {
    /**
     * Specifies the selection border color.
     *
     * @remarks
     * Not applicable for line type annotations, text markup annotations, and sticky note annotations.
     * @default ''
     */
    @Property('')
    public selectionBorderColor: string;

    /**
     * Specifies the border color of the resizer.
     *
     * @remarks
     * Not applicable for text markup annotations and sticky note annotations.
     * @default 'black'
     */

    @Property('black')
    public resizerBorderColor: string;

    /**
     * Specifies the fill color of the resizer.
     *
     * @remarks
     * Not applicable for text markup annotations and sticky note annotations.
     *
     * @default '#FF4081'
     */
    @Property('#FF4081')
    public resizerFillColor: string;

    /**
     * Specifies the size of the resizer.
     *
     * @remarks
     * Not applicable for text markup annotations and sticky note annotations.
     *
     * @default 8
     */
    @Property(8)
    public resizerSize: number;

    /**
     * Specifies the thickness of the selection border.
     *
     * @remarks
     * Not applicable for line type annotations, text Markup annotations, and Sticky Note annotations.
     * @default 1
     */
    @Property(1)
    public selectionBorderThickness: number;

    /**
     * Specifies the shape of the resizer.
     *
     * @remarks
     * Not applicable for text markup annotations and sticky note annotations.
     * @default 'Square'
     */
    @Property('Square')
    public resizerShape: AnnotationResizerShape;

    /**
     * Specifies the border dash array of the selection.
     *
     * @remarks
     * Not applicable for line type annotations, text Markup annotations, and sticky Note annotations.
     * @default []
     */
    @Property([])
    public selectorLineDashArray: number[];

    /**
     * Specifies the location of the resizer.
     *
     * @remarks
     * Not applicable for text markup annotations and sticky note annotations.
     * @default AnnotationResizerLocation.Corners | AnnotationResizerLocation.Edges
     */
    @Property(AnnotationResizerLocation.Corners | AnnotationResizerLocation.Edges)
    public resizerLocation: AnnotationResizerLocation;

    /**
     * specifies the cursor type of resizer.
     *
     * @remarks
     * Not applicable for text markup annotations and sticky note annotations.
     * @default null
     */
    @Property(null)
    public resizerCursorType: CursorType;
}

/**
 * The `TextSearchColorSettings` module is used to set the settings for the color of the text search highlight.
 *
 * ```html
 * <div id="pdfViewer" style="height: 100%;width: 100%;"></div>
 * ```
 * ```ts
 *  let viewer: PdfViewer = new PdfViewer();
 *  // Change the text search color settings.
 *  viewer.textSearchColorSettings = {
 *      searchHighlightColor: '#4070FF',
 *      searchColor: '#FF4081'
 *  };
 *  viewer.appendTo("#pdfViewer");
 * ```
 *
 */
export class TextSearchColorSettings extends ChildProperty<TextSearchColorSettings> {
    /**
     * Gets or Sets the color of the current occurrence of the text searched string.
     * @default '#fdd835'
     */
    @Property('#fdd835')
    public searchHighlightColor: string;

    /**
     * Gets or Sets the color of the other occurrence of the text searched string.
     * @default '#8b4c12'
     */
    @Property('#8b4c12')
    public searchColor: string;
}

/**
 * Represents the information of a specific page within the viewer.
 * This class provides essential information such as the page index, dimensions, and rotation.
 *
 * ```html
 * <div id="pdfViewer" style="height: 100%;width: 100%;"></div>
 * ```
 * ```ts
 *  let viewer: PdfViewer = new PdfViewer();
 *  viewer.appendTo("#pdfViewer");
 *  let pageInfo = viewer.getPageInfo(pageIndex);
 *  console.log(pageInfo);
 * ```
 *
 */
export class PageInfo extends ChildProperty<PageInfo> {
    /**
     * The 0-based index of the page.
     * @default 0
     */
    @Property(0)
    public pageIndex: number;

    /**
     * The width of the page in points.
     * @default 0
     */
    @Property(0)
    public width: number;

    /**
     * The height of the page in points.
     * @default 0
     */
    @Property(0)
    public height: number;

    /**
     * The rotation angle of the page in degrees.
     * @default 0
     */
    @Property(0)
    public rotation: number;
}

/**
 * The `HandWrittenSignatureSettings` module is used to provide the properties to handwritten signature.
 *
 * ```html
 * <div id="pdfViewer" style="height: 100%;width: 100%;"></div>
 * ```
 * ```ts
 *  let viewer: PdfViewer = new PdfViewer();
 *  // Change the hand written signature settings.
 *  viewer.handWrittenSignatureSettings = {
 *      signatureItem: [
 *          'Signature',
 *          'Initial'
 *      ],
 *      saveSignatureLimit: 1,
 *      saveInitialLimit: 1,
 *      opacity: 1,
 *      strokeColor: '#000000',
 *      width: 150,
 *      height: 100,
 *      thickness: 1,
 *      offset: { x:0, y:0 },
 *      pageNumber: 1,
 *      fontFamily: 'Helvetica',
 *      canSave: false,
 *      typeSignatureFonts: ['arial']
 *      annotationSelectorSettings: {
 *          selectionBorderColor: '',
 *          resizerBorderColor: 'black',
 *          resizerFillColor: '#FF4081',
 *          resizerSize: 8,
 *          selectionBorderThickness: 1,
 *          resizerShape: 'Circle',
 *          selectorLineDashArray: [],
 *          resizerLocation: AnnotationResizerLocation.Corners | AnnotationResizerLocation.Edges,
 *          resizerCursorType: null
 *      },
 *      allowedInteractions: ['None'],
 *      signatureDialogSettings: {
 *          displayMode: DisplayMode.Draw | DisplayMode.Text | DisplayMode.Upload, hideSaveSignature: false
 *      },
 *      initialDialogSettings: {
 *          displayMode: DisplayMode.Draw | DisplayMode.Text | DisplayMode.Upload,
 *      hideSaveSignature: false
 *      }
 *  };
 *  viewer.appendTo("#pdfViewer");
 * ```
 *
 */
export class HandWrittenSignatureSettings extends ChildProperty<HandWrittenSignatureSettings> {
    /**
     * specifies the opacity of the annotation.
     * @default 1
     */
    @Property(1)
    public opacity: number;

    /**
     * specifies the stroke color of the annotation.
     * @default '#000000'
     */
    @Property('#000000')
    public strokeColor: string;

    /**
     * specified the thickness of the annotation.
     * @default 1
     */
    @Property(1)
    public thickness: number;

    /**
     * specified the width of the annotation.
     * @default 150
     */
    @Property(150)
    public width: number;

    /**
     * specified the height of the annotation.
     * @default 100
     */
    @Property(100)
    public height: number;

    /**
     * Gets or sets the save signature limit of the signature. By default value is 1 and maximum limit is 5.
     * @default 1
     */
    @Property(1)
    public saveSignatureLimit: number;

    /**
     * Gets or sets the save initial limit of the initial. By default value is 1 and maximum limit is 5.
     * @default 1
     */
    @Property(1)
    public saveInitialLimit: number;

    /**
     * Provide option to define the required signature items to be displayed in signature menu.
     * @default []
     */
    @Property([])
    public signatureItem: SignatureItem[];

    /**
     * Options to set the type signature font name with respective index and maximum font name limit is 4 so key value should be 0 to 3.
     */
    @Property()
    public typeSignatureFonts: { [key: number]: string };

    /**
     * specifies the annotation selector settings of the annotation.
     * @default ''
     */
    @Property('')
    public annotationSelectorSettings: AnnotationSelectorSettingsModel;

    /**
     * Get or set the Signature DialogSettings for Handwritten signature.
     */
    @Property()
    public signatureDialogSettings: SignatureDialogSettingsModel;

    /**
     * Get or set the initialDialogSettings for Handwritten initial.
     */
    @Property()
    public initialDialogSettings: SignatureDialogSettingsModel;

    /**
     * Gets or sets the signature offset.
     *
     * @default {x:0,y:0}
     */
    @Property({ x: 0, y: 0})
    public offset: IPoint;

    /**
     * Gets or sets the signature page number.
     *
     * @default 1
     */
    @Property(1)
    public pageNumber: number;

    /**
     * Gets or sets the path of the signature.
     *
     * @default ''
     */
    @Property('')
    public path: string;

    /**
     * Gets or sets the font family for text signature.
     *
     * @default 'Helvetica'
     */
    @Property('Helvetica')
    public fontFamily: string;

    /**
     * Allows saving of programmatically added signatures.
     *
     * @default false
     */
    @Property(false)
    public canSave: boolean;

    /**
     * Specifies the layer assigned to the annotation.
     * Omitting the property does not assign a layer.
     */
    @Property(null)
    public layer: Layer;

}

/**
 * The `AnnotationSettings` module is used to provide the properties to annotations.
 *
 * ```html
 * <div id="pdfViewer" style="height: 100%;width: 100%;"></div>
 * ```
 * ```ts
 *  let viewer: PdfViewer = new PdfViewer();
 *  // Change the annotation settings.
 *  viewer.annotationSettings = {
 *      author: 'Guest',
 *      minHeight: 0,
 *      minWidth: 0,
 *      maxWidth: 0,
 *      maxHeight: 0,
 *      isLock: false,
 *      skipPrint: false,
 *      skipDownload: false,
 *      customData: null,
 *      allowedInteractions: ['None'],
 *      subject: '',
 *      isPrint: true
 *  };
 *  viewer.appendTo("#pdfViewer");
 * ```
 *
 */
export class AnnotationSettings extends ChildProperty<AnnotationSettings> {
    /**
     * specifies the author of the annotation.
     * @default 'Guest'
     */
    @Property('Guest')
    public author: string;

    /**
     * specifies the minHeight of the annotation.
     * @default 0
     */
    @Property(0)
    public minHeight: number;

    /**
     * specifies the minWidth of the annotation.
     * @default 0
     */
    @Property(0)
    public minWidth: number;

    /**
     * specifies the maxHeight of the annotation.
     * @default 0
     */
    @Property(0)
    public maxHeight: number;

    /**
     * specifies the maxWidth of the annotation.
     * @default 0
     */
    @Property(0)
    public maxWidth: number;

    /**
     * specifies the locked action of the annotation.
     * @default false
     */
    @Property(false)
    public isLock: boolean;

    /**
     * specifies whether the annotations are included or not in print actions.
     * @default false
     */
    @Property(false)
    public skipPrint: boolean;

    /**
     * specifies whether the annotations are included or not in download actions.
     * @default false
     */
    @Property(false)
    public skipDownload: boolean;

    /**
     * specifies the custom data of the annotation.
     * @default null
     */
    @Property(null)
    public customData: object;

    /**
     * Gets or sets the allowed interactions for the locked annotations.
     * IsLock can be configured using annotation settings.
     *
     * @default ['None']
     */
    @Property(['None'])
    public allowedInteractions: AllowedInteraction[];

    /**
     * specifies the subject of the annotation.
     * @default ''
     */
    @Property('')
    public subject: string;

    /**
     * specifies the print action of the annotation.
     * @default true
     */
    @Property(true)
    public isPrint: boolean;
}

/**
 * The `CommentFilterSettings` module is used to provide filter configuration for comments and annotations.
 *
 * @example
 * ```typescript
 * const filter: CommentFilterSettingsModel = {
 *   type: ['Highlight', 'StickNote'],
 *   color: ['#FF0000'],
 *   author: ['John Doe'],
 *   modifiedDate: ['2026-05-01', '2026-05-04'],
 *   includeReplies: true,
 *   applyToDocument: true
 * };
 * viewer.annotation.applyCommentFilter(filter);
 * ```
 */
export class CommentFilterSettings extends ChildProperty<CommentFilterSettings> {
    /**
     * Filter by annotation type.
     * Supported values: 'Highlight', 'StickNote', 'Rectangle', 'Circle',
     * 'Polygon', 'Polyline', 'Line', 'Arrow', 'FreeText', 'Measure', 'Stamp', 'Ink', 'Redaction', 'Signature', 'InkSignature'
     *
     * @default 'None'
     */
    @Property('None')
    public type: AnnotationType;

    /**
     * Filter by annotation color (hex or named).
     * Examples: '#FF0000', 'red', '#FFC000'
     *
     * @default null
     */
    @Property(null)
    public color: string[];

    /**
     * Filter by comment status.
     *
     * @default 'None'
     */
    @Property('None')
    public status: CommentStatus;

    /**
     * Filter by comment author name.
     *
     * @default null
     */
    @Property(null)
    public author: string[];

    /**
     * Filter by collection of specific modified dates (ISO 8601).
     * Format: ['2026-05-01', '2026-05-04', '2026-05-10']
     * Annotations matching any date in the collection are shown.
     *
     * @default null
     */
    @Property(null)
    public modifiedDate: string[];

    /**
     * When author filtering is active, include reply threads by any author or only parent author.
     * - true: Show threads if parent OR any reply matches author filter
     * - false: Show threads only if parent matches author filter
     *
     * @default true
     */
    @Property(true)
    public includeReplies: boolean;

    /**
     * Apply filtering to both comment panel and document annotations.
     * - false: Comment Panel only (default)
     * - true: Comment Panel + Document annotations
     *
     * @default false
     */
    @Property(false)
    public applyToDocument: boolean;
}

/**
 * Defines the configuration options for semantic text comparison between PDF documents.
 *
 * The `TextComparisonOptions` class allows you to customize how text differences
 * are detected and visually represented during a comparison operation. It provides
 * settings for highlight colors, opacity levels, and difference visualization behavior
 * within the PDF Viewer component.
 *
 * @remarks
 * Key capabilities include:
 * - Custom highlighting for inserted and deleted content
 * - Independent color and opacity settings for comparison results
 * - Optional display of visual difference highlights
 *
 * @example
 * ```typescript
 * const viewer1: PdfViewer = new PdfViewer();
 * const viewer2: PdfViewer = new PdfViewer();
 *
 * viewer1.documentPath = 'document1.pdf';
 * viewer2.documentPath = 'document2.pdf';
 *
 * const options: TextComparisonOptions = {
 *   beforeColor: '#FF0000',
 *   afterColor: '#00FF00',
 *   beforeColorOpacity: 0.4,
 *   afterColorOpacity: 0.4,
 *   enableHighlights: true
 * };
 *
 * const result = await viewer1.semanticTextCompare(viewer2, options);
 *
 * viewer1.appendTo('#pdfViewer1');
 * viewer2.appendTo('#pdfViewer2');
 * ```
 */
export class TextComparisonOptions extends ChildProperty<TextComparisonOptions> {
    /**
     * Specifies the highlight color used for differences in the original (before) document.
     *
     * @default 'red'
     */
    @Property('red')
    public beforeColor: string;
    /**
     * Specifies the highlight color used for differences in the modified (after) document.
     *
     * @default 'green'
     */
    @Property('green')
    public afterColor: string;
    /**
     * Specifies the opacity of the highlight color used for differences in the original (before) document.
     *
     * Accepts a value between 0 and 1.
     *
     * @default 0.4
     */
    @Property(0.4)
    public beforeColorOpacity: number;
    /**
     * Specifies the opacity of the highlight color used for differences in the modified (after) document.
     *
     * Accepts a value between 0 and 1.
     *
     * @default 0.4
     */
    @Property(0.4)
    public afterColorOpacity: number;
    /**
     * Determines whether highlight annotations should be rendered in the viewers.
     *
     * @default true
     */
    @Property(true)
    public enableHighlights: boolean;

}

/**
 * The `DocumentTextCollectionSettings` module is used to provide the properties to DocumentTextCollection.
 */
export class DocumentTextCollectionSettings extends ChildProperty<DocumentTextCollectionSettings> {
    /**
     * specifies the text data of the document.
     * @default []
     */
    @Property()
    public textData: TextDataSettingsModel[];
    /**
     * specifies the page text of the document.
     * @default ''
     */
    @Property()
    public pageText: string;
    /**
     * specifies the page size of the document.
     * @default 0
     */
    @Property()
    public pageSize: number;
}

/**
 * The `TextDataSettings` module is used to provide the properties of text data.
 */
export class TextDataSettings extends ChildProperty<TextDataSettings> {
    /**
     * specifies the bounds of the rectangle.
     */
    @Property()
    public bounds: RectangleBoundsModel;
    /**
     * specifies the text of the document.
     * @default ''
     */
    @Property()
    public text: string;
}

/**
 * The `RectangleBounds` module is used to provide the properties of rectangle bounds.
 */
export class RectangleBounds extends ChildProperty<RectangleBounds> {
    /**
     * specifies the size of the rectangle.
     * @default 0
     */
    @Property()
    public size: number;
    /**
     * specifies the x co-ordinate of the upper-left corner of the rectangle.
     * @default 0
     */
    @Property()
    public x: number;
    /**
     * specifies the y co-ordinate of the upper-left corner of the rectangle.
     * @default 0
     */
    @Property()
    public y: number;
    /**
     * specifies the width of the rectangle.
     * @default 0
     */
    @Property()
    public width: number;
    /**
     * specifies the height of the rectangle.
     * @default 0
     */
    @Property()
    public height: number;
    /**
     * specifies the left value of the rectangle.
     * @default 0
     */
    @Property()
    public left: number;
    /**
     * specifies the top value of the rectangle.
     * @default 0
     */
    @Property()
    public top: number;
    /**
     * specifies the right of the rectangle.
     * @default 0
     */
    @Property()
    public right: number;
    /**
     * specifies the bottom value of the rectangle.
     */
    @Property()
    public bottom: number;
    /**
     * Returns true if height and width of the rectangle is zero.
     *
     * @default 'false'
     */
    @Property()
    public isEmpty: boolean;
}

/**
 * The `TileRenderingSettings` module is used to provide the tile rendering settings of the PDF viewer.
 *
 * ```html
 * <div id="pdfViewer" style="height: 100%;width: 100%;"></div>
 * ```
 * ```ts
 *  let viewer: PdfViewer = new PdfViewer();
 *  // Change the tile rendering settings.
 *  viewer.tileRenderingSettings = {
 *      enableTileRendering: false,
 *      x: 0,
 *      y: 0
 *  };
 *  viewer.appendTo("#pdfViewer");
 * ```
 *
 * @deprecated
 */
export class TileRenderingSettings extends ChildProperty<TileRenderingSettings> {
    /**
     * Enable or disables tile rendering mode in the PDF Viewer.
     * @default true
     */
    @Property(true)
    public enableTileRendering: boolean;

    /**
     * specifies the tileX count of the render Page.
     * @default 0
     */
    @Property(0)
    public x: number;

    /**
     * specifies the tileY count of the render Page.
     * @default 0
     */
    @Property(0)
    public y: number;
}
/**
 * The `ScrollSettings` module is used to provide the settings of the scroll of the PDF viewer.
 *
 * ```html
 * <div id="pdfViewer" style="height: 100%;width: 100%;"></div>
 * ```
 * ```ts
 *  let viewer: PdfViewer = new PdfViewer();
 *  // Change the scroll settings.
 *  viewer.scrollSettings = {
 *      delayPageRequestTimeOnScroll: 150
 *  };
 *  viewer.appendTo("#pdfViewer");
 * ```
 *
 */
export class ScrollSettings extends ChildProperty<ScrollSettings> {
    /**
     * Increase or decrease the delay time.
     * @default 100
     */
    @Property(100)
    public delayPageRequestTimeOnScroll: number;
}
/**
 * The `ReadOnlySettings` module is used to provide the read only settings of the PDF viewer.
 *
 * ```html
 * <div id="pdfViewer" style="height: 100%;width: 100%;"></div>
 * ```
 * ```ts
 *  let viewer: PdfViewer = new PdfViewer();
 *  // Change the read only settings.
 *  viewer.readOnlySettings = {
 *      annotations: true,
 *      formFields: true,
 *      comments: true
 *  };
 *  viewer.appendTo("#pdfViewer");
 * ```
 *
 */
export class ReadOnlySettings extends ChildProperty<ReadOnlySettings> {
    /**
     * When true, existing annotations stay visible but cannot be added, edited, moved, resized, or deleted.
     * Annotation comments are also read-only. Form filling is not affected.
     *
     * @default false
     */
    @Property(false)
    public annotations: boolean;

    /**
     * When true, form field values cannot be changed and Form Designer create, property edit, move, resize, and delete are blocked.
     * Existing field values stay visible. Annotation editing and comments are not affected.
     *
     * @default false
     */
    @Property(false)
    public formFields: boolean;

    /**
     * When true, comments cannot be added, edited, replied to, resolved, or deleted.
     * Viewing, expanding or collapsing, and navigating to comments stay available.
     * Annotation geometry and form fields are not affected.
     *
     * @default false
     */
    @Property(false)
    public comments: boolean;
}
/**
 * The `FormField` is used to store the form fields of PDF document.
 */
export class FormField extends ChildProperty<FormField> {
    /**
     * Gets the name of the form field.
     * @default ''
     */
    @Property('')
    public name: string;

    /**
     * Specifies whether the check box is in checked state or not.
     * @default false
     */
    @Property(false)
    public isChecked: boolean;

    /**
     * Specifies whether the radio button is in selected state or not.
     * @default false
     */
    @Property(false)
    public isSelected: boolean;

    /**
     * Gets the id of the form field.
     * @default ''
     */
    @Property('')
    public id: string;

    /**
     * Gets or sets the value of the form field.
     * @default ''
     */
    @Property('')
    public value: string;

    /**
     * Gets the type of the form field.
     * @default ''
     */
    @Property('')
    public type: FormFieldType;

    /**
     * If it is set as true, can't edit the form field in the PDF document. By default it is false.
     * @default false
     */
    @Property(false)
    public isReadOnly: boolean;

    /**
     * specifies the type of the signature.
     * @default ['']
     */
    @Property([''])
    public signatureType: SignatureType[];

    /**
     * specifies the fontName of the signature.
     * @default ''
     */
    @Property('')
    public fontName: string;

    /**
     * Get or set the form field bounds.
     * @default { x: 0, y: 0, width: 0, height: 0 }
     */
    @Property({ x: 0, y: 0, width: 0, height: 0 })
    public bounds: IFormFieldBound;

    /**
     * Get or set the font family of the form field.
     * @default 'Helvetica'
     */
    @Property('Helvetica')
    public fontFamily: string;

    /**
     * Get or set the font size of the form field.
     * @default 10
     */
    @Property(10)
    public fontSize: number;

    /**
     * Get or set the font Style of form field.
     * @default 'None'
     */
    @Property('None')
    public fontStyle: FontStyle;

    /**
     * Get or set the font color of the form field in hexadecimal string format.
     * @default 'black'
     */
    @Property('black')
    public color: string;

    /**
     * Get or set the background color of the form field in hexadecimal string format.
     * @default 'white'
     */
    @Property('white')
    public backgroundColor: string;

    /**
     * Get or set the text alignment of the form field.
     * @default 'Left'
     */
    @Property('Left')
    public alignment: TextAlignment;

    /**
     * Gets or set the visibility of the form field.
     * @default 'visible'
     */
    @Property('visible')
    public visibility: Visibility;

    /**
     * Get or set the maximum character length.
     * @default 0
     */
    @Property(0)
    public maxLength: number;

    /**
     * Gets or set the is Required of form field.
     * @default false
     */
    @Property(false)
    public isRequired: boolean;

    /**
     * Get or set the boolean value to print the form field. TRUE by default.
     * @default false
     */
    @Property(false)
    public isPrint: boolean;

    /**
     * Get or set the text to be displayed as tooltip. By default it is empty.
     * @default ''
     */
    @Property('')
    public tooltip: string;

    /**
     * Get or set the form field items. This can be Dropdown items or Listbox items.
     * @default []
     */
    @Property([])
    public options: ItemModel[];

    /**
     * Specifies the properties of the signature indicator in the signature field.
     */
    @Property()
    public signatureIndicatorSettings: SignatureIndicatorSettingsModel;

    /**
     * Get or set the thickness of the form field.
     * @default 1
     */
    @Property(1)
    public thickness: number;

    /**
     * Get or set the border color of the form field.
     * @default '#303030'
     */
    @Property('#303030')
    public borderColor: string;

    /**
     * Allows multiline input in the text field. FALSE, by default.
     * @default false
     */
    @Property(false)
    public isMultiline: boolean;

    /**
     * Meaningful only if the MaxLength property is set and the Multiline, Password properties are false.
     * If set, the field is automatically divided into as many equally spaced position, or  combs, as the value of MaxLength, and the text is laid out into the combs.
     *
     * @default false
     */
    @Property(false)
    private insertSpaces: boolean;

    /**
     * Get the pageIndex of the form field. Default value is -1.
     * @default -1
     */
    @Property(-1)
    public pageIndex: number;

    /**
     * Get the pageNumber of the form field. Default value is 1.
     * @default 1
     */
    @Property(1)
    public pageNumber: number;

    /**
     * Get the isTransparent of the form field. Default value is false.
     * @default false
     */
    @Property(false)
    public isTransparent: boolean;

    /**
     * Get the rotateAngle of the form field. Default value is 0.
     * @default 0
     */
    @Property(0)
    public rotateAngle: number;

    /**
     * Get the selectedIndex of the form field. Default value is null.
     * @default []
     */
    @Property([])
    public selectedIndex: number[];

    /**
     * Get the zIndex of the form field. Default value is 0.
     * @default 0
     */
    @Property(0)
    public zIndex: number;

    /**
     * specifies the custom data of the form field.
     * @default null
     */
    @Property(null)
    public customData: object;

    /**
     * Specifies the action settings of the button form field.
     * @default null
     */
    @Property(null)
    public actions: ActionsSettingsModel;

    /**
     * Specifies the barcode symbology.
     * @default 'PDF417'
     */
    @Property('PDF417')
    public symbology: BarcodeSymbology;

    /**
     * Specifies the barcode module width.
     * @default 4
     */
    @Property(4)
    public xDimension: number;

    /**
     * Specifies the barcode error correction level.
     * @default 'Level5'
     */
    @Property('Level5')
    public errorCorrectionLevel: Pdf417ErrorCorrectionLevel | QRErrorCorrectionLevel;

    /**
     * Specifies the format used to generate barcode content.
     * @default 'TabDelimited'
     */
    @Property('TabDelimited')
    public valueFormat: BarcodeValueFormat;

    /**
     * Specifies the source field names used to generate barcode content.
     * @default []
     */
    @Property([])
    public fields: string[];

    /**
     * Specifies whether field names are included in the generated barcode content.
     * @default true
     */
    @Property(true)
    public includeFieldNames: boolean;

    /**
     * Specifies whether the generated data is compressed before barcode encoding.
     * @default false
     */
    @Property(false)
    public compressData: boolean;

    /**
     * Specifies the custom barcode value to be encoded when the value format is set to CustomValue.
     * @default ''
     */
    @Property('')
    public customValue: string;

    /**
     * Specifies the caption displayed with the barcode.
     * @default ''
     */
    @Property('')
    public caption: string;

}
/**
 * The `ContextMenuSettings` is used to show the context menu of PDF document.
 *
 * ```html
 * <div id="pdfViewer" style="height: 100%;width: 100%;"></div>
 * ```
 * ```ts
 *  let viewer: PdfViewer = new PdfViewer();
 *  // Change the settings of the context menu option.
 *  viewer.contextMenuSettings = {
 *      contextMenuAction: 'RightClick',
 *      contextMenuItems: [
 *          ContextMenuItem.Comment,
 *          ContextMenuItem.Copy,
 *          ContextMenuItem.Cut,
 *          ContextMenuItem.Delete,
 *          ContextMenuItem.Highlight,
 *          ContextMenuItem.Paste,
 *          ContextMenuItem.Properties,
 *          ContextMenuItem.ScaleRatio,
 *          ContextMenuItem.Strikethrough,
 *          ContextMenuItem.Underline
 *         ]
 *  };
 *  viewer.appendTo("#pdfViewer");
 * ```
 *
 */
export class ContextMenuSettings extends ChildProperty<ContextMenuSettings> {
    /**
     * Defines the context menu action.
     *
     * @default RightClick
     */
    @Property('RightClick')
    public contextMenuAction: ContextMenuAction;

    /**
     * Defines the context menu items should be visible in the PDF Viewer.
     *
     *  @default []
     */
    @Property([])
    public contextMenuItems: ContextMenuItem[];
}

/**
 * The `TextFieldSettings` is used to to show and customize the appearance of text box HTML element.
 *
 * ```html
 * <div id="pdfViewer" style="height: 100%;width: 100%;"></div>
 * ```
 * ```ts
 *  let viewer: PdfViewer = new PdfViewer();
 *  // Change the text field settings.
 *  viewer.textFieldSettings = {
 *      bounds: { x:0,y:0, width: 0, height: 0 },
 *      name: '',
 *      value: '',
 *      fontFamily: 'Courier',
 *      fontSize: 10,
 *      pageNumber: 0,
 *      fontStyle: 'None',
 *      color: 'black',
 *      borderColor: 'black',
 *      backgroundColor: 'white',
 *      alignment: 'Right',
 *      isReadOnly: false,
 *      visibility: 'visible',
 *      maxLength: 0,
 *      isRequired: false,
 *      isPrint: true,
 *      tooltip: '',
 *      thickness: 1,
 *      isMultiline: false,
 *      customData: null
 *  };
 *  viewer.appendTo("#pdfViewer");
 * ```
 *
 */
export class TextFieldSettings extends ChildProperty<TextFieldSettings> {

    /**
     * Get or set the form field bounds.
     * @default { x: 0, y: 0, width: 0, height: 0 }
     */
    @Property({ x: 0, y: 0, width: 0, height: 0 })
    public bounds: IFormFieldBound;

    /**
     * Get or set the name of the form field element.
     * @default ''
     */
    @Property('')
    public name: string;

    /**
     * Get or set the value of the form field.
     * @default ''
     */
    @Property('')
    public value: string;

    /**
     * Get or set the font family of the textbox field.
     * @default 'Helvetica'
     */
    @Property('Helvetica')
    public fontFamily: string;

    /**
     * Get or set the font size of the textbox field.
     * @default 10
     */
    @Property(10)
    public fontSize: number;

    /**
     * specifies the page number of the form field.
     * @default 0
     */
    @Property(0)
    public pageNumber: number;

    /**
     * Get or set the font Style of textbox field.
     * @default 'None'
     */
    @Property('None')
    public fontStyle: FontStyle;

    /**
     * Get or set the font color of the textbox in hexadecimal string format.
     * @default 'black'
     */
    @Property('black')
    public color: string;

    /**
     * Get or set the background color of the textbox in hexadecimal string format.
     * @default 'white'
     */
    @Property('white')
    public backgroundColor: string;

    /**
     * Get or set the alignment of the text.
     * @default 'Left'
     */
    @Property('Left')
    public alignment: TextAlignment;

    /**
     * Specifies whether the textbox field is in read-only or read-write mode. FALSE by default.
     * @default false
     */
    @Property(false)
    public isReadOnly: boolean;

    /**
     * Gets or set the visibility of the form field.
     * @default 'visible'
     */
    @Property('visible')
    public visibility: Visibility;

    /**
     * Get or set the maximum character length.
     * @default 0
     */
    @Property(0)
    public maxLength: number;

    /**
     * If it is set as true, consider as mandatory field in the PDF document. By default it is false.
     * @default false
     */
    @Property(false)
    public isRequired: boolean;

    /**
     * Get or set the boolean value to print the textbox field. TRUE by default.
     * @default false
     */
    @Property(false)
    public isPrint: boolean;

    /**
     * Get or set the text to be displayed as tooltip. By default it is empty.
     * @default ''
     */
    @Property('')
    public tooltip: string;

    /**
     * Get or set the thickness of the textbox field.
     * @default 1
     */
    @Property(1)
    public thickness: number;

    /**
     * Get or set the border color of the textbox field.
     * @default '#303030'
     */
    @Property('#303030')
    public borderColor: string;

    /**
     * Allows multiline input in the text field. FALSE, by default.
     * @default false
     */
    @Property(false)
    public isMultiline: boolean;

    /**
     * Specifies whether the field is a date/time capable field that honors
     * the format script defined on `actions.format`..
     * @default false
     */
    @Property(false)
    public isDateField: boolean;
    /**
     * Gets or sets the actions for the text field, including `format` and `keyPressed`
     * scripts such as `AFDate_Format`, `AFTime_Format`, `AFNumber_Format`, `AFPercent_Format`,
     * and `AFSpecial_Format`.
     * @default null
     */
    @Property(null)
    public actions: ActionsSettingsModel;

    /**
     * specifies the custom data of the form fields.
     * @default null
     */
    @Property(null)
    public customData: object;
}

/**
 * Defines a form field action exposed through a field's `actions` settings.
 *
 * Base type for specialized action variants such as `JavaScriptAction`.
 * Carries the action metadata consumed by form field event handlers.
 */
export class Action extends ChildProperty<Action> {
    /**
     * Gets or sets the type of the action.
     * Identifies which kind of payload the action carries.
     * @default ''
     */
    @Property('')
    public action: ActionType;
}

/**
 * Represents a script-based action for a form field.
 *
 * Extends `Action` with the `script` payload that is executed when the action fires.
 */
export class JavaScriptAction extends Action {

    /**
     * Gets or sets the type of the action.
     * Overrides the base `Action.action` default to `JavaScript`
     * @default ActionType.JavaScript
     */
    @Property(ActionType.JavaScript)
    public action: ActionType.JavaScript;

    /**
     * Gets or sets the script text to execute.
     * @default ''
     */
    @Property('')
    public script: string;
}

/**
 * Represents a GoTo action that navigates to a specified location within the PDF document.
 */
export class GoToAction extends Action {

    /**
     * Gets or sets the type of the action.
     * Overrides the base `Action.action` default to `GoTo`
     * @default ActionType.GoTo
     */
    @Property(ActionType.GoTo)
    public action: ActionType.GoTo;

    /**
     * Gets or sets the destination page number to navigate to.
     * @default 1
     */
    @Property(1)
    public destinationPageNumber: number;

    /**
     * Gets or sets the destination location within the target page.
     * @default { x: 0, y: 0 }
     */
    @Property({ x: 0, y: 0 })
    public destinationLocation: IPoint;

    /**
     * Gets or sets the zoom value applied when navigating to the destination.
     * A value of 0 retains the current zoom level.
     * @default 0
     */
    @Property(0)
    public zoomValue: number;

}

/**
 * Holds the collection of actions that can be attached to a form field.
 *
 * Maps form field events to their corresponding `Action` payloads.
 */
export class ActionsSettings extends ChildProperty<ActionsSettings> {
    /**
     * Gets or sets the calculate action for the form field.
     * Defines the script that runs to calculate the field's value.
     * @default null
     */
    @Property(null)
    public calculate: JavaScriptActionModel;

    /**
     * Gets or sets the format action for the form field.
     * Defines the script that runs to format the field's value.
     * @default null
     */
    @Property(null)
    public format: JavaScriptActionModel;

    /**
     * Gets or sets the keystroke action for the form field.
     * Defines the script that runs as the field value changes, such as `AFNumber_Keystroke`.
     * @default null
     */
    @Property(null)
    public keyPressed: JavaScriptActionModel;

    /**
     * Gets or sets the action that is executed when the button is activated.
     * @default null
     */
    @Property(null)
    public mouseUp: ActionModel;

    /**
     * Gets or sets the action that is executed when the form field receives focus.
     * @default null
     */
    @Property(null)
    public gotFocus: ActionModel;

    /**
     * Gets or sets the action that is executed when the form field loses focus.
     * @default null
     */
    @Property(null)
    public lostFocus: ActionModel;

    /**
     * Gets or sets the action that is executed when the mouse button is pressed over the form field.
     * @default null
     */
    @Property(null)
    public mouseDown: ActionModel;

    /**
     * Gets or sets the action that is executed when the pointer enters the form field area.
     * @default null
     */
    @Property(null)
    public mouseEnter: ActionModel;

    /**
     * Gets or sets the action that is executed when the pointer leaves the form field area.
     * @default null
     */
    @Property(null)
    public mouseLeave: ActionModel;
}

/**
 * Represents the settings for a button form field.
 * This class is used to configure the appearance, behavior,
 * actions, and other properties of a button form field in a PDF document.
 */
export class ButtonFieldSettings extends ChildProperty<ButtonFieldSettings> {

    /**
     * Gets or sets the bounds of the form field.
     * @default { x: 0, y: 0, width: 0, height: 0 }
     */
    @Property({ x: 0, y: 0, width: 0, height: 0 })
    public bounds: IFormFieldBound;

    /**
     * Gets or sets the name of the form field.
     * @default ''
     */
    @Property('')
    public name: string;

    /**
     * Gets or sets the caption text of the button field.
     * @default ''
     */
    @Property('')
    public value: string;

    /**
     * Gets or sets the display text of the button field.
     * @default ''
     */
    @Property('')
    public text: string;

    /**
     * Gets or sets the font family of the button field.
     * @default 'Helvetica'
     */
    @Property('Helvetica')
    public fontFamily: string;

    /**
     * Gets or sets the font size of the button field.
     * @default 10
     */
    @Property(10)
    public fontSize: number;

    /**
     * Gets or sets the page number in which the form field is placed.
     * @default 0
     */
    @Property(0)
    public pageNumber: number;

    /**
     * Gets or sets the font style of the button field.
     * @default 'None'
     */
    @Property('None')
    public fontStyle: FontStyle;

    /**
     * Gets or sets the font color of the button field.
     * @default 'black'
     */
    @Property('black')
    public color: string;

    /**
     * Gets or sets the background color of the button field.
     * @default 'white'
     */
    @Property('white')
    public backgroundColor: string;

    /**
     * Gets or sets the text alignment of the button caption.
     * @default 'Center'
     */
    @Property('Center')
    public alignment: TextAlignment;

    /**
     * Specifies whether the button field is in read-only mode. FALSE by default.
     * @default false
     */
    @Property(false)
    public isReadOnly: boolean;

    /**
     * Gets or sets the visibility of the form field.
     * @default 'visible'
     */
    @Property('visible')
    public visibility: Visibility;

    /**
     * If it is set as true, consider as mandatory field in the PDF document. By default it is false.
     * @default false
     */
    @Property(false)
    public isRequired: boolean;

    /**
     * Gets or sets the boolean value to print the button field. TRUE by default.
     * @default true
     */
    @Property(true)
    public isPrint: boolean;

    /**
     * Gets or sets the tooltip text of the button field. By default it is empty.
     * @default ''
     */
    @Property('')
    public tooltip: string;

    /**
     * Gets or sets the border thickness of the button field.
     * @default 1
     */
    @Property(1)
    public thickness: number;

    /**
     * Gets or sets the border color of the button field.
     * @default '#303030'
     */
    @Property('#303030')
    public borderColor: string;

    /**
     * Gets or sets the action settings associated with the button field.
     * @default null
     */
    @Property(null)
    public actions: ActionsSettingsModel;

    /**
     * Gets or sets the custom data associated with the form field.
     * @default null
     */
    @Property(null)
    public customData: object;
}

/**
 * The `PasswordFieldSettings` is used to to show and customize the appearance of password input HTML element.
 *
 * ```html
 * <div id="pdfViewer" style="height: 100%;width: 100%;"></div>
 * ```
 * ```ts
 *  let viewer: PdfViewer = new PdfViewer();
 *  // Change the password field settings.
 *  viewer.passwordFieldSettings = {
 *      bounds: { x:0,y:0, width: 0, height: 0 },
 *      name: '',
 *      value: '',
 *      pageNumber: 0,
 *      fontFamily: 'Courier',
 *      fontSize: 10,
 *      fontStyle: 'None',
 *      color: 'black',
 *      borderColor: 'black',
 *      backgroundColor: 'white',
 *      alignment: 'Right',
 *      isReadOnly: false,
 *      visibility: 'visible',
 *      maxLength: 0,
 *      isRequired: false,
 *      isPrint: true,
 *      tooltip: '',
 *      thickness: 1,
 *      customData: null
 *  };
 *  viewer.appendTo("#pdfViewer");
 * ```
 *
 */
export class PasswordFieldSettings extends ChildProperty<PasswordFieldSettings> {

    /**
     * Get or set the form field bounds.
     * @default { x: 0, y: 0, width: 0, height: 0 }
     */
    @Property({ x: 0, y: 0, width: 0, height: 0 })
    public bounds: IFormFieldBound;

    /**
     * Get or set the name of the form field element.
     * @default ''
     */
    @Property('')
    public name: string;

    /**
     * Get or set the value of the form field.
     * @default ''
     */
    @Property('')
    public value: string;

    /**
     * specifies the page number of the form field.
     * @default 0
     */
    @Property(0)
    public pageNumber: number;

    /**
     * Get or set the font family of the password field.
     * @default 'Helvetica'
     */
    @Property('Helvetica')
    public fontFamily: string;

    /**
     * Get or set the font size of the password field.
     * @default 10
     */
    @Property(10)
    public fontSize: number;

    /**
     * Get or set the font Style of password field.
     * @default 'None'
     */
    @Property('None')
    public fontStyle: FontStyle;

    /**
     * Get or set the font color of the password field in hexadecimal string format.
     * @default 'black'
     */
    @Property('black')
    public color: string;

    /**
     * Get or set the background color of the password field in hexadecimal string format.
     * @default 'white'
     */
    @Property('white')
    public backgroundColor: string;

    /**
     * Get or set the alignment of the text.
     * @default 'Left'
     */
    @Property('Left')
    public alignment: TextAlignment;

    /**
     * Specifies whether the password field is in read-only or read-write mode. FALSE by default.
     * @default false
     */
    @Property(false)
    public isReadOnly: boolean;

    /**
     * Gets or set the visibility of the form field.
     * @default 'visible'
     */
    @Property('visible')
    public visibility: Visibility;

    /**
     * Get or set the maximum character length.
     * @default 0
     */
    @Property(0)
    public maxLength: number;

    /**
     * If it is set as true, consider as mandatory field in the PDF document. By default it is false.
     * @default false
     */
    @Property(false)
    public isRequired: boolean;

    /**
     * Get or set the boolean value to print the password field. TRUE by default.
     * @default false
     */
    @Property(false)
    public isPrint: boolean;

    /**
     * Get or set the text to be displayed as tooltip. By default it is empty.
     * @default ''
     */
    @Property('')
    public tooltip: string;

    /**
     * Get or set the thickness of the password field.
     * @default 1
     */
    @Property(1)
    public thickness: number;

    /**
     * Get or set the border color of the password field.
     * @default '#303030'
     */
    @Property('#303030')
    public borderColor: string;

    /**
     * specifies the custom data of the form fields.
     * @default null
     */
    @Property(null)
    public customData: object;
}

/**
 * The `CheckBoxFieldSettings` is used to to show and customize the appearance of check box element.
 *
 * ```html
 * <div id="pdfViewer" style="height: 100%;width: 100%;"></div>
 * ```
 * ```ts
 *  let viewer: PdfViewer = new PdfViewer();
 *  // Change the check box field settings.
 *  viewer.checkBoxFieldSettings = {
 *      bounds: { x:0,y:0, width: 0, height: 0 },
 *      name: '',
 *      value: '',
 *      isChecked: true,
 *      pageNumber: 0,
 *      backgroundColor: 'white',
 *      isReadOnly: false,
 *      visibility: 'visible',
 *      isPrint: true,
 *      tooltip: '',
 *      isRequired: false,
 *      thickness: 5,
 *      borderColor: 'black',
 *      customData: null
 *  };
 *  viewer.appendTo("#pdfViewer");
 * ```
 *
 */
export class CheckBoxFieldSettings extends ChildProperty<CheckBoxFieldSettings> {

    /**
     * Get or set the form field bounds.
     * @default { x: 0, y: 0, width: 0, height: 0 }
     */
    @Property({ x: 0, y: 0, width: 0, height: 0 })
    public bounds: IFormFieldBound;

    /**
     * Get or set the name of the check box.
     * @default ''
     */
    @Property('')
    public name: string;

    /**
     * Get or set the value of the check box.
     * @default ''
     */
    @Property('')
    public value: string;

    /**
     * Specifies whether the check box is in checked state or not.
     * @default false
     */
    @Property(false)
    public isChecked: boolean;

    /**
     * Get or set the background color of the check box in hexadecimal string format.
     * @default 'white'
     */
    @Property('white')
    public backgroundColor: string;

    /**
     * Specifies whether the check box field is in read-only or read-write mode. FALSE by default.
     * @default false
     */
    @Property(false)
    public isReadOnly: boolean;

    /**
     * Gets or set the visibility of the form field.
     * @default 'visible'
     */
    @Property('visible')
    public visibility: Visibility;

    /**
     * Get or set the boolean value to print the check box field. TRUE by default.
     * @default false
     */
    @Property(false)
    public isPrint: boolean;

    /**
     * specifies the page number of the form field.
     * @default 0
     */
    @Property(0)
    public pageNumber: number;

    /**
     * Get or set the text to be displayed as tooltip. By default it is empty.
     * @default ''
     */
    @Property('')
    public tooltip: string;

    /**
     * If it is set as true, consider as mandatory field in the PDF document. By default it is false.
     * @default false
     */
    @Property(false)
    public isRequired: boolean;

    /**
     * Get or set the thickness of the check box field.
     * @default 1
     */
    @Property(1)
    public thickness: number;

    /**
     * Get or set the border color of the check box field.
     * @default '#303030'
     */
    @Property('#303030')
    public borderColor: string;

    /**
     * specifies the custom data of the form fields.
     * @default null
     */
    @Property(null)
    public customData: object;
}

/**
 * The `RadioButtonFieldSettings` is used to to show and customize the appearance of radio button element.
 *
 * ```html
 * <div id="pdfViewer" style="height: 100%;width: 100%;"></div>
 * ```
 * ```ts
 *  let viewer: PdfViewer = new PdfViewer();
 *  // Change the radio button field settings.
 *  viewer.radioButtonFieldSettings = {
 *      bounds: { x:0,y:0, width: 0, height: 0 },
 *      name: '',
 *      value: '',
 *      pageNumber: 0,
 *      isSelected: false,
 *      backgroundColor: 'white',
 *      isReadOnly: false,
 *      visibility: 'visible',
 *      isPrint: true,
 *      tooltip: '',
 *      isRequired: false,
 *      thickness: 1,
 *      borderColor: 'black',
 *      customData: null
 *  };
 *  viewer.appendTo("#pdfViewer");
 * ```
 *
 */
export class RadioButtonFieldSettings extends ChildProperty<RadioButtonFieldSettings> {

    /**
     * Get or set the form field bounds.
     * @default { x: 0, y: 0, width: 0, height: 0 }
     */
    @Property({ x: 0, y: 0, width: 0, height: 0 })
    public bounds: IFormFieldBound;

    /**
     * Get or set the name of the form field element.
     * @default ''
     */
    @Property('')
    public name: string;

    /**
     * Get or set the value of the form field element.
     * @default ''
     */
    @Property('')
    public value: string;

    /**
     * Specifies whether the radio button is in selected state or not.
     * @default false
     */
    @Property(false)
    public isSelected: boolean;

    /**
     * Get or set the background color of the radio button in hexadecimal string format.
     * @default 'white'
     */
    @Property('white')
    public backgroundColor: string;

    /**
     * Specifies whether the radio button field is in read-only or read-write mode. FALSE by default.
     * @default false
     */
    @Property(false)
    public isReadOnly: boolean;

    /**
     * If it is set as true, consider as mandatory field in the PDF document. By default it is false.
     * @default false
     */
    @Property(false)
    public isRequired: boolean;

    /**
     * specifies the page number of the form field.
     * @default 0
     */
    @Property(0)
    public pageNumber: number;

    /**
     * Gets or set the visibility of the form field.
     * @default 'visible'
     */
    @Property('visible')
    public visibility: Visibility;

    /**
     * Get or set the boolean value to print the radio button field. TRUE by default.
     * @default false
     */
    @Property(false)
    public isPrint: boolean;

    /**
     * Get or set the text to be displayed as tooltip. By default it is empty.
     * @default ''
     */
    @Property('')
    public tooltip: string;

    /**
     * Get or set the thickness of the radio button field.
     * @default 1
     */
    @Property(1)
    public thickness: number;

    /**
     * Get or set the border color of the radio button field.
     * @default '#303030'
     */
    @Property('#303030')
    public borderColor: string;

    /**
     * specifies the custom data of the form fields.
     * @default null
     */
    @Property(null)
    public customData: object;
}

/**
 * The `DropdownFieldSettings` is used to to show and customize the appearance of drop down element.
 *
 * ```html
 * <div id="pdfViewer" style="height: 100%;width: 100%;"></div>
 * ```
 * ```ts
 *  let viewer: PdfViewer = new PdfViewer();
 *  // Change the drop down field settings.
 *  viewer.DropdownFieldSettings = {
 *      bounds: { x:0,y:0, width: 0, height: 0 },
 *      name: '',
 *      value: '',
 *      fontFamily: 'Helvetica',
 *      fontSize: 10,
 *      pageNumber: 0,
 *      fontStyle: 'None',
 *      color: 'black',
 *      backgroundColor: 'white',
 *      alignment: 'Left',
 *      isReadOnly: true,
 *      visibility: 'visible',
 *      isPrint: true,
 *      tooltip: '',
 *      isRequired: false,
 *      options: '',
 *      thickness: 5,
 *      borderColor: '303030',
 *      customData: null
 *  };
 *  viewer.appendTo("#pdfViewer");
 * ```
 *
 */
export class DropdownFieldSettings extends ChildProperty<DropdownFieldSettings> {

    /**
     * Get or set the form field bounds.
     * @default { x: 0, y: 0, width: 0, height: 0 }
     */
    @Property({ x: 0, y: 0, width: 0, height: 0 })
    public bounds: IFormFieldBound;

    /**
     * Get or set the name of the dropdown.
     * @default ''
     */
    @Property('')
    public name: string;

    /**
     * Get or set the value of the form field.
     * @default ''
     */
    @Property('')
    public value: string;

    /**
     * Get or set the font family of the dropdown field.
     * @default 'Helvetica'
     */
    @Property('Helvetica')
    public fontFamily: string;

    /**
     * Get or set the font size of the dropdown field.
     * @default 10
     */
    @Property(10)
    public fontSize: number;

    /**
     * specifies the page number of the form field.
     * @default 0
     */
    @Property(0)
    public pageNumber: number;

    /**
     * Get or set the font style of dropdown field.
     * @default 'None'
     */
    @Property('None')
    public fontStyle: FontStyle;

    /**
     * Get or set the font color of the dropdown in hexadecimal string format..
     * @default 'black'
     */
    @Property('black')
    public color: string;

    /**
     * Get or set the background color of the dropdown in hexadecimal string format.
     * @default 'white'
     */
    @Property('white')
    public backgroundColor: string;

    /**
     * Get or set the alignment of the text.
     * @default 'Left'
     */
    @Property('Left')
    public alignment: TextAlignment;

    /**
     * Specifies whether the dropdown field is in read-only or read-write mode. FALSE by default.
     * @default false
     */
    @Property(false)
    public isReadOnly: boolean;

    /**
     * Gets or set the visibility of the form field.
     * @default 'visible'
     */
    @Property('visible')
    public visibility: Visibility;

    /**
     * If it is set as true, consider as mandatory field in the PDF document. By default it is false.
     * @default false
     */
    @Property(false)
    public isRequired: boolean;

    /**
     * Get or set the boolean value to print the dropdown field. TRUE by default.
     * @default false
     */
    @Property(false)
    public isPrint: boolean;

    /**
     * Get or set the text to be displayed as tooltip. By default it is empty.
     * @default ''
     */
    @Property('')
    public tooltip: string;

    /**
     * Get or set the dropdown items.
     * @default []
     */
    @Property([])
    public options: ItemModel[];

    /**
     * Get or set the thickness of the drop down field.
     * @default 1
     */
    @Property(1)
    public thickness: number;

    /**
     * Get or set the border color of the drop down field.
     * @default '#303030'
     */
    @Property('#303030')
    public borderColor: string;

    /**
     * specifies the custom data of the form fields.
     * @default null
     */
    @Property(null)
    public customData: object;

    /**
     * Gets or sets the actions for the dropdown field, including the `format` and `keyPressed`
     * scripts such as `AFNumber_Format`, `AFPercent_Format`, `AFSpecial_Format`, `AFDate_FormatEx`
     * and `AFTime_Format`. The format changes how the selected item is displayed. The option value is not changed.
     * @default null
     */
    @Property(null)
    public actions: ActionsSettingsModel;
}

/**
 * The `ListBoxFieldSettings` is used to to show and customize the appearance of list box element.
 *
 * ```html
 * <div id="pdfViewer" style="height: 100%;width: 100%;"></div>
 * ```
 * ```ts
 *  let viewer: PdfViewer = new PdfViewer();
 *  // Change the list box field settings.
 *  viewer.listBoxFieldSettings = {
 *      bounds: { x:0,y:0, width: 0, height: 0 },
 *      name: '',
 *      value: '',
 *      fontFamily: 'Courier',
 *      fontSize: 5,
 *      pageNumber: 0,
 *      fontStyle: 'None',
 *      color: 'black',
 *      backgroundColor: 'white',
 *      alignment: 'Right',
 *      isReadOnly: false,
 *      visibility: 'visible',
 *      isRequired: false,
 *      isPrint: false,
 *      tooltip: '',
 *      options: [],
 *      thickness: 1,
 *      borderColor: 'black'
 *  };
 *  viewer.appendTo("#pdfViewer");
 * ```
 *
 */
export class ListBoxFieldSettings extends ChildProperty<ListBoxFieldSettings> {

    /**
     * Get or set the form field bounds.
     * @default { x: 0, y: 0, width: 0, height: 0 }
     */
    @Property({ x: 0, y: 0, width: 0, height: 0 })
    public bounds: IFormFieldBound;

    /**
     * Get or set the name of the form field element.
     * @default ''
     */
    @Property('')
    public name: string;

    /**
     * Get or set the value of the form field.
     * @default ''
     */
    @Property('')
    public value: string;

    /**
     * Get or set the font family of the listbox field.
     * @default 'Helvetica'
     */
    @Property('Helvetica')
    public fontFamily: string;

    /**
     * Get or set the font size of the listbox field.
     * @default 10
     */
    @Property(10)
    public fontSize: number;

    /**
     * specifies the page number of the form field.
     * @default 0
     */
    @Property(0)
    public pageNumber: number;

    /**
     * Get or set the font Style of listbox field.
     * @default 'None'
     */
    @Property('None')
    public fontStyle: FontStyle;

    /**
     * Get or set the font color of the listbox in hexadecimal string format.
     * @default 'black'
     */
    @Property('black')
    public color: string;

    /**
     * Get or set the background color of the listbox in hexadecimal string format.
     * @default 'white'
     */
    @Property('white')
    public backgroundColor: string;

    /**
     * Get or set the alignment of the text.
     * @default 'Left'
     */
    @Property('Left')
    public alignment: TextAlignment;

    /**
     * Specifies whether the listbox field is in read-only or read-write mode. FALSE by default.
     * @default false
     */
    @Property(false)
    public isReadOnly: boolean;

    /**
     * Gets or set the visibility of the form field.
     * @default 'visible'
     */
    @Property('visible')
    public visibility: Visibility;

    /**
     * If it is set as true, consider as mandatory field in the PDF document. By default it is false.
     * @default false
     */
    @Property(false)
    public isRequired: boolean;

    /**
     * Get or set the boolean value to print the listbox field. TRUE by default.
     * @default false
     */
    @Property(false)
    public isPrint: boolean;

    /**
     * Get or set the text to be displayed as tool tip. By default it is empty.
     * @default ''
     */
    @Property('')
    public tooltip: string;

    /**
     * Get or set the listbox items.
     * @default []
     */
    @Property([])
    public options: ItemModel[];

    /**
     * Get or set the thickness of the list box field.
     * @default 1
     */
    @Property(1)
    public thickness: number;

    /**
     * Get or set the border color of the list box field.
     * @default '#303030'
     */
    @Property('#303030')
    public borderColor: string;
}

/**
 * The `BarcodeFieldSettings` is used to show and customize the appearance of the barcode form field element.
 *
 * ```html
 * <div id="pdfViewer" style="height: 100%;width: 100%;"></div>
 * ```
 * ```ts
 *  let viewer: PdfViewer = new PdfViewer();
 *  // Change the barcode field settings.
 *  viewer.barcodeFieldSettings = {
 *      bounds: { x: 0, y: 0, width: 0, height: 0 },
 *      name: '',
 *      pageNumber: 0,
 *      tooltip: '',
 *      symbology: 'PDF417',
 *      xDimension: 4,
 *      errorCorrectionLevel: 'Level5',
 *      valueFormat: 'TabDelimited',
 *      fields: [],
 *      includeFieldNames: true,
 *      compressData: false,
 *      customValue: '',
 *      caption: ''
 *  };
 *  viewer.appendTo("#pdfViewer");
 * ```
 *
 */
export class BarcodeFieldSettings extends ChildProperty<BarcodeFieldSettings> {

    /**
     * Defines the bounds of the barcode form field.
     * Specifies the X and Y coordinates along with width and height.
     * @default { x: 0, y: 0, width: 0, height: 0 }
     */
    @Property({ x: 0, y: 0, width: 0, height: 0 })
    public bounds: IFormFieldBound;

    /**
     * Defines the unique name of the barcode form field.
     * @default ''
     */
    @Property('')
    public name: string;

    /**
     * Defines the page number on which the barcode form field is rendered.
     * @default 0
     */
    @Property(0)
    public pageNumber: number;

    /**
     * Defines the tooltip text displayed when hovering over the barcode form field.
     * @default ''
     */
    @Property('')
    public tooltip: string;

    /**
     * Gets or sets the barcode symbology.
     *
     * Supported values:
     * - PDF417
     * - QRCode
     * - DataMatrix
     *
     * @default 'PDF417'
     */
    @Property('PDF417')
    public symbology: BarcodeSymbology;

    /**
     * Gets or sets the barcode module width.
     * @default 4
     */
    @Property(4)
    public xDimension: number;

    /**
     * Gets or sets the barcode error correction level.
     *
     * PDF417:
     * - Level0 to Level8
     *
     * QRCode:
     * - Low
     * - Medium
     * - Quartile
     * - High
     *
     * DataMatrix does not use this setting.
     *
     * @default 'Level5'
     */
    @Property('Level5')
    public errorCorrectionLevel: Pdf417ErrorCorrectionLevel | QRErrorCorrectionLevel;

    /**
     * Specifies the format used to generate barcode content.
     * @default 'TabDelimited'
     */
    @Property('TabDelimited')
    public valueFormat: BarcodeValueFormat;

    /**
     * Gets or sets the source field names used
     * to generate barcode content.
     * @default []
     */
    @Property([])
    public fields: string[];

    /**
     * Gets or sets whether field names are included
     * in the generated barcode content.
     * @default true
     */
    @Property(true)
    public includeFieldNames: boolean;

    /**
     * Gets or sets whether generated data
     * should be compressed before encoding.
     * @default false
     */
    @Property(false)
    public compressData: boolean;

    /**
     * Gets or sets the custom barcode value. This value is encoded directly into the barcode when valueFormat is set to CustomValue.
     * @default ''
     */
    @Property('')
    public customValue: string;

    /**
     * Gets or sets the caption displayed with the barcode.
     * @default ''
     */
    @Property('')
    public caption: string;

    /**
     * Gets or sets the custom data associated with the form field.
     * @default null
     */
    @Property(null)
    public customData: object;
}

export class Item extends ChildProperty<Item> {
    /**
     * Get or set the name.
     * @default ''
     */
    @Property('')
    public itemName: string;

    /**
     * Get or set the value.
     * @default ''
     */
    @Property('')
    public itemValue: string;
}

/**
 * Defines the combination of keys and modifier keys.
 */
export class KeyGesture extends ChildProperty<KeyGesture> {
    /**
     * Defines a collection of keys commonly used in Pdf-related operations.
     * * none - no key
     * * N0 = The 0 key
     * * N1 = The 1 key
     * * N2 = The 2 key
     * * N3 = The 3 key
     * * N4 = The 4 key
     * * N5 = The 5 key
     * * N6 = The 6 key
     * * N7 = The 7 key
     * * N8 = The 8 key
     * * N9 = The 9 key
     * * Number0 = The 0 in number pad key
     * * Number1 = The 1 in number pad key
     * * Number2 = The 2 in number pad key
     * * Number3 = The 3 in number pad key
     * * Number4 = The 4 in number pad key
     * * Number5 = The 5 in number pad key
     * * Number6 = The 6 in number pad key
     * * Number7 = The 7 in number pad key
     * * Number8 = The 8 in number pad key
     * * Number9 = The 9 in number pad key
     * * BackSpace = The BackSpace key
     * * F1 = The f1 key
     * * F2 = The f2 key
     * * F3 = The f3 key
     * * F4 = The f4 key
     * * F5 = The f5 key
     * * F6 = The f6 key
     * * F7 = The f7 key
     * * F8 = The f8 key
     * * F9 = The f9 key
     * * F10 = The f10 key
     * * F11 = The f11 key
     * * F12 = The f12 key
     * * A = The a key
     * * B = The b key
     * * C = The c key
     * * D = The d key
     * * E = The e key
     * * F = The f key
     * * G = The g key
     * * H = The h key
     * * I = The i key
     * * J = The j key
     * * K = The k key
     * * L = The l key
     * * M = The m key
     * * N = The n key
     * * O = The o key
     * * P = The p key
     * * Q = The q key
     * * R = The r key
     * * S = The s key
     * * T = The t key
     * * U = The u key
     * * V = The v key
     * * W = The w key
     * * X = The x key
     * * Y = The y key
     * * Z = The z key
     * * Left = The left key
     * * Right = The right key
     * * Top = The top key
     * * Bottom = The bottom key
     * * Escape = The Escape key
     * * Tab = The tab key
     * * Delete = The delete key
     * * Enter = The enter key
     * * The Space key
     * * The page up key
     * * The page down key
     * * The end key
     * * The home key
     * * The Minus key
     * * The Plus key
     * * The Star key
     *
     * @aspDefaultValueIgnore
     * @aspNumberEnum
     * @default undefined
     */
    @Property()
    public pdfKeys: PdfKeys;
    /**
     * Specifies a combination of key modifiers, on recognition of which the command will be executed.
     * * None - no modifiers are pressed
     * * Control - ctrl key
     * * Meta - meta key im mac
     * * Alt - alt key
     * * Shift - shift key
     *
     * @aspDefaultValueIgnore
     * @aspNumberEnum
     * @default undefined
     */
    @Property()
    public modifierKeys: ModifierKeys;
}

/**
 * Defines a command and a key gesture to define when the command should be executed.
 */
export class KeyboardCommand extends ChildProperty<KeyboardCommand> {

    /**
     * Defines the name of the command.
     *
     * @default ''
     */
    @Property('')
    public name: string;

    /**
     * Defines a combination of keys and key modifiers, on recognition of which the command will be executed.
     *
     * ```html
     * <div id='pdfViewer'></div>
     * ```
     * ```typescript
     * let pdfViewer: PdfViewer = new PdfViewer({
     * ...
     * commandManager:{
     * commands:[{
     * name:'customCopy',
     * gesture:{
     * key:Keys.G, keyModifiers:KeyModifiers.Shift | KeyModifiers.Alt
     * }
     * }]
     * },
     * ...
     * });
     * pdfViewer.appendTo('#pdfViewer');
     * ```
     *
     * @default {}
     */
    @Complex<KeyGestureModel>({}, KeyGesture)
    public gesture: KeyGestureModel;
}

/**
 * Defines the collection of commands and the corresponding key gestures.
 *```html
 * <div id="pdfViewer" style="height: 100%;width: 100%;"></div>
 * ```
 * ```ts
 * let viewer: PdfViewer = new PdfViewer();
 * viewer.commandManager = {
 *      keyboardCommand: [{
 *          name: 'customCopy',
 *          gesture: {
 *              pdfKeys: PdfKeys.G,
 *              modifierKeys: ModifierKeys.Shift | ModifierKeys.Alt
 *          }
 *       },
 *       {
 *          name: 'customPaste',
 *          gesture: {
 *              pdfKeys: PdfKeys.H,
 *              modifierKeys: ModifierKeys.Shift | ModifierKeys.Alt
 *          }
 *      }]
 * };
 * viewer.appendTo("#pdfViewer");
 * ```
 */
export class CommandManager extends ChildProperty<CommandManager> {
    /**
     * Defines the multiple command names with the corresponding command objects.
     *
     * @default []
     */
    @Collection<KeyboardCommandModel>([], KeyboardCommand)
    public keyboardCommand: KeyboardCommandModel[];
}

/**
 * The `PageOrganizerSettings` is allows pages to be deleted, inserted and rotated in the PDF viewer.
 *
 * ```html
 * <div id="pdfViewer" style="height: 100%;width: 100%;"></div>
 * ```
 * ```ts
 *  let viewer: PdfViewer = new PdfViewer();
 *  // Change the page organizer settings.
 *  viewer.pageOrganizerSettings = {
 *           canDelete: true,
 *           canInsert: true,
 *           canRotate: true,
 *           canCopy: true,
 *           canRearrange: true,
 *           canImport: true,
 *           imageZoom: 1,
 *           showImageZoomingSlider: false,
 *           imageZoomMin: 1,
 *           imageZoomMax: 5
 *   };
 *  viewer.appendTo("#pdfViewer");
 * ```
 *
 */
export class PageOrganizerSettings extends ChildProperty<PageOrganizerSettings> {

    /**
     * Specifies whether the pages can be deleted.
     * @default true
     */
    @Property(true)
    public canDelete: boolean;

    /**
     * Specifies whether the pages can be inserted.
     * @default true
     */
    @Property(true)
    public canInsert: boolean;

    /**
     * Specifies whether the pages can be rotated.
     * @default true
     */
    @Property(true)
    public canRotate: boolean;

    /**
     * Specifies whether the pages can be copied.
     * @default true
     */
    @Property(true)
    public canCopy: boolean;

    /**
     * Specifies whether the pages can be rearranged.
     * @default true
     */
    @Property(true)
    public canRearrange: boolean;

    /**
     * Specifies whether the other PDF document can be imported.
     * @default true
     */
    @Property(true)
    public canImport: boolean;

    /**
     * Controls visibility of the zooming slider UI in the page organizer.
     * When enabled, a slider is shown to zoom in / out the page thumbnails
     * @default false
     */
    @Property(false)
    public showImageZoomingSlider: boolean;

    /**
     * Minimum value for the image zoom scale in the page organizer view.
     * @default 1
     */
    @Property(1)
    public imageZoomMin: number;

    /**
     * Maximum value for the image zoom scale in the page organizer view.
     * @default 5
     */
    @Property(5)
    public imageZoomMax: number;

    /**
     * Current zoom scale of the images in the page organizer view.
     * @default 1
     */
    @Property(1)
    public imageZoom: number;

    /**
     * Get or set a boolean value to show or hide the pages extract option in the page organizer dialog. TRUE by default.
     * The showExtractPagesOption API for the Extract Pages feature will be available only when the PDF Viewer is operating in Standalone Mode.
     * @default true
     */
    @Property(true)
    public showExtractPagesOption: boolean;

    /**
     * Specifies whether the pages can be extracted.
     * The canExtractPages API for the Extract Pages feature will be available only when the PDF Viewer is operating in Standalone Mode.
     * @default true
     */
    @Property(true)
    public canExtractPages: boolean;

}

/**
 * Specifies the properties of the text search result bounds.
 */
export interface IPdfRectBounds {

    /**
     * Returns the x position of the rectangle.
     */
    x: number;

    /**
     * Returns the y position of the rectangle.
     */
    y: number;

    /**
     * Returns the rectangle width.
     */
    width: number;

    /**
     * Returns the rectangle height.
     */
    height: number
}

/**
 * @hidden
 * Represents the complete state structure for storing annotation-related data.
 */
export interface StoreAnnotationState {
    /**
     * Stores the z-index ordering of annotations to manage rendering layers.
     */
    zIndexTable: ZOrderPageTable[],
    /**
     * Holds the collection of all annotations present in the document.
     */
    annotationCollection: IAnnotationItem[],
    /**
     * Holds the collection of all signature annotations present in the document.
     */
    signatureCollection: PdfSignAnnotation[],
    /**
     * Holds the collection of documentAnnotationCollections.
     */
    documentAnnotationCollections: IAnnotationCollection[],
    /**
     * Holds the collection of annotationsCollection.
     */
    annotationsCollection: Map<string, IPageAnnotations[]>,
    /**
     * Holds the collection of annotationComments.
     */
    annotationComments: any,
    /**
     * Holds the collection of importedAnnotation.
     */
    importedAnnotation: any,
    /**
     * Holds the collection of isImportedAnnotation.
     */
    isImportedAnnotation: boolean,
}

/**
 * @hidden
 * Represents the complete state structure for storing formField-related data.
 */
export interface StoreFormFieldState {
    /**
     * Holds the collection of all form fields present in the document.
     */
    formFieldCollection: PdfFormFieldBaseModel[],
    /**
     * Holds the collection of formFieldCollections
     */
    formFieldCollections: FormFieldModel[],
    /**
     * Holds the collection of formFieldValues
     */
    formFieldCollectionBase: IFormFieldCollection[]
    /**
     * Holds the session data of form designer
     */
    designerSessionData: string
}

/**
 * Represents a semantic text difference annotation generated during a PDF text comparison operation.
 *
 * Each annotation contains metadata describing the detected difference and an associated `HighlightSettings` object.
 */
export interface ITextDiffAnnotation {
    /**
     * Specifies the unique identifier assigned to the text difference.
     *
     * Related modifications across compared documents may share the same
     * identifier to establish a logical relationship.
     */
    textDiffId: number;
    /**
     * Specifies the type of detected text difference.
     *
     * Possible values include:
     * - `Added`
     * - `Deleted`
     * - `Modified`
     */
    textDiffType: TextDiffType;
    /**
     * Specifies the text content associated with the detected difference.
     */
    textDiffData: string;
    /**
     * Specifies the highlight annotation settings corresponding to the
     * detected difference.
     */
    annotation: HighlightSettings;
}

/**
 * Represents all semantic text difference annotations available on a single PDF page.
 *
 * This interface groups comparison annotations by page, enabling efficient
 * navigation and processing of comparison results.
 */
export interface IPageTextDiffAnnotations {
    /**
     * Specifies the zero-based page number containing the detected differences.
     */
    pageNumber: number;
    /**
     * Specifies the collection of text difference annotations present on the page.
     */
    differenceAnnotations: ITextDiffAnnotation[];
}

/**
 * Represents the structured result returned by the `semanticTextCompare()` method.
 *
 * The result contains all detected text differences organized by document and page.
 */
export interface SemanticTextCompareResult {
    /**
     * Contains all detected difference annotations from the original
     * document, organized by page.
     */
    originalDocumentAnnotations: IPageTextDiffAnnotations[];
    /**
     * Contains all detected difference annotations from the modified
     * document, organized by page.
     */
    modifiedDocumentAnnotations: IPageTextDiffAnnotations[];
    /**
     * Specifies the total number of unique text differences detected during
     * the comparison operation.
     */
    totalTextDiffCount: number;
}


/**
 * The `SearchResult` provides the page index along with an array of bounds that indicate the locations of the search text identified on that page.
 */
export class SearchResult extends ChildProperty<SearchResult> {

    /**
     * Returns the page index of the search text.
     * @default 0
     */
    @Property(0)
    public pageIndex: number;

    /**
     * Returns the bounds of the search text.
     * @default []
     */
    @Property([])
    public bounds: IPdfRectBounds[];
}

/**
 * Represents the PDF viewer component.
 * ```html
 * <div id="pdfViewer"></div>
 * <script>
 *  var pdfViewerObj = new PdfViewer();
 *  pdfViewerObj.appendTo("#pdfViewer");
 * </script>
 * ```
 */

@NotifyPropertyChanges
export class PdfViewer extends Component<HTMLElement> implements INotifyPropertyChanged {

    /**
     * Defines the service url of the PdfViewer control.
     *
     * {% codeBlock src='pdfviewer/serviceUrl/index.md' %}{% endcodeBlock %}
     *
     * @default ''
     */
    @Property()
    public serviceUrl: string;

    /**
     * gets the page count of the document loaded in the PdfViewer control.
     *
     * {% codeBlock src='pdfviewer/pageCount/index.md' %}{% endcodeBlock %}
     *
     * @default 0
     */
    @Property(0)
    public pageCount: number;

    /**
     *Specifies the document printing quality. The default printing quality is set to 1.0. This limit varies from 0.5 to 5.0. If an invalid value is specified, the default value of 1.0 will be used. For documents with smaller page dimensions, a higher print quality is recommended.
     *
     *{% codeBlock src='pdfviewer/printScaleFactor/index.md' %}{% endcodeBlock %}
     *
     * @default 1.0
     */
    @Property(1)
    public printScaleFactor: number;

    /**
     * Get File byte array of the PDF document.
     *
     * @private
     */
    public fileByteArray: Uint8Array;

    /**
     * @private
     * Uploaded File byte array of the PDF document.
     */
    public uploadedFileByteArray: Uint8Array;

    /**
     * Checks whether the PDF document is edited.
     *
     * {% codeBlock src='pdfviewer/isDocumentEdited/index.md' %}{% endcodeBlock %}
     *
     * @asptype bool
     * @blazorType bool
     */
    @Property(false)
    public isDocumentEdited: boolean;

    /**
     * Returns the current page number of the document displayed in the PdfViewer control.
     *
     * {% codeBlock src='pdfviewer/currentPageNumber/index.md' %}{% endcodeBlock %}
     *
     * @default 0
     */
    @Property(0)
    public currentPageNumber: number;

    /**
     * Sets the PDF document path for initial loading.
     *
     * {% codeBlock src='pdfviewer/documentPath/index.md' %}{% endcodeBlock %}
     *
     * @default ''
     */
    @Property()
    public documentPath: string;

    /**
     * Returns the current zoom percentage of the PdfViewer control.
     *
     * @asptype int
     * @blazorType int
     * @returns {number} - number
     */
    public get zoomPercentage(): number {
        return this.magnificationModule.zoomFactor * 100;
    }

    private _annotations: IAnnotationItem[] = [];

    /**
     * @deprecated - This API is obsolete. Use `annotations` instead.
     */
    public get annotationCollection(): any[] {
        return this._annotations;
    }

    public set annotationCollection(value: any[]) {
        this._annotations = value as IAnnotationItem[];
    }

    /**
     * Get the Loaded document annotation Collections in the PdfViewer control.
     *
     * {% codeBlock src='pdfviewer/annotationCollection/index.md' %}{% endcodeBlock %}
     */
    public get annotations(): PdfAnnotationItem[] {
        return this._annotations;
    }

    public set annotations(value: PdfAnnotationItem[]) {
        this._annotations = value;
    }

    /**
     * Get the Loaded document formField Collections in the PdfViewer control.
     *
     * @private
     */
    public formFieldCollection: PdfFormFieldBaseModel[];

    /**
     * Checks if the form fields are loaded for the document in the PdfViewer control.
     *
     * @private
     */
    public isFormFieldsLoaded: boolean = false;

    private _signatures: PdfSignAnnotation[] = [];

    /**
     * Get the Loaded document signature Collections in the PdfViewer control.
     *
     * {% codeBlock src='pdfviewer/signatureCollection/index.md' %}{% endcodeBlock %}
     * @deprecated - This API is obsolete. Use `signatures` instead.
     */
    public get signatureCollection(): any[] {
        return this._signatures;
    }

    public set signatureCollection(value: any[]) {
        this._signatures = value as PdfSignAnnotation[];
    }

    /**
     * Get the Loaded document signature Collections in the PdfViewer control.
     *
     * {% codeBlock src='pdfviewer/signatureCollection/index.md' %}{% endcodeBlock %}
     */
    public get signatures(): PdfSignAnnotation[] {
        return this._signatures;
    }

    public set signatures(value: PdfSignAnnotation[]) {
        this._signatures = value;
    }

    /**
     * Gets or sets the document name loaded in the PdfViewer control.
     *
     * {% codeBlock src='pdfviewer/fileName/index.md' %}{% endcodeBlock %}
     *
     */
    public fileName: string = null;

    /**
     * Gets or sets the export annotations JSON file name in the PdfViewer control.
     *
     * {% codeBlock src='pdfviewer/exportAnnotationFileName/index.md' %}{% endcodeBlock %}
     *
     * @default null
     */
    @Property(null)
    public exportAnnotationFileName: string;

    /**
     * Gets or sets the download file name in the PdfViewer control.
     *
     * {% codeBlock src='pdfviewer/downloadFileName/index.md' %}{% endcodeBlock %}
     *
     * @default ''
     */
    @Property()
    public downloadFileName: string;

    /**
     * Defines the scrollable height of the PdfViewer control.
     *
     * {% codeBlock src='pdfviewer/height/index.md' %}{% endcodeBlock %}
     *
     * @default 'auto'
     */
    @Property('auto')
    public height: string | number;

    /**
     * Defines the scrollable width of the PdfViewer control.
     *
     * {% codeBlock src='pdfviewer/width/index.md' %}{% endcodeBlock %}
     *
     * @default 'auto'
     */
    @Property('auto')
    public width: string | number;

    /**
     * Enable or disables the toolbar of PdfViewer.
     *
     * {% codeBlock src='pdfviewer/enableToolbar/index.md' %}{% endcodeBlock %}
     *
     * @default true
     */
    @Property(true)
    public enableToolbar: boolean;

    /**
     * Specifies the retry count for the failed requests.
     *
     * {% codeBlock src='pdfviewer/retryCount/index.md' %}{% endcodeBlock %}
     *
     * @default 1
     */
    @Property(1)
    public retryCount: number;

    /**
     * Specifies the response status codes for retrying a failed request with a "3xx", "4xx", or "5xx" response status code.
     * The value can have multiple values, such as [500, 401, 400], and the default value is 500.
     *
     * {% codeBlock src='pdfviewer/retryStatusCodes/index.md' %}{% endcodeBlock %}
     *
     * @default [500]
     */
    @Property([500])
    public retryStatusCodes: number[];

    /**
     * Gets or sets the timeout for retries in seconds.
     *
     * {% codeBlock src='pdfviewer/retryTimeout/index.md' %}{% endcodeBlock %}
     *
     * @default 0
     */
    @Property(0)
    public retryTimeout: number;

    /**
     * Initially renders the first N pages of the PDF document when the document is loaded.
     *
     * {% codeBlock src='pdfviewer/initialRenderPages/index.md' %}{% endcodeBlock %}
     *
     * @default 2
     */
    @Property(2)
    public initialRenderPages: number;

    /**
     * If it is set as false then error message box is not displayed in PDF viewer control.
     *
     * {% codeBlock src='pdfviewer/showNotificationDialog/index.md' %}{% endcodeBlock %}
     *
     * @default true
     */
    @Property(true)
    public showNotificationDialog: boolean;

    /**
     * Enable or disables the Navigation toolbar of PdfViewer.
     *
     * {% codeBlock src='pdfviewer/enableNavigationToolbar/index.md' %}{% endcodeBlock %}
     *
     * @default true
     */
    @Property(true)
    public enableNavigationToolbar: boolean;

    /**
     * Enable or disables the Comment Panel of PdfViewer.
     *
     * {% codeBlock src='pdfviewer/enableCommentPanel/index.md' %}{% endcodeBlock %}
     *
     * @default true
     */
    @Property(true)
    public enableCommentPanel: boolean;

    /**
     * If it set as true, then the command panel show at initial document loading in the PDF viewer
     *
     * {% codeBlock src='pdfviewer/isCommandPanelOpen/index.md' %}{% endcodeBlock %}
     *
     * @default false
     */
    @Property(false)
    public isCommandPanelOpen: boolean;

    /**
     * Enable or disable the text markup resizer to modify the bounds in UI.
     *
     * {% codeBlock src='pdfviewer/enableTextMarkupResizer/index.md' %}{% endcodeBlock %}
     *
     * @default false
     */
    @Property(false)
    public enableTextMarkupResizer: boolean;

    /**
     * Enable or disable the multi line text markup annotations in overlapping collections.
     *
     * {% codeBlock src='pdfviewer/enableMultiLineOverlap/index.md' %}{% endcodeBlock %}
     *
     * @default false
     */
    @Property(false)
    public enableMultiLineOverlap: boolean;

    /**
     * Checks if the freeText value is valid or not.
     *
     * {% codeBlock src='pdfviewer/isValidFreeText/index.md' %}{% endcodeBlock %}
     *
     * @default false
     */
    @Property(false)
    public isValidFreeText: boolean;

    /**
     * Opens the annotation toolbar when the PDF document is loaded in the PDF Viewer control initially.
     *
     * @private
     * @deprecated This property renamed into "isAnnotationToolbarVisible"
     * @default false
     */
    @Property(false)
    public isAnnotationToolbarOpen: boolean;

    /**
     * Opens the annotation toolbar when the PDF document is loaded in the PDF Viewer control initially
     * and get the annotation Toolbar Visible status.
     *
     * {% codeBlock src='pdfviewer/isAnnotationToolbarVisible/index.md' %}{% endcodeBlock %}
     *
     * @default false
     */
    @Property(false)
    public isAnnotationToolbarVisible: boolean;

    /**
     * Opens the form designer toolbar when the PDF document is loaded in the PDF Viewer control initially
     * and get the form designer Toolbar Visible status.
     *
     * {% codeBlock src='pdfviewer/isFormDesignerToolbarVisible/index.md' %}{% endcodeBlock %}
     *
     * @public
     * @default false
     */
    @Property(false)
    public isFormDesignerToolbarVisible: boolean;

    /**
     * Opens the redaction toolbar when the PDF document is loaded in the PDF Viewer control initially
     * and get the redaction Toolbar Visible status.
     *
     * {% codeBlock src='pdfviewer/isFormDesignerToolbarVisible/index.md' %}{% endcodeBlock %}
     *
     * @public
     * @default false
     */
    @Property(false)
    public isRedactionToolbarVisible: boolean;

    /**
     * Enables or disables the multi-page text markup annotation selection in UI.
     *
     * {% codeBlock src='pdfviewer/enableMultiPageAnnotation/index.md' %}{% endcodeBlock %}
     *
     * @default false
     */
    @Property(false)
    public enableMultiPageAnnotation: boolean;

    /**
     * Enable or disables the download option of PdfViewer.
     *
     * {% codeBlock src='pdfviewer/enableDownload/index.md' %}{% endcodeBlock %}
     *
     * @default true
     */
    @Property(true)
    public enableDownload: boolean;

    /**
     * Enable or disables the print option of PdfViewer.
     *
     * {% codeBlock src='pdfviewer/enablePrint/index.md' %}{% endcodeBlock %}
     *
     * @default true
     */
    @Property(true)
    public enablePrint: boolean;

    /**
     * If it is set as FALSE, will suppress the page rotation of Landscape document on print action. By default it is TRUE.
     *
     * {% codeBlock src='pdfviewer/enablePrintRotation/index.md' %}{% endcodeBlock %}
     *
     * @default true
     */
    @Property(true)
    public enablePrintRotation: boolean;

    /**
     * Specifies a collection of font names as strings. These fonts must be located in the resourceUrl folder.
     *
     * @default []
     */
    @Property([])
    public customFonts: string[];

    /**
     * Enables or disables the thumbnail view in the PDF viewer
     *
     * {% codeBlock src='pdfviewer/enableThumbnail/index.md' %}{% endcodeBlock %}
     *
     * @default true
     */
    @Property(true)
    public enableThumbnail: boolean;

    /**
     * add or remove the page organizer in the PDF Viewer.
     *
     * {% codeBlock src='pdfviewer/enablePageOrganizer/index.md' %}{% endcodeBlock %}
     *
     * @default true
     */
    @Property(true)
    public enablePageOrganizer: boolean;

    /**
     * Specifies whether the page organizer dialog will be displayed upon the initial document loading in the PDF Viewer.
     *
     * {% codeBlock src='pdfviewer/isPageOrganizerOpen/index.md' %}{% endcodeBlock %}
     *
     * @default false
     */
    @Property(false)
    public isPageOrganizerOpen: boolean;

    /**
     * This property allows for control over various page management functionalities within the PDF Viewer. By setting it to `true`, users will be able to delete, insert, rotate pages, rearrange pages. Conversely, setting it to `false` will disable these actions.
     *
     * {% codeBlock src='pdfviewer/pageOrganizerSettings/index.md' %}{% endcodeBlock %}
     *
     */
    // eslint-disable-next-line max-len
    @Property({canDelete: true, canInsert: true, canRotate: true, canCopy: true, canRearrange: true, canImport: true, showImageZoomingSlider: false, imageZoomMin: 1, imageZoomMax: 5, imageZoom: 1, canExtractPages: true, showExtractPagesOption: true})
    public pageOrganizerSettings: PageOrganizerSettingsModel;

    /**
     * If it set as true, then the thumbnail view show at initial document loading in the PDF Viewer
     *
     * {% codeBlock src='pdfviewer/isThumbnailViewOpen/index.md' %}{% endcodeBlock %}
     *
     * @default false
     */
    @Property(false)
    public isThumbnailViewOpen: boolean;

    /**
     * Enables or disable saving Hand Written signature as editable in the PDF.
     *
     * {% codeBlock src='pdfviewer/isSignatureEditable/index.md' %}{% endcodeBlock %}
     *
     * @default false
     */
    @Property(false)
    public isSignatureEditable: boolean;

    /**
     * Enables or disables the bookmark view in the PDF viewer
     *
     * {% codeBlock src='pdfviewer/enableBookmark/index.md' %}{% endcodeBlock %}
     *
     * @default true
     */
    @Property(true)
    public enableBookmark: boolean;

    /**
     * Enables or disables the layer view in the PDF viewer.
     *
     * @default false
     */
    @Property(true)
    public enableLayerView: boolean;

    /**
     * Enables different levels of extract text for the Standalone PDF Viewer.
     * The choice of `extractTextCompleted` determines the content of the `textData`.
     *
     * **Options:**
     * - `ExtractTextOption.TextAndBounds`: Indicates that both plain text and text with bounds (layout information) are returned.
     * This is the default behavior, providing both the extracted text and its positional data.
     * Use this option when you need both the textual content and its layout information for further processing or analysis.
     * - `ExtractTextOption.TextOnly`: Indicates that only plain text is extracted and returned.
     * This option does not include any additional bounds  information.
     * - `ExtractTextOption.BoundsOnly`: Indicates that text is returned along with layout information, such as bounds or coordinates.
     * This option does not include plain text and is useful when only positional data is required.
     * - `ExtractTextOption.None`: Indicates that no text information is returned. This option is not applicable for the ExtractText method and is only used in the extractTextCompleted event when no text data is available.
     *
     * This property is used to determine how `textData` should be managed during the `extractTextCompleted` event.
     *
     * @default 'TextAndBounds'
     */
    @Property('TextAndBounds')
    public extractTextOption: ExtractTextOption;

    /**
     * Enable or disable session storage for PDF Viewer data.
     * When true, the PDF Viewer stores data in an internal collection instead of session storage.
     * When false, the default session storage mechanism is used.
     *
     * **Remarks:**
     * - Setting `enableLocalStorage` to `true` stores all session-specific data (e.g., form fields, annotations, signatures) in memory, increasing memory usage based on the document size and content complexity.
     * - Larger documents or those with more interactive elements will consume more memory.
     * - Ensure proper cleanup by destroying the PDF Viewer instance when no longer needed to avoid memory leaks.
     *
     * @default true
     */
    @Property(true)
    public enableLocalStorage: boolean;

    /**
     * Enables or disables the bookmark styles in the PDF viewer
     *
     * {% codeBlock src='pdfviewer/enableBookmarkStyles/index.md' %}{% endcodeBlock %}
     *
     * @default false
     */
    @Property(false)
    public enableBookmarkStyles: boolean;

    /**
     * Enables or disables the hyperlinks in PDF document.
     *
     * {% codeBlock src='pdfviewer/enableHyperlink/index.md' %}{% endcodeBlock %}
     *
     * @default true
     */
    @Property(true)
    public enableHyperlink: boolean;

    /**
     * Enables or disables the handwritten signature in PDF document.
     *
     * {% codeBlock src='pdfviewer/enableHandwrittenSignature/index.md' %}{% endcodeBlock %}
     *
     * @default true
     */
    @Property(true)
    public enableHandwrittenSignature: boolean;
    /**
     * If it is set as false, then the ink annotation support in the PDF Viewer will be disabled. By default it is true.
     *
     * {% codeBlock src='pdfviewer/enableInkAnnotation/index.md' %}{% endcodeBlock %}
     *
     * @default true
     */
    @Property(true)
    public enableInkAnnotation: boolean;
    /**
     * If it is set as false, then the freehand highlight annotation support in the PDF Viewer will be disabled.
     * The freehand highlight tool lets users draw freehand strokes that render on the highlight blend canvas.
     *
     * @default true
     */
    @Property(true)
    public enableFreehandHighlight: boolean;
    /**
     * Enables or disables link annotation support in the PDF Viewer.
     * By default, link annotations are enabled.
     * When enabled, users can create, modify, and navigate link annotations.
     * When disabled, link annotation tools and associated functionalities are restricted.
     *
     * {% codeBlock src='pdfviewer/enableLinkAnnotation/index.md' %}{% endcodeBlock %}
     *
     * @default true
     */
    @Property(true)
    public enableLinkAnnotation: boolean;
    /**
     * restrict zoom request.
     *
     * {% codeBlock src='pdfviewer/restrictZoomRequest/index.md' %}{% endcodeBlock %}
     *
     * @default false
     */
    @Property(false)
    public restrictZoomRequest: boolean;
    /**
     * Specifies the open state of the hyperlink in the PDF document.
     *
     * {% codeBlock src='pdfviewer/hyperlinkOpenState/index.md' %}{% endcodeBlock %}
     *
     * @default NewTab
     */
    @Property('NewTab')
    public hyperlinkOpenState: LinkTarget;

    /**
     * Specifies the state of the ContextMenu in the PDF document.
     *
     * {% codeBlock src='pdfviewer/contextMenuOption/index.md' %}{% endcodeBlock %}
     *
     * @default RightClick
     */
    @Property('RightClick')
    public contextMenuOption: ContextMenuAction;

    /**
     * Disables the menu items in the context menu.
     *
     * {% codeBlock src='pdfviewer/disableContextMenuItems/index.md' %}{% endcodeBlock %}
     *
     * @default []
     */
    @Property([])
    public disableContextMenuItems: ContextMenuItem[];

    /**
     * Gets the form fields present in the loaded PDF document. It used to get the form fields id, name, type and it's values.
     *
     * {% codeBlock src='pdfviewer/formFieldCollections/index.md' %}{% endcodeBlock %}
     *
     */

    @Property({ name: '', id: '', type: '', isReadOnly: false, isSelected: false, isChecked: false, value: '', signatureType: [''], fontName: '', fontFamily: 'Helvetica', fontSize: 10, fontStyle: 'None', color: 'black', backgroundColor: 'white', alignment: 'Left', visibility: 'visible', maxLength: 0, isRequired: false, isPrint: false, tooltip: '', pageIndex: -1, options: [], signatureIndicatorSettings: { opacity: 1, backgroundColor: 'orange', width: 19, height: 10, fontSize: 10, text: null, color: 'black', customData: '', isUnisonSelected: false } })
    public formFieldCollections: FormFieldModel[];

    /**
     * Enable or disable the Navigation module of PDF Viewer.
     *
     * {% codeBlock src='pdfviewer/enableNavigation/index.md' %}{% endcodeBlock %}
     *
     * @default true
     */
    @Property(true)
    public enableNavigation: boolean;

    /**
     * Enable or disables the auto complete option in form documents.
     *
     * {% codeBlock src='pdfviewer/enableAutoComplete/index.md' %}{% endcodeBlock %}
     *
     * @default true
     */
    @Property(true)
    public enableAutoComplete: boolean;

    /**
     * Enable or disable the Magnification module of PDF Viewer.
     *
     * {% codeBlock src='pdfviewer/enableMagnification/index.md' %}{% endcodeBlock %}
     *
     * @default true
     */
    @Property(true)
    public enableMagnification: boolean;

    /**
     * Enable or disable the Label for shapeAnnotations of PDF Viewer.
     *
     * {% codeBlock src='pdfviewer/enableShapeLabel/index.md' %}{% endcodeBlock %}
     *
     * @default false
     */
    @Property(false)
    public enableShapeLabel: boolean;

    /**
     * Enable or disable the customization of measure values in PDF Viewer.
     *
     * {% codeBlock src='pdfviewer/enableImportAnnotationMeasurement/index.md' %}{% endcodeBlock %}
     *
     * @default true
     */
    @Property(true)
    public enableImportAnnotationMeasurement: boolean;

    /**
     * Enable or disable the pinch zoom option in the PDF Viewer.
     *
     * {% codeBlock src='pdfviewer/enablePinchZoom/index.md' %}{% endcodeBlock %}
     *
     * @default true
     */
    @Property(true)
    public enablePinchZoom: boolean;

    /**
     * Enable or disable the text selection in the PDF Viewer.
     *
     * {% codeBlock src='pdfviewer/enableTextSelection/index.md' %}{% endcodeBlock %}
     *
     * @default true
     */
    @Property(true)
    public enableTextSelection: boolean;

    /**
     * Enable or disable the text search in the PDF Viewer.
     *
     * {% codeBlock src='pdfviewer/enableTextSearch/index.md' %}{% endcodeBlock %}
     *
     * @default true
     */
    @Property(true)
    public enableTextSearch: boolean;

    /**
     * Enable or disable the annotation in the PDF Viewer.
     *
     * {% codeBlock src='pdfviewer/enableAnnotation/index.md' %}{% endcodeBlock %}
     *
     * @default true
     */
    @Property(true)
    public enableAnnotation: boolean;

    /**
     * Enable or disable the form fields in the PDF Viewer.
     *
     * {% codeBlock src='pdfviewer/enableFormFields/index.md' %}{% endcodeBlock %}
     *
     * @default true
     */
    @Property(true)
    public enableFormFields: boolean;

    /**
     * Show or hide the form designer tool in the main toolbar of the PDF Viewer.
     *
     * {% codeBlock src='pdfviewer/enableFormDesigner/index.md' %}{% endcodeBlock %}
     *
     * @default true
     */
    @Property(true)
    public enableFormDesigner: boolean;

    /**
     * Enable or disable the interaction of form fields in the PDF Viewer.
     *
     * {% codeBlock src='pdfviewer/designerMode/index.md' %}{% endcodeBlock %}
     *
     * @default false
     */
    @Property(false)
    public designerMode: boolean;

    /**
     * Enable or disable the form fields validation.
     *
     * {% codeBlock src='pdfviewer/enableFormFieldsValidation/index.md' %}{% endcodeBlock %}
     *
     * @default false
     */
    @Property(false)
    public enableFormFieldsValidation: boolean;

    /**
     * Enable if the PDF document contains form fields.
     *
     * {% codeBlock src='pdfviewer/isFormFieldDocument/index.md' %}{% endcodeBlock %}
     *
     * @default false
     */
    @Property(false)
    public isFormFieldDocument: boolean;

    /**
     * Gets or sets a boolean value to show or hide desktop toolbar in mobile devices.
     *
     * {% codeBlock src='pdfviewer/enableDesktopMode/index.md' %}{% endcodeBlock %}
     *
     * @default false
     */
    @Property(false)
    public enableDesktopMode: boolean;

    /**
     * Gets or sets a boolean value to show or hide the save signature check box option in the signature dialog.
     * FALSE by default
     *
     * @default false
     * @deprecated
     */
    @Property(false)
    public hideSaveSignature: boolean;

    /**
     * Enable or disable the free text annotation in the PDF Viewer.
     *
     * {% codeBlock src='pdfviewer/enableFreeText/index.md' %}{% endcodeBlock %}
     *
     * @default true
     */
    @Property(true)
    public enableFreeText: boolean;

    /**
     * Enable or disable the text markup annotation in the PDF Viewer.
     *
     * {% codeBlock src='pdfviewer/enableTextMarkupAnnotation/index.md' %}{% endcodeBlock %}
     *
     * @default true
     */
    @Property(true)
    public enableTextMarkupAnnotation: boolean;

    /**
     * Enable or disable the shape annotation in the PDF Viewer.
     *
     * {% codeBlock src='pdfviewer/enableShapeAnnotation/index.md' %}{% endcodeBlock %}
     *
     * @default true
     */
    @Property(true)
    public enableShapeAnnotation: boolean;

    /**
     * Enable or disable the calibrate annotation in the PDF Viewer.
     *
     * {% codeBlock src='pdfviewer/enableMeasureAnnotation/index.md' %}{% endcodeBlock %}
     *
     * @default true
     */
    @Property(true)
    public enableMeasureAnnotation: boolean;

    /**
     * Enables and disable the stamp annotations when the PDF viewer control is loaded initially.
     *
     * {% codeBlock src='pdfviewer/enableStampAnnotations/index.md' %}{% endcodeBlock %}
     *
     * @default true
     */
    @Property(true)
    public enableStampAnnotations: boolean;

    /**
     * add or remove the sticky note annotations in the PDF viewer.
     *
     * {% codeBlock src='pdfviewer/enableStickyNotesAnnotation/index.md' %}{% endcodeBlock %}
     *
     * @default true
     */
    @Property(true)
    public enableStickyNotesAnnotation: boolean;

    /**
     * Enable or disable the annotation toolbar and the PDF document is loaded with annotations in the PDF Viewer control initially.
     *
     * {% codeBlock src='pdfviewer/enableAnnotationToolbar/index.md' %}{% endcodeBlock %}
     *
     * @default true
     */
    @Property(true)
    public enableAnnotationToolbar: boolean;

    /**
     * Enable or disable the form designer toolbar and the PDF document is loaded with from fields in the PDF Viewer control initially.
     *
     * {% codeBlock src='pdfviewer/enableFormDesignerToolbar/index.md' %}{% endcodeBlock %}
     *
     * @default true
     */
    @Property(true)
    public enableFormDesignerToolbar: boolean;

    /**
     * Opens the redaction designer toolbar when the PDF document is loaded in the PDF Viewer control initially.
     *
     * {% codeBlock src='pdfviewer/enableRedactionToolbar/index.md' %}{% endcodeBlock %}
     *
     * @default true
     */
    @Property(true)
    public enableRedactionToolbar: boolean;

    /**
     * Gets or sets a boolean value to show or hide the bookmark panel while loading a document.
     *
     * {% codeBlock src='pdfviewer/isBookmarkPanelOpen/index.md' %}{% endcodeBlock %}
     *
     * @default false
     */
    @Property(false)
    public isBookmarkPanelOpen: boolean;

    /**
     * Gets or sets a boolean value to show or hide the layer panel while loading a document.
     *
     * @default false
     */
    @Property(false)
    public isLayerPanelOpen: boolean;

    /**
     * Enables or disables collaborative editing features in the PDF Viewer.
     * When enabled, the documentChanged event will be triggered for annotation, form field, and page organizer changes.
     * This property allows controlling whether collaboration events are raised.
     *
     * {% codeBlock src='pdfviewer/enableCollaborativeEditing/index.md' %}{% endcodeBlock %}
     *
     * @default false
     */
    @Property(false)
    public enableCollaborativeEditing: boolean;

    /**
     * Gets or sets a boolean value if initial field selected in form designer toolbar.
     *
     * @private
     * @default false
     */
    @Property(false)
    public isInitialFieldToolbarSelection: boolean;

    /**
     * Sets the interaction mode of the PDF Viewer.
     *
     * {% codeBlock src='pdfviewer/interactionMode/index.md' %}{% endcodeBlock %}
     *
     * @default TextSelection
     */
    @Property('TextSelection')
    public interactionMode: InteractionMode;

    /**
     * Specifies the rendering mode in the PDF Viewer.
     *
     * {% codeBlock src='pdfviewer/zoomMode/index.md' %}{% endcodeBlock %}
     *
     * @default Default
     */
    @Property('Default')
    public zoomMode: ZoomMode;

    /**
     * Specifies the signature mode in the PDF Viewer.
     *
     * {% codeBlock src='pdfviewer/signatureFitMode/index.md' %}{% endcodeBlock %}
     *
     * @default Default
     */
    @Property('Default')
    public signatureFitMode: SignatureFitMode;

    /**
     * Specifies the initial display mode for form field values in the PDF Viewer.
     *
     * @default Default
     */
    @Property('Default')
    public initialFitMode: SignatureFitMode;
    /**
     * @param {boolean} isInitialField - True for an initial field, false for a signature field.
     * @private
     * @returns {SignatureFitMode} - The fit mode that applies to the field type.
     */
    public getFieldFitMode(isInitialField: boolean): SignatureFitMode {
        return isInitialField ? this.initialFitMode : this.signatureFitMode;
    }

    /**
     * Specifies the print mode in the PDF Viewer.
     *
     * {% codeBlock src='pdfviewer/printMode/index.md' %}{% endcodeBlock %}
     *
     * @default Default
     */
    @Property('Default')
    public printMode: PrintMode;

    /**
     * Sets the initial loading zoom value from 10 to 400 in the PDF Viewer Control.
     *
     * {% codeBlock src='pdfviewer/zoomValue/index.md' %}{% endcodeBlock %}
     *
     * @default 0
     */
    @Property(0)
    public zoomValue: number;

    /**
     * Specifies the minimum acceptable zoom level for the control, with a default value of 10.
     *
     * {% codeBlock src='pdfviewer/minZoom/index.md' %}{% endcodeBlock %}
     *
     * @default 10
     */
    @Property(10)
    public minZoom: number;

    /**
     * Specifies the maximum allowable zoom level for the control, with a default value of 400.
     *
     * {% codeBlock src='pdfviewer/maxZoom/index.md' %}{% endcodeBlock %}
     *
     * @default 400
     */
    @Property(400)
    public maxZoom: number;

    /**
     *  Enable or disable the zoom optimization mode in PDF Viewer.
     *
     * {% codeBlock src='pdfviewer/enableZoomOptimization/index.md' %}{% endcodeBlock %}
     *
     * @default true
     */
    @Property(true)
    public enableZoomOptimization: boolean;

    /**
     * Enable or disable the text extract from the PDF viewer.
     *
     * {% codeBlock src='pdfviewer/isExtractText/index.md' %}{% endcodeBlock %}
     *
     * @default false
     */
    @Property(false)
    public isExtractText: boolean;

    /**
     * Maintain the selection of text markup annotation.
     *
     * {% codeBlock src='pdfviewer/isMaintainSelection/index.md' %}{% endcodeBlock %}
     *
     * @default false
     */
    @Property(false)
    public isMaintainSelection: boolean;

    /**
     *  Get or set the flag to hide the digitally signed field on document loading.
     *
     * @private
     * @default false
     */
    @Property(false)
    public hideEmptyDigitalSignatureFields: boolean;

    /**
     *  Show or hide the digital signature appearance in the document.
     *
     * {% codeBlock src='pdfviewer/showDigitalSignatureAppearance/index.md' %}{% endcodeBlock %}
     *
     * @default true
     */
    @Property(true)
    public showDigitalSignatureAppearance: boolean;

    /**
     *  Determines whether accessibility tags are enabled or disabled.
     *  Accessibility tags can help make web content more accessible to users with disabilities.
     *
     * {% codeBlock src='pdfviewer/enableAccessibilityTags/index.md' %}{% endcodeBlock %}
     *
     * @default true
     */
    @Property(true)
    public enableAccessibilityTags: boolean;

    /**
     * Specifies whether to display or remove the untrusted HTML values in the PDF Viewer component.
     *
     * If 'enableHtmlSanitizer' set to true, the component will sanitize any suspected untrusted strings and scripts before rendering them.
     *
     * @private
     * @default true
     */
    @Property(true)
    public enableHtmlSanitizer: boolean;

    /**
     * Customize desired date and time format
     *
     * {% codeBlock src='pdfviewer/dateTimeFormat/index.md' %}{% endcodeBlock %}
     *
     * @default 'M/d/yyyy h:mm:ss a'
     */
    @Property('M/d/yyyy h:mm:ss a')
    public dateTimeFormat: string;

    /**
     * Set the resource URL for assets or the public directory. The standalone PDF Viewer will load its custom resources from this URL.
     *
     * {% codeBlock src='pdfviewer/resourceUrl/index.md' %}{% endcodeBlock %}
     *
     * @remarks
     *
     * Users incorporating custom assets, public directories, or routing setups into their
     * Standalone PDF Viewer applications may face challenges when loading the PDF Viewer
     * libraries from the default assets location. This property addresses these issues by allowing
     * resource URL customization, guaranteeing a smooth integration process for loading libraries
     * in the Standalone PDF Viewer.
     *
     * @default ''
     */
    @Property('')
    public resourceUrl: string;

    /**
     * Enables or disables annotation appearance rendering in the PDF Viewer. When set to true, supported annotations with a valid native appearance are rendered using their PDF appearance through PDFium. When set to false, annotations use the existing Syncfusion annotation rendering behavior
     *
     * {% codeBlock src='pdfviewer/showAnnotationAppearance/index.md' %}{% endcodeBlock %}
     *
     *@default false
     */
    @Property(false)
    public showAnnotationAppearance: boolean;

    /**
     * Defines the settings of the PDF Viewer toolbar.
     *
     * {% codeBlock src='pdfviewer/toolbarSettings/index.md' %}{% endcodeBlock %}
     *
     */

    @Property({ showTooltip: true, toolbarItems: ['OpenOption', 'UndoRedoTool', 'PageNavigationTool', 'MagnificationTool', 'PanTool', 'SelectionTool', 'CommentTool', 'SubmitForm', 'AnnotationEditTool', 'FormDesignerEditTool', 'FreeTextAnnotationOption', 'InkAnnotationOption', 'ShapeAnnotationOption', 'StampAnnotation', 'SignatureOption', 'SearchOption', 'PrintOption', 'DownloadOption'], annotationToolbarItems: ['HighlightTool', 'UnderlineTool', 'StrikethroughTool', 'SquigglyTool', 'ColorEditTool', 'OpacityEditTool', 'AnnotationDeleteTool', 'StampAnnotationTool', 'HandWrittenSignatureTool', 'InkAnnotationTool', 'InkEraserTool', 'ShapeTool', 'CalibrateTool', 'StrokeColorEditTool', 'ThicknessEditTool', 'FreeTextAnnotationTool', 'CalloutAnnotationTool', 'FreehandHighlightTool', 'LinkTool', 'FontFamilyAnnotationTool', 'FontSizeAnnotationTool', 'FontStylesAnnotationTool', 'FontAlignAnnotationTool', 'FontColorAnnotationTool', 'BorderStyleAnnotationTool', 'StartArrowAnnotationTool', 'CommentPanelTool'], formDesignerToolbarItems: ['TextboxTool', 'PasswordTool', 'CheckBoxTool', 'RadioButtonTool', 'BarcodeTool', 'DropdownTool', 'ListboxTool', 'DateTimeTool', 'DrawSignatureTool', 'ButtonTool', 'DeleteTool'], redactionToolbarItems: ['MarkForRedaction', 'RedactPages', 'RedactionPanel', 'Redact', 'RemoveAnnotation', 'CommentPanel', 'Close'] })
    public toolbarSettings: ToolbarSettingsModel;

    /**
     * Defines the settings of cloud annotations.
     *
     * {% codeBlock src='pdfviewer/cloudSettings/index.md' %}{% endcodeBlock %}
     *
     */

    @Property({ offset: { x: 0, y: 0 }, annotationSelectorSettings: { selectionBorderColor: '', resizerBorderColor: 'black', resizerFillColor: '#FF4081', resizerSize: 8, selectionBorderThickness: 1, resizerShape: 'Square', selectorLineDashArray: [], resizerLocation: AnnotationResizerLocation.Corners | AnnotationResizerLocation.Edges, resizerCursorType: null }, pageNumber: 1, width: 100, height: 50, opacity: 1, fillColor: '#ffffff00', strokeColor: '#ff0000', author: 'Guest', thickness: 1, borderStyle: BorderStyle.Cloud, minHeight: 0, minWidth: 0, maxHeight: 0, maxWidth: 0, isLock: false, customData: null, allowedInteractions: ['None'], isPrint: true, subject: '', cloudIntensity: 1 })
    public cloudSettings: CloudSettingsModel;

    /**
     * Defines the ajax Request settings of the PDF Viewer.
     *
     * {% codeBlock src='pdfviewer/ajaxRequestSettings/index.md' %}{% endcodeBlock %}
     *
     */

    @Property({ ajaxHeaders: [], withCredentials: false })
    public ajaxRequestSettings: AjaxRequestSettingsModel;

    /**
     * Defines the stamp items of the PDF Viewer.
     *
     * {% codeBlock src='pdfviewer/customStamp/index.md' %}{% endcodeBlock %}
     *
     */

    @Property({ customStampName: '', customStampImageSource: '' })
    public customStamp: CustomStampModel[];

    /**
     * Defines the custom text stamp items of the PDF Viewer.
     *
     * {% codeBlock src='pdfviewer/customTextStamps/index.md' %}{% endcodeBlock %}
     *
     */

    @Property({ title: '', subtitle: '', textColor: '#000000', backgroundColor: '#0bf8e4', fontFamily: '', bold: false, underline: false, strikeout: false })
    public customTextStamps: CustomStampTextModel[];

    /**
     * Defines the settings of the PDF Viewer service.
     *
     * {% codeBlock src='pdfviewer/serverActionSettings/index.md' %}{% endcodeBlock %}
     *
     */

    @Property({ load: 'Load', renderPages: 'RenderPdfPages', unload: 'Unload', download: 'Download', renderThumbnail: 'RenderThumbnailImages', print: 'PrintImages', renderComments: 'RenderAnnotationComments', importAnnotations: 'ImportAnnotations', exportAnnotations: 'ExportAnnotations', importFormFields: 'ImportFormFields', exportFormFields: 'ExportFormFields', renderTexts: 'RenderPdfTexts', validatePassword: 'ValidatePassword' })
    public serverActionSettings: ServerActionSettingsModel;

    /**
     * @private
     * Collection of collaborative users currently active in the session.
     * Internal array tracking user join/leave events from the collaboration server.
     * Used by toolbar to display avatar group and user list popup.
     */
    public collaborativeUsers: { name: string; image: string; connectionId: string }[] = [];

    /**
     * Flag indicating whether the viewer is in collaborative editing mode.
     * Set to true when the first user activity is received from the collaboration server.
     * Used to conditionally display the collaborative users toolbar item.
     * @private
     */
    public isCollaborativeEditing: boolean = false;

    /**
     * Get or set the signature field settings.
     *
     * {% codeBlock src='pdfviewer/signatureFieldSettings/index.md' %}{% endcodeBlock %}
     *
     */

    @Property({ name: '', isReadOnly: false, visibility: 'visible', isRequired: false, isPrint: true, tooltip: '', thickness: 1, signatureIndicatorSettings: { opacity: 1, backgroundColor: 'orange', width: 19, height: 10, fontSize: 10, text: null, color: 'black' }, signatureDialogSettings: { displayMode: DisplayMode.Draw | DisplayMode.Text | DisplayMode.Upload, hideSaveSignature: false, isSaveSignatureChecked: false, enableSaveSignature: true } })
    public signatureFieldSettings: SignatureFieldSettingsModel;

    /**
     * Get or set the initial field settings.
     *
     * {% codeBlock src='pdfviewer/initialFieldSettings/index.md' %}{% endcodeBlock %}
     *
     */

    @Property({ name: '', isReadOnly: false, visibility: 'visible', isRequired: false, isPrint: true, tooltip: '', thickness: 1, initialIndicatorSettings: { opacity: 1, backgroundColor: 'orange', width: 19, height: 10, fontSize: 10, text: null, color: 'black' }, initialDialogSettings: { displayMode: DisplayMode.Draw | DisplayMode.Text | DisplayMode.Upload, hideSaveSignature: false, isSaveSignatureChecked: false, enableSaveSignature: true } })
    public initialFieldSettings: InitialFieldSettingsModel;

    /**
     * Defines the settings of highlight annotation.
     *
     * {% codeBlock src='pdfviewer/highlightSettings/index.md' %}{% endcodeBlock %}
     *
     */

    @Property({ opacity: 1, color: '#FFDF56', author: 'Guest', annotationSelectorSettings: { selectionBorderColor: '', resizerBorderColor: 'black', resizerFillColor: '#FF4081', resizerSize: 8, selectionBorderThickness: 1, resizerShape: 'Square', selectorLineDashArray: [], resizerLocation: AnnotationResizerLocation.Corners | AnnotationResizerLocation.Edges }, isLock: false, enableMultiPageAnnotation: false, enableTextMarkupResizer: false, allowedInteractions: ['None'], isPrint: true, subject: 'Highlight' })
    public highlightSettings: HighlightSettingsModel;

    /**
     * Defines the settings of strikethrough annotation.
     *
     * {% codeBlock src='pdfviewer/strikethroughSettings/index.md' %}{% endcodeBlock %}
     *
     */

    @Property({ opacity: 1, color: '#ff0000', author: 'Guest', annotationSelectorSettings: { selectionBorderColor: '', resizerBorderColor: 'black', resizerFillColor: '#FF4081', resizerSize: 8, selectionBorderThickness: 1, resizerShape: 'Square', selectorLineDashArray: [], resizerLocation: AnnotationResizerLocation.Corners | AnnotationResizerLocation.Edges }, isLock: false, enableMultiPageAnnotation: false, enableTextMarkupResizer: false, allowedInteractions: ['None'], isPrint: true, subject: 'Strikethrough' })
    public strikethroughSettings: StrikethroughSettingsModel;

    /**
     * Defines the settings of squiggly annotation.
     *
     * {% codeBlock src='pdfviewer/squigglySettings/index.md' %}{% endcodeBlock %}
     *
     */

    @Property({ opacity: 1, color: '#ff0000', author: 'Guest', annotationSelectorSettings: { selectionBorderColor: '', resizerBorderColor: 'black', resizerFillColor: '#FF4081', resizerSize: 8, selectionBorderThickness: 1, resizerShape: 'Square', selectorLineDashArray: [], resizerLocation: AnnotationResizerLocation.Corners | AnnotationResizerLocation.Edges }, isLock: false, enableMultiPageAnnotation: false, enableTextMarkupResizer: false, allowedInteractions: ['None'], isPrint: true, subject: 'Squiggly' })
    public squigglySettings: SquigglySettingsModel;

    /**
     * Defines the settings of underline annotation.
     *
     * {% codeBlock src='pdfviewer/underlineSettings/index.md' %}{% endcodeBlock %}
     *
     */

    @Property({ opacity: 1, color: '#00ff00', author: 'Guest', annotationSelectorSettings: { selectionBorderColor: '', resizerBorderColor: 'black', resizerFillColor: '#FF4081', resizerSize: 8, selectionBorderThickness: 1, resizerShape: 'Square', selectorLineDashArray: [], resizerLocation: AnnotationResizerLocation.Corners | AnnotationResizerLocation.Edges }, isLock: false, enableMultiPageAnnotation: false, enableTextMarkupResizer: false, allowedInteractions: ['None'], isPrint: true, subject: 'Underline' })
    public underlineSettings: UnderlineSettingsModel;

    /**
     * Defines the settings of line annotation.
     *
     * {% codeBlock src='pdfviewer/lineSettings/index.md' %}{% endcodeBlock %}
     *
     */

    @Property({ opacity: 1, fillColor: '#ffffff00', strokeColor: '#ff0000', author: 'Guest', thickness: 1, borderDashArray: [], lineHeadStartStyle: 'None', lineHeadEndStyle: 'None', annotationSelectorSettings: { selectionBorderColor: '', resizerBorderColor: 'black', resizerFillColor: '#FF4081', resizerSize: 8, selectionBorderThickness: 1, resizerShape: 'Square', selectorLineDashArray: [], resizerLocation: AnnotationResizerLocation.Corners | AnnotationResizerLocation.Edges, resizerCursorType: null }, minHeight: 0, minWidth: 0, maxWidth: 0, maxHeight: 0, isLock: false, allowedInteractions: ['None'], isPrint: true, subject: 'Line', borderStyle: BorderStyle.Solid })
    public lineSettings: LineSettingsModel;

    /**
     * Options for configuring line type annotation drawing behavior.
     *
     * {% codeBlock src='pdfviewer/annotationDrawingOptions/index.md' %}{% endcodeBlock %}
     *
     */

    @Property({ enableLineAngleConstraints: false, restrictLineAngleTo: 45 })
    public annotationDrawingOptions: AnnotationDrawingOptionsModel;

    /**
     * Defines the settings of arrow annotation.
     *
     * {% codeBlock src='pdfviewer/arrowSettings/index.md' %}{% endcodeBlock %}
     *
     */

    @Property({ opacity: 1, fillColor: '#ffffff00', strokeColor: '#ff0000', author: 'Guest', thickness: 1, borderDashArray: [], lineHeadStartStyle: 'Closed', lineHeadEndStyle: 'Closed', annotationSelectorSettings: { selectionBorderColor: '', resizerBorderColor: 'black', resizerFillColor: '#FF4081', resizerSize: 8, selectionBorderThickness: 1, resizerShape: 'Square', selectorLineDashArray: [], resizerLocation: AnnotationResizerLocation.Corners | AnnotationResizerLocation.Edges, resizerCursorType: null }, minHeight: 0, minWidth: 0, maxWidth: 0, maxHeight: 0, isLock: false, allowedInteractions: ['None'], isPrint: true, subject: 'Arrow', borderStyle: BorderStyle.Solid })
    public arrowSettings: ArrowSettingsModel;

    /**
     * Defines the settings of rectangle annotation.
     *
     * {% codeBlock src='pdfviewer/rectangleSettings/index.md' %}{% endcodeBlock %}
     *
     */

    @Property({ opacity: 1, fillColor: '#ffffff00', strokeColor: '#ff0000', author: 'Guest', thickness: 1, annotationSelectorSettings: { selectionBorderColor: '', resizerBorderColor: 'black', resizerFillColor: '#FF4081', resizerSize: 8, selectionBorderThickness: 1, resizerShape: 'Square', selectorLineDashArray: [], resizerLocation: AnnotationResizerLocation.Corners | AnnotationResizerLocation.Edges, resizerCursorType: null }, minHeight: 0, minWidth: 0, maxWidth: 0, maxHeight: 0, isLock: false, allowedInteractions: ['None'], isPrint: true, subject: 'Rectangle', borderStyle: BorderStyle.Solid, cloudIntensity: 1, borderDashArray: []})
    public rectangleSettings: RectangleSettingsModel;

    /**
     * Defines the settings of redaction annotation.
     */
    @Property({ markerFillColor: '#FFFFFF', markerBorderColor: '#ff0000', markerOpacity: 1, author: 'Guest', annotationSelectorSettings: { selectionBorderColor: '', resizerBorderColor: 'black', resizerFillColor: '#FF4081', resizerSize: 8, selectionBorderThickness: 1, resizerShape: 'Square', selectorLineDashArray: [], resizerLocation: AnnotationResizerLocation.Corners | AnnotationResizerLocation.Edges, resizerCursorType: null }, minHeight: 0, minWidth: 0, maxWidth: 0, maxHeight: 0, isLock: false, disableConfirmationPopup: false, allowedInteractions: ['None'], isPrint: true, overlayText: '', fontSize: 12, fontFamily: 'Helvetica', fontColor: '#ff0000', textAlignment: 'center', fillColor: 'rgba(0, 0, 0, 1)' })
    public redactionSettings: RedactionSettingsModel;

    /**
     * Defines the settings of shape label.
     *
     * {% codeBlock src='pdfviewer/shapeLabelSettings/index.md' %}{% endcodeBlock %}
     *
     */

    @Property({ opacity: 1, fillColor: '#ffffff00', borderColor: '#ff0000', fontColor: '#000', fontSize: 16, labelHeight: 24.6, labelMaxWidth: 151, labelContent: 'Label' })
    public shapeLabelSettings: ShapeLabelSettingsModel;

    /**
     * Defines the settings of circle annotation.
     *
     * {% codeBlock src='pdfviewer/circleSettings/index.md' %}{% endcodeBlock %}
     *
     */

    @Property({ opacity: 1, fillColor: '#ffffff00', strokeColor: '#ff0000', author: 'Guest', thickness: 1, annotationSelectorSettings: { selectionBorderColor: '', resizerBorderColor: 'black', resizerFillColor: '#FF4081', resizerSize: 8, selectionBorderThickness: 1, resizerShape: 'Square', selectorLineDashArray: [], resizerLocation: AnnotationResizerLocation.Corners | AnnotationResizerLocation.Edges, resizerCursorType: null }, minHeight: 0, minWidth: 0, maxWidth: 0, maxHeight: 0, isLock: false, allowedInteractions: ['None'], isPrint: true, subject: 'Circle', borderStyle: BorderStyle.Solid, cloudIntensity: 1, borderDashArray: [] })
    public circleSettings: CircleSettingsModel;

    /**
     * Defines the configuration settings for web link annotations in the PDF Viewer.
     * These settings specify the appearance, and destination URL of web link annotations.
     *
     * {% codeBlock src='pdfviewer/webLinkSettings/index.md' %}{% endcodeBlock %}
     *
     */

    @Property({ strokeColor: '#0A7EE4', thickness: 1, subject: 'Web Link', url: 'https://www.syncfusion.com/' })
    public webLinkSettings: WebLinkSettingsModel;

    /**
     * Defines the settings for document link annotations in the PDF Viewer.
     * These settings allow you to specify the position, size, appearance, and destination of a document link annotation.
     *
     * {% codeBlock src='pdfviewer/documentLinkSettings/index.md' %}{% endcodeBlock %}
     *
     */

    @Property({ strokeColor: '#0A7EE4', thickness: 1, subject: 'Document Link', destinationPageIndex: 0, destinationLocation: { x: 0, y: 0}, zoomValue: 0})
    public documentLinkSettings: DocumentLinkSettingsModel;

    /**
     * Defines the settings of polygon annotation.
     *
     * {% codeBlock src='pdfviewer/polygonSettings/index.md' %}{% endcodeBlock %}
     *
     */

    @Property({ opacity: 1, fillColor: '#ffffff00', strokeColor: '#ff0000', author: 'Guest', thickness: 1, annotationSelectorSettings: { selectionBorderColor: '', resizerBorderColor: 'black', resizerFillColor: '#FF4081', resizerSize: 8, selectionBorderThickness: 1, resizerShape: 'Square', selectorLineDashArray: [], resizerLocation: AnnotationResizerLocation.Corners | AnnotationResizerLocation.Edges, resizerCursorType: null }, minHeight: 0, minWidth: 0, maxWidth: 0, maxHeight: 0, isLock: false, allowedInteractions: ['None'], isPrint: true, subject: 'Polygon', borderStyle: BorderStyle.Solid, cloudIntensity: 1, borderDashArray: [] })
    public polygonSettings: PolygonSettingsModel;

    /**
     * Defines the settings of polyline annotation.
     *
     * A polyline is an open path; the last vertex is never joined back to the first
     * vertex and no fill colour is applied to the annotation.
     *
     * {% codeBlock src='pdfviewer/polylineSettings/index.md' %}{% endcodeBlock %}
     *
     */

    @Property({ opacity: 1, strokeColor: '#ff0000', author: 'Guest', thickness: 1, annotationSelectorSettings: { selectionBorderColor: '', resizerBorderColor: 'black', resizerFillColor: '#FF4081', resizerSize: 8, selectionBorderThickness: 1, resizerShape: 'Square', selectorLineDashArray: [], resizerLocation: AnnotationResizerLocation.Corners | AnnotationResizerLocation.Edges, resizerCursorType: null }, minHeight: 0, minWidth: 0, maxWidth: 0, maxHeight: 0, isLock: false, allowedInteractions: ['None'], isPrint: true, subject: 'Polyline', borderStyle: BorderStyle.Solid, borderDashArray: [], lineHeadStartStyle: 'None', lineHeadEndStyle: 'None', labelContent: '', labelFillColor: '#ffffff00', fontColor: '#000', fontSize: 16, fontFamily: 'Helvetica' })
    public polylineSettings: PolylineSettingsModel;

    /**
     * Defines the settings of stamp annotation.
     *
     * {% codeBlock src='pdfviewer/stampSettings/index.md' %}{% endcodeBlock %}
     *
     */

    @Property({ opacity: 1, author: 'Guest', annotationSelectorSettings: { selectionBorderColor: '', resizerBorderColor: 'black', resizerFillColor: '#FF4081', resizerSize: 8, selectionBorderThickness: 1, resizerShape: 'Square', selectorLineDashArray: [], resizerLocation: AnnotationResizerLocation.Corners | AnnotationResizerLocation.Edges, resizerCursorType: null }, minHeight: 0, minWidth: 0, maxWidth: 0, maxHeight: 0, isLock: false, dynamicStamps: [DynamicStampItem.Revised, DynamicStampItem.Reviewed, DynamicStampItem.Received, DynamicStampItem.Confidential, DynamicStampItem.Approved, DynamicStampItem.NotApproved], signStamps: [SignStampItem.Witness, SignStampItem.InitialHere, SignStampItem.SignHere, SignStampItem.Accepted, SignStampItem.Rejected], standardBusinessStamps: [StandardBusinessStampItem.Approved, StandardBusinessStampItem.NotApproved, StandardBusinessStampItem.Draft, StandardBusinessStampItem.Final, StandardBusinessStampItem.Completed, StandardBusinessStampItem.Confidential, StandardBusinessStampItem.ForPublicRelease, StandardBusinessStampItem.NotForPublicRelease, StandardBusinessStampItem.ForComment, StandardBusinessStampItem.Void, StandardBusinessStampItem.PreliminaryResults, StandardBusinessStampItem.InformationOnly], allowedInteractions: ['None'], isPrint: true, subject: '' })
    public stampSettings: StampSettingsModel;

    /**
     * Defines the settings of customStamp annotation.
     *
     * {% codeBlock src='pdfviewer/customStampSettings/index.md' %}{% endcodeBlock %}
     *
     */

    @Property({ opacity: 1, author: 'Guest', width: 0, height: 0, left: 0, top: 0, minHeight: 0, minWidth: 0, maxWidth: 0, maxHeight: 0, isLock: false, enableCustomStamp: true, allowedInteractions: ['None'], isPrint: true, subject: '', isAddToMenu: true })
    public customStampSettings: CustomStampSettingsModel;

    /**
     * Defines the settings of distance annotation.
     *
     * {% codeBlock src='pdfviewer/distanceSettings/index.md' %}{% endcodeBlock %}
     *
     */

    @Property({ opacity: 1, fillColor: '#ffffff00', strokeColor: '#ff0000', author: 'Guest', thickness: 1, borderDashArray: [], lineHeadStartStyle: 'Closed', lineHeadEndStyle: 'Closed', annotationSelectorSettings: { selectionBorderColor: '', resizerBorderColor: 'black', resizerFillColor: '#FF4081', resizerSize: 8, selectionBorderThickness: 1, resizerShape: 'Square', selectorLineDashArray: [], resizerLocation: AnnotationResizerLocation.Corners | AnnotationResizerLocation.Edges, resizerCursorType: null }, minHeight: 0, minWidth: 0, maxWidth: 0, maxHeight: 0, isLock: false, leaderLength: 40, resizeCursorType: CursorType.move, allowedInteractions: ['None'], isPrint: true, subject: 'Distance calculation', borderStyle: BorderStyle.Solid })
    public distanceSettings: DistanceSettingsModel;

    /**
     * Defines the settings of perimeter annotation.
     *
     * {% codeBlock src='pdfviewer/perimeterSettings/index.md' %}{% endcodeBlock %}
     *
     */

    @Property({ opacity: 1, fillColor: '#ffffff00', strokeColor: '#ff0000', author: 'Guest', thickness: 1, borderDashArray: [], lineHeadStartStyle: 'Open', lineHeadEndStyle: 'Open', minHeight: 0, minWidth: 0, maxWidth: 0, maxHeight: 0, isLock: false, annotationSelectorSettings: { selectionBorderColor: '', resizerBorderColor: 'black', resizerFillColor: '#FF4081', resizerSize: 8, selectionBorderThickness: 1, resizerShape: 'Square', selectorLineDashArray: [], resizerLocation: AnnotationResizerLocation.Corners | AnnotationResizerLocation.Edges, resizerCursorType: null }, allowedInteractions: ['None'], isPrint: true, subject: 'Perimeter calculation', borderStyle: BorderStyle.Solid })
    public perimeterSettings: PerimeterSettingsModel;

    /**
     * Defines the settings of area annotation.
     *
     * {% codeBlock src='pdfviewer/areaSettings/index.md' %}{% endcodeBlock %}
     *
     */

    @Property({ opacity: 1, fillColor: '#ffffff00', strokeColor: '#ff0000', author: 'Guest', thickness: 1, minHeight: 0, minWidth: 0, maxWidth: 0, maxHeight: 0, isLock: false, annotationSelectorSettings: { selectionBorderColor: '', resizerBorderColor: 'black', resizerFillColor: '#FF4081', resizerSize: 8, selectionBorderThickness: 1, resizerShape: 'Square', selectorLineDashArray: [], resizerLocation: AnnotationResizerLocation.Corners | AnnotationResizerLocation.Edges, resizerCursorType: null }, allowedInteractions: ['None'], isPrint: true, subject: 'Area calculation', borderStyle: BorderStyle.Solid, cloudIntensity: 1, borderDashArray: [] })
    public areaSettings: AreaSettingsModel;

    /**
     * Defines the settings of radius annotation.
     *
     * {% codeBlock src='pdfviewer/radiusSettings/index.md' %}{% endcodeBlock %}
     *
     */

    @Property({ opacity: 1, fillColor: '#ffffff00', strokeColor: '#ff0000', author: 'Guest', thickness: 1, annotationSelectorSettings: { selectionBorderColor: '', resizerBorderColor: 'black', resizerFillColor: '#FF4081', resizerSize: 8, selectionBorderThickness: 1, resizerShape: 'Square', selectorLineDashArray: [], resizerLocation: AnnotationResizerLocation.Corners | AnnotationResizerLocation.Edges, resizerCursorType: null }, minHeight: 0, minWidth: 0, maxWidth: 0, maxHeight: 0, isLock: false, allowedInteractions: ['None'], isPrint: true, subject: 'Radius calculation', borderStyle: BorderStyle.Solid, cloudIntensity: 1, borderDashArray: [] })
    public radiusSettings: RadiusSettingsModel;

    /**
     * Defines the settings of volume annotation.
     *
     * {% codeBlock src='pdfviewer/volumeSettings/index.md' %}{% endcodeBlock %}
     *
     */

    @Property({ opacity: 1, fillColor: '#ffffff00', strokeColor: '#ff0000', author: 'Guest', thickness: 1, minHeight: 0, minWidth: 0, maxWidth: 0, maxHeight: 0, isLock: false, annotationSelectorSettings: { selectionBorderColor: '', resizerBorderColor: 'black', resizerFillColor: '#FF4081', resizerSize: 8, selectionBorderThickness: 1, resizerShape: 'Square', selectorLineDashArray: [], resizerLocation: AnnotationResizerLocation.Corners | AnnotationResizerLocation.Edges, resizerCursorType: null }, allowedInteractions: ['None'], isPrint: true, subject: 'Volume calculation', borderStyle: BorderStyle.Solid, cloudIntensity: 1, borderDashArray: [] })
    public volumeSettings: VolumeSettingsModel;

    /**
     * Defines the settings of stickyNotes annotation.
     *
     * {% codeBlock src='pdfviewer/stickyNotesSettings/index.md' %}{% endcodeBlock %}
     *
     */

    @Property({ author: 'Guest', opacity: 1, annotationSelectorSettings: { selectionBorderColor: '', resizerBorderColor: 'black', resizerFillColor: '#FF4081', resizerSize: 8, selectionBorderThickness: 1, resizerShape: 'Square', selectorLineDashArray: [], resizerLocation: AnnotationResizerLocation.Corners | AnnotationResizerLocation.Edges, resizerCursorType: null }, isLock: false, allowedInteractions: ['None'], isPrint: true, subject: 'Sticky Note' })
    public stickyNotesSettings: StickyNotesSettingsModel;
    /**
     * Defines the settings of free text annotation.
     *
     * {% codeBlock src='pdfviewer/freeTextSettings/index.md' %}{% endcodeBlock %}
     *
     */

    @Property({ opacity: 1, fillColor: '#ffffff00', borderColor: '#000000', author: 'Guest', borderWidth: 0, width: 151, fontSize: 16, height: 24.6, fontColor: '#000', fontFamily: 'Helvetica', defaultText: 'Type Here', textAlignment: 'Left', fontStyle: FontStyle.None, allowTextOnly: false, annotationSelectorSettings: { selectionBorderColor: '', resizerBorderColor: 'black', resizerFillColor: '#FF4081', resizerSize: 8, selectionBorderThickness: 1, resizerShape: 'Square', selectorLineDashArray: [], resizerLocation: AnnotationResizerLocation.Corners | AnnotationResizerLocation.Edges, resizerCursorType: null }, minHeight: 0, minWidth: 0, maxWidth: 0, maxHeight: 0, isLock: false, allowedInteractions: ['None'], isPrint: true, isReadonly: false, enableAutoFit: false, subject: 'Text Box', borderStyle: BorderStyle.Solid, cloudIntensity: 1 , borderDashArray: [] })
    public freeTextSettings: FreeTextSettingsModel;

    /**
     * Defines the settings of callout annotation.
     *
     * {% codeBlock src='pdfviewer/calloutSettings/index.md' %}{% endcodeBlock %}
     *
     */
    @Property({ offset: { x: 0, y: 0 }, pageNumber: 1, opacity: 1, borderColor: '#000000', borderWidth: 1, borderStyle: 'solid', author: 'Guest', fillColor: '#ffffff00', fontSize: 16, width: 151, height: 24.6, fontColor: '#000', fontFamily: 'Helvetica', defaultText: 'Type Here', textAlignment: 'Left', fontStyle: FontStyle.None, allowEditTextOnly: false, annotationSelectorSettings: { selectionBorderColor: '', resizerBorderColor: 'black', resizerFillColor: '#FF4081', resizerSize: 8, selectionBorderThickness: 1, resizerShape: 'Square', selectorLineDashArray: [], resizerLocation: AnnotationResizerLocation.Corners | AnnotationResizerLocation.Edges, resizerCursorType: null }, minHeight: 0, minWidth: 0, maxWidth: 2000, maxHeight: 2000, isLock: false, allowedInteractions: ['None'], isPrint: true, isReadonly: false, enableAutoFit: false, subject: 'Callout', calloutLines: null, lineEndingStyle: 'Open' })
    public calloutSettings: CalloutSettingsModel;

    /**
     * Defines the settings of measurement annotation.
     *
     * {% codeBlock src='pdfviewer/measurementSettings/index.md' %}{% endcodeBlock %}
     *
     */
    @Property({ conversionUnit: 'in', displayUnit: 'in', scaleRatio: 1, depth: 96 })
    public measurementSettings: MeasurementSettingsModel;

    /**
     * Defines the settings of annotation selector.
     *
     * {% codeBlock src='pdfviewer/annotationSelectorSettings/index.md' %}{% endcodeBlock %}
     *
     */

    @Property({ selectionBorderColor: '', resizerBorderColor: 'black', resizerFillColor: '#FF4081', resizerSize: 8, selectionBorderThickness: 1, resizerShape: 'Square', selectorLineDashArray: [], resizerLocation: AnnotationResizerLocation.Corners | AnnotationResizerLocation.Edges, resizerCursorType: null })
    public annotationSelectorSettings: AnnotationSelectorSettingsModel;

    /**
     * Sets the settings for the color of the text search highlight.
     *
     * {% codeBlock src='pdfviewer/textSearchColorSettings/index.md' %}{% endcodeBlock %}
     *
     */
    @Property({ searchHighlightColor: '#fdd835', searchColor: '#8b4c12' })
    public textSearchColorSettings: TextSearchColorSettingsModel;

    /**
     * Get or set the signature dialog settings for signature field.
     *
     * {% codeBlock src='pdfviewer/signatureDialogSettings/index.md' %}{% endcodeBlock %}
     *
     */
    // eslint-disable-next-line
    @Property({ displayMode: DisplayMode.Draw | DisplayMode.Text | DisplayMode.Upload, hideSaveSignature: false, isSaveSignatureChecked: false, enableSaveSignature: true })
    public signatureDialogSettings: SignatureDialogSettingsModel;

    /**
     * Get or set the signature dialog settings for initial field.
     *
     * {% codeBlock src='pdfviewer/initialDialogSettings/index.md' %}{% endcodeBlock %}
     *
     */
    // eslint-disable-next-line
    @Property({ displayMode: DisplayMode.Draw | DisplayMode.Text | DisplayMode.Upload, hideSaveSignature: false, isSaveSignatureChecked: false, enableSaveSignature: true })
    public initialDialogSettings: SignatureDialogSettingsModel;

    /**
     * Defines the settings of handWrittenSignature.
     *
     * {% codeBlock src='pdfviewer/handWrittenSignatureSettings/index.md' %}{% endcodeBlock %}
     *
     */

    @Property({ signatureItem: ['Signature', 'Initial'], saveSignatureLimit: 1, saveInitialLimit: 1, opacity: 1, strokeColor: '#000000', width: 150, height: 100, thickness: 1, annotationSelectorSettings: { selectionBorderColor: '', resizerBorderColor: 'black', resizerFillColor: '#FF4081', resizerSize: 8, selectionBorderThickness: 1, resizerShape: 'Square', selectorLineDashArray: [], resizerLocation: AnnotationResizerLocation.Corners | AnnotationResizerLocation.Edges, resizerCursorType: null }, allowedInteractions: ['None'], signatureDialogSettings: { displayMode: DisplayMode.Draw | DisplayMode.Text | DisplayMode.Upload, hideSaveSignature: false, isSaveSignatureChecked: false, enableSaveSignature: true }, initialDialogSettings: { displayMode: DisplayMode.Draw | DisplayMode.Text | DisplayMode.Upload, hideSaveSignature: false, isSaveSignatureChecked: false, enableSaveSignature: true } })
    public handWrittenSignatureSettings: HandWrittenSignatureSettingsModel;

    /**
     * Defines the ink annotation settings for PDF Viewer.It used to customize the strokeColor, thickness, opacity of the ink annotation.
     *
     * {% codeBlock src='pdfviewer/inkAnnotationSettings/index.md' %}{% endcodeBlock %}
     *
     */

    @Property({ author: 'Guest', opacity: 1, strokeColor: '#ff0000', thickness: 1, annotationSelectorSettings: { selectionBorderColor: '', resizerBorderColor: 'black', resizerFillColor: '#FF4081', resizerSize: 8, selectionBorderThickness: 1, resizerShape: 'Square', selectorLineDashArray: [], resizerLocation: AnnotationResizerLocation.Corners | AnnotationResizerLocation.Edges, resizerCursorType: null }, isLock: false, allowedInteractions: ['None'], isPrint: true, subject: 'Ink' })
    public inkAnnotationSettings: InkAnnotationSettingsModel;

    /**
     * Enable or disable Ink Eraser mode. When enabled, users can erase portions of ink annotations.
     * @default false
     */
    @Property(false)
    public enableInkEraser: boolean;

    /**
     * Sets the current eraser size for ink annotations. By default value is 20. Range: 1-20.
     * @default 20
     */
    @Property(20)
    public inkEraserSize: number;


    /**
     * Defines the settings of the annotations.
     *
     * {% codeBlock src='pdfviewer/annotationSettings/index.md' %}{% endcodeBlock %}
     *
     */

    @Property({ author: 'Guest', minHeight: 0, minWidth: 0, maxWidth: 0, maxHeight: 0, isLock: false, skipPrint: false, skipDownload: false, allowedInteractions: ['None'], subject: '' })
    public annotationSettings: AnnotationSettingsModel;

    /**
     * Defines the tile rendering settings.
     *
     * {% codeBlock src='pdfviewer/tileRenderingSettings/index.md' %}{% endcodeBlock %}
     *
     * @deprecated
     */
    @Property({ enableTileRendering: true, x: 0, y: 0 })
    public tileRenderingSettings: TileRenderingSettingsModel;

    /**
     * Defines the scroll settings.
     *
     * {% codeBlock src='pdfviewer/scrollSettings/index.md' %}{% endcodeBlock %}
     *
     */
    @Property({ delayPageRequestTimeOnScroll: 100 })
    public scrollSettings: ScrollSettingsModel;

    /**
     * Defines the read only settings.
     *
     * @default { annotations: false, formFields: false, comments: false }
     */
    @Property({ annotations: false, formFields: false, comments: false })
    public readOnlySettings: ReadOnlySettingsModel;

    /**
     * Get or set the text field settings.
     *
     * {% codeBlock src='pdfviewer/textFieldSettings/index.md' %}{% endcodeBlock %}
     *
     */
    @Property({ name: '', value: '', fontFamily: 'Helvetica', fontSize: 10, fontStyle: 'None', color: 'black', borderColor: 'black', backgroundColor: 'white', alignment: 'Left', isReadOnly: false, visibility: 'visible', maxLength: 0, isRequired: false, isPrint: true, tooltip: '', thickness: 1, isMultiline: false, isDateField: false, actions: null, customData: '' })
    public textFieldSettings: TextFieldSettingsModel;

    /**
     * Get or set the button field settings (Standalone push-button AcroForm).
     */
    @Property({ name: '', value: '', text: '', fontFamily: 'Helvetica', fontSize: 10, fontStyle: 'None', color: 'black', borderColor: '#303030', backgroundColor: 'white', alignment: 'Center', isReadOnly: false, visibility: 'visible', isRequired: false, isPrint: true, tooltip: '', thickness: 1, actions: null, customData: null })
    public buttonFieldSettings: ButtonFieldSettingsModel;

    /**
     * Get or set the password field settings.
     *
     * {% codeBlock src='pdfviewer/passwordFieldSettings/index.md' %}{% endcodeBlock %}
     *
     */
    @Property({ name: '', value: '', fontFamily: 'Helvetica', fontSize: 10, fontStyle: 'None', color: 'black', borderColor: 'black', backgroundColor: 'white', alignment: 'Left', isReadOnly: false, visibility: 'visible', maxLength: 0, isRequired: false, isPrint: true, tooltip: '', thickness: 1, customData: '' })
    public passwordFieldSettings: PasswordFieldSettingsModel;

    /**
     * Get or set the check box field settings.
     *
     * {% codeBlock src='pdfviewer/checkBoxFieldSettings/index.md' %}{% endcodeBlock %}
     *
     */
    @Property({ name: '', value: '', isChecked: false, backgroundColor: 'white', isReadOnly: false, visibility: 'visible', isPrint: true, tooltip: '', isRequired: false, thickness: 1, borderColor: 'black', customData: '' })
    public checkBoxFieldSettings: CheckBoxFieldSettingsModel;

    /**
     * Get or set the radio button field settings.
     *
     * {% codeBlock src='pdfviewer/radioButtonFieldSettings/index.md' %}{% endcodeBlock %}
     *
     */
    @Property({ name: '', value: '', isSelected: false, backgroundColor: 'white', isReadOnly: false, visibility: 'visible', isPrint: true, tooltip: '', isRequired: false, thickness: 1, borderColor: 'black', customData: '' })
    public radioButtonFieldSettings: RadioButtonFieldSettingsModel;

    /**
     * Get or set the dropdown field settings.
     *
     * {% codeBlock src='pdfviewer/DropdownFieldSettings/index.md' %}{% endcodeBlock %}
     *
     */
    @Property({ name: '', fontFamily: 'Helvetica', fontSize: 10, fontStyle: 'None', color: 'black', backgroundColor: 'white', alignment: 'Left', isReadOnly: false, visibility: 'visible', isRequired: false, isPrint: true, tooltip: '', options: [], thickness: 1, borderColor: 'black', customData: '' })
    public DropdownFieldSettings: DropdownFieldSettingsModel;

    /**
     * Get or set the listbox field settings.
     *
     * {% codeBlock src='pdfviewer/listBoxFieldSettings/index.md' %}{% endcodeBlock %}
     *
     */
    @Property({ name: '', fontFamily: 'Helvetica', fontSize: 10, fontStyle: 'None', color: 'black', backgroundColor: 'white', alignment: 'Left', isReadOnly: false, visibility: 'visible', isRequired: false, isPrint: true, tooltip: '', options: [], thickness: 1, borderColor: 'black', customData: '' })
    public listBoxFieldSettings: ListBoxFieldSettingsModel;

    /**
     * Get or set the barcode field settings.
     *
     * {% codeBlock src='pdfviewer/barcodeFieldSettings/index.md' %}{% endcodeBlock %}
     *
     */
    @Property({ name: '', pageNumber: 0, tooltip: '', symbology: 'PDF417', xDimension: 4, errorCorrectionLevel: 'Level5', valueFormat: 'TabDelimited', fields: [], includeFieldNames: true, compressData: false, customValue: '', caption: '', customData: '' })
    public barcodeFieldSettings: BarcodeFieldSettingsModel;

    /**
     * Defines the context menu settings.
     *
     * {% codeBlock src='pdfviewer/contextMenuSettings/index.md' %}{% endcodeBlock %}
     *
     */

    @Property({ contextMenuAction: 'RightClick', contextMenuItems: [ContextMenuItem.Comment, ContextMenuItem.Copy, ContextMenuItem.Cut, ContextMenuItem.Delete, ContextMenuItem.Highlight, ContextMenuItem.Paste, ContextMenuItem.Properties, ContextMenuItem.ScaleRatio, ContextMenuItem.Strikethrough, ContextMenuItem.Underline, ContextMenuItem.Squiggly, ContextMenuItem.TextRedact] })
    public contextMenuSettings: ContextMenuSettingsModel;
    /**
     * Defines the custom context menu items.
     *
     * @private
     */
    @Property([])
    public customContextMenuItems: MenuItemModel[];
    /**
     * Defines the custom context menu items.
     *
     * @private
     */
    @Property(false)
    public disableDefaultContextMenu: boolean;
    /**
     * Defines the custom context menu items.
     *
     * @private
     */
    @Property(false)
    public showCustomContextMenuBottom: boolean;
    /**
     * Defines a set of custom commands and binds them with a set of desired key gestures.
     *
     * {% codeBlock src='pdfviewer/commandManager/index.md' %}{% endcodeBlock %}
     *
     * @default {}
     */
    @Complex<CommandManagerModel>({}, CommandManager)
    public commandManager: CommandManagerModel;
    /**
     * @private
     */
    public viewerBase: PdfViewerBase;
    /**
     * @private
     */
    private syncManager: SyncManager;
    /**
     * @private
     */
    public drawing: Drawing;
    /**
     * @private
     */
    /**
     * Defines the collection of selected items, size and position of the selector
     *
     * @default {}
     */
    @Complex<SelectorModel>({}, Selector)
    public selectedItems: SelectorModel;
    /**
     * @private
     */
    public adornerSvgLayer: SVGSVGElement;

    /**
     * @private
     */
    public zIndex: number = -1;
    /**
     * @private
     */
    public nameTable: Record<string, PdfAnnotationBaseModel | PdfFormFieldBaseModel> = {};
    /**   @private  */
    public clipboardData: ClipBoardObject = {};

    /**
     * @private
     */
    public zIndexTable: ZOrderPageTable[] = [];

    /**
     * @private
     */
    public navigationModule: Navigation;
    /**
     * @private
     */
    public toolbarModule: Toolbar;
    /**
     * @private
     */
    public magnificationModule: Magnification;
    /**
     * @private
     */
    public linkAnnotationModule: LinkAnnotation;
    /** @hidden */
    public localeObj: L10n;
    /**
     * @private
     */
    public thumbnailViewModule: ThumbnailView;
    /**
     * @private
     */
    public bookmarkViewModule: BookmarkView;
    /**
     * @private
     */
    public layerViewModule: LayerView;
    /**
     * @private
     */
    public textSelectionModule: TextSelection;
    /**
     * @private
     */
    public textSearchModule: TextSearch;
    /**
     * @private
     */
    public semanticTextComparisonModule: SemanticTextComparison;
    /**
     * @private
     */
    public printModule: Print;
    /**
     * @private
     */
    public annotationModule: Annotation;
    /**
     * @private
     */
    public formFieldsModule: FormFields;
    /**
     * @private
     */
    public formDesignerModule: FormDesigner;
    /**
     * @private
     */
    public accessibilityTagsModule: AccessibilityTags;
    /**
     * @private
     */
    public pdfRendererModule: PdfRenderer;
    /**
     * @private
     */
    public pageOrganizerModule: PageOrganizer;
    /**
     * @private
     */
    public isTextSelectionStarted: boolean = false;
    /**
     * @private
     */

    public _dotnetInstance: any;
    /**
     * Gets the bookmark view object of the pdf viewer.
     *
     * @asptype BookmarkView
     * @blazorType BookmarkView
     * @returns { BookmarkView } - Bookmark view module
     */
    public get bookmark(): BookmarkView {
        return this.bookmarkViewModule;
    }

    /**
     * Gets the layer view object of the pdf viewer.
     *
     * @asptype LayerView
     * @blazorType LayerView
     * @returns { LayerView } - Layer view module
     */
    public get layer(): LayerView {
        return this.layerViewModule;
    }

    /**
     * Gets the print object of the pdf viewer.
     *
     * @asptype Print
     * @blazorType Print
     * @returns { Print } - Print module
     */
    public get print(): Print {
        return this.printModule;
    }

    /**
     * Gets the magnification object of the pdf viewer.
     *
     * @asptype Magnification
     * @blazorType Magnification
     * @returns { Magnification } - Magnification module
     */
    public get magnification(): Magnification {
        return this.magnificationModule;
    }
    /**
     * Gets the navigation object of the pdf viewer.
     *
     * @asptype Navigation
     * @blazorType Navigation
     * @returns { Navigation } - Navigation module
     */
    public get navigation(): Navigation {
        return this.navigationModule;
    }

    /**
     * Gets the text search object of the pdf viewer.
     *
     * @asptype TextSearch
     * @blazorType TextSearch
     * @returns { TextSearch } - Text search module
     */
    public get textSearch(): TextSearch {
        return this.textSearchModule;
    }

    /**
     * Gets the toolbar object of the pdf viewer.
     *
     * @asptype Toolbar
     * @blazorType Toolbar
     * @returns { Toolbar } - Toolbar module
     */
    public get toolbar(): Toolbar {
        return this.toolbarModule;
    }

    /**
     * Gets the thumbnail-view object of the pdf viewer.
     *
     * @asptype ThumbnailView
     * @blazorType ThumbnailView
     * @returns { ThumbnailView } - Thumbnail view module
     */
    public get thumbnailView(): ThumbnailView {
        return this.thumbnailViewModule;
    }

    /**
     * Gets the annotation object of the pdf viewer.
     *
     * @asptype Annotation
     * @blazorType Annotation
     * @returns { Annotation } - Annotation module
     */
    public get annotation(): Annotation {
        return this.annotationModule;
    }
    /**
     * Gets the FormDesigner object of the pdf viewer.
     *
     * @asptype FormDesigner
     * @blazorType FormDesigner
     * @returns { FormDesigner } - Form designer module
     */
    public get formDesigner(): FormDesigner {
        return this.formDesignerModule;
    }

    /**
     * Gets the TextSelection object of the pdf viewer.
     *
     * @asptype TextSelection
     * @blazorType TextSelection
     * @returns { TextSelection } - Text selection module
     */
    public get textSelection(): TextSelection {
        return this.textSelectionModule;
    }

    /**
     * Gets the Accessibility Tags object of the pdf viewer.
     *
     * @asptype AccessibilityTags
     * @blazorType AccessibilityTags
     * @returns { AccessibilityTags } - Accessibility tags module
     */
    public get accessibilityTags(): AccessibilityTags {
        return this.accessibilityTagsModule;
    }

    /**
     * Gets the Pdf renderer object of the pdf renderer.
     *
     * @asptype PdfRenderer
     * @blazorType PdfRenderer
     * @returns { PdfRenderer } - Pdf renderer module
     * @private
     */
    public get pdfRenderer(): PdfRenderer {
        return this.pdfRendererModule;
    }

    /**
     * Gets the page organizer object of the PDF Viewer.
     *
     * @asptype PageOrganizer
     * @blazorType PageOrganizer
     * @returns { PageOrganizer } - Page organizer module
     */
    public get pageOrganizer(): PageOrganizer {
        return this.pageOrganizerModule;
    }

    /**
     * Triggers during the creation of the PDF viewer component.
     *
     * @event created
     * @blazorProperty 'Created'
     */
    @Event()
    public created: EmitType<void>;

    /**
     * Triggers after loading the Pdfium resources.
     *
     * @event resourcesLoaded
     */
    @Event()
    public resourcesLoaded: EmitType<void>;

    /**
     * Triggers while loading document into PDF viewer.
     *
     * @event documentLoad
     * @blazorProperty 'DocumentLoaded'
     */
    @Event()
    public documentLoad: EmitType<LoadEventArgs>;

    /**
     * Triggers while closing the document.
     *
     * @event documentUnload
     * @blazorProperty 'DocumentUnloaded'
     */
    @Event()
    public documentUnload: EmitType<UnloadEventArgs>;

    /**
     * Triggers while document loading failed in PdfViewer.
     *
     * @event documentLoadFailed
     * @blazorProperty 'DocumentLoadFailed'
     */
    @Event()
    public documentLoadFailed: EmitType<LoadFailedEventArgs>;

    /**
     * Triggers when the AJAX request is failed.
     *
     * @event ajaxRequestFailed
     * @blazorProperty 'AjaxRequestFailed'
     */
    @Event()
    public ajaxRequestFailed: EmitType<AjaxRequestFailureEventArgs>;

    /**
     * Triggers on successful AJAX request.
     *
     * @event ajaxRequestSuccess
     */
    @Event()
    public ajaxRequestSuccess: EmitType<AjaxRequestSuccessEventArgs>;
    /**
     * Triggers upon completion of page rendering.
     *
     * @event pageRenderComplete
     */
    @Event()
    public pageRenderComplete : EmitType<PageRenderCompleteEventArgs>;
    /**
     * Triggers when validation is failed.
     *
     * @event validateFormFields
     * @blazorProperty 'validateFormFields'
     */
    @Event()
    public validateFormFields: EmitType<ValidateFormFieldsArgs>;

    /**
     * Triggers when the mouse click is performed over the page of the PDF document.
     *
     * @event pageClick
     * @blazorProperty 'OnPageClick'
     */
    @Event()
    public pageClick: EmitType<PageClickEventArgs>;

    /**
     * Triggers when there is change in current page number.
     *
     * @event pageChange
     * @blazorProperty 'PageChanged'
     */
    @Event()
    public pageChange: EmitType<PageChangeEventArgs>;

    /**
     * Triggers when a hyperlink in a PDF document is clicked.
     *
     * @event hyperlinkClick
     * @blazorProperty 'OnHyperlinkClick'
     */
    @Event()
    public hyperlinkClick: EmitType<HyperlinkClickEventArgs>;

    /**
     * Triggers when hyperlink in a PDF document is hovered.
     *
     * @event hyperlinkMouseOver
     * @blazorProperty 'OnHyperlinkMouseOver'
     */
    @Event()
    public hyperlinkMouseOver: EmitType<HyperlinkMouseOverArgs>;

    /**
     * Triggers When the magnification value changes.
     *
     * @event zoomChange
     * @blazorProperty 'ZoomChanged'
     */
    @Event()
    public zoomChange: EmitType<ZoomChangeEventArgs>;

    /**
     * Triggers when an annotation is added to a PDF document's page.
     *
     * @event annotationAdd
     * @blazorProperty 'AnnotationAdded'
     */
    @Event()
    public annotationAdd: EmitType<AnnotationAddEventArgs>;

    /**
     * Triggers when an annotation is removed from a PDF document's page.
     *
     * @event annotationRemove
     * @blazorProperty 'AnnotationRemoved'
     */
    @Event()
    public annotationRemove: EmitType<AnnotationRemoveEventArgs>;

    /**
     * Triggers when the annotation's property is modified on a PDF document page.
     *
     * @event annotationPropertiesChange
     * @blazorProperty 'AnnotationPropertiesChanged'
     */
    @Event()
    public annotationPropertiesChange: EmitType<AnnotationPropertiesChangeEventArgs>;

    /**
     * Triggers after any annotation add, modify, or delete action.
     * This event is now private; use `documentChanged` event instead for all collaboration events.
     *
     * @event annotationChanged
     */
    @Event()
    public annotationChanged: EmitType<AnnotationChangedEventArgs>;

    /**
     * Triggers when an annotation is resized over the page of a PDF document.
     *
     * @event annotationResize
     * @blazorProperty 'AnnotationResized'
     */
    @Event()
    public annotationResize: EmitType<AnnotationResizeEventArgs>;

    /**
     * Triggers when a signature is added to a page of a PDF document.
     *
     * @event addSignature
     */
    @Event()
    public addSignature: EmitType<AddSignatureEventArgs>;

    /**
     * Triggers when the signature is removed from the page of a PDF document.
     *
     * @event removeSignature
     */
    @Event()
    public removeSignature: EmitType<RemoveSignatureEventArgs>;

    /**
     * Triggers when a signature is moved across the page of a PDF document.
     *
     * @event moveSignature
     */
    @Event()
    public moveSignature: EmitType<MoveSignatureEventArgs>;

    /**
     * Triggers when the property of the signature is changed in the page of the PDF document.
     *
     * @event signaturePropertiesChange
     */
    @Event()
    public signaturePropertiesChange: EmitType<SignaturePropertiesChangeEventArgs>;

    /**
     * Triggers when the signature is resized and placed on a page of a PDF document.
     *
     * @event resizeSignature
     */
    @Event()
    public resizeSignature: EmitType<ResizeSignatureEventArgs>;

    /**
     * Triggers when signature is selected over the page of the PDF document.
     *
     * @event signatureSelect
     */
    @Event()
    public signatureSelect: EmitType<SignatureSelectEventArgs>;

    /**
     * Triggers when signature is unselected over the page of the PDF document.
     *
     * @event signatureUnselect
     */
    @Event()
    public signatureUnselect: EmitType<SignatureUnselectEventArgs>;

    /**
     * Triggers when an annotation is selected over the page of the PDF document.
     *
     * @event annotationSelect
     * @blazorProperty 'AnnotationSelected'
     */
    @Event()
    public annotationSelect: EmitType<AnnotationSelectEventArgs>;

    /**
     * Triggers when an annotation is unselected over the page of the PDF document.
     *
     * @event annotationUnSelect
     * @blazorProperty 'AnnotationUnSelect'
     */
    @Event()
    public annotationUnSelect: EmitType<AnnotationUnSelectEventArgs>;

    /**
     * Triggers when the annotation is double clicked.
     *
     * @event annotationDoubleClick
     * @blazorProperty 'OnAnnotationDoubleClick'
     */
    @Event()
    public annotationDoubleClick: EmitType<AnnotationDoubleClickEventArgs>;

    /**
     * Triggers when an annotation is moved over the page of the PDF document.
     *
     * @event annotationMove
     * @blazorProperty 'AnnotationMoved'
     */
    @Event()
    public annotationMove: EmitType<AnnotationMoveEventArgs>;

    /**
     * Triggers while moving an annotation.
     *
     * @event annotationMoving
     * @blazorProperty 'AnnotationMoving'
     */
    @Event()
    public annotationMoving: EmitType<AnnotationMovingEventArgs>;

    /**
     * Triggers when the mouse is moved over the annotation object.
     *
     * @event annotationMouseover
     */
    @Event()
    public annotationMouseover: EmitType<AnnotationMouseoverEventArgs>;

    /**
     * Triggers when the user mouse moves away from the annotation object.
     *
     * @event annotationMouseLeave
     */
    @Event()
    public annotationMouseLeave: EmitType<AnnotationMouseLeaveEventArgs>;

    /**
     * Triggers when moving the mouse over the page.
     *
     * @event pageMouseover
     */
    @Event()
    public pageMouseover: EmitType<PageMouseoverEventArgs>;

    /**
     * Triggers when an imported annotation started to appear in the PDF document.
     *
     * @event importStart
     * @blazorProperty 'ImportStarted'
     */
    @Event()
    public importStart: EmitType<ImportStartEventArgs>;

    /**
     * Triggers when an exported annotation started in the PDF Viewer.
     *
     * @event exportStart
     * @blazorProperty 'ExportStarted'
     */
    @Event()
    public exportStart: EmitType<ExportStartEventArgs>;

    /**
     * Triggers when the annotations in a PDF document are successfully imported.
     *
     * @event importSuccess
     * @blazorProperty 'ImportSucceed'
     */
    @Event()
    public importSuccess: EmitType<ImportSuccessEventArgs>;

    /**
     * Triggers when the annotations in a PDF document are successfully exported.
     *
     * @event exportSuccess
     * @blazorProperty 'ExportSucceed'
     */
    @Event()
    public exportSuccess: EmitType<ExportSuccessEventArgs>;

    /**
     * Triggers when the annotations imports in a PDF document fails.
     *
     * @event importFailed
     * @blazorProperty 'ImportFailed'
     */
    @Event()
    public importFailed: EmitType<ImportFailureEventArgs>;

    /**
     * Triggers when the annotations export in a PDF document fails.
     *
     * @event exportFailed
     * @blazorProperty 'ExportFailed'
     */
    @Event()
    public exportFailed: EmitType<ExportFailureEventArgs>;

    /**
     * Triggers when an text extraction is completed in the PDF Viewer.
     *
     * @event extractTextCompleted
     * @blazorProperty 'ExtractTextCompleted'
     */
    @Event()
    public extractTextCompleted: EmitType<ExtractTextCompletedEventArgs>;

    /**
     * Triggers when the thumbnail in the PDF Viewer's thumbnail panel is clicked.
     *
     * @event thumbnailClick
     * @blazorProperty 'OnThumbnailClick'
     */
    @Event()
    public thumbnailClick: EmitType<ThumbnailClickEventArgs>;

    /**
     * Triggers when the bookmark is clicked in the PDF Viewer's bookmark panel.
     *
     * @event bookmarkClick
     * @blazorProperty 'BookmarkClick'
     */
    @Event()
    public bookmarkClick: EmitType<BookmarkClickEventArgs>;

    /**
     * Triggers when custom toolbar item is clicked.
     *
     * @event toolbarClick
     * @blazorProperty 'ToolbarClick'
     */
    @Event()
    public toolbarClick: EmitType<ClickEventArgs>;

    /**
     * Triggers when the text selection is initiated.
     *
     * @event textSelectionStart
     * @blazorProperty 'OnTextSelectionStart'
     */
    @Event()
    public textSelectionStart: EmitType<TextSelectionStartEventArgs>;

    /**
     * Triggers when the text selection is complete.
     *
     * @event textSelectionEnd
     * @blazorProperty 'OnTextSelectionEnd'
     */
    @Event()
    public textSelectionEnd: EmitType<TextSelectionEndEventArgs>;

    /**
     * Triggers when the download action is initiated.
     *
     * @event downloadStart
     * @blazorProperty 'DownloadStart'
     */
    @Event()
    public downloadStart: EmitType<DownloadStartEventArgs>;

    /**
     * Triggers when the button is clicked.
     * @private
     * @deprecated This property renamed into "formFieldClick"
     * @event buttonFieldClick
     * @blazorProperty 'ButtonFieldClick'
     */
    @Event()
    public buttonFieldClick: EmitType<ButtonFieldClickEventArgs>;

    /**
     * Triggers when the form field is selected.
     *
     * @event formFieldClick
     * @blazorProperty 'FormFieldClick'
     */
    @Event()
    public formFieldClick: EmitType<FormFieldClickArgs>;

    /**
     * Triggers when the download actions are completed.
     *
     * @event downloadEnd
     * @blazorProperty 'DownloadEnd'
     */
    @Event()
    public downloadEnd: EmitType<DownloadEndEventArgs>;

    /**
     * Triggers when the print action is initiated.
     *
     * @event printStart
     * @blazorProperty 'PrintStart'
     */
    @Event()
    public printStart: EmitType<PrintStartEventArgs>;

    /**
     * Triggers when the print actions are completed.
     *
     * @event printEnd
     * @blazorProperty 'PrintEnd'
     */
    @Event()
    public printEnd: EmitType<PrintEndEventArgs>;

    /**
     * Triggers when the text search is initiated.
     *
     * @event textSearchStart
     * @blazorProperty 'OnTextSearchStart'
     */
    @Event()
    public textSearchStart: EmitType<TextSearchStartEventArgs>;

    /**
     * Triggers when the text search is completed.
     *
     * @event textSearchComplete
     * @blazorProperty 'OnTextSearchComplete'
     */
    @Event()
    public textSearchComplete: EmitType<TextSearchCompleteEventArgs>;

    /**
     * Triggers when the text search text is highlighted.
     *
     * @event textSearchHighlight
     * @blazorProperty 'OnTextSearchHighlight'
     */
    @Event()
    public textSearchHighlight: EmitType<TextSearchHighlightEventArgs>;

    /**
     * Triggers before the data is sent to the server.
     *
     * @event ajaxRequestInitiate
     */
    @Event()
    public ajaxRequestInitiate: EmitType<AjaxRequestInitiateEventArgs>;
    /**
     * Triggers upon the initiation of page rendering.
     *
     * @event pageRenderInitiate
     */
    @Event()
    public pageRenderInitiate: EmitType<PageRenderInitiateEventArgs>;

    /**
     * Triggers when a comment for the annotation is added to the comment panel.
     *
     * @event commentAdd
     * @blazorProperty 'commentAdd'
     */
    @Event()
    public commentAdd: EmitType<CommentEventArgs>;

    /**
     * Triggers when the comment for the annotation in the comment panel is edited.
     *
     * @event commentEdit
     * @blazorProperty 'commentEdit'
     */
    @Event()
    public commentEdit: EmitType<CommentEventArgs>;

    /**
     * Triggers when the comment for the annotation in the comment panel is deleted.
     *
     * @event commentDelete
     * @blazorProperty 'commentDelete'
     */
    @Event()
    public commentDelete: EmitType<CommentEventArgs>;

    /**
     * Triggers when the comment for the annotation in the comment panel is selected.
     *
     * @event commentSelect
     * @blazorProperty 'commentSelect
     */
    @Event()
    public commentSelect: EmitType<CommentEventArgs>;

    /**
     * Triggers when the annotation's comment for status is changed in the comment panel.
     *
     * @event commentStatusChanged
     * @blazorProperty 'commentStatusChanged'
     */
    @Event()
    public commentStatusChanged: EmitType<CommentEventArgs>;

    /**
     * Triggers before adding a text in the freeText annotation.
     *
     * @event beforeAddFreeText
     * @blazorProperty 'beforeAddFreeText'
     */
    @Event()
    public beforeAddFreeText: EmitType<BeforeAddFreeTextEventArgs>;

    /**
     * Triggers when focus out from the form fields.
     *
     * @event formFieldFocusOut
     * @blazorProperty 'formFieldFocusOut'
     */
    @Event()
    public formFieldFocusOut: EmitType<FormFieldFocusOutEventArgs>;

    /**
     * Triggers when a Signature or Initial dialog is created and initialized.
     *
     * @event signatureDialogCreated
     * @blazorProperty 'signatureDialogCreated'
     */
    @Event()
    public signatureDialogCreated: EmitType<SignatureDialogEventArgs>;
    /**
     * Triggers before a Signature or Initial dialog is opened. Set `cancel` to true to prevent opening.
     *
     * @event signatureDialogBeforeOpen
     * @blazorProperty 'signatureDialogBeforeOpen'
     */
    @Event()
    public signatureDialogBeforeOpen: EmitType<SignatureDialogEventArgs>;
    /**
     * Triggers after a Signature or Initial dialog has been successfully opened.
     *
     * @event signatureDialogAfterOpen
     * @blazorProperty 'signatureDialogAfterOpen'
     */
    @Event()
    public signatureDialogAfterOpen: EmitType<SignatureDialogEventArgs>;
    /**
     * Triggers before a Signature or Initial dialog is closed. Set `cancel` to true to prevent closing.
     *
     * @event signatureDialogBeforeClose
     * @blazorProperty 'signatureDialogBeforeClose'
     */
    @Event()
    public signatureDialogBeforeClose: EmitType<SignatureDialogEventArgs>;
    /**
     * Triggers after a Signature or Initial dialog has been successfully closed.
     *
     * @event signatureDialogAfterClose
     * @blazorProperty 'signatureDialogAfterClose'
     */
    @Event()
    public signatureDialogAfterClose: EmitType<SignatureDialogEventArgs>;
    /**
     * Triggers when the Create button is clicked in a Signature or Initial dialog. Set `cancel` to true to prevent the create action.
     *
     * @event signatureDialogCreateButtonClick
     * @blazorProperty 'signatureDialogCreateButtonClick'
     */
    @Event()
    public signatureDialogCreateButtonClick: EmitType<SignatureDialogEventArgs>;
    /**
     * Triggers when the Cancel button is clicked in a Signature or Initial dialog. Set `cancel` to true to prevent the cancel action and keep the dialog open.
     *
     * @event signatureDialogCancelButtonClick
     * @blazorProperty 'signatureDialogCancelButtonClick'
     */
    @Event()
    public signatureDialogCancelButtonClick: EmitType<SignatureDialogEventArgs>;
    /**
     * Triggers when the Clear button is clicked in a Signature or Initial dialog. Set `cancel` to true to prevent clearing the current input.
     *
     * @event signatureDialogClearButtonClick
     * @blazorProperty 'signatureDialogClearButtonClick'
     */
    @Event()
    public signatureDialogClearButtonClick: EmitType<SignatureDialogEventArgs>;
    /**
     * Triggers when the selected tab changes among Draw, Text, and Upload in a Signature or Initial dialog.
     * Set `cancel` to true to prevent the tab-change action.
     *
     * @event signatureDialogTabChange
     * @blazorProperty 'signatureDialogTabChange'
     */
    @Event()
    public signatureDialogTabChange: EmitType<SignatureDialogTabChangeEventArgs>;

    /**
     * Triggers when a form field is added.
     *
     * @event formFieldAdd
     * @blazorProperty 'formFieldAdd'
     */
    @Event()
    public formFieldAdd: EmitType<FormFieldAddArgs>;

    /**
     * Triggers when a form field is removed.
     *
     * @event formFieldRemove
     * @blazorProperty 'formFieldRemove'
     */
    @Event()
    public formFieldRemove: EmitType<FormFieldRemoveArgs>;

    /**
     * Triggers when a property of form field is changed.
     *
     * @event formFieldPropertiesChange
     * @blazorProperty 'formFieldPropertiesChange'
     */
    @Event()
    public formFieldPropertiesChange: EmitType<FormFieldPropertiesChangeArgs>;

    /**
     * Fired after a form field is created, modified, or deleted while in designer mode.
     *
     * @event formFieldChanged
     */
    @Event()
    public formFieldChanged: EmitType<FormFieldChangedEventArgs>;

    /**
     * Triggers when the mouse cursor leaves the form field.
     *
     * @event formFieldMouseLeave
     * @blazorProperty 'formFieldMouseLeave'
     */
    @Event()
    public formFieldMouseLeave: EmitType<FormFieldMouseLeaveArgs>;

    /**
     * Triggers when the mouse cursor is over a form field.
     *
     * @event formFieldMouseover
     * @blazorProperty 'formFieldMouseover'
     */
    @Event()
    public formFieldMouseover: EmitType<FormFieldMouseoverArgs>;

    /**
     * Triggers when a form field is moved.
     *
     * @event formFieldMove
     * @blazorProperty 'formFieldMove'
     */
    @Event()
    public formFieldMove: EmitType<FormFieldMoveArgs>;

    /**
     * Triggers when a form field is resized.
     *
     * @event formFieldResize
     * @blazorProperty 'formFieldResize'
     */
    @Event()
    public formFieldResize: EmitType<FormFieldResizeArgs>;

    /**
     * Triggers when a form field is selected.
     *
     * @event formFieldSelect
     * @blazorProperty 'formFieldSelect'
     */
    @Event()
    public formFieldSelect: EmitType<FormFieldSelectArgs>;

    /**
     * Triggers when a form field is unselected.
     *
     * @event formFieldUnselect
     * @blazorProperty 'formFieldUnselect'
     */
    @Event()
    public formFieldUnselect: EmitType<FormFieldUnselectArgs>;

    /**
     * Triggers when the form field is double-clicked.
     *
     * @event formFieldDoubleClick
     * @blazorProperty 'formFieldDoubleClick'
     */
    @Event()
    public formFieldDoubleClick: EmitType<FormFieldDoubleClickArgs>;

    /**
     * Fires when a custom context menu option is selected.
     *
     * @event customContextMenuSelect
     */
    @Event()
    public customContextMenuSelect: EmitType<CustomContextMenuSelectEventArgs>

    /**
     * Fires before the custom context menu option is opened.
     *
     * @event customContextMenuBeforeOpen
     */
    @Event()
    public customContextMenuBeforeOpen: EmitType<CustomContextMenuBeforeOpenEventArgs>

    /**
     * Triggers when the customized keyboard command keys are pressed.
     *
     * @event keyboardCustomCommands
     */
    @Event()
    public keyboardCustomCommands: EmitType<KeyboardCustomCommandsEventArgs>;

    /**
     * Triggers when the page organizer save as triggered.
     *
     * @event pageOrganizerSaveAs
     */
    @Event()
    public pageOrganizerSaveAs: EmitType<PageOrganizerSaveAsEventArgs>;

    /**
     * Triggers when the page organizer save is triggered.
     * This event is now private; use `documentChanged` event instead for all collaboration events.
     *
     * @event pageOrganizerSaved
     */
    @Event()
    public pageOrganizerSaved: EmitType<PageOrganizerSavedEventArgs>;

    /* eslint-disable max-len */
    /**
     * Triggers for all collaborative editing actions: annotation changes, form field changes, and page organizer save events.
     * This unified event consolidates the functionality of annotationChanged, formFieldChanged, and pageOrganizerSaved events.
     * Subscribe to this event to handle all collaboration-related changes in a single handler.
     *
     * @event documentChanged
     */
    @Event()
    public documentChanged: EmitType<AnnotationChangedEventArgs | FormFieldChangedEventArgs | PageOrganizerSavedEventArgs | FormFieldFocusOutEventArgs>;
    /* eslint-enable max-len */

    /**
     * Triggers when the zoom level changes in the Page Organizer view.
     *
     * This event provides details about the previous and current zoom values
     */
    @Event()
    public pageOrganizerZoomChanged: EmitType<PageOrganizerZoomChangedEventArgs>

    /**
     * Triggers when a new layer or layer group is added.
     *
     * @event layerAdded
     */
    @Event()
    public layerAdded: EmitType<LayerAddedEventArgs>;

    /**
     * Triggers when a layer or layer group is removed.
     *
     * @event layerRemoved
     */
    @Event()
    public layerRemoved: EmitType<LayerRemovedEventArgs>;

    /**
     * Triggers when a layer is moved within the layer hierarchy.
     *
     * @event layerMoved
     */
    @Event()
    public layerMoved: EmitType<LayerMovedEventArgs>;

    /**
     * Triggers before the visibility state of a layer changes.
     * Set cancel to true to prevent the operation.
     *
     * @event layerVisibilityChanging
     */
    @Event()
    public layerVisibilityChanging: EmitType<LayerVisibilityChangingEventArgs>;

    /**
     * Triggers after the visibility state of a layer changes.
     *
     * @event layerVisibilityChanged
     */
    @Event()
    public layerVisibilityChanged: EmitType<LayerVisibilityChangedEventArgs>;

    /**
     * Triggers after one or more properties of a layer are updated.
     *
     * @event layerPropertyChanged
     */
    @Event()
    public layerPropertyChanged: EmitType<LayerPropertyChangedEventArgs>;

    /**
     * PDF document annotation collection.
     *
     * @private
     * @deprecated
     */
    @Collection<PdfAnnotationBaseModel>([], PdfAnnotationBase)
    public annotationObjects: PdfAnnotationBaseModel[];

    /**
     * PDF document form fields collection.
     *
     * @private
     * @deprecated
     */
    @Collection<PdfFormFieldBaseModel>([], PdfFormFieldBase)
    public formFields: PdfFormFieldBaseModel[];

    /**
     * @private
     */
    public annotationsCollection: Map<string, IPageAnnotations[]> = new Map();

    private temporaryAnnotationState: StoreAnnotationState;
    /**
     * @private
     */
    public temporaryFormFieldState: StoreFormFieldState;
    /**
     * @private
     */
    public storePageData: { pageRotation: number[]; pageSizes: ISize[] };
    /**
     * @private
     */
    public isClearCollections: boolean = false;
    /**
     * @private
     */
    private renderedFormFields: PdfRenderedFields[] = [];

    /**
     * @private
     */
    public isInsertBefore: boolean = false;
    /**
     * @private
     */
    public isViewerRefresh: boolean = false;
    /**
     * @private
     */
    public signCount: number = 0;

    /**
     * @private
     * @deprecated
     */
    public tool: string;

    /**
     * @private
     */
    public touchPadding: number = 10;

    /**
     * @private
     */
    public paddingDifferenceValue: number = 10;

    /**
     * store the drawing objects.
     *
     * @private
     * @deprecated
     */
    @Property()
    public drawingObject: PdfAnnotationBaseModel;

    constructor(options?: PdfViewerModel, element?: string | HTMLElement) {
        super(options, <HTMLElement | string>element);
        this.viewerBase = new PdfViewerBase(this);
        this.drawing = new Drawing(this);
        this.pdfRendererModule = new PdfRenderer(this, this.viewerBase);
        // Expose the deprecated collections as own enumerable properties (as before the
        // `annotations`/`signatures` rename) so they survive serialization of the instance.
        Object.defineProperty(this, 'annotationCollection', {
            get: (): IAnnotationItem[] => this._annotations,
            set: (value: IAnnotationItem[]) => { this._annotations = value; },
            enumerable: true,
            configurable: true
        });
        Object.defineProperty(this, 'signatureCollection', {
            get: (): PdfSignAnnotation[] => this._signatures,
            set: (value: PdfSignAnnotation[]) => { this._signatures = value; },
            enumerable: true,
            configurable: true
        });
    }

    protected preRender(): void {
        initializeTelemetry('PDFViewer');
        this.localeObj = new L10n(this.getModuleName(), this.defaultLocale, this.locale);
        if (!isNullOrUndefined(this.element) && this.element.id === ''){
            //Set unique id, if id is empty
            this.element.id = this.getUniqueElementId();
        }
        if (Browser.isDevice){
            //EJ2-63562 - Reduced the touchPadding of mobile devices to 16 to improve selection of fields without affecting resizing ability.
            this.touchPadding = 16;
        }
        this.updateLocalStorage(this.enableLocalStorage);
        if (this.customStampSettings) {
            const css: CustomStampSettingsModel = this.customStampSettings;
            css.isAddToMenu = css.isAddToMenu !== false;
            css.enableCustomStamp = css.enableCustomStamp !== false;
        }
    }
    private getUniqueElementId(): string{
        return 'pdfViewer_' + Date.now().toString(36) + Math.random().toString(36).substring(2);
    }

    private initializePdfiumModule(fontCollection: { [key: string]: any }): void {
        this.viewerBase.pdfViewerRunner.addTask({
            url: this.getScriptPathForPlatform(),
            fonts: fontCollection,
            message: 'initialLoading'
        }, TaskPriorityLevel.High);
    }

    protected render(): void {
        if (this.enableHtmlSanitizer && this.serviceUrl) {
            this.serviceUrl = SanitizeHtmlHelper.sanitize(this.serviceUrl);
        }
        if (isNullOrUndefined(this.serviceUrl) || this.serviceUrl === '') {
            this.viewerBase.clientSideRendering = true;
        }
        if (this.viewerBase.clientSideRendering) {
            // eslint-disable-next-line
            const proxy: PdfViewer = this;
            const workerBob: Blob = new Blob([PdfiumRunner.toString().replace(/^[^{]*{([\s\S]*)}$/m, '$1')], { type: 'text/javascript' });
            const workerBlobUrl: string = URL.createObjectURL(workerBob);
            (window as any)['pdfViewerRunner_' + this.element.id] = this.viewerBase.pdfViewerRunner = new PdfiumTaskScheduler(workerBlobUrl, proxy);
            if (this.customFonts && this.customFonts.length > 0) {
                PdfViewerUtils.fetchCustomFonts(this.customFonts,
                                                this.getScriptPathForPlatform()).then((fontCollection: { [key: string]: any }) => {
                    this.pdfRenderer.FallbackFontCollection = fontCollection;
                    this.initializePdfiumModule(fontCollection);
                });
            }
            else {
                this.initializePdfiumModule({});
            }
            this.viewerBase.pdfViewerRunner.onMessage('loaded', function (event: any): void {
                if (event.data.message === 'loaded') {
                    proxy.renderComponent();
                    proxy.fireResourcesLoaded();
                }
            });
        } else {
            this.renderComponent();
        }
    }

    /**
     * Exports the specified page as a Base64-encoded image string.
     *
     * @param {number} pageIndex -  The index of the page to export.
     * @param {Size} [size] - Specifies the width and height of the image. If not specified, the default size will be used.
     * @param {number} [size.width] - The width of the image.
     * @param {number} [size.height] - The height of the image.
     * @returns { Promise<string> } - Returns the Base64-encoded string representing the image of the specified page.
     * @private
     */
    public exportAsImage(pageIndex: number, size?: Size): Promise<string> {
        initializeTelemetryFeature('Export As Image', 'PDFViewer');
        let image: Promise<string>;
        if (!isNullOrUndefined(size)) {
            image = this.pdfRendererModule.exportAsImagewithSize(pageIndex, size);
        } else {
            image = this.pdfRendererModule.exportAsImage(pageIndex);
        }
        return image;
    }

    /**
     * Exports the range of pages as Base64-encoded image strings.
     *
     * @param {number} startIndex - The index of the first page to export.
     * @param {number} endIndex - The index of the last page to export.
     * @param {Size} [size] - Specifies the width and height of the image. If not specified, the default size will be used.
     * @param {number} [size.width] - The width of the image.
     * @param {number} [size.height] - The height of the image.
     * @returns { Promise<string[]> } - An array of Base64-encoded strings, each representing the image of a page within the specified range.
     * @private
     */
    public exportAsImages(startIndex: number, endIndex: number, size?: Size): Promise<string[]> {
        initializeTelemetryFeature('Export As Image', 'PDFViewer');
        let imageDeatils: Promise<string[]>;
        if (!isNullOrUndefined(size)) {
            imageDeatils = this.pdfRendererModule.exportAsImagesWithSize(startIndex, endIndex, size);
        }
        else {
            imageDeatils = this.pdfRendererModule.exportAsImages(startIndex, endIndex);
        }
        return imageDeatils;
    }


    /**
     * Extracts text from a specific page of the PDF document based on the supplied options.
     *
     * @param {number} pageIndex - The index of the page from which text will be extracted. The first page is indexed as 0.
     * @param {ExtractTextOption} options - A configuration option specifying the type of text extraction, such as layout preferences.
     *
     * @returns {Promise<{ textData: TextDataSettingsModel[], pageText: string }>} - A promise that resolves with an object containing:
     * - textData: An array of TextDataSettingsModel, detailing the structure and positioning of the extracted text.
     * - pageText: A concatenated string of the extracted text content from the specified page.
     */
    public extractText(pageIndex: number, options: ExtractTextOption):
    Promise<{ textData: TextDataSettingsModel[], pageText: string }>;

    /**
     * Extracts text from a specified range of pages in the PDF document.
     *
     * @param {number} startIndex - The starting page index for text extraction. The first page is indexed as 0.
     * @param {number} endIndex - The ending page index for text extraction. The page at this index is also included.
     * @param {ExtractTextOption} options - The options to specify additional extraction configurations, such as layout preferences.
     *
     * @returns {Promise<{ textData: TextDataSettingsModel[], pageText: string }>} - A promise that resolves with an object containing:
     * - textData: An array of TextDataSettingsModel representing the structure and bounds of the extracted text.
     * - pageText: A concatenated string of the extracted text from the specified range of pages.
     */
    public extractText(startIndex: number, endIndex: number, options: ExtractTextOption):
    Promise<{ textData: TextDataSettingsModel[], pageText: string }>;

    /**
     * Extracts text from one or multiple pages in the PDF document based on the specified criteria.
     *
     * This method retrieves the text data and associated information from the specified page(s) in the PDF document.
     * Based on the input parameters, it can extract text data from either a single page or a range of pages.
     *
     * @param {number} startIndex - The starting page index for text extraction.
     * @param {number | ExtractTextOption} endIndexOrIsoptions - Either the ending page index for the text extraction
     *        or the options for text extraction if extracting text from a single page.
     * @param {ExtractTextOption} [options] - Optional parameter that specifies additional options for text extraction
     *        when extracting from multiple pages.
     *
     * @returns {Promise<{textData: TextDataSettingsModel[], pageText: string}>} - A promise that resolves with an object containing two properties:
     * - textData: An array of TextDataSettingsModel objects, each representing details and structure of extracted text.
     * - pageText: A concatenated string of the text extracted from the page(s).
     *          {Promise<{pageText: string}>} - A promise resolving with an object containing the extracted plain text
     *                                           from a single page.
     *          {Promise<{textData: TextDataSettingsModel[]}>} - A promise resolving with an array of extracted text
     *                                                            data models from a single page.
     */
    public extractText(startIndex: number, endIndexOrIsoptions?: number | ExtractTextOption, options?: ExtractTextOption):
    Promise<{ textData: TextDataSettingsModel[], pageText: string }> | Promise<{ pageText: string }> |
    Promise<{ textData: TextDataSettingsModel[] }> {
        initializeTelemetryFeature('Extract Text', 'PDFViewer');
        const isLayout: boolean = true;
        let endIndex: number | undefined;
        let option: ExtractTextOption;
        // Determines the correct values for endIndex and isLayout
        if (typeof endIndexOrIsoptions === 'number') {
            endIndex = endIndexOrIsoptions;
            option = options;
        } else {
            option = endIndexOrIsoptions;
        }
        if (isNullOrUndefined(endIndex)) {
            endIndex = startIndex;
        }
        return this.pdfRendererModule.extractsText(startIndex, endIndex, option, isLayout);
    }

    /**
     * Extracts word-level text from a single page in the PDF document.
     *
     * @param {number} pageIndex - The page index from which to extract word-level text. The first page is indexed as 0.
     *
     * @returns {Promise<{ wordData: TextDataSettingsModel[], pageText: string }>} - A promise that resolves with an object containing:
     * - wordData: An array of TextDataSettingsModel representing the words and their bounds.
     * - pageText: A concatenated string of the extracted words from the specified page.
     * @internal
     */
    private extractWordText(pageIndex: number):
    Promise<{ wordData: TextDataSettingsModel[], pageText: string }> {
        const isLayout: boolean = true;
        return this.pdfRendererModule.wordTextExtraction(pageIndex, isLayout);
    }

    private getScriptPathForPlatform(): string {
        if (this.enableHtmlSanitizer && this.resourceUrl) {
            this.resourceUrl = SanitizeHtmlHelper.sanitize(this.resourceUrl);
        }
        if (!isNullOrUndefined(this.resourceUrl) && this.resourceUrl !== '') {
            return this.resourceUrl;
        }
        const { protocol, host, pathname } = document.location;
        // Remove trailing slashes from the pathname using a regular expression
        const trimmedPathname: string = pathname.replace(/\/+$/, '');
        const baseUrl: string = `${protocol}//${host}${trimmedPathname}`;
        const frameworkInstance: FrameworkHost = this as FrameworkHost;
        if (frameworkInstance.isAngular || (frameworkInstance.parent && frameworkInstance.parent.isAngular)) {
            return baseUrl + '/assets/ej2-pdfviewer-lib';
        } else if (frameworkInstance.isReact || (frameworkInstance.parent && frameworkInstance.parent.isReact))
        {
            return baseUrl + '/ej2-pdfviewer-lib';
        }
        else if ((frameworkInstance.isVue || (frameworkInstance.parent && frameworkInstance.parent.isVue)) ||
        (frameworkInstance.isVue3 || (frameworkInstance.parent && frameworkInstance.parent.isVue3))) {
            return baseUrl + '/public/js/ej2-pdfviewer-lib';
        }
        else {
            (window as WindowWithRunningScript).getRunningScript = (): (() => string) => {
                return (): string => {
                    const stackTrace: string = new Error().stack;
                    // eslint-disable-next-line
                    const match: RegExpMatchArray = stackTrace && stackTrace.match(/(?:http[s]?:\/\/(?:[^\/\s]+\/))(.*\.js)/);
                    return match ? match[0] : 'src/pdfviewer/pdfviewer.js';
                };
            };
            const scriptLinkURL: string = (window as WindowWithRunningScript).getRunningScript()();
            const splitURL: string[] = scriptLinkURL.split('/');
            const path: string = scriptLinkURL.replace('/' + splitURL[splitURL.length - 1], '');
            return path + '/ej2-pdfviewer-lib';
        }
    }

    /**
     * @param {boolean} isReadonly - It describes about the isReadOnly value
     * @private
     * @returns {void}
     */
    public formFieldsReadOnly(isReadonly: boolean): void {
        const formFields: HTMLCollectionOf<Element> = this.element.getElementsByClassName('e-pdfviewer-formFields');
        this.makeformFieldsReadonly(formFields, isReadonly);
        const signatureFields: HTMLCollectionOf<Element> = this.element.getElementsByClassName('e-pdfviewer-signatureformfields');
        this.makeformFieldsReadonly(signatureFields, isReadonly);
    }

    private makeformFieldsReadonly(formFields: HTMLCollectionOf<Element>, isReadonly: boolean): void {
        for (let i: number = 0; i < formFields.length; i++) {
            if (formFields[parseInt(i.toString(), 10)]) {
                const inputField: HTMLInputElement = formFields[parseInt(i.toString(), 10)] as HTMLInputElement;
                const isComposite: boolean = !!(inputField.classList &&
                    inputField.classList.contains('e-pv-datetime-composite'));
                const textInput: HTMLElement = isComposite
                    ? (inputField.querySelector('.e-pv-formfield-input') || inputField)
                    : inputField;
                const pickerBtn: HTMLButtonElement = isComposite
                    ? inputField.querySelector('.e-pv-datetime-picker-btn')
                    : null;
                if (!isReadonly) {
                    (textInput as HTMLInputElement).disabled = true;
                    textInput.style.cursor = 'default';
                    if (isComposite) {
                        inputField.style.cursor = 'default';
                        if (pickerBtn) {
                            pickerBtn.disabled = true;
                            pickerBtn.style.cursor = 'default';
                            pickerBtn.classList.add('e-disabled');
                        }
                    } else {
                        inputField.disabled = true;
                        inputField.style.cursor = 'default';
                    }
                } else {
                    (textInput as HTMLInputElement).disabled = false;
                    textInput.style.cursor = '';
                    if (isComposite) {
                        inputField.style.cursor = '';
                        if (pickerBtn) {
                            pickerBtn.disabled = false;
                            pickerBtn.style.cursor = 'pointer';
                            pickerBtn.classList.remove('e-disabled');
                        }
                    } else {
                        inputField.disabled = false;
                    }
                }
            }
        }
    }

    private renderComponent(): void {
        this.viewerBase.initializeComponent();
        if (!this.enableFormFields) {
            this.formFieldsReadOnly(this.enableFormFields);
        }
        if (this.enableTextSelection && this.textSelectionModule) {
            this.textSelectionModule.enableTextSelectionMode();
        } else {
            this.viewerBase.disableTextSelectionMode();
        }
        this.drawing.renderLabels(this);
        this.renderComplete();
    }

    public getModuleName(): string {
        return 'PdfViewer';
    }

    /**
     * @private
     * @returns {Object} - Object
     */
    public getLocaleConstants(): Object {
        return this.defaultLocale;
    }

    /**
     * To modify the Json Data in ajax request.
     *
     * @param jsonData
     * @returns void
     */

    public setJsonData(jsonData: any): void {
        this.viewerBase.ajaxData = jsonData;
    }

    private updateLocalStorage(enable: boolean): void {
        if (enable && !this.viewerBase.sessionStorageManager.enableLocalStorage) {
            this.viewerBase.sessionStorageManager.migrateToLocalStorage(true);
        }
        else {
            this.enableLocalStorage = this.viewerBase.sessionStorageManager.enableLocalStorage;
        }
    }

    public onPropertyChanged(newProp: PdfViewerModel, oldProp: PdfViewerModel): void {
        let requireRefresh: boolean = false;
        if (this.isDestroyed) {
            return;
        }
        const properties: string[] = Object.keys(newProp);
        for (const prop of properties) {
            switch (prop) {
            case 'locale':
                if (this.viewerBase.loadedData) {
                    let documentValue: string | Uint8Array;
                    let pdfBlob: Blob;
                    this.saveAsBlob().then((blob: Blob) => {
                        pdfBlob = blob;
                        const conversionPromise: Promise<string | Uint8Array> = this.viewerBase.clientSideRendering
                            ? this.viewerBase.blobToByteArray(pdfBlob)
                            : this.viewerBase.blobToBase64(pdfBlob);
                        return conversionPromise;
                    }).then((result: string | Uint8Array) => {
                        if (!isNullOrUndefined(result) && result !== '') {
                            documentValue = result;
                        }
                        this.viewerBase.isLocaleChanged = true;
                        const filename: string = this.viewerBase.jsonDocumentId;
                        this.viewerBase.isSkipDocumentPath = true;
                        this.documentPath = documentValue as string;
                        this.isViewerRefresh = true;
                        super.refresh();
                        this.isViewerRefresh = false;
                        this.downloadFileName = filename;
                        this.fileName = filename;
                        this.viewerBase.isLocaleChanged = false;
                    }).catch((error: unknown) => {
                        console.error(error); // Added error handling
                    });
                } else {
                    this.localeObj = new L10n(this.getModuleName(), this.defaultLocale, this.locale);
                }
                break;
            case 'toolbarSettings':
                if (!Browser.isDevice || this.enableDesktopMode) {
                    const hasCustomItems: boolean =
                        (!isNullOrUndefined(newProp.toolbarSettings) &&
                            !isNullOrUndefined(newProp.toolbarSettings.toolbarItems) &&
                            newProp.toolbarSettings.toolbarItems.some((item: string | object) => typeof item === 'object')) ||
                        (!isNullOrUndefined(oldProp.toolbarSettings) &&
                            !isNullOrUndefined(oldProp.toolbarSettings.toolbarItems) &&
                            oldProp.toolbarSettings.toolbarItems.some((item: string | object) => typeof item === 'object'));

                    if (!isNullOrUndefined(this.toolbar)) {
                        if (hasCustomItems && this.toolbarModule) {
                            this.toolbarModule.updateToolbar();
                        } else {
                            this.toolbar.applyToolbarSettings();
                        }
                        if (!isNullOrUndefined(this.toolbar.annotationToolbarModule)) {
                            this.toolbar.annotationToolbarModule.applyAnnotationToolbarSettings();
                        }
                        if (!isNullOrUndefined(this.toolbar.formDesignerToolbarModule)) {
                            this.toolbar.formDesignerToolbarModule.applyFormDesignerToolbarSettings();
                        }
                    }

                    const hasSearchOption: boolean = !isNullOrUndefined(this.toolbarSettings.toolbarItems) &&
                        this.toolbarSettings.toolbarItems.indexOf('SearchOption') !== -1;

                    if (!isNullOrUndefined(this.textSearchModule)) {
                        if (!hasSearchOption && this.textSearchModule.textSearchOpen) {
                            this.textSearchModule.showSearchBox(false);
                            if (!isNullOrUndefined(this.toolbarModule)) {
                                this.toolbarModule.deSelectItem(this.toolbarModule.textSearchItem);
                            }
                        }
                    }
                }
                else {
                    if (!isNullOrUndefined(this.toolbar)) {
                        this.toolbar.applyToolbarSettingsForMobile();
                        if (!isNullOrUndefined(this.toolbar.annotationToolbarModule)) {
                            this.toolbar.annotationToolbarModule.applyMobileAnnotationToolbarSettings();
                        }
                    }
                }
                break;
            case 'enableToolbar':
                if (!isNullOrUndefined(this.toolbarModule)) {
                    if (!newProp.enableToolbar) {
                        if (this.toolbarModule.annotationToolbarModule && this.isAnnotationToolbarVisible) {
                            this.isAnnotationToolbarVisible = false;
                            this.toolbarModule.annotationToolbarModule.showAnnotationToolbar();
                            this.toolbarModule.deSelectItem(this.toolbarModule.annotationItem);
                        }
                        else if (this.toolbarModule.redactionToolbarModule && this.isRedactionToolbarVisible) {
                            this.isRedactionToolbarVisible = false;
                            this.toolbarModule.redactionToolbarModule.showRedactionToolbar();
                            this.toolbarModule.deSelectItem(this.toolbarModule.redactionItem);
                        }
                        else if (this.toolbarModule.formDesignerToolbarModule && this.isFormDesignerToolbarVisible) {
                            this.isFormDesignerToolbarVisible = false;
                            this.toolbarModule.formDesignerToolbarModule.showFormDesignerToolbar();
                            this.toolbarModule.deSelectItem(this.toolbarModule.formDesignerItem);
                        }
                        if (Browser.isDevice && !isNullOrUndefined(this.viewerBase.navigationPane) &&
                            this.viewerBase.navigationPane.isNavigationToolbarVisible) {
                            this.viewerBase.navigationPane.goBackToToolbar();
                        }
                        else if (!Browser.isDevice && !isNullOrUndefined(this.textSearchModule) &&
                            this.textSearchModule.textSearchOpen) {
                            this.textSearchModule.showSearchBox(false);
                            this.toolbarModule.deSelectItem(this.toolbarModule.textSearchItem);
                        }
                    }
                    this.toolbarModule.showToolbar(newProp.enableToolbar);
                }
                break;
            case 'enableLocalStorage':
                this.updateLocalStorage(this.enableLocalStorage);
                break;
            case 'enableHyperlink':
                if (this.enableHyperlink) {
                    const pagesToProcess: number[] = this.viewerBase.renderedPagesList;
                    if (pagesToProcess && pagesToProcess.length > 0) {
                        for (let i: number = 0; i < pagesToProcess.length; i++) {
                            const pageIndex: number = pagesToProcess[parseInt(i.toString(), 10)];
                            const data: any = this.pdfRendererModule.getHyperlinks(pageIndex);
                            if (this.linkAnnotationModule && (!this.viewerBase.clientSideRendering ||
                                !this.annotationModule || !this.annotationModule.PdfLinkAnnotationModule)) {
                                this.linkAnnotationModule.renderHyperlinkContent(data, pageIndex);
                            }
                            else if (this.annotationModule && this.annotationModule.PdfLinkAnnotationModule) {
                                this.annotationModule.PdfLinkAnnotationModule.rerenderStoredLinkElements(pageIndex);
                            }
                        }
                    }
                }
                break;
            case 'stampSettings':
                this.stampSettings = { ...oldProp.stampSettings, ...newProp.stampSettings };
                if (!isNullOrUndefined(this.toolbar)) {
                    if (this.toolbarModule.annotationToolbarModule) {
                        if (!isNullOrUndefined(newProp.stampSettings.dynamicStamps)) {
                            this.toolbar.annotationToolbarModule.updateStampList('Dynamic');
                        }
                        if (!isNullOrUndefined(newProp.stampSettings.signStamps)) {
                            this.toolbar.annotationToolbarModule.updateStampList('Sign Here');
                        }
                        if (!isNullOrUndefined(newProp.stampSettings.standardBusinessStamps)) {
                            this.toolbar.annotationToolbarModule.updateStampList('Standard Business');
                        }
                    }
                }
                if (this.annotation) {
                    if (this.annotation.stampAnnotationModule) {
                        this.annotation.stampAnnotationModule.validateStampSettings(newProp.stampSettings);
                    }
                }
                break;
            case 'zoomValue':
                if (!this.viewerBase.isSkipZoomValue) {
                    if (newProp.zoomValue > 0) {
                        this.viewerBase.previousZoomValue = this.zoomValue;
                        this.magnificationModule.zoomTo(this.zoomValue);
                        this.viewerBase.isSkipZoomValue = false;
                    }
                } else {
                    this.viewerBase.isSkipZoomValue = false;
                }
                break;
            case 'zoomMode':
                if (this.zoomMode === 'FitToWidth') {
                    this.magnificationModule.fitToWidth();
                }
                if (this.zoomMode === 'FitToPage') {
                    this.magnificationModule.fitToPage();
                }
                if (this.zoomMode === 'Default') {
                    this.magnificationModule.fitToAuto();
                }
                break;
            case 'contextMenuOption':
                if (!isNullOrUndefined(this.viewerBase.contextMenuModule)) {
                    this.viewerBase.contextMenuModule.createContextMenu();
                }
                break;
            case 'enableMagnification':
                if (!isNullOrUndefined(this.toolbarModule)) {
                    this.toolbarModule.enableToolbarItem(['MagnificationTool'], this.enableMagnification);
                }
                break;
            case 'enableNavigation':
                if (!isNullOrUndefined(this.toolbarModule)) {
                    this.toolbarModule.enableToolbarItem(['PageNavigationTool'], this.enableNavigation);
                }
                if (!isNullOrUndefined(this.toolbarModule) && this.enableNavigation) {
                    this.toolbarModule.updateNavigationButtons();
                }
                break;
            case 'enableNavigationToolbar':
                if (!isNullOrUndefined(this.toolbarModule)) {
                    this.toolbarModule.showNavigationToolbar(this.enableNavigationToolbar);
                }
                this.viewerBase.onWindowResize();
                break;
            case 'enablePrint':
                if (!isNullOrUndefined(this.toolbarModule)) {
                    this.toolbarModule.enableToolbarItem(['PrintOption'], this.enablePrint);
                }
                break;
            case 'enableDownload':
                if (!isNullOrUndefined(this.toolbarModule)) {
                    this.toolbarModule.enableToolbarItem(['DownloadOption'], this.enableDownload);
                }
                break;
            case 'minZoom' :
                // eslint-disable-next-line no-case-declarations
                const updateMinZoom: number = this.magnificationModule.zoomFactor * 100;
                if (updateMinZoom < this.minZoom) {
                    this.magnificationModule.zoomTo(this.minZoom);
                }
                this.toolbarModule.updateZoomDropDown = true;
                this.toolbarModule.createZoomDropdown();
                this.toolbarModule.updateZoomDropDown = false;
                break;
            case 'maxZoom':
                // eslint-disable-next-line no-case-declarations
                const updateMaxZoom: number = this.magnificationModule.zoomFactor * 100;
                if (updateMaxZoom > this.maxZoom) {
                    this.magnificationModule.zoomTo(updateMaxZoom);
                }
                this.toolbarModule.updateZoomDropDown = true;
                this.toolbarModule.createZoomDropdown();
                this.toolbarModule.updateZoomDropDown = false;
                break;
            case 'enableRtl':
                if (this.viewerBase.viewerContainer) {
                    this.viewerBase.viewerContainer.style.direction = this.enableRtl ? 'rtl' : 'ltr';
                }
                if (this.viewerBase.pageContainer) {
                    // page container should remain LTR so page rendering/layout stays consistent
                    this.viewerBase.pageContainer.style.direction = this.enableRtl ? 'ltr' : 'rtl';
                }
                if (this.toolbarModule) {
                    this.toolbarModule.updateToolbar();
                    if (this.toolbarModule.annotationToolbarModule) {
                        this.toolbarModule.annotationToolbarModule.updateRtlForAnnotationToolbar();
                    }
                    if (this.toolbarModule.formDesignerToolbarModule) {
                        this.toolbarModule.formDesignerToolbarModule.updateRtlForFormDesignerToolbar();
                    }
                    if (this.textSearchModule && this.textSearchModule.updateRtl) {
                        this.textSearchModule.updateRtl(this.enableRtl);
                    }
                }
                if (this.viewerBase.contextMenuModule) {
                    this.viewerBase.contextMenuModule.contextMenuObj.enableRtl = this.enableRtl ? true : false;
                }
                if (this.viewerBase.navigationPane) {
                    this.viewerBase.navigationPane.updateRtl(this.enableRtl);
                }
                this.viewerBase.updateViewerContainer();
                break;
            case 'enableTextSearch':
                if (!isNullOrUndefined(this.toolbarModule)) {
                    this.toolbarModule.enableToolbarItem(['SearchOption'], this.enableTextSearch);
                }
                if (!this.enableTextSearch) {
                    this.toolbarModule.deSelectItem(this.toolbarModule.textSearchItem);
                    this.viewerBase.clearAllTextSearchOccurrences();
                    this.viewerBase.navigationPane.goBackToToolbar();
                }
                if (this.enableTextSearch) {
                    this.textSearchModule.createTextSearchBox();
                }
                if (this.textSearchModule && this.enableTextSearch && this.viewerBase.documentTextCollection.length !== this.pageCount) {
                    this.textSearchModule.getPDFDocumentTexts();
                }
                break;
            case 'enableTextSelection':
                if (!Browser.isDevice || this.enableDesktopMode) {
                    this.interactionMode = 'TextSelection';
                    if (!isNullOrUndefined(this.toolbarModule) && !isNullOrUndefined(this.formDesignerModule) &&
                         this.toolbarModule.formDesignerToolbarModule && this.isFormDesignerToolbarVisible) {
                        this.viewerBase.disableTextSelectionMode();
                    }
                    else{
                        this.toolbarModule.updateInteractionItems();
                    }
                }
                else{
                    if (this.enableTextSelection && this.textSelectionModule) {
                        this.textSelectionModule.enableTextSelectionMode();
                    } else {
                        this.viewerBase.disableTextSelectionMode();
                    }
                }
                break;
            case 'enableCommentPanel':
                this.notify('', { module: 'annotation', enable: this.enableCommentPanel });
                requireRefresh = true;
                if (this.toolbarModule && this.toolbarModule.annotationToolbarModule) {
                    this.toolbarModule.annotationToolbarModule.enableCommentPanelTool(this.enableCommentPanel);
                }
                if (!this.enableCommentPanel) {
                    if (this.viewerBase.navigationPane) {
                        this.viewerBase.navigationPane.closeCommentPanelContainer();
                    }
                }
                break;
            case 'documentPath':
                if (!this.viewerBase.isSkipDocumentPath){
                    if (!isBlazor())  {
                        if (newProp.documentPath !== '') {
                            this.load(newProp.documentPath, null);
                        }
                    }
                    else {
                        this._dotnetInstance.invokeMethodAsync('LoadDocumentFromClient', newProp.documentPath);
                    }
                }
                else {
                    this.viewerBase.isSkipDocumentPath = false;
                }
                break;
            case 'interactionMode':
                this.interactionMode = newProp.interactionMode;
                if (newProp.interactionMode === 'Pan') {
                    this.viewerBase.initiatePanning();
                    if (this.toolbar) {
                        this.toolbar.updateInteractionTools(false);
                    }
                } else if (newProp.interactionMode === 'TextSelection') {
                    this.viewerBase.initiateTextSelectMode();
                    if (this.toolbar) {
                        this.toolbar.updateInteractionTools(true);
                    }
                }
                break;
            case 'height':
                this.height = newProp.height;
                this.viewerBase.updateHeight();
                this.viewerBase.onWindowResize();
                if (this.toolbar && this.toolbar.annotationToolbarModule) {
                    if (this.toolbar.annotationToolbarModule.isToolbarHidden) {
                        this.toolbar.annotationToolbarModule.adjustViewer(false);
                    } else {
                        this.toolbar.annotationToolbarModule.adjustViewer(true);
                    }
                }
                break;
            case 'width':
                this.width = newProp.width;
                this.viewerBase.updateWidth();
                this.viewerBase.onWindowResize();
                break;
            case 'customStamp':
                this.renderCustomerStamp(this.customStamp[0]);
                break;
            case 'customStampSettings':
                if (newProp.customStampSettings.customStamps) {
                    for (let i: number = 0; i < newProp.customStampSettings.customStamps.length; i++) {
                        this.viewerBase.customStampCollection.push({ customStampName: this.customStampSettings.
                            customStamps[parseInt(i.toString(), 10)].customStampName, customStampImageSource:
                             this.customStampSettings.customStamps[parseInt(i.toString(), 10)].customStampImageSource });
                    }
                }
                if (newProp.customStampSettings.customTextStamps && newProp.customStampSettings.customTextStamps.length > 0) {
                    for (let i: number = 0; i < newProp.customStampSettings.customTextStamps.length; i++) {
                        const textStamp: CustomStampTextModel = newProp.customStampSettings.customTextStamps[parseInt(i.toString(), 10)];
                        if (textStamp) {
                            const uniqueCustomStampName: string = this.viewerBase.getCustomTextStampItemId(textStamp.title);
                            this.viewerBase.customTextStampCollection.push({
                                customStampName: uniqueCustomStampName,
                                customStampText: textStamp,
                                customStampTitle: textStamp.title
                            });
                        }
                    }
                }
                break;
            case 'enableFormFields':
                if (this.enableFormFields && this.formFieldsModule) {
                    for (let m: number = 0; m < this.pageCount; m++) {
                        this.formFieldsModule.renderFormFields(m, false);
                    }
                } else {
                    this.formFieldsReadOnly(this.enableFormFields);
                }
                break;
            case 'designerMode':
                if (this.designerMode && this.formDesignerModule) {
                    this.formDesignerModule.setMode('designer');
                }
                else {
                    if (this.formDesignerModule) {
                        this.formDesignerModule.setMode('edit');
                    }
                }
                break;
            case 'enableAutoComplete': {
                const mode: 'on' | 'off' = this.enableAutoComplete ? 'on' : 'off';
                const container: HTMLElement | null = (this.viewerBase && this.viewerBase.pageContainer)
                    ? this.viewerBase.pageContainer : this.element;
                if (container && container.isConnected) {
                    const nodes: NodeListOf<HTMLElement> = container.querySelectorAll('input');
                    if (nodes && nodes.length) {
                        nodes.forEach((el: HTMLElement) => {
                            if (el) {
                                (el as HTMLInputElement).autocomplete = mode;
                                el.setAttribute('autocomplete', mode);
                            }
                        });
                    }
                }
            }
                break;
            case 'highlightSettings':
            case 'underlineSettings':
            case 'strikethroughSettings':
            case 'squigglySettings':
                if (this.annotationModule && this.annotationModule.textMarkupAnnotationModule) {
                    this.annotationModule.textMarkupAnnotationModule.updateTextMarkupSettings(prop);
                }
                break;
            case 'signatureFieldSettings':
            case 'initialFieldSettings':
                if (this.formDesignerModule) {
                    const isInitialField: boolean = (prop === 'initialFieldSettings');
                    // eslint-disable-next-line security/detect-object-injection
                    this.formDesignerModule.updateSignatureSettings(newProp[prop] as SignatureFieldSettings, isInitialField);
                }
                break;
            case 'buttonFieldSettings':
                if (this.formDesignerModule) {
                    // eslint-disable-next-line security/detect-object-injection
                    this.formDesignerModule.updateButtonFieldSettings(newProp[prop] as ButtonFieldSettings);
                }
                break;
            case 'textFieldSettings':
                if (this.formDesignerModule) {
                    // eslint-disable-next-line security/detect-object-injection
                    this.formDesignerModule.updateTextFieldSettings(newProp[prop] as TextFieldSettings);
                }
                break;
            case 'passwordFieldSettings':
                if (this.formDesignerModule) {
                    // eslint-disable-next-line security/detect-object-injection
                    this.formDesignerModule.updatePasswordFieldSettings(newProp[prop] as PasswordFieldSettings);
                }
                break;
            case 'checkBoxFieldSettings':
                if (this.formDesignerModule) {
                    // eslint-disable-next-line security/detect-object-injection
                    this.formDesignerModule.updateCheckBoxFieldSettings(newProp[prop] as CheckBoxFieldSettings);
                }
                break;
            case 'radioButtonFieldSettings':
                if (this.formDesignerModule) {
                    // eslint-disable-next-line security/detect-object-injection
                    this.formDesignerModule.updateRadioButtonFieldSettings(newProp[prop] as RadioButtonFieldSettings);
                }
                break;
            case 'DropdownFieldSettings':
                if (this.formDesignerModule) {
                    // eslint-disable-next-line security/detect-object-injection
                    this.formDesignerModule.updateDropDownFieldSettings(newProp[prop] as DropdownFieldSettings);
                }
                break;
            case 'listBoxFieldSettings':
                if (this.formDesignerModule) {
                    // eslint-disable-next-line security/detect-object-injection
                    this.formDesignerModule.updateListBoxFieldSettings(newProp[prop] as ListBoxFieldSettings);
                }
                break;
            case 'barcodeFieldSettings':
                if (this.formDesignerModule) {
                    // eslint-disable-next-line security/detect-object-injection
                    this.formDesignerModule.updateBarcodeFieldSettings(newProp[prop] as BarcodeFieldSettings);
                }
                break;
            case 'isFormDesignerToolbarVisible':
                if (!Browser.isDevice || this.enableDesktopMode) {
                    if (this.toolbarModule && this.formDesignerModule && !oldProp.isFormDesignerToolbarVisible &&
                         newProp.isFormDesignerToolbarVisible) {
                        const isFormFieldsReadOnly: boolean = this.readOnlySettings && this.readOnlySettings.formFields;
                        if (this.toolbarModule.annotationToolbarModule && this.isAnnotationToolbarVisible && !isFormFieldsReadOnly) {
                            this.isAnnotationToolbarVisible = false;
                            this.toolbarModule.annotationToolbarModule.showAnnotationToolbar();
                        }
                        if (this.toolbarModule.redactionToolbarModule && this.isRedactionToolbarVisible && !isFormFieldsReadOnly) {
                            this.isRedactionToolbarVisible = false;
                            this.toolbarModule.redactionToolbarModule.showRedactionToolbar();
                        }
                        if (this.toolbarModule.formDesignerToolbarModule) {
                            this.toolbarModule.formDesignerToolbarModule.resetFormDesignerToolbar();
                        }
                    }
                    else {
                        if (!isNullOrUndefined(this.toolbarModule) && !isNullOrUndefined(this.formDesignerModule) &&
                         this.toolbarModule.formDesignerToolbarModule && !this.isFormDesignerToolbarVisible) {
                            this.isFormDesignerToolbarVisible = false;
                            this.formDesignerModule.setMode('edit');
                            this.toolbarModule.formDesignerToolbarModule.resetFormDesignerToolbar();
                        }
                    }
                }
                break;
            case 'isAnnotationToolbarVisible':
                if (!Browser.isDevice || this.enableDesktopMode) {
                    if (this.toolbarModule && this.annotationModule && !oldProp.isAnnotationToolbarVisible &&
                         newProp.isAnnotationToolbarVisible) {
                        if (this.toolbarModule.formDesignerToolbarModule && this.isFormDesignerToolbarVisible) {
                            this.isFormDesignerToolbarVisible = false;
                            this.toolbarModule.formDesignerToolbarModule.showFormDesignerToolbar();
                        }
                        if (this.toolbarModule.redactionToolbarModule && this.isRedactionToolbarVisible) {
                            this.isRedactionToolbarVisible = false;
                            this.toolbarModule.redactionToolbarModule.showRedactionToolbar();
                        }
                        if (this.toolbarModule.annotationToolbarModule) {
                            this.toolbarModule.annotationToolbarModule.resetToolbar();
                        }
                    }
                    else {
                        if (!isNullOrUndefined(this.toolbarModule) && !isNullOrUndefined(this.annotationModule) &&
                         !isNullOrUndefined(this.toolbarModule.annotationToolbarModule) && !newProp.isAnnotationToolbarVisible) {
                            this.toolbar.showAnnotationToolbar(newProp.isAnnotationToolbarVisible);
                        }
                    }
                }
                else {
                    if (this.toolbarModule) {
                        this.toolbar.showAnnotationToolbar(newProp.isAnnotationToolbarVisible);
                        if (this.toolbarModule.redactionToolbarModule && this.isRedactionToolbarVisible) {
                            this.isRedactionToolbarVisible = false;
                            this.toolbarModule.redactionToolbarModule.showRedactionToolbar();
                        }
                    }
                }
                break;
            case 'isRedactionToolbarVisible':
                if (!Browser.isDevice || this.enableDesktopMode) {
                    if (this.toolbarModule && this.annotationModule && !oldProp.isRedactionToolbarVisible &&
                         newProp.isRedactionToolbarVisible) {
                        if (this.toolbarModule.annotationToolbarModule && this.isAnnotationToolbarVisible) {
                            this.isAnnotationToolbarVisible = false;
                            this.toolbarModule.annotationToolbarModule.showAnnotationToolbar();
                        }
                        if (this.toolbarModule.formDesignerToolbarModule && this.isFormDesignerToolbarVisible) {
                            this.isFormDesignerToolbarVisible = false;
                            this.toolbarModule.formDesignerToolbarModule.showFormDesignerToolbar();
                        }
                        if (this.toolbarModule.redactionToolbarModule) {
                            this.toolbarModule.redactionToolbarModule.resetToolbar();
                        }
                    }
                }
                else {
                    if (this.toolbarModule) {
                        this.toolbar.showRedactionToolbar(newProp.isRedactionToolbarVisible);
                        if (this.toolbarModule.annotationToolbarModule && this.isAnnotationToolbarVisible) {
                            this.isAnnotationToolbarVisible = false;
                            this.toolbarModule.annotationToolbarModule.showAnnotationToolbar();
                        }
                    }
                }
                break;
            case 'isCommandPanelOpen':
                if (this.toolbarModule && this.annotationModule && !oldProp.isCommandPanelOpen &&
                    newProp.isCommandPanelOpen) {
                    this.annotation.showCommentsPanel();
                }
                else if (this.viewerBase.navigationPane) {
                    this.viewerBase.navigationPane.closeCommentPanelContainer();
                }
                break;
            case 'serviceUrl':
                if (isNullOrUndefined(newProp.serviceUrl) || newProp.serviceUrl === '') {
                    this.viewerBase.clientSideRendering = true;
                }
                else {
                    this.viewerBase.clientSideRendering = false;
                }
                break;
            case 'pageOrganizerSettings':
                if (!isNullOrUndefined(newProp.pageOrganizerSettings)){
                    if (!isNullOrUndefined(this.pageOrganizer)) {
                        this.pageOrganizer.setPageOrganizerSettings(newProp.pageOrganizerSettings, oldProp.pageOrganizerSettings);
                        if (oldProp.pageOrganizerSettings.imageZoomMax !== newProp.pageOrganizerSettings.imageZoomMax
                            || oldProp.pageOrganizerSettings.imageZoomMin !== newProp.pageOrganizerSettings.imageZoomMin) {
                            this.pageOrganizer.handleImageSizeBoundsChange(newProp.pageOrganizerSettings);
                        }
                        if (oldProp.pageOrganizerSettings.showImageZoomingSlider !== newProp.pageOrganizerSettings.showImageZoomingSlider) {
                            this.pageOrganizer.handleImageResizerVisibility(newProp.pageOrganizerSettings.showImageZoomingSlider);
                        }
                        if (oldProp.pageOrganizerSettings.imageZoom !== newProp.pageOrganizerSettings.imageZoom) {
                            this.pageOrganizer.handlePageZoomChange(
                                newProp.pageOrganizerSettings.imageZoom, oldProp.pageOrganizerSettings.imageZoom);
                        }
                        if (oldProp.pageOrganizerSettings.showExtractPagesOption !== newProp.pageOrganizerSettings.showExtractPagesOption)
                        {
                            this.pageOrganizer.showRemoveExtractIcon(newProp.pageOrganizerSettings.showExtractPagesOption);
                        }
                        if (oldProp.pageOrganizerSettings.canExtractPages !== newProp.pageOrganizerSettings.canExtractPages)
                        {
                            this.pageOrganizer.showHideExtractIcon(newProp.pageOrganizerSettings.canExtractPages);
                        }
                        if (oldProp.pageOrganizerSettings.canCopy !== newProp.pageOrganizerSettings.canCopy ||
                            oldProp.pageOrganizerSettings.canDelete !== newProp.pageOrganizerSettings.canDelete ||
                            oldProp.pageOrganizerSettings.canRotate !== newProp.pageOrganizerSettings.canRotate ||
                            oldProp.pageOrganizerSettings.canInsert !== newProp.pageOrganizerSettings.canInsert) {
                            this.pageOrganizer.updateToolbarItemState();
                        }
                        if (oldProp.pageOrganizerSettings.canImport !== newProp.pageOrganizerSettings.canImport) {
                            this.pageOrganizer.updateToolbarItemState('canImport');
                        }
                    }
                }
                break;
            case 'enableInkAnnotation':
                this.notify('annotation', { module: 'annotation', enable: this.enableInkAnnotation });
                if (!isNullOrUndefined(this.toolbarModule) && !isNullOrUndefined(this.annotationModule) &&
                    !isNullOrUndefined(this.toolbarModule.annotationToolbarModule)) {
                    if (!newProp.enableInkAnnotation && oldProp.enableInkAnnotation) {
                        if (this.annotationModule.inkAnnotationModule) {
                            if (!Browser.isDevice) {
                                this.toolbarModule.annotationToolbarModule.updateInteractionTools();
                            }
                            const currentPageNumber: string = this.annotationModule.inkAnnotationModule.currentPageNumber;
                            if (currentPageNumber && currentPageNumber !== '') {
                                this.annotationModule.inkAnnotationModule.drawInkAnnotation(parseInt(currentPageNumber, 10));
                                this.toolbarModule.annotationToolbarModule.primaryToolbar.deSelectItem(
                                    this.toolbarModule.annotationToolbarModule.inkAnnotationItem);
                            }
                        }
                        if (this.enableToolbar && Browser.isDevice && !this.enableDesktopMode) {
                            this.toolbarModule.showToolbar(true);
                        }
                        this.toolbarModule.annotationToolbarModule.selectAnnotationDeleteItem(true);
                        if (Browser.isDevice) {
                            this.showMobileAnnotationToolbar();
                        }
                    }
                    this.toolbarModule.annotationToolbarModule.updateToolbarItems();
                }
                break;
            case 'enableFreehandHighlight':
                if (!isNullOrUndefined(this.toolbarModule) &&
                    !isNullOrUndefined(this.toolbarModule.annotationToolbarModule)) {
                    this.toolbarModule.annotationToolbarModule.applyAnnotationToolbarSettings();
                    this.toolbarModule.annotationToolbarModule.updateToolbarItems();
                }
                break;
            case 'enableShapeAnnotation':
                this.notify('annotation', { module: 'annotation', enable: this.enableShapeAnnotation });
                if (!isNullOrUndefined(this.toolbarModule) && !isNullOrUndefined(this.annotationModule) &&
                    !isNullOrUndefined(this.toolbarModule.annotationToolbarModule)) {
                    if (this.enableShapeAnnotation && isNullOrUndefined(this.annotationModule.shapeAnnotationModule)) {
                        this.annotationModule.shapeAnnotationModule = this.annotation.getShapeAnnotationModule();
                    }
                    if (Browser.isDevice) {
                        this.showMobileAnnotationToolbar();
                        this.toolbarModule.annotationToolbarModule.enableShapeAnnotationTool(this.enableShapeAnnotation);
                    }
                    else {
                        if (!newProp.enableShapeAnnotation && oldProp.enableShapeAnnotation) {
                            const dropDown: HTMLElement = this.viewerBase.getElement('_annotation_shapes-popup');
                            if (dropDown && dropDown.firstElementChild) {
                                dropDown.classList.remove('e-popup-open');
                                dropDown.classList.add('e-popup-close');
                            }
                        }
                        this.toolbarModule.annotationToolbarModule.updateToolbarItems();
                    }
                }
                break;
            case 'enableStickyNotesAnnotation':
                this.notify('annotation', { module: 'annotation', enable: this.enableStickyNotesAnnotation });
                if (!isNullOrUndefined(this.toolbarModule) && !isNullOrUndefined(this.annotationModule)) {
                    if (Browser.isDevice && this.toolbarModule.annotationToolbarModule.toolbar &&
                        this.toolbarModule.annotationToolbarModule.toolbar.items) {
                        this.toolbarModule.annotationToolbarModule.showStickyNoteToolInMobile(this.enableStickyNotesAnnotation);
                    }
                    else {
                        if (!isNullOrUndefined(this.toolbarModule.toolbarElement)) {
                            this.toolbarModule.showToolbarItem(['CommentTool'], this.enableStickyNotesAnnotation);
                            this.toolbarModule.updateToolbarItems();
                        }
                    }
                }
                break;
            case 'enableMeasureAnnotation':
                this.notify('annotation', { module: 'annotation', enable: this.enableMeasureAnnotation });
                if (!isNullOrUndefined(this.toolbarModule) && !isNullOrUndefined(this.annotationModule) &&
                    !isNullOrUndefined(this.toolbarModule.annotationToolbarModule)) {
                    if (this.enableMeasureAnnotation && isNullOrUndefined(this.annotationModule.measureAnnotationModule)) {
                        this.annotationModule.measureAnnotationModule = this.annotation.getMeasureAnnotationModule();
                    }
                    if (Browser.isDevice) {
                        this.showMobileAnnotationToolbar();
                        this.toolbarModule.annotationToolbarModule.enableCalibrateAnnotationTool(this.enableMeasureAnnotation);
                    }
                    else {
                        if (!newProp.enableMeasureAnnotation && oldProp.enableMeasureAnnotation) {
                            const dropDown: HTMLElement = this.viewerBase.getElement('_annotation_calibrate-popup');
                            if (dropDown && dropDown.firstElementChild) {
                                dropDown.classList.remove('e-popup-open');
                                dropDown.classList.add('e-popup-close');
                            }
                        }
                        this.toolbarModule.annotationToolbarModule.updateToolbarItems();
                    }
                }
                break;
            case 'enableTextMarkupAnnotation':
                this.notify('annotation', { module: 'annotation', enable: this.enableTextMarkupAnnotation });
                if (!isNullOrUndefined(this.toolbarModule) && !isNullOrUndefined(this.annotationModule) &&
                    !isNullOrUndefined(this.toolbarModule.annotationToolbarModule)) {
                    if (this.enableTextMarkupAnnotation && isNullOrUndefined(this.annotationModule.textMarkupAnnotationModule)) {
                        this.annotationModule.textMarkupAnnotationModule = this.annotation.getTextmarkAnnotationModule();
                    }
                    const items: string[] = [this.element.id + '_contextmenu_highlight',
                        this.element.id + '_contextmenu_underline',
                        this.element.id + '_contextmenu_strikethrough', this.element.id + '_contextmenu_squiggly',
                        this.element.id + '_contextmenu_redactText'];
                    if (!isNullOrUndefined(this.viewerBase.contextMenuModule)) {
                        this.viewerBase.contextMenuModule.updateContextMenuItems(items, this.enableTextMarkupAnnotation);
                    }
                    if (!newProp.enableTextMarkupAnnotation && oldProp.enableTextMarkupAnnotation) {
                        if (Browser.isDevice) {
                            this.toolbarModule.annotationToolbarModule.deselectAllItemsForMobile();
                            this.showMobileAnnotationToolbar();
                        }
                        else {
                            this.toolbarModule.annotationToolbarModule.deselectAllItems();
                        }
                    }
                    this.toolbarModule.annotationToolbarModule.updateToolbarItems();
                }
                break;
            case 'enableStampAnnotations':
                this.notify('annotation', { module: 'annotation', enable: this.enableStampAnnotations });
                if (!isNullOrUndefined(this.toolbarModule) && !isNullOrUndefined(this.annotationModule) &&
                    !isNullOrUndefined(this.toolbarModule.annotationToolbarModule)) {
                    if (Browser.isDevice && !newProp.enableStampAnnotations && oldProp.enableStampAnnotations) {
                        const menuIds: NodeListOf<Element> = document.querySelectorAll('[id*="ej2menu-pdfViewercontextMenuElement-popup"]');
                        menuIds.forEach((dropDown: HTMLElement) => {
                            if (dropDown && dropDown.firstElementChild) {
                                dropDown.classList.remove('e-popup-open');
                                dropDown.classList.add('e-popup-close');
                            }
                        });
                        this.showMobileAnnotationToolbar();
                    }
                    this.toolbarModule.annotationToolbarModule.updateToolbarItems();
                }
                break;
            case 'enableFreeText':
                this.notify('annotation', { module: 'annotation', enable: this.enableFreeText });
                if (!isNullOrUndefined(this.toolbarModule) && !isNullOrUndefined(this.annotationModule) &&
                    !isNullOrUndefined(this.toolbarModule.annotationToolbarModule)) {
                    if (Browser.isDevice) {
                        this.showMobileAnnotationToolbar();
                    }
                    this.toolbarModule.annotationToolbarModule.updateToolbarItems();
                }
                break;
            case 'enableLinkAnnotation':
                this.notify('annotation', { module: 'annotation', enable: this.enableLinkAnnotation });
                if (!isNullOrUndefined(this.toolbarModule) && !isNullOrUndefined(this.annotationModule) &&
                    !isNullOrUndefined(this.toolbarModule.annotationToolbarModule)) {
                    if (Browser.isDevice) {
                        this.showMobileAnnotationToolbar();
                    }
                    this.toolbarModule.annotationToolbarModule.updateToolbarItems();
                }
                break;
            case 'enableHandwrittenSignature':
                this.notify('annotation', { module: 'annotation', enable: this.enableHandwrittenSignature });
                if (!isNullOrUndefined(this.toolbarModule) && !isNullOrUndefined(this.annotationModule) &&
                    !isNullOrUndefined(this.toolbarModule.annotationToolbarModule)) {
                    if (!newProp.enableHandwrittenSignature && oldProp.enableHandwrittenSignature) {
                        const dropDown: HTMLElement = this.viewerBase.getElement('_annotation_signature-popup');
                        if (dropDown && dropDown.firstElementChild) {
                            dropDown.classList.remove('e-popup-open');
                            dropDown.classList.add('e-popup-close');
                        }
                        const signatureWindow: HTMLElement = this.viewerBase.getElement('_signature_window');
                        if (signatureWindow && signatureWindow.firstElementChild) {
                            this.viewerBase.signatureModule.closeSignaturePanel();
                        }
                        if (Browser.isDevice) {
                            this.showMobileAnnotationToolbar();
                        }
                    }
                    this.toolbarModule.annotationToolbarModule.updateToolbarItems();
                }
                break;
            case 'enableAnnotationToolbar':
                if (!isNullOrUndefined(this.toolbarModule) && !isNullOrUndefined(this.annotationModule) &&
                !isNullOrUndefined(this.toolbarModule.annotationToolbarModule)) {
                    if (!newProp.enableAnnotationToolbar && this.isAnnotationToolbarVisible) {
                        this.isAnnotationToolbarVisible = false;
                        this.toolbarModule.annotationToolbarModule.showAnnotationToolbar();
                    }
                    this.toolbarModule.enableToolbarItem(['AnnotationEditTool'], newProp.enableAnnotationToolbar);
                }
                break;
            case 'enableFormDesignerToolbar':
                if (!isNullOrUndefined(this.toolbarModule) && !isNullOrUndefined(this.formDesignerModule) &&
                    !isNullOrUndefined(this.toolbarModule.formDesignerToolbarModule)) {
                    if (!newProp.enableFormDesignerToolbar && this.isFormDesignerToolbarVisible) {
                        this.isFormDesignerToolbarVisible = false;
                        this.toolbarModule.formDesignerToolbarModule.showFormDesignerToolbar();
                    }
                    this.toolbarModule.enableToolbarItem(['FormDesignerEditTool'], newProp.enableFormDesignerToolbar);
                }
                break;
            case 'readOnlySettings':
                if (newProp.readOnlySettings) {
                    if (!isNullOrUndefined(newProp.readOnlySettings.annotations)) {
                        if (newProp.readOnlySettings.annotations) {
                            if (this.annotationModule) {
                                this.annotationModule.clearSelection();
                                this.annotationModule.setAnnotationMode('None');
                            }
                            if (this.toolbarModule) {
                                if (this.isAnnotationToolbarVisible) {
                                    this.toolbarModule.showAnnotationToolbar(false);
                                }
                                this.toolbarModule.enableToolbarItem(['AnnotationEditTool'], false);
                                this.toolbarModule.enableToolbarItem(['CommentTool'], false);
                            }
                        } else if (this.enableAnnotation && this.toolbarModule) {
                            this.toolbarModule.enableToolbarItem(['AnnotationEditTool'], true);
                            this.toolbarModule.enableToolbarItem(['CommentTool'], true);
                        }
                    }
                    if (!isNullOrUndefined(newProp.readOnlySettings.formFields)) {
                        if (newProp.readOnlySettings.formFields) {
                            const formFieldHelper: HTMLElement = document.getElementById('FormField_helper_html_element');
                            if (formFieldHelper) {
                                formFieldHelper.remove();
                            }
                            if (this.toolbarModule) {
                                if (this.isFormDesignerToolbarVisible && this.toolbarModule.formDesignerToolbarModule) {
                                    this.isFormDesignerToolbarVisible = false;
                                    this.toolbarModule.formDesignerToolbarModule.
                                        showFormDesignerToolbar(this.toolbarModule.formDesignerItem);
                                }
                                this.toolbarModule.enableToolbarItem(['FormDesignerEditTool'], false);
                            }
                        } else if (this.enableFormDesigner && this.formDesignerModule && this.toolbarModule) {
                            this.toolbarModule.enableToolbarItem(['FormDesignerEditTool'], true);
                        }
                        if (this.formDesignerModule) {
                            this.formDesignerModule.updateListBoxReadOnlyState();
                        }
                    }
                    if (this.toolbarModule) {
                        this.toolbarModule.updateUndoRedoButtons();
                    }
                    if (!isNullOrUndefined(newProp.readOnlySettings.comments)) {
                        if (this.toolbarModule) {
                            const enableCommentTool: boolean = this.enableStickyNotesAnnotation &&
                                this.readOnlySettings && !this.readOnlySettings.annotations;
                            this.toolbarModule.enableToolbarItem(['CommentTool'], enableCommentTool);
                        }
                        if (this.annotationModule && this.annotationModule.stickyNotesAnnotationModule &&
                            newProp.readOnlySettings.comments) {
                            const composers: NodeListOf<HTMLElement> = this.element.querySelectorAll('.e-pv-new-comments-div');
                            for (let i: number = 0; i < composers.length; i++) {
                                composers[parseInt(i.toString(), 10)].style.display = 'none';
                            }
                            const commentEditors: NodeListOf<HTMLElement> = this.element.querySelectorAll('.e-pv-comment-textbox');
                            for (let i: number = 0; i < commentEditors.length; i++) {
                                const editor: DomElements['ej2_instances'] = (commentEditors[parseInt(i.toString(), 10)] as DomElements).ej2_instances;
                                if (editor && editor[0] && (editor[0] as ICommentEditor).enableEditMode) {
                                    (editor[0] as ICommentEditor).enableEditMode = false;
                                    (editor[0] as ICommentEditor).dataBind();
                                }
                            }
                            this.element.querySelectorAll('.e-pv-comments-border')
                                .forEach((element: HTMLElement) => element.classList.remove('e-pv-comments-border'));

                            this.element.querySelectorAll('.e-pv-more-options-button')
                                .forEach((element: HTMLElement) => ((element as HTMLElement).style.visibility = 'hidden'));
                        }
                    }
                }
                break;
            case 'enableAnnotation':
                if (newProp.enableAnnotation) {
                    this.applySavedAnnotationState();
                    if (this.annotations.length > 0 || this.signatures.length > 0) {
                        const pagesWithAnnotations: number[] = this.getAnnotatedPages(this.annotations, this.signatures);
                        pagesWithAnnotations.forEach((page: number) => this.renderDrawing(null, page));
                    }
                    if (this.toolbar && isNullOrUndefined(this.toolbar.annotationToolbarModule)) {
                        this.toolbar.annotationToolbarModule = this.toolbar.getAnnotationToolbarModule();
                        this.isInsertBefore = true;
                        if (!Browser.isDevice || this.enableDesktopMode) {
                            this.toolbar.annotationToolbarModule.initializeAnnotationToolbar();
                        }
                        if (isNullOrUndefined(this.toolbar.redactionToolbarModule)) {
                            this.toolbar.redactionToolbarModule = this.toolbar.getRedactionToolbarModule();
                            if (!Browser.isDevice || this.enableDesktopMode) {
                                this.toolbar.redactionToolbarModule.initializeRedactionToolbar();
                            }
                        }
                        if (!isNullOrUndefined(this.annotationModule.stickyNotesAnnotationModule)) {
                            this.annotationModule.stickyNotesAnnotationModule.initializeAcccordionContainer();
                        }
                        this.isInsertBefore = false;
                    }
                    if (this.enableStickyNotesAnnotation && this.toolbar) {
                        this.toolbar.enableToolbarItem(['CommentTool'], true);
                    }
                    if (this.viewerBase.contextMenuModule) {
                        this.updateContextMenuItems(true);
                    }
                    this.resetAnnotationState();
                    this.viewerBase.isAnnotationCollectionRemoved = false;
                } else {
                    this.clearAnnotations();
                    if (this.toolbarModule) {
                        if (this.isAnnotationToolbarVisible) {
                            this.toolbarModule.showAnnotationToolbar(false);
                        }
                        if (this.isRedactionToolbarVisible) {
                            this.toolbarModule.showRedactionToolbar(false);
                        }
                        if (this.enableStickyNotesAnnotation) {
                            this.toolbarModule.enableToolbarItem(['CommentTool'], false);
                        }
                        this.toolbarModule.enableUndoRedoTool(false);
                    }
                    if (this.viewerBase.navigationPane) {
                        this.viewerBase.navigationPane.closeCommentPanelContainer();
                    }
                    if (this.viewerBase.contextMenuModule) {
                        this.updateContextMenuItems(false);
                    }
                }
                if (this.toolbarModule) {
                    this.toolbarModule.enableToolbarItem(['AnnotationEditTool'], newProp.enableAnnotation);
                    this.toolbarModule.enableToolbarItem(['RedactionEditTool'], newProp.enableAnnotation);
                }
                break;
            case 'isPageOrganizerOpen':
                if (!isNullOrUndefined(newProp.isPageOrganizerOpen)) {
                    if (this.pageOrganizer && this.enablePageOrganizer) {
                        if (newProp.isPageOrganizerOpen) {
                            this.pageOrganizer.openPageOrganizer();
                        }
                        else {
                            this.pageOrganizer.closePageOrganizer();
                        }
                    }
                }
                break;
            case 'isThumbnailViewOpen':
                if (!this.viewerBase.isSkipThumbnailRender) {
                    if (!isNullOrUndefined(newProp.isThumbnailViewOpen)) {
                        const thumbnailButton: HTMLButtonElement | null = document.getElementById(this.element.id + '_thumbnail_view') as HTMLButtonElement;
                        if (this.thumbnailView && this.enableThumbnail && !isNullOrUndefined(thumbnailButton)) {
                            if (newProp.isThumbnailViewOpen) {
                                this.thumbnailView.openThumbnailPane();
                            }
                            else {
                                this.thumbnailView.closeThumbnailPane();
                            }
                        }
                    }
                } else {
                    this.viewerBase.isSkipThumbnailRender = false;
                }
                break;
            case 'isBookmarkPanelOpen':
                if (!isNullOrUndefined(newProp.isBookmarkPanelOpen)) {
                    if (this.bookmark && this.enableBookmark) {
                        if (newProp.isBookmarkPanelOpen) {
                            this.bookmark.openBookmarkPane();
                        }
                        else {
                            this.bookmark.closeBookmarkPane();
                        }
                    }
                }
                break;
            case 'enableBookmark':
                if (!isNullOrUndefined(newProp.enableBookmark)) {
                    if (newProp.enableBookmark) {
                        this.bookmark.createRequestForBookmarks();
                    }
                }
                break;
            case 'enableLayerView':
                if (!isNullOrUndefined(newProp.enableLayerView)) {
                    if (newProp.enableLayerView) {
                        if (this.viewerBase.navigationPane && this.viewerBase.clientSideRendering) {
                            this.viewerBase.navigationPane.addLayerViewButton(true);
                        }
                        if (this.viewerBase.pageCount > 0 && this.pdfRendererModule) {
                            this.layerViewModule.loadLayers();
                        }
                    } else {
                        if (this.viewerBase.navigationPane) {
                            this.viewerBase.navigationPane.closeLayerPane();
                            this.viewerBase.navigationPane.addLayerViewButton(false);
                        }
                    }
                }
                break;
            case 'enableThumbnail':
                if (!isNullOrUndefined(newProp.enableThumbnail)) {
                    if (!(Browser.isDevice && !this.enableDesktopMode) && newProp.enableThumbnail) {
                        this.thumbnailView.createThumbnailContainer();
                        this.thumbnailView.createRequestForThumbnails();
                    }
                }
                break;
            case 'enableBookmarkStyles':
                if (!isNullOrUndefined(newProp.enableBookmarkStyles)) {
                    if (!(Browser.isDevice && !this.enableDesktopMode) && this.enableBookmark && this.bookmark) {
                        this.bookmark.handleBookmarkStyles();
                    }
                }
                break;
            case 'enablePageOrganizer':
                if (!isNullOrUndefined(newProp.enablePageOrganizer)) {
                    if (Browser.isDevice && !this.enableDesktopMode && this.toolbar) {
                        this.toolbar.showToolbarItem(['OrganizePagesTool'], newProp.enablePageOrganizer);
                        if (newProp.enablePageOrganizer) {
                            this.toolbar.enableToolbarItem(['OrganizePagesTool'], false);
                        }
                    }
                    else {
                        if (this.viewerBase.navigationPane) {
                            this.viewerBase.navigationPane.addOrganizePageButton(newProp.enablePageOrganizer);
                        }
                    }
                    if (newProp.enablePageOrganizer) {
                        this.pageOrganizer.createRequestForPreview();
                    }
                }
                break;
            case 'enableFormDesigner':
                if (newProp.enableFormDesigner) {
                    this.updateValuesInDesignerData();
                    this.applyFormFieldState();
                    if (isNullOrUndefined(this.toolbarModule.formDesignerToolbarModule)) {
                        this.formatDesignerFieldCollections();
                    }
                    const pageDetails: number[] = Array.from(
                        new Set([
                            ...this.formFieldCollections
                                .filter((a: FormFieldModel) => !isNullOrUndefined(a.pageIndex))
                                .map((a: FormFieldModel) => a.pageIndex)
                        ])
                    ).sort((a: number, b: number) => a - b);
                    this.reRenderDesignerModeFields(pageDetails);
                    this.resetFormFieldState();
                } else {
                    this.clearAllFormFields();
                    if (!isNullOrUndefined(this.toolbarModule)) {
                        if (this.toolbarModule.formDesignerToolbarModule && this.isFormDesignerToolbarVisible) {
                            this.isFormDesignerToolbarVisible = false;
                            this.toolbarModule.formDesignerToolbarModule.showFormDesignerToolbar();
                            this.toolbarModule.deSelectItem(this.toolbarModule.formDesignerItem);
                        }
                        this.toolbarModule.enableUndoRedoTool(false);
                    }
                }
                if (this.toolbarModule) {
                    this.toolbarModule.enableToolbarItem(['FormDesignerEditTool'], newProp.enableFormDesigner);
                }
                break;
            case 'annotationSettings':
                if (this.annotation) {
                    this.annotation.validateCommonAnnotationSettings(newProp.annotationSettings);
                }
                break;
            case 'rectangleSettings':
                if (this.annotation) {
                    if (this.annotation.shapeAnnotationModule) {
                        this.annotation.shapeAnnotationModule.validateRectangleSettings(newProp.rectangleSettings);
                    }
                }
                break;
            case 'circleSettings':
                if (this.annotation) {
                    if (this.annotation.shapeAnnotationModule) {
                        this.annotation.shapeAnnotationModule.validateCircleSettings(newProp.circleSettings);
                    }
                }
                break;
            case 'redactionSettings':
                if (this.annotation) {
                    if (this.annotation.redactionAnnotationModule) {
                        this.annotation.redactionAnnotationModule.validateRedactionSettings(newProp.redactionSettings);
                    }
                }
                break;
            case 'freeTextSettings':
                if (this.annotation) {
                    if (this.annotation.freeTextAnnotationModule) {
                        this.annotation.freeTextAnnotationModule.validateFreeTextSettings(newProp.freeTextSettings);
                    }
                }
                break;
            case 'calloutSettings':
                if (this.annotation) {
                    if (this.annotation.freeTextAnnotationModule) {
                        this.annotation.freeTextAnnotationModule.validateCalloutSettings(newProp.calloutSettings);
                    }
                }
                break;
            case 'radiusSettings':
                if (this.annotation) {
                    if (this.annotation.measureAnnotationModule) {
                        this.annotation.measureAnnotationModule.validateRadiusSettings(newProp.radiusSettings);
                    }
                }
                break;
            }
        }
    }

    /**
     * Clears all form fields from the viewer and resets related collections.
     * - Saves the current state for potential restoration.
     * - Formats field collections before clearing.
     * - Removes HTML elements for each field and re-renders the page.
     * @returns {void}
     */
    private clearAllFormFields(): void {
        this.saveFormFieldState();
        this.formatFieldCollections();
        let pageDetails: number[];
        if (this.formFieldCollection) {
            pageDetails = Array.from(
                new Set([
                    ...this.formFieldCollection
                        .filter((a: PdfFormFieldBaseModel) => !isNullOrUndefined(a.pageIndex))
                        .map((a: PdfFormFieldBaseModel) => a.pageIndex)
                ])
            ).sort((a: number, b: number) => a - b);
        }
        this.formFieldsModule.renderedPageList = [];
        if (!isNullOrUndefined(pageDetails)) {
            for (let i: number = 0; i < pageDetails.length; i++) {
                this.clearSelection(pageDetails[parseInt(i.toString(), 10)]);
                const pageCollection: PdfFormFieldBaseModel[] = this.formFieldCollection.filter((field: PdfFormFieldBaseModel) =>
                    field.pageIndex === pageDetails[parseInt(i.toString(), 10)]);
                for (let j: number = 0; j < pageCollection.length; j++) {
                    const currentField: HTMLElement = document.getElementById('form_field_' +
                        pageCollection[parseInt(j.toString(), 10)].id + '_content_html_element');
                    if (!isNullOrUndefined(currentField)) {
                        currentField.remove();
                    }
                }
                this.renderDrawing(null, pageDetails[parseInt(i.toString(), 10)]);
                if (!isNullOrUndefined(this.formFieldsModule)) {
                    this.formFieldsModule.renderFormFields(pageDetails[parseInt(i.toString(), 10)], false);
                }
            }
        }
        this.formFieldCollection = [];
        this.viewerBase.formFieldCollection = [];
    }

    /**
     * Formats and rebuilds form field collections from session storage data.
     * - Reads stored form field data.
     * - Creates FormFieldModel objects for each valid field.
     * @returns {void}
     */
    private formatFieldCollections(): void {
        this.formFieldCollections = [];
        const data: string = this.viewerBase.getItemFromSessionStorage('_formfields');
        const designData: string = this.viewerBase.getItemFromSessionStorage('_formDesigner');
        if (!isNullOrUndefined(data) && !isNullOrUndefined(designData)) {
            const parsedFieldData: PdfRenderedFields[] = JSON.parse(data);
            const parsedDesignData: IFormFieldCollection[] = JSON.parse(designData);
            if (parsedFieldData.length < parsedDesignData.length) {
                this.renderedFormFields = [];
                this.renderedFormFields = parsedFieldData;
                for (let i: number = parsedFieldData.length; i < parsedDesignData.length; i++) {
                    const currentData: PdfFormFieldBaseModel = this.formFieldCollection[parseInt(i.toString(), 10)];
                    this.addFormFieldsData(currentData);
                }
                this.viewerBase.setItemInSessionStorage(this.renderedFormFields, '_formfields');
            }
        }
        else if (isNullOrUndefined(data) && !isNullOrUndefined(this.formFieldCollection) && this.formFieldCollection.length > 0) {
            const iterateData: PdfFormFieldBaseModel[] = this.formFieldCollection;
            for (let i: number = 0; i < iterateData.length; i++) {
                this.addFormFieldsData(this.formFieldCollection[parseInt(i.toString(), 10)]);
            }
            for (let i: number = 0; i < this.renderedFormFields.length; i++) {
                const currentField: PdfRenderedFields = this.renderedFormFields[parseInt(i.toString(), 10)];
                if (currentField.ActualFieldName !== null) {
                    currentField['uniqueID'] = this.element.id + 'input_' + currentField.PageIndex + '_' + i;
                }
            }
            this.viewerBase.setItemInSessionStorage(this.renderedFormFields, '_formfields');
            if (!isNullOrUndefined(this.storePageData)) {
                this.isClearCollections = true;
                this.formFieldsModule.formFieldCollections(this.storePageData);
                this.isClearCollections = false;
            }
        }
        this.viewerBase.sessionStorageManager.removeItem(this.viewerBase.documentId + '_formDesigner');
    }

    private addFormFieldsData(fieldData: PdfFormFieldBaseModel): void {
        const currentField: PdfFormFieldBaseModel = fieldData;
        switch (currentField.formFieldAnnotationType) {
        case 'Textbox':
        case 'PasswordField':
            this.addTextBoxField(currentField, currentField.pageIndex, currentField.bounds);
            break;
        case 'Checkbox':
            this.addCheckBoxField(currentField, currentField.pageIndex, currentField.bounds);
            break;
        case 'RadioButton':
            this.addRadioButtonField(currentField, currentField.pageIndex);
            break;
        case 'DropdownList':
            this.addComboBoxField(currentField, currentField.pageIndex);
            break;
        case 'ListBox':
            this.addListBoxField(currentField, currentField.pageIndex);
            break;
        case 'SignatureField':
        case 'InitialField':
            this.addSignatureField(currentField, currentField.pageIndex, currentField.bounds);
            break;
        }
    }

    private addTextBoxField(textBox: PdfFormFieldBaseModel, pageNumber: number, bounds: PdfBoundsModel): void {
        const formFields: PdfRenderedFields = new PdfRenderedFields();
        formFields.FieldName = textBox.name;
        formFields.ActualFieldName = textBox.name;
        if (textBox.formFieldAnnotationType === 'PasswordField') {
            formFields.Name = 'Password';
        } else {
            formFields.Name = 'Textbox';
        }
        formFields.ToolTip = textBox.tooltip;
        if (!isNullOrUndefined(bounds)) {
            formFields.LineBounds = { X: this.viewerBase.ConvertPixelToPoint(bounds.x), Y: this.viewerBase.ConvertPixelToPoint(bounds.y),
                Width: this.viewerBase.ConvertPixelToPoint(bounds.width), Height: this.viewerBase.ConvertPixelToPoint(bounds.height) };
        } else {
            formFields.LineBounds = {
                X: textBox.bounds.x, Y: textBox.bounds.y, Width: textBox.bounds.width,
                Height: textBox.bounds.height
            };
        }
        formFields.TabIndex = (textBox as HTMLElement).tabIndex;
        formFields.PageIndex = pageNumber;
        formFields.BorderWidth = textBox.thickness;
        if (!isNullOrUndefined(textBox.backgroundColor)) {
            const backgroundColor: number[] = this.parseHexToRgbaValues(textBox.backgroundColor as string);
            formFields.BackColor = { R: backgroundColor[0], G: backgroundColor[1], B: backgroundColor[2] };
        }
        else {
            formFields.IsTransparent = true;
        }
        formFields.Alignment = this.getAlignmentValue(textBox.alignment);
        formFields.MaxLength = textBox.maxLength;
        formFields.Visible = textBox.visibility === 'visible' ? 0 : 1;
        formFields.InsertSpaces = textBox.insertSpaces;
        formFields.Rotation = textBox.rotateAngle;
        formFields.IsReadonly = textBox.isReadonly;
        formFields.IsRequired = textBox.isRequired;
        if (!isNullOrUndefined(textBox.color)) {
            if (textBox.color === 'black') {
                formFields.FontColor = { R: 0, G: 0, B: 0 };
            } else {
                const color: number[] = this.parseHexToRgbaValues(textBox.color);
                formFields.FontColor = { R: color[0], G: color[1], B: color[2] };
            }
        }
        if (!isNullOrUndefined(textBox.borderColor)) {
            const borderColor: number[] = this.parseHexToRgbaValues(textBox.borderColor as string);
            formFields.BorderColor = { R: borderColor[0], G: borderColor[1], B: borderColor[2] };
        }
        formFields.Text = textBox.value;
        formFields.Multiline = textBox.isMultiline;
        formFields.RotationAngle = textBox.rotateAngle;
        if (!isNullOrUndefined(textBox.customData)) {
            formFields.CustomData = textBox.customData;
        }
        formFields.TextList = [];
        formFields.Value = textBox.value;
        this.renderedFormFields.push(formFields);
    }

    private addCheckBoxField(chkField: PdfFormFieldBaseModel, index: number, bounds: PdfBoundsModel): void {
        const formFields: PdfRenderedFields = new PdfRenderedFields();
        formFields.Name = 'CheckBox';
        formFields.ToolTip = chkField.tooltip;
        formFields.LineBounds = {
            X: this.viewerBase.ConvertPixelToPoint(bounds.x), Y: this.viewerBase.ConvertPixelToPoint(bounds.y),
            Width: this.viewerBase.ConvertPixelToPoint(bounds.width),
            Height: this.viewerBase.ConvertPixelToPoint(bounds.height)
        };
        formFields.Selected = chkField.isChecked;
        formFields.GroupName = chkField.name.replace(/[^0-9a-zA-Z]+/g, '');
        formFields.ActualFieldName = chkField.name;
        formFields.PageIndex = index;
        if (!isNullOrUndefined(chkField.backgroundColor)) {
            const backgroundColor: number[] = this.parseHexToRgbaValues(chkField.backgroundColor as string);
            formFields.BackColor = { R: backgroundColor[0], G: backgroundColor[1], B: backgroundColor[2] };
            formFields.IsTransparent = false;
        }
        else {
            formFields.IsTransparent = true;
        }
        formFields.BorderWidth = chkField.thickness;
        if (!isNullOrUndefined(chkField.borderColor)) {
            const borderColor: number[] = this.parseHexToRgbaValues(chkField.borderColor as string);
            formFields.BorderColor = { R: borderColor[0], G: borderColor[1], B: borderColor[2] };
        }
        formFields.RotationAngle = chkField.rotateAngle;
        formFields.Rotation = chkField.rotateAngle;
        formFields.IsReadonly = chkField.isReadonly;
        formFields.IsRequired = chkField.isRequired;
        formFields.Visible = chkField.visibility === 'visible' ? 0 : 1;
        formFields.Value = chkField.value;
        formFields.Selected = chkField.isChecked;
        formFields.CustomData = chkField.customData;
        this.renderedFormFields.push(formFields);
    }

    private addRadioButtonField(item: PdfFormFieldBaseModel, index: number): void {
        const formFields: PdfRenderedFields = new PdfRenderedFields();
        formFields.Name = 'RadioButton';
        formFields.ToolTip = item.tooltip;
        formFields.GroupName = parent.name.replace(/[^0-9a-zA-Z]+/g, '');
        formFields.ActualFieldName = item.name;
        formFields.Selected = item.isSelected;
        formFields.LineBounds = { X: this.viewerBase.ConvertPixelToPoint(item.bounds.x),
            Y: this.viewerBase.ConvertPixelToPoint(item.bounds.y),
            Width: this.viewerBase.ConvertPixelToPoint(item.bounds.width),
            Height: this.viewerBase.ConvertPixelToPoint(item.bounds.height) };
        formFields.Value = item.value;
        formFields.PageIndex = index;
        if (!isNullOrUndefined(item.backgroundColor)) {
            const backgroundColor: number[] = this.parseHexToRgbaValues(item.backgroundColor as string);
            formFields.BackColor = { R: backgroundColor[0], G: backgroundColor[1], B: backgroundColor[2] };
            formFields.IsTransparent = false;
        }
        else {
            formFields.IsTransparent = true;
        }
        formFields.BorderWidth = item.thickness;
        if (!isNullOrUndefined(item.borderColor)) {
            const borderColor: number[] = this.parseHexToRgbaValues(item.borderColor as string);
            formFields.BorderColor = { R: borderColor[0], G: borderColor[1], B: borderColor[2] };
        }
        formFields.Rotation = item.rotateAngle;
        formFields.IsRequired = item.isRequired;
        formFields.IsReadonly = item.isReadonly;
        formFields.Visible = item.visibility === 'visible' ? 0 : 1;
        formFields.RotationAngle = item.rotateAngle;
        formFields.CustomData = item.customData;
        this.renderedFormFields.push(formFields);
    }

    private addComboBoxField(comboBoxField: PdfFormFieldBaseModel, pageNumber: number): void {
        const formFields: PdfRenderedFields = new PdfRenderedFields();
        formFields.Name = 'DropDown';
        formFields.ToolTip = comboBoxField.tooltip;
        formFields.FieldName = comboBoxField.name;
        formFields.Selected = comboBoxField.isSelected;
        formFields.ActualFieldName = comboBoxField.name;
        formFields.selectedIndex = comboBoxField.selectedIndex as unknown as number;
        formFields.LineBounds = {
            X: this.viewerBase.ConvertPixelToPoint(comboBoxField.bounds.x), Y: this.viewerBase.ConvertPixelToPoint(comboBoxField.bounds.y),
            Width: this.viewerBase.ConvertPixelToPoint(comboBoxField.bounds.width),
            Height: this.viewerBase.ConvertPixelToPoint(comboBoxField.bounds.height)
        };
        formFields.PageIndex = pageNumber;
        if (!isNullOrUndefined(comboBoxField.backgroundColor)) {
            const backgroundColor: number[] = this.parseHexToRgbaValues(comboBoxField.backgroundColor as string);
            formFields.BackColor = { R: backgroundColor[0], G: backgroundColor[1], B: backgroundColor[2] };
            formFields.IsTransparent = false;
        }
        else {
            formFields.IsTransparent = true;
        }
        formFields.BorderWidth = comboBoxField.thickness;
        if (!isNullOrUndefined(comboBoxField.borderColor)) {
            const borderColor: number[] = this.parseHexToRgbaValues(comboBoxField.borderColor as string);
            formFields.BorderColor = { R: borderColor[0], G: borderColor[1], B: borderColor[2] };
        }
        if (!isNullOrUndefined(comboBoxField.color)) {
            if (comboBoxField.color === 'black') {
                formFields.FontColor = { R: 0, G: 0, B: 0 };
            } else {
                const color: number[] = this.parseHexToRgbaValues(comboBoxField.color);
                formFields.FontColor = { R: color[0], G: color[1], B: color[2] };
            }
        }
        formFields.Rotation = comboBoxField.rotateAngle;
        formFields.IsRequired = comboBoxField.isRequired;
        formFields.IsReadonly = comboBoxField.isReadonly;
        formFields.Visible = comboBoxField.visibility === 'visible' ? 0 : 1;
        formFields.RotationAngle = comboBoxField.rotateAngle;
        formFields.Alignment = this.getAlignmentValue(comboBoxField.alignment);
        formFields.CustomData = comboBoxField.customData;
        formFields.TextList = [];
        const options: ItemModel[] = comboBoxField.options;
        if (options.length > 0) {
            for (let i: number = 0; i < comboBoxField.options.length; i++) {
                const item: ItemModel = comboBoxField.options[parseInt(i.toString(), 10)];
                if (item) {
                    formFields.ComboBoxList.push({ itemName: item.itemName, itemValue: item.itemValue });
                    formFields.TextList.push({ itemName: item.itemName, itemValue: item.itemValue });
                }
            }
        }
        if (comboBoxField.options.length > 0 && comboBoxField.selectedIndex as unknown as number < comboBoxField.options.length &&
            comboBoxField.selectedIndex as unknown as number !== -1) {
            formFields.SelectedValue = comboBoxField.options[comboBoxField.selectedIndex as unknown as number].itemValue;
        } else {
            formFields.SelectedValue = '';
        }
        this.renderedFormFields.push(formFields);
    }

    private addListBoxField(listBoxField: PdfFormFieldBaseModel, pageNumber: number): void {
        const formFields: PdfRenderedFields = new PdfRenderedFields();
        formFields.Name = 'ListBox';
        formFields.ToolTip = listBoxField.tooltip;
        formFields.Text = listBoxField.name.replace(/[^0-9a-zA-Z]+/g, '');
        formFields.ActualFieldName = listBoxField.name;
        formFields.selectedIndex = listBoxField.selectedIndex as unknown as number;
        formFields.LineBounds = {
            X: this.viewerBase.ConvertPixelToPoint(listBoxField.bounds.x), Y: this.viewerBase.ConvertPixelToPoint(listBoxField.bounds.y),
            Width: this.viewerBase.ConvertPixelToPoint(listBoxField.bounds.width),
            Height: this.viewerBase.ConvertPixelToPoint(listBoxField.bounds.height)
        };
        formFields.TabIndex = (listBoxField as HTMLElement).tabIndex;
        formFields.PageIndex = pageNumber;
        formFields.BorderWidth = listBoxField.thickness;
        if (!isNullOrUndefined(listBoxField.backgroundColor)) {
            const backgroundColor: number[] = this.parseHexToRgbaValues(listBoxField.backgroundColor as string);
            formFields.BackColor = { R: backgroundColor[0], G: backgroundColor[1], B: backgroundColor[2] };
            formFields.IsTransparent = false;
        }
        else {
            formFields.IsTransparent = true;
        }
        if (!isNullOrUndefined(listBoxField.color)) {
            if (listBoxField.color === 'black') {
                formFields.FontColor = { R: 0, G: 0, B: 0 };
            } else {
                const color: number[] = this.parseHexToRgbaValues(listBoxField.color);
                formFields.FontColor = { R: color[0], G: color[1], B: color[2] };
            }
        }
        if (!isNullOrUndefined(listBoxField.borderColor)) {
            const borderColor: number[] = this.parseHexToRgbaValues(listBoxField.borderColor as string);
            formFields.BorderColor = { R: borderColor[0], G: borderColor[1], B: borderColor[2] };
        }
        formFields.Rotation = listBoxField.rotateAngle;
        formFields.IsReadonly = listBoxField.isReadonly;
        formFields.IsRequired = listBoxField.isRequired;
        formFields.Visible = listBoxField.visibility === 'visible' ? 0 : 1;
        formFields.MultiSelect = (listBoxField as { isMultiSelect: boolean; }).isMultiSelect;
        formFields.Alignment = this.getAlignmentValue(listBoxField.alignment);
        formFields.RotationAngle = listBoxField.rotateAngle;
        formFields.CustomData = listBoxField.customData;
        const options: ItemModel[] = listBoxField.options;
        if (options.length > 0) {
            for (let i: number = 0; i < listBoxField.options.length; i++) {
                const item: ItemModel = listBoxField.options[parseInt(i.toString(), 10)];
                if (item) {
                    formFields.TextList.push({ itemName: item.itemName, itemValue: item.itemValue });
                }
            }
        }
        this.renderedFormFields.push(formFields);
    }

    private addSignatureField(signatureField: PdfFormFieldBaseModel, index: number, bounds: PdfBoundsModel): void {
        const formFields: PdfRenderedFields = new PdfRenderedFields();
        formFields.Name = 'SignatureField';
        formFields.ToolTip = signatureField.tooltip;
        formFields.FieldName = signatureField.name;
        formFields.ActualFieldName = signatureField.name;
        formFields.LineBounds = { X: this.viewerBase.ConvertPixelToPoint(bounds.x), Y: this.viewerBase.ConvertPixelToPoint(bounds.y),
            Width: this.viewerBase.ConvertPixelToPoint(bounds.width), Height: this.viewerBase.ConvertPixelToPoint(bounds.height) };
        formFields.PageIndex = index;
        formFields.TabIndex = (signatureField as HTMLElement).tabIndex;
        formFields.BorderWidth = signatureField.thickness;
        formFields.IsReadonly = signatureField.isReadonly;
        formFields.IsRequired = signatureField.isRequired;
        formFields.Visible = signatureField.visibility === 'visible' ? 0 : 1;
        if (!isNullOrUndefined(signatureField.backgroundColor)) {
            const backgroundColor: number[] = this.parseHexToRgbaValues(signatureField.backgroundColor as string);
            formFields.BackColor = { R: backgroundColor[0], G: backgroundColor[1], B: backgroundColor[2] };
            formFields.IsTransparent = false;
        }
        else if (formFields.IsReadonly) {
            formFields.IsTransparent = true;
        }
        formFields.IsSignatureField = true;
        formFields.Rotation = signatureField.rotateAngle;
        formFields.RotationAngle = signatureField.rotateAngle;
        if (signatureField.formFieldAnnotationType === 'InitialField') {
            formFields.IsInitialField = true;
        }
        formFields.CustomData = signatureField.customData;
        this.renderedFormFields.push(formFields);
        if (signatureField.value !== '') {
            const supportField: PdfRenderedFields = new PdfRenderedFields();
            supportField.LineBounds = (signatureField as { signatureBound: IFormFieldBound; }).signatureBound;
            supportField.ActualFieldName = null;
            supportField.FieldName = formFields.FieldName + '_' + this.signCount + 1;
            supportField.Value = signatureField.value;
            supportField.PageIndex = index;
            if (signatureField.signatureType === 'Image') {
                supportField.Name = 'SignatureImage';
            } else if (signatureField.signatureType === 'Path') {
                supportField.Name = 'ink';
                const collectionData: object[] = splitArrayCollection(JSON.parse(signatureField.value));
                supportField.Value = getPathString(collectionData);
            } else if (signatureField.signatureType === 'Text') {
                supportField.Name = 'SignatureText';
                supportField.FontSize = 40;
            }
            this.renderedFormFields.push(supportField);
        }
    }

    private getAlignmentValue(alignment: string): number {
        // Map alignment (IFormField uses string, PdfRenderedFields uses number)
        let alignmentValue: number;
        switch (alignment) {
        case 'left':
            alignmentValue = 0;
            break;
        case 'center':
            alignmentValue = 1;
            break;
        case 'right':
            alignmentValue = 2;
            break;
        case 'justify':
            alignmentValue = 3;
            break;
        default:
            alignmentValue = 0; // Default to left
            break;
        }
        return alignmentValue;
    }

    /**
     * @private
     * @returns {void}
     */
    public updateValuesInDesignerData(): void {
        if (this.temporaryFormFieldState && this.temporaryFormFieldState.designerSessionData &&
            this.temporaryFormFieldState.designerSessionData.length > 0) {
            const designerFields: IFormFieldCollection[] = JSON.parse(this.temporaryFormFieldState.designerSessionData);
            const fillFields: IFormFieldSessionData[] = JSON.parse(this.viewerBase.getItemFromSessionStorage('_formfields'));
            const supportFields: IFormFieldSessionData[] = fillFields.filter((item: IFormFieldSessionData) => {
                return item.ActualFieldName === null;
            });
            const actualFields: IFormFieldSessionData[] = fillFields.filter((item: IFormFieldSessionData) => {
                return item.ActualFieldName !== null;
            });
            for (let i: number = 0; i < actualFields.length; i++) {
                const currentField: IFormFieldSessionData = actualFields[parseInt(i.toString(), 10)];
                if (designerFields.length > 0) {
                    for (let j: number = 0; j < designerFields.length; j++) {
                        const currentDesignerField: IFormField = designerFields[parseInt(j.toString(), 10)].FormField as IFormField;
                        if (currentField.ActualFieldName === currentDesignerField.name) {
                            if (currentField.Name === 'CheckBox' && currentDesignerField.formFieldAnnotationType === 'Checkbox') {
                                currentDesignerField.isSelected = currentField.Selected;
                                currentDesignerField.isChecked = currentField.Selected;
                            }
                            else if (currentField.Name === 'RadioButton' && currentDesignerField.formFieldAnnotationType === 'RadioButton') {
                                currentDesignerField.radiobuttonItem[0].isChecked = currentField.Selected;
                            }
                            else if ((currentField.Name === 'Textbox' && currentDesignerField.formFieldAnnotationType === 'Textbox') ||
                                (currentField.Name === 'Password' && currentDesignerField.formFieldAnnotationType === 'PasswordField')) {
                                currentDesignerField.value = currentField.Value;
                            } else if ((currentField.Name === 'DropDown' && currentDesignerField.formFieldAnnotationType === 'DropdownList') ||
                                (currentField.Name === 'ListBox' && currentDesignerField.formFieldAnnotationType === 'ListBox')) {
                                currentDesignerField.value = (currentField as PdfRenderedFields).SelectedValue;
                                currentDesignerField.selectedIndex = [];
                                currentDesignerField.selectedIndex.push((currentField as
                                                                         PdfFormFieldBaseModel).selectedIndex as unknown as number);
                            }
                            else if ((currentField.Name === 'SignatureField' && currentDesignerField.formFieldAnnotationType === 'SignatureField') ||
                                (currentField.Name === 'InitialField' && currentDesignerField.formFieldAnnotationType === 'InitialField')) {
                                if (currentDesignerField.value !== '') {
                                    break;
                                } else if (supportFields.length > 0) {
                                    for (let k: number = 0; k < supportFields.length; k++) {
                                        const signField: IFormFieldSessionData = supportFields[parseInt(k.toString(), 10)];
                                        if ((signField as PdfRenderedFields).FieldName.split('_')[0] === (currentField as PdfRenderedFields).FieldName) {
                                            let value: string = signField.Value;
                                            if (signField.Name === 'ink') {
                                                value = JSON.stringify(processPathData(signField.Value));
                                                currentDesignerField.signatureType = 'Path';
                                            } else if (signField.Name === 'SignatureImage') {
                                                currentDesignerField.signatureType = 'Image';
                                            } else {
                                                currentDesignerField.signatureType = 'Text';
                                                currentDesignerField.fontSize = 40;
                                            }
                                            currentDesignerField.signatureBound = (
                                                signField as PdfRenderedFields).LineBounds as PdfBoundsModel;
                                            currentDesignerField.value = value;
                                            break;
                                        }
                                    }
                                } else if (currentDesignerField.value === '' && currentField.Value !== '' && currentField.Value !== null) {
                                    // eslint-disable-next-line security/detect-unsafe-regex
                                    const pathRegex: RegExp = /^([MLHVCSQTAZmlhvcsqtaz]\s*-?\d+(\.\d+)?(,?\s*-?\d+(\.\d+)?)*\s*)+$/;
                                    const isPath: boolean = pathRegex.test(currentField.Value.trim());
                                    const imageRegex: RegExp = /^data:image\/[a-zA-Z]+;base64,[A-Za-z0-9+/]+={0,2}$/;
                                    const isImage: boolean = imageRegex.test(currentField.Value.trim());
                                    let value: string = currentField.Value;
                                    if (isPath) {
                                        value = JSON.stringify(processPathData(currentField.Value));
                                        currentDesignerField.signatureType = 'Path';
                                    } else if (isImage) {
                                        currentDesignerField.signatureType = 'Image';
                                    } else {
                                        currentDesignerField.signatureType = 'Text';
                                        currentDesignerField.fontSize = 40;
                                    }
                                    currentDesignerField.signatureBound = (currentField as PdfRenderedFields).Bounds as PdfBoundsModel;
                                    currentDesignerField.value = value;
                                }
                            }
                        }
                    }
                }
            }
            this.temporaryFormFieldState.designerSessionData = JSON.stringify(designerFields);
        }
    }

    /**
     * Saves the current state of form fields and session data for restoration.
     * @returns {void}
     */
    private saveFormFieldState(): void {
        const designerData: string = this.viewerBase.getItemFromSessionStorage('_formDesigner');
        const fieldData: string = this.viewerBase.getItemFromSessionStorage('_formfields');
        this.temporaryFormFieldState = {
            formFieldCollection: this.formFieldCollection ? this.formFieldCollection : [] as PdfFormFieldBaseModel[],
            formFieldCollections: this.formFieldCollections ? this.formFieldCollections : [] as FormFieldModel[],
            formFieldCollectionBase: this.viewerBase.formFieldCollection ? this.viewerBase.
                formFieldCollection : [] as IFormFieldCollection[],
            designerSessionData: designerData ? designerData : ''
        };
    }

    /**
     * Resets the temporary form field state to empty values.
     * @returns {void}
     */
    private resetFormFieldState(): void {
        this.temporaryFormFieldState = {
            formFieldCollection: [] as PdfFormFieldBaseModel[],
            formFieldCollections: [] as FormFieldModel[],
            formFieldCollectionBase: [] as IFormFieldCollection[],
            designerSessionData: '' as string
        };
    }

    /**
     * Applies the previously saved form field state back to the viewer.
     * - Restores collections and session storage data.
     * @returns {void}
     */
    private applyFormFieldState(): void {
        if (this.temporaryFormFieldState) {
            const proxy: StoreFormFieldState = this.temporaryFormFieldState;
            this.formFieldCollection = proxy.formFieldCollection.length > 1 ? proxy.formFieldCollection : this.formFieldCollection;
            this.formFieldCollections = proxy.formFieldCollections.length > 1 ? proxy.formFieldCollections : this.formFieldCollections;
            this.viewerBase.formFieldCollection = proxy.formFieldCollectionBase.length > 1 ?
                proxy.formFieldCollectionBase : this.viewerBase.formFieldCollection;
            if (proxy.designerSessionData && proxy.designerSessionData.length > 0) {
                const designData: IFormFieldSessionData[] = JSON.parse(proxy.designerSessionData);
                this.viewerBase.setItemInSessionStorage(designData, '_formDesigner');
            }
        }
    }

    /**
     * Formats designer-specific field collections and updates session storage.
     * - Initializes form designer toolbar.
     * - Cleans up unique IDs from stored fields.
     * @returns {void}
     */
    private formatDesignerFieldCollections(): void {
        this.toolbarModule.formDesignerToolbarModule = this.toolbar.getFormDesignerToolbarModule();
        this.isInsertBefore = true;
        if (!Browser.isDevice || this.enableDesktopMode) {
            this.toolbarModule.formDesignerToolbarModule.initializeFormDesignerToolbar();
        }
        this.isInsertBefore = false;
        const data: string = this.viewerBase.getItemFromSessionStorage('_formfields');
        this.viewerBase.sessionStorageManager.removeItem(this.viewerBase.documentId + '_formfields');
        if (data) {
            const formFieldData: IFormFieldSessionData[] = JSON.parse(data);
            for (let i: number = 0; i < formFieldData.length; i++) {
                const currentField: IFormFieldSessionData = formFieldData[parseInt(i.toString(), 10)];
                delete currentField['uniqueID'];
            }
            this.viewerBase.sessionStorageManager.setItem(this.viewerBase.documentId + '_formfields', JSON.stringify(formFieldData));
        }
        if (!isNullOrUndefined(this.storePageData)) {
            this.isClearCollections = true;
            this.formFieldsModule.formFieldCollections(this.storePageData);
            this.isClearCollections = false;
        }
    }

    /**
     * @param {number[]} pageDetails - gets the page collection details
     * Re-renders form fields in designer mode for the given pages.
     * - Clears previous rendered pages.
     * - Recreates canvas and form fields for each page.
     * @returns {void}
     */
    private reRenderDesignerModeFields(pageDetails: number[]): void {
        if (!isNullOrUndefined(this.formFieldsModule)) {
            this.formFieldsModule.renderedPageList = [];
            for (let i: number = 0; i < pageDetails.length; i++) {
                if (!isNullOrUndefined(this.magnificationModule)) {
                    this.magnificationModule.designNewCanvas(pageDetails[parseInt(i.toString(), 10)]);
                }
                this.formFieldsModule.renderFormFields(pageDetails[parseInt(i.toString(), 10)], false);
            }
        }
    }

    private parseHexToRgbaValues(hex: string): number[] {
        if (!hex || !hex.startsWith('#')) {
            throw new Error('Invalid hex color');
        }
        hex = hex.replace('#', '').trim();
        // Expand shorthand hex like #abc or #abcd
        if (hex.length === 3 || hex.length === 4) {
            hex = hex.split('').map((c: string) => c + c).join('');
        }
        if (hex.length !== 6 && hex.length !== 8) {
            throw new Error('Invalid hex length');
        }
        const r: number = parseInt(hex.slice(0, 2), 16);
        const g: number = parseInt(hex.slice(2, 4), 16);
        const b: number = parseInt(hex.slice(4, 6), 16);
        const a: number = hex.length === 8 ? parseInt(hex.slice(6, 8), 16) : 255;
        return [r, g, b, a];
    }

    // Clear annotations when enableAnnotation is set to false
    private clearAnnotations(): void {
        if (this.pageCount > 0) {
            this.saveAnnotationState();
            if (this.annotations.length > 0 || this.signatures.length > 0) {
                const pagesWithAnnotations: number[] = this.getAnnotatedPages(this.annotations, this.signatures);
                pagesWithAnnotations.forEach((pageIndex: number) => {
                    const zoom: number = this.viewerBase.getZoomFactor();
                    const ratio: number = this.viewerBase.getZoomRatio(zoom);
                    const canvasIds: string[] = ['_annotationCanvas_', '_blendAnnotationsIntoCanvas_'];
                    canvasIds.forEach((id: string) => {
                        const canvas: HTMLElement = this.viewerBase.getElement(id + pageIndex) as HTMLCanvasElement;
                        if (canvas) {
                            const width: number = this.viewerBase.pageSize[parseInt(pageIndex.toString(), 10)].width;
                            const height: number = this.viewerBase.pageSize[parseInt(pageIndex.toString(), 10)].height;
                            (canvas as HTMLCanvasElement).width = width * ratio;
                            (canvas as HTMLCanvasElement).height = height * ratio;
                            (canvas as HTMLCanvasElement).style.width = width * zoom + 'px';
                            (canvas as HTMLCanvasElement).style.height = height * zoom + 'px';
                        }
                    });
                    this.clearSelection(pageIndex);
                });
                this.zIndexTable = [];
                this.annotationsCollection = new Map();
                this.annotations = [];
                this.signatures = [];
                this.viewerBase.importedAnnotation = [];
                this.viewerBase.isAnnotationCollectionRemoved = true;
                const annotationCollection: IAnnotationCollection[] = this.viewerBase.createAnnotationsCollection();
                this.viewerBase.annotationComments = annotationCollection;
                this.viewerBase.documentAnnotationCollections = annotationCollection;
                this.viewerBase.isImportedAnnotation = false;
            }
        }
    }

    // Save current annotation state
    private saveAnnotationState(): void {
        this.temporaryAnnotationState = {
            zIndexTable: this.zIndexTable ? this.zIndexTable : [] as ZOrderPageTable[],
            annotationCollection: this.annotations ? this.annotations : [],
            signatureCollection: this.signatures ? this.signatures : [],
            documentAnnotationCollections: this.viewerBase.documentAnnotationCollections ?
                this.viewerBase.documentAnnotationCollections : this.viewerBase.createAnnotationsCollection(),
            annotationsCollection: this.annotationsCollection ? this.annotationsCollection : new Map(),
            annotationComments: this.viewerBase.annotationComments ? this.viewerBase.annotationComments :
                this.viewerBase.createAnnotationsCollection(),
            importedAnnotation: this.viewerBase.importedAnnotation ? this.viewerBase.importedAnnotation : [] as Annotation[],
            isImportedAnnotation: this.viewerBase.isImportedAnnotation ? this.viewerBase.isImportedAnnotation : false
        };
    }

    // Reset annotation state to default
    private resetAnnotationState(): void {
        this.temporaryAnnotationState = {
            zIndexTable: [] as ZOrderPageTable[],
            annotationCollection: [] as IAnnotationItem[],
            signatureCollection: [] as PdfSignAnnotation[],
            documentAnnotationCollections: this.viewerBase.createAnnotationsCollection(),
            annotationsCollection: new Map(),
            annotationComments: this.viewerBase.createAnnotationsCollection(),
            importedAnnotation: [] as Annotation[],
            isImportedAnnotation: false
        };
    }

    // Apply saved annotation state
    private applySavedAnnotationState(): void {
        if (this.temporaryAnnotationState) {
            this.zIndexTable = this.temporaryAnnotationState.zIndexTable;
            this.annotations = this.temporaryAnnotationState.annotationCollection;
            this.signatures = this.temporaryAnnotationState.signatureCollection;
            this.viewerBase.documentAnnotationCollections = this.temporaryAnnotationState.documentAnnotationCollections;
            this.annotationsCollection = this.temporaryAnnotationState.annotationsCollection;
            this.viewerBase.annotationComments = this.temporaryAnnotationState.annotationComments;
            this.viewerBase.importedAnnotation = this.temporaryAnnotationState.importedAnnotation;
        }
    }

    //Get pages with annotations
    private getAnnotatedPages(annotationCollection: IAnnotationItem[], signatureCollection: PdfSignAnnotation[]): number[] {
        type TPageNumberAnnotation = IMeasureShapeAnnotation | ILinkAnnotation | IRedactionAnnotation |
        IShapeAnnotation | IStampAnnotation | IPopupAnnotation | ITextMarkupAnnotation;
        const pagesWithAnnotations: number[] = Array.from(
            new Set([
                ...annotationCollection
                    .filter((a: IAnnotationItem) => !isNullOrUndefined((a as TPageNumberAnnotation).pageNumber))
                    .map((a: IAnnotationItem) => (a as TPageNumberAnnotation).pageNumber),
                ...signatureCollection
                    .filter((a: PdfSignAnnotation) => !isNullOrUndefined(a.pageNumber))
                    .map((a: PdfSignAnnotation) => a.pageNumber)
            ])
        ).sort((a: number, b: number) => a - b);
        return pagesWithAnnotations;
    }

    //Updates contextmenu items based on enableAnnotation
    private updateContextMenuItems(isEnable: boolean): void {
        const proxy: ContextMenu = this.viewerBase.contextMenuModule as ContextMenu;
        const items: string[] = [proxy.defaultHighlightId, proxy.defaultUnderlineId,
            proxy.defaultStrikethroughId, proxy.defaultSquigglyId, proxy.redactTextId];
        proxy.contextMenuObj.enableItems(items, isEnable, true);
    }

    private showMobileAnnotationToolbar(): void {
        if (this.toolbarModule.annotationToolbarModule.toolbarElement &&
            this.toolbarModule.annotationToolbarModule.toolbarElement.children.length > 0) {
            this.toolbarModule.annotationToolbarModule.toolbarElement.style.display = 'block';
        }
        else if (this.toolbarModule.annotationToolbarModule.toolbar) {
            this.toolbarModule.annotationToolbarModule.toolbarCreated = false;
            this.toolbarModule.annotationToolbarModule.toolbar.destroy();
            this.toolbarModule.annotationToolbarModule.createAnnotationToolbarForMobile();
        }
    }

    /**
     * @param  {CustomStampModel} customStamp - It indicates the customStamp
     * @private
     * @returns {void}
     */
    public renderCustomerStamp(customStamp: CustomStampModel): void {
        this.annotation.stampAnnotationModule.isStampAddMode = true;
        this.annotationModule.stampAnnotationModule.isStampAnnotSelected = true;
        this.viewerBase.stampAdded = true;
        this.viewerBase.isAlreadyAdded = false;
        this.annotation.stampAnnotationModule.createCustomStampAnnotation(customStamp.customStampImageSource,
                                                                          customStamp.customStampName);
    }

    public getPersistData(): string {
        return 'PdfViewer';
    }

    public requiredModules(): ModuleDeclaration[] {
        const modules: ModuleDeclaration[] = [];
        if (this.enableMagnification) {
            modules.push({
                member: 'Magnification', args: [this, this.viewerBase]
            });
        }
        if (this.enableNavigation) {
            modules.push({
                member: 'Navigation', args: [this, this.viewerBase]
            });
        }
        if (this.enableToolbar || this.enableNavigationToolbar || this.enableAnnotationToolbar || this.enableFormDesignerToolbar) {
            modules.push({
                member: 'Toolbar', args: [this, this.viewerBase]
            });
        }
        if (this.enableHyperlink) {
            modules.push({
                member: 'LinkAnnotation', args: [this, this.viewerBase]
            });
        }
        if (this.enableThumbnail) {
            modules.push({
                member: 'ThumbnailView', args: [this, this.viewerBase]
            });
        }
        if (this.enableBookmark) {
            modules.push({
                member: 'BookmarkView', args: [this, this.viewerBase]
            });
        }
        if (this.enableLayerView) {
            modules.push({
                member: 'LayerView', args: [this, this.viewerBase]
            });
        }
        if (this.enableTextSelection) {
            modules.push({
                member: 'TextSelection', args: [this, this.viewerBase]
            });
        }
        if (this.enableTextSearch) {
            modules.push({
                member: 'TextSearch', args: [this, this.viewerBase]
            });
        }
        if (this.enablePrint) {
            modules.push({
                member: 'Print', args: [this, this.viewerBase]
            });
        }
        if (this.enableAnnotation) {
            modules.push({
                member: 'Annotation', args: [this, this.viewerBase]
            });
        }
        if (this.enableFormFields) {
            modules.push({
                member: 'FormFields', args: [this, this.viewerBase]
            });
        }
        if (this.enableFormDesigner && !isBlazor()) {
            modules.push({
                member: 'FormDesigner', args: [this, this.viewerBase]
            });
        }
        if (this.enableAccessibilityTags){
            modules.push({
                member: 'AccessibilityTags', args: [this, this.viewerBase]
            });
        }
        if (isNullOrUndefined(this.serviceUrl) || this.serviceUrl === ''){
            modules.push({
                member: 'PdfRenderer', args: [this, this.viewerBase]
            });
        }
        if (this.enablePageOrganizer) {
            modules.push({
                member: 'PageOrganizer', args: [this, this.viewerBase]
            });
        }
        return modules;
    }
    /** @hidden */
    public defaultLocale: Object = {
        'PdfViewer': 'PDF Viewer',
        'Cancel': 'Cancel',
        'Download file': 'Download file',
        'Download': 'Download',
        'Enter Password': 'This document is password protected. Please enter a password.',
        'File Corrupted': 'File Corrupted',
        'File Corrupted Content': 'The file is corrupted and cannot be opened.',
        'Fit Page': 'Fit Page',
        'Fit Width': 'Fit Width',
        'Automatic': 'Automatic',
        'Go To First Page': 'Show first page',
        'Annotation Signature': 'Annotation Signature',
        'FormField Signature': 'Form Field Signature',
        'Invalid Password': 'Incorrect Password. Please try again.',
        'Next Page': 'Show next page',
        'OK': 'OK',
        'Open': 'Open file',
        'Page Number': 'Current page number',
        'Previous Page': 'Show previous page',
        'Go To Last Page': 'Show last page',
        'Zoom': 'Zoom',
        'Actions': 'Actions',
        'Action Type': 'Action Type',
        'Go To Action': 'Go To Action',
        'Zoom In': 'Zoom in',
        'Zoom Out': 'Zoom out',
        'Page Thumbnails': 'Page Thumbnails',
        'Bookmarks': 'Bookmarks',
        'Print': 'Print file',
        'Organize Pages': 'Organize Pages',
        'Insert Right': 'Insert Right',
        'Insert Left': 'Insert Left',
        'Total': 'Total',
        'Pages': 'Pages',
        'Rotate Right': 'Rotate Right',
        'Rotate Left': 'Rotate Left',
        'Delete Page': 'Delete Page',
        'Delete Pages': 'Delete Pages',
        'Copy Page': 'Copy Page',
        'Copy Pages': 'Copy Pages',
        'Save': 'Save',
        'Save As': 'Save As',
        'Select All': 'Select All',
        'Import Document': 'Import Document',
        'Change Page Zoom': 'Change Page Zoom',
        'Increase Page Zoom': 'Increase Page Zoom',
        'Decrease Page Zoom': 'Decrease Page Zoom',
        'Password Protected': 'Password Required',
        'Copy': 'Copy',
        'Text Selection': 'Text selection tool',
        'Panning': 'Pan mode',
        'Text Search': 'Find text',
        'Find in document': 'Find in document',
        'Match case': 'Match case',
        'Match any word': 'Match any word',
        'Apply': 'Apply',
        'GoToPage': 'Go to Page',
        'No Matches': 'PDF Viewer has finished searching the document. No matches were found.',
        'No More Matches': 'PDF Viewer has finished searching the document. No more matches were found.',
        'No Search Matches': 'No matches found',
        'No More Search Matches': 'No more matches found',
        'Exact Matches': 'EXACT MATCHES',
        'Total Matches': 'TOTAL MATCHES',
        'Undo': 'Undo',
        'Redo': 'Redo',
        'Annotation': 'Add or Edit annotations',
        'FormDesigner': 'Add and Edit Form Fields',
        'Highlight': 'Highlight Text',
        'Underline': 'Underline Text',
        'Strikethrough': 'Strikethrough Text',
        'Squiggly': 'Squiggly Text',
        'Delete': 'Delete annotation',
        'Opacity': 'Opacity',
        'Color edit': 'Change Color',
        'Opacity edit': 'Change Opacity',
        'Highlight context': 'Highlight',
        'Underline context': 'Underline',
        'Strikethrough context': 'Strikethrough',
        'Squiggly context': 'Squiggly',

        'Server error': 'Web-service is not listening. PDF Viewer depends on web-service for all it\'s features. Please start the web service to continue.',

        'Client error': 'Client-side error is found. Please check the custom headers provided in the AjaxRequestSettings property and web action methods in the ServerActionSettings property.',
        'Cors policy error': 'Unable to retrieve the document due to an invalid URL or access restrictions. Please check the document URL and try again.',
        'Open text': 'Open',
        'First text': 'First Page',
        'Previous text': 'Previous Page',
        'Next text': 'Next Page',
        'Last text': 'Last Page',
        'Zoom in text': 'Zoom In',
        'Zoom out text': 'Zoom Out',
        'Selection text': 'Selection',
        'Pan text': 'Pan',
        'Print text': 'Print',
        'Search text': 'Search',
        'Annotation Edit text': 'Edit Annotation',
        'FormDesigner Edit text': 'Add and Edit Form Fields',
        'Line Thickness': 'Line Thickness',
        'Eraser Thickness': 'Eraser Thickness',
        'Eraser': 'Eraser',
        'Line Properties': 'Line Properties',
        'Start Arrow': 'Start Arrow',
        'End Arrow': 'End Arrow',
        'Line Style': 'Line Style',
        'Fill Color': 'Fill Color',
        'Line Color': 'Line Color',
        'None': 'None',
        'Calculate': 'CALCULATE',
        'Condition': 'Condition',
        'Field Pick': 'Field Pick',
        'Formula field': 'Formula field',
        'Script field': 'Script field',
        'Sum (+)': 'Sum (+)',
        'Product (*)': 'Product (*)',
        'Average': 'Average',
        'Minimum': 'Minimum',
        'Maximum': 'Maximum',
        'Custom Expression': 'Custom Expression',
        'Custom Calculation Script': 'Custom Calculation Script',
        'Formula Field': 'Formula Field',
        'Calculation Script': 'Calculation Script',
        'Calculate Pick Error': 'Select at least one field.',
        'Calculate Field Name Error': 'The formula uses a field name that does not exist. Field names are case-sensitive:',
        'Calculate Formula Error': 'The formula is not valid. Use field names, numbers, + - * / and parentheses. Write a space in a name as \\ (backslash space).',
        'Calculate Script Error': 'The script is not valid or uses unsupported JavaScript.',
        'Open Arrow': 'Open',
        'Closed Arrow': 'Closed',
        'Round Arrow': 'Round',
        'Square Arrow': 'Square',
        'Diamond Arrow': 'Diamond',
        'Butt': 'Butt',
        'Cut': 'Cut',
        'Paste': 'Paste',
        'Delete Context': 'Delete',
        'Properties': 'Properties',
        'Add Stamp': 'Add Stamp',
        'Add Shapes': 'Add Shapes',
        'Stroke edit': 'Change Stroke Color',
        'Change thickness': 'Change Border Thickness',
        'Add line': 'Add Line',
        'Add arrow': 'Add Arrow',
        'Add rectangle': 'Add Rectangle',
        'Add circle': 'Add Circle',
        'Add polygon': 'Add Polygon',
        'Add polyline': 'Add Polyline',
        'Polyline Properties': 'Polyline Properties',
        'Add cloud': 'Add Cloud',
        'Add Comments': 'Add Comments',
        'Comments': 'Comments',
        'SubmitForm': 'Submit Form',
        'No Comments Yet': 'No Comments Yet',
        'Accepted': 'Accepted',
        'Completed': 'Completed',
        'Cancelled': 'Cancelled',
        'Rejected': 'Rejected',
        'Leader Length': 'Leader Length',
        'Scale Ratio': 'Scale Ratio',
        'Calibrate': 'Calibrate',
        'Calibrate Distance': 'Calibrate Distance',
        'Calibrate Perimeter': 'Calibrate Perimeter',
        'Calibrate Area': 'Calibrate Area',
        'Calibrate Radius': 'Calibrate Radius',
        'Calibrate Volume': 'Calibrate Volume',
        'Depth': 'Depth',
        'Closed': 'Closed',
        'Round': 'Round',
        'Square': 'Square',
        'Diamond': 'Diamond',
        'Edit': 'Edit',
        'Comment': 'Comment',
        'Comment Panel': 'Comment Panel',
        'Set Status': 'Set Status',
        'Post': 'Post',
        'Page': 'Page',
        'Add a comment': 'Add a comment',
        'Add a reply': 'Add a reply',
        'Comment filter': 'Comment filter',
        'Author': 'Author',
        'Include Replies': 'Include Replies',
        'Annotation type': 'Annotation type',
        'Status': 'Status',
        'Date': 'Date',
        'Color': 'Color',
        'Filter settings': 'Filter settings',
        'Select author': 'Select author',
        'Select annotation type': 'Select annotation type',
        'Select status': 'Select status',
        'Select a date': 'Select a date',
        'Select color': 'Select color',
        'Filter document and comments panel': 'Filter document and comments panel',
        'Redaction': 'Redaction',
        'Redact Text': 'Redact Text',
        'Apply Redactions': 'Apply Redactions',
        'Invalid page range': 'Invalid page range',
        'Apply Redaction': 'Apply Redaction',
        'Redact Content': 'All content marked for redaction will be permanently removed from the document. This action cannot be undone.',
        'Use Overlay Text': 'Use Overlay Text',
        'Overlay Text': 'Overlay Text',
        'Fill Opacity': 'Fill Opacity',
        'Outline Color': 'Outline Color',
        'Repeat Overlay Text': 'Repeat Overlay Text',
        'REDACTED': 'REDACTED',
        'Page Range': 'Page Range',
        'Mark for Redaction': 'Mark for Redaction',
        'Mark Page Range': 'Mark Page Range',
        'Redact Pages': 'Redact Pages',
        'Current Page': 'Current Page',
        'Odd Pages Only': 'Odd Pages Only',
        'Even Pages Only': 'Even Pages Only',
        'Specific Pages': 'Specific Pages',
        'Redaction Panel': 'Redaction Panel',
        'Redact': 'Redact',
        'Close': 'Close',
        'Import Annotations': 'Import annotations from JSON file',
        'Export Annotations': 'Export annotation to JSON file',
        'Export XFDF': 'Export annotation to XFDF file',
        'Import XFDF': 'Import annotations from XFDF file',
        'Add': 'Add',
        'Clear': 'Clear',
        'Bold': 'Bold',
        'Italic': 'Italic',
        'Strikethroughs': 'Strikethrough',
        'Underlines': 'Underline',
        'Superscript': 'Superscript',
        'Subscript': 'Subscript',
        'Align left': 'Align Left',
        'Align right': 'Align Right',
        'Center': 'Center',
        'Justify': 'Justify',
        'Font color': 'Font Color',
        'Text Align': 'Text Align',
        'Text Properties': 'Font Style',
        'Font Style': 'Font Style',
        'SignatureFieldDialogHeaderText': 'Add Signature',
        'HandwrittenSignatureDialogHeaderText': 'Add Signature',
        'InitialFieldDialogHeaderText': 'Add Initial',
        'HandwrittenInitialDialogHeaderText': 'Add Initial',
        'Draw Ink': 'Draw Ink',
        'Freehand Highlight': 'Freehand Highlight',
        'Create': 'Create',
        'Font family': 'Font Family',
        'Font size': 'Font Size',
        'Free Text': 'Free Text',
        'Border Style': 'Border Style',
        'Import Failed': 'Invalid JSON file type or file name; please select a valid JSON file',
        'Import PDF Failed': 'Invalid PDF file type or PDF file not found. Please select a valid PDF file',
        'File not found': 'Imported JSON file is not found in the desired location',
        'Export Failed': 'Export annotations action has failed; please ensure annotations are added properly',
        'of': 'of ',
        'Dynamic': 'Dynamic',
        'Standard Business': 'Standard Business',
        'Sign Here': 'Sign Here',
        'Custom Stamp': 'Custom Stamp',
        'Image Stamp': 'Image Stamp',
        'Text Stamp': 'Text Stamp',
        'Add New Image Stamp': 'Add New Image Stamp',
        'Create New Text Stamp': 'Create New Text Stamp',
        'Enter Signature as Name': 'Enter your name',
        'Draw-hand Signature': 'DRAW',
        'Type Signature': 'TYPE',
        'Upload Signature': 'UPLOAD',
        'Browse Signature Image': 'BROWSE',
        'Save Signature': 'Save Signature',
        'Save Initial': 'Save Initial',
        'Textbox': 'Textbox',
        'Barcode': 'Barcode',
        'Barcode Type': 'Barcode Type',
        'X Dimension': 'X Dimension',
        'Error Correction Level': 'Error Correction Level',
        'QR Code': 'QR Code',
        'Data Matrix': 'Data Matrix',
        'PDF417': 'PDF417',
        'Low': 'Low',
        'Medium': 'Medium',
        'Quartile': 'Quartile',
        'High': 'High',
        'Tab Delimited': 'Tab Delimited',
        'Xml': 'Xml',
        'Custom Value': 'Custom Value',
        'Include Field Names': 'Include Field Names',
        'Compress Data': 'Compress Data',
        'Encode': 'Encode',
        'Reference': 'Reference',
        'Select Field for Calculation': 'Select Field for Calculation',
        'Compress Data Before Encoding to Barcode': 'Compress Data Before Encoding to Barcode',
        'Password': 'Password',
        'Check Box': 'Checkbox',
        'Radio Button': 'Radio Button',
        'Dropdown': 'Drop Down',
        'List Box': 'List Box',
        'Button': 'Button',
        'Signature': 'Signature',
        'Delete FormField': 'Delete Form Field',
        'Textbox Properties': 'Textbox Properties',
        'Name': 'Name',
        'Tooltip': 'Tooltip',
        'Value': 'Value',
        'Form Field Visibility': 'Form Field Visibility',
        'Read Only': 'Read Only',
        'Required': 'Required',
        'Checked': 'Checked',
        'Show Printing': 'Show Printing',
        'Formatting': 'Format',
        'Fill': 'Fill',
        'Border': 'Border',
        'Border Color': 'Border Color',
        'Thickness': 'Thickness',
        'Max Length': 'Max Length',
        'List Item': 'Item Name',
        'Export Value': 'Item Value',
        'Dropdown Item List': 'Dropdown Item List',
        'List Box Item List': 'List Box Item List',
        'General': 'GENERAL',
        'Appearance': 'APPEARANCE',
        'Format': 'FORMAT',
        'Options': 'OPTIONS',
        'ValueTitle': 'VALUE',
        'Delete Item': 'Delete',
        'Up': 'Up',
        'Down': 'Down',
        'Multiline': 'Multiline',
        'Revised': 'Revised',
        'Reviewed': 'Reviewed',
        'Received': 'Received',
        'Confidential': 'Confidential',
        'Approved': 'Approved',
        'Not Approved': 'Not Approved',
        'Witness': 'Witness',
        'Initial Here': 'Initial Here',
        'Draft': 'Draft',
        'Final': 'Final',
        'For Public Release': 'For Public Release',
        'Not For Public Release': 'Not For Public Release',
        'For Comment': 'For Comment',
        'Void': 'Void',
        'Preliminary Results': 'Preliminary Results',
        'Information Only': 'Information Only',
        'in': 'in',
        'm': 'm',
        'ft_in': 'ft_in',
        'ft': 'ft',
        'p': 'p',
        'cm': 'cm',
        'mm': 'mm',
        'pt': 'pt',
        'cu': 'cu',
        'sq': 'sq',
        'Initial': 'Initial',
        'Extract Pages' : 'Extract Pages',
        'Delete Pages After Extracting' : 'Delete Pages After Extracting',
        'Extract Pages As Separate Files' : 'Extract Pages As Separate Files',
        'Extract': 'Extract',
        'Example: 1,3,5-12': 'Example: 1,3,5-12',
        'Create new text stamp': 'Create new text stamp',
        'Stamp text': 'Stamp text',
        'Background color': 'Background color',
        'Text color': 'Text color',
        'Stamp properties': 'Stamp properties',
        'Username': 'Username',
        'Time': 'Time',
        'Type': 'Type',
        'Preview': 'Preview',
        'Format Pattern': 'Format',
        'Custom': 'Custom',
        'Date/Time format': 'Date/Time format',
        'Font style': 'Font style',
        'Apply Organize Actions': 'Apply Organize Actions',
        'The document was modified and is now in read-only mode. Reload the page to fix this.': 'The document was modified and is now in read-only mode. Reload the page to fix this.',
        'Reload Document': 'Reload Document',
        'Add Links': 'Add Links',
        'Update': 'UPDATE',
        'Insert': 'INSERT',
        'Select': 'Select',
        'Stroke Color': 'Stroke Color',
        'Stroke Thickness': 'Stroke Thickness',
        'Enter URL': 'Enter URL',
        'URL': 'URL',
        'Insert Link': 'Insert Link',
        'Edit Link': 'Edit Link',
        'Position': 'Position',
        'Enter the Page number': 'Enter the Page number',
        'Callout': 'Callout',
        'Confirm': 'Confirm',
        'Original Document': 'Original Document',
        'Modified Document': 'Modified Document',
        'Differences': 'Differences',
        'Highlight changes': 'Highlight changes',
        'Added': 'Added',
        'Deleted': 'Deleted',
        'Replaced': 'Replaced',
        'Show Changes': 'Show Changes',
        'Layers': 'Layers',
        'Layer Properties': 'Layer Properties',
        'Layer Name': 'Layer Name',
        'Add Layer': 'Add Layer',
        'Reset': 'Reset',
        'Layer': 'Layer',
        'Group': 'Group',
        'Category': 'Category',
        'Locked': 'Locked',
        'Visibility': 'Visibility',
        'Property': 'Property',
        'AM': 'AM',
        'PM': 'PM',
        'Decimal Places': 'Decimal Places',
        'Separator Style': 'Separator Style',
        'Currency Symbol': 'Currency Symbol',
        'Symbol Location': 'Symbol Location',
        'Show parentheses': 'Show parentheses',
        'Use red text': 'Use red text',
        'Special Type': 'Special Type',
        'Arbitrary Mask Helper': '9: Digit, A: Letter, O: Alphanumeric, X: Any',
        'Mask': 'Mask',
        'Date Time': 'Date Time',
        'No layers available': 'No layers available',
        'No Layer': 'No Layer',
        'QRCode': 'QRCode',
        'DataMatrix': 'DataMatrix',
        'Mouse Up': 'Mouse Up',
        'Mouse Down': 'Mouse Down',
        'Mouse Enter': 'Mouse Enter',
        'Mouse Leave': 'Mouse Leave',
        'Got Focus': 'Got Focus',
        'Lost Focus': 'Lost Focus',
        'Level': 'Level',
        'Number': 'Number',
        'Percentage': 'Percentage',
        'Special': 'Special',
        'DropDown Invalid Item': 'Cannot add "{0}". The value must match the {1} format ({2}).',
        'DropDown Invalid Value': 'Cannot set "{0}". The value must match the {1} format ({2}).',
        'DropDown Format Mismatch': 'Some dropdown items do not match the {0} format ({1}). Update the items before applying the format.',
        'DropDown Decimal Places': '{0} decimal places',
        'DropDown Currency Before': 'currency {0} before the number',
        'DropDown Currency After': 'currency {0} after the number',
        'Always print': 'Always print',
        'Print when visible': 'Print when visible',
        'Never print': 'Never print',
        'Before with space': 'Before with space',
        'Before no space': 'Before no space',
        'After with space': 'After with space',
        'After no space': 'After no space',
        'Zip Code': 'Zip Code',
        'Zip Code + 4': 'Zip Code + 4',
        'Phone Number': 'Phone Number',
        'Social Security Number': 'Social Security Number',
        'Arbitrary Mask': 'Arbitrary Mask'
    };

    /**
     * Loads the given PDF document in the PDF viewer control
     *
     * @param  {string} document - Specifies the document name for load
     * @param  {string} password - Specifies the Given document password
     * @returns {void}
     */
    public load(document: string | Uint8Array, password: string): void {
        this.loadDocInternally(document, password);
    }

    /**
     * Loads the given PDF document internally in the PDF viewer control
     *
     * @param  {string} document - Specifies the document name for load
     * @param  {string} password - Specifies the Given document password
     * @param  {boolean} isSkipDocumentId - It indicates whether we need to skip removing the jsonDocumentId
     * @private
     * @returns {void}
     */
    public loadDocInternally(document: string | Uint8Array, password: string, isSkipDocumentId: boolean = true): void {
        if (this.pageCount !== 0) {
            this.viewerBase.clear(true);
        } else {
            this.viewerBase.clear(false);
        }
        this.viewerBase.setNavigationSettings();
        this.viewerBase.validateAllAnnotationSettings();
        this.pageCount = 0;
        this.currentPageNumber = 0;
        if (!isBlazor()) {
            if (this.toolbarModule) {
                this.toolbarModule.resetToolbar();
            }
        } else {
            this.viewerBase.blazorUIAdaptor.resetToolbar();
        }
        this.isFormFieldsLoaded = true;
        if (this.viewerBase.documentPathByteArray instanceof Uint8Array && !this.viewerBase.clientSideRendering) {
            const base64String: string = this.convertByteArrayToBase64(this.viewerBase.documentPathByteArray);
            this.viewerBase.initiatePageRender(base64String, password);
        } else {
            this.viewerBase.initiatePageRender(document, password, isSkipDocumentId);
        }
    }

    private convertByteArrayToBase64(byteArray: Uint8Array): string {
        let binaryString: string = '';
        const byteArrayLength: number = byteArray.byteLength;
        for (let i: number = 0; i < byteArrayLength; i++) {
            binaryString += String.fromCharCode(byteArray[parseInt(i.toString(), 10)]);
        }
        return btoa(binaryString);
    }

    /**
     * Loads the given PDF document in the PDF viewer control
     *
     * @param {string} documentId - It describes about the document Id value
     * @param {boolean} isFileName - It ensures whether the file name is true or not
     * @param {string} fileName - It describes about the file name
     * @private
     * @returns {void}
     */
    public loadDocument(documentId: string, isFileName: boolean, fileName: string): void {
        if (this.pageCount !== 0) {
            this.viewerBase.clear(true);
        } else {
            this.viewerBase.clear(false);
        }
        this.viewerBase.clear(!isNullOrUndefined(this.customContextMenuItems));
        this.pageCount = 0;
        this.currentPageNumber = 0;
        this.viewerBase.blazorUIAdaptor.resetToolbar();
        this.fileName = fileName;
        this.viewerBase.initiateLoadDocument(documentId, isFileName, fileName);
    }

    /**
     * Loads the PDF document with the document details in the PDF viewer control
     *
     * @param {any} documentDetails - It describes about the document details
     * @param {string} password - It describes about the password value
     * @private
     * @returns {void}
     */
    public loadSuccess(documentDetails: any, password?: string): void {
        this.viewerBase.loadSuccess(documentDetails, password);
    }

    /**
     * Set the focus of the given element
     *
     * @param {string} elementId - It describes about the element id value
     * @private
     * @returns {void}
     */
    public focusElement(elementId: string): void {
        const element: HTMLElement = document.getElementById(elementId);
        if (element != null) {
            element.focus();
        }
    }

    /**
     * Downloads the PDF document being loaded in the ejPdfViewer control.
     *
     * @returns {void}
     */
    public download(): void {
        if (this.enableDownload) {
            this.viewerBase.download();
        }
    }

    /**
     * Saves the PDF document being loaded in the PDF Viewer control as blob.
     *
     * @returns {Promise<Blob>} - Promise
     */
    public saveAsBlob(): Promise<Blob> {
        if (this.enableDownload) {
            return new Promise((resolve: Function, reject: Function) => {
                resolve(this.viewerBase.saveAsBlob());
            });
        } else {
            return null;
        }
    }

    /**
     * updates the PDF Viewer container width and height from externally.
     *
     * @returns {void}
     */
    public updateViewerContainer(): void {
        this.viewerBase.updateViewerContainer();
    }

    /**
     * Retrieves the information of a specified page in the viewer.
     * @param {number} pageIndex - The page index to get the details. The first page is 0.
     * @returns {PageInfo} - An instance of the PageInfo model containing the page information.
     */
    public getPageInfo(pageIndex: number): PageInfoModel {
        const pageDetails : PageInfoModel = {};
        if (!isNullOrUndefined(pageIndex) && typeof pageIndex == 'number' && !isNullOrUndefined(this.viewerBase.pageSize)
            && this.viewerBase.pageSize.length !== 0 && pageIndex >= 0 && pageIndex < this.viewerBase.pageSize.length) {
            const pageIndexValue: number = parseInt(pageIndex.toString(), 10);
            const pageSizeDetails: ISize = this.viewerBase.pageSize[pageIndexValue as number];
            pageDetails.pageIndex = pageIndexValue;
            pageDetails.height = this.viewerBase.ConvertPixelToPoint(pageSizeDetails.height);
            pageDetails.width = this.viewerBase.ConvertPixelToPoint(pageSizeDetails.width);
            pageDetails.rotation = this.viewerBase.getAngle(pageSizeDetails.rotation);
        }
        return pageDetails;
    }

    /**
     * Specifies the message to be displayed  in the popup.
     *
     * @param {string} errorString - It describes about the error string value
     * @returns {void}
     */
    public showNotificationPopup(errorString: string): void {
        this.viewerBase.showNotificationPopup(errorString);
    }

    /**
     * Focus a form field in a document by its field name or the field object.
     *
     * @param {any} field - It describes about the field value
     * @deprecated - This API is obsolete. Use `focusField` instead.
     * @returns {void}
     */
    public focusFormField(field: any): void {
        if (typeof (field) === 'string') {
            const fieldCollections: any = this.retrieveFormFields();
            for (let i: number = 0; i < fieldCollections.length; i++) {
                if (fieldCollections[parseInt(i.toString(), 10)].name === field) {
                    field = fieldCollections[parseInt(i.toString(), 10)];
                }
            }
        }
        if (field) {
            this.viewerBase.isFocusField = true;
            this.viewerBase.focusField = field;
            if (this.formDesignerModule) {
                this.navigationModule.goToPage(field.pageIndex + 1);
            } else {
                const pageIndex: number = parseFloat(field.id.split('_')[1]);
                this.navigationModule.goToPage(pageIndex + 1);
            }
            setTimeout(() => {
                const currentField: HTMLElement | null = this.resolveFocusableFormFieldElement(field);
                if (currentField) {
                    if (this.formDesignerModule && (field.type === 'SignatureField' || field.type === 'InitialField')) {
                        currentField.parentElement.focus();
                    }
                    else {
                        currentField.focus();
                        this.viewerBase.isFocusField = false;
                        this.viewerBase.focusField = null;
                    }
                }
            }, 100);
        }
    }

    /**
     * Resolve the focusable DOM element for a form field (button uses designer/runtime input hosts).
     *
     * @param {any} field - form field model or collection entry
     * @returns {HTMLElement | null} focusable element
     */
    private resolveFocusableFormFieldElement(field: any): HTMLElement | null {
        if (!field || !field.id) {
            return null;
        }
        let currentField: HTMLElement | null = document.getElementById(field.id);
        if (this.formDesignerModule && field.type === 'Checkbox') {
            currentField = document.getElementById(field.id + '_input');
        }
        const fieldType: string = field.type as string;
        if ((!currentField || currentField.tagName !== 'INPUT') &&
            (fieldType === 'ButtonField' || fieldType === 'Button')) {
            const byInputId: HTMLElement | null = document.getElementById(field.id + '_input');
            if (byInputId) {
                currentField = byInputId;
            } else {
                const hostIds: string[] = [field.id + '_content_html_element', field.id + '_html_element'];
                for (let h: number = 0; h < hostIds.length; h++) {
                    const host: HTMLElement | null = document.getElementById(hostIds[h as number]);
                    if (host) {
                        const buttonInput: HTMLElement | null =
                            host.querySelector('input.e-pv-buttonItem, input[type="button"]') as HTMLElement;
                        if (buttonInput) {
                            currentField = buttonInput;
                            break;
                        }
                    }
                }
            }
        }
        return currentField;
    }

    /**
     * Focus a form field in a document by its field name or the field object.
     *
     * @param {string | FormFieldModel} field - It describes about the field value
     * @returns {void}
     */
    public focusField(field: string | FormFieldModel): void {
        if (typeof (field) === 'string') {
            const fieldCollections: FormFieldModel[] = this.retrieveFormFields();
            for (let i: number = 0; i < fieldCollections.length; i++) {
                if (fieldCollections[parseInt(i.toString(), 10)].name === field) {
                    field = fieldCollections[parseInt(i.toString(), 10)];
                }
            }
        }
        if (field) {
            this.viewerBase.isFocusField = true;
            this.viewerBase.focusField = field as FormFieldModel;
            if (this.formDesignerModule) {
                this.navigationModule.goToPage((field as FormFieldModel).pageIndex + 1);
            } else {
                const pageIndex: number = parseFloat((field as FormFieldModel).id.split('_')[1]);
                this.navigationModule.goToPage(pageIndex + 1);
            }
            setTimeout(() => {
                const currentField: HTMLElement | null = this.resolveFocusableFormFieldElement(field);
                if (currentField) {
                    if (this.formDesignerModule && ((field as FormFieldModel).type === 'SignatureField' || (field as FormFieldModel).type === 'InitialField')) {
                        currentField.parentElement.focus();
                    }
                    else {
                        currentField.focus();
                        this.viewerBase.isFocusField = false;
                        this.viewerBase.focusField = null;
                    }
                }
            }, 100);
        }
    }

    /**
     * Update the form field values from externally.
     *
     * @param {any} fieldValue - It describes about the field value
     * @deprecated - This API is obsolete. Use `updateFormFieldValue` instead.
     * @returns {void}
     */
    public updateFormFieldsValue(fieldValue: any): void {
        if (this.readOnlySettings && this.readOnlySettings.formFields) {
            return;
        }
        let target: any = document.getElementById(fieldValue.id);
        let isformDesignerModuleListBox: boolean = false;
        if (target) {
            target = target ? target : document.getElementById(fieldValue.id + '_content_html_element').children[0].children[0];
            if (target && fieldValue.type === 'Textbox' || fieldValue.type === 'Password' || fieldValue.type === 'PasswordField') {
                target.value = fieldValue.value;
                target.multiline = fieldValue.isMultiline;
            } else if (fieldValue.type === 'Checkbox' || fieldValue.type === 'RadioButton' || fieldValue.type === 'CheckBox') {
                if (fieldValue.type === 'CheckBox') {
                    target.style.appearance = 'auto';
                }
                if (this.formDesignerModule) {
                    if (fieldValue.type === 'RadioButton') {
                        const radioButtonOption: {isSelected: boolean} = { isSelected: fieldValue.isSelected };
                        this.formDesignerModule.updateFormField(fieldValue, radioButtonOption as RadioButtonFieldSettings);
                    } else {
                        const checkBoxOption: {isChecked: boolean} = { isChecked: fieldValue.isChecked };
                        this.formDesignerModule.updateFormField(fieldValue, checkBoxOption as CheckBoxFieldSettings);
                    }
                } else {
                    if (fieldValue.type === 'RadioButton') {
                        target.selected = fieldValue.isSelected;
                        target.checked = fieldValue.isSelected;
                    }
                    else {
                        target.checked = fieldValue.isChecked;
                    }
                }
                // eslint-disable-next-line
                if (target.value != fieldValue.value){
                    target.value = fieldValue.value;
                }
            } else if (fieldValue.type === 'DropDown' || fieldValue.type === 'ListBox' || fieldValue.type === 'DropdownList') {
                if (this.formDesignerModule) {
                    isformDesignerModuleListBox = true;
                    const dropDownListOption: any = { options: fieldValue.value };
                    this.formDesignerModule.updateFormField(fieldValue, dropDownListOption);
                } else {
                    target.value = fieldValue.value;
                    target.selectedIndex = fieldValue.selectedIndex;
                }
            }
            if (fieldValue.type === 'SignatureField' || fieldValue.type === 'InitialField') {
                if (fieldValue.signatureType || fieldValue.initialType){
                    if (typeof fieldValue.signatureType !== 'string') {
                        fieldValue.signatureType = fieldValue.initialType;
                    }
                }
                fieldValue.fontName = fieldValue.fontName ? fieldValue.fontName : fieldValue.fontFamily;
                const currentValue: any = fieldValue.value;
                const signatureField: any = this.getFormFieldByID(fieldValue.id);
                const isSameValue: boolean = this.formDesignerModule ? signatureField.value === fieldValue.value :
                    signatureField.Value === fieldValue.value;
                if ((target as HTMLElement).classList.contains('e-pdfviewer-signatureformfields-signature') && !isSameValue) {
                    if (this.formDesignerModule)
                    {this.annotation.deleteAnnotationById(fieldValue.id.split('_')[0] + '_content'); }
                    else
                    {this.annotation.deleteAnnotationById(fieldValue.id); }
                }
                if (!fieldValue.signatureType || !fieldValue.value) {
                    fieldValue.value = currentValue;
                    if (this.viewerBase.isSignaturePathData(fieldValue.value)) {
                        fieldValue.signatureType = 'Path';
                        target.signatureType = 'Path';
                    }
                    else if (this.viewerBase.isSignatureImageData(fieldValue.value)) {
                        fieldValue.signatureType = 'Image';
                        target.signatureType = 'Image';
                    }
                    else {
                        fieldValue.signatureType = 'Type';
                        target.signatureType = 'Type';
                    }
                }
                if (fieldValue.tooltip) {
                    target.tooltip = fieldValue.tooltip;
                }
                target.Required = fieldValue.isRequired ? fieldValue.isRequired : false;
                if (!isSameValue && this.viewerBase.signatureModule) {
                    this.viewerBase.signatureModule.drawSignature(fieldValue.signatureType, fieldValue.value, target,
                                                                  fieldValue.fontName, fieldValue.signatureBounds);
                }
            } else {
                if (!isformDesignerModuleListBox) {
                    this.viewerBase.signatureModule.updateDataInSession(target);
                }
            }
        } else {
            const designerData: string = this.viewerBase.getItemFromSessionStorage('_formDesigner');
            if (!isNullOrUndefined(designerData)) {
                const FormFieldsData : IFormFieldCollection[] = JSON.parse(designerData);
                const filteredCollection : IFormFieldCollection[] = this.viewerBase.formFieldCollection.filter((
                    field: IFormFieldCollection) => {
                    return field.FormField.id.split('_')[0] === fieldValue.id;
                });
                let csData: object[];
                if (fieldValue.signatureType === 'Path') {
                    const collectionData: object[] = processPathData(fieldValue.value);
                    csData = splitArrayCollection(collectionData);
                }
                filteredCollection.forEach((field: IFormFieldCollection) => {
                    field.FormField.signatureType = fieldValue.signatureType;
                    if (fieldValue.signatureType === 'Path') {
                        field.FormField.value = JSON.stringify(csData);
                    }
                    else {
                        field.FormField.value = fieldValue.value;
                    }
                });
                for (let m: number = 0; m < FormFieldsData.length; m++) {
                    // eslint-disable-next-line
                    const field: PdfFormFieldBaseModel = FormFieldsData[parseInt(m.toString(), 10)].FormField as PdfFormFieldBaseModel;
                    if (field.id.split('_')[0] === fieldValue.id) {
                        if (fieldValue.signatureType === 'Path') {
                            FormFieldsData[parseInt(m.toString(), 10)].FormField.value = JSON.stringify(csData);
                        }
                        else {
                            FormFieldsData[parseInt(m.toString(), 10)].FormField.value = fieldValue.value;
                        }
                        FormFieldsData[parseInt(m.toString(), 10)].FormField.signatureType = fieldValue.signatureType;
                        this.viewerBase.setItemInSessionStorage(FormFieldsData, '_formDesigner');
                        break;
                    }
                }
            }
            const fieldsData: string =  this.viewerBase.getItemFromSessionStorage('_formfields');
            if (!isNullOrUndefined(fieldsData)) {
                const FormFieldsData: PdfRenderedFields[] = JSON.parse(fieldsData);
                for (let m: number = 0; m < FormFieldsData.length; m++) {
                    let currentData: any = FormFieldsData[parseInt(m.toString(), 10)];
                    let fieldName: string;
                    if (fieldValue.type === 'Checkbox' || fieldValue.type === 'RadioButton' || fieldValue.type === 'CheckBox') {
                        fieldName = currentData.FieldName;
                    } else if (fieldValue.type === 'DropDown' || fieldValue.type === 'ListBox' || fieldValue.type === 'DropdownList') {
                        fieldName = currentData.Text;
                    } else {
                        fieldName = currentData.FieldName;
                    }
                    //map the signature field and its data object to find the signature field name.
                    const fieldData: PdfRenderedFields[] = FormFieldsData.filter(function (
                        item: PdfRenderedFields): boolean { return item.FieldName ===
                         currentData.FieldName.split('_')[0]; });
                    if (!isNullOrUndefined(fieldData) && !isNullOrUndefined(fieldData[0])) {
                        if (fieldData[0].Name === 'SignatureField' || fieldData[0].Name === 'InitialField') {
                            fieldName = currentData.FieldName.split('_')[0];
                            currentData.LineBounds = FormFieldsData.filter(function (
                                item: PdfRenderedFields): boolean { return item.FieldName ===
                                 fieldName; })[0].LineBounds;
                        }
                    }
                    if (fieldName === fieldValue.name) {
                        if (fieldValue.type === 'Textbox' || fieldValue.type === 'Password' || fieldValue.type === 'PasswordField') {
                            if (fieldValue.value) {
                                currentData.Text = fieldValue.value;
                                currentData.Value = fieldValue.value;
                            }
                        }
                        else if (fieldValue.type === 'Checkbox' || fieldValue.type === 'RadioButton' || fieldValue.type === 'CheckBox') {
                            if (fieldValue.isSelected || fieldValue.isChecked) {
                                currentData.Selected = true;
                            } else {
                                currentData.Selected = false;
                            }
                            currentData.Value = fieldValue.value;
                        }
                        else if (fieldValue.type === 'DropDown' || fieldValue.type === 'ListBox' || fieldValue.type === 'DropdownList') {
                            currentData.SelectedValue = fieldValue.value;
                            const index: number = currentData.TextList ? currentData.TextList.indexOf(fieldValue.value) : 0;
                            currentData.selectedIndex = index > -1 ? index : 0;
                            if (fieldValue.type === 'ListBox') {
                                currentData.SelectedListed = [currentData.selectedIndex];
                            } else {
                                currentData.SelectedListed = [];
                            }
                        }
                        else if (fieldValue.type === 'SignatureField' || fieldValue.type === 'InitialField') {
                            if (fieldValue.value) {
                                currentData.Value = fieldValue.value;
                                const input: string = currentData.Value;
                                if (typeof input === 'string' && input.trim().startsWith('[') && fieldValue.signatureType === 'Path') {
                                    currentData.Value = this.viewerBase.signatureValue(input);
                                }
                                currentData = this.updateSignatureValue(currentData, fieldValue, fieldValue.signatureBounds);
                            }
                        }
                        this.viewerBase.signatureModule.updateFormFieldsCollection(currentData);
                        this.viewerBase.updateDocumentEditedProperty(true);
                    }
                }
                this.viewerBase.sessionStorageManager.removeItem(this.viewerBase.documentId + '_formfields');
                this.viewerBase.setItemInSessionStorage(FormFieldsData, '_formfields');
            }
        }
    }

    /**
     * Update the form field values from externally.
     *
     * @param {FormFieldModel} fieldValue - It describes about the field value
     * @returns {void}
     */
    public updateFormFieldValue(fieldValue: FormFieldModel): void {
        this.updateFormFieldValueCore(fieldValue);
        this.recalculateFormFields();
    }

    /**
     * Runs the calculate actions again after a form field value was changed through the API.
     *
     * @hidden
     * @returns {void}
     */
    private recalculateFormFields(): void {
        if (this.formFieldsModule) {
            this.formFieldsModule.recalculateFields();
        }
    }

    private updateFormFieldValueCore(fieldValue: FormFieldModel): void {
        if (this.readOnlySettings && this.readOnlySettings.formFields) {
            return;
        }
        let target: any = document.getElementById(fieldValue.id);
        let isformDesignerModuleListBox: boolean = false;
        if (target) {
            target = target ? target : document.getElementById(fieldValue.id + '_content_html_element').children[0].children[0];
            if (target && fieldValue.type === 'Textbox' || fieldValue.type === 'Password' || (fieldValue as unknown as IFormField).type === 'PasswordField') {
                target.value = fieldValue.value;
                target.multiline = fieldValue.isMultiline;
            } else if ((fieldValue as unknown as IFormField).type === 'Checkbox' || fieldValue.type === 'RadioButton' || fieldValue.type === 'CheckBox') {
                if (fieldValue.type === 'CheckBox') {
                    target.style.appearance = 'auto';
                }
                if (this.formDesignerModule) {
                    if (fieldValue.type === 'RadioButton') {
                        const radioButtonOption: { isSelected: boolean } = { isSelected: fieldValue.isSelected };
                        this.formDesignerModule.updateFormField(fieldValue, radioButtonOption);
                    } else {
                        const checkBoxOption: { isChecked: boolean } = { isChecked: fieldValue.isChecked };
                        this.formDesignerModule.updateFormField(fieldValue, checkBoxOption);
                    }
                } else {
                    if (fieldValue.type === 'RadioButton') {
                        target.selected = fieldValue.isSelected;
                        target.checked = fieldValue.isSelected;
                    }
                    else {
                        target.checked = fieldValue.isChecked;
                    }
                }
                // eslint-disable-next-line
                if (target.value != fieldValue.value){
                    target.value = fieldValue.value;
                }
            } else if (fieldValue.type === 'DropDown' || fieldValue.type === 'ListBox' || (fieldValue as unknown as IFormField).type === 'DropdownList') {
                if (this.formDesignerModule) {
                    isformDesignerModuleListBox = true;
                    const dropDownListOption: any = { options: fieldValue.value };
                    this.formDesignerModule.updateFormField(fieldValue, dropDownListOption);
                } else {
                    target.value = fieldValue.value;
                    target.selectedIndex = fieldValue.selectedIndex;
                }
            }
            if (fieldValue.type === 'SignatureField' || fieldValue.type === 'InitialField') {
                if (fieldValue.signatureType || (fieldValue as {initialType?: SignatureType[]}).initialType){
                    if (typeof fieldValue.signatureType !== 'string') {
                        fieldValue.signatureType = (fieldValue as {initialType?: SignatureType[]}).initialType;
                    }
                }
                fieldValue.fontName = fieldValue.fontName ? fieldValue.fontName : fieldValue.fontFamily;
                const currentValue: string = fieldValue.value;
                const signatureField: any = this.getFormFieldByID(fieldValue.id);
                const isSameValue: boolean = this.formDesignerModule ? signatureField.value === fieldValue.value :
                    signatureField.Value === fieldValue.value;
                if ((target as HTMLElement).classList.contains('e-pdfviewer-signatureformfields-signature') && !isSameValue) {
                    if (this.formDesignerModule)
                    {this.annotation.deleteAnnotationById(fieldValue.id.split('_')[0] + '_content'); }
                    else
                    {this.annotation.deleteAnnotationById(fieldValue.id); }
                }
                if (!fieldValue.signatureType || !fieldValue.value) {
                    fieldValue.value = currentValue;
                    if (this.viewerBase.isSignaturePathData(fieldValue.value)) {
                        fieldValue.signatureType = 'Path' as unknown as SignatureType[];
                        target.signatureType = 'Path';
                    }
                    else if (this.viewerBase.isSignatureImageData(fieldValue.value)) {
                        fieldValue.signatureType = 'Image' as unknown as SignatureType[];
                        target.signatureType = 'Image';
                    }
                    else {
                        fieldValue.signatureType = 'Type' as unknown as SignatureType[];
                        target.signatureType = 'Type';
                    }
                }
                if (fieldValue.tooltip) {
                    target.tooltip = fieldValue.tooltip;
                }
                target.Required = fieldValue.isRequired ? fieldValue.isRequired : false;
                if (!isSameValue && this.viewerBase.signatureModule) {
                    this.viewerBase.signatureModule.drawSignature(fieldValue.signatureType, fieldValue.value, target,
                                                                  fieldValue.fontName, (fieldValue as FormFieldModel &
                                                                  { signatureBounds: PdfBoundsModel }).signatureBounds);
                }
            } else {
                if (!isformDesignerModuleListBox) {
                    this.viewerBase.signatureModule.updateDataInSession(target);
                }
            }
        } else {
            const designerData: string = this.viewerBase.getItemFromSessionStorage('_formDesigner');
            if (!isNullOrUndefined(designerData)) {
                const FormFieldsData : any = JSON.parse(designerData);
                const filteredCollection : IFormFieldCollection[] = this.viewerBase.formFieldCollection.filter((
                    field: IFormFieldCollection) => {
                    return field.FormField.id.split('_')[0] === fieldValue.id;
                });
                let csData: object[];
                if (fieldValue.signatureType === 'Path' as unknown as SignatureType[]) {
                    const collectionData: object[] = processPathData(fieldValue.value);
                    csData = splitArrayCollection(collectionData);
                }
                filteredCollection.forEach((field: IFormFieldCollection) => {
                    field.FormField.signatureType = fieldValue.signatureType;
                    if (fieldValue.signatureType === 'Path' as unknown as SignatureType[]) {
                        field.FormField.value = JSON.stringify(csData);
                    }
                    else {
                        field.FormField.value = fieldValue.value;
                    }
                });
                for (let m: number = 0; m < FormFieldsData.length; m++) {
                    // eslint-disable-next-line
                    const field: FormFieldModel = FormFieldsData[parseInt(m.toString(), 10)].FormField;
                    if (field.id.split('_')[0] === fieldValue.id) {
                        if (fieldValue.signatureType === 'Path' as unknown as SignatureType[]) {
                            FormFieldsData[parseInt(m.toString(), 10)].FormField.value = JSON.stringify(csData);
                        }
                        else {
                            FormFieldsData[parseInt(m.toString(), 10)].FormField.value = fieldValue.value;
                        }
                        FormFieldsData[parseInt(m.toString(), 10)].FormField.signatureType = fieldValue.signatureType;
                        this.viewerBase.setItemInSessionStorage(FormFieldsData, '_formDesigner');
                        break;
                    }
                }
            }
            const fieldsData: string =  this.viewerBase.getItemFromSessionStorage('_formfields');
            if (!isNullOrUndefined(fieldsData)) {
                const FormFieldsData: PdfRenderedFields[] = JSON.parse(fieldsData);
                for (let m: number = 0; m < FormFieldsData.length; m++) {
                    let currentData: PdfRenderedFields = FormFieldsData[parseInt(m.toString(), 10)];
                    let fieldName: string;
                    if ((fieldValue as unknown as IFormField).type === 'Checkbox' || fieldValue.type === 'RadioButton' || fieldValue.type === 'CheckBox') {
                        fieldName = currentData.FieldName;
                    } else if (fieldValue.type === 'DropDown' || fieldValue.type === 'ListBox' || (fieldValue as unknown as IFormField).type === 'DropdownList') {
                        fieldName = currentData.Text;
                    } else {
                        fieldName = currentData.FieldName;
                    }
                    //map the signature field and its data object to find the signature field name.
                    const fieldData: PdfRenderedFields[] = FormFieldsData.filter(function (
                        item: PdfRenderedFields): boolean { return item.FieldName ===
                         currentData.FieldName.split('_')[0]; });
                    if (!isNullOrUndefined(fieldData) && !isNullOrUndefined(fieldData[0])) {
                        if (fieldData[0].Name === 'SignatureField' || fieldData[0].Name === 'InitialField') {
                            fieldName = currentData.FieldName.split('_')[0];
                            currentData.LineBounds = FormFieldsData.filter(function (
                                item: PdfRenderedFields): boolean { return item.FieldName ===
                                 fieldName; })[0].LineBounds;
                        }
                    }
                    if (fieldName === fieldValue.name) {
                        if (fieldValue.type === 'Textbox' || fieldValue.type === 'Password' || (fieldValue as unknown as IFormField).type === 'PasswordField') {
                            if (fieldValue.value) {
                                currentData.Text = fieldValue.value;
                                currentData.Value = fieldValue.value;
                            }
                        }
                        else if ((fieldValue as unknown as IFormField).type === 'Checkbox' || fieldValue.type === 'RadioButton' || fieldValue.type === 'CheckBox') {
                            if (fieldValue.isSelected || fieldValue.isChecked) {
                                currentData.Selected = true;
                            } else {
                                currentData.Selected = false;
                            }
                            currentData.Value = fieldValue.value;
                        }
                        else if (fieldValue.type === 'DropDown' || fieldValue.type === 'ListBox' || (fieldValue as unknown as IFormField).type === 'DropdownList') {
                            currentData.SelectedValue = fieldValue.value;
                            const index: number = currentData.TextList ? currentData.TextList.indexOf(
                                fieldValue.value as unknown as TextItem) : 0;
                            currentData.selectedIndex = index > -1 ? index : 0;
                            if (fieldValue.type === 'ListBox') {
                                (currentData as {SelectedListed?: number[]}).SelectedListed = [currentData.selectedIndex];
                            } else {
                                (currentData as {SelectedListed?: number[]}).SelectedListed = [];
                            }
                        }
                        else if (fieldValue.type === 'SignatureField' || fieldValue.type === 'InitialField') {
                            if (fieldValue.value) {
                                currentData.Value = fieldValue.value;
                                const input: string = currentData.Value;
                                if (typeof input === 'string' && input.trim().startsWith('[') && fieldValue.signatureType === 'Path' as unknown as SignatureType[]) {
                                    currentData.Value = this.viewerBase.signatureValue(input);
                                }
                                currentData = this.updateSignatureValue(currentData, fieldValue as unknown as PdfFormFieldBaseModel,
                                                                        (fieldValue as
                                                                        FormFieldModel &
                                                                        { signatureBounds: PdfBoundsModel }).signatureBounds);
                            }
                        }
                        this.viewerBase.signatureModule.updateFormFieldsCollection(currentData);
                        this.viewerBase.updateDocumentEditedProperty(true);
                    }
                }
                this.viewerBase.sessionStorageManager.removeItem(this.viewerBase.documentId + '_formfields');
                this.viewerBase.setItemInSessionStorage(FormFieldsData, '_formfields');
            }
        }
    }

    private getFormFieldByID(id : string): PdfFormFieldBaseModel | PdfRenderedFields {
        if (this.formDesignerModule){
            return this.nameTable[id.split('_')[0]];
        }
        const data: string = this.viewerBase.sessionStorageManager.getItem(this.viewerBase.documentId + '_formfields');
        const formFieldsData: PdfRenderedFields[] = JSON.parse(data);
        return formFieldsData[formFieldsData.findIndex((el: { uniqueID: string; }) => el.uniqueID === id)];
    }

    /**
     * @param {number} number - Gets the number value
     * @returns {number} - number
     */
    private ConvertPointToPixel(number: number): number {
        return (number * (96 / 72));
    }

    /**
     * @param {PdfRenderedFields} currentData - Current form field data.
     * @param {PdfFormFieldBaseModel} fieldValue - Form Field.
     * @param {PdfBoundsModel} signBounds - It contains a signatureBounds.
     * @returns {any} - Returns the updated the current Data.
     */
    private updateSignatureValue(currentData: PdfRenderedFields, fieldValue: PdfFormFieldBaseModel,
                                 signBounds?: PdfBoundsModel): PdfRenderedFields {
        if (!fieldValue.signatureType) {
            fieldValue.signatureType = this.viewerBase.isSignatureImageData(fieldValue.value) ? 'Image' : (this.viewerBase.isSignaturePathData(fieldValue.value) ? 'Path' : 'Type');
        }
        const isInitialField: boolean = fieldValue.formFieldAnnotationType === 'InitialField' || currentData.Name === 'InitialField' ||
            currentData.IsInitialField === true;
        const bound: IRectBounds = currentData.LineBounds as IRectBounds;
        const left: number = this.ConvertPointToPixel(bound.X);
        const top: number = this.ConvertPointToPixel(bound.Y);
        const width: number = this.ConvertPointToPixel(bound.Width);
        const height: number = this.ConvertPointToPixel(bound.Height);
        let bounds: PdfBoundsModel;
        if (fieldValue.signatureType === 'Type') {
            if (!currentData.FontFamily) {
                currentData.FontFamily = 'Helvetica';
            }
            bounds = this.viewerBase.signatureModule.getSignBounds((currentData as unknown as FormFieldModel).pageIndex,
                                                                   currentData.RotationAngle,
                                                                   (currentData as unknown as FormFieldModel).pageIndex,
                                                                   this.viewerBase.getZoomFactor(), left, top, width, height);
            if (this.getFieldFitMode(isInitialField) === 'Default') {
                bounds = this.viewerBase.signatureModule.getDefaultBoundsforSign(bounds);
            }
            currentData.Bounds = bounds as IFormFieldBound;
            const fontSize: number = bounds.height / 1.35;
            const textWidth: number = this.viewerBase.getTextWidth((currentData as unknown as FormFieldModel).value, fontSize,
                                                                   currentData.FontFamily);
            let widthRatio: number = 1;
            if (textWidth > bounds.width)
            {widthRatio = bounds.width / textWidth; }
            currentData.FontSize = this.viewerBase.getFontSize(Math.floor((fontSize * widthRatio)));
        }
        else if (fieldValue.signatureType === 'Image') {
            bounds = this.viewerBase.signatureModule.getSignBounds((currentData as unknown as FormFieldModel).pageIndex,
                                                                   currentData.RotationAngle,
                                                                   (currentData as unknown as FormFieldModel).pageIndex,
                                                                   this.viewerBase.getZoomFactor(), left, top, width, height);
            const image: HTMLImageElement = new Image();
            image.src = currentData.Value;
            // eslint-disable-next-line
            const proxy: PdfViewer = this;
            image.onload = function(): void{
                proxy.imageOnLoad(bounds, image, currentData, isInitialField);
            };
        } else {
            if ((currentData.Value.indexOf('base64')) !== -1) {
                bounds = this.viewerBase.signatureModule.getSignBounds((currentData as unknown as FormFieldModel).pageIndex,
                                                                       currentData.RotationAngle,
                                                                       (currentData as unknown as FormFieldModel).pageIndex,
                                                                       this.viewerBase.getZoomFactor(),
                                                                       left, top, width, height);
                if (this.getFieldFitMode(isInitialField) === 'Default') {
                    bounds = this.viewerBase.signatureModule.getDefaultBoundsforSign(bounds);
                }
            } else {
                if (!isNullOrUndefined(signBounds)) {
                    bounds = signBounds;
                }
                else if (this.getFieldFitMode(isInitialField) === 'Default') {
                    const signBounds: any = this.viewerBase.signatureModule.updateSignatureAspectRatio(currentData.Value, false,
                                                                                                       null, currentData, isInitialField);
                    bounds = this.viewerBase.signatureModule.getSignBounds((currentData as unknown as FormFieldModel).pageIndex,
                                                                           currentData.RotationAngle,
                                                                           (currentData as unknown as FormFieldModel).pageIndex,
                                                                           this.viewerBase.getZoomFactor(),
                                                                           left, top, signBounds.width, signBounds.height, true);
                    bounds.x = bounds.x + signBounds.left;
                    bounds.y = bounds.y + signBounds.top;
                } else {
                    bounds = this.viewerBase.signatureModule.getSignBounds((currentData as unknown as FormFieldModel).pageIndex,
                                                                           currentData.RotationAngle,
                                                                           (currentData as unknown as FormFieldModel).pageIndex,
                                                                           this.viewerBase.getZoomFactor(),
                                                                           left, top, width, height);
                }
            }
            currentData.Bounds = bounds as IFormFieldBound;
        }
        return currentData;
    }

    private imageOnLoad(bounds: PdfBoundsModel , image: HTMLImageElement, currentData: PdfRenderedFields, isInitialField: boolean): void{
        if (this.getFieldFitMode(isInitialField) === 'Default') {
            const padding: number = Math.min(bounds.height / this.paddingDifferenceValue, bounds.width / this.paddingDifferenceValue);
            const maxHeight: number = bounds.height - padding;
            const maxWidth: number = bounds.width - padding;
            const imageWidth: number = image.width;
            const imageHeight: number = image.height;
            const beforeWidth: number = bounds.width;
            const beforeHeight: number = bounds.height;
            const ratio: number = Math.min(maxWidth / imageWidth, maxHeight / imageHeight);
            bounds.width = imageWidth * ratio;
            bounds.height = imageHeight * ratio;
            bounds.x = bounds.x + (beforeWidth - bounds.width) / 2;
            bounds.y = bounds.y + (beforeHeight - bounds.height) / 2;
            const data: string = this.viewerBase.getItemFromSessionStorage('_formfields');
            if (data) {
                const FormFieldsData: PdfRenderedFields[] = JSON.parse(data);
                for (let i: number = 0; i < FormFieldsData.length; i++){
                    if (FormFieldsData[parseInt(i.toString(), 10)].FieldName === currentData.FieldName){
                        FormFieldsData[parseInt(i.toString(), 10)].Bounds = bounds as IFormFieldBound;
                        this.viewerBase.signatureModule.updateFormFieldsCollection(FormFieldsData[parseInt(i.toString(), 10)]);
                    }
                }
                this.viewerBase.sessionStorageManager.removeItem(this.viewerBase.documentId + '_formfields');
                this.viewerBase.setItemInSessionStorage(FormFieldsData, '_formfields');
            }
        }
    }
    /**
     * Perform undo action for the edited annotations
     *
     * @returns {void}
     */
    public undo(): void {
        if (this.annotationModule) {
            this.annotationModule.undo();
        } else {
            this.viewerBase.getModuleWarningMessage('Annotation');
        }
    }

    /**
     * Perform redo action for the edited annotations
     *
     * @returns {void}
     */
    public redo(): void {
        if (this.annotationModule) {
            this.annotationModule.redo();
        } else {
            this.viewerBase.getModuleWarningMessage('Annotation');
        }
    }

    /**
     * Unloads the PDF document being displayed in the PDF viewer.
     *
     * @returns {void}
     */
    public unload(): void {
        if (!isNullOrUndefined(this.viewerBase.pdfViewerRunner) && !this.viewerBase.isPasswordProtected
            && this.toolbar && !this.viewerBase.skipOnReload) {
            this.viewerBase.pdfViewerRunner.addTask({ message: 'unloadFPDF' }, TaskPriorityLevel.High);
        }
        this.viewerBase.clear(true);
        this.pageCount = 0;
        if (Browser.isDevice && this.pageCount === 0 && !this.enableDesktopMode) {
            this.viewerBase.mobileSpanContainer.innerHTML = this.pageCount.toString();
            this.viewerBase.mobilecurrentPageContainer.innerHTML = this.pageCount.toString();
        }
        if (!isBlazor()) {
            if (this.toolbarModule) {
                this.viewerBase.pageCount = 0;
                this.toolbarModule.resetToolbar();
            }
        } else {
            this.viewerBase.blazorUIAdaptor.resetToolbar();
        }
        if (this.fileByteArray) {
            this.fileByteArray = null;
        }
        if (this.magnificationModule) {
            this.magnificationModule.zoomTo(100);
        }
        if (this.viewerBase.hyperlinkAndLinkAnnotation) {
            this.viewerBase.hyperlinkAndLinkAnnotation = {};
        }
        if (this.viewerBase.pageTextDetails) {
            this.viewerBase.pageTextDetails = {};
        }
        if (this.textSearchModule){
            this.textSearchModule.showSearchBox(false);
        }
        if (this.temporaryAnnotationState) {
            this.temporaryAnnotationState = {
                zIndexTable: [],
                annotationCollection: [],
                signatureCollection: [],
                documentAnnotationCollections: [],
                annotationsCollection: new Map(),
                annotationComments: [],
                importedAnnotation: [],
                isImportedAnnotation: false
            };
        }
        if (this.temporaryFormFieldState) {
            this.resetFormFieldState();
        }
        this.storePageData = null;
    }

    /**
     * Destroys all managed resources used by this object.
     *
     * @returns {void}
     */
    public destroy(): void {
        super.destroy();
        if (!isNullOrUndefined(this.element)) {
            if (!this.refreshing) {
                this.element.classList.remove('e-pdfviewer');
            }
            this.element.innerHTML = '';
        }
        if (this.viewerBase.navigationPane){
            this.viewerBase.navigationPane.restrictUpdateZoomValue = false;
        }
        this.viewerBase.destroy();
        if (this.viewerBase.navigationPane){
            this.viewerBase.navigationPane.restrictUpdateZoomValue = true;
        }
        if (this.viewerBase && !this.viewerBase.isLocaleChanged) {
            this.defaultLocale = {};
        }
        // Reset collaborative editing state
        this.isCollaborativeEditing = false;
        this.collaborativeUsers = [];
        this.fileByteArray = null;
        this.uploadedFileByteArray = null;
    }


    /**
     * Perform imports annotations action in the PDF Viewer
     *
     * @param {any} importData - Specifies the data for annotation imports
     * @param {AnnotationDataFormat} annotationDataFormat - Specifies the annotation data format
     * @returns {void}
     */
    public importAnnotation(importData: any, annotationDataFormat?: AnnotationDataFormat): void {
        if (this.annotationModule) {
            if (typeof (importData) === 'string') {
                const isXfdfFile: boolean = ((importData.indexOf('.xfdf') > -1) || (annotationDataFormat.indexOf('Xfdf') > -1)) ? true : false;
                if (annotationDataFormat) {
                    if (importData.indexOf('</xfdf>') > -1) {
                        this.viewerBase.importAnnotations(importData, annotationDataFormat, false);
                    } else {
                        // eslint-disable-next-line
                        if (annotationDataFormat == 'Json') {
                            if (importData.includes('pdfAnnotation')) {
                                this.importAnnotationsAsJson(importData);
                            } else if (importData.split('.')[1] === 'json') {
                                this.viewerBase.isPDFViewerJson = true;
                                this.viewerBase.importAnnotations(importData, annotationDataFormat, isXfdfFile);
                            } else {
                                this.importAnnotationsAsJson(importData);
                            }
                        } else {
                            this.viewerBase.importAnnotations(importData, annotationDataFormat, isXfdfFile);
                        }
                    }
                } else {
                    if (importData.split('.')[1] === 'json') {
                        if (importData.includes('pdfAnnotation')) {
                            this.importAnnotationsAsJson(importData);
                        } else {
                            const newImportData: string = importData.split(',')[1] ? importData.split(',')[1] : importData.split(',')[0];
                            importData = new TextDecoder('utf-8').decode(Uint8Array.from(atob(newImportData), (c: string) => c.charCodeAt(0)));
                            this.importAnnotationsAsJson(importData);
                        }
                    } else {
                        this.viewerBase.importAnnotations(importData, AnnotationDataFormat.Xfdf, isXfdfFile);
                    }
                }
            } else {
                this.updateShortHexValues(importData);
                const imporedAnnotation: any = importData.pdfAnnotation;
                if (typeof (importData) === 'object' && !isNullOrUndefined(imporedAnnotation) && !isNullOrUndefined(Object.keys(imporedAnnotation)) && !isNullOrUndefined(Object.keys(imporedAnnotation)[0]) && Object.keys(imporedAnnotation[Object.keys(imporedAnnotation)[0]]).length > 1) {
                    this.viewerBase.importAnnotations(importData);
                } else {
                    importData = JSON.stringify(importData);
                    this.viewerBase.isPDFViewerJson = false;
                    const encoder: TextEncoder = new TextEncoder();
                    const utf8Bytes: Uint8Array = encoder.encode(importData);
                    let binaryString: string = '';
                    const chunkSize: number = 65536; // Process in chunks of 64 KB
                    for (let i: number = 0; i < utf8Bytes.length; i += chunkSize) {
                        binaryString += String.fromCharCode(...Array.from(utf8Bytes.subarray(i, i + chunkSize)));
                    }
                    this.viewerBase.importAnnotations(btoa(binaryString), AnnotationDataFormat.Json);
                }
            }
        } else {
            this.viewerBase.getModuleWarningMessage('Annotation');
        }
    }

    private updateShortHexValues(importData: any): void {
        const keys: string[] = Object.keys(importData.pdfAnnotation);
        for (let x: number = 0; x < keys.length; x++) {
            const annots: any = importData.pdfAnnotation[keys[parseInt(x.toString(), 10)]].shapeAnnotation;
            for (let y: number = 0; y < annots.length; y++) {
                if ((!isNullOrUndefined(annots[parseInt(y.toString(), 10)].color) &&
                    annots[parseInt(y.toString(), 10)].color.replace('#', '').length === 3)) {
                    const hex: string = annots[parseInt(y.toString(), 10)].color.replace('#', '');
                    const r: string = hex[0] + hex[0];
                    const g: string = hex[1] + hex[1];
                    const b: string = hex[2] + hex[2];
                    annots[parseInt(y.toString(), 10)].color = `#${r}${g}${b}`;
                }
                if (!isNullOrUndefined(annots[parseInt(y.toString(), 10)]['interior-color']) &&
                    annots[parseInt(y.toString(), 10)]['interior-color'].replace('#', '').length === 3) {
                    const fillHex: string = annots[parseInt(y.toString(), 10)]['interior-color'].replace('#', '');
                    const r: string = fillHex[0] + fillHex[0];
                    const g: string = fillHex[1] + fillHex[1];
                    const b: string = fillHex[2] + fillHex[2];
                    annots[parseInt(y.toString(), 10)]['interior-color'] = `#${r}${g}${b}`;
                }
            }
        }
    }

    private importAnnotationsAsJson(importData: any): void {
        const jsonData: any = JSON.parse(importData);
        const firstAnnotation: any = jsonData.pdfAnnotation[Object.keys(jsonData.pdfAnnotation)[0]];
        if ((Object.keys(jsonData.pdfAnnotation).length >= 1) && (firstAnnotation.textMarkupAnnotation ||
            firstAnnotation.measureShapeAnnotation || firstAnnotation.freeTextAnnotation ||
            firstAnnotation.stampAnnotations || firstAnnotation.signatureInkAnnotation || firstAnnotation.stickyNotesAnnotation ||
            (firstAnnotation.shapeAnnotation && firstAnnotation.shapeAnnotation[0].Bounds))) {
            this.viewerBase.isPDFViewerJson = true;
            this.viewerBase.importAnnotations(jsonData, AnnotationDataFormat.Json);
        } else {
            this.viewerBase.isPDFViewerJson = false;
            this.viewerBase.importAnnotations(btoa(importData), AnnotationDataFormat.Json);
        }
    }

    /**
     * Perform export annotations action in the PDF Viewer
     *
     * @param {AnnotationDataFormat} annotationDataFormat -Gets the annotation data format
     * @returns {void}
     */
    public exportAnnotation(annotationDataFormat?: AnnotationDataFormat): void {
        if (this.annotationModule) {
            if (annotationDataFormat && annotationDataFormat === 'Xfdf') {
                this.viewerBase.exportAnnotations(AnnotationDataFormat.Xfdf);
            } else {
                this.viewerBase.exportAnnotations(AnnotationDataFormat.Json);
            }
        } else {
            this.viewerBase.getModuleWarningMessage('Annotation');
        }
    }

    /**
     * Perform export annotations action in the PDF Viewer
     *
     *@param {AnnotationDataFormat} annotationDataFormat - Export the annotation based on the format.
     * @returns {Promise<object>} - promise
     */
    public exportAnnotationsAsObject(annotationDataFormat: AnnotationDataFormat = AnnotationDataFormat.Json): Promise<object> {
        const isAnnotations: boolean = this.viewerBase.updateExportItem();
        if (this.annotationModule && isAnnotations) {
            return new Promise((resolve: Function, reject: Function) => {
                this.viewerBase.exportAnnotationsAsObject(annotationDataFormat).then((value: object) => {
                    resolve(value);
                });
            });
        } else {
            // eslint-disable-next-line
            return new Promise((resolve) => { resolve(null); });
        }
    }

    /**
     * Export annotations and returns a base64 string for both Json and XFDF formats
     *
     * @param {AnnotationDataFormat} annotationDataFormat - Gets the annotation data format
     * @returns {Promise<string>} - promise
     */
    public exportAnnotationsAsBase64String(annotationDataFormat: AnnotationDataFormat): Promise<string> {
        if (this.annotationModule) {
            return new Promise((resolve: Function, reject: Function) => {
                this.viewerBase.createRequestForExportAnnotations(false, annotationDataFormat, true).then((value: string) => {
                    resolve(value);
                });
            });
        } else {
            return null;
        }
    }

    /**
     * Perform to add annotations in the PDF Viewer
     *
     * @param {any} annotation - Specifies the annotation
     * @returns {void}
     */
    public addAnnotation(annotation: any): void {
        if (this.viewerBase) {
            this.viewerBase.addAnnotation(annotation);
        }
    }

    /**
     * Imports the form fields data into the current PDF document.
     *
     * @param {string} data - The path for importing the fields.
     * @param {FormFieldDataFormat} formFieldDataFormat - Gets the form field data format
     * @returns {void}
     */
    public importFormFields(data?: string, formFieldDataFormat?: FormFieldDataFormat): void {
        if (this.formFieldsModule) {
            if (isNullOrUndefined(formFieldDataFormat)){
                formFieldDataFormat = FormFieldDataFormat.Json;
            }
            this.viewerBase.importFormFields(data, formFieldDataFormat);
        } else {
            this.viewerBase.getModuleWarningMessage('FormFields');
        }
    }

    /**
     * Exports the form field data in the specified data format.
     *
     * @param {string} data - The path for exporting the fields.
     * @param {FormFieldDataFormat} formFieldDataFormat - Form field data format
     * @returns {void}
     */
    public exportFormFields(data?: string, formFieldDataFormat?: FormFieldDataFormat): void {
        if (this.formFieldsModule) {
            this.viewerBase.exportFormFields(data, formFieldDataFormat);
        } else {
            this.viewerBase.getModuleWarningMessage('FormFields');
        }
    }

    /**
     * Returns an object which represents the form field data in the specified data format.
     *
     * @param {FormFieldDataFormat} formFieldDataFormat - Form field data format
     * @returns {Promise<object>} - promise
     */
    public exportFormFieldsAsObject(formFieldDataFormat: FormFieldDataFormat = FormFieldDataFormat.Json): Promise<object> {
        if (this.formFieldsModule) {
            return new Promise((resolve: Function, reject: Function) => {
                this.viewerBase.exportFormFieldsAsObject(formFieldDataFormat).then((value: object) => {
                    resolve(value);
                });
            });
        } else {
            return null;
        }
    }

    /**
     * reset all form fields data
     *
     * @returns {void}
     */
    public resetFormFields(): void {
        this.formFieldsModule.resetFormFields();
        this.recalculateFormFields();
    }

    /**
     * Clears data from the form fields.
     * Parameter - Specifies the form field object.
     *
     * @param {any} formField - It describes about the form field
     * @deprecated - This API is obsolete. Use `clearFormField` instead.
     * @returns {void}
     */
    public clearFormFields(formField?: any): void {
        this.formFieldsModule.clearFormFields(formField);
        this.recalculateFormFields();
    }

    /**
     * Clears data from the form fields.
     * Parameter - Specifies the form field object.
     *
     * @param {FormFieldModel} formField - It describes about the form field
     * @returns {void}
     */
    public clearFormField(formField?: FormFieldModel): void {
        this.formFieldsModule.clearFormField(formField);
        this.recalculateFormFields();
    }

    /**
     * To delete the annotation Collections in the PDF Document.
     *
     * @returns {void}
     */
    public deleteAnnotations(): void {
        if (this.readOnlySettings && this.readOnlySettings.annotations) {
            return;
        }
        if (this.annotationModule) {
            this.viewerBase.deleteAnnotations();
        } else {
            this.viewerBase.getModuleWarningMessage('Annotation');
        }
    }

    /**
     * To retrieve the form fields in the PDF Document.
     *
     * @returns {void}
     */
    public retrieveFormFields(): FormFieldModel[] {
        return this.formFieldCollections;
    }

    /**
     * To update the form fields within a PDF document, but only when the FormDesigner module is either not injected or has been disabled.
     *
     * @param {any} formFields - It describes about the form field
     * @deprecated - This API is obsolete. Use `updateFormField` instead.
     * @returns {void}
     */
    public updateFormFields(formFields: any): void {
        this.updateFormFieldsValue(formFields);
        this.formFieldsModule.updateFormFieldValues(formFields);
        this.recalculateFormFields();
    }

    /**
     * To update the form fields within a PDF document, but only when the FormDesigner module is either not injected or has been disabled.
     *
     * @param {FormFieldModel} formFields - It describes about the form field
     * @returns {void}
     */
    public updateFormField(formFields: FormFieldModel): void {
        this.updateFormFieldValue(formFields);
        this.formFieldsModule.updateFieldValues(formFields);
        this.recalculateFormFields();
    }

    /**
     * Performs semantic text comparison between the current PDF Viewer and the specified target PDF Viewer.
     *
     * This method analyzes the textual content of both documents and returns a
     * structured comparison result containing detected additions, deletions, and
     * modifications.
     *
     * @remarks
     * - Both PdfViewer instances must have valid documents loaded before comparison.
     * - Returns structured comparison data for custom workflows, reporting, or UI rendering.
     * - Comparison settings can be customized for a single operation through the optional `TextComparisonOptions` parameter.
     *
     * @example
     * ```typescript
     * const viewer1 = new PdfViewer();
     * const viewer2 = new PdfViewer();
     *
     * await viewer1.load('original.pdf');
     * await viewer2.load('modified.pdf');
     *
     * const result = await viewer1.semanticTextCompare(viewer2);
     *
     * console.log(result);
     * ```
     *
     * @example
     * ```typescript
     * const options: TextComparisonOptions = {
     *   beforeColor: '#FF0000',
     *   afterColor: '#00FF00',
     *   enableHighlights: true
     * };
     *
     * const result = await viewer1.semanticTextCompare(viewer2, options);
     * ```
     *
     * @param {PdfViewer} targetViewer - Specifies the PdfViewer instance containing the document to compare against.
     *
     * @param {TextComparisonOptions} [options] - Optional semantic text comparison settings that override the default
     * comparison configuration for the current operation.
     *
     * @returns {Promise<SemanticTextCompareResult>} - A promise that resolves with a `SemanticTextCompareResult` object containing
     * the detected differences, and comparison metadata.
     */
    public async semanticTextCompare(targetViewer: PdfViewer, options?: TextComparisonOptions): Promise<SemanticTextCompareResult> {
        if (!this.semanticTextComparisonModule) {
            this.semanticTextComparisonModule = new SemanticTextComparison(this, this.viewerBase);
        }
        return this.semanticTextComparisonModule.semanticTextCompare(targetViewer, options);
    }

    /**
     * Removes all semantic text comparison annotations created by the
     * `semanticTextCompare()` method from the current viewer and the specified
     * target viewer.
     *
     * This method selectively removes annotations associated with semantic text
     * comparison while preserving all other user-created or application-generated annotations.
     *
     * @remarks
     * - Removes only annotations generated by semantic text comparison.
     * - Preserves unrelated annotations, comments, and markup.
     * - Applies cleanup to both the current viewer and the target viewer.
     * - No action is performed if no semantic comparison annotations exist.
     *
     * @example
     * ```typescript
     * // Perform semantic text comparison
     * await pdfViewer1.semanticTextCompare(pdfViewer2);
     *
     * // Remove comparison annotations from both viewers
     * await pdfViewer1.removeSemanticTextCompare(pdfViewer2);
     * ```
     *
     * @param {PdfViewer} targetViewer - Specifies the PdfViewer instance from which semantic comparison annotations
     * should also be removed.
     *
     * @returns {Promise<void>} - A promise that resolves after all semantic text comparison annotations have
     * been removed from both viewer instances.
     */
    public async removeSemanticTextCompare(targetViewer: PdfViewer): Promise<void> {
        if (!this.semanticTextComparisonModule) {
            this.semanticTextComparisonModule = new SemanticTextComparison(this, this.viewerBase);
        }
        return this.semanticTextComparisonModule.removeSemanticTextCompare(targetViewer);
    }

    /**
     * Synchronize scrolling, zooming, and page navigation between this viewer and a target viewer.
     *
     * When synchronization is enabled, user interactions such as scrolling, zooming,
     * and page navigation are automatically synchronized between both viewers,
     * providing a seamless side-by-side document review experience.
     *
     * @remarks
     * The following actions are synchronized between both viewers:
     * - Page scrolling and viewport position
     * - Zoom level changes
     * - Page navigation
     *
     * Synchronization is bidirectional, meaning changes performed in either viewer
     * are automatically reflected in the other viewer.
     *
     * When synchronization is disabled, user interactions such as scrolling, zooming,
     * and page navigation are performed independently.
     *
     * @example
     * ```typescript
     * // Enable synchronization between two viewers
     * pdfViewer1.syncViewers(pdfViewer2, true);
     * ```
     *
     * @example
     * ```typescript
     * // Disable synchronization and release related resources
     * pdfViewer1.syncViewers(pdfViewer2, false);
     * ```
     *
     * @param {PdfViewer} targetViewer - Specifies the PdfViewer instance to synchronize with.
     * @param {boolean} [enable=true] - Determines whether synchronization should be enabled or disabled.
     *
     * @returns {void}
     */
    public syncViewers(targetViewer: PdfViewer, enable: boolean = true): void {
        // Create SyncManager if not exists, or recreate if target viewer is different
        if (!this.syncManager || (enable && (this.syncManager as any).rightViewer !== targetViewer)) {
            this.syncManager = new SyncManager(this, targetViewer);
        }
        return this.syncManager.syncViewers(targetViewer, enable);
    }

    /**
     * @returns {void}
     */
    private fireResourcesLoaded(): void {
        this.trigger('resourcesLoaded');
    }

    /**
     * @param {object} JsonData - It gives the json data values
     * @private
     * @returns {void}
     */
    public fireAjaxRequestInitiate(JsonData: object): void {
        const eventArgs: AjaxRequestInitiateEventArgs = { name: 'ajaxRequestInitiate', JsonData: JsonData };
        this.trigger('ajaxRequestInitiate', eventArgs);
    }

    /**
     * @param {object} jsonData - It gives the json data values
     * @private
     * @returns {void}
     */
    public firePageRenderInitiate(jsonData: object): void {
        const eventArgs: PageRenderInitiateEventArgs = { name: 'pageRenderInitiate', jsonData: jsonData };
        this.trigger('pageRenderInitiate', eventArgs);
    }

    /**
     * @param {string} value - The button field value
     * @param {string} fieldName - It describes about the button field name
     * @param {string} id - It describes about the id value
     * @private
     * @returns {void}
     */
    public fireButtonFieldClickEvent(value: string, fieldName: string, id: string): void {
        const eventArgs: ButtonFieldClickEventArgs = { name: 'buttonFieldClicked', buttonFieldValue: value, buttonFieldName: fieldName, id: id };
        this.trigger('buttonFieldClick', eventArgs);
    }

    /**
     * @param {string} name - Form field name
     * @param {FormFieldModel} field - It describes about the form field model
     * @param {boolean} cancel - checks whether the cancel is true or not
     * @param {boolean} isLeftClick - becomes true on signature panel left click.
     * @private
     * @returns {Promise<void>} - returns promise
     */
    public async fireFormFieldClickEvent(name: string, field: FormFieldModel, cancel?: boolean,
                                         isLeftClick?: boolean): Promise<FormFieldClickArgs> {
        let eventArgs: FormFieldClickArgs = { name: name, field: field, cancel: cancel };
        if (isBlazor()) {
            eventArgs = await this.triggerEvent('formFieldClick', eventArgs) as FormFieldClickArgs || eventArgs;
            eventArgs.field.type = field.type;
        } else {
            this.triggerEvent('formFieldClick', eventArgs);
        }
        if (this.readOnlySettings && this.readOnlySettings.formFields) {
            return eventArgs;
        }
        if (field.type === 'SignatureField' || field.type === 'InitialField') {
            if (field.type === 'InitialField')
            {this.viewerBase.isInitialField = true; }
            else
            {this.viewerBase.isInitialField = false; }
            let target: HTMLElement = document.getElementById(field.id);
            if (target.style.visibility === 'hidden') {
                (target as unknown as { disabled: boolean; }).disabled = true;
            }
            target = target ? target : (document.getElementById(field.id + '_content_html_element') ? document.getElementById(field.id + '_content_html_element').children[0].children[0] as HTMLElement : null);
            const formFieldCollectionsValue: FormFieldModel[] =
            this.formFieldCollections.filter(function (item: FormFieldModel): boolean { return item.id === field.id; });
            if (formFieldCollectionsValue) {
                const readOnly: boolean = formFieldCollectionsValue[0].isReadOnly || (this.readOnlySettings &&
                    this.readOnlySettings.formFields);
                if ((!readOnly) && !eventArgs.cancel && target && !(target as unknown as { disabled: boolean; }).disabled && target.classList.contains('e-pdfviewer-signatureformfields') && (isLeftClick || isNullOrUndefined(isLeftClick))) {
                    this.viewerBase.signatureModule.showSignatureDialog(true);
                }
                else if (readOnly) {
                    (target as unknown as { disabled: boolean; }).disabled = true;
                }
            }
        }
        return eventArgs;
    }

    /**
     * @param { srting} name - Get the name of the event.
     * @param {IFormField} field - Event arguments for the form field add event.
     * @param {number} pageIndex - Get the page number.
     * @private
     * @returns {void}
     */
    public fireFormFieldAddEvent(name: string, field: IFormField, pageIndex: number): void {
        const eventArgs: FormFieldAddArgs = { name: name, field: field, pageIndex: pageIndex };
        this.viewerBase.isFormFieldSelect = false;
        this.trigger('formFieldAdd', eventArgs);
        if (!this.annotation) {
            this.viewerBase.updateDocumentEditedProperty(true);
        }
    }

    /**
     * @param {string} name - Get the name of the event.
     * @param {IFormField} field - Event arguments for the form field remove event.
     * @param {number} pageIndex - Get the page number.
     * @private
     * @returns {void}
     */
    public fireFormFieldRemoveEvent(name: string, field: IFormField, pageIndex: number): void {
        const eventArgs: FormFieldRemoveArgs = { name: name, field: field, pageIndex: pageIndex };
        this.trigger('formFieldRemove', eventArgs);
        if (!this.annotation) {
            this.viewerBase.updateDocumentEditedProperty(true);
        }
    }

    /**
     * @param {FormFieldDoubleClickArgs} eventArgs - Returns the event args
     * @private
     * @returns {FormFieldDoubleClickArgs} - FormFieldDoubleClickArgs
     */
    public fireFormFieldDoubleClickEvent(eventArgs: FormFieldDoubleClickArgs): FormFieldDoubleClickArgs {
        this.trigger('formFieldDoubleClick', eventArgs);
        return eventArgs;
    }

    /**
     * @param {string} name - Get the name of the event.
     * @param {IFormField} field - Event arguments for the form field properties change event.
     * @param {number} pageIndex - Get the page number.
     * @param {boolean} isValueChanged - Specifies whether the form field value is changed or not.
     * @param {boolean} isFontFamilyChanged - Specifies whether the font family of the form field is changed or not.
     * @param {boolean} isFontSizeChanged - Specifies whether the font size of the form field is changed or not.
     * @param {boolean} isFontStyleChanged - Specifies whether the font style of the form field is changed or not.
     * @param {boolean} isColorChanged - Specifies whether the font color of the form field is changed or not.
     * @param {boolean} isBackgroundColorChanged - Specifies whether the background color of the form field is changed or not.
     * @param {boolean} isBorderColorChanged - Specifies whether the border color of the form field is changed or not.
     * @param {boolean} isBorderWidthChanged - Specifies whether the border width of the form field is changed or not.
     * @param {boolean} isAlignmentChanged - Specifies whether the text alignment of the form field is changed or not.
     * @param {boolean} isReadOnlyChanged - Specifies the Read Only of Form field is changed or not.
     * @param {boolean} isVisibilityChanged - Specifies whether the form field visibility is changed or not.
     * @param {boolean} isMaxLengthChanged - Specifies whether the max length of the form field is changed or not.
     * @param {boolean} isRequiredChanged - Specifies whether the is required option of the form field is changed or not.
     * @param {boolean} isPrintChanged - Specifies whether the print option of the form field is changed or not.
     * @param {boolean} isToolTipChanged - Specifies whether the tool tip property is changed or not.
     * @param {boolean} isCustomDataChanged - Specifies isCustomDataChanged
     * @param {string} oldValue - Specifies the old value of the form field.
     * @param {string} newValue - Specifies the new value of the form field.
     * @param {boolean} isNamechanged - Specifies whether the name changed property is changed or not.
     * @private
     * @returns {void}
     */
    public fireFormFieldPropertiesChangeEvent(name: string, field: IFormField, pageIndex: number, isValueChanged: boolean,
                                              isFontFamilyChanged: boolean, isFontSizeChanged: boolean, isFontStyleChanged: boolean,
                                              isColorChanged: boolean, isBackgroundColorChanged: boolean, isBorderColorChanged: boolean,
                                              isBorderWidthChanged: boolean, isAlignmentChanged: boolean, isReadOnlyChanged: boolean,
                                              isVisibilityChanged: boolean, isMaxLengthChanged: boolean,
                                              isRequiredChanged: boolean, isPrintChanged: boolean, isToolTipChanged: boolean,
                                              isCustomDataChanged: boolean,
                                              oldValue?: string, newValue?: string, isNamechanged?: boolean): void {
        const eventArgs: FormFieldPropertiesChangeArgs = {
            name: name, field: field, pageIndex: pageIndex, isValueChanged: isValueChanged,
            isFontFamilyChanged: isFontFamilyChanged, isFontSizeChanged: isFontSizeChanged,
            isFontStyleChanged: isFontStyleChanged, isColorChanged: isColorChanged,
            isBackgroundColorChanged: isBackgroundColorChanged, isBorderColorChanged: isBorderColorChanged,
            isBorderWidthChanged: isBorderWidthChanged, isAlignmentChanged: isAlignmentChanged,
            isReadOnlyChanged: isReadOnlyChanged, isVisibilityChanged: isVisibilityChanged,
            isMaxLengthChanged: isMaxLengthChanged, isRequiredChanged: isRequiredChanged, isPrintChanged: isPrintChanged,
            isToolTipChanged: isToolTipChanged, oldValue: oldValue, newValue: newValue,
            isNameChanged: !isNullOrUndefined(isNamechanged) ? isNamechanged : false, isCustomDataChanged: isCustomDataChanged
        };
        if (this.formDesignerModule){
            this.formDesignerModule.refreshBarcodeGlyphsForLinkedField(field.name);
        }
        this.trigger('formFieldPropertiesChange', eventArgs);
        if (!this.annotation) {
            this.viewerBase.updateDocumentEditedProperty(true);
        }
    }

    /**
     * Fires the formFieldChanged event for collaborative editing.
     * Triggered when a form field is added, modified, or deleted.
     *
     * @param {EditAction} action - The action type: 'add', 'modify', or 'delete'
     * @param {FormFieldModel} formField - The form field object affected by the action
     * @private
     * @returns {void}
     */
    public fireFormFieldChangedEvent(action: EditAction, formField: FormFieldModel): void {
        const eventArgs: FormFieldChangedEventArgs = {
            name: 'formFieldChanged',
            action: action,
            formField: formField
        };
        this.trigger('formFieldChanged', eventArgs);
        // Trigger the unified documentChanged event for collaboration only if enabled
        if (this.enableCollaborativeEditing) {
            this.trigger('documentChanged', eventArgs);
        }
    }

    /**
     * @param {string} name - Get the name of the event.
     * @param {IFormField} field - Event arguments for the form field mouse leave event.
     * @param {number} pageIndex - Get the page number.
     * @private
     * @returns {void}
     */
    public fireFormFieldMouseLeaveEvent(name: string, field: IFormField, pageIndex: number): void {
        const eventArgs: FormFieldMouseLeaveArgs = { name: name, field: field, pageIndex: pageIndex };
        this.trigger('formFieldMouseLeave', eventArgs);
    }

    /**
     * @param {string} name - Get the name of the event.
     * @param {IFormField} field - Event arguments for the form field mouse over event.
     * @param {number} pageIndex - Get the page number.
     * @param {number} pageX - Get the mouse over x position with respect to the page container.
     * @param {number} pageY - Get the mouse over y position with respect to the page container.
     * @param {number} X - Specifies the mouse over x position with respect to the viewer container.
     * @param {number} Y - Specifies the mouse over y position with respect to the viewer container.
     * @private
     * @returns {void}
     */
    public fireFormFieldMouseoverEvent(name: string, field: IFormField, pageIndex: number, pageX: number,
                                       pageY: number, X: number, Y: number): void {
        const eventArgs: FormFieldMouseoverArgs = { name: name, field: field, pageIndex: pageIndex, pageX: pageX,
            pageY: pageY, X: X, Y: Y };
        this.trigger('formFieldMouseover', eventArgs);
    }

    /**
     * @param {string} name - Get the name of the event.
     * @param {IFormField} field - Event arguments for the form field move event.
     * @param {number} pageIndex - Get the page number.
     * @param {IFormFieldBound} previousPosition - Get the previous position of the form field in the page.
     * @param {IFormFieldBound} currentPosition - Current position of form field in the page.
     * @private
     * @returns {void}
     */
    public fireFormFieldMoveEvent(name: string, field: IFormField, pageIndex: number,
                                  previousPosition: IFormFieldBound, currentPosition: IFormFieldBound): void {
        const eventArgs: FormFieldMoveArgs = { name: name, field: field, pageIndex: pageIndex,
            previousPosition: previousPosition, currentPosition: currentPosition };
        this.trigger('formFieldMove', eventArgs);
        if (!this.annotation) {
            this.viewerBase.updateDocumentEditedProperty(true);
        }
    }

    /**
     * @param {string} name - Get the name of the event.
     * @param {IFormField} field - Event arguments for the form field move event.
     * @param {number} pageIndex - Get the page number.
     * @param {IFormFieldBound} previousPosition - Get the previous position of the form field in the page.
     * @param {IFormFieldBound} currentPosition - Current position of form field in the page.
     * @private
     * @returns {void}
     */
    public fireFormFieldResizeEvent(name: string, field: IFormField, pageIndex: number,
                                    previousPosition: IFormFieldBound, currentPosition: IFormFieldBound): void {
        const eventArgs: FormFieldResizeArgs = { name: name, field: field, pageIndex: pageIndex,
            previousPosition: previousPosition, currentPosition: currentPosition };
        this.trigger('formFieldResize', eventArgs);
        if (!this.annotation) {
            this.viewerBase.updateDocumentEditedProperty(true);
        }
    }

    /**
     * @param {string} name - Get the name of the event.
     * @param {IFormField} field - Event arguments for the form field select event.
     * @param {number} pageIndex - Get the page number.
     * @param {boolean} isProgrammaticSelection - Specifies whether the the form field is selected programmatically or by UI.
     * @private
     * @returns {void}
     */
    public fireFormFieldSelectEvent(name: string, field: IFormField, pageIndex: number,
                                    isProgrammaticSelection: boolean): void {
        const eventArgs: FormFieldSelectArgs = { name: name, field: field, pageIndex: pageIndex,
            isProgrammaticSelection: isProgrammaticSelection };
        this.trigger('formFieldSelect', eventArgs);
    }

    /**
     * @param {string} name - Get the name of the event.
     * @param {IFormField} field - Event arguments for the form field unselect event.
     * @param {number} pageIndex - Get the page number.
     * @private
     * @returns {void}
     */
    public fireFormFieldUnselectEvent(name: string, field: IFormField, pageIndex: number): void {
        const eventArgs: FormFieldUnselectArgs = { name: name, field: field, pageIndex: pageIndex };
        this.trigger('formFieldUnselect', eventArgs);
    }

    /**
     * @param {string} pageData - It contains the page data
     * @private
     * @returns {void}
     */
    public fireDocumentLoad(pageData: string): void {
        const eventArgs: LoadEventArgs = { name: 'documentLoad', documentName: this.fileName, pageData: pageData };
        this.trigger('documentLoad', eventArgs);
        if (isBlazor()) {
            this._dotnetInstance.invokeMethodAsync('LoadDocument', null);
            this.viewerBase.blazorUIAdaptor.loadDocument();
        }
    }

    /**
     * @param {string} fileName - Get the file name
     * @private
     * @returns {void}
     */
    public fireDocumentUnload(fileName: string): void {
        const eventArgs: UnloadEventArgs = { name: 'documentUnload', documentName: fileName };
        this.trigger('documentUnload', eventArgs);
    }

    /**
     * @param {boolean} isPasswordRequired - Checks whether the password required is true or not
     * @param {string} password - Get the password value
     * @private
     * @returns {void}
     */
    public fireDocumentLoadFailed(isPasswordRequired: boolean, password: string): void {

        const eventArgs: LoadFailedEventArgs = { name: 'documentLoadFailed', documentName: this.fileName,
            isPasswordRequired: isPasswordRequired, password: password };
        this.trigger('documentLoadFailed', eventArgs);
    }

    /**
     * @param {number} errorStatusCode - It Gets the error status code
     * @param {string} errorMessage - It Gets the error message
     * @param {string} action - It describes the action
     * @param {boolean} retryCount - checks whether retry count ie true or not
     * @private
     * @returns {void}
     */
    public fireAjaxRequestFailed(errorStatusCode: number, errorMessage: string, action: string, retryCount?: boolean): void {

        const eventArgs: AjaxRequestFailureEventArgs = { name: 'ajaxRequestFailed', documentName: this.fileName,
            errorStatusCode: errorStatusCode, errorMessage: errorMessage, action: action };
        if (retryCount) {
            eventArgs.retryCount = true;
        }
        this.trigger('ajaxRequestFailed', eventArgs);
    }

    /**
     * @param {string} action - It describes the action
     * @param {any} data - It describes the data
     * @private
     * @returns {boolean} - boolean
     */
    public fireAjaxRequestSuccess(action: string, data: any): boolean {
        const eventArgs: AjaxRequestSuccessEventArgs = { name: 'ajaxRequestSuccess', documentName: this.fileName,
            action: action, data: data, cancel: false };
        this.trigger('ajaxRequestSuccess', eventArgs);
        if (eventArgs.cancel){
            return true;
        } else {
            return false;
        }
    }

    /**
     * @param {any} data - It describes the data
     * @private
     * @returns {any} - any
     */
    public firePageRenderComplete(data: any): any {
        const eventArgs: PageRenderCompleteEventArgs = { name: 'pageRenderComplete', documentName: this.fileName, data: data};
        this.trigger('pageRenderComplete', eventArgs);
    }

    /**
     * @param {string} action - It describes the action
     * @private
     * @returns {void}
     */
    public fireValidatedFailed(action: string): void {
        if (!isBlazor()) {
            const eventArgs: ValidateFormFieldsArgs = { formField: this.formFieldCollections,
                documentName: this.fileName, nonFillableFields: this.viewerBase.nonFillableFields };
            this.trigger('validateFormFields', eventArgs);
        }   else {

            const eventArgs: any = {};
            eventArgs.documentName = this.fileName;
            eventArgs.formFields = this.formFieldCollections;
            eventArgs.nonFillableFields = this.viewerBase.nonFillableFields;
            this.trigger('validateFormFields', eventArgs);
        }
    }

    /**
     * @param {number} x - It Gets the x value
     * @param {number} y - It Gets the y value
     * @param {number} pageNumber - It Gets the page number value
     * @private
     * @returns {void}
     */
    public firePageClick(x: number, y: number, pageNumber: number): void {
        const eventArgs: PageClickEventArgs = { name: 'pageClick', documentName: this.fileName, x: x, y: y, pageNumber: pageNumber };
        this.trigger('pageClick', eventArgs);
    }

    /**
     * @param {number} previousPageNumber - It Gets the previous page number
     * @private
     * @returns {void}
     */
    public firePageChange(previousPageNumber: number): void {
        const eventArgs: PageChangeEventArgs = { name: 'pageChange', documentName: this.fileName,
            currentPageNumber: this.currentPageNumber, previousPageNumber: previousPageNumber };
        this.trigger('pageChange', eventArgs);
        if (isBlazor()) {
            //this._dotnetInstance.invokeMethodAsync('OnPageChanged', this.currentPageNumber);
            this.viewerBase.blazorUIAdaptor.pageChanged(this.currentPageNumber);
        }
    }

    /**
     * @private
     * @returns {void}
     */
    public fireZoomChange(): void {
        const eventArgs: ZoomChangeEventArgs = { name: 'zoomChange', zoomValue: this.magnificationModule.zoomFactor * 100,
            previousZoomValue: this.magnificationModule.previousZoomFactor * 100 };
        this.trigger('zoomChange', eventArgs);
    }

    /**
     * @param {string} hyperlink - Get the hyper link
     * @param  {HTMLAnchorElement} hyperlinkElement - Get the hyper link element
     * @private
     * @returns {Promise<boolean>} - Promise<boolean>
     */
    public async fireHyperlinkClick(hyperlink: string, hyperlinkElement: HTMLAnchorElement): Promise<boolean> {
        let eventArgs: HyperlinkClickEventArgs = { name: 'hyperlinkClick', hyperlink: hyperlink,
            hyperlinkElement: hyperlinkElement, cancel: false};
        if (isBlazor()) {
            eventArgs = await this.triggerEvent('hyperlinkClick', eventArgs) as HyperlinkClickEventArgs || eventArgs;
        } else {
            this.triggerEvent('hyperlinkClick', eventArgs);
        }
        if (eventArgs.hyperlinkElement.href !== eventArgs.hyperlink){
            hyperlinkElement.href = eventArgs.hyperlink;
        }
        if (eventArgs.cancel){
            return false;
        }else{
            return true;
        }
    }

    /**
     * @param {HTMLAnchorElement} hyperlinkElement - Gets the hyper link element
     * @private
     * @returns {void}
     */
    public fireHyperlinkHover(hyperlinkElement: HTMLAnchorElement): void {
        const eventArgs: HyperlinkMouseOverArgs = { name: 'hyperlinkMouseOver', hyperlinkElement: hyperlinkElement };
        this.trigger('hyperlinkMouseOver', eventArgs);
    }

    /**
     * @param {string} fieldName - Gets the field name
     * @param {string} value - Gets the field value
     * @private
     * @returns {void}
     */
    public fireFocusOutFormField(fieldName: string, value: string): void {
        const eventArgs: FormFieldFocusOutEventArgs = { name: 'formFieldFocusOut', fieldName: fieldName, value: value};
        this.trigger('formFieldFocusOut', eventArgs);
        // Trigger the unified documentChanged event for collaboration only if enabled
        if (this.enableCollaborativeEditing && !this.formDesignerModule) {
            this.trigger('documentChanged', eventArgs);
        }
    }

    /**
     * @param {number} pageNumber -- It Gets the page number value
     * @param {string} index - It Gets the index value
     * @param {AnnotationType} type - It Gets the annotation type
     * @param {any} bounds - Gets the annotation bounds
     * @param {any} settings - Gets the annotation settings
     * @param {string} textMarkupContent - Gets the text markup content
     * @param {number} tmStartIndex - Gets the text markup start index
     * @param {number} tmEndIndex - Gets the text markup end index
     * @param {ShapeLabelSettingsModel} labelSettings - Gets the label settings
     * @param {any} multiPageCollection - Gets the multi page collection
     * @param {string} customStampName - Gets the name of the custom stamp
     * @private
     * @returns {void}
     */
    public fireAnnotationAdd(pageNumber: number, index: string, type: AnnotationType, bounds: any, settings: any,
                             textMarkupContent?: string, tmStartIndex?: number, tmEndIndex?: number,
                             labelSettings?: ShapeLabelSettingsModel,
                             multiPageCollection?: any, customStampName?: string): void {
        const eventArgs: AnnotationAddEventArgs = { name: 'annotationAdd', pageIndex: pageNumber,
            annotationId: index, annotationType: type, annotationBound: bounds, annotationSettings: settings };
        if (textMarkupContent) {
            if (isBlazor()) {
                eventArgs.annotationSettings.textMarkupContent = textMarkupContent;
                eventArgs.annotationSettings.textMarkupStartIndex = tmStartIndex;
                eventArgs.annotationSettings.textMarkupEndIndex = tmEndIndex;
            } else {
                eventArgs.textMarkupContent = textMarkupContent;
                eventArgs.textMarkupStartIndex = tmStartIndex;
                eventArgs.textMarkupEndIndex = tmEndIndex;
            }
        }
        if (labelSettings) {
            eventArgs.labelSettings = labelSettings;
        }
        if (multiPageCollection) {
            eventArgs.multiplePageCollection = multiPageCollection;
        }
        if (type === 'Image') {
            eventArgs.customStampName = customStampName;
        }
        this.viewerBase.isAnnotationSelect = false;
        this.trigger('annotationAdd', eventArgs);
        if (isBlazor()) {
            // this._dotnetInstance.invokeMethodAsync('AnnotationAdd', null);
            this.viewerBase.blazorUIAdaptor.annotationAdd();
        }
    }

    /**
     * @param {number} pageNumber -- It Gets the page number value
     * @param {string} index - It Gets the index value
     * @param {AnnotationType} type - It Gets the annotation type
     * @param {any} bounds - Gets the annotation bounds
     * @param {string} textMarkupContent - Gets the text markup content
     * @param {number} tmStartIndex - Gets the text markup start index
     * @param {number} tmEndIndex - Gets the text markup end index
     * @param {any} multiPageCollection - Gets the multi page collection
     * @private
     * @returns {void}
     */
    public fireAnnotationRemove(pageNumber: number, index: string, type: AnnotationType, bounds: any, textMarkupContent?: string,
                                tmStartIndex?: number, tmEndIndex?: number, multiPageCollection?: any): void {
        const eventArgs: AnnotationRemoveEventArgs = { name: 'annotationRemove', pageIndex: pageNumber, annotationId: index,
            annotationType: type, annotationBounds: bounds };
        if (textMarkupContent) {
            eventArgs.textMarkupContent = textMarkupContent;
            eventArgs.textMarkupStartIndex = tmStartIndex;
            eventArgs.textMarkupEndIndex = tmEndIndex;
        }
        if (multiPageCollection) {
            eventArgs.multiplePageCollection = multiPageCollection;
        }
        this.trigger('annotationRemove', eventArgs);
    }

    /**
     * @param {string} value - Gets the value of the free text annotation
     * @private
     * @returns {void}
     */
    public fireBeforeAddFreeTextAnnotation(value: string): void {
        const eventArgs: BeforeAddFreeTextEventArgs = { name: 'beforeAddFreeText', value: value };
        this.trigger('beforeAddFreeText', eventArgs);
    }

    /**
     * @param {string} id - Gets the id of the comment
     * @param {string} text - Gets the text value
     * @param {any} annotation - Gets the annotation value
     * @private
     * @returns {void}
     */
    public fireCommentAdd(id: string, text: string, annotation: any): void {
        const eventArgs: CommentEventArgs = { name: 'CommentAdd', id: id, text: text, annotation: annotation };
        this.trigger('commentAdd', eventArgs);
    }

    /**
     * @param {string} id - Gets the id of the comment
     * @param {string} text - Gets the text value
     * @param {any} annotation - Gets the annotation value
     * @private
     * @returns {void}
     */
    public fireCommentEdit(id: string, text: string, annotation: any): void {
        const eventArgs: CommentEventArgs = { name: 'CommentEdit', id: id, text: text, annotation: annotation };
        this.trigger('commentEdit', eventArgs);
    }

    /**
     * @param {string} id - Gets the id of the comment
     * @param {string} text - Gets the text value
     * @param {any} annotation - Gets the annotation value
     * @private
     * @returns {void}
     */
    public fireCommentDelete(id: string, text: string, annotation: any): void {
        const eventArgs: CommentEventArgs = { name: 'CommentDelete', id: id, text: text, annotation: annotation };
        this.trigger('commentDelete', eventArgs);
    }

    /**
     * @param {string} id - Gets the id of the comment
     * @param {string} text - Gets the text value
     * @param {any} annotation - Gets the annotation value
     * @private
     * @returns {void}
     */
    public fireCommentSelect(id: string , text: string, annotation: any): void {

        const eventArgs: CommentEventArgs = { name: 'CommentSelect', id: id, text: text, annotation: annotation };

        this.trigger('commentSelect', eventArgs);
    }

    /**
     * @param {string} id - Gets the id of the comment
     * @param {string} text - Gets the text value
     * @param {any} annotation - Gets the annotation value
     * @param {CommentStatus} statusChange - Get the value of status change
     * @private
     * @returns {void}
     */
    public fireCommentStatusChanged(id: string, text: string, annotation: any, statusChange: CommentStatus): void {

        const eventArgs: CommentEventArgs = { name: 'CommentStatusChanged', id: id, text: text, annotation: annotation, status: statusChange};

        this.trigger('commentStatusChanged', eventArgs);
    }

    /**
     * @param {number} pageNumber -- It Gets the page number value
     * @param {string} index - It Gets the index value
     * @param {AnnotationType} type - It Gets the annotation type
     * @param {boolean} isColorChanged - check whetehr the color changed is true or not
     * @param {boolean} isOpacityChanged - check's whether the opacity changed is true or not
     * @param {boolean} isTextChanged - check's whether the text changed is true or not
     * @param {boolean} isCommentsChanged - check's whether the comments changed is true or not
     * @param {string} textMarkupContent - Gets the text markup content
     * @param {number} tmStartIndex - Gets the text markup start index
     * @param {number} tmEndIndex - Gets the text markup end index
     * @param {any} multiPageCollection - Gets the multi page collection
     * @private
     * @returns {void}
     */
    public fireAnnotationPropertiesChange(pageNumber: number, index: string, type: AnnotationType,
                                          isColorChanged: boolean, isOpacityChanged: boolean, isTextChanged: boolean,
                                          isCommentsChanged: boolean, textMarkupContent?: string, tmStartIndex?: number,
                                          tmEndIndex?: number, multiPageCollection?: any): void {
        const eventArgs: AnnotationPropertiesChangeEventArgs = { name: 'annotationPropertiesChange', pageIndex: pageNumber,
            annotationId: index, annotationType: type, isColorChanged: isColorChanged,
            isOpacityChanged: isOpacityChanged, isTextChanged: isTextChanged, isCommentsChanged: isCommentsChanged };
        if (textMarkupContent) {
            eventArgs.textMarkupContent = textMarkupContent;
            eventArgs.textMarkupStartIndex = tmStartIndex;
            eventArgs.textMarkupEndIndex = tmEndIndex;
        }
        if (multiPageCollection) {
            eventArgs.multiplePageCollection = multiPageCollection;
        }
        this.trigger('annotationPropertiesChange', eventArgs);
    }

    /**
     * @param {number} pageNumber - Gets the page number value
     * @param {string} index - Gets the index value
     * @param {any} type - Gets the type of the signature
     * @param {any} bounds - Gets the annotation bounda
     * @param {number} opacity - Gets the opacity value
     * @param {string} strokeColor - Gets the stroke color value
     * @param {number} thickness - Gets the thickness value
     * @param {string} data - Gets the data of the annotation
     * @private
     * @returns {void}
     */
    public fireSignatureAdd(pageNumber: number, index: string, type: any, bounds: any, opacity: number,
                            strokeColor?: string, thickness?: number, data?: string): void {
        const eventArgs: AddSignatureEventArgs = { pageIndex: pageNumber, id: index, type: type, bounds: bounds, opacity: opacity };
        if (thickness) {
            eventArgs.thickness = thickness;
        }
        if (strokeColor) {
            eventArgs.strokeColor = strokeColor;
        }
        if (data) {
            eventArgs.data = data;
        }
        this.trigger('addSignature', eventArgs);
    }

    /**
     * @param {number} pageNumber - Gets the page number value
     * @param {string} index - Gets the index value of the signature
     * @param {AnnotationType} type - Gets the annotation type
     * @param {any} bounds - Gets the bounds value of the annotation
     * @private
     * @returns {void}
     */
    public fireSignatureRemove(pageNumber: number, index: string, type: AnnotationType, bounds: any): void {
        const eventArgs: RemoveSignatureEventArgs = { pageIndex: pageNumber, id: index, type: type, bounds: bounds };
        this.trigger('removeSignature', eventArgs);
    }

    /**
     * @param {number} pageNumber - Gets the page number value
     * @param {string} id - Gets the id value of the signature
     * @param {AnnotationType} type - Gets the annotation type
     * @param {number} opacity - Gets the opacity value of the annotation
     * @param {string} strokeColor - Gets the stroke color value
     * @param {number} thickness - Gets the thickness value
     * @param {object} previousPosition - Gets the previous position values
     * @param {object} currentPosition - Gets the current position values
     * @private
     * @returns {void}
     */
    public fireSignatureMove(pageNumber: number, id: string, type: AnnotationType, opacity: number,
                             strokeColor: string, thickness: number, previousPosition: object, currentPosition: object): void {
        const eventArgs: MoveSignatureEventArgs = { pageIndex: pageNumber, id: id, type: type, opacity: opacity,
            strokeColor: strokeColor, thickness: thickness, previousPosition: previousPosition, currentPosition: currentPosition };
        this.trigger('moveSignature', eventArgs);
    }

    /**
     * @param {number} pageNumber - Gets the current page number value
     * @param {string} index - Gets the index value
     * @param {AnnotationType} type - Gets the annotation type
     * @param {boolean} isStrokeColorChanged - Check's whether the stroke color changes is true or not
     * @param {boolean} isOpacityChanged - Check's whether the opacity change is true or not
     * @param {boolean} isThicknessChanged - Check's whether the thickness change is true or not
     * @param {any} oldProp - Gets the old prop value
     * @param {any} newProp - Gets the new prop value
     * @private
     * @returns {void}
     */
    public fireSignaturePropertiesChange(pageNumber: number, index: string, type: AnnotationType,
                                         isStrokeColorChanged: boolean, isOpacityChanged: boolean, isThicknessChanged: boolean,
                                         oldProp: any, newProp: any): void {
        const eventArgs: SignaturePropertiesChangeEventArgs = { pageIndex: pageNumber, id: index, type: type,
            isStrokeColorChanged: isStrokeColorChanged, isOpacityChanged: isOpacityChanged,
            isThicknessChanged: isThicknessChanged, oldValue: oldProp, newValue: newProp };
        this.trigger('signaturePropertiesChange', eventArgs);
    }

    /**
     * @param {number} pageNumber - Gets the page number value
     * @param {string} index - Gets the index value
     * @param {AnnotationType} type - Gets the annotation type
     * @param {number} opacity - Gets the opacity value
     * @param {string} strokeColor - Gets the stroke color value
     * @param {number} thickness - Gets the thickness value
     * @param {any} currentPosition - Gets the current position of the signature
     * @param {any} previousPosition - Gets the previous position of the signature
     * @private
     * @returns {void}
     */
    public fireSignatureResize(pageNumber: number, index: string, type: AnnotationType, opacity: number, strokeColor: string,
                               thickness: number, currentPosition: any, previousPosition: any): void {
        const eventArgs: ResizeSignatureEventArgs = { pageIndex: pageNumber, id: index, type: type, opacity: opacity,
            strokeColor: strokeColor, thickness: thickness, currentPosition: currentPosition,
            previousPosition: previousPosition };
        this.trigger('resizeSignature', eventArgs);
    }

    /**
     * @param {string} id - Gets the id value
     * @param {number} pageNumber - Gets the page number value
     * @param {object} signature - Gets the signature object
     * @private
     * @returns {void}
     */
    public fireSignatureSelect(id: string, pageNumber: number, signature: object): void {
        const eventArgs: SignatureSelectEventArgs = { id: id, pageIndex: pageNumber, signature: signature };
        this.trigger('signatureSelect', eventArgs);
    }

    /**
     * @param {string} id - Gets the id value
     * @param {number} pageNumber - Gets the page number value
     * @param {object} signature - Gets the signature object
     * @private
     * @returns {void}
     */
    public fireSignatureUnselect(id: string, pageNumber: number, signature: object): void {
        const eventArgs: SignatureUnselectEventArgs = { id: id, pageIndex: pageNumber, signature: signature };
        this.trigger('signatureUnselect', eventArgs);
    }

    /**
     * @param {string} id - Gets the annotation id value
     * @param {number} pageNumber - Gets the page number value
     * @param {any} annotation - Gets the annotation
     * @param {any} annotationCollection - Gets the annotation collection
     * @param {any} multiPageCollection - Gets the multi page collection
     * @param {boolean} isSelected - checks whether the selected is true or not
     * @param {string} annotationAddMode - Gets the annotation add mode value
     * @private
     * @returns {void}
     */
    public fireAnnotationSelect(id: string, pageNumber: number, annotation: any, annotationCollection?: any,
                                multiPageCollection?: any, isSelected?: boolean, annotationAddMode?: string): void {
        let eventArgs: AnnotationSelectEventArgs = { name: 'annotationSelect', annotationId: id, pageIndex: pageNumber,
            annotation: annotation };
        if (annotationCollection) {
            eventArgs = { name: 'annotationSelect', annotationId: id, pageIndex: pageNumber, annotation: annotation,
                annotationCollection: annotationCollection };
        }
        if (multiPageCollection) {
            eventArgs.multiplePageCollection = multiPageCollection;
        }
        if (isSelected) {
            eventArgs.isProgrammaticSelection = isSelected;
        }
        if (annotationAddMode) {
            eventArgs.annotationAddMode = annotationAddMode;
        }
        if (isBlazor()) {
            if (annotation.type === 'FreeText' ) {
                const fontStyle: any  = { isBold : false, isItalic : false, isStrikeout : false, isUnderline : false };
                if (annotation.fontStyle === 1 ) {
                    fontStyle.isBold = true;
                } else if (annotation.fontStyle === 2) {
                    fontStyle.isItalic = true;
                } else if (annotation.fontStyle === 3) {
                    fontStyle.isStrikeout = true;
                } else if (annotation.fontStyle === 4) {
                    fontStyle.isUnderline = true;
                }
                annotation.fontStyle = fontStyle;
            }
            //this._dotnetInstance.invokeMethodAsync('AnnotationSelect', annotation.type);
            this.viewerBase.blazorUIAdaptor.annotationSelect(annotation.type);
        }
        this.trigger('annotationSelect', eventArgs);
    }

    /**
     * @param {string} id - Gets the annottion id value
     * @param {number} pageNumber - Gets the page number value
     * @param {any} annotation - Gets the annotation details
     * @private
     * @returns {void}
     */
    public fireAnnotationUnSelect(id: string, pageNumber: number, annotation: any): void {
        if (isBlazor()) {
            this.viewerBase.blazorUIAdaptor.annotationUnSelect();
        }
        const eventArgs: AnnotationUnSelectEventArgs = { name: 'annotationUnSelect', annotationId: id,
            pageIndex: pageNumber, annotation: annotation };
        this.trigger('annotationUnSelect', eventArgs);
    }

    /**
     * @param {string} id - Gets the annottion id value
     * @param {number} pageNumber - Gets the page number value
     * @param {any} annotation - Gets the annotation details
     * @private
     * @returns {void}
     */
    public fireAnnotationDoubleClick(id: string, pageNumber: number, annotation: any): void {
        const eventArgs: AnnotationDoubleClickEventArgs = { name: 'annotationDblClick', annotationId: id,
            pageIndex: pageNumber, annotation: annotation };
        this.trigger('annotationDoubleClick', eventArgs);
    }

    /**
     * @param {number} pageNumber - Gets the page number value
     * @private
     * @returns {void}
     */
    public fireTextSelectionStart(pageNumber: number): void {
        initializeTelemetryFeature('Text Selection', 'PDFViewer');
        this.isTextSelectionStarted = true;
        const eventArgs: TextSelectionStartEventArgs = { pageIndex: pageNumber };
        this.trigger('textSelectionStart', eventArgs);
    }

    /**
     * @param {number} pageNumber - Gets the page number value
     * @param {string} text - Gets the selected text value
     * @param {any[]} bound - Gets the annotation bounds
     * @private
     * @returns {void}
     */
    public fireTextSelectionEnd(pageNumber: number, text: string, bound: any[]): void {
        if (this.isTextSelectionStarted) {
            const eventArgs: TextSelectionEndEventArgs = { pageIndex: pageNumber, textContent: text, textBounds: bound };
            this.trigger('textSelectionEnd', eventArgs);
            this.isTextSelectionStarted = false;
        }
    }

    /**
     * @param {HTMLCanvasElement} canvas - Gets the canvas element
     * @param {number} index - Gets the index value
     * @private
     * @returns {void}
     */
    public renderDrawing(canvas?: HTMLCanvasElement, index?: number): void {
        if (isNullOrUndefined(index) && (!isNullOrUndefined(this.viewerBase.activeElements.activePageID) &&
        this.viewerBase.activeElements.activePageID >= 0) && !this.viewerBase.isPrint) {
            index = this.viewerBase.activeElements.activePageID;
        }
        if (this.annotation) {
            this.annotation.renderAnnotations(index, null, null, null, canvas);
        } else if (this.formDesignerModule){
            this.formDesignerModule.updateCanvas(index, canvas);
        }
    }

    /**
     * @param {number} pageNumber -- It Gets the page number value
     * @param {string} index - It Gets the index value
     * @param {AnnotationType} type - It Gets the annotation type
     * @param {any} bounds - Gets the annotation bounds
     * @param {any} settings - Gets the settings of the annotation
     * @param {string} textMarkupContent - Gets the text markup content
     * @param {number} tmStartIndex - Gets the text markup start index
     * @param {number} tmEndIndex - Gets the text markup end index
     * @param {ShapeLabelSettingsModel} labelSettings - Gets the label settings
     * @param {any} multiPageCollection - Gets the multi page collection
     * @private
     * @returns {void}
     */
    public fireAnnotationResize(pageNumber: number, index: string, type: AnnotationType, bounds: any,
                                settings: any, textMarkupContent?: string, tmStartIndex?: number, tmEndIndex?: number,
                                labelSettings?: ShapeLabelSettingsModel, multiPageCollection?: any): void {
        const eventArgs: AnnotationResizeEventArgs = { name: 'annotationResize', pageIndex: pageNumber,
            annotationId: index, annotationType: type, annotationBound: bounds, annotationSettings: settings };
        if (textMarkupContent) {
            eventArgs.textMarkupContent = textMarkupContent;
            eventArgs.textMarkupStartIndex = tmStartIndex;
            eventArgs.textMarkupEndIndex = tmEndIndex;
        }
        if (labelSettings) {
            eventArgs.labelSettings = labelSettings;
        }
        if (multiPageCollection) {
            eventArgs.multiplePageCollection = multiPageCollection;
        }
        this.trigger('annotationResize', eventArgs);
    }

    /**
     * @param {number} pageNumber - Gets the page number value
     * @param {string} id - Gets the id value of the annotation
     * @param {AnnotationType} type - Gets the annotation type
     * @param {any} annotationSettings - Gets the annotation settings
     * @param {object} previousPosition - Gets the previous position of the annotation
     * @param {object} currentPosition - Gets the current position of the annotation
     * @private
     * @returns {void}
     */
    public fireAnnotationMoving(pageNumber: number, id: string, type: AnnotationType, annotationSettings: any,
                                previousPosition: object, currentPosition: object): void {
        const eventArgs: AnnotationMovingEventArgs = { name: 'annotationMoving', pageIndex: pageNumber,
            annotationId: id, annotationType: type, annotationSettings: annotationSettings,
            previousPosition: previousPosition, currentPosition: currentPosition };
        this.trigger('annotationMoving', eventArgs);
    }

    /**
     * @param {number} pageNumber - Gets the page number value
     * @param {string} id - Gets the id value of the annotation
     * @param {AnnotationType} type - Gets the annotation type
     * @param {any} annotationSettings - Gets the annotation settings
     * @param {object} previousPosition - Gets the previous position of the annotation
     * @param {object} currentPosition - Gets the current position of the annotation
     * @private
     * @returns {void}
     */
    public fireAnnotationMove(pageNumber: number, id: string, type: AnnotationType, annotationSettings: any,
                              previousPosition: object, currentPosition: object): void {
        const eventArgs: AnnotationMoveEventArgs = { name: 'annotationMove', pageIndex: pageNumber,
            annotationId: id, annotationType: type, annotationSettings: annotationSettings,
            previousPosition: previousPosition, currentPosition: currentPosition };
        this.trigger('annotationMove', eventArgs);
    }
    /**
     * @param {string} id -Gets the id value of the annotation
     * @param {number} pageNumber - Gets the page number value
     * @param {AnnotationType} annotationType - Gets the annotation type
     * @param {any} bounds - Gets the bounds values of the annotation
     * @param {any} annotation - Gets the annotation
     * @param {any} currentPosition - Gets the current position of the annotation
     * @param {any} mousePosition - Gets the mouse position of the annotation
     * @private
     * @returns {void}
     */
    public fireAnnotationMouseover(id: string, pageNumber: number, annotationType: AnnotationType, bounds: any,
                                   annotation: any, currentPosition: any, mousePosition: any): void {
        const eventArgs: AnnotationMouseoverEventArgs = { name: 'annotationMouseover', annotationId: id,
            pageIndex: pageNumber, annotationType: annotationType, annotationBounds: bounds,
            annotation: annotation, pageX: currentPosition.left, pageY: currentPosition.top,
            X: mousePosition.left, Y: mousePosition.top };
        if (isBlazor()) {
            if (annotation.subject === 'Perimeter calculation') {
                eventArgs.annotationType = 'Perimeter';
            } else if (annotation.subject === 'Area calculation') {
                eventArgs.annotationType = 'Area';
            } else if (annotation.subject === 'Volume calculation') {
                eventArgs.annotationType = 'Volume';
            } else if (annotation.subject === 'Arrow') {
                eventArgs.annotationType = 'Arrow';
            } else if (annotation.subject === 'Circle') {
                eventArgs.annotationType = 'Circle';
            }
        }
        this.trigger('annotationMouseover', eventArgs);
    }

    /**
     * @param {number} pageNumber - Gets the page number value
     * @private
     * @returns {void}
     */
    public fireAnnotationMouseLeave(pageNumber: number): void {
        const eventArgs: AnnotationMouseLeaveEventArgs = { name: 'annotationMouseLeave', pageIndex: pageNumber };
        this.trigger('annotationMouseLeave', eventArgs);
    }

    /**
     * @param {number} pageX - Gets the page X value
     * @param {number} pageY - Gets the page Y value
     * @private
     * @returns {void}
     */
    public firePageMouseover(pageX: number, pageY: number): void {
        const eventArgs: PageMouseoverEventArgs = { pageX: pageX, pageY: pageY };
        this.trigger('pageMouseover', eventArgs);
    }

    /**
     * @param {string} fileName - Gets the file name
     * @private
     * @returns {void}
     */
    public fireDownloadStart(fileName: string): boolean {
        const eventArgs: DownloadStartEventArgs = { fileName: fileName, cancel: false };
        this.trigger('downloadStart', eventArgs);
        if (eventArgs.cancel) {
            return false;
        } else {
            return true;
        }
    }

    /**
     * @param {string} fileName - Gets the file name value
     * @param {string} downloadData - Gets the download data
     * @private
     * @returns {void}
     */
    public fireDownloadEnd(fileName: string, downloadData: string): void {
        const eventArgs: DownloadEndEventArgs = { fileName: fileName, downloadDocument: downloadData };
        this.trigger('downloadEnd', eventArgs);
    }

    /**
     * @private
     * @returns {Promise<void>} - Promise<void>
     */
    public async firePrintStart(): Promise<void> {
        let eventArgs: PrintStartEventArgs = { fileName: this.downloadFileName, cancel: false };
        if (isBlazor) {
            eventArgs = await this.triggerEvent('printStart', eventArgs) as PrintStartEventArgs || eventArgs;
        } else {
            this.triggerEvent('printStart', eventArgs);
        }
        if (!eventArgs.cancel) {
            initializeTelemetryFeature('Print', 'PDFViewer');
            this.printModule.printDocument();
        }
    }

    /**
     * @param {string} eventName - Gets the name of the event
     * @param {object} args - Gets the args object value
     * @private
     * @returns {Promise<void | object>} - Returns a promise
     */
    public async triggerEvent(eventName: string, args: object): Promise<void | object> {
        let eventArgs: void | object = await this.trigger(eventName, args);
        if (isBlazor && typeof eventArgs === 'string') {
            eventArgs = JSON.parse(eventArgs as string);
        }
        return eventArgs;
    }

    /**
     * @param {string} fileName - Gets the name of the file
     * @private
     * @returns {void}
     */
    public firePrintEnd(fileName: string): void {
        const eventArgs: PrintEndEventArgs = { fileName: fileName };
        this.trigger('printEnd', eventArgs);
    }

    /**
     * @param {number} pageNumber - Gets the page number value
     * @private
     * @returns {void}
     */
    public fireThumbnailClick(pageNumber: number): void {
        const eventArgs: ThumbnailClickEventArgs = { name: 'thumbnailClick', pageNumber: pageNumber };
        this.trigger('thumbnailClick', eventArgs);
    }

    /**
     * Custom toolbar click event.
     *
     * @param {ClickEventArgs} target - Gets the click event args value
     * @private
     * @returns {void}
     */
    public async fireCustomToolbarClickEvent(target: ClickEventArgs): Promise<void> {
        this.trigger('toolbarClick', target);
    }

    /**
     * @param {number} pageNumber - Gets the page number value
     * @param {number} position - Gets the position of the book mark
     * @param {string} text - Gets the text value
     * @param {string} fileName - Gets the name of the file
     * @private
     * @returns {void}
     */
    public fireBookmarkClick(pageNumber: number, position: number, text: string, fileName: string ): void {
        const eventArgs: BookmarkClickEventArgs = { name: 'bookmarkClick', pageNumber: pageNumber ,
            position: position, text: text, fileName: fileName};
        this.trigger('bookmarkClick', eventArgs);
    }

    /**
     * @param {any} importData - Gets the imported data
     * @private
     * @returns {void}
     */
    public fireImportStart(importData: any): void {
        const eventArgs: ImportStartEventArgs = { name: 'importAnnotationsStart', importData: importData, formFieldData: null};
        this.trigger('importStart', eventArgs);
    }

    /**
     * @param {Record<string, string | boolean>} exportData - Gets the exported data
     * @private
     * @returns {boolean} - Returns boolean value
     */
    public fireExportStart(exportData: {[key: string]: string | boolean }): boolean {
        const eventArgs: ExportStartEventArgs = { name: 'exportAnnotationsStart', exportData: exportData, formFieldData: null, cancel: false };
        this.trigger('exportStart', eventArgs);
        if (eventArgs.cancel) {
            return false;
        } else {
            return true;
        }
    }

    /**
     * @param {any} importData - Gets the imported data
     * @private
     * @returns {void}
     */
    public fireImportSuccess(importData: any): void {
        const eventArgs: ImportSuccessEventArgs = { name: 'importAnnotationsSuccess', importData: importData, formFieldData: null };
        this.trigger('importSuccess', eventArgs);
    }

    /**
     * @param {string} exportData - Gets the exported data
     * @param {string} fileName - Gets the name of the file
     * @private
     * @returns {void}
     */
    public fireExportSuccess(exportData: string, fileName: string): void {
        const eventArgs: ExportSuccessEventArgs = { name: 'exportAnnotationsSuccess', exportData: exportData, fileName: fileName, formFieldData: null };
        this.trigger('exportSuccess', eventArgs);
    }

    /**
     * @param {any} data - Gets the imported data
     * @param {string} errorDetails - Gets the error details
     * @private
     * @returns {void}
     */
    public fireImportFailed(data: any, errorDetails: string): void {
        const eventArgs: ImportFailureEventArgs = { name: 'importAnnotationsFailed', importData: data, errorDetails: errorDetails, formFieldData: null };
        this.trigger('importFailed', eventArgs);
    }

    /**
     * @param {any} data - Gets the exported data
     * @param {string} errorDetails - Gets the error details
     * @private
     * @returns {void}
     */
    public fireExportFailed(data: any, errorDetails: string): void {
        const eventArgs: ExportFailureEventArgs = { name: 'exportAnnotationsFailed', exportData: data, errorDetails: errorDetails, formFieldData: null };
        this.trigger('exportFailed', eventArgs);
    }

    /**
     * @param {string} data - Gets the imported data
     * @private
     * @returns {void}
     */
    public fireFormImportStarted(data: string): void {
        const eventArgs: ImportStartEventArgs = { name: 'importFormFieldsStart', importData: null, formFieldData: data };
        this.trigger('importStart', eventArgs);
    }

    /**
     * @param {object} data - Gets the exported data
     * @private
     * @returns {boolean} - boolean
     */
    public fireFormExportStarted(data: object): boolean {
        const eventArgs: ExportStartEventArgs = { name: 'exportFormFieldsStart', exportData: null, formFieldData: data, cancel: false };
        this.trigger('exportStart', eventArgs);
        if (eventArgs.cancel) {
            return false;
        } else {
            return true;
        }
    }

    /**
     * @param {object} data - Gets the imported data
     * @private
     * @returns {void}
     */
    public fireFormImportSuccess(data: object): void {
        const eventArgs: ImportSuccessEventArgs = { name: 'importFormFieldsSuccess', importData: data, formFieldData: data };
        this.trigger('importSuccess', eventArgs);
    }

    /**
     * @param {string} data - Gets the exported data
     * @param {string} fileName - Gets the name of the file
     * @private
     * @returns {void}
     */
    public fireFormExportSuccess(data: string, fileName: string): void {
        const eventArgs: ExportSuccessEventArgs = { name: 'exportFormFieldsSuccess', exportData: data, fileName: fileName, formFieldData: data };
        this.trigger('exportSuccess', eventArgs);
    }

    /**
     * @param {object} data - Gets the imported data
     * @param {string} errorDetails - Gets the error details
     * @private
     * @returns {void}
     */
    public fireFormImportFailed(data: object, errorDetails: string): void {
        const eventArgs: ImportFailureEventArgs = { name: 'importFormFieldsfailed', importData: data, errorDetails: errorDetails, formFieldData: data };
        this.trigger('importFailed', eventArgs);
    }

    /**
     * @param {object} data - Gets the exported data
     * @param {string} errorDetails - Gets the error details
     * @private
     * @returns {void}
     */
    public fireFormExportFailed(data: object, errorDetails: string): void {
        const eventArgs: ExportFailureEventArgs = { name: 'exportFormFieldsFailed', exportData: data, errorDetails: errorDetails, formFieldData: data };
        this.trigger('exportFailed', eventArgs);
    }

    /**
     * @param {DocumentTextCollectionSettingsModel} documentCollection - Gets the document collection values
     * @private
     * @returns {void}
     */
    public fireTextExtractionCompleted(documentCollection: DocumentTextCollectionSettingsModel[][]): void {
        let emptyObj: any = [];
        if (this.extractTextOption === ExtractTextOption.TextAndBounds) {
            emptyObj = documentCollection;
        }
        else if (this.extractTextOption === ExtractTextOption.None) {
            emptyObj = [];
        } else {
            for (let i: number = 0; i < documentCollection.length; i++) {
                const document: any = documentCollection[parseInt(i.toString(), 10)][parseInt(i.toString(), 10)];
                if (!emptyObj[parseInt(i.toString(), 10)]) {
                    emptyObj[parseInt(i.toString(), 10)] = {};
                }
                switch (this.extractTextOption) {
                case ExtractTextOption.TextOnly:
                    emptyObj[parseInt(i.toString(), 10)][parseInt(i.toString(), 10)] =
                        { PageSize: document.PageSize, PageText: document.PageText };
                    break;
                case ExtractTextOption.BoundsOnly:
                    emptyObj[parseInt(i.toString(), 10)][parseInt(i.toString(), 10)] =
                        { PageSize: document.PageSize, TextData: document.TextData };
                    break;
                }
            }
        }
        const eventArgs: ExtractTextCompletedEventArgs = { documentTextCollection: emptyObj };
        this.trigger('extractTextCompleted', eventArgs);
    }

    /**
     * @private
     * @param {string} fontType - The embedded font to return. Defaults to `arial`.
     * @returns {string} Returns the base64 data of the requested font.
     */
    public getFontData(fontType: 'arial' | 'currency' = 'arial'): string {
        const isCurrency: boolean = fontType === 'currency';
        if (this.annotationModule) {
            const data: string = isCurrency ? this.annotationModule.currencyFontData : this.annotationModule.arialFontData;
            if (data) {
                return data;
            }
        }
        if (this.formDesignerModule) {
            const data: string = isCurrency ? this.formDesignerModule.currencyFontData : this.formDesignerModule.arialFontData;
            if (data) {
                return data;
            }
        }
        if (this.formFieldsModule) {
            const data: string = isCurrency ? this.formFieldsModule.currencyFontData : this.formFieldsModule.arialFontData;
            if (data) {
                return data;
            }
        }
        return '';
    }

    /**
     * @param {string} searchText - Gets the search text values
     * @param {boolean} isMatchcase - Gets whether the match case is true or not
     * @private
     * @returns {void}
     */
    public fireTextSearchStart(searchText: string, isMatchcase: boolean): void {
        const eventArgs: TextSearchStartEventArgs = { name: 'textSearchStart', searchText: searchText, matchCase: isMatchcase };
        this.trigger('textSearchStart', eventArgs);
    }

    /**
     * @param {string} searchText - Gets the search text values
     * @param {boolean} isMatchcase - Gets whether the match case is true or not
     * @private
     * @returns {void}
     */
    public fireTextSearchComplete(searchText: string, isMatchcase: boolean): void {
        const eventArgs: TextSearchCompleteEventArgs = { name: 'textSearchComplete', searchText: searchText, matchCase: isMatchcase };
        this.trigger('textSearchComplete', eventArgs);
    }

    /**
     * @param {string} searchText - Gets the search text values
     * @param {boolean} isMatchcase - Gets whether the match case is true or not
     * @param {RectangleBoundsModel} bounds - Gets the bounds values
     * @param {number} pageNumber - Gets the page number value
     * @private
     * @returns {void}
     */
    public fireTextSearchHighlight(searchText: string, isMatchcase: boolean, bounds: RectangleBoundsModel, pageNumber: number): void {
        const eventArgs: TextSearchHighlightEventArgs = { name: 'textSearchHighlight', searchText: searchText, matchCase: isMatchcase, bounds: bounds, pageNumber: pageNumber };
        this.trigger('textSearchHighlight', eventArgs);
    }

    /**
     * @param  {string} id - Gets the id value
     * @private
     * @returns {void}
     */
    public firecustomContextMenuSelect(id: string): void{
        const eventArgs: CustomContextMenuSelectEventArgs = { id: id};
        this.trigger('customContextMenuSelect', eventArgs);
    }

    /**
     * @param  {string[]} ids - Gets the id value
     * @private
     * @returns {void}
     */
    public firecustomContextMenuBeforeOpen(ids: string[]): void{
        const eventArgs: CustomContextMenuBeforeOpenEventArgs = { ids: ids};
        this.trigger('customContextMenuBeforeOpen', eventArgs);
    }

    /**
     * @param {KeyboardCommandModel} gesture - Gets the keyboard command value
     * @private
     * @returns {void}
     */
    public fireKeyboardCustomCommands(gesture: KeyboardCommandModel): void {
        const eventArgs: KeyboardCustomCommandsEventArgs = {keyboardCommand: gesture };
        this.trigger('keyboardCustomCommands', eventArgs);
    }

    /**
     * Triggers the Signature or Initial dialog event.
     *
     * @param {string} eventName - Specifies the Signature or Initial dialog event name.
     * @param {SignatureDialogEventArgs} eventArgs - Specifies the Signature or Initial dialog event arguments.
     * @private
     * @returns {boolean} - Returns false when the event is cancelled; otherwise, true.
     */
    public fireSignatureDialogEvent(eventName: string, eventArgs: SignatureDialogEventArgs): boolean {
        this.trigger(eventName, eventArgs);
        return !eventArgs.cancel;
    }
    /**
     * Triggers the Signature or Initial dialog tab change event.
     *
     * @param {SignatureDialogTabChangeEventArgs} eventArgs - Specifies the Signature or Initial dialog tab change event arguments.
     * @private
     * @returns {boolean} - Returns false when the tab change is cancelled; otherwise, true.
     */
    public fireSignatureDialogTabChange(eventArgs: SignatureDialogTabChangeEventArgs): boolean {
        this.trigger('signatureDialogTabChange', eventArgs);
        return !eventArgs.cancel;
    }

    /**
     * @param {string} fileName - Gets the name of the file
     * @param {string} downloadData - Gets the downloaded data values
     * @private
     * @returns {boolean} - boolean
     */
    public firePageOrganizerSaveAsEventArgs(fileName: string, downloadData: string): boolean {
        const eventArgs: PageOrganizerSaveAsEventArgs = {fileName: fileName, downloadDocument: downloadData, cancel: false};
        this.trigger('pageOrganizerSaveAs', eventArgs);
        if (eventArgs.cancel) {
            return false;
        } else {
            return true;
        }
    }

    /**
     * @param {string} fileName - Gets the name of the file
     * @param {Uint8Array} downloadData - Gets the downloaded data values
     * @param {string} organizePageActions - Gets the organize page actions as JSON string
     * @private
     * @returns {void}
     */
    public firePageOrganizerSavedEventArgs(fileName: string, downloadData: Uint8Array, organizePageActions?: string): void {
        const eventArgs: PageOrganizerSavedEventArgs = {fileName: fileName, savedDocument: downloadData,
            organizePageActions: organizePageActions};
        this.trigger('pageOrganizerSaved', eventArgs);
        // Trigger the unified documentChanged event for collaboration only if enabled
        if (this.enableCollaborativeEditing) {
            this.trigger('documentChanged', eventArgs);
        }
    }

    /**
     * @param {number} previousZoom Gets the previous image zoom value
     * @param {number} currentZoom Gets the current image zoom value
     * @private
     * @returns {void}
     */
    public firePageOrganizerZoomChanged(previousZoom: number, currentZoom: number): void {
        const eventArgs: PageOrganizerZoomChangedEventArgs = {previousZoom: previousZoom, currentZoom: currentZoom };
        this.trigger('pageOrganizerZoomChanged', eventArgs);
    }

    /**
     * @param {DOMRect} bounds - Gets the bounds values
     * @param {string} commonStyle - Gets the common style value
     * @param {HTMLElement} cavas - Gets the canvas value
     * @param {number} index - Gets the index values
     * @private
     * @returns {void}
     */
    public renderAdornerLayer(bounds: DOMRect, commonStyle: string, cavas: HTMLElement, index: number): void {
        renderAdornerLayer(bounds, commonStyle, cavas, index, this);
    }

    /**
     * @param {number} index - Gets the index value
     * @param {AnnotationSelectorSettingsModel} currentSelector - Gets the current selector
     * @private
     * @returns {void}
     */
    public renderSelector(index: number, currentSelector?: AnnotationSelectorSettingsModel): void {
        this.drawing.renderSelector(index, currentSelector);
    }

    /**
     * @param {string[]} objArray - Gets the object array values
     * @param {AnnotationSelectorSettingsModel} currentSelector - Gets the current selector
     * @param {boolean} multipleSelection - Checks whether the multiple selection is true or not
     * @param {boolean} preventUpdate - Checks whether the prevent update is true or not
     * @private
     * @returns {void}
     */
    public select(objArray: string[], currentSelector?: AnnotationSelectorSettingsModel,
                  multipleSelection?: boolean, preventUpdate?: boolean): void {
        const allowServerDataBind: boolean = this.allowServerDataBinding;
        this.enableServerDataBinding(false);
        if (this.annotationModule) {
            const module: TextMarkupAnnotation = this.annotationModule.textMarkupAnnotationModule;
            const annotationSelect: number = module && module.selectTextMarkupCurrentPage;
            const annotation: PdfAnnotationBaseModel = this.selectedItems.annotations[0];
            if (annotationSelect) {
                const currentAnnot: any = this.annotationModule.textMarkupAnnotationModule.currentTextMarkupAnnotation;
                this.annotationModule.textMarkupAnnotationModule.clearCurrentAnnotationSelection(annotationSelect, true);
                this.fireAnnotationUnSelect(currentAnnot.annotName, currentAnnot.pageNumber, currentAnnot);
            }
            if (!multipleSelection) {
                if (this.viewerBase.activeElements && this.viewerBase.activeElements.activePageID >= 0) {
                    if (!this.viewerBase.isNewStamp && annotation && annotation.shapeAnnotationType !== 'HandWrittenSignature' && annotation.shapeAnnotationType !== 'SignatureText' && annotation.shapeAnnotationType !== 'SignatureImage') {
                        this.fireAnnotationUnSelect(annotation.annotName, annotation.pageIndex, annotation);
                    }
                }
            }
        }
        if (this.viewerBase.signatureModule && this.selectedItems.annotations && !isNullOrUndefined(this.selectedItems.annotations[0])) {
            const annotation : PdfAnnotationBaseModel = this.selectedItems.annotations[0];
            if (!multipleSelection) {
                const selectorModel : SelectorModel = this.selectedItems;
                if (selectorModel.annotations.length) {
                    for (let j : number = 0; j < selectorModel.annotations.length; j++) {
                        const node : PdfAnnotationBaseModel = selectorModel.annotations[parseInt(j.toString(), 10)];
                        if (this.viewerBase.activeElements && this.viewerBase.activeElements.activePageID >= 0) {
                            if (!this.viewerBase.isNewSignatureAdded && (annotation.shapeAnnotationType === 'HandWrittenSignature' || annotation.shapeAnnotationType === 'SignatureText' || annotation.shapeAnnotationType === 'SignatureImage')) {
                                this.annotationModule.unselectSignature(node.signatureName, node.pageIndex, node);
                            }
                        }
                    }
                }
            }
        }
        if (this.formDesignerModule) {
            const formField: PdfFormFieldBaseModel = this.selectedItems.formFields[0];
            if (formField) {
                if (this.formDesignerModule && formField && formField.formFieldAnnotationType) {
                    const field: IFormField = {
                        name: formField.name, id: formField.id, value: formField.value,
                        fontFamily: formField.fontFamily, fontSize: formField.fontSize, fontStyle: formField.fontStyle,
                        color: (formField as PdfFormFieldBaseModel).color,
                        backgroundColor: (formField as PdfFormFieldBaseModel).backgroundColor as RGBA,
                        borderColor: (formField as PdfFormFieldBaseModel).borderColor as RGBA,
                        thickness: (formField as PdfFormFieldBaseModel).thickness,
                        alignment: (formField as PdfFormFieldBaseModel).alignment, isReadonly: formField.isReadonly,
                        visibility: formField.visibility,
                        maxLength: formField.maxLength, isRequired: formField.isRequired,
                        isPrint: formField.isPrint, rotation: formField.rotateAngle, tooltip: formField.tooltip,
                        options: formField.options,
                        isChecked: formField.isChecked, isSelected: formField.isSelected
                    };
                    this.fireFormFieldUnselectEvent('formFieldUnselect', field, formField.pageIndex);
                }
            }
        }
        // eslint-disable-next-line
        const proxy: PdfViewer = this;
        this.viewerBase.renderedPagesList.forEach(function (item: number): void {
            proxy.clearSelection(item);
        });
        this.drawing.select(objArray, currentSelector, multipleSelection, preventUpdate);
        this.enableServerDataBinding(allowServerDataBind, true);
    }

    /**
     * @param {number} pageId - Gets the page id value
     * @private
     * @returns {ZOrderPageTable} - return
     */
    public getPageTable(pageId: number): ZOrderPageTable {
        return this.drawing.getPageTable(pageId);
    }

    /**
     * @param {number} diffX - Gets the diffX value
     * @param {number} diffY - Gets the diffY value
     * @param {number} pageIndex - Gets the page index value
     * @param {AnnotationSelectorSettingsModel} currentSelector - Gets the current selector
     * @param {PdfAnnotationBaseModel} helper - Gets the helper value
     * @private
     * @returns {boolean} - returns boolean
     */
    public dragSelectedObjects(diffX: number, diffY: number, pageIndex: number,
                               currentSelector?: AnnotationSelectorSettingsModel, helper?: PdfAnnotationBaseModel): boolean {
        return this.drawing.dragSelectedObjects(diffX, diffY, pageIndex, currentSelector, helper);
    }

    /**
     * @param {number} sx - Gets the sx value
     * @param {number} sy - Gets the sy value
     * @param {PointModel} pivot - Gets the pivot value
     * @private
     * @returns {boolean} - return boolean
     */
    public scaleSelectedItems(sx: number, sy: number, pivot: PointModel): boolean {
        if (this.readOnlySettings && this.readOnlySettings.formFields && this.selectedItems.formFields &&
            this.selectedItems.formFields.length > 0) {
            return false;
        }
        return this.drawing.scaleSelectedItems(sx, sy, pivot);
    }

    /**
     * @param {string} endPoint - Gets the end point value
     * @param {IElement} obj - Gets the object value
     * @param {PointModel} point - Gets the point value
     * @param {PointModel} segment - Gets the segment
     * @param {IElement} target - Gets the target value
     * @param {string} targetPortId - Gets the target port id value
     * @param {AnnotationSelectorSettingsModel} currentSelector - Gets the current selector
     * @private
     * @returns {boolean} -returns boolean value
     */
    public dragConnectorEnds(endPoint: string, obj: IElement, point: PointModel,
                             segment: PointModel, target?: IElement, targetPortId?: string,
                             currentSelector?: AnnotationSelectorSettingsModel): boolean {
        return this.drawing.dragConnectorEnds(endPoint, obj, point, segment, target, null, currentSelector);
    }

    /**
     * @param {number} pageId - Gets the page id value
     * @private
     * @returns {void}
     */
    public clearSelection(pageId: number): void {
        const allowServerDataBind: boolean = this.allowServerDataBinding;
        this.enableServerDataBinding(false);
        const selectormodel: SelectorModel = this.selectedItems;
        const node: PdfAnnotationBaseModel | PdfFormFieldBaseModel = selectormodel.annotations.length > 0 ?
            this.selectedItems.annotations[0] : this.selectedItems.formFields[0];
        if (selectormodel.annotations.length > 0) {
            selectormodel.offsetX = 0;
            selectormodel.offsetY = 0;
            selectormodel.width = 0;
            selectormodel.height = 0;
            selectormodel.rotateAngle = 0;
            selectormodel.annotations = [];
            selectormodel.wrapper = null;
        } else if (selectormodel.formFields.length > 0) {
            selectormodel.offsetX = 0;
            selectormodel.offsetY = 0;
            selectormodel.width = 0;
            selectormodel.height = 0;
            selectormodel.rotateAngle = 0;
            selectormodel.formFields = [];
            selectormodel.wrapper = null;
        }
        this.drawing.clearSelectorLayer(pageId);
        this.viewerBase.isAnnotationSelect = false;
        this.viewerBase.isFormFieldSelect = false;
        if (this.annotationModule){
            const module: TextMarkupAnnotation = this.annotationModule.textMarkupAnnotationModule;
            if (module) {
                const annotationSelect: number = module.selectTextMarkupCurrentPage;
                this.annotationModule.textMarkupAnnotationModule.clearCurrentSelectedAnnotation();
                this.annotationModule.textMarkupAnnotationModule.clearCurrentAnnotationSelection(annotationSelect);
            }
        }
        this.enableServerDataBinding(allowServerDataBind, true);
    }

    /**
     * Get page number from the user coordinates x and y.
     *
     * @param {Point} clientPoint - The user will provide a x, y coordinates.
     * @returns {number} - number
     */
    public getPageNumberFromClientPoint(clientPoint: Point): number {
        const pageNumber: number = this.viewerBase.getPageNumberFromClientPoint(clientPoint);
        return pageNumber;
    }

    /**
     * Convert user coordinates to the PDF page coordinates.
     *
     * @param {Point} clientPoint - The user should provide a x, y coordinates.
     * @param {number} pageNumber - We need to pass pageNumber.
     * @returns {Point} - point
     */
    public convertClientPointToPagePoint(clientPoint: Point, pageNumber: number): Point {
        const pagePoint: Point = this.viewerBase.convertClientPointToPagePoint(clientPoint, pageNumber);
        return pagePoint;
    }

    /**
     * Convert page coordinates to the user coordinates.
     *
     * @param {Point} pagePoint - The user should provide a page x, y coordinates.
     * @param {number} pageNumber - We need to pass pageNumber.
     * @returns {Point} - point
     */
    public convertPagePointToClientPoint(pagePoint: Point, pageNumber: number): Point {
        const clientPoint: Point = this.viewerBase.convertPagePointToClientPoint(pagePoint, pageNumber);
        return clientPoint;
    }

    /**
     * Convert page coordinates to the scrolling coordinates.
     *
     * @param {Point} pagePoint - The user should provide a page x, y coordinates.
     * @param {number} pageNumber - We need to pass pageNumber.
     * @returns {Point} - point
     */
    public convertPagePointToScrollingPoint(pagePoint: Point, pageNumber: number): Point {
        const scrollingPoint: Point = this.viewerBase.convertPagePointToScrollingPoint(pagePoint, pageNumber);
        return scrollingPoint;
    }

    /**
     * Brings the given rectangular region to view and zooms in the document to fit the region in client area (view port).
     *
     * @param {Rect} rectangle - Specifies the region in client coordinates that is to be brought to view.
     * @returns {void}
     */
    public zoomToRect(rectangle: Rect) : void {
        this.magnificationModule.zoomToRect(rectangle);
    }

    /**
     * @param {PdfAnnotationBase} obj - It describes about the object
     * @private
     * @returns {PdfAnnotationBaseModel} - Pdf annotation base model
     */
    public add(obj: PdfAnnotationBase): PdfAnnotationBaseModel {
        return this.drawing.add(obj);
    }

    /**
     * @param {PdfAnnotationBaseModel} obj - It describes about the object
     * @private
     * @returns {void}
     */
    public remove(obj: PdfAnnotationBaseModel): void {
        return this.drawing.remove(obj);
    }

    /**
     * @private
     * @returns {Object} - returns object
     */
    public copy(): Object {
        if (this.annotation)
        {this.annotation.isShapeCopied = true; }
        else if (this.formDesigner && this.designerMode)
        {this.formDesigner.isShapeCopied = true; }
        return this.drawing.copy();
    }

    /**
     * @param {number} angle - It describes about the angle value
     * @param {AnnotationSelectorSettingsModel} currentSelector  - It describes about the current selector
     * @private
     * @returns {boolean} - returns boolean value
     */
    public rotate(angle: number, currentSelector?: AnnotationSelectorSettingsModel): boolean {
        if (this.readOnlySettings && this.readOnlySettings.annotations && this.selectedItems.annotations &&
            this.selectedItems.annotations.length > 0) {
            return false;
        }
        if (this.readOnlySettings && this.readOnlySettings.formFields && this.selectedItems.formFields &&
            this.selectedItems.formFields.length > 0) {
            return false;
        }
        return this.drawing.rotate(this.selectedItems, angle, null, currentSelector);
    }

    /**
     * @param {PdfAnnotationBaseModel[]} obj - It describes about the object
     * @private
     * @returns {void}
     */
    public paste(obj?: PdfAnnotationBaseModel[]): void {
        if (this.readOnlySettings && this.readOnlySettings.annotations && this.annotation && this.annotation.isShapeCopied &&
            !(this.formDesigner && this.formDesigner.isShapeCopied && this.designerMode &&
                this.selectedItems.formFields && this.selectedItems.formFields.length > 0)) {
            return;
        }
        if (this.readOnlySettings && this.readOnlySettings.formFields && this.formDesigner && this.formDesigner.isShapeCopied) {
            return;
        }
        let index: number;
        if (this.viewerBase.activeElements.activePageID) {
            index = this.viewerBase.activeElements.activePageID;
        }
        return this.drawing.paste(obj, index || 0);
    }

    /**
     * @private
     * @returns {void}
     */
    public refresh(): void {
        if (!this.isViewerRefresh) {
            return;
        }
        this.isViewerRefresh = false;
        for (let i: number = 0; i < this.annotationObjects.length; i++) {
            if (this.zIndexTable.length !== undefined) {
                const notFound: boolean = true;
                for (let i: number = 0; i < this.zIndexTable.length; i++) {
                    const objects: (PdfAnnotationBaseModel)[] = this.zIndexTable[parseInt(i.toString(), 10)].objects;
                    for (let j: number = 0; j < objects.length; j++) {
                        objects.splice(j, 1);
                    }
                    delete this.zIndexTable[parseInt(i.toString(), 10)];
                }
                if (this.annotationObjects[parseInt(i.toString(), 10)]) {
                    delete this.annotationObjects[parseInt(i.toString(), 10)];
                }
                if (this.selectedItems.annotations && this.selectedItems.annotations[parseInt(i.toString(), 10)]) {
                    delete this.selectedItems.annotations[parseInt(i.toString(), 10)];
                }
                this.zIndexTable = [];
                this.renderDrawing();
            }
            if (this.annotationObjects && this.annotationObjects.length !== 0) {
                this.annotationObjects.length = 0;
                this.selectedItems.annotations.length = 0;
            }
        }
    }

    /**
     * @private
     * @returns {void}
     */
    public cut(): void {
        if (this.readOnlySettings && this.readOnlySettings.annotations && this.annotation) {
            return;
        }
        if (this.readOnlySettings && this.readOnlySettings.formFields && this.formDesigner && this.designerMode &&
            this.selectedItems.formFields && this.selectedItems.formFields.length > 0) {
            return;
        }
        let index: number;
        if (this.viewerBase.activeElements.activePageID) {
            index = this.viewerBase.activeElements.activePageID;
        }
        if (this.annotation)
        {this.annotation.isShapeCopied = true; }
        else if (this.formDesigner && this.designerMode)
        {this.formDesigner.isShapeCopied = true; }
        return this.drawing.cut(index || 0);
    }

    /**
     * @param {PdfAnnotationBaseModel} actualObject - It describes about the actual object value
     * @param {PdfAnnotationBaseModel} node - It describes about the node value
     * @param {boolean} isNeedToRender - It describes about the isNeedToRender value
     * @private
     * @returns {void}
     */
    public nodePropertyChange(
        actualObject: PdfAnnotationBaseModel, node: PdfAnnotationBaseModel, isNeedToRender?: boolean): void {
        this.drawing.nodePropertyChange(actualObject, node, isNeedToRender);
    }

    /**
     * enableServerDataBinding method
     *
     * @returns { void }  enableServerDataBinding method.
     * @param {boolean} enable - provide the node value.
     * @param {boolean} clearBulkChanges - checks whether the clear bulk changes true or not
     * @private
     */
    public enableServerDataBinding(enable: boolean, clearBulkChanges: boolean = false): void {
        if (isBlazor()) {
            this.allowServerDataBinding = enable;
            if (clearBulkChanges) {
                this.bulkChanges = {};
            }
        }
    }

    /**
     * @param {number} tx - It describes about the tx value
     * @param {number} ty - It describes about the ty value
     * @param {number} pageIndex - It describes about the page index value
     * @param {Rect} nodeBounds - It describes about the node bounds value
     * @param {boolean} isStamp - It describes about the isStamp value
     * @param {boolean} isSkip - It describes about the isSkip value
     * @private
     * @returns {boolean} - boolean
     */
    public checkBoundaryConstraints(tx: number, ty: number, pageIndex: number,
                                    nodeBounds?: Rect, isStamp?: boolean, isSkip?: boolean): boolean {
        return this.drawing.checkBoundaryConstraints(tx, ty, pageIndex, nodeBounds, isStamp, isSkip);
    }

    /**
     * Adds a custom menu item to the existing menu, with optional configurations.
     *
     * @param {MenuItemModel[]} menuItems - The custom menu item to be added.
     * @param {boolean} disableDefaultItems - Optional. When set to true, this parameter disables the inclusion of default items in the menu. Defaults to false, meaning default items will be included.
     * @param {boolean} appendToEnd - Optional. When set to true, the custom menu item will be added at the bottom of the existing menu list. If false or not provided, the item will be added at the default position.
     * @returns {void}
     */
    public addCustomMenu(menuItems: MenuItemModel[], disableDefaultItems?: boolean, appendToEnd?: boolean): void  {
        if (!isNullOrUndefined(menuItems)){
            this.customContextMenuItems.push(...menuItems);
            this.showCustomContextMenuBottom = appendToEnd;
        }
        this.disableDefaultContextMenu = disableDefaultItems;
    }

    /**
     * Extracts and combines specific pages from the PDF viewer.
     *
     * @param {string} value - Specifies which pages to extract from the document.
     * @returns {Uint8Array} - A byte array representing the extracted pages as a new PDF document.
     *
     * **Remarks:**
     * The Extract Pages API will be available only when the PDF Viewer is operating in Standalone Mode.
     * This method allows selective extraction and combination of pages from a loaded PDF document.
     * The `value` parameter should follow a format that supports individual pages and ranges.
     * For example, passing "1,3,5-7" will extract page 1, page 3, and pages 5 through 7.
     */
    public extractPages(value: string): Uint8Array {
        if (!isNullOrUndefined(this.serviceUrl) && this.serviceUrl !== '') {
            console.warn('extractPages is supported only in client-side rendering.');
            return new Uint8Array(0);
        }
        if (!this.isValidPageRangeFormat(value)) {
            console.error(`Invalid page range format: "${value}". Expected format like "1,3,5-7".`);
            return new Uint8Array(0);
        }
        try {
            return this.extractpagesFromPDF(value);
        } catch (error) {
            console.error(`Error extracting pages for range "${value}":`, error.message);
            return new Uint8Array(0);
        }
    }

    private isValidPageRangeFormat(value: string): boolean {
        return value.split(',').every((part: string) => {
            const trimmed: string = part.trim();
            const [start, end]: string[] = trimmed.split('-');
            const isNumber: (val: string) => boolean = (val: string): boolean =>
                !isNaN(Number(val)) && Number.isInteger(Number(val));
            if (!isNumber(start)) { return false; }
            if (end !== undefined && !isNumber(end)) { return false; }
            return true;
        });

    }

    private extractpagesFromPDF(value: string): Uint8Array {
        if (this.viewerBase.extractAction && this.pageOrganizerModule) {
            this.pageOrganizer.updateOrganizePageActions();
            const pages: OrganizeDetails[] = this.pageOrganizer.organizePagesCollection;
            // Extract currentPageIndex for items where isImportedDoc is true
            const importedPageIndexes: number[] = pages.filter((page: OrganizeDetails): boolean => page.isImportedDoc === true)
                .map((page: OrganizeDetails): number => page.currentPageIndex + 1);
            if (importedPageIndexes.length > 0) {
                const imports: { page: number; count: number }[] = [];
                // Ensure processing in ascending page order for deterministic shifts
                importedPageIndexes.sort((a: number, b: number): number => a - b).forEach((index: number): void => {
                    const pageData: OrganizeDetails = pages.find((p: OrganizeDetails): boolean => p.currentPageIndex + 1 === index);
                    if (pageData && pageData.documentData) {
                        const documentData: Uint8Array = this.viewerBase.convertBase64(pageData.documentData);
                        const document: PdfDocument = new PdfDocument(documentData, pageData.password);
                        imports.push({ page: index, count: document.pageCount });
                        document.destroy();
                    }
                });
                if (imports.length) {
                    value = this.updateValueString(value, imports);
                    const elementID: string = this.element.id;
                    const isSeparateChecked: boolean = document.getElementById(elementID + '_extract_separate') ?
                        (document.getElementById(elementID + '_extract_separate') as HTMLInputElement).checked : false;
                    const isDeleteChecked: boolean = document.getElementById(elementID + '_extract_delete') ?
                        (document.getElementById(elementID + '_extract_delete') as HTMLInputElement).checked : false;
                    if (isSeparateChecked && isDeleteChecked) {
                        const previousValue: string = (this.pageOrganizer.deleteExtractValue || '').trim();
                        this.pageOrganizer.deleteExtractValue = !isNullOrUndefined(previousValue) && previousValue !== '' ?
                            `${previousValue}, ${value}` : value;
                    }
                    else {
                        this.pageOrganizer.deleteExtractValue = value;
                    }
                }
            }
        }
        this.viewerBase.currentDocumentByteArray = this.viewerBase.saveDocument();
        return this.importPagesFromRange(value, this.viewerBase.currentDocumentByteArray);
    }

    private updateValueString(value: string, imports: { page: number; count: number }[]): string {
        // Prepare sorted imports and their deltas
        const items: {page: number; delta: number; }[] = (imports || [])
            .filter((i: { page: number; count: number }): boolean =>
                typeof i.page === 'number' && typeof i.count === 'number' && i.count >= 1)
            .map((i: { page: number; count: number }): { page: number; delta: number } =>
                ({ page: i.page, delta: Math.max(0, i.count - 1) }))
            .sort((a: { page: number; delta: number }, b: { page: number; delta: number }): number => a.page - b.page);
        const prefixDelta: (n: number) => number = (n: number): number =>
            items.reduce((s: number, it: { page: number; delta: number }): number => s + (it.page < n ? it.delta : 0), 0);
        const inRangeDelta: (s: number, e: number) => number = (s: number, e: number): number =>
            items.reduce((t: number, it: { page: number; delta: number }): number =>
                t + (it.page >= s && it.page <= e ? it.delta : 0), 0
            );
        const deltaAt: (n: number) => number | undefined = (n: number): number | undefined => {
            const hit: { page: number; delta: number } | undefined = items.find(
                (it: { page: number; delta: number }): boolean => it.page === n
            );
            return hit ? hit.delta : undefined;
        };
        const parts: string[] = value
            .split(',')
            .map((p: string): string => p.trim())
            .filter((p: string): boolean => p.length > 0);
        const updatedParts: string[] = [];
        for (const part of parts) {
            if (part.includes('-')) {
                let [start, end]: number[] = part
                    .split('-')
                    .map((n: string): number => Number(n));
                if (isNaN(start) || isNaN(end)) { continue; }
                if (start > end) { const t: number = start; start = end; end = t; }
                const pre: number = prefixDelta(start);
                const mid: number = inRangeDelta(start, end);
                const shiftedStart: number = start + pre;
                const shiftedEnd: number = end + pre + mid;
                updatedParts.push(`${shiftedStart}-${shiftedEnd}`);
            } else {
                const num: number = Number(part);
                if (isNaN(num)) { continue; }
                const pre: number = prefixDelta(num);
                const shifted: number = num + pre;
                const d: number = deltaAt(num);
                if (d && d > 0) {
                    updatedParts.push(`${shifted}-${shifted + d}`);
                } else {
                    updatedParts.push(`${shifted}`);
                }
            }
        }
        return updatedParts.join(', ');
    }

    /**
     * @private
     * @param {string} rangeString - Specifies which pages to extract from the document.
     * @param {Uint8Array} sourceBytes - The byte array of the saved PDF document.
     * @param {boolean} deleteExtract - It's describes whether to delete the extracted pages from the source document.
     * @returns {Uint8Array} - A byte array representing the extracted pages as a new PDF document.
     */
    public importPagesFromRange(
        rangeString: string,
        sourceBytes: Uint8Array,
        deleteExtract?: boolean
    ): Uint8Array {
        if (isNullOrUndefined(sourceBytes)) {
            return new Uint8Array(0);
        }
        const sourceDocument: PdfDocument = new PdfDocument(sourceBytes, this.pdfRendererModule.password);
        let targetDocument: PdfDocument | undefined;
        try {
            const pageCount: number = sourceDocument.pageCount;
            if (pageCount === 0) { return new Uint8Array(0); }
            const ranges: Array<[number, number]> = this.normalizeAndMergeRanges1Based(rangeString, pageCount);
            if (ranges.length === 0) {
                console.error(`No valid pages found in range "${rangeString}".`);
                return new Uint8Array(0);
            }
            if (!deleteExtract) {
                targetDocument = new PdfDocument();
                const options: PdfPageImportOptions = new PdfPageImportOptions();
                options.groupFormFields = true;
                options.optimizeResources = true;
                for (const [startZero, endZero] of ranges) {
                    targetDocument.importPageRange(sourceDocument, startZero, endZero, options);
                }
                return targetDocument.save();
            }
            // If deleteExtract is true
            const pagesToRemove: Set<number> = new Set();
            for (const [startZero, endZero] of ranges) {
                for (let i: number = startZero; i <= endZero; i++) {
                    pagesToRemove.add(i);
                }
            }
            const sortedPages: number[] = Array.from(pagesToRemove).sort((a: number, b: number): number => b - a);
            for (const pageIndex of sortedPages) {
                sourceDocument.removePage(pageIndex);
            }
            return sourceDocument.save();
        } finally {
            try { sourceDocument.destroy(); }
            catch {
                // intentionally empty
            }
            try { targetDocument.destroy(); }
            catch {
                // intentionally empty
            }
        }
    }

    /**
     * Apply the recorded Organize Pages action log against the currently loaded
     * document and reload the viewer so the new page layout is reflected.
     *
     * @param {string} actions - JSON-string action log recorded by the organizer.
     * @param {boolean} [showPopup=true] - When `true` (the default), a modal
     * confirmation dialog is shown before the actions are applied. The actions
     * are only committed if the user confirms the reload; otherwise the
     * document is left untouched. When `false`, the actions are applied
     * immediately without prompting.
     * @returns {void}
     */
    public applyPageOrganizerActions(actions: string, showPopup: boolean = true): void {
        if (this.pdfRendererModule) {
            this.pdfRendererModule.applyPageOrganizerActions(actions, showPopup);
        }
    }

    private normalizeAndMergeRanges1Based(
        rangeString: string,
        pageCount: number
    ): Array<[number, number]> {
        const maxIndex: number = pageCount - 1;
        const raw: Array<[number, number]> = [];
        if (!rangeString || !rangeString.trim()) {
            console.error('Page range string is empty.');
            return raw;
        }
        for (let token of rangeString.split(',')) {
            token = token.trim();
            if (!token) { continue; }
            const hyphenIdx: number = token.indexOf('-');
            if (hyphenIdx !== -1) {
                const aStr: string = token.slice(0, hyphenIdx).trim();
                const bStr: string = token.slice(hyphenIdx + 1).trim();
                const a: number = parseInt(aStr, 10);
                const b: number = parseInt(bStr, 10);
                if (!Number.isFinite(a) || !Number.isFinite(b)) {
                    console.error(`Invalid range token: "${token}"`);
                    continue;
                }
                const start: number = Math.max(0, Math.min(a, b) - 1);
                const end: number = Math.min(maxIndex, Math.max(a, b) - 1);
                if (start > maxIndex || end < 0) {
                    console.error(`Range "${token}" is out of bounds. Document has only ${pageCount} pages.`);
                    continue;
                }
                if (start <= end) { raw.push([start, end]); }
            } else {
                const p: number = parseInt(token, 10);
                if (!Number.isFinite(p)) {
                    console.error(`Invalid page token: "${token}"`);
                    continue;
                }
                const idx0: number = p - 1;
                if (idx0 >= 0 && idx0 <= maxIndex) {
                    raw.push([idx0, idx0]);
                } else {
                    console.error(`Page number "${p}" is out of bounds. Document has only ${pageCount} pages.`);
                }
            }
        }
        if (raw.length === 0) { return raw; }
        raw.sort((r1: [number, number], r2: [number, number]): number =>
            (r1[0] - r2[0]) || (r1[1] - r2[1])
        );
        const merged: Array<[number, number]> = [];
        let [cs, ce]: [number, number] = raw[0];
        for (let i: number = 1; i < raw.length; i++) {
            // eslint-disable-next-line
            const [s, e]: [number, number] = raw[i];
            if (s <= ce + 1) {
                ce = Math.max(ce, e);
            } else {
                merged.push([cs, ce]);
                [cs, ce] = [s, e];
            }
        }
        merged.push([cs, ce]);
        return merged;
    }

    /**
     * Handles user activity events (join/leave) from the collaboration server.
     * Sets the viewer to collaborative editing mode on first activity.
     *
     * @private
     * @param {string} userDetails - JSON-stringified user object with name, image, and activity ("Joined" or "Left")
     * @returns {void}
     */
    public handleCollaborationUserActivity(userDetails: string): void {
        try {
            if (userDetails) {
                // Parse the JSON string
                const user: CollaborationUser = JSON.parse(userDetails);
                // Validate required fields
                if (!user || !user.activity) {
                    return;
                }
                // Validate activity value
                if (user.activity !== 'joined' && user.activity !== 'left') {
                    return;
                }
                // Enable collaborative editing mode on first activity
                if (!this.isCollaborativeEditing) {
                    this.isCollaborativeEditing = true;
                }
                if (user.activity === 'joined') {
                    const incomingName: string = (user.name || '').toLowerCase();
                    if (!incomingName) {
                        return;
                    }
                    const existingUser: { name: string; image: string; connectionId: string } = this.collaborativeUsers.find(
                        (u: { name: string; image: string; connectionId: string }) =>
                            (u.name || '').toLowerCase() === incomingName);
                    if (!existingUser) {
                        const avatarImage: string = user.image;
                        this.collaborativeUsers.push({ name: user.name, image: avatarImage, connectionId: user.connectionId });
                        this.updateCollaborationUserList();
                    }
                } else if (user.activity === 'left') {
                    let userIndex: number = this.collaborativeUsers.findIndex(
                        (u: { name: string; image: string; connectionId: string }) =>
                            user.connectionId && u.connectionId === user.connectionId);
                    if (userIndex === -1 && user.name) {
                        const leavingName: string = (user.name || '').toLowerCase();
                        userIndex = this.collaborativeUsers.findIndex(
                            (u: { name: string; image: string; connectionId: string }) =>
                                (u.name || '').toLowerCase() === leavingName);
                    }
                    if (userIndex !== -1) {
                        this.collaborativeUsers.splice(userIndex, 1);
                        this.updateCollaborationUserList();
                    }
                }
            }
        } catch (error) {
            // Silently ignore JSON parse errors and other exceptions
            console.error('[Collab] Error processing user activity:', error);
        }
    }
    /**
     * Internal method to update toolbar avatar display after user list changes.
     * Shows the CollaborativeUsers toolbar item if in collaborative editing mode.
     * @returns {void}
     */
    private updateCollaborationUserList(): void {
        if (this.toolbar) {
            // Show the CollaborativeUsers toolbar item on first activity
            if (this.isCollaborativeEditing) {
                this.toolbar.showCollaborativeUsersToolbar();
            }
            // Refresh avatars based on device type
            if (Browser.isDevice) {
                this.toolbar.refreshMobileCollaborativeAvatars();
            } else {
                this.toolbar.refreshToolbarAvatars();
            }
        }
    }
}
