/**
 * createMutex — re-entrancy token used by ProsemirrorBinding.
 *
 * Ported from lib0@0.2.119 mutex.js. The outer call runs `f`. A nested call
 * does not run `f`; it runs `g` only when `g` was passed. The token is always
 * restored, including when `f` throws. There is no queue.
 *
 * MIT License, Copyright (c) 2019 Kevin Jahns. See ../upstream/LICENSE.lib0.
 */

export type Mutex = (f: () => void, g?: () => void) => void;

export function createMutex(): Mutex {
    let token: boolean = true;
    return (f: () => void, g?: () => void): void => {
        if (token) {
            token = false;
            try {
                f();
            } finally {
                token = true;
            }
        } else if (g !== undefined) {
            g();
        }
    };
}
