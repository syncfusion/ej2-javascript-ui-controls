/**
 * License message text for the trial marks.
 *
 * `validateLicense('xlsx')` from ej2-base sets `licenseErrorMessage` to an
 * HTML sentence that explains why the license failed (no key, expired key,
 * version mismatch, invalid key, platform mismatch). This module turns that
 * HTML into plain text and link segments so the notice cells and the CSV
 * notice never show raw HTML.
 *
 * @private
 */

import * as ej2Base from '@syncfusion/ej2-base';

/**
 * Notice used when ej2-base gives no message: an ej2-base build without
 * `licenseErrorMessage` (added by ej2-base-library PR #638).
 */
const FALLBACK_NOTICE_HTML: string =
    'Created with a trial version of Syncfusion Excel library or registered the wrong key in your application. ' +
    '<a href="https://www.syncfusion.com/account/claim-license-key">Click here</a> to obtain the valid key.';

/**
 * Help-topic anchors in the ej2-base messages that the licensing-errors page
 * does not have, and the anchors it does have. Remove once ej2-base links
 * the right sections.
 */
const HELP_ANCHOR_FIXES: ReadonlyArray<[string, string]> = [
    ['#trail-expired', '#trial-expired'],
    ['#version-mismatched', '#version-mismatch']
];

/** Any other tag, such as `<sup>`; its text is kept. */
const TAG_PATTERN: RegExp = /<[^>]*>/g;

/**
 * One piece of the license message: plain text, or the text of a link.
 *
 * @private
 */
export interface LicenseMessagePart {
    /** Display text of the piece. */
    readonly text: string;
    /** Link target, or `undefined` for plain text. */
    readonly url?: string;
}

/**
 * Plain text of the license message, with the link pieces marked.
 *
 * @private
 */
export interface LicenseMessageText {
    /** Text written into the cell. */
    readonly text: string;
    /** Target of the first link, or `undefined` when the message has none. */
    readonly firstUrl?: string;
    /** 0-based start and inclusive end of each link's text inside `text`. */
    readonly linkRanges: ReadonlyArray<{ readonly start: number; readonly end: number }>;
}

function decodeEntities(text: string): string {
    return text
        .replace(/&reg;/g, '\u00AE')
        .replace(/&nbsp;/g, ' ')
        .replace(/&quot;/g, '"')
        .replace(/&#39;/g, '\'')
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/&amp;/g, '&');
}

/**
 * Link target with a misspelled help-topic anchor corrected.
 *
 * @param {string} url - Link target from the message.
 * @returns {string} Link target.
 */
function fixHelpAnchor(url: string): string {
    if (url.indexOf('help.syncfusion.com/') < 0) {
        return url;
    }
    for (const [wrong, right] of HELP_ANCHOR_FIXES) {
        const at: number = url.length - wrong.length;
        if (at >= 0 && url.substring(at) === wrong) {
            return url.substring(0, at) + right;
        }
    }
    return url;
}

function plain(html: string): string {
    return decodeEntities(html.replace(TAG_PATTERN, ''));
}

/**
 * The HTML license message from ej2-base, or the fallback notice.
 *
 * @returns {string} License message HTML.
 * @private
 */
export function licenseMessageHtml(): string {
    // Read by name: `licenseErrorMessage` exists only in newer ej2-base builds.
    const message: unknown = ej2Base.getValue('licenseErrorMessage', ej2Base);
    return typeof message === 'string' && message.length > 0 ? message : FALLBACK_NOTICE_HTML;
}

/**
 * Split a license message into plain text and link pieces.
 *
 * @param {string} html - License message HTML.
 * @returns {LicenseMessagePart[]} Pieces in message order.
 * @private
 */
export function licenseMessageParts(html: string): LicenseMessagePart[] {
    const parts: LicenseMessagePart[] = [];
    // `<a ... href="url" ...>text</a>`; a new pattern per call keeps lastIndex local.
    const pattern: RegExp = /<a\b[^>]*?\bhref\s*=\s*"([^"]*)"[^>]*>([\s\S]*?)<\/a>/gi;
    let last: number = 0;
    let match: RegExpExecArray | null = pattern.exec(html);
    while (match !== null) {
        if (match.index > last) {
            parts.push({ text: plain(html.substring(last, match.index)) });
        }
        parts.push({ text: plain(match[2]), url: fixHelpAnchor(decodeEntities(match[1])) });
        last = match.index + match[0].length;
        match = pattern.exec(html);
    }
    if (last < html.length) {
        parts.push({ text: plain(html.substring(last)) });
    }
    return parts.filter((part: LicenseMessagePart): boolean => part.text.length > 0);
}

/**
 * Address of a link as readable text: no scheme, query or fragment.
 *
 * @param {string} url - Link target.
 * @returns {string} Address text, or an empty string.
 * @private
 */
export function linkAddressText(url: string): string {
    return url.split(/[?#]/)[0].replace(/^https?:\/\//i, '').replace(/\/$/, '');
}

/**
 * Plain text of the license message. Only the first `clickableLinks` links
 * can be followed from the output, so every later link gets its address
 * written after its text, in brackets.
 *
 * @param {string} html - License message HTML.
 * @param {number} clickableLinks - Number of links the output can follow.
 * @returns {LicenseMessageText} Text, first link and link ranges.
 * @private
 */
export function licenseMessageText(html: string, clickableLinks: number): LicenseMessageText {
    let text: string = '';
    let firstUrl: string | undefined;
    let linkIndex: number = 0;
    const linkRanges: { start: number; end: number }[] = [];
    for (const part of licenseMessageParts(html)) {
        if (part.url === undefined) {
            text += part.text;
            continue;
        }
        if (firstUrl === undefined) {
            firstUrl = part.url;
        }
        linkRanges.push({ start: text.length, end: text.length + part.text.length - 1 });
        text += part.text;
        const address: string = linkAddressText(part.url);
        if (linkIndex >= clickableLinks && address.length > 0) {
            text += ` (${address})`;
        }
        linkIndex += 1;
    }
    return { text, firstUrl, linkRanges };
}
