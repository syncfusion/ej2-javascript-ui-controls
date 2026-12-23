/**
 * Map helpers used by the sync plugin. Ported from lib0@0.2.119 map.js.
 * MIT License, Copyright (c) 2019 Kevin Jahns. See ../upstream/LICENSE.lib0.
 */

export function setIfUndefined<K, V>(map: Map<K, V>, key: K, create: () => V): V {
    let value: V | undefined = map.get(key);
    if (value === undefined) {
        value = create();
        map.set(key, value);
    }
    return value;
}

export function create<K, V>(): Map<K, V> {
    return new Map<K, V>();
}
