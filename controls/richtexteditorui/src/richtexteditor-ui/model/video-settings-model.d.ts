import { ChildProperty, Property } from '@syncfusion/ej2-base';import { ImageDimensionOptions } from './image-settings';
import {VideoSaveFormat,VideoDisplayMode,VideoDimensionOptions,VideoPlaybackOptions} from "./video-settings";

/**
 * Interface for a class VideoSettings
 */
export interface VideoSettingsModel {

    /**
     * Specifies the video file extensions that can be selected, dropped, or uploaded.
     *
     * @type {string[]}
     * @default ['.mp4', '.mov', '.wmv', '.avi', '.webm', '.ogv']
     */
    allowedTypes?: string[];

    /**
     * Specifies the maximum permitted video file size, in bytes.
     *
     * @type {number}
     * @default 30000000
     */
    maxFileSize?: number;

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
    uploadUrl?: string | null;

    /**
     * Specifies the server endpoint used to remove an uploaded video.
     *
     * @type {string | null}
     * @aspType string
     * @default null
     */
    removeUrl?: string | null;

    /**
     * Specifies the public base URL used to resolve uploaded video names
     * returned by the server.
     *
     * @type {string | null}
     * @aspType string
     * @default null
     */
    videoUrl?: string | null;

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
    saveFormat?: VideoSaveFormat;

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
    display?: VideoDisplayMode;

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
    dimension?: VideoDimensionOptions;

    /**
     * Specifies whether users can resize videos in the editor.
     *
     * @type {boolean}
     * @default true
     */
    resize?: boolean;

    /**
     * Specifies the default playback options applied to inserted videos.
     *
     * @type {VideoPlaybackOptions}
     * @default { controls: true, autoplay: false, loop: false, muted: false }
     */
    playback?: VideoPlaybackOptions;

}