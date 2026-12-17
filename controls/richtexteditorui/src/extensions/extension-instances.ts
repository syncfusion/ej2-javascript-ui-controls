/**
 * Extension instances owned by one editor.
 *
 * This is not a list of extensions. A slot exists only for a module that the
 * component or another module reaches through the editor. The component stores
 * the instance that an extension's `plugins` contributor creates without
 * importing its class. Every slot may be empty, and `destroy()` allows a
 * missing module. Core command plugins have no slot: each one subscribes to
 * `destroyCore` and removes its own listeners when the editor core is destroyed.
 */
export interface IExtensionInstances {
    linkModule: any;
    imageModule: any;
    videoModule: any;
    audioModule: any;
    tableModule: any;
    codeBlockModule: any;
    slashCommandModule: any;
    mentionModule: any;
    importExportModule: any;
    pasteCleanupModule: any;
    counterModule: any;
    commentsModule: any;
    trackChangesModule: any;
    versionHistoryModule: any;
    resizeModule: any;
    sourceCodeModule: any;
    fullScreenModule: any;
    aiAssistModule: any;
}
