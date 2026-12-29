/**
 * Color pick used by the cursor plugin. lib0/random.js is not ported: it
 * imports lib0/webcrypto. This is the one call (`oneOf`).
 * MIT License, Copyright (c) 2019 Kevin Jahns. See ../upstream/LICENSE.lib0.
 */

export function oneOf<T>(arr: T[]): T {
    return arr[Math.floor(Math.random() * arr.length)];
}
