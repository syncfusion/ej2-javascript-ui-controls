import { bindLib } from './lib';
import { bindSyncPlugin } from './plugins/sync-plugin';
import { bindUndoPlugin } from './plugins/undo-plugin';
import { bindCursorPlugin } from './plugins/cursor-plugin';
import { ySyncPlugin } from './plugins/sync-plugin';
import { bindPluginKeys, createYPluginKeys, YPluginKeys } from './plugins/keys';
import { yUndoPlugin, undo as yUndo, redo as yRedo } from './plugins/undo-plugin';
import {    yCursorPlugin,    defaultCursorBuilder,    defaultSelectionBuilder,    defaultAwarenessStateFilter} from './plugins/cursor-plugin';

/**
* Members the transcribed y-prosemirror 1.3.7 sources read off the namespace.
* Floor is y-prosemirror's peer `yjs >=13.5.38`. Yjs 14 is not supported.
*/

export interface YCollabExportsModel {
    /**
    * Members the transcribed y-prosemirror 1.3.7 sources read off the namespace.
    * Floor is y-prosemirror's peer `yjs >=13.5.38`. Yjs 14 is not supported.
    */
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

