import { IEditorCoreOptions } from '../../../core/base/interface';
import * as events from '../../../core/constants';
import { EditorCommandName, AudioInsertCommand, AudioUpdateCommand, AudioPlaybackCommand } from '../../../controller/interface';

/**
 * Audio execution payload mirrored across the action pipeline.
 *
 * @hidden
 */
interface AudioExecutionPayload {
    command: EditorCommandName;
    args?: unknown;
    callback?: Function
}

interface SetAudioAlignPayload { align: 'left' | 'center' | 'right' | 'none'; }
interface SetAudioWrapPayload { wrap: 'left' | 'right' | 'none'; }
interface SetAudioDisplayPayload { display: 'block' | 'inline'; }

/** Seam through which the headless `editor.commands` typed surface is read. */
interface HeadlessAudioCommands {
    insertAudio?: (payload: AudioInsertCommand) => boolean;
    updateAudio?: (payload: AudioUpdateCommand) => boolean;
    removeAudio?: () => boolean;
    setAudioAlign?: (payload: SetAudioAlignPayload) => boolean;
    setAudioWrap?: (payload: SetAudioWrapPayload) => boolean;
    setAudioDisplay?: (payload: SetAudioDisplayPayload) => boolean;
    updateAudioPlaybackOptions?: (payload: AudioPlaybackCommand) => boolean;
    toggleAudioCaption?: () => boolean;
}

/**
 * `value` bag shape forwarded by the toolbar action handler and the audio module.
 */
interface AudioActionValue {
    value?: unknown;
    src?: string;
    mode?: 'block' | 'inline';
}

/**
 * AudioFormats - routes audio-related controller commands to the
 * headless editor's typed `editor.commands` command surface.
 *
 * Each editor-level command maps to the exact headless command that owns that operation:
 *  - `audioInsert`                → `insertAudio`
 *  - `audioUpdate`                → `updateAudio`
 *  - `replaceAudio`               → `updateAudio` (sets `src` only)
 *  - `removeAudio`                → `removeAudio`
 *  - `alignAudio` / `setAlignAudio` → `setAudioAlign`
 *  - `wrapTextAudio` / `setWrapTextAudio` → `setAudioWrap`
 *  - `displayAudio` / `inlineAudio` / `breakAudio` → `setAudioDisplay`
 *  - `playbackAudio`              → `updateAudioPlaybackOptions` (one history step)
 *  - `captionAudio`               → `toggleAudioCaption`
 *
 * @hidden
 */
export class AudioFormats {
    /** The editor core options the plugin listens on. */
    public parent: IEditorCoreOptions;

    constructor(parent?: IEditorCoreOptions) {
        this.parent = parent;
        this.addEventListener();
    }

    private addEventListener(): void {
        this.parent.observer.on(events.audioExecution, this.applyAudioFormats, this);
        this.parent.observer.on(events.destroyCore, this.destroy, this);
    }

    private removeEventListener(): void {
        this.parent.observer.off(events.audioExecution, this.applyAudioFormats);
        this.parent.observer.off(events.destroyCore, this.destroy);
    }

    private getCommands(): HeadlessAudioCommands {
        const editorRecord: { editor?: { commands?: object } } = this.parent as unknown as { editor?: { commands?: object } };
        const editor: { commands?: object } | undefined = editorRecord && editorRecord.editor;
        if (!editor || !editor.commands) {
            return {};
        }
        return editor.commands as unknown as HeadlessAudioCommands;
    }

    private applyAudioFormats(args: AudioExecutionPayload): void {
        const command: EditorCommandName = (args && typeof args.command === 'string')
            ? args.command as EditorCommandName
            : '' as EditorCommandName;
        if (!this.parent.editor) {
            this.invokeCallback(args.callback);
            return;
        }
        const commands: HeadlessAudioCommands = this.getCommands();
        const value: AudioActionValue = (args.args && typeof args.args === 'object' && !Array.isArray(args.args))
            ? args.args as AudioActionValue
            : {} as AudioActionValue;
        switch (command) {
        case 'audioInsert': {
            const payload: AudioInsertCommand = (args.args as AudioInsertCommand) || ({} as AudioInsertCommand);
            if (commands.insertAudio && payload.src) {
                commands.insertAudio(payload);
            }
            break;
        }
        case 'audioUpdate': {
            const payload: AudioUpdateCommand = (args.args as AudioUpdateCommand) || ({} as AudioUpdateCommand);
            if (commands.updateAudio) {
                commands.updateAudio(payload);
            }
            break;
        }
        case 'removeAudio':
            if (commands.removeAudio) {
                commands.removeAudio();
            }
            break;
        case 'replaceAudio':
            // Only the source changes; size, layout, caption and playback stay on the node.
            if (commands.updateAudio && typeof value.src === 'string' && value.src !== '') {
                commands.updateAudio({ src: value.src });
            }
            break;
        case 'alignAudio':
        case 'setAlignAudio': {
            const align: unknown = value.value;
            if (commands.setAudioAlign && (align === 'left' || align === 'center' || align === 'right' || align === 'none')) {
                commands.setAudioAlign({ align: align });
            }
            break;
        }
        case 'wrapTextAudio':
        case 'setWrapTextAudio': {
            const wrap: unknown = value.value;
            if (commands.setAudioWrap && (wrap === 'left' || wrap === 'right' || wrap === 'none')) {
                commands.setAudioWrap({ wrap: wrap });
            }
            break;
        }
        case 'displayAudio':
        case 'inlineAudio':
        case 'breakAudio': {
            const display: 'block' | 'inline' = command === 'inlineAudio'
                ? 'inline'
                : (command === 'breakAudio' ? 'block' : (value.mode === 'inline' ? 'inline' : 'block'));
            if (commands.setAudioDisplay) {
                commands.setAudioDisplay({ display: display });
            }
            break;
        }
        case 'playbackAudio':
            if (commands.updateAudioPlaybackOptions) {
                const options: AudioPlaybackCommand = {};
                const source: AudioPlaybackCommand = (args.args as AudioPlaybackCommand) || {};
                ['autoplay', 'loop', 'muted'].forEach((key: string): void => {
                    const flag: unknown = (source as Record<string, unknown>)[key as string];
                    if (typeof flag === 'boolean') {
                        (options as Record<string, boolean>)[key as string] = flag;
                    }
                });
                const preload: unknown = source.preload;
                if (preload === 'none' || preload === 'metadata' || preload === 'auto') {
                    options.preload = preload;
                }
                if (typeof source.start === 'number' || source.start === null) {
                    options.start = source.start;
                }
                commands.updateAudioPlaybackOptions(options);
            }
            break;
        case 'captionAudio':
            if (commands.toggleAudioCaption) {
                commands.toggleAudioCaption();
            }
            break;
        default:
            break;
        }
        this.invokeCallback(args.callback);
    }

    private invokeCallback(callBack?: Function): void {
        if (callBack) {
            callBack(this.parent.editor);
        }
    }

    /**
     * Destroys the module resources.
     *
     * @returns {void}
     * @private
     */
    public destroy(): void {
        this.removeEventListener();
    }
}
