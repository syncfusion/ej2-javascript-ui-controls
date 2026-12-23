/**
 * Checklist extension.
 *
 * Adds the headless task-list schema. The Checklist action itself is routed by
 * the list plugin, so load `listExtension` with this extension.
 */

import { ExtensionDefinition, taskListExtension } from '@syncfusion/ej2-headless-editor';
import { EditorExtensionDefinition, defineExtensionExport } from '../define';

/**
 * Returns the checklist definition. Checklist has no RTE plugin of its own.
 *
 * @returns {ExtensionDefinition<Object>} Checklist extension.
 */
function createChecklistExtension(): ExtensionDefinition<Object> {
    return taskListExtension;
}

/**
 * Checklist extension. Pass it in `extensions` together with `listExtension`.
 */
export const checklistExtension: EditorExtensionDefinition = defineExtensionExport(taskListExtension, createChecklistExtension);
