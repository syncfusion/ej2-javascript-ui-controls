/**
 * Reads PresentationML text (`p:txBody`) into the intermediate representation.
 *
 * @remarks
 * Text properties are resolved through the inheritance chain (ECMA-376 Part 1 §19.3.1.51
 * `a:lstStyle`, §19.3.1.6 `p:bodyStyle`, §19.2.1.35 `p:defaultTextStyle`): presentation default,
 * master text style, master placeholder, layout placeholder, shape list style, paragraph, run.
 * ODF has no inheritance of that kind, so the writer receives resolved values only.
 *
 * @packageDocumentation
 */
import { OoxmlElement } from '../../core/xml/index';
import { DiagnosticsCollector } from './diagnostics';
import { IrBullet, IrCharFormat, IrParagraph, IrRun, IrTextBody } from './ir';
import { OoxmlPackage, oa, ox, oxAll, oxText } from './pptx-package';
import { ThemeContext } from './pptx-theme';

const EMU_PER_POINT: number = 12700;

/** Paragraph and default run properties gathered from one or more levels. */
interface PropBag {
    p: { [name: string]: string };
    pk: { [name: string]: OoxmlElement };
    r: { [name: string]: string };
    rk: { [name: string]: OoxmlElement };
}

function emptyBag(): PropBag {
    return { p: {}, pk: {}, r: {}, rk: {} };
}

function addAttributes(target: { [name: string]: string }, element: OoxmlElement | undefined): void {
    if (element === undefined) {
        return;
    }
    for (let i: number = 0; i < element.attributes.length; i++) {
        target[element.attributes[i].localName] = element.attributes[i].value;
    }
}

function addChildren(target: { [name: string]: OoxmlElement }, element: OoxmlElement | undefined, skip?: string): void {
    const kids: OoxmlElement[] = oxAll(element);
    for (let i: number = 0; i < kids.length; i++) {
        if (kids[i].localName !== skip) {
            target[kids[i].localName] = kids[i];
        }
    }
}

function overlay(bag: PropBag, pPr: OoxmlElement | undefined): void {
    if (pPr === undefined) {
        return;
    }
    addAttributes(bag.p, pPr);
    addChildren(bag.pk, pPr, 'defRPr');
    const def: OoxmlElement | undefined = ox(pPr, 'defRPr');
    addAttributes(bag.r, def);
    addChildren(bag.rk, def);
}

/** Text defaults that do not come from an element. */
export interface TextDefaults {
    /** Default text colour for shapes with `p:style`. */
    colorHex?: string;
}

/** Everything the text reader needs. */
export interface TextReadContext {
    pkg: OoxmlPackage;
    /** Part that owns the text, for hyperlink relationships. */
    partName: string;
    theme: ThemeContext;
    diagnostics: DiagnosticsCollector;
    location: string;
}

const NUMBER_FORMATS: { [type: string]: [string, string] } = {
    arabicPeriod: ['1', '.'], arabicParenR: ['1', ')'], arabicPlain: ['1', ''], arabicParenBoth: ['1', ')'],
    alphaLcPeriod: ['a', '.'], alphaLcParenR: ['a', ')'], alphaUcPeriod: ['A', '.'], alphaUcParenR: ['A', ')'],
    romanLcPeriod: ['i', '.'], romanLcParenR: ['i', ')'], romanUcPeriod: ['I', '.'], romanUcParenR: ['I', ')']
};

function charFormat(bag: { r: { [name: string]: string }; rk: { [name: string]: OoxmlElement } }, context: TextReadContext,
                    defaults: TextDefaults): IrCharFormat {
    const format: IrCharFormat = {};
    if (bag.r.b !== undefined) {
        format.bold = bag.r.b === '1' || bag.r.b === 'true';
    }
    if (bag.r.i !== undefined) {
        format.italic = bag.r.i === '1' || bag.r.i === 'true';
    }
    if (bag.r.u !== undefined) {
        format.underline = bag.r.u === 'none' ? 'none' : (bag.r.u.indexOf('dbl') === 0 ? 'double' : 'single');
    }
    if (bag.r.strike !== undefined) {
        format.strike = bag.r.strike !== 'noStrike';
    }
    const size: number = parseInt(bag.r.sz || '', 10);
    if (!isNaN(size) && size > 0) {
        format.sizePt = size / 100;
    }
    const baseline: number = parseInt(bag.r.baseline || '', 10);
    if (!isNaN(baseline) && baseline !== 0) {
        format.baseline = baseline > 0 ? 'super' : 'sub';
    }
    const font: string | undefined = context.theme.font(oa(bag.rk.latin, 'typeface'));
    if (font !== undefined && font.length > 0) {
        format.fontName = font;
    }
    const direct: string | undefined = bag.rk.solidFill === undefined ? undefined : readSolid(bag.rk.solidFill, context);
    const chosen: string | undefined = direct !== undefined ? direct : defaults.colorHex;
    if (chosen !== undefined) {
        format.colorHex = chosen;
    }
    if (bag.rk.highlight !== undefined) {
        const resolved: { hex: string } | undefined = context.theme.resolve(oxAll(bag.rk.highlight)[0]);
        if (resolved !== undefined) {
            format.highlightHex = resolved.hex;
        }
    }
    return format;
}

function readSolid(fill: OoxmlElement, context: TextReadContext): string | undefined {
    const resolved: { hex: string } | undefined = context.theme.resolve(oxAll(fill)[0]);
    return resolved === undefined ? undefined : resolved.hex;
}

function spacing(element: OoxmlElement | undefined, sizePt: number): number | undefined {
    const points: OoxmlElement | undefined = ox(element, 'spcPts');
    if (points !== undefined) {
        return parseInt(oa(points, 'val') || '0', 10) / 100;
    }
    const percent: OoxmlElement | undefined = ox(element, 'spcPct');
    return percent === undefined ? undefined : parseInt(oa(percent, 'val') || '0', 10) / 100000 * sizePt;
}

function paragraphFrom(bag: PropBag, context: TextReadContext, defaults: TextDefaults): IrParagraph {
    const paragraph: IrParagraph = { runs: [] };
    const algn: string | undefined = bag.p.algn;
    if (algn === 'l') {
        paragraph.align = 'left';
    } else if (algn === 'ctr') {
        paragraph.align = 'center';
    } else if (algn === 'r') {
        paragraph.align = 'right';
    } else if (algn === 'just' || algn === 'dist') {
        paragraph.align = 'justify';
    }
    const left: number = parseInt(bag.p.marL || '', 10);
    if (!isNaN(left)) {
        paragraph.marginLeftPt = left / EMU_PER_POINT;
    }
    const right: number = parseInt(bag.p.marR || '', 10);
    if (!isNaN(right)) {
        paragraph.marginRightPt = right / EMU_PER_POINT;
    }
    const indent: number = parseInt(bag.p.indent || '', 10);
    if (!isNaN(indent)) {
        paragraph.indentPt = indent / EMU_PER_POINT;
    }
    const size: number = charFormat(bag, context, defaults).sizePt || 18;
    const line: OoxmlElement | undefined = bag.pk.lnSpc;
    if (line !== undefined) {
        const pct: OoxmlElement | undefined = ox(line, 'spcPct');
        const pts: OoxmlElement | undefined = ox(line, 'spcPts');
        if (pct !== undefined) {
            paragraph.lineSpacingPercent = parseInt(oa(pct, 'val') || '100000', 10) / 1000;
        } else if (pts !== undefined) {
            paragraph.lineSpacingPt = parseInt(oa(pts, 'val') || '0', 10) / 100;
        }
    }
    const before: number | undefined = spacing(bag.pk.spcBef, size);
    if (before !== undefined) {
        paragraph.spaceBeforePt = before;
    }
    const after: number | undefined = spacing(bag.pk.spcAft, size);
    if (after !== undefined) {
        paragraph.spaceAfterPt = after;
    }
    if (bag.pk.buNone !== undefined) {
        paragraph.bullet = { kind: 'none' };
    } else if (bag.pk.buChar !== undefined) {
        const bullet: IrBullet = { kind: 'bullet' };
        const char: string | undefined = oa(bag.pk.buChar, 'char');
        if (char !== undefined) {
            bullet.char = char;
        }
        paragraph.bullet = bullet;
    } else if (bag.pk.buAutoNum !== undefined) {
        const mapped: [string, string] = NUMBER_FORMATS[oa(bag.pk.buAutoNum, 'type') || ''] || ['1', '.'];
        const bullet: IrBullet = { kind: 'number', numFormat: mapped[0], suffix: mapped[1] };
        const start: number = parseInt(oa(bag.pk.buAutoNum, 'startAt') || '', 10);
        if (!isNaN(start)) {
            bullet.startAt = start;
        }
        paragraph.bullet = bullet;
    }
    return paragraph;
}

function hyperlinkOf(rPr: OoxmlElement | undefined, context: TextReadContext): string | undefined {
    const link: OoxmlElement | undefined = ox(rPr, 'hlinkClick');
    if (link === undefined) {
        return undefined;
    }
    const rel: { external: boolean; target: string } | undefined = context.pkg.relationship(context.partName, oa(link, 'id'));
    if (rel !== undefined && rel.external) {
        return rel.target;
    }
    context.diagnostics.add({
        code: 'odp.hyperlink.internal', element: 'a:hlinkClick', location: context.location, severity: 'dropped',
        message: 'A link to a slide or an action is not converted; the text was kept without a link.'
    });
    return undefined;
}

/**
 * Reads a text body.
 *
 * @param {OoxmlElement | undefined} txBody - `p:txBody`, or undefined.
 * @param {Array<OoxmlElement | undefined>} levelSources - Elements holding `a:lvlNpPr`, lowest precedence first.
 * @param {TextReadContext} context - Package, theme and diagnostics.
 * @param {TextDefaults} defaults - Defaults not stored in elements.
 * @returns {IrTextBody} The body without frame properties.
 */
export function readTextBody(txBody: OoxmlElement | undefined, levelSources: Array<OoxmlElement | undefined>, context: TextReadContext,
                             defaults: TextDefaults): IrTextBody {
    const body: IrTextBody = { paragraphs: [] };
    const paragraphs: OoxmlElement[] = oxAll(txBody, 'p');
    for (let n: number = 0; n < paragraphs.length; n++) {
        const pPr: OoxmlElement | undefined = ox(paragraphs[n], 'pPr');
        const level: number = parseInt(oa(pPr, 'lvl') || '0', 10) || 0;
        const levelName: string = 'lvl' + (level + 1) + 'pPr';
        const bag: PropBag = emptyBag();
        for (let s: number = 0; s < levelSources.length; s++) {
            overlay(bag, ox(levelSources[s], levelName));
        }
        overlay(bag, pPr);
        const paragraph: IrParagraph = paragraphFrom(bag, context, defaults);
        if (level > 0 || (paragraph.bullet !== undefined && paragraph.bullet.kind !== 'none')) {
            paragraph.listLevel = level;
        }
        const children: OoxmlElement[] = oxAll(paragraphs[n]);
        for (let c: number = 0; c < children.length; c++) {
            const child: OoxmlElement = children[c];
            if (child.localName === 'pPr' || child.localName === 'endParaRPr') {
                continue;
            }
            const rPr: OoxmlElement | undefined = ox(child, 'rPr');
            const runBag: PropBag = { p: bag.p, pk: bag.pk, r: Object.assign({}, bag.r), rk: Object.assign({}, bag.rk) };
            addAttributes(runBag.r, rPr);
            addChildren(runBag.rk, rPr);
            const format: IrCharFormat = charFormat(runBag, context, defaults);
            if (child.localName === 'br') {
                paragraph.runs.push({ kind: 'lineBreak', text: '', format });
            } else if (child.localName === 'r') {
                const run: IrRun = { kind: 'text', text: oxText(ox(child, 't')), format };
                const link: string | undefined = hyperlinkOf(rPr, context);
                if (link !== undefined) {
                    run.hyperlink = link;
                }
                paragraph.runs.push(run);
            } else if (child.localName === 'fld') {
                const type: string = oa(child, 'type') || '';
                const run: IrRun = { kind: 'text', text: oxText(ox(child, 't')), format };
                if (type === 'slidenum') {
                    run.kind = 'field';
                    run.field = 'slideNumber';
                } else if (type.indexOf('datetime') === 0) {
                    run.kind = 'field';
                    run.field = 'date';
                }
                paragraph.runs.push(run);
            }
        }
        const end: OoxmlElement | undefined = ox(paragraphs[n], 'endParaRPr');
        if (paragraph.runs.length === 0 && end !== undefined) {
            const endBag: PropBag = { p: bag.p, pk: bag.pk, r: Object.assign({}, bag.r), rk: Object.assign({}, bag.rk) };
            addAttributes(endBag.r, end);
            addChildren(endBag.rk, end);
            paragraph.defaultFormat = charFormat(endBag, context, defaults);
        }
        body.paragraphs.push(paragraph);
    }
    return body;
}

/**
 * Reads `a:bodyPr` into frame properties.
 *
 * @param {IrTextBody} body - Body to fill.
 * @param {Array<OoxmlElement | undefined>} bodyProperties - `a:bodyPr` elements, lowest precedence first.
 * @returns {void}
 */
export function applyBodyProperties(body: IrTextBody, bodyProperties: Array<OoxmlElement | undefined>): void {
    const merged: { [name: string]: string } = {};
    let fit: string | undefined;
    for (let i: number = 0; i < bodyProperties.length; i++) {
        addAttributes(merged, bodyProperties[i]);
        const kids: OoxmlElement[] = oxAll(bodyProperties[i]);
        for (let k: number = 0; k < kids.length; k++) {
            if (kids[k].localName === 'noAutofit' || kids[k].localName === 'normAutofit' || kids[k].localName === 'spAutoFit') {
                fit = kids[k].localName;
            }
        }
    }
    const anchors: { [name: string]: 'top' | 'middle' | 'bottom' } = { t: 'top', ctr: 'middle', b: 'bottom' };
    if (anchors[merged.anchor || ''] !== undefined) {
        body.anchor = anchors[merged.anchor];
    }
    const insets: Array<[string, 'insetLeftPt' | 'insetTopPt' | 'insetRightPt' | 'insetBottomPt', number]> = [
        ['lIns', 'insetLeftPt', 91440], ['tIns', 'insetTopPt', 45720], ['rIns', 'insetRightPt', 91440], ['bIns', 'insetBottomPt', 45720]
    ];
    for (let i: number = 0; i < insets.length; i++) {
        const value: number = parseInt(merged[insets[i][0]] || '', 10);
        body[insets[i][1]] = (isNaN(value) ? insets[i][2] : value) / EMU_PER_POINT;
    }
    if (merged.wrap === 'none') {
        body.wrap = false;
    } else if (merged.wrap === 'square') {
        body.wrap = true;
    }
    if (fit === 'normAutofit') {
        body.autoFit = 'shrink';
    } else if (fit === 'spAutoFit') {
        body.autoFit = 'resizeShape';
    } else if (fit === 'noAutofit') {
        body.autoFit = 'none';
    }
}
