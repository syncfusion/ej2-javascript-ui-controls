/**
 * Collaborator avatar rendering: the colored ring around an EJ2 avatar (`e-avatar`),
 * showing the profile image or, without one, the initials. The user color is published as
 * `--user-color`, the custom property y-prosemirror documents for cursor styling.
 */

import { createElement } from '@syncfusion/ej2-base';
import { Collaborator } from './collaborators';
import * as cls from './classes';

/**
 * Returns the initials of a name, at most two letters.
 *
 * @param {string} name - Display name.
 * @returns {string} Initials, or `?` for an empty name.
 * @hidden
 */
export function getInitials(name: string): string {
    const parts: string[] = name.trim().split(/\s+/).filter((part: string): boolean => part.length > 0);
    if (!parts.length) {
        return '?';
    }
    return (parts[0].charAt(0) + (parts.length > 1 ? parts[parts.length - 1].charAt(0) : '')).toUpperCase();
}

/**
 * Creates the avatar of one collaborator.
 *
 * @param {Collaborator} collaborator - Collaborator to show.
 * @param {string} displayName - Name to show, already resolved for an unnamed user.
 * @returns {HTMLElement} Avatar element.
 * @hidden
 */
export function createCollaboratorAvatar(collaborator: Collaborator, displayName: string): HTMLElement {
    const ring: HTMLElement = createElement('span', {
        className: cls.CLS_COLLAB_AVATAR,
        attrs: { role: 'img', 'aria-label': displayName }
    });
    if (collaborator.color) {
        ring.style.setProperty('--user-color', collaborator.color);
    }
    const inner: HTMLElement = createElement('span', { className: 'e-avatar e-avatar-circle e-avatar-small ' + cls.CLS_COLLAB_AVATAR_INNER });
    const showInitials: () => void = (): void => {
        inner.textContent = getInitials(collaborator.name);
        inner.classList.add('e-rte-collab-avatar-initials');
    };
    if (collaborator.avatarUrl) {
        const image: HTMLImageElement = createElement('img', { attrs: { src: collaborator.avatarUrl, alt: '' } }) as HTMLImageElement;
        // A broken image falls back to the initials.
        image.onerror = (): void => {
            image.onerror = null;
            image.remove();
            showInitials();
        };
        inner.appendChild(image);
    } else {
        showInitials();
    }
    ring.appendChild(inner);
    return ring;
}

/**
 * Creates the `+N` overflow button. The button wraps an EJ2 avatar, so it has the size and
 * shape of the collaborator avatars.
 *
 * @param {number} count - Number of hidden collaborators.
 * @param {string} label - Accessible name of the button.
 * @returns {HTMLElement} Button element.
 * @hidden
 */
export function createOverflowAvatar(count: number, label: string): HTMLElement {
    const button: HTMLElement = createElement('button', {
        className: cls.CLS_COLLAB_OVERFLOW,
        attrs: { type: 'button', 'aria-haspopup': 'dialog', 'aria-expanded': 'false', 'aria-label': label }
    });
    button.appendChild(createElement('span', {
        className: 'e-avatar e-avatar-circle e-avatar-small ' + cls.CLS_COLLAB_AVATAR_INNER,
        innerHTML: '+' + count
    }));
    return button;
}
