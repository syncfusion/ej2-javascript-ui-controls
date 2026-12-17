/**
 * hashOfJSON — mark-attribute identity used by y-prosemirror 1.3.7.
 *
 * Ported from y-prosemirror@1.3.7 src/utils.js and the lib0@0.2.119 functions it
 * calls (buffer.encodeAny, encoding.writeAny, hash/sha256.digest, buffer.toBase64).
 * The input is lib0's binary writeAny format, not JSON.stringify. A different
 * encoding renames attributes inside an existing Y.XmlFragment.
 *
 * MIT License, Copyright (c) 2019 Kevin Jahns. See ../upstream/LICENSE.lib0.
 */

/* eslint-disable security/detect-object-injection -- byte and word indexes inside the encoder, not untrusted object keys */
const BITS7: number = 127;
const BIT7: number = 64;
const BIT8: number = 128;
const BITS6: number = 63;
const BITS31: number = 0x7FFFFFFF;

interface Encoder {
    cpos: number;
    cbuf: Uint8Array;
    bufs: Uint8Array[];
}

function createEncoder(): Encoder {
    return { cpos: 0, cbuf: new Uint8Array(100), bufs: [] };
}

function encoderLength(encoder: Encoder): number {
    let len: number = encoder.cpos;
    for (let i: number = 0; i < encoder.bufs.length; i++) {
        len += encoder.bufs[i].length;
    }
    return len;
}

function toUint8Array(encoder: Encoder): Uint8Array {
    const uint8arr: Uint8Array = new Uint8Array(encoderLength(encoder));
    let curPos: number = 0;
    for (let i: number = 0; i < encoder.bufs.length; i++) {
        const d: Uint8Array = encoder.bufs[i];
        uint8arr.set(d, curPos);
        curPos += d.length;
    }
    uint8arr.set(new Uint8Array(encoder.cbuf.buffer, 0, encoder.cpos), curPos);
    return uint8arr;
}

function write(encoder: Encoder, num: number): void {
    const bufferLen: number = encoder.cbuf.length;
    if (encoder.cpos === bufferLen) {
        encoder.bufs.push(encoder.cbuf);
        encoder.cbuf = new Uint8Array(bufferLen * 2);
        encoder.cpos = 0;
    }
    encoder.cbuf[encoder.cpos++] = num;
}

function writeVarUint(encoder: Encoder, num: number): void {
    while (num > BITS7) {
        write(encoder, BIT8 | (BITS7 & num));
        num = Math.floor(num / 128);
    }
    write(encoder, BITS7 & num);
}

function isNegativeZero(n: number): boolean {
    return n !== 0 ? n < 0 : 1 / n < 0;
}

function writeVarInt(encoder: Encoder, num: number): void {
    const isNegative: boolean = isNegativeZero(num);
    if (isNegative) {
        num = -num;
    }
    write(encoder, (num > BITS6 ? BIT8 : 0) | (isNegative ? BIT7 : 0) | (BITS6 & num));
    num = Math.floor(num / 64);
    while (num > 0) {
        write(encoder, (num > BITS7 ? BIT8 : 0) | (BITS7 & num));
        num = Math.floor(num / 128);
    }
}

const strBuffer: Uint8Array = new Uint8Array(30000);
const maxStrBSize: number = strBuffer.length / 3;
const utf8TextEncoder: TextEncoder | null = typeof TextEncoder !== 'undefined' ? new TextEncoder() : null;

function writeVarString(encoder: Encoder, str: string): void {
    if (utf8TextEncoder && typeof utf8TextEncoder.encodeInto === 'function' && str.length < maxStrBSize) {
        const written: number = utf8TextEncoder.encodeInto(str, strBuffer).written || 0;
        writeVarUint(encoder, written);
        for (let i: number = 0; i < written; i++) {
            write(encoder, strBuffer[i]);
        }
        return;
    }
    const encoded: Uint8Array = utf8TextEncoder
        ? utf8TextEncoder.encode(str)
        : encodeUtf8Polyfill(str);
    writeVarUint(encoder, encoded.byteLength);
    writeUint8Array(encoder, encoded);
}

function encodeUtf8Polyfill(str: string): Uint8Array {
    const encodedString: string = unescape(encodeURIComponent(str));
    const len: number = encodedString.length;
    const buf: Uint8Array = new Uint8Array(len);
    for (let i: number = 0; i < len; i++) {
        buf[i] = encodedString.codePointAt(i) as number;
    }
    return buf;
}

function writeUint8Array(encoder: Encoder, uint8Array: Uint8Array): void {
    const bufferLen: number = encoder.cbuf.length;
    const cpos: number = encoder.cpos;
    const leftCopyLen: number = Math.min(bufferLen - cpos, uint8Array.length);
    const rightCopyLen: number = uint8Array.length - leftCopyLen;
    encoder.cbuf.set(uint8Array.subarray(0, leftCopyLen), cpos);
    encoder.cpos += leftCopyLen;
    if (rightCopyLen > 0) {
        encoder.bufs.push(encoder.cbuf);
        encoder.cbuf = new Uint8Array(Math.max(bufferLen * 2, rightCopyLen));
        encoder.cbuf.set(uint8Array.subarray(leftCopyLen));
        encoder.cpos = rightCopyLen;
    }
}

function verifyLen(encoder: Encoder, len: number): void {
    const bufferLen: number = encoder.cbuf.length;
    if (bufferLen - encoder.cpos < len) {
        encoder.bufs.push(new Uint8Array(encoder.cbuf.buffer, 0, encoder.cpos));
        encoder.cbuf = new Uint8Array(Math.max(bufferLen, len) * 2);
        encoder.cpos = 0;
    }
}

function writeOnDataView(encoder: Encoder, len: number): DataView {
    verifyLen(encoder, len);
    const dview: DataView = new DataView(encoder.cbuf.buffer, encoder.cpos, len);
    encoder.cpos += len;
    return dview;
}

function writeFloat32(encoder: Encoder, num: number): void {
    writeOnDataView(encoder, 4).setFloat32(0, num, false);
}

function writeFloat64(encoder: Encoder, num: number): void {
    writeOnDataView(encoder, 8).setFloat64(0, num, false);
}

function writeBigInt64(encoder: Encoder, num: any): void {
    const view: DataView = writeOnDataView(encoder, 8);
    const bits: any = (globalThis as any).BigInt;
    const high: number = Number(num >> bits(32));
    const low: number = Number(num & bits(0xffffffff));
    view.setUint32(0, high, false);
    view.setUint32(4, low, false);
}

const floatTestBed: DataView = new DataView(new ArrayBuffer(4));

function isFloat32(num: number): boolean {
    floatTestBed.setFloat32(0, num);
    return floatTestBed.getFloat32(0) === num;
}

function writeAny(encoder: Encoder, data: any): void {
    switch (typeof data) {
    case 'string':
        write(encoder, 119);
        writeVarString(encoder, data);
        break;
    case 'number':
        if (Number.isInteger(data) && Math.abs(data) <= BITS31) {
            write(encoder, 125);
            writeVarInt(encoder, data);
        } else if (isFloat32(data)) {
            write(encoder, 124);
            writeFloat32(encoder, data);
        } else {
            write(encoder, 123);
            writeFloat64(encoder, data);
        }
        break;
    case 'bigint':
        write(encoder, 122);
        writeBigInt64(encoder, data);
        break;
    case 'object':
        if (data === null) {
            write(encoder, 126);
        } else if (Array.isArray(data)) {
            write(encoder, 117);
            writeVarUint(encoder, data.length);
            for (let i: number = 0; i < data.length; i++) {
                writeAny(encoder, data[i]);
            }
        } else if (data instanceof Uint8Array) {
            write(encoder, 116);
            writeVarUint(encoder, data.byteLength);
            writeUint8Array(encoder, data);
        } else {
            write(encoder, 118);
            const keys: string[] = Object.keys(data);
            writeVarUint(encoder, keys.length);
            for (let i: number = 0; i < keys.length; i++) {
                const key: string = keys[i];
                writeVarString(encoder, key);
                writeAny(encoder, data[key]);
            }
        }
        break;
    case 'boolean':
        write(encoder, data ? 120 : 121);
        break;
    default:
        write(encoder, 127);
    }
}

function encodeAny(data: any): Uint8Array {
    const encoder: Encoder = createEncoder();
    writeAny(encoder, data);
    return toUint8Array(encoder);
}

function toBase64(bytes: Uint8Array): string {
    const nodeBuffer: any = typeof globalThis !== 'undefined' ? (globalThis as any).Buffer : undefined;
    if (nodeBuffer != null) {
        return nodeBuffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength).toString('base64');
    }
    let s: string = '';
    for (let i: number = 0; i < bytes.byteLength; i++) {
        s += String.fromCharCode(bytes[i]);
    }
    return btoa(s);
}

const HASH_FOLD: number = 6;

function rotr(w: number, shift: number): number {
    return (w >>> shift) | (w << (32 - shift));
}

function sum0to256(x: number): number {
    return rotr(x, 2) ^ rotr(x, 13) ^ rotr(x, 22);
}

function sum1to256(x: number): number {
    return rotr(x, 6) ^ rotr(x, 11) ^ rotr(x, 25);
}

function sigma0to256(x: number): number {
    return rotr(x, 7) ^ rotr(x, 18) ^ x >>> 3;
}

function sigma1to256(x: number): number {
    return rotr(x, 17) ^ rotr(x, 19) ^ x >>> 10;
}

const K: Uint32Array = new Uint32Array([
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
]);

const HINIT: Uint32Array = new Uint32Array([
    0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19
]);

class Hasher {
    private _H: Uint32Array;
    private _W: Uint32Array;

    constructor() {
        const buf: ArrayBuffer = new ArrayBuffer(64 + 64 * 4);
        this._H = new Uint32Array(buf, 0, 8);
        this._H.set(HINIT);
        this._W = new Uint32Array(buf, 64, 64);
    }

    private _updateHash(): void {
        const H: Uint32Array = this._H;
        const W: Uint32Array = this._W;
        for (let t: number = 16; t < 64; t++) {
            W[t] = sigma1to256(W[t - 2]) + W[t - 7] + sigma0to256(W[t - 15]) + W[t - 16];
        }
        let a: number = H[0];
        let b: number = H[1];
        let c: number = H[2];
        let d: number = H[3];
        let e: number = H[4];
        let f: number = H[5];
        let g: number = H[6];
        let h: number = H[7];
        for (let tt: number = 0; tt < 64; tt++) {
            const T1: number = (h + sum1to256(e) + ((e & f) ^ (~e & g)) + K[tt] + W[tt]) >>> 0;
            const T2: number = (sum0to256(a) + ((a & b) ^ (a & c) ^ (b & c))) >>> 0;
            h = g;
            g = f;
            f = e;
            e = (d + T1) >>> 0;
            d = c;
            c = b;
            b = a;
            a = (T1 + T2) >>> 0;
        }
        H[0] += a;
        H[1] += b;
        H[2] += c;
        H[3] += d;
        H[4] += e;
        H[5] += f;
        H[6] += g;
        H[7] += h;
    }

    digest(data: Uint8Array): Uint8Array {
        let i: number = 0;
        for (; i + 56 <= data.length;) {
            let j: number = 0;
            for (; j < 16 && i + 3 < data.length; j++) {
                this._W[j] = data[i++] << 24 | data[i++] << 16 | data[i++] << 8 | data[i++];
            }
            if (i % 64 !== 0) {
                this._W.fill(0, j, 16);
                while (i < data.length) {
                    this._W[j] |= data[i] << ((3 - (i % 4)) * 8);
                    i++;
                }
                this._W[j] |= BIT8 << ((3 - (i % 4)) * 8);
            }
            this._updateHash();
        }
        const isPaddedWith1: boolean = i % 64 !== 0;
        this._W.fill(0, 0, 16);
        let j: number = 0;
        for (; i < data.length; j++) {
            for (let ci: number = 3; ci >= 0 && i < data.length; ci--) {
                this._W[j] |= data[i++] << (ci * 8);
            }
        }
        if (!isPaddedWith1) {
            this._W[j - (i % 4 === 0 ? 0 : 1)] |= BIT8 << ((3 - (i % 4)) * 8);
        }
        this._W[14] = data.byteLength / (1 << 29);
        this._W[15] = data.byteLength * 8;
        this._updateHash();
        const dv: Uint8Array = new Uint8Array(32);
        for (let hi: number = 0; hi < this._H.length; hi++) {
            for (let ci: number = 0; ci < 4; ci++) {
                dv[hi * 4 + ci] = this._H[hi] >>> (3 - ci) * 8;
            }
        }
        return dv;
    }
}

function convolute(digest: Uint8Array): Uint8Array {
    const arr: Uint8Array = new Uint8Array(HASH_FOLD);
    for (let i: number = 0; i < digest.length; i++) {
        arr[i % HASH_FOLD] ^= digest[i];
    }
    return arr;
}

/**
 * Attribute name for a mark that does not exclude itself.
 * Same output as y-prosemirror 1.3.7 `utils.hashOfJSON`.
 *
 * @param {any} json Mark attributes, in Object.keys order.
 * @returns {string} 6-byte folded SHA-256, base64.
 */
export function hashOfJSON(json: any): string {
    return toBase64(convolute(new Hasher().digest(encodeAny(json))));
}
