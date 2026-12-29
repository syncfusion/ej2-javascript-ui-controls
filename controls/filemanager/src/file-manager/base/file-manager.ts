import { Component, EmitType, ModuleDeclaration, isNullOrUndefined, L10n, closest, Collection, detach, selectAll, setStyleAttribute } from '@syncfusion/ej2-base';
import { Property, INotifyPropertyChanged, NotifyPropertyChanges, Complex, select, initializeTelemetry } from '@syncfusion/ej2-base';
import { createElement, addClass, removeClass, setStyleAttribute as setAttr, getUniqueID } from '@syncfusion/ej2-base';
import { isNullOrUndefined as isNOU, formatUnit, Browser, KeyboardEvents, KeyboardEventArgs } from '@syncfusion/ej2-base';
import { Event, EventHandler, getValue, setValue } from '@syncfusion/ej2-base';
import { Splitter, PanePropertiesModel } from '@syncfusion/ej2-layouts';
import { Dialog, createSpinner, hideSpinner, showSpinner, BeforeOpenEventArgs, BeforeCloseEventArgs } from '@syncfusion/ej2-popups';
import { createDialog, createExtDialog } from '../pop-up/dialog';
import { ToolbarSettings, ToolbarSettingsModel, AjaxSettings, NavigationPaneSettings, DetailsViewSettings } from '../models/index';
import { ToolbarItem, ToolbarItemModel } from'../models/index' ;
import { NavigationPaneSettingsModel, DetailsViewSettingsModel } from '../models/index';
import { AjaxSettingsModel, SearchSettings, SearchSettingsModel } from '../models/index';
import { Toolbar } from '../actions/toolbar';
import { DetailsView } from '../layout/details-view';
import { LargeIconsView } from '../layout/large-icons-view';
import { Uploader, UploaderModel, UploadingEventArgs, SelectedEventArgs, FileInfo, CancelEventArgs } from '@syncfusion/ej2-inputs';
import { UploadSettingsModel } from '../models/upload-settings-model';
import { UploadSettings } from '../models/upload-settings';
import * as events from './constant';
import * as CLS from './classes';
import { read, filter, createFolder, getAllFilesOperation } from '../common/operations';
import { FileManagerModel } from './file-manager-model';
import { ITreeView, IContextMenu, ViewType, SortOrder, FileDragEventArgs, RetryArgs, ReadArgs, FileSelectionEventArgs, FileData } from './interface';
import { BeforeSendEventArgs, SuccessEventArgs, FailureEventArgs, FileLoadEventArgs, FolderCreateEventArgs, DeleteEventArgs, RenameEventArgs, MoveEventArgs, SearchEventArgs } from './interface';
import { FileOpenEventArgs, FileSelectEventArgs, MenuClickEventArgs, MenuOpenEventArgs, MenuCloseEventArgs } from './interface';
import { ToolbarClickEventArgs, ToolbarCreateEventArgs, UploadListCreateArgs } from './interface';
import { PopupOpenCloseEventArgs, BeforePopupOpenCloseEventArgs, BeforeDownloadEventArgs, BeforeImageLoadEventArgs } from './interface';
import { refresh, getPathObject, getLocaleText, setNextPath, createDeniedDialog, getCssClass } from '../common/utility';
import { hasContentAccess, hasUploadAccess, updateLayout, createNewFolder, uploadItem, closePopup } from '../common/utility';
import { TreeView as BaseTreeView } from '@syncfusion/ej2-navigations';
import { ColumnModel } from '@syncfusion/ej2-grids';
import { ContextMenuSettingsModel } from '../models/contextMenu-settings-model';
import { ContextMenuSettings } from '../models/contextMenu-settings';
import { BreadCrumbBar } from '../actions/breadcrumb-bar';
import { MoveDialog } from '../pop-up/move-dialog';
import { ContextMenu } from '../pop-up/context-menu';
import { defaultLocale } from '../models/default-locale';
import { PositionModel } from '@syncfusion/ej2-base/src/draggable-model';
import { Virtualization } from '../actions/virtualization';
import { SortComparer } from './interface';

/**
 * The modules that react to the `modelChanged` notification raised by the
 * File Manager when a property changes.
 */
type PropertyChangeModule = 'common' | 'detailsview' | 'largeiconsview' | 'navigationpane' | 'toolbar' | 'breadcrumbbar';

/**
 * The FileManager component allows users to access and manage the file system through the web  browser. It can performs the
 * functionalities like add, rename, search, sort, upload and delete files or folders. And also it
 * provides an easy way of  dynamic injectable modules like toolbar, navigationpane, detailsview, largeiconsview.
 * ```html
 *  <div id="file"></div>
 * ```
 * ```typescript
 *  let feObj: FileManager = new FileManager();
 *  feObj.appendTo('#file');
 * ```
 */

@NotifyPropertyChanges
export class FileManager extends Component<HTMLElement> implements INotifyPropertyChanged {

    /* Internal modules */

    /** @hidden */
    public toolbarModule: Toolbar;

    /** @hidden */
    public detailsviewModule: DetailsView;

    /** @hidden */
    public navigationpaneModule: ITreeView;

    /** @hidden */
    public largeiconsviewModule: LargeIconsView;

    /** @hidden */
    public contextmenuModule: IContextMenu;

    /** @hidden */
    public breadcrumbbarModule: BreadCrumbBar;

    /** @hidden */
    public virtualizationModule: Virtualization;

    /* Internal variables */
    private keyboardModule: KeyboardEvents;
    private keyConfigs: { [key: string]: string };
    public filterData: Object = null;
    public originalPath: string;
    public filterPath: string;
    public filterId: string;
    public hasId: boolean;
    public pathNames: string[];
    public pathId: string[];
    public _savedPath: string;
    public _savedPathNames: string[];
    public _savedPathId: string[];
    public expandedId: string;
    public itemData: Object[];
    public visitedData: Object;
    public visitedItem: Element;
    public toolbarSelection: boolean;
    // Specifies the parent path of the CWD(this.path).
    public targetPath: string;
    public feParent: Object[];
    public feFiles: Object[];
    public activeElements: Element[];
    public activeModule: string;
    public targetModule: string;
    public treeObj: BaseTreeView;
    public dialogObj: Dialog;
    public viewerObj: Dialog;
    public extDialogObj: Dialog;
    public moveDialogObj: MoveDialog;
    public selectedNodes: string[] = [];
    public duplicateItems: string[] = [];
    public duplicateRecords: Object[] = [];
    public previousPath: string[] = [];
    public nextPath: string[] = [];
    public fileAction: string;
    public pasteNodes: string[];
    // Specifies response data of the file or folder.
    public responseData: { [key: string]: Object; };
    public existingFileCount: number = 0;
    public isLayoutChange: boolean = false;
    public replaceItems: string[];
    public createdItem: { [key: string]: Object; };
    public layoutSelectedItems: string[] = [];
    public renamedItem: { [key: string]: Object; };
    public renamedId: string = null;
    public uploadItem: string[] = [];
    public fileLength: number;
    public deleteRecords: string[] = [];
    public fileView: string;
    public isDevice: boolean;
    public isMobile: boolean;
    public isBigger: boolean;
    public isFile: boolean = false;
    public actionRecords: Object[];
    public activeRecords: Object[];
    public isCut: boolean = false;
    public isSearchCut: boolean = false;
    public isSearchDrag: boolean = false;
    public isPasteError: boolean = false;
    public isDuplicateHandlingByMove: boolean = false;
    public folderPath: string = '';
    public isSameAction: boolean = false;
    public currentItemText: string;
    public renameText: string;
    public isFiltered: boolean = false;
    // Specifies whether the sort by option is clicked or not.
    public isSortByClicked: boolean = false;
    public enablePaste: boolean = false;
    public splitterObj: Splitter;
    public persistData: boolean = false;
    public breadCrumbBarNavigation: HTMLElement;
    public breadCrumbNavElement: HTMLElement;
    public localeObj: L10n;
    public uploadObj: Uploader;
    public uploadDialogObj: Dialog;
    public retryArgs: RetryArgs[] = [];
    private isOpened: boolean = false;
    public isRetryOpened: boolean = false;
    public isPathDrag: boolean = false;
    public searchedItems: { [key: string]: Object; }[] = [];
    public searchWord: string;
    public retryFiles: FileInfo[] = [];
    public isApplySame: boolean = false;
    public uploadEventArgs: BeforeSendEventArgs;
    public dragData: { [key: string]: Object; }[] = [];
    public dragNodes: string[] = [];
    public dragPath: string = '';
    public dropPath: string = '';
    public isDragDrop: boolean = false;
    public virtualDragElement: HTMLElement;
    public dropData: Object;
    public treeExpandTimer: number = null;
    public dragCursorPosition: PositionModel = { left: 44, top: 18 };
    public isDropEnd: boolean = false;
    public dragCount: number = 0;
    public droppedObjects: Object[] = [];
    public destinationPath: string;
    public uploadingCount: number = 0;
    public uploadedCount: number = 0;
    //Specifies whether the operating system is MAC or not
    public isMac : boolean = false;
    public oldView: string;
    public oldPath: string;
    private viewElem: HTMLElement;
    private dragSelectElement: HTMLElement;
    private dragX: number;
    private dragY: number;
    private dragSelectedItems: string[] = [];
    private lastDragEvent: MouseEvent;
    private dragContainer: HTMLElement;

    /**
     * Specifies the AJAX settings of the file manager.
     *
     * @default {
     *  getImageUrl: null;
     *  url: null;
     *  uploadUrl: null;
     *  downloadUrl: null;
     * }
     */
    @Complex<AjaxSettingsModel>({}, AjaxSettings)
    public ajaxSettings: AjaxSettingsModel;

    /**
     * Specifies the array of data to populate folders/files in the File Manager.
     * The mandatory fields to be included in the JSON data are defined in fileData interface.
     * This interface can be extended to add additional fields as required.
     *
     * @default []
     */
    @Property([])
    public fileSystemData: { [key: string]: Object }[];

    /**
     * Enables or disables drag-and-drop of files.
     *
     * @default false
     */
    @Property(false)
    public allowDragAndDrop: boolean;

    /**
     * Specifies a template to render customized content for all the nodes. If the `navigationPaneTemplate` property
     * is set, the template content overrides the displayed node text in the File Manager navigation pane.
     * The property accepts a template string or HTML element ID holding the content.
     *
     * @default null
     * @angularType string | object
     * @reactType string | function | JSX.Element
     * @vueType string | function
     * @aspType string
     */
    @Property()
    public navigationPaneTemplate: string | Function;

    /**
     * Specifies a template to render customized content for all the files or folders in the large icons view. If the `largeIconsTemplate` property
     * is set, the template content overrides the displayed files or folders text in the File Manager large icons view. The property accepts template string
     * or HTML element ID holding the content.
     *
     * @default null
     * @angularType string | object
     * @reactType string | function | JSX.Element
     * @vueType string | function
     * @aspType string
     */
    @Property()
    public largeIconsTemplate: string | Function;

    /**
     * Enables or disables the multiple files selection of the file manager.
     *
     * @default true
     */
    @Property(true)
    public allowMultiSelection: boolean;

    /**
     * Gets or sets a boolean value that determines whether to display checkboxes in the file manager. If enabled, checkboxes are shown for files or folders on hover.
     *
     * @default true
     */
    @Property(true)
    public showItemCheckBoxes: boolean;

    /**
     * Specifies the context menu settings of the file manager.
     *
     * @default {
     *  file: ['Open','|', 'Cut', 'Copy', '|', 'Delete', 'Rename', '|', 'Details'],
     *  folder: ['Open','|', 'Cut', 'Copy', 'Paste', '|', 'Delete', 'Rename', '|', 'Details'],
     *  layout: ['SortBy', 'View', 'Refresh', '|', 'Paste', '|', 'NewFolder', 'Upload', '|', 'Details', '|', 'SelectAll'],
     *  visible: true,
     * }
     */
    @Complex<ContextMenuSettingsModel>({}, ContextMenuSettings)
    public contextMenuSettings: ContextMenuSettingsModel;

    /**
     * Specifies the root CSS class of the file manager that allows you to customize the appearance by overriding the styles.
     *
     * @default ''
     */
    @Property('')
    public cssClass: string;

    /**
     * Specifies the details view settings of the file manager.
     *
     * @default {
     * columns: [{
     * field: 'name', headerText: 'Name', minWidth: 120, template: '<span class="e-fe-text">${name}</span>',
     * customAttributes: { class: 'e-fe-grid-name'}}, { field: '_fm_modified', headerText: 'DateModified', type: 'dateTime',
     * format: 'MMMM dd, yyyy HH:mm', minWidth: 120, width: '190' }, { field: 'size', headerText: 'Size', minWidth: 90, width: '110',
     * template: '<span class="e-fe-size">${size}</span>' }
     * ]
     * }
     */
    @Complex<DetailsViewSettingsModel>({}, DetailsViewSettings)
    public detailsViewSettings: DetailsViewSettingsModel;

    /**
     * Defines whether to allow the cross-scripting site or not.
     *
     * @default true
     */
    @Property(true)
    public enableHtmlSanitizer: boolean;

    /**
     * Enables or disables persisting component's state between page reloads. If enabled, the following APIs will persist:
     * 1. `view`: Represents the previous view of the file manager.
     * 2. `path`: Represents the previous path of the file manager.
     * 3. `selectedItems`: Represents the previous selected items in the file manager.
     *
     * @default false
     */
    @Property(false)
    public enablePersistence: boolean;

    /**
     * Gets or sets a value that enables/disables the virtualization feature of the File Manager.
     * When enabled, the File Manager will only load a subset of files and folders based on the size of the view port, with the rest being loaded dynamically as the user scrolls vertically through the list.
     * This can improve performance when dealing with a large number of files and folders, as it reduces the initial load time and memory usage.
     *
     * @default false
     */
    @Property(false)
    public enableVirtualization: boolean;

    /**
     * Specifies the height of the file manager.
     *
     * @default '400px'
     */
    @Property('400px')
    public height: string | number;

    /**
     * Specifies the initial view of the file manager.
     * With the help of this property, initial view can be changed to details or largeicons view. The available views are:
     * * `LargeIcons`
     * * `Details`
     *
     * @default 'LargeIcons'
     */
    @Property('LargeIcons')
    public view: ViewType;

    /**
     * Specifies the navigationpane settings of the file manager.
     *
     * @default {
     *  maxWidth: '650px',
     *  minWidth: '240px',
     *  visible: true,
     *  sortOrder: 'None'
     * }
     */
    @Complex<NavigationPaneSettingsModel>({}, NavigationPaneSettings)
    public navigationPaneSettings: NavigationPaneSettingsModel;

    /**
     * Specifies the current path of the file manager.
     *
     * @default '/'
     */
    @Property('/')
    public path: string;

    /**
     * Specifies the target element in which the File Manager’s dialog will be displayed.
     * The default value is null, which refers to the File Manager element.
     *
     * @default null
     */
    @Property(null)
    public popupTarget: HTMLElement | string;

    /**
     * Specifies the search settings of the file manager.
     *
     * @default {
     *  allowSearchOnTyping: true,
     *  filterType: 'contains',
     *  ignoreCase: true
     * }
     */
    @Complex<SearchSettingsModel>({}, SearchSettings)
    public searchSettings: SearchSettingsModel;

    /**
     * Specifies the selected folders and files name of the  file manager.
     *
     * @default []
     */
    @Property()
    public selectedItems: string[];

    /**
     * Shows or hides the file extension in file manager.
     *
     * @default true
     */
    @Property(true)
    public showFileExtension: boolean;

    /**
     * Specifies the root folder alias name in file manager
     *
     * @default null
     */
    @Property(null)
    public rootAliasName: string;

    /**
     * Determines whether to show or hide hidden files and folders.
     * This is applicable only for storage systems that support attributes for controlling the visibility of data, including physical file directories and custom flat data handlers.
     *
     * @default false
     */
    @Property(false)
    public showHiddenItems: boolean;

    /**
     * Shows or hides the thumbnail images in largeicons view.
     *
     * @default true
     */
    @Property(true)
    public showThumbnail: boolean;

    /**
     * Specifies a value that indicates whether the folders and files are sorted in the ascending or descending order,
     * or they are not sorted at all. The available types of sort orders are,
     * `None` - Indicates that the folders and files are not sorted.
     * `Ascending` - Indicates that the folders and files are sorted in the ascending order.
     * `Descending` - Indicates that the folders and files are sorted in the descending order.
     *
     * @default 'Ascending'
     */
    @Property('Ascending')
    public sortOrder: SortOrder;

    /**
     * Specifies the field name being used as the sorting criteria to sort the files of the file manager component.
     *
     * @default 'name'
     */
    @Property('name')
    public sortBy: string;

    /**
     * Defines the custom sorting function.
     * The sort comparer function has the same functionality like
     * [`Array.sort`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/sort) sort comparer.
     * This can be used to customize the default sorting functionalities with required comparison values.
     *
     * @default null
     * @aspType string
     */
    @Property(null)
    public sortComparer: SortComparer | string;

    /**
     * Gets or sets a value that indicates whether the File Manager allows multiple items selection with mouse dragging.
     * Set this property to true to allow users to select multiple items with mouse drag as like file explorer. Hover over
     * the files or folders and drag the mouse to select the required items.
     *
     * @default false
     */
    @Property(false)
    public enableRangeSelection: boolean;

    /**
     * Specifies the group of items aligned horizontally in the toolbar.
     *
     * @default {
     *  items: ['NewFolder', 'Upload', 'Cut', 'Copy', 'Paste', 'Delete',
     *  'Download', 'Rename', 'SortBy', 'Refresh', 'Selection', 'View', 'Details'],
     *  visible: true
     * }
     */
    @Complex<ToolbarSettingsModel>({}, ToolbarSettings)
    public toolbarSettings: ToolbarSettingsModel;

    /**
     * An array of items that are used to configure File Manager toolbar items.
     *
     * @remarks
     * Use this property if you want to include custom toolbar items along with existing toolbar items. If both `toolbarSettings` and `toolbarItems` are defined, then items will be rendered based on toolbarItems.
     *
     * @default []
     *
     */
    @Collection<ToolbarItemModel>([], ToolbarItem)
    public toolbarItems: ToolbarItemModel[];

    /**
     * Specifies the upload settings for the file manager.
     *
     * @default {
     *  autoUpload: true,
     *  minFileSize: 0,
     *  maxFileSize: 30000000,
     *  allowedExtensions: '',
     *  autoClose: false,
     *  directoryUpload: false,
     *  sequentialUpload: false
     * }
     */
    @Complex<UploadSettingsModel>({}, UploadSettings)
    public uploadSettings: UploadSettingsModel;

    /**
     * Specifies the width of the file manager.
     *
     * @default '100%'
     */
    @Property('100%')
    public width: string | number;

    /**
     * Triggers before the file/folder is rendered.
     *
     * @event fileLoad
     */
    @Event()
    public fileLoad: EmitType<FileLoadEventArgs>;

    /**
     * Triggers before the file/folder is opened.
     *
     * @event fileOpen
     */
    @Event()
    public fileOpen: EmitType<FileOpenEventArgs>;

    /**
     * Triggers before sending the download request to the server.
     *
     * @event beforeDownload
     */
    @Event()
    public beforeDownload: EmitType<BeforeDownloadEventArgs>;

    /**
     * Triggers before sending the getImage request to the server.
     *
     * @event beforeImageLoad
     */
    @Event()
    public beforeImageLoad: EmitType<BeforeImageLoadEventArgs>;

    /**
     * Triggers before the dialog is closed.
     *
     * @event beforePopupClose
     */
    @Event()
    public beforePopupClose: EmitType<BeforePopupOpenCloseEventArgs>;

    /**
     * Triggers before the dialog is opened.
     *
     * @event beforePopupOpen
     */
    @Event()
    public beforePopupOpen: EmitType<BeforePopupOpenCloseEventArgs>;

    /**
     * Triggers before sending the AJAX request to the server.
     *
     * @event beforeSend
     */
    @Event()
    public beforeSend: EmitType<BeforeSendEventArgs>;

    /**
     * Triggers when the file manager component is created.
     *
     * @event created
     */
    @Event()
    public created: EmitType<Object>;
    /**
     * This event is triggered before a folder is created. It allows for the restriction of folder creation based on the application's use case.
     *
     * @event beforeFolderCreate
     */
    @Event()
    public beforeFolderCreate: EmitType<FolderCreateEventArgs>;
    /**
     * This event is triggered when a folder is successfully created. It provides an opportunity to retrieve details about the newly created folder.
     *
     * @event folderCreate
     */
    @Event()
    public folderCreate: EmitType<FolderCreateEventArgs>;

    /**
     * Triggers when the file manager component is destroyed.
     *
     * @event destroyed
     */
    @Event()
    public destroyed: EmitType<Object>;
    /**
     * This event is triggered before the deletion of a file or folder occurs. It can be utilized to prevent the deletion of specific files or folders. Any actions, such as displaying a spinner for deletion, can be implemented here.
     *
     * @event beforeDelete
     */
    @Event()
    public beforeDelete: EmitType<DeleteEventArgs>;
    /**
     * This event is triggered after the file or folder is deleted successfully. The deleted file or folder details can be retrieved here. Additionally, custom elements' visibility can be managed here based on the application's use case.
     *
     * @event delete
     */
    @Event()
    public delete: EmitType<DeleteEventArgs>;
    /**
     * This event is triggered when a file or folder is about to be renamed. It allows for the restriction of the rename action for specific folders or files by utilizing the cancel option.
     *
     * @event beforeRename
     */
    @Event()
    public beforeRename: EmitType<RenameEventArgs>;
    /**
     * This event is triggered when a file or folder is successfully renamed. It provides an opportunity to fetch details about the renamed file.
     *
     * @event rename
     */
    @Event()
    public rename: EmitType<RenameEventArgs>;
    /**
     * This event is triggered when a file or folder begins to move from its current path through a copy/cut and paste action.
     *
     * @event beforeMove
     */
    @Event()
    public beforeMove: EmitType<MoveEventArgs>;
    /**
     * This event is triggered when a file or folder is pasted into the destination path.
     *
     * @event move
     */
    @Event()
    public move: EmitType<MoveEventArgs>;

    /**
     * This event is triggered when a search action occurs in the search bar of the File Manager component. It triggers each character entered in the input during the search process.
     *
     * @event search
     */
    @Event()
    public search: EmitType<SearchEventArgs>;


    /**
     * Triggers when the file/folder dragging is started.
     *
     * @event fileDragStart
     */
    @Event()
    public fileDragStart: EmitType<FileDragEventArgs>;

    /**
     * Triggers while dragging the file/folder.
     *
     * @event fileDragging
     */
    @Event()
    public fileDragging: EmitType<FileDragEventArgs>;

    /**
     * Triggers when the file/folder is about to be dropped at the target.
     *
     * @event fileDragStop
     */
    @Event()
    public fileDragStop: EmitType<FileDragEventArgs>;

    /**
     * Triggers when the file/folder is dropped.
     *
     * @event fileDropped
     */
    @Event()
    public fileDropped: EmitType<FileDragEventArgs>;

    /**
     * Triggers before the file/folder is selected.
     *
     * @event fileSelection
     */
    @Event()
    public fileSelection: EmitType<FileSelectionEventArgs>;

    /**
     * Triggers when the file/folder is selected/unselected.
     *
     * @event fileSelect
     */
    @Event()
    public fileSelect: EmitType<FileSelectEventArgs>;

    /**
     * Triggers when the context menu item is clicked.
     *
     * @event menuClick
     */
    @Event()
    public menuClick: EmitType<MenuClickEventArgs>;

    /**
     * Triggers before the context menu is opened.
     *
     * @event menuOpen
     */
    @Event()
    public menuOpen: EmitType<MenuOpenEventArgs>;

    /**
     * Triggers before the context menu is closed.
     *
     * @event menuClose
     */
    @Event()
    public menuClose: EmitType<MenuCloseEventArgs>;

    /**
     * Triggers when the AJAX request is failed.
     *
     * @event failure
     */
    @Event()
    public failure: EmitType<FailureEventArgs>;

    /**
     * Triggers when the dialog is closed.
     *
     * @event popupClose
     */
    @Event()
    public popupClose: EmitType<PopupOpenCloseEventArgs>;

    /**
     * Triggers when the dialog is opened.
     *
     * @event popupOpen
     */
    @Event()
    public popupOpen: EmitType<PopupOpenCloseEventArgs>;

    /**
     * Triggers when the AJAX request is success.
     *
     * @event success
     */
    @Event()
    public success: EmitType<SuccessEventArgs>;

    /**
     * Triggers when the toolbar item is clicked.
     *
     * @event toolbarClick
     */
    @Event()
    public toolbarClick: EmitType<ToolbarClickEventArgs>;

    /**
     * Triggers before creating the toolbar.
     *
     * @event toolbarCreate
     */
    @Event()
    public toolbarCreate: EmitType<ToolbarCreateEventArgs>;

    /**
     * Triggers before rendering each file item in upload dialog box.
     *
     * @event uploadListCreate
     */
    @Event()
    public uploadListCreate: EmitType<UploadListCreateArgs>;

    constructor(options?: FileManagerModel, element?: string | HTMLElement) {
        super(options, <HTMLElement | string>element);
        FileManager.Inject(BreadCrumbBar, LargeIconsView, ContextMenu);
    }

    /**
     * Get component name.
     *
     * @returns {string} - returns module name.
     * @private
     */
    public getModuleName(): string {
        return 'filemanager';
    }

    /**
     * Initialize the event handler
     *
     * @returns {void}
     */
    protected preRender(): void {
        if (isNOU(this.element.id) || this.element.id === '') {
            this.element.setAttribute('id', getUniqueID('filemanager'));
        }
        this.ensurePath();
        this.feParent = [];
        this.feFiles = [];
        setAttr(this.element, { 'width': formatUnit(this.width), 'height': formatUnit(this.height) });
        this.isDevice = Browser.isDevice as boolean;
        this.isMobile = this.checkMobile();
        if (this.isMobile) {
            this.setProperties({ navigationPaneSettings: { visible: false } }, true);
        }
        const ele: Element = closest(this.element, '.e-bigger');
        this.isBigger = ele ? true : false;
        this.activeModule = (this.view === 'LargeIcons') ? 'largeiconsview' : 'detailsview';
        createSpinner({ target: this.element }, createElement);
        this.addWrapper();
        this.keyConfigs = {
            altN: 'alt+n',
            f5: 'f5',
            ctrlShift1: 'ctrl+shift+1',
            ctrlShift2: 'ctrl+shift+2',
            ctrlU: 'ctrl+u'
        };
        this.localeObj = new L10n(this.getModuleName(), defaultLocale, this.locale);
    }

    /**
     * Gets the properties to be maintained upon browser refresh.
     *
     * @returns {string} - returns the persisted data.
     * @hidden
     */
    public getPersistData(): string {
        const keyEntity: string[] = ['view', 'path', 'selectedItems'];
        return this.addOnPersist(keyEntity);
    }

    /**
     * To provide the array of modules needed for component rendering
     *
     * @returns {ModuleDeclaration[]} - returns module declaration.
     * @hidden
     */
    public requiredModules(): ModuleDeclaration[] {
        const modules: ModuleDeclaration[] = [];
        modules.push({
            member: 'breadcrumbbar',
            args: [this]
        });
        modules.push({
            member: 'largeiconsview',
            args: [this]
        });
        if (this.toolbarSettings.visible) {
            modules.push({
                member: 'toolbar',
                args: [this],
                name: 'Toolbar'
            });
        }
        if (this.navigationPaneSettings.visible) {
            modules.push({
                member: 'navigationpane',
                args: [this],
                name: 'NavigationPane'
            });
        }
        if (this.view) {
            modules.push({
                member: 'detailsview',
                args: [this],
                name: 'DetailsView'
            });
        }
        if (this.contextMenuSettings.visible && !this.isDevice) {
            modules.push({
                member: 'contextmenu',
                args: [this],
                name: 'ContextMenu'
            });
        }
        if (this.enableVirtualization) {
            modules.push({
                member: 'virtualization',
                args: [this],
                name: 'Virtualization'
            });
        }
        return modules;
    }

    /**
     * To Initialize the control rendering
     *
     * @private
     * @returns {void}
     */
    protected render(): void {
        initializeTelemetry('FileManager');
        this.initialize();
        this.applyInitialSelection();
        this.fileView = this.view;
        this.isMac = navigator.platform.toUpperCase().indexOf('MAC') >= 0;
        this.setRtl(this.enableRtl);
        this.addEventListeners();
        read(this, (this.path !== this.originalPath) ? events.initialEnd : events.finalizeEnd, this.path);
        this.hideInactiveView();
        this.adjustHeight();
        this.collapseNavigationPane();
        this.wireEvents();
        this.renderComplete();
    }

    /**
     * Applies the initially configured selection to the component.
     *
     * When multi-selection is disabled, only the last configured item is kept so
     * that the component never starts with more than one selected item.
     *
     * @returns {void}
     */
    private applyInitialSelection(): void {
        const slItems: string[] = isNOU(this.selectedItems) ? [] :
            this.allowMultiSelection ? this.selectedItems : this.selectedItems.slice(this.selectedItems.length - 1);
        this.setProperties({ selectedItems: slItems }, true);
    }

    /**
     * Hides the large icons view when the details view is the active one.
     *
     * @returns {void}
     */
    private hideInactiveView(): void {
        if (this.fileView === 'Details') {
            this.largeiconsviewModule.element.classList.add(CLS.DISPLAY_NONE);
        }
    }

    /**
     * Collapses the splitter pane and hides the splitter bar when the navigation
     * pane module is not available.
     *
     * @returns {void}
     */
    private collapseNavigationPane(): void {
        if (isNOU(this.navigationpaneModule)) {
            this.splitterObj.collapse(this.enableRtl ? 1 : 0);
            const bar: Element = select('.' + CLS.SPLIT_BAR, this.element);
            bar.classList.add(CLS.DISPLAY_NONE);
        }
    }

    /**
     * Normalizes the configured path and resets the path dependent state.
     *
     * The path always ends with a slash. The root path is applied through
     * `setProperties` so that the property change notification keeps the
     * component state consistent, while the folder names, the tree node
     * identifiers and the item details are reset.
     *
     * @returns {void}
     */
    private ensurePath(): void {
        let currentPath: string = this.path;
        if (isNOU(currentPath)) {
            currentPath = '/';
        }
        if (currentPath.lastIndexOf('/') !== (currentPath.length - 1)) {
            currentPath = currentPath + '/';
        }
        this.originalPath = currentPath;
        const paths: string[] = currentPath.split('/');
        this.setProperties({ path: paths[0] + '/' }, true);
        this.pathNames = [];
        this.pathId = ['fe_tree'];
        this.itemData = [];
    }

    /**
     * Applies the root CSS classes and creates the upload elements.
     *
     * @returns {void}
     */
    private initialize(): void {
        if (this.isMobile) { addClass([this.element], CLS.MOBILE); }
        if (this.allowMultiSelection) { addClass([this.element], CLS.CHECK_SELECT); }
        this.addCssClass(null, this.cssClass);
        this.renderFileUpload();
    }

    /**
     * Creates the layout skeleton of the component.
     *
     * The skeleton consists of the toolbar host, the splitter layout that holds
     * the navigation pane and the content area, and the host elements for the
     * dialogs and the context menu.
     *
     * @returns {void}
     */
    private addWrapper(): void {
        this.createHeaderWrapper();
        const layoutWrap: HTMLElement = this.createLayoutWrapper();
        const navigationWrap: HTMLElement = this.createNavigationWrapper();
        const contentWrap: HTMLElement = this.createContentWrapper();
        this.appendPanes(layoutWrap, navigationWrap, contentWrap);
        this.createSplitter(layoutWrap);
        this.createDialogHosts();
    }

    /**
     * Creates the toolbar host element and appends it to the component element.
     *
     * @returns {void}
     */
    private createHeaderWrapper(): void {
        const headerWrap: HTMLElement = this.createElement('div', { id: this.element.id + CLS.TOOLBAR_ID });
        this.element.appendChild(headerWrap);
    }

    /**
     * Creates the layout host element that contains the splitter panes.
     *
     * @returns {HTMLElement} The created layout element.
     */
    private createLayoutWrapper(): HTMLElement {
        const layoutWrap: HTMLElement = this.createElement('div', {
            id: this.element.id + CLS.LAYOUT_ID, className: CLS.LAYOUT
        });
        this.element.appendChild(layoutWrap);
        return layoutWrap;
    }

    /**
     * Creates the navigation pane host element that holds the tree view.
     *
     * @returns {HTMLElement} The created navigation element.
     */
    private createNavigationWrapper(): HTMLElement {
        const navigationWrap: HTMLElement = this.createElement('div', {
            id: this.element.id + CLS.NAVIGATION_ID, className: CLS.NAVIGATION
        });
        const treeWrap: HTMLElement = this.createElement('div', {
            id: this.element.id + CLS.TREE_ID
        });
        navigationWrap.appendChild(treeWrap);
        return navigationWrap;
    }

    /**
     * Creates the content host element that holds the breadcrumb bar, the grid,
     * the large icons view and the drag overlay.
     *
     * @returns {HTMLElement} The created content element.
     */
    private createContentWrapper(): HTMLElement {
        const contentWrap: HTMLElement = this.createElement('div', {
            id: this.element.id + CLS.CONTENT_ID, className: CLS.LAYOUT_CONTENT
        });
        this.breadCrumbBarNavigation = this.createElement('div', {
            id: this.element.id + CLS.BREADCRUMBBAR_ID,
            className: CLS.BREADCRUMBS
        });
        this.breadCrumbNavElement = this.createElement('nav');
        this.breadCrumbBarNavigation.appendChild(this.breadCrumbNavElement);
        contentWrap.appendChild(this.breadCrumbBarNavigation);
        const gridWrap: HTMLElement = this.createElement('div', {
            id: this.element.id + CLS.GRID_ID
        });
        contentWrap.appendChild(gridWrap);
        const largeiconWrap: HTMLElement = this.createElement('div', {
            id: this.element.id + CLS.LARGEICON_ID,
            className: CLS.LARGE_ICONS, attrs: { 'role': 'group' }
        });
        contentWrap.appendChild(largeiconWrap);
        const overlay: HTMLElement = this.createElement('span', { className: CLS.OVERLAY });
        contentWrap.appendChild(overlay);
        return contentWrap;
    }

    /**
     * Appends the navigation and the content panes to the layout in the order
     * that matches the current text direction.
     *
     * @param {HTMLElement} layoutWrap - The layout element that holds the panes.
     * @param {HTMLElement} navigationWrap - The navigation pane element.
     * @param {HTMLElement} contentWrap - The content pane element.
     * @returns {void}
     */
    private appendPanes(layoutWrap: HTMLElement, navigationWrap: HTMLElement, contentWrap: HTMLElement): void {
        if (!this.enableRtl) {
            layoutWrap.appendChild(navigationWrap);
            layoutWrap.appendChild(contentWrap);
        } else {
            layoutWrap.appendChild(contentWrap);
            layoutWrap.appendChild(navigationWrap);
        }
    }

    /**
     * Creates the splitter that separates the navigation pane from the content
     * area and appends it to the layout element.
     *
     * The pane sizes are swapped in RTL mode so that the navigation pane stays
     * on the trailing edge of the component.
     *
     * @param {HTMLElement} layoutWrap - The layout element that holds the panes.
     * @returns {void}
     */
    private createSplitter(layoutWrap: HTMLElement): void {
        const paneSettings: PanePropertiesModel[] = this.getPaneSettings();
        this.splitterObj = new Splitter({
            paneSettings: paneSettings,
            width: '100%',
            enableRtl: false,
            enableHtmlSanitizer: this.enableHtmlSanitizer,
            resizing: this.splitterResize.bind(this)
        });
        this.splitterObj.isStringTemplate = true;
        this.splitterObj.appendTo(layoutWrap);
    }

    /**
     * Builds the splitter pane settings for the current text direction.
     *
     * @returns {PanePropertiesModel[]} The pane settings for the splitter.
     */
    private getPaneSettings(): PanePropertiesModel[] {
        const navigationPaneSettings: PanePropertiesModel = {
            size: '25%', min: this.navigationPaneSettings.minWidth.toString(),
            max: this.navigationPaneSettings.maxWidth.toString()
        };
        const contentPaneSettings: PanePropertiesModel = { size: '75%', min: '270px' };
        return this.enableRtl ? [contentPaneSettings, navigationPaneSettings] : [navigationPaneSettings, contentPaneSettings];
    }

    /**
     * Creates the host elements for the dialogs and the context menu.
     *
     * @returns {void}
     */
    private createDialogHosts(): void {
        const dialogWrap: HTMLElement = this.createElement('div', { id: this.element.id + CLS.DIALOG_ID });
        this.element.appendChild(dialogWrap);
        const menuWrap: HTMLElement = this.createElement('ul', { id: this.element.id + CLS.CONTEXT_MENU_ID });
        this.element.appendChild(menuWrap);
        const dialogImgWrap: HTMLElement = this.createElement('div', { id: this.element.id + CLS.IMG_DIALOG_ID });
        this.element.appendChild(dialogImgWrap);
        const extnDialogWrap: HTMLElement = this.createElement('div', { id: this.element.id + CLS.EXTN_DIALOG_ID });
        this.element.appendChild(extnDialogWrap);
        const uploadDialogWrap: HTMLElement = this.createElement('div', { id: this.element.id + CLS.UPLOAD_DIALOG_ID });
        this.element.appendChild(uploadDialogWrap);
        const moveDialogWrap: HTMLElement = this.createElement('div', { id: this.element.id + CLS.MOVE_DIALOG_ID });
        this.element.appendChild(moveDialogWrap);
    }

    /**
     * Recalculates the splitter height so that the content area fills the
     * space that is left by the toolbar.
     *
     * @returns {void}
     */
    private adjustHeight(): void {
        const toolbar: HTMLElement = <HTMLElement>select('#' + this.element.id + CLS.TOOLBAR_ID, this.element);
        const toolBarHeight: number = toolbar ? toolbar.offsetHeight : 0;
        if (this.splitterObj) {
            this.splitterObj.height = (this.element.clientHeight - toolBarHeight).toString();
            this.splitterObj.dataBind();
        }
    }

    /**
     * Raises the splitter resize notification so that the dependent modules can
     * recalculate their layout.
     *
     * @returns {void}
     */
    /* istanbul ignore next */
    private splitterResize(): void {
        this.notify(events.splitterResize, {});
    }

    /**
     * Expands or collapses the navigation pane to match the current navigation
     * pane visibility setting.
     *
     * @returns {void}
     */
    private splitterAdjust(): void {
        const bar: Element = select('.' + CLS.SPLIT_BAR, this.element);
        if (this.navigationPaneSettings.visible) {
            this.splitterObj.expand(this.enableRtl ? 1 : 0);
            bar.classList.remove(CLS.DISPLAY_NONE);
        } else {
            this.splitterObj.collapse(this.enableRtl ? 1 : 0);
            bar.classList.add(CLS.DISPLAY_NONE);
        }
    }

    /**
     * Replaces the root CSS classes of the component element.
     *
     * @param {string} oldOne - The CSS classes that must be removed.
     * @param {string} newOne - The CSS classes that must be added.
     * @returns {void}
     */
    private addCssClass(oldOne: string, newOne: string): void {
        if (!isNOU(oldOne) && oldOne !== '') {
            removeClass([this.element], oldOne.split(' '));
        }
        if (!isNOU(newOne) && newOne !== '') {
            addClass([this.element], newOne.split(' '));
        }
    }

    /**
     * Shows the spinner overlay on the component element.
     *
     * @returns {void}
     */
    private showSpinner(): void {
        showSpinner(this.element);
    }

    /**
     * Hides the spinner overlay on the component element.
     *
     * @returns {void}
     */
    private hideSpinner(): void {
        hideSpinner(this.element);
    }

    /**
     * Prevents the default browser context menu inside the component.
     *
     * @param {MouseEvent} e - The context menu event arguments.
     * @returns {void}
     */
    private onContextMenu(e: MouseEvent): void {
        e.preventDefault();
    }

    /**
     * Determines whether the component runs on a mobile device.
     *
     * @returns {boolean} `true` when the user agent identifies a mobile device.
     */
    private checkMobile(): boolean {
        return (/iphone|ipod|android|blackberry|opera|mini|windows\sce|palm|smartphone|iemobile/i.test(Browser.userAgent.toLowerCase())
            && /mobile/i.test(Browser.userAgent.toLowerCase()));
    }

    /**
     * Creates the file input element and the upload dialog that hosts it.
     *
     * @returns {void}
     */
    private renderFileUpload(): void {
        const id: string = this.element.id + CLS.UPLOAD_ID;
        const uploadEle: HTMLElement = this.createElement('input', { id: id, attrs: { name: 'uploadFiles', type: 'file' } });
        this.element.appendChild(uploadEle);
        this.uploadDialogObj = new Dialog({
            header: getLocaleText(this, 'Header-Upload'),
            content: uploadEle,
            animationSettings: { effect: 'None' },
            showCloseIcon: true,
            closeOnEscape: true,
            visible: false,
            isModal: true,
            width: '350px',
            target: this.popupTarget ? this.popupTarget : '#' + this.element.id,
            cssClass: getCssClass(this, this.isMobile ? CLS.MOB_POPUP : CLS.ROOT_POPUP),
            locale: this.locale,
            allowDragging: true,
            position: { X: 'center', Y: 'center' },
            enableRtl: this.enableRtl,
            enableHtmlSanitizer: this.enableHtmlSanitizer,
            open: this.onOpen.bind(this),
            close: this.onClose.bind(this),
            beforeOpen: this.onBeforeOpen.bind(this),
            beforeClose: this.onBeforeClose.bind(this)
        });
        this.uploadDialogObj.appendTo('#' + this.element.id + CLS.UPLOAD_DIALOG_ID);
        this.renderUploadBox();
    }

    /**
     * Creates the uploader instance and binds it to the file input element.
     *
     * @returns {void}
     */
    private renderUploadBox(): void {
        this.uploadObj = new Uploader(this.getUploaderSettings());
        this.uploadObj.appendTo('#' + this.element.id + CLS.UPLOAD_ID);
    }

    /**
     * Builds the uploader configuration from the current upload and AJAX settings.
     *
     * @returns {UploaderModel} The uploader configuration object.
     */
    private getUploaderSettings(): UploaderModel {
        const uploadUrl: string = this.ajaxSettings.uploadUrl ? this.ajaxSettings.uploadUrl : this.ajaxSettings.url;
        return {
            dropArea: <HTMLElement>select('#' + this.element.id + CLS.CONTENT_ID, this.element),
            asyncSettings: {
                saveUrl: uploadUrl,
                removeUrl: uploadUrl,
                chunkSize: this.uploadSettings.chunkSize,
                retryCount: 0
            },
            locale: this.locale,
            enableRtl: this.enableRtl,
            uploading: this.onUploading.bind(this),
            chunkUploading: this.onChunkUploading.bind(this),
            removing: this.onRemoving.bind(this),
            canceling: this.onCancel.bind(this),
            clearing: this.onClearing.bind(this),
            selected: this.onSelected.bind(this),
            success: this.onUploadSuccess.bind(this),
            failure: this.onUploadFailure.bind(this),
            autoUpload: this.uploadSettings.autoUpload,
            minFileSize: this.uploadSettings.minFileSize,
            maxFileSize: this.uploadSettings.maxFileSize,
            allowedExtensions: this.uploadSettings.allowedExtensions,
            directoryUpload: this.uploadSettings.directoryUpload,
            sequentialUpload: this.uploadSettings.sequentialUpload,
            fileListRendering: this.onFileListRender.bind(this)
        };
    }

    /**
     * Raises the `uploadListCreate` event so that the upload list items can be
     * customized before they are rendered.
     *
     * @param {UploadListCreateArgs} args - The upload list rendering arguments.
     * @returns {void}
     */
    private onFileListRender(args: UploadListCreateArgs): void {
        this.trigger('uploadListCreate', args);
    }

    /**
     * Applies the current upload settings to the uploader instance.
     *
     * @returns {void}
     */
    private updateUploader(): void {
        this.uploadObj.autoUpload = this.uploadSettings.autoUpload;
        this.uploadObj.minFileSize = this.uploadSettings.minFileSize;
        this.uploadObj.maxFileSize = this.uploadSettings.maxFileSize;
        this.uploadObj.allowedExtensions = this.uploadSettings.allowedExtensions;
        this.uploadObj.directoryUpload = this.uploadSettings.directoryUpload;
        this.uploadObj.dataBind();
    }

    /**
     * Raises the `beforePopupOpen` event for the upload dialog.
     *
     * @param {BeforeOpenEventArgs} args - The dialog before open arguments.
     * @returns {void}
     */
    private onBeforeOpen(args: BeforeOpenEventArgs): void {
        const eventArgs: BeforePopupOpenCloseEventArgs = {
            cancel: args.cancel, popupName: 'Upload', popupModule: this.uploadDialogObj, currentPath: this.path
        };
        this.trigger('beforePopupOpen', eventArgs, (eventargs: BeforePopupOpenCloseEventArgs) => {
            args.cancel = eventargs.cancel;
        });
    }

    /**
     * Raises the `beforePopupClose` event for the upload dialog.
     *
     * @param {BeforeCloseEventArgs} args - The dialog before close arguments.
     * @returns {void}
     */
    private onBeforeClose(args: BeforeCloseEventArgs): void {
        const eventArgs: BeforePopupOpenCloseEventArgs = {
            cancel: args.cancel, popupName: 'Upload', popupModule: this.uploadDialogObj, currentPath: this.path
        };
        this.trigger('beforePopupClose', eventArgs, (eventargs: BeforePopupOpenCloseEventArgs) => {
            args.cancel = eventargs.cancel;
        });
    }

    /**
     * Handles the upload dialog open event.
     *
     * Focuses the dialog and raises the `popupOpen` event.
     *
     * @returns {void}
     */
    private onOpen(): void {
        this.isOpened = true;
        this.uploadDialogObj.element.focus();
        const args: PopupOpenCloseEventArgs = {
            popupModule: this.uploadDialogObj, popupName: 'Upload',
            element: this.uploadDialogObj.element
        };
        this.trigger('popupOpen', args);
    }

    /**
     * Handles the upload dialog close event.
     *
     * Clears the uploader list and raises the `popupClose` event.
     *
     * @returns {void}
     */
    private onClose(): void {
        this.isOpened = false;
        this.uploadObj.clearAll();
        const args: PopupOpenCloseEventArgs = {
            popupModule: this.uploadDialogObj, popupName: 'Upload',
            element: this.uploadDialogObj.element
        };
        this.trigger('popupClose', args);
    }

    /**
     * Builds the custom form data sent with the upload requests.
     *
     * The form data always carries the current path, the file size, the action
     * and the serialized parent folder details.
     *
     * @param {number} size - The size of the uploaded file.
     * @param {string} action - The action to perform on the server (`save`, `replace` or `keepboth`).
     * @param {string} fileName - The name of the uploaded file.
     * @returns {Object[]} The custom form data of the upload request.
     */
    private getUploadCustomFormData(size: number, action: string, fileName: string): { [key: string]: Object; }[] {
        const data: string = JSON.stringify(getValue(this.pathId[this.pathId.length - 1], this.feParent));
        return [{ 'path': this.path }, { 'size': size }, { 'action': action }, { 'data': data }, { 'filename': fileName }];
    }

    /**
     * Resolves the action to perform for the file that is currently uploaded.
     *
     * A file that is part of the retry list keeps the action that was captured
     * when the previous attempt failed. When chunking is disabled, the retry
     * entry is removed because the whole file is sent again.
     *
     * @param {string} fileName - The name of the file that is uploaded.
     * @returns {string} The action to send to the server.
     */
    private resolveUploadAction(fileName: string): string {
        let action: string = 'save';
        if ((this.retryArgs.length !== 0)) {
            for (let i: number = 0; i < this.retryArgs.length; i++) {
                if (fileName === this.retryArgs[i as number].file.name) {
                    action = this.retryArgs[i as number].action;
                    if (this.uploadSettings.chunkSize === 0) {
                        this.retryArgs.splice(i, 1);
                        i = this.retryArgs.length;
                    }
                }
            }
        }
        return action;
    }

    /**
     * Resolves the action to perform for a chunked upload without consuming the
     * retry entry, so that the remaining chunks keep the captured action.
     *
     * @param {string} fileName - The name of the file that is uploaded.
     * @returns {string} The action to send to the server.
     */
    private resolveChunkUploadAction(fileName: string): string {
        let action: string = 'save';
        if ((this.retryArgs.length !== 0)) {
            for (let i: number = 0; i < this.retryArgs.length; i++) {
                if (fileName === this.retryArgs[i as number].file.name) {
                    action = this.retryArgs[i as number].action;
                }
            }
        }
        return action;
    }

    /**
     * Handles the chunk upload request and attaches the custom form data.
     *
     * @param {UploadingEventArgs} args - The uploader chunk arguments.
     * @returns {void}
     */
    private onChunkUploading(args: UploadingEventArgs): void {
        const action: string = this.resolveChunkUploadAction(args.fileData.name);
        args.customFormData = this.getUploadCustomFormData(args.fileData.size, action, args.fileData.name);
    }

    /**
     * Handles the upload request, raises the `beforeSend` event and applies the
     * event payload to the pending request.
     *
     * @param {UploadingEventArgs} args - The uploader arguments.
     * @returns {void}
     */
    /* istanbul ignore next -- why: the upload callback is driven by the uploader control, not by a spec */
    private onUploading(args: UploadingEventArgs): void {
        const action: string = this.resolveUploadAction(args.fileData.name);
        args.customFormData = this.getUploadCustomFormData(args.fileData.size, action, args.fileData.name);
        this.uploadEventArgs = { action: 'Upload', ajaxSettings: this.getUploadAjaxSettings(args.customFormData), cancel: false };
        this.trigger('beforeSend', this.uploadEventArgs, (uploadEventArgs: BeforeSendEventArgs) => {
            args.customFormData = JSON.parse(getValue('data', uploadEventArgs.ajaxSettings));
            args.cancel = uploadEventArgs.cancel;
            const eventArgs: Object = {
                cancel: false,
                httpRequest: args.currentRequest
            };
            if (typeof getValue('beforeSend', uploadEventArgs.ajaxSettings) === 'function') {
                getValue('beforeSend', uploadEventArgs.ajaxSettings)(eventArgs);
                if (getValue('cancel', eventArgs)) {
                    args.cancel = getValue('cancel', eventArgs);
                }
            }
        });
    }

    /**
     * Builds the AJAX settings that are exposed through the `beforeSend` event
     * for the pending upload request.
     *
     * @param {Object[]} customFormData - The custom form data of the request.
     * @returns {Object} The AJAX settings of the upload request.
     */
    private getUploadAjaxSettings(customFormData: { [key: string]: Object; }[]): Object {
        const uploadUrl: string = this.ajaxSettings.uploadUrl ? this.ajaxSettings.uploadUrl : this.ajaxSettings.url;
        return {
            url: uploadUrl,
            type: 'POST',
            mode: true,
            dataType: null,
            contentType: null,
            data: JSON.stringify(customFormData),
            onSuccess: null,
            onFailure: null,
            beforeSend: null
        };
    }

    /**
     * Handles the removal of an uploaded file and closes the upload dialog when
     * the last file is removed.
     *
     * @returns {void}
     */
    private onRemoving(): void {
        this.onFileUploadSuccess({ count: 1 });
        if (this.uploadObj.getFilesData().length === 1) {
            this.uploadDialogObj.hide();
        }
    }

    /**
     * Handles the cancel request of the uploader and attaches the custom form
     * data that removes the file from the server.
     *
     * @param {CancelEventArgs} args - The uploader cancel arguments.
     * @returns {void}
     */
    /* istanbul ignore next */
    private onCancel(args: CancelEventArgs): void {
        const data: string = JSON.stringify(getValue(this.pathId[this.pathId.length - 1], this.feParent));
        args.customFormData = [{ 'path': this.path }, { 'action': 'remove' }, { 'data': data }];
    }

    /**
     * Closes the upload dialog when the uploader list is cleared.
     *
     * @returns {void}
     */
    /* istanbul ignore next */
    private onClearing(): void {
        if (this.isOpened) {
            this.uploadDialogObj.hide();
        }
    }

    /**
     * Handles the file selection of the uploader.
     *
     * The selection is cancelled when the user does not have the upload access
     * or when the selected content is not allowed by the upload content filter.
     *
     * @param {SelectedEventArgs} args - The uploader selected arguments.
     * @returns {void}
     */
    /* istanbul ignore next */
    private onSelected(args: SelectedEventArgs): void {
        if (args.filesData.length === 0) { return; }
        this.uploadingCount = args.filesData.length;
        this.uploadedCount = 0;
        const details: Object = getPathObject(this);
        if (!hasUploadAccess(details)) {
            args.cancel = true;
            createDeniedDialog(this, details, events.permissionUpload);
            return;
        }
        if (this.allowOrDenyUpload(args, details)) {
            args.cancel = true;
            createDeniedDialog(this, details, events.permissionUpload);
            return;
        }
        this.uploadDialogObj.show();
    }

    /**
     * Determines whether the selected content is denied by the upload content
     * filter of the current path permissions.
     *
     * A filter value of `1` denies folders and a filter value of `2` denies
     * files. Any other value allows the selection.
     *
     * @param {SelectedEventArgs} args - The uploader selected arguments.
     * @param {Object} uploadDetails - The permissions of the current path.
     * @returns {boolean} `true` when the selection must be denied.
     */
    private allowOrDenyUpload(args: SelectedEventArgs, uploadDetails: Object): boolean {
        const permission: Object = getValue('permission', uploadDetails);
        if (isNOU(args) || isNOU(permission) || isNOU(getValue('uploadContentFilter', permission))) {
            return false;
        }
        const hasFolder: boolean = args.filesData.some((f: FileInfo) => {
            const name: string = !isNOU(f.name) ? f.name : '';
            return name.includes('/') || name.includes('\\');
        });
        const hasFile: boolean = args.filesData.some((f: FileInfo) => {
            const name: string = !isNOU(f.name) ? f.name : '';
            return !(name.includes('/') || name.includes('\\'));
        });
        if (hasFolder && getValue('uploadContentFilter', permission) === 1) { return true; }
        if (hasFile && getValue('uploadContentFilter', permission) === 2) { return true; }
        return false;
    }

    /**
     * Counts the uploaded files and closes the upload dialog when every queued
     * file completed the upload.
     *
     * @param {Object} args - The upload result that carries the completed count.
     * @returns {void}
     */
    private onFileUploadSuccess(args: { [key: string]: Object; }): void {
        this.uploadedCount = this.uploadedCount + (<number>args.count) ;
        if (this.uploadSettings.autoClose && (this.uploadingCount === this.uploadedCount)) {
            this.uploadDialogObj.hide();
        }
    }

    /**
     * Removes the retry entry of the file that completed the chunked upload.
     *
     * @param {Object} files - The uploaded file details.
     * @returns {void}
     */
    private onChunkUploadComplete(files: Object): void {
        if ((this.retryArgs.length !== 0)) {
            for (let i: number = 0; i < this.retryArgs.length; i++) {
                const uploadFile: string = !isNullOrUndefined(files) ? getValue('file', files).name : '';
                if (uploadFile === this.retryArgs[i as number].file.name) {
                    this.retryArgs.splice(i, 1);
                    i = this.retryArgs.length;
                }
            }
        }
    }

    /**
     * Handles the successful upload and refreshes the current folder.
     *
     * @param {Object} files - The uploaded file details.
     * @returns {void}
     */
    /* istanbul ignore next */
    private onUploadSuccess(files: Object): void {
        if (this.uploadSettings.chunkSize > 0) {
            this.onChunkUploadComplete(files);
        }
        const args: SuccessEventArgs = { action: 'Upload', result: files };
        this.trigger('success', args);
        this.itemData = [getValue(this.pathId[this.pathId.length - 1], this.feParent)];
        read(this, events.pathChanged, this.path);
        this.onFileUploadSuccess({ count: 1 });
        if (typeof getValue('onSuccess', this.uploadEventArgs.ajaxSettings) === 'function') {
            getValue('onSuccess', this.uploadEventArgs.ajaxSettings)();
        }
    }

    /**
     * Handles the failed upload and offers the retry option for the requests
     * that failed with the `400` status code.
     *
     * @param {Object} files - The failed file details.
     * @returns {void}
     */
    /* istanbul ignore next */
    private onUploadFailure(files: Object): void {
        if (this.uploadSettings.chunkSize > 0) {
            this.onChunkUploadComplete(files);
        }
        const response: object = getValue('response', files);
        const statusText: string = getValue('statusText', response);
        if (statusText !== '') { setValue('statusText', statusText, files); }
        const args: FailureEventArgs = { action: 'Upload', error: files };
        this.trigger('failure', args);
        if (getValue('statusCode', response) === 400) {
            this.retryFiles.push(getValue('file', files));
            if (!this.isRetryOpened) { createExtDialog(this, 'UploadRetry'); }
        }
        if (typeof getValue('onFailure', this.uploadEventArgs.ajaxSettings) === 'function') {
            getValue('onFailure', this.uploadEventArgs.ajaxSettings)();
        }
    }

    /**
     * Initializes the next path in the breadcrumb navigation once the first read
     * of the folder content completes.
     *
     * @returns {void}
     */
    private onInitialEnd(): void {
        setNextPath(this, this.path);
    }

    /**
     * Registers the internal event handlers of the component.
     *
     * @returns {void}
     */
    private addEventListeners(): void {
        this.on(events.beforeRequest, this.showSpinner, this);
        this.on(events.afterRequest, this.hideSpinner, this);
        this.on(events.initialEnd, this.onInitialEnd, this);
        this.on(events.detailsInit, this.onDetailsInit, this);
        this.on(events.skipUpload, this.onFileUploadSuccess, this);
        EventHandler.add(this.element, 'contextmenu', this.onContextMenu, this);
    }

    /**
     * Unregisters the internal event handlers of the component.
     *
     * @returns {void}
     */
    private removeEventListeners(): void {
        if (this.isDestroyed) { return; }
        this.off(events.beforeRequest, this.showSpinner);
        this.off(events.afterRequest, this.hideSpinner);
        this.off(events.initialEnd, this.onInitialEnd);
        this.off(events.detailsInit, this.onDetailsInit);
        this.off(events.skipUpload, this.onFileUploadSuccess);
        EventHandler.remove(this.element, 'contextmenu', this.onContextMenu);
    }

    /**
     * Resolves the details of the current path when the details view is not yet
     * initialized.
     *
     * @returns {void}
     */
    private onDetailsInit(): void {
        if (isNOU(this.activeModule)) {
            this.itemData = [getValue(this.pathId[this.pathId.length - 1], this.feParent)];
        }
    }

    /**
     * Handles the window resize and recalculates the component height.
     *
     * @returns {void}
     */
    private resizeHandler(): void {
        this.adjustHeight();
        this.notify(events.resizeEnd, {});
    }

    /**
     * Handles the keyboard shortcuts of the component.
     *
     * `Alt+N` creates a new folder, `F5` refreshes the folder content,
     * `Ctrl+Shift+1` and `Ctrl+Shift+2` switch between the details and the
     * large icons view, and `Ctrl+U` opens the upload dialog.
     *
     * @param {KeyboardEventArgs} e - The keyboard event arguments.
     * @returns {void}
     */
    private keyActionHandler(e: KeyboardEventArgs): void {
        switch (e.action) {
        case 'altN':
            e.preventDefault();
            this.createFolderByKeyboard();
            break;
        case 'f5':
            e.preventDefault();
            refresh(this);
            break;
        case 'ctrlShift1':
            e.preventDefault();
            this.switchView('Details');
            break;
        case 'ctrlShift2':
            e.preventDefault();
            this.switchView('LargeIcons');
            break;
        case 'ctrlU':
            e.preventDefault();
            this.openUploadByKeyboard();
            break;

        }
    }

    /**
     * Opens the new folder dialog when the user has the content access for the
     * current path.
     *
     * @returns {void}
     */
    private createFolderByKeyboard(): void {
        this.itemData = [getPathObject(this)];
        if (!hasContentAccess(this.itemData[0])) {
            createDeniedDialog(this, this.itemData[0], events.permissionEditContents);
        } else {
            createDialog(this, 'NewFolder');
        }
    }

    /**
     * Switches the active view and updates the layout accordingly.
     *
     * @param {ViewType} view - The view to activate.
     * @returns {void}
     */
    private switchView(view: ViewType): void {
        this.fileView = view;
        this.setProperties({ view: view }, true);
        showSpinner(this.element);
        updateLayout(this, view);
    }

    /**
     * Opens the upload dialog when the upload item is part of the toolbar.
     *
     * @returns {void}
     */
    private openUploadByKeyboard(): void {
        if (this.toolbarSettings.items.indexOf('Upload') !== -1) {
            const uploadEle: HTMLElement = <HTMLElement>select('#' + this.element.id + CLS.UPLOAD_ID, this.element);
            uploadEle.click();
        }
    }

    /**
     * Binds or unbinds the range selection handlers of the active view.
     *
     * @param {boolean} isBind - `true` binds the handlers, `false` unbinds them.
     * @returns {void}
     */
    private wireSelectOnDragEvent(isBind: boolean): void {
        if (isNOU(this.view)) {
            return;
        }
        if (isBind) {
            this.viewElem = this.view === 'LargeIcons' ? this.largeiconsviewModule.element : this.element.querySelector('.e-gridcontent');
        }
        if (isBind) {
            if (this.allowMultiSelection) {
                this.on(events.layoutChange, this.onLayoutChange, this);
                this.on(events.selectionChanged, this.onLayoutChange, this);
            }
        }
        else {
            this.off(events.layoutChange, this.onLayoutChange);
            this.off(events.selectionChanged, this.onLayoutChange);
        }
        if (this.viewElem) {
            if (isBind && this.allowMultiSelection) {
                EventHandler.add(this.viewElem, 'mousedown', this.onDragStart, this);
            } else {
                EventHandler.remove(this.viewElem, 'mousedown', this.onDragStart);
            }
        }
    }

    /**
     * Registers the DOM event handlers of the component.
     *
     * @returns {void}
     */
    private wireEvents(): void {
        if (this.enableRangeSelection) {
            this.wireSelectOnDragEvent(true);
        }
        EventHandler.add(<HTMLElement & Window><unknown>window, 'resize', this.resizeHandler, this);
        if (this.contextMenuSettings.visible) {
            this.element.addEventListener('scroll', this.onScrollHandler, true);
        }
        this.keyboardModule = new KeyboardEvents(
            this.element,
            {
                keyAction: this.keyActionHandler.bind(this),
                keyConfigs: this.keyConfigs,
                eventName: 'keydown'
            }
        );
    }

    /**
     * Unregisters the DOM event handlers of the component.
     *
     * @returns {void}
     */
    private unWireEvents(): void {
        this.wireSelectOnDragEvent(false);
        EventHandler.remove(<HTMLElement & Window><unknown>window, 'resize', this.resizeHandler);
        if (this.contextMenuSettings.visible) {
            this.element.removeEventListener('scroll', this.onScrollHandler, true);
        }
        this.keyboardModule.destroy();
    }

    /**
     * Closes the context menu when the component content is scrolled.
     *
     * @returns {void}
     */
    private onScrollHandler = (): void => {
        if (!isNOU(this.contextmenuModule) && !isNOU(this.contextmenuModule.contextMenu)) {
            this.contextmenuModule.contextMenu.close();
        }
    };

    /**
     * Starts the range selection when the user presses the mouse in the active
     * view.
     *
     * @param {MouseEvent} event - The mouse down event arguments.
     * @returns {void}
     */
    private onDragStart(event: MouseEvent): void {
        if (this.viewElem) {
            if (this.allowDragAndDrop) {
                const targetElement: Element = closest(event.target as Element, this.viewElem.classList.contains('e-large-icons') ? '.e-list-item' : '.e-fe-text');
                if (targetElement) {
                    return;
                }
            }
            this.dragContainer = this.getDragContainer();
            if (!this.dragContainer) { return; }
            event.preventDefault();
            this.lastDragEvent = event;
            this.setDragOrigin(event);
            this.createDragSelectElement();
            this.attachDragEvents();
        }
    }

    /**
     * Resolves the element that contains the items the range selection applies to.
     *
     * @returns {HTMLElement} The drag container element.
     */
    private getDragContainer(): HTMLElement {
        const contentElem: HTMLElement = this.viewElem.firstChild as HTMLElement;
        const isLargeIcons: boolean = this.viewElem.classList.contains('e-large-icons');
        if (isLargeIcons) {
            return (contentElem && contentElem.tagName === 'UL') ? contentElem : this.viewElem;
        }
        return this.viewElem.firstChild as HTMLElement;
    }

    /**
     * Stores the origin of the range selection rectangle.
     *
     * @param {MouseEvent} event - The mouse down event arguments.
     * @returns {void}
     */
    private setDragOrigin(event: MouseEvent): void {
        const ulRect: DOMRect = this.dragContainer.getBoundingClientRect() as DOMRect;
        this.dragX = event.clientX - ulRect.left - this.dragContainer.clientLeft + this.dragContainer.scrollLeft;
        this.dragY = event.clientY - ulRect.top - this.dragContainer.clientTop + this.dragContainer.scrollTop;
    }

    /**
     * Creates the rectangle that visualizes the range selection.
     *
     * @returns {void}
     */
    private createDragSelectElement(): void {
        if (!this.dragSelectElement) {
            this.dragSelectElement = createElement('div', {
                id: this.element.id + '_drag',
                className: 'e-filemanager e-drag-select'
            });
            setStyleAttribute(this.dragSelectElement, {
                position: 'absolute',
                left: this.dragX + 'px',
                top: this.dragY + 'px',
                width: '0px',
                height: '0px',
                pointerEvents: 'none'
            });
            this.dragContainer.appendChild(this.dragSelectElement);
            this.dragContainer.style.position = 'relative';
        }
    }

    /**
     * Registers the handlers that track the range selection.
     *
     * @returns {void}
     */
    private attachDragEvents(): void {
        EventHandler.add(this.dragContainer, 'scroll', this.onDragScroll, this);
        EventHandler.add(document, 'mouseup', this.onDragStop, this);
        EventHandler.add(this.dragContainer, 'mousemove', this.onDrag, this);
        EventHandler.add(this.dragSelectElement, 'mousemove', this.onDrag, this);
    }

    /**
     * Updates the range selection rectangle and selects the items it covers.
     *
     * @param {MouseEvent} event - The mouse move event arguments.
     * @returns {void}
     */
    private onDrag(event: MouseEvent): void {
        this.lastDragEvent = event;
        event.stopPropagation();
        if (this.dragSelectElement && this.dragContainer) {
            const ulRect: DOMRect = this.dragContainer.getBoundingClientRect() as DOMRect;
            const currentX: number = event.clientX - ulRect.left - this.dragContainer.clientLeft + this.dragContainer.scrollLeft;
            const currentY: number = event.clientY - ulRect.top - this.dragContainer.clientTop + this.dragContainer.scrollTop;
            setStyleAttribute(this.dragSelectElement, {
                left: Math.min(this.dragX, currentX) + 'px',
                top: Math.min(this.dragY, currentY) + 'px',
                height: Math.abs(currentY - this.dragY) + 'px',
                width: Math.abs(currentX - this.dragX) + 'px'
            });
            this.selectItems();
        } else if (this.dragContainer) {
            EventHandler.remove(this.dragContainer, 'mousemove', this.onDrag);
        }
    }

    /**
     * Recalculates the range selection when the container is scrolled.
     *
     * @returns {void}
     */
    private onDragScroll(): void {
        if (!this.dragSelectElement || !this.lastDragEvent) { return; }
        this.onDrag(this.lastDragEvent);
    }

    /**
     * Ends the range selection, applies the selected items and removes the
     * handlers and the rectangle that visualize the selection.
     *
     * @returns {void}
     */
    private onDragStop(): void {
        EventHandler.remove(document, 'mouseup', this.onDragStop);
        if (this.dragContainer) {
            EventHandler.remove(this.dragContainer, 'mousemove', this.onDrag);
            EventHandler.remove(this.dragContainer, 'scroll', this.onDragScroll);
        }
        if (this.dragSelectElement) {
            EventHandler.remove(this.dragSelectElement, 'mousemove', this.onDrag);
            if (this.dragSelectElement.clientHeight > 0 && this.dragSelectElement.clientWidth > 0) {
                this.setProperties({ selectedItems: this.dragSelectedItems });
            }
            this.dragSelectedItems = [];
            detach(this.dragSelectElement);
            this.dragSelectElement = null;
        }
        this.dragContainer = null;
    }

    /**
     * Selects the items that are covered by the range selection rectangle.
     *
     * The previously applied selection is cleared when the rectangle covers at
     * least one item, so that the selection always reflects the current drag.
     *
     * @returns {void}
     */
    private selectItems(): void {
        const dragRect: DOMRect = this.dragSelectElement.getBoundingClientRect() as DOMRect;
        if (dragRect.height > 0 && dragRect.width > 0) {
            this.clearRangeSelection();
        }
        const allItems: HTMLElement[] = selectAll(this.viewElem.classList.contains('e-large-icons') ? '.e-list-item' : '.e-row', this.viewElem);
        for (const item of allItems) {
            if (this.isItemInRange(item, dragRect)) {
                this.selectRangeItem(item);
            }
        }
    }

    /**
     * Clears the selection that was applied by the previous range selection.
     *
     * @returns {void}
     */
    private clearRangeSelection(): void {
        this.dragSelectedItems = [];
        removeClass(selectAll('.e-active', this.viewElem), ['e-active', 'e-focus']);
        removeClass(selectAll('.e-check', this.viewElem), ['e-check']);
    }

    /**
     * Determines whether the item intersects the range selection rectangle.
     *
     * @param {HTMLElement} item - The item element to verify.
     * @param {DOMRect} dragRect - The bounds of the range selection rectangle.
     * @returns {boolean} `true` when the item is covered by the rectangle.
     */
    private isItemInRange(item: HTMLElement, dragRect: DOMRect): boolean {
        const itemRect: DOMRect = item.getBoundingClientRect() as DOMRect;
        const isInside: boolean = !(dragRect.right < itemRect.left || dragRect.left > itemRect.right
            || dragRect.bottom < itemRect.top || dragRect.top > itemRect.bottom);
        return isInside && (dragRect.height > 0 && dragRect.width > 0);
    }

    /**
     * Applies the selection state to an item that is covered by the range
     * selection rectangle.
     *
     * @param {HTMLElement} item - The item element to select.
     * @returns {void}
     */
    private selectRangeItem(item: HTMLElement): void {
        if (this.viewElem.classList.contains('e-large-icons')) {
            item.classList.add('e-active');
            this.dragSelectedItems.push(item.getAttribute('title'));
        }
        else {
            addClass(selectAll('.e-rowcell', item), ['e-active']);
            this.dragSelectedItems.push(item.querySelector('.e-drag-text').textContent);
        }
        if (this.showItemCheckBoxes) {
            const checkBox: Element = item.querySelector('.e-frame');
            if (checkBox) {
                checkBox.classList.add('e-check');
            }
        }
    }

    /**
     * Rebinds the range selection handlers when the active view changes.
     *
     * @returns {void}
     */
    private onLayoutChange(): void {
        if (this.enableRangeSelection) {
            this.unWireEvents();
            this.wireEvents();
        }
    }

    /**
     * Applies a new path to the component and reads the content of that path.
     *
     * @returns {void}
     */
    private setPath(): void {
        this.setProperties({ selectedItems: [] }, true);
        this.ensurePath();
        this.notify(events.clearPathInit, { selectedNode: this.pathId[0] });
        read(this, (this.path !== this.originalPath) ? events.initialEnd : events.finalizeEnd, this.path);
    }

    /**
     * Called internally if any of the property value changed.
     *
     * @param  {FileManager} newProp
     * @param  {FileManager} oldProp
     * @returns void
     * @private
     */
    /* istanbul ignore next */
    public onPropertyChanged(newProp: FileManagerModel, oldProp: FileManagerModel): void {
        let requiresRefresh: boolean = false;
        for (const prop of Object.keys(newProp)) {
            switch (prop) {
            case 'ajaxSettings':
                this.ajaxSettingSetModel(newProp);
                break;
            case 'allowDragAndDrop':
                this.allowDragAndDrop = newProp.allowDragAndDrop;
                this.notifyModelChanged('common', newProp, oldProp);
                break;
            case 'showItemCheckBoxes':
                this.showItemCheckBoxes = newProp.showItemCheckBoxes;
                this.notifyModelChanged('common', newProp, oldProp);
                break;
            case 'enableVirtualization':
                this.enableVirtualization = newProp.enableVirtualization;
                requiresRefresh = true;
                break;
            case 'allowMultiSelection':
                this.updateMultiSelection();
                this.notifyModelChanged('common', newProp, oldProp);
                break;
            case 'cssClass':
                this.addCssClass(oldProp.cssClass, newProp.cssClass);
                this.notifyModelChanged('common', newProp, oldProp);
                break;
            case 'detailsViewSettings':
                this.notifyModelChanged('detailsview', newProp, oldProp);
                break;
            case 'enableRangeSelection':
                this.wireSelectOnDragEvent(false);
                if (newProp.enableRangeSelection) {
                    this.wireSelectOnDragEvent(true);
                }
                break;
            case 'enableRtl':
                this.enableRtl = newProp.enableRtl;
                requiresRefresh = true;
                break;
            case 'rootAliasName':
                this.rootAliasName = newProp.rootAliasName;
                requiresRefresh = true;
                break;
            case 'height':
                this.updateHeight(newProp.height);
                this.notifyModelChanged('common', newProp, oldProp);
                break;
            case 'locale':
                if (!isNOU(newProp.enableRtl)) {
                    this.setProperties({ enableRtl: newProp.enableRtl }, true);
                }
                this.localeSetModelOption(newProp);
                break;
            case 'navigationPaneSettings':
                this.splitterAdjust();
                this.notifyModelChanged('navigationpane', newProp, oldProp);
                break;
            case 'path':
                this.oldPath = oldProp.path;
                this.setPath();
                break;
            case 'searchSettings':
                this.syncSearchSettings(newProp);
                this.notifyModelChanged('breadcrumbbar', newProp, oldProp);
                break;
            case 'selectedItems':
                this.notifyActiveViewChanged(newProp, oldProp);
                break;
            case 'showFileExtension':
                this.notifyModelChanged('common', newProp, oldProp);
                break;
            case 'showHiddenItems':
                this.notifyModelChanged('common', newProp, oldProp);
                break;
            case 'showThumbnail':
                this.notifyModelChanged('largeiconsview', newProp, oldProp);
                break;
            case 'toolbarSettings':
            case 'toolbarItems':
                this.adjustHeight();
                this.notifyModelChanged('toolbar', newProp, oldProp);
                break;
            case 'uploadSettings':
                this.updateUploader();
                break;
            case 'view':
                this.notifyActiveViewChanged(newProp, oldProp);
                break;
            case 'width':
                this.updateWidth(newProp.width);
                this.notifyModelChanged('common', newProp, oldProp);
                break;
            case 'sortOrder':
                refresh(this);
                this.notify(events.sortByChange, {});
                break;
            case 'sortBy':
                if (!this.applySortByChange()) {
                    return;
                }
                break;
            case 'popupTarget':
                this.updatePopupTarget(newProp.popupTarget);
                break;
            case 'fileSystemData':
                this.fileSystemData = newProp.fileSystemData;
                requiresRefresh = true;
                break;
            case 'navigationPaneTemplate':
                this.navigationPaneTemplate = newProp.navigationPaneTemplate;
                requiresRefresh = true;
                break;
            case 'largeIconsTemplate':
                this.largeIconsTemplate = newProp.largeIconsTemplate;
                requiresRefresh = true;
                break;
            }
        }
        if (requiresRefresh) {
            this.refresh();
        }
    }

    /**
     * Raises the `modelChanged` notification for the module that owns the
     * changed property.
     *
     * @param {PropertyChangeModule} module - The module that must react to the change.
     * @param {FileManagerModel} newProp - The properties that changed.
     * @param {FileManagerModel} oldProp - The properties before the change.
     * @returns {void}
     */
    private notifyModelChanged(module: PropertyChangeModule, newProp: FileManagerModel, oldProp: FileManagerModel): void {
        this.notify(events.modelChanged, { module: module, newProp: newProp, oldProp: oldProp });
    }

    /**
     * Raises the `modelChanged` notification for the module that renders the
     * active view.
     *
     * @param {FileManagerModel} newProp - The properties that changed.
     * @param {FileManagerModel} oldProp - The properties before the change.
     * @returns {void}
     */
    private notifyActiveViewChanged(newProp: FileManagerModel, oldProp: FileManagerModel): void {
        if (this.view === 'Details') {
            this.notifyModelChanged('detailsview', newProp, oldProp);
        } else if (this.view === 'LargeIcons') {
            this.notifyModelChanged('largeiconsview', newProp, oldProp);
        }
    }

    /**
     * Applies the multi-selection setting to the root CSS classes and keeps a
     * single selection when multi-selection is turned off.
     *
     * @returns {void}
     */
    private updateMultiSelection(): void {
        if (this.allowMultiSelection) {
            addClass([this.element], CLS.CHECK_SELECT);
        } else {
            if (this.selectedItems.length > 1) {
                this.setProperties({ selectedItems: this.selectedItems.slice(this.selectedItems.length - 1) }, true);
            }
            removeClass([this.element], CLS.CHECK_SELECT);
        }
    }

    /**
     * Applies the configured height to the component element and recalculates
     * the height of the content area.
     *
     * @param {string | number} height - The configured height.
     * @returns {void}
     */
    private updateHeight(height: string | number): void {
        const unit: string | number = !isNOU(height) ? formatUnit(height) : height;
        setAttr(this.element, { 'height': unit });
        this.adjustHeight();
    }

    /**
     * Applies the configured width to the component element.
     *
     * @param {string | number} width - The configured width.
     * @returns {void}
     */
    private updateWidth(width: string | number): void {
        setAttr(this.element, { 'width': !isNOU(width) ? formatUnit(width) : width });
    }

    /**
     * Copies the search settings that are explicitly configured into the
     * complex search settings model.
     *
     * @param {FileManagerModel} newProp - The properties that changed.
     * @returns {void}
     */
    private syncSearchSettings(newProp: FileManagerModel): void {
        if (!isNullOrUndefined(newProp.searchSettings.allowSearchOnTyping)) {
            this.setProperties({ searchSettings: { allowSearchOnTyping: newProp.searchSettings.allowSearchOnTyping } }, true);
        }
        if (isNullOrUndefined(newProp.searchSettings.ignoreCase)) {
            this.setProperties({ searchSettings: { ignoreCase: newProp.searchSettings.ignoreCase } }, true);
        }
        if (isNullOrUndefined(newProp.searchSettings.filterType)) {
            this.setProperties({ searchSettings: { filterType: newProp.searchSettings.filterType } }, true);
        }
    }

    /**
     * Applies the sort field change.
     *
     * In the details view the sort field must match one of the configured
     * columns, otherwise the change is ignored. The large icons view accepts
     * every sort field.
     *
     * @returns {boolean} `false` when the sort field is not valid for the
     * active view and the remaining property changes must be skipped.
     */
    private applySortByChange(): boolean {
        if (this.view === 'Details') {
            const columns: ColumnModel[] = this.detailsViewSettings.columns;
            const isValidSortField: boolean = !isNullOrUndefined(columns) &&
                columns.findIndex((col: ColumnModel) => col.field === this.sortBy) !== -1;
            if (!isValidSortField) {
                return false;
            }
            refresh(this);
            this.notify(events.sortByChange, {});
            this.notify(events.sortColumn, {});
        }
        else {
            refresh(this);
            this.notify(events.sortByChange, {});
        }
        return true;
    }

    /**
     * Applies the popup target to every dialog that the component owns.
     *
     * @param {HTMLElement | string} popupTarget - The configured popup target.
     * @returns {void}
     */
    private updatePopupTarget(popupTarget: HTMLElement | string): void {
        if (this.uploadDialogObj) {
            this.uploadDialogObj.target = popupTarget;
        }
        if (this.dialogObj) {
            this.dialogObj.target = popupTarget;
        }
        if (this.extDialogObj) {
            this.extDialogObj.target = popupTarget;
        }
        if (this.viewerObj) {
            this.viewerObj.target = popupTarget;
        }
    }

    /**
     * Applies the AJAX settings that are explicitly configured and resets the
     * current path and selection.
     *
     * @param {FileManagerModel} newProp - The properties that changed.
     * @returns {void}
     */
    /* istanbul ignore next */
    private ajaxSettingSetModel(newProp: FileManagerModel): void {
        if (!isNullOrUndefined(newProp.ajaxSettings.url)) {
            this.setProperties({ ajaxSettings: { url: newProp.ajaxSettings.url } }, true);
        }
        if (!isNullOrUndefined(newProp.ajaxSettings.uploadUrl)) {
            this.setProperties({ ajaxSettings: { uploadUrl: newProp.ajaxSettings.uploadUrl } }, true);
        }
        if (!isNullOrUndefined(newProp.ajaxSettings.downloadUrl)) {
            this.setProperties({ ajaxSettings: { downloadUrl: newProp.ajaxSettings.downloadUrl } }, true);
        }
        if (!isNullOrUndefined(newProp.ajaxSettings.getImageUrl)) {
            this.setProperties({ ajaxSettings: { getImageUrl: newProp.ajaxSettings.getImageUrl } }, true);
        }
        this.setProperties({ path: '/' }, true);
        this.setProperties({ selectedItems: [] }, true);
        super.refresh();
    }

    /**
     * Applies the configured locale to the uploader and refreshes the
     * component.
     *
     * @param {FileManagerModel} newProp - The properties that changed.
     * @returns {void}
     */
    /* istanbul ignore next */
    private localeSetModelOption(newProp: FileManagerModel): void {
        this.uploadObj.locale = newProp.locale;
        super.refresh();
    }

    /**
     * Triggers when the component is destroyed.
     *
     * Destroys the child instances, removes the registered event handlers and
     * clears the state that the component owns.
     *
     * @returns {void}
     */
    public destroy(): void {
        if (this.isDestroyed) { return; }
        if (!this.refreshing) {
            this.notify(events.destroy, {});
        }
        this.destroyChildInstances();
        this.removeHostAttributes();
        this.removeEventListeners();
        this.unWireEvents();
        this.cleanupHostElement();
        super.destroy();
        this.clearModuleReferences();
        this.viewElem = null;
        this.dragSelectElement = null;
        this.dragSelectedItems = null;
    }

    /**
     * Destroys the uploader, the upload dialog, the splitter and every dialog
     * that the component owns.
     *
     * @returns {void}
     */
    private destroyChildInstances(): void {
        this.uploadObj.destroy();
        this.uploadObj = null;
        this.uploadDialogObj.destroy();
        this.uploadDialogObj = null;
        this.splitterObj.destroy();
        this.splitterObj = null;
        this.destroyDialogs();
    }

    /**
     * Destroys the file operation, image preview, extension and move dialogs
     * that the component owns and clears the references to them.
     *
     * @returns {void}
     */
    private destroyDialogs(): void {
        const dialogs: (Dialog | MoveDialog)[] = [this.dialogObj, this.viewerObj, this.extDialogObj, this.moveDialogObj];
        for (const dialog of dialogs) {
            if (dialog) {
                dialog.destroy();
            }
        }
        this.dialogObj = null;
        this.viewerObj = null;
        this.extDialogObj = null;
        this.moveDialogObj = null;
    }

    /**
     * Removes the inline style and the tab index that the component applied to
     * the host element.
     *
     * @returns {void}
     */
    private removeHostAttributes(): void {
        this.element.removeAttribute('style');
        this.element.removeAttribute('tabindex');
    }

    /**
     * Removes the styles, the attributes and the content that the component
     * added to the host element.
     *
     * @returns {void}
     */
    private cleanupHostElement(): void {
        this.addCssClass(this.cssClass, null);
        removeClass([this.element], [CLS.RTL, CLS.MOBILE, CLS.CHECK_SELECT]);
        this.element.innerHTML = '';
        this.breadCrumbBarNavigation = null;
        this.breadCrumbNavElement = null;
        this.activeElements = null;
        this.virtualDragElement = null;
        this.visitedItem = null;
    }

    /**
     * Clears the references to the modules that the component injected.
     *
     * @returns {void}
     */
    private clearModuleReferences(): void {
        this.virtualizationModule = null;
        this.navigationpaneModule = null;
        this.toolbarModule = null;
        this.contextmenuModule = null;
        this.largeiconsviewModule = null;
        this.detailsviewModule = null;
        this.breadcrumbbarModule = null;
    }

    /**
     * Creates a new folder in file manager.
     *
     * @param {string} name – Specifies the name of new folder in current path.
     * If it is not specified, then the default new folder dialog will be opened.
     * @returns {void}
     */
    public createFolder(name?: string): void {
        this.notify(events.methodCall, { action: 'createFolder' });
        const details: Object[] = [getPathObject(this)];
        this.itemData = details;
        if (name) {
            if (/[/\\|*?"<>:]/.test(name)) {
                const result: ReadArgs = {
                    files: null,
                    error: {
                        code: '402',
                        message: getLocaleText(this, 'Validation-Invalid').replace('{0}', '"' + name + '"'),
                        fileExists: null
                    }
                };
                createDialog(this, 'Error', result);
            } else {
                if (!hasContentAccess(details[0])) {
                    createDeniedDialog(this, details[0], events.permissionEditContents);
                } else {
                    createFolder(this, name);
                }
            }
        } else {
            createNewFolder(this);
        }
    }

    /**
     * Deletes the folders or files from the given unique identifiers.
     *
     * @param {string} ids - Specifies the name of folders or files in current path. If you want to delete the nested level folders or
     * files, then specify the filter path along with name of the folders or files when performing the search or custom filtering.
     * For ID based file provider, specify the unique identifier of folders or files.
     * If it is not specified, then delete confirmation dialog will be opened for selected item.
     *
     * @returns {void}
     */
    public deleteFiles(ids?: string[]): void {
        this.notify(events.methodCall, { action: 'deleteFiles', ids: ids });
    }

    /**
     * Disables the specified toolbar items of the file manager.
     *
     * @param {string[]} items - Specifies an array of items to be disabled.
     * @returns {void}
     */
    public disableToolbarItems(items: string[]): void {
        if (!isNOU(items) && this.toolbarModule) {
            this.toolbarModule.enableItems(items, false);
        }
    }

    /**
     * Downloads the folders or files from the given unique identifiers.
     *
     * @param {string} ids - Specifies the name of folders or files in current path. If you want to download the nested level folders
     * or files, then specify the filter path along with name of the folders or files when performing search or custom filtering.
     * For ID based file provider, specify the unique identifier of folders or files.
     * If it is not specified, then the selected items will be downloaded.
     *
     * @returns {void}
     */
    public downloadFiles(ids?: string[]): void {
        this.notify(events.methodCall, { action: 'downloadFiles', ids: ids });
    }

    /**
     * Enables the specified toolbar items of the file manager.
     *
     * @param {string[]} items - Specifies an array of items to be enabled.
     * @returns {void}
     */
    public enableToolbarItems(items: string[]): void {
        if (!isNOU(items) && this.toolbarModule) {
            this.toolbarModule.enableItems(items, true);
        }
    }
    /**
     * Enables the specified menu items of the file manager.
     *
     * @param {string[]} items - Specifies an array of items to be enabled.
     * @returns {void}
     */
    public enableMenuItems(items: string[]): void {
        if (!isNOU(items) && !isNOU(this.contextmenuModule) && !isNOU(this.contextmenuModule.contextMenu)) {
            this.contextmenuModule.enableItems(items, true, true);
        }
    }
    /**
     * Disables the specified context menu items in file manager. This method is used only in the menuOpen event.
     *
     * @param {string[]} items - Specifies an array of items to be disabled.
     * @returns {void}
     */
    public disableMenuItems(items: string[]): void {
        if (!isNOU(items) && !isNOU(this.contextmenuModule) && !isNOU(this.contextmenuModule.contextMenu)) {
            this.contextmenuModule.disableItem(items);
        }
    }

    /**
     * Returns the index position of given current context menu item in file manager.
     *
     * @param {string} item - Specifies an item to get the index position.
     * @returns {number} - returns menu item index.
     */
    public getMenuItemIndex(item: string): number {
        if (this.contextmenuModule) {
            return this.contextmenuModule.getItemIndex(item);
        } else {
            return -1;
        }
    }

    /**
     * Returns the index position of given toolbar item in file manager.
     *
     * @param {string} item - Specifies an item to get the index position.
     * @returns {number} - returns toolbar item index.
     */
    public getToolbarItemIndex(item: string): number {
        if (this.toolbarModule) {
            return this.toolbarModule.getItemIndex(item);
        } else {
            return -1;
        }
    }

    /**
     * Display the custom filtering files in file manager.
     *
     * @param {Object} filterData - Specifies the custom filter details along with custom file action name,
     * which needs to be sent to the server side. If you do not specify the details, then default action name will be `filter`.
     *
     * @returns {void}
     */
    public filterFiles(filterData?: Object): void {
        this.filterData = filterData ? filterData : null;
        this.setProperties({ selectedItems: [] }, true);
        this.notify(events.selectionChanged, {});
        this.isFiltered = true;
        if (this.breadcrumbbarModule.searchObj.element.value !== '') {
            this.breadcrumbbarModule.searchObj.element.value = '';
        }
        filter(this, events.filterEnd);
    }

    /**
     * Gets the details of the selected files in the file manager.
     *
     * @returns {Object[]} - returns selected files.
     */
    public getSelectedFiles(): Object[] {
        this.notify(events.updateSelectionData, {});
        return this.itemData;
    }

    /**
     * Returns current-folder items or reads direct items from `path`.
     *
     * @param {string} [path] - Full folder path relative to the configured root.
     * @returns {FileData[]} The folder's direct items.
     * @throws {Error} If the path is invalid or the provider request fails.
     */
    public getAllFiles(path?: string): FileData[] {
        return getAllFilesOperation(this, path);
    }

    /**
     * Opens the corresponding file or folder from the given unique identifier.
     *
     * @param {string} id - Specifies the name of folder or file in current path. If you want to open the nested level folder or
     * file, then specify the filter path along with name of the folder or file when performing search or custom filtering. For ID based
     * file provider, specify the unique identifier of folder or file.
     *
     * @returns {void}
     */
    public openFile(id: string): void {
        this.notify(events.methodCall, { action: 'openFile', id: id });
    }

    /**
     * Refreshes the folder files of the file manager.
     *
     * @returns {void}
     */
    public refreshFiles(): void {
        refresh(this);
    }

    /**
     * Refreshes the layout of the file manager.
     *
     * @returns {void}
     */
    public refreshLayout(): void {
        this.adjustHeight();
        this.notify(events.layoutRefresh, {});
    }

    /**
     * Selects the entire folders and files in current path.
     *
     * @returns {void}
     */
    public selectAll(): void {
        this.notify(events.methodCall, { action: 'selectAll' });
    }

    /**
     * Specifies the method that must be invoked to traverse the path backwards in the file manager.
     *
     * @returns {void}
     */
    public traverseBackward(): void {
        if (this.pathNames.length > 1 && this.breadcrumbbarModule.searchObj.element.value === '' && !this.isFiltered) {
            this.pathId.pop();
            this.pathNames.pop();
            let newPath: string = this.pathNames.slice(1).join('/');
            newPath = newPath === '' ? '/' : '/' + newPath + '/';
            this.setProperties({ path: newPath }, true);
            read(this, events.pathChanged, this.path);
            const treeNodeId: string = this.pathId[this.pathId.length - 1];
            this.notify(events.updateTreeSelection, { module: 'treeview', selectedNode: treeNodeId });
        }
    }

    /**
     * Deselects the currently selected folders and files in current path.
     *
     * @returns {void}
     */
    public clearSelection(): void {
        this.notify(events.methodCall, { action: 'clearSelection' });
    }

    /**
     * Renames the file or folder with given new name in file manager.
     *
     * @param {string} id - Specifies the name of folder or file in current path. If you want to rename the nested level folder or
     * file, then specify the filter path along with name of the folder or file when performing search or custom filtering. For ID based
     * file provider, specify the unique identifier of folder or file.
     * If it is not specified, then rename dialog will be opened for selected item.
     *
     * @param {string} name – Specifies the new name of the file or folder in current path. If it is not specified, then rename dialog
     * will be opened for given identifier.
     *
     * @returns {void}
     */
    public renameFile(id?: string, name?: string): void {
        this.notify(events.methodCall, { action: 'renameFile', id: id, newName: name });
    }

    /**
     * Opens the upload dialog in file manager.
     *
     * @returns {void}
     */
    public uploadFiles(): void {
        const details: Object[] = [getPathObject(this)];
        this.itemData = details;
        uploadItem(this);
    }

    /**
     * Specifies the method which must be invoked to programmatically close the dialog popup in the file manager.
     *
     * @returns {void}
     */
    public closeDialog(): void {
        closePopup(this);
    }

    /**
     * Specifies the direction of FileManager
     *
     * @param {boolean} rtl - specifies rtl parameter.
     * @returns {void}
     */
    private setRtl(rtl: boolean): void {
        if (rtl) {
            this.addCssClass(null, CLS.RTL);
        } else {
            this.addCssClass(CLS.RTL, null);
        }
        if (this.uploadObj) {
            this.uploadDialogObj.enableRtl = rtl;
            this.uploadObj.enableRtl = rtl;
        }
    }

    /**
     * Restores the keyboard focus to the item that was active before the
     * current popup was opened.
     *
     * The details view focuses the selected row, while the large icons view
     * focuses the last focused item, the last visited item, or the first item
     * of the view.
     *
     * @returns {void}
     * @hidden
     */
    public restoreFocus(): void {
        if (this.activeModule === 'detailsview') {
            if (this.detailsviewModule.gridObj) {
                this.detailsviewModule.addFocus(this.detailsviewModule.gridObj.selectedRowIndex > -1
                    ? this.detailsviewModule.gridObj.selectedRowIndex : 0);
            }
            return;
        }
        const targetItem: Element = this.largeiconsviewModule.getFocusedItem()
        || this.visitedItem || this.largeiconsviewModule.getFirstItem();
        if (targetItem && this.largeiconsviewModule) {
            this.largeiconsviewModule.addFocus(targetItem as Element);
        }
    }
}
