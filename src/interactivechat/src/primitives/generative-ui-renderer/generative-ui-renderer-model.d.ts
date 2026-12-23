import { NotifyPropertyChanges, INotifyPropertyChanged, Property, Event, EmitType, Complex, ChildProperty } from '@syncfusion/ej2-base';import { EventHandler, getUniqueID } from '@syncfusion/ej2-base';import { Button } from '@syncfusion/ej2-buttons';import { Skeleton } from '@syncfusion/ej2-notifications';import { PrimitiveBase, PrimitiveTemplateContext } from '../common/base';import { RedactionSettings, redactValue } from '../common/redact';import { el, setTokens } from '../common/dom';import { renderIcon } from '../common/icons';import { GenerativeUIFormat, GenerativeUIValidationMode, GenerativeUIRenderState, GenerativeUIPatchOperation } from './core';import { GenerativeUIA2uiError, GenerativeUIA2uiState, GenerativeUIElement, GenerativeUIIssue, GenerativeUIPolicy } from './core';import { GenerativeUIPropSchema, GenerativeUITree, a2uiToTree, applyPatchOps, detectFormat } from './core';import { isComponentName, normalize, parsePayload, reduceA2ui, resolveBindings, validateProps } from './core';import { resolveLimits, resolvePointer, resolveRenderState, setPointer } from './core';import { A2UI_VERSION, a2uiErrorFor, evalCall, expandTemplates, fromA2ui } from './core';import { APP_CATALOG_ID, CatalogRegistry, GenerativeUICatalog, GenerativeUICatalogComponent, GenerativeUICatalogContext } from './catalog';import { GenerativeUICatalogFunction, GenerativeUICatalogHandle, GenerativeUICatalogInfo, GenerativeUIResolved, normalizeVersion } from './catalog';
import {GenerativeUIActionEventArgs,GenerativeUIDataChangeEventArgs,GenerativeUIValidationEventArgs,GenerativeUIRenderStateEventArgs,GenerativeUINodeErrorEventArgs,GenerativeUIRetryEventArgs} from "./generative-ui-renderer";
import {PrimitiveBaseModel} from "../common/base-model";

/**
 * Interface for a class GenerativeUILimits
 */
export interface GenerativeUILimitsModel {

    /**
     * The longest accepted string payload, in UTF-16 code units.
     *
     * @default 262144
     */
    maxPayloadBytes?: number;

    /**
     * The most elements a payload may have, including template expansions.
     *
     * @default 500
     */
    maxNodes?: number;

    /**
     * The deepest nesting.
     *
     * @default 16
     */
    maxDepth?: number;

    /**
     * The most children of one node.
     *
     * @default 100
     */
    maxChildren?: number;

    /**
     * The longest string value; a longer string is cut with an ellipsis.
     *
     * @default 4000
     */
    maxStringLength?: number;

}

/**
 * Interface for a class GenerativeUIRendererPrimitive
 */
export interface GenerativeUIRendererPrimitiveModel extends PrimitiveBaseModel{

    /**
     * The payload: an element tree, an A2UI message or message array (v1.0 or v0.9.1), or the JSON text of either.
     *
     * @default null
     */
    payload?: object | object[] | string;

    /**
     * The payload format. `Auto` detects it.
     *
     * @isenumeration true
     * @default 'Auto'
     * @asptype GenerativeUIFormat
     */
    format?: GenerativeUIFormat;

    /**
     * The data model. Bound props read from it; it wins over the payload's own `data`.
     *
     * @default null
     */
    data?: object;

    /**
     * Whether more patches are coming. Pending children render skeletons while it is `true`.
     *
     * @default false
     */
    streaming?: boolean;

    /**
     * An application-level failure, such as a broken stream. A value puts the control in the `Error` state.
     *
     * @default ''
     */
    errorText?: string;

    /**
     * The A2UI surface id this control renders. Empty accepts the first surface seen.
     *
     * @default ''
     */
    a2uiSurfaceId?: string;

    /**
     * The accepted A2UI catalog ids. An empty list accepts every registered catalog.
     *
     * @default []
     */
    a2uiCatalogIds?: string[];

    /**
     * The accepted A2UI protocol versions: `'0.9.1'` and `'1.0'`.
     *
     * @default ['0.9.1', '1.0']
     */
    a2uiVersions?: string[];

    /**
     * The action names that may be wired. By default no action is wired.
     *
     * @default []
     */
    allowedActions?: string[];

    /**
     * `Lenient` keeps the rest of the surface when a node fails; `Strict` rejects the whole payload on any error.
     *
     * @isenumeration true
     * @default 'Lenient'
     * @asptype GenerativeUIValidationMode
     */
    validationMode?: GenerativeUIValidationMode;

    /**
     * The limits applied to a payload.
     *
     * @default {}
     */
    limits?: GenerativeUILimitsModel;

    /**
     * Whether a `url` prop may be a raster `data:image` URL.
     *
     * @default false
     */
    allowDataImageUrls?: boolean;

    /**
     * Redaction applied to data handed to templates and events.
     *
     * @default null
     */
    redactionSettings?: RedactionSettings;

    /**
     * The accessible name of the region. Empty uses the localized "Generated content".
     *
     * @default ''
     */
    title?: string;

    /**
     * Whether the Invalid panel lists the issues.
     *
     * @default true
     */
    showIssueDetails?: boolean;

    /**
     * Whether the Error panel has a Retry button.
     *
     * @default true
     */
    showRetry?: boolean;

    /**
     * CSS classes of an icon font for the error icon. Empty uses the built-in SVG.
     *
     * @default ''
     */
    errorIconCss?: string;

    /**
     * CSS classes of an icon font for the warning icon. Empty uses the built-in SVG.
     *
     * @default ''
     */
    warningIconCss?: string;

    /**
     * CSS classes of an icon font for the Retry icon. Empty uses the built-in SVG.
     *
     * @default ''
     */
    retryIconCss?: string;

    /**
     * A template for the Empty panel.
     *
     * @default null
     * @aspType string
     */
    emptyTemplate?: string | Function;

    /**
     * A template for the Loading panel.
     *
     * @default null
     * @aspType string
     */
    loadingTemplate?: string | Function;

    /**
     * A template for the Error panel.
     *
     * @default null
     * @aspType string
     */
    errorTemplate?: string | Function;

    /**
     * A template for the Invalid panel.
     *
     * @default null
     * @aspType string
     */
    invalidTemplate?: string | Function;

    /**
     * A template for an unsupported component.
     *
     * @default null
     * @aspType string
     */
    unsupportedTemplate?: string | Function;

    /**
     * A template for a node that could not be displayed.
     *
     * @default null
     * @aspType string
     */
    nodeErrorTemplate?: string | Function;

    /**
     * Raised once the control is created.
     *
     * @event created
     */
    created?: EmitType<Object>;

    /**
     * Raised when a wired trigger fires. Cancelable.
     *
     * @event action
     */
    action?: EmitType<GenerativeUIActionEventArgs>;

    /**
     * Raised before an input writes to the data model. Cancelable.
     *
     * @event dataChange
     */
    dataChange?: EmitType<GenerativeUIDataChangeEventArgs>;

    /**
     * Raised when a payload has been validated.
     *
     * @event validationComplete
     */
    validationComplete?: EmitType<GenerativeUIValidationEventArgs>;

    /**
     * Raised after the render state changes.
     *
     * @event renderStateChange
     */
    renderStateChange?: EmitType<GenerativeUIRenderStateEventArgs>;

    /**
     * Raised when a node renderer throws or returns something that is not an element.
     *
     * @event nodeError
     */
    nodeError?: EmitType<GenerativeUINodeErrorEventArgs>;

    /**
     * Raised when Retry is clicked in the Error panel. Cancelable. The control never changes a property itself.
     *
     * @event retry
     */
    retry?: EmitType<GenerativeUIRetryEventArgs>;

}