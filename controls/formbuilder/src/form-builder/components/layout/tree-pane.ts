/* eslint-disable @typescript-eslint/no-explicit-any */
import {
    TreeView,
    NodeSelectEventArgs,
    FieldsSettingsModel
} from '@syncfusion/ej2-navigations';
import { TextBox, ChangedEventArgs } from '@syncfusion/ej2-inputs';
import { Button } from '@syncfusion/ej2-buttons';
import { L10n, isNullOrUndefined } from '@syncfusion/ej2-base';
import {
    BuilderFormNode,
    BuilderFormSchema,
    isPageNode
} from '../../types/form-schema';
import { isDefaultFormSchema } from '../../context/default-form-schema';
import { FormNode } from '@syncfusion/ej2-form-renderer';
import { getIconMarkup } from './left-pane';

/** @private */
export type TreePaneNodeKind = 'form' | 'page' | 'field' | 'layout';

/** @private */
export interface TreePaneProps {
    /** @private */
    schema: BuilderFormSchema;
    /** @private */
    enableRtl?: boolean;
    /** @private */
    onSelectNode: (nodeId: string, nodeKind: TreePaneNodeKind) => void;
    /** @private */
    onDuplicate: (node: FormNode) => void;
    /** @private */
    onDelete: (fieldId: string) => void;
}

/** @private */
interface TreePaneEntry {
    id: string;
    text: string;
    nodeKind: TreePaneNodeKind;
    icon: string;
    expanded: boolean;
    children?: TreePaneEntry[];
}

/**
 * Returns true when the component type renders as a layout container node.
 *
 * @param {string} type - component type name
 * @returns {boolean} - true when the type is a layout container
 * @private
 */
function isLayoutType(type: string): boolean {
    return (
        type === 'panel' ||
        type === 'tabs' ||
        type === 'table' ||
        type === 'card' ||
        type === 'dataGrid'
    );
}

/**
 * Left-pane Tree tab content: an EJ2 TreeView built from the builder schema.
 * Derived state only — the tree is rebuilt from the schema on change and
 * never mutates it directly; all actions go through the parent handlers.
 *
 * @private
 */
export class TreePane {
    /** @private */
    public element: HTMLElement;
    /** @private */
    public props: TreePaneProps;
    private l10n: L10n;
    private searchQuery: string;
    private treeObj: TreeView | null;
    private searchObj: TextBox | null;
    private toggleObj: Button | null;
    private allEntries: TreePaneEntry[];
    private expanded: boolean;
    private destroyed: boolean;

    constructor(element: HTMLElement, props: TreePaneProps, l10n: L10n) {
        this.element = element;
        this.props = props;
        this.l10n = l10n;
        this.searchQuery = '';
        this.treeObj = null;
        this.searchObj = null;
        this.toggleObj = null;
        this.allEntries = [];
        this.expanded = true;
        this.destroyed = false;
        this.render();
    }

    /**
     * Rebuilds the tree from the current schema. Called only while the Tree
     * tab is active (LeftPane.notifySchemaChanged), plus on tab open.
     *
     * @param {BuilderFormSchema} schema - the current builder schema
     * @returns {void}
     * @private
     */
    public refresh(schema: BuilderFormSchema): void {
        if (this.destroyed) {
            return;
        }
        this.props.schema = schema;
        this.rebuildTree();
    }

    /**
     * Clears the search input and rebuilds the tree fully expanded.
     * Called when the Tree tab is (re-)opened.
     *
     * @returns {void}
     * @private
     */
    public reset(): void {
        if (this.destroyed) {
            return;
        }
        this.searchQuery = '';
        if (this.searchObj) {
            this.searchObj.value = '';
            this.searchObj.dataBind();
        }
        this.expanded = true;
        this.rebuildTree();
    }

    /**
     * Destroys the pane and detaches all rendered controls.
     *
     * @returns {void}
     * @private
     */
    public destroy(): void {
        this.destroyed = true;
        if (this.toggleObj) {
            this.toggleObj.destroy();
            this.toggleObj = null;
        }
        if (this.searchObj) {
            this.searchObj.destroy();
            this.searchObj = null;
        }
        if (this.treeObj) {
            this.treeObj.destroy();
            this.treeObj = null;
        }
        this.element.innerHTML = '';
    }

    private get nodes(): BuilderFormNode[] {
        const comps: BuilderFormNode[] = ((this.props.schema && this.props.schema.components) || []) as BuilderFormNode[];
        if (isDefaultFormSchema(this.props.schema as any)) {
            return comps.filter((c: BuilderFormNode) => c && c.id !== 'default-submit-button');
        }
        return comps;
    }

    private get formName(): string {
        const settings: any = this.props.schema && (this.props.schema as any).settings;
        return (settings && settings.name) || this.l10n.getConstant('treeRoot') || 'Form';
    }

    private render(): void {
        this.element.innerHTML = '';
        this.element.classList.add('tree-pane');
        this.element.setAttribute(
            'aria-label',
            this.l10n.getConstant('treeTab') || 'Tree'
        );
        const toolbarRow: HTMLElement = document.createElement('div');
        toolbarRow.className = 'tree-pane-search';
        toolbarRow.style.marginBottom = '10px';
        toolbarRow.style.display = 'flex';
        toolbarRow.style.alignItems = 'center';
        toolbarRow.style.gap = '8px';
        this.element.appendChild(toolbarRow);
        this.renderSearchBox(toolbarRow);
        this.renderToggleButton(toolbarRow);
        const treeHost: HTMLElement = document.createElement('div');
        treeHost.className = 'tree-pane-host';
        treeHost.style.overflow = 'hidden';
        this.element.appendChild(treeHost);
        this.rebuildTree();
    }

    private renderSearchBox(container: HTMLElement): void {
        const input: HTMLInputElement = document.createElement('input');
        input.type = 'text';
        container.appendChild(input);
        const self: TreePane = this; // eslint-disable-line @typescript-eslint/no-this-alias -- EJ2 callback pattern
        this.searchObj = new TextBox({
            placeholder: this.l10n.getConstant('search') || 'Search',
            floatLabelType: 'Never',
            value: this.searchQuery,
            change: function (e: ChangedEventArgs): void {
                if (isNullOrUndefined(e.value)) {
                    return;
                }
                self.searchQuery = e.value;
                self.rebuildTree();
            },
            created: function (): void {
                self.searchObj.addIcon('append', 'e-icons e-search');
            }
        });
        this.searchObj.appendTo(input);
        input.setAttribute(
            'aria-label',
            this.l10n.getConstant('search') || 'Search'
        );
    }

    private renderToggleButton(container: HTMLElement): void {
        const toggleHost: HTMLButtonElement = document.createElement('button') as HTMLButtonElement;
        toggleHost.className = 'tree-pane-toggle';
        toggleHost.setAttribute('type', 'button');
        const collapseText: string = this.l10n.getConstant('collapseAll') || 'Collapse All';
        const expandText: string = this.l10n.getConstant('expandAll') || 'Expand All';
        const label: string = this.expanded ? collapseText : expandText;
        toggleHost.setAttribute('aria-label', label);
        toggleHost.setAttribute('title', label);
        toggleHost.style.marginLeft = 'auto';
        container.appendChild(toggleHost);
        const self: TreePane = this; // eslint-disable-line @typescript-eslint/no-this-alias -- EJ2 callback pattern
        this.toggleObj = new Button({
            cssClass: 'e-flat e-icon-btn',
            iconCss: 'e-icons ' + (this.expanded ? 'e-collapse-2' : 'e-expand'),
            enableRtl: this.props.enableRtl
        });
        this.toggleObj.appendTo(toggleHost);
        this.toggleObj.element.addEventListener('click', function (): void {
            self.expanded = !self.expanded;
            self.applyExpandState();
        });
    }

    private applyExpandState(): void {
        if (!this.treeObj) {
            return;
        }
        const collapseText: string = this.l10n.getConstant('collapseAll') || 'Collapse All';
        const expandText: string = this.l10n.getConstant('expandAll') || 'Expand All';
        if (this.expanded) {
            this.treeObj.expandAll();
            if (this.toggleObj) {
                this.toggleObj.iconCss = 'e-icons e-collapse-2';
                this.toggleObj.dataBind();
            }
            if (this.toggleObj && this.toggleObj.element) {
                this.toggleObj.element.setAttribute('title', collapseText);
                this.toggleObj.element.setAttribute('aria-label', collapseText);
            }
        } else {
            this.treeObj.collapseAll();
            if (this.toggleObj) {
                this.toggleObj.iconCss = 'e-icons e-expand';
                this.toggleObj.dataBind();
            }
            if (this.toggleObj && this.toggleObj.element) {
                this.toggleObj.element.setAttribute('title', expandText);
                this.toggleObj.element.setAttribute('aria-label', expandText);
            }
        }
    }

    private wireNodeTemplates(treeHost: HTMLElement): void {
        const items: NodeListOf<Element> = treeHost.querySelectorAll('.e-list-item');
        const self: TreePane = this; // eslint-disable-line @typescript-eslint/no-this-alias -- EJ2 callback pattern
        for (let i: number = 0; i < items.length; i++) {
            const item: HTMLElement = items[i as number] as HTMLElement;
            const uid: string = item.getAttribute('data-uid') || '';
            const entry: TreePaneEntry | null = uid ? self.findEntry(uid) : null;
            if (!entry) {
                continue;
            }
            const listText: HTMLElement | null = item.querySelector(
                '.e-list-text'
            ) as HTMLElement | null;
            if (listText) {
                listText.innerHTML = '';
                listText.style.overflow = 'hidden';
                const tpl: HTMLElement = document.createElement('div');
                tpl.className = 'tree-node-template';
                tpl.setAttribute('data-node-id', entry.id);
                tpl.setAttribute('data-node-kind', entry.nodeKind);
                tpl.setAttribute(
                    'data-node-icon',
                    entry.icon ? '1' : ''
                );
                tpl.style.display = 'flex';
                tpl.style.pointerEvents = 'auto';
                tpl.style.alignItems = 'center';
                tpl.style.justifyContent = 'flex-start';
                tpl.style.gap = '8px';
                tpl.style.width = '100%';
                tpl.style.overflow = 'hidden';
                const iconSpan: HTMLElement = document.createElement('span');
                iconSpan.className = 'tree-node-icon';
                iconSpan.innerHTML = entry.icon || '';
                tpl.appendChild(iconSpan);
                const textSpan: HTMLElement = document.createElement('span');
                textSpan.className = 'e-tree-text';
                textSpan.textContent = entry.text || '';
                textSpan.style.flex = '1 1 auto';
                textSpan.style.minWidth = '0';
                textSpan.style.overflow = 'hidden';
                textSpan.style.whiteSpace = 'nowrap';
                textSpan.style.textOverflow = 'ellipsis';
                tpl.appendChild(textSpan);
                setTimeout(function (): void {
                    if (!textSpan) {
                        return;
                    }
                    const fullText: string = entry.text || '';
                    const truncated: boolean = textSpan.scrollWidth > textSpan.clientWidth;
                    if (truncated) {
                        textSpan.setAttribute('title', fullText);
                    } else {
                        textSpan.removeAttribute('title');
                    }
                }, 0);
                if (entry.nodeKind !== 'form') {
                    const actions: HTMLElement = document.createElement('span');
                    actions.className = 'tree-node-actions';
                    actions.style.flex = '0 0 0px';
                    actions.style.display = 'flex';
                    actions.style.gap = '6px';
                    actions.style.minWidth = '0';
                    actions.style.overflow = 'hidden';
                    actions.style.opacity = '0';
                    actions.style.pointerEvents = 'none';
                    actions.style.transition = 'opacity 120ms ease';
                    actions.style.width = '0';
                    let isHovered: boolean = false;
                    let hasFocus: boolean = false;
                    const updateActionsVisibility: () => void = (): void => {
                        const isVisible: boolean = isHovered || hasFocus;
                        actions.style.opacity = isVisible ? '1' : '0';
                        actions.style.pointerEvents = isVisible ? 'auto' : 'none';
                        actions.style.flex = isVisible ? '0 0 auto' : '0 0 0px';
                        actions.style.width = isVisible ? 'auto' : '0';
                    };
                    tpl.addEventListener('mouseenter', function (): void {
                        isHovered = true;
                        updateActionsVisibility();
                    });
                    tpl.addEventListener('mouseleave', function (): void {
                        isHovered = false;
                        updateActionsVisibility();
                    });
                    tpl.addEventListener('focusin', function (): void {
                        hasFocus = true;
                        updateActionsVisibility();
                    });
                    tpl.addEventListener('focusout', function (event: FocusEvent): void {
                        if (!event.relatedTarget || !tpl.contains(event.relatedTarget as Node)) {
                            hasFocus = false;
                            updateActionsVisibility();
                        }
                    });
                    const duplicateBtn: HTMLButtonElement =
                        document.createElement('button') as HTMLButtonElement;
                    duplicateBtn.setAttribute('type', 'button');
                    duplicateBtn.className = 'e-btn e-flat e-icon-btn';
                    duplicateBtn.setAttribute(
                        'aria-label',
                        this.l10n.getConstant('duplicate') || 'Duplicate'
                    );
                    duplicateBtn.setAttribute(
                        'title',
                        this.l10n.getConstant('duplicate') || 'Duplicate'
                    );
                    duplicateBtn.innerHTML = '<span class="e-icons e-copy"></span>';
                    duplicateBtn.style.pointerEvents = 'auto';
                    actions.appendChild(duplicateBtn);
                    const deleteBtn: HTMLButtonElement =
                        document.createElement('button') as HTMLButtonElement;
                    deleteBtn.setAttribute('type', 'button');
                    deleteBtn.className = 'e-btn e-flat e-icon-btn';
                    deleteBtn.setAttribute(
                        'aria-label',
                        this.l10n.getConstant('delete') || 'Delete'
                    );
                    deleteBtn.setAttribute(
                        'title',
                        this.l10n.getConstant('delete') || 'Delete'
                    );
                    deleteBtn.innerHTML = '<span class="e-icons e-trash"></span>';
                    deleteBtn.style.pointerEvents = 'auto';
                    actions.appendChild(deleteBtn);
                    tpl.appendChild(actions);
                    const duplicateNode: string = entry.id;
                    const stopTreeSelection: any = (e: Event): void => {
                        e.preventDefault();
                        e.stopImmediatePropagation();
                        e.stopPropagation();
                    };
                    duplicateBtn.addEventListener('mousedown', stopTreeSelection);
                    duplicateBtn.onclick = function (e: Event): void {
                        stopTreeSelection(e);
                        const node: BuilderFormNode | null =
                            self.findSchemaNode(duplicateNode);
                        if (node) {
                            self.props.onDuplicate(node as unknown as FormNode);
                        }
                    };
                    const deleteId: string = entry.id;
                    deleteBtn.addEventListener('mousedown', stopTreeSelection);
                    deleteBtn.onclick = function (e: Event): void {
                        stopTreeSelection(e);
                        self.props.onDelete(deleteId);
                    };
                }
                listText.appendChild(tpl);
            }
        }
    }

    private rebuildTree(): void {
        const treeHost: HTMLElement | null = this.element.querySelector(
            '.tree-pane-host'
        ) as HTMLElement | null;
        if (!treeHost) {
            return;
        } else {
            treeHost.style.width = '260px';
        }
        if (this.treeObj) {
            this.treeObj.destroy();
            this.treeObj = null;
        }
        treeHost.innerHTML = '';
        this.allEntries = this.buildTreeDataSource(this.nodes);
        const entries: TreePaneEntry[] = this.searchQuery && this.searchQuery.trim()
            ? this.filterEntries(this.allEntries, this.searchQuery.trim().toLowerCase())
            : this.allEntries;
        if (!entries.length) {
            return;
        }
        const rootEntry: TreePaneEntry = {
            id: '__formRoot__',
            text: this.formName,
            nodeKind: 'form',
            icon: '',
            expanded: true,
            children: entries
        };
        const self: TreePane = this; // eslint-disable-line @typescript-eslint/no-this-alias -- EJ2 callback pattern
        const fields: FieldsSettingsModel = {
            dataSource: [rootEntry as any],
            id: 'id',
            text: 'text',
            child: 'children',
            expanded: 'expanded',
            hasChildren: 'hasChildren',
            iconCss: ''
        };
        this.treeObj = new TreeView({
            fields: fields,
            enableRtl: this.props.enableRtl,
            nodeSelected: function (args: NodeSelectEventArgs): void {
                const el: HTMLElement = args.node as HTMLElement;
                if (!el) {
                    return;
                }
                const tpl: HTMLElement | null = el.querySelector(
                    '.tree-node-template'
                ) as HTMLElement | null;
                if (!tpl) {
                    return;
                }
                const kind: string = tpl.getAttribute('data-node-kind') || '';
                const id: string = tpl.getAttribute('data-node-id') || '';
                if (kind === 'form' || !id) {
                    self.treeObj.selectedNodes = [];
                    return;
                }
                self.props.onSelectNode(id, kind as TreePaneNodeKind);
            }
        });
        this.treeObj.appendTo(treeHost);
        treeHost.classList.add('tree-pane-host');
        this.wireNodeTemplates(treeHost);
        if (this.expanded) {
            this.treeObj.expandAll();
        } else {
            this.treeObj.collapseAll();
        }
    }

    private findEntry(nodeId: string): TreePaneEntry | null {
        const stack: TreePaneEntry[] = this.allEntries.slice();
        while (stack.length) {
            const entry: TreePaneEntry = stack.pop() as TreePaneEntry;
            if (entry.id === nodeId) {
                return entry;
            }
            if (entry.children) {
                stack.push(...(entry.children as TreePaneEntry[]));
            }
        }
        return null;
    }

    private findSchemaNode(nodeId: string): BuilderFormNode | null {
        const stack: BuilderFormNode[] = this.nodes.slice();
        while (stack.length) {
            const node: BuilderFormNode = stack.pop() as BuilderFormNode;
            if (!node) {
                continue;
            }
            if (node.id === nodeId) {
                return node;
            }
            if (node.children) {
                stack.push(...(node.children as BuilderFormNode[]));
            }
            const tabItems: any[] = (node as any).tabItems;
            if (tabItems) {
                for (let t: number = 0; t < tabItems.length; t++) {
                    if (tabItems[t as number] && tabItems[t as number].content) {
                        stack.push(...(tabItems[t as number].content as BuilderFormNode[]));
                    }
                }
            }
            const tableCells: any[][] = (node as any).tableCells;
            if (tableCells) {
                for (let r: number = 0; r < tableCells.length; r++) {
                    const row: any[] = tableCells[r as number] || [];
                    for (let c: number = 0; c < row.length; c++) {
                        const cell: any[] = row[c as number] || [];
                        stack.push(...(cell as BuilderFormNode[]));
                    }
                }
            }
        }
        return null;
    }

    private buildTreeDataSource(nodes: BuilderFormNode[]): TreePaneEntry[] {
        const build: (node: BuilderFormNode) => TreePaneEntry | null = (node: BuilderFormNode): TreePaneEntry | null => {
            if (!node || !node.id) {
                return null;
            }
            const type: string = String(node.type || '');
            const kind: TreePaneNodeKind = isPageNode(node)
                ? 'page'
                : isLayoutType(type)
                    ? 'layout'
                    : 'field';
            const entry: TreePaneEntry = {
                id: node.id,
                text: node.name || node.id,
                nodeKind: kind,
                icon: getIconMarkup(type) || '',
                expanded: this.expanded
            };
            const children: TreePaneEntry[] = [];
            if (node.children && node.children.length) {
                for (let i: number = 0; i < node.children.length; i++) {
                    const child: TreePaneEntry | null = build(
                        node.children[i as number] as BuilderFormNode
                    );
                    if (child) {
                        children.push(child);
                    }
                }
            }
            const tabItems: any[] = (node as any).tabItems;
            if (tabItems) {
                for (let t: number = 0; t < tabItems.length; t++) {
                    const content: any[] = tabItems[t as number]
                        ? tabItems[t as number].content || []
                        : [];
                    for (let c: number = 0; c < content.length; c++) {
                        const tabChild: TreePaneEntry | null = build(
                            content[c as number] as BuilderFormNode
                        );
                        if (tabChild) {
                            children.push(tabChild);
                        }
                    }
                }
            }
            const tableCells: any[][] = (node as any).tableCells;
            if (tableCells) {
                for (let r: number = 0; r < tableCells.length; r++) {
                    const row: any[] = tableCells[r as number] || [];
                    for (let cc: number = 0; cc < row.length; cc++) {
                        const cell: any[] = row[cc as number] || [];
                        for (let k: number = 0; k < cell.length; k++) {
                            const cellChild: TreePaneEntry | null = build(
                                cell[k as number] as BuilderFormNode
                            );
                            if (cellChild) {
                                children.push(cellChild);
                            }
                        }
                    }
                }
            }
            if (children.length) {
                entry.children = children;
            }
            return entry;
        };
        const out: TreePaneEntry[] = [];
        for (let i: number = 0; i < nodes.length; i++) {
            const entry: TreePaneEntry | null = build(nodes[i as number]);
            if (entry) {
                out.push(entry);
            }
        }
        return out;
    }

    private filterEntries(entries: TreePaneEntry[], search: string): TreePaneEntry[] {
        const out: TreePaneEntry[] = [];
        for (let i: number = 0; i < entries.length; i++) {
            const entry: TreePaneEntry = entries[i as number];
            const filteredChildren: TreePaneEntry[] = entry.children
                ? this.filterEntries(entry.children, search)
                : [];
            const selfMatches: boolean =
                (entry.text || '').toLowerCase().indexOf(search) >= 0;
            if (selfMatches || filteredChildren.length) {
                const copy: TreePaneEntry = Object.assign({}, entry);
                copy.children = filteredChildren.length ? filteredChildren : undefined;
                out.push(copy);
            }
        }
        return out;
    }
}
