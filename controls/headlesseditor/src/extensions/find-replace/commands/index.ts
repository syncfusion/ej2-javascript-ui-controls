/**
 * Find and Replace command layer.
 *
 * `editor.findReplace` delegates here. The operations live with the extension.
 */

export { executeFind } from './find-command';
export { findNext, findPrevious } from './navigation-commands';
export { replace, replaceAll } from './replace-commands';
export { clearSearch } from './clear-search-command';
export { readSearchSession, readSearchResult } from './search-session';
