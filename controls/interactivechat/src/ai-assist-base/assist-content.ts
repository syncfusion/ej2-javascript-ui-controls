import { SanitizeHtmlHelper } from '@syncfusion/ej2-base';
import { MarkdownConverter } from '@syncfusion/ej2-markdown-converter';

/**
 * Convert model-generated prose through the same sanitized boundary in every view.
 *
 * @param {string} value - Model-generated Markdown content.
 * @returns {string} Sanitized HTML content.
 */
export function renderAssistMarkdown(value: string): string {
    return SanitizeHtmlHelper.sanitize(MarkdownConverter.toHtml(value || '') as string);
}
