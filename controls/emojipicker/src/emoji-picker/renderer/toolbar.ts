import { addClass, removeClass, isNullOrUndefined } from '@syncfusion/ej2-base';
import { Toolbar, ClickEventArgs, ItemModel } from '@syncfusion/ej2-navigations';
import { emojiPickerClassNames as CLS, EMOJI_CATEGORY_ICONS, EMOJI_CATEGORY_RECENT_ICON, EMOJI_PICKER_RECENT_ID } from '../common/config';
import { EmojiCategory } from '../base/interface';

/**
 * Renders the emoji categories with the Syncfusion Toolbar in scrollable mode.
 *
 * @hidden
 */
export class CategoryToolbar {
    /**
     * Toolbar instance that renders the categories.
     */
    public toolbar: Toolbar;
    /**
     * Identifier of the active category, or `null` when no category is active (for example while searching).
     */
    public activeId: string = null;
    private element: HTMLElement;
    private categories: EmojiCategory[] = [];
    private onSelect: (category: EmojiCategory, event: Event) => void;

    /**
     * Creates the category toolbar.
     *
     * @param {HTMLElement} element - Specifies the toolbar host element.
     * @param {Function} onSelect - Specifies the callback that is invoked when a category is clicked.
     */
    constructor(element: HTMLElement, onSelect: (category: EmojiCategory, event: Event) => void) {
        this.element = element;
        this.onSelect = onSelect;
    }

    /**
     * Renders the categories.
     *
     * @param {EmojiCategory[]} categories - Specifies the categories.
     * @param {string} ariaLabel - Specifies the accessible name of the toolbar.
     * @param {boolean} enableRtl - Specifies the RTL state.
     * @returns {void}
     */
    public render(categories: EmojiCategory[], ariaLabel: string, enableRtl: boolean): void {
        this.categories = categories;
        const items: ItemModel[] = categories.map((category: EmojiCategory) => {
            const icon: string = category.id.slice(-7) === '-' + EMOJI_PICKER_RECENT_ID
                ? EMOJI_CATEGORY_RECENT_ICON
                : (EMOJI_CATEGORY_ICONS[category.name] || 'e-emoji');
            return {
                id: category.id, tooltipText: category.name, cssClass: CLS.CATEGORY + ' ' + CLS.RAIL_ITEM,
                prefixIcon: 'e-icons ' + icon, htmlAttributes: { 'aria-label': category.name }
            } as ItemModel;
        });
        if (this.toolbar) {
            this.toolbar.destroy();
        }
        this.toolbar = new Toolbar({
            items: items,
            overflowMode: 'Scrollable',
            width: '100%',
            enableRtl: enableRtl,
            clicked: this.clickHandler.bind(this)
        });
        this.toolbar.appendTo(this.element);
        this.element.setAttribute('aria-label', ariaLabel);
        this.element.classList.add(CLS.RAIL);
        categories.forEach((category: EmojiCategory) => {
            const button: HTMLElement = this.getButton(category.id);
            button.setAttribute('aria-pressed', 'false');
            button.setAttribute('aria-label', category.name);
        });
        this.setActive(this.activeId);
    }

    /**
     * Marks a category as active.
     *
     * @param {string} id - Specifies the category identifier, or `null` to clear the active category.
     * @returns {void}
     */
    public setActive(id: string): void {
        const previous: HTMLElement = this.getButton(this.activeId);
        if (previous) {
            previous.setAttribute('aria-pressed', 'false');
            removeClass([previous.parentElement], CLS.CATEGORY_ACTIVE);
        }
        this.activeId = id;
        const current: HTMLElement = this.getButton(id);
        if (current) {
            current.setAttribute('aria-pressed', 'true');
            addClass([current.parentElement], CLS.CATEGORY_ACTIVE);
        }
    }

    /**
     * Returns the button element of a category.
     *
     * @param {string} id - Specifies the category identifier.
     * @returns {HTMLElement} - Category button, or `null` when the category is not rendered.
     */
    public getButton(id: string): HTMLElement {
        if (isNullOrUndefined(id) || !this.toolbar) {
            return null;
        }
        return this.element.querySelector('[id="' + id + '"]') as HTMLElement;
    }

    /**
     * Returns the category button that receives focus when tabbing into the toolbar.
     *
     * @returns {HTMLElement} - Focusable category button.
     */
    public getFocusableElement(): HTMLElement {
        const active: HTMLElement = this.getButton(this.activeId);
        if (active) {
            return active;
        }
        return this.categories.length ? this.getButton(this.categories[0].id) : null;
    }

    /**
     * Recalculates the scrollable area after the popup becomes visible.
     *
     * @returns {void}
     */
    public refreshOverflow(): void {
        if (this.toolbar) {
            this.toolbar.refreshOverflow();
            const active: HTMLElement = this.getButton(this.activeId);
            if (active) {
                active.scrollIntoView({ block: 'nearest', inline: 'nearest' });
            }
        }
    }

    /**
     * Destroys the toolbar.
     *
     * @returns {void}
     */
    public destroy(): void {
        if (this.toolbar) {
            this.toolbar.destroy();
            this.toolbar = null;
        }
        this.categories = [];
        this.activeId = null;
    }

    private clickHandler(args: ClickEventArgs): void {
        const category: EmojiCategory = this.categories.filter((item: EmojiCategory) => item.id === args.item.id)[0];
        if (category) {
            this.onSelect(category, args.originalEvent);
        }
    }
}
