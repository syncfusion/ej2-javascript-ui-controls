/* eslint-disable @typescript-eslint/no-explicit-any */
import { FormNode, FormSchema } from '@syncfusion/ej2-form-renderer';

/**
 * Describes one editable element.
 *
 * @private
 */
export interface InlineEditBinding {
    /**
     * The schema property this element edits. Opaque to the controller — it is
     * never compared against a list of property names, so any property that
     * holds text can be bound (`label`, `description`, `cardTitle`, …).
     */
    key: string;
    /** Id of the field the element belongs to. */
    fieldId: string;
    /** Placeholder shown when the value is empty. */
    placeholder?: string;
    /** Allow line breaks (Enter inserts a newline instead of committing). */
    multiline?: boolean;
    /** Index in an array-valued property, such as a radio option label. */
    optionIndex?: number;
    /** Index in a tab header array. */
    tabIndex?: number;
    /** Invoked after a successful commit. */
    onCommit?: (fieldId: string, key: string, value: string) => void;
}

/**
 * The seam the builder supplies to the controller. The controller never
 * reaches into `FormBuilder` internals — it only uses this context.
 *
 * @private
 */
export interface InlineEditContext {
    /** The current schema. */
    getSchema(): FormSchema;
    /** Replaces the current schema. */
    setSchema(schema: FormSchema): void;
    /** Rerenders the changed field after a structural property update. */
    refreshCanvas?(fieldId: string): void;
    /** Finds a field by id. The builder wires this to its existing
     *  `findComponentById` — no traversal is implemented in the controller. */
    findField(fieldId: string): FormNode | null;
    /** Pushes a value into the live right-pane editor for that field/key. */
    syncRightPane(fieldId: string, key: string, value: any): void;
    /** Patches the single node that renders `key` for `fieldId`, in place. */
    patchNode(fieldId: string, key: string, value: string, optionIndex?: number): void;
    /**
     * Optional notification fired after a successful commit, so the builder can
     * raise `onFieldPropertyChanged` exactly as the right-pane save path does.
     */
    notifyChanged?(fieldId: string, key: string, value: any): void;
}

/** @private */
interface BoundEntry {
    element: HTMLElement;
    binding: InlineEditBinding;
    lastCommitted: string;
    focusIn: (e: FocusEvent) => void;
    focusOut: (e: FocusEvent) => void;
    keyDown: (e: KeyboardEvent) => void;
    mouseDown: (e: MouseEvent) => void;
    input: (e: Event) => void;
}

/**
 * The inline-editing root map.
 *
 * A plain injectable class (not an EJ2 Component). Create one instance, bind
 * the elements you want editable, and it handles focus, commit, schema
 * mutation, right-pane sync and canvas patching for you.
 *
 * @private
 */
export class InlineEditingController {

    private context: InlineEditContext;
    private entries: Map<HTMLElement, BoundEntry> = new Map<HTMLElement, BoundEntry>();
    private destroyed: boolean = false;

    constructor(context: InlineEditContext) {
        this.context = context;
    }

    // eslint-disable-next-line valid-jsdoc, jsdoc/require-param
    /** @private */
    public bind(element: HTMLElement, binding: InlineEditBinding): void {
        if (this.destroyed || !element || !binding || !binding.key || !binding.fieldId) {
            return;
        }
        if (this.entries.has(element)) {
            this.unbind(element);
        }

        element.setAttribute('contenteditable', 'plaintext-only');
        element.setAttribute('spellcheck', 'false');
        element.setAttribute('data-inline-editable', 'true');
        element.setAttribute('data-inline-key', binding.key);
        element.setAttribute('data-inline-field-id', binding.fieldId);
        if (binding.placeholder) {
            element.setAttribute('data-placeholder', binding.placeholder);
        }
        if (binding.multiline) {
            element.setAttribute('data-multiline', 'true');
        }
        if (!element.getAttribute('role')) {
            element.setAttribute('role', 'textbox');
        }

        const entry: BoundEntry = {
            element: element,
            binding: binding,
            lastCommitted: this.readValue(element),
            focusIn: null as any,
            focusOut: null as any,
            keyDown: null as any,
            mouseDown: null as any,
            input: null as any
        };

        entry.focusIn = () => {
            const wrapper: HTMLElement | null = element.closest('.form-field-wrapper') as HTMLElement | null;
            if (wrapper) {
                wrapper.classList.add('is-editing');
            }
        };

        entry.focusOut = (e: FocusEvent) => {
            const next: HTMLElement | null = (e as any).relatedTarget as HTMLElement | null;
            if (next && element.parentNode && element.parentNode.contains(next)) {
                return;
            }
            this.commit(entry);
            const wrapper: HTMLElement | null = element.closest('.form-field-wrapper') as HTMLElement | null;
            if (wrapper) {
                wrapper.classList.remove('is-editing');
            }
        };

        entry.keyDown = (e: KeyboardEvent) => {
            if (e.key === 'Enter' && !binding.multiline) {
                e.preventDefault();
                this.commit(entry);
                element.blur();
                return;
            }
            if (e.key === 'Escape') {
                e.preventDefault();
                this.revert(entry);
                element.blur();
                return;
            }
            // Stop the wrapper's Enter -> select-field shortcut from firing.
            e.stopPropagation();
        };

        entry.mouseDown = (e: MouseEvent) => {
            // Defeat EJ2 Draggable + native drag-from-text-selection so the
            // caret lands in the editable instead of starting a drag.
            e.stopPropagation();
        };

        entry.input = () => {
            this.updateEmptyState(entry);
        };

        element.addEventListener('focusin', entry.focusIn);
        element.addEventListener('focusout', entry.focusOut);
        element.addEventListener('keydown', entry.keyDown);
        element.addEventListener('mousedown', entry.mouseDown);
        element.addEventListener('input', entry.input);

        this.entries.set(element, entry);
        this.updateEmptyState(entry);
    }

    // eslint-disable-next-line valid-jsdoc, jsdoc/require-param
    /** @private */
    public unbind(element?: HTMLElement): void {
        if (!element) {
            const all: HTMLElement[] = Array.from(this.entries.keys());
            for (let i: number = 0; i < all.length; i++) {
                this.unbind(all[i as number]);
            }
            return;
        }
        const entry: BoundEntry | undefined = this.entries.get(element);
        if (!entry) {
            return;
        }
        element.removeEventListener('focusin', entry.focusIn);
        element.removeEventListener('focusout', entry.focusOut);
        element.removeEventListener('keydown', entry.keyDown);
        element.removeEventListener('mousedown', entry.mouseDown);
        element.removeEventListener('input', entry.input);
        element.removeAttribute('contenteditable');
        // Revert the injection-state attribute to 'false' so it remains in
        // the DOM and reflects the (now unbound) state. The key and field-id
        // attributes are kept for traceability.
        element.setAttribute('data-inline-editable', 'false');
        this.entries.delete(element);
    }

    // eslint-disable-next-line valid-jsdoc, jsdoc/require-param
    /** @private */
    public setValue(
        fieldId: string,
        key: string,
        value: string,
        optionIndex?: number,
        tabIndex?: number
    ): void {
        if (this.destroyed || !fieldId || !key) {
            return;
        }
        const field: FormNode | null = this.context.findField(fieldId);
        if (!field) {
            return;
        }
        if (tabIndex !== undefined) {
            const fieldTabs: any[] = Array.isArray((field as any).tabItems)
                ? (field as any).tabItems
                : (Array.isArray((field as any).tabs) ? (field as any).tabs : []);
            const tabOptions: string[] = Array.isArray((field as any).tabOptions)
                ? (field as any).tabOptions.slice()
                : fieldTabs.map((tab: any) => String(tab.header || ''));
            if (tabIndex < 0 || tabIndex >= tabOptions.length || tabOptions[tabIndex as number] === value) {
                return;
            }
            tabOptions[tabIndex as number] = value;
            const updatedField: any = { ...field, tabOptions: tabOptions };
            if (Array.isArray((field as any).tabItems)) {
                updatedField.tabItems = (field as any).tabItems.map((tab: any, index: number) =>
                    index === tabIndex ? { ...tab, header: value } : tab
                );
            }
            if (Array.isArray((field as any).tabs)) {
                updatedField.tabs = (field as any).tabs.map((tab: any, index: number) =>
                    index === tabIndex ? { ...tab, header: value } : tab
                );
            }
            const schema: FormSchema = this.context.getSchema();
            const components: FormNode[] = (schema.components as FormNode[]) || [];
            this.context.setSchema({
                ...schema,
                components: this.replaceById(components, fieldId, updatedField as FormNode)
            });
            this.context.syncRightPane(fieldId, 'tabOptions', tabOptions);
            this.context.patchNode(fieldId, 'tabOptions', value, tabIndex);
            if (this.context.notifyChanged) {
                this.context.notifyChanged(fieldId, 'tabOptions', tabOptions);
            }
            return;
        }
        if (optionIndex !== undefined) {
            const options: string[] = Array.isArray((field as any).options)
                ? (field as any).options.slice()
                : [];
            if (optionIndex < 0 || optionIndex >= options.length || options[optionIndex as number] === value) {
                return;
            }
            options[optionIndex as number] = value;
            const updatedField: FormNode = { ...field, options: options } as FormNode;
            const schema: FormSchema = this.context.getSchema();
            const components: FormNode[] = (schema.components as FormNode[]) || [];
            this.context.setSchema({
                ...schema,
                components: this.replaceById(components, fieldId, updatedField)
            });
            this.context.syncRightPane(fieldId, 'options', options);
            this.context.patchNode(fieldId, 'options', value, optionIndex);
            if (this.context.notifyChanged) {
                this.context.notifyChanged(fieldId, 'options', options);
            }
            return;
        }
        const previous: any = (field as any)[key as any];
        if (previous === value) {
            return;
        }
        const updatedField: FormNode = { ...field, [key]: value } as FormNode;
        const schema: FormSchema = this.context.getSchema();
        const components: FormNode[] = (schema.components as FormNode[]) || [];
        this.context.setSchema({
            ...schema,
            components: this.replaceById(components, fieldId, updatedField)
        });
        this.context.syncRightPane(fieldId, key, value);
        // Patch the single node in place — no full canvas re-render, so the
        // caret, the scroll position and the DOM identity all survive.
        this.context.patchNode(fieldId, key, value);
        if (this.context.notifyChanged) {
            this.context.notifyChanged(fieldId, key, value);
        }
    }

    // eslint-disable-next-line valid-jsdoc, jsdoc/require-param
    /** @private */
    public setOptions(fieldId: string, options: string[]): void {
        if (this.destroyed || !fieldId || !Array.isArray(options)) {
            return;
        }
        const field: FormNode | null = this.context.findField(fieldId);
        if (!field || !this.getOptions(field)) {
            return;
        }
        this.applyOptions(fieldId, field, options);
    }

    // eslint-disable-next-line valid-jsdoc, jsdoc/require-param
    /** @private */
    public updateOptions(fieldId: string, update: (options: string[]) => string[]): void {
        if (this.destroyed || !fieldId) {
            return;
        }
        const field: FormNode | null = this.context.findField(fieldId);
        if (!field) {
            return;
        }
        const currentOptions: string[] | null = this.getOptions(field);
        if (!currentOptions) {
            return;
        }
        const updatedOptions: string[] = update(currentOptions);
        if (!Array.isArray(updatedOptions) ||
            !updatedOptions.every((option: any) => typeof option === 'string')) {
            return;
        }
        this.applyOptions(fieldId, field, updatedOptions);
    }

    private getOptions(field: FormNode): string[] | null {
        const options: any = (field as any).options;
        if (Array.isArray(options) && options.every((option: any) => typeof option === 'string')) {
            return options.slice();
        }
        if ((options === undefined || options === null) &&
            (field.type === 'checkboxGroup' || field.type === 'radio')) {
            return ['Option 1'];
        }
        return null;
    }

    private applyOptions(fieldId: string, field: FormNode, options: string[]): void {
        const updatedOptions: string[] = options.slice();
        const schema: FormSchema = this.context.getSchema();
        const components: FormNode[] = (schema.components as FormNode[]) || [];
        this.context.setSchema({
            ...schema,
            components: this.replaceById(components, fieldId, {
                ...field,
                options: updatedOptions
            } as FormNode)
        });
        this.context.syncRightPane(fieldId, 'options', updatedOptions);
        if (this.context.notifyChanged) {
            this.context.notifyChanged(fieldId, 'options', updatedOptions);
        }
        if (this.context.refreshCanvas) {
            this.context.refreshCanvas(fieldId);
        }
    }

    // eslint-disable-next-line valid-jsdoc
    /** @private */
    public destroy(): void {
        if (this.destroyed) {
            return;
        }
        this.unbind();
        this.destroyed = true;
    }

    private commit(entry: BoundEntry): void {
        const value: string = this.readValue(entry.element);
        if (value === entry.lastCommitted) {
            return;
        }
        entry.lastCommitted = value;
        this.setValue(
            entry.binding.fieldId,
            entry.binding.key,
            value,
            entry.binding.optionIndex,
            entry.binding.tabIndex
        );
        if (entry.binding.onCommit) {
            entry.binding.onCommit(entry.binding.fieldId, entry.binding.key, value);
        }
    }

    private revert(entry: BoundEntry): void {
        entry.element.textContent = entry.lastCommitted;
        this.updateEmptyState(entry);
    }

    private readValue(element: HTMLElement): string {
        return (element.textContent || '').replace(/\u00a0/g, ' ').trim();
    }

    private updateEmptyState(entry: BoundEntry): void {
        if (entry.binding.placeholder) {
            const empty: boolean = this.readValue(entry.element).length === 0;
            entry.element.setAttribute('data-empty', empty ? 'true' : 'false');
        }
    }

    private replaceById(components: FormNode[], targetId: string, replacement: FormNode): FormNode[] {
        return components.map((comp: FormNode) => {
            if (comp.id === targetId) {
                return replacement;
            }
            const out: any = { ...comp };
            if (comp.children) {
                out.children = this.replaceById(comp.children, targetId, replacement);
            }
            if (comp.tabItems) {
                out.tabItems = comp.tabItems.map((tab: any) => ({
                    ...tab,
                    content: tab.content ? this.replaceById(tab.content, targetId, replacement) : tab.content
                }));
            }
            if (comp.tableCells) {
                out.tableCells = comp.tableCells.map((row: FormNode[][]) =>
                    row.map((cell: FormNode[]) => this.replaceById(cell, targetId, replacement)));
            }
            return out as FormNode;
        });
    }
}
