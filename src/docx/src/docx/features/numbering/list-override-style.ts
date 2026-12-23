/**
 * ListOverrideStyle: the .NET `ListOverrideStyle` view over a numbering instance (`w:num`).
 *
 * Nothing is stored here. Name and list style name are derived from the parsed
 * `w:num` / `w:abstractNum` state, so load and save are unchanged.
 *
 * @packageDocumentation
 */
import { AbstractNumbering } from './abstract-numbering';
import { NumberingInstance } from './numbering-instance';

/** Prefix .NET uses for generated list override style names (`LfoStyle_<id>`). */
export const LIST_OVERRIDE_STYLE_NAME_PREFIX: string = 'LfoStyle_';

/**
 * Represents the overrides for a list style (one `w:num`).
 *
 * @private
 */
export class ListOverrideStyle {
    private readonly instance: NumberingInstance;
    private readonly abstract: AbstractNumbering | undefined;

    /**
     * @param {NumberingInstance} instance - The numbering instance.
     * @param {AbstractNumbering | undefined} abstract - The base abstract numbering.
     * @private
     */
    constructor(instance: NumberingInstance, abstract: AbstractNumbering | undefined) {
        this.instance = instance;
        this.abstract = abstract;
    }

    /**
     * Gets the override style name (`LfoStyle_<numId>`). Stable for a given `w:num`.
     * .NET: `ListOverrideStyle.Name` (generated, never written to the file).
     */
    get name(): string {
        return LIST_OVERRIDE_STYLE_NAME_PREFIX + String(this.instance.numId);
    }

    /**
     * Gets the name of the base list style this override applies to: the abstract
     * numbering `w:name`, else its `w:styleLink`; `undefined` when it has neither.
     * .NET: `ListOverrideStyle.listStyleName`.
     */
    get listStyleName(): string | undefined {
        if (this.abstract === undefined) {
            return undefined;
        }
        return this.abstract.name !== undefined ? this.abstract.name : this.abstract.styleLink;
    }

    /** Gets the numbering instance id (`w:num/@w:numId`). .NET: `ListID` link. */
    get numId(): number {
        return this.instance.numId;
    }

    /** Gets the number of overridden levels (`w:lvlOverride`). */
    get overrideLevelCount(): number {
        return this.instance.levelOverrides.length;
    }
}
