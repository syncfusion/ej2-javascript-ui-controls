import { ResourceLimitOverrides } from '../../core/security/limits';
import { RtfLoadOptions } from '../rtf/rtf-options';
import { ImageNodeVisitedEventHandler } from './image-node-visited';
/**
 * Options for {@link WordDocument.open}, {@link WordDocument.openSync}, and
 * {@link WordDocument.openAsync}.
 *
 * @private
 */
export interface LoadOptions {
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
