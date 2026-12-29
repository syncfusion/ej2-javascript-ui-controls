import { Dialog, BeforeOpenEventArgs, BeforeCloseEventArgs, createSpinner, showSpinner, hideSpinner } from '@syncfusion/ej2-popups';
import { Button } from '@syncfusion/ej2-buttons';
import { TreeView as BaseTreeView, NodeExpandEventArgs } from '@syncfusion/ej2-navigations';
import { isNullOrUndefined as isNOU, createElement, Ajax, getValue, setValue, EventHandler, extend } from '@syncfusion/ej2-base';
import { IFileManager, BeforePopupOpenCloseEventArgs, PopupOpenCloseEventArgs, ReadArgs, DialogOptions } from '../base/interface';
import * as CLS from '../base/classes';
import { paste, isFileSystemData, read } from '../common/operations';
import { getLocaleText, getCssClass, validateSubFolder, getDirectories, getTargetPath } from '../common/utility';
import * as events from '../base/constant';

/**
 * Move dialog of the File Manager. Lets the user browse to a destination folder and moves the
 * selected files and folders there, including duplicate-name handling, for flat data and for
 * name-based and id-based Ajax providers.
 *
 * @hidden
 */
export class MoveDialog {
    private static readonly TREE_FIELDS: Object = {
        id: '_fm_id',
        parentID: '_fm_pId',
        text: 'name',
        hasChildren: 'hasChild',
        iconCss: '_fm_icon',
        tooltip: 'name'
    };

    private parent: IFileManager;
    private dialogObj: Dialog;
    private treeObj: BaseTreeView;
    private treeContainer: HTMLElement;
    private treeHolder: HTMLElement;
    private emptyContainer: HTMLElement;
    private contentEl: HTMLElement;
    private headerEl: HTMLElement;
    private backBtnObj: Button;
    private titleTextNode: Text;
    private selectedPath: string;
    private sourceAddresses: { id: string, name: string, parentPath: string, fullPath: string, isFolder: boolean }[] = [];
    private pendingSourceRecords: any[] = [];
    private currentPath: string;
    private treeCache: Map<string, Object[]> = new Map<string, Object[]>();
    private folderRecords: Map<string, Object> = new Map<string, Object>();
    private boundTreeDblClick: Function;
    private duplicateState: { files: string[], choices: Map<number, string> } | null = null;
    private boundSuccessHandler: Function;
    private dupButtons: Button[] = [];

    /**
     * Constructor for the Move dialog.
     *
     * @param {IFileManager} parent - specifies the File Manager instance.
     * @hidden
     */
    constructor(parent: IFileManager) {
        this.parent = parent;
        this.currentPath = this.parent.path || '/';
        this.selectedPath = '';
    }

    /**
     * Opens the Move dialog at the File Manager's current folder, creating the dialog on first use.
     *
     * @returns {void}
     * @private
     */
    public open(): void {
        this.sourceAddresses = this.resolveSourceAddresses();
        this.currentPath = this.normalizePath(this.parent.path || '/');
        this.selectedPath = '';
        this.cleanupDuplicateState();
        this.seedFolderRecords();

        if (isNOU(this.dialogObj)) {
            this.createMoveDialog();
        }

        this.resetDialogContent();
        this.clearTree();
        this.updateHeader();
        this.loadTree();

        if (!isNOU(this.dialogObj)) {
            this.dialogObj.show();
        }
    }

    /**
     * Restores the folder-browsing header, content and Move button, replacing any duplicate-name view.
     *
     * @returns {void}
     * @private
     */
    private resetDialogContent(): void {
        if (!this.dialogObj || !this.dialogObj.element) { return; }

        this.dialogObj.header = this.getHeaderEl() as any;
        this.dialogObj.content = this.contentEl as any;
        this.dialogObj.buttons = this.getDialogButtons();
        this.dialogObj.dataBind();

        const contentArea: HTMLElement = this.dialogObj.element.querySelector('.e-dlg-content') as HTMLElement;
        if (contentArea && this.contentEl && !contentArea.contains(this.contentEl)) {
            contentArea.innerHTML = '';
            contentArea.appendChild(this.contentEl);
        }

        if (this.treeContainer) { this.treeContainer.style.display = ''; }
    }

    /**
     * Closes the Move dialog.
     *
     * @returns {void}
     * @private
     */
    public close(): void {
        if (!isNOU(this.dialogObj)) {
            this.dialogObj.hide();
        }
    }

    /**
     * Destroys the dialog, tree view and buttons, removes event handlers and clears cached state.
     *
     * @returns {void}
     * @private
     */
    public destroy(): void {
        this.cleanupDuplicateState();
        if (this.boundTreeDblClick && this.treeHolder) {
            EventHandler.remove(this.treeHolder, 'dblclick', this.boundTreeDblClick);
        }
        this.boundTreeDblClick = null;
        if (!isNOU(this.treeObj)) {
            this.treeObj.destroy();
            this.treeObj = null;
        }
        if (!isNOU(this.backBtnObj)) {
            (this.backBtnObj as any).destroy();
            this.backBtnObj = null;
        }
        if (!isNOU(this.dialogObj)) {
            this.dialogObj.destroy();
            this.dialogObj = null;
        }
        this.treeHolder = null;
        this.emptyContainer = null;
        this.treeContainer = null;
        this.headerEl = null;
        this.titleTextNode = null;
        this.treeCache.clear();
        this.folderRecords.clear();
        this.sourceAddresses = [];
        this.selectedPath = '';
        this.currentPath = '';
    }

    /**
     * Gets the options used to create the dialog.
     *
     * @returns {DialogOptions} - returns the dialog name, header, content, buttons and open/close handlers.
     * @private
     */
    private getDialogOptions(): DialogOptions {
        return {
            dialogName: 'Move',
            header: this.getHeaderEl() as any,
            content: this.getDialogContent() as any,
            buttons: this.getDialogButtons(),
            open: this.onDialogOpen.bind(this),
            close: this.onDialogClose.bind(this)
        };
    }

    /**
     * Gets the header element with the back button and title, creating it on first use.
     *
     * @returns {HTMLElement} - returns the header element.
     * @private
     */
    private getHeaderEl(): HTMLElement {
        if (this.headerEl) { return this.headerEl; }

        this.headerEl = createElement('div', { className: CLS.MOVE_HEADER });

        const backBtnEl: HTMLElement = createElement('button');
        this.backBtnObj = new Button({
            cssClass: 'e-flat',
            iconCss: 'e-icons ' + CLS.MOVE_BACK,
            disabled: this.isAtRoot()
        });
        this.backBtnObj.appendTo(backBtnEl);
        this.backBtnObj.element.addEventListener('click', this.onBackClick.bind(this));
        this.headerEl.appendChild(backBtnEl);

        const titleSpan: HTMLElement = createElement('span', { className: CLS.MOVE_TITLE });
        this.titleTextNode = document.createTextNode(this.getHeaderText());
        titleSpan.appendChild(this.titleTextNode);
        this.headerEl.appendChild(titleSpan);

        return this.headerEl;
    }

    /**
     * Gets the footer button models for the folder-browsing view.
     *
     * @returns {Object[]} - returns the Move button model.
     * @private
     */
    private getDialogButtons(): any[] {
        return [
            {
                buttonModel: {
                    content: getLocaleText(this.parent, 'Button-Move'),
                    isPrimary: true,
                    disabled: this.computeMoveDisabled()
                },
                click: this.onMoveClick.bind(this)
            }
        ];
    }

    /**
     * Gets the dialog body with the tree holder and empty-folder message, creating it on first use.
     *
     * @returns {HTMLElement} - returns the dialog body element.
     * @private
     */
    private getDialogContent(): HTMLElement {
        if (this.contentEl) { return this.contentEl; }
        this.treeContainer = createElement('div', { id: this.parent.element.id + CLS.MOVE_TREE_ID });
        this.treeHolder = createElement('div', { className: CLS.MOVE_TREE });
        this.treeContainer.appendChild(this.treeHolder);

        this.emptyContainer = createElement('div', {
            className: 'e-empty',
            attrs: { style: 'display: none;' }
        });
        const contentSpan: HTMLElement = createElement('div', { className: 'e-empty-content' });
        contentSpan.textContent = getLocaleText(this.parent, 'Move-Folder-Empty');
        this.emptyContainer.appendChild(contentSpan);
        this.treeContainer.appendChild(this.emptyContainer);

        const body: HTMLElement = createElement('div', { className: CLS.MOVE_DIALOG_BODY });
        body.appendChild(this.treeContainer);
        this.contentEl = body;
        return body;
    }

    /**
     * Creates the dialog and the folder tree view and binds the tree double-click handler.
     *
     * @returns {void}
     * @private
     */
    private createMoveDialog(): void {
        if (!isNOU(this.dialogObj)) { return; }

        const options: DialogOptions = this.getDialogOptions();
        const dialogId: string = this.parent.element.id + CLS.MOVE_DIALOG_ID;

        this.dialogObj = new Dialog({
            beforeOpen: this.beforeDialogOpen.bind(this),
            beforeClose: this.beforeDialogClose.bind(this),
            open: options.open as any,
            close: options.close as any,
            header: options.header,
            content: options.content as any,
            buttons: options.buttons,
            showCloseIcon: true,
            closeOnEscape: true,
            isModal: true,
            allowDragging: true,
            animationSettings: { effect: 'None' },
            target: this.parent.popupTarget ? this.parent.popupTarget : '#' + this.parent.element.id,
            cssClass: getCssClass(this.parent, this.parent.isMobile ? CLS.MOB_POPUP : CLS.ROOT_POPUP),
            enableRtl: this.parent.enableRtl,
            enableHtmlSanitizer: this.parent.enableHtmlSanitizer,
            locale: this.parent.locale,
            width: '400px',
            height: '320px'
        });
        this.dialogObj.isStringTemplate = true;
        this.dialogObj.appendTo('#' + dialogId);

        this.treeObj = new BaseTreeView({
            fields: {
                dataSource: [],
                ...MoveDialog.TREE_FIELDS
            } as any,
            enableHtmlSanitizer: this.parent.enableHtmlSanitizer,
            enableRtl: this.parent.enableRtl,
            nodeExpanding: this.onNodeExpand.bind(this),
            nodeClicked: this.onNodeClick.bind(this)
        });
        this.treeObj.isStringTemplate = true;
        this.treeObj.appendTo(this.treeHolder);

        this.boundTreeDblClick = this.onTreeDblClick.bind(this);
        EventHandler.add(this.treeHolder, 'dblclick', this.boundTreeDblClick);

        this.updateHeader();
    }

    /**
     * Reads the current folder and shows its sub folders, or the empty-folder message.
     *
     * @returns {void}
     * @private
     */
    private loadTree(): void {
        this.readFolder(this.currentPath, (files: { [key: string]: Object }[]) => {
            this.showTreeOrEmpty(getDirectories(files));
            this.updateHeader();
        });
    }

    /**
     * Shows the given folders in the tree, or the empty-folder message when there are none.
     *
     * @param {Object[]} directories - specifies the folders to show.
     * @param {string} idPrefix - specifies the prefix used to build the tree node ids.
     * @returns {void}
     * @private
     */
    private showTreeOrEmpty(directories: Object[], idPrefix: string = 'move_'): void {
        if (directories.length === 0) {
            this.treeHolder.style.display = 'none';
            this.emptyContainer.style.display = '';
            return;
        }

        this.emptyContainer.style.display = 'none';
        this.treeHolder.style.display = '';

        this.bindTreeData(directories, idPrefix);
    }

    /**
     * Binds copies of the given folders to the tree view and registers each folder record by its dialog path.
     * Copies are bound because the records can be the File Manager's own data, whose _fm_id identifies
     * its navigation pane nodes.
     *
     * @param {Object[]} directories - specifies the folders to bind.
     * @param {string} idPrefix - specifies the prefix used to build the tree node ids.
     * @returns {void}
     * @private
     */
    private bindTreeData(directories: Object[], idPrefix: string): void {
        const treeData: { [key: string]: Object }[] = [];
        for (let i: number = 0; i < directories.length; i++) {
            const directory: { [key: string]: Object } = directories[i as number] as { [key: string]: Object };
            const node: { [key: string]: Object } = extend({}, directory) as { [key: string]: Object };
            setValue('_fm_icon', 'e-fe-folder', node);
            setValue('_fm_id', idPrefix + i, node);
            this.folderRecords.set(this.normalizePath(this.resolvePathFromNodeData(directory)), directory);
            treeData.push(node);
        }
        this.setTreeDataSource(treeData);
    }

    /**
     * Checks whether the File Manager uses an id-based Ajax provider, whose paths are built from folder ids.
     *
     * @returns {boolean} - returns true for an id-based Ajax provider.
     * @private
     */
    private isIdBasedAjax(): boolean {
        return this.parent.hasId && !isFileSystemData(this.parent);
    }

    /**
     * Registers the folders on the File Manager's current path, keyed the same way as the File Manager's path.
     *
     * @returns {void}
     * @private
     */
    private seedFolderRecords(): void {
        this.folderRecords.clear();
        const pathIds: string[] = this.parent.pathId || [];
        const key: string = this.parent.hasId ? 'id' : 'name';
        let path: string = '/';
        for (let i: number = 0; i < pathIds.length; i++) {
            const record: Object = getValue(pathIds[i as number], this.parent.feParent);
            if (isNOU(record)) { break; }
            if (i > 0) { path += getValue(key, record) + '/'; }
            this.folderRecords.set(path, record);
        }
    }

    /**
     * Gets the folder record for a dialog path.
     *
     * @param {string} path - specifies the dialog path of the folder.
     * @returns {Object} - returns the folder record, or null when it is not known.
     * @private
     */
    private getFolderRecord(path: string): any {
        if (isFileSystemData(this.parent)) {
            return this.findFolderByPath(path);
        }
        return this.folderRecords.get(this.normalizePath(path)) || null;
    }

    /**
     * Clears the tree view and hides both the tree and the empty-folder message.
     *
     * @returns {void}
     * @private
     */
    private clearTree(): void {
        this.setTreeDataSource([]);
        this.treeHolder.style.display = 'none';
        this.emptyContainer.style.display = 'none';
    }

    /**
     * Sets the tree view data source.
     *
     * @param {Object[]} dataSource - specifies the tree nodes to bind.
     * @returns {void}
     * @private
     */
    private setTreeDataSource(dataSource: Object[]): void {
        this.treeObj.fields = {
            dataSource: dataSource,
            ...MoveDialog.TREE_FIELDS
        } as any;
        this.treeObj.dataBind();
    }

    /**
     * Handles a tree node expand by navigating into that folder and selecting it as the destination.
     *
     * @param {NodeExpandEventArgs} args - specifies the node expanding event arguments.
     * @returns {void}
     * @private
     */
    private onNodeExpand(args: NodeExpandEventArgs): void {
        const nodeId: string = getValue('_fm_id', args.nodeData);
        const folderPath: string = this.normalizePath(this.getNodePath(args.node));
        this.navigateToFolder(folderPath, nodeId);
        this.selectedPath = folderPath;
        this.updateMoveButtonState();
    }

    /**
     * Handles a tree node click by selecting that folder as the destination.
     *
     * @param {Object} args - specifies the node clicked event arguments.
     * @param {MouseEvent} args.event - specifies the mouse event of the click.
     * @param {HTMLElement} args.node - specifies the clicked tree node element.
     * @returns {void}
     * @private
     */
    private onNodeClick(args: { event: MouseEvent, node: HTMLElement }): void {
        const dataArr: object[] = this.treeObj.getTreeData(args.node);
        const nodeData: any = (dataArr && dataArr.length > 0) ? dataArr[0] : null;
        let path: string = '';
        if (nodeData) {
            path = this.resolvePathFromNodeData(nodeData);
        } else {
            path = this.getNodePath(args.node);
        }
        if (!path) { return; }

        this.selectedPath = this.normalizePath(path);
        this.updateHeader();
    }

    /**
     * Handles a tree double-click by navigating into the folder that was double-clicked.
     *
     * @param {MouseEvent} e - specifies the double-click event.
     * @returns {void}
     * @private
     */
    private onTreeDblClick(e: MouseEvent): void {
        const target: HTMLElement = e.target as HTMLElement;
        const listItem: HTMLElement = target.closest('.e-list-item') as HTMLElement;
        if (!listItem) { return; }
        const nodeDataArr: object[] = this.treeObj.getTreeData(listItem);
        if (!nodeDataArr || nodeDataArr.length === 0) { return; }
        const nodeData: any = nodeDataArr[0];
        const path: string = this.resolvePathFromNodeData(nodeData);
        if (!path) { return; }
        const targetPath: string = this.normalizePath(path);
        this.navigateToFolder(targetPath, getValue('_fm_id', nodeData));
        this.selectedPath = targetPath;
        this.updateMoveButtonState();
    }

    /**
     * Navigates the dialog into a folder and shows its sub folders.
     *
     * @param {string} path - specifies the dialog path of the folder.
     * @param {string} nodeId - specifies the tree node id of the folder, used to prefix its child node ids.
     * @returns {void}
     * @private
     */
    private navigateToFolder(path: string, nodeId: string): void {
        const normalizedPath: string = this.normalizePath(path);
        this.currentPath = normalizedPath;
        this.selectedPath = '';
        this.clearTree();
        this.updateHeader();

        this.readFolder(normalizedPath, (files: { [key: string]: Object }[]) => {
            this.showTreeOrEmpty(getDirectories(files), nodeId ? (nodeId + '_') : 'move_');
            this.updateMoveButtonState();
        });
    }

    /**
     * Updates the header title, title tooltip, back button and Move button for the current folder.
     *
     * @returns {void}
     * @private
     */
    private updateHeader(): void {
        if (!this.dialogObj || !this.dialogObj.element) { return; }
        if (this.titleTextNode) {
            this.titleTextNode.nodeValue = this.getHeaderText();
        }
        this.updateTitleTooltip();
        this.syncBackButton();
        this.updateMoveButtonState();
    }

    /**
     * Shows the name of the folder in the header title as its tooltip, only when the header title is truncated.
     *
     * @returns {void}
     * @private
     */
    private updateTitleTooltip(): void {
        const titleEl: HTMLElement = this.titleTextNode ? this.titleTextNode.parentElement : null;
        if (!titleEl) { return; }
        if (titleEl.scrollWidth > titleEl.clientWidth) {
            titleEl.setAttribute('title', this.getHeaderFolderName());
        } else {
            titleEl.removeAttribute('title');
        }
    }

    /**
     * Disables the back button at the root folder and enables it elsewhere.
     *
     * @returns {void}
     * @private
     */
    private syncBackButton(): void {
        if (!isNOU(this.backBtnObj)) {
            this.backBtnObj.disabled = this.isAtRoot();
        }
    }

    /**
     * Enables or disables the Move button for the selected destination.
     *
     * @returns {void}
     * @private
     */
    private updateMoveButtonState(): void {
        if (!this.dialogObj || !this.dialogObj.element) { return; }
        const footerContent: HTMLElement = this.dialogObj.element.querySelector('.e-footer-content') as HTMLElement;
        if (!footerContent) { return; }
        const moveBtn: HTMLButtonElement = footerContent.querySelector('.e-primary') as HTMLButtonElement;
        if (moveBtn) {
            moveBtn.disabled = this.computeMoveDisabled();
        }
    }

    /**
     * Checks whether the Move button should be disabled.
     *
     * @returns {boolean} - returns true when nothing is selected, no destination is chosen, or the destination is forbidden.
     * @private
     */
    private computeMoveDisabled(): boolean {
        const itemCount: number = (this.parent.selectedItems || []).length;
        if (itemCount === 0) { return true; }
        if (!this.selectedPath) { return true; }
        return this.isForbiddenDestination(this.selectedPath);
    }

    /**
     * Checks whether a destination is the moved item itself, one of its sub folders, or its current parent folder.
     *
     * @param {string} destinationPath - specifies the dialog path of the destination.
     * @returns {boolean} - returns true when the items cannot be moved to the destination.
     * @private
     */
    private isForbiddenDestination(destinationPath: string): boolean {
        if (!destinationPath) { return false; }
        const sources: { id: string, name: string, parentPath: string, fullPath: string, isFolder: boolean }[] =
            this.sourceAddresses || [];
        for (let i: number = 0; i < sources.length; i++) {
            const src: { id: string, name: string, parentPath: string, fullPath: string, isFolder: boolean } = sources[i as number];
            if (!src) { continue; }
            if (destinationPath === src.fullPath) { return true; }
            if (src.isFolder && src.fullPath !== '/' && destinationPath.indexOf(src.fullPath) === 0) { return true; }
            if (destinationPath === src.parentPath) { return true; }
        }
        return false;
    }

    /**
     * Resolves the dialog paths of the selected items and of their parent folders.
     *
     * @returns {Object[]} - returns the id, name, parent path, full path and folder flag of each selected item.
     * @private
     */
    private resolveSourceAddresses(): { id: string, name: string, parentPath: string, fullPath: string, isFolder: boolean }[] {
        return this.getSelectedRecords().map((rec: any) => {
            if (this.isIdBasedAjax() && !isNOU(rec.filterId) && !isNOU(rec.id)) {
                const itemPath: string = this.resolvePathFromNodeData(rec);
                return { id: rec.id, name: rec.name, parentPath: this.getParentPath(itemPath), fullPath: itemPath, isFolder: !rec.isFile };
            }
            const name: string = typeof rec.name === 'string' ? rec.name : '';
            const rawFilterPath: string = typeof rec.filterPath === 'string' ? rec.filterPath : (this.parent.path || '/');
            const normalizedFilterPath: string = this.normalizePath(rawFilterPath);
            const parentPath: string = normalizedFilterPath.endsWith('/') ? normalizedFilterPath : (normalizedFilterPath + '/');
            const fullPath: string = name ? (parentPath + name + '/') : parentPath;
            return { id: rec.id, name: name, parentPath: parentPath, fullPath: fullPath, isFolder: !rec.isFile };
        });
    }

    /**
     * Finds an item record by a selected key, matching the File Manager's unique key (id or name) first
     * so that a name never shadows another item's id.
     *
     * @param {string} id - specifies the selected item key.
     * @returns {Object} - returns the item record, or null when it is not found.
     * @private
     */
    private findItemData(id: string): any {
        if (!id) { return null; }
        const targetId: string = String(id);
        const keys: string[] = this.parent.hasId ? ['id', '_id', 'name'] : ['name', 'id', '_id'];
        const sources: Object[][] = [this.parent.itemData, this.parent.actionRecords, this.parent.fileSystemData];
        for (let k: number = 0; k < keys.length; k++) {
            for (let s: number = 0; s < sources.length; s++) {
                const record: any = this.findRecordByKey(sources[s as number], keys[k as number], targetId);
                if (record) { return record; }
            }
        }
        return null;
    }

    /**
     * Finds the first record whose given field equals the given value.
     *
     * @param {Object[]} records - specifies the records to search.
     * @param {string} key - specifies the field to compare.
     * @param {string} value - specifies the value to match.
     * @returns {Object} - returns the matching record, or null when none matches.
     * @private
     */
    private findRecordByKey(records: Object[], key: string, value: string): any {
        const list: any[] = records || [];
        for (let i: number = 0; i < list.length; i++) {
            const record: any = list[i as number];
            if (record && !isNOU(getValue(key, record)) && String(getValue(key, record)) === value) {
                return record;
            }
        }
        return null;
    }

    /**
     * Converts back slashes in a path to forward slashes.
     *
     * @param {string} path - specifies the path to normalize.
     * @returns {string} - returns the normalized path, or '/' when the path is empty.
     * @private
     */
    private normalizePath(path: string): string {
        return path ? path.replace(/\\/g, '/') : '/';
    }

    /**
     * Resolves the dialog path of a folder record. Id-based Ajax providers use folder ids (for example '/6171/6180/'),
     * as the File Manager's path does; other providers use folder names.
     *
     * @param {Object} nodeData - specifies the folder record.
     * @param {string} fallbackPath - specifies the parent path to use when the record has no filter path.
     * @returns {string} - returns the dialog path, or an empty string when there is no record.
     * @private
     */
    private resolvePathFromNodeData(nodeData: any, fallbackPath?: string): string {
        if (!nodeData) { return ''; }
        if (this.isIdBasedAjax() && !isNOU(nodeData.filterId) && !isNOU(nodeData.id)) {
            const parentPath: string = getTargetPath(this.parent, nodeData);
            return (parentPath.endsWith('/') ? parentPath : (parentPath + '/')) + nodeData.id + '/';
        }
        const filterPath: string = this.normalizePath(typeof nodeData.filterPath === 'string' ? nodeData.filterPath : (fallbackPath || this.currentPath));
        const nodeName: string = (typeof nodeData.name === 'string') ? nodeData.name : '';
        if (nodeName === '') { return filterPath; }
        const prefix: string = filterPath.endsWith('/') ? filterPath : (filterPath + '/');
        return prefix + nodeName + '/';
    }

    /**
     * Checks whether the dialog is showing the root folder.
     *
     * @returns {boolean} - returns true at the root folder.
     * @private
     */
    private isAtRoot(): boolean {
        const trimmedPath: string = this.normalizePath(this.currentPath || '/').replace(/\/+$/, '');
        return trimmedPath === '' || trimmedPath === '/';
    }

    /**
     * Gets the parent folder path of a dialog path.
     *
     * @param {string} path - specifies the dialog path.
     * @returns {string} - returns the parent folder path, or '/' for a top-level folder.
     * @private
     */
    private getParentPath(path: string): string {
        const trimmedPath: string = this.normalizePath(path).replace(/\/+$/, '');
        const lastSlashIndex: number = trimmedPath.lastIndexOf('/');
        if (lastSlashIndex <= 0) { return '/'; }
        return trimmedPath.substring(0, lastSlashIndex + 1);
    }

    /**
     * Gets the display name of the folder at a dialog path.
     *
     * @param {string} path - specifies the dialog path of the folder.
     * @param {Function} getRootName - specifies the function that returns the name to show for the root folder.
     * @returns {string} - returns the folder name, falling back to the last path segment when the folder is not known.
     * @private
     */
    private getFolderName(path: string, getRootName: () => string): string {
        const trimmedPath: string = (path || '/').replace(/\/+$/, '');
        if (trimmedPath === '' || trimmedPath === '/') { return getRootName(); }
        const folderRecord: any = this.getFolderRecord(path);
        if (folderRecord && typeof folderRecord.name === 'string' && folderRecord.name !== '') {
            return folderRecord.name;
        }
        return trimmedPath.substring(trimmedPath.lastIndexOf('/') + 1);
    }

    /**
     * Gets the display name of the folder the dialog is showing.
     *
     * @returns {string} - returns the folder name, or '...' at the root folder.
     * @private
     */
    private getCurrentFolderName(): string {
        return this.getFolderName(this.currentPath, () => '...');
    }

    /**
     * Gets the folder name shown in the header: the selected destination, or the current folder when none is selected.
     *
     * @returns {string} - returns the folder name, or '...' at the root folder.
     * @private
     */
    private getHeaderFolderName(): string {
        return this.selectedPath ? this.getFolderName(this.selectedPath, () => '...') : this.getCurrentFolderName();
    }

    /**
     * Gets the header title with the number of selected items and the destination folder name.
     *
     * @returns {string} - returns the header title.
     * @private
     */
    private getHeaderText(): string {
        const itemCount: number = (this.parent.selectedItems || []).length;
        const folderName: string = this.getHeaderFolderName();
        return getLocaleText(this.parent, 'Header-Move')
            .replace('{0}', itemCount.toString())
            .replace('{1}', folderName);
    }

    /**
     * Handles the back button by navigating to the parent folder and selecting it as the destination.
     *
     * @returns {void}
     * @private
     */
    private onBackClick(): void {
        if (this.isAtRoot()) { return; }
        const parentPath: string = this.getParentPath(this.currentPath);
        if (parentPath === this.currentPath) { return; }

        this.currentPath = parentPath;
        this.selectedPath = parentPath;
        this.clearTree();
        this.updateHeader();
        this.loadTree();
    }

    /**
     * Handles the Move button by moving the selected items to the selected destination. For flat data,
     * any error left by a previous failed attempt is cleared first so that a retry is evaluated afresh.
     *
     * @returns {void}
     * @private
     */
    private onMoveClick(): void {
        if (this.computeMoveDisabled()) { return; }
        if (this.boundSuccessHandler) { return; }

        const selectedRecords: any[] = this.getSelectedRecords();
        for (const record of selectedRecords) {
            const isSubFolder: boolean = validateSubFolder(this.parent, [record], this.selectedPath, this.parent.path);
            if (isSubFolder) { return; }
        }
        this.parent.actionRecords = selectedRecords.slice();
        this.parent.notify(events.pasteInit, {});

        this.parent.isDuplicateHandlingByMove = true;
        this.pendingSourceRecords = selectedRecords.slice();
        this.boundSuccessHandler = this.onPasteComplete;
        this.parent.on(events.cutEnd, this.boundSuccessHandler, this);
        this.parent.on(events.actionFailure, this.onMoveFailure, this);

        const destFolder: any = this.getFolderRecord(this.selectedPath);
        const sourceItemData: Object[] = this.parent.itemData;
        if (destFolder) {
            this.parent.itemData = [destFolder];
        }

        const isFlatData: boolean = isFileSystemData(this.parent);
        const responseData: any = this.parent.responseData;
        if (isFlatData && responseData) {
            responseData.error = null;
        }

        try {
            paste(this.parent, this.parent.path, this.parent.selectedItems, this.selectedPath, 'move', [], selectedRecords);
            if (isFlatData) {
                this.handleFlatDataPasteResponse();
            }
        } finally {
            this.parent.itemData = sourceItemData;
        }
    }

    /**
     * Handles the flat data move response: shows the duplicate-name options when items already exist,
     * or resets the pending move when the move did not complete (for example, cancelled in beforeMove).
     *
     * @returns {void}
     * @private
     */
    private handleFlatDataPasteResponse(): void {
        const responseData: any = this.parent.responseData;
        if (!responseData || !responseData.error || !responseData.error.fileExists) {
            if (this.boundSuccessHandler === this.onPasteComplete) {
                this.resetPendingMove();
            }
            return;
        }
        this.detachMoveHandlers();
        this.parent.isPasteError = true;
        this.parent.replaceItems = responseData.error.fileExists;
        this.showDuplicates(responseData.error.fileExists);
    }

    /**
     * Handles the completion of a move: shows the duplicate-name options, or refreshes the destination and closes the dialog.
     *
     * @returns {void}
     * @private
     */
    private onPasteComplete(): void {
        if (!this.parent.isDuplicateHandlingByMove) { return; }

        this.detachMoveHandlers();

        if (this.parent.isPasteError) {
            this.showDuplicates(this.parent.replaceItems || []);
        } else {
            this.parent.isDuplicateHandlingByMove = false;
            const destPath: string = this.selectedPath || this.parent.path;
            this.refreshDestinationAfterPaste(destPath);
            this.close();
        }
    }

    /**
     * Handles a rejected move (for example, access denied) by resetting the pending move so that the
     * dialog stays usable and the move can be retried.
     *
     * @returns {void}
     * @private
     */
    private onMoveFailure(): void {
        if (this.boundSuccessHandler !== this.onPasteComplete) { return; }
        this.resetPendingMove();
    }

    /**
     * Clears the pending move state and unbinds its event handlers.
     *
     * @returns {void}
     * @private
     */
    private resetPendingMove(): void {
        this.detachMoveHandlers();
        this.parent.isDuplicateHandlingByMove = false;
        this.pendingSourceRecords = [];
    }

    /**
     * Unbinds the move completion and failure handlers. The completion handler is unbound only when one is
     * bound, because calling off() without a handler removes every cut-end listener.
     *
     * @returns {void}
     * @private
     */
    private detachMoveHandlers(): void {
        if (this.boundSuccessHandler) {
            this.parent.off(events.cutEnd, this.boundSuccessHandler);
        }
        this.parent.off(events.actionFailure, this.onMoveFailure);
        this.boundSuccessHandler = null;
    }

    /**
     * Shows the duplicate-name options for the given items.
     *
     * @param {string[]} replaceItems - specifies the names of the items that already exist in the destination.
     * @returns {void}
     * @private
     */
    private showDuplicates(replaceItems: string[]): void {
        this.duplicateState = {
            files: replaceItems.slice(),
            choices: new Map<number, string>()
        };
        this.showDuplicateOptions();
    }

    /**
     * Refreshes the destination folder after a move. For Ajax providers, the destination is read from the server.
     * For flat data, the cached children are refreshed under the folder's own navigation node id, which is never
     * overwritten, and the views are notified.
     *
     * @param {string} destPath - specifies the dialog path of the destination folder.
     * @returns {void}
     * @private
     */
    private refreshDestinationAfterPaste(destPath: string): void {
        if (!isFileSystemData(this.parent)) {
            read(this.parent, events.pasteEnd, destPath);
            return;
        }
        const destFolder: any = this.findFolderByPath(destPath);
        if (!destFolder) { return; }
        const destChildren: any[] = (this.parent.fileSystemData || [])
            .filter((item: any) => String(item.parentId) === String(destFolder.id));
        const nodeId: string = getValue('_fm_id', destFolder);
        if (!isNOU(nodeId)) {
            setValue(nodeId, destFolder, this.parent.feParent);
            setValue(nodeId, destChildren, this.parent.feFiles);
        }
        const fakeResult: any = { cwd: destFolder, files: destChildren, details: null, error: null };
        this.parent.notify(events.pasteEnd, fakeResult);
        this.parent.notify(events.selectionChanged, {});
        this.parent.trigger('success', { action: 'read', result: fakeResult });
    }

    /**
     * Finds the flat data folder at a path by walking it one level at a time from the root, so that folders
     * with the same name in different parents resolve correctly. Paths that start with the root folder itself
     * (for example 'Files/Music/') are also resolved.
     *
     * @param {string} path - specifies the folder path.
     * @returns {Object} - returns the folder record, or null when it is not found.
     * @private
     */
    private findFolderByPath(path: string): any {
        const normalized: string = path ? path.replace(/\\/g, '/').replace(/^\/+|\/+$/g, '') : '';
        const data: any[] = this.parent.fileSystemData || [];
        const root: any = this.getRootFolder(data);
        if (!normalized || !root) { return normalized ? null : root; }

        const segments: string[] = normalized.split('/');
        const folder: any = this.walkFolders(data, root, segments);
        if (folder || (segments[0] !== String(root.id) && segments[0] !== String(root.name))) {
            return folder;
        }
        return this.walkFolders(data, root, segments.slice(1));
    }

    /**
     * Gets the flat data root folder, using the root the File Manager resolved when it loaded the data
     * rather than assuming a parentId value. When no root has been loaded, the first folder without a
     * parentId is used.
     *
     * @param {Object[]} data - specifies the flat data records.
     * @returns {Object} - returns the root folder record, or null when none can be resolved.
     * @private
     */
    private getRootFolder(data: any[]): any {
        const pathIds: string[] = this.parent.pathId || [];
        const loadedRoot: any = pathIds.length > 0 ? getValue(pathIds[0], this.parent.feParent) : null;
        if (loadedRoot) {
            if (data.indexOf(loadedRoot) !== -1) { return loadedRoot; }
            if (!isNOU(loadedRoot.id)) {
                const sameId: any = this.findRecordByKey(data.filter((item: any) => item && !item.isFile), 'id', String(loadedRoot.id));
                if (sameId) { return sameId; }
            }
        }
        return data.filter((item: any) => item && !item.isFile && isNOU(item.parentId))[0] || null;
    }

    /**
     * Walks down the folder hierarchy from a root, matching each path segment against a child folder's id first, then its name.
     *
     * @param {Object[]} data - specifies the flat data records.
     * @param {Object} root - specifies the folder to start from.
     * @param {string[]} segments - specifies the path segments to follow.
     * @returns {Object} - returns the folder at the end of the path, or null when a segment does not match.
     * @private
     */
    private walkFolders(data: any[], root: any, segments: string[]): any {
        let current: any = root;
        for (let i: number = 0; i < segments.length && current; i++) {
            const children: any[] = data.filter((item: any) => item && !item.isFile && String(item.parentId) === String(current.id));
            current = this.findRecordByKey(children, 'id', segments[i as number]) ||
                this.findRecordByKey(children, 'name', segments[i as number]);
        }
        return current;
    }

    /**
     * Replaces the folder-browsing view with the duplicate-name options. Replacing the header also removes
     * the back button, which does not apply to this view.
     *
     * @returns {void}
     * @private
     */
    private showDuplicateOptions(): void {
        if (!this.duplicateState || !this.dialogObj || !this.dialogObj.element) { return; }

        if (this.treeContainer) { this.treeContainer.style.display = 'none'; }

        this.dialogObj.header = this.createDuplicateHeader() as any;
        this.dialogObj.buttons = [
            {
                buttonModel: { content: getLocaleText(this.parent, 'Cancel'), cssClass: 'e-flat' },
                click: () => { this.onCancelDuplicate(); }
            }
        ];
        this.dialogObj.dataBind();

        const contentArea: HTMLElement = this.dialogObj.element.querySelector('.e-dlg-content') as HTMLElement;
        if (contentArea) {
            contentArea.innerHTML = '';
            contentArea.appendChild(this.createDuplicateContent());
        }
    }

    /**
     * Creates the header of the duplicate-name view.
     *
     * @returns {HTMLElement} - returns the header element.
     * @private
     */
    private createDuplicateHeader(): HTMLElement {
        const header: HTMLElement = createElement('div', { className: CLS.MOVE_DUP_HEADER });

        const headerContent: HTMLElement = createElement('div', { className: CLS.MOVE_DUP_HEADER_CONTENT });

        const title: HTMLElement = createElement('div', { className: CLS.MOVE_DUP_TITLE });
        title.textContent = getLocaleText(this.parent, 'Header-Duplicate');
        headerContent.appendChild(title);

        header.appendChild(headerContent);

        return header;
    }

    /**
     * Gets the subtitle lines of the duplicate-name view for one or more existing items.
     *
     * @returns {string[]} - returns the summary line and the detail line.
     * @private
     */
    private getDuplicateSubtitleLines(): string[] {
        const files: string[] = this.duplicateState.files;
        const sourceFolder: string = this.getSourceFolderName();
        const destFolder: string = this.getSelectedFolderName();
        if (files.length === 1) {
            const fileName: string = this.getDuplicateFileName(files[0]);
            return [
                getLocaleText(this.parent, 'Content-Duplicate-Single')
                    .replace('{0}', sourceFolder)
                    .replace('{1}', destFolder),
                getLocaleText(this.parent, 'Content-Duplicate-Single-Detail')
                    .replace('{0}', fileName)
            ];
        }
        return [
            getLocaleText(this.parent, 'Content-Duplicate-Multiple')
                .replace('{0}', files.length.toString())
                .replace('{1}', sourceFolder)
                .replace('{2}', destFolder),
            getLocaleText(this.parent, 'Content-Duplicate-Multiple-Detail')
                .replace('{0}', files.length.toString())
        ];
    }

    /**
     * Gets the display name of the folder the items are moved from.
     *
     * @returns {string} - returns the source folder name.
     * @private
     */
    private getSourceFolderName(): string {
        return this.getFolderName(this.parent.path, () => this.getRootFolderName());
    }

    /**
     * Gets the display name of the destination folder.
     *
     * @returns {string} - returns the destination folder name.
     * @private
     */
    private getSelectedFolderName(): string {
        return this.getFolderName(this.selectedPath || this.currentPath, () => this.getRootFolderName());
    }

    /**
     * Gets the display name of the root folder.
     *
     * @returns {string} - returns the root alias name when set, otherwise the loaded root folder name.
     * @private
     */
    private getRootFolderName(): string {
        if (this.parent.rootAliasName) {
            return this.parent.rootAliasName;
        }
        const rootData: Object = getValue(this.parent.pathId[0], this.parent.feParent);
        return rootData ? getValue('name', rootData) : '';
    }

    /**
     * Creates the content of the duplicate-name view: the subtitle lines and the "Move and rename" and "Skip" actions.
     *
     * @returns {HTMLElement} - returns the content element.
     * @private
     */
    private createDuplicateContent(): HTMLElement {
        const content: HTMLElement = createElement('div', { className: CLS.MOVE_DUP_CONTENT });

        const lines: string[] = this.getDuplicateSubtitleLines();
        for (let i: number = 0; i < lines.length; i++) {
            const className: string = i === 0 ? CLS.MOVE_DUP_SUBTITLE : CLS.MOVE_DUP_SUBTITLE_DETAIL;
            const subtitle: HTMLElement = createElement('div', { className: className });
            subtitle.textContent = lines[i as number];
            content.appendChild(subtitle);
        }

        const dividerTop: HTMLElement = createElement('hr', { className: CLS.MOVE_DUP_DIVIDER });
        content.appendChild(dividerTop);

        const actionList: HTMLElement = createElement('ul', { className: CLS.MOVE_DUP_ACTION_LIST });

        const renameLi: HTMLElement = createElement('li', { className: CLS.MOVE_DUP_ACTION_RENAME });
        renameLi.addEventListener('click', () => { this.onGlobalAction('rename'); });
        const renameBtn: Button = new Button({ content: getLocaleText(this.parent, 'Button-MoveAndRename'), cssClass: 'e-flat' });
        renameBtn.appendTo(renameLi);
        this.dupButtons.push(renameBtn);
        actionList.appendChild(renameLi);

        const dividerMid: HTMLElement = createElement('hr', { className: CLS.MOVE_DUP_DIVIDER });
        actionList.appendChild(dividerMid);

        const skipLi: HTMLElement = createElement('li', { className: CLS.MOVE_DUP_ACTION_SKIP });
        skipLi.addEventListener('click', () => { this.onGlobalAction('skip'); });
        const skipBtn: Button = new Button({ content: getLocaleText(this.parent, 'Button-Skip'), cssClass: 'e-flat' });
        skipBtn.appendTo(skipLi);
        this.dupButtons.push(skipBtn);
        actionList.appendChild(skipLi);

        const dividerBottom: HTMLElement = createElement('hr', { className: CLS.MOVE_DUP_DIVIDER });
        actionList.appendChild(dividerBottom);

        content.appendChild(actionList);
        return content;
    }

    /**
     * Applies one action to every existing item.
     *
     * @param {string} action - specifies the action, 'rename' or 'skip'.
     * @returns {void}
     * @private
     */
    private onGlobalAction(action: string): void {
        if (!this.duplicateState) { return; }

        for (let i: number = 0; i < this.duplicateState.files.length; i++) {
            this.duplicateState.choices.set(i, action);
        }

        this.applyDuplicateChoices();
    }

    /**
     * Handles the Cancel button of the duplicate-name view by clearing its state and closing the dialog.
     *
     * @returns {void}
     * @private
     */
    private onCancelDuplicate(): void {
        this.cleanupDuplicateState();
        this.close();
    }

    /**
     * Moves the existing items the user chose to rename. Items whose record cannot be resolved are skipped
     * rather than sent with a guessed record, and the dialog closes when nothing is left to move.
     *
     * @returns {void}
     * @private
     */
    private applyDuplicateChoices(): void {
        if (!this.duplicateState) { return; }

        const duplicateItems: string[] = [];
        const duplicateRecords: Object[] = [];
        const pendingRecords: any[] = this.pendingSourceRecords.slice();

        this.duplicateState.choices.forEach((choice: string, index: number) => {
            if (choice === 'skip') { return; }
            // eslint-disable-next-line security/detect-object-injection
            const fileName: string = this.duplicateState.files[index];
            const sourceIndex: number = pendingRecords.findIndex((item: any) =>
                item && getValue('name', item) === fileName);
            const record: Object = sourceIndex !== -1 ? pendingRecords.splice(sourceIndex, 1)[0] : this.getDuplicateRecord(fileName);
            if (!record) { return; }
            duplicateItems.push(fileName);
            duplicateRecords.push(record);
        });

        this.pendingSourceRecords = [];
        this.duplicateState = null;

        if (duplicateItems.length === 0) {
            this.parent.isDuplicateHandlingByMove = false;
            this.close();
            return;
        }

        const targetPath: string = this.selectedPath;
        const destFolder: any = this.getFolderRecord(targetPath);
        const sourceItemData: Object[] = this.parent.itemData;
        if (destFolder) {
            this.parent.itemData = [destFolder];
        }

        this.boundSuccessHandler = this.onFinalPasteComplete;
        this.parent.on(events.cutEnd, this.boundSuccessHandler, this);

        this.parent.duplicateItems = duplicateItems;
        this.parent.duplicateRecords = duplicateRecords;
        try {
            paste(this.parent, this.parent.path, duplicateItems, targetPath, 'move', duplicateItems.slice(), duplicateRecords);
        } finally {
            this.parent.itemData = sourceItemData;
        }
    }

    /**
     * Handles the completion of the duplicate-name move by refreshing the destination and closing the dialog.
     *
     * @returns {void}
     * @private
     */
    private onFinalPasteComplete(): void {
        this.detachMoveHandlers();
        this.parent.isDuplicateHandlingByMove = false;
        if (isFileSystemData(this.parent)) {
            const destPath: string = this.selectedPath || this.parent.path;
            this.refreshDestinationAfterPaste(destPath);
        }
        this.close();
    }

    /**
     * Clears the duplicate-name state, its buttons and the pending move.
     *
     * @returns {void}
     * @private
     */
    private cleanupDuplicateState(): void {
        this.detachMoveHandlers();
        this.destroyDupButtons();
        this.parent.isDuplicateHandlingByMove = false;
        this.pendingSourceRecords = [];
        this.duplicateState = null;
    }

    /**
     * Destroys the buttons of the duplicate-name view.
     *
     * @returns {void}
     * @private
     */
    private destroyDupButtons(): void {
        for (let i: number = 0; i < this.dupButtons.length; i++) {
            if (this.dupButtons[i as number]) {
                (this.dupButtons[i as number] as any).destroy();
            }
        }
        this.dupButtons = [];
    }

    /**
     * Gets the file name from an existing-item path.
     *
     * @param {string} filePath - specifies the item name or path.
     * @returns {string} - returns the last path segment, or the given value when it has none.
     * @private
     */
    private getDuplicateFileName(filePath: string): string {
        if (!filePath) { return ''; }
        const parts: string[] = filePath.replace(/\\/g, '/').split('/');
        return parts[parts.length - 1] || filePath;
    }

    /**
     * Gets the record of an existing item from the items being moved or, for flat data, from the source folder.
     * A same-named item in another folder is a different item, and an invented record could make the server
     * act on the wrong item, so null is returned instead.
     *
     * @param {string} fileName - specifies the item name.
     * @returns {Object} - returns the item record, or null when it cannot be resolved.
     * @private
     */
    private getDuplicateRecord(fileName: string): Object {
        const selected: any = this.findRecordByKey(this.parent.actionRecords, 'name', fileName);
        if (selected) { return selected; }
        if (isFileSystemData(this.parent)) {
            const sourceFolder: any = this.findFolderByPath(this.parent.path);
            const siblings: any[] = sourceFolder ? (this.parent.fileSystemData || []).filter((item: any) =>
                item && String(item.parentId) === String(sourceFolder.id)) : [];
            return this.findRecordByKey(siblings, 'name', fileName);
        }
        return null;
    }

    /**
     * Gets the records of the selected items, without duplicates.
     *
     * @returns {Object[]} - returns the selected item records.
     * @private
     */
    private getSelectedRecords(): any[] {
        const selectedIds: string[] = this.parent.selectedItems || [];
        const records: any[] = [];
        const seen: { [key: string]: boolean } = {};
        for (let i: number = 0; i < selectedIds.length; i++) {
            const record: any = this.findItemData(selectedIds[i as number]);
            if (!record) { continue; }
            const dedupKey: string = String(record.id) + ':' + String(record.name);
            // eslint-disable-next-line security/detect-object-injection
            if (seen[dedupKey]) { continue; }
            // eslint-disable-next-line security/detect-object-injection
            seen[dedupKey] = true;
            records.push(record);
        }
        return records;
    }

    /**
     * Reads the items of a folder from the cache, the flat data or the server. For id-based Ajax providers,
     * the folder record is sent so that the server can resolve the folder by its id.
     *
     * @param {string} path - specifies the dialog path of the folder.
     * @param {Function} callback - specifies the function called with the folder items.
     * @returns {void}
     * @private
     */
    private readFolder(path: string, callback: (files: { [key: string]: Object }[]) => void): void {
        const cachedFiles: Object[] = this.treeCache.get(path);
        if (cachedFiles) {
            setTimeout(() => callback(cachedFiles as { [key: string]: Object }[]), 0);
            return;
        }

        if (isFileSystemData(this.parent)) {
            const files: Object[] = this.readFromFileSystemData(path);
            this.treeCache.set(path, files);
            setTimeout(() => callback(files as { [key: string]: Object }[]), 0);
            return;
        }

        showSpinner(this.treeContainer);
        const folderRecord: Object = this.isIdBasedAjax() ? this.folderRecords.get(path) : null;
        const requestData: Object = {
            action: 'read', path: path, showHiddenItems: this.parent.showHiddenItems, data: folderRecord ? [folderRecord] : []
        };
        const ajaxSettings: Object = {
            url: this.parent.ajaxSettings.url,
            type: 'POST',
            mode: true,
            dataType: 'json',
            contentType: 'application/json',
            data: JSON.stringify(requestData)
        };
        const ajax: Ajax = new Ajax(ajaxSettings as any);
        ajax.onSuccess = (result: ReadArgs) => {
            hideSpinner(this.treeContainer);
            if (!isNOU(result) && !isNOU(result.files)) {
                this.treeCache.set(path, result.files);
                callback(result.files);
            }
        };
        ajax.onFailure = () => { hideSpinner(this.treeContainer); };
        ajax.send();
    }

    /**
     * Reads the sub folders of a flat data folder.
     *
     * @param {string} path - specifies the folder path.
     * @returns {Object[]} - returns the sub folders, or an empty array when the folder cannot be resolved.
     * @private
     */
    private readFromFileSystemData(path: string): Object[] {
        const data: any[] = this.parent.fileSystemData;
        if (!data || data.length === 0) { return []; }
        const folderRecord: any = this.findFolderByPath(path);
        return folderRecord ? this.getChildFolders(data, folderRecord.id) : [];
    }

    /**
     * Gets copies of the child folders of a flat data folder with hasChild computed, leaving the File Manager's
     * own records untouched.
     *
     * @param {Object[]} data - specifies the flat data records.
     * @param {Object} parentId - specifies the id of the parent folder.
     * @returns {Object[]} - returns the child folder copies.
     * @private
     */
    private getChildFolders(data: any[], parentId: Object): Object[] {
        return data.filter((item: any) => item && !item.isFile && String(item.parentId) === String(parentId))
            .map((item: any) => extend({}, item, {
                hasChild: data.some((child: any) => child && !child.isFile && String(child.parentId) === String(item.id))
            }));
    }

    /**
     * Gets the dialog path of a tree node.
     *
     * @param {Element} node - specifies the tree node element.
     * @returns {string} - returns the folder path, or the current path when the node has no data.
     * @private
     */
    private getNodePath(node: Element): string {
        const data: object[] = this.treeObj.getTreeData(node);
        if (data.length === 0) { return this.currentPath; }
        const nodeData: any = data[0];
        return this.resolvePathFromNodeData(nodeData);
    }

    /**
     * Triggers the File Manager's beforePopupOpen event for the Move dialog and cancels the opening when the event is cancelled.
     *
     * @param {BeforeOpenEventArgs} args - specifies the dialog before open event arguments.
     * @returns {void}
     * @private
     */
    private beforeDialogOpen(args: BeforeOpenEventArgs): void {
        const eventArgs: BeforePopupOpenCloseEventArgs = {
            cancel: false,
            popupName: 'Move',
            popupModule: this.dialogObj,
            currentPath: this.currentPath
        };
        this.parent.trigger('beforePopupOpen', eventArgs, (popupArgs: BeforePopupOpenCloseEventArgs) => {
            args.cancel = popupArgs.cancel;
        });
    }

    /**
     * Triggers the File Manager's beforePopupClose event for the Move dialog and cancels the closing when the event is cancelled.
     *
     * @param {BeforeCloseEventArgs} args - specifies the dialog before close event arguments.
     * @returns {void}
     * @private
     */
    private beforeDialogClose(args: BeforeCloseEventArgs): void {
        const eventArgs: BeforePopupOpenCloseEventArgs = {
            cancel: false,
            popupName: 'Move',
            popupModule: this.dialogObj,
            currentPath: this.currentPath
        };
        this.parent.trigger('beforePopupClose', eventArgs, (popupArgs: BeforePopupOpenCloseEventArgs) => {
            args.cancel = popupArgs.cancel;
        });
    }

    /**
     * Handles the dialog open by attaching the tree and spinner, updating the header and triggering popupOpen.
     *
     * @returns {void}
     * @private
     */
    private onDialogOpen(): void {
        if (!this.dialogObj || !this.dialogObj.element) { return; }
        const contentEl: HTMLElement = this.dialogObj.element.querySelector('.e-dlg-content') as HTMLElement;
        if (contentEl && this.treeContainer && !contentEl.contains(this.treeContainer)) {
            contentEl.appendChild(this.treeContainer);
        }
        if (!this.treeContainer.querySelector('.e-spinner-pane')) {
            createSpinner({ target: this.treeContainer }, createElement);
        }
        const dialogHeader: HTMLElement = this.dialogObj.element.querySelector('.e-dlg-header') as HTMLElement;
        if (dialogHeader) { dialogHeader.removeAttribute('aria-hidden'); }
        this.dialogObj.element.removeAttribute('aria-describedby');
        this.updateHeader();
        const eventArgs: PopupOpenCloseEventArgs = {
            popupName: 'Move',
            element: this.dialogObj.element
        };
        this.parent.trigger('popupOpen', eventArgs);
    }

    /**
     * Handles the dialog close by clearing the pending move and cached folders and triggering popupClose.
     *
     * @returns {void}
     * @private
     */
    private onDialogClose(): void {
        this.cleanupDuplicateState();
        this.selectedPath = '';
        this.treeCache.clear();
        this.folderRecords.clear();
        this.updateHeader();

        const eventArgs: PopupOpenCloseEventArgs = {
            popupName: 'Move',
            element: this.dialogObj ? this.dialogObj.element : null
        };
        this.parent.trigger('popupClose', eventArgs);
    }
}
