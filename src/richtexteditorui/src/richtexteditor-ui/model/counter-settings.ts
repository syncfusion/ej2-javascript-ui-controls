import { ChildProperty, Property } from '@syncfusion/ej2-base';

/**
 * Settings for a single counter unit.
 *
 * - `enable` - Displays the count in the status footer.
 * - `limit` - Specifies the maximum allowed count.
 * - `autoTrim` - Trims programmatically set content to the configured limit.
 */
export interface CounterUnitSettings {
    /**
     * Enables the count display in the status footer.
     *
     * @default true
     */
    enable?: boolean;

    /**
     * Maximum allowed count for this unit.
     *
     * @default -1
     */
    limit?: number;

    /**
     * Trims programmatically set content to the configured limit.
     *
     * @default true
     */
    autoTrim?: boolean;
}

/**
 * Configures word and character counting in the Rich Text Editor.
 *
 * - `characters` - Configures character counting behavior.
 * - `words` - Configures word counting behavior.
 *
 * Each counter can be enabled independently and supports its own
 * count limit and content trimming behavior.
 */
export class CounterSettings extends ChildProperty<CounterSettings> {
    /**
     * Character counter configuration.
     *
     * @type {CounterUnitSettings}
     * @default { enable: true, limit: -1, autoTrim: true }
     */
    @Property({ enable: true, limit: -1, autoTrim: true })
    public characters: CounterUnitSettings;

    /**
     * Word counter configuration.
     *
     * @type {CounterUnitSettings}
     * @default { enable: true, limit: -1, autoTrim: true }
     */
    @Property({ enable: true, limit: -1, autoTrim: true })
    public words: CounterUnitSettings;
}
