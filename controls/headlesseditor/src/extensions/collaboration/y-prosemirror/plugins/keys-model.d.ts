import { PMPluginKey as PluginKey } from '../../../../pm/pm-guard';

/**
* Transcribed from y-prosemirror@1.3.7. Behaviour matches that tag.
* Imports are rewired: yjs is the consumer namespace, lib0 is local, ProseMirror comes from pm-guard.
* MIT License, Copyright (c) Kevin Jahns. See ../upstream/LICENSE.y-prosemirror.
*/

export interface YPluginKeysModel {
    /**
    * Transcribed from y-prosemirror@1.3.7. Behaviour matches that tag.
    * Imports are rewired: yjs is the consumer namespace, lib0 is local, ProseMirror comes from pm-guard.
    * MIT License, Copyright (c) Kevin Jahns. See ../upstream/LICENSE.y-prosemirror.
    */
    ySyncPluginKey: PluginKey;
    yUndoPluginKey: PluginKey;
    yCursorPluginKey: PluginKey;
}

