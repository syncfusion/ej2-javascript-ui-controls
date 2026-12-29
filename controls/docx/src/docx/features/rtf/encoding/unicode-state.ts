/**
 * `\uN` / `\ucN` state: the skip-count stack, the pending high surrogate and the fallback-skip rule.
 * Behavior follows the reference implementation; see `docs/rtf/docio-analysis.md` quirk 8 and section 3.15.
 *
 * @private
 */
export class _RtfUnicodeState {
    private readonly ucStack: number[] = [];
    private pendingCount: number = 0;
    private lastHighSurrogate: number = 0;

    /**
     * Records `\ucN`. The value applies until the group that contains it ends.
     *
     * @param {number} count - The number of fallback characters per `\uN`.
     * @returns {void}
     */
    pushUc(count: number): void {
        this.ucStack.push(count);
    }

    /**
     * Called on every group end. Removes one `\uc` entry (whether or not this group pushed one) and clears the pending count.
     *
     * @returns {void}
     */
    endGroup(): void {
        if (this.ucStack.length > 0) {
            this.ucStack.pop();
        }
        this.pendingCount = 0;
    }

    /**
     * Called when `\uN` is read: loads the pending fallback count from the current `\uc`, if any.
     *
     * @returns {void}
     */
    beginUnicode(): void {
        if (this.ucStack.length > 0) {
            this.pendingCount = this.ucStack[this.ucStack.length - 1];
        }
    }

    /**
     * Turns the 16-bit value of `\uN` into text. A high surrogate is remembered and merged with a following low surrogate.
     *
     * @param {number} unit - The UTF-16 code unit.
     * @returns {string} The text to append.
     */
    unicodeText(unit: number): string {
        const code: number = unit & 0xFFFF;
        if (this.lastHighSurrogate >= 0xD800 && this.lastHighSurrogate <= 0xDBFF && code >= 0xDC00 && code <= 0xDFFF) {
            // The high surrogate is already in the text, so only the low half is added and the pair completes.
            // The reference adds the whole pair again and leaves a stray high surrogate (DV-007, owner: follow Word).
            this.lastHighSurrogate = 0;
            return String.fromCharCode(code);
        }
        this.lastHighSurrogate = code >= 0xD800 && code <= 0xDBFF ? code : 0;
        return String.fromCharCode(code);
    }

    /**
     * For a `\'hh` token: tells whether it is one of the fallback characters of the previous `\uN` and must be dropped.
     *
     * @returns {boolean} True when the token is consumed as fallback.
     */
    omitAccent(): boolean {
        if (this.pendingCount > 0) {
            this.pendingCount--;
            return true;
        }
        return false;
    }

    /**
     * Applies the fallback-skip rule to the text that directly follows `\uN`.
     * With a `\uc` in scope the first `\uc` characters are dropped (all of the text when it is shorter);
     * without one a single character is dropped.
     *
     * @param {string} text - The text token.
     * @returns {string} The text without its fallback characters.
     */
    skipFallback(text: string): string {
        if (this.ucStack.length > 0) {
            if (text.length >= this.pendingCount) {
                const rest: string = text.substring(this.pendingCount);
                this.pendingCount = 0;
                return rest;
            }
            // A short token is dropped; the leftover count is not carried over.
            return '';
        }
        return text.substring(1);
    }
}
