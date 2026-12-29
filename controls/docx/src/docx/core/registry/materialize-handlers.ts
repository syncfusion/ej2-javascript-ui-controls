import { FeatureBlock } from '../../features/document/feature-block';
import { FeatureId } from './feature-registry';
import { BlockContent, Paragraph } from '../../features/document/paragraph';
import { Body } from '../../features/document/body';
import { ParagraphItem } from '../../features/document/paragraph-item';
/**
 * Minimal document surface required for save-time materialization.
 *
 * @private
 */
export interface MaterializableDocument {
    listBlocks(): ReadonlyArray<BlockContent>;
    featurePart(id: FeatureId): unknown;
}
/**
 * @public
 */
export interface FeatureMaterializeHandler {
    readonly featureId: FeatureId;
    materialize(document: MaterializableDocument): void;
}
/**
 * @public
 */
export interface FeatureBlockParagraphWalker {
    readonly featureId: FeatureId;
    visitParagraphs(block: FeatureBlock, visit: (paragraph: Paragraph) => void): void;
}
/**
 * Visits the paragraphs owned by a paragraph item (for example the text box body of a shape).
 *
 * @private
 */
export type ParagraphItemBodyWalker = (item: ParagraphItem, visit: (paragraph: Paragraph) => void) => void;
/**
 * Lists the bodies owned by a paragraph item (for example the text box body of a shape).
 *
 * @private
 */
export type ParagraphItemBodiesProvider = (item: ParagraphItem) => ReadonlyArray<Body>;
const itemBodiesProviders: ParagraphItemBodiesProvider[] = [];
/**
 * Registers a provider of the bodies owned by paragraph items. Idempotent per provider.
 *
 * @private
 *
 * @param {ParagraphItemBodiesProvider} provider - The provider.
 * @returns {void} Nothing is returned.
 */
export function registerParagraphItemBodiesProvider(provider: ParagraphItemBodiesProvider): void {
    if (itemBodiesProviders.indexOf(provider) < 0) {
        itemBodiesProviders.push(provider);
    }
}
/**
 * Bodies a paragraph item owns itself (for example the text box body of a shape).
 *
 * @private
 *
 * @param {ParagraphItem} item - The item.
 * @returns {Body[]} The bodies.
 */
export function itemBodiesOf(item: ParagraphItem): Body[] {
    const found: Body[] = [];
    for (const provider of itemBodiesProviders) {
        found.push(...provider(item));
    }
    return found;
}
/**
 * Bodies owned by the items of the paragraphs in `bodies`, at any depth (shape text boxes, nested shapes).
 *
 * @private
 *
 * @param {ReadonlyArray<Body>} bodies - The starting bodies.
 * @returns {Body[]} The owned bodies, without the starting ones.
 */
export function collectItemBodies(bodies: ReadonlyArray<Body>): Body[] {
    const found: Body[] = [];
    if (itemBodiesProviders.length === 0) {
        return found;
    }
    const queue: Body[] = bodies.slice();
    while (queue.length > 0) {
        const body: Body = queue.shift();
        visitBlocksInDocumentOrder(body.listBlocks(), (paragraph: Paragraph) => {
            for (const item of paragraph.items.snapshot()) {
                for (const owned of itemBodiesOf(item)) {
                    if (found.indexOf(owned) < 0 && bodies.indexOf(owned) < 0) {
                        found.push(owned);
                        queue.push(owned);
                    }
                }
            }
        }, false);
    }
    return found;
}
const itemBodyWalkers: ParagraphItemBodyWalker[] = [];
/**
 * Registers a walker that exposes the body paragraphs owned by paragraph items. Idempotent per walker.
 *
 * @private
 *
 * @param {ParagraphItemBodyWalker} walker - The walker.
 * @returns {void} Nothing is returned.
 */
export function registerParagraphItemBodyWalker(walker: ParagraphItemBodyWalker): void {
    if (itemBodyWalkers.indexOf(walker) < 0) {
        itemBodyWalkers.push(walker);
    }
}
const materializeHandlers: FeatureMaterializeHandler[] = [];
const blockParagraphWalkers: Map<FeatureId, FeatureBlockParagraphWalker> = new Map<FeatureId, FeatureBlockParagraphWalker>();
/**
 * Test hook
 *
 * @private
 *
 * @returns {void} Nothing is returned.
 */
export function resetFeatureMaterializeHandlers(): void {
    materializeHandlers.length = 0;
    blockParagraphWalkers.clear();
}
/**
 *  @public
 *
 * @param {FeatureMaterializeHandler} handler - The handler.
 * @returns {void} Nothing is returned.
 */
export function registerFeatureMaterializeHandler(handler: FeatureMaterializeHandler): void {
    materializeHandlers.push(handler);
}
/**
 *  @public
 *
 * @param {FeatureBlockParagraphWalker} walker - The walker.
 * @returns {void} Nothing is returned.
 */
export function registerFeatureBlockParagraphWalker(walker: FeatureBlockParagraphWalker): void {
    blockParagraphWalkers.set(walker.featureId, walker);
}
/**
 * Visit body blocks and nested feature paragraphs in document order.
 *
 * @private
 *
 * @param {MaterializableDocument} document - The document.
 * @param {Function} visit - The visit.
 * @returns {void} Nothing is returned.
 */
export function visitParagraphsInDocumentOrder(document: MaterializableDocument, visit: (paragraph: Paragraph) => void): void {
    visitBlocksInDocumentOrder(document.listBlocks(), visit);
}
/**
 * Visit paragraphs inside an ordered block list using registered feature walkers.
 *
 * @param {ReadonlyArray<BlockContent>} blocks - The blocks.
 * @param {Function} visit - The visit.
 * @param {boolean} intoItemBodies - Whether paragraph items that own a body (shape text boxes) are entered. The default is true.
 * @returns {void} Nothing is returned.
 * @private
 */
export function visitBlocksInDocumentOrder(
    blocks: ReadonlyArray<BlockContent>,
    visit: (paragraph: Paragraph) => void,
    intoItemBodies: boolean = true
): void {
    for (const block of blocks) {
        if (block.type === 'paragraph') {
            visit(block.paragraph);
            if (intoItemBodies && itemBodyWalkers.length > 0) {
                for (const item of block.paragraph.items.snapshot()) {
                    for (const walker of itemBodyWalkers) {
                        walker(item, visit);
                    }
                }
            }
            continue;
        }
        if (block.type === 'feature') {
            const walker: FeatureBlockParagraphWalker = blockParagraphWalkers.get(block.featureId);
            if (walker !== undefined) {
                walker.visitParagraphs(block.value, visit);
            }
        }
    }
}
/**
 * Run every registered feature materialization pass.
 *
 * @private
 *
 * @param {MaterializableDocument} document - The document.
 * @returns {void} Nothing is returned.
 */
export function materializeFeatureSideEffects(document: MaterializableDocument): void {
    for (const handler of materializeHandlers) {
        handler.materialize(document);
    }
}
