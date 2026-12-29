import { ChildProperty, Property } from '@syncfusion/ej2-base';
import { ImageDimensionOptions } from './image-settings';

/**
 * Default and permitted dimensions of a video. Uses the same shape as the image dimension options.
 *
 * @public
 */
export type VideoDimensionOptions = ImageDimensionOptions;

/**
 * Local representation chosen for the next video insertion when the editor
 * uses a local proxy source (no `uploadUrl`).
 *
 * @public
 */
export type VideoSaveFormat = 'Blob' | 'Base64';

/**
 * Default display mode for inserted videos.
 *
 * - `'inline'`  — Places the video within the current text flow.
 * - `'break'`   — Places the video on a separate line.
 *
 * @public
 */
export type VideoDisplayMode = 'inline' | 'break';

/**
 * Playback options of a video.
 *
 * @public
 */
export interface VideoPlaybackOptions {
    /** Shows the player controls. */
    controls?: boolean;
    /** Starts playing automatically, subject to the browser policy. */
    autoplay?: boolean;
    /** Plays the video again when it ends. */
    loop?: boolean;
    /** Starts the video muted. */
    muted?: boolean;
    /** Start time in seconds for YouTube. `null` resets to zero. */
    start?: number | null;
}

const DEFAULT_VIDEO_DIMENSION: VideoDimensionOptions = {
    width: 'auto',
    height: 'auto',
    minWidth: 0,
    maxWidth: null,
    minHeight: 0,
    maxHeight: null
};

const DEFAULT_VIDEO_PLAYBACK: VideoPlaybackOptions = {
    controls: true,
    autoplay: false,
    loop: false,
    muted: false
};

/**
 * Configures the video settings of the RichTextEditor.
 *
 * @public
 */
export class VideoSettings extends ChildProperty<VideoSettings> {

    /**
     * Specifies the video file extensions that can be selected, dropped, or uploaded.
     *
     * @type {string[]}
     * @default ['.mp4', '.mov', '.wmv', '.avi', '.webm', '.ogv']
     */
    @Property(['.mp4', '.mov', '.wmv', '.avi', '.webm', '.ogv'])
    public allowedTypes: string[];

    /**
     * Specifies the maximum permitted video file size, in bytes.
     *
     * @type {number}
     * @default 30000000
     */
    @Property(30000000)
    public maxFileSize: number;

    /**
     * Specifies the server endpoint used to upload video files.
     *
     * When this property is not configured, the editor uses `saveFormat` to
     * create a local video source.
     *
     * @type {string | null}
     * @aspType string
     * @default null
     */
    @Property(null)
    public uploadUrl: string | null;

    /**
     * Specifies the server endpoint used to remove an uploaded video.
     *
     * @type {string | null}
     * @aspType string
     * @default null
     */
    @Property(null)
    public removeUrl: string | null;

    /**
     * Specifies the public base URL used to resolve uploaded video names
     * returned by the server.
     *
     * @type {string | null}
     * @aspType string
     * @default null
     */
    @Property(null)
    public videoUrl: string | null;

    /**
     * Specifies how local videos are represented when an upload endpoint
     * is not configured.
     *
     * Possible values are:
     * - `Blob`: Creates a temporary object URL for the video.
     * - `Base64`: Embeds the video as a Base64 data URL.
     *
     * @type {VideoSaveFormat}
     * @default 'Blob'
     */
    @Property('Blob')
    public saveFormat: VideoSaveFormat;

    /**
     * Specifies how a video is positioned in the editor content.
     *
     * Possible values are:
     * - `inline`: Places the video within the current text flow.
     * - `break`: Places the video on a separate line.
     *
     * @type {VideoDisplayMode}
     * @default 'inline'
     */
    @Property('inline')
    public display: VideoDisplayMode;

    /**
     * Specifies the default and permitted dimensions of a video.
     *
     * @type {VideoDimensionOptions}
     * @default {
     *   width: 'auto',
     *   height: 'auto',
     *   minWidth: 0,
     *   maxWidth: null,
     *   minHeight: 0,
     *   maxHeight: null
     * }
     */
    @Property(DEFAULT_VIDEO_DIMENSION)
    public dimension: VideoDimensionOptions;

    /**
     * Specifies whether users can resize videos in the editor.
     *
     * @type {boolean}
     * @default true
     */
    @Property(true)
    public resize: boolean;

    /**
     * Specifies the default playback options applied to inserted videos.
     *
     * @type {VideoPlaybackOptions}
     * @default { controls: true, autoplay: false, loop: false, muted: false }
     */
    @Property(DEFAULT_VIDEO_PLAYBACK)
    public playback: VideoPlaybackOptions;
}
