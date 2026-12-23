/* eslint-disable */
/**
 * Transcribed from y-prosemirror@1.3.7. Behaviour matches that tag.
 * Imports are rewired: yjs is the consumer namespace, lib0 is local, ProseMirror comes from pm-guard.
 * MIT License, Copyright (c) Kevin Jahns. See ../upstream/LICENSE.y-prosemirror.
 */
import { PMPluginKey as PluginKey } from '../../../../pm/pm-guard';

export interface YPluginKeys {
    ySyncPluginKey: PluginKey;
    yUndoPluginKey: PluginKey;
    yCursorPluginKey: PluginKey;
}

/**
 * One set of keys per Yjs namespace. Sharing the module keys would make a second
 * namespace's undo plugin collide with the first.
 */
export function createYPluginKeys(): YPluginKeys {
    return {
        ySyncPluginKey: new PluginKey('y-sync'),
        yUndoPluginKey: new PluginKey('y-undo'),
        yCursorPluginKey: new PluginKey('yjs-cursor')
    };
}

/** Keys of the binding created by the most recent initYCollab call. */
export let ySyncPluginKey: PluginKey = new PluginKey('y-sync');
export let yUndoPluginKey: PluginKey = new PluginKey('y-undo');
export let yCursorPluginKey: PluginKey = new PluginKey('yjs-cursor');

export function bindPluginKeys(keys: YPluginKeys): void {
    ySyncPluginKey = keys.ySyncPluginKey;
    yUndoPluginKey = keys.yUndoPluginKey;
    yCursorPluginKey = keys.yCursorPluginKey;
}


