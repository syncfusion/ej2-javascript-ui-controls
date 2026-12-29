/* eslint-disable security/detect-object-injection -- integer indexes into byte buffers and fixed tables bounded by their length; never user-controlled property names */
import { WordDocument } from '../document/document';
import { Paragraph } from '../document/paragraph';
import { BreakType, TextRange } from '../document/text-range';
import { DocxError } from '../../core/errors/docx-error';
import { CharacterStyle, OpaqueStyle, ParagraphStyle, Style } from '../styles/style-base';
import { styleCollectionFor } from '../styles/index';
import { _RtfLexer, _RtfLexerMark, _RtfTokenKind } from './rtf-lexer';
import { _RtfReader } from './rtf-reader';
import { _resolveRtfOptions, _RtfResolvedOptions, _RtfWarnings, RtfLoadOptions, RtfWarning } from './rtf-options';
import { _charsetToCodePage, _isAcceptedAnsiCodePage, _isDoubleByteCharset, _RtfEncoder } from './encoding/code-pages';
import { _RtfUnicodeState } from './encoding/unicode-state';
import { _RtfColorTable } from './dest/color-table';
import { _RtfFont, _RtfFontTable } from './dest/font-table';
import { _RtfStyleSheet } from './dest/stylesheet';
import { _patternOf, _RtfListDef, _RtfListLevel, _RtfListOverride, _RtfListTable, _RtfLfoLevel, writeListStyle } from './dest/list-table';
import { _RtfLegacyLists, _RtfPnHost } from './dest/legacy-list';
import { FollowCharacterType, ListNumberAlignment, ListStyle } from '../numbering/list-style';
import { NumberingPart, numberingFor } from '../numbering/index';
import { AbstractNumbering } from '../numbering/abstract-numbering';
import { NumberingInstance } from '../numbering/numbering-instance';
import { _RtfTextFormat } from './state/text-format';
import { _newTabStop, _RtfParagraphFormat, _RtfParagraphState, _RtfTabStop } from './state/paragraph-state';
import { _revisionNumber, _RtfRevisionTable } from './dest/revision-table';
import { _RtfOldParagraph, _RtfRevisionEntry, _RtfRevisionWriter } from './writers/revision-writer';
import { ParagraphItem } from '../document/text-range';
import { _applyParagraphWord } from './words/para-words';
import { _writeParagraphFormat, _writeTabs } from './writers/paragraph-format-writer';
import { CharacterFormat, CharacterFormatSnapshot } from '../document/character-format';
import { Section } from '../document/section';
import { HeadersFooters } from '../document/headers-footers';
import { CheckBoxFormField, CheckBoxSizeType, DropDownFormField, TextFormat, TextFormField, TextFormFieldType, Field, FieldMark, FieldMarkType, FieldType, IfField, MergeField, SeqField } from '../fields/paragraph-field';
import { sniffImageContentType, sniffImagePixelDimensions } from '../images/image-sniff';
import { _RtfPicture, _RtfPictureData } from './dest/picture-state';
import { _RtfShape } from './dest/shape-state';
import { _writeShape } from './writers/shape-writer';
import { Shape } from '../drawing/drawing-shape';
import { _fieldTypeOf, _RtfField, _RtfFormData, _RtfMarker, _RtfMarkerKind } from './dest/field-state';
import { ParagraphFormat } from '../document/paragraph-format';
import { _RtfSectionState } from './state/section-state';
import { _applySectionWord } from './words/section-words';
import { _writeSection } from './writers/section-writer';
import { _applyCharWord, _readsGluedText, _RtfCharHost } from './words/char-words';
import { _copyTextFormat, _RtfCopyContext } from './writers/char-format-writer';
import { _applyTableWord } from './words/table-words';
import { _RtfTableBuilder } from './writers/table-builder';
import { Body } from '../document/document';
import { Table } from '../tables/index';

/** A run of text waiting for its paragraph to be written. Its format is a copy taken when the run started. */
interface PendingRun {
    text: string;
    readonly format: _RtfTextFormat;
    /** The paragraph style in effect when the run started. */
    readonly paragraphStyleId: string | undefined;
    /** Font name from the default-font lookup, used when the format names no font. */
    readonly defaultFontName: string | undefined;
    /** The previous paragraph mark whose formatting this run takes over (see {@link _RtfParser.startRun}). */
    readonly inheritFrom: CharacterFormat | undefined;
    /** Set for a field part or a bookmark edge: the run stands for that instead of text. */
    readonly marker?: _RtfMarker;
    /** The tags of the move ranges (`\*\mvfmf`, `\*\mvtof`) that were open when the run started. */
    readonly fromTag?: string;
    readonly toTag?: string;
}

/** What the reference remembers about the control words of an open group (used to find `\loch\afN`). */
interface GroupInfo {
    count: number;
    lastKey: string;
    lastWasValueless: boolean;
    /** `\afN` that directly follow a value-less `\loch` (number), or -1 for `\plain`. */
    marks: number[] | undefined;
}

/**
 * Destinations whose content is not body text. Later slices replace entries here with real handlers;
 * until then their text must not leak into the body.
 */
const NON_BODY_DESTINATIONS: { [key: string]: boolean } = {
    info: true, listtext: true, pntext: true,
    pict: true, object: true, footnote: true, shp: true, annotation: true, generator: true,
    themedata: true, colorschememapping: true, latentstyles: true, datastore: true, rsidtbl: true, xmlnstbl: true,
    // The paragraph in {\nonesttables\par} is the fallback for readers without nested tables; it is not text of the document.
    nonesttables: true,
    // Word writes a picture twice; the copy in a nonshppict group is not read.
    nonshppict: true,
    shprslt: true,
    // The author table of the tracked changes is read by the reader and is not text of the body.
    revtbl: true
};

/** The control words of tracked changes (revisions); they are read by `revisionWord`. */
const REVISION_WORDS: { [key: string]: boolean } = Object.create(null);
[
    'revisions', 'revised', 'revauth', 'revdttm', 'deleted', 'revauthdel', 'revdttmdel', 'crauth', 'crdate', 'prauth', 'prdate',
    'mvauth', 'mvdate', 'mvf', 'mvt', 'mvfmf', 'mvfml', 'mvtof', 'mvtol', 'oldcprops', 'oldpprops', 'revtbl',
    // Row and cell revisions are not read (decision D-057); the words are only recognized to report that.
    'trauth', 'trdate', 'cellins', 'celldel', 'cellmerge'
].forEach((word: string): void => { REVISION_WORDS[word] = true; });

/** The default text of a text form field that names none: five spaces, as in the reference. */
const DEFAULT_FORM_TEXT: string = '     ';

/** Code pages whose bytes cannot be decoded one at a time. */
const MULTI_BYTE_CODE_PAGES: number[] = [932, 936, 949, 950, 1361, 10001, 10002, 10003, 10008, 20932, 51932, 54936, 65001];

/** What the previous token was. It decides whether the space after a control word is a delimiter. */
enum PreviousKind {
    Control = 0,
    Text = 1,
    Unknown = 2,
    GroupStart = 3,
    GroupEnd = 4
}

/** What is set aside while a header or footer is read, and put back when its group ends. */
interface SavedBody {
    readonly runs: PendingRun[];
    readonly currentRun: PendingRun | undefined;
    readonly lastWasText: boolean;
    readonly markInheritFrom: CharacterFormat | undefined;
    readonly paragraphStyleId: string | undefined;
    readonly pardSeen: boolean;
    readonly plainSeen: boolean;
    readonly lastMark: CharacterFormat | undefined;
    readonly lastParagraph: Paragraph | undefined;
    readonly early: Paragraph | undefined;
    readonly tables: _RtfTableBuilder;
}

/** A table destination being read. While one is active only its own words are processed. */
enum TableMode {
    None = 0,
    Font = 1,
    Color = 2,
    StyleSheet = 3,
    ListTable = 4,
    ListOverride = 5
}

/**
 * Drives the lexer and builds the document. Single pass, iterative, never recursive over group depth.
 *
 * @private
 */
export class _RtfParser implements _RtfCharHost {
    private readonly bytes: Uint8Array;
    private readonly doc: WordDocument;
    private readonly options: _RtfResolvedOptions;
    private readonly warnings: _RtfWarnings;
    private readonly unicode: _RtfUnicodeState = new _RtfUnicodeState();
    private readonly encoder: _RtfEncoder;
    private readonly fontTable: _RtfFontTable;
    private readonly colorTable: _RtfColorTable = new _RtfColorTable();
    private readonly styleSheet: _RtfStyleSheet = new _RtfStyleSheet();
    private readonly listTable: _RtfListTable = new _RtfListTable();
    /** Old-style paragraph numbering (`\pn`). */
    private readonly legacy: _RtfLegacyLists = new _RtfLegacyLists();
    /** The fields being read, the innermost last. */
    private fieldStack: _RtfField[] = [];
    /** Result text of a field waiting to be written as one run (flushed at a closing brace, tab, paragraph end). */
    private fieldText: string = '';
    /** Set while the name of a bookmark is read: which edge it is. */
    private bookmarkKind: _RtfMarkerKind | undefined = undefined;
    private bookmarkDepth: number = 0;
    private bookmarkName: string = '';
    /** The text setting of a `\formfield` being read (`ffname` and the like), its group depth and its text. */
    private formKind: string | undefined = undefined;
    private formDepth: number = 0;
    private formText: string = '';
    /** Track changes: the author table and the move ranges, and the writer of the changes. */
    private readonly revisionTable: _RtfRevisionTable = new _RtfRevisionTable();
    private readonly revisionWriter: _RtfRevisionWriter = new _RtfRevisionWriter(this.revisionTable);
    /** The runs, items and paragraph marks read inside a tracked change; they are written when the document has been read. */
    private readonly revisionLog: _RtfRevisionEntry[] = [];
    /**
     * The character state each open group started from. A closing brace puts the track change state of its group back from
     * here, because `\plain` pushes a state without a group boundary and the plain closing brace would leave it in effect.
     */
    private readonly revisionSaved: _RtfTextFormat[] = [];
    /** The depth of the group whose closing brace clears the track change state (see {@link endRevisionScope}), or 0. */
    private clearRevisionsAt: number = 0;
    private clearAfterClose: boolean = false;
    /** The depth of the group of `\revtbl` (0 when there is none) and the name of the author being read. */
    private revtblDepth: number = 0;
    private revisionAuthorText: string = '';
    /** The move range marker word being read (`mvfmf`, `mvfml`, `mvtof`, `mvtol`), the depth of its group and its text. */
    private moveMarkerKey: string | undefined = undefined;
    private moveMarkerDepth: number = 0;
    private moveMarkerText: string = '';
    /** The tags of the open move ranges. */
    private activeFromTag: string | undefined = undefined;
    private activeToTag: string | undefined = undefined;
    /** `{\*\oldcprops}`: the depth of its group, and the state of the group that holds it. */
    private oldCharDepth: number = 0;
    private oldCharOwner: _RtfTextFormat | undefined = undefined;
    /** `{\*\oldpprops}`: the depth of its group, the state that groups do not scope (kept apart), and the old format read. */
    private oldParaDepth: number = 0;
    private oldParaLineRule: boolean = false;
    private oldParaBorders: { [edge: string]: boolean } = {};
    private oldParaPending: _RtfTabStop = _newTabStop();
    private oldPara: _RtfOldParagraph | undefined = undefined;
    /** `\prauthN\prdateN` of the paragraph being read. */
    private paraChange: boolean = false;
    private paraAuthor: number = 0;
    private paraDttm: number = 0;
    private rowRevisionReported: boolean = false;
    /** Bookmark names written: true while the bookmark is open, false once it has been closed. */
    private readonly bookmarks: { [name: string]: boolean } = Object.create(null);
    /** The header or footer being read: paragraphs and tables go here instead of the section body. */
    private headerBody: Body | undefined = undefined;
    /** The depth of the group of the header or footer being read. */
    private headerDepth: number = 0;
    /** The bodies set aside while a header, footer or shape text is read, innermost last. */
    private readonly bodyStack: Array<{ body: Body | undefined; depth: number; saved: SavedBody }> = [];
    /** A paragraph that was started before its end, to hold a shape; the next paragraph end finishes it. */
    private earlyParagraph: Paragraph | undefined = undefined;
    /** The shapes being read, innermost last. */
    private readonly shapeStack: _RtfShape[] = [];
    /** Set while the name or the value of a shape property is read: 'sn' or 'sv', and its group depth and text. */
    private spKind: 'sn' | 'sv' | undefined = undefined;
    private spDepth: number = 0;
    private spText: string = '';
    private groupReported: boolean = false;
    /** The \\info group depth (0 when not inside one) and the string being read inside it. */
    private infoDepth: number = 0;
    private infoKind: string | undefined = undefined;
    private infoText: string = '';
    /** The shape written for each shp group. */
    private readonly shapes: Map<_RtfShape, Shape> = new Map<_RtfShape, Shape>();
    /** Tables: the words' state, and the tables being built. */
    private tables: _RtfTableBuilder;
    private readonly legacyHost: _RtfPnHost = {
        fontName: (index: number): string | undefined => {
            const font: ReturnType<_RtfFontTable['get']> = this.fontTable.get('f' + index);
            return font === undefined || font.name === null ? undefined : font.name.trim();
        },
        color: (index: number): { red: number; green: number; blue: number } | undefined => {
            return this.colorTable.has(index) ? this.colorTable.get(index) : undefined;
        }
    };
    /** The depth of the group of the `\list` and of the level being read, or 0. */
    private listDepth: number = 0;
    private levelDepth: number = 0;
    /** The depth of the `\\listpicture` group being read, or 0. */
    private listPictureDepth: number = 0;
    /** The depth of the `\\listname` group being read, or 0. */
    private listNameDepth: number = 0;
    /** The depth of the `\listtext` or `\pntext` group being read, or 0. Its `\pard` and `\plain` are ignored. */
    private listTextDepth: number = 0;
    private lexer!: _RtfLexer;
    private reader!: _RtfReader;
    /** The `\pict` group being read. */
    private pict: _RtfPicture | undefined = undefined;
    private cropReported: boolean = false;
    /** Per open group: text is dropped (ignorable or not-yet-handled destination, or nesting too deep). */
    private skipStack: boolean[] = [false];
    /** Per open group: inside a `\*` destination. */
    private destStack: boolean[] = [false];
    /**
     * Per open group: the saved character state. Groups opened inside a table do not push, as in the reference.
     * `\plain` pushes a frame without a group boundary and a closing brace pops one frame, so formatting set before
     * `\plain` in a group outlives the group (owner decision D-016: match DocIO).
     */
    private textStack: _RtfTextFormat[] = [new _RtfTextFormat()];
    /** The state that formatting words change. It is the top of the stack, except while a style is being read. */
    private curr: _RtfTextFormat = this.textStack[0];
    /** What each open group has seen, for the default-font lookup. */
    private groupInfo: GroupInfo[] = [{ count: 0, lastKey: '', lastWasValueless: false, marks: undefined }];
    /** True when the first control word of the document is `\rtf`. */
    private rtfFirst: boolean = false;
    private sawFirstControl: boolean = false;
    private depth: number = 1;
    /** Set by `\ltrch`; reset on `{` and not restored on `}`, as in the reference. */
    hasLtr: boolean = false;
    /** Set by a non-zero `\fcs`; same scoping as {@link hasLtr}. */
    complexScriptEnabled: boolean = false;
    private plainSeen: boolean = false;
    /** Paragraph format, tab stops and border targets. */
    private readonly para: _RtfParagraphState = new _RtfParagraphState();
    /** The mark of the last paragraph written to the document body. */
    private lastMark: CharacterFormat | undefined = undefined;
    /** The mark of the paragraph being read takes the formatting of this earlier mark first. */
    private markInheritFrom: CharacterFormat | undefined = undefined;
    /** The text runs of the paragraph being read. */
    private runs: PendingRun[] = [];
    private currentRun: PendingRun | undefined = undefined;
    /** True when the previous token ended as text, so that more text joins the current run. */
    private lastWasText: boolean = false;
    /** Set by `\endash` and `\emdash`: the text after them joins their run although they are control words. */
    private joinNextText: boolean = false;
    private tableMode: TableMode = TableMode.None;
    private tableStartDepth: number = 0;
    private styleSheetDone: boolean = false;
    private defaultFontIndex: number = 0;
    private paragraphStyleId: string | undefined = undefined;
    /** True until the empty paragraph a new document starts with has been filled. */
    private initialParagraphFree: boolean = true;
    /** Settings of the section being read. */
    private readonly sections: _RtfSectionState = new _RtfSectionState();
    private currentSection: Section | undefined = undefined;
    private previousSection: Section | undefined = undefined;
    /** After `\sect` the next section exists only once it gets a paragraph, so a trailing empty one is never created. */
    private newSectionPending: boolean = false;
    private sectionParagraphs: number = 0;
    /** True after `\pard` until the next `\par` or `\sect`. */
    private pardSeen: boolean = false;
    /** The last paragraph written to any section. */
    private lastParagraph: Paragraph | undefined = undefined;
    private defaultCodePage: number;
    private previousControl: string = '';
    private previousKey: string = '';
    private previousValue: string | null = null;
    private previousKind: PreviousKind = PreviousKind.Control;
    /** The last control word that produced no text (the reference keeps it for the `;` after `\colortbl`). */
    private lastControlWord: string = '';
    /** Text that replaces the control word as the "previous token" (text glued to `\fN`). */
    private afterOverride: string | undefined = undefined;
    /** True while consecutive `\'hh` tokens follow a `\uN` (the reference's "unicode present" flag). */
    private unicodePresent: boolean = false;
    /** True when the `\'hh` just decoded was a fallback of `\uN` in a double-byte charset. */
    private accentFallback: boolean = false;

    constructor(bytes: Uint8Array, doc: WordDocument, options?: RtfLoadOptions) {
        this.bytes = bytes;
        this.doc = doc;
        this.options = _resolveRtfOptions(options);
        this.defaultCodePage = this.options.defaultCodePage;
        this.warnings = new _RtfWarnings(this.options.onWarning);
        this.encoder = new _RtfEncoder((codePage: number): void => {
            this.warnings.report('unsupported-encoding', 'Code page ' + codePage + ' is not available; Windows-1252 is used instead.', 0);
        });
        this.fontTable = new _RtfFontTable((primary: string, alternate: string): void => {
            // The reference accepts any text as a key; the substitution table refuses a name that is blank, so such a pair
            // (a font entry with only a \falt name) is dropped with a warning and the font table entry stays (DV-069).
            if (primary.trim().length === 0 || alternate.trim().length === 0) {
                this.warnings.report('invalid-font', 'A substitute font name was dropped because a font name is blank.', this.lexer.tokenOffset);
                return;
            }
            try {
                doc.fontSubstitutionTable.set(primary, alternate);
            } catch (error) {
                this.warnings.report('invalid-font', 'A substitute font name could not be stored.', this.lexer.tokenOffset);
            }
        });
        this.tables = this.newTableBuilder();
    }

    /**
     * Gets the warnings produced so far.
     *
     * @returns {ReadonlyArray<RtfWarning>} The warnings.
     */
    get warningList(): ReadonlyArray<RtfWarning> {
        return this.warnings.items;
    }

    private get inDestination(): boolean {
        return this.destStack[this.destStack.length - 1];
    }

    private get bodySkip(): boolean {
        return this.skipStack[this.skipStack.length - 1];
    }

    /**
     * The current character state (part of the character-word host contract).
     *
     * @private
     * @returns {_RtfTextFormat} The result.
     */
    get format(): _RtfTextFormat {
        return this.curr;
    }

    /**
     * The color table (part of the character-word host contract).
     *
     * @private
     * @returns {_RtfColorTable} The result.
     */
    get colors(): _RtfColorTable {
        return this.colorTable;
    }

    /**
     * `\plain`: starts a fresh character state and pushes it as a frame of its own (see {@link textStack}).
     *
     * @private
     * @returns {void}
     */
    startPlain(): void {
        this.plainSeen = true;
        const previous: _RtfTextFormat = this.curr;
        this.curr = new _RtfTextFormat();
        // Tracked changes survive \plain (D-054; the reference clears them).
        this.curr.copyRevisionsFrom(previous);
        if (this.listTextDepth === 0) {
            // Inside a \listtext group the state is not pushed.
            this.textStack.push(this.curr);
        }
    }

    /**
     * Reports a control-word parameter that cannot be used.
     *
     * @private
     * @param {string} word - The control word.
     * @returns {void}
     */
    invalid(word: string): void {
        this.warnings.report('invalid-parameter', 'Control word parameter is out of range: ' + word, this.lexer.tokenOffset);
    }

    /**
     * Parses the input into the document. In tolerant mode this never throws for malformed input.
     *
     * @returns {void}
     */
    parse(): void {
        let data: Uint8Array = this.bytes;
        if (data.length > this.options.maxInputBytes) {
            this.fail('limit-exceeded', 'The RTF input is larger than maxInputBytes; only the first bytes are read.', 0);
            data = data.subarray(0, this.options.maxInputBytes);
        }
        const reader: _RtfReader = new _RtfReader(data);
        if (!this.readHeader(reader)) {
            return;
        }
        const lexer: _RtfLexer = new _RtfLexer(reader);
        this.lexer = lexer;
        this.reader = reader;
        let tooDeepReported: boolean = false;
        while (lexer.next()) {
            switch (lexer.kind) {
            case _RtfTokenKind.GroupStart:
                this.depth++;
                if (this.depth > this.options.maxGroupDepth && !tooDeepReported) {
                    tooDeepReported = true;
                    this.warnings.report('limit-exceeded', 'Group nesting exceeds maxGroupDepth; deeper content is skipped.', lexer.tokenOffset);
                }
                this.skipStack.push(this.bodySkip || this.depth > this.options.maxGroupDepth);
                this.destStack.push(this.inDestination);
                if (this.tableMode === TableMode.None) {
                    this.revisionSaved.push(this.curr);
                    this.textStack.push(this.curr.clone());
                    this.curr = this.textStack[this.textStack.length - 1];
                    this.curr.hasRtl = false;
                    this.hasLtr = false;
                    this.complexScriptEnabled = false;
                    this.para.groupStart();
                }
                this.groupInfo.push({ count: 0, lastKey: '', lastWasValueless: false, marks: undefined });
                this.after('{', PreviousKind.GroupStart);
                break;
            case _RtfTokenKind.GroupEnd:
                this.groupEnd();
                if (this.depth === 0) {
                    this.finish();
                    return;
                }
                break;
            case _RtfTokenKind.Control:
                this.control(lexer);
                break;
            case _RtfTokenKind.Text:
                this.textToken(lexer.text);
                break;
            case _RtfTokenKind.Semicolon:
                this.semicolon();
                break;
            case _RtfTokenKind.Binary:
                this.binaryToken();
                break;
            case _RtfTokenKind.LineBreak:
                // CR and LF produce no text but end the "after a control word" state.
                this.previousKind = PreviousKind.Unknown;
                break;
            default:
                break;
            }
        }
        // Input ended before the outermost group closed.
        this.fail('repaired-structure', 'The RTF input ended before all groups were closed.', reader.position);
        this.finish();
    }

    /**
     * Closes a group: pops the saved states and ends the table when the group that contains it closes.
     *
     * @returns {void}
     */
    private groupEnd(): void {
        if (this.infoKind !== undefined && this.depth === this.infoDepth + 1) {
            this.storeInfo(this.infoKind, this.infoText.trim());
            this.infoKind = undefined;
        }
        if (this.infoDepth > 0 && this.depth === this.infoDepth) {
            this.infoDepth = 0;
        }
        if (this.spKind !== undefined && this.depth === this.spDepth) {
            const shape: _RtfShape | undefined = this.shapeStack.length > 0 ? this.shapeStack[this.shapeStack.length - 1] : undefined;
            if (shape !== undefined) {
                if (this.spKind === 'sn') {
                    shape.pendingName = this.spText.trim();
                } else if (shape.pendingName.length > 0) {
                    shape.properties[shape.pendingName] = this.spText.trim();
                }
            }
            this.spKind = undefined;
        }
        if (this.formKind !== undefined && this.depth === this.formDepth) {
            this.storeFormText();
        }
        if (this.pict !== undefined && this.depth === this.pict.depth) {
            this.finishPicture();
        }
        this.fieldGroupEnd();
        if (this.headerBody !== undefined && this.depth === this.headerDepth) {
            this.endHeaderFooter();
        }
        if (this.shapeStack.length > 0 && this.shapeStack[this.shapeStack.length - 1].depth === this.depth) {
            this.finishShape();
        }
        this.revisionGroupEnd();
        this.depth--;
        if (this.listTextDepth > 0 && this.depth < this.listTextDepth) {
            this.listTextDepth = 0;
        }
        this.skipStack.pop();
        this.destStack.pop();
        this.unicode.endGroup();
        if (this.levelDepth > 0 && this.depth < this.levelDepth) {
            // The character state read in the level group belongs to the level.
            if (this.listTable.level !== undefined) {
                this.listTable.level.format = this.curr.clone();
            }
            this.levelDepth = 0;
            this.listTable.endLevelText();
            this.lexer.levelText = false;
        }
        if (this.listNameDepth > 0 && this.depth < this.listNameDepth) {
            this.listNameDepth = 0;
        }
        if (this.listPictureDepth > 0 && this.depth < this.listPictureDepth) {
            this.listPictureDepth = 0;
        }
        if (this.listDepth > 0 && this.depth < this.listDepth) {
            this.listTable.buildList(this.doc);
            this.listDepth = 0;
        }
        if (this.tableMode !== TableMode.None && this.depth < this.tableStartDepth) {
            if (this.tableMode === TableMode.Font) {
                this.fontTable.flushPending();
            } else if (this.tableMode === TableMode.StyleSheet) {
                this.styleSheet.resolveRelations();
                this.styleSheetDone = this.styleSheet.count > 0;
            }
            this.tableMode = TableMode.None;
        } else if (this.tableMode === TableMode.Font) {
            this.fontTable.flushPending();
        }
        if (this.tableMode === TableMode.StyleSheet) {
            // Tab stops of a style entry end with its group.
            this.para.clearTabs();
        }
        if (this.tableMode === TableMode.None) {
            if (this.textStack.length > 1) {
                this.textStack.pop();
            }
            this.curr = this.textStack[this.textStack.length - 1];
            this.para.groupEnd();
            const saved: _RtfTextFormat | undefined = this.revisionSaved.pop();
            if (saved !== undefined) {
                this.curr.copyRevisionsFrom(saved);
            }
            if (this.clearAfterClose) {
                this.curr.clearRevisions();
            }
        }
        this.clearAfterClose = false;
        if (this.groupInfo.length > 1) {
            this.groupInfo.pop();
        }
        // A closed group is a child of its parent that is not a control word.
        const parent: GroupInfo = this.groupInfo[this.groupInfo.length - 1];
        parent.count++;
        parent.lastKey = '';
        parent.lastWasValueless = false;
        this.after('}', PreviousKind.GroupEnd);
    }

    /**
     * Remembers the token just processed. Used by the space and fallback rules of the next token.
     *
     * @param {string} control - The token text.
     * @param {PreviousKind} kind - The token kind.
     * @returns {void}
     */
    private after(control: string, kind: PreviousKind): void {
        this.previousControl = control;
        this.previousKind = kind;
        this.lastWasText = kind === PreviousKind.Text;
    }

    /**
     * Notes a control word in its group, as the reference's token tree does. Only `\afN` right after a value-less
     * `\loch`, and value-less `\plain`, matter later, and never the first word of a group.
     *
     * @param {string} key - The control word without its parameter.
     * @param {string | null} value - The numeric parameter text, or null.
     * @returns {void}
     */
    private noteControl(key: string, value: string | null): void {
        if (!this.sawFirstControl) {
            this.sawFirstControl = true;
            this.rtfFirst = key === 'rtf';
        }
        const info: GroupInfo = this.groupInfo[this.groupInfo.length - 1];
        if (info.count >= 1) {
            if (key === 'af' && info.lastKey === 'loch' && info.lastWasValueless && value !== null) {
                (info.marks = info.marks === undefined ? [] : info.marks).push(Number(value));
            } else if (key === 'plain' && value === null) {
                (info.marks = info.marks === undefined ? [] : info.marks).push(-1);
            }
        }
        info.count++;
        info.lastKey = key;
        info.lastWasValueless = value === null;
    }

    private enterTable(mode: TableMode): void {
        this.tableMode = mode;
        this.tableStartDepth = this.depth;
    }

    private control(lexer: _RtfLexer): void {
        const raw: string = lexer.raw;
        const key: string = lexer.key;
        const value: string | null = lexer.value;
        if (raw.charCodeAt(0) !== 39) {
            this.unicodePresent = false;
        }
        const top: number = this.skipStack.length - 1;
        if (key === '*') {
            this.destStack[top] = true;
        }
        if (key === '*' || NON_BODY_DESTINATIONS[key] === true) {
            this.skipStack[top] = true;
        }
        this.afterOverride = undefined;
        this.noteControl(key, value);
        const emitted: boolean = this.tableMode === TableMode.None ? this.documentControl(lexer) : this.tableControl(lexer);
        this.previousKey = key;
        this.previousValue = value;
        if (!emitted) {
            this.lastControlWord = raw;
        }
        this.after(this.afterOverride !== undefined ? this.afterOverride : raw, emitted ? PreviousKind.Text : PreviousKind.Control);
        if (this.joinNextText) {
            this.lastWasText = true;
            this.joinNextText = false;
        }
    }

    /**
     * Control words outside the tables. Returns true when the word produced text.
     *
     * @param {_RtfLexer} lexer - The lexer.
     * @returns {boolean} The result.
     */
    private documentControl(lexer: _RtfLexer): boolean {
        const raw: string = lexer.raw;
        const key: string = lexer.key;
        const value: string | null = lexer.value;
        if (REVISION_WORDS[key.charCodeAt(key.length - 1) === 45 ? key.substring(0, key.length - 1) : key] === true) {
            this.revisionWord(key, value);
            return false;
        }
        switch (key) {
        case 'fonttbl':
            this.fontTable.begin();
            this.enterTable(TableMode.Font);
            return false;
        case 'colortbl':
            if (this.colorTable.count > 0) {
                // A second color table (for example in an embedded document) is ignored.
                this.skipStack[this.skipStack.length - 1] = true;
            } else {
                this.colorTable.begin();
                this.enterTable(TableMode.Color);
            }
            return false;
        case 'listtable':
            this.enterTable(TableMode.ListTable);
            return false;
        case 'listoverridetable':
            this.enterTable(TableMode.ListOverride);
            return false;
        case 'ls':
            if (!this.inDestination) {
                this.para.listKey = raw;
            }
            return false;
        case 'ilvl':
            if (!this.inDestination) {
                const level: number | undefined = this.intParam(value, 0, lexer);
                // The level is 0 to 8; a larger one is clamped instead of failing.
                this.para.listLevel = level === undefined ? undefined : Math.max(0, Math.min(8, level));
            }
            return false;
        case 'stylesheet':
            if (this.styleSheetDone) {
                this.skipStack[this.skipStack.length - 1] = true;
            } else {
                this.enterTable(TableMode.StyleSheet);
            }
            return false;
        case 'deff':
        case 'adeff': {
            const n: number | undefined = this.intParam(value, 0, lexer);
            if (n !== undefined) {
                this.defaultFontIndex = n;
            }
            return false;
        }
        case 'ansicpg': {
            const n: number | undefined = this.intParam(value, undefined, lexer);
            if (n !== undefined && _isAcceptedAnsiCodePage(n)) {
                this.defaultCodePage = n;
            }
            return false;
        }
        case 'f':
            return this.selectFont(lexer);
        case 's': {
            const style: ParagraphStyle | undefined = this.styleSheet.paragraphStyle(raw);
            if (style !== undefined) {
                // Properties the paragraph has not set get explicit defaults; the ones set before \sN are kept.
                this.para.pf.resetDefaults();
                this.paragraphStyleId = style.styleId;
            }
            return false;
        }
        case 'listtext':
        case 'pntext':
            this.listTextDepth = this.depth;
            return false;
        case 'pard':
            if (this.listTextDepth > 0) {
                // The \pard inside the numbering text of a list paragraph must not end its list.
                return false;
            }
            if (this.oldParaDepth > 0) {
                // Inside {\*\oldpprops} it starts the old formatting over and nothing else.
                this.para.restartGroupFormat();
                return false;
            }
            this.paraChange = false;
            this.oldPara = undefined;
            // Starts a new paragraph format and drops the style that earlier paragraphs carried over.
            this.para.pard();
            this.legacy.reset();
            this.paragraphStyleId = undefined;
            this.pardSeen = true;
            // The paragraph is outside a table unless \intbl or \itap follows; a row that is open stays open.
            this.tables.state.level = 0;
            this.tables.state.target = 'none';
            return false;
        case 'pict': {
            // A picture in an ignored group (a nonshppict, a shape) is not read.
            const top: number = this.skipStack.length - 1;
            const shape: _RtfShape | undefined = this.shapeStack.length > 0 ? this.shapeStack[this.shapeStack.length - 1] : undefined;
            const inShape: boolean = shape !== undefined && !shape.inResult;
            if ((!(top > 0 ? this.skipStack[top - 1] : false) || inShape) && this.pict === undefined) {
                this.pict = new _RtfPicture(this.depth);
            }
            return false;
        }
        case 'shppict':
            this.openGroup();
            return false;
        case 'pngblip':
        case 'jpegblip':
        case 'emfblip':
        case 'wmetafile':
            if (this.pict !== undefined) {
                this.pict.blip = key === 'pngblip' ? 'png' : key === 'jpegblip' ? 'jpeg' : key === 'emfblip' ? 'emf' : 'wmf';
                // The data that follows is read as one block.
                this.lexer.binaryMode = true;
            }
            return false;
        case 'dibitmap':
        case 'macpict':
            if (this.pict !== undefined) {
                this.pict.dropped = true;
                this.warnings.report('unsupported-picture', 'A picture of this kind (' + key + ') is not read.', this.lexer.tokenOffset);
            }
            return false;
        case 'picwgoal':
        case 'pichgoal':
        case 'picscalex':
        case 'picscaley':
            if (this.pict !== undefined) {
                const n: number = value === null ? 0 : Number(value);
                if (key === 'picwgoal') { this.pict.goalWidth = n; }
                if (key === 'pichgoal') { this.pict.goalHeight = n; }
                if (key === 'picscalex') { this.pict.scaleX = n; }
                if (key === 'picscaley') { this.pict.scaleY = n; }
            }
            return false;
        case 'piccropl':
        case 'piccropr':
        case 'piccropt':
        case 'piccropb':
            if (this.pict !== undefined && value !== null && Number(value) !== 0 && !this.cropReported) {
                this.cropReported = true;
                this.warnings.report('unsupported-picture', 'Picture cropping is not stored; the picture is shown uncropped.', this.lexer.tokenOffset);
            }
            return false;
        case 'bin':
            if (this.pict !== undefined && value !== null) {
                this.rawBytes(Number(value));
            }
            return false;
        case 'info':
            this.infoDepth = this.depth;
            return false;
        case 'title':
        case 'subject':
        case 'author':
        case 'operator':
        case 'manager':
        case 'company':
        case 'category':
        case 'keywords':
        case 'doccomm':
            if (this.infoDepth > 0 && this.depth === this.infoDepth + 1) {
                this.infoKind = key;
                this.infoText = '';
            }
            return false;
        case 'shp': {
            const top: number = this.skipStack.length - 1;
            if (!(top > 0 ? this.skipStack[top - 1] : false)) {
                this.shapeStack.push(new _RtfShape(this.depth));
            }
            return false;
        }
        case 'shpgrp':
            if (!this.groupReported) {
                this.groupReported = true;
                this.warnings.report('unsupported-shape', 'Shapes in a group are read as separate shapes; the group is not kept.', this.lexer.tokenOffset);
            }
            return false;
        case 'shprslt':
            if (this.shapeStack.length > 0) {
                this.shapeStack[this.shapeStack.length - 1].inResult = true;
            }
            return false;
        case 'sn':
        case 'sv':
            if (this.shapeStack.length > 0 && !this.shapeStack[this.shapeStack.length - 1].inResult) {
                this.spKind = key;
                this.spDepth = this.depth;
                this.spText = '';
            }
            return false;
        case 'shptxt': {
            const shape: _RtfShape | undefined = this.shapeStack.length > 0 ? this.shapeStack[this.shapeStack.length - 1] : undefined;
            if (shape !== undefined && !shape.inResult) {
                const written: Shape | undefined = this.ensureShape(shape);
                if (written !== undefined) {
                    const top: number = this.skipStack.length - 1;
                    this.skipStack[top] = false;
                    this.destStack[top] = false;
                    shape.inText = true;
                    written.textBody.items.clear();
                    this.enterBody(written.textBody, true);
                }
            }
            return false;
        }
        case 'field':
            if (!this.bodySkip) {
                const field: _RtfField = new _RtfField(this.depth);
                this.fieldStack.push(field);
                const outer: _RtfField | undefined = this.fieldStack.length > 1 ? this.fieldStack[this.fieldStack.length - 2] : undefined;
                if (outer !== undefined) {
                    this.flushInstruction(outer);
                }
                this.flushFieldText();
                this.pushMarker('begin', field, '');
            }
            return false;
        case 'formfield':
        case 'fftype':
        case 'ffres':
        case 'ffdefres':
        case 'ffsize':
        case 'ffhps':
        case 'ffrecalc':
        case 'ffprot':
        case 'ffname':
        case 'ffhelptext':
        case 'ffstattext':
        case 'ffentrymcr':
        case 'ffexitmcr':
        case 'ffl':
        case 'ffhaslistbox':
        case 'fftypetxt':
        case 'ffmaxlen':
        case 'ffdeftext':
        case 'ffformat':
            this.formWord(key, value);
            return false;
        case 'fldinst': {
            const field: _RtfField | undefined = this.topField();
            if (field !== undefined && this.openGroup()) {
                field.phase = 'instruction';
                field.instructionDepth = this.depth;
            }
            return false;
        }
        case 'fldrslt': {
            const field: _RtfField | undefined = this.topField();
            if (field !== undefined && this.openGroup()) {
                this.flushInstruction(field);
                this.separate(field);
                field.phase = 'result';
                field.resultDepth = this.depth;
            }
            return false;
        }
        case 'fldlock':
        case 'flddirty': {
            const field: _RtfField | undefined = this.topField();
            if (field !== undefined) {
                if (key === 'fldlock') { field.locked = true; } else { field.dirty = true; }
            }
            return false;
        }
        case 'bkmkstart':
        case 'bkmkend':
            if (this.openGroup()) {
                this.bookmarkKind = key === 'bkmkstart' ? 'bookmarkStart' : 'bookmarkEnd';
                this.bookmarkDepth = this.depth;
                this.bookmarkName = '';
            }
            return false;
        case 'header':
        case 'headerl':
        case 'headerr':
        case 'headerf':
        case 'footer':
        case 'footerl':
        case 'footerr':
        case 'footerf':
            this.beginHeaderFooter(key);
            return false;
        case 'sectd':
            // A section definition inside a row or a header is ignored, as in the reference.
            if (!this.tables.state.isRow && this.headerBody === undefined) {
                this.sections.sectionDefaults(this.lastControlWord);
            }
            return false;
        case 'trowd':
            this.tables.state.rowStart();
            return false;
        case 'cell':
        case 'nestcell':
            // The paragraph being read is the last one of the cell, even when it is empty.
            if (!this.bodySkip) {
                this.tables.state.inTable = true;
                this.endParagraph(false, false, true);
            }
            this.endRevisionScope();
            return false;
        case 'row':
        case 'nestrow':
            if (!this.bodySkip) {
                this.flushFieldText();
                this.tables.rowEnd();
                // Paragraph properties of the row do not carry over to the paragraph after it.
                this.para.pard();
            }
            this.endRevisionScope();
            return false;
        case 'nesttableprops': {
            // {\*\nesttableprops ...} holds the definition of a nested row. It is read like the rest of the body.
            const top: number = this.skipStack.length - 1;
            this.skipStack[top] = top > 0 ? this.skipStack[top - 1] : false;
            this.destStack[top] = top > 0 ? this.destStack[top - 1] : false;
            return false;
        }
        case 'sect':
            if (!this.bodySkip && this.headerBody === undefined) {
                // A section break ends the paragraph being read, even an empty one, then the section.
                this.endParagraph(false, true);
                this.finishSection();
            }
            this.endRevisionScope();
            return false;
        case 'cs': {
            const style: CharacterStyle | undefined = this.styleSheet.characterStyle(raw);
            if (style !== undefined) {
                this.curr.characterStyleId = style.styleId;
            }
            return false;
        }
        case 'par':
            if (!this.bodySkip) {
                this.endParagraph(false);
            }
            this.plainSeen = false;
            return false;
        case 'tab':
            // A tab always starts its own run.
            if (!this.bodySkip && !this.inDestination) {
                this.flushFieldText();
                this.para.tabCharacter();
                this.startRun('\t', false);
            }
            return false;
        case 'line':
        case 'page':
        case 'column':
            // Each is an inline break item at its exact position; none of them ends the paragraph or the section.
            if (!this.bodySkip && !this.inDestination) {
                this.flushFieldText();
                this.pushMarker('break', undefined, key === 'line' ? 'line' : key === 'page' ? 'page' : 'column');
            }
            return false;
        case 'bullet':
            if (!this.bodySkip && !this.inDestination) {
                this.startRun('•', false);
            }
            return false;
        default:
            return this.formattingWord(lexer);
        }
    }

    /**
     * Control words while a table destination is being read.
     * Returns true when the word produced text.
     *
     * @param {_RtfLexer} lexer - The lexer.
     * @returns {boolean} The result.
     */
    private tableControl(lexer: _RtfLexer): boolean {
        const raw: string = lexer.raw;
        const key: string = lexer.key;
        const value: string | null = lexer.value;
        switch (this.tableMode) {
        case TableMode.Font: {
            const font: _RtfFont | undefined = this.fontTable.current;
            if (key === 'f' || key === 'af') {
                this.fontTable.start(raw, this.intParam(value, 0, lexer) || 0);
            } else if (key === 'fcharset' && font !== undefined) {
                font.charset = this.intParam(value, 0, lexer) || 0;
            } else if (raw.charCodeAt(0) === 39) {
                return this.accent(raw);
            }
            return false;
        }
        case TableMode.Color:
            if (key === 'red' || key === 'green' || key === 'blue') {
                this.colorTable.setComponent(key, this.intParam(value, 0, lexer) || 0);
            }
            return false;
        case TableMode.ListTable:
            if (key === 'listpicture') {
                this.listPictureDepth = this.depth;
                // The group is ignorable (\\*) but its picture is read.
                this.skipStack[this.skipStack.length - 1] = false;
                return false;
            }
            if (this.listPictureDepth > 0) {
                // The picture of a picture bullet is read like any picture; finishPicture keeps it for the list table.
                return this.documentControl(lexer);
            }
            return this.listControl(lexer);
        case TableMode.ListOverride:
            return this.listControl(lexer);
        default:
            if (key === 's') {
                this.styleSheet.startParagraph(raw);
                // Each style starts from a fresh character state and paragraph format that are not on the stacks.
                this.curr = new _RtfTextFormat();
                this.para.startStyle();
                return false;
            }
            if (key === 'ls' && this.tableMode === TableMode.StyleSheet) {
                this.para.listKey = raw;
                return false;
            }
            if (key === 'ilvl' && this.tableMode === TableMode.StyleSheet) {
                const styleLevel: number | undefined = this.intParam(value, 0, lexer);
                this.para.listLevel = styleLevel === undefined ? undefined : Math.max(0, Math.min(8, styleLevel));
                return false;
            }
            if (key === 'cs') {
                this.styleSheet.startCharacter(raw);
                this.curr = new _RtfTextFormat();
                return false;
            }
            if (this.tableMode === TableMode.StyleSheet) {
                if (key === 'ts' || key === 'ds') {
                    if (key === 'ts') {
                        this.styleSheet.startTable(raw);
                    } else {
                        this.styleSheet.startSection(raw);
                    }
                    this.curr = new _RtfTextFormat();
                    this.para.startStyle();
                    return false;
                }
                if (this.styleSheet.readMeta(key, value)) {
                    return false;
                }
            }
            return this.formattingWord(lexer);
        }
    }

    /**
     * Words inside the list table and the override table. Returns true when the word produced text.
     *
     * @param {_RtfLexer} lexer - The lexer.
     * @returns {boolean} The result.
     */
    private listControl(lexer: _RtfLexer): boolean {
        const key: string = lexer.key;
        const raw: string = lexer.raw;
        const value: string | null = lexer.value;
        const table: _RtfListTable = this.listTable;
        const number: number = this.intParam(value, 0, lexer) || 0;
        if (raw.charCodeAt(0) === 39) {
            table.levelTextToken(raw);
            return false;
        }
        const level: _RtfListLevel | undefined = table.level;
        const override: _RtfListOverride | undefined = table.override;
        switch (key) {
        case 'list':
            table.beginList();
            this.listDepth = this.depth;
            return false;
        case 'listname':
            if (this.tableMode === TableMode.ListTable && table.list !== undefined) {
                table.list.listName = '';
                this.listNameDepth = this.depth;
            }
            return false;
        case 'listsimple':
            if (this.tableMode === TableMode.ListTable && table.list !== undefined) { table.list.simple = number !== 0; }
            return false;
        case 'listhybrid':
            if (this.tableMode === TableMode.ListTable && table.list !== undefined) { table.list.hybrid = true; }
            return false;
        case 'listtemplateid':
        case 'listtemplateid-':
            if (this.tableMode === TableMode.ListTable && table.list !== undefined && table.level === undefined) {
                table.list.templateId = raw;
            }
            return false;
        case 'listid':
        case 'listid-':
            if (this.tableMode === TableMode.ListTable) {
                table.setListId(raw);
            } else if (override !== undefined) {
                override.listKey = raw;
            }
            return false;
        case 'listoverride':
            table.override = { listKey: undefined, count: 0, levels: [] };
            return false;
        case 'listoverridecount':
            if (override !== undefined) { override.count = number; }
            return false;
        case 'ls':
            if (this.tableMode === TableMode.ListOverride) { table.registerOverride(raw); }
            return false;
        case 'lfolevel':
            if (override !== undefined) { override.levels.push({ overrideStartAt: false, overrideFormat: false, startAt: undefined }); }
            return false;
        case 'listoverridestartat':
        case 'listoverrideformat': {
            const lfo: _RtfLfoLevel | undefined = override === undefined ? undefined : override.levels[override.levels.length - 1];
            if (lfo !== undefined) {
                if (key === 'listoverridestartat') { lfo.overrideStartAt = true; } else { lfo.overrideFormat = true; }
            }
            return false;
        }
        case 'listlevel':
            if (this.tableMode === TableMode.ListTable) {
                table.beginLevel();
                // Each level starts from a fresh character state that is not on the stack.
                this.curr = new _RtfTextFormat();
                this.levelDepth = this.depth;
                this.lexer.levelText = false;
            }
            return false;
        case 'levelnfc':
        case 'levelnfcn':
            if (level !== undefined) {
                level.pattern = _patternOf(number);
                level.nfc = number;
            }
            return false;
        case 'leveljc':
            if (level !== undefined && number >= 0 && number <= 2) {
                level.alignment = [ListNumberAlignment.Left, ListNumberAlignment.Center, ListNumberAlignment.Right][number];
            }
            return false;
        case 'levelfollow':
            if (level !== undefined && number >= 0 && number <= 2) {
                level.follow = [FollowCharacterType.Tab, FollowCharacterType.Space, FollowCharacterType.Nothing][number];
            }
            return false;
        case 'levelstartat':
            if (this.tableMode === TableMode.ListOverride) {
                const lfo: _RtfLfoLevel | undefined = override === undefined ? undefined : override.levels[override.levels.length - 1];
                if (lfo !== undefined) { lfo.startAt = number; }
            } else if (level !== undefined) {
                level.startAt = number;
            }
            return false;
        case 'levellegal':
            if (level !== undefined) { level.legal = number !== 0; }
            return false;
        case 'levelpicture':
            if (level !== undefined) { level.pictureIndex = number; }
            return false;
        case 's':
            if (level !== undefined && this.tableMode === TableMode.ListTable) { level.styleRef = raw; }
            return false;
        case 'levelnorestart':
            if (level !== undefined) { level.noRestart = number === 1; }
            return false;
        case 'levelold':
            if (level !== undefined) { level.legacy = value !== '0'; }
            return false;
        case 'levelspace':
            // Only a legacy level takes its tab stop from \levelspace, as in the reference.
            if (level !== undefined && level.legacy) { level.tabs.push(number / 20); }
            return false;
        case 'leveltext':
            table.beginLevelText();
            this.lexer.levelText = true;
            return false;
        case 'li':
        case 'lin':
            if (level !== undefined) { level.leftIndent = number / 20; }
            return false;
        case 'li-':
        case 'lin-':
            if (level !== undefined) { level.leftIndent = -number / 20; }
            return false;
        case 'fi':
            if (level !== undefined) { level.firstLineIndent = number / 20; }
            return false;
        case 'fi-':
            if (level !== undefined) { level.firstLineIndent = -number / 20; }
            return false;
        case 'tx':
            if (level !== undefined) { level.tabs.push(number / 20); }
            return false;
        case 'u':
        case 'u-':
            // A bullet written as a Unicode character.
            if (level !== undefined) {
                const character: string = String.fromCharCode((key === 'u' ? number : 65536 - number) & 0xFFFF);
                level.bullet = character;
                table.levelTextPlain(character);
            }
            return false;
        default:
            return this.formattingWord(lexer);
        }
    }

    /**
     * Gives the paragraph an old-style (Word 6) list. Consecutive numbered paragraphs with the same definition share
     * one list style so the numbering continues; a different definition, or a paragraph that is not numbered in
     * between, starts a new list. A continuation paragraph (`\pnlvlcont`) has no number and keeps the list going.
     *
     * @param {Paragraph} target - The paragraph.
     * @returns {void}
     */
    private applyLegacyList(target: Paragraph): void {
        const legacy: _RtfLegacyLists = this.legacy;
        const kind: _RtfLegacyLists['def']['kind'] = legacy.def.kind;
        if (this.para.listKey !== undefined || kind === undefined) {
            legacy.chainKey = undefined;
            legacy.chainStyle = undefined;
            legacy.reset();
            return;
        }
        if (kind === 'cont') {
            legacy.reset();
            return;
        }
        const key: string = legacy.key();
        let name: string | undefined = kind === 'bullet' ? legacy.bulletStyles[key] : (legacy.chainKey === key ? legacy.chainStyle : undefined);
        try {
            if (name === undefined) {
                name = this.listTable.nextName('RtfPn');
                const type: ReturnType<_RtfLegacyLists['listType']> = legacy.listType();
                writeListStyle(this.doc.addListStyle(type, name), { key: key, levels: legacy.levels(), listType: type, styleName: name });
                if (kind === 'bullet') {
                    legacy.bulletStyles[key] = name;
                }
            }
            target.listFormat.applyStyle(name);
            target.listFormat.listLevelNumber = legacy.def.level;
        } catch (error) {
            this.warnings.report('invalid-list', 'An old-style list could not be applied to a paragraph.', this.lexer.tokenOffset);
        }
        legacy.chainKey = kind === 'number' ? key : undefined;
        legacy.chainStyle = kind === 'number' ? name : undefined;
        legacy.reset();
    }

    /**
     * Gives the paragraph its list: the style of its `\lsN` and the level of its `\ilvlN`. The first paragraph of
     * an `\ls` whose override restarts the numbering restarts it.
     *
     * @param {Paragraph} target - The paragraph.
     * @returns {void}
     */
    private applyList(target: Paragraph): void {
        const key: string | undefined = this.para.listKey;
        if (key === undefined) {
            return;
        }
        const entry: ReturnType<_RtfListTable['find']> = this.listTable.find(key);
        if (entry === undefined) {
            return;
        }
        try {
            target.listFormat.applyStyle(entry.styleName);
            target.listFormat.listLevelNumber = this.para.listLevel === undefined ? 0 : this.para.listLevel;
            if (entry.restartAt !== undefined && !entry.restarted) {
                entry.restarted = true;
                target.listFormat.restartNumbering(entry.restartAt);
                entry.instanceId = target.listFormat.listId;
            } else if (entry.instanceId !== undefined) {
                target.listFormat.listId = entry.instanceId;
            }
        } catch (error) {
            this.warnings.report('invalid-list', 'The list ' + key + ' could not be applied to a paragraph.', this.lexer.tokenOffset);
        }
    }

    /**
     * Character-formatting words, then `\fN`, then the text words. Shared by the body and the style sheet.
     * Returns true when the word produced text.
     *
     * @param {_RtfLexer} lexer - The lexer.
     * @returns {boolean} The result.
     */
    private formattingWord(lexer: _RtfLexer): boolean {
        const key: string = lexer.key;
        if (key === 'f') {
            return this.selectFont(lexer);
        }
        if (this.legacy.word(key, lexer.value, this.legacyHost)) {
            return false;
        }
        if (_applyCharWord(key, lexer.value, this)) {
            const glued: string | null = lexer.value2;
            if (glued !== null && _readsGluedText(key)) {
                this.emit(glued, false);
                this.afterOverride = glued;
                return true;
            }
            return false;
        }
        if (this.shapeStack.length > 0 && this.tableMode === TableMode.None && this.shapeWord(key, lexer.value)) {
            return false;
        }
        if (this.tableMode === TableMode.None && _applyTableWord(key, lexer.value, this.tables.state, this.colorTable)) {
            return false;
        }
        if (_applyParagraphWord(key, lexer.value, this.para, this.colorTable)) {
            return false;
        }
        if (_applySectionWord(key, lexer.value, this.sections)) {
            return false;
        }
        return this.textControl(lexer);
    }

    /**
     * `\uN`, `\ucN`, control symbols and `\'hh`. Shared by the body and the style sheet.
     * Returns true when the word produced text.
     *
     * @param {_RtfLexer} lexer - The lexer.
     * @returns {boolean} The result.
     */
    private textControl(lexer: _RtfLexer): boolean {
        const key: string = lexer.key;
        const value: string | null = lexer.value;
        switch (key) {
        case 'uc':
            this.unicode.pushUc(this.intParam(value, 0, lexer) || 0);
            return false;
        case 'u':
        case 'u-': {
            this.unicode.beginUnicode();
            const n: number | undefined = this.intParam(value, 0, lexer);
            if (n === undefined) {
                return false;
            }
            this.emit(this.unicode.unicodeText(key === 'u' ? n : 65536 - n), true);
            return true;
        }
        case 'lquote':
        case 'rquote':
        case 'ldblquote':
        case 'rdblquote':
        case 'endash':
        case 'emdash': {
            // The reference adds these straight to the run: the character joins the previous run when the previous
            // token was text, a following space is still the word's delimiter, and following text starts a new run.
            // Only the dashes make the next text join. The reference emits an ASCII quote for the double quotes (DV-014).
            if (!this.inDestination && !this.bodySkip && this.tableMode === TableMode.None) {
                const text: string = key === 'lquote' ? '‘' : key === 'rquote' ? '’'
                    : key === 'ldblquote' ? '“' : key === 'rdblquote' ? '”' : key === 'endash' ? '–' : '—';
                this.addText(text, false);
            }
            this.joinNextText = key === 'endash' || key === 'emdash';
            return false;
        }
        default:
            return this.specialCharacter(lexer.raw);
        }
    }

    /**
     * `\fN` in the body: selects a font from the table. Text glued to the word is read as text.
     *
     * @param {_RtfLexer} lexer - The lexer.
     * @returns {boolean} The result.
     */
    private selectFont(lexer: _RtfLexer): boolean {
        const glued: string | null = lexer.value2;
        const fontKey: string = glued !== null ? lexer.key + (lexer.value === null ? '' : lexer.value) : lexer.raw;
        const found: _RtfFont | undefined = this.fontTable.get(fontKey);
        if (found !== undefined) {
            this.fontTable.current = found;
            this.curr.fontFamily = found.name === null ? '' : found.name.trim();
        }
        if (glued !== null) {
            this.emit(glued, false);
            this.afterOverride = glued;
            return true;
        }
        return false;
    }

    /**
     * Control symbols and `\'hh`. Returns true when text was produced.
     * Nothing is produced inside a `\*` destination.
     *
     * @param {string} raw - The raw control token without the backslash.
     * @returns {boolean} The result.
     */
    private specialCharacter(raw: string): boolean {
        if (this.inDestination && !this.readsRevisionText()) {
            return false;
        }
        const first: number = raw.charCodeAt(0);
        if (first === 39) {
            return this.accent(raw);
        }
        let text: string | undefined;
        if (first === 95) {
            text = raw.replace(/_/g, '‑');
        } else if (first === 126) {
            text = raw.replace(/~/g, ' ');
        } else if (first === 45) {
            text = raw.replace(/-/g, '­');
        } else if (raw === 'zwbo' || raw === 'zwnj') {
            text = '‌';
        } else if (raw === 'zwnbo' || raw === 'zwj') {
            text = '‍';
        }
        if (text === undefined) {
            return false;
        }
        this.emit(text, true);
        return true;
    }

    /**
     * Handles `\'hh` (raw is `'hh` plus any text glued to it). Returns true when text was produced.
     *
     * @param {string} raw - The raw control token without the backslash.
     * @returns {boolean} The result.
     */
    private accent(raw: string): boolean {
        if (this.inDestination && !this.readsRevisionText()) {
            if (this.previousKey === 'pntxtb') {
                this.legacy.bulletEscape(raw);
            }
            return false;
        }
        if (this.unicode.omitAccent()) {
            // A fallback character of the previous \uN; only text glued to it is kept.
            if (raw.length > 3) {
                this.emit(raw.substring(3), true);
                return true;
            }
            return false;
        }
        this.accentFallback = this.isFallbackToken(raw);
        this.emit(this.accentText(raw), true);
        return true;
    }

    /**
     * Tells whether the `\'hh` run directly follows a `\uN` and so is its fallback.
     *
     * @param {string} raw - The raw control token without the backslash.
     * @returns {boolean} The result.
     */
    private isFallbackToken(raw: string): boolean {
        if (raw.length === 0 || raw.length % 3 !== 0) {
            return false;
        }
        for (let i: number = 0; i < raw.length; i += 3) {
            if (raw.charAt(i) !== '\'' || hexValue(raw, i + 1) < 0) {
                this.unicodePresent = false;
                return false;
            }
        }
        if ((this.previousKey === 'u' || this.previousKey === 'u-') && !this.unicodePresent) {
            this.unicodePresent = true;
            return true;
        }
        return this.unicodePresent;
    }

    /**
     * The charset that decodes the current text: the font being read in the font table; in the body the font
     * selected last, but only while the text is in that font's scope, otherwise 1 (Windows-1252), as the reference does.
     *
     * @returns {number} The result.
     */
    private currentCharset(): number {
        const font: _RtfFont | undefined = this.fontTable.current;
        if (this.tableMode === TableMode.Font && font !== undefined) {
            return font.charset;
        }
        if (font === undefined || this.curr.fontFamily !== font.name) {
            return 1;
        }
        return font.charset;
    }

    /**
     * Decodes `\'hh` through the code page of the current font. A double-byte charset reads ahead for the second byte.
     *
     * @param {string} raw - The raw control token without the backslash.
     * @returns {string} The result.
     */
    private accentText(raw: string): string {
        let value: number = raw.length > 2 ? Math.max(hexValue(raw, 1), 0) : 0;
        let glued: string = '';
        let text: string = '';
        if (value !== 0x3F) {
            // With no font in scope the default font (\deff) decides the encoding, for this character only.
            let adopted: boolean = false;
            if (this.curr.fontFamily.length === 0 && this.tableMode !== TableMode.Font) {
                const ids: ReadonlyArray<string> = this.fontTable.ids;
                for (let i: number = 0; i < ids.length; i++) {
                    const parts: string[] = ids[i].split('f');
                    if (parts[parts.length - 1] === String(this.defaultFontIndex)) {
                        const font: _RtfFont | undefined = this.fontTable.get(ids[i]);
                        if (font !== undefined && font.name !== null) {
                            this.fontTable.current = font;
                            this.curr.fontFamily = font.name.trim();
                            adopted = true;
                        }
                        break;
                    }
                }
            }
            const charset: number = this.currentCharset();
            let codePage: number = _charsetToCodePage(charset, this.defaultCodePage);
            const afterUnicode: boolean = (this.previousKey === 'u' || this.previousKey === 'u-')
                && this.previousValue !== null && /[0-9]/.test(this.previousValue.charAt(0));
            let bytes: number[] = [value];
            if (_isDoubleByteCharset(charset) && !afterUnicode) {
                const mark: _RtfLexerMark = this.lexer.mark();
                let next: boolean = this.lexer.next();
                while (next && this.lexer.kind === _RtfTokenKind.LineBreak) {
                    next = this.lexer.next();
                }
                const second: number = next && this.lexer.kind === _RtfTokenKind.Control && this.lexer.raw.charCodeAt(0) === 39
                    && this.lexer.raw.length > 2 ? hexValue(this.lexer.raw, 1) : -1;
                if (second >= 0) {
                    bytes = [value, second];
                    value = (second << 8) | (value & 0xFF);
                    glued = this.lexer.raw.length > 3 ? this.lexer.raw.substring(3) : '';
                    this.previousKey = this.lexer.key;
                    this.previousValue = this.lexer.value;
                } else {
                    const groupStart: boolean = next && this.lexer.kind === _RtfTokenKind.GroupStart;
                    this.lexer.reset(mark);
                    if (groupStart) {
                        // A single byte followed by a group start is read with the default charset, as the reference does.
                        codePage = 1252;
                    }
                }
            }
            text = this.encoder.decode(codePage, bytes);
            if (adopted) {
                this.curr.fontFamily = '';
            }
        } else if (this.previousKey === 'u' || this.previousKey === 'u-') {
            // The question mark after \uN yields the \uN character again; the fallback rule then drops it.
            text = String.fromCharCode((this.previousValue === null ? 0 : parseInt(this.previousValue, 10)) & 0xFFFF);
        } else {
            // A bare \'3f is a question mark. The reference emits nothing (DV-008, owner: follow Word).
            text = '?';
        }
        if (raw.length > 3) {
            text += raw.substring(3);
        }
        return text + glued;
    }

    /**
     * Handles a run of text. Applies the delimiter-space rule, then the shared fallback and encoding steps.
     *
     * @param {string} text - The text.
     * @returns {void}
     */
    private textToken(text: string): void {
        let value: string | null = text;
        if (value.charCodeAt(0) === 32) {
            value = this.removeDelimiterSpace(value);
        }
        if (value === null) {
            return;
        }
        this.emit(value, false);
        this.after(text, PreviousKind.Text);
    }

    /**
     * `;` ends a font, color or style entry inside a table. Elsewhere it is text.
     *
     * @returns {void}
     */
    private semicolon(): void {
        if (this.tableMode === TableMode.None && this.revtblDepth > 0 && this.depth === this.revtblDepth + 1) {
            // `;` ends the name of an author in the revision table.
            this.revisionTable.authors.push(this.revisionAuthorText);
            this.revisionAuthorText = '';
            this.after(';', PreviousKind.Unknown);
            return;
        }
        if (this.listTable.inLevelText) {
            this.listTable.endLevelText();
            this.lexer.levelText = false;
        }
        if (this.lastControlWord === 'colortbl') {
            this.colorTable.resetIndex();
        }
        if (this.tableMode === TableMode.Color && this.previousKey === 'blue') {
            this.colorTable.add();
        } else if (this.tableMode === TableMode.Font) {
            this.fontTable.addCurrent();
        } else if (this.tableMode === TableMode.StyleSheet) {
            this.styleSheet.finishEntry(this.doc, this.curr, this.para);
        } else {
            this.emit(';', false);
            this.after(';', PreviousKind.Text);
            return;
        }
        this.after(';', PreviousKind.Unknown);
    }

    /**
     * The first space after a control word ends the word and is not text. It is kept after `\'hh`, after text,
     * after a group boundary and after a line break. A single space alone yields nothing.
     *
     * @param {string} text - The text.
     * @returns {string | null} The result.
     */
    private removeDelimiterSpace(text: string): string | null {
        const afterPositiveUnicode: boolean = this.previousControl.charAt(0) === 'u' && this.previousControl.length > 1
            && /[0-9]/.test(this.previousControl.charAt(1)) && this.previousKey === 'u';
        const drop: boolean = afterPositiveUnicode
            || (this.previousKind === PreviousKind.Control && this.previousControl.charAt(0) !== '\'');
        if (!drop) {
            return text;
        }
        return text.length > 1 ? text.substring(1) : null;
    }

    /**
     * Shared tail for every piece of text: drop the fallback characters that follow `\uN`, then hand the text to
     * whatever is being read (a font name, a style name or the body). Raw bytes are decoded only for the body;
     * text from `\uN`, `\'hh` and control symbols is already decoded (`special`).
     * The fallback rule runs everywhere so the counters stay in step.
     *
     * @param {string} text - The text.
     * @param {boolean} special - True when the text is already decoded.
     * @returns {void}
     */
    private emit(text: string, special: boolean): void {
        let value: string = text;
        const prev: string = this.previousControl;
        const followsUnicode: boolean = value.length > 0 && prev.length > 0 && prev.charAt(0) === 'u'
            && ((prev.length > 1 && this.previousKey === 'u' && /[0-9]/.test(prev.charAt(1)))
                || (prev.length > 2 && this.previousKey === 'u-' && /[0-9]/.test(prev.charAt(2))));
        if (followsUnicode) {
            value = this.unicode.skipFallback(value);
        } else if (this.accentFallback && _isDoubleByteCharset(this.currentCharset())) {
            value = value.substring(1);
        }
        this.accentFallback = false;
        switch (this.tableMode) {
        case TableMode.Font: {
            const font: _RtfFont | undefined = this.fontTable.current;
            if (font !== undefined) {
                if (!this.inDestination) {
                    font.name = (font.name === null ? '' : font.name) + value;
                } else if (this.previousKey === 'falt') {
                    font.alternate = (font.alternate === null ? '' : font.alternate) + value;
                }
            }
            return;
        }
        case TableMode.ListTable:
            if (this.listNameDepth > 0 && this.depth === this.listNameDepth && this.listTable.list !== undefined) {
                this.listTable.list.listName = (this.listTable.list.listName === undefined ? '' : this.listTable.list.listName) + value;
            }
            this.listTable.levelTextPlain(value);
            return;
        case TableMode.Color:
        case TableMode.ListOverride:
            return;
        case TableMode.StyleSheet:
            this.styleSheet.appendName(value);
            return;
        default:
            if (this.infoKind !== undefined && this.depth === this.infoDepth + 1) {
                this.infoText += special ? value : this.decodeBytes(value);
                return;
            }
            if (this.spKind !== undefined && this.depth === this.spDepth) {
                this.spText += special ? value : this.decodeBytes(value);
                return;
            }
            if (this.formKind !== undefined && this.depth === this.formDepth) {
                this.formText += special ? value : this.decodeBytes(value);
                return;
            }
            if (this.bookmarkKind !== undefined && this.depth === this.bookmarkDepth) {
                this.bookmarkName += special ? value : this.decodeBytes(value);
                return;
            }
            if (this.readsRevisionText()) {
                if (this.moveMarkerKey !== undefined && this.depth === this.moveMarkerDepth) {
                    this.moveMarkerText += special ? value : this.decodeBytes(value);
                } else {
                    this.revisionAuthorText += special ? value : this.decodeBytes(value);
                }
                return;
            }
            if (this.inDestination) {
                // Text of \pntxta and \pntxtb is the suffix and prefix of an old-style number.
                this.legacy.text(this.previousKey, value);
                return;
            }
            if (this.bodySkip) {
                return;
            }
            this.addText(special ? value : this.decodeBytes(value), true);
        }
    }

    /**
     * Decodes raw text bytes (each character is one byte) through the code page of the current font.
     * GB2312 text is decoded as a whole; other double-byte pages are decoded byte by byte, as the reference does.
     *
     * @param {string} text - The text.
     * @returns {string} The result.
     */
    private decodeBytes(text: string): string {
        let needsDecoding: boolean = false;
        for (let i: number = 0; i < text.length; i++) {
            const code: number = text.charCodeAt(i);
            if (code === 0 || code >= 0x80) {
                needsDecoding = true;
                break;
            }
        }
        if (!needsDecoding) {
            return text;
        }
        const codePage: number = _charsetToCodePage(this.currentCharset(), this.defaultCodePage);
        const bytes: number[] = [];
        for (let i: number = 0; i < text.length; i++) {
            bytes.push(text.charCodeAt(i) & 0xFF);
        }
        if (codePage === 936 || MULTI_BYTE_CODE_PAGES.indexOf(codePage) < 0) {
            return this.encoder.decode(codePage, bytes);
        }
        let out: string = '';
        for (let i: number = 0; i < bytes.length; i++) {
            out += this.encoder.decode(codePage, [bytes[i]]);
        }
        return out;
    }

    /**
     * Reads a numeric parameter. Values that do not fit a 32-bit integer are ignored with a warning
     * (the reference would abort the whole parse).
     *
     * @param {string | null} value - The numeric parameter text, or null.
     * @param {number | undefined} fallback - The value to use when there is no parameter.
     * @param {_RtfLexer} lexer - The lexer.
     * @returns {number | undefined} The result.
     */
    private intParam(value: string | null, fallback: number | undefined, lexer: _RtfLexer): number | undefined {
        if (value === null) {
            return fallback;
        }
        const n: number = Number(value);
        if (!isFinite(n) || n > 2147483647) {
            this.warnings.report('invalid-parameter', 'Control word parameter is out of range: ' + lexer.raw.substring(0, 32), lexer.tokenOffset);
            return undefined;
        }
        return n;
    }

    /**
     * Adds text to the current run when the previous token was text, otherwise starts a new run.
     * Any control word or brace between two pieces of text therefore starts a new run, as in the reference.
     *
     * @param {string} text - The text.
     * @param {boolean} inherit - The inherit.
     * @returns {void}
     */
    private addText(text: string, inherit: boolean): void {
        const field: _RtfField | undefined = this.topField();
        if (field !== undefined && field.phase === 'instruction') {
            field.instruction += text;
            if (field.pending.length === 0) {
                field.pendingFormat = this.curr.clone();
            }
            field.pending += text;
            return;
        }
        if (field !== undefined && field.phase === 'result') {
            this.fieldText += text;
            return;
        }
        if (this.lastWasText && this.currentRun !== undefined) {
            this.currentRun.text += text;
            return;
        }
        this.startRun(text, inherit);
    }

    /**
     * Starts a run that carries a copy of the current character state.
     *
     * @param {string} text - The text.
     * @param {boolean} inherit - The inherit.
     * @returns {void}
     */
    private startRun(text: string, inherit: boolean): void {
        // A run whose format is entirely default, with no \plain since the last \par, takes over the formatting of
        // the last paragraph mark in the body (the reference does this, including its side effects: D-023).
        const inheritFrom: CharacterFormat | undefined = inherit && !this.plainSeen && this.lastMark !== undefined && this.curr.isDefault()
            ? this.lastMark : undefined;
        if (inheritFrom !== undefined) {
            this.markInheritFrom = inheritFrom;
        }
        const run: PendingRun = {
            text: text,
            format: this.curr.clone(),
            paragraphStyleId: this.paragraphStyleId,
            defaultFontName: this.defaultFontFor(text),
            inheritFrom: inheritFrom,
            fromTag: this.activeFromTag,
            toTag: this.activeToTag
        };
        this.runs.push(run);
        this.currentRun = run;
    }

    /**
     * The font to use when the state names none. It is the default font (`\deffN`), unless an earlier
     * `\loch\afN` in an open group selects another one. A `\plain` found first selects the default font.
     *
     * @param {string} text - The text of the new run.
     * @returns {string | undefined} The font name, or undefined when there is none.
     */
    private defaultFontFor(text: string): string | undefined {
        if (this.curr.fontFamily.length > 0 || this.tableMode !== TableMode.None || text.length === 0) {
            return undefined;
        }
        let index: string = String(this.defaultFontIndex);
        if (this.rtfFirst && this.groupInfo[this.groupInfo.length - 1].count > 0) {
            for (let g: number = this.groupInfo.length - 1; g >= 0; g--) {
                const marks: number[] | undefined = this.groupInfo[g].marks;
                if (marks !== undefined && marks.length > 0) {
                    const mark: number = marks[marks.length - 1];
                    if (mark >= 0) {
                        index = String(mark);
                    }
                    break;
                }
            }
        }
        let name: string | undefined;
        const ids: ReadonlyArray<string> = this.fontTable.ids;
        for (let i: number = 0; i < ids.length; i++) {
            const parts: string[] = ids[i].split('f');
            if (parts[parts.length - 1] === index) {
                const font: _RtfFont | undefined = this.fontTable.get(ids[i]);
                name = font !== undefined && font.name !== null ? font.name : name;
            }
        }
        return name;
    }

    /**
     * Writes the paragraph: its style, paragraph format, tab stops, runs, and the character format of its mark.
     * A paragraph that ends with `\par` first gets explicit defaults for every property no word set (the reference does
     * this and it overrides style values: D-022). The last paragraph of the document, which has no `\par`, gets neither
     * the defaults, the tab stops nor the mark format, as in the reference.
     *
     * @param {boolean} final - True for the paragraph that the end of the document closes.
     * @param {boolean} sectionBreak - True when `\sect` ends the paragraph.
     * @param {boolean} cell - True when `\cell` ends the paragraph: the cell is finished, so the next paragraph opens a new one.
     * @returns {void}
     */
    private endParagraph(final: boolean, sectionBreak: boolean = false, cell: boolean = false): void {
        this.flushFieldText();
        const early: Paragraph | undefined = this.earlyParagraph;
        this.earlyParagraph = undefined;
        const firstInSection: boolean = early === undefined && this.sectionParagraphs === 0;
        let target: Paragraph;
        if (early !== undefined) {
            target = early;
        } else {
            const sectionBody: Body = this.headerBody !== undefined ? this.headerBody : this.resolveSectionBody();
            // Tables the paragraph has left are closed here, and the row and cell it goes to are opened.
            const cellBody: Body | undefined = this.tables.prepare(sectionBody);
            target = this.targetParagraph(sectionBody, cellBody);
        }
        // The first paragraph of a later section, with no \pard before it, takes the formatting of the last paragraph
        // of the document (the reference does this only for \par: D-027).
        const inherit: boolean = this.headerBody === undefined && !final && !sectionBreak && firstInSection && !this.pardSeen
            && this.sections.sectionCount > 0 && this.lastParagraph !== undefined;
        if (this.paragraphStyleId !== undefined) {
            target.styleId = this.paragraphStyleId;
        }
        if (!final) {
            this.para.pf.resetDefaults();
        }
        _writeParagraphFormat(target.paragraphFormat, this.para.pf, this.para.lineSpacingRule);
        this.applyList(target);
        this.applyLegacyList(target);
        if (inherit && this.lastParagraph !== undefined) {
            takeOverParagraph(target.paragraphFormat, this.lastParagraph.paragraphFormat);
            if (this.lastMark !== undefined && this.markInheritFrom === undefined) {
                this.markInheritFrom = this.lastMark;
            }
        }
        if (!final) {
            const stops: _RtfTabStop[] = this.para.finishTabs();
            _writeTabs(target.paragraphFormat, stops, this.styleSheet.tabsFor(this.paragraphStyleId));
        }
        if (this.paraChange && this.oldPara !== undefined) {
            try {
                this.revisionWriter.paragraphChange(target, this.oldPara, this.paraAuthor, this.paraDttm, final,
                                                    this.styleSheet.tabsFor(this.paragraphStyleId));
            } catch (error) {
                this.warnings.report('invalid-revision', 'A paragraph formatting change could not be written.', this.lexer.tokenOffset);
            }
        }
        this.writeRuns(target);
        if (!final) {
            // The mark takes the character state in effect at \par, after the inherited formatting.
            if (this.markInheritFrom !== undefined) {
                takeOver(target.breakCharacterFormat, this.markInheritFrom);
            }
            const markContext: _RtfCopyContext = { styleExplicit: undefined, record: undefined, defaultFontName: this.defaultFontFor('x') };
            _copyTextFormat(target.breakCharacterFormat, this.curr, markContext);
            try {
                this.revisionWriter.characterChange(target.breakCharacterFormat, this.curr, markContext);
            } catch (error) {
                this.warnings.report('invalid-revision', 'A character formatting change could not be written.', this.lexer.tokenOffset);
            }
            if (this.curr.hasContentRevision()) {
                // An inserted or deleted paragraph mark: decided from the state at \par.
                this.revisionLog.push({
                    paragraph: target, slot: -1, item: undefined, format: this.curr.clone(),
                    fromTag: this.activeFromTag, toTag: this.activeToTag
                });
            }
        }
        this.lastMark = target.breakCharacterFormat;
        this.lastParagraph = target;
        this.markInheritFrom = undefined;
        this.tables.committed();
        if (cell) {
            this.tables.state.cellFinished = true;
        }
        if (!final) {
            this.pardSeen = false;
        }
    }

    /**
     * The body of the section being read. A section that follows `\sect` is created here, when it gets its first paragraph.
     *
     * @returns {Body} The body.
     */
    private resolveSectionBody(): Body {
        if (this.newSectionPending) {
            this.previousSection = this.currentSection;
            this.currentSection = this.doc.addSection();
            this.newSectionPending = false;
            this.sectionParagraphs = 0;
        }
        if (this.currentSection === undefined) {
            this.currentSection = this.doc.sections[0];
        }
        return this.currentSection.body;
    }

    /**
     * The paragraph the runs go into: the cell being filled, else the section's own. A new document's empty first
     * paragraph is filled first.
     *
     * @param {Body} sectionBody - The body of the section.
     * @param {Body | undefined} cellBody - The cell, when the paragraph is in a table.
     * @returns {Paragraph} The paragraph.
     */
    private targetParagraph(sectionBody: Body, cellBody: Body | undefined): Paragraph {
        if (this.headerBody === undefined) {
            this.sectionParagraphs++;
        }
        if (cellBody !== undefined) {
            return cellBody.appendParagraph();
        }
        if (this.initialParagraphFree && this.headerBody === undefined) {
            // A new document starts with one empty paragraph; fill it instead of appending after it.
            this.initialParagraphFree = false;
            return this.doc.lastParagraph;
        }
        return sectionBody.appendParagraph();
    }

    /**
     * The data block of a picture that follows \pngblip and the like: hexadecimal digits up to the closing brace.
     *
     * @returns {void}
     */
    private binaryToken(): void {
        if (this.pict !== undefined && this.depth !== this.pict.depth) {
            // Text of a group inside the picture (\*\blipuid): not picture data, the data comes later.
            return;
        }
        this.lexer.binaryMode = false;
        if (this.pict !== undefined && !this.pict.dropped) {
            this.pict.addHex(this.reader.data, this.lexer.textStart, this.lexer.textEnd);
        }
    }

    /**
     * \binN: N bytes of raw data follow the control word (after one delimiter space).
     *
     * @param {number} count - The byte count.
     * @returns {void}
     */
    private rawBytes(count: number): void {
        const data: Uint8Array = this.reader.data;
        let at: number = this.reader.position;
        if (at < data.length && data[at] === 32) {
            at++;
        }
        const end: number = Math.min(data.length, at + Math.max(0, count));
        if (this.pict !== undefined && !this.pict.dropped) {
            this.pict.addBytes(data.subarray(at, end));
        }
        this.reader.position = end;
        this.lexer.binaryMode = false;
    }

    /**
     * The end of a \pict group: the picture is added to the paragraph.
     *
     * @returns {void}
     */
    private finishPicture(): void {
        const pict: _RtfPicture | undefined = this.pict;
        this.pict = undefined;
        this.lexer.binaryMode = false;
        if (pict === undefined || pict.dropped) {
            return;
        }
        const data: _RtfPictureData | undefined = pict.result(sniffImageContentType, sniffImagePixelDimensions);
        if (data === undefined) {
            return;
        }
        if (!data.supported) {
            this.warnings.report('unsupported-picture', 'A picture that is not PNG or JPEG is stored as it is and may not display.', this.lexer.tokenOffset);
        }
        if (this.listPictureDepth > 0) {
            const type: string | undefined = sniffImageContentType(data.bytes);
            if (data.supported && (type === 'image/png' || type === 'image/jpeg')) {
                this.listTable.pictures.push({
                    bytes: data.bytes, kind: type === 'image/png' ? 'png' : 'jpeg',
                    width: data.width !== undefined ? data.width : 9, height: data.height !== undefined ? data.height : 9
                });
            } else {
                this.listTable.pictures.push({ bytes: new Uint8Array(0), kind: 'png', width: 0, height: 0 });
            }
            return;
        }
        const owner: _RtfShape | undefined = this.shapeStack.length > 0 ? this.shapeStack[this.shapeStack.length - 1] : undefined;
        if (owner !== undefined && !owner.inText && !owner.inResult) {
            // The picture of a shape property (pib): it is the shape.
            owner.picture = data;
            return;
        }
        this.flushFieldText();
        this.runs.push({
            text: '', format: this.curr.clone(), paragraphStyleId: undefined, defaultFontName: undefined, inheritFrom: undefined,
            fromTag: this.activeFromTag, toTag: this.activeToTag,
            marker: { kind: 'picture', field: undefined, text: '', picture: data }
        });
        this.currentRun = undefined;
        this.lastWasText = false;
    }

    private topField(): _RtfField | undefined {
        return this.fieldStack.length > 0 ? this.fieldStack[this.fieldStack.length - 1] : undefined;
    }

    /**
     * The control word that opens a group of a destination read as body text (\*\fldinst, \*\bkmkstart): the ignorable
     * mark is lifted. Returns false when an enclosing group is ignored, so the group stays ignored.
     *
     * @returns {boolean} True when the group is read.
     */
    private openGroup(): boolean {
        const top: number = this.skipStack.length - 1;
        const parentSkip: boolean = top > 0 ? this.skipStack[top - 1] : false;
        if (parentSkip) {
            this.skipStack[top] = true;
            return false;
        }
        this.skipStack[top] = false;
        this.destStack[top] = top > 0 ? this.destStack[top - 1] : false;
        return true;
    }

    /**
     * Adds a field part or a bookmark edge to the runs of the paragraph.
     *
     * @param {_RtfMarkerKind} kind - What it is.
     * @param {_RtfField | undefined} field - The field it belongs to.
     * @param {string} text - The instruction text or the bookmark name.
     * @param {_RtfTextFormat} format - The formatting to keep with the marker; the formatting in effect now when omitted.
     * @returns {void}
     */
    private pushMarker(kind: _RtfMarkerKind, field: _RtfField | undefined, text: string, format?: _RtfTextFormat): void {
        this.runs.push({
            text: '', format: format !== undefined ? format : this.curr.clone(), paragraphStyleId: undefined, defaultFontName: undefined, inheritFrom: undefined,
            fromTag: this.activeFromTag, toTag: this.activeToTag,
            marker: { kind: kind, field: field, text: text }
        });
        this.currentRun = undefined;
        this.lastWasText = false;
    }

    private flushInstruction(field: _RtfField): void {
        if (field.pending.length > 0) {
            this.pushMarker('instruction', field, field.pending, field.pendingFormat);
            field.pending = '';
            field.pendingFormat = undefined;
        }
    }

    private separate(field: _RtfField): void {
        if (!field.separated) {
            field.separated = true;
            this.pushMarker('separator', field, '');
        }
    }

    /**
     * Writes the result text a field collected as one run with the formatting in effect now, as the reference does.
     *
     * @returns {void}
     */
    private flushFieldText(): void {
        if (this.fieldText.length > 0) {
            const text: string = this.fieldText;
            this.fieldText = '';
            this.startRun(text, false);
            this.lastWasText = false;
            this.currentRun = undefined;
        }
    }

    /**
     * A `\\formfield` setting of the field being read. A number setting is stored as read; a text setting
     * (`\\ffname` and the others) takes the text of its group.
     *
     * @param {string} key - The control word.
     * @param {string | null} value - The numeric parameter text, or null.
     * @returns {void}
     */
    private formWord(key: string, value: string | null): void {
        const field: _RtfField | undefined = this.topField();
        if (field === undefined || (field.phase !== 'instruction' && field.phase !== 'between' && field.phase !== 'start')) {
            return;
        }
        if (field.form === undefined) {
            field.form = new _RtfFormData();
        }
        const form: _RtfFormData = field.form;
        const n: number = value === null ? 0 : Number(value);
        switch (key) {
        case 'fftype': form.type = n; break;
        case 'ffres': form.result = n; break;
        case 'ffdefres': form.defaultResult = n; break;
        case 'ffsize': form.sizeType = n; break;
        case 'ffhps': form.halfPoints = n; break;
        case 'ffrecalc': form.recalc = n !== 0; break;
        case 'ffprot': form.protectedField = n !== 0; break;
        case 'ffhaslistbox': form.hasListBox = n !== 0; break;
        case 'fftypetxt': form.textType = n; break;
        case 'ffmaxlen': form.maxLength = n; break;
        case 'formfield': break;
        default:
            this.formKind = key;
            this.formDepth = this.depth;
            this.formText = '';
            break;
        }
    }

    /**
     * Stores the text of a `\\formfield` text setting when its group ends.
     *
     * @returns {void}
     */
    private storeFormText(): void {
        const field: _RtfField | undefined = this.topField();
        const text: string = this.formText.trim();
        if (field !== undefined && field.form !== undefined) {
            switch (this.formKind) {
            case 'ffl': field.form.items.push(this.formText); break;
            case 'ffdeftext': field.form.defaultText = this.formText; break;
            case 'ffformat': field.form.format = this.formText; break;
            case 'ffname': field.form.name = text; break;
            case 'ffhelptext': field.form.helpText = text; break;
            case 'ffstattext': field.form.statusText = text; break;
            case 'ffentrymcr': field.form.entryMacro = text; break;
            default: field.form.exitMacro = text; break;
            }
        }
        this.formKind = undefined;
    }

    /**
     * A closing brace for fields and bookmarks: ends the part of a field it closes, and a bookmark edge.
     *
     * @returns {void}
     */
    private fieldGroupEnd(): void {
        const field: _RtfField | undefined = this.topField();
        if (field !== undefined) {
            if (field.phase === 'result') {
                this.flushFieldText();
            }
            if (field.phase === 'instruction' && this.depth === field.instructionDepth) {
                this.flushInstruction(field);
                field.phase = 'between';
            } else if (field.phase === 'result' && this.depth === field.resultDepth) {
                field.phase = 'after';
            }
            if (this.depth === field.depth) {
                this.flushFieldText();
                this.flushInstruction(field);
                // The field model keeps an (empty) separator for a field with no \fldrslt; no result text is manufactured.
                this.separate(field);
                this.pushMarker('end', field, '');
                this.fieldStack.pop();
            }
        }
        if (this.bookmarkKind !== undefined && this.depth === this.bookmarkDepth) {
            const name: string = this.bookmarkName.trim();
            if (name.length > 0) {
                this.pushMarker(this.bookmarkKind, undefined, name);
            }
            this.bookmarkKind = undefined;
        }
    }

    /**
     * Writes a field part or a bookmark edge to the paragraph.
     *
     * @param {Paragraph} target - The paragraph.
     * @param {_RtfMarker} marker - The marker.
     * @param {_RtfTextFormat} format - The formatting of a field start or of instruction text.
     * @param {_RtfCopyContext} context - The values the formatting is copied with.
     * @returns {void}
     */
    private writeMarker(target: Paragraph, marker: _RtfMarker, format: _RtfTextFormat, context: _RtfCopyContext): void {
        try {
            switch (marker.kind) {
            case 'begin': {
                const field: _RtfField = marker.field as _RtfField;
                const type: FieldType = _fieldTypeOf(field.instruction) as FieldType;
                const lock: boolean | undefined = field.locked ? true : undefined;
                const dirty: boolean | undefined = field.dirty ? true : undefined;
                let created: Field;
                if (field.form !== undefined && field.form.type === 1 && String(type) === 'FORMCHECKBOX') {
                    created = this.checkBoxOf(field.form, lock, dirty);
                } else if (field.form !== undefined && field.form.type === 2 && String(type) === 'FORMDROPDOWN') {
                    created = this.dropDownOf(field.form, lock, dirty);
                } else if (field.form !== undefined && field.form.type === 0 && String(type) === 'FORMTEXT') {
                    created = this.textInputOf(field.form, lock, dirty);
                } else if (type === FieldType.If) {
                    created = new IfField(type, lock, dirty, []);
                } else if (type === FieldType.MergeField) {
                    created = new MergeField(type, lock, dirty, []);
                } else if (type === FieldType.FieldSequence) {
                    created = new SeqField(type, lock, dirty, []);
                } else {
                    created = new Field(type, lock, dirty, []);
                }
                target.items.add(created);
                // The field start takes the formatting of the instruction text, as the reference does: the size of a form
                // field that is sized automatically (a check box) follows the font size of this character.
                _copyTextFormat(created.wireGroup.characterFormat, format, context);
                if (typeof this.doc.registerField === 'function') {
                    this.doc.registerField(created);
                }
                break;
            }
            case 'instruction': {
                const code: TextRange = target.appendText(marker.text);
                _copyTextFormat(code.characterFormat, format, context);
                break;
            }
            case 'separator':
                target.items.add(new FieldMark(FieldMarkType.Separator, undefined, undefined, []));
                break;
            case 'end':
                target.items.add(new FieldMark(FieldMarkType.End, undefined, undefined, []));
                break;
            case 'picture': {
                const picture: _RtfPictureData = marker.picture as _RtfPictureData;
                // Bytes that are not PNG or JPEG are tagged as JPEG, as the reference does.
                target.appendImage(picture.bytes, {
                    ...(picture.width !== undefined ? { width: picture.width } : {}),
                    ...(picture.height !== undefined ? { height: picture.height } : {}),
                    ...(picture.supported ? {} : { imageType: 'image/jpeg' })
                });
                break;
            }
            case 'break':
                target.appendBreak(marker.text === 'page' ? BreakType.PageBreak
                    : marker.text === 'column' ? BreakType.ColumnBreak : BreakType.LineBreak);
                break;
            case 'bookmarkStart':
                // The first bookmark of a name wins; a second one with the same name is dropped with its end.
                if (this.bookmarks[marker.text] === undefined) {
                    target.appendBookmarkStart(marker.text);
                    this.bookmarks[marker.text] = true;
                }
                break;
            default:
                // An end with no open start is dropped.
                if (this.bookmarks[marker.text] === true) {
                    target.appendBookmarkEnd(marker.text);
                    this.bookmarks[marker.text] = false;
                }
                break;
            }
        } catch (error) {
            this.warnings.report('invalid-field', 'A field or bookmark could not be written.', this.lexer.tokenOffset);
        }
    }

    /**
     * Makes the check box form field for a `FORMCHECKBOX` field from its `\\formfield` settings. The current state is
     * kept apart from the default state and from any result text: `\\ffres25` means the current state is the default one.
     * Only settings that were read are set.
     *
     * @param {_RtfFormData} form - The settings.
     * @param {boolean | undefined} lock - The field lock.
     * @param {boolean | undefined} dirty - The dirty flag.
     * @returns {CheckBoxFormField} The check box.
     */
    private checkBoxOf(form: _RtfFormData, lock: boolean | undefined, dirty: boolean | undefined): CheckBoxFormField {
        const box: CheckBoxFormField = new CheckBoxFormField(lock, dirty, []);
        const defaultChecked: boolean = form.defaultResult === 1;
        box.defaultCheckBoxValue = defaultChecked;
        box.checked = form.result === undefined || form.result === 25 ? defaultChecked : form.result === 1;
        if (form.sizeType === 1 && form.halfPoints !== undefined && form.halfPoints >= 2) {
            box.sizeType = CheckBoxSizeType.Exactly;
            box.checkBoxSize = Math.max(1, Math.min(1584, Math.round(form.halfPoints / 2)));
        }
        if (form.name !== undefined) { box.name = form.name; }
        if (form.helpText !== undefined) { box.help = form.helpText; }
        if (form.statusText !== undefined) { box.statusBarHelp = form.statusText; }
        if (form.entryMacro !== undefined) { box.macroOnStart = form.entryMacro; }
        if (form.exitMacro !== undefined) { box.macroOnEnd = form.exitMacro; }
        if (form.recalc !== undefined) { box.calculateOnExit = form.recalc; }
        if (form.protectedField === true) { box.enabled = false; }
        return box;
    }

    /**
     * Makes the drop-down form field for a `FORMDROPDOWN` field from its `\\formfield` settings. The entries keep their source
     * order; the current selection (`\\ffres`), the default (`\\ffdefres`) and the visible result (`\\fldrslt`, written
     * as runs after the separator) stay apart. The value 25 means the default is current; an index outside the list is dropped.
     *
     * @param {_RtfFormData} form - The settings.
     * @param {boolean | undefined} lock - The field lock.
     * @param {boolean | undefined} dirty - The dirty flag.
     * @returns {DropDownFormField} The drop-down.
     */
    private dropDownOf(form: _RtfFormData, lock: boolean | undefined, dirty: boolean | undefined): DropDownFormField {
        const box: DropDownFormField = new DropDownFormField(lock, dirty, []);
        for (let i: number = 0; i < form.items.length && i < 25; i++) {
            box.dropDownItems.add(form.items[i]);
        }
        const count: number = box.dropDownItems.count;
        const inRange: (n: number | undefined) => n is number =
            (n: number | undefined): n is number => n !== undefined && n >= 0 && n < count;
        if (inRange(form.defaultResult)) { box._defaultIndexValue = form.defaultResult; }
        if (inRange(form.result)) {
            box.selectedIndexValue = form.result;
        } else if (form.result === undefined || form.result === 25) {
            box.selectedIndexValue = box._defaultIndexValue;
        }
        if (form.name !== undefined) { box.name = form.name; }
        if (form.helpText !== undefined) { box.help = form.helpText; }
        if (form.statusText !== undefined) { box.statusBarHelp = form.statusText; }
        if (form.entryMacro !== undefined) { box.macroOnStart = form.entryMacro; }
        if (form.exitMacro !== undefined) { box.macroOnEnd = form.exitMacro; }
        if (form.recalc !== undefined) { box.calculateOnExit = form.recalc; }
        if (form.protectedField === true) { box.enabled = false; }
        return box;
    }

    /**
     * Makes the text form field for a `FORMTEXT` field from its `\\formfield` settings. The result text stays in the
     * `\\fldrslt` runs; the default text is kept apart from it.
     *
     * @param {_RtfFormData} form - The settings.
     * @param {boolean | undefined} lock - The field lock.
     * @param {boolean | undefined} dirty - The dirty flag.
     * @returns {TextFormField} The text field.
     */
    private textInputOf(form: _RtfFormData, lock: boolean | undefined, dirty: boolean | undefined): TextFormField {
        const box: TextFormField = new TextFormField(lock, dirty, []);
        const types: TextFormFieldType[] = [TextFormFieldType.RegularText, TextFormFieldType.NumberText, TextFormFieldType.DateText,
            TextFormFieldType.CurrentDateText, TextFormFieldType.CurrentTimeText, TextFormFieldType.Calculation];
        if (form.textType !== undefined && form.textType >= 0 && form.textType < types.length) { box.type = types[form.textType]; }
        // A field with no default text shows five spaces, which gives it its size, unless its maximum length is 1 to 4 characters.
        const maximum: number = form.maxLength !== undefined ? form.maxLength : 0;
        if (form.defaultText !== undefined) {
            box.defaultText = form.defaultText;
        } else if (!(maximum > 0 && maximum < DEFAULT_FORM_TEXT.length)) {
            box.defaultText = DEFAULT_FORM_TEXT;
        }
        if (form.maxLength !== undefined && form.maxLength > 0) { box.maximumLength = form.maxLength; }
        if (form.format !== undefined) {
            const cases: { [name: string]: TextFormat } = { 'uppercase': TextFormat.Uppercase, 'lowercase': TextFormat.Lowercase,
                'first capital': TextFormat.FirstCapital, 'title case': TextFormat.Titlecase };
            const known: TextFormat | undefined = box.type === TextFormFieldType.RegularText
                ? cases[form.format.trim().toLowerCase()] : undefined;
            if (known !== undefined) { box.textFormat = known; } else { box.stringFormat = form.format; }
        }
        if (form.name !== undefined) { box.name = form.name; }
        if (form.helpText !== undefined) { box.help = form.helpText; }
        if (form.statusText !== undefined) { box.statusBarHelp = form.statusText; }
        if (form.entryMacro !== undefined) { box.macroOnStart = form.entryMacro; }
        if (form.exitMacro !== undefined) { box.macroOnEnd = form.exitMacro; }
        if (form.recalc !== undefined) { box.calculateOnExit = form.recalc; }
        if (form.protectedField === true) { box.enabled = false; }
        return box;
    }

    /**
     * Ends the tables that are open: the paragraph that follows is not in one.
     *
     * @param {Body} body - The body the paragraph goes to.
     * @returns {void}
     */
    private closeTables(body: Body): void {
        if (!this.tables.isOpen) {
            return;
        }
        this.tables.state.inTable = false;
        this.tables.state.isRow = false;
        this.tables.state.level = 0;
        this.tables.prepare(body);
        this.tables.state.previousLevel = 0;
    }

    /**
     * \header, \footer and their variants: the group's paragraphs go to the header or footer of the section being read.
     * It starts from default formatting and sets the body's pending text and formats aside (owner: follow Word, DV-045).
     * The group is read like the body, also when it is ignorable (\*\header).
     *
     * @param {string} key - The control word.
     * @returns {void}
     */
    private beginHeaderFooter(key: string): void {
        const top: number = this.skipStack.length - 1;
        const parentSkip: boolean = top > 0 ? this.skipStack[top - 1] : false;
        if (parentSkip || this.headerBody !== undefined) {
            // Inside something that is ignored, or inside another header: not read.
            this.skipStack[top] = true;
            return;
        }
        this.skipStack[top] = false;
        this.destStack[top] = top > 0 ? this.destStack[top - 1] : false;
        const sectionBody: Body = this.resolveSectionBody();
        this.closeTables(sectionBody);
        const slots: HeadersFooters = (this.currentSection as Section).headersFooters;
        const footer: boolean = key.indexOf('footer') === 0;
        const kind: string = key.substring(6);
        let part: Body;
        if (kind === 'l') {
            part = footer ? slots.evenFooter : slots.evenHeader;
        } else if (kind === 'f') {
            part = footer ? slots.firstPageFooter : slots.firstPageHeader;
        } else {
            part = footer ? slots.oddFooter : slots.oddHeader;
        }
        // A second header for the same slot replaces the first.
        part.items.clear();
        this.enterBody(part, false);
    }

    /**
     * Makes a body the place paragraphs go to (a header, a footer or the text of a shape). The pending text, the formats
     * and, for shape text, the tables of the enclosing body are set aside and put back by {@link leaveBody}.
     *
     * @param {Body} part - The body.
     * @param {boolean} isolateTables - True when the enclosing paragraph may be in a table that must stay open.
     * @returns {void}
     */
    private enterBody(part: Body, isolateTables: boolean): void {
        this.bodyStack.push({
            body: this.headerBody, depth: this.headerDepth,
            saved: {
                runs: this.runs, currentRun: this.currentRun, lastWasText: this.lastWasText, markInheritFrom: this.markInheritFrom,
                paragraphStyleId: this.paragraphStyleId, pardSeen: this.pardSeen, plainSeen: this.plainSeen, lastMark: this.lastMark,
                lastParagraph: this.lastParagraph, early: this.earlyParagraph, tables: this.tables
            }
        });
        this.runs = [];
        this.currentRun = undefined;
        this.lastWasText = false;
        this.markInheritFrom = undefined;
        this.paragraphStyleId = undefined;
        this.pardSeen = false;
        this.plainSeen = false;
        this.lastMark = undefined;
        this.lastParagraph = undefined;
        this.earlyParagraph = undefined;
        if (isolateTables) {
            this.tables = this.newTableBuilder();
        }
        // The group's own copies of the character and paragraph state start fresh; the enclosing group's are restored at its end.
        this.curr = new _RtfTextFormat();
        this.textStack[this.textStack.length - 1] = this.curr;
        this.para.pard();
        this.legacy.reset();
        this.headerBody = part;
        this.headerDepth = this.depth;
    }

    /**
     * The end of a header, footer or shape text group: its last paragraph and open table are written, and the state of
     * the enclosing body is put back.
     *
     * @returns {void}
     */
    private endHeaderFooter(): void {
        const part: Body | undefined = this.headerBody;
        const entry: { body: Body | undefined; depth: number; saved: SavedBody } | undefined = this.bodyStack.pop();
        if (part === undefined || entry === undefined) {
            return;
        }
        if (this.runs.length > 0 || this.earlyParagraph !== undefined) {
            this.endParagraph(true);
        }
        this.closeTables(part);
        const saved: SavedBody = entry.saved;
        this.headerBody = entry.body;
        this.headerDepth = entry.depth;
        this.runs = saved.runs;
        this.currentRun = saved.currentRun;
        this.lastWasText = saved.lastWasText;
        this.markInheritFrom = saved.markInheritFrom;
        this.paragraphStyleId = saved.paragraphStyleId;
        this.pardSeen = saved.pardSeen;
        this.plainSeen = saved.plainSeen;
        this.lastMark = saved.lastMark;
        this.lastParagraph = saved.lastParagraph;
        this.earlyParagraph = saved.early;
        this.tables = saved.tables;
    }

    /**
     * Stores a string of the \\info group. As in the reference, \\operator is the author and \\author is not read, and the
     * dates, counters and custom properties are not read.
     *
     * @param {string} kind - The control word that opened the string.
     * @param {string} text - The text.
     * @returns {void}
     */
    private storeInfo(kind: string, text: string): void {
        const properties: WordDocument['builtinDocumentProperties'] = this.doc.builtinDocumentProperties;
        try {
            switch (kind) {
            case 'title': properties.title = text; break;
            case 'subject': properties.subject = text; break;
            case 'operator': properties.author = text; break;
            case 'manager': properties.manager = text; break;
            case 'company': properties.company = text; break;
            case 'category': properties.category = text; break;
            case 'keywords': properties.keywords = text; break;
            case 'doccomm': properties.comments = text; break;
            default: break;
            }
        } catch (error) {
            this.warnings.report('invalid-property', 'A document property could not be stored.', this.lexer.tokenOffset);
        }
    }

    private newTableBuilder(): _RtfTableBuilder {
        const place: (body: Body, table: Table) => void = (body: Body, table: Table): void => { this.placeTable(body, table); };
        const warn: (message: string) => void = (message: string): void => {
            this.warnings.report('unsupported-table-feature', message, this.lexer.tokenOffset);
        };
        return new _RtfTableBuilder(this.doc, place, warn);
    }

    /**
     * Gets the formatting a marker is written with. A field start takes the formatting of the first instruction text of
     * its field; the other markers use the formatting in effect where they were read.
     *
     * @param {number} index - The index of the marker's run.
     * @param {PendingRun} run - The run.
     * @returns {_RtfTextFormat} The formatting.
     */
    private markerFormat(index: number, run: PendingRun): _RtfTextFormat {
        const marker: _RtfMarker | undefined = run.marker;
        if (marker === undefined || marker.kind !== 'begin') {
            return run.format;
        }
        for (let i: number = index + 1; i < this.runs.length; i++) {
            const next: _RtfMarker | undefined = this.runs[i].marker;
            if (next !== undefined && next.kind === 'instruction' && next.field === marker.field) {
                return this.runs[i].format;
            }
        }
        return run.format;
    }

    /**
     * Writes the pending runs (and field and picture markers) to the paragraph and clears them.
     *
     * @param {Paragraph} target - The paragraph.
     * @returns {void}
     */
    private writeRuns(target: Paragraph): void {
        for (let i: number = 0; i < this.runs.length; i++) {
            const run: PendingRun = this.runs[i];
            if (run.marker !== undefined) {
                const before: number = target.items.count;
                const markerContext: _RtfCopyContext = {
                    styleExplicit: this.styleSheet.explicitFor(run.paragraphStyleId),
                    record: undefined,
                    defaultFontName: run.defaultFontName
                };
                this.writeMarker(target, run.marker, this.markerFormat(i, run), markerContext);
                const kind: _RtfMarkerKind = run.marker.kind;
                if (run.format.hasContentRevision() && kind !== 'bookmarkStart' && kind !== 'bookmarkEnd') {
                    this.logRevisions(target, i, before, run);
                }
                continue;
            }
            const textStart: number = target.items.count;
            const range: TextRange = target.appendText(run.text);
            const context: _RtfCopyContext = {
                styleExplicit: this.styleSheet.explicitFor(run.paragraphStyleId),
                record: undefined,
                defaultFontName: run.defaultFontName
            };
            _copyTextFormat(range.characterFormat, run.format, context);
            if (run.inheritFrom !== undefined) {
                takeOver(range.characterFormat, run.inheritFrom);
            }
            try {
                this.revisionWriter.characterChange(range.characterFormat, run.format, context);
            } catch (error) {
                this.warnings.report('invalid-revision', 'A character formatting change could not be written.', this.lexer.tokenOffset);
            }
            if (run.format.hasContentRevision()) {
                // A tab or a line break in the text becomes an item of its own: they all belong to the run.
                this.logRevisions(target, i, textStart, run);
            }
        }
        this.runs = [];
        this.currentRun = undefined;
    }

    /**
     * Starts the paragraph that is being read before its end, so that a shape can be anchored in it: the text read so far
     * is written, and the paragraph stays open until the next paragraph end.
     *
     * @returns {Paragraph} The paragraph.
     */
    private openEarly(): Paragraph {
        if (this.earlyParagraph !== undefined) {
            return this.earlyParagraph;
        }
        this.flushFieldText();
        const sectionBody: Body = this.headerBody !== undefined ? this.headerBody : this.resolveSectionBody();
        const cellBody: Body | undefined = this.tables.prepare(sectionBody);
        const target: Paragraph = this.targetParagraph(sectionBody, cellBody);
        this.tables.committed();
        this.writeRuns(target);
        this.earlyParagraph = target;
        return target;
    }

    /**
     * The geometry and wrap words of a shape (\shpleft and the others).
     *
     * @param {string} key - The control word; a trailing minus marks a negative parameter.
     * @param {string | null} value - The parameter.
     * @returns {boolean} True when the word is a shape word.
     */
    private shapeWord(key: string, value: string | null): boolean {
        const shape: _RtfShape = this.shapeStack[this.shapeStack.length - 1];
        const negative: boolean = key.length > 1 && key.charAt(key.length - 1) === '-';
        const base: string = negative ? key.substring(0, key.length - 1) : key;
        const n: number = (value === null ? 0 : Number(value)) * (negative ? -1 : 1);
        switch (base) {
        case 'shpleft': shape.left = n; return true;
        case 'shptop': shape.top = n; return true;
        case 'shpright': shape.right = n; return true;
        case 'shpbottom': shape.bottom = n; return true;
        case 'shpz': shape.z = n; return true;
        case 'shpwr': shape.wrap = n; return true;
        case 'shpbxpage': shape.horizontalOrigin = 'page'; return true;
        case 'shpbxmargin': shape.horizontalOrigin = 'margin'; return true;
        case 'shpbxcolumn': shape.horizontalOrigin = 'column'; return true;
        case 'shpbypage': shape.verticalOrigin = 'page'; return true;
        case 'shpbymargin': shape.verticalOrigin = 'margin'; return true;
        case 'shpbypara': shape.verticalOrigin = 'paragraph'; return true;
        case 'shpfblwtxt': shape.behindText = n === 1; return true;
        case 'shplockanchor': shape.lockAnchor = true; return true;
        case 'shplid':
        case 'shpwrk':
        case 'shpfhdr':
            return true;
        default:
            return false;
        }
    }

    /**
     * The end of a \shp group: the shape is written if its text did not already do that.
     *
     * @returns {void}
     */
    private finishShape(): void {
        const shape: _RtfShape | undefined = this.shapeStack.pop();
        if (shape !== undefined && !shape.done) {
            this.ensureShape(shape);
        }
    }

    /**
     * Creates the shape of a \shp group, once, at the first point that needs it: its text (\shptxt) or its end.
     *
     * @param {_RtfShape} state - The shape.
     * @returns {Shape | undefined} The shape, when one was written.
     */
    private ensureShape(state: _RtfShape): Shape | undefined {
        if (state.done) {
            return this.shapes.get(state);
        }
        state.done = true;
        if (state.picture === undefined && state.properties.shapeType === '75') {
            return undefined;
        }
        const paragraph: Paragraph = this.openEarly();
        const warn: (message: string) => void = (message: string): void => {
            this.warnings.report('unsupported-shape', message, this.lexer.tokenOffset);
        };
        try {
            if (state.picture !== undefined) {
                paragraph.appendImage(state.picture.bytes, {
                    ...(state.picture.width !== undefined ? { width: state.picture.width } : {}),
                    ...(state.picture.height !== undefined ? { height: state.picture.height } : {}),
                    ...(state.picture.supported ? {} : { imageType: 'image/jpeg' })
                });
                return undefined;
            }
            const shape: Shape | undefined = _writeShape(paragraph, state, warn);
            if (shape !== undefined) {
                this.shapes.set(state, shape);
            }
            return shape;
        } catch (error) {
            this.warnings.report('invalid-shape', 'A shape could not be written.', this.lexer.tokenOffset);
            return undefined;
        }
    }

    /**
     * Adds a finished outermost table to its body. In a new document the empty first paragraph stays after the table, to
     * be filled by the next paragraph (or to be the empty paragraph a final table is followed by).
     *
     * @param {Body} body - The body.
     * @param {Table} table - The table.
     * @returns {void}
     */
    private placeTable(body: Body, table: Table): void {
        if (this.initialParagraphFree && body === this.doc.body) {
            body.items.insert(0, table);
        } else {
            body.items.add(table);
        }
    }

    /**
     * Ends the section: its settings are written to it and the next section starts, but is only created when it
     * gets a paragraph.
     *
     * @returns {void}
     */
    private finishSection(): void {
        if (this.currentSection !== undefined) {
            _writeSection(this.doc, this.currentSection, this.sections, this.previousSection);
        }
        this.sections.nextSection();
        this.newSectionPending = true;
        this.para.resetStack();
        this.plainSeen = false;
        this.pardSeen = false;
    }

    /**
     * Links paragraph styles and list levels both ways: a style that names a list (`\\lsN`) gets that list in its
     * paragraph properties, and a list level that names a style (`\\sN`) gets it as its linked style.
     *
     * @returns {void}
     */
    private linkListsToStyles(): void {
        const links: ReadonlyArray<{ style: ListStyle; level: number; ref: string; listName: string | undefined }> =
            this.listTable.styleLinks;
        const linked: { [styleId: string]: boolean } = Object.create(null);
        const owners: { [styleId: string]: string | undefined } = Object.create(null);
        for (const owner of this.styleSheet.numbered) {
            const entry: ReturnType<_RtfListTable['find']> = this.listTable.find(owner.key);
            if (entry !== undefined) { owners[owner.style.styleId] = entry.styleName; }
        }
        for (let i: number = 0; i < links.length; i++) {
            const target: ParagraphStyle | undefined = this.styleSheet.paragraphStyle(links[i].ref);
            // A paragraph style is linked from one list level only (the list its own numbering names, else the first).
            if (target !== undefined && (owners[target.styleId] === undefined
                ? linked[target.styleId] !== true : owners[target.styleId] === links[i].listName)) {
                linked[target.styleId] = true;
                try {
                    links[i].style.levels.getItem(links[i].level).linkedParagraphStyleName = target.styleId;
                } catch (error) {
                    this.warnings.report('invalid-list', 'A list level could not be linked to its style.', this.lexer.tokenOffset);
                }
            }
        }
        const numbered: ReadonlyArray<{ style: ParagraphStyle; key: string; level: number }> = this.styleSheet.numbered;
        for (let i: number = 0; i < numbered.length; i++) {
            const entry: ReturnType<_RtfListTable['find']> = this.listTable.find(numbered[i].key);
            if (entry === undefined) {
                continue;
            }
            try {
                const numbering: NumberingPart = numberingFor(this.doc);
                const abstract: AbstractNumbering | undefined = numbering.abstractNumberings
                    .filter((a: AbstractNumbering) => a.name === entry.styleName)[0];
                if (abstract !== undefined) {
                    const existing: NumberingInstance | undefined = numbering.numberings
                        .filter((n: NumberingInstance) => n.abstractNumId === abstract.abstractNumId)[0];
                    const numId: number = existing !== undefined
                        ? existing.numId : numbering.createInstanceFromAbstract(abstract.abstractNumId);
                    numbered[i].style._setListLink(numId, Math.max(0, Math.min(8, numbered[i].level)));
                }
            } catch (error) {
                this.warnings.report('invalid-list', 'A style could not be linked to its list.', this.lexer.tokenOffset);
            }
        }
        this.linkNumberingStyles();
        this.nameLists();
    }

    /**
     * Gives each list style (`w:styleLink`) its numbering style a `w:numPr`, so the style and the list point at each other.
     *
     * @returns {void}
     */
    private linkNumberingStyles(): void {
        const numbering: NumberingPart = numberingFor(this.doc);
        for (const listStyle of this.listTable.listStyles) {
            const style: Style | undefined = styleCollectionFor(this.doc).getStyle(listStyle.styleId);
            if (!(style instanceof OpaqueStyle)) {
                continue;
            }
            const existing: NumberingInstance | undefined = numbering.numberings
                .filter((n: NumberingInstance) => n.abstractNumId === listStyle.abstractId)[0];
            style._setNumberingLink(existing !== undefined
                ? existing.numId : numbering.createInstanceFromAbstract(listStyle.abstractId));
        }
    }

    /**
     * Gives each list its `\listname` as the name of its abstract numbering when no other list has that name.
     *
     * @returns {void}
     */
    private nameLists(): void {
        const numbering: NumberingPart = numberingFor(this.doc);
        const defs: ReadonlyArray<_RtfListDef> = this.listTable.definitions();
        for (let i: number = 0; i < defs.length; i++) {
            const name: string = defs[i].listName === undefined ? '' : defs[i].listName.replace(/;\s*$/, '').trim();
            if (name.length === 0 || defs[i].styleName === undefined) {
                continue;
            }
            const taken: boolean = numbering.abstractNumberings.some((a: AbstractNumbering) => a.name === name);
            const target: AbstractNumbering | undefined = numbering.abstractNumberings
                .filter((a: AbstractNumbering) => a.name === defs[i].styleName)[0];
            if (!taken && target !== undefined) {
                target.setName(name);
                defs[i].styleName = undefined;
            }
        }
    }

    /**
     * The control words of tracked changes (D-054 to D-060). The state words change the character state of the group
     * (`\revised`, `\deleted`, the authors and dates, `\mvf`, `\mvt`, `\crauth`), `\prauth` the paragraph, and the
     * groups `{\*\revtbl}`, `{\*\oldcprops}`, `{\*\oldpprops}` and the move range markers are read until their closing brace.
     *
     * @param {string} key - The control word; a trailing minus marks a negative parameter.
     * @param {string | null} value - The numeric parameter text, or null.
     * @returns {void}
     */
    private revisionWord(key: string, value: string | null): void {
        const negative: boolean = key.charCodeAt(key.length - 1) === 45;
        const base: string = negative ? key.substring(0, key.length - 1) : key;
        const n: number = _revisionNumber(value, negative);
        // A flag word is on without a parameter or with a non-zero one; 0 turns it off (owner: follow Word, D-055).
        const on: boolean = value === null || n !== 0;
        const state: _RtfTextFormat = this.curr;
        switch (base) {
        case 'revisions':
            try {
                this.doc.trackChanges = true;
            } catch (error) {
                this.warnings.report('invalid-revision', 'Track changes could not be turned on.', this.lexer.tokenOffset);
            }
            break;
        case 'revised':
            state.revInserted = on;
            if (!on) { state.moveTo = false; }
            break;
        case 'revauth': state.revInsAuthor = n; break;
        case 'revdttm': state.revInsDttm = n; break;
        case 'deleted':
            state.revDeleted = on;
            if (!on) { state.moveFrom = false; }
            break;
        case 'revauthdel': state.revDelAuthor = n; break;
        case 'revdttmdel': state.revDelDttm = n; break;
        case 'crauth':
            state.hasFormatChange = true;
            state.crAuthor = n;
            break;
        case 'crdate':
            state.hasFormatChange = true;
            state.crDttm = n;
            break;
        case 'prauth':
            this.paraChange = true;
            this.paraAuthor = n;
            break;
        case 'prdate':
            this.paraChange = true;
            this.paraDttm = n;
            break;
        case 'mvauth': state.mvAuthor = n; break;
        case 'mvdate': state.mvDttm = n; break;
        case 'mvf':
            // The author and the date are those of \mvauth and \mvdate read so far (the reference's order dependency, D-058).
            state.moveFrom = on;
            state.revDeleted = on;
            if (on) {
                state.revDelAuthor = state.mvAuthor;
                state.revDelDttm = state.mvDttm;
            }
            break;
        case 'mvt':
            state.moveTo = on;
            state.revInserted = on;
            if (on) {
                state.revInsAuthor = state.mvAuthor;
                state.revInsDttm = state.mvDttm;
            }
            break;
        case 'mvfmf':
        case 'mvfml':
        case 'mvtof':
        case 'mvtol':
            this.moveMarkerKey = base;
            this.moveMarkerDepth = this.depth;
            this.moveMarkerText = '';
            break;
        case 'revtbl':
            // Only the first table is read, as in the reference.
            if (!this.revisionTable.seen) {
                this.revisionTable.seen = true;
                this.revtblDepth = this.depth;
                this.revisionAuthorText = '';
            }
            break;
        case 'oldcprops':
            if (this.tableMode === TableMode.None && this.textStack.length > 1) {
                this.oldCharDepth = this.depth;
                this.oldCharOwner = this.textStack[this.textStack.length - 2];
            }
            break;
        case 'oldpprops':
            if (this.tableMode === TableMode.None) {
                this.oldParaDepth = this.depth;
                this.oldParaLineRule = this.para.lineSpacingRule;
                this.oldParaBorders = { ...this.para.borderTargets };
                this.oldParaPending = { ...this.para.pendingTab };
            }
            break;
        default:
            // \trauth, \trdate, \cellins, \celldel, \cellmerge: row and cell revisions are not read (D-057).
            if (!this.rowRevisionReported) {
                this.rowRevisionReported = true;
                this.warnings.report('unsupported-revision', 'Revisions of table rows and cells are not read.', this.lexer.tokenOffset);
            }
            break;
        }
    }

    /**
     * The end of a table cell, of a table row or of a section: tracked changes that are in effect are dropped, also when they were
     * written before the word with no group of their own (as the reference writes the mark formatting of a cell). Cells and rows
     * are not read as revisions (D-057), and the state must not carry over into the next paragraph (`\plain` does not clear it).
     *
     * @returns {void}
     */
    private endRevisionScope(): void {
        this.curr.clearRevisions();
        this.clearRevisionsAt = this.depth;
    }

    /**
     * Tells whether the text being read belongs to the revision table or to a move range marker.
     *
     * @returns {boolean} True when it does.
     */
    private readsRevisionText(): boolean {
        return this.tableMode === TableMode.None
            && ((this.revtblDepth > 0 && this.depth === this.revtblDepth + 1)
                || (this.moveMarkerKey !== undefined && this.depth === this.moveMarkerDepth));
    }

    /**
     * The closing brace of the groups of tracked changes: the revision table, a move range marker, `{\*\oldcprops}` (the
     * state of the group becomes the old character formatting of the group that holds it) and `{\*\oldpprops}`.
     * Called before the depth is lowered.
     *
     * @returns {void}
     */
    private revisionGroupEnd(): void {
        if (this.revtblDepth > 0 && this.depth === this.revtblDepth) {
            this.revtblDepth = 0;
        }
        if (this.revtblDepth > 0 && this.depth === this.revtblDepth + 1) {
            // The name of an entry that has no `;` is dropped, and the entries after it move up (as in the reference).
            this.revisionAuthorText = '';
        }
        if (this.clearRevisionsAt > 0 && this.depth === this.clearRevisionsAt) {
            this.clearRevisionsAt = 0;
            this.clearAfterClose = true;
        }
        if (this.moveMarkerKey !== undefined && this.depth === this.moveMarkerDepth) {
            const key: string = this.moveMarkerKey;
            this.moveMarkerKey = undefined;
            if (key === 'mvfmf' || key === 'mvtof') {
                const tag: string = this.revisionTable.startRange(key === 'mvfmf', this.moveMarkerText);
                if (tag.length > 0) {
                    if (key === 'mvfmf') { this.activeFromTag = tag; } else { this.activeToTag = tag; }
                }
            } else if (key === 'mvfml') {
                this.activeFromTag = undefined;
            } else {
                this.activeToTag = undefined;
            }
        }
        if (this.oldCharDepth > 0 && this.depth === this.oldCharDepth) {
            const owner: _RtfTextFormat | undefined = this.oldCharOwner;
            this.oldCharDepth = 0;
            this.oldCharOwner = undefined;
            if (owner !== undefined) {
                const old: _RtfTextFormat = this.curr.clone();
                old.clearRevisions();
                owner.oldFormat = old;
            }
        }
        if (this.oldParaDepth > 0 && this.depth === this.oldParaDepth) {
            this.oldParaDepth = 0;
            const format: _RtfParagraphFormat = this.para.pf.clone();
            const tabs: _RtfTabStop[] = this.para.tabs.slice().sort((a: _RtfTabStop, b: _RtfTabStop): number => a.position - b.position);
            this.oldPara = { pf: format, tabs: tabs, lineSpacingRule: this.para.lineSpacingRule };
            // The words of the group must not change what the paragraph itself has.
            this.para.lineSpacingRule = this.oldParaLineRule;
            this.para.borderTargets = this.oldParaBorders;
            this.para.pendingTab = this.oldParaPending;
        }
    }

    /**
     * Remembers the items of a run that was read inside a tracked change.
     *
     * @param {Paragraph} target - The paragraph.
     * @param {number} slot - The position among the runs of the paragraph.
     * @param {number} first - The index of the first item the run added to the paragraph.
     * @param {PendingRun} run - The run, which holds the state in effect.
     * @returns {void}
     */
    private logRevisions(target: Paragraph, slot: number, first: number, run: PendingRun): void {
        for (let n: number = first; n < target.items.count; n++) {
            const item: ParagraphItem = target.items[n];
            this.revisionLog.push({
                paragraph: target, slot: slot, item: item, format: run.format, fromTag: run.fromTag, toTag: run.toTag
            });
        }
    }

    /**
     * Writes the tracked changes to the document, once it has been read (the move ranges are known only now).
     * It never throws.
     *
     * @returns {void}
     */
    private applyRevisions(): void {
        if (this.revisionLog.length === 0) {
            return;
        }
        try {
            this.revisionWriter.apply(this.revisionLog);
        } catch (error) {
            this.warnings.report('invalid-revision', 'The tracked changes could not be written.', this.reader.position);
        }
    }

    private finish(): void {
        if (this.headerBody !== undefined) {
            this.endHeaderFooter();
        }
        if (this.tables.isOpen) {
            // The end of the document ends the table; an empty paragraph follows it.
            this.tables.state.inTable = false;
            this.tables.state.level = 0;
        }
        if (this.runs.length > 0 || this.tables.isOpen || this.earlyParagraph !== undefined) {
            this.endParagraph(true);
        }
        this.applyRevisions();
        this.linkListsToStyles();
        // The last section is written only if it has content; an empty trailing section never existed.
        if (this.currentSection !== undefined && !this.newSectionPending) {
            _writeSection(this.doc, this.currentSection, this.sections, this.previousSection);
        }
    }

    /**
     * Accepts an optional UTF-8 BOM and leading whitespace before `{\rtf`.
     *
     * @param {_RtfReader} reader - The reader, positioned at the start.
     * @returns {boolean} True when a valid header was found.
     */
    private readHeader(reader: _RtfReader): boolean {
        const d: Uint8Array = reader.data;
        let i: number = 0;
        if (d.length >= 3 && d[0] === 0xEF && d[1] === 0xBB && d[2] === 0xBF) {
            i = 3;
        }
        while (i < d.length && (d[i] === 32 || d[i] === 9 || d[i] === 13 || d[i] === 10)) {
            i++;
        }
        if (d.length - i >= 5 && d[i] === 0x7B && d[i + 1] === 0x5C && d[i + 2] === 0x72 && d[i + 3] === 0x74 && d[i + 4] === 0x66) {
            reader.position = i + 1;
            return true;
        }
        this.fail('invalid-header', 'The input does not start with {\\rtf.', 0);
        return false;
    }

    /**
     * Reports a problem: a warning in tolerant mode, a typed error in strict mode.
     *
     * @param {string} code - The warning code.
     * @param {string} message - The description.
     * @param {number} offset - The byte offset.
     * @returns {void}
     */
    private fail(code: string, message: string, offset: number): void {
        if (this.options.strict) {
            throw new DocxError('content/unsupported', 'RTF ' + code + ': ' + message);
        }
        this.warnings.report(code, message, offset);
    }
}

/**
 * Reads two hexadecimal digits at `start`.
 *
 * @param {string} text - The text.
 * @param {number} start - The index of the first digit.
 * @returns {number} The value 0-255, or -1 when the digits are missing or invalid.
 * @private
 */
function hexValue(text: string, start: number): number {
    if (start + 2 > text.length) {
        return -1;
    }
    const digits: string = text.substring(start, start + 2);
    return /^[0-9a-fA-F]{2}$/.test(digits) ? parseInt(digits, 16) : -1;
}

/**
 * Copies every property that the source character format sets over the target (the reference's "copy properties").
 *
 * @param {CharacterFormat} target - The character format to change.
 * @param {CharacterFormat} source - The format whose set properties are copied.
 * @returns {void}
 * @private
 */
function takeOver(target: CharacterFormat, source: CharacterFormat): void {
    const merged: CharacterFormatSnapshot = target.snapshot();
    const from: CharacterFormatSnapshot = source.snapshot();
    Object.keys(from).forEach((key: string): void => {
        const descriptor: PropertyDescriptor | undefined = Object.getOwnPropertyDescriptor(from, key);
        // The tracked changes of the source (parked in the extra properties) are not part of its formatting.
        if (key !== 'rPrExtra' && descriptor !== undefined && descriptor.value !== undefined) {
            Object.defineProperty(merged, key, { value: descriptor.value, writable: true, enumerable: true, configurable: true });
        }
    });
    target.hydrate(merged);
}

/**
 * Copies every property the source paragraph format sets over the target, except tab stops.
 *
 * @param {ParagraphFormat} target - The paragraph format to change.
 * @param {ParagraphFormat} source - The format whose set properties are copied.
 * @returns {void}
 * @private
 */
function takeOverParagraph(target: ParagraphFormat, source: ParagraphFormat): void {
    const merged: ReturnType<ParagraphFormat['snapshot']> = target.snapshot();
    const from: ReturnType<ParagraphFormat['snapshot']> = source.snapshot();
    Object.keys(from).forEach((key: string): void => {
        if (key === 'tabStopsValue' || key === 'pPrExtra') {
            return;
        }
        const descriptor: PropertyDescriptor | undefined = Object.getOwnPropertyDescriptor(from, key);
        if (descriptor !== undefined && descriptor.value !== undefined) {
            Object.defineProperty(merged, key, { value: descriptor.value, writable: true, enumerable: true, configurable: true });
        }
    });
    target.hydrate(merged);
}
