/* eslint-disable */
import { isNullOrUndefined } from '@syncfusion/ej2-base';
import { RevisionType } from '../base';
import { BodyWidget, DocxRenderer, FootnoteElementBox, FootnoteEndnoteMarkerElementBox, LayoutHelperMethods, TextElementBox } from '../index';
import { WCharacterFormat, WRowFormat } from '../format/index';
import { ElementBox, ParagraphWidget } from '../page';

/**
 * Shared revision identity used by both the DOCX renderer and the document editor.
 * Contains only members that do not depend on DocumentEditor (accept/reject/select/history).
 *
 * @private
 */
export abstract class RevisionBase {
    /**
     * @private
     */
    public ownerNode: ParagraphWidget | WCharacterFormat | WRowFormat;

    /**
     * Gets or sets the author name who made the change.
     */
    /**
     * @private
     */
    public author: string = null;
    /**
     * Indicates when the track changes were made.
     */
    /**
     * @private
     */
    public date: string = null;
    /**
     * To set the custom data value.
     */
    /**
     * @private
     */
    public customData: string = null;
    /**
     * Indicates the type of track changes revision.
     */
    /**
     * @private
     */
    public revisionType: RevisionType;
    /**
     * @private
     */
    public revisionID: string = '';
    /**
     * @private
     * Cached range of items this revision covers. Subclasses refresh it in getRange().
     */
    public range: (WCharacterFormat | WRowFormat | ElementBox)[];
    /**
     * @private
     * Marks the cached range stale so the next getRange() rebuilds it.
     */
    public hasChanges: boolean = false;

    /**
     * @private
     */
    public abstract getRange(updateRange?: boolean): (WCharacterFormat | WRowFormat | ElementBox)[];

    /**
     * @private
     */
    public abstract cloneRevision(): RevisionBase;

    /**
     * @private
     */
    public destroy(): void {
        this.author = undefined;
        this.revisionID = undefined;
        this.date = undefined;
        this.ownerNode = undefined;
        this.customData = undefined;
        this.range = [];
        this.range = undefined;
        this.hasChanges = undefined;
    }

    /**
     * Method to clone the revisions for the element.
     *
     * @param {RevisionBase[]} revisions - revision array.
     * @returns {string[]} - cloned revision ids.
     */
    /**
     * @private
     */
    public static cloneRevisions(revisions: RevisionBase[]): string[] {
        const clonedRevisions: string[] = [];
        for (let i: number = 0; i < revisions.length; i++) {
            clonedRevisions.push(revisions[i as number].revisionID);
        }
        return clonedRevisions;
    }
}

/**
 * Renderer-side revision. Layout, SFDT parse, and paint use this type only.
 * Editor accept/reject/select live on the editor Revision subclass of RevisionBase.
 */
/**
 * @private
 */
export class DocxRevision extends RevisionBase {
    private owner: DocxRenderer;

    /**
     * @private
     */
    public constructor(documentHelper: DocxRenderer, author: string, date: string,
                       ownerNode?: ParagraphWidget | WCharacterFormat | WRowFormat) {
        super();
        this.author = author;
        if (isNullOrUndefined(this.author)) {
            this.author = 'Unknown';
        }
        this.date = date;
        this.owner = documentHelper;
        this.ownerNode = ownerNode;
    }

    /**
     * @private
     */
    public destroy(): void {
        this.owner = undefined;
        super.destroy();
    }

    /**
     * @private
     */
    public cloneRevision(): DocxRevision {
        const revision: DocxRevision = new DocxRevision(this.owner, this.author, this.date);
        revision.revisionID = this.revisionID;
        revision.revisionType = this.revisionType;
        revision.author = this.author;
        revision.date = this.date;
        revision.customData = this.customData;
        return revision;
    }

    /**
     * @private
     */
    public getRange(updateRange?: boolean): (WCharacterFormat | WRowFormat | ElementBox)[] {
        if (this.ownerNode instanceof ParagraphWidget) {
            if (isNullOrUndefined(this.range) || isNullOrUndefined(updateRange) || updateRange ||
                (!isNullOrUndefined(this.owner) && !isNullOrUndefined(this.owner.editorProperties) &&
                    this.owner.editorProperties.hasChanges) || this.hasChanges) {
                this.range = this.ownerNode.getRevisionRange(this);
                this.hasChanges = false;
            }
            return this.range;
        } else {
            return this.ownerNode.getRevisionRange(this);
        }
    }
}

/**
 * Shared revision collection. The renderer stores DocxRevision. The editor stores Revision.
 * Both extend RevisionBase, so this is the type EditorProperties can hold.
 */
/**
 * @private
 */
export class RevisionCollectionBase {
    /**
     * @private
     */
    public changes: RevisionBase[] = [];

    /**
     * @private
     */
    public clear(): void {
        this.changes = [];
    }

    /**
     * @private
     */
    public destroy(): void {
        if (this.changes) {
            for (let i: number = 0; i < this.changes.length; i++) {
                this.changes[parseInt(i.toString(), 10)].destroy();
            }
            this.changes = [];
        }
    }
}

/**
 * Represents the revision collections in the document (renderer).
 * Stores DocxRevision only. The editor keeps its own RevisionCollection of Revision.
 */
/**
 * @private
 */
export class DocxRevisionCollection extends RevisionCollectionBase {
    /**
     * @private
     */
    public changes: DocxRevision[] = [];

    /**
     * @private
     */
    public clear(): void {
        this.changes = [];
    }

    /**
     * @private
     */
    public destroy(): void {
        if (this.changes) {
            for (let i: number = 0; i < this.changes.length; i++) {
                const revision: DocxRevision = this.changes[i as number];
                revision.destroy();
            }
            this.changes = [];
        }
    }
}

/**
 * @private
 */
export interface RevisionInfo {
    type: RevisionType
    color: string
}

/**
 * The RevisionHelperMethods class which holds revision helper methods.
 */
/**
 * @private
 */
export class RevisionHelperMethods {
    private documentHelper: DocxRenderer = undefined;
    /**
     * @private
     */
    public constructor(documentHelper: DocxRenderer) {
        this.documentHelper = documentHelper;
    }

    /**
     * @private
     * @returns {void}
     */
    public destroy(): void {
        this.documentHelper = undefined;
    }

    /**
     * @private
     */
    public retrieveRevisionByType(item: any, revisionToRetrieve: RevisionType): DocxRevision {
        for (let i: number = 0; i < item.revisionLength; i++) {
            if (item.revisions[i as number].revisionType === revisionToRetrieve) {
                return item.revisions[i as number];
            }
        }
        return undefined;
    }
    // moved form editor.ts file
    /**
     * @private
     */
    public insertRevision(item: ElementBox | WCharacterFormat | WRowFormat, type: RevisionType, author?: string, date?: string, spittedRange?: object[], skip?: boolean, parseRevisionId?: string): RevisionBase {
        if ((this.documentHelper.editorProperties.isRemoteAction && isNullOrUndefined(this.documentHelper.editorProperties.revisionData) && !this.documentHelper.parser.isPaste)) {
            return undefined;
        }
        let revisionId: string;
        if (isNullOrUndefined(spittedRange) && !isNullOrUndefined(this.documentHelper.editorProperties.revisionData) && this.documentHelper.editorProperties.revisionData.length > 0) {
            let newRevisionData: any = this.documentHelper.editorProperties.revisionData[0];
            author = newRevisionData.author;
            date = newRevisionData.date;
        }
        if (!isNullOrUndefined(parseRevisionId)) {
            revisionId = parseRevisionId;
        }
        author = !isNullOrUndefined(author) ? author : this.documentHelper.editorProperties.currentUser ? this.documentHelper.editorProperties.currentUser : 'Guest user';
        let currentDate: string = !isNullOrUndefined(date) ? date : LayoutHelperMethods.getUtcDate();
        this.documentHelper.editorProperties.revision = new DocxRevision(this.documentHelper, author, currentDate, this.getOwnerNodeForRevision(item));
        this.documentHelper.editorProperties.revision.revisionType = type;
        if (this.documentHelper.documentEditorSettings.revisionSettings && this.documentHelper.documentEditorSettings.revisionSettings.customData) {
            this.documentHelper.editorProperties.revision.customData = this.documentHelper.documentEditorSettings.revisionSettings.customData;
        }
        if (this.documentHelper.editorProperties.enableCollaborativeEditing && this.documentHelper.editorProperties.isRemoteAction && !isNullOrUndefined(revisionId) && revisionId != '') {
            this.documentHelper.editorProperties.revision.revisionID = revisionId;
        } else {
            this.documentHelper.editorProperties.revision.revisionID = Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15);
        }
        if (!isNullOrUndefined(spittedRange) && spittedRange.length > 0) {
            this.clearAndUpdateRevisions(spittedRange, this.documentHelper.editorProperties.revision, spittedRange.indexOf(item));
            this.documentHelper.editorProperties.isupdateCurrentTrackChanges = true;;
        }
        if (!isNullOrUndefined(item)) {
            if (item.getAllRevision().indexOf(this.documentHelper.editorProperties.revision) === -1) {
                item.addRevision(this.documentHelper.editorProperties.revision);
            }
        }
        if (this.documentHelper.editorProperties.isRemoteAction && this.documentHelper.parser.isPaste) {
            this.documentHelper.editorProperties.remotePasteRevision.push(this.documentHelper.editorProperties.revision);
        } else if (this.documentHelper.editorProperties.revision.getRange().length > 0 && !this.documentHelper.parser.isPaste) {
            // Above isPaste condition is used because when pasting the content with revision we need to create only the revision. Because widgets is not pushed in the DOM level.
            // So we will update the revision to the collection in the insert block internal method after the widgets are pushed into dom level.
            //this.updateRevisionCollection(revision); -  commented become this docxrender method call from paste action, so this code never execute
        }
        this.documentHelper.editorProperties.revisionItem = item;
        return this.documentHelper.editorProperties.revision;
    }
    // moved form editor.ts file
    /**
     * @private
     */
    private getOwnerNodeForRevision(item: WRowFormat | WCharacterFormat | ElementBox): ParagraphWidget | WCharacterFormat | WRowFormat {
        if (item instanceof ElementBox) {
            return item.paragraph.getSplitWidgets()[0] as ParagraphWidget;
        } else {
            return item;
        }
    }
    /**
     * Method help to clear previous revisions and include new revision at specified index
     *
     * @private
     * @param range - range of elements to be cleared
     * @param revision - revision to be inserted
     * @param index - index at which to be included in the revision range
     * @returns {void}
     */
    private clearAndUpdateRevisions(range: object[], revision: RevisionBase, index: number): void {
        //TODO: 
        // if (revision.getRange().filter(range => range instanceof WCharacterFormat)) {
        //     index += 1;
        // }
        for (let i: number = index; i < range.length; i++) {
            if (range[i] instanceof ElementBox || range[i] instanceof WCharacterFormat) {
                let currentElement: ElementBox = (range[i] as ElementBox);
                if (currentElement instanceof TextElementBox && currentElement.text === '') {
                    currentElement.removeRevision(currentElement.revisionLength - 1);
                    continue;
                }
                for (let j: number = 0; j < currentElement.revisionLength; j++) {
                    let currentRevision: RevisionBase = currentElement.getRevision(j);
                    if (this.compareTwoRevisions(currentRevision, revision)) {
                        currentElement.removeRevision(j);
                        currentElement.insertRevisionAt(j, revision);
                    }
                }
            }
        }
    }
    // moved form editor.ts file
    /**
    * @private
    */
    public compareTwoRevisions(revision: RevisionBase, compare: RevisionBase): boolean {
        if (revision.revisionType === compare.revisionType && revision.author === compare.author) {
            return true;
        }
        return false;
    }
    
}
