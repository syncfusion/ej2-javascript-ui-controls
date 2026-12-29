
/**
* Limit applied to one count unit.
*
* @public
*/

export interface CountUnitOptionsModel {
    /**
    * Maximum permitted size for this unit.
    *
    * Omit the limit, or pass a value below zero, to leave the unit unrestricted.
    * `0` is a real limit: no content may be added.
    */
    limit?: number;
    /**
    * Whether content set programmatically is trimmed back to this unit's limit.
    *
    * When `true` (the default), a transaction that replaces the document with
    * more than the limit allows is trimmed to the largest prefix that still
    * fits every configured limit. When `false`, that transaction is left
    * unchanged so the application can handle the excess itself. Typing, paste,
    * and other insertions are still blocked once any configured limit is reached.
    *
    * @default true
    */
    autoTrim?: boolean;
}

/**
* Options accepted by {@link counterExtension}.
*
* @public
*/

export interface CounterExtensionOptionsModel {
    /**
    * Measurement used when a count is read without an explicit mode.
    *
    * Limit enforcement always uses this mode.
    *
    * @default 'textSize'
    */
    mode?: CountMode;
    /**
    * Character limit. Omit to leave the character count unrestricted.
    */
    characters?: CountUnitOptions;
    /**
    * Word limit. Omit to leave the word count unrestricted.
    */
    words?: CountUnitOptions;
}

