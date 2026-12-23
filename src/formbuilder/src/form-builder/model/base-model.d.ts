import { Property, ChildProperty, EmitType, Event } from '@syncfusion/ej2-base';import { PaletteItem } from '../types/form-schema';import { FieldProperties, FormSettings, LayoutNode } from '@syncfusion/ej2-form-renderer';import { PromptRequestEventArgs, ResponseEventArgs, ToolbarSettings, PromptToolbarSettings, ResponseToolbarSettings, Prompt } from '@syncfusion/ej2-interactive-chat';
import {FormWidgetType} from "./base";

/**
 * Interface for a class ToolboxItemSetting
 */
export interface ToolboxItemSettingModel {

    /**
     * Specifies the template content to be used.
     *
     * @default null
     * @angularType string | object
     * @reactType string | function | JSX.Element
     * @vueType string | function
     * @aspType string
     */
    template?: string | HTMLElement | Function;

    /**
     * Specifies the Form Builder component type that this toolbox entry customizes.
     *
     * @default ''
     */
    type?: FormWidgetType;

    /**
     * Specifies a stable identifier that is persisted in the field schema,
     * allowing a downstream Form Renderer to resolve the matching custom-template
     * implementation when the schema is re-imported.
     *
     * @default ''
     */
    templateId?: string;

}

/**
 * Interface for a class AIAssistantHeaderToolbarSettings
 */
export interface AIAssistantHeaderToolbarSettingsModel {

}

/**
 * Interface for a class AIAssistantPromptToolbarSettings
 */
export interface AIAssistantPromptToolbarSettingsModel {

}

/**
 * Interface for a class AIAssistantResponseToolbarSettings
 */
export interface AIAssistantResponseToolbarSettingsModel {

}

/**
 * Interface for a class AIAssistantPrompt
 */
export interface AIAssistantPromptModel {

}

/**
 * Interface for a class AIAssistantSettings
 */
export interface AIAssistantSettingsModel {

    /**
     * Enables or disables the AI Assistance functionality in the Form Builder.
     *
     * @default false
     */
    enable?: boolean;

    /**
     * Specifies the template for the banner in the AI Assistant component.
     * Represents the content or layout used to render the banner. Can be a string or a function.
     *
     * @default null
     */
    bannerTemplate?: string | Function;

    /**
     * Configures the toolbar in the header section of the AI Assistant interface.
     * Allows customization of toolbar items, appearance, and behavior.
     *
     * @default null
     */
    headerToolbarSettings?: AIAssistantHeaderToolbarSettingsModel;

    /**
     * Specifies the placeholder text shown in the AI prompt textarea.
     *
     * @default ''
     */
    placeholder?: string;

    /**
     * Configures the toolbar in the prompt editor section.
     * Allows customization of toolbar items, appearance, and behavior for the input area.
     *
     * @default null
     */
    promptToolbarSettings?: AIAssistantPromptToolbarSettingsModel;

    /**
     * Defines the collection of predefined prompts and their corresponding responses.
     * These prompts can be presented to the user as quick-access options.
     *
     * @default null
     */
    prompts?: AIAssistantPromptModel[];

    /**
     * Configures the toolbar in the AI response viewer section.
     * Allows customization of toolbar items, appearance, and behavior for the response area.
     *
     * @default null
     */
    responseToolbarSettings?: AIAssistantResponseToolbarSettingsModel;

    /**
     * Defines suggestion prompts displayed to the user as guidance.
     * These suggestions help users understand what kinds of queries they can make.
     *
     * @default null
     */
    promptSuggestions?: string[];

    /**
     * Triggers when the user clicks the stop responding button in the AI Assistant.
     * This event helps to cancel the ongoing AI Query request when the stopResponding button is clicked.
     *
     * @event stopRespondingClick
     */
    stopRespondingClick?: EmitType<ResponseEventArgs>;

}