/**
 * Writes paragraphs, runs and lists as ODF 1.4 text (`text:p`, `text:span`, `text:list`).
 *
 * @remarks
 * Elements: ODF 1.4 Part 3 §5.1 `text:p`, §6.1.7 `text:span`, §6.1.2 white space (`text:s`,
 * `text:tab`, `text:line-break`), §6.4 `text:list`, §14.4 list level styles, §6.7 `text:a`, §7.5
 * `text:page-number`, `text:date`, `text:time`. Property names: §20 (`fo:*`, `style:text-*`).
 *
 * @packageDocumentation
 */
import { IrBullet, IrCharFormat, IrParagraph, IrRun, IrTextBody } from './ir';
import { escapeAttribute, escapeText, stripInvalidXmlCharacters } from './odf-xml';
import { AutoStyles } from './write-support';
import { formatPoints } from './units';

/** Collects `text:list-style` elements. */
export class ListStyles {
    private readonly items: string[] = [];

    /**
     * Adds a list style for a block of list paragraphs.
     *
     * @param {IrParagraph[]} block - Consecutive list paragraphs.
     * @returns {string} The style name.
     */
    add(block: IrParagraph[]): string {
        const byLevel: { [level: number]: IrBullet | undefined } = {};
        for (let i: number = 0; i < block.length; i++) {
            const level: number = block[i].listLevel || 0;
            if (byLevel[level] === undefined) {
                byLevel[level] = block[i].bullet;
            }
        }
        let xml: string = '';
        for (let level: number = 0; level < 10; level++) {
            const bullet: IrBullet = byLevel[level] || { kind: 'bullet' };
            const attrs: string = ' text:level="' + (level + 1) + '"';
            if (bullet.kind === 'number') {
                xml += '<text:list-level-style-number' + attrs + ' style:num-format="' + escapeAttribute(bullet.numFormat || '1') + '"'
                    + (bullet.suffix === undefined || bullet.suffix === '' ? '' : ' style:num-suffix="' + escapeAttribute(bullet.suffix) + '"')
                    + (bullet.startAt === undefined || level !== (block[0].listLevel || 0) ? '' : ' text:start-value="' + bullet.startAt + '"')
                    + '><style:list-level-properties/></text:list-level-style-number>';
            } else if (bullet.kind === 'none') {
                xml += '<text:list-level-style-number' + attrs + ' style:num-format=""><style:list-level-properties/></text:list-level-style-number>';
            } else {
                xml += '<text:list-level-style-bullet' + attrs + ' text:bullet-char="' + escapeAttribute(bullet.char || '\u2022')
                    + '"><style:list-level-properties/></text:list-level-style-bullet>';
            }
        }
        const name: string = 'L' + (this.items.length + 1);
        this.items.push('<text:list-style style:name="' + name + '">' + xml + '</text:list-style>');
        return name;
    }

    /**
     * Serializes the list styles.
     *
     * @returns {string} Style elements without a wrapper.
     */
    toXml(): string {
        return this.items.join('');
    }
}

/**
 * Text properties of a character format as an ODF property map.
 *
 * @param {IrCharFormat} format - Character format.
 * @returns {{ [key: string]: string }} Properties keyed `prefix:local`.
 */
export function textProperties(format: IrCharFormat): { [key: string]: string } {
    const props: { [key: string]: string } = {};
    if (format.bold !== undefined) {
        props['fo:font-weight'] = format.bold ? 'bold' : 'normal';
    }
    if (format.italic !== undefined) {
        props['fo:font-style'] = format.italic ? 'italic' : 'normal';
    }
    if (format.underline !== undefined) {
        props['style:text-underline-style'] = format.underline === 'none' ? 'none' : 'solid';
        if (format.underline !== 'none') {
            props['style:text-underline-type'] = format.underline;
            props['style:text-underline-width'] = 'auto';
            props['style:text-underline-color'] = 'font-color';
        }
    }
    if (format.strike !== undefined) {
        props['style:text-line-through-style'] = format.strike ? 'solid' : 'none';
    }
    if (format.sizePt !== undefined) {
        props['fo:font-size'] = formatPoints(format.sizePt);
    }
    if (format.fontName !== undefined) {
        props['fo:font-family'] = format.fontName;
    }
    if (format.colorHex !== undefined) {
        props['fo:color'] = '#' + format.colorHex;
    }
    if (format.highlightHex !== undefined) {
        props['fo:background-color'] = '#' + format.highlightHex;
    }
    if (format.baseline !== undefined) {
        props['style:text-position'] = (format.baseline === 'super' ? 'super' : 'sub') + ' 58%';
    }
    return props;
}

function paragraphProperties(paragraph: IrParagraph): { [key: string]: string } {
    const props: { [key: string]: string } = {};
    const aligns: { [name: string]: string } = { left: 'start', center: 'center', right: 'end', justify: 'justify' };
    if (paragraph.align !== undefined) {
        props['fo:text-align'] = aligns[paragraph.align];
    }
    const lengths: Array<[string, number | undefined]> = [
        ['fo:margin-left', paragraph.marginLeftPt], ['fo:margin-right', paragraph.marginRightPt], ['fo:text-indent', paragraph.indentPt],
        ['fo:margin-top', paragraph.spaceBeforePt], ['fo:margin-bottom', paragraph.spaceAfterPt]
    ];
    for (let i: number = 0; i < lengths.length; i++) {
        if (lengths[i][1] !== undefined) {
            props[lengths[i][0]] = formatPoints(lengths[i][1]);
        }
    }
    if (paragraph.lineSpacingPercent !== undefined) {
        props['fo:line-height'] = Math.round(paragraph.lineSpacingPercent * 100) / 100 + '%';
    } else if (paragraph.lineSpacingPt !== undefined) {
        props['fo:line-height'] = formatPoints(paragraph.lineSpacingPt);
    }
    return props;
}

function spacesToXml(text: string, atStart: boolean, atEnd: boolean): string {
    let xml: string = '';
    let plain: string = '';
    const flush: () => void = (): void => {
        if (plain.length > 0) {
            xml += escapeText(plain);
            plain = '';
        }
    };
    for (let i: number = 0; i < text.length; i++) {
        const ch: string = text.charAt(i);
        if (ch === ' ') {
            let end: number = i;
            while (end < text.length && text.charAt(end) === ' ') {
                end++;
            }
            const count: number = end - i;
            const leading: boolean = atStart && i === 0;
            const trailing: boolean = atEnd && end === text.length;
            if (count === 1 && !leading && !trailing) {
                plain += ' ';
            } else {
                flush();
                const extra: number = leading || trailing ? count : count - 1;
                xml += (leading || trailing ? '' : ' ') + '<text:s' + (extra > 1 ? ' text:c="' + extra + '"' : '') + '/>';
            }
            i = end - 1;
        } else if (ch === '\t') {
            flush();
            xml += '<text:tab/>';
        } else if (ch === '\n') {
            flush();
            xml += '<text:line-break/>';
        } else {
            plain += ch;
        }
    }
    flush();
    return xml;
}

function runToXml(run: IrRun, styles: AutoStyles, first: boolean, last: boolean): string {
    let inner: string;
    if (run.kind === 'lineBreak') {
        inner = '<text:line-break/>';
    } else if (run.kind === 'field' && run.field === 'slideNumber') {
        inner = '<text:page-number>' + escapeText(stripInvalidXmlCharacters(run.text)) + '</text:page-number>';
    } else if (run.kind === 'field' && run.field === 'date') {
        inner = '<text:date>' + escapeText(stripInvalidXmlCharacters(run.text)) + '</text:date>';
    } else if (run.kind === 'field' && run.field === 'time') {
        inner = '<text:time>' + escapeText(stripInvalidXmlCharacters(run.text)) + '</text:time>';
    } else {
        inner = spacesToXml(stripInvalidXmlCharacters(run.text), first, last);
    }
    if (inner.length === 0) {
        return '';
    }
    if (run.hyperlink !== undefined) {
        inner = '<text:a xlink:type="simple" xlink:href="' + escapeAttribute(run.hyperlink) + '">' + inner + '</text:a>';
    }
    const props: { [key: string]: string } = textProperties(run.format);
    if (Object.keys(props).length > 0) {
        // The span wraps the link: LibreOffice drops the text of a link that contains a span.
        inner = '<text:span text:style-name="' + styles.add('text', { 'text-properties': props }) + '">' + inner + '</text:span>';
    }
    return inner;
}

function paragraphToXml(paragraph: IrParagraph, styles: AutoStyles): string {
    const groups: { [group: string]: { [key: string]: string } } = { 'paragraph-properties': paragraphProperties(paragraph) };
    if (paragraph.defaultFormat !== undefined) {
        groups['text-properties'] = textProperties(paragraph.defaultFormat);
    }
    const name: string = styles.add('paragraph', groups);
    let inner: string = '';
    for (let i: number = 0; i < paragraph.runs.length; i++) {
        inner += runToXml(paragraph.runs[i], styles, i === 0, i === paragraph.runs.length - 1);
    }
    return inner.length === 0 ? '<text:p text:style-name="' + name + '"/>' : '<text:p text:style-name="' + name + '">' + inner + '</text:p>';
}

function isListParagraph(paragraph: IrParagraph): boolean {
    return paragraph.listLevel !== undefined && (paragraph.bullet === undefined || paragraph.bullet.kind !== 'none' || paragraph.listLevel > 0);
}

/**
 * Writes the paragraphs of a text body.
 *
 * @param {IrTextBody} body - The body.
 * @param {AutoStyles} styles - Automatic style table of the part being written.
 * @param {ListStyles} lists - List style table of the part being written.
 * @returns {string} Paragraph and list elements.
 */
export function textBodyToXml(body: IrTextBody, styles: AutoStyles, lists: ListStyles): string {
    let xml: string = '';
    let i: number = 0;
    while (i < body.paragraphs.length) {
        if (!isListParagraph(body.paragraphs[i])) {
            xml += paragraphToXml(body.paragraphs[i], styles);
            i++;
            continue;
        }
        const block: IrParagraph[] = [];
        while (i < body.paragraphs.length && isListParagraph(body.paragraphs[i])) {
            block.push(body.paragraphs[i]);
            i++;
        }
        const listName: string = lists.add(block);
        let depth: number = 0;
        for (let b: number = 0; b < block.length; b++) {
            const level: number = block[b].listLevel || 0;
            while (depth > level + 1) {
                xml += '</text:list-item></text:list>';
                depth--;
            }
            if (depth === level + 1) {
                xml += '</text:list-item><text:list-item>';
            }
            while (depth < level + 1) {
                xml += (depth === 0 ? '<text:list text:style-name="' + listName + '">' : '<text:list>') + '<text:list-item>';
                depth++;
            }
            xml += paragraphToXml(block[b], styles);
        }
        while (depth > 0) {
            xml += '</text:list-item></text:list>';
            depth--;
        }
    }
    return xml;
}
