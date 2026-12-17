/**
 * Icons: the Syncfusion icon font (`e-icons`, shipped with every EJ2 theme), so glyphs follow the loaded theme.
 * Names used by the control map to EJ2 icon classes (https://ej2.syncfusion.com/documentation/appearance/icons).
 * Custom items (toolbar buttons, prompt suggestions, views) may pass an icon name below or any EJ2 icon class (`e-…`).
 * Every class below has a glyph in the e-icons font of each shipped theme (ej2-base `styles/*.css`); for example the
 * speaker is `e-audio` (`e-volume` is a storage volume, a box) and `send` uses `e-arrow-up` (`e-send` is missing from
 * the Bootstrap, Bootstrap 4, Fabric, Material and High Contrast fonts).
 */
import { createElement } from '@syncfusion/ej2-base';

export type IconSize = 'sm' | 'md' | 'lg';

/** Control icon name → EJ2 icon class. */
export const ICON_CLASSES: { [name: string]: string } = {
    'alert': 'e-assist-warning',
    'approval': 'e-assist-circle-check',
    'archive': 'e-assist-folder',
    'arrow-down': 'e-assist-arrow-down',
    'arrow-up': 'e-assist-arrow-up',
    'assistant': 'e-assist-ai-chat',
    'attach': 'e-assist-attachment-icon',
    'chart': 'e-assist-chart-icon',
    'chat': 'e-assist-comment-show',
    'check': 'e-assist-check',
    'chevron-down': 'e-assist-chevron-down',
    'chevron-left': 'e-assist-chevron-left',
    'chevron-right': 'e-assist-chevron-right',
    'code': 'e-assist-code-view',
    'close': 'e-assist-close',
    'connector': 'e-assist-link',
    'copy': 'e-assist-copy',
    'diagram': 'e-assist-shapes',
    'download': 'e-assist-download',
    'expand': 'e-assist-full-screen',
    'collapse': 'e-assist-exit-full-screen',
    'eye': 'e-assist-eye',
    'export': 'e-assist-export',
    'external-link': 'e-assist-open-link',
    'feature-map': 'e-assist-grid-view',
    'file': 'e-assist-file-document',
    'idea': 'e-assist-magic-wand',
    'image': 'e-assist-image',
    'inspector': 'e-assist-settings',
    'keyboard': 'e-assist-text-form',
    'library': 'e-assist-bookmark',
    'lock': 'e-assist-lock',
    'math': 'e-assist-sum',
    'mention': 'e-assist-user',
    'mic': 'e-assist-microphone',
    'minus': 'e-assist-minus',
    'monitor': 'e-assist-display',
    'more': 'e-assist-more-horizontal-1',
    'columns': 'e-assist-split-vertical',
    'new-chat': 'e-assist-edit',
    'offline': 'e-assist-cloud',
    'pencil': 'e-assist-edit',
    'pin': 'e-assist-pin',
    'unpin': 'e-assist-unpin',
    'play': 'e-assist-play',
    'plus': 'e-assist-plus',
    'grid': 'e-assist-grid-view',
    'quote': 'e-assist-blockquote',
    'regenerate': 'e-assist-regenerate',
    'search': 'e-assist-search',
    'sidebar': 'e-assist-show-side-panel',
    'speaker': 'e-assist-audio',
    'speaker-off': 'e-assist-stop-rectangle',
    'stop': 'e-assist-stop-rectangle',
    'temporary-chat': 'e-assist-eye-slash',
    'thumb-up': 'e-assist-like',
    'thumb-down': 'e-assist-dislike',
    'thumb-up-filled': 'e-assist-like-filled',
    'thumb-down-filled': 'e-assist-dislike-filled',
    'tool': 'e-assist-dev-tools',
    'tools': 'e-assist-dev-tools',
    'trash': 'e-assist-trash',
    'web-search': 'e-assist-search',
    'wrap-lines': 'e-assist-text-wrap',
    'zoom-in': 'e-assist-zoom-in',
    'zoom-out': 'e-assist-zoom-out',
    'agent': 'e-assist-agent-icon',
    'branch': 'e-assist-forward-arrow',
    'branches': 'e-assist-split-vertical',
    'budget': 'e-assist-warning',
    'checkpoint': 'e-assist-history',
    'circle': 'e-assist-circle',
    'circle-check': 'e-assist-circle-check',
    'circle-close': 'e-assist-circle-close',
    'diff': 'e-assist-code-view',
    'form': 'e-assist-description',
    'handoff': 'e-assist-arrow-right',
    'pause': 'e-assist-pause',
    'plan': 'e-assist-checklist',
    'question': 'e-assist-circle-info',
    'queue': 'e-assist-list-ordered',
    'restore': 'e-assist-undo',
    'send': 'e-assist-send',
    'steer': 'e-assist-comment-add',
    'voice': 'e-assist-audio-lines'
};

/** Icons mirrored in right-to-left layouts. */
const DIRECTIONAL_ICONS: string[] = ['chevron-left', 'chevron-right', 'arrow-up', 'external-link', 'quote', 'sidebar', 'handoff', 'send', 'branch'];

/**
 * Creates an icon element (`<span class="e-icons e-assist-icon e-…">`).
 *
 * @param {string} name - Icon name (see `ICON_CLASSES`) or an EJ2 icon class (`e-…`).
 * @param {IconSize} size - Rendered size.
 * @param {string} cssClass - Extra classes.
 * @returns {HTMLElement} Icon element.
 */
export function createIcon(name: string, size?: IconSize, cssClass?: string): HTMLElement {
    const element: HTMLElement = createElement('span');
    const glyph: string = ICON_CLASSES[name as string] || (/^e-[a-z0-9-]+$/.test(name || '') ? name : '');
    element.className = 'e-icons e-assist-icon' + (glyph ? ' ' + glyph : '') + (cssClass ? ' ' + cssClass : '');
    element.setAttribute('aria-hidden', 'true');
    element.setAttribute('data-assist-icon', name);
    if (DIRECTIONAL_ICONS.indexOf(name) > -1) {
        element.setAttribute('data-directional', '');
    }
    if (size && size !== 'md') {
        element.setAttribute('data-size', size);
    }
    return element;
}
