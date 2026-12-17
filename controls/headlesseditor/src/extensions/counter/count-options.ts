/**
 * Options for {@link counterExtension}.
 *
 * The extension reports character and word counts. Each unit can carry its
 * own limit. The measurement mode controls character counts; words are always
 * counted from text.
 *
 * @public
 */

/**
 * How the counter measures a document or node.
 *
 * `textSize` counts characters in plain text and ignores document structure.
 * `nodeSize` counts ProseMirror node size, including structural nodes.
 * Word counts use the extracted text in either mode.
 *
 * @public
 */
export type CountMode = 'textSize' | 'nodeSize';

/**
 * Limit applied to one count unit.
 *
 * @public
 */
export interface CountUnitOptions {
    /**
     * Maximum permitted size for this unit.
     *
     * Omit the limit, or pass a value below zero, to leave the unit unrestricted.
     * `0` is a real limit: no content may be added.
     */
    limit?: number;

    /**
     * Whether content set programmatically is trimmed back to this unit's limit.
     *
     * When `true` (the default), a transaction that replaces the document with
     * more than the limit allows is trimmed to the largest prefix that still
     * fits every configured limit. When `false`, that transaction is left
     * unchanged so the application can handle the excess itself. Typing, paste,
     * and other insertions are still blocked once any configured limit is reached.
     *
     * @default true
     */
    autoTrim?: boolean;
}

/**
 * Options accepted by {@link counterExtension}.
 *
 * @public
 */
export interface CounterExtensionOptions {
    /**
     * Measurement used when a count is read without an explicit mode.
     *
     * Limit enforcement always uses this mode.
     *
     * @default 'textSize'
     */
    mode?: CountMode;

    /**
     * Character limit. Omit to leave the character count unrestricted.
     */
    characters?: CountUnitOptions;

    /**
     * Word limit. Omit to leave the word count unrestricted.
     */
    words?: CountUnitOptions;
}

