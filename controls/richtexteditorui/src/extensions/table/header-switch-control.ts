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
import {
    TableHeaderAxis, getTableHeaderState, toggleSelectedHeaders, getRowNumbersState, toggleSelectedRowNumbers
} from './header-switch';

/**
 * Describes one switch hosted inside a dropdown popup.
 * @hidden
 */
export interface TableHeaderSwitchDescriptor {
    /** The item the switch toggles: a header axis, or `'rowNumbers'`. */
    axis: TableHeaderAxis | 'rowNumbers';
    /** The localized label rendered next to the switch. */
    label: string;
    /** The icon CSS classes rendered before the label. */
    iconCss: string;
    /** The CSS class of the switch wrapper, so each item can be styled on its own. */
    wrapperCss: string;
    /** The CSS class of the EJ2 Switch control of this item. */
    controlCss: string;
}

/**
 * Renders and owns the header switches of the Table Quick Toolbar dropdowns.
 *
 * @hidden
 */
export class TableHeaderSwitchRenderer {
    private parent: RichTextEditorUI;
    private wrappers: Map<TableHeaderSwitchDescriptor['axis'], HTMLElement> = new Map<TableHeaderSwitchDescriptor['axis'], HTMLElement>();
    private switches: Map<TableHeaderSwitchDescriptor['axis'], Switch> = new Map<TableHeaderSwitchDescriptor['axis'], Switch>();

    constructor(parent: RichTextEditorUI) {
        this.parent = parent;
    }

    /**
     * Returns the switches of the given dropdown kind, top to bottom.
     *
     * @param {string} kind - The toolbar item kind (`'Row'` or `'Column'`).
     * @returns {TableHeaderSwitchDescriptor[]} The descriptors; empty when the kind has no switch.
     * @hidden
     */
    public getDescriptors(kind: string): TableHeaderSwitchDescriptor[] {
        if (kind === 'Row') {
            return [
                {
                    axis: 'row',
                    label: this.resolveLabel('headerRow'),
                    iconCss: 'e-icons e-table-header',
                    wrapperCss: classes.CLS_TABLE_HEADER_SWITCH,
                    controlCss: classes.CLS_HEADER_ROW_SWITCH_CONTROL
                },
                {
                    axis: 'rowNumbers',
                    label: this.resolveLabel('rowNumbers'),
                    iconCss: 'e-icons e-table-row-numbers',
                    wrapperCss: classes.CLS_TABLE_ROW_NUMBERS_SWITCH,
                    controlCss: classes.CLS_ROW_NUMBERS_SWITCH_CONTROL
                }
            ];
        }
        if (kind === 'Column') {
            return [
                {
                    axis: 'column',
                    label: this.resolveLabel('headerColumn'),
                    iconCss: 'e-icons e-table-header-column',
                    wrapperCss: classes.CLS_TABLE_HEADER_SWITCH,
                    controlCss: classes.CLS_HEADER_COLUMN_SWITCH_CONTROL
                }
            ];
        }
        return [];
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
        const descriptors: TableHeaderSwitchDescriptor[] = this.getDescriptors(kind);
        // The dropdown rebuilds its list on every open, so the previous switch
        // instances are released and fresh ones are created for this popup.
        for (let i: number = 0; i < descriptors.length; i++) {
            this.releaseSwitch(descriptors[parseInt(i.toString(), 10)].axis);
        }
        // Each switch is inserted at the top, so the last one is built first and
        // only the last one (the bottom of the group) gets the separator.
        for (let i: number = descriptors.length - 1; i >= 0; i--) {
            const descriptor: TableHeaderSwitchDescriptor = descriptors[parseInt(i.toString(), 10)];
            const wrapper: HTMLElement = this.createSwitch(descriptor, list, i === descriptors.length - 1);
            this.sync(descriptor, wrapper);
        }
    }

    /**
     * Destroys every switch instance owned by this renderer.
     *
     * @returns {void}
     * @hidden
     */
    public destroy(): void {
        const axes: TableHeaderSwitchDescriptor['axis'][] = Array.from(this.switches.keys());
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
    private releaseSwitch(axis: TableHeaderSwitchDescriptor['axis']): void {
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
     * @param {boolean} withSeparator - `true` when a separator follows the switch.
     * @returns {HTMLElement} The created wrapper element.
     */
    private createSwitch(descriptor: TableHeaderSwitchDescriptor, list: HTMLElement, withSeparator: boolean): HTMLElement {
        const wrapper: HTMLElement = this.parent.createElement('div', {
            className: descriptor.wrapperCss + ' ' + classes.CLS_EDITOR_ELEMENTS,
            attrs: { 'role': 'switch', 'tabindex': '0', 'aria-checked': 'false' }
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
        wrapper.appendChild(label);
        // The EJ2 Switch expects an `<input>` element as its host; it wraps
        // it in the `e-switch-wrapper` element that carries the CSS class.
        // The host is presentational: the wrapper is the only switch and the
        // only focus stop, and it owns the click, so the Switch has no change
        // callback and a click is never counted twice.
        const host: HTMLElement = this.parent.createElement('input', {
            className: classes.CLS_TABLE_HEADER_SWITCH_HOST,
            attrs: { type: 'checkbox', tabindex: '-1', 'aria-hidden': 'true' }
        });
        wrapper.appendChild(host);
        wrapper.addEventListener('click', (event: MouseEvent): void => {
            event.preventDefault();
            event.stopPropagation();
            this.activate(descriptor);
        });
        wrapper.addEventListener('keydown', (event: KeyboardEvent): void => {
            if (event.key === ' ' || event.key === 'Enter') {
                event.preventDefault();
                this.activate(descriptor);
            }
        });
        list.insertBefore(wrapper, list.firstChild);
        if (withSeparator) {
            const separator: HTMLElement = this.parent.createElement('li', {
                className: 'e-item e-separator',
                attrs: { 'role': 'separator', 'tabindex': '-1', 'aria-label': 'separator', 'aria-hidden': 'true' }
            });
            list.insertBefore(separator, wrapper.nextSibling);
        }
        const instance: Switch = new Switch({
            cssClass: descriptor.controlCss,
            checked: false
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
        const state: boolean | null = this.readState(descriptor.axis);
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
        wrapper.setAttribute('aria-checked', checked ? 'true' : 'false');
        wrapper.setAttribute('aria-disabled', disabled ? 'true' : 'false');
        wrapper.tabIndex = disabled ? -1 : 0;
    }

    /**
     * Reads the state of the given switch item.
     *
     * @param {TableHeaderAxis | 'rowNumbers'} axis - The item to read.
     * @returns {boolean | null} `true` when the item is on, `null` outside a table.
     */
    private readState(axis: TableHeaderSwitchDescriptor['axis']): boolean | null {
        return axis === 'rowNumbers' ? getRowNumbersState(this.parent) : getTableHeaderState(this.parent, axis);
    }

    /**
     * Toggles the item of a switch when the user clicks or presses Space or
     * Enter on it. The quick toolbar stays open while the synchronous document
     * change runs, and the switch is refreshed from the resulting state.
     *
     * @param {TableHeaderSwitchDescriptor} descriptor - The switch descriptor.
     * @returns {void}
     */
    private activate(descriptor: TableHeaderSwitchDescriptor): void {
        if (this.parent.readOnly || !this.parent.enabled || this.readState(descriptor.axis) === null) {
            return;
        }
        this.parent.quickToolbarModule.withQuickToolbarOpen((): boolean => {
            if (descriptor.axis === 'rowNumbers') {
                toggleSelectedRowNumbers(this.parent);
            } else {
                toggleSelectedHeaders(this.parent, descriptor.axis);
            }
            return true;
        });
        const wrapper: HTMLElement = this.wrappers.get(descriptor.axis);
        if (wrapper) {
            this.sync(descriptor, wrapper);
        }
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
