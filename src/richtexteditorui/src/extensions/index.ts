/**
 * Public extension exports.
 *
 * Each extension export is an opaque `{ name }` handle for
 * `RichTextEditorUI.extensions`. Presets list the extension files; the component
 * does not. `ExtensionDefinition` and the Headless Editor types its fields use
 * are re-exported so an app needs no import from the Headless Editor.
 */

/** Emoji and special character UI extension.
 *
 * @public
 */
export { emojiExtension } from './emoji/emoji';
export { boldExtension } from './bold/bold';
export { italicExtension } from './italic/italic';
export { underlineExtension } from './underline/underline';
export { strikeThroughExtension } from './strike-through/strike-through';
export { subscriptExtension } from './subscript/subscript';
export { superscriptExtension } from './superscript/superscript';
export { toLowerCaseExtension } from './lowercase/lowercase';
export { toUpperCaseExtension } from './uppercase/uppercase';
export { formatsExtension } from './formats/formats';
export { quoteExtension } from './quote/quote';
export { calloutExtension } from './callout/callout';
export { horizontalRuleExtension } from './horizontal-rule/horizontal-rule';
export { collapsibleExtension } from './collapsible/collapsible';
export { codeBlockExtension } from './code-block/code-block';
export { clearFormatExtension } from './clear-format/clear-format';
export { formatPainterExtension } from './format-painter/format-painter';
export { fontColorExtension } from './font-color/font-color';
export { backgroundColorExtension } from './background-color/background-color';
export { fontFamilyExtension } from './font-family/font-family';
export { fontSizeExtension } from './font-size/font-size';
export { lineHeightExtension } from './line-height/line-height';
export { inlineCodeExtension } from './inline-code/inline-code';
export { listExtension } from './list/list';
export { checklistExtension } from './checklist/checklist';
export { indentOutdentExtension } from './indent-outdent/indent-outdent';
export { alignmentExtension } from './alignment/alignment';
export { linkExtension } from './link/link';
export { tableExtension } from './table/table';
export { imageExtension } from './image/image';
export { videoExtension } from './video/video'; // @public
export { audioExtension } from './audio/audio'; // @public
export { slashCommandExtension } from './slash-command/slash-command';
export { mentionExtension } from './mention/mention';
export { MentionModule, MentionSession } from './mention/mention-module';
export { importExportExtension } from './import-export/import-export';
export { markdownExtension } from './markdown/markdown';
/**
 * Paste cleanup extension. Pass it in `extensions` to load paste cleanup.
 *
 * @public
 */
export { pasteCleanupExtension } from './paste-cleanup/paste-cleanup';
/**
 * Options of `pasteCleanupExtension`.
 *
 * @hidden
 */
export { PasteCleanupOptions } from './paste-cleanup/paste-cleanup-module';
/**
 * Paste cleanup pipeline contracts used by `PasteCleanupOptions`.
 *
 * @hidden
 */
export { ISourceNormalizer, IClipboardContext, IPasteContext, ISourceProbe, PasteSource, PasteMode } from './paste-cleanup/pipeline/types';
export { IPasteDiagnostics, IImageReport } from './paste-cleanup/pipeline/types';
export { counterExtension } from './counter/counter';
export { commentsExtension } from './comments/comments';
export { IndexedDbCommentProvider } from '@syncfusion/ej2-headless-editor';
export type { CommentProvider, CommentUser, CommentOrphanPolicy, CommentThread, CommentMessage } from '@syncfusion/ej2-headless-editor';
export type { CommentAuthor, CommentContent, CommentContentFormat } from '@syncfusion/ej2-headless-editor';
export type { StoredThread, ThreadAnchor, ThreadStatus, CommentAction, CommentChange } from '@syncfusion/ej2-headless-editor';
export type { CommentDeleteReason, CommentSyncStatus, CommentSyncReason } from '@syncfusion/ej2-headless-editor';
export { trackChangesExtension } from './track-changes/track-changes';
export { TrackedChangeType, TrackChangeAction, TrackChangesUser, TrackedChangeAuthor, TrackedChangeView } from './track-changes/interface';
export { TrackedChangesFilter, TrackChangesResolveHandler } from './track-changes/interface';
export { TrackChangeRecordedEventArgs, TrackChangeResolvingEventArgs, TrackChangeResolvedEventArgs } from './track-changes/interface';
export { TrackedChangesCommand } from './track-changes/interface';
export type { ChangeOperation } from '@syncfusion/ej2-headless-editor';
export { versionHistoryExtension } from './version-history/version-history';
export { VersionHistoryPermission, VersionSource, VersionChangeOrigin, VersionHistoryUser } from './version-history/interface';
export { VersionAuthor, VersionView, VersionHistoryPermissionHandler, VersionHistoryWriterHandler } from './version-history/interface';
export { VersionQuery, VersionPage, VersionRestoreReason } from './version-history/interface';
export { VersionRestoreResult, VersionCreatedEventArgs, VersionRestoringEventArgs } from './version-history/interface';
export { VersionRestoredEventArgs, VersionUpdateKind, VersionUpdatedEventArgs, VersionDeletedEventArgs } from './version-history/interface';
export { VersionOperation, VersionOperationFailedEventArgs } from './version-history/interface';
export { IndexedDbVersionHistoryStorage, RemoteVersionHistoryStorage } from '@syncfusion/ej2-headless-editor';
export { OfflineQueueVersionHistoryStorage, VersionUnavailableError } from '@syncfusion/ej2-headless-editor';
export type { VersionHistoryStorage, VersionSnapshotMetadata, VersionSnapshot, VersionExport } from '@syncfusion/ej2-headless-editor';
export type { VersionHistoryWatchHandle, VersionHistoryOperationContext } from '@syncfusion/ej2-headless-editor';
export type { RemoteVersionHistoryStorageOptions } from '@syncfusion/ej2-headless-editor';
export { collaborationExtension } from './collaboration/collaboration';
export { resizeExtension } from './resize/resize'; // @public
export { sourceCodeExtension } from './source-code/source-code'; /* @public */
export { fullScreenExtension } from './full-screen/full-screen'; // @public
export { findReplaceExtension } from './find-replace/find-replace'; // @public
export { aiAssistExtension } from './ai-assist/ai-assist'; // @public
export { LinkEventArgs } from './link/interface';
export { ImageEventArgs } from './image/interface';
export { VideoEventArgs } from './video/interface'; // @public
export { AudioEventArgs } from './audio/interface'; // @public
export { basicExtension } from './presets/basic';
export { standardExtension } from './presets/standard'; // @public
export { editorDefineUIExtension } from './ui-extension';
export type { EditorExtension, EditorTemplateView, EditorUIExtensionConfig, EditorUIExtensionContext } from './ui-extension';
export type { EditorUIExtensionInstance } from './ui-extension';
export { editorDefineExtension } from './define';
export type { EditorExtensionDefinition } from './define';
export type { ExtensionDefinition, Command, CommandContext, CommandMeta, NodeDefinition, NodeGroup } from './extension-definition';
export type { AttributeDefinition, MarkDefinition, InputRuleDefinition, InputRuleContext, ExtensionDOMSpecs } from './extension-definition';
export type { NodeDOMDescriptor, MarkDOMDescriptor, DOMOutputDescriptor, NodeViewConstructor } from './extension-definition';
export type { NodeViewDescriptor, ExtensionScope } from './extension-definition';
export { NodeContent } from './extension-definition';

export { printExtension } from './print/print'; // @public
