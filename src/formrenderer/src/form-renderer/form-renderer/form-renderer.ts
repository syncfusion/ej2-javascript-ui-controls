import { Component, Collection, Property, Event, EmitType, NotifyPropertyChanges, enableRipple, createElement, ChildProperty, isNullOrUndefined, L10n, getComponent, addClass, compile, SanitizeHtmlHelper, EventHandler } from '@syncfusion/ej2-base';
import { Tab, Toolbar, Stepper } from '@syncfusion/ej2-navigations';
import { Pager } from '@syncfusion/ej2-grids';
import { Tooltip } from '@syncfusion/ej2-popups';
import { FormValidator, Signature } from '@syncfusion/ej2-inputs';
import { Button } from '@syncfusion/ej2-buttons';
import { ButtonDefinition, FormLayout, FormNode, Schema, MatrixRow } from './types/form-schema';
import { renderFormField } from './render-form-field';
import { resolveCustomWidget, ResolvedCustomWidget } from './custom-widget-resolver';
import { mergeSchema, UnifiedSchema, inferTypeFromWidget } from '../common/json-converter';
import { UniversalJsonParser } from '../common/parser';
import { VALIDATION_REGEX, formatDateValues, splitWidths } from '../common/utils';
import StaticHtmlRenderer from '../common/static-html-renderer';
import { ConditionalRuleEngine, FormValueType } from '../common/index';
import { DynamicPanelInstance, DynamicPanelState, aggregatePanelValue, buildInstanceChildren, buildInstanceSuffix, createPanelState, materialiseInstances, rewriteExpression } from '../common/dynamic-panel-component';
import { ExpressionEngine, DependencyGraph } from '../common/expressions/expression-engine';
import { MinMaxRuleEngine } from '../common/minmax-rule-engine';
import { CustomValidationEngine } from '../common/custom-validation-engine';
import { FormRendererModel, CustomWidgetSettingModel } from './form-renderer-model';
import { RichTextEditor } from '@syncfusion/ej2-richtexteditor';
import { ImageEditor } from '@syncfusion/ej2-image-editor';

/**
 * Specifies the types for the form field data values.
 */
export type FieldDataType =
    | string
    | number
    | boolean
    | string[]
    | number[]
    | Date
    | Record<string, unknown>
    | object
    | unknown[]
    | null;

/**
 * This event argument provides details for field value changes during form interaction.
 */
export interface ChangeEventArgs {
    /** Provides the unique name/identifier of the changed field */
    fieldName: string;
    /** Specifies the display text/label of the form field. */
    label: string;
    /** Specifies the new value of the field */
    value: FieldDataType;
    /** Specifies all the current form field values */
    dataModel: object;
}

/**
 * This event argument provides details for form submission.
 */
export interface SubmitEventArgs {
    /** Provides the complete form data object keyed by field names */
    data: Record<string, FieldDataType>;
    /** Specifies whether the form passed all validation rules */
    isValid: boolean;
}

/**
 * This event argument provides details for custom button clicks within the rendered form.
 */
export interface ButtonClickEventArgs {
    /** Specifies the unique identifier of the clicked button */
    fieldName: string;
    /** Specifies the display text/label of the clicked button */
    label: string;
    /** Provides the original button click event. */
    event: any;
}

/**
 * Event arguments describing a failure/warning that occurred in the form renderer.
 */
export interface FailureEventArgs {
    /** The underlying error error/warning or exception. */
    error: any;
}

/**
 * @private
 */
interface MinMaxConstraints {
    minValue?: number | string;
    maxValue?: number | string;
    minDate?: string;
    maxDate?: string;
    minTime?: string;
    maxTime?: string;
}

/**
 * @private
 */
const inputTargetTypes: string[] = [
    'textbox',
    'number',
    'checkbox',
    'dropdown',
    'multiselect',
    'date',
    'dateTime',
    'time',
    'dateRange',
    'switch',
    'rating',
    'colorPicker',
    'inputMask',
    'fileUpload'
];

/**
 * @private
 */
export const defaultLocale: Record<string, string> = {
    'unsupportedComponent': 'Unsupported Component type'
};

/**
 * Specifies the custom widget settings for rendering custom templates for existing FormComponentTypes.
 */
export class CustomWidgetSetting extends ChildProperty<CustomWidgetSetting> {
    /**
     * Specifies the template content to be used.
     *
     * @default null
     * @angularType string | object
     * @reactType string | function | JSX.Element
     * @vueType string | function
     * @aspType string
     */
    @Property(null)
    public template: string | HTMLElement | Function;
    /**
     * Specifies the type of the widget to which the template must be bound. The values will be FormComponentType.
     *
     * @default ''
     */
    @Property('')
    public type: string;
    /**
     * Specifies an optional template identifier. When set, the template is rendered to the JSON object whose templateId matches this value, irrespective of the type.
     *
     * @default ''
     */
    @Property('')
    public templateId: string;
    /**
     * Specifies the name of the field to which the template must be bound. When set, the template is rendered to the control with the matching name, irrespective of the type property value.
     *
     * @default ''
     */
    @Property('')
    public fieldName: string;
}

/**
 * The FormRenderer component consumes a JSON form schema and renders a fully functional, Syncfusion-based form. It handles field mapping, conditional visibility/disabling, expression evaluation, custom validation, and data submission.
 *
 * ```typescript
 * let form: FormRenderer = new FormRenderer({
 *   schema: formSchema,
 *   submit: (args: SubmitEventArgs) => console.log(args)
 * });
 * form.appendTo('#container');
 * ```
 */
@NotifyPropertyChanges
export class FormRenderer extends Component<HTMLElement> {
    /**
     * Specifies the data schema of the form that needs to be rendered in the Form Renderer.
     */
    @Property(null)
    public schema: Schema | string | Record<string, unknown> | null;

    /**
     * Specifies initial values for form fields by field name.
     *
     * @default null
     */
    @Property(null)
    public dataModel: Record<string, FieldDataType> | null;

    /**
     * Specifies the form layout configuration (only applies when layout details are NOT available in the schema). Determines how form fields are arranged in columns.
     *
     * @default 'SingleColumn'
     */
    @Property('SingleColumn')
    public layout: FormLayout | string;

    /**
     * Specifies the CSS class name to apply to the root form container element. This property supports space-separated multiple classes.
     *
     * @default ""
     */
    @Property('')
    public className: string;

    /**
     * Specifies the custom widget settings to bind and render custom templates for form fields.
     *
     * @default null
     */
    @Collection<CustomWidgetSettingModel>([], CustomWidgetSetting)
    public customWidgetSettings: CustomWidgetSettingModel[];

    /**
     * Specifies whether to enable the sanitization of untrusted HTML in custom widget string/script templates (`customWidgetSettings[].template`).
     *
     * @default false
     */
    @Property(false)
    public enableHtmlSanitizer: boolean;

    /**
     * Event triggered when the form is submitted.
     * This event provides form data and validation status in the event argument.
     *
     * @event
     */
    @Event()
    public submit: EmitType<SubmitEventArgs>;

    /**
     * Event triggered when any form field value changes. Fired on user input for tracked fields.
     *
     * @event
     */
    @Event()
    public change: EmitType<ChangeEventArgs>;

    /**
     * Event triggered when a button in the form is clicked. Applies to all button types (button, submit, splitButton).
     *
     * @event
     */
    @Event()
    public buttonClick: EmitType<ButtonClickEventArgs>;

    /**
     * Event triggered when an error is thrown in the form rendering or schema parsing.
     *
     * @event
     */
    @Event()
    public failure: EmitType<FailureEventArgs>;

    /**
     * Event triggered when all form elements are rendered and ready for interaction. Useful for performing post-render initialization or setup.
     *
     * @event
     */
    @Event()
    public created: EmitType<Object>;


    /**
     * @private
     * @param {FormRendererModel} [options] - Specifies the FormRenderer model.
     * @param {string | HTMLDivElement} [element] - Specifies the target element.
     */
    constructor(options?: FormRendererModel, element?: string | HTMLDivElement) {
        super(options, <string | HTMLDivElement>element);
    }

    private processedSchemaCache: { version: string; components: FormNode[]; settings?: any } =
    { version: '1.0.0', components: [] };

    private l10n: L10n = new L10n('form-renderer', defaultLocale, this.locale);

    /**
     * @private
     */
    private formState: { values: Record<string, any>; errors: Record<string, string> } =
    { values: Object.create(null) as Record<string, any>, errors: Object.create(null) as Record<string, string> };

    private validator: FormValidator | null = null;

    private inputRefs: Record<string, any> = {};

    /**
     * The extra input that holds the value of a radio group or a checkbox
     * group, keyed by the id of the group.
     *
     * @private
     */
    private groupInputs: Record<string, HTMLInputElement> = {};

    private conditionalValueApplied: Record<string, boolean> = {};

    private expressionEngine: ExpressionEngine | null = null;
    private expressionDependencyGraph: DependencyGraph = {};
    private expressionEvaluationInProgress: boolean = false;
    private previousFormValues: { [x: string]: FormValueType } = {};
    private computedFieldNames: Set<string> = new Set<string>();

    private customValidationEngine: CustomValidationEngine | null = new CustomValidationEngine();

    private currentFormValues: Record<string, any> = {};

    private isInitialized: boolean = false;

    private hasLayoutComponentsCache: boolean = false;

    private idToLabelCache: Record<string, string> = {};

    private initialValuesCache: Record<string, any> = {};

    private renderedInstances: any[] = [];

    private tooltipRefs: Record<string, Tooltip | null> = {};

    private validationTooltipRefs: Record<string, Tooltip | null> = {};

    private validationTooltipTimeouts: Record<string, number> = {};

    private createdFired: boolean = false;

    private rerenderScheduled: boolean = false;

    private conditionalTriggerFieldIds: Set<string> = new Set<string>();

    private preservedFields: Map<string, HTMLElement> = new Map<string, HTMLElement>();

    private wizardPages: FormNode[] = [];
    private wizardCurrentIndex: number = 0;
    private wizardSubmitted: boolean = false;
    private wizardRendererHost: HTMLElement | null = null;
    private wizardContentHost: HTMLElement | null = null;
    private wizardNavigationHost: HTMLElement | null = null;
    private wizardStepper: Stepper | null = null;
    private wizardNavigationInstances: any[] = [];
    private wizardRestartButton: Button | null = null;

    private static readonly PRESERVABLE_TYPES: Set<string> = new Set<string>([
        'textbox', 'textarea', 'number', 'checkbox', 'checkboxGroup', 'radio', 'dropdown', 'multiselect', 'button', 'date', 'dateTime', 'time', 'dateRange', 'switch', 'signature', 'rating', 'imageEditor', 'fileUpload', 'rangeSlider', 'colorPicker', 'inputMask', 'message', 'panel', 'table', 'tabs', 'dataGrid', 'staticHtml', 'card', 'page', 'splitButton', 'richTextEditor', 'dynamicPanel'
    ]);

    private consumerDependencyMap: Map<string, Set<string>> = new Map<string, Set<string>>();


    /**
     * Runtime state of every dynamic panel rendered by this component, keyed by panel id.
     * @private
     */
    private dynamicPanelStates: Map<string, DynamicPanelState> = new Map<string, DynamicPanelState>();
    private dynamicPanelPagers: Map<string, Pager> = new Map<string, Pager>();
    private dynamicPanelTabs: Map<string, Tab> = new Map<string, Tab>();
    private dynamicPanelTabHeaders: Map<string, HTMLElement[]> = new Map<string, HTMLElement[]>();


    /**
     * @private
     * @returns {string} Returns the module name.
     */
    public getModuleName(): string {
        return 'form-renderer';
    }

    /**
     * @private
     * @returns {string} Returns the persist data.
     */
    public getPersistData(): string {
        return this.addOnPersist(['formState', JSON.stringify(this.formState)]);
    }

    /**
     * @private
     * @returns {void}
     */
    protected preRender(): void {
        enableRipple(true);
        this.createdFired = false;
        this.expressionEngine = new ExpressionEngine();
    }

    /**
     * @private
     * @returns {void}
     */
    protected render(): void {
        this.clearEngineCaches();
        this.removePreviousRoot();
        this.normalizeSchema();
        this.element.classList.add('form-renderer-container');
        if (this.className) {
            addClass([this.element], this.className.replace(/\s+/g, ' ').trim().split(' '));
        }
        if (this.enableRtl) {
            this.element.classList.add('e-rtl');
        }
        else {
            this.element.classList.remove('e-rtl');
        }
        this.hasLayoutComponentsCache = this.computeHasLayoutComponents();
        this.idToLabelCache = this.computeIdToLabel();
        this.initialiseDynamicPanelStates();
        this.initialValuesCache = this.buildInitialValues();
        this.buildValidationRulesAndBridge();

        if (!this.isInitialized) {
            this.isInitialized = true;
        }
        if (this.isReact && (this as any).portals) {
            (this as any).renderReactTemplates();
        }
        if (this.formState) {
            const initKeys: string[] = Object.keys(this.initialValuesCache);
            for (const id of initKeys) {
                const value: any = (this.initialValuesCache as Record<string, any>)[id as string];
                // Only a missing entry is seeded. A falsy entry — an unchecked
                // checkbox, an empty text box — is a value the user has, and it
                // must not be replaced by the default on a re-render.
                const current: any = (this.formState).values[id as string];
                if (current === undefined) {
                    (this.formState).values[id as string] = value;
                }
            }
        }
        this.currentFormValues = { ...(this.formState ? this.formState.values : {}) };

        this.initExpressionEngine();
        this.buildConditionalDependencyMap();

        const root: HTMLDivElement = createElement('form', {
            className: `form-renderer ${this.layoutClass}`,
            attrs: {
                role: 'region',
                'aria-label': this.processedSchemaCache.settings ?
                    (this.processedSchemaCache.settings.name || 'Form') : 'Form'
            }
        }) as HTMLDivElement;
        if (this.isValidationTooltipEnabled()) {
            root.setAttribute('novalidate', '');
        }

        this.element.appendChild(root);

        this.inputRefs = {};
        this.groupInputs = {};

        if (this.isWizardMode()) {
            this.renderWizard(root);
        } else {
            (this.processedSchemaCache.components || []).forEach((component: FormNode) => {
                const rendered: HTMLElement | null = this.renderComponent(component);
                if (rendered) {
                    root.appendChild(rendered);
                    this.refreshRenderedComponent(component, rendered);
                }
            });
        }
        if (this.created && !this.createdFired) {
            setTimeout(() => {
                if (Object.keys(this.inputRefs).length > 0) {
                    this.createdFired = true;
                    this.trigger('created', {});
                }
            }, 0);
        }
    }

    private refreshRenderedComponent(component: FormNode, rendered: HTMLElement): void {
        let componentRoot: HTMLElement = rendered;
        if (component.type === 'tabs') {
            componentRoot = rendered.querySelector(`#${component.id}.e-control.e-tab`) as HTMLElement || rendered;
        } else {
            componentRoot = rendered.querySelector(`[data-field-id="${component.id}"]`) as HTMLElement || rendered;
        }

        if (component.type === 'richTextEditor') {
            const rteElement: HTMLElement | null = componentRoot.querySelector('.e-richtexteditor');
            const rteInstance: any = rteElement ? getComponent(rteElement, 'richtexteditor') : null;
            if (rteInstance) {
                (rteInstance as RichTextEditor).refreshUI();
            }
        } else if (component.type === 'dataGrid') {
            const toolbarElement: HTMLElement | null = componentRoot.querySelector('.e-control.e-toolbar');
            const toolbarInstance: any = toolbarElement ? getComponent(toolbarElement, 'toolbar') : null;
            if (toolbarInstance) {
                (toolbarInstance as Toolbar).refresh();
            }
        }  else if (component.type === 'imageEditor') {
            const editorElement: HTMLElement | null = componentRoot.querySelector('.e-control.e-image-editor');
            const editorInstance: any = editorElement ? getComponent(editorElement, 'image-editor') : null;
            if (editorInstance) {
                (editorInstance as ImageEditor).refresh();
            }
        } else if (component.type === 'tabs') {
            const tabInstance: any = getComponent(componentRoot, 'tab');
            if (tabInstance) {
                (tabInstance as Tab).refreshOverflow();
            }
        }

        if (component.children) {
            component.children.forEach((child: FormNode) => this.refreshRenderedComponent(child, rendered));
        }
        if (component.tableCells) {
            component.tableCells.forEach((row: FormNode[][]) => {
                row.forEach((cell: FormNode[]) => cell.forEach((child: FormNode) => this.refreshRenderedComponent(child, rendered)));
            });
        }
        if (component.tabItems) {
            component.tabItems.forEach((tab: { header: string; content?: FormNode[] | undefined }) => {
                if (tab.content) {
                    tab.content.forEach((child: FormNode) => this.refreshRenderedComponent(child, rendered));
                }
            });
        }
    }

    /**
     * @private
     * @returns {boolean} Returns whether wizard page mode is enabled.
     */
    private isWizardMode(): boolean {
        const components: FormNode[] = this.processedSchemaCache.components || [];
        return components.length > 0 && components[0].type === 'page'
            && !!this.processedSchemaCache.settings
            && this.processedSchemaCache.settings.formType === 'wizard';
    }

    /**
     * @private
     * @returns {void}
     */
    private destroyWizardNavigationInstances(): void {
        this.wizardNavigationInstances.forEach((instance: any) => {
            this.destroyRenderedInstance(instance);
        });
        const navigationSet: Set<any> = new Set<any>(this.wizardNavigationInstances);
        this.renderedInstances = this.renderedInstances.filter((instance: any) => !navigationSet.has(instance));
        this.wizardNavigationInstances = [];
    }

    /**
     * @private
     * @param {HTMLElement} host - The page host whose child instances must be destroyed.
     * @returns {void}
     */
    private destroyWizardPageInstances(host: HTMLElement): void {
        const survivors: any[] = [];
        for (const instance of this.renderedInstances) {
            const instanceHost: HTMLElement | undefined = instance && (
                instance.element || instance.target ||
                (instance.hostElement && typeof instance.hostElement === 'function' ? instance.hostElement() : undefined)
            );
            if (instanceHost && (instanceHost === host || host.contains(instanceHost))) {
                this.destroyRenderedInstance(instance);
            } else {
                survivors.push(instance);
            }
        }
        this.renderedInstances = survivors;

        Object.keys(this.inputRefs).forEach((key: string) => {
            const instance: any = this.inputRefs[key as string];
            const instanceHost: HTMLElement | undefined = instance && (
                instance.element || instance.target ||
                (instance.hostElement && typeof instance.hostElement === 'function' ? instance.hostElement() : undefined)
            );
            if (instanceHost && (instanceHost === host || host.contains(instanceHost))) {
                delete this.inputRefs[key as string];
            }
        });
    }


    private isWizardPageVisible(page: FormNode): boolean {
        if (!page) { return false; }
        if (page.visible === false) { return false; }
        if (!page.conditions) { return true; }
        const values: Record<string, any> = this.formState && this.formState.values
            ? this.formState.values
            : {};
        return ConditionalRuleEngine.isFieldVisible(page.conditions, values)
            && !ConditionalRuleEngine.isFieldHidden(page.conditions, values);
    }

    private getVisibleWizardPageIndices(startAt?: number, direction: 'forward' | 'backward' = 'forward'): number[] {
        const indices: number[] = [];
        if (direction === 'forward') {
            const start: number = startAt === undefined ? 0 : startAt;
            for (let i: number = start; i < this.wizardPages.length; i++) {
                if (this.isWizardPageVisible(this.wizardPages[i as number])) { indices.push(i); }
            }
        } else {
            const start: number = startAt === undefined ? this.wizardPages.length - 1 : startAt;
            for (let i: number = start; i >= 0; i--) {
                if (this.isWizardPageVisible(this.wizardPages[i as number])) { indices.push(i); }
            }
        }
        return indices;
    }

    private getNextVisibleWizardPageIndex(): number {
        const indices: number[] = this.getVisibleWizardPageIndices(this.wizardCurrentIndex + 1, 'forward');
        return indices.length > 0 ? indices[0] : -1;
    }

    private getPreviousVisibleWizardPageIndex(): number {
        const indices: number[] = this.getVisibleWizardPageIndices(this.wizardCurrentIndex - 1, 'backward');
        return indices.length > 0 ? indices[0] : -1;
    }

    private syncWizardStepper(): void {
        if (!this.wizardStepper) { return; }
        const visibleIndices: number[] = this.getVisibleWizardPageIndices();
        const activeVisibleIndex: number = visibleIndices.indexOf(this.wizardCurrentIndex);
        this.wizardStepper.steps = visibleIndices.map((pageIndex: number, visibleIndex: number) => ({
            text: String(visibleIndex + 1),
            iconCss: '',
            isValid: visibleIndex < activeVisibleIndex ? true : null
        })) as any;
        this.wizardStepper.activeStep = activeVisibleIndex >= 0 ? activeVisibleIndex : 0;
        this.wizardStepper.dataBind();
    }

    private renderWizard(root: HTMLElement): void {
        this.wizardPages = (this.processedSchemaCache.components || [])
            .filter((component: FormNode) => component.type === 'page');
        if (this.wizardPages.length === 0) { return; }
        if (this.wizardCurrentIndex >= this.wizardPages.length) {
            this.wizardCurrentIndex = this.wizardPages.length - 1;
        }
        if (!this.isWizardPageVisible(this.wizardPages[this.wizardCurrentIndex])) {
            const forwardVisible: number[] = this.getVisibleWizardPageIndices(this.wizardCurrentIndex, 'forward');
            const backwardVisible: number[] = this.getVisibleWizardPageIndices(this.wizardCurrentIndex - 1, 'backward');
            const firstVisible: number[] = this.getVisibleWizardPageIndices();
            const fallbackIndex: number = forwardVisible.length > 0
                ? forwardVisible[0]
                : (backwardVisible.length > 0
                    ? backwardVisible[0]
                    : (firstVisible.length > 0 ? firstVisible[0] : -1));
            if (fallbackIndex >= 0) {
                this.wizardCurrentIndex = fallbackIndex;
            }
        }

        const wrapper: HTMLDivElement = createElement('div', {
            className: 'form-wizard-renderer'
        }) as HTMLDivElement;
        this.wizardRendererHost = wrapper;

        const settings: any = this.processedSchemaCache.settings || {};
        let bottomStepperHost: HTMLElement | null = null;
        if (settings.showProgressbar && this.wizardPages.length > 1) {
            const position: string = settings.progressbarPosition || 'Top';
            const stepperHost: HTMLDivElement = createElement('div', {
                className: `form-wizard-stepper form-wizard-stepper-${position.toLowerCase()}`
            }) as HTMLDivElement;
            const showStepperAtTop: boolean = position.toLowerCase() !== 'bottom';
            if (showStepperAtTop) {
                wrapper.appendChild(stepperHost);
            }

            const visibleIndices: number[] = this.getVisibleWizardPageIndices();
            const activeVisibleIndex: number = visibleIndices.indexOf(this.wizardCurrentIndex);
            this.wizardStepper = new Stepper({
                steps: visibleIndices.map((pageIndex: number, visibleIndex: number) => ({
                    text: String(visibleIndex + 1),
                    iconCss: '',
                    isValid: visibleIndex < activeVisibleIndex ? true : null
                })),
                activeStep: activeVisibleIndex >= 0 ? activeVisibleIndex : 0,
                linear: false,
                readOnly: false,
                orientation: 'Horizontal',
                stepType: 'Indicator',
                labelPosition: 'Bottom',
                stepChanging: (args: any): void => {
                    const targetPageIndex: number = this.getVisibleWizardPageIndices()[args.activeStep];
                    if (targetPageIndex > this.wizardCurrentIndex && !this.validateWizardCurrentPage()) {
                        args.cancel = true;
                        return;
                    }
                    if (targetPageIndex >= 0 && targetPageIndex !== this.wizardCurrentIndex) {
                        this.showWizardPage(targetPageIndex);
                    }
                }
            });
            this.wizardStepper.appendTo(stepperHost);
            if (position.toLowerCase() === 'bottom') {
                bottomStepperHost = stepperHost;
            }
        }

        this.wizardContentHost = createElement('div', {
            className: 'form-wizard-page-content-host'
        }) as HTMLElement;
        wrapper.appendChild(this.wizardContentHost);

        if (bottomStepperHost) {
            wrapper.appendChild(bottomStepperHost);
        }
        this.wizardNavigationHost = createElement('div', {
            className: 'form-wizard-navigation-host'
        }) as HTMLElement;
        wrapper.appendChild(this.wizardNavigationHost);

        root.appendChild(wrapper);
        this.showWizardPage(this.wizardCurrentIndex);
    }

    /**
     * @private
     * @param {number} index - The page index to display.
     * @returns {void}
     */
    private showWizardPage(index: number): void {
        if (!this.wizardContentHost || index < 0 || index >= this.wizardPages.length) { return; }
        if (!this.isWizardPageVisible(this.wizardPages[index as number])) {
            const forwardVisible: number[] = this.getVisibleWizardPageIndices(index, 'forward');
            const backwardVisible: number[] = forwardVisible.length > 0
                ? []
                : this.getVisibleWizardPageIndices(index - 1, 'backward');
            const visibleIndex: number = forwardVisible.length > 0
                ? forwardVisible[0]
                : (backwardVisible.length > 0 ? backwardVisible[0] : -1);
            if (visibleIndex >= 0 && visibleIndex !== index) {
                this.showWizardPage(visibleIndex);
                return;
            }
        }
        this.destroyWizardPageInstances(this.wizardContentHost);
        this.destroyWizardNavigationInstances();
        this.wizardContentHost.textContent = '';
        this.wizardCurrentIndex = index;

        const page: FormNode = this.wizardPages[index as number];
        const pageHost: HTMLDivElement = createElement('div', {
            className: `form-wizard-page ${page.cssClass || ''}`.trim()
        }) as HTMLDivElement;

        if (!page.hidePageHeader && (page.pageTitle || page.pageSubtitle)) {
            const header: HTMLDivElement = createElement('div', {
                className: 'form-wizard-page-header e-page-header'
            }) as HTMLDivElement;
            if (page.pageTitle) {
                const title: HTMLDivElement = createElement('div', {
                    className: 'form-wizard-page-title e-page-title'
                }) as HTMLDivElement;
                title.textContent = page.pageTitle;
                header.appendChild(title);
            }
            if (page.pageSubtitle) {
                const subtitle: HTMLDivElement = createElement('div', {
                    className: 'form-wizard-page-subtitle e-page-subtitle'
                }) as HTMLDivElement;
                subtitle.textContent = page.pageSubtitle;
                header.appendChild(subtitle);
            }
            pageHost.appendChild(header);
        }

        const fieldsHost: HTMLDivElement = createElement('div', {
            className: 'form-wizard-page-fields'
        }) as HTMLDivElement;
        (page.children || []).forEach((child: FormNode) => {
            const rendered: HTMLElement | null = this.renderComponent(child);
            if (rendered) {
                fieldsHost.appendChild(rendered);
                this.refreshRenderedComponent(child, rendered);
            }
        });
        pageHost.appendChild(fieldsHost);
        this.wizardContentHost.appendChild(pageHost);
        this.restoreWizardChoiceValues(page);
        this.syncWizardStepper();
        this.updateWizardNavigation();
    }

    private restoreWizardChoiceValues(page: FormNode): void {
        if (!this.formState || !page.children) { return; }
        const components: FormNode[] = this.collectAllComponents(page.children);
        components.forEach((component: FormNode) => {
            if (component.type !== 'radio' && component.type !== 'checkboxGroup') { return; }
            const value: any = this.formState.values[component.id];
            const options: any[] = Array.isArray(component.options) ? component.options : [];
            options.forEach((option: any, index: number) => {
                const optionValue: string = typeof option === 'string'
                    ? option
                    : (option.value != null ? option.value : (option.label != null ? option.label : option.key)) as string;
                const instance: any = this.inputRefs[`${component.name}_${index}`];
                if (!instance) { return; }
                if (component.type === 'radio') {
                    instance.checked = value === optionValue;
                } else {
                    instance.checked = Array.isArray(value) && value.indexOf(optionValue) !== -1;
                }
                if (typeof instance.dataBind === 'function') { instance.dataBind(); }
            });
            if (this.validator && typeof (this.validator as any).getInputElement === 'function') {
                const inputElement: HTMLInputElement = (this.validator as any).getInputElement(component.id) as HTMLInputElement;
                if (inputElement) {
                    inputElement.value = Array.isArray(value) ? value.join(',') : (value != null ? String(value) : '');
                }
            }
        });
    }

    /**
     * @private
     * @returns {boolean} Returns whether the active page is valid.
     */
    private validateWizardCurrentPage(): boolean {
        if (!this.validator) { return true; }
        const page: FormNode = this.wizardPages[this.wizardCurrentIndex];
        const excludedTypes: Set<string> = new Set<string>([
            'page', 'panel', 'card', 'table', 'tabs', 'button', 'message', 'staticHtml',
            'splitButton', 'dataGrid', 'imageEditor', 'checkbox'
        ]);
        let isValid: boolean = true;
        const validate: (components: FormNode[]) => void = (components: FormNode[]): void => {
            components.forEach((component: FormNode) => {
                if (!excludedTypes.has(component.type)) {
                    const visible: boolean = component.visible !== false
                        && ConditionalRuleEngine.isFieldVisible(component.conditions, this.formState.values)
                        && !ConditionalRuleEngine.isFieldHidden(component.conditions, this.formState.values);
                    if (visible) {
                        const validationRules: Record<string, any> = (this.validator as FormValidator).rules || {};
                        const hasValidationRules: boolean = Object.prototype.hasOwnProperty.call(validationRules, component.id);
                        if (hasValidationRules) {
                            try {
                                if (!this.validator.validate(component.id)) { isValid = false; }
                            } catch (e) {
                                isValid = false;
                            }
                        }
                    }
                }
                if (component.children) { validate(component.children); }
                if (component.tableCells) {
                    component.tableCells.forEach((row: FormNode[][]) => row.forEach((cell: FormNode[]) => validate(cell)));
                }
                if (component.tabItems) {
                    component.tabItems.forEach((tab: { content?: FormNode[] }) => validate(tab.content || []));
                }
            });
        };
        validate(page.children || []);
        return isValid;
    }

    private validateAllWizardPages(): boolean {
        if (!this.isWizardMode() || !this.wizardContentHost) { return true; }
        const currentIndex: number = this.wizardCurrentIndex;
        const visiblePageIndices: number[] = this.getVisibleWizardPageIndices();
        let firstInvalidPageIndex: number = -1;
        visiblePageIndices.forEach((pageIndex: number) => {
            this.showWizardPage(pageIndex);
            if (!this.validateWizardCurrentPage() && firstInvalidPageIndex < 0) {
                firstInvalidPageIndex = pageIndex;
            }
        });
        const matricesValid: boolean = this.validateRequiredMatrices();
        if (!matricesValid) {
            visiblePageIndices.forEach((pageIndex: number) => {
                const hasInvalidMatrix: boolean = this.collectAllComponents(
                    this.wizardPages[pageIndex as number].children || []
                ).some((component: FormNode) => component.type === 'matrix' &&
                    !this.isRequiredMatrixComplete(component, this.formState.values));
                if (hasInvalidMatrix &&
                    (firstInvalidPageIndex < 0 || pageIndex < firstInvalidPageIndex)) {
                    firstInvalidPageIndex = pageIndex;
                }
            });
        }
        this.showWizardPage(firstInvalidPageIndex >= 0 ? firstInvalidPageIndex : currentIndex);
        if (firstInvalidPageIndex >= 0) {
            this.validateWizardCurrentPage();
            this.validateRequiredMatrices();
        }
        return firstInvalidPageIndex < 0 && matricesValid;
    }

    /**
     * @private
     * @returns {void}
     */
    private updateWizardNavigation(): void {
        if (!this.wizardNavigationHost) { return; }
        this.destroyWizardNavigationInstances();
        this.wizardNavigationHost.textContent = '';

        const previousIndex: number = this.getPreviousVisibleWizardPageIndex();
        const nextIndex: number = this.getNextVisibleWizardPageIndex();
        const isFirst: boolean = previousIndex < 0;
        const isLast: boolean = nextIndex < 0;
        const page: FormNode = this.wizardPages[this.wizardCurrentIndex];
        const settings: any = this.processedSchemaCache.settings || {};
        const formSize: string = String(settings.size || 'Default').toLowerCase();
        const navigationSize: string = formSize === 'small'
            ? 'Small'
            : formSize === 'bigger' || formSize === 'large' ? 'Bigger' : 'Normal';
        const buttons: any[] = [];
        if (!isFirst) {
            buttons.push({
                label: page.previousButtonText || 'Previous',
                type: 'button',
                style: String(page.previousButtonStyle || 'primary').toLowerCase()
            });
        }
        buttons.push({
            label: isLast ? 'Submit' : (page.nextButtonText || 'Next'),
            type: 'button',
            style: String(page.nextButtonStyle || 'primary').toLowerCase()
        });

        const navigationComponent: FormNode = {
            id: 'wizard-navigation-buttons',
            name: 'wizard-navigation-buttons',
            type: 'button',
            label: 'Wizard navigation',
            buttonsGroups: buttons,
            gap: '8px',
            position: page.position || 'left',
            navigationButtonGroup: true,
            size: navigationSize
        } as FormNode;
        const instances: any = renderFormField({
            component: navigationComponent,
            value: null,
            onChange: () => { /* navigation handles its own actions */ },
            ref: () => { /* wizard navigation instances are tracked separately */ },
            onClick: (event: any, buttonIndex?: number) => {
                let resolvedButtonIndex: number = typeof buttonIndex === 'number' ? buttonIndex : -1;
                if (resolvedButtonIndex < 0 && event) {
                    const targetElement: HTMLElement | null = event.currentTarget instanceof HTMLElement
                        ? event.currentTarget
                        : event.target instanceof HTMLElement
                            ? event.target.closest('button') as HTMLElement
                            : null;
                    const buttonName: string | null = targetElement ? targetElement.getAttribute('name') : null;
                    if (buttonName && buttonName.lastIndexOf('_') >= 0) {
                        resolvedButtonIndex = Number(buttonName.substring(buttonName.lastIndexOf('_') + 1));
                    }
                }
                if (!isFirst && resolvedButtonIndex === 0) {
                    if (previousIndex >= 0) {
                        this.showWizardPage(previousIndex);
                    }
                } else if (isLast) {
                    if (!this.validateAllWizardPages()) { return; }
                    this.handleSubmitData({ ...this.formState.values });
                } else if (this.validateWizardCurrentPage() && nextIndex >= 0) {
                    this.showWizardPage(nextIndex);
                }
            },
            formState: this.formState,
            settings: settings,
            locale: this.locale,
            components: this.collectAllComponents(this.processedSchemaCache.components as FormNode[]),
            enableRtl: this.enableRtl,
            target: this.wizardNavigationHost,
            l10n: this.l10n
        });
        const navigationList: any[] = Array.isArray(instances) ? instances : (instances ? [instances] : []);
        navigationList.forEach((instance: any) => {
            if (instance && typeof instance.destroy === 'function') {
                this.wizardNavigationInstances.push(instance);
                this.renderedInstances.push(instance);
            }
        });
    }

    /**
     * @private
     * @returns {void}
     */
    private showThankYouPage(): void {
        if (!this.wizardRendererHost || this.wizardSubmitted) { return; }
        this.wizardSubmitted = true;
        if (this.wizardContentHost) {
            this.destroyWizardPageInstances(this.wizardContentHost);
        }
        this.destroyWizardNavigationInstances();
        if (this.wizardStepper) {
            this.destroyRenderedInstance(this.wizardStepper);
            this.wizardStepper = null;
        }

        const settings: any = this.processedSchemaCache.settings || {};
        const screen: HTMLDivElement = createElement('div', {
            className: 'form-wizard-thank-you',
            styles: 'display: flex; flex-direction: column; align-items: center; justify-content: center; min-height: 400px; gap: 40px; padding: 24px; text-align: center;'
        }) as HTMLDivElement;
        const content: string = settings.thankYouPageContent !== undefined
            ? String(settings.thankYouPageContent)
            : '<h2 style="text-align: center;">Thank you for completing the Form</h2>';
        if (content) {
            const contentRenderer: StaticHtmlRenderer = new StaticHtmlRenderer({ content: content });
            const contentHost: HTMLElement = contentRenderer.render();
            contentHost.classList.add('form-wizard-thank-you-content');
            screen.appendChild(contentHost);
        }

        if (settings.showRestartButton === true) {
            const restartButtonConfig: ButtonDefinition | undefined = Array.isArray(settings.restartButton)
                ? settings.restartButton[0] as ButtonDefinition
                : undefined;
            const restartButtonText: string = restartButtonConfig && restartButtonConfig.label
                ? restartButtonConfig.label : 'Restart form';
            const styleClass: string = restartButtonConfig && restartButtonConfig.style
                ? this.getButtonStyleClass(restartButtonConfig.style)
                : 'e-primary';
            const restartButtonHost: HTMLButtonElement = createElement('button', {
                attrs: {
                    type: 'button',
                    'aria-label': restartButtonText
                }
            }) as HTMLButtonElement;
            this.wizardRestartButton = new Button({
                content: restartButtonText,
                cssClass: styleClass,
                disabled: !!(restartButtonConfig && restartButtonConfig.disabled),
                iconCss: restartButtonConfig && restartButtonConfig.iconCss,
                iconPosition: restartButtonConfig && restartButtonConfig.iconPosition,
                locale: this.locale,
                enableRtl: this.enableRtl
            });
            this.wizardRestartButton.appendTo(restartButtonHost);
            this.wizardRestartButton.element.setAttribute('aria-label', restartButtonText);
            this.wizardRestartButton.element.onclick = this.restartWizard;
            this.renderedInstances.push(this.wizardRestartButton);
            screen.appendChild(restartButtonHost);
        }

        this.wizardRendererHost.textContent = '';
        this.wizardRendererHost.appendChild(screen);
        this.wizardContentHost = null;
        this.wizardNavigationHost = null;
    }

    private getButtonStyleClass(style: string): string {
        switch (style.toLowerCase()) {
        case 'flat':
            return 'e-flat';
        case 'information':
            return 'e-info';
        case 'error':
            return 'e-danger';
        case 'success':
            return 'e-success';
        case 'warning':
            return 'e-warning';
        default:
            return 'e-primary';
        }
    }

    /**
     * @private
     * @returns {void}
     */
    private restartWizard = (): void => {
        if (!this.wizardSubmitted || !this.wizardRendererHost) { return; }
        const wizardRoot: HTMLElement | null = this.wizardRendererHost.parentElement;
        if (!wizardRoot) { return; }
        if (this.wizardRestartButton) {
            this.destroyRenderedInstance(this.wizardRestartButton);
            this.renderedInstances = this.renderedInstances.filter((instance: any) => instance !== this.wizardRestartButton);
            this.wizardRestartButton = null;
        }

        this.formState = {
            values: Object.create(null) as Record<string, any>,
            errors: Object.create(null) as Record<string, string>
        };
        this.currentFormValues = {};
        this.previousFormValues = {};
        this.wizardCurrentIndex = 0;
        this.wizardSubmitted = false;
        this.buildValidationRulesAndBridge();
        this.currentFormValues = { ...this.formState.values };
        this.previousFormValues = { ...this.formState.values };

        wizardRoot.removeChild(this.wizardRendererHost);
        this.wizardRendererHost = null;
        this.wizardContentHost = null;
        this.wizardNavigationHost = null;
        this.renderWizard(wizardRoot);
    };

    // eslint-disable-next-line valid-jsdoc
    /**
     * @private
     */
    private normalizeSchema(): void {
        const schema: any = this.schema;
        try {
            if (!schema) {
                this.processedSchemaCache = { version: '1.0.0', components: [] };
                return;
            }
            let parsedInput: any = schema;
            if (typeof schema === 'string') {
                try {
                    parsedInput = JSON.parse(schema as string);
                } catch (err) {
                    if (this.failure) {
                        this.trigger('failure', {
                            error: err
                        } as FailureEventArgs);
                    }
                    this.processedSchemaCache = { version: '1.0.0', components: [] };
                    return;
                }
            }
            const isUnifiedSchema: boolean = parsedInput && typeof parsedInput === 'object' &&
                parsedInput.properties && Array.isArray(parsedInput.layout);
            if (isUnifiedSchema) {
                this.processedSchemaCache = mergeSchema(
                    parsedInput as UnifiedSchema,
                    this.dataModel || undefined
                );
            } else {
                const parser: UniversalJsonParser = new UniversalJsonParser();
                const parseResult: any = parser.parse(
                    typeof schema === 'string' ? schema as string : JSON.stringify(schema)
                );
                if (parseResult.success && parseResult.schema) {
                    this.processedSchemaCache = parseResult.schema;
                } else {
                    if (this.failure) {
                        this.trigger('failure', {
                            error: parseResult.errors
                        } as FailureEventArgs);
                    }
                    this.processedSchemaCache = { version: '1.0.0', components: [] };
                }
            }
        } catch (error) {
            if (this.failure) {
                this.trigger('failure', {
                    error: error
                } as FailureEventArgs);
            }
            this.processedSchemaCache = { version: '1.0.0', components: [] };
        }
    }

    /**
     * @private
     * @returns {boolean} Returns true if layout components are present.
     */
    private computeHasLayoutComponents(): boolean {
        if (!this.processedSchemaCache.components) { return false; }
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const checkForLayoutTypes: any = (components: FormNode[]): boolean => {
            for (const comp of components) {
                if (['table', 'tabs', 'panel', 'card', 'dynamicPanel'].indexOf(comp.type) !== -1) {
                    return true;
                }
                if (comp.children && checkForLayoutTypes(comp.children)) { return true; }
                if (comp.tableCells) {
                    for (const row of comp.tableCells) {
                        for (const cell of row) {
                            if (checkForLayoutTypes(cell)) { return true; }
                        }
                    }
                }
                if (comp.tabItems) {
                    for (const tab of comp.tabItems) {
                        if (tab.content && checkForLayoutTypes(tab.content)) { return true; }
                    }
                }
            }
            return false;
        };
        return checkForLayoutTypes(this.processedSchemaCache.components as FormNode[]);
    }

    /**
     * @private
     * @returns {string} Returns the layout class.
     */
    private get layoutClass(): string {
        if (this.hasLayoutComponentsCache) { return ''; }
        switch (this.layout) {
        case 'TwoColumn':
            return 'twolayout';
        case 'ThreeColumn':
            return 'threelayout';
        case 'FourColumn':
            return 'fourlayout';
        case 'SingleColumn':
        default:
            return '';
        }
    }

    /**
     * @private
     * @param {FormNode[]} components - The list of components to collect from.
     * @returns {FormNode[]} Returns all components including nested ones.
     */
    private collectAllComponents(components: FormNode[]): FormNode[] {
        const all: FormNode[] = [];
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const traverse: any = (comps: FormNode[]): void => {
            comps.forEach((comp: FormNode) => {
                all.push(comp);
                if (comp.children && comp.children.length > 0) { traverse(comp.children); }
                if (comp.tableCells) {
                    comp.tableCells.forEach((row: FormNode[][]) => {
                        row.forEach((cell: FormNode[]) => traverse(cell));
                    });
                }
                if (comp.tabItems) {
                    comp.tabItems.forEach((tab: { header: string; content?: FormNode[] | undefined }) => {
                        if (tab.content) { traverse(tab.content as FormNode[]); }
                    });
                }
            });
        };
        traverse(components);
        return all;
    }

    /**
     * @private
     * @returns {Record<string, any>} Returns the data model keyed by field name.
     */
    private getDataModelByName(): Record<string, any> {
        const dataModel: Record<string, any> = {};
        const components: FormNode[] = this.collectAllComponents(this.processedSchemaCache.components as FormNode[]);
        const componentsById: Record<string, FormNode> = {};
        components.forEach((component: FormNode) => {
            componentsById[component.id] = component;
        });
        Object.keys(this.formState.values).forEach((id: string) => {
            const component: FormNode | undefined = componentsById[id as string];
            if (component && component.name) {
                dataModel[component.name] = this.formState.values[id as string];
            }
        });
        return dataModel;
    }

    /**
     * @private
     * @returns {Record<string, string>} Returns the id to label map.
     */
    private computeIdToLabel(): Record<string, string> {
        const map: Record<string, string> = {};
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const traverse: any = (comps: FormNode[]): void => {
            comps.forEach((comp: FormNode) => {
                if (comp.label && ['panel', 'table', 'tabs', 'card', 'page', 'button', 'message', 'splitButton'].indexOf(comp.type) === -1) {
                    if (comp.name) {
                        map[comp.id] = comp.name;
                    } else if (comp.label) {
                        map[comp.id] = comp.label;
                    }
                }
                if (comp.children) { traverse(comp.children); }
                if (comp.tableCells) {
                    comp.tableCells.forEach((row: FormNode[][]) => row.forEach((cell: FormNode[]) => traverse(cell)));
                }
                if (comp.tabItems) {
                    comp.tabItems.forEach((tab: { header: string; content?: FormNode[] | undefined }) => { if (tab.content) {
                        traverse(tab.content as FormNode[]); } });
                }
            });
        };
        traverse(this.processedSchemaCache.components as FormNode[]);
        return map;
    }

    /**
     * @private
     * @returns {void}
     */
    private buildValidationRulesAndBridge(): void {
        // eslint-disable-next-line @typescript-eslint/no-this-alias
        const renderer: FormRenderer = this;
        const rules: { [name: string]: { [rule: string]: any } } = {};
        const formValues: Record<string, any> = (this.formState && this.formState.values) || {};

        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const collectRules: any =
            (components: FormNode[], parentVisible: boolean = true): void => {
                components.forEach((component: FormNode) => {
                    if (!component) {
                        return;
                    }

                    const componentRules: any = {};
                    const isVisible: boolean = parentVisible && (component.visible === false
                        ? false
                        : ConditionalRuleEngine.isFieldVisible(component.conditions, formValues));
                    const isHidden: boolean = parentVisible && ConditionalRuleEngine.isFieldHidden(component.conditions, formValues);
                    if (!isVisible || isHidden) {
                        return;
                    }

                    const conditionalRequired: boolean = ConditionalRuleEngine.isFieldRequired(component.conditions, formValues);
                    const conditionalDisabled: boolean = ConditionalRuleEngine.isFieldDisabled(component.conditions, formValues);
                    const conditionalReadOnly: boolean = ConditionalRuleEngine.isFieldReadOnly(component.conditions, formValues);
                    const finalRequired: boolean = !!component.required || conditionalRequired;
                    const finalDisabled: boolean = !!component.disabled || conditionalDisabled;
                    const finalReadOnly: boolean = !!component.readOnly || conditionalReadOnly;

                    if (component.customValidation &&
                        Array.isArray(component.customValidation) &&
                        component.customValidation.length > 0 &&
                        !finalDisabled && !finalReadOnly) {
                        const customValidationExpression: string | undefined = component.customValidation && component.customValidation[0]
                            && component.customValidation[0].expression;
                        const validationMessage: string | undefined =
                            customValidationExpression && customValidationExpression.match(/\?\s*true\s*:\s*['"](.+?)['"]/) ? customValidationExpression.match(/\?\s*true\s*:\s*['"](.+?)['"]/)[1] : undefined;
                        const customMessage: string =
                            validationMessage ||
                            component.validationMessage ||
                            `${component.label || component.id} is invalid`;

                        // eslint-disable-next-line @typescript-eslint/no-this-alias
                        const renderer: FormRenderer = this;
                        componentRules.customValidation = [
                            (args: { element: HTMLElement; value: any }): boolean => {
                                const fieldValue: any = args.value;
                                if (finalRequired && (fieldValue === '' || fieldValue === null || fieldValue === undefined)) {
                                    return true;
                                }
                                const idToNameMap: Record<string, string> = {};
                                const allComponents: FormNode[] = renderer
                                    .collectAllComponents(renderer.processedSchemaCache.components as FormNode[]);
                                allComponents.forEach((comp: FormNode) => {
                                    if (comp.name) { idToNameMap[comp.id] = comp.name; }
                                });
                                const currentFormValues: Record<string, any> = { ...(renderer.currentFormValues || {}) };
                                const cfvKeys: string[] = Object.keys({ ...currentFormValues });
                                for (const componentId of cfvKeys) {
                                    const value: any = (currentFormValues as Record<string, any>)[componentId as string];
                                    const fieldName: string = idToNameMap[componentId as string];

                                    if (fieldName) {
                                        currentFormValues[fieldName as string] = value;
                                        delete currentFormValues[componentId as string];
                                    }
                                }
                                for (const rule of component.customValidation!) {
                                    if (!renderer.customValidationEngine) { return true; }
                                    const result: any = renderer.customValidationEngine.validate(
                                        rule.expression,
                                        fieldValue,
                                        currentFormValues as any
                                    );
                                    if (result !== true) { return false; }
                                }
                                return true;
                            },
                            customMessage
                        ];
                    }

                    if (finalRequired && !finalDisabled && !finalReadOnly) {
                        if (component.type === 'matrix') {
                            // The scalar `required` rule tests one input element. A matrix is
                            // many cells holding an object, so "every row answered" is checked
                            // against the answer map stored in the hidden input.
                            componentRules.customValidation = [
                                (args: { element: HTMLElement; value: any }): boolean => {
                                    const raw: string = args && args.value ? String(args.value) : '';
                                    let map: Record<string, any> = {};
                                    try {
                                        const parsed: any = raw ? JSON.parse(raw) : {};
                                        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
                                            map = parsed;
                                        }
                                    } catch (e) { /* not yet written — treat as empty */ }
                                    if (renderer.formState && renderer.formState.values &&
                                        renderer.formState.values[component.id] &&
                                        typeof renderer.formState.values[component.id] === 'object') {
                                        map = renderer.formState.values[component.id] as Record<string, any>;
                                    }
                                    const matrixRows: MatrixRow[] = Array.isArray(component.matrixRows) && component.matrixRows.length > 0
                                        ? component.matrixRows : [{ name: 'row1', label: 'Row 1' }];
                                    const inputType: string = String(component.inputType || 'radio').toLowerCase();
                                    const isMulti: boolean = inputType === 'checkbox' || inputType === 'multiselect';
                                    return matrixRows.every((row: MatrixRow) => {
                                        const answer: any = map[row.name] !== undefined
                                            ? map[row.name]
                                            : map[row.label];
                                        if (isMulti) {
                                            return Array.isArray(answer) && answer.length > 0;
                                        }
                                        return answer !== undefined && answer !== null && answer !== '';
                                    });
                                },
                                component.validationMessage || `${component.label} is required`
                            ];
                        } else {
                            componentRules.required = [true, component.validationMessage || `${component.label} is required`];
                        }
                    }
                    if (component.minLength && !finalDisabled && !finalReadOnly) {
                        componentRules.minLength = [component.minLength, `Minimum ${component.minLength} characters allowed`];
                    }
                    if (component.maxLength && !finalDisabled && !finalReadOnly) {
                        componentRules.maxLength = [component.maxLength, `Maximum ${component.maxLength} characters allowed`];
                    }
                    if (component.type === 'textbox' && component.textboxType && !component.regex &&
                        !componentRules.regex && !finalDisabled && !finalReadOnly) {
                        if (component.textboxType === 'email') {
                            componentRules.regex = [VALIDATION_REGEX['EMAIL'], component.validationMessage || 'Invalid format'];
                        } else if (component.textboxType === 'url') {
                            componentRules.regex = [VALIDATION_REGEX['URL'], component.validationMessage || 'Invalid format'];
                        }
                    }
                    if (component.regex && !finalDisabled && !finalReadOnly) {
                        componentRules.regex = [component.regex, component.validationMessage || 'Invalid format'];
                    }
                    if (Object.keys(componentRules).length > 0) {
                        rules[component.id] = componentRules;
                    }

                    if (component.children) {
                        collectRules(component.children, isVisible && !isHidden);
                    }
                    if (component.tableCells) {
                        component.tableCells.forEach((row: FormNode[][]) => row.forEach((cell: FormNode[]) =>
                            collectRules(cell, isVisible && !isHidden)));
                    }
                    if (component.tabItems) {
                        component.tabItems.forEach((tab: { header: string; content?: FormNode[] | undefined }) => {
                            if (tab.content) {
                                collectRules(tab.content as FormNode[], isVisible && !isHidden);
                            }
                        });
                    }
                });
            };
        collectRules(this.processedSchemaCache.components as FormNode[]);

        const previousValues: Record<string, any> = this.formState ? { ...this.formState.values } : { ...this.initialValuesCache };
        this.formState = {
            values: Object.assign(Object.create(null), this.initialValuesCache, previousValues),
            errors: this.enablePersistence ? this.formState.errors : Object.create(null) as Record<string, string>
        };
        if (previousValues) {
            Object.keys(previousValues).forEach((id: string) => {
                if (!(id in this.formState.values)) {
                    this.formState.values[id as string] = previousValues[id as string];
                }
            });
        }

        if (this.validator) {
            (this.validator as any).rules = rules;
            this.configureCloneTextBlurOnlyValidation();
            return;
        }
        const keepErrorSlotAtBottom: any = (slot: HTMLElement): void => {
            if (!this.isReact) {
                return;
            }
            if (!slot.parentElement ||
                renderer.isValidationTooltipEnabled() ||
                renderer.processedSchemaCache.settings.descriptionPosition === 'top') {
                return;
            }
            slot.parentElement.appendChild(slot);
        };
        this.validator = new FormValidator(this.element as any, {
            rules: rules as any,
            locale: this.locale,
            ignore: 'e-hidden',
            errorClass: 'e-error',
            validClass: 'e-valid',
            errorElement: 'div',
            errorContainer: 'div',
            customPlacement: (inputElement: HTMLElement, errorElement: HTMLElement): void => {
                const name: string | null = (inputElement as HTMLInputElement).getAttribute('name');
                if (!name) {
                    if (renderer.isValidationTooltipEnabled()) {
                        if (inputElement.id) {
                            renderer.updateValidationTooltip(inputElement.id, inputElement, errorElement.textContent || '');
                        }
                    } else if (inputElement.parentElement) {
                        inputElement.parentElement.appendChild(errorElement);
                    }
                    return;
                }
                const slot: HTMLElement | null = document.getElementById(`error-${name}`);
                if (slot) {
                    while (slot.firstChild) {
                        slot.removeChild(slot.firstChild);
                    }
                    if (renderer.isValidationTooltipEnabled()) {
                        slot.style.display = 'none';
                    } else {
                        slot.appendChild(errorElement);
                        slot.style.display = 'block';
                        keepErrorSlotAtBottom(slot);
                    }
                } else if (!renderer.isValidationTooltipEnabled() && inputElement.parentElement) {
                    inputElement.parentElement.appendChild(errorElement);
                }
            },
            validationComplete: (args: any): void => {
                renderer.syncFormStateErrors();
                if (args && args.inputName) {
                    const slot: HTMLElement | null = document.getElementById(`error-${args.inputName}`);
                    if (slot) {
                        if (args.status === 'success') {
                            while (slot.firstChild) {
                                slot.removeChild(slot.firstChild);
                            }
                            slot.style.display = 'none';
                            keepErrorSlotAtBottom(slot);
                        } else if (args.status === 'failure') {
                            if (renderer.isValidationTooltipEnabled()) {
                                slot.style.display = 'none';
                                const inputElement: HTMLElement | null = args.element ||
                                    renderer.getInputElementByName(args.inputName);
                                if (inputElement) {
                                    renderer.updateValidationTooltip(
                                        args.inputName,
                                        renderer.getValidationTooltipTarget(inputElement),
                                        args.message || ''
                                    );
                                }
                            } else {
                                if (args.errorElement && args.errorElement instanceof HTMLElement) {
                                    while (slot.firstChild) {
                                        slot.removeChild(slot.firstChild);
                                    }
                                    const messageElement: HTMLElement = args.errorElement.cloneNode(true) as HTMLElement;
                                    messageElement.style.display = 'block';
                                    slot.appendChild(messageElement);
                                    keepErrorSlotAtBottom(slot);
                                } else if (!slot.firstChild) {
                                    const messageElement: HTMLElement = document.createElement('div');
                                    messageElement.className = 'e-error';
                                    messageElement.setAttribute('for', args.inputName);
                                    const errorRules: any[] = (renderer.validator as any).errorRules || [];
                                    const matchingRule: any = errorRules.find((rule: any) => rule && rule.name === args.inputName);
                                    messageElement.textContent = matchingRule && matchingRule.message ? matchingRule.message : '';
                                    slot.appendChild(messageElement);
                                    keepErrorSlotAtBottom(slot);
                                }
                                slot.style.display = 'block';
                            }
                        }
                    }
                }
            },
            submit: (event: Event) => {
                if (!renderer.validator) { return; }
                renderer.syncMatrixValidationInputs();
                const isValid: boolean = renderer.isWizardMode()
                    ? renderer.validateAllWizardPages()
                    : renderer.validator.validate();
                const matricesValid: boolean = renderer.validateRequiredMatrices();
                renderer.syncFormStateErrors();
                const errorRules: any[] = (renderer.validator as any).errorRules || [];
                if (renderer.isValidationTooltipEnabled()) {
                    Object.keys(renderer.validationTooltipRefs).forEach((fieldId: string) => {
                        const hasError: boolean = errorRules.some((rule: any) => rule && rule.name === fieldId);
                        if (!hasError) {
                            renderer.disposeValidationTooltip(fieldId);
                        }
                    });
                }
                if (!isValid || !matricesValid) {
                    if (renderer.isValidationTooltipEnabled()) {
                        errorRules.forEach((rule: any) => {
                            if (rule && rule.name) {
                                const inputElement: HTMLElement | null = renderer.getInputElementByName(rule.name);
                                if (inputElement) {
                                    renderer.updateValidationTooltip(
                                        rule.name,
                                        renderer.getValidationTooltipTarget(inputElement),
                                        rule.message || ''
                                    );
                                    renderer.openValidationTooltip(rule.name);
                                }
                            }
                        });
                    }
                    if (event && typeof event.preventDefault === 'function') {
                        event.preventDefault();
                    }
                    return;
                }
                renderer.handleSubmitData({ ...renderer.formState.values });
                if (event && typeof event.preventDefault === 'function') {
                    event.preventDefault();
                }
            },
            reset: () => { /* no-op */ }
        } as any);

        if (previousValues) {
            Object.keys(previousValues).forEach((id: string) => {
                const inputEl: HTMLInputElement | null = (this.validator as FormValidator).getInputElement(id) as HTMLInputElement;
                if (inputEl && previousValues[id as string] !== undefined && previousValues[id as string] !== null) {
                    try { inputEl.value = String(previousValues[id as string]); } catch (e) { /* swallow */ }
                }
            });
        }
        this.configureCloneTextBlurOnlyValidation();
    }

    /**
     * @private
     * @returns {void}
     */
    private configureCloneTextBlurOnlyValidation(): void {
        if (!this.validator) {
            return;
        }

        const keyUpHandler: any = (this.validator as any).keyUpHandler;
        if (!keyUpHandler) {
            return;
        }

        this.dynamicPanelStates.forEach((state: DynamicPanelState) => {
            state.instances.forEach((instance: DynamicPanelInstance) => {
                instance.children.forEach((child: FormNode) => {
                    if (!child || (child.type !== 'textbox' && child.type !== 'textarea')) {
                        return;
                    }

                    const inputElement: HTMLInputElement | HTMLTextAreaElement | null =
                        (this.validator as FormValidator).getInputElement(child.id) as HTMLInputElement | HTMLTextAreaElement;
                    if (!inputElement || !inputElement.tagName) {
                        return;
                    }

                    EventHandler.remove(inputElement, 'keyup', keyUpHandler);
                });
            });
        });
    }

    /**
     * @private
     * @returns {void}
     */
    private syncFormStateErrors(): void {
        const errors: Record<string, string> = {};
        const formValues: Record<string, any> = this.formState ? this.formState.values : {};
        const matrices: FormNode[] = this.processedSchemaCache
            ? this.collectAllComponents(this.processedSchemaCache.components as FormNode[])
                .filter((component: FormNode) => component.type === 'matrix')
            : [];
        const matrixById: Map<string, FormNode> = new Map<string, FormNode>();
        matrices.forEach((component: FormNode) => matrixById.set(component.id, component));
        if (this.validator) {
            const errorRules: any[] = (this.validator as any).errorRules || [];
            for (const rule of errorRules) {
                if (rule && rule.name) {
                    const matrix: FormNode | undefined = matrixById.get(rule.name);
                    if (matrix && this.isRequiredMatrixComplete(matrix, formValues) &&
                        rule.message === (matrix.validationMessage ||
                            `${matrix.label || matrix.name || matrix.id} is required`)) {
                        continue;
                    }
                    errors[rule.name] = rule.message;
                }
            }
        }
        if (this.formState && this.formState.errors) {
            const existingErrors: Record<string, string> = this.formState.errors;
            matrices.forEach((component: FormNode) => {
                const requiredMessage: string = component.validationMessage ||
                    `${component.label || component.name || component.id} is required`;
                if (existingErrors[component.id] &&
                    (!this.isRequiredMatrixComplete(component, formValues) ||
                        existingErrors[component.id] !== requiredMessage)) {
                    errors[component.id] = existingErrors[component.id];
                } else if (existingErrors[component.id] === requiredMessage) {
                    const slot: HTMLElement | null = document.getElementById(`error-${component.id}`);
                    if (slot) {
                        slot.textContent = '';
                        slot.classList.remove('e-error');
                        slot.style.display = 'none';
                    }
                }
            });
        }
        this.formState.errors = errors;
    }

    /**
     * @private
     * @returns {Record<string, any>} Returns the initial values.
     */
    private buildInitialValues(): Record<string, any> {
        const values: Record<string, any> = {};
        const allComponents: FormNode[] = this.collectAllComponents(this.processedSchemaCache.components as FormNode[]);
        const componentIds: Set<string> = new Set<string>();
        allComponents.forEach((comp: FormNode) => {
            if (comp.type === 'staticHtml') {
                componentIds.add(comp.id);
                return;
            }
            if (comp.type === 'dataGrid') {
                values[comp.id] = Array.isArray((comp as FormNode).dataSource)
                    ? (comp as FormNode).dataSource
                    : [];
            }
            if (comp.type === 'matrix') {
                // The matrix value is an answer map keyed by row name, seeded from
                // the component default and the per-row defaults.
                const matrixValues: Record<string, any> = {};
                if (comp.defaultValue && typeof comp.defaultValue === 'object' &&
                    !Array.isArray(comp.defaultValue)) {
                    const defaults: Record<string, any> = comp.defaultValue as Record<string, any>;
                    const defaultKeys: string[] = Object.keys(defaults);
                    for (let d: number = 0; d < defaultKeys.length; d++) {
                        const defaultKey: string = defaultKeys[d as number];
                        matrixValues[defaultKey as string] = defaults[defaultKey as string];
                    }
                }
                const matrixRows: MatrixRow[] = Array.isArray(comp.matrixRows) ? comp.matrixRows : [];
                matrixRows.forEach((row: MatrixRow) => {
                    if (matrixValues[row.name] === undefined && row.defaultValue !== undefined) {
                        matrixValues[row.name] = row.defaultValue;
                    }
                });
                values[comp.id] = matrixValues;
                componentIds.add(comp.id);
                return;
            }
            if (comp.defaultValue !== undefined) {
                values[comp.id] = comp.defaultValue;
            } else {
                switch (comp.type) {
                case 'checkbox':
                case 'switch':
                    values[comp.id] = false;
                    break;
                default:
                    break;
                }
            }
            componentIds.add(comp.id);
        });

        // Seed the values of every dynamic panel instance so that each
        // duplicate starts with its template's default value.
        this.dynamicPanelStates.forEach((state: DynamicPanelState) => {
            state.instances.forEach((instance: DynamicPanelInstance) => {
                instance.children.forEach((child: FormNode) => {
                    if (child.defaultValue !== undefined) {
                        values[child.id] = child.defaultValue;
                    } else if (child.type === 'checkbox' || child.type === 'switch') {
                        values[child.id] = false;
                    }
                    componentIds.add(child.id);
                });
            });
        });

        if (this.formState) {
            Object.keys(this.formState.values)
                .filter((key: string) => !componentIds.has(key))
                .forEach((key: string) => {
                    delete (this.formState).values[key as string];
                });
        }
        return values;
    }

    /**
     * @private
     * @returns {void}
     */
    private initExpressionEngine(): void {
        if (!this.processedSchemaCache.components || this.processedSchemaCache.components.length === 0) {
            return;
        }
        try {
            const engine: ExpressionEngine = this.expressionEngine as ExpressionEngine;
            const allComponents: FormNode[] = this.collectAllComponents(this.processedSchemaCache.components as FormNode[]);
            const graph: DependencyGraph = engine.buildDependencyGraph(allComponents as any);
            const cycles: string[][] = engine.detectCircularDependencies(graph);
            if (cycles.length > 0) {/**/}
            this.expressionDependencyGraph = graph;
            const computedFields: Set<string> = new Set<string>();
            allComponents.forEach((comp: FormNode) => {
                if (comp.expressionValue) { computedFields.add(comp.id); }
            });
            this.computedFieldNames = computedFields;
        } catch (error) {
            if (this.failure) {
                this.trigger('failure', {
                    error: error
                } as FailureEventArgs);
            }
        }
    }

    /**
     * @private
     * @param {string} fieldId - The field id whose tooltip instance to dispose.
     * @returns {void}
     */
    private disposeTooltipInstance(fieldId: string): void {
        const existingTooltip: Tooltip | null = this.tooltipRefs[fieldId as string] || null;
        if (existingTooltip) {
            try {
                existingTooltip.destroy();
            } catch (e) {
                this.trigger('failure', {
                    error: e
                } as FailureEventArgs);
            }
            this.renderedInstances = this.renderedInstances.filter((inst: any) => inst !== existingTooltip);
            this.tooltipRefs[fieldId as string] = null;
        }
    }

    private isValidationTooltipEnabled(): boolean {
        const settings: any = this.processedSchemaCache && this.processedSchemaCache.settings;
        return !!(settings && settings.validationMode === 'tooltip');
    }

    private getValidationTooltipTarget(inputElement: HTMLElement): HTMLElement {
        const fieldInput: Element | null = inputElement.closest('.field-input');
        const groupContainer: HTMLElement | null = fieldInput
            ? fieldInput.querySelector<HTMLElement>('.checkbox-group, .e-radio-group, .e-form-renderer-matrix')
            : null;
        return groupContainer || inputElement;
    }

    private updateValidationTooltip(fieldId: string, inputElement: HTMLElement, message: string): void {
        let tooltip: Tooltip | null = this.validationTooltipRefs[fieldId as string] || null;
        if (tooltip && tooltip.element !== inputElement) {
            this.disposeValidationTooltip(fieldId);
            tooltip = null;
        }
        if (tooltip) {
            tooltip.content = message;
            tooltip.dataBind();
            return;
        }
        const settings: any = this.processedSchemaCache.settings;
        const isRtl: boolean = !!this.enableRtl;
        const position: Tooltip['position'] = settings && settings.tooltipPosition
            ? settings.tooltipPosition
            : isRtl ? 'BottomRight' : 'BottomLeft';
        tooltip = new Tooltip({
            content: message,
            enableHtmlParse: false,
            enableRtl: isRtl,
            opensOn: 'Hover',
            position: position,
            tipPointerPosition: 'Start'
        });
        tooltip.appendTo(inputElement);
        this.validationTooltipRefs[fieldId as string] = tooltip;
    }

    private openValidationTooltip(fieldId: string): void {
        const tooltip: Tooltip | null = this.validationTooltipRefs[fieldId as string] || null;
        if (!tooltip) { return; }
        this.clearValidationTooltipTimeout(fieldId);
        tooltip.open();
        this.validationTooltipTimeouts[fieldId as string] = window.setTimeout((): void => {
            if (this.validationTooltipRefs[fieldId as string] === tooltip) {
                tooltip.close();
            }
            delete this.validationTooltipTimeouts[fieldId as string];
        }, 5000);
    }

    private clearValidationTooltipTimeout(fieldId: string): void {
        const timeoutId: number | undefined = this.validationTooltipTimeouts[fieldId as string];
        if (timeoutId !== undefined) {
            window.clearTimeout(timeoutId);
            delete this.validationTooltipTimeouts[fieldId as string];
        }
    }

    private disposeValidationTooltip(fieldId: string): void {
        this.clearValidationTooltipTimeout(fieldId);
        const tooltip: Tooltip | null = this.validationTooltipRefs[fieldId as string] || null;
        if (!tooltip) {
            delete this.validationTooltipRefs[fieldId as string];
            return;
        }
        try {
            tooltip.destroy();
        } catch (error) {
            this.trigger('failure', {
                error: error
            } as FailureEventArgs);
        } finally {
            if (this.validationTooltipRefs[fieldId as string] === tooltip) {
                delete this.validationTooltipRefs[fieldId as string];
            }
        }
    }

    private disposeAllValidationTooltips(): void {
        Object.keys(this.validationTooltipRefs).forEach((fieldId: string) => {
            this.disposeValidationTooltip(fieldId);
        });
        Object.keys(this.validationTooltipTimeouts).forEach((fieldId: string) => {
            this.clearValidationTooltipTimeout(fieldId);
        });
    }

    private disposeValidationTooltipsOutside(preservedNodes: HTMLElement[]): void {
        Object.keys(this.validationTooltipRefs).forEach((fieldId: string) => {
            const tooltip: Tooltip | null = this.validationTooltipRefs[fieldId as string] || null;
            const target: HTMLElement | null = tooltip ? tooltip.element : null;
            const isPreserved: boolean = !!target &&
                preservedNodes.some((node: HTMLElement) => node === target || node.contains(target));
            if (!isPreserved) {
                this.disposeValidationTooltip(fieldId);
            }
        });
    }

    private disposeValidationTooltipsIn(rootNode: HTMLElement): void {
        Object.keys(this.validationTooltipRefs).forEach((fieldId: string) => {
            const tooltip: Tooltip | null = this.validationTooltipRefs[fieldId as string] || null;
            const target: HTMLElement | null = tooltip ? tooltip.element : null;
            if (target && (target === rootNode || rootNode.contains(target))) {
                this.disposeValidationTooltip(fieldId);
            }
        });
    }

    private renderField(component: FormNode): HTMLElement | null {
        const formState: { values: Record<string, any>; errors: Record<string, string> } = this.formState;
        const formValues: Record<string, any> = formState ? formState.values : {};

        if (['panel', 'table', 'tabs', 'card', 'page', 'message', 'staticHtml'].indexOf(component.type) !== -1) {
            return null;
        }

        // The children of a dynamic panel are ordinary fields of the form.
        // Their conditions and expressions were rewritten when the copies were
        // made, so they resolve against the values of their own instance.

        const conditionalReadOnly: boolean = ConditionalRuleEngine.isFieldReadOnly(component.conditions, formValues);
        const conditionalDisabled: boolean = ConditionalRuleEngine.isFieldDisabled(component.conditions, formValues);
        const conditionalRequired: boolean = ConditionalRuleEngine.isFieldRequired(component.conditions, formValues);
        const conditionalValue: any = ConditionalRuleEngine.getConditionalValue(component.conditions, formValues);

        const computedReadOnly: boolean = !!component.readOnly || conditionalReadOnly;
        const computedDisabled: boolean = !!component.disabled || conditionalDisabled;
        const computedRequired: boolean = !!component.required || conditionalRequired;

        let minMaxConstraints: MinMaxConstraints = MinMaxRuleEngine.getConstraints(
            (component as FormNode).minMaxRange as any,
            formValues as any,
            component.type as any
        ) as MinMaxConstraints;
        if (component.type === 'dateTime') {
            const dateConstraints: MinMaxConstraints = MinMaxRuleEngine.getConstraints(
                (component as FormNode).minMaxRange as any,
                formValues as any,
                'date'
            ) as MinMaxConstraints;
            const timeConstraints: MinMaxConstraints = MinMaxRuleEngine.getConstraints(
                (component as FormNode).minMaxTimeRange as any,
                formValues as any,
                'time'
            ) as MinMaxConstraints;
            minMaxConstraints = {
                minValue: undefined,
                maxValue: undefined,
                minDate: dateConstraints.minDate,
                maxDate: dateConstraints.maxDate,
                minTime: timeConstraints.minTime,
                maxTime: timeConstraints.maxTime
            };
        }

        const labelPos: string = component.labelPosition || 'top';
        const labelWidth: string = component.labelWidth || 'auto';
        const showLabel: boolean = !component.hideLabel && !!component.label &&
            ['checkbox', 'button', 'staticHtml'].indexOf(component.type) === -1;

        const shouldShowError: boolean = !!(formState && formState.errors[component.id]);
        const isRequiredError: boolean = shouldShowError && !!(formState && formState.errors[component.id].indexOf('required') !== -1);
        const hasError: boolean = shouldShowError && !(isRequiredError && !computedRequired);

        const conditionIsActive: boolean = conditionalValue !== undefined;
        const wasConditionActive: boolean = this.conditionalValueApplied[component.id] || false;
        if (formState) {
            if (conditionIsActive && !wasConditionActive) {
                formState.values[component.id] = conditionalValue;
                this.conditionalValueApplied[component.id] = true;
            } else if (!conditionIsActive && wasConditionActive) {
                this.conditionalValueApplied[component.id] = false;
            }
        }

        const formGroup: HTMLDivElement = createElement('div', {
            className: 'form-group',
            attrs: { 'data-field-id': component.id, 'data-fr-field': component.id }
        }) as HTMLDivElement;
        const fieldWrapper: HTMLDivElement = createElement('div', {
            className: `field-wrapper label-${labelPos.toLowerCase()}`
        }) as HTMLDivElement;

        if (showLabel) {
            const labelEl: HTMLLabelElement = createElement('label', {
                className: 'field-label'
            }) as HTMLLabelElement;
            if (inputTargetTypes.indexOf(component.type) !== -1 || component.type === 'textarea') {
                labelEl.setAttribute('for', !isNullOrUndefined(this.element.id) ? this.element.id + '-' + component.name : component.name);
            }
            (labelEl as HTMLElement).style.width = labelPos.toLowerCase() === 'left' ? `${labelWidth}%` : 'auto';
            const span: HTMLSpanElement = createElement('span') as HTMLSpanElement;
            span.textContent = component.label;
            labelEl.appendChild(span);
            if (computedRequired) {
                const asterisk: HTMLSpanElement = createElement('span', { className: 'required-asterisk' }) as HTMLSpanElement;
                asterisk.textContent = '*';
                labelEl.appendChild(asterisk);
            }
            this.disposeTooltipInstance(component.id);
            if (component.tooltip) {
                const tooltipHost: HTMLSpanElement = createElement('span', {
                    className: 'e-msg-icon e-icons e-circle-info tooltip-icon',
                    attrs: {
                        'aria-label': component.tooltip,
                        title: component.tooltip,
                        tabindex: '0',
                        role: 'button',
                        'aria-haspopup': 'true'
                    }
                }) as HTMLSpanElement;
                (tooltipHost as HTMLElement).style.cursor = 'pointer';
                (tooltipHost as HTMLElement).style.display = 'flex';
                (tooltipHost as HTMLElement).style.alignItems = 'center';
                (tooltipHost as HTMLElement).style.justifyContent = 'center';
                (tooltipHost as HTMLElement).style.flexShrink = '0';
                labelEl.appendChild(tooltipHost);
                const tooltip: Tooltip = new Tooltip({ content: component.tooltip, enableRtl: this.enableRtl });
                tooltip.appendTo(tooltipHost);
                this.tooltipRefs[component.id] = tooltip;
                this.renderedInstances.push(tooltip);
            }
            fieldWrapper.appendChild(labelEl);
        }

        const fieldInput: HTMLDivElement = createElement('div', {
            className: 'field-input'
        }) as HTMLDivElement;

        const isIndexedRef: boolean = (component.type === 'radio' || component.type === 'checkboxGroup') && Array.isArray(component.options);
        const setInputRef: any = isIndexedRef
            ? (el: any, idx?: number) => {
                if (el && typeof idx === 'number') { this.inputRefs[`${component.name}_${idx}`] = el; }
            }
            : (el: any) => {
                if (el) { this.inputRefs[component.name] = el; }
            };

        const mergedComponent: FormNode = {
            ...component,
            readOnly: computedReadOnly,
            disabled: computedDisabled,
            required: computedRequired,
            ...(minMaxConstraints.minValue !== undefined && { minValue: minMaxConstraints.minValue as number }),
            ...(minMaxConstraints.maxValue !== undefined && { maxValue: minMaxConstraints.maxValue as number }),
            ...(minMaxConstraints.minDate !== undefined && { minDate: minMaxConstraints.minDate }),
            ...(minMaxConstraints.maxDate !== undefined && { maxDate: minMaxConstraints.maxDate }),
            ...(minMaxConstraints.minTime !== undefined && { minTime: minMaxConstraints.minTime }),
            ...(minMaxConstraints.maxTime !== undefined && { maxTime: minMaxConstraints.maxTime })
        } as FormNode;

        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const onChangeHandler: any = (value: any): void => {
            if (component.type !== 'staticHtml') {
                if (component.type === 'signature') {
                    const ref: Signature = this.inputRefs[value as string];
                    value = ref.getSignature();
                }
                if (component.type === 'imageEditor') {
                    const ref: ImageEditor = this.inputRefs[value as string];
                    const imageData: any = ref.getImageData();
                    const canvas: HTMLCanvasElement = document.createElement('canvas');
                    canvas.width = imageData.width;
                    canvas.height = imageData.height;
                    const context: CanvasRenderingContext2D | null = canvas.getContext('2d');
                    if (context) { context.putImageData(imageData, 0, 0); }
                    value = canvas.toDataURL();
                }
                if (component.type === 'radio' || component.type === 'checkboxGroup') {
                    // Keep the hidden group input in sync for validation.
                    const groupInput: HTMLInputElement | undefined = this.groupInputs[component.id];
                    if (groupInput) {
                        if (component.type === 'checkboxGroup') {
                            groupInput.checked = Array.isArray(value) && value.length > 0;
                            groupInput.value = Array.isArray(value) ? value.join(',') : '';
                        } else {
                            groupInput.value = value === null || value === undefined ? '' : String(value);
                        }
                    }
                }
                if (component.type === 'matrix') {
                    const inputElement: HTMLInputElement =
                        this.validator.getInputElement(component.id) as HTMLInputElement;
                    if (inputElement) {
                        inputElement.value = JSON.stringify(value || {});
                    }
                }
                value = formatDateValues(component as any, value);
                if (this.formState && formState) {
                    this.formState.values[component.id] = value;
                    formState.values[component.id] = value;
                }
                // Keep the owning dynamic panel's collection in sync when one of
                // its instance children changes.
                this.syncOwningDynamicPanelValue(component);
                this.trigger('change', { fieldName: component.name, label: component.label || component.id, value, dataModel: this.getDataModelByName()} as ChangeEventArgs);
                this.afterValueChange(component.id);
            }
        };

        const targetTag: string = inputTargetTypes.indexOf(component.type) !== -1
            ? 'input' : component.type === 'textarea' ? 'textarea' : 'div';
        const target: HTMLElement = createElement(targetTag, {
            attrs: { 'aria-label': `${component.label} ${component.type}` }
        }) as HTMLElement;
        if (component.type === 'radio' || component.type === 'checkboxGroup' || component.type === 'matrix') {
            const inputEl: HTMLInputElement = createElement('input') as HTMLInputElement;
            inputEl.id = !isNullOrUndefined(this.element.id)
                ? this.element.id + '-' + component.name
                : component.name;
            inputEl.setAttribute('name', component.id);
            inputEl.style.display = 'none';
            inputEl.setAttribute('aria-hidden', 'true');
            inputEl.setAttribute('data-form-renderer-validation-input', component.type);

            if (component.type === 'checkboxGroup') {
                inputEl.setAttribute('type', 'checkbox');
            }

            if (component.type === 'matrix') {
                const matrixValue: any = this.formState && this.formState.values
                    ? this.formState.values[component.id]
                    : undefined;
                inputEl.value = JSON.stringify(
                    matrixValue && typeof matrixValue === 'object' ? matrixValue : {}
                );
            }

            target.appendChild(inputEl);

            if (component.type === 'radio' || component.type === 'checkboxGroup') {
                this.groupInputs[component.id] = inputEl;
            }
        }
        else {
            target.id = !isNullOrUndefined(this.element.id) ? this.element.id + '-' + component.name : component.name;
            target.setAttribute('name', component.id);
        }

        fieldInput.appendChild(target);

        let skipDefault: boolean = false;
        const resolvedWidget: ResolvedCustomWidget | null = resolveCustomWidget(
            component,
            this.customWidgetSettings
        );
        if (resolvedWidget) {
            let compiled: any = null;
            try {
                compiled = this.getTemplateFunction(resolvedWidget.entry.template as any);
            } catch (e) {
                if (this.failure) {
                    this.trigger('failure', { error: e } as FailureEventArgs);
                }
                compiled = null;
            }
            if (compiled) {
                try {
                    if (target.parentNode) {
                        target.parentNode.removeChild(target);
                    }
                    const swappedComponent: FormNode = Object.assign({}, component, {
                        id: component.name,
                        name: component.id,
                        type: inferTypeFromWidget(component.type),
                        widget: component.type
                    });
                    const renderedOut: any = compiled({
                        fieldData: swappedComponent,
                        value: formState ? formState.values[component.id] : undefined
                    },
                                                      this,
                                                      'customWidgetTemplate' + component.id,
                                                      (this.element.id || 'form-renderer') + 'customWidgetTemplate',
                                                      this.isStringTemplate,
                                                      undefined,
                                                      fieldInput,
                                                      this.root
                    );
                    let outList: any[];
                    if (renderedOut == null) {
                        outList = [];
                    } else if (Array.isArray(renderedOut)) {
                        outList = renderedOut;
                    } else if (typeof renderedOut === 'string') {
                        outList = [renderedOut];
                    } else if (typeof renderedOut === 'object'
                        && !(renderedOut as any).nodeType
                        && typeof (renderedOut as any).length === 'number'
                        && typeof (renderedOut as any).item === 'function') {
                        const snapshot: any[] = [];
                        const list: any = renderedOut;
                        for (let i: number = 0; i < list.length; i++) {
                            snapshot.push(list[i as number]);
                        }
                        outList = snapshot;
                    } else {
                        outList = [renderedOut];
                    }
                    for (const node of outList) {
                        if (node && typeof node === 'object' && (node as any).nodeType) {
                            fieldInput.appendChild(node as Node);
                        } else if (typeof node === 'string') {
                            const markup: string = this.sanitizeTemplateValue(node);
                            const span: HTMLElement = createElement('span');
                            span.innerHTML = markup;
                            while (span.firstChild) {
                                fieldInput.appendChild(span.firstChild);
                            }
                        } else if (node && typeof node === 'object') {
                            throw new Error(
                                'Custom widget template for "' + component.name + '" returned a ' +
                                'framework object that the vanilla renderer cannot insert. Use the ' +
                                'React/Angular/Vue wrapper (registered templates / portals) for ' +
                                'JSX or platform templates.'
                            );
                        }
                    }
                    setInputRef(fieldInput);
                    skipDefault = true;
                } catch (renderErr) {
                    if (this.failure) {
                        this.trigger('failure', { error: renderErr } as FailureEventArgs);
                    }
                    skipDefault = false;
                }
            }
        }

        if (!skipDefault) {
            const currentValue: any = formState ? formState.values[component.id] : undefined;
            // The extra input of a group starts from the value the group
            // already holds, so a pre-filled group is valid from the start.
            if (component.type === 'radio' || component.type === 'checkboxGroup') {
                const groupInput: HTMLInputElement | undefined = this.groupInputs[component.id];
                if (groupInput) {
                    if (component.type === 'checkboxGroup') {
                        groupInput.checked = Array.isArray(currentValue) && currentValue.length > 0;
                        groupInput.value = Array.isArray(currentValue) ? currentValue.join(',') : '';
                    } else {
                        groupInput.value = currentValue === null || currentValue === undefined ? '' : String(currentValue);
                    }
                }
            }
            const instance: any = renderFormField({
                component: mergedComponent,
                value: currentValue,
                onChange: onChangeHandler,
                formState: formState,
                settings: this.processedSchemaCache.settings,
                ref: setInputRef,
                onBlur: () => {
                    if (formState && component.type !== 'staticHtml') {
                        if (this.validator) {
                            try {
                                this.beforeValidate(component.id);
                                (this.validator as any).validate(component.id);
                            } catch (e) { /* swallow */ }
                            this.syncFormStateErrors();
                            if (this.isValidationTooltipEnabled() && !this.formState.errors[component.id]) {
                                this.disposeValidationTooltip(component.id);
                            }
                        }
                    }
                },
                hasError: hasError,
                locale: this.locale,
                components: this.collectAllComponents(this.processedSchemaCache.components as FormNode[]),
                enableRtl: this.enableRtl,
                target: target,
                l10n: this.l10n
            });
            if (Array.isArray(instance)) {
                instance.forEach((entry: any) => {
                    if (entry && typeof entry.destroy === 'function') {
                        this.renderedInstances.push(entry);
                    } else if (entry instanceof HTMLElement) {
                        for (const key of Object.keys(this.inputRefs)) {
                            const inst: any = this.inputRefs[key as string];
                            const hostEl: HTMLElement | undefined =
                                inst && (inst.element || inst.target || (inst.hostElement && inst.hostElement()));
                            if (hostEl && (hostEl === entry || entry.contains(hostEl))) {
                                this.renderedInstances.push(inst);
                            }
                        }
                    }
                });
            } else if (instance) {
                if (typeof instance.destroy === 'function') {
                    this.renderedInstances.push(instance);
                } else if (instance instanceof HTMLElement) {
                    for (const key of Object.keys(this.inputRefs)) {
                        const inst: any = this.inputRefs[key as string];
                        const hostEl: HTMLElement | undefined =
                            inst && (inst.element || inst.target || (inst.hostElement && inst.hostElement()));
                        if (hostEl && (hostEl === instance || instance.contains(hostEl))) {
                            this.renderedInstances.push(inst);
                        }
                    }
                }
            }
        }

        const errorSlot: HTMLDivElement = createElement('div', {
            id: 'error-' + (component.id || component.name || component.label),
            className: 'e-error-message',
            attrs: { role: 'alert', 'aria-live': 'assertive' }
        }) as HTMLDivElement;
        errorSlot.style.display = 'none';
        if (hasError && formState && formState.errors[component.id]) {
            if (this.isValidationTooltipEnabled()) {
                const namedInputs: NodeListOf<HTMLElement> = fieldInput.querySelectorAll('[name]') as NodeListOf<HTMLElement>;
                for (let i: number = 0; i < namedInputs.length; i++) {
                    if (namedInputs[i as number].getAttribute('name') === component.id) {
                        this.updateValidationTooltip(
                            component.id,
                            this.getValidationTooltipTarget(namedInputs[i as number]),
                            formState.errors[component.id]
                        );
                        break;
                    }
                }
            } else {
                errorSlot.textContent = formState.errors[component.id];
                errorSlot.classList.add('e-error');
                errorSlot.style.display = 'block';
            }
        }
        if (this.processedSchemaCache.settings &&
            this.processedSchemaCache.settings.validationMode !== 'tooltip' &&
            this.processedSchemaCache.settings.descriptionPosition === 'top') {
            fieldInput.insertBefore(errorSlot, fieldInput.firstChild);
        } else {
            fieldInput.appendChild(errorSlot);
        }
        fieldWrapper.appendChild(fieldInput);
        formGroup.appendChild(fieldWrapper);

        if (component.description) {
            const desc: HTMLDivElement = createElement('div', {
                className: 'field-description',
                attrs: { 'aria-describedby': `description-${component.label}` }
            }) as HTMLDivElement;
            desc.textContent = component.description;
            formGroup.appendChild(desc);
        }
        return formGroup;
    }

    /**
     * @private
     * @param {HTMLElement} root - The preserved subtree to synchronize.
     * @returns {void}
     */
    private restorePreservedValidationInputs(root: HTMLElement): void {
        const hiddenInputs: NodeListOf<HTMLInputElement> = root.querySelectorAll(
            'input[aria-hidden="true"][data-form-renderer-validation-input][name]'
        ) as NodeListOf<HTMLInputElement>;
        hiddenInputs.forEach((input: HTMLInputElement): void => {
            const componentId: string = input.getAttribute('name') || '';
            const inputType: string | null = input.getAttribute('data-form-renderer-validation-input');
            if (!componentId || !inputType) { return; }
            const value: any = this.formState && this.formState.values
                ? this.formState.values[componentId as string]
                : undefined;
            if (inputType === 'matrix') {
                input.value = JSON.stringify(value && typeof value === 'object' ? value : {});
            } else if (inputType === 'checkboxGroup') {
                this.groupInputs[componentId as string] = input;
                input.checked = Array.isArray(value) && value.length > 0;
                input.value = Array.isArray(value) ? value.join(',') : '';
            } else if (inputType === 'radio') {
                this.groupInputs[componentId as string] = input;
                input.value = value === null || value === undefined ? '' : String(value);
            }
        });
    }

    private renderComponent(component: FormNode): HTMLElement | null {
        const formState: { values: Record<string, any>; errors: Record<string, string> } = this.formState;
        const formValues: Record<string, any> = formState ? formState.values : {};
        const isVisible: boolean = component.visible === false
            ? false
            : ConditionalRuleEngine.isFieldVisible(component.conditions, formValues);
        const isHidden: boolean = ConditionalRuleEngine.isFieldHidden(component.conditions, formValues);
        if (!isVisible || isHidden) {
            // A copy of a panel child keeps its value while it is hidden, so
            // the value comes back when the child is shown again. The child is
            // left out of the submitted collection, so the hidden value never
            // reaches the consumer.
            const isPanelCopy: boolean = !!(component as any).__panelId;
            if (!isPanelCopy && formState &&
                formState.values[component.id] !== undefined && formState.values[component.id] !== null) {
                formState.values[component.id] = null;
            }
            return null;
        }

        if (FormRenderer.PRESERVABLE_TYPES.has(component.type) && this.preservedFields.has(component.id)) {
            const preservedNode: HTMLElement | undefined = this.preservedFields.get(component.id);
            if (preservedNode) {
                this.preservedFields.delete(component.id);
                this.restorePreservedValidationInputs(preservedNode);
                return preservedNode;
            }
        }

        switch (component.type) {
        case 'dynamicPanel': {
            return this.renderDynamicPanel(component);
        }
        case 'panel': {
            const fieldset: HTMLFieldSetElement = createElement('fieldset', {
                className: `form-panel-renderer ${component.cssClass || ''}`
            }) as HTMLFieldSetElement;
            ((fieldset as HTMLElement).style as any).minInlineSize = 'unset';
            if (component.label && !component.hideLabel) {
                const legend: HTMLLegendElement = createElement('legend', {
                    className: !component.hideBorders ? 'panel-legend' : ''
                }) as HTMLLegendElement;
                legend.textContent = component.label;
                fieldset.appendChild(legend);
            }
            const content: HTMLDivElement = createElement('div', { className: 'panel-content' }) as HTMLDivElement;
            (component.children || []).forEach((child: FormNode) => {
                const rendered: HTMLElement | null = this.renderComponent(child);
                if (rendered) { content.appendChild(rendered); }
            });
            fieldset.appendChild(content);
            return fieldset;
        }

        case 'table': {
            const tableRows: number = component.rows || (component.tableCells ? component.tableCells.length : 2);
            const tableCols: number = component.columns || (component.tableCells && component.tableCells[0]
                ? component.tableCells[0].length : 2);
            const defaultColSpan: number = Math.floor(12 / tableCols);
            const columnWidthsProp: any = (component as any).columnWidths;
            const splittedWidths: number[] = columnWidthsProp ? splitWidths(columnWidthsProp.widths) : [];

            const tableDiv: HTMLDivElement = createElement('div', {
                className: `form-table-renderer ${component.hideBorders ? '' : 'table-border'} ${component.cssClass || ''}`,
                attrs: { role: 'group', 'aria-label': component.label || 'Table Layout' }
            }) as HTMLDivElement;

            for (let rowIndex: number = 0; rowIndex < tableRows; rowIndex++) {
                const rowDiv: HTMLDivElement = createElement('div', { className: 'e-form-table-row' }) as HTMLDivElement;
                if (component.hideBorders) {
                    (rowDiv as HTMLElement).style.display = 'flex';
                    (rowDiv as HTMLElement).style.gap = '1.5rem';
                }
                for (let colIndex: number = 0; colIndex < tableCols; colIndex++) {
                    const cellComponents: FormNode[] = (component.tableCells && component.tableCells[rowIndex as number] &&
                        component.tableCells[rowIndex as number][colIndex as number]) || [];
                    const cellSpan: number = defaultColSpan;
                    const colWidthValue: number = splittedWidths[colIndex as number];
                    const isSingleColumn: boolean = tableCols === 1;
                    const cellStyle: any = isSingleColumn ? { width: '100%' } : (colWidthValue ? { width: `${colWidthValue}%` } : {});
                    const allNullWidths: boolean = !columnWidthsProp || (Array.isArray(columnWidthsProp.widths)
                        && columnWidthsProp.widths.every((w: any) => w === null));
                    const isFirstRow: boolean = rowIndex === 0;
                    const cellDiv: HTMLDivElement = createElement('div', {
                        className: `e-form-table-cell ${colWidthValue ? '' : allNullWidths ? `e-fb-col-${cellSpan}` : ''}`
                    }) as HTMLDivElement;
                    if (component.hideBorders) {
                        Object.assign((cellDiv as HTMLElement).style, cellStyle, { padding: isFirstRow ? '0' : '12px 0 0 0' });
                    } else {
                        Object.assign((cellDiv as HTMLElement).style, cellStyle);
                    }
                    cellComponents.forEach((comp: FormNode) => {
                        const rendered: HTMLElement | null = this.renderComponent(comp);
                        if (rendered) { cellDiv.appendChild(rendered); }
                    });
                    rowDiv.appendChild(cellDiv);
                }
                tableDiv.appendChild(rowDiv);
            }
            return tableDiv;
        }

        case 'tabs': {
            const tabsDiv: HTMLDivElement = createElement('div', {
                className: `form-tabs-renderer ${component.cssClass || ''}`
            }) as HTMLDivElement;
            const tabHost: HTMLDivElement = createElement('div', {
                className: 'e-tab'
            }) as HTMLDivElement;
            tabHost.id = component.id;
            const tabHeader: HTMLDivElement = createElement('div', {
                className: 'e-tab-header'
            }) as HTMLDivElement;
            const tabContent: HTMLDivElement = createElement('div', {
                className: 'e-content'
            }) as HTMLDivElement;
            tabHost.appendChild(tabHeader);
            tabHost.appendChild(tabContent);
            tabsDiv.appendChild(tabHost);

            (component.tabItems || []).forEach((tab: { header: string; content?: FormNode[] | undefined }) => {
                const headerItem: HTMLDivElement = createElement('div') as HTMLDivElement;
                headerItem.textContent = tab.header;
                tabHeader.appendChild(headerItem);

                const contentItem: HTMLDivElement = createElement('div') as HTMLDivElement;
                const contentDiv: HTMLDivElement = createElement('div', { className: 'tab-content-renderer' }) as HTMLDivElement;
                (tab.content || []).forEach((comp: FormNode) => {
                    const rendered: HTMLElement | null = this.renderComponent(comp);
                    if (rendered) { contentDiv.appendChild(rendered); }
                });
                contentItem.appendChild(contentDiv);
                tabContent.appendChild(contentItem);
            });

            const tab: Tab = new Tab({
                enableRtl: this.enableRtl,
                cssClass: component.cssClass,
                enablePersistence: true,
                animation: { previous: { effect: 'None' }, next: { effect: 'None' } },
                selected: (args: any) => {
                    if (typeof window === 'undefined') { return null; }
                    try {
                        window.localStorage.setItem(
                            'tab' + component.id,
                            JSON.stringify({
                                selectedItem: args.selectedIndex
                            })
                        );
                    } catch {
                        // ignore
                    }
                }
            });
            tab.appendTo(tabHost);
            this.renderedInstances.push(tab);
            return tabsDiv;
        }

        case 'card': {
            const fieldset: HTMLFieldSetElement = createElement('fieldset', {
                className: `e-card form-card-renderer ${component.cssClass || ''}`
            }) as HTMLFieldSetElement;
            ((fieldset as HTMLElement).style as any).minInlineSize = 'unset';
            (fieldset as HTMLElement).style.padding = '0';
            const header: HTMLDivElement = createElement('div', { className: 'e-card-header' }) as HTMLDivElement;
            const caption: HTMLDivElement = createElement('div', { className: 'e-card-header-caption' }) as HTMLDivElement;
            const title: HTMLDivElement = createElement('div', { className: 'e-card-title' }) as HTMLDivElement;
            title.textContent = (component as FormNode).cardTitle || component.label || 'Card Title';
            caption.appendChild(title);
            if ((component as FormNode).cardSubtitle) {
                const sub: HTMLDivElement = createElement('div', { className: 'e-card-sub-title' }) as HTMLDivElement;
                sub.textContent = (component as FormNode).cardSubtitle as string;
                caption.appendChild(sub);
            }
            header.appendChild(caption);
            fieldset.appendChild(header);
            const content: HTMLDivElement = createElement('div', { className: 'e-card-content card-content' }) as HTMLDivElement;
            (component.children || []).forEach((child: FormNode) => {
                const rendered: HTMLElement | null = this.renderComponent(child);
                if (rendered) { content.appendChild(rendered); }
            });
            fieldset.appendChild(content);
            return fieldset;
        }

        case 'staticHtml': {
            const renderer: StaticHtmlRenderer = new StaticHtmlRenderer({
                content: component.defaultValue as string || '<p>HTML content</p>',
                id: component.id,
                enableHtmlSanitizer: component.enableHtmlSanitizer
            });
            const el: HTMLElement = renderer.render();
            this.renderedInstances.push(renderer);
            return el;
        }

        case 'message': {
            const wrapper: HTMLDivElement = createElement('div', { className: 'form-group' }) as HTMLDivElement;
            const target: HTMLElement = createElement('div') as HTMLElement;
            target.id = component.name;
            target.setAttribute('name', component.id);
            wrapper.appendChild(target);
            const instance: any = renderFormField({
                component: component,
                locale: this.locale,
                value: undefined,
                onChange: () => { /* no-op */ },
                enableRtl: this.enableRtl,
                target: target,
                ref: (el: any, idx?: number) => {
                    if (idx !== undefined) { this.inputRefs[`${component.name}_${idx}`] = el; }
                    else { this.inputRefs[component.name] = el; }
                }
            });
            if (Array.isArray(instance)) {
                instance.forEach((entry: any) => {
                    if (entry) { this.renderedInstances.push(entry); }
                });
            } else if (instance) {
                this.renderedInstances.push(instance);
            }
            return wrapper;
        }

        case 'button': {
            if (resolveCustomWidget(component, this.customWidgetSettings)) {
                return this.renderField(component);
            }
            const buttonlDisabled: boolean = ConditionalRuleEngine.isFieldDisabled(component.conditions, formValues);
            const buttonComputed: boolean = !!component.disabled || buttonlDisabled;
            const wrapper: HTMLDivElement = createElement('div', { className: 'form-group' }) as HTMLDivElement;
            const target: HTMLElement = createElement('div') as HTMLDivElement;
            target.id = component.name;
            target.setAttribute('name', component.id);
            wrapper.appendChild(target);
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            const handleButtonClick: any = (event: any): void => {
                if (this.buttonClick) {
                    const label: string = component.buttonsGroups
                        ? (event.target && event.target.ej2_instances ? event.target.ej2_instances[0].content : '')
                        : component.label || '';
                    this.trigger('buttonClick', { fieldName: component.name, label: label, event: event } as ButtonClickEventArgs);
                }
                const button: HTMLButtonElement = event.target as HTMLButtonElement;
                if (button.type && button.type === 'reset') {
                    this.resetFormFields();
                }
            };
            const instance: any = renderFormField({
                component: { ...component, disabled: buttonComputed } as FormNode,
                value: undefined,
                onChange: () => { /* no-op */ },
                locale: this.locale,
                onClick: handleButtonClick,
                ref: (el: any, idx?: number) => {
                    if (idx !== undefined) { this.inputRefs[`${component.name}_${idx}`] = el; }
                    else { this.inputRefs[component.name] = el; }
                },
                enableRtl: this.enableRtl,
                target: target
            });
            if (Array.isArray(instance)) {
                instance.forEach((entry: any) => {
                    if (entry) { this.renderedInstances.push(entry); }
                });
            } else if (instance) {
                this.renderedInstances.push(instance);
            }
            return wrapper;
        }

        case 'splitButton': {
            if (resolveCustomWidget(component, this.customWidgetSettings)) {
                return this.renderField(component);
            }
            const splitButtonDisabled: boolean = ConditionalRuleEngine.isFieldDisabled(component.conditions, formValues);
            const computedDisabled: boolean = !!component.disabled || splitButtonDisabled;
            const wrapper: HTMLDivElement = createElement('div', { className: 'form-group' }) as HTMLDivElement;
            const target: HTMLElement = createElement('div') as HTMLDivElement;
            target.id = component.name;
            target.setAttribute('name', component.id);
            wrapper.appendChild(target);
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            const handleSplitButtonEvent: any = (event: any): void => {
                if (this.buttonClick) {
                    this.trigger('buttonClick', { fieldName: component.name, label: component.label || '', event: event } as ButtonClickEventArgs);
                }
            };
            const instance: any = renderFormField({
                component: { ...component, disabled: computedDisabled } as FormNode,
                value: undefined,
                locale: this.locale,
                onChange: () => { /* on change */ },
                onClick: handleSplitButtonEvent,
                ref: (el: any) => { if (el) { this.inputRefs[component.name] = el; } },
                enableRtl: this.enableRtl,
                target: target
            });
            if (Array.isArray(instance)) {
                instance.forEach((entry: any) => {
                    if (entry) { this.renderedInstances.push(entry); }
                });
            } else if (instance) {
                this.renderedInstances.push(instance);
            }
            return wrapper;
        }

        default:
            return this.renderField(component);
        }
    }

    /**
     * Renders a dynamic panel — a repeatable group of fields with "Add new" and
     * "Remove" controls.
     *
     * Every instance of the template group is namespaced with a unique DOM
     * suffix so that each copy has its own validator rules, error slot,
     * condition evaluation and expression evaluation.
     *
     * @private
     * @param {FormNode} component - The dynamic panel component.
     * @returns {HTMLElement} The rendered dynamic panel.
     */
    private renderDynamicPanel(component: FormNode): HTMLElement {
        const state: DynamicPanelState = this.dynamicPanelStates.get(component.id) || createPanelState(component);
        this.dynamicPanelStates.set(component.id, state);

        const wrapper: HTMLDivElement = createElement('div', {
            className: `e-card form-card-renderer e-form-dynamic-panel ${component.cssClass || ''}`.trim(),
            attrs: { 'data-dynamic-panel-id': component.id, role: 'group', 'aria-label': component.label || 'Dynamic Panel' }
        }) as HTMLDivElement;

        if (!component.hideLabel && component.label) {
            const header: HTMLDivElement = createElement('div', {
                className: 'e-card-header'
            }) as HTMLDivElement;
            const caption: HTMLDivElement = createElement('div', {
                className: 'e-card-header-caption'
            }) as HTMLDivElement;
            const title: HTMLDivElement = createElement('div', {
                className: 'e-card-title'
            }) as HTMLDivElement;
            title.textContent = component.label || 'Dynamic Panel';
            caption.appendChild(title);
            if ((component as FormNode).cardSubtitle) {
                const subtitle: HTMLDivElement = createElement('div', {
                    className: 'e-card-sub-title'
                }) as HTMLDivElement;
                subtitle.textContent = String((component as FormNode).cardSubtitle);
                caption.appendChild(subtitle);
            }
            header.appendChild(caption);
            wrapper.appendChild(header);
        }

        const instancesHost: HTMLDivElement = createElement('div', {
            className: 'e-card-content card-content dynamic-panel-instances'
        }) as HTMLDivElement;

        // The children of the panel are the copies of the template, one group
        // per instance. They are grouped by the index of their instance, so
        // that every instance is rendered as a unit.
        const groups: DynamicPanelInstance[] = state.instances;
        const startIndex: number = state.allowPaging
            ? Math.max(0, (state.currentPage - 1) * state.pageSize)
            : 0;
        if (state.viewType === 'tab') {
            const tabHost: HTMLDivElement = createElement('div', {
                className: 'dynamic-panel-tabs'
            }) as HTMLDivElement;
            const items: any[] = groups.map((group: DynamicPanelInstance) => ({
                header: { text: this.resolveDynamicPanelTabTitle(state, group) },
                content: this.renderDynamicPanelInstance(component, state, group)
            }));
            instancesHost.appendChild(tabHost);
            wrapper.appendChild(instancesHost);

            const selectedIndex: number = Math.min(
                Math.max(state.selectedTabIndex || 0, 0),
                Math.max(groups.length - 1, 0)
            );
            const tab: Tab = new Tab({
                enableRtl: this.enableRtl,
                selectedItem: selectedIndex,
                loadOn: 'Init',
                items: items,
                animation: {
                    previous: { effect: 'None' },
                    next: { effect: 'None' }
                },
                selected: (args: any): void => {
                    state.selectedTabIndex = args && typeof args.selectedIndex === 'number'
                        ? args.selectedIndex
                        : 0;
                }
            });
            tab.appendTo(tabHost);
            if (selectedIndex > 0 && selectedIndex < groups.length) {
                tab.select(selectedIndex);
                window.setTimeout((): void => {
                    if (tab.element && tab.element.isConnected) {
                        tab.select(selectedIndex);
                    }
                }, 0);
            }
            this.dynamicPanelTabs.set(component.id, tab);
            this.renderedInstances.push(tab);
            this.captureDynamicPanelTabHeaders(component.id, tabHost);
            this.updateDynamicPanelTabTitles(component.id, state);
        } else {
            groups.forEach((group: DynamicPanelInstance, position: number) => {
                const isOnCurrentPage: boolean = state.viewType !== 'page' ||
                    (position >= startIndex && position < startIndex + state.pageSize);
                const rendered: HTMLElement = this.renderDynamicPanelInstance(component, state, group);
                if (!isOnCurrentPage) {
                    rendered.style.display = 'none';
                    rendered.setAttribute('aria-hidden', 'true');
                }
                instancesHost.appendChild(rendered);
            });
            wrapper.appendChild(instancesHost);
        }

        if (state.showAddButton || state.viewType === 'page') {
            const actions: HTMLDivElement = createElement('div', {
                className: 'e-card-footer dynamic-panel-actions'
            }) as HTMLDivElement;

            if (state.showAddButton) {
                const addButton: HTMLButtonElement = createElement('button', {
                    className: 'e-btn e-lib e-btn-normal dynamic-panel-add',
                    attrs: { type: 'button', 'aria-label': state.addPanelText }
                }) as HTMLButtonElement;
                addButton.textContent = state.addPanelText;
                addButton.disabled = groups.length >= state.maxPanels;
                addButton.onclick = (): void => {
                    this.addDynamicPanelInstance(component, state);
                };
                actions.appendChild(addButton);
            }

            if (state.viewType === 'page' && groups.length > state.pageSize) {
                const pagerHost: HTMLDivElement = createElement('div', {
                    className: 'dynamic-panel-pager'
                }) as HTMLDivElement;
                actions.appendChild(pagerHost);
                const pager: Pager = new Pager({
                    pageSize: state.pageSize,
                    currentPage: state.currentPage,
                    totalRecordsCount: groups.length,
                    pageCount: Math.max(1, Math.ceil(groups.length / state.pageSize)),
                    enablePagerMessage: false,
                    click: (args: any): void => {
                        if (args && args.currentPage) {
                            state.currentPage = Number(args.currentPage);
                            this.rerenderDynamicPanel(component, state);
                        }
                    }
                });
                pager.appendTo(pagerHost);
                this.dynamicPanelPagers.set(component.id, pager);
                this.renderedInstances.push(pager);
            }

            wrapper.appendChild(actions);
        }

        // Keep the panel's collection in sync with the current instance values.
        this.syncDynamicPanelValue(component, state);

        return wrapper;
    }

    /**
     * Renders a single instance of a dynamic panel's template group.
     *
     * @private
     * @param {FormNode} component - The owning dynamic panel component.
     * @param {DynamicPanelState} state - The runtime state of the panel.
     * @param {DynamicPanelInstance} instance - The instance to render.
     * @returns {HTMLElement} The rendered instance.
     */
    private renderDynamicPanelInstance(
        component: FormNode,
        state: DynamicPanelState,
        instance: DynamicPanelInstance
    ): HTMLElement {
        const instanceEl: HTMLDivElement = createElement('div', {
            className: 'dynamic-panel-instance',
            attrs: { 'data-panel-index': instance.index.toString() }
        }) as HTMLDivElement;
        const contentEl: HTMLDivElement = createElement('div', {
            className: 'dynamic-panel-instance-content'
        }) as HTMLDivElement;

        // The children of an instance are ordinary fields of the form. They
        // are rendered by the ordinary path, so a condition, a validation rule
        // and an expression behave exactly as they do outside a panel.
        instance.children.forEach((child: FormNode) => {
            const rendered: HTMLElement | null = this.renderComponent(child);
            // A child that is not rendered is hidden, and is left out of the
            // collection that the panel contributes on submit.
            (child as any).__hidden = !rendered;
            if (rendered) {
                contentEl.appendChild(rendered);
            }
        });
        instanceEl.appendChild(contentEl);

        const instanceCount: number = state.instances.length;
        if (state.showRemoveButton && instanceCount > state.minPanels) {
            const actionsEl: HTMLDivElement = createElement('div', {
                className: 'dynamic-panel-instance-actions'
            }) as HTMLDivElement;
            const removeButton: HTMLButtonElement = createElement('button', {
                className: 'e-btn e-lib e-danger e-btn-normal dynamic-panel-remove',
                attrs: { type: 'button', 'aria-label': state.removePanelText }
            }) as HTMLButtonElement;
            removeButton.textContent = state.removePanelText;
            removeButton.onclick = (): void => {
                this.removeDynamicPanelInstance(component, state, instance.index);
            };
            actionsEl.appendChild(removeButton);
            instanceEl.appendChild(actionsEl);
        }

        return instanceEl;
    }

    /**
     * Resolves the configured tab title for one dynamic panel instance.
     *
     * @private
     * @param {DynamicPanelState} state - The owning panel state.
     * @param {DynamicPanelInstance} instance - The panel instance.
     * @returns {string} The resolved tab title.
     */
    private resolveDynamicPanelTabTitle(
        state: DynamicPanelState,
        instance: DynamicPanelInstance
    ): string {
        const template: string = state.tabTitle || '';
        if (!template) {
            return 'Tab';
        }
        const context: Record<string, any> = {};
        const collectValues: (children: FormNode[]) => void = (children: FormNode[]): void => {
            children.forEach((child: FormNode) => {
                if (child.id) {
                    context[child.id] = this.formState
                        ? (this.formState.values[child.id] !== undefined ? this.formState.values[child.id] : '')
                        : '';
                }
                if (child.name) {
                    context[child.name] = child.id && this.formState
                        ? (this.formState.values[child.id] !== undefined ? this.formState.values[child.id] : '')
                        : '';
                }
                if (child.children) {
                    collectValues(child.children);
                }
                if (child.tabItems) {
                    child.tabItems.forEach((tab: { content?: FormNode[] }) => {
                        if (tab.content) {
                            collectValues(tab.content);
                        }
                    });
                }
            });
        };
        collectValues(instance.children);

        const templateIds: string[] = state.template.map((child: FormNode) => child.id);
        const templateNames: string[] = state.template.map((child: FormNode) => child.name);
        const rewritten: string = rewriteExpression(template, instance.suffix, templateIds, templateNames);
        let resolved: string = rewritten.replace(/\{\s*([^{}]+?)\s*\}/g, (_match: string, key: string): string => {
            return context[key as string] !== undefined && context[key as string] !== null ? String(context[key as string]) : '';
        });

        if (resolved !== rewritten && this.expressionEngine) {
            const evaluated: any = this.expressionEngine.evaluate(resolved, context as any);
            if (evaluated !== null && evaluated !== undefined) {
                resolved = String(evaluated);
            }
        } else if (resolved === rewritten && rewritten.indexOf('{') === -1 && this.expressionEngine) {
            const evaluated: any = this.expressionEngine.evaluate(rewritten, context as any);
            if (evaluated !== null && evaluated !== undefined && typeof evaluated !== 'object') {
                resolved = String(evaluated);
            }
        }
        return resolved || 'Tab';
    }

    private captureDynamicPanelTabHeaders(panelId: string, host: HTMLElement): void {
        let headers: HTMLElement[] = Array.prototype.slice.call(
            host.querySelectorAll('.e-tab-header .e-tab-text')
        ) as HTMLElement[];
        if (headers.length === 0) {
            headers = Array.prototype.slice.call(
                host.querySelectorAll('.e-tab-header .e-toolbar-item')
            ) as HTMLElement[];
        }
        this.dynamicPanelTabHeaders.set(panelId, headers);
    }

    private updateDynamicPanelTabTitles(panelId: string, state: DynamicPanelState): void {
        if (state.viewType !== 'tab') {
            return;
        }
        const headers: HTMLElement[] = this.dynamicPanelTabHeaders.get(panelId) || [];
        state.instances.forEach((instance: DynamicPanelInstance, index: number) => {
            if (!headers[index as number]) {
                return;
            }
            headers[index as number].textContent = this.resolveDynamicPanelTabTitle(state, instance);
        });
    }

    /**
     * Adds a new instance to a dynamic panel.
     *
     * @private
     * @param {FormNode} component - The dynamic panel component.
     * @param {DynamicPanelState} state - The runtime state of the panel.
     * @returns {void}
     */
    private addDynamicPanelInstance(component: FormNode, state: DynamicPanelState): void {
        if (state.instances.length >= state.maxPanels) {
            return;
        }
        // The index of an instance never changes, so that the values of the
        // other instances are not lost when one of them is removed.
        const index: number = state.nextIndex;
        const suffix: string = buildInstanceSuffix(component.id, index);

        // The copies of the template are pushed into the children of the
        // panel, so that they are rendered, validated and submitted by the
        // ordinary path.
        const children: FormNode[] = buildInstanceChildren(state.template, suffix, component.id, index);
        state.instances.push({
            index: index,
            suffix: suffix,
            children: children
        });
        state.nextIndex = index + 1;
        component.children = this.flattenPanelChildren(state);

        if (state.viewType === 'page') {
            state.currentPage = Math.max(1, Math.ceil(state.instances.length / state.pageSize));
        }
        if (state.viewType === 'tab') {
            state.selectedTabIndex = state.instances.length - 1;
        }
        this.rerenderDynamicPanel(component, state);
    }

    /**
     * Removes a specific instance of a dynamic panel.
     *
     * @private
     * @param {FormNode} component - The dynamic panel component.
     * @param {DynamicPanelState} state - The runtime state of the panel.
     * @param {number} instanceIndex - The zero-based index of the instance to remove.
     * @returns {void}
     */
    private removeDynamicPanelInstance(component: FormNode, state: DynamicPanelState, instanceIndex: number): void {
        if (state.instances.length <= state.minPanels || instanceIndex < 0) {
            return;
        }
        state.instances = state.instances.filter((instance: DynamicPanelInstance) => instance.index !== instanceIndex);
        component.children = this.flattenPanelChildren(state);

        if (state.viewType === 'page') {
            const totalPages: number = Math.max(1, Math.ceil(state.instances.length / state.pageSize));
            state.currentPage = Math.min(state.currentPage, totalPages);
        }
        if (state.viewType === 'tab') {
            state.selectedTabIndex = Math.min(
                state.selectedTabIndex || 0,
                Math.max(state.instances.length - 1, 0)
            );
        }
        this.rerenderDynamicPanel(component, state);
    }

    /**
     * Re-renders a dynamic panel after its instance set changed.
     *
     * @private
     * @param {FormNode} component - The dynamic panel component.
     * @param {DynamicPanelState} state - The runtime state of the panel.
     * @returns {void}
     */
    private rerenderDynamicPanel(component: FormNode, state: DynamicPanelState): void {
        const host: HTMLElement | null = this.element.querySelector(
            `[data-dynamic-panel-id="${component.id}"]`
        ) as HTMLElement | null;
        if (!host || !host.parentElement) {
            return;
        }
        const existingValues: Record<string, any> = this.formState
            ? { ...this.formState.values }
            : {};

        const existingPager: Pager | undefined = this.dynamicPanelPagers.get(component.id);
        if (existingPager) {
            try {
                existingPager.destroy();
            } catch {
                // Ignore a pager that is already detached.
            }
            this.dynamicPanelPagers.delete(component.id);
            this.renderedInstances = this.renderedInstances.filter((inst: any) => inst !== existingPager);
        }
        const existingTab: Tab | undefined = this.dynamicPanelTabs.get(component.id);
        if (existingTab) {
            try {
                existingTab.destroy();
            } catch {
                // Ignore a tab that is already detached.
            }
            this.dynamicPanelTabs.delete(component.id);
            this.dynamicPanelTabHeaders.delete(component.id);
            this.renderedInstances = this.renderedInstances.filter((inst: any) => inst !== existingTab);
        }

        // The panel is rebuilt from scratch, so the EJ2 instances created for the
        // previous instances must be released before the new ones are created.
        this.destroyRenderedWithin(host);

        const rendered: HTMLElement = this.renderDynamicPanel(component);
        host.parentElement.replaceChild(rendered, host);
        if (this.formState) {
            Object.keys(existingValues).forEach((id: string) => {
                if (this.dynamicPanelStates.has(id)) {
                    return;
                }
                this.formState.values[id as string] = existingValues[id as string];
                const inputEl: HTMLInputElement | null = this.getInputElementByName(id);
                if (inputEl) {
                    this.syncValueToInput(inputEl, id, existingValues[id as string]);
                }
            });
        }
        this.refreshDynamicPanelValue(component, state);
        this.buildValidationRulesAndBridge();
        this.buildConditionalDependencyMap();
    }

    /**
     * Destroys the EJ2 component instances hosted inside the given element.
     *
     * @private
     * @param {HTMLElement} rootNode - The root node whose subtree must be released.
     * @returns {void}
     */
    private destroyRenderedWithin(rootNode: HTMLElement): void {
        const survivors: any[] = [];
        for (const inst of this.renderedInstances) {
            const hostEl: HTMLElement | undefined =
                inst && (inst.element || inst.target || (inst.hostElement && inst.hostElement()));
            if (hostEl && (hostEl === rootNode || rootNode.contains(hostEl))) {
                this.destroyRenderedInstance(inst);
            } else {
                survivors.push(inst);
            }
        }
        this.renderedInstances = survivors;
    }

    /**
     * Writes the aggregated collection of the panel into the form state.
     *
     * @private
     * @param {FormNode} component - The dynamic panel component.
     * @param {DynamicPanelState} state - The runtime state of the panel.
     * @returns {void}
     */
    private syncDynamicPanelValue(component: FormNode, state: DynamicPanelState): void {
        if (!this.formState) {
            return;
        }
        const values: Record<string, any> = this.formState.values || {};
        const collection: Record<string, any>[] = aggregatePanelValue(component, state, values);
        this.formState.values[component.id] = collection;
    }

    /**
     * Recomputes and stores the panel's collection after its instances changed.
     *
     * @private
     * @param {FormNode} component - The dynamic panel component.
     * @param {DynamicPanelState} state - The runtime state of the panel.
     * @returns {void}
     */
    private refreshDynamicPanelValue(component: FormNode, state: DynamicPanelState): void {
        this.syncDynamicPanelValue(component, state);
        if (this.formState) {
            this.currentFormValues = { ...this.formState.values };
        }
    }

    /**
     * Recomputes the collection of the dynamic panel that owns the given child.
     *
     * @private
     * @param {FormNode} child - The changed child component.
     * @returns {void}
     */
    private syncOwningDynamicPanelValue(child: FormNode): void {
        const panelId: string | undefined = (child as any).__panelId;
        if (!panelId) {
            return;
        }
        const state: DynamicPanelState | undefined = this.dynamicPanelStates.get(panelId);
        if (!state) {
            return;
        }
        const panel: FormNode | undefined = this.collectAllComponents(
            this.processedSchemaCache.components as FormNode[] || []
        ).find((c: FormNode) => c.id === panelId);
        if (!panel) {
            return;
        }
        this.syncDynamicPanelValue(panel, state);
    }

    /**
     * Creates the runtime state of every dynamic panel found in the schema.
     *
     * This runs before the initial values and the validation rules are built
     * so that every instance participates in value seeding and validation.
     *
     * @private
     * @returns {void}
     */
    private initialiseDynamicPanelStates(): void {
        const allComponents: FormNode[] = this.collectAllComponents(
            this.processedSchemaCache.components as FormNode[] || []
        );
        allComponents.forEach((component: FormNode) => {
            if (component.type !== 'dynamicPanel') {
                return;
            }
            const existing: DynamicPanelState | undefined = this.dynamicPanelStates.get(component.id);

            // The template is the set of children the panel was authored with.
            // On the first render the children of the panel are the template.
            // After that the children of the panel hold the copies of the
            // template, so the template is taken from the state.
            let template: FormNode[];
            if (existing) {
                template = existing.template;
            } else {
                template = (component.children || []).map((child: FormNode) => ({ ...child }));
            }

            if (!existing) {
                const state: DynamicPanelState = createPanelState(component);
                state.template = template;
                state.instances = materialiseInstances(
                    template, this.getInitialPanelCount(component, state), component.id
                );
                this.dynamicPanelStates.set(component.id, state);
            }

            // The copies are made again, so that they follow the schema. The
            // id and the name of a copy never change, so the value of a copy
            // is not lost.
            const state: DynamicPanelState = this.dynamicPanelStates.get(component.id) as DynamicPanelState;
            state.instances = state.instances.map((instance: DynamicPanelInstance) => {
                const children: FormNode[] = buildInstanceChildren(
                    template, instance.suffix, component.id, instance.index
                );
                return { index: instance.index, suffix: instance.suffix, children: children };
            });
            state.nextIndex = Math.max(
                state.nextIndex,
                state.instances.reduce((maximum: number, instance: DynamicPanelInstance) =>
                    Math.max(maximum, instance.index + 1), 0)
            );
            component.children = this.flattenPanelChildren(state);
        });
    }

    /**
     * The children of a panel, which are the copies of the template of every
     * instance.
     *
     * @private
     * @param {DynamicPanelState} state - The runtime state of the panel.
     * @returns {FormNode[]} The children of the panel.
     */
    private flattenPanelChildren(state: DynamicPanelState): FormNode[] {
        const children: FormNode[] = [];
        state.instances.forEach((instance: DynamicPanelInstance) => {
            instance.children.forEach((child: FormNode) => {
                children.push(child);
            });
        });
        return children;
    }

    /**
     * The number of instances a panel holds when it is first rendered.
     *
     * @private
     * @param {FormNode} component - The dynamic panel component.
     * @param {DynamicPanelState} state - The runtime state of the panel.
     * @returns {number} The number of instances to create.
     */
    private getInitialPanelCount(component: FormNode, state: DynamicPanelState): number {
        const requested: number = typeof component.panelCount === 'number' && component.panelCount >= 0
            ? component.panelCount : state.minPanels;
        return Math.min(Math.max(requested, state.minPanels), state.maxPanels);
    }

    /**
     * @private
     * @param {string} [changedFieldId] - The id of the changed field.
     * @returns {void}
     */
    private syncMatrixValidationInputs(): void {
        if (!this.formState || !this.formState.values || !this.processedSchemaCache) {
            return;
        }
        const matrices: FormNode[] = this.collectAllComponents(
            this.processedSchemaCache.components as FormNode[]
        ).filter((component: FormNode) => component.type === 'matrix');
        matrices.forEach((component: FormNode) => {
            const input: HTMLInputElement | null =
                this.validator ? this.validator.getInputElement(component.id) as HTMLInputElement : null;
            if (input) {
                const value: any = this.formState.values[component.id];
                input.value = JSON.stringify(value && typeof value === 'object' ? value : {});
            }
        });
    }

    private validateRequiredMatrices(): boolean {
        if (!this.formState || !this.formState.values || !this.processedSchemaCache) {
            return true;
        }
        let isValid: boolean = true;
        const formValues: Record<string, any> = this.formState.values;
        const matrices: FormNode[] = this.collectAllComponents(
            this.processedSchemaCache.components as FormNode[]
        ).filter((component: FormNode) => component.type === 'matrix');
        matrices.forEach((component: FormNode) => {
            if (this.isRequiredMatrixComplete(component, formValues)) {
                const requiredMessage: string = component.validationMessage ||
                    `${component.label || component.name || component.id} is required`;
                if (this.formState.errors[component.id] === requiredMessage) {
                    delete this.formState.errors[component.id];
                    const slot: HTMLElement | null = document.getElementById(`error-${component.id}`);
                    if (slot) {
                        slot.textContent = '';
                        slot.classList.remove('e-error');
                        slot.style.display = 'none';
                    }
                }
                return;
            }
            isValid = false;
            const message: string = component.validationMessage ||
                `${component.label || component.name || component.id} is required`;
            this.formState.errors[component.id] = message;
            const slot: HTMLElement | null = document.getElementById(`error-${component.id}`);
            if (slot) {
                slot.textContent = message;
                slot.classList.add('e-error');
                slot.style.display = 'block';
            }
        });
        return isValid;
    }

    private isRequiredMatrixComplete(component: FormNode, formValues: Record<string, any>): boolean {
        const conditionalRequired: boolean = ConditionalRuleEngine.isFieldRequired(component.conditions, formValues);
        const isDisabled: boolean = !!component.disabled || ConditionalRuleEngine.isFieldDisabled(component.conditions, formValues);
        const isReadOnly: boolean = !!component.readOnly || ConditionalRuleEngine.isFieldReadOnly(component.conditions, formValues);
        const isRequired: boolean = !!component.required || conditionalRequired;
        const isVisible: boolean = component.visible !== false &&
            !ConditionalRuleEngine.isFieldHidden(component.conditions, formValues);
        if (!isRequired || isDisabled || isReadOnly || !isVisible) {
            return true;
        }
        const answers: any = formValues[component.id];
        const map: Record<string, any> = answers && typeof answers === 'object' && !Array.isArray(answers)
            ? answers : {};
        const rows: MatrixRow[] = Array.isArray(component.matrixRows) && component.matrixRows.length > 0
            ? component.matrixRows : [{ name: 'row1', label: 'Row 1' }];
        const inputType: string = String(component.inputType || 'radio').toLowerCase();
        const isMulti: boolean = inputType === 'checkbox' || inputType === 'multiselect';
        return rows.every((row: MatrixRow) => {
            const answer: any = map[row.name] !== undefined ? map[row.name] : map[row.label];
            return isMulti
                ? Array.isArray(answer) && answer.length > 0
                : answer !== undefined && answer !== null && answer !== '';
        });
    }

    private afterValueChange(changedFieldId?: string): void {
        if (!this.formState) { return; }
        this.currentFormValues = { ...this.formState.values };
        this.evaluateExpressions();
        this.retriggerCustomValidation();
        this.dynamicPanelStates.forEach((state: DynamicPanelState, panelId: string) => {
            this.updateDynamicPanelTabTitles(panelId, state);
        });
        this.beforeValidate(changedFieldId);
        this.validator.validate(changedFieldId);
        this.syncFormStateErrors();
        if (changedFieldId && this.isValidationTooltipEnabled() && !this.formState.errors[changedFieldId as string]) {
            this.disposeValidationTooltip(changedFieldId);
        }
        if (changedFieldId && this.isConditionalTrigger(changedFieldId)) {
            this.scheduleRerender(changedFieldId);
        }
    }

    /**
     * @private
     * @returns {void}
     */
    private resetFormFields(): void {
        const form: HTMLFormElement | null = this.element.querySelector('form.form-renderer');
        if (form) {
            this.disposeAllValidationTooltips();
            form.querySelectorAll('input[type="checkbox"]').forEach((cb: any) => {
                (cb.ej2_instances[0]).checked = false;

            });
            form.querySelectorAll('.e-control.e-multiselect.e-lib').forEach((cb: any) => {
                (cb.ej2_instances[0]).value = [];
            });
            form.querySelectorAll('.e-control.e-slider.e-lib').forEach((slider: any) => {
                (slider.ej2_instances[0]).value = 0;
            });
            form.querySelectorAll('.e-control.e-uploader.e-lib').forEach((upload: any) => {
                (upload.ej2_instances[0]).clearAll();
            });
            HTMLFormElement.prototype.reset.call(form);
        }
        this.formState.values = {};
        this.rerenderForm();
    }

    /**
     * @private
     * @param {string} [fieldId] - The field id to validate.
     * @returns {void}
     */
    private beforeValidate(fieldId?: string): void {
        const infoElement: HTMLElement = this.element.querySelector(`#${fieldId}-info`) as HTMLElement;
        if (infoElement && infoElement.classList.contains('e-error')) {
            infoElement.classList.remove('e-error');
        }
        const inputElement: HTMLInputElement | null = this.getInputElementByName(fieldId);
        if (!inputElement) { return; }
        const inputParent: HTMLElement | null = inputElement.parentElement;
        if (!inputParent) { return; }
        const grandParent: HTMLElement | null = inputParent.parentElement;
        const greatGrandParent: HTMLElement | null = grandParent ? grandParent.parentElement : null;
        if (inputParent.classList.contains('e-control-wrapper') || inputParent.classList.contains('e-wrapper') ||
            (inputElement.classList.contains('e-input') && inputParent.classList.contains('e-input-group'))) {
            inputParent.classList.remove('e-error');
        }
        else if ((grandParent != null) && (grandParent.classList.contains('e-control-wrapper') || grandParent.classList.contains('e-wrapper'))) {
            grandParent.classList.remove('e-error');
        }
        else if ((greatGrandParent != null) && (greatGrandParent.classList.contains('e-control-wrapper') || greatGrandParent.classList.contains('e-wrapper'))) {
            greatGrandParent.classList.remove('e-error');
        }
        else {
            inputElement.classList.remove('e-error');
        }
        if (this.validator) {
            (this.validator as any).errorRules = [];
        }
    }

    /**
     * @private
     */
    private pendingChangedFieldIds: Set<string> = new Set<string>();
    private scheduleRerender(changedFieldId?: string): void {
        if (changedFieldId) { this.pendingChangedFieldIds.add(changedFieldId); }
        if (this.rerenderScheduled) { return; }
        this.rerenderScheduled = true;
        Promise.resolve().then(() => {
            this.rerenderScheduled = false;
            const changedIds: Set<string> = new Set<string>(this.pendingChangedFieldIds);
            this.pendingChangedFieldIds.clear();
            this.rerenderForm(changedIds);
        });
    }

    /**
     * @private
     * @param {any} condition - The condition to collect field ids from.
     * @param {Set<string>} acc - The accumulator set.
     * @returns {void}
     */
    private collectConditionFieldIds(condition: any, acc: Set<string>): void {
        if (!condition) { return; }
        if (typeof condition.field === 'string') {
            acc.add(condition.field);
        } else if (Array.isArray(condition.rules)) {
            for (const sub of condition.rules) {
                this.collectConditionFieldIds(sub, acc);
            }
        }
    }

    /**
     * @private
     * @param {string} value - The value to inspect for references.
     * @param {FormNode[]} allComps - The list of all components.
     * @param {Set<string>} target - The target set to collect ids into.
     * @returns {void}
     */
    private collectDataSourceReferenceIds(
        value: string,
        allComps: FormNode[],
        target: Set<string>
    ): void {
        if (typeof value !== 'string') {
            return;
        }

        const matches: RegExpMatchArray | null = value.match(/\{([^}]+)\}/g);

        if (!matches) {
            return;
        }

        for (const match of matches) {
            const componentName: string = match.slice(1, -1);

            const referencedComp: FormNode | undefined =
                allComps.find((c: FormNode) => c.name === componentName);

            if (referencedComp && referencedComp.id) {
                target.add(referencedComp.id);
            }
        }
    }

    /**
     * @private
     * @returns {void}
     */
    private buildConditionalDependencyMap(): void {
        const triggers: Set<string> = new Set<string>();
        const consumerDeps: Map<string, Set<string>> = new Map<string, Set<string>>();
        const allComps: FormNode[] = this.collectAllComponents(
            this.processedSchemaCache.components as FormNode[]
        );
        for (const comp of allComps) {
            const myDeps: Set<string> = new Set<string>();
            consumerDeps.set(comp.id, myDeps);
            const conditions: any = (comp as any).conditions;
            if (conditions) {
                const conditionKeys: string[] = [
                    'visibleWhen',
                    'hideWhen',
                    'disabledWhen',
                    'requiredWhen',
                    'readOnlyWhen',
                    'choiceBasedField',
                    'conditionalData'
                ];
                for (const key of conditionKeys) {
                    if (conditions[key as string]) {
                        this.collectConditionFieldIds(
                            conditions[key as string],
                            triggers
                        );

                        this.collectConditionFieldIds(
                            conditions[key as string],
                            myDeps
                        );
                    }
                }
                if (Array.isArray(conditions.conditionalData)) {
                    for (const item of conditions.conditionalData) {
                        if (item && item.condition) {
                            this.collectConditionFieldIds(
                                item.condition,
                                triggers
                            );
                            this.collectConditionFieldIds(
                                item.condition,
                                myDeps
                            );
                        }
                        if (item && Array.isArray(item.conditions)) {
                            for (const subCond of item.conditions) {
                                this.collectConditionFieldIds(
                                    subCond,
                                    triggers
                                );
                                this.collectConditionFieldIds(
                                    subCond,
                                    myDeps
                                );
                            }
                        }
                    }
                }
                if (
                    conditions.setValueWhen &&
                    conditions.setValueWhen.condition
                ) {
                    this.collectConditionFieldIds(
                        conditions.setValueWhen.condition,
                        triggers
                    );

                    this.collectConditionFieldIds(
                        conditions.setValueWhen.condition,
                        myDeps
                    );
                }
                if (
                    conditions.choiceBasedField &&
                    typeof conditions.choiceBasedField.primaryFieldId === 'string'
                ) {
                    triggers.add(
                        conditions.choiceBasedField.primaryFieldId
                    );

                    myDeps.add(
                        conditions.choiceBasedField.primaryFieldId
                    );
                }
            }
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            const collectMinMaxReferenceIds: any = (range: any): void => {
                if (!range || range.enabled !== true) { return; }
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                const collectFromBound: any = (bound: any): void => {
                    if (bound && typeof bound === 'object' && typeof bound.field === 'string') {
                        triggers.add(bound.field);
                        myDeps.add(bound.field);
                    }
                };
                collectFromBound(range.minValue);
                collectFromBound(range.maxValue);
            };
            const minMaxRule: any = (comp as any).minMaxRange;
            if (Array.isArray(minMaxRule)) {
                for (const range of minMaxRule) {
                    collectMinMaxReferenceIds(range);
                }
            }
            const minMaxTimeRule: any = (comp as any).minMaxTimeRange;
            if (Array.isArray(minMaxTimeRule)) {
                for (const range of minMaxTimeRule) {
                    collectMinMaxReferenceIds(range);
                }
            }
            const ds: any = (comp as any).dataSource;
            if (
                ((comp as any).type === 'dataGrid') &&
                ds &&
                ds.type === 'url'
            ) {
                if (ds.search && typeof ds.search.key === 'string') {
                    this.collectDataSourceReferenceIds(
                        ds.search.key,
                        allComps,
                        triggers
                    );
                    this.collectDataSourceReferenceIds(
                        ds.search.key,
                        allComps,
                        myDeps
                    );
                }
                if (Array.isArray(ds.filters)) {
                    for (const filter of ds.filters) {
                        if (typeof filter.value === 'string') {
                            this.collectDataSourceReferenceIds(
                                filter.value,
                                allComps,
                                triggers
                            );
                            this.collectDataSourceReferenceIds(
                                filter.value,
                                allComps,
                                myDeps
                            );
                        }
                    }
                }
            }
        }
        this.conditionalTriggerFieldIds = triggers;
        this.consumerDependencyMap = consumerDeps;
    }


    /**
     * @private
     * @param {string} fieldId - The field id to check.
     * @returns {boolean} Returns true if the field id is a conditional trigger.
     */
    private isConditionalTrigger(fieldId: string): boolean {
        return this.conditionalTriggerFieldIds.has(fieldId);
    }

    /**
     * @private
     * @returns {HTMLElement | null} Returns the scroll parent element.
     */
    private getScrollParent(): HTMLElement | null {
        let parent: HTMLElement | null = this.element.parentElement;
        while (parent) {
            const style: CSSStyleDeclaration = window.getComputedStyle(parent);
            const overflowY: string = style.overflowY;
            const overflowX: string = style.overflowX;
            const canScrollY: boolean = (overflowY === 'auto' || overflowY === 'scroll' || overflowY === 'overlay') &&
                parent.scrollHeight > parent.clientHeight;
            const canScrollX: boolean = (overflowX === 'auto' || overflowX === 'scroll' || overflowX === 'overlay') &&
                parent.scrollWidth > parent.clientWidth;
            if (canScrollY || canScrollX) {
                return parent;
            }
            parent = parent.parentElement;
        }
        return null;
    }

    /**
     * @private
     * @param {Set<string>} [changedFieldIds] - The set of changed field ids.
     * @returns {void}
     */
    private rerenderForm(changedFieldIds?: Set<string>): void {
        const changedIds: Set<string> = changedFieldIds || new Set<string>();
        const activeEl: Element | null = document.activeElement;
        const focusedName: string | null =
            activeEl && (activeEl as HTMLElement).getAttribute
                ? (activeEl as HTMLElement).getAttribute('name')
                : null;
        const focusedId: string | null =
            activeEl && (activeEl as HTMLElement).getAttribute
                ? (activeEl as HTMLElement).getAttribute('id')
                : null;

        let selectionStart: number | null = null;
        let selectionEnd: number | null = null;
        if (focusedName && activeEl && (activeEl as HTMLInputElement).selectionStart !== undefined) {
            try {
                selectionStart = (activeEl as HTMLInputElement).selectionStart;
                selectionEnd = (activeEl as HTMLInputElement).selectionEnd;
            } catch (e) { /* ignore */ }
        }

        const savedElementScrollTop: number = this.element.scrollTop;
        const savedElementScrollLeft: number = this.element.scrollLeft;
        const savedWindowScrollX: number = window.scrollX;
        const savedWindowScrollY: number = window.scrollY;
        const scrollParent: HTMLElement | null = this.getScrollParent();
        const savedScrollParentTop: number = scrollParent ? scrollParent.scrollTop : 0;
        const savedScrollParentLeft: number = scrollParent ? scrollParent.scrollLeft : 0;

        this.preservedFields.clear();
        const allComps: FormNode[] = this.collectAllComponents(this.processedSchemaCache.components as FormNode[]);
        for (const comp of allComps) {
            if (!FormRenderer.PRESERVABLE_TYPES.has(comp.type)) { continue; }
            const myDeps: Set<string> | undefined = this.consumerDependencyMap.get(comp.id);
            let dependsOnChanged: boolean = false;
            if (myDeps) {
                changedIds.forEach((changedId: string) => {
                    if (myDeps.has(changedId)) { dependsOnChanged = true; }
                });
            }
            if (dependsOnChanged) { continue; }
            const liveNode: HTMLElement | null = this.element.querySelector(`[data-field-id="${comp.id}"]`) as HTMLElement | null;
            if (liveNode && liveNode.parentElement) {
                liveNode.parentElement.removeChild(liveNode);
                this.preservedFields.set(comp.id, liveNode);
            }
        }
        this.refreshing = true;
        if (this.isReact || this.isAngular) {
            (this as any).clearTemplate();
        }
        this.destroyRenderedExcludingPreserved();
        this.removePreviousRoot();
        if (this.validator) {
            this.validator.destroy();
            this.validator = null;
        }
        this.render();
        this.refreshing = false;

        try {
            this.element.scrollTop = savedElementScrollTop;
            this.element.scrollLeft = savedElementScrollLeft;
            if (scrollParent) {
                scrollParent.scrollTop = savedScrollParentTop;
                scrollParent.scrollLeft = savedScrollParentLeft;
            }
            window.scrollTo(savedWindowScrollX, savedWindowScrollY);
        } catch (e) { /* swallow */ }

        if (focusedName) {
            const focusedElement: HTMLElement | null = focusedId
                ? document.getElementById(focusedId)
                : null;
            const elToFocus: HTMLInputElement | null = (focusedElement && this.element.contains(focusedElement)
                ? focusedElement
                : this.getInputElementByName(focusedName)) as HTMLInputElement | null;
            if (elToFocus && typeof elToFocus.focus === 'function') {
                try {
                    elToFocus.focus();
                    if (selectionStart !== null && selectionEnd !== null &&
                        typeof (elToFocus as HTMLInputElement).setSelectionRange === 'function') {
                        try {
                            (elToFocus as HTMLInputElement).setSelectionRange(selectionStart, selectionEnd);
                        } catch (e) { /* swallow — non-text input */ }
                    }
                } catch (e) { /* swallow */ }
            }
        }

        if (this.preservedFields.size > 0) {
            const stillKept: string[] = [];
            this.preservedFields.forEach((node: HTMLElement, id: string) => {
                if (!this.element.contains(node) && !document.body.contains(node)) {
                    this.destroyPreservedSubtree(node);
                    try {
                        if (node.parentNode) { node.parentNode.removeChild(node); }
                    } catch (e) {
                        // ignore
                    }
                    this.preservedFields.delete(id);
                } else {
                    stillKept.push(id);
                }
            });
            stillKept.forEach((id: string) => this.preservedFields.delete(id));
        }
    }

    /**
     * @private
     * @returns {void}
     */
    private removePreviousRoot(): void {
        if (this.element) {
            while (this.element.childNodes.length > 0) {
                this.element.removeChild(this.element.firstChild as Element);
            }
        }
    }

    /**
     * @private
     * @param {any} inst - The instance to destroy.
     * @returns {void}
     */
    private destroyRenderedInstance(inst: any): void {
        if (!inst || typeof inst.destroy !== 'function') {
            return;
        }
        const state: any = inst;
        if (state.isDestroyed || state.destroyed || state.disposed) {
            return;
        }
        const hostElement: HTMLElement | undefined = inst.element || inst.target || (inst.hostElement && typeof inst.hostElement === 'function' ? inst.hostElement() : undefined);
        try {
            state.isDestroyed = true;
            state.destroyed = true;
            state.disposed = true;
            inst.destroy();
        } catch (e) {
            console.warn('FormRenderer: failed to destroy child instance.', e);
        } finally {
            if (hostElement && hostElement.parentNode) {
                try {
                    hostElement.parentNode.removeChild(hostElement);
                } catch (e) { /* swallow */ }
            }
        }
    }

    /**
     * @private
     * @returns {void}
     */
    private destroyRenderedExcludingPreserved(): void {
        const survived: any[] = [];
        const preservedNodes: HTMLElement[] = Array.from(this.preservedFields.values());
        this.disposeValidationTooltipsOutside(preservedNodes);
        for (const inst of this.renderedInstances) {
            const hostEl: HTMLElement | undefined =
                inst && (inst.element || inst.target || (inst.hostElement && inst.hostElement()));
            const isPreserved: boolean = !!hostEl && preservedNodes.some((n: HTMLElement) => n === hostEl || n.contains(hostEl));
            if (isPreserved) {
                survived.push(inst);
            } else {
                this.destroyRenderedInstance(inst);
            }
        }
        this.renderedInstances = survived;
        const inputRefKeys: string[] = Object.keys(this.inputRefs);
        for (const key of inputRefKeys) {
            const inst: any = this.inputRefs[key as string];
            const hostEl: HTMLElement | undefined =
                inst && (inst.element || inst.target || (inst.hostElement && inst.hostElement()));
            const isPreserved: boolean = !!hostEl && preservedNodes.some((n: HTMLElement) => n === hostEl || n.contains(hostEl));
            if (!isPreserved) {
                delete this.inputRefs[key as string];
            }
        }
        this.conditionalValueApplied = {};
        this.expressionDependencyGraph = {};
        this.computedFieldNames = new Set<string>();
        this.previousFormValues = {};
        this.conditionalTriggerFieldIds = new Set<string>();
    }

    /**
     * @private
     * @param {HTMLElement} rootNode - The root node of the preserved subtree.
     * @returns {void}
     */
    private destroyPreservedSubtree(rootNode: HTMLElement): void {
        const survived: any[] = [];
        this.disposeValidationTooltipsIn(rootNode);
        for (const inst of this.renderedInstances) {
            const hostEl: HTMLElement | undefined =
                inst && (inst.element || inst.target || (inst.hostElement && inst.hostElement()));
            if (hostEl && (hostEl === rootNode || rootNode.contains(hostEl))) {
                this.destroyRenderedInstance(inst);
            } else {
                survived.push(inst);
            }
        }
        this.renderedInstances = survived;
    }


    /**
     * @private
     * @param {string} name - The name attribute to search for.
     * @returns {HTMLInputElement | null} Returns the input element by name.
     */
    private getInputElementByName(name: string): HTMLInputElement | null {
        const inputEl: HTMLInputElement | null = this.element.querySelector(
            `[name="${name}"]`
        ) as HTMLInputElement | null;
        if (!inputEl) {
            return null;
        }
        if (!inputEl.classList.contains('e-control')) {
            const eControl: HTMLInputElement | null = inputEl.parentElement ? inputEl.parentElement.querySelector(
                '.e-control'
            ) as HTMLInputElement | null : null;

            if (eControl) {
                return eControl;
            }
        }
        return inputEl;
    }


    /**
     * @private
     * @returns {void}
     */
    private evaluateExpressions(): void {
        if (!this.formState || !this.expressionEngine) { return; }
        if (this.expressionEvaluationInProgress) { return; }
        try {
            this.expressionEvaluationInProgress = true;
            const engine: ExpressionEngine = this.expressionEngine;
            const dependencyGraph: DependencyGraph = this.expressionDependencyGraph;
            const formValues: Record<string, any> = this.formState.values || {};
            const allComponents: FormNode[] = this.collectAllComponents(this.processedSchemaCache.components as FormNode[]);
            const previousValues: { [x: string]: FormValueType } = this.previousFormValues;
            const computedFieldNames: Set<string> = this.computedFieldNames;

            const idToNameMap: Record<string, string> = {};
            allComponents.forEach((comp: FormNode) => {
                if (comp.name) { idToNameMap[comp.id as string] = comp.name; }
            });
            const contextValues: Record<string, unknown> = {};
            const fvKeys: string[] = Object.keys(formValues);
            for (const componentId of fvKeys) {
                const value: any = (formValues as Record<string, any>)[componentId as string];
                const fieldName: string = idToNameMap[componentId as string];
                if (fieldName) { contextValues[fieldName as string] = value; }
            }
            const previousContextValues: Record<string, unknown> = { ...previousValues };
            Object.assign(previousValues, contextValues);
            const changedFields: Set<string> = new Set<string>();
            const ctxKeys: string[] = Object.keys(contextValues);
            for (const fieldName of ctxKeys) {
                const fieldId: string | undefined = Object.keys(idToNameMap).find((id: string) => idToNameMap[id as string] === fieldName);
                if (fieldId && contextValues[fieldName as string] !== previousContextValues[fieldName as string]
                    && !computedFieldNames.has(fieldId)) {
                    changedFields.add(fieldName);
                }
            }
            if (changedFields.size === 0) { return; }
            const evaluationOrder: string[] = engine.getTopologicalOrder(dependencyGraph);
            for (const fieldName of evaluationOrder) {
                const component: FormNode | undefined = allComponents.find((c: FormNode) => c.name === fieldName);
                if (component && component.expressionValue) {
                    computedFieldNames.add(component.id);
                    try {
                        const isVisible: boolean = component.visible !== false
                            ? ConditionalRuleEngine.isFieldVisible(component.conditions, formValues)
                            : false;
                        if (isVisible) {
                            const currentValues: Record<string, FormValueType> = {};
                            const fvKeys2: string[] = Object.keys(formValues);
                            for (const componentId of fvKeys2) {
                                const value: any = (formValues as Record<string, any>)[componentId as string];
                                const fn: string = idToNameMap[componentId as string];
                                if (fn) { currentValues[fn as string] = value; }
                            }
                            let result: any = engine.evaluate(component.expressionValue, currentValues);
                            result = (typeof result === 'string' && result.indexOf('undefined') !== -1)
                                ? result.replace(/undefined/g, '')
                                : result;
                            if (result !== null && result !== undefined && result !== '') {
                                switch (component.type) {
                                case 'number': {
                                    const numResult: number = Number(result);
                                    result = isNaN(numResult) ? 0 : numResult;
                                    break;
                                }
                                case 'checkbox':
                                case 'switch':
                                    result = Boolean(result);
                                    break;
                                case 'textbox':
                                case 'textarea':
                                    result = String(result);
                                    break;
                                case 'dateRange':
                                case 'checkboxGroup':
                                case 'multiselect':
                                    break;
                                default:
                                    result = String(result);
                                    break;
                                }
                            }
                            if (result !== null && result !== undefined && result !== formValues[component.id] && this.formState) {
                                this.formState.values[component.id] = result;
                                if (this.validator) {
                                    const inputEl: HTMLInputElement | null = this.getInputElementByName(component.id) as HTMLInputElement;
                                    if (inputEl) {
                                        this.syncValueToInput(inputEl, component.id, result);
                                    }
                                }
                            }
                        }
                    } catch (error) {
                        if (this.failure) {
                            this.trigger('failure', {
                                error: error
                            } as FailureEventArgs);
                        }
                    }
                }
            }
            Object.assign(previousValues, contextValues);

            // Dynamic panel instances evaluate the template's expression
            // against their own values, so every duplicate computes its own result.
        } finally {
            this.expressionEvaluationInProgress = false;
        }
    }

    /**
     * @private
     * @returns {void}
     */
    private retriggerCustomValidation(): void {
        if (!this.formState) { return; }
        if (!this.customValidationEngine) { return; }
        try {
            const allComponents: FormNode[] = this.collectAllComponents(this.processedSchemaCache.components as FormNode[]);
            const formValues: Record<string, any> = this.formState.values || {};
            const previousValues: { [x: string]: FormValueType } = this.previousFormValues;
            const changedFields: Set<string> = new Set<string>();
            Object.keys(formValues).forEach((fieldId: string) => {
                if (formValues[fieldId as string] !== previousValues[fieldId as string]) { changedFields.add(fieldId); }
            });
            if (changedFields.size === 0) { return; }
            const fieldsToValidate: Set<string> = new Set<string>();
            changedFields.forEach((fieldId: string) => {
                const component: FormNode | undefined = allComponents.find((c: FormNode) => c.id === fieldId);
                if (component && component.customValidation && Array.isArray(component.customValidation)) {
                    fieldsToValidate.add(fieldId);
                }
            });
            allComponents.forEach((component: FormNode) => {
                if (component.customValidation && Array.isArray(component.customValidation)) {
                    component.customValidation.forEach((rule: any) => {
                        const deps: string[] = this.customValidationEngine.extractDependencies(rule.expression);
                        deps.forEach((dep: string) => {
                            const depComponent: FormNode | undefined = allComponents.find((c: FormNode) => c.id === dep || c.name === dep);
                            if (depComponent && changedFields.has(depComponent.id)) {
                                fieldsToValidate.add(component.id);
                            }
                        });
                    });
                }
            });
            this.previousFormValues = { ...formValues };
        } catch (error) {
            if (this.failure) {
                this.trigger('failure', {
                    error: error
                } as FailureEventArgs);
            }
        }
    }

    /**
     * @private
     * @param {Record<string, any>} data - The form data to submit.
     * @returns {void}
     */
    private handleSubmitData(data: Record<string, any>): void {
        const formState: { values: Record<string, any>; errors: Record<string, string> } = this.formState;
        const matricesValid: boolean = this.isWizardMode() ? this.validateRequiredMatrices() : true;
        const isValid: boolean = formState && formState.errors
            ? Object.keys(formState.errors).length === 0 && matricesValid : false;
        const transformedData: Record<string, any> = {};
        const formValues: Record<string, any> = formState ? formState.values : {};
        const excludedTypes: Set<string> = new Set<string>(['button', 'message', 'panel', 'table', 'tabs', 'dynamicPanel']);
        const allComps: FormNode[] = this.collectAllComponents(this.processedSchemaCache.components as FormNode[] || []);
        const excludedIds: Set<string> = new Set<string>(allComps.filter((c: FormNode) => excludedTypes.has(c.type))
            .map((c: FormNode) => c.id));
        const componentIds: Set<string> = new Set<string>(allComps.map((c: FormNode) => c.id));
        const instanceChildIds: Set<string> = new Set<string>();
        const instanceChildPrefixes: string[] = [];
        this.dynamicPanelStates.forEach((state: DynamicPanelState) => {
            excludedIds.add(state.panelId);
            this.collectAllComponents(state.template).forEach((child: FormNode) => {
                instanceChildIds.add(child.id);
                instanceChildPrefixes.push(`${child.id}_${state.panelId}_`);
            });
            state.instances.forEach((instance: DynamicPanelInstance) => {
                this.collectAllComponents(instance.children).forEach((child: FormNode) => {
                    instanceChildIds.add(child.id);
                    excludedIds.add(child.id);
                });
            });
        });
        const matrixIds: Set<string> = new Set<string>(allComps.filter((c: FormNode) => c.type === 'matrix')
            .map((c: FormNode) => c.id));
        const hiddenFieldIds: Set<string> = new Set<string>(allComps.filter((c: FormNode) => {
            if (c.visible === false) { return true; }
            if (c.conditions && c.conditions.visibleWhen) {
                if (!ConditionalRuleEngine.isFieldVisible(c.conditions, formValues)) { return true; }
            }
            if (c.conditions && c.conditions.hideWhen) {
                if (ConditionalRuleEngine.isFieldHidden(c.conditions, formValues)) { return true; }
            }
            return false;
        }).map((c: FormNode) => c.id));
        const disabledFieldIds: Set<string> = new Set<string>(allComps.filter((c: FormNode) => {
            if (c.disabled) { return true; }
            if (c.conditions && c.conditions.disabledWhen) {
                return ConditionalRuleEngine.isFieldDisabled(c.conditions, formValues);
            }
            return false;
        }).map((c: FormNode) => c.id));

        const dataKeys: string[] = Object.keys(data);
        for (const id of dataKeys) {
            const val: any = (data as Record<string, any>)[id as string];
            if (matrixIds.has(id) && val && typeof val === 'object' && !Array.isArray(val) &&
                Object.keys(val).length === 0) {
                continue;
            }

            const isPanelInstanceValue: boolean = instanceChildPrefixes.some((prefix: string) => {
                if (id.indexOf(prefix) !== 0) {
                    return false;
                }
                return /^\d+(?:_|$)/.test(id.slice(prefix.length));
            });

            // Skip excluded values but keep processing the remaining payload.
            if (!componentIds.has(id) || excludedIds.has(id) || instanceChildIds.has(id) ||
                isPanelInstanceValue || hiddenFieldIds.has(id) || disabledFieldIds.has(id)) { continue; }
            const label: string = this.idToLabelCache[id as string] || id;
            transformedData[label as string] = val;
        }

        // Dynamic panels contribute a collection of objects keyed by the panel name.
        // The namespaced instance children must not appear as flat fields.
        this.dynamicPanelStates.forEach((state: DynamicPanelState) => {
            const panel: FormNode | undefined = this.collectAllComponents(
                this.processedSchemaCache.components as FormNode[] || []
            ).find((c: FormNode) => c.id === state.panelId);
            if (!panel) {
                return;
            }
            if ((panel as any).__panelId) {
                return;
            }
            if (hiddenFieldIds.has(panel.id) || disabledFieldIds.has(panel.id)) {
                return;
            }
            const collection: Record<string, any>[] = aggregatePanelValue(panel, state, formValues);
            if (collection.length > 0) {
                transformedData[panel.name || panel.id] = collection;
            }
        });

        if (this.submit) {
            this.trigger('submit', { data: transformedData, isValid: isValid } as SubmitEventArgs);
        }
        if (isValid && this.isWizardMode() &&
            this.processedSchemaCache.settings.showThankYouPage === true) {
            this.showThankYouPage();
        }
    }

    /**
     * Retrieves the underlying Syncfusion form-input component instance by its field name.
     * Use this to call Syncfusion component methods and properties.
     *
     * @param {string} name - Specifies the name for the built-in Syncfusion component.
     * @returns {object | null} - Specifies the instance of the Syncfusion component in the form.
     */
    public getComponent(name: string): object | null {
        return (this.inputRefs[name as string] as object | null) || null;
    }

    /**
     * Returns the zero-based index of the active wizard page.
     *
     * @returns {number} The active page index, or -1 when wizard mode is inactive.
     */
    public getCurrentPageIndex(): number {
        return this.isWizardMode() ? this.wizardCurrentIndex : -1;
    }

    /**
     * Navigates directly to a visible wizard page.
     *
     * @param {number} pageIndex - The zero-based index of the page to display.
     * @returns {boolean} Whether navigation succeeded.
     */
    public goToPage(pageIndex: number): boolean {
        if (!this.isWizardMode() || !this.wizardContentHost ||
            !Number.isInteger(pageIndex) || pageIndex < 0 || pageIndex >= this.wizardPages.length ||
            !this.isWizardPageVisible(this.wizardPages[pageIndex as number])) {
            return false;
        }
        this.showWizardPage(pageIndex);
        return this.wizardCurrentIndex === pageIndex;
    }

    /** Returns the complete form schema being rendered.
     *
     * @returns {Schema | string | Record<string, unknown> | null} The form schema.
     */
    public getSchema(): Schema | string | Record<string, unknown> | null {
        return this.schema;
    }

    /**
     * Returns a snapshot of the current form data keyed by field name.
     *
     * @returns {Record<string, FieldDataType>} The current form data.
     */
    public getFormData(): Record<string, FieldDataType> {
        return this.getDataModelByName();
    }

    /**
     * Sets form values by field name.
     *
     * @param {Record<string, FieldDataType>} data - The form values to set.
     * @returns {void}
     */
    public setFormData(data: Record<string, FieldDataType>): void {
        this.dataModel = { ...this.formState.values, ...data };
    }

    /**
     * Validates all form fields.
     *
     * @returns {boolean} Whether all form fields are valid.
     */
    public validate(): boolean {
        if (!this.validator) { return false; }
        const isValid: boolean = this.validator.validate();
        this.syncFormStateErrors();
        return isValid;
    }

    /**
     * Validates a form field by its name.
     *
     * @param {string} fieldName - The field's name in the schema.
     * @returns {boolean} Whether the field is valid.
     */
    public validateField(fieldName: string): boolean {
        if (!this.validator) { return false; }
        const component: FormNode | undefined = this.collectAllComponents(
            this.processedSchemaCache.components as FormNode[] || []
        ).find((item: FormNode) => item.name === fieldName);
        if (!component) { return false; }
        const isValid: boolean = this.validator.validate(component.id);
        this.syncFormStateErrors();
        return isValid;
    }

    /**
     * Returns the current validation errors keyed by field name.
     *
     * @returns {Record<string, string>} The current validation errors.
     */
    public getValidationErrors(): Record<string, string> {
        const componentsById: Map<string, FormNode> = new Map<string, FormNode>();
        this.collectAllComponents(this.processedSchemaCache.components || []).forEach((component: FormNode) => {
            componentsById.set(component.id, component);
        });
        const errorsByName: Record<string, string> = {};
        const currentErrors: Record<string, string> = this.formState ? this.formState.errors : {};
        Object.keys(currentErrors).forEach((fieldId: string) => {
            const component: FormNode | undefined = componentsById.get(fieldId);
            if (component && component.name) {
                errorsByName[component.name] = currentErrors[component.id];
            }
        });
        return errorsByName;
    }

    /**
     * Returns the names of fields currently visible in the form.
     *
     * @returns {string[]} The names of visible fields.
     */
    public getVisibleFields(): string[] {
        const visibleFields: string[] = [];
        const formValues: Record<string, any> = this.formState ? this.formState.values : {};
        const nonFieldTypes: Set<string> = new Set<string>([
            'panel', 'table', 'tabs', 'card', 'message', 'staticHtml', 'button', 'splitButton'
        ]);
        const collectVisibleFields: (components: FormNode[], parentVisible: boolean) => void = (
            components: FormNode[],
            parentVisible: boolean
        ): void => {
            components.forEach((component: FormNode) => {
                const isVisible: boolean = parentVisible && component.visible !== false &&
                    ConditionalRuleEngine.isFieldVisible(component.conditions, formValues) &&
                    !ConditionalRuleEngine.isFieldHidden(component.conditions, formValues);
                if (isVisible && component.name && !nonFieldTypes.has(component.type)) {
                    visibleFields.push(component.name);
                }
                if (component.children) {
                    collectVisibleFields(component.children, isVisible);
                }
                if (component.tableCells) {
                    component.tableCells.forEach((row: FormNode[][]) => {
                        row.forEach((cell: FormNode[]) => collectVisibleFields(cell, isVisible));
                    });
                }
                if (component.tabItems) {
                    component.tabItems.forEach((tab: { header: string; content?: FormNode[] | undefined }) => {
                        if (tab.content) {
                            collectVisibleFields(tab.content, isVisible);
                        }
                    });
                }
            });
        };
        collectVisibleFields(this.processedSchemaCache.components || [], true);
        return visibleFields;
    }

    /**
     * Returns the names of fields currently hidden by visibility rules.
     *
     * @returns {string[]} The names of hidden fields.
     */
    public getHiddenFields(): string[] {
        const hiddenFields: string[] = [];
        const formValues: Record<string, any> = this.formState ? this.formState.values : {};
        const nonFieldTypes: Set<string> = new Set<string>([
            'panel', 'table', 'tabs', 'card', 'message', 'staticHtml', 'button', 'splitButton'
        ]);
        const collectHiddenFields: (components: FormNode[], parentVisible: boolean) => void = (
            components: FormNode[],
            parentVisible: boolean
        ): void => {
            components.forEach((component: FormNode) => {
                const isVisible: boolean = parentVisible && component.visible !== false &&
                    ConditionalRuleEngine.isFieldVisible(component.conditions, formValues) &&
                    !ConditionalRuleEngine.isFieldHidden(component.conditions, formValues);
                if (!isVisible && component.name && !nonFieldTypes.has(component.type)) {
                    hiddenFields.push(component.name);
                }
                if (component.children) {
                    collectHiddenFields(component.children, isVisible);
                }
                if (component.tableCells) {
                    component.tableCells.forEach((row: FormNode[][]) => {
                        row.forEach((cell: FormNode[]) => collectHiddenFields(cell, isVisible));
                    });
                }
                if (component.tabItems) {
                    component.tabItems.forEach((tab: { header: string; content?: FormNode[] | undefined }) => {
                        if (tab.content) {
                            collectHiddenFields(tab.content, isVisible);
                        }
                    });
                }
            });
        };
        collectHiddenFields(this.processedSchemaCache.components || [], true);
        return hiddenFields;
    }

    /**
     * Submits the rendered form through its native submit event.
     *
     * @returns {void}
     */
    public submitForm(): void {
        const form: HTMLFormElement | null = this.element.querySelector('form.form-renderer');
        if (form) { form.requestSubmit(); }
    }

    /**
     * Submits the rendered form through its native submit event.
     *
     * @returns {void}
     */
    public resetForm(): void {
        this.resetFormFields();
    }

    /**
     * Programmatically sets a form field's value for user edits.
     *
     * @param  {string} fieldName - The field's `name` (the schema property's `name`).
     * @param  {any} value - The new value to set.
     * @returns {void}
     */
    public setFieldValue(fieldName: string, value: any): void {
        const allComponents: FormNode[] = this.collectAllComponents(
            this.processedSchemaCache.components as FormNode[] || []
        );
        const component: FormNode | undefined = allComponents.find(
            (c: FormNode) => c.name === fieldName
        );
        if (!component) { return; }
        if (this.formState) {
            this.formState.values[component.id] = value;
        }
        const inputEl: HTMLInputElement | null = this.getInputElementByName(component.id) as HTMLInputElement | null;
        if (inputEl) {
            this.syncValueToInput(inputEl, component.id, value);
        }
        this.afterValueChange(component.id);
    }

    /**
     * @private
     * @param {HTMLInputElement | null} inputEl - The input element to sync.
     * @param {string} fieldId - The field id.
     * @param {any} value - The value to sync.
     * @returns {void}
     */
    private syncValueToInput(inputEl: HTMLInputElement | null, fieldId: string, value: any): void {
        if (!inputEl) { return; }
        try {
            const nativeInput: HTMLInputElement | null = (inputEl instanceof HTMLInputElement) ? inputEl : null;
            const isCheckable: boolean = !!nativeInput &&
                (nativeInput.type === 'checkbox' || nativeInput.type === 'radio');
            const ej2Inst: any = (inputEl as any).ej2_instances && (inputEl as any).ej2_instances[0];
            if (ej2Inst) {
                if (isCheckable && typeof ej2Inst.checked !== 'undefined') {
                    if (nativeInput && nativeInput.type === 'radio' && typeof ej2Inst.value !== 'undefined') {
                        ej2Inst.checked = String(value) === String(ej2Inst.value);
                    } else {
                        ej2Inst.checked = FormRenderer.coerceChecked(value);
                    }
                } else if (typeof ej2Inst.value !== 'undefined') {
                    ej2Inst.value = value;
                }
                return;
            }
            if (inputEl instanceof HTMLSelectElement) {
                const strValue: string = (value === null || value === undefined) ? '' : String(value);
                inputEl.value = strValue;
                if (inputEl.value !== strValue && inputEl.options.length > 0) {
                    for (let i: number = 0; i < inputEl.options.length; i++) {
                        if (inputEl.options[i as number].text === strValue) {
                            inputEl.value = inputEl.options[i as number].value;
                            break;
                        }
                    }
                }
            } else if (nativeInput && nativeInput.type === 'radio') {
                const radios: NodeListOf<HTMLInputElement> = this.element.querySelectorAll(
                    `input[type="radio"][name="${fieldId}"]`
                ) as NodeListOf<HTMLInputElement>;
                for (let i: number = 0; i < radios.length; i++) {
                    radios[i as number].checked = String(value) === radios[i as number].value;
                }
            } else if (isCheckable && nativeInput) {
                nativeInput.checked = FormRenderer.coerceChecked(value);
            } else if (typeof (inputEl as any).value !== 'undefined') {
                (inputEl as any).value = (value === null || value === undefined) ? '' : String(value);
            }
        } catch (e) { /* ignore */ }
    }

    /**
     * @private
     * @param {any} value - The value to coerce.
     * @returns {boolean} Returns the boolean coercion.
     */
    private static coerceChecked(value: any): boolean {
        if (typeof value === 'boolean') { return value; }
        if (typeof value === 'number') { return value !== 0; }
        if (typeof value === 'string') { return value !== '' && value !== 'false' && value !== '0'; }
        return !!value;
    }

    /**
     * @private
     * @param {Object} newProps - The new properties.
     * @param {Object} oldProps - The old properties.
     * @returns {void}
     */
    protected onPropertyChanged(newProps: { [key: string]: any }, oldProps: { [key: string]: any }): void {
        let reRender: boolean = false;
        if (newProps.schema !== oldProps.schema) { reRender = true; }
        if (newProps.dataModel !== oldProps.dataModel) { reRender = true; }
        if (newProps.locale !== oldProps.locale) { reRender = true; }
        if (newProps.enableRtl !== oldProps.enableRtl) { reRender = true; }
        if (newProps.layout !== oldProps.layout) { reRender = true; }
        if (newProps.customWidgetSettings !== oldProps.customWidgetSettings) { reRender = true; }
        if (!reRender) { return; }
        if (this.isReact || this.isAngular) {
            (this as any).clearTemplate();
        }
        this.refreshing = true;
        this.destroyRendered();
        this.removePreviousRoot();
        this.isInitialized = false;
        this.render();
        this.refreshing = false;
    }

    /**
     * @private
     * @returns {void}
     */
    private destroyRendered(): void {
        this.destroyWizardNavigationInstances();
        if (this.wizardStepper) {
            this.destroyRenderedInstance(this.wizardStepper);
            this.wizardStepper = null;
        }
        this.wizardContentHost = null;
        this.wizardNavigationHost = null;
        this.wizardRendererHost = null;
        this.wizardPages = [];
        this.wizardCurrentIndex = 0;
        this.wizardSubmitted = false;
        if (this.validator) {
            try { this.validator.destroy(); }
            catch (e) {
                this.trigger('failure', {
                    error: e
                } as FailureEventArgs);
            }
            this.validator = null;
        }
        this.disposeAllValidationTooltips();
        this.renderedInstances.forEach((inst: any) => {
            this.destroyRenderedInstance(inst);
        });
        this.renderedInstances = [];
        this.removePreviousRoot();
        this.inputRefs = {};
        this.groupInputs = {};
        this.tooltipRefs = {};
        this.conditionalValueApplied = {};
        this.expressionDependencyGraph = {};
        this.computedFieldNames = new Set<string>();
        this.previousFormValues = {};
        this.conditionalTriggerFieldIds = new Set<string>();
        this.consumerDependencyMap = new Map<string, Set<string>>();
        this.preservedFields = new Map<string, HTMLElement>();
        this.pendingChangedFieldIds = new Set<string>();
    }

    /**
     * @private
     * @returns {void}
     */
    private clearPersistedTabSelections(): void {
        if (typeof window === 'undefined') { return; }
        try {
            const components: FormNode[] = (this.processedSchemaCache && this.processedSchemaCache.components)
                ? (this.processedSchemaCache.components as FormNode[])
                : [];
            const allComps: FormNode[] = this.collectAllComponents(components);
            allComps.forEach((component: FormNode) => {
                if (component.type === 'tabs' && component.id) {
                    window.localStorage.removeItem('tab' + component.id);
                }
            });
        } catch {
            // ignore
        }
    }

    /**
     * @private
     * @param {string | HTMLElement | Function} template - The template to compile.
     * @returns {any} Returns the compiled template function.
     */
    private getTemplateFunction(template: string | HTMLElement | Function): any {
        let templateFn: any = null;
        try {
            if (typeof template === 'string' && (template as string).indexOf('#') !== -1 && document.querySelectorAll(template).length) {
                templateFn = compile(this.sanitizeTemplateValue(
                    (document.querySelector(template) as HTMLElement).innerHTML.trim()
                ));
            } else if (typeof template === 'string') {
                templateFn = compile(this.sanitizeTemplateValue(template));
            } else {
                templateFn = compile(template as any);
            }
        } catch (e) {
            templateFn = compile(template as any);
        }
        return templateFn;
    }

    /**
     * @private
     * @param {string} value - The value to sanitize.
     * @returns {string} Returns the sanitized value.
     */
    private sanitizeTemplateValue(value: string): string {
        if (this.enableHtmlSanitizer && typeof value === 'string') {
            try { return SanitizeHtmlHelper.sanitize(value); } catch (e) { /* swallow */ }
        }
        return value;
    }

    /**
     * Destroys the Form Renderer component and releases resources.
     *
     * @private
     * @returns {void}
     */
    public destroy(): void {
        if (this.isReact || this.isAngular) {
            (this as any).clearTemplate();
        }
        this.destroyRendered();
        this.formState = { values: {}, errors: {} };
        this.expressionEngine = null;
        this.customValidationEngine = null;
        this.clearEngineCaches();
        this.clearPersistedTabSelections();
        this.consumerDependencyMap = new Map<string, Set<string>>();
        this.preservedFields = new Map<string, HTMLElement>();
        this.conditionalTriggerFieldIds = new Set<string>();
        this.dynamicPanelStates.clear();
        this.dynamicPanelPagers.clear();
        this.dynamicPanelTabs.clear();
        this.dynamicPanelTabHeaders.clear();
        super.destroy();
    }

    /**
     * @private
     * @returns {void}
     */
    private clearEngineCaches(): void {
        if (this.expressionEngine) {
            try { this.expressionEngine.clearCache(); } catch (e) { /* swallow */ }
        }
        if (this.customValidationEngine) {
            const inner: any = (this.customValidationEngine as any).expressionEngine;
            if (inner && typeof inner.clearCache === 'function') {
                try { inner.clearCache(); } catch (e) { /* swallow */ }
            }
        }
    }
}

export default FormRenderer;
