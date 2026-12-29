/**
 * View.Connectors (docs/ai-assistview/03-views.md §7, AV-TOOL-03…05): tabs Connectors and Skills.
 * Mapping is shown only when a skill names a connector tool; otherwise that tab is omitted.
 * Reuses EJ2 Tab, Switch and DropDownList.
 */
import { Tab, SelectEventArgs } from '@syncfusion/ej2-navigations';
import { Switch, ChangeEventArgs as SwitchChange } from '@syncfusion/ej2-buttons';
import { DropDownList, ChangeEventArgs as DropDownChange } from '@syncfusion/ej2-dropdowns';
import { Context } from './context';
import { glyph, markdown } from './parts';
import { h, icon, button, setChildren, assistantMark } from '../dom/util';
import { Connector, ConnectorTool, Skill, ToolPermission, RuntimeState } from '../core/types';

type Destroyable = { destroy: () => void };

/**
 * Permission that applies to a connector tool: its own, then the connector's `defaultPermission`, then `ask` for MCP
 * servers. Null when the server decides (shown as "Server default").
 *
 * @param {Connector} c - Connector.
 * @param {ConnectorTool} tool - Tool.
 * @returns {ToolPermission} Permission, or null.
 */
export function effectivePermission(c: Connector, tool: ConnectorTool): ToolPermission {
    return (tool && tool.permission) || c.defaultPermission || (c.serverUrl ? 'ask' : null);
}

export class ConnectorsView {
    public readonly element: HTMLElement;
    private ctx: Context;
    private tab: Tab;
    private tabHost: HTMLElement;
    private body: HTMLElement;
    private current: string = 'connectors';
    /** Whether the Mapping tab is in the tab strip (only when a skill uses a connector). */
    private mappingShown: boolean = false;
    /** Ignores the tab `selected` event raised while the strip is being rebuilt. */
    private mountingTabs: boolean = false;
    private controls: Destroyable[] = [];
    private connecting: { [id: string]: boolean } = {};
    private adding: boolean = false;
    private onTry: (skill: Skill) => void;
    /** Connectors and skills last rendered (the view re-renders only when they change). */
    private renderedSig: string = null;

    /**
     * @param {Context} ctx - Context.
     * @param {Function} onTry - "Try it" on a skill.
     * @param {Function} onBack - When given, a "Back to chat" button leads the header (the view as a sub-page of the Modal popup).
     */
    constructor(ctx: Context, onTry: (skill: Skill) => void, onBack?: () => void) {
        this.ctx = ctx;
        this.onTry = onTry;
        const t: Context['t'] = ctx.t;
        this.tabHost = h('div', 'e-assist-tabs-host');
        this.body = h('div', 'e-assist-view-body');
        const back: HTMLElement = onBack ? button(t('modal.back'), 'ghost', 'sm', 'chevron-left', { 'data-assist-action': 'back-to-chat' }) : null;
        if (back) {
            back.addEventListener('click', (): void => onBack());
        }
        this.element = h('section', 'e-assist-view', { 'data-view': 'connectors', 'aria-label': t('app.skillsAndConnectors') }, [
            h('div', 'e-assist-page', null, [
                h('div', 'e-assist-page-header', null, [back, h('h1', null, { tabindex: '-1' }, [t('app.skillsAndConnectors')]),
                    h('p', null, null, [t('connectors.description')])]),
                this.tabHost, this.body
            ])
        ]);
        this.mountTabs(false);
        this.body.addEventListener('click', (e: Event): void => this.onClick(e));
    }

    /**
     * Builds the tab strip. Mapping is included only when a skill references a connector.
     *
     * @param {boolean} withMapping - Include the Mapping tab.
     * @returns {void}
     */
    private mountTabs(withMapping: boolean): void {
        const t: Context['t'] = this.ctx.t;
        const items: { header: { text: string }; content: string }[] = [
            { header: { text: t('connectors.tabConnectors') }, content: ' ' },
            { header: { text: t('connectors.tabSkills') }, content: ' ' }
        ];
        if (withMapping) {
            items.push({ header: { text: t('connectors.tabMapping') }, content: ' ' });
        }
        if (this.tab) {
            this.tab.destroy();
        }
        this.mappingShown = withMapping;
        this.mountingTabs = true;
        this.tab = new Tab({
            cssClass: 'e-assist-tabs', heightAdjustMode: 'None', overflowMode: 'Scrollable', enableRtl: this.ctx.rtl(),
            items: items,
            selected: (e: SelectEventArgs): void => {
                if (this.mountingTabs) {
                    return;
                }
                this.current = (withMapping ? ['connectors', 'skills', 'mapping'] : ['connectors', 'skills'])[e.selectedIndex];
                this.render();
            }
        });
        this.tab.appendTo(this.tabHost);
        this.mountingTabs = false;
    }

    /**
     * True when any skill names a tool on a connector (the only content the Mapping tab can show).
     *
     * @param {RuntimeState} state - Runtime state.
     * @returns {boolean} Whether Mapping has rows to show.
     */
    private hasMapping(state: RuntimeState): boolean {
        const skills: Skill[] = (state.config && state.config.skills) || [];
        return skills.some((s: Skill): boolean => !!s.tools && Object.keys(s.tools).length > 0);
    }

    private clearControls(): void {
        for (const child of this.controls) {
            child.destroy();
        }
        this.controls = [];
    }

    /**
     * Re-renders the selected tab.
     *
     * @returns {void}
     */
    public render(): void {
        // Focus and the text typed in the add form survive the re-render (the same control is focused again).
        const active: Element = document.activeElement;
        const keyed: Element = active && this.body.contains(active) ? active.closest('[data-assist-key]') : null;
        const key: string = keyed ? keyed.getAttribute('data-assist-key') : null;
        const values: { [name: string]: string } = {};
        const inputs: HTMLInputElement[] = Array.prototype.slice.call(this.body.querySelectorAll('.e-assist-connector-form input'));
        for (const inp of inputs) {
            values[inp.name] = inp.value;
        }
        this.clearControls();
        const state: RuntimeState = this.ctx.runtime.getState();
        const showMapping: boolean = this.hasMapping(state);
        if (showMapping !== this.mappingShown || (this.current === 'mapping' && !showMapping)) {
            if (!showMapping && this.current === 'mapping') {
                this.current = 'connectors';
            }
            this.mountTabs(showMapping);
            const index: number = this.current === 'mapping' ? 2 : (this.current === 'skills' ? 1 : 0);
            if (index > 0) {
                this.mountingTabs = true;
                this.tab.select(index);
                this.mountingTabs = false;
            }
        }
        if (this.current === 'skills') {
            setChildren(this.body, [this.skills()]);
        } else if (this.current === 'mapping' && showMapping) {
            setChildren(this.body, this.mapping());
        } else {
            setChildren(this.body, [this.connectors()]);
        }
        this.renderedSig = this.signature(this.ctx.runtime.getState());
        for (const name of Object.keys(values)) {
            const inp: HTMLInputElement = this.body.querySelector('.e-assist-connector-form input[name="' + name + '"]') as HTMLInputElement;
            if (inp) {
                inp.value = values[name as string];
            }
        }
        if (key) {
            const again: Element = this.body.querySelector('[data-assist-key="' + key + '"]');
            const target: HTMLElement = again ? (again.matches('input, button, [tabindex]') ? again as HTMLElement :
                again.querySelector('[tabindex]:not([tabindex="-1"]), input:not([type="hidden"]), button') as HTMLElement) : null;
            if (target) {
                target.focus();
            }
        }
    }

    /**
     * Re-renders when the connectors or skills changed (also while focus is inside the view; focus is kept).
     *
     * @param {RuntimeState} state - Runtime state.
     * @returns {void}
     */
    public update(state: RuntimeState): void {
        if (this.signature(state) !== this.renderedSig) {
            this.render();
        }
    }

    /**
     * What the view shows from the runtime state.
     *
     * @param {RuntimeState} state - Runtime state.
     * @returns {string} Signature.
     */
    private signature(state: RuntimeState): string {
        return JSON.stringify([state.config.connectors || [], state.config.skills || [], !!this.ctx.view().allowCustomConnectors]);
    }

    /**
     * Moves focus to the view heading (when the view opens).
     *
     * @returns {void}
     */
    public focusHeading(): void {
        const h1: HTMLElement = this.element.querySelector('.e-assist-page-header h1') as HTMLElement;
        if (h1) {
            h1.focus();
        }
    }

    private connectors(): HTMLElement {
        const t: Context['t'] = this.ctx.t;
        const rt: Context['runtime'] = this.ctx.runtime;
        const cards: HTMLElement = h('div', 'e-assist-cards');
        if (this.ctx.view().allowCustomConnectors) {
            cards.appendChild(this.adding ? this.addForm() : h('div', 'e-assist-connector-add', null, [
                button(t('connectors.addCustom'), 'outline', 'sm', 'plus', { 'data-assist-action': 'add-connector', 'data-assist-key': 'add-connector' })]));
        }
        for (const c of rt.getState().config.connectors || []) {
            const connected: boolean = (c.status || 'connected') === 'connected';
            const enabled: boolean = c.enabled !== false;
            const badges: HTMLElement = h('span', 'e-assist-card-badges', null, [
                c.transport ? h('span', 'e-assist-badge', null, [c.transport]) : null,
                connected ? (enabled ? h('span', 'e-assist-badge', { 'data-variant': 'ok' }, [h('span', 'e-assist-badge-dot'), t('connectors.connected')]) :
                    h('span', 'e-assist-badge', null, [t('connectors.turnedOff')])) : h('span', 'e-assist-badge', { 'data-variant': 'warn' }, [t('connectors.needsSignIn')])
            ]);
            const head: HTMLElement = h('div', 'e-assist-card-header', null, [glyph(c, true), h('div', 'e-assist-card-title', null, [h('b', null, null, [c.name]), badges])]);
            if (connected) {
                const input: HTMLInputElement = h('input', null, { type: 'checkbox', 'aria-label': t('connectors.enable', { name: c.name }) });
                head.appendChild(h('span', 'e-assist-card-switch', { 'data-assist-key': 'switch:' + c.id }, [input]));
                const sw: Switch = new Switch({
                    checked: enabled, enableRtl: this.ctx.rtl(),
                    change: (e: SwitchChange): void => rt.connectors.setEnabled(c.id, !!e.checked)
                });
                sw.appendTo(input);
                this.controls.push(sw);
            }
            const card: HTMLElement = h('article', 'e-assist-card', null, [head, h('p', null, null, [c.description || ''])]);
            if (!connected) {
                const busy: boolean = !!this.connecting[c.id];
                const b: HTMLButtonElement = button(busy ? t('connectors.connecting') : t('connectors.connect', { name: c.name }), 'primary', 'sm', null,
                                                    { 'data-assist-action': 'connect', 'data-id': c.id, 'data-assist-key': 'connect:' + c.id });
                if (busy) {
                    b.disabled = true;
                    b.insertBefore(h('span', 'e-assist-spinner'), b.firstChild);
                }
                card.appendChild(h('div', null, null, [b]));
            }
            const rows: HTMLElement = h('ul', 'e-assist-tool-rows');
            for (const tool of c.tools) {
                const sel: HTMLElement = h('input');
                rows.appendChild(h('li', null, null, [h('span', 'e-assist-tool-rows-icon', null, [icon('tool', 'sm')]),
                    h('span', 'e-assist-tool-rows-text', null, [h('code', null, null, [tool.id]), h('small', null, null, [tool.description || ''])]),
                    h('span', 'e-assist-tool-rows-select', { 'data-assist-key': 'perm:' + c.id + '.' + tool.id }, [sel])]));
                // A tool without a permission of its own shows what applies to it; "Server default" when the server decides.
                const current: ToolPermission = effectivePermission(c, tool);
                const labels: { [value: string]: string } = { allow: t('connectors.alwaysAllow'), ask: t('connectors.askFirst'), block: t('connectors.blocked'),
                    default: t('connectors.permissionDefault') };
                const options: { [key: string]: Object }[] = [
                    { value: 'default', text: labels.default },
                    { value: 'allow', text: labels.allow },
                    { value: 'ask', text: labels.ask },
                    { value: 'block', text: labels.block }
                ];
                const dd: DropDownList = new DropDownList({
                    dataSource: options, fields: { text: 'text', value: 'value' }, value: current || 'default', width: '168px', popupWidth: '190px',
                    cssClass: 'e-assist-select', enableRtl: this.ctx.rtl(), htmlAttributes: { 'aria-label': t('connectors.permissionFor', { connector: c.name, tool: tool.id }) },
                    change: (e: DropDownChange): void => {
                        const value: string = String(e.value);
                        if (e.isInteracted && value !== 'default') {
                            rt.connectors.setPermission(c.id, tool.id, value as ToolPermission);
                            this.ctx.toast(t('connectors.permissionChangedToast', { connector: c.name, tool: tool.id,
                                permission: labels[value as string] || (e.itemData ? (e.itemData as { text: string }).text : value) }), 'ok');
                        }
                    }
                });
                dd.appendTo(sel);
                this.controls.push(dd);
            }
            if (c.serverUrl && !c.tools.length) {
                rows.appendChild(h('li', 'e-assist-muted', null, [t('connectors.toolsPending')]));
            }
            card.appendChild(rows);
            if (c.custom) {
                card.appendChild(h('div', null, null, [button(t('connectors.remove'), 'ghost', 'sm', 'trash', { 'data-assist-action': 'remove-connector', 'data-id': c.id,
                    'data-assist-key': 'remove:' + c.id })]));
            }
            cards.appendChild(card);
        }
        return cards;
    }

    /**
     * Form to add a remote MCP server (like Claude's "Add custom connector").
     *
     * @returns {HTMLElement} Form element.
     */
    private addForm(): HTMLElement {
        const t: Context['t'] = this.ctx.t;
        const id: string = 'e-assist-connector-error-' + Math.random().toString(36).slice(2, 8);
        const field: (label: string, attrs: { [k: string]: string }, error?: string) => HTMLElement =
            (label: string, attrs: { [k: string]: string }, error?: string): HTMLElement =>
                h('label', 'e-assist-field', null, [h('span', null, null, [label]), h('input', 'e-assist-input', attrs),
                    error ? h('span', 'e-assist-field-error', { id: error, role: 'alert', hidden: true }) : null]);
        return h('form', 'e-assist-card e-assist-connector-form', { 'data-assist-form': 'connector', novalidate: true }, [
            h('b', null, null, [t('connectors.customTitle')]),
            field(t('connectors.customName'), { name: 'name', required: 'true', placeholder: 'DeepWiki', autocomplete: 'off', 'data-assist-key': 'form:name' },
                  id + '-name'),
            field(t('connectors.customUrl'), { name: 'url', type: 'url', required: 'true', placeholder: 'https://mcp.example.com/mcp', autocomplete: 'off',
                'data-assist-key': 'form:url' }, id + '-url'),
            field(t('connectors.customToken'), { name: 'token', type: 'password', autocomplete: 'off', 'data-assist-key': 'form:token' }),
            h('small', 'e-assist-muted', null, [t('connectors.customTokenHint')]),
            h('div', 'e-assist-connector-form-actions', null, [
                button(t('connectors.cancel'), 'ghost', 'sm', null, { 'data-assist-action': 'cancel-connector', type: 'button' }),
                button(t('connectors.add'), 'primary', 'sm', null, { 'data-assist-action': 'save-connector', type: 'button' })])
        ]);
    }

    private saveConnector(form: HTMLElement): void {
        const t: Context['t'] = this.ctx.t;
        const input: (n: string) => HTMLInputElement = (n: string): HTMLInputElement => form.querySelector('[name="' + n + '"]') as HTMLInputElement;
        const value: (n: string) => string = (n: string): string => (input(n).value || '').trim();
        const name: string = value('name');
        const url: string = value('url');
        // eslint-disable-next-line security/detect-unsafe-regex -- runs on one URL
        const urlOk: boolean = /^https:\/\/[^\s]+$|^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?\/[^\s]*$/.test(url);
        // Each field shows its own error next to it; focus moves to the first field to fix.
        const check: (n: string, ok: boolean, message: string) => boolean = (n: string, ok: boolean, message: string): boolean => {
            const inp: HTMLInputElement = input(n);
            const err: HTMLElement = inp.parentElement.querySelector('.e-assist-field-error') as HTMLElement;
            err.textContent = ok ? '' : message;
            err.hidden = ok;
            if (ok) {
                inp.removeAttribute('aria-invalid');
                inp.removeAttribute('aria-describedby');
            } else {
                inp.setAttribute('aria-invalid', 'true');
                inp.setAttribute('aria-describedby', err.id);
            }
            return ok;
        };
        const nameOk: boolean = check('name', !!name, t('connectors.nameRequired'));
        const urlValid: boolean = check('url', urlOk, t('connectors.invalidUrl'));
        if (!nameOk || !urlValid) {
            input(nameOk ? 'url' : 'name').focus();
            return;
        }
        const added: string = this.ctx.runtime.connectors.add({ name: name, serverUrl: url, authorization: value('token') || undefined });
        this.adding = false;
        this.render();
        if (added) {
            // Not listed when the host cancelled it (`customConnectorAdd`).
            this.ctx.toast(t('connectors.addedToast', { name: name }), 'ok');
        }
    }

    private skills(): HTMLElement {
        const t: Context['t'] = this.ctx.t;
        const rt: Context['runtime'] = this.ctx.runtime;
        const cards: HTMLElement = h('div', 'e-assist-cards');
        for (const s of rt.getState().config.skills || []) {
            const uses: HTMLElement = h('div', 'e-assist-uses');
            const map: { [id: string]: string[] } = s.tools || {};
            for (const cid of Object.keys(map)) {
                const connector2: Connector = rt.connector(cid) || { id: cid, name: cid, tools: [] };
                for (const tool of map[cid as string]) {
                    const element: HTMLElement = glyph(connector2);
                    element.setAttribute('data-size', 'xs');
                    uses.appendChild(h('code', null, null, [element, cid + '.' + tool]));
                }
            }
            if (!uses.childNodes.length) {
                uses.appendChild(h('code', null, null, [t('connectors.modelOnly')]));
            }
            const mark: HTMLElement = assistantMark(this.ctx.view().assistantIcon, 'e-assist-glyph', { 'data-size': 'lg', 'data-variant': 'primary', 'aria-hidden': 'true' });
            cards.appendChild(h('article', 'e-assist-card', null, [
                h('div', 'e-assist-card-header', null, [mark, h('div', 'e-assist-card-title', null, [h('b', null, null, [s.name]),
                    h('span', 'e-assist-card-badges', null, [h('kbd', 'e-assist-kbd', null, ['/' + s.id])])])]),
                h('p', null, null, [s.description || '']), uses,
                h('div', null, null, [button(t('connectors.tryIt'), 'outline', 'sm', 'chat', { 'data-assist-action': 'try', 'data-id': s.id })])
            ]));
        }
        return cards;
    }

    private mapping(): HTMLElement[] {
        const t: Context['t'] = this.ctx.t;
        const rt: Context['runtime'] = this.ctx.runtime;
        const skills: Skill[] = rt.getState().config.skills || [];
        const cons: Connector[] = (rt.getState().config.connectors || []).filter((c: Connector): boolean =>
            skills.some((s: Skill): boolean => !!(s.tools && s.tools[c.id])));
        const perm: (c: Connector, toolId: string) => string = (c: Connector, toolId: string): string => {
            const tool: ConnectorTool = c.tools.filter((x: ConnectorTool): boolean => x.id === toolId)[0];
            return effectivePermission(c, tool) || 'allow';
        };
        const head: HTMLElement = h('tr', null, null, ([h('th', null, { scope: 'col' }, [t('connectors.skillColumn')])] as HTMLElement[]).concat(cons.map((c: Connector): HTMLElement =>
            h('th', null, { scope: 'col' }, [glyph(c), c.name]))));
        const rows: HTMLElement[] = skills.map((s: Skill): HTMLElement => h('tr', null, null,
                                                                            ([h('th', null, { scope: 'row' }, [s.name])] as HTMLElement[]).concat(cons.map((c: Connector): HTMLElement => {
                                                                                const list: string[] = s.tools && s.tools[c.id];
                                                                                if (!list) {
                                                                                    return h('td', null, null, [h('span', 'e-assist-matrix-none', null, ['—'])]);
                                                                                }
                                                                                return h('td', null, null, [h('div', 'e-assist-uses', null, list.map((tool: string): HTMLElement => {
                                                                                    const p: string = perm(c, tool);
                                                                                    const badge: HTMLElement | null = p !== 'allow'
                                                                                        ? h('span', 'e-assist-badge', { 'data-variant': 'warn', 'data-size': 'xs' }, [p === 'ask' ? 'ask' : 'blocked'])
                                                                                        : null;
                                                                                    return h('code', null, null, [tool, badge]);
                                                                                }))]);
                                                                            }))));
        const mm: string[] = ['flowchart LR', '  subgraph Skills'];
        for (const state of skills) {
            mm.push('    ' + state.id + '["' + state.name.replace(/"/g, '') + '"]');
        }
        mm.push('  end', '  subgraph Connectors');
        for (const child of cons) {
            mm.push('    c_' + child.id + '[("' + child.name.replace(/"/g, '') + '")]');
        }
        mm.push('  end');
        for (const state2 of skills) {
            for (const cid of Object.keys(state2.tools || {})) {
                mm.push('  ' + state2.id + ' -->|' + state2.tools[cid as string].join(', ') + '| c_' + cid);
            }
        }
        return [
            h('p', 'e-assist-muted', null, [t('connectors.mappingDescription')]),
            h('div', 'e-assist-matrix', null, [h('table', null, null, [h('thead', null, null, [head]), h('tbody', null, null, rows)])]),
            markdown(this.ctx, '```mermaid\n' + mm.join('\n') + '\n```', [], false)
        ];
    }

    private onClick(e: Event): void {
        const element: HTMLElement = (e.target as HTMLElement).closest('[data-assist-action]') as HTMLElement;
        if (!element) {
            return;
        }
        const rt: Context['runtime'] = this.ctx.runtime;
        const id: string = element.getAttribute('data-id');
        switch (element.getAttribute('data-assist-action')) {
        case 'connect': {
            this.connecting[id as string] = true;
            this.render();
            const connector2: Connector = rt.connector(id);
            rt.connectors.connect(id).then((): void => {
                delete this.connecting[id as string];
                this.render();
                this.ctx.toast(this.ctx.t('connectors.connectedToast', { name: connector2 ? connector2.name : id }), 'ok');
            }, (): void => {
                delete this.connecting[id as string];
                this.render();
            });
            break;
        }
        case 'add-connector':
            this.adding = true;
            this.render();
            setTimeout((): void => {
                const first: HTMLElement = this.body.querySelector('.e-assist-connector-form input');
                if (first) {
                    first.focus();
                }
            }, 0);
            break;
        case 'cancel-connector':
            this.adding = false;
            this.render();
            break;
        case 'save-connector':
            this.saveConnector(element.closest('form') as HTMLElement);
            break;
        case 'remove-connector': {
            const connector3: Connector = rt.connector(id);
            rt.connectors.remove(id);
            this.render();
            this.ctx.toast(this.ctx.t('connectors.removedToast', { name: connector3 ? connector3.name : id }), 'ok');
            break;
        }
        case 'try': {
            const state3: Skill = (rt.getState().config.skills || []).filter((x: Skill): boolean => x.id === id)[0];
            if (state3) {
                this.onTry(state3);
            }
            break;
        }
        case 'diagram-tab': {
            const card: HTMLElement = element.closest('.e-assist-diagram') as HTMLElement;
            this.ctx.hydrator.setTab(card, element.getAttribute('data-tab') as 'diagram' | 'code');
            break;
        }
        case 'diagram-canvas': {
            const card: HTMLElement = element.closest('.e-assist-diagram') as HTMLElement;
            const did: string = card.getAttribute('data-assist-diagram-id');
            this.ctx.openCanvas({ title: 'Diagram', diagramId: did, code: this.ctx.hydrator.sources[did as string] });
            break;
        }
        case 'diagram-copy': {
            const card: HTMLElement = element.closest('.e-assist-diagram') as HTMLElement;
            this.ctx.copy(this.ctx.hydrator.sources[card.getAttribute('data-assist-diagram-id')] || '', this.ctx.t('diagram.copySource'))
                .then((ok: boolean): void => {
                    // Same event as a diagram copied in the conversation (raised only when the clipboard write succeeded).
                    if (ok) {
                        this.ctx.runtime.emit('copy', { target: 'diagram' });
                    }
                });
            break;
        }
        default: break;
        }
    }

    public destroy(): void {
        this.clearControls();
        this.tab.destroy();
    }
}
