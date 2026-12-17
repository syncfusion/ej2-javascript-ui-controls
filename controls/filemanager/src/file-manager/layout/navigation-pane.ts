import { TreeView as BaseTreeView, NodeKeyPressEventArgs, NodeSelectEventArgs, NodeExpandEventArgs, DrawNodeEventArgs } from '@syncfusion/ej2-navigations';
import { NodeEditEventArgs, NodeClickEventArgs } from '@syncfusion/ej2-navigations';
import { isNullOrUndefined as isNOU, select, setValue, getValue, DragEventArgs, Draggable } from '@syncfusion/ej2-base';
import { KeyboardEvents, KeyboardEventArgs, Touch, closest } from '@syncfusion/ej2-base';
import { DataManager, Query } from '@syncfusion/ej2-data';
import * as events from '../base/constant';
import * as CLS from '../base/classes';
import { IFileManager, ReadArgs, FileLoadEventArgs, NotifyArgs, FileOpenEventArgs, FileSelectEventArgs, FileOpenAction } from '../base/interface';
import { read, Download, GetDetails, Delete, isFileSystemData } from '../common/operations';
import { createDialog } from '../pop-up/dialog';
import { updatePath, getPath, getDirectories, setNodeId } from '../common/utility';
import { createVirtualDragElement, dragStopHandler, dragStartHandler, draggingHandler, getDirectoryPath, getModule, getPathId } from '../common/index';
import { copyFiles, cutFiles, removeActive, pasteHandler, getParentPath, readDropPath } from '../common/index';
import { hasEditAccess, createDeniedDialog, hasDownloadAccess, getAccessClass } from '../common/index';

/**
 * Marker value used by {@link NavigationPane.expandNodeTarget} when a folder that
 * has no children yet must be populated from the file manager read operation.
 */
const EXPAND_TARGET_ADD: string = 'add';

/**
 * Icon class applied to every navigation node that represents a folder.
 */
const FOLDER_ICON: string = 'e-fe-folder';

/**
 * NavigationPane module
 */
export class NavigationPane {

    /* Internal variables */

    /**
     * The parent file manager instance that owns this navigation pane.
     */
    private parent: IFileManager;

    /**
     * The underlying TreeView control rendered inside the navigation pane element.
     */
    public treeObj: BaseTreeView;

    /**
     * The node element that most recently took the active state.
     */
    public activeNode: Element;

    /**
     * Keyboard handler bound to the tree element for the configured key bindings.
     */
    private keyboardModule: KeyboardEvents;

    /**
     * Key bindings honoured by the navigation pane, resolved per platform.
     */
    private keyConfigs: { [key: string]: string };

    /**
     * Identifier of the node whose child list is being filled, or
     * {@link EXPAND_TARGET_ADD} when the currently selected node is the target.
     */
    private expandNodeTarget: string;

    /**
     * Identifiers of the nodes removed from the tree for the current operation.
     */
    public removeNodes: string[] = [];

    /**
     * Identifiers of the folder nodes involved in the current move operation.
     */
    public moveNames: string[] = [];

    /**
     * Identifier of the parent node from which a cut was made, if any.
     */
    private cutSourceParentId: string = null;

    /**
     * Touch interaction tracker used by the tree for touch interactions.
     */
    public touchClickObj: Touch;
    // Specifies the previously selected nodes in the treeview control.
    /**
     * Identifiers of the nodes that were selected before the current selection changed.
     */
    public previousSelected: string[] = [];
    /**
     * Specifies whether a drag operation is currently being expanded.
     */
    private isDrag: boolean = false;

    /**
     * Draggable instance wired to the tree for folder drag and drop.
     */
    private dragObj: Draggable;

    /**
     * Specifies whether the current selection originated from a path drag.
     */
    private isPathDragged: boolean = false;

    /**
     * Specifies whether a rename of the parent node is in progress.
     */
    private isRenameParent: boolean = false;

    /**
     * Specifies whether the current interaction is a right click.
     */
    private isRightClick: boolean = false;

    /**
     * Specifies whether the currently clicked node was already the selected node.
     */
    private isSameNodeClicked: boolean = false;

    /**
     * Specifies whether node expansion handling has been invoked.
     */
    private isNodeExpandCalled: boolean = false;

    /**
     * Identifier of the parent node whose rename is being completed.
     */
    private renameParent: string = null;
    // Specifies whether the nodeClicked event of the treeview control is triggered or not.
    /**
     * Specifies whether the nodeClicked event of the treeview control is triggered or not.
     */
    private isNodeClickCalled: boolean = false;
    // Specifies whether to restrict node selection in the treeview control.
    /**
     * Specifies whether to restrict node selection in the treeview control.
     */
    private restrictSelecting: boolean = false;

    /**
     * Specifies whether the tree node selection that triggers fileOpen originated from a keyboard interaction.
     */
    private isKeyTriggered: boolean = false;

    /**
     * Constructor for the TreeView module
     *
     * @param {IFileManager} parent - specifies the parent element.
     * @hidden
     */
    /* istanbul ignore next */
    constructor(parent?: IFileManager) {
        this.parent = parent;
        this.addEventListener();
        this.keyConfigs = {
            altEnter: 'alt+enter',
            esc: 'escape',
            del: 'delete',
            ctrlX: this.parent.isMac ? 'cmd+x' : 'ctrl+x',
            ctrlC: this.parent.isMac ? 'cmd+c' : 'ctrl+c',
            ctrlV: this.parent.isMac ? 'cmd+v' : 'ctrl+v',
            ctrlShiftN: 'ctrl+shift+n',
            shiftF10: 'shift+F10',
            f2: 'f2'
        };
    }

    /**
     * Creates the TreeView instance on the first read of the file system.
     *
     * @returns {void}
     * @private
     */
    private onInit(): void {
        if (!isNOU(this.treeObj)) { return; }
        const rootData: { [key: string]: Object; } = getValue(this.parent.pathId[0], this.parent.feParent);
        this.applyNodePresentation(rootData);
        this.treeObj = new BaseTreeView({
            fields: {
                dataSource: [rootData], id: '_fm_id', parentID: '_fm_pId', expanded: '_fm_expanded', selected: '_fm_selected', text: 'name',
                hasChildren: 'hasChild', ...(isNOU(this.parent.navigationPaneTemplate) && { iconCss: '_fm_icon' }), htmlAttributes: '_fm_htmlAttr', tooltip: 'name'
            },
            enableHtmlSanitizer: this.parent.enableHtmlSanitizer,
            sortOrder: this.parent.navigationPaneSettings.sortOrder,
            nodeSelecting: this.onNodeSelecting.bind(this),
            nodeSelected: this.onNodeSelected.bind(this),
            nodeExpanding: this.onNodeExpand.bind(this),
            nodeClicked: this.onNodeClicked.bind(this),
            allowEditing: true,
            nodeEditing: this.onNodeEditing.bind(this),
            drawNode: this.onDrowNode.bind(this),
            keyPress: this.onTreeKeyPress.bind(this),
            enableRtl: this.parent.enableRtl,
            dataBound: this.addDragDrop.bind(this),
            nodeTemplate: this.parent.navigationPaneTemplate
        });
        this.treeObj.isStringTemplate = true;
        this.treeObj.appendTo('#' + this.parent.element.id + CLS.TREE_ID);
        this.wireEvents();
    }

    /**
     * Writes the icon and the access related html attributes on a single tree node.
     *
     * @param {Object} node - the tree node data to decorate.
     * @returns {void}
     * @private
     */
    private applyNodePresentation(node: { [key: string]: Object; }): void {
        node['_fm_icon'] = FOLDER_ICON;
        const attr: Object = {};
        const id: string = getValue('id', node);
        if (!isNOU(id)) {
            setValue('data-id', id, attr);
        }
        if (!hasEditAccess(node)) {
            setValue('class', getAccessClass(node), attr);
        }
        if (!isNOU(attr)) {
            setValue('_fm_htmlAttr', attr, node);
        }
    }

    /**
     * Creates or destroys the drag and drop behaviour of the tree based on the
     * current platform and on the `allowDragAndDrop` property.
     *
     * @returns {void}
     * @private
     */
    private addDragDrop(): void {
        if (!this.parent.isMobile && this.treeObj) {
            if (this.parent.allowDragAndDrop && isNOU(this.dragObj)) {
                this.dragObj = new Draggable(this.treeObj.element, {
                    cursorAt: this.parent.dragCursorPosition,
                    dragTarget: '.' + CLS.FULLROW + ',.' + CLS.TEXT_CONTENT,
                    distance: 5,
                    dragArea: this.parent.element,
                    drag: draggingHandler.bind(this, this.parent),
                    dragStart: (args: DragEventArgs) => {
                        dragStartHandler(this.parent, args, this.dragObj);
                    },
                    dragStop: dragStopHandler.bind(this, this.parent),
                    enableTailMode: true,
                    enableAutoScroll: false,
                    helper: this.dragHelper.bind(this)
                });
            } else if (!this.parent.allowDragAndDrop && this.dragObj) {
                this.dragObj.destroy();
                this.dragObj = null;
            }
        }
    }

    /**
     * Creates the element that represents the dragged folder in the drag helper.
     *
     * @param {Object} args - holds the drag event and its sender.
     * @param {HTMLElement} args.element - the drag helper element.
     * @param {Object} args.sender - the element the drag started from.
     * @returns {HTMLElement} the virtual drag element, or null when the drag did not
     * start on a tree node row.
     */
    public dragHelper(args: { element: HTMLElement, sender: MouseEvent & TouchEvent }): HTMLElement {
        const dragTarget: Element = <Element>args.sender.target;
        if (!dragTarget.classList.contains(CLS.FULLROW) && !dragTarget.classList.contains(CLS.TEXT_CONTENT)) { return null; }
        const dragLi: Element = closest(dragTarget, 'li');
        this.parent.dragPath = '';
        this.parent.dragData = [];
        this.parent.activeElements = [];
        this.parent.activeElements = [dragLi];
        this.parent.dragNodes = [];
        getModule(this.parent, dragLi);
        this.parent.dragData = <{ [key: string]: Object; }[]>this.getTreeData(dragLi);
        this.parent.dragPath = this.getDragPath(dragLi, <string>this.parent.dragData[0].name);
        this.parent.dragNodes.push(<string>this.parent.dragData[0].name);
        createVirtualDragElement(this.parent);
        return this.parent.virtualDragElement;
    }

    /**
     * Computes the path a dragged node would be dropped into.
     *
     * @param {Element} dragLi - the node element being dragged.
     * @param {string} text - the display text of the dragged node.
     * @returns {string} the parent path of the drop target.
     * @private
     */
    private getDragPath(dragLi: Element, text: string): string {
        const path: string = this.getDropPath(dragLi, text);
        return getParentPath(path);
    }

    /**
     * Computes the full path of a node element, using its id when the data source
     * exposes ids and its text otherwise.
     *
     * @param {Element} node - the node element whose path is required.
     * @param {string} text - the display text of the node.
     * @returns {string} the full path of the node.
     * @private
     */
    private getDropPath(node: Element, text: string): string {
        const id: string = node.getAttribute('data-id');
        const newText: string = this.parent.hasId ? id : text;
        return getPath(node, newText, this.parent.hasId, this.parent);
    }

    /**
     * Collects the React portals rendered by the tree so that they can be re-rendered
     * by the file manager, and raises the `fileLoad` event for the drawn node.
     *
     * @param {DrawNodeEventArgs} args - the tree draw node arguments.
     * @returns {void}
     * @private
     */
    private onDrowNode(args: DrawNodeEventArgs): void {
        const eventArgs: FileLoadEventArgs = {
            element: args.node,
            fileDetails: args.nodeData,
            module: 'NavigationPane'
        };
        this.parent.trigger('fileLoad', eventArgs);
        if (this.parent && this.parent.portals && this.treeObj && this.treeObj.portals) {
            for (let i: number = 0; i < this.treeObj.portals.length; i++) {
                if (this.parent.portals.indexOf(this.treeObj.portals[i as number]) === -1) {
                    this.parent.portals.push(this.treeObj.portals[i as number]);
                }
            }
            if (this.parent.isReact) {
                (this.parent as any).renderReactTemplates();
            }
        }
    }

    /**
     * Appends the directories found in a read result to the given tree node.
     *
     * @param {Object[]} files - the files returned by the read operation.
     * @param {string} target - identifier of the parent node.
     * @param {boolean} prevent - whether the node expansion must be prevented.
     * @returns {void}
     * @private
     */
    private addChild(files: { [key: string]: Object; }[], target: string, prevent: boolean): void {
        const directories: Object[] = getDirectories(files);
        const targetDirectory: object[] = this.getTreeData(target);
        if (!this.canAppendDirectories(directories, targetDirectory)) { return; }
        for (let i: number = 0; i < directories.length; i++) {
            this.applyNodePresentation(<{ [key: string]: Object; }>directories[i as number]);
        }
        setNodeId({ files: directories } as ReadArgs, target);
        const element: Element = select('[data-uid="' + target + '"]', this.treeObj.element);
        const childElements: Element = select('ul', element);
        if (isNOU(childElements)) {
            this.treeObj.addNodes(directories as { [key: string]: Object; }[], target, null, prevent);
        }
    }

    /**
     * States whether the directories of a read result still have to be appended to
     * a node, by comparing the filter path of the read result with the filter path
     * already present in the target node.
     *
     * @param {Object[]} directories - the directories extracted from a read result.
     * @param {Object[]} targetDirectory - the data already bound to the target node.
     * @returns {boolean} true when the directories have to be appended.
     * @private
     */
    private canAppendDirectories(directories: Object[], targetDirectory: object[]): boolean {
        if (directories.length === 0 || targetDirectory.length === 0) { return false; }
        const sourcePath: Object = (directories[0] as { [key: string]: Object }).filterPath;
        const targetPath: Object = isNOU(targetDirectory[0]) ? null : (targetDirectory[0] as { [key: string]: Object }).filterPath;
        return (sourcePath == null || isNOU(targetDirectory[0]) && targetPath == null || sourcePath !== targetPath);
    }

    /**
     * Node Selecting event handler
     *
     * @param {NodeSelectEventArgs} args - the tree node select arguments.
     * @returns {void}
     * @private
     */
    private onNodeSelecting(args: NodeSelectEventArgs): void {
        if (this.shouldSkipSelection(args)) {
            this.restrictSelecting = false;
            this.isNodeClickCalled = false;
            return;
        }
        if (this.renameParent) { return; }
        this.parent.activeModule = 'navigationpane';
        const nodeData: Object[] = this.getTreeData(getValue('id', args.nodeData));
        if (this.isActiveNodeSelection(args)) {
            this.handleActiveNodeSelection(args, nodeData);
        } else if (this.previousSelected[0] !== args.node.getAttribute('data-uid')) {
            this.parent.trigger('fileSelect', this.createFileSelectArgs(args, nodeData, this.isNodeClickCalled));
        }
    }

    /**
     * States whether the current `nodeSelecting` event has to be ignored, either
     * because it was not caused by an interaction or because a previous selection
     * has to be restored.
     *
     * @param {NodeSelectEventArgs} args - the tree node select arguments.
     * @returns {boolean} true when the event must be ignored.
     * @private
     */
    private shouldSkipSelection(args: NodeSelectEventArgs): boolean {
        const isUninteractedSelection: boolean = !args.isInteracted && !this.isRightClick && !this.isSameNodeClicked &&
            !this.isPathDragged && !this.isRenameParent;
        return isUninteractedSelection || this.restrictSelecting;
    }

    /**
     * States whether the node taking part in the current selection must be opened,
     * which is the case for every interaction other than a right click.
     *
     * @param {NodeSelectEventArgs} args - the tree node select arguments.
     * @returns {boolean} true when the selected node has to be opened.
     * @private
     */
    private isActiveNodeSelection(args: NodeSelectEventArgs): boolean {
        const isDifferentPath: boolean = args.node.getAttribute('data-uid') !== this.parent.pathId[this.parent.pathId.length - 1];
        return (isDifferentPath && !this.isRightClick && !this.isNodeClickCalled) ||
            this.isSameNodeClicked || this.isPathDragged;
    }

    /**
     * Raises `fileSelect` and `fileOpen` for the selected node and restores the
     * previous selection when the open action was cancelled.
     *
     * @param {NodeSelectEventArgs} args - the tree node select arguments.
     * @param {Object[]} nodeData - the data bound to the selected node.
     * @returns {void}
     * @private
     */
    private handleActiveNodeSelection(args: NodeSelectEventArgs, nodeData: Object[]): void {
        this.isSameNodeClicked = false;
        this.isNodeClickCalled = false;
        if (!this.isSameNodeClicked) {
            this.isSameNodeClicked = true;
            this.parent.trigger('fileSelect', this.createFileSelectArgs(args, nodeData, args.isInteracted));
        }
        if (!this.isRightClick) {
            this.triggerFileOpen(args, nodeData);
        }
        if (args.cancel) {
            this.restoreSelection(args.node);
        }
    }

    /**
     * Raises the `fileOpen` event for the selected node, recording whether the open
     * action originated from a keyboard interaction, and propagates the cancellation
     * back to the tree.
     *
     * @param {NodeSelectEventArgs} args - the tree node select arguments.
     * @param {Object[]} nodeData - the data bound to the selected node.
     * @returns {void}
     * @private
     */
    private triggerFileOpen(args: NodeSelectEventArgs, nodeData: Object[]): void {
        const action: FileOpenAction = this.isKeyTriggered ? FileOpenAction.KeyboardEnter : FileOpenAction.DoubleClick;
        const eventArgs: FileOpenEventArgs = { cancel: false, fileDetails: nodeData[0], module: 'NavigationPane', action: action };
        this.parent.trigger('fileOpen', eventArgs);
        args.cancel = eventArgs.cancel;
        this.isKeyTriggered = false;
    }

    /**
     * Restores the selection that was active before a cancelled open action and
     * resets the interaction flags so that the restored selection is not re-entered.
     *
     * @param {Element} node - the node whose selection has to be restored.
     * @returns {void}
     * @private
     */
    private restoreSelection(node: Element): void {
        this.restrictSelecting = this.isNodeClickCalled ? this.previousSelected[0] !== node.getAttribute('data-uid') : false;
        this.isNodeClickCalled = true;
        this.isSameNodeClicked = false;
        this.isPathDragged = false;
        this.previousSelected = this.treeObj.selectedNodes;
        this.treeObj.setProperties({ selectedNodes: [node.getAttribute('data-uid')] });
    }

    /**
     * Builds the arguments raised with the `fileSelect` event.
     *
     * @param {NodeSelectEventArgs} args - the tree node select arguments.
     * @param {Object[]} nodeData - the data bound to the selected node.
     * @param {boolean} isInteracted - whether the selection was user interacted.
     * @returns {FileSelectEventArgs} the arguments for the `fileSelect` event.
     * @private
     */
    private createFileSelectArgs(args: NodeSelectEventArgs, nodeData: Object[], isInteracted: boolean): FileSelectEventArgs {
        return { action: args.action, fileDetails: nodeData[0], isInteracted: isInteracted };
    }

    // Opens the folder while clicking open context menu item in the treeview.
    /**
     * Opens the folder whose open context menu item was clicked.
     *
     * @param {HTMLLIElement} node - the node element of the clicked item.
     * @returns {void}
     */
    public openFileOnContextMenuClick(node: HTMLLIElement): void {
        const data: object[] = this.treeObj.getTreeData(node);
        this.parent.selectedItems = [];
        this.parent.itemData = data;
        this.activeNode = node;
        this.parent.activeModule = 'navigationpane';
        const eventArgs: FileOpenEventArgs = { cancel: false, fileDetails: data[0], module: 'NavigationPane', action: FileOpenAction.ContextMenu };
        this.parent.trigger('fileOpen', eventArgs);
        this.isNodeClickCalled = true;
        if (!eventArgs.cancel) {
            updatePath(node, this.parent.itemData[0], this.parent);
            read(this.parent, this.isPathDragged ? events.pasteEnd : events.pathChanged, this.parent.path);
            this.parent.visitedItem = node;
            this.isPathDragged = this.isRenameParent = this.isRightClick = false;
            this.treeObj.setProperties({ selectedNodes: [node.getAttribute('data-uid')] });
        }
    }

    /**
     * Node Selected event handler that updates the active path of the file manager.
     *
     * @param {NodeSelectEventArgs} args - the tree node select arguments.
     * @returns {void}
     * @private
     */
    private onNodeSelected(args: NodeSelectEventArgs): void {
        this.clearSearchOnSelection();
        this.parent.searchedItems = [];
        if (this.isUninteractedSelection(args)) {
            this.parent.pathId = getPathId(args.node, this.parent);
            return;
        }
        this.setActiveNodeData(args.node, args.nodeData);
        const previousPath: string = this.parent.path;
        this.applyActivePath(args.node);
        if (this.isExpandTargetAdd(args.node)) {
            this.expandNodeTarget = EXPAND_TARGET_ADD;
        }
        if (previousPath !== this.parent.path) {
            this.readChangedPath();
            this.parent.visitedItem = args.node;
        }
        this.resetInteractionFlags();
    }

    /**
     * Makes the given node the active one and binds its data as the item data of
     * the file manager.
     *
     * @param {HTMLLIElement} node - the node element that took the selection.
     * @param {Object} nodeData - the data bound to the selected node.
     * @returns {void}
     * @private
     */
    private setActiveNodeData(node: HTMLLIElement, nodeData: Object): void {
        this.activeNode = node;
        this.parent.activeModule = 'navigationpane';
        this.parent.selectedItems = [];
        this.parent.itemData = this.getTreeData(getValue('id', nodeData));
    }

    /**
     * Applies the active path of the selected node, either by opening it or by
     * refreshing the path id and the visited item.
     *
     * @param {Element} node - the node element that took the selection.
     * @returns {void}
     * @private
     */
    private applyActivePath(node: HTMLLIElement): void {
        if (this.isOpenRequested()) {
            updatePath(node, this.parent.itemData[0], this.parent);
        } else {
            this.updatePathId(node);
        }
    }

    /**
     * Clears the breadcrumb search box when the tree becomes the active module.
     *
     * @returns {void}
     * @private
     */
    private clearSearchOnSelection(): void {
        if (this.parent.breadcrumbbarModule && this.parent.breadcrumbbarModule.searchObj && !this.renameParent) {
            this.parent.breadcrumbbarModule.searchObj.element.value = '';
            this.parent.isFiltered = false;
            this.isNodeClickCalled = false;
        }
    }

    /**
     * States whether the current `nodeSelected` event was raised without any
     * user interaction, in which case only the path id is refreshed.
     *
     * @param {NodeSelectEventArgs} args - the tree node select arguments.
     * @returns {boolean} true when the selection was not user interacted.
     * @private
     */
    private isUninteractedSelection(args: NodeSelectEventArgs): boolean {
        return !args.isInteracted && !this.isRightClick && !this.isSameNodeClicked && !this.isPathDragged && !this.isRenameParent;
    }

    /**
     * States whether the selected node has to be opened, which is the case for a
     * left click on the node that is already selected.
     *
     * @returns {boolean} true when the selected node has to be opened.
     * @private
     */
    private isOpenRequested(): boolean {
        return !this.isRightClick && this.isSameNodeClicked;
    }

    /**
     * Refreshes the path id and the visited item without changing the active path.
     *
     * @param {Element} node - the node element that took the selection.
     * @returns {void}
     * @private
     */
    private updatePathId(node: Element): void {
        this.parent.pathId = getPathId(node, this.parent);
        this.parent.visitedItem = node;
    }

    /**
     * States whether the selected node is a folder that has to be populated from the
     * pending read result.
     *
     * @param {Element} node - the node element that took the selection.
     * @returns {boolean} true when the read result has to populate the node.
     * @private
     */
    private isExpandTargetAdd(node: Element): boolean {
        return node.querySelector('.' + CLS.ICONS) !== null && node.querySelector('.' + CLS.LIST_ITEM) === null;
    }

    /**
     * Reads the active path after the selection changed it.
     *
     * @returns {void}
     * @private
     */
    private readChangedPath(): void {
        if (this.isOpenRequested()) {
            read(this.parent, this.isPathDragged ? events.pasteEnd : events.pathChanged, this.parent.path);
        }
    }

    /**
     * Resets the interaction flags that only describe the current user gesture.
     *
     * @returns {void}
     * @private
     */
    private resetInteractionFlags(): void {
        this.isPathDragged = this.isRenameParent = this.isRightClick = this.isSameNodeClicked = false;
    }

    /**
     * Marks the selection as caused by a path drag and selects the dropped node.
     *
     * @param {Object[]} args - the path drag arguments.
     * @returns {void}
     * @private
     */
    /* istanbul ignore next */
    private onPathDrag(args: object[]): void {
        this.isPathDragged = true;
        this.selectResultNode(args[0]);
    }

    /**
     * Node Expanding event handler that reads the content of the folder being expanded.
     *
     * @param {NodeExpandEventArgs} args - the tree node expand arguments.
     * @returns {void}
     * @private
     */
    /* istanbul ignore next */
    private onNodeExpand(args: NodeExpandEventArgs): void {
        if (!args.isInteracted && !this.isDrag) { return; }
        if (args.node.querySelector('.' + CLS.LIST_ITEM) !== null) { return; }
        this.isNodeExpandCalled = true;
        const nodeData: Object[] = this.getTreeData(getValue('id', args.nodeData));
        const id: string = args.node.getAttribute('data-id');
        const isId: boolean = isNOU(id) ? false : true;
        const newText: string = isNOU(id) ? (nodeData[0] as { name: string }).name : id;
        const path: string = getPath(args.node, newText, isId, this.parent);
        this.expandNodeTarget = args.node.getAttribute('data-uid');
        this.parent.expandedId = this.expandNodeTarget;
        this.parent.itemData = nodeData;
        this.parent.pathId.push(getValue('id', args.nodeData));
        read(this.parent, events.nodeExpand, path);
    }

    /**
     * Populates the node that was expanded with the result of the read operation.
     *
     * @param {ReadArgs} args - the read arguments holding the files to add.
     * @returns {void}
     * @private
     */
    /* istanbul ignore next */
    private onNodeExpanded(args: ReadArgs): void {
        this.addChild(args.files, this.expandNodeTarget, false);
        this.parent.expandedId = null;
        this.isNodeExpandCalled = false;
    }

    /**
     * Node Clicked event handler that records how the click has to be interpreted by
     * the selection handlers.
     *
     * @param {NodeClickEventArgs} args - the tree node click arguments.
     * @returns {void}
     * @private
     */
    private onNodeClicked(args: NodeClickEventArgs): void {
        this.parent.activeModule = 'navigationpane';
        this.previousSelected = this.treeObj.selectedNodes;
        this.activeNode = args.node;
        const nodeId: string = args.node.getAttribute('data-uid');
        const isSelected: boolean = nodeId === this.treeObj.selectedNodes[0];
        if ((args.event.which === 3) && !isSelected) {
            this.selectRightClickedNode(nodeId);
        } else if (isSelected && this.parent.selectedItems.length !== 0) {
            this.clearSelectedItems();
        } else if (isSelected && !this.isNodeClickCalled && !this.isNodeExpandCalled) {
            this.markSameNodeClicked(args);
        }
    }

    /**
     * Selects the node that was right clicked and marks the interaction as such.
     *
     * @param {string} nodeId - identifier of the right clicked node.
     * @returns {void}
     * @private
     */
    private selectRightClickedNode(nodeId: string): void {
        this.isRightClick = true;
        this.isNodeClickCalled = true;
        this.treeObj.setProperties({ selectedNodes: [nodeId] });
    }

    /**
     * Clears the items selected in the layout when the already selected node is clicked again.
     *
     * @returns {void}
     * @private
     */
    private clearSelectedItems(): void {
        this.parent.setProperties({ selectedItems: [] }, true);
        const layout: string = (this.parent.view === 'LargeIcons') ? 'largeiconsview' : 'detailsview';
        this.parent.notify(events.modelChanged, { module: layout, newProp: { selectedItems: [] } });
    }

    /**
     * Records that the already selected node was clicked again, which opens it on
     * the following selection.
     *
     * @param {NodeClickEventArgs} args - the tree node click arguments.
     * @returns {void}
     * @private
     */
    private markSameNodeClicked(args: NodeClickEventArgs): void {
        if (args.event.which === 3) {
            this.isRightClick = true;
        }
        this.isSameNodeClicked = true;
        this.isNodeClickCalled = true;
    }

    /**
     * Node Editing event handler that rejects any edit carrying markup.
     *
     * @param {NodeEditEventArgs} args - the tree node edit arguments.
     * @returns {void}
     * @private
     */
    /* istanbul ignore next */
    private onNodeEditing(args: NodeEditEventArgs): void {
        if (!isNOU(args.innerHtml)) {
            args.cancel = true;
        }
    }

    /**
     * Path changed event handler that populates an empty folder with the read result.
     *
     * @param {ReadArgs} args - the read arguments holding the files to add.
     * @returns {void}
     * @private
     */
    private onPathChanged(args: ReadArgs): void {
        this.parent.isCut = false;
        const currFiles: { [key: string]: Object; }[] = getValue(this.parent.pathId[this.parent.pathId.length - 1], this.parent.feFiles);
        if (this.expandNodeTarget === EXPAND_TARGET_ADD) {
            this.addChildForSelectedNode(args);
        }
        if (isNOU(currFiles)) {
            setValue(this.parent.pathId[this.parent.pathId.length - 1], args.files, this.parent.feFiles);
        }
        if (this.parent.uploadObj.directoryUpload && !(this.parent.hasId)) {
            this.updateTree(args);
        }
    }

    /**
     * Appends the read result to the currently selected node when it has no child list yet.
     *
     * @param {ReadArgs} args - the read arguments holding the files to add.
     * @returns {void}
     * @private
     */
    private addChildForSelectedNode(args: ReadArgs): void {
        const sNode: Element = select('[data-uid="' + this.treeObj.selectedNodes[0] + '"]', this.treeObj.element);
        const ul: Element = (!isNOU(sNode)) ? select('.' + CLS.LIST_PARENT, sNode) : null;
        if (isNOU(ul)) {
            this.addChild(args.files, this.treeObj.selectedNodes[0], true);
        }
        this.expandNodeTarget = '';
    }

    /**
     * Refreshes the children of the selected node with the given read result.
     *
     * @param {ReadArgs} args - the read arguments holding the files to add.
     * @returns {void}
     * @private
     */
    private updateTree(args: ReadArgs): void {
        if (this.treeObj) {
            const id: string = this.treeObj.selectedNodes[0];
            this.updateTreeNode(args, id);
        }
    }

    /**
     * Replaces the children of the given node, preserving its expanded state.
     *
     * @param {ReadArgs} args - the read arguments holding the files to add.
     * @param {string} id - identifier of the node to update.
     * @returns {void}
     * @private
     */
    private updateTreeNode(args: ReadArgs, id: string): void {
        const toExpand: boolean = this.treeObj.expandedNodes.indexOf(id) === -1 ? false : true;
        this.removeChildNodes(id);
        this.addChild(args.files, id, !toExpand);
    }

    /**
     * Removes every rendered child of the given node.
     *
     * @param {string} id - identifier of the node whose children are removed.
     * @returns {void}
     * @private
     */
    private removeChildNodes(id: string): void {
        const sNode: Element = select('[data-uid="' + id + '"]', this.treeObj.element);
        const parent: Element = select('.' + CLS.LIST_PARENT, sNode);
        const childs: Element[] = parent ? Array.prototype.slice.call(parent.children) : null;
        if (childs) { this.treeObj.removeNodes(childs); }
    }

    /**
     * Open end event handler that restores the selection on the active path.
     *
     * @param {ReadArgs} args - the read arguments holding the files to add.
     * @returns {void}
     * @private
     */
    private onOpenEnd(args: ReadArgs): void {
        const sleId: string = this.parent.pathId[this.parent.pathId.length - 1];
        this.treeObj.expandAll(this.treeObj.selectedNodes);
        this.treeObj.setProperties({ selectedNodes: [sleId] });
        this.expandNodeTarget = EXPAND_TARGET_ADD;
        this.onPathChanged(args);
    }

    /**
     * Open init event handler that expands the selected node when it is a folder.
     *
     * @param {NotifyArgs} args - the notification arguments holding the open target.
     * @returns {void}
     * @private
     */
    private onOpenInit(args: NotifyArgs): void {
        if (this.parent.activeModule === 'navigationpane') {
            if (args.target.querySelector('.' + CLS.ICONS)) {
                this.treeObj.expandAll(this.treeObj.selectedNodes);
            }
        }
    }

    /**
     * Initial end event handler that renders the tree and its first level of folders.
     *
     * @param {ReadArgs} args - the read arguments holding the files to add.
     * @returns {void}
     * @private
     */
    private onInitialEnd(args: ReadArgs): void {
        this.onInit();
        this.addChild(args.files, getValue('_fm_id', args.cwd), false);
    }

    /**
     * Finalize end event handler that renders the tree, its first level of folders and
     * the selection on the active path.
     *
     * @param {ReadArgs} args - the read arguments holding the files to add.
     * @returns {void}
     * @private
     */
    private onFinalizeEnd(args: ReadArgs): void {
        this.onInit();
        const id: string = getValue('_fm_id', args.cwd);
        this.addChild(args.files, id, false);
        this.treeObj.setProperties({ selectedNodes: [this.parent.pathId[this.parent.pathId.length - 1]] });
    }

    /**
     * Create end event handler that refreshes the selected node.
     *
     * @param {ReadArgs} args - the read arguments holding the files to add.
     * @returns {void}
     * @private
     */
    private onCreateEnd(args: ReadArgs): void {
        this.updateTree(args);
    }

    /**
     * Selected data event handler that refreshes the active item data.
     *
     * @returns {void}
     * @private
     */
    private onSelectedData(): void {
        if (this.parent.activeModule === 'navigationpane') {
            this.updateItemData();
        }
    }

    /**
     * Delete init event handler that deletes the selected folder.
     *
     * @returns {void}
     * @private
     */
    private onDeleteInit(): void {
        if (this.parent.activeModule === 'navigationpane') {
            this.updateActionData();
            const name: string = getValue('name', this.parent.itemData[0]);
            Delete(this.parent, [name], this.parent.path, 'delete');
        }
    }

    /**
     * Delete end event handler that moves the selection to the parent of the deleted
     * folder and refreshes the tree.
     *
     * @param {ReadArgs} args - the read arguments holding the refreshed files.
     * @returns {void}
     * @private
     */
    /* istanbul ignore next */
    private onDeleteEnd(args: ReadArgs): void {
        if (this.parent.activeModule === 'navigationpane') {
            const selectedNode: string = this.treeObj.selectedNodes[0];
            const selcetedEle: Element = select('[data-uid="' + selectedNode + '"]', this.treeObj.element);
            const selectedNodeEle: HTMLElement = closest(selcetedEle, '.' + CLS.LIST_PARENT).parentElement;
            this.treeObj.selectedNodes = [selectedNodeEle.getAttribute('data-uid')];
            this.treeObj.dataBind();
        }
        this.updateTree(args);
    }

    /**
     * Refresh end event handler that refreshes the selected node.
     *
     * @param {ReadArgs} args - the read arguments holding the refreshed files.
     * @returns {void}
     * @private
     */
    private onRefreshEnd(args: ReadArgs): void {
        this.updateTree(args);
    }

    /**
     * Rename init event handler that refreshes the data used by the rename dialog.
     *
     * @returns {void}
     * @private
     */
    private onRenameInit(): void {
        if (this.parent.activeModule === 'navigationpane') {
            this.updateRenameData();
        }
    }

    /**
     * Rename end event handler for a renamed parent node, which restores the selection
     * on the renamed node.
     *
     * @param {ReadArgs} args - the read arguments holding the refreshed files.
     * @returns {void}
     * @private
     */
    /* istanbul ignore next */
    private onRenameEndParent(args: ReadArgs): void {
        const id: string = this.renameParent ? this.renameParent : this.parent.pathId[this.parent.pathId.length - 1];
        this.updateTreeNode(args, id);
        this.parent.expandedId = null;
        if (this.renameParent) {
            this.renameParent = null;
        } else {
            this.selectRenamedNode(id);
        }
    }

    /**
     * Selects the node that has been renamed, keeping the previous selection when it
     * is still part of the tree.
     *
     * @param {string} id - identifier of the parent node of the renamed item.
     * @returns {void}
     * @private
     */
    private selectRenamedNode(id: string): void {
        let resultData: Object[] = [];
        if (this.parent.hasId) {
            resultData = new DataManager(this.treeObj.getTreeData()).
                executeLocal(new Query().where('id', 'equal', this.parent.renamedId, false));
        } else {
            const nData: Object[] = new DataManager(this.treeObj.getTreeData()).
                executeLocal(new Query().where(this.treeObj.fields.text, 'equal', this.parent.renameText, false));
            if (nData.length > 0) {
                resultData = new DataManager(nData).
                    executeLocal(new Query().where('_fm_pId', 'equal', id, false));
            }
        }
        if (resultData.length > 0) {
            const selectedId: string = this.previousSelected.length > 0 && this.treeObj.getTreeData(this.previousSelected[0]).length !== 0
                ? this.previousSelected[0] : getValue(this.treeObj.fields.id, resultData[0]);
            this.treeObj.selectedNodes = [selectedId];
            this.treeObj.dataBind();
            this.updateItemData();
        }
    }

    /**
     * Rename end event handler that either refreshes the tree or reads the parent of
     * the renamed node when a search or filter is active.
     *
     * @param {ReadArgs} args - the read arguments holding the refreshed files.
     * @returns {void}
     * @private
     */
    /* istanbul ignore next */
    private onRenameEnd(args: ReadArgs): void {
        if (this.parent.breadcrumbbarModule.searchObj.element.value === '' && !this.parent.isFiltered) {
            this.updateTree(args);
        } else {
            this.readRenameParent();
        }
    }

    /**
     * Locates the parent of the renamed node and reads its content so that the
     * selection can be restored on the renamed node.
     *
     * @returns {void}
     * @private
     */
    private readRenameParent(): void {
        const data: { [key: string]: Object; }[] = this.treeObj.getTreeData();
        let resultData: Object[] = [];
        if (this.parent.hasId) {
            resultData = new DataManager(data).
                executeLocal(new Query().where('id', 'equal', this.parent.renamedId, false));
        } else {
            const nData: Object[] = new DataManager(data).
                executeLocal(new Query().where(this.treeObj.fields.text, 'equal', this.parent.currentItemText, false));
            if (nData.length > 0) {
                resultData = new DataManager(nData).
                    executeLocal(new Query().where('filterPath', 'equal', this.parent.filterPath, false));
            }
        }
        if (resultData.length > 0) {
            this.renameParent = getValue(this.treeObj.fields.parentID, resultData[0]);
            this.parent.expandedId = this.renameParent;
            this.parent.itemData = this.getTreeData(this.renameParent);
            read(this.parent, events.renameEndParent, this.parent.filterPath.replace(/\\/g, '/'));
        }
    }

    /**
     * Model changed event handler that applies the navigation pane related properties.
     *
     * @param {NotifyArgs} e - the notification arguments holding the changed property.
     * @returns {void}
     * @private
     */
    private onPropertyChanged(e: NotifyArgs): void {
        if (e.module !== this.getModuleName() && e.module !== 'common') {
            /* istanbul ignore next */
            return;
        }
        for (const prop of Object.keys(e.newProp)) {
            switch (prop) {
            case 'allowDragAndDrop':
                this.addDragDrop();
                break;
            case 'navigationPaneSettings':
                read(this.parent, events.finalizeEnd, this.parent.path);
                if (e.oldProp.navigationPaneSettings.sortOrder !== e.newProp.navigationPaneSettings.sortOrder) {
                    this.treeObj.sortOrder = e.newProp.navigationPaneSettings.sortOrder;
                }
                break;
            }
        }
    }

    /**
     * Download init event handler that downloads the selected folder.
     *
     * @returns {void}
     * @private
     */
    /* istanbul ignore next */
    private onDownLoadInit(): void {
        this.doDownload();
    }

    /**
     * Tree selection changed event handler that applies the selection set by the layout.
     *
     * @param {NotifyArgs} e - the notification arguments holding the selected node.
     * @returns {void}
     * @private
     */
    private onSelectionChanged(e: NotifyArgs): void {
        this.treeObj.setProperties({ selectedNodes: [e.selectedNode] });
    }

    /**
     * Clear path init event handler that removes the children of the cleared node.
     *
     * @param {NotifyArgs} e - the notification arguments holding the selected node.
     * @returns {void}
     * @private
     */
    private onClearPathInit(e: NotifyArgs): void {
        this.removeChildNodes(e.selectedNode);
    }

    /**
     * Drag end event handler that removes the dragged folders from the tree.
     *
     * @param {ReadArgs} args - the read arguments holding the dragged files.
     * @returns {void}
     * @private
     */
    private onDragEnd(args: ReadArgs): void {
        if (isFileSystemData(this.parent)) {
            this.collectFolderIds(this.parent.dragData);
        }
        let moveNames: string[] = [];
        if (this.parent.isPasteError || this.parent.isSearchDrag) {
            moveNames = this.getMoveNames(args.files, this.parent.isSearchDrag, this.parent.dragPath);
        } else {
            moveNames = this.moveNames;
        }
        this.treeObj.removeNodes(moveNames);
    }

    /**
     * Collects the identifiers of the folders contained in the given data.
     *
     * @param {Object[]} obj - the data to filter.
     * @returns {void}
     * @private
     */
    private collectFolderIds(obj: object[]): void {
        this.moveNames = [];
        for (let i: number = 0; i < obj.length; i++) {
            if (getValue('isFile', obj[i as number]) === false) {
                this.moveNames.push(getValue('_fm_id', obj[i as number]));
            }
        }
    }

    /**
     * Resolves the tree node identifiers of the folders contained in a read result,
     * matching them on their text and their parent path.
     *
     * @param {Object[]} files - the files returned by the read operation.
     * @param {boolean} flag - whether the search result has to be resolved by path.
     * @param {string} path - the parent path the folders are expected to live in.
     * @returns {string[]} the identifiers of the matching nodes.
     * @private
     */
    private getMoveNames(files: { [key: string]: Object; }[], flag: boolean, path: string): string[] {
        const moveNames: string[] = [];
        for (let i: number = 0; i < files.length; i++) {
            if (!files[i as number].isFile) {
                if (!this.parent.hasId) {
                    let name: string = <string>(files[i as number].previousName);
                    if (flag) {
                        path = path + files[i as number].previousName;
                        const index: number = path.lastIndexOf('/');
                        name = path.substring(index + 1);
                        path = path.substring(0, index + 1);
                    }
                    const resultData: Object[] = new DataManager(this.treeObj.getTreeData()).
                        executeLocal(new Query().where(this.treeObj.fields.text, 'equal', name, false));
                    for (let j: number = 0; j < resultData.length; j++) {
                        let fPath: string = getValue('filterPath', resultData[j as number]);
                        fPath = fPath.replace(/\\/g, '/');
                        if (fPath === path) {
                            moveNames.push(getValue(this.treeObj.fields.id, resultData[j as number]));
                            break;
                        }
                    }
                }
            }
        }
        return moveNames;
    }

    /**
     * Cut end event handler that removes the cut folders from the tree and remembers
     * the parent they were cut from.
     *
     * @param {ReadArgs} args - the read arguments holding the cut files.
     * @returns {void}
     * @private
     */
    private onCutEnd(args: ReadArgs): void {
        let moveNames: string[] = [];
        if (this.parent.isPasteError || this.parent.isSearchCut) {
            this.moveNames = this.getMoveNames(args.files, this.parent.isSearchCut, this.parent.targetPath);
        } else {
            moveNames = this.moveNames;
        }
        let parentId: string = null;
        if (moveNames.length > 0) {
            const movedNode: Object[] = this.treeObj.getTreeData(moveNames[0]);
            if (movedNode.length > 0) {
                parentId = getValue(this.treeObj.fields.parentID, movedNode[0]);
            }
        }
        const beforeCount: number = this.treeObj.getTreeData().length;
        this.treeObj.removeNodes(moveNames);
        const removed: boolean = moveNames.length > 0 && this.treeObj.getTreeData().length < beforeCount;
        if (removed) {
            this.cutSourceParentId = parentId || this.parent.pathId[0];
        } else {
            this.cutSourceParentId = null;
        }
    }

    /**
     * Selects the tree node that matches the given search result, matching on the
     * filter path when the data source has no id and on the name otherwise.
     *
     * @param {Object} resultObj - the search result to select.
     * @returns {void}
     * @private
     */
    /* istanbul ignore next */
    private selectResultNode(resultObj: object): void {
        if (!this.parent.hasId) {
            const path: string = getValue('filterPath', resultObj);
            const itemname: string = getValue('name', resultObj);
            const data: Object[] = new DataManager(this.treeObj.getTreeData()).
                executeLocal(new Query().where(this.treeObj.fields.text, 'equal', itemname, false));
            if (data.length > 0) {
                const resultData: Object[] = new DataManager(data).
                    executeLocal(new Query().where('filterPath', 'equal', path, false));
                if (resultData.length > 0) {
                    const id: string = getValue(this.treeObj.fields.id, resultData[0]);
                    this.treeObj.selectedNodes = [id];
                    this.treeObj.dataBind();
                }
            }
        } else {
            const selectedNode: { [key: string]: Object; } =
            this.treeObj.getTreeData().filter((obj: {name: string}) => obj.name === (resultObj as {name: string}).name)[0];
            this.treeObj.selectedNodes = [getValue('_fm_id', selectedNode)];
            this.treeObj.dataBind();
        }
    }

    /**
     * Drop path event handler that refreshes the drop target node and selects it.
     *
     * @param {ReadArgs} args - the read arguments holding the dropped files.
     * @returns {void}
     * @private
     */
    private onDropPath(args: ReadArgs): void {
        this.onpasteEnd(args);
        if (!args.isFileOpenPrevent) {
            this.selectResultNode(this.parent.dropData);
        }
        this.parent.isDropEnd = !this.parent.isPasteError;
    }

    /**
     * Paste end event handler that refreshes the node the content was pasted into.
     *
     * @param {ReadArgs} args - the read arguments holding the pasted files.
     * @returns {void}
     * @private
     */
    private onpasteEnd(args: ReadArgs): void {
        const resultData: Object[] = this.getPasteTarget(args.cwd);
        if (resultData.length > 0) {
            this.refreshPastedNode(args, getValue(this.treeObj.fields.id, resultData[0]));
        }
        this.parent.expandedId = null;
        if (!args.isFileOpenPrevent) {
            this.onPathChanged(args);
        }
        if (this.parent.isDragDrop) { this.checkDropPath(args); }
    }

    /**
     * Locates the tree node the content was pasted into, matching on the id when the
     * data source exposes ids and on the name and the filter path otherwise.
     *
     * @param {Object} cwd - the working directory of the read result.
     * @returns {Object[]} the data bound to the node the content was pasted into.
     * @private
     */
    private getPasteTarget(cwd: { [key: string]: Object; }): Object[] {
        if (this.parent.hasId) {
            return new DataManager(this.treeObj.getTreeData()).
                executeLocal(new Query().where('id', 'equal', getValue('id', cwd), false));
        }
        const nData: Object[] = new DataManager(this.treeObj.getTreeData()).
            executeLocal(new Query().where(this.treeObj.fields.text, 'equal', getValue('name', cwd), false));
        if (nData.length === 0) { return []; }
        return new DataManager(nData).
            executeLocal(new Query().where('filterPath', 'equal', getValue('filterPath', cwd), false));
    }

    /**
     * Refreshes the children of the node the content was pasted into, keeping the node
     * expanded when it was not expanded before the operation.
     *
     * @param {ReadArgs} args - the read arguments holding the pasted files.
     * @param {string} id - identifier of the node the content was pasted into.
     * @returns {void}
     * @private
     */
    private refreshPastedNode(args: ReadArgs, id: string): void {
        const toExpand: boolean = this.treeObj.expandedNodes.indexOf(id) === -1 ? false : true;
        if (this.cutSourceParentId !== null && this.cutSourceParentId === id) {
            this.cutSourceParentId = null;
        } else {
            this.removeChildNodes(id);
        }
        this.addChild(args.files, id, !toExpand);
        if (this.parent.isDragDrop && !args.isFileOpenPrevent && this.treeObj.expandedNodes.indexOf(id) === -1) {
            this.treeObj.expandAll([id]);
        }
    }

    /**
     * States whether the drop landed outside of the read path and reads it when it did.
     *
     * @param {ReadArgs} args - the read arguments holding the dropped files.
     * @returns {void}
     * @private
     */
    /* istanbul ignore next */
    private checkDropPath(args: ReadArgs): void {
        if (isFileSystemData(this.parent) && (this.parent.path === this.parent.dropPath || this.parent.targetModule === 'navigationpane')) {
            return;
        }
        if (args.isFileOpenPrevent) {
            return;
        }
        if ((this.parent.dropPath.indexOf(getDirectoryPath(this.parent, args)) === -1)) {
            this.parent.isDropEnd = false;
            readDropPath(this.parent);
        } else {
            this.parent.isDropEnd = !this.parent.isPasteError;
        }
    }

    /**
     * Paste init event handler that collects the folders taking part in the operation.
     *
     * @returns {void}
     * @private
     */
    private onpasteInit(): void {
        if (this.parent.activeModule === this.getModuleName()) {
            this.updateItemData();
        }
        this.moveNames = [];
        this.cutSourceParentId = null;
        const obj: object[] = this.parent.isDragDrop ? this.parent.dragData : this.parent.actionRecords;
        if (!obj || !Array.isArray(obj)) {
            return;
        }
        this.collectFolderIds(obj);
    }

    /**
     * Cut copy init event handler that caches the active records and elements.
     *
     * @returns {void}
     * @private
     */
    private oncutCopyInit(): void {
        if (this.parent.activeModule === this.getModuleName()) {
            this.parent.activeRecords = this.getTreeData(this.treeObj.selectedNodes[0]);
            this.parent.activeElements = [this.activeNode];
        }
    }

    /**
     * Subscribes every event handler owned by the navigation pane.
     *
     * @returns {void}
     * @private
     */
    private addEventListener(): void {
        this.parent.on(events.modelChanged, this.onPropertyChanged, this);
        this.parent.on(events.downloadInit, this.onDownLoadInit, this);
        this.parent.on(events.initialEnd, this.onInitialEnd, this);
        this.parent.on(events.finalizeEnd, this.onFinalizeEnd, this);
        this.parent.on(events.pathChanged, this.onPathChanged, this);
        this.parent.on(events.pasteEnd, this.onpasteEnd, this);
        this.parent.on(events.cutEnd, this.onCutEnd, this);
        this.parent.on(events.pasteInit, this.onpasteInit, this);
        this.parent.on(events.nodeExpand, this.onNodeExpanded, this);
        this.parent.on(events.createEnd, this.onCreateEnd, this);
        this.parent.on(events.selectedData, this.onSelectedData, this);
        this.parent.on(events.deleteInit, this.onDeleteInit, this);
        this.parent.on(events.deleteEnd, this.onDeleteEnd, this);
        this.parent.on(events.refreshEnd, this.onRefreshEnd, this);
        this.parent.on(events.updateTreeSelection, this.onSelectionChanged, this);
        this.parent.on(events.openInit, this.onOpenInit, this);
        this.parent.on(events.openEnd, this.onOpenEnd, this);
        this.parent.on(events.destroy, this.destroy, this);
        this.parent.on(events.renameInit, this.onRenameInit, this);
        this.parent.on(events.renameEnd, this.onRenameEnd, this);
        this.parent.on(events.renameEndParent, this.onRenameEndParent, this);
        this.parent.on(events.clearPathInit, this.onClearPathInit, this);
        this.parent.on(events.cutCopyInit, this.oncutCopyInit, this);
        this.parent.on(events.dropInit, this.onDropInit, this);
        this.parent.on(events.menuItemData, this.onMenuItemData, this);
        this.parent.on(events.dragEnd, this.onDragEnd, this);
        this.parent.on(events.dragging, this.onDragging, this);
        this.parent.on(events.dropPath, this.onDropPath, this);
        this.parent.on(events.detailsInit, this.onDetailsInit, this);
        this.parent.on(events.pathDrag, this.onPathDrag, this);
    }

    /**
     * Unsubscribes every event handler owned by the navigation pane.
     *
     * @returns {void}
     * @private
     */
    private removeEventListener(): void {
        this.parent.off(events.initialEnd, this.onInitialEnd);
        this.parent.off(events.downloadInit, this.onDownLoadInit);
        this.parent.off(events.finalizeEnd, this.onFinalizeEnd);
        this.parent.off(events.selectedData, this.onSelectedData);
        this.parent.off(events.modelChanged, this.onPropertyChanged);
        this.parent.off(events.pathChanged, this.onPathChanged);
        this.parent.off(events.pasteEnd, this.onpasteEnd);
        this.parent.off(events.cutEnd, this.onCutEnd);
        this.parent.off(events.pasteInit, this.onpasteInit);
        this.parent.off(events.updateTreeSelection, this.onSelectionChanged);
        this.parent.off(events.nodeExpand, this.onNodeExpanded);
        this.parent.off(events.createEnd, this.onCreateEnd);
        this.parent.off(events.refreshEnd, this.onRefreshEnd);
        this.parent.off(events.openInit, this.onOpenInit);
        this.parent.off(events.openEnd, this.onOpenEnd);
        this.parent.off(events.destroy, this.destroy);
        this.parent.off(events.renameInit, this.onRenameInit);
        this.parent.off(events.renameEnd, this.onRenameEnd);
        this.parent.off(events.renameEndParent, this.onRenameEndParent);
        this.parent.off(events.clearPathInit, this.onClearPathInit);
        this.parent.off(events.deleteInit, this.onDeleteInit);
        this.parent.off(events.deleteEnd, this.onDeleteEnd);
        this.parent.off(events.cutCopyInit, this.oncutCopyInit);
        this.parent.off(events.dropInit, this.onDropInit);
        this.parent.off(events.dragEnd, this.onDragEnd);
        this.parent.off(events.dragging, this.onDragging);
        this.parent.off(events.dropPath, this.onDropPath);
        this.parent.off(events.detailsInit, this.onDetailsInit);
        this.parent.off(events.menuItemData, this.onMenuItemData);
        this.parent.off(events.pathDrag, this.onPathDrag);
    }

    /**
     * Details init event handler that loads the data of the selected node.
     *
     * @returns {void}
     * @private
     */
    /* istanbul ignore next */
    private onDetailsInit(): void {
        if (this.parent.activeModule === this.getModuleName()) {
            const dataobj: Object[] = this.getTreeData(this.treeObj.selectedNodes[0]);
            this.parent.itemData = dataobj;
        }
    }

    /**
     * Menu item data event handler that loads the data of the menu item target.
     *
     * @param {Object} args - the notification arguments holding the menu item target.
     * @returns {void}
     * @private
     */
    private onMenuItemData(args: { [key: string]: Object; }): void {
        if (this.parent.activeModule === this.getModuleName()) {
            const liEle: Element = closest(<Element>args.target, 'li');
            this.parent.itemData = this.getTreeData(liEle.getAttribute('data-uid'));
        }
    }

    /**
     * Dragging event handler that expands the collapsed node being dragged over.
     *
     * @param {DragEventArgs} args - the drag arguments holding the drag target.
     * @returns {void}
     * @private
     */
    /* istanbul ignore next */
    private onDragging(args: DragEventArgs): void {
        const ele: Element = closest(args.target, 'li');
        if (ele.classList.contains('e-node-collapsed')) {
            this.isDrag = true;
            const level: number = parseInt(ele.getAttribute('aria-level'), 10);
            this.treeObj.expandAll([ele.getAttribute('data-uid')], level + 1);
            this.isDrag = false;
        }
    }

    /**
     * Drop init event handler that caches the drop target data and path.
     *
     * @param {DragEventArgs} args - the drag arguments holding the drop target.
     * @returns {void}
     * @private
     */
    private onDropInit(args: DragEventArgs): void {
        if (this.parent.targetModule === this.getModuleName()) {
            const dropLi: Element = closest(args.target, 'li');
            this.parent.dropData = this.getTreeData(dropLi)[0];
            this.parent.dropPath = this.getDropPath(dropLi, getValue('name', this.parent.dropData));
        }
    }

    /**
     * For internal use only - Get the module name.
     *
     * @returns {string} - returns the module name.
     * @private
     */
    private getModuleName(): string {
        return 'navigationpane';
    }

    /**
     * Detaches every handler and destroys the underlying tree control.
     *
     * @returns {void}
     */
    public destroy(): void {
        if (this.parent.isDestroyed) { return; }
        this.removeEventListener();
        if (this.treeObj) {
            this.unWireEvents();
            this.treeObj.destroy();
        }
    }

    /**
     * Wires the keyboard interactions of the tree.
     *
     * @returns {void}
     * @private
     */
    private wireEvents(): void {
        this.keyboardModule = new KeyboardEvents(
            this.treeObj.element,
            {
                keyAction: this.keyDown.bind(this),
                keyConfigs: this.keyConfigs,
                eventName: 'keydown'
            }
        );
    }

    /**
     * Unwires the keyboard interactions of the tree.
     *
     * @returns {void}
     * @private
     */
    private unWireEvents(): void {
        this.keyboardModule.destroy();
    }

    /**
     * Tree key press event handler that records a keyboard originated open action.
     *
     * @param {NodeKeyPressEventArgs} args - the tree key press arguments.
     * @returns {void}
     * @private
     */
    private onTreeKeyPress(args: NodeKeyPressEventArgs): void {
        const action: string = args.event && (args.event as KeyboardEventArgs).action;
        if (action === 'enter') {
            this.isKeyTriggered = true;
        }
    }

    /**
     * Keyboard handler of the navigation pane covering delete, escape, rename,
     * download and clipboard shortcuts.
     *
     * @param {KeyboardEventArgs} e - the keyboard event arguments.
     * @returns {void}
     * @private
     */
    /* istanbul ignore next */
    private keyDown(e: KeyboardEventArgs): void {
        const action: string = e.action;
        switch (action) {
        case 'altEnter':
            this.parent.notify(events.detailsInit, {});
            GetDetails(this.parent, [], this.parent.path, 'details');
            break;
        case 'esc':
            removeActive(this.parent);
            break;
        case 'del':
            this.deleteActiveNode();
            break;
        case 'ctrlC':
            copyFiles(this.parent);
            break;
        case 'ctrlV':
            this.parent.folderPath = '';
            pasteHandler(this.parent);
            break;
        case 'ctrlX':
            cutFiles(this.parent);
            break;
        case 'shiftF10':
            this.downloadActiveNode();
            break;
        case 'f2':
            this.renameActiveNode();
            break;
        }
    }

    /**
     * Deletes the folder that currently has the active state, after the access has
     * been verified.
     *
     * @returns {void}
     * @private
     */
    private deleteActiveNode(): void {
        if (this.parent.pathId[0] === this.activeNode.getAttribute('data-uid')) { return; }
        this.updateItemData();
        if (!hasEditAccess(this.parent.itemData[0])) {
            createDeniedDialog(this.parent, this.parent.itemData[0], events.permissionEdit);
        } else {
            this.removeNodes = [];
            createDialog(this.parent, 'Delete');
        }
    }

    /**
     * Downloads the selected folder after the access has been verified.
     *
     * @returns {void}
     * @private
     */
    private downloadActiveNode(): void {
        this.updateItemData();
        if (!hasDownloadAccess(this.parent.itemData[0])) {
            createDeniedDialog(this.parent, this.parent.itemData[0], events.permissionDownload);
            return;
        }
        if (this.parent.selectedItems.length !== 0) {
            this.doDownload();
        }
    }

    /**
     * Opens the rename dialog for the selected folder after the access has been verified.
     *
     * @returns {void}
     * @private
     */
    private renameActiveNode(): void {
        if (this.parent.selectedItems.length !== 0) { return; }
        const data: Object = this.getTreeData(this.treeObj.selectedNodes[0])[0];
        if (!hasEditAccess(data)) {
            createDeniedDialog(this.parent, data, events.permissionEdit);
        } else {
            this.updateRenameData();
            createDialog(this.parent, 'Rename');
        }
    }

    /**
     * Reads the data of a tree node, defaulting the `hasChild` flag of every leaf so
     * that the tree renders them without an expander.
     *
     * @param {string | Element} args - identifier or element of the node to read.
     * @returns {Object[]} the data bound to the node.
     * @private
     */
    private getTreeData(args: string | Element): object[] {
        const data: object[] = this.treeObj.getTreeData(args);
        for (let i: number = 0; i < data.length; i++) {
            if (isNOU(getValue('hasChild', data[i as number]))) { setValue('hasChild', false, data[i as number]); }
        }
        return data;
    }

    /**
     * Refreshes the item data and the current item text used by the rename dialog.
     *
     * @returns {void}
     * @private
     */
    private updateRenameData(): void {
        this.updateItemData();
        this.parent.currentItemText = getValue('name', this.parent.itemData[0]);
    }

    /**
     * Refreshes the item data from the selected node.
     *
     * @returns {void}
     * @private
     */
    private updateItemData(): void {
        const data: Object = this.getTreeData(this.treeObj.selectedNodes[0])[0];
        this.parent.itemData = [data];
        this.parent.isFile = false;
    }

    /**
     * Moves the active path to the parent of the selected node before an action is
     * performed on it.
     *
     * @returns {void}
     * @private
     */
    private updateActionData(): void {
        this.updateItemData();
        const node: HTMLLIElement = select('[data-uid="' + this.parent.pathId[this.parent.pathId.length - 1] + '"]', this.treeObj.element);
        updatePath(node, this.parent.itemData[0], this.parent);
        const newPath: string = getParentPath(this.parent.path);
        this.parent.setProperties({ path: newPath }, true);
        this.parent.pathId.pop();
        this.parent.pathNames.pop();
    }

    /**
     * Downloads the selected folder from its parent path.
     *
     * @returns {void}
     * @private
     */
    /* istanbul ignore next */
    private doDownload(): void {
        const newPath: string = getParentPath(this.parent.path);
        const itemId: string = this.treeObj.selectedNodes[0];
        const name: string = (itemId === this.parent.pathId[0]) ? '' : getValue('name', this.parent.itemData[0]);
        Download(this.parent, newPath, [name]);
    }
}
