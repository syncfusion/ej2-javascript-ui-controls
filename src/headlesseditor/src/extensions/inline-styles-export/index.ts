import { inlineStylesExportExtension as extension } from './inline-styles-export';

/**
 * Optional HTML export with the content styles written into inline `style` attributes.
 *
 * @public
 */
export const inlineStylesExportExtension: typeof extension = extension;

export type { HtmlWithInlineStylesOptions } from './inline-styles-export';

export default inlineStylesExportExtension;
