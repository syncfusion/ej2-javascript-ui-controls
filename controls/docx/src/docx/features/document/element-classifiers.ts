/**
 * Registry of feature-provided paragraph item classifiers.
 *
 * Kept free of runtime imports so feature modules can register while the DOM
 * modules are still initializing, without forming an import cycle.
 *
 * @private
 */
import { ParagraphItem } from './paragraph-item';

/**
 * Public kind for a paragraph child when walking {@link Paragraph.items}.
 *
 * Feature-owned payloads (images, hyperlinks, fields, …) are classified by
 * registered {@link registerParagraphElementClassifier} handlers or by their
 * known feature id fallbacks — never as a public `'feature'` tag.
 *
 * @private
 */
export type ParagraphElementType =
    | 'textRange'
    | 'break'
    | 'absoluteTab'
    | 'carriageReturn'
    | 'symbol'
    | 'image'
    | 'hyperlink'
    | 'field'
    | 'bookmark'
    | 'shape'
    | 'inlineContentControl'
    | 'comment'
    | 'editableRange'
    | 'ole'
    | 'revision'
    | 'note'
    | 'opaque'
    | 'unknown';

/** @private */
export type ParagraphElementClassifier = (item: ParagraphItem) => ParagraphElementType | undefined;

/** @private */
export const paragraphElementClassifiers: ParagraphElementClassifier[] = [];

/**
 * Register a feature-provided classifier used by {@link paragraphElementTypeOf}.
 * Classifiers run in registration order; the first non-undefined result wins.
 *
 * @param {ParagraphElementClassifier} classifier - The classifier.
 * @returns {void} Nothing is returned.
 * @private
 */
export function registerParagraphElementClassifier(classifier: ParagraphElementClassifier): void {
    paragraphElementClassifiers.push(classifier);
}

/**
 *   Test hook
 *
 * @returns {void} Nothing is returned.
 * @private
 */
export function resetParagraphElementClassifiersForTests(): void {
    paragraphElementClassifiers.length = 0;
}
