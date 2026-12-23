import { createElement } from '@syncfusion/ej2-base';
/**
 * ComposerInput (source spec 12-core-runtime.md §5.2–5.4): a contenteditable element with atomic mention chips.
 */
import { Segment } from '../core/types';

export interface MentionTrigger {
    node: Text;
    start: number;
    end: number;
    trigger: '@' | '/';
    query: string;
}

/**
 * `@` or `/` after a space (or at the start) and the query typed after it: any letters (not only ASCII), and spaces after
 * the first character so names such as "Google Drive" can be typed in full.
 */
const TRIGGER: RegExp = /(^|[\s ])([@/])([^\s @/][^@/\n]{0,39}|)$/;

/**
 * Matches the mention trigger in the text before the caret (§5.3). Two spaces in a row end the query.
 *
 * @param {string} textBeforeCaret - Text.
 * @returns {Object} Trigger and query (spaces normalized), or null.
 */
export function matchTrigger(textBeforeCaret: string): { trigger: '@' | '/'; query: string } | null {
    const match: RegExpExecArray = TRIGGER.exec(textBeforeCaret);
    if (!match || /[\s ]{2}/.test(match[3])) {
        return null;
    }
    return { trigger: match[2] as '@' | '/', query: match[3].replace(/ /g, ' ') };
}

/**
 * Creates a mention chip element.
 *
 * @param {Segment} s - Mention segment.
 * @param {boolean} editable - Inside the composer (atomic chip).
 * @returns {HTMLElement} Chip.
 */
export function mentionChip(s: Segment, editable?: boolean): HTMLElement {
    const sp: HTMLElement = createElement('span');
    sp.className = 'e-assist-mention';
    sp.setAttribute('data-kind', s.kind || 'connector');
    if (editable) {
        sp.setAttribute('contenteditable', 'false');
        sp.setAttribute('data-id', s.id || '');
        sp.setAttribute('data-label', s.label || s.id || '');
    }
    sp.textContent = (s.kind === 'skill' ? '/' : '@') + (s.label || s.id);
    return sp;
}

export class ComposerInput {
    public readonly element: HTMLElement;

    constructor(element: HTMLElement) {
        this.element = element;
    }

    /**
     * Reads segments from the DOM.
     *
     * @returns {Segment[]} Segments.
     */
    public read(): Segment[] {
        const segs: Segment[] = [];
        let txt: string = '';
        const flush: () => void = (): void => {
            if (txt) {
                segs.push({ type: 'text', text: txt });
                txt = '';
            }
        };
        const walk: (node: Node) => void = (node: Node): void => {
            for (let index: number = 0; index < node.childNodes.length; index++) {
                const child: Node = node.childNodes[index as number];
                if (child.nodeType === 3) {
                    txt += (child.nodeValue || '').replace(/ /g, ' ');
                } else if (child.nodeType === 1) {
                    const element: HTMLElement = child as HTMLElement;
                    if (element.classList.contains('e-assist-mention')) {
                        flush();
                        segs.push({
                            type: 'mention', kind: element.getAttribute('data-kind') as Segment['kind'], id: element.getAttribute('data-id'),
                            label: element.getAttribute('data-label')
                        });
                    } else if (element.tagName === 'BR') {
                        txt += '\n';
                    } else if (element.tagName === 'DIV' || element.tagName === 'P') {
                        if ((txt || segs.length) && txt.slice(-1) !== '\n') {
                            txt += '\n';
                        }
                        walk(element);
                    } else {
                        walk(element);
                    }
                }
            }
        };
        walk(this.element);
        flush();
        if (segs.length && segs[0].type === 'text') {
            segs[0].text = segs[0].text.replace(/^\s+/, '');
        }
        const last: Segment = segs[segs.length - 1];
        if (last && last.type === 'text') {
            last.text = last.text.replace(/\s+$/, '');
        }
        return segs.filter((s: Segment): boolean => s.type !== 'text' || !!s.text);
    }

    /**
     * Writes segments and places the caret at the end.
     *
     * @param {Segment[]} segs - Segments.
     * @param {boolean} focus - Focus the input with the caret at the end.
     * @returns {void}
     */
    public write(segs: Segment[], focus?: boolean): void {
        const el: HTMLElement = this.element;
        while (el.firstChild) {
            el.removeChild(el.firstChild);
        }
        for (const state of segs || []) {
            if (state.type === 'text') {
                el.appendChild(document.createTextNode(state.text || ''));
            } else {
                el.appendChild(mentionChip(state, true));
                el.appendChild(document.createTextNode(' '));
            }
        }
        if (focus) {
            this.focus(true);
        }
    }

    /**
     * True when the caret is at the very start of the input.
     *
     * @returns {boolean} At start.
     */
    public caretAtStart(): boolean {
        return this.caretOffset(true) === 0;
    }

    /**
     * True when the caret is at the very end of the input.
     *
     * @returns {boolean} At end.
     */
    public caretAtEnd(): boolean {
        return this.caretOffset(false) === 0;
    }

    /**
     * Length of the text between the caret and the start (or end) of the input; -1 without a caret inside.
     *
     * @param {boolean} toStart - Measure to the start instead of the end.
     * @returns {number} Length.
     */
    private caretOffset(toStart: boolean): number {
        const sel: Selection = window.getSelection();
        if (!sel || !sel.rangeCount || !this.element.contains(sel.anchorNode)) {
            return -1;
        }
        const caret: Range = sel.getRangeAt(0);
        const result: Range = document.createRange();
        result.selectNodeContents(this.element);
        if (toStart) {
            result.setEnd(caret.startContainer, caret.startOffset);
        } else {
            result.setStart(caret.endContainer, caret.endOffset);
        }
        return result.toString().replace(/\n$/, '').length;
    }

    /**
     * True when there is no text and no chip.
     *
     * @returns {boolean} Empty.
     */
    public isEmpty(): boolean {
        return !(this.element.textContent || '').replace(/ /g, ' ').trim() && !this.element.querySelector('.e-assist-mention');
    }

    /**
     * Clears whitespace-only content so the placeholder shows.
     *
     * @returns {void}
     */
    public normalizeEmpty(): void {
        if (this.isEmpty() && this.element.innerHTML !== '') {
            this.element.innerHTML = '';
        }
    }

    /**
     * Focuses the input, optionally with the caret at the end.
     *
     * @param {boolean} atEnd - Place the caret at the end.
     * @returns {void}
     */
    public focus(atEnd?: boolean): void {
        this.element.focus();
        if (atEnd) {
            const result2: Range = document.createRange();
            result2.selectNodeContents(this.element);
            result2.collapse(false);
            const state2: Selection = window.getSelection();
            state2.removeAllRanges();
            state2.addRange(result2);
        }
    }

    /**
     * Detects the mention trigger before the caret.
     *
     * @returns {MentionTrigger} Trigger, or null.
     */
    public detect(): MentionTrigger {
        const sel: Selection = window.getSelection();
        if (!sel || !sel.rangeCount) {
            return null;
        }
        const r: Range = sel.getRangeAt(0);
        if (!r.collapsed) {
            return null;
        }
        const n: Node = r.startContainer;
        if (n.nodeType !== 3 || !this.element.contains(n)) {
            return null;
        }
        const before: string = (n.nodeValue || '').slice(0, r.startOffset);
        const m: { trigger: '@' | '/'; query: string } = matchTrigger(before);
        if (!m) {
            return null;
        }
        return {
            node: n as Text, start: r.startOffset - m.query.length - 1, end: r.startOffset, trigger: m.trigger, query: m.query.toLowerCase()
        };
    }

    /**
     * Replaces a trigger with a chip (or nothing when `segment` is null).
     *
     * @param {MentionTrigger} tr - Trigger to replace.
     * @param {Segment} segment - Mention segment, or null.
     * @returns {void}
     */
    public replaceTrigger(tr: MentionTrigger, segment: Segment | null): void {
        const result3: Range = document.createRange();
        result3.setStart(tr.node, tr.start);
        result3.setEnd(tr.node, tr.end);
        result3.deleteContents();
        const sel: Selection = window.getSelection();
        if (segment) {
            const chip: HTMLElement = mentionChip(segment, true);
            const space: Text = document.createTextNode(' ');
            result3.insertNode(space);
            result3.insertNode(chip);
            const child: Range = document.createRange();
            child.setStartAfter(space);
            child.collapse(true);
            sel.removeAllRanges();
            sel.addRange(child);
        } else {
            sel.removeAllRanges();
            sel.addRange(result3);
        }
    }

    /**
     * Appends a chip at the end (from menus).
     *
     * @param {Segment} segment - Mention segment.
     * @returns {void}
     */
    public appendChip(segment: Segment): void {
        this.focus(true);
        const last: Node = this.element.lastChild;
        if (last && last.nodeType === 3 && !/[\s ]$/.test(last.nodeValue || '')) {
            this.element.appendChild(document.createTextNode(' '));
        }
        const chip: HTMLElement = mentionChip(segment, true);
        const space: Text = document.createTextNode(' ');
        this.element.appendChild(chip);
        this.element.appendChild(space);
        this.focus(true);
    }

    /**
     * Inserts plain text at the caret.
     *
     * @param {string} text - Text.
     * @returns {void}
     */
    public insertText(text: string): void {
        if (!document.execCommand('insertText', false, text)) {
            const state: Selection = window.getSelection();
            if (state.rangeCount) {
                const result: Range = state.getRangeAt(0);
                result.deleteContents();
                const node: Text = document.createTextNode(text);
                result.insertNode(node);
                result.setStartAfter(node);
                result.collapse(true);
                state.removeAllRanges();
                state.addRange(result);
            } else {
                this.element.appendChild(document.createTextNode(text));
            }
        }
    }

    /**
     * Whether the content fits on one line in single-line styles (§5.4). The caller applies
     * the single layout before measuring.
     *
     * @returns {boolean} Fits.
     */
    public fitsOneLine(): boolean {
        const cs: CSSStyleDeclaration = getComputedStyle(this.element);
        const lh: number = parseFloat(cs.lineHeight) || 24;
        return this.element.scrollHeight <= lh * 1.5 + parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom);
    }

    /**
     * True when the content contains a line break.
     *
     * @returns {boolean} Has line break.
     */
    public hasLineBreak(): boolean {
        return !!this.element.querySelector('br, div, p') || /\n/.test(this.element.textContent || '');
    }
}
