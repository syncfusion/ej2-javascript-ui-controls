/**
 * Browser detection used by the cursor plugin.
 *
 * Ported from lib0@0.2.119 environment.js. `isBrowser` is window and document
 * and not Node. A `typeof window` check alone is wrong under SSR, where a
 * shimmed window can exist next to `process.release.name === 'node'`.
 *
 * MIT License, Copyright (c) 2019 Kevin Jahns. See ../upstream/LICENSE.lib0.
 */

const nodeProcess: any = typeof globalThis !== 'undefined' ? (globalThis as any).process : undefined;
const isNode: boolean = nodeProcess !== undefined
    && nodeProcess.release
    && /node|io\.js/.test(nodeProcess.release.name)
    && Object.prototype.toString.call(nodeProcess) === '[object process]';

export const isBrowser: boolean = typeof window !== 'undefined' && typeof document !== 'undefined' && !isNode;

/**
 * `lib0/dom.doc`. The cursor plugin only reads `documentElement` off this.
 * An empty object keeps the visibility check false when there is no document.
 */
export const doc: Document | { documentElement?: HTMLElement } = typeof document !== 'undefined' ? document : {};
