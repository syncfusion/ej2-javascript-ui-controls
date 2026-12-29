/**
 * Outlines of the preset shapes: the shape while it is being dragged out, and the small icon of each shape in the Shapes gallery.
 *
 * @module @syncfusion/ej2-pptxeditor/editing
 *
 * Both draw the geometry the slide renderer paints (`evaluateBasicPreset`, the batch tables and `routeConnector`), so the shape in the
 * gallery and under the pointer is the shape that will be inserted, and no icon has to be drawn by hand for each of the shapes.
 */

import { evaluateBasicPreset, evaluateBatchBPreset, evaluateBatchCPreset, routeConnector } from '../../render';
import { ShapePreset } from './preset-list';

/** Side of the square the gallery icons are drawn in. */
const ICON_SIZE: number = 24;

/** Size of the drawing area of an icon (inside the square), tall shapes and wide shapes. */
const ICON_BOX: number = 18;
const ICON_WIDE_HEIGHT: number = 12;

/**
 * One path of a preset shape as it is drawn: its data, how it is filled and whether it is outlined (a shape is made of several paths; the
 * shaded faces of a cube or the top of a can are filled only, a bracket is outlined only).
 *
 * @private
 */
export interface PreviewPath {
    /** SVG path data. */
    readonly d: string;
    /** Fill mode of the definition: `norm`, `none`, `lighten`, `lightenLess`, `darken`, `darkenLess`. */
    readonly fill: string;
    /** Whether the path is outlined. */
    readonly stroke: boolean;
}

/**
 * The paths of a closed preset shape at a size, with their fill modes and outline flags.
 *
 * @param {string} prst - OOXML preset name (`rect`, `star5`, ...)
 * @param {number} widthPt - Width in points
 * @param {number} heightPt - Height in points
 * @returns {PreviewPath[]} The paths (empty when the preset has no outline)
 * @private
 */
export function presetPreviewShape(prst: string, widthPt: number, heightPt: number): PreviewPath[] {
    if (!prst || widthPt <= 0 || heightPt <= 0) {
        return [];
    }
    const basic: ReturnType<typeof evaluateBasicPreset> = evaluateBasicPreset(prst, widthPt, heightPt, {});
    if (basic && basic.path) {
        return [{ d: basic.path, fill: 'norm', stroke: true }];
    }
    const batch: ReturnType<typeof evaluateBatchBPreset> = evaluateBatchBPreset(prst, widthPt, heightPt, {}) ||
        evaluateBatchCPreset(prst, widthPt, heightPt, {});
    return batch ?
        batch.paths.filter((path: { readonly path: string }): boolean => path.path.length > 0)
            .map((path: { readonly path: string; readonly fill: string; readonly stroke: boolean }): PreviewPath =>
                ({ d: path.path, fill: path.fill, stroke: path.stroke })) : [];
}

/**
 * SVG path data of the outlined paths of a closed preset shape at a size.
 *
 * @param {string} prst - OOXML preset name (`rect`, `star5`, ...)
 * @param {number} widthPt - Width in points
 * @param {number} heightPt - Height in points
 * @returns {string[]} Path data (empty when the preset has no outline)
 * @private
 */
export function presetPreviewPaths(prst: string, widthPt: number, heightPt: number): string[] {
    return presetPreviewShape(prst, widthPt, heightPt).filter((path: PreviewPath): boolean => path.stroke)
        .map((path: PreviewPath): string => path.d);
}

/**
 * SVG path data of an elbow or curved connector from the top-left to the bottom-right corner of a box.
 *
 * @param {string} prst - `bentConnector3` or `curvedConnector3`
 * @param {number} widthPt - Width in points
 * @param {number} heightPt - Height in points
 * @returns {string | undefined} Path data
 * @private
 */
export function connectorPreviewPath(prst: string, widthPt: number, heightPt: number): string | undefined {
    if (widthPt <= 0 || heightPt <= 0) {
        return undefined;
    }
    const route: ReturnType<typeof routeConnector> = routeConnector(prst, widthPt, heightPt, {});
    return route && route.path ? route.path : undefined;
}

/**
 * The gallery icon of a preset as SVG markup (an outline in the current text colour, as PowerPoint draws them).
 *
 * @param {ShapePreset} preset - The preset
 * @returns {string} Markup of an `svg` element
 * @private
 */
export function presetIconMarkup(preset: ShapePreset): string {
    const open: string = '<svg xmlns="http://www.w3.org/2000/svg" width="' + ICON_SIZE + '" height="' + ICON_SIZE + '" viewBox="0 0 ' +
        ICON_SIZE + ' ' + ICON_SIZE + '" aria-hidden="true" focusable="false">';
    const stroke: string = 'fill="none" stroke="currentColor" stroke-width="1.1" stroke-linejoin="round" stroke-linecap="round"';
    if (preset.kind === 'textbox') {
        return open + '<path ' + stroke + ' stroke-dasharray="2 1.6" d="M3.5 3.5h17v17h-17z"/>' +
            '<path ' + stroke + ' d="M8 17l4-10 4 10M9.4 13.6h5.2"/></svg>';
    }
    if (preset.kind === 'line') {
        return open + lineIconBody(preset, stroke) + '</svg>';
    }
    const width: number = preset.tall ? ICON_WIDE_HEIGHT : ICON_BOX;
    const height: number = preset.wide ? ICON_WIDE_HEIGHT : ICON_BOX;
    // An icon outlines the box of a no-border callout and the faces of a curved arrow, which the shape itself draws without an outline
    // (the open outline path of a curved arrow only repeats their edges and crosses them in a small icon), as PowerPoint's gallery does.
    const curved: boolean = preset.prst.indexOf('curved') === 0;
    const callout: boolean = preset.prst.indexOf('allout') > 0;
    const paths: string[] = presetPreviewShape(preset.prst, width, height)
        .filter((path: PreviewPath): boolean => (curved || callout) ? path.fill !== 'none' || (callout && path.stroke) : path.stroke)
        .map((path: PreviewPath): string => path.d);
    // Some shapes draw outside their box (the leader line of a callout); the icon shows the whole drawing, scaled to fit.
    const box: { x0: number; y0: number; x1: number; y1: number } = boundsOf(paths, width, height);
    const drawnWidth: number = Math.max(box.x1 - box.x0, 0.01);
    const drawnHeight: number = Math.max(box.y1 - box.y0, 0.01);
    const scale: number = Math.min(1, ICON_BOX / drawnWidth, ICON_BOX / drawnHeight);
    const x: number = (ICON_SIZE - drawnWidth * scale) / 2 - box.x0 * scale;
    const y: number = (ICON_SIZE - drawnHeight * scale) / 2 - box.y0 * scale;
    return open + '<g transform="translate(' + x.toFixed(3) + ' ' + y.toFixed(3) + ') scale(' + scale.toFixed(4) + ')">' +
        paths.map((d: string): string => '<path ' + stroke + ' d="' + d + '"/>').join('') + '</g></svg>';
}

/**
 * The box a drawing occupies, read from the end points of the segments of its path data (a curve counts by its end point, an arc by its
 * end point; the shape's own box is always included).
 *
 * @param {string[]} paths - Path data
 * @param {number} width - Width of the shape box
 * @param {number} height - Height of the shape box
 * @returns {object} Left, top, right and bottom (at least the shape box)
 */
function boundsOf(paths: string[], width: number, height: number): { x0: number; y0: number; x1: number; y1: number } {
    const box: { x0: number; y0: number; x1: number; y1: number } = { x0: 0, y0: 0, x1: width, y1: height };
    paths.forEach((d: string): void => {
        const tokens: string[] = d.match(/[A-Za-z]|-?\d*\.?\d+(?:e-?\d+)?/g) || [];
        let command: string = '';
        let numbers: number[] = [];
        const flush: () => void = (): void => {
            // Points are pairs of numbers; an arc has five more numbers before its end point.
            const keep: (i: number) => boolean = command === 'A' ? (i: number): boolean => i % 7 >= 5 :
                command === 'C' ? (i: number): boolean => i % 6 >= 4 : command === 'Q' ? (i: number): boolean => i % 4 >= 2 :
                    (): boolean => true;
            const points: number[] = numbers.filter((_n: number, i: number): boolean => keep(i));
            for (let i: number = 0; i + 1 < points.length; i += 2) {
                box.x0 = Math.min(box.x0, points[i]);
                box.x1 = Math.max(box.x1, points[i]);
                box.y0 = Math.min(box.y0, points[i + 1]);
                box.y1 = Math.max(box.y1, points[i + 1]);
            }
            numbers = [];
        };
        tokens.forEach((token: string): void => {
            if (/[A-Za-z]/.test(token)) {
                flush();
                command = token;
            } else {
                numbers.push(Number(token));
            }
        });
        flush();
    });
    return box;
}

/**
 * The drawing of a line or connector icon: a diagonal, an elbow or a curve from the lower left to the upper right, with arrow heads.
 *
 * @param {ShapePreset} preset - A preset of kind `line`
 * @param {string} stroke - Stroke attributes
 * @returns {string} SVG markup of the contents
 */
function lineIconBody(preset: ShapePreset, stroke: string): string {
    const a: number[] = [3.5, 20.5];
    const b: number[] = [20.5, 3.5];
    let d: string;
    let startDirection: number;
    let endDirection: number;
    if (preset.connector === 'elbow') {
        d = 'M' + a[0] + ' ' + a[1] + 'H12V' + b[1] + 'H' + b[0];
        startDirection = Math.PI;
        endDirection = 0;
    } else if (preset.connector === 'curved') {
        // Level ends, so an arrow head lies along the line instead of beside the steep middle of the curve.
        d = 'M' + a[0] + ' ' + a[1] + 'H6.5C12 ' + a[1] + ' 12 ' + b[1] + ' 17.5 ' + b[1] + 'H' + b[0];
        startDirection = Math.PI;
        endDirection = 0;
    } else {
        d = 'M' + a[0] + ' ' + a[1] + 'L' + b[0] + ' ' + b[1];
        startDirection = Math.atan2(a[1] - b[1], a[0] - b[0]);
        endDirection = Math.atan2(b[1] - a[1], b[0] - a[0]);
    }
    let body: string = '<path ' + stroke + ' d="' + d + '"/>';
    const head: (point: number[], direction: number) => string = (point: number[], direction: number): string => {
        const length: number = 4.5;
        const spread: number = 0.5;
        const p1: string = (point[0] - length * Math.cos(direction - spread)).toFixed(2) + ' ' + (point[1] - length * Math.sin(direction - spread)).toFixed(2);
        const p2: string = (point[0] - length * Math.cos(direction + spread)).toFixed(2) + ' ' + (point[1] - length * Math.sin(direction + spread)).toFixed(2);
        return '<path fill="currentColor" stroke="currentColor" stroke-width="0.6" stroke-linejoin="round" d="M' +
            point[0] + ' ' + point[1] + 'L' + p1 + 'L' + p2 + 'Z"/>';
    };
    if (preset.startArrow) {
        body += head(a, startDirection);
    }
    if (preset.endArrow) {
        body += head(b, endDirection);
    }
    return body;
}
