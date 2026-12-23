/**
 * inline-styles-export.ts — optional HTML export with inline styles.
 *
 * Contributes an `InlineStylesExportRuntime` through the `serializers`
 * contributor. `HeadlessEditor.getHtmlWithInlineStyles()` delegates to it.
 * The CSS inliner and the bundled Tailwind 3 content styles are imported
 * only by this module, so an application that never imports the extension
 * does not bundle them.
 */
import { defineExtension } from '../../core/extensions/define-extension';
import type { ExtensionDefinition } from '../../core/extensions/types';
import { inlineStyles } from './css-inliner';
import { TAILWIND3_CONTENT_CSS } from './tailwind3-content-css';
import { resolveStyles } from './style-source';

/**
 * Options for `HeadlessEditor.getHtmlWithInlineStyles()`.
 *
 * @public
 */
export interface HtmlWithInlineStylesOptions {
    /**
     * Stylesheets applied in order, later ones overriding earlier ones. Each entry is CSS text or a
     * URL or path to a stylesheet that is fetched. Omit it to apply the bundled tailwind3 content styles.
     */
    stylesheets?: string[];
    /** CSS text applied after every stylesheet. */
    inlineCss?: string;
}

/**
 * The runtime artifact contributed by the inline styles export extension and
 * consumed by `HeadlessEditor.getHtmlWithInlineStyles()`.
 *
 * @hidden
 */
export interface InlineStylesExportRuntime {
    /**
     * Writes the matching CSS declarations of the given styles into `style` attributes of `html`.
     *
     * @param {string} html - Content HTML, normally the output of `getHtml()`.
     * @param {HtmlWithInlineStylesOptions} [options] - Options for applying CSS styles.
     * @param {HTMLElement} [editorElement] - Mounted editor root, used only when `stylesheets` is supplied.
     * @returns {Promise<string>} HTML with inline styles, or an empty string on invalid arguments or a styling error.
     * Rejects when a stylesheet URL cannot be loaded.
     */
    getHtmlWithInlineStyles: (html: string, options?: HtmlWithInlineStylesOptions, editorElement?: HTMLElement) => Promise<string>;
}

/**
 * Wraps every table that is not already inside a `tableWrapper` element in `<div class="tableWrapper">`,
 * the structure the editor renders and the content CSS targets (`.tableWrapper table`).
 *
 * @param {string} html - Content HTML, normally the output of `getHtml()`.
 * @returns {string} HTML in which every table sits in a `tableWrapper` element.
 */
function wrapTables(html: string): string {
    const host: HTMLElement = document.createElement('div');
    host.innerHTML = html;
    const tables: NodeListOf<HTMLTableElement> = host.querySelectorAll('table');
    if (tables.length === 0) {
        return html;
    }
    tables.forEach((table: HTMLTableElement): void => {
        if (table.parentElement && table.parentElement.classList.contains('tableWrapper')) {
            return;
        }
        const wrapper: HTMLDivElement = document.createElement('div');
        wrapper.className = 'tableWrapper';
        table.replaceWith(wrapper);
        wrapper.appendChild(table);
    });
    return host.innerHTML;
}

/**
 * Inline styles export extension.
 *
 * Contributes an `InlineStylesExportRuntime` through the serializers
 * contributor. Without this extension `editor.getHtmlWithInlineStyles()`
 * resolves an empty string.
 *
 * Each `stylesheets` entry may be CSS text or a URL or path to a
 * stylesheet. Configured defaults are merged with the call-time options:
 * call-time `stylesheets` replace the configured ones, and call-time
 * `inlineCss` is applied after the configured `inlineCss`.
 *
 * @example
 * ```typescript
 * const editor = HeadlessEditor.create({
 *   extensions: [basicExtensions, inlineStylesExportExtension]
 * });
 *
 * const html = await editor.getHtmlWithInlineStyles({
 *   stylesheets: ['https://cdn.example.com/content.css'],
 *   inlineCss: '.e-headless-editor h1 { color: teal }'
 * });
 * ```
 *
 * @public
 */
export const inlineStylesExportExtension: ExtensionDefinition<HtmlWithInlineStylesOptions> = defineExtension({
    name: 'inlineStylesExport',

    defineOptions(): HtmlWithInlineStylesOptions {
        return {};
    },

    serializers(this: { options?: Readonly<HtmlWithInlineStylesOptions> }): unknown[] {
        const defaults: Readonly<HtmlWithInlineStylesOptions> = this.options ?? {};
        const runtime: InlineStylesExportRuntime = {
            getHtmlWithInlineStyles: (
                html: string,
                options?: HtmlWithInlineStylesOptions,
                editorElement?: HTMLElement
            ): Promise<string> => {
                if (options !== undefined && (typeof options !== 'object' || options === null || Array.isArray(options))) {
                    return Promise.resolve('');
                }
                const sheets: unknown = Array.isArray(options?.stylesheets) ? options.stylesheets : defaults.stylesheets;
                const hasStylesheets: boolean = Array.isArray(sheets);
                const entries: string[] = hasStylesheets
                    ? (sheets as unknown[]).filter((css: unknown): boolean => typeof css === 'string') as string[]
                    : [TAILWIND3_CONTENT_CSS];
                [defaults.inlineCss, options?.inlineCss].forEach((css: unknown): void => {
                    if (typeof css === 'string') {
                        entries.push(css);
                    }
                });
                return resolveStyles(entries).then((styles: string[]): string => {
                    try {
                        return inlineStyles(wrapTables(html), styles, hasStylesheets ? editorElement : undefined);
                    } catch {
                        return '';
                    }
                });
            }
        };
        return [runtime];
    }
});
