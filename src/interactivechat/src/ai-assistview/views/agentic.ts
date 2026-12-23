/**
 * Agentic message parts: clarifying questions, plans (todo lists), agent runs and handoffs, generated interfaces (cards and
 * forms), proposed changes (diffs), checkpoints and steering notes. Pure render functions: (data, context, UI state) → element.
 * User input is kept in `PartUiState.drafts` so a re-render while the response streams never loses it.
 */
import { Context } from './context';
import { PartUiState, draftOf, markdown, glyph } from './parts';
import { diffView, diffStatsBadge } from './diff-view';
import { h, icon, button, iconButton, Child } from '../dom/util';
import { waitingIndicator } from './waiting';
import { isSafeUrl } from '../core/security';
import { formatDuration } from '../core/format';
import {
    MessageNode, QuestionPart, QuestionOption, PlanPart, PlanItem, Part, Info,
    HandoffPart, UiPart, UiField, UiAction, DiffPart, CheckpointPart, SteerPart,
    Connector
} from '../core/types';

/** Draft of a clarifying question. */
export interface QuestionDraft {
    selected: string[];
    text: string;
}

/** Draft of a plan being edited. */
export interface PlanDraft {
    items: string[];
    feedback: string;
}

/**
 * Agent badge (two letters on the agent color).
 *
 * @param {Info} a - Agent.
 * @param {boolean} large - 36 px variant.
 * @returns {HTMLElement} Badge.
 */
export function agentGlyph(a: Info, large?: boolean): HTMLElement {
    const initials: string = a.glyph || (a.name || a.id || '?').split(/\s+/).map((w: string): string => w[0] || '').join('').slice(0, 2).toUpperCase();
    return glyph({ id: a.id, name: a.name, glyph: initials, color: a.color || '#6b7280', tools: [] } as Connector, large);
}

/**
 * Speaker line above an assistant message answered by an agent.
 *
 * @param {Context} ctx - Context.
 * @param {string} agentId - Agent id.
 * @returns {HTMLElement} Speaker line.
 */
export function agentSpeaker(ctx: Context, agentId: string): HTMLElement {
    const item: Info = ctx.agent(agentId);
    return h('div', 'e-assist-agent-speaker', null, [agentGlyph(item), h('b', null, null, [item.name]),
        item.description ? h('small', null, null, [item.description]) : null]);
}

// ------------------------------------------------------------------ question

/**
 * Text of the answer of a question (the chosen options and the typed answer).
 *
 * @param {Context} ctx - Context.
 * @param {QuestionPart} p - Question.
 * @returns {string} Answer text.
 */
function questionAnswerText(ctx: Context, p: QuestionPart): string {
    const item2: QuestionPart['answer'] = p.answer || { selected: [] };
    const labels: string[] = (p.options || []).filter((o: QuestionOption): boolean => item2.selected.indexOf(o.id) > -1)
        .map((o: QuestionOption): string => o.label);
    if (item2.text) {
        labels.push(item2.text);
    }
    return labels.join(', ');
}

/**
 * Clarifying question (`Question.Root`): options (single or multiple choice), an optional free-text answer, Submit and Skip.
 * A single-choice question without free text is answered with one click.
 *
 * @param {Context} ctx - Context.
 * @param {QuestionPart} p - Question.
 * @param {PartUiState} ui - UI state.
 * @param {boolean} live - The response waits for this question.
 * @returns {HTMLElement} Card.
 */
export function questionCard(ctx: Context, p: QuestionPart, ui: PartUiState, live: boolean): HTMLElement {
    const key: string = 'q:' + p.questionId;
    const draft: QuestionDraft = draftOf<QuestionDraft>(ui, key) || { selected: [], text: '' };
    const awaiting: boolean = p.status === 'awaiting' && live;
    const options: QuestionOption[] = p.options || [];
    const card: HTMLElement = h('div', 'e-assist-question', { 'data-status': p.status, 'data-id': p.questionId, role: 'group',
        'aria-label': p.header || ctx.t('question.label') }, [
        h('div', 'e-assist-question-head', null, [icon('question', 'sm'), h('span', 'e-assist-question-label', null, [p.header || ctx.t('question.label')]),
            awaiting && options.length ? h('small', null, null, [ctx.t(p.multiSelect ? 'question.selectMany' : 'question.selectOne')]) : null]),
        h('p', 'e-assist-question-prompt', null, [p.prompt])
    ]);
    if (!awaiting) {
        const note: string = p.status === 'answered' ? ctx.t('question.answered', { answer: questionAnswerText(ctx, p) }) :
            p.status === 'skipped' ? ctx.t('question.skipped') : ctx.t('question.cancelled');
        card.appendChild(h('p', 'e-assist-question-answer', null, [icon(p.status === 'answered' ? 'circle-check' : 'circle-close', 'sm'), note]));
        return card;
    }
    if (options.length) {
        card.appendChild(h('div', 'e-assist-question-options', { role: p.multiSelect ? 'group' : 'radiogroup', 'aria-label': p.prompt },
                           options.map((o: QuestionOption, i: number): HTMLElement => {
                               const on: boolean = draft.selected.indexOf(o.id) > -1;
                               return h('button', 'e-assist-question-option', {
                                   type: 'button', role: p.multiSelect ? 'checkbox' : 'radio', 'aria-checked': String(on), 'data-assist-action': 'question-option',
                                   'data-id': p.questionId, 'data-option': o.id
                               }, [h('span', 'e-assist-question-key', { 'aria-hidden': 'true' }, [String(i + 1)]),
                                   h('span', 'e-assist-question-text', null, [h('b', null, null, [o.label]), o.description ? h('small', null, null, [o.description]) : null]),
                                   h('span', 'e-assist-question-check', { 'aria-hidden': 'true' }, [icon(p.multiSelect ? 'check' : 'circle-check', 'sm')])]);
                           })));
    }
    if (p.allowText) {
        const input: HTMLInputElement = h('input', 'e-assist-input', {
            type: 'text', placeholder: p.placeholder || ctx.t('question.otherPlaceholder'),
            'aria-label': options.length ? ctx.t('question.other') : p.prompt, 'data-assist-draft': key, 'data-field': 'text',
            'data-assist-submit': 'question-submit', 'data-id': p.questionId
        });
        input.value = draft.text || '';
        card.appendChild(h('div', 'e-assist-question-other', null, [options.length ? h('span', null, null, [ctx.t('question.other')]) : null, input]));
    }
    const needsSubmit: boolean = !!p.multiSelect || !!p.allowText;
    card.appendChild(h('div', 'e-assist-row', null, [
        needsSubmit ? button(ctx.t('question.submit'), 'primary', 'sm', null, {
            'data-assist-action': 'question-submit', 'data-id': p.questionId, disabled: !draft.selected.length && !(draft.text || '').trim()
        }) : null,
        button(ctx.t('question.skip'), 'ghost', 'sm', null, { 'data-assist-action': 'question-skip', 'data-id': p.questionId })
    ]));
    return card;
}

// ---------------------------------------------------------------------- plan

/**
 * Status icon of a plan step.
 *
 * @param {PlanItem} it - Step.
 * @param {boolean} running - The response is still running.
 * @returns {HTMLElement} Icon.
 */
function planStatusIcon(it: PlanItem, running: boolean): HTMLElement {
    if (it.status === 'in_progress') {
        // A step left in progress by a finished response does not spin.
        return running ? h('span', 'e-assist-spinner', { 'aria-hidden': 'true' }) : icon('circle', 'sm');
    }
    return icon(it.status === 'complete' ? 'circle-check' : it.status === 'failed' ? 'circle-close' : it.status === 'skipped' || it.status === 'cancelled' ?
        'minus' : 'circle', 'sm');
}

/**
 * Progress of a plan.
 *
 * @param {PlanPart} p - Plan.
 * @returns {Object} Done and total steps, and the step in progress.
 */
export function planProgress(p: PlanPart): { done: number; total: number; current: PlanItem } {
    const done: number = p.items.filter((it: PlanItem): boolean => it.status === 'complete' || it.status === 'skipped').length;
    const current: PlanItem = p.items.filter((it: PlanItem): boolean => it.status === 'in_progress')[0] ||
        p.items.filter((it: PlanItem): boolean => it.status === 'pending')[0] || null;
    return { done: done, total: p.items.length, current: current };
}

/**
 * Progress bar of a plan.
 *
 * @param {Context} ctx - Context.
 * @param {PlanPart} p - Plan.
 * @returns {HTMLElement} Bar.
 */
/**
 * Rewind menu for one prompt. Code actions appear only when a snapshot was tracked.
 *
 * @param {Context} ctx - Context.
 * @param {string} messageId - Prompt id.
 * @param {boolean} hasCode - Whether the point has a tracked file snapshot.
 * @returns {HTMLElement} Menu.
 */
/**
 * One row of the checkpoint history.
 *
 * @param {Context} ctx - Context.
 * @param {Object} point - Prompt.
 * @param {string} point.id - Prompt id.
 * @param {string} point.text - Prompt text.
 * @param {number} point.createdAt - When the prompt was sent.
 * @param {boolean} point.noCode - Whether the point has no tracked code.
 * @param {string} point.snapshotId - File snapshot id.
 * @param {boolean} current - The latest prompt.
 * @param {boolean} selected - The row the dialog is showing.
 * @param {number} fileCount - Files the host would restore, or -1 while loading.
 * @param {boolean} [codeCurrent] - The point whose code is already restored.
 * @returns {HTMLElement} Row.
 */
export function checkpointRow(
    ctx: Context, point: { id: string; text: string; createdAt: number; noCode: boolean; snapshotId: string },
    current: boolean, selected: boolean, fileCount: number, codeCurrent?: boolean): HTMLElement {
    const clock: Intl.DateTimeFormatOptions = { hour: '2-digit', minute: '2-digit', hour12: true };
    const when: string = point.createdAt ? new Date(point.createdAt).toLocaleTimeString(undefined, clock) : '';
    const key: string = fileCount === 1 ? 'rewind.fileChange' : 'rewind.fileChanges';
    const counted: string = ctx.t(key, { count: fileCount });
    const changeText: string = fileCount < 0 ? ctx.t('rewind.loading') : fileCount === 0 ? ctx.t('rewind.noChanges') : counted;
    const give: string = point.snapshotId ? changeText : point.noCode ? ctx.t('rewind.noCode') : ctx.t('rewind.noFiles');
    return h('button', 'e-assist-checkpoint-row' + (current ? ' e-assist-checkpoint-current' : '') +
        (selected ? ' e-assist-checkpoint-selected' : ''), {
        type: 'button', role: 'radio', 'data-assist-action': 'rewind-select', 'data-id': point.id,
        tabindex: selected ? '0' : '-1', 'aria-checked': String(selected),
        'aria-label': point.text + ' ' + when + ' ' + give + (current ? ' ' + ctx.t('rewind.current') : '') +
            (codeCurrent ? ' ' + ctx.t('rewind.codeCurrent') : '')
    }, [
        h('span', 'e-assist-checkpoint-radio', { 'aria-hidden': 'true' }),
        h('span', 'e-assist-checkpoint-heading', null, [
            h('span', 'e-assist-checkpoint-text', null, [point.text]),
            current ? h('span', 'e-assist-checkpoint-current-mark', null, [ctx.t('rewind.current')]) : null,
            codeCurrent ? h('span', 'e-assist-checkpoint-code-mark', null, [ctx.t('rewind.codeCurrent')]) : null
        ]),
        h('span', 'e-assist-checkpoint-meta', null, [when + (when ? ' \u00B7 ' : '') + give])
    ]);
}

/**
 * Progress bar of a plan.
 *
 * @param {Context} ctx - Context.
 * @param {PlanPart} p - Plan.
 * @returns {HTMLElement} Bar.
 */
export function planBar(ctx: Context, p: PlanPart): HTMLElement {
    const pr: { done: number; total: number } = planProgress(p);
    const pct: number = pr.total ? Math.round(pr.done / pr.total * 100) : 0;
    const bar: HTMLElement = h('div', 'e-assist-plan-bar', { role: 'progressbar', 'aria-valuemin': '0', 'aria-valuemax': String(pr.total),
        'aria-valuenow': String(pr.done), 'aria-label': ctx.t('plan.progress', { done: pr.done, total: pr.total }) }, [h('i')]);
    (bar.firstChild as HTMLElement).style.width = pct + '%';
    return bar;
}

/**
 * Plan (`Plan.Root`): steps with live status, progress, and Approve / Edit / Reject while the response waits for approval.
 *
 * @param {Context} ctx - Context.
 * @param {PlanPart} p - Plan.
 * @param {string} key - UI-state key (collapse).
 * @param {PartUiState} ui - UI state.
 * @param {boolean} live - The response waits for this plan.
 * @param {boolean} running - The response is running.
 * @returns {HTMLElement} Card.
 */
export function planCard(ctx: Context, p: PlanPart, key: string, ui: PartUiState, live: boolean, running: boolean): HTMLElement {
    const forms: { [key: string]: boolean } = ui.forms || {};
    const pr: { done: number; total: number } = planProgress(p);
    const open: boolean = ui.open[key as string] !== undefined ? ui.open[key as string] : p.status !== 'complete' || pr.total <= 6;
    const reviewing: boolean = p.status === 'proposed' && live;
    const editing: boolean = reviewing && !!forms['plan:' + p.planId];
    const rejecting: boolean = reviewing && !!forms['planReject:' + p.planId];
    const card: HTMLElement = h('div', 'e-assist-plan', { 'data-status': p.status, 'data-id': p.planId, 'data-open': open ? 'true' : null });
    card.appendChild(h('button', 'e-assist-plan-header', { type: 'button', 'data-assist-action': 'toggle-part', 'data-key': key, 'aria-expanded': String(open) }, [
        icon('plan', 'sm'), h('b', 'e-assist-plan-title', null, [p.title || ctx.t('plan.title')]),
        h('span', 'e-assist-plan-count', null, [ctx.t('plan.progress', { done: pr.done, total: pr.total })]),
        icon('chevron-down', 'sm', 'e-assist-tool-chevron')
    ]));
    card.appendChild(planBar(ctx, p));
    if (editing) {
        const data: PlanDraft = draftOf<PlanDraft>(ui, 'plan:' + p.planId) ||
            { items: p.items.map((it: PlanItem): string => it.text), feedback: '' };
        const list: HTMLElement = h('ol', 'e-assist-plan-edit');
        data.items.forEach((text: string, i: number): void => {
            const input: HTMLInputElement = h('input', 'e-assist-input', { type: 'text', 'aria-label': ctx.t('plan.stepLabel', { index: i + 1 }),
                'data-assist-draft': 'plan:' + p.planId, 'data-field': 'item', 'data-index': i });
            input.value = text;
            list.appendChild(h('li', null, null, [input, iconButton('close', ctx.t('plan.removeStep', { index: i + 1 }),
                                                                    { 'data-assist-action': 'plan-remove-step', 'data-id': p.planId, 'data-index': i }, 'e-assist-icon-sm')]));
        });
        const fb: HTMLTextAreaElement = h('textarea', 'e-assist-input', { rows: 2, placeholder: ctx.t('plan.feedback'), 'aria-label': ctx.t('plan.feedback'),
            'data-assist-draft': 'plan:' + p.planId, 'data-field': 'feedback' });
        fb.value = data.feedback || '';
        card.appendChild(h('div', 'e-assist-plan-body', null, [list,
            button(ctx.t('plan.addStep'), 'ghost', 'xs', 'plus', { 'data-assist-action': 'plan-add-step', 'data-id': p.planId }), fb,
            h('div', 'e-assist-row', null, [
                button(ctx.t('plan.saveApprove'), 'primary', 'sm', null, { 'data-assist-action': 'plan-save', 'data-id': p.planId }),
                button(ctx.t('message.cancel'), 'ghost', 'sm', null, { 'data-assist-action': 'plan-edit', 'data-id': p.planId })
            ])]));
        return card;
    }
    if (open) {
        card.appendChild(h('ol', 'e-assist-plan-items', null, p.items.map((it: PlanItem): HTMLElement =>
            h('li', null, { 'data-status': it.status, 'aria-current': it.status === 'in_progress' ? 'step' : null }, [
                h('span', 'e-assist-plan-icon', null, [planStatusIcon(it, running)]),
                h('span', 'e-assist-plan-text', null, [h('span', null, null, [it.text]), h('span', 'e-assist-sr-only', null, [' · ' + ctx.t('plan.status.' + it.status)]),
                    it.detail ? h('small', null, null, [it.detail]) : null])
            ]))));
    }
    if (reviewing && rejecting) {
        const fb: HTMLTextAreaElement = h('textarea', 'e-assist-input', { rows: 2, placeholder: ctx.t('plan.feedback'), 'aria-label': ctx.t('plan.feedback'),
            'data-assist-draft': 'planReject:' + p.planId });
        fb.value = draftOf<string>(ui, 'planReject:' + p.planId) || '';
        card.appendChild(h('div', 'e-assist-plan-review', null, [fb, h('div', 'e-assist-row', null, [
            button(ctx.t('plan.reject'), 'danger', 'sm', null, { 'data-assist-action': 'plan-reject-confirm', 'data-id': p.planId }),
            button(ctx.t('message.cancel'), 'ghost', 'sm', null, { 'data-assist-action': 'plan-reject', 'data-id': p.planId })
        ])]));
    } else if (reviewing) {
        card.appendChild(h('div', 'e-assist-plan-review', null, [h('p', null, null, [ctx.t('plan.proposed', { assistant: ctx.view().assistantName })]),
            h('div', 'e-assist-row', null, [
                button(ctx.t('plan.approve'), 'primary', 'sm', null, { 'data-assist-action': 'plan-approve', 'data-id': p.planId }),
                button(ctx.t('plan.edit'), 'outline', 'sm', 'pencil', { 'data-assist-action': 'plan-edit', 'data-id': p.planId }),
                button(ctx.t('plan.reject'), 'ghost', 'sm', null, { 'data-assist-action': 'plan-reject', 'data-id': p.planId })
            ])]));
    } else if (p.status === 'rejected') {
        card.appendChild(h('p', 'e-assist-plan-note', null, [icon('circle-close', 'sm'), ctx.t('plan.rejected') + (p.feedback ? ' “' + p.feedback + '”' : '')]));
    } else if (p.status === 'cancelled') {
        card.appendChild(h('p', 'e-assist-plan-note', null, [icon('stop', 'sm'), ctx.t('plan.cancelled')]));
    }
    return card;
}

// --------------------------------------------------------------------- agents

/**
 * Agent run card (`Agent.Root`): agent badge, task, status and duration; its own text, reasoning and tool calls inside.
 *
 * @param {Context} ctx - Context.
 * @param {Part} p - Agent run.
 * @param {string} key - UI-state key (expand).
 * @param {PartUiState} ui - UI state.
 * @param {MessageNode} message - Assistant message that owns the agent part.
 * @param {Function} renderInner - Renders the agent's parts into a container.
 * @returns {HTMLElement} Card.
 */
export function agentCard(ctx: Context, p: Part, key: string, ui: PartUiState,
                          message: MessageNode, renderInner: (body: HTMLElement) => void): HTMLElement {
    const a: Info = ctx.agent(p.agentId);
    const running: boolean = p.status === 'running';
    const awaiting: boolean = p.parts.some((x: { type: string; status?: string }): boolean => x.type === 'tool' && x.status === 'awaiting');
    const open: boolean = awaiting || (ui.open[key as string] !== undefined ? ui.open[key as string] : running);
    const status: HTMLElement = h('span', 'e-assist-tool-status', { 'data-status': p.status }, running ?
        [h('span', 'e-assist-spinner'), ctx.t('agent.working')] : p.status === 'complete' ?
            [icon('check', 'sm'), ctx.t('agent.done', { duration: formatDuration(p.durationMs || 0, ctx) })] :
            [icon(p.status === 'error' ? 'alert' : 'stop', 'sm'), ctx.t(p.status === 'error' ? 'agent.failed' : 'agent.cancelled')]);
    const card: HTMLElement = h('div', 'e-assist-agent', { 'data-status': p.status, 'data-open': open ? 'true' : null, 'data-agent': p.agentId }, [
        h('button', 'e-assist-agent-header', { type: 'button', 'data-assist-action': 'toggle-part', 'data-key': key, 'aria-expanded': String(open) }, [
            agentGlyph(a), h('span', 'e-assist-agent-name', null, [h('b', null, null, [a.name]), p.task ? h('small', null, null, [p.task]) : null]),
            status, icon('chevron-down', 'sm', 'e-assist-tool-chevron')
        ])
    ]);
    if (a.color) {
        card.style.setProperty('--e-assist-agent-color', a.color);
    }
    if (open) {
        const body: HTMLElement = h('div', 'e-assist-agent-body');
        renderInner(body);
        if (!body.childNodes.length && running) {
            body.appendChild(waitingIndicator(ctx, message, ctx.t('agent.working')));
        }
        card.appendChild(body);
    } else if (p.summary) {
        card.appendChild(h('p', 'e-assist-agent-summary', null, [p.summary]));
    }
    return card;
}

/**
 * Group header of agent runs shown together (parallel work).
 *
 * @param {Context} ctx - Context.
 * @param {Part[]} runs - Agent runs of the group.
 * @returns {HTMLElement} Header.
 */
export function agentGroupHeader(ctx: Context, runs: Part[]): HTMLElement {
    const running: number = runs.filter((r: Part): boolean => r.status === 'running').length;
    return h('div', 'e-assist-agents-header', null, [icon('agent', 'sm'), ctx.t('agent.parallel', { count: runs.length, running: running }),
        h('span', 'e-assist-agents-faces', { 'aria-hidden': 'true' }, runs.slice(0, 5).map((r: Part): HTMLElement => agentGlyph(ctx.agent(r.agentId))))]);
}

/**
 * Handoff note between agents.
 *
 * @param {Context} ctx - Context.
 * @param {HandoffPart} p - Handoff.
 * @returns {HTMLElement} Note.
 */
export function handoffNote(ctx: Context, p: HandoffPart): HTMLElement {
    const to: Info = ctx.agent(p.to);
    const text: string = p.from ? ctx.t('agent.handoffFrom', { from: ctx.agent(p.from).name, to: to.name }) : ctx.t('agent.handoff', { to: to.name });
    return h('div', 'e-assist-handoff', { role: 'note' }, [icon('handoff', 'sm'), agentGlyph(to), h('span', null, null, [text]),
        p.reason ? h('small', null, null, [p.reason]) : null]);
}

// ------------------------------------------------------------ generated UI

/**
 * Current value of a generated form field: the entered value, otherwise the field's own value.
 *
 * @param {UiField} f - Field.
 * @param {Object} values - Entered values by field id.
 * @returns {*} Value.
 */
function fieldValue(f: UiField, values: { [id: string]: unknown }): unknown {
    return values && values[f.id] !== undefined ? values[f.id] : f.value;
}

/**
 * Renders one field of a generated form.
 *
 * @param {Context} ctx - Context.
 * @param {UiField} f - Field.
 * @param {string} key - Key of the interface.
 * @param {Object} values - Entered values by field id.
 * @param {boolean} disabled - The form no longer takes input.
 * @returns {HTMLElement} Field element.
 */
function uiField(ctx: Context, f: UiField, key: string, values: { [id: string]: unknown }, disabled: boolean): HTMLElement {
    const value2: unknown = fieldValue(f, values);
    // Models sometimes write "(optional)" into the label themselves.
    const text: string = String(f.label || f.id).replace(/\s*\((optional|required)\)\s*$/i, '');
    const label: Child[] = [text, f.required ? null : h('small', null, null, [' (' + ctx.t('ui.optional') + ')'])];
    const common: { [k: string]: string | boolean } = { 'data-assist-draft': key, 'data-field': f.id, disabled: disabled, 'aria-required': f.required ? 'true' : null };
    if (f.type === 'radio' || (f.type === 'checkbox' && f.options && f.options.length)) {
        const many: boolean = f.type === 'checkbox';
        const name: string = key + ':' + f.id;
        return h('fieldset', 'e-assist-field e-assist-field-choices', { disabled: disabled }, [h('legend', null, null, label) as HTMLElement].concat(
            (f.options || []).map((o: { value: string; label: string }): HTMLElement => {
                const input: HTMLInputElement = h('input', null, Object.assign({ type: many ? 'checkbox' : 'radio', name: name, value: o.value }, common) as {});
                input.checked = many ? Array.isArray(value2) && (value2 as string[]).indexOf(o.value) > -1 : value2 === o.value;
                return h('label', 'e-assist-choice', null, [input, h('span', null, null, [o.label])]);
            })));
    }
    if (f.type === 'checkbox' || f.type === 'toggle') {
        const input: HTMLInputElement = h('input', f.type === 'toggle' ? 'e-assist-toggle' : null,
                                          Object.assign({ type: 'checkbox', role: f.type === 'toggle' ? 'switch' : null }, common) as {});
        input.checked = !!value2;
        return h('label', 'e-assist-choice e-assist-field', null, [input, h('span', null, null, label)]);
    }
    let control: HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;
    if (f.type === 'textarea') {
        control = h('textarea', 'e-assist-input', Object.assign({ rows: 3, placeholder: f.placeholder || null }, common) as {});
    } else if (f.type === 'select') {
        control = h('select', 'e-assist-input', common as {}, [f.required ? null : h('option', null, { value: '' }, ['']) as HTMLElement].concat(
            (f.options || []).map((o: { value: string; label: string }): HTMLElement => h('option', null, { value: o.value }, [o.label]))));
    } else {
        control = h('input', 'e-assist-input', Object.assign({
            type: f.type === 'number' || f.type === 'email' || f.type === 'date' ? f.type : 'text', placeholder: f.placeholder || null,
            min: f.min !== undefined ? String(f.min) : null, max: f.max !== undefined ? String(f.max) : null
        }, common) as {});
    }
    control.value = value2 === undefined || value2 === null ? '' : String(value2);
    return h('label', 'e-assist-field', null, [h('span', null, null, label), control]);
}

/**
 * Generated interface (`Ui.Root`): a card, form or buttons from a `UiSpec`, or a host type rendered by `uiTemplates`.
 * Host templates mark their buttons with `data-assist-action="ui-action"` and `data-action="<id>"`.
 *
 * @param {Context} ctx - Context.
 * @param {UiPart} p - Interface.
 * @param {MessageNode} m - Owning message.
 * @param {PartUiState} ui - UI state.
 * @returns {HTMLElement} Card.
 */
export function uiCard(ctx: Context, p: UiPart, m: MessageNode, ui: PartUiState): HTMLElement {
    const spec: UiPart['spec'] = p.spec || { type: 'card' };
    const key: string = 'ui:' + p.uiId;
    const values: { [id: string]: unknown } = Object.assign({}, p.values || {}, draftOf<{ [id: string]: unknown }>(ui, key) || {});
    const active: boolean = p.status === 'active' && (!p.blocking || m.status === 'running');
    const card: HTMLElement = h('form', 'e-assist-ui', { 'data-type': spec.type, 'data-status': active ? 'active' : p.status, 'data-ui': p.uiId,
        'data-assist-form': 'ui', novalidate: true, 'aria-label': spec.title || null });
    const custom: HTMLElement = h('div', 'e-assist-ui-custom');
    if (ctx.uiTemplate(p, m, custom)) {
        card.appendChild(custom);
    } else {
        if (spec.image && spec.image.src && (isSafeUrl(spec.image.src) || /^data:image\/(png|jpeg|gif|webp)[;,]/i.test(spec.image.src))) {
            card.appendChild(h('img', 'e-assist-ui-image', { src: spec.image.src, alt: spec.image.alt || '', loading: 'lazy' }));
        }
        if (spec.title || spec.subtitle) {
            card.appendChild(h('div', 'e-assist-ui-head', null, [spec.title ? h('b', 'e-assist-ui-title', null, [spec.title]) : null,
                spec.subtitle ? h('small', null, null, [spec.subtitle]) : null]));
        }
        if (spec.body) {
            card.appendChild(markdown(ctx, spec.body, m.sources || [], false));
        }
        if (spec.facts && spec.facts.length) {
            card.appendChild(h('dl', 'e-assist-ui-facts', null, ([] as HTMLElement[]).concat(...spec.facts.map((f: { label: string; value: string }): HTMLElement[] =>
                [h('dt', null, null, [f.label]), h('dd', null, null, [f.value])]))));
        }
        if (spec.fields && spec.fields.length) {
            card.appendChild(h('div', 'e-assist-ui-fields', null, spec.fields.map((f: UiField): HTMLElement => uiField(ctx, f, key, values, !active))));
        }
        const actions: UiAction[] = spec.actions && spec.actions.length ? spec.actions :
            spec.fields && spec.fields.length ? [{ id: 'submit', label: ctx.t('question.submit'), variant: 'primary' }] : [];
        if (actions.length) {
            card.appendChild(h('div', 'e-assist-row e-assist-ui-actions', null, actions.map((a: UiAction, i: number): HTMLElement =>
                button(a.label, a.variant || (i === 0 ? 'primary' : 'outline'), 'sm', a.url ? 'external-link' : null, {
                    'data-assist-action': 'ui-action', 'data-ui': p.uiId, 'data-action': a.id, disabled: !active && !a.url,
                    'aria-pressed': p.actionId === a.id ? 'true' : null
                }))));
        }
    }
    if (p.status === 'submitted') {
        // The default action of a form without actions is Submit.
        const all: UiAction[] = spec.actions && spec.actions.length ? spec.actions : [{ id: 'submit', label: ctx.t('question.submit') }];
        const a: UiAction = all.filter((x: UiAction): boolean => x.id === p.actionId)[0];
        card.appendChild(h('p', 'e-assist-ui-note', null, [icon('check', 'sm'), ctx.t('ui.sent', { action: a ? a.label : p.actionId || '' })]));
    } else if (p.status === 'cancelled') {
        card.appendChild(h('p', 'e-assist-ui-note', null, [icon('stop', 'sm'), ctx.t('ui.cancelled')]));
    }
    return card;
}

// ---------------------------------------------------------------- diffs

/**
 * Proposed or applied change (`Diff.Root`): path, added / removed counts, unified or split view, Accept and Reject.
 *
 * @param {Context} ctx - Context.
 * @param {DiffPart} p - Diff.
 * @param {string} key - UI-state key.
 * @param {PartUiState} ui - UI state.
 * @returns {HTMLElement} Card.
 */
export function diffCard(ctx: Context, p: DiffPart, key: string, ui: PartUiState): HTMLElement {
    const v: { element: HTMLElement; stats: { added: number; removed: number }; tools: HTMLElement[] } = diffView(ctx, p, key, ui.open);
    const statusText: string = p.status === 'proposed' ? ctx.t('diff.proposed') : ctx.t('diff.' + p.status);
    const card: HTMLElement = h('div', 'e-assist-diff', { 'data-status': p.status, 'data-id': p.diffId, 'data-key': key }, [
        h('div', 'e-assist-diff-header', null, [icon('diff', 'sm'),
            h('span', 'e-assist-diff-path', { title: p.path || null }, [p.path || p.title || ctx.t('diff.changes')]),
            diffStatsBadge(ctx, v.stats), h('span', 'e-assist-badge', { 'data-status': p.status }, [statusText]), h('span', 'e-assist-grow')].concat(v.tools)),
        v.element
    ]);
    if (p.actionable && p.status === 'proposed') {
        card.appendChild(h('div', 'e-assist-row e-assist-diff-actions', null, [
            button(ctx.t('diff.accept'), 'primary', 'sm', 'check', { 'data-assist-action': 'diff-accept', 'data-id': p.diffId }),
            button(ctx.t('diff.reject'), 'ghost', 'sm', 'close', { 'data-assist-action': 'diff-reject', 'data-id': p.diffId })
        ]));
    }
    return card;
}

// ----------------------------------------------------------- checkpoints

/**
 * Checkpoint marker with Restore.
 *
 * @param {Context} ctx - Context.
 * @param {CheckpointPart} p - Checkpoint.
 * @param {boolean} running - A response is running (Restore waits until it finishes).
 * @returns {HTMLElement} Marker.
 */
export function checkpointMarker(ctx: Context, p: CheckpointPart, running: boolean): HTMLElement {
    // A group (not a separator) so screen readers reach the Restore button inside it.
    return h('div', 'e-assist-checkpoint', { 'data-status': p.status, 'data-id': p.checkpointId, role: 'group', 'aria-label': p.label || ctx.t('checkpoint.label') }, [
        h('span', 'e-assist-checkpoint-line', { 'aria-hidden': 'true' }),
        h('span', 'e-assist-checkpoint-label', null, [icon('checkpoint', 'sm'), p.label || ctx.t('checkpoint.label')]),
        p.status === 'available' ? button(ctx.t('checkpoint.restore'), 'ghost', 'xs', 'restore', {
            'data-assist-action': 'checkpoint-restore', 'data-id': p.checkpointId, disabled: running
        }) : h('small', null, null, [ctx.t(p.status === 'restored' ? 'checkpoint.restored' : 'checkpoint.unavailable')]),
        h('span', 'e-assist-checkpoint-line', { 'aria-hidden': 'true' })
    ]);
}

/**
 * A message the user sent to the running response.
 *
 * @param {Context} ctx - Context.
 * @param {SteerPart} p - Steering message.
 * @returns {HTMLElement} Note.
 */
export function steerNote(ctx: Context, p: SteerPart): HTMLElement {
    return h('div', 'e-assist-steer', null, [icon('steer', 'sm'), h('span', 'e-assist-steer-text', null, [p.text]),
        h('small', null, null, [ctx.t('message.steered')])]);
}

/**
 * Batch bar shown when several tool calls wait for approval.
 *
 * @param {Context} ctx - Context.
 * @param {number} count - Tool calls waiting.
 * @param {boolean} [destructive] - A destructive tool is waiting, so Allow all is disabled.
 * @returns {HTMLElement} Bar.
 */
export function approvalBar(ctx: Context, count: number, destructive?: boolean): HTMLElement {
    const allow: HTMLElement = button(ctx.t('tool.allowAll'), 'primary', 'sm', null, {
        'data-assist-action': 'approve-all', 'data-decision': 'allow_once', disabled: destructive ? true : null,
        title: destructive ? ctx.t('tool.allowAllBlocked') : null
    });
    if (destructive) {
        allow.setAttribute('aria-disabled', 'true');
    }
    return h('div', 'e-assist-approval-bar', { role: 'group', 'aria-label': ctx.t('tool.pendingApprovals', { count: count }) }, [
        icon('approval', 'sm'), h('span', null, null, [ctx.t('tool.pendingApprovals', { count: count })]), h('span', 'e-assist-grow'),
        allow,
        button(ctx.t('tool.denyAll'), 'ghost', 'sm', null, { 'data-assist-action': 'approve-all', 'data-decision': 'deny' })
    ]);
}
