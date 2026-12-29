/**
 * Built-in inline SVG icon set of the primitives. Each icon is a fixed list of path data in this file, drawn on a
 * 16 × 16 grid with `currentColor`; no user data ever reaches the SVG.
 */

/**
 * Name of a built-in status icon, one per `ExecutionStatus`.
 */
export type PrimitiveStatusIconName = 'status-queued' | 'status-running' | 'status-waiting' | 'status-paused' | 'status-failed' |
'status-completed' | 'status-cancelled';

/**
 * Name of a built-in icon.
 */
export type PrimitiveIconName = 'tool' | 'chevron' | 'retry' | 'cancel' | 'check' | 'error' | 'warning' | 'pause' | 'play' |
'arrow-right' | 'clock' | 'external' | 'circle' | 'shield' | 'edit' | 'file' | 'lock' | 'eye' | 'bulb' | 'globe' | 'code' |
'attach' | 'mic' | 'send' | 'stop' | 'upload' | 'image' | 'close' | 'more' |
'plus' | 'search' | 'pin' | 'branch' | 'archive' | 'trash' | 'download' | 'panel' | PrimitiveStatusIconName;

const SVG_NS: string = 'http://www.w3.org/2000/svg';
const CIRCLE: string = 'M1.75 8a6.25 6.25 0 1 0 12.5 0a6.25 6.25 0 1 0-12.5 0';

const ICON_PATHS: { [name: string]: string[] } = {
    'tool': ['M10.5 1.75a3.25 3.25 0 0 0-3.05 4.37L2.2 11.37a1.3 1.3 0 0 0 1.84 1.84l5.25-5.25a3.25 3.25 0 0 0 4.37-3.05l-1.9 1.9-1.95-.4-.4-1.95z'],
    'chevron': ['M4 6l4 4 4-4'],
    'retry': ['M13.25 8a5.25 5.25 0 1 1-1.54-3.71', 'M13.25 2.25v3h-3'],
    'cancel': ['M4 4l8 8', 'M12 4l-8 8'],
    'check': ['M3 8.5l3 3 7-7'],
    'error': [CIRCLE, 'M5.75 5.75l4.5 4.5', 'M10.25 5.75l-4.5 4.5'],
    'warning': ['M8 1.75l6.5 11.5h-13z', 'M8 6.25v3', 'M8 11.5v.01'],
    'pause': ['M5.5 3.5v9', 'M10.5 3.5v9'],
    'play': ['M5 3.5l7 4.5-7 4.5z'],
    'arrow-right': ['M3 8h10', 'M9.5 4.5L13 8l-3.5 3.5'],
    'clock': [CIRCLE, 'M8 4.5V8l2.5 1.5'],
    'circle': [CIRCLE],
    'shield': ['M8 1.75l5.25 2v4c0 3.1-2.2 5.5-5.25 6.5C4.95 13.25 2.75 10.85 2.75 7.75v-4z', 'M5.75 8l1.5 1.5 3-3'],
    'edit': ['M10.75 2.75l2.5 2.5-7.5 7.5H3.25v-2.5z', 'M9.25 4.25l2.5 2.5'],
    'file': ['M4 1.75h5l3 3v9.5H4z', 'M9 1.75v3h3'],
    'lock': ['M3.75 7.25h8.5v6.5h-8.5z', 'M5.5 7.25V5a2.5 2.5 0 0 1 5 0v2.25'],
    'eye': ['M1.5 8s2.5-4.5 6.5-4.5S14.5 8 14.5 8s-2.5 4.5-6.5 4.5S1.5 8 1.5 8z', 'M6.25 8a1.75 1.75 0 1 0 3.5 0a1.75 1.75 0 1 0-3.5 0'],
    'bulb': ['M6 12.25h4', 'M6.5 14.25h3', 'M8 1.75a4 4 0 0 0-2.25 7.3c.5.35.75.85.75 1.45v.25h3v-.25c0-.6.25-1.1.75-1.45A4 4 0 0 0 8 1.75z'],
    'globe': [CIRCLE, 'M1.75 8h12.5', 'M8 1.75c1.75 1.75 2.5 3.9 2.5 6.25S9.75 12.5 8 14.25C6.25 12.5 5.5 10.35 5.5 8S6.25 3.5 8 1.75z'],
    'code': ['M5.5 4.5L2 8l3.5 3.5', 'M10.5 4.5L14 8l-3.5 3.5'],
    'external': ['M9.5 2.5h4v4', 'M13.5 2.5L7.5 8.5', 'M11.5 9.5v3.5a.5.5 0 0 1-.5.5H3a.5.5 0 0 1-.5-.5V5a.5.5 0 0 1 .5-.5h3.5'],
    'attach': ['M13 7.5l-4.9 4.9a3 3 0 0 1-4.25-4.25l5.2-5.2a2 2 0 0 1 2.85 2.85L6.7 11a1 1 0 0 1-1.4-1.4L9.9 5'],
    'mic': ['M6.25 3a1.75 1.75 0 0 1 3.5 0v4.5a1.75 1.75 0 0 1-3.5 0z', 'M3.75 7.25a4.25 4.25 0 0 0 8.5 0', 'M8 11.5v2.75', 'M5.75 14.25h4.5'],
    'send': ['M8 13V3', 'M3.75 7.25L8 3l4.25 4.25'],
    'stop': ['M3.5 3.5h9v9h-9z'],
    'upload': ['M8 10.5V2.75', 'M4.75 5.75L8 2.5l3.25 3.25', 'M2.5 10.5v3h11v-3'],
    'image': ['M2.5 2.75h11v10.5h-11z', 'M2.5 11l3.25-3.25 3 3 2-2 2.75 2.75', 'M10.5 6a.01.01 0 1 0 .02 0'],
    'close': ['M4 4l8 8', 'M12 4l-8 8'],
    'more': ['M3 8h.01', 'M8 8h.01', 'M13 8h.01'],
    'plus': ['M8 3v10', 'M3 8h10'],
    'search': ['M2.25 7a4.75 4.75 0 1 0 9.5 0a4.75 4.75 0 1 0-9.5 0', 'M11 11l3 3'],
    'pin': ['M9.5 1.75l4.75 4.75-1.5.75-2.25 2.25.25 2.5-1 1-3-3-3.75 3.75', 'M6.25 4.5l1-1 5.25 5.25'],
    'branch': ['M4.5 2.5v11', 'M4.5 10a5 5 0 0 0 5-5h1', 'M10.5 3.25a1.75 1.75 0 1 0 3.5 0a1.75 1.75 0 1 0-3.5 0'],
    'archive': ['M2 3.25h12v3H2z', 'M3.25 6.25v6.5h9.5v-6.5', 'M6.5 9h3'],
    'trash': ['M2.75 4.25h10.5', 'M6.25 4.25v-1.5h3.5v1.5', 'M4 4.25l.5 9h7l.5-9', 'M6.75 7v4', 'M9.25 7v4'],
    'panel': ['M2.5 3.25h11v9.5h-11z', 'M6.25 3.25v9.5'],
    'download': ['M8 2v8', 'M4.75 7.25L8 10.5l3.25-3.25', 'M2.5 10.5v3h11v-3'],
    'status-queued': [CIRCLE, 'M5 8h.01', 'M8 8h.01', 'M11 8h.01'],
    'status-running': ['M8 1.75a6.25 6.25 0 1 1-6.25 6.25'],
    'status-waiting': ['M4.5 1.75h7', 'M4.5 14.25h7', 'M5.5 1.75v1.5L8 8l2.5-4.75v-1.5', 'M5.5 14.25v-1.5L8 8l2.5 4.75v1.5'],
    'status-paused': [CIRCLE, 'M6.5 5.5v5', 'M9.5 5.5v5'],
    'status-failed': [CIRCLE, 'M5.75 5.75l4.5 4.5', 'M10.25 5.75l-4.5 4.5'],
    'status-completed': [CIRCLE, 'M5.25 8.25l1.75 1.75 3.75-3.75'],
    'status-cancelled': [CIRCLE, 'M3.6 3.6l8.8 8.8']
};

/**
 * Names of every built-in icon.
 */
export const PRIMITIVE_ICON_NAMES: PrimitiveIconName[] = Object.keys(ICON_PATHS) as PrimitiveIconName[];

/**
 * Renders an icon slot. When `iconCss` is set, returns a `span` with class `e-primitive-icon` and those classes
 * (any icon font or the application's own icons). Otherwise returns the built-in SVG with classes
 * `e-primitive-icon e-primitive-icon-<name>`, `aria-hidden="true"` and `currentColor`.
 *
 * @param {string} iconCss - Classes of a custom icon; empty for the built-in SVG.
 * @param {PrimitiveIconName} name - The built-in icon.
 * @returns {Element} The icon element.
 */
export function renderIcon(iconCss: string, name: PrimitiveIconName): Element {
    if (typeof iconCss === 'string' && iconCss.trim()) {
        const span: HTMLElement = document.createElement('span');
        span.className = 'e-primitive-icon ' + iconCss.trim();
        span.setAttribute('aria-hidden', 'true');
        return span;
    }
    const svg: Element = document.createElementNS(SVG_NS, 'svg');
    const known: boolean = Object.prototype.hasOwnProperty.call(ICON_PATHS, name);
    svg.setAttribute('class', 'e-primitive-icon' + (known ? ' e-primitive-icon-' + name : ''));
    svg.setAttribute('viewBox', '0 0 16 16');
    svg.setAttribute('width', '16');
    svg.setAttribute('height', '16');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '1.5');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('focusable', 'false');
    const paths: string[] = known ? ICON_PATHS[name as string] : [];
    for (const d of paths) {
        const path: Element = document.createElementNS(SVG_NS, 'path');
        path.setAttribute('d', d);
        svg.appendChild(path);
    }
    return svg;
}
