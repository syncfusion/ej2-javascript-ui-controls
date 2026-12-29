/**
 * Track Changes highlight styles.
 *
 * The Headless Editor renders every pending change with `data-change-id` (inline
 * marks) or `data-tracked-block` (block changes). The active and hovered changes
 * get a stronger tint through one generated `<style>` element scoped to the
 * editor. The editable DOM is never changed.
 */

import { createElement, detach } from '@syncfusion/ej2-base';

/**
 * Escapes a value for a CSS attribute selector or id selector.
 *
 * @param {string} value - Raw value.
 * @returns {string} Escaped value.
 * @hidden
 */
export function cssEscape(value: string): string {
    const css: { escape?: (text: string) => string } = (window as unknown as { CSS?: { escape?: (text: string) => string } }).CSS || {};
    return typeof css.escape === 'function' ? css.escape(String(value)) : String(value).replace(/["\\[\]]/g, '\\$&');
}

/**
 * Keeps the generated stylesheet for the active and hovered changes.
 *
 * @hidden
 */
export class TrackChangesStyles {
    private style: HTMLStyleElement;
    private scope: string;
    private activeId: string | null = null;
    private hoverId: string | null = null;
    private lastCss: string = '';

    /**
     * @param {HTMLElement} root - Editor root element; the rules are scoped to its id.
     */
    constructor(root: HTMLElement) {
        this.scope = root.id ? '#' + cssEscape(root.id) : '.e-richtexteditor-ui';
        this.style = createElement('style', { attrs: { 'data-rte-track-changes': root.id || '' } }) as HTMLStyleElement;
        root.ownerDocument.head.appendChild(this.style);
    }

    /**
     * Sets the active (selected) change.
     *
     * @param {string | null} id - Change id, or `null`.
     * @returns {void}
     */
    public setActive(id: string | null): void {
        this.activeId = id;
        this.render();
    }

    /**
     * Sets the hovered change.
     *
     * @param {string | null} id - Change id, or `null`.
     * @returns {void}
     */
    public setHover(id: string | null): void {
        this.hoverId = id;
        this.render();
    }

    /**
     * Returns the generated rules, for tests.
     *
     * @returns {string} CSS text.
     * @hidden
     */
    public getCss(): string {
        return this.lastCss;
    }

    private render(): void {
        const ids: string[] = [];
        if (this.activeId) {
            ids.push(this.activeId);
        }
        if (this.hoverId && this.hoverId !== this.activeId) {
            ids.push(this.hoverId);
        }
        const rules: string[] = [];
        for (let i: number = 0; i < ids.length; i++) {
            const raw: string = '"' + String(ids[i as number]).replace(/["\\]/g, '\\$&') + '"';
            rules.push(this.scope + ' [data-change-id=' + raw + '] { background-color: var(--e-tc-active-bg); }');
            rules.push(this.scope + ' [data-tracked-block=' + raw + '] { outline: 2px solid var(--e-tc-active-outline); outline-offset: 1px; }');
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
