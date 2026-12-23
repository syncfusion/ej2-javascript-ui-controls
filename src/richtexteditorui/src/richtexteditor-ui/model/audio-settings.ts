import { ChildProperty, Property } from '@syncfusion/ej2-base';

/**
 * Local representation chosen for the next audio insertion when the editor
 * uses a local proxy source (no `uploadUrl`).
 *
 * @public
 */
export type SaveFormat = 'Blob' | 'Base64';

/**
 * Layout of an inserted audio.
 *
 * - `'Inline'` — Places the audio within the current text flow.
 * - `'Break'`  — Places the audio on a separate line.
 *
 * @public
 */
export type DisplayLayoutOptions = 'Inline' | 'Break';

/**
 * Playback options of an audio.
 *
 * @public
 */
export interface AudioPlaybackOptions {
    /** Starts playing automatically, subject to the browser policy. */
    autoplay?: boolean;
    /** Plays the audio again when it ends. */
    loop?: boolean;
    /** Starts the audio muted. */
    muted?: boolean;
    /** Preload behavior of the audio. */
    preload?: 'none' | 'metadata' | 'auto';
    /** Playback start time in seconds. Must be non-negative; defaults to `0`, and `null` resets to `0`. */
    start?: number | null;
}

const DEFAULT_AUDIO_PLAYBACK: AudioPlaybackOptions = {
    autoplay: false,
    loop: false,
    muted: false
};

/**
 * Configures the audio settings of the RichTextEditor.
 *
 * @public
 */
export class AudioSettings extends ChildProperty<AudioSettings> {

    /**
     * Specifies the audio file extensions that can be selected, dropped, pasted, or uploaded.
     *
     * @type {string[]}
     * @default ['.wav', '.mp3', '.m4a', '.wma']
     */
    @Property(['.wav', '.mp3', '.m4a', '.wma'])
    public allowedTypes: string[];

    /**
     * Specifies the maximum permitted audio file size, in bytes.
     *
     * @type {number}
     * @default 30000000
     */
    @Property(30000000)
    public maxFileSize: number;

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
    @Property(null)
    public uploadUrl: string | null;

    /**
     * Specifies the server endpoint used to remove an uploaded audio.
     *
     * @type {string | null}
     * @aspType string
     * @default null
     */
    @Property(null)
    public removeUrl: string | null;

    /**
     * Specifies the public base URL used to resolve uploaded audio names
     * returned by the server.
     *
     * @type {string | null}
     * @aspType string
     * @default null
     */
    @Property(null)
    public audioUrl: string | null;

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
    @Property('Blob')
    public saveFormat: SaveFormat;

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
    @Property('Inline')
    public layoutOption: DisplayLayoutOptions;

    /**
     * Specifies the default playback options applied to inserted audio.
     *
     * @type {AudioPlaybackOptions}
     * @default { autoplay: false, loop: false, muted: false }
     */
    @Property(DEFAULT_AUDIO_PLAYBACK)
    public playback: AudioPlaybackOptions;
}
