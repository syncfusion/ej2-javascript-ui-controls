// eslint-disable-next-line @typescript-eslint/triple-slash-reference
///<reference path='../common/base-model.d.ts'/>
import { NotifyPropertyChanges, INotifyPropertyChanged, Property, Event, EmitType, Complex, Collection, ChildProperty } from '@syncfusion/ej2-base';
import { EventHandler, getUniqueID } from '@syncfusion/ej2-base';
import { Button } from '@syncfusion/ej2-buttons';
import { Skeleton, Message } from '@syncfusion/ej2-notifications';
import { PrimitiveBase, PrimitiveTemplateContext } from '../common/base';
import { el } from '../common/dom';
import { FloatingMode, FloatingHandle, FloatingCloseReason, openFloating } from '../common/floating';
import { renderIcon, PrimitiveIconName } from '../common/icons';
import { isSafeUrl } from '../common/url';
import { CitationViewerPrimitiveModel, CitationSourceModel, CitationRegionModel, CitationMetadataItemModel } from './citation-viewer-model';
import { CitationPillLabel, CitationView, CitationSourceLike, CitationTextRange, CitationMarkerRun } from './core';
import { siteOf, pillText, pageLink, canPrevious, canNext, stepIndex, sourceNumber, hostOf, isHttpUrl } from './core';
import { parseMarkers, resolveRun, resolveKey, duplicateIndexes, warnDuplicateIndexes, compileMarkerPattern } from './core';
import { warnInvalidMarkerPattern, normalizeSourceUrl, fromAiSdkSources, fromTextRanges, drawableRegions, metaTags } from './core';
import { CitationCompiledPattern, CitationResolvedRun, CitationDrawableRegion, CitationMetaTag, CitationFormattedDate } from './core';
import { formatDate, formatScore } from './core';

export interface CitationBeforeOpenEventArgs {
    trigger: 'Hover' | 'Focus' | 'LongPress' | 'Click' | 'Keyboard' | 'Method';
    view: CitationView;
    index: number;
    source: CitationSourceModel;
    cancel: boolean;
}

export interface CitationOpenEventArgs {
    view: CitationView;
    index: number;
    pinned: boolean;
}

export interface CitationCloseEventArgs {
    view: CitationView;
    index: number;
    reason: 'Close' | 'Esc' | 'Outside' | 'PointerLeave' | 'Blur' | 'OtherOpened' | 'Method' | 'Scrim' | 'Swipe' | 'SourcesChanged';
}

export interface CitationSourceChangeEventArgs {
    previousIndex: number;
    index: number;
    source: CitationSourceModel;
    isInteracted: boolean;
}

export interface CitationSourceOpenEventArgs {
    source: CitationSourceModel;
    url: string;
    page: number;
    cancel: boolean;
}

export type CitationMarkerType = 'Brackets' | 'Attributes' | 'Links' | 'All' | 'Both' | 'DataAttribute';

export interface CitationAttachOptions extends Partial<CitationViewerPrimitiveModel> {
    markers?: CitationMarkerType | ('Brackets' | 'Attributes' | 'Links')[];
    markerPattern?: RegExp | string;
    linkFilter?: 'External' | 'All' | ((anchor: HTMLAnchorElement) => boolean);
    linkDisplay?: 'Replace' | 'After';
}

export interface CitationAttachment {
    instances: CitationViewerPrimitive[];
    sources: CitationSourceModel[];
    /**
     * Re-resolves markers. Omitting `sources` keeps the current list.
     *
     * @param {CitationSourceModel[]} sources - The sources.
     * @returns {CitationAttachment} This attachment.
     */
    update(sources?: CitationSourceModel[]): CitationAttachment;
    destroy(): void;
}

/**
 * A highlight region on a source preview.
 */
export class CitationRegion extends ChildProperty<CitationRegion> {
    /**
     * The page number, or null.
     *
     * @default null
     */
    @Property(null)
    public page: number;

    /**
     * The region left edge, from 0 to 1.
     *
     * @default null
     */
    @Property(0)
    public x: number;

    /**
     * The region top edge, from 0 to 1.
     *
     * @default null
     */
    @Property(0)
    public y: number;

    /**
     * The region width, from 0 to 1.
     *
     * @default null
     */
    @Property(0)
    public width: number;

    /**
     * The region height, from 0 to 1.
     *
     * @default null
     */
    @Property(0)
    public height: number;
}

/**
 * A custom metadata label and value.
 */
export class CitationMetadataItem extends ChildProperty<CitationMetadataItem> {
    /**
     * The metadata label.
     *
     * @default null
     */
    @Property('')
    public label: string;

    /**
     * The metadata value.
     *
     * @default null
     */
    @Property('')
    public value: string;
}

/**
 * One source shown by a citation pill.
 */
export class CitationSource extends ChildProperty<CitationSource> {
    /**
     * The source id.
     *
     * @default null
     */
    @Property('')
    public id: string;

    /**
     * The source number, or null to use position.
     *
     * @default null
     */
    @Property(null)
    public index: number;

    /**
     * The source title.
     *
     * @default null
     */
    @Property('')
    public title: string;

    /**
     * The source URL.
     *
     * @default null
     */
    @Property('')
    public url: string;

    /**
     * The site name shown on the pill.
     *
     * @default null
     */
    @Property('')
    public siteName: string;

    /**
     * The site icon URL.
     *
     * @default null
     */
    @Property('')
    public iconUrl: string;

    /**
     * The document name.
     *
     * @default null
     */
    @Property('')
    public documentName: string;

    /**
     * The page number, or null.
     *
     * @default null
     */
    @Property(null)
    public page: number;

    /**
     * The section name.
     *
     * @default null
     */
    @Property('')
    public section: string;

    /**
     * The quoted passage.
     *
     * @default null
     */
    @Property('')
    public quote: string;

    /**
     * Text before the quote.
     *
     * @default null
     */
    @Property('')
    public contextBefore: string;

    /**
     * Text after the quote.
     *
     * @default null
     */
    @Property('')
    public contextAfter: string;

    /**
     * The preview image URL.
     *
     * @default null
     */
    @Property('')
    public previewUrl: string;

    /**
     * The single highlight region.
     *
     * @default null
     */
    @Complex<CitationRegionModel>({}, CitationRegion)
    public region: CitationRegionModel;

    /**
     * The highlight regions.
     *
     * @default null
     */
    @Collection<CitationRegionModel>([], CitationRegion)
    public regions: CitationRegionModel[];

    /**
     * The published date.
     *
     * @default null
     */
    @Property('')
    public publishedAt: string;

    /**
     * The relevance score, from 0 to 1.
     *
     * @default null
     */
    @Property(null)
    public score: number;

    /**
     * When the source was retrieved.
     *
     * @default null
     */
    @Property(null)
    public retrievedAt: string | number;

    /**
     * The retrieval chunk id.
     *
     * @default null
     */
    @Property('')
    public chunkId: string;

    /**
     * The retrieval index name.
     *
     * @default null
     */
    @Property('')
    public indexName: string;

    /**
     * Custom metadata items.
     *
     * @default null
     */
    @Collection<CitationMetadataItemModel>([], CitationMetadataItem)
    public metadata: CitationMetadataItemModel[];

    /**
     * Whether the source is still loading.
     *
     * @default null
     */
    @Property(false)
    public loading: boolean;

    /**
     * The source error text.
     *
     * @default null
     */
    @Property('')
    public error: string;
}

interface ViewControl {
    destroy: () => void;
}

interface PillRecord {
    host: HTMLElement;
    instance: CitationViewerPrimitive;
    keys: string[];
    markerTexts: string[];
    restoreNodes: Node[];
    handled: Element[];
    unresolved: Text[];
}

interface AttachmentState {
    container: HTMLElement;
    options: CitationAttachOptions;
    sources: CitationSourceModel[];
    records: PillRecord[];
    attachment: CitationAttachment;
}

const HOVER_CLOSE_DELAY: number = 200;
const LONG_PRESS_DELAY: number = 500;
const openRegistry: CitationViewerPrimitive[] = [];
const attachments: AttachmentState[] = [];

/**
 * A citation pill that opens a preview, a source list and a source detail.
 */
@NotifyPropertyChanges
export class CitationViewerPrimitive extends PrimitiveBase implements INotifyPropertyChanged {
    /**
     * The sources this pill represents.
     *
     * @default null
     */
    @Collection<CitationSourceModel>([], CitationSource)
    public sources: CitationSourceModel[];

    /**
     * What the pill text shows.
     *
     * @default null
     */
    @Property('Title')
    public pillLabel: CitationPillLabel;

    /**
     * Whether hover opens the preview.
     *
     * @default null
     */
    @Property(true)
    public openOnHover: boolean;

    /**
     * The hover delay in milliseconds.
     *
     * @default null
     */
    @Property(300)
    public hoverDelay: number;

    /**
     * Whether retrieval metadata is shown.
     *
     * @default null
     */
    @Property(true)
    public showMetadata: boolean;

    /**
     * Whether quote context is shown.
     *
     * @default null
     */
    @Property(true)
    public showContext: boolean;

    /**
     * Whether the highlight region is shown.
     *
     * @default null
     */
    @Property(true)
    public showRegion: boolean;

    /**
     * The page fragment format.
     *
     * @default null
     */
    @Property('#page={page}')
    public pageLinkFormat: string;

    /**
     * How the surface is placed.
     *
     * @default null
     */
    @Property('Auto')
    public popupMode: FloatingMode;

    /**
     * The element the surface is appended to.
     *
     * @default null
     */
    @Property(null)
    public popupContainer: string | HTMLElement;

    /**
     * The surface width.
     *
     * @default null
     */
    @Property('')
    public popupWidth: string;

    /**
     * The CSS class for the list icon.
     *
     * @default null
     */
    @Property('')
    public listIconCss: string;

    /**
     * The CSS class for the previous icon.
     *
     * @default null
     */
    @Property('')
    public previousIconCss: string;

    /**
     * The CSS class for the next icon.
     *
     * @default null
     */
    @Property('')
    public nextIconCss: string;

    /**
     * The CSS class for the close icon.
     *
     * @default null
     */
    @Property('')
    public closeIconCss: string;

    /**
     * The CSS class for the open icon.
     *
     * @default null
     */
    @Property('')
    public openIconCss: string;

    /**
     * The pill template.
     *
     * @default null
     */
    @Property(null)
    public pillTemplate: string | Function;

    /**
     * The preview template.
     *
     * @default null
     */
    @Property(null)
    public previewTemplate: string | Function;

    /**
     * The list item template.
     *
     * @default null
     */
    @Property(null)
    public listItemTemplate: string | Function;

    /**
     * The detail template.
     *
     * @default null
     */
    @Property(null)
    public detailTemplate: string | Function;

    /**
     * The metadata template.
     *
     * @default null
     */
    @Property(null)
    public metadataTemplate: string | Function;

    /**
     * Raised when the pill is created.
     *
     * @default null
     */
    @Event()
    public created: EmitType<Object>;

    /**
     * Raised before the surface opens. Cancel to keep it closed.
     *
     * @default null
     */
    @Event()
    public beforeOpen: EmitType<CitationBeforeOpenEventArgs>;

    /**
     * Raised when the surface opens.
     *
     * @default null
     */
    @Event()
    public opened: EmitType<CitationOpenEventArgs>;

    /**
     * Raised when the surface closes.
     *
     * @default null
     */
    @Event()
    public closed: EmitType<CitationCloseEventArgs>;

    /**
     * Raised when the visible source changes.
     *
     * @default null
     */
    @Event()
    public sourceChange: EmitType<CitationSourceChangeEventArgs>;

    /**
     * Raised before a source link opens. Cancel to keep it closed.
     *
     * @default null
     */
    @Event()
    public sourceOpen: EmitType<CitationSourceOpenEventArgs>;

    private idPrefix: string;
    private pillEl: HTMLButtonElement;
    private popupEl: HTMLElement;
    private floating: FloatingHandle;
    private viewControls: ViewControl[];
    private pinned: boolean;
    private currentView: CitationView;
    private currentIndex: number;
    private detailShownIndex: number;
    private visited: boolean;
    private hoverTimer: number;
    private closeTimer: number;
    private pressTimer: number;
    private suppressClick: boolean;
    private opening: boolean;
    private createdFired: boolean;
    private announcedError: string;
    private enterDirection: string;

    private localeText(key: string): string {
        return this.getLocaleString(key);
    }
    private suppressFloatingClose: boolean;

    public constructor(options?: CitationViewerPrimitiveModel, element?: string | HTMLElement) {
        super(options, element);
    }

    /**
     * Turns rendered markers in a container into citation pills and returns a handle that can refresh or restore them.
     *
     * @param {HTMLElement} container - The rendered answer.
     * @param {CitationSourceModel[]} sources - The sources, matched by `index` or by position.
     * @param {CitationAttachOptions} options - Marker, link and instance options.
     * @returns {CitationAttachment} The attachment.
     */
    public static attach(container: HTMLElement, sources?: CitationSourceModel[],
                         options?: CitationAttachOptions): CitationAttachment {
        const existing: AttachmentState = findAttachment(container);
        if (existing && sameAttachOptions(existing.options, options || {})) {
            return existing.attachment.update(sources);
        }
        if (existing) {
            existing.attachment.destroy();
        }
        const state: AttachmentState = {
            container: container,
            options: options || {},
            sources: (sources || []).slice(),
            records: [],
            attachment: null
        };
        const attachment: CitationAttachment = {
            instances: [],
            sources: state.sources,
            update: (next?: CitationSourceModel[]): CitationAttachment => updateAttachment(state, next),
            destroy: (): void => destroyAttachment(state)
        };
        state.attachment = attachment;
        attachments.push(state);
        warnForSources(state.sources);
        buildAttachment(state);
        attachment.instances = instancesOf(state);
        attachment.sources = state.sources;
        return attachment;
    }

    /**
     * Opens a pinned surface: the list when no index is given and there is more than one source, otherwise that
     * source's detail. Raises `beforeOpen` first.
     *
     * @param {number} index - The source index. Omit it to open the list.
     * @returns {void}
     */
    public open(index?: number): void {
        this.requestOpen(index == null ? 'list' : 'detail', index == null ? 0 : index, 'Method', true);
    }

    public close(): void {
        this.closeSurface('Method', true);
    }

    public next(): void {
        this.moveDetail(1, false);
    }

    public previous(): void {
        this.moveDetail(-1, false);
    }

    public showList(): void {
        if ((this.sources || []).length < 2 || !this.floating) {
            return;
        }
        this.currentView = 'List';
        this.renderSurface();
    }

    protected getComponentName(): string {
        return 'citation';
    }

    protected getPersistData(): string {
        return this.addOnPersist([]);
    }

    protected defaultLocale(): { [key: string]: string } {
        return {
            sourcesName: 'Sources: {0}',
            andMore: ', and {0} more',
            moreSources: 'and {0} more sources',
            sources: 'Sources',
            sourcesCount: '{0} sources',
            allSources: 'All sources',
            previous: 'Previous',
            next: 'Next',
            close: 'Close',
            counter: '{0} of {1}',
            ofCount: '{0} of {1}',
            sourceOfCount: 'Source {0} of {1}',
            page: 'Page {0}',
            pageShort: 'p. {0}',
            openSource: 'Open source',
            openAtPage: 'Open at page {0}',
            opensInNewTab: 'opens in a new tab',
            viewDetails: 'View details',
            sourcePreview: 'Source preview',
            previewMore: '+{0} more sources',
            region: 'Highlighted region',
            regionOnPage: 'Highlighted region on page {0}',
            regionsOnPage: '{0} highlighted regions on page {1}',
            regionOfCount: 'Region {0} of {1}',
            alsoOnPage: 'Also on page {0}',
            alsoOnPageCount: 'Also on page {0} ({1} regions)',
            regionItem: 'Region {0} of {1}',
            retrievalDetails: 'Retrieval details',
            relevance: 'Relevance {0}',
            retrieved: 'Retrieved {0}',
            published: 'Published {0}',
            chunk: 'Chunk {0}',
            index: 'Index {0}',
            indexName: 'Index {0}',
            previewUnavailable: 'Preview unavailable',
            previewUnavailableTitle: 'Preview unavailable, {0}',
            sourceLive: 'Source {0} of {1}, {2}',
            loading: 'Loading source'
        };
    }

    protected render(): void {
        this.idPrefix = this.element.id || getUniqueID('e-citation');
        this.viewControls = [];
        this.currentIndex = 0;
        this.detailShownIndex = -1;
        this.pinned = false;
        this.visited = false;
        this.pillEl = this.createElement('button', {
            className: 'e-citation-pill',
            attrs: {
                type: 'button', 'aria-haspopup': 'dialog', 'aria-expanded': 'false',
                'aria-controls': this.idPrefix + '_popup'
            }
        }) as HTMLButtonElement;
        this.element.appendChild(this.pillEl);
        EventHandler.add(this.pillEl, 'click', this.onPillClick, this);
        EventHandler.add(this.pillEl, 'keydown', this.onPillKeyDown, this);
        EventHandler.add(this.pillEl, 'pointerenter', this.onPillPointerEnter, this);
        EventHandler.add(this.pillEl, 'pointerleave', this.onPillPointerLeave, this);
        EventHandler.add(this.pillEl, 'pointerdown', this.onPillPointerDown, this);
        EventHandler.add(this.pillEl, 'pointerup', this.onPillPointerUp, this);
        EventHandler.add(this.pillEl, 'focus', this.onPillFocus, this);
        EventHandler.add(this.pillEl, 'blur', this.onPillBlur, this);
        EventHandler.add(this.pillEl, 'contextmenu', this.onPillContextMenu, this);
        this.renderPill();
        if (!this.createdFired) {
            this.createdFired = true;
            this.trigger('created', {});
        }
    }

    /**
     * Applies property changes. A `sources` change while the surface is open re-renders it and keeps it open.
     *
     * @param {CitationViewerPrimitiveModel} newProp - The new values.
     * @param {CitationViewerPrimitiveModel} oldProp - The old values.
     * @returns {void}
     * @private
     */
    public onPropertyChanged(newProp: CitationViewerPrimitiveModel, oldProp: CitationViewerPrimitiveModel): void {
        super.onPropertyChanged(newProp, oldProp);
        let pill: boolean = false;
        for (const prop of Object.keys(newProp)) {
            switch (prop) {
            case 'sources':
                this.visited = false;
                this.element.removeAttribute('data-visited');
                if (this.currentIndex >= (this.sources || []).length) {
                    this.currentIndex = Math.max(0, (this.sources || []).length - 1);
                }
                pill = true;
                if (this.floating) {
                    if ((this.sources || []).length) {
                        this.renderSurface();
                    } else {
                        this.closeSurface('SourcesChanged', false);
                    }
                }
                break;
            case 'pillLabel':
            case 'pillTemplate':
                pill = true;
                break;
            case 'showMetadata':
            case 'showContext':
            case 'showRegion':
            case 'pageLinkFormat':
            case 'previewTemplate':
            case 'listItemTemplate':
            case 'detailTemplate':
            case 'metadataTemplate':
            case 'locale':
            case 'enableRtl':
                if (this.floating) {
                    this.renderSurface();
                }
                break;
            }
        }
        if (pill) {
            this.renderPill();
        }
    }

    public destroy(): void {
        if (this.isDestroyed) {
            return;
        }
        this.clearTimers();
        this.clearRegions();
        this.closeSurface('Method', false);
        this.destroyViewControls();
        if (this.pillEl) {
            EventHandler.remove(this.pillEl, 'click', this.onPillClick);
            EventHandler.remove(this.pillEl, 'keydown', this.onPillKeyDown);
            EventHandler.remove(this.pillEl, 'pointerenter', this.onPillPointerEnter);
            EventHandler.remove(this.pillEl, 'pointerleave', this.onPillPointerLeave);
            EventHandler.remove(this.pillEl, 'pointerdown', this.onPillPointerDown);
            EventHandler.remove(this.pillEl, 'pointerup', this.onPillPointerUp);
            EventHandler.remove(this.pillEl, 'focus', this.onPillFocus);
            EventHandler.remove(this.pillEl, 'blur', this.onPillBlur);
            EventHandler.remove(this.pillEl, 'contextmenu', this.onPillContextMenu);
        }
        super.destroy();
    }

    private renderPill(): void {
        const sources: CitationSourceModel[] = this.sources || [];
        const count: number = sources.length;
        this.setState({ count: count, open: !!this.floating });
        if (!count) {
            this.element.setAttribute('hidden', '');
            this.pillEl.textContent = '';
            return;
        }
        this.element.removeAttribute('hidden');
        const text: { label: string; extra: number } = pillText(sources, this.pillLabel || 'Title');
        const shownExtra: number = Math.min(text.extra, 99);
        const context: PrimitiveTemplateContext = {
            data: { sources: sources },
            state: { open: !!this.floating, view: this.currentView, index: this.currentIndex, pinned: this.pinned },
            actions: this.templateActions(0)
        };
        this.renderRegion(this.pillEl, this.pillTemplate, context, 'pillTemplate', (): void => {
            clearChildren(this.pillEl);
            this.pillEl.appendChild(siteMark(sources[0], 'e-citation-pill-icon'));
            const label: HTMLElement = this.createElement('span', { className: 'e-citation-pill-text' });
            label.textContent = text.label;
            this.pillEl.appendChild(label);
            if (text.extra > 0) {
                const extra: HTMLElement = this.createElement('span', { className: 'e-citation-pill-count' });
                extra.textContent = '+' + shownExtra;
                const hidden: HTMLElement = this.createElement('span', { className: 'e-citation-sr' });
                hidden.textContent = this.format('moreSources', String(text.extra));
                extra.appendChild(hidden);
                this.pillEl.appendChild(extra);
            }
        });
        const accessible: string = this.format('sourcesName', firstTitle(sources[0])) +
            (text.extra > 0 ? this.format('andMore', String(text.extra)) : '');
        this.pillEl.setAttribute('aria-label', accessible);
        this.pillEl.setAttribute('aria-expanded', this.floating ? 'true' : 'false');
        const live: HTMLElement = this.element.querySelector('.e-primitive-live') as HTMLElement;
        if (live) {
            live.classList.add('e-citation-live');
        }
    }

    private requestOpen(kind: 'preview' | 'list' | 'detail', index: number, trigger: CitationBeforeOpenEventArgs['trigger'],
                        pin: boolean): void {
        const sources: CitationSourceModel[] = this.sources || [];
        if (!sources.length || this.opening) {
            return;
        }
        const view: CitationView = kind === 'preview' ? 'Preview' : (kind === 'list' && sources.length > 1 ? 'List' : 'Detail');
        const resolved: number = clampIndex(index, sources.length);
        const args: CitationBeforeOpenEventArgs = {
            trigger: trigger, view: view, index: resolved, source: sources[resolved as number], cancel: false
        };
        this.opening = true;
        this.trigger('beforeOpen', args, (eventArgs: CitationBeforeOpenEventArgs): void => {
            this.opening = false;
            if (eventArgs.cancel || this.isDestroyed) {
                return;
            }
            this.finishOpen(view, resolved, pin);
        });
    }

    private finishOpen(view: CitationView, index: number, pin: boolean): void {
        closeOthers(this);
        this.clearTimers();
        this.currentView = view;
        this.currentIndex = index;
        this.pinned = pin;
        if (pin) {
            this.visited = true;
            this.element.setAttribute('data-visited', 'true');
        }
        if (!this.floating) {
            this.popupEl = this.createElement('div', {
                id: this.idPrefix + '_popup', className: 'e-citation-popup',
                attrs: { 'data-pinned': pin ? 'true' : 'false' }
            });
            EventHandler.add(this.popupEl, 'keydown', this.onSurfaceKeyDown, this);
            EventHandler.add(this.popupEl, 'pointerenter', this.onSurfacePointerEnter, this);
            EventHandler.add(this.popupEl, 'pointerleave', this.onSurfacePointerLeave, this);
            this.floating = openFloating({
                anchor: this.pillEl,
                content: this.popupEl,
                label: this.dialogLabel(),
                mode: this.popupMode,
                container: this.popupContainer,
                width: this.popupWidth || undefined,
                cssClass: ('e-citation ' + (this.cssClass || '')).trim(),
                rtl: this.enableRtl,
                closeLabel: this.getLocaleString('close'),
                onClose: (reason: FloatingCloseReason): void => this.onFloatingClose(reason)
            });
            if (openRegistry.indexOf(this) === -1) {
                openRegistry.push(this);
            }
        }
        this.popupEl.setAttribute('data-pinned', pin ? 'true' : 'false');
        this.renderSurface();
        this.pillEl.setAttribute('aria-expanded', 'true');
        this.setState({ open: true });
        this.trigger('opened', { view: this.currentView, index: this.currentIndex, pinned: this.pinned });
        if (pin) {
            this.focusOpened();
        }
    }

    private renderSurface(): void {
        if (!this.popupEl) {
            return;
        }
        this.destroyViewControls();
        clearChildren(this.popupEl);
        this.popupEl.setAttribute('data-view', this.currentView.toLowerCase());
        this.popupEl.setAttribute('data-index', String(this.currentIndex));
        this.popupEl.setAttribute('data-pinned', this.pinned ? 'true' : 'false');
        const shown: CitationSourceModel = (this.sources || [])[this.currentIndex];
        if (shown && shown.loading) {
            this.popupEl.setAttribute('data-loading', 'true');
        } else {
            this.popupEl.removeAttribute('data-loading');
        }
        const viewHost: HTMLElement = this.createElement('div', {
            className: 'e-citation-view',
            attrs: { 'data-enter': this.enterDirection || this.currentView.toLowerCase() }
        });
        this.popupEl.appendChild(viewHost);
        this.enterDirection = null;
        if (this.floating && this.floating.element) {
            this.floating.element.setAttribute('aria-label', this.dialogLabel());
        }
        if (this.currentView === 'Preview') {
            this.renderPreview(viewHost);
        } else if (this.currentView === 'List') {
            this.renderList(viewHost);
        } else {
            this.renderDetail(viewHost);
        }
        window.setTimeout((): void => {
            if (viewHost.parentNode) {
                viewHost.removeAttribute('data-enter');
            }
        }, 0);
        if (this.floating) {
            this.floating.reposition();
        }
    }

    private renderPreview(host: HTMLElement): void {
        const source: CitationSourceModel = (this.sources || [])[this.currentIndex] || this.sources[0];
        const preview: HTMLElement = this.createElement('div', { className: 'e-citation-preview' });
        host.appendChild(preview);
        if (source && source.loading) {
            preview.setAttribute('aria-busy', 'true');
        }
        const context: PrimitiveTemplateContext = this.templateContext(source, this.currentIndex);
        this.renderRegion(preview, this.previewTemplate, context, 'previewTemplate', (): void => {
            const site: HTMLElement = this.createElement('div', { className: 'e-citation-site' });
            site.appendChild(siteMark(source, 'e-citation-icon'));
            const siteText: HTMLElement = this.createElement('span', { className: 'e-citation-site-name' });
            siteText.textContent = siteOf(source);
            site.appendChild(siteText);
            preview.appendChild(site);
            const title: HTMLElement = this.createElement('div', { className: 'e-citation-title' });
            title.textContent = source.title || '';
            preview.appendChild(title);
            const location: string = joinParts([source.documentName, locationText(source, this.localeText.bind(this))]);
            if (location) {
                preview.appendChild(this.part('div', 'e-citation-preview-location', location));
            }
            if (source.loading) {
                const snippetEl: HTMLElement = this.createElement('div', { className: 'e-citation-preview-snippet' });
                snippetEl.appendChild(this.skeletonLine('100%'));
                snippetEl.appendChild(this.skeletonLine('70%'));
                preview.appendChild(snippetEl);
            }
            const snippet: string = source.loading ? '' : (source.quote || regionCaption(source, this.localeText.bind(this)));
            if (source.error && !source.loading) {
                preview.appendChild(this.part('div', 'e-citation-preview-snippet', this.getLocaleString('previewUnavailable')));
            } else if (snippet) {
                const snippetEl: HTMLElement = this.part('div', 'e-citation-preview-snippet', snippet);
                snippetEl.id = this.idPrefix + '_snippet';
                preview.appendChild(snippetEl);
                this.pillEl.setAttribute('aria-describedby', snippetEl.id);
            }
            const extra: number = (this.sources || []).length - 1;
            const foot: HTMLElement = this.createElement('div', { className: 'e-citation-preview-foot' });
            preview.appendChild(foot);
            if (extra > 0) {
                foot.appendChild(this.part('span', 'e-citation-preview-more', this.format('previewMore', String(extra))));
            }
            const actionHost: HTMLElement = foot;
            const button: Button = new Button({
                content: this.getLocaleString('viewDetails'), cssClass: 'e-flat e-small e-primary e-citation-preview-action'
            });
            const actionEl: HTMLElement = this.createElement('button', { attrs: { type: 'button' } });
            actionHost.appendChild(actionEl);
            button.appendTo(actionEl);
            actionEl.appendChild(renderIcon(this.nextIconCss, 'chevron'));
            this.viewControls.push(button);
            button.element.addEventListener('click', (): void => {
                this.requestOpen('detail', this.currentIndex, 'Click', true);
            });
        });
    }

    private renderList(host: HTMLElement): void {
        const sources: CitationSourceModel[] = this.sources || [];
        const header: HTMLElement = this.createElement('div', { className: 'e-citation-list-header' });
        header.appendChild(this.part('span', 'e-citation-list-count', this.format('sourcesCount', String(sources.length))));
        header.appendChild(this.iconButton('e-citation-close', this.closeIconCss, 'cancel', this.getLocaleString('close'),
                                           (): void => this.closeSurface('Close', true)));
        host.appendChild(header);
        const list: HTMLElement = this.createElement('div', { className: 'e-citation-list', attrs: { role: 'list' } });
        host.appendChild(list);
        for (let position: number = 0; position < sources.length; position++) {
            const source: CitationSourceModel = sources[position as number];
            const item: HTMLButtonElement = this.createElement('button', {
                className: 'e-citation-item', attrs: { type: 'button' }
            }) as HTMLButtonElement;
            const index: number = position;
            item.addEventListener('click', (): void => this.openDetailFromList(index, true));
            item.addEventListener('keydown', (event: KeyboardEvent): void => this.onListKeyDown(event, index));
            const context: PrimitiveTemplateContext = this.templateContext(source, position);
            this.renderRegion(item, this.listItemTemplate, context, 'listItemTemplate', (): void => {
                item.appendChild(this.part('span', 'e-citation-item-index', String(sourceNumber(source, position))));
                if (source.loading && !source.title) {
                    item.appendChild(this.skeletonLine('70%'));
                } else {
                    item.appendChild(this.part('span', 'e-citation-item-title', source.title || ''));
                }
                const meta: HTMLElement = this.createElement('span', { className: 'e-citation-item-meta' });
                meta.appendChild(siteMark(source, 'e-citation-icon'));
                meta.appendChild(this.part('span', 'e-citation-site-name', siteOf(source)));
                if (isFiniteNumber(source.page)) {
                    meta.appendChild(this.part('span', 'e-citation-item-page', this.format('pageShort', String(source.page))));
                }
                item.appendChild(meta);
            });
            list.appendChild(item);
        }
    }

    private renderDetail(host: HTMLElement): void {
        const sources: CitationSourceModel[] = this.sources || [];
        const source: CitationSourceModel = sources[this.currentIndex];
        if (!source) {
            return;
        }
        const navigation: HTMLElement = this.createElement('div', { className: 'e-citation-nav' });
        if (sources.length > 1) {
            navigation.appendChild(this.iconButton('e-citation-previous e-citation-prev', this.previousIconCss, 'chevron',
                                                   this.getLocaleString('previous'), (): void => this.moveDetail(-1, true), !canPrevious(this.currentIndex)));
            navigation.appendChild(this.part('span', 'e-citation-counter',
                                             this.formatPair('counter', String(this.currentIndex + 1), String(sources.length))));
            navigation.appendChild(this.iconButton('e-citation-next', this.nextIconCss, 'chevron',
                                                   this.getLocaleString('next'), (): void => this.moveDetail(1, true), !canNext(this.currentIndex, sources.length)));
        }
        navigation.appendChild(this.iconButton('e-citation-close', this.closeIconCss, 'cancel', this.getLocaleString('close'),
                                               (): void => this.closeSurface('Close', true)));
        host.appendChild(navigation);
        const body: HTMLElement = this.createElement('div', { className: 'e-citation-detail' });
        host.appendChild(body);
        const context: PrimitiveTemplateContext = this.templateContext(source, this.currentIndex);
        this.renderRegion(body, this.detailTemplate, context, 'detailTemplate', (): void => {
            this.renderDetailBody(body, source);
        });
        this.detailShownIndex = this.currentIndex;
        this.announce(this.formatPair('sourceLive', String(this.currentIndex + 1), String(sources.length))
            .split('{2}').join(source.title || ''));
    }

    private renderDetailBody(body: HTMLElement, source: CitationSourceModel): void {
        const heading: HTMLElement = this.createElement('div', { className: 'e-citation-title' });
        heading.appendChild(this.part('span', 'e-citation-index', String(sourceNumber(source, this.currentIndex))));
        this.renderTitle(heading, source);
        body.appendChild(heading);
        const site: HTMLElement = this.createElement('div', { className: 'e-citation-site' });
        site.appendChild(siteMark(source, 'e-citation-icon'));
        site.appendChild(this.part('span', 'e-citation-site-name', siteOf(source)));
        if (source.documentName) {
            site.appendChild(this.part('span', 'e-citation-document', ' \u00b7 ' + source.documentName));
        }
        body.appendChild(site);
        const location: string = locationText(source, this.localeText.bind(this));
        if (location) {
            body.appendChild(this.part('div', 'e-citation-location', location));
        }
        if (source.loading) {
            body.setAttribute('aria-busy', 'true');
            body.appendChild(this.skeletonLine('60%'));
            const quote: HTMLElement = this.createElement('div', { className: 'e-citation-quote' });
            quote.appendChild(this.skeletonLine('100%'));
            quote.appendChild(this.skeletonLine('100%'));
            quote.appendChild(this.skeletonLine('70%'));
            body.appendChild(quote);
            const chips: HTMLElement = this.createElement('div', { className: 'e-citation-meta' });
            chips.appendChild(this.skeletonLine('64px'));
            chips.appendChild(this.skeletonLine('64px'));
            body.appendChild(chips);
        } else if (source.error) {
            const host: HTMLElement = this.createElement('div', { className: 'e-citation-error' });
            body.appendChild(host);
            const message: Message = new Message({
                content: this.getLocaleString('previewUnavailable') + ' ' + escapeText(source.error),
                severity: 'Error',
                variant: 'Text',
                showCloseIcon: false,
                showIcon: true
            });
            message.appendTo(host);
            this.viewControls.push(message);
            if (this.announcedError !== source.id + source.error) {
                this.announcedError = source.id + source.error;
                this.announce(this.format('previewUnavailableTitle', source.title || ''));
            }
        } else {
            body.removeAttribute('aria-busy');
            if (source.quote) {
                const quote: HTMLElement = this.createElement('div', { className: 'e-citation-quote' });
                if (this.showContext && source.contextBefore) {
                    quote.appendChild(this.part('span', 'e-citation-context', source.contextBefore));
                }
                const mark: HTMLElement = this.createElement('mark', { className: 'e-citation-highlight' });
                mark.textContent = source.quote;
                quote.appendChild(mark);
                if (this.showContext && source.contextAfter) {
                    quote.appendChild(this.part('span', 'e-citation-context', source.contextAfter));
                }
                body.appendChild(quote);
            }
            this.renderFigure(body, source);
            this.renderMetadata(body, source);
        }
    }

    private renderFigure(body: HTMLElement, source: CitationSourceModel): void {
        const regions: CitationDrawableRegion[] = drawableRegions(source, this.showRegion);
        if (!regions.length || !isHttpUrl(source.previewUrl)) {
            return;
        }
        const page: number = regions[0].page;
        const onPage: CitationDrawableRegion[] = regions.filter((region: CitationDrawableRegion): boolean =>
            region.page == null || region.page === page);
        const figure: HTMLElement = this.createElement('figure', { className: 'e-citation-figure' });
        const pageBox: HTMLElement = this.createElement('div', {
            className: 'e-citation-page', attrs: { 'data-state': 'loading' }
        });
        const image: HTMLImageElement = this.createElement('img', {
            className: 'e-citation-page-image',
            attrs: { alt: '', referrerpolicy: 'no-referrer' }
        }) as HTMLImageElement;
        image.src = source.previewUrl;
        pageBox.appendChild(image);
        const skeletonHost: HTMLElement = this.createElement('span', { className: 'e-citation-skeleton' });
        pageBox.appendChild(skeletonHost);
        const skeleton: Skeleton = new Skeleton({
            shape: 'Rectangle', width: '100%', height: '100%', shimmerEffect: this.reducedMotion() ? 'None' : 'Wave'
        });
        skeleton.appendTo(skeletonHost);
        this.viewControls.push(skeleton);
        onPage.forEach((region: CitationDrawableRegion, order: number): void => {
            const regionBox: HTMLElement = this.createElement('div', {
                className: 'e-citation-region',
                attrs: { 'aria-hidden': 'true', 'data-region-index': String(order + 1) }
            });
            regionBox.style.setProperty('--e-citation-region-x', (region.x * 100) + '%');
            regionBox.style.setProperty('--e-citation-region-y', (region.y * 100) + '%');
            regionBox.style.setProperty('--e-citation-region-w', (region.width * 100) + '%');
            regionBox.style.setProperty('--e-citation-region-h', (region.height * 100) + '%');
            regionBox.style.zIndex = String(order + 1);
            regionBox.setAttribute('hidden', '');
            if (onPage.length > 1) {
                regionBox.appendChild(this.part('span', 'e-citation-region-index', String(order + 1)));
            }
            pageBox.appendChild(regionBox);
        });
        figure.appendChild(pageBox);
        const caption: HTMLElement = this.createElement('figcaption', { className: 'e-citation-figure-caption' });
        caption.textContent = figureCaption(onPage.length, page, this.localeText.bind(this));
        figure.appendChild(caption);
        if (onPage.length > 1) {
            const list: HTMLElement = this.createElement('ol', { className: 'e-citation-region-list e-citation-sr' });
            onPage.forEach((region: CitationDrawableRegion, order: number): void => {
                list.appendChild(this.part('li', '', this.formatPair('regionItem', String(order + 1), String(onPage.length))));
            });
            figure.appendChild(list);
        }
        const otherPages: { [page: number]: number } = {};
        regions.forEach((region: CitationDrawableRegion): void => {
            if (region.page != null && region.page !== page) {
                otherPages[region.page] = (otherPages[region.page] || 0) + 1;
            }
        });
        const pageNumbers: string[] = Object.keys(otherPages).sort((left: string, right: string): number => Number(left) - Number(right));
        if (pageNumbers.length) {
            const pages: HTMLElement = this.createElement('ul', { className: 'e-citation-region-pages' });
            pageNumbers.forEach((pageNumber: string): void => {
                const amount: number = otherPages[Number(pageNumber) as number];
                const line: string = amount > 1 ? this.formatPair('alsoOnPageCount', pageNumber, String(amount)) :
                    this.format('alsoOnPage', pageNumber);
                pages.appendChild(this.part('li', '', line));
            });
            figure.appendChild(pages);
        }
        image.addEventListener('load', (): void => {
            pageBox.setAttribute('data-state', 'ready');
            if (skeletonHost.parentNode) {
                skeleton.destroy();
                skeletonHost.parentNode.removeChild(skeletonHost);
            }
            const boxes: HTMLElement[] = [].slice.call(pageBox.querySelectorAll('.e-citation-region'));
            boxes.forEach((box: HTMLElement): void => box.removeAttribute('hidden'));
        });
        image.addEventListener('error', (): void => {
            if (figure.parentNode) {
                figure.parentNode.removeChild(figure);
            }
        });
        body.appendChild(figure);
    }

    private renderMetadata(body: HTMLElement, source: CitationSourceModel): void {
        if (!this.showMetadata) {
            return;
        }
        const tags: CitationMetaTag[] = metaTags(source, this.locale);
        if (!tags.length) {
            return;
        }
        const meta: HTMLElement = this.createElement('div', { className: 'e-citation-meta' });
        const context: PrimitiveTemplateContext = this.templateContext(source, this.currentIndex);
        this.renderRegion(meta, this.metadataTemplate, context, 'metadataTemplate', (): void => {
            meta.appendChild(this.part('div', 'e-citation-meta-label', this.getLocaleString('retrievalDetails')));
            const list: HTMLElement = this.createElement('div', { className: 'e-chip-list', attrs: { role: 'list' } });
            tags.forEach((tag: CitationMetaTag): void => {
                const chip: HTMLElement = this.createElement('span', {
                    className: 'e-chip e-citation-meta-item',
                    attrs: { role: 'listitem', 'data-kind': tag.kind }
                });
                if (tag.kind === 'relevance') {
                    chip.appendChild(document.createTextNode(this.format('relevance', formatScore(tag.score, this.locale))));
                    const scoreBar: HTMLElement = this.createElement('span', {
                        className: 'e-citation-score-bar', attrs: { 'aria-hidden': 'true' }
                    });
                    scoreBar.style.setProperty('--e-citation-score', String(tag.score));
                    chip.appendChild(scoreBar);
                } else if (tag.datetime) {
                    const time: HTMLElement = this.createElement('time', { attrs: { datetime: tag.datetime } });
                    time.textContent = tag.kind === 'retrieved' ?
                        this.format('retrieved', dateText(source.retrievedAt, this.locale)) :
                        this.format('published', dateText(source.publishedAt, this.locale));
                    chip.appendChild(time);
                } else {
                    chip.textContent = tag.text;
                }
                list.appendChild(chip);
            });
            meta.appendChild(list);
        });
        body.appendChild(meta);
    }

    private renderTitle(heading: HTMLElement, source: CitationSourceModel): void {
        if (!isHttpUrl(source.url)) {
            heading.appendChild(document.createTextNode(source.title || ''));
            return;
        }
        const linked: { url: string; appended: boolean } = pageLink(source.url, source.page, this.pageLinkFormat);
        const label: string = linked.appended ? this.format('openAtPage', String(source.page)) : this.getLocaleString('openSource');
        const anchor: HTMLAnchorElement = this.createElement('a', {
            className: 'e-citation-title-link',
            attrs: {
                href: linked.url, target: '_blank', rel: 'noopener noreferrer',
                'aria-label': (source.title || '') + ', ' + label + ' (' + this.getLocaleString('opensInNewTab') + ')'
            }
        }) as HTMLAnchorElement;
        anchor.textContent = source.title || '';
        anchor.addEventListener('click', (event: MouseEvent): void => {
            const args: CitationSourceOpenEventArgs = { source: source, url: linked.url, page: source.page, cancel: false };
            this.trigger('sourceOpen', args, (eventArgs: CitationSourceOpenEventArgs): void => {
                if (eventArgs.cancel) {
                    event.preventDefault();
                }
            });
        });
        heading.appendChild(anchor);
    }

    private openDetailFromList(index: number, interacted: boolean): void {
        const previous: number = this.detailShownIndex;
        this.enterDirection = 'detail';
        this.currentView = 'Detail';
        this.currentIndex = index;
        this.pinned = true;
        this.popupEl.setAttribute('data-pinned', 'true');
        this.renderSurface();
        if (previous !== index) {
            this.trigger('sourceChange', {
                previousIndex: previous, index: index, source: this.sources[index as number], isInteracted: interacted
            });
        }
        this.focusDetailEnd(index);
    }

    private moveDetail(delta: number, interacted: boolean): void {
        if (!this.floating) {
            return;
        }
        const count: number = (this.sources || []).length;
        const next: number = stepIndex(this.currentIndex, delta, count, false);
        if (next === this.currentIndex) {
            return;
        }
        const previous: number = this.detailShownIndex;
        this.enterDirection = delta > 0 ? 'next' : 'previous';
        this.currentIndex = next;
        this.currentView = 'Detail';
        this.renderSurface();
        this.trigger('sourceChange', {
            previousIndex: previous, index: next, source: this.sources[next as number], isInteracted: interacted
        });
        this.focusDetailEnd(next);
    }

    private focusDetailEnd(index: number): void {
        const count: number = (this.sources || []).length;
        const target: string = index >= count - 1 ? '.e-citation-previous' : '.e-citation-next';
        const button: HTMLElement = this.popupEl.querySelector(target) || this.popupEl.querySelector('.e-citation-close');
        if (button) {
            button.focus();
        }
    }

    private focusOpened(): void {
        if (!this.popupEl) {
            return;
        }
        const target: HTMLElement = this.currentView === 'List' ?
            this.popupEl.querySelector('.e-citation-item') :
            (this.popupEl.querySelector('.e-citation-next') || this.popupEl.querySelector('.e-citation-close'));
        if (target) {
            target.focus();
        }
    }

    /**
     * Closes the surface without going through the public `close` method, so a registry close can name its own reason.
     *
     * @param {string} reason - The close reason.
     * @param {boolean} restoreFocus - Whether focus returns to the pill.
     * @returns {void}
     * @private
     */
    public closeSurface(reason: CitationCloseEventArgs['reason'], restoreFocus: boolean): void {
        if (!this.floating && !this.popupEl) {
            return;
        }
        const view: CitationView = this.currentView;
        const index: number = this.currentIndex;
        const handle: FloatingHandle = this.floating;
        this.floating = null;
        this.popupEl = null;
        this.pinned = false;
        const registryIndex: number = openRegistry.indexOf(this);
        if (registryIndex !== -1) {
            openRegistry.splice(registryIndex, 1);
        }
        this.suppressFloatingClose = true;
        if (handle) {
            handle.close('Api');
        }
        this.suppressFloatingClose = false;
        if (this.pillEl) {
            this.pillEl.setAttribute('aria-expanded', 'false');
            this.pillEl.removeAttribute('aria-describedby');
            if (restoreFocus) {
                this.pillEl.focus();
            }
        }
        this.setState({ open: false });
        this.trigger('closed', { view: view, index: index, reason: reason });
    }

    private onFloatingClose(reason: FloatingCloseReason): void {
        if (this.suppressFloatingClose || !this.floating) {
            return;
        }
        const mapped: CitationCloseEventArgs['reason'] = reason === 'CloseButton' ? 'Close' :
            reason === 'Api' ? 'Method' : reason === 'Esc' ? 'Esc' : reason === 'Outside' ? 'Outside' :
                reason === 'Scrim' ? 'Scrim' : reason === 'Swipe' ? 'Swipe' : 'Method';
        this.floating = null;
        this.popupEl = null;
        this.pinned = false;
        const registryIndex: number = openRegistry.indexOf(this);
        if (registryIndex !== -1) {
            openRegistry.splice(registryIndex, 1);
        }
        if (this.pillEl) {
            this.pillEl.setAttribute('aria-expanded', 'false');
        }
        this.setState({ open: false });
        this.trigger('closed', { view: this.currentView, index: this.currentIndex, reason: mapped });
    }

    private onPillClick(event: MouseEvent): void {
        if (this.suppressClick) {
            this.suppressClick = false;
            event.preventDefault();
            return;
        }
        this.requestOpen('detail', 0, 'Click', true);
    }

    private onPillKeyDown(event: KeyboardEvent): void {
        const eventKey: string = event.key;
        if (eventKey === 'Enter' || eventKey === ' ' || eventKey === 'Spacebar' || eventKey === 'ArrowDown') {
            event.preventDefault();
            this.requestOpen('detail', 0, 'Keyboard', true);
        } else if ((eventKey === 'ArrowRight' || eventKey === 'ArrowLeft') && this.pinned && this.currentView === 'Detail') {
            const delta: number = eventKey === 'ArrowRight' ? 1 : -1;
            this.moveDetail(stepIndex(0, delta, 3, this.enableRtl) - stepIndex(0, delta, 3, false) === 0 ? delta :
                (this.enableRtl ? -delta : delta), true);
        } else if ((eventKey === 'Escape' || eventKey === 'Esc') && this.floating) {
            event.preventDefault();
            this.onEscape();
        }
    }

    private onSurfaceKeyDown(event: KeyboardEvent): void {
        if ((event.key === 'Escape' || event.key === 'Esc') && !event.defaultPrevented) {
            event.preventDefault();
            this.onEscape();
        }
    }

    private onListKeyDown(event: KeyboardEvent, index: number): void {
        const items: HTMLElement[] = [].slice.call(this.popupEl.querySelectorAll('.e-citation-item'));
        const eventKey: string = event.key;
        if (eventKey === 'ArrowDown' || eventKey === 'ArrowUp') {
            event.preventDefault();
            const next: number = eventKey === 'ArrowDown' ? Math.min(items.length - 1, index + 1) : Math.max(0, index - 1);
            items[next as number].focus();
        } else if (eventKey === 'Home' || eventKey === 'End') {
            event.preventDefault();
            items[eventKey === 'Home' ? 0 : items.length - 1].focus();
        }
    }

    private onEscape(): void {
        if (!this.floating) {
            return;
        }
        if (!this.pinned) {
            this.closeSurface('Esc', false);
            return;
        }
        this.closeSurface('Esc', true);
    }

    private onPillPointerEnter(event: PointerEvent): void {
        if (!this.openOnHover || this.pinned || event.pointerType !== 'mouse') {
            return;
        }
        this.armHover('Hover');
    }

    private onSurfacePointerEnter(): void {
        if (this.closeTimer) {
            window.clearTimeout(this.closeTimer);
            this.closeTimer = null;
        }
    }

    private onSurfacePointerLeave(): void {
        this.armClose();
    }

    private onPillPointerLeave(event: PointerEvent): void {
        this.clearHover();
        const next: Node = event.relatedTarget as Node;
        if (next && this.popupEl && this.popupEl.contains(next)) {
            return;
        }
        this.armClose();
    }

    private onPillPointerDown(event: PointerEvent): void {
        if (event.pointerType === 'mouse') {
            return;
        }
        this.pressTimer = window.setTimeout((): void => {
            this.suppressClick = true;
            this.requestOpen('detail', 0, 'LongPress', false);
        }, LONG_PRESS_DELAY);
    }

    private onPillPointerUp(): void {
        if (this.pressTimer) {
            window.clearTimeout(this.pressTimer);
            this.pressTimer = null;
        }
    }

    private onPillFocus(): void {
        if (this.openOnHover && !this.pinned) {
            this.armHover('Focus');
        }
    }

    private onPillBlur(event: FocusEvent): void {
        this.clearHover();
        const next: Node = event.relatedTarget as Node;
        if (this.floating && !this.pinned && next && this.popupEl && !this.popupEl.contains(next)) {
            this.closeSurface('Blur', false);
        }
    }

    private onPillContextMenu(event: MouseEvent): void {
        if (this.suppressClick) {
            event.preventDefault();
        }
    }

    private armHover(trigger: 'Hover' | 'Focus'): void {
        this.clearHover();
        this.hoverTimer = window.setTimeout((): void => {
            this.hoverTimer = null;
            if (!this.pinned) {
                this.requestOpen('detail', 0, trigger, false);
            }
        }, this.hoverDelay);
    }

    private armClose(): void {
        if (this.pinned || !this.floating) {
            return;
        }
        this.closeTimer = window.setTimeout((): void => {
            this.closeTimer = null;
            if (!this.pinned) {
                this.closeSurface('PointerLeave', false);
            }
        }, HOVER_CLOSE_DELAY);
    }

    private clearHover(): void {
        if (this.hoverTimer) {
            window.clearTimeout(this.hoverTimer);
            this.hoverTimer = null;
        }
    }

    private clearTimers(): void {
        this.clearHover();
        if (this.closeTimer) {
            window.clearTimeout(this.closeTimer);
            this.closeTimer = null;
        }
        if (this.pressTimer) {
            window.clearTimeout(this.pressTimer);
            this.pressTimer = null;
        }
    }

    private iconButton(className: string, iconCss: string, icon: PrimitiveIconName, label: string, action: () => void,
                       disabled?: boolean): HTMLElement {
        const host: HTMLElement = this.createElement('button', {
            className: className, attrs: { type: 'button', 'aria-label': label }
        });
        if (disabled) {
            host.setAttribute('disabled', '');
        }
        const button: Button = new Button({ cssClass: 'e-flat e-small e-icon-btn ' + className, iconCss: iconCss || undefined, disabled: !!disabled });
        button.appendTo(host);
        host.className = (host.className + ' ' + className).trim();
        if (!iconCss) {
            host.appendChild(renderIcon('', icon));
        }
        host.addEventListener('click', (): void => {
            if (!disabled) {
                action();
            }
        });
        this.viewControls.push(button);
        return host;
    }

    private templateContext(source: CitationSourceModel, index: number): PrimitiveTemplateContext {
        const count: number = (this.sources || []).length;
        const payload: Object = {
            data: { source: source, sources: this.sources, index: index, count: count },
            state: { open: !!this.floating, view: this.currentView, index: index, pinned: this.pinned },
            actions: this.templateActions(index)
        };
        return payload as PrimitiveTemplateContext;
    }

    private templateActions(index: number): { [key: string]: Function } {
        return {
            open: (): void => { this.open(index); },
            close: (): void => { this.close(); },
            next: (): void => { this.next(); },
            previous: (): void => { this.previous(); },
            showList: (): void => { this.showList(); },
            openSource: (): void => { this.activateOpenLink(); }
        };
    }

    private activateOpenLink(): void {
        const anchor: HTMLAnchorElement = this.popupEl ? this.popupEl.querySelector('.e-citation-title-link') : null;
        if (anchor) {
            anchor.click();
        }
    }

    private skeletonLine(width: string): HTMLElement {
        const host: HTMLElement = this.createElement('span', {
            className: 'e-citation-skeleton', attrs: { 'aria-hidden': 'true' }
        });
        host.style.width = width;
        const skeleton: Skeleton = new Skeleton({
            shape: 'Text', width: width, shimmerEffect: this.reducedMotion() ? 'None' : 'Wave'
        });
        skeleton.appendTo(host);
        this.viewControls.push(skeleton);
        return host;
    }

    private reducedMotion(): boolean {
        return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    }

    private dialogLabel(): string {
        const sources: CitationSourceModel[] = this.sources || [];
        const source: CitationSourceModel = sources[this.currentIndex];
        if (this.currentView === 'Detail' && source) {
            return this.formatPair('sourceLive', String(this.currentIndex + 1), String(sources.length))
                .split('{2}').join(source.title || '');
        }
        return this.format('sourcesCount', String(sources.length));
    }

    private destroyViewControls(): void {
        (this.viewControls || []).forEach((control: ViewControl): void => {
            if (control && control.destroy) {
                control.destroy();
            }
        });
        this.viewControls = [];
    }

    private part(tag: string, className: string, text?: string): HTMLElement {
        const element: HTMLElement = this.createElement(tag, className ? { className: className } : {});
        if (text !== undefined) {
            element.textContent = text;
        }
        return element;
    }

    private format(key: string, value: string): string {
        return this.getLocaleString(key).split('{0}').join(value);
    }

    private formatPair(key: string, first: string, second: string): string {
        return this.format(key, first).split('{1}').join(second);
    }
}

export { fromAiSdkSources, fromTextRanges, normalizeSourceUrl, CitationTextRange };

function closeOthers(current: CitationViewerPrimitive): void {
    openRegistry.slice().forEach((other: CitationViewerPrimitive): void => {
        if (other !== current) {
            other.closeSurface('OtherOpened', false);
        }
    });
}

function findAttachment(container: HTMLElement): AttachmentState {
    for (let index: number = 0; index < attachments.length; index++) {
        if (attachments[index as number].container === container) {
            return attachments[index as number];
        }
    }
    return null;
}

function sameAttachOptions(left: CitationAttachOptions, right: CitationAttachOptions): boolean {
    return markerKey(left) === markerKey(right) && String(left.linkFilter || '') === String(right.linkFilter || '') &&
        (left.linkDisplay || '') === (right.linkDisplay || '') && patternKey(left.markerPattern) === patternKey(right.markerPattern);
}

function markerKey(options: CitationAttachOptions): string {
    return JSON.stringify(normalizeMarkers(options.markers));
}

function patternKey(pattern: RegExp | string): string {
    if (pattern instanceof RegExp) {
        return pattern.source + pattern.flags;
    }
    return pattern == null ? '' : String(pattern);
}

function normalizeMarkers(markers: CitationAttachOptions['markers']): string[] {
    if (!markers) {
        return ['Brackets', 'Attributes'];
    }
    if (markers === 'All') {
        return ['Brackets', 'Attributes', 'Links'];
    }
    if (markers === 'Both') {
        return ['Brackets', 'Attributes'];
    }
    if (markers === 'DataAttribute') {
        return ['Attributes'];
    }
    if (typeof markers === 'string') {
        return [markers];
    }
    return markers.slice();
}

function warnForSources(sources: CitationSourceModel[]): void {
    warnDuplicateIndexes(duplicateIndexes(sources));
}

function buildAttachment(state: AttachmentState): void {
    const markers: string[] = normalizeMarkers(state.options.markers);
    const compiled: CitationCompiledPattern = compileMarkerPattern(state.options.markerPattern);
    if (compiled.invalid) {
        warnInvalidMarkerPattern();
    }
    if (markers.indexOf('Brackets') !== -1) {
        attachBrackets(state, compiled);
    }
    if (markers.indexOf('Attributes') !== -1) {
        attachAttributes(state);
    }
    if (markers.indexOf('Links') !== -1) {
        attachLinks(state);
    }
}

function attachBrackets(state: AttachmentState, compiled: CitationCompiledPattern): void {
    const nodes: Text[] = textNodes(state.container);
    nodes.forEach((node: Text): void => {
        if (!node.parentNode || skipped(node)) {
            return;
        }
        const runs: CitationMarkerRun[] = parseMarkers(node.data, compiled.pattern);
        if (!runs.length) {
            return;
        }
        let cursor: number = 0;
        const parent: Node = node.parentNode;
        runs.forEach((run: CitationMarkerRun): void => {
            const resolved: CitationResolvedRun = resolveRun(run, state.sources);
            if (!resolved.sources.length) {
                return;
            }
            parent.insertBefore(document.createTextNode(node.data.slice(cursor, run.start)), node);
            const host: HTMLElement = el('span', { className: 'e-citation-host' });
            parent.insertBefore(host, node);
            const instance: CitationViewerPrimitive = createPill(host, resolved.sources, state.options);
            const unresolved: Text[] = [];
            resolved.unresolvedTexts.forEach((text: string): void => {
                const leftover: Text = document.createTextNode(text);
                parent.insertBefore(leftover, node);
                unresolved.push(leftover);
            });
            state.records.push({
                host: host, instance: instance, keys: run.keys, markerTexts: run.texts,
                restoreNodes: [document.createTextNode(node.data.slice(run.start, run.end))], unresolved: unresolved, handled: []
            });
            cursor = run.end;
        });
        parent.insertBefore(document.createTextNode(node.data.slice(cursor)), node);
        parent.removeChild(node);
    });
}

function attachAttributes(state: AttachmentState): void {
    const elements: HTMLElement[] = [].slice.call(state.container.querySelectorAll('[data-citations]'));
    elements.forEach((element: HTMLElement): void => {
        if (element.closest('.e-citation') || isHandled(state, element)) {
            return;
        }
        const keys: string[] = String(element.getAttribute('data-citations') || '').split(',');
        const sources: CitationSourceModel[] = [];
        keys.forEach((key: string): void => {
            const source: CitationSourceLike = resolveKey(key.trim(), state.sources);
            if (source && sources.indexOf(source as CitationSourceModel) === -1) {
                sources.push(source as CitationSourceModel);
            }
        });
        if (!sources.length) {
            return;
        }
        const host: HTMLElement = el('span', { className: 'e-citation-host' });
        element.parentNode.insertBefore(host, element.nextSibling);
        const instance: CitationViewerPrimitive = createPill(host, sources, state.options);
        state.records.push({
            host: host, instance: instance, keys: keys, markerTexts: [], restoreNodes: [], unresolved: [], handled: [element]
        });
    });
}

function attachLinks(state: AttachmentState): void {
    const anchors: HTMLAnchorElement[] = [].slice.call(state.container.querySelectorAll('a[href]'));
    const qualifying: HTMLAnchorElement[] = anchors.filter((anchor: HTMLAnchorElement): boolean =>
        qualifies(anchor, state) && !isHandled(state, anchor));
    const runs: HTMLAnchorElement[][] = [];
    qualifying.forEach((anchor: HTMLAnchorElement): void => {
        const previous: HTMLAnchorElement[] = runs[runs.length - 1];
        if (previous && linkAdjacent(previous[previous.length - 1], anchor)) {
            previous.push(anchor);
        } else {
            runs.push([anchor]);
        }
    });
    let nextIndex: number = highestIndex(state.sources);
    runs.forEach((run: HTMLAnchorElement[]): void => {
        const sources: CitationSourceModel[] = [];
        run.forEach((anchor: HTMLAnchorElement): void => {
            const normalized: string = normalizeSourceUrl(anchor.getAttribute('href'));
            let source: CitationSourceModel = state.sources.filter((item: CitationSourceModel): boolean =>
                item && normalizeSourceUrl(item.url) === normalized)[0];
            if (!source) {
                nextIndex++;
                source = linkSource(anchor, nextIndex);
                state.sources.push(source);
            } else if (!isFiniteNumber(source.index)) {
                nextIndex++;
                source.index = nextIndex;
            }
            if (sources.indexOf(source) === -1) {
                sources.push(source);
            }
        });
        const display: string = state.options.linkDisplay || 'After';
        const host: HTMLElement = el('span', { className: 'e-citation-host' });
        const restore: Node[] = [];
        if (display === 'Replace') {
            const parent: Node = run[0].parentNode;
            parent.insertBefore(host, run[0]);
            run.forEach((anchor: HTMLAnchorElement, anchorIndex: number): void => {
                if (anchorIndex > 0) {
                    let sibling: Node = host.nextSibling;
                    while (sibling && sibling !== anchor) {
                        const next: Node = sibling.nextSibling;
                        restore.push(sibling);
                        sibling.parentNode.removeChild(sibling);
                        sibling = next;
                    }
                }
                restore.push(anchor);
                anchor.parentNode.removeChild(anchor);
            });
        } else {
            run[run.length - 1].parentNode.insertBefore(host, run[run.length - 1].nextSibling);
        }
        const options: CitationAttachOptions = copyOptions(state.options);
        if (!state.options.pillLabel) {
            options.pillLabel = display === 'Replace' ? 'Title' : 'Index';
        }
        const instance: CitationViewerPrimitive = createPill(host, sources, options);
        state.records.push({
            host: host, instance: instance, keys: [], markerTexts: [], restoreNodes: restore, unresolved: [], handled: run
        });
    });
}

function updateAttachment(state: AttachmentState, sources?: CitationSourceModel[]): CitationAttachment {
    if (sources) {
        state.sources = sources.slice();
    }
    if (state.container && state.container.normalize) {
        state.container.normalize();
    }
    warnForSources(state.sources);
    const kept: PillRecord[] = [];
    state.records.forEach((record: PillRecord): void => {
        if (!record.host || !state.container.contains(record.host)) {
            record.instance.destroy();
            return;
        }
        absorbFollowing(record, state);
        if (record.keys.length) {
            const resolved: CitationSourceModel[] = [];
            record.keys.forEach((key: string): void => {
                const source: CitationSourceLike = resolveKey(key, state.sources);
                if (source && resolved.indexOf(source as CitationSourceModel) === -1) {
                    resolved.push(source as CitationSourceModel);
                }
            });
            if (!sameSources(record.instance.sources, resolved)) {
                record.instance.sources = resolved;
                record.instance.dataBind();
            }
        }
        kept.push(record);
    });
    state.records = kept;
    buildAttachment(state);
    state.attachment.instances = instancesOf(state);
    state.attachment.sources = state.sources;
    return state.attachment;
}

function absorbFollowing(record: PillRecord, state: AttachmentState): void {
    const parent: Node = record.host.parentNode;
    if (!parent || !record.keys.length) {
        return;
    }
    const compiled: CitationCompiledPattern = compileMarkerPattern(state.options.markerPattern);
    let node: Node = record.host.nextSibling;
    const gap: Text[] = [];
    while (node && node.nodeType === Node.TEXT_NODE && /^[\s,]*$/.test(node.textContent || '')) {
        gap.push(node as Text);
        node = node.nextSibling;
    }
    while (node && node.nodeType === Node.TEXT_NODE && record.unresolved.indexOf(node as Text) !== -1) {
        node = node.nextSibling;
    }
    if (!node || node.nodeType !== Node.TEXT_NODE) {
        return;
    }
    const runs: CitationMarkerRun[] = parseMarkers((node as Text).data, compiled.pattern);
    if (!runs.length || runs[0].start !== 0) {
        return;
    }
    const run: CitationMarkerRun = runs[0];
    const resolved: CitationResolvedRun = resolveRun(run, state.sources);
    if (!resolved.sources.length) {
        return;
    }
    gap.forEach((text: Text): void => {
        text.parentNode.removeChild(text);
    });
    const textNode: Text = node as Text;
    run.keys.forEach((key: string): void => {
        record.keys.push(key);
    });
    resolved.unresolvedTexts.forEach((text: string): void => {
        const leftover: Text = document.createTextNode(text);
        parent.insertBefore(leftover, textNode);
        record.unresolved.push(leftover);
    });
    record.restoreNodes.push(document.createTextNode(textNode.data.slice(0, run.end)));
    if (run.end < textNode.data.length) {
        parent.insertBefore(document.createTextNode(textNode.data.slice(run.end)), textNode);
    }
    parent.removeChild(textNode);
}

function destroyAttachment(state: AttachmentState): void {
    state.records.forEach((record: PillRecord): void => {
        record.instance.destroy();
        const parent: Node = record.host.parentNode;
        if (parent) {
            record.restoreNodes.forEach((node: Node): void => {
                parent.insertBefore(node, record.host);
            });
            parent.removeChild(record.host);
        }
        record.unresolved.forEach((node: Text): void => {
            if (node.parentNode) {
                node.parentNode.removeChild(node);
            }
        });
    });
    state.records = [];
    const index: number = attachments.indexOf(state);
    if (index !== -1) {
        attachments.splice(index, 1);
    }
}

function createPill(host: HTMLElement, sources: CitationSourceModel[], options: CitationAttachOptions): CitationViewerPrimitive {
    const model: CitationViewerPrimitiveModel = copyOptions(options);
    model.sources = sources;
    const instance: CitationViewerPrimitive = new CitationViewerPrimitive(model);
    instance.appendTo(host);
    return instance;
}

function copyOptions(options: CitationAttachOptions): CitationViewerPrimitiveModel {
    const model: CitationViewerPrimitiveModel = {};
    const skip: string[] = ['markers', 'markerPattern', 'linkFilter', 'linkDisplay'];
    Object.keys(options || {}).forEach((key: string): void => {
        if (skip.indexOf(key) === -1) {
            (model as { [name: string]: unknown })[key as string] = (options as { [name: string]: unknown })[key as string];
        }
    });
    return model;
}

function instancesOf(state: AttachmentState): CitationViewerPrimitive[] {
    return state.records.map((record: PillRecord): CitationViewerPrimitive => record.instance);
}

function isHandled(state: AttachmentState, element: Element): boolean {
    return state.records.some((record: PillRecord): boolean => record.handled.indexOf(element) !== -1);
}

function sameSources(left: CitationSourceModel[], right: CitationSourceModel[]): boolean {
    const first: CitationSourceModel[] = left || [];
    if (first.length !== right.length) {
        return false;
    }
    for (let index: number = 0; index < first.length; index++) {
        const item: CitationSourceModel = first[index as number];
        const other: CitationSourceModel = right[index as number];
        if (item !== other && (item.id !== other.id || item.index !== other.index || item.url !== other.url)) {
            return false;
        }
    }
    return true;
}

function textNodes(root: HTMLElement): Text[] {
    const found: Text[] = [];
    const walker: TreeWalker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null);
    let node: Node = walker.nextNode();
    while (node) {
        found.push(node as Text);
        node = walker.nextNode();
    }
    return found;
}

function skipped(node: Text): boolean {
    const parent: HTMLElement = node.parentElement;
    if (!parent) {
        return true;
    }
    return !!parent.closest('code, pre, a, button, [contenteditable], .e-citation, .e-citation-host');
}

function qualifies(anchor: HTMLAnchorElement, state: AttachmentState): boolean {
    if (anchor.closest('code, pre, .e-citation')) {
        return false;
    }
    const href: string = anchor.getAttribute('href') || '';
    if (!isSafeUrl(href) || /^(mailto:|tel:)/i.test(href)) {
        return false;
    }
    const filter: CitationAttachOptions['linkFilter'] = state.options.linkFilter || 'External';
    if (filter === 'All') {
        return true;
    }
    if (typeof filter === 'function') {
        return !!filter(anchor);
    }
    try {
        return new URL(href, location.href).host !== location.host;
    } catch (error) {
        return false;
    }
}

function linkAdjacent(left: HTMLAnchorElement, right: HTMLAnchorElement): boolean {
    let node: Node = left.nextSibling;
    while (node && node !== right) {
        if (node.nodeType === Node.TEXT_NODE && !/^[\s,]*$/.test(node.textContent || '')) {
            return false;
        }
        if (node.nodeType !== Node.TEXT_NODE) {
            return false;
        }
        node = node.nextSibling;
    }
    return node === right;
}

function linkSource(anchor: HTMLAnchorElement, index: number): CitationSourceModel {
    const href: string = anchor.getAttribute('href') || '';
    const text: string = (anchor.textContent || '').trim();
    const titleAttr: string = anchor.getAttribute('title') || '';
    const host: string = hostOf(href);
    let title: string = text || titleAttr || host;
    if (text && normalizeSourceUrl(text) === normalizeSourceUrl(href)) {
        title = host;
    }
    return { id: 'link-' + index, index: index, url: href, title: title, siteName: host } as CitationSourceModel;
}

function highestIndex(sources: CitationSourceModel[]): number {
    let highest: number = 0;
    (sources || []).forEach((source: CitationSourceModel): void => {
        if (source && isFiniteNumber(source.index) && source.index > highest) {
            highest = source.index;
        }
    });
    return highest;
}

function siteMark(source: CitationSourceModel, className: string): HTMLElement {
    const mark: HTMLElement = el(isHttpUrl(source && source.iconUrl) ? 'img' : 'span');
    mark.className = className + ' ' + (isHttpUrl(source && source.iconUrl) ? 'e-citation-icon' : 'e-citation-glyph');
    if (mark.tagName === 'IMG') {
        (mark as HTMLImageElement).src = source.iconUrl;
        mark.setAttribute('alt', '');
        mark.setAttribute('referrerpolicy', 'no-referrer');
    } else {
        const site: string = siteOf(source);
        mark.textContent = site ? site.charAt(0).toUpperCase() : '';
        mark.setAttribute('aria-hidden', 'true');
    }
    return mark;
}

function firstTitle(source: CitationSourceModel): string {
    return source && source.title ? source.title : siteOf(source);
}

function locationText(source: CitationSourceModel, text: (key: string) => string): string {
    const parts: string[] = [];
    if (isFiniteNumber(source.page)) {
        parts.push(text('page').split('{0}').join(String(source.page)));
    }
    if (source.section) {
        parts.push(source.section);
    }
    return parts.join(' \u00b7 ');
}

function joinParts(parts: string[]): string {
    return parts.filter((part: string): boolean => !!part).join(' \u00b7 ');
}

function regionCaption(source: CitationSourceModel, text: (key: string) => string): string {
    const regions: CitationDrawableRegion[] = drawableRegions(source, true);
    if (!regions.length) {
        return '';
    }
    const page: number = regions[0].page;
    return page == null ? text('region') : text('regionOnPage').split('{0}').join(String(page));
}

function figureCaption(count: number, page: number, text: (key: string) => string): string {
    if (count > 1 && page != null) {
        return text('regionsOnPage').split('{0}').join(String(count)).split('{1}').join(String(page));
    }
    return page == null ? text('region') : text('regionOnPage').split('{0}').join(String(page));
}

function dateText(value: string | number, locale: string): string {
    const formatted: CitationFormattedDate = formatDate(value, locale);
    return formatted ? formatted.text : '';
}

function escapeText(value: string): string {
    const amp: string = String.fromCharCode(38) + 'amp;';
    const lt: string = String.fromCharCode(38) + 'lt;';
    const gt: string = String.fromCharCode(38) + 'gt;';
    return String(value || '').split('&').join(amp).split('<').join(lt).split('>').join(gt);
}

function clearChildren(element: HTMLElement): void {
    while (element.firstChild) {
        element.removeChild(element.firstChild);
    }
}

function clampIndex(index: number, count: number): number {
    if (!isFiniteNumber(index) || index < 0) {
        return 0;
    }
    if (index >= count) {
        return count - 1;
    }
    return index;
}

function isFiniteNumber(value: number): boolean {
    return typeof value === 'number' && isFinite(value);
}
