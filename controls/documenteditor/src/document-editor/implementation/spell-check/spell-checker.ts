/* eslint-disable */
import {BaselineAlignment, BlockWidget, BodyWidget, BookmarkElementBox, Dictionary, ElementBox,ElementInfo, ErrorTextElementBox, FieldElementBox, FootNoteWidget, FootnoteElementBox, GroupShapeElementBox, HeaderFooterWidget, ImageElementBox, LineWidget, ListTextElementBox, Page, ParagraphWidget, Point, ShapeBase, ShapeElementBox, TableCellWidget, TableRowWidget, TableWidget, TextElementBox,TextWrappingStyle, Underline, WCharacterFormat, Widget } from '@syncfusion/ej2-docx-renderer';
import {  SfdtExport, TextPosition, TextSearch, TextExport, TextSearchResult, TextSearchResults, HelperMethods, WordSpellInfo, SpecialCharacterInfo, SpaceCharacterInfo, TextInLineInfo, ContextElementInfo, ErrorInfo } from '../index'
import { ServiceFailureArgs, XmlHttpRequestEventArgs, beforeXmlHttpRequestSend } from './../../index';
import { isNullOrUndefined, initializeTelemetryFeature } from '@syncfusion/ej2-base';
import { DocumentHelper, LayoutViewer } from '../viewer';

/**
 * @private
 * Local MatchResults interface for spell checker (overrides the one from layouter)
 */
interface LocalMatchResults {
    matches: RegExpExecArray[];
    elementInfo: Dictionary<TextElementBox, number>;
    textResults: TextSearchResults;
}

/**
 * The spell checker module
 */
export class SpellChecker {

    private langIDInternal: number = 0;
    /**
     * Specifies whether spell check has to be performed or not.
     */
    private enableSpellCheckInternal: boolean = true;
    /**
     * @private
     */
    /* eslint-disable @typescript-eslint/no-explicit-any */
    public uniqueSpelledWords: any 
  
    /**
     * Every time rendering text elementbox we are checking the key length of the uniqueSpelledWords object. This causes performance issue So optimizing it.
     */
    private uniqueSpelledWordsCount: number = 0;
    private spellSuggestionInternal: boolean = true;
    /**
     * @private
     */
   public errorWordCollection: Dictionary<string, ElementBox[]>;
    /**
     * @private
     */
    public uniqueWordsCollection: Dictionary<string, boolean> 
    /**
     * @private
     */
    public ignoreAllItems: string[] 
    /**
     * @private
     */
    public documentHelper: DocumentHelper;
    /**
     * @private
     */
    public currentContextInfo: ContextElementInfo;
    /**
     * @private
     */
    public uniqueKey: string = '';
    private leftPosition: number = 0;
    private topPosition: number = 0;
    private removeUnderlineInternal: boolean = false;
    private spellCheckSuggestion: string[];
    private combinedElements: TextElementBox[] = [];
    /**
     * @default 1000
     */
    private uniqueWordsCountInternal: number = 15000;
    /**
     * @private
     */
    public errorSuggestions: Dictionary<string, string[]>;

    private performOptimizedCheck: boolean = true;
    /**
     * @private
     */
    public handleErrorElements: ElementBox[] = [];
    /**
     * @private
     */
    public isChangeAll: boolean = false;
    /**
     * @private
     */
    public skipChangeDetection: boolean = false;
    private textSearchResults: TextSearchResults;
    private pageCacheIndex: number[] = [];

    private ignoreUppercaseInternal: boolean = false;
    private enableUserDictionaryInternal: boolean = false;
    /**
     * Gets a value indicating whether to ignore words written in uppercase during spell check.
     *
     * @aspType bool
     * @returns {boolean} Returns ignoreUppercase
     */
    public get ignoreUppercase(): boolean {
        return this.ignoreUppercaseInternal;
    }

     /**
      * Sets a value indicating whether to ignore words written in uppercase during spell check.
      *
      * @aspType bool
      */
    public set ignoreUppercase(value: boolean) {
        this.ignoreUppercaseInternal = value;
    }

    /**
     * Gets the boolean indicating whether user-specific dictionaries are enabled.
     *
     * If true, maintains a user-specific custom dictionary file for spell checking.
     * If false, maintains a common custom dictionary for all users.
     * 
     * @aspType bool
     * @returns {boolean} Returns enableUserDictionary
     */
    public get enableUserDictionary(): boolean {
        return this.enableUserDictionaryInternal;
    }
    /**
     * Sets the boolean indicating whether user-specific dictionaries are enabled.
     * 
     * If true, maintains a user-specific custom dictionary file for spell checking.
     * If false, maintains a common custom dictionary for all users.
     *
     * @aspType bool
     */
    public set enableUserDictionary(value: boolean) {
        this.enableUserDictionaryInternal = value;
        // Reset spell checker collections when switching users with user dictionary enabled
        // because spelling errors need to be re-evaluated based on the user's specific or custom dictionary
        this.documentHelper.triggerSpellCheck = true;
        this.resetSpellCheckState();
        this.viewer.updateScrollBars();
        this.documentHelper.triggerSpellCheck = false;
    }

    /**
     * Gets module name.
     */
    private getModuleName(): string {
        return 'SpellChecker';
    }

    /**
     * Gets the boolean indicating whether optimized spell check to be performed.
     *
     * @aspType bool
     * @returns {boolean} Returns enableOptimizedSpellCheck
     */
    public get enableOptimizedSpellCheck(): boolean {
        return this.performOptimizedCheck;
    }

    /**
     * Sets the boolean indicating whether optimized spell check to be performed.
     *
     * @aspType bool
     */
    public set enableOptimizedSpellCheck(value: boolean) {
        this.performOptimizedCheck = value;
    }

    /**
     * Gets the spell checked Unique words.
     *
     * @aspType int
     */
    public get uniqueWordsCount(): number {
        return isNullOrUndefined(this.uniqueWordsCountInternal) ? 0 : this.uniqueWordsCountInternal;
    }
    /**
     * Sets the spell checked Unique words.
     *
     * @aspType int
     */
    public set uniqueWordsCount(value: number) {
        this.uniqueWordsCountInternal = value;
    }

    /**
     * Gets the languageID.
     *
     * @aspType int
     */
    public get languageID(): number {
        return isNullOrUndefined(this.langIDInternal) ? 0 : this.langIDInternal;
    }
    /**
     * Sets the languageID.
     *
     * @aspType int
     */
    public set languageID(value: number) {
        this.langIDInternal = value;
    }
    /**
     * Getter indicates whether suggestion enabled.
     *
     * @aspType bool
     */
    public get allowSpellCheckAndSuggestion(): boolean {
        return this.spellSuggestionInternal;
    }
    /**
     * Setter to enable or disable suggestion
     *
     * @aspType bool
     */
    public set allowSpellCheckAndSuggestion(value: boolean) {
        this.spellSuggestionInternal = value;
    }
    /**
     * Getter indicates whether underline removed for mis-spelled word.
     *
     * @aspType bool
     */
    public get removeUnderline(): boolean {
        return this.removeUnderlineInternal;
    }
    /**
     * Setter to enable or disable underline for mis-spelled word
     *
     * @aspType bool
     */
    public set removeUnderline(value: boolean) {
        this.documentHelper.triggerElementsOnLoading = true;
        this.documentHelper.triggerSpellCheck = true;
        this.removeUnderlineInternal = value;
        this.documentHelper.owner.editorModule.reLayout(this.documentHelper.selection);
        this.documentHelper.triggerElementsOnLoading = false;
        this.documentHelper.triggerSpellCheck = false;
    }
    /**
     * Getter indicates whether spell check has to be performed or not.
     *
     * @aspType bool
     */
    public get enableSpellCheck(): boolean {
        return this.enableSpellCheckInternal;
    }
    /**
     * Setter to enable or disable spell check has to be performed or not
     *
     * @aspType bool
     */
    public set enableSpellCheck(value: boolean) {
        this.enableSpellCheckInternal = value;
        this.documentHelper.owner.editorModule.reLayout(this.documentHelper.selection);
    }

    public constructor(documentHelper: DocumentHelper) {
        initializeTelemetryFeature('SpellCheck', 'DOCXEditor');
        this.documentHelper = documentHelper;
        this.errorWordCollection = new Dictionary<string, ElementBox[]>();
        this.uniqueWordsCollection = new Dictionary<string, boolean>();
        this.errorSuggestions = new Dictionary<string, string[]>();
        this.ignoreAllItems = [];
        this.uniqueSpelledWords = {};
        if (!isNullOrUndefined(this.documentHelper) && !isNullOrUndefined(this.documentHelper.owner)) {
            this.textSearchResults = new TextSearchResults(this.documentHelper.owner);
            this.uniqueKey = this.documentHelper.owner.element.id + '_' + this.createGuid();
        }
    }
    private get viewer(): LayoutViewer {
        return this.documentHelper.owner.viewer;
    }
    /**
     * Method to manage replace logic
     *
     * @private
     */
    public manageReplace(content: string, dialogElement?: ElementBox, isChangeAll?: boolean): void {
        this.documentHelper.triggerSpellCheck = true;
        let exactText: string = '';
        let elementInfo: ElementInfo;
        if (!isNullOrUndefined(dialogElement) && dialogElement instanceof ErrorTextElementBox) {
            const exactText: string = (dialogElement as ErrorTextElementBox).text;
            const isInHeaderFooter: boolean = (dialogElement as ErrorTextElementBox).start.currentWidget.paragraph.isInHeaderFooter;
            if (isInHeaderFooter) {
                let paragraphInfo: any = this.documentHelper.selection.getParagraphInfo((dialogElement as ErrorTextElementBox).start);
                let endParagraphInfo: any = this.documentHelper.selection.getParagraphInfo((dialogElement as ErrorTextElementBox).end);
                const startIndex: string = this.documentHelper.selection.getHierarchicalIndex(paragraphInfo.paragraph, paragraphInfo.offset.toString());
                const endIndex: string = this.documentHelper.selection.getHierarchicalIndex(endParagraphInfo.paragraph, endParagraphInfo.offset.toString());
                this.documentHelper.selection.start = this.documentHelper.selection.getTextPosBasedOnLogicalIndex(startIndex);
                this.documentHelper.selection.end = this.documentHelper.selection.getTextPosBasedOnLogicalIndex(endIndex);
            } else {
                this.documentHelper.selection.start = (dialogElement as ErrorTextElementBox).start.clone();
                this.documentHelper.selection.end = (dialogElement as ErrorTextElementBox).end.clone();
            }
            if (content !== 'Ignore Once') {
                if(this.documentHelper.selection.start.paragraph.isFieldCodeBlock){
                    return;
                }
                content = this.manageSpecialCharacters(exactText, content);
                this.addRemovedElements(isChangeAll, dialogElement);
                this.documentHelper.owner.editorModule.insertTextInternal(content, true);
                this.documentHelper.selection.start.setPositionInternal(this.documentHelper.selection.end);
                this.documentHelper.clearSelectionHighlight();
                return;
            } else {
                this.currentContextInfo = { 'text': exactText, 'element': dialogElement };
            }
        }
        if (!isNullOrUndefined(this.currentContextInfo) && this.currentContextInfo.element instanceof ErrorTextElementBox && content !== 'Ignore Once') {
            const elementBox: ElementBox = this.currentContextInfo.element;
            exactText = (this.currentContextInfo.element as TextElementBox).text;
            this.documentHelper.selection.start = (elementBox as ErrorTextElementBox).start.clone();
            this.documentHelper.selection.end = (elementBox as ErrorTextElementBox).end.clone();
        } else {
            this.handleReplace(content);
        }
        if (content !== 'Ignore Once') {
            this.addRemovedElements(isChangeAll, dialogElement);
            this.documentHelper.owner.editorModule.insertTextInternal(content, true);
            if (isChangeAll && !isNullOrUndefined(this.currentContextInfo)) {
                this.removeErrorsFromCollection(this.currentContextInfo);
            }
            this.documentHelper.selection.start.setPositionInternal(this.documentHelper.selection.end);
            this.documentHelper.clearSelectionHighlight();
        }
        //this.documentHelper.owner.errorWordCollection.remove(content);
        this.documentHelper.triggerSpellCheck = false;
    }
    private addRemovedElements(isChangeAll: boolean, dialogElement: ElementBox) {
        if (!isChangeAll) {
            if (this.handleErrorElements.indexOf(dialogElement) === -1) {
                this.handleErrorElements.push(dialogElement);
            }
            let start: TextPosition = this.documentHelper.selection.start;
            let end: TextPosition = this.documentHelper.selection.end;
            if (!this.documentHelper.selection.isForward) {
                start = this.documentHelper.selection.end;
                end = this.documentHelper.selection.start;
            }
            let startElement: ElementBox = (start.currentWidget as LineWidget).getInline(start.offset, 0, false, true).element;
            const endElement: ElementBox = (end.currentWidget as LineWidget).getInline(end.offset, 0, false, true).element;
            while (true) {
                if (isNullOrUndefined(startElement)) {
                    break;
                }
                if (this.handleErrorElements.indexOf(startElement) === -1) {
                    this.handleErrorElements.push(startElement);
                }
                if (startElement === endElement) {
                    break;
                }
                startElement = startElement.nextNode;
            }
        }
    }
    /**
     * Method to handle replace logic
     *
     * @private
     */
    public handleReplace(content: string): void {
        let startPosition: TextPosition = this.documentHelper.selection.start;
        const offset: number = startPosition.offset;
        const startIndex: number = 0;
        const startInlineObj: ElementInfo = (startPosition.currentWidget as LineWidget).getInline(offset, startIndex, false, true);
        const startOffset: number = startInlineObj.element.line.getOffset(startInlineObj.element, 0) + startInlineObj.element.length;
        if (startOffset === offset) {
            this.retrieveExactElementInfo(startInlineObj);
        }
        const exactText: string = (startInlineObj.element as TextElementBox).text;

        const startPattern: RegExp = new RegExp('^[#\\@\\!\\~\\$\\%\\^\\&\\*\\(\\)\\-\\_\\+\\=\\{\\}\\[\\]\\:\\;\\"\'\\,\\<\\.\\>\\/\\?\\`\\s]+', 'g');
        let matches: RegExpExecArray[] = [];
        let matchInfo: RegExpExecArray;
        // eslint-disable  no-cond-assign
        while (!isNullOrUndefined(matchInfo = startPattern.exec(exactText))) {
            matches.push(matchInfo);
        }
        if (content === 'Ignore Once') {
            this.handleIgnoreOnce(startInlineObj);
            return;
        }
        startPosition.offset = offset - startInlineObj.index;
        if (!isNullOrUndefined(matches) && matches.length > 0) {
            startPosition.offset += matches[0].toString().length;
        }

        startPosition.location = this.documentHelper.owner.selectionModule.getPhysicalPositionInternal((startPosition.currentWidget as LineWidget), startPosition.offset, true);

        startPosition = this.documentHelper.owner.searchModule.textSearch.getTextPosition(startPosition.currentWidget as LineWidget, startPosition.offset.toString());
        //startPosition.location = this.owner.selection.getPhysicalPositionInternal(span.line, offset, true);
        startPosition.setPositionParagraph(startPosition.currentWidget as LineWidget, startPosition.offset);
        const index: number = (startPosition.offset + (startInlineObj.element as TextElementBox).length) - startPosition.offset;
        let endOffset: number = (startPosition.currentWidget as LineWidget).getOffset(startInlineObj.element, index);
        const lineWidget: LineWidget = startPosition.currentWidget as LineWidget;

        const endPattern: RegExp = new RegExp('[#\\@\\!\\~\\$\\%\\^\\&\\*\\(\\)\\-\\_\\+\\=\\{\\}\\[\\]\\:\\;\\"\'\\,\\<\\.\\>\\/\\?\\s\\`]+$', 'g');
        matches = [];
        // eslint-disable  no-cond-assign
        while (!isNullOrUndefined(matchInfo = endPattern.exec(exactText))) {
            matches.push(matchInfo);
        }
        if (!isNullOrUndefined(matches) && matches.length > 0) {
            endOffset -= matches[0].toString().length;
        }

        this.documentHelper.selection.end = this.documentHelper.owner.searchModule.textSearch.getTextPosition(lineWidget, endOffset.toString());

        this.documentHelper.selection.end.location = this.documentHelper.owner.selectionModule.getPhysicalPositionInternal((startPosition.currentWidget as LineWidget), endOffset, true);
        this.documentHelper.selection.end.setPositionParagraph(lineWidget, endOffset);
        this.currentContextInfo = { 'element': startInlineObj.element, 'text': (startInlineObj.element as TextElementBox).text };
    }

    /**
     * Method to retrieve exact element info
     *
     * @private
     */
    public retrieveExactElementInfo(startInlineObj: ElementInfo): void {
        const nextElement: ElementBox = startInlineObj.element.nextElement;
        if (!isNullOrUndefined(nextElement) && nextElement instanceof TextElementBox) {
            let nextTextElBox: TextElementBox = nextElement as TextElementBox;
            if (nextTextElBox.text.trim() != "") {
                startInlineObj.element = nextElement
            }
        }
    }

    /**
     * Method to handle to ignore error Once
     *
     * @private
     */
    public handleIgnoreOnce(startInlineObj: ElementInfo): void {
        if (this.documentHelper.owner && this.documentHelper.owner.editorModule) {
            this.documentHelper.owner.editor.initHistory('IgnoreOnce');
        }
        const textElement: TextElementBox = (startInlineObj.element as TextElementBox);
        // If text is split into multiple text elements, then we need to add ignoreOnceItems for all the text elements. So gets the start and end position of the text element and checks the same text exist which is in error element.
        if (!isNullOrUndefined(this.currentContextInfo) && this.currentContextInfo.element && this.currentContextInfo.element instanceof ErrorTextElementBox) {
            this.handleIgnoreOnceInternal(this.currentContextInfo.element, false);
        } else {
            const exactText: string = this.manageSpecialCharacters(textElement.text, undefined, true);
            if (textElement.ignoreOnceItems.indexOf(exactText) === -1) {
                textElement.ignoreOnceItems.push(exactText);
            }
            this.handleErrorElements.push(textElement);
        }
    }
    /**
     * Method to handle to ignore error Once intenral
     *
     * @private
     */
    public handleIgnoreOnceInternal(errorElement: ErrorTextElementBox, isundoing: boolean): void {
        const startPosition: TextPosition = errorElement.start;
        const endPosition: TextPosition = errorElement.end;
        const inlineObj: ElementInfo = (startPosition.currentWidget as LineWidget).getInline(startPosition.offset, 0, false, true);
        let startInlineObj: ElementBox = inlineObj.element;
        let endInlineObj: ElementBox = (endPosition.currentWidget as LineWidget).getInline(endPosition.offset, 0, false, true).element;
        this.handleErrorElements.push(errorElement);
        if (this.documentHelper.selection.start && this.documentHelper.selection.start.paragraph && !this.documentHelper.selection.start.paragraph.isInHeaderFooter) {
            while (true) {
                if ((startInlineObj as TextElementBox).text === "" || (startInlineObj as TextElementBox).text === " ") {
                    startInlineObj = startInlineObj.nextNode;
                    if (inlineObj.index > 0) {
                        inlineObj.index = inlineObj.index - 1;
                    }
                } else {
                    break;
                }
            }
            if (startInlineObj instanceof TextElementBox) {
                this.splitTextBoxElement(startInlineObj, inlineObj.index, errorElement.text.length + inlineObj.index);
            }
            const currentErrorElement: ElementBox = this.updateErroElement(errorElement);
            if (currentErrorElement && (currentErrorElement as TextElementBox).text === errorElement.text) {
                startInlineObj = currentErrorElement;
                endInlineObj = currentErrorElement;
            }
        }
        while (true) {
            while (startInlineObj instanceof BookmarkElementBox) {
                startInlineObj = startInlineObj.nextNode;
                if (isNullOrUndefined(startInlineObj)) {
                    break;
                }
            }
            if (!isNullOrUndefined(startInlineObj)) {
                const exactText: string = this.manageSpecialCharacters(errorElement.text, undefined, true);
                const textIndex: number = startInlineObj && (startInlineObj as TextElementBox).ignoreOnceItems && (startInlineObj as TextElementBox).ignoreOnceItems.indexOf(exactText);
                if (isundoing) {
                    if (textIndex !== -1) {
                        (startInlineObj as TextElementBox).ignoreOnceItems.splice(textIndex, 1);
                    }
                } else {
                    if (textIndex === -1) {
                        (startInlineObj as TextElementBox).ignoreOnceItems.push(exactText);
                    }
                    this.handleErrorElements.push(startInlineObj);
                }
                if (startInlineObj === endInlineObj) {
                    break;
                }
                startInlineObj = startInlineObj.nextNode;
            } else {
                break;
            }
        }
    }

    /**
     * Method to handle ignore all items
     *
     * @private
     */
    public handleIgnoreAllItems(contextElement?: ContextElementInfo): void {
        const contextItem: ContextElementInfo = (!isNullOrUndefined(contextElement)) ? contextElement : this.retriveText();
        const retrievedText: string = this.manageSpecialCharacters(contextItem.text, undefined, true);
        if (this.ignoreAllItems.indexOf(retrievedText) === -1) {
            this.ignoreAllItems.push(retrievedText);
            if(!isNullOrUndefined(contextItem.element)) {
                this.handleErrorCollection(contextItem.element as TextElementBox);
            }
            this.documentHelper.clearSelectionHighlight();
        }
    }

    /**
     * Method to handle dictionary
     *
     * @private
     */
    public handleAddToDictionary(contextElement?: ContextElementInfo): void {
        const contextItem: ContextElementInfo = (!isNullOrUndefined(contextElement)) ? contextElement : this.retriveText();
        const retrievedText: string = this.manageSpecialCharacters(contextItem.text, undefined, true);

        /* eslint-disable @typescript-eslint/no-explicit-any */
        this.callSpellChecker(this.languageID, retrievedText, false, false, true).then((data: any) => {
            if (!isNullOrUndefined(this.documentHelper)) {
                this.documentHelper.triggerSpellCheck = true;
                this.removeErrorsFromCollection(contextItem);
                this.ignoreAllItems.push(retrievedText);
                // Build casing variants to suppress: original, Capitalized (if lower), and UPPER
                const casingWords: string[] = [];
                const text: string = contextItem.text;
                if (!isNullOrUndefined(text) && text.length > 1) {
                    if (text === text.toLowerCase()) {
                        const formattedText: string = text.charAt(0).toUpperCase() + text.substring(1);
                        if (formattedText !== text) {
                            casingWords.push(formattedText);
                        }
                    }
                    const upperCaseText: string = text.toUpperCase();
                    if (upperCaseText !== text) {
                        casingWords.push(upperCaseText);
                    }
                }
                for (let i: number = 0; i < casingWords.length; i++) {
                    const word: string = casingWords[i];
                    if (this.ignoreAllItems.indexOf(word) === -1) {
                        this.ignoreAllItems.push(word);
                    }
                    if (this.errorWordCollection.containsKey(word)) {
                        const elements: ElementBox[] = this.errorWordCollection.get(word);
                        if (elements && elements.length > 0) {
                            this.removeErrorsFromCollection({ element: elements[0], text: word });
                        }
                    }
                }
                this.documentHelper.owner.editorModule.reLayout(this.documentHelper.selection, true);
                this.documentHelper.triggerSpellCheck = false;
            }
        });
    }

    private splitTextBoxElement(inline: ElementBox, startIndex: number, endIndex: number): ElementBox {
        if (this.documentHelper.docxRenderer && this.documentHelper.docxRenderer.editorProperties) {
            this.documentHelper.docxRenderer.editorProperties.skipChangeDetection = true;
        }
        let currentElement: ElementBox = inline;
        let node: ElementBox = inline;
        let index: number = inline.line.children.indexOf(node);
        let paragraph: ParagraphWidget = inline.paragraph;
        let textElement: TextElementBox;
        let indexCountForRevision: number = 0;
        if (startIndex > 0) {
            indexCountForRevision += 1;
            textElement = new TextElementBox();
            textElement.characterFormat.copyFormat(inline.characterFormat);
            if(!isNullOrUndefined(inline.contentControlProperties)){
                textElement.contentControlProperties = inline.contentControlProperties;
            }
            textElement.line = inline.line;
            textElement.text = (inline as TextElementBox).text.substr(startIndex, endIndex - startIndex);
            textElement.isRightToLeft = inline.isRightToLeft;
            this.updateErrorCollectionForSplitElement((inline as TextElementBox), textElement, startIndex);
            index++;
            node.line.children.splice(index, 0, textElement);
            this.documentHelper.owner.editorModule.updateRevisionForFormattedContent(inline, textElement, indexCountForRevision);
            // currentElement = textElement;
            inline.isWidthUpdated = false;
        }
        if (endIndex < node.length) {
            indexCountForRevision += 1;
            textElement = new TextElementBox();
            textElement.characterFormat.copyFormat(inline.characterFormat);
            if(!isNullOrUndefined(inline.contentControlProperties)){
                textElement.contentControlProperties = inline.contentControlProperties;
            }
            textElement.text = (node as TextElementBox).text.substring(endIndex);
            textElement.line = inline.line;
            this.updateErrorCollectionForSplitElement((inline as TextElementBox), textElement, endIndex);
            textElement.isRightToLeft = inline.isRightToLeft;
            index++;
            node.line.children.splice(index, 0, textElement);
            this.documentHelper.owner.editorModule.updateRevisionForFormattedContent(inline, textElement, indexCountForRevision);
            inline.isWidthUpdated = false;                    
        }
        if (startIndex === 0) {
            (inline as TextElementBox).text = (inline as TextElementBox).text.substr(0, endIndex);
        } else {
            (inline as TextElementBox).text = (inline as TextElementBox).text.substr(0, startIndex);
        }
        const isEmptySelection: boolean = this.documentHelper.owner.editorHistoryModule &&
        this.documentHelper.owner.editorHistoryModule.currentBaseHistoryInfo ? this.documentHelper.owner.editorHistoryModule.currentBaseHistoryInfo.isEmptySelection : false;       
        this.documentHelper.owner.docxRenderer.layout.reLayoutParagraph(paragraph, inline.line.indexInOwner, 0, false, false, isEmptySelection);
        if (this.documentHelper.docxRenderer && this.documentHelper.docxRenderer.editorProperties) {
            this.documentHelper.docxRenderer.editorProperties.skipChangeDetection = true;
        }
        return currentElement;
    }

    private updateErroElement(errorElement: ErrorTextElementBox): TextElementBox {
        const startPosition: TextPosition = errorElement.start;
        const endPosition: TextPosition = errorElement.end;
        for (let i: number =0; i < (startPosition.currentWidget as LineWidget).children.length; i++) {
            const errorCollection = ((startPosition.currentWidget as LineWidget).children[i] as TextElementBox).errorCollection;
            if (errorCollection && errorCollection.indexOf(errorElement) === 0) {
                return (startPosition.currentWidget as LineWidget).children[i] as TextElementBox;
            }
        }
        return null;
    }
    /**
     * Method to append/remove special characters
     *
     * @private
     */

    public manageSpecialCharacters(exactText: string, replaceText: string, isRemove?: boolean): string {
        if (!isNullOrUndefined(exactText)) {
            let isRemoveSpecChar: boolean = false;
            if (isNullOrUndefined(replaceText)) {
                isRemoveSpecChar = true;
                replaceText = exactText;
            }

            const pattern: RegExp = new RegExp('^[#\\@\\!\\$\\%\\^\\&\\*\\(\\)\\-\\_\\+\\=\\{\\}\\[\\]\\:\\;\\"\\”\'\\,\\<\\.\\>\\/\\?\\`\\s\\’]+', 'g');
            let matches: RegExpExecArray[] = [];
            let matchInfo: RegExpExecArray;
            // eslint-disable  no-cond-assign
            while (!isNullOrUndefined(matchInfo = pattern.exec(exactText))) {
                matches.push(matchInfo);
            }

            if (matches.length > 0) {
                for (let i: number = 0; i < matches.length; i++) {
                    /* eslint-disable @typescript-eslint/no-explicit-any */
                    const match: any[] = matches[i];
                    replaceText = (!isRemove) ? match[0] + replaceText : replaceText.replace(match[0], '');
                }
            }

            const endPattern: RegExp = new RegExp('[#\\@\\!\\$\\%\\^\\&\\*\\(\\)\\-\\_\\+\\=\\{\\}\\[\\]\\:\\;\\"\\”\'\\,\\<\\>\\/\\?\\s\\`\\’]+$', 'g');
            matches = [];
            let originalText: string = replaceText;
            if (!isRemove) {
                originalText = exactText;
            }
            // eslint-disable  no-cond-assign
            while (!isNullOrUndefined(matchInfo = endPattern.exec(originalText))) {
                matches.push(matchInfo);
            }

            if (matches.length > 0) {
                for (let i: number = 0; i < matches.length; i++) {
                    /* eslint-disable @typescript-eslint/no-explicit-any */
                    const match: any = matches[i];
                    replaceText = (!isRemove) ? replaceText + match[0] : replaceText.slice(0, match.index);
                }
            }
            // if the text contains zero width characters, remove them.
            const zeroWidthPattern: RegExp = /[\u200B-\u200D\uFEFF]/g;
            replaceText = replaceText.replace(zeroWidthPattern, '');
        }

        return replaceText;
    }
    /**
     * Method to remove errors
     *
     * @private
     */
    public removeErrorsFromCollection(contextItem: ContextElementInfo): void {
        if (!isNullOrUndefined(contextItem.text) && this.errorWordCollection.containsKey(contextItem.text)) {
            const textElement: ElementBox[] = this.errorWordCollection.get(contextItem.text);
            if (textElement.indexOf(contextItem.element) >= 0) {
                textElement.splice(textElement.indexOf(contextItem.element), 1);
            }
            if (textElement.length === 0) {
                this.errorWordCollection.remove(contextItem.text);
            }
        }
    }

    /**
     * Method to retrieve exact text
     *
     * @private
     */
    public retriveText(): ContextElementInfo {
        let exactText: string;
        let currentElement: ElementBox;
        if (!isNullOrUndefined(this.currentContextInfo) && this.currentContextInfo.element instanceof ErrorTextElementBox) {
            currentElement = this.currentContextInfo.element;
            exactText = (this.currentContextInfo.element as TextElementBox).text;
            this.documentHelper.selection.start = (currentElement as ErrorTextElementBox).start.clone();
            this.documentHelper.selection.end = (currentElement as ErrorTextElementBox).end.clone();
        } else {
            const startPosition: TextPosition = this.documentHelper.selection.start;
            const offset: number = startPosition.offset;
            const startIndex: number = 0;
            const startInlineObj: ElementInfo = (startPosition.currentWidget as LineWidget).getInline(offset, startIndex);
            currentElement = startInlineObj.element;
            exactText = (startInlineObj.element as TextElementBox).text;
        }

        return { 'text': exactText, 'element': currentElement };
    }
    /**
     * Method to handle suggestions
     *
     * @private
     */
    /* eslint-disable @typescript-eslint/no-explicit-any */
    public handleSuggestions(allsuggestions: any): string[] {
        this.spellCheckSuggestion = [];
        if (allsuggestions.length === 0) {
            this.spellCheckSuggestion.push(this.documentHelper.owner.contextMenuModule.locale.getConstant('Add to Dictionary'));
        } else {

            allsuggestions = (allsuggestions.length > 3 ) ? this.constructInlineMenu(allsuggestions) : allsuggestions;
            this.spellCheckSuggestion.push(this.documentHelper.owner.contextMenuModule.locale.getConstant('Add to Dictionary'));
        }
        /* eslint-disable @typescript-eslint/no-explicit-any */
        const spellSuggestion: any = [];
        if (this.spellCheckSuggestion.length > 0) {
            for (const str of this.spellCheckSuggestion) {
                spellSuggestion.push(
                    {
                        text: str,
                        id: this.documentHelper.owner.element.id + '_contextmenu_otherSuggestions_spellcheck_' + (str === this.documentHelper.owner.contextMenuModule.locale.getConstant('Add to Dictionary') ? 'Add to Dictionary': str),
                        iconCss: ''
                    });

            }
        }

        return spellSuggestion;
    }

    /**
     * Method to check whether text element has errors
     *
     * @private
     */
    public checktextElementHasErrors(text: string, element: TextElementBox, left: number): ErrorInfo {
        let hasError: boolean = false;
        const erroElements: any[] = [];
        text = text.replace(/[\s]+/g, '');
        if (!isNullOrUndefined(element.errorCollection) && element.errorCollection.length > 0) {

            if (!this.documentHelper.isScrollHandler && (element.isChangeDetected || element.paragraph.isChangeDetected) && !element.istextCombined) {
                this.updateStatusForGlobalErrors(element.errorCollection, element);
                element.errorCollection = [];
                element.isChangeDetected = true;
                return { 'errorFound': hasError, 'elements': erroElements };
            }
            for (let i: number = 0; i < element.errorCollection.length; i++) {
                if (this.handleErrorCollection(element.errorCollection[i])) {
                    hasError = true;
                    erroElements.push(element.errorCollection[i]);
                }
            }
        } else if (!this.documentHelper.isScrollHandler && element.paragraph.isChangeDetected) {
            element.isChangeDetected = true;
        } else if (!element.isChangeDetected) {
            if (this.handleErrorCollection(element)) {
                hasError = true;
                erroElements.push(element);
            } else if (!this.enableUserDictionary && !isNullOrUndefined(element.currentUser)) {
                // Set isChangeDetected to true since the enableUserDictionary property changed from true to false,
                // so we need to re-evaluate the word
                element.isChangeDetected = true;
                element.currentUser = undefined;
            } else if (this.enableUserDictionary && element.currentUser !== (this.documentHelper.owner.currentUser === '' ? 'Guest user' : this.documentHelper.owner.currentUser)) {
                // Set isChangeDetected to true since the enableUserDictionary property changed from false to true or the user is switched,
                // so we need to re-evaluate the word
                element.isChangeDetected = true;
                element.currentUser = this.documentHelper.owner.currentUser === '' ? 'Guest user' : this.documentHelper.owner.currentUser;
            }
        }
        // If the user-specific dictionary is enabled and the current user is not defined, set the current user
        if ((this.enableUserDictionary && isNullOrUndefined(element.currentUser))) {
            element.currentUser = this.documentHelper.owner.currentUser === '' ? 'Guest user' : this.documentHelper.owner.currentUser;
        }
        return { 'errorFound': hasError, 'elements': erroElements };
    }

    private updateStatusForGlobalErrors(erroElements: ErrorTextElementBox[], parentElement: ElementBox): void {
        if (erroElements.length > 0) {
            for (let i: number = 0; i < erroElements.length; i++) {
                const exactText: string = this.manageSpecialCharacters(erroElements[i].text, undefined, true);
                if (this.errorWordCollection.containsKey(exactText)) {
                    const elements: ElementBox[] = this.errorWordCollection.get(exactText);
                    for (let j: number = 0; j < elements.length; j++) {
                        if (elements[j] instanceof ErrorTextElementBox && elements[j] === erroElements[i]) {
                            elements[j].isChangeDetected = true;

                            (elements[j] as ErrorTextElementBox).start.offset = parentElement.line.getOffset((parentElement as TextElementBox).istextCombined ? this.getCombinedElement(parentElement) : parentElement, 0);
                            elements[j].line = parentElement.line;
                            break;
                        }
                    }
                }
            }
        }
    }

    /**
     * Method to handle document error collection.
     *
     * @param {string} errorInElement
     * @private
     */
    public handleErrorCollection(errorInElement: TextElementBox): boolean {
        const errors: Dictionary<string, ElementBox[]> = this.errorWordCollection;
        const exactText: string = this.manageSpecialCharacters(errorInElement.text, undefined, true);
        if (errors.containsKey(exactText) && errorInElement.length > 1) {
            const ignoreAllIndex: number = this.ignoreAllItems.indexOf(exactText);
            if (ignoreAllIndex > -1) {
                if (errors.containsKey(exactText)) {
                    errors.remove(exactText);
                }
                return false;
            }
            return true;
        }

        return false;
    }
    /* eslint-disable @typescript-eslint/no-explicit-any */
    private constructInlineMenu(inlineSuggestion: any[]): any[] {
        for (let i: number = inlineSuggestion.length - 1; i > 0; i--) {
            if (inlineSuggestion.length > 3) {
                this.spellCheckSuggestion.push(inlineSuggestion[i]);
                inlineSuggestion.pop();
            }
        }

        return inlineSuggestion;
    }
    /**
     * Method to retrieve error element text
     *
     * @private
     */
    public findCurretText(): ContextElementInfo {
        const insertPosition: TextPosition = this.documentHelper.selection.start;
        /* eslint-disable @typescript-eslint/no-explicit-any */
        let element: any;
        /* eslint-disable @typescript-eslint/no-explicit-any */
        let inlineObj: any = insertPosition.currentWidget.getInline(this.documentHelper.selection.start.offset, 0);
        let text: string;
        // If selection is in header/footer prefer header/footer error element
        if (!isNullOrUndefined(inlineObj) && !isNullOrUndefined(inlineObj.element) && !isNullOrUndefined(insertPosition.currentWidget) && insertPosition.currentWidget.paragraph && insertPosition.currentWidget.paragraph.isInHeaderFooter && !(inlineObj.element instanceof ImageElementBox)) {
            const errorWords: Dictionary<string, ElementBox[]> = this.errorWordCollection;
            const currentWord: string = this.getErrorWordText((inlineObj.element as TextElementBox).text);
            const exactKey: string = this.manageSpecialCharacters(currentWord, undefined, true);
            if (errorWords.length > 0) {
                const errorElements: ElementBox[] = errorWords.get(exactKey);
                if (!isNullOrUndefined(errorElements)) {
                    for (let elementIndex: number = 0; elementIndex < errorElements.length; elementIndex++) {
                        const collectionElement: ElementBox = errorElements[elementIndex];
                        if (collectionElement instanceof ErrorTextElementBox) {
                            if (!isNullOrUndefined((collectionElement as ErrorTextElementBox).start.paragraph) && (collectionElement as ErrorTextElementBox).start.paragraph.isInHeaderFooter) {
                                if ((collectionElement as ErrorTextElementBox).start && (collectionElement as ErrorTextElementBox).end && (collectionElement as ErrorTextElementBox).start.offset <= insertPosition.offset && (collectionElement as ErrorTextElementBox).end.offset >= insertPosition.offset) {
                                    return { 'text': (collectionElement as ErrorTextElementBox).text, 'element': collectionElement };
                                }
                            }
                        } else if (collectionElement instanceof TextElementBox) {
                            if (collectionElement.line && collectionElement.line.paragraph && collectionElement.line.paragraph.isInHeaderFooter) {
                                const matchResults: LocalMatchResults = this.getMatchedResultsFromElement(collectionElement);
                                const results: TextSearchResults = matchResults.textResults;
                                const markIndex: number = (collectionElement.isChangeDetected && !isNullOrUndefined((collectionElement as ErrorTextElementBox).start)) ? (collectionElement as ErrorTextElementBox).start.offset : collectionElement.line.getOffset(collectionElement, 0);
                                this.documentHelper.owner.searchModule.textSearch.updateMatchedTextLocation(matchResults.matches, results, matchResults.elementInfo, 0, collectionElement, false, null, markIndex);
                                for (let resultIndex: number = 0; resultIndex < results.length; resultIndex++) {
                                    const errorElement: ErrorTextElementBox = this.createErrorElementWithInfo(results.innerList[resultIndex], collectionElement);
                                    if (errorElement.start && errorElement.end && errorElement.start.paragraph.isInHeaderFooter) {
                                        if (errorElement.start.offset <= insertPosition.offset && errorElement.end.offset >= insertPosition.offset) {
                                            return { 'text': errorElement.text, 'element': errorElement };
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }
        if (!isNullOrUndefined(inlineObj.element)) {
            if (!isNullOrUndefined(inlineObj.element.errorCollection) && inlineObj.element.errorCollection.length > 0) {
                for (let i: number = 0; i < inlineObj.element.errorCollection.length; i++) {
                    const errorElement: ErrorTextElementBox = inlineObj.element.errorCollection[i];
                    // If the cursor is in error element, then we need to retrieve the text from that error element.
                    if (errorElement.start.isExistBefore(this.documentHelper.selection.start) && errorElement.end.isExistAfter(this.documentHelper.selection.start)) {
                        text = errorElement.text;
                        element = errorElement;
                        break;
                    }
                }
            } else {
                text = inlineObj.element.text;
                element = inlineObj.element;
            }
            if (text === ' ') {
                inlineObj = insertPosition.currentWidget.getInline(this.documentHelper.selection.start.offset + 1, 0);
                text = inlineObj.element.text;
            }
        }

        return { 'text': text, 'element': element };
    }
    private addErrorCollection(text: string, elementToCompare: ElementBox, suggestions: string[]): void {
        text = this.manageSpecialCharacters(text, undefined, true);
        if (this.errorWordCollection.containsKey(text)) {
            const errorElements: ElementBox[] = this.errorWordCollection.get(text);
            if (elementToCompare instanceof ErrorTextElementBox) {
                if (!this.compareErrorTextElement(elementToCompare, errorElements)) {
                    errorElements.push(elementToCompare);
                }
            } else if (elementToCompare instanceof TextElementBox) {
                if (!this.compareTextElement(elementToCompare, errorElements)) {
                    errorElements.push(elementToCompare);
                }
            }
        } else {
            if (!isNullOrUndefined(suggestions) && suggestions.length > 0) {
                this.errorSuggestions.add(text, suggestions);
            }
            this.errorWordCollection.add(text, [elementToCompare]);
            if (!this.uniqueWordsCollection.containsKey(text)) {
                this.uniqueWordsCollection.add(text, true);
            }
        }
    }
    /**
     * Updates the error collection when a new error element is created.
     * If an existing error element with matching offsets is found, it is replaced.
     */
    private updateErrorCollection(text: string, elementToCompare: ErrorTextElementBox) {
        let isChanged: boolean = false;
        if (this.errorWordCollection.containsKey(text)) {
            const errorElements: ElementBox[] = this.errorWordCollection.get(text);
            if (elementToCompare instanceof ErrorTextElementBox && errorElements.length > 0) {
                for (let i = 0; i < errorElements.length; i++) {
                    const currentElement: ErrorTextElementBox = errorElements[i]  as ErrorTextElementBox;
                    if (currentElement instanceof ErrorTextElementBox) {
                        if (elementToCompare.start.offset === currentElement.start.offset &&
                        elementToCompare.end.offset === currentElement.end.offset) {
                            this.removeErrorsFromCollection({ 'element': errorElements[i], 'text': text });
                            isChanged = true;
                        }
                    }
                }
                if (isChanged) {
                    errorElements.push(elementToCompare);
                }
            }
        }
    }
    /**
     * Method to retrieve error text if text is not matched with error word collection
     *
     * @private
     */
    public getErrorWordText (text: string): string {
        const start: TextPosition = this.documentHelper.selection.start.clone();
        const end: TextPosition = this.documentHelper.selection.end.clone();
        this.documentHelper.selection.isModifyingSelectionInternally = true;
        this.documentHelper.selection.selectCurrentWord();
        let currentWord: string = this.documentHelper.selection.text;
        let exactData: string = this.manageSpecialCharacters(currentWord, undefined, true);
        if (!isNullOrUndefined(exactData) && this.errorWordCollection.containsKey(exactData)) {
            currentWord = exactData;
        } else {
            currentWord = text;
        }
        this.documentHelper.selection.selectRange(start, end);
        this.documentHelper.selection.isModifyingSelectionInternally = false;
        return currentWord;
    }
    private addCorrectWordCollection(text: string): void {
        text = this.manageSpecialCharacters(text, undefined, true);
        if (!this.uniqueWordsCollection.containsKey(text)) {
            this.uniqueWordsCollection.add(text, false);
        }
    }
    /**
     * @private
     */
    public isInUniqueWords(text: string): boolean {
        text = text.replace(/[\s]+/g, '');
        return this.uniqueWordsCollection.containsKey(text);
    }
    /**
     * @private
     */
    public isErrorWord(text: string): boolean {
        text = text.replace(/[\s]+/g, '');
        return this.uniqueWordsCollection.get(text);
    }
    /**
     * @private
     */
    public isCorrectWord(text: string): boolean {
        text = text.replace(/[\s]+/g, '');
        return !this.uniqueWordsCollection.get(text);
    }

    private compareErrorTextElement(errorElement: ErrorTextElementBox, errorCollection: ElementBox[]): boolean {
        const copyElement: ElementBox[] = [];
        let isChanged: boolean = false;
        for (let i: number = 0; i < errorCollection.length; i++) {
            copyElement.push(errorCollection[i]);
        }
        const length: number = errorCollection.length;
        for (let i: number = 0; i < length; i++) {
            if (copyElement[i] instanceof ErrorTextElementBox) {
                if (copyElement[i].isChangeDetected) {
                    const exactText: string = this.manageSpecialCharacters((copyElement[i] as TextElementBox).text, undefined, true);
                    isChanged = true;

                    this.removeErrorsFromCollection({ 'element': copyElement[i], 'text': exactText });
                } else {
                    const currentElement: ErrorTextElementBox = copyElement[i] as ErrorTextElementBox;

                    if (errorElement.start.offset === currentElement.start.offset && errorElement.end.offset === currentElement.end.offset && currentElement === errorElement) {
                        return true;
                    }
                }
            }
        }

        if (isChanged) {

            this.errorWordCollection.add(this.manageSpecialCharacters(errorElement.text, undefined, true), [errorElement]);
        }

        return false;
    }

    /**
     * Method to compare text elements
     *
     * @private
     */
    public compareTextElement(errorElement: TextElementBox, errorCollection: ElementBox[]): boolean {
        for (let i: number = 0; i < errorCollection.length; i++) {
            if (errorCollection[i] instanceof TextElementBox) {
                const currentElement: TextElementBox = errorCollection[i] as TextElementBox;
                if (currentElement === errorElement) {
                    return true;
                }
            }
        }

        return false;
    }

    /**
     * Method to handle Word by word spell check
     *
     * @private
     */

    public handleWordByWordSpellCheck(jsonObject: any, elementBox: TextElementBox, left: number, top: number, underlineY: number, baselineAlignment: BaselineAlignment, isSamePage: boolean, currentText?: string): void {
        if (isNullOrUndefined(currentText))
        {
            currentText = elementBox.text;
        }
        if (jsonObject.HasSpellingError && isSamePage) {
            this.addErrorCollection(currentText, elementBox, jsonObject.Suggestions);
            if (currentText.trim() === elementBox.text.trim()) {
                const backgroundColor: string = (elementBox.line.paragraph.containerWidget instanceof TableCellWidget) ? (elementBox.line.paragraph.containerWidget as TableCellWidget).cellFormat.shading.backgroundColor : this.documentHelper.backgroundColor;
                this.renderWavyLine(elementBox, left, top, underlineY, '#FF0000', 'Single', baselineAlignment, backgroundColor);
                elementBox.isSpellChecked = true;
            }
        } else {
            this.addCorrectWordCollection(currentText);
            elementBox.isSpellChecked = true;
        }
    }

    /**
     * Method to check errors for combined elements
     *
     * @private
     */

    public checkElementCanBeCombined(elementBox: TextElementBox, underlineY: number, beforeIndex: number, callSpellChecker: boolean, textToCombine?: string, isNext?: boolean, isPrevious?: boolean, canCombine?: boolean): boolean {
        let currentText: string = isNullOrUndefined(textToCombine) ? '' : textToCombine;
        let isCombined: boolean = isNullOrUndefined(canCombine) ? false : canCombine;
        const checkPrevious: boolean = !isNullOrUndefined(isPrevious) ? isPrevious : true;
        const checkNext: boolean = !isNullOrUndefined(isNext) ? isNext : true;
        const line: LineWidget = this.documentHelper.selection.getLineWidget(elementBox, 0);
        const index: number = line.children.indexOf(elementBox);
        let prevText: string = elementBox.text;
        if (this.combinedElements.indexOf(elementBox) === -1) {
            elementBox.isChangeDetected = false;
            this.combinedElements.push(elementBox);
        }
        const difference: number = (isPrevious) ? 0 : 1;
        let prevCombined: boolean = false;
        let isPrevField: boolean = false;
        const forbiddenChars: any = /[#@!$%^&*()\-_\+=\{\}\[\]:;"”',<>\/?\s`’\\]/;
        const boundaryRegexStart: RegExp = new RegExp(`^${forbiddenChars.source}+`);
        const boundaryRegexEnd: RegExp = new RegExp(`${forbiddenChars.source}+$`);
        if (elementBox.text !== '\v') {
            if (checkPrevious) {
                let textElement: TextElementBox = undefined;
                for (let i: number = index - difference; i >= 0; i--) {
                    textElement = line.children[i] as TextElementBox;
                    if (!isNullOrUndefined(textElement) && textElement.revisionLength > 0 && textElement.getRevision(0).revisionType === "Deletion") {
                        break;
                    }
                    const prevTextCheck: boolean = !boundaryRegexStart.test(prevText) && !boundaryRegexEnd.test(textElement.text);
                    if (textElement instanceof TextElementBox && !isPrevField && !(textElement instanceof FootnoteElementBox)) {
                        if (prevText.indexOf(' ') !== 0 && textElement.text.lastIndexOf(' ') !== textElement.text.length - 1 &&
                        prevText.indexOf('\t') !== 0 && textElement.text.lastIndexOf('\t') !== textElement.text.length - 1 &&
                        prevText.indexOf('[') !== 0 && textElement.text.lastIndexOf('[') !== textElement.text.length - 1 &&
                        prevText.indexOf(']') !== 0 && textElement.text.lastIndexOf(']') !== textElement.text.length - 1 &&
                            prevTextCheck) {
                            prevCombined = !isNullOrUndefined(textToCombine) ? true : false;
                            currentText = textElement.text + currentText;
                            prevText = textElement.text;
                            isPrevField = false;
                            if (this.combinedElements.indexOf(textElement) === -1) {
                                this.combinedElements.push(textElement);
                            }
                            isCombined = true;
                        } else if (!isNullOrUndefined(textElement)) {
                            textElement = textElement.nextElement as TextElementBox;
                            break;
                        }
                    } else if (textElement instanceof FieldElementBox && textElement.fieldType !== 1) {
                        isPrevField = true;
                    }
                }
                const currentElement: TextElementBox = (isCombined) ? textElement : elementBox;
                if (this.lookThroughPreviousLine(currentText, prevText, currentElement, underlineY, beforeIndex)) {
                    this.combinedElements.length = 0;
                    return true;
                }
            }
            if (!(elementBox instanceof FootnoteElementBox)) {
                if (isPrevious) {
                    currentText = (prevCombined) ? currentText : elementBox.text + currentText;
                } else {
                    currentText += elementBox.text;
                }
            }
            isPrevField = false;
            let nextText: string = elementBox.text;
            if (checkNext) {
                let canCombine: boolean = false;
                let element: TextElementBox = undefined;
                for (let i: number = index + 1; i < line.children.length; i++) {
                    element = (line.children[i] as TextElementBox);
                    if (!isNullOrUndefined(element) && element.revisionLength > 0 && element.getRevision(0).revisionType === "Deletion") {
                        break;
                    }
                    const nextTextCheck: boolean = !boundaryRegexEnd.test(nextText) && !boundaryRegexStart.test(element.text);
                    if (element instanceof TextElementBox && !isPrevField && !(element instanceof FootnoteElementBox)) {
                        if (nextText.lastIndexOf(' ') !== nextText.length - 1 && element.text.indexOf(' ') !== 0 &&
                        nextText.lastIndexOf('\t') !== nextText.length - 1 && element.text.indexOf('\t') !== 0 &&
                        nextText.lastIndexOf('[') !== nextText.length - 1 && element.text.indexOf('[') !== 0 &&
                        nextText.lastIndexOf(']') !== nextText.length - 1 && element.text.indexOf(']') !== 0 &&
                            nextTextCheck) {
                            currentText += element.text;
                            nextText = element.text;
                            isPrevField = false;
                            this.combinedElements.push(element);
                            canCombine = true;
                            isCombined = true;
                        } else if (!isNullOrUndefined(element)) {
                            element = element.previousElement as TextElementBox;
                            break;
                        }
                    } else if (element instanceof FieldElementBox && element.fieldType !== 2) {
                        isPrevField = true;
                    }
                }
                const currentElement: TextElementBox = (canCombine) ? element : elementBox;

                if (currentElement.text !== '\f' && currentElement.text !== String.fromCharCode(14) && this.lookThroughNextLine(currentText, prevText, currentElement, underlineY, beforeIndex)) {
                    this.combinedElements.length = 0;
                    return true;
                }
            }
        }

        if (isCombined && callSpellChecker && !this.checkCombinedElementsBeIgnored(this.combinedElements, currentText)) {
            if (isPrevious || isNext) {
                for (let i: number = 0; i < this.combinedElements.length; i++) {
                    this.combinedElements[i].isChangeDetected = false;
                    if (i !== 0) {
                        this.combinedElements[i].istextCombined = true;
                        this.combinedElements[i].errorCollection = this.combinedElements[0].errorCollection;
                    }
                }
            } else {
                for (let i: number = 0; i < this.combinedElements.length; i++) {
                    this.combinedElements[i].isChangeDetected = false;
                    if (i !== 0) {
                        this.combinedElements[i].istextCombined = true;
                        this.combinedElements[i].errorCollection = this.combinedElements[0].errorCollection;
                    }
                }
                this.combinedElements.length = 0;
            }
            this.handleCombinedElements(elementBox, currentText, underlineY);
        }
        this.combinedElements.length = 0;
        return isCombined;
    }

    private lookThroughPreviousLine(currentText: string, prevText: string, currentElement: TextElementBox, underlineY: number, beforeIndex: number): boolean {

        if (!isNullOrUndefined(currentElement) && currentElement.indexInOwner === 0 && !isNullOrUndefined(currentElement.line.previousLine)) {
            const previousLine: LineWidget = currentElement.line.previousLine;
            const index: number = previousLine.children.length - 1;
            if (!isNullOrUndefined(previousLine.children[index]) && previousLine.children[index] instanceof TextElementBox) {
                const firstElement: TextElementBox = previousLine.children[index] as TextElementBox;
                if (!isNullOrUndefined(currentElement.text)) {
                    if (currentElement.text.indexOf(' ') !== 0 && firstElement.text.lastIndexOf(' ') !== firstElement.text.length - 1 && !(firstElement.text === '\v' || firstElement.text === '\t' || firstElement.text === '\f')) {
                        currentText = (currentText.length > 0) ? currentText : prevText;
                        this.checkElementCanBeCombined(firstElement, underlineY, beforeIndex, true, currentText, false, true, true);
                        return true;
                    }
                }
            }
        }

        return false;
    }

    private lookThroughNextLine(currentText: string, prevText: string, elementBox: TextElementBox, underlineY: number, beforeIndex: number): boolean {

        if (elementBox instanceof TextElementBox && !isNullOrUndefined(elementBox) && elementBox.indexInOwner === elementBox.line.children.length - 1 && !isNullOrUndefined(elementBox.line.nextLine)) {
            const nextLine: LineWidget = elementBox.line.nextLine;
            if (!isNullOrUndefined(nextLine.children[0]) && nextLine.children[0] instanceof TextElementBox) {
                const firstElement: TextElementBox = nextLine.children[0] as TextElementBox;
                if (elementBox.text.lastIndexOf(' ') !== elementBox.text.length - 1 && firstElement.text.indexOf(' ') !== 0 && !(elementBox.text === '\v' || elementBox.text === '\t' || elementBox.text === '\f')) {
                    currentText = (currentText.length > 0) ? currentText : prevText;
                    this.checkElementCanBeCombined(firstElement, underlineY, beforeIndex, true, currentText, true, false, true);
                    return true;
                }
            }
        }

        return false;
    }

    /**
     * Method to handle combined elements
     *
     * @param {TextElementBox} elementBox
     * @param {string} currentText
     * @param {number} underlineY
     * @param {number} beforeIndex
     * @private
     */
    public triggerSpellChecker(elementBox: TextElementBox, containerWidget: Widget, isRTL: boolean, left: number, top: number, underlineY: number, baselineAlignment: BaselineAlignment): void {
       if (((this.documentHelper.owner.isSpellCheck && !this.removeUnderline) && (this.documentHelper.triggerSpellCheck || elementBox.canTrigger || (elementBox.paragraph.isInHeaderFooter && this.documentHelper.triggerSpellCheckForHF)) && elementBox.text !== ' ' && elementBox.text.trim() !== '' && !this.documentHelper.owner.docxRenderer.textHelper.containsSpecialCharAlone(elementBox.text) && (this.documentHelper.owner.documentEditorSettings.enableSpellCheckOnScroll || !this.documentHelper.isScrollHandler) && (isNullOrUndefined(elementBox.previousNode) || !(elementBox.previousNode instanceof FieldElementBox && (elementBox.previousNode as FieldElementBox).fieldType === 2)))) {
            elementBox.canTrigger = true;
            this.leftPosition = this.documentHelper.owner.docxRenderer.render.pageLeft;
            this.topPosition = this.documentHelper.owner.docxRenderer.render.pageTop;
            let isDeleteRevision: boolean = false;
            if (elementBox.revisionLength > 0) {
                isDeleteRevision = elementBox.getRevision(0).revisionType === "Deletion" ? true : false;
            }
            if (!isDeleteRevision) {
                let errorDetails: ErrorInfo = this.checktextElementHasErrors(elementBox.text, elementBox, left);
                if (elementBox.istextCombined) {
                    if (errorDetails.errorFound && !this.documentHelper.owner.docxRenderer.render.isPrinting && !this.documentHelper.owner.docxRenderer.render.isPdfExporting) {
                        for (let i: number = 0; i < errorDetails.elements.length; i++) {
                            let currentElement: ErrorTextElementBox = errorDetails.elements[i];
                            if (elementBox.ignoreOnceItems.indexOf(currentElement.text) === -1) {
                                let backgroundColor: string = (containerWidget instanceof TableCellWidget) ? (containerWidget as TableCellWidget).cellFormat.shading.backgroundColor : this.documentHelper.owner.docxRenderer.backgroundColor;
                                this.renderWavyLine(elementBox, left, top, underlineY, '#FF0000', 'Single', baselineAlignment, backgroundColor);
                            }
                        }
                    }
                } else if (errorDetails.errorFound && !this.documentHelper.owner.docxRenderer.render.isPrinting && !this.documentHelper.owner.docxRenderer.render.isPdfExporting) {
                    let color: string = '#FF0000';
                    let backgroundColor: string = (containerWidget instanceof TableCellWidget) ? (containerWidget as TableCellWidget).cellFormat.shading.backgroundColor : this.documentHelper.owner.docxRenderer.backgroundColor;
                    const errors = this.errorWordCollection;
                    for (let i: number = 0; i < errorDetails.elements.length; i++) {
                        let currentElement: ErrorTextElementBox = errorDetails.elements[i];
                        const exactText = this.manageSpecialCharacters(currentElement.text, undefined, true);
                        if (elementBox.ignoreOnceItems.indexOf(exactText) === -1) {
                            if (isRTL) {
                                this.renderWavyLine(currentElement, (isNullOrUndefined(currentElement.end)) ? left : currentElement.end.location.x, top, underlineY, color, 'Single', baselineAlignment, backgroundColor);
                            } else {
                                this.renderWavyLine(currentElement, (isNullOrUndefined(currentElement.start)) ? left : currentElement.start.location.x, top, underlineY, color, 'Single', baselineAlignment, backgroundColor);
                            }
                            if (errors.containsKey(exactText)) {
                                const errorElements = errors.get(exactText);
                                if (errorElements.indexOf(currentElement) === -1) {
                                    errorElements.push(currentElement);
                                 }
                            }
                        }
                    }
                } else if (elementBox.isChangeDetected || this.documentHelper.triggerElementsOnLoading) {
                    this.handleChangeDetectedElements(elementBox, underlineY, left, top, baselineAlignment);
                    elementBox.isSpellCheckTriggered = true;
                }
            }
        }
    }

    public handleChangeDetectedElements(elementBox: TextElementBox, underlineY: number, left: number, top: number, baselineAlignment: BaselineAlignment): void {
        let checkText: string = elementBox.text.trim();
        let beforeIndex: number = this.documentHelper.owner.docxRenderer.render.pageIndex;
        if (elementBox.text === '\v') {
            return;
        }
        if (!this.checkElementCanBeCombined(elementBox, underlineY, beforeIndex, true)) {
            /* eslint-disable @typescript-eslint/no-explicit-any */
            let splittedText: any[] = checkText.split(/[()\/\s{}\[\]]+/);
            let markindex: number = elementBox.line.getOffset(elementBox, 0);
            let spaceValue: number = 1;
            if (splittedText.length > 1) {
                for (let i: number = 0; i < splittedText.length; i++) {
                    let currentText: string = splittedText[i];
                    let retrievedText: string = this.manageSpecialCharacters(currentText, undefined, true);
                    if (this.ignoreAllItems.indexOf(retrievedText) === -1 && elementBox.ignoreOnceItems.indexOf(retrievedText) === -1) {
                        this.handleUnorderedElements(retrievedText, elementBox, underlineY, i, markindex, i === splittedText.length - 1);
                        markindex += currentText.length + spaceValue;
                    }
                }
                elementBox.isChangeDetected = false;
            } else {
                let retrievedText: string = this.manageSpecialCharacters(checkText, undefined, true);
                let text: any = retrievedText.split(/[()\s{}\[\]]+/);
                retrievedText  = text[0];
                if (checkText.length > 0) {

                    if (this.ignoreAllItems.indexOf(retrievedText) === -1 && elementBox.ignoreOnceItems.indexOf(retrievedText) === -1) {
                        let indexInLine: number = elementBox.indexInOwner;
                        let indexinParagraph: number = elementBox.line.paragraph.indexInOwner;
                        let spellInfo: WordSpellInfo = this.checkSpellingInPageInfo(retrievedText, elementBox);
                        if (spellInfo.isElementPresent && this.enableOptimizedSpellCheck) {
                            let jsonObject: any = JSON.parse('{\"HasSpellingError\":' + spellInfo.hasSpellError + '}');

                            this.handleWordByWordSpellCheck(jsonObject, elementBox, left, top, underlineY, baselineAlignment, true);
                        } else {
                            if (this.isInUniqueWords(retrievedText)) {
                                let hasSpellingError: boolean = this.isErrorWord(retrievedText) ? true : false;
                                let jsonObject: any = JSON.parse('{\"HasSpellingError\":' + hasSpellingError + '}');
                                this.handleWordByWordSpellCheck(jsonObject, elementBox, left, top, underlineY, baselineAlignment, true);
                            } else if ((!this.documentHelper.owner.editorModule.triggerPageSpellCheck || this.documentHelper.triggerElementsOnLoading) && this.documentHelper.triggerSpellCheck) {
                                /* eslint-disable @typescript-eslint/no-explicit-any */
                                this.callSpellChecker(this.languageID, checkText, true, this.allowSpellCheckAndSuggestion).then((data: any) => {
                                    /* eslint-disable @typescript-eslint/no-explicit-any */
                                    let jsonObject: any = JSON.parse(data);
                                    if (!isNullOrUndefined(this)) {
                                        let canUpdate: boolean = (beforeIndex === this.documentHelper.owner.docxRenderer.render.pageIndex || elementBox.isVisible) && (indexInLine === elementBox.indexInOwner) && (indexinParagraph === elementBox.line.paragraph.indexInOwner);
                                        this.handleWordByWordSpellCheck(jsonObject, elementBox, left, top, underlineY, baselineAlignment, canUpdate, checkText);
                                    }
                                });
                            }
                        }
                    }
                    elementBox.isChangeDetected = false; 
                }
            }
        }
    }

    public handleUnorderedElements(currentText: string, elementBox: TextElementBox, underlineY: number, iteration: number, markIndex: number, isLastItem?: boolean, combinedElements?: TextElementBox[]): void {
        let indexInLine: number = elementBox.indexInOwner;
        let indexinParagraph: number = elementBox.line.paragraph.indexInOwner;
        if (currentText.length > 0) {
            let spellInfo: WordSpellInfo = this.checkSpellingInPageInfo(currentText);
            if (spellInfo.isElementPresent && this.enableOptimizedSpellCheck) {
                let jsonObject: any = JSON.parse('{\"HasSpellingError\":' + spellInfo.hasSpellError + '}');
                this.handleSplitWordSpellCheck(jsonObject, currentText, elementBox, true, underlineY, iteration, markIndex, isLastItem, combinedElements);
            } else {
                let canUpdate: boolean = (elementBox.isVisible) && (indexInLine === elementBox.indexInOwner) && (indexinParagraph === elementBox.line.paragraph.indexInOwner);
                if (this.isInUniqueWords(currentText)) {
                    let hasSpellingError: boolean = this.isErrorWord(currentText) ? true : false;
                    let jsonObject: any = JSON.parse('{\"HasSpellingError\":' + hasSpellingError + '}');
                    this.handleSplitWordSpellCheck(jsonObject, currentText, elementBox, canUpdate, underlineY, iteration, markIndex, isLastItem, combinedElements);
                } 
                else if ((!this.documentHelper.owner.editorModule.triggerPageSpellCheck || this.documentHelper.triggerElementsOnLoading) && this.documentHelper.triggerSpellCheck) {
                    const prevCombined: TextElementBox[] = isNullOrUndefined(combinedElements) ? [] : [...combinedElements];
                    /* eslint-disable @typescript-eslint/no-explicit-any */
                    this.callSpellChecker(this.languageID, currentText, true, this.allowSpellCheckAndSuggestion).then((data: any) => {
                        /* eslint-disable @typescript-eslint/no-explicit-any */
                        let jsonObject: any = JSON.parse(data);
                        if (!isNullOrUndefined(this)) {
                            if (prevCombined && prevCombined.length > 0) {
                                this.handleSplitWordSpellCheck(jsonObject, currentText, elementBox, true, underlineY, iteration, markIndex, isLastItem, prevCombined);
                                for (let i: number = 0; i < prevCombined.length; i++) {
                                    const textElement: TextElementBox = prevCombined[i];
                                    if (textElement.istextCombined) {
                                        const backgroundColor: string = (elementBox.line.paragraph.containerWidget instanceof TableCellWidget) ? (elementBox.paragraph.containerWidget as TableCellWidget).cellFormat.shading.backgroundColor : this.documentHelper.owner.docxRenderer.backgroundColor;
                                        const para = elementBox.line.paragraph;
                                        let lineY = para.y;
                                        for (let i = 0; i < para.childWidgets.length; i++) {
                                            if (para.childWidgets[i] == elementBox.line) break;
                                            lineY += (para.childWidgets[i] as LineWidget).height;
                                        }
                                        const xPosition: number = this.documentHelper.selection.getLeftInternal(textElement.line, textElement, textElement.line.indexInOwner);
                                        if (elementBox.isRightToLeft) {
                                            this.renderWavyLine(textElement, xPosition, lineY, underlineY, '#FF0000', 'Single', elementBox.characterFormat.baselineAlignment, backgroundColor);
                                        } else {
                                            this.renderWavyLine(textElement, xPosition, lineY, underlineY, '#FF0000', 'Single', elementBox.characterFormat.baselineAlignment, backgroundColor);
                                        }
                                    }
                                }
                            } else {
                                this.handleSplitWordSpellCheck(jsonObject, currentText, elementBox, canUpdate, underlineY, iteration, markIndex, isLastItem, prevCombined);
                            }
                        }
                    });
                    elementBox.isChangeDetected = false;
                }
            }
        }
    }
    public renderWavyLine(elementBox: TextElementBox, left: number, top: number, underlineY: number, color: string, underline: Underline, baselineAlignment: BaselineAlignment, backgroundColor?: string): void {
        if (this.documentHelper.owner.docxRenderer.render.isPrinting || this.documentHelper.owner.docxRenderer.render.isPdfExporting || this.documentHelper.owner.docxRenderer.render.skipRenderWavyLine) {
            return;
        }
        if (elementBox.text.length > 1) {
            let renderedHeight: number = elementBox.height / (baselineAlignment === 'Normal' ? 1 : 1.5);
            let topMargin: number = elementBox.margin.top;
            let underlineHeight: number = renderedHeight / 20;
            const frequencyRange: number = 0.5;
            const amplitudeRange: number = 1.0;
            const stepToCover: number = .7;
            let y: number = 0;
            if (baselineAlignment === 'Subscript' || elementBox instanceof ListTextElementBox) {
                y = (renderedHeight - 2 * underlineHeight) + top;
                topMargin += elementBox.height - renderedHeight;
                y += topMargin > 0 ? topMargin : 0;
            } else {
                y = underlineY + top;
            }

            let specialCharacter: SpecialCharacterInfo = this.getSpecialCharactersInfo(elementBox);

            let whiteSpaceData: SpaceCharacterInfo = this.getWhiteSpaceCharacterInfo(elementBox);

            let x: number = left + specialCharacter.beginningWidth + ((whiteSpaceData.isBeginning) ? whiteSpaceData.width : 0) + elementBox.margin.left;
            let x1: number = x * this.documentHelper.zoomFactor + this.leftPosition;
            let y1: number = y * this.documentHelper.zoomFactor + this.topPosition;

            let x2: number = x1 + this.documentHelper.owner.docxRenderer.render.getScaledValue(elementBox.width - (specialCharacter.beginningWidth + specialCharacter.endWidth) - whiteSpaceData.width);
            let startingPoint: Point = new Point(x1, y1);
            let endingPoint: Point = new Point(x2, y1);

            this.documentHelper.owner.docxRenderer.render.drawWavy(startingPoint, endingPoint, (x2 - x1) * frequencyRange, amplitudeRange, stepToCover, color, elementBox.height, backgroundColor);
        }
    }
    
    public handleCombinedElements(elementBox: TextElementBox, currentText: string, underlineY: number): void {
        const splittedText: any[] = currentText.split(/[()\s{}\[\]]+/);

        if (this.ignoreAllItems.indexOf(currentText) === -1 && elementBox instanceof TextElementBox && elementBox.ignoreOnceItems.indexOf(currentText) === -1) {
            if (splittedText.length > 1) {
                for (let i: number = 0; i < splittedText.length; i++) {
                    let currentText: string = splittedText[i];
                    currentText = this.manageSpecialCharacters(currentText, undefined, true);
                    let value: boolean = i === splittedText.length - 1;
                    if (this.ignoreAllItems.indexOf(currentText) === -1 && elementBox instanceof TextElementBox && elementBox.ignoreOnceItems.indexOf(currentText) === -1) {
                        this.handleUnorderedElements(currentText, elementBox, underlineY, i, 0, value , this.combinedElements);
                    }
                }
            } else {
                currentText = this.manageSpecialCharacters(currentText, undefined, true);
                let text: any = currentText.split(/[()\s{}\[\]]+/);
                currentText  = text[0];
                this.handleUnorderedElements(currentText, elementBox, underlineY, 0, 0, true, this.combinedElements);
            }
        }
    }

    /**
     * Method to check error element collection has unique element
     *
     * @param {ErrorTextElementBox[]} errorCollection
     * @param {ErrorTextElementBox} elementToCheck
     * @private
     */
    public checkArrayHasSameElement(errorCollection: ErrorTextElementBox[], elementToCheck: ErrorTextElementBox): boolean {
        for (let i: number = 0; i < errorCollection.length; i++) {
            const errorText: ErrorTextElementBox = errorCollection[i];

            if ((errorText.start.location.x === elementToCheck.start.location.x) && (errorText.start.location.y === elementToCheck.start.location.y)) {
                return true;
            }
        }

        return false;
    }
    /**
     * @private
     */
    public handleSplitWordSpellCheck(jsonObject: any, currentText: string, elementBox: TextElementBox, isSamePage: boolean, underlineY: number, iteration: number, markIndex: number, isLastItem?: boolean, combinedElements?: TextElementBox[]): void {
        if (isNullOrUndefined(elementBox.line)) {
            return;
        }
        if (jsonObject.HasSpellingError && elementBox.text !== ' ' && isSamePage) {
            const textSearch: TextSearch = this.documentHelper.owner.searchModule.textSearch;
            let matchResults: LocalMatchResults = this.getMatchedResultsFromElement(elementBox, currentText);
            // Handled combined elements split to multiple lines when textResults is empty.
            // Only the first element will be rendered with wavy line. Other elements will be rendered in renderTextElementBox method in render Element.
            if (!isNullOrUndefined(combinedElements) && matchResults.textResults.length === 0 && combinedElements.length > 0) {
                const combinedElement: TextElementBox = combinedElements[0];
                matchResults = this.getMatchedResultsFromElement(combinedElement, combinedElement.text);
                markIndex = combinedElement.line.getOffset(this.getCombinedElement(combinedElement), 0);
                textSearch.updateMatchedTextLocation(matchResults.matches, matchResults.textResults, matchResults.elementInfo, 0, combinedElement, false, null, markIndex);
                this.handleMatchedResults(matchResults.textResults, combinedElement, underlineY, iteration, jsonObject.Suggestions, false, currentText, combinedElements);
            } else {
                markIndex = (elementBox.istextCombined) ? elementBox.line.getOffset(this.getCombinedElement(elementBox), 0) : markIndex;
                textSearch.updateMatchedTextLocation(matchResults.matches, matchResults.textResults, matchResults.elementInfo, 0, elementBox, false, null, markIndex);
                this.handleMatchedResults(matchResults.textResults, elementBox, underlineY, iteration, jsonObject.Suggestions, isLastItem);
            }
        } else {
            this.addCorrectWordCollection(currentText);
            if (isLastItem) {
                elementBox.isSpellChecked = true;
            }
        }
        this.updateUniqueWord([{ Text: currentText, HasSpellError: jsonObject.HasSpellingError }]);
    }

    private handleMatchedResults(results: TextSearchResults, elementBox: TextElementBox, wavyLineY: number, index: number, suggestions?: string[], isLastItem?: boolean, errorText?: string, combinedElements?: TextElementBox[]): void {
        if (results.length === 0 && isLastItem) {
            elementBox.isSpellChecked = true;
            return;
        }

        for (let i: number = 0; i < results.length; i++) {
            const span: ErrorTextElementBox = this.createErrorElementWithInfo(results.innerList[i], elementBox);
            // Updated the error text and text position for combined elements.
            if (!isNullOrUndefined(errorText)) {
                span.text = errorText;
                const startElement: TextElementBox = combinedElements[0];
                const endElement: TextElementBox = combinedElements[combinedElements.length - 1];
                // Set the start and end position for the error element when text is splitted into multiple lines.
                if (startElement && endElement) {
                    let offset: number = startElement.line.getOffset(startElement, 0);
                    let startPosition: TextPosition = new TextPosition(this.documentHelper.owner);
                    startPosition.setPositionParagraph(startElement.line, offset);
                    offset = endElement.line.getOffset(endElement, (endElement.length));
                    let endPosition: TextPosition = new TextPosition(this.documentHelper.owner);
                    endPosition.setPositionParagraph(endElement.line, offset);
                    span.start = startPosition;
                    span.end = endPosition;
                }
            }
            const color: string = '#FF0000';

            if (!isNullOrUndefined(elementBox.errorCollection) && !this.checkArrayHasSameElement(elementBox.errorCollection, span)) {
                elementBox.errorCollection.splice(index, 0, span);
            }
            this.addErrorCollection(span.text, span, suggestions);
            const elements: ElementBox[] = this.errorWordCollection.get(span.text);
            if (!isNullOrUndefined(elements) && elements.indexOf(elementBox) !== -1 && elements.indexOf(elementBox) !== elements.indexOf(span)) {
                elements.splice(elements.indexOf(elementBox), 1);
            }
            const backgroundColor: string = (elementBox.line.paragraph.containerWidget instanceof TableCellWidget) ? (elementBox.paragraph.containerWidget as TableCellWidget).cellFormat.shading.backgroundColor : this.documentHelper.backgroundColor;
            const para = elementBox.line.paragraph;
            let lineY = para.y;
            for (let i = 0; i < para.childWidgets.length; i++) {
                if (para.childWidgets[i] == elementBox.line) break;
                lineY += (para.childWidgets[i] as LineWidget).height;
            }
            if (elementBox.isRightToLeft) {
                this.renderWavyLine(span, span.end.location.x, lineY, wavyLineY, color, 'Single', elementBox.characterFormat.baselineAlignment, backgroundColor);
            } else {
                this.renderWavyLine(span, span.start.location.x, lineY, wavyLineY, color, 'Single', elementBox.characterFormat.baselineAlignment, backgroundColor);
            }
            if (isLastItem) {
                elementBox.isSpellChecked = true;
            }
        }
    }
    /**
     * Calls the spell checker service.
     * @private
     */
    /* eslint-disable @typescript-eslint/no-explicit-any */
    public callSpellChecker(languageID: number, word: string, checkSpelling: boolean, checkSuggestion: boolean, addWord?: boolean, isByPage?: boolean): Promise<any> {
        const spellchecker: any = this;
        return new Promise((resolve: Function, reject: Function) => {
            if (!isNullOrUndefined(this)) {
                const httpRequest: XMLHttpRequest = new XMLHttpRequest();

                let service: string = this.documentHelper.owner.serviceUrl;
                service = (isByPage) ? service + this.documentHelper.owner.serverActionSettings.spellCheckByPage : service + this.documentHelper.owner.serverActionSettings.spellCheck;
                httpRequest.open('POST', service, true);
                httpRequest.setRequestHeader('Content-Type', 'application/json');
                let headers = this.documentHelper.owner.headers;
                /* eslint-disable @typescript-eslint/no-explicit-any */
                if (isByPage)
                {
                    word = word.replace(String.fromCharCode(160), ' ');
                }
                const spellCheckData: any = { LanguageID: languageID, TexttoCheck: word, CheckSpelling: checkSpelling, CheckSuggestion: checkSuggestion, AddWord: addWord, IgnoreUppercase: this.ignoreUppercase };
                if (this.enableUserDictionary) {
                    spellCheckData.UserName = this.documentHelper.owner.currentUser === '' ? 'Guest user' : this.documentHelper.owner.currentUser;
                }
                const httprequestEventArgs: XmlHttpRequestEventArgs = { serverActionType: 'SpellCheck', headers: headers, timeout: 0, cancel: false, withCredentials: false };
                headers = httprequestEventArgs.headers;
                this.documentHelper.owner.trigger(beforeXmlHttpRequestSend, httprequestEventArgs);
                this.setCustomHeaders(httpRequest, httprequestEventArgs.headers);
                httpRequest.withCredentials = httprequestEventArgs.withCredentials;
                if (!httprequestEventArgs.cancel) {
                    httpRequest.send(JSON.stringify(spellCheckData));
                }
                httpRequest.onreadystatechange = () => {
                    if (httpRequest.readyState === 4) {
                        if (httpRequest.status === 200 || httpRequest.status === 304) {
                            resolve(httpRequest.response);
                        } else {
                            const result: ServiceFailureArgs= {
                                status: httpRequest.status.toString(),
                                statusText: httpRequest.responseText,
                                url: service
                            };
                            (result as any).name= 'onFailure';
                            if (!isNullOrUndefined(spellchecker.documentHelper)) {
                                spellchecker.documentHelper.owner.fireServiceFailure(result);
                            }
                            reject(httpRequest.response);
                        }
                    }
                };
            }
        }
        );
    }

    private setCustomHeaders(httpRequest: XMLHttpRequest, headers:object[]): void {
        if(!isNullOrUndefined(headers)) {
            for (let i: number = 0; i < headers.length; i++) {
                const header: Object = headers[i];
                for (const key of Object.keys(header)) {
                    httpRequest.setRequestHeader(key, header[key]);
                }
            }
        }
    }

    private checkForHeaderFooterNextError(): ContextElementInfo {
        if (!isNullOrUndefined(this.viewer)) {
            const errorWords: Dictionary<string, ElementBox[]> = this.errorWordCollection;
            let element: ContextElementInfo;
            if (errorWords.length > 0) {
                for (let i: number = 0; i < errorWords.length; i++) {
                    const errorElements: ElementBox[] = errorWords.get(errorWords.keys[i]);
                    if (isNullOrUndefined(errorElements)) {
                        continue;
                    }
                    for (let j: number = 0; j < errorElements.length; j++) {
                        if (errorElements[j] instanceof ErrorTextElementBox && !errorElements[j].isChangeDetected) {
                            if ((isNullOrUndefined((errorElements[j] as ErrorTextElementBox).start.paragraph) || (errorElements[j] as ErrorTextElementBox).start.paragraph.indexInOwner === -1)) {
                                errorElements.splice(j, 1);
                                j--;
                                if (errorElements.length === 0) {
                                    this.errorWordCollection.remove(errorWords.keys[i]);
                                    i--;
                                }
                            }
                            else {
                                if (isNullOrUndefined(element) && (errorElements[j] as ErrorTextElementBox).start.paragraph.isInHeaderFooter) {
                                    return { element: errorElements[j], text: errorWords.keys[i] };
                                }
                            }
                        } else if (errorElements[j] instanceof TextElementBox) {
                            if (isNullOrUndefined((errorElements[j] as TextElementBox).paragraph) || (errorElements[j] as TextElementBox).paragraph.indexInOwner === -1) {
                                errorElements.splice(j, 1);
                                j--;
                                if (errorElements.length === 0) {
                                    this.errorWordCollection.remove(errorWords.keys[i]);
                                    i--;
                                }
                            }
                            else {
                                if (isNullOrUndefined(element) && errorElements[j].line && errorElements[j].line.paragraph && errorElements[j].line.paragraph.isInHeaderFooter) {
                                    const matchResults: LocalMatchResults = this.getMatchedResultsFromElement(errorElements[j]);
                                    const results: TextSearchResults = matchResults.textResults;
                                    const markIndex: number = (errorElements[j].isChangeDetected && !isNullOrUndefined((errorElements[j] as ErrorTextElementBox).start)) ? (errorElements[j] as ErrorTextElementBox).start.offset : errorElements[j].line.getOffset(errorElements[j], 0);
                                    this.documentHelper.owner.searchModule.textSearch.updateMatchedTextLocation(matchResults.matches, results, matchResults.elementInfo, 0, errorElements[j], false, null, markIndex);
                                    for (let i: number = 0; i < results.length; i++) {
                                        const errorElement: ErrorTextElementBox = this.createErrorElementWithInfo(results.innerList[i], errorElements[j]);
                                        element = { element: errorElement, text: errorElement.text };
                                    }
                                }
                            }
                        }
                    }
                }
            } else {
                this.documentHelper.clearSelectionHighlight();
            }
            return element;
        }
        return undefined;
    }
    /**
     * Method to check for next error
     *
     * @private
     * @returns {void}
     */
    public checkForNextError(): void {
        if (!isNullOrUndefined(this.viewer)) {
            if (this.errorWordCollection.length > 0) {
                let start: TextPosition = this.documentHelper.selection.start;
                const isInHeaderFooter: boolean = start.currentWidget.paragraph.isInHeaderFooter;
                let element: ContextElementInfo;
                if (isInHeaderFooter) {
                    element = this.checkForHeaderFooterNextError();
                }
                if (!isInHeaderFooter) {
                    element = this.checkSelectionNextError(start);
                }
                if (isNullOrUndefined(element)) {
                    start = this.documentHelper.selection.getDocumentStart();
                    element = this.checkSelectionNextError(start);
                    if (!isNullOrUndefined(element) && !start.currentWidget.paragraph.isInHeaderFooter && this.documentHelper.owner.enableHeaderAndFooter) {
                        this.documentHelper.selection.closeHeaderFooter();
                    }
                }
                if (isNullOrUndefined(element)) {
                    element = this.checkForHeaderFooterNextError();
                }
                if (!isNullOrUndefined(element)) {
                    if (element.element instanceof ErrorTextElementBox) {
                        this.updateErrorElementTextBox(element.text, element.element);
                    } else if (element.element instanceof TextElementBox) {
                        let errorElement: ElementBox = element.element;
                        const currentText: string = element.element.text.trim();
                        const matchResults: LocalMatchResults = this.getMatchedResultsFromElement(errorElement, currentText);
                        const results: TextSearchResults = matchResults.textResults;
                        const markIndex: number = errorElement.line.getOffset(errorElement, 0);
                        this.documentHelper.owner.searchModule.textSearch.updateMatchedTextLocation(matchResults.matches, results, matchResults.elementInfo, 0, errorElement, false, null, markIndex);
                        for (let i: number = 0; i < results.length; i++) {
                            const errorTextElement: ErrorTextElementBox = this.createErrorElementWithInfo(results.innerList[i], errorElement);
                            this.updateErrorElementTextBox(element.text, errorTextElement);
                            this.updateErrorCollection(element.text, errorTextElement);
                            break;
                        }
                    }
                }
            } else {
                this.documentHelper.clearSelectionHighlight();
            }
        }
    }
    private checkSelectionNextError(start: TextPosition,): ContextElementInfo {
        const errorWords: Dictionary<string, ElementBox[]> = this.errorWordCollection;
        let element: ContextElementInfo;
        let nextErrorPosition: TextPosition;
        for (let i: number = 0; i < errorWords.length; i++) {
            const errorElements: ElementBox[] = errorWords.get(errorWords.keys[i]);
            if (isNullOrUndefined(errorElements)) {
                continue;
            }
            for (let j: number = 0; j < errorElements.length; j++) {
                let errorElement: ElementBox = errorElements[j];
                let elementStart: TextPosition;
                if (errorElement instanceof ErrorTextElementBox || errorElement instanceof TextElementBox) {
                    if (errorElement instanceof ErrorTextElementBox) {
                        elementStart = errorElement.start;
                        if ((isNullOrUndefined((errorElement as ErrorTextElementBox).start.paragraph) || (errorElement as ErrorTextElementBox).start.paragraph.indexInOwner === -1)) {
                            errorElements.splice(j, 1);
                            j--;
                            if (errorElements.length === 0) {
                                this.errorWordCollection.remove(errorWords.keys[i]);
                                i--;
                            }
                            continue;
                        }
                        if ((errorElement as ErrorTextElementBox).start.paragraph.isInHeaderFooter) {
                            continue;
                        }
                    } else {
                        if (isNullOrUndefined((errorElement as TextElementBox).paragraph) || (errorElement as TextElementBox).paragraph.indexInOwner === -1) {
                            errorElements.splice(j, 1);
                            j--;
                            if (errorElements.length === 0) {
                                this.errorWordCollection.remove(errorWords.keys[i]);
                                i--;
                            }
                            continue;
                        }
                        if ((errorElement as TextElementBox).paragraph.isInHeaderFooter) {
                            continue;
                        }
                    }
                    if (isNullOrUndefined(elementStart)) {
                        let offset: number = errorElement.line.getOffset(errorElement, 1);
                        elementStart = new TextPosition(this.documentHelper.owner);
                        elementStart.setPositionParagraph(errorElement.line, offset);
                    }
                    if (elementStart) {
                        const isExistBefore: boolean = start.isExistBefore(elementStart) || start.isAtSamePosition(elementStart);
                        if (isNullOrUndefined(nextErrorPosition)) {
                            if (isExistBefore) {
                                element = { element: errorElement, text: errorWords.keys[i] };
                                nextErrorPosition = elementStart;
                            }
                        } else {
                            const isExistAfter: boolean = nextErrorPosition.isExistAfter(elementStart);
                            if (isExistBefore && isExistAfter) {
                                element = { element: errorElement, text: errorWords.keys[i] };
                                nextErrorPosition = elementStart;
                            }
                        }
                    }
                }
            }
        }
        return element;
    }
    /**
     * Method to create error element with matched results
     *
     * @param {TextSearchResult} result
     * @param {ElementBox} errorElement
     * @private
     */
    public createErrorElementWithInfo(result: TextSearchResult, errorElement: ElementBox): ErrorTextElementBox {
        const element: ErrorTextElementBox = new ErrorTextElementBox();
        let isUpdated: boolean = false;
        const text: string = this.documentHelper.selection.getTextInternal(result.start, result.end, false);
        if (errorElement instanceof ErrorTextElementBox && (isNullOrUndefined(result.start) || isNullOrUndefined(result.end) || isNullOrUndefined(text))) {
            element.text = errorElement.text;
            let line: LineWidget = errorElement.line;
            for (let i = 0; i < line.children.length; i++) {
                if (line.children[i] instanceof TextElementBox) {
                    let text: string = (line.children[i] as TextElementBox).text;
                    let exactText: string = errorElement.text;
                    if (text.indexOf(exactText) !== -1) {
                        errorElement.start.offset = text.indexOf(exactText);
                        errorElement.end.offset = errorElement.start.offset + exactText.length;
                        element.start = errorElement.start;
                        element.end = errorElement.end;
                        element.start.currentWidget = errorElement.line;
                        element.end.currentWidget = errorElement.line;
                        isUpdated = true;
                        break;
                    }
                }
            }
            if (!isUpdated) {
                element.text = errorElement.text;
                element.start = errorElement.start;
                element.end = errorElement.end;
                isUpdated = true;
            }
        }
        if (!isUpdated) {
            element.text = text;
            element.start = result.start;
            element.end = result.end;
        }
        element.height = errorElement.height;
        element.canTrigger = errorElement.canTrigger;
        element.characterFormat.copyFormat(errorElement.characterFormat);
        // element.width = this.documentHelper.textHelper.getWidth(element.text, errorElement.characterFormat, (errorElement as TextElementBox).scriptType);
        element.width = Math.abs(element.start.location.x - element.end.location.x);
        return element;
    }
    /**
     * Method to get matched results from element box
     *
     * @private
     * @param {ElementBox} errorElement - Specifies the error element box.
     * @param {string} currentText - Specifies the current text
     * @returns {MatchResults} - Returns match results info.
     */
    public getMatchedResultsFromElement(errorElement: ElementBox, currentText?: string): LocalMatchResults {
        const line: LineWidget = (errorElement as TextElementBox).line;
        const searchText: string = (isNullOrUndefined(currentText)) ? (errorElement as TextElementBox).text : currentText;
        const pattern: RegExp = this.documentHelper.owner.searchModule.textSearch.stringToRegex(searchText, 'CaseSensitive');
        this.textSearchResults.clearResults();
        const results: TextSearchResults = this.textSearchResults;
        const textLineInfo: TextInLineInfo = this.documentHelper.owner.searchModule.textSearch.getElementInfo(line.children[0], 0, false, pattern, undefined, undefined, undefined, undefined, true);
        const text: string = textLineInfo.fullText;
        const matches: RegExpExecArray[] = [];
        const spans: any = textLineInfo.elementsWithOffset;
        let matchObject: RegExpExecArray;
        // Guard: skip matching if the search text is empty to prevent infinite loop
        if (isNullOrUndefined(searchText) || searchText.length === 0) {
            return { 'matches': matches, 'elementInfo': spans, 'textResults': results };
        }
        // eslint-disable  no-cond-assign
        while (!isNullOrUndefined(matchObject = pattern.exec(text))) {
            // Prevent infinite loop on zero-length matches by manually advancing lastIndex
            if (matchObject[0].length === 0) {
                pattern.lastIndex++;
                continue;
            }
            const hasWhitespace: boolean = /\s/.test((errorElement as TextElementBox).text);
            if (this.isChangeAll  && !(errorElement instanceof ErrorTextElementBox) && !hasWhitespace) {
                matchObject.index = spans.get(errorElement);
            }
            matches.push(matchObject);
        }
        return { 'matches': matches, 'elementInfo': spans, 'textResults': results };
    }
    /**
     * Method to update error element information
     *
     * @private
     * @param {string} error - Specifies the error word.
     * @param {ErrorTextElementBox} errorElement - Specifies the error element box.
     * @returns {void}
     */
    public updateErrorElementTextBox(error: string, errorElement: ErrorTextElementBox): void {
        const element: ErrorTextElementBox = errorElement;
        this.documentHelper.clearSelectionHighlight();
        this.documentHelper.selection.start = element.start.clone();
        this.documentHelper.selection.end = element.end.clone();
        this.documentHelper.selection.highlight(errorElement.start.paragraph, errorElement.start, errorElement.end);
        this.documentHelper.owner.spellCheckDialogModule.updateSuggestionDialog(error, element);
    }

    /**
     * Method to retrieve space information in a text
     *
     * @private
     * @param {string} text - Specifies the text
     * @param {WCharacterFormat} characterFormat - Specifies the character format.
     * @returns {SpecialCharacterInfo} - Returs special character info.
     */
    public getWhiteSpaceCharacterInfo(elementBox: TextElementBox): SpaceCharacterInfo {
        let text: string = elementBox.text;
        let characterFormat: WCharacterFormat = elementBox.characterFormat;
        /* eslint-disable @typescript-eslint/no-explicit-any */
        let matchedText: any = [];
        let width: number = 0;
        let length: number = 0;
        matchedText = text.match(/[\s]+/);
        if (!isNullOrUndefined(matchedText) && matchedText.length > 0) {
            for (let i: number = 0; i < matchedText.length; i++) {
                width += this.documentHelper.owner.docxRenderer.textHelper.getWidth(matchedText[i], characterFormat, elementBox.scriptType);
                length += matchedText[i].length;
            }

        }
        return { 'width': width, 'wordLength': length, 'isBeginning': (!isNullOrUndefined(matchedText) && matchedText.index === 0) };
    }

    /**
     * Retrieve Special character info
     *
     * @private
     * @param {string} text - Specifies the text
     * @param {WCharacterFormat} characterFormat - Specifies the character format.
     * @returns {SpecialCharacterInfo} - Returs special character info.
     */
    public getSpecialCharactersInfo(elementBox: TextElementBox): SpecialCharacterInfo {
        let text: string = elementBox.text;
        let characterFormat: WCharacterFormat = elementBox.characterFormat;
        /* eslint-disable @typescript-eslint/no-explicit-any */
        let matchedText: any = [];
        let beginingwidth: number = 0;
        let endWidth: number = 0;
        let length: number = 0;
        matchedText = text.match(/^[\#\@\!\~\$\%\^\&\*\(\)\-\_\+\=\{\}\[\]\:\;\"\'\,\<\.\>\/\?\`]*/);
        for (let i: number = 0; i < matchedText.length; i++) {
            if (!isNullOrUndefined(matchedText[i]) && matchedText[i].length > 0) {
                beginingwidth = this.documentHelper.owner.docxRenderer.textHelper.getWidth(matchedText[i], characterFormat, elementBox.scriptType);
            }
            length = matchedText.length;
        }

        matchedText = text.match(/[\#\@\!\~\$\%\^\&\*\(\)\-\_\+\=\{\}\[\]\:\;\"\'\,\<\.\>\/\?\`]*$/);
        for (let i: number = 0; i < matchedText.length; i++) {
            if (!isNullOrUndefined(matchedText[i]) && matchedText[i].length > 0) {
                endWidth = this.documentHelper.owner.docxRenderer.textHelper.getWidth(matchedText[i], characterFormat, elementBox.scriptType);
            }
            length = matchedText.length;
        }
        return { 'beginningWidth': beginingwidth, 'endWidth': endWidth, 'wordLength': length };
    }

    /**
     * Method to retrieve next available combined element
     *
     * @private
     * @param {ElementBox} element - Specified the element.
     * @returns {ElementBox} - Returns combined element.
     */
    public getCombinedElement(element: ElementBox): ElementBox {
        let prevElement: ElementBox = element;
        while (!isNullOrUndefined(element) && element instanceof TextElementBox && (element as TextElementBox).istextCombined) {
            prevElement = element;
            element = element.previousElement;
        }

        return prevElement;
    }

    private checkCombinedElementsBeIgnored(elements: TextElementBox[], exactText: string): boolean {
        exactText = this.manageSpecialCharacters(exactText, undefined, true);
        for (let i: number = 0; i < elements.length; i++) {
            if (elements[i].ignoreOnceItems.indexOf(exactText) !== -1) {
                return true;
            }
        }

        return false;
    }
    /**
     * Method to update error collection
     *
     * @private
     * @param {TextElementBox} currentElement - Specifies current element.
     * @param {TextElementBox} splittedElement - Specifies splitted element.
     * @returns {void}
     */
    public updateSplittedElementError(currentElement: TextElementBox, splittedElement: TextElementBox): void {
        const errorCount: number = currentElement.errorCollection.length;
        if (errorCount > 0) {
            const errorCollection: ErrorTextElementBox[] = [];
            for (let i: number = 0; i < errorCount; i++) {
                errorCollection.push(currentElement.errorCollection[i]);
            }
            for (let i: number = 0; i < errorCount; i++) {
                if (currentElement.text.indexOf(errorCollection[i].text) === -1) {
                    const index: number = currentElement.errorCollection.indexOf(errorCollection[i]);
                    splittedElement.isChangeDetected = true;
                    if (splittedElement.text.indexOf(errorCollection[i].text) !== -1) {
                        splittedElement.errorCollection.push(errorCollection[i]);
                    }
                    currentElement.errorCollection.splice(index, 1);
                }
            }
        }
    }
    /**
     * Method to update error collection
     *
     * @private
     * @param {TextElementBox} currentElement - Specifies current element.
     * @param {TextElementBox} splittedElement - Specifies splitted element.
     * @returns {void}
     */
    public updateErrorCollectionForSplitElement(currentElement: TextElementBox, splittedElement: TextElementBox, splittedstartIndex: number): void {
        const errorCount: number = (currentElement && currentElement.errorCollection) ? currentElement.errorCollection.length : 0;
        if (errorCount > 0) {
            const errorCollection: ErrorTextElementBox[] = [];
            const splittedEndIndex: number = splittedstartIndex + (splittedElement.text.length)
            const currentElementIndex: number  = currentElement.line.getOffset(currentElement, 0);
            for (let i: number = 0; i < errorCount; i++) {
                errorCollection.push(currentElement.errorCollection[i]);
            }
            for (let i: number = 0; i < errorCount; i++) {
                if (splittedElement && splittedElement.text.indexOf(errorCollection[i].text) !== -1 &&
                errorCollection[i].start.offset >= currentElementIndex + splittedstartIndex && errorCollection[i].end.offset <= currentElementIndex + splittedEndIndex) {
                    splittedElement.errorCollection.push(errorCollection[i]);
                    let position: number = currentElement.errorCollection.indexOf(errorCollection[i]);
                    if (position >= 0) {
                        currentElement.errorCollection.splice(position, 1);
                    }
                }
            }
        }
    }
    /**
     * @private
     * @param {Page} page - Specifies the page.
     * @returns {string} - Returns page content.
     */
    public getPageContent(page: Page): string {
        let content: string = '';
        if (this.documentHelper.owner.sfdtExportModule) {
            const sfdtExport: SfdtExport = this.documentHelper.owner.sfdtExportModule;
            let index: number = sfdtExport.keywordIndex;
            sfdtExport.keywordIndex = 0;
            sfdtExport.Initialize(); 
            const document: any = sfdtExport.writePage(page, true);
            sfdtExport.keywordIndex = index;
            sfdtExport.blocks = [];
            if (this.documentHelper.owner.textExportModule) {
                const textExport: TextExport = this.documentHelper.owner.textExportModule;
                textExport.pageContent = '';
                textExport.setDocument(document);
                textExport.writeInternal();
                content = textExport.pageContent;
            }
        }
        return content;
    }

    /**
     * @private
     * @param {any[]} spelledWords - Specifies spelledWords
     * @returns {void}
     */
    public updateUniqueWords(spelledWords: any[]): void {
        this.getUniqueWordsFromLocalStorage();
        const totalCount: number = spelledWords.length + this.uniqueSpelledWordsCount;
        if (totalCount <= this.uniqueWordsCount) {
            for (let i: number = 0; i < spelledWords.length; i++) {
                this.checkForUniqueWords(spelledWords[i]);
            }
        }
        this.addUniqueWordsToLocalStorage();
    }
    public updateUniqueWord(spelledWords: any[]): void {
        this.uniqueSpelledWords = this.uniqueSpelledWords || {};
        const totalCount: number = spelledWords.length + this.uniqueSpelledWordsCount;
        if (totalCount <= this.uniqueWordsCount) {
            for (let i: number = 0; i < spelledWords.length; i++) {
                this.checkForUniqueWords(spelledWords[i]);
            }
        }
    }
    /**
     * @private
     * Get the item from local storage and assign it to uniqueSpelledWords.
     * @returns {void}
     */
    public getUniqueWordsFromLocalStorage(): void {
        if (!isNullOrUndefined(localStorage.getItem(this.uniqueKey))) {
            let spellData: any = JSON.parse(localStorage.getItem(this.uniqueKey));
            if (Object.keys(this.uniqueSpelledWords).length > 0 && Object.keys(spellData).length === 0) {
                spellData = this.uniqueSpelledWords;
            }
            this.uniqueSpelledWords = spellData;
        }
        this.uniqueSpelledWords = this.uniqueSpelledWords || {};
        this.uniqueSpelledWordsCount = Object.keys(this.uniqueSpelledWords).length;
    }
    /**
     * @private
     * set the uniqueSpelledWords to local storage.
     * @returns {void}
     */
    public addUniqueWordsToLocalStorage(): void {
        try {
            localStorage.setItem(this.uniqueKey, JSON.stringify(this.uniqueSpelledWords));
        } catch (e) {
            if (e.name === 'QuotaExceededError') {
                this.clearCache();
                localStorage.setItem(this.uniqueKey, JSON.stringify(this.uniqueSpelledWords));
            }
        }
        this.uniqueSpelledWords = {};
        this.uniqueSpelledWordsCount = 0;
    }
    private checkForUniqueWords(spellData: any): void {
        const identityMatched: boolean = this.uniqueSpelledWords[spellData.Text];
        if (!identityMatched) {
            this.uniqueSpelledWords[spellData.Text] = spellData.HasSpellError;
            this.uniqueSpelledWordsCount++;
        }
    }
    /**
     * Method to clear cached words for spell check
     *
     * @returns {void}
     */
    public clearCache(): void {
        if (!isNullOrUndefined(localStorage.getItem(this.uniqueKey))) {
            localStorage.removeItem(this.uniqueKey);
        }
    }

    private createGuid(): string {
        let dateTime: number = new Date().getTime();
        const uuid: string = 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (char: string): string => {
            const randNo: number = (dateTime + Math.random() * 16) % 16 | 0;
            dateTime = Math.floor(dateTime / 16);
            return (char === 'x' ? randNo : (randNo & 0x3 | 0x8)).toString(16);
        });
        return uuid;
    }
    /**
     * Check spelling in page data
     *
     * @private
     * @param {string} wordToCheck - Specifies wordToCheck
     * @param {TextElementBox} elementBox - Specifies elementBox
     * @returns {WordSpellInfo} - Retruns WordSpellInfo
     */
    public checkSpellingInPageInfo(wordToCheck: string, elementBox?: TextElementBox): WordSpellInfo {
        const hasError: boolean = false;
        const elementPresent: boolean = false;
        /* eslint-disable @typescript-eslint/no-explicit-any */
        const uniqueWords: any = this.uniqueSpelledWords || {};
        if (!isNullOrUndefined(uniqueWords)) {
            if (Object.prototype.hasOwnProperty.call(uniqueWords, wordToCheck)) {
                return { hasSpellError: uniqueWords[wordToCheck], isElementPresent: true };
            }
        }
        if (elementBox && !Object.prototype.hasOwnProperty.call(uniqueWords, wordToCheck) && elementBox.width === 0 && elementBox.height === 0) {
            return { hasSpellError: hasError, isElementPresent: true };
        }
        return { hasSpellError: hasError, isElementPresent: elementPresent };
    }

    /**
     * @private
     * @returns {void}
     */
    public resetSpellCheckState(): void {
        this.documentHelper.cachedPages = [];
        if (!isNullOrUndefined(this.errorWordCollection)) {
            this.errorWordCollection.clear();
        }
        if (!isNullOrUndefined(this.uniqueWordsCollection)) {
            this.uniqueWordsCollection.clear();
        }
        this.ignoreAllItems = [];
        this.uniqueSpelledWords = {};
        this.errorSuggestions = new Dictionary<string, string[]>();
        this.handleErrorElements = [];
        this.pageCacheIndex = [];
        if (!isNullOrUndefined(localStorage.getItem(this.uniqueKey))) {
            localStorage.removeItem(this.uniqueKey);
        }
    }

    /**
     *
     * @private
     */
    public triggerErrorForNonRenderPages(): void {
        if (this.documentHelper.owner.docxRenderer.render) {
            setTimeout(() => {
                for (let i: number = 0; i < this.documentHelper.docxRenderer.pages.length; i++) {
                    let page: Page = this.documentHelper.docxRenderer.pages[i];
                    if (this.pageCacheIndex.indexOf(page.index) === -1) {
                        if (this.documentHelper.cachedPages.indexOf(page.index) === -1) {
                            this.documentHelper.cachedPages.push(page.index);
                        }
                        this.pageCacheIndex.push(page.index);
                        let content: string = this.getPageContent(page);
                        if (content.trim().length > 0) {
                            this.updateUniqueWords(HelperMethods.getSpellCheckData(content));
                            /* eslint-disable @typescript-eslint/no-explicit-any */
                            this.callSpellChecker(this.languageID, content, true, false, false, true).then((data: any) => {
                                /* eslint-disable @typescript-eslint/no-explicit-any */
                                let jsonObject: any = JSON.parse(data);
                                if (!isNullOrUndefined(this.documentHelper.owner)) {
                                    this.updateUniqueWords(jsonObject.SpellCollection);
                                    if (!isNullOrUndefined(this.documentHelper)) {
                                        this.documentHelper.triggerElementsOnLoading = true;
                                        this.documentHelper.triggerSpellCheck = true;
                                        this.documentHelper.triggerElementsOnLoading = true;
                                        this.documentHelper.owner.docxRenderer.render.skipRenderWavyLine = true;
                                        this.triggerPage(page);
                                        this.documentHelper.owner.docxRenderer.render.skipRenderWavyLine = false;
                                        this.documentHelper.triggerSpellCheck = false;
                                        this.documentHelper.triggerElementsOnLoading = false;
                                    }
                                }
                            })
                                .catch()
                            {
                                if (!isNullOrUndefined(this.documentHelper.owner.docxRenderer.render)) {
                                    this.documentHelper.owner.docxRenderer.render.skipRenderWavyLine = false;
                                }
                            }
                        }
                    }
                }
            }, 0);
        }
    }

    private triggerPage(page: Page): void {
        this.getUniqueWordsFromLocalStorage();
        this.triggerWidgets(page);
        this.addUniqueWordsToLocalStorage();
    }

    private triggerParagraphWidget(paragarph: ParagraphWidget): void {
        for (let i: number = 0; i < paragarph.childWidgets.length; i++) {
            let lineWidget: LineWidget = paragarph.childWidgets[i] as LineWidget;
            for (let j: number = 0; j < lineWidget.children.length; j++) {
                if (lineWidget.children[j] instanceof TextElementBox && lineWidget.children[j].width !== 0 && lineWidget.children[j].height !== 0) {
                    this.triggerSpellChecker(lineWidget.children[j] as TextElementBox, undefined, false, 0, 0, 0, undefined);
                }
            }
        }
    }

    private triggerTableWidget(table: TableWidget): void {
        for (let i: number = 0; i < table.childWidgets.length; i++) {
            let rowWidget: TableRowWidget = table.childWidgets[i] as TableRowWidget;
            for (let j: number = 0; j < rowWidget.childWidgets.length; j++) {
                let cellWidget: TableCellWidget = rowWidget.childWidgets[j] as TableCellWidget;
                for (let k: number = 0; k < cellWidget.childWidgets.length; k++) {
                    if (cellWidget.childWidgets[k] instanceof TableWidget) {
                        this.triggerTableWidget(cellWidget.childWidgets[k] as TableWidget);
                    } else if (cellWidget.childWidgets[k] instanceof ParagraphWidget) {
                        this.triggerParagraphWidget(cellWidget.childWidgets[k] as ParagraphWidget);
                    }
                }
            }
        }
    }

    private triggerWidgets(page: Page): void {
        if (page.headerWidget) {
            this.triggerHFWidgets(page, page.headerWidgetIn);
        }
        if (page.footerWidget) {
            this.triggerHFWidgets(page, page.footerWidgetIn);
        }
        /* eslint-disable */
        for (let i: number = 0; i < page.bodyWidgets.length; i++) {
            if (!isNullOrUndefined(page.bodyWidgets[i].floatingElements)) {
                this.triggerFloatingItems(page, page.bodyWidgets[i].floatingElements, 'Behind');
            }
        }
        /* eslint-enable */
        for (let i: number = 0; i < page.bodyWidgets.length; i++) {
            this.trigger(page, page.bodyWidgets[parseInt(i.toString(), 10)]);
            if (page.footnoteWidget && this.documentHelper.owner.layoutType === 'Pages') {
                this.triggerFootNoteWidget(page, page.footnoteWidget);
            }
        }
        if (page.endnoteWidget && this.documentHelper.owner.layoutType === 'Pages') {
            this.triggerFootNoteWidget(page, page.endnoteWidget);
        }
    }

    private triggerHFWidgets(page: Page, widget: HeaderFooterWidget): void {
        this.triggerFloatingItems(page, widget.floatingElements, 'Behind');
        for (let i: number = 0; i < widget.childWidgets.length; i++) {
            const block: BlockWidget = widget.childWidgets[parseInt(i.toString(), 10)] as BlockWidget;
            this.triggerWidget(block);
        }
        this.triggerFloatingItems(page, widget.floatingElements, 'InFrontOfText');
    }

    private triggerFloatingItems(page: Page, floatingElements: (ShapeBase | TableWidget)[], wrappingType: TextWrappingStyle): void {
        if (!isNullOrUndefined(floatingElements) && floatingElements.length > 0) {
            const overLappedShapeWidgets: Dictionary<number, ShapeBase> = new Dictionary<number, ShapeBase>();
            /* eslint-disable */
            floatingElements.sort(function (a, b) {
                if (a instanceof TableWidget || b instanceof TableWidget) {
                    return 0;
                } else {
                    return a.zOrderPosition - b.zOrderPosition;
                }
            });
            for (let i: number = 0; i < floatingElements.length; i++) {
                if (floatingElements[i] instanceof TableWidget) {
                    continue;
                }
                let shape: ShapeBase = floatingElements[i] as ShapeBase;
                if ((wrappingType === "Behind" && shape.textWrappingStyle !== "Behind") ||
                    (wrappingType !== "Behind" && shape.textWrappingStyle === "Behind")) {
                    continue;
                }
                if (!this.documentHelper.owner.docxRenderer.render.isOverLappedShapeWidget(shape) || overLappedShapeWidgets.containsKey(shape.zOrderPosition)) {
                    if (shape instanceof ShapeElementBox) {
                        this.triggerShapeElementBox(shape, page);
                    } else if (shape instanceof GroupShapeElementBox) {
                        this.triggerGroupShapeElementBox(shape, page);
                    }
                } else if (!overLappedShapeWidgets.containsKey(shape.zOrderPosition)) {
                    overLappedShapeWidgets.add(shape.zOrderPosition, shape);
                }
            }
            if (overLappedShapeWidgets.length > 0) {
                let sortedOverLappedShapeWidgets: number[] = overLappedShapeWidgets.keys.sort();
                for (let j: number = 0; j < sortedOverLappedShapeWidgets.length; j++) {
                    let shape: ShapeBase = overLappedShapeWidgets.get(sortedOverLappedShapeWidgets[j]) as ShapeBase;
                    if (shape instanceof ShapeElementBox) {
                        this.triggerShapeElementBox(shape, page);
                    } else if (shape instanceof GroupShapeElementBox) {
                        this.triggerGroupShapeElementBox(shape, page);
                    }
                }
            }
        }
    }

    private triggerShapeElementBox(shape: ShapeElementBox, page: Page): void {
        if (shape.isHorizontalRule) {
            return;
        }
        let blocks: BlockWidget[] = shape.textFrame.childWidgets as BlockWidget[];
        for (let i: number = 0; i < blocks.length; i++) {
            this.triggerWidget(blocks[i]);
        }
    }

    private triggerWidget(widget: Widget): void {
        if (widget instanceof ParagraphWidget) {
            this.triggerParagraphWidget(widget as ParagraphWidget);
        } else {
            this.triggerTableWidget(widget as TableWidget);
        }
    }

    private trigger(page: Page, bodyWidget: BodyWidget): void {
        for (let i: number = 0; i < bodyWidget.childWidgets.length; i++) {
            const widget: Widget = bodyWidget.childWidgets[parseInt(i.toString(), 10)] as ParagraphWidget;
            this.triggerWidget(widget);
        }
        for (let i: number = 0; i < page.bodyWidgets.length; i++) {
            if (!isNullOrUndefined(page.bodyWidgets[i].floatingElements)) {
                this.triggerFloatingItems(page, page.bodyWidgets[i].floatingElements, 'InFrontOfText');
            }
        }
    }

    private triggerGroupShapeElementBox(groupShape: GroupShapeElementBox, page: Page): void {
        for (let i = 0; i < groupShape.childWidgets.length; i++) {
            let shape: any = groupShape.childWidgets[i];
            if (shape instanceof GroupShapeElementBox) {
                this.triggerGroupShapeElementBox(shape, page);
            } else if (shape instanceof ShapeElementBox) {
                this.triggerShapeElementBox(shape, page);
            }
        }
    }

    private triggerFootNoteWidget(page: Page, footnote: FootNoteWidget): void {
        for (let i: number = 0; i < footnote.bodyWidgets.length; i++) {
            let bodyWidget: BodyWidget = footnote.bodyWidgets[i];
            for (let j: number = 0; j < bodyWidget.childWidgets.length; j++) {
                let widget: BlockWidget = bodyWidget.childWidgets[j] as BlockWidget;
                this.triggerWidget(widget);
            }
        }
    }

    /**
     * @private
     * @returns {void}
     */
    public destroy(): void {
        this.errorWordCollection = undefined;
        this.ignoreAllItems = undefined;
        this.errorSuggestions = undefined;
        this.uniqueWordsCollection = undefined;
        this.uniqueSpelledWords = {};
        this.textSearchResults = undefined;
        if (!isNullOrUndefined(localStorage.getItem(this.uniqueKey))) {
            localStorage.removeItem(this.uniqueKey);
        }
        this.documentHelper = undefined;
        this.handleErrorElements = [];
        this.pageCacheIndex = [];
    }
}
