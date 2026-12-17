import { CheckboxSymbolOptions, CompatibilityMode } from '../base/types';
import { FormFillingMode, FormattingExceptions } from '../base/index';


/**
 *  Class DocumentEditorSettings
 */
/**
 * @private
 */
export class DocumentEditorSettingsModel {

    /**
     * Specifies the device pixel ratio for the image generated for printing.
     * > Increasing the device pixel ratio will increase the image file size, due to high resolution of image.
     */
    /**
     * @private
     */
    public printDevicePixelRatio?: number = 1;

    /**
     * Gets ot sets the collaborative editing settings.
     */
    /**
     * @private
     */
    public collaborativeEditingSettings: CollaborativeEditingSettingsModel = {
        roomName: '', editableRegionColor: '#22b24b', lockedRegionColor: '#f44336'
    };

    /**
     * Specifies whether the host should use the optimized (cached per font) text measuring logic or the regular one.
     * The renderer shares this value so the host can decide which measurer to create.
     *
     * @private
     */
    public get enableOptimizedTextMeasuring(): boolean {
        return this.optimizedTextMeasuring;
    }

    public set enableOptimizedTextMeasuring(value: boolean) {
        if (this.optimizedTextMeasuring === value) {
            return;
        }
        this.optimizedTextMeasuring = value;
        if (this.textMeasuringChanged) {
            this.textMeasuringChanged(value);
        }
    }

    private optimizedTextMeasuring: boolean = true;

    /**
     * Callback invoked by the renderer when `enableOptimizedTextMeasuring` changes, so the host can switch its measurer.
     *
     * @private
     */
    public textMeasuringChanged: (isOptimized: boolean) => void;

    /**
     * @private
     */
    public showBookmarks: boolean = false;

    /**
     * @private
     */
    public highlightEditableRanges: boolean = true

    /**
     * Gets or sets the comment settings.
     */
    /**
     * @private
     */
    public commentSettings: CommentSettingsModel = { highlightCommentsByAuthor: false };

    /**
     * @private
     */
    public searchHighlightColor: string = '#FFE97F';

    /**
     * Gets or sets the form field settings.
     */
    /**
     * @private
     */
    public formFieldSettings: FormFieldSettingsModel = { shadingColor: '#cfcfcf', applyShading: true, selectionColor: '#cccccc', formFillingMode: 'Popup' };

    /**
     * @private
     */
    public showHiddenMarks: boolean = false;

    /**
     * @private
     */
    public revisionSettings: RevisionSettingsModel = { customData: '', showCustomDataWithAuthor: false, revisionColors: ['#b5082e', '#0e76b1', '#bb00ff', '#c14f16', '#128317', '#881824', '#a26400', '#50565e'], insertRevisionColor: 'byAuthor', deleteRevisionColor: 'byAuthor', insertedRowColor: 'byAuthor', deletedRowColor: 'byAuthor' };

    /**
     * @private
     */
    public openAsyncSettings: OpenAsyncSettingsModel = { enable: false, initialPageLoadCount: 5, incrementalPageLoadCount: 3 };

    /**
     * @private
     */
    public defaultCheckBoxOption: CheckboxSymbolOptions = 'Tick';
    /**
     * @private
     */
    public allowHyphensInBookmarkNames: boolean = false;

}
/**
 * Class DocumentSettings
 */
/**
 * @private
 */
export class DocumentSettingsModel {

    /**
     * Gets or sets the compatibility mode of the current document.
     */
    /**
     * @private
     */
    public compatibilityMode: CompatibilityMode = 'Word2013';

}
/**
 * Interface for a class RevisionSettings
 */
/**
 * @private
 */
export interface RevisionSettingsModel {

    /**
     * Gets or sets the custom data value
     *
     * @default ''
     */
    customData?: string;

    /**
     * Gets or sets a boolean value indicating whether to show custom data along with author in the Track Changes pane.
     *
     * @default false
     *
     */
    showCustomDataWithAuthor?: boolean;

    /**
     * Gets or sets the array of colors used to render tracked revisions (insertions and deletions) in the document editor.
     *
     * Each author who makes a revision is assigned a color from this array in a round-robin fashion.
     * The first author receives the color at index 0, the second author receives the color at index 1, and so on.
     * When the number of authors exceeds the array length, the assignment wraps around to the beginning of the array.
     *
     * @default ['#b5082e', '#0e76b1', '#bb00ff', '#c14f16', '#128317', '#881824', '#a26400', '#50565e']
     */
    revisionColors?: string[];

    /**
     * Gets or sets the color value used for insert revisions for visual identification within the Document Editor.
     * The default value is 'byAuthor'.
     *
     * This property accepts either 'byAuthor' or a hexadecimal color value string (for example, '#0e76b1').
     * If the value is 'byAuthor', insert revisions (Insertion/MoveTo) are highlighted using the author-specific color.
     * Otherwise, insert revisions are highlighted using the color value specified for this property.
     *
     * > * Application-level only; not maintained in the DOCX file.
     *
     * @default 'byAuthor'
     * @returns {string}
     */
    insertRevisionColor?: string;

    /**
     * Gets or sets the color value used for delete revisions for visual identification within the Document Editor.
     * The default value is 'byAuthor'.
     *
     * This property accepts either 'byAuthor' or a hexadecimal color value string (for example, '#b5082e').
     * If the value is 'byAuthor', delete revisions (Deletion/MoveFrom) are highlighted using the author-specific color.
     * Otherwise, delete revisions are highlighted using the color value specified for this property.
     *
     * > * Application-level only; not maintained in the DOCX file.
     *
     * @default 'byAuthor'
     * @returns {string}
     */
    deleteRevisionColor?: string;

    /**
     * Gets or sets the background color used for inserted table-row for visual identification within the Document Editor.
     * The default value is 'byAuthor'.
     *
     * This property accepts either 'byAuthor' or a hexadecimal color value string (for example, '#0e76b1').
     * If the value is 'byAuthor', inserted row revisions (Insertion/MoveTo) use the author-specific color.
     * Otherwise, inserted row revisions use the color value specified for this property.
     *
     * > * Application-level only; not maintained in the DOCX file.
     *
     * > * The applied color is automatically tinted by 10% and used as the row background color to ensure visibility of inserted content within the row.
     *
     * @default 'byAuthor'
     * @returns {string}
     */
    insertedRowColor?: string;

    /**
     * Gets or sets the background color used for deleted table-row for visual identification within the Document Editor.
     * The default value is 'byAuthor'.
     *
     * This property accepts either 'byAuthor' or a hexadecimal color value string (for example, '#b5082e').
     * If the value is 'byAuthor', deleted row revisions (Deletion/MoveFrom) use the author-specific color.
     * Otherwise, deleted row revisions use the color value specified for this property.
     *
     * > * Application-level only; not maintained in the DOCX file.
     *
     * > * The applied color is automatically tinted by 10% and used as the row background color to ensure visibility of deleted content within the row.
     *
     * @default 'byAuthor'
     * @returns {string}
     */
    deletedRowColor?: string;

}
/**
 * Interface for a class FormFieldSettings
 */
/**
 * @private
 */
export interface FormFieldSettingsModel {

    /**
     * Gets or sets the form fields shading color.
     * You can customize shading color in application level, but cannot be exported in file level
     *
     * @default '#cfcfcf'
     */
    shadingColor?: string;

    /**
     * Gets or sets the whether apply shadings for field or not.
     *
     * @default true
     */
    applyShading?: boolean;

    /**
     * Gets or sets the field selection color.
     *
     * @default '#cccccc'
     */
    selectionColor?: string;

    /**
     * Gets or sets the form filling mode type.
     *
     * @default 'Popup'
     */
    formFillingMode?: FormFillingMode;

    /**
     * Gets or sets the formatting exception.
     *
     * @default []
     */
    formattingExceptions?: FormattingExceptions[];

}
/**
 * @private
 */
export interface CommentSettingsModel {

    /**
     * Gets or sets a value indicating whether comments from each author are highlighted using a color derived from the author's avatar.
     * These highlight colors are used only for visual identification within the editor and are not preserved when the document is exported.
     *
     * @default false
     * @aspType bool
     */
    highlightCommentsByAuthor?: boolean;

}
/**
 * Interface for a class CollaborativeEditingSettings
 */
/**
 * @private
 */
export interface CollaborativeEditingSettingsModel {

    /**
     * Gets or sets the collaborative editing room name.
     *
     * @default ''
     */
    roomName?: string;

    /**
     * Gets or sets the editable region color.
     */
    editableRegionColor?: string;

    /**
     * Gets or sets the locked region color.
     */
    lockedRegionColor?: string;

    /**
     * Gets or sets the timeout for syncing content in milliseconds.
     */
    saveTimeout?: number;

}
/**
 * Interface for a class OpenAsyncSettings
 */
/**
 * @private
 */
export interface OpenAsyncSettingsModel {

    /**
     * Gets or sets a value indicating whether to enable asynchronous page loading.
     *
     * @default false
     *
     * @remarks
     * This property is intended for UI interaction scenarios (document opening through the UI) only.
     * It does not affect the behavior of the `openAsync` API, which controls asynchronous
     * document loading at the API level.
     *
     * When asynchronous loading is in progress, user interactions with the document
     * are restricted until the required pages are fully loaded.
     *
     * @returns {boolean}
     */
    enable?: boolean;

    /**
     * Gets or sets the number of pages to be loaded initially during asynchronous document loading operation.
     *
     * @default 5
     * @returns {number}
     */
    initialPageLoadCount?: number;

    /**
     * Gets or sets the number of pages to be incrementally loaded after initial pages loaded, during asynchronous document loading operation.
     *
     * @default 3
     * @returns {number}
     */
    incrementalPageLoadCount?: number;

}
