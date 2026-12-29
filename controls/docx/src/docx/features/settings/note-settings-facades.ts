/**
 * Document-level footnote and endnote properties on {@link WordDocument}: number format, restart behavior,
 * position and first number. They read and write `w:settings/w:footnotePr` and `w:settings/w:endnotePr`
 * through the internal {@link FootnoteProperties} / {@link EndnoteProperties} nodes, which are not public.
 *
 * Getters never create the node or mark the settings part dirty; setters create it on demand.
 *
 * @private
 */
import { WordDocument } from '../document/document';
import { FootEndnoteNumberFormat, FootnoteRestartIndex, EndnoteRestartIndex, FootnotePosition, EndnotePosition } from '../notes/note-types';
import { EndnoteProperties, FootnoteProperties, NoteNumberFormat, NoteNumberingRestart } from './footnote-properties';

/** Minimal SettingsPart surface used by the note facades. */
export interface NoteSettingsHost {
    footnoteProperties: FootnoteProperties | undefined;
    ensureFootnoteProperties(): FootnoteProperties;
    endnoteProperties: EndnoteProperties | undefined;
    ensureEndnoteProperties(): EndnoteProperties;
}

/**
 * Section-level access used to keep the document-level footnote position and the section properties in step.
 * Installed by the sections feature.
 *
 * @private
 */
export interface FootnotePositionSectionBridge {
    /**
     * Writes `w:sectPr/w:footnotePr/w:pos` into the sections of `document`.
     *
     * @param {WordDocument} document - The document.
     * @param {FootnotePosition} value - The position.
     * @param {boolean} onlyMissing - True to keep sections that already have their own position.
     * @returns {void} Nothing is returned.
     */
    apply(document: WordDocument, value: FootnotePosition, onlyMissing: boolean): void;
    /**
     * First explicit section position of `document`, if any section has one.
     *
     * @param {WordDocument} document - The document.
     * @returns {FootnotePosition | undefined} The position.
     */
    firstExplicit(document: WordDocument): FootnotePosition | undefined;
}

let sectionBridge: FootnotePositionSectionBridge | undefined;
let noteSettingsResolver: ((document: WordDocument) => NoteSettingsHost) | undefined;
const explicitFootnotePositions: WeakSet<WordDocument> = new WeakSet<WordDocument>();

/**
 * Installs the section bridge.
 *
 * @param {FootnotePositionSectionBridge} bridge - The bridge.
 * @returns {void} Nothing is returned.
 * @private
 */
export function registerFootnotePositionSectionBridge(bridge: FootnotePositionSectionBridge): void {
    sectionBridge = bridge;
}

/**
 * Before save: when `footnotePosition` was assigned on the document, writes it into every section that has no
 * position of its own (for example a section added after the assignment).
 *
 * @param {WordDocument} document - The document.
 * @returns {void} Nothing is returned.
 * @private
 */
export function syncExplicitFootnotePosition(document: WordDocument): void {
    if (sectionBridge === undefined || noteSettingsResolver === undefined || !explicitFootnotePositions.has(document)) {
        return;
    }
    const props: FootnoteProperties | undefined = noteSettingsResolver(document).footnoteProperties;
    if (props !== undefined && props.position !== undefined) {
        sectionBridge.apply(document, props.position as string as FootnotePosition, true);
    }
}

function enumValues(source: object): string[] {
    const out: string[] = [];
    for (const key of Object.keys(source)) {
        // eslint-disable-next-line security/detect-object-injection -- keys come from Object.keys of a closed enum object
        out.push((source as Record<string, string>)[key]);
    }
    return out;
}

const NUMBER_FORMATS: string[] = enumValues(FootEndnoteNumberFormat);
const FOOTNOTE_RESTARTS: string[] = enumValues(FootnoteRestartIndex);
const ENDNOTE_RESTARTS: string[] = enumValues(EndnoteRestartIndex);
const FOOTNOTE_POSITIONS: string[] = enumValues(FootnotePosition);
const ENDNOTE_POSITIONS: string[] = enumValues(EndnotePosition);

function requireMember(name: string, value: string, allowed: ReadonlyArray<string>): void {
    if (typeof value !== 'string' || allowed.indexOf(value) < 0) {
        throw new RangeError(name + ' is not a supported value: ' + String(value));
    }
}

/**
 * Validates a one-based first note number.
 *
 * @param {string} name - The property name.
 * @param {number} value - The value.
 * @returns {void} Nothing is returned.
 * @throws RangeError when the value is not an integer of at least 1.
 */
export function requireInitialNoteNumber(name: string, value: number): void {
    if (typeof value !== 'number' || !isFinite(value) || Math.floor(value) !== value || value < 1) {
        throw new RangeError(name + ' must be an integer greater than or equal to 1, got ' + String(value));
    }
}

/**
 * Installs the note properties on `WordDocument.prototype`.
 *
 * @param {Function} settingsFor - Resolves the settings part of a document.
 * @returns {void} Nothing is returned.
 * @private
 */
export function registerNoteSettingsFacades(settingsFor: (document: WordDocument) => NoteSettingsHost): void {
    noteSettingsResolver = settingsFor;
    function define(name: string, get: (this: WordDocument) => unknown, set: (this: WordDocument, value: never) => void): void {
        Object.defineProperty(WordDocument.prototype, name, {
            configurable: true,
            enumerable: false,
            get,
            set
        });
    }
    define('footnoteNumberFormat', function (this: WordDocument): FootEndnoteNumberFormat {
        const props: FootnoteProperties = settingsFor(this).footnoteProperties;
        const value: NoteNumberFormat = props === undefined ? undefined : props.numberFormat;
        return value === undefined ? FootEndnoteNumberFormat.Arabic : value as string as FootEndnoteNumberFormat;
    }, function (this: WordDocument, value: FootEndnoteNumberFormat): void {
        requireMember('footnoteNumberFormat', value, NUMBER_FORMATS);
        settingsFor(this).ensureFootnoteProperties().numberFormat = value as string as NoteNumberFormat;
    });
    define('endnoteNumberFormat', function (this: WordDocument): FootEndnoteNumberFormat {
        const props: EndnoteProperties = settingsFor(this).endnoteProperties;
        const value: NoteNumberFormat = props === undefined ? undefined : props.numberFormat;
        return value === undefined ? FootEndnoteNumberFormat.Arabic : value as string as FootEndnoteNumberFormat;
    }, function (this: WordDocument, value: FootEndnoteNumberFormat): void {
        requireMember('endnoteNumberFormat', value, NUMBER_FORMATS);
        settingsFor(this).ensureEndnoteProperties().numberFormat = value as string as NoteNumberFormat;
    });
    define('footnoteRestartIndex', function (this: WordDocument): FootnoteRestartIndex {
        const props: FootnoteProperties = settingsFor(this).footnoteProperties;
        const value: NoteNumberingRestart = props === undefined ? undefined : props.numberingRestart;
        return value === undefined ? FootnoteRestartIndex.DoNotRestart : value as string as FootnoteRestartIndex;
    }, function (this: WordDocument, value: FootnoteRestartIndex): void {
        requireMember('footnoteRestartIndex', value, FOOTNOTE_RESTARTS);
        settingsFor(this).ensureFootnoteProperties().numberingRestart = value as string as NoteNumberingRestart;
    });
    define('endnoteRestartIndex', function (this: WordDocument): EndnoteRestartIndex {
        const props: EndnoteProperties = settingsFor(this).endnoteProperties;
        const value: NoteNumberingRestart = props === undefined ? undefined : props.numberingRestart;
        return value === undefined ? EndnoteRestartIndex.DoNotRestart : value as string as EndnoteRestartIndex;
    }, function (this: WordDocument, value: EndnoteRestartIndex): void {
        requireMember('endnoteRestartIndex', value, ENDNOTE_RESTARTS);
        settingsFor(this).ensureEndnoteProperties().numberingRestart = value as string as NoteNumberingRestart;
    });
    define('footnotePosition', function (this: WordDocument): FootnotePosition {
        const props: FootnoteProperties = settingsFor(this).footnoteProperties;
        const value: string = props === undefined ? undefined : props.position;
        if (value === undefined && sectionBridge !== undefined) {
            const fromSection: FootnotePosition | undefined = sectionBridge.firstExplicit(this);
            if (fromSection !== undefined) {
                return fromSection;
            }
        }
        return value === undefined ? FootnotePosition.PrintAtBottomOfPage : value as FootnotePosition;
    }, function (this: WordDocument, value: FootnotePosition): void {
        requireMember('footnotePosition', value, FOOTNOTE_POSITIONS);
        settingsFor(this).ensureFootnoteProperties().position = value as string as 'pageBottom' | 'beneathText';
        explicitFootnotePositions.add(this);
        if (sectionBridge !== undefined) {
            sectionBridge.apply(this, value, false);
        }
    });
    define('endnotePosition', function (this: WordDocument): EndnotePosition {
        const props: EndnoteProperties = settingsFor(this).endnoteProperties;
        const value: string = props === undefined ? undefined : props.position;
        return value === undefined ? EndnotePosition.DisplayEndOfDocument : value as EndnotePosition;
    }, function (this: WordDocument, value: EndnotePosition): void {
        requireMember('endnotePosition', value, ENDNOTE_POSITIONS);
        settingsFor(this).ensureEndnoteProperties().position = value as string as 'docEnd' | 'sectEnd';
    });
    define('initialFootnoteNumber', function (this: WordDocument): number {
        const props: FootnoteProperties = settingsFor(this).footnoteProperties;
        const value: number = props === undefined ? undefined : props.initialNoteNumber;
        return value === undefined ? 1 : value;
    }, function (this: WordDocument, value: number): void {
        requireInitialNoteNumber('initialFootnoteNumber', value);
        settingsFor(this).ensureFootnoteProperties().initialNoteNumber = value;
    });
    define('initialEndnoteNumber', function (this: WordDocument): number {
        const props: EndnoteProperties = settingsFor(this).endnoteProperties;
        const value: number = props === undefined ? undefined : props.initialNoteNumber;
        return value === undefined ? 1 : value;
    }, function (this: WordDocument, value: number): void {
        requireInitialNoteNumber('initialEndnoteNumber', value);
        settingsFor(this).ensureEndnoteProperties().initialNoteNumber = value;
    });
}
