import { defineExtension } from '../../core/extensions/define-extension';
import {    NodeSelection, PMPlugin, PMEditorView, PMNode, PMNodeType, PMResolvedPos, PMSelection, PMTransaction, TextSelection} from '../../pm/pm-guard';
import type { NodeDefinition } from '../../core/schema/types/node-definition';
import { NodeContent } from '../../core/schema/types/content-expression';
import type { Command } from '../../core/commands/types';
import type {    ExtensionDefinition, NodeDOMDescriptor, DOMOutputDescriptor, ExtensionDOMSpecs, NodeViewConstructor, ExtensionScope} from '../../core/extensions/types';
import {    insertAudioCommand, removeAudioCommand, updateAudioCommand, setAudioAlignCommand, setAudioWrapCommand,    setAudioDisplayCommand, updateAudioPlaybackOptionsCommand, toggleAudioCaptionCommand} from './commands/index';
import { makeAudioAttrs, parseAudioAttributes, parseBlockAudioAttributes } from './schema';
import type { AudioOptions, AudioSaveFormatType, AudioUIContribution, AudioUINodeViewFactory } from './types';
import { getUploadIdAtPosition, IMAGE_UPLOAD_ASSOCIATED } from '../image/plugins/image-upload-plugin';
import type { UploadState } from '../../core/services/upload-state-registry';
import {    isAllowedAudioSrc, guessAudioMimeType, withStartFragment, resolveAudioPlaybackState, resolveAudioSaveFormat} from './audio-source';
import type { AudioPlaybackState } from './audio-source';

/**
* Storage exposed as `editor.storage.audio`.
*
* @public
*/

export interface AudioStorageModel {
    /** The effective `allowBase64` option. */
    allowBase64: boolean;
    /** The effective save format of local audio files: `base64` only when `allowBase64` is also on. */
    saveFormat: AudioSaveFormatType;
}

