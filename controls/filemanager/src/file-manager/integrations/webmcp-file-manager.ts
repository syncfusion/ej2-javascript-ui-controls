import { getWebMcpTools, registerWebMcpTools } from '../base/constant';
import { WebMcpTool as PublicWebMcpTool, WebMcpToolResponse, WebMcpToolExecuteEventArgs } from '../base/interface';
import { FileManagerWebMcpSettingsModel } from '../models';
import { getUniqueID, isNullOrUndefined } from '@syncfusion/ej2-base';
import { createDialog } from '../pop-up/dialog';
import { getLocaleText } from '../common/utility';
import { FileManager } from '../base/file-manager';
import {
    WebMcpCore, WebMcpHost, WebMcpTool, WebMcpError, ToolHandler, failure, success, readPayload, isWebMcpError
} from './webmcp-core';

interface FileManagerItem {
    id?: string | number;
    name?: string;
    isFile?: boolean;
    size?: number;
    dateModified?: string;
    [key: string]: string | number | boolean | object | undefined;
}

interface WaitForOperationOutcome {
    success: boolean;
    message?: string;
    cancelled?: boolean;
}

const WRITABLE_FIELDS: string[] = ['name'];
const READ_ONLY_FIELDS: string[] = ['id', 'size', 'dateModified', 'type', 'filterPath', 'isFile', 'hasChild', 'path'];
const EDITOR_DIALOGS: string[] = ['Rename', 'Create Folder', 'Delete', 'Error'];

const objSchema: object = { type: 'object', additionalProperties: false, properties: {} };

const emptySchema: object = {
    type: 'object', additionalProperties: false,
    properties: { action: { type: 'string', description: 'Ignored. Present so older callers that still send action are not rejected.' } },
    required: []
};

function tool(name: string, description: string, mutability: WebMcpTool['mutability'], schema: object,
              annotations: WebMcpTool['annotations']): WebMcpTool {
    return {
        name: name, description: description, mutability: mutability,
        inputSchema: schema as WebMcpTool['inputSchema'], outputSchema: objSchema, annotations: annotations
    };
}

const writeSchema: object = {
    type: 'object', additionalProperties: false,
    properties: {
        dryRun: { type: 'boolean', description: 'When true, preview the change and do not apply it.' },
        expectedBaseStateHash: { type: 'string', description: 'State hash the change was planned against.' }
    }
};

const webMcpTools: WebMcpTool[] = [
    tool('getSelectedFiles', 'Retrieve the currently selected files and folders.', 'ReadOnly', emptySchema,
         { readOnlyHint: true, requiresConfirmation: false, defaultEnabled: true }),
    tool('getCurrentPath', 'Read the current folder path.', 'ReadOnly', emptySchema,
         { readOnlyHint: true, requiresConfirmation: false, defaultEnabled: true }),
    tool('createFolder', 'Create a folder in the current folder.', 'DataMutation', {
        type: 'object', additionalProperties: false,
        properties: Object.assign({ name: { type: 'string', description: 'Folder name. Writable field.' }, action: { type: 'string' } }, (writeSchema as any).properties),
        required: []
    }, { readOnlyHint: false, requiresConfirmation: true, defaultEnabled: true }),
    tool('renameItem', 'Rename a file or folder by id.', 'DataMutation', {
        type: 'object', additionalProperties: false,
        properties: Object.assign({
            id: { type: 'string', description: 'Item id to rename.' },
            name: { type: 'string', description: 'New name. Writable field.' },
            action: { type: 'string' }
        }, (writeSchema as any).properties),
        required: []
    }, { readOnlyHint: false, requiresConfirmation: true, defaultEnabled: true }),
    tool('deleteItems', 'Delete files and folders by id.', 'DataMutation', {
        type: 'object', additionalProperties: false,
        properties: Object.assign({
            ids: { type: 'array', items: { type: 'string' }, description: 'Item ids to delete.' },
            action: { type: 'string' }
        }, (writeSchema as any).properties),
        required: []
    }, { readOnlyHint: false, requiresConfirmation: true, defaultEnabled: true, destructiveHint: true }),
    tool('uploadFiles', 'Open the upload dialog.', 'ExternalExport', emptySchema,
         { readOnlyHint: false, requiresConfirmation: true, defaultEnabled: true, consequentialHint: true }),
    tool('downloadFiles', 'Download files by id. Data leaves the browser.', 'ExternalExport', {
        type: 'object', additionalProperties: false,
        properties: { ids: { type: 'array', items: { type: 'string' }, description: 'Item ids to download.' }, action: { type: 'string' } },
        required: []
    }, { readOnlyHint: false, requiresConfirmation: true, defaultEnabled: true, consequentialHint: true }),
    tool('navigateBackward', 'Go to the parent folder.', 'ViewStateMutation', emptySchema,
         { readOnlyHint: false, requiresConfirmation: false, defaultEnabled: true }),
    tool('openFile', 'Open a file or folder by id.', 'ViewStateMutation', {
        type: 'object', additionalProperties: false,
        properties: { fileId: { type: 'string', description: 'Item id to open.' }, action: { type: 'string' } },
        required: []
    }, { readOnlyHint: false, requiresConfirmation: false, defaultEnabled: true }),
    tool('refreshFiles', 'Refresh the file list.', 'ViewStateMutation', emptySchema,
         { readOnlyHint: false, requiresConfirmation: false, defaultEnabled: true }),
    tool('refreshLayout', 'Refresh the layout.', 'ViewStateMutation', emptySchema,
         { readOnlyHint: false, requiresConfirmation: false, defaultEnabled: true }),
    tool('searchFiles', 'Apply or clear a file filter.', 'ViewStateMutation', {
        type: 'object', additionalProperties: false,
        properties: { filterData: { type: 'object', description: 'Filter object passed to filterFiles. Omit to clear.' }, action: { type: 'string' } },
        required: []
    }, { readOnlyHint: false, requiresConfirmation: false, defaultEnabled: true }),
    tool('enableToolbarItems', 'Enable toolbar items.', 'ViewStateMutation', {
        type: 'object', additionalProperties: false,
        properties: { items: { type: 'array', items: { type: 'string' }, description: 'Toolbar item ids.' }, action: { type: 'string' } },
        required: []
    }, { readOnlyHint: false, requiresConfirmation: false, defaultEnabled: true }),
    tool('disableToolbarItems', 'Disable toolbar items.', 'ViewStateMutation', {
        type: 'object', additionalProperties: false,
        properties: { items: { type: 'array', items: { type: 'string' }, description: 'Toolbar item ids.' }, action: { type: 'string' } },
        required: []
    }, { readOnlyHint: false, requiresConfirmation: false, defaultEnabled: true }),
    tool('enableMenuItems', 'Enable menu items.', 'ViewStateMutation', {
        type: 'object', additionalProperties: false,
        properties: { items: { type: 'array', items: { type: 'string' }, description: 'Menu item ids.' }, action: { type: 'string' } },
        required: []
    }, { readOnlyHint: false, requiresConfirmation: false, defaultEnabled: true }),
    tool('disableMenuItems', 'Disable menu items.', 'ViewStateMutation', {
        type: 'object', additionalProperties: false,
        properties: { items: { type: 'array', items: { type: 'string' }, description: 'Menu item ids.' }, action: { type: 'string' } },
        required: []
    }, { readOnlyHint: false, requiresConfirmation: false, defaultEnabled: true }),
    tool('closeDialog', 'Close the open File Manager dialog.', 'ViewStateMutation', emptySchema,
         { readOnlyHint: false, requiresConfirmation: false, defaultEnabled: true }),
    tool('selectAll', 'Select every item in the current folder.', 'ViewStateMutation', emptySchema,
         { readOnlyHint: false, requiresConfirmation: false, defaultEnabled: true }),
    tool('clearSelection', 'Clear the current selection.', 'ViewStateMutation', emptySchema,
         { readOnlyHint: false, requiresConfirmation: false, defaultEnabled: true })
];

/**
 * WebMCP module for File Manager. Browser registration is off unless enableWebMcp is true.
 */
export class WebMcpFileManager {
    private parent: FileManager;
    private core: WebMcpCore;
    private operationCancelled: boolean = false;
    private lastEvents: string[] = [];
    private lastRegistrationKey: string = null;

    constructor(parent: FileManager) {
        this.parent = parent;
        const host: WebMcpHost = {
            parent: parent,
            controlType: 'FileManager',
            isReady: (): boolean => !!this.parent && !this.parent.isDestroyed,
            raiseBeforeExecute: (args: import('./webmcp-core').WebMcpToolExecuteEventArgs): Promise<import('./webmcp-core').WebMcpToolExecuteEventArgs> => this.raiseBefore(args),
            approvalHandler: undefined,
            requestConfirmation: (toolName: string, args: Readonly<Record<string, unknown>>): Promise<boolean> =>
                this.requestConfirmation(toolName, args)
        };
        this.core = new WebMcpCore(host, (): WebMcpTool[] => this.effectiveTools(), this.handlers());
        this.addEventListener();
        this.tryAutoRegister();
    }

    private addEventListener(): void {
        this.parent.on(getWebMcpTools, this.getTools, this);
        this.parent.on(registerWebMcpTools, this.registerTools, this);
        this.parent.on('success', this.onOperationSuccess, this);
        this.parent.on('failure', this.onOperationFailure, this);
    }

    private removeEventListener(): void {
        if (this.parent && !this.parent.isDestroyed) {
            this.parent.off(getWebMcpTools, this.getTools);
            this.parent.off(registerWebMcpTools, this.registerTools);
            this.parent.off('success', this.onOperationSuccess);
            this.parent.off('failure', this.onOperationFailure);
        }
    }

    private onOperationSuccess(args: { action?: string }): void {
        this.pushEvent(args && args.action ? args.action : 'success');
    }

    private onOperationFailure(): void {
        this.operationCancelled = true;
        this.pushEvent('failure');
    }

    private pushEvent(name: string): void {
        this.lastEvents.push(name);
        if (this.lastEvents.length > 10) {
            this.lastEvents.shift();
        }
    }

    private raiseBefore(args: import('./webmcp-core').WebMcpToolExecuteEventArgs): Promise<import('./webmcp-core').WebMcpToolExecuteEventArgs> {
        const live: WebMcpToolExecuteEventArgs = args as WebMcpToolExecuteEventArgs;
        const copy: Function = (): void => {
            args.cancel = live.cancel;
            args.cancellationResponse = live.cancellationResponse;
            args.showConfirmationDialog = live.showConfirmationDialog;
            args.result = live.result;
            args.promise = live.promise;
        };
        this.parent.trigger('beforeWebMcpToolExecute', live);
        copy();
        return Promise.resolve(args);
    }

    private requestConfirmation(toolName: string, args: Readonly<Record<string, unknown>>): Promise<boolean> {
        const summary: string = this.buildConfirmationMessage(toolName, args);
        return new Promise<boolean>((resolve: Function) => {
            let settled: boolean = false;
            const settle: (approved: boolean) => void = (approved: boolean): void => {
                if (settled) { return; }
                settled = true;
                this.parent.webMcpConfirmSettle = null;
                resolve(approved === true);
            };
            this.parent.webMcpConfirmSettle = settle;
            try {
                createDialog(this.parent as unknown as Parameters<typeof createDialog>[0], 'WebMcpConfirm', {
                    message: summary, toolName: toolName, toolArgs: args
                } as object);
            } catch (e) {
                this.parent.webMcpConfirmSettle = null;
                resolve(false);
            }
        });
    }

    /**
     * Localized Yes/No summary for the built-in confirmation dialog.
     * Uses the existing `getLocaleText` keys so hosts that still set
     * `showConfirmationDialog` see the same message as before the tool split.
     *
     * @param {string} toolName Base tool name.
     * @param {object} args Tool arguments.
     * @returns {string} User-facing confirmation text.
     */
    private buildConfirmationMessage(toolName: string, args: object): string {
        const a: { name?: unknown; ids?: unknown; action?: unknown } =
            (args && typeof args === 'object') ? args as { name?: unknown; ids?: unknown; action?: unknown } : {};
        const parent: FileManager = this.parent;
        const wrap: (detail: string) => string = (detail: string): string =>
            getLocaleText(parent, 'Content-WebMcp-Confirmation').replace('{0}', detail);
        const name: string = typeof a.name === 'string' ? a.name : '';
        const count: number = Array.isArray(a.ids) ? a.ids.length : 0;
        switch (toolName) {
        case 'createFolder':
        case 'manageFileSystemItems':
            if ((toolName === 'createFolder' || a.action === 'create') && name.length > 0) {
                return wrap(getLocaleText(parent, 'Content-WebMcp-Confirmation-CreateFolder').replace('{0}', name));
            }
            if (a.action === 'rename' && name.length > 0) {
                return wrap(getLocaleText(parent, 'Content-WebMcp-Confirmation-RenameItem').replace('{0}', name));
            }
            if (a.action === 'delete' && !count) {
                return '';
            }
            if (a.action === 'delete') {
                return wrap(getLocaleText(parent, 'Content-WebMcp-Confirmation-DeleteItems').replace('{0}', String(count)));
            }
            return wrap(getLocaleText(parent, 'Content-WebMcp-Confirmation-Generic').replace('{0}', toolName));
        case 'renameItem':
            return wrap(getLocaleText(parent, 'Content-WebMcp-Confirmation-RenameItem').replace('{0}', name));
        case 'deleteItems':
            return wrap(getLocaleText(parent, 'Content-WebMcp-Confirmation-DeleteItems').replace('{0}', String(count)));
        case 'uploadFiles':
        case 'manageFileUploadAndDownload':
            if (toolName === 'uploadFiles' || a.action === 'upload') {
                return wrap(getLocaleText(parent, 'Content-WebMcp-Confirmation-OpenUploadDialog'));
            }
            if (a.action === 'download') {
                return wrap(getLocaleText(parent, 'Content-WebMcp-Confirmation-DownloadItems').replace('{0}', String(count)));
            }
            return wrap(getLocaleText(parent, 'Content-WebMcp-Confirmation-Generic').replace('{0}', toolName));
        case 'downloadFiles':
            return wrap(getLocaleText(parent, 'Content-WebMcp-Confirmation-DownloadItems').replace('{0}', String(count)));
        default:
            return wrap(getLocaleText(parent, 'Content-WebMcp-Confirmation-Generic').replace('{0}', toolName));
        }
    }

    private runApproval(toolName: string, args: Readonly<Record<string, unknown>>): Promise<boolean> {
        const handler: Function = this.parent.webMcpSettings && this.parent.webMcpSettings.approvalHandler as Function;
        if (typeof handler !== 'function') {
            return Promise.resolve(false);
        }
        return Promise.resolve(handler(toolName, args)).then((value: boolean) => value === true);
    }

    private getTools(args: { toolNames?: string[]; tools?: PublicWebMcpTool[] }): PublicWebMcpTool[] {
        const toolNames: string[] = args.toolNames;
        const tools: WebMcpTool[] = this.effectiveTools();
        const picked: WebMcpTool[] = toolNames && toolNames.length
            ? tools.filter((tool: WebMcpTool) => toolNames.indexOf(tool.name) !== -1)
            : tools;
        args.tools = picked.map((tool: WebMcpTool) => this.toPublicTool(tool));
        return args.tools;
    }

    private toPublicTool(tool: WebMcpTool): PublicWebMcpTool {
        return {
            name: tool.name,
            description: tool.description,
            mutability: tool.mutability,
            inputSchema: tool.inputSchema,
            outputSchema: tool.outputSchema,
            annotations: { ...tool.annotations },
            custom: tool.custom
        };
    }

    /**
     * Registers tools with document.modelContext. Builds a fresh descriptor per tool.
     *
     * @param {Object} args Registration options.
     * @returns {void}
     */
    private registerTools(args: { prefix?: string; tools?: string[] | PublicWebMcpTool[]; exposedTo?: string[] }): void {
        const prefix: string = isNullOrUndefined(args.prefix) ? this.resolveRegistrationPrefix() : args.prefix;
        const exposed: string[] = args.exposedTo || (this.parent.webMcpSettings && this.parent.webMcpSettings.exposedTo);
        if (args.tools && args.tools.length && typeof args.tools[0] === 'object') {
            this.registerProvided(prefix || '', args.tools as PublicWebMcpTool[], exposed);
            return;
        }
        if (args.tools && args.tools.length && typeof args.tools[0] === 'string') {
            this.allowList = args.tools as string[];
        }
        this.core.register(prefix || '', exposed, this.allowRaw());
        this.allowList = null;
    }

    private allowList: string[] = null;

    private registerProvided(prefix: string, tools: PublicWebMcpTool[], exposedTo?: string[]): void {
        const mc: { registerTool?: Function } = (document as { modelContext?: { registerTool?: Function } }).modelContext;
        if (!mc || typeof mc.registerTool !== 'function') {
            return;
        }
        this.core.unregister();
        const controller: AbortController = new AbortController();
        (this as { providedController?: AbortController }).providedController = controller;
        tools.forEach((tool: PublicWebMcpTool) => {
            const descriptor: PublicWebMcpTool = {
                name: prefix ? prefix + '_' + tool.name : tool.name,
                description: tool.description,
                inputSchema: tool.inputSchema,
                outputSchema: tool.outputSchema,
                annotations: tool.annotations,
                execute: tool.execute
            };
            const options: { signal: AbortSignal; exposedTo?: string[] } = { signal: controller.signal };
            if (exposedTo && exposedTo.length) {
                options.exposedTo = exposedTo.slice();
            }
            mc.registerTool(descriptor, options);
        });
    }

    private resolveRegistrationPrefix(): string {
        const settingsName: string = this.parent.webMcpSettings && this.parent.webMcpSettings.name;
        if (typeof settingsName === 'string' && settingsName.trim().length > 0) {
            return settingsName.trim();
        }
        const elementId: string = this.parent.element && this.parent.element.id;
        if (typeof elementId === 'string' && elementId.length > 0) {
            return elementId;
        }
        return getUniqueID('filemanager');
    }

    /**
     * Re-registers after webMcpSettings or enableWebMcp changes.
     *
     * @returns {void}
     */
    public refreshRegistration(): void {
        this.core.unregister();
        this.tryAutoRegister();
    }

    private tryAutoRegister(): void {
        if (!this.parent.enableWebMcp) {
            return;
        }
        const settings: FileManagerWebMcpSettingsModel = this.parent.webMcpSettings || {};
        const key: string = [
            this.parent.enableWebMcp, settings.name,
            JSON.stringify(settings.tools), JSON.stringify(settings.exposedTo), this.allowRaw()
        ].join('|');
        if (key === this.lastRegistrationKey) {
            return;
        }
        this.lastRegistrationKey = key;
        this.registerTools({
            prefix: this.resolveRegistrationPrefix(),
            tools: settings.tools as string[] | PublicWebMcpTool[],
            exposedTo: settings.exposedTo
        });
    }

    private allowRaw(): boolean {
        return !!(this.parent.webMcpSettings && this.parent.webMcpSettings.allowRawDataRead);
    }

    private effectiveTools(): WebMcpTool[] {
        const settings: FileManagerWebMcpSettingsModel = (this.parent && this.parent.webMcpSettings) || {};
        const listed: string[] | PublicWebMcpTool[] = settings.tools;
        const allow: { [name: string]: boolean } = {};
        const custom: WebMcpTool[] = [];
        if (listed && listed.length && typeof listed[0] === 'string') {
            (listed as string[]).forEach((name: string) => { allow[`${name}`] = true; });
        } else if (listed && listed.length) {
            (listed as PublicWebMcpTool[]).forEach((tool: PublicWebMcpTool) => {
                if (tool && tool.custom) {
                    custom.push(this.normalizeCustom(tool));
                }
            });
        }
        const hasAllow: boolean = Object.keys(allow).length > 0;
        const builtins: WebMcpTool[] = webMcpTools.map((tool: WebMcpTool) => {
            const copy: WebMcpTool = {
                name: tool.name,
                description: tool.description,
                mutability: tool.mutability,
                inputSchema: tool.inputSchema,
                outputSchema: tool.outputSchema,
                annotations: { ...tool.annotations },
                rawDataRead: tool.rawDataRead
            };
            if ((hasAllow && !allow[`${tool.name}`]) || (this.allowList && this.allowList.indexOf(tool.name) === -1)) {
                copy.annotations = { ...copy.annotations, defaultEnabled: false };
                (copy as { disabled?: boolean }).disabled = true;
            }
            return copy;
        });
        return builtins.concat(custom);
    }

    private normalizeCustom(tool: PublicWebMcpTool): WebMcpTool {
        const annotations: { readOnlyHint: boolean; requiresConfirmation: boolean; defaultEnabled: boolean } =
            (tool.annotations || {}) as { readOnlyHint: boolean; requiresConfirmation: boolean; defaultEnabled: boolean };
        return {
            name: tool.name,
            description: tool.description,
            mutability: (tool.mutability as WebMcpTool['mutability']) || 'ViewStateMutation',
            inputSchema: (tool.inputSchema || { type: 'object', additionalProperties: false, properties: { action: { type: 'string' } } }) as WebMcpTool['inputSchema'],
            outputSchema: tool.outputSchema as WebMcpTool['outputSchema'],
            annotations: {
                readOnlyHint: annotations.readOnlyHint === true,
                requiresConfirmation: annotations.requiresConfirmation === true,
                defaultEnabled: annotations.defaultEnabled !== false
            },
            custom: true
        };
    }

    private handlers(): { [name: string]: ToolHandler } {
        return {
            getSelectedFiles: (args: Record<string, unknown>): Promise<unknown> => this.handleGetSelectedFiles(args),
            getCurrentPath: (): Promise<unknown> => Promise.resolve({ action: 'getCurrentPath', success: true, data: { path: this.parent.path || '' } }),
            createFolder: (args: Record<string, unknown>): Promise<unknown> => this.handleManageFileSystemItems(Object.assign({ action: 'create' }, args)),
            renameItem: (args: Record<string, unknown>): Promise<unknown> => this.handleManageFileSystemItems(Object.assign({ action: 'rename' }, args)),
            deleteItems: (args: Record<string, unknown>): Promise<unknown> => this.handleManageFileSystemItems(Object.assign({ action: 'delete' }, args)),
            uploadFiles: (args: Record<string, unknown>): Promise<unknown> => this.handleFileUploadAndDownload(Object.assign({ action: 'upload' }, args)),
            downloadFiles: (args: Record<string, unknown>): Promise<unknown> => this.handleFileUploadAndDownload(Object.assign({ action: 'download' }, args)),
            navigateBackward: (args: Record<string, unknown>): Promise<unknown> => this.handleNavigateAndOpenFiles(Object.assign({ action: 'backward' }, args)),
            openFile: (args: Record<string, unknown>): Promise<unknown> => this.handleNavigateAndOpenFiles(Object.assign({ action: 'openFile' }, args)),
            refreshFiles: (args: Record<string, unknown>): Promise<unknown> => this.handleNavigateAndOpenFiles(Object.assign({}, args, { action: 'refresh' })),
            refreshLayout: (args: Record<string, unknown>): Promise<unknown> => this.handleNavigateAndOpenFiles(Object.assign({}, args, { action: 'refreshLayout' })),
            searchFiles: (args: Record<string, unknown>): Promise<unknown> => this.handleSearchAndFilterFiles(args),
            enableMenuItems: (args: Record<string, unknown>): Promise<unknown> => this.handleUserInterface(Object.assign({ action: 'enableMenu' }, args)),
            disableMenuItems: (args: Record<string, unknown>): Promise<unknown> => this.handleUserInterface(Object.assign({ action: 'disableMenu' }, args)),
            enableToolbarItems: (args: Record<string, unknown>): Promise<unknown> => this.handleUserInterface(Object.assign({ action: 'enableToolbar' }, args)),
            disableToolbarItems: (args: Record<string, unknown>): Promise<unknown> => this.handleUserInterface(Object.assign({ action: 'disableToolbar' }, args)),
            closeDialog: (args: Record<string, unknown>): Promise<unknown> => this.handleUserInterface(Object.assign({ action: 'closeDialog' }, args)),
            selectAll: (args: Record<string, unknown>): Promise<unknown> => this.handleSelection(Object.assign({}, args, { action: 'selectAll' })),
            clearSelection: (args: Record<string, unknown>): Promise<unknown> => this.handleSelection(Object.assign({ action: 'clearSelection' }, args))
        };
    }

    /**
     * Public execute entry. Does not require enableWebMcp.
     *
     * @param {string} toolName Prefixed or bare tool name.
     * @param {Object} args Tool arguments.
     * @param {AbortSignal} signal Optional abort signal.
     * @returns {Promise<WebMcpToolResponse>} MCP envelope.
     */
    public execute(toolName: string, args?: object, signal?: AbortSignal): Promise<WebMcpToolResponse> {
        const base: string = String(toolName || '').split('_').pop();
        const implied: Array<[string, string]> = [
            ['createFolder', 'create'], ['renameItem', 'rename'], ['deleteItems', 'delete'],
            ['uploadFiles', 'upload'], ['downloadFiles', 'download'], ['navigateBackward', 'backward'],
            ['openFile', 'openFile'], ['refreshFiles', 'refresh'], ['refreshLayout', 'refreshLayout'],
            ['enableMenuItems', 'enableMenu'], ['disableMenuItems', 'disableMenu'],
            ['enableToolbarItems', 'enableToolbar'], ['disableToolbarItems', 'disableToolbar'],
            ['closeDialog', 'closeDialog'], ['selectAll', 'selectAll'], ['clearSelection', 'clearSelection']
        ];
        const match: [string, string] = implied.filter((pair: [string, string]): boolean => pair[0] === base)[0];
        const input: Record<string, unknown> = Object.assign({}, args || {});
        if (match && input.action === undefined) { input.action = match[1]; }
        return this.core.execute(toolName, input, signal);
    }

    public getRegisteredPrefix(): string {
        return this.core.getRegisteredPrefix();
    }

    private enabledNames(): string[] {
        return this.effectiveTools()
            .filter((tool: WebMcpTool) => tool.annotations.defaultEnabled !== false && !(tool as { disabled?: boolean }).disabled)
            .map((tool: WebMcpTool) => tool.name);
    }

    private approvalNames(): string[] {
        return this.effectiveTools()
            .filter((tool: WebMcpTool) => tool.annotations.requiresConfirmation === true)
            .map((tool: WebMcpTool) => tool.name);
    }

    public asControlToolProvider(): object {
        return {
            controlId: this.resolveRegistrationPrefix(),
            controlType: 'FileManager',
            getToolDeclarations: (): object[] => this.getToolDeclarations(),
            executeTool: (name: string, args: object, signal?: AbortSignal): Promise<object> =>
                this.executeTool(name, args, signal),
            getContextSnapshot: (): Promise<object> => Promise.resolve(this.getContextSnapshot()),
            captureCheckpoint: (): Promise<object> => Promise.resolve(this.captureCheckpoint()),
            restoreCheckpoint: (checkpoint: object): Promise<void> => this.restoreCheckpoint(checkpoint),
            previewChanges: (tool: string, args: object): Promise<object> => this.previewChanges(tool, args),
            getFieldSchema: (): object[] => this.getFieldSchema(),
            getActiveEditorTargets: (): string[] => this.getActiveEditorTargets(),
            getStateHash: (): string => this.getStateHash()
        };
    }

    public getToolDeclarations(): object[] {
        const controlId: string = this.resolveRegistrationPrefix();
        return this.effectiveTools()
            .filter((tool: WebMcpTool) => tool.annotations.defaultEnabled !== false && !(tool as { disabled?: boolean }).disabled)
            .map((tool: WebMcpTool) => ({
                name: tool.name,
                description: tool.description,
                inputSchema: tool.inputSchema,
                requiresApproval: tool.annotations.requiresConfirmation === true,
                kind: 'control-action',
                controlId: controlId,
                mutability: tool.mutability
            }));
    }

    public async executeTool(name: string, args: object, signal?: AbortSignal): Promise<object> {
        const response: import('./webmcp-core').WebMcpToolResponse = await this.core.execute(name, args || {}, signal);
        const payload: Record<string, unknown> = readPayload(response);
        if (!response.isError) {
            return { succeeded: true, outputPayload: payload, isError: false };
        }
        return {
            succeeded: false,
            outputPayload: payload,
            errorCode: payload.errorCode,
            errorName: payload.errorName,
            message: payload.message,
            isError: true
        };
    }

    public getFieldSchema(): object[] {
        return [
            { name: 'name', isReadOnly: false, sensitivity: 'none' },
            { name: 'id', isReadOnly: true, sensitivity: 'none' },
            { name: 'size', isReadOnly: true, sensitivity: 'none' },
            { name: 'dateModified', isReadOnly: true, sensitivity: 'none' },
            { name: 'type', isReadOnly: true, sensitivity: 'none' },
            { name: 'filterPath', isReadOnly: true, sensitivity: 'none' },
            { name: 'isFile', isReadOnly: true, sensitivity: 'none' },
            { name: 'hasChild', isReadOnly: true, sensitivity: 'none' },
            { name: 'path', isReadOnly: true, sensitivity: 'none' }
        ];
    }

    public getActiveEditorTargets(): string[] {
        const dialog: { visible?: boolean; header?: string } = this.parent.dialogObj as { visible?: boolean; header?: string };
        if (!dialog || dialog.visible === false) {
            return [];
        }
        const header: string = dialog.header || '';
        if (EDITOR_DIALOGS.indexOf(header) === -1 && header.indexOf('Rename') === -1 && header.indexOf('Create') === -1) {
            return [];
        }
        return ['dialog:' + (header || 'open')];
    }

    public getStateHash(): string {
        const items: FileManagerItem[] = this.getCurrentItems();
        const parts: string[] = items.map((item: FileManagerItem) =>
            String(item.id || '') + ':' + String(item.name || '') + ':' + String(item.size || ''));
        return this.hashString(this.parent.path + '|' + parts.join(','));
    }

    public captureCheckpoint(): object {
        return {
            path: this.parent.path,
            pathNames: (this.parent.pathNames || []).slice(),
            pathId: (this.parent.pathId || []).slice(),
            selectedItems: (this.parent.selectedItems || []).slice(),
            stateHash: this.getStateHash()
        };
    }

    public restoreCheckpoint(checkpoint: object): Promise<void> {
        // Path only. pathNames, pathId, and selectedItems are saved for the caller
        // but are not applied here: navigation rebuilds them, and selection needs a loaded view.
        const data: { path?: string; selectedItems?: string[] } = (checkpoint || {}) as { path?: string; selectedItems?: string[] };
        if (data.path && data.path !== this.parent.path && typeof this.parent.path !== 'undefined') {
            this.parent.setProperties({ path: data.path }, true);
            this.parent.refreshFiles();
        }
        return Promise.resolve();
    }

    public previewChanges(tool: string, args: object): Promise<object> {
        return this.execute(tool, Object.assign({}, args, { dryRun: true })).then((response: import('./webmcp-core').WebMcpToolResponse) => readPayload(response));
    }

    public getContextSnapshot(): object {
        const selected: Object[] = this.safeSelected().slice(0, 25);
        return {
            controlType: 'FileManager',
            controlId: this.resolveRegistrationPrefix(),
            path: this.parent.path,
            view: this.parent.view,
            selection: selected,
            selectionCount: this.safeSelected().length,
            lastEvents: this.lastEvents.slice(),
            stateHash: this.getStateHash(),
            estimatedTokens: 200 + selected.length * 20
        };
    }

    private hashString(value: string): string {
        let hash: number = 0;
        for (let i: number = 0; i < value.length; i++) {
            hash = ((hash << 5) - hash) + value.charCodeAt(i);
            hash = hash | 0;
        }
        return 'fm-' + (hash >>> 0).toString(16);
    }

    private assertWritable(args: Record<string, unknown>): void {
        if (!args || typeof args !== 'object' || Array.isArray(args)) {
            return;
        }
        const allowed: string[] = ['action', 'id', 'ids', 'fileId', 'items', 'filterData', 'dryRun', 'expectedBaseStateHash']
            .concat(WRITABLE_FIELDS);
        Object.keys(args).forEach((key: string) => {
            if (READ_ONLY_FIELDS.indexOf(key) !== -1 && key !== 'id') {
                throw new WebMcpError('READ_ONLY_FIELD', `Field '${key}' is read-only.`);
            }
            if (allowed.indexOf(key) === -1) {
                throw new WebMcpError('InvalidArgument', `Field '${key}' cannot be written.`);
            }
        });
    }

    private assertEditorLock(action: string): void {
        if (action === 'closeDialog') {
            return;
        }
        const targets: string[] = this.getActiveEditorTargets();
        if (targets.length && (action === 'create' || action === 'rename' || action === 'delete')) {
            throw new WebMcpError('ACTIVE_EDITOR_LOCK', 'A File Manager dialog is open. Close it before changing files.');
        }
    }

    private assertHash(args: Record<string, unknown>): void {
        const expected: unknown = args.expectedBaseStateHash;
        if (typeof expected === 'string' && expected && expected !== this.getStateHash()) {
            throw new WebMcpError('STALE_BASE_STATE_HASH', 'The file list changed since this change was planned.');
        }
    }

    private async handleGetSelectedFiles(args: Record<string, unknown>): Promise<unknown> {
        if (args && Object.keys(args).length) {
            this.assertWritable(args);
        }
        const selectedFiles: Object[] = this.safeSelected();
        return {
            action: 'getSelectedFiles',
            success: true,
            data: selectedFiles,
            message: `Retrieved ${selectedFiles.length || 0} selected files`
        };
    }

    public async handleManageFileSystemItems(args: Record<string, unknown>): Promise<unknown> {
        const action: string = String(args.action || '');
        const name: string = typeof args.name === 'string' ? args.name : '';
        const id: string = typeof args.id === 'string' ? args.id : '';
        const ids: string[] = Array.isArray(args.ids) ? args.ids as string[] : [];
        this.assertWritable(args);
        this.assertEditorLock(action);
        this.assertHash(args);
        if (args.dryRun === true) {
            return {
                dryRun: true,
                action: 'manageFileSystemItems',
                success: true,
                changes: [this.previewChange(action, id, name, ids)],
                expectedBaseStateHash: this.getStateHash(),
                message: 'Preview only. No change was applied.'
            };
        }
        if (action === 'create') {
            if (!name || !name.trim()) {
                throw new WebMcpError('InvalidArgument', 'Create requires a non-empty name');
            }
            if (this.itemNameExists(name, true)) {
                return {
                    action: 'manageFileSystemItems', success: false,
                    data: { action: 'create', name: name },
                    message: `A file or folder named "${name}" already exists in the current folder.`
                };
            }
            try {
                this.parent.createFolder(name);
            } catch (e) {
                throw new WebMcpError('ExecutionFailed', 'Failed to manage file system items: ' + ((e as Error).message || ''));
            }
            const outcome: WaitForOperationOutcome = await this.waitForOperation('create', 2500, name);
            return this.operationResult(
                'manageFileSystemItems', outcome, { action: 'create', name: name },
                `Folder "${name}" created successfully`, outcome.message || `Folder "${name}" was not created.`);
        }
        if (action === 'rename') {
            if (!id || !name) {
                throw new WebMcpError('InvalidArgument', 'Rename requires both id and name parameters');
            }
            if (this.itemNameExists(name, false, id)) {
                return {
                    action: 'manageFileSystemItems', success: false,
                    data: { action: 'rename', id: id, name: name },
                    message: `A file or folder named "${name}" already exists in the current folder.`
                };
            }
            this.parent.renameFile(id, name);
            const outcome: WaitForOperationOutcome = await this.waitForOperation('rename', 2500, name);
            return this.operationResult(
                'manageFileSystemItems', outcome, { action: 'rename', id: id, name: name },
                `Item renamed to "${name}" successfully`, outcome.message || `Item "${name}" was not renamed.`);
        }
        if (action === 'delete') {
            if (!ids.length) {
                throw new WebMcpError('InvalidArgument', 'Delete requires ids array');
            }
            const missingIds: string[] = ids.filter((idValue: string) => !this.itemExistsById(idValue));
            if (missingIds.length > 0) {
                return {
                    action: 'manageFileSystemItems', success: false,
                    data: { action: 'delete', count: ids.length },
                    message: `Unable to delete missing item id(s): ${missingIds.join(', ')}`
                };
            }
            this.parent.deleteFiles(ids);
            const outcome: WaitForOperationOutcome = await this.waitForOperation('delete', 2500, undefined, ids);
            return this.operationResult(
                'manageFileSystemItems', outcome, { action: 'delete', count: ids.length },
                `Deleted ${ids.length} item(s) successfully`, outcome.message || `Delete request for ${ids.length} item(s) did not complete.`);
        }
        throw new WebMcpError('InvalidArgument', 'Unknown action: ' + action);
    }

    private previewChange(action: string, id: string, name: string, ids: string[]): object {
        if (action === 'delete') {
            return { operation: 'delete', ids: ids, fields: [] };
        }
        if (action === 'rename') {
            const current: FileManagerItem = this.findItemById(id);
            const before: string = current && current.name ? String(current.name) : null;
            return { operation: 'rename', id: id, fields: [{ field: 'name', before: before, after: name }] };
        }
        return { operation: action || 'create', id: id || name, fields: [{ field: 'name', before: null, after: name }] };
    }

    private operationResult(
        actionName: string, outcome: WaitForOperationOutcome, data: object, okMessage: string, failMessage: string
    ): object {
        if (outcome && outcome.cancelled) {
            return {
                action: actionName, success: false, cancelled: true, cancelledBy: 'actionBegin', data: data,
                message: failMessage
            };
        }
        return {
            action: actionName,
            success: outcome.success,
            data: data,
            message: outcome.success ? okMessage : failMessage
        };
    }

    private async handleFileUploadAndDownload(args: Record<string, unknown>): Promise<unknown> {
        const action: string = String(args.action || '');
        if (action === 'upload') {
            try {
                this.parent.uploadFiles();
            } catch (e) {
                throw new WebMcpError('ExecutionFailed', 'Failed to handle file upload/download: ' + ((e as Error).message || ''));
            }
            return {
                action: 'manageFileUploadAndDownload',
                success: false,
                requiresUserInteraction: true,
                data: { action: 'upload' },
                message: 'Upload dialog opening requires a user gesture in the browser. Please invoke the upload workflow from the UI to continue.'
            };
        }
        if (action === 'download') {
            const ids: string[] = Array.isArray(args.ids) ? args.ids as string[] : [];
            if (!ids.length) {
                throw new WebMcpError('InvalidArgument', 'Download requires ids array with at least one item');
            }
            const currentItems: FileManagerItem[] = this.getCurrentItems();
            const invalidIds: string[] = ids.filter((idValue: string) => !this.itemExistsById(idValue, currentItems));
            if (invalidIds.length > 0) {
                return {
                    action: 'manageFileUploadAndDownload', success: false,
                    data: { action: 'download', filesProcessed: 0 },
                    message: `Unable to download missing item id(s): ${invalidIds.join(', ')}`
                };
            }
            this.parent.downloadFiles(ids);
            const outcome: WaitForOperationOutcome = await this.waitForOperation('download', 2500);
            return this.operationResult(
                'manageFileUploadAndDownload', outcome, { action: 'download', filesProcessed: ids.length },
                `Downloaded ${ids.length} file(s)`, outcome.message || `Download request for ${ids.length} item(s) did not complete.`);
        }
        throw new WebMcpError('InvalidArgument', 'Unknown action: ' + action);
    }

    private async handleNavigateAndOpenFiles(args: Record<string, unknown>): Promise<unknown> {
        const action: string = String(args.action || '');
        if (action === 'backward') {
            const previousPath: string = this.parent.path;
            const previousDepth: number = this.parent.pathNames ? this.parent.pathNames.length : 0;
            try {
                this.parent.traverseBackward();
            } catch (e) {
                throw new WebMcpError('ExecutionFailed', 'Failed to navigate/open files: ' + ((e as Error).message || ''));
            }
            const currentPath: string = this.parent.path;
            if (currentPath === previousPath && (this.parent.pathNames ? this.parent.pathNames.length : 0) === previousDepth) {
                return {
                    action: 'navigateAndOpenFiles', success: false,
                    data: { action: 'backward', currentPath: previousPath },
                    message: 'Navigation did not change the current path.'
                };
            }
            return {
                action: 'navigateAndOpenFiles', success: true,
                data: { action: 'backward', currentPath: currentPath },
                message: 'Navigated to parent folder'
            };
        }
        if (action === 'openFile') {
            const fileId: string = typeof args.fileId === 'string' ? args.fileId : '';
            if (!fileId) {
                throw new WebMcpError('InvalidArgument', 'openFile requires fileId parameter');
            }
            const item: FileManagerItem = this.findItemById(fileId);
            if (!item) {
                return {
                    action: 'navigateAndOpenFiles', success: false,
                    data: { action: 'openFile', fileId: fileId },
                    message: `Item "${fileId}" was not found in the current folder.`
                };
            }
            const previousPath: string = this.parent.path;
            this.parent.openFile(fileId);
            const currentPath: string = this.parent.path;
            if (!item.isFile && currentPath === previousPath) {
                return {
                    action: 'navigateAndOpenFiles', success: false,
                    data: { action: 'openFile', fileId: fileId, currentPath: currentPath },
                    message: 'Open request did not change the current path.'
                };
            }
            return {
                action: 'navigateAndOpenFiles', success: true,
                data: { action: 'openFile', fileId: fileId, currentPath: currentPath },
                message: item.isFile ? 'File opened' : 'Folder opened'
            };
        }
        if (action === 'refresh') {
            this.parent.refreshFiles();
            return {
                action: 'navigateAndOpenFiles', success: true,
                data: { action: 'refresh', currentPath: this.parent.path, filesCount: this.getCurrentItems().length },
                message: 'File list refreshed'
            };
        }
        if (action === 'refreshLayout') {
            (this.parent as FileManager & { refreshLayout(): void }).refreshLayout();
            return {
                action: 'refreshLayout', success: true,
                data: { action: 'refreshLayout' },
                message: 'Layout refreshed'
            };
        }
        throw new WebMcpError('InvalidArgument', 'Unknown action: ' + action);
    }

    private async handleSearchAndFilterFiles(args: Record<string, unknown>): Promise<unknown> {
        const filterData: object = args.filterData as object;
        if (filterData) {
            try {
                this.parent.filterFiles(filterData);
            } catch (e) {
                throw new WebMcpError('ExecutionFailed', 'Failed to filter files: ' + ((e as Error).message || ''));
            }
        }
        return {
            action: 'searchAndFilterFiles',
            success: true,
            data: { filterApplied: !!filterData, matchCount: 0, files: [] },
            message: filterData ? 'Filter applied successfully' : 'Filter cleared'
        };
    }

    private async handleUserInterface(args: Record<string, unknown>): Promise<unknown> {
        const action: string = String(args.action || '');
        const items: string[] = Array.isArray(args.items) ? args.items as string[] : null;
        if (action === 'enableMenu' || action === 'disableMenu' || action === 'enableToolbar' || action === 'disableToolbar') {
            if (!items) {
                throw new WebMcpError('InvalidArgument', action + ' requires items array');
            }
            if (items.length === 0) {
                throw new WebMcpError('InvalidArgument', action + ' requires at least one item');
            }
            try {
                if (action === 'enableMenu') { this.parent.enableMenuItems(items); }
                if (action === 'disableMenu') { this.parent.disableMenuItems(items); }
                if (action === 'enableToolbar') { this.parent.enableToolbarItems(items); }
                if (action === 'disableToolbar') { this.parent.disableToolbarItems(items); }
            } catch (e) {
                throw new WebMcpError('ExecutionFailed', 'Failed to control UI: ' + ((e as Error).message || ''));
            }
            return {
                action: 'manageUserInterface', success: true,
                data: { action: action, itemsAffected: items.length, items: items },
                message: (action === 'enableMenu' ? 'Enabled ' :
                    action === 'disableMenu' ? 'Disabled ' :
                        action === 'enableToolbar' ? 'Enabled ' : 'Disabled ') + items.length +
                    (action.indexOf('Menu') !== -1 ? ' menu item(s)' : ' toolbar item(s)')
            };
        }
        if (action === 'closeDialog') {
            try {
                this.parent.closeDialog();
            } catch (e) {
                throw new WebMcpError('ExecutionFailed', 'Failed to control UI: ' + ((e as Error).message || ''));
            }
            return {
                action: 'manageUserInterface', success: true,
                data: { action: 'closeDialog' }, message: 'Dialog closed'
            };
        }
        if (action === 'refreshLayout') {
            this.parent.refreshLayout();
            return {
                action: 'manageUserInterface', success: true,
                data: { action: 'refreshLayout' }, message: 'Layout refreshed'
            };
        }
        throw new WebMcpError('InvalidArgument', 'Unknown action: ' + action);
    }

    private async handleSelection(args: Record<string, unknown>): Promise<unknown> {
        const action: string = String(args.action || '');
        if (action === 'selectAll') {
            try {
                this.parent.selectAll();
            } catch (e) {
                throw new WebMcpError('ExecutionFailed', 'Failed to manage file selection: ' + ((e as Error).message || ''));
            }
            const selectedFiles: Object[] = this.safeSelected();
            if (selectedFiles.length === 0) {
                return {
                    action: 'manageSelection', success: false,
                    data: { action: 'selectAll', filesSelected: 0 },
                    message: 'Selection did not update. No items were selected.'
                };
            }
            return {
                action: 'manageSelection', success: true,
                data: { action: 'selectAll', filesSelected: selectedFiles.length },
                message: `Selected all ${selectedFiles.length} file(s)`
            };
        }
        if (action === 'clearSelection') {
            this.parent.clearSelection();
            const selectedFiles: Object[] = this.safeSelected();
            if (selectedFiles.length !== 0) {
                return {
                    action: 'manageSelection', success: false,
                    data: { action: 'clearSelection', filesSelected: selectedFiles.length },
                    message: 'Selection was not cleared.'
                };
            }
            return {
                action: 'manageSelection', success: true,
                data: { action: 'clearSelection', filesSelected: 0 },
                message: 'Selection cleared'
            };
        }
        throw new WebMcpError('InvalidArgument', 'Unknown action: ' + action);
    }

    public destroy(): void {
        this.removeEventListener();
        this.core.unregister();
        if (this.parent) {
            this.parent.webMcpConfirmSettle = null;
            if (this.parent.webmcpfilemanagerModule === this) {
                this.parent.webmcpfilemanagerModule = null;
            }
        }
        this.parent = null;
    }

    public getModuleName(): string {
        return 'webmcpfilemanager';
    }

    /**
     * Test and host escape hatch. Prefer `execute`.
     *
     * @param {string} command Tool name.
     * @param {Object} args Tool arguments.
     * @param {AbortSignal} signal Optional abort signal forwarded to execute.
     * @returns {Promise<WebMcpToolResponse>} Envelope.
     */
    public executeHandler(command: string, args: object, signal?: AbortSignal): Promise<WebMcpToolResponse> {
        return this.execute(command, args, signal);
    }

    /**
     * Test helper used by the confirmation suite.
     *
     * @param {object} payload - Tool payload.
     * @returns {WebMcpToolResponse} Success envelope around the payload.
     */
    public message(payload: object): WebMcpToolResponse {
        return success(payload);
    }

    private safeSelected(): Object[] {
        try {
            return this.parent.getSelectedFiles() || [];
        } catch (e) {
            if (isWebMcpError(e)) { throw e; }
            throw new WebMcpError('ExecutionFailed', 'Failed to retrieve selected files: ' + ((e as Error).message || ''));
        }
    }

    private getCurrentItems(): FileManagerItem[] {
        const fileSystemItems: Object[] = (this.parent.fileSystemData && this.parent.fileSystemData.length)
            ? this.parent.fileSystemData.slice() : (this.parent.itemData || []);
        return Array.isArray(fileSystemItems) ? fileSystemItems.slice() as FileManagerItem[] : [];
    }

    private itemExistsById(idValue: string, items: FileManagerItem[] = this.getCurrentItems()): boolean {
        return items.some((item: FileManagerItem) => String(item.id) === String(idValue) || String(item.name) === String(idValue));
    }

    private itemNameExists(name: string, shouldValidateCurrentFolder: boolean, idToExclude?: string): boolean {
        const normalizedName: string = (name || '').trim().toLowerCase();
        if (!normalizedName) { return false; }
        return this.getCurrentItems().some((item: FileManagerItem) => {
            const itemName: string = item && item.name ? String(item.name).trim().toLowerCase() : '';
            if (shouldValidateCurrentFolder) { return itemName === normalizedName; }
            return itemName === normalizedName && String(item.id) !== String(idToExclude);
        });
    }

    private findItemById(idValue: string): FileManagerItem {
        return this.getCurrentItems().filter((item: FileManagerItem) =>
            String(item.id) === String(idValue) || String(item.name) === String(idValue))[0];
    }

    private async waitForOperation(
        action: string, timeoutMs: number = 2500, targetName?: string, targetIds?: string[]
    ): Promise<WaitForOperationOutcome> {
        const startTime: number = Date.now();
        const token: { cancelled: boolean } = { cancelled: false };
        const onFailure: () => void = (): void => { token.cancelled = true; };
        if (this.parent && !this.parent.isDestroyed) {
            this.parent.on('failure', onFailure);
        }
        const stop: () => void = (): void => {
            if (this.parent && !this.parent.isDestroyed) {
                this.parent.off('failure', onFailure);
            }
        };
        try {
            while (Date.now() - startTime < timeoutMs) {
                if (token.cancelled) {
                    return { success: false, cancelled: true, message: 'The operation was cancelled by the File Manager.' };
                }
                const currentItems: FileManagerItem[] = this.getCurrentItems();
                if (action === 'download') {
                    return this.operationOutcome(true, 'Download request initiated.');
                }
                if (action === 'create' && targetName) {
                    const createdItemName: string = this.parent.createdItem && this.parent.createdItem.name
                        ? String(this.parent.createdItem.name).trim().toLowerCase() : '';
                    if (this.itemNameExists(targetName, true) || createdItemName === targetName.trim().toLowerCase()) {
                        return this.operationOutcome(true, `Folder "${targetName}" exists.`);
                    }
                }
                if (action === 'rename' && targetName) {
                    const renamedItemName: string = this.parent.renamedItem && this.parent.renamedItem.name
                        ? String(this.parent.renamedItem.name).trim().toLowerCase() : '';
                    const renameMatched: boolean = currentItems.some((item: FileManagerItem) =>
                        (item.name ? String(item.name).trim().toLowerCase() : '') === targetName.trim().toLowerCase());
                    if (renameMatched || renamedItemName === targetName.trim().toLowerCase()) {
                        return this.operationOutcome(true, `Item renamed to "${targetName}".`);
                    }
                }
                if (action === 'delete' && targetIds && targetIds.length) {
                    const remaining: string[] = targetIds.filter((idValue: string) => this.itemExistsById(idValue, currentItems));
                    if (remaining.length === 0) {
                        return this.operationOutcome(true, 'Delete operation completed.');
                    }
                }
                await new Promise((resolve: Function) => setTimeout(resolve, 50));
            }
            return this.operationOutcome(false, `The ${action} operation did not complete in time.`);
        } finally {
            stop();
        }
    }

    private operationOutcome(successFlag: boolean, message: string): WaitForOperationOutcome {
        return { success: successFlag, message: message };
    }
}

export { webMcpTools, success, failure };
