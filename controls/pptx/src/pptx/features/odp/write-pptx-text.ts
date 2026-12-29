/**
 * Writes intermediate-representation text as PresentationML (`p:txBody`).
 *
 * @remarks
 * Elements: ECMA-376 Part 1 §21.1.2.1.1 `a:bodyPr`, §21.1.2.2.6 `a:p`, §21.1.2.3.9 `a:r`,
 * §21.1.2.2.4 `a:fld`, §21.1.2.2.1 `a:br`, §21.1.2.3.9 `a:rPr`, §21.1.2.2.7 `a:pPr`, bullets §21.1.2.4.
 * Hyperlinks: only `http`, `https` and `mailto` targets are written; every other scheme is dropped
 * and reported.
 *
 * @packageDocumentation
 */
import { DiagnosticsCollector } from './diagnostics';
import { IrBullet, IrCharFormat, IrParagraph, IrRun, IrTextBody } from './ir';
import { escapeAttribute, escapeText, stripInvalidXmlCharacters } from './odf-xml';

const EMU_PER_POINT: number = 12700;

/** Hyperlink relationships collected for one slide part. */
export interface LinkSink {
    /** Adds an external hyperlink relationship and returns its id. */
    add(url: string): string;
}

const NUMBER_TYPES: { [key: string]: string } = {
    '1.': 'arabicPeriod', '1)': 'arabicParenR', '1': 'arabicPlain', 'a.': 'alphaLcPeriod', 'a)': 'alphaLcParenR', 'A.': 'alphaUcPeriod',
    'A)': 'alphaUcParenR', 'i.': 'romanLcPeriod', 'i)': 'romanLcParenR', 'I.': 'romanUcPeriod', 'I)': 'romanUcParenR'
};

function emu(points: number): number {
    return Math.round(points * EMU_PER_POINT);
}

function safeLink(url: string): boolean {
    return /^(https?:|mailto:)/i.test(url.trim());
}

function runProperties(format: IrCharFormat, link: string | undefined, tag: string, links: LinkSink | undefined): string {
    let attrs: string = ' lang="en-US"';
    if (format.sizePt !== undefined) {
        attrs += ' sz="' + Math.round(format.sizePt * 100) + '"';
    }
    if (format.bold !== undefined) {
        attrs += ' b="' + (format.bold ? 1 : 0) + '"';
    }
    if (format.italic !== undefined) {
        attrs += ' i="' + (format.italic ? 1 : 0) + '"';
    }
    if (format.underline !== undefined) {
        attrs += ' u="' + (format.underline === 'none' ? 'none' : (format.underline === 'double' ? 'dbl' : 'sng')) + '"';
    }
    if (format.strike !== undefined) {
        attrs += ' strike="' + (format.strike ? 'sngStrike' : 'noStrike') + '"';
    }
    if (format.baseline !== undefined) {
        attrs += ' baseline="' + (format.baseline === 'super' ? 30000 : -25000) + '"';
    }
    let inner: string = '';
    if (format.colorHex !== undefined) {
        inner += '<a:solidFill><a:srgbClr val="' + format.colorHex + '"/></a:solidFill>';
    }
    if (format.highlightHex !== undefined) {
        inner += '<a:highlight><a:srgbClr val="' + format.highlightHex + '"/></a:highlight>';
    }
    if (format.fontName !== undefined) {
        inner += '<a:latin typeface="' + escapeAttribute(format.fontName) + '"/>';
    }
    if (link !== undefined && links !== undefined) {
        inner += '<a:hlinkClick r:id="' + links.add(link) + '"/>';
    }
    return inner.length === 0 ? '<a:' + tag + attrs + '/>' : '<a:' + tag + attrs + '>' + inner + '</a:' + tag + '>';
}

function bulletXml(bullet: IrBullet): string {
    if (bullet.kind === 'none') {
        return '<a:buNone/>';
    }
    if (bullet.kind === 'number') {
        const type: string = NUMBER_TYPES[(bullet.numFormat || '1') + (bullet.suffix || '')] || 'arabicPeriod';
        return '<a:buFont typeface="+mj-lt"/><a:buAutoNum type="' + type + '"' + (bullet.startAt !== undefined && bullet.startAt !== 1 ? ' startAt="' + bullet.startAt + '"' : '') + '/>';
    }
    return '<a:buFont typeface="Arial"/><a:buChar char="' + escapeAttribute(bullet.char || '\u2022') + '"/>';
}

function paragraphXml(paragraph: IrParagraph, placeholderBody: boolean, links: LinkSink | undefined, diagnostics: DiagnosticsCollector,
                      location: string): string {
    const level: number = Math.min(8, paragraph.listLevel || 0);
    const inList: boolean = paragraph.listLevel !== undefined && (paragraph.bullet === undefined || paragraph.bullet.kind !== 'none');
    let attrs: string = '';
    let marginLeft: number | undefined = paragraph.marginLeftPt;
    let indent: number | undefined = paragraph.indentPt;
    if (inList && marginLeft === undefined && indent === undefined) {
        marginLeft = 18 * (level + 1);
        indent = -18;
    }
    if (marginLeft !== undefined) {
        attrs += ' marL="' + emu(marginLeft) + '"';
    }
    if (paragraph.marginRightPt !== undefined) {
        attrs += ' marR="' + emu(paragraph.marginRightPt) + '"';
    }
    if (indent !== undefined) {
        attrs += ' indent="' + emu(indent) + '"';
    }
    if (level > 0) {
        attrs += ' lvl="' + level + '"';
    }
    const aligns: { [name: string]: string } = { left: 'l', center: 'ctr', right: 'r', justify: 'just' };
    if (paragraph.align !== undefined) {
        attrs += ' algn="' + aligns[paragraph.align] + '"';
    }
    let inner: string = '';
    if (paragraph.lineSpacingPercent !== undefined) {
        inner += '<a:lnSpc><a:spcPct val="' + Math.round(paragraph.lineSpacingPercent * 1000) + '"/></a:lnSpc>';
    } else if (paragraph.lineSpacingPt !== undefined) {
        inner += '<a:lnSpc><a:spcPts val="' + Math.round(paragraph.lineSpacingPt * 100) + '"/></a:lnSpc>';
    }
    if (paragraph.spaceBeforePt !== undefined) {
        inner += '<a:spcBef><a:spcPts val="' + Math.round(paragraph.spaceBeforePt * 100) + '"/></a:spcBef>';
    }
    if (paragraph.spaceAfterPt !== undefined) {
        inner += '<a:spcAft><a:spcPts val="' + Math.round(paragraph.spaceAfterPt * 100) + '"/></a:spcAft>';
    }
    if (paragraph.bullet !== undefined && paragraph.listLevel !== undefined) {
        inner += bulletXml(paragraph.bullet);
    } else if (placeholderBody && !inList) {
        inner += '<a:buNone/>';
    }
    let xml: string = '<a:p>' + (attrs.length + inner.length === 0 ? '' : '<a:pPr' + attrs + (inner.length === 0 ? '/>' : '>' + inner + '</a:pPr>'));
    for (let i: number = 0; i < paragraph.runs.length; i++) {
        const run: IrRun = paragraph.runs[i];
        let link: string | undefined = run.hyperlink;
        if (link !== undefined && !safeLink(link)) {
            diagnostics.add({
                code: 'odp.hyperlink.scheme', element: 'text:a', location, severity: 'dropped',
                message: 'Only http, https and mailto links are converted; the link was dropped and the text kept.'
            });
            link = undefined;
        }
        if (run.kind === 'lineBreak') {
            xml += '<a:br>' + runProperties(run.format, undefined, 'rPr', links) + '</a:br>';
        } else if (run.kind === 'field' && (run.field === 'slideNumber' || run.field === 'date' || run.field === 'time')) {
            const type: string = run.field === 'slideNumber' ? 'slidenum' : (run.field === 'date' ? 'datetime1' : 'datetime12');
            xml += '<a:fld id="{B6F15528-21DE-4FAA-801E-634DDDAF4B2B}" type="' + type + '">' + runProperties(run.format, undefined, 'rPr', links)
                + '<a:t>' + escapeText(stripInvalidXmlCharacters(run.text)) + '</a:t></a:fld>';
        } else {
            xml += '<a:r>' + runProperties(run.format, link, 'rPr', links) + '<a:t>' + escapeText(stripInvalidXmlCharacters(run.text)) + '</a:t></a:r>';
        }
    }
    if (paragraph.defaultFormat !== undefined && Object.keys(paragraph.defaultFormat).length > 0) {
        xml += runProperties(paragraph.defaultFormat, undefined, 'endParaRPr', undefined);
    }
    return xml + '</a:p>';
}

/**
 * Writes `a:bodyPr`.
 *
 * @param {IrTextBody | undefined} body - Body with frame properties.
 * @returns {string} The element.
 */
export function bodyPropertiesXml(body: IrTextBody | undefined): string {
    if (body === undefined) {
        return '<a:bodyPr/>';
    }
    let attrs: string = '';
    const anchors: { [name: string]: string } = { top: 't', middle: 'ctr', bottom: 'b' };
    if (body.anchor !== undefined) {
        attrs += ' anchor="' + anchors[body.anchor] + '"';
    }
    if (body.insetLeftPt !== undefined) {
        attrs += ' lIns="' + emu(body.insetLeftPt) + '"';
    }
    if (body.insetTopPt !== undefined) {
        attrs += ' tIns="' + emu(body.insetTopPt) + '"';
    }
    if (body.insetRightPt !== undefined) {
        attrs += ' rIns="' + emu(body.insetRightPt) + '"';
    }
    if (body.insetBottomPt !== undefined) {
        attrs += ' bIns="' + emu(body.insetBottomPt) + '"';
    }
    if (body.wrap !== undefined) {
        attrs += ' wrap="' + (body.wrap ? 'square' : 'none') + '"';
    }
    const fit: string = body.autoFit === 'shrink' ? '<a:normAutofit/>' : (body.autoFit === 'resizeShape' ? '<a:spAutoFit/>'
        : (body.autoFit === 'none' ? '<a:noAutofit/>' : ''));
    return fit.length === 0 ? '<a:bodyPr' + attrs + '/>' : '<a:bodyPr' + attrs + '>' + fit + '</a:bodyPr>';
}

/**
 * Writes a `p:txBody` (or `a:txBody` for table cells).
 *
 * @param {IrTextBody} body - The body.
 * @param {string} tag - `p:txBody` or `a:txBody`.
 * @param {boolean} placeholderBody - True for body placeholders, which would otherwise inherit bullets.
 * @param {LinkSink | undefined} links - Hyperlink sink of the owning part.
 * @param {DiagnosticsCollector} diagnostics - Collector.
 * @param {string} location - Location for diagnostics.
 * @returns {string} The element.
 */
export function textBodyXml(body: IrTextBody, tag: string, placeholderBody: boolean, links: LinkSink | undefined, diagnostics: DiagnosticsCollector,
                            location: string): string {
    let paragraphs: string = '';
    for (let i: number = 0; i < body.paragraphs.length; i++) {
        paragraphs += paragraphXml(body.paragraphs[i], placeholderBody, links, diagnostics, location);
    }
    return '<' + tag + '>' + bodyPropertiesXml(body) + '<a:lstStyle/>' + (paragraphs.length === 0 ? '<a:p/>' : paragraphs) + '</' + tag + '>';
}
