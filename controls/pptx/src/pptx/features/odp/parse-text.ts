/**
 * Reads ODF text content (`text:p`, `text:h`, `text:list`) into paragraphs.
 *
 * @remarks
 * White space follows ODF 1.4 Part 3 §6.1.2: tab, carriage return and line feed become spaces,
 * runs of spaces collapse to one, leading and trailing spaces of a paragraph are removed, and
 * `text:s`, `text:tab` and `text:line-break` supply the white space that stays. Paragraph and
 * span formatting come from {@link StyleRegistry}. Unknown inline elements keep their text and are
 * reported.
 *
 * @packageDocumentation
 */
import { OoxmlElement } from '../../core/xml/index';
import { DiagnosticsCollector } from './diagnostics';
import { IrBullet, IrCharFormat, IrParagraph, IrRun, IrTextBody } from './ir';
import { NS_DRAW, NS_PRESENTATION, NS_TEXT, NS_XLINK } from './odf-namespaces';
import { attr } from './odf-xml';
import { readCharFormat, readParagraphProperties } from './read-format';
import { ListLevelStyle, StyleRegistry } from './style-registry';

const EXPLICIT_SPACE: string = '\uE000';
const EXPLICIT_TAB: string = '\uE001';

/** Properties inherited from the frame style (graphic or presentation family). */
export interface TextBase {
    text: { [key: string]: string };
    paragraph: { [key: string]: string };
}

interface ParagraphContext {
    registry: StyleRegistry;
    diagnostics: DiagnosticsCollector;
    location: string;
    base: TextBase;
}

/** `over` comes from {@link readCharFormat}, which only sets properties that are present. */
function mergeFormat(base: IrCharFormat, over: IrCharFormat): IrCharFormat {
    return Object.assign({}, base, over);
}

const FIELD_ELEMENTS: { [key: string]: IrRun['field'] } = {
    'page-number': 'slideNumber',
    'date': 'date',
    'time': 'time'
};

const PRESENTATION_FIELDS: { [key: string]: IrRun['field'] } = {
    'footer': 'footer',
    'header': 'header',
    'date-time': 'date'
};

function textOf(element: OoxmlElement): string {
    let text: string = '';
    for (let i: number = 0; i < element.children.length; i++) {
        const node: OoxmlElement | { kind: 'text'; text: string } = element.children[i];
        text += node.kind === 'text' ? node.text : textOf(node);
    }
    return text;
}

function walkInline(element: OoxmlElement, format: IrCharFormat, hyperlink: string | undefined, runs: IrRun[],
                    context: ParagraphContext): void {
    for (let i: number = 0; i < element.children.length; i++) {
        const node: OoxmlElement | { kind: 'text'; text: string } = element.children[i];
        if (node.kind === 'text') {
            runs.push({ kind: 'text', text: node.text.replace(/[\t\r\n]/g, ' '), format, hyperlink });
            continue;
        }
        if (node.namespaceUri === NS_TEXT) {
            const name: string = node.localName;
            if (name === 'span' || name === 'a') {
                let inner: IrCharFormat = format;
                const styleName: string | undefined = attr(node, NS_TEXT, 'style-name');
                if (styleName !== undefined) {
                    inner = mergeFormat(format, readCharFormat(context.registry.resolve('text', styleName, 'text-properties'),
                                                               context.diagnostics, context.location));
                }
                const link: string | undefined = name === 'a' ? attr(node, NS_XLINK, 'href') : hyperlink;
                walkInline(node, inner, link, runs, context);
            } else if (name === 's') {
                const count: number = parseInt(attr(node, NS_TEXT, 'c') || '1', 10);
                let spaces: string = '';
                for (let n: number = 0; n < (isNaN(count) || count < 1 ? 1 : count); n++) {
                    spaces += EXPLICIT_SPACE;
                }
                runs.push({ kind: 'text', text: spaces, format, hyperlink });
            } else if (name === 'tab') {
                runs.push({ kind: 'text', text: EXPLICIT_TAB, format, hyperlink });
            } else if (name === 'line-break') {
                runs.push({ kind: 'lineBreak', text: '', format, hyperlink });
            } else if (FIELD_ELEMENTS[name] !== undefined) {
                runs.push({ kind: 'field', text: textOf(node), format, hyperlink, field: FIELD_ELEMENTS[name] });
            } else {
                context.diagnostics.add({
                    code: 'odp.text.unsupported-element', element: 'text:' + name, location: context.location, severity: 'approximated',
                    message: 'The inline element text:' + name + ' is not converted; its text was kept as plain text.'
                });
                walkInline(node, format, hyperlink, runs, context);
            }
        } else if (node.namespaceUri === NS_PRESENTATION && PRESENTATION_FIELDS[node.localName] !== undefined) {
            runs.push({ kind: 'field', text: textOf(node), format, hyperlink, field: PRESENTATION_FIELDS[node.localName] });
        } else {
            context.diagnostics.add({
                code: 'odp.text.unsupported-element', element: node.localName, location: context.location, severity: 'approximated',
                message: 'The inline element ' + node.localName + ' is not converted; its text was kept as plain text.'
            });
            walkInline(node, format, hyperlink, runs, context);
        }
    }
}

function collapse(runs: IrRun[]): IrRun[] {
    let previousSpace: boolean = true;
    for (let i: number = 0; i < runs.length; i++) {
        const run: IrRun = runs[i];
        if (run.kind !== 'text') {
            previousSpace = false;
            continue;
        }
        let out: string = '';
        for (let c: number = 0; c < run.text.length; c++) {
            const ch: string = run.text.charAt(c);
            if (ch === ' ') {
                if (!previousSpace) {
                    out += ch;
                    previousSpace = true;
                }
            } else {
                out += ch;
                previousSpace = false;
            }
        }
        run.text = out;
    }
    for (let i: number = runs.length - 1; i >= 0; i--) {
        const run: IrRun = runs[i];
        if (run.kind !== 'text') {
            break;
        }
        run.text = run.text.replace(/ +$/, '');
        if (run.text.length > 0) {
            break;
        }
    }
    const kept: IrRun[] = [];
    for (let i: number = 0; i < runs.length; i++) {
        const run: IrRun = runs[i];
        if (run.kind === 'text') {
            run.text = run.text.split(EXPLICIT_SPACE).join(' ').split(EXPLICIT_TAB).join('\t');
            if (run.text.length === 0) {
                continue;
            }
        }
        kept.push(run);
    }
    return kept;
}

function bulletFor(level: ListLevelStyle | undefined): IrBullet | undefined {
    if (level === undefined) {
        return undefined;
    }
    if (level.kind === 'bullet') {
        return level.char === undefined ? { kind: 'bullet' } : { kind: 'bullet', char: level.char };
    }
    if (level.kind === 'number') {
        const bullet: IrBullet = { kind: 'number' };
        if (level.numFormat !== undefined) {
            bullet.numFormat = level.numFormat;
        }
        if (level.suffix !== undefined) {
            bullet.suffix = level.suffix;
        }
        if (level.startAt !== undefined) {
            bullet.startAt = level.startAt;
        }
        return bullet;
    }
    return level.kind === 'none' ? { kind: 'none' } : { kind: 'bullet' };
}

function readParagraph(element: OoxmlElement, listStyle: string | undefined, listLevel: number | undefined,
                       context: ParagraphContext): IrParagraph {
    const styleName: string | undefined = attr(element, NS_TEXT, 'style-name');
    const paragraph: IrParagraph = {
        runs: [],
        defaultFormat: readCharFormat(Object.assign({}, context.base.text, context.registry.resolve('paragraph', styleName, 'text-properties')),
                                      context.diagnostics, context.location)
    };
    readParagraphProperties(paragraph, Object.assign({}, context.base.paragraph, context.registry.resolve('paragraph', styleName, 'paragraph-properties')),
                            context.diagnostics, context.location);
    if (listLevel !== undefined) {
        paragraph.listLevel = listLevel;
        const bullet: IrBullet | undefined = listStyle === undefined ? undefined
            : bulletFor(context.registry.listLevel(listStyle, listLevel + 1));
        if (bullet !== undefined) {
            paragraph.bullet = bullet;
        }
    }
    const runs: IrRun[] = [];
    walkInline(element, paragraph.defaultFormat || {}, undefined, runs, context);
    paragraph.runs = collapse(runs);
    return paragraph;
}

function readBlock(container: OoxmlElement, listStyle: string | undefined, listLevel: number | undefined,
                   paragraphs: IrParagraph[], context: ParagraphContext): void {
    for (let i: number = 0; i < container.children.length; i++) {
        const node: OoxmlElement | { kind: 'text'; text: string } = container.children[i];
        if (node.kind !== 'element') {
            continue;
        }
        if (node.namespaceUri === NS_TEXT && (node.localName === 'p' || node.localName === 'h')) {
            paragraphs.push(readParagraph(node, listStyle, listLevel, context));
        } else if (node.namespaceUri === NS_TEXT && node.localName === 'list') {
            const style: string | undefined = attr(node, NS_TEXT, 'style-name') || listStyle;
            readBlock(node, style, listLevel === undefined ? 0 : listLevel + 1, paragraphs, context);
        } else if (node.namespaceUri === NS_TEXT && (node.localName === 'list-item' || node.localName === 'list-header'
                   || node.localName === 'section')) {
            readBlock(node, listStyle, listLevel, paragraphs, context);
        } else if (node.namespaceUri === NS_DRAW && node.localName !== 'enhanced-geometry' && node.localName !== 'glue-point') {
            context.diagnostics.add({
                code: 'odp.text.nested-shape', element: 'draw:' + node.localName, location: context.location, severity: 'dropped',
                message: 'A shape nested inside a text box is not converted.'
            });
        }
    }
}

/**
 * Reads the paragraphs of a text container such as `draw:text-box`.
 *
 * @param {OoxmlElement} container - Element holding `text:p`, `text:h` and `text:list`.
 * @param {StyleRegistry} registry - Styles of the document.
 * @param {DiagnosticsCollector} diagnostics - Collector for unsupported constructs.
 * @param {string} location - Location text for diagnostics.
 * @param {TextBase} base - Optional properties from the frame style, applied below the paragraph style.
 * @returns {IrTextBody} The text body. Frame-level properties are filled in by the caller.
 */
export function parseTextBody(container: OoxmlElement, registry: StyleRegistry, diagnostics: DiagnosticsCollector,
                              location: string, base?: TextBase): IrTextBody {
    const paragraphs: IrParagraph[] = [];
    readBlock(container, undefined, undefined, paragraphs, { registry, diagnostics, location, base: base || { text: {}, paragraph: {} } });
    return { paragraphs };
}
