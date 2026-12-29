/**
 * `commentThreads` block attribute contributed via `globalAttributes`.
 *
 * Opt-in block nodes get a `commentThreads` string attribute whose value
 * is a space-separated list of thread IDs. The attribute is added
 * through the global-attribute path so the mark stays separate from the
 * owning extension's DOM spec.
 */

import type { GlobalAttributeDefinition, GlobalAttributeSpec } from '../../../core/extensions/types';

/**
 * Parses a `data-comment-threads` value into the canonical space-separated
 * string. Trims surrounding whitespace and collapses internal runs of
 * whitespace to single spaces. An empty value normalises to `''`.
 *
 * @param {unknown} value - The raw attribute value.
 * @returns {string} The canonical string form.
 * @hidden
 */
export function normalizeCommentThreadsValue(value: unknown): string {
    if (typeof value !== 'string') {
        return '';
    }
    return value.trim().replace(/\s+/g, ' ');
}

/**
 * The single `commentThreads` attribute contributed to opted-in block nodes.
 *
 * The spec declares no `default`, so the global-attribute compiler gives the
 * string attribute the default `''` (no threads). `omitWhenDefault` leaves that
 * empty value out of the document JSON; loading the JSON back gives `''`.
 *
 * @hidden
 */
export const commentThreadsAttributeSpec: GlobalAttributeSpec = {
    omitWhenDefault: true,
    parseHTML: (element: HTMLElement): string => {
        const raw: string | null = element.getAttribute('data-comment-threads');
        return raw === null ? '' : normalizeCommentThreadsValue(raw);
    },
    renderHTML: (value: unknown): Record<string, string> | null => {
        const normalized: string = normalizeCommentThreadsValue(value);
        if (normalized.length === 0) {
            return null;
        }
        return { 'data-comment-threads': normalized };
    }
};

/**
 * Text blocks whose content takes the `commentThread` mark directly.
 *
 * @hidden
 */
const TEXT_BLOCK_TYPES: readonly string[] = ['paragraph', 'heading'];

/**
 * Returns the `commentThreads` global-attribute entry for the listed node types.
 *
 * Unknown type names are ignored silently (the global-attribute compiler
 * already filters them out). `text` never receives attributes.
 *
 * @param {string[]} blockNodeTypes - Node names to extend.
 * @returns {GlobalAttributeDefinition} The global-attribute entry.
 * @hidden
 */
export function commentBlockGlobalAttribute(blockNodeTypes: readonly string[]): GlobalAttributeDefinition {
    const types: readonly string[] = blockNodeTypes.filter((name: string): boolean => name !== 'text');
    return {
        types,
        // Text blocks hold the comment as a mark; the `*` target must not add the
        // attribute to them. Listing them in `blockNodeTypes` still opts them in.
        exclude: TEXT_BLOCK_TYPES,
        attributes: {
            commentThreads: commentThreadsAttributeSpec
        }
    };
}
