/**
 * markdown-extension.ts — Markdown import/export extension.
 *
 * Registers Markdown parser/serializer factories with the Headless
 * Editor so `editor.getMarkdown()` and `editor.setMarkdown()` can
 * build a schema-bound `MarkdownParser`/`MarkdownSerializer` on demand.
 *
 * The extension contributes the factories through the `serializers`
 * contributor so they are resolved at compile time alongside every
 * other extension.
 *
 * This module is an internal implementation detail and is NOT exported
 * from the public package barrel (`src/index.ts`) beyond the
 * `markdownExtension` factory.
 */
import { defineExtension } from '../../core/extensions/define-extension';
import type { ExtensionDefinition } from '../../core/extensions/types';
import { createMarkdownParser } from './parser/markdown-parser';
import type { MarkdownParserOptions } from './parser/markdown-parser';
import { createMarkdownSerializer } from './serializer/markdown-serializer';
import type { PMSchema } from '../../pm/pm-guard';

/**
 * The runtime artifact contributed by the Markdown extension and
 * consumed by `HeadlessEditor.getMarkdown()` / `setMarkdown()`.
 *
 * @hidden
 */
export interface MarkdownRuntime extends Required<MarkdownExtensionOptions> {
    /** Builds a Markdown parser bound to the supplied schema. */
    createParser: (schema: PMSchema, options?: MarkdownParserOptions) => ReturnType<typeof createMarkdownParser>;
    /** Builds a Markdown serializer bound to the supplied schema. */
    createSerializer: (schema: PMSchema) => ReturnType<typeof createMarkdownSerializer>;
}

/**
 * User-facing options for Markdown import.
 *
 * @public
 */
export interface MarkdownExtensionOptions {
    /**
     * Whether raw HTML blocks inside Markdown are parsed into editor content.
     *
     * When `true` (the default), an HTML block in a Markdown source — for
     * example `<div data-type="callout">…</div>` — is parsed through the
     * schema's `parseDOM` rules, so custom blocks written as HTML survive a
     * Markdown round trip. When `false`, raw HTML blocks are not imported and
     * only the standard Markdown constructs are read. Inline HTML tags are
     * not imported either way.
     *
     * Imported HTML is always passed through the editor's HTML sanitiser
     * before it reaches the schema, so script tags, event handlers and
     * script-bearing URLs never enter the document.
     *
     * This flag governs Markdown **import** only. Export is unaffected: a
     * node without a native Markdown representation is still written as an
     * HTML block so its content is not lost.
     *
     * @default true
     */
    readonly allowHtml?: boolean;
    /**
     * Whether Markdown pasted into the editor is converted into rich content.
     *
     * When `true` (the default), a paste whose clipboard text looks like
     * Markdown (a heading, a list, a table, a code fence, …) is parsed with
     * the Markdown parser and inserted as formatted nodes instead of plain
     * text. When `false`, pasted Markdown is inserted literally — the `#`,
     * `-` and `**` markers stay in the document as typed.
     *
     * The flag governs the clipboard paste path only. `insertContent` and
     * `insertContentAt` are not affected.
     *
     * @default true
     */
    readonly enablePasteConversion?: boolean;
}

/**
 * Markdown import/export extension.
 *
 * Contributes a MarkdownRuntime through the serializers contributor.
 * The runtime lazily builds a parser and serializer bound to the
 * editor's active schema.
 *
 * @example
 * ```typescript
 * const editor = HeadlessEditor.create({
 *   extensions: [basicExtensions, markdownExtension]
 * });
 *
 * editor.setMarkdown('# Hello\n- one\n- two');
 * const md = editor.getMarkdown();
 * ```
 */
export const markdownExtension: ExtensionDefinition<MarkdownExtensionOptions> =
    defineExtension({
        name: 'markdown',

        defineOptions(): MarkdownExtensionOptions {
            return {
                enablePasteConversion: true,
                allowHtml: true
            };
        },

        serializers(this: { options: Readonly<MarkdownExtensionOptions> }): unknown[] {
            const resolved: Readonly<MarkdownExtensionOptions> = this.options ?? {};
            const enablePasteConversion: boolean =
                resolved.enablePasteConversion !== false;
            const allowHtml: boolean =
                resolved.allowHtml !== false;
            const runtime: MarkdownRuntime = {
                createParser: (
                    schema: PMSchema,
                    parserOptions?: MarkdownParserOptions
                ) => createMarkdownParser(schema, {
                    allowHtml,
                    ...parserOptions
                }),
                createSerializer: (
                    schema: PMSchema
                ) => createMarkdownSerializer(schema),
                enablePasteConversion,
                allowHtml
            };
            return [runtime];
        }
    });
