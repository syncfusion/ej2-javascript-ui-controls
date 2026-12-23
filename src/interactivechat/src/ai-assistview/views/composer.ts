/**
 * Composer views (docs/ai-assistview/03-views.md §5): Composer.Root, Input, Bar, AddMenu (files, tools, skills,
 * connectors), ModelPicker, ToolPills, Attachments, Quote, Banners, ContextUsage, Dictation, Send, MentionMenu and prompt recall.
 */
import { Toolbar, ClickEventArgs, ItemModel, ItemAlign } from '@syncfusion/ej2-navigations';
import { Context, ViewOptions } from './context';
import { Menu, MenuItem } from './menu';
import { glyph, attachment } from './parts';
import { h, icon, iconButton, button, setChildren, clear, observeResize, ResizeObserverLike } from '../dom/util';
import { ComposerInput, MentionTrigger } from '../dom/composer-input';
import { VoiceSession, VoiceState } from '../dom/voice';
import {
    RuntimeState, ComposerState, Connector, Skill, ComposerTool, RecentFile, Segment, Attachment,
    SensitiveHit, ModelInfo, QueuedMessage, BudgetOptions, CustomAgent, RuntimeInteractionMode
} from '../core/types';
import { segmentsText } from '../core/thread';
import { uid, formatSize, formatTokens, shortTime, acceptValue } from '../core/format';
import { contextUsage, ContextUsage } from '../core/usage';
import { listFormat } from '../core/i18n';
import { normalizeTools } from '../core/runtime';
import { BudgetCheck, formatAgentCost } from '../core/budget';
import { ToolbarItemModel } from '../../interactive-chat-base/interactive-chat-base-model';
import { ToolbarItemClickedEventArgs } from '../../interactive-chat-base/interactive-chat-base';

interface PopItem {
    kind: 'connector' | 'file' | 'skill' | 'tool';
    id: string;
    label: string;
    desc: string;
    disabled?: boolean;
    connector?: Connector;
    source?: Object;
    icon?: string;
    section?: string;
}

/** A footer toolbar item: a built-in control (`el`) or a `footerToolbarSettings` item. */
interface FooterItem {
    el?: HTMLElement;
    item?: ToolbarItemModel;
    /** Toolbar section of a built-in control in the Bottom toolbar. */
    align?: string;
}

interface LastState {
    composer?: ComposerState; online?: boolean; limit?: RuntimeState['limit']; run?: boolean; model?: string; queue?: QueuedMessage[];
    thread?: string; budget?: string; steer?: boolean; here?: boolean; mode?: string; agent?: string;
}

/** Speech recognition (Web Speech API) as used for dictation. */
export interface DictationRecognition {
    lang: string; interimResults: boolean; continuous: boolean; start: () => void; stop: () => void; abort: () => void;
    onresult: (e: {
        resultIndex?: number; results: { length: number; [i: number]: { isFinal?: boolean; [j: number]: { transcript: string } } }
    }) => void;
    onerror: (e: { error: string }) => void;
    onend: () => void;
}

/** Constructor of the browser's speech recognition. */
export type DictationRecognitionCtor = new () => DictationRecognition;

/** Data behind the `speechToTextSettings` callbacks; shaped as the ej2-inputs SpeechToText event args. */
interface SpeechEventData {
    event?: Event;
    transcript?: string;
    interim?: boolean;
    error?: string;
    interacted?: boolean;
}

/** `errorMessage` of `onError`, by recognition error code (the ej2-inputs SpeechToText messages). */
const SPEECH_ERROR_MESSAGES: { [code: string]: string } = {
    'aborted': 'Speech recognition was aborted.',
    'audio-capture': 'No microphone detected. Ensure your microphone is connected.',
    'network': 'Network error occurred. Check your internet connection.',
    'no-speech': 'No speech detected. Please speak into the microphone.',
    'not-allowed': 'Microphone access denied. Allow microphone permissions.',
    'service-not-allowed': 'Speech recognition service is not allowed in this context.',
    'unsupported-browser': 'The browser does not support the SpeechRecognition API.'
};

/** One dictation session. */
interface Dictation {
    timer: number;
    started: number;
    recognition: DictationRecognition;
    /** Final text so far. */
    transcript: string;
    /** Text not final yet. */
    interim: string;
    /** Done was pressed: the text is inserted when recognition ends. */
    finishing: boolean;
    /** Recognition error code (other than `aborted`). */
    error: string;
    /** The browser's recognition error event for `error`. */
    errorEvent?: Event;
}

/**
 * The browser's speech recognition constructor, or null where the Web Speech API is missing.
 *
 * @returns {DictationRecognitionCtor} Constructor or null.
 */
export function speechRecognition(): DictationRecognitionCtor {
    const width: { SpeechRecognition?: DictationRecognitionCtor; webkitSpeechRecognition?: DictationRecognitionCtor } =
        (typeof window !== 'undefined' ? window : {}) as unknown as { SpeechRecognition?: DictationRecognitionCtor; webkitSpeechRecognition?: DictationRecognitionCtor };
    return width.SpeechRecognition || width.webkitSpeechRecognition || null;
}

export class ComposerView {
    /** Composer width (px) below which the input and the controls always use two rows. */
    public static STACK_WIDTH: number = 480;

    public readonly element: HTMLFormElement;
    public input: ComposerInput;
    private ctx: Context;
    private menu: Menu;
    private inputEl: HTMLElement;
    private banners: HTMLElement;
    private quoteEl: HTMLElement;
    private attsEl: HTMLElement;
    private pillsEl: HTMLElement;
    private ctxBtn: HTMLElement;
    private sendBtn: HTMLButtonElement;
    private sendItem: ToolbarItemModel = null;
    private clearItem: ToolbarItemModel = null;
    /** Sends to the queue while a response runs. */
    private queueBtn: HTMLButtonElement;
    private queueEl: HTMLElement;
    private voiceBtn: HTMLElement;
    private voiceEl: HTMLElement;
    private voice: VoiceSession = null;
    private micBtn: HTMLElement;
    /** Cancel dictation button in the recording bar. */
    private recCancelBtn: HTMLElement;
    /** Set while the composer is torn down: no view state is read then. */
    private disposed: boolean;
    private clearBtn: HTMLElement;
    private plusBtn: HTMLElement;
    private modeBtn: HTMLElement;
    private modeName: HTMLElement;
    private modelBtn: HTMLElement;
    private modelName: HTMLElement;
    private permBtn: HTMLElement;
    private permName: HTMLElement;
    private permSlot: HTMLElement;
    private toolbars: Toolbar[] = [];
    /** Prompt recall (↑ / ↓): index into the earlier prompts (-1 = not recalling) and the draft to restore. */
    private recall: { index: number; draft: Segment[] } = { index: -1, draft: [] };
    private recBar: HTMLElement;
    private recTimer: HTMLElement;
    private popEl: HTMLElement;
    private fileInput: HTMLInputElement;
    private last: LastState = {};
    private trigger: MentionTrigger = null;
    private popList: PopItem[] = [];
    private popIndex: number = 0;
    private rec: Dictation = null;
    /** Live transcript in the recording bar. */
    private recText: HTMLElement;
    private ro: ResizeObserverLike;
    private width: number = 0;
    private composing: boolean = false;
    private unsubs: (() => void)[] = [];

    constructor(ctx: Context, menu: Menu) {
        this.ctx = ctx;
        this.menu = menu;
        const t: Context['t'] = ctx.t;
        const v: ReturnType<Context['view']> = ctx.view();
        this.inputEl = h('div', 'e-assist-composer-input', {
            contenteditable: 'true', role: 'textbox', 'aria-multiline': 'true', 'aria-label': t('composer.label', { assistant: v.assistantName }),
            'data-placeholder': v.placeholder || t('composer.placeholder'), spellcheck: 'true'
        });
        this.input = new ComposerInput(this.inputEl);
        this.popEl = h('div', 'e-assist-menu e-assist-composer-menu', { role: 'listbox', id: 'e-assist-mention-' + uid() });
        this.popEl.hidden = true;
        this.quoteEl = h('div', 'e-assist-composer-quote', { hidden: true });
        this.attsEl = h('div', 'e-assist-composer-attachments', { hidden: true });
        this.pillsEl = h('div', 'e-assist-composer-pills');
        this.plusBtn = iconButton('plus', t('composer.addFilesAndConnectors'), { 'data-assist-action': 'plus', 'aria-haspopup': 'menu', 'data-assist-tip-pos': 'top' });
        this.modeName = h('span', 'e-assist-composer-mode-name');
        this.modeBtn = h('button', 'e-assist-composer-mode', { type: 'button', 'data-assist-action': 'mode', 'aria-haspopup': 'menu' },
                         [this.modeIcon(null, 'agent'), this.modeName, icon('chevron-down', 'sm')]);
        this.modeBtn.hidden = !v.enableAgentMode;
        if (!this.modeBtn.hidden) {
            this.modeBtn.removeAttribute('hidden');
        }
        this.modelName = h('span', 'e-assist-composer-model-name');
        this.modelBtn = h('button', 'e-assist-composer-model', { type: 'button', 'data-assist-action': 'model', 'aria-haspopup': 'menu',
            'aria-label': t('model.label') }, [this.modelName, icon('chevron-down', 'sm')]);
        this.ctxBtn = h('button', 'e-assist-context-usage', { type: 'button', 'data-assist-action': 'context', 'aria-haspopup': 'dialog', 'aria-expanded': 'false' });
        this.micBtn = iconButton('mic', t('composer.dictate'), { 'data-assist-action': 'mic', 'data-assist-tip-pos': 'top' });
        this.applySpeechButton();
        this.clearBtn = iconButton('close', t('composer.clear'), { 'data-assist-action': 'clear', 'data-assist-tip': t('composer.clear'), 'data-assist-tip-pos': 'top' },
                                   'e-assist-composer-clear');
        this.clearBtn.hidden = true;
        this.sendBtn = h('button', 'e-assist-composer-send', { type: 'submit', 'data-state': 'send', 'aria-label': t('composer.send'), disabled: true, 'data-assist-tip-pos': 'top' },
                         [icon('arrow-up')]);
        this.recTimer = h('span', 'e-assist-composer-rec-time', { role: 'timer', 'aria-label': t('composer.listening') }, ['0:00']);
        const wave: HTMLElement = h('span', 'e-assist-composer-wave', { 'aria-hidden': 'true' });
        for (let index: number = 0; index < 48; index++) {
            wave.appendChild(h('i'));
        }
        const done: HTMLElement = h('button', 'e-assist-composer-send', { type: 'button', 'data-assist-action': 'rec-done', 'aria-label': t('composer.insertTranscript'),
            'data-assist-tip': t('composer.insertTranscript'), 'data-assist-tip-pos': 'top' }, [icon('check')]);
        // What was heard so far (final text, then the interim text in a muted style), announced politely.
        this.recText = h('span', 'e-assist-composer-rec-text', { 'aria-live': 'polite', 'aria-label': t('composer.transcript'), hidden: true });
        this.recCancelBtn = iconButton('close', t('composer.cancelDictation'), { 'data-assist-action': 'rec-cancel', 'data-assist-tip-pos': 'top' });
        this.recBar = h('div', 'e-assist-composer-recording', { role: 'group', 'aria-label': t('composer.dictate'), hidden: true }, [
            this.recCancelBtn,
            h('span', 'e-assist-composer-rec-live', null, [h('span', 'e-assist-composer-rec-dot', { 'aria-hidden': 'true' }),
                h('span', 'e-assist-hide-sm', null, [t('composer.listening')])]),
            wave, this.recText, this.recTimer, done
        ]);
        // No microphone button where the browser has no speech recognition.
        this.micBtn.hidden = !speechRecognition();
        this.fileInput = h('input', 'e-assist-file-input', { type: 'file', multiple: true, hidden: true, tabindex: '-1' });
        // Each banner announces itself (role status or alert); the container is not a live region as well.
        this.banners = h('div', 'e-assist-composer-banners');
        // A labelled group: the header, then the list of queued messages.
        this.queueEl = h('div', 'e-assist-composer-queue', { hidden: true, role: 'group', 'aria-label': t('composer.queue') });
        this.queueBtn = h('button', 'e-assist-icon-btn e-assist-composer-queue-btn', { type: 'button', 'data-assist-action': 'queue', hidden: true,
            'aria-label': t('composer.queue'), 'data-assist-tip': t('composer.queue'), 'data-assist-tip-pos': 'top' }, [icon('queue')]);
        this.voiceBtn = iconButton('voice', t('voice.start'), { 'data-assist-action': 'voice', 'data-assist-tip-pos': 'top' });
        this.voiceEl = h('div', 'e-assist-voice', { role: 'group', 'aria-label': t('voice.label'), hidden: true });
        // No voice button where speech recognition or synthesis is missing (unless a custom adapter is given).
        this.voiceBtn.hidden = !!v.enableVoiceMode && !new VoiceSession(ctx.runtime, v.voice || {}, (): void => undefined).supported();
        this.permName = h('span', 'e-assist-permission-mode-name');
        this.permName.textContent = t('permission.manual');
        this.permBtn = h('button', 'e-assist-permission-mode', {
            type: 'button', 'data-assist-action': 'permission-mode', 'aria-haspopup': 'menu', hidden: true,
            'aria-label': t('permission.mode')
        }, [this.permName]);
        this.element = h('form', 'e-assist-composer', { novalidate: true, 'data-layout': this.initialLayout() }, [
            this.popEl, this.queueEl, this.quoteEl, this.attsEl, this.inputEl,
            this.renderBar(v), this.recBar, this.voiceEl, this.fileInput
        ]);
        this.bind();
        this.syncFromRuntime(true);
    }

    /**
     * Composer bar: the built-in controls and the `footerToolbarSettings` items in EJ2 Toolbars.
     * Inline (single row) uses two toolbars (left and right) with the input between them; Bottom uses one toolbar under
     * the input, with the left items in its Left section and the others in its Right section.
     *
     * @param {ViewOptions} v - View options.
     * @returns {HTMLElement} Bar.
     */
    private renderBar(v: ViewOptions): HTMLElement {
        const all0: ToolbarItemModel[] = (this.ctx.footerItems ? this.ctx.footerItems() : []) || [];
        // An item with a built-in icon class updates that control instead of adding a second one.
        const sameIcon: (it: ToolbarItemModel, name: string) => boolean = (it: ToolbarItemModel, name: string): boolean =>
            (' ' + (it.iconCss || '').replace(/\s+/g, ' ').trim() + ' ').indexOf(' ' + name + ' ') > -1;
        this.sendItem = all0.filter((it: ToolbarItemModel): boolean =>
            sameIcon(it, 'e-assist-send') || sameIcon(it, 'e-arrow-up'))[0] || null;
        this.clearItem = all0.filter((it: ToolbarItemModel): boolean => sameIcon(it, 'e-assist-clear-icon'))[0] || null;
        this.applyBuiltInItem(this.sendBtn, this.sendItem);
        this.applyBuiltInItem(this.clearBtn, this.clearItem);
        const custom: ToolbarItemModel[] = all0.filter((it: ToolbarItemModel): boolean => it !== this.sendItem && it !== this.clearItem);
        const isLeft: (it: ToolbarItemModel) => boolean = (it: ToolbarItemModel): boolean => String(it.align || '').toLowerCase() === 'left';
        const builtIn: (els: HTMLElement[]) => FooterItem[] = (els: HTMLElement[]): FooterItem[] => els.map((el: HTMLElement):
        FooterItem => {
            // Every control stays in the Tab order (the Toolbar otherwise makes only its first item tabbable).
            el.setAttribute('tabindex', '0');
            el.setAttribute('data-tabindex', '0');
            return { el: el };
        });
        const own: (list: ToolbarItemModel[]) => FooterItem[] = (list: ToolbarItemModel[]): FooterItem[] =>
            list.map((it: ToolbarItemModel): FooterItem => ({ item: it }));
        // A configured Send/Clear item with align Left moves that built-in control to the left section.
        const leftBuiltIn: HTMLElement[] = [];
        if (this.clearItem && isLeft(this.clearItem)) { leftBuiltIn.push(this.clearBtn); }
        if (this.sendItem && isLeft(this.sendItem)) { leftBuiltIn.push(this.sendBtn); }
        const left: FooterItem[] = builtIn([this.plusBtn, this.modeBtn].concat(leftBuiltIn))
            .concat(own(custom.filter(isLeft)), [{ el: this.pillsEl }]);
        const controls: HTMLElement[] = [this.ctxBtn, this.modelBtn, this.permBtn].concat(
            v.enableDictation ? [this.micBtn] : [], v.enableVoiceMode ? [this.voiceBtn] : [],
            [this.queueBtn, this.clearBtn, this.sendBtn].filter((c: HTMLElement): boolean => leftBuiltIn.indexOf(c) < 0));
        const right: FooterItem[] = own(custom.filter((it: ToolbarItemModel): boolean => !isLeft(it))).concat(builtIn(controls));
        let bar: HTMLElement;
        if (this.isSingleFooter()) {
            bar = h('div', 'e-assist-composer-bar', null, [
                this.toolbar(left, 'e-assist-composer-toolbar-left', false), h('span', 'e-assist-grow'),
                this.toolbar(right, 'e-assist-composer-toolbar-right', false)
            ]);
        } else {
            // Bottom: one toolbar; built-in controls go Left (add, mode, pills) and Right, custom items keep their own align.
            const all: FooterItem[] = left.map((f: FooterItem): FooterItem => (f.el ? { el: f.el, align: 'Left' } : f))
                .concat(right.map((f: FooterItem): FooterItem => (f.el ? { el: f.el, align: 'Right' } : f)));
            bar = h('div', 'e-assist-composer-bar', null, [this.toolbar(all, 'e-assist-composer-toolbar-bottom', true)]);
        }
        // The toolbar clones template buttons. Keep the mounted microphone, then apply settings to that node.
        const mountedMic: HTMLElement = bar.querySelector('[data-assist-action="mic"]') as HTMLElement;
        if (mountedMic) {
            this.micBtn = mountedMic;
        }
        this.applySpeechButton();
        this.applyCancelButton();
        // The permission button keeps its toolbar item; the thread view puts it there only while `enablePermissionMode` is on.
        this.permSlot = this.permBtn.parentElement;
        this.permSlot.classList.add('e-assist-permission-slot');
        this.permSlot.removeChild(this.permBtn);
        return bar;
    }

    /**
     * Applies the tooltip and class of a configured item to the built-in control it stands in for.
     *
     * @param {HTMLElement} el - Built-in control.
     * @param {ToolbarItemModel} item - Configured item, or null.
     * @returns {void}
     */
    private applyBuiltInItem(el: HTMLElement, item: ToolbarItemModel): void {
        if (item && item.tooltip) {
            el.setAttribute('aria-label', item.tooltip);
            el.setAttribute('data-assist-tip', item.tooltip);
        }
        if (item && item.cssClass) {
            item.cssClass.split(' ').filter((c: string): boolean => !!c).forEach((c: string): void => el.classList.add(c));
        }
    }

    /**
     * One footer toolbar.
     *
     * @param {FooterItem[]} list - Items in order.
     * @param {string} cls - Class of the host element.
     * @param {boolean} sections - True for the full-width Bottom toolbar: items go to the Left, Center or Right section
     * (custom items by their `align`). False keeps every item in one group (Inline toolbars).
     * @returns {HTMLElement} Host element.
     */
    private toolbar(list: FooterItem[], cls: string, sections: boolean): HTMLElement {
        const host: HTMLElement = h('div', cls);
        const items: ItemModel[] = list.map((f: FooterItem): ItemModel => {
            const a: ItemAlign = (!sections ? 'Left' : f.el ? f.align : this.itemAlign(f.item)) as ItemAlign;
            return f.el ? { template: f.el, align: a } : {
                type: f.item.type, template: f.item.template, disabled: f.item.disabled, cssClass: f.item.cssClass, visible: f.item.visible,
                tooltipText: f.item.tooltip, prefixIcon: f.item.iconCss, text: f.item.text, align: a,
                tabIndex: f.item.disabled ? -1 : (f.item.tabIndex >= 0 ? f.item.tabIndex : 0)
            };
        });
        const tb: Toolbar = new Toolbar({
            items: items, width: sections ? '100%' : 'auto', enableRtl: this.ctx.rtl(), cssClass: 'e-assist-composer-toolbar',
            clicked: (args: ClickEventArgs): void => this.onToolbarClick(args, list[tb.items.indexOf(args.item)])
        });
        tb.appendTo(host);
        tb.element.setAttribute('aria-label', this.ctx.t('composer.toolbar'));
        this.toolbars.push(tb);
        return host;
    }

    /**
     * Toolbar section of a custom footer item in the Bottom toolbar: Left, Center or Right (the default).
     *
     * @param {ToolbarItemModel} it - Item.
     * @returns {string} Section.
     */
    private itemAlign(it: ToolbarItemModel): string {
        const a: string = String(it.align || '').toLowerCase();
        return a === 'left' ? 'Left' : a === 'center' ? 'Center' : 'Right';
    }

    /**
     * Raises `footerToolbarSettings.itemClick` for a footer item. Cancelling it stops the built-in action of the control.
     *
     * @param {ClickEventArgs} args - Toolbar click.
     * @param {FooterItem} f - Clicked item.
     * @returns {void}
     */
    private onToolbarClick(args: ClickEventArgs, f: FooterItem): void {
        if (!f || f.el === this.pillsEl || !this.ctx.footerItemClick) {
            return;
        }
        const el: HTMLElement = f.el;
        const configured: ToolbarItemModel = el === this.sendBtn ? this.sendItem : el === this.clearBtn ? this.clearItem : null;
        const item: ToolbarItemModel = f.item || configured || {
            type: 'Button', align: 'Right', cssClass: el.className, tooltip: el.getAttribute('aria-label') || '',
            text: el.getAttribute('data-assist-action') || el.getAttribute('data-state') || '', disabled: (el as HTMLButtonElement).disabled
        };
        const ev: ToolbarItemClickedEventArgs = { item: item, event: args.originalEvent, cancel: false, dataIndex: -1 };
        this.ctx.footerItemClick(ev);
        if (ev.cancel && args.originalEvent) {
            // Stops the composer's click handling and the form submit of Send.
            args.originalEvent.preventDefault();
        }
    }

    /**
     * Banner container (rendered above the composer by the thread footer).
     *
     * @returns {HTMLElement} Banner container.
     */
    public get bannerElement(): HTMLElement {
        return this.banners;
    }

    /**
     * Permission mode button in the composer bar (shown only when the feature is on).
     *
     * @returns {HTMLElement} Mode button.
     */
    public get permissionModeButton(): HTMLElement {
        return this.permBtn;
    }

    /**
     * True when a response of the open conversation is running (a response of another conversation does not turn
     * Send into Stop).
     *
     * @returns {boolean} Running here.
     */
    private runningHere(): boolean {
        const runtimeState: RuntimeState = this.ctx.runtime.getState();
        return !!runtimeState.run && (!runtimeState.run.threadId || runtimeState.run.threadId === runtimeState.activeThreadId);
    }

    /**
     * True when pasted text only names the pasted files (file managers put the names next to the files).
     *
     * @param {string} text - Pasted text.
     * @param {FileList} files - Pasted files.
     * @returns {boolean} Only file names.
     */
    private isFileNames(text: string, files: FileList): boolean {
        const names: string[] = Array.prototype.map.call(files, (f: File): string => f.name);
        const lines: string[] = text.split(/\r?\n/).map((l: string): string => l.trim()).filter((l: string): boolean => !!l);
        return !!lines.length && lines.every((l: string): boolean => names.some((n: string): boolean => l === n || l.slice(-n.length - 1) === '/' + n ||
            l.slice(-n.length - 1) === '\\' + n));
    }

    private bind(): void {
        const rt: Context['runtime'] = this.ctx.runtime;
        const inp: HTMLElement = this.inputEl;
        inp.addEventListener('compositionstart', (): void => { this.composing = true; });
        inp.addEventListener('compositionend', (e: CompositionEvent): void => { this.composing = false; this.onInput(e); });
        inp.addEventListener('input', (e: Event): void => {
            this.recall.index = -1;
            this.onInput(e);
        });
        inp.addEventListener('keydown', (e: KeyboardEvent): void => this.onKeydown(e));
        inp.addEventListener('paste', (e: ClipboardEvent): void => {
            const cd: DataTransfer = e.clipboardData;
            if (!cd) {
                return;
            }
            e.preventDefault();
            if (cd.files && cd.files.length && this.ctx.view().enableAttachments) {
                rt.composer.addAttachments(cd.files);
            }
            // The text is kept as well (also when attachedFiles are off and only the files are dropped).
            const text: string = cd.getData('text/plain');
            if (text && !(cd.files && cd.files.length && this.ctx.view().enableAttachments && this.isFileNames(text, cd.files))) {
                this.input.insertText(text);
            }
        });
        inp.addEventListener('blur', (): void => {
            setTimeout((): void => {
                if (!this.element.contains(document.activeElement)) {
                    this.hidePop();
                }
            }, 120);
        });
        this.popEl.addEventListener('mousedown', (e: Event): void => e.preventDefault());
        this.popEl.addEventListener('click', (e: Event): void => {
            const element2: HTMLElement = (e.target as HTMLElement).closest('[data-pi]') as HTMLElement;
            if (element2) {
                this.pickPop(+element2.getAttribute('data-pi'), e);
            }
        });
        this.element.addEventListener('submit', (e: Event): void => {
            e.preventDefault();
            // Stop only applies to a response of this conversation; one running in another conversation is left alone.
            if (this.runningHere()) {
                rt.thread.cancelRun(undefined, e);
            } else {
                this.submit();
            }
        });
        this.queueEl.addEventListener('click', (e: Event): void => {
            const element3: HTMLElement = (e.target as HTMLElement).closest('[data-assist-action]') as HTMLElement;
            if (!element3) {
                return;
            }
            const id: string = element3.getAttribute('data-id');
            switch (element3.getAttribute('data-assist-action')) {
            case 'queue-send': rt.queue.sendNow(id); this.input.focus(true); break;
            case 'queue-steer': rt.queue.steer(id); this.input.focus(true); break;
            case 'queue-edit': rt.queue.edit(id); this.input.focus(true); break;
            case 'queue-remove': rt.queue.remove(id); this.input.focus(true); break;
            default: break;
            }
        });
        this.voiceEl.addEventListener('click', (e: Event): void => {
            const element4: HTMLElement = (e.target as HTMLElement).closest('[data-assist-action]') as HTMLElement;
            if (!element4 || !this.voice) {
                return;
            }
            switch (element4.getAttribute('data-assist-action')) {
            case 'voice-mute': this.voice.toggleMute(); break;
            case 'voice-interrupt': this.voice.interrupt(); break;
            case 'voice-end': this.stopVoice(); break;
            default: break;
            }
        });
        this.element.addEventListener('click', (e: Event): void => this.onClick(e));
        this.element.addEventListener('keydown', (e: KeyboardEvent): void => {
            if (this.voice && e.key === 'Escape') {
                e.preventDefault();
                e.stopPropagation();
                this.stopVoice();
                return;
            }
            if (this.rec && e.key === 'Escape') {
                e.preventDefault();
                this.stopRec(false);
            } else if (this.rec && e.key === 'Enter' && !(e.target as HTMLElement).closest('button')) {
                // A focused button (Cancel, Done) acts on its own.
                e.preventDefault();
                this.stopRec(true);
            }
        });
        this.banners.addEventListener('click', (e: Event): void => {
            const element5: HTMLElement = (e.target as HTMLElement).closest('[data-assist-action]') as HTMLElement;
            if (!element5) {
                return;
            }
            const text: string = element5.getAttribute('data-assist-action');
            if (text === 'redact') {
                // The `redacted` event shows the toast.
                rt.composer.redactNow();
                this.input.focus(true);
            } else if (text === 'use-model') {
                rt.model.set(element5.getAttribute('data-model'));
            } else if (text === 'limit-retry') {
                rt.setUsageLimit(null);
                this.input.focus(true);
            } else if (text === 'remove-attachment') {
                rt.composer.removeAttachment(element5.getAttribute('data-id'), e instanceof MouseEvent ? e : undefined);
                this.input.focus(true);
            }
        });
        this.fileInput.addEventListener('change', (): void => {
            if (this.fileInput.files && this.fileInput.files.length) {
                rt.composer.addAttachments(this.fileInput.files);
            }
            this.fileInput.value = '';
        });
        this.ctxBtn.addEventListener('mouseenter', (): void => this.ctx.showStat(this.ctxBtn, 'context', null, false));
        this.ctxBtn.addEventListener('mouseleave', (): void => this.ctx.hideStat());
        this.ctxBtn.addEventListener('focus', (): void => {
            // Not when focus returns here after Escape closed the popover.
            if (!this.ctxBtn.hasAttribute('data-assist-refocus')) {
                this.ctx.showStat(this.ctxBtn, 'context', null, false);
            }
        });
        this.ctxBtn.addEventListener('blur', (): void => this.ctx.hideStat());
        this.unsubs.push(rt.on('composerSet', (name: string, payload: { threadId?: string }): void => {
            const owner: string = this.ownerThread ? this.ownerThread() : '';
            const threadId: string = owner || rt.getState().activeThreadId;
            if (payload.threadId && payload.threadId !== threadId) {
                return;
            }
            const state: RuntimeState = owner ? rt.paneState(owner) : rt.getState();
            if (JSON.stringify(this.input.read()) !== JSON.stringify(state.composer.segments)) {
                this.input.write(state.composer.segments);
                if (document.activeElement === this.inputEl) {
                    this.input.focus(true);
                }
            }
            if (this.clearBtn) {
                this.clearBtn.hidden = !this.ctx.view().showClearButton || !segmentsText(state.composer.segments, true).trim();
            }
            this.layout();
        }));
        this.ro = observeResize((entries: { width: number }[]): void => {
            const index: number = Math.round(entries[0].width);
            if (index !== this.width) {
                this.width = index;
                this.layout();
            }
        });
        if (this.ro) {
            this.ro.observe(this.element);
        }
    }

    private onInput(event?: Event): void {
        if (this.composing) {
            return;
        }
        const previousValue: string = segmentsText(this.ctx.runtime.getState().composer.segments, true);
        this.input.normalizeEmpty();
        this.ctx.runtime.composer.setSegments(this.input.read());
        const value: string = segmentsText(this.ctx.runtime.getState().composer.segments, true);
        if (value !== previousValue && this.ctx.promptChanged) {
            this.ctx.promptChanged(value, previousValue, event, this.inputEl);
        }
        if (this.clearBtn) {
            this.clearBtn.hidden = !this.ctx.view().showClearButton || !value.trim();
        }
        this.layout();
        const transport: MentionTrigger = this.input.detect();
        if (transport) {
            this.showPop(transport);
        } else {
            this.hidePop();
        }
    }

    private onKeydown(e: KeyboardEvent): void {
        const rt: Context['runtime'] = this.ctx.runtime;
        if (!this.popEl.hidden) {
            if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
                e.preventDefault();
                const index2: number = this.popList.length;
                this.popIndex = (this.popIndex + (e.key === 'ArrowDown' ? 1 : -1) + index2) % index2;
                this.renderPop();
                return;
            }
            if (e.key === 'Enter' || e.key === 'Tab') {
                e.preventDefault();
                this.pickPop(this.popIndex, e);
                return;
            }
            if (e.key === 'Escape') {
                e.preventDefault();
                e.stopPropagation();
                this.hidePop();
                return;
            }
        }
        if (e.key === 'Enter' && !e.shiftKey && !(e as KeyboardEvent & { isComposing?: boolean }).isComposing && !this.composing) {
            e.preventDefault();
            // While a response runs, Enter queues the message (when the queue is allowed).
            if (!rt.isRunning() || this.ctx.view().allowQueue !== false) {
                this.submit();
            }
            return;
        }
        if (e.key === 'Escape' && !this.runningHere() && this.ctx.view().showCheckpoints === true) {
            const now: number = Date.now();
            if (now - this.lastEsc < 600 && this.getValue().trim() === '') {
                this.lastEsc = 0;
                const points: { id: string }[] = rt.thread.checkpoints() || [];
                const latest: { id: string } = points[points.length - 1];
                if (latest && this.onRewind) {
                    e.preventDefault();
                    this.onRewind(latest.id);
                }
                return;
            }
            this.lastEsc = now;
            if (this.getValue().trim() !== '' && now - this.lastEscClear < 600) {
                this.escDraft = this.input.read();
                this.setValue('');
                e.preventDefault();
            }
            this.lastEscClear = now;
        }
        if (e.key === 'Escape' && this.runningHere()) {
            e.preventDefault();
            e.stopPropagation();
            rt.thread.cancelRun(undefined, e);
            return;
        }
        if ((e.key === 'ArrowUp' || e.key === 'ArrowDown') && !e.shiftKey && !e.altKey && !e.ctrlKey && !e.metaKey && this.recallPrompt(e.key === 'ArrowUp')) {
            e.preventDefault();
        }
    }

    /**
     * Earlier prompts of the conversation, newest first, without duplicates.
     *
     * @returns {Array<Segment[]>} Segments of each earlier prompt.
     */
    private earlierPrompts(): Segment[][] {
        const out: Segment[][] = [];
        const seen: { [text: string]: boolean } = {};
        const path: ReturnType<Context['runtime']['path']> = this.ctx.runtime.path();
        for (let index: number = path.length - 1; index >= 0; index--) {
            const count: typeof path[0] = path[index as number];
            const text: string = count.role === 'user' ? segmentsText(count.segments || [], true).trim() : '';
            if (text && !seen[text as string]) {
                seen[text as string] = true;
                out.push(count.segments);
            }
        }
        return out;
    }

    /**
     * Prompt recall like a terminal: ↑ at the start of the input shows the previous prompt, ↓ at the end the next one,
     * and ↓ past the newest restores what was being typed. Typing ends recall.
     *
     * @param {boolean} older - ↑ (true) or ↓ (false).
     * @returns {boolean} True when the key was used.
     */
    private recallPrompt(older: boolean): boolean {
        if (older && this.escDraft && this.input.isEmpty()) {
            this.input.write(this.escDraft, true);
            this.escDraft = null;
            return true;
        }
        const recalling: boolean = this.recall.index > -1;
        if (older ? !(this.input.isEmpty() || (recalling && this.input.caretAtStart())) : !(recalling && this.input.caretAtEnd())) {
            return false;
        }
        const list: Segment[][] = this.earlierPrompts();
        const next: number = this.recall.index + (older ? 1 : -1);
        if (next >= list.length) {
            return recalling;
        }
        if (!recalling) {
            this.recall.draft = this.input.read();
        }
        this.recall.index = next;
        const segs: Segment[] = next < 0 ? this.recall.draft : list[next as number];
        this.input.write(segs, true);
        this.ctx.runtime.composer.setSegments(this.input.read());
        this.layout();
        if (next < 0) {
            this.recall.index = -1;
        }
        return true;
    }

    private onClick(e: Event): void {
        const target: HTMLElement = e.target as HTMLElement;
        const element2: HTMLElement = target.closest('[data-assist-action]') as HTMLElement;
        const rt: Context['runtime'] = this.ctx.runtime;
        if (e.defaultPrevented) {
            return;
        }
        if (!element2) {
            const attachmentElement: HTMLElement = target.closest('.e-assist-attachment') as HTMLElement;
            if (attachmentElement && this.attsEl.contains(attachmentElement)) {
                const attachment: Attachment = rt.getState().composer.attachedFiles.filter((item: Attachment): boolean =>
                    item.localId === attachmentElement.getAttribute('data-id'))[0];
                if (attachment && this.ctx.attachmentClick) {
                    this.ctx.attachmentClick(attachment, e);
                }
                return;
            }
            if (target === this.element || target.classList.contains('e-assist-grow')) {
                this.input.focus(true);
            }
            return;
        }
        switch (element2.getAttribute('data-assist-action')) {
        case 'plus': this.openPlus(); break;
        case 'model': this.openModels(); break;
        case 'mode': this.openModes(); break;
        case 'mic': this.startRec(); break;
        case 'clear':
            rt.composer.setText('');
            this.input.focus(true);
            break;
        case 'voice': this.startVoice(); break;
        case 'queue': this.submit(); break;
        case 'rec-cancel': this.stopRec(false); break;
        case 'rec-done': this.stopRec(true); break;
        case 'unquote': rt.composer.setQuote(null); this.input.focus(true); break;
        case 'goto-quote': {
            const child: ComposerState = rt.getState().composer;
            rt.emit('revealQuote', { messageId: child.quoteSource, text: child.quote });
            break;
        }
        case 'unpill': rt.composer.toggleTool(element2.getAttribute('data-id'), false); break;
        case 'remove-attachment': this.removeAttachment(element2.getAttribute('data-id'), e instanceof MouseEvent ? e : undefined); break;
        case 'retry-attachment': rt.composer.retryAttachment(element2.getAttribute('data-id')); break;
        case 'context': this.ctx.showStat(this.ctxBtn, 'context', null, true); break;
        default: break;
        }
    }

    /** Conversation this composer belongs to (a split pane). Unset composers follow the focused conversation. */
    public ownerThread: () => string = null;
    /** Opens rewind for a prompt (Esc twice). Wired by the thread view. */
    public onRewind: (messageId: string) => void = null;
    private lastEsc: number = 0;
    private lastEscClear: number = 0;
    private escDraft: Segment[] = null;

    /**
     * Sends the composer content.
     *
     * @returns {void}
     */
    public submit(): void {
        const text: string = this.getValue().trim();
        if (text === '/rewind' && this.ctx.view().showCheckpoints === true && this.onRewind) {
            const points: { id: string }[] = this.ctx.runtime.thread.checkpoints() || [];
            const latest: { id: string } = points[points.length - 1];
            this.setValue('');
            if (latest) {
                this.onRewind(latest.id);
            }
            return;
        }
        const rt: Context['runtime'] = this.ctx.runtime;
        // A pane composer sends into its own conversation, which becomes the focused one.
        const owner: string = this.ownerThread ? this.ownerThread() : '';
        if (owner && owner !== rt.getState().activeThreadId) {
            rt.focusPane(owner);
        }
        rt.composer.setSegments(this.input.read());
        // Nothing to queue while a response runs: keep quiet instead of the "wait" toast.
        if (!(rt.isRunning() && !rt.composer.canQueue())) {
            rt.composer.send();
        }
        this.hidePop();
    }

    // ---------------------------------------------------------- voice mode

    /**
     * Starts voice mode (live voice conversation).
     *
     * @returns {void}
     */
    public startVoice(): void {
        if (this.voice) {
            return;
        }
        if (this.rec) {
            this.stopRec(false);
        }
        const session: VoiceSession = new VoiceSession(this.ctx.runtime, this.ctx.view().voice || {},
                                                       (state: VoiceState, heard: string, spoken: string): void =>
                                                           this.renderVoice(state, heard, spoken));
        if (!session.supported()) {
            this.ctx.toast(this.ctx.t('voice.unsupported'), 'err');
            return;
        }
        this.voice = session;
        this.element.setAttribute('data-voice', 'true');
        this.voiceEl.hidden = false;
        session.start();
        const end: HTMLElement = this.voiceEl.querySelector('[data-assist-action="voice-end"]');
        if (end) {
            end.focus();
        }
    }

    /**
     * Ends voice mode.
     *
     * @returns {void}
     */
    public stopVoice(): void {
        const session: VoiceSession = this.voice;
        if (!session) {
            return;
        }
        this.voice = null;
        session.dispose();
        this.element.removeAttribute('data-voice');
        this.voiceEl.hidden = true;
        this.input.focus(true);
    }

    /**
     * True while voice mode is on.
     *
     * @returns {boolean} Voice mode on.
     */
    public get voiceActive(): boolean {
        return !!this.voice;
    }

    private renderVoice(state: VoiceState, heard: string, spoken: string): void {
        if (state === 'idle') {
            if (this.voice) {
                // The session ended itself (microphone blocked): clean it up and give focus back to the input.
                const ended: VoiceSession = this.voice;
                this.voice = null;
                this.element.removeAttribute('data-voice');
                this.voiceEl.hidden = true;
                ended.dispose();
                this.input.focus(true);
            }
            return;
        }
        const t: Context['t'] = this.ctx.t;
        const label: string = t(state === 'listening' ? 'voice.listening' : state === 'thinking' ? 'voice.thinking' : state === 'speaking' ?
            'voice.speaking' : 'voice.muted');
        const caption: string = state === 'speaking' ? spoken : state === 'listening' ? heard || t('voice.hint') : heard;
        // The microphone flag, not the state: a muted session that is reading the answer is still muted.
        const muted: boolean = this.voice ? this.voice.isMuted : state === 'muted';
        const orb: HTMLElement = h('span', 'e-assist-voice-orb', { 'aria-hidden': 'true', 'data-state': state }, [h('i'), h('i'), h('i')]);
        setChildren(this.voiceEl, [
            orb,
            h('span', 'e-assist-voice-text', null, [h('b', 'e-assist-voice-state', { role: 'status' }, [label]),
                h('span', 'e-assist-voice-caption', { 'aria-live': 'polite' }, [caption || ''])]),
            state === 'speaking' || state === 'thinking' ?
                button(t('voice.interrupt'), 'outline', 'sm', 'pause', { 'data-assist-action': 'voice-interrupt' }) : null,
            iconButton('mic', t(muted ? 'voice.unmute' : 'voice.mute'), { 'data-assist-action': 'voice-mute', 'aria-pressed': String(muted),
                'data-assist-tip-pos': 'top' }),
            iconButton('close', t('voice.end'), { 'data-assist-action': 'voice-end', 'data-assist-tip-pos': 'top' })
        ]);
        this.voiceEl.setAttribute('data-state', state);
    }

    // ---------------------------------------------------------------- queue

    private renderQueue(st: RuntimeState): void {
        const t: Context['t'] = this.ctx.t;
        const list: QueuedMessage[] = st.queue.filter((q: QueuedMessage): boolean => q.threadId === st.activeThreadId);
        this.queueEl.hidden = !list.length;
        if (!list.length) {
            setChildren(this.queueEl, []);
            return;
        }
        const running: boolean = !!st.run;
        const steer: boolean = this.ctx.runtime.canSteer();
        // Paused only after this conversation's response was stopped or failed; otherwise the next message goes out on its own.
        const paused: boolean = this.ctx.runtime.queue.paused(st.activeThreadId);
        const head: HTMLElement = h('div', 'e-assist-composer-queue-head', null, [icon('queue', 'sm'),
            h('b', null, null, [t('queue.count', { count: list.length })]), h('small', null, null, [paused ? t('queue.paused') : t('queue.hint')])]);
        const rows: HTMLElement[] = list.map((q: QueuedMessage): HTMLElement => {
            const text: string = segmentsText(q.segments, true);
            const tip: { [key: string]: string } = { 'data-id': q.id, 'data-assist-tip-pos': 'top' };
            return h('div', 'e-assist-composer-queue-item', { role: 'listitem' }, [
                h('span', 'e-assist-composer-queue-text', { title: text }, [text ||
                    (q.attachedFiles.length ? q.attachedFiles.map((a: { name: string }): string => a.name).join(', ') : '')]),
                // Only text can join the running response.
                steer && !q.attachedFiles.length && !q.quote && text.trim() ?
                    iconButton('steer', t('queue.steer'), Object.assign({ 'data-assist-action': 'queue-steer' }, tip), 'e-assist-icon-sm') : null,
                iconButton('send', t(running ? 'queue.sendNow' : 'queue.send'), Object.assign({ 'data-assist-action': 'queue-send' }, tip), 'e-assist-icon-sm'),
                iconButton('pencil', t('queue.edit'), Object.assign({ 'data-assist-action': 'queue-edit' }, tip), 'e-assist-icon-sm'),
                iconButton('close', t('queue.remove'), Object.assign({ 'data-assist-action': 'queue-remove' }, tip), 'e-assist-icon-sm')
            ]);
        });
        setChildren(this.queueEl, [head, h('div', 'e-assist-composer-queue-list', { role: 'list' }, rows)]);
    }

    /**
     * Opens the file picker.
     *
     * @returns {void}
     */
    public pickFiles(): void {
        this.fileInput.click();
    }

    /**
     * Removes an attachment and keeps focus in the prompt input (the next chip's remove button, or the input).
     *
     * @param {string} localId - Attachment id.
     * @param {MouseEvent} event - Click that removed the chip.
     * @returns {void}
     */
    private removeAttachment(localId: string, event?: MouseEvent): void {
        const ids: string[] = this.ctx.runtime.getState().composer.attachedFiles.map((a: { localId: string }): string => a.localId);
        const index: number = ids.indexOf(localId);
        this.ctx.runtime.composer.removeAttachment(localId, event);
        const next: string = ids[index + 1] || ids[index - 1];
        this.syncFromRuntime(false);
        const button: HTMLElement = next && next !== localId ?
            this.attsEl.querySelector('[data-assist-action="remove-attachment"][data-id="' + next + '"]') as HTMLElement : null;
        if (button) {
            button.focus();
        } else {
            this.input.focus(true);
        }
    }

    /**
     * Focuses the input.
     *
     * @returns {void}
     */
    public focus(): void {
        this.input.focus(true);
    }

    // ------------------------------------------------------------- menus

    /**
     * Items of the + menu: files, composer tools, skills and connectors (each with an on/off toggle).
     *
     * @returns {MenuItem[]} Menu items.
     */
    private plusItems(): MenuItem[] {
        const t: Context['t'] = this.ctx.t;
        const runtimeState: RuntimeState = this.ctx.runtime.getState();
        const items: MenuItem[] = [];
        const group: (title: string) => void = (title: string): void => {
            if (items.length) {
                items.push({ separator: true });
            }
            items.push({ section: title });
        };
        if (this.ctx.view().enableAttachments) {
            items.push({ id: 'files', label: t('composer.addPhotosAndFiles'), icon: 'attach' });
        }
        const tools: ComposerTool[] = runtimeState.config.composerTools || [];
        if (tools.length) {
            group(t('composer.tools'));
            for (const tool of tools) {
                items.push({ id: 'tool:' + tool.id, label: tool.name, description: tool.description, icon: tool.icon || 'tool', role: 'menuitemcheckbox',
                    checked: runtimeState.composer.tools.indexOf(tool.id) > -1, keepOpen: true });
            }
        }
        const skills: Skill[] = runtimeState.config.skills || [];
        if (skills.length) {
            group(t('composer.skills'));
            for (const sk of skills) {
                items.push({ id: 'skill:' + sk.id, label: sk.name, description: sk.description, icon: 'assistant' });
            }
        }
        const cons: Connector[] = runtimeState.config.connectors || [];
        if (cons.length) {
            group(t('composer.connectors'));
            for (const c of cons) {
                const ready: boolean = (c.status || 'connected') === 'connected';
                items.push({ id: 'con:' + c.id, label: c.name, lead: glyph(c), role: 'menuitemcheckbox', checked: ready && c.enabled !== false,
                    keepOpen: true, disabled: !ready, description: ready ? '' : t('composer.needsAuthentication') });
            }
            // Only where the Skills & connectors view can open.
            if (this.ctx.canShowView && this.ctx.canShowView('connectors')) {
                items.push({ id: 'manage', label: t('composer.manageConnectors'), icon: 'connector' });
            }
        }
        return items;
    }

    private openPlus(): void {
        this.menu.open(this.plusBtn, {
            items: this.plusItems(), place: 'top', minWidth: 280, rtl: this.ctx.rtl(), label: this.ctx.t('composer.addFilesAndConnectors'),
            onSelect: (it: MenuItem, event: Event): void => {
                const rt: Context['runtime'] = this.ctx.runtime;
                const kind: string = it.id.split(':')[0];
                const id: string = it.id.slice(kind.length + 1);
                if (it.id === 'files') {
                    this.pickFiles();
                } else if (it.id === 'manage') {
                    this.ctx.setView('connectors');
                } else if (kind === 'tool') {
                    const tool: ComposerTool = (rt.getState().config.composerTools || [])
                        .filter((x: ComposerTool): boolean => x.id === id)[0];
                    if (tool && this.mentionCancelled(tool, event)) {
                        return;
                    }
                    rt.composer.toggleTool(id);
                    this.menu.rerender(this.plusItems());
                } else if (kind === 'con') {
                    const connector2: Connector = rt.connector(id);
                    rt.connectors.setEnabled(id, connector2.enabled === false);
                    this.menu.rerender(this.plusItems());
                } else if (kind === 'skill') {
                    const sk: Skill = (rt.getState().config.skills || []).filter((x: Skill): boolean => x.id === id)[0];
                    if (this.mentionCancelled(sk, event)) {
                        return;
                    }
                    this.insertChip({ type: 'mention', kind: 'skill', id: sk.id, label: sk.name });
                }
            }
        });
    }

    private openModes(): void {
        const rt: Context['runtime'] = this.ctx.runtime;
        const runtimeState: RuntimeState = rt.getState();
        const t: Context['t'] = this.ctx.t;
        const mode: RuntimeInteractionMode = runtimeState.interactionMode || 'agent';
        const selected: string = runtimeState.selectedAgentId || null;
        const items: MenuItem[] = [{ section: t('mode.builtIn') }];
        const rows: RuntimeInteractionMode[] = ['agent', 'ask', 'plan'];
        const agents: CustomAgent[] = (this.ctx.view().customAgents || runtimeState.config.customAgents || []);
        const others: CustomAgent[] = [];
        for (const item2 of agents) {
            const key: string = (item2.name || '').trim().toLowerCase();
            if (key !== 'agent' && key !== 'ask' && key !== 'plan') {
                others.push(item2);
            }
        }
        for (const row of rows) {
            const item: CustomAgent = this.modeItem(row);
            items.push({
                id: item.id, label: item.name, description: item.description, lead: this.modeIcon(item, row === 'ask' ? 'question' : row),
                role: 'menuitemradio', checked: !selected && mode === row
            });
        }
        if (others.length) {
            items.push({ section: t('mode.custom') });
            for (const a of others) {
                const tools: string = (a.tools || []).join(', ');
                items.push({
                    id: 'agent:' + a.id, label: a.name, description: a.description || tools, lead: this.modeIcon(a, 'agent'),
                    role: 'menuitemradio', checked: selected === a.id
                });
            }
        }
        this.menu.open(this.modeBtn, {
            items: items, place: 'top', align: 'start', minWidth: 280, rtl: this.ctx.rtl(), label: t('mode.label'),
            onSelect: (it: MenuItem): void => {
                if (it.id.indexOf('agent:') === 0) {
                    rt.interaction.setAgent(it.id.slice(6));
                } else {
                    rt.interaction.setMode(it.id as RuntimeInteractionMode);
                }
            }
        });
    }

    private modeItem(mode: string): CustomAgent {
        const agents: CustomAgent[] = this.ctx.view().customAgents || this.ctx.runtime.getState().config.customAgents || [];
        const over: CustomAgent = agents.filter((a: CustomAgent): boolean => (a.name || '').trim().toLowerCase() === mode)[0];
        const icons: { [key: string]: string } = { agent: 'e-icons e-assist-agent-icon', ask: 'e-icons e-assist-circle-info', plan: 'e-icons e-assist-checklist' };
        return {
            id: mode,
            name: over && over.name ? over.name : this.ctx.t('mode.' + mode),
            iconCss: over && over.iconCss ? over.iconCss : icons[mode as string],
            description: over && over.description ? over.description : this.ctx.t('mode.' + mode + 'Desc'),
            instructions: over && over.instructions ? over.instructions : ''
        };
    }

    private selectedIcon(st: RuntimeState): CustomAgent {
        const agents: CustomAgent[] = this.ctx.view().customAgents || st.config.customAgents || [];
        if (st.selectedAgentId) {
            return agents.filter((a: CustomAgent): boolean => a.id === st.selectedAgentId)[0] || null;
        }
        return this.modeItem(st.interactionMode || 'agent');
    }

    private builtInIcon(st: RuntimeState): string {
        const mode: string = st.selectedAgentId ? 'agent' : (st.interactionMode || 'agent');
        return mode === 'ask' ? 'question' : mode === 'plan' ? 'plan' : 'agent';
    }

    private modeIcon(agent: CustomAgent, fallback: string): HTMLElement {
        const css: string = agent && agent.iconCss ? agent.iconCss.trim() : '';
        if (!css) {
            return icon(fallback || 'agent', 'sm');
        }
        const element: HTMLElement = h('span', css);
        element.classList.add('e-assist-icon');
        return element;
    }

    private modeLabel(st: RuntimeState): string {
        const t: Context['t'] = this.ctx.t;
        if (st.selectedAgentId) {
            const agents: CustomAgent[] = this.ctx.view().customAgents || st.config.customAgents || [];
            const found: CustomAgent = agents.filter((a: CustomAgent): boolean => a.id === st.selectedAgentId)[0];
            if (found) {
                return found.name;
            }
        }
        return t('mode.' + (st.interactionMode || 'agent'));
    }

    private openModels(): void {
        const rt: Context['runtime'] = this.ctx.runtime;
        const runtimeState: RuntimeState = rt.getState();
        const items: MenuItem[] = [{ section: this.ctx.t('model.label') }];
        for (const m of runtimeState.config.models || []) {
            // Reasoning models carry a tag (part of the item's accessible name).
            items.push({ id: m.id, label: m.name, description: m.description, role: 'menuitemradio', checked: m.id === runtimeState.model,
                end: m.reasoning ? h('span', 'e-assist-badge e-assist-model-tag', { 'data-size': 'xs' }, [this.ctx.t('model.reasoning')]) : null });
        }
        this.menu.open(this.modelBtn, {
            items: items, place: 'top', align: 'end', minWidth: 260, rtl: this.ctx.rtl(), label: this.ctx.t('model.label'),
            onSelect: (it: MenuItem): void => { rt.model.set(it.id); }
        });
    }

    /**
     * Appends a mention chip at the end of the input.
     *
     * @param {Segment} seg - Mention segment to append.
     * @returns {void}
     */
    public insertChip(seg: Segment): void {
        this.input.appendChip(seg);
        this.ctx.runtime.composer.setSegments(this.input.read());
        this.ctx.runtime.emit('mentionInserted', { kind: seg.kind, id: seg.id });
        this.layout();
    }

    // ---------------------------------------------------- mention popover

    private mentionCancelled(source: Object, event?: Event): boolean {
        return !!this.ctx.mentionSelect && this.ctx.mentionSelect(source, event);
    }

    private popItems(tr: MentionTrigger): PopItem[] {
        const runtimeState: RuntimeState = this.ctx.runtime.getState();
        const t: Context['t'] = this.ctx.t;
        const q: string = tr.query;
        // A query may contain spaces ("google dr"): it matches names that contain it.
        const hit: (...s: string[]) => boolean = (...s: string[]): boolean => !q || s.some((x: string): boolean => (x || '').toLowerCase().indexOf(q) > -1);
        const out: PopItem[] = [];
        if (tr.trigger === '@') {
            const cons: Connector[] = (runtimeState.config.connectors || []).filter((c: Connector): boolean => hit(c.id, c.name));
            if (cons.length) {
                out.push({ section: t('composer.connectors') } as PopItem);
                for (const child of cons) {
                    const connected: boolean = (child.status || 'connected') === 'connected';
                    const ok: boolean = child.enabled !== false && connected;
                    out.push({
                        kind: 'connector', id: child.id, label: child.name, connector: child, source: child, disabled: !ok,
                        desc: ok ? t('composer.connectorTools', { count: child.tools.length, transport: child.transport || '' }) :
                            t(connected ? 'composer.connectorOff' : 'composer.needsAuthentication')
                    });
                }
            }
            // Files uploaded recently, then the configured ones.
            const files: RecentFile[] = this.ctx.runtime.recentFiles().filter((f: RecentFile): boolean => hit(f.name));
            if (files.length) {
                out.push({ section: t('composer.recentFiles') } as PopItem);
                for (const flag of files) {
                    out.push({ kind: 'file', id: flag.id, label: flag.name, desc: formatSize(flag.size, this.ctx), icon: 'file' });
                }
            }
        } else {
            const skills: Skill[] = (runtimeState.config.skills || []).filter((s: Skill): boolean => hit(s.id, s.name));
            if (skills.length) {
                out.push({ section: t('composer.skills') } as PopItem);
                for (const state of skills) {
                    out.push({ kind: 'skill', id: state.id, label: state.name, desc: state.description || '', icon: 'assistant', source: state });
                }
            }
            const tools: ComposerTool[] = (runtimeState.config.composerTools || []).filter((x: ComposerTool): boolean => hit(x.id, x.name));
            if (tools.length) {
                out.push({ section: t('composer.tools') } as PopItem);
                for (const x of tools) {
                    out.push({ kind: 'tool', id: x.id, label: x.name, desc: x.description || '', icon: x.icon || 'tool', source: x });
                }
            }
        }
        return out;
    }

    private popAll: PopItem[] = [];

    private showPop(tr: MentionTrigger): void {
        this.trigger = tr;
        this.popAll = this.popItems(tr);
        const prevLen: number = this.popList.length;
        this.popList = this.popAll.filter((x: PopItem): boolean => !x.section && !x.disabled);
        if (!this.popList.length) {
            this.hidePop();
            return;
        }
        if (this.popEl.hidden || this.popIndex >= this.popList.length || prevLen !== this.popList.length) {
            this.popIndex = 0;
        }
        this.renderPop();
    }

    private renderPop(): void {
        clear(this.popEl);
        let index: number = -1;
        const tools: string[] = this.ctx.runtime.getState().composer.tools;
        let activeId: string = null;
        for (const it of this.popAll) {
            if (it.section) {
                this.popEl.appendChild(h('div', 'e-assist-menu-label', null, [it.section]));
                continue;
            }
            const itemIndex: number = it.disabled ? -1 : ++index;
            const id: string = this.popEl.id + '-' + (itemIndex > -1 ? itemIndex : 'x' + uid());
            const active: boolean = itemIndex === this.popIndex;
            if (active) {
                activeId = id;
            }
            this.popEl.appendChild(h('button', 'e-assist-menu-item', {
                type: 'button', role: 'option', id: id, 'aria-selected': String(active), 'data-active': active ? 'true' : null,
                'data-pi': itemIndex > -1 ? String(itemIndex) : null, disabled: !!it.disabled, tabindex: '-1'
            }, [
                it.connector ? glyph(it.connector) : h('span', 'e-assist-menu-icon', null, [icon(it.icon || 'file')]),
                h('span', 'e-assist-menu-text', null, [it.label, h('small', null, null, [it.desc])]),
                it.kind === 'tool' && tools.indexOf(it.id) > -1 ? h('span', 'e-assist-menu-end', null, [icon('check', 'sm')]) : null
            ]));
        }
        this.popEl.hidden = false;
        this.inputEl.setAttribute('aria-controls', this.popEl.id);
        this.inputEl.setAttribute('aria-expanded', 'true');
        if (activeId) {
            this.inputEl.setAttribute('aria-activedescendant', activeId);
            const element: HTMLElement = document.getElementById(activeId);
            if (element && element.scrollIntoView) {
                element.scrollIntoView({ block: 'nearest' });
            }
        }
    }

    private hidePop(): void {
        this.popEl.hidden = true;
        this.trigger = null;
        this.inputEl.removeAttribute('aria-activedescendant');
        this.inputEl.setAttribute('aria-expanded', 'false');
    }

    private pickPop(i: number, event?: Event): void {
        const it: PopItem = this.popList[i as number];
        const transport: MentionTrigger = this.trigger;
        if (!it || !transport) {
            return;
        }
        if (it.source && this.mentionCancelled(it.source, event)) {
            return;
        }
        if (it.kind === 'tool') {
            this.input.replaceTrigger(transport, null);
            this.ctx.runtime.composer.toggleTool(it.id, true);
        } else {
            this.input.replaceTrigger(transport, { type: 'mention', kind: it.kind, id: it.id, label: it.label });
            this.ctx.runtime.emit('mentionInserted', { kind: it.kind, id: it.id });
        }
        this.hidePop();
        this.ctx.runtime.composer.setSegments(this.input.read());
        this.layout();
    }

    // ----------------------------------------------------------- dictation

    /** Longest wait for the last result after Done (recognition normally ends sooner). */
    public static DICTATION_FINISH_MS: number = 1500;

    private startRec(): void {
        const speech: ViewOptions['speechToText'] = this.ctx.view().speechToText;
        if (speech && speech.disabled) {
            return;
        }
        const rt: Context['runtime'] = this.ctx.runtime;
        if (rt.isRunning() || this.rec) {
            return;
        }
        const Ctor: DictationRecognitionCtor = speechRecognition();
        if (!Ctor) {
            this.ctx.toast(this.ctx.t('toast.dictationUnsupported'), 'err');
            return;
        }
        const state: Dictation = { timer: 0, started: Date.now(), recognition: null, transcript: '', interim: '', finishing: false, error: '' };
        let recognition: DictationRecognition;
        try {
            recognition = new Ctor();
            const speech: ViewOptions['speechToText'] = this.ctx.view().speechToText;
            recognition.lang = this.ctx.view().dictationLang || 'en-US';
            recognition.interimResults = !speech || speech.allowInterimResults !== false;
            recognition.continuous = true;
            recognition.onresult = (e: { resultIndex?: number; results: { length: number; [i: number]: { isFinal?: boolean;
                [j: number]: { transcript: string } } } }): void => {
                let final: string = '';
                let interim: string = '';
                for (let index: number = 0; index < e.results.length; index++) {
                    const result: { isFinal?: boolean; [j: number]: { transcript: string } } = e.results[index as number];
                    // Browsers without isFinal report every result as final text.
                    if (result.isFinal === false) {
                        interim += result[0].transcript;
                    } else {
                        final += result[0].transcript;
                    }
                }
                state.transcript = final;
                state.interim = interim;
                if (this.rec === state) {
                    this.renderTranscript(state);
                    this.raiseSpeech('transcript', { event: e as unknown as Event, transcript: final + interim, interim: !final && !!interim });
                }
            };
            recognition.onerror = (ev: { error: string }): void => {
                const code: string = ev && ev.error || 'error';
                if (code === 'aborted' || this.rec !== state) {
                    return;
                }
                if (code === 'not-allowed' || code === 'service-not-allowed') {
                    this.ctx.toast(this.ctx.t('toast.micBlocked'), 'err');
                    this.ctx.runtime.emit('dictationError', { error: code });
                    this.raiseSpeech('error', { error: code, event: ev as unknown as Event });
                    this.stopRec(false);
                    return;
                }
                // Reported when recognition ends (onend follows every error).
                state.error = code;
                state.errorEvent = ev as unknown as Event;
            };
            recognition.onend = (): void => {
                if (this.rec === state) {
                    this.finishRec(state, true, !state.finishing);
                }
            };
            recognition.start();
        } catch (e) {
            this.ctx.toast(this.ctx.t('toast.dictationFailed'), 'err');
            this.ctx.runtime.emit('dictationError', { error: 'start' });
            this.raiseSpeech('error', { error: 'start', event: new Event('error') });
            return;
        }
        state.recognition = recognition;
        this.rec = state;
        this.element.setAttribute('data-recording', 'true');
        this.recBar.hidden = false;
        this.renderTranscript(state);
        state.timer = window.setInterval((): void => {
            const index2: number = Math.floor((Date.now() - state.started) / 1000);
            this.recTimer.textContent = Math.floor(index2 / 60) + ':' + ('0' + (index2 % 60)).slice(-2);
        }, 250);
        const done: HTMLElement = this.recBar.querySelector('[data-assist-action="rec-done"]');
        if (done) {
            done.focus();
        }
        rt.emit('dictationStart', {});
        this.applySpeechButton();
        this.applyCancelButton();
        this.raiseSpeech('start', { event: new Event('start'), interacted: true });
    }

    /**
     * Applies `speechToTextSettings` to the Dictate button: disabled, CSS class, icon, content, and tooltip.
     *
     * @returns {void}
     */
    private applySpeechButton(): void {
        const speech: ViewOptions['speechToText'] = this.ctx.view().speechToText;
        const buttonSettings: ViewOptions['speechToText']['buttonSettings'] = speech && speech.buttonSettings || {};
        const tooltipSettings: ViewOptions['speechToText']['tooltipSettings'] = speech && speech.tooltipSettings || {};
        const label: string = buttonSettings.content || this.ctx.t('composer.dictate');
        const tip: string = !speech || speech.showTooltip !== false ? (tooltipSettings.content || label) : '';
        this.micBtn.setAttribute('aria-label', label);
        this.applyTooltip(this.micBtn, tip, tooltipSettings.position);
        const mark: HTMLElement = this.micBtn.querySelector('.e-assist-icon') as HTMLElement;
        if (mark) {
            mark.className = 'e-assist-icon ' + (buttonSettings.iconCss || 'e-icons e-assist-microphone');
        }
        this.applySpeechText(this.micBtn, buttonSettings.content, buttonSettings.iconPosition);
        const cssClass: string = speech && speech.cssClass || '';
        this.micBtn.className = 'e-assist-icon-btn' + (cssClass ? ' ' + cssClass : '') +
            (buttonSettings.isPrimary ? ' e-primary' : '');
        if (speech && speech.disabled) {
            this.micBtn.setAttribute('disabled', '');
        } else {
            this.micBtn.removeAttribute('disabled');
        }
    }

    /**
     * Applies the stop state of `speechToTextSettings` to the Cancel dictation button shown while listening:
     * `stopContent`, `stopIconCss`, `iconPosition`, and the stop tooltip (`tooltipSettings.stopContent` / `position`).
     *
     * @returns {void}
     */
    private applyCancelButton(): void {
        const speech: ViewOptions['speechToText'] = this.ctx.view().speechToText;
        const buttonSettings: ViewOptions['speechToText']['buttonSettings'] = speech && speech.buttonSettings || {};
        const tooltipSettings: ViewOptions['speechToText']['tooltipSettings'] = speech && speech.tooltipSettings || {};
        const label: string = buttonSettings.stopContent || this.ctx.t('composer.cancelDictation');
        const tip: string = !speech || speech.showTooltip !== false ? (tooltipSettings.stopContent || label) : '';
        this.recCancelBtn.setAttribute('aria-label', label);
        this.applyTooltip(this.recCancelBtn, tip, tooltipSettings.position);
        const mark: HTMLElement = this.recCancelBtn.querySelector('.e-assist-icon') as HTMLElement;
        if (mark) {
            mark.className = 'e-assist-icon ' + (buttonSettings.stopIconCss || 'e-icons e-assist-close');
        }
        this.applySpeechText(this.recCancelBtn, buttonSettings.stopContent, buttonSettings.iconPosition);
    }

    /**
     * Sets or clears a button's tooltip; `position` (an EJ2 tooltip position, or `top`) is applied when given.
     *
     * @param {HTMLElement} button - Button.
     * @param {string} tip - Tooltip text; empty hides the tooltip.
     * @param {string} position - Tooltip position.
     * @returns {void}
     */
    private applyTooltip(button: HTMLElement, tip: string, position: string): void {
        if (!tip) {
            button.removeAttribute('data-assist-tip');
            return;
        }
        button.setAttribute('data-assist-tip', tip);
        if (position) {
            button.setAttribute('data-assist-tip-pos', position);
        }
    }

    /**
     * Shows visible text beside a button's icon, placed by `iconPosition` (`Left` default, `Right`).
     *
     * @param {HTMLElement} button - Button.
     * @param {string} text - Visible text; empty removes it.
     * @param {string} iconPosition - Icon position.
     * @returns {void}
     */
    private applySpeechText(button: HTMLElement, text: string, iconPosition: string): void {
        const old: HTMLElement = button.querySelector('.e-assist-speech-content') as HTMLElement;
        if (old) {
            old.parentNode.removeChild(old);
        }
        if (!text) {
            return;
        }
        const node: HTMLElement = h('span', 'e-assist-speech-content', null, [text]);
        const mark: HTMLElement = button.querySelector('.e-assist-icon') as HTMLElement;
        if (!mark) {
            button.appendChild(node);
        } else if (iconPosition === 'Right') {
            button.insertBefore(node, mark);
        } else {
            button.insertBefore(node, mark.nextSibling);
        }
    }

    /**
     * Raises a `speechToTextSettings` event and stores the transcript and listening state.
     *
     * @param {'start' | 'stop' | 'transcript' | 'error'} kind - Event.
     * @param {SpeechEventData} data - Event data: the native event, heard text, interim flag, error code, and whether the user acted.
     * @returns {void}
     */
    private raiseSpeech(kind: 'start' | 'stop' | 'transcript' | 'error', data: SpeechEventData = {}): void {
        const owner: { speechToTextSettings?: { transcript?: string; listeningState?: string;
            onStart?: Function; onStop?: Function; transcriptChanged?: Function; onError?: Function } } =
            this.ctx.owner as { speechToTextSettings?: { transcript?: string; listeningState?: string;
                onStart?: Function; onStop?: Function; transcriptChanged?: Function; onError?: Function } };
        const settings: { transcript?: string; listeningState?: string;
            onStart?: Function; onStop?: Function; transcriptChanged?: Function; onError?: Function } =
            owner && owner.speechToTextSettings;
        if (!settings) {
            return;
        }
        // Writing these state values must not notify the owner: a notified change rebuilds the view and ends dictation.
        const quietly: (write: () => void) => void = (write: () => void): void => {
            const root: { isProtectedOnChange?: boolean } = owner as unknown as { isProtectedOnChange?: boolean };
            const before: boolean = root.isProtectedOnChange;
            root.isProtectedOnChange = true;
            write();
            root.isProtectedOnChange = before;
        };
        if (kind === 'start') {
            quietly((): void => { settings.listeningState = 'Listening'; });
            if (settings.onStart) {
                settings.onStart.call(owner, { cancel: false, event: data.event, listeningState: 'Listening', isInteracted: !!data.interacted });
            }
        } else if (kind === 'stop') {
            quietly((): void => { settings.listeningState = 'Inactive'; });
            if (settings.onStop) {
                settings.onStop.call(owner, { event: data.event, listeningState: 'Inactive', isInteracted: !!data.interacted });
            }
        } else if (kind === 'transcript') {
            quietly((): void => { settings.transcript = data.transcript || ''; });
            if (settings.transcriptChanged) {
                settings.transcriptChanged.call(owner, { event: data.event, transcript: data.transcript || '', isInterimResult: !!data.interim });
            }
        } else if (settings.onError) {
            const code: string = data.error || 'error';
            settings.onError.call(owner, { event: data.event, error: code, errorMessage: SPEECH_ERROR_MESSAGES[code as string] || 'An unknown error occurred.' });
        }
    }

    /**
     * Shows what was heard so far in the recording bar: final text, then the interim text in a muted style.
     *
     * @param {Dictation} state - Session.
     * @returns {void}
     */
    private renderTranscript(state: Dictation): void {
        const final: string = state.transcript.trim();
        const interim: string = state.interim.trim();
        this.recText.hidden = !final && !interim && !state.finishing;
        this.recBar.setAttribute('data-heard', final || interim ? 'true' : 'false');
        setChildren(this.recText, state.finishing && !final && !interim ? [this.ctx.t('composer.transcribing')] : [
            final ? h('span', null, null, [final + (interim ? ' ' : '')]) : null,
            interim ? h('span', 'e-assist-composer-rec-interim', null, [interim]) : null
        ]);
    }

    /**
     * Ends dictation: Cancel (`insert` false) discards the text at once; Done stops recognition and inserts the text when
     * the last result has arrived (recognition ends).
     *
     * @param {boolean} insert - Insert the transcript.
     * @returns {void}
     */
    private stopRec(insert: boolean): void {
        const runtimeState: Dictation = this.rec;
        if (!runtimeState) {
            return;
        }
        if (!insert) {
            if (runtimeState.recognition) {
                try {
                    runtimeState.recognition.abort();
                } catch (e) { /* already stopped */ }
            }
            this.finishRec(runtimeState, false, false);
            return;
        }
        if (runtimeState.finishing) {
            return;
        }
        runtimeState.finishing = true;
        this.recBar.setAttribute('aria-busy', 'true');
        this.renderTranscript(runtimeState);
        clearInterval(runtimeState.timer);
        try {
            runtimeState.recognition.stop();
        } catch (e) {
            this.finishRec(runtimeState, true, false);
            return;
        }
        if (this.rec !== runtimeState) {
            // Recognition ended at once.
            return;
        }
        // Recognition reports its last result and then ends; a browser that never ends it still gets the text inserted.
        runtimeState.timer = window.setTimeout((): void => {
            if (this.rec === runtimeState) {
                this.finishRec(runtimeState, true, false);
            }
        }, ComposerView.DICTATION_FINISH_MS);
    }

    /**
     * Closes the recording bar and inserts the transcript.
     *
     * @param {Dictation} st - Session.
     * @param {boolean} insert - Insert what was heard.
     * @param {boolean} ended - Recognition ended on its own (silence, error, network) instead of Done.
     * @returns {void}
     */
    private finishRec(st: Dictation, insert: boolean, ended: boolean): void {
        if (this.rec !== st) {
            return;
        }
        clearInterval(st.timer);
        clearTimeout(st.timer);
        this.rec = null;
        this.element.removeAttribute('data-recording');
        this.recBar.hidden = true;
        this.recBar.removeAttribute('aria-busy');
        this.recBar.removeAttribute('data-heard');
        this.recTimer.textContent = '0:00';
        setChildren(this.recText, []);
        this.recText.hidden = true;
        this.input.focus(true);
        // What was heard; it is inserted only when the dictation is accepted (a cancel reports its length).
        const heard: string = (st.transcript + ' ' + st.interim).replace(/\s+/g, ' ').trim();
        const text: string = insert ? heard : '';
        if (text) {
            this.input.insertText((this.input.isEmpty() ? '' : ' ') + text);
            this.ctx.runtime.composer.setSegments(this.input.read());
            this.layout();
        }
        if (ended) {
            const keys: { [code: string]: string } = {
                'no-speech': 'toast.dictationNoSpeech', 'audio-capture': 'toast.micUnavailable', 'network': 'toast.dictationNetwork',
                'language-not-supported': 'toast.dictationLanguage', 'bad-grammar': 'toast.dictationFailed'
            };
            if (st.error) {
                this.ctx.toast(this.ctx.t(keys[st.error] || 'toast.dictationFailed'), 'err');
                this.ctx.runtime.emit('dictationError', { error: st.error });
                this.raiseSpeech('error', { error: st.error, event: st.errorEvent || new Event('error') });
            } else {
                this.ctx.announce(this.ctx.t('composer.dictationEnded'));
            }
            this.ctx.runtime.emit('dictationEnded', { chars: text.length, error: st.error || '' });
        }
        this.ctx.runtime.emit(insert ? 'dictationInserted' : 'dictationCancelled', { chars: heard.length });
        if (!this.disposed) {
            this.applySpeechButton();
        }
        this.raiseSpeech('stop', { event: new Event('stop'), interacted: !ended });
    }

    /**
     * Inserts text at the caret (dictation providers, host).
     *
     * @param {string} text - Text to insert.
     * @returns {void}
     */
    /**
     * Replaces the composer contents (prompt restored by rewind).
     *
     * @param {string} text - New contents.
     * @returns {void}
     */
    public setValue(text: string): void {
        this.input.write([{ type: 'text', text: text }], true);
        this.ctx.runtime.composer.setSegments(this.input.read());
        this.layout();
    }

    /**
     * Current composer text.
     *
     * @returns {string} Text.
     */
    public getValue(): string {
        return this.input.read().map((s: Segment): string => s.type === 'text' ? s.text : '').join('');
    }

    public insertText(text: string): void {
        this.input.focus(true);
        this.input.insertText(text);
        this.ctx.runtime.composer.setSegments(this.input.read());
        this.layout();
    }

    // -------------------------------------------------------------- layout

    /**
     * True when `footerToolbarSettings.toolbarPosition` is Inline (one row until content or a narrow width needs two).
     *
     * @returns {boolean} Single footer.
     */
    private isSingleFooter(): boolean {
        return this.ctx.view().toolbarPosition === 'Inline';
    }

    /**
     * Layout the form is created with, before the first measure.
     *
     * @returns {string} `single` or `expanded`.
     */
    private initialLayout(): string {
        return this.isSingleFooter() ? 'single' : 'expanded';
    }

    /**
     * Single-line or expanded layout (§5.4). Expanded is the default (`toolbarPosition` Bottom).
     * Single starts on one row and expands for attachedFiles, a quote, tools, a queue, a narrow width,
     * a line break or text that does not fit one line.
     *
     * @returns {void}
     */
    public layout(): void {
        const child: ComposerState = this.ctx.runtime.getState().composer;
        const element2: HTMLElement = this.element;
        const was: string = element2.getAttribute('data-layout');
        let mode: string;
        if (!this.isSingleFooter()) {
            mode = 'expanded';
        } else if (child.attachedFiles.length || child.quote || child.tools.length || !this.queueEl.hidden) {
            mode = 'expanded';
        } else if (this.width && this.width < ComposerView.STACK_WIDTH) {
            // Narrow composer (phones, side panels): text gets the whole first row, the controls the row below.
            mode = 'expanded';
        } else if (this.input.isEmpty()) {
            mode = 'single';
        } else if (this.input.hasLineBreak()) {
            mode = 'expanded';
        } else {
            element2.setAttribute('data-layout', 'single');
            mode = this.input.fitsOneLine() ? 'single' : 'expanded';
        }
        element2.setAttribute('data-layout', mode);
        if (was !== mode) {
            this.ctx.runtime.emit('composerLayout', { mode: mode });
        }
    }

    // --------------------------------------------------------------- state

    /**
     * Updates sub-parts from runtime state (cheap; compares by reference).
     *
     * @param {RuntimeState} state - Runtime state.
     * @param {boolean} force - Rebuild chips even when the attachment list identity is unchanged.
     * @returns {void}
     */
    public update(state: RuntimeState, force?: boolean): void {
        this.syncFromRuntime(!!force, state);
    }

    private syncFromRuntime(force: boolean, state?: RuntimeState): void {
        let runtimeState: RuntimeState = state || this.ctx.runtime.getState();
        const owner: string = this.ownerThread ? this.ownerThread() : '';
        const c: ComposerState = owner ? this.ctx.runtime.paneState(owner).composer : runtimeState.composer;
        const t: Context['t'] = this.ctx.t;
        // Send turns into Stop only for a response of this conversation. A background response still locks the model.
        const here: boolean = this.ctx.runtime.isRunning(owner || runtimeState.activeThreadId);
        const running: boolean = here || this.ctx.runtime.isRunning();
        // Model picker: shown when there are models to pick from; locked while a response runs.
        const model: ModelInfo = this.ctx.runtime.currentModel();
        this.modelName.textContent = model ? model.name : '';
        // The name includes the visible model name (WCAG 2.5.3 Label in Name).
        this.modelBtn.setAttribute('aria-label', model ? t('model.ariaLabel', { model: model.name }) : t('model.label'));
        this.modelBtn.hidden = !(runtimeState.config.models || []).length;
        this.applySpeechButton();
        this.modeBtn.hidden = !this.ctx.view().enableAgentMode;
        if (!this.modeBtn.hidden) {
            this.modeBtn.removeAttribute('hidden');
        }
        if (running) {
            this.modelBtn.setAttribute('disabled', '');
        } else {
            this.modelBtn.removeAttribute('disabled');
        }
        this.plusBtn.hidden = !(this.ctx.view().enableAttachments || (runtimeState.config.composerTools || []).length ||
            (runtimeState.config.skills || []).length || (runtimeState.config.connectors || []).length);
        // The file picker offers the allowed types only.
        const accept: string = acceptValue(this.ctx.runtime.attachmentLimits().allowed);
        if (accept) {
            this.fileInput.setAttribute('accept', accept);
        } else {
            this.fileInput.removeAttribute('accept');
        }
        const L: LastState = this.last;
        if (runtimeState.interactionMode !== 'ask' && runtimeState.interactionMode !== 'plan' && runtimeState.interactionMode !== 'agent' && L.mode) {
            runtimeState = Object.assign({}, runtimeState, { interactionMode: L.mode, selectedAgentId: L.agent });
        }
        const budget: BudgetCheck = this.ctx.runtime.budgetStatus();
        const budgetSig: string = budget ? budget.level + budget.kind : '';
        const steerSig: boolean = this.ctx.runtime.canSteer();
        if (force || L.queue !== runtimeState.queue || L.thread !== runtimeState.activeThreadId || L.run !== running ||
            L.steer !== steerSig) {
            this.renderQueue(runtimeState);
        }
        if (force || L.composer !== c || L.run !== running || L.here !== here || L.online !== runtimeState.online ||
            L.limit !== runtimeState.limit ||
            L.model !== runtimeState.model || L.mode !== runtimeState.interactionMode || L.agent !== runtimeState.selectedAgentId ||
            L.budget !== budgetSig || L.queue !== runtimeState.queue) {
            const label: string = this.modeLabel(runtimeState);
            this.modeName.textContent = label;
            this.modeBtn.replaceChild(
                this.modeIcon(this.selectedIcon(runtimeState), this.builtInIcon(runtimeState)), this.modeBtn.firstChild);
            this.modeBtn.setAttribute('aria-label', t('mode.ariaLabel', { mode: label }));
            if (force || !L.composer || L.composer.attachedFiles !== c.attachedFiles) {
                this.attsEl.hidden = !c.attachedFiles.length;
                setChildren(this.attsEl, c.attachedFiles.map((a: typeof c.attachedFiles[0]): HTMLElement => attachment(this.ctx, a, true)));
            }
            if (force || !L.composer || L.composer.quote !== c.quote) {
                this.quoteEl.hidden = !c.quote;
                setChildren(this.quoteEl, c.quote ? [h('span', 'e-assist-composer-quote-icon', null, [icon('quote', 'sm')]),
                    c.quoteSource ? h('button', 'e-assist-composer-quote-text', { type: 'button', 'data-assist-action': 'goto-quote', title: t('message.goToQuote') },
                                      [c.quote]) : h('span', 'e-assist-composer-quote-text', null, [c.quote]),
                    iconButton('close', t('composer.removeQuote'), { 'data-assist-action': 'unquote', 'data-size': 'sm' }, 'e-assist-icon-sm')] : []);
            }
            if (force || !L.composer || L.composer.tools !== c.tools) {
                // Ids that are not configured composer tools are not shown.
                const defs: ComposerTool[] = runtimeState.config.composerTools || [];
                setChildren(this.pillsEl, normalizeTools(c.tools, runtimeState.config).map((id: string): HTMLElement => {
                    const tool: ComposerTool = defs.filter((x: ComposerTool): boolean => x.id === id)[0] || { id: id, name: id };
                    return h('span', 'e-assist-tool-pill', null, [icon(tool.icon || 'tool', 'sm'), tool.name,
                        h('button', null, { type: 'button', 'data-assist-action': 'unpill', 'data-id': id, 'aria-label': t('composer.turnOffTool', { tool: tool.name }) },
                          [icon('close', 'sm')])]);
                }));
            }
            this.renderBanners(runtimeState);
            this.renderSend(runtimeState);
            this.element.setAttribute('data-running', here ? 'true' : 'false');
            this.layout();
        }
        this.last = { composer: c, run: running, here: here, online: runtimeState.online, limit: runtimeState.limit,
            model: runtimeState.model, queue: runtimeState.queue, thread: runtimeState.activeThreadId, budget: budgetSig,
            steer: steerSig, mode: runtimeState.interactionMode, agent: runtimeState.selectedAgentId };
        this.renderContext();
    }

    private renderSend(st: RuntimeState): void {
        const owner: string = this.ownerThread ? this.ownerThread() : undefined;
        const here: boolean = this.ctx.runtime.isRunning(owner || st.activeThreadId);
        const running: boolean = here || this.ctx.runtime.isRunning();
        const button: HTMLButtonElement = this.sendBtn;
        button.setAttribute('data-state', here ? 'stop' : 'send');
        // A response of another conversation: Send stays (disabled unless the message can be queued) and says why.
        const elsewhere: boolean = running && !here;
        const label: string = !here && this.sendItem && this.sendItem.tooltip ? this.sendItem.tooltip :
            this.ctx.t(here ? 'composer.stop' : 'composer.send');
        button.setAttribute('aria-label', label);
        // The tooltip shows only while the button is enabled; a disabled Send has none.
        if (elsewhere) {
            button.setAttribute('data-assist-tip', this.ctx.t('composer.busyElsewhere'));
        } else if (here || this.ctx.runtime.composer.canSend(owner)) {
            button.setAttribute('data-assist-tip', label);
        } else {
            button.removeAttribute('data-assist-tip');
        }
        clear(button);
        button.appendChild(icon(here ? 'stop' : 'arrow-up'));
        button.disabled = here ? false : elsewhere ? !this.ctx.runtime.composer.canQueue(owner) : !this.ctx.runtime.composer.canSend(owner);
        // Clear only while the property is on and the prompt has text.
        const text: string = segmentsText(st.composer.segments, true);
        this.clearBtn.hidden = !this.ctx.view().showClearButton || !text.trim();
        // While a response runs here, a typed message can be queued next to the stop button.
        this.queueBtn.hidden = !here || !this.ctx.runtime.composer.canQueue(owner);
        // A running response locks the microphone. A configured speechToTextSettings.disabled stays set when idle.
        const speechDisabled: boolean = !!(this.ctx.view().speechToText && this.ctx.view().speechToText.disabled);
        if (running || speechDisabled) {
            this.micBtn.setAttribute('disabled', '');
        } else {
            this.micBtn.removeAttribute('disabled');
        }
        // Too long to send: the input is marked invalid and a banner gives the limit.
        const tooLong: boolean = this.tooLong(st) > 0;
        if (tooLong) {
            this.inputEl.setAttribute('aria-invalid', 'true');
        } else {
            this.inputEl.removeAttribute('aria-invalid');
        }
    }

    /**
     * Characters of the prompt input when it is over the limit (0 when it fits).
     *
     * @param {RuntimeState} st - State.
     * @returns {number} Length over the limit, or 0.
     */
    private tooLong(st: RuntimeState): number {
        const index: number = segmentsText(st.composer.segments).length;
        return index > this.ctx.runtime.promptMaxChars() ? index : 0;
    }

    private renderBanners(st: RuntimeState): void {
        const t: Context['t'] = this.ctx.t;
        const out: HTMLElement[] = [];
        if (!st.online) {
            out.push(h('div', 'e-assist-composer-banner', { 'data-variant': 'offline', role: 'status' }, [icon('offline', 'sm'), h('span', null, null, [t('banner.offline')])]));
        }
        if (this.ctx.runtime.isLimited()) {
            const runtimeState2: RuntimeState['limit'] = st.limit;
            const at: number = Date.parse(runtimeState2.resetsAt);
            const fb: string = runtimeState2.fallbackModel || st.config.fallbackModel;
            const name: string = this.ctx.runtime.modelInfo(runtimeState2.model).name;
            // Without a known reset time the banner says so and offers Try again.
            out.push(h('div', 'e-assist-composer-banner', { 'data-variant': 'limit', role: 'status' }, [icon('alert', 'sm'),
                h('span', null, null, [isNaN(at) ? t('banner.limitUnknown', { model: name }) : t('banner.limit', { model: name, time: shortTime(at, this.ctx.locale) })]),
                fb ? button(t('banner.useModel', { model: this.ctx.runtime.modelInfo(fb).name }), 'outline', 'xs', null, { 'data-assist-action': 'use-model', 'data-model': fb }) : null,
                isNaN(at) ? button(t('banner.tryAgain'), 'outline', 'xs', null, { 'data-assist-action': 'limit-retry' }) : null]));
        }
        const budget: BudgetCheck = this.ctx.runtime.budgetStatus();
        if (budget && budget.level !== 'ok') {
            const b: BudgetOptions = st.config.budget || {};
            const fmt: (v: number) => string = (v: number): string => budget.kind === 'cost' ? formatAgentCost(v, b.currency, this.ctx) :
                t('budget.tokens', { value: formatTokens(v, this.ctx) });
            out.push(h('div', 'e-assist-composer-banner', { 'data-variant': budget.level === 'exceeded' ? 'limit' : 'budget', role: 'status' }, [icon('alert', 'sm'),
                h('span', null, null, [t(budget.level === 'exceeded' ? 'banner.budgetExceeded' : 'banner.budgetWarn', {
                    used: budget.kind === 'cost' ? formatAgentCost(budget.used, b.currency, this.ctx) : formatTokens(budget.used, this.ctx), limit: fmt(budget.limit)
                })])]));
        }
        const long: number = this.tooLong(st);
        if (long) {
            out.push(h('div', 'e-assist-composer-banner', { 'data-variant': 'limit', role: 'status' }, [icon('alert', 'sm'),
                h('span', null, null, [t('banner.tooLong', { count: long, max: this.ctx.runtime.promptMaxChars() })])]));
        }
        const kinds: (list: SensitiveHit[]) => string = (list: SensitiveHit[]): string =>
            listFormat(list.map((x: SensitiveHit): string => t('sensitive.' + x.id)), this.ctx.locale, t('list.and'));
        const hits: SensitiveHit[] = st.composer.sensitive;
        if (hits.length) {
            out.push(h('div', 'e-assist-composer-banner', { 'data-variant': 'sensitive', role: 'alert' }, [icon('lock', 'sm'),
                h('span', null, null, [t(this.ctx.view().redactSensitiveData ? 'banner.sensitive' : 'banner.sensitiveBlocked', { types: kinds(hits) })]),
                button(t('banner.redactNow'), 'outline', 'xs', null, { 'data-assist-action': 'redact' })]));
        }
        // Files whose text holds sensitive data are held back (a file cannot be redacted after the fact in block mode).
        for (const a of st.composer.attachedFiles) {
            if (a.sensitive && a.sensitive.length) {
                out.push(h('div', 'e-assist-composer-banner', { 'data-variant': 'sensitive', role: 'alert' }, [icon('lock', 'sm'),
                    h('span', null, null, [t('banner.sensitiveFile', { name: a.name, types: kinds(a.sensitive) })]),
                    button(t('composer.removeFile', { name: a.name }), 'outline', 'xs', null, { 'data-assist-action': 'remove-attachment', 'data-id': a.localId })]));
            }
        }
        const sig: string = out.map((x: HTMLElement): string => x.textContent).join('|');
        if ((this.banners as HTMLElement & { _sig?: string })._sig !== sig) {
            (this.banners as HTMLElement & { _sig?: string })._sig = sig;
            this.placeBanners(out);
        }
    }

    /**
     * Shows the banners, keeping the elements of banners that did not change: a banner is a live region, and inserting
     * it again would announce it again.
     *
     * @param {HTMLElement[]} out - Banners in display order.
     * @returns {void}
     */
    private placeBanners(out: HTMLElement[]): void {
        const existing: HTMLElement[] = Array.prototype.slice.call(this.banners.children);
        const keep: HTMLElement[] = out.map((el: HTMLElement): HTMLElement => {
            const same: HTMLElement[] = existing.filter((x: HTMLElement): boolean => x.outerHTML === el.outerHTML);
            if (same.length) {
                existing.splice(existing.indexOf(same[0]), 1);
                return same[0];
            }
            return el;
        });
        for (const x of existing) {
            this.banners.removeChild(x);
        }
        let ref: Node = this.banners.firstChild;
        for (const element of keep) {
            if (element === ref) {
                ref = ref.nextSibling;
            } else {
                this.banners.insertBefore(element, ref);
            }
        }
    }

    /**
     * Current context usage (AV-CMP-05).
     *
     * @returns {ContextUsage} Context usage of the active path plus the draft (text, quote and attachedFiles).
     */
    public usage(): ContextUsage {
        const rt: Context['runtime'] = this.ctx.runtime;
        const c: ComposerState = rt.getState().composer;
        const text: string = (this.inputEl.textContent || '');
        const forced: ContextUsage = (this.ctx.root as HTMLElement & {
            assistContextOverride?: ContextUsage
        }).assistContextOverride;
        return forced || contextUsage(rt.path(), { text: text, quote: c.quote || '', attachedFiles: c.attachedFiles.filter((a: { status: string }): boolean =>
            a.status !== 'error').length }, rt.currentModel(), this.ctx.view().contextWindow);
    }

    private renderContext(): void {
        const show: boolean = this.ctx.view().showContextUsage;
        this.ctxBtn.hidden = !show;
        if (!show) {
            return;
        }
        const u: ContextUsage = this.usage();
        const sig: string = u.used + '/' + u.max + '/' + u.level + '/' + !!u.estimated;
        if ((this.ctxBtn as HTMLElement & { _sig?: string })._sig === sig) {
            return;
        }
        (this.ctxBtn as HTMLElement & { _sig?: string })._sig = sig;
        this.ctxBtn.setAttribute('data-level', u.level);
        this.ctxBtn.style.setProperty('--e-assist-context-percent', Math.min(100, Math.max(u.used ? 2 : 0, u.percent)).toFixed(1) + '%');
        // Estimated counts start with "≈".
        const args: { [key: string]: string | number } = {
            used: formatTokens(u.used, this.ctx), max: formatTokens(u.max, this.ctx), percent: Math.round(u.percent)
        };
        setChildren(this.ctxBtn, [h('span', 'e-assist-context-ring', { 'aria-hidden': 'true' }),
            h('span', 'e-assist-context-label', null, [this.ctx.t(u.estimated ? 'context.labelEstimated' : 'context.label', args)])]);
        this.ctxBtn.setAttribute('aria-label', this.ctx.t(u.estimated ? 'context.ariaLabelEstimated' : 'context.ariaLabel', args));
    }

    /**
     * Recomputes the context label (after typing).
     *
     * @returns {void}
     */
    public refreshContext(): void {
        this.renderContext();
    }

    public destroy(): void {
        this.disposed = true;
        if (this.rec) {
            this.stopRec(false);
        }
        if (this.voice) {
            this.voice.dispose();
            this.voice = null;
        }
        for (const userNode of this.unsubs) {
            userNode();
        }
        for (const tb of this.toolbars) {
            tb.destroy();
        }
        this.toolbars = [];
        if (this.ro) {
            this.ro.disconnect();
        }
    }
}
