
/** Player options resolved for one video. `start` is in seconds (YouTube only). */

export interface VideoPlaybackStateModel {
    /** Player options resolved for one video. `start` is in seconds (YouTube only). */
    controls: boolean;
    autoplay: boolean;
    loop: boolean;
    muted: boolean;
    start: number;
}

