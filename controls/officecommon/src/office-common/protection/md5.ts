/**
 * Synchronous MD5 (RFC 1321) in pure TypeScript.
 *
 * Only exists because OOXML `cryptAlgorithmSid` 3 (MD5) must still be hashed for legacy
 * document-protection compatibility. Never use it for new security decisions.
 *
 * @private
 */

const S: number[] = [
    7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22,
    5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20,
    4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23,
    6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21
];

const K: number[] = [];
for (let i: number = 0; i < 64; i++) {
    K.push(Math.floor(Math.abs(Math.sin(i + 1)) * 4294967296) >>> 0);
}

/**
 * Computes the MD5 digest.
 *
 * @param {Uint8Array} message - Input bytes.
 * @returns {Uint8Array} 16-byte digest.
 * @private
 */
export function md5(message: Uint8Array): Uint8Array {
    let a0: number = 0x67452301;
    let b0: number = 0xefcdab89;
    let c0: number = 0x98badcfe;
    let d0: number = 0x10325476;
    const total: number = (((message.length + 8) >>> 6) + 1) << 6;
    const padded: Uint8Array = new Uint8Array(total);
    padded.set(message);
    padded[message.length] = 0x80;
    const view: DataView = new DataView(padded.buffer);
    view.setUint32(total - 8, (message.length << 3) >>> 0, true);
    view.setUint32(total - 4, Math.floor(message.length / 0x20000000), true);
    const m: number[] = new Array<number>(16);
    for (let off: number = 0; off < total; off += 64) {
        for (let i: number = 0; i < 16; i++) {
            m[i] = view.getUint32(off + i * 4, true);
        }
        let a: number = a0;
        let b: number = b0;
        let c: number = c0;
        let d: number = d0;
        for (let i: number = 0; i < 64; i++) {
            let f: number;
            let g: number;
            if (i < 16) {
                f = (b & c) | (~b & d);
                g = i;
            } else if (i < 32) {
                f = (d & b) | (~d & c);
                g = (5 * i + 1) & 15;
            } else if (i < 48) {
                f = b ^ c ^ d;
                g = (3 * i + 5) & 15;
            } else {
                f = c ^ (b | ~d);
                g = (7 * i) & 15;
            }
            f = (f + a + K[i] + m[g]) >>> 0;
            a = d;
            d = c;
            c = b;
            b = (b + ((f << S[i]) | (f >>> (32 - S[i])))) >>> 0;
        }
        a0 = (a0 + a) >>> 0;
        b0 = (b0 + b) >>> 0;
        c0 = (c0 + c) >>> 0;
        d0 = (d0 + d) >>> 0;
    }
    const out: Uint8Array = new Uint8Array(16);
    const ov: DataView = new DataView(out.buffer);
    ov.setUint32(0, a0, true);
    ov.setUint32(4, b0, true);
    ov.setUint32(8, c0, true);
    ov.setUint32(12, d0, true);
    return out;
}
