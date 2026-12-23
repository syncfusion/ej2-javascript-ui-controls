
/**
* MentionAttributes — the structured data persisted for one mention.
*
* Only identity and a snapshot of the display label are stored. Profile data
* (email, avatar, role, …) never belongs in the document.
*/

export interface MentionAttributesModel {
    /** Stable application-defined identity (e.g. a user ID). */
    id: string;
    /** Display label captured at insertion time, without the trigger character. */
    label: string;
    /** Mention category. Defaults to `'user'`. Reserved for future kinds. */
    kind?: string;
}

/**
* Validation limits applied to mention attributes.
*
*/

export interface MentionLimitsModel {
    /** Maximum `id` length. */
    maxIdLength: number;
    /** Maximum `label` length. */
    maxLabelLength: number;
    /** Optional application ID syntax policy. Return `false` to reject. */
    validateId?: (id: string) => boolean;
    /** Trigger character stripped from a parsed label. */
    char: string;
}

