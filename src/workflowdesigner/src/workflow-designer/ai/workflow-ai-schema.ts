import { WorkflowStepType } from '../models/workflow-enums';
import { CURRENT_WORKFLOW_SCHEMA_VERSION } from '../models/workflow-definition';
import { PortResolver } from '../mapping/port-resolver';
import { AI_STEP_FIELDS } from './workflow-ai-contract';

/**
 * @private
 */
export interface WorkflowAISchema {
    workflow: Record<string, unknown>;
    steps: Record<string, unknown>;
    connections: Record<string, unknown>;
    rules: string[];
}

const conditionRule: Record<string, unknown> = {
    type: 'object',
    required: ['valueType', 'operator'],
    properties: {
        field: { type: 'string', expression: true },
        valueType: { enum: ['String', 'Array', 'Number', 'Date', 'Boolean'] },
        operator: { enum: ['Equal', 'NotEqual', 'Contains', 'NotContains', 'StartsWith', 'EndsWith', 'GreaterThan', 'LessThan', 'GreaterThanOrEqual', 'LessThanOrEqual', 'IsEmpty', 'IsNotEmpty', 'In', 'NotIn'] },
        value: { type: ['string', 'number', 'boolean', 'array', 'null'], expression: true }
    }
};

const keyValue: Record<string, unknown> = {
    type: 'object', required: ['key', 'value'],
    properties: { key: { type: 'string' }, value: { type: 'string', expression: true } }
};

/**
 * Form Input field (FormInputTrigger `props.fields` entries). Mirrors
 * `WorkflowInputFieldModel`: `name` and `type` are required by the
 * validator (`FORM_FIELD_NAME` / `FORM_FIELD_TYPE`), DropDown-like
 * types additionally require non-empty `options` (`FORM_FIELD_OPTIONS`).
 * @private
 */
const formInputField: Record<string, unknown> = {
    type: 'object', required: ['name', 'type'],
    properties: {
        name: { type: 'string' },
        type: { enum: ['TextBox', 'TextArea', 'Number', 'Date', 'Password', 'Email', 'DropDown', 'CheckBoxes', 'RadioButton'] },
        label: { type: 'string' },
        placeholder: { type: 'string' },
        required: { type: 'boolean' },
        options: { type: 'array', items: { type: 'string' }, requiredWhen: { type: ['DropDown', 'CheckBoxes', 'RadioButton'] } },
        defaultValue: { type: ['string', 'number', 'boolean'] }
    }
};

/**
 * Approval request detail (Approve `props.requestFields` entries).
 * Mirrors `ApprovalRequestField` — the validator rejects Approve steps
 * with an empty `requestFields` array (`APPROVE_REQUEST_FIELDS`).
 * @private
 */
const approvalRequestField: Record<string, unknown> = {
    type: 'object', required: ['label', 'value'],
    properties: {
        label: { type: 'string' },
        value: { type: 'string', expression: true }
    }
};

/**
 * Reviewer reference (Approve `props.reviewers` entries).
 * @private
 */
const reviewerRef: Record<string, unknown> = {
    type: 'object', required: ['type', 'value'],
    properties: {
        type: { enum: ['User', 'Role', 'Group', 'Email'] },
        value: { type: 'string', expression: true }
    }
};

/**
 * Step output field (Loop `itemFields`, AI `responseFields` entries).
 * Mirrors `WorkflowOutputField`.
 * @private
 */
const outputField: Record<string, unknown> = {
    type: 'object', required: ['name', 'type'],
    properties: {
        name: { type: 'string' },
        label: { type: 'string' },
        type: { enum: ['String', 'Number', 'Boolean', 'Array', 'Object', 'Json'] },
        description: { type: 'string' }
    }
};

/**
 * Builds one step entry. Output ports come from `PortResolver` (the single
 * source of truth for ports) unless the step has data-driven ports, in which
 * case the caller passes a description instead.
 *
 * @param {WorkflowStepType} stepType The step type.
 * @param {Record<string, unknown>} properties The step properties.
 * @param {string[]} required The required property names.
 * @param {string[]} [dynamicOutputs] Optional explicit output ports.
 * @returns {Record<string, unknown>} The step schema.
 */
function step(
    stepType: WorkflowStepType,
    properties: Record<string, unknown>,
    required: string[],
    dynamicOutputs?: string[]
): Record<string, unknown> {
    return {
        required,
        properties,
        ports: { input: ['input'], outputs: dynamicOutputs || PortResolver.getOutputPorts({ stepType }) },
        commonFields: AI_STEP_FIELDS
    };
}

/**
 * @private
 *
 * @returns {WorkflowAISchema} Workflow AI Schema.
 */
export function createWorkflowAISchema(): WorkflowAISchema {
    const steps: Record<string, unknown> = {
        ManualTrigger: { required: [], properties: {}, ports: { input: [], outputs: PortResolver.getOutputPorts({ stepType: 'ManualTrigger' }) } },
        ScheduledTrigger: {
            required: ['scheduleType'],
            properties: {
                scheduleType: { enum: ['Once', 'Recurring', 'Cron'] },
                startDateTime: { type: 'date-time', requiredWhen: { scheduleType: ['Once', 'Recurring'] } },
                interval: { type: 'number', minimum: 1, requiredWhen: { scheduleType: 'Recurring' } },
                intervalUnit: { enum: ['Minutes', 'Hours', 'Days', 'Weeks', 'Months'], requiredWhen: { scheduleType: 'Recurring' } },
                endDateTime: { type: 'date-time', optionalWhen: { scheduleType: 'Recurring' } },
                maxOccurrences: { type: 'number', minimum: 1, optionalWhen: { scheduleType: 'Recurring' } },
                cronExpression: { type: 'string', requiredWhen: { scheduleType: 'Cron' } }
            },
            ports: { input: [], outputs: PortResolver.getOutputPorts({ stepType: 'ManualTrigger' }) }
        },
        WebhookTrigger: {
            required: ['method', 'path'],
            properties: {
                method: { enum: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'] },
                path: { type: 'string' },
                authMode: { enum: ['None', 'Basic', 'ApiKeyHeader', 'Bearer', 'HmacSha256', 'Custom'] },
                authRef: { type: 'string' },
                authHeaderName: { type: 'string' },
                authSignatureHeaderName: { type: 'string' },
                responseMode: { enum: ['Immediate'] },
                responseCode: { type: 'number' },
                responseBody: { type: 'string', expression: true },
                payloadSchema: { type: 'array', items: formInputField  }
            },
            ports: { input: [], outputs: PortResolver.getOutputPorts({ stepType: 'ManualTrigger' }) }
        },
        FormInputTrigger: {
            required: ['fields'], properties: { formTitle: { type: 'string' }, fields: { type: 'array', items: formInputField, minItems: 1 } },
            ports: { input: [], outputs: PortResolver.getOutputPorts({ stepType: 'ManualTrigger' }) }
        },
        SetVariable: step('SetVariable', { variables: { type: 'array', items: { type: 'object', required: ['variableName'], properties: { variableName: { type: 'string' }, value: { type: 'string', expression: true }, isMathOperation: { type: 'boolean' }, firstValue: { type: 'string', expression: true }, secondValue: { type: 'string', expression: true }, operator: { enum: ['Add', 'Subtract', 'Multiply', 'Divide', 'Modulo', 'Power'] } } } } }, ['variables']),
        Filter: step('Filter', { itemsPath: { type: 'string', expression: true }, conditionLogic: { enum: ['AND', 'OR'] }, conditions: { type: 'array', items: conditionRule } }, ['itemsPath', 'conditions']),
        Sort: step('Sort', { itemsPath: { type: 'string', expression: true }, sortBy: { type: 'string', expression: true }, sortDirection: { enum: ['Ascending', 'Descending'] } }, ['itemsPath', 'sortBy', 'sortDirection']),
        ApiRequest: step('ApiRequest', { method: { enum: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'] }, url: { type: 'string', expression: true }, headers: { type: 'array', items: keyValue }, queryParams: { type: 'array', items: keyValue }, bodyType: { enum: ['Json', 'Text', 'Expression'] }, body: { type: ['string', 'object'], expression: true, requiredWhen: { bodyType: ['Json', 'Text', 'Expression'] } }, authRef: { type: 'string' } }, ['method', 'url']),
        Delay: step('Delay', { delayType: { enum: ['Fixed', 'Until', 'Dynamic'] }, duration: { type: 'number', minimum: 0, requiredWhen: { delayType: 'Fixed' } }, timeUnit: { enum: ['Seconds', 'Minutes', 'Hours', 'Days'], requiredWhen: { delayType: 'Fixed' } }, untilDateTime: { type: 'date-time', requiredWhen: { delayType: 'Until' } }, dynamicCondition: { type: 'array', items: conditionRule, requiredWhen: { delayType: 'Dynamic' } }, dynamicConditionLogic: { enum: ['AND', 'OR'] }, dynamicDuration: { type: 'number', minimum: 0 }, dynamicTimeUnit: { enum: ['Seconds', 'Minutes', 'Hours', 'Days'] } }, ['delayType']),
        Condition: step('Condition', { conditionLogic: { enum: ['AND', 'OR'] }, conditions: { type: 'array', items: conditionRule } }, ['conditions'], ['true', 'false']),
        Switch: step('Switch', { branches: { type: 'array', items: { type: 'object', required: ['branchName', 'condition'], properties: { branchName: { type: 'string' }, condition: conditionRule } } }, defaultBranch: { type: 'string', default: 'default' } }, ['branches'], ['<each branches[].branchName>', '<defaultBranch>']),
        Loop: step('Loop', { itemsPath: { type: 'string', expression: true }, itemFields: { type: 'array', items: outputField }, maxIterations: { type: 'number', minimum: 1, default: 10 } }, ['itemsPath']),
        Approve: step('Approve', { reviewers: { type: 'array', items: reviewerRef, minItems: 1 }, requestMessage: { type: 'string', expression: true }, requestFields: { type: 'array', items: approvalRequestField, minItems: 1 } }, ['reviewers', 'requestMessage', 'requestFields']),
        Notify: step('Notify', { channel: { enum: ['Email', 'Sms', 'Push', 'Teams', 'Slack', 'Webhook', 'Custom'] }, message: { type: 'string', expression: true }, to: { type: 'string', requiredWhen: { channel: 'Email' } }, cc: { type: 'string' }, phoneNumber: { type: 'string', requiredWhen: { channel: 'Sms' } }, deviceToken: { type: 'string', requiredWhen: { channel: 'Push' } }, userId: { type: 'string' }, channelId: { type: 'string', requiredWhen: { channel: ['Teams', 'Slack'] } }, mentionUsers: { type: 'array' }, webhookUrl: { type: 'string', requiredWhen: { channel: 'Webhook' } }, method: { enum: ['POST', 'PUT', 'PATCH'] }, headers: { type: 'array', items: keyValue }, body: { type: ['string', 'object'] }, target: { type: 'string', requiredWhen: { channel: 'Custom' } }, subject: { type: 'string' } }, ['channel', 'message']),
        AI: step('AI', { provider: { enum: ['Gemini', 'OpenAI', 'Claude'] }, model: { type: 'string' }, credentialRef: { type: 'string', secret: true }, systemPrompt: { type: 'string' }, prompt: { type: 'string', expression: true }, outputFormat: { enum: ['Text', 'Json', 'Markdown'] }, timeoutSeconds: { type: 'number', minimum: 1, default: 30 }, responseFields: { type: 'array', items: outputField }, serverUrl: { type: 'string', expression: true } }, ['prompt', 'outputFormat']),
        Formatter: step('Formatter', { inputSource: { enum: ['PreviousStep', 'ContextPath'] }, sourcePath: { type: 'string', expression: true, requiredWhen: { inputSource: 'ContextPath' } }, format: { enum: ['Text', 'JSON', 'Markdown', 'Table'] } }, ['inputSource', 'format']),
        // Custom steps are described by the host's custom step definitions (`customSteps` in the request), not here.
        Custom: step('Custom', {}, []),
        End: { required: [], properties: {}, ports: { input: ['input'], outputs: PortResolver.getOutputPorts({ stepType: 'End' }) } }
    };

    const allowedStepTypes: WorkflowStepType[] = Object.keys(steps) as WorkflowStepType[];
    return {
        workflow: {
            type: 'object', required: ['schemaVersion', 'name', 'workflowSteps', 'workflowConnections', 'stickyNotes'],
            properties: { schemaVersion: { const: CURRENT_WORKFLOW_SCHEMA_VERSION }, name: { type: 'string' }, workflowSteps: { type: 'array', allowedStepTypes }, workflowConnections: { type: 'array' }, stickyNotes: { type: 'array' } }
        },
        steps,
        connections: {
            required: ['id', 'sourceStepId', 'targetStepId', 'sourcePort', 'targetPort'],
            properties: { id: { type: 'string' }, sourceStepId: { type: 'string' }, targetStepId: { type: 'string' }, sourcePort: { type: 'string' }, targetPort: { const: 'input' }, label: { type: 'string' } },
            rules: ['targetPort is always input', 'sourcePort must be declared by source step', 'triggers cannot have incoming connections', 'End cannot have outgoing connections']
        },
        rules: [
            'Use unique non-empty step and connection ids.',
            'Position {x,y} is optional. Never include size, width, height, appearance, stateAppearance, connector styling, or any other layout or rendering property; the designer applies its own defaults.',
            'Use only documented props and exact case-sensitive enum values.',
            'Do not include undefined values or secrets.',
            'Return a complete workflow object, never markdown or commentary.',
            'AI steps need provider and model when executionSettings.aiConnectionMode is Inline, and serverUrl when it is Reference. Do not set a mode prop.',
            'Plain-text AI output means outputFormat "Text". Do not add responseFields unless the user asked for structured JSON fields — responseFields forces JSON output.',
            'AI credentialRef must be an empty string unless the user explicitly supplied a workflow credential. Never copy the AI Assist credential into step props.',
            'FormInputTrigger fields: every field needs a non-empty unique name and an exact type enum (TextBox, TextArea, Number, Date, Password, Email, DropDown, CheckBoxes, RadioButton); DropDown, CheckBoxes, and RadioButton fields also need a non-empty options array.',
            'Approve steps must include a non-empty reviewers array ({type: User|Role|Group|Email, value}), a non-empty requestMessage, and a non-empty requestFields array ({label, value}) — infer sensible values from the workflow description when the user did not specify them.',
            'Never emit two connections with the same (sourceStepId, sourcePort); parallel branches must use distinct output ports of a multi-output step, and single-output steps may not fan out to multiple targets.'
        ]
    };
}

/**
 * @private
 */
export interface CompactWorkflowSchema {
    /** Shared sub-shapes, referenced as `$name` from the step table. */
    defs: Record<string, string>;
    /** Per step type: output ports, required props and a one-line shape for every prop. */
    steps: Record<string, { in: boolean; out: string[]; req: string[]; props: Record<string, string> }>;
}

/**
 * Shared sub-shapes. They are the very objects reused by the full schema, so the compact view can name them
 * once instead of repeating them in every step that uses them.
 */
const SHARED_SHAPES: [Record<string, unknown>, string][] = [
    [conditionRule, '$cond'], [keyValue, '$kv'], [formInputField, '$field'], [approvalRequestField, '$reqField'],
    [reviewerRef, '$reviewer'], [outputField, '$out']
];

function describeShape(node: unknown, defs: Record<string, string>, top: boolean): string {
    if (!node || typeof node !== 'object') {
        return 'any';
    }
    const record: Record<string, unknown> = node as Record<string, unknown>;
    if (!top) {
        for (let i: number = 0; i < SHARED_SHAPES.length; i++) {
            if (SHARED_SHAPES[parseInt(i.toString(), 10)][0] === node) {
                const name: string = SHARED_SHAPES[parseInt(i.toString(), 10)][1];
                if (!defs[`${name}`]) {
                    defs[`${name}`] = '';
                    defs[`${name}`] = describeShape(node, defs, true);
                }
                return name;
            }
        }
    }
    if (Array.isArray(record.enum)) {
        return (record.enum as unknown[]).join('|');
    }
    if (record.const !== undefined) {
        return String(record.const);
    }
    let text: string;
    if (record.properties && typeof record.properties === 'object') {
        const required: string[] = Array.isArray(record.required) ? record.required as string[] : [];
        const properties: Record<string, unknown> = record.properties as Record<string, unknown>;
        text = '{' + Object.keys(properties).map((key: string) =>
            key + (required.indexOf(key) !== -1 ? '*' : '') + ':' + describeShape(properties[`${key}`], defs, false)).join(',') + '}';
    } else if (record.type === 'array') {
        text = '[' + (record.items ? describeShape(record.items, defs, false) : 'any') + ']';
    } else {
        text = Array.isArray(record.type) ? (record.type as string[]).join('|') : String(record.type || 'any');
    }
    if (record.expression === true) {
        text += '(expr)';
    }
    if (record.requiredWhen && typeof record.requiredWhen === 'object') {
        const when: Record<string, unknown> = record.requiredWhen as Record<string, unknown>;
        text += ' required when ' + Object.keys(when).map((key: string) => key + '=' + String(when[`${key}`])).join(',');
    }
    return text;
}

/**
 * Compact, de-duplicated view of the workflow schema that is sent to the AI provider. It keeps everything the
 * model needs (step types, output ports, required props, enum values) and drops metadata the model cannot use.
 *
 * @returns {CompactWorkflowSchema} The compact schema.
 * @private
 */
export function createCompactWorkflowSchema(): CompactWorkflowSchema {
    const full: WorkflowAISchema = createWorkflowAISchema();
    const defs: Record<string, string> = {};
    const steps: CompactWorkflowSchema['steps'] = {};
    Object.keys(full.steps).forEach((type: string) => {
        const spec: Record<string, unknown> = full.steps[`${type}`] as Record<string, unknown>;
        const properties: Record<string, unknown> = (spec.properties || {}) as Record<string, unknown>;
        const ports: { input: string[]; outputs: string[] } = spec.ports as { input: string[]; outputs: string[] };
        const props: Record<string, string> = {};
        Object.keys(properties).forEach((key: string) => {
            props[`${key}`] = describeShape(properties[`${key}`], defs, false);
        });
        steps[`${type}`] = { in: ports.input.length > 0, out: ports.outputs, req: (spec.required || []) as string[], props };
    });
    return { defs, steps };
}
