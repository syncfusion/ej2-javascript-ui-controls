import { BaseEventArgs, Component, EmitType, INotifyPropertyChanged, ModuleDeclaration } from '@syncfusion/ej2-base';
import { CustomFormTemplate, PropertyDefinition, ToolboxCategory } from './model/base';
import { FieldDataType, FormSchema, Schema } from '@syncfusion/ej2-form-renderer';
import { FormWidgetType } from './model/base';
import { FormBuilderModel } from './form-builder-model';
import { AIAssistantPromptRequestArgs } from './model/base';
import { AIAssistantSettingsModel, ToolboxItemSettingModel } from './model/base-model';
import { InlineEditingHost } from './inline-editing';
import { DesignToolbarSettingsModel } from './model/design-toolbar-settings-model';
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
export declare class FormBuilder extends Component<HTMLElement> implements INotifyPropertyChanged {
    /**
     * Specifies the locale for the Form Builder.
     * Supports culture-specific localization for different languages and regions.
     *
     * @default 'en-US'
     */
    locale: string;
    /**
     * Enables or disables the export functionality of the Form Builder.
     * When enabled, users can export the form schema as JSON.
     *
     * @default true
     */
    allowExport: boolean;
    /**
     * Enables or disables the importing of the form schema from the default file uploader.
     *
     * @default false
     */
    enableFileUploadImport: boolean;
    /**
     * Enables or disables the preview mode of the Form Builder.
     * When enabled, users can preview how the form will appear to end users.
     *
     * @default true
     */
    enablePreview: boolean;
    /**
     * Enables or disables persistence of the Form Builder state.
     * When enabled, the builder state and form schema are persisted across sessions.
     *
     * @default false
     */
    enablePersistence: boolean;
    /**
     * Enables or disables right-to-left (RTL) text direction rendering.
     * Use this for languages and locales that require RTL text direction.
     *
     * @default false
     */
    enableRtl: boolean;
    /**
     * Enables or disables the inline editing functionality in the form fields of the Form Builder
     *
     * @default false
     */
    enableInlineEditing: boolean;
    /**
     * Specifies the current builder mode, which determines the interface complexity and available features.
     * 'Simple' mode provides a simplified interface for basic form creation.
     * 'Developer' mode provides advanced features and full control over the form schema.
     *
     * @default 'Developer'
     */
    mode: 'Simple' | 'Developer';
    /**
     * Specifies custom form templates for rendering components in the builder.
     * Allows default templates to be overridden with custom HTML and styling.
     *
     * @default null
     */
    formTemplates: CustomFormTemplate[] | null;
    /**
     * Specifies custom toolbox configuration for the Form Builder component palette.
     * Allows customizing which components are available and how they are organized.
     *
     * @default null
     */
    toolboxCategories: ToolboxCategory[] | null;
    /**
     * Specifies the collection of toolbox items shown in the Form Builder component toolbox.
     * Each item defines a component that can be dragged onto the form canvas.
     * Use this property to customize the toolbox items and render custom components using templates.
     *
     * @default []
     */
    toolboxItems: ToolboxItemSettingModel[];
    /**
     * Specifies the settings applied to the AI AssistView hosted by Form Builder.
     *
     * @default null
     */
    aiAssistantSettings: AIAssistantSettingsModel;
    /**
     * Specifies the form schema to be loaded and edited in the Form Builder.
     * It can be provided as a JSON string, an object, or a Schema interface instance.
     *
     * @default null
     */
    schema: Schema | string | Record<string, unknown> | null;
    /**
     * Triggers when the hosted AI AssistView raises promptRequest.
     *
     * @event aiAssistantPromptRequest
     */
    aiAssistantPromptRequest: EmitType<AIAssistantPromptRequestArgs>;
    /**
     * Event triggered when a drag operation starts on a form field in the Form Builder.
     * Provides information about the field being dragged and its drag context.
     *
     * @event onFieldDragStarted
     */
    onFieldDragStarted: EmitType<FieldDragStartEventArgs>;
    /**
     * Event triggered while a drag operation is in progress over a valid drop target in the Form Builder.
     * Useful for providing visual feedback during drag operations.
     *
     * @event onFieldDragOver
     */
    onFieldDragOver: EmitType<FieldDragOverEventArgs>;
    /**
     * Event triggered when a form field is successfully dropped onto a target in the Form Builder.
     * Provides information about the dropped field and its new position.
     *
     * @event onFieldDropped
     */
    onFieldDropped: EmitType<FieldDroppedEventArgs>;
    /**
     * Specifies whether to enable the sanitization of untrusted HTML in custom widget string/script templates.
     *
     * @default false
     */
    enableHtmlSanitizer: boolean;
    /**
     * Specifies the position and orientation of the design toolbar in the central design canvas of Form Builder.
     *
     * @default { orientation: 'Horizontal', position: 'BottomCenter' }
     */
    designToolbarSettings: DesignToolbarSettingsModel;
    /**
     * Event triggered when a property of a form field is successfully changed in the Form Builder.
     * Provides information about the changed property and the affected field.
     *
     * @event onFieldPropertyChanged
     */
    onFieldPropertyChanged: EmitType<PropertyChangedEventArgs>;
    private aiAssistanceModule;
    private leftPane;
    private selectedTreeTab;
    private mainSection;
    private rightPane;
    private inlineEditingHost;
    private currentSchema;
    private undoRedoManager;
    private activeFieldId;
    private activeFieldWrapper;
    private pendingComponent;
    private pendingDropContext;
    private pendingWidgetSwitch;
    private editingField;
    private modeDropDownButton;
    private modeDropDownHost;
    private titleInPlaceEditor;
    private titleInPlaceEditorHost;
    private exportSeparator;
    private exportJsonButton;
    private importButton;
    private importSchemaDialog;
    private l10n;
    private copiedFieldRef;
    private hasClipboardData;
    private isLeftPaneCollapsed;
    private isRightPaneCollapsed;
    private isMobile;
    private isLeftPaneHovered;
    private isRightPaneHovered;
    private containerWidth;
    private windowResizeHandler;
    private undoRedoKeydownHandler;
    private resizeDebounceTimer;
    private leftPaneHoverTimeout;
    private rightPaneHoverTimeout;
    private leftPaneToggleHost;
    private rightPaneToggleHost;
    private mobileLeftPaneToggleHost;
    private mobileRightPaneToggleHost;
    private sidebarOverlay;
    private contentTouchGuard;
    private isDropBatching;
    private hasPendingDropBatchRender;
    private dirtyKeys;
    private hasExplicitFormTemplates;
    private warnedDesignToolbarCombos;
    private resolvedDesignToolbarSettings;
    private aiAssistantHost;
    private aiAssistanceInjected;
    /**
     * @private
     */
    constructor(options?: FormBuilderModel, element?: string | HTMLDivElement);
    /**
     * @private
     */
    protected preRender(): void;
    private schemaUpdate;
    /**
     * @private
     */
    protected render(preserveUndoRedoHistory?: boolean): void;
    private handleRightPanePropertyChanged;
    /**
     * @private
     */
    getInlineEditing(): InlineEditingHost | null;
    /** @private */
    getCurrentSchema(): FormSchema;
    /** @private */
    setCurrentSchema(schema: FormSchema): void;
    /** @private */
    syncRightPaneValue(fieldId: string, key: string, value: any): void;
    /** @private */
    patchCanvasNode(fieldId: string, key: string, value: string, optionIndex?: number): void;
    /** @private */
    notifyPropertyChanged(fieldId: string, key: string, value: any): void;
    /** @private */
    requiredModules(): ModuleDeclaration[];
    private onFieldDragStartedCall;
    private onFieldDragOverCall;
    private onFieldDroppedCall;
    private ensurePaneToggles;
    private applyResponsiveState;
    private applyMobileOnlyResponsiveState;
    private applyPaneClasses;
    private getLeftChevronClass;
    private getRightChevronClass;
    private isMobileNow;
    private handleLeftPaneToggle;
    private handleRightPaneToggle;
    private applyResponsiveStateFirstThen;
    private handleContainerResize;
    private adjustElementVisibility;
    private ensureMobileToggles;
    private updateHeaderButtonsForViewport;
    private ensureTitleInPlaceEditor;
    private syncTitleInPlaceEditorFromSchema;
    private applyPaneClassesForCurrent;
    private resolveDesignToolbarSettings;
    private repositionToolbar;
    private clearToolbarInlinePosition;
    private warnDesignToolbarSettings;
    /**
     * @private
     */
    onPropertyChanged(newProps: FormBuilderModel, oldProps: FormBuilderModel): void;
    /**
     * Handles schema property updates by re-rendering only the main section
     * without destroying the entire Form Builder component.
     *
     * @private
     * @returns {void}
     */
    private handleSchemaUpdate;
    /**
     * Retrieves the definition of a property for the specified component type.
     *
     * @param {FormWidgetType} componentType - The component type whose property definition is retrieved.
     * @param {string} propertyName - The key of the property to retrieve.
     * @returns {PropertyDefinition | undefined} The property definition if found; otherwise, undefined.
     */
    getProperty(componentType: FormWidgetType, propertyName: string): PropertyDefinition | undefined;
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
    setProperty(componentType: FormWidgetType, property: PropertyDefinition): void;
    private getCurrentEditedField;
    /** @private */
    destroy(): void;
    /** @private */
    toggleAiAssistant(): void;
    /**
     * Gets whether the form preview is shown.
     * Preview values can be set and validated only while it is shown.
     *
     * @returns {boolean} True while the preview is shown; false in the editor and code views.
     */
    isFormPreviewOpen(): boolean;
    /**
     * Gets the field types that can be added to the form. These are the toolbox types after `toolboxCategories` is applied,
     * without the types that the Simple `mode` hides.
     *
     * @returns {FormWidgetType[]} The available field types, each listed once.
     */
    getAvailableFieldTypes(): FormWidgetType[];
    private readonly previewPane;
    private refreshAiAssistantToolbar;
    /**
     * @private
     */
    getPersistData(): string;
    /**
     * @private
     */
    getModuleName(): string;
    /**
     * Programmatically sets a form field's value for user edits.
     *
     * @param  {string} fieldName - The field's `name` (the schema property's `name`).
     * @param  {any} value - The new value to set.
     * @returns {void}
     */
    setFieldValue(fieldName: string, value: any): void;
    /**
     * Removes a form field from the builder canvas by its name.
     *
     * @param {string} fieldName - The field name to remove.
     * @returns {void}
     */
    removeFieldFromCanvas(fieldName: string): void;
    /**
     * Selects a canvas field by its name and opens its properties.
     *
     * @param {string} fieldName - The name of the field to select.
     * @returns {boolean} Returns whether the form field is selected or not in the design canvas.
     */
    selectCanvasField(fieldName: string): boolean;
    /**
     * Adds a field to the canvas.
     *
     * @param {FormWidgetType} fieldType - The type of field to add.
     * @param {string} referenceFieldName - Optional name of the field to position the new field around.
     * @param {string} position - Whether to add above or below the reference field; defaults to below.
     * @param {Record<string, any>} properties - Specifies the properties to be set to the form field.
     * @returns {boolean} When no reference field is provided, the new field is added at the end of the form.
     */
    addFieldToCanvas(fieldType: FormWidgetType, referenceFieldName?: string, position?: 'Above' | 'Below', properties?: Record<string, unknown>): boolean;
    private findComponentByReference;
    private findComponentByReferenceLabel;
    /**
     * Moves a field before or after another field on the canvas.
     *
     * @param {string} fieldName - The name of the field to move.
     * @param {string} referenceFieldName - The name of the field to move it relative to.
     * @param {string} position - Whether to place the field before or after the reference field.
     * @returns {void}
     */
    moveCanvasField(fieldName: string, referenceFieldName: string, position: 'before' | 'after'): void;
    /**
     * Sets preview form data.
     *
     * @param {Record<string, FieldDataType>} data - The form values keyed by field name.
     * @returns {void}
     */
    setPreviewFormData(data: Record<string, FieldDataType>): void;
    /**
     * Sets a preview form field's value.
     *
     * @param {string} fieldName - The field name.
     * @param {any} value - The value to set.
     * @returns {void}
     */
    setPreviewFormFieldValue(fieldName: string, value: any): void;
    /**
     * Validates all fields in the preview form.
     *
     * @returns {boolean} Whether the preview form is valid.
     */
    validatePreviewForm(): boolean;
    /**
     * Validates one field in the preview form.
     *
     * @param {string} fieldName - The field name.
     * @returns {boolean} Whether the field is valid.
     */
    validatePreviewFormField(fieldName: string): boolean;
    /**
     * Opens the form preview.
     *
     * @returns {void}
     */
    openPreview(): void;
    /**
     * Returns to the form editing view.
     *
     * @returns {void}
     */
    openEditForm(): void;
    /**
     * Opens the form schema code view.
     *
     * @returns {void}
     */
    openCodeView(): void;
    /**
     * Returns the current form schema, optionally downloading it as a JSON file.
     *
     * @param {boolean} download - Whether to download the schema.
     * @param {string} filename - The name to use for the downloaded file.
     * @returns {Schema} The current form schema.
     */
    getSchema(download?: boolean, filename?: string): Schema;
    /**
     * Loads a form schema into the builder for editing.
     *
     * @param {Schema | string} schema - The form schema object to load.
     * @returns {void}
     */
    setSchema(schema: Schema | string | Record<string, unknown>): void;
    private resetUndoRedoHistory;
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
    addAIPromptResponse(outputResponse: string | Object, isFinalUpdate?: boolean, hideDialog?: boolean): void;
    private hideAIAssistantDialog;
    private handleCopySchema;
    private handleApplySchema;
    private handleResetSchema;
    private handleAddPage;
    private createPageNode;
    private createAppendPageCommand;
    private createFirstPageCommand;
    private removeDefaultSubmitForPageCommand;
    private createSchemaMetadataCommand;
    private createBatchCommand;
    private handleModeSelect;
    private openImportSchemaDialog;
    private downloadCombinedSchema;
    private disposeHeaderControls;
    private handleDrop;
    private handleLeftPaneDrop;
    private handleNestedDrop;
    private handleFieldResize;
    private handleReorder;
    private handleCrossContainerMove;
    private handleNestedReorder;
    private pushNestedReorder;
    private handleDelete;
    private createPageUnwrapCommand;
    private isDescendantOf;
    private getOrCreateRightPane;
    private setPendingComponent;
    private handleEdit;
    private handleCopy;
    private handleDuplicatePage;
    /**
     * Duplicates any non-page tree node: deep copy with regenerated ids/names
     * inserted immediately after the original in its own parent array.
     * No clipboard involvement; the copy is auto-selected.
     *
     * @param {FormNode} node - the tree node to duplicate
     * @returns {void}
     * @private
     */
    private handleDuplicateNode;
    /**
     * Routes a tree node click: pages scroll into view, all nodes select.
     *
     * @param {string} nodeId - the selected node id
     * @param {'page' | 'field' | 'layout'} nodeKind - classification of the node
     * @returns {void}
     * @private
     */
    private handleTreeNodeSelect;
    /**
     * Duplicates via the tree: pages reuse the page duplication path.
     *
     * @param {FormNode} node - the node being duplicated
     * @returns {void}
     * @private
     */
    private handleTreeDuplicate;
    /**
     * Hides or shows the Tree tab when preview state changes.
     *
     * @param {boolean} isOpen - whether the preview pane is open
     * @returns {void}
     * @private
     */
    private handlePreviewStateChanged;
    private remapComponentIds;
    private handlePaste;
    private handleSwitchWidget;
    private handleMoveUp;
    private handleMoveDown;
    private handleNestedMoveUp;
    private handleNestedMoveDown;
    private reRenderCanvas;
    private beginDropBatch;
    private endDropBatch;
    private updateExportButtonState;
    private showPasteButtons;
    private hidePasteButtons;
    private handlePropertyDialogSave;
    private isFormSettingsPayload;
    private normalizeValidationSettings;
    private mapComponents;
    private findComponentById;
    private findComponentByName;
    private handleRightPaneClose;
    /**
     * @private
     */
    undo(): Promise<void>;
    /**
     * @private
     */
    redo(): Promise<void>;
    /**
     * @private
     */
    private bindUndoRedoKeyboardShortcuts;
    private updateToolbarUndoRedoState;
}
export default FormBuilder;
