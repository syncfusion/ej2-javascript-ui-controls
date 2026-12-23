
/**
* simpleDiffString — text delta used by y-prosemirror 1.3.7.
*
* Ported from lib0@0.2.119 diff.js. `simpleDiff` is this function, not the
* array variant. An off-by-one duplicates or drops characters in a Y.Text.
*
* MIT License, Copyright (c) 2019 Kevin Jahns. See ../upstream/LICENSE.lib0.
*/

export interface SimpleDiffModel {
    /**
    * simpleDiffString — text delta used by y-prosemirror 1.3.7.
    *
    * Ported from lib0@0.2.119 diff.js. `simpleDiff` is this function, not the
    * array variant. An off-by-one duplicates or drops characters in a Y.Text.
    *
    * MIT License, Copyright (c) 2019 Kevin Jahns. See ../upstream/LICENSE.lib0.
    */
    index: number;
    remove: number;
    insert: string;
}

