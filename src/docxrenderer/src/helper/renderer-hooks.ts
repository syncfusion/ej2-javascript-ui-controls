import { BookmarkElementBox, BlockWidget, BodyWidget, CommentElementBox, ContentControl,
    ElementBox, TextElementBox, Widget } from '../page';
import { BaselineAlignment } from '../base/types';
import { WCharacterFormat } from '../format/character-format';
import { RevisionBase } from './revision-helper-methods';
import { WRowFormat } from '../index';


/**
 * @private
 */
/**
 * Editor callbacks used by layout and render. The editor assigns every hook in one place.
 *
 * @private
 */
export class RendererHooks {
    /**
     * @private
     * @param {RevisionBase} revision - revision
     * @param {ElementBox | WCharacterFormat | WRowFormat} insertElement - insertElement
     */
    public onRevisionConstructed: (revision: RevisionBase, insertElement: ElementBox | WCharacterFormat | WRowFormat) => void;
    /**
     * @private
     */
    public onUpdateScrollBars: () => void;
    /**
     * @private
     * @param {BodyWidget} section - section
     */
    public onProcessAsyncPageUpdate: (section: BodyWidget) => void;
    /**
     * @private
     * @param {boolean} isAsync - isAsync
     */
    public onPerformUpdateAfterLoad: (isAsync: boolean) => void;
    /**
     * @private
     * @param {string} name - name
     * @param {BookmarkElementBox} bookmark - bookmark
     */
    public onUpdateBookmarkCollection: (name: string, bookmark: BookmarkElementBox) => void;
    /**
     * @private
     * @param {ContentControl} element - element
     */
    public onInsertContentControl: (element: ContentControl) => void;
    /**
     * @private
     * @param {BlockWidget} start - start
     * @param {BlockWidget} block - block
     */
    public isBlockExistAfter: (start: BlockWidget, block: BlockWidget) => boolean;
    /**
     * @private
     */
    public getSelectionOffsets: () => { start: string, end: string };
    /**
     * @private
     * @param {string} start - start
     * @param {string} end - end
     */
    public selectRange: (start: string, end: string) => void;
    /**
     * @private
     */
    public onTriggerSpellChecker: (elementBox: TextElementBox, containerWidget: Widget, isRTL: boolean,
        left: number, top: number, underlineY: number, baselineAlignment: BaselineAlignment) => void;
    /**
     * @private
     * @param {CommentElementBox} comment - comment
     */
    public onCommentSelected: (comment: CommentElementBox) => void;
}
