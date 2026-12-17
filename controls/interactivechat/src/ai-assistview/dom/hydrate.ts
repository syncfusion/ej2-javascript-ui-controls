/**
 * Markdown hydration (source spec 12-core-runtime.md §6.4, §7): code-block icons, KaTeX math and Mermaid cards.
 * KaTeX and Mermaid load lazily on first use through configurable loaders.
 */
import { hash } from '../core/format';
import { repairMermaid } from '../core/diagram';
import { h, icon, iconButton, setChildren, clear, zoomBar } from './util';

export interface KatexLike {
    renderToString(tex: string, options: { [key: string]: unknown }): string;
}

export interface MermaidLike {
    initialize(config: { [key: string]: unknown }): void;
    render(id: string, source: string): Promise<{ svg: string }>;
}

export interface Loaders {
    katex?: () => Promise<KatexLike>;
    mermaid?: () => Promise<MermaidLike>;
}

type T = (key: string, args?: { [key: string]: string | number }) => string;

const MATHML_TAGS: string[] = ['span', 'math', 'semantics', 'annotation', 'mrow', 'mi', 'mo', 'mn', 'ms', 'mtext', 'mspace', 'msup', 'msub',
    'msubsup', 'mfrac', 'msqrt', 'mroot', 'mstyle', 'mtable', 'mtr', 'mtd', 'mover', 'munder', 'munderover', 'mpadded', 'mphantom', 'menclose', 'merror'];
const MATHML_ATTRS: string[] = ['class', 'xmlns', 'display', 'mathvariant', 'encoding', 'stretchy', 'fence', 'separator', 'lspace', 'rspace',
    'accent', 'accentunder', 'columnalign', 'rowspacing', 'columnspacing', 'scriptlevel', 'displaystyle', 'width', 'height', 'depth',
    'minsize', 'maxsize', 'movablelimits', 'notation', 'linethickness', 'aria-hidden'];

/**
 * Resolves a global or AMD module by name (`window[name]`, else `require([name])`).
 *
 * @param {string} name - Module name.
 * @returns {Promise<*>} Module, or a rejection when it is not available.
 */
function amdRequire<R>(name: string): Promise<R> {
    const width: { require?: (deps: string[], ok: (m: R) => void, err: (e: Error) => void) => void } & { [k: string]: unknown } =
        window as unknown as { require?: (deps: string[], ok: (m: R) => void, err: (e: Error) => void) => void } & { [k: string]: unknown };
    if (width[name as string]) {
        return Promise.resolve(width[name as string] as R);
    }
    if (typeof width.require === 'function') {
        return new Promise<R>((resolve: (m: R) => void, reject: (e: Error) => void): void => {
            try {
                width.require([name], (m: R): void => resolve((m && (m as { default?: R }).default) || m), reject);
            } catch (e) {
                reject(e);
            }
        });
    }
    return Promise.reject(new Error(name + ' not available'));
}

/**
 * Sanitizes KaTeX MathML output with the MathML allowlist.
 *
 * @param {string} html - KaTeX MathML markup.
 * @returns {DocumentFragment} Sanitized fragment.
 */
function sanitizeMath(html: string): DocumentFragment {
    // HTMLTemplateElement is outside the ej2-base createElement tag map.
    const tpl: HTMLTemplateElement = document.createElement('template');
    tpl.innerHTML = html;
    const all: Element[] = Array.prototype.slice.call(tpl.content.querySelectorAll('*'));
    for (const element of all) {
        if (MATHML_TAGS.indexOf(element.tagName.toLowerCase()) < 0) {
            element.parentNode.replaceChild(document.createTextNode(element.textContent || ''), element);
            continue;
        }
        const attrs: Attr[] = Array.prototype.slice.call(element.attributes);
        for (const item of attrs) {
            if (MATHML_ATTRS.indexOf(item.name) < 0) {
                element.removeAttribute(item.name);
            }
        }
    }
    return tpl.content;
}

export class MarkdownHydrator {
    private loaders: Loaders;
    private t: T;
    private katex: KatexLike = null;
    private katexLoading: Promise<KatexLike> = null;
    private mermaid: MermaidLike = null;
    private mermaidLoading: Promise<MermaidLike> = null;
    private mermaidTheme: string = '';
    private svgCache: { [key: string]: string } = {};
    private errCache: { [key: string]: boolean } = {};
    private urlCache: { [key: string]: string } = {};
    private queue: { el: HTMLElement; id: string; source: string }[] = [];
    private busy: boolean = false;
    private seq: number = 0;
    /** Diagram/Code tab per diagram id. */
    public tabs: { [id: string]: 'diagram' | 'code' } = {};
    /** Called once per library (`katex`, `mermaid`) that could not be loaded. */
    public onLoadError: (lib: 'katex' | 'mermaid') => void = null;
    private failed: { [lib: string]: boolean } = {};
    /** Diagram sources by id (canvas, copy). */
    public sources: { [id: string]: string } = {};
    private themeKey: () => string;
    private tokenSource: () => HTMLElement;

    constructor(t: T, loaders: Loaders, themeKey: () => string, tokenSource: () => HTMLElement) {
        this.t = t;
        this.loaders = loaders || {};
        this.themeKey = themeKey;
        this.tokenSource = tokenSource;
    }

    /**
     * Hydrates a freshly rendered `div.e-assist-markdown`.
     *
     * @param {HTMLElement} root - Markdown container.
     * @returns {void}
     */
    public hydrate(root: HTMLElement): void {
        this.decorateCode(root);
        this.hydrateMath(root);
        this.hydrateDiagrams(root);
    }

    private decorateCode(root: HTMLElement): void {
        const btns: HTMLElement[] = Array.prototype.slice.call(root.querySelectorAll('.e-assist-code-header [data-assist-action]'));
        for (const entry of btns) {
            if (entry.querySelector('.e-assist-icon')) {
                continue;
            }
            const action: string = entry.getAttribute('data-assist-action');
            const label: string = entry.textContent;
            clear(entry);
            entry.setAttribute('data-size', 'xs');
            entry.appendChild(icon(action === 'open-canvas' ? 'expand' : 'copy', 'sm'));
            entry.appendChild(action === 'open-canvas' ? h('span', 'e-assist-hide-sm', null, [label]) : document.createTextNode(label));
        }
    }

    // ------------------------------------------------------------------ math

    private loadKatex(): Promise<KatexLike> {
        if (this.katex) {
            return Promise.resolve(this.katex);
        }
        if (!this.katexLoading) {
            this.katexLoading = (this.loaders.katex ? this.loaders.katex() : amdRequire<KatexLike>('katex')).then((k: KatexLike): KatexLike => {
                this.katex = k;
                return k;
            });
            this.katexLoading.catch((): void => { this.katexLoading = null; });
        }
        return this.katexLoading;
    }

    private hydrateMath(root: HTMLElement): void {
        const nodes: HTMLElement[] = Array.prototype.slice.call(root.querySelectorAll('.e-assist-math'));
        if (!nodes.length) {
            return;
        }
        const pending: HTMLElement[] = [];
        for (const element of nodes) {
            if (element.getAttribute('data-assist-state') === 'pending') {
                setChildren(element, [h('span', 'e-assist-shimmer', null, [this.t('math.typesetting')])]);
                continue;
            }
            if (this.katex) {
                this.renderMath(element);
            } else {
                pending.push(element);
            }
        }
        if (pending.length) {
            this.loadKatex().then((): void => {
                for (const element of pending) {
                    if (element.isConnected !== false) {
                        this.renderMath(element);
                    }
                }
            }, (): void => {
                // KaTeX could not be loaded: the TeX stays readable as code and says why it is not typeset.
                for (const element of pending) {
                    this.mathUnavailable(element);
                }
                this.loadFailed('katex');
            });
        }
    }

    /**
     * Marks a math node that could not be typeset because KaTeX did not load.
     *
     * @param {HTMLElement} el - Math node.
     * @returns {void}
     */
    private mathUnavailable(el: HTMLElement): void {
        if (el.getAttribute('data-assist-rendered') || el.getAttribute('data-assist-state') === 'unavailable') {
            return;
        }
        const note: string = this.t('math.unavailable');
        el.setAttribute('data-assist-state', 'unavailable');
        el.setAttribute('title', note);
        if (el.getAttribute('data-assist-math') === 'display') {
            el.appendChild(h('span', 'e-assist-math-note', { role: 'note' }, [note]));
        }
    }

    /**
     * Reports a library that failed to load, once per library.
     *
     * @param {string} lib - `katex` or `mermaid`.
     * @returns {void}
     */
    private loadFailed(lib: 'katex' | 'mermaid'): void {
        if (this.failed[lib as string]) {
            return;
        }
        this.failed[lib as string] = true;
        if (this.onLoadError) {
            this.onLoadError(lib);
        }
    }

    private renderMath(el: HTMLElement): void {
        const code: HTMLElement = el.querySelector('code');
        if (!code || el.getAttribute('data-assist-rendered')) {
            return;
        }
        const tex: string = code.textContent || '';
        const display: boolean = el.getAttribute('data-assist-math') === 'display';
        try {
            const html: string = this.katex.renderToString(tex, {
                displayMode: display, output: 'mathml', throwOnError: false, strict: 'ignore', trust: false, maxExpand: 1000, maxSize: 50
            });
            clear(el);
            el.appendChild(sanitizeMath(html));
            el.setAttribute('data-assist-rendered', 'true');
        } catch (e) {
            setChildren(el, [h('span', 'e-assist-math-error', null, [tex])]);
        }
    }

    // --------------------------------------------------------------- mermaid

    private hydrateDiagrams(root: HTMLElement): void {
        const nodes: HTMLElement[] = Array.prototype.slice.call(root.querySelectorAll('.e-assist-diagram'));
        for (const el of nodes) {
            if (el.getAttribute('data-assist-hydrated')) {
                continue;
            }
            el.setAttribute('data-assist-hydrated', 'true');
            if (el.getAttribute('data-assist-state') === 'pending') {
                setChildren(el, [this.diagramHeader(null), h('div', 'e-assist-diagram-view', null, [this.waitView(this.t('diagram.writing'))])]);
                continue;
            }
            const code: HTMLElement = el.querySelector('code');
            const source: string = code ? code.textContent || '' : '';
            const id: string = el.getAttribute('data-assist-diagram-id') || 'm' + hash(source);
            this.sources[id as string] = source;
            const tab: string = this.tabs[id as string] || 'diagram';
            const view: HTMLElement = h('div', 'e-assist-diagram-view', { hidden: tab !== 'diagram' }, [this.waitView(this.t('diagram.drawing'))]);
            const src: HTMLElement = h('pre', 'e-assist-diagram-source', { hidden: tab !== 'code' }, [source]);
            setChildren(el, [this.diagramHeader(id), view, src]);
            this.fill(el, id, source);
        }
    }

    private diagramHeader(id: string): HTMLElement {
        const header: HTMLElement = h('div', 'e-assist-diagram-header', null, [icon('diagram', 'sm'), h('span', null, null, [this.t('diagram.label')])]);
        if (id) {
            const tab: string = this.tabs[id as string] || 'diagram';
            header.appendChild(h('div', 'e-assist-seg', { role: 'group', 'aria-label': this.t('diagram.label') }, [
                h('button', null, { type: 'button', 'data-assist-action': 'diagram-tab', 'data-tab': 'diagram', 'aria-pressed': String(tab === 'diagram') },
                  [this.t('diagram.diagram')]),
                h('button', null, { type: 'button', 'data-assist-action': 'diagram-tab', 'data-tab': 'code', 'aria-pressed': String(tab === 'code') },
                  [this.t('diagram.code')])
            ]));
            header.appendChild(h('div', 'e-assist-diagram-actions', null, [
                iconButton('expand', this.t('diagram.open'), { 'data-assist-action': 'diagram-canvas', 'data-size': 'sm' }),
                iconButton('copy', this.t('diagram.copySource'), { 'data-assist-action': 'diagram-copy', 'data-size': 'sm' })
            ]));
        }
        return header;
    }

    private waitView(label: string): HTMLElement {
        return h('div', 'e-assist-diagram-wait', null, [
            h('span', 'e-assist-shimmer', null, [label]),
            h('div', 'e-assist-skel', null, [h('span', null, { 'data-w': '100' }), h('span', null, { 'data-w': '70' }), h('span', null, { 'data-w': '85' })])
        ]);
    }

    private cacheKey(id: string): string {
        return id + '|' + this.themeKey();
    }

    private fill(el: HTMLElement, id: string, source: string): void {
        const key: string = this.cacheKey(id);
        if (this.urlCache[key as string] || this.errCache[key as string]) {
            this.show(el, id, key);
            return;
        }
        this.queue.push({ el: el, id: id, source: source });
        this.pump();
    }

    private show(el: HTMLElement, id: string, key: string): void {
        const view: HTMLElement = el.querySelector('.e-assist-diagram-view');
        if (!view) {
            return;
        }
        if (this.errCache[key as string]) {
            setChildren(view, [h('div', 'e-assist-alert', { 'data-variant': 'warn', role: 'status' }, [icon('alert', 'sm'),
                h('p', null, null, [this.t('diagram.syntaxError')])])]);
            this.tabs[id as string] = 'code';
            const src: HTMLElement = el.querySelector('.e-assist-diagram-source');
            if (src) {
                src.hidden = false;
            }
            return;
        }
        const first: string = (this.sources[id as string] || '').split('\n')[0].trim();
        const svg: string = this.svgCache[key as string];
        const svgContainer: HTMLElement = h('div', 'e-assist-diagram-svg', { role: 'img', 'aria-label': this.t('diagram.alt', { summary: first }) });
        svgContainer.innerHTML = svg;
        setChildren(view, [svgContainer]);
        // The drawn diagram can take keyboard focus, so + / − / 0 zoom it and the arrow keys scroll it when zoomed in.
        view.setAttribute('tabindex', '0');
        view.setAttribute('role', 'group');
        view.setAttribute('aria-label', this.t('diagram.alt', { summary: first }));
        // Zoom controls in the card header (−, level, +); Ctrl/⌘ + wheel and drag to pan also work on the diagram.
        const header: HTMLElement = el.querySelector('.e-assist-diagram-header');
        if (header) {
            const actions: HTMLElement = header.querySelector('.e-assist-diagram-actions');
            if (actions) {
                // Remove any stale zoom bars from actions before adding a new one
                const old: Element = actions.querySelector('.e-assist-canvas-zoom');
                if (old && old.parentNode === actions) {
                    actions.removeChild(old);
                }
                const insertPoint: Element = actions.querySelector('[data-assist-action="diagram-canvas"]');
                if (insertPoint) {
                    actions.insertBefore(zoomBar(this.t, view, svgContainer), insertPoint);
                }
            }
        }
    }

    /**
     * Uses the repaired source for the Code tab, Copy and the canvas, so they show what was drawn.
     *
     * @param {string} id - Diagram id.
     * @param {string} source - Repaired source.
     * @returns {void}
     */
    private repaired(id: string, source: string): void {
        this.sources[id as string] = source;
        const live: HTMLElement[] = Array.prototype.slice.call(document.querySelectorAll('.e-assist-diagram[data-assist-diagram-id="' + id + '"] .e-assist-diagram-source'));
        for (const pre of live) {
            pre.textContent = source;
        }
    }

    /**
     * SVG markup of a rendered diagram (canvas).
     *
     * @param {string} id - Diagram id.
     * @returns {string} SVG markup, or null.
     */
    public svgOf(id: string): string {
        return this.svgCache[this.cacheKey(id)] || null;
    }

    /**
     * Image URL of a rendered diagram (canvas).
     *
     * @param {string} id - Diagram id.
     * @returns {string} Object URL, or null.
     */
    public urlOf(id: string): string {
        return this.urlCache[this.cacheKey(id)] || null;
    }

    private loadMermaid(): Promise<MermaidLike> {
        if (this.mermaid) {
            return Promise.resolve(this.mermaid);
        }
        if (!this.mermaidLoading) {
            this.mermaidLoading = (this.loaders.mermaid ? this.loaders.mermaid() : amdRequire<MermaidLike>('mermaid'))
                .then((m: MermaidLike): MermaidLike => {
                    this.mermaid = m;
                    return m;
                });
            this.mermaidLoading.catch((): void => { this.mermaidLoading = null; });
        }
        return this.mermaidLoading;
    }

    private initMermaid(m: MermaidLike): void {
        const key: string = this.themeKey();
        if (this.mermaidTheme === key) {
            return;
        }
        const src: HTMLElement = this.tokenSource();
        const cs: CSSStyleDeclaration = getComputedStyle(src);
        const v: (n: string) => string = (n: string): string => cs.getPropertyValue('--e-assist-' + n).trim();
        const font: string = v('font-family');
        m.initialize({
            startOnLoad: false, securityLevel: 'strict', theme: 'base', htmlLabels: false, fontFamily: font,
            flowchart: { htmlLabels: false },
            themeVariables: {
                darkMode: /:dark$/.test(key), background: v('bg-color'), fontFamily: font, fontSize: '14px',
                primaryColor: v('surface-bg-color-alt1'), primaryTextColor: v('text-color'), primaryBorderColor: v('border-color-alt'),
                secondaryColor: v('primary-light-color'), secondaryTextColor: v('primary-light-text-color'), secondaryBorderColor: v('primary-color'),
                tertiaryColor: v('surface-bg-color'), tertiaryTextColor: v('text-color'), tertiaryBorderColor: v('border-color'),
                lineColor: v('text-color-muted'), textColor: v('text-color'), mainBkg: v('surface-bg-color-alt1'), nodeBorder: v('border-color-alt'),
                clusterBkg: v('surface-bg-color'), clusterBorder: v('border-color'), edgeLabelBackground: v('bg-color'),
                actorBkg: v('surface-bg-color-alt1'), actorBorder: v('border-color-alt'), actorTextColor: v('text-color'), actorLineColor: v('border-color-alt'),
                signalColor: v('text-color-alt'), signalTextColor: v('text-color'), labelBoxBkgColor: v('surface-bg-color-alt1'), labelTextColor: v('text-color'),
                noteBkgColor: v('warning-bg-color'), noteTextColor: v('text-color'), noteBorderColor: v('border-color'),
                activationBkgColor: v('primary-light-color'), activationBorderColor: v('primary-color')
            }
        });
        this.mermaidTheme = key;
    }

    private pump(): void {
        if (this.busy || !this.queue.length) {
            return;
        }
        this.busy = true;
        this.loadMermaid().then(async (m: MermaidLike): Promise<void> => {
            this.initMermaid(m);
            while (this.queue.length) {
                const job: { el: HTMLElement; id: string; source: string } = this.queue.shift();
                const key: string = this.cacheKey(job.id);
                if (!this.urlCache[key as string] && !this.errCache[key as string]) {
                    // Model output often breaks Mermaid's label grammar: on a syntax error, render the repaired source once.
                    const fixed: string = repairMermaid(job.source);
                    const attempts: string[] = fixed !== job.source ? [job.source, fixed] : [job.source];
                    for (const source of attempts) {
                        const tempId: string = 'e-assist-mmd-' + job.id + '-' + (++this.seq);
                        try {
                            const result: { svg: string } = await m.render(tempId, source);
                            this.svgCache[key as string] = result.svg;
                            this.urlCache[key as string] = 'rendered';
                            delete this.errCache[key as string];
                            if (source !== job.source) {
                                this.repaired(job.id, source);
                            }
                            break;
                        } catch (e) {
                            this.errCache[key as string] = true;
                            const stray: HTMLElement = document.getElementById('d' + tempId);
                            if (stray && stray.parentNode) {
                                stray.parentNode.removeChild(stray);
                            }
                        }
                    }
                }
                const live: HTMLElement[] = Array.prototype.slice.call(document.querySelectorAll('.e-assist-diagram[data-assist-diagram-id="' + job.id + '"]'));
                for (const element of live.length ? live : [job.el]) {
                    this.show(element, job.id, key);
                }
            }
            this.busy = false;
        }, (): void => {
            this.busy = false;
            for (const job of this.queue.splice(0)) {
                const view: HTMLElement = job.el.querySelector('.e-assist-diagram-view');
                if (view) {
                    // Mermaid could not be loaded: the source is shown with the reason.
                    setChildren(view, [h('div', 'e-assist-alert', { 'data-variant': 'warn', role: 'status' }, [icon('alert', 'sm'),
                        h('p', null, null, [this.t('diagram.unavailable')])]), h('pre', 'e-assist-diagram-source', null, [job.source])]);
                }
            }
            this.loadFailed('mermaid');
        });
    }

    /**
     * Re-renders visible diagrams after a theme change (§7.2).
     *
     * @param {HTMLElement} root - Container of the diagram cards.
     * @returns {void}
     */
    public retheme(root: HTMLElement): void {
        this.mermaidTheme = '';
        const nodes: HTMLElement[] = Array.prototype.slice.call(root.querySelectorAll('.e-assist-diagram[data-assist-diagram-id]'));
        for (const element of nodes) {
            const id: string = element.getAttribute('data-assist-diagram-id');
            const view: HTMLElement = element.querySelector('.e-assist-diagram-view');
            if (view) {
                setChildren(view, [this.waitView(this.t('diagram.updating'))]);
            }
            this.fill(element, id, this.sources[id as string] || '');
        }
    }

    /**
     * Switches a diagram card between Diagram and Code.
     *
     * @param {HTMLElement} card - Diagram card.
     * @param {string} tab - `diagram` or `code`.
     * @returns {void}
     */
    public setTab(card: HTMLElement, tab: 'diagram' | 'code'): void {
        const id: string = card.getAttribute('data-assist-diagram-id');
        this.tabs[id as string] = tab;
        const buttons: HTMLElement[] = Array.prototype.slice.call(card.querySelectorAll('[data-assist-action="diagram-tab"]'));
        for (const entry of buttons) {
            entry.setAttribute('aria-pressed', String(entry.getAttribute('data-tab') === tab));
        }
        const view: HTMLElement = card.querySelector('.e-assist-diagram-view');
        const src: HTMLElement = card.querySelector('.e-assist-diagram-source');
        if (view) { view.hidden = tab !== 'diagram'; }
        if (src) { src.hidden = tab !== 'code'; }
    }
    /**
     * Renders TeX into an element (canvas, specimens).
     *
     * @param {HTMLElement} el - Element containing `.e-assist-math` nodes.
     * @returns {void}
     */
    public renderTex(el: HTMLElement): void {
        this.hydrateMath(el);
    }

    public destroy(): void {
        this.urlCache = {};
        this.svgCache = {};
        this.queue = [];
    }
}
