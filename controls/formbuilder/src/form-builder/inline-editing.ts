/* eslint-disable @typescript-eslint/no-explicit-any */
import { InlineEditingController, InlineEditBinding, InlineEditContext } from './utils/inline-editing-controller';
import { INLINE_TEXT_SELECTORS } from './utils/inline-editing-selectors';

/**
 * The narrow seam the `InlineEditing` module needs from the owning
 * `FormBuilder`. The module never reaches into `FormBuilder` internals.
 *
 * @private
 */
export interface InlineEditingOwner {
    element: HTMLElement;
    /** The current schema. */
    getCurrentSchema(): any;
    /** Replaces the current schema. */
    setCurrentSchema(schema: any): void;
    /** Re-renders the canvas, optionally scoped to one field. */
    reRenderCanvas(fieldId?: string): void;
    /** Finds a field by id. */
    findComponentById(components: any[], id: string): any;
    /** Pushes a value into the live right-pane editor. */
    syncRightPaneValue(fieldId: string, key: string, value: any): void;
    /** Patches a single canvas node in place. */
    patchCanvasNode(fieldId: string, key: string, value: string, optionIndex?: number): void;
    /** Raises the public `onFieldPropertyChanged` event. */
    notifyPropertyChanged(fieldId: string, key: string, value: any): void;
    /** The locale used for the editor labels. */
    locale: string;
}

/**
 * The injectable inline-editing module.
 *
 * ```ts
 * import { FormBuilder, InlineEditing } from '@syncfusion/ej2-form-builder';
 *
 * FormBuilder.Inject(InlineEditing);
 *
 * const builder = new FormBuilder({ element: '#app' });
 * ```
 *
 * When the module is **not** injected, none of the inline-editing behaviour is
 * present in the Form Builder: no editable text nodes, no canvas options
 * editor, and no extra schema writes.
 *
 * @private
 */
export class InlineEditing {
    // eslint-disable-next-line jsdoc/require-returns, valid-jsdoc
    /** @private */
    protected getModuleName(): string {
        return 'InlineEditing';
    }

    // eslint-disable-next-line valid-jsdoc
    /** @private */
    public destroy(): void {
        // Intentionally empty. The host is owned and destroyed by FormBuilder.
    }
}

/**
 * Owns the runtime for the inline-editing module. It creates the
 * `InlineEditingController`, performs the DOM binding on the canvas and
 * exposes the API the builder and the canvas use.
 *
 * @private
 */
export class InlineEditingHost {
    /** @private */
    public controller: InlineEditingController;
    private owner: InlineEditingOwner;
    private context: InlineEditContext;

    constructor(owner: InlineEditingOwner) {
        this.owner = owner;
        this.context = {
            getSchema: () => this.owner.getCurrentSchema(),
            setSchema: (schema: any) => this.owner.setCurrentSchema(schema),
            refreshCanvas: (fieldId: string) => this.owner.reRenderCanvas(fieldId),
            findField: (fieldId: string) => {
                const schema: any = this.owner.getCurrentSchema();
                return this.owner.findComponentById((schema && schema.components) || [], fieldId);
            },
            syncRightPane: (fieldId: string, key: string, value: any) => {
                this.owner.syncRightPaneValue(fieldId, key, value);
            },
            patchNode: (fieldId: string, key: string, value: string, optionIndex?: number) => {
                this.owner.patchCanvasNode(fieldId, key, value, optionIndex);
            },
            notifyChanged: (fieldId: string, key: string, value: any) => {
                this.owner.notifyPropertyChanged(fieldId, key, value);
            }
        };
        this.controller = new InlineEditingController(this.context);
    }

    // eslint-disable-next-line valid-jsdoc, jsdoc/require-param
    /** @private */
    public bind(element: HTMLElement, binding: InlineEditBinding): void {
        this.controller.bind(element, binding);
    }

    // eslint-disable-next-line valid-jsdoc, jsdoc/require-param
    /** @private */
    public unbind(element?: HTMLElement): void {
        this.controller.unbind(element);
    }

    // eslint-disable-next-line valid-jsdoc, jsdoc/require-param
    /** @private */
    public setValue(fieldId: string, key: string, value: string, optionIndex?: number, tabIndex?: number): void {
        this.controller.setValue(fieldId, key, value, optionIndex, tabIndex);
    }

    // eslint-disable-next-line valid-jsdoc, jsdoc/require-param
    /** @private */
    public setOptions(fieldId: string, options: string[]): void {
        this.controller.setOptions(fieldId, options);
    }

    // eslint-disable-next-line valid-jsdoc, jsdoc/require-param
    /** @private */
    public updateOptions(fieldId: string, update: (options: string[]) => string[]): void {
        this.controller.updateOptions(fieldId, update);
    }

    // eslint-disable-next-line jsdoc/require-returns, valid-jsdoc
    /**
     * The key -> DOM selector registry. It is the only place that knows which
     * key maps to which node.
     *
     * @private
     */
    public getSelectors(): { [key: string]: any } {
        return INLINE_TEXT_SELECTORS;
    }

    // eslint-disable-next-line valid-jsdoc
    /**
     * Tears the host down: every listener, every binding and the controller.
     *
     * @private
     */
    public destroy(): void {
        this.controller.destroy();
    }
}
