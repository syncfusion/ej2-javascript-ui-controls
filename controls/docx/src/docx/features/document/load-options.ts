import { FileFormat, FileFormatType } from '../../core/opc/document-format';
import { ResourceLimitOverrides } from '../../core/security/limits';
import { ImageNodeVisitedEventHandler } from './image-node-visited';
import { RtfLoadOptions } from '../rtf/rtf-options';
/**
 * Options for {@link WordDocument.open}, {@link WordDocument.openSync}, and
 * {@link WordDocument.openAsync}.
 *
 * @private
 */
export interface LoadOptions {
    /**
     * Forces the format of the input. `'txt'` or {@link FileFormatType.TXT} reads any content as plain text. Without a value the
     * format is detected, and content of no other format is read as plain text when it has no binary bytes and does not start
     * like markup or RTF. Another value only stops content of an unknown format from being read as plain text.
     *
     * @private
     */
    readonly formatType?: FileFormatType | FileFormat;
    /**
     * Specifies the character encoding (a TextDecoder label such as `'utf-8'` or `'windows-1252'`) of plain text input.
     * By default the text is read as UTF-8 when it is valid UTF-8, otherwise as Windows-1252.
     *
     * @private
     */
    readonly encoding?: string;
    /**
     * Overrides for ZIP and XML resource limits. Unspecified fields keep the
     * defaults in `.agent/policies/security.md`.
     *
     * @private
     */
    readonly limits?: ResourceLimitOverrides;
    /**
     * Specifies the password used to open an encrypted document. The password is ignored for a document that is not encrypted.
     * The password is not stored in error messages or in public properties of the document.
     *
     * @example
     * const document = await Document.openAsync(data, { password: 'syncfusion' });
     * @public
     */
    readonly password?: string;
    /**
     * Specifies the handler of the image node visited event, raised for each `<img>` node while HTML is imported. The handler
     * receives the image address in {@link ImageNodeVisitedEventArgs.uri} and supplies the image bytes in
     * {@link ImageNodeVisitedEventArgs.imageStream}. When the handler sets no bytes, the image is read the usual way.
     * Ignored for a document that is not HTML.
     *
     * @example
     * const document = WordDocument.openSync(html, { imageNodeVisited: (sender, args) => { args.imageStream = bytesFor(args.uri); } });
     * @private
     */
    readonly imageNodeVisited?: ImageNodeVisitedEventHandler;
    /**
     * Specifies the options used when the content is RTF. The options are ignored for other formats.
     *
     * @example
     * const document = Document.openSync(data, { rtf: { onWarning: (warning) => warnings.push(warning) } });
     * @public
     */
    readonly rtf?: RtfLoadOptions;
}
