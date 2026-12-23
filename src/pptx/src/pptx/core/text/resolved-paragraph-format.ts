/**
 * Maps the layout resolver's paragraph result to the public {@link ResolvedParagraphFormat}. Internal.
 */
import { PresentationError } from '../errors';
import { ResolvedTextBody, ResolvedTextParagraph } from '../layout/resolve-text-body';
import { TextBulletSnapshot } from '../../worker/text-style-inheritance';
import { arrayAt } from '../util/es5-compat';
import { ResolvedBullet, ResolvedParagraphFormat } from './paragraph-range-types';

export { ResolvedParagraphFormat };

/**
 * @param {TextBulletSnapshot | undefined} bullet - Resolved bullet tier result.
 * @returns {ResolvedBullet} Public bullet; `none` when nothing applies.
 */
function toResolvedBullet(bullet: TextBulletSnapshot | undefined): ResolvedBullet {
    if (bullet === undefined || bullet.kind === 'none') { return { kind: 'none' }; }
    const font: string | undefined = bullet.font !== undefined && bullet.font.kind === 'explicit' ? bullet.font.family : undefined;
    const withFont: { readonly fontName?: string } = font === undefined ? {} : { fontName: font };
    if (bullet.kind === 'character') { return { kind: 'character', character: bullet.character, ...withFont }; }
    if (bullet.kind === 'numbered') {
        return { kind: 'numbered', style: bullet.scheme, startAt: bullet.startAt === undefined ? 1 : bullet.startAt, ...withFont };
    }
    return { kind: 'picture' };
}

/**
 * @param {ResolvedTextBody} body - Resolved text body of the shape.
 * @param {number} paragraphIndex - Zero-based paragraph.
 * @param {string} shapeId - Shape id for diagnostics.
 * @returns {ResolvedParagraphFormat} Effective paragraph formatting.
 * @internal
 */
export function resolvedParagraphFormatOf(body: ResolvedTextBody, paragraphIndex: number, shapeId: string): ResolvedParagraphFormat {
    const paragraph: ResolvedTextParagraph | undefined = Number.isSafeInteger(paragraphIndex) && paragraphIndex >= 0 ?
        arrayAt(body.paragraphs, paragraphIndex) : undefined;
    if (paragraph === undefined) {
        throw new PresentationError('model/out-of-range', 'Text paragraph index ' + String(paragraphIndex) + ' is out of range for shape ' + shapeId);
    }
    const bullet: ResolvedBullet = toResolvedBullet(paragraph.bullet);
    return { horizontalAlignment: paragraph.alignment, indentLevel: paragraph.level === undefined ? 0 : paragraph.level,
        leftIndent: paragraph.leftMarginPt === undefined ? 0 : paragraph.leftMarginPt,
        firstLineIndent: paragraph.indentPt === undefined ? 0 : paragraph.indentPt,
        isBulleted: bullet.kind !== 'none', bullet };
}
