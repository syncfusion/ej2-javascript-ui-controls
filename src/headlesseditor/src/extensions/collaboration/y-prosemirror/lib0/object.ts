/**
 * Object helpers used by the sync plugin. Ported from lib0@0.2.119 object.js.
 * MIT License, Copyright (c) 2019 Kevin Jahns. See ../upstream/LICENSE.lib0.
 */

export function keys(obj: object): string[] {
    return Object.keys(obj);
}

/* eslint-disable security/detect-object-injection -- key comes from for-in on the same object */
export function every(obj: { [key: string]: any }, f: (value: any, key: string) => boolean): boolean {
    for (const key in obj) {
        if (!f(obj[key], key)) {
            return false;
        }
    }
    return true;
}
