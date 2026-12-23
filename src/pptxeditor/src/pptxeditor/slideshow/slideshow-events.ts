/**
 * SlideShow event contracts and the dispatcher that forwards them to the host
 * editor's EJ2 `@Event()` properties.
 *
 * @module @syncfusion/ej2-pptxeditor/slideshow/slideshow-events
 */

import { SlideShowEventArgs } from './slideshow-event-args';

/**
 * Names of the events the slideshow raises on the editor.
 *
 * @internal
 * @private
 */
export type SlideShowEventName =
    'presentationStarted' | 'presentationEnded' | 'slideChanged' | 'presenterViewOpened' | 'presenterViewClosed';

/**
 * Minimal editor surface needed to raise events.
 *
 * @internal
 * @private
 */
export interface SlideShowEventSink {
    trigger(eventName: string, eventProp?: object): void;
}

/**
 * Forwards slideshow events to the editor.
 *
 * @internal
 * @private
 */
export class SlideShowEvents {
    private readonly sink: SlideShowEventSink;

    /**
     * @param {SlideShowEventSink} sink - Editor raising the events
     */
    public constructor(sink: SlideShowEventSink) {
        this.sink = sink;
    }

    /**
     * Raises one slideshow event, stamping `sender` and `name`.
     *
     * @param {SlideShowEventName} name - Event name
     * @param {object} args - Event payload
     * @returns {void}
     */
    public raise(name: SlideShowEventName, args: object): void {
        const payload: SlideShowEventArgs = args;
        payload.sender = this.sink;
        payload.name = name;
        this.sink.trigger(name, payload);
    }
}
