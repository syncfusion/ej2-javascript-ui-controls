/* eslint-disable security/detect-object-injection -- lookups by field name into a table built from the FieldType enum */
import { FieldType } from '../../fields/paragraph-field';
import { _RtfPictureData } from './picture-state';
import { _RtfTextFormat } from '../state/text-format';

/**
 * The part of a `\field` group being read.
 *
 * @private
 */
export type _RtfFieldPhase = 'start' | 'instruction' | 'between' | 'result' | 'after';

/**
 * The legacy form-field settings of a `\formfield` group. A member stays undefined until its control word is read,
 * so an absent setting differs from one that was set to its default.
 *
 * @private
 */
export class _RtfFormData {
    /** `\fftypeN`: 0 text, 1 check box, 2 drop-down. */
    type: number | undefined = undefined;
    /** `\ffresN`: the current result; 25 means the default result is used. */
    result: number | undefined = undefined;
    /** `\ffdefresN`. */
    defaultResult: number | undefined = undefined;
    /** `\ffsizeN`: 0 automatic, 1 exact. */
    sizeType: number | undefined = undefined;
    /** `\ffhpsN`: the check box size in half points. */
    halfPoints: number | undefined = undefined;
    recalc: boolean | undefined = undefined;
    protectedField: boolean | undefined = undefined;
    name: string | undefined = undefined;
    helpText: string | undefined = undefined;
    statusText: string | undefined = undefined;
    entryMacro: string | undefined = undefined;
    exitMacro: string | undefined = undefined;
    /** `\\fftypetxtN`: 0 regular, 1 number, 2 date, 3 current date, 4 current time, 5 calculation. */
    textType: number | undefined = undefined;
    /** `\\ffmaxlenN`. */
    maxLength: number | undefined = undefined;
    /** `\\ffdeftext`. */
    defaultText: string | undefined = undefined;
    /** `\\ffformat`. */
    format: string | undefined = undefined;
    /** `\\ffl` groups: the drop-down entries in source order (empty and duplicate entries kept). */
    items: string[] = [];
    /** `\\ffhaslistboxN`; kept as read, the DOM has no list-box state. */
    hasListBox: boolean | undefined = undefined;
}

/**
 * A field being read: the instruction text, the group depths of its parts and what has been written for it.
 *
 * @private
 */
export class _RtfField {
    /** The depth of the `\field` group. */
    readonly depth: number;
    phase: _RtfFieldPhase = 'start';
    /** The depth of the `\fldinst` group, while the instruction is read. */
    instructionDepth: number = 0;
    /** The depth of the `\fldrslt` group, while the result is read. */
    resultDepth: number = 0;
    /** The whole instruction read so far; it decides the field type. */
    instruction: string = '';
    /** The part of the instruction not yet written as a run. */
    pending: string = '';
    /** The formatting in effect where the first text of {@link pending} was read. */
    pendingFormat: _RtfTextFormat | undefined = undefined;
    separated: boolean = false;
    locked: boolean = false;
    dirty: boolean = false;
    /** The form-field settings, created by the first `\formfield` control word. */
    form: _RtfFormData | undefined = undefined;

    constructor(depth: number) {
        this.depth = depth;
    }
}

/**
 * What a marker in a paragraph's run list stands for.
 *
 * @private
 */
export type _RtfMarkerKind = 'begin' | 'instruction' | 'separator' | 'end' | 'bookmarkStart' | 'bookmarkEnd' | 'picture' | 'break';

/**
 * A field part or a bookmark edge placed among the runs of a paragraph.
 *
 * @private
 */
export interface _RtfMarker {
    readonly kind: _RtfMarkerKind;
    readonly field: _RtfField | undefined;
    /** The instruction text or the bookmark name. */
    readonly text: string;
    /** The picture, for a picture marker. */
    readonly picture?: _RtfPictureData;
}

/** The field types by their instruction name. */
const TYPES: { [name: string]: FieldType } = (function (): { [name: string]: FieldType } {
    const table: { [name: string]: FieldType } = {};
    const keys: string[] = Object.keys(FieldType);
    for (let i: number = 0; i < keys.length; i++) {
        const value: string = (FieldType as unknown as { [key: string]: string })[keys[i]];
        // The form field types are read from their own groups, not by name.
        if (value !== 'checkBox' && value !== 'dropDown' && value !== 'textInput' && table[value] === undefined) {
            table[value] = value as FieldType;
        }
    }
    return table;
})();

/**
 * The field type an instruction names: its first word, up to any white space, in upper case. An unknown name stays as it
 * is, so the instruction is kept and written back unchanged.
 *
 * @param {string} instruction - The instruction.
 * @returns {FieldType | undefined} The type, or undefined when the instruction is empty.
 * @private
 */
export function _fieldTypeOf(instruction: string): FieldType | undefined {
    const word: string = instruction.replace(/^\s+/, '').split(/\s/)[0];
    if (word.length === 0) {
        return undefined;
    }
    const name: string = word.toUpperCase();
    return Object.prototype.hasOwnProperty.call(TYPES, name) ? TYPES[name] : (name as FieldType);
}
