/**
 * Message, ActionBar, BranchPicker and Feedback views (docs/ai-assistview/03-views.md §3).
 */
import { Context, CustomItem } from './context';
import { formatUnit } from '@syncfusion/ej2-base';
import { h, icon, iconButton, button, assistantMark, Child, Attrs } from '../dom/util';
import { waitingIndicator } from './waiting';
import { mentionChip } from '../dom/composer-input';
import { markdown, textPart, reasoning, toolCard, actionCard, fileCard, attachment, images, PartUiState, siteInitial, draftOf, isGeneratedImages } from './parts';
import {
    questionCard, agentCard, agentGroupHeader, handoffNote, uiCard, diffCard, checkpointMarker, steerNote, approvalBar,
    agentSpeaker
} from './agentic';
import {
    MessageNode, ThreadState, MessagePart, ToolPart, TextPart, ReasoningPart, FilePart,
    Segment, Source, ActionPart, QuestionPart, Part, HandoffPart, UiPart,
    DiffPart, CheckpointPart, SteerPart, RunState, ComposerTool
} from '../core/types';
import { branchOf, MAX_SUGGESTIONS, FEEDBACK_REASONS } from '../core/thread';
import { formatDuration, sourceDomain } from '../core/format';
import { formatAgentCost } from '../core/budget';

/** Unsent state of the feedback form of an answer (`drafts['feedback:<messageId>']`). */
export interface FeedbackDraft {
    /** Pressed reason ids. */
    reasons: string[];
    comment: string;
}

/** Template output kept for a message while the message is unchanged (templates run again only when their data changes). */
interface TemplateCache {
    node: MessageNode;
    running: boolean;
    nodes: Node[];
}

/** UI state of one thread view. */
export interface MessageUiState extends PartUiState {
    editing: string | null;
    feedbackOpen: string | null;
    copied: string | null;
    /** Output of `promptItemTemplate` / `responseItemTemplate` by message id. */
    templates?: { [messageId: string]: TemplateCache };
}

export interface MessageRenderOptions {
    thread: ThreadState;
    isLast: boolean;
    running: boolean;
    ui: MessageUiState;
    threadId?: string;
    /** Active run, so a live work disclosure uses the same clock as the response details. */
    run?: RunState;
}

/**
 * Renders a message template into a container, reusing the previous output while the message and its running state are
 * unchanged (re-renders of the thread for other reasons do not run the template again).
 *
 * @param {Context} ctx - Context.
 * @param {MessageUiState} ui - UI state holding the cache.
 * @param {string} name - Template property name.
 * @param {MessageNode} n - Message.
 * @param {boolean} running - Message running.
 * @param {Object} data - Template data.
 * @param {HTMLElement} target - Container.
 * @returns {boolean} True when a template rendered.
 */
function messageTemplate(ctx: Context, ui: MessageUiState, name: string, n: MessageNode, running: boolean, data: Object,
                         target: HTMLElement): boolean {
    const cache: { [id: string]: TemplateCache } = ui.templates || (ui.templates = {});
    const hit: TemplateCache = cache[n.id];
    if (hit && hit.node === n && hit.running === running && hit.nodes.length) {
        for (const node of hit.nodes) {
            target.appendChild(node);
        }
        return true;
    }
    const holder: HTMLElement = h('div');
    if (!ctx.renderTemplate(name, data, holder)) {
        delete cache[n.id];
        return false;
    }
    const nodes: Node[] = Array.prototype.slice.call(holder.childNodes);
    for (const node of nodes) {
        target.appendChild(node);
    }
    cache[n.id] = { node: n, running: running, nodes: nodes };
    return true;
}

/**
 * Text of a user message as the prompt templates receive it.
 *
 * @param {MessageNode} n - User message.
 * @returns {string} Prompt text.
 */
function promptText(n: MessageNode): string {
    return (n.segments || []).map((s: Segment): string => s.text || s.label).join('');
}

/**
 * Position of a prompt among the prompts of the active path (`index` in the item template context, as in 35.2.12).
 *
 * @param {Context} ctx - Context.
 * @param {string} userId - Id of the user message.
 * @returns {number} Zero-based position, or -1 when the prompt is not on the active path.
 */
function promptIndex(ctx: Context, userId: string): number {
    return ctx.runtime.path().filter((m: MessageNode): boolean => m.role === 'user').map((m: MessageNode): string => m.id).indexOf(userId);
}

/**
 * Branch picker (previous / next sibling) for a message with more than one sibling.
 *
 * @param {Context} ctx - Context.
 * @param {ThreadState} t - Thread.
 * @param {MessageNode} n - Message.
 * @returns {HTMLElement} Picker, or null when the message has no siblings.
 */
function branchPicker(ctx: Context, t: ThreadState, n: MessageNode): HTMLElement {
    const b: { index: number; count: number } = branchOf(t, n);
    if (b.count < 2) {
        return null;
    }
    const prev: HTMLButtonElement = iconButton('chevron-left', ctx.t('message.previousBranch'), { 'data-assist-action': 'branch', 'data-dir': '-1' });
    const next: HTMLButtonElement = iconButton('chevron-right', ctx.t('message.nextBranch'), { 'data-assist-action': 'branch', 'data-dir': '1' });
    prev.disabled = b.index === 0;
    next.disabled = b.index === b.count - 1;
    // The count opens the list of every branch of the conversation.
    const count: HTMLElement = ctx.view().allowBranching !== false ?
        h('button', 'e-assist-branch-picker-count', { type: 'button', 'data-assist-action': 'show-branches', 'aria-label': ctx.t('branch.viewAll'),
            'data-assist-tip': ctx.t('branch.viewAll') }, [(b.index + 1) + ' / ' + b.count]) :
        h('span', 'e-assist-branch-picker-count', null, [(b.index + 1) + ' / ' + b.count]);
    return h('span', 'e-assist-branch-picker', { role: 'group', 'aria-label': ctx.t('message.branchOf', { index: b.index + 1, count: b.count }) }, [
        prev, count, next
    ]);
}

/**
 * Whether the response waits for a part (question, plan or blocking interface) — its controls are active.
 *
 * @param {Context} ctx - Context.
 * @param {MessageNode} n - Message.
 * @param {string} id - Question, plan or interface id.
 * @returns {boolean} True while the running response waits for it.
 */
function waitsFor(ctx: Context, n: MessageNode, id: string): boolean {
    const run: RunState = ctx.runtime.getState().run;
    // Every input the run waits for is live (several questions or forms can wait at once).
    return !!run && run.messageId === n.id && (run.pendingInputId === id || (run.pendingInputs || []).indexOf(id) > -1);
}

/**
 * Renders message parts into a container (the message body, or the body of an agent run).
 * Consecutive agent runs are grouped under one header.
 *
 * @param {Context} ctx - Context.
 * @param {HTMLElement} body - Container.
 * @param {MessagePart[]} parts - Parts.
 * @param {MessageNode} n - Owning message.
 * @param {MessageRenderOptions} o - Options.
 * @param {string} prefix - UI-state key prefix.
 * @param {boolean} nested - Parts of an agent run.
 * @param {string} threadId - Thread that owns the message, when it is not the focused one.
 * @returns {void}
 */
/**
 * A reasoning, tool or frontend-action part can sit on the work timeline.
 *
 * @param {MessagePart} p - Part.
 * @returns {boolean} True for activity parts.
 */
function isActivityPart(p: MessagePart): boolean {
    return p.type === 'reasoning' || p.type === 'tool' || p.type === 'action';
}

/**
 * Whether a part is drawn (hidden finished reasoning or tools do not occupy the timeline).
 *
 * @param {Context} ctx - Context.
 * @param {MessagePart} p - Part.
 * @param {boolean} running - Owning message is running.
 * @param {boolean} live - This reasoning part is the live one.
 * @returns {boolean} True when the part is rendered.
 */
function activityVisible(ctx: Context, p: MessagePart, running: boolean, live: boolean): boolean {
    const value: ReturnType<Context['view']> = ctx.view();
    if (p.type === 'reasoning') {
        return value.showReasoning || !((p as ReasoningPart).done) || (running && live);
    }
    if (p.type === 'tool' || p.type === 'action') {
        return value.showToolCalls || (p as ToolPart).status === 'awaiting';
    }
    return false;
}

/**
 * Header of a work disclosure: "Worked for Ns" when the run used a tool, otherwise "Thought for Ns".
 *
 * @param {Context} ctx - Context.
 * @param {MessagePart[]} parts - Visible activity parts.
 * @param {boolean} live - The response is still running.
 * @param {Object} timing - Measured timing of the finished response.
 * @param {number} timing.durationMs - Duration shown on the response details chip.
 * @param {RunState} run - Active run, used for the live elapsed time.
 * @param {boolean} running - The message is still running (the group may be collapsed because the answer started).
 * @param {boolean} ownTime - The message has several work disclosures: show this group's own time, not the whole response's.
 * @returns {string} Label.
 */
function activityLabel(
    ctx: Context, parts: MessagePart[], live: boolean, timing?: { durationMs?: number }, run?: RunState,
    running?: boolean, ownTime?: boolean
): string {
    const tools: boolean = parts.some((p: MessagePart): boolean => p.type === 'tool' || p.type === 'action');
    // Same clock as the response details: the run so far while streaming, then timing.durationMs. Summing part
    // times misses the gaps between reasoning, tools and the answer.
    const liveMs: number = (live || running) && run ? Math.max(0, Date.now() - run.startedAt) : 0;
    const reported: number = timing && timing.durationMs > 0 ? timing.durationMs : 0;
    // A host can report a longer duration than the local clock (the model worked before the view saw the events).
    let ms: number = ownTime ? 0 : Math.max(liveMs, reported);
    if (ownTime && !live && !running) {
        // Several disclosures share one response: each one reports the steps it holds, not the response total.
        for (const part of parts) {
            ms += (part as ReasoningPart).durationMs || (part as ToolPart).durationMs || 0;
        }
    }
    // While the response runs, one step's duration is not the time worked.
    if (!ms && !running && !ownTime) {
        for (const part of parts) {
            const index: number = (part as ReasoningPart).durationMs || (part as ToolPart).durationMs || 0;
            if (index > ms) {
                ms = index;
            }
        }
    }
    if (running && !live) {
        // The answer started and the response is still running: the total is shown once it finishes.
        return ctx.t(tools ? 'reasoning.worked' : 'reasoning.thought');
    }
    if (live) {
        return tools ? ctx.t('reasoning.working') : ctx.t('reasoning.thinking');
    }
    if (ms > 0) {
        // Same figure the details chip shows ("4.16 s"), written as the disclosure reads it ("4.16s").
        const seconds: string = formatDuration(ms).replace(/\s*s$/, '').replace(/\sms$/, 'ms');
        return ctx.t(tools ? 'reasoning.workedFor' : 'reasoning.thoughtFor', { seconds: seconds });
    }
    return tools ? ctx.t('reasoning.worked') : ctx.t('reasoning.thought');
}

/**
 * One disclosure for a run of commentary and tool calls. The answer is never placed inside it.
 *
 * @param {Context} ctx - Context.
 * @param {Array<{ part: MessagePart, key: string, live: boolean }>} items - Visible activity, in order.
 * @param {MessageNode} n - Owning message.
 * @param {MessageRenderOptions} o - Options.
 * @param {boolean} live - Response still running.
 * @param {Object} timing - Measured timing of the finished response.
 * @param {number} timing.durationMs - Duration shown on the response details chip.
 * @param {RunState} run - Active run, used for the live elapsed time.
 * @param {boolean} running - The message is still running.
 * @param {boolean} ownTime - The message has several work disclosures, so each shows its own time.
 * @returns {HTMLElement} Disclosure.
 */
function activityGroup(
    ctx: Context, items: { part: MessagePart; key: string; live: boolean }[], n: MessageNode,
    o: MessageRenderOptions, live: boolean, timing?: { durationMs?: number }, run?: RunState, running?: boolean,
    ownTime?: boolean
): HTMLElement {
    const key: string = items[0].key + ':activity';
    const pref: boolean = o.ui.open[key as string];
    // Awaiting approval is a decision, not a finished row: the buttons must be visible or focus() is a no-op.
    const needsDecision: boolean = items.some((it: { part: MessagePart }): boolean =>
        (it.part.type === 'tool' || it.part.type === 'action') && (it.part as ToolPart).status === 'awaiting');
    const open: boolean = needsDecision || (live ? pref !== false : !!pref);
    const contentId: string = 'e-assist-activity-' + key.replace(/[^\w-]/g, '-');
    const label: string = activityLabel(
        ctx, items.map((it: { part: MessagePart }): MessagePart => it.part), live, timing, run, running, ownTime);
    const trigger: HTMLElement = h('button', 'e-assist-activity-trigger', {
        type: 'button', 'aria-expanded': String(open), 'data-assist-action': 'toggle-part', 'data-key': key,
        'aria-controls': open ? contentId : null
    }, [h('span', live ? 'e-assist-shimmer' : null, null, [label]), icon('chevron-right', 'sm', 'e-assist-activity-chevron')]);
    const group: HTMLElement = h('div', 'e-assist-activity', { 'data-open': open ? 'true' : null, 'data-live': live ? 'true' : null }, [trigger]);
    const body: HTMLElement = h('div', 'e-assist-activity-body', { id: open ? contentId : null, hidden: open ? null : '' });
    for (const it of items) {
        if (it.part.type === 'reasoning') {
            const rp: ReasoningPart = it.part as ReasoningPart;
            body.appendChild(h('div', 'e-assist-activity-commentary e-assist-reasoning-content', null, [
                markdown(ctx, rp.text, [], it.live && !rp.done)
            ]));
        } else if (it.part.type === 'text') {
            body.appendChild(h('div', 'e-assist-activity-commentary', null, [markdown(ctx, (it.part as TextPart).text, [], false)]));
        } else if (it.part.type === 'tool') {
            body.appendChild(toolCard(ctx, it.part as ToolPart, it.key, o.ui, n));
        } else {
            body.appendChild(actionCard(ctx, it.part as ActionPart));
        }
    }
    group.appendChild(body);
    return group;
}

/**
 * Renders message parts into a container (the message body, or the body of an agent run).
 * Consecutive agent runs are grouped under one header. Adjacent reasoning and tool calls share one work disclosure.
 *
 * @param {Context} ctx - Context.
 * @param {HTMLElement} body - Container.
 * @param {MessagePart[]} parts - Parts.
 * @param {MessageNode} n - Owning message.
 * @param {MessageRenderOptions} o - Options.
 * @param {string} prefix - UI-state key prefix.
 * @param {boolean} nested - Parts of an agent run.
 * @param {string} threadId - Thread that owns the message, when it is not the focused one.
 * @returns {void}
 */
function renderParts(
    ctx: Context, body: HTMLElement, parts: MessagePart[], n: MessageNode, o: MessageRenderOptions,
    prefix: string, nested: boolean, threadId?: string
): void {
    const value: ReturnType<Context['view']> = ctx.view();
    const running: boolean = n.status === 'running';
    const lastIdx: number = parts.length - 1;
    let group: HTMLElement = null;
    let groupRuns: Part[] = [];
    const closeGroup: () => void = (): void => {
        if (group && groupRuns.length > 1) {
            group.insertBefore(agentGroupHeader(ctx, groupRuns), group.firstChild);
        }
        group = null;
        groupRuns = [];
    };
    let activity: { part: MessagePart; key: string; live: boolean }[] = [];
    let disclosures: number = 0;
    // Output that ends the work run: once it exists the disclosure is no longer the trailing, live content.
    // A finished image generation is the answer, not a detail of the tool card.
    const outputTypes: string[] = ['file', 'question', 'agent', 'handoff', 'ui', 'diff', 'steer'];
    const isGeneratedImage: (q: MessagePart) => boolean = (q: MessagePart): boolean =>
        q.type === 'tool' && isGeneratedImages(q as ToolPart);
    const showsOutput: (from: number) => boolean = (from: number): boolean => parts.slice(from).some((q: MessagePart): boolean =>
        q.type === 'text' ? !!(q as TextPart).text : isGeneratedImage(q) || outputTypes.indexOf(q.type) >= 0);
    const moreActivityAfter: (from: number) => boolean = (from: number): boolean =>
        parts.slice(from + 1).some((q: MessagePart): boolean => isActivityPart(q) && activityVisible(ctx, q, running, false));
    const flushActivity: (from?: number) => void = (from?: number): void => {
        if (!activity.length) {
            return;
        }
        const tools: boolean = activity.some((it: { part: MessagePart }): boolean => it.part.type === 'tool' || it.part.type === 'action');
        // Live while it is the trailing content of a running response, not only while a reasoning part streams.
        const itemLive: boolean = activity.some((it: { live: boolean }): boolean => it.live);
        const live: boolean = running && (from === undefined || !showsOutput(from) || itemLive);
        if (tools || activity.length > 1) {
            // A response with several disclosures (work, answer, more work after an approval) times each on its own.
            const later: boolean = from !== undefined && moreActivityAfter(from);
            body.appendChild(activityGroup(ctx, activity, n, o, live, n.timing, o.run, running, disclosures > 0 || later));
            disclosures++;
        } else if (activity[0].part.type === 'reasoning') {
            const rp: ReasoningPart = activity[0].part as ReasoningPart;
            body.appendChild(reasoning(ctx, rp, activity[0].key, activity[0].live, o.ui));
        }
        activity = [];
    };
    for (let i: number = 0; i < parts.length; i++) {
        const p: MessagePart = parts[i as number];
        const key: string = prefix + i;
        // Only a part that shows something ends a group of agent runs (hidden reasoning or tool cards do not).
        const before: number = body.childNodes.length;
        try {
            if (isActivityPart(p) && !isGeneratedImage(p)) {
                const liveReasoning: boolean = p.type === 'reasoning' && running && !(p as ReasoningPart).done && o.running;
                if (activityVisible(ctx, p, running, liveReasoning)) {
                    activity.push({ part: p, key: key, live: liveReasoning });
                    if (group) {
                        closeGroup();
                    }
                }
                continue;
            }
            if (isGeneratedImage(p)) {
                flushActivity(i);
                const tool: ToolPart = p as ToolPart;
                if (activityVisible(ctx, tool, running, false)) {
                    activity.push({ part: tool, key: key, live: false });
                    flushActivity(i + 1);
                }
                body.appendChild(images(ctx, tool.result.items as { src: string; alt?: string }[]));
                continue;
            }
            // Text followed by more reasoning or tool calls is commentary of the same work run; only the last text is the answer.
            if (p.type === 'text' && (p as TextPart).text && activity.length && moreActivityAfter(i)) {
                activity.push({ part: p, key: key, live: false });
                continue;
            }
            flushActivity(i);
            switch (p.type) {
            case 'file':
                if (!running || i < lastIdx) {
                    if (!(p as FilePart).name) {
                        throw new Error('file part has no name');
                    }
                    body.appendChild(fileCard(ctx, p as FilePart));
                }
                break;
            case 'text': body.appendChild(textPart(ctx, p as TextPart, n.sources || [], running && i === lastIdx && !nested)); break;
            case 'question': body.appendChild(questionCard(ctx, p as QuestionPart, o.ui, waitsFor(ctx, n, (p as QuestionPart).questionId))); break;
            case 'plan': break;
            case 'agent': {
                const item: Part = p as Part;
                if (!group) {
                    group = h('div', 'e-assist-agents');
                    body.appendChild(group);
                }
                groupRuns.push(item);
                group.setAttribute('data-count', String(groupRuns.length));
                group.appendChild(agentCard(ctx, item, key, o.ui, n, (inner: HTMLElement): void =>
                    renderParts(ctx, inner, item.parts, n, o, key + '.', true, threadId)));
                break;
            }
            case 'handoff': body.appendChild(handoffNote(ctx, p as HandoffPart)); break;
            case 'ui': body.appendChild(uiCard(ctx, p as UiPart, n, o.ui)); break;
            case 'diff': body.appendChild(diffCard(ctx, p as DiffPart, key, o.ui)); break;
            case 'checkpoint':
                if (value.showCheckpoints === true) {
                    // Restore waits while any response runs (the runtime refuses it then).
                    body.appendChild(checkpointMarker(
                        ctx, p as CheckpointPart,
                        ctx.runtime.isRunning(threadId) || ctx.runtime.isRunning()));
                }
                break;
            case 'steer': body.appendChild(steerNote(ctx, p as SteerPart)); break;
            default: break;
            }
        } catch (e) {
            body.appendChild(h('p', 'e-assist-part-error', null, [ctx.t('message.partError')]));
            ctx.runtime.emit('renderError', { partType: p.type, error: e instanceof Error ? e.message : String(e) });
        }
        if (p.type !== 'agent' && body.childNodes.length > before) {
            closeGroup();
        }
    }
    flushActivity();
    closeGroup();
}

/**
 * Tool calls and frontend actions hidden by `showToolCalls: false` (also inside agent runs); calls waiting for approval stay visible.
 *
 * @param {MessagePart[]} parts - Parts.
 * @returns {number} Count.
 */
function countHiddenTools(parts: MessagePart[]): number {
    let count: number = 0;
    for (const part2 of parts || []) {
        if ((part2.type === 'tool' || part2.type === 'action') && (part2 as ToolPart).status !== 'awaiting') {
            count++;
        } else if (part2.type === 'agent') {
            count += countHiddenTools((part2 as Part).parts);
        }
    }
    return count;
}

/**
 * Tool calls waiting for approval in a message, including those of its agent runs.
 *
 * @param {MessagePart[]} parts - Parts.
 * @returns {number} Count.
 */
function awaitingTools(parts: MessagePart[]): number {
    let count: number = 0;
    for (const part of parts || []) {
        if (part.type === 'tool' && (part as ToolPart).status === 'awaiting') {
            count++;
        } else if (part.type === 'agent') {
            count += awaitingTools((part as Part).parts);
        }
    }
    return count;
}

/** Icon class to built-in action name. */
interface SourceActions {
    [iconCss: string]: string;
}

/** Built-in response actions a custom toolbar item can stand in for (icon class → action). */
const RESPONSE_SOURCE_ACTIONS: SourceActions = {
    'e-icons e-assist-copy': 'copy',
    'e-icons e-assist-like': 'feedback-positive',
    'e-icons e-assist-dislike': 'feedback-negative',
    'e-icons e-assist-audio': 'speak',
    'e-icons e-assist-regenerate': 'reload'
};

/** Built-in prompt actions a custom toolbar item can stand in for. */
const PROMPT_SOURCE_ACTIONS: SourceActions = {
    'e-icons e-assist-copy': 'copy',
    'e-icons e-assist-edit': 'edit'
};

/**
 * Icon-font classes of a toolbar item, normalized for comparison with the built-in source classes.
 *
 * @param {CustomItem} item - Toolbar item.
 * @returns {string} Space-separated classes.
 */
function itemIconCss(item: CustomItem): string {
    return ((item.iconCss || '') + ' ' + (item.cssClass || '')).replace(/\s+/g, ' ').trim();
}

/**
 * True when a configured item uses the same icon class as a built-in response or prompt action.
 *
 * @param {CustomItem} item - Toolbar item.
 * @param {string} source - Built-in icon class (`e-icons e-assist-copy` and the like).
 * @returns {boolean} Match.
 */
function matchesSourceClass(item: CustomItem, source: string): boolean {
    const classes: string[] = itemIconCss(item).split(' ').filter((c: string): boolean => !!c);
    return source.split(' ').every((c: string): boolean => classes.indexOf(c) > -1);
}

/**
 * The configured item that stands in for a built-in action, if any.
 *
 * @param {CustomItem[]} items - Configured toolbar items.
 * @param {string} action - Built-in action name.
 * @param {SourceActions} sources - Icon class to action.
 * @returns {CustomItem} Matching item, or null.
 */
function sourceItem(items: CustomItem[], action: string, sources: SourceActions): CustomItem {
    const source: string = Object.keys(sources).filter((key: string): boolean => sources[key as string] === action)[0];
    if (!source) {
        return null;
    }
    return items.filter((item: CustomItem): boolean => matchesSourceClass(item, source))[0] || null;
}

/**
 * One host-defined action bar button.
 *
 * @param {CustomItem} it - Toolbar item.
 * @returns {HTMLElement} Button.
 */
function customButton(it: CustomItem): HTMLElement {
    const element: HTMLElement = h('button', 'e-assist-icon-btn' + (it.cssClass ? ' ' + it.cssClass : ''), {
        type: 'button', 'data-assist-custom': it.id || null, 'aria-label': it.tooltip || it.id, 'data-assist-tip': it.tooltip || null
    });
    if (it.iconCss) {
        element.appendChild(h('span', it.iconCss, { 'aria-hidden': 'true' }));
    }
    return element;
}

/**
 * Host-defined action bar buttons for a role. Items whose icon class matches a built-in action are omitted here;
 * that action is rendered once from the configured item.
 *
 * @param {Context} ctx - Context.
 * @param {string} role - `user` or `assistant`.
 * @returns {HTMLElement[]} Buttons.
 */
function customButtons(ctx: Context, role: 'user' | 'assistant'): HTMLElement[] {
    const sources: SourceActions = role === 'assistant' ? RESPONSE_SOURCE_ACTIONS : PROMPT_SOURCE_ACTIONS;
    return ctx.customItems(role).filter((it: CustomItem): boolean =>
        !Object.keys(sources).some((key: string): boolean => matchesSourceClass(it, key))).map(customButton);
}

/**
 * Built-in action button. A configured item with the same icon class supplies the tooltip, classes and id
 * (so `itemClicked` still fires) and is not rendered again beside it.
 *
 * @param {Context} ctx - Context.
 * @param {string} role - `user` or `assistant`.
 * @param {string} action - Built-in action.
 * @param {string} iconName - Default icon.
 * @param {string} label - Default accessible name.
 * @param {Attrs} attrs - Extra attributes.
 * @returns {HTMLElement} Button.
 */
function actionButton(
    ctx: Context, role: 'user' | 'assistant', action: string, iconName: string, label: string, attrs?: { [name: string]: string }
): HTMLElement {
    const sources: SourceActions = role === 'assistant' ? RESPONSE_SOURCE_ACTIONS : PROMPT_SOURCE_ACTIONS;
    const item: CustomItem = sourceItem(ctx.customItems(role), action, sources);
    const tip: string = item && item.tooltip ? item.tooltip : label;
    const b: HTMLButtonElement = iconButton(iconName, tip, Object.assign({
        'data-assist-action': action,
        'data-assist-custom': item && item.id ? item.id : null,
        'aria-label': tip
    }, attrs || {}));
    if (item && item.cssClass) {
        b.className += ' ' + item.cssClass;
    }
    return b;
}

/**
 * Copy button; shows a check while the message was just copied.
 * Hidden when a configured toolbar does not include the copy icon class.
 *
 * @param {Context} ctx - Context.
 * @param {string} role - `user` or `assistant`.
 * @param {MessageNode} n - Message.
 * @param {MessageUiState} ui - UI state.
 * @returns {HTMLElement} Button.
 */
function copyButton(ctx: Context, role: 'user' | 'assistant', n: MessageNode, ui: MessageUiState): HTMLElement {
    const copied: boolean = ui.copied === n.id;
    return actionButton(ctx, role, 'copy', copied ? 'check' : 'copy', ctx.t(copied ? 'message.copied' : 'message.copy'));
}

/**
 * User message (`Message.Root` with `data-role="user"`).
 *
 * @param {Context} ctx - Context.
 * @param {MessageNode} n - Message.
 * @param {MessageRenderOptions} o - Options.
 * @returns {HTMLElement} Article.
 */
export function userMessage(ctx: Context, n: MessageNode, o: MessageRenderOptions): HTMLElement {
    const art: HTMLElement = h('article', 'e-assist-message', {
        'data-role': 'user', 'data-id': n.id, 'data-last': o.isLast ? 'true' : null, 'aria-label': ctx.t('message.youSaid'),
        'data-editing': o.ui.editing === n.id ? 'true' : null
    });
    if (o.ui.editing === n.id) {
        const ta: HTMLTextAreaElement = h('textarea', null, { rows: 3, id: 'e-assist-edit-' + n.id, 'aria-label': ctx.t('message.editLabel'),
            'data-assist-draft': 'edit:' + n.id });
        // The text being edited survives re-renders of the thread (kept as a draft until Send or Cancel).
        const draft: string = draftOf<string>(o.ui, 'edit:' + n.id);
        ta.value = draft !== undefined ? draft :
            (n.segments || []).map((s: Segment): string => s.type === 'text' ? s.text : (s.kind === 'skill' ? '/' : '@') + s.label).join('');
        art.appendChild(h('form', 'e-assist-message-editor', { 'data-assist-form': 'edit' }, [
            ta,
            h('div', 'e-assist-row', null, [
                button(ctx.t('message.cancel'), 'ghost', 'sm', null, { 'data-assist-action': 'edit-cancel' }),
                button(ctx.t('message.send'), 'primary', 'sm', null, { type: 'submit' })
            ])
        ]));
        return art;
    }
    if (n.attachedFiles && n.attachedFiles.length) {
        art.appendChild(h('div', 'e-assist-message-attachments', null, n.attachedFiles.map((a: typeof n.attachedFiles[0]): HTMLElement =>
            attachment(ctx, a, false))));
    }
    if (n.quote) {
        // A quote taken from an answer links back to it: click to scroll there and highlight the quoted text.
        art.appendChild(n.quoteSource ? h('button', 'e-assist-message-quote', { type: 'button', 'data-assist-action': 'goto-quote',
            'data-source': n.quoteSource, title: ctx.t('message.goToQuote') }, [n.quote]) : h('blockquote', 'e-assist-message-quote', null, [n.quote]));
    }
    const bubble: HTMLElement = h('div', 'e-assist-message-bubble');
    if (!messageTemplate(ctx, o.ui, 'promptItemTemplate', n, false,
                         { message: n, prompt: promptText(n), toolbarItems: ctx.toolbarItems('user'), index: promptIndex(ctx, n.id),
                             attachedFiles: n.attachedFiles || [] }, bubble)) {
        for (const state of n.segments || []) {
            bubble.appendChild(state.type === 'text' ? document.createTextNode(state.text || '') : mentionChip(state, false));
        }
    }
    art.appendChild(bubble);
    const promptIconCss: string = (ctx.view().promptIconCss || '').trim();
    if (promptIconCss) {
        art.appendChild(h('span', 'e-prompt-icon e-icons ' + promptIconCss));
    }
    // The composer tools the prompt was sent with (read-only pills; unknown ids are left out).
    const toolDefs: ComposerTool[] = ctx.runtime.getState().config.composerTools || [];
    const used: ComposerTool[] = (n.tools || [])
        .map((id: string): ComposerTool => toolDefs.filter((x: ComposerTool): boolean => x.id === id)[0])
        .filter((x: ComposerTool): boolean => !!x);
    if (used.length) {
        art.appendChild(h('ul', 'e-assist-message-tools', { 'aria-label': ctx.t('message.toolsUsed') }, used.map((tool: ComposerTool): HTMLElement =>
            h('li', 'e-assist-tool-pill', null, [icon(tool.icon || 'tool', 'sm'), tool.name]))));
    }
    if (n.redactedCount) {
        art.appendChild(h('p', 'e-assist-message-note', { 'data-variant': 'redacted' }, [icon('lock', 'sm'),
            ctx.t('message.redacted', { count: n.redactedCount })]));
    }
    if (n.sendStatus === 'failed') {
        art.appendChild(h('p', 'e-assist-message-note', { 'data-variant': 'failed', role: 'alert' }, [icon('alert', 'sm'), ctx.t('message.notSentOffline'),
            button(ctx.t('message.retry'), 'ghost', 'xs', 'regenerate', { 'data-assist-action': 'resend' })]));
    }
    const bar: HTMLElement = h('div', 'e-assist-action-bar', { role: 'toolbar', 'aria-label': ctx.t('message.userActions') });
    if (ctx.toolbarWidth) {
        const width: string = formatUnit(ctx.toolbarWidth('user'));
        if (width && width !== '100%') {
            bar.style.width = width;
        }
    }
    const bp: HTMLElement = branchPicker(ctx, o.thread, n);
    if (bp) {
        bar.appendChild(bp);
    }
    const promptItems: CustomItem[] = ctx.customItems('user');
    const busy: boolean = ctx.runtime.isRunning();
    const promptActions: { [action: string]: HTMLElement } = {
        'copy': copyButton(ctx, 'user', n, o.ui),
        // Editing waits for the running response: the button stays focusable but is marked unavailable and says why.
        'edit': actionButton(ctx, 'user', 'edit', 'pencil', ctx.t('message.edit'), {
            'aria-label': ctx.t('message.editLabel'), 'aria-disabled': busy ? 'true' : null,
            'data-assist-tip': busy ? ctx.t('message.editDisabledRunning') : ctx.t('message.edit')
        })
    };
    if (promptItems.length) {
        // A configured collection replaces the defaults. A matching icon class keeps that default action, rendered once.
        promptItems.forEach((item: CustomItem): void => {
            if (item.visible === false) {
                return;
            }
            const action: string = Object.keys(PROMPT_SOURCE_ACTIONS).filter((key: string): boolean =>
                matchesSourceClass(item, key)).map((key: string): string => PROMPT_SOURCE_ACTIONS[key as string])[0];
            if (action && promptActions[action as string]) {
                bar.appendChild(promptActions[action as string]);
            } else if (!action) {
                bar.appendChild(customButton(item));
            }
        });
    } else {
        ['copy', 'edit'].forEach((action: string): void => {
            if (promptActions[action as string]) {
                bar.appendChild(promptActions[action as string]);
            }
        });
    }
    art.appendChild(bar);
    return art;
}

/**
 * Assistant message (`Message.Root` with `data-role="assistant"`).
 *
 * @param {Context} ctx - Context.
 * @param {MessageNode} n - Message.
 * @param {MessageRenderOptions} o - Options.
 * @returns {HTMLElement} Article.
 */
export function assistantMessage(ctx: Context, n: MessageNode, o: MessageRenderOptions): HTMLElement {
    const value: ReturnType<Context['view']> = ctx.view();
    const running: boolean = n.status === 'running';
    const parts: MessagePart[] = n.parts || [];
    const art: HTMLElement = h('article', 'e-assist-message', {
        'data-role': 'assistant', 'data-id': n.id, 'data-status': n.status || 'complete', 'data-last': o.isLast ? 'true' : null,
        'aria-label': ctx.t('message.assistantSaid', { assistant: value.assistantName })
    });
    art.appendChild(assistantMark(value.assistantIcon, 'e-assist-mark', { 'aria-hidden': 'true' }));
    const body: HTMLElement = h('div', 'e-assist-message-body');
    art.appendChild(body);
    if (n.agentId) {
        art.setAttribute('data-agent', n.agentId);
        body.appendChild(agentSpeaker(ctx, n.agentId));
    }
    if (running && !parts.length) {
        body.appendChild(waitingIndicator(ctx, n, ctx.t('message.working', { assistant: value.assistantName })));
        appendFooter(ctx, n, o, body, running);
        return art;
    }
    const parent: MessageNode = o.thread.messages[n.parentId];
    const response: string = parts.filter((p: MessagePart): boolean => p.type === 'text').map((p: MessagePart): string => (p as TextPart).text).join('\n\n');
    if (messageTemplate(ctx, o.ui, 'responseItemTemplate', n, running, {
        message: n, response: response, running: running, prompt: parent && parent.role === 'user' ? promptText(parent) : '',
        index: promptIndex(ctx, n.parentId), toolbarItems: ctx.toolbarItems('assistant')
    }, body)) {
        appendFooter(ctx, n, o, body, running);
        return art;
    }
    const hiddenTools: number = value.showToolCalls ? 0 : countHiddenTools(parts);
    if (hiddenTools) {
        body.appendChild(h('div', 'e-assist-tools-hidden', null, [icon('tool', 'sm'), ctx.t('tool.usedTools', { count: hiddenTools })]));
    }
    renderParts(ctx, body, parts, n, o, n.id + ':', false, o.threadId);
    const waiting: number = running ? awaitingTools(parts) : 0;
    if (waiting > 1) {
        const destructive: boolean = parts.some((p: MessagePart): boolean =>
            p.type === 'tool' && (p as ToolPart).status === 'awaiting' && !!(p as ToolPart).destructive);
        body.appendChild(approvalBar(ctx, waiting, destructive));
    }
    appendFooter(ctx, n, o, body, running);
    return art;
}

/**
 * Appends the error / stopped notes, sources button, action bar, feedback form and follow-ups to an assistant message.
 *
 * @param {Context} ctx - Context.
 * @param {MessageNode} n - Message.
 * @param {MessageRenderOptions} o - Options.
 * @param {HTMLElement} body - Message body.
 * @param {boolean} running - Message still running.
 * @returns {void}
 */
function appendFooter(ctx: Context, n: MessageNode, o: MessageRenderOptions, body: HTMLElement, running: boolean): void {
    const value2: ReturnType<Context['view']> = ctx.view();
    if (n.status === 'error') {
        const msg: string = n.error && n.error.code === 'connection_lost' ? ctx.t('message.connectionLost') :
            (n.error && n.error.message) || ctx.t('message.genericError');
        body.appendChild(h('div', 'e-assist-alert', { 'data-variant': 'danger', role: 'alert' }, [icon('alert', 'sm'), h('p', null, null, [msg])]));
        if (!n.error || n.error.retryable !== false) {
            // An answer cut off by a lost connection can also go on where it ended.
            body.appendChild(h('div', null, null, [button(ctx.t('message.retry'), 'outline', 'sm', 'regenerate', { 'data-assist-action': 'retry' }),
                n.canContinue ? button(ctx.t('message.continue'), 'outline', 'sm', 'play', { 'data-assist-action': 'continue' }) : null]));
        }
    }
    if (n.status === 'stopped' && n.stopReason === 'budget') {
        // The limit that stopped this response (stored with it); older messages fall back to the current settings.
        const b: { maxResponseTokens?: number; maxResponseCost?: number; currency?: string } = ctx.runtime.getState().config.budget || {};
        const stop: { kind: string; limit: number } = n.budgetStop ||
            (b.maxResponseTokens ? { kind: 'tokens', limit: b.maxResponseTokens } : { kind: 'cost', limit: b.maxResponseCost || 0 });
        body.appendChild(h('div', 'e-assist-message-stopped', { 'data-reason': 'budget' }, [icon('budget', 'sm'),
            stop.kind === 'cost' ? ctx.t('budget.stoppedCost', { limit: formatAgentCost(stop.limit, b.currency, ctx) }) :
                ctx.t('budget.stoppedTokens', { limit: String(stop.limit) })]));
    } else if (n.status === 'stopped') {
        body.appendChild(h('div', 'e-assist-message-stopped', null, [icon('stop', 'sm'), ctx.t('message.stopped'),
            n.canContinue ? button(ctx.t('message.continue'), 'outline', 'xs', 'play', { 'data-assist-action': 'continue' }) : null]));
    }
    const sources: Source[] = (n.sources || []).filter((s: Source): boolean => !!s);
    if (!running) {
        const speaking: boolean = ctx.runtime.getState().speakingId === n.id;
        const bar: HTMLElement = h('div', 'e-assist-action-bar', { role: 'toolbar', 'aria-label': ctx.t('message.responseActions') });
        bar.style.width = formatUnit(ctx.toolbarWidth ? ctx.toolbarWidth('assistant') : '100%');
        const responseItems: CustomItem[] = ctx.customItems('assistant');
        // An image-only answer has nothing to read aloud.
        const imageOnly: boolean = (n.parts || []).some((p: MessagePart): boolean => p.type === 'tool' && isGeneratedImages(p as ToolPart)) &&
            !(n.parts || []).some((p: MessagePart): boolean => p.type === 'text' && !!(p as TextPart).text);
        // Regenerate answers with the model selected now (the run uses it), not the model of this answer.
        const selected: string = ctx.runtime.getState().model;
        const model: string = selected ? ctx.runtime.modelInfo(selected).name : '';
        const responseActions: { [action: string]: HTMLElement } = {
            'copy': copyButton(ctx, 'assistant', n, o.ui),
            'speak': (!imageOnly || speaking) ? actionButton(ctx, 'assistant', 'speak', speaking ? 'speaker-off' : 'speaker',
                                                             ctx.t(speaking ? 'message.stopReading' : 'message.readAloud'),
                                                             { 'aria-pressed': String(speaking) }) : null,
            'feedback-positive': actionButton(ctx, 'assistant', 'feedback-positive', n.feedback === 'positive' ? 'thumb-up-filled' : 'thumb-up',
                                              ctx.t('message.goodResponse'), { 'aria-pressed': String(n.feedback === 'positive') }),
            'feedback-negative': actionButton(ctx, 'assistant', 'feedback-negative', n.feedback === 'negative' ? 'thumb-down-filled' : 'thumb-down',
                                              ctx.t('message.badResponse'), { 'aria-pressed': String(n.feedback === 'negative') }),
            'reload': actionButton(ctx, 'assistant', 'reload', 'regenerate', ctx.t('message.regenerate'), {
                'data-assist-tip': model ? ctx.t('message.regenerateWith', { model: model }) : ctx.t('message.regenerate')
            })
        };
        // Default actions stay. A configured item with the same icon class is that action (rendered once, in item order).
        const placed: { [action: string]: boolean } = {};
        const placeDefault: (action: string) => void = (action: string): void => {
            if (placed[action as string]) {
                return;
            }
            if (action.indexOf('feedback') === 0 && !value2.showFeedback && !sourceItem(responseItems, action, RESPONSE_SOURCE_ACTIONS)) {
                return;
            }
            if (responseActions[action as string]) {
                bar.appendChild(responseActions[action as string]);
                placed[action as string] = true;
            }
        };
        if (responseItems.length) {
            // A configured collection replaces the defaults. A matching icon class keeps that default action, rendered once.
            responseItems.forEach((item: CustomItem): void => {
                if (item.visible === false) {
                    return;
                }
                const action: string = Object.keys(RESPONSE_SOURCE_ACTIONS).filter((key: string): boolean =>
                    matchesSourceClass(item, key)).map((key: string): string => RESPONSE_SOURCE_ACTIONS[key as string])[0];
                if (action) {
                    placeDefault(action);
                } else {
                    bar.appendChild(customButton(item));
                }
            });
        } else {
            ['copy', 'speak', 'feedback-positive', 'feedback-negative', 'reload'].forEach(placeDefault);
        }
        const bp: HTMLElement = branchPicker(ctx, o.thread, n);
        if (bp) {
            bar.appendChild(bp);
        }
        if (value2.allowBranching !== false && !o.thread.temporary && n.status !== 'error') {
            bar.appendChild(iconButton('more', ctx.t('branch.menu'), {
                'data-assist-action': 'message-menu', 'aria-haspopup': 'menu'
            }));
        }
        if (value2.showResponseDetails && n.status !== 'error' && (n.timing || n.usage)) {
            // Answers with usage but no timing (host or seeded data) still open their details.
            const text: string = n.timing ? formatDuration(n.timing.durationMs, ctx) : '';
            bar.appendChild(h('button', 'e-assist-response-details', {
                type: 'button', 'data-assist-action': 'details', 'aria-haspopup': 'dialog', 'aria-expanded': 'false',
                'aria-label': text ? ctx.t('details.ariaLabel', { duration: text }) : ctx.t('details.button')
            }, [text || icon('chart', 'sm')]));
        }
        if (sources.length && n.status === 'complete') {
            bar.appendChild(h('button', 'e-assist-sources-btn', { type: 'button', 'data-assist-action': 'sources', 'aria-haspopup': 'dialog' }, [
                h('span', 'e-assist-favs', null, sources.slice(0, 4).map((s: Source): HTMLElement => siteInitial(sourceDomain(s)))),
                ctx.t('sources.button', { count: sources.length })
            ]));
        }
        body.appendChild(bar);
    }
    if (o.ui.feedbackOpen === n.id) {
        // Pressed reasons and the comment are kept as a draft, so a re-render of the thread does not reset the form.
        const draft: FeedbackDraft = draftOf<FeedbackDraft>(o.ui, 'feedback:' + n.id) || { reasons: [], comment: '' };
        const chips: Child[] = FEEDBACK_REASONS.map((k: string): HTMLElement =>
            h('button', 'e-assist-chip', { type: 'button', 'data-assist-action': 'feedback-reason', 'data-reason': k,
                'aria-pressed': String(draft.reasons.indexOf(k) > -1) }, [ctx.t('feedback.' + k)]));
        const comment: HTMLTextAreaElement = h('textarea', 'e-assist-input', { rows: 2, placeholder: ctx.t('feedback.details'),
            'aria-label': ctx.t('feedback.details'), 'data-assist-draft': 'feedback:' + n.id });
        comment.value = draft.comment || '';
        body.appendChild(h('form', 'e-assist-feedback', { 'data-assist-form': 'feedback' }, [
            h('b', 'e-assist-feedback-title', null, [ctx.t('feedback.title')]),
            h('div', 'e-assist-feedback-chips', { role: 'group', 'aria-label': ctx.t('feedback.title') }, chips),
            comment,
            h('div', 'e-assist-row', null, [
                button(ctx.t('message.cancel'), 'ghost', 'sm', null, { 'data-assist-action': 'feedback-cancel' }),
                button(ctx.t('feedback.submit'), 'primary', 'sm', null, { type: 'submit' })
            ])
        ]));
    }
    if (o.isLast && !running && value2.showSuggestions && n.status === 'complete' && n.suggestions && n.suggestions.length && !o.running) {
        body.appendChild(h('div', 'e-assist-message-followups', { role: 'group', 'aria-label': ctx.t('suggestions.followUps') },
                           n.suggestions.slice(0, MAX_SUGGESTIONS).map((s: string): HTMLElement =>
                               h('button', 'e-assist-suggestion', { type: 'button', 'data-assist-action': 'follow-up', 'data-text': s }, [s]))));
    }
}
