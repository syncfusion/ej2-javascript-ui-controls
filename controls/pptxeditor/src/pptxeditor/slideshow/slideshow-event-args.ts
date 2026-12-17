/**
 * SlideShow public event argument types.
 *
 * @module @syncfusion/ej2-pptxeditor/slideshow
 */

/** Common base for slideshow event arguments. */
export interface SlideShowEventArgs {
    /** Editor that raised the event. */
    sender?: object;
    /** Event name. */
    name?: string;
}

/** Arguments of `presentationStarted`. */
export interface SlideShowStartedEventArgs extends SlideShowEventArgs {
    /** 0-based slide the show started on. */
    startIndex: number;
    /** Total slide count. */
    slideCount: number;
}

/** Arguments of `presentationEnded`. */
export interface SlideShowEndedEventArgs extends SlideShowEventArgs {
    /** 0-based slide shown when the show ended. */
    lastIndex: number;
    /** Total slide count. */
    slideCount: number;
}

/** Arguments of the slideshow `slideChanged` event. */
export interface SlideShowSlideChangedEventArgs extends SlideShowEventArgs {
    /** Previous 0-based slide index. */
    previousIndex: number;
    /** New 0-based slide index. */
    newIndex: number;
    /** Total slide count. */
    slideCount: number;
}

/** Arguments of `presenterViewOpened` / `presenterViewClosed`. */
export interface PresenterViewEventArgs extends SlideShowEventArgs {
    /** 0-based slide current when the state changed. */
    currentIndex: number;
}
