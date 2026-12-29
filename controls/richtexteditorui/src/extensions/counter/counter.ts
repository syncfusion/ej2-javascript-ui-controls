/**
 * Counter extension.
 *
 * `counterExtension` is the unbound definition used by apps and `extend`.
 * `createCounterExtension` binds it (configured from `counterSettings`) and
 * queues an RTE module that renders the built-in status footer.
 *
 * The counter is always configured, so `editor.storage.counter` is always
 * readable. The built-in status renders only the units whose `enable` is
 * `true`. If both are off, the status is hidden.
 */

import { ExtensionDefinition, counterExtension as headlessCounter } from '@syncfusion/ej2-headless-editor';
import { RichTextEditorUI } from '../../richtexteditor-ui/richtexteditor-ui';
import { CounterUnitSettings } from '../../richtexteditor-ui/model/counter-settings';
import { EditorExtensionDefinition, bindExtension, defineExtensionExport } from '../define';
import { CounterModule } from './counter-module';

/** Resolved limit, autoTrim and visibility values for one count unit. */
interface ResolvedUnitOptions {
    enable: boolean;
    limit: number;
    autoTrim: boolean;
}

/**
 * Reads the unit options from `counterSettings`, applying the defaults for
 * omitted fields.
 *
 * The settings model holds plain objects for the two units, so an app that
 * configures only one field replaces the whole unit object and the other
 * fields are absent. The resolved values are written back to the model so
 * the settings read the same way the counter is configured.
 *
 * @param {CounterUnitSettings} unit - Unit settings from the model.
 * @returns {ResolvedUnitOptions} Resolved unit options.
 */
function unitOptions(unit: CounterUnitSettings): ResolvedUnitOptions {
    const enable: boolean = unit.enable !== false;
    const limit: number = unit.limit !== undefined ? unit.limit : -1;
    const autoTrim: boolean = unit.autoTrim !== undefined ? unit.autoTrim : true;
    unit.enable = enable;
    unit.limit = limit;
    unit.autoTrim = autoTrim;
    return { enable: enable, limit: limit, autoTrim: autoTrim };
}

/**
 * Binds the counter to one editor.
 *
 * The RTE module is created here, in `bindExtension`'s factory, after
 * `EditorCore` exists. It is assigned to the editor's `counterModule` slot so
 * destroy logic can reach it without importing the class.
 *
 * @param {RichTextEditorUI} editor - Editor that owns the counter and status.
 * @returns {ExtensionDefinition<Object>} Bound counter extension.
 */
function createCounterExtension(editor: RichTextEditorUI): ExtensionDefinition<Object> {
    const configured: ExtensionDefinition<Object> = headlessCounter.configure({
        characters: unitOptions(editor.counterSettings.characters),
        words: unitOptions(editor.counterSettings.words)
    } as Object);
    return bindExtension(editor, configured, {}, (ed: RichTextEditorUI): void => {
        ed.counterModule = new CounterModule(ed);
    });
}

/**
 * Counter extension. Pass it in `extensions` to load the word and character counter.
 * The status is shown only for the units whose `enable` is `true`.
 */
export const counterExtension: EditorExtensionDefinition = defineExtensionExport(
    headlessCounter,
    createCounterExtension
);
