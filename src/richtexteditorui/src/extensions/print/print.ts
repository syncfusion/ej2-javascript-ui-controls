import { CLS_PRINT } from '../../base/classes';
import { CLS_EDITOR_UI } from '../../common/classes';
import { RichTextEditorUI } from '../../richtexteditor-ui/richtexteditor-ui';
import { EditorExtensionDefinition } from '../define';
import { EditorUIExtensionInstance, editorDefineUIExtension } from '../ui-extension';
import { PrintModule } from './print-module';

/**
 * Binds isolated printing to an editor without a headless command.
 *
 * @param {RichTextEditorUI} editor - Owning editor.
 * @returns {EditorUIExtensionInstance} Disposable binding.
 */
function createPrintExtension(editor: RichTextEditorUI): EditorUIExtensionInstance {
    let busy: boolean = false;
    const refresh: () => void = (): void => {
        if (editor.toolbarModule && editor.toolbarModule.mainToolbar) {
            editor.toolbarModule.mainToolbar.getRenderer().enableToolbarItems(['Print'], editor.enabled !== false && !busy);
        }
    };
    const module: PrintModule = new PrintModule({
        document: editor.element.ownerDocument,
        contentClasses: editor.inputElement.className,
        wrapperClasses: CLS_EDITOR_UI + ' ' + CLS_PRINT + ' ' + (editor.cssClass || ''),
        getHtml: (): string => editor.getHtml(),
        begin: (): boolean => true,
        complete: (): void => { /* the pipeline raises commandExecuted */ },
        busy: (active: boolean): void => { busy = active; refresh(); },
        open: (): Window => {
            const view: Window = editor.element.ownerDocument.defaultView;
            const screen: Screen = view.screen;
            const width: number = screen.availWidth;
            const height: number = screen.availHeight;
            const popup: Window = view.open('', '_blank',
                                            'popup=yes,left=0,top=0,width=' + width + ',height=' + height + ',resizable=yes,scrollbars=yes');
            if (popup) {
                // Browser policy may ignore sizing; this is not the permission-gated Fullscreen API.
                try {
                    popup.moveTo(0, 0);
                    popup.resizeTo(width, height);
                } catch (error) {
                    // Restricted window management must not prevent printing.
                }
            }
            return popup;
        }
    });
    const request: (args: { handled: boolean }) => void = (args: { handled: boolean }): void => {
        args.handled = true;
        editor.editorController.run(editor, { command: 'print', source: 'api' });
    };
    editor.editorController.getPipeline().registerHandler('print', { run: (): void => { module.print(); } });
    editor.on('printRequest', request, module);
    editor.on('printToolbarRefresh', refresh, module);
    return {
        destroy: (): void => {
            editor.off('printRequest', request);
            editor.off('printToolbarRefresh', refresh);
            module.destroyModule();
        }
    };
}

/**
 * Print extension. Pass it in `extensions` to enable the Print toolbar item
 * and isolated document printing through `editor.ui.print()`.
 *
 * @public
 */
export const printExtension: EditorExtensionDefinition = editorDefineUIExtension({
    name: 'print',
    create: createPrintExtension
});
