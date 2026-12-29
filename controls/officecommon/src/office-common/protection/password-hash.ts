/**
 * Shared OOXML document-protection password hashing.
 *
 * Two behaviours live here so Word and Excel libraries never duplicate hash code:
 *
 * - {@link hashPasswordIterated}: `H0 = hash(salt ‖ UTF-16LE(password))`,
 *   `Hn = hash(Hn-1 ‖ uint32le(i))`, used by Excel sheet / workbook protection.
 * - {@link computeDocxProtectionHash}: the DocIO (.NET) Word behaviour, which hashes the
 *   hexadecimal text of the legacy 32-bit password key instead of the password and always spins
 *   100 000 times. Kept bit-for-bit compatible with DocIO.
 *
 * The iterator position differs from the OFFCRYPTO encryption key derivation
 * (`hash(uint32le(i) ‖ Hn-1)`); do not substitute one for the other.
 *
 * @private
 */

import { computeHash, HashAlgorithm } from '../encryption/hash';
import { secureRandomBytes } from '../encryption/random';
import { md5 } from './md5';

/** Spin count DocIO always uses for Word protection hashes. */
export const DOCX_PROTECTION_SPIN_COUNT: number = 100000;
/** Default `cryptAlgorithmSid` written by DocIO (SHA-512). */
export const DOCX_PROTECTION_ALGORITHM_SID: string = '14';

/** Hash selector accepted by the protection helpers. */
export type ProtectionHashAlgorithm = HashAlgorithm | 'MD5';

/**
 * Maps an OOXML `cryptAlgorithmSid` to a hash algorithm, as DocIO does:
 * 3 = MD5, 4 = SHA-1, 12 = SHA-256, 13 = SHA-384, anything else = SHA-512.
 *
 * @param {string} sid - Algorithm id text.
 * @returns {ProtectionHashAlgorithm} Hash algorithm.
 * @private
 */
export function algorithmFromSid(sid: string): ProtectionHashAlgorithm {
    switch ((sid === undefined || sid === null ? '' : sid).trim()) {
    case '3': return 'MD5';
    case '4': return 'SHA1';
    case '12': return 'SHA256';
    case '13': return 'SHA384';
    default: return 'SHA512';
    }
}

function digest(algorithm: ProtectionHashAlgorithm, data: Uint8Array): Uint8Array {
    return algorithm === 'MD5' ? md5(data) : computeHash(algorithm, data);
}

function concat(a: Uint8Array, b: Uint8Array): Uint8Array {
    const out: Uint8Array = new Uint8Array(a.length + b.length);
    out.set(a, 0);
    out.set(b, a.length);
    return out;
}

/**
 * Encodes text as UTF-16LE without a BOM.
 *
 * @param {string} text - Text to encode.
 * @returns {Uint8Array} Encoded bytes.
 * @private
 */
export function encodeUtf16Le(text: string): Uint8Array {
    const out: Uint8Array = new Uint8Array(text.length * 2);
    for (let i: number = 0; i < text.length; i++) {
        const c: number = text.charCodeAt(i);
        out[i * 2] = c & 0xff;
        out[i * 2 + 1] = c >>> 8;
    }
    return out;
}

/** `h = hash(seed)`, then `h = hash(h ‖ uint32le(i))` for `i` in `[0, spinCount)`. */
function spin(algorithm: ProtectionHashAlgorithm, seed: Uint8Array, spinCount: number): Uint8Array {
    let h: Uint8Array = digest(algorithm, seed);
    const rounds: number = Math.max(0, Math.floor(spinCount));
    for (let i: number = 0; i < rounds; i++) {
        const buf: Uint8Array = new Uint8Array(h.length + 4);
        buf.set(h, 0);
        buf[h.length] = i & 0xff;
        buf[h.length + 1] = (i >>> 8) & 0xff;
        buf[h.length + 2] = (i >>> 16) & 0xff;
        buf[h.length + 3] = (i >>> 24) & 0xff;
        h = digest(algorithm, buf);
    }
    return h;
}

/**
 * Iterated password hash used by Excel sheet / workbook protection.
 *
 * @param {string} password - Plain password.
 * @param {Uint8Array} salt - Salt bytes, prepended to the password.
 * @param {ProtectionHashAlgorithm} algorithm - Hash algorithm.
 * @param {number} spinCount - Number of iterations.
 * @returns {Uint8Array} Digest bytes.
 * @private
 */
export function hashPasswordIterated(
    password: string, salt: Uint8Array, algorithm: ProtectionHashAlgorithm, spinCount: number
): Uint8Array {
    return spin(algorithm, concat(salt, encodeUtf16Le(password)), spinCount);
}

/**
 * DocIO-compatible Word protection hash (port of `DocxProtection.ComputeHash`).
 *
 * The legacy key's four bytes (least significant first) are rendered as upper-case hex, encoded
 * as UTF-16LE, prefixed with `salt`, then hashed and spun {@link DOCX_PROTECTION_SPIN_COUNT} times.
 * DocIO ignores the document's own spin count here; so does this port.
 *
 * @param {Uint8Array} salt - Salt bytes.
 * @param {number} legacyKey - Legacy 32-bit password key (see `getLegacyPasswordKey`).
 * @param {string} [algorithmSid] - OOXML `cryptAlgorithmSid`; defaults to SHA-512 ('14').
 * @returns {Uint8Array} Digest bytes.
 * @private
 */
export function computeDocxProtectionHash(
    salt: Uint8Array, legacyKey: number, algorithmSid: string = DOCX_PROTECTION_ALGORITHM_SID
): Uint8Array {
    let hex: string = '';
    for (let i: number = 0; i < 4; i++) {
        const b: number = (legacyKey >>> (i * 8)) & 0xff;
        hex += (b < 16 ? '0' : '') + b.toString(16).toUpperCase();
    }
    return spin(algorithmFromSid(algorithmSid), concat(salt, encodeUtf16Le(hex)), DOCX_PROTECTION_SPIN_COUNT);
}

/**
 * Creates a cryptographically random salt.
 *
 * @param {number} length - Salt length in bytes (must be positive).
 * @returns {Uint8Array} Random bytes.
 * @private
 */
export function createProtectionSalt(length: number): Uint8Array {
    if (!(length > 0)) {
        throw new RangeError('length');
    }
    return secureRandomBytes(length);
}
