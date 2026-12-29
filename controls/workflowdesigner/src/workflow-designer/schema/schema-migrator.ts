import { CURRENT_WORKFLOW_SCHEMA_VERSION, WorkflowDefinition } from '../models/workflow-definition';

/**
 * Compatibility and migration policy for persisted workflow JSON.
 * Unknown versions are rejected by the serializer; 1.0 is the only supported version.
 * A definition that only carries the legacy `version` field is given `schemaVersion`.
 *
 * @private
 */
export class SchemaMigrator {
    public static migrate(definition: WorkflowDefinition): WorkflowDefinition {
        if (definition.schemaVersion !== CURRENT_WORKFLOW_SCHEMA_VERSION) {
            return Object.assign({}, definition, { schemaVersion: CURRENT_WORKFLOW_SCHEMA_VERSION });
        }
        return definition;
    }
}
