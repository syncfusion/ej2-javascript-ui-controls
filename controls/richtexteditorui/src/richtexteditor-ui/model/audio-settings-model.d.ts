import { ChildProperty, Property } from '@syncfusion/ej2-base';
import {SaveFormat,DisplayLayoutOptions,AudioPlaybackOptions} from "./audio-settings";

/**
 * Interface for a class AudioSettings
 */
export interface AudioSettingsModel {

    /**
     * Specifies the audio file extensions that can be selected, dropped, pasted, or uploaded.
     *
     * @type {string[]}
     * @default ['.wav', '.mp3', '.m4a', '.wma']
     */
    allowedTypes?: string[];

    /**
     * Specifies the maximum permitted audio file size, in bytes.
     *
     * @type {number}
     * @default 30000000
     */
    maxFileSize?: number;

    /**
     * Specifies the server endpoint used to upload audio files.
     *
     * When this property is not configured, the editor uses `saveFormat` to
     * create a local audio source.
     *
     * @type {string | null}
     * @aspType string
     * @default null
     */
    uploadUrl?: string | null;

    /**
     * Specifies the server endpoint used to remove an uploaded audio.
     *
     * @type {string | null}
     * @aspType string
     * @default null
     */
    removeUrl?: string | null;

    /**
     * Specifies the public base URL used to resolve uploaded audio names
     * returned by the server.
     *
     * @type {string | null}
     * @aspType string
     * @default null
     */
    audioUrl?: string | null;

    /**
     * Specifies how local audio files are represented when an upload endpoint
     * is not configured.
     *
     * Possible values are:
     * - `Blob`: Creates a temporary object URL for the audio.
     * - `Base64`: Embeds the audio as a Base64 data URL.
     *
     * @type {SaveFormat}
     * @default 'Blob'
     */
    saveFormat?: SaveFormat;

    /**
     * Specifies whether the audio is inserted inline or with a break.
     *
     * Possible values are:
     * - `Inline`: Places the audio within the current text flow.
     * - `Break`: Places the audio on a separate line.
     *
     * @type {DisplayLayoutOptions}
     * @default 'Inline'
     */
    layoutOption?: DisplayLayoutOptions;

    /**
     * Specifies the default playback options applied to inserted audio.
     *
     * @type {AudioPlaybackOptions}
     * @default { autoplay: false, loop: false, muted: false }
     */
    playback?: AudioPlaybackOptions;

}