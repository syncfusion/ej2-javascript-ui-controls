/**
 * Chart feature registration.
 *
 * Registers:
 * 1. appendChart() method on Paragraph.prototype
 * 2. Chart parsing handler (stub for Phase 2)
 * 3. Chart serialization handler (stub for Phase 2)
 *
 * No async loader required - static Workbook import is used internally.
 *
 * @private
 */

import { OpenXmlElement } from '../../core/xml/index';
import { featureId, registerFeature } from '../../core/registry/index';
import { Paragraph, setAppendChartFactory } from '../document/paragraph';
import { appendChartImpl } from './paragraph-append-chart';
import { ChartType } from '@syncfusion/ej2-xlsx';
import { Chart } from './chart';
import { GroupShape } from '../drawing/drawing-shape';
import { ChartPackagePart } from './chart-package';
import { registerFeatureMaterializeHandler, visitParagraphsInDocumentOrder } from '../../core/registry/index';
import { maxDocPrIdInDocument } from '../drawing/parse-register';
import { officeDocumentPartName, OpcPackage } from '../../core/opc/package';
import { partName, PartName } from '../../core/opc/part-name';
import { registerFeaturePackagePartHandler } from '../../core/registry/package-part-handlers';
import { registerFeatureRunLeafHandler } from '../../core/registry/run-leaf-handlers';
import { FeatureRunParagraphItem, ParagraphItem } from '../document/text-range';
import { ChartRunLeaf, loadChart, loadChartFromGroupFrame, parseChartDrawing } from './chart-load';
import { WordDocument } from '../document/document';
import { FeatureId } from '../../core/registry/feature-registry';
import { InlineContentControl } from '../content-controls/index';
import { wmlElement } from '../document/wml';


const CHARTS: FeatureId = featureId('charts');

let registered: boolean = false;

/**
 * Registers the chart feature with the document model.
 *
 * @returns {void} Nothing is returned.
 * @remarks
 * Binds {@link Paragraph.appendChart} to the {@link Paragraph} class.
 * Charts work without calling this method; call it to make the registration explicit. Calling it more than once has no effect.
 *
 * @example
 * ```typescript
 * registerChartsFeature();
 * const doc = WordDocument.create();
 * const paragraph = doc.sections[0].body.appendParagraph();
 * const chart = paragraph.appendChart(ChartType.ColumnClustered, 500, 300);
 * ```
 *
 * @private
 */
export function registerChartsFeature(): void {
    if (registered) {
        return;
    }
    registered = true;

    // Register with feature registry
    registerFeature({ id: CHARTS });

    registerFeatureRunLeafHandler({
        featureId: CHARTS,
        wmlLocalName: 'drawing',
        tryParse: parseChartDrawing
    }, { prepend: true });
    registerFeaturePackagePartHandler({
        featureId: CHARTS,
        loadParts(): ChartPackagePart & { afterMainDocumentLoad(document: WordDocument): void } {
            const part: ChartPackagePart = new ChartPackagePart([], partName('/word/document.xml'), 1);
            return Object.assign(part, { afterMainDocumentLoad: hydrateLoadedCharts });
        }
    });
    registerFeatureMaterializeHandler({
        featureId: CHARTS,
        materialize(document: WordDocument): void {
            const charts: Chart[] = [];
            visitParagraphsInDocumentOrder(document, (paragraph: Paragraph) => {
                collectCharts(paragraph.items.toArray(), charts);
            });
            const live: Set<number> = new Set<number>();
            charts.forEach((c: Chart) => { if (c.packageIndex !== undefined) { live.add(c.packageIndex); } });
            const removed: number[] = [];
            const loaded: Set<number> = loadedChartIndexes.get(document);
            if (loaded !== undefined) {
                loaded.forEach((n: number) => { if (!live.has(n)) { removed.push(n); } });
            }
            document.setFeaturePart(
                CHARTS,
                new ChartPackagePart(
                    charts,
                    officeDocumentPartName(document.opcPackage()),
                    Math.max(maxDocPrIdInDocument(document), ...charts.map((c: Chart) => c.docPrId)) + 1,
                    removed
                )
            );
        }
    });

    // Bind appendChart() to Paragraph.prototype
    bindAppendChartMethod();
}

/**
 * Collects the charts of a list of paragraph items, including those inside inline content controls.
 *
 * @param {ParagraphItem[]} items - The paragraph items.
 * @param {Chart[]} charts - The charts found so far.
 * @returns {void} Nothing is returned.
 * @private
 */
function collectCharts(items: ParagraphItem[], charts: Chart[]): void {
    items.forEach((item: ParagraphItem) => {
        if (item instanceof Chart) {
            charts.push(item);
            return;
        }
        if (item instanceof InlineContentControl) {
            collectCharts(item.paragraphItems.toArray(), charts);
            return;
        }
        // A chart can also be a child of a group shape.
        collectGroupedCharts(item instanceof FeatureRunParagraphItem ? item.value : item, charts);
    });
}

/**
 * Collects the charts that are children of a group shape, at any depth.
 *
 * @param {unknown} item - A paragraph item or the value of a feature run item.
 * @param {Chart[]} found - The charts found so far.
 * @returns {void} Nothing is returned.
 * @private
 */
function collectGroupedCharts(item: unknown, found: Chart[]): void {
    if (!(item instanceof GroupShape)) {
        return;
    }
    for (const child of item.children()) {
        if (child instanceof Chart) {
            if (found.indexOf(child) < 0) {
                found.push(child);
            }
        } else {
            collectGroupedCharts(child, found);
        }
    }
}

/**
 * Turns the chart frames of a loaded group (and of its nested groups) into live charts.
 *
 * @param {unknown} item - A paragraph item or the value of a feature run item.
 * @param {OpcPackage} pkg - The package.
 * @param {PartName} main - The main document part.
 * @param {Set<number>} loaded - The package indexes of the charts loaded from the file.
 * @returns {void} Nothing is returned.
 * @private
 */
function adoptGroupedCharts(item: unknown, pkg: OpcPackage, main: PartName, loaded: Set<number>): void {
    if (!(item instanceof GroupShape)) {
        return;
    }
    item.adoptChartFrames((frame: OpenXmlElement): Chart | undefined => {
        let chart: Chart | undefined;
        try {
            chart = loadChartFromGroupFrame(frame, pkg, main);
        } catch (e) {
            chart = undefined;
        }
        if (chart !== undefined && chart.packageIndex !== undefined) {
            loaded.add(chart.packageIndex);
        }
        return chart;
    });
    for (const child of item.children()) {
        adoptGroupedCharts(child, pkg, main, loaded);
    }
}

/**
 * Replace preserved chart drawings with live charts after a document is opened.
 * A chart whose parts cannot be read keeps its preserved drawing.
 *
 * @private
 */
const loadedChartIndexes: WeakMap<WordDocument, Set<number>> = new WeakMap();

function hydrateLoadedCharts(document: WordDocument): void {
    const loaded: Set<number> = new Set<number>();
    loadedChartIndexes.set(document, loaded);
    const pkg: OpcPackage = document.opcPackage();
    const main: PartName = officeDocumentPartName(pkg);
    visitParagraphsInDocumentOrder(document, (paragraph: Paragraph) => {
        const next: ParagraphItem[] | undefined = hydrateItems(paragraph.items.toArray(), pkg, main, loaded);
        if (next !== undefined) {
            paragraph.hydrateItems(next);
        }
    });
}

/**
 * Replaces the preserved chart drawings of a list of items, and of the inline content controls in it.
 *
 * @param {ParagraphItem[]} items - The items.
 * @param {OpcPackage} pkg - The package.
 * @param {PartName} main - The main document part.
 * @param {Set<number>} loaded - The package indexes of the charts loaded from the file.
 * @returns {ParagraphItem[] | undefined} The new item list, or undefined when nothing changed.
 * @private
 */
function hydrateItems(items: ParagraphItem[], pkg: OpcPackage, main: PartName, loaded: Set<number>): ParagraphItem[] | undefined {
    // The charts of a group are typed children of the group.
    for (const entry of items) {
        adoptGroupedCharts(entry instanceof FeatureRunParagraphItem ? entry.value : entry, pkg, main, loaded);
    }
    let changed: boolean = false;
    const next: ParagraphItem[] = items.map((item: ParagraphItem) => {
        if (item instanceof InlineContentControl) {
            const inner: ParagraphItem[] | undefined = hydrateItems(item.paragraphItems.toArray(), pkg, main, loaded);
            if (inner !== undefined) {
                item.paragraphItems.hydrate(inner);
            }
            return item;
        }
        if (item instanceof FeatureRunParagraphItem && item.featureId === CHARTS && item.value instanceof ChartRunLeaf) {
            let chart: Chart | undefined;
            try {
                chart = loadChart(item.value, pkg, main);
            } catch (e) {
                chart = undefined;
            }
            if (chart !== undefined) {
                changed = true;
                const rPrChildren: OpenXmlElement[] = item.wireGroup.characterFormat.buildRPrChildren();
                chart.adoptRunContent(item.wireGroup.extraAttributes, [
                    ...(rPrChildren.length > 0 ? [wmlElement('rPr', { children: rPrChildren })] : []),
                    ...item.wireGroup.renderMarkersBefore(item)
                ]);
                // The live chart takes over the tracked changes of the preserved drawing run.
                for (const revision of item.listRevisionsInternal()) {
                    chart.addContentRevision(revision);
                    if (revision.replaceMember !== undefined) {
                        revision.replaceMember(item, chart);
                    }
                }
                if (chart.packageIndex !== undefined) {
                    loaded.add(chart.packageIndex);
                }
                return chart;
            }
        }
        return item;
    });
    return changed ? next : undefined;
}

/**
 * Bind appendChart() method to Paragraph.prototype.
 *
 * @returns {void} Nothing is returned.
 * @private
 */
function bindAppendChartMethod(): void {
    setAppendChartFactory(appendChartImpl);
    Object.defineProperty(Paragraph.prototype, 'appendChart', {
        value(
            this: Paragraph,
            chartType: ChartType,
            width: number,
            height: number
        ): Chart {
            return appendChartImpl(this, chartType, width, height);
        },
        writable: true,
        configurable: true,
        enumerable: false
    });
}

/**
 * Reset charts feature (test cleanup).
 *
 * @returns {void} Nothing is returned.
 * @private
 */
export function resetChartsFeatureForTests(): void {
    registered = false;
}

registerChartsFeature();
