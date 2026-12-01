import { createElement, addClass, removeClass, remove, EventHandler, isNullOrUndefined, KeyboardEventArgs, getInstance } from '@syncfusion/ej2-base';
import { closest } from '@syncfusion/ej2-base';
import { PivotFieldList } from '../base/field-list';
import * as cls from '../../common/base/css-constant';
import * as events from '../../common/base/constant';
import { IAction, FieldDropEventArgs, FieldRemoveEventArgs, FieldDragStartEventArgs } from '../../common/base/interface';
import {
    TreeView, NodeClickEventArgs, DragAndDropEventArgs, DrawNodeEventArgs,
    NodeExpandEventArgs, NodeSelectEventArgs, NodeCheckEventArgs,
    NodeKeyPressEventArgs
} from '@syncfusion/ej2-navigations';
import { IFieldOptions, IField, IDataOptions, FieldItemInfo } from '../../base/engine';
import { Dialog } from '@syncfusion/ej2-popups';
import { MaskedTextBox, MaskChangeEventArgs, TextBox } from '@syncfusion/ej2-inputs';
import { PivotUtil } from '../../base/util';
import { IOlapField } from '../../base/olap/engine';
import { PivotView } from '../../pivotview/base/pivotview';
import { buildFolderTree, filterFolderTree, isNestedFolderMode, parseFolderPath, IFolderTree, IFolderField } from './field-folder';
import { DataManager, Predicate, Query } from '@syncfusion/ej2-data';

/**
 * Module to render Field List
 */
/** @hidden */
export class TreeViewRenderer implements IAction {
    /** @hidden */
    public parent: PivotFieldList;
    /** @hidden */
    public fieldTable: TreeView;

    private parentElement: HTMLElement;
    private fieldDialog: Dialog;
    private treeViewElement: HTMLElement;
    private editorSearch: MaskedTextBox;
    private selectedNodes: string[] = [];
    private fieldListSort: string;
    private fieldSearch: TextBox;
    private nonSearchList: HTMLElement[];
    private isSearching: boolean = false;
    private parentIDs: string[] = [];
    private isSpaceKey: boolean = false;
    private isFolderSearching: boolean = false;
    private reportedOlapFolders: { [name: string]: boolean } = {};
    private folderTree: IFolderTree;
    private olapFieldListData: { [key: string]: Object }[] = [];

    /** Constructor for render module
     *
     * @param {PivotFieldList} parent - Instance of field list.
     */
    constructor(parent: PivotFieldList) {
        this.parent = parent;
        this.addEventListener();
    }
    /**
     * Initialize the field list tree rendering
     *
     * @param {number} axis - Axis position.
     * @returns {void}
     * @private
     */
    public render(axis?: number): void {
        this.parentElement = this.parent.dialogRenderer.parentElement;
        this.fieldListSort = this.parent.pivotGridModule ?
            this.parent.pivotGridModule.defaultFieldListOrder : this.parent.defaultFieldListOrder;
        this.fieldListSort = this.fieldListSort === 'Ascending' ? 'Ascend' :
            this.fieldListSort === 'Descending' ? 'Descend' : 'None';
        if (!this.parent.isAdaptive) {
            const fieldTable: Element = createElement('div', {
                className: cls.FIELD_TABLE_CLASS + ' ' + (this.parent.dataType === 'olap' ? cls.OLAP_FIELD_TABLE_CLASS : '')
            });
            const treeHeader: HTMLElement = createElement('div', {
                className: cls.FIELD_HEADER_CLASS,
                attrs: { title: this.parent.localeObj.getConstant('allFields') }
            });
            treeHeader.innerText = this.parent.localeObj.getConstant('allFields');
            const treeOuterDiv: HTMLElement = createElement('div', {
                className: cls.FIELD_LIST_TREE_OUTER_DIV_CLASS + ' ' + cls.TREE_CONTAINER
            });
            this.treeViewElement = createElement('div', {
                id: this.parent.element.id + '_TreeView',
                className: cls.FIELD_LIST_CLASS + ' ' + (this.parent.dataType === 'olap' ? cls.OLAP_FIELD_LIST_CLASS : '')
            });
            const fieldHeaderWrappper: Element = createElement('div', { className: cls.FIELD_HEADER_CONTAINER_CLASS });
            fieldHeaderWrappper.appendChild(treeHeader);
            fieldTable.appendChild(fieldHeaderWrappper);
            this.updateSortElements(fieldHeaderWrappper);
            if (this.parent.enableFieldSearching) {
                const searchWrapper: HTMLElement = createElement('div', {
                    id: this.parent.element.id + '_SearchDiv', attrs: { 'tabindex': '-1' },
                    className: cls.FIELD_LIST_SEARCH_CLASS
                });
                const searchInput: HTMLInputElement = createElement('input', { attrs: { 'type': 'text' } }) as HTMLInputElement;
                searchWrapper.appendChild(searchInput);
                this.fieldSearch = new TextBox({
                    placeholder: this.parent.localeObj.getConstant('search'),
                    enableRtl: this.parent.enableRtl,
                    locale: this.parent.locale,
                    cssClass: cls.FIELD_LIST_SEARCH_INPUT_CLASS + (this.parent.cssClass ? (' ' + this.parent.cssClass) : ''),
                    input: this.textChange.bind(this),
                    showClearButton: true
                });
                this.fieldSearch.isStringTemplate = true;
                this.fieldSearch.appendTo(searchInput);
                this.fieldSearch.addIcon('append', cls.FIELD_LIST_SEARCH_ICON_CLASS + ' ' + cls.ICON);
                const promptDiv: HTMLElement = createElement('div', {
                    className: cls.EMPTY_MEMBER_CLASS + ' ' + cls.ICON_DISABLE
                });
                promptDiv.innerText = this.parent.localeObj.getConstant('noMatches');
                fieldTable.appendChild(searchWrapper);
                fieldTable.appendChild(promptDiv);
            }
            treeOuterDiv.appendChild(this.treeViewElement);
            fieldTable.appendChild(treeOuterDiv);
            this.parentElement.appendChild(fieldTable);
            if (this.parent.renderMode === 'Fixed') {
                const centerDiv: Element = createElement('div', { className: cls.STATIC_CENTER_DIV_CLASS });
                const axisHeader: HTMLElement = createElement('div', {
                    className: cls.STATIC_CENTER_HEADER_CLASS
                });
                axisHeader.innerText = this.parent.localeObj.getConstant('centerHeader');
                this.parentElement.appendChild(centerDiv);
                this.parentElement.appendChild(axisHeader);
            }
            this.renderTreeView();
        } else {
            this.renderTreeDialog(axis);
        }
    }
    private updateSortElements(headerWrapper: Element): void {
        const options: { [key: string]: string } = { 'None': 'sortNone', 'Ascend': 'sortAscending', 'Descend': 'sortDescending' };
        const keys: string[] = Object.keys(options);
        for (const option of keys) {
            const spanElement: Element = createElement('span', {
                attrs: {
                    'tabindex': '0',
                    'aria-disabled': 'false',
                    'aria-label': 'Sort ' + option,
                    'data-sort': option,
                    'title': this.parent.localeObj.getConstant(options[option as string]),
                    'role': 'button'
                },
                className: cls.ICON + ' ' + 'e-sort-' + option.toLowerCase() + ' ' +
                    (this.fieldListSort === option ? 'e-selected' : '')
            });
            headerWrapper.appendChild(spanElement);
            this.unWireFieldListEvent(spanElement);
            this.wireFieldListEvent(spanElement);
        }
    }
    private renderTreeView(): void {
        this.fieldTable = new TreeView({
            fields: { dataSource: this.getTreeData(), id: 'id', text: 'caption', isChecked: 'isSelected', parentID: 'pid', iconCss: 'spriteCssClass' },
            nodeChecked: this.nodeChecked.bind(this),
            nodeClicked: this.nodeStateChange.bind(this),
            keyPress: this.nodeStateChange.bind(this),
            cssClass: cls.FIELD_LIST_TREE_CLASS + (this.parent.cssClass ? (' ' + this.parent.cssClass) : ''),
            showCheckBox: true,
            allowDragAndDrop: true,
            sortOrder: 'None',
            loadOnDemand: this.parent.dataType === 'olap' ? false : (this.parent.enableFieldSearching ? false : true),
            enableRtl: this.parent.enableRtl,
            locale: this.parent.locale,
            enableHtmlSanitizer: this.parent.enableHtmlSanitizer,
            nodeDragStart: this.dragStart.bind(this),
            nodeDragStop: this.dragStop.bind(this),
            drawNode: this.updateTreeNode.bind(this),
            nodeExpanding: this.updateNodeIcon.bind(this),
            nodeExpanded: this.folderExpandChange.bind(this, true),
            nodeCollapsed: this.folderCollapsed.bind(this),
            nodeSelected: (args: NodeSelectEventArgs) => {
                removeClass([args.node], 'e-active');
                args.cancel = true;
            }
        });
        this.treeViewElement.innerHTML = '';
        this.fieldTable.isStringTemplate = true;
        this.fieldTable.isAngular = this.parent.isModalDialog;
        this.fieldTable.appendTo(this.treeViewElement);
        const dragEle: HTMLElement = this.parent.renderMode === 'Fixed' ? this.parent.element : this.parentElement;
        if (!isNullOrUndefined(dragEle.querySelector('.' + cls.FIELD_LIST_CLASS))) {
            (getInstance(dragEle.querySelector('.' + cls.FIELD_LIST_CLASS) as HTMLElement, TreeView) as TreeView)['dragObj']
                .enableAutoScroll = false;
        }
    }
    private folderCollapsed(args: NodeExpandEventArgs): void {
        this.updateNodeIcon(args);
        this.folderExpandChange(false, args);
    }
    private folderExpandChange(expanded: boolean, args: NodeExpandEventArgs): void {
        if (this.parent.dataType !== 'pivot' || this.isFolderSearching || !args.node) {
            return;
        }
        const id: string = args.node.getAttribute('data-uid');
        if (id && this.folderTree && this.folderTree.folderFields[id as string]) {
            if (expanded) {
                this.parent.expandedFolders[id as string] = true;
            } else {
                delete this.parent.expandedFolders[id as string];
            }
        }
    }
    private updateNodeIcon(args: NodeExpandEventArgs): void {
        if (this.parent.dataType === 'olap') {
            if (args.node && args.node.querySelector('.e-list-icon') &&
                (args.node.querySelector('.e-list-icon').className.indexOf('e-folderCDB-icon') > -1)) {
                const node: HTMLElement = args.node.querySelector('.e-list-icon');
                removeClass([node], 'e-folderCDB-icon');
                addClass([node], 'e-folderCDB-open-icon');
            } else if (args.node && args.node.querySelector('.e-list-icon') &&
                (args.node.querySelector('.e-list-icon').className.indexOf('e-folderCDB-open-icon') > -1)) {
                const node: HTMLElement = args.node.querySelector('.e-list-icon');
                removeClass([node], 'e-folderCDB-open-icon');
                addClass([node], 'e-folderCDB-icon');
            }
        }
    }
    private updateTreeNode(args: DrawNodeEventArgs): void {
        let allowDrag: boolean = false;
        if (this.parent.dataType === 'olap') {
            allowDrag = this.updateOlapTreeNode(args);
        } else {
            if (args.nodeData.hasChildren) {
                allowDrag = false;
                (args.node.querySelector('.' + cls.CHECKBOX_CONTAINER) as HTMLElement).style.display = 'none';
                addClass([args.node], cls.FIELD_TREE_PARENT);
            }
            else {
                allowDrag = true;
            }
        }
        if (args.nodeData.isFolder) {
            this.renderFolderNode(args);
        }
        if (!isNullOrUndefined(args.nodeData.pid)) {
            addClass([args.node], cls.FIELD_TREE_CHILD);
        }
        const liTextElement: HTMLElement = args.node.querySelector('.' + cls.TEXT_CONTENT_CLASS);
        if (args.node.querySelector('.e-list-icon') && liTextElement) {
            const liIconElement: HTMLElement = args.node.querySelector('.e-list-icon');
            liTextElement.insertBefore(liIconElement, args.node.querySelector('.e-list-text'));
        }
        if (allowDrag && !this.parent.isAdaptive) {
            const field: FieldItemInfo = PivotUtil.getFieldInfo(args.nodeData.id as string, this.parent);
            allowDrag = false;
            const dragElement: Element = createElement('span', {
                attrs: {
                    'tabindex': '-1',
                    title: (field.fieldItem ? field.fieldItem.allowDragAndDrop ?
                        this.parent.localeObj.getConstant('drag') : '' : this.parent.localeObj.getConstant('drag')),
                    'aria-disabled': 'false'
                },
                className: cls.ICON + ' ' + cls.DRAG_CLASS + ' ' + (field.fieldItem && (
                    isNullOrUndefined(field.fieldItem.allowDragAndDrop) || field.fieldItem.allowDragAndDrop
                ) ? '' : cls.DRAG_DISABLE_CLASS)
            });
            if (args.node.querySelector('.' + cls.CHECKBOX_CONTAINER) &&
                !args.node.querySelector('.cls.DRAG_CLASS') && liTextElement) {
                liTextElement.insertBefore(dragElement, args.node.querySelector('.' + cls.CHECKBOX_CONTAINER));
            }
        }
        if (args.node.querySelector('.' + cls.NODE_CHECK_CLASS)) {
            addClass([args.node.querySelector('.' + cls.LIST_TEXT_CLASS)], cls.LIST_SELECT_CLASS);
        }
        if (this.parent.enableFieldSearching && this.isSearching && this.parent.dataType === 'pivot') {
            const liElement: HTMLElement = args.node;
            for (let i: number = 0; i < this.nonSearchList.length; i++) {
                if (liElement.textContent === this.nonSearchList[i as number].textContent) {
                    addClass([liElement], cls.ICON_DISABLE);
                    break;
                }
                else {
                    if (liElement.innerText === this.nonSearchList[i as number].textContent) {
                        addClass([liElement], cls.ICON_DISABLE);
                        break;
                    }
                }
            }
        }
    }
    private renderFolderNode(args: DrawNodeEventArgs): void {
        const text: HTMLElement = args.node.querySelector('.' + cls.TEXT_CONTENT_CLASS);
        const state: string = args.nodeData.folderState as string;
        if (text && !text.querySelector('.e-pivot-folder-state')) {
            text.insertBefore(createElement('span', {
                className: 'e-pivot-folder-state e-pivot-folder-' + state,
                attrs: { 'aria-hidden': 'true' }
            }), text.querySelector('.e-list-text'));
        }
        args.node.setAttribute('aria-description', state === 'all' ? 'All fields selected' :
            state === 'some' ? 'Some fields selected' : 'No fields selected');
    }
    private refreshFolderStates(): void {
        if (!this.folderTree || !this.fieldTable || !this.treeViewElement) {
            return;
        }
        for (const folderId of Object.keys(this.folderTree.folderFields)) {
            const li: HTMLElement = this.treeViewElement.querySelector('[data-uid="' + folderId + '"]');
            if (!li) {
                continue;
            }
            const ids: string[] = this.folderTree.folderFields[folderId as string];
            let count: number = 0;
            for (const id of ids) {
                if (this.parent.pivotFieldList[id as string] && this.parent.pivotFieldList[id as string].isSelected) {
                    count++;
                }
            }
            const state: string = count === 0 ? 'none' : (count === ids.length ? 'all' : 'some');
            const indicator: HTMLElement = li.querySelector('.e-pivot-folder-state');
            if (indicator) {
                indicator.className = 'e-pivot-folder-state e-pivot-folder-' + state;
            }
            li.setAttribute('aria-description', state === 'all' ? 'All fields selected' :
                state === 'some' ? 'Some fields selected' : 'No fields selected');
        }
    }
    private getNestedFolderData(sortOrder: string, fieldSet: { [key: string]: { isSelected?: boolean } }): { [key: string]: Object }[] {
        const fields: IFolderField[] = [];
        for (const key of Object.keys(this.parent.pivotFieldList || {})) {
            const member: IField = this.parent.pivotFieldList[key as string];
            fields.push({ id: member.id, pid: member.pid, caption: member.caption,
                isSelected: fieldSet ? fieldSet[key as string].isSelected : member.isSelected });
        }
        if (!isNestedFolderMode(fields)) {
            this.folderTree = undefined;
            return undefined;
        }
        this.folderTree = buildFolderTree(fields, sortOrder);
        for (const invalid of this.folderTree.invalid) {
            this.parent.actionObj.actionName = events.folderPathError;
            this.parent.actionFailureMethod(new Error('Invalid folder path "' + invalid[1] + '" for field "' + invalid[0] + '".'));
        }
        for (const folderId of Object.keys(this.parent.expandedFolders)) {
            if (!this.folderTree.folderFields[folderId as string]) {
                delete this.parent.expandedFolders[folderId as string];
            }
        }
        for (const node of this.folderTree.data) {
            if (node.isFolder && this.parent.expandedFolders[node.id as string]) {
                node.expanded = true;
            }
        }
        return this.folderTree.data;
    }
    private updateOlapTreeNode(args: DrawNodeEventArgs): boolean {
        let allowDrag: boolean = false;
        if (this.parent.dataType === 'olap') {
            if (args.node && args.node.querySelector('.e-calcMemberGroupCDB,.e-measureGroupCDB-icon,.e-folderCDB-icon,.e-folderCDB-open-icon,.e-dimensionCDB-icon,.e-kpiCDB-icon')) {
                (args.node.querySelector('.' + cls.CHECKBOX_CONTAINER) as HTMLElement).style.display = 'none';
            }
            if (args.node && args.node.querySelector('.e-list-icon') &&
                (args.node.querySelector('.e-list-icon').className.indexOf('e-level-members') > -1)) {
                if (this.parent.isAdaptive) {
                    (args.node.querySelector('.' + cls.CHECKBOX_CONTAINER) as HTMLElement).style.display = 'none';
                } else {
                    (args.node.querySelector('.' + cls.CHECKBOX_CONTAINER) as HTMLElement).style.visibility = 'hidden';
                }
            }
            if (args.node && (args.node.querySelector('.e-hierarchyCDB-icon,.e-attributeCDB-icon,.e-namedSetCDB-icon') ||
                args.node.querySelector('.e-measure-icon,.e-kpiGoal-icon,.e-kpiStatus-icon,.e-kpiTrend-icon,.e-kpiValue-icon') ||
                args.node.querySelector('.e-calc-measure-icon,.e-calc-dimension-icon'))) {
                if (args.node.querySelector('.e-measure-icon')) {
                    (args.node.querySelector('.e-list-icon') as HTMLElement).style.display = 'none';
                    allowDrag = true;
                } else {
                    allowDrag = true;
                }
            }
        } else {
            allowDrag = true;
        }
        return allowDrag;
    }
    private renderTreeDialog(axis?: number): void {
        const fieldListDialog: HTMLElement = createElement('div', {
            id: this.parent.element.id + '_FieldListTreeView',
            className: cls.ADAPTIVE_FIELD_LIST_DIALOG_CLASS + ' ' + (this.parent.dataType === 'olap' ? 'e-olap-editor-dialog' : '')
        });
        this.parentElement.appendChild(fieldListDialog);
        this.fieldDialog = new Dialog({
            animationSettings: { effect: 'Fade' },
            allowDragging: false,
            header: this.parent.localeObj.getConstant('adaptiveFieldHeader'),
            content: this.createTreeView(this.getTreeData(axis)),
            isModal: true,
            visible: true,
            showCloseIcon: false,
            enableRtl: this.parent.enableRtl,
            enableHtmlSanitizer: this.parent.enableHtmlSanitizer,
            locale: this.parent.locale,
            width: '320px',
            height: '350px',
            position: { X: 'center', Y: 'center' },
            buttons: [{
                click: this.closeTreeDialog.bind(this),
                isFlat: false,
                buttonModel: {
                    cssClass: cls.CANCEL_BUTTON_CLASS + (this.parent.cssClass ? (' ' + this.parent.cssClass) : ''), content: this.parent.localeObj.getConstant('cancel')
                }
            }, {
                click: this.onFieldAdd.bind(this),
                isFlat: false,
                buttonModel: {
                    cssClass: cls.OK_BUTTON_CLASS + (this.parent.cssClass ? (' ' + this.parent.cssClass) : ''), content: this.parent.localeObj.getConstant('add'),
                    isPrimary: true
                }
            }],
            closeOnEscape: false,
            cssClass: this.parent.cssClass,
            close: this.closeTreeDialog.bind(this),
            target: closest(this.parentElement, '.' + cls.WRAPPER_CLASS) as HTMLElement
        });
        this.fieldDialog.isStringTemplate = true;
        this.fieldDialog.isAngular = this.parent.isModalDialog;
        this.fieldDialog.appendTo(fieldListDialog);
        // this.fieldDialog.element.querySelector('.e-dlg-header').innerText = this.parent.localeObj.getConstant('adaptiveFieldHeader');
    }

    private createTreeView(treeData: { [key: string]: Object }[]): HTMLElement {
        const editorTreeWrapper: HTMLElement = createElement('div', {
            id: this.parent.element.id + 'EditorDiv',
            className: cls.EDITOR_TREE_WRAPPER_CLASS
        });
        const searchWrapper: HTMLElement = createElement('div', {
            id: this.parent.element.id + '_SearchDiv', attrs: { 'tabindex': '-1' },
            className: cls.EDITOR_SEARCH_WRAPPER_CLASS
        });
        const editorSearch: HTMLInputElement = createElement('input', { attrs: { 'type': 'text' } }) as HTMLInputElement;
        searchWrapper.appendChild(editorSearch);
        const treeOuterDiv: HTMLElement = createElement('div', { className: cls.FIELD_LIST_TREE_OUTER_DIV_CLASS });
        const treeViewContainer: HTMLElement = createElement('div', {
            className: cls.EDITOR_TREE_CONTAINER_CLASS + ' ' + (this.parent.dataType === 'olap' ? 'e-olap-field-list-tree' : '')
        });
        editorTreeWrapper.appendChild(searchWrapper);
        this.editorSearch = new MaskedTextBox({
            showClearButton: true,
            placeholder: this.parent.localeObj.getConstant('search'),
            enableRtl: this.parent.enableRtl,
            locale: this.parent.locale,
            cssClass: cls.EDITOR_SEARCH_CLASS + (this.parent.cssClass ? (' ' + this.parent.cssClass) : ''),
            change: this.textChange.bind(this)
        });
        this.editorSearch.isStringTemplate = true;
        this.editorSearch.appendTo(editorSearch);
        const promptDiv: HTMLElement = createElement('div', {
            className: cls.EMPTY_MEMBER_CLASS + ' ' + cls.ICON_DISABLE
        });
        promptDiv.innerText = this.parent.localeObj.getConstant('noMatches');
        editorTreeWrapper.appendChild(promptDiv);
        treeOuterDiv.appendChild(treeViewContainer);
        editorTreeWrapper.appendChild(treeOuterDiv);
        this.fieldTable = new TreeView({
            fields: { dataSource: treeData, id: 'id', text: 'caption', isChecked: 'isSelected', parentID: 'pid', iconCss: 'spriteCssClass' },
            showCheckBox: true,
            loadOnDemand: this.parent.dataType === 'olap' ? false : true,
            sortOrder: this.parent.dataType === 'olap' ? 'None' : 'Ascending',
            enableRtl: this.parent.enableRtl,
            locale: this.parent.locale,
            enableHtmlSanitizer: this.parent.enableHtmlSanitizer,
            cssClass: this.parent.cssClass,
            nodeChecked: this.nodeChecked.bind(this),
            nodeClicked: this.addNode.bind(this),
            keyPress: this.addNode.bind(this),
            drawNode: this.updateTreeNode.bind(this),
            nodeExpanding: this.updateNodeIcon.bind(this),
            nodeCollapsed: this.updateNodeIcon.bind(this),
            nodeSelected: (args: NodeSelectEventArgs) => {
                removeClass([args.node], 'e-active');
                args.cancel = true;
            }
        });
        this.fieldTable.isStringTemplate = true;
        this.fieldTable.isAngular = this.parent.isModalDialog;
        this.fieldTable.appendTo(treeViewContainer);
        return editorTreeWrapper;
    }

    private textChange(e: MaskChangeEventArgs): void {
        if (this.parent.dataType === 'olap') {
            if (e.value === '') {
                this.fieldTable.fields.dataSource = this.olapFieldListData;
                setTimeout(() => {
                    this.fieldTable.collapseAll();
                });
                this.isSearching = false;
                this.promptVisibility(false);
            } else {
                this.fieldTable.fields.dataSource = this.performeSearching(e.value) as { [key: string]: Object; }[];
                setTimeout(() => {
                    this.fieldTable.expandAll();
                });
                this.isSearching = true;
                this.promptVisibility(this.fieldTable.fields.dataSource.length === 0);
            }
        } else if (this.folderTree) {
            this.searchFolders(e.value);
        } else {
            this.parent.pivotCommon.eventBase.searchTreeNodes(e, this.fieldTable, true);
            const liList: HTMLElement[] = [].slice.call(this.fieldTable.element.querySelectorAll('li')) as HTMLElement[];
            const disabledList: HTMLElement[] = [].slice.call(this.fieldTable.element.querySelectorAll('li.' + cls.ICON_DISABLE)) as HTMLElement[];
            this.promptVisibility(liList.length === disabledList.length);
            this.isSearching = disabledList.length > 0 ? true : false;
            this.nonSearchList = disabledList;
        }
    }

    private searchFolders(term: string): void {
        let data: { [key: string]: Object }[];
        if (term === '') {
            this.isFolderSearching = false;
            data = this.getNestedFolderData(this.fieldListSort, undefined);
        } else {
            this.isFolderSearching = true;
            const result: { data: { [key: string]: Object }[]; expanded: string[] } = filterFolderTree(this.folderTree, term);
            data = result.data;
            for (const node of data) {
                node.expanded = result.expanded.indexOf(node.id as string) > -1;
            }
        }
        this.fieldTable.fields = {
            dataSource: data, id: 'id', text: 'caption', isChecked: 'isSelected', parentID: 'pid', iconCss: 'spriteCssClass'
        };
        this.fieldTable.dataBind();
        this.promptVisibility(data.length === 0);
    }

    private promptVisibility(isPromptVisible: boolean): void {
        let promptDiv: HTMLElement;
        let treeOuterDiv: HTMLElement;
        if (this.parent.isAdaptive) {
            promptDiv = this.fieldDialog.element.querySelector('.' + cls.EMPTY_MEMBER_CLASS);
        }
        else {
            promptDiv = this.parentElement.querySelector('.' + cls.EMPTY_MEMBER_CLASS);
            treeOuterDiv = this.parentElement.querySelector('.' + cls.TREE_CONTAINER);
        }
        if (isPromptVisible) {
            removeClass([promptDiv], cls.ICON_DISABLE);
            if (!this.parent.isAdaptive) {
                addClass([treeOuterDiv], cls.ICON_DISABLE);
                removeClass([promptDiv], cls.FIELD_LIST_TREE_OUTER_DIV_SEARCH_CLASS);
            }
        } else {
            addClass([promptDiv], cls.ICON_DISABLE);
            if (!this.parent.isAdaptive) {
                removeClass([treeOuterDiv], cls.ICON_DISABLE);
                addClass([promptDiv], cls.FIELD_LIST_TREE_OUTER_DIV_SEARCH_CLASS);
            }
        }
    }

    private performeSearching(searchValue: string): Object[] {
        const dataManager: DataManager = new DataManager(this.olapFieldListData);
        const filteredList: Object[] = dataManager.executeLocal(
            new Query().where(new Predicate(this.fieldTable.fields.text, 'contains', searchValue, true))
        );
        const predicates: Predicate[] = [];
        const filterId: Set<string | number> = new Set<number | string>();
        filteredList.forEach((item: { [key: string]: Object; }) => {
            if (item) {
                let parentItems: Object[] = [];
                let childItems: Object[] = [];
                if (item['pid']) {
                    parentItems = this.getParentItems(dataManager, 'id', item['pid'] as string | number);
                }
                if (item['hasChildren'] ) {
                    childItems = dataManager.executeLocal(
                        new Query().where('pid', 'equal', item['id'] as string | number, false)
                    ) as { [key: string]: Object }[];
                }
                const filteredItem: Object[] = parentItems.concat([item]).concat(childItems);
                filteredItem.forEach((child: { [key: string]: Object; }) => {
                    const childId: string | number = child['id'] as string | number;
                    if (!filterId.has(childId)) {
                        filterId.add(childId);
                        predicates.push(new Predicate('id', 'equal', childId, false));
                    }
                });
            }
        });
        return predicates.length > 0 ? dataManager.executeLocal(new Query().where(Predicate.or(...predicates))) : [];
    }

    private getParentItems(dataManager: DataManager, key: string, value: string | number): { [key: string]: Object }[] {
        let parentItems: { [key: string]: Object }[] = dataManager.executeLocal(
            new Query().where(key, 'equal', value, false)
        ) as { [key: string]: Object }[];
        if (parentItems && parentItems[0] && parentItems[0]['pid']) {
            parentItems = this.getParentItems(dataManager, key, parentItems[0]['pid'] as string | number).concat(parentItems);
        }
        return parentItems;
    }

    private dragStart(args: DragAndDropEventArgs): void {
        const target: HTMLElement = args.event && args.event.target as HTMLElement;
        if (this.parent.dataType === 'pivot' && args.draggedNode && args.draggedNode.classList.contains(cls.FIELD_TREE_PARENT)) {
            this.parent.isDragging = false;
            args.cancel = true;
            return;
        }
        const fieldInfo: FieldItemInfo = PivotUtil.getFieldInfo(args.draggedNode.getAttribute('data-uid'), this.parent);
        if (fieldInfo.fieldItem && fieldInfo.fieldItem.allowDragAndDrop === false) {
            this.parent.isDragging = false;
            args.cancel = true;
            return;
        }
        if (target && target.closest('.' + cls.CHECKBOX_CONTAINER)) {
            this.parent.isDragging = false;
            args.cancel = true;
            return;
        }
        if (target && target.classList.contains(cls.DRAG_DISABLE_CLASS)) {
            this.parent.isDragging = false;
            args.cancel = true;
            return;
        }
        const dragEventArgs: FieldDragStartEventArgs = {
            fieldName: fieldInfo.fieldName, fieldItem: fieldInfo.fieldItem, axis: fieldInfo.axis,
            dataSourceSettings: this.parent.dataSourceSettings, cancel: false
        };
        const control: PivotView | PivotFieldList = this.parent.isPopupView ? this.parent.pivotGridModule : this.parent;
        control.trigger(events.fieldDragStart, dragEventArgs, (observedArgs: FieldDragStartEventArgs) => {
            if (!observedArgs.cancel) {
                this.parent.isDragging = true;
                addClass([args.draggedNode.querySelector('.' + cls.LIST_TEXT_CLASS)], cls.SELECTED_NODE_CLASS);
                let data: IField;
                if (this.parent.dataType === 'olap') {
                    data = this.parent.olapEngineModule.fieldList[args.draggedNode.getAttribute('data-uid')];
                } else {
                    data = this.parent.engineModule.fieldList[args.draggedNode.getAttribute('data-uid')];
                }
                const axis: string[] = [cls.ROW_AXIS_CLASS, cls.COLUMN_AXIS_CLASS, cls.FILTER_AXIS_CLASS];
                if (data && data.aggregateType === 'CalculatedField') {
                    for (const axisContent of axis) {
                        addClass([this.parentElement.querySelector('.' + axisContent)], cls.NO_DRAG_CLASS);
                    }
                }
                const dragItem: HTMLElement = args.clonedNode;
                if (dragItem && (this.parent.getModuleName() === 'pivotfieldlist' &&
                    this.parent.renderMode) === 'Popup') {
                    dragItem.style.zIndex = (this.parent.dialogRenderer.fieldListDialog.zIndex + 1).toString();
                }
            } else {
                this.parent.isDragging = false;
                args.cancel = true;
            }
        });
    }

    // private getFieldDragEventArgs(dragEventArgs: FieldDragStartEventArgs): FieldDragStartEventArgs | Deferred {
    //     let callbackPromise: Deferred = new Deferred();
    //     let control: PivotView | PivotFieldList = this.parent.isPopupView ? this.parent.pivotGridModule : this.parent;
    //     control.trigger(events.fieldDragStart, dragEventArgs, (observedArgs: FieldDragStartEventArgs) => {
    //         callbackPromise.resolve(observedArgs);
    //     });
    //     return callbackPromise;
    // }

    private dragStop(args: DragAndDropEventArgs): void {
        args.cancel = true;
        this.parent.isDragging = false;
        const axis: string[] = [cls.ROW_AXIS_CLASS, cls.COLUMN_AXIS_CLASS, cls.FILTER_AXIS_CLASS];
        for (const axisElement of axis) {
            removeClass([this.parentElement.querySelector('.' + axisElement)], cls.NO_DRAG_CLASS);
        }
        removeClass([args.draggedNode.querySelector('.' + cls.LIST_TEXT_CLASS)], cls.SELECTED_NODE_CLASS);
        if (this.parent.pivotCommon.filterDialog.dialogPopUp) {
            this.parent.pivotCommon.filterDialog.dialogPopUp.close();
        }
        const fieldName: string = args.draggedNodeData.id.toString();
        if (!this.isNodeDropped(args, fieldName)) { return; }
        const list: { [key: string]: Object } = this.parent.pivotFieldList;
        const selectedNode: { [key: string]: Object } = list[fieldName as string] as { [key: string]: Object };
        this.parent.pivotCommon.dataSourceUpdate.control = this.parent.getModuleName() === 'pivotview' ? this.parent :
            (this.parent.isPopupView && (this.parent as PivotFieldList).pivotGridModule ? (this.parent as PivotFieldList).pivotGridModule
                : this.parent);
        if (this.parent.pivotCommon.nodeStateModified.onStateModified(args, fieldName)) {
            const pivotView: PivotView = this.parent.pivotGridModule || this.parent.staticPivotGridModule;
            if (pivotView && pivotView.toolbarModule && !this.parent.allowDeferLayoutUpdate &&
                !pivotView.pivotDeferLayoutUpdate && pivotView.toolbarModule.action !== 'New' &&
                pivotView.toolbarModule.action !== 'Load' && pivotView.toolbarModule.action !== 'Remove') {
                pivotView.isModified = true;
            }
            if (this.parent.isDeferLayoutUpdate || (this.parent.pivotGridModule && this.parent.pivotGridModule.pivotDeferLayoutUpdate)) {
                selectedNode.isSelected = true;
                this.updateDataSource();
            } else {
                this.parent.updateDataSource();
            }
            const parent: PivotFieldList = this.parent;
            //setTimeout(() => {
            parent.axisFieldModule.render();
            //});
        }
    }
    private isNodeDropped(args: DragAndDropEventArgs, targetID: string): boolean {
        let isDropped: boolean = true;
        if (args.draggedNodeData.isChecked === 'true') {
            const target: HTMLElement = this.getButton(targetID);
            const axisPanel: HTMLElement = closest(target, '.' + cls.DROPPABLE_CLASS) as HTMLElement;
            const droppableElement: HTMLElement = closest(args.target, '.' + cls.DROPPABLE_CLASS) as HTMLElement;
            if (target && axisPanel === droppableElement &&
                !droppableElement.classList.contains(cls.VALUE_AXIS_CLASS)) {
                const pivotButtons: HTMLElement[] = [].slice.call(axisPanel.querySelectorAll('.' + cls.PIVOT_BUTTON_CLASS));
                const dropTarget: HTMLElement = closest(args.target, '.' + cls.PIVOT_BUTTON_WRAPPER_CLASS) as HTMLElement;
                let sourcePosition: number;
                let dropPosition: number = -1;
                for (let i: number = 0, n: number = pivotButtons.length; i < n; i++) {
                    if (pivotButtons[i as number].id === target.id) {
                        sourcePosition = i;
                    }
                    if (dropTarget) {
                        const droppableButton: HTMLElement = dropTarget.querySelector('.' + cls.PIVOT_BUTTON_CLASS) as HTMLElement;
                        if (pivotButtons[i as number].id === droppableButton.id) {
                            dropPosition = i;
                        }
                    }
                }
                if (sourcePosition === dropPosition || (sourcePosition === (pivotButtons.length - 1) && dropPosition === -1)) {
                    const parentElement: HTMLElement = document.getElementById(this.parent.element.id + '_Container');
                    removeClass([].slice.call(parentElement.querySelectorAll('.' + cls.DROP_INDICATOR_CLASS)), cls.INDICATOR_HOVER_CLASS);
                    isDropped = false;
                }
            }
        }
        return isDropped;
    }
    private getButton(fieldName: string): HTMLElement {
        const wrapperElement: HTMLElement = document.getElementById(this.parent.element.id + '_Container');
        const pivotButtons: HTMLElement[] = [].slice.call(wrapperElement.querySelectorAll('.' + cls.PIVOT_BUTTON_CLASS));
        let buttonElement: HTMLElement;
        for (let i: number = 0, n: number = pivotButtons.length; i < n; i++) {
            if (pivotButtons[i as number].getAttribute('data-uid') === fieldName) {
                buttonElement = pivotButtons[i as number];
                break;
            }
        }
        return buttonElement;
    }
    private nodeChecked(args: NodeCheckEventArgs): void {
        if (this.isSpaceKey) {
            const node: HTMLElement = closest(args.node, '.' + cls.TEXT_CONTENT_CLASS) as HTMLElement;
            if (!isNullOrUndefined(node)) {
                const li: HTMLElement = closest(node, 'li') as HTMLElement;
                const id: string = li.getAttribute('data-uid');
                if (this.parent.isAdaptive) {
                    this.addNode(undefined, id, args.action === 'check', node);
                } else {
                    this.nodeStateChange(undefined, id, args.action === 'check', node);
                }
            }
        }
        this.isSpaceKey = false;
    }
    private nodeStateChange(args: NodeKeyPressEventArgs | NodeClickEventArgs, id: string, isChecked: boolean, node: HTMLElement): void {
        node = isNullOrUndefined(node) ? args.node : node;
        id = isNullOrUndefined(id) ? node.getAttribute('data-uid') : id;
        if (this.parent.pivotCommon.filterDialog.dialogPopUp) {
            this.parent.pivotCommon.filterDialog.dialogPopUp.close();
        }
        const list: { [key: string]: Object } = this.parent.pivotFieldList;
        const selectedNode: { [key: string]: Object; } = list[id as string] as { [key: string]: Object };
        const isFolderNode: boolean = isNullOrUndefined(selectedNode) && this.parent.dataType === 'pivot' &&
            ((!!this.folderTree && !!this.folderTree.folderFields[id as string]) ||
            (!!node && node.classList.contains(cls.FIELD_TREE_PARENT)));
        if (isFolderNode) {
            if (isNullOrUndefined(args)) {
                return;
            }
            const target: HTMLElement = args.event && args.event.target as HTMLElement;
            const onToggleIcon: boolean = !!target && !!target.classList &&
                (target.classList.contains(cls.COLLAPSIBLE) || target.classList.contains(cls.EXPANDABLE));
            const action: string = args.event && (args.event as KeyboardEventArgs).action;
            if (!onToggleIcon && (!action || action === 'enter')) {
                if (node.getAttribute('aria-expanded') === 'true') {
                    this.fieldTable.collapseAll([node]);
                } else {
                    this.fieldTable.expandAll([node]);
                }
            }
            return;
        }
        if (!isNullOrUndefined(args)) {
            this.isSpaceKey = (args.event as KeyboardEventArgs).action && (args.event as KeyboardEventArgs).action === 'space';
            if (isNullOrUndefined(selectedNode) || node.classList.contains(cls.ICON_DISABLE) || (args.event.target &&
                ((args.event.target as HTMLElement).classList.contains(cls.COLLAPSIBLE) ||
                (args.event.target as HTMLElement).classList.contains(cls.EXPANDABLE))) ||
                ((args.event as KeyboardEventArgs).action && (args.event as KeyboardEventArgs).action !== 'enter')) {
                return;
            }
            isChecked = false;
            const getNodeDetails: { [key: string]: Object } = this.fieldTable.getNode(node);
            if (args.event && args.event.target &&
                !(args.event.target as HTMLElement).closest('.' + cls.CHECKBOX_CONTAINER)) {
                if (getNodeDetails.isChecked === 'true') {
                    this.fieldTable.uncheckAll([node]);
                    isChecked = false;
                } else {
                    this.fieldTable.checkAll([node]);
                    isChecked = true;
                }
            } else {
                isChecked = getNodeDetails.isChecked === 'true';
            }
        }
        const control: PivotView | PivotFieldList = this.parent.isPopupView ? this.parent.pivotGridModule : this.parent;
        const fieldInfo: FieldItemInfo = PivotUtil.getFieldInfo(id, this.parent);
        const parentNode: Element = node.closest('.' + cls.FIELD_TREE_PARENT);
        if (isChecked) {
            let isMeasureField: boolean = false;
            const isCalculatedField: boolean = selectedNode.type === 'CalculatedField' ||
                selectedNode.aggregateType === 'CalculatedField' || selectedNode.isCalculatedField === true;
            if (selectedNode.type === 'number') {
                isMeasureField = true;
            } else if (this.parent.dataType === 'olap') {
                if (selectedNode.fieldType === 'Measure') {
                    isMeasureField = true;
                } else if (selectedNode.tag && (selectedNode.tag as string).toLowerCase().indexOf('[measures]') > -1) {
                    isMeasureField = true;
                } else if (selectedNode.type === 'CalculatedField' && selectedNode.formula &&
                    (selectedNode.formula as string).toLowerCase().indexOf('measure') > -1) {
                    isMeasureField = true;
                }
            }
            const eventdrop: FieldDropEventArgs = {
                fieldName: id, dropField: fieldInfo.fieldItem,
                dataSourceSettings: PivotUtil.getClonedDataSourceSettings(this.parent.dataSourceSettings),
                dropAxis: isMeasureField ? 'values' : 'rows',
                dropPosition: fieldInfo.position, draggedAxis: 'fieldlist', cancel: false
            };
            control.trigger(events.fieldDrop, eventdrop, (observedArgs: FieldDropEventArgs) => {
                if (!observedArgs.cancel) {
                    addClass([node.querySelector('.' + cls.LIST_TEXT_CLASS)], cls.LIST_SELECT_CLASS);
                    if (parentNode) {
                        addClass([parentNode.querySelector('.' + cls.LIST_TEXT_CLASS)], cls.LIST_SELECT_CLASS);
                    }
                    this.updateSelectedNodes(node, 'check');
                    const addNode: IFieldOptions = this.parent.pivotCommon.dataSourceUpdate.getNewField(id, fieldInfo.fieldItem);
                    if (isCalculatedField && this.parent.dataType === 'pivot') {
                        addNode.type = 'CalculatedField';
                    } else if (isMeasureField && this.parent.dataType === 'pivot') {
                        addNode.type = 'Sum';
                        addNode.instanceId = undefined;
                        PivotUtil.getOrGenerateInstanceId(addNode, this.parent.dataSourceSettings.values.length);
                    }
                    this.updateReportSettings(addNode, observedArgs);
                    this.updateNodeStateChange(id, selectedNode, isChecked);
                } else {
                    this.updateCheckState(selectedNode, 'check');
                }
            });
        } else {
            const removeFieldArgs: FieldRemoveEventArgs = {
                cancel: false, fieldName: id,
                dataSourceSettings: PivotUtil.getClonedDataSourceSettings(this.parent.dataSourceSettings),
                fieldItem: fieldInfo.fieldItem, axis: fieldInfo.axis
            };
            control.trigger(events.fieldRemove, removeFieldArgs, (observedArgs: FieldRemoveEventArgs) => {
                if (!observedArgs.cancel) {
                    removeClass([node.querySelector('.' + cls.LIST_TEXT_CLASS)], cls.LIST_SELECT_CLASS);
                    if (parentNode && isNullOrUndefined(parentNode.querySelector('.' + cls.FIELD_TREE_CHILD + ' .' + cls.NODE_CHECK_CLASS))) {
                        removeClass([parentNode.querySelector('.' + cls.LIST_TEXT_CLASS)], cls.LIST_SELECT_CLASS);
                    }
                    this.updateSelectedNodes(node, 'uncheck');
                    this.parent.pivotCommon.dataSourceUpdate.removeAllFieldInstances(id);
                    if (this.parent.dataType === 'pivot' && this.parent.showValuesButton && this.parent.dataSourceSettings.values.length > 1 &&
                        fieldInfo && fieldInfo.position < this.parent.dataSourceSettings.valueIndex &&
                        ((this.parent.dataSourceSettings.valueAxis === 'row' && fieldInfo.axis === 'rows') ||
                            (this.parent.dataSourceSettings.valueAxis === 'column' && fieldInfo.axis === 'columns'))) {
                        control.setProperties({ dataSourceSettings: { valueIndex: this.parent.dataSourceSettings.valueIndex - 1 } }
                            , true);
                    }
                    if (this.parent.dataType === 'olap' && this.parent.dataSourceSettings.values.length === 0) {
                        this.parent.pivotCommon.dataSourceUpdate.removeFieldFromReport('[Measures]');
                    }
                    this.updateNodeStateChange(id, selectedNode, isChecked);
                } else {
                    this.updateCheckState(selectedNode, 'uncheck');
                }
            });
        }
    }

    private updateReportSettings(newField: IFieldOptions, dropArgs: FieldDropEventArgs): void {
        let dropPosition: number = dropArgs.dropPosition;
        const dropClass: string = dropArgs.dropAxis;
        if (this.parent.dataType === 'pivot' && this.parent.showValuesButton && this.parent.dataSourceSettings.values.length > 1) {
            const dropAxisFields: IFieldOptions[] = (this.parent.dataSourceSettings.valueAxis === 'row' &&
                dropClass === 'rows') ? this.parent.dataSourceSettings.rows : (this.parent.dataSourceSettings.valueAxis === 'column' && dropClass === 'columns') ?
                    this.parent.dataSourceSettings.columns : undefined;
            if (!isNullOrUndefined(dropAxisFields)) {
                if (dropPosition === -1 && this.parent.dataSourceSettings.valueIndex === -1) {
                    this.parent.setProperties({ dataSourceSettings: { valueIndex: dropAxisFields.length } }, true);
                } else if (dropPosition > -1 && dropPosition <= this.parent.dataSourceSettings.valueIndex) {
                    this.parent.setProperties({ dataSourceSettings: { valueIndex: this.parent.dataSourceSettings.valueIndex + 1 } }, true);
                } else if (this.parent.dataSourceSettings.valueIndex > -1 && dropPosition > this.parent.dataSourceSettings.valueIndex) {
                    dropPosition = dropPosition - 1;
                }
            }
        }
        switch (dropClass) {
        case 'filters':
            if (dropPosition !== -1) {
                this.parent.dataSourceSettings.filters.splice(dropPosition, 0, newField);
            } else{
                this.parent.dataSourceSettings.filters.push(newField);
            }
            break;
        case 'rows':
            if (dropPosition !== -1) {
                this.parent.dataSourceSettings.rows.splice(dropPosition, 0, newField);
            } else{
                this.parent.dataSourceSettings.rows.push(newField);
            }
            break;
        case 'columns':
            if (dropPosition !== -1) {
                this.parent.dataSourceSettings.columns.splice(dropPosition, 0, newField);
            } else {
                this.parent.dataSourceSettings.columns.push(newField);
            }
            break;
        case 'values':
            if (dropPosition !== -1) {
                this.parent.dataSourceSettings.values.splice(dropPosition, 0, newField);
            } else {
                this.parent.dataSourceSettings.values.push(newField);
            }
            if (this.parent.dataType === 'olap' && this.parent.olapEngineModule &&
                !(this.parent.olapEngineModule).isMeasureAvail && !(this.parent.dataSourceSettings.values.length > 1)) {
                const measureField: IFieldOptions = {
                    name: '[Measures]', caption: 'Measures', baseField: undefined, baseItem: undefined
                };
                const fieldAxis: IFieldOptions[] = this.parent.dataSourceSettings.valueAxis === 'row' ?
                    this.parent.dataSourceSettings.rows : this.parent.dataSourceSettings.columns;
                fieldAxis.push(measureField);
            }
            break;
        }
    }

    private updateCheckState(selectedNode: { [key: string]: Object }, action: string): void {
        const chkState: NodeListOf<Element> = this.fieldTable.element.querySelectorAll('.' + cls.CHECKBOX_CONTAINER);
        const innerText: NodeListOf<Element> = this.fieldTable.element.querySelectorAll('.e-list-text');
        for (let i: number = 0; i < chkState.length; i++) {
            if (selectedNode.caption === innerText[i as number].textContent) {
                if (action === 'check') {
                    this.fieldTable.uncheckAll([selectedNode['id'] as string]);
                } else {
                    this.fieldTable.checkAll([selectedNode['id'] as string]);
                }
            }
        }
    }

    private updateNodeStateChange(
        id: string, selectedNode: { [key: string]: Object }, isChecked: boolean
    ): void {
        if (this.parent.isDeferLayoutUpdate === false || (this.parent.pivotGridModule &&
            this.parent.pivotGridModule.pivotDeferLayoutUpdate === false)) {
            this.parent.updateDataSource(true);
        } else {
            selectedNode.isSelected = isChecked;
            if (this.parent.dataType === 'olap') {
                this.parent.olapEngineModule.updateFieldlistData(id, isChecked);
            }
            this.updateDataSource();
        }
        this.refreshFolderStates();
        const selectedLi: HTMLElement = this.treeViewElement.querySelector('[data-uid="' + id + '"]');
        selectedLi.focus();
        removeClass([selectedLi], 'e-hover');
        const parent: PivotFieldList = this.parent;
        setTimeout(() => {
            parent.axisFieldModule.render();
        });
    }

    private updateSelectedNodes(li: HTMLElement, state: string): void {
        if (li && li.querySelector('ul')) {
            for (const element of [].slice.call(li.querySelectorAll('li'))) {
                if (state === 'check') {
                    addClass([element.querySelector('.' + cls.LIST_TEXT_CLASS)], cls.LIST_SELECT_CLASS);
                } else {
                    removeClass([element.querySelector('.' + cls.LIST_TEXT_CLASS)], cls.LIST_SELECT_CLASS);
                }
            }
        }
    }

    private updateDataSource(): void {
        if (this.parent.isPopupView) {
            if (this.parent.dataType === 'olap') {
                (this.parent as PivotFieldList).pivotGridModule.olapEngineModule = (this.parent as PivotFieldList).olapEngineModule;
            } else {
                (this.parent as PivotFieldList).pivotGridModule.engineModule = (this.parent as PivotFieldList).engineModule;
            }
            (this.parent as PivotFieldList).pivotGridModule.setProperties(
                { dataSourceSettings: (<{ [key: string]: Object }>this.parent.dataSourceSettings).properties as IDataOptions }, true
            );
            (this.parent as PivotFieldList).pivotGridModule.notify(events.uiUpdate, this);
        } else {
            this.parent.triggerPopulateEvent();
        }
    }

    private addNode(args: NodeKeyPressEventArgs | NodeClickEventArgs, id: string, isChecked: boolean, node: HTMLElement): void {
        node = isNullOrUndefined(node) ? args.node : node;
        id = isNullOrUndefined(id) ? node.getAttribute('data-uid') : id;
        const list: { [key: string]: Object } = this.parent.pivotFieldList;
        const selectedNode: { [key: string]: Object; }  = list[id as string] as { [key: string]: Object };
        if (!isNullOrUndefined(args)) {
            this.isSpaceKey = (args.event as KeyboardEvent).key && (args.event as KeyboardEvent).key === ' ';
            if (isNullOrUndefined(selectedNode) || args.node.classList.contains(cls.ICON_DISABLE) || (args.event.target &&
                ((args.event.target as HTMLElement).classList.contains(cls.COLLAPSIBLE) ||
                (args.event.target as HTMLElement).classList.contains(cls.EXPANDABLE))) ||
                ((args.event as KeyboardEvent).key && (args.event as KeyboardEvent).key !== 'Enter')) {
                return;
            }
            isChecked = false;
            const getNodeDetails: { [key: string]: Object } = this.fieldTable.getNode(args.node);
            if (args.event && args.event.target &&
                !(args.event.target as HTMLElement).classList.contains(cls.CHECK_BOX_FRAME_CLASS)) {
                if (getNodeDetails.isChecked === 'true') {
                    this.fieldTable.uncheckAll([args.node]);
                    isChecked = false;
                } else {
                    this.fieldTable.checkAll([args.node]);
                    isChecked = true;
                }
            } else {
                isChecked = getNodeDetails.isChecked === 'true';
            }
        }
        const fieldInfo: FieldItemInfo = PivotUtil.getFieldInfo(selectedNode.id.toString(), this.parent);
        const control: PivotView | PivotFieldList = this.parent.isPopupView ? this.parent.pivotGridModule : this.parent;
        if (isChecked) {
            const axis: string[] = ['filters', 'columns', 'rows', 'values'];
            const eventdrop: FieldDropEventArgs = {
                fieldName: fieldInfo.fieldName, dropField: fieldInfo.fieldItem,
                dataSourceSettings: PivotUtil.getClonedDataSourceSettings(this.parent.dataSourceSettings),
                dropAxis: axis[this.parent.dialogRenderer.adaptiveElement.selectedItem], draggedAxis: 'fieldlist', cancel: false
            };
            control.trigger(events.fieldDrop, eventdrop, (observedArgs: FieldDropEventArgs) => {
                if (!observedArgs.cancel) {
                    this.selectedNodes.push(selectedNode.id.toString());
                } else {
                    this.updateCheckState(selectedNode, 'check');
                }
            });
        } else {
            const removeFieldArgs: FieldRemoveEventArgs = {
                cancel: false, fieldName: fieldInfo.fieldName,
                dataSourceSettings: PivotUtil.getClonedDataSourceSettings(this.parent.dataSourceSettings),
                fieldItem: fieldInfo.fieldItem, axis: fieldInfo.axis
            };
            control.trigger(events.fieldRemove, removeFieldArgs, (observedArgs: FieldRemoveEventArgs) => {
                if (!observedArgs.cancel) {
                    let count: number = this.selectedNodes.length;
                    while (count--) {
                        if (this.selectedNodes[count as number] === selectedNode.id.toString()) {
                            this.selectedNodes.splice(count, 1);
                            break;
                        }
                    }
                } else {
                    this.updateCheckState(selectedNode, 'uncheck');
                }
            });
        }
    }

    private refreshTreeView(): void {
        if (this.fieldTable) {
            const treeData: { [key: string]: Object }[] = this.getUpdatedData();
            this.fieldTable.fields = {
                dataSource: treeData, id: 'id', text: 'caption', isChecked: 'isSelected', parentID: 'pid', iconCss: 'spriteCssClass'
            };
            this.fieldTable.dataBind();
        }
    }

    private getUpdatedData(): { [key: string]: Object }[] {
        const treeData: { [key: string]: Object }[] = this.getTreeData();
        if (this.folderTree) {
            this.fieldTable.sortOrder = 'None';
            return treeData;
        }
        const expandedNodes: string[] = this.fieldTable.expandedNodes;
        this.updateExpandedNodes(treeData, expandedNodes);
        return this.applySorting(treeData, this.fieldListSort);
    }
    private getTreeData(axis?: number): { [key: string]: Object }[] {
        let data: { [key: string]: Object }[] = [];
        if (this.parent.dataType === 'olap') {
            this.reportOlapFolderPaths();
            data = this.getOlapTreeData(axis) as { [key: string]: Object; }[];
            if (this.isSearching && this.olapFieldListData.length > 0) {
                data = this.performeSearching(this.fieldSearch.value) as { [key: string]: Object; }[];
            }
        } else {
            const keys: string[] = this.parent.pivotFieldList ? Object.keys(this.parent.pivotFieldList) : [];
            this.folderTree = undefined;
            const treeDataInfo: { [key: string]: { id?: string; pid?: string; caption?: string; isSelected?: boolean;
                hasChildren?: boolean } } = {};
            for (const key of keys) {
                const member: IField = this.parent.pivotFieldList[key as string];
                treeDataInfo[key as string] = { id: member.id, pid: member.pid, caption: member.caption, isSelected: member.isSelected };
            }
            if (this.parent.isAdaptive) {
                const fields: IFieldOptions[][] =
                    [this.parent.dataSourceSettings.filters, this.parent.dataSourceSettings.columns,
                        this.parent.dataSourceSettings.rows,
                        this.parent.dataSourceSettings.values];
                const currentFieldSet: IFieldOptions[] = fields[axis as number];
                let len: number = keys.length;
                while (len--) {
                    treeDataInfo[keys[len as number]].isSelected = false;
                }
                for (const item of currentFieldSet) {
                    treeDataInfo[item.name].isSelected = true;
                }
            }
            const nested: { [key: string]: Object }[] = this.getNestedFolderData(this.fieldListSort, treeDataInfo);
            if (nested) {
                return nested;
            }
            for (const key of keys) {
                const member: IField = this.parent.pivotFieldList[key as string];
                if (!isNullOrUndefined(member.pid) && !treeDataInfo[key as string].hasChildren) {
                    const names: string[] = parseFolderPath(member.pid);
                    if (!names) {
                        treeDataInfo[key as string].pid = undefined;
                        this.parent.actionObj.actionName = events.folderPathError;
                        this.parent.actionFailureMethod(new Error('Invalid folder path "' + member.pid + '" for field "' + member.id + '".'));
                        continue;
                    }
                    let parentId: string = names[0] + '_group_name';
                    while (treeDataInfo[parentId as string] && !treeDataInfo[parentId as string].hasChildren) {
                        parentId += '~';
                    }
                    treeDataInfo[key as string].pid = parentId;
                    treeDataInfo[parentId as string] = {
                        id: parentId, caption: names[0],
                        isSelected: treeDataInfo[parentId as string] && treeDataInfo[parentId as string].isSelected
                            ? treeDataInfo[parentId as string].isSelected : member.isSelected, hasChildren: true
                    };
                }
            }
            const members: string[] = Object.keys(treeDataInfo);
            for (const member of members) {
                const obj: { [key: string]: Object } = treeDataInfo[member as string] as { [key: string]: Object };
                data.push(obj);
            }
            data = data.filter((node: { [key: string]: unknown }) => !!node.hasChildren)
                .concat(data.filter((node: { [key: string]: unknown }) => !node.hasChildren));
        }
        return data;
    }
    private reportOlapFolderPaths(): void {
        const mapping: IFieldOptions[] = this.parent.dataSourceSettings.fieldMapping || [];
        for (const field of mapping) {
            if (typeof field.groupName === 'string' && field.groupName !== '' && !this.reportedOlapFolders[field.name]) {
                this.reportedOlapFolders[field.name] = true;
                this.parent.actionObj.actionName = events.folderPathError;
                this.parent.actionFailureMethod(new Error('Folder path "' + field.groupName + '" for field "' + field.name +
                    '" is ignored: OLAP display folders are provider-owned.'));
            }
        }
    }
    private getOlapTreeData(axis?: number): { [key: string]: Object }[] {
        let data: { [key: string]: Object }[] = [];
        const fieldListData: IOlapField[] =
            this.parent.olapEngineModule.fieldListData ? this.parent.olapEngineModule.fieldListData : [];
        if (this.parent.isAdaptive) {
            const fields: IFieldOptions[][] = [
                this.parent.dataSourceSettings.filters, this.parent.dataSourceSettings.columns,
                this.parent.dataSourceSettings.rows, this.parent.dataSourceSettings.values];
            const currentFieldSet: IFieldOptions[] = fields[axis as number];
            let i: number = 0;
            while (i < fieldListData.length) {
                const item: IOlapField = fieldListData[i as number];
                let framedSet: { [key: string]: string | boolean };
                if (axis === 3) {
                    if ((item.id as string).toLowerCase() !== '[measures]' &&
                        ((item.id as string).toLowerCase().indexOf('[measures]') === 0 ||
                            (item.spriteCssClass && item.spriteCssClass.indexOf('e-measureCDB') !== -1)) ||
                        ((item.id as string).toLowerCase() === '[calculated members].[_0]' ||
                            (item.spriteCssClass && item.spriteCssClass.indexOf('e-calc-measure-icon') !== -1))) {
                        framedSet = {
                            id: item.id, caption: item.caption, hasChildren: item.hasChildren,
                            type: item.type, aggregateType: item.aggregateType,
                            isSelected: item.isSelected, pid: item.pid, spriteCssClass: item.spriteCssClass
                        };
                        framedSet.isSelected = false;
                        if (framedSet.spriteCssClass && (framedSet.spriteCssClass as string).indexOf('e-measureCDB') !== -1) {
                            framedSet.spriteCssClass = (framedSet.spriteCssClass as string).replace('e-folderCDB-icon', 'e-measureGroupCDB-icon');
                            framedSet.pid = undefined;
                        }
                        for (const field of currentFieldSet) {
                            if (framedSet.id === field.name) {
                                framedSet.isSelected = true;
                                break;
                            }
                        }
                        data.push(framedSet);
                    }
                } else {
                    if (!((item.id as string).toLowerCase().indexOf('[measures]') === 0) &&
                        !(item.spriteCssClass && item.spriteCssClass.indexOf('e-measureCDB') !== -1) &&
                        !(item.spriteCssClass && item.spriteCssClass.indexOf('e-calc-measure-icon') !== -1)) {
                        framedSet = {
                            id: item.id, caption: item.caption, hasChildren: item.hasChildren,
                            type: item.type, aggregateType: item.aggregateType,
                            isSelected: item.isSelected, pid: item.pid, spriteCssClass: item.spriteCssClass
                        };
                        framedSet.isSelected = false;
                        for (const item of currentFieldSet) {
                            if (framedSet.id === item.name) {
                                framedSet.isSelected = true;
                                break;
                            }
                        }
                        data.push(framedSet);
                    }
                }
                i++;
            }
        } else {
            data = isNullOrUndefined(this.parent.olapEngineModule.fieldListData) ? [] :
                PivotUtil.getClonedData(this.parent.olapEngineModule.fieldListData as { [key: string]: Object }[]);
        }
        this.olapFieldListData = data;
        return data;
    }
    private updateExpandedNodes(data: { [key: string]: Object }[], expandedNodes: string[]): void {
        if (expandedNodes.length > 0) {
            let i: number = 0;
            for (const field of data) {
                if (expandedNodes.indexOf((field as IOlapField).id) > -1) {
                    i++;
                    (field as IOlapField).expanded = true;
                    (field as IOlapField).spriteCssClass = ((field as IOlapField).spriteCssClass &&
                        (field as IOlapField).spriteCssClass.toString().indexOf('e-folderCDB-icon') > -1 ?
                        (field as IOlapField).spriteCssClass.toString().replace('e-folderCDB-icon', 'e-folderCDB-open-icon') :
                        (field as IOlapField).spriteCssClass);
                    if (i === (expandedNodes.length)) {
                        break;
                    }
                }
            }
        }
    }
    private updateSorting(args: Event): void {
        const target: HTMLElement = (args.target as HTMLElement);
        const option: string = target.getAttribute('data-sort');
        if (PivotUtil.invokeActionMethod(this.parent, events.actionBegin, events.sortFieldTree)) {
            return;
        }
        try {
            if (target.className.indexOf('e-selected') === -1) {
                switch (option) {
                case 'None':
                    this.fieldListSort = 'None';
                    addClass([target], 'e-selected');
                    removeClass([this.parentElement.querySelector('.e-sort-ascend')], 'e-selected');
                    removeClass([this.parentElement.querySelector('.e-sort-descend')], 'e-selected');
                    break;
                case 'Ascend':
                    this.fieldListSort = 'Ascend';
                    addClass([target], 'e-selected');
                    removeClass([this.parentElement.querySelector('.e-sort-none')], 'e-selected');
                    removeClass([this.parentElement.querySelector('.e-sort-descend')], 'e-selected');
                    break;
                case 'Descend':
                    this.fieldListSort = 'Descend';
                    addClass([target], 'e-selected');
                    removeClass([this.parentElement.querySelector('.e-sort-ascend')], 'e-selected');
                    removeClass([this.parentElement.querySelector('.e-sort-none')], 'e-selected');
                    break;
                }
                this.refreshTreeView();
            }
        } catch (execption) {
            this.parent.actionFailureMethod(execption);
        }
        PivotUtil.invokeActionMethod(this.parent, events.actionComplete, this.parent.getActionCompleteName(), {
            sortInfo: {
                order: this.fieldListSort === 'Ascend' ? 'Ascending' : this.fieldListSort === 'Descend' ? 'Descending' : 'None'
            }
        });
    }
    private applySorting(treeData: { [key: string]: Object }[], sortOrder: string): { [key: string]: Object }[] {
        if (treeData.length > 0) {
            if (this.parent.dataType === 'olap') {
                let measure: { [key: string]: Object };
                let calcMember: { [key: string]: Object };
                if (this.parent.dataSourceSettings.calculatedFieldSettings.length > 0 &&
                    (treeData[0].id as string).toLowerCase() === '[calculated members].[_0]') {
                    calcMember = treeData[0];
                    measure = treeData[1];
                    treeData.splice(0, 2);
                } else {
                    measure = treeData[0];
                    treeData.splice(0, 1);
                }
                treeData = sortOrder === 'Ascend' ?
                    (treeData.sort((a: { [key: string]: Object }, b: { [key: string]: Object }) => (a.caption > b.caption) ? 1 :
                        ((b.caption > a.caption) ? -1 : 0))) : sortOrder === 'Descend' ?
                        (treeData.sort((a: { [key: string]: Object }, b: { [key: string]: Object }) => (a.caption < b.caption) ? 1 :
                            ((b.caption < a.caption) ? -1 : 0))) : treeData;
                if (calcMember) {
                    treeData.splice(0, 0, calcMember, measure);
                } else {
                    treeData.splice(0, 0, measure);
                }
            } else if ((sortOrder === 'Ascend' || sortOrder === 'Descend') && treeData.some((node: { [key: string]: unknown }) => !!node.hasChildren)) {
                // Folders stay above fields (PIVOT-FOLDER-008), so sort here instead of in the TreeView.
                this.fieldTable.sortOrder = 'None';
                const direction: number = sortOrder === 'Ascend' ? 1 : -1;
                treeData = treeData.slice().sort((a: { [key: string]: unknown }, b: { [key: string]: unknown }) => {
                    if (!!a.hasChildren !== !!b.hasChildren) {
                        return a.hasChildren ? -1 : 1;
                    }
                    const first: string = a.caption as string;
                    const second: string = b.caption as string;
                    return (first > second ? 1 : (second > first ? -1 : 0)) * direction;
                });
            } else {
                this.fieldTable.sortOrder = ((sortOrder === 'Ascend' ? 'Ascending' : (sortOrder === 'Descend' ? 'Descending' : 'None')));
            }
        }
        return treeData;
    }

    private onFieldAdd(): void {
        this.parent.dialogRenderer.updateDataSource(this.selectedNodes);
        this.closeTreeDialog();
    }

    private closeTreeDialog(): void {
        this.selectedNodes = [];
        this.fieldDialog.hide();
        this.fieldDialog.destroy();
        if (document.getElementById(this.parent.element.id + '_FieldListTreeView')) {
            remove(document.getElementById(this.parent.element.id + '_FieldListTreeView'));
        }
        this.fieldDialog = null;
    }
    private keyPress(e: KeyboardEvent): void {
        if (e.keyCode === 13 && e.target) {
            (e.target as HTMLElement).click();
            e.preventDefault();
            return;
        }
    }

    private wireFieldListEvent(element: Element): void {
        EventHandler.add(element, 'keydown', this.keyPress, this);
        EventHandler.add(element, 'click', this.updateSorting, this);
    }

    private unWireFieldListEvent(element: Element): void {
        EventHandler.remove(element, 'keydown', this.keyPress);
        EventHandler.remove(element, 'click', this.updateSorting);
    }

    /**
     * @hidden
     */

    public addEventListener(): void {
        this.parent.on(events.treeViewUpdate, this.refreshTreeView, this);
    }

    /**
     * @hidden
     */

    public removeEventListener(): void {
        if (this.parent.isDestroyed) {
            return;
        }
        this.parent.off(events.treeViewUpdate, this.refreshTreeView);
    }

    /**
     * To destroy the tree view event listener
     *
     * @returns {void}
     * @hidden
     */
    public destroy(): void {
        this.removeEventListener();
        if (this.parentElement) {
            const sortElements: Element[] = [
                this.parentElement.querySelector('.e-sort-none'),
                this.parentElement.querySelector('.e-sort-ascend'),
                this.parentElement.querySelector('.e-sort-descend')
            ];
            for (const element of sortElements) {
                if (element) {
                    this.unWireFieldListEvent(element);
                }
            }
        }
        if (this.editorSearch && !this.editorSearch.isDestroyed) {
            this.editorSearch.destroy();
            this.editorSearch = null;
        }
        if (this.fieldSearch && !this.fieldSearch.isDestroyed) {
            this.fieldSearch.destroy();
            this.fieldSearch = null;
        }
        if (this.fieldTable && !this.fieldTable.isDestroyed) {
            if (this.fieldTable.element) {
                const treeNodes: NodeListOf<HTMLLIElement> = this.fieldTable.element.querySelectorAll('li');
                for (let i: number = 0; i < treeNodes.length; i++) {
                    EventHandler.clearEvents(treeNodes[i as number]);
                }
            }
            this.fieldTable.destroy();
            this.fieldTable = null;
        }
        if (this.fieldDialog && !this.fieldDialog.isDestroyed) {
            this.fieldDialog.destroy();
            this.fieldDialog = null;
        }
        if (this.treeViewElement && this.treeViewElement.parentNode) {
            this.treeViewElement.innerHTML = '';
        }
        this.selectedNodes = [];
        this.nonSearchList = null;
        this.parentIDs = [];
    }
}
