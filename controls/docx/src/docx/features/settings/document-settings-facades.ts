/**
 * Public property facades over SettingsPart: {@link ViewSetup} and
 * {@link DocumentSettings}. Stable per-{@link WordDocument} identity via WeakMap.
 *
 * Linked from the owning module after {@link settingsFor} is defined (avoids cycle).
 *
 * @private
 */
import { InvalidArgumentError } from '../../core/errors/docx-error';
import { WordDocument } from '../document/document';
import { AttachedTemplate } from './attached-template';
import { CompatibilityMode } from './compat-settings';
import { getMaintainCompatibilityMode, setMaintainCompatibilityMode } from './save-compat-context';
import { DocumentViewType } from './settings-children';
import { ZoomSettings, ZoomType, ZoomTypeWire } from './zoom';
import { DocumentProtection, DocumentProtectionFlags } from './document-protection';
import { editFromProtectionType, ProtectionType, protectionTypeFromEdit } from './protection-type';

/** Minimal SettingsPart surface used by public facades. */
export interface SettingsPartFacadeHost {
    readonly documentProtectionNode: DocumentProtection | undefined;
    documentProtection: DocumentProtectionFlags | undefined;
    markDocumentProtectionChanged(): void;
    trackRevisions: boolean | undefined;
    defaultTabStop: number | undefined;
    view(): { asDocumentViewType(): DocumentViewType | undefined } | undefined;
    setView(value: DocumentViewType | string | undefined): void;
    zoom: ZoomSettings | undefined;
    compatibilityMode: string | undefined;
    displayBackgroundShape: boolean | undefined;
    readonly attachedTemplate: AttachedTemplate | undefined;
}

/** Default `w:view` when the element is absent (Word print layout). */
const DEFAULT_DOCUMENT_VIEW: DocumentViewType.PrintLayout = DocumentViewType.PrintLayout;
/** Default zoom percent when `w:zoom` is absent (matches createDefault). */
const DEFAULT_ZOOM_PERCENT: number = 100;
/** Default tab stop in points when `w:defaultTabStop` is absent (0.5 in). */
const DEFAULT_TAB_STOP_POINTS: number = 36;

function requireFiniteNonNegative(name: string, value: number): void {
    if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
        throw new InvalidArgumentError(`${name} must be a finite non-negative number`);
    }
}

function zoomTypeFromWire(wire: ZoomTypeWire | undefined): ZoomType {
    if (wire === undefined) {
        return ZoomType.None;
    }
    switch (wire) {
    case 'none':
        return ZoomType.None;
    case 'fullPage':
        return ZoomType.FullPage;
    case 'bestFit':
        return ZoomType.BestFit;
    case 'textFit':
        return ZoomType.TextFit;
    default:
        return ZoomType.None;
    }
}

function compatibilityModeFromWire(wire: string | undefined): CompatibilityMode {
    if (wire === CompatibilityMode.Word2003) {
        return CompatibilityMode.Word2003;
    }
    if (wire === CompatibilityMode.Word2007) {
        return CompatibilityMode.Word2007;
    }
    if (wire === CompatibilityMode.Word2010) {
        return CompatibilityMode.Word2010;
    }
    if (wire === CompatibilityMode.Word2013) {
        return CompatibilityMode.Word2013;
    }
    // Absent or unknown → Word 2013 (createDefault / modern Word default).
    return CompatibilityMode.Word2013;
}

let settingsForRef: ((document: WordDocument) => SettingsPartFacadeHost) | undefined;
let registerSettingsFeatureRef: (() => void) | undefined;
let attachedTemplateTargetRef: ((document: WordDocument) => string | undefined) | undefined;

/**
 * Bind SettingsPart accessors from the settings feature entry (call once after
 * `settingsFor` is defined).
 *
 * @param {Function} deps - The deps.
 * @returns {void} Nothing is returned.
 * @private
 */
export function bindDocumentSettingsFacades(deps: {
    settingsFor: (document: WordDocument) => SettingsPartFacadeHost;
    registerSettingsFeature: () => void;
    attachedTemplateTarget: (document: WordDocument) => string | undefined;
}): void {
    settingsForRef = deps.settingsFor;
    registerSettingsFeatureRef = deps.registerSettingsFeature;
    attachedTemplateTargetRef = deps.attachedTemplateTarget;
}

function settingsFor(document: WordDocument): SettingsPartFacadeHost {
    if (settingsForRef === undefined) {
        throw new InvalidArgumentError('Document settings facades are not bound; load @syncfusion/ej2-docx settings feature first');
    }
    return settingsForRef(document);
}

/**
 * Document view and zoom configuration.
 *
 * @public
 */
export class ViewSetup {
    private readonly document: WordDocument;

    /**
     * @param {WordDocument} document - The document.
     * @private
     */
    constructor(document: WordDocument) {
        this.document = document;
    }

    /**
     * Gets or sets the view used when the document is opened in Microsoft Word.
     *
     * @public
     */
    get documentViewType(): DocumentViewType {
        const view: { asDocumentViewType(): DocumentViewType; } = settingsFor(this.document).view();
        if (view === undefined) {
            return DEFAULT_DOCUMENT_VIEW;
        }
        const known: DocumentViewType = view.asDocumentViewType();
        return known === undefined ? DEFAULT_DOCUMENT_VIEW : known;
    }

    set documentViewType(value: DocumentViewType) {
        settingsFor(this.document).setView(value);
    }

    /**
     * Gets or sets how the document view is fitted in the application window.
     *
     * @public
     */
    get zoomType(): ZoomType {
        const zoom: ZoomSettings = settingsFor(this.document).zoom;
        return zoomTypeFromWire(zoom === undefined ? undefined : zoom.type());
    }

    set zoomType(value: ZoomType) {
        const part: SettingsPartFacadeHost = settingsFor(this.document);
        const existing: ZoomSettings = part.zoom;
        if (existing === undefined) {
            part.zoom = ZoomSettings.create(DEFAULT_ZOOM_PERCENT, value);
            return;
        }
        existing.setType(value);
        part.zoom = existing;
    }

    /**
     * Gets or sets the document zoom percentage.
     *
     * @public
     */
    get zoomPercent(): number {
        const zoom: ZoomSettings = settingsFor(this.document).zoom;
        if (zoom === undefined) {
            return DEFAULT_ZOOM_PERCENT;
        }
        const percent: number = zoom.percent();
        return percent === undefined ? DEFAULT_ZOOM_PERCENT : percent;
    }

    set zoomPercent(value: number) {
        requireFiniteNonNegative('zoomPercent', value);
        const part: SettingsPartFacadeHost = settingsFor(this.document);
        const existing: ZoomSettings = part.zoom;
        if (existing === undefined) {
            part.zoom = ZoomSettings.create(value, ZoomType.None);
            return;
        }
        existing.setPercent(value);
        part.zoom = existing;
    }
}

/**
 * Focused document compatibility and display settings.
 *
 * @public
 */
export class DocumentSettings {
    private readonly document: WordDocument;

    /**
     * @param {WordDocument} document - The document.
     * @private
     */
    constructor(document: WordDocument) {
        this.document = document;
    }

    /**
     * Gets or sets the Word compatibility mode for this document.
     *
     * @public
     */
    get compatibilityMode(): CompatibilityMode {
        return compatibilityModeFromWire(settingsFor(this.document).compatibilityMode);
    }

    set compatibilityMode(value: CompatibilityMode) {
        settingsFor(this.document).compatibilityMode = value;
    }

    /**
     * Gets or sets a value indicating whether to preserve the compatibility mode of the input Word document.
     *
     * @default false
     *
     * @remarks
     * `true` preserves the compatibility mode of the input document.
     * `false` determines the compatibility mode based on the save format.
     *
     * @public
     */
    get maintainCompatibilityMode(): boolean {
        return getMaintainCompatibilityMode(this.document);
    }

    set maintainCompatibilityMode(value: boolean) {
        setMaintainCompatibilityMode(this.document, value === true);
    }

    /**
     * Gets a value indicating whether information about imported list styles is preserved in the document.
     *
     * Returns whether imported list style information is currently maintained.
     *
     * The default value is `false`.
     *
     * @public
     */
    get maintainImportedListCache(): boolean {
        return this.document.maintainImportedListCacheValue;
    }

    /**
     * Sets a value indicating whether information about imported list styles is preserved in the document.
     *
     * Specifies whether imported list style information should be preserved for future cloning and merge operations.
     *
     * This property helps maintain list style information when merging or cloning content from multiple documents.
     * Preserving this information can help avoid duplicate list styles and maintain list restart behavior.
     *
     * When set to `true`, imported list style information is preserved in the document.
     *
     * When set to `false`, imported list style information is not maintained.
     *
     * ```typescript
     * let sourceDocument: WordDocument = WordDocument.open(sourceData);
     * let destinationDocument: WordDocument = WordDocument.open(destinationData);
     * destinationDocument.settings.maintainImportedListCache = true;
     * for (let i = 0; i < sourceDocument.sections.count; i++) {
     *     let section = sourceDocument.sections[i];
     *     for (let j = 0; j < section.body.items.count; j++) {
     *         destinationDocument.lastSection.body.items.add(section.body.items[j].clone());
     *     }
     * }
     *
     * destinationDocument.settings.maintainImportedListCache = false;
     *
     * destinationDocument.save('Output.docx');
     * ```
     *
     * @param {boolean} value - `true` to preserve imported list style information; otherwise, `false`.
     * @public
     */
    set maintainImportedListCache(value: boolean) {
        this.document.maintainImportedListCacheValue = value === true;
        if (value !== true) {
            this.document.importedListCache = undefined;
        }
    }

    /**
     * Gets or sets whether document background shapes are displayed
     *.
     *
     * @public
     */
    get displayBackgrounds(): boolean {
        const value: boolean = settingsFor(this.document).displayBackgroundShape;
        return value === true;
    }

    set displayBackgrounds(value: boolean) {
        // Omission represents the default (false); remove the element when false.
        settingsFor(this.document).displayBackgroundShape = value ? true : undefined;
    }
}

const viewSetups: WeakMap<WordDocument, ViewSetup> = new WeakMap<WordDocument, ViewSetup>();
const documentSettingsMap: WeakMap<WordDocument, DocumentSettings> = new WeakMap<WordDocument, DocumentSettings>();

/**
 * Stable {@link ViewSetup} for `document`.
 *
 * @param {WordDocument} document - The document.
 * @returns {ViewSetup} The result.
 * @private
 */
export function viewSetupFor(document: WordDocument): ViewSetup {
    if (registerSettingsFeatureRef !== undefined) {
        registerSettingsFeatureRef();
    }
    const cached: ViewSetup = viewSetups.get(document);
    if (cached !== undefined) {
        return cached;
    }
    const setup: ViewSetup = new ViewSetup(document);
    viewSetups.set(document, setup);
    return setup;
}

/**
 * Stable {@link DocumentSettings} for `document`.
 *
 * @param {WordDocument} document - The document.
 * @returns {DocumentSettings} The result.
 * @private
 */
export function documentSettingsFor(document: WordDocument): DocumentSettings {
    if (registerSettingsFeatureRef !== undefined) {
        registerSettingsFeatureRef();
    }
    const cached: DocumentSettings = documentSettingsMap.get(document);
    if (cached !== undefined) {
        return cached;
    }
    const settings: DocumentSettings = new DocumentSettings(document);
    documentSettingsMap.set(document, settings);
    return settings;
}

/**
 * `restrictFormatting` set before any protection type exists. DocIO keeps the flag on the
 * document and only serializes it together with a protection type, so it is applied by the
 * next {@link WordDocument.protect} / `protectionType` assignment.
 */
const pendingRestrictFormatting: WeakMap<WordDocument, boolean> = new WeakMap<WordDocument, boolean>();

function protectionTypeOf(document: WordDocument): ProtectionType {
    const node: DocumentProtection = settingsFor(document).documentProtectionNode;
    return node === undefined ? ProtectionType.NoProtection : protectionTypeFromEdit(node.flags().edit);
}

function requireProtectionType(value: ProtectionType): void {
    if (value !== ProtectionType.AllowOnlyRevisions && value !== ProtectionType.AllowOnlyComments &&
        value !== ProtectionType.AllowOnlyFormFields && value !== ProtectionType.AllowOnlyReading &&
        value !== ProtectionType.NoProtection) {
        throw new InvalidArgumentError('protection type must be a ProtectionType value');
    }
}

/**
 * Applies a protection type the way DocIO's `ProtectionType` setter does: enforcement follows the
 * type, `AllowOnlyRevisions` turns on track changes, and `NoProtection` removes the element
 * (DocIO writes no `w:documentProtection` without a type).
 *
 * @param {WordDocument} document - The document whose settings are updated.
 * @param {ProtectionType} type - The protection type to apply.
 * @returns {void} Nothing is returned.
 */
function applyProtectionType(document: WordDocument, type: ProtectionType): void {
    const settings: SettingsPartFacadeHost = settingsFor(document);
    if (type === ProtectionType.NoProtection) {
        settings.documentProtection = undefined;
        return;
    }
    const existing: DocumentProtection = settings.documentProtectionNode;
    let formatting: boolean | undefined;
    if (existing !== undefined) {
        formatting = existing.flags().formatting;
    } else {
        formatting = pendingRestrictFormatting.get(document) === true ? true : undefined;
        pendingRestrictFormatting.delete(document);
    }
    settings.documentProtection = { edit: editFromProtectionType(type), formatting: formatting, enforcement: true };
    if (type === ProtectionType.AllowOnlyRevisions) {
        document.trackChanges = true;
    }
}

let facadesRegistered: boolean = false;

/**
 * Install WordDocument property facades for settings-backed members.
 * Idempotent; call from the settings feature entry after binding accessors.
 *
 * @returns {void} Nothing is returned.
 * @private
 */
export function registerDocumentSettingsFacades(): void {
    if (facadesRegistered) {
        return;
    }
    facadesRegistered = true;
    if (registerSettingsFeatureRef !== undefined) {
        registerSettingsFeatureRef();
    }

    Object.defineProperty(WordDocument.prototype, 'viewSetup', {
        configurable: true,
        enumerable: false,
        get(this: WordDocument): ViewSetup {
            return viewSetupFor(this);
        }
    });

    Object.defineProperty(WordDocument.prototype, 'settings', {
        configurable: true,
        enumerable: false,
        get(this: WordDocument): DocumentSettings {
            return documentSettingsFor(this);
        }
    });

    Object.defineProperty(WordDocument.prototype, 'trackChanges', {
        configurable: true,
        enumerable: false,
        get(this: WordDocument): boolean {
            return settingsFor(this).trackRevisions === true;
        },
        set(this: WordDocument, value: boolean): void {
            // Omission represents default off.
            settingsFor(this).trackRevisions = value ? true : undefined;
        }
    });

    Object.defineProperty(WordDocument.prototype, 'protectionType', {
        configurable: true,
        enumerable: false,
        get(this: WordDocument): ProtectionType {
            return protectionTypeOf(this);
        },
        set(this: WordDocument, value: ProtectionType): void {
            requireProtectionType(value);
            applyProtectionType(this, value);
        }
    });

    Object.defineProperty(WordDocument.prototype, 'restrictFormatting', {
        configurable: true,
        enumerable: false,
        get(this: WordDocument): boolean {
            const node: DocumentProtection = settingsFor(this).documentProtectionNode;
            return node === undefined ? pendingRestrictFormatting.get(this) === true : node.flags().formatting === true;
        },
        set(this: WordDocument, value: boolean): void {
            const settings: SettingsPartFacadeHost = settingsFor(this);
            const node: DocumentProtection = settings.documentProtectionNode;
            if (node === undefined) {
                pendingRestrictFormatting.set(this, value === true);
                return;
            }
            const flags: DocumentProtectionFlags = node.flags();
            settings.documentProtection = {
                edit: flags.edit,
                formatting: value === true ? true : undefined,
                enforcement: flags.enforcement
            };
        }
    });

    Object.defineProperty(WordDocument.prototype, 'protect', {
        value(this: WordDocument, type: ProtectionType, password?: string): void {
            requireProtectionType(type);
            const settings: SettingsPartFacadeHost = settingsFor(this);
            const existing: DocumentProtection = settings.documentProtectionNode;
            // DocIO: changing existing protection that has a stored password requires that password.
            if (existing !== undefined && protectionTypeOf(this) !== ProtectionType.NoProtection && existing.hasPassword()) {
                existing.requirePassword(password);
            }
            applyProtectionType(this, type);
            if (type !== ProtectionType.NoProtection) {
                const node: DocumentProtection = settings.documentProtectionNode;
                node.setPassword(password);
                settings.markDocumentProtectionChanged();
            }
        },
        writable: true,
        configurable: true
    });

    Object.defineProperty(WordDocument.prototype, 'defaultTabStop', {
        configurable: true,
        enumerable: false,
        get(this: WordDocument): number {
            const value: number = settingsFor(this).defaultTabStop;
            return value === undefined ? DEFAULT_TAB_STOP_POINTS : value;
        },
        set(this: WordDocument, value: number): void {
            requireFiniteNonNegative('defaultTabStop', value);
            settingsFor(this).defaultTabStop = value;
        }
    });

    Object.defineProperty(WordDocument.prototype, 'attachedTemplate', {
        configurable: true,
        enumerable: false,
        get(this: WordDocument): AttachedTemplate | undefined {
            const template: AttachedTemplate = settingsFor(this).attachedTemplate;
            if (template === undefined) {
                return undefined;
            }
            // Resolve relationship target when available (read-only surface).
            if (attachedTemplateTargetRef !== undefined) {
                void attachedTemplateTargetRef(this);
            }
            return template;
        }
    });
}
