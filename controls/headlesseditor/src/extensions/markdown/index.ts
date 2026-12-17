// Explicit re-exports (rather than `export *`) so the ES5 downlevel emit
// does not introduce uncoverable `__createBinding` fallback branches into
// this barrel file.
export { markdownExtension } from './markdown-extension';
export type { MarkdownExtensionOptions } from './markdown-extension';
