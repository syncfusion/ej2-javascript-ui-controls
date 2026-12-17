/**
 * Maps an inline-editable schema key to the DOM node that renders it.
 *
 * The registry is the ONLY place that knows which key maps to which node.
 * `MainSection.updateFieldText` is fully key-agnostic: it looks the key up
 * here and writes text into whatever node is found.
 *
 * Adding a new inline-editable key (e.g. a panel legend, a card title) is a
 * one-line addition to this registry — no change to the patcher, the wrapper,
 * the controller, or the right-pane sync.
 *
 * @private
 */
export interface InlineTextSelectorRule {
    /** CSS selector of the node, relative to the field wrapper. */
    selector: string;
    /** Create the node when it is absent (conditional properties). */
    create?: boolean;
    /** Selector of the parent the created node is appended to. */
    parent?: string;
}

/** @private */
export const INLINE_TEXT_SELECTORS: { [key: string]: InlineTextSelectorRule } = {
    label: { selector: '.field-label-text, .panel-legend, .e-checkbox-wrapper .e-label' },
    description: { selector: '.field-description', create: true, parent: '.form-field' },
    content: { selector: '.e-msg-content' },
    cardTitle: { selector: '.e-card-title' },
    cardSubtitle: { selector: '.e-card-sub-title' },
    pageTitle: { selector: '.e-page-title' },
    pageSubtitle: { selector: '.e-page-subtitle' },
    options: {
        selector: '.e-radio-group .e-radio-wrapper .e-label, .checkbox-group .e-checkbox-wrapper .e-label'
    },
    tabOptions: { selector: '.e-tab-header .e-tab-text' }
};
