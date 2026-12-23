/**
 * Conversation export (Markdown and JSON). Pure functions: used by the header export menu, the Modal export menu and
 * `exportConversation()`, so every layout produces the same text.
 */
import { ThreadState, MessageNode, MessagePart, Source, Attachment, ToolPart, ReasoningPart, FilePart, Part, TextPart } from './types';
import { activePath, messageText, segmentsText } from './thread';

/** Translator used for the export labels. */
export type ExportTranslator = (key: string, args?: { [key: string]: string | number }) => string;

/** Export formats. */
export type ExportFormat = 'md' | 'json';

/** Options of `exportThread`. */
export interface ExportOptions {
    /** Localized strings (keys `export.*`). */
    t: ExportTranslator;
    /** Title as shown (for example the localized "New chat" of an untitled conversation); default `thread.title`. */
    title?: string;
    /** Label of assistant messages in Markdown (the assistant name); `export.assistant` when empty. */
    assistantName?: string;
}

/**
 * Whether the open branch of a conversation has anything to export.
 *
 * @param {ThreadState} th - Conversation.
 * @returns {boolean} True when at least one message is on the active path.
 */
export function canExportAgentThread(th: ThreadState): boolean {
    return !!th && activePath(th).length > 0;
}

/**
 * Exports a conversation.
 *
 * @param {ThreadState} th - Conversation.
 * @param {ExportFormat} format - `md` (open branch as Markdown) or `json` (whole message tree).
 * @param {ExportOptions} options - Strings and assistant name.
 * @returns {string} Export text.
 */
export function exportAgentThread(th: ThreadState, format: ExportFormat, options: ExportOptions): string {
    return format === 'md' ? exportAgentMarkdown(th, options) : exportAgentJson(th, options.title);
}

/**
 * Markdown export of the open branch: title, then each prompt and answer separated by a rule. Prompts carry their
 * quote and attachedFiles; answers carry reasoning, tool calls, generated files, sources, a stopped or failed note and
 * the user's rating. Labels are localized.
 *
 * @param {ThreadState} th - Conversation.
 * @param {ExportOptions} options - Strings and assistant name.
 * @returns {string} Markdown (no trailing newline).
 */
export function exportAgentMarkdown(th: ThreadState, options: ExportOptions): string {
    const t: ExportTranslator = options.t;
    const you: string = t('export.you');
    const assistant: string = (options.assistantName || '').trim() || t('export.assistant');
    const blocks: string[] = activePath(th).map((n: MessageNode): string => n.role === 'user' ? userBlock(n, you, t) : assistantBlock(n, assistant, t));
    return '# ' + oneLine(options.title || th.title) + '\n\n' + blocks.join('\n\n---\n\n');
}

/**
 * JSON export of the whole message tree (every branch), indented by two spaces. Each node has `id`, `parent`, `role`,
 * `time`, `content`, and, when present, `status`, `model`, `quote`, `attachedFiles`, `reasoning`, `toolCalls`,
 * `files`, `sources` and `feedback`.
 *
 * @param {ThreadState} th - Conversation.
 * @param {string} title - Title (default: the conversation title).
 * @returns {string} JSON text.
 */
export function exportAgentJson(th: ThreadState, title?: string): string {
    const nodes: object[] = Object.keys(th.messages).map((id: string): object => jsonNode(th.messages[id as string]));
    return JSON.stringify({ id: th.id, title: title || th.title, roots: th.rootIds, nodes: nodes }, null, 2);
}

/**
 * A file name that is valid on Windows, macOS and Linux: characters that are not allowed in file names (and control
 * characters) become `_`, white space is collapsed, leading and trailing dots and spaces are removed, reserved device
 * names get a `_` prefix and the name is cut to 100 characters. Letters of every script are kept.
 *
 * @param {string} name - Wanted name without extension.
 * @param {string} extension - Extension without the dot (for example `md`).
 * @param {string} fallback - Name used when nothing is left (default `chat`).
 * @returns {string} File name with extension.
 */
export function exportAgentFileName(name: string, extension: string, fallback?: string): string {
    // eslint-disable-next-line no-control-regex -- control characters are not allowed in file names
    let base: string = String(name || '').replace(/[\\/:*?"<>|\u0000-\u001f\u007f]+/g, '_').replace(/\s+/g, ' ')
        .replace(/^[\s.]+|[\s.]+$/g, '');
    if (base.length > 100) {
        base = base.slice(0, 100).replace(/[\s.]+$/, '');
    }
    if (/^(con|prn|aux|nul|com\d|lpt\d)$/i.test(base)) {
        base = '_' + base;
    }
    return (base || fallback || 'chat') + (extension ? '.' + extension : '');
}

// ------------------------------------------------------------------ Markdown

/**
 * Markdown of a prompt: label, quote, text and attachment names.
 *
 * @param {MessageNode} n - User message.
 * @param {string} you - Label.
 * @param {ExportTranslator} t - Strings.
 * @returns {string} Markdown.
 */
function userBlock(n: MessageNode, you: string, t: ExportTranslator): string {
    const text: string = segmentsText(n.segments, true);
    const head: string = '**' + you + ':**';
    const out: string[] = [];
    if (n.quote) {
        out.push(head + '\n\n' + quoteLines(n.quote) + '\n\n' + text);
    } else {
        out.push(head + ' ' + text);
    }
    const files: Attachment[] = (n.attachedFiles || []).filter((a: Attachment): boolean => !!a && !!a.name);
    if (files.length) {
        out.push('*' + t('export.attachments') + ':* ' + files.map((a: Attachment): string => escapeInline(a.name)).join(', '));
    }
    return out.join('\n\n');
}

/**
 * Markdown of an answer: label, reasoning, tool calls, text, files, stop state, sources and rating.
 *
 * @param {MessageNode} n - Assistant message.
 * @param {string} assistant - Label.
 * @param {ExportTranslator} t - Strings.
 * @returns {string} Markdown.
 */
function assistantBlock(n: MessageNode, assistant: string, t: ExportTranslator): string {
    const parts: MessagePart[] = n.parts || [];
    const sections: string[] = [];
    const reasoning: string = reasoningText(parts);
    if (reasoning) {
        sections.push('*' + t('export.reasoning') + ':*\n\n' + quoteLines(reasoning));
    }
    const tools: ToolPart[] = toolParts(parts);
    if (tools.length) {
        sections.push('*' + t('export.toolCalls') + ':*\n' + tools.map((p: ToolPart): string =>
            '- `' + (p.server ? p.server + '.' : '') + p.tool + '` · ' + p.status).join('\n'));
    }
    const text: string = messageText(n);
    const agents: string = agentText(parts);
    const body: string = [text, agents].filter((s: string): boolean => !!s).join('\n\n');
    if (body || !sections.length) {
        sections.push(body);
    }
    const files: FilePart[] = parts.filter((p: MessagePart): boolean => p.type === 'file') as FilePart[];
    if (files.length) {
        sections.push('*' + t('export.files') + ':*\n' + files.map((f: FilePart): string =>
            '- ' + (f.url ? link(f.name || f.url, f.url) : escapeInline(f.name || ''))).join('\n'));
    }
    if (n.status === 'stopped' || n.status === 'error') {
        sections.push('*' + t(n.status === 'stopped' ? 'export.stopped' : 'export.failed') + '*');
    }
    const sources: Source[] = validSources(n.sources);
    if (sources.length) {
        sections.push(t('export.sources') + ':\n' + sources.map((s: Source, i: number): string => (i + 1) + '. ' + link(s.title || s.url, s.url)).join('\n'));
    }
    if (n.feedback === 'positive' || n.feedback === 'negative') {
        sections.push('*' + t(n.feedback === 'positive' ? 'export.ratedHelpful' : 'export.ratedNotHelpful') + '*');
    }
    return '**' + assistant + ':**\n\n' + sections.join('\n\n');
}

/**
 * Reasoning text of a message.
 *
 * @param {MessagePart[]} parts - Parts.
 * @returns {string} Text, or ''.
 */
function reasoningText(parts: MessagePart[]): string {
    return parts.filter((p: MessagePart): boolean => p.type === 'reasoning' && !!(p as ReasoningPart).text)
        .map((p: MessagePart): string => (p as ReasoningPart).text.trim()).join('\n\n');
}

/**
 * Tool calls of a message, including those of agent runs, in order.
 *
 * @param {MessagePart[]} parts - Parts.
 * @returns {ToolPart[]} Tool calls.
 */
function toolParts(parts: MessagePart[]): ToolPart[] {
    let out: ToolPart[] = [];
    for (const p of parts || []) {
        if (p && p.type === 'tool') {
            out.push(p as ToolPart);
        } else if (p && p.type === 'agent') {
            out = out.concat(toolParts((p as Part).parts));
        }
    }
    return out;
}

/**
 * Text written by agent runs (multi-agent responses), labeled with the agent's task or id.
 *
 * @param {MessagePart[]} parts - Parts.
 * @returns {string} Markdown, or '' when there are no agent runs with text.
 */
function agentText(parts: MessagePart[]): string {
    const out: string[] = [];
    for (const p of parts) {
        if (p && p.type === 'agent') {
            const a: Part = p as Part;
            const text: string = (a.parts || []).filter((x: MessagePart): boolean => x && x.type === 'text')
                .map((x: MessagePart): string => (x as TextPart).text).join('\n\n') || a.summary || '';
            if (text) {
                out.push('*' + escapeInline(a.task || a.agentId) + ':*\n\n' + text);
            }
        }
    }
    return out.join('\n\n');
}

/**
 * Sources without null or empty entries.
 *
 * @param {Source[]} list - Sources.
 * @returns {Source[]} Sources with a title or URL.
 */
function validSources(list: Source[]): Source[] {
    return (list || []).filter((s: Source): boolean => !!s && typeof s === 'object' && !!(s.url || s.title));
}

/**
 * Markdown block quote.
 *
 * @param {string} text - Text.
 * @returns {string} Quoted lines.
 */
function quoteLines(text: string): string {
    return String(text).split(/\r?\n/).map((l: string): string => l ? '> ' + l : '>').join('\n');
}

/**
 * Text on one line (white space collapsed).
 *
 * @param {string} text - Text.
 * @returns {string} Text.
 */
function oneLine(text: string): string {
    return String(text || '').replace(/\s+/g, ' ').trim();
}

/**
 * Escapes the characters that would turn plain text into Markdown links or emphasis.
 *
 * @param {string} text - Text.
 * @returns {string} Escaped text.
 */
function escapeInline(text: string): string {
    return oneLine(text).replace(/([\\`*_[\]])/g, '\\$1');
}

/**
 * Markdown link.
 *
 * @param {string} label - Link text.
 * @param {string} url - Target.
 * @returns {string} Markdown.
 */
function link(label: string, url: string): string {
    if (!url) {
        return escapeInline(label);
    }
    // Spaces and parentheses would end the link target early.
    const target: string = String(url).trim().replace(/ /g, '%20').replace(/\(/g, '%28').replace(/\)/g, '%29');
    return '[' + oneLine(label).replace(/([\\[\]])/g, '\\$1') + '](' + target + ')';
}

// ---------------------------------------------------------------------- JSON

/**
 * JSON export entry of a message.
 *
 * @param {MessageNode} n - Message.
 * @returns {Object} Node.
 */
function jsonNode(n: MessageNode): object {
    const node: { [key: string]: unknown } = {
        id: n.id, parent: n.parentId, role: n.role, time: new Date(n.createdAt).toISOString(), content: messageText(n),
        status: n.status, model: n.model
    };
    if (n.quote) {
        node.quote = n.quote;
    }
    const attachedFiles: Attachment[] = (n.attachedFiles || []).filter((a: Attachment): boolean => !!a);
    if (attachedFiles.length) {
        // Thumbnails are object or data URLs of this page: left out.
        node.attachedFiles = attachedFiles.map((a: Attachment): object => ({
            name: a.name, size: a.size, type: a.type, fileId: a.fileId
        }));
    }
    const parts: MessagePart[] = n.parts || [];
    const reasoning: string = reasoningText(parts);
    if (reasoning) {
        node.reasoning = reasoning;
    }
    const tools: ToolPart[] = toolParts(parts);
    if (tools.length) {
        node.toolCalls = tools.map((p: ToolPart): object => ({
            id: p.toolCallId, server: p.server, tool: p.tool, status: p.status, args: p.args, result: p.result, error: p.error,
            approved: p.approved, denyReason: p.denyReason
        }));
    }
    const files: FilePart[] = parts.filter((p: MessagePart): boolean => p.type === 'file') as FilePart[];
    if (files.length) {
        node.files = files.map((f: FilePart): object =>
            ({ name: f.name, size: f.size, mimeType: f.mimeType, url: f.url, fileId: f.fileId }));
    }
    const sources: Source[] = validSources(n.sources);
    if (sources.length) {
        node.sources = sources.map((s: Source): object => ({ title: s.title, url: s.url }));
    }
    if (n.feedback) {
        node.feedback = n.feedback;
    }
    return node;
}
