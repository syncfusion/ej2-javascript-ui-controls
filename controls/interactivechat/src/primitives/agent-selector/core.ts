/**
 * DOM-free core of the AgentSelector primitive: which agents are visible, availability and policy, search matching,
 * category grouping, the initials glyph and whether a task can be delegated.
 */

/**
 * How unavailable agents (offline or locked by policy) are shown.
 * ```props
 * Disable :- Unavailable agents are shown dimmed, with their reason, and cannot be selected.
 * Hide :- Unavailable agents are not shown.
 * ```
 */
export type UnavailableAgentsMode = 'Disable' | 'Hide';

/**
 * The availability of an agent.
 * ```props
 * Available :- The agent accepts work.
 * Busy :- The agent accepts work, which is queued.
 * Offline :- The agent cannot accept work.
 * ```
 */
export type AgentAvailability = 'Available' | 'Busy' | 'Offline';

/**
 * The availability as displayed: the three availabilities plus `restricted` for an agent locked by policy.
 */
export type AgentDisplayAvailability = 'available' | 'busy' | 'offline' | 'restricted';

/**
 * A capability of an agent: a name, or a name with its own icon class.
 */
export type AgentCapabilityLike = string | { name: string; iconCss?: string };

/**
 * The fields of an agent option that the core reads.
 */
export interface AgentOptionLike {
    /** The agent id. */
    id?: string;
    /** The display name. */
    name?: string;
    /** The one-line role. */
    role?: string;
    /** The description. */
    description?: string;
    /** The category. */
    category?: string;
    /** The capabilities. */
    capabilities?: AgentCapabilityLike[];
    /** The availability. */
    availability?: AgentAvailability;
    /** The availability text, for example `3 tasks queued`. */
    availabilityText?: string;
    /** The reason the agent is locked; non-empty means locked. */
    lockedReason?: string;
    /** Whether the agent is never shown. */
    hidden?: boolean;
    /** Extra search keywords. */
    keywords?: string[];
}

/**
 * A category group of visible agents.
 */
export interface AgentGroup {
    /** The category; empty for the trailing group of agents without a category. */
    name: string;
    /** The agents of the group, in their original order. */
    agents: AgentOptionLike[];
}

const COMBINING_MARKS: RegExp = /[̀-ͯ]/g;

/**
 * Lower-cases a text and removes its accents.
 *
 * @param {string} text - The text.
 * @returns {string} The folded text.
 */
function fold(text: string): string {
    let result: string = (text || '').toLowerCase();
    if (typeof result.normalize === 'function') {
        result = result.normalize('NFD').replace(COMBINING_MARKS, '');
    }
    return result;
}

/**
 * Returns the name of a capability.
 *
 * @param {AgentCapabilityLike} capability - The capability.
 * @returns {string} Its name, or an empty string.
 */
export function agentCapabilityName(capability: AgentCapabilityLike): string {
    if (!capability) {
        return '';
    }
    return typeof capability === 'string' ? capability : (capability.name || '');
}

/**
 * Tells whether an agent is unavailable: locked by policy or offline. A busy agent is available.
 *
 * @param {AgentOptionLike} agent - The agent.
 * @returns {boolean} `true` when the agent cannot be selected.
 */
export function isAgentUnavailable(agent: AgentOptionLike): boolean {
    return !!agent && (!!agent.lockedReason || agent.availability === 'Offline');
}

/**
 * Returns the availability to display: `restricted` when the agent is locked, otherwise its availability lower-cased.
 *
 * @param {AgentOptionLike} agent - The agent.
 * @returns {AgentDisplayAvailability} The displayed availability.
 */
export function agentDisplayAvailability(agent: AgentOptionLike): AgentDisplayAvailability {
    if (agent.lockedReason) {
        return 'restricted';
    }
    const value: string = (agent.availability || 'Available').toLowerCase();
    return (value === 'busy' || value === 'offline' ? value : 'available') as AgentDisplayAvailability;
}

/**
 * Returns why an agent is unavailable: its lock reason, otherwise its availability text, otherwise the offline label
 * for an offline agent.
 *
 * @param {AgentOptionLike} agent - The agent.
 * @param {string} offlineLabel - The localized `Offline` label.
 * @returns {string} The reason, or an empty string for an available agent.
 */
export function agentUnavailableReason(agent: AgentOptionLike, offlineLabel: string): string {
    if (agent.lockedReason) {
        return agent.lockedReason;
    }
    if (agent.availabilityText) {
        return agent.availabilityText;
    }
    return agent.availability === 'Offline' ? offlineLabel : '';
}

/**
 * Tells whether an agent matches a search query. Matching is case- and accent-insensitive, and every
 * whitespace-separated term must appear in the name, role, description, category, a capability name or a keyword.
 *
 * @param {AgentOptionLike} agent - The agent.
 * @param {string} query - The query; an empty query matches every agent.
 * @returns {boolean} `true` when every term matches.
 */
export function agentMatches(agent: AgentOptionLike, query: string): boolean {
    const terms: string[] = fold(query).split(/\s+/).filter((term: string) => term.length > 0);
    if (!terms.length) {
        return true;
    }
    const fields: string[] = [agent.name, agent.role, agent.description, agent.category];
    (agent.capabilities || []).forEach((capability: AgentCapabilityLike) => { fields.push(agentCapabilityName(capability)); });
    (agent.keywords || []).forEach((keyword: string) => { fields.push(keyword); });
    const haystack: string = fields.map((field: string) => fold(field)).join('\n');
    return terms.every((term: string) => haystack.indexOf(term) !== -1);
}

/**
 * Returns the agents to show, in their original order: hidden agents are removed, unavailable agents are removed in
 * `Hide` mode, and the rest are filtered by the search query.
 *
 * @param {AgentOptionLike[]} agents - The agents.
 * @param {UnavailableAgentsMode} mode - How unavailable agents are shown.
 * @param {string} query - The search query.
 * @returns {AgentOptionLike[]} The visible agents.
 */
export function visibleAgents(agents: AgentOptionLike[], mode: UnavailableAgentsMode, query: string): AgentOptionLike[] {
    return (agents || []).filter((agent: AgentOptionLike) => {
        if (!agent || agent.hidden || (mode === 'Hide' && isAgentUnavailable(agent))) {
            return false;
        }
        return agentMatches(agent, query);
    });
}

/**
 * Groups agents by category, in the order the categories are first seen. Agents without a category go into a
 * trailing group with an empty name.
 *
 * @param {AgentOptionLike[]} agents - The agents.
 * @returns {AgentGroup[]} The groups.
 */
export function agentGroups(agents: AgentOptionLike[]): AgentGroup[] {
    const result: AgentGroup[] = [];
    const byName: { [name: string]: AgentGroup } = {};
    let rest: AgentGroup = null;
    (agents || []).forEach((agent: AgentOptionLike) => {
        const name: string = agent.category || '';
        if (!name) {
            rest = rest || { name: '', agents: [] };
            rest.agents.push(agent);
            return;
        }
        if (!Object.prototype.hasOwnProperty.call(byName, name)) {
            byName[name as string] = { name: name, agents: [] };
            result.push(byName[name as string]);
        }
        byName[name as string].agents.push(agent);
    });
    if (rest) {
        result.push(rest);
    }
    return result;
}

/**
 * Returns the initials glyph of a name: the first letter of each of the first two words, upper-cased.
 *
 * @param {string} name - The name.
 * @returns {string} The initials, or `?` for an empty name.
 */
export function agentInitials(name: string): string {
    const words: string[] = (name || '').split(/\s+/).filter((word: string) => word.length > 0);
    if (!words.length) {
        return '?';
    }
    return words.slice(0, 2).map((word: string) => {
        const code: number = word.charCodeAt(0);
        return word.substr(0, code >= 0xD800 && code <= 0xDBFF && word.length > 1 ? 2 : 1).toUpperCase();
    }).join('');
}

/**
 * Tells whether a task can be delegated: the agent exists and is available and, when a task is required, the task
 * is not blank.
 *
 * @param {AgentOptionLike} agent - The target agent, or null.
 * @param {string} task - The task text.
 * @param {boolean} requireTask - Whether a non-blank task is required.
 * @returns {boolean} `true` when delegation is allowed.
 */
export function canDelegate(agent: AgentOptionLike, task: string, requireTask: boolean): boolean {
    if (!agent || isAgentUnavailable(agent)) {
        return false;
    }
    return !requireTask || (task || '').trim() !== '';
}
