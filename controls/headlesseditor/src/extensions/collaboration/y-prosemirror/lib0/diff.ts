/**
 * simpleDiffString — text delta used by y-prosemirror 1.3.7.
 *
 * Ported from lib0@0.2.119 diff.js. `simpleDiff` is this function, not the
 * array variant. An off-by-one duplicates or drops characters in a Y.Text.
 *
 * MIT License, Copyright (c) 2019 Kevin Jahns. See ../upstream/LICENSE.lib0.
 */

export interface SimpleDiff {
    index: number;
    remove: number;
    insert: string;
}

/* eslint-disable security/detect-object-injection -- character indexes, not object keys */
export function simpleDiff(a: string, b: string): SimpleDiff {
    let left: number = 0;
    let right: number = 0;
    while (left < a.length && left < b.length && a[left] === b[left]) {
        left++;
    }
    if (left > 0 && /[\uD800-\uDBFF]/.test(a[left - 1])) {
        left--;
    }
    while (right + left < a.length && right + left < b.length && a[a.length - right - 1] === b[b.length - right - 1]) {
        right++;
    }
    if (right > 0 && /[\uDC00-\uDFFF]/.test(a[a.length - right])) {
        right--;
    }
    return {
        index: left,
        remove: a.length - left - right,
        insert: b.slice(left, b.length - right)
    };
}
