/**
 * MessagePart views (docs/ai-assistview/03-views.md §4): Markdown, Reasoning, Tool (+ result renderers),
 * File, Attachment and connector/site glyphs. Pure render functions: (data, context) → element.
 */
import { SanitizeHtmlHelper } from '@syncfusion/ej2-base';
import { Context } from './context';
import { h, icon, iconButton, button, Child } from '../dom/util';
import { renderMarkdownBlocks, codeBlockHtml } from '../core/markdown';
import { escapeHtml, sanitizeTree, isSafeUrl } from '../core/security';
import { siteColor, formatSize, formatDuration, fileExt, fileTypeColor, previewKind, fileKindLabel, displayName } from '../core/format';
import { ToolPart, ReasoningPart, FilePart, Attachment, MessageNode, Source, Connector, ToolResult, ActionPart, TextPart } from '../core/types';
import { diffView, diffStatsBadge } from './diff-view';

/**
 * True when a finished image tool result is the response, not a card preview.
 *
 * @param {ToolPart} p - Tool part.
 * @returns {boolean} Whether the part is a completed image result.
 */
export function isGeneratedImages(p: ToolPart): boolean {
    return p.status === 'complete' && !!(p.result && p.result.kind === 'images' && (p.result.items as unknown[]) && (p.result.items as unknown[]).length);
}

/** Per-view UI state that is not part of the runtime state. */
export interface PartUiState {
    open: { [key: string]: boolean };
    /**
     * Unsent input of interactive parts, kept across re-renders: `args:<toolCallId>` (edited JSON), `deny:<toolCallId>` (reason),
     * `q:<questionId>` (`{ selected, text }`), `plan:<planId>` (`{ items, feedback }`), `ui:<uiId>` (field values).
     */
    drafts?: { [key: string]: unknown };
    /** Open sub-forms: `args:<toolCallId>`, `deny:<toolCallId>`, `plan:<planId>`, `planReject:<planId>`. */
    forms?: { [key: string]: boolean };
}

/**
 * Draft value of an interactive part.
 *
 * @param {PartUiState} ui - UI state.
 * @param {string} key - Draft key.
 * @returns {*} The draft, or undefined.
 */
export function draftOf<T>(ui: PartUiState, key: string): T {
    return ui.drafts ? ui.drafts[key as string] as T : undefined;
}

/**
 * Connector glyph (two letters on the connector color).
 *
 * @param {Connector} c - Connector.
 * @param {boolean} large - 36 px variant.
 * @returns {HTMLElement} Glyph.
 */
export function glyph(c: Connector, large?: boolean): HTMLElement {
    const element: HTMLElement = h('span', 'e-assist-glyph', { 'aria-hidden': 'true', 'data-size': large ? 'lg' : null },
                                   [(c && c.glyph) || ((c && c.name) || '?').slice(0, 2).toUpperCase()]);
    element.style.setProperty('--e-assist-glyph-color', (c && c.color) || '#666666');
    return element;
}

/**
 * Site initial for a domain.
 *
 * @param {string} domain - Domain.
 * @returns {HTMLElement} Initial.
 */
export function siteInitial(domain: string): HTMLElement {
    const text: string = (domain || '?').replace(/^www\./, '');
    const element: HTMLElement = h('span', 'e-assist-fav', { 'aria-hidden': 'true' }, [text[0].toUpperCase()]);
    element.style.setProperty('--e-assist-fav-color', siteColor(text));
    return element;
}

/**
 * Markdown part (`Markdown.Root`). The only view that inserts an HTML string.
 *
 * @param {Context} ctx - Context.
 * @param {string} text - Markdown.
 * @param {Source[]} sources - Sources for citations.
 * @param {boolean} streaming - Message running.
 * @returns {HTMLElement} Markdown element.
 */
/**
 * Fills an existing markdown element. Used while streaming so a token does not rebuild the message (and so the
 * response toolbar is not created a frame after the last text).
 *
 * @param {Context} ctx - Context.
 * @param {HTMLElement} el - Markdown element.
 * @param {string} text - Markdown.
 * @param {Source[]} sources - Sources for citations.
 * @param {boolean} streaming - Message running.
 * @returns {void}
 */
export function fillMarkdown(ctx: Context, el: HTMLElement, text: string, sources: Source[], streaming: boolean): void {
    el.innerHTML = renderMarkdownBlocks(text, {
        sources: sources, streaming: streaming, citations: ctx.view().showInlineCitations, t: ctx.t
    });
    sanitizeTree(el);
    const chips: HTMLElement[] = Array.prototype.slice.call(el.querySelectorAll('.e-assist-citation'));
    for (const chip of chips) {
        chip.setAttribute('aria-expanded', 'false');
    }
    if (streaming) {
        const caret: HTMLElement = h('span', 'e-assist-caret', { 'aria-hidden': 'true' });
        const last: Element = el.lastElementChild;
        const host: Element = last && /^(P|LI|H2|H3|H4)$/.test(last.tagName) ? last :
            last && (last.tagName === 'UL' || last.tagName === 'OL') && last.lastElementChild ? last.lastElementChild : el;
        host.appendChild(caret);
    }
    ctx.hydrator.hydrate(el);
    ctx.streamingMarkdown = streaming ? el : null;
}

/**
 * Markdown block of an answer or a reasoning part.
 *
 * @param {Context} ctx - Context.
 * @param {string} text - Markdown source.
 * @param {Source[]} sources - Citations the text may reference.
 * @param {boolean} streaming - True while the text is still arriving.
 * @returns {HTMLElement} Markdown element.
 */
/**
 * Renders a text part. HTML already converted by `MarkdownConverter` is inserted as-is; other text is Markdown.
 *
 * @param {Context} ctx - Context.
 * @param {TextPart} part - Text part.
 * @param {Source[]} sources - Citations the text may reference.
 * @param {boolean} streaming - True while the text is still arriving.
 * @returns {HTMLElement} Markdown element.
 */
export function textPart(ctx: Context, part: TextPart, sources: Source[], streaming: boolean): HTMLElement {
    if (part.html) {
        const element: HTMLElement = h('div', 'e-assist-markdown');
        element.innerHTML = part.html;
        sanitizeTree(element);
        if (streaming) {
            // Keep the caret next to the last streamed text, inside the last block.
            const last: Element = element.lastElementChild;
            const host: Element = last && /^(P|LI|H1|H2|H3|H4|H5|H6)$/.test(last.tagName) ? last :
                last && (last.tagName === 'UL' || last.tagName === 'OL') && last.lastElementChild ? last.lastElementChild : element;
            host.appendChild(h('span', 'e-assist-caret', { 'aria-hidden': 'true' }));
        }
        return element;
    }
    return markdown(ctx, part.text, sources, streaming);
}

export function markdown(ctx: Context, text: string, sources: Source[], streaming: boolean): HTMLElement {
    const element: HTMLElement = h('div', 'e-assist-markdown');
    // Keep the height of the previous render while the next one is parsed, so a streaming answer does not flash empty.
    const prev: HTMLElement = ctx.streamingMarkdown;
    if (streaming && prev && prev !== element && prev.getBoundingClientRect) {
        const height: number = prev.getBoundingClientRect().height;
        if (height > 0) {
            element.style.minHeight = height + 'px';
        }
    }
    fillMarkdown(ctx, element, text, sources, streaming);
    return element;
}

/**
 * Reasoning part (AV-TOOL-07).
 *
 * @param {Context} ctx - Context.
 * @param {ReasoningPart} p - Part.
 * @param {string} key - UI-state key.
 * @param {boolean} live - Run active and part not done.
 * @param {PartUiState} ui - UI state.
 * @returns {HTMLElement} Element.
 */
export function reasoning(ctx: Context, p: ReasoningPart, key: string, live: boolean, ui: PartUiState): HTMLElement {
    // While it streams the content is shown unless the user collapsed it; when done it is shown only when the user opened it.
    const pref: boolean = ui.open[key as string];
    // A duration is shown only when one was measured or reported (seeded or host reasoning without one reads "Thought").
    const measured: boolean = typeof p.durationMs === 'number' && p.durationMs > 0;
    const label: string = !p.done ? ctx.t('reasoning.thinking') : measured ?
        ctx.t('reasoning.thoughtFor', { seconds: Math.max(1, Math.round(p.durationMs / 1000)) }) : ctx.t('reasoning.thought');
    const shown: boolean = !p.done && live ? pref !== false : !!pref;
    const contentId: string = 'e-assist-reasoning-' + key.replace(/[^\w-]/g, '-');
    const trigger: HTMLElement = h('button', 'e-assist-reasoning-trigger', {
        type: 'button', 'aria-expanded': String(shown), 'data-assist-action': 'toggle-part', 'data-key': key,
        'aria-controls': shown ? contentId : null
    }, [h('span', p.done ? null : 'e-assist-shimmer', null, [label]), icon('chevron-right', 'sm')]);
    const element: HTMLElement = h('div', 'e-assist-reasoning', { 'data-open': shown ? 'true' : null }, [trigger]);
    if (shown) {
        // Reasoning is Markdown like the answer (sanitized the same way); it cites no sources.
        element.appendChild(h('div', 'e-assist-reasoning-content', { id: contentId }, [markdown(ctx, p.text, [], !p.done && live)]));
    }
    return element;
}

/**
 * Status badge of a tool or action part (spinner, duration, approval, denied, cancelled, failed).
 *
 * @param {Context} ctx - Context.
 * @param {ToolPart | ActionPart} p - Part.
 * @returns {HTMLElement} Status element.
 */
function statusOf(ctx: Context, p: ToolPart | ActionPart): HTMLElement {
    const runtimeState: string = p.status;
    const span: HTMLElement = h('span', 'e-assist-tool-status', { 'data-status': runtimeState });
    switch (runtimeState) {
    case 'running': span.appendChild(h('span', 'e-assist-spinner')); span.appendChild(document.createTextNode(ctx.t('tool.running'))); break;
    case 'awaiting': span.appendChild(icon('approval', 'sm')); span.appendChild(document.createTextNode(ctx.t('tool.needsApproval'))); break;
    case 'complete':
        span.appendChild(icon('check', 'sm'));
        span.appendChild(document.createTextNode(formatDuration((p as ToolPart).durationMs || 900, ctx)));
        break;
    case 'denied': span.appendChild(icon('close', 'sm')); span.appendChild(document.createTextNode(ctx.t('tool.notRun'))); break;
    case 'cancelled': span.appendChild(icon('stop', 'sm')); span.appendChild(document.createTextNode(ctx.t('tool.cancelled'))); break;
    case 'error': span.appendChild(icon('alert', 'sm')); span.appendChild(document.createTextNode(ctx.t('tool.failed'))); break;
    default: break;
    }
    return span;
}

/**
 * Pretty-printed JSON; falls back to `String(v)` for values that cannot be serialized.
 *
 * @param {*} v - Value.
 * @returns {string} JSON text.
 */
function json(v: unknown): string {
    try {
        return JSON.stringify(v, null, 2) || '';
    } catch (e) {
        return String(v);
    }
}

/**
 * Horizontal bar chart from a `chart` tool result (AV-RICH-06).
 *
 * @param {ToolResult} r - Result.
 * @returns {HTMLElement} Figure.
 */
export function chart(r: ToolResult): HTMLElement {
    const data: [string, number][] = ((r.data as [string, number][]) || [])
        .map((d: [string, number]): [string, number] => [String(d[0]), Number(d[1]) || 0]);
    const index: number = 560;
    const rowH: number = 36;
    const left: number = 96;
    const right: number = 76;
    const H: number = data.length * rowH + 22;
    let max: number = 0;
    for (const d of data) {
        max = Math.max(max, d[1]);
    }
    max = max || 1;
    // About three grid lines at a "nice" step (1, 2, 4, 5 or 10 times a power of ten).
    const raw: number = max / 3;
    const mag: number = Math.pow(10, Math.floor(Math.log(raw) / Math.LN10));
    const norm: number = raw / mag;
    const step: number = (norm <= 1 ? 1 : norm <= 2 ? 2 : norm <= 4 ? 4 : norm <= 5 ? 5 : 10) * mag;
    const ticks: number[] = [];
    for (let i: number = 0; i * step <= max + 1e-9; i++) {
        ticks.push(Math.round(i * step * 1000) / 1000);
    }
    const x: (v: number) => number = (v: number): number => left + (v / max) * (index - left - right);
    const fmt: (v: number) => string = (v: number): string => String(r.prefix || '') + v + String(r.suffix || '');
    const title: string = String(r.title || '');
    let svg: string = '<svg viewBox="0 0 ' + index + ' ' + H + '" role="img" aria-label="' + escapeHtml(title + ': ' +
        data.map((d: [string, number]): string => d[0] + ' ' + fmt(d[1])).join(', ')) + '">';
    for (const tk of ticks) {
        svg += '<line class="e-assist-chart-grid" x1="' + x(tk) + '" x2="' + x(tk) + '" y1="0" y2="' + (H - 20) + '"/>' +
            '<text class="e-assist-chart-label e-assist-chart-tick" x="' + x(tk) + '" y="' + (H - 4) + '" text-anchor="middle">' + escapeHtml(fmt(tk)) + '</text>';
    }
    data.forEach((d: [string, number], i: number): void => {
        const y: number = i * rowH + 6;
        const w: number = Math.max(2, x(d[1]) - left);
        svg += '<text class="e-assist-chart-label" x="' + (left - 10) + '" y="' + (y + rowH / 2 - 2) + '" text-anchor="end" dominant-baseline="middle">' +
            escapeHtml(d[0]) + '</text><rect class="e-assist-chart-bar" data-dim="' + (i ? 'true' : 'false') + '" x="' + left + '" y="' + y +
            '" width="' + w + '" height="' + (rowH - 14) + '" rx="4"/><text class="e-assist-chart-value" x="' + (left + w + 8) + '" y="' +
            (y + rowH / 2 - 2) + '" dominant-baseline="middle">' + escapeHtml(fmt(d[1])) + '</text>';
    });
    svg += '</svg>';
    const fig: HTMLElement = h('figure', 'e-assist-chart', null, [h('figcaption', 'e-assist-chart-title', null, [title])]);
    const holder: HTMLElement = h('div', 'e-assist-chart-plot');
    holder.innerHTML = svg;
    fig.appendChild(holder);
    return fig;
}

/**
 * True for image sources that may be shown: safe http(s) URLs, image data URIs and blob URLs.
 *
 * @param {string} src - Image source.
 * @returns {boolean} True when safe.
 */
function safeImage(src: string): boolean {
    return isSafeUrl(src) || /^data:image\/(png|jpeg|gif|webp|svg\+xml)[;,]/i.test(src || '') || /^blob:/.test(src || '');
}

/**
 * Image grid (AV-RICH-07).
 *
 * @param {Context} ctx - Context.
 * @param {Object[]} items - Images.
 * @returns {HTMLElement} Grid.
 */
export function images(ctx: Context, items: { src: string; alt?: string }[]): HTMLElement {
    const grid: HTMLElement = h('div', 'e-assist-images');
    for (const it of items || []) {
        if (!safeImage(it.src)) {
            continue;
        }
        const alt: string = it.alt || '';
        grid.appendChild(h('button', null, { type: 'button', 'data-assist-action': 'open-image', 'aria-label': ctx.t('image.open', { alt: alt || ctx.t('image.untitled') }) },
                           [h('img', null, { src: it.src, alt: alt, loading: 'lazy' })]));
    }
    return grid;
}

/**
 * List result renderer (`kind: 'list'`): title, subtitle, site initial or icon, and a badge per item.
 *
 * @param {ToolResult} r - Result.
 * @returns {HTMLElement} List element.
 */
function resultList(r: ToolResult): HTMLElement {
    const ul: HTMLElement = h('ul', 'e-assist-result-list');
    for (const it of (r.items as { title: string; sub?: string; fav?: string; ico?: string; meta?: string }[]) || []) {
        ul.appendChild(h('li', null, null, [
            it.fav ? siteInitial(it.fav) : h('span', 'e-assist-result-icon', null, [icon(it.ico || 'file', 'sm')]),
            h('span', 'e-assist-result-text', null, [h('b', null, null, [it.title]), h('small', null, null, [it.sub || ''])]),
            it.meta ? h('span', 'e-assist-badge', null, [it.meta]) : null
        ]));
    }
    return ul;
}

/**
 * Diff result (`kind: 'diff'`, with `before` / `after` or `patch`, optional `path`).
 *
 * @param {Context} ctx - Context.
 * @param {ToolResult} r - Result.
 * @param {string} key - UI-state key.
 * @param {PartUiState} ui - UI state.
 * @returns {HTMLElement} Diff.
 */
function diffResult(ctx: Context, r: ToolResult, key: string, ui: PartUiState): HTMLElement {
    const value: { element: HTMLElement; stats: { added: number; removed: number }; tools: HTMLElement[] } =
        diffView(ctx, { before: r.before as string, after: r.after as string, patch: r.patch as string }, key, ui.open);
    return h('div', 'e-assist-diff', { 'data-key': key }, [
        h('div', 'e-assist-diff-header', null, [icon('diff', 'sm'), h('span', 'e-assist-diff-path', null, [String(r.path || r.title || ctx.t('diff.changes'))]),
            diffStatsBadge(ctx, value.stats), h('span', 'e-assist-grow')].concat(value.tools)),
        value.element
    ]);
}

/**
 * Built-in result renderer (`Tool.Result`): list, chart, images, code, diff, text, JSON.
 *
 * @param {Context} ctx - Context.
 * @param {ToolResult} r - Result.
 * @param {string} key - UI-state key of the tool part (diff mode and expansion).
 * @param {PartUiState} ui - UI state.
 * @returns {HTMLElement} Element.
 */
export function result(ctx: Context, r: ToolResult, key?: string, ui?: PartUiState): HTMLElement {
    if (!r) {
        return null;
    }
    switch (r.kind) {
    case 'list': return resultList(r);
    case 'chart': return chart(r);
    case 'images': return images(ctx, r.items as { src: string; alt?: string }[]);
    case 'code': {
        const box: HTMLElement = h('div', 'e-assist-tool-code');
        const md: HTMLElement = h('div', 'e-assist-markdown');
        md.innerHTML = codeBlockHtml(String(r.code || ''), /^[a-z0-9+#.-]{1,20}$/.test(String(r.lang || '')) ? String(r.lang) : '', ctx.t);
        sanitizeTree(md);
        ctx.hydrator.hydrate(md);
        box.appendChild(md);
        if (r.output) {
            box.appendChild(h('h5', null, null, [ctx.t('tool.output')]));
            box.appendChild(h('pre', null, null, [String(r.output)]));
        }
        return box;
    }
    case 'diff': return diffResult(ctx, r, key || 'diff', ui || { open: {} });
    case 'text': return h('p', 'e-assist-tool-text', null, [String(r.text || '')]);
    default: return h('pre', null, null, [json(r)]);
    }
}

/**
 * Leading status icon of a timeline row.
 *
 * @param {string} status - Part status.
 * @returns {HTMLElement} Icon.
 */
function markIcon(status: string): HTMLElement {
    switch (status) {
    case 'running': return h('span', 'e-assist-spinner');
    case 'awaiting': return icon('approval', 'sm');
    case 'complete': return icon('check', 'sm');
    case 'denied': return icon('close', 'sm');
    case 'cancelled': return icon('stop', 'sm');
    case 'error': return icon('alert', 'sm');
    default: return icon('circle', 'sm');
    }
}

/**
 * Visible sentence of a timeline tool row (`Used tool: search`). Status words stay in the status node for tests.
 *
 * @param {Context} ctx - Context.
 * @param {ToolPart | ActionPart} p - Part.
 * @param {string} name - Tool or action name.
 * @returns {string} Sentence.
 */
export function toolSentence(ctx: Context, p: ToolPart | ActionPart, name: string): string {
    const tool: string = name || '';
    switch (p.status) {
    case 'running': return ctx.t('tool.using', { tool: tool });
    case 'error': return ctx.t('tool.failedUse', { tool: tool });
    case 'awaiting': return ctx.t('tool.awaitingUse', { tool: tool });
    case 'denied': return ctx.t('tool.deniedUse', { tool: tool });
    case 'cancelled': return ctx.t('tool.cancelledUse', { tool: tool });
    default: return ctx.t('tool.used', { tool: tool });
    }
}

/**
 * Timeline sentence with the tool name in bold (`Used tool:` + `read_file`).
 *
 * @param {Context} ctx - Context.
 * @param {ToolPart | ActionPart} p - Part.
 * @param {string} name - Tool or action name.
 * @returns {HTMLElement} Sentence.
 */
function toolSentenceEl(ctx: Context, p: ToolPart | ActionPart, name: string): HTMLElement {
    let key: string = 'tool.usedPrefix';
    switch (p.status) {
    case 'running': key = 'tool.usingPrefix'; break;
    case 'error': key = 'tool.failedUsePrefix'; break;
    case 'awaiting': key = 'tool.awaitingUsePrefix'; break;
    case 'denied': key = 'tool.deniedUsePrefix'; break;
    case 'cancelled': key = 'tool.cancelledUsePrefix'; break;
    default: key = 'tool.usedPrefix'; break;
    }
    return h('span', 'e-assist-tool-sentence', { 'aria-hidden': 'true' }, [
        ctx.t(key) + ' ',
        h('b', null, null, [name || ''])
    ]);
}

/**
 * Tool card (`Tool.Root`, AV-TOOL-01/02). The row is a timeline step; details open under it.
 *
 * @param {Context} ctx - Context.
 * @param {ToolPart} p - Part.
 * @param {string} key - UI-state key.
 * @param {PartUiState} ui - UI state.
 * @param {MessageNode} message - Owning message.
 * @returns {HTMLElement} Card.
 */
export function toolCard(ctx: Context, p: ToolPart, key: string, ui: PartUiState, message: MessageNode): HTMLElement {
    const connector2: Connector = ctx.runtime.connector(p.server) || { id: p.server, name: p.server, tools: [] };
    // Failed calls, and calls denied with a reason, open so the reason is visible.
    const open: boolean = ui.open[key as string] !== undefined ? ui.open[key as string] : p.status === 'error' || (p.status === 'denied' && !!p.denyReason);
    const untrusted: boolean = !!p.untrusted;
    const card: HTMLElement = h('div', 'e-assist-tool', {
        'data-status': p.status, 'data-untrusted': untrusted ? 'true' : null, 'data-open': open ? 'true' : null, 'data-kind': 'tool',
        'data-timeline': 'true', 'data-server': p.server, 'data-tool-call-id': p.toolCallId,
        'data-destructive': p.destructive ? 'true' : null
    });
    // The header controls the details body (rendered while open), as the reasoning trigger does.
    const bodyId: string = 'e-assist-tool-' + key.replace(/[^\w-]/g, '-');
    const header: HTMLElement = h('button', 'e-assist-tool-header', {
        type: 'button', 'aria-expanded': String(open), 'data-assist-action': 'toggle-part', 'data-key': key,
        'aria-controls': open ? bodyId : null
    }, [
        glyph(connector2),
        h('span', 'e-assist-tool-mark', { 'aria-hidden': 'true' }, [markIcon(p.status)]),
        toolSentenceEl(ctx, p, p.tool),
        h('span', 'e-assist-tool-name', null, [h('b', null, null, [connector2.name]), h('code', null, null, [p.tool]),
            untrusted ? h('span', 'e-assist-badge', { 'data-variant': 'warn', title: ctx.t('tool.untrustedNote') }, [ctx.t('tool.external')]) : null]),
        statusOf(ctx, p),
        icon('chevron-down', 'sm', 'e-assist-tool-chevron')
    ]);
    header.removeAttribute('aria-label');
    card.appendChild(header);
    const res: ToolResult = p.result;
    if (p.status === 'running' && p.server === 'images') {
        const asked: number = Number((p.args as { n?: number }) && (p.args as { n?: number }).n);
        const count: number = Math.max(1, Math.min(8, asked > 0 ? asked : 1));
        const grid: HTMLElement = h('div', 'e-assist-images');
        for (let index2: number = 0; index2 < count; index2++) {
            grid.appendChild(h('span', 'e-assist-image-skel'));
        }
        card.appendChild(h('div', 'e-assist-tool-body', null, [grid, h('span', 'e-assist-shimmer e-assist-tool-creating', null, [
            ctx.t(count === 1 ? 'tool.creatingImage' : 'tool.creatingImages')])]));
    } else if (p.status === 'running') {
        card.appendChild(h('div', 'e-assist-progress e-assist-tool-progress', { 'aria-hidden': 'true' }));
    }
    if (p.status === 'awaiting' && !p.destructive) {
        card.appendChild(approvalBox(ctx, p, connector2, ui));
    } else if (p.status === 'awaiting') {
        card.appendChild(h('p', 'e-assist-tool-note', null, [ctx.t('a11y.approvalInterrupt', { kind: ctx.t('a11y.kind.tool'), name: p.tool })]));
    }
    if (open) {
        const body: HTMLElement = h('div', 'e-assist-tool-body', { id: bodyId });
        body.appendChild(h('div', 'e-assist-tool-section', { 'data-section': 'arguments' }, [h('h5', null, null, [ctx.t('tool.arguments')]),
            h('pre', null, null, [json(p.args)])]));
        if (p.status === 'complete') {
            const section: HTMLElement = h('div', 'e-assist-tool-section', { 'data-section': 'result' }, [h('h5', null, null, [ctx.t('tool.result')])]);
            const custom: HTMLElement = h('div', 'e-assist-tool-custom');
            if (ctx.toolTemplate(p, message, custom)) {
                section.appendChild(custom);
            } else {
                const element: HTMLElement = result(ctx, res, key, ui);
                if (element) {
                    section.appendChild(element);
                }
            }
            body.appendChild(section);
        }
        if (untrusted) {
            body.appendChild(h('p', 'e-assist-tool-note', null, [icon('approval', 'sm'), ctx.t('tool.untrustedNote')]));
        }
        if (p.edited) {
            body.appendChild(h('p', 'e-assist-tool-note', null, [icon('pencil', 'sm'), ctx.t('tool.editedNote')]));
        }
        if (p.status === 'error') {
            body.appendChild(h('div', 'e-assist-tool-error', null, [p.error || '']));
        }
        if (p.status === 'denied') {
            body.appendChild(h('div', 'e-assist-tool-denied', null, [p.denyReason ? ctx.t('tool.deniedReason', { reason: p.denyReason }) :
                ctx.t('tool.deniedNote')]));
        }
        card.appendChild(body);
    } else if (p.status === 'complete') {
        // A host template is the visible result of the call whatever its kind; without one, charts, images and diffs
        // show their built-in preview while the card is collapsed.
        const custom: HTMLElement = h('div', 'e-assist-tool-custom');
        const preview: HTMLElement = ctx.toolTemplate(p, message, custom) ? custom : !res || isGeneratedImages(p) ? null : res.kind === 'chart' ? chart(res) :
            res.kind === 'diff' ? diffResult(ctx, res, key, ui) : res.kind === 'images' ? images(ctx, res.items as { src: string; alt?: string }[]) : null;
        if (preview) {
            card.appendChild(h('div', 'e-assist-tool-body', null, [preview]));
        }
    }
    return card;
}

/**
 * Frontend action card (AV-TOOL-09).
 *
 * @param {Context} ctx - Context.
 * @param {ActionPart} p - Part.
 * @returns {HTMLElement} Card.
 */
export function actionCard(ctx: Context, p: ActionPart): HTMLElement {
    const card: HTMLElement = h('div', 'e-assist-tool', { 'data-kind': 'action', 'data-status': p.status, 'data-timeline': 'true' }, [
        h('div', 'e-assist-tool-header', null, [
            glyph({ id: 'app', name: ctx.t('tool.thisApp'), glyph: 'AP', color: '#5f6368', tools: [] }),
            h('span', 'e-assist-tool-mark', { 'aria-hidden': 'true' }, [markIcon(p.status)]),
            toolSentenceEl(ctx, p, p.name),
            h('span', 'e-assist-tool-name', null, [h('b', null, null, [ctx.t('tool.thisApp')]), h('code', null, null, [p.name])]),
            statusOf(ctx, p),
            icon('chevron-down', 'sm', 'e-assist-tool-chevron')
        ])
    ]);
    if (p.status === 'awaiting') {
        card.appendChild(h('div', 'e-assist-tool-approval', null, [
            h('p', null, null, [h('b', null, null, [ctx.t('action.approvalPrompt', { assistant: ctx.view().assistantName, action: p.name })]),
                p.description ? ' ' + p.description : null]),
            p.args !== undefined ? h('pre', 'e-assist-tool-json', null, [json(p.args)]) : null,
            h('div', 'e-assist-row', null, [
                button(ctx.t('action.allow'), 'primary', 'sm', null, { 'data-assist-action': 'action-decide', 'data-allow': 'true', 'data-id': p.actionCallId }),
                button(ctx.t('action.deny'), 'ghost', 'sm', null, { 'data-assist-action': 'action-decide', 'data-allow': 'false', 'data-id': p.actionCallId })
            ])
        ]));
    }
    return card;
}

/**
 * Approval box of a tool call waiting for the user: arguments (editable), Allow once, Always allow, Edit arguments and Deny
 * (with an optional reason sent to the model).
 *
 * @param {Context} ctx - Context.
 * @param {ToolPart} p - Tool call.
 * @param {Connector} c - Its connector.
 * @param {PartUiState} ui - UI state (open sub-forms and drafts).
 * @returns {HTMLElement} Approval box.
 */
function approvalBox(ctx: Context, p: ToolPart, c: Connector, ui: PartUiState): HTMLElement {
    const assistant: string = ctx.view().assistantName;
    const forms: { [key: string]: boolean } = ui.forms || {};
    const id: string = p.toolCallId;
    const editing: boolean = !!forms['args:' + id] && ctx.view().allowArgumentEditing !== false;
    const denying: boolean = !!forms['deny:' + id];
    const box: HTMLElement = h('div', 'e-assist-tool-approval', { role: 'group', 'aria-label': ctx.t('tool.approvalPrompt', { assistant: assistant, tool: p.tool, connector: c.name }), 'data-editing': editing ? 'true' : null }, [
        h('p', null, null, [h('b', null, null, [ctx.t('tool.approvalPrompt', { assistant: assistant, tool: p.tool, connector: c.name })]),
            ' ' + ctx.t('tool.approvalReason')])
    ]);
    if (editing) {
        const draft: string = draftOf<string>(ui, 'args:' + id);
        const textArea: HTMLTextAreaElement = h('textarea', 'e-assist-input e-assist-tool-json', {
            rows: Math.min(14, Math.max(4, json(p.args).split('\n').length + 1)), spellcheck: 'false', 'aria-label': ctx.t('tool.editArgsLabel'),
            'data-assist-draft': 'args:' + id
        });
        textArea.value = draft !== undefined ? draft : json(p.args);
        const statusId: string = 'e-assist-args-status-' + id.replace(/[^\w-]/g, '-');
        textArea.setAttribute('aria-describedby', statusId);
        const status: HTMLElement = h('div', 'e-assist-sr-only', { id: statusId, role: 'status', 'data-assist-args-status': id });
        status.textContent = ctx.t('tool.argsEditing', { tool: p.tool });
        box.appendChild(h('label', 'e-assist-field', null, [h('span', null, null, [ctx.t('tool.editArgsLabel')]), textArea, status]));
    } else {
        box.appendChild(h('pre', 'e-assist-tool-json', null, [json(p.args)]));
    }
    if (denying) {
        const reason: HTMLTextAreaElement = h('textarea', 'e-assist-input', {
            rows: 2, 'aria-label': ctx.t('tool.denyReasonLabel', { assistant: assistant }), placeholder: ctx.t('tool.denyReasonLabel', { assistant: assistant }),
            'data-assist-draft': 'deny:' + id
        });
        reason.value = draftOf<string>(ui, 'deny:' + id) || '';
        box.appendChild(h('div', 'e-assist-tool-deny', null, [reason, h('div', 'e-assist-row', null, [
            button(ctx.t('tool.denyConfirm'), 'danger', 'sm', null, { 'data-assist-action': 'approve', 'data-decision': 'deny', 'data-id': id }),
            button(ctx.t('message.cancel'), 'ghost', 'sm', null, { 'data-assist-action': 'deny-cancel', 'data-id': id })
        ])]));
        return box;
    }
    box.appendChild(h('div', 'e-assist-row', null, [
        button(ctx.t(editing ? 'tool.allowEdited' : 'tool.approve'), 'primary', 'sm', null,
               { 'data-assist-action': 'approve', 'data-decision': 'allow_once', 'data-id': id, 'aria-keyshortcuts': 'Alt+A' }),
        editing ? null : button(ctx.t('tool.alwaysAllow'), 'outline', 'sm', null,
                                { 'data-assist-action': 'approve', 'data-decision': 'always_allow', 'data-id': id }),
        editing ? button(ctx.t('message.cancel'), 'ghost', 'sm', null, { 'data-assist-action': 'edit-args', 'data-id': id }) :
            ctx.view().allowArgumentEditing !== false && p.args !== undefined ?
                button(ctx.t('tool.edit'), 'ghost', 'sm', 'pencil', { 'data-assist-action': 'edit-args', 'data-id': id, 'aria-keyshortcuts': 'Alt+E' }) : null,
        // Deny is one click; "Deny with reason" opens a box for what to do instead.
        button(ctx.t('tool.deny'), 'ghost', 'sm', null, { 'data-assist-action': 'approve', 'data-decision': 'deny', 'data-id': id, 'aria-keyshortcuts': 'Alt+D' }),
        button(ctx.t('tool.denyWithReason'), 'ghost', 'sm', null, { 'data-assist-action': 'deny-open', 'data-id': id })
    ]));
    return box;
}

/**
 * Generated file card (AV-RICH-08).
 *
 * @param {Context} ctx - Context.
 * @param {FilePart} f - Part.
 * @returns {HTMLElement} Card.
 */
export function fileCard(ctx: Context, f: FilePart): HTMLElement {
    const ext: string = fileExt(f.name);
    const label: { kind: string; ext: string } = fileKindLabel(f.name, f.mimeType);
    const icoName: string = label.kind === 'Image' ? 'image' : 'file';
    const ico: HTMLElement = h('span', 'e-assist-attachment-glyph', null, [icon(icoName)]);
    ico.style.setProperty('--e-assist-file-color', fileTypeColor(ext));
    const url: string = f.url && (isSafeUrl(f.url) || /^blob:/.test(f.url) || /^data:/.test(f.url)) ? f.url : null;
    const kind: string = previewKind(f.name, f.mimeType);
    const card: HTMLElement = h('div', 'e-assist-file', {
        'data-preview': kind || null, role: 'button', tabindex: '0',
        'data-assist-action': 'open-file', 'data-file-name': f.name || '', 'aria-label': f.name || ''
    }, [
        ico,
        h('span', 'e-assist-file-text', null, [h('b', null, { title: f.name }, [displayName(f.name)]),
            h('small', null, null, [label.kind + ' · ' + label.ext])]),
        iconButton('download', ctx.t('file.download'), {
            'data-assist-action': 'download', 'data-url': url, 'data-name': f.name || '', title: ctx.t('file.download')
        }, 'e-assist-icon-sm')
    ]);
    card.addEventListener('keydown', (e: KeyboardEvent): void => {
        if (e.key !== 'Enter' && e.key !== ' ') {
            return;
        }
        if ((e.target as HTMLElement).closest('[data-assist-action="download"]')) {
            return;
        }
        e.preventDefault();
        card.click();
    });
    return card;
}

/**
 * Attachment tile (`Attachment.Root`).
 *
 * @param {Context} ctx - Context.
 * @param {Attachment} a - Attachment.
 * @param {boolean} removable - Composer tile.
 * @returns {HTMLElement} Tile.
 */
export function attachment(ctx: Context, a: Attachment, removable: boolean): HTMLElement {
    const uploading: boolean = a.status === 'uploading';
    const remove: Child = removable ? h('button', 'e-assist-attachment-remove', {
        type: 'button', 'data-assist-action': 'remove-attachment', 'data-id': a.localId, 'aria-label': ctx.t('composer.removeFile', { name: a.name })
    }, [icon('close')]) : null;
    // A failed upload says so and can be retried from the prompt input.
    const failed: boolean = a.status === 'error';
    const error: string = failed ? (a.error || ctx.t('composer.uploadFailed')) : '';
    const retry: Child = removable && failed ? h('button', 'e-assist-attachment-retry', {
        type: 'button', 'data-assist-action': 'retry-attachment', 'data-id': a.localId, 'aria-label': ctx.t('composer.retryUpload', { name: a.name }),
        'data-assist-tip': ctx.t('composer.retryUpload', { name: a.name }), 'data-assist-tip-pos': 'top'
    }, [icon('regenerate', 'sm')]) : null;
    const kind: string = a.thumbnailUrl && safeImage(a.thumbnailUrl) ? 'image' : 'file';
    if (ctx.attachmentTemplate) {
        const host: HTMLElement = h('span', 'e-assist-attachment', {
            'data-id': a.localId, 'data-kind': kind, 'data-status': a.status,
            title: failed ? a.name + ': ' + error : a.name
        });
        if (ctx.attachmentTemplate({ selectedFile: a }, host)) {
            if (retry) {
                host.appendChild(retry as HTMLElement);
            }
            if (remove) {
                host.appendChild(remove as HTMLElement);
            }
            return host;
        }
    }
    if (a.thumbnailUrl && safeImage(a.thumbnailUrl)) {
        return h('span', 'e-assist-attachment', { 'data-id': a.localId, 'data-kind': 'image', 'data-status': a.status,
            title: failed ? a.name + ': ' + error : a.name }, [
            h('img', 'e-assist-attachment-thumb', { src: a.thumbnailUrl, alt: failed ? a.name + ': ' + error : a.name }),
            uploading ? h('span', 'e-assist-attachment-uploading', null, [h('span', 'e-assist-spinner')]) : null,
            failed ? h('span', 'e-assist-attachment-error', { 'aria-hidden': 'true' }, [icon('alert', 'sm')]) : null,
            retry,
            remove
        ]);
    }
    const ext: string = fileExt(a.name);
    const ico: HTMLElement = h('span', 'e-assist-attachment-glyph', null, [uploading ? h('span', 'e-assist-spinner') : icon('file')]);
    ico.style.setProperty('--e-assist-file-color', fileTypeColor(ext));
    const meta: string = uploading ? ctx.t('composer.uploading') : failed ? error :
        ctx.t('file.meta', { type: (ext || 'file').toUpperCase(), size: formatSize(a.size, ctx) });
    return h('span', 'e-assist-attachment', { 'data-id': a.localId, 'data-kind': 'file', 'data-status': a.status }, [
        ico,
        h('span', 'e-assist-attachment-text', null, [h('b', 'e-assist-attachment-name', { title: a.name }, [a.name]), h('small', 'e-assist-attachment-meta', null, [meta])]),
        retry,
        remove
    ]);
}

/**
 * Sanitizes host-supplied HTML (templates given as strings).
 *
 * @param {string} html - HTML.
 * @returns {string} Safe HTML.
 */
export function sanitize(html: string): string {
    return SanitizeHtmlHelper.sanitize(html);
}
