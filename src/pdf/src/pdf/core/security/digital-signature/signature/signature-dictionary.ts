import { CryptographicStandard, DigestAlgorithm } from '../../../enumerator';
import { _PdfCrossReference } from '../../../pdf-cross-reference';
import { PdfDocument } from '../../../pdf-document';
import { _PdfDictionary, _PdfName, _PdfReference } from '../../../pdf-primitives';
import { _PdfCertificate } from '../pdf-certificate';
import { _PdfKeyEntry, _PdfPublicKeyCryptographyCertificate } from '../pdf-cryptography-certificate';
import { _PdfX509Certificate, _PdfX509Certificates } from '../x509/x509-certificate';
import { _PdfX509CertificateParser } from '../x509/x509-certificate-parser';
import { PdfSignature } from './pdf-signature';
import { _PdfSignaturePrivateKey } from './signature-privatekey';
import { _PdfCryptographicMessageSyntaxSigner } from './cryptographic-signer';
import { _bytesEqual, _bytesToHex, _bytesToString, _padStart} from '../../../utils';
import { _PdfUniqueEncodingElement } from '../asn1/unique-encoding-element';
import { _PdfOcspHelper } from '../ocsp/ocsp-response-utils';
import { _PdfRevocationResponseBytes } from '../ocsp/ocsp-response';
import { _PdfRevocationResponse } from '../ocsp/ocsp-response-model';
import { _PdfX509CertificateStructure } from '../x509/x509-certificate-structure';
/**
 * Helper class that builds and manages the PDF signature dictionary.
 *
 * @private
 */
export class _PdfSignatureDictionary {
    /**
     * @private
     */
    _dictionary: _PdfDictionary = new _PdfDictionary();
    private _document: PdfDocument;
    private _signature: PdfSignature;
    private _transParam: string = 'TransformParams';
    private _signaturePermissionsDictionary: string = 'DocMDP';
    private _cryptographicFilterType: string = 'adbe.pkcs7.detached';
    private _advanceFilterType: string = 'ETSI.CAdES.detached';
    private _requestForCommentsFilterType: string = 'ETSI.RFC3161';
    /**
     * The byte position marking the end of the first signed range.
     *
     * @private
     * @type {number}
     */
    _firstRangeLength: number;
    /**
     * The starting index of the second range within the file buffer.
     *
     * @private
     * @type {number}
     */
    _secondRangeIndex: number;
    /**
     * Byte position where the ByteRange array begins in the written PDF.
     *
     * @private
     * @type {number}
     */
    _startPositionByteRange: number;
    /**
     * Estimated buffer size used for padding signatures.
     */
    private _estimatedSize: number = 8192;
    /**
     * Certificate helper parsed from the signature contents or provided externally.
     *
     * @private
     * @type {_PdfCertificate}
     */
    _certificate: _PdfCertificate;
    /**
     * Cross-reference table writer used to emit bytes into the PDF stream.
     *
     */
    private _crossReference: _PdfCrossReference;
    /**
     * Internal CMS/PKCS#7 signer/parser used to build signed data structures.
     *
     * @private
     * @type {_PdfCryptographicMessageSyntaxSigner}
     */
    _cmsSigner: _PdfCryptographicMessageSyntaxSigner;
    public constructor(dictionary: _PdfDictionary, signature: PdfSignature)
    public constructor(document: PdfDocument, signature: PdfSignature)
    public constructor(arg1?: PdfDocument | _PdfDictionary, arg2?: PdfSignature) {
        if (!arg1) {
            throw new Error('A valid argument must be provided.');
        }
        if (!arg2) {
            throw new Error('Argument signature is null or undefined.');
        }
        if (arg1 instanceof PdfDocument) {
            this._document = arg1;
            this._crossReference = arg1._crossReference;
        } else {
            this._dictionary = arg1;
        }
        this._signature = arg2;
        this._certificate = arg2._certificate;
    }
    /**
     * Parse a PDF 'Contents' value into raw bytes.
     *
     * @private
     * @param {any} contents - The raw contents value from the PDF dictionary.
     * @returns {Uint8Array} The decoded byte array or undefined.
     */
    _parsePdfContents(contents: any): Uint8Array { // eslint-disable-line
        let result: Uint8Array;
        if (contents instanceof Uint8Array) {
            return contents;
        } else if (typeof contents === 'string') {
            const trimmed: string = contents.trim();
            const isHexFormat: boolean = trimmed.startsWith('<') && trimmed.endsWith('>');
            if (isHexFormat) {
                let hex: string = trimmed.slice(1, -1).replace(/[^0-9a-fA-F]/g, '');
                if (hex.length % 2 !== 0) {
                    hex += '0';
                }
                result = new Uint8Array(hex.length / 2);
                for (let i: number = 0; i < hex.length; i += 2) {
                    result[i / 2] = parseInt(hex.slice(i, i + 2), 16);
                }
                return result;
            }
            result = new Uint8Array(trimmed.length);
            for (let i: number = 0; i < trimmed.length; i++) {
                result[<number>i] = trimmed.charCodeAt(i) & 0xff;
            }
            return result;
        }
        return result;
    }
    /**
     * Determine the digest algorithm used by the embedded CMS signer.
     *
     * @private
     * @returns {DigestAlgorithm} The digest algorithm identified from the CMS signature
     */
    _parseDigestAlgorithm(): DigestAlgorithm {
        let digest: DigestAlgorithm;
        if (this._dictionary.has('Contents')) {
            const contents: string = this._dictionary.get('Contents');
            const bytes: Uint8Array = this._parsePdfContents(contents);
            const isDeferredSigning: boolean = bytes && bytes.length > 0 && bytes.every((byte: number): boolean => byte === 0);
            if (bytes && bytes.length > 0 && !isDeferredSigning) {
                const subFilter: _PdfName = this._dictionary.get('SubFilter');
                this._cmsSigner = new _PdfCryptographicMessageSyntaxSigner(bytes, subFilter ? subFilter.name : '');
                let signingCertificate: _PdfX509Certificate = this._cmsSigner._getSignatureCertificate();
                if (!signingCertificate) {
                    const parser: _PdfX509CertificateParser = new _PdfX509CertificateParser();
                    signingCertificate = parser._readCertificate(bytes, true);
                }
                if (signingCertificate) {
                    this._certificate = new _PdfCertificate(signingCertificate);
                    if (this._cmsSigner._certificates &&
                        this._cmsSigner._certificates.length > 0) {
                        this._certificate._chains = this._cmsSigner._certificates.slice();
                    }
                }
                if (this._cmsSigner._hasTimeStamp && this._cmsSigner._timeStampTokenBytes &&
                    this._cmsSigner._timeStampTokenBytes.length > 0) {
                    this._signature._hasTimeStamp = this._cmsSigner._hasTimeStamp;
                    this._signature._timeStampTokenBytes = this._cmsSigner._timeStampTokenBytes;
                    this._signature._isTimestampOnly = this._cmsSigner._isTimestampOnly;
                }
            }
        }
        if (this._cmsSigner) {
            const messageDigest: string =
                this._cmsSigner._getHashAlgorithm();
            switch (messageDigest) {
            case 'SHA512':
                digest = DigestAlgorithm.sha512;
                break;
            case 'SHA384':
                digest = DigestAlgorithm.sha384;
                break;
            case 'SHA1':
                digest = DigestAlgorithm.sha1;
                break;
            case 'RIPEMD160':
                digest = DigestAlgorithm.ripemd160;
                break;
            default:
                digest = DigestAlgorithm.sha256;
                break;
            }
        }
        return digest;
    }
    /**
     * Read a direct string value from the signature dictionary by key.
     *
     * @private
     * @param {string} key - The dictionary key to read.
     * @returns {string} The stored string value, or undefined.
     */
    _parseDirect(key: string): string {
        let value: string;
        if (this._dictionary.has(key)) {
            value = this._dictionary.get(key);
        }
        return value;
    }
    /**
     * Parse the signing date ('M' entry) from the signature dictionary.
     *
     * @private
     * @returns {Date} The parsed signing date, or undefined.
     */
    _parseSignedDate(): Date {
        let signedDate: Date;
        if (this._dictionary.has('M')) {
            const dateEntry: string = this._dictionary.get('M');
            signedDate = this._parsePdfDate(dateEntry);
        }
        return signedDate;
    }
    /**
     * Convert a PDF date string (e.g. "D:YYYYMMDDHHmmSSOHH'mm'") into a Date object.
     *
     * @private
     * @param {string} v - The PDF date string to parse.
     * @returns {Date} The parsed Date or undefined if parsing failed.
     */
    _parsePdfDate(v: string): Date {
        if (typeof v !== 'string' || v.length === 0) {
            return undefined;
        }
        let s: string = v.trim();
        if (s.startsWith('D:')) {
            s = s.slice(2);
        }
        const year: number = Number(s.slice(0, 4));
        const month: number = Number(s.slice(4, 6) || '01');
        const day: number = Number(s.slice(6, 8) || '01');
        const hour: number = Number(s.slice(8, 10) || '00');
        const minute: number = Number(s.slice(10, 12) || '00');
        const second: number = Number(s.slice(12, 14) || '00');
        let offsetMinutes: number = 0;
        const tzStart: number = 14;
        if (s.length > tzStart) {
            const tzRaw: string = s.slice(tzStart).replace(/'/g, '');
            if (tzRaw.toUpperCase() !== 'Z') {
                const sign: number = tzRaw.startsWith('-') ? -1 : 1;
                const hh: number = Number(tzRaw.slice(1, 3));
                const mm: number = tzRaw.length >= 5 ? Number(tzRaw.slice(3, 5)) : 0;
                offsetMinutes = sign * (hh * 60 + mm);
            }
        }
        const millisLocal: number = Date.UTC(year, month - 1, day, hour, minute, second);
        const time: number = millisLocal - offsetMinutes * 60_000;
        const dt: Date = new Date(time);
        return isNaN(dt.getTime()) ? undefined : dt;
    }
    /**
     * Save the internal dictionary and signature-related entries into the buffer.
     *
     * @private
     * @param {number[]} buffer - The output byte buffer to write into.
     * @returns {void} nothing.
     */
    _dictionarySave(buffer: number[]): void {
        if (!this._dictionary || buffer.length <= 0) {
            throw new Error('dictionary or writer is null.');
        }
        if (this._signature) {
            this._addRequiredItems();
            this._addOptionalItems();
        }
        this._addContents(buffer);
        this._addRange(buffer);
        if (this._signature && this._signature._certify) {
            this._addDigest(buffer);
        }
    }
    /**
     * Add digest-related reference entries when the signature is a certifying signature.
     *
     * @private
     * @param {number[]} buffer - The output buffer to append to.
     * @returns {void} nothing.
     */
    _addDigest(buffer: number[]): void {
        if (this._signature && this._signature._certify && this._allowMessageDigestProcessing()) {
            const writer: _PdfCrossReference = this._document._crossReference;
            writer._writeString(`/Reference[<</TransformParams<<\r\n/V /1.2\r\n/P ${this._signature._documentPermissions}\r\n /Type /TransformParams\r\n>>\r\n/TransformMethod/DocMDP/Type/SigRef/DigestValue`, buffer);
            let offset: number = buffer.length + writer._currentLength;
            writer._writeString('<', buffer);
            for (let i: number = 0; i < 32; i++) {
                writer._writeString('0', buffer);
            }
            const reference: string = this._document._catalog._catalogDictionary.objId.toString();
            writer._writeString('>/DigestLocation[' + offset + ' 34]/DigestMethod/MD5/Data '+ reference + ' R>><</TransformParams<<\r\n/V /1.2\r\n/Fields [(Signature)]\r\n/Type /TransformParams\r\n/Action /Include\r\n>>\r\n/TransformMethod/FieldMDP/Type/SigRef/DigestValue', buffer); // eslint-disable-line
            offset = buffer.length + writer._currentLength;
            writer._writeString('<', buffer);
            for (let i: number = 0; i < 32; i++) {
                writer._writeString('0', buffer);
            }
            writer._writeString('>/DigestLocation[' + offset + ' 34]/DigestMethod/MD5/Data ' + reference + ' R>>]\r\n', buffer);
        }
    }
    /**
     * Add required signature dictionary entries (Type, Filter, SubFilter, Date, etc.).
     *
     * @private
     * @returns {void} nothing.
     */
    _addRequiredItems(): void {
        if (this._signature && this._signature._certify && this._allowMessageDigestProcessing()) {
            this._addReference();
        }
        this._addType();
        this._addDate();
        this._addFilter();
        this._addSubFilter();
    }
    /**
     * Determine whether message-digest processing is allowed for this signature.
     *
     * @private
     * @returns {boolean} True when message-digest processing is permitted.
     */
    _allowMessageDigestProcessing(): boolean {
        const dictionary: _PdfDictionary = this._document._catalog._catalogDictionary.get('Perms');
        if (typeof dictionary !== 'undefined' && dictionary !== null) {
            const docMDP: any = dictionary.get('DocMDP'); // eslint-disable-line
            if (docMDP instanceof _PdfReference) {
                const docMDPDictionary: _PdfDictionary = this._document._crossReference._fetch(docMDP);
                const signatureDictionary: _PdfDictionary = this._dictionary;
                if (signatureDictionary.has('Reference') || docMDPDictionary.has('Reference')) {
                    return false;
                }
            } else if (docMDP instanceof _PdfDictionary) {
                if (docMDP.objId !== this._dictionary.objId) {
                    return false;
                }
            }
        }
        return true;
    }
    /**
     * Add optional entries such as Reason, Location, ContactInfo and Name/Prop_Build.
     *
     * @private
     * @returns {void} nothing.
     */
    _addOptionalItems(): void {
        if (this._signature) {
            if (this._signature._reason) {
                this._dictionary.update('Reason', this._signature._reason);
            }
            if (this._signature._locationInfo) {
                this._dictionary.update('Location', this._signature._locationInfo);
            }
            if (this._signature._contactInfo) {
                this._dictionary.update('ContactInfo', this._signature._contactInfo);
            }
            if (this._signature._signedName) {
                this._dictionary.update('Name', this._signature._signedName);
                const tempDictionary: _PdfDictionary = new _PdfDictionary();
                const appDictionary: _PdfDictionary = new _PdfDictionary();
                tempDictionary.update('Name', this._signature._signedName);
                let ref: _PdfReference = this._document._crossReference._getNextReference();
                this._document._crossReference._cacheMap.set(ref, tempDictionary);
                appDictionary.update('App', ref);
                ref = this._document._crossReference._getNextReference();
                this._document._crossReference._cacheMap.set(ref, appDictionary);
                this._dictionary.update('Prop_Build', ref);
            }
        }
    }
    /**
     * Build the /Reference structure used for DocMDP-style permissions.
     *
     * @private
     * @returns {void} nothing.
     */
    _addReference(): void {
        const trans: _PdfDictionary = new _PdfDictionary();
        const reference: _PdfDictionary = new _PdfDictionary();
        const array: any = []; // eslint-disable-line
        trans.update('V', _PdfName.get('1.2'));
        trans.update('P', this._signature._documentPermissions);
        trans.update('Type', _PdfName.get(this._transParam));
        reference.update('TransformMethod', _PdfName.get(this._signaturePermissionsDictionary));
        reference.update('Type', _PdfName.get('SigRef'));
        reference.update(this._transParam, trans);
        reference.update(this._transParam, trans);
        array.push(reference);
        this._dictionary.update('Reference', array);
    }
    /**
     * Add the Type entry to the dictionary, choosing DocTimeStamp for timestamps.
     *
     * @private
     * @returns {void} nothing.
     */
    _addType(): void {
        if (this._signature && this._signature._isTimestampOnly && this._signature._externalChain.length === 0) {
            this._dictionary.update('Type', new _PdfName('DocTimeStamp'));
        } else {
            this._dictionary.update('Type', new _PdfName('Sig'));
        }
    }
    /**
     * Format and add the signing date ('M' entry) to the signature dictionary.
     *
     * @private
     * @returns {void} nothing.
     */
    _addDate(): void {
        let dateTime: Date = new Date();
        if (this._signature && this._signature._signedDate) {
            dateTime = this._signature._signedDate;
        }
        const year: string = dateTime.getFullYear().toString();
        const month: string = _padStart((dateTime.getMonth() + 1).toString(), 2, '0');
        const day: string = _padStart(dateTime.getDate().toString(), 2, '0');
        const hours: string = _padStart(dateTime.getHours().toString(), 2, '0');
        const minutes: string = _padStart(dateTime.getMinutes().toString(), 2, '0');
        const seconds: string = _padStart(dateTime.getSeconds().toString(), 2, '0');
        const totalMinutesOffset: number = dateTime.getTimezoneOffset();
        const offsetHours: string = _padStart(Math.floor(Math.abs(totalMinutesOffset) / 60).toString(), 2, '0');
        const offsetMinutes: string = _padStart((Math.abs(totalMinutesOffset) % 60).toString(), 2, '0');
        const offsetSign: string = totalMinutesOffset > 0 ? '-' : '+';
        this._dictionary.update('M', `D:${year}${month}${day}${hours}${minutes}${seconds}${offsetSign}${offsetHours}'${offsetMinutes}'`);
    }
    /**
     * Add a default Filter entry for the signature dictionary.
     *
     * @private
     * @returns {void} nothing.
     */
    _addFilter(): void {
        this._dictionary.update('Filter', new _PdfName('Adobe.PPKLite'));
    }
    /**
     * Add the SubFilter entry depending on timestamp/standard selection.
     *
     * @private
     * @returns {void} nothing.
     */
    _addSubFilter(): void {
        if (this._signature && this._signature._isTimestampOnly) {
            this._dictionary.update('SubFilter', new _PdfName(this._requestForCommentsFilterType));
        } else if (this._signature && this._signature._cryptographicStandard === CryptographicStandard.cades) {
            this._dictionary.update('SubFilter', new _PdfName(this._advanceFilterType));
        } else {
            this._dictionary.update('SubFilter', new _PdfName(this._cryptographicFilterType));
        }
    }
    /**
     * Compute the combined length of pending uint8 chunks in the cross-reference.
     *
     * @private
     * @returns {number} The accumulated length of cached chunks.
     */
    _getLength(): number {
        let length: number = 0;
        if (this._crossReference._uint8Chunks.length > 0) {
            for (let i: number = 0; i < this._crossReference._uint8Chunks.length; i++) {
                const arr: Uint8Array = this._crossReference._uint8Chunks[<number>i];
                length += arr.length;
            }
        }
        return length;
    }
    /**
     * Reserve space in the PDF for the /Contents entry and record byte positions.
     *
     * @private
     * @param {number[]} buffer - The output buffer being written to.
     * @returns {void} nothing.
     */
    _addContents(buffer: number[]): void {
        const chunksLength: number = this._getLength();
        const writer: _PdfCrossReference = this._crossReference;
        writer._writeString('/Contents ', buffer);
        this._firstRangeLength = this._crossReference._currentLength + buffer.length + chunksLength;
        let length: number = this._estimatedSize * 2;
        if (this._signature && this._certificate) {
            length = this._estimatedSize;
            if (this._signature && this._signature) {
                length = this._estimatedSize + 4192;
            }
        }
        writer._writeString('<' + ' '.repeat(length * 2) + '>', buffer);
        this._secondRangeIndex = buffer.length + chunksLength + this._crossReference._currentLength;
        writer._writeString('\r\n', buffer);
    }
    /**
     * Reserve and write the /ByteRange array placeholder into the output buffer.
     *
     * @private
     * @param {number[]} buffer - The output buffer to write into.
     *  @returns {void} nothing.
     */
    _addRange(buffer: number[]): void {
        const chunksLength: number = this._getLength();
        const writer: _PdfCrossReference = this._crossReference;
        writer._writeString(`${'/'}${'ByteRange'}${' '}${'['}`, buffer);
        this._startPositionByteRange = buffer.length + this._document._crossReference._currentLength + chunksLength;
        for (let i: number = 0; i < 32; i++) {
            writer._writeString(' ', buffer);
        }
        writer._writeString(`${']'}${'\r\n'}`, buffer);
    }
    /**
     * Finalize the saved document by patching ByteRange and embedding the signature.
     *
     * @private
     * @param {Uint8Array} buffer - The complete document buffer to update.
     * @returns {void} nothing.
     */
    _documentSaved(buffer: Uint8Array): void {
        const secondRangeLength: number = buffer.length - this._secondRangeIndex;
        const byteRangeStrings: string[] = ['0 ', `${this._firstRangeLength} `,
            `${this._secondRangeIndex} `,
            secondRangeLength.toString()
        ];
        let currentPosition: number = this._saveRangeItem(buffer, byteRangeStrings[0], this._startPositionByteRange);
        currentPosition = this._saveRangeItem(buffer, byteRangeStrings[1], currentPosition);
        currentPosition = this._saveRangeItem(buffer, byteRangeStrings[2], currentPosition);
        this._saveRangeItem(buffer, byteRangeStrings[3], currentPosition);
        const buf1: Uint8Array = buffer.subarray(0, this._firstRangeLength);
        const buf2: Uint8Array = buffer.subarray(this._secondRangeIndex);
        const combined: Uint8Array = new Uint8Array(buf1.length + buf2.length);
        combined.set(buf1, 0);
        combined.set(buf2, buf1.length);
        const pkcs7Content: Uint8Array = this._getCryptographicStandardContent(combined);
        const hexEncodedSignature: string = _bytesToHex(pkcs7Content);
        const signatureStartPos: number = this._firstRangeLength;
        buffer[<number>signatureStartPos] = '<'.charCodeAt(0) & 0xff;
        for (let i: number = 0; i < hexEncodedSignature.length; i++) {
            buffer[signatureStartPos + 1 + i] = hexEncodedSignature.charCodeAt(i) & 0xff;
        }
        const signatureEndPos: number = signatureStartPos + 1 + hexEncodedSignature.length;
        const paddingLength: number = this._secondRangeIndex - signatureEndPos - 1;
        if (paddingLength > 0) {
            buffer.fill('0'.charCodeAt(0) & 0xff, signatureEndPos, signatureEndPos + paddingLength);
        }
        buffer[this._secondRangeIndex - 1] = '>'.charCodeAt(0) & 0xff;
    }
    /**
     * Build and return the PKCS#7/CAdES/CMS content bytes for the supplied data.
     *
     * @private
     * @param {Uint8Array} data - The data to be signed.
     * @returns {Uint8Array} The encoded CMS/PKCS#7 signed content.
     */
    _getCryptographicStandardContent(data: Uint8Array): Uint8Array {
        try {
            let hashAlgorithm: string = '';
            let externalSignature: _PdfSignaturePrivateKey;
            let crlBytes: Uint8Array[];
            let ocspByte: Uint8Array;
            const chain: _PdfX509Certificate[] = [];
            if (this._signature._externalSignatureCallback) {
                if (this._signature._externalChain && this._signature._externalChain.length > 0) {
                    hashAlgorithm = DigestAlgorithm[this._signature._digestAlgorithm];
                    const pks: _PdfSignaturePrivateKey = new _PdfSignaturePrivateKey(hashAlgorithm);
                    externalSignature = pks;
                    chain.push(...this._signature._externalChain);
                } else {
                    const value: {signedData: Uint8Array, timestampData?: Uint8Array} = this._signature._externalSignatureCallback(
                        data, {
                            algorithm: this._signature._digestAlgorithm,
                            cryptographicStandard: CryptographicStandard.cms}) as {signedData: Uint8Array, timestampData?: Uint8Array};
                    return value.signedData;
                }
            } else {
                let certificateAlias: string = '';
                let pk: _PdfKeyEntry;
                const keys: Map<string, any> = this._certificate._publicKeyCryptographyCertificate._keys;// eslint-disable-line
                keys.forEach((keyEntry: _PdfKeyEntry, alias: string) => {
                    const entry: _PdfKeyEntry = keyEntry;
                    if (entry.privateKey) {
                        certificateAlias = alias;
                        pk = entry;
                    }
                });
                const certificates: _PdfX509Certificates[] =
                    this._certificate._publicKeyCryptographyCertificate._getCertificateChain(certificateAlias);
                certificates.forEach((c: _PdfX509Certificates) => {
                    chain.push(c._certificate);
                });
                const digest: string = DigestAlgorithm[this._signature._digestAlgorithm];
                const pks: _PdfSignaturePrivateKey = new _PdfSignaturePrivateKey(digest, pk.privateKey);
                hashAlgorithm = digest;
                externalSignature = pks;
            }
            const pkcs7: _PdfCryptographicMessageSyntaxSigner = new _PdfCryptographicMessageSyntaxSigner(null,
                                                                                                         chain,
                                                                                                         hashAlgorithm,
                                                                                                         false);
            const hash: Uint8Array = pkcs7._getDigestAlgorithm()._digest(data, hashAlgorithm);
            const sequenceDataSet: Uint8Array = pkcs7._getSequenceDataSet(hash, ocspByte, crlBytes,
                                                                          this._signature._cryptographicStandard);
            let extSignature: Uint8Array;
            if (this._signature._externalChain && this._signature._externalChain.length > 0) {
                const value: {signedData: Uint8Array, timestampData?: Uint8Array} = this._signature._externalSignatureCallback(
                    sequenceDataSet, {algorithm: this._signature._digestAlgorithm,
                        cryptographicStandard: this._signature._cryptographicStandard}) as
                        {signedData: Uint8Array, timestampData?: Uint8Array};
                if (value && value.signedData) {
                    extSignature = value.signedData;
                }
                if (!value.signedData) {
                    return new Uint8Array(this._estimatedSize).fill(0);
                }
            } else {
                extSignature = externalSignature._sign(sequenceDataSet);
            }
            pkcs7._setSignedData(extSignature, null, externalSignature._getEncryptionAlgorithm());
            let cryptographicStandard: CryptographicStandard;
            if (this._signature && this._signature._cryptographicStandard) {
                cryptographicStandard = this._signature._cryptographicStandard;
            } else {
                cryptographicStandard = CryptographicStandard.cms;
            }
            return pkcs7._sign(
                hash,
                null,
                ocspByte,
                crlBytes,
                cryptographicStandard,
                hashAlgorithm
            );
        } catch (error) {
            return new Uint8Array(this._estimatedSize).fill(0);
        }
    }
    /**
     * Write a string representation into the provided buffer at the given start position.
     *
     * @private
     * @param {Uint8Array} buffer - The buffer to write into.
     * @param {string} str - The string to encode and save.
     * @param {number} startPosition - The offset where the string should be written.
     * @returns {number} The next write position after the saved string.
     */
    _saveRangeItem(buffer: Uint8Array, str: string, startPosition: number): number {
        const utf8Bytes: number[] = [];
        for (let i: number = 0; i < str.length; i++) {
            utf8Bytes.push(str.charCodeAt(i) & 0xff);
        }
        buffer.set(utf8Bytes, startPosition);
        return startPosition + str.length;
    }
    /**
     * Async variant of `_documentSaved` which finalizes and embeds the signature.
     *
     * @private
     * @param {Uint8Array} buffer - The document buffer to update.
     * @returns {Promise<void>} A promise that resolves when the operation completes.
     */
    async _documentSavedAsync(buffer: Uint8Array): Promise<void> {
        const secondRangeLength: number = buffer.length - this._secondRangeIndex;
        const byteRangeStrings: string[] = [
            '0 ',
            `${this._firstRangeLength} `,
            `${this._secondRangeIndex} `,
            secondRangeLength.toString()
        ];
        let currentPosition: number = this._saveRangeItem(buffer, byteRangeStrings[0], this._startPositionByteRange);
        currentPosition = this._saveRangeItem(buffer, byteRangeStrings[1], currentPosition);
        currentPosition = this._saveRangeItem(buffer, byteRangeStrings[2], currentPosition);
        this._saveRangeItem(buffer, byteRangeStrings[3], currentPosition);
        const buf1: Uint8Array = buffer.subarray(0, this._firstRangeLength);
        const buf2: Uint8Array = buffer.subarray(this._secondRangeIndex);
        const combined: Uint8Array = new Uint8Array(buf1.length + buf2.length);
        combined.set(buf1, 0);
        combined.set(buf2, buf1.length);
        let pkcs7Content: Uint8Array;
        if (this._signature && this._signature._isTimestampOnly) {
            pkcs7Content = await this._getCryptographicStandardTimestampContentAsync(combined);
        } else {
            pkcs7Content = await this._getCryptographicStandardContentAsync(combined);
        }
        const hexEncodedSignature: string = _bytesToHex(pkcs7Content);
        const signatureStartPos: number = this._firstRangeLength;
        buffer[<number>signatureStartPos] = '<'.charCodeAt(0) & 0xff;
        for (let i: number = 0; i < hexEncodedSignature.length; i++) {
            buffer[signatureStartPos + 1 + i] = hexEncodedSignature.charCodeAt(i) & 0xff;
        }
        const signatureEndPos: number = signatureStartPos + 1 + hexEncodedSignature.length;
        const paddingLength: number = this._secondRangeIndex - signatureEndPos - 1;
        if (paddingLength > 0) {
            buffer.fill('0'.charCodeAt(0) & 0xff, signatureEndPos, signatureEndPos + paddingLength);
        }
        buffer[this._secondRangeIndex - 1] = '>'.charCodeAt(0) & 0xff;
    }
    /**
     * Async variant of `_getCryptographicStandardContent` that may call external callbacks.
     *
     * @private
     * @param {Uint8Array} data - The data to sign.
     * @returns {Promise<Uint8Array>} The signed content bytes.
     */
    async _getCryptographicStandardContentAsync(data: Uint8Array): Promise<Uint8Array> {
        let timeStampResponse: Uint8Array;
        try {
            let hashAlgorithm: string = '';
            let externalSignature: _PdfSignaturePrivateKey;
            let crlBytes: Uint8Array[];
            let ocspByte: Uint8Array;
            const chain: _PdfX509Certificate[] = [];
            if (this._signature._externalSignatureCallback) {
                if (this._signature._externalChain && this._signature._externalChain.length > 0) {
                    hashAlgorithm = DigestAlgorithm[this._signature._digestAlgorithm];
                    const pks: _PdfSignaturePrivateKey = new _PdfSignaturePrivateKey(hashAlgorithm);
                    externalSignature = pks;
                    chain.push(...this._signature._externalChain);
                } else {
                    const value: {signedData: Uint8Array, timestampData?: Uint8Array} = this._signature._externalSignatureCallback(
                        data, {
                            algorithm: this._signature._digestAlgorithm,
                            cryptographicStandard: CryptographicStandard.cms}) as {signedData: Uint8Array, timestampData?: Uint8Array};
                    return value.signedData;
                }
            } else {
                let certificateAlias: string = '';
                let pk: _PdfKeyEntry;
                const keys: Map<string, any> = this._certificate._publicKeyCryptographyCertificate._keys; // eslint-disable-line
                keys.forEach((keyEntry: _PdfKeyEntry, alias: string) => {
                    if (keyEntry.privateKey) {
                        certificateAlias = alias;
                        pk = keyEntry;
                    }
                });
                const cryptographicCertificate: _PdfPublicKeyCryptographyCertificate = this._certificate._publicKeyCryptographyCertificate;
                const certificates: _PdfX509Certificates[] = cryptographicCertificate._getCertificateChain(certificateAlias);
                certificates.forEach((c: _PdfX509Certificates) => chain.push(c._certificate));
                const digest: string = DigestAlgorithm[this._signature._digestAlgorithm];
                externalSignature = new _PdfSignaturePrivateKey(digest, pk.privateKey);
                hashAlgorithm = digest;
            }
            const pkcs7 : _PdfCryptographicMessageSyntaxSigner = new _PdfCryptographicMessageSyntaxSigner(null,
                                                                                                          chain, hashAlgorithm, false);
            const hash: Uint8Array = pkcs7._getDigestAlgorithm()._digest(data, hashAlgorithm);
            const sequenceDataSet: Uint8Array = pkcs7._getSequenceDataSet(hash, ocspByte, crlBytes, this._signature._cryptographicStandard);
            let extSignature: Uint8Array;
            if (this._signature._externalChain && this._signature._externalChain.length > 0) {
                const value: any = await this._signature._externalSignatureCallback(sequenceDataSet, { // eslint-disable-line
                    algorithm: this._signature._digestAlgorithm,
                    cryptographicStandard: this._signature._cryptographicStandard
                }) as { signedData: Uint8Array; timestampData?: Uint8Array };
                if (value.timestampData) {
                    timeStampResponse = value.timestampData;
                }
                if (value.signedData) {
                    extSignature = value.signedData;
                } else {
                    return new Uint8Array(this._estimatedSize).fill(0);
                }
            } else {
                extSignature = await Promise.resolve(externalSignature._sign(sequenceDataSet));
            }
            pkcs7._setSignedData(extSignature, null, externalSignature._getEncryptionAlgorithm());
            const cryptographicStandard: CryptographicStandard = this._signature._cryptographicStandard ?
                this._signature._cryptographicStandard : CryptographicStandard.cms;
            return await pkcs7._signAsync(hash, this._signature, timeStampResponse,
                                          ocspByte, crlBytes, cryptographicStandard);
        } catch (error) {
            return new Uint8Array(this._estimatedSize).fill(0);
        }
    }
    /**
     * Create timestamp-only PKCS#7/CMS content asynchronously for timestamp signatures.
     *
     * @private
     * @param {Uint8Array} data - The timestamped data.
     * @returns {Promise<Uint8Array>} The encoded timestamped content.
     */
    async _getCryptographicStandardTimestampContentAsync(data: Uint8Array): Promise<Uint8Array> {
        try {
            const hashAlgorithm: string = DigestAlgorithm[this._signature._digestAlgorithm] || 'SHA256';
            const pkcs7: _PdfCryptographicMessageSyntaxSigner = new _PdfCryptographicMessageSyntaxSigner(null, [], hashAlgorithm, false);
            const hash: Uint8Array = pkcs7._getDigestAlgorithm()._digest(data, hashAlgorithm);
            const externalSignature: _PdfSignaturePrivateKey = new _PdfSignaturePrivateKey(hashAlgorithm);
            pkcs7._setSignedData(hash, null, externalSignature._getEncryptionAlgorithm());
            let encodedBytes: Uint8Array;
            if (this._signature) {
                encodedBytes = await pkcs7._getEncodedTimestamp(hash, this._signature,
                                                                hashAlgorithm);
            }
            const padded: Uint8Array = new Uint8Array(encodedBytes.length);
            padded.set(encodedBytes);
            return padded;
        } catch (e) {
            throw new Error(e.message);
        }
    }
    /**
     * Extracts the OCSP responder certificate and thisUpdate/nextUpdate times
     * from a raw OCSPResponse byte array.
     *
     * @private
     * @param {Uint8Array} ocspBytes Raw OCSPResponse bytes.
     * @returns {Object} OCSP responder information.
     */
    _extractOcspResponderInfo(ocspBytes: Uint8Array): { cert: any; validFrom: Date; validTo: Date; serials: string[] } { // eslint-disable-line
        try {
            let element: _PdfUniqueEncodingElement = new _PdfUniqueEncodingElement();
            element._fromBytes(ocspBytes);
            let outer: any[]; // eslint-disable-line
            try {
                outer = element._getSequence();
            } catch {
                outer = undefined;
            }
            if (outer && outer.length === 2 && outer[0]._getTagNumber() === 10) {
                const responseBytes: _PdfRevocationResponseBytes = new _PdfRevocationResponseBytes(outer[1]);
                element = new _PdfUniqueEncodingElement();
                element._fromBytes(responseBytes._response._getValue());
            }
            const helper: _PdfOcspHelper = new _PdfOcspHelper()._getOcspStructure(element);
            const revResponse: _PdfRevocationResponse = new _PdfRevocationResponse(helper);
            const responses: any[] = revResponse._responses; // eslint-disable-line
            let thisUpdate: Date = undefined;
            let nextUpdate: Date = undefined;
            const serials: string[] = [];
            if (responses) {
                for (const response of responses) {
                    const identity: any = response && response._helper && response._helper._id; // eslint-disable-line
                    const serial: Uint8Array = identity ? identity._serialNumber : undefined;
                    if (serial && serial.length > 0) {
                        serials.push(Array.from(serial).map((b: number) => _padStart(b.toString(16), 2, '0')).join(''));
                    }
                }
            }
            if (responses && responses.length > 0) {
                const singleResp: any = responses[0]; // eslint-disable-line
                const helperInner: any = (singleResp as any)._helper; // eslint-disable-line
                if (helperInner) {
                    const thisUpdateElem: any = helperInner._thisUpdate; // eslint-disable-line
                    if (thisUpdateElem) {
                        const tagNo: number = typeof thisUpdateElem._getTagNumber === 'function'
                            ? thisUpdateElem._getTagNumber() : -1;
                        if (tagNo === 23 || tagNo === 24) {
                            const val: any = thisUpdateElem._getValue(); // eslint-disable-line
                            let str: string = '';
                            if (typeof val === 'string') {
                                str = val.trim();
                            } else if (val instanceof Uint8Array) {
                                for (let i: number = 0; i < val.length; i++) {
                                    str += String.fromCharCode(val[<number>i]);
                                }
                                str = str.trim();
                            }
                            if (str) {
                                let m: any = str.match(/^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})(?:\.\d+)?Z$/); // eslint-disable-line
                                if (m) {
                                    thisUpdate = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]));
                                } else {
                                    m = str.match(/^(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})Z$/);
                                    if (m) {
                                        let yr: number = parseInt(m[1], 10);
                                        yr += yr < 50 ? 2000 : 1900;
                                        thisUpdate = new Date(Date.UTC(yr, +m[2] - 1, +m[3], +m[4], +m[5], +m[6]));
                                    }
                                }
                            }
                        }
                    }
                    const nextUpdateTime: any = helperInner._nextUpdateTime; // eslint-disable-line
                    if (nextUpdateTime && typeof nextUpdateTime._toDate === 'function') {
                        nextUpdate = nextUpdateTime._toDate();
                    }
                }
            }
            let responderCert: any = null; // eslint-disable-line
            const embeddedSeq: any = helper._embeddedCertificates; // eslint-disable-line
            if (embeddedSeq) {
                try {
                    const certElements: any[] = embeddedSeq._getComponents // eslint-disable-line
                        ? embeddedSeq._getComponents()
                        : (embeddedSeq._getSequence ? embeddedSeq._getSequence() : []);
                    for (const certElem of certElements) {
                        let actual: any = certElem; // eslint-disable-line
                        while (actual && (actual as any)._tagClass === 2) { // eslint-disable-line
                            const inner: any[] = actual._getComponents ? actual._getComponents() : []; // eslint-disable-line
                            if (!inner || inner.length === 0) {
                                break;
                            }
                            actual = inner[0];
                        }
                        if (!actual) {
                            continue;
                        }
                        const tagNo: number = typeof actual._getTagNumber === 'function' ? actual._getTagNumber() : -1;
                        if (tagNo !== 16) {
                            continue;
                        }
                        const raw: Uint8Array = actual._toBytes ? actual._toBytes() : null;
                        if (!raw) {
                            continue;
                        }
                        const tempElem: _PdfUniqueEncodingElement = new _PdfUniqueEncodingElement();
                        tempElem._fromBytes(raw);
                        let seq: any[] = tempElem._getSequence ? tempElem._getSequence() : []; // eslint-disable-line
                        if (seq && seq.length > 0 && seq[0] && (seq[0] as any)._tagClass === 2) { // eslint-disable-line
                            const inner: any[] = seq[0]._getComponents ? seq[0]._getComponents() : []; // eslint-disable-line
                            if (inner && inner.length > 0) {
                                seq[0] = inner[0];
                            }
                        }
                        if (!seq || seq.length !== 3) {
                            continue;
                        }
                        const structure: _PdfX509CertificateStructure = new _PdfX509CertificateStructure();
                        (structure as any)._applySequence(seq); // eslint-disable-line
                        responderCert = new _PdfX509Certificate(structure);
                        break;
                    }
                } catch {
                    /* Ignore */
                }
            }
            if (!thisUpdate && !nextUpdate && !responderCert) {
                return null;
            }
            return { cert: responderCert, validFrom: thisUpdate, validTo: nextUpdate, serials };
        } catch {
            return null;
        }
    }
    /**
     * Tries to parse trusted certificate bytes as a DER-encoded X.509 certificate.
     *
     * @private
     * @param {Uint8Array} bytes Raw bytes of either a DER-encoded X.509 certificate11 or a PKCS#12/PFX file.
     * @param {string} password Password used to open the PKCS#12/PFX container. An empty string can be provided for unprotected archives.
     * @returns {any[]} One or more extracted certificates.
     */
    _extractTrustedCertsFromBytes(bytes: Uint8Array, password: string): any[] { // eslint-disable-line
        const pemMarker: string = '-----BEGIN CERTIFICATE-----';
        const pemEnd: string = '-----END CERTIFICATE-----';
        let pemText: string;
        try {
            pemText = _bytesToString(bytes);
        } catch {
            pemText = '';
        }
        if (pemText.indexOf(pemMarker) !== -1) {
            const results: any[] = []; // eslint-disable-line
            let searchFrom: number = 0;
            while (true) { // eslint-disable-line
                const start: number = pemText.indexOf(pemMarker, searchFrom);
                if (start === -1) {
                    break;
                }
                const end: number = pemText.indexOf(pemEnd, start);
                if (end === -1) {
                    break;
                }
                const base64Block: string = pemText
                    .substring(start + pemMarker.length, end)
                    .replace(/\s+/g, '');
                try {
                    const binaryStr: string = atob(base64Block);
                    const der: Uint8Array = new Uint8Array(binaryStr.length);
                    for (let k: number = 0; k < binaryStr.length; k++) {
                        der[<number>k] = binaryStr.charCodeAt(k);
                    }
                    const cert: any = this._cmsSigner._parseX509FromUniqueElement(der); // eslint-disable-line
                    if (cert) {
                        results.push(cert);
                    }
                } catch {
                    /* Ignore */
                }
                searchFrom = end + pemEnd.length;
            }
            return results;
        }
        try {
            const cert: any = this._cmsSigner._parseX509FromUniqueElement(bytes); // eslint-disable-line
            if (cert) {
                return [cert];
            }
        } catch {
            /* Ignore */
        }
        const results: any[] = []; // eslint-disable-line
        try {
            const pfxParser: _PdfPublicKeyCryptographyCertificate = new _PdfPublicKeyCryptographyCertificate();
            pfxParser._loadCertificate(bytes, password);
            if (pfxParser._chainCertificates) {
                pfxParser._chainCertificates.forEach((certWrapper: any) => { // eslint-disable-line
                    if (certWrapper && certWrapper._certificate) {
                        results.push(certWrapper._certificate);
                    }
                });
            }
            if (results.length === 0 && pfxParser._keyCertificates) {
                pfxParser._keyCertificates.forEach((certWrapper: any) => { // eslint-disable-line
                    if (certWrapper && certWrapper._certificate) {
                        const already: boolean = results.some(
                            (c: any) => _bytesEqual(c._getEncoded(), certWrapper._certificate._getEncoded()) // eslint-disable-line
                        );
                        if (!already) {
                            results.push(certWrapper._certificate);
                        }
                    }
                });
            }
        } catch {
            /* Ignore */
        }
        return results;
    }
}
