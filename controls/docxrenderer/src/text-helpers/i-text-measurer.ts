import { WCharacterFormat } from '../format/character-format';
import { TextSizeInfo } from '../text-helper';

/**
 * Contract for text measuring logic supplied to the renderer by the host (e.g. Document Editor).
 */
export interface ITextMeasurer {
    /**
     * Gets the height and baseline offset of the text for the given format.
     *
     * @param {WCharacterFormat} characterFormat - character format to apply.
     * @param {string} fontToRender - font to render.
     * @returns {TextSizeInfo} returns text size information.
     */
    getHeightInternal(characterFormat: WCharacterFormat, fontToRender?: string): TextSizeInfo;
    /**
     * Gets the width of the text for the given format.
     *
     * @param {string} text - text to measure.
     * @param {WCharacterFormat} characterFormat - character format to apply.
     * @param {string} fontToRender - font to render.
     * @returns {number} returns the width in pixels.
     */
    getWidth?(text: string, characterFormat: WCharacterFormat, fontToRender?: string): number;
    /**
     * Releases the resources held by the measurer.
     *
     * @returns {void}
     */
    destroy(): void;
}
