/**
 * Live voice conversation (voice mode): listens, sends the prompt after a pause, reads the answer aloud sentence by sentence
 * while it streams, then listens again. Speech goes through a `VoiceAdapter`; the default uses the browser's Web Speech API
 * (SpeechRecognition + speechSynthesis). A realtime speech service can be plugged in with a custom adapter.
 */
import { Runtime } from '../core/runtime';
import { RuntimeState, MessageNode } from '../core/types';
import { messageText } from '../core/thread';

export type VoiceState = 'idle' | 'listening' | 'thinking' | 'speaking' | 'muted';

/** Callbacks of `VoiceAdapter.listen`. */
export interface VoiceListenHandlers {
    /** Text recognized so far in the current utterance (interim results included). */
    onPartial: (text: string) => void;
    /** Recognition stopped by itself (the session restarts it while listening). */
    onEnd: () => void;
    /** `not-allowed` (microphone blocked), `unsupported` or another recognizer error code. */
    onError: (code: string) => void;
}

/** Speech input and output used by voice mode. */
export interface VoiceAdapter {
    /** True when the browser or service supports both recognition and synthesis. */
    supported(): boolean;
    listen(handlers: VoiceListenHandlers): void;
    stopListening(): void;
    /** Speaks text; `onEnd` runs when it finished or was cancelled. */
    speak(text: string, onEnd: () => void): void;
    stopSpeaking(): void;
    dispose?(): void;
}

/**
 * Language for recognition and synthesis. An explicit BCP 47 tag wins. Otherwise the browser language
 * (`navigator.language`, then `navigator.languages`) so Tamil, English, or any other spoken language is used.
 * `en-US` is only the last fallback when the browser reports no language.
 *
 * @param {string} explicit - Page-configured language, if any.
 * @returns {string} BCP 47 tag.
 */
export function speechLang(explicit?: string): string {
    if (explicit) {
        return explicit;
    }
    const nav: Navigator = typeof navigator !== 'undefined' ? navigator : null;
    if (nav) {
        if (nav.language) {
            return nav.language;
        }
        if (nav.languages && nav.languages.length && nav.languages[0]) {
            return nav.languages[0];
        }
    }
    return 'en-US';
}

/** Options of the Web Speech adapter and of the session. */
export interface VoiceOptions {
    /** Recognition and speech language. Empty uses the browser language (`speechLang`). */
    lang?: string;
    /** Speech rate (0.1–10). Default 1. */
    rate?: number;
    /** Speech pitch (0–2). Default 1. */
    pitch?: number;
    /** Name of a `speechSynthesis` voice. */
    voiceName?: string;
    /** Pause, in milliseconds, after which the utterance is sent. Default 1200. */
    silenceTimeout?: number;
    /** Speaking while the assistant talks interrupts it (needs headphones to avoid echo). Default false. */
    bargeIn?: boolean;
    /** Custom speech adapter (for example a realtime speech service). */
    adapter?: VoiceAdapter;
}

type Recognition = {
    lang: string; interimResults: boolean; continuous: boolean; start: () => void; stop: () => void; abort: () => void;
    onresult: (e: {
        resultIndex: number; results: { length: number; [i: number]: { isFinal: boolean; [j: number]: { transcript: string } } }
    }) => void;
    onerror: (e: { error: string }) => void;
    onend: () => void;
};

/**
 * Voice adapter on the Web Speech API.
 */
export class WebSpeechVoice implements VoiceAdapter {
    private o: VoiceOptions;
    private recognition: Recognition = null;
    private utterances: number = 0;

    constructor(options?: VoiceOptions) {
        this.o = options || {};
    }

    private ctor(): new () => Recognition {
        const width: { SpeechRecognition?: new () => Recognition; webkitSpeechRecognition?: new () => Recognition } =
            typeof window !== 'undefined' ? window as unknown as { SpeechRecognition?: new () => Recognition; webkitSpeechRecognition?: new () => Recognition } : {};
        return width.SpeechRecognition || width.webkitSpeechRecognition || null;
    }

    public supported(): boolean {
        return !!this.ctor() && typeof window !== 'undefined' && !!window.speechSynthesis;
    }

    public listen(handlers: VoiceListenHandlers): void {
        const Ctor: new () => Recognition = this.ctor();
        if (!Ctor) {
            handlers.onError('unsupported');
            return;
        }
        this.stopListening();
        const result: Recognition = new Ctor();
        result.lang = speechLang(this.o.lang);
        result.interimResults = true;
        result.continuous = true;
        result.onresult = (e: { results: { length: number; [i: number]: { [j: number]: { transcript: string } } } }): void => {
            let text: string = '';
            for (let index: number = 0; index < e.results.length; index++) {
                text += e.results[index as number][0].transcript;
            }
            handlers.onPartial(text);
        };
        result.onerror = (ev: { error: string }): void => {
            if (ev.error !== 'no-speech' && ev.error !== 'aborted') {
                handlers.onError(ev.error === 'service-not-allowed' ? 'not-allowed' : ev.error);
            }
        };
        result.onend = (): void => {
            if (this.recognition === result) {
                this.recognition = null;
                handlers.onEnd();
            }
        };
        this.recognition = result;
        try {
            result.start();
        } catch (e) {
            this.recognition = null;
            handlers.onError('start');
        }
    }

    public stopListening(): void {
        const result2: Recognition = this.recognition;
        this.recognition = null;
        if (result2) {
            try {
                result2.abort();
            } catch (e) { /* already stopped */ }
        }
    }

    public speak(text: string, onEnd: () => void): void {
        const ss: SpeechSynthesis = window.speechSynthesis;
        const userNode: SpeechSynthesisUtterance = new SpeechSynthesisUtterance(text);
        userNode.lang = speechLang(this.o.lang);
        userNode.rate = this.o.rate || 1;
        userNode.pitch = this.o.pitch === undefined ? 1 : this.o.pitch;
        if (this.o.voiceName) {
            const value: SpeechSynthesisVoice = ss.getVoices().filter((x: SpeechSynthesisVoice): boolean => x.name === this.o.voiceName)[0];
            if (value) {
                userNode.voice = value;
            }
        }
        const id: number = ++this.utterances;
        let done: boolean = false;
        const end: () => void = (): void => {
            if (!done) {
                done = true;
                onEnd();
            }
        };
        userNode.onend = end;
        userNode.onerror = end;
        ss.speak(userNode);
        // Some engines never fire `end` for empty or very short text.
        setTimeout((): void => {
            if (!done && id === this.utterances && !ss.speaking && !ss.pending) {
                end();
            }
        }, 1500 + text.length * 120);
    }

    public stopSpeaking(): void {
        if (typeof window !== 'undefined' && window.speechSynthesis) {
            window.speechSynthesis.cancel();
        }
    }

    public dispose(): void {
        this.stopListening();
        this.stopSpeaking();
    }
}

/**
 * Speakable text of an answer: code blocks, equations, citation marks and Markdown symbols removed.
 * While the answer streams, an unfinished code block and a trailing partial citation are cut off.
 *
 * @param {string} md - Markdown so far.
 * @returns {string} Plain text.
 */
export function speakable(md: string): string {
    let s: string = (md || '').replace(/```[\s\S]*?```/g, ' ');
    const open: number = s.indexOf('```');
    if (open > -1) {
        s = s.slice(0, open);
    }
    return s.replace(/\$\$[\s\S]*?\$\$/g, ' ').replace(/[ \t]*\[\d+\](?!\()/g, '').replace(/[ \t]*\[\d*$/, '').replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')
        .replace(/[#*>`|_$\\[\]~]/g, ' ').replace(/[ \t]+/g, ' ');
}

/**
 * One voice conversation over a runtime.
 */
export class VoiceSession {
    public state: VoiceState = 'idle';
    private runtime: Runtime;
    private adapter: VoiceAdapter;
    private o: VoiceOptions;
    private onChange: (state: VoiceState, heard: string, spoken: string) => void;
    private heard: string = '';
    private spoken: string = '';
    private silenceTimer: number = 0;
    private muted: boolean = false;
    private speechQueue: string[] = [];
    private speakingNow: boolean = false;
    private messageId: string = null;
    /** Speakable text of the answer already queued for speech. */
    private spokenText: string = '';
    private runDone: boolean = true;
    private unsubs: (() => void)[] = [];
    private active: boolean = false;
    /** The session created the adapter (a custom `voiceSettings.adapter` belongs to the page and is reused). */
    private ownAdapter: boolean;

    constructor(runtime: Runtime, options: VoiceOptions, onChange: (state: VoiceState, heard: string, spoken: string) => void) {
        this.runtime = runtime;
        this.o = options || {};
        this.ownAdapter = !this.o.adapter;
        this.adapter = this.o.adapter || new WebSpeechVoice(this.o);
        this.onChange = onChange;
    }

    /**
     * True while the microphone is turned off (also while the answer is being read).
     *
     * @returns {boolean} Muted.
     */
    public get isMuted(): boolean {
        return this.muted;
    }

    /**
     * True when voice mode can run in this browser (or with the custom adapter).
     *
     * @returns {boolean} Supported.
     */
    public supported(): boolean {
        return this.adapter.supported();
    }

    private set(state: VoiceState): void {
        this.state = state;
        this.onChange(state, this.heard, this.spoken);
        this.runtime.emit('voiceState', { state: state });
    }

    public start(): void {
        if (this.active) {
            return;
        }
        this.active = true;
        this.unsubs.push(this.runtime.on('runStart', (n: string, p: { messageId?: string }): void => {
            this.messageId = String(p.messageId || '');
            this.spokenText = '';
            this.runDone = false;
            this.spoken = '';
            if (!this.o.bargeIn) {
                this.adapter.stopListening();
            }
            this.set('thinking');
        }));
        const finished: () => void = (): void => {
            this.runDone = true;
            this.pump(true);
            this.next();
        };
        this.unsubs.push(this.runtime.on('runComplete', finished));
        this.unsubs.push(this.runtime.on('runCancelled', finished));
        this.unsubs.push(this.runtime.on('runError', finished));
        this.unsubs.push(this.runtime.subscribe((): void => this.pump(false)));
        this.runtime.emit('voiceModeChange', { active: true });
        const run: { messageId: string } = this.runtime.getState().run;
        if (run) {
            // An answer that is already running is read too.
            this.messageId = run.messageId;
            this.spokenText = '';
            this.runDone = false;
            this.set('thinking');
            this.pump(false);
        } else {
            this.listen();
        }
    }

    public stop(): void {
        if (!this.active) {
            return;
        }
        this.active = false;
        clearTimeout(this.silenceTimer);
        for (const userNode of this.unsubs) {
            userNode();
        }
        this.unsubs = [];
        this.speechQueue = [];
        this.adapter.stopListening();
        this.adapter.stopSpeaking();
        this.set('idle');
        this.runtime.emit('voiceModeChange', { active: false });
    }

    /**
     * Turns the microphone off or on.
     *
     * @returns {void}
     */
    public toggleMute(): void {
        this.muted = !this.muted;
        if (this.muted) {
            clearTimeout(this.silenceTimer);
            this.adapter.stopListening();
            this.heard = '';
            this.set('muted');
        } else if (this.runDone && !this.speakingNow) {
            this.listen();
        } else {
            this.set(this.speakingNow ? 'speaking' : 'thinking');
        }
    }

    /**
     * Stops the answer (speech and response) and listens again.
     *
     * @returns {void}
     */
    public interrupt(): void {
        this.silence();
        this.runtime.emit('voiceInterrupted', {});
        if (this.state !== 'listening') {
            this.listen();
        }
    }

    /**
     * Stops reading and the running answer without reading the rest of it (the stop raises `runCancelled`).
     *
     * @returns {void}
     */
    private silence(): void {
        this.speechQueue = [];
        this.adapter.stopSpeaking();
        this.speakingNow = false;
        this.messageId = null;
        this.runDone = true;
        if (this.runtime.isRunning()) {
            this.runtime.thread.cancelRun();
        }
    }

    private listen(): void {
        if (!this.active) {
            return;
        }
        if (this.muted) {
            this.set('muted');
            return;
        }
        this.heard = '';
        this.set('listening');
        try {
            this.startListening();
        } catch (e) {
            this.runtime.emit('voiceError', { code: 'listen', message: e && e.message ? e.message : String(e) });
            this.stop();
        }
    }

    private startListening(): void {
        this.adapter.listen({
            onPartial: (text: string): void => this.onPartial(text),
            onEnd: (): void => {
                // Recognizers stop after a while without speech: keep listening.
                if (this.active && this.state === 'listening' && !this.heard.trim()) {
                    this.listen();
                }
            },
            onError: (code: string): void => {
                this.runtime.emit('voiceError', { code: code });
                if (code === 'not-allowed' || code === 'unsupported') {
                    this.stop();
                }
            }
        });
    }

    private onPartial(text: string): void {
        if (this.state === 'speaking' || this.state === 'thinking') {
            // Barge-in: the user talks over the answer.
            if (this.o.bargeIn && text.trim().length > 3) {
                this.set('listening');
                this.silence();
            } else {
                return;
            }
        }
        this.heard = text;
        this.onChange(this.state, this.heard, this.spoken);
        clearTimeout(this.silenceTimer);
        this.silenceTimer = window.setTimeout((): void => this.sendHeard(), this.o.silenceTimeout || 1200);
    }

    private sendHeard(): void {
        const text: string = this.heard.trim();
        if (!this.active || !text || this.state !== 'listening') {
            return;
        }
        this.adapter.stopListening();
        this.heard = '';
        this.runtime.emit('voicePrompt', { text: text });
        this.runtime.thread.append(text, { tools: this.runtime.getState().composer.tools });
        if (!this.runtime.isRunning()) {
            // Not sent (blocked): listen again.
            this.listen();
        }
    }

    /**
     * Queues the sentences of the running answer that are complete.
     *
     * @param {boolean} final - The answer finished: queue the rest too.
     * @returns {void}
     */
    private pump(final: boolean): void {
        if (!this.active || !this.messageId) {
            return;
        }
        const st: RuntimeState = this.runtime.getState();
        const messageNode: MessageNode = st.threads[st.activeThreadId] && st.threads[st.activeThreadId].messages[this.messageId];
        if (!messageNode) {
            return;
        }
        const text: string = speakable(messageText(messageNode));
        // Continue after what was queued; when the speakable text changed before that point (a $$ block or a link
        // completed), continue after the part both versions share.
        let start: number = 0;
        const said: string = this.spokenText;
        if (text.indexOf(said) === 0) {
            start = said.length;
        } else {
            while (start < said.length && start < text.length && said[start as number] === text[start as number]) {
                start++;
            }
        }
        const rest: string = text.slice(start);
        let cut: number = final ? rest.length : -1;
        if (!final) {
            // A sentence ends at . ! ? followed by a space (not "3." at the end of the text so far), a CJK stop, or a line break.
            const re: RegExp = /[.!?]\s|[。！？]|\n/g;
            let match: RegExpExecArray = re.exec(rest);
            while (match) {
                cut = match.index + match[0].length;
                match = re.exec(rest);
            }
        }
        if (cut <= 0) {
            return;
        }
        const chunk: string = rest.slice(0, cut).replace(/\s+/g, ' ').trim();
        this.spokenText = text.slice(0, start + cut);
        if (chunk) {
            this.speechQueue.push(chunk);
            this.next();
        }
    }

    private next(): void {
        if (!this.active || this.speakingNow) {
            return;
        }
        const chunk: string = this.speechQueue.shift();
        if (!chunk) {
            if (this.runDone && this.state !== 'listening' && this.state !== 'muted') {
                this.listen();
            }
            return;
        }
        this.speakingNow = true;
        this.spoken = chunk;
        this.set('speaking');
        if (this.o.bargeIn && !this.muted) {
            this.bargeListen();
        }
        const done: () => void = (): void => {
            this.speakingNow = false;
            if (this.active) {
                if (!this.speechQueue.length && !this.runDone) {
                    this.set('thinking');
                }
                this.next();
            }
        };
        try {
            this.adapter.speak(chunk, done);
        } catch (e) {
            // A speech engine that fails leaves the text on screen; the conversation goes on.
            this.runtime.emit('voiceError', { code: 'speak', message: e && e.message ? e.message : String(e) });
            done();
        }
    }

    /**
     * Listens while the answer is read (barge-in); restarts when the recognizer stops, reports errors.
     *
     * @returns {void}
     */
    private bargeListen(): void {
        try {
            this.adapter.listen({
                onPartial: (text: string): void => this.onPartial(text),
                onEnd: (): void => {
                    if (this.active && this.speakingNow && !this.muted) {
                        this.bargeListen();
                    }
                },
                onError: (code: string): void => {
                    this.runtime.emit('voiceError', { code: code });
                }
            });
        } catch (e) {
            this.runtime.emit('voiceError', { code: 'listen', message: e && e.message ? e.message : String(e) });
        }
    }

    public dispose(): void {
        this.stop();
        if (this.ownAdapter && this.adapter.dispose) {
            this.adapter.dispose();
        }
    }
}
