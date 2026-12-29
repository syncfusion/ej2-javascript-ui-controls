import { ChildProperty, Property, Event, EmitType } from '@syncfusion/ej2-base';import { MentionClickEventArgs, MentionFilteringEventArgs, MentionInsertedEventArgs, MentionSelectingEventArgs } from '../../common/interface';

/**
 * Interface for a class MentionSettings
 */
export interface MentionSettingsModel {

    /**
     * Character that opens the suggestion popup and is shown before the label.
     *
     * @default '@'
     */
    mentionChar?: string;

    /**
     * Users (or other entities) that may be mentioned. Supplied by the application,
     * for example the members of the current workspace. Offline users are included.
     *
     * @default []
     */
    dataSource?: { [key: string]: Object }[];

    /**
     * Maps data source fields: `text` → stored label, `value` → stored ID,
     * `kind` → optional mention kind, `iconCss` / `groupBy` → popup display only.
     * `avatarUrl` and `color` → avatar image and colour of a user, read by other
     * features such as Track Changes; they default to the `avatarUrl` and `color`
     * keys and are not passed to the suggestion popup.
     *
     * @default { text: 'text', value: 'value' }
     */
    fields?: { text?: string; value?: string; kind?: string; iconCss?: string; groupBy?: string; avatarUrl?: string; color?: string };

    /**
     * Template for each suggestion (for example avatar, name and email). Display only:
     * nothing in the template is stored in the document.
     *
     * @default null
     */
    itemTemplate?: string;

    /**
     * Template shown when no user matches. Defaults to the localized `mentionNoRecords` text.
     *
     * @default null
     */
    noRecordsTemplate?: string;

    /**
     * Width of the suggestion popup.
     *
     * @default '300px'
     * @aspType string
     */
    popupWidth?: string | number;

    /**
     * Height of the suggestion popup.
     *
     * @default '300px'
     * @aspType string
     */
    popupHeight?: string | number;

    /**
     * Minimum number of characters after the mention character before searching.
     *
     * @default 0
     */
    minLength?: number;

    /**
     * Maximum number of suggestions shown.
     *
     * @default 25
     */
    suggestionCount?: number;

    /**
     * Whether a query may contain spaces (e.g. first and last name).
     *
     * @default true
     */
    allowSpaces?: boolean;

    /**
     * How the typed text is matched against `fields.text` for local filtering.
     *
     * @default 'Contains'
     * @aspType string
     */
    filterType?: 'Contains' | 'StartsWith' | 'EndsWith';

    /**
     * Delay in milliseconds before the `filtering` event is raised for remote search.
     *
     * @default 300
     */
    filteringDelay?: number;

    /**
     * How mention markup in pasted HTML is treated. `'text'` pastes mentions from
     * other sources as plain text; copies from this editor keep their structure.
     * `'trusted'` keeps pasted mentions.
     *
     * @default 'text'
     * @aspType string
     */
    pastePolicy?: 'text' | 'trusted';

    /**
     * IDs of users that no longer exist or are deactivated. Their mentions keep
     * the stored label and are rendered with the `e-mention-unavailable` class.
     * The document is never changed.
     *
     * @default []
     */
    unavailableIds?: string[];

    /**
     * Raised (debounced by `filteringDelay`) while the user types a query, for
     * remote search. When not handled, the `dataSource` is filtered locally.
     *
     * @event filtering
     */
    filtering?: EmitType<MentionFilteringEventArgs>;

    /**
     * Raised when a suggestion is chosen, before the mention is inserted.
     * Change `id` / `label` / `kind` or set `cancel`.
     *
     * @event mentionSelecting
     */
    mentionSelecting?: EmitType<MentionSelectingEventArgs>;

    /**
     * Raised after the local user inserted a mention from the popup.
     * Not raised for loading, remote changes, paste, undo or redo.
     *
     * @event mentionInserted
     */
    mentionInserted?: EmitType<MentionInsertedEventArgs>;

    /**
     * Raised when a mention in the content is clicked (or activated with Enter).
     *
     * @event mentionClick
     */
    mentionClick?: EmitType<MentionClickEventArgs>;

}