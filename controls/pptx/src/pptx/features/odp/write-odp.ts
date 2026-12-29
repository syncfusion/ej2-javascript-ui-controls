/**
 * Writes the intermediate representation as an ODF 1.4 presentation package.
 *
 * @remarks
 * Package layout: ODF 1.4 Part 2 §3 (`mimetype` first and stored, `META-INF/manifest.xml`).
 * Document parts: Part 3 §3.1 (`office:document-content`, `office:document-styles`,
 * `office:document-meta`), §10.2.4 `draw:page`, §16.9 `style:master-page`, §16.19
 * `presentation:notes`, §17.25 `style:drawing-page-properties`. Every root writes
 * `office:version` (Part 3 §19.390) so the output validates against the 1.4 schema.
 *
 * Transitions use the legacy `presentation:transition-style` values listed in Part 3 §20.239,
 * because the SMIL values are defined outside the specification corpus.
 *
 * @packageDocumentation
 */
import { DiagnosticsCollector } from './diagnostics';
import { IrFill, IrMaster, IrPresentation, IrShape, IrSlide, IrTextBody, IrTransition } from './ir';
import { OdfPackageEntry, writeOdfPackage } from './odf-package';
import { escapeAttribute, escapeText } from './odf-xml';
import { formatPoints } from './units';
import { ShapeWriter, WriteSink } from './write-shapes';
import { ListStyles, textBodyToXml } from './write-text';
import { AutoStyles, buildManifest, DOCUMENT_NAMESPACES, ManifestFile, ODF_VERSION, XML_DECLARATION } from './write-support';

const SIDES: { [dir: string]: string } = { l: 'left', r: 'right', u: 'top', d: 'bottom' };

function transitionStyle(transition: IrTransition, diagnostics: DiagnosticsCollector, location: string): string | undefined {
    const side: string = SIDES[transition.direction || 'l'] || 'left';
    switch (transition.type) {
    case 'none':
        return undefined;
    case 'push':
        return 'move-from-' + side;
    case 'cover':
        return 'move-from-' + side;
    case 'wipe':
        return 'fade-from-' + side;
    case 'pull':
        return 'uncover-to-' + side;
    case 'split':
        return transition.direction === 'vert' ? 'open-vertical' : 'open-horizontal';
    case 'zoom':
        return transition.direction === 'out' ? 'fade-to-center' : 'fade-from-center';
    case 'random':
        return 'random';
    case 'fade':
        diagnostics.add({
            code: 'odp.transition.approximated', element: 'p:fade', location, severity: 'approximated',
            message: 'A fade is written as a dissolve; the legacy ODF transition list has no cross fade.'
        });
        return 'dissolve';
    default:
        return 'dissolve';
    }
}

function fillProperties(fill: IrFill | undefined): { [key: string]: string } {
    if (fill === undefined) {
        return {};
    }
    if (fill.kind === 'none') {
        return { 'draw:fill': 'none' };
    }
    const props: { [key: string]: string } = { 'draw:fill': 'solid' };
    if (fill.colorHex !== undefined) {
        props['draw:fill-color'] = '#' + fill.colorHex;
    }
    return props;
}

function pageStyleProperties(background: IrFill | undefined, slide: IrSlide | undefined, diagnostics: DiagnosticsCollector): { [key: string]: string } {
    const props: { [key: string]: string } = fillProperties(background);
    if (slide === undefined) {
        return props;
    }
    if (slide.hidden === true) {
        props['presentation:visibility'] = 'hidden';
    }
    if (slide.showMasterShapes === false) {
        props['presentation:background-objects-visible'] = 'false';
    }
    const transition: IrTransition | undefined = slide.transition;
    if (transition !== undefined) {
        const style: string | undefined = transitionStyle(transition, diagnostics, slide.name);
        if (style !== undefined) {
            props['presentation:transition-style'] = style;
        }
        if (transition.speed !== undefined) {
            props['presentation:transition-speed'] = transition.speed;
        }
        if (transition.advanceAfterSec !== undefined) {
            props['presentation:transition-type'] = transition.advanceOnClick === false ? 'automatic' : 'semi-automatic';
            props['presentation:duration'] = 'PT' + Math.round(transition.advanceAfterSec * 1000) / 1000 + 'S';
        }
    }
    return props;
}

function notesXml(slide: IrSlide, widthPt: number, heightPt: number, styles: AutoStyles, lists: ListStyles): string {
    if (slide.notes === undefined) {
        return '';
    }
    const body: IrTextBody = { paragraphs: [] };
    for (let i: number = 0; i < slide.notes.length; i++) {
        const shape: IrShape = slide.notes[i];
        if (shape.kind === 'text') {
            body.paragraphs.push(...shape.text.paragraphs);
        }
    }
    const thumbHeight: number = Math.round(468 * heightPt / widthPt * 100) / 100;
    const frameStyle: string = styles.add('graphic', { 'graphic-properties': { 'draw:fill': 'none', 'draw:stroke': 'none' } });
    return '<presentation:notes><draw:page-thumbnail draw:layer="layout" svg:width="468pt" svg:height="' + thumbHeight
        + 'pt" svg:x="36pt" svg:y="36pt" presentation:class="page"/>'
        + '<draw:frame draw:style-name="' + frameStyle + '" presentation:class="notes" svg:width="468pt" svg:height="288pt" svg:x="36pt" svg:y="396pt">'
        + '<draw:text-box>' + textBodyToXml(body, styles, lists) + '</draw:text-box></draw:frame></presentation:notes>';
}

/**
 * Builds an ODP package.
 *
 * @param {IrPresentation} presentation - The presentation to write.
 * @param {DiagnosticsCollector} diagnostics - Collector for constructs that are approximated.
 * @returns {Uint8Array} ODP package bytes.
 */
export function writeOdp(presentation: IrPresentation, diagnostics: DiagnosticsCollector): Uint8Array {
    const widthPt: number = presentation.widthPt || 720;
    const heightPt: number = presentation.heightPt || 405;
    const sink: WriteSink = { pictures: [], objects: [], diagnostics };
    const masters: IrMaster[] = presentation.masters.length > 0 ? presentation.masters : [{ name: 'Default', shapes: [] }];

    const masterStyles: AutoStyles = new AutoStyles('m');
    const masterLists: ListStyles = new ListStyles();
    const masterShapes: ShapeWriter = new ShapeWriter(masterStyles, masterLists, sink);
    let masterXml: string = '';
    for (let i: number = 0; i < masters.length; i++) {
        const pageStyle: string = masterStyles.add('drawing-page', { 'drawing-page-properties': pageStyleProperties(masters[i].background, undefined, diagnostics) });
        masterXml += '<style:master-page style:name="' + escapeAttribute(masters[i].name) + '" style:page-layout-name="PM1" draw:style-name="'
            + pageStyle + '">' + masterShapes.shapes(masters[i].shapes) + '</style:master-page>';
    }
    const pageLayout: string = '<style:page-layout style:name="PM1"><style:page-layout-properties fo:margin-top="0pt" fo:margin-bottom="0pt" '
        + 'fo:margin-left="0pt" fo:margin-right="0pt" fo:page-width="' + formatPoints(widthPt) + '" fo:page-height="' + formatPoints(heightPt)
        + '" style:print-orientation="' + (widthPt >= heightPt ? 'landscape' : 'portrait') + '"/></style:page-layout>';
    const stylesXml: string = XML_DECLARATION + '<office:document-styles' + DOCUMENT_NAMESPACES + ' office:version="' + ODF_VERSION + '">'
        + '<office:styles/>' // LibreOffice ignores the master pages and page size of a styles.xml without this element.
        + '<office:automatic-styles>' + pageLayout + masterStyles.toXml() + masterLists.toXml() + '</office:automatic-styles>'
        + '<office:master-styles>' + masterXml + '</office:master-styles></office:document-styles>';

    const styles: AutoStyles = new AutoStyles('a');
    const lists: ListStyles = new ListStyles();
    const writer: ShapeWriter = new ShapeWriter(styles, lists, sink);
    let pages: string = '';
    for (let i: number = 0; i < presentation.slides.length; i++) {
        const slide: IrSlide = presentation.slides[i];
        const pageStyle: string = styles.add('drawing-page', { 'drawing-page-properties': pageStyleProperties(slide.background, slide, diagnostics) });
        const master: string = slide.masterName !== undefined ? slide.masterName : masters[0].name;
        pages += '<draw:page draw:name="' + escapeAttribute(slide.name) + '" draw:style-name="' + pageStyle + '" draw:master-page-name="'
            + escapeAttribute(master) + '">' + writer.shapes(slide.shapes) + notesXml(slide, widthPt, heightPt, styles, lists) + '</draw:page>';
    }
    const contentXml: string = XML_DECLARATION + '<office:document-content' + DOCUMENT_NAMESPACES + ' office:version="' + ODF_VERSION + '">'
        + '<office:automatic-styles>' + styles.toXml() + lists.toXml() + '</office:automatic-styles>'
        + '<office:body><office:presentation>' + pages + '</office:presentation></office:body></office:document-content>';

    const metaParts: string[] = [
        '<meta:generator>@syncfusion/ej2-pptx</meta:generator>',
        presentation.title === undefined ? '' : '<dc:title>' + escapeText(presentation.title) + '</dc:title>',
        presentation.description === undefined ? '' : '<dc:description>' + escapeText(presentation.description) + '</dc:description>',
        presentation.subject === undefined ? '' : '<dc:subject>' + escapeText(presentation.subject) + '</dc:subject>',
        presentation.keywords === undefined ? '' : '<meta:keyword>' + escapeText(presentation.keywords) + '</meta:keyword>',
        presentation.author === undefined ? '' : '<meta:initial-creator>' + escapeText(presentation.author) + '</meta:initial-creator>',
        presentation.author === undefined ? '' : '<dc:creator>' + escapeText(presentation.author) + '</dc:creator>',
        presentation.created === undefined ? '' : '<meta:creation-date>' + escapeText(presentation.created.replace(/Z$/, '')) + '</meta:creation-date>',
        presentation.modified === undefined ? '' : '<dc:date>' + escapeText(presentation.modified.replace(/Z$/, '')) + '</dc:date>'
    ];
    const metaXml: string = XML_DECLARATION + '<office:document-meta' + DOCUMENT_NAMESPACES + ' office:version="' + ODF_VERSION + '">'
        + '<office:meta>' + metaParts.join('') + '</office:meta></office:document-meta>';

    const encoder: TextEncoder = new TextEncoder();
    const entries: OdfPackageEntry[] = [
        { name: 'content.xml', data: encoder.encode(contentXml) },
        { name: 'styles.xml', data: encoder.encode(stylesXml) },
        { name: 'meta.xml', data: encoder.encode(metaXml) }
    ];
    const manifest: ManifestFile[] = [
        { name: 'content.xml', mediaType: 'text/xml' }, { name: 'styles.xml', mediaType: 'text/xml' }, { name: 'meta.xml', mediaType: 'text/xml' }
    ];
    for (let i: number = 0; i < sink.pictures.length; i++) {
        entries.push({ name: sink.pictures[i].name, data: sink.pictures[i].data });
        manifest.push({ name: sink.pictures[i].name, mediaType: sink.pictures[i].mediaType });
    }
    for (let i: number = 0; i < sink.objects.length; i++) {
        entries.push({ name: sink.objects[i].name + '/content.xml', data: encoder.encode(sink.objects[i].xml) });
        manifest.push({ name: sink.objects[i].name + '/', mediaType: 'application/vnd.oasis.opendocument.chart' });
        manifest.push({ name: sink.objects[i].name + '/content.xml', mediaType: 'text/xml' });
    }
    entries.push({ name: 'META-INF/manifest.xml', data: encoder.encode(buildManifest(manifest)) });
    return writeOdfPackage(entries);
}
