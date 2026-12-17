/**
 * Table header switch control.
 *
 * Renders an EJ2 `Switch` inside the Table Quick Toolbar dropdown popups:
 * a `Header Row` switch at the top of the `Row` dropdown and a `Header Column`
 * switch at the top of the `Column` dropdown.
 *
 * The switch is a live indicator of the current header state of the table that
 * holds the selection. It is refreshed every time the dropdown opens and is
 * disabled when the editor is read-only / disabled or when the selection is
 * not inside a table.
 */

import { Switch } from '@syncfusion/ej2-buttons';
import { RichTextEditorUI } from '../../richtexteditor-ui/richtexteditor-ui';
import * as classes from '../../base/classes';
import { TableHeaderAxis, getTableHeaderState, toggleSelectedHeaders } from './header-switch';

/**
 * Describes one header switch hosted inside a dropdown popup.
 * @hidden
 */
export interface TableHeaderSwitchDescriptor {
    /** The axis the switch toggles. */
    axis: TableHeaderAxis;
    /** The localized label rendered next to the switch. */
    label: string;
    /** The icon CSS classes rendered before the label. */
    iconCss: string;
}

/**
 * Renders and owns the header switches of the Table Quick Toolbar dropdowns.
 *
 * @hidden
 */
export class TableHeaderSwitchRenderer {
    private parent: RichTextEditorUI;
    private wrappers: Map<TableHeaderAxis, HTMLElement> = new Map<TableHeaderAxis, HTMLElement>();
    private switches: Map<TableHeaderAxis, Switch> = new Map<TableHeaderAxis, Switch>();

    constructor(parent: RichTextEditorUI) {
        this.parent = parent;
    }

    /**
     * Returns the descriptor of the header switch for the given dropdown kind.
     *
     * @param {string} kind - The toolbar item kind (`'Row'` or `'Column'`).
     * @returns {TableHeaderSwitchDescriptor | null} The descriptor, or `null` when the kind has no switch.
     * @hidden
     */
    public getDescriptor(kind: string): TableHeaderSwitchDescriptor | null {
        if (kind === 'Row') {
            return {
                axis: 'row',
                label: this.resolveLabel('headerRow'),
                iconCss: 'e-icons e-table-header'
            };
        }
        if (kind === 'Column') {
            return {
                axis: 'column',
                label: this.resolveLabel('headerColumn'),
                iconCss: 'e-icons e-table-header-column'
            };
        }
        return null;
    }

    /**
     * Renders the header switch of the given dropdown list and syncs its state
     * with the current table.
     *
     * The dropdown rebuilds its list on every open, so the switch is created
     * again for each popup; the previous instance is released first.
     *
     * @param {string} kind - The toolbar item kind (`'Row'` or `'Column'`).
     * @param {HTMLElement} list - The dropdown list element (`<ul>`).
     * @returns {void}
     * @hidden
     */
    public render(kind: string, list: HTMLElement): void {
        const descriptor: TableHeaderSwitchDescriptor | null = this.getDescriptor(kind);
        if (!descriptor) {
            return;
        }
        // The dropdown rebuilds its list on every open, so the previous switch
        // instance is released and a fresh one is created for this popup.
        this.releaseSwitch(descriptor.axis);
        const wrapper: HTMLElement = this.createSwitch(descriptor, list);
        this.sync(descriptor, wrapper);
    }

    /**
     * Destroys every switch instance owned by this renderer.
     *
     * @returns {void}
     * @hidden
     */
    public destroy(): void {
        const axes: TableHeaderAxis[] = Array.from(this.switches.keys());
        for (let i: number = 0; i < axes.length; i++) {
            // why: `i` is a loop counter over a local array, not user input
            // eslint-disable-next-line security/detect-object-injection
            this.releaseSwitch(axes[i]);
        }
    }

    /**
     * Destroys the switch instance of the given axis, if any.
     *
     * @param {string} axis - The axis whose switch instance is released.
     * @returns {void}
     */
    private releaseSwitch(axis: TableHeaderAxis): void {
        const wrapper: HTMLElement = this.wrappers.get(axis);
        if (wrapper) {
            const separator: ChildNode = wrapper.nextSibling;
            if (separator && separator instanceof HTMLElement && separator.getAttribute('role') === 'separator') {
                separator.remove();
            }
            wrapper.remove();
            this.wrappers.delete(axis);
        }
        const instance: Switch = this.switches.get(axis);
        if (instance) {
            instance.destroy();
            this.switches.delete(axis);
        }
    }

    /**
     * Creates the switch wrapper, the label and the EJ2 `Switch` instance and
     * inserts them at the top of the dropdown list.
     *
     * @param {TableHeaderSwitchDescriptor} descriptor - The switch descriptor.
     * @param {HTMLElement} list - The dropdown list element.
     * @returns {HTMLElement} The created wrapper element.
     */
    private createSwitch(descriptor: TableHeaderSwitchDescriptor, list: HTMLElement): HTMLElement {
        const wrapper: HTMLElement = this.parent.createElement('div', {
            className: classes.CLS_TABLE_HEADER_SWITCH + ' ' + classes.CLS_EDITOR_ELEMENTS
        });
        // The icon uses the same `e-menu-icon` element the dropdown menu items
        // use, so it picks up their sizing and alignment rules.
        const icon: HTMLElement = this.parent.createElement('span', {
            className: classes.CLS_MENU_ICON + ' ' + descriptor.iconCss
        });
        icon.setAttribute('aria-hidden', 'true');
        wrapper.appendChild(icon);
        const label: HTMLElement = this.parent.createElement('span', {
            className: classes.CLS_TABLE_HEADER_SWITCH_LABEL,
            attrs: { 'aria-label': descriptor.label }
        });
        label.textContent = descriptor.label;
        label.addEventListener('click', (event: MouseEvent): void => {
            event.preventDefault();
            event.stopPropagation();
            const instance: Switch = this.switches.get(descriptor.axis);
            if (instance && !instance.disabled) {
                this.onChange(descriptor);
                instance.setProperties({ checked: this.readHeaderState(descriptor.axis) });
            }
        });
        wrapper.appendChild(label);
        // The EJ2 Switch expects an `<input>` element as its host; it wraps
        // it in the `e-switch-wrapper` element that carries the CSS class.
        const host: HTMLElement = this.parent.createElement('input', {
            className: classes.CLS_TABLE_HEADER_SWITCH_HOST,
            attrs: { type: 'checkbox' }
        });
        wrapper.appendChild(host);
        list.insertBefore(wrapper, list.firstChild);
        const separator: HTMLElement = this.parent.createElement('li', {
            className: 'e-item e-separator',
            attrs: { 'role': 'separator', 'tabindex': '-1', 'aria-label': 'separator', 'aria-hidden': 'true' }
        });
        list.insertBefore(separator, wrapper.nextSibling);
        const instance: Switch = new Switch({
            cssClass: classes.CLS_TABLE_HEADER_SWITCH_CONTROL,
            checked: false,
            change: (): void => {
                this.onChange(descriptor);
            }
        });
        instance.appendTo(host);
        this.switches.set(descriptor.axis, instance);
        this.wrappers.set(descriptor.axis, wrapper);
        return wrapper;
    }

    /**
     * Refreshes the checked state and the disabled state of the switch.
     *
     * @param {TableHeaderSwitchDescriptor} descriptor - The switch descriptor.
     * @param {HTMLElement} wrapper - The switch wrapper element.
     * @returns {void}
     */
    private sync(descriptor: TableHeaderSwitchDescriptor, wrapper: HTMLElement): void {
        const instance: Switch = this.switches.get(descriptor.axis);
        const state: boolean | null = getTableHeaderState(this.parent, descriptor.axis);
        const inTable: boolean = state !== null;
        const checked: boolean = state === true;
        const disabled: boolean = !inTable || this.parent.readOnly || !this.parent.enabled;
        // Only the properties that actually changed are applied. Writing a
        // property that already holds the target value makes EJ2 re-wire the
        // switch events, which would toggle the switch twice per click.
        const changes: { checked?: boolean; disabled?: boolean } = {};
        if (instance.checked !== checked) {
            changes.checked = checked;
        }
        if (instance.disabled !== disabled) {
            changes.disabled = disabled;
        }
        if (Object.keys(changes).length > 0) {
            instance.setProperties(changes);
        }
        wrapper.setAttribute('aria-disabled', disabled ? 'true' : 'false');
    }

    /**
     * Reads the header state of the given axis.
     *
     * @param {TableHeaderAxis} axis - The axis to read.
     * @returns {boolean} `true` when the axis is a header area.
     */
    private readHeaderState(axis: TableHeaderAxis): boolean {
        return getTableHeaderState(this.parent, axis) === true;
    }

    /**
     * Applies the header toggle when the user flips the switch. The quick
     * toolbar stays open while the synchronous document change runs.
     *
     * @param {TableHeaderSwitchDescriptor} descriptor - The switch descriptor.
     * @returns {void}
     */
    private onChange(descriptor: TableHeaderSwitchDescriptor): void {
        if (this.parent.readOnly || !this.parent.enabled) {
            return;
        }
        this.parent.quickToolbarModule.withQuickToolbarOpen((): boolean => {
            toggleSelectedHeaders(this.parent, descriptor.axis);
            return true;
        });
        this.parent.baseEditorCore.focusEditorView();
    }

    /**
     * Resolves a localized label.
     *
     * @param {string} key - The locale key.
     * @returns {string} The resolved label.
     */
    private resolveLabel(key: string): string {
        const locale: { getConstant?: (key: string) => string } | null = this.parent.localeObj;
        const resolved: string = locale && typeof locale.getConstant === 'function' ? locale.getConstant(key) : '';
        return resolved || key;
    }
}
