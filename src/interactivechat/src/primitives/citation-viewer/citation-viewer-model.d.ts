import { NotifyPropertyChanges, INotifyPropertyChanged, Property, Event, EmitType, Complex, Collection, ChildProperty } from '@syncfusion/ej2-base';import { EventHandler, getUniqueID } from '@syncfusion/ej2-base';import { Button } from '@syncfusion/ej2-buttons';import { Skeleton, Message } from '@syncfusion/ej2-notifications';import { PrimitiveBase, PrimitiveTemplateContext } from '../common/base';import { el } from '../common/dom';import { FloatingMode, FloatingHandle, FloatingCloseReason, openFloating } from '../common/floating';import { renderIcon, PrimitiveIconName } from '../common/icons';import { isSafeUrl } from '../common/url';import { CitationPillLabel, CitationView, CitationSourceLike, CitationTextRange, CitationMarkerRun } from './core';import { siteOf, pillText, pageLink, canPrevious, canNext, stepIndex, sourceNumber, hostOf, isHttpUrl } from './core';import { parseMarkers, resolveRun, resolveKey, duplicateIndexes, warnDuplicateIndexes, compileMarkerPattern } from './core';import { warnInvalidMarkerPattern, normalizeSourceUrl, fromAiSdkSources, fromTextRanges, drawableRegions, metaTags } from './core';import { CitationCompiledPattern, CitationResolvedRun, CitationDrawableRegion, CitationMetaTag, CitationFormattedDate } from './core';import { formatDate, formatScore } from './core';
import {CitationBeforeOpenEventArgs,CitationOpenEventArgs,CitationCloseEventArgs,CitationSourceChangeEventArgs,CitationSourceOpenEventArgs} from "./citation-viewer";
import {PrimitiveBaseModel} from "../common/base-model";

/**
 * Interface for a class CitationRegion
 */
export interface CitationRegionModel {

    /**
     * The page number, or null.
     *
     * @default null
     */
    page?: number;

    /**
     * The region left edge, from 0 to 1.
     *
     * @default null
     */
    x?: number;

    /**
     * The region top edge, from 0 to 1.
     *
     * @default null
     */
    y?: number;

    /**
     * The region width, from 0 to 1.
     *
     * @default null
     */
    width?: number;

    /**
     * The region height, from 0 to 1.
     *
     * @default null
     */
    height?: number;

}

/**
 * Interface for a class CitationMetadataItem
 */
export interface CitationMetadataItemModel {

    /**
     * The metadata label.
     *
     * @default null
     */
    label?: string;

    /**
     * The metadata value.
     *
     * @default null
     */
    value?: string;

}

/**
 * Interface for a class CitationSource
 */
export interface CitationSourceModel {

    /**
     * The source id.
     *
     * @default null
     */
    id?: string;

    /**
     * The source number, or null to use position.
     *
     * @default null
     */
    index?: number;

    /**
     * The source title.
     *
     * @default null
     */
    title?: string;

    /**
     * The source URL.
     *
     * @default null
     */
    url?: string;

    /**
     * The site name shown on the pill.
     *
     * @default null
     */
    siteName?: string;

    /**
     * The site icon URL.
     *
     * @default null
     */
    iconUrl?: string;

    /**
     * The document name.
     *
     * @default null
     */
    documentName?: string;

    /**
     * The page number, or null.
     *
     * @default null
     */
    page?: number;

    /**
     * The section name.
     *
     * @default null
     */
    section?: string;

    /**
     * The quoted passage.
     *
     * @default null
     */
    quote?: string;

    /**
     * Text before the quote.
     *
     * @default null
     */
    contextBefore?: string;

    /**
     * Text after the quote.
     *
     * @default null
     */
    contextAfter?: string;

    /**
     * The preview image URL.
     *
     * @default null
     */
    previewUrl?: string;

    /**
     * The single highlight region.
     *
     * @default null
     */
    region?: CitationRegionModel;

    /**
     * The highlight regions.
     *
     * @default null
     */
    regions?: CitationRegionModel[];

    /**
     * The published date.
     *
     * @default null
     */
    publishedAt?: string;

    /**
     * The relevance score, from 0 to 1.
     *
     * @default null
     */
    score?: number;

    /**
     * When the source was retrieved.
     *
     * @default null
     */
    retrievedAt?: string | number;

    /**
     * The retrieval chunk id.
     *
     * @default null
     */
    chunkId?: string;

    /**
     * The retrieval index name.
     *
     * @default null
     */
    indexName?: string;

    /**
     * Custom metadata items.
     *
     * @default null
     */
    metadata?: CitationMetadataItemModel[];

    /**
     * Whether the source is still loading.
     *
     * @default null
     */
    loading?: boolean;

    /**
     * The source error text.
     *
     * @default null
     */
    error?: string;

}

/**
 * Interface for a class CitationViewerPrimitive
 */
export interface CitationViewerPrimitiveModel extends PrimitiveBaseModel{

    /**
     * The sources this pill represents.
     *
     * @default null
     */
    sources?: CitationSourceModel[];

    /**
     * What the pill text shows.
     *
     * @default null
     */
    pillLabel?: CitationPillLabel;

    /**
     * Whether hover opens the preview.
     *
     * @default null
     */
    openOnHover?: boolean;

    /**
     * The hover delay in milliseconds.
     *
     * @default null
     */
    hoverDelay?: number;

    /**
     * Whether retrieval metadata is shown.
     *
     * @default null
     */
    showMetadata?: boolean;

    /**
     * Whether quote context is shown.
     *
     * @default null
     */
    showContext?: boolean;

    /**
     * Whether the highlight region is shown.
     *
     * @default null
     */
    showRegion?: boolean;

    /**
     * The page fragment format.
     *
     * @default null
     */
    pageLinkFormat?: string;

    /**
     * How the surface is placed.
     *
     * @default null
     */
    popupMode?: FloatingMode;

    /**
     * The element the surface is appended to.
     *
     * @default null
     */
    popupContainer?: string | HTMLElement;

    /**
     * The surface width.
     *
     * @default null
     */
    popupWidth?: string;

    /**
     * The CSS class for the list icon.
     *
     * @default null
     */
    listIconCss?: string;

    /**
     * The CSS class for the previous icon.
     *
     * @default null
     */
    previousIconCss?: string;

    /**
     * The CSS class for the next icon.
     *
     * @default null
     */
    nextIconCss?: string;

    /**
     * The CSS class for the close icon.
     *
     * @default null
     */
    closeIconCss?: string;

    /**
     * The CSS class for the open icon.
     *
     * @default null
     */
    openIconCss?: string;

    /**
     * The pill template.
     *
     * @default null
     */
    pillTemplate?: string | Function;

    /**
     * The preview template.
     *
     * @default null
     */
    previewTemplate?: string | Function;

    /**
     * The list item template.
     *
     * @default null
     */
    listItemTemplate?: string | Function;

    /**
     * The detail template.
     *
     * @default null
     */
    detailTemplate?: string | Function;

    /**
     * The metadata template.
     *
     * @default null
     */
    metadataTemplate?: string | Function;

    /**
     * Raised when the pill is created.
     *
     * @default null
     */
    created?: EmitType<Object>;

    /**
     * Raised before the surface opens. Cancel to keep it closed.
     *
     * @default null
     */
    beforeOpen?: EmitType<CitationBeforeOpenEventArgs>;

    /**
     * Raised when the surface opens.
     *
     * @default null
     */
    opened?: EmitType<CitationOpenEventArgs>;

    /**
     * Raised when the surface closes.
     *
     * @default null
     */
    closed?: EmitType<CitationCloseEventArgs>;

    /**
     * Raised when the visible source changes.
     *
     * @default null
     */
    sourceChange?: EmitType<CitationSourceChangeEventArgs>;

    /**
     * Raised before a source link opens. Cancel to keep it closed.
     *
     * @default null
     */
    sourceOpen?: EmitType<CitationSourceOpenEventArgs>;

}