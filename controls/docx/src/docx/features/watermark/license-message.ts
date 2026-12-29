/**
 * License validation messages written into documents saved without a valid license.
 *
 * `validateLicense` from `@syncfusion/ej2-base` sets `licenseErrorMessage` to an HTML sentence that
 * explains why the license failed (no key, expired key, version mismatch, invalid key or platform
 * mismatch). This module turns that HTML into text and link runs, so the document never shows raw HTML.
 *
 * @private
 */
import * as ej2Base from '@syncfusion/ej2-base';
import { getValue } from '@syncfusion/ej2-base';

/**
 * One run of a license message: plain text, or link text when `url` is set.
 *
 * @private
 */
export interface LicenseMessageSegment {
    text: string;
    url?: string;
}

/**
 * Message used when `ej2-base` gives none: `ej2-base` releases up to 36.1.1 do not export
 * `licenseErrorMessage`, so the reason is unknown and the save is reported as unlicensed.
 */
const FALLBACK_MESSAGE_HTML: string = 'No valid Syncfusion license key has been registered for this application. ' +
    'To remove this license validation message permanently, register a valid Syncfusion license key. ' +
    'To claim and register a license key, <a class="sf-license-validation-link" ' +
    'href="https://www.syncfusion.com/account/claim-license-key">click here</a>. ' +
    'Please refer to the <a class="sf-license-validation-link" ' +
    'href="https://help.syncfusion.com/common/essential-studio/licensing/licensing-errors#license-key-not-registered--trial-expired">' +
    'help topic</a> for more information.';

/**
 * Help-topic anchors in the `ej2-base` messages that the licensing-errors page does not have, and
 * the anchors it does have. Remove once `ej2-base` links the right sections.
 */
const HELP_ANCHOR_FIXES: [string, string][] = [
    ['#trail-expired', '#trial-expired'],
    ['#version-mismatched', '#version-mismatch']
];

/** Any tag other than a link, such as `<sup>`; its text is kept. */
const TAG_PATTERN: RegExp = /<[^>]*>/g;

/**
 * Read the failure message of the last license validation.
 *
 * Looked up by name because `ej2-base` releases up to 36.1.1 do not export
 * `licenseErrorMessage`; a named import would not compile against them.
 *
 * @returns {string} The message, or the fallback message when `ej2-base` does not provide one.
 * @private
 */
export function getLicenseMessageHtml(): string {
    const message: unknown = getValue('licenseErrorMessage', ej2Base);
    if (typeof message !== 'string' || message.length === 0) {
        return FALLBACK_MESSAGE_HTML;
    }
    return getLicenseErrorType(message) === LicenseErrorType.InvalidKey ? INVALID_KEY_MESSAGE_HTML : message;
}

/**
 * The reasons ej2-docx reports. Any other ej2-base message (UI key, other SDK key, platform
 * mismatch and so on) counts as an invalid key.
 */
enum LicenseErrorType {
    NoLicense,
    TrailExpired,
    VersionMismatched,
    InvalidKey
}

/** Message shown for every failure other than a missing, expired or mismatched key. */
const INVALID_KEY_MESSAGE_HTML: string = 'The registered Syncfusion license key is invalid. ' +
    'Please verify that you have entered the correct license key or claim a new license key, ' +
    '<a class="sf-license-validation-link" href="https://www.syncfusion.com/account/claim-license-key">click here</a>. ' +
    'Refer to the <a class="sf-license-validation-link" ' +
    'href="https://help.syncfusion.com/common/essential-studio/licensing/licensing-errors#invalid-key">' +
    'help topic</a> for more information.';

/**
 * Classify an ej2-base license message.
 *
 * @param {string} message - The licenseErrorMessage text.
 * @returns {LicenseErrorType} The reason; InvalidKey when the message is not one of the other three.
 */
function getLicenseErrorType(message: string): LicenseErrorType {
    if (message.indexOf('which has now expired') >= 0 || message.indexOf('has expired and is no longer valid') >= 0) {
        return LicenseErrorType.TrailExpired;
    } else if (message.indexOf('This application was built using a trial version') >= 0 ||
        message.indexOf('No valid Syncfusion license key has been registered') >= 0) {
        return LicenseErrorType.NoLicense;
    } else if (message.indexOf('key and package versions do not match') >= 0 ||
        message.indexOf('is invalid for the currently installed version') >= 0) {
        return LicenseErrorType.VersionMismatched;
    }
    return LicenseErrorType.InvalidKey;
}

/**
 * Decode the HTML entities that the `ej2-base` messages use.
 *
 * @param {string} text - Text with entities.
 * @returns {string} Decoded text.
 */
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
 * Plain text of an HTML fragment: tags removed, entities decoded.
 *
 * @param {string} html - HTML fragment.
 * @returns {string} Plain text.
 */
function plainText(html: string): string {
    return decodeEntities(html.replace(TAG_PATTERN, ''));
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

/**
 * Build the license message as text and link runs.
 *
 * @param {string} html - The HTML message; defaults to the message of the last license validation.
 * @returns {LicenseMessageSegment[]} The runs in reading order, without empty runs.
 * @private
 */
export function getLicenseMessageSegments(html: string = getLicenseMessageHtml()): LicenseMessageSegment[] {
    const segments: LicenseMessageSegment[] = [];
    // `<a ... href="url" ...>text</a>`; a new pattern per call keeps `lastIndex` local.
    const anchor: RegExp = /<a\b[^>]*?\bhref\s*=\s*"([^"]*)"[^>]*>([\s\S]*?)<\/a>/gi;
    let last: number = 0;
    let match: RegExpExecArray | null = anchor.exec(html);
    while (match !== null) {
        if (match.index > last) {
            segments.push({ text: plainText(html.substring(last, match.index)) });
        }
        segments.push({ text: plainText(match[2]), url: fixHelpAnchor(decodeEntities(match[1])) });
        last = match.index + match[0].length;
        match = anchor.exec(html);
    }
    if (last < html.length) {
        segments.push({ text: plainText(html.substring(last)) });
    }
    return segments.filter((segment: LicenseMessageSegment): boolean => segment.text.length > 0);
}
