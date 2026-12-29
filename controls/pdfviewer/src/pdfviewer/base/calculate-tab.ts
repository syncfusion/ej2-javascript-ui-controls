import { createElement, isNullOrUndefined } from '@syncfusion/ej2-base';
import { DropDownList, ChangeEventArgs } from '@syncfusion/ej2-dropdowns';
import { CheckBox } from '@syncfusion/ej2-buttons';
import { CalcOperation, CalcScriptInfo, buildNotationScript, buildPredefinedScript, notationFieldNames, parseScriptInfo } from './calculate-format';
import { parseProgram } from './script-interpreter';

/**
 * @hidden
 */
export interface CalculatePickItem {
    name: string;
}

/**
 * @hidden
 */
export interface CalculateTabResult {
    ok: boolean;
    /** '' removes the calculate action. */
    script: string;
}

/**
 * @hidden
 */
type ConditionKey = 'none' | 'SUM' | 'PRD' | 'AVG' | 'MIN' | 'MAX' | 'expression' | 'script';

/**
 * @hidden
 */
interface ConditionItem {
    key: ConditionKey;
    text: string;
}

/**
 * @hidden
 */
export class CalculateTab {
    private condition: DropDownList;
    private pickPanel: HTMLElement;
    private formulaPanel: HTMLElement;
    private scriptPanel: HTMLElement;
    private formulaInput: HTMLInputElement;
    private scriptInput: HTMLTextAreaElement;
    private message: HTMLElement;
    private selectAll: CheckBox;
    private items: CheckBox[] = [];
    private current: ConditionKey = 'none';
    private suppress: boolean = false;
    private pickRendered: boolean = false;
    private pickContainer: HTMLElement;
    private existing: CalcScriptInfo;
    private originalScript: string;

    private text: (key: string) => string;
    private pickItems: CalculatePickItem[];

    /**
     * @private
     *
     * @param {Function} text The text.
     * @param {string} script The script.
     * @param {CalculatePickItem[]} pickItems The pickItems.
     */
    public constructor(text: (key: string) => string, script: string, pickItems: CalculatePickItem[]) {
        this.text = text;
        this.pickItems = pickItems;
        this.originalScript = script || '';
        this.existing = parseScriptInfo(this.originalScript);
    }

    private conditionItems(): ConditionItem[] {
        const t: (k: string) => string = this.text;
        return [
            { key: 'none', text: t('None') }, { key: 'SUM', text: t('Sum (+)') }, { key: 'PRD', text: t('Product (*)') },
            { key: 'AVG', text: t('Average') }, { key: 'MIN', text: t('Minimum') }, { key: 'MAX', text: t('Maximum') },
            { key: 'expression', text: t('Custom Expression') }, { key: 'script', text: t('Custom Calculation Script') }
        ];
    }

    /**
     * @private
     *
     * @returns {HTMLElement} The result.
     */
    public render(): HTMLElement {
        const root: HTMLElement = createElement('div', { className: 'e-pv-properties-calculate-tab' });
        const conditionHost: HTMLElement = createElement('input');
        const conditionWrap: HTMLElement = createElement('div', { className: 'e-pv-properties-calculate-condition' });
        conditionWrap.appendChild(conditionHost);
        root.appendChild(conditionWrap);
        const start: ConditionKey = this.existing.mode === 'predefined' ? this.existing.operation as ConditionKey :
            this.existing.mode === 'notation' ? 'expression' : this.existing.mode === 'custom' ? 'script' : 'none';
        this.current = start;
        this.condition = new DropDownList({
            dataSource: this.conditionItems() as unknown as { [key: string]: Object }[], fields: { text: 'text', value: 'key' }, value: start,
            floatLabelType: 'Always', placeholder: this.text('Condition'), popupHeight: '220px',
            change: (args: ChangeEventArgs): void => this.onConditionChange(args.value as ConditionKey)
        }, conditionHost);
        this.pickPanel = createElement('div', { className: 'e-pv-properties-calculate-pick' });
        this.pickPanel.setAttribute('role', 'group');
        this.pickPanel.setAttribute('aria-label', this.text('Field Pick'));
        this.pickPanel.appendChild(createElement('label', { className: 'e-pv-properties-calculate-pick-label', innerHTML: this.text('Field Pick') }));
        this.formulaPanel = createElement('div', { className: 'e-pv-properties-calculate-formula' });
        const fl: HTMLElement = createElement('label', { className: 'e-pv-properties-calculate-pick-label', innerHTML: this.text('Formula Field') });
        fl.style.display = 'block';
        this.formulaInput = createElement('textarea', { className: 'e-pv-properties-calculate-text-area e-input' }) as HTMLInputElement;
        this.formulaInput.style.cssText = 'width:100%;height:76px;min-height:76px;max-height:220px;';
        this.formulaInput.setAttribute('aria-label', this.text('Formula field'));
        this.formulaInput.placeholder = '(Text\\ Field1 * Text\\ Field2) / Text\\ Field3';
        this.formulaInput.value = this.existing.mode === 'notation' ? this.existing.expression || '' : '';
        this.formulaPanel.appendChild(fl);
        this.formulaPanel.appendChild(this.formulaInput);
        this.scriptPanel = createElement('div', { className: 'e-pv-properties-calculate-script' });
        const sl: HTMLElement = createElement('label', { className: 'e-pv-properties-calculate-pick-label', innerHTML: this.text('Calculation Script') });
        sl.style.display = 'block';
        this.scriptInput = createElement('textarea', { className: 'e-pv-properties-calculate-text-area e-input' }) as HTMLTextAreaElement;
        this.scriptInput.style.cssText = 'width:100%;height:76px;min-height:76px;max-height:220px;';
        this.scriptInput.setAttribute('aria-label', this.text('Script field'));
        this.scriptInput.value = this.existing.mode === 'custom' ? this.originalScript : '';
        this.scriptPanel.appendChild(sl);
        this.scriptPanel.appendChild(this.scriptInput);
        this.message = createElement('div', { className: 'e-pv-properties-calculate-message' });
        this.message.setAttribute('role', 'alert');
        this.message.style.cssText = 'color:#d32f2f;font-size:12px;margin-top:6px;';
        root.appendChild(this.pickPanel);
        root.appendChild(this.formulaPanel);
        root.appendChild(this.scriptPanel);
        root.appendChild(this.message);
        [this.formulaInput, this.scriptInput].forEach((area: HTMLInputElement | HTMLTextAreaElement) => {
            area.style.overflowY = 'hidden';
            area.addEventListener('input', (): void => { this.message.textContent = ''; this.autoGrow(area); });
            area.addEventListener('focus', (): void => this.autoGrow(area));
        });
        this.showPanel();
        return root;
    }

    /**
     * Grows the text area with its content up to 220px, then lets it scroll.
     *
     * @param {HTMLInputElement | HTMLTextAreaElement} area The area.
     * @returns {void}
     */
    private autoGrow(area: HTMLInputElement | HTMLTextAreaElement): void {
        area.style.height = 'auto';
        const height: number = Math.min(Math.max(area.scrollHeight, 76), 220);
        area.style.height = height + 'px';
        area.style.overflowY = area.scrollHeight > 220 ? 'auto' : 'hidden';
    }

    private isPredefined(k: ConditionKey): boolean {
        return k === 'SUM' || k === 'PRD' || k === 'AVG' || k === 'MIN' || k === 'MAX';
    }

    private onConditionChange(k: ConditionKey): void {
        this.current = k || 'none';
        this.message.textContent = '';
        this.showPanel();
    }

    private showPanel(): void {
        this.pickPanel.style.display = this.isPredefined(this.current) ? '' : 'none';
        this.formulaPanel.style.display = this.current === 'expression' ? '' : 'none';
        this.scriptPanel.style.display = this.current === 'script' ? '' : 'none';
        if (this.isPredefined(this.current) && !this.pickRendered) {
            this.renderPick();
        }
        if (this.isPredefined(this.current)) { this.updatePickScroll(); }
        if (this.current === 'expression') { this.autoGrow(this.formulaInput); }
        if (this.current === 'script') { this.autoGrow(this.scriptInput); }
    }

    /**
     * Field Pick is built when first shown so a long field list does not slow the dialog down.
     *
     * @returns {void}
     */
    private renderPick(): void {
        this.pickRendered = true;
        const checked: { [n: string]: boolean } = {};
        if (this.existing.mode === 'predefined') {
            // eslint-disable-next-line security/detect-object-injection
            (this.existing.fields || []).forEach((n: string) => { checked[n] = true; });
        }
        const allHost: HTMLElement = createElement('input');
        const allwrap: HTMLElement = createElement('div', { className: 'e-pv-properties-calculate-pick-options-row' });
        const optionsList: HTMLElement = createElement('div', { className: 'e-pv-properties-calculate-pick-options' });
        const optionsContainer: HTMLElement = createElement('div', { className: 'e-pv-properties-calculate-pick-container' });
        optionsContainer.style.cssText = 'max-height:240px;overflow-y:hidden;overflow-x:hidden;';
        this.pickContainer = optionsContainer;
        optionsContainer.appendChild(optionsList);
        this.pickPanel.appendChild(optionsContainer);
        allwrap.appendChild(allHost);
        optionsList.appendChild(allwrap);
        this.selectAll = new CheckBox({ label: this.text('Select All'), change: (): void => this.onSelectAll() }, allHost as HTMLInputElement);
        this.pickItems.forEach((p: CalculatePickItem) => {
            const host: HTMLElement = createElement('input');
            const wrap: HTMLElement = createElement('div', { className: 'e-pv-properties-calculate-pick-options-row' });
            wrap.appendChild(host);
            optionsList.appendChild(wrap);
            this.items.push(new CheckBox({ label: p.name, checked: !!checked[p.name], change: (): void => this.syncSelectAll() },
                                         host as HTMLInputElement));
        });
        this.syncSelectAll();
        this.updatePickScroll();
    }

    /**
     * Shows the scrollbar only when the field list is taller than the container's max-height.
     * Called again when the tab is selected, because the list is built while hidden and measures 0.
     *
     * @private
     *
     * @returns {void}
     */
    public updatePickScroll(): void {
        if (this.pickContainer) {
            this.pickContainer.style.overflowY = this.pickContainer.scrollHeight > 240 ? 'auto' : 'hidden';
        }
    }

    private onSelectAll(): void {
        if (this.suppress) { return; }
        const on: boolean = this.selectAll.checked;
        this.suppress = true;
        this.items.forEach((c: CheckBox) => { c.checked = on; });
        this.suppress = false;
    }

    private syncSelectAll(): void {
        if (this.suppress || !this.selectAll) { return; }
        const n: number = this.items.filter((c: CheckBox) => c.checked).length;
        this.suppress = true;
        this.selectAll.indeterminate = n > 0 && n < this.items.length;
        this.selectAll.checked = this.items.length > 0 && n === this.items.length;
        this.suppress = false;
    }

    /**
     * Validates the tab. On failure the message is shown inline and ok is false.
     *
     * @returns {CalculateTabResult} The computed result.
     *
     * @private
     */
    public getResult(): CalculateTabResult {
        this.message.textContent = '';
        if (this.current === 'none') { return { ok: true, script: '' }; }
        if (this.isPredefined(this.current)) {
            if (!this.pickRendered) {
                // Untouched predefined settings stay as they are.
                return { ok: true, script: this.originalScript };
            }
            const names: string[] = this.items.filter((c: CheckBox) => c.checked).map((c: CheckBox) => c.label);
            if (!names.length) {
                this.message.textContent = this.text('Calculate Pick Error');
                return { ok: false, script: '' };
            }
            return { ok: true, script: buildPredefinedScript(this.current as CalcOperation, names) };
        }
        if (this.current === 'expression') {
            const f: string = this.formulaInput.value.trim();
            try {
                const script: string = buildNotationScript(f);
                // Field names are case-sensitive; a name that matches no field would never calculate.
                const unknown: string[] = notationFieldNames(f).filter(
                    (n: string) => !this.pickItems.some((p: CalculatePickItem) => p.name === n || p.name.indexOf(n + '.') === 0));
                if (unknown.length) {
                    this.message.textContent = this.text('Calculate Field Name Error') + ' ' + unknown.join(', ');
                    return { ok: false, script: '' };
                }
                return { ok: true, script: script };
            } catch (e) {
                this.message.textContent = this.text('Calculate Formula Error');
                return { ok: false, script: '' };
            }
        }
        const src: string = this.scriptInput.value;
        if (!src.trim()) { return { ok: true, script: '' }; }
        try {
            parseProgram(src);
        } catch (e) {
            this.message.textContent = this.text('Calculate Script Error') + (e instanceof Error ? ' ' + e.message : '');
            return { ok: false, script: '' };
        }
        return { ok: true, script: src };
    }

    /**
     * @private
     *
     * @returns {void} The result.
     */
    public destroy(): void {
        if (this.condition) { this.condition.destroy(); }
        this.items.forEach((c: CheckBox) => c.destroy());
        if (this.selectAll) { this.selectAll.destroy(); }
        this.items = [];
        void isNullOrUndefined;
    }
}
