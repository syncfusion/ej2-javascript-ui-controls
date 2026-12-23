/**
 * Legacy Word 97-2003 / WordprocessingML 32-bit password key.
 *
 * Behavioral port of DocIO `WordDecryptor.GetPasswordHash`. Only the first 15 characters are
 * used; an empty password yields 0.
 *
 * @private
 */

const PASSWORD_CONST: number = 0xCE4B;
const MAX_PASSWORD_LENGTH: number = 15;

const INIT_CODES: number[] = [
    0xE1F0, 0x1D0F, 0xCC9C, 0x84C0, 0x110C,
    0x0E10, 0xF1CE, 0x313E, 0x1872, 0xE139,
    0xD40F, 0x84F9, 0x280C, 0xA96A, 0x4EC3
];

/** Indexed `[bitIndex][charIndex]`. */
const ENCRYPT_MATRIX: number[][] = [
    [0xAEFC, 0x7B61, 0x4563, 0x0375, 0xD849, 0x6F45, 0xEB23, 0x47D3, 0xB861, 0x45A0, 0xAA51, 0x76B4, 0x3730, 0x3331, 0x1021],
    [0x4DD9, 0xF6C2, 0x8AC6, 0x06EA, 0xA0B3, 0xDE8A, 0xC667, 0x8FA6, 0x60E3, 0x8B40, 0x4483, 0xED68, 0x6E60, 0x6662, 0x2042],
    [0x9BB2, 0xFDA5, 0x05AD, 0x0DD4, 0x5147, 0xAD35, 0x9CEF, 0x0F6D, 0xC1C6, 0x06A1, 0x8906, 0xCAF1, 0xDCC0, 0xCCC4, 0x4084],
    [0x2745, 0xEB6B, 0x0B5A, 0x1BA8, 0xA28E, 0x4A4B, 0x29FF, 0x1EDA, 0x93AD, 0x0D42, 0x022D, 0x85C3, 0xA9A1, 0x89A9, 0x8108],
    [0x4E8A, 0xC6F7, 0x16B4, 0x3750, 0x553D, 0x9496, 0x53FE, 0x3DB4, 0x377B, 0x1A84, 0x045A, 0x1BA7, 0x4363, 0x0373, 0x1231],
    [0x9D14, 0x9DCF, 0x2D68, 0x6EA0, 0xAA7A, 0x390D, 0xA7FC, 0x7B68, 0x6EF6, 0x3508, 0x08B4, 0x374E, 0x86C6, 0x06E6, 0x2462],
    [0x2A09, 0x2BBF, 0x5AD0, 0xDD40, 0x44D5, 0x721A, 0x5FD9, 0xF6D0, 0xDDEC, 0x6A10, 0x1168, 0x6E9C, 0x1DAD, 0x0DCC, 0x48C4]
];

function highOrderHash(password: string): number {
    let result: number = INIT_CODES[password.length - 1];
    const shift: number = MAX_PASSWORD_LENGTH - password.length;
    for (let i: number = 0; i < password.length; i++) {
        let code: number = password.charCodeAt(i);
        // DocIO: when the low byte is zero the high byte is used instead.
        if ((code & 0x00ff) === 0) {
            code >>= 8;
        }
        for (let bit: number = 0; bit < 7; bit++) {
            if ((code & (1 << bit)) !== 0) {
                result ^= ENCRYPT_MATRIX[bit][shift + i];
            }
        }
    }
    return result & 0xffff;
}

function lowOrderHash(password: string): number {
    let hash: number = 0;
    for (let i: number = 0; i < password.length; i++) {
        // 15-bit value (bit 15 of the UTF-16 unit is dropped), rotated left by (i + 1) within 15 bits.
        const bits: number = password.charCodeAt(i) & 0x7fff;
        const count: number = (i + 1) % 15;
        hash ^= ((bits << count) | (bits >>> (15 - count))) & 0x7fff;
    }
    return (hash ^ password.length ^ PASSWORD_CONST) & 0xffff;
}

/**
 * Computes the legacy 32-bit password key.
 *
 * @param {string} password - Plain password; only the first 15 UTF-16 units are used.
 * @returns {number} Unsigned 32-bit key (`high << 16 | low`), or 0 for an empty password.
 * @private
 */
export function getLegacyPasswordKey(password: string): number {
    if (password === undefined || password === null || password.length === 0) {
        return 0;
    }
    const text: string = password.length > MAX_PASSWORD_LENGTH ? password.substring(0, MAX_PASSWORD_LENGTH) : password;
    return ((highOrderHash(text) << 16) | lowOrderHash(text)) >>> 0;
}
