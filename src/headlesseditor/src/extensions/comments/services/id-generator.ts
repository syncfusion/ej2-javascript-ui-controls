/**
 * Internal id generator for comment threads and messages.
 *
 * Ids are generated on the client before any write, so two collaborators must not produce the same
 * id. The random part is 64 bits wide. Standalone editors fall back to `Math.random` when the
 * runtime has no `crypto.getRandomValues`; a collaborative editor refuses to generate an id then.
 *
 * @hidden
 */

/**
 * Options of {@link createIdGenerator}.
 *
 * @hidden
 */
export interface IdGeneratorOptions {
    /** Text put in front of the generated id, joined with `-`. */
    readonly prefix?: string;
    /** Called for every id. When it returns `true`, a missing `crypto.getRandomValues` is an error. */
    readonly requireCrypto?: () => boolean;
}

/**
 * Tells whether the runtime can supply cryptographic randomness.
 *
 * @returns {boolean} `true` when `crypto.getRandomValues` exists.
 * @hidden
 */
export function hasCrypto(): boolean {
    return typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function';
}

/**
 * Reads two 32-bit random words, as base 36 text.
 *
 * @param {boolean} requireCrypto When `true`, the absence of `crypto.getRandomValues` throws.
 * @returns {string} 64 bits of randomness in base 36.
 */
function randomPart(requireCrypto: boolean): string {
    if (hasCrypto()) {
        const words: Uint32Array = new Uint32Array(2);
        crypto.getRandomValues(words);
        return words[0].toString(36) + words[1].toString(36);
    }
    if (requireCrypto) {
        throw new Error('Collaborative comments need crypto.getRandomValues to generate ids.');
    }
    return Math.floor(Math.random() * 0xffffffff).toString(36) + Math.floor(Math.random() * 0xffffffff).toString(36);
}

/**
 * Creates an id generator. The id has the shape `[prefix-]time-random`.
 *
 * @param {IdGeneratorOptions} options Prefix and the collaborative-mode check.
 * @returns {Function} A function that returns a new id on every call.
 * @hidden
 */
export function createIdGenerator(options: IdGeneratorOptions = {}): () => string {
    return (): string => {
        const required: boolean = options.requireCrypto ? options.requireCrypto() : false;
        const base: string = `${Date.now().toString(36)}-${randomPart(required)}`;
        return options.prefix ? `${options.prefix}-${base}` : base;
    };
}
