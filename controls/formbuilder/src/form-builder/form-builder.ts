import { BaseEventArgs, Collection, Component, createElement, EmitType, Event, INotifyPropertyChanged, L10n, NotifyPropertyChanges, Property, ModuleDeclaration, Complex } from '@syncfusion/ej2-base';
import { Button } from '@syncfusion/ej2-buttons';
import { DropDownButton, ItemModel } from '@syncfusion/ej2-splitbuttons';
import { InPlaceEditor } from '@syncfusion/ej2-inplace-editor';
import { LeftPane, mergePalette, simpleModeHiddenTypes } from './components/layout/left-pane';
import { MainSection } from './components/layout/main-section';
import { RightPane } from './components/layout/right-pane';
import { ImportSchemaDialog } from './components/layout/import-schema-dialog';
import { defaultPalette } from './default-palette';
import { isPageNode, LocalNavigator } from './types/form-schema';
import { WidgetConfig } from './types/component-properties';
import { CustomFormTemplate, PropertyDefinition, ToolboxCategory } from './model/base';
import { DesignToolbarSettings, ToolbarOrientation, ToolbarPosition } from './model/design-toolbar-settings';
import { defaultLocale } from './config/locale';
import defaultTemplates from './default-template';
import { FieldDataType, FormNode, FormSchema, Schema, PageNode, LayoutNode } from '@syncfusion/ej2-form-renderer';
import { FormWidgetType } from './model/base';
import { defaultFormSchema, isDefaultFormSchema } from './context/default-form-schema';
import { insertAtRoot, insertAtNested, insertAfterById, insertBeforeById, removeById, removeEmptyResizeTables, removeEmptyResizeTablesWithCommands, reorderRoot, reorderNested, moveById, moveNestedById, switchWidgetType } from './utils/schema-mutations';
import { applyCommand, createCollectionReplaceCommand, findFieldLocation, getFieldIdsAtLocation, FieldLocation, BatchCommand, InsertCommand, MoveCommand, RemoveCommand, ReorderCommand, SchemaMetadataCommand, SwitchWidgetCommand, UndoRedoCommand } from './utils/schema-mutations';
import { SchemaState, UndoRedoManager } from './utils/undo-redo-manager';
import { mapPropertiesToWidget, filterWidgetProperties, updateWidgetById, PendingDropContext, PendingWidgetSwitch } from './utils/property-mapping';
import { ClipboardHelper } from './utils/clipboard-helper';
import { generateId, generateName, splitSchema, UnifiedSchema } from '@syncfusion/ej2-form-renderer';
import componentProperties from './config/component-properties';
import formSetting from './config/form-setting';
import { importSplitSchemas } from './import/schema-import-utils';
import { FormBuilderModel } from './form-builder-model';
import { ToolboxItemSetting, AIAssistantSettings, AIAssistantPromptRequestArgs } from './model/base';
import { AIAssistantSettingsModel, ToolboxItemSettingModel } from './model/base-model';
import { AiAssistantHost, AIAssistance } from './ai-assistance';
import { InlineEditingHost, InlineEditingOwner } from './inline-editing';
import { calculateResizeUnits, FieldResizeResult, resizeFieldInSchema } from './utils/field-resize';
import { DesignToolbarSettingsModel } from './model/design-toolbar-settings-model';

/* eslint-disable @typescript-eslint/no-explicit-any */

// eslint-disable-next-line jsdoc/require-jsdoc
function nestedFieldLocation(
    parentId: string,
    cellInfo?: { row?: number; col?: number; tabIndex?: number }
): FieldLocation {
    if (cellInfo && typeof cellInfo.tabIndex === 'number') {
        return { kind: 'tab', parentId: parentId, tabIndex: cellInfo.tabIndex };
    }
    if (cellInfo && typeof cellInfo.row === 'number' && typeof cellInfo.col === 'number') {
        return { kind: 'cell', parentId: parentId, row: cellInfo.row, col: cellInfo.col };
    }
    return { kind: 'children', parentId: parentId };
}

// eslint-disable-next-line jsdoc/require-jsdoc
function sameFieldLocation(first: FieldLocation, second: FieldLocation): boolean {
    if (first.kind !== second.kind || first.parentId !== second.parentId) {
        return false;
    }
    if (first.kind === 'cell' && second.kind === 'cell') {
        return first.row === second.row && first.col === second.col;
    }
    if (first.kind === 'tab' && second.kind === 'tab') {
        return first.tabIndex === second.tabIndex;
    }
    return true;
}

// eslint-disable-next-line jsdoc/require-jsdoc
function dropIndex(
    schema: FormSchema,
    location: FieldLocation,
    targetIndex?: number | null,
    position?: 'before' | 'after' | null
): number {
    const length: number = getFieldIdsAtLocation(schema, location).length;
    if (typeof targetIndex !== 'number' || targetIndex < 0 || targetIndex >= length) {
        if (location.kind === 'root') {
            const components: FormNode[] = schema.components || [];
            const last: FormNode | undefined = components[components.length - 1];
            return last && last.type === 'button' && last.buttonType === 'submit'
                ? Math.max(0, components.length - 1)
                : components.length;
        }
        return length;
    }
    return position === 'after' ? targetIndex + 1 : targetIndex;
}

/**
 * Event arguments for the field drag-start event.
 */
export interface FieldDragStartEventArgs extends BaseEventArgs {
    /**
     * Provides the name assigned to the form field.
     */
    componentName: string | null;
    /**
     * Provides the component type of the form field.
     */
    componentType: string;
    /**
     * Provides the id of the source container from which the form field is dragged.
     */
    sourceContainerId: string;
    /**
     * Indicates whether the form field is nested within a layout container.
     */
    isNested: boolean;
}

/**
 * Event arguments for the field drag-over event.
 */
export interface FieldDragOverEventArgs extends BaseEventArgs {
    /**
     * Indicates whether the form field is nested within a layout container.
     */
    isNested: boolean;
}

/**
 * Event arguments for the field drop event.
 */
export interface FieldDroppedEventArgs extends BaseEventArgs {
    /**
     * Provides the name assigned to the form field.
     */
    componentName: string;
    /**
     * Indicates whether the form field was reordered.
     */
    isReordered: boolean;
    /**
     * Provides the component type of the form field.
     */
    componentType: string;
    /**
     * Provides the id of the source container from which the form field is dragged.
     */
    sourceContainerId: string;
    /**
     * Provides the id of the target container into which the form field is dropped.
     */
    targetContainerId: string;
}

/**
 * Event arguments for the field property-changed event.
 */
export interface PropertyChangedEventArgs extends BaseEventArgs {
    /**
     * Provides the name of the property that was changed.
     */
    propertyName: string;
    /**
     * Provides the new value of the changed property.
     */
    propertyValue: any;
    /**
     * Provides the name of the field to which the property belongs.
     */
    fieldName: string;
}

/**
 * The Form Builder component provides an interface for creating a form structure and
 * rendering a fully functional, Syncfusion-based form in your application from the
 * exported form schema. It handles field mapping, conditional visibility/disabling,
 * expression evaluation, custom validation, and data submission.
 *
 * ```typescript
 * let builder: FormBuilder = new FormBuilder({ });
 * builder.appendTo('#container');
 * ```
 */
@NotifyPropertyChanges
export class FormBuilder extends Component<HTMLElement> implements INotifyPropertyChanged {
    /**
     * Specifies the locale for the Form Builder.
     * Supports culture-specific localization for different languages and regions.
     *
     * @default 'en-US'
     */
    @Property('en-US')
    public locale: string;

    /**
     * Enables or disables the export functionality of the Form Builder.
     * When enabled, users can export the form schema as JSON.
     *
     * @default true
     */
    @Property(true)
    public allowExport: boolean;

    /**
     * Enables or disables the importing of the form schema from the default file uploader.
     *
     * @default false
     */
    @Property(false)
    public enableFileUploadImport: boolean;

    /**
     * Enables or disables the preview mode of the Form Builder.
     * When enabled, users can preview how the form will appear to end users.
     *
     * @default true
     */
    @Property(true)
    public enablePreview: boolean;

    /**
     * Enables or disables persistence of the Form Builder state.
     * When enabled, the builder state and form schema are persisted across sessions.
     *
     * @default false
     */
    @Property(false)
    public enablePersistence: boolean;

    /**
     * Enables or disables right-to-left (RTL) text direction rendering.
     * Use this for languages and locales that require RTL text direction.
     *
     * @default false
     */
    @Property(false)
    public enableRtl: boolean;

    /**
     * Enables or disables the inline editing functionality in the form fields of the Form Builder
     *
     * @default false
     */
    @Property(false)
    public enableInlineEditing: boolean;

    /**
     * Specifies the current builder mode, which determines the interface complexity and available features.
     * 'Simple' mode provides a simplified interface for basic form creation.
     * 'Developer' mode provides advanced features and full control over the form schema.
     *
     * @default 'Developer'
     */
    @Property('Developer')
    public mode: 'Simple' | 'Developer';

    /**
     * Specifies custom form templates for rendering components in the builder.
     * Allows default templates to be overridden with custom HTML and styling.
     *
     * @default null
     */
    @Property(null)
    public formTemplates: CustomFormTemplate[] | null;

    /**
     * Specifies custom toolbox configuration for the Form Builder component palette.
     * Allows customizing which components are available and how they are organized.
     *
     * @default null
     */
    @Property(null)
    public toolboxCategories: ToolboxCategory[] | null;

    /**
     * Specifies the collection of toolbox items shown in the Form Builder component toolbox.
     * Each item defines a component that can be dragged onto the form canvas.
     * Use this property to customize the toolbox items and render custom components using templates.
     *
     * @default []
     */
    @Collection<ToolboxItemSettingModel>([], ToolboxItemSetting)
    public toolboxItems: ToolboxItemSettingModel[];

    /**
     * Specifies the settings applied to the AI AssistView hosted by Form Builder.
     *
     * @default null
     */
    @Complex<AIAssistantSettingsModel>({}, AIAssistantSettings)
    public aiAssistantSettings: AIAssistantSettingsModel;

    /**
     * Specifies the form schema to be loaded and edited in the Form Builder.
     * It can be provided as a JSON string, an object, or a Schema interface instance.
     *
     * @default null
     */
    @Property(null)
    public schema: Schema | string | Record<string, unknown> | null;

    /**
     * Triggers when the hosted AI AssistView raises promptRequest.
     *
     * @event aiAssistantPromptRequest
     */
    @Event()
    public aiAssistantPromptRequest: EmitType<AIAssistantPromptRequestArgs>;

    /**
     * Event triggered when a drag operation starts on a form field in the Form Builder.
     * Provides information about the field being dragged and its drag context.
     *
     * @event onFieldDragStarted
     */
    @Event()
    public onFieldDragStarted: EmitType<FieldDragStartEventArgs>;

    /**
     * Event triggered while a drag operation is in progress over a valid drop target in the Form Builder.
     * Useful for providing visual feedback during drag operations.
     *
     * @event onFieldDragOver
     */
    @Event()
    public onFieldDragOver: EmitType<FieldDragOverEventArgs>;

    /**
     * Event triggered when a form field is successfully dropped onto a target in the Form Builder.
     * Provides information about the dropped field and its new position.
     *
     * @event onFieldDropped
     */
    @Event()
    public onFieldDropped: EmitType<FieldDroppedEventArgs>;

    /**
     * Specifies whether to enable the sanitization of untrusted HTML in custom widget string/script templates.
     *
     * @default false
     */
    @Property(false)
    public enableHtmlSanitizer: boolean;

    /**
     * Specifies the position and orientation of the design toolbar in the central design canvas of Form Builder.
     *
     * @default { orientation: 'Horizontal', position: 'BottomCenter' }
     */
    @Complex<DesignToolbarSettingsModel>({ orientation: 'Horizontal', position: 'BottomCenter' }, DesignToolbarSettings)
    public designToolbarSettings: DesignToolbarSettingsModel;

    /**
     * Event triggered when a property of a form field is successfully changed in the Form Builder.
     * Provides information about the changed property and the affected field.
     *
     * @event onFieldPropertyChanged
     */
    @Event()
    public onFieldPropertyChanged: EmitType<PropertyChangedEventArgs>;

    private aiAssistanceModule: AIAssistance | null;

    private leftPane: LeftPane | null;
    private selectedTreeTab: boolean = false;
    private mainSection: MainSection | null;
    private rightPane: RightPane | null;
    private inlineEditingHost: InlineEditingHost | null = null;
    private currentSchema: FormSchema;
    private undoRedoManager: UndoRedoManager;
    private activeFieldId: string | null;

    private activeFieldWrapper: HTMLElement | null;

    private pendingComponent: FormNode | null;

    private pendingDropContext: PendingDropContext | null;

    private pendingWidgetSwitch: PendingWidgetSwitch | null;

    private editingField: FormNode | null;

    private modeDropDownButton: DropDownButton | null;

    private modeDropDownHost: HTMLElement | null;

    private titleInPlaceEditor: InPlaceEditor | null;

    private titleInPlaceEditorHost: HTMLElement | null;

    private exportSeparator: HTMLElement | null;
    private exportJsonButton: Button | null;

    private importButton: Button | null;

    private importSchemaDialog: ImportSchemaDialog | null;

    private l10n: L10n;

    private copiedFieldRef: FormNode | null;

    private hasClipboardData: boolean;

    private isLeftPaneCollapsed: boolean;

    private isRightPaneCollapsed: boolean;

    private isMobile: boolean;

    private isLeftPaneHovered: boolean;

    private isRightPaneHovered: boolean;

    private containerWidth: number;

    private windowResizeHandler: (() => void) | null;

    private undoRedoKeydownHandler: ((event: KeyboardEvent) => void) | null;

    private resizeDebounceTimer: number | null;

    private leftPaneHoverTimeout: number | null;
    private rightPaneHoverTimeout: number | null;

    private leftPaneToggleHost: HTMLElement | null;
    private rightPaneToggleHost: HTMLElement | null;

    private mobileLeftPaneToggleHost: HTMLElement | null;
    private mobileRightPaneToggleHost: HTMLElement | null;

    private sidebarOverlay: HTMLElement | null;

    private contentTouchGuard: {
        el: HTMLElement;
        handler: (e: TouchEvent) => void;
        opts: AddEventListenerOptions;
        detach: () => void;
    } | null = null;
    private isDropBatching: boolean;

    private hasPendingDropBatchRender: boolean;

    private dirtyKeys: { fieldId: string; propertyKey: string }[];

    private hasExplicitFormTemplates: boolean;

    private warnedDesignToolbarCombos: string[];
    private resolvedDesignToolbarSettings: DesignToolbarSettings;

    private aiAssistantHost: AiAssistantHost | null;
    private aiAssistanceInjected: boolean = false;

    // eslint-disable-next-line jsdoc/require-param, valid-jsdoc
    /**
     * @private
     */
    constructor(options?: FormBuilderModel, element?: string | HTMLDivElement) {
        super(options, <string | HTMLDivElement>element);
        this.hasExplicitFormTemplates = !!options && options.formTemplates !== undefined && options.formTemplates !== null;
        this.allowExport = this.allowExport = options && options.allowExport !== undefined ? options.allowExport : true;
        this.enablePreview = options && options.enablePreview !== undefined ? options.enablePreview : true;
        this.activeFieldId = null;
        this.activeFieldWrapper = null;
        this.pendingComponent = null;
        this.copiedFieldRef = null;
        this.hasClipboardData = false;
        this.modeDropDownButton = null;
        this.modeDropDownHost = null;
        this.titleInPlaceEditor = null;
        this.titleInPlaceEditorHost = null;
        this.exportSeparator = null;
        this.exportJsonButton = null;
        this.importButton = null;
        this.importSchemaDialog = null;
        this.pendingComponent = null;
        this.pendingDropContext = null;
        this.pendingWidgetSwitch = null;
        this.editingField = null;
        this.isLeftPaneCollapsed = false;
        this.isRightPaneCollapsed = false;
        this.isMobile = false;
        this.isLeftPaneHovered = false;
        this.isRightPaneHovered = false;
        this.containerWidth = 0;
        this.windowResizeHandler = null;
        this.undoRedoKeydownHandler = null;
        this.resizeDebounceTimer = null;
        this.leftPaneHoverTimeout = null;
        this.rightPaneHoverTimeout = null;
        this.leftPaneToggleHost = null;
        this.rightPaneToggleHost = null;
        this.mobileLeftPaneToggleHost = null;
        this.mobileRightPaneToggleHost = null;
        this.sidebarOverlay = null;
        this.contentTouchGuard = null;
        this.isDropBatching = false;
        this.hasPendingDropBatchRender = false;
        this.dirtyKeys = [];
        this.warnedDesignToolbarCombos = [];
        this.resolvedDesignToolbarSettings = this.resolveDesignToolbarSettings(this.designToolbarSettings);
    }

    // eslint-disable-next-line valid-jsdoc
    /**
     * @private
     */
    protected preRender(): void {
        if (!this.resolvedDesignToolbarSettings) {
            this.resolvedDesignToolbarSettings = this.resolveDesignToolbarSettings(this.designToolbarSettings);
        }
        this.element.setAttribute('aria-label', 'Form Builder');

        if (this.enableRtl) {
            this.element.classList.add('e-rtl');
        } else {
            this.element.classList.remove('e-rtl');
        }

        this.schemaUpdate();
    }

    private schemaUpdate(): void {
        if (this.schema) {
            if (typeof this.schema === 'string') {
                try {
                    const merged: FormSchema = importSplitSchemas(this.schema, defaultFormSchema());
                    this.currentSchema = merged;
                } catch (e) {
                    this.currentSchema = defaultFormSchema();
                }
            } else {
                const plain: any = this.schema as Record<string, unknown>;
                if (plain && Array.isArray((plain as any).components)) {
                    // Builder-format schema (components with page/layout nodes):
                    // accepted as-is to preserve page nodes the universal
                    // importer would drop.
                    this.currentSchema = {
                        version: String((plain as any).version || defaultFormSchema().version),
                        components: (plain as any).components.slice(),
                        settings: (plain as any).settings || defaultFormSchema().settings
                    } as FormSchema;
                } else {
                    const merged: FormSchema = importSplitSchemas(JSON.stringify(this.schema), defaultFormSchema());
                    this.currentSchema = merged;
                }
            }
        } else {
            if (this.enablePersistence && this.currentSchema !== null && !isDefaultFormSchema(this.currentSchema)) {
                // eslint-disable-next-line no-self-assign
                this.currentSchema = this.currentSchema;
            } else {
                this.currentSchema = defaultFormSchema();
            }
        }
        this.normalizeValidationSettings();
    }

    // eslint-disable-next-line jsdoc/require-param, valid-jsdoc
    /**
     * @private
     */
    protected render(preserveUndoRedoHistory: boolean = false): void {
        this.l10n = new L10n('formbuilder', defaultLocale, this.locale);
        this.element.innerHTML = '';
        this.bindUndoRedoKeyboardShortcuts();

        if (!preserveUndoRedoHistory || !this.undoRedoManager) {
            this.undoRedoManager = new UndoRedoManager(100);
            this.undoRedoManager.onUndoRedoStateChange((canUndo: boolean, canRedo: boolean) => {
                this.updateToolbarUndoRedoState(canUndo, canRedo);
            });
            this.undoRedoManager.pushState(this.currentSchema);
        }

        this.aiAssistantHost = this.aiAssistanceInjected ? new AiAssistantHost(this as any) : null;
        const wrapper: HTMLElement = createElement('div', {
            className: 'builder-container'
        });
        wrapper.classList.add('e-component');
        wrapper.style.minWidth = '350px';
        const height: string = this.element.style.height;
        wrapper.style.height = height.endsWith('%')
            ? (parseFloat(height) * 7) + 'px'
            : height || '700px';

        if (this.enableRtl) {
            wrapper.classList.add('e-rtl');
        } else {
            wrapper.classList.remove('e-rtl');
        }
        const header: HTMLElement = createElement('div', {
            className: 'main-header'
        });
        const leftSection: HTMLElement = createElement('div', {
            className: 'left-section'
        });
        const rightSection: HTMLElement = createElement('div', {
            className: 'right-section'
        });
        const contentSection: HTMLElement = createElement('div', {
            className: 'contentSection'
        });
        const leftPaneHost: HTMLElement = createElement('aside', {
            className: 'e-form-builder-left-pane-host'
        });
        const mainSectionHost: HTMLElement = createElement('main', {
            className: 'main-section'
        });
        const rightPaneHost: HTMLElement = createElement('aside', {
            className: 'e-form-builder-right-pane-host right-sidebar'
        });

        const formSettings: { name?: string } = (this.currentSchema && this.currentSchema.settings) || {};
        const initialTitle: string = formSettings.name || 'Untitled Form';
        const titleHost: HTMLElement = createElement('div', {
            className: 'e-form-builder-title'
        });
        leftSection.appendChild(titleHost);
        this.titleInPlaceEditorHost = titleHost;
        this.disposeHeaderControls();
        this.titleInPlaceEditorHost = titleHost;
        const hostWidth: number = this.element
            ? this.element.getBoundingClientRect().width
            : 0;
        if (!(hostWidth > 0 && hostWidth <= 1024)) {
            let titleBeforeEdit: string = initialTitle;
            const titleInPlace: InPlaceEditor = new InPlaceEditor({
                type: 'Text',
                mode: 'Inline',
                enableRtl: this.enableRtl,
                value: initialTitle,
                beginEdit: () => {
                    titleBeforeEdit = ((this.currentSchema.settings as any).name || 'Untitled Form').toString();
                },
                change: (e: any) => {
                    const nextValue: string = (e && e.value !== undefined && e.value !== null)
                        ? String(e.value)
                        : initialTitle;
                    if (!this.currentSchema.settings) {
                        (this.currentSchema as any).settings = {};
                    }
                    const previousName: string = (this.currentSchema.settings as any).name;
                    if (previousName === nextValue) {
                        return;
                    }
                    (this.currentSchema.settings as any).name = nextValue;
                    if (this.undoRedoManager) {
                        this.undoRedoManager.pushState(this.currentSchema);
                    }
                    if (this.pendingComponent === null && this.editingField === null && this.pendingWidgetSwitch === null) {
                        this.rightPane.openFormSettings(this.currentSchema.settings);
                    }
                },
                cancelClick: () => {
                    if (!this.currentSchema.settings) {
                        (this.currentSchema as any).settings = {};
                    }
                    const previousName: string = (this.currentSchema.settings as any).name;
                    (this.currentSchema.settings as any).name = titleBeforeEdit;
                    if (previousName !== titleBeforeEdit && this.undoRedoManager) {
                        this.undoRedoManager.pushState(this.currentSchema);
                    }
                    if (this.pendingComponent === null && this.editingField === null && this.pendingWidgetSwitch === null) {
                        this.rightPane.openFormSettings(this.currentSchema.settings);
                    }
                }
            });
            titleInPlace.appendTo(titleHost);
            this.titleInPlaceEditor = titleInPlace;
        }
        const modeItems: ItemModel[] = [
            { text: this.l10n.getConstant('simple') || 'Simple', id: 'simple' },
            { text: this.l10n.getConstant('developer') || 'Developer', id: 'developer' }
        ];
        const modeKey: string = (this.mode || 'Developer').toLowerCase();
        const modeLabel: string = this.l10n.getConstant(modeKey) || this.mode;
        const modeAria: string = this.l10n.getConstant(modeKey + 'Mode') || modeLabel;
        const modeHost: HTMLElement = createElement('button', {
            attrs: {
                'type': 'button',
                'aria-label': modeAria
            }
        });
        rightSection.appendChild(modeHost);
        this.modeDropDownHost = modeHost;

        const modeDropDown: DropDownButton = new DropDownButton({
            items: modeItems,
            cssClass: 'e-outline mode-button',
            content: modeLabel,
            enableRtl: this.enableRtl,
            popupWidth: '120px',
            select: this.handleModeSelect.bind(this)
        });
        modeDropDown.appendTo(modeHost);
        this.modeDropDownButton = modeDropDown;
        const importHost: HTMLElement = createElement('button', {
            attrs: {
                'type': 'button',
                'aria-label': this.l10n.getConstant('importJsonSchemaAria') || 'Import JSON schema'
            }
        });
        rightSection.appendChild(importHost);
        const separator: HTMLElement = createElement('div', {
            className: 'separator'
        });
        rightSection.appendChild(separator);
        this.exportSeparator = separator;
        this.importButton = new Button({
            cssClass: 'action-btn e-flat e-primary',
            content: this.l10n.getConstant('import') || 'Import',
            enableRtl: this.enableRtl
        });
        this.importButton.appendTo(importHost);
        this.importButton.element.onclick = () => {
            this.openImportSchemaDialog();
        };
        if (this.allowExport) {
            const exportHost: HTMLElement = createElement('button', {
                attrs: {
                    'type': 'button',
                    'aria-label': 'Export json schema'
                }
            });
            rightSection.appendChild(exportHost);
            const exportLabel: string = this.l10n.getConstant('export') || 'Export';
            this.exportJsonButton = new Button({
                cssClass: 'action-btn e-flat e-primary',
                content: exportLabel,
                disabled: isDefaultFormSchema(this.currentSchema),
                enableRtl: this.enableRtl
            });
            this.exportJsonButton.appendTo(exportHost);
            this.exportJsonButton.element.onclick = this.downloadCombinedSchema.bind(this);
        }
        rightPaneHost.setAttribute('role', 'complementary');
        rightPaneHost.setAttribute('aria-label', 'Form Settings');

        header.appendChild(leftSection);
        header.appendChild(rightSection);

        contentSection.appendChild(leftPaneHost);
        contentSection.appendChild(mainSectionHost);
        contentSection.appendChild(rightPaneHost);

        wrapper.appendChild(header);
        wrapper.appendChild(contentSection);
        this.element.appendChild(wrapper);
        const liveHostWidth: number = this.element.getBoundingClientRect().width;
        const mobileNow: boolean = this.isMobileNow();
        this.updateHeaderButtonsForViewport(mobileNow);
        if (mobileNow) {
            this.isMobile = true;
            this.isLeftPaneCollapsed = true;
            this.isRightPaneCollapsed = true;
            this.containerWidth = liveHostWidth;
        }
        this.ensurePaneToggles(leftPaneHost, mainSectionHost, rightPaneHost, contentSection, leftSection);

        if (this.leftPane) {
            this.leftPane.destroy();
        }
        if (this.mainSection) {
            this.mainSection.destroy();
        }
        if (this.rightPane) {
            this.rightPane.destroy();
        }

        this.leftPane = new LeftPane(leftPaneHost, {
            className: 'left-pane',
            paletteConfig: (this.toolboxCategories || defaultPalette) as ToolboxCategory[],
            mode: this.mode,
            locale: this.locale,
            enableRtl: this.enableRtl,
            templates: this.hasExplicitFormTemplates ? (this.formTemplates || []) : defaultTemplates,
            showTreeTab: this.mainSection ? this.mainSection.isPreviewOpen === false : true,
            selectedTreeTab: this.selectedTreeTab,
            schema: this.currentSchema,
            onFieldDragStarted: this.onFieldDragStartedCall.bind(this),
            onDrop: this.handleLeftPaneDrop.bind(this),
            containerWidth: this.element.getBoundingClientRect().width,
            onSelectNode: this.handleTreeNodeSelect.bind(this),
            onTreeDuplicate: this.handleTreeDuplicate.bind(this),
            onTreeDelete: this.handleDelete.bind(this)
        }, this.l10n);
        this.mainSection = new MainSection(mainSectionHost, {
            formSchema: this.currentSchema,
            paletteConfig: (this.toolboxCategories || defaultPalette) as ToolboxCategory[],
            parent: this.element,
            activeFieldId: this.activeFieldId || undefined,
            mode: this.mode,
            enableRtl: this.enableRtl,
            enablePreview: this.enablePreview,
            locale: this.locale,
            hasClipboardData: this.hasClipboardData,
            designToolbarSettings: this.resolvedDesignToolbarSettings,
            onDrop: this.handleDrop.bind(this),
            onNestedDrop: this.handleNestedDrop.bind(this),
            onReorder: this.handleReorder.bind(this),
            onNestedReorder: this.handleNestedReorder.bind(this),
            onDelete: this.handleDelete.bind(this),
            onCrossContainerMove: this.handleCrossContainerMove.bind(this),
            onEdit: this.handleEdit.bind(this),
            onReset: this.handleResetSchema.bind(this),
            onCopySchema: this.handleCopySchema.bind(this),
            aiAssistanceInjected: this.aiAssistanceInjected,
            aiAssistantSettings: this.aiAssistantSettings,
            aiAssistanceLabel: this.l10n.getConstant('aiAssistance') || 'AI Assistance',
            aiAssistantOpen: this.aiAssistantHost ? this.aiAssistantHost.isOpen() : false,
            onToggleAiAssistant: this.toggleAiAssistant.bind(this),
            onApplySchema: this.handleApplySchema.bind(this),
            onAddPage: this.handleAddPage.bind(this),
            onCopy: this.handleCopy.bind(this),
            onDuplicate: this.handleDuplicatePage.bind(this),
            onPaste: this.handlePaste.bind(this),
            onSwitchWidget: this.handleSwitchWidget.bind(this),
            onMoveUp: this.handleMoveUp.bind(this),
            onMoveDown: this.handleMoveDown.bind(this),
            onNestedMoveUp: this.handleNestedMoveUp.bind(this),
            onNestedMoveDown: this.handleNestedMoveDown.bind(this),
            onUndo: this.undo.bind(this),
            onRedo: this.redo.bind(this),
            onResizeComplete: this.handleFieldResize.bind(this),
            canUndo: this.undoRedoManager.canUndo(),
            canRedo: this.undoRedoManager.canRedo(),
            onFieldDropped: this.onFieldDroppedCall.bind(this),
            onFieldDraggingOver: this.onFieldDragOverCall.bind(this),
            onDropBatchStart: this.beginDropBatch.bind(this),
            onDropBatchEnd: this.endDropBatch.bind(this),
            onPreviewStateChanged: this.handlePreviewStateChanged.bind(this),
            formBuilder: this
        }, this.l10n);
        this.mainSection.render(this.currentSchema);

        this.rightPane = new RightPane({
            host: rightPaneHost,
            parent: this.element,
            l10n: this.l10n,
            mode: this.mode,
            formSchema: this.currentSchema,
            configData: componentProperties as WidgetConfig,
            locale: this.locale,
            enableRtl: this.enableRtl,
            formSettingsConfig: formSetting as any,
            onSave: (values: Record<string, any>) => this.handlePropertyDialogSave(values),
            onPropertyChanged: this.handleRightPanePropertyChanged.bind(this),
            onClose: () => this.handleRightPaneClose()
        });
        this.rightPane.render();
        const editorHandle: HTMLElement | null = this.element
            ? this.element.querySelector('.builder-container > .contentSection > .main-section > .editor-handle')
            : null;
        this.applyResponsiveState(leftPaneHost, mainSectionHost, rightPaneHost, editorHandle);
    }

    private handleRightPanePropertyChanged(args: { field: string; property: string; value: any; name: string }): void {
        if (this.onFieldPropertyChanged) {
            this.trigger('onFieldPropertyChanged', {
                propertyName: args.property,
                propertyValue: args.value,
                fieldName: args.name
            });
        }
    }

    // eslint-disable-next-line valid-jsdoc, jsdoc/require-returns
    /**
     * @private
     */
    public getInlineEditing(): InlineEditingHost | null {
        if (this.enableInlineEditing && !this.inlineEditingHost) {
            this.inlineEditingHost = new InlineEditingHost(this as unknown as InlineEditingOwner);
        }
        if (!this.enableInlineEditing) {
            this.inlineEditingHost = null;
        }
        return this.inlineEditingHost;
    }

    // eslint-disable-next-line valid-jsdoc, jsdoc/require-returns
    /** @private */
    public getCurrentSchema(): FormSchema {
        return this.currentSchema;
    }

    // eslint-disable-next-line valid-jsdoc, jsdoc/require-param
    /** @private */
    public setCurrentSchema(schema: FormSchema): void {
        this.currentSchema = schema;
        if (this.mainSection) {
            this.mainSection.refreshJsonViewer(schema);
        }
        if (this.rightPane) {
            this.rightPane.updateFormSchema(schema);
        }
    }

    // eslint-disable-next-line valid-jsdoc, jsdoc/require-param
    /** @private */
    public syncRightPaneValue(fieldId: string, key: string, value: any): void {
        if (this.rightPane) {
            this.rightPane.syncFieldValue(fieldId, key, value);
        }
    }

    // eslint-disable-next-line valid-jsdoc, jsdoc/require-param
    /** @private */
    public patchCanvasNode(fieldId: string, key: string, value: string, optionIndex?: number): void {
        if (this.mainSection) {
            this.mainSection.updateFieldText(fieldId, key, value, optionIndex);
        }
    }

    // eslint-disable-next-line valid-jsdoc, jsdoc/require-param
    /** @private */
    public notifyPropertyChanged(fieldId: string, key: string, value: any): void {
        if (this.onFieldPropertyChanged) {
            const field: FormNode | null =
                this.findComponentById(this.currentSchema.components as FormNode[], fieldId);
            this.trigger('onFieldPropertyChanged', {
                propertyName: key,
                propertyValue: value,
                fieldName: (field && (field as any).name) || ''
            });
        }
    }

    // eslint-disable-next-line valid-jsdoc, jsdoc/require-returns
    /** @private */
    public requiredModules(): ModuleDeclaration[] {
        const modules: ModuleDeclaration[] = [];
        if (this.enableInlineEditing) {
            modules.push({
                member: 'InlineEditing',
                args: [this],
                name: 'InlineEditing'
            });
        }
        if (this.aiAssistantSettings != null && this.aiAssistantSettings.enable) {
            modules.push({
                member: 'AIAssistance',
                args: [this],
                name: 'AIAssistance'
            });
        }
        for (let index: number = 0; index < modules.length; index++) {
            if (modules[index as number] && modules[index as number].name === 'AIAssistance'
                && this.aiAssistantSettings != null && this.aiAssistantSettings.enable
            ) {
                this.aiAssistanceInjected = true;
            }
        }
        return modules;
    }

    private onFieldDragStartedCall(args: FieldDragStartEventArgs): void {
        if (this.onFieldDragStarted) {
            this.trigger('onFieldDragStarted', args as FieldDragStartEventArgs);
        }
    }

    private onFieldDragOverCall(args: FieldDragOverEventArgs): void {
        if (this.onFieldDragOver) {
            this.trigger('onFieldDragOver', args as FieldDragOverEventArgs);
        }
    }

    private onFieldDroppedCall(args: FieldDroppedEventArgs): void {
        if (this.onFieldDropped) {
            this.trigger('onFieldDropped', args as FieldDroppedEventArgs);
        }
    }

    private ensurePaneToggles(
        leftPaneHost: HTMLElement,
        mainSectionHost: HTMLElement,
        rightPaneHost: HTMLElement,
        contentSection: HTMLElement,
        leftSection: HTMLElement
    ): void {
        const leftToggle: HTMLElement = createElement('button', {
            className: 'left-pane-toggle e-btn ' +
                (this.isLeftPaneCollapsed ? 'collapsed' : 'expanded'),
            attrs: {
                'type': 'button',
                'aria-label': this.isLeftPaneCollapsed
                    ? 'Expand component palette'
                    : 'Collapse component palette',
                'aria-expanded': this.isLeftPaneCollapsed ? 'false' : 'true'
            }
        });
        const leftChevron: HTMLElement = createElement('span', {
            className: 'e-btn-icon e-icons ' + this.getLeftChevronClass(),
            attrs: { 'aria-hidden': 'true' }
        });
        leftToggle.appendChild(leftChevron);
        if (this.isLeftPaneCollapsed && this.isLeftPaneHovered) {
            const leftExpandLabel: HTMLElement = createElement('span', {
                styles: 'margin-left: 8px;'
            });
            leftExpandLabel.textContent = 'Expand';
            leftToggle.appendChild(leftExpandLabel);
        }
        leftToggle.onclick = (e: MouseEvent) => {
            e.stopPropagation();
            this.handleLeftPaneToggle();
        };
        contentSection.insertBefore(leftToggle, mainSectionHost);
        this.leftPaneToggleHost = leftToggle;

        const rightToggle: HTMLElement = createElement('button', {
            className: 'right-pane-toggle e-btn ' +
                (this.isRightPaneCollapsed ? 'collapsed' : 'expanded'),
            attrs: {
                'type': 'button',
                'aria-label': this.isRightPaneCollapsed
                    ? 'Expand properties panel'
                    : 'Collapse properties panel',
                'aria-expanded': this.isRightPaneCollapsed ? 'false' : 'true'
            }
        });
        const rightChevron: HTMLElement = createElement('span', {
            className: 'e-btn-icon e-icons ' + this.getRightChevronClass(),
            attrs: { 'aria-hidden': 'true' }
        });
        rightToggle.appendChild(rightChevron);
        if (this.isRightPaneCollapsed && this.isRightPaneHovered) {
            const rightExpandLabel: HTMLElement = createElement('span', {
                styles: 'margin-left: 8px;'
            });
            rightExpandLabel.textContent = 'Expand';
            rightToggle.appendChild(rightExpandLabel);
        }
        rightToggle.onclick = (e: MouseEvent) => {
            e.stopPropagation();
            this.handleRightPaneToggle();
        };
        contentSection.insertBefore(rightToggle, rightPaneHost);
        this.rightPaneToggleHost = rightToggle;

        const isMobileNow: boolean = this.element
            ? this.element.getBoundingClientRect().width <= 1024
                && this.element.getBoundingClientRect().width > 0
            : false;
        if (isMobileNow) {
            const mobileLeftToggle: HTMLElement = createElement('button', {
                className: 'e-btn e-flat mobile-toggle',
                attrs: {
                    'type': 'button',
                    'aria-label': 'Open component palette'
                }
            });
            const mobileLeftChevron: HTMLElement = createElement('span', {
                className: 'e-btn-icon e-icons e-show-hide-panel'
            });
            mobileLeftToggle.appendChild(mobileLeftChevron);
            mobileLeftToggle.onclick = (e: MouseEvent) => {
                e.stopPropagation();
                this.handleLeftPaneToggle();
            };
            if (leftSection.firstChild) {
                leftSection.insertBefore(mobileLeftToggle, leftSection.firstChild);
            } else {
                leftSection.appendChild(mobileLeftToggle);
            }
            this.mobileLeftPaneToggleHost = mobileLeftToggle;

            const mobileRightToggle: HTMLElement = createElement('button', {
                className: 'e-btn  e-flat mobile-toggle',
                attrs: {
                    'type': 'button',
                    'aria-label': 'Open properties panel'
                }
            });
            const mobileRightChevron: HTMLElement = createElement('span', {
                className: 'e-btn-icon e-icons e-adjustment'
            });
            mobileRightToggle.appendChild(mobileRightChevron);
            mobileRightToggle.onclick = (e: MouseEvent) => {
                e.stopPropagation();
                this.handleRightPaneToggle();
            };
            const rightHeader: HTMLElement | null = this.modeDropDownHost && this.modeDropDownHost.parentNode
                ? (this.modeDropDownHost.parentNode as HTMLElement)
                : (contentSection.parentNode
                    ? (contentSection.parentNode as HTMLElement).querySelector('.right-section')
                    : null);
            if (rightHeader) {
                rightHeader.appendChild(mobileRightToggle);
            }
            this.mobileRightPaneToggleHost = mobileRightToggle;
        }

        const wrapper: HTMLElement = this.element.querySelector(
            '.builder-container'
        ) as HTMLElement;
        if (wrapper) {
            if (this.windowResizeHandler) {
                window.removeEventListener('resize', this.windowResizeHandler);
                this.windowResizeHandler = null;
            }
            if (this.resizeDebounceTimer !== null) {
                clearTimeout(this.resizeDebounceTimer);
                this.resizeDebounceTimer = null;
            }
            const resizeHandler: () => void = (): void => {
                if (this.resizeDebounceTimer !== null) {
                    clearTimeout(this.resizeDebounceTimer);
                }
                this.resizeDebounceTimer = window.setTimeout((): void => {
                    this.resizeDebounceTimer = null;
                    const liveWrapper: HTMLElement = this.element
                        ? this.element.querySelector('.builder-container') as HTMLElement
                        : null;
                    if (liveWrapper) {
                        this.handleContainerResize(liveWrapper.getBoundingClientRect().width);
                    }
                }, 100);
            };
            this.windowResizeHandler = resizeHandler;
            window.addEventListener('resize', resizeHandler);
            this.containerWidth = wrapper.getBoundingClientRect().width;
        }
    }

    private applyResponsiveState(
        leftPaneHost: HTMLElement,
        mainSectionHost: HTMLElement,
        rightPaneHost: HTMLElement,
        contentSection: HTMLElement,
        leftPaneToggleHost?: HTMLElement,
        rightPaneToggleHost?: HTMLElement
    ): void {
        const width: number = this.containerWidth || 0;
        this.isMobile = width > 0 && width <= 1024;
        this.isLeftPaneCollapsed = width > 0 && width <= 820;
        this.isRightPaneCollapsed = width > 0 && width <= 1024;

        const wrapper: HTMLElement | null = this.element.querySelector(
            '.builder-container'
        );
        if (wrapper) {
            if (width > 0 && width <= 820) {
                wrapper.classList.add('small-screen');
            } else {
                wrapper.classList.remove('small-screen');
            }
        }

        this.applyPaneClasses(
            leftPaneHost,
            mainSectionHost,
            rightPaneHost,
            contentSection,
            leftPaneToggleHost || this.leftPaneToggleHost,
            rightPaneToggleHost || this.rightPaneToggleHost
        );
    }

    private applyMobileOnlyResponsiveState(
        leftPaneHost: HTMLElement,
        mainSectionHost: HTMLElement,
        rightPaneHost: HTMLElement,
        contentSection: HTMLElement
    ): void {
        const width: number = this.containerWidth || 0;
        this.isMobile = width > 0 && width <= 1024;

        this.applyPaneClasses(
            leftPaneHost,
            mainSectionHost,
            rightPaneHost,
            contentSection,
            this.leftPaneToggleHost,
            this.rightPaneToggleHost
        );
    }

    private applyPaneClasses(
        leftPaneHost: HTMLElement,
        mainSectionHost: HTMLElement,
        rightPaneHost: HTMLElement,
        contentSection: HTMLElement,
        leftPaneToggleHost: HTMLElement | null,
        rightPaneToggleHost: HTMLElement | null
    ): void {
        const setCollapsedExpanded: any = (el: HTMLElement, collapsed: boolean): void => {
            el.classList.remove('collapsed', 'expanded');
            el.classList.add(collapsed ? 'collapsed' : 'expanded');
        };
        setCollapsedExpanded(leftPaneHost, this.isLeftPaneCollapsed);
        rightPaneHost.classList.toggle('sidebar-closed', this.isRightPaneCollapsed);

        mainSectionHost.classList.toggle('left-collapsed', this.isLeftPaneCollapsed);
        mainSectionHost.classList.toggle('right-collapsed', this.isRightPaneCollapsed);

        contentSection.classList.toggle('left-collapsed', this.isLeftPaneCollapsed);
        contentSection.classList.toggle('right-collapsed', this.isRightPaneCollapsed);

        if (leftPaneToggleHost) {
            leftPaneToggleHost.classList.remove('collapsed', 'expanded');
            leftPaneToggleHost.classList.add(
                this.isLeftPaneCollapsed ? 'collapsed' : 'expanded'
            );
            leftPaneToggleHost.setAttribute(
                'aria-expanded',
                this.isLeftPaneCollapsed ? 'false' : 'true'
            );
            const leftChevron: ChildNode | undefined =
                Array.from(leftPaneToggleHost.childNodes).find(
                    (n: ChildNode) => (n as HTMLElement).classList
                        && ((n as HTMLElement).classList.contains('e-chevron-left')
                            || (n as HTMLElement).classList.contains('e-chevron-right'))
                );
            if (leftChevron) {
                leftChevron.parentNode.removeChild(leftChevron);
            }
            const newLeftChevron: HTMLElement = createElement('span', {
                className: 'e-btn-icon e-icons ' + this.getLeftChevronClass(),
                attrs: { 'aria-hidden': 'true' }
            });
            leftPaneToggleHost.insertBefore(
                newLeftChevron,
                leftPaneToggleHost.firstChild
            );
        }
        if (rightPaneToggleHost) {
            rightPaneToggleHost.classList.remove('collapsed', 'expanded');
            rightPaneToggleHost.classList.add(
                this.isRightPaneCollapsed ? 'collapsed' : 'expanded'
            );
            rightPaneToggleHost.setAttribute(
                'aria-expanded',
                this.isRightPaneCollapsed ? 'false' : 'true'
            );
            const rightChevron: ChildNode | undefined =
                Array.from(rightPaneToggleHost.childNodes).find(
                    (n: ChildNode) => (n as HTMLElement).classList
                        && ((n as HTMLElement).classList.contains('e-chevron-left')
                            || (n as HTMLElement).classList.contains('e-chevron-right'))
                );
            if (rightChevron) {
                rightChevron.parentNode.removeChild(rightChevron);
            }
            const newRightChevron: HTMLElement = createElement('span', {
                className: 'e-btn-icon e-icons ' + this.getRightChevronClass(),
                attrs: { 'aria-hidden': 'true' }
            });
            rightPaneToggleHost.insertBefore(
                newRightChevron,
                rightPaneToggleHost.firstChild
            );
        }

        if (this.leftPaneToggleHost) {
            this.leftPaneToggleHost.classList.remove('collapsed', 'expanded');
            this.leftPaneToggleHost.classList.add(
                this.isLeftPaneCollapsed ? 'collapsed' : 'expanded'
            );
            this.leftPaneToggleHost.setAttribute(
                'aria-expanded',
                this.isLeftPaneCollapsed ? 'false' : 'true'
            );
            this.leftPaneToggleHost.setAttribute(
                'aria-label',
                this.isLeftPaneCollapsed
                    ? 'Expand component palette'
                    : 'Collapse component palette'
            );
            this.leftPaneToggleHost.style.display = this.isMobile ? 'none' : '';
            while (this.leftPaneToggleHost.firstChild) {
                this.leftPaneToggleHost.removeChild(this.leftPaneToggleHost.firstChild);
            }
            const leftChev: HTMLElement = createElement('span', {
                className: 'e-btn-icon e-icons ' + this.getLeftChevronClass(),
                attrs: { 'aria-hidden': 'true' }
            });
            this.leftPaneToggleHost.appendChild(leftChev);
            if (this.isLeftPaneCollapsed && this.isLeftPaneHovered) {
                const leftExpandLabel: HTMLElement = createElement('span', {
                    className: 'expand-label',
                    styles: 'margin-left: 8px;'
                });
                leftExpandLabel.textContent = 'Expand';
                this.leftPaneToggleHost.appendChild(leftExpandLabel);
            }
        }
        if (this.rightPaneToggleHost) {
            this.rightPaneToggleHost.classList.remove('collapsed', 'expanded');
            this.rightPaneToggleHost.classList.add(
                this.isRightPaneCollapsed ? 'collapsed' : 'expanded'
            );
            this.rightPaneToggleHost.setAttribute(
                'aria-expanded',
                this.isRightPaneCollapsed ? 'false' : 'true'
            );
            this.rightPaneToggleHost.setAttribute(
                'aria-label',
                this.isRightPaneCollapsed
                    ? 'Expand properties panel'
                    : 'Collapse properties panel'
            );
            this.rightPaneToggleHost.style.display = this.isMobile ? 'none' : '';
            while (this.rightPaneToggleHost.firstChild) {
                this.rightPaneToggleHost.removeChild(this.rightPaneToggleHost.firstChild);
            }
            const rightChev: HTMLElement = createElement('span', {
                className: 'e-btn-icon e-icons ' + this.getRightChevronClass(),
                attrs: { 'aria-hidden': 'true' }
            });
            this.rightPaneToggleHost.appendChild(rightChev);
            if (this.isRightPaneCollapsed && this.isRightPaneHovered) {
                const rightExpandLabel: HTMLElement = createElement('span', {
                    className: 'expand-label',
                    styles: 'margin-left: 8px;'
                });
                rightExpandLabel.textContent = 'Expand';
                this.rightPaneToggleHost.appendChild(rightExpandLabel);
            }
        }

        if (this.sidebarOverlay) {
            const overlayVisible: boolean = (this.containerWidth > 0 && this.containerWidth <= 820) &&
                (!this.isLeftPaneCollapsed || !this.isRightPaneCollapsed);
            if (overlayVisible) {
                this.sidebarOverlay.classList.add('visible');
            } else {
                this.sidebarOverlay.classList.remove('visible');
            }
        }

        if (this.mobileLeftPaneToggleHost) {
            this.mobileLeftPaneToggleHost.style.display = this.isMobile ? '' : 'none';
        }
        if (this.mobileRightPaneToggleHost) {
            this.mobileRightPaneToggleHost.style.display = this.isMobile ? '' : 'none';
        }
    }

    private getLeftChevronClass(): string {
        if (this.enableRtl) {
            return this.isLeftPaneCollapsed ? 'e-chevron-left' : 'e-chevron-right';
        }
        return this.isLeftPaneCollapsed ? 'e-chevron-right' : 'e-chevron-left';
    }

    private getRightChevronClass(): string {
        if (this.enableRtl) {
            return this.isRightPaneCollapsed ? 'e-chevron-right' : 'e-chevron-left';
        }
        return this.isRightPaneCollapsed ? 'e-chevron-left' : 'e-chevron-right';
    }

    private isMobileNow(): boolean {
        if (!this.element) {
            return this.isMobile;
        }
        const width: number = this.element.getBoundingClientRect().width;
        return width > 0 && width <= 1024;
    }

    private handleLeftPaneToggle(): void {
        const leftPaneHost: HTMLElement | null = this.element.querySelector(
            '.builder-container > .contentSection > .left-pane'
        );
        if (leftPaneHost && leftPaneHost.classList.contains('collapsed')) {
            this.isLeftPaneCollapsed = true;
        } else {
            this.isLeftPaneCollapsed = false;
        }
        this.applyResponsiveStateFirstThen(() => {
            if (this.isMobileNow() && !this.isRightPaneCollapsed) {
                this.isRightPaneCollapsed = true;
            }
            this.isLeftPaneCollapsed = !this.isLeftPaneCollapsed;
        });
        this.repositionToolbar();
    }

    private handleRightPaneToggle(): void {
        const rightPaneHost: HTMLElement | null = this.element.querySelector(
            '.builder-container > .contentSection > .right-sidebar'
        );
        const isOpening: boolean = !!rightPaneHost && rightPaneHost.classList.contains('sidebar-closed');
        if (isOpening) {
            this.isRightPaneCollapsed = true;
        } else {
            this.isRightPaneCollapsed = false;
        }
        this.applyResponsiveStateFirstThen(() => {
            if (this.isMobileNow() && !this.isLeftPaneCollapsed) {
                this.isLeftPaneCollapsed = true;
            }
            this.isRightPaneCollapsed = !this.isRightPaneCollapsed;
        });
        if (isOpening && this.rightPane) {
            this.rightPane.refreshTabOverflow();
        }
        this.repositionToolbar();
    }

    private applyResponsiveStateFirstThen(mutate: () => void): void {
        const leftPaneHost: HTMLElement | null = this.element
            ? this.element.querySelector('.builder-container > .contentSection > .left-pane')
            : null;
        const mainSectionHost: HTMLElement | null = this.element
            ? this.element.querySelector('.builder-container > .contentSection > .main-section')
            : null;
        const rightPaneHost: HTMLElement | null = this.element
            ? this.element.querySelector('.builder-container > .contentSection > .right-sidebar')
            : null;
        const contentSection: HTMLElement | null = this.element
            ? this.element.querySelector('.builder-container > .contentSection > .main-section > .editor-handle')
            : null;
        const leftPaneToggleHost: HTMLElement | null = this.element
            ? this.element.querySelector('.builder-container > .contentSection > .left-pane-toggle')
            : null;
        const rightPaneToggleHost: HTMLElement | null = this.element
            ? this.element.querySelector('.builder-container > .contentSection > .right-pane-toggle')
            : null;
        if (!leftPaneHost || !mainSectionHost || !rightPaneHost || !contentSection ||
            !leftPaneToggleHost || !rightPaneToggleHost) {
            mutate();
            return;
        }
        mutate();
        this.applyPaneClasses(
            leftPaneHost,
            mainSectionHost,
            rightPaneHost,
            contentSection,
            leftPaneToggleHost,
            rightPaneToggleHost
        );
    }

    private handleContainerResize(width: number): void {
        if (Math.abs(width - this.containerWidth) < 1) { return; }
        this.containerWidth = width;
        this.adjustElementVisibility();
        const leftPaneHost: HTMLElement | null = this.element.querySelector(
            '.builder-container > .contentSection > .left-pane'
        );
        const mainSectionHost: HTMLElement | null = this.element.querySelector(
            '.builder-container > .contentSection > .main-section'
        );
        const rightPaneHost: HTMLElement | null = this.element.querySelector(
            '.builder-container > .contentSection > .right-sidebar'
        );
        const contentSection: HTMLElement | null = this.element.querySelector(
            '.builder-container > .contentSection> .main-section > .editor-handle'
        );
        const leftPaneToggleHost: HTMLElement | null = this.element
            ? this.element.querySelector('.builder-container > .contentSection > .left-pane-toggle')
            : null;
        const rightPaneToggleHost: HTMLElement | null = this.element
            ? this.element.querySelector('.builder-container > .contentSection > .right-pane-toggle')
            : null;
        if (!leftPaneHost || !mainSectionHost || !rightPaneHost || !contentSection || !leftPaneToggleHost || !rightPaneToggleHost) {
            return;
        }
        if (this.element.getBoundingClientRect().width <= 820) {
            leftPaneHost.classList.add('mobile-screen');
        }
        else {
            leftPaneHost.classList.remove('mobile-screen');
        }
        this.applyResponsiveState(
            leftPaneHost as HTMLElement,
            mainSectionHost as HTMLElement,
            rightPaneHost as HTMLElement,
            contentSection as HTMLElement,
            leftPaneToggleHost as HTMLElement,
            rightPaneToggleHost as HTMLElement
        );
        this.repositionToolbar();
    }

    private adjustElementVisibility(): void {
        if (!this.element) { return; }
        const isMobileViewport: boolean = this.isMobileNow();
        const isDesktopViewport: boolean = !isMobileViewport;
        this.updateHeaderButtonsForViewport(isMobileViewport);

        const leftPaneToggle: HTMLElement | null = this.element.querySelector(
            '.builder-container > .contentSection > .left-pane-toggle'
        );
        if (leftPaneToggle) {
            leftPaneToggle.style.display = isMobileViewport ? 'none' : '';
        }
        const rightPaneToggle: HTMLElement | null = this.element.querySelector(
            '.builder-container > .contentSection > .right-pane-toggle'
        );
        if (rightPaneToggle) {
            rightPaneToggle.style.display = isMobileViewport ? 'none' : '';
        }

        if (isMobileViewport) {
            this.ensureMobileToggles();
        }
        const mobileToggles: NodeListOf<HTMLElement> = this.element.querySelectorAll('.mobile-toggle');
        for (let i: number = 0; i < mobileToggles.length; i++) {
            mobileToggles[i as number].style.display = isMobileViewport ? '' : 'none';
        }

        if (isDesktopViewport) {
            this.ensureTitleInPlaceEditor();
        }
        const titleHost: HTMLElement | null = this.element.querySelector('.main-header .e-form-builder-title');
        if (titleHost) {
            titleHost.style.display = isDesktopViewport ? '' : 'none';
        }
    }

    private ensureMobileToggles(): void {
        if (!this.element) { return; }
        const leftSection: HTMLElement | null = this.element.querySelector('.main-header .left-section');
        if (leftSection) {
            const existingLeft: HTMLElement | null = leftSection.querySelector(
                '.mobile-toggle[aria-label="Open component palette"]'
            );
            if (!existingLeft) {
                const mobileLeftToggle: HTMLElement = createElement('button', {
                    className: 'e-btn e-flat mobile-toggle',
                    attrs: {
                        'type': 'button',
                        'aria-label': 'Open component palette'
                    }
                });
                const mobileLeftChevron: HTMLElement = createElement('span', {
                    className: 'e-btn-icon e-icons e-show-hide-panel'
                });
                mobileLeftToggle.appendChild(mobileLeftChevron);
                mobileLeftToggle.onclick = (e: MouseEvent) => {
                    e.stopPropagation();
                    this.handleLeftPaneToggle();
                };
                if (leftSection.firstChild) {
                    leftSection.insertBefore(mobileLeftToggle, leftSection.firstChild);
                } else {
                    leftSection.appendChild(mobileLeftToggle);
                }
                this.mobileLeftPaneToggleHost = mobileLeftToggle;
            }
        }
        const rightSection: HTMLElement | null = this.element.querySelector('.main-header .right-section');
        if (rightSection) {
            const existingRight: HTMLElement | null = rightSection.querySelector(
                '.mobile-toggle[aria-label="Open properties panel"]'
            );
            if (!existingRight) {
                const mobileRightToggle: HTMLElement = createElement('button', {
                    className: 'e-flat e-btn mobile-toggle',
                    attrs: {
                        'type': 'button',
                        'aria-label': 'Open properties panel'
                    }
                });
                const mobileRightChevron: HTMLElement = createElement('span', {
                    className: 'e-btn-icon e-icons e-adjustment'
                });
                mobileRightToggle.appendChild(mobileRightChevron);
                mobileRightToggle.onclick = (e: MouseEvent) => {
                    e.stopPropagation();
                    this.handleRightPaneToggle();
                };
                rightSection.appendChild(mobileRightToggle);
                this.mobileRightPaneToggleHost = mobileRightToggle;
            }
        }
    }

    private updateHeaderButtonsForViewport(isMobileViewport: boolean): void {
        const buttons: Array<{ button: Button | null; label: string; icon: string }> = [
            {
                button: this.importButton,
                label: this.l10n.getConstant('import') || 'Import',
                icon: 'e-icons e-import'
            },
            {
                button: this.exportJsonButton,
                label: this.l10n.getConstant('export') || 'Export',
                icon: 'e-icons e-export'
            }
        ];
        for (let i: number = 0; i < buttons.length; i++) {
            const entry: { button: Button | null; label: string; icon: string } = buttons[i as number];
            if (!entry.button) {
                continue;
            }
            entry.button.content = isMobileViewport ? '' : entry.label;
            entry.button.iconCss = isMobileViewport ? entry.icon : '';
            entry.button.dataBind();
            entry.button.element.classList.toggle('e-primary', !isMobileViewport);
        }
    }

    private ensureTitleInPlaceEditor(): void {
        if (!this.element || this.isMobileNow()) { return; }
        if (this.titleInPlaceEditor) { return; }
        const titleHost: HTMLElement | null = this.element.querySelector('.main-header .e-form-builder-title');
        if (!titleHost) { return; }
        const formSettings: { name?: string } =
            (this.currentSchema && (this.currentSchema as any).settings) || {};
        const initialTitle: string = formSettings.name || 'Untitled Form';
        let titleBeforeEdit: string = initialTitle;
        const titleInPlace: InPlaceEditor = new InPlaceEditor({
            type: 'Text',
            mode: 'Inline',
            enableRtl: this.enableRtl,
            value: initialTitle,
            beginEdit: () => {
                titleBeforeEdit = ((this.currentSchema.settings as any).name || 'Untitled Form').toString();
            },
            change: (e: any) => {
                const nextValue: string = (e && e.value !== undefined && e.value !== null)
                    ? String(e.value)
                    : initialTitle;
                if (!(this.currentSchema as any).settings) {
                    (this.currentSchema as any).settings = {};
                }
                const previousName: string = (this.currentSchema.settings as any).name;
                if (previousName === nextValue) {
                    return;
                }
                (this.currentSchema.settings as any).name = nextValue;
                if (this.undoRedoManager) {
                    this.undoRedoManager.pushState(this.currentSchema);
                }
                if (this.pendingComponent === null && this.editingField === null && this.pendingWidgetSwitch === null) {
                    if (this.rightPane) {
                        this.rightPane.openFormSettings(this.currentSchema.settings);
                    }
                }
            },
            cancelClick: () => {
                if (!this.currentSchema.settings) {
                    (this.currentSchema as any).settings = {};
                }
                const previousName: string = (this.currentSchema.settings as any).name;
                (this.currentSchema.settings as any).name = titleBeforeEdit;
                if (previousName !== titleBeforeEdit && this.undoRedoManager) {
                    this.undoRedoManager.pushState(this.currentSchema);
                }
                if (this.pendingComponent === null && this.editingField === null && this.pendingWidgetSwitch === null) {
                    this.rightPane.openFormSettings(this.currentSchema.settings);
                }
            }
        });
        titleInPlace.appendTo(titleHost);
        this.titleInPlaceEditor = titleInPlace;
        this.titleInPlaceEditorHost = titleHost;
    }

    private syncTitleInPlaceEditorFromSchema(): void {
        this.ensureTitleInPlaceEditor();
        if (!this.titleInPlaceEditor) {
            this.ensureTitleInPlaceEditor();
            if (!this.titleInPlaceEditor) {
                return;
            }
        }
        const nextTitle: string = ((this.currentSchema &&
            (this.currentSchema.settings as any) &&
            (this.currentSchema.settings as any).name) || 'Untitled Form').toString();
        try {
            if ((this.titleInPlaceEditor as any).value !== nextTitle) {
                this.titleInPlaceEditor.value = nextTitle;
            }
        } catch (e) {
            /* ignore */
        }
    }
    private applyPaneClassesForCurrent(): void {
        const leftPaneHost: HTMLElement | null = this.element.querySelector(
            '.builder-container > .contentSection > .left-pane'
        );
        const leftPaneToggleHost: HTMLElement | null = this.element.querySelector(
            '.builder-container > .contentSection > .left-pane-toggle'
        );
        const mainSectionHost: HTMLElement | null = this.element.querySelector(
            '.builder-container > .contentSection > .main-section'
        );
        const rightPaneHost: HTMLElement | null = this.element.querySelector(
            '.builder-container > .contentSection > .right-sidebar'
        );
        const rightPaneToggleHost: HTMLElement | null = this.element.querySelector(
            '.builder-container > .contentSection > .right-pane-toggle'
        );
        const contentSection: HTMLElement | null = this.element.querySelector(
            '.builder-container > .contentSection > .main-section > .editor-handle'
        );
        if (!leftPaneHost || !mainSectionHost || !rightPaneHost || !contentSection || !leftPaneToggleHost || !rightPaneToggleHost) {
            return;
        }
        if (this.isMobileNow()) {
            this.applyMobileOnlyResponsiveState(
                leftPaneHost as HTMLElement,
                mainSectionHost as HTMLElement,
                rightPaneHost as HTMLElement,
                contentSection as HTMLElement
            );
        }
        this.applyPaneClasses(
            leftPaneHost as HTMLElement,
            mainSectionHost as HTMLElement,
            rightPaneHost as HTMLElement,
            contentSection as HTMLElement,
            leftPaneToggleHost as HTMLElement,
            rightPaneToggleHost as HTMLElement
        );
    }

    private resolveDesignToolbarSettings(input?: DesignToolbarSettingsModel): DesignToolbarSettings {
        const supplied: DesignToolbarSettingsModel = input || {};
        const validOrientations: string[] = ['Horizontal', 'Vertical'];
        const validPositions: string[] = ['TopCenter', 'BottomCenter', 'TopLeft', 'TopRight', 'BottomLeft', 'BottomRight'];

        let orientation: ToolbarOrientation = 'Horizontal';
        let position: ToolbarPosition = 'BottomCenter';
        let isValid: boolean = true;

        if (supplied.orientation !== undefined && supplied.orientation !== null) {
            if (validOrientations.indexOf(supplied.orientation) !== -1) {
                orientation = supplied.orientation;
            }
            else {
                isValid = false;
            }
        }
        if (supplied.position !== undefined && supplied.position !== null) {
            if (validPositions.indexOf(supplied.position) !== -1) {
                position = supplied.position;
            }
            else {
                isValid = false;
            }
        }

        if (orientation === 'Vertical' && (position === 'TopCenter' || position === 'BottomCenter')) {
            orientation = 'Horizontal';
            isValid = false;
        }

        if (!isValid) {
            this.warnDesignToolbarSettings(supplied.orientation, supplied.position);
        }

        return { orientation: orientation, position: position } as DesignToolbarSettings;
    }

    private repositionToolbar(): void {
        if (!this.element) {
            return;
        }
        if (!this.resolvedDesignToolbarSettings) {
            this.resolvedDesignToolbarSettings = this.resolveDesignToolbarSettings(this.designToolbarSettings);
        }
        const toolbarHost: HTMLElement | null = this.element.querySelector(
            '.builder-container > .contentSection > .main-section > .editor-handle'
        );
        if (!toolbarHost) {
            return;
        }
        this.clearToolbarInlinePosition(toolbarHost);
    }

    private clearToolbarInlinePosition(toolbarHost: HTMLElement): void {
        toolbarHost.style.left = '';
        toolbarHost.style.right = '';
        toolbarHost.style.top = '';
        toolbarHost.style.bottom = '';
        toolbarHost.style.width = '';
        toolbarHost.style.paddingRight = '';
        toolbarHost.style.paddingLeft = '';
        toolbarHost.style.transition = '';
    }

    private warnDesignToolbarSettings(
        suppliedOrientation: string | undefined,
        suppliedPosition: string | undefined
    ): void {
        if (!this.warnedDesignToolbarCombos) {
            this.warnedDesignToolbarCombos = [];
        }
        const comboKey: string = suppliedOrientation + '|' + suppliedPosition;
        if (this.warnedDesignToolbarCombos.indexOf(comboKey) !== -1) {
            return;
        }
        this.warnedDesignToolbarCombos.push(comboKey);
    }

    // eslint-disable-next-line jsdoc/require-param, valid-jsdoc
    /**
     * @private
     */
    public onPropertyChanged(newProps: FormBuilderModel, oldProps: FormBuilderModel): void {
        let modeChanged: boolean = false;
        let reRender: boolean = false;

        if (newProps.mode !== oldProps.mode) {
            reRender = true;
            modeChanged = true;
            if (this.leftPane) {
                this.selectedTreeTab = this.leftPane.isTreeTabSelected();
            }
        }
        if (newProps.schema !== oldProps.schema) {
            this.schemaUpdate();
            this.resetUndoRedoHistory();
            this.handleSchemaUpdate();
            return;
        }
        if (newProps.enableFileUploadImport !== oldProps.enableFileUploadImport) {
            reRender = true;
            modeChanged = false;
        }
        if (newProps.locale !== oldProps.locale) {
            reRender = true;
            modeChanged = false;
        }
        if (newProps.enableRtl !== oldProps.enableRtl) {
            reRender = true;
            modeChanged = false;
        }
        if (newProps.enablePreview !== oldProps.enablePreview) {
            reRender = true;
            modeChanged = false;
        }
        if (newProps.allowExport !== oldProps.allowExport) {
            reRender = true;
            modeChanged = false;
        }
        if (newProps.enablePersistence !== oldProps.enablePersistence) {
            reRender = true;
            modeChanged = false;
        }
        if (newProps.toolboxCategories !== oldProps.toolboxCategories) {
            reRender = true;
            modeChanged = false;
        }
        if (newProps.designToolbarSettings !== oldProps.designToolbarSettings) {
            this.resolvedDesignToolbarSettings = this.resolveDesignToolbarSettings(newProps.designToolbarSettings);
            reRender = true;
            modeChanged = false;
        }
        if (newProps.aiAssistantSettings !== oldProps.aiAssistantSettings) {
            if (this.aiAssistantHost) {
                this.aiAssistantHost.updateSettings();
            }
            this.refreshAiAssistantToolbar();
            if (this.aiAssistantHost && this.aiAssistantSettings == null && this.aiAssistantHost.isOpen()) {
                this.aiAssistantHost.toggle();
            }
            return;
        }
        if (newProps.formTemplates !== oldProps.formTemplates) {
            this.hasExplicitFormTemplates = newProps.formTemplates !== undefined && newProps.formTemplates !== null;
            reRender = true;
            modeChanged = false;
        }
        if (!reRender) { return; }
        this.refreshing = true;
        this.destroy();
        this.render(modeChanged);
        this.refreshing = false;
    }

    /**
     * Handles schema property updates by re-rendering only the main section
     * without destroying the entire Form Builder component.
     *
     * @private
     * @returns {void}
     */
    private handleSchemaUpdate(): void {
        if (this.rightPane && this.currentSchema) {
            const settings: any = (this.currentSchema && (this.currentSchema as any).settings) || {};
            this.rightPane.openFormSettings(settings);
        }

        // Re-render only the main section with the updated schema
        if (this.mainSection && this.currentSchema) {
            this.mainSection.render(this.currentSchema);
        }

        this.syncTitleInPlaceEditorFromSchema();
        this.updateExportButtonState();
    }

    /**
     * Retrieves the definition of a property for the specified component type.
     *
     * @param {FormWidgetType} componentType - The component type whose property definition is retrieved.
     * @param {string} propertyName - The key of the property to retrieve.
     * @returns {PropertyDefinition | undefined} The property definition if found; otherwise, undefined.
     */
    public getProperty(componentType: FormWidgetType, propertyName: string): PropertyDefinition | undefined {
        const componentConfig: any = (componentProperties as any)[componentType as FormWidgetType];
        if (!componentConfig || !Array.isArray(componentConfig.groups)) {
            return undefined;
        }
        for (const group of componentConfig.groups) {
            if (!group || !Array.isArray(group.properties)) { continue; }
            for (const property of group.properties) {
                if (property && property.key === propertyName) {
                    this.dirtyKeys.push({ fieldId: componentType, propertyKey: propertyName });
                    return property as PropertyDefinition;
                }
            }
        }
        return undefined;
    }

    /**
     * Updates or adds a property definition for the specified component type.
     * If a property with the same key already exists in the component's configured
     * groups, it is replaced; otherwise, the property is added to the Display group.
     * When the currently edited field matches the
     * component type, the property editor is reopened to reflect the change.
     *
     * @param {FormWidgetType} componentType - The component type whose property definition is updated.
     * @param {PropertyDefinition} property - The property definition to set.
     * @returns {void}
     */
    public setProperty(componentType: FormWidgetType, property: PropertyDefinition): void {
        if (!property || !property.key) { return; }
        const componentConfig: any = (componentProperties as any)[componentType as FormWidgetType];
        if (!componentConfig || !Array.isArray(componentConfig.groups)) {
            return;
        }
        const clonedProperty: PropertyDefinition = JSON.parse(JSON.stringify(property));
        let updated: boolean = false;
        for (const group of componentConfig.groups) {
            if (!group || !Array.isArray(group.properties)) { continue; }
            for (let i: number = 0; i < group.properties.length; i++) {
                if (group.properties[i as number] && group.properties[i as number].key === property.key) {
                    group.properties[i as number] = clonedProperty;
                    updated = true;
                    break;
                }
            }
            if (updated) { break; }
        }
        if (!updated) {
            let displayGroup: any = componentConfig.groups.find((g: any) => g && g.name === 'Display');
            if (!displayGroup) {
                displayGroup = componentConfig.groups[0];
            }
            if (displayGroup) {
                if (!Array.isArray(displayGroup.properties)) {
                    displayGroup.properties = [];
                }
                displayGroup.properties.push(clonedProperty);
            }
        }
        const currentField: FormNode | null = this.getCurrentEditedField();
        if (this.rightPane && currentField && currentField.id &&
            currentField.type === componentType) {
            this.rightPane.openComponentEditor(currentField, currentField.id, true);
        }
    }

    private getCurrentEditedField(): FormNode | null {
        return this.pendingComponent || this.editingField || null;
    }

    // eslint-disable-next-line valid-jsdoc
    /** @private */
    public destroy(): void {
        if (this.aiAssistantHost) {
            this.aiAssistantHost.destroy();
        }
        this.disposeHeaderControls();
        if (this.windowResizeHandler) {
            window.removeEventListener('resize', this.windowResizeHandler);
            this.windowResizeHandler = null;
        }
        if (this.undoRedoKeydownHandler) {
            this.element.removeEventListener('keydown', this.undoRedoKeydownHandler);
            this.undoRedoKeydownHandler = null;
        }
        if (this.resizeDebounceTimer !== null) {
            clearTimeout(this.resizeDebounceTimer);
            this.resizeDebounceTimer = null;
        }
        if (this.leftPaneHoverTimeout !== null) {
            clearTimeout(this.leftPaneHoverTimeout);
            this.leftPaneHoverTimeout = null;
        }
        if (this.rightPaneHoverTimeout !== null) {
            clearTimeout(this.rightPaneHoverTimeout);
            this.rightPaneHoverTimeout = null;
        }
        if (this.leftPaneToggleHost && this.leftPaneToggleHost.parentNode) {
            this.leftPaneToggleHost.parentNode.removeChild(this.leftPaneToggleHost);
        }
        this.leftPaneToggleHost = null;
        if (this.rightPaneToggleHost && this.rightPaneToggleHost.parentNode) {
            this.rightPaneToggleHost.parentNode.removeChild(this.rightPaneToggleHost);
        }
        this.rightPaneToggleHost = null;
        if (this.mobileLeftPaneToggleHost && this.mobileLeftPaneToggleHost.parentNode) {
            this.mobileLeftPaneToggleHost.parentNode.removeChild(this.mobileLeftPaneToggleHost);
        }
        this.mobileLeftPaneToggleHost = null;
        if (this.mobileRightPaneToggleHost && this.mobileRightPaneToggleHost.parentNode) {
            this.mobileRightPaneToggleHost.parentNode.removeChild(this.mobileRightPaneToggleHost);
        }
        this.mobileRightPaneToggleHost = null;
        if (this.sidebarOverlay && this.sidebarOverlay.parentNode) {
            this.sidebarOverlay.parentNode.removeChild(this.sidebarOverlay);
        }
        this.sidebarOverlay = null;
        if (this.leftPane) {
            this.leftPane.destroy();
            this.leftPane = null;
        }
        if (this.inlineEditingHost) {
            this.inlineEditingHost.destroy();
            this.inlineEditingHost = null;
        }
        if (this.mainSection) {
            this.mainSection.destroy();
            this.mainSection = null;
        }
        if (this.rightPane) {
            this.rightPane.destroy();
            this.rightPane = null;
        }
        super.destroy();
    }

    // eslint-disable-next-line valid-jsdoc
    /** @private */
    public toggleAiAssistant(): void {
        if (this.aiAssistantHost) {
            this.aiAssistantHost.toggle();
            this.refreshAiAssistantToolbar();
        }
    }

    /**
     * Gets whether the form preview is shown.
     * Preview values can be set and validated only while it is shown.
     *
     * @returns {boolean} True while the preview is shown; false in the editor and code views.
     */
    public isFormPreviewOpen(): boolean {
        return !!this.mainSection && !!(this.mainSection as any).isPreviewOpen;
    }

    /**
     * Gets the field types that can be added to the form. These are the toolbox types after `toolboxCategories` is applied,
     * without the types that the Simple `mode` hides.
     *
     * @returns {FormWidgetType[]} The available field types, each listed once.
     */
    public getAvailableFieldTypes(): FormWidgetType[] {
        const palette: Record<string, { type: string }[]> = mergePalette(this.toolboxCategories || defaultPalette, this.mode);
        const types: FormWidgetType[] = [];
        Object.keys(palette).forEach((category: string): void => {
            palette[category as string].forEach((item: { type: string }): void => {
                const type: FormWidgetType = item.type as FormWidgetType;
                if (types.indexOf(type) === -1 && !(this.mode === 'Simple' && simpleModeHiddenTypes.has(type))) {
                    types.push(type);
                }
            });
        });
        return types;
    }

    private get previewPane(): any {
        return this.mainSection ? (this.mainSection as any).previewPane : null;
    }

    private refreshAiAssistantToolbar(): void {
        if (this.mainSection && !this.isFormPreviewOpen()) {
            this.mainSection.render(this.currentSchema);
        }
    }

    // eslint-disable-next-line valid-jsdoc, jsdoc/require-returns
    /**
     * @private
     */
    public getPersistData(): string {
        return this.addOnPersist(['currentSchema', JSON.stringify(this.currentSchema)]);
    }

    // eslint-disable-next-line valid-jsdoc, jsdoc/require-returns
    /**
     * @private
     */
    public getModuleName(): string {
        return 'form-builder';
    }

    /**
     * Programmatically sets a form field's value for user edits.
     *
     * @param  {string} fieldName - The field's `name` (the schema property's `name`).
     * @param  {any} value - The new value to set.
     * @returns {void}
     */
    public setFieldValue(fieldName: string, value: any): void {
        if (this.mainSection) {
            this.mainSection.setFieldValue(fieldName, value);
        }
    }

    /**
     * Removes a form field from the builder canvas by its name.
     *
     * @param {string} fieldName - The field name to remove.
     * @returns {void}
     */
    public removeFieldFromCanvas(fieldName: string): void {
        if (!fieldName) {
            return;
        }
        const field: FormNode | null = this.findComponentByName(
            this.currentSchema.components,
            fieldName
        );
        if (field) {
            this.handleDelete(field.id);
        }
    }

    /**
     * Selects a canvas field by its name and opens its properties.
     *
     * @param {string} fieldName - The name of the field to select.
     * @returns {boolean} Returns whether the form field is selected or not in the design canvas.
     */
    public selectCanvasField(fieldName: string): boolean {
        if (!fieldName) {
            return false;
        }
        const field: FormNode | null = this.findComponentByReference(this.currentSchema.components, fieldName);
        if (!field) {
            return false;
        }
        this.openEditForm();
        this.activeFieldId = field.id;
        MainSection.activeFieldId = field.id;
        this.setPendingComponent(field);
        this.editingField = field;
        this.reRenderCanvas(field.id);
        const rightPane: RightPane | null = this.getOrCreateRightPane();
        if (rightPane) {
            rightPane.openComponentEditor(field, field.id);
        }
        return true;
    }

    /**
     * Adds a field to the canvas.
     *
     * @param {FormWidgetType} fieldType - The type of field to add.
     * @param {string} referenceFieldName - Optional name of the field to position the new field around.
     * @param {string} position - Whether to add above or below the reference field; defaults to below.
     * @param {Record<string, any>} properties - Specifies the properties to be set to the form field.
     * @returns {boolean} When no reference field is provided, the new field is added at the end of the form.
     */
    public addFieldToCanvas(
        fieldType: FormWidgetType,
        referenceFieldName?: string,
        position?: 'Above' | 'Below',
        properties?: Record<string, unknown>
    ): boolean {
        const componentConfig: any = (componentProperties as any)[fieldType as FormWidgetType];
        if (!componentConfig) {
            return false;
        }
        const referenceName: string = referenceFieldName ? referenceFieldName.trim() : '';
        if (referenceName && position && position !== 'Above' && position !== 'Below') {
            return false;
        }

        let label: string = '';
        const groups: any[] = componentConfig.groups || [];
        for (const group of groups) {
            const labelProperty: PropertyDefinition | undefined = (group.properties || [])
                .find((property: PropertyDefinition) => property.key === 'label');
            if (labelProperty && labelProperty.default !== undefined) {
                label = String(labelProperty.default);
                break;
            }
        }
        const customLabel: unknown = properties ? properties['label'] : undefined;
        const fieldLabel: string = typeof customLabel === 'string' ? customLabel : label;
        const newField: FormNode = Object.assign({}, properties || {}, {
            id: generateId(fieldType),
            type: fieldType,
            label: fieldLabel,
            name: properties && typeof properties['name'] === 'string' ? properties['name'] : generateName(fieldType)
        });
        let nextSchema: FormSchema;
        if (!referenceName) {
            nextSchema = insertAtRoot(this.currentSchema, newField);
        } else {
            const referenceField: FormNode | null = this.findComponentByReference(
                this.currentSchema.components,
                referenceName
            );
            if (!referenceField) {
                return false;
            }
            const insert: any = position === 'Above' ? insertBeforeById : insertAfterById;
            const result: any = insert(
                this.currentSchema.components || [],
                referenceField.id,
                newField
            );
            if (!result.inserted) {
                return false;
            }
            nextSchema = { ...this.currentSchema, components: result.components };
        }

        this.openEditForm();
        this.currentSchema = nextSchema;
        this.activeFieldId = newField.id;
        MainSection.activeFieldId = newField.id;
        this.setPendingComponent(newField);
        this.editingField = newField;
        this.reRenderCanvas(newField.id);
        const rightPane: RightPane | null = this.getOrCreateRightPane();
        if (rightPane) {
            rightPane.openComponentEditor(newField, newField.id);
        }
        return true;
    }

    private findComponentByReference(components: FormNode[], reference: string): FormNode | null {
        const byName: FormNode | null = this.findComponentByName(components, reference);
        if (byName) { return byName; }
        const byId: FormNode | null = this.findComponentById(components, reference);
        if (byId) { return byId; }
        const schema: UnifiedSchema = this.getSchema();
        const property: any = schema && schema.properties ? schema.properties[reference as string] : null;
        if (property) {
            const byPropertyId: FormNode | null = property.id
                ? this.findComponentById(components, String(property.id))
                : null;
            if (byPropertyId) { return byPropertyId; }
            if (property.name) {
                const byPropertyName: FormNode | null = this.findComponentByName(components, String(property.name));
                if (byPropertyName) { return byPropertyName; }
            }
            if (property.label) {
                const byPropertyLabel: FormNode | null = this.findComponentByReferenceLabel(components, String(property.label));
                if (byPropertyLabel) { return byPropertyLabel; }
            }
        }
        return this.findComponentByReferenceLabel(components, reference);
    }

    private findComponentByReferenceLabel(components: FormNode[], reference: string): FormNode | null {
        const normalizedReference: string = reference.trim().toLowerCase();
        for (const component of components) {
            if ((component.label && component.label.trim().toLowerCase() === normalizedReference) ||
                (component.name && component.name.trim().toLowerCase() === normalizedReference) ||
                (component.id && component.id.trim().toLowerCase() === normalizedReference)) {
                return component;
            }
            if (component.children) {
                const found: FormNode | null = this.findComponentByReferenceLabel(component.children, reference);
                if (found) { return found; }
            }
            if (component.tableCells) {
                for (const row of component.tableCells) {
                    for (const cell of row) {
                        const found: FormNode | null = this.findComponentByReferenceLabel(cell, reference);
                        if (found) { return found; }
                    }
                }
            }
            if (component.tabItems) {
                for (const tab of component.tabItems) {
                    if (tab.content) {
                        const found: FormNode | null = this.findComponentByReferenceLabel(tab.content, reference);
                        if (found) { return found; }
                    }
                }
            }
        }
        return null;
    }

    /**
     * Moves a field before or after another field on the canvas.
     *
     * @param {string} fieldName - The name of the field to move.
     * @param {string} referenceFieldName - The name of the field to move it relative to.
     * @param {string} position - Whether to place the field before or after the reference field.
     * @returns {void}
     */
    public moveCanvasField(
        fieldName: string,
        referenceFieldName: string,
        position: 'before' | 'after'
    ): void {
        if (!fieldName || !referenceFieldName ||
            (position !== 'before' && position !== 'after')) {
            return;
        }
        const components: FormNode[] = this.currentSchema.components || [];
        const field: FormNode | null = this.findComponentByName(components, fieldName);
        const referenceField: FormNode | null = this.findComponentByName(components, referenceFieldName);
        if (!field || !referenceField || field.id === referenceField.id ||
            this.isDescendantOf(field.id, referenceField.id, components)) {
            return;
        }

        const schemaWithoutField: FormSchema = removeById(this.currentSchema, field.id);
        const insert: any = position === 'before' ? insertBeforeById : insertAfterById;
        const result: any = insert(schemaWithoutField.components || [], referenceField.id, field);
        if (!result.inserted) {
            return;
        }
        this.currentSchema = { ...schemaWithoutField, components: result.components };
        this.reRenderCanvas(field.id);
    }

    /**
     * Sets preview form data.
     *
     * @param {Record<string, FieldDataType>} data - The form values keyed by field name.
     * @returns {void}
     */
    public setPreviewFormData(data: Record<string, FieldDataType>): void {
        if (this.mainSection) {
            this.mainSection.setPreviewFormData(data);
        }
    }

    /**
     * Sets a preview form field's value.
     *
     * @param {string} fieldName - The field name.
     * @param {any} value - The value to set.
     * @returns {void}
     */
    public setPreviewFormFieldValue(fieldName: string, value: any): void {
        if (this.mainSection) {
            this.mainSection.setFieldValue(fieldName, value);
        }
    }

    /**
     * Validates all fields in the preview form.
     *
     * @returns {boolean} Whether the preview form is valid.
     */
    public validatePreviewForm(): boolean {
        if (this.mainSection) {
            return this.mainSection.validatePreviewForm();
        }
        return false;
    }

    /**
     * Validates one field in the preview form.
     *
     * @param {string} fieldName - The field name.
     * @returns {boolean} Whether the field is valid.
     */
    public validatePreviewFormField(fieldName: string): boolean {
        if (this.mainSection) {
            return this.mainSection.validatePreviewFormField(fieldName);
        }
        return false;
    }

    /**
     * Opens the form preview.
     *
     * @returns {void}
     */
    public openPreview(): void {
        if (this.mainSection) {
            this.mainSection.openPreview();
        }
    }

    /**
     * Returns to the form editing view.
     *
     * @returns {void}
     */
    public openEditForm(): void {
        if (this.mainSection) {
            this.mainSection.openEditForm();
        }
    }

    /**
     * Opens the form schema code view.
     *
     * @returns {void}
     */
    public openCodeView(): void {
        if (this.mainSection) {
            this.mainSection.openCodeView();
        }
    }

    /**
     * Returns the current form schema, optionally downloading it as a JSON file.
     *
     * @param {boolean} download - Whether to download the schema.
     * @param {string} filename - The name to use for the downloaded file.
     * @returns {Schema} The current form schema.
     */
    public getSchema(download: boolean = false, filename?: string): Schema {
        const schema: Schema = splitSchema(this.currentSchema);
        if (download && !isDefaultFormSchema(this.currentSchema)) {
            const timestamp: string = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');
            const blob: Blob = new Blob(
                [JSON.stringify(schema, null, 2)],
                { type: 'application/json' }
            );
            const url: string = URL.createObjectURL(blob);
            try {
                const link: HTMLAnchorElement = document.createElement('a');
                link.href = url;
                link.download = filename || 'form-schema-' + timestamp + '.json';
                document.body.appendChild(link);
                link.click();
                link.remove();
            } finally {
                URL.revokeObjectURL(url);
            }
        }
        return schema;
    }

    /**
     * Loads a form schema into the builder for editing.
     *
     * @param {Schema | string} schema - The form schema object to load.
     * @returns {void}
     */
    public setSchema(schema: Schema | string | Record<string, unknown>): void {
        const isEmptySchema: boolean = typeof schema === 'object' && schema !== null &&
            Object.keys(schema).length === 0;
        const schemaInput: string = typeof schema === 'string' ? schema : JSON.stringify(schema);
        const nextSchema: FormSchema = isEmptySchema
            ? defaultFormSchema()
            : importSplitSchemas(schemaInput, defaultFormSchema());
        this.currentSchema = nextSchema;
        this.resetUndoRedoHistory();
        this.setProperties({ schema: schema }, true);
        this.reRenderCanvas();
    }

    private resetUndoRedoHistory(): void {
        if (!this.undoRedoManager) {
            return;
        }
        this.undoRedoManager.clear();
        this.undoRedoManager.pushState(this.currentSchema);
    }

    /**
     * Writes a prompt response to the hosted AI AssistView.
     * The call is ignored when the hosted view has not been created.
     *
     * @param {string | Object} outputResponse - Response content forwarded to AI AssistView.
     * @param {boolean} [isFinalUpdate] - Whether this update is the final chunk.
     * @param {boolean} [hideDialog] - Hides the AI Assist dialog, if set true.
     * @returns {void}
     *
     * @example
     * formBuilder.aiAssistantPromptRequest = (args) => {
     *     formBuilder.addAIPromptResponse('Generated answer');
     * };
     */
    public addAIPromptResponse(
        outputResponse: string | Object,
        isFinalUpdate?: boolean,
        hideDialog?: boolean
    ): void {
        if (!this.aiAssistantHost || !this.aiAssistantHost.assistView) {
            return;
        }
        this.aiAssistantHost.assistView.addPromptResponse(outputResponse, isFinalUpdate);
        if (hideDialog) {
            this.hideAIAssistantDialog();
        }
    }

    private hideAIAssistantDialog(): void {
        if (!this.aiAssistantHost) {
            return;
        }
        if (this.aiAssistantHost.dialog) {
            const container: HTMLElement | null = document.getElementById('ai-assistant-container');
            if (container) {
                container.style.display = 'none';
            }
            this.aiAssistantHost.dialog.hide();
        }
    }

    private handleCopySchema(): void {
        const splitData: any = splitSchema(this.currentSchema as any);
        const payload: string = JSON.stringify(splitData, null, 2);
        if ((navigator as LocalNavigator).clipboard && (navigator as LocalNavigator).clipboard.writeText) {
            (navigator as LocalNavigator).clipboard.writeText(payload).catch(() => {
                // Ignore clipboard failures for now.
            });
        }
    }

    private handleApplySchema(jsonText: string): void {
        try {
            const merged: FormSchema = importSplitSchemas(jsonText, this.currentSchema, true);
            const currentJson: string = JSON.stringify(splitSchema(this.currentSchema as any));
            const mergedJson: string = JSON.stringify(splitSchema(merged as any));
            if (currentJson === mergedJson) {
                return;
            }
            this.currentSchema = merged;
            this.resetUndoRedoHistory();
            this.syncTitleInPlaceEditorFromSchema();
            const selectedField: FormNode | null = this.activeFieldId
                ? this.findComponentById(this.currentSchema.components, this.activeFieldId)
                : null;
            if (selectedField && !(componentProperties as any)[selectedField.type]) {
                this.setPendingComponent(null);
                this.editingField = null;
                this.pendingWidgetSwitch = null;
                this.pendingDropContext = null;
            }
            if (this.mainSection) {
                this.mainSection.refreshJsonViewer(this.currentSchema);
            }
            if (this.rightPane) {
                this.rightPane.updateFormSchema(this.currentSchema, true);
            }
            this.updateExportButtonState();
        } catch (e) {
            // Invalid schema — the JSON editor already shows validation errors.
        }
    }

    private handleResetSchema(): void {
        this.currentSchema = defaultFormSchema();
        if (this.mainSection) {
            this.mainSection.render(this.currentSchema);
            this.mainSection.refreshJsonViewer(this.currentSchema);
        }
        if (this.leftPane) {
            this.leftPane.notifySchemaChanged(this.currentSchema);
        }
        if (this.rightPane) {
            this.rightPane.updateFormSchema(this.currentSchema);
        }
        this.updateExportButtonState();
        this.rightPane.openFormSettings(this.currentSchema.settings);
        this.resetUndoRedoHistory();
    }

    private handleAddPage(): void {
        const previousSchema: FormSchema = this.currentSchema;
        this.setPendingComponent(null);
        this.editingField = null;
        this.pendingWidgetSwitch = null;
        this.pendingDropContext = null;
        this.activeFieldId = null;
        MainSection.activeFieldId = null;

        const components: FormNode[] = (this.currentSchema.components || []).filter(
            (component: FormNode): boolean => component.id !== 'default-submit-button'
        );
        let pageCount: number = 0;
        components.forEach((component: FormNode): void => {
            if (isPageNode(component)) {
                pageCount++;
            }
        });
        let nextComponents: FormNode[];
        let pageCommand: BatchCommand;

        if (pageCount === 0) {
            const firstPage: PageNode = this.createPageNode(1, components as LayoutNode[]);
            const secondPage: PageNode = this.createPageNode(2, []);
            nextComponents = [
                firstPage as unknown as FormNode,
                secondPage as unknown as FormNode
            ];
            pageCommand = this.createFirstPageCommand(previousSchema, components, firstPage, secondPage);
        } else {
            const nextPage: PageNode = this.createPageNode(pageCount + 1, []);
            nextComponents = components.concat(nextPage as unknown as FormNode);
            pageCommand = this.createAppendPageCommand(previousSchema, components, nextPage);
        }

        this.currentSchema = {
            ...this.currentSchema,
            components: nextComponents,
            settings: {
                ...(this.currentSchema.settings || {}),
                formType: 'wizard'
            }
        };
        this.undoRedoManager.pushCommand(pageCommand, this.currentSchema);
        this.reRenderCanvas();
        if (this.rightPane) {
            this.rightPane.updateFormSchema(this.currentSchema);
            this.rightPane.openFormSettings(this.currentSchema.settings);
        }
    }

    private createPageNode(index: number, children: LayoutNode[]): PageNode {
        return {
            id: generateId('page'),
            type: 'page',
            name: generateName('page'),
            pageTitle: 'Page ' + index,
            pageSubtitle: '',
            children: children
        };
    }

    private createAppendPageCommand(
        previousSchema: FormSchema,
        components: FormNode[],
        page: PageNode
    ): BatchCommand {
        const commands: UndoRedoCommand[] = [];
        let workingSchema: FormSchema = this.removeDefaultSubmitForPageCommand(previousSchema, commands);
        const insert: InsertCommand = {
            type: 'insert',
            location: { kind: 'root' },
            index: components.length,
            node: page as unknown as FormNode,
            inverse: null as any
        };
        insert.inverse = {
            type: 'remove',
            location: insert.location,
            index: insert.index,
            node: insert.node,
            inverse: insert
        };
        commands.push(insert);
        workingSchema = applyCommand(workingSchema, insert);
        commands.push(this.createSchemaMetadataCommand(previousSchema, {
            ...workingSchema,
            settings: { ...(previousSchema.settings || {}), formType: 'wizard' }
        }));
        return this.createBatchCommand(commands);
    }

    private createFirstPageCommand(
        previousSchema: FormSchema,
        components: FormNode[],
        firstPage: PageNode,
        secondPage: PageNode
    ): BatchCommand {
        const commands: UndoRedoCommand[] = [];
        let workingSchema: FormSchema = this.removeDefaultSubmitForPageCommand(previousSchema, commands);

        [{ ...firstPage, children: [] }, secondPage].forEach((page: PageNode, index: number): void => {
            const insert: InsertCommand = {
                type: 'insert',
                location: { kind: 'root' },
                index: index,
                node: page as unknown as FormNode,
                inverse: null as any
            };
            insert.inverse = {
                type: 'remove',
                location: insert.location,
                index: insert.index,
                node: insert.node,
                inverse: insert
            };
            commands.push(insert);
            workingSchema = applyCommand(workingSchema, insert);
        });

        components.forEach((component: FormNode): void => {
            const source: { location: FieldLocation; index: number; node: FormNode } | null =
                findFieldLocation(workingSchema, component.id);
            const firstPageInSchema: FormNode | undefined =
                (workingSchema.components || []).find((item: FormNode): boolean => item.id === firstPage.id);
            if (!source || !firstPageInSchema || source.location.kind !== 'root') {
                throw new Error('Failed to build page conversion undo history');
            }
            const childIndex: number = (firstPageInSchema.children || []).length;
            const move: MoveCommand = {
                type: 'move',
                fieldId: component.id,
                fromLocation: source.location,
                toLocation: { kind: 'children', parentId: firstPage.id },
                fromIndex: source.index,
                toIndex: childIndex,
                node: JSON.parse(JSON.stringify(source.node)),
                inverse: null as any
            };
            move.inverse = {
                type: 'move',
                fieldId: component.id,
                fromLocation: move.toLocation,
                toLocation: move.fromLocation,
                fromIndex: childIndex,
                toIndex: source.index,
                node: move.node,
                inverse: move
            };
            commands.push(move);
            workingSchema = applyCommand(workingSchema, move);
        });

        commands.push(this.createSchemaMetadataCommand(previousSchema, {
            ...previousSchema,
            settings: { ...(previousSchema.settings || {}), formType: 'wizard' }
        }));
        return this.createBatchCommand(commands);
    }

    private removeDefaultSubmitForPageCommand(
        schema: FormSchema,
        commands: UndoRedoCommand[]
    ): FormSchema {
        const index: number = (schema.components || []).findIndex(
            (component: FormNode): boolean => component.id === 'default-submit-button'
        );
        if (index < 0) { return schema; }
        const node: FormNode = (schema.components || [])[index as number];
        const remove: RemoveCommand = {
            type: 'remove',
            location: { kind: 'root' },
            index: index,
            node: JSON.parse(JSON.stringify(node)),
            inverse: null as any
        };
        remove.inverse = {
            type: 'insert',
            location: remove.location,
            index: index,
            node: remove.node,
            inverse: remove
        };
        commands.push(remove);
        return applyCommand(schema, remove);
    }

    private createSchemaMetadataCommand(
        previousSchema: FormSchema,
        nextSchema: FormSchema
    ): SchemaMetadataCommand {
        const command: SchemaMetadataCommand = {
            type: 'schemaMetadata',
            previousSettings: previousSchema.settings,
            nextSettings: nextSchema.settings,
            inverse: null as any
        };
        command.inverse = {
            type: 'schemaMetadata',
            previousSettings: command.nextSettings,
            nextSettings: command.previousSettings,
            inverse: command
        };
        return command;
    }

    private createBatchCommand(commands: UndoRedoCommand[]): BatchCommand {
        const batch: BatchCommand = { type: 'batch', commands: commands, inverse: null as any };
        batch.inverse = {
            type: 'batch',
            commands: commands.slice().reverse().map(
                (command: UndoRedoCommand): UndoRedoCommand => command.inverse
            ),
            inverse: batch
        };
        return batch;
    }

    private handleModeSelect(args: { item: ItemModel }): void {
        if (!args || !args.item || !args.item.id) {
            return;
        }
        const selectedMode: 'Simple' | 'Developer' = args.item.id === 'simple' ? 'Simple' : 'Developer';
        (this as any).mode = selectedMode;
    }

    private openImportSchemaDialog(): void {
        if (!this.importSchemaDialog) {
            this.importSchemaDialog = new ImportSchemaDialog({
                element: this.element,
                enableRtl: this.enableRtl,
                enableFileUpload: this.enableFileUploadImport,
                l10n: this.l10n,
                onImport: (schema: FormSchema) => {
                    this.currentSchema = schema;
                    this.resetUndoRedoHistory();
                    this.reRenderCanvas();
                    this.syncTitleInPlaceEditorFromSchema();
                }
            });
        }
        this.importSchemaDialog.open();
    }

    private downloadCombinedSchema(): void {
        this.getSchema(true);
    }

    private disposeHeaderControls(): void {
        if (this.importButton) {
            try {
                this.importButton.destroy();
            } catch (e) {
                // ignore
            }
            this.importButton = null;
        }
        if (this.exportJsonButton) {
            try {
                this.exportJsonButton.destroy();
            } catch (e) {
                // ignore
            }
            this.exportJsonButton = null;
        }
        if (this.importSchemaDialog) {
            this.importSchemaDialog.destroy();
            this.importSchemaDialog = null;
        }
        if (this.modeDropDownButton) {
            try {
                this.modeDropDownButton.destroy();
            } catch (e) {
                /* ignore */
            }
            this.modeDropDownButton = null;
        }
        this.modeDropDownHost = null;
        if (this.titleInPlaceEditor) {
            try {
                this.titleInPlaceEditor.destroy();
            } catch (e) {
                /* ignore */
            }
            this.titleInPlaceEditor = null;
        }
        this.titleInPlaceEditorHost = null;
        this.exportSeparator = null;
    }

    private handleDrop(
        component: FormNode,
        dropTargetIndex?: number | null,
        dropPosition?: 'before' | 'after' | null
    ): void {
        this.setPendingComponent(component);
        this.editingField = component;
        this.pendingDropContext = {
            isNested: false,
            parentId: undefined,
            cellInfo: undefined,
            parentPath: undefined,
            targetIndex: dropTargetIndex !== undefined ? dropTargetIndex : null,
            targetPosition: dropPosition !== undefined ? dropPosition : null
        };

        this.currentSchema = insertAtRoot(
            this.currentSchema,
            component,
            dropTargetIndex,
            dropPosition
        );
        this.handlePropertyDialogSave(component);
        this.activeFieldId = component.id;
        MainSection.activeFieldId = component.id;
        this.reRenderCanvas(component.id);
        this.rightPane.openComponentEditor(component, component.id);
        this.pendingDropContext = null;
        this.undoRedoManager.pushState(this.currentSchema);
    }

    private handleLeftPaneDrop(
        component: FormNode,
        dropTargetIndex?: number | null,
        dropPosition?: 'before' | 'after' | null
    ): void {
        if ((this.currentSchema.components || []).some((node: FormNode): boolean => isPageNode(node))) {
            return;
        }
        this.handleDrop(component, dropTargetIndex, dropPosition);
    }

    private handleNestedDrop(
        parentId: string,
        component: FormNode,
        cellInfo?: { row: number; col: number; tabIndex?: number },
        parentPath?: string,
        dropTargetIndex?: number | null,
        dropPosition?: 'before' | 'after' | null
    ): void {
        let targetParentId: string = parentId;
        let targetCellInfo: { row: number; col: number; tabIndex?: number } | undefined = cellInfo;
        let targetParentPath: string | undefined = parentPath;
        let targetIndex: number | null | undefined = dropTargetIndex;
        if (dropPosition) {
            const parent: FormNode | null = this.findComponentById(this.currentSchema.components, parentId);
            if (parent && parent.type === 'table'
                && (parent.cssClass || '').split(/\s+/).indexOf('e-form-builder-resize-table') >= 0) {
                const tableLocation: { location: FieldLocation; index: number; node: FormNode } | null =
                    findFieldLocation(this.currentSchema, parentId);
                if (tableLocation && tableLocation.location.kind === 'root') {
                    this.handleDrop(component, tableLocation.index, dropPosition);
                    return;
                }
                if (tableLocation) {
                    const location: FieldLocation = tableLocation.location;
                    targetParentId = location.parentId;
                    targetParentPath = location.parentId;
                    targetIndex = tableLocation.index;
                    targetCellInfo = location.kind === 'cell'
                        ? { row: location.row, col: location.col }
                        : location.kind === 'tab'
                            ? { row: 0, col: 0, tabIndex: location.tabIndex }
                            : undefined;
                }
            }
        }
        this.setPendingComponent(component);
        this.editingField = component;
        this.pendingDropContext = {
            isNested: true,
            parentId: targetParentId,
            cellInfo: targetCellInfo,
            parentPath: targetParentPath,
            targetIndex: targetIndex !== undefined ? targetIndex : null,
            targetPosition: dropPosition !== undefined ? dropPosition : null
        };

        this.currentSchema = insertAtNested(
            this.currentSchema,
            targetParentId,
            targetParentPath,
            targetCellInfo,
            component,
            targetIndex,
            dropPosition
        );
        this.handlePropertyDialogSave(component);
        MainSection.activeFieldId = component.id;
        this.reRenderCanvas();
        this.activeFieldId = component.id;
        this.rightPane.openComponentEditor(component, component.id);
        this.pendingDropContext = null;
        const inserted: { location: FieldLocation; index: number; node: FormNode } | null =
            findFieldLocation(this.currentSchema, component.id);
        if (inserted && inserted.location.kind !== 'root') {
            const node: FormNode = JSON.parse(JSON.stringify(inserted.node));
            const insert: InsertCommand = {
                type: 'insert',
                location: inserted.location,
                index: inserted.index,
                node: node,
                inverse: null as any
            };
            insert.inverse = {
                type: 'remove',
                location: inserted.location,
                index: inserted.index,
                node: node,
                inverse: insert
            };
            this.undoRedoManager.pushCommand(insert, this.currentSchema);
        } else {
            this.undoRedoManager.pushState(this.currentSchema);
        }
    }

    private handleFieldResize(args: {
        fieldId: string;
        startClientX: number;
        endClientX: number;
        startWidth: number;
        containerWidth: number;
    }): void {
        const units: number | null = calculateResizeUnits(
            args.startClientX,
            args.endClientX,
            args.startWidth,
            args.containerWidth,
            this.enableRtl
        );
        if (units === null) {
            return;
        }
        const result: FieldResizeResult | null = resizeFieldInSchema(this.currentSchema, args.fieldId, units);
        if (!result) {
            return;
        }
        const cleanup: { schema: FormSchema; commands: UndoRedoCommand[] } = removeEmptyResizeTablesWithCommands(result.schema);
        const nextSchema: FormSchema = cleanup.schema;
        const persistedTable: { location: FieldLocation; index: number; node: FormNode } | null =
            findFieldLocation(nextSchema, result.table.id);
        const resize: UndoRedoCommand = createCollectionReplaceCommand(
            result.location,
            result.index,
            result.previousNodes,
            result.nextNodes
        );
        let resizeCommand: UndoRedoCommand = resize;
        if (cleanup.commands.length > 0) {
            const resizeCommands: UndoRedoCommand[] = [resize];
            resizeCommands.push(...cleanup.commands);
            resizeCommand = this.createBatchCommand(resizeCommands);
        }
        this.currentSchema = nextSchema;
        MainSection.activeFieldId = args.fieldId;
        this.activeFieldId = args.fieldId;
        this.reRenderCanvas();
        this.undoRedoManager.pushCommand(resizeCommand, this.currentSchema);
        if (this.onFieldPropertyChanged) {
            this.trigger('onFieldPropertyChanged', {
                propertyName: 'layout',
                propertyValue: persistedTable ? persistedTable.node : null,
                fieldName: args.fieldId
            });
        }
    }

    private handleReorder(newComponents: FormNode[]): void {
        this.currentSchema = reorderRoot(this.currentSchema, newComponents);
        this.reRenderCanvas();
        this.undoRedoManager.pushState(this.currentSchema);
    }

    private handleCrossContainerMove(
        component: FormNode,
        fromLocation: { parentId: string | null; cellInfo?: { row?: number; col?: number; tabIndex?: number }; index: number },
        toLocation: {
            parentId: string | null;
            cellInfo?: { row?: number; col?: number; tabIndex?: number };
            index: number | null;
            dropPosition?: 'before' | 'after' | null;
        }
    ): void {
        const source: { location: FieldLocation; index: number; node: FormNode } | null =
            findFieldLocation(this.currentSchema, component.id);
        if (!source) { return; }

        let destination: FieldLocation = toLocation.parentId === null
            ? { kind: 'root' }
            : nestedFieldLocation(toLocation.parentId, toLocation.cellInfo);
        let targetIndex: number | null = toLocation.index;
        let isResizeTableTarget: boolean = false;
        if (toLocation.parentId && toLocation.dropPosition) {
            const targetParent: FormNode | null = this.findComponentById(
                this.currentSchema.components,
                toLocation.parentId
            );
            if (targetParent && targetParent.type === 'table'
                && (targetParent.cssClass || '').split(/\s+/).indexOf('e-form-builder-resize-table') >= 0) {
                const tableLocation: { location: FieldLocation; index: number; node: FormNode } | null =
                    findFieldLocation(this.currentSchema, toLocation.parentId);
                if (tableLocation) {
                    destination = tableLocation.location;
                    targetIndex = tableLocation.index;
                    isResizeTableTarget = true;
                }
            }
        }
        let destinationIndex: number = dropIndex(
            this.currentSchema,
            destination,
            targetIndex,
            toLocation.dropPosition
        );
        if (isResizeTableTarget && sameFieldLocation(source.location, destination)
            && source.index < destinationIndex) {
            destinationIndex--;
        }
        const node: FormNode = JSON.parse(JSON.stringify(source.node));
        const move: MoveCommand = {
            type: 'move',
            fieldId: component.id,
            fromLocation: source.location,
            toLocation: destination,
            fromIndex: source.index,
            toIndex: destinationIndex,
            node: node,
            inverse: null as any
        };
        move.inverse = {
            type: 'move',
            fieldId: component.id,
            fromLocation: destination,
            toLocation: source.location,
            fromIndex: destinationIndex,
            toIndex: source.index,
            node: node,
            inverse: move
        };
        const movedSchema: FormSchema = applyCommand(this.currentSchema, move);
        const cleanup: { schema: FormSchema; commands: UndoRedoCommand[] } = removeEmptyResizeTablesWithCommands(movedSchema);
        this.currentSchema = cleanup.schema;
        this.reRenderCanvas();
        if (cleanup.commands.length > 0) {
            const moveCommands: UndoRedoCommand[] = [move];
            moveCommands.push(...cleanup.commands);
            this.undoRedoManager.pushCommand(
                this.createBatchCommand(moveCommands),
                this.currentSchema
            );
        } else {
            this.undoRedoManager.pushCommand(move, this.currentSchema);
        }
    }

    private handleNestedReorder(
        parentId: string,
        parentPath: string,
        newChildren: FormNode[],
        cellInfo?: { row?: number; col?: number; tabIndex?: number }
    ): void {
        const location: FieldLocation = nestedFieldLocation(parentId, cellInfo);
        const previousOrder: string[] = getFieldIdsAtLocation(this.currentSchema, location);
        const nextOrder: string[] = newChildren.map((field: FormNode) => field.id);
        this.currentSchema = reorderNested(this.currentSchema, parentId, newChildren, cellInfo);
        this.reRenderCanvas();
        this.pushNestedReorder(location, previousOrder, nextOrder);
    }

    private pushNestedReorder(
        location: FieldLocation,
        previousOrder: string[],
        nextOrder: string[]
    ): void {
        if (previousOrder.length !== nextOrder.length
            || previousOrder.some((id: string, index: number) => id !== nextOrder[index as number])) {
            const reorder: ReorderCommand = {
                type: 'reorder',
                location: location,
                previousOrder: previousOrder,
                nextOrder: nextOrder,
                inverse: null as any
            };
            reorder.inverse = {
                type: 'reorder',
                location: location,
                previousOrder: nextOrder,
                nextOrder: previousOrder,
                inverse: reorder
            };
            this.undoRedoManager.pushCommand(reorder, this.currentSchema);
        } else {
            this.undoRedoManager.pushState(this.currentSchema);
        }
    }

    private handleDelete(fieldId: string, isReordering?: boolean): void {
        const schemaBeforeDelete: FormSchema = this.currentSchema;
        const compsBefore: FormNode[] = (this.currentSchema.components || []).slice();
        let pageUnwrapCommand: BatchCommand | null = null;
        let targetPageIndex: number = -1;
        for (let i: number = 0; i < compsBefore.length; i++) {
            if (isPageNode(compsBefore[i as number])) {
                if (compsBefore[i as number].id === fieldId) {
                    targetPageIndex = i;
                }
            }
        }
        const removed: { location: FieldLocation; index: number; node: FormNode } | null =
            findFieldLocation(this.currentSchema, fieldId);
        let removedFromResizeTable: boolean = false;
        if (removed && removed.location.kind === 'cell') {
            const table: FormNode | null = this.findComponentById(compsBefore, removed.location.parentId);
            removedFromResizeTable = !!table && table.type === 'table'
                && (table.cssClass || '').split(/\s+/).indexOf('e-form-builder-resize-table') >= 0;
        }

        if (
            this.pendingComponent &&
            (this.pendingComponent.id === fieldId ||
                this.isDescendantOf(fieldId, this.pendingComponent.id, compsBefore)) &&
                !isReordering
        ) {
            this.setPendingComponent(null);
        }
        if (
            this.editingField &&
            (this.editingField.id === fieldId ||
                this.isDescendantOf(fieldId, this.editingField.id, compsBefore)) &&
                !isReordering
        ) {
            this.editingField = null;        }
        if (
            this.pendingWidgetSwitch &&
            (this.pendingWidgetSwitch.fieldId === fieldId ||
                this.isDescendantOf(fieldId, this.pendingWidgetSwitch.fieldId, compsBefore))
        ) {
            this.pendingWidgetSwitch = null;
        }
        if (this.activeFieldId === fieldId) {
            this.activeFieldId = null;
            MainSection.activeFieldId = null;
        }

        this.currentSchema = removeById(this.currentSchema, fieldId);
        if (!isReordering && targetPageIndex >= 0) {
            const remainingComponents: FormNode[] = compsBefore.filter(
                (component: FormNode): boolean => component.id !== fieldId
            );
            let remainingPageIndex: number = -1;
            let remainingPageCount: number = 0;
            for (let i: number = 0; i < remainingComponents.length; i++) {
                if (isPageNode(remainingComponents[i as number])) {
                    remainingPageCount++;
                    remainingPageIndex = i;
                }
            }
            const pageToUnwrap: FormNode | null = remainingPageCount === 1
                ? remainingComponents[remainingPageIndex as number]
                : (remainingPageCount === 0 ? compsBefore[targetPageIndex as number] : null);
            if (pageToUnwrap && isPageNode(pageToUnwrap)) {
                const pageChildren: FormNode[] = pageToUnwrap.children || [];
                const componentsWithoutPage: FormNode[] = remainingPageCount === 0
                    ? remainingComponents
                    : remainingComponents.filter(
                        (component: FormNode): boolean => component.id !== pageToUnwrap.id
                    );
                const insertIndex: number = remainingPageCount === 0
                    ? targetPageIndex
                    : remainingPageIndex;
                const rootComponents: FormNode[] = componentsWithoutPage.slice();
                rootComponents.splice(insertIndex, 0, ...pageChildren);
                const settings: { [key: string]: any } = {
                    ...(this.currentSchema.settings || {})
                };
                delete settings.formType;
                this.currentSchema = {
                    ...this.currentSchema,
                    components: rootComponents,
                    settings: settings
                };
                pageUnwrapCommand = this.createPageUnwrapCommand(
                    schemaBeforeDelete,
                    this.currentSchema,
                    pageToUnwrap
                );
            } else {
                this.currentSchema = removeById(this.currentSchema, fieldId);
            }
        } else {
            this.currentSchema = removeById(this.currentSchema, fieldId);
        }
        if (!isReordering) {
            this.currentSchema = removeEmptyResizeTables(this.currentSchema);
        }
        this.reRenderCanvas();

        if (!isReordering) {
            const activeField: FormNode | null = this.activeFieldId
                ? this.findComponentById(this.currentSchema.components, this.activeFieldId)
                : null;
            if (!activeField) {
                if (this.activeFieldId) {
                    this.activeFieldId = null;
                    MainSection.activeFieldId = null;
                }
                this.rightPane.openFormSettings(this.currentSchema.settings);
            }
            if (pageUnwrapCommand) {
                this.undoRedoManager.pushCommand(pageUnwrapCommand, this.currentSchema);
            } else if (removed && !removedFromResizeTable) {
                const node: FormNode = JSON.parse(JSON.stringify(removed.node));
                const remove: RemoveCommand = {
                    type: 'remove',
                    location: removed.location,
                    index: removed.index,
                    node: node,
                    inverse: null as any
                };
                remove.inverse = {
                    type: 'insert',
                    location: removed.location,
                    index: removed.index,
                    node: node,
                    inverse: remove
                };
                this.undoRedoManager.pushCommand(remove, this.currentSchema);
            } else {
                this.undoRedoManager.pushState(this.currentSchema);
            }
            setTimeout(() => {
                const canvas: HTMLElement | null = this.element.querySelector(
                    '.form-preview-area'
                ) as HTMLElement;
                if (canvas) {
                    canvas.focus();
                }
            }, 0);
        }
    }

    private createPageUnwrapCommand(
        previousSchema: FormSchema,
        nextSchema: FormSchema,
        pageToUnwrap: FormNode
    ): BatchCommand {
        const previousComponents: FormNode[] = previousSchema.components || [];
        const nextComponents: FormNode[] = nextSchema.components || [];
        const nextIds: Set<string> = new Set(nextComponents.map((component: FormNode): string => component.id));
        const removedPages: FormNode[] = previousComponents.filter(
            (component: FormNode): boolean => isPageNode(component) && !nextIds.has(component.id)
        );
        const removedPageIndexes: number[] = removedPages.map(
            (page: FormNode): number => previousComponents.findIndex(
                (component: FormNode): boolean => component.id === page.id
            )
        );
        let workingSchema: FormSchema = previousSchema;
        const commands: UndoRedoCommand[] = [];
        const children: { node: FormNode; targetIndex: number }[] = (pageToUnwrap.children || [])
            .map((child: FormNode) => ({
                node: child,
                targetIndex: nextComponents.findIndex((component: FormNode): boolean => component.id === child.id)
            }))
            .filter((child: { node: FormNode; targetIndex: number }): boolean => child.targetIndex >= 0)
            .sort((left: { targetIndex: number }, right: { targetIndex: number }): number =>
                left.targetIndex - right.targetIndex
            );

        children.forEach((child: { node: FormNode; targetIndex: number }): void => {
            const source: { location: FieldLocation; index: number; node: FormNode } | null =
                findFieldLocation(workingSchema, child.node.id);
            if (!source || source.location.kind !== 'children' ||
                source.location.parentId !== pageToUnwrap.id) {
                throw new Error('Failed to locate page child for undo history');
            }
            const targetIndex: number = child.targetIndex + removedPageIndexes.filter(
                (index: number): boolean => index < child.targetIndex
            ).length;
            const move: MoveCommand = {
                type: 'move',
                fieldId: child.node.id,
                fromLocation: source.location,
                toLocation: { kind: 'root' },
                fromIndex: source.index,
                toIndex: targetIndex,
                node: JSON.parse(JSON.stringify(source.node)),
                inverse: null as any
            };
            move.inverse = {
                type: 'move',
                fieldId: move.fieldId,
                fromLocation: move.toLocation,
                toLocation: move.fromLocation,
                fromIndex: move.toIndex,
                toIndex: move.fromIndex,
                node: move.node,
                inverse: move
            };
            commands.push(move);
            workingSchema = applyCommand(workingSchema, move);
        });

        removedPages
            .map((page: FormNode) => (workingSchema.components || []).findIndex(
                (component: FormNode): boolean => component.id === page.id
            ))
            .sort((left: number, right: number): number => right - left)
            .forEach((index: number): void => {
                const page: FormNode | undefined = (workingSchema.components || [])[index as number];
                if (!page) {
                    throw new Error('Failed to locate page for undo history');
                }
                const remove: RemoveCommand = {
                    type: 'remove',
                    location: { kind: 'root' },
                    index: index,
                    node: JSON.parse(JSON.stringify(page)),
                    inverse: null as any
                };
                remove.inverse = {
                    type: 'insert',
                    location: remove.location,
                    index: remove.index,
                    node: remove.node,
                    inverse: remove
                };
                commands.push(remove);
                workingSchema = applyCommand(workingSchema, remove);
            });

        commands.push(this.createSchemaMetadataCommand(previousSchema, nextSchema));
        return this.createBatchCommand(commands);
    }

    private isDescendantOf(parentId: string, childId: string, components: FormNode[]): boolean {
        const stack: FormNode[] = components.slice();
        while (stack.length) {
            const comp: FormNode = stack.pop() as FormNode;
            if (!comp) { continue; }
            if (comp.id === parentId) {
                const searchInChildren: any = (items: FormNode[]): boolean => {
                    for (const item of items) {
                        if (item.id === childId) { return true; }
                        if (item.children && searchInChildren(item.children)) { return true; }
                        if (item.tabItems) {
                            for (const tab of item.tabItems) {
                                if (tab.content && searchInChildren(tab.content)) { return true; }
                            }
                        }
                        if (item.tableCells) {
                            for (const row of item.tableCells) {
                                for (const cell of row) {
                                    if (searchInChildren(cell)) { return true; }
                                }
                            }
                        }
                    }
                    return false;
                };
                const children: FormNode[] = (comp.children || []) as FormNode[];
                if (searchInChildren(children)) { return true; }
                if (comp.tabItems && comp.tabItems.some((t: any) => searchInChildren((t && t.content) || []))) { return true; }
                if (comp.tableCells && comp.tableCells.some((row: any) => row.some((cell: any) => searchInChildren(cell)))) { return true; }
                return false;
            }
            if (comp.children && comp.children.length) { stack.push(...comp.children); }
            if (comp.tabItems && comp.tabItems.length) {
                for (const tab of comp.tabItems) {
                    if (tab.content && tab.content.length) { stack.push(...tab.content); }
                }
            }
            if (comp.tableCells && comp.tableCells.length) {
                for (const row of comp.tableCells) {
                    for (const cell of row) {
                        if (cell && cell.length) { stack.push(...cell); }
                    }
                }
            }
        }
        return false;
    }

    private getOrCreateRightPane(): RightPane | null {
        return this.rightPane;
    }

    private setPendingComponent(next: FormNode | null): void {
        this.pendingComponent = next;
        if (!next || !next.id) {
            this.activeFieldWrapper = null;
            return;
        }
        this.activeFieldWrapper = null;
    }

    private handleEdit(fieldId: string): void {
        const field: FormNode | null = this.findComponentById(this.currentSchema.components, fieldId);
        const rightPane: RightPane | null = this.getOrCreateRightPane();
        if (field && rightPane) {
            if (!(componentProperties as any)[field.type]) {
                this.activeFieldId = fieldId;
                MainSection.activeFieldId = fieldId;
                this.setPendingComponent(null);
                this.editingField = null;
                this.pendingWidgetSwitch = null;
                this.pendingDropContext = null;
                rightPane.openFormSettings(this.currentSchema.settings || {});
                return;
            }
            if (fieldId === this.activeFieldId) {
                return;
            }
            this.activeFieldId = fieldId;
            MainSection.activeFieldId = fieldId;
            this.setPendingComponent(field);
            this.editingField = field;
            rightPane.openComponentEditor(field, fieldId);
        }
    }

    private handleCopy(field: FormNode): void {
        if (!field) {
            return;
        }
        this.copiedFieldRef = field;
        this.hasClipboardData = true;
        this.showPasteButtons();
        ClipboardHelper.copyToClipboard(field).then(function (): void {
            // already updated
        }).catch(function (): void {
            // ignore
        });
    }

    private handleDuplicatePage(page: FormNode): void {
        if (!isPageNode(page)) {
            return;
        }
        const components: FormNode[] = this.currentSchema.components || [];
        const pageIndex: number = components.findIndex((component: FormNode): boolean => component.id === page.id);
        if (pageIndex < 0) {
            return;
        }
        const duplicatedPage: FormNode = this.remapComponentIds(page);
        const nextComponents: FormNode[] = components.slice();
        nextComponents.splice(pageIndex + 1, 0, duplicatedPage);
        this.currentSchema = {
            ...this.currentSchema,
            components: nextComponents
        };
        this.undoRedoManager.pushState(this.currentSchema);
        this.reRenderCanvas();
        this.handleEdit(duplicatedPage.id);
    }

    /**
     * Duplicates any non-page tree node: deep copy with regenerated ids/names
     * inserted immediately after the original in its own parent array.
     * No clipboard involvement; the copy is auto-selected.
     *
     * @param {FormNode} node - the tree node to duplicate
     * @returns {void}
     * @private
     */
    private handleDuplicateNode(node: FormNode): void {
        if (!node || isPageNode(node)) {
            return;
        }
        const copy: FormNode = this.remapComponentIds(node);
        const out: { components: FormNode[]; inserted: boolean } = insertAfterById(
            this.currentSchema.components || [],
            node.id,
            copy
        );
        this.currentSchema = {
            ...this.currentSchema,
            components: out.components
        };
        this.reRenderCanvas();
        this.handleEdit(copy.id);
    }

    /**
     * Routes a tree node click: pages scroll into view, all nodes select.
     *
     * @param {string} nodeId - the selected node id
     * @param {'page' | 'field' | 'layout'} nodeKind - classification of the node
     * @returns {void}
     * @private
     */
    private handleTreeNodeSelect(nodeId: string, nodeKind: 'page' | 'field' | 'layout'): void {
        this.handleEdit(nodeId);
        this.reRenderCanvas();
        if (this.mainSection) {
            if (nodeKind === 'page') {
                this.mainSection.scrollToPageById(nodeId);
            } else {
                this.mainSection.scrollToFieldById(nodeId);
            }
        }
    }

    /**
     * Duplicates via the tree: pages reuse the page duplication path.
     *
     * @param {FormNode} node - the node being duplicated
     * @returns {void}
     * @private
     */
    private handleTreeDuplicate(node: FormNode): void {
        if (isPageNode(node)) {
            this.handleDuplicatePage(node);
        } else {
            this.handleDuplicateNode(node);
        }
    }

    /**
     * Hides or shows the Tree tab when preview state changes.
     *
     * @param {boolean} isOpen - whether the preview pane is open
     * @returns {void}
     * @private
     */
    private handlePreviewStateChanged(isOpen: boolean): void {
        if (this.leftPane) {
            this.leftPane.setTreePaneVisible(!isOpen);
        }
    }

    private remapComponentIds(component: FormNode): FormNode {
        const remapped: FormNode = Object.assign({}, component, {
            id: generateId(component.type),
            name: generateName(component.type)
        });
        if (component.children) {
            remapped.children = component.children.map((child: FormNode): FormNode =>
                this.remapComponentIds(child)
            );
        }
        if (component.tabItems) {
            remapped.tabItems = component.tabItems.map((tab: any) => ({
                ...tab,
                content: tab.content
                    ? tab.content.map((child: FormNode): FormNode => this.remapComponentIds(child))
                    : []
            }));
        }
        if (component.tableCells) {
            remapped.tableCells = component.tableCells.map((row: FormNode[][]) =>
                row.map((cell: FormNode[]): FormNode[] =>
                    cell.map((child: FormNode): FormNode => this.remapComponentIds(child))
                )
            );
        }
        return remapped;
    }

    private handlePaste(targetFieldId: string): void {
        const copiedField: FormNode | null = this.copiedFieldRef;
        if (!copiedField) {
            this.hasClipboardData = false;
            this.hidePasteButtons();
            return;
        }

        let newField: FormNode = ClipboardHelper.createUniqueField(copiedField);
        newField = Object.assign({}, newField, {
            id: generateId(newField.type),
            name: generateName(newField.type)
        });
        if (newField.type === 'panel' || newField.type === 'tabs' ||
                newField.type === 'table' || newField.type === 'card' ||   newField.type === 'dynamicPanel' || String(newField.type) === 'page') {
            newField = this.remapComponentIds(newField);
        }

        let pasteTargetId: string = targetFieldId;
        let targetLocation: { location: FieldLocation; index: number; node: FormNode } | null =
            findFieldLocation(this.currentSchema, targetFieldId);
        while (targetLocation && targetLocation.location.kind !== 'root') {
            const parentId: string = targetLocation.location.parentId;
            const parent: FormNode | null = this.findComponentById(
                this.currentSchema.components,
                parentId
            );
            if (!parent) {
                break;
            }
            if (parent.type === 'table'
                && (parent.cssClass || '').split(/\s+/).indexOf('e-form-builder-resize-table') >= 0) {
                pasteTargetId = parent.id;
                break;
            }
            targetLocation = findFieldLocation(this.currentSchema, parentId);
        }

        const next: FormSchema = {
            ...this.currentSchema,
            components: (() => {
                const out: { inserted: boolean; components: FormNode[] } = insertAfterById(
                    this.currentSchema.components || [],
                    pasteTargetId,
                    newField
                );
                if (out.inserted) {
                    return out.components;
                }
                const rootIndex: number = (this.currentSchema.components || [])
                    .findIndex(function (c: FormNode): boolean {
                        return c.id === pasteTargetId;
                    });
                if (rootIndex !== -1) {
                    const fallback: FormNode[] = this.currentSchema.components.slice();
                    fallback.splice(rootIndex + 1, 0, newField);
                    return fallback;
                }
                return this.currentSchema.components;
            })()
        };
        this.currentSchema = next;

        this.copiedFieldRef = null;
        this.hasClipboardData = false;
        ClipboardHelper.clearData().catch(function (): void { /* ignore */ });
        this.reRenderCanvas();
        this.undoRedoManager.pushState(this.currentSchema);
    }

    private handleSwitchWidget(fieldId: string, newWidgetType: string): void {
        if (!fieldId || !newWidgetType) {
            return;
        }
        const field: FormNode | null = this.findComponentById(
            this.currentSchema.components,
            fieldId
        );
        if (!field) {
            return;
        }
        if (!(componentProperties as any)[newWidgetType as string]) {
            return;
        }
        const componentWithNewType: FormNode = Object.assign({}, field, {
            type: newWidgetType
        });
        this.pendingWidgetSwitch = {
            fieldId: fieldId,
            originalComponent: {...field, type: newWidgetType as any},
            newWidgetType: newWidgetType
        };
        const previousNode: FormNode = JSON.parse(JSON.stringify(field));
        this.currentSchema = switchWidgetType(
            this.currentSchema,
            fieldId,
            newWidgetType
        );
        this.setPendingComponent(componentWithNewType);
        this.editingField = null;
        this.reRenderCanvas();
        const newField: FormNode | null = this.findComponentById(
            this.currentSchema.components,
            fieldId
        );
        if (newField) {
            const nextNode: FormNode = JSON.parse(JSON.stringify(newField));
            const switchCmd: UndoRedoCommand = {
                type: 'switchWidget',
                fieldId: fieldId,
                previousNode: previousNode,
                nextNode: nextNode,
                inverse: null as any
            };
            switchCmd.inverse = {
                type: 'switchWidget',
                fieldId: fieldId,
                previousNode: nextNode,
                nextNode: previousNode,
                inverse: switchCmd
            };
            this.undoRedoManager.pushCommand(switchCmd, this.currentSchema);
        } else {
            this.undoRedoManager.pushState(this.currentSchema);
        }
        this.rightPane.openComponentEditor(this.pendingWidgetSwitch.originalComponent, this.pendingWidgetSwitch.fieldId);
    }

    private handleMoveUp(fieldId: string): void {
        this.currentSchema = moveById(this.currentSchema, fieldId, -1);
        this.reRenderCanvas();
        this.undoRedoManager.pushState(this.currentSchema);
    }

    private handleMoveDown(fieldId: string): void {
        this.currentSchema = moveById(this.currentSchema, fieldId, 1);
        this.reRenderCanvas();
        this.undoRedoManager.pushState(this.currentSchema);
    }

    private handleNestedMoveUp(
        fieldId: string,
        parentId: string,
        _parentPath: string,
        cellInfo?: { row?: number; col?: number; tabIndex?: number }
    ): void {
        const location: FieldLocation = nestedFieldLocation(parentId, cellInfo);
        const previousOrder: string[] = getFieldIdsAtLocation(this.currentSchema, location);
        this.currentSchema = moveNestedById(
            this.currentSchema,
            fieldId,
            -1,
            parentId,
            cellInfo
        );
        this.reRenderCanvas();
        this.pushNestedReorder(location, previousOrder, getFieldIdsAtLocation(this.currentSchema, location));
    }

    private handleNestedMoveDown(
        fieldId: string,
        parentId: string,
        _parentPath: string,
        cellInfo?: { row?: number; col?: number; tabIndex?: number }
    ): void {
        const location: FieldLocation = nestedFieldLocation(parentId, cellInfo);
        const previousOrder: string[] = getFieldIdsAtLocation(this.currentSchema, location);
        this.currentSchema = moveNestedById(
            this.currentSchema,
            fieldId,
            1,
            parentId,
            cellInfo
        );
        this.reRenderCanvas();
        this.pushNestedReorder(location, previousOrder, getFieldIdsAtLocation(this.currentSchema, location));
    }

    private reRenderCanvas(changedFieldId?: string, refreshCachedFields: boolean = false): void {
        if (this.isDropBatching) {
            this.hasPendingDropBatchRender = true;
            if (this.leftPane) {
                this.leftPane.notifySchemaChanged(this.currentSchema);
            }
            return;
        }
        if (this.leftPane) {
            this.leftPane.notifySchemaChanged(this.currentSchema);
        }
        if (this.mainSection) {
            this.mainSection.render(this.currentSchema, changedFieldId, refreshCachedFields);
            this.mainSection.refreshJsonViewer(this.currentSchema);
        }
        if (this.rightPane) {
            this.rightPane.updateFormSchema(this.currentSchema);
        }
        this.updateExportButtonState();
    }

    private beginDropBatch(): void {
        this.isDropBatching = true;
        this.hasPendingDropBatchRender = false;
    }

    private endDropBatch(): void {
        this.isDropBatching = false;
        if (this.hasPendingDropBatchRender) {
            this.hasPendingDropBatchRender = false;
            this.reRenderCanvas();
        }
    }

    private updateExportButtonState(): void {
        const disabled: boolean = isDefaultFormSchema(this.currentSchema);
        const host: HTMLElement = this.element.querySelector('button[aria-label="Export json schema"]') as HTMLElement;
        if (host) {
            if (disabled) {
                host.setAttribute('disabled', 'disabled');
            } else {
                host.removeAttribute('disabled');
            }
        }
    }

    private showPasteButtons(): void {
        const root: HTMLElement | null = this.element;
        if (!root) {
            return;
        }
        const buttons: NodeListOf<Element> = root.querySelectorAll(
            'button[data-action="paste"]'
        );
        for (let i: number = 0; i < buttons.length; i++) {
            (buttons[i as number] as HTMLElement).style.display = 'block';
        }
    }

    private hidePasteButtons(): void {
        const root: HTMLElement | null = this.element;
        if (!root) {
            return;
        }
        const buttons: NodeListOf<Element> = root.querySelectorAll(
            'button[data-action="paste"]'
        );
        for (let i: number = 0; i < buttons.length; i++) {
            (buttons[i as number] as HTMLElement).style.display = 'none';
        }
    }

    private handlePropertyDialogSave(
        values: Record<string, any>
    ): void {
        if (!values || typeof values !== 'object') {
            return;
        }

        const isFormSettings: boolean = this.isFormSettingsPayload(values);
        if (isFormSettings && this.pendingComponent === null && this.editingField === null && this.pendingWidgetSwitch === null) {
            const globalSettingsToApply: Record<string, any> = {};
            const settingsKeys: string[] = ['hideLabel', 'size', 'floatLabelType'];
            const previousFormSettings: Record<string, any> | undefined = this.currentSchema.settings
                ? JSON.parse(JSON.stringify(this.currentSchema.settings))
                : undefined;

            settingsKeys.forEach((key: string) => {
                if (key in values) {
                    globalSettingsToApply[key as string] = values[key as string];
                }
            });

            let updatedComponents: FormNode[] = (this.currentSchema.components || []) as FormNode[];
            const previousSettingsByComponent: { fieldId: string; key: string; previousValue: any; nextValue: any }[] = [];
            if (Object.keys(globalSettingsToApply).length > 0) {
                const collectChanges: (components: FormNode[]) => void = (components: FormNode[]): void => {
                    for (const comp of components) {
                        for (const key of Object.keys(globalSettingsToApply)) {
                            const previousValue: any = (comp as any)[key as any];
                            const nextValue: any = globalSettingsToApply[key as string];
                            if (JSON.stringify(previousValue) !== JSON.stringify(nextValue)) {
                                previousSettingsByComponent.push({
                                    fieldId: comp.id,
                                    key: key,
                                    previousValue: previousValue,
                                    nextValue: nextValue
                                });
                            }
                        }
                        if (comp.children) {
                            collectChanges(comp.children);
                        }
                        if (comp.tableCells) {
                            for (const row of comp.tableCells) {
                                for (const cell of row) {
                                    collectChanges(cell);
                                }
                            }
                        }
                        if (comp.tabItems) {
                            for (const tab of comp.tabItems) {
                                if (tab.content) {
                                    collectChanges(tab.content);
                                }
                            }
                        }
                    }
                };
                collectChanges((this.currentSchema.components || []) as FormNode[]);
                updatedComponents = this.mapComponents(updatedComponents, (c: FormNode) => ({
                    ...c,
                    ...globalSettingsToApply
                }));
            }

            const nextSettings: Record<string, any> = {
                ...(this.currentSchema.settings || {}),
                ...values
            };
            if (nextSettings.showProgressbar === false || nextSettings.showProgressbar === undefined) {
                delete nextSettings.showProgressbar;
            }
            if (nextSettings.progressbarPosition !== undefined &&
                String(nextSettings.progressbarPosition).toLowerCase() === 'top') {
                delete nextSettings.progressbarPosition;
            }
            const validationMode: string = nextSettings.validationMode === 'tooltip'
                ? 'tooltip' : 'description';
            nextSettings.validationMode = validationMode;
            if (validationMode === 'tooltip') {
                delete nextSettings.descriptionPosition;
                nextSettings.tooltipPosition = nextSettings.tooltipPosition || 'BottomLeft';
            } else {
                delete nextSettings.tooltipPosition;
                if (nextSettings.descriptionPosition !== 'top') {
                    delete nextSettings.descriptionPosition;
                }
            }
            this.currentSchema = {
                ...this.currentSchema,
                components: updatedComponents,
                settings: nextSettings
            };
            this.syncTitleInPlaceEditorFromSchema();
            const refreshCachedFields: boolean = 'hideLabel' in values || 'size' in values;
            this.reRenderCanvas(undefined, refreshCachedFields);
            if (previousSettingsByComponent.length > 0) {
                const bulkCmd: UndoRedoCommand = {
                    type: 'bulkFormSettings',
                    componentPairs: previousSettingsByComponent,
                    previousSettings: previousFormSettings,
                    nextSettings: this.currentSchema.settings,
                    inverse: null as any
                };
                bulkCmd.inverse = {
                    type: 'bulkFormSettings',
                    componentPairs: previousSettingsByComponent.map((c: any) => ({
                        fieldId: c.fieldId,
                        key: c.key,
                        previousValue: c.nextValue,
                        nextValue: c.previousValue
                    })),
                    previousSettings: bulkCmd.nextSettings,
                    nextSettings: bulkCmd.previousSettings,
                    inverse: bulkCmd
                };
                this.undoRedoManager.pushCommand(bulkCmd, this.currentSchema);
            } else {
                this.undoRedoManager.pushState(this.currentSchema);
            }
            return;
        }

        if (!this.pendingComponent) {
            return;
        }

        const editingFieldId: string | null = this.editingField ? this.editingField.id : null;
        const currentEditingField: FormNode | null = editingFieldId
            ? this.findComponentById(this.currentSchema.components || [], editingFieldId)
            : null;
        const fieldToMap: FormNode = currentEditingField || this.pendingComponent;
        const mapped: FormNode = mapPropertiesToWidget(
            fieldToMap,
            values,
            this.currentSchema,
            componentProperties as WidgetConfig
        );

        if (this.editingField) {
            const editedFieldId: string = this.editingField.id;
            const updatedField: FormNode = filterWidgetProperties(
                mapped,
                componentProperties as WidgetConfig,
                this.dirtyKeys
            );
            const previousField: { location: FieldLocation; index: number; node: FormNode } | null =
                findFieldLocation(this.currentSchema, editedFieldId);
            this.currentSchema = {
                ...this.currentSchema,
                components: updateWidgetById(
                    this.currentSchema.components as FormNode[],
                    editedFieldId,
                    updatedField
                )
            };
            const nextField: { location: FieldLocation; index: number; node: FormNode } | null =
                findFieldLocation(this.currentSchema, editedFieldId);
            if (nextField) {
                this.setPendingComponent(nextField.node);
                this.editingField = nextField.node;
            }
            this.reRenderCanvas(editedFieldId);
            if (!this.pendingDropContext) {
                const structuralKeys: string[] = ['children', 'tabItems', 'tableCells'];
                const hasStructuralChanges: boolean = !!previousField && !!nextField
                    && structuralKeys.some((key: string) =>
                        JSON.stringify((previousField.node as any)[key as string])
                        !== JSON.stringify((nextField.node as any)[key as string])
                    );
                if (previousField
                    && nextField
                    && (previousField.location.kind !== 'root' || hasStructuralChanges)) {
                    if (JSON.stringify(previousField.node) !== JSON.stringify(nextField.node)) {
                        const update: SwitchWidgetCommand = {
                            type: 'switchWidget',
                            fieldId: editedFieldId,
                            previousNode: JSON.parse(JSON.stringify(previousField.node)),
                            nextNode: JSON.parse(JSON.stringify(nextField.node)),
                            inverse: null as any
                        };
                        update.inverse = {
                            type: 'switchWidget',
                            fieldId: editedFieldId,
                            previousNode: update.nextNode,
                            nextNode: update.previousNode,
                            inverse: update
                        };
                        this.undoRedoManager.pushCommand(update, this.currentSchema);
                    } else {
                        this.undoRedoManager.pushState(this.currentSchema);
                    }
                } else {
                    this.undoRedoManager.pushState(this.currentSchema);
                }
            }
            return;
        }

        if (this.pendingWidgetSwitch) {
            const widgetSwitch: PendingWidgetSwitch = this.pendingWidgetSwitch;
            const updatedField: FormNode = filterWidgetProperties(
                mapped,
                componentProperties as WidgetConfig,
                this.dirtyKeys
            );
            setTimeout(() => {
                this.currentSchema = {
                    ...this.currentSchema,
                    components: updateWidgetById(
                        this.currentSchema.components as FormNode[],
                        widgetSwitch.fieldId,
                        updatedField
                    )
                };
                this.reRenderCanvas(widgetSwitch.fieldId);
                if (!this.pendingDropContext) {
                    this.undoRedoManager.pushState(this.currentSchema);
                }
            }, 100);
            return;
        }

        const componentWithProperties: FormNode = filterWidgetProperties(
            mapped,
            componentProperties as WidgetConfig,
            this.dirtyKeys
        );
        const dropContext: PendingDropContext | null = this.pendingDropContext;
        if (dropContext && dropContext.isNested && dropContext.parentId) {
            this.handleNestedDrop(
                dropContext.parentId,
                componentWithProperties,
                dropContext.cellInfo,
                dropContext.parentPath,
                dropContext.targetIndex !== undefined ? dropContext.targetIndex : null,
                dropContext.targetPosition !== undefined ? dropContext.targetPosition : null
            );
        } else {
            this.handleDrop(
                componentWithProperties,
                dropContext ? dropContext.targetIndex : undefined,
                dropContext ? dropContext.targetPosition : undefined
            );
        }
    }

    private isFormSettingsPayload(values: any): boolean {
        const formKeys: string[] = [
            'name', 'width', 'hideLabel', 'size', 'floatLabelType',
            'validationMode', 'descriptionPosition', 'tooltipPosition',
            'showProgressbar', 'progressbarPosition', 'thankYouPageContent',
            'showThankYouPage', 'showRestartButton', 'restartButton'
        ];
        return formKeys.some((key: string) => key in values);
    }

    private normalizeValidationSettings(): void {
        const settings: Record<string, any> = { ...(this.currentSchema.settings || {}) };
        if (settings.validationMode === 'tooltip') {
            delete settings.descriptionPosition;
            settings.tooltipPosition = settings.tooltipPosition || 'BottomLeft';
        } else {
            settings.validationMode = 'description';
            delete settings.tooltipPosition;
            if (settings.descriptionPosition !== 'top') {
                delete settings.descriptionPosition;
            }
        }
        this.currentSchema = Object.assign({}, this.currentSchema, { settings: settings }) as FormSchema;
    }

    private mapComponents(
        components: FormNode[],
        mapper: (c: FormNode) => FormNode
    ): FormNode[] {
        return components.map((c: FormNode) => {
            const mapped: FormNode = mapper(c);
            if (mapped.children) {
                mapped.children = this.mapComponents(mapped.children, mapper);
            }
            if (mapped.tableCells) {
                mapped.tableCells = mapped.tableCells.map((row: FormNode[][]) =>
                    row.map((cell: FormNode[]) => this.mapComponents(cell, mapper))
                );
            }
            if (mapped.tabItems) {
                mapped.tabItems = mapped.tabItems.map((tab: any) => ({
                    ...tab,
                    content: tab.content ? this.mapComponents(tab.content, mapper) : tab.content
                }));
            }
            return mapped;
        });
    }

    private findComponentById(components: FormNode[], id: string): FormNode | null {
        for (const c of components) {
            if (c.id === id) { return c; }
            if (c.children) {
                const found: FormNode | null = this.findComponentById(c.children, id);
                if (found) { return found; }
            }
            if (c.tableCells) {
                for (const row of c.tableCells) {
                    for (const cell of row) {
                        const found: FormNode | null = this.findComponentById(cell, id);
                        if (found) { return found; }
                    }
                }
            }
            if (c.tabItems) {
                for (const tab of c.tabItems) {
                    if (tab.content) {
                        const found: FormNode | null = this.findComponentById(tab.content, id);
                        if (found) { return found; }
                    }
                }
            }
        }
        return null;
    }

    private findComponentByName(components: FormNode[], name: string): FormNode | null {
        for (const component of components) {
            if (component.name === name) { return component; }
            if (component.children) {
                const found: FormNode | null = this.findComponentByName(component.children, name);
                if (found) { return found; }
            }
            if (component.tableCells) {
                for (const row of component.tableCells) {
                    for (const cell of row) {
                        const found: FormNode | null = this.findComponentByName(cell, name);
                        if (found) { return found; }
                    }
                }
            }
            if (component.tabItems) {
                for (const tab of component.tabItems) {
                    if (tab.content) {
                        const found: FormNode | null = this.findComponentByName(tab.content, name);
                        if (found) { return found; }
                    }
                }
            }
        }
        return null;
    }

    private handleRightPaneClose(): void {
        this.activeFieldId = null;
        MainSection.activeFieldId = null;
        this.setPendingComponent(null);
        this.editingField = null;
        this.pendingWidgetSwitch = null;
        this.pendingDropContext = null;
        this.reRenderCanvas();
        this.rightPane.openFormSettings(this.currentSchema.settings);
    }

    // eslint-disable-next-line valid-jsdoc
    /**
     * @private
     */
    public async undo(): Promise<void> {
        if (!this.undoRedoManager || !this.undoRedoManager.canUndo()) {
            return;
        }
        try {
            const previousState: SchemaState = await this.undoRedoManager.undo();
            this.currentSchema = previousState.schema;
            if (this.mainSection) {
                this.mainSection.expandAllPages();
            }
            const previousFieldId: string | null = this.activeFieldId;
            this.setPendingComponent(null);
            this.editingField = null;
            this.pendingWidgetSwitch = null;
            this.pendingDropContext = null;
            if (previousFieldId && !this.findComponentById(this.currentSchema.components, previousFieldId)) {
                this.activeFieldId = null;
                MainSection.activeFieldId = null;
            }
            this.reRenderCanvas(undefined, true);
            this.syncTitleInPlaceEditorFromSchema();
            if (this.rightPane) {
                if (previousFieldId) {
                    const restoredField: FormNode | null = this.findComponentById(
                        this.currentSchema.components,
                        previousFieldId
                    );
                    if (restoredField) {
                        this.editingField = restoredField;
                        this.setPendingComponent(restoredField);
                        this.rightPane.openComponentEditor(restoredField, previousFieldId, true);
                    } else {
                        this.rightPane.openFormSettings(this.currentSchema.settings);
                    }
                } else {
                    this.rightPane.openFormSettings(this.currentSchema.settings);
                }
            }
        } catch (error) {
            // ignore
        }
    }

    // eslint-disable-next-line valid-jsdoc
    /**
     * @private
     */
    public async redo(): Promise<void> {
        if (!this.undoRedoManager || !this.undoRedoManager.canRedo()) {
            return;
        }
        try {
            const nextState: SchemaState = await this.undoRedoManager.redo();
            this.currentSchema = nextState.schema;
            if (this.mainSection) {
                this.mainSection.expandAllPages();
            }
            const previousFieldId: string | null = this.activeFieldId;
            this.setPendingComponent(null);
            this.editingField = null;
            this.pendingWidgetSwitch = null;
            this.pendingDropContext = null;
            if (previousFieldId && !this.findComponentById(this.currentSchema.components, previousFieldId)) {
                this.activeFieldId = null;
                MainSection.activeFieldId = null;
            }
            this.reRenderCanvas(undefined, true);
            this.syncTitleInPlaceEditorFromSchema();
            if (this.rightPane) {
                if (previousFieldId) {
                    const restoredField: FormNode | null = this.findComponentById(
                        this.currentSchema.components,
                        previousFieldId
                    );
                    if (restoredField) {
                        this.editingField = restoredField;
                        this.setPendingComponent(restoredField);
                        this.rightPane.openComponentEditor(restoredField, previousFieldId, true);
                    } else {
                        this.rightPane.openFormSettings(this.currentSchema.settings);
                    }
                } else {
                    this.rightPane.openFormSettings(this.currentSchema.settings);
                }
            }
        } catch (error) {
            // Ignore
        }
    }

    // eslint-disable-next-line valid-jsdoc
    /**
     * @private
     */
    private bindUndoRedoKeyboardShortcuts(): void {
        if (this.undoRedoKeydownHandler) {
            this.element.removeEventListener('keydown', this.undoRedoKeydownHandler);
        }

        this.undoRedoKeydownHandler = (event: KeyboardEvent): void => {
            if (!(event.ctrlKey || event.metaKey) || event.altKey) { return; }

            const target: HTMLElement | null = event.target instanceof HTMLElement
                ? event.target
                : null;
            if (target && (target.isContentEditable ||
                target.closest('input, textarea, select, [contenteditable="true"], [role="textbox"]'))) {
                return;
            }

            const key: string = event.key.toLowerCase();
            if (key === 'z' && !event.shiftKey &&
                this.undoRedoManager && this.undoRedoManager.canUndo()) {
                event.preventDefault();
                void this.undo();
            } else if (key === 'y' &&
                this.undoRedoManager && this.undoRedoManager.canRedo()) {
                event.preventDefault();
                void this.redo();
            }
        };
        this.element.addEventListener('keydown', this.undoRedoKeydownHandler);
    }

    private updateToolbarUndoRedoState(canUndo: boolean, canRedo: boolean): void {
        const update: any = (): void => {
            if (this.mainSection && (this.mainSection as any).updateUndoRedoButtonState) {
                (this.mainSection as any).updateUndoRedoButtonState(canUndo, canRedo);
            }
        };
        if (typeof requestAnimationFrame !== 'undefined') {
            requestAnimationFrame(update);
        } else {
            setTimeout(update, 0);
        }
    }
}

export default FormBuilder;
