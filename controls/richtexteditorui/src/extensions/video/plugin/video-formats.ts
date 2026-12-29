import { IEditorCoreOptions } from '../../../core/base/interface';
import * as events from '../../../core/constants';
import { EditorCommandName, VideoInsertCommand, VideoUpdateCommand, VideoPlaybackCommand } from '../../../controller/interface';

/**
 * Video execution payload mirrored across the action pipeline.
 *
 * @hidden
 */
interface VideoExecutionPayload {
    command: EditorCommandName;
    args?: unknown;
    callback?: Function
}

interface SetVideoAlignPayload { align: 'left' | 'center' | 'right' | 'none'; }
interface SetVideoWrapPayload { wrap: 'left' | 'right' | 'none'; }
interface SetVideoDisplayPayload { display: 'block' | 'inline'; }
interface SetVideoDimensionPayload { width?: number | null; height?: number | null; }
// The headless editor derives the source type from the URL when it is left out.
interface InsertVideoCommandPayload extends VideoInsertCommand { sourceType: string; }

/** Seam through which the headless `editor.commands` typed surface is read. */
interface HeadlessVideoCommands {
    insertVideo?: (payload: InsertVideoCommandPayload) => boolean;
    updateVideo?: (payload: VideoUpdateCommand) => boolean;
    removeVideo?: () => boolean;
    setVideoAlign?: (payload: SetVideoAlignPayload) => boolean;
    setVideoWrap?: (payload: SetVideoWrapPayload) => boolean;
    setVideoDisplay?: (payload: SetVideoDisplayPayload) => boolean;
    setVideoDimension?: (payload: SetVideoDimensionPayload) => boolean;
    updateVideoPlaybackOptions?: (payload: VideoPlaybackCommand) => boolean;
    toggleVideoCaption?: () => boolean;
}

/**
 * `value` bag shape forwarded by the toolbar action handler and the video module.
 */
interface VideoActionValue {
    value?: unknown;
    src?: string;
    width?: number | null;
    height?: number | null;
    mode?: 'block' | 'inline';
}

/**
 * VideoFormats - routes video-related controller commands to the
 * headless editor's typed `editor.commands` command surface.
 *
 * Each editor-level command maps to the exact headless command that owns that operation:
 *  - `videoInsert`                → `insertVideo`
 *  - `videoUpdate`                → `updateVideo`
 *  - `replaceVideo`               → `updateVideo` (sets `src` only)
 *  - `removeVideo`                → `removeVideo`
 *  - `dimensionVideo`             → `setVideoDimension`
 *  - `alignVideo` / `setAlignVideo` → `setVideoAlign`
 *  - `wrapTextVideo` / `setWrapTextVideo` → `setVideoWrap`
 *  - `displayVideo` / `inlineVideo` / `breakVideo` → `setVideoDisplay`
 *  - `playbackVideo`              → `updateVideoPlaybackOptions` (one history step)
 *  - `captionVideo`               → `toggleVideoCaption`
 *
 * @hidden
 */
export class VideoFormats {
    /** The editor core options the plugin listens on. */
    public parent: IEditorCoreOptions;

    constructor(parent?: IEditorCoreOptions) {
        this.parent = parent;
        this.addEventListener();
    }

    private addEventListener(): void {
        this.parent.observer.on(events.videoExecution, this.applyVideoFormats, this);
        this.parent.observer.on(events.destroyCore, this.destroy, this);
    }

    private removeEventListener(): void {
        this.parent.observer.off(events.videoExecution, this.applyVideoFormats);
        this.parent.observer.off(events.destroyCore, this.destroy);
    }

    private getCommands(): HeadlessVideoCommands {
        const editorRecord: { editor?: { commands?: object } } = this.parent as unknown as { editor?: { commands?: object } };
        const editor: { commands?: object } | undefined = editorRecord && editorRecord.editor;
        if (!editor || !editor.commands) {
            return {};
        }
        return editor.commands as unknown as HeadlessVideoCommands;
    }

    private applyVideoFormats(args: VideoExecutionPayload): void {
        const command: EditorCommandName = (args && typeof args.command === 'string')
            ? args.command as EditorCommandName
            : '' as EditorCommandName;
        if (!this.parent.editor) {
            this.invokeCallback(args.callback);
            return;
        }
        const commands: HeadlessVideoCommands = this.getCommands();
        const value: VideoActionValue = (args.args && typeof args.args === 'object' && !Array.isArray(args.args))
            ? args.args as VideoActionValue
            : {} as VideoActionValue;
        switch (command) {
        case 'videoInsert': {
            const payload: VideoInsertCommand = (args.args as VideoInsertCommand) || ({} as VideoInsertCommand);
            if (commands.insertVideo && payload.src) {
                commands.insertVideo(payload as InsertVideoCommandPayload);
            }
            break;
        }
        case 'videoUpdate': {
            const payload: VideoUpdateCommand = (args.args as VideoUpdateCommand) || ({} as VideoUpdateCommand);
            if (commands.updateVideo) {
                commands.updateVideo(payload);
            }
            break;
        }
        case 'removeVideo':
            if (commands.removeVideo) {
                commands.removeVideo();
            }
            break;
        case 'replaceVideo':
            // Only the source changes; size, layout, caption and playback stay on the node.
            if (commands.updateVideo && typeof value.src === 'string' && value.src !== '') {
                commands.updateVideo({ src: value.src });
            }
            break;
        case 'dimensionVideo':
            if (commands.setVideoDimension && (value.width !== undefined || value.height !== undefined)) {
                commands.setVideoDimension({ width: value.width, height: value.height });
            }
            break;
        case 'alignVideo':
        case 'setAlignVideo': {
            const align: unknown = value.value;
            if (commands.setVideoAlign && (align === 'left' || align === 'center' || align === 'right' || align === 'none')) {
                commands.setVideoAlign({ align: align });
            }
            break;
        }
        case 'wrapTextVideo':
        case 'setWrapTextVideo': {
            const wrap: unknown = value.value;
            if (commands.setVideoWrap && (wrap === 'left' || wrap === 'right' || wrap === 'none')) {
                commands.setVideoWrap({ wrap: wrap });
            }
            break;
        }
        case 'displayVideo':
        case 'inlineVideo':
        case 'breakVideo': {
            const display: 'block' | 'inline' = command === 'inlineVideo'
                ? 'inline'
                : (command === 'breakVideo' ? 'block' : (value.mode === 'inline' ? 'inline' : 'block'));
            if (commands.setVideoDisplay) {
                commands.setVideoDisplay({ display: display });
            }
            break;
        }
        case 'playbackVideo':
            if (commands.updateVideoPlaybackOptions) {
                const options: VideoPlaybackCommand = {};
                const source: VideoPlaybackCommand = (args.args as VideoPlaybackCommand) || {};
                ['controls', 'autoplay', 'loop', 'muted'].forEach((key: string): void => {
                    const flag: unknown = (source as Record<string, unknown>)[key as string];
                    if (typeof flag === 'boolean') {
                        (options as Record<string, boolean>)[key as string] = flag;
                    }
                });
                if (typeof source.start === 'number' || source.start === null) {
                    options.start = source.start;
                }
                commands.updateVideoPlaybackOptions(options);
            }
            break;
        case 'captionVideo':
            if (commands.toggleVideoCaption) {
                commands.toggleVideoCaption();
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
