/**
 * Event data of the image node visited event, raised for each image node while an HTML document is imported.
 *
 * While importing HTML, {@link ImageNodeVisitedEventArgs.uri} is the image address in the input HTML and a handler
 * supplies the image through {@link ImageNodeVisitedEventArgs.imageStream}; this is how images at an absolute, web or
 * protected address are read by the caller.
 *
 * @public
 */
export class ImageNodeVisitedEventArgs {
    private imageStreamValue: Uint8Array | undefined;
    private uriValue: string | undefined;

    /**
     * Initializes a new instance of the {@link ImageNodeVisitedEventArgs} class.
     *
     * @param {Uint8Array | undefined} imageStream - The image bytes, when already known.
     * @param {string | undefined} uri - The image address.
     * @private
     */
    constructor(imageStream?: Uint8Array, uri?: string) {
        this.imageStreamValue = imageStream;
        this.uriValue = uri;
    }

    /**
     * Gets or sets the image bytes. While importing HTML, a handler sets the bytes of the image that the
     * {@link ImageNodeVisitedEventArgs.uri} refers to; when no bytes are set the image is read the usual way.
     *
     * @defaultValue `undefined`
     * @public
     */
    get imageStream(): Uint8Array | undefined {
        return this.imageStreamValue;
    }
    set imageStream(value: Uint8Array | undefined) {
        this.imageStreamValue = value;
    }

    /**
     * Gets or sets the image address. While importing HTML, this is the address of the image in the input HTML.
     *
     * @defaultValue `''`
     * @public
     */
    get uri(): string {
        return this.uriValue === undefined || this.uriValue === null ? '' : this.uriValue;
    }
    set uri(value: string) {
        this.uriValue = value;
    }
}

/**
 * Represents the method that handles the image node visited event.
 *
 * @param {object} sender - The source of the event.
 * @param {ImageNodeVisitedEventArgs} args - The event data.
 * @public
 */
export type ImageNodeVisitedEventHandler = (sender: object, args: ImageNodeVisitedEventArgs) => void;
