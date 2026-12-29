/**
 * Per-kind description of the media the shared upload flow handles (Image, Audio, Video).
 *
 * The image, audio and video settings share `allowedTypes`, `maxFileSize`, `uploadUrl`
 * and `saveFormat`; only the names around them differ, and those live here.
 */

import { RichTextEditorUI } from '../../../richtexteditor-ui/richtexteditor-ui';

/**
 * Media kinds that go through the upload flow.
 *
 * @hidden
 */
export type MediaKind = 'Image' | 'Audio' | 'Video';

/**
 * The settings members the upload flow reads, common to image, audio and video settings.
 *
 * @hidden
 */
export interface IMediaSettings {
    allowedTypes?: string[];
    maxFileSize?: number;
    uploadUrl?: string | null;
    saveFormat?: string;
    [key: string]: unknown;
}

/**
 * Describes one media kind.
 *
 * @hidden
 */
export interface IMediaDescriptor {
    /** Kind of media. */
    kind: MediaKind;
    /** `source` value of the root-level upload events. */
    source: MediaKind;
    /** File name used when the file has none. */
    defaultName: string;
    /** Member of the settings holding the public base URL of uploaded files. */
    baseUrlProperty: 'imageUrl' | 'audioUrl' | 'videoUrl';
    /** MIME type prefix. */
    mimePrefix: string;
    /** Extensions recognised when the MIME type is empty or unknown. */
    extensions: string[];
    /** MIME type to `allowedTypes` extensions. */
    mimeExtensions: { [mime: string]: string[] };
}

const IMAGE_DESCRIPTOR: IMediaDescriptor = {
    kind: 'Image', source: 'Image', defaultName: 'image', baseUrlProperty: 'imageUrl', mimePrefix: 'image/',
    extensions: ['.jpg', '.jpeg', '.png', '.gif', '.bmp', '.webp'],
    mimeExtensions: {
        'image/png': ['.png'], 'image/jpeg': ['.jpg', '.jpeg'], 'image/jpg': ['.jpg', '.jpeg'], 'image/gif': ['.gif'],
        'image/bmp': ['.bmp'], 'image/webp': ['.webp'], 'image/avif': ['.avif'], 'image/svg+xml': ['.svg']
    }
};

const AUDIO_DESCRIPTOR: IMediaDescriptor = {
    kind: 'Audio', source: 'Audio', defaultName: 'audio', baseUrlProperty: 'audioUrl', mimePrefix: 'audio/',
    extensions: ['.wav', '.mp3', '.m4a', '.wma'],
    mimeExtensions: {
        'audio/wav': ['.wav'], 'audio/x-wav': ['.wav'], 'audio/wave': ['.wav'], 'audio/mpeg': ['.mp3'], 'audio/mp3': ['.mp3'],
        'audio/mp4': ['.m4a'], 'audio/x-m4a': ['.m4a'], 'audio/x-ms-wma': ['.wma'], 'audio/ogg': ['.ogg'], 'audio/webm': ['.webm']
    }
};

const VIDEO_DESCRIPTOR: IMediaDescriptor = {
    kind: 'Video', source: 'Video', defaultName: 'video', baseUrlProperty: 'videoUrl', mimePrefix: 'video/',
    extensions: ['.mp4', '.mov', '.wmv', '.avi', '.webm', '.ogv'],
    mimeExtensions: {
        'video/mp4': ['.mp4'], 'video/quicktime': ['.mov'], 'video/x-ms-wmv': ['.wmv'], 'video/x-msvideo': ['.avi'],
        'video/webm': ['.webm'], 'video/ogg': ['.ogv']
    }
};

/**
 * Returns the descriptor of a media kind.
 *
 * @param {MediaKind} kind - Media kind.
 * @returns {IMediaDescriptor} Descriptor.
 * @hidden
 */
export function getMediaDescriptor(kind: MediaKind): IMediaDescriptor {
    if (kind === 'Audio') {
        return AUDIO_DESCRIPTOR;
    }
    return kind === 'Video' ? VIDEO_DESCRIPTOR : IMAGE_DESCRIPTOR;
}

/**
 * Picks the media kind of a file: MIME type prefix, then file name extension, then Image.
 *
 * @param {File} file - File.
 * @returns {MediaKind} Media kind.
 * @hidden
 */
export function resolveMediaKind(file: File): MediaKind {
    const type: string = ((file && file.type) || '').toLowerCase();
    if (type.indexOf(AUDIO_DESCRIPTOR.mimePrefix) === 0) {
        return 'Audio';
    }
    if (type.indexOf(VIDEO_DESCRIPTOR.mimePrefix) === 0) {
        return 'Video';
    }
    if (type.indexOf(IMAGE_DESCRIPTOR.mimePrefix) === 0) {
        return 'Image';
    }
    const matched: RegExpExecArray | null = /\.[a-z0-9]+$/i.exec((file && file.name) || '');
    const extension: string = matched ? matched[0].toLowerCase() : '';
    if (extension && AUDIO_DESCRIPTOR.extensions.indexOf(extension) !== -1) {
        return 'Audio';
    }
    if (extension && VIDEO_DESCRIPTOR.extensions.indexOf(extension) !== -1) {
        return 'Video';
    }
    return 'Image';
}

/**
 * Returns the settings object of a media kind, or an empty object when the editor has none.
 *
 * @param {RichTextEditorUI} parent - Editor.
 * @param {MediaKind} kind - Media kind.
 * @returns {IMediaSettings} Settings.
 * @hidden
 */
export function getMediaSettings(parent: RichTextEditorUI, kind: MediaKind): IMediaSettings {
    let settings: unknown;
    if (kind === 'Audio') {
        settings = parent.audioSettings;
    } else if (kind === 'Video') {
        settings = parent.videoSettings;
    } else {
        settings = parent.imageSettings;
    }
    return (settings || {}) as IMediaSettings;
}
