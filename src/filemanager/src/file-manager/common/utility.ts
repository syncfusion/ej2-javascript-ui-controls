import { IFileManager, ReadArgs, SortOrder, SearchArgs, FileDragEventArgs, BeforeImageLoadEventArgs, FileLoadEventArgs } from '../base/interface';
import * as CLS from '../base/classes';
import * as events from '../base/constant';
import { read, paste, Search, filter, Download, Delete, isFileSystemData } from '../common/operations';
import { getValue, setValue, isNullOrUndefined as isNOU, matches, select, createElement, Draggable, isNullOrUndefined } from '@syncfusion/ej2-base';
import { closest, DragEventArgs, detach } from '@syncfusion/ej2-base';
import { DataManager, Query } from '@syncfusion/ej2-data';
import { MenuEventArgs } from '@syncfusion/ej2-navigations';
import { createDialog } from '../pop-up/dialog';
import { ColumnModel } from '../models';

// =============================================================================
// Section: Module-level constants
// =============================================================================

/** File extensions recognised as images by {@link fileType}. */
const IMAGE_FORMATS: ReadonlyArray<string> = ['bmp', 'dib', 'jpg', 'jpeg', 'jpe', 'jfif', 'gif', 'tif', 'tiff', 'png', 'ico'];

/** File extensions recognised as audio by {@link fileType}. */
const AUDIO_FORMATS: ReadonlyArray<string> = ['mp3', 'wav', 'aac', 'ogg', 'wma', 'aif', 'fla', 'm4a'];

/** File extensions recognised as video by {@link fileType}. */
const VIDEO_FORMATS: ReadonlyArray<string> = ['webm', 'mkv', 'flv', 'vob', 'ogv', 'ogg', 'avi', 'wmv', 'mp4', '3gp'];

/** File extensions that resolve to a dedicated icon class by {@link fileType}. */
const KNOWN_FORMATS: ReadonlyArray<string> = ['css', 'exe', 'html', 'js', 'msi', 'pdf', 'pptx', 'ppt', 'rar', 'zip', 'txt', 'docx', 'doc',
    'xlsx', 'xls', 'xml', 'rtf', 'php'];

/** Pixel distance from the scroll viewport edge at which auto-scroll engages. */
const SCROLL_EDGE_THRESHOLD: number = 30;

/** Tree-node auto-expand delay (ms) while a drag hovers over a folder. */
const TREE_EXPAND_DELAY_MS: number = 800;

// =============================================================================
// Section: Sorting
// =============================================================================

/**
 * Compares two strings using a natural-order algorithm similar to Windows Explorer.
 * Folders sort before files and embedded number runs are compared numerically.
 *
 * @param {string} reference - First file or folder name.
 * @param {string} comparer - Second file or folder name.
 * @returns {number} Negative if `reference` < `comparer`, positive if `reference` > `comparer`, 0 if equal.
 */
export function sortComparer(reference: string, comparer:  string): number {
    // Check if reference and comparer are files or folders
    const referenceIsFile: boolean = /\.\S+/.test(reference);
    const comparerIsFile: boolean = /\.\S+/.test(comparer);
    // If one is a file and the other is a folder, the folder should come first
    if (referenceIsFile && !comparerIsFile) {return 1; }
    if (!referenceIsFile && comparerIsFile) {return -1; }
    const referenceParts: Array<[number, string]> = tokenizeForSort(reference);
    const comparerParts: Array<[number, string]> = tokenizeForSort(comparer);
    // Compare each part of reference and comparer
    while (referenceParts.length && comparerParts.length) {
        const referencePart: [number, string] = referenceParts.shift();
        const comparerPart: [number, string] = comparerParts.shift();
        if (referencePart && comparerPart) {
            const comparisonResult: number =
                referencePart[0] - comparerPart[0] ||
                referencePart[1].localeCompare(comparerPart[1]);
            if (comparisonResult) {return comparisonResult; }
        }
    }
    return referenceParts.length - comparerParts.length;
}

/**
 * Splits `value` into alternating numeric and non-numeric runs for natural-order sorting.
 *
 * @param {string} value - The value to tokenize.
 * @returns {Array<[number, string]>} Numeric runs paired with their trailing non-numeric run.
 * @private
 */
function tokenizeForSort(value: string): Array<[number, string]> {
    const parts: Array<[number, string]> = [];
    (value + '').replace(/(\d+)|(\D+)/g, (_match: string, digits: number, letters: string): string => {
        parts.push([digits || Infinity, letters || '']);
        return '';
    });
    return parts;
}
// =============================================================================
// Section: Path / navigation utilities
// =============================================================================

/**
 * Updates the FileManager instance path from a navigation tree node selection.
 *
 * @param {HTMLLIElement} node - The selected list item element.
 * @param {Object} data - The data record associated with the node.
 * @param {IFileManager} instance - The FileManager control instance.
 * @returns {void}
 * @private
 */
export function updatePath(node: HTMLLIElement, data: Object, instance: IFileManager): void {
    const text: string = getValue('name', data);
    const id: string = node.getAttribute('data-id');
    const newText: string = isNOU(id) ? text : id;
    instance.setProperties({ path: getPath(node, newText, instance.hasId, instance) }, true);
    instance.pathId = getPathId(node, instance);
    instance.pathNames = getPathNames(node, text, instance);
}
/**
 * Builds a slash-delimited path by walking up the parent list items.
 *
 * @param {Element | Node} element - The starting element (typically a list item).
 * @param {string} text - The label to seed the path with.
 * @param {boolean} hasId - Whether to use `data-id` instead of `name`.
 * @param {IFileManager} instance - The FileManager control instance.
 * @returns {string} The computed path (e.g. `'/Folder/SubFolder/'`).
 * @private
 */
export function getPath(element: Element | Node, text: string, hasId: boolean, instance?: IFileManager): string {
    const matched: string[] = getParents(<Element>element, text, false, hasId, instance);
    let path: string = '/';
    const len: number = matched.length - (2);
    for (let i: number = len; i >= 0; i--) {
        path += matched[i as number] + '/';
    }
    return path;
}
/**
 * Walks the tree from `node` up to the root and returns the ordered list of path identifiers.
 *
 * @param {Element} node - The starting element.
 * @param {IFileManager} instance - The FileManager control instance.
 * @returns {string[]} The path IDs from root to leaf.
 * @private
 */
export function getPathId(node: Element, instance?: IFileManager): string[] {
    const matched: string[] = getParents(node, node.getAttribute('data-uid'), true, false, instance);
    return reverseToRoot(matched);
}

/**
 * Walks the tree from `element` up to the root and returns the ordered list of path display names.
 *
 * @param {Element} element - The starting element.
 * @param {string} text - The label to seed the names list with.
 * @param {IFileManager} instance - The FileManager control instance.
 * @returns {string[]} The path display names from root to leaf.
 * @private
 */
export function getPathNames(element: Element, text: string, instance?: IFileManager): string[] {
    const matched: string[] = getParents(element, text, false, false, instance);
    return reverseToRoot(matched);
}

/**
 * Reverses a parent-walked list so the root comes first and the leaf comes last.
 *
 * @param {string[]} matched - The list produced by `getParents` (leaf first).
 * @returns {string[]} The reversed list (root first).
 * @private
 */
function reverseToRoot(matched: string[]): string[] {
    const result: string[] = [];
    for (let i: number = matched.length - 1; i >= 0; i--) {
        result.push(matched[i as number]);
    }
    return result;
}

/**
 * Walks up the DOM from `element` collecting the labels of every ancestor list item,
 * stopping when the tree view container is reached.
 *
 * @param {Element} element - The starting element.
 * @param {string} text - The seed text (usually the starting node's label).
 * @param {boolean} isId - When true, capture `data-uid` instead of a display label.
 * @param {boolean} hasId - When true (and `isId` is false), capture `data-id` instead of `name`.
 * @param {IFileManager} instance - The FileManager control instance used to resolve tree data.
 * @returns {string[]} The ancestor labels in walk order (leaf first).
 * @private
 */
export function getParents(element: Element, text: string, isId: boolean, hasId?: boolean, instance?: IFileManager): string[] {
    const matched: string[] = [text];
    let el: Element = <Element>element.parentNode;
    while (!isNOU(el)) {
        if (matches(el, '.' + CLS.LIST_ITEM)) {
            let data: object[] = [{}];
            if (!isNOU(instance) && !isNOU(instance.navigationpaneModule) && !isNOU(instance.navigationpaneModule.treeObj)) {
                data = instance.navigationpaneModule.treeObj.getTreeData(el);
            }
            const parentText: string = isId ? el.getAttribute('data-uid') : (hasId ? el.getAttribute('data-id') : getValue('name', data[0]));
            matched.push(parentText);
        }
        el = <Element>el.parentNode;
        if (el.classList.contains(CLS.TREE_VIEW)) {
            break;
        }
    }
    return matched;
}
/**
 * Rebuilds the FileManager `path` from `parent.pathId` using the parent entries stored in `parent.feParent`.
 *
 * @param {IFileManager} parent - The FileManager control instance.
 * @returns {void}
 * @private
 */
export function generatePath(parent: IFileManager): void {
    const key: string = parent.hasId ? 'id' : 'name';
    let newPath: string = '/';
    let i: number = 1;
    for (i; i < parent.pathId.length; i++) {
        const data: Object = getValue(parent.pathId[parseInt(i.toString(), 10)], parent.feParent);
        newPath += getValue(key, data) + '/';
    }
    parent.setProperties({ path: newPath }, true);
}

/**
 * Clears the cut/copy state on the parent if a cut operation is active.
 *
 * @param {IFileManager} parent - The FileManager control instance.
 * @returns {void}
 * @private
 */
export function removeActive(parent: IFileManager): void {
    if (!parent.isCut) {
        return;
    }
    removeBlur(parent);
    parent.selectedNodes = [];
    parent.actionRecords = [];
    parent.enablePaste = false;
    parent.notify(events.hidePaste, {});
}

/**
 * Marks the active elements as cut or copied and prepares them for the paste operation.
 *
 * @param {string} action - `'cut'` or `'copy'`.
 * @param {IFileManager} parent - The FileManager control instance.
 * @returns {boolean} `true` if there were active elements to act on, otherwise `false`.
 * @private
 */
export function activeElement(action: string, parent: IFileManager): boolean {
    parent.isSearchCut = false;
    parent.actionRecords = [];
    parent.activeElements = [];
    parent.notify(events.cutCopyInit, {});
    if (parent.activeElements.length === 0) {
        return false;
    }
    removeBlur(parent);
    const blurEle: Element[] = parent.activeElements;
    parent.targetPath = (parent.activeModule !== 'navigationpane') ? parent.path : getParentPath(parent.path);
    if (blurEle) {
        getModule(parent, blurEle[0]);
        if (action === 'cut') {
            blurEle.forEach((el: Element) => addBlur(el));
        }
    }
    parent.selectedNodes = [];
    parent.enablePaste = true;
    parent.notify(events.showPaste, {});
    parent.activeRecords.forEach((record: Object) => {
        parent.actionRecords.push(record);
        parent.selectedNodes.push(getValue('name', record));
    });
    applySearchCutSelection(parent);
    return true;
}

/**
 * If the search box is non-empty (or results are filtered) and the active module is not the tree,
 * synchronises `selectedNodes` with the user's search selections and flags `isSearchCut`.
 *
 * @param {IFileManager} parent - The FileManager control instance.
 * @returns {void}
 * @private
 */
function applySearchCutSelection(parent: IFileManager): void {
    const hasSearchText: boolean = parent.breadcrumbbarModule.searchObj.element.value !== '' || parent.isFiltered;
    if (!hasSearchText || parent.activeModule === 'navigationpane') {
        return;
    }
    parent.selectedNodes = [];
    parent.isSearchCut = true;
    parent.selectedItems.forEach((item: string) => parent.selectedNodes.push(item));
}
// =============================================================================
// Section: Selection / cut / copy helpers
// =============================================================================

/**
 * Marks a single element as blurred (cut-affected).
 *
 * @param {Element} nodes - The element to mark.
 * @returns {void}
 * @private
 */
export function addBlur(nodes: Element): void {
    nodes.classList.add(CLS.BLUR);
}

/**
 * Clears the blur class (or hover class when `hover` is passed) from all matching elements.
 *
 * @param {IFileManager} parent - The FileManager control instance whose `element` is searched.
 * @param {string} [hover] - When truthy, the hover class is cleared instead of the blur class.
 * @returns {void}
 * @private
 */
export function removeBlur(parent?: IFileManager, hover?: string): void {
    const className: string = hover ? CLS.HOVER : CLS.BLUR;
    const elements: NodeListOf<Element> = parent.element.querySelectorAll('.' + className);
    for (let i: number = 0; i < elements.length; i++) {
        elements[i as number].classList.remove(className);
    }
}

/**
 * Resolves the active module name from the element's location in the layout.
 *
 * @param {IFileManager} parent - The FileManager control instance.
 * @param {Element} element - The element to inspect.
 * @returns {void}
 * @private
 */
export function getModule(parent: IFileManager, element: Element): void {
    if (!element) {
        return;
    }
    if (element.classList.contains(CLS.ROW)) {
        parent.activeModule = 'detailsview';
    } else if (closest(element, '.' + CLS.LARGE_ICON)) {
        parent.activeModule = 'largeiconsview';
    } else {
        parent.activeModule = 'navigationpane';
    }
}

// =============================================================================
// Section: File-system search / layout
// =============================================================================

/**
 * Recursively gathers all descendants of `parentId` from `parent.fileSystemData`.
 *
 * @param {IFileManager} parent - The FileManager control instance.
 * @param {string | number} parentId - The parent entry id whose children are gathered.
 * @returns {Object[]} Flat array containing `parentId`'s direct children plus all transitive descendants.
 * @private
 */
export function getAllChildItems(parent: IFileManager, parentId: number | string ): { [key: string]: Object }[] {
    const children: { [key: string]: Object }[] = parent.fileSystemData.filter(
        (item: { [key: string]: Object }) =>
            String(item.parentId) === String(parentId)
    );
    let allChildren: { [key: string]: Object }[] = [...children];
    children.forEach((child: { [key: string]: Object }) => {
        const childId: number | string = child.id as string | number;
        allChildren = allChildren.concat(getAllChildItems(parent, childId));
    });
    return allChildren;
}

/**
 * Fires the `fileLoad` event for a newly rendered layout row/tile.
 *
 * Centralizes the payload construction that was previously duplicated inside
 * `DetailsView.onRowDataBound` and `LargeIconsView.onItemCreated`. Pass the
 * source DOM element, the bound file/folder data, and the view module name
 * (`'DetailsView'` or `'LargeIconsView'`) so consumers can tell which layout
 * produced the event.
 *
 * @param {IFileManager} parent - Host FileManager that owns the event.
 * @param {HTMLElement} element - The DOM element representing the row/tile.
 * @param {Object} fileDetails - The file/folder data bound to the element.
 * @param {string} module - Originating view module name.
 * @returns {void}
 * @private
 */
export function notifyFileLoad(
    parent: IFileManager, element: HTMLElement, fileDetails: Object, module: string
): void {
    const eventArgs: FileLoadEventArgs = { element: element, fileDetails: fileDetails, module: module };
    parent.trigger('fileLoad', eventArgs);
}


/**
 * Dispatches the search-input handler to the file-system or service-backed branch
 * and resolves the layout/search event after the search text has been applied.
 *
 * @param {IFileManager} parent - The FileManager control instance.
 * @param {string} value - The current search box value.
 * @param {boolean} isLayoutChange - `true` when triggered by a layout change (vs. a keystroke).
 * @returns {void}
 * @private
 */
export function searchWordHandler(parent: IFileManager, value: string, isLayoutChange: boolean): void {
    if (value.length === 0 && !parent.isFiltered) {
        parent.notify(events.pathColumn, { args: parent });
    }
    const eventName: string = isLayoutChange ? events.layoutChange : events.search;
    if (isFileSystemData(parent)) {
        handleFileSystemSearch(parent, value, eventName);
        return;
    }
    handleServiceSearch(parent, value, eventName);
}

/**
 * Applies the search query when the data source is a local file-system data manager.
 *
 * @param {IFileManager} parent - The FileManager control instance.
 * @param {string} value - The current search box value.
 * @param {string} eventName - `events.layoutChange` or `events.search`.
 * @returns {void}
 * @private
 */
function handleFileSystemSearch(parent: IFileManager, value: string, eventName: string): void {
    if (value === '') {
        parent.itemData = parent.fileSystemData;
        read(parent, eventName, parent.path);
        return;
    }
    parent.searchSettings.filterType = isNOU(parent.searchSettings.filterType) ? 'contains' : parent.searchSettings.filterType;
    const currData: { [key: string]: Object } = getValue(parent.pathId[parent.pathId.length - 1], parent.feParent);
    const parentId: number | string = getValue('id', currData);
    const filteredData: { [key: string]: Object }[] = getAllChildItems(parent, parentId);
    const data: Object[] = new DataManager(filteredData).
        executeLocal(new Query().where('name', parent.searchSettings.filterType, value, parent.searchSettings.ignoreCase));
    const searchValue: string = parent.searchSettings.ignoreCase ? value.toLowerCase() : value;
    parent.itemData = data;
    parent.responseData.error = null;
    Search(parent, eventName, parent.path, searchValue, parent.showHiddenItems, !parent.searchSettings.ignoreCase);
}

/**
 * Applies the search query when the data source is a remote service.
 * Wraps the value in the configured glob pattern (`startsWith`, `endsWith`, or `contains`).
 *
 * @param {IFileManager} parent - The FileManager control instance.
 * @param {string} value - The current search box value.
 * @param {string} eventName - `events.layoutChange` or `events.search`.
 * @returns {void}
 * @private
 */
function handleServiceSearch(parent: IFileManager, value: string, eventName: string): void {
    parent.searchWord = buildSearchGlob(value, parent.searchSettings.filterType);
    parent.itemData = [getPathObject(parent)];
    if (value.length > 0) {
        Search(parent, eventName, parent.path, parent.searchWord, parent.showHiddenItems, !parent.searchSettings.ignoreCase);
        return;
    }
    applyEmptySearchState(parent, eventName);
}

/**
 * Builds the glob expression sent to the service for the configured `filterType`.
 *
 * @param {string} value - The raw search text.
 * @param {string} filterType - `'startsWith' | 'endsWith' | 'contains' | undefined`.
 * @returns {string} The glob-style search word.
 * @private
 */
function buildSearchGlob(value: string, filterType: string): string {
    if (filterType === 'startsWith') {
        return value + '*';
    }
    if (filterType === 'endsWith') {
        return '*' + value;
    }
    return '*' + value + '*';
}

/**
 * Decides what to render after the search box has been cleared:
 * restores the cached sort, re-reads the directory, or applies the current filter.
 *
 * @param {IFileManager} parent - The FileManager control instance.
 * @param {string} eventName - `events.layoutChange` or `events.search`.
 * @returns {void}
 * @private
 */
function applyEmptySearchState(parent: IFileManager, eventName: string): void {
    if (parent.isFiltered) {
        filter(parent, events.layoutChange);
        return;
    }
    if (parent.isSortByClicked) {
        parent.notify(events.layoutChange, { files: (parent.oldView === 'Details') ? parent.detailsviewModule.gridObj.dataSource : parent.largeiconsviewModule.allItems });
        parent.isSortByClicked = false;
        return;
    }
    read(parent, eventName, parent.path);
}

/**
 * Switches the FileManager to a different layout (Details/LargeIcons), preserving search selection when present.
 *
 * @param {IFileManager} parent - The FileManager control instance.
 * @param {string} view - The new view name (e.g. `'Details'` or `'LargeIcons'`).
 * @returns {void}
 * @private
 */
export function updateLayout(parent: IFileManager, view: string): void {
    parent.oldView = parent.view;
    parent.setProperties({ view: view }, true);
    if (parent.breadcrumbbarModule.searchObj.element.value !== '' || parent.isFiltered) {
        parent.layoutSelectedItems = parent.selectedItems;
    }
    const searchWord: string = parent.breadcrumbbarModule.searchObj.element.value || '';
    parent.isLayoutChange = true;
    searchWordHandler(parent, searchWord, true);
}

// =============================================================================
// Section: Layout / module routing
// =============================================================================

/* istanbul ignore next */
/**
 * Resolves `parent.targetModule` from the class ancestry of `element` (details, large icons,
 * navigation pane, breadcrumb bar, or empty when no match is found).
 *
 * @param {IFileManager} parent - The FileManager control instance.
 * @param {Element} element - The element under the drag/tap.
 * @returns {void}
 * @private
 */
export function getTargetModule(parent: IFileManager, element: Element): void {
    let tartgetModule: string = '';
    if (element) {
        if (closest(element, '.' + CLS.ROOT + '.' + CLS.CONTROL + ' .' + CLS.GRID_CONTENT)) {
            tartgetModule = 'detailsview';
        } else if (closest(element, '.' + CLS.LARGE_ICONS)) {
            tartgetModule = 'largeiconsview';
        } else if (element.classList.contains('e-fullrow') ||
            element.classList.contains('e-icon-expandable') || element.classList.contains('e-text-content')) {
            tartgetModule = 'navigationpane';
        } else if (closest(element, '.e-address-list-item')) {
            tartgetModule = 'breadcrumbbar';
        } else {
            tartgetModule = '';
        }
    }
    parent.targetModule = tartgetModule;
}
/* istanbul ignore next */
/**
 * Refreshes the current directory view. Shows the access-denied dialog if the user lacks
 * read permission for the current path.
 *
 * @param {IFileManager} parent - The FileManager control instance.
 * @returns {void}
 * @private
 */
export function refresh(parent: IFileManager): void {
    parent.itemData = [getPathObject(parent)];
    if (!hasReadAccess(parent.itemData[0])) {
        createDeniedDialog(parent, parent.itemData[0], events.permissionRead);
    } else {
        read(parent, events.refreshEnd, parent.path);
    }
}

/**
 * Triggers an `openEnd` re-read of the current path.
 *
 * @param {IFileManager} parent - The FileManager control instance.
 * @returns {void}
 * @private
 */
export function openAction(parent: IFileManager): void {
    read(parent, events.openEnd, parent.path);
}

/**
 * Returns the `feParent` entry that corresponds to the current path's leaf id.
 *
 * @param {IFileManager} parent - The FileManager control instance.
 * @returns {Object} The current path's parent data record.
 * @private
 */
export function getPathObject(parent: IFileManager): Object {
    return getValue(parent.pathId[parent.pathId.length - 1], parent.feParent);
}

/**
 * Marks the active elements for copy and updates `parent.fileAction` accordingly.
 *
 * @param {IFileManager} parent - The FileManager control instance.
 * @returns {void}
 * @private
 */
export function copyFiles(parent: IFileManager): void {
    if (activeElement('copy', parent)) {
        parent.fileAction = 'copy';
    }
}

/**
 * Marks the active elements for cut and updates `parent.fileAction` accordingly.
 *
 * @param {IFileManager} parent - The FileManager control instance.
 * @returns {void}
 * @private
 */
export function cutFiles(parent: IFileManager): void {
    if (activeElement('cut', parent)) {
        parent.isCut = true;
        parent.fileAction = 'move';
    }
}

/**
 * Resolves the CSS icon class for a file or folder entry.
 *
 * @param {Object} file - The file/folder record (reads `isFile` and `type`).
 * @returns {string} The CSS class name to apply to the entry's icon.
 * @private
 */
export function fileType(file: Object): string {
    if (!getValue('isFile', file)) {
        return CLS.FOLDER;
    }
    const filetype: string = normaliseFileExtension(getValue('type', file));
    if (IMAGE_FORMATS.indexOf(filetype) !== -1) {
        return CLS.ICON_IMAGE;
    }
    if (AUDIO_FORMATS.indexOf(filetype) !== -1) {
        return CLS.ICON_MUSIC;
    }
    if (VIDEO_FORMATS.indexOf(filetype) !== -1) {
        return CLS.ICON_VIDEO;
    }
    if (KNOWN_FORMATS.indexOf(filetype) !== -1) {
        return 'e-fe-' + filetype;
    }
    return 'e-fe-unknown e-fe-' + filetype;
}

/**
 * Lowercases and strips dots from a file extension so it can be matched against icon lists.
 *
 * @param {string} rawExtension - The raw extension (e.g. `'PNG'`, `'.png'`, `'archive.tar.gz'`).
 * @returns {string} The normalised extension (e.g. `'png'`, `'archivetargz'`).
 * @private
 */
function normaliseFileExtension(rawExtension: string): string {
    const lowered: string = rawExtension.toLowerCase();
    return lowered.indexOf('.') !== -1 ? lowered.split('.').join('') : lowered;
}
/* istanbul ignore next */
/**
 * Builds the `beforeImageLoad` event arguments for the requested item.
 * For file-system data the cached `imageUrl` is reused; for service data the
 * URL is composed from the configured `ajaxSettings`.
 *
 * @param {IFileManager} parent - The FileManager control instance.
 * @param {Object} item - The item whose image URL is being requested.
 * @returns {BeforeImageLoadEventArgs} The event arguments fired to `beforeImageLoad`.
 * @private
 */
export function getImageUrl(parent: IFileManager, item: Object): BeforeImageLoadEventArgs {
    if (isFileSystemData(parent)) {
        const eventArgs: BeforeImageLoadEventArgs = {
            fileDetails: [item],
            imageUrl: getValue('imageUrl', item),
            useImageAsUrl: true
        };
        parent.trigger('beforeImageLoad', eventArgs);
        return eventArgs;
    }
    return buildServiceImageEventArgs(parent, item);
}

/* istanbul ignore next */
/**
 * Fires the `beforeImageLoad` event for the service-data branch.
 *
 * @param {IFileManager} parent - The FileManager control instance.
 * @param {Object} item - The item whose image URL is being requested.
 * @returns {BeforeImageLoadEventArgs} The event arguments fired to `beforeImageLoad`.
 * @private
 */
function buildServiceImageEventArgs(parent: IFileManager, item: Object): BeforeImageLoadEventArgs {
    const baseUrl: string = parent.ajaxSettings.getImageUrl ? parent.ajaxSettings.getImageUrl : parent.ajaxSettings.url;
    const pathQuery: string = (baseUrl.indexOf('?') !== -1) ? '&path=' : '?path=';
    const fileName: string = encodeURIComponent(getValue('name', item));
    const fPath: string = getValue('filterPath', item);
    const cacheBuster: string = '&time=' + (new Date().getTime()).toString();
    const imageUrl: string = buildServiceImageUrl(parent, item, baseUrl, pathQuery, fileName, fPath) + cacheBuster;
    const ajaxSettings: Object = {
        url: baseUrl,
        type: 'POST',
        contentType: 'application/json',
        responseType: 'blob',
        data: JSON.stringify({ 'action': 'getImage', 'path': parent.path + fileName, 'id': getValue('id', item) }),
        onSuccess: null,
        onFailure: null,
        beforeSend: null
    };
    const eventArgs: BeforeImageLoadEventArgs = {
        fileDetails: [item],
        imageUrl: imageUrl,
        useImageAsUrl: true,
        ajaxSettings: ajaxSettings
    };
    parent.trigger('beforeImageLoad', eventArgs);
    return eventArgs;
}

/* istanbul ignore next */
/**
 * Composes the service-side image URL for the requested item.
 *
 * @param {IFileManager} parent - The FileManager control instance.
 * @param {Object} item - The item whose image URL is being requested.
 * @param {string} baseUrl - The base ajax URL (either `getImageUrl` or `url`).
 * @param {string} pathQuery - The `'?path='` or `'&path='` query prefix to use.
 * @param {string} fileName - The URL-encoded file name.
 * @param {string} fPath - The filter path attached to the item (may be undefined).
 * @returns {string} The composed image URL without the cache-buster suffix.
 * @private
 */
function buildServiceImageUrl(parent: IFileManager, item: Object, baseUrl: string, pathQuery: string,
                              fileName: string, fPath: string): string {
    if (parent.hasId) {
        const imgId: string = getValue('id', item);
        return baseUrl + pathQuery + parent.path + '&id=' + imgId;
    }
    if (!isNOU(fPath)) {
        return baseUrl + pathQuery + encodeURIComponent(fPath.replace(/\\/g, '/')) + fileName;
    }
    return baseUrl + pathQuery + parent.path + fileName;
}
/* istanbul ignore next */
/**
 * Composes the full display path for a data entry, honouring the active `hasId` mode.
 *
 * @param {IFileManager} parent - The FileManager control instance.
 * @param {Object} data - The data entry.
 * @param {string} path - The current FileManager path (used when no filter path is set).
 * @returns {string} The composed full path.
 * @private
 */
export function getFullPath(parent: IFileManager, data: Object, path: string): string {
    const filePath: string = getValue(parent.hasId ? 'id' : 'name', data) + '/';
    const fPath: string = getValue(parent.hasId ? 'filterId' : 'filterPath', data);
    if (!isNOU(fPath)) {
        return fPath.replace(/\\/g, '/').replace(/^.*?(?=\/)/, '') + filePath;
    }
    return path + filePath;
}

/**
 * Returns the display name for a data entry, expanding to its search-context path when applicable.
 *
 * @param {IFileManager} parent - The FileManager control instance.
 * @param {Object} data - The data entry.
 * @returns {string} The display name, prefixed by its search-context path when relevant.
 * @private
 */
export function getName(parent: IFileManager, data: Object): string {
    let name: string = getValue('name', data);
    let fPath: string = getValue('filterPath', data);
    if ((parent.breadcrumbbarModule.searchObj.element.value !== '' || parent.isFiltered) && !isNOU(fPath)) {
        fPath = fPath.replace(/\\/g, '/');
        name = fPath.replace(parent.path, '') + name;
    }
    return name;
}

/**
 * Gets the name
 *
 * @param {IFileManager} parent - specifies the parent element.
 * @param {Object[]} items - specifies the item elements.
 * @returns {Object[]} - returns the sorted data.
 * @private
 */
export function getSortedData(parent: IFileManager, items: Object[]): Object[] {
    if (items.length === 0) { return items; }
    let query: Query ;
    if (parent.sortOrder !== 'None' && !isNullOrUndefined(parent.sortOrder)) {
        query = new Query().sortBy(parent.sortBy, parent.sortOrder.toLowerCase(), true).group('isFile');
    } else {
        query = new Query().group('isFile');
    }
    const lists: Object[] = new DataManager(items).executeLocal(query);
    return getValue('records', lists);
}
/**
 * Gets the data object
 *
 * @param {IFileManager} parent - specifies the parent element.
 * @param {string} key - specifies the key.
 * @param {string} value - specifies the value.
 * @returns {Object} - returns the sorted data.
 * @private
 */
export function getObject(parent: IFileManager, key: string, value: string): Object {
    const currFiles: Object[] = getValue(parent.pathId[parent.pathId.length - 1], parent.feFiles);
    const result: object[] = currFiles.filter((data: { [key: string]: string | number }) => data[key as string].toString() === value);
    return result[0];
}

/**
 * Creates empty element
 *
 * @param {IFileManager} parent - specifies the parent element.
 * @param {HTMLElement} element - specifies the element.
 * @param {ReadArgs | SearchArgs} args - specifies the args.
 * @returns {void}
 * @private
 */
export function createEmptyElement(parent: IFileManager, element: HTMLElement, args: ReadArgs | SearchArgs): void {
    const layoutElement: Element = select('#' + parent.element.id + CLS.LAYOUT_ID, parent.element);
    const addressBarHeight: number = (<HTMLElement>select('#' + parent.element.id + CLS.BREADCRUMBBAR_ID, layoutElement)).offsetHeight;
    let top: number = (<HTMLElement>layoutElement).offsetHeight - addressBarHeight;
    if (parent.view === 'Details') {
        top = top - (<HTMLElement>select('.' + CLS.GRID_HEADER, layoutElement)).offsetHeight;
    }
    ensureEmptyMarkup(parent, element);
    const emptyDiv: HTMLElement = <HTMLElement>select('.' + CLS.EMPTY, element);
    if (emptyDiv) {
        const primaryKey: string = resolveEmptyMessageKey(parent, args);
        emptyDiv.querySelector('.' + CLS.EMPTY_CONTENT).innerHTML = getLocaleText(parent, primaryKey);
        const subKey: string = resolveEmptySubMessageKey(parent, primaryKey);
        emptyDiv.querySelector('.' + CLS.EMPTY_INNER_CONTENT).innerHTML = subKey ? getLocaleText(parent, subKey) : '';
    }
    top = (top - emptyDiv.offsetHeight) / 2;
    emptyDiv.style.marginTop = top + 'px';
}

/**
 * Builds the empty-state markup once if it isn't already inside `element`.
 *
 * @param {IFileManager} parent - The FileManager control instance.
 * @param {HTMLElement} element - The container that should host the empty placeholder.
 * @returns {void}
 * @private
 */
function ensureEmptyMarkup(parent: IFileManager, element: HTMLElement): void {
    if (!isNOU(element.querySelector('.' + CLS.EMPTY))) {
        return;
    }
    const emptyDiv: Element = createElement('div', { className: CLS.EMPTY });
    emptyDiv.appendChild(createElement('div', { className: CLS.LARGE_EMPTY_FOLDER }));
    emptyDiv.appendChild(createElement('div', { className: CLS.EMPTY_CONTENT }));
    emptyDiv.appendChild(createElement('div', { className: CLS.EMPTY_INNER_CONTENT }));
    const mountPoint: Element = parent.view === 'Details' ? element.querySelector('.' + CLS.GRID_VIEW) : element;
    mountPoint.appendChild(emptyDiv);
}

/**
 * Returns the locale key for the empty-state primary message based on context
 * (error, filter, search, or default folder state).
 *
 * @param {IFileManager} parent - The FileManager control instance.
 * @param {ReadArgs | SearchArgs} args - The most recent read/search result.
 * @returns {string} The locale key for the primary message.
 * @private
 */
function resolveEmptyMessageKey(parent: IFileManager, args: ReadArgs | SearchArgs): string {
    if (!isNOU(args.error)) {
        return 'Access-Denied';
    }
    if (parent.isFiltered) {
        return 'Filter-Empty';
    }
    if (parent.breadcrumbbarModule.searchObj.element.value !== '') {
        return 'Search-Empty';
    }
    return 'Folder-Empty';
}

/**
 * Returns the locale key for the empty-state secondary message based on the primary key.
 *
 * @param {IFileManager} parent - The FileManager control instance.
 * @param {string} primaryKey - The locale key chosen for the primary message.
 * @returns {string} The locale key for the secondary message.
 * @private
 */
function resolveEmptySubMessageKey(parent: IFileManager, primaryKey: string): string {
    switch (primaryKey) {
    case 'Access-Denied': return 'Access-Details';
    case 'Filter-Empty': return 'Filter-Key';
    case 'Search-Empty': return 'Search-Key';
    case 'Folder-Empty': return parent.uploadObj.dropArea == null ? '' : 'File-Upload';
    default: return '';
    }
}

/**
 * Gets the directories
 *
 * @param {Object[]} files - specifies the file object.
 * @returns {Object[]} - returns the sorted data.
 * @private
 */
export function getDirectories(files: Object[]): Object[] {
    return new DataManager(files).executeLocal(new Query().where(events.isFile, 'equal', false, false));
}

/**
 * set the Node ID
 *
 * @param {ReadArgs} result - specifies the result.
 * @param {string} rootId - specifies the rootId.
 * @param {IFileManager} [parent] - specifies the parent FileManager instance.
 * @returns {void}
 * @private
 */
export function setNodeId(result: ReadArgs, rootId: string, parent?: IFileManager): void {
    const dirs: Object[] = getDirectories(result.files);
    const prefix: string = rootId + '_';
    const keyField: string = (parent && parent.hasId) ? 'id' : 'name';
    const existing: { [key: string]: string } = {};
    const used: { [key: string]: boolean } = {};
    if (parent && parent.navigationpaneModule && parent.navigationpaneModule.treeObj) {
        let treeData: { [key: string]: Object; }[] = [];
        try {
            treeData = parent.navigationpaneModule.treeObj.getTreeData();
        } catch (e) {
            treeData = [];
        }
        for (let i: number = 0; treeData && i < treeData.length; i++) {
            const nodeId: string = getValue('_fm_id', treeData[i as number]);
            if (typeof nodeId === 'string' && nodeId.indexOf(prefix) === 0 && /^\d+$/.test(nodeId.substring(prefix.length))) {
                used[nodeId as string] = true;
                const key: string = getValue(keyField, treeData[i as number]);
                if (!isNOU(key)) { existing['k_' + key] = nodeId; }
            }
        }
    }
    let next: number = 0;
    for (let i: number = 0, len: number = dirs.length; i < len; i++) {
        const dirKey: string = getValue(keyField, dirs[i as number]);
        let nodeId: string = isNOU(dirKey) ? null : existing['k_' + dirKey];
        if (isNOU(nodeId)) {
            while (used[prefix + next]) { next++; }
            nodeId = prefix + next;
            used[nodeId as string] = true;
        }
        setValue('_fm_id', nodeId, dirs[i as number]);
    }
}

/**
 * set the date object
 *
 * @param {Object[]} args - specifies the file object.
 * @returns {void}
 * @private
 */
export function setDateObject(args: Object[]): void {
    for (let i: number = 0; i < args.length; i++) {
        const createdDate: Date = new Date(getValue('dateCreated', args[i as number]));
        const modifiedDate: Date = new Date(getValue('dateModified', args[i as number]));
        setValue('_fm_created', createdDate, args[i as number]);
        setValue('_fm_modified', modifiedDate, args[i as number]);
    }
}

/**
 * get the locale text
 *
 * @param {IFileManager} parent - specifies the parent element.
 * @param {string} text - specifies the text.
 * @returns {string} - returns the locale text.
 * @private
 */
export function getLocaleText(parent: IFileManager, text: string): string {
    const locale: string = parent.localeObj.getConstant(text);
    return (locale === '') ? text : locale;
}

/**
 * get the CSS class
 *
 * @param {IFileManager} parent - specifies the parent element.
 * @param {string} css - specifies the css.
 * @returns {string} - returns the css classes.
 * @private
 */
export function getCssClass(parent: IFileManager, css: string): string {
    let cssClass: string = parent.cssClass;
    cssClass = (isNOU(cssClass) || cssClass === '') ? css : (cssClass + ' ' + css);
    return cssClass;
}

/**
 * sort on click
 *
 * @param {IFileManager} parent - specifies the parent element.
 * @param {MenuEventArgs} args - specifies the menu event arguements.
 * @returns {void}
 * @private
 */
export function sortbyClickHandler(parent: IFileManager, args: MenuEventArgs): void {
    let tick: boolean;
    parent.isSortByClicked = true;
    if (args.item.id.indexOf('ascending') !== -1 || args.item.id.indexOf('descending') !== -1 || args.item.id.indexOf('none') !== -1) {
        tick = true;
    } else {
        tick = false;
    }
    if (!tick) {
        parent.sortBy = getSortField(args.item.id, parent);
    } else {
        parent.sortOrder = <SortOrder>getSortField(args.item.id);
    }
    parent.itemData = [getPathObject(parent)];
    if (parent.view === 'Details') {
        if (parent.isMobile) {
            updateLayout(parent, 'Details');
        } else {
            parent.notify(events.sortColumn, { module: 'detailsview' });
            parent.isSortByClicked = false;
        }
    }
    if (parent.view === 'LargeIcons') {
        updateLayout(parent, 'LargeIcons');
    }

    parent.notify(events.sortByChange, {});
}

/**
 * Gets the sorted fields
 *
 * @param {string} id - specifies the id.
 * @param {IFileManager} [parent] - optional parameter representing the parent IFileManager.
 * @returns {string} - returns the sorted fields
 * @private
 */
export function getSortField(id: string, parent?: IFileManager): string {
    const text: string = id.substring(id.lastIndexOf('_') + 1);
    let field: string = text;
    let column: ColumnModel[];
    if (parent) {
        column = parent.detailsViewSettings.columns;
    }
    switch (text) {
    case 'date':
        for (let i: number = 0, len: number = column.length; i < len; i++) {
            if (column[i as number].field === 'dateModified' || column[i as number].field === 'dateCreated') {
                field = column[i as number].field;
                break;
            }
            else {
                field = '_fm_modified';
            }
        }
        break;
    case 'ascending':
        field = 'Ascending';
        break;
    case 'descending':
        field = 'Descending';
        break;
    case 'none':
        field = 'None';
        break;
    }
    return field;
}

/**
 * Sets the next path
 *
 * @param {IFileManager} parent - specifies the parent element.
 * @param {string} path - specifies the path.
 * @returns {void}
 * @private
 */
export function setNextPath(parent: IFileManager, path: string): void {
    const currfolders: string[] = path.split('/');
    const folders: string[] = parent.originalPath.split('/');
    const root: Object = getValue(parent.pathId[0], parent.feParent);
    const key: string = isNOU(getValue('id', root)) ? 'name' : 'id';
    for (let i: number = currfolders.length - 1, len: number = folders.length - 1; i < len; i++) {
        const eventName: string = (folders[i + 1] === '') ? events.finalizeEnd : events.initialEnd;
        const newPath: string = (folders[i as number] === '') ? '/' : (parent.path + folders[i as number] + '/');
        const data: Object = getObject(parent, key, folders[parseInt(i.toString(), 10)]);
        const id: string = getValue('_fm_id', data);
        parent.setProperties({ path: newPath }, true);
        if (!isNullOrUndefined(id)) {
            parent.pathId.push(id);
        }
        parent.itemData = [data];
        parent.pathNames.push(getValue('name', data));
        read(parent, eventName, parent.path);
        break;
    }
}

/**
 * Opens the searched folder
 *
 * @param {IFileManager} parent - specifies the parent element.
 * @param {Object} data - specifies the data
 * @returns {void}
 * @private
 */
export function openSearchFolder(parent: IFileManager, data: Object): void {
    parent.originalPath = getFullPath(parent, data, parent.path);
    const root: Object = getValue(parent.pathId[0], parent.feParent);
    const navData: object = parent.feParent[getValue('_fm_id', parent.itemData[0])];
    const isRoot: boolean = isNullOrUndefined(navData) || getValue('_fm_id', navData) === 'fe_tree';
    const key: string = isNOU(getValue('id', root)) ? 'name' : 'id';
    const searchData: object = getObject(parent, key, isFileSystemData(parent) ? getValue('id', data) : getValue('name', data));
    if (isNullOrUndefined(searchData))
    {
        if (!isRoot)
        {
            parent.notify(events.clearPathInit, { selectedNode: parent.pathId[parent.pathId.length - 1] });
        }
        else
        {
            setNextPath(parent, parent.path);
            return;
        }
    }
    else
    {
        const id: string = getValue('_fm_id', searchData);
        parent.setProperties({ path: parent.originalPath }, true);
        parent.pathId.push(id);
        parent.itemData = [searchData];
        parent.pathNames.push(getValue('name', searchData));
    }
    read(parent, (parent.path !== parent.originalPath) ? events.initialEnd : events.finalizeEnd, parent.path);
}

// =============================================================================
// Section: Paste / drag-and-drop helpers
// =============================================================================

/**
 * Resolves the paste target path, validates the move/copy against the sub-folder and
 * same-folder rules, and either dispatches the paste operation or surfaces the matching dialog.
 *
 * @param {IFileManager} parent - The FileManager control instance.
 * @returns {void}
 * @private
 */
export function pasteHandler(parent: IFileManager): void {
    parent.isDragDrop = false;
    if (parent.selectedNodes.length === 0 || !parent.enablePaste) {
        return;
    }
    const path: string = (parent.folderPath === '') ? parent.path : parent.folderPath;
    if (parent.activeModule === 'navigationpane' && !parent.selectedNodes[0].includes('/')) {
        parent.targetPath = getTargetPath(parent, parent.actionRecords[0]);
    }
    const isInvalidMove: boolean = validateSubFolder(parent, <{ [key: string]: Object; }[]>parent.actionRecords, path, parent.path);
    if (isInvalidMove) {
        return;
    }
    if ((parent.fileAction === 'move' && parent.targetPath !== path) || parent.fileAction === 'copy') {
        parent.notify(events.pasteInit, {});
        paste(parent, parent.targetPath, parent.selectedNodes, path, parent.fileAction, [], parent.actionRecords);
        return;
    }
    parent.enablePaste = false;
    parent.notify(events.hidePaste, {});
    removeBlur(parent);
    showPasteErrorDialog(parent, 'Same-Folder-Error');
}

/**
 * Validates that none of the items being moved/copied is a sub-folder of the drop target,
 * or the same folder as the drop target. Shows the appropriate dialog and returns `true`
 * if the move should be blocked.
 *
 * @param {IFileManager} parent - The FileManager control instance.
 * @param {Object[]} data - The records being moved or copied.
 * @param {string} dropPath - The destination path.
 * @param {string} dragPath - The source path.
 * @returns {boolean} `true` if the move/copy is invalid and should be blocked.
 * @private
 */
export function validateSubFolder(parent: IFileManager, data: { [key: string]: Object; }[], dropPath: string, dragPath: string): boolean {
    for (let i: number = 0; i < data.length; i++) {
        const record: { [key: string]: Object } = data[i as number];
        if (!getValue('isFile', record)) {
            if (isFolderDropIntoItself(parent, record, dropPath, dragPath)) {
                showPasteErrorDialog(parent, 'Sub-Folder-Error');
                return true;
            }
            continue;
        }
        if (isFileDropIntoSameFolder(parent, i, dropPath, dragPath)) {
            showPasteErrorDialog(parent, 'Same-Folder-Error');
            return true;
        }
    }
    return false;
}

/**
 * Returns `true` if `record` represents a folder whose full path is a prefix of `dropPath`
 * (i.e. dropping into one of its own descendants).
 *
 * @param {IFileManager} parent - The FileManager control instance.
 * @param {Object} record - The data record being moved.
 * @param {string} dropPath - The destination path.
 * @param {string} dragPath - The source path.
 * @returns {boolean} `true` if the folder is being dropped into its own subtree.
 * @private
 */
function isFolderDropIntoItself(parent: IFileManager, record: { [key: string]: Object }, dropPath: string, dragPath: string): boolean {
    const tempTarget: string = getFullPath(parent, record, dragPath);
    return dropPath.indexOf(tempTarget) === 0;
}

/**
 * Returns `true` if the file at `index` is being dropped into the same folder it came from.
 *
 * @param {IFileManager} parent - The FileManager control instance.
 * @param {number} index - The index of the file within the drag set.
 * @param {string} dropPath - The destination path.
 * @param {string} dragPath - The source path.
 * @returns {boolean} `true` if the source and destination paths resolve to the same folder.
 * @private
 */
function isFileDropIntoSameFolder(parent: IFileManager, index: number, dropPath: string, dragPath: string): boolean {
    const name: Object = parent.dragData[index as number] ? parent.dragData[index as number].name : null;
    const srcData: string = isFileSystemData(parent) ? name as string : parent.dragNodes[index as number];
    if (!srcData) {
        return false;
    }
    const len: number = srcData.lastIndexOf('/');
    if (len <= 0) {
        return false;
    }
    const sourceParentPath: string = dragPath + srcData.substring(0, len + 1);
    return sourceParentPath === dropPath;
}

/**
 * Shows the standard 402 paste-error dialog using the supplied locale key.
 *
 * @param {IFileManager} parent - The FileManager control instance.
 * @param {string} localeKey - The locale key for the error message (e.g. `'Same-Folder-Error'`).
 * @returns {void}
 * @private
 */
function showPasteErrorDialog(parent: IFileManager, localeKey: string): void {
    const result: ReadArgs = {
        files: null,
        error: {
            code: '402',
            message: getLocaleText(parent, localeKey),
            fileExists: null
        }
    };
    createDialog(parent, 'Error', result);
}

/**
 * Handles a drag-drop completion. Normalises paths, validates against the sub-folder rules,
 * and triggers the paste operation when the drop target is valid and distinct from the source.
 *
 * @param {IFileManager} parent - The FileManager control instance.
 * @returns {void}
 * @private
 */
export function dropHandler(parent: IFileManager): void {
    parent.isDragDrop = true;
    if (parent.dragData.length === 0) {
        return;
    }
    parent.dragPath = parent.dragPath.replace(/\\/g, '/');
    parent.dropPath = parent.dropPath.replace(/\\/g, '/');
    const isInvalidMove: boolean = validateSubFolder(parent, parent.dragData, parent.dropPath, parent.dragPath);
    if (isInvalidMove || parent.dragPath === parent.dropPath) {
        return;
    }
    parent.itemData = [parent.dropData];
    paste(parent, parent.dragPath, parent.dragNodes, parent.dropPath, 'move', [], parent.dragData);
    parent.notify(events.pasteInit, {});
}

/**
 * Gets the parent path
 *
 * @param {string} oldPath - specifies the old path.
 * @returns {string} - returns the parent path.
 * @private
 */
export function getParentPath(oldPath: string): string {
    const path: string[] = oldPath.split('/');
    let newPath: string = path[0] + '/';
    for (let i: number = 1; i < path.length - 2; i++) {
        newPath += path[i as number] + '/';
    }
    return newPath;
}

/**
 * Composes the directory path for a server `cwd` payload, honouring `hasId`/`filterId` and
 * file-system vs service data sources.
 *
 * @param {IFileManager} parent - The FileManager control instance.
 * @param {ReadArgs} args - The server response whose `cwd` is being read.
 * @returns {string} The composed directory path.
 * @private
 */
export function getDirectoryPath(parent: IFileManager, args: ReadArgs): string {
    const filePath: string = getValue(parent.hasId ? 'id' : 'name', args.cwd) + '/';
    let fPath: string = getValue(parent.hasId && !isNullOrUndefined(parent.ajaxSettings.url) ? 'filterId' : 'filterPath', args.cwd);
    if (!isNOU(fPath) && isFileSystemData(parent) && fPath !== '' && fPath !== '\\') {
        fPath = '\\' + args.cwd.parentId + '\\';
    }
    if (isNOU(fPath)) {
        return isFileSystemData(parent) ? filePath : parent.path + filePath;
    }
    if (fPath === '') {
        return '/';
    }
    return fPath.replace(/\\/g, '/').replace(/^.*?(?=\/)/, '') + filePath;
}

/**
 * Finalises a paste operation: clears duplicates, accumulates paste nodes, fires `success`,
 * and re-reads the affected directories (drop path, current path, or both).
 *
 * @param {IFileManager} parent - The FileManager control instance.
 * @param {string} operation - `'move'` or `'copy'`.
 * @param {ReadArgs} result - The paste operation result returned by the service.
 * @returns {void}
 * @private
 */
export function doPasteUpdate(parent: IFileManager, operation: string, result: ReadArgs): void {
    notifyMoveResult(parent, operation, result);
    if (parent.duplicateItems.length === 0) {
        parent.pasteNodes = [];
    }
    accumulatePasteNodes(parent, result);
    parent.duplicateItems = [];
    parent.duplicateRecords = [];
    parent.isDropEnd = parent.isDragDrop && !parent.isPasteError;
    parent.trigger('success', { action: operation, result: result });
    refreshAfterPaste(parent);
}

/**
 * Fires the appropriate cut/drag end event for a move operation.
 *
 * @param {IFileManager} parent - The FileManager control instance.
 * @param {string} operation - `'move'` or `'copy'`.
 * @param {ReadArgs} result - The paste operation result.
 * @returns {void}
 * @private
 */
function notifyMoveResult(parent: IFileManager, operation: string, result: ReadArgs): void {
    if (operation !== 'move') {
        return;
    }
    if (!parent.isDragDrop) {
        parent.enablePaste = false;
        parent.notify(events.hidePaste, {});
        parent.notify(events.cutEnd, result);
        return;
    }
    parent.notify(events.dragEnd, result);
}

/**
 * Appends each pasted file to `pasteNodes` and, for drag-drops, to `droppedObjects`.
 *
 * @param {IFileManager} parent - The FileManager control instance.
 * @param {ReadArgs} result - The paste operation result whose `files` are appended.
 * @returns {void}
 * @private
 */
function accumulatePasteNodes(parent: IFileManager, result: ReadArgs): void {
    for (let count: number = 0; count < result.files.length; count++) {
        const file: Object = result.files[count as number];
        parent.pasteNodes.push(<string>getValue(parent.hasId ? 'id' : 'name', file));
        if (parent.isDragDrop) {
            parent.droppedObjects.push(file);
        }
    }
}

/**
 * Decides which directories need to be re-read after a paste and triggers the appropriate read.
 *
 * @param {IFileManager} parent - The FileManager control instance.
 * @returns {void}
 * @private
 */
function refreshAfterPaste(parent: IFileManager): void {
    if (parent.isDragDrop && parent.path !== parent.dropPath) {
        readDropPath(parent);
        return;
    }
    if (!parent.isDragDrop || parent.path === parent.dragPath || parent.path === parent.dropPath || parent.isSearchDrag) {
        parent.isPathDrag = false;
        read(parent, events.pasteEnd, parent.path);
        return;
    }
    readDropPath(parent);
}

/**
 * Reads the drop path
 *
 * @param {IFileManager} parent - specifies the parent.
 * @returns {void}
 * @private
 */
export function readDropPath(parent: IFileManager): void {
    let pathId: string = getValue('_fm_id', parent.dropData);
    parent.expandedId = pathId;
    parent.itemData = [parent.dropData];
    if (parent.isPathDrag) {
        parent.notify(events.pathDrag, parent.itemData);
    } else {
        parent._savedPath = parent.path;
        parent._savedPathNames = parent.pathNames.slice();
        parent._savedPathId = parent.pathId.slice();
        if (parent.navigationpaneModule) {
            let node: Element = select('[data-uid="' + pathId + '"]', parent.navigationpaneModule.treeObj.element);
            if (!node) {
                const liElement: Element = document.querySelector('[data-id = "' + getValue('id', parent.dropData) + '"]');
                pathId = liElement.getAttribute('data-uid');
                node = select('[data-uid="' + pathId + '"]', parent.navigationpaneModule.treeObj.element);
            }
            updatePath(<HTMLLIElement>node, parent.dropData, parent);
        }
        read(parent, events.dropPath, parent.dropPath);
    }
}

/**
 * Removes moved items from source cache and fires pathChanged event without server read.
 * Called when drag-drop's fileOpen is cancelled and layout needs refresh.
 *
 * @param {IFileManager} parent - specifies the parent.
 * @param {ReadArgs} result - read result (unused, shape compatibility).
 * @returns {void}
 * @private
 */
export function refreshSourceAfterDropPrevent(parent: IFileManager, result?: ReadArgs): void {
    if (!parent.isDragDrop) { return; }
    const dropped: Object[] = parent.droppedObjects;
    const pathIds: string[] = parent.pathId;
    if (!dropped || !dropped.length || !pathIds || !pathIds.length) { return; }
    const sourceId: string = pathIds[pathIds.length - 1];
    if (!sourceId) { return; }
    const getProperty: (key: string, obj: any) => any = getValue as any;
    const keyField: string = parent.hasId ? 'id' : 'name';
    const children: { [key: string]: Object; }[] = getProperty(sourceId, parent.feFiles);
    if (!children || !children.length) { return; }
    const moved: { [key: string]: boolean } = Object.create(null);
    for (let i: number = 0, dlen: number = dropped.length; i < dlen; i++) {
        const name: string = getProperty(keyField, dropped[i as number]);
        if (!isNOU(name)) { moved[name as string] = true; }
    }
    if (Object.keys(moved).length === 0) { return; }
    const resultData: { [key: string]: Object; }[] = [];
    let hasMove: boolean = false;
    for (let j: number = 0, clen: number = children.length; j < clen; j++) {
        const child: { [key: string]: Object; } = children[j as number];
        if (moved[getProperty(keyField, child)]) {
            hasMove = true;
            continue;
        }
        resultData.push(child);
    }
    if (!hasMove) { return; }
    setValue(sourceId, resultData, parent.feFiles);
    parent.notify(events.pathChanged, { files: resultData } as ReadArgs);
}

/**
 * Gets the duplicated path
 *
 * @param {IFileManager} parent - specifies the parent.
 * @param {string} name - specifies the name.
 * @returns {object} - returns the duplicated path.
 * @private
 */
export function getDuplicateData(parent: IFileManager, name: string): object {
    let data: object = null;
    const records: object[] = parent.isDragDrop ? parent.dragData : parent.actionRecords;
    for (let i: number = 0; i < records.length; i++) {
        if (getValue('name', records[i as number]) === name) {
            data = records[i as number];
            break;
        }
    }
    return data;
}

/**
 * Builds the visual clone element shown under the cursor while a drag is in progress
 * and attaches it to `parent.element`.
 *
 * @param {IFileManager} parent - The FileManager control instance.
 * @returns {void}
 * @private
 */
export function createVirtualDragElement(parent: IFileManager): void {
    parent.isSearchDrag = parent.breadcrumbbarModule.searchObj.element.value !== '';
    if (parent.activeModule !== 'navigationpane') {
        populateDragNodes(parent);
    }
    const clone: HTMLElement = parent.createElement('div', { className: CLS.CLONE });
    if (isCustomDragTemplate(parent)) {
        renderTemplateClone(parent, clone);
    } else {
        renderDefaultClone(parent, clone);
    }
    appendCountBadge(parent, clone);
    parent.virtualDragElement = clone;
    parent.element.appendChild(parent.virtualDragElement);
}

/**
 * Seeds `parent.dragNodes` from the current selection, falling back to the drag origin name
 * when no item is selected.
 *
 * @param {IFileManager} parent - The FileManager control instance.
 * @returns {void}
 * @private
 */
function populateDragNodes(parent: IFileManager): void {
    parent.dragNodes = [];
    parent.selectedItems.forEach((item: string) => parent.dragNodes.push(item));
    if (parent.selectedItems.length === 0 && parent.dragData && parent.dragData.length === 1) {
        parent.dragNodes.push(getItemName(parent, parent.dragData[0]));
    }
}

/**
 * Returns whether the active view uses a custom large-icons or navigation-pane template.
 *
 * @param {IFileManager} parent - The FileManager control instance.
 * @returns {boolean} `true` if a custom template should be cloned for the drag.
 * @private
 */
function isCustomDragTemplate(parent: IFileManager): boolean {
    const isLargeIconsTemplate: boolean = parent.activeModule === 'largeiconsview' && !isNullOrUndefined(parent.largeIconsTemplate);
    const isNavigationPaneTemplate: boolean = parent.activeModule === 'navigationpane' && !isNullOrUndefined(parent.navigationPaneTemplate);
    return isLargeIconsTemplate || isNavigationPaneTemplate;
}

/**
 * Clones the source element's HTML into `clone` and tags it for the drag overlay.
 *
 * @param {IFileManager} parent - The FileManager control instance.
 * @param {HTMLElement} clone - The clone container being assembled.
 * @returns {void}
 * @private
 */
function renderTemplateClone(parent: IFileManager, clone: HTMLElement): void {
    const dragLi: Element = parent.activeElements[0];
    const rawClone: HTMLElement = dragLi.cloneNode(true) as HTMLElement;
    const templateClone: HTMLElement = parent.createElement('div');
    templateClone.innerHTML = rawClone.innerHTML;
    clone.appendChild(templateClone);
    clone.classList.add('e-fm-template');
}

/**
 * Renders the default icon-and-name drag clone.
 *
 * @param {IFileManager} parent - The FileManager control instance.
 * @param {HTMLElement} clone - The clone container being assembled.
 * @returns {void}
 * @private
 */
function renderDefaultClone(parent: IFileManager, clone: HTMLElement): void {
    const cloneIcon: HTMLElement = parent.createElement('div', {
        className: 'e-fe-icon ' + fileType(parent.dragData[0])
    });
    const cloneName: HTMLElement = parent.createElement('div', {
        className: 'e-fe-name',
        innerHTML: <string>parent.dragData[0].name
    });
    const content: HTMLElement = parent.createElement('div', { className: 'e-fe-content' });
    content.appendChild(cloneIcon);
    content.appendChild(cloneName);
    clone.appendChild(content);
}

/**
 * Appends the "N items" badge to the clone when more than one item is being dragged.
 *
 * @param {IFileManager} parent - The FileManager control instance.
 * @param {HTMLElement} clone - The clone container being assembled.
 * @returns {void}
 * @private
 */
function appendCountBadge(parent: IFileManager, clone: HTMLElement): void {
    if (parent.dragNodes.length <= 1) {
        return;
    }
    const isTemplate: boolean = clone.classList.contains('e-fm-template');
    const badge: HTMLElement = parent.createElement('span', {
        className: isTemplate ? 'e-fe-count e-fm-template' : 'e-fe-count',
        innerHTML: (parent.dragNodes.length).toString(10)
    });
    clone.appendChild(badge);
}

/**
 * Drops the stop handler
 *
 * @param {IFileManager} parent - specifies the parent.
 * @param {DragEventArgs} args - specifies the drag event arguements.
 * @returns {void}
 * @private
 */
export function dragStopHandler(parent: IFileManager, args: DragEventArgs): void {
    const dragArgs: FileDragEventArgs = args;
    dragArgs.cancel = false;
    if (parent.treeExpandTimer != null) {
        window.clearTimeout(parent.treeExpandTimer);
        parent.treeExpandTimer = null;
    }
    removeDropTarget(parent);
    parent.element.classList.remove('e-fe-drop', 'e-no-drop');
    removeBlur(parent);
    parent.uploadObj.dropArea = <HTMLElement>select('#' + parent.element.id + CLS.CONTENT_ID, parent.element);
    const virtualEle: Element = select('.' + CLS.CLONE, parent.element);
    if (virtualEle) { detach(virtualEle); }
    getTargetModule(parent, args.target);
    parent.notify(events.dropInit, args);
    removeBlur(parent, 'hover');
    dragArgs.fileDetails = parent.dragData;
    parent.trigger('fileDragStop', dragArgs, (dragArgs: FileDragEventArgs) => {
        if (!dragArgs.cancel && !isNOU(parent.targetModule) && parent.targetModule !== '' && parent.dragCount > 2) {
            dropHandler(parent);
        }
        parent.dragCount = 0;
    });
}

/**
 * Drag the start handler
 *
 * @param {IFileManager} parent - specifies the parent.
 * @param {'DragEventArgs'} args - specifies the drag event arguements.
 * @param {Draggable} dragObj - specifies the drag event arguements.
 * @returns {void}
 * @private
 */
export function dragStartHandler(parent: IFileManager, args: DragEventArgs, dragObj: Draggable): void {
    const dragArgs: FileDragEventArgs = args;
    dragArgs.cancel = false;
    dragArgs.fileDetails = parent.dragData;
    parent.dragCount = 0;
    parent.droppedObjects = [];
    if (!parent.allowDragAndDrop || ((parent.activeModule === 'navigationpane') &&
        (closest(args.element, 'li').getAttribute('data-uid') === parent.pathId[0]))) {
        dragArgs.cancel = true;
    }
    if ((parent.activeModule === 'navigationpane') &&
        (parent.pathId.indexOf(closest(args.element, 'li').getAttribute('data-uid')) !== -1)) {
        parent.isPathDrag = true;
    } else {
        parent.isPathDrag = false;
    }
    removeBlur(parent);
    if (dragArgs.cancel) {
        dragObj.intDestroy(args.event);
        dragCancel(parent);
    } else if (!dragArgs.cancel) {
        let i: number = 0;
        while (i < parent.activeElements.length) {
            addBlur(parent.activeElements[i as number]);
            i++;
        }
        parent.trigger('fileDragStart', dragArgs, (dragArgs: FileDragEventArgs) => {
            if (dragArgs.cancel) {
                dragObj.intDestroy(args.event);
                dragCancel(parent);
            } else {
                parent.uploadObj.dropArea = null;
            }
        });
    }
}

/**
 * Drag the cancel handler
 *
 * @param {IFileManager} parent - specifies the parent.
 * @returns {void}
 * @private
 */
export function dragCancel(parent: IFileManager): void {
    removeBlur(parent);
    const virtualEle: Element = select('.' + CLS.CLONE, parent.element);
    if (virtualEle) { detach(virtualEle); }
}

/**
 * Remove drop target handler
 *
 * @param {IFileManager} parent - specifies the parent.
 * @returns {void}
 * @private
 */
export function removeDropTarget(parent: IFileManager): void {
    removeItemClass(parent, CLS.DROP_FOLDER);
    removeItemClass(parent, CLS.DROP_FILE);
}

/**
 * Remove item class handler
 *
 * @param {IFileManager} parent - specifies the parent.
 * @param {string} value - specifies the value.
 * @returns {void}
 * @private
 */
export function removeItemClass(parent: IFileManager, value: string): void {
    const ele: NodeListOf<Element> = parent.element.querySelectorAll('.' + value);
    for (let i: number = 0; i < ele.length; i++) {
        ele[i as number].classList.remove(value);
    }
}

/**
 * Auto-scrolls `scrollParent` vertically when `clientY` is within
 * {@link SCROLL_EDGE_THRESHOLD} pixels of the parent's top or bottom edge.
 * The scroll step depends on `parent.targetModule` and the height of one row.
 *
 * @param {Element} scrollParent - The element that should be scrolled.
 * @param {IFileManager} parent - The FileManager control instance.
 * @param {string} nodeClass - The class used to look up a representative row inside `scrollParent`.
 * @param {number} clientY - The mouse Y coordinate relative to the viewport.
 * @returns {void}
 * @private
 */
export function scrollHandler(scrollParent: Element, parent: IFileManager, nodeClass: string, clientY: number): void {
    const node: HTMLElement = select('.' + nodeClass, scrollParent);
    if (isNullOrUndefined(node)) {
        return;
    }
    const elementData: DOMRect | ClientRect = scrollParent.getBoundingClientRect();
    const step: number = computeAutoScrollStep(parent, node);
    if (clientY >= (elementData.top + scrollParent.clientHeight - SCROLL_EDGE_THRESHOLD)) {
        scrollParent.scrollBy(0, step);
    } else if (clientY <= (elementData.top + SCROLL_EDGE_THRESHOLD)) {
        scrollParent.scrollBy(0, -step);
    }
}

/**
 * Computes the vertical scroll step (in pixels) used by {@link scrollHandler},
 * biased slightly larger for navigation-pane and details-view targets.
 *
 * @param {IFileManager} parent - The FileManager control instance.
 * @param {HTMLElement} node - The representative row used to measure `offsetHeight`.
 * @returns {number} The scroll step (positive number of pixels).
 * @private
 */
function computeAutoScrollStep(parent: IFileManager, node: HTMLElement): number {
    const isListLikeTarget: boolean = parent.targetModule === 'navigationpane' || parent.targetModule === 'detailsview';
    return node.offsetHeight / (isListLikeTarget ? 2.5 : 4.5);
}

/**
 * Dragging handler
 *
 * @param {IFileManager} parent - specifies the parent.
 * @param {DragEventArgs} args - specifies the arguements.
 * @returns {void}
 * @private
 */
export function draggingHandler(parent: IFileManager, args: DragEventArgs): void {
    const dragArgs: FileDragEventArgs = args;
    dragArgs.fileDetails = parent.dragData;
    let canDrop: boolean = false;
    getTargetModule(parent, args.target);
    removeDropTarget(parent);
    if (parent.treeExpandTimer != null) {
        window.clearTimeout(parent.treeExpandTimer);
        parent.treeExpandTimer = null;
    }
    removeBlur(parent, 'hover');
    let node: Element = null;
    let scrollParent: Element;
    if (parent.targetModule === 'navigationpane') {
        node = closest(args.target, 'li');
        node.classList.add(CLS.HOVER, CLS.DROP_FOLDER);
        canDrop = true;
        /* istanbul ignore next */
        parent.treeExpandTimer = window.setTimeout(() => { parent.notify(events.dragging, args); }, TREE_EXPAND_DELAY_MS);
        scrollParent = parent.navigationpaneModule.treeObj.element.parentElement;
        scrollHandler(scrollParent, parent, 'e-level-2', args.event.y);
    } else if (parent.targetModule === 'detailsview') {
        node = closest(args.target, 'tr');
        if (node && node.querySelector('.' + CLS.FOLDER) && !node.classList.contains(CLS.BLUR)) {
            node.classList.add(CLS.DROP_FOLDER);
        } else if (node && !node.querySelector('.' + CLS.FOLDER) && !node.classList.contains(CLS.BLUR)) {
            node.classList.add(CLS.DROP_FILE);
        }
        canDrop = true;
        scrollParent = parent.detailsviewModule.gridObj.element.querySelector('.e-content');
        scrollHandler(scrollParent, parent, 'e-row', args.event.y);
    } else if (parent.targetModule === 'largeiconsview') {
        node = closest(args.target, 'li');
        if (node && node.querySelector('.' + CLS.FOLDER) && !node.classList.contains(CLS.BLUR)) {
            node.classList.add(CLS.HOVER, CLS.DROP_FOLDER);
        }
        canDrop = true;
        scrollParent = parent.largeiconsviewModule.element.firstElementChild;
        scrollHandler(scrollParent, parent, 'e-large-icon', args.event.y);
        /* istanbul ignore next */
    } else if (parent.targetModule === 'breadcrumbbar') {
        canDrop = true;
    }
    parent.element.classList.remove('e-fe-drop', 'e-no-drop');
    parent.element.classList.add(canDrop ? 'e-fe-drop' : 'e-no-drop');
    parent.dragCount = parent.dragCount + 1;
    parent.trigger('fileDragging', dragArgs);
}

/**
 * Object to string handler
 *
 * @param {Object} data - specifies the data.
 * @returns {string} returns string converted from Object.
 * @private
 */
// Ignored the message key value in permission object
export function objectToString(data: Object): string {
    let str: string = '';
    const keys: string[] = Object.keys(data);
    for (let i: number = 0; i < keys.length; i++) {
        if (keys[i as number] !== 'message') {
            str += (i === 0 ? '' : ', ') + keys[i as number] + ': ' + getValue(keys[i as number], data);
        }
    }
    return str;
}

/**
 * Get item name handler
 *
 * @param {IFileManager} parent - specifies the parent.
 * @param {Object} data - specifies the data.
 * @returns {string} returns the item name.
 * @private
 */
export function getItemName(parent: IFileManager, data: Object): string {
    if (parent.hasId) {
        return getValue('id', data);
    }
    return getName(parent, data);
}

/**
 * Get item name handler
 *
 * @param {IFileManager} parent - specifies the parent.
 * @param {Object} data - specifies the data.
 * @returns {void}
 * @private
 */
export function updateRenamingData(parent: IFileManager, data: Object): void {
    parent.itemData = [data];
    parent.currentItemText = getValue('name', data);
    parent.isFile = getValue('isFile', data);
    parent.filterPath = getValue('filterPath', data);
}

/**
 * Get item name handler
 *
 * @param {IFileManager} parent - specifies the parent.
 * @returns {void}
 * @private
 */
export function doRename(parent: IFileManager): void {
    if (!hasEditAccess(parent.itemData[0])) {
        createDeniedDialog(parent, parent.itemData[0], events.permissionEdit);
    } else {
        createDialog(parent, 'Rename');
    }
}

/* istanbul ignore next */
/**
 * Download handler
 *
 * @param {IFileManager} parent - specifies the parent.
 * @returns {void}
 * @private
 */
export function doDownload(parent: IFileManager): void {
    const items: Object[] = parent.itemData;
    for (let i: number = 0; i < items.length; i++) {
        if (!hasDownloadAccess(items[i as number])) {
            createDeniedDialog(parent, items[i as number], events.permissionDownload);
            return;
        }
    }
    if (parent.selectedItems.length > 0) {
        Download(parent, parent.path, parent.selectedItems);
    }
}

/**
 * Delete Files handler
 *
 * @param {IFileManager} parent - specifies the parent.
 * @param {Object[]} data - specifies the data.
 * @param {string[]} newIds - specifies the new Ids.
 * @returns {void}
 * @private
 */
export function doDeleteFiles(parent: IFileManager, data: Object[], newIds: string[]): void {
    for (let i: number = 0; i < data.length; i++) {
        if (!hasEditAccess(data[i as number])) {
            createDeniedDialog(parent, data[i as number], events.permissionEdit);
            return;
        }
    }
    parent.itemData = data;
    Delete(parent, newIds, parent.path, 'delete');
}
/* istanbul ignore next */
/**
 * Download files handler
 *
 * @param {IFileManager} parent - specifies the parent.
 * @param {Object[]} data - specifies the data.
 * @param {string[]} newIds - specifies the new Ids.
 * @returns {void}
 * @private
 */
export function doDownloadFiles(parent: IFileManager, data: Object[], newIds: string[]): void {
    for (let i: number = 0; i < data.length; i++) {
        if (!hasDownloadAccess(data[i as number])) {
            createDeniedDialog(parent, data[i as number], events.permissionDownload);
            return;
        }
    }
    parent.itemData = data;
    if (newIds.length > 0) {
        Download(parent, parent.path, newIds);
    }
}

/**
 * Download files handler
 *
 * @param {IFileManager} parent - specifies the parent.
 * @param {Object} data - specifies the data.
 * @param {string} action - specifies the actions.
 * @returns {void}
 * @private
 */
export function createDeniedDialog(parent: IFileManager, data: Object, action: string): void {
    const permission: Object = getValue('permission', data);
    let message: string = getValue('message', permission);
    const restriction: string = getValue('uploadContentFilter', permission) === 1 ? 'Folder Upload' : 'File Upload';
    if (message === '') {
        if (!isNOU(permission) && getValue('upload', permission) && getValue('uploadContentFilter', permission) === 1) {
            message = getLocaleText(parent, 'FolderUpload-Access-Message').replace('{0}', getValue('name', data)).replace('{1}', restriction);
        } else if (!isNOU(permission) && getValue('upload', permission) && getValue('uploadContentFilter', permission) === 2) {
            message = getLocaleText(parent, 'FileUpload-Access-Message').replace('{0}', getValue('name', data)).replace('{1}', restriction);
        } else {
            message = getLocaleText(parent, 'Access-Message').replace('{0}', getValue('name', data)).replace('{1}', action);
        }
    }
    const response: ReadArgs = {
        error: {
            code: '401',
            fileExists: null,
            message: message
        }
    };
    createDialog(parent, 'Error', response);
}

/**
 * Get Access Classes
 *
 * @param {Object} data - specifies the data.
 * @returns {string} - returns accesses classes.
 * @private
 */
export function getAccessClass(data: Object): string {
    return !hasReadAccess(data) ? 'e-fe-locked e-fe-hidden' : 'e-fe-locked';
}

// =============================================================================
// Section: Permission checks
// =============================================================================

/**
 * Returns whether `data` may be read.
 * When no `permission` object is attached, the entry is treated as fully accessible.
 *
 * @param {Object} data - The data record.
 * @returns {boolean} `true` if no permission is set or `permission.read` is truthy.
 * @private
 */
export function hasReadAccess(data: Object): boolean {
    const permission: Object = getValue('permission', data);
    return !permission || !!getValue('read', permission);
}

/**
 * Returns whether `data` may be edited.
 * Requires both `permission.read` and `permission.write`; unrestricted when no `permission`.
 *
 * @param {Object} data - The data record.
 * @returns {boolean} `true` if no permission is set or both read and write are allowed.
 * @private
 */
export function hasEditAccess(data: Object): boolean {
    return hasReadAndFlag(data, 'write');
}

/**
 * Returns whether `data` may have its contents written (folder upload/rename of children).
 * Requires both `permission.read` and `permission.writeContents`; unrestricted when no `permission`.
 *
 * @param {Object} data - The data record.
 * @returns {boolean} `true` if no permission is set or both read and writeContents are allowed.
 * @private
 */
export function hasContentAccess(data: Object): boolean {
    return hasReadAndFlag(data, 'writeContents');
}

/**
 * Returns whether `data` may receive uploads.
 * Requires both `permission.read` and `permission.upload`; unrestricted when no `permission`.
 *
 * @param {Object} data - The data record.
 * @returns {boolean} `true` if no permission is set or both read and upload are allowed.
 * @private
 */
export function hasUploadAccess(data: Object): boolean {
    return hasReadAndFlag(data, 'upload');
}

/**
 * Returns whether `data` may be downloaded.
 * Requires both `permission.read` and `permission.download`; unrestricted when no `permission`.
 *
 * @param {Object} data - The data record.
 * @returns {boolean} `true` if no permission is set or both read and download are allowed.
 * @private
 */
export function hasDownloadAccess(data: Object): boolean {
    return hasReadAndFlag(data, 'download');
}

/**
 * Common permission predicate: returns `true` when no `permission` is attached,
 * or when both `permission.read` and `permission[flag]` are truthy.
 *
 * @param {Object} data - The data record.
 * @param {string} flag - The companion permission flag (e.g. `'write'`, `'download'`).
 * @returns {boolean} `true` if access is permitted under the requested flag.
 * @private
 */
function hasReadAndFlag(data: Object, flag: string): boolean {
    const permission: Object = getValue('permission', data);
    if (!permission) {
        return true;
    }
    return !!(getValue('read', permission) && getValue(flag, permission));
}

/**
 * Create new folder handler
 *
 * @param {IFileManager} parent - specifies the parent.
 * @returns {void}
 * @private
 */
export function createNewFolder(parent: IFileManager): void {
    const details: Object = parent.itemData[0];
    if (!hasContentAccess(details)) {
        createDeniedDialog(parent, details, events.permissionEditContents);
    } else {
        createDialog(parent, 'NewFolder');
    }
}

/**
 * Upload item handler
 *
 * @param {IFileManager} parent - specifies the parent.
 * @returns {void}
 * @private
 */
export function uploadItem(parent: IFileManager): void {
    const details: Object = parent.itemData[0];
    if (!hasUploadAccess(details)) {
        createDeniedDialog(parent, details, events.permissionUpload);
    } else {
        const eleId: string = '#' + parent.element.id + CLS.UPLOAD_ID;
        const uploadEle: HTMLElement = document.querySelector(eleId);
        uploadEle.click();
    }
}

/**
 * Close dialog popup handler
 *
 * @param {IFileManager} parent - specifies the parent.
 * @returns {void}
 * @private
 */
export function closePopup(parent: IFileManager): void {
    if (!isNullOrUndefined(parent.dialogObj)) {
        parent.dialogObj.hide();
    }
}

/**
 * Get target path from item data.
 *
 * @param {IFileManager} parent - specifies the parent.
 * @param {Object} itemData - specifies the item elements.
 * @returns {string} returns the path.
 * @private
 */
export function getTargetPath(parent: IFileManager, itemData: Object): string {
    if (parent.hasId && !isNOU(getValue('filterId', itemData))) {
        return getValue('filterId', itemData).replace(/\\/g, '/').replace(/^[^/]+\//, '/');
    }
    else {
        return getValue('filterPath', itemData).replace(/\\/g, '/');
    }
}
/**
 * Validates access for each item in `itemData` against the requested action. On the first
 * denial, populates `parent.responseData.error` and returns the access message.
 *
 * @param {IFileManager} parent - The FileManager control instance.
 * @param {Object[]} itemData - The records being acted upon.
 * @param {string} action - The action key (e.g. `'copy'`, `'read'`, `'writeContents'`).
 * @param {boolean} isPathPermision - When `true`, validates against path-level read/writeContents;
 * when `false`, validates against read + (copy | write) for the requested action.
 * @returns {string} The empty string when all items have access; otherwise the access denial message.
 * @private
 */
export function getAccessDetails(parent: IFileManager, itemData: Object[], action: string, isPathPermision: boolean): string {
    let accessMessage: string = '';
    for (let i: number = 0; i < itemData.length; i++) {
        const item: Object = itemData[i as number];
        const permission: object = getValue('permission', item) || undefined;
        accessMessage = resolveAccessMessage(parent, item, permission, action, isPathPermision);
        if (accessMessage === '') {
            continue;
        }
        parent.responseData = buildAccessDeniedResponse(accessMessage);
        break;
    }
    return accessMessage;
}

/**
 * Resolves the access denial message for a single item, or returns `''` when access is granted.
 *
 * @param {IFileManager} parent - The FileManager control instance.
 * @param {Object} item - The data record.
 * @param {object} permission - The permission object (may be `undefined`).
 * @param {string} action - The action key.
 * @param {boolean} isPathPermision - When `true`, validates against path-level permissions.
 * @returns {string} The empty string when access is granted; otherwise the access denial message.
 * @private
 */
function resolveAccessMessage(parent: IFileManager, item: Object, permission: object, action: string, isPathPermision: boolean): string {
    if (!permission) {
        return '';
    }
    if (isPathPermision) {
        if (getValue('read', permission) && getValue('writeContents', permission)) {
            return '';
        }
    } else {
        const copyOrMovePermission: boolean = action === 'copy' ? getValue('copy', permission) : getValue('write', permission);
        if (getValue('read', permission) && copyOrMovePermission) {
            return '';
        }
    }
    const message: string = getValue('message', getValue('permission', item));
    const fallbackAction: string = isPathPermision ? 'writeContents' : action;
    return message !== '' ? message
        : getLocaleText(parent, 'Access-Message').replace('{0}', getValue('name', item)).replace('{1}', fallbackAction);
}

/**
 * Builds the standard 401 access-denied response payload.
 *
 * @param {string} message - The access denial message.
 * @returns {Object} The response payload to assign to `parent.responseData`.
 * @private
 */
function buildAccessDeniedResponse(message: string): { [key: string]: Object; } {
    return {
        cwd: null,
        details: null,
        error: {
            code: '401',
            message: message,
            fileExists: null
        },
        files: null
    };
}
