import { WorkflowStep } from './workflow-step';

/**
 * Defines the execution state of a workflow step, as passed to `stepTemplate`:
 * `'Idle'` before the step runs, `'Running'` while it runs, then `'Completed'` or `'Failed'`.
 */
export type WorkflowStepState = 'Idle' | 'Running' | 'Completed' | 'Failed';

/**
 * Defines the arguments passed to the `stepTemplate` function.
 */
export interface WorkflowStepTemplateArgs {
    /**
     * Defines the workflow step being rendered, with its latest name, props, custom props,
     * size and appearance.
     */
    step: WorkflowStep;

    /**
     * Defines the current execution state of the step.
     */
    state: WorkflowStepState;
}
