import { L10n, createElement } from '@syncfusion/ej2-base';
import { PropertyGroupRenderer, PropertyGroupRendererOptions } from './property-group-renderer';
import { PropertyGroup, PropertyValues } from '../types/component-properties';
import { PropertyDefinition } from '../model/base';
import { FormNode } from '@syncfusion/ej2-form-renderer';

/* eslint-disable @typescript-eslint/no-explicit-any */

/** @private */
export interface FormSettingsModel {
    name?: string;
    width?: string;
    hideLabel?: boolean;
    size?: 'Default' | 'Small' | 'Bigger';
    floatLabelType?: 'Never' | 'Always';
    validationMode?: 'description' | 'tooltip';
    descriptionPosition?: 'top' | 'bottom';
    tooltipPosition?: 'TopLeft' | 'TopCenter' | 'TopRight' | 'BottomLeft' | 'BottomCenter' | 'BottomRight' |
    'LeftTop' | 'LeftCenter' | 'LeftBottom' | 'RightTop' | 'RightCenter' | 'RightBottom';
    showProgressbar?: boolean;
    progressbarPosition?: 'Top' | 'Bottom';
    thankYouPageContent?: string;
    showThankYouPage?: boolean;
    showRestartButton?: boolean;
    restartButton?: Array<{
        label: string;
        type?: 'button' | 'submit' | 'reset';
        style?: 'primary' | 'flat' | 'information' | 'error' | 'success' | 'warning';
        iconCss?: string;
        iconPosition?: 'Left' | 'Right';
        disabled?: boolean;
    }>;
    [key: string]: any;
}

/** @private */
export interface FormSettingsPanelOptions {
    host: HTMLElement;
    settings: FormSettingsModel;
    formSettingsConfig: { groups: PropertyGroup[] };
    l10n: L10n;
    locale?: string;
    mode?: 'Simple' | 'Developer';
    formSchema?: any;
    availableFields?: FormNode[];
    onSave: (settings: FormSettingsModel, key?: string) => void;
}

/** @private */
interface GroupInstances {
    groupHost: HTMLElement;
    instances: Map<string, any>;
}

/** @private */
export class FormSettingsPanel {

    private host: HTMLElement;
    private settings: FormSettingsModel;
    private formSettingsConfig: { groups: PropertyGroup[] };
    private l10n: L10n;
    private locale: string;
    private mode: 'Simple' | 'Developer' | undefined;
    private formSchema: any;
    private availableFields: FormNode[] | undefined;
    private onSave: (settings: FormSettingsModel, key?: string) => void;
    private groups: GroupInstances[];
    private headerEl: HTMLElement | null;
    private destroyed: boolean;

    constructor(opts: FormSettingsPanelOptions) {
        this.host = opts.host;
        this.settings = Object.assign({ validationMode: 'description' }, opts.settings || {});
        this.formSettingsConfig = opts.formSettingsConfig || { groups: [] };
        this.l10n = opts.l10n;
        this.locale = opts.locale || 'en-US';
        this.mode = opts.mode;
        this.formSchema = opts.formSchema;
        this.availableFields = opts.availableFields;
        this.onSave = opts.onSave;
        this.groups = [];
        this.headerEl = null;
        this.destroyed = false;
    }

    // eslint-disable-next-line valid-jsdoc
    /** @private */
    public render(): void {
        if (this.destroyed) { return; }
        const previousSection: HTMLElement | null =
            this.host.querySelector('.form-properties-section') as HTMLElement;
        const scrollTop: number = previousSection ? previousSection.scrollTop : 0;
        this.disposeAll();
        this.host.innerHTML = '';

        this.headerEl = createElement('div', { className: 'sidebar-header' });
        const headerHeading: HTMLElement = createElement('h3', {
            attrs: { 'id': 'form-settings-heading' }
        });
        headerHeading.textContent = this.l10n.getConstant('formsettings') || 'Form settings';
        this.headerEl.appendChild(headerHeading);
        this.host.appendChild(this.headerEl);

        const body: HTMLElement = createElement('div', {
            className: 'form-settings property-content',
            attrs: { 'role': 'region', 'aria-labelledby': 'form-settings-heading' }
        });
        this.host.appendChild(body);

        const section: HTMLElement = createElement('div', {
            className: 'form-properties-section fb-scrollbar',
            attrs: { 'aria-label': this.l10n.getConstant('formsettings') || 'Form settings' },
            styles: 'overflow-y: auto;'
        });
        body.appendChild(section);

        const groups: PropertyGroup[] = this.getVisibleGroups();
        groups.forEach((group: PropertyGroup, index: number) => {
            const properties: PropertyDefinition[] = group.properties.filter((property: PropertyDefinition): boolean => {
                if (property.key === 'progressbarPosition') {
                    return this.settings.showProgressbar === true;
                }
                if (property.key === 'thankYouPageContent') {
                    return this.settings.showThankYouPage === true;
                }
                if (property.key === 'restartButton') {
                    return this.settings.showRestartButton === true;
                }
                return true;
            });
            const isLast: boolean = index === (groups.length - 1);
            const groupContainer: HTMLElement = createElement('div', {
                attrs: {
                    'role': 'group',
                    'aria-labelledby': `settings-group-${index}`
                }
            });
            const groupHeader: HTMLElement = createElement('h4', {
                attrs: { 'id': `settings-group-${index}` },
                styles: 'margin: 14px 12px 0 12px; font-weight: 600;'
            });
            groupHeader.textContent = group.name ? this.l10n.getConstant(group.name.toLowerCase()) || group.name : '';
            groupContainer.appendChild(groupHeader);

            const groupHost: HTMLElement = createElement('div', {
                className: 'form-settings-group',
                attrs: { 'data-group-name': group.name }
            });
            groupContainer.appendChild(groupHost);

            const rendererOpts: PropertyGroupRendererOptions = {
                groupName: group.name as string,
                properties: properties,
                host: groupHost,
                existingValues: this.settings as PropertyValues,
                initialValues: this.settings as PropertyValues,
                onChange: (key: string, value: any) => this.handlePropertyChange(key, value),
                l10n: this.l10n,
                locale: this.locale,
                mode: this.mode,
                formSchema: this.formSchema,
                availableFields: this.availableFields
            };
            const instances: Map<string, any> = PropertyGroupRenderer.render(rendererOpts);
            const restartButtonGroup: HTMLElement | null =
                groupHost.querySelector('[data-property-key="restartButton"]') as HTMLElement;
            if (restartButtonGroup) {
                restartButtonGroup.classList.add('restart-button-group');
            }
            this.groups.push({ groupHost, instances });

            if (!isLast) {
                const divider: HTMLElement = createElement('div', {
                    attrs: { 'aria-hidden': 'true' },
                    styles: 'margin: 0; padding: 0; border-bottom: 1px solid rgb(var(--sf-color-line-color));'
                });
                groupContainer.appendChild(divider);
            }

            section.appendChild(groupContainer);
        });
        section.scrollTop = scrollTop;
    }

    // eslint-disable-next-line valid-jsdoc
    /**
     * @private
     */
    public destroy(): void {
        if (this.destroyed) { return; }
        this.destroyed = true;
        this.disposeAll();
        this.host.innerHTML = '';
        this.headerEl = null;
    }

    private handlePropertyChange(key: string, value: any): void {
        const newSettings: FormSettingsModel = { ...this.settings, [key]: value };
        if (key === 'validationMode') {
            if (value === 'tooltip') {
                delete newSettings.descriptionPosition;
                newSettings.tooltipPosition = this.settings.validationMode === 'tooltip'
                    ? this.settings.tooltipPosition || 'BottomLeft'
                    : 'BottomLeft';
            } else {
                delete newSettings.tooltipPosition;
                delete newSettings.descriptionPosition;
            }
        }
        this.settings = newSettings;
        this.onSave(newSettings, key);
        if (key === 'validationMode') {
            setTimeout((): void => this.render(), 0);
        }
        if (key === 'showProgressbar' || key === 'showThankYouPage' || key === 'showRestartButton') {
            this.render();
        }
    }

    private getVisibleGroups(): PropertyGroup[] {
        const positionKey: string = this.settings.validationMode === 'tooltip'
            ? 'tooltipPosition' : 'descriptionPosition';
        return (this.formSettingsConfig.groups || []).map((group: PropertyGroup) => {
            if (group.name !== 'Validation') {
                return group;
            }
            return {
                ...group,
                properties: group.properties.filter((property: PropertyDefinition) =>
                    property.key === 'validationMode' || property.key === positionKey)
            };
        });
    }


    private disposeAll(): void {
        this.groups.forEach((entry: GroupInstances) => {
            PropertyGroupRenderer.destroy(entry.instances);
            if (entry.groupHost.parentElement) {
                entry.groupHost.parentElement.removeChild(entry.groupHost);
            }
        });
        this.groups = [];
    }
}
