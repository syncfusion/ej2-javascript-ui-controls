/**
 * Set constructor used by the sync plugin. Ported from lib0@0.2.119 set.js.
 * MIT License, Copyright (c) 2019 Kevin Jahns. See ../upstream/LICENSE.lib0.
 */

export function create<T>(): Set<T> {
    return new Set<T>();
}
