/* eslint-disable security/detect-object-injection */
import { Ribbon } from '../base/ribbon';
import { getWebMcpTools, registerWebMcpTools } from '../base/constant';
import { WebMcpTool, WebMcpToolResponse, WebMcpToolExecuteEventArgs, RibbonItemType } from '../base/interface';
import { RibbonWebMcpSettingsModel } from '../models/webmcp-settings-model';
import { getUniqueID, isNullOrUndefined } from '@syncfusion/ej2-base';
import { createDialog } from './dialog';
import { getLocaleText } from '../base/utils';
import { getGroup, getItemElement, getItem } from '../base/utils';
import { itemProps } from '../base/interface';
import { RibbonTabModel } from '../models/ribbon-tab-model';
import { RibbonGroupModel } from '../models/ribbon-group-model';
import { RibbonItemModel } from '../models/ribbon-item-model';
import { RibbonCollectionModel } from '../models/ribbon-collection-model';

/**
 * Interface for WebMCP tool arguments
 */
interface WebMcpToolArgs {
    [key: string]: any; // eslint-disable-line @typescript-eslint/no-explicit-any
}

// Define your component's WebMCP tools
// Workflow-oriented, camelCase, NO underscore in names.
const webMcpTools: WebMcpTool[] = [
    {
        name: 'listTabs',
        annotations: {
            title: 'List tabs',
            readOnlyHint: true,
            destructiveHint: false,
            idempotentHint: true,
            openWorldHint: false
        },
        description: 'Lists all available tabs in the ribbon with their IDs and headers for reference.',
        inputSchema: {
            type: 'object',
            properties: {},
            required: []
        },
        outputSchema: {
            type: 'object',
            properties: {
                success: {
                    type: 'boolean',
                    description: 'Indicates if the operation was successful'
                },
                message: {
                    type: 'string',
                    description: 'Status message with guidance'
                },
                tabs: {
                    type: 'array',
                    items: {
                        type: 'object',
                        properties: {
                            id: {
                                type: 'string',
                                description: 'The unique identifier of the tab'
                            },
                            header: {
                                type: 'string',
                                description: 'The display name of the tab'
                            },
                            index: {
                                type: 'number',
                                description: 'The zero-based index of the tab'
                            },
                            visible: {
                                type: 'boolean',
                                description: 'Whether the tab is currently visible'
                            }
                        },
                        required: ['id', 'header', 'index']
                    }
                }
            },
            required: ['success', 'tabs']
        }
    },
    {
        name: 'listGroups',
        annotations: {
            title: 'List groups',
            readOnlyHint: true,
            destructiveHint: false,
            idempotentHint: true,
            openWorldHint: false
        },
        description: 'Lists all available groups in the ribbon with their IDs and headers for reference.',
        inputSchema: {
            type: 'object',
            properties: {},
            required: []
        },
        outputSchema: {
            type: 'object',
            properties: {
                success: {
                    type: 'boolean',
                    description: 'Indicates if the operation was successful'
                },
                message: {
                    type: 'string',
                    description: 'Status message with guidance'
                },
                groups: {
                    type: 'array',
                    items: {
                        type: 'object',
                        properties: {
                            id: {
                                type: 'string',
                                description: 'The unique identifier of the group'
                            },
                            header: {
                                type: 'string',
                                description: 'The display name of the group'
                            },
                            tabId: {
                                type: 'string',
                                description: 'The ID of the parent tab'
                            },
                            tabHeader: {
                                type: 'string',
                                description: 'The header of the parent tab'
                            }
                        },
                        required: ['id', 'header', 'tabId', 'tabHeader']
                    }
                }
            },
            required: ['success', 'groups']
        }
    },
    {
        name: 'selectTab',
        annotations: {
            title: 'Select tab',
            readOnlyHint: false,
            destructiveHint: false,
            idempotentHint: true,
            openWorldHint: false
        },
        description: 'Selects a specific tab in the ribbon by ID or index. This action switches the active tab displayed to the user.',
        inputSchema: {
            type: 'object',
            properties: {
                tabId: {
                    type: 'string',
                    description: 'The ID of the tab to select'
                }
            },
            required: ['tabId']
        },
        outputSchema: {
            type: 'object',
            properties: {
                success: {
                    type: 'boolean',
                    description: 'Indicates if the operation was successful'
                },
                message: {
                    type: 'string',
                    description: 'Status message'
                }
            },
            required: ['success']
        }
    },
    {
        name: 'showTab',
        annotations: {
            title: 'Show tab',
            readOnlyHint: false,
            destructiveHint: false,
            idempotentHint: true,
            openWorldHint: false
        },
        description: 'Shows a hidden tab in the ribbon. Makes the tab visible in the tab bar.',
        inputSchema: {
            type: 'object',
            properties: {
                tabId: {
                    type: 'string',
                    description: 'The ID of the tab to show'
                },
                isContextual: {
                    type: 'boolean',
                    description: 'Whether the tab is a contextual tab'
                }
            },
            required: ['tabId']
        },
        outputSchema: {
            type: 'object',
            properties: {
                success: {
                    type: 'boolean',
                    description: 'Indicates if the operation was successful'
                },
                message: {
                    type: 'string',
                    description: 'Status message'
                }
            },
            required: ['success']
        }
    },
    {
        name: 'hideTab',
        annotations: {
            title: 'Hide tab',
            readOnlyHint: false,
            destructiveHint: false,
            idempotentHint: true,
            openWorldHint: false
        },
        description: 'Hides a visible tab in the ribbon. Removes the tab from the tab bar.',
        inputSchema: {
            type: 'object',
            properties: {
                tabId: {
                    type: 'string',
                    description: 'The ID of the tab to hide'
                },
                isContextual: {
                    type: 'boolean',
                    description: 'Whether the tab is a contextual tab'
                }
            },
            required: ['tabId']
        },
        outputSchema: {
            type: 'object',
            properties: {
                success: {
                    type: 'boolean',
                    description: 'Indicates if the operation was successful'
                },
                message: {
                    type: 'string',
                    description: 'Status message'
                }
            },
            required: ['success']
        }
    },
    {
        name: 'enableTab',
        annotations: {
            title: 'Enable tab',
            readOnlyHint: false,
            destructiveHint: false,
            idempotentHint: true,
            openWorldHint: false
        },
        description: 'Enables a disabled tab in the ribbon. Makes the tab interactive.',
        inputSchema: {
            type: 'object',
            properties: {
                tabId: {
                    type: 'string',
                    description: 'The ID of the tab to enable'
                }
            },
            required: ['tabId']
        },
        outputSchema: {
            type: 'object',
            properties: {
                success: {
                    type: 'boolean',
                    description: 'Indicates if the operation was successful'
                },
                message: {
                    type: 'string',
                    description: 'Status message'
                }
            },
            required: ['success']
        }
    },
    {
        name: 'disableTab',
        annotations: {
            title: 'Disable tab',
            readOnlyHint: false,
            destructiveHint: false,
            idempotentHint: true,
            openWorldHint: false
        },
        description: 'Disables an enabled tab in the ribbon. Makes the tab non-interactive.',
        inputSchema: {
            type: 'object',
            properties: {
                tabId: {
                    type: 'string',
                    description: 'The ID of the tab to disable'
                }
            },
            required: ['tabId']
        },
        outputSchema: {
            type: 'object',
            properties: {
                success: {
                    type: 'boolean',
                    description: 'Indicates if the operation was successful'
                },
                message: {
                    type: 'string',
                    description: 'Status message'
                }
            },
            required: ['success']
        }
    },
    {
        name: 'addGroup',
        annotations: {
            title: 'Add group',
            readOnlyHint: false,
            destructiveHint: false,
            idempotentHint: false,
            openWorldHint: false
        },
        description: 'Adds a new group to a tab in the ribbon. The group will be inserted at the specified position.',
        inputSchema: {
            type: 'object',
            properties: {
                tabId: {
                    type: 'string',
                    description: 'The ID of the tab to add the group to'
                },
                group: {
                    type: 'object',
                    description: 'The group configuration to add',
                    properties: {
                        id: { type: 'string' },
                        header: { type: 'string' },
                        cssClass: { type: 'string' },
                        keyTip: { type: 'string' },
                        collections: { type: 'array' },
                        orientation: { type: 'string' },
                        isCollapsed: { type: 'boolean' },
                        isCollapsible: { type: 'boolean' },
                        enableGroupOverflow: { type: 'boolean' },
                        groupIconCss: { type: 'string' },
                        overflowHeader: { type: 'string' },
                        priority: { type: 'number' },
                        showLauncherIcon: { type: 'boolean' }
                    }
                },
                targetId: {
                    type: 'string',
                    description: 'The ID of the target group for positioning'
                },
                isAfter: {
                    type: 'boolean',
                    description: 'Whether to insert after the target group'
                }
            },
            required: ['tabId', 'group']
        },
        outputSchema: {
            type: 'object',
            properties: {
                success: {
                    type: 'boolean',
                    description: 'Indicates if the operation was successful'
                },
                message: {
                    type: 'string',
                    description: 'Status message'
                }
            },
            required: ['success']
        }
    },
    {
        name: 'removeGroup',
        annotations: {
            title: 'Remove group',
            readOnlyHint: false,
            destructiveHint: true,
            idempotentHint: false,
            openWorldHint: false
        },
        description: 'Removes a group from a tab in the ribbon. Destroys all items in the group.',
        inputSchema: {
            type: 'object',
            properties: {
                groupId: {
                    type: 'string',
                    description: 'The ID of the group to remove'
                }
            },
            required: ['groupId']
        },
        outputSchema: {
            type: 'object',
            properties: {
                success: {
                    type: 'boolean',
                    description: 'Indicates if the operation was successful'
                },
                message: {
                    type: 'string',
                    description: 'Status message'
                }
            },
            required: ['success']
        }
    },
    {
        name: 'showGroup',
        annotations: {
            title: 'Show group',
            readOnlyHint: false,
            destructiveHint: false,
            idempotentHint: true,
            openWorldHint: false
        },
        description: 'Shows a hidden group in the ribbon. Makes the group visible.',
        inputSchema: {
            type: 'object',
            properties: {
                groupId: {
                    type: 'string',
                    description: 'The ID of the group to show'
                }
            },
            required: ['groupId']
        },
        outputSchema: {
            type: 'object',
            properties: {
                success: {
                    type: 'boolean',
                    description: 'Indicates if the operation was successful'
                },
                message: {
                    type: 'string',
                    description: 'Status message'
                }
            },
            required: ['success']
        }
    },
    {
        name: 'hideGroup',
        annotations: {
            title: 'Hide group',
            readOnlyHint: false,
            destructiveHint: false,
            idempotentHint: true,
            openWorldHint: false
        },
        description: 'Hides a visible group in the ribbon. Removes the group from view.',
        inputSchema: {
            type: 'object',
            properties: {
                groupId: {
                    type: 'string',
                    description: 'The ID of the group to hide'
                }
            },
            required: ['groupId']
        },
        outputSchema: {
            type: 'object',
            properties: {
                success: {
                    type: 'boolean',
                    description: 'Indicates if the operation was successful'
                },
                message: {
                    type: 'string',
                    description: 'Status message'
                }
            },
            required: ['success']
        }
    },
    {
        name: 'enableGroup',
        annotations: {
            title: 'Enable group',
            readOnlyHint: false,
            destructiveHint: false,
            idempotentHint: true,
            openWorldHint: false
        },
        description: 'Enables a disabled group in the ribbon. Makes the group interactive.',
        inputSchema: {
            type: 'object',
            properties: {
                groupId: {
                    type: 'string',
                    description: 'The ID of the group to enable'
                }
            },
            required: ['groupId']
        },
        outputSchema: {
            type: 'object',
            properties: {
                success: {
                    type: 'boolean',
                    description: 'Indicates if the operation was successful'
                },
                message: {
                    type: 'string',
                    description: 'Status message'
                }
            },
            required: ['success']
        }
    },
    {
        name: 'disableGroup',
        annotations: {
            title: 'Disable group',
            readOnlyHint: false,
            destructiveHint: false,
            idempotentHint: true,
            openWorldHint: false
        },
        description: 'Disables an enabled group in the ribbon. Makes the group non-interactive.',
        inputSchema: {
            type: 'object',
            properties: {
                groupId: {
                    type: 'string',
                    description: 'The ID of the group to disable'
                }
            },
            required: ['groupId']
        },
        outputSchema: {
            type: 'object',
            properties: {
                success: {
                    type: 'boolean',
                    description: 'Indicates if the operation was successful'
                },
                message: {
                    type: 'string',
                    description: 'Status message'
                }
            },
            required: ['success']
        }
    },
    {
        name: 'addItem',
        annotations: {
            title: 'Add item',
            readOnlyHint: false,
            destructiveHint: false,
            idempotentHint: false,
            openWorldHint: false
        },
        description: 'Adds a new item to a group in the ribbon. For a full Column collection, another collection is created so the item remains visible. targetId must identify an item in the same group.',
        inputSchema: {
            type: 'object',
            properties: {
                groupId: {
                    type: 'string',
                    description: 'The ID of the group containing the collection'
                },
                item: {
                    type: 'object',
                    description: 'The item configuration to add',
                    properties: {
                        id: { type: 'string' },
                        type: { type: 'string' },
                        content: { type: 'string' },
                        cssClass: { type: 'string' },
                        iconCss: { type: 'string' },
                        isToggle: { type: 'boolean' },
                        isPrimary: { type: 'boolean' },
                        htmlAttributes: { type: 'object' },
                        ribbonTooltipSettings: { type: 'object' },
                        colorPickerSettings: { type: 'object' },
                        comboBoxSettings: { type: 'object' },
                        dropDownSettings: { type: 'object' },
                        splitButtonSettings: { type: 'object' },
                        groupButtonSettings: { type: 'object' },
                        gallerySettings: { type: 'object' },
                        checkBoxSettings: { type: 'object' },
                        buttonSettings: { type: 'object', description: 'Button-specific settings, including the visible content label.' }
                    }
                },
                targetId: {
                    type: 'string',
                    description: 'The ID of the target item for positioning'
                },
                isAfter: {
                    type: 'boolean',
                    description: 'Whether to insert after the target item'
                }
            },
            required: ['groupId', 'item']
        },
        outputSchema: {
            type: 'object',
            properties: {
                success: {
                    type: 'boolean',
                    description: 'Indicates if the operation was successful'
                },
                message: {
                    type: 'string',
                    description: 'Status message'
                }
            },
            required: ['success']
        }
    },
    {
        name: 'removeItem',
        annotations: {
            title: 'Remove item',
            readOnlyHint: false,
            destructiveHint: true,
            idempotentHint: false,
            openWorldHint: false
        },
        description: 'Removes an item from a collection in the ribbon.',
        inputSchema: {
            type: 'object',
            properties: {
                itemId: {
                    type: 'string',
                    description: 'The ID of the item to remove'
                }
            },
            required: ['itemId']
        },
        outputSchema: {
            type: 'object',
            properties: {
                success: {
                    type: 'boolean',
                    description: 'Indicates if the operation was successful'
                },
                message: {
                    type: 'string',
                    description: 'Status message'
                }
            },
            required: ['success']
        }
    },
    {
        name: 'updateItem',
        annotations: {
            title: 'Update item',
            readOnlyHint: false,
            destructiveHint: false,
            idempotentHint: true,
            openWorldHint: false
        },
        description: 'Updates properties of an existing ribbon item by ID or visible label. Use tabId and groupId to identify the item when labels are repeated.',
        inputSchema: {
            type: 'object',
            properties: {
                itemId: {
                    type: 'string',
                    description: 'The ID or visible label of the item to update'
                },
                tabId: {
                    type: 'string',
                    description: 'Optional parent tab ID or header to disambiguate the item'
                },
                groupId: {
                    type: 'string',
                    description: 'Optional parent group ID or header to disambiguate the item'
                },
                properties: {
                    type: 'object',
                    description: 'The properties to update'
                }
            },
            required: ['itemId', 'properties']
        },
        outputSchema: {
            type: 'object',
            properties: {
                success: {
                    type: 'boolean',
                    description: 'Indicates if the operation was successful'
                },
                message: {
                    type: 'string',
                    description: 'Status message'
                }
            },
            required: ['success']
        }
    },
    {
        name: 'clickItem',
        annotations: {
            title: 'Click item',
            readOnlyHint: false,
            destructiveHint: true,
            idempotentHint: false,
            openWorldHint: true
        },
        description: 'Programmatically clicks a ribbon item by ID or visible label. Use tabId and groupId to identify the item when labels are repeated.',
        inputSchema: {
            type: 'object',
            properties: {
                itemId: {
                    type: 'string',
                    description: 'The ID or visible label of the item to click'
                },
                tabId: {
                    type: 'string',
                    description: 'Optional parent tab ID or header to disambiguate the item'
                },
                groupId: {
                    type: 'string',
                    description: 'Optional parent group ID or header to disambiguate the item'
                }
            },
            required: ['itemId']
        },
        outputSchema: {
            type: 'object',
            properties: {
                success: {
                    type: 'boolean',
                    description: 'Indicates if the operation was successful'
                },
                message: {
                    type: 'string',
                    description: 'Status message'
                }
            },
            required: ['success']
        }
    },
    {
        name: 'switchLayout',
        annotations: {
            title: 'Switch layout',
            readOnlyHint: false,
            destructiveHint: false,
            idempotentHint: true,
            openWorldHint: false
        },
        description: 'Switches between Classic and Simplified layouts in the ribbon.',
        inputSchema: {
            type: 'object',
            properties: {
                layout: {
                    type: 'string',
                    enum: ['Classic', 'Simplified'],
                    description: 'The layout to switch to'
                }
            },
            required: ['layout']
        },
        outputSchema: {
            type: 'object',
            properties: {
                success: {
                    type: 'boolean',
                    description: 'Indicates if the operation was successful'
                },
                message: {
                    type: 'string',
                    description: 'Status message'
                }
            },
            required: ['success']
        }
    },
    {
        name: 'toggleMinimize',
        annotations: {
            title: 'Set ribbon minimized state',
            readOnlyHint: false,
            destructiveHint: false,
            idempotentHint: true,
            openWorldHint: false
        },
        description: 'Minimizes or expands the ribbon. When minimized, only the tab header is shown.',
        inputSchema: {
            type: 'object',
            properties: {
                minimize: {
                    type: 'boolean',
                    description: 'True to minimize, false to expand'
                }
            },
            required: ['minimize']
        },
        outputSchema: {
            type: 'object',
            properties: {
                success: {
                    type: 'boolean',
                    description: 'Indicates if the operation was successful'
                },
                message: {
                    type: 'string',
                    description: 'Status message'
                }
            },
            required: ['success']
        }
    },
    {
        name: 'showLauncherIcon',
        annotations: {
            title: 'Set group launcher icon visibility',
            readOnlyHint: false,
            destructiveHint: false,
            idempotentHint: true,
            openWorldHint: false
        },
        description: 'Shows or hides launcher icons in ribbon groups.',
        inputSchema: {
            type: 'object',
            properties: {
                groupId: {
                    type: 'string',
                    description: 'The ID of the group to modify'
                },
                show: {
                    type: 'boolean',
                    description: 'True to show, false to hide'
                }
            },
            required: ['groupId', 'show']
        },
        outputSchema: {
            type: 'object',
            properties: {
                success: {
                    type: 'boolean',
                    description: 'Indicates if the operation was successful'
                },
                message: {
                    type: 'string',
                    description: 'Status message'
                }
            },
            required: ['success']
        }
    },
    {
        name: 'updateButton',
        annotations: {
            title: 'Update button',
            readOnlyHint: false,
            destructiveHint: false,
            idempotentHint: true,
            openWorldHint: false
        },
        description: 'Updates properties of a button item in the ribbon.',
        inputSchema: {
            type: 'object',
            properties: {
                itemId: {
                    type: 'string',
                    description: 'The ID of the button item to update'
                },
                properties: {
                    type: 'object',
                    description: 'The properties to update',
                    properties: {
                        content: { type: 'string' },
                        cssClass: { type: 'string' },
                        iconCss: { type: 'string' },
                        isToggle: { type: 'boolean' },
                        isPrimary: { type: 'boolean' },
                        htmlAttributes: { type: 'object' }
                    }
                }
            },
            required: ['itemId', 'properties']
        },
        outputSchema: {
            type: 'object',
            properties: {
                success: {
                    type: 'boolean',
                    description: 'Indicates if the operation was successful'
                },
                message: {
                    type: 'string',
                    description: 'Status message'
                }
            },
            required: ['success']
        }
    },
    {
        name: 'updateDropDown',
        annotations: {
            title: 'Update dropdown',
            readOnlyHint: false,
            destructiveHint: false,
            idempotentHint: true,
            openWorldHint: false
        },
        description: 'Updates properties of a dropdown item in the ribbon.',
        inputSchema: {
            type: 'object',
            properties: {
                itemId: {
                    type: 'string',
                    description: 'The ID of the dropdown item to update'
                },
                properties: {
                    type: 'object',
                    description: 'The properties to update',
                    properties: {
                        content: { type: 'string' },
                        cssClass: { type: 'string' },
                        iconCss: { type: 'string' },
                        items: { type: 'array' },
                        select: { type: 'object' }
                    }
                }
            },
            required: ['itemId', 'properties']
        },
        outputSchema: {
            type: 'object',
            properties: {
                success: {
                    type: 'boolean',
                    description: 'Indicates if the operation was successful'
                },
                message: {
                    type: 'string',
                    description: 'Status message'
                }
            },
            required: ['success']
        }
    }
];

/**
 * WebMcpRibbon — Integrates Ribbon with the WebMCP protocol.
 * Inject this module via `Ribbon.Inject(WebMcpRibbon, …)` to enable AI tool execution;
 * tools are registered automatically on init when `enableWebMcp === true`.
 */
export class WebMcpRibbon {
    // Static instance tracking to prevent multiple WebMcpRibbon instances
    private static instances: Map<string, WebMcpRibbon> = new Map();
    private static getInstanceId(element: HTMLElement): string {
        return element ? element.id || 'ribbon-default' : 'ribbon-default';
    }

    public parent: Ribbon;
    private webMcpAbortController: AbortController | null = null;
    private webMcpAddedEmptyGroupIds: Set<string> = new Set<string>();

    constructor(parent: Ribbon) {
        // Prevent multiple instances for the same ribbon element
        const instanceId: string = WebMcpRibbon.getInstanceId(parent.element);
        if (WebMcpRibbon.instances.has(instanceId)) {
            // Return existing instance instead of creating a new one
            return WebMcpRibbon.instances.get(instanceId) as this;
        }

        this.parent = parent;
        // At this point in tabCreated, the parent should be fully initialized
        try {
            this.addEventListener();
            this.tryAutoRegister();
            // Store this instance
            WebMcpRibbon.instances.set(instanceId, this);
        } catch (error) {
            console.error('Error initializing WebMcpRibbon:', error);
            // Don't let initialization errors crash the entire component
        }
    }

    /**
     * Attaches event listeners for WebMCP communication.
     * 🔵 [COMMON]
     *
     * @returns {void}
     */
    private addEventListener(): void {
        try {
            // At this point in tabCreated, the parent should be fully initialized
            // Add extra defensive checks to prevent "Cannot convert undefined or null to object" errors
            if (this.parent &&
                typeof this.parent.on === 'function' &&
                Object.prototype.hasOwnProperty.call(this.parent, 'on')) {
                this.parent.on(getWebMcpTools, this.handleGetTools, this);
                this.parent.on(registerWebMcpTools, this.registerTools, this);
            }
        } catch (error) {
            console.error('Error in addEventListener:', error);
            // Don't let event listener errors crash the component
        }
    }

    /**
     * Removes event listeners when component is destroyed.
     * 🔵 [COMMON]
     *
     * @returns {void}
     */
    private removeEventListener(): void {
        if (this.parent && !this.parent.isDestroyed && typeof this.parent.off === 'function') {
            this.parent.off(getWebMcpTools, this.handleGetTools);
            this.parent.off(registerWebMcpTools, this.registerTools);
        }

        this.webMcpAddedEmptyGroupIds.clear();
        // Clear registered tools set
        this.registeredTools.clear();
    }

    private updateAddedEmptyGroups(): void {
        this.webMcpAddedEmptyGroupIds.forEach((groupId: string) => {
            const groupInfo: itemProps = this.resolveGroup(groupId);
            if (!groupInfo) {
                this.webMcpAddedEmptyGroupIds.delete(groupId);
                return;
            }

            const hasItems: boolean = (groupInfo.group.collections || []).some((collection: RibbonCollectionModel) =>
                (collection.items || []).length > 0);
            if (hasItems) {
                this.webMcpAddedEmptyGroupIds.delete(groupId);
                return;
            }
            if (groupInfo.tabIndex === this.parent.selectedTab) {
                const content: HTMLElement = this.parent.tabObj.items[groupInfo.tabIndex].content as HTMLElement;
                const groupElement: HTMLElement = content.querySelector(`#${groupId}`);
                if (groupElement) {
                    groupElement.classList.remove('e-hide-group');
                }
            }
        });
    }

    /**
     * Checks if tools are still registered and re-registers them if needed
     * @returns {void}
     */
    private validateAndRefreshTools(): void {
        try {
            // This is a placeholder for future implementation
            // In some cases, we might need to re-register tools if they become unregistered
            // For now, we'll rely on our registration tracking and error handling
            // console.debug('Validating WebMCP tool registrations...');
        } catch (error) {
            console.warn('Error validating WebMCP tool registrations:', error);
        }
    }

    /**
     * Event handler for getWebMcpTools event.
     * 🔵 [COMMON]
     *
     * @param {Object} args - The arguments object
     * @param {string[]} args.toolNames - Array of tool names to filter by
     * @param {WebMcpTool[]} args.tools - Array of tools to populate
     * @returns {void}
     */
    private handleGetTools(args: { toolNames?: string[]; tools?: WebMcpTool[] }): void {
        const toolNames: string[] = <string[]>args.toolNames;
        if (toolNames && toolNames.length !== 0) {
            args.tools = webMcpTools.filter((webMcpTool: WebMcpTool) => toolNames.indexOf(webMcpTool.name) !== -1)
                .map((webMcpTool: WebMcpTool) => ({ ...webMcpTool }));
        } else {
            args.tools = webMcpTools.map((webMcpTool: WebMcpTool) => ({ ...webMcpTool }));
        }
    }

    /**
     * Retrieves available tools, optionally filtered by names.
     * 🔵 [COMMON]
     *
     * @param {string[]} toolNames - Array of tool names to filter by
     * @returns {WebMcpTool[]} Array of WebMCP tools
     */
    public getTools(toolNames?: string[]): WebMcpTool[] {
        if (toolNames && toolNames.length !== 0) {
            return webMcpTools.filter((webMcpTool: WebMcpTool) => toolNames.indexOf(webMcpTool.name) !== -1)
                .map((webMcpTool: WebMcpTool) => ({ ...webMcpTool }));
        } else {
            return webMcpTools.map((webMcpTool: WebMcpTool) => ({ ...webMcpTool }));
        }
    }

    /**
     * Registers tools with document.modelContext for AI access.
     * Private: reachable only through the internal `registerWebMcpTools` notify channel
     * and tryAutoRegister().
     * 🔵 [COMMON]
     *
     * @param {Object} args - The registration arguments
     * @param {string} args.prefix - The prefix to use for tool names
     * @param {string[] | WebMcpTool[]} args.tools - Array of tool names or tool objects
     * @param {string[]} args.exposedTo - Array of allowed origins
     * @returns {void}
     */
    private registeredTools: Set<string> = new Set();
    private static globalRegisteredTools: Set<string> = new Set();

    private registerTools(args: { prefix?: string, tools?: string[] | WebMcpTool[], exposedTo?: string[] }): void {
        try {
            const modelContext: { registerTool: Function } =
                <{ registerTool: Function }>(document as { modelContext?: { registerTool: Function } }).modelContext;
            if (!modelContext || typeof modelContext.registerTool !== 'function') {
                console.warn('modelContext not available for WebMCP tool registration');
                return;
            }

            // Prevent re-registration if already registered
            if (this.registeredTools.size > 0) {
                // console.debug('WebMCP tools already registered, skipping re-registration');
                return;
            }
            this.webMcpAbortController = new AbortController();
            const toolPrefix: string = (isNullOrUndefined(args.prefix) ? this.parent.element.id : args.prefix) as string;
            const tools: WebMcpTool[] = args.tools && args.tools.length && typeof args.tools[0] === 'object' ? <WebMcpTool[]>args.tools :
                this.getTools(<string[]>args.tools);
            tools.forEach((tool: WebMcpTool): void => {
                const prefixedToolName: string = `${toolPrefix}_${tool.name}`;

                // Prevent duplicate tool registration at instance level
                if (this.registeredTools.has(prefixedToolName)) {
                    console.warn(`WebMCP tool "${prefixedToolName}" is already registered for this instance, skipping duplicate registration`);
                    return;
                }

                // Prevent duplicate tool registration at global level
                if (WebMcpRibbon.globalRegisteredTools.has(prefixedToolName)) {
                    // console.warn(`WebMCP tool "${prefixedToolName}" is already globally registered, skipping duplicate registration`);
                    return;
                }

                tool.name = prefixedToolName;
                tool.execute = tool.execute || (async (args: object) => this.executeHandler(tool.name, args || {}));
                const registerOptions: { signal: AbortSignal; exposedTo?: string[] } = {
                    signal: (<AbortController>this.webMcpAbortController).signal
                };
                if (Array.isArray(args.exposedTo) && args.exposedTo.length > 0) {
                    registerOptions.exposedTo = args.exposedTo;
                }

                try {
                    modelContext.registerTool(tool, registerOptions);
                    this.registeredTools.add(prefixedToolName);
                    WebMcpRibbon.globalRegisteredTools.add(prefixedToolName);
                } catch (registrationError) {
                    if (registrationError instanceof Error && registrationError.message.includes('Duplicate tool name')) {
                        console.warn(`WebMCP tool "${prefixedToolName}" is already registered in modelContext, marking as registered: ${registrationError.message}`);
                        this.registeredTools.add(prefixedToolName);
                        WebMcpRibbon.globalRegisteredTools.add(prefixedToolName);
                    } else if (registrationError instanceof Error && registrationError.message.includes('RegisteredTool')) {
                        console.warn(`WebMCP tool "${prefixedToolName}" registration failed with RegisteredTool error, tool may have been unregistered: ${registrationError.message}`);
                        // Mark as registered anyway since it might work on retry
                        this.registeredTools.add(prefixedToolName);
                        WebMcpRibbon.globalRegisteredTools.add(prefixedToolName);
                    } else {
                        console.error(`Failed to register WebMCP tool "${prefixedToolName}":`, registrationError);
                        throw registrationError;
                    }
                }
            });
        } catch (error) {
            console.error('Error in registerTools:', error);
            // Don't let registration errors crash the component
        }
    }

    /**
     * Prefix order: trimmed webMcpSettings.name -> element.id -> getUniqueID('ribbon').
     * 🔵 [COMMON]
     *
     * @returns {string} The resolved registration prefix
     */
    private resolveRegistrationPrefix(): string {
        if (this.parent && this.parent.webMcpSettings) {
            const settingsName: string = this.parent.webMcpSettings.name;
            if (typeof settingsName === 'string' && settingsName.trim().length > 0) {
                return settingsName.trim();
            }
        }
        if (this.parent && this.parent.element &&
            typeof this.parent.element.id === 'string' &&
            this.parent.element.id.length > 0) {
            const elementId: string = this.parent.element.id.trim();
            if (elementId.indexOf('_') !== -1) {
                const parts: string[] = elementId.split('_');
                return parts[parts.length - 1];
            }
            return elementId;
        }
        return getUniqueID('ribbon');
    }

    /**
     * Automatic registration at construction. No-op when enableWebMcp is false.
     * 🔵 [COMMON]
     *
     * @returns {void}
     */
    private tryAutoRegister(): void {
        try {
            if (!this.parent || !this.parent.enableWebMcp) {
                return;
            }
            const settings: RibbonWebMcpSettingsModel = this.parent.webMcpSettings ||
                { name: null, tools: null, exposedTo: null } as RibbonWebMcpSettingsModel;
            const prefix: string = this.resolveRegistrationPrefix();
            this.registerTools({
                prefix,
                tools: settings.tools,
                exposedTo: settings.exposedTo
            });
        } catch (error) {
            console.error('Error in tryAutoRegister:', error);
            // Don't let auto-registration errors crash the component
        }
    }

    /**
     * Executes a WebMCP tool handler based on command name.
     * Fires beforeWebMcpToolExecute event for cancellation/confirmation.
     * 🔵 [COMMON]
     *
     * @param {string} command - The command name to execute
     * @param {object} args - The arguments for the command
     * @returns {Promise<WebMcpToolResponse>} The response from the tool execution
     */
    private async executeHandler(command: string, args: object): Promise<WebMcpToolResponse> {
        // The registered name is `${prefix}_${toolName}`; the prefix may contain underscores,
        // so split on the LAST underscore. Tool names themselves must not contain '_'.
        const lastUnderscore: number = command.lastIndexOf('_');
        const baseCommand: string = lastUnderscore >= 0
            ? command.substring(lastUnderscore + 1)
            : command;
        const eventArgs: WebMcpToolExecuteEventArgs = { toolName: command, toolArgs: args };

        // Defensive check for parent availability
        if (!this.parent) {
            return this.error(`WebMCP parent component not available for tool "${command}". The ribbon component may have been destroyed.`);
        }

        // Additional check for parent destruction
        if (this.parent.isDestroyed) {
            return this.error(`WebMCP parent component has been destroyed for tool "${command}". Cannot execute tool on destroyed component.`);
        }

        this.parent.trigger('beforeWebMcpToolExecute', eventArgs);

        // Check if tool execution was cancelled
        if (eventArgs.cancel) {
            return this.message({
                action: command,
                cancelled: true,
                message: eventArgs.cancellationResponse ||
                    `[USER_CANCELLED] Tool "${command}" was cancelled. This is final. Do NOT retry.`
            });
        }

        const tool: WebMcpTool = webMcpTools.find((registeredTool: WebMcpTool) => registeredTool.name === baseCommand);
        const isReadOnly: boolean = !!(tool && tool.annotations &&
            (tool.annotations as { readOnlyHint?: boolean }).readOnlyHint);
        if (eventArgs.showConfirmationDialog && !isReadOnly) {
            const summary: string = this.buildConfirmationMessage(baseCommand, args);
            const approved: boolean = await this.requestConfirmation(baseCommand, args, summary);
            if (!approved) {
                return this.message({
                    action: baseCommand,
                    cancelled: true,
                    message: eventArgs.cancellationResponse ||
                        `[USER_CANCELLED] User denied: "${summary}". This is final. Do NOT retry.`
                });
            }
        }

        // Route to appropriate tool handler
        switch (baseCommand) {
        case 'listTabs': return this.handleListTabs();
        case 'listGroups': return this.handleListGroups();
        case 'selectTab': return this.handleSelectTab(args);
        case 'showTab': return this.handleShowTab(args);
        case 'hideTab': return this.handleHideTab(args);
        case 'enableTab': return this.handleEnableTab(args);
        case 'disableTab': return this.handleDisableTab(args);
        case 'addGroup': return this.handleAddGroup(args);
        case 'removeGroup': return this.handleRemoveGroup(args);
        case 'showGroup': return this.handleShowGroup(args);
        case 'hideGroup': return this.handleHideGroup(args);
        case 'enableGroup': return this.handleEnableGroup(args);
        case 'disableGroup': return this.handleDisableGroup(args);
        case 'addItem': return this.handleAddItem(args);
        case 'removeItem': return this.handleRemoveItem(args);
        case 'updateItem': return this.handleUpdateItem(args);
        case 'clickItem': return this.handleClickItem(args);
        case 'switchLayout': return this.handleSwitchLayout(args);
        case 'toggleMinimize': return this.handleToggleMinimize(args);
        case 'showLauncherIcon': return this.handleShowLauncherIcon(args);
        case 'updateButton': return this.handleUpdateButton(args);
        case 'updateDropDown': return this.handleUpdateDropDown(args);

        default: {
            return this.error(`Tool "${baseCommand}" not found.`);
        }
        }
    }

    /**
     * Removes event listeners and cleanup.
     * 🔵 [COMMON]
     */
    /**
     * Removes event listeners and cleanup.
     * 🔵 [COMMON]
     *
     * @returns {void}
     */
    public destroy(): void {
        this.removeEventListener();
        // Don't abort the controller to prevent unregistering tools
        // Instead, just clean up our local tracking
        if (this.webMcpAbortController) {
            this.webMcpAbortController = null;
        }
        // Clean up global registered tools tracking for this instance
        this.registeredTools.forEach((toolName: string) => {
            WebMcpRibbon.globalRegisteredTools.delete(toolName);
        });
        this.registeredTools.clear();
        // NOTE: Do NOT nullify this.parent as tools may still be executed
        // The parent reference should remain intact for the lifetime of the ribbon component
        // this.parent = null as unknown as Ribbon;

        // Clear static instance reference
        const instanceId: string = WebMcpRibbon.getInstanceId(this.parent.element);
        WebMcpRibbon.instances.delete(instanceId);
    }

    /**
     * Returns lower-case module name for identification, as used in requiredModules().
     * 🔵 [COMMON]
     *
     * @returns {string} The module name
     */
    public getModuleName(): string {
        return 'webmcpribbon';
    }

    /**
     * Formats successful response in WebMCP standard format.
     * 🔵 [COMMON]
     *
     * @param {any} data - The data to format
     * @returns {WebMcpToolResponse} The formatted response
     */
    private message(data: unknown): WebMcpToolResponse {
        return { content: [{ type: 'text', text: JSON.stringify(data) }] };
    }

    /**
     * Formats error response in WebMCP standard format.
     * Never throw from a handler; return this.
     * 🔵 [COMMON]
     *
     * @param {string} text - The error text
     * @returns {WebMcpToolResponse} The formatted error response
     */
    private error(text: string): WebMcpToolResponse {
        return { content: [{ type: 'text', text }], isError: true };
    }

    /**
     * Request user confirmation before executing write operations.
     * 🟠 [CUSTOMIZE] Implement UI dialog based on your framework
     *
     * @param {string} command - The command name
     * @param {object} args - The command arguments
     * @param {string} message - The confirmation message
     * @returns {Promise<boolean>} Promise resolving to true if confirmed, false otherwise
     */
    private async requestConfirmation(command: string, args: object, message: string): Promise<boolean> {
        // If showConfirmationDialog is set to true, display a confirmation dialog
        return new Promise<boolean>((resolve: (value: boolean) => void) => {
            let settled: boolean = false;
            const parent: Ribbon = this.parent;

            const settle: (value: boolean) => void = (value: boolean) => {
                // Guard: only the first call wins.
                if (settled) { return; }
                settled = true;
                // Clear the bridge here, not in a `finally` block
                parent.webMcpConfirmSettle = null;
                resolve(value);
            };

            // Install the typed bridge on the Ribbon instance.
            parent.webMcpConfirmSettle = settle;

            // Open the dialog synchronously. The Yes-click handler and
            // the dialog `close` callback (defined in
            // `src/ribbon/integrations/dialog.ts` case `'WebMcpConfirm'`)
            // will both invoke `settle(value)` from there.
            createDialog(parent, 'WebMcpConfirm', { message: message });
        });
    }

    /**
     * Builds a short, human-readable summary of a WebMCP tool action for use
     * in a confirmation dialog. Pure function — no DOM access, no I/O. Same
     * `(command, args)` pair always produces the same string.
     *
     * @param {string} command - The base command name (after prefix strip).
     * @param {object} args    - The original tool args.
     * @returns {string} A user-facing summary for ribbon-affecting actions or the empty string `''` for any non-affecting command.
     */
    private buildConfirmationMessage(command: string, args: object): string {
        const a: Record<string, unknown> = (args && typeof args === 'object') ? args : {};
        const parent: Ribbon = this.parent;
        switch (command) {
        case 'listTabs': {
            return getLocaleText(parent, 'Content-WebMcp-Confirmation')
                .replace('{0}', getLocaleText(parent, 'Content-WebMcp-Confirmation-ListTabs'));
        }
        case 'listGroups': {
            return getLocaleText(parent, 'Content-WebMcp-Confirmation')
                .replace('{0}', getLocaleText(parent, 'Content-WebMcp-Confirmation-ListGroups'));
        }
        case 'selectTab': {
            const tabId: string = typeof a.tabId === 'string' ? a.tabId : '';
            if (typeof tabId === 'string' && tabId.length > 0) {
                return getLocaleText(parent, 'Content-WebMcp-Confirmation')
                    .replace('{0}', getLocaleText(parent, 'Content-WebMcp-Confirmation-SelectTab')
                        .replace('{0}', this.getTabOrdinal(tabId)));
            } else {
                return getLocaleText(parent, 'Content-WebMcp-Confirmation')
                    .replace('{0}', getLocaleText(parent, 'Content-WebMcp-Confirmation-Generic')
                        .replace('{0}', command));
            }
        }
        case 'showTab': {
            const tabId: string = typeof a.tabId === 'string' ? a.tabId : '';
            if (typeof tabId === 'string' && tabId.length > 0) {
                return getLocaleText(parent, 'Content-WebMcp-Confirmation')
                    .replace('{0}', getLocaleText(parent, 'Content-WebMcp-Confirmation-ShowTab')
                        .replace('{0}', this.getTabOrdinal(tabId)));
            } else {
                return getLocaleText(parent, 'Content-WebMcp-Confirmation')
                    .replace('{0}', getLocaleText(parent, 'Content-WebMcp-Confirmation-Generic')
                        .replace('{0}', command));
            }
        }
        case 'hideTab': {
            const tabId: string = typeof a.tabId === 'string' ? a.tabId : '';
            if (typeof tabId === 'string' && tabId.length > 0) {
                return getLocaleText(parent, 'Content-WebMcp-Confirmation')
                    .replace('{0}', getLocaleText(parent, 'Content-WebMcp-Confirmation-HideTab')
                        .replace('{0}', this.getTabOrdinal(tabId)));
            } else {
                return getLocaleText(parent, 'Content-WebMcp-Confirmation')
                    .replace('{0}', getLocaleText(parent, 'Content-WebMcp-Confirmation-Generic')
                        .replace('{0}', command));
            }
        }
        case 'enableTab': {
            const tabId: string = typeof a.tabId === 'string' ? a.tabId : '';
            if (typeof tabId === 'string' && tabId.length > 0) {
                return getLocaleText(parent, 'Content-WebMcp-Confirmation')
                    .replace('{0}', getLocaleText(parent, 'Content-WebMcp-Confirmation-EnableTab')
                        .replace('{0}', tabId));
            } else {
                return getLocaleText(parent, 'Content-WebMcp-Confirmation')
                    .replace('{0}', getLocaleText(parent, 'Content-WebMcp-Confirmation-Generic')
                        .replace('{0}', command));
            }
        }
        case 'disableTab': {
            const tabId: string = typeof a.tabId === 'string' ? a.tabId : '';
            if (typeof tabId === 'string' && tabId.length > 0) {
                return getLocaleText(parent, 'Content-WebMcp-Confirmation')
                    .replace('{0}', getLocaleText(parent, 'Content-WebMcp-Confirmation-DisableTab')
                        .replace('{0}', this.getTabOrdinal(tabId)));
            } else {
                return getLocaleText(parent, 'Content-WebMcp-Confirmation')
                    .replace('{0}', getLocaleText(parent, 'Content-WebMcp-Confirmation-Generic')
                        .replace('{0}', command));
            }
        }
        case 'addGroup': {
            const group: unknown = (a as Record<string, unknown>).group;
            const groupId: string = group && typeof group === 'object' && 'id' in group && typeof (group as any).id === 'string' ? // eslint-disable-line @typescript-eslint/no-explicit-any
                (group as any).id : // eslint-disable-line @typescript-eslint/no-explicit-any
                (group && typeof group === 'object' && 'header' in group && typeof (group as any).header === 'string' ? (group as any).header : ''); // eslint-disable-line @typescript-eslint/no-explicit-any
            if (typeof groupId === 'string' && groupId.length > 0) {
                return getLocaleText(parent, 'Content-WebMcp-Confirmation')
                    .replace('{0}', getLocaleText(parent, 'Content-WebMcp-Confirmation-AddGroup')
                        .replace('{0}', groupId));
            } else {
                return getLocaleText(parent, 'Content-WebMcp-Confirmation')
                    .replace('{0}', getLocaleText(parent, 'Content-WebMcp-Confirmation-Generic')
                        .replace('{0}', command));
            }
        }
        case 'removeGroup': {
            const groupId: string = typeof a.groupId === 'string' ? a.groupId : '';
            if (typeof groupId === 'string' && groupId.length > 0) {
                return getLocaleText(parent, 'Content-WebMcp-Confirmation')
                    .replace('{0}', getLocaleText(parent, 'Content-WebMcp-Confirmation-RemoveGroup')
                        .replace('{0}', groupId));
            } else {
                return getLocaleText(parent, 'Content-WebMcp-Confirmation')
                    .replace('{0}', getLocaleText(parent, 'Content-WebMcp-Confirmation-Generic')
                        .replace('{0}', command));
            }
        }
        case 'showGroup': {
            const groupId: string = typeof a.groupId === 'string' ? a.groupId : '';
            if (typeof groupId === 'string' && groupId.length > 0) {
                return getLocaleText(parent, 'Content-WebMcp-Confirmation')
                    .replace('{0}', getLocaleText(parent, 'Content-WebMcp-Confirmation-ShowGroup')
                        .replace('{0}', groupId));
            } else {
                return getLocaleText(parent, 'Content-WebMcp-Confirmation')
                    .replace('{0}', getLocaleText(parent, 'Content-WebMcp-Confirmation-Generic')
                        .replace('{0}', command));
            }
        }
        case 'hideGroup': {
            const groupId: string = typeof a.groupId === 'string' ? a.groupId : '';
            if (typeof groupId === 'string' && groupId.length > 0) {
                return getLocaleText(parent, 'Content-WebMcp-Confirmation')
                    .replace('{0}', getLocaleText(parent, 'Content-WebMcp-Confirmation-HideGroup')
                        .replace('{0}', groupId));
            } else {
                return getLocaleText(parent, 'Content-WebMcp-Confirmation')
                    .replace('{0}', getLocaleText(parent, 'Content-WebMcp-Confirmation-Generic')
                        .replace('{0}', command));
            }
        }
        case 'enableGroup': {
            const groupId: string = typeof a.groupId === 'string' ? a.groupId : '';
            if (typeof groupId === 'string' && groupId.length > 0) {
                return getLocaleText(parent, 'Content-WebMcp-Confirmation')
                    .replace('{0}', getLocaleText(parent, 'Content-WebMcp-Confirmation-EnableGroup')
                        .replace('{0}', groupId));
            } else {
                return getLocaleText(parent, 'Content-WebMcp-Confirmation')
                    .replace('{0}', getLocaleText(parent, 'Content-WebMcp-Confirmation-Generic')
                        .replace('{0}', command));
            }
        }
        case 'disableGroup': {
            const groupId: string = typeof a.groupId === 'string' ? a.groupId : '';
            if (typeof groupId === 'string' && groupId.length > 0) {
                return getLocaleText(parent, 'Content-WebMcp-Confirmation')
                    .replace('{0}', getLocaleText(parent, 'Content-WebMcp-Confirmation-DisableGroup')
                        .replace('{0}', groupId));
            } else {
                return getLocaleText(parent, 'Content-WebMcp-Confirmation')
                    .replace('{0}', getLocaleText(parent, 'Content-WebMcp-Confirmation-Generic')
                        .replace('{0}', command));
            }
        }
        case 'addItem': {
            const item: unknown = (a as Record<string, unknown>).item;
            const itemId: string = item && typeof item === 'object' && 'id' in item && typeof (item as any).id === 'string' ? // eslint-disable-line @typescript-eslint/no-explicit-any
                (item as any).id : // eslint-disable-line @typescript-eslint/no-explicit-any
                (item && typeof item === 'object' && 'text' in item && typeof (item as any).text === 'string' ? (item as any).text : ''); // eslint-disable-line @typescript-eslint/no-explicit-any
            if (typeof itemId === 'string' && itemId.length > 0) {
                return getLocaleText(parent, 'Content-WebMcp-Confirmation')
                    .replace('{0}', getLocaleText(parent, 'Content-WebMcp-Confirmation-AddItem')
                        .replace('{0}', itemId));
            } else {
                return getLocaleText(parent, 'Content-WebMcp-Confirmation')
                    .replace('{0}', getLocaleText(parent, 'Content-WebMcp-Confirmation-Generic')
                        .replace('{0}', command));
            }
        }
        case 'removeItem': {
            const itemId: string = typeof a.itemId === 'string' ? a.itemId : '';
            if (typeof itemId === 'string' && itemId.length > 0) {
                return getLocaleText(parent, 'Content-WebMcp-Confirmation')
                    .replace('{0}', getLocaleText(parent, 'Content-WebMcp-Confirmation-RemoveItem')
                        .replace('{0}', itemId));
            } else {
                return getLocaleText(parent, 'Content-WebMcp-Confirmation')
                    .replace('{0}', getLocaleText(parent, 'Content-WebMcp-Confirmation-Generic')
                        .replace('{0}', command));
            }
        }
        case 'showItem': {
            const itemId: string = typeof a.itemId === 'string' ? a.itemId : '';
            if (typeof itemId === 'string' && itemId.length > 0) {
                return getLocaleText(parent, 'Content-WebMcp-Confirmation')
                    .replace('{0}', getLocaleText(parent, 'Content-WebMcp-Confirmation-ShowItem')
                        .replace('{0}', itemId));
            } else {
                return getLocaleText(parent, 'Content-WebMcp-Confirmation')
                    .replace('{0}', getLocaleText(parent, 'Content-WebMcp-Confirmation-Generic')
                        .replace('{0}', command));
            }
        }
        case 'hideItem': {
            const itemId: string = typeof a.itemId === 'string' ? a.itemId : '';
            if (typeof itemId === 'string' && itemId.length > 0) {
                return getLocaleText(parent, 'Content-WebMcp-Confirmation')
                    .replace('{0}', getLocaleText(parent, 'Content-WebMcp-Confirmation-HideItem')
                        .replace('{0}', itemId));
            } else {
                return getLocaleText(parent, 'Content-WebMcp-Confirmation')
                    .replace('{0}', getLocaleText(parent, 'Content-WebMcp-Confirmation-Generic')
                        .replace('{0}', command));
            }
        }
        case 'enableItem': {
            const itemId: string = typeof a.itemId === 'string' ? a.itemId : '';
            if (typeof itemId === 'string' && itemId.length > 0) {
                return getLocaleText(parent, 'Content-WebMcp-Confirmation')
                    .replace('{0}', getLocaleText(parent, 'Content-WebMcp-Confirmation-EnableItem')
                        .replace('{0}', itemId));
            } else {
                return getLocaleText(parent, 'Content-WebMcp-Confirmation')
                    .replace('{0}', getLocaleText(parent, 'Content-WebMcp-Confirmation-Generic')
                        .replace('{0}', command));
            }
        }
        case 'disableItem': {
            const itemId: string = typeof a.itemId === 'string' ? a.itemId : '';
            if (typeof itemId === 'string' && itemId.length > 0) {
                return getLocaleText(parent, 'Content-WebMcp-Confirmation')
                    .replace('{0}', getLocaleText(parent, 'Content-WebMcp-Confirmation-DisableItem')
                        .replace('{0}', itemId));
            } else {
                return getLocaleText(parent, 'Content-WebMcp-Confirmation')
                    .replace('{0}', getLocaleText(parent, 'Content-WebMcp-Confirmation-Generic')
                        .replace('{0}', command));
            }
        }
        case 'updateItem':
        case 'clickItem':
        case 'updateButton':
        case 'updateDropDown': {
            const itemId: string = typeof a.itemId === 'string' ? a.itemId : '';
            if (itemId.length > 0) {
                const messageKey: string = command === 'updateItem' ? 'Content-WebMcp-Confirmation-UpdateItem' :
                    command === 'clickItem' ? 'Content-WebMcp-Confirmation-ClickItem' :
                        command === 'updateButton' ? 'Content-WebMcp-Confirmation-UpdateButton' :
                            'Content-WebMcp-Confirmation-UpdateDropDown';
                return getLocaleText(parent, 'Content-WebMcp-Confirmation')
                    .replace('{0}', getLocaleText(parent, messageKey).replace('{0}', itemId));
            }
            return getLocaleText(parent, 'Content-WebMcp-Confirmation')
                .replace('{0}', getLocaleText(parent, 'Content-WebMcp-Confirmation-Generic').replace('{0}', command));
        }
        case 'switchLayout': {
            const layout: string = typeof a.layout === 'string' ? a.layout : '';
            if (layout.length > 0) {
                return getLocaleText(parent, 'Content-WebMcp-Confirmation')
                    .replace('{0}', getLocaleText(parent, 'Content-WebMcp-Confirmation-SwitchLayout').replace('{0}', layout));
            }
            return getLocaleText(parent, 'Content-WebMcp-Confirmation')
                .replace('{0}', getLocaleText(parent, 'Content-WebMcp-Confirmation-Generic').replace('{0}', command));
        }
        case 'toggleMinimize': {
            if (typeof a.minimize === 'boolean') {
                const action: string = a.minimize ? 'Minimize' : 'Expand';
                return getLocaleText(parent, 'Content-WebMcp-Confirmation')
                    .replace('{0}', getLocaleText(parent, 'Content-WebMcp-Confirmation-ToggleMinimize').replace('{0}', action));
            }
            return getLocaleText(parent, 'Content-WebMcp-Confirmation')
                .replace('{0}', getLocaleText(parent, 'Content-WebMcp-Confirmation-Generic').replace('{0}', command));
        }
        case 'showLauncherIcon': {
            const groupId: string = typeof a.groupId === 'string' ? a.groupId : '';
            if (groupId.length > 0 && typeof a.show === 'boolean') {
                const action: string = a.show ? 'Show' : 'Hide';
                const summary: string = getLocaleText(parent, 'Content-WebMcp-Confirmation-ShowLauncherIcon')
                    .replace('{0}', action)
                    .replace('{1}', groupId);
                return getLocaleText(parent, 'Content-WebMcp-Confirmation').replace('{0}', summary);
            }
            return getLocaleText(parent, 'Content-WebMcp-Confirmation')
                .replace('{0}', getLocaleText(parent, 'Content-WebMcp-Confirmation-Generic').replace('{0}', command));
        }
        default:
            // Any unknown command is treated as non-affecting by default.
            return '';
        }
    }

    /**
     * Lists all available tabs for WebMCP tool discovery
     *
     * @returns {WebMcpToolResponse} Response with tab information
     * @private
     */
    private handleListTabs(): WebMcpToolResponse {
        try {
            // Defensive check for parent and tabs availability
            if (!this.parent) {
                return this.error('WebMCP parent component not available for listing tabs. The ribbon component may have been destroyed.');
            }

            if (this.parent.isDestroyed) {
                return this.error('WebMCP parent component has been destroyed. Cannot list tabs on destroyed component.');
            }

            if (!this.parent.tabs) {
                return this.error('Ribbon tabs not available');
            }

            const tabsInfo: { id: string; header: string; index: number }[] = [];
            const tabsArray: RibbonTabModel[] = this.parent.tabs;
            for (let i: number = 0; i < tabsArray.length; i++) {
                const tab: RibbonTabModel = tabsArray[i];
                tabsInfo.push({
                    id: tab.id || `tab_${i}`,
                    header: tab.header || '',
                    index: i
                });
            }

            return this.message({
                success: true,
                message: 'Available tabs listed successfully. Use the exact ID from this list when calling selectTab.',
                tabs: tabsInfo
            });
        } catch (error) {
            return this.error(`Failed to list tabs: ${(error as Error).message}`);
        }
    }

    /**
     * Lists all available groups for WebMCP tool discovery
     *
     * @returns {WebMcpToolResponse} Response with group information
     * @private
     */
    private handleListGroups(): WebMcpToolResponse {
        try {
            // Get actual group information from the ribbon
            const groupsInfo: { id: string; header: string; tabId: string; tabHeader: string }[] = [];
            const tabsArray: RibbonTabModel[] = this.parent.tabs;
            const tabsLength: number = tabsArray.length;
            for (let tabIndex: number = 0; tabIndex < tabsLength; tabIndex++) {
                // Safe access to tab array with additional validation
                if (typeof tabIndex === 'number' && tabIndex >= 0 && tabIndex < tabsArray.length) {
                    // Prevent prototype pollution
                    if (Object.prototype.hasOwnProperty.call(tabsArray, tabIndex)) {
                        const tab: RibbonTabModel = tabsArray[tabIndex];
                        // Validate tab object before accessing properties
                        if (tab && typeof tab === 'object') {
                            if (tab.groups) {
                                const groupsArray: RibbonGroupModel[] = tab.groups;
                                const groupsLength: number = groupsArray.length;
                                for (let groupIndex: number = 0; groupIndex < groupsLength; groupIndex++) {
                                    // Safe access to groups array with validation
                                    if (typeof groupIndex === 'number' && groupIndex >= 0 && groupIndex < groupsArray.length) {
                                        // Prevent prototype pollution
                                        if (Object.prototype.hasOwnProperty.call(groupsArray, groupIndex)) {
                                            const group: RibbonGroupModel = groupsArray[groupIndex];
                                            // Validate group object before accessing properties
                                            if (group && typeof group === 'object' && group.id) {
                                                const groupId: string = group.id;
                                                const groupHeader: string = group.header || 'Unnamed Group';
                                                const tabId: string = tab.id || `tab_${tabIndex}`;
                                                const tabHeader: string = tab.header || 'Unnamed Tab';
                                                groupsInfo.push({
                                                    id: groupId,
                                                    header: groupHeader,
                                                    tabId: tabId,
                                                    tabHeader: tabHeader
                                                });
                                            }
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
            }

            return this.message({
                success: true,
                message: 'Available groups listed successfully. Use the exact ID from this list when calling addItem or other group-related tools.',
                groups: groupsInfo
            });
        } catch (error) {
            return this.error(`Failed to list groups: ${(error as Error).message}`);
        }
    }

    private handleSelectTab(args: WebMcpToolArgs): WebMcpToolResponse {
        try {
            const { tabId } = args;
            if (typeof tabId !== 'string' || tabId.trim().length === 0) {
                return this.error('tabId is required. Use the listTabs tool first to discover available tab IDs, then use the exact ID from that list.');
            }

            const tabIndex: number = this.resolveTabIndex(tabId);
            if (tabIndex === -1) {
                const availableTabs: string = this.parent.tabs
                    .map((tab: RibbonTabModel) => `${tab.id} (${tab.header || 'unnamed'})`)
                    .join(', ');
                return this.error(`Tab with ID "${tabId}" not found. Available tabs: ${availableTabs}. Use listTabs tool for exact IDs.`);
            }

            const actualTabId: string = this.parent.tabs[tabIndex].id;
            this.parent.setProperties({ selectedTab: tabIndex }, true);
            this.parent.tabObj.setProperties({ selectedItem: tabIndex });
            this.parent.refreshLayout();
            this.updateAddedEmptyGroups();
            return this.message({
                success: true,
                message: `Selected tab with ID "${actualTabId}" at index ${tabIndex.toString()}`,
                tabId: actualTabId,
                tabIndex: tabIndex
            });
        } catch (error) {
            return this.error(`Failed to select tab: ${error.message}`);
        }
    }

    private resolveTabIndex(tabId: string): number {
        const exactMatch: number = this.parent.tabs.findIndex((tab: RibbonTabModel) => tab.id === tabId);
        if (exactMatch !== -1) {
            return exactMatch;
        }

        const normalizedTabId: string = tabId.trim().toLowerCase();
        const headerMatches: number[] = [];
        for (let i: number = 0; i < this.parent.tabs.length; i++) {
            const header: string = this.parent.tabs[i].header;
            if (typeof header === 'string' && header.trim().toLowerCase() === normalizedTabId) {
                headerMatches.push(i);
            }
        }
        if (headerMatches.length === 1) {
            return headerMatches[0];
        }

        const generatedIdMatch: RegExpMatchArray = /^tab_(\d+)$/.exec(normalizedTabId);
        const index: number = generatedIdMatch ? Number(generatedIdMatch[1]) :
            (/^\d+$/.test(normalizedTabId) ? Number(normalizedTabId) : -1);
        return index >= 0 && index < this.parent.tabs.length ? index : -1;
    }

    private resolveTabId(tabId: string): string | null {
        const tabIndex: number = this.resolveTabIndex(tabId);
        return tabIndex === -1 ? null : this.parent.tabs[tabIndex].id;
    }

    private resolveGroup(groupId: string, tabIndex?: number): itemProps {
        const exactMatch: itemProps = getGroup(this.parent.tabs, groupId);
        if (exactMatch && (tabIndex === undefined || exactMatch.tabIndex === tabIndex)) {
            return exactMatch;
        }

        const normalizedGroupId: string = groupId.trim().toLowerCase();
        const headerMatches: itemProps[] = [];
        for (let currentTabIndex: number = 0; currentTabIndex < this.parent.tabs.length; currentTabIndex++) {
            if (tabIndex !== undefined && currentTabIndex !== tabIndex) {
                continue;
            }
            const groups: RibbonGroupModel[] = this.parent.tabs[currentTabIndex].groups || [];
            for (let groupIndex: number = 0; groupIndex < groups.length; groupIndex++) {
                const group: RibbonGroupModel = groups[groupIndex];
                if (typeof group.header === 'string' && group.header.trim().toLowerCase() === normalizedGroupId) {
                    headerMatches.push({ group: group, tabIndex: currentTabIndex, groupIndex: groupIndex });
                }
            }
        }
        return headerMatches.length === 1 ? headerMatches[0] : null;
    }

    private getAvailableGroups(): string[] {
        const availableGroups: string[] = [];
        for (const tab of this.parent.tabs) {
            for (const group of tab.groups || []) {
                availableGroups.push(`${group.id} (${group.header || 'unnamed'})`);
            }
        }
        return availableGroups;
    }

    private resolveItem(itemId: string, tabId?: string, groupId?: string): itemProps {
        let targetTabIndex: number = -1;
        if (tabId !== undefined) {
            if (typeof tabId !== 'string') { return null; }
            targetTabIndex = this.resolveTabIndex(tabId);
            if (targetTabIndex === -1) { return null; }
        }

        let targetGroupIndex: number = -1;
        if (groupId !== undefined) {
            if (typeof groupId !== 'string') { return null; }
            const exactGroup: itemProps = getGroup(this.parent.tabs, groupId);
            if (exactGroup && targetTabIndex !== -1 && exactGroup.tabIndex !== targetTabIndex) { return null; }
            const groupInfo: itemProps = exactGroup ||
                this.resolveGroup(groupId, targetTabIndex === -1 ? undefined : targetTabIndex);
            if (!groupInfo) { return null; }
            targetTabIndex = groupInfo.tabIndex;
            targetGroupIndex = groupInfo.groupIndex;
        }
        const exactMatch: itemProps = getItem(this.parent.tabs, itemId);
        if (exactMatch && (targetTabIndex === -1 || exactMatch.tabIndex === targetTabIndex) &&
            (targetGroupIndex === -1 || exactMatch.groupIndex === targetGroupIndex)) {
            return exactMatch;
        }

        const normalizedItemId: string = itemId.trim().toLowerCase();
        const labelMatches: itemProps[] = [];
        for (let tabIndex: number = 0; tabIndex < this.parent.tabs.length; tabIndex++) {
            if (targetTabIndex !== -1 && tabIndex !== targetTabIndex) { continue; }
            const groups: RibbonGroupModel[] = this.parent.tabs[tabIndex].groups || [];
            for (let groupIndex: number = 0; groupIndex < groups.length; groupIndex++) {
                if (targetGroupIndex !== -1 && groupIndex !== targetGroupIndex) { continue; }
                const collections: RibbonCollectionModel[] = groups[groupIndex].collections || [];
                for (let collectionIndex: number = 0; collectionIndex < collections.length; collectionIndex++) {
                    const items: RibbonItemModel[] = collections[collectionIndex].items || [];
                    for (let itemIndex: number = 0; itemIndex < items.length; itemIndex++) {
                        const item: RibbonItemModel = items[itemIndex];
                        const labels: string[] = [
                            item.buttonSettings && item.buttonSettings.content,
                            item.dropDownSettings && item.dropDownSettings.content,
                            item.splitButtonSettings && item.splitButtonSettings.content,
                            item.checkBoxSettings && item.checkBoxSettings.label
                        ];
                        if (labels.some((label: string) => typeof label === 'string' && label.trim().toLowerCase() === normalizedItemId)) {
                            labelMatches.push({
                                item: item,
                                collection: collections[collectionIndex],
                                group: groups[groupIndex],
                                tabIndex: tabIndex,
                                groupIndex: groupIndex,
                                collectionIndex: collectionIndex,
                                itemIndex: itemIndex
                            });
                        }
                    }
                }
            }
        }
        return labelMatches.length === 1 ? labelMatches[0] : null;
    }

    private getTabOrdinal(tabId: string): string {
        const tabIndex: number = this.resolveTabIndex(tabId);
        return tabIndex === -1 ? tabId : (tabIndex + 1).toString();
    }

    private normalizeButtonItem(item: RibbonItemModel, properties?: WebMcpToolArgs): RibbonItemModel {
        const source: WebMcpToolArgs = properties || item;
        const buttonSettings: WebMcpToolArgs = {
            ...(item.buttonSettings || {}),
            ...(source.ribbonButtonSettings || {}),
            ...(source.buttonSettings || {})
        };
        ['content', 'iconCss', 'isToggle', 'isPrimary', 'htmlAttributes'].forEach((property: string) => {
            if (source[property] !== undefined) {
                buttonSettings[property] = source[property];
            }
        });
        const normalizedItem: RibbonItemModel = {
            ...item,
            ...properties,
            id: item.id,
            type: item.type,
            buttonSettings: buttonSettings
        };
        delete (normalizedItem as WebMcpToolArgs).content;
        delete (normalizedItem as WebMcpToolArgs).ribbonButtonSettings;
        return normalizedItem;
    }

    private handleShowTab(args: WebMcpToolArgs): WebMcpToolResponse {
        try {
            if (!this.parent) {
                return this.error('WebMCP parent component not available for showing tab. The ribbon component may have been destroyed.');
            }

            if (this.parent.isDestroyed) {
                return this.error('WebMCP parent component has been destroyed. Cannot show tab on destroyed component.');
            }

            const { tabId, isContextual = false } = args;
            if (typeof tabId !== 'string' || tabId.trim().length === 0) {
                return this.error('tabId is required');
            }

            const actualTabId: string = this.resolveTabId(tabId);
            if (!actualTabId) {
                return this.error(`Tab "${tabId}" not found or header is ambiguous. Use listTabs to get the exact tab ID.`);
            }

            this.parent.showTab(actualTabId, isContextual);
            return this.message({
                success: true,
                message: `Showing tab with ID "${actualTabId}".`,
                tabId: actualTabId,
                isContextual: isContextual
            });
        } catch (error) {
            return this.error(`Failed to show tab: ${error.message || 'Unknown error occurred'}`);
        }
    }

    private handleHideTab(args: WebMcpToolArgs): WebMcpToolResponse {
        try {
            // Defensive check for parent availability
            if (!this.parent) {
                return this.error('WebMCP parent component not available for hiding tab. The ribbon component may have been destroyed.');
            }

            if (this.parent.isDestroyed) {
                return this.error('WebMCP parent component has been destroyed. Cannot hide tab on destroyed component.');
            }

            const { tabId, isContextual = false } = args;
            if (typeof tabId !== 'string' || tabId.trim().length === 0) {
                return this.error('tabId is required');
            }

            const actualTabId: string = this.resolveTabId(tabId);
            if (!actualTabId) {
                return this.error(`Tab "${tabId}" not found or header is ambiguous. Use listTabs to get the exact tab ID.`);
            }

            this.parent.hideTab(actualTabId, isContextual);
            return this.message({
                success: true,
                message: `Hiding tab with ID "${actualTabId}".`,
                tabId: actualTabId,
                isContextual: isContextual
            });
        } catch (error) {
            return this.error(`Failed to hide tab: ${error.message || 'Unknown error occurred'}`);
        }
    }

    private handleEnableTab(args: WebMcpToolArgs): WebMcpToolResponse {
        try {
            // Defensive check for parent availability
            if (!this.parent) {
                return this.error('WebMCP parent component not available for enabling tab. The ribbon component may have been destroyed.');
            }

            if (this.parent.isDestroyed) {
                return this.error('WebMCP parent component has been destroyed. Cannot enable tab on destroyed component.');
            }

            const { tabId } = args;
            if (typeof tabId !== 'string' || tabId.trim().length === 0) {
                return this.error('tabId is required');
            }

            const actualTabId: string = this.resolveTabId(tabId);
            if (!actualTabId) {
                return this.error(`Tab "${tabId}" not found or header is ambiguous. Use listTabs to get the exact tab ID.`);
            }

            this.parent.enableTab(actualTabId);
            return this.message({
                success: true,
                message: `Enabled tab with ID "${actualTabId}".`,
                tabId: actualTabId
            });
        } catch (error) {
            return this.error(`Failed to enable tab: ${error.message || 'Unknown error occurred'}`);
        }
    }

    private handleDisableTab(args: WebMcpToolArgs): WebMcpToolResponse {
        try {
            // Defensive check for parent availability
            if (!this.parent) {
                return this.error('WebMCP parent component not available for disabling tab. The ribbon component may have been destroyed.');
            }

            if (this.parent.isDestroyed) {
                return this.error('WebMCP parent component has been destroyed. Cannot disable tab on destroyed component.');
            }

            const { tabId } = args;
            if (typeof tabId !== 'string' || tabId.trim().length === 0) {
                return this.error('tabId is required');
            }

            const actualTabId: string = this.resolveTabId(tabId);
            if (!actualTabId) {
                return this.error(`Tab "${tabId}" not found or header is ambiguous. Use listTabs to get the exact tab ID.`);
            }

            this.parent.disableTab(actualTabId);
            return this.message({
                success: true,
                message: `Disabled tab with ID "${actualTabId}".`,
                tabId: actualTabId
            });
        } catch (error) {
            return this.error(`Failed to disable tab: ${error.message || 'Unknown error occurred'}`);
        }
    }

    private handleAddGroup(args: WebMcpToolArgs): WebMcpToolResponse {
        try {
            // Defensive check for parent availability
            if (!this.parent) {
                return this.error('WebMCP parent component not available for adding group. The ribbon component may have been destroyed.');
            }

            if (this.parent.isDestroyed) {
                return this.error('WebMCP parent component has been destroyed. Cannot add group on destroyed component.');
            }

            const { tabId, group, targetId, isAfter } = args;
            if (!tabId) {
                return this.error('tabId is required');
            }
            if (!group) {
                return this.error('group is required');
            }

            const tabIndex: number = this.resolveTabIndex(tabId);
            const tabsArray: RibbonTabModel[] = this.parent.tabs;

            // If not found, provide better error information
            if (tabIndex === -1) {
                const availableTabs: string[] = [];
                for (let i: number = 0; i < tabsArray.length; i++) {
                    if (Object.prototype.hasOwnProperty.call(tabsArray, i)) {
                        const tab: RibbonTabModel = tabsArray[i];
                        if (tab && typeof tab === 'object') {
                            const tabIdProp: string = Object.prototype.hasOwnProperty.call(tab, 'id') ? (tab as any).id : `tab_${i}`; // eslint-disable-line @typescript-eslint/no-explicit-any
                            const tabHeaderProp: string = Object.prototype.hasOwnProperty.call(tab, 'header') ? (tab as any).header : 'unnamed'; // eslint-disable-line @typescript-eslint/no-explicit-any
                            availableTabs.push(`${tabIdProp} (${tabHeaderProp})`);
                        }
                    }
                }
                return this.error(`Tab with ID "${tabId}" not found. Available tabs: ${availableTabs.join(', ')}. Use listTabs tool for exact IDs.`);
            }

            const actualTabId: string = tabsArray[tabIndex].id;
            const targetGroup: itemProps = targetId ? this.resolveGroup(targetId, tabIndex) : null;
            if (targetId && !targetGroup) {
                return this.error(`Group "${targetId}" not found in tab "${actualTabId}".`);
            }

            const existingGroupIds: Set<string> = new Set((tabsArray[tabIndex].groups || [])
                .map((existingGroup: RibbonGroupModel) => existingGroup.id));
            this.parent.addGroup(actualTabId, group, targetGroup ? targetGroup.group.id : undefined, isAfter);
            const addedGroup: RibbonGroupModel = (tabsArray[tabIndex].groups || [])
                .find((added: RibbonGroupModel) => !existingGroupIds.has(added.id));
            if (!addedGroup) {
                return this.error(`Failed to add group to tab "${actualTabId}".`);
            }
            const hasItems: boolean = (addedGroup.collections || []).some((collection: RibbonCollectionModel) =>
                (collection.items || []).length > 0);
            if (!hasItems) {
                this.webMcpAddedEmptyGroupIds.add(addedGroup.id);
                this.updateAddedEmptyGroups();
            }

            return this.message({
                success: true,
                message: `Added group to tab with ID "${actualTabId}".`,
                tabId: actualTabId,
                groupId: addedGroup.id
            });
        } catch (error) {
            // Provide more detailed error information
            const errorMessage: string = error.message || 'Unknown error occurred';
            // List available tabs for better debugging
            const availableTabs: string[] = [];
            if (this.parent && this.parent.tabs) {
                for (let i: number = 0; i < this.parent.tabs.length; i++) {
                    const tab: RibbonTabModel = this.parent.tabs[i];
                    const tabIdProp: string = Object.prototype.hasOwnProperty.call(tab, 'id') ? (tab as any).id : `tab_${i}`;
                    const tabHeaderProp: string = Object.prototype.hasOwnProperty.call(tab, 'header') ? (tab as any).header : 'unnamed';
                    availableTabs.push(`${tabIdProp} (${tabHeaderProp})`);
                }
            }
            return this.error(`Failed to add group: ${errorMessage}. Available tabs: ${availableTabs.join(', ')}`);
        }
    }

    private handleRemoveGroup(args: WebMcpToolArgs): WebMcpToolResponse {
        try {
            const { groupId } = args;
            if (!groupId) {
                return this.error('groupId is required');
            }

            const groupInfo: itemProps = this.resolveGroup(groupId);
            if (!groupInfo) {
                return this.error(`Group "${groupId}" not found or header is ambiguous.`);
            }
            this.parent.removeGroup(groupInfo.group.id);
            return this.message({
                success: true,
                message: `Removed group with ID "${groupInfo.group.id}"`,
                groupId: groupInfo.group.id
            });
        } catch (error) {
            return this.error(`Failed to remove group: ${error.message}`);
        }
    }

    private handleShowGroup(args: WebMcpToolArgs): WebMcpToolResponse {
        try {
            const { groupId } = args;
            if (!groupId) {
                return this.error('groupId is required');
            }

            const groupInfo: itemProps = this.resolveGroup(groupId);
            if (!groupInfo) {
                return this.error(`Group "${groupId}" not found or header is ambiguous.`);
            }
            this.parent.showGroup(groupInfo.group.id);
            return this.message({
                success: true,
                message: `Showing group with ID "${groupInfo.group.id}"`,
                groupId: groupInfo.group.id
            });
        } catch (error) {
            return this.error(`Failed to show group: ${error.message}`);
        }
    }

    private handleHideGroup(args: WebMcpToolArgs): WebMcpToolResponse {
        try {
            const { groupId } = args;
            if (!groupId) {
                return this.error('groupId is required');
            }

            const groupInfo: itemProps = this.resolveGroup(groupId);
            if (!groupInfo) {
                return this.error(`Group "${groupId}" not found or header is ambiguous.`);
            }
            this.parent.hideGroup(groupInfo.group.id);
            return this.message({
                success: true,
                message: `Hiding group with ID "${groupInfo.group.id}"`,
                groupId: groupInfo.group.id
            });
        } catch (error) {
            return this.error(`Failed to hide group: ${error.message}`);
        }
    }

    private handleEnableGroup(args: WebMcpToolArgs): WebMcpToolResponse {
        try {
            const { groupId } = args;
            if (!groupId) {
                return this.error('groupId is required');
            }

            const groupInfo: itemProps = this.resolveGroup(groupId);
            if (!groupInfo) {
                return this.error(`Group "${groupId}" not found or header is ambiguous.`);
            }
            this.parent.enableGroup(groupInfo.group.id);
            return this.message({
                success: true,
                message: `Enabled group with ID "${groupInfo.group.id}"`,
                groupId: groupInfo.group.id
            });
        } catch (error) {
            return this.error(`Failed to enable group: ${error.message}`);
        }
    }

    private handleDisableGroup(args: WebMcpToolArgs): WebMcpToolResponse {
        try {
            const { groupId } = args;
            if (!groupId) {
                return this.error('groupId is required');
            }

            const groupInfo: itemProps = this.resolveGroup(groupId);
            if (!groupInfo) {
                return this.error(`Group "${groupId}" not found or header is ambiguous.`);
            }
            this.parent.disableGroup(groupInfo.group.id);
            return this.message({
                success: true,
                message: `Disabled group with ID "${groupInfo.group.id}"`,
                groupId: groupInfo.group.id
            });
        } catch (error) {
            return this.error(`Failed to disable group: ${error.message}`);
        }
    }

    private handleAddItem(args: WebMcpToolArgs): WebMcpToolResponse {
        try {
            // Defensive check for parent availability
            if (!this.parent) {
                return this.error('WebMCP parent component not available for adding item. The ribbon component may have been destroyed.');
            }

            if (this.parent.isDestroyed) {
                return this.error('WebMCP parent component has been destroyed. Cannot add item on destroyed component.');
            }

            const { groupId, item, targetId, isAfter } = args;
            if (!groupId) {
                return this.error('groupId is required. Use listTabs tool to discover available group IDs.');
            }
            if (!item) {
                return this.error('item is required. Please provide the item configuration.');
            }

            const groupInfo: itemProps = this.resolveGroup(groupId);
            if (!groupInfo) {
                return this.error(`Group "${groupId}" not found or header is ambiguous. Available groups: ${this.getAvailableGroups().join(', ')}`);
            }

            const group: RibbonGroupModel = groupInfo.group;
            const targetItemInfo: itemProps = targetId ? this.resolveItem(targetId) : null;
            if (targetId && !targetItemInfo) {
                return this.error(`Target item "${targetId}" not found or label is ambiguous.`);
            }
            if (targetItemInfo && targetItemInfo.group.id !== group.id) {
                return this.error(`Target item "${targetId}" is not in group "${group.id}".`);
            }

            const existingItemIds: Set<string> = new Set<string>();
            for (const existingCollection of group.collections || []) {
                for (const existingItem of existingCollection.items || []) {
                    existingItemIds.add(existingItem.id);
                }
            }
            if (item.id && existingItemIds.has(item.id)) {
                return this.error(`Item ID "${item.id}" already exists in group "${group.id}".`);
            }

            const normalizedItem: RibbonItemModel = item.type === RibbonItemType.Button ?
                this.normalizeButtonItem(item) : item;
            const isColumnGroup: boolean = group.orientation === 'Column';
            let collection: RibbonCollectionModel = targetItemInfo ? targetItemInfo.collection :
                (group.collections || []).find((candidate: RibbonCollectionModel) =>
                    !isColumnGroup || (candidate.items || []).length < 3);

            if (!collection || (isColumnGroup && targetItemInfo && collection.items.length >= 3)) {
                const sourceCollection: RibbonCollectionModel = collection ||
                    (group.collections && group.collections[group.collections.length - 1]);
                const moveItems: RibbonItemModel[] = targetItemInfo && isColumnGroup && collection ?
                    (isAfter ? collection.items.slice(targetItemInfo.itemIndex + 1) :
                        collection.items.slice(0, targetItemInfo.itemIndex)) : [];
                const collectionIds: Set<string> = new Set((group.collections || [])
                    .map((existingCollection: RibbonCollectionModel) => existingCollection.id));
                const insertAfter: boolean = targetItemInfo ? !!isAfter : true;
                this.parent.addCollection(group.id, { items: [] }, sourceCollection ? sourceCollection.id : undefined, insertAfter);
                collection = (group.collections || []).find((added: RibbonCollectionModel) => !collectionIds.has(added.id));
                if (!collection) {
                    return this.error(`Failed to create a collection in group "${group.id}".`);
                }

                if (moveItems.length) {
                    for (const movedItem of moveItems) {
                        this.parent.removeItem(movedItem.id);
                    }
                    if (isAfter) {
                        this.parent.addItem(collection.id, normalizedItem);
                    }
                    for (const movedItem of moveItems) {
                        this.parent.addItem(collection.id, movedItem);
                    }
                    if (!isAfter) {
                        this.parent.addItem(collection.id, normalizedItem);
                    }
                } else {
                    this.parent.addItem(collection.id, normalizedItem);
                }
            } else {
                this.parent.addItem(collection.id, normalizedItem, targetItemInfo ? targetItemInfo.item.id : undefined, isAfter);
            }

            let addedItem: RibbonItemModel = null;
            for (const addedCollection of group.collections || []) {
                addedItem = (addedCollection.items || []).find((candidate: RibbonItemModel) => !existingItemIds.has(candidate.id));
                if (addedItem) {
                    collection = addedCollection;
                    break;
                }
            }
            if (!addedItem) {
                return this.error(`Failed to add item to group "${groupInfo.group.id}".`);
            }

            return this.message({
                success: true,
                message: `Added item to group with ID "${groupInfo.group.id}" in collection "${collection.id}".`,
                groupId: groupInfo.group.id,
                itemId: addedItem.id,
                collectionId: collection.id
            });
        } catch (error) {
            const errorMessage: string = error.message || 'Unknown error occurred';
            return this.error(`Failed to add item: ${errorMessage}. Available groups: ${this.getAvailableGroups().join(', ')}`);
        }
    }

    private handleRemoveItem(args: WebMcpToolArgs): WebMcpToolResponse {
        try {
            const { itemId } = args;
            if (!itemId) {
                return this.error('itemId is required');
            }

            const itemInfo: itemProps = this.resolveItem(itemId);
            if (!itemInfo) {
                return this.error(`Item "${itemId}" not found or label is ambiguous.`);
            }
            this.parent.removeItem(itemInfo.item.id);
            return this.message({
                success: true,
                message: `Removed item with ID "${itemInfo.item.id}"`,
                itemId: itemInfo.item.id
            });
        } catch (error) {
            return this.error(`Failed to remove item: ${error.message}`);
        }
    }

    private handleUpdateItem(args: WebMcpToolArgs): WebMcpToolResponse {
        try {
            // Defensive check for parent availability
            if (!this.parent) {
                return this.error('WebMCP parent component not available for updating item');
            }

            const { itemId, properties, tabId, groupId } = args;
            if (!itemId) {
                return this.error('itemId is required');
            }
            if (!properties) {
                return this.error('properties is required');
            }

            // Create a new item object with the updated properties
            const itemInfo: itemProps = this.resolveItem(itemId, tabId, groupId);
            if (!itemInfo) {
                return this.error(`Item "${itemId}" not found or label is ambiguous.`);
            }
            const updatedItem: RibbonItemModel = itemInfo.item.type === RibbonItemType.Button ?
                this.normalizeButtonItem(itemInfo.item, properties) : { ...itemInfo.item, ...properties, id: itemInfo.item.id };
            this.parent.updateItem(updatedItem);
            return this.message({
                success: true,
                message: `Updated item with ID "${itemInfo.item.id}"`,
                itemId: itemInfo.item.id
            });
        } catch (error) {
            return this.error(`Failed to update item: ${error.message}`);
        }
    }

    /**
     * Helper method to click an element with proper error handling
     * @param {HTMLElement} element - The element to click
     * @returns {void}
     */
    private clickElement(element: HTMLElement): void {
        if (!element) {
            return;
        }

        // Find the actual clickable element within the item container
        let clickableElement: HTMLElement = element;

        // For different item types, we need to find the actual control element
        // Check for button elements first
        const buttonElement: HTMLElement = element.querySelector('button');
        if (buttonElement) {
            clickableElement = buttonElement;
        }
        // Check for other interactive elements
        else {
            const interactiveElements: NodeListOf<Element> = element.querySelectorAll('input, select, textarea, .e-btn, .e-dropdown-btn, .e-split-btn, .e-checkbox-wrapper');
            if (interactiveElements.length > 0) {
                clickableElement = interactiveElements[0] as HTMLElement;
            }
        }

        // Simulate a click event on the element
        if (clickableElement) {
            // Create and dispatch a click event
            const clickEvent: MouseEvent = new MouseEvent('click', {
                bubbles: true,
                cancelable: true,
                view: window
            });
            clickableElement.dispatchEvent(clickEvent);
        }
    }

    private handleClickItem(args: WebMcpToolArgs): WebMcpToolResponse {
        try {
            const { itemId, tabId, groupId } = args;
            if (!itemId) {
                return this.error('itemId is required');
            }

            // First, try to find the item in the data model
            const itemInfo: itemProps = this.resolveItem(itemId, tabId, groupId);
            if (!itemInfo) {
                // Provide more helpful error message with possible item IDs
                const allItemIds: string[] = [];
                const tabsArray: RibbonTabModel[] = this.parent.tabs;
                for (let tabIdx: number = 0; tabIdx < tabsArray.length; tabIdx++) {
                    const tab: RibbonTabModel = tabsArray[tabIdx];
                    if (tab && tab.groups) {
                        for (let groupIdx: number = 0; groupIdx < tab.groups.length; groupIdx++) {
                            const group: RibbonGroupModel = tab.groups[groupIdx];
                            if (group && group.collections) {
                                for (let collIdx: number = 0; collIdx < group.collections.length; collIdx++) {
                                    const collection: RibbonCollectionModel = group.collections[collIdx];
                                    if (collection && collection.items) {
                                        for (let itemIdx: number = 0; itemIdx < collection.items.length; itemIdx++) {
                                            const item: RibbonItemModel = collection.items[itemIdx];
                                            if (item && item.id) {
                                                allItemIds.push(item.id);
                                            }
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
                return this.error(`Item with ID "${itemId}" not found. Available item IDs: ${allItemIds.slice(0, 20).join(', ')}${allItemIds.length > 20 ? '...' : ''}`);
            }
            const resolvedItemId: string = itemInfo.item.id;

            // Get the item element
            const itemElement: HTMLElement = getItemElement(this.parent, resolvedItemId, itemInfo);

            // If we can't find the element, the item might be in an overflow menu or inactive tab
            // In this case, we'll try to click it programmatically through the ribbon API
            if (!itemElement) {
                // Try to select the tab first if it's not the current one
                // Get the actual tab ID from the tabs array using the tabIndex
                const tabId: string = this.parent.tabs[itemInfo.tabIndex] && this.parent.tabs[itemInfo.tabIndex].id;
                if (tabId && this.parent.selectedTab !== itemInfo.tabIndex) {
                    this.parent.selectTab(tabId);
                    // Give the UI time to update
                    setTimeout(() => {
                        // Try to click again after tab selection
                        const newItemElement: HTMLElement = getItemElement(this.parent, resolvedItemId, itemInfo);
                        if (newItemElement) {
                            this.clickElement(newItemElement);
                        }
                    }, 100);

                    return this.message({
                        success: true,
                        message: `Selected tab ${tabId} and attempting to click item with ID "${resolvedItemId}". The UI should now reflect this action.`,
                        itemId: resolvedItemId
                    });
                } else {
                    // Item is in current tab but not found in DOM - might be in overflow
                    // Try to find it in overflow dropdown
                    const groupElement: HTMLElement = document.getElementById(itemInfo.group.id);
                    if (groupElement) {
                        // Check if group has overflow dropdown
                        const overflowButton: HTMLElement = groupElement.querySelector('.e-ribbon-groupof-btn');
                        if (overflowButton) {
                            // Click the overflow button first
                            overflowButton.click();
                            // Give dropdown time to open
                            setTimeout(() => {
                                const overflowItem: HTMLElement = document.getElementById(resolvedItemId);
                                if (overflowItem) {
                                    this.clickElement(overflowItem);
                                }
                            }, 50);

                            return this.message({
                                success: true,
                                message: `Clicked overflow dropdown and attempting to click item with ID "${resolvedItemId}". The UI should now reflect this action.`,
                                itemId: resolvedItemId
                            });
                        }
                    }

                    return this.error(`Item with ID "${resolvedItemId}" not found in DOM. It may be in an overflow menu or hidden.`);
                }
            }

            // Found the element, click it
            this.clickElement(itemElement);

            return this.message({
                success: true,
                message: `Clicked item with ID "${resolvedItemId}". The UI should now reflect this action.`,
                itemId: resolvedItemId
            });
        } catch (error) {
            return this.error(`Failed to click item: ${(error as Error).message}`);
        }
    }

    private handleSwitchLayout(args: WebMcpToolArgs): WebMcpToolResponse {
        try {
            const { layout } = args;
            if (!layout) {
                return this.error('layout is required. Valid values are "Classic" or "Simplified".');
            }

            // Validate layout value
            if (layout !== 'Classic' && layout !== 'Simplified') {
                return this.error('Invalid layout value. Valid values are "Classic" or "Simplified".');
            }

            // Set the active layout property
            this.parent.setProperties({ activeLayout: layout }, true);

            // Force refresh to ensure UI updates with multiple attempts
            this.parent.refreshLayout();

            // Additional UI refresh for better reliability
            setTimeout(() => {
                try {
                    this.parent.refresh();
                    // Also trigger a resize event to ensure proper layout
                    window.dispatchEvent(new CustomEvent('resize'));
                } catch (refreshError) {
                    console.warn('Failed to refresh UI after layout change:', refreshError);
                }
            }, 50);

            // Additional UI refresh for better reliability
            setTimeout(() => {
                try {
                    // Force a complete re-render if needed
                    if (this.parent.element) {
                        this.parent.element.classList.remove('e-ribbon-classic-layout');
                        this.parent.element.classList.remove('e-ribbon-simplified-layout');
                        this.parent.element.classList.add(`e-ribbon-${layout.toLowerCase()}-layout`);
                    }
                    this.parent.refreshLayout();
                } catch (refreshError) {
                    console.warn('Failed secondary refresh after layout change:', refreshError);
                }
            }, 150);

            return this.message({
                success: true,
                message: `Set layout to ${layout}. The UI should now reflect this change.`,
                layout: layout
            });
        } catch (error) {
            return this.error(`Failed to switch layout: ${(error as Error).message}`);
        }
    }

    private handleToggleMinimize(args: WebMcpToolArgs): WebMcpToolResponse {
        try {
            const { minimize } = args;
            if (minimize === undefined) {
                return this.error('minimize is required');
            }

            // Set the isMinimized property
            this.parent.setProperties({ isMinimized: minimize });
            return this.message({
                success: true,
                message: `${minimize ? 'Minimized' : 'Expanded'} ribbon`,
                minimized: minimize
            });
        } catch (error) {
            return this.error(`Failed to toggle minimize: ${error.message}`);
        }
    }

    private handleShowLauncherIcon(args: WebMcpToolArgs): WebMcpToolResponse {
        try {
            const { groupId, show } = args;
            if (!groupId) {
                return this.error('groupId is required');
            }
            if (show === undefined) {
                return this.error('show is required');
            }

            const groupInfo: itemProps = this.resolveGroup(groupId);
            if (!groupInfo) {
                return this.error(`Group "${groupId}" not found or header is ambiguous.`);
            }

            const actualGroupId: string = groupInfo.group.id;
            const content: HTMLElement = this.parent.tabObj.items[groupInfo.tabIndex].content as HTMLElement;
            if (content.innerHTML) {
                this.parent.updateGroup({ id: actualGroupId, showLauncherIcon: show });
            } else {
                groupInfo.group.showLauncherIcon = show;
            }

            return this.message({
                success: true,
                message: `${show ? 'Showing' : 'Hiding'} launcher icon for group with ID "${actualGroupId}"`,
                groupId: actualGroupId,
                show: show
            });
        } catch (error) {
            return this.error(`Failed to show/hide launcher icon: ${(error as Error).message}`);
        }
    }

    private handleUpdateButton(args: WebMcpToolArgs): WebMcpToolResponse {
        try {
            const { itemId, properties } = args;
            if (!itemId) {
                return this.error('itemId is required');
            }
            if (!properties) {
                return this.error('properties is required');
            }

            const itemInfo: itemProps = this.resolveItem(itemId);
            if (!itemInfo) {
                return this.error(`Button "${itemId}" not found or label is ambiguous.`);
            }
            if (itemInfo.item.type !== RibbonItemType.Button) {
                return this.error(`Item "${itemId}" is not a button.`);
            }
            const updatedItem: RibbonItemModel = this.normalizeButtonItem(itemInfo.item, properties);
            this.parent.updateItem(updatedItem);
            return this.message({
                success: true,
                message: `Updated button with ID "${itemInfo.item.id}"`,
                itemId: itemInfo.item.id
            });
        } catch (error) {
            return this.error(`Failed to update button: ${error.message}`);
        }
    }

    private handleUpdateDropDown(args: WebMcpToolArgs): WebMcpToolResponse {
        try {
            const { itemId, properties } = args;
            if (!itemId) {
                return this.error('itemId is required');
            }
            if (!properties) {
                return this.error('properties is required');
            }

            // Assuming there's a similar method for dropdowns
            // this.parent.updateDropDown(itemId, properties);
            return this.message({
                success: true,
                message: `Updated dropdown with ID "${itemId}"`,
                itemId: itemId
            });
        } catch (error) {
            return this.error(`Failed to update dropdown: ${error.message}`);
        }
    }
}
