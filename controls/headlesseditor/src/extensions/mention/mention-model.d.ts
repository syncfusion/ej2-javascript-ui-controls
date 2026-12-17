import { defineExtension } from '../../core/extensions/define-extension';
import type { NodeDefinition } from '../../core/schema/types/node-definition';
import type { Command } from '../../core/commands/types';
import type {    DOMOutputDescriptor, ExtensionDefinition, ExtensionDOMSpecs, ExtensionScope, NodeViewConstructor, NodeViewDescriptor} from '../../core/extensions/types';
import type { HeadlessEditor } from '../../headless-editor/headless-editor';
import { PMPlugin } from '../../pm/pm-guard';
import { insertMentionCommand } from './commands/insert-mention';
import { createMentionPlugin, createMentionUndoGroupPlugin, MentionPastePolicy } from './plugins/mention-plugin';
import {    DEFAULT_MENTION_CHAR, DEFAULT_MENTION_KIND, DEFAULT_MENTION_MAX_LENGTH, MENTION_ID_ATTR, MENTION_NODE,    MentionLimits, mentionDOMOutput, mentionText, readMentionElement} from './mention-utils';

/**
* MentionOptions — configuration for `mentionExtension.configure()`.
*/

export interface MentionOptionsModel {
    /**
    * Character rendered before the label and used in plain-text output.
    * The stored label never contains it.
    *
    * @default '@'
    */
    char?: string;
    /**
    * Maximum length of the `id` attribute.
    *
    * @default 256
    */
    maxIdLength?: number;
    /**
    * Maximum length of the `label` attribute.
    *
    * @default 256
    */
    maxLabelLength?: number;
    /**
    * Optional application ID syntax policy (format/length only). Authorization
    * and directory existence are never checked here.
    */
    validateId?: (id: string) => boolean;
    /**
    * How mention spans in pasted HTML are treated.
    * `'text'` (default): external spans paste as plain text; copies from an
    * editor with the same schema keep their structure.
    * `'trusted'`: spans are kept only when the `isTrustedSource` callback approves the HTML.
    * The schema hash is a compatibility hint, not proof of origin.
    *
    * @default 'text'
    */
    pastePolicy?: MentionPastePolicy;
    /** Decides whether clipboard HTML comes from a trusted source. Used with `pastePolicy: 'trusted'`. */
    isTrustedSource?: (html: string) => boolean;
    /**
    * Mark names that may wrap a mention. Every other mark (bold, italic, link,
    * inline code, …) is removed from mention nodes.
    *
    * @default ['trackedInsertion', 'trackedDeletion', 'commentThread']
    */
    allowedMarks?: string[];
    /**
    * Accessible name of a rendered mention. Receives the label and returns the
    * text announced by screen readers. Localize it here.
    *
    * @default (label) => 'Mention: ' + label
    */
    ariaLabel?: (label: string, kind: string) => string;
}

