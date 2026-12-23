import { WordDocument } from '../document/document';
import { Picture } from './index';
/**
 * Owning-document contact point for inline-picture leaves. Authored pictures bind
 * their owning document at `appendImage`; loaded pictures bind during body parse
 * (module-level WeakMap, keyed by the picture instance).
 *
 * Kept free of fields/styles imports so always-on images registration can bind
 * hosts without pulling optional feature modules into the core bundle.
 */
const hostDocuments: WeakMap<Picture, WordDocument> = new WeakMap<Picture, WordDocument>();
/**
 * Bind a picture to its owning document (load + authoring paths).
 *
 * @param {Picture} picture - The picture.
 * @param {WordDocument} document - The document.
 * @returns {void} Nothing is returned.
 * @private
 */
export function bindCaptionHostDocument(picture: Picture, document: WordDocument): void {
    hostDocuments.set(picture, document);
}
let pictureHyperlinkResolver: ((document: WordDocument, relationshipId: string) => boolean | undefined) | undefined;
/**
 * Registers the resolver that tells whether a picture hyperlink relationship is external (the hyperlinks feature owns
 * those relationships once a document is loaded).
 *
 * @param {Function} resolver - Returns `true` or `false` for a known relationship and `undefined` when unknown.
 * @returns {void} Nothing is returned.
 * @private
 */
export function registerPictureHyperlinkResolver(resolver: (document: WordDocument, relationshipId: string) => boolean | undefined): void {
    pictureHyperlinkResolver = resolver;
}
/**
 * @param {WordDocument} document - The document.
 * @param {string} relationshipId - The hyperlink relationship id.
 * @returns {boolean | undefined} Whether the relationship is external; `undefined` when no resolver knows it.
 * @private
 */
export function resolvePictureHyperlinkExternal(document: WordDocument, relationshipId: string): boolean | undefined {
    return pictureHyperlinkResolver === undefined ? undefined : pictureHyperlinkResolver(document, relationshipId);
}
/**
 * Host document of a picture, when bound.
 *
 * @param {Picture} picture - The picture.
 * @returns {WordDocument | undefined} The result.
 * @private
 */
export function hostDocumentOf(picture: Picture): WordDocument | undefined {
    return hostDocuments.get(picture);
}
