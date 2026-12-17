/**
 * How an imported slide takes its theme when it is added to another presentation.
 *
 * @remarks
 * Used by {@link AddSlideOptions.pasteOption} together with {@link AddSlideOptions.slide}.
 * The numeric values are part of the public contract.
 *
 * @example
 * ```ts
 * const copy = source.slides[0].clone();
 * destination.slides.add({ slide: copy, pasteOption: PasteOption.SourceFormatting });
 * ```
 */
export enum PasteOption {
    /**
     * The slide is bound to a layout of an existing destination master and so adopts the destination theme
     * (PowerPoint: "Use Destination Theme"). No master, layout or theme part is added to the destination.
     */
    UseDestinationTheme = 0,
    /**
     * The slide keeps its source look (PowerPoint: "Keep Source Formatting"). Its slide layout, slide master and theme
     * are copied into the destination as new parts.
     */
    SourceFormatting = 1
}
