import { DocxError } from '../../core/errors/docx-error';

/**
 * Error raised by mail merge operations. `code` is one of `mail-merge/invalid-argument`,
 * `mail-merge/group-not-closed`, `mail-merge/group-mismatch` or `mail-merge/syntax`.
 *
 * @private
 */
export class MailMergeException extends DocxError {
}

/**
 * @param {string} message - The message.
 * @returns {MailMergeException} The exception.
 * @private
 */
export function invalidArgument(message: string): MailMergeException {
    return new MailMergeException('mail-merge/invalid-argument', message);
}
