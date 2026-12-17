/**
 * Shared OOXML document-protection password hashing for Word and Excel.
 *
 * @packageDocumentation
 */

export { getLegacyPasswordKey } from './legacy-password-key';
export {
    DOCX_PROTECTION_ALGORITHM_SID,
    DOCX_PROTECTION_SPIN_COUNT,
    ProtectionHashAlgorithm,
    algorithmFromSid,
    computeDocxProtectionHash,
    createProtectionSalt,
    encodeUtf16Le,
    hashPasswordIterated
} from './password-hash';
