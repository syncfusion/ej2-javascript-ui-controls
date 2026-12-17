import { _PdfLinearizationBitWriter } from './pdf-linearization-bit-writer';
/**
 * Page-level metrics collected during linearization graph analysis.
 *
 * One entry is produced for each leaf page in the document.
 *
 * @private
 */
export type _PdfLinearizationPageMetric = {
    /** Byte offset of the page object in the serialized output. */
    pageOffset: number;
    /** Total length of the serialized page object. */
    pageLength: number;
    /** Number of indirect objects referenced by the page (recursively). */
    objectCount: number;
    /** Identifier (index in the global shared object list) of each shared object referenced by this page. */
    sharedIdentifiers: number[];
    /** Per-shared-object reference count on this page. */
    sharedNumerators: number[];
    /** Offset of the page's content stream object within the page object (or 0). */
    contentOffset: number;
    /** Length of the page's content stream object. */
    contentLength: number;
};
/**
 * Shared-object metrics.
 *
 * @private
 */
export type _PdfLinearizationSharedMetric = {
    /** Object number of the shared object. */
    objectNumber: number;
    /** Byte offset in the serialized output. */
    offset: number;
    /** Total length in bytes. */
    length: number;
};
/**
 * Outline-object metrics.
 *
 * @private
 */
export type _PdfLinearizationOutlineMetric = {
    /** First object number in the outline hierarchy. */
    firstObjectNumber: number;
    /** Byte offset of the outline root object. */
    offset: number;
    /** Number of outline objects. */
    count: number;
    /** Total byte length of all outline objects. */
    length: number;
};
/**
 * Encoded hint stream bytes and table offsets.
 *
 * @private
 */
export type _PdfLinearizationHintBytes = { bytes: Uint8Array; sharedOffset: number; outlineOffset: number; };
/**
 * Builds the byte content of a PDF linearization hint stream
 * (ISO 32000-2:2020 Annex F).
 *
 * The output is the uncompressed (raw) byte content. Compression is performed
 * by the writer that consumes this content using the library's Flate pipeline.
 *
 * @private
 */
export class _PdfLinearizationHintTable {
    /**
     * Encodes the entire hint stream content.
     *
     * @private
     * @param {_PdfLinearizationPageMetric[]} pages - Per-page metrics, in page order.
     * @param {_PdfLinearizationSharedMetric[]} shared - Global shared object metrics.
     * @param {_PdfLinearizationOutlineMetric | null} outlines - Optional outlines metrics.
     * @param {number} firstPageSharedCount - Leading entries of `shared` that belong to the first page section.
     * @returns {_PdfLinearizationHintBytes} Encoded bytes and table offsets.
     */
    _encode(
        pages: _PdfLinearizationPageMetric[],
        shared: _PdfLinearizationSharedMetric[],
        outlines: _PdfLinearizationOutlineMetric | null,
        firstPageSharedCount: number = 0
    ): _PdfLinearizationHintBytes {
        const writer: _PdfLinearizationBitWriter = new _PdfLinearizationBitWriter();
        const firstPageOffset: number = pages.length > 0 ? pages[0].pageOffset : 0;
        let minObjects: number = pages.length > 0 ? pages[0].objectCount : 0;
        let minPageLength: number = pages.length > 0 ? pages[0].pageLength : 0;
        let minContentOffset: number = pages.length > 0 ? pages[0].contentOffset : 0;
        let minContentLength: number = pages.length > 0 ? pages[0].contentLength : 0;
        let maxObjects: number = minObjects;
        let maxPageLength: number = minPageLength;
        let maxContentOffset: number = minContentOffset;
        let maxContentLength: number = minContentLength;
        let maxNShared: number = 0;
        let maxSharedId: number = 0;
        let maxNumerator: number = 0;
        pages.forEach((p: _PdfLinearizationPageMetric) => {
            if (p.objectCount < minObjects) { minObjects = p.objectCount; }
            if (p.objectCount > maxObjects) { maxObjects = p.objectCount; }
            if (p.pageLength < minPageLength) { minPageLength = p.pageLength; }
            if (p.pageLength > maxPageLength) { maxPageLength = p.pageLength; }
            if (p.contentOffset < minContentOffset) { minContentOffset = p.contentOffset; }
            if (p.contentOffset > maxContentOffset) { maxContentOffset = p.contentOffset; }
            if (p.contentLength < minContentLength) { minContentLength = p.contentLength; }
            if (p.contentLength > maxContentLength) { maxContentLength = p.contentLength; }
            if (p.sharedIdentifiers.length > maxNShared) {
                maxNShared = p.sharedIdentifiers.length;
            }
            p.sharedIdentifiers.forEach((id: number, s: number) => {
                if (id > maxSharedId) {
                    maxSharedId = id;
                }
                const num: number = p.sharedNumerators[s]; // eslint-disable-line security/detect-object-injection
                if (num > maxNumerator) {
                    maxNumerator = num;
                }
            });
        });
        const maxDeltaObjects: number = maxObjects - minObjects;
        const maxDeltaPageLength: number = maxPageLength - minPageLength;
        const maxDeltaContentOffset: number = maxContentOffset - minContentOffset;
        const maxDeltaContentLength: number = maxContentLength - minContentLength;
        if (maxSharedId > maxNShared) {
            maxNShared = maxSharedId;
        }
        const bitsDeltaObjects: number = this._nbits(maxDeltaObjects);
        const bitsDeltaPageLength: number = this._nbits(maxDeltaPageLength);
        const bitsDeltaContentOffset: number = this._nbits(maxDeltaContentOffset);
        const bitsDeltaContentLength: number = this._nbits(maxDeltaContentLength);
        const bitsNShared: number = this._nbits(maxNShared);
        const bitsSharedId: number = this._nbits(shared.length);
        const bitsNumerator: number = this._nbits(maxNumerator);
        const denominator: number = 4;
        writer._writeBits(minObjects, 32);
        writer._writeBits(firstPageOffset, 32);
        writer._writeBits(bitsDeltaObjects, 16);
        writer._writeBits(minPageLength, 32);
        writer._writeBits(bitsDeltaPageLength, 16);
        writer._writeBits(minContentOffset, 32);
        writer._writeBits(bitsDeltaContentOffset, 16);
        writer._writeBits(minContentLength, 32);
        writer._writeBits(bitsDeltaContentLength, 16);
        writer._writeBits(bitsNShared, 16);
        writer._writeBits(bitsSharedId, 16);
        writer._writeBits(bitsNumerator, 16);
        writer._writeBits(denominator, 16);
        pages.forEach((p: _PdfLinearizationPageMetric) => writer._writeBits(p.objectCount - minObjects, bitsDeltaObjects));
        writer._flush();
        pages.forEach((p: _PdfLinearizationPageMetric) => writer._writeBits(p.pageLength - minPageLength, bitsDeltaPageLength));
        writer._flush();
        pages.forEach((p: _PdfLinearizationPageMetric) => writer._writeBits(p.sharedIdentifiers.length, bitsNShared));
        writer._flush();
        pages.forEach((p: _PdfLinearizationPageMetric) => {
            p.sharedIdentifiers.forEach((id: number) => writer._writeBits(id, bitsSharedId));
        });
        writer._flush();
        pages.forEach((p: _PdfLinearizationPageMetric) => {
            p.sharedNumerators.forEach((n: number) => writer._writeBits(n, bitsNumerator));
        });
        writer._flush();
        pages.forEach((p: _PdfLinearizationPageMetric) => writer._writeBits(p.contentOffset - minContentOffset, bitsDeltaContentOffset));
        writer._flush();
        pages.forEach((p: _PdfLinearizationPageMetric) => writer._writeBits(p.contentLength - minContentLength, bitsDeltaContentLength));
        writer._flush();
        const sharedOffset: number = writer._getBytes().length;
        const firstSharedEntry: _PdfLinearizationSharedMetric | undefined = shared[firstPageSharedCount]; // eslint-disable-line security/detect-object-injection
        const firstSharedObj: number = firstSharedEntry ? firstSharedEntry.objectNumber : 0;
        const firstSharedOffset: number = firstSharedEntry ? firstSharedEntry.offset : 0;
        let minGroupLength: number = shared.length > 0 ? shared[0].length : 0;
        let maxGroupLength: number = minGroupLength;
        shared.forEach((item: _PdfLinearizationSharedMetric) => {
            minGroupLength = Math.min(minGroupLength, item.length);
            maxGroupLength = Math.max(maxGroupLength, item.length);
        });
        const bitsNObjects: number = 0;
        const bitsDeltaGroupLength: number = this._nbits(maxGroupLength - minGroupLength);
        writer._writeBits(firstSharedObj, 32);
        writer._writeBits(firstSharedOffset, 32);
        writer._writeBits(firstPageSharedCount, 32);
        writer._writeBits(shared.length, 32);
        writer._writeBits(bitsNObjects, 16);
        writer._writeBits(minGroupLength, 32);
        writer._writeBits(bitsDeltaGroupLength, 16);
        shared.forEach((item: _PdfLinearizationSharedMetric) => {
            writer._writeBits(item.length - minGroupLength, bitsDeltaGroupLength);
        });
        writer._flush();
        shared.forEach(() => writer._writeBit(0));
        writer._flush();
        let outlineOffset: number = 0;
        if (outlines && outlines.count > 0) {
            outlineOffset = writer._getBytes().length;
            writer._writeBits(outlines.firstObjectNumber, 32);
            writer._writeBits(outlines.offset, 32);
            writer._writeBits(outlines.count, 32);
            writer._writeBits(outlines.length, 32);
            writer._flush();
        }
        return {
            bytes: writer._getBytes(),
            sharedOffset: sharedOffset,
            outlineOffset: outlineOffset
        };
    }
    /**
     * Computes the minimum number of bits required to encode `value`.
     *
     * ISO 32000-2:2020 Annex F defines `NBits(v)` as the bit length of `v` and
     * returns `0` when `v` is `0`. This helper is used to size each variable-width
     * field of the hint stream header.
     *
     * @private
     * @param {number} value - Non-negative integer to measure.
     * @returns {number} Number of bits required to encode the value (`0` for `0`).
     */
    _nbits(value: number): number {
        if (!Number.isFinite(value) || value <= 0) {
            return 0;
        }
        let bits: number = 0;
        let v: number = Math.floor(value);
        while (v > 0) {
            bits++;
            v = v >> 1;
        }
        return bits;
    }
}
