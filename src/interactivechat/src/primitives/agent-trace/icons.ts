/**
 * Kind icons that are local to AgentTrace. Tool, approval (shield) and custom (code) reuse the shared icon set;
 * adding these four to that set would change the foundation spec, which is out of scope (design TR-O9).
 */

/**
 * Name of a kind icon drawn here.
 */
export type AgentTraceLocalIconName = 'model' | 'retrieval' | 'handoff' | 'agent';

const SVG_NS: string = 'http://www.w3.org/2000/svg';

const ICON_PATHS: { [name: string]: string[] } = {
    'model': ['M8 1.75l1.05 3.2h3.35l-2.7 1.95 1.05 3.2L8 8.15 5.25 10.1l1.05-3.2-2.7-1.95h3.35z'],
    'retrieval': ['M7 2.75a4.25 4.25 0 1 0 0 8.5a4.25 4.25 0 1 0 0-8.5', 'M10.25 10.25l3 3'],
    'handoff': ['M2.5 8h7', 'M7 5l3 3-3 3', 'M13.5 3.5v9'],
    'agent': ['M6 7.25a2 2 0 1 0 4 0a2 2 0 1 0-4 0', 'M3.75 13.25a4.25 4.25 0 0 1 8.5 0',
        'M11.5 3.25h2.25', 'M12.6 2.15v2.25']
};

/**
 * Renders a local kind icon: an inline SVG with `aria-hidden="true"` and `currentColor`. No user string reaches
 * the markup.
 *
 * @param {AgentTraceLocalIconName} name - The icon.
 * @returns {Element} The SVG element.
 */
export function renderTraceIcon(name: AgentTraceLocalIconName): Element {
    const svg: Element = document.createElementNS(SVG_NS, 'svg');
    const known: boolean = Object.prototype.hasOwnProperty.call(ICON_PATHS, name);
    svg.setAttribute('class', 'e-primitive-icon' + (known ? ' e-agenttrace-icon-' + name : ''));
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
    (known ? ICON_PATHS[name as string] : []).forEach((d: string): void => {
        const path: Element = document.createElementNS(SVG_NS, 'path');
        path.setAttribute('d', d);
        svg.appendChild(path);
    });
    return svg;
}
