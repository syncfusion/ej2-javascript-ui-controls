import { _PdfDictionary, _PdfName, _PdfReference } from './pdf-primitives';
import { _PdfBaseStream } from './base-stream';
import { CompressedStreamWriter } from '@syncfusion/ej2-compression';
import { PdfCrossReferenceType } from './enumerator';
import { _PdfLinearizationGraph, _PdfLinearizationPart, _PdfLinearizationObjectInfo } from './pdf-linearization-graph';
import { _escapePdfName, _hasUnicodeCharacters, _stringToBytes, _byteArrayToHexString } from './utils';
import { PdfDocument } from './pdf-document';
/**
 * Result of assembling the linearized PDF sections.
 *
 * @private
 */
type _PdfLinearizerAssembleResult = {
    bytes: number[];
    offsets: Map<number, number>;
    lengths: Map<number, number>;
    hintOffset: number;
    hintLength: number;
    mainXrefOffset: number;
    firstPageEndOffset: number;
};
/**
 * Orchestrator and two-pass emitter for Linearized PDF (Fast Web View, Annex F).
 *
 * @private
 */
export class _PdfLinearizer {
    /**
     * Checks if the document must bypass linearization and emit Track A unchanged.
     *
     * @private
     * @param {PdfDocument} doc - Document being saved.
     * @returns {boolean} True if linearization should be bypassed.
     */
    _shouldBypass(doc: PdfDocument): boolean {
        if (!doc) {
            return true;
        }
        const xref: any = (doc as any)._crossReference; // eslint-disable-line
        if (xref && xref._encrypt) {
            return true;
        }
        if (xref && xref._trailer) {
            const enc: any = xref._trailer.getRaw('Encrypt'); // eslint-disable-line
            if (enc !== undefined && enc !== null) {
                return true;
            }
        }
        if (xref && xref._signatureCollection && xref._signatureCollection.length > 0) {
            if (doc.fileStructure) {
                doc.fileStructure.linearization = false;
            }
            return true;
        }
        return false;
    }
    /**
     * Attempts to linearize the given standard PDF bytes.
     * If any error occurs during graph analysis or emission, returns the
     * original standard PDF bytes (fail-safe fallback).
     *
     * @private
     * @param {PdfDocument} sourceDoc - The document being saved.
     * @param {Uint8Array} standardBytes - The standard (Track A) serialized bytes.
     * @param {Function} [load] - Factory that parses bytes into a document.
     * @returns {Uint8Array} Linearized PDF bytes, or standard bytes on fallback.
     */
    _linearize(sourceDoc: PdfDocument, standardBytes: Uint8Array, load?: (bytes: Uint8Array) => PdfDocument): Uint8Array {
        if (this._shouldBypass(sourceDoc)) {
            return standardBytes;
        }
        try {
            return this._emitLinearized(sourceDoc, standardBytes, load);
        } catch (e) {
            return standardBytes;
        }
    }
    /**
     * Internal implementation of the two-pass linearized emitter.
     *
     * @private
     * @param {PdfDocument} sourceDoc - The document being saved.
     * @param {Uint8Array} standardBytes - The standard serialized bytes.
     * @param {Function} load - Factory that parses bytes into a document.
     * @returns {Uint8Array} Linearized PDF bytes.
     */
    private _emitLinearized(
        sourceDoc: PdfDocument,
        standardBytes: Uint8Array,
        load?: (bytes: Uint8Array) => PdfDocument
    ): Uint8Array {
        const parsedDoc: PdfDocument = load ? load(standardBytes) : new PdfDocument(standardBytes);
        const parsedXRef: any = (parsedDoc as any)._crossReference; // eslint-disable-line
        if (parsedXRef._entries) {
            for (let i: number = 1; i < parsedXRef._entries.length; i++) {
                const entry: any = parsedXRef._entries[i]; // eslint-disable-line
                if (entry && !entry.free) {
                    const ref: _PdfReference = _PdfReference.get(i, 0);
                    const fetched: any = parsedXRef._fetch(ref, true); // eslint-disable-line
                    if (fetched && !parsedXRef._cacheMap.has(ref)) {
                        parsedXRef._cacheMap.set(ref, fetched);
                    }
                }
            }
        }
        const cacheMap: Map<_PdfReference, any> = parsedXRef._cacheMap; // eslint-disable-line
        const trailer: _PdfDictionary = parsedXRef._trailer;
        let isStream: boolean = false;
        if (sourceDoc.fileStructure && sourceDoc.fileStructure.crossReferenceType === PdfCrossReferenceType.stream) {
            isStream = true;
        } else if (sourceDoc.fileStructure && sourceDoc.fileStructure.crossReferenceType === PdfCrossReferenceType.table) {
            isStream = false;
        } else {
            isStream = parsedXRef._isCrossReferenceStream || false;
        }
        const graph: _PdfLinearizationGraph = new _PdfLinearizationGraph(cacheMap, trailer);
        graph._analyze(isStream);
        if (graph._pages.length === 0) {
            return standardBytes;
        }
        const emitter: _PdfLinearizationEmitter = new _PdfLinearizationEmitter(
            graph,
            parsedDoc,
            isStream,
            (parsedDoc as any)._version || '1.4' // eslint-disable-line
        );
        return emitter._emit();
    }
}
/**
 * Low-level two-pass emitter for Annex F structure.
 *
 * @private
 */
class _PdfLinearizationEmitter {
    /**
     * Stores the graph value.
     *
     * @private
     */
    private _graph: _PdfLinearizationGraph;
    /**
     * Stores the parsed doc value.
     *
     * @private
     */
    private _parsedDoc: PdfDocument;
    /**
     * Stores the is stream value.
     *
     * @private
     */
    private _isStream: boolean;
    /**
     * Stores the version value.
     *
     * @private
     */
    private _version: string;
    /**
     * Stores the new line value.
     *
     * @private
     */
    private _newLine: string = '\r\n';
    /**
     * Initializes the emitter.
     *
     * @private
     * @param {_PdfLinearizationGraph} graph - Analyzed object graph.
     * @param {PdfDocument} parsedDoc - Re-parsed document.
     * @param {boolean} isStream - True when cross reference streams are used.
     * @param {string} version - PDF header version.
     */
    constructor(graph: _PdfLinearizationGraph, parsedDoc: PdfDocument, isStream: boolean, version: string) {
        this._graph = graph;
        this._parsedDoc = parsedDoc;
        this._isStream = isStream;
        this._version = version;
    }
    /**
     * Performs the emit operation.
     *
     * @private
     * @returns {Uint8Array} The result.
     */
    _emit(): Uint8Array {
        const objectBytesMap: Map<number, number[]> = new Map<number, number[]>();
        const objectLengthsMap: Map<number, number> = new Map<number, number>();
        this._graph._newObjects.forEach((info: _PdfLinearizationObjectInfo, newNum: number) => {
            const buf: number[] = [];
            this._serializeObject(newNum, info.value, buf);
            objectBytesMap.set(newNum, buf);
            objectLengthsMap.set(newNum, buf.length);
        });
        const pass1Result: _PdfLinearizerAssembleResult = this._assemble(objectBytesMap, objectLengthsMap, null, 0, 0, 0, 0, 0, 0, 0);
        const hintData: { bytes: number[]; sharedOffset: number; outlineOffset: number; } =
            this._graph._buildHintStream(pass1Result.offsets, pass1Result.lengths);
        const compressedHint: number[] = this._compress(hintData.bytes);
        const hintObjBytes: number[] = this._buildHintObject(
            this._graph._hintStreamNumber,
            compressedHint,
            hintData.sharedOffset,
            hintData.outlineOffset
        );
        objectBytesMap.set(this._graph._hintStreamNumber, hintObjBytes);
        objectLengthsMap.set(this._graph._hintStreamNumber, hintObjBytes.length);
        const pass2Layout: _PdfLinearizerAssembleResult = this._assemble(
            objectBytesMap,
            objectLengthsMap,
            null,
            0, 0, 0, 0, 0, 0, 0
        );
        if (pass1Result.bytes.length + hintObjBytes.length !== pass2Layout.bytes.length) {
            throw new Error('Linearization layout is not stable: hint stream resized the file unexpectedly.');
        }
        const finalL: number = pass2Layout.bytes.length;
        const finalHOffset: number = pass2Layout.hintOffset;
        const finalHLength: number = pass2Layout.hintLength;
        const finalO: number = this._graph._renumberMap.get(this._graph._pages[0]);
        const finalE: number = pass2Layout.firstPageEndOffset;
        const finalN: number = this._graph._pages.length;
        const finalT: number = pass2Layout.mainXrefOffset + this._mainXrefHeaderLength();
        const finalOutput: _PdfLinearizerAssembleResult = this._assemble(
            objectBytesMap,
            objectLengthsMap,
            pass2Layout.offsets,
            finalL,
            finalHOffset,
            finalHLength,
            finalO,
            finalE,
            finalN,
            finalT
        );
        return new Uint8Array(finalOutput.bytes);
    }
    /**
     * Assembles all sections in order.
     *
     * @private
     * @param {Map<number, number[]>} objectBytesMap - Serialized bytes per object number.
     * @param {Map<number, number>} objectLengthsMap - Serialized lengths per object number.
     * @param {Map<number, number> | null} knownOffsets - Offsets from a previous pass, if any.
     * @param {number} valL - File length (/L).
     * @param {number} valHOffset - Hint stream offset (/H).
     * @param {number} valHLength - Hint stream length (/H).
     * @param {number} valO - First page object number (/O).
     * @param {number} valE - End of first page offset (/E).
     * @param {number} valN - Page count (/N).
     * @param {number} valT - Main xref offset (/T).
     * @returns {_PdfLinearizerAssembleResult} Assembled bytes and layout.
     */
    private _assemble(
        objectBytesMap: Map<number, number[]>,
        objectLengthsMap: Map<number, number>,
        knownOffsets: Map<number, number> | null,
        valL: number,
        valHOffset: number,
        valHLength: number,
        valO: number,
        valE: number,
        valN: number,
        valT: number
    ): _PdfLinearizerAssembleResult {
        const buffer: number[] = [];
        const offsets: Map<number, number> = new Map<number, number>();
        const lengths: Map<number, number> = new Map<number, number>();
        this._writeHeader(buffer);
        const linDictOffset: number = buffer.length;
        offsets.set(this._graph._linDictNumber, linDictOffset);
        this._writeLinDict(
            buffer,
            this._graph._linDictNumber,
            valL,
            valHOffset,
            valHLength,
            valO,
            valE,
            valN,
            valT
        );
        lengths.set(this._graph._linDictNumber, buffer.length - linDictOffset);
        const firstPageXrefOffset: number = buffer.length;
        if (!this._isStream) {
            this._writeFirstPageXrefTable(buffer, knownOffsets, valT - this._mainXrefHeaderLength());
        } else {
            offsets.set(this._graph._firstXRefStreamNumber, buffer.length);
            this._writeFirstPageXrefStream(buffer, knownOffsets, valT);
            lengths.set(this._graph._firstXRefStreamNumber, buffer.length - offsets.get(this._graph._firstXRefStreamNumber));
        }
        this._graph._newObjects.forEach((info: _PdfLinearizationObjectInfo, newNum: number) => {
            if (info.part === _PdfLinearizationPart.openDocument) {
                offsets.set(newNum, buffer.length);
                const bytes: number[] = objectBytesMap.get(newNum);
                this._appendBytes(buffer, bytes);
                lengths.set(newNum, bytes.length);
            }
        });
        const hintOffset: number = buffer.length;
        offsets.set(this._graph._hintStreamNumber, hintOffset);
        const hintBytes: number[] = objectBytesMap.get(this._graph._hintStreamNumber) || [];
        this._appendBytes(buffer, hintBytes);
        const hintLength: number = buffer.length - hintOffset;
        lengths.set(this._graph._hintStreamNumber, hintLength);
        this._graph._newObjects.forEach((info: _PdfLinearizationObjectInfo, newNum: number) => {
            if (info.part === _PdfLinearizationPart.firstPage) {
                offsets.set(newNum, buffer.length);
                const bytes: number[] = objectBytesMap.get(newNum);
                this._appendBytes(buffer, bytes);
                lengths.set(newNum, bytes.length);
            }
        });
        const firstPageEndOffset: number = buffer.length;
        this._graph._newObjects.forEach((info: _PdfLinearizationObjectInfo, newNum: number) => {
            if (info.part === _PdfLinearizationPart.otherPagePrivate) {
                offsets.set(newNum, buffer.length);
                const bytes: number[] = objectBytesMap.get(newNum);
                this._appendBytes(buffer, bytes);
                lengths.set(newNum, bytes.length);
            }
        });
        this._graph._newObjects.forEach((info: _PdfLinearizationObjectInfo, newNum: number) => {
            if (info.part === _PdfLinearizationPart.otherPageShared) {
                offsets.set(newNum, buffer.length);
                const bytes: number[] = objectBytesMap.get(newNum);
                this._appendBytes(buffer, bytes);
                lengths.set(newNum, bytes.length);
            }
        });
        this._graph._newObjects.forEach((info: _PdfLinearizationObjectInfo, newNum: number) => {
            if (info.part === _PdfLinearizationPart.other) {
                offsets.set(newNum, buffer.length);
                const bytes: number[] = objectBytesMap.get(newNum);
                this._appendBytes(buffer, bytes);
                lengths.set(newNum, bytes.length);
            }
        });
        const mainXrefOffset: number = buffer.length;
        if (!this._isStream) {
            this._writeMainXrefTable(buffer, knownOffsets, firstPageXrefOffset);
        } else {
            offsets.set(this._graph._mainXRefStreamNumber, buffer.length);
            this._writeMainXrefStream(buffer, knownOffsets, firstPageXrefOffset);
            lengths.set(this._graph._mainXRefStreamNumber, buffer.length - offsets.get(this._graph._mainXRefStreamNumber));
        }
        return {
            bytes: buffer,
            offsets: offsets,
            lengths: lengths,
            hintOffset: hintOffset,
            hintLength: hintLength,
            mainXrefOffset: mainXrefOffset,
            firstPageEndOffset: firstPageEndOffset
        };
    }
    /**
     * Performs the main xref header length operation.
     *
     * @private
     * @returns {number} The result.
     */
    private _mainXrefHeaderLength(): number {
        return this._isStream ? 0 : `xref${this._newLine}0 ${this._graph._secondHalfEnd + 1}${this._newLine}`.length;
    }
    /**
     * Performs the write header operation.
     *
     * @private
     * @param {number[]} buffer - The buffer.
     * @returns {void} Nothing.
     */
    private _writeHeader(buffer: number[]): void {
        this._writeString(`%PDF-${this._version}${this._newLine}`, buffer);
        buffer.push(0x25, 0x83, 0x92, 0xfa, 0xfe);
        this._writeString(this._newLine, buffer);
    }
    /**
     * Performs the write lin dict operation.
     *
     * @private
     * @param {number[]} buffer - The buffer.
     * @param {number} objNum - The obj num.
     * @param {number} l - The l.
     * @param {number} hOffset - The h offset.
     * @param {number} hLength - The h length.
     * @param {number} o - The o.
     * @param {number} e - The e.
     * @param {number} n - The n.
     * @param {number} t - The t.
     * @returns {void} Nothing.
     */
    private _writeLinDict(
        buffer: number[],
        objNum: number,
        l: number,
        hOffset: number,
        hLength: number,
        o: number,
        e: number,
        n: number,
        t: number
    ): void {
        const pad12: (v: number) => string = (v: number): string => this._pad(v.toString(), 12);
        const pad10: (v: number) => string = (v: number): string => this._pad(v.toString(), 10);
        const pad8: (v: number) => string = (v: number): string => this._pad(v.toString(), 8);
        const text: string =
            `${objNum} 0 obj${this._newLine}<<${this._newLine}` +
            `/Linearized 1.0${this._newLine}` +
            `/L ${pad12(l)}${this._newLine}` +
            `/H [ ${pad10(hOffset)} ${pad10(hLength)} ]${this._newLine}` +
            `/O ${pad8(o)}${this._newLine}` +
            `/E ${pad10(e)}${this._newLine}` +
            `/N ${pad8(n)}${this._newLine}` +
            `/T ${pad10(t)}${this._newLine}` +
            `>>${this._newLine}endobj${this._newLine}`;
        this._writeString(text, buffer);
    }
    /**
     * Performs the write first page xref table operation.
     *
     * @private
     * @param {number[]} buffer - The buffer.
     * @param {Map<number, number> | null} knownOffsets - The known offsets.
     * @param {number} mainXrefOffset - The main xref offset.
     * @returns {void} Nothing.
     */
    private _writeFirstPageXrefTable(buffer: number[], knownOffsets: Map<number, number> | null, mainXrefOffset: number): void {
        const firstHalfStart: number = this._graph._secondHalfEnd + 1;
        const firstHalfCount: number = this._graph._totalObjects - firstHalfStart;
        let tableText: string = `xref${this._newLine}${firstHalfStart} ${firstHalfCount}${this._newLine}`;
        for (let i: number = firstHalfStart; i < this._graph._totalObjects; i++) {
            const off: number = knownOffsets ? knownOffsets.get(i) : 0;
            tableText += `${this._pad(off.toString(), 10)} 00000 n${this._newLine}`;
        }
        const newCatNum: number = this._graph._renumberMap.get(this._graph._catalogSourceNumber);
        const pad10T: string = this._pad(mainXrefOffset.toString(), 10);
        tableText += `trailer${this._newLine}<<${this._newLine}` +
            `/Size ${this._graph._totalObjects}${this._newLine}` +
            `/Prev ${pad10T}${this._newLine}` +
            `/Root ${newCatNum} 0 R${this._newLine}`;
        const infoRef: any = this._graph._trailer.getRaw('Info'); // eslint-disable-line
        if (infoRef instanceof _PdfReference && this._graph._renumberMap.has(infoRef.objectNumber)) {
            tableText += `/Info ${this._graph._renumberMap.get(infoRef.objectNumber)} 0 R${this._newLine}`;
        }
        const idVal: any = this._graph._trailer.getRaw('ID'); // eslint-disable-line
        if (Array.isArray(idVal)) {
            tableText += `/ID [ ${this._formatArrayItems(idVal)} ]${this._newLine}`;
        }
        tableText += `>>${this._newLine}startxref${this._newLine}0${this._newLine}%%EOF${this._newLine}`;
        this._writeString(tableText, buffer);
    }
    /**
     * Performs the write main xref table operation.
     *
     * @private
     * @param {number[]} buffer - The buffer.
     * @param {Map<number, number> | null} knownOffsets - The known offsets.
     * @param {number} firstPageXrefOffset - The first page xref offset.
     * @returns {void} Nothing.
     */
    private _writeMainXrefTable(buffer: number[], knownOffsets: Map<number, number> | null, firstPageXrefOffset: number): void {
        const count: number = this._graph._secondHalfEnd + 1;
        let tableText: string = `xref${this._newLine}0 ${count}${this._newLine}`;
        tableText += `0000000000 65535 f${this._newLine}`;
        for (let i: number = 1; i <= this._graph._secondHalfEnd; i++) {
            const off: number = knownOffsets ? knownOffsets.get(i) : 0;
            tableText += `${this._pad(off.toString(), 10)} 00000 n${this._newLine}`;
        }
        const newCatNum: number = this._graph._renumberMap.get(this._graph._catalogSourceNumber);
        tableText += `trailer${this._newLine}<<${this._newLine}` +
            `/Size ${this._graph._totalObjects}${this._newLine}` +
            `/Root ${newCatNum} 0 R${this._newLine}`;
        const infoRef: any = this._graph._trailer.getRaw('Info'); // eslint-disable-line
        if (infoRef instanceof _PdfReference && this._graph._renumberMap.has(infoRef.objectNumber)) {
            tableText += `/Info ${this._graph._renumberMap.get(infoRef.objectNumber)} 0 R${this._newLine}`;
        }
        const idVal: any = this._graph._trailer.getRaw('ID'); // eslint-disable-line
        if (Array.isArray(idVal)) {
            tableText += `/ID [ ${this._formatArrayItems(idVal)} ]${this._newLine}`;
        }
        tableText += `>>${this._newLine}startxref${this._newLine}${firstPageXrefOffset}${this._newLine}%%EOF${this._newLine}`;
        this._writeString(tableText, buffer);
    }
    /**
     * Performs the write first page xref stream operation.
     *
     * @private
     * @param {number[]} buffer - The buffer.
     * @param {Map<number, number> | null} knownOffsets - The known offsets.
     * @param {number} mainXrefOffset - The main xref offset.
     * @returns {void} Nothing.
     */
    private _writeFirstPageXrefStream(buffer: number[], knownOffsets: Map<number, number> | null, mainXrefOffset: number): void {
        const firstHalfStart: number = this._graph._secondHalfEnd + 1;
        const firstHalfCount: number = this._graph._totalObjects - firstHalfStart;
        const data: number[] = [];
        for (let i: number = firstHalfStart; i < this._graph._totalObjects; i++) {
            const off: number = knownOffsets ? knownOffsets.get(i) : 0;
            data.push(1);
            this._writeBigEndian32(off, data);
            data.push(0, 0);
        }
        const newCatNum: number = this._graph._renumberMap.get(this._graph._catalogSourceNumber);
        const dictText: string =
            `${this._graph._firstXRefStreamNumber} 0 obj${this._newLine}<<${this._newLine}` +
            `/Type /XRef${this._newLine}` +
            `/Size ${this._graph._totalObjects}${this._newLine}` +
            `/Index [ ${firstHalfStart} ${firstHalfCount} ]${this._newLine}` +
            `/W [ 1 4 2 ]${this._newLine}` +
            `/Prev ${this._pad(mainXrefOffset.toString(), 10)}${this._newLine}` +
            `/Root ${newCatNum} 0 R${this._newLine}` +
            `/Length ${data.length}${this._newLine}` +
            `>>${this._newLine}stream${this._newLine}`;
        this._writeString(dictText, buffer);
        this._appendBytes(buffer, data);
        this._writeString(`${this._newLine}endstream${this._newLine}endobj${this._newLine}`, buffer);
        this._writeString(`startxref${this._newLine}0${this._newLine}%%EOF${this._newLine}`, buffer);
    }
    /**
     * Performs the write main xref stream operation.
     *
     * @private
     * @param {number[]} buffer - The buffer.
     * @param {Map<number, number> | null} knownOffsets - The known offsets.
     * @param {number} firstPageXrefOffset - The first page xref offset.
     * @returns {void} Nothing.
     */
    private _writeMainXrefStream(buffer: number[], knownOffsets: Map<number, number> | null, firstPageXrefOffset: number): void {
        const count: number = this._graph._secondHalfEnd + 1;
        const data: number[] = [];
        data.push(0);
        this._writeBigEndian32(0, data);
        data.push(0xff, 0xff);
        for (let i: number = 1; i <= this._graph._secondHalfEnd; i++) {
            const off: number = knownOffsets ? knownOffsets.get(i) : 0;
            data.push(1);
            this._writeBigEndian32(off, data);
            data.push(0, 0);
        }
        const newCatNum: number = this._graph._renumberMap.get(this._graph._catalogSourceNumber);
        const dictText: string =
            `${this._graph._mainXRefStreamNumber} 0 obj${this._newLine}<<${this._newLine}` +
            `/Type /XRef${this._newLine}` +
            `/Size ${this._graph._totalObjects}${this._newLine}` +
            `/Index [ 0 ${count} ]${this._newLine}` +
            `/W [ 1 4 2 ]${this._newLine}` +
            `/Root ${newCatNum} 0 R${this._newLine}` +
            `/Length ${data.length}${this._newLine}` +
            `>>${this._newLine}stream${this._newLine}`;
        this._writeString(dictText, buffer);
        this._appendBytes(buffer, data);
        this._writeString(`${this._newLine}endstream${this._newLine}endobj${this._newLine}`, buffer);
        this._writeString(`startxref${this._newLine}${firstPageXrefOffset}${this._newLine}%%EOF${this._newLine}`, buffer);
    }
    /**
     * Performs the build hint object operation.
     *
     * @private
     * @param {number} objNum - The obj num.
     * @param {number[]} compressedBytes - The compressed bytes.
     * @param {number} sharedOffset - The shared offset.
     * @param {number} outlineOffset - The outline offset.
     * @returns {number[]} The result.
     */
    private _buildHintObject(objNum: number, compressedBytes: number[], sharedOffset: number, outlineOffset: number): number[] {
        const buffer: number[] = [];
        let dict: string =
            `${objNum} 0 obj${this._newLine}<<${this._newLine}` +
            `/Filter /FlateDecode${this._newLine}` +
            `/S ${sharedOffset}${this._newLine}`;
        if (outlineOffset > 0) {
            dict += `/O ${outlineOffset}${this._newLine}`;
        }
        dict += `/Length ${compressedBytes.length}${this._newLine}>>${this._newLine}stream${this._newLine}`;
        this._writeString(dict, buffer);
        this._appendBytes(buffer, compressedBytes);
        this._writeString(`${this._newLine}endstream${this._newLine}endobj${this._newLine}`, buffer);
        return buffer;
    }
    /**
     * Performs the compress operation.
     *
     * @private
     * @param {number[]} raw - The raw.
     * @returns {number[]} The result.
     */
    private _compress(raw: number[]): number[] {
        const sw: CompressedStreamWriter = new CompressedStreamWriter();
        sw.write(new Uint8Array(raw), 0, raw.length);
        sw.close();
        const str: string = sw.getCompressedString;
        const res: number[] = [];
        for (let i: number = 0; i < str.length; i++) {
            res.push(str.charCodeAt(i) & 0xff);
        }
        return res;
    }
    /**
     * Performs the serialize object operation.
     *
     * @private
     * @param {number} newNum - The new num.
     * @param {any} val - The val.
     * @param {number[]} buffer - The buffer.
     * @returns {void} Nothing.
     */
    private _serializeObject(newNum: number, val: any, buffer: number[]): void { // eslint-disable-line
        this._writeString(`${newNum} 0 obj${this._newLine}`, buffer);
        if (val instanceof _PdfBaseStream) {
            this._serializeStream(val, buffer);
        } else if (val instanceof _PdfDictionary) {
            this._serializeDictionary(val, buffer);
            this._writeString(this._newLine, buffer);
        } else {
            this._serializeValue(val, buffer);
            this._writeString(this._newLine, buffer);
        }
        this._writeString(`endobj${this._newLine}`, buffer);
    }
    /**
     * Performs the serialize dictionary operation.
     *
     * @private
     * @param {_PdfDictionary} dict - The dict.
     * @param {number[]} buffer - The buffer.
     * @returns {void} Nothing.
     */
    private _serializeDictionary(dict: _PdfDictionary, buffer: number[]): void {
        this._writeString(`<<${this._newLine}`, buffer);
        dict.forEach((key: string, value: any) => { // eslint-disable-line
            this._writeString(`/${_escapePdfName(key)} `, buffer);
            this._serializeValue(value, buffer);
            this._writeString(this._newLine, buffer);
        });
        this._writeString('>>', buffer);
    }
    /**
     * Performs the serialize stream operation.
     *
     * @private
     * @param {_PdfBaseStream} stream - The stream.
     * @param {number[]} buffer - The buffer.
     * @returns {void} Nothing.
     */
    private _serializeStream(stream: _PdfBaseStream, buffer: number[]): void {
        const streamBytes: number[] = Array.prototype.slice.call(stream.getBytes());
        const dict: _PdfDictionary = stream.dictionary;
        dict.update('Length', streamBytes.length);
        this._serializeDictionary(dict, buffer);
        this._writeString(`${this._newLine}stream${this._newLine}`, buffer);
        this._appendBytes(buffer, streamBytes);
        this._writeString(`${this._newLine}endstream${this._newLine}`, buffer);
    }
    /**
     * Performs the serialize value operation.
     *
     * @private
     * @param {any} val - The val.
     * @param {number[]} buffer - The buffer.
     * @returns {void} Nothing.
     */
    private _serializeValue(val: any, buffer: number[]): void { // eslint-disable-line
        if (val === undefined || val === null) {
            this._writeString('null', buffer);
        } else if (val instanceof _PdfReference) {
            const renumbered: number = this._graph._renumberMap.get(val.objectNumber) || val.objectNumber;
            this._writeString(`${renumbered} 0 R`, buffer);
        } else if (val instanceof _PdfName) {
            this._writeString(`/${_escapePdfName(val.name)}`, buffer);
        } else if (val instanceof _PdfDictionary) {
            this._serializeDictionary(val, buffer);
        } else if (Array.isArray(val)) {
            this._writeString('[ ', buffer);
            val.forEach((item: any, i: number) => { // eslint-disable-line
                this._serializeValue(item, buffer);
                if (i < val.length - 1) {
                    this._writeString(' ', buffer);
                }
            });
            this._writeString(' ]', buffer);
        } else if (typeof val === 'number') {
            this._writeString(val.toString(), buffer);
        } else if (typeof val === 'boolean') {
            this._writeString(val ? 'true' : 'false', buffer);
        } else if (typeof val === 'string') {
            if (_hasUnicodeCharacters(val)) {
                const bytes: Uint8Array = _stringToBytes(val) as Uint8Array;
                this._writeString(`<${_byteArrayToHexString(bytes)}>`, buffer);
            } else {
                this._writeString(`(${this._escapeLiteralString(val)})`, buffer);
            }
        }
    }
    /**
     * Escapes a string for use as a PDF literal string (ISO 32000 7.3.4.2).
     *
     * @private
     * @param {string} value - The raw string.
     * @returns {string} The escaped string without the enclosing parentheses.
     */
    private _escapeLiteralString(value: string): string {
        return value.replace(/[\\()\r\n]/g, (c: string): string => {
            if (c === '\r') {
                return '\\r';
            }
            if (c === '\n') {
                return '\\n';
            }
            return '\\' + c;
        });
    }
    /**
     * Performs the format array items operation.
     *
     * @private
     * @param {any[]} arr - The arr.
     * @returns {string} The result.
     */
    private _formatArrayItems(arr: any[]): string { // eslint-disable-line
        return arr.map((item: any) => { // eslint-disable-line
            if (typeof item === 'string') {
                return `<${item}>`;
            }
            return item.toString();
        }).join(' ');
    }
    /**
     * Performs the write string operation.
     *
     * @private
     * @param {string} str - The str.
     * @param {number[]} buffer - The buffer.
     * @returns {void} Nothing.
     */
    private _writeString(str: string, buffer: number[]): void {
        for (let i: number = 0; i < str.length; i++) {
            buffer.push(str.charCodeAt(i) & 0xff);
        }
    }
    /**
     * Performs the append bytes operation.
     *
     * @private
     * @param {number[]} dest - The dest.
     * @param {number[]} src - The src.
     * @returns {void} Nothing.
     */
    private _appendBytes(dest: number[], src: number[]): void {
        src.forEach((byte: number) => dest.push(byte));
    }
    /**
     * Performs the pad operation.
     *
     * @private
     * @param {string} val - The val.
     * @param {number} len - The len.
     * @returns {string} The result.
     */
    private _pad(val: string, len: number): string {
        while (val.length < len) {
            val = '0' + val;
        }
        return val;
    }
    private _writeBigEndian32(val: number, buffer: number[]): void {
        buffer.push((val >>> 24) & 0xff);
        buffer.push((val >>> 16) & 0xff);
        buffer.push((val >>> 8) & 0xff);
        buffer.push(val & 0xff);
    }
}
