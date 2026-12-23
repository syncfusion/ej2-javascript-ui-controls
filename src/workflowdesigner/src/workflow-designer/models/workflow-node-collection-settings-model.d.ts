import { ChildProperty, Collection, Property } from '@syncfusion/ej2-base';import { WorkflowTriggerStepType, WorkflowActionStepType, WorkflowFlowStepType } from './workflow-enums';import { WorkflowHumanStepType, WorkflowAIStepType, WorkflowOutputStepType } from './workflow-enums';import { WorkflowCustomStepDefinition } from './workflow-custom-step';import { WorkflowCustomStepDefinitionModel } from './workflow-custom-step-model';

/**
 * Interface for a class WorkflowStepPaletteSettings
 */
export interface WorkflowStepPaletteSettingsModel {

    /**
     * Defines whether the step palette is available. When `false`, users can't add steps from the
     * canvas and the AddStep commands are disabled.
     *
     * @default true
     */
    visible?: boolean;

    /**
     * Defines which steps the Triggers category of the step palette shows (ManualTrigger, ScheduledTrigger, WebhookTrigger and FormInputTrigger).
     * When not set, every step of the category is shown, including steps added in later versions.
     * When set to an array, only the listed steps are shown, and steps added later stay hidden until
     * they are listed. An empty array hides the Triggers category. Steps already in a workflow are not affected.
     *
     * @default undefined
     */
    triggerSteps?: WorkflowTriggerStepType[];

    /**
     * Defines which steps the Actions category of the step palette shows (SetVariable, Filter, Sort and ApiRequest).
     * When not set, every step of the category is shown, including steps added in later versions.
     * When set to an array, only the listed steps are shown, and steps added later stay hidden until
     * they are listed. An empty array hides the Actions category. Steps already in a workflow are not affected.
     *
     * @default undefined
     */
    actionSteps?: WorkflowActionStepType[];

    /**
     * Defines which steps the Flow category of the step palette shows (Delay, Condition, Switch and Loop).
     * When not set, every step of the category is shown, including steps added in later versions.
     * When set to an array, only the listed steps are shown, and steps added later stay hidden until
     * they are listed. An empty array hides the Flow category. Steps already in a workflow are not affected.
     *
     * @default undefined
     */
    flowSteps?: WorkflowFlowStepType[];

    /**
     * Defines which steps the Human category of the step palette shows (Approve and Notify).
     * When not set, every step of the category is shown, including steps added in later versions.
     * When set to an array, only the listed steps are shown, and steps added later stay hidden until
     * they are listed. An empty array hides the Human category. Steps already in a workflow are not affected.
     *
     * @default undefined
     */
    humanSteps?: WorkflowHumanStepType[];

    /**
     * Defines which steps the AI category of the step palette shows (AI).
     * When not set, every step of the category is shown, including steps added in later versions.
     * When set to an array, only the listed steps are shown, and steps added later stay hidden until
     * they are listed. An empty array hides the AI category. Steps already in a workflow are not affected.
     *
     * @default undefined
     */
    aiSteps?: WorkflowAIStepType[];

    /**
     * Defines which steps the Output category of the step palette shows (Formatter and End).
     * When not set, every step of the category is shown, including steps added in later versions.
     * When set to an array, only the listed steps are shown, and steps added later stay hidden until
     * they are listed. An empty array hides the Output category. Steps already in a workflow are not affected.
     *
     * @default undefined
     */
    outputSteps?: WorkflowOutputStepType[];

    /**
     * Defines the custom steps shown in the Custom category of the step palette. The category is
     * hidden when no custom step is defined.
     *
     * @default []
     */
    customSteps?: WorkflowCustomStepDefinition[];

}