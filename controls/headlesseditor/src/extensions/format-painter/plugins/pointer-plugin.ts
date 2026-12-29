import type { EditorEvent } from '../../../core/events/editor-event';
import type { IDisposable } from '../../../core/events/types';
import type { HeadlessEditor } from '../../../headless-editor/headless-editor';
import { PMEditorView, PMPlugin } from '../../../pm/pm-guard';
import { FORMAT_PAINTER_MODE_CHANGE, FormatPainterMode, FormatPainterModeChangeEventArgs, FormatPainterOptions, FormatPainterStorage } from '../types';

/**
 * Creates the plugin that reflects the painter mode on the editor root and,
 * when enabled, pastes after a pointer selection completes inside the editor.
 *
 * The plugin only acts on a mounted view; a headless editor without a view is unaffected.
 *
 * @param {HeadlessEditor} editor - Editor that owns the painter.
 * @param {FormatPainterOptions} options - Resolved painter options.
 * @returns {PMPlugin} Pointer and root-attribute plugin.
 */
export function createFormatPainterPointerPlugin(editor: HeadlessEditor, options: FormatPainterOptions): PMPlugin {
    const attribute: string | false = options.activeAttribute === undefined ? 'data-format-painter' : options.activeAttribute;
    const autoApply: boolean = options.autoApplyOn === 'pointerup';
    let pointerStarted: boolean = false;
    let destroyed: boolean = false;
    const pendingTimers: Set<number> = new Set<number>();

    return new PMPlugin({
        view(view: PMEditorView): { destroy: () => void } {
            destroyed = false;
            const reflect: (mode: FormatPainterMode) => void = (mode: FormatPainterMode): void => {
                if (attribute === false) {
                    return;
                }
                if (mode === 'idle') {
                    view.dom.removeAttribute(attribute);
                } else {
                    view.dom.setAttribute(attribute, mode);
                }
            };
            reflect(currentMode(editor));
            const subscription: IDisposable = editor.eventBus.subscribe<FormatPainterModeChangeEventArgs>(
                FORMAT_PAINTER_MODE_CHANGE,
                (event: EditorEvent<FormatPainterModeChangeEventArgs>): void => reflect(event.payload.mode)
            );
            return {
                destroy(): void {
                    destroyed = true;
                    subscription.dispose();
                    pendingTimers.forEach((timerId: number): void => clearTimeout(timerId));
                    pendingTimers.clear();
                    reflect('idle');
                }
            };
        },
        props: {
            handleDOMEvents: {
                mousedown(_view: PMEditorView, event: MouseEvent): boolean {
                    pointerStarted = autoApply && event.button === 0;
                    return false;
                },
                mouseup(_view: PMEditorView, event: MouseEvent): boolean {
                    if (!pointerStarted || event.button !== 0) {
                        return false;
                    }
                    pointerStarted = false;
                    // The view reads the DOM selection after mouseup; paste once it has settled.
                    const timerId: number = window.setTimeout((): void => {
                        pendingTimers.delete(timerId);
                        if (destroyed || currentMode(editor) === 'idle') {
                            return;
                        }
                        editor.commands.pasteFormat();
                    }, 0);
                    pendingTimers.add(timerId);
                    return false;
                }
            }
        }
    });
}

/**
 * Reads the painter mode from editor storage.
 *
 * @param {HeadlessEditor} editor - Editor that owns the painter.
 * @returns {FormatPainterMode} Current painter mode.
 */
function currentMode(editor: HeadlessEditor): FormatPainterMode {
    return (editor.storage.formatPainter as FormatPainterStorage).mode;
}
