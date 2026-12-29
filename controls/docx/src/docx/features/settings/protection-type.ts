/**
 * Document protection type (`w:documentProtection/@w:edit`, `ST_DocProtect`).
 *
 * @private
 */
import { DocumentProtectionEdit } from './document-protection';

/**
 * Specifies the type of protection applied to a document.
 *
 * ```typescript
 * let document: WordDocument = WordDocument.open(data);
 * document.protect(ProtectionType.AllowOnlyComments, 'password');
 * document.save('Output.docx');
 * ```
 *
 * @public
 */
export enum ProtectionType {
    /**
     * Allows only revisions (tracked changes) to existing document content.
     *
     * ```typescript
     * let document: WordDocument = WordDocument.open(data);
     * document.protectionType = ProtectionType.AllowOnlyRevisions;
     * document.save('Output.docx');
     * ```
     */
    AllowOnlyRevisions = 'trackedChanges',
    /**
     * Allows users to add or modify comments while restricting other document edits.
     *
     * ```typescript
     * let document: WordDocument = WordDocument.open(data);
     * document.protectionType = ProtectionType.AllowOnlyComments;
     * document.save('Output.docx');
     * ```
     */
    AllowOnlyComments = 'comments',
    /**
     * Allows content to be edited only through form fields in the document.
     *
     * ```typescript
     * let document: WordDocument = WordDocument.open(data);
     * document.protectionType = ProtectionType.AllowOnlyFormFields;
     * document.save('Output.docx');
     * ```
     */
    AllowOnlyFormFields = 'forms',
    /**
     * Restricts the document to read-only access.
     *
     * ```typescript
     * let document: WordDocument = WordDocument.open(data);
     * document.protectionType = ProtectionType.AllowOnlyReading;
     * document.save('Output.docx');
     * ```
     */
    AllowOnlyReading = 'readOnly',
    /**
     * Removes document protection and allows normal editing.
     *
     * ```typescript
     * let document: WordDocument = WordDocument.open(data);
     * document.protectionType = ProtectionType.NoProtection;
     * document.save('Output.docx');
     * ```
     */
    NoProtection = 'none'
}

/**
 * Maps a parsed `w:edit` value to a protection type (`none` and absent map to no protection).
 *
 * @param {DocumentProtectionEdit | undefined} edit - Parsed wire value.
 * @returns {ProtectionType} The protection type.
 * @private
 */
export function protectionTypeFromEdit(edit: DocumentProtectionEdit | undefined): ProtectionType {
    switch (edit) {
    case 'trackedChanges':
        return ProtectionType.AllowOnlyRevisions;
    case 'comments':
        return ProtectionType.AllowOnlyComments;
    case 'forms':
        return ProtectionType.AllowOnlyFormFields;
    case 'readOnly':
        return ProtectionType.AllowOnlyReading;
    default:
        return ProtectionType.NoProtection;
    }
}

/**
 * Maps a protection type to its `w:edit` wire value.
 *
 * @param {ProtectionType} type - The protection type.
 * @returns {DocumentProtectionEdit} The wire value.
 * @private
 */
export function editFromProtectionType(type: ProtectionType): DocumentProtectionEdit {
    switch (type) {
    case ProtectionType.AllowOnlyRevisions:
        return 'trackedChanges';
    case ProtectionType.AllowOnlyComments:
        return 'comments';
    case ProtectionType.AllowOnlyFormFields:
        return 'forms';
    case ProtectionType.AllowOnlyReading:
        return 'readOnly';
    default:
        return 'none';
    }
}
