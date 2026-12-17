/**
 * Resolved-thread highlight styles.
 *
 * The comments engine draws the same highlight for open and resolved threads.
 * Resolved threads stay visible with a lighter look, so this class keeps one
 * generated `<style>` element that lists the resolved thread ids. It never
 * touches the editor DOM, which the engine redraws on every change.
 */

import { createElement, detach } from '@syncfusion/ej2-base';

/**
 * Returns the id used for a thread's `aria-describedby` and card element id.
 *
 * @param {string} threadId - Thread id.
 * @returns {string} DOM id.
 * @hidden
 */
export function threadDomId(threadId: string): string {
    return 'e-rte-comment-' + String(threadId).replace(/[^A-Za-z0-9_-]/g, '_');
}

/**
 * Escapes a value for a CSS attribute selector.
 *
 * @param {string} value - Raw value.
 * @returns {string} Escaped value.
 */
function cssValue(value: string): string {
    return String(value).replace(/["\\]/g, '\\$&');
}

/**
 * Keeps the generated stylesheet for resolved threads.
 *
 * @hidden
 */
export class CommentHighlightStyles {
    private style: HTMLStyleElement;
    private scope: string;
    private lastCss: string = '';

    /**
     * @param {HTMLElement} root - Editor root element; the rules are scoped to its id.
     */
    constructor(root: HTMLElement) {
        this.scope = root.id ? '#' + cssValue(root.id) : '.e-richtexteditor-ui';
        this.style = createElement('style', { attrs: { 'data-rte-comments': root.id || '' } }) as HTMLStyleElement;
        root.ownerDocument.head.appendChild(this.style);
    }

    /**
     * Rewrites the rules for the given resolved thread ids.
     *
     * @param {string[]} resolvedIds - Resolved thread ids.
     * @returns {void}
     */
    public update(resolvedIds: string[]): void {
        const rules: string[] = [];
        for (let i: number = 0; i < resolvedIds.length; i++) {
            const id: string = resolvedIds[i as number];
            const domId: string = cssValue(threadDomId(id));
            const raw: string = cssValue(id);
            rules.push(this.scope + ' .e-content .e-comment-anchor[aria-describedby="' + domId + '"] ' +
                '{ background-color: var(--e-rte-comment-resolved-bg); border-bottom-color: transparent; }');
            rules.push(this.scope + ' .e-content .e-comment-block[data-comment-threads~="' + raw + '"] ' +
                '{ outline-color: var(--e-rte-comment-resolved-outline); }');
        }
        const css: string = rules.join('\n');
        if (css !== this.lastCss) {
            this.lastCss = css;
            this.style.textContent = css;
        }
    }

    /**
     * Removes the stylesheet.
     *
     * @returns {void}
     */
    public destroy(): void {
        if (this.style && this.style.parentNode) {
            detach(this.style);
        }
        this.style = null;
    }
}
