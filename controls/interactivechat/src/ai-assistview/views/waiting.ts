import { h } from '../dom/util';
import { Context } from './context';
import { MessageNode } from '../core/types';

/**
 * Waiting indicator before the first part of a running response.
 * A rendered `responseAnimationTemplate` replaces the pulse; an empty or throwing template keeps it.
 *
 * @param {Context} ctx - Context.
 * @param {MessageNode} message - Owning assistant message.
 * @param {string} label - Accessible name (`message.working` or `agent.working`).
 * @returns {HTMLElement} Status element.
 */
export function waitingIndicator(ctx: Context, message: MessageNode, label: string): HTMLElement {
    const holder: HTMLElement = h('div');
    const rendered: boolean = ctx.renderTemplate('responseAnimationTemplate', { message: message, running: true }, holder);
    if (!rendered || !holder.childNodes.length) {
        return h('div', 'e-assist-pulse', { role: 'status', 'aria-label': label });
    }
    const wrap: HTMLElement = h('div', 'e-response-animation-template', { role: 'status', 'aria-label': label });
    while (holder.firstChild) {
        wrap.appendChild(holder.firstChild);
    }
    return wrap;
}
