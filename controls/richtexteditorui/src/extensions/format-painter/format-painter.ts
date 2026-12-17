/**
 * Format Painter extension.
 *
 * `formatPainterExtension` is part of `standardExtension`. It is not part of the basic preset;
 * add it to `extensions` and add the `FormatPainter` toolbar item to use it. The commands are
 * unavailable while the editor is read-only.
 */

import { ExtensionDefinition, formatPainterExtension as headless } from '@syncfusion/ej2-headless-editor';
import { RichTextEditorUI } from '../../richtexteditor-ui/richtexteditor-ui';
import { IEditorCoreOptions } from '../../core/base/interface';
import { EditorExtensionDefinition, bindExtension, defineExtensionExport } from '../define';
import { FormatPainterSettingsModel, FormatPainterFilterModel } from '../../richtexteditor-ui/model';
import { InlineCommandPlugin } from '../inline/plugin/inline-formats';

type Mode = 'idle' | 'once' | 'sticky';
const PROTECTED_MARKS: string[] = ['link', 'commentThread', 'trackedDeletion'];

/**
 * Gets the Format Painter toolbar item.
 *
 * @param {RichTextEditorUI} editor - Editor that owns the toolbar.
 * @returns {HTMLElement | null} Format Painter toolbar item, if rendered.
 */
function getFormatPainterToolbarItem(editor: RichTextEditorUI): HTMLElement | null {
    const toolbar: { mainToolbar?: { getRenderer(): { getItemElement(id: string): HTMLElement | null } | null } } =
        editor.toolbarModule as unknown as { mainToolbar?: { getRenderer(): { getItemElement(id: string): HTMLElement | null } | null } };
    const renderer: { getItemElement(id: string): HTMLElement | null } | null | undefined =
        toolbar && toolbar.mainToolbar ? toolbar.mainToolbar.getRenderer() : null;
    return renderer ? renderer.getItemElement('FormatPainter') : null;
}

/**
 * Builds the headless definition from the editor's settings.
 *
 * Configures `Alt+Shift+C` to copy without activating paint mode and `Alt+Shift+V` to apply the copied format.
 * These replace the conflicting headless `Mod+Alt` defaults. Pointer selections apply automatically on pointer-up.
 * Protected marks remain excluded regardless of the app's settings.
 *
 * @param {RichTextEditorUI} editor - Editor that owns the settings.
 * @returns {ExtensionDefinition<Object>} Configured headless definition.
 * @hidden
 */
export function configuredHeadless(editor: RichTextEditorUI): ExtensionDefinition<Object> {
    const settings: FormatPainterSettingsModel = editor.formatPainterSettings || {};
    const exclude: FormatPainterFilterModel = Object.assign({}, settings.exclude);
    const marks: string[] = PROTECTED_MARKS.slice();
    (exclude.marks || []).forEach((name: string): void => {
        if (marks.indexOf(name) === -1) {
            marks.push(name);
        }
    });
    exclude.marks = marks;
    return (headless as ExtensionDefinition<Object>).configure(
        {
            shortcuts: { copy: 'Alt-Shift-c', paste: 'Alt-Shift-v' },
            autoApplyOn: 'pointerup',
            include: Object.assign({}, settings.include),
            exclude: exclude
        } as Partial<Object>
    );
}

/**
 * Shows the toolbar button as pressed while a painter mode is active.
 *
 * @param {RichTextEditorUI} editor - Editor that owns the toolbar.
 * @param {boolean} active - True while once or sticky mode is active.
 * @returns {void}
 */
function updatePressedState(editor: RichTextEditorUI, active: boolean): void {
    const item: HTMLElement | null = getFormatPainterToolbarItem(editor);
    if (item) {
        item.classList.toggle('e-active', active);
        const button: HTMLElement = (item.querySelector('button') as HTMLElement) || item;
        button.setAttribute('aria-pressed', active ? 'true' : 'false');
    }
}

/**
 * Binds the Format Painter commands to one editor.
 *
 * @param {RichTextEditorUI} editor - Editor that owns the plugin.
 * @returns {ExtensionDefinition<Object>} Bound extension.
 */
function createFormatPainterExtension(editor: RichTextEditorUI): ExtensionDefinition<Object> {
    return bindExtension(editor, configuredHeadless(editor), {}, (bound: RichTextEditorUI): void => {
        const subscribed: WeakSet<object> = new WeakSet<object>();
        const watch: (core: IEditorCoreOptions) => void = (core: IEditorCoreOptions): void => {
            if (!subscribed.has(core.editor)) {
                subscribed.add(core.editor);
                const item: HTMLElement | null = getFormatPainterToolbarItem(bound);
                if (item) {
                    item.addEventListener('dblclick', (event: MouseEvent): void => {
                        event.preventDefault();
                        core.editor.commands.copyFormat({ mode: 'sticky' });
                    });
                }
                core.editor.on('formatPainterModeChange', (args: { previousMode: Mode; mode: Mode; hasCopiedFormat: boolean }): void => {
                    updatePressedState(bound, args.mode !== 'idle');
                    bound.trigger('formatPainterStateChange', Object.assign({ name: 'formatPainterStateChange' }, args));
                });
                core.editor.on('formatPainted', (args: { ranges: Array<{ from: number; to: number }>; marks: string[];
                    blockApplied: boolean; mode: Mode }): void => {
                    bound.trigger('formatPainted', Object.assign({ name: 'formatPainted' }, args));
                });
            }
        };
        new InlineCommandPlugin(bound.baseEditorCore, {
            formatPainter: (core: IEditorCoreOptions): void => {
                watch(core);
                const mode: string = (core.editor.storage as { formatPainter: { mode: string } }).formatPainter.mode;
                if (mode === 'idle') {
                    core.editor.commands.copyFormat({ mode: 'once' });
                } else {
                    core.editor.commands.stopFormatPainter();
                }
            },
            copyFormat: (core: IEditorCoreOptions, args?: { mode?: 'once' | 'sticky' | 'none' }): void => {
                watch(core);
                core.editor.commands.copyFormat({ mode: args && args.mode ? args.mode : 'once' });
            },
            pasteFormat: (core: IEditorCoreOptions): void => {
                watch(core);
                core.editor.commands.pasteFormat();
            },
            stopFormatPainter: (core: IEditorCoreOptions): void => {
                watch(core);
                core.editor.commands.stopFormatPainter();
            },
            clearCopiedFormat: (core: IEditorCoreOptions): void => {
                watch(core);
                core.editor.commands.clearCopiedFormat();
            }
        });
    });
}

/**
 * Format Painter extension. Add it to `extensions` to load Format Painter.
 */
export const formatPainterExtension: EditorExtensionDefinition = defineExtensionExport(headless, createFormatPainterExtension);
