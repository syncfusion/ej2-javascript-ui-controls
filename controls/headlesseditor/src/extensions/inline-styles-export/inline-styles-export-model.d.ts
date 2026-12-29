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

export interface HtmlWithInlineStylesOptionsModel {
    /**
    * Stylesheets applied in order, later ones overriding earlier ones. Each entry is CSS text or a
    * URL or path to a stylesheet that is fetched. Omit it to apply the bundled tailwind3 content styles.
    */
    stylesheets?: string[];
    /** CSS text applied after every stylesheet. */
    inlineCss?: string;
}

