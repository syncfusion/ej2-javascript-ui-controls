/* eslint-disable security/detect-object-injection -- integer indexes into the byte arrays and chunk list this class builds */
/**
 * A picture read from a `\pict` group, ready to be written.
 *
 * @private
 */
export interface _RtfPictureData {
    readonly bytes: Uint8Array;
    /** Display size in points, or undefined to let the document model use the size of the image. */
    readonly width: number | undefined;
    readonly height: number | undefined;
    /** True when the bytes are PNG or JPEG; otherwise they are stored as they are (a metafile). */
    readonly supported: boolean;
}

/**
 * The blip words that start picture data.
 *
 * @private
 */
export type _RtfBlip = 'png' | 'jpeg' | 'emf' | 'wmf';

/** The largest goal size, in points, that is taken as given (as in the reference). */
const MAX_GOAL: number = 1584;
/** The size of a picture that is a metafile with no usable goal (as in the reference), in points. */
const METAFILE_SIZE: number = 216;

/**
 * A `\pict` group being read.
 *
 * @private
 */
export class _RtfPicture {
    /** The depth of the `\pict` group. */
    readonly depth: number;
    blip: _RtfBlip | undefined = undefined;
    /** True for a kind the reader drops (`\dibitmap`, `\macpict`). */
    dropped: boolean = false;
    /** Twips. */
    goalWidth: number = 0;
    goalHeight: number = 0;
    /** Percent. */
    scaleX: number = 100;
    scaleY: number = 100;
    cropped: boolean = false;
    private readonly chunks: Uint8Array[] = [];
    private high: number = -1;
    private nibbles: number[] = [];

    constructor(depth: number) {
        this.depth = depth;
    }

    /**
     * Adds hexadecimal picture data. Anything that is not a hexadecimal digit is ignored; an odd digit at the end is dropped.
     *
     * @param {Uint8Array} data - The input.
     * @param {number} start - The first offset.
     * @param {number} end - The end offset (exclusive).
     * @returns {void}
     */
    addHex(data: Uint8Array, start: number, end: number): void {
        const out: number[] = this.nibbles;
        for (let i: number = start; i < end; i++) {
            const c: number = data[i];
            const v: number = c >= 48 && c <= 57 ? c - 48 : c >= 65 && c <= 70 ? c - 55 : c >= 97 && c <= 102 ? c - 87 : -1;
            if (v < 0) {
                continue;
            }
            if (this.high < 0) {
                this.high = v;
            } else {
                out.push((this.high << 4) | v);
                this.high = -1;
                if (out.length >= 65536) {
                    this.chunks.push(Uint8Array.from(out));
                    out.length = 0;
                }
            }
        }
    }

    /**
     * Adds raw bytes (`\binN`).
     *
     * @param {Uint8Array} bytes - The bytes.
     * @returns {void}
     */
    addBytes(bytes: Uint8Array): void {
        this.flush();
        this.chunks.push(bytes.slice(0));
    }

    private flush(): void {
        if (this.nibbles.length > 0) {
            this.chunks.push(Uint8Array.from(this.nibbles));
            this.nibbles.length = 0;
        }
    }

    /**
     * The picture, or undefined when there are no bytes.
     *
     * @param {Function} sniffType - Tells whether the bytes are PNG or JPEG.
     * @param {Function} sniffSize - The pixel size of the bytes, or undefined.
     * @returns {_RtfPictureData | undefined} The picture.
     */
    result(
        sniffType: (bytes: Uint8Array) => string | undefined,
        sniffSize: (bytes: Uint8Array) => { width: number; height: number } | undefined
    ): _RtfPictureData | undefined {
        this.flush();
        let total: number = 0;
        for (let i: number = 0; i < this.chunks.length; i++) {
            total += this.chunks[i].length;
        }
        if (total === 0) {
            return undefined;
        }
        const bytes: Uint8Array = new Uint8Array(total);
        let at: number = 0;
        for (let i: number = 0; i < this.chunks.length; i++) {
            bytes.set(this.chunks[i], at);
            at += this.chunks[i].length;
        }
        const supported: boolean = sniffType(bytes) !== undefined;
        const natural: { width: number; height: number } | undefined = supported ? sniffSize(bytes) : undefined;
        const naturalWidth: number | undefined = natural === undefined ? undefined : natural.width * 0.75;
        const naturalHeight: number | undefined = natural === undefined ? undefined : natural.height * 0.75;
        const metafile: boolean = this.blip === 'wmf';
        const goalW: number = this.goalWidth / 20;
        const goalH: number = this.goalHeight / 20;
        const fallback: number | undefined = metafile ? METAFILE_SIZE : undefined;
        let width: number | undefined = goalW > 0 && goalW <= MAX_GOAL ? goalW : (naturalWidth !== undefined ? naturalWidth : fallback);
        let height: number | undefined = goalH > 0 && goalH <= MAX_GOAL ? goalH : (naturalHeight !== undefined ? naturalHeight : fallback);
        if (width !== undefined) {
            width = width * (this.scaleX > 0 ? this.scaleX : 100) / 100;
        }
        if (height !== undefined) {
            height = height * (this.scaleY > 0 ? this.scaleY : 100) / 100;
        }
        return { bytes: bytes, width: width, height: height, supported: supported };
    }
}
