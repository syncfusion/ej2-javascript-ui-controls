/**
 * Creates the y-prosemirror binding against the consumer's Yjs namespace.
 *
 * The transcribed modules keep the upstream `Y.*` reads. `initYCollab` assigns
 * that namespace before any plugin function runs, so there is still one Yjs
 * runtime and this package never imports `yjs`.
 *
 * @private
 */

import { bindLib } from './lib';
import { bindSyncPlugin } from './plugins/sync-plugin';
import { bindUndoPlugin } from './plugins/undo-plugin';
import { bindCursorPlugin } from './plugins/cursor-plugin';
import { ySyncPlugin } from './plugins/sync-plugin';
import { bindPluginKeys, createYPluginKeys, YPluginKeys } from './plugins/keys';
import { yUndoPlugin, undo as yUndo, redo as yRedo } from './plugins/undo-plugin';
import {
    yCursorPlugin,
    defaultCursorBuilder,
    defaultSelectionBuilder,
    defaultAwarenessStateFilter
} from './plugins/cursor-plugin';

/**
 * Members the transcribed y-prosemirror 1.3.7 sources read off the namespace.
 * Floor is y-prosemirror's peer `yjs >=13.5.38`. Yjs 14 is not supported.
 */
export const REQUIRED_YJS_MEMBERS: string[] = [
    'AbstractType',
    'ContentFormat',
    'ContentString',
    'ContentType',
    'Doc',
    'ID',
    'Item',
    'PermanentUserData',
    'RelativePosition',
    'Snapshot',
    'Text',
    'Transaction',
    'UndoManager',
    'XmlElement',
    'XmlFragment',
    'XmlHook',
    'XmlText',
    'YEvent',
    'applyUpdateV2',
    'compareRelativePositions',
    'createAbsolutePositionFromRelativePosition',
    'createDeleteSet',
    'createID',
    'createRelativePositionFromJSON',
    'createRelativePositionFromTypeIndex',
    'createSnapshot',
    'findIndexSS',
    'findRootTypeKey',
    'isDeleted',
    'isParentOf',
    'iterateDeletedStructs',
    'snapshot',
    'typeListToArraySnapshot'
];

export const YJS_RANGE: string = '>=13.5.38 <14.0.0';

export interface YCollabExports {
    ySyncPlugin: typeof ySyncPlugin;
    yUndoPlugin: typeof yUndoPlugin;
    yCursorPlugin: typeof yCursorPlugin;
    yUndo: typeof yUndo;
    yRedo: typeof yRedo;
    yUndoPluginKey: YPluginKeys['yUndoPluginKey'];
    ySyncPluginKey: YPluginKeys['ySyncPluginKey'];
    yCursorPluginKey: YPluginKeys['yCursorPluginKey'];
    defaultCursorBuilder: typeof defaultCursorBuilder;
    defaultSelectionBuilder: typeof defaultSelectionBuilder;
    defaultAwarenessStateFilter: typeof defaultAwarenessStateFilter;
}

export function initYCollab(yjs: any): YPluginKeys {
    if (yjs == null || (typeof yjs !== 'object' && typeof yjs !== 'function')) {
        throw new Error('[headless-editor] collaboration: a "yjs" namespace is required. Pass it as { yjs: Y } with: import * as Y from "yjs".');
    }
    /* eslint-disable security/detect-object-injection -- names are the reviewed constant list, not user keys */
    for (let i: number = 0; i < REQUIRED_YJS_MEMBERS.length; i++) {
        const name: string = REQUIRED_YJS_MEMBERS[i];
        if (typeof yjs[name] === 'undefined') {
            throw new Error('[headless-editor] collaboration: the supplied "yjs" namespace is missing "' + name + '". Use a supported yjs version (>= 13.5.38).');
        }
    }
    /* eslint-enable security/detect-object-injection */
    const keys: YPluginKeys = createYPluginKeys();
    bindPluginKeys(keys);
    bindLib(yjs);
    bindSyncPlugin(yjs);
    bindUndoPlugin(yjs);
    bindCursorPlugin(yjs);
    return keys;
}

export function createYCollab(yjs: any): YCollabExports {
    const keys: YPluginKeys = initYCollab(yjs);
    const syncPlugin: typeof ySyncPlugin = ((yXmlFragment: any, opts?: any): any => {
        bindPluginKeys(keys);
        return ySyncPlugin(yXmlFragment, opts);
    }) as typeof ySyncPlugin;
    const undoPlugin: typeof yUndoPlugin = ((opts?: any): any => {
        bindPluginKeys(keys);
        return yUndoPlugin(opts);
    }) as typeof yUndoPlugin;
    const cursorPlugin: typeof yCursorPlugin = ((awareness: any, opts?: any, cursorStateField?: string): any => {
        bindPluginKeys(keys);
        return yCursorPlugin(awareness, opts, cursorStateField);
    }) as typeof yCursorPlugin;
    const undo: typeof yUndo = (state: any): boolean => {
        bindPluginKeys(keys);
        return yUndo(state);
    };
    const redo: typeof yRedo = (state: any): boolean => {
        bindPluginKeys(keys);
        return yRedo(state);
    };
    return {
        ySyncPlugin: syncPlugin as typeof ySyncPlugin,
        yUndoPlugin: undoPlugin as typeof yUndoPlugin,
        yCursorPlugin: cursorPlugin as typeof yCursorPlugin,
        yUndo: undo,
        yRedo: redo,
        yUndoPluginKey: keys.yUndoPluginKey,
        ySyncPluginKey: keys.ySyncPluginKey,
        yCursorPluginKey: keys.yCursorPluginKey,
        defaultCursorBuilder: defaultCursorBuilder,
        defaultSelectionBuilder: defaultSelectionBuilder,
        defaultAwarenessStateFilter: defaultAwarenessStateFilter
    };
}
