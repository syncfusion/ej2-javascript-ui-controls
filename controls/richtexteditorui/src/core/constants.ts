export const inlineExecution: string = 'inline-executeAction';
export const blockExecution: string = 'block-executeAction';
export const undoRedoExecution: string = 'undoredo-executeAction';
export const listExecution: string = 'list-executeAction';
export const alignmentxecution: string = 'alignment-executeAction';
export const lineHeightExecution: string = 'lineHeight-executeAction';
export const imageExecution: string = 'image-executeAction';
/**
 * Observer channel for video commands.
 *
 * @hidden
 */
export const videoExecution: string = 'video-executeAction';
/**
 * Observer channel for audio commands.
 *
 * @hidden
 */
export const audioExecution: string = 'audio-executeAction';
export const linkExecution: string = 'link-executeAction';
/**
 * Observer channel emitted by the Table module when a table insertion
 * command is dispatched. The Table core plugin
 * (`src/extensions/table/plugin/table.ts`) subscribes to this channel and forwards the
 * payload to the headless `insertTableCommand`.
 */
export const tableExecution: string = 'table-executeAction';

/**
 * Observer channel emitted by the CodeBlock module when a code block-level
 * command (change language / copy) is dispatched. The CodeBlock core plugin
 * (`src/extensions/code-block/plugin/code-block.ts`) subscribes to this channel and forwards
 * the payload to the headless editor code-block command surface.
 */
export const codeBlockExecution: string = 'codeBlock-executeAction';

/**
 * Observer channel emitted for comment commands (add, reply, edit, delete,
 * resolve, reopen). The comments core plugin (`src/extensions/comments/plugin/comments.ts`)
 * subscribes to this channel and forwards the payload to the headless comment commands.
 *
 * @hidden
 */
export const commentExecution: string = 'comment-executeAction';

/**
 * Observer channel for Track Changes commands (toggle, accept, discard).
 * The Track Changes command plugin (`src/extensions/track-changes/plugin/track-changes.ts`)
 * subscribes to this channel and forwards the payload to the headless commands.
 *
 * @hidden
 */
export const trackChangesExecution: string = 'trackChanges-executeAction';

export const destroyCore: string = 'destroy_core';
