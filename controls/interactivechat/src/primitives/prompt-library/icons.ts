import { renderIcon, PrimitiveIconName } from '../common/icons';

/**
 * Icons that only the PromptLibrary needs. The shared icon set of the primitives stays unchanged.
 */

/**
 * Name of a PromptLibrary icon.
 */
export type PromptLibraryIconName = 'filter' | 'search' | 'plus' | 'more' | 'history' | 'copy' | 'arrow-left' | 'swap';

const SVG_NS: string = 'http://www.w3.org/2000/svg';

const PATHS: { [name: string]: string[] } = {
    'filter': ['M2.25 3.25h11.5L9.25 8.75v4l-2.5-1.5v-2.5z'],
    'search': ['M2.5 7a4.5 4.5 0 1 0 9 0a4.5 4.5 0 1 0-9 0', 'M10.25 10.25l3.25 3.25'],
    'plus': ['M8 3v10', 'M3 8h10'],
    'more': ['M3.5 8h.01', 'M8 8h.01', 'M12.5 8h.01'],
    'history': ['M2.75 8a5.25 5.25 0 1 0 1.54-3.71', 'M2.75 2.25v3h3', 'M8 5v3.25l2 1.25'],
    'copy': ['M5.5 5.5h7v8h-7z', 'M3.5 10.5v-8h7'],
    'arrow-left': ['M13 8H3', 'M6.5 4.5L3 8l3.5 3.5'],
    'swap': ['M3 5.5h9.5', 'M10 3l2.5 2.5L10 8', 'M13 10.5H3.5', 'M6 8l-2.5 2.5L6 13']
};

/**
 * Renders an icon slot: a custom icon when `iconCss` is set, otherwise the built-in SVG.
 *
 * @param {string} iconCss - Classes of a custom icon; empty for the built-in SVG.
 * @param {string} name - The built-in icon, from this file or from the shared set.
 * @returns {Element} The icon element.
 */
export function libraryIcon(iconCss: string, name: PromptLibraryIconName | PrimitiveIconName): Element {
    if (!Object.prototype.hasOwnProperty.call(PATHS, name) || (typeof iconCss === 'string' && iconCss.trim())) {
        return renderIcon(iconCss, name as PrimitiveIconName);
    }
    const svg: Element = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('class', 'e-primitive-icon e-primitive-icon-' + name);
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
    for (const d of PATHS[name as string]) {
        const path: Element = document.createElementNS(SVG_NS, 'path');
        path.setAttribute('d', d);
        svg.appendChild(path);
    }
    return svg;
}
