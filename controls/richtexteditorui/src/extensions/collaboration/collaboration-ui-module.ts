/**
 * Collaboration UI module.
 *
 * Renders the active collaborators in a compact Syncfusion Toolbar above the main
 * toolbar: one avatar per collaborator (up to `collaborationSettings.maxVisibleUsers`),
 * a name tooltip on each avatar, and a `+N` button that opens a menu with the rest.
 *
 * The module exists only when `collaborationExtension` is loaded and
 * `collaborationSettings.awareness` is set. It follows the awareness through a
 * `CollaboratorTracker`, and removes its listeners, components and DOM on destroy.
 */

import { EventHandler, createElement, detach, isNullOrUndefined as isNOU } from '@syncfusion/ej2-base';
import { Toolbar } from '@syncfusion/ej2-navigations';
import { Tooltip, TooltipEventArgs } from '@syncfusion/ej2-popups';
import { RichTextEditorUI } from '../../richtexteditor-ui/richtexteditor-ui';
import { CollaborationSettingsModel } from '../../richtexteditor-ui/model/collaboration-settings-model';
import * as events from '../../common/constant';
import { Collaborator, CollaboratorTracker } from './collaborators';
import { createCollaboratorAvatar, createOverflowAvatar } from './collaborator-avatar';
import { CollaboratorsMenu } from './collaborators-menu';
import * as cls from './classes';

/** Visible avatars when `maxVisibleUsers` is not set. */
const DEFAULT_MAX_VISIBLE: number = 3;

/** Payload of the editor `modelChanged` notification. */
interface ModelChange {
    newProp?: { collaborationSettings?: CollaborationSettingsModel };
}

/** Alignment of the avatar group in the toolbar. */
type AvatarPosition = 'Left' | 'Center' | 'Right';

/**
 * Creates and updates the collaborators toolbar of one editor.
 *
 * @hidden
 */
export class CollaborationUIModule {
    private parent: RichTextEditorUI;
    private bar: HTMLElement;
    private group: HTMLElement;
    private toolbar: Toolbar;
    private tooltip: Tooltip;
    private overflowButton: HTMLElement;
    private popup: CollaboratorsMenu;
    private tracker: CollaboratorTracker;
    private collaborators: Collaborator[] = [];
    private hidden: Collaborator[] = [];
    private destroyed: boolean = false;

    constructor(parent: RichTextEditorUI) {
        this.parent = parent;
        this.render();
        this.tracker = new CollaboratorTracker(this.getSettings().awareness, (list: Collaborator[]): void => {
            this.collaborators = list;
            this.update();
        });
        this.collaborators = this.tracker.getCollaborators();
        this.update();
        this.parent.on(events.modelChanged, this.onModelChanged, this);
        this.parent.on(events.destroy, this.destroy, this);
    }

    private getSettings(): CollaborationSettingsModel {
        return this.parent.collaborationSettings;
    }

    private getMaxVisible(): number {
        const value: number = this.getSettings().maxVisibleUsers;
        return isNOU(value) || isNaN(value) || value < 0 ? DEFAULT_MAX_VISIBLE : Math.floor(value);
    }

    private getPosition(): AvatarPosition {
        const position: string = this.getSettings().avatarPosition;
        return position === 'Left' || position === 'Center' ? position : 'Right';
    }

    /**
     * Builds the bar, the Syncfusion Toolbar with the avatar group as its one item, and the tooltip.
     * The bar is the first child of the editor container; `order` keeps it above the main toolbar
     * even if that toolbar is created later.
     *
     * @returns {void}
     */
    private render(): void {
        this.bar = createElement('div', { className: cls.CLS_COLLAB_BAR });
        const host: HTMLElement = createElement('div', { className: cls.CLS_COLLAB_TOOLBAR });
        this.bar.appendChild(host);
        this.group = createElement('div', { className: cls.CLS_COLLAB_GROUP, attrs: { role: 'group' } });
        this.group.setAttribute('aria-label', this.parent.localeObj.getConstant('collaborators'));
        this.parent.rootElement.insertBefore(this.bar, this.parent.rootElement.firstChild);
        this.toolbar = new Toolbar({
            enableRtl: this.parent.enableRtl,
            items: [{ template: this.group, align: this.getPosition() }]
        });
        this.toolbar.appendTo(host);
        this.tooltip = new Tooltip({
            target: '.' + cls.CLS_COLLAB_AVATAR,
            cssClass: cls.CLS_COLLAB_TOOLTIP,
            position: 'BottomCenter',
            windowCollision: true,
            enableRtl: this.parent.enableRtl,
            beforeRender: (args: TooltipEventArgs): void => {
                this.tooltip.content = (args.target as HTMLElement).getAttribute('aria-label');
            }
        });
        this.tooltip.appendTo(this.group);
    }

    /**
     * Draws the avatars and the overflow button for the current collaborators, and refreshes the
     * overflow menu when it is open.
     *
     * @returns {void}
     */
    private update(): void {
        if (this.destroyed) {
            return;
        }
        const unnamed: string = this.parent.localeObj.getConstant('collaboratorUnnamed');
        const max: number = this.getMaxVisible();
        const visible: Collaborator[] = this.collaborators.slice(0, max);
        this.hidden = this.collaborators.slice(max);
        // The overflow button is part of the group, so remove its component before the group is cleared.
        this.destroyOverflowButton();
        this.group.innerHTML = '';
        for (let i: number = 0; i < visible.length; i++) {
            this.group.appendChild(createCollaboratorAvatar(visible[parseInt(i.toString(), 10)],
                                                            visible[parseInt(i.toString(), 10)].name || unnamed));
        }
        if (this.hidden.length) {
            this.renderOverflowButton();
        }
        this.bar.classList.toggle('e-rte-collab-empty', !this.collaborators.length);
        if (this.popup) {
            if (this.hidden.length) {
                this.popup.update(this.hidden, this.overflowButton);
            } else {
                this.closePopup();
            }
        }
        this.toolbar.refreshOverflow();
    }

    private renderOverflowButton(): void {
        this.overflowButton = createOverflowAvatar(
            this.hidden.length,
            this.parent.localeObj.getConstant('collaboratorsOverflow').replace('{0}', this.hidden.length.toString()));
        this.group.appendChild(this.overflowButton);
        this.syncExpanded();
        EventHandler.add(this.overflowButton, 'click', this.onOverflowClick, this);
    }

    private destroyOverflowButton(): void {
        if (!this.overflowButton) {
            return;
        }
        EventHandler.remove(this.overflowButton, 'click', this.onOverflowClick);
        this.overflowButton = null;
    }

    private onOverflowClick(): void {
        // The menu ignores presses and clicks on the button, so the button alone toggles it.
        if (this.popup && this.popup.isOpen()) {
            this.closePopup();
            return;
        }
        if (!this.popup) {
            this.popup = new CollaboratorsMenu({
                enableRtl: this.parent.enableRtl,
                unnamedLabel: this.parent.localeObj.getConstant('collaboratorUnnamed'),
                label: this.parent.localeObj.getConstant('collaborators'),
                onClose: (): void => this.syncExpanded()
            });
        }
        this.popup.open(this.hidden, this.overflowButton);
        this.syncExpanded();
    }

    private syncExpanded(): void {
        if (this.overflowButton) {
            this.overflowButton.setAttribute('aria-expanded', this.popup && this.popup.isOpen() ? 'true' : 'false');
        }
    }

    private closePopup(): void {
        if (this.popup) {
            this.popup.destroy();
            this.popup = null;
        }
        this.syncExpanded();
    }

    /**
     * Applies a change of `avatarPosition` or `maxVisibleUsers` made after the editor rendered.
     *
     * @param {ModelChange} args - Model change payload.
     * @returns {void}
     */
    private onModelChanged(args: ModelChange): void {
        const changed: CollaborationSettingsModel = args && args.newProp && args.newProp.collaborationSettings;
        if (this.destroyed || !changed) {
            return;
        }
        if (!isNOU(changed.avatarPosition)) {
            this.toolbar.items = [{ template: this.group, align: this.getPosition() }];
            this.toolbar.dataBind();
        }
        if (!isNOU(changed.avatarPosition) || !isNOU(changed.maxVisibleUsers)) {
            this.update();
        }
    }

    /**
     * Removes the listeners, the EJ2 components, the popup and the bar.
     *
     * @returns {void}
     * @hidden
     */
    public destroy(): void {
        if (this.destroyed) {
            return;
        }
        this.destroyed = true;
        this.parent.off(events.modelChanged, this.onModelChanged);
        this.parent.off(events.destroy, this.destroy);
        this.tracker.destroy();
        this.closePopup();
        this.destroyOverflowButton();
        this.tooltip.destroy();
        this.toolbar.destroy();
        detach(this.bar);
        this.bar = null;
        this.group = null;
    }
}
