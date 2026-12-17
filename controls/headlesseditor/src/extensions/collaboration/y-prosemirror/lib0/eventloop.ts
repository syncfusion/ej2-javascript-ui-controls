/**
 * timeout — cancellable setTimeout used by the sync plugin's snapshot rerender.
 *
 * Ported from lib0@0.2.119 eventloop.js. Both call sites pass delay 0. This is
 * not a debounce: a second call does not cancel the first.
 *
 * MIT License, Copyright (c) 2019 Kevin Jahns. See ../upstream/LICENSE.lib0.
 */

export interface TimeoutHandle {
    destroy(): void;
}

export function timeout(timeoutMs: number, callback: () => void): TimeoutHandle {
    const id: ReturnType<typeof setTimeout> = setTimeout(callback, timeoutMs);
    return {
        destroy(): void {
            clearTimeout(id);
        }
    };
}
