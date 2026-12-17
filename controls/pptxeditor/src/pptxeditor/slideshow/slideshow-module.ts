/**
 * SlideShow module contract (internal).
 *
 * @module @syncfusion/ej2-pptxeditor/slideshow/slideshow-module
 */

/**
 * Slideshow API surface implemented by {@link SlideShow}.
 *
 * @internal
 * @private
 */
export interface SlideShowModule {
    startPresentation(fromSlide?: number): void;
    stopPresentation(): void;
    next(): void;
    previous(): void;
    goToSlide(index: number): void;
    getCurrentSlideIndex(): number;
    isPresentationMode(): boolean;
    openPresenterView(launchedFromDefaultView?: boolean): void;
    closePresenterView(): void;
}
