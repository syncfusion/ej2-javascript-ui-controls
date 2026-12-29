import { BaseEventArgs, createElement, isNullOrUndefined } from '@syncfusion/ej2-base';
import { PdfiumTaskScheduler, TaskPriorityLevel } from '../base/pdfviewer-utlis';
import { PdfViewer, PdfViewerBase, LayerPrintState, PdfRenderer } from '../index';
import { BeforeOpenCloseMenuEventArgs, ContextMenu, DrawNodeEventArgs, MenuEventArgs, NodeCheckEventArgs, TreeView, DragAndDropEventArgs } from '@syncfusion/ej2-navigations';
import { Switch } from '@syncfusion/ej2-buttons';
import { Dialog } from '@syncfusion/ej2-popups';
import { DropDownList } from '@syncfusion/ej2-dropdowns';
import { PdfLayer, PdfLayerCollection, PdfLayerGroup } from '@syncfusion/ej2-pdf';

/**
 * Base node for the layer hierarchy.
 *
 */
export abstract class LayerNode {
    /**
     * Name of the layer or group displayed in the Layer panel.
     *
     * @default ''
     */
    public name: string = '';

    /**
     * Child layers and nested groups contained in this group.
     *
     * @default []
     */
    public layers: LayerNode[] = [];
}

/**
 * Represents a PDF layer in the layer hierarchy.
 */
export class Layer extends LayerNode {
    /**
     * Internal unique identifier.
     *
     * @default ''
     * @private
     */
    public layerId: string = '';

    /**
     * When true, the user cannot change the layer unless a higher permission allows it.
     *
     * @default false
     */
    public isLocked: boolean = false;

    /**
     * Screen visibility of the layer.
     *
     * @default false
     */
    public isVisible: boolean = false;

    /**
     * Print usage of the layer.
     *
     * @default LayerPrintState.alwaysPrint
     */
    public printState: LayerPrintState = LayerPrintState.AlwaysPrint;

    /**
     * Identifier of the radio group this layer belongs to. Empty string if none.
     * @default ''
     */
    public radioGroupId?: string = '';
}

/**
 * Represents a layer group in the layer hierarchy..
 */
export class LayerGroup extends LayerNode { }

/**
 * Event arguments for `layerAdded`.
 */
export interface LayerAddedEventArgs extends BaseEventArgs {
    /** The added layer or layer group. */
    layer: LayerNode;
    /** The parent node if added under a parent; otherwise, null. */
    parent: LayerNode | null;
}

/**
 * Event arguments for `layerRemoved`.
 */
export interface LayerRemovedEventArgs extends BaseEventArgs {
    /** The removed layer or layer group. */
    layer: LayerNode;
    /** Whether associated graphical content was removed. */
    removeGraphicalContent: boolean;
}

/**
 * Event arguments for `layerMoved`.
 */
export interface LayerMovedEventArgs extends BaseEventArgs {
    /** The moved layer. */
    layer: Layer;
    /** The target index within the destination collection. */
    targetIndex: number;
    /** The target parent group if moved into a group; otherwise, undefined. */
    targetParent?: LayerGroup;
}

/**
 * Event arguments for `layerVisibilityChanging`.
 */
export interface LayerVisibilityChangingEventArgs extends BaseEventArgs {
    /** The layer whose visibility is changing. */
    layer: Layer;
    /** The current visibility state. */
    currentVisibility: boolean;
    /** The new visibility state. */
    newVisibility: boolean;
    /** Set to true to cancel the visibility change. */
    cancel: boolean;
}

/**
 * Event arguments for `layerVisibilityChanged`.
 */
export interface LayerVisibilityChangedEventArgs extends BaseEventArgs {
    /** The layer whose visibility changed. */
    layer: Layer;
    /** The updated visibility state. */
    isVisible: boolean;
}

/**
 * Event arguments for `layerPropertyChanged`.
 */
export interface LayerPropertyChangedEventArgs extends BaseEventArgs {
    /** The layer whose properties were updated. */
    layer: Layer;
}

/**
 * The kind of node rendered in the layer tree.
 * `layer` renders a checkbox bound to the layer visibility.
 * `group` renders an expand/collapse icon only and acts as a container.
 * @private
 */
export type LayerNodeType = 'layer' | 'group';

/**
 * Tree data item produced from a layer for the layer tree view.
 * @private
 */
export type ILayerTreeData = {
    /**
     * Stable identifier used as the tree node id.
     */
    id: string;
    /**
     * Display text - the layer or group name exactly as loaded from the document.
     */
    name: string;
    /**
     * The kind of node - a layer or a group container.
     */
    nodeType: LayerNodeType;
    /**
     * Whether the node has child nodes. This drives the expand/collapse icon and
     * must be a boolean - mapping the child collection here makes every node
     * expandable.
     */
    hasChildren: boolean;
    /**
     * Whether the node is locked.
     */
    isLocked?: boolean;
    /**
     * Whether the node is checked in the tree.
     */
    isChecked?: boolean;
    /**
     * Child nodes.
     */
    child?: ILayerTreeData[];
    /**
     * The owning layer when the node is a layer node.
     */
    layer?: Layer;
    /**
     * Set when this layer belongs to a radio button group.
     */
    radioGroupId?: string;
}

/**
 * The kind of entry created by the Add Layer dialog.
 * @private
 */
export enum LayerCategory {
    /**
     * A regular optional-content layer with a visibility checkbox.
     */
    Layer = 'Layer',
    /**
     * A group node that acts as a container for other layers.
     */
    Group = 'Group'
}

/**
 * The `LayerView` module is used to handle layer view of PDF viewer.
 * @hidden
 */
export class LayerView {
    private pdfViewer: PdfViewer;
    private pdfViewerBase: PdfViewerBase;

    /**
     * Live projection of the document layers.
     */
    public layerCollection: LayerNode[] = [];
    private initialLayers: LayerNode[] = [];
    private editedLayers: Layer[] = [];
    private removedLayers: LayerNode[] = [];
    private addedLayers: LayerNode[] = [];
    private layerVisibilityListenerRegistered: boolean = false;
    private hiddenAnnotationLayerIds: string[] = [];
    private isInternalCheck: boolean = false;
    /** Empty-state element shown in the layer panel when the document has no layers. */
    private layerEmptyState: HTMLElement;
    /**
     * The DOM element that hosts the layer panel content.
     * @private
     */
    public layerView: HTMLElement;
    /**
     * Tree view that renders the layer hierarchy.
     */
    private treeObj: TreeView;
    /**
     * Context menu shown on right-click.
     */
    private layerContextMenuObj: ContextMenu;
    /**
     * The bound right-click handler, kept so it can be removed on destroy.
     */
    private layerContextMenuHandler: (e: MouseEvent) => void = null;
    /**
     * The id of the layer node currently being acted on by the context menu or
     * the property dialog.
     */
    private currentLayerNodeId: string = '';
    /**
     * The layer properties dialog.
     */
    private layerPropertiesDialog: Dialog;
    /**
     * The DropDownList for the print state in the property dialog.
     */
    private printStateDropDown: DropDownList;
    /**
     * The Switch for the locked state in the property dialog.
     */
    private lockedSwitch: Switch;
    /**
     * The Switch for the visibility state in the property dialog.
     */
    private visibilitySwitch: Switch;
    /**
     * The Add Layer dialog.
     */
    private addLayerDialog: Dialog;
    /**
     * The DropDownList that chooses between a layer and a group.
     */
    private layerCategoryDropDown: DropDownList;
    /**
     * @param {PdfViewer} pdfViewer - It describes about the pdfViewer
     * @param {PdfViewerBase} pdfViewerBase - It describes about the pdfViewerBase
     * @private
     */
    constructor(pdfViewer: PdfViewer, pdfViewerBase: PdfViewerBase) {
        this.pdfViewer = pdfViewer;
        this.pdfViewerBase = pdfViewerBase;
    }

    /**
     * Projects the layers of the loaded document into the layer collection.
     *
     * @private
     * @returns {void}
     */
    public loadLayers(): void {
        this.clearLayers();
        if (!this.pdfViewerBase.clientSideRendering) {
            return;
        }
        try {
            this.layerCollection = this.pdfViewer.pdfRendererModule.getLayers();
            this.initialLayers = this.cloneLayerNodes(this.layerCollection);
            if (this.layerCollection.length > 0) {
                this.updateAnnotationVisibility();
            }
            this.updateLayerButtonState();
            if (!isNullOrUndefined(this.treeObj)) {
                this.refreshLayerTree();
            }
        } catch (error) {
            this.layerCollection = [];
            this.pdfViewerBase.onControlError(500, error.message, 'Layers');
        }
    }

    /**
     * @private
     * @returns {void}
     */
    public clearLayers(): void {
        this.layerCollection = [];
        this.initialLayers = [];
        this.editedLayers = [];
        this.addedLayers = [];
        this.removedLayers = [];
        this.layerVisibilityListenerRegistered = false;
        this.updateLayerEmptyState();
    }

    /**
     * Gets the current layer collection.
     * @private
     * @returns {Layer[]} The layer collection.
     */
    public getEditLayers(): Layer[] {
        return this.editedLayers;
    }

    /**
     * Gets the collection of removed layers.
     * @private
     * @returns {Layer[]} The removed layers.
     */
    public getRemovedLayers(): LayerNode[] {
        return this.removedLayers;
    }

    /**
     * Returns the layers created after the document was loaded.
     * @private
     * @returns {LayerNode[]} Newly created layers.
     */
    public getLayers(): LayerNode[] {
        return this.layerCollection;
    }

    /**
     * Gets the collection of layers that were added through the panel.
     * @private
     * @returns {Layer[]} The newly added layers.
     */
    public getAddedLayers(): LayerNode[] {
        return this.addedLayers;
    }

    /**
     * Gets the collection of hidden annotation layers
     * @private
     * @returns {string[]} hidden annotation layers
     */
    public getHiddenAnnotationLayerIds(): string[] {
        return this.hiddenAnnotationLayerIds;
    }

    public addLayer(name: string, visible?: boolean): Layer;
    public addLayer(parent: LayerNode, name: string, visible?: boolean): Layer;
    /**
     * Creates a layer and appends it to the root layer collection or the specified parent.
     *
     * @param {string | LayerNode} parentOrName - Layer name when creating at the root level,
     * or the parent layer/group when creating a child layer.
     * @param {string | boolean} nameOrVisible - Layer name or visibility depending on the overload.
     * @param {boolean} [visible] - Visibility of the layer.
     * @returns {Layer} The newly created layer.
     */
    public addLayer(parentOrName: LayerNode | string, nameOrVisible?: string | boolean, visible: boolean = true): Layer {
        const layer: Layer = new Layer();
        let name: string;
        let parentNode: LayerNode = null;
        let parentPdfNode: PdfLayer | PdfLayerGroup = null;
        if (typeof parentOrName === 'string') {
            name = parentOrName;
            layer.isVisible = typeof nameOrVisible === 'boolean' ? nameOrVisible : true;
            this.layerCollection.push(layer);
        } else {
            parentNode = parentOrName;
            name = nameOrVisible as string;
            layer.isVisible = visible;
            parentNode.layers.push(layer);
        }
        layer.name = name;
        if (this.pdfViewer && this.pdfViewer.pdfRendererModule) {
            const renderer: PdfRenderer = this.pdfViewer.pdfRendererModule;
            const root: PdfLayerCollection = renderer.loadedDocument && renderer.loadedDocument.layers;
            if (parentNode && root) {
                if (parentNode instanceof Layer && parentNode.layerId) {
                    parentPdfNode = renderer.findPdfLayerById(root, parentNode.layerId);
                }
                else if (parentNode instanceof LayerGroup) {
                    parentPdfNode = renderer.findPdfGroupByName(root, parentNode.name);
                }
            }
            const newId: string = renderer.addLayerToDocument(layer.name, layer.isVisible, parentPdfNode);
            if (!isNullOrUndefined(newId)) {
                layer.layerId = newId;
            }
            this.addedLayers.push(layer);
        }
        if (!isNullOrUndefined(this.treeObj)) {
            this.refreshLayerTree();
        }
        this.pdfViewerBase.updateDocumentEditedProperty(true);
        const addedArgs: LayerAddedEventArgs = {
            layer: layer,
            parent: parentNode || null
        };
        this.pdfViewer.trigger('layerAdded', addedArgs);
        return layer;
    }

    public addGroup(name: string): LayerGroup;
    public addGroup(parent: LayerNode, name: string): LayerGroup;
    /**
     * Creates a layer group and appends it to the root layer collection or the specified parent.
     *
     * @param {string | LayerNode} parentOrName - Group name when creating at the root level,
     * or the parent layer/group when creating a child group.
     * @param {string} [name] - Name of the group.
     * @returns {LayerGroup} The newly created group.
     */
    public addGroup(parentOrName: LayerNode | string, name?: string): LayerGroup {
        const group: LayerGroup = new LayerGroup();
        let groupName: string;
        let parentNode: LayerNode = null;
        if (typeof parentOrName === 'string') {
            groupName = parentOrName;
            this.layerCollection.push(group);
        } else {
            parentNode = parentOrName;
            groupName = name;
            parentNode.layers.push(group);
        }
        group.name = groupName;
        group.layers = [];
        this.addedLayers.push(group);
        if (!isNullOrUndefined(this.treeObj)) {
            this.refreshLayerTree();
        }
        this.pdfViewerBase.updateDocumentEditedProperty(true);
        const addedArgs: LayerAddedEventArgs = {
            layer: group,
            parent: parentNode || null
        };
        this.pdfViewer.trigger('layerAdded', addedArgs);
        return group;
    }

    /**
     * Updates the specified layer and tracks it as modified.
     *
     * @param {Layer} layer - The layer to update.
     * @returns {void}
     */
    public edit(layer: Layer): void {
        if (isNullOrUndefined(layer)) {
            return;
        }
        const existingLayer: Layer | null = this.findLayerById(
            this.layerCollection,
            layer.layerId
        );
        if (!existingLayer) {
            return;
        }
        const editedLayer: Layer | undefined = this.findEditedLayer(layer.layerId);
        if (editedLayer === undefined) {
            this.editedLayers.push(layer);
        }
        if (!isNullOrUndefined(layer.radioGroupId) && layer.radioGroupId !== '') {
            this.updateRadioGroupSiblings(this.layerCollection, layer.radioGroupId, layer.layerId, !layer.isVisible);
        }
        this.applyLayerVisibility();
        this.pdfViewerBase.updateDocumentEditedProperty(true);
        if (!isNullOrUndefined(this.treeObj)) {
            this.syncCheckedNodes();
        }
        const propertyChangedArgs: LayerPropertyChangedEventArgs = {
            layer: layer
        };
        this.pdfViewer.trigger('layerPropertyChanged', propertyChangedArgs);
    }

    /**
     * Updates visibility of all sibling layers in the same radio group and tracks them as edited.
     * @param {LayerNode[]} nodes - Nodes to search.
     * @param {string} radioGroupId - Layer identifier.
     * @param {string} currentLayerId - layer id
     * @param {boolean} isVisible - layer visibility
     * @returns {void}
     * @private
     */
    private updateRadioGroupSiblings(nodes: LayerNode[], radioGroupId: string, currentLayerId: string, isVisible: boolean): void {
        if (isNullOrUndefined(nodes)) {
            return;
        }
        for (const node of nodes) {
            if (isNullOrUndefined(node)) {
                continue;
            }
            if (node instanceof Layer) {
                if (node.radioGroupId === radioGroupId && node.layerId !== currentLayerId) {
                    if (node.isVisible === true) {
                        node.isVisible = false;
                        if (this.findEditedLayer(node.layerId) === undefined) {
                            this.editedLayers.push(node);
                        }
                    }
                }
            }
            if (node.layers && node.layers.length > 0) {
                this.updateRadioGroupSiblings(node.layers, radioGroupId, currentLayerId, isVisible);
            }
        }
    }

    /**
     * Finds a layer by its identifier. A group is never returned, because an
     * annotation is always bound to a layer of the document.
     *
     * @param {LayerNode[]} nodes - Nodes to search.
     * @param {string} layerId - Layer identifier.
     * @returns {Layer | null} The matching layer; otherwise, null.
     *
     * @private
     */
    private findLayerById(nodes: LayerNode[], layerId: string): Layer | null {
        if (isNullOrUndefined(nodes) || isNullOrUndefined(layerId)) {
            return null;
        }
        for (const node of nodes) {
            if (isNullOrUndefined(node)) {
                continue;
            }
            if (node instanceof Layer) {
                if (node.layerId === layerId) {
                    return node;
                }
            } else {
                const child: Layer | null = this.findLayerById(node.layers, layerId);
                if (!isNullOrUndefined(child)) {
                    return child;
                }
            }
        }
        return null;
    }

    /**
     * Finds a modified layer.
     *
     * @param {string} layerId - Layer identifier.
     * @returns {Layer | undefined} The matching edited layer.
     *
     * @private
     */
    private findEditedLayer(layerId: string): Layer | undefined {
        return this.editedLayers.find(
            (layer: Layer) => layer.layerId === layerId
        );
    }

    /**
     * Collects the names of every hidden layer in the layer tree, root and nested.
     *
     * @returns {string[]} Names of every hidden layer.
     */
    private collectHiddenLayerNames(): string[] {
        const names: string[] = [];
        this.collectHiddenLayerNamesIn(this.layerCollection, names);
        return names;
    }

    /**
     * Only the layers of the document are collected.
     *
     * @param {LayerNode[]} nodes - Nodes to walk.
     * @param {string[]} output - Accumulator.
     * @returns {void}
     */
    private collectHiddenLayerNamesIn(nodes: LayerNode[], output: string[]): void {
        if (isNullOrUndefined(nodes) || nodes.length === 0) {
            return;
        }
        for (const node of nodes) {
            if (isNullOrUndefined(node)) {
                continue;
            }
            if (node instanceof LayerGroup) {
                this.collectHiddenLayerNamesIn(node.layers, output);
                continue;
            }
            if (node instanceof Layer && !node.isVisible && !isNullOrUndefined(node.name)) {
                output.push(node.name);
            }
            if (node instanceof Layer && node.layers.length > 0) {
                this.collectHiddenLayerNamesIn(node.layers, output);
            }
        }
    }

    /**
     * Pushes the current layer visibility into the worker and re-renders the
     * affected pages once the worker confirms the change.
     *
     * @private
     * @returns {void}
     */
    public applyLayerVisibility(): void {
        const hiddenLayers: string[] = this.collectHiddenLayerNames();
        hiddenLayers.push(
            ...this.removedLayers.map((item: LayerNode) => item.name)
        );
        this.updateAnnotationVisibility();
        this.refreshAnnotationsForLayerVisibility();
        const runner: PdfiumTaskScheduler = this.pdfViewerBase.pdfViewerRunner;
        if (!this.layerVisibilityListenerRegistered && runner) {
            runner.onMessage(
                'layerVisibilityChanged',
                (event: any): void => {
                    if (event.data.requestId !== 'layer-visibility-change') {
                        return;
                    }
                    this.pdfViewerBase.refreshPagesForLayerVisibility();
                });
            this.layerVisibilityListenerRegistered = true;
        }
        if (runner) {
            runner.addTask({
                message: 'setLayerVisibility',
                hiddenLayers: hiddenLayers,
                requestId: 'layer-visibility-change'
            }, TaskPriorityLevel.High);
        }
    }

    /**
     * Update the annotation layer visibility.
     * @private
     * @returns {void}
     */
    private updateAnnotationVisibility(): void {
        this.hiddenAnnotationLayerIds = [];
        for (const annotation of this.pdfViewer.annotations) {
            if (annotation.layer) {
                const layer: Layer | null = this.findLayerById(
                    this.layerCollection,
                    annotation.layer
                );
                if (layer && !layer.isVisible) {
                    this.hiddenAnnotationLayerIds.push(annotation.annotationId);
                }
            }
        }
    }

    /**
     * Removes the specified layer or group instance.
     *
     * @param {LayerNode} node - The layer or group to remove.
     * @param {boolean} removeGraphicalContent - Removes the associated graphical content when true.
     * @returns {void}
     */
    public remove(node: LayerNode, removeGraphicalContent: boolean = false): void {
        if (this.layerCollection.length === 0 || !node) {
            return;
        }
        const info: { collection: LayerNode[]; index: number } | null =
            this.findNodeCollection(this.layerCollection, node);
        if (!info) {
            return;
        }
        this.clearAnnotationsFromRemovedLayer(node);
        info.collection.splice(info.index, 1);
        if (removeGraphicalContent) {
            this.removedLayers.push(node);
            this.applyLayerVisibility();
        }
        if (!isNullOrUndefined(this.treeObj)) {
            this.refreshLayerTree();
        }
        this.pdfViewerBase.updateDocumentEditedProperty(true);
        const removedArgs: LayerRemovedEventArgs = {
            layer: node,
            removeGraphicalContent: removeGraphicalContent
        };
        this.pdfViewer.trigger('layerRemoved', removedArgs);
    }

    /**
     * Finds a node by its name. The node is either a layer or a group.
     *
     * @param {LayerNode[]} nodes - Nodes to search.
     * @param {string} name - Name of the node.
     * @returns {LayerNode | null} The matching node; otherwise, null.
     */
    private findNodeByName(nodes: LayerNode[], name: string): LayerNode | null {
        if (isNullOrUndefined(nodes) || isNullOrUndefined(name)) {
            return null;
        }
        for (const node of nodes) {
            if (isNullOrUndefined(node)) {
                continue;
            }
            if (node.name === name) {
                return node;
            }
            const child: LayerNode | null = this.findNodeByName(node.layers, name);
            if (!isNullOrUndefined(child)) {
                return child;
            }
        }
        return null;
    }

    /**
     * Removes the layer at the zero-based collection index.
     *
     * @param {number} index - Index of the layer to remove.
     * @param {boolean} removeGraphicalContent - Removes graphical content when true.
     * @returns {void}
     */
    public removeAt(index: number, removeGraphicalContent: boolean = false): void {
        if (index < 0 || index >= this.layerCollection.length) {
            return;
        }
        // eslint-disable-next-line security/detect-object-injection
        const layer: LayerNode = this.layerCollection[index];
        this.clearAnnotationsFromRemovedLayer(layer);
        this.layerCollection.splice(index, 1);
        if (removeGraphicalContent) {
            this.removedLayers.push(layer);
            this.applyLayerVisibility();
        }
        if (!isNullOrUndefined(this.treeObj)) {
            this.refreshLayerTree();
        }
        this.pdfViewerBase.updateDocumentEditedProperty(true);
        const removedArgs: LayerRemovedEventArgs = {
            layer: layer,
            removeGraphicalContent: removeGraphicalContent
        };
        this.pdfViewer.trigger('layerRemoved', removedArgs);
    }

    /**
     * Moves a layer to the specified index.
     *
     * @param {Layer} layer - Layer to move.
     * @param {number} targetIndex - Destination index.
     * @param {Layer} [targetParent] - Destination parent layer.
     * @returns {void}
     */
    public move(layer: Layer, targetIndex: number, targetParent?: LayerGroup): void {
        if (isNullOrUndefined(layer) || !Number.isInteger(targetIndex)) {
            return;
        }
        if (!isNullOrUndefined(targetParent) && !(targetParent instanceof LayerGroup)) {
            return;
        }
        const sourceInfo: { collection: LayerNode[]; index: number } | null =
            this.findNodeCollection(this.layerCollection, layer);
        if (!sourceInfo) {
            return;
        }
        sourceInfo.collection.splice(sourceInfo.index, 1);
        const destinationCollection: LayerNode[] = targetParent ?
            targetParent.layers : this.layerCollection;
        const clampedTarget: number = Math.max(0, Math.min(targetIndex, destinationCollection.length));
        destinationCollection.splice(clampedTarget, 0, layer);
        if (!isNullOrUndefined(this.treeObj)) {
            this.refreshLayerTree();
        }
        this.pdfViewerBase.updateDocumentEditedProperty(true);
        const movedArgs: LayerMovedEventArgs = {
            layer: layer,
            targetIndex: targetIndex,
            targetParent: targetParent
        };
        this.pdfViewer.trigger('layerMoved', movedArgs);
    }

    /**
     * Finds the collection that contains the specified node.
     *
     * @param {LayerNode[]} nodes - Nodes to search.
     * @param {LayerNode} targetNode - Target node.
     * @returns {{ collection: LayerNode[], index: number } | null} - return the collection
     */
    private findNodeCollection(nodes: LayerNode[], targetNode: LayerNode): { collection: LayerNode[], index: number } | null {
        if (isNullOrUndefined(nodes) || isNullOrUndefined(targetNode)) {
            return null;
        }
        const index: number = nodes.indexOf(targetNode);
        if (index !== -1) {
            return {
                collection: nodes,
                index: index
            };
        }
        for (const node of nodes) {
            if (node instanceof LayerGroup && node.layers.length > 0) {
                const result: { collection: LayerNode[], index: number } | null =
                    this.findNodeCollection(node.layers, targetNode);
                if (!isNullOrUndefined(result)) {
                    return result;
                }
            }
        }
        return null;
    }

    /**
     * Removes all layers.
     * @returns {void}
     */
    public clear(): void {
        this.removedLayers.push(...this.layerCollection);
        this.layerCollection = [];
        this.addedLayers = [];
        this.editedLayers = [];
        this.applyLayerVisibility();
        if (!isNullOrUndefined(this.treeObj)) {
            this.refreshLayerTree();
        }
        this.pdfViewerBase.updateDocumentEditedProperty(true);
    }

    /**
     * Enables or disables the layer view icon based on whether the loaded document
     *
     * @private
     * @returns {void}
     */
    private updateLayerButtonState(): void {
        if (!this.pdfViewerBase.navigationPane) {
            return;
        }
        this.pdfViewerBase.navigationPane.enableLayerButton();
    }

    /**
     * Creates the container that hosts the layer panel content and appends it to
     * the navigation pane's side bar content.
     *
     * @private
     * @returns {void}
     */
    public createLayerContainer(): void {
        if (!isNullOrUndefined(this.layerView)) {
            return;
        }
        this.layerView = createElement('div', { id: this.pdfViewer.element.id + '_layer_view', className: 'e-pv-layer-view' });
        this.layerView.setAttribute('tabindex', '0');
        this.layerView.setAttribute('role', 'navigation');
        const sideBarContent: HTMLElement = this.pdfViewerBase.navigationPane ?
            this.pdfViewerBase.navigationPane.sideBarContent : null;
        if (!isNullOrUndefined(sideBarContent)) {
            sideBarContent.appendChild(this.layerView);
        }
        this.createLayerEmptyState();
    }

    /**
     * Creates the empty-state element shown in the layer panel when the
     * document has no layers.
     *
     * @private
     * @returns {void}
     */
    private createLayerEmptyState(): void {
        if (!isNullOrUndefined(this.layerEmptyState) || isNullOrUndefined(this.layerView)) {
            return;
        }
        const emptyState: HTMLElement = createElement('div', {
            className: 'e-pv-layer-empty-state',
            attrs: { 'aria-live': 'polite', 'role': 'status' }
        });
        const text: HTMLElement = createElement('span', {
            className: 'e-pv-layer-empty-text'
        });
        text.textContent = this.pdfViewer.localeObj.getConstant('No layers available');
        emptyState.appendChild(text);
        this.layerView.appendChild(emptyState);
        this.layerEmptyState = emptyState;
    }

    /**
     * Toggles the empty-state placeholder and the tree based on whether the
     * layer collection has nodes.
     *
     * @private
     * @returns {void}
     */
    private updateLayerEmptyState(): void {
        if (isNullOrUndefined(this.layerEmptyState)) {
            return;
        }
        const hasLayers: boolean = !isNullOrUndefined(this.layerCollection) && this.layerCollection.length > 0;
        this.layerEmptyState.style.display = hasLayers ? 'none' : 'flex';
    }

    /**
     * Renders the layer panel content and the layer tree.
     *
     * @private
     * @returns {void}
     */
    public renderLayerContent(): void {
        if (isNullOrUndefined(this.layerView)) {
            this.createLayerContainer();
        }
        if (isNullOrUndefined(this.layerView)) {
            return;
        }
        this.layerView.style.display = 'block';
        if (isNullOrUndefined(this.treeObj)) {
            this.createLayerTree();
        } else {
            this.refreshLayerTree();
        }
        this.updateLayerEmptyState();
    }

    /**
     * Creates the tree view that renders the layer hierarchy.
     *
     * @private
     * @returns {void}
     */
    private createLayerTree(): void {
        const layerTreeData: ILayerTreeData[] = this.buildLayerTreeData(this.layerCollection);
        this.treeObj = new TreeView({
            fields: {
                dataSource: layerTreeData,
                id: 'id',
                text: 'name',
                child: 'child',
                hasChildren: 'hasChildren',
                isChecked: 'isChecked'
            },
            showCheckBox: true,
            autoCheck: true,
            checkOnClick: false,
            allowDragAndDrop: true,
            nodeChecked: this.nodeChecked.bind(this),
            nodeDragging: this.onLayerNodeDragging.bind(this),
            nodeDragStop: this.onLayerNodeDragStop.bind(this),
            nodeDropped: this.onLayerNodeDropped.bind(this),
            drawNode: this.layerPanelBeforeOpen.bind(this)
        });
        this.treeObj.isStringTemplate = true;
        if (this.pdfViewer.enableRtl) {
            this.treeObj.enableRtl = true;
        }
        this.treeObj.appendTo(this.layerView);
        this.createLayerContextMenu();
        this.updateDisabledNodes();
    }

    /**
     * Converts the layer collection into the hierarchical data consumed by the tree view.
     *
     * @param {LayerNode[]} layers - Nodes to convert.
     * @returns {ILayerTreeData[]} The hierarchical tree data.
     *
     * @private
     */
    private buildLayerTreeData(layers: LayerNode[]): ILayerTreeData[] {
        const treeData: ILayerTreeData[] = [];
        if (isNullOrUndefined(layers)) {
            return treeData;
        }
        for (let i: number = 0; i < layers.length; i++) {
            // eslint-disable-next-line security/detect-object-injection
            const node: LayerNode = layers[i];
            if (isNullOrUndefined(node)) {
                continue;
            }
            const childData: ILayerTreeData[] = this.buildLayerTreeData(node.layers);
            if (node instanceof LayerGroup) {
                treeData.push({
                    id: this.getLayerNodeId(node, i),
                    name: node.name,
                    nodeType: 'group',
                    hasChildren: childData.length > 0,
                    child: childData
                });
                continue;
            }
            else if (node instanceof Layer) {
                treeData.push({
                    id: this.getLayerNodeId(node, i),
                    name: node.name,
                    nodeType: 'layer',
                    hasChildren: childData.length > 0,
                    isLocked: node.isLocked,
                    isChecked: node.isVisible,
                    child: childData,
                    layer: node,
                    radioGroupId: node.radioGroupId || undefined
                });
            }
        }
        return treeData;
    }

    /**
     * Returns the identifier used for a node of the layer tree.
     *
     * @param {LayerNode} node - The node to identify.
     * @param {number} index - Position of the node in its collection.
     * @returns {string} The identifier of the node.
     * @private
     */
    private getLayerNodeId(node: LayerNode, index: number): string {
        if (node instanceof Layer && !isNullOrUndefined(node.layerId) && node.layerId !== '') {
            return node.layerId;
        }
        return 'pv_group_' + index;
    }

    /**
     * Synchronizes the checked state of the tree nodes with the layer visibility.
     *
     * @private
     * @returns {void}
     */
    private syncCheckedNodes(): void {
        if (isNullOrUndefined(this.treeObj)) {
            return;
        }
        const checkedIds: string[] = [];
        const uncheckedIds: string[] = [];
        this.collectAllNodeCheckStates(this.layerCollection, checkedIds, uncheckedIds);
        this.isInternalCheck = true;
        try {
            if (uncheckedIds.length > 0) {
                this.treeObj.uncheckAll(uncheckedIds);
            }
            if (checkedIds.length > 0) {
                this.treeObj.checkAll(checkedIds);
            }
        } finally {
            this.isInternalCheck = false;
        }
    }

    /**
     * Collects the identifiers of the checked nodes of the tree.
     *
     * @param {LayerNode[]} nodes - Nodes to walk.
     * @param {string[]} checkedIds - Accumulator of checked node identifiers.
     * @param {string[]} uncheckedIds - Accumulator of unchecked node identifiers.
     * @private
     * @returns {void}
     */
    private collectAllNodeCheckStates(nodes: LayerNode[], checkedIds: string[], uncheckedIds: string[]): void {
        if (isNullOrUndefined(nodes)) {
            return;
        }
        let index: number = 0;
        for (const node of nodes) {
            if (isNullOrUndefined(node)) {
                index++;
                continue;
            }
            if (node instanceof Layer) {
                const nodeId: string = this.getLayerNodeId(node, index);
                if (node.isVisible) {
                    checkedIds.push(nodeId);
                } else {
                    uncheckedIds.push(nodeId);
                }
            }
            if (node.layers && node.layers.length > 0) {
                this.collectAllNodeCheckStates(node.layers, checkedIds, uncheckedIds);
            }
            index++;
        }
    }

    /**
     * Refreshes the layer tree from the current layer collection.
     *
     * @private
     * @returns {void}
     */
    private refreshLayerTree(): void {
        if (isNullOrUndefined(this.treeObj)) {
            this.createLayerTree();
            return;
        }
        const layerTreeData: ILayerTreeData[] = this.buildLayerTreeData(this.layerCollection);
        this.treeObj.fields.dataSource = layerTreeData;
        this.treeObj.refresh();
        this.updateLayerEmptyState();
        this.updateDisabledNodes();
        this.syncCheckedNodes();
    }

    /**
     * Gets the layer tree data for a tree node element.
     *
     * @param {HTMLElement} node - Tree node element.
     * @returns {ILayerTreeData | null} Associated layer tree data or null.
     * @private
     */
    private getTreeNodeData(node: HTMLElement): ILayerTreeData | null {
        if (isNullOrUndefined(node)) {
            return null;
        }
        const id: string = node.getAttribute('data-uid');
        const data: { [key: string]: Object } = this.treeObj.getTreeData(id)[0] as { [key: string]: Object };
        return data as ILayerTreeData;
    }

    /**
     * Handles dragging of layer tree nodes.
     *
     * @param {DragAndDropEventArgs} args - Drag-and-drop event data.
     * @returns {void}
     * @private
     */
    private onLayerNodeDragging(args: DragAndDropEventArgs): void {
        const draggedData: ILayerTreeData = this.getTreeNodeData(args.draggedNode as HTMLElement);
        const targetData: ILayerTreeData = args.droppedNode ? this.getTreeNodeData(args.droppedNode as HTMLElement) : null;
        // Groups cannot move
        if (draggedData && draggedData.nodeType === 'group') {
            args.dropIndicator = 'e-no-drop';
            return;
        }
        if (targetData) {
            // Layer cannot become child of another Layer
            if (targetData.nodeType === 'layer' && args.dropIndicator === 'e-drop-in') {
                args.dropIndicator = 'e-no-drop';
                return;
            }
        }
    }

    /**
     * Handles drag stop of layer tree nodes.
     *
     * @param {DragAndDropEventArgs} args - Drag-and-drop event data.
     * @returns {void}
     * @private
     */
    private onLayerNodeDragStop(args: DragAndDropEventArgs): void {
        const draggedData: ILayerTreeData =
            this.getTreeNodeData(args.draggedNode as HTMLElement);
        const targetData: ILayerTreeData =
            args.droppedNode ?
                this.getTreeNodeData(args.droppedNode as HTMLElement) :
                null;
        // Do not allow moving groups
        if (draggedData && draggedData.nodeType === 'group') {
            args.cancel = true;
            return;
        }
        if (targetData) {
            // Layer -> Layer child not allowed
            if (targetData.nodeType === 'layer' && args.dropIndicator === 'e-no-drop') {
                args.cancel = true;
                return;
            }
        }
    }

    /**
     * Handles dropped of layer tree nodes.
     *
     * @param {DragAndDropEventArgs} args - Drag-and-drop event data.
     * @returns {void}
     * @private
     */
    private onLayerNodeDropped(args: DragAndDropEventArgs): void {
        const draggedData: ILayerTreeData = this.getTreeNodeData(args.draggedNode as HTMLElement);
        if (isNullOrUndefined(draggedData)) {
            return;
        }
        const targetLayer: Layer = this.findLayerById(this.layerCollection, draggedData.id);
        const treeData: ILayerTreeData[] = this.treeObj.getTreeData() as ILayerTreeData[];
        const nodeInfo: { parent: ILayerTreeData; index: number } = this.findNodeInfo(treeData, draggedData.id);
        if (isNullOrUndefined(nodeInfo)) {
            return;
        }
        if (!isNullOrUndefined(nodeInfo.parent)) {
            const targetParent: LayerNode = this.findNodeByName(this.layerCollection, nodeInfo.parent.name);
            this.move(targetLayer, nodeInfo.index, targetParent);
        }
        else {
            this.move(targetLayer, nodeInfo.index);
        }
    }

    /**
     * Finds the parent and index of a node in the layer tree.
     *
     * @param {ILayerTreeData[]} nodes - Tree nodes to search.
     * @param {string} targetId - Target node ID.
     * @param {ILayerTreeData} [parent=null] - Parent node.
     * @returns {Object|null} Parent and index information, or null if not found.
     * @private
     */
    private findNodeInfo(nodes: ILayerTreeData[], targetId: string, parent: ILayerTreeData = null):
    { parent: ILayerTreeData; index: number } | null {
        if (!nodes || nodes.length === 0) {
            return null;
        }
        for (let i: number = 0; i < nodes.length; i++) {
            // eslint-disable-next-line security/detect-object-injection
            const node: ILayerTreeData = nodes[i];
            if (node.id === targetId) {
                return { parent, index: i };
            }
            if (node.child && node.child.length > 0) {
                const result: { parent: ILayerTreeData; index: number } = this.findNodeInfo(node.child, targetId, node);
                if (result) {
                    return result;
                }
            }
        }
        return null;
    }

    /**
     * Handles the check state change of a layer node and updates the layer visibility.
     *
     * @param {NodeCheckEventArgs} args - The check event arguments.
     *
     * @private
     * @returns {void}
     */
    private nodeChecked(args: NodeCheckEventArgs): void {
        if (this.isInternalCheck) {
            return;
        }
        if (isNullOrUndefined(args) || isNullOrUndefined(args.node)) {
            return;
        }
        const nodeId: string =  String(args.data[0].id);
        const nodeData: ILayerTreeData | null = this.findLayerTreeDataById(nodeId);
        if (isNullOrUndefined(nodeData) || nodeData.nodeType === 'group') {
            return;
        }
        const layer: Layer = nodeData.layer;
        if (isNullOrUndefined(layer)) {
            return;
        }
        const isChecked: boolean = args.action === 'check';
        this.applyLayerVisibilityState(layer, isChecked);
    }

    /**
     * Finds the tree data of a layer node by its tree node identifier.
     *
     * @param {string} nodeId - The tree node identifier.
     * @returns {ILayerTreeData | null} The matching tree data; otherwise, null.
     *
     * @private
     */
    private findLayerTreeDataById(nodeId: string): ILayerTreeData | null {
        if (isNullOrUndefined(nodeId)) {
            return null;
        }
        const treeData: ILayerTreeData[] = this.buildLayerTreeData(this.layerCollection);
        return this.findLayerTreeDataIn(treeData, nodeId);
    }

    /**
     * Searches the tree data recursively for the node with the given identifier.
     *
     * @param {ILayerTreeData[]} nodes - The nodes to search.
     * @param {string} nodeId - The tree node identifier.
     * @returns {ILayerTreeData | null} The matching tree data; otherwise, null.
     *
     * @private
     */
    private findLayerTreeDataIn(nodes: ILayerTreeData[], nodeId: string): ILayerTreeData | null {
        for (const node of nodes) {
            if (node.id === nodeId) {
                return node;
            }
            if (!isNullOrUndefined(node.child) && node.child.length > 0) {
                const result: ILayerTreeData | null = this.findLayerTreeDataIn(node.child, nodeId);
                if (!isNullOrUndefined(result)) {
                    return result;
                }
            }
        }
        return null;
    }


    /**
     * Updates the visibility of the specified layer and its children and applies
     * the change to the document.
     *
     * @param {Layer} layer - The layer whose visibility changed.
     * @param {boolean} isVisible - The new visibility state.
     *
     * @private
     * @returns {void}
     */
    private applyLayerVisibilityState(layer: Layer, isVisible: boolean): void {
        const changingArgs: LayerVisibilityChangingEventArgs = {
            layer: layer,
            currentVisibility: layer.isVisible,
            newVisibility: isVisible,
            cancel: false
        };
        this.pdfViewer.trigger('layerVisibilityChanging', changingArgs);
        if (changingArgs.cancel) {
            return;
        }
        if (layer.isLocked) {
            return;
        }
        layer.isVisible = isVisible;
        this.setChildLayerVisibility(layer, isVisible);
        this.edit(layer);
        const changedArgs: LayerVisibilityChangedEventArgs = {
            layer: layer,
            isVisible: layer.isVisible
        };
        this.pdfViewer.trigger('layerVisibilityChanged', changedArgs);
    }

    /**
     * Applies the visibility state to the child layers of the specified layer.
     *
     * @param {Layer} layer - The parent layer.
     * @param {boolean} isVisible - The visibility state to apply.
     * @returns {void}
     * @private
     */
    private setChildLayerVisibility(layer: Layer, isVisible: boolean): void {
        if (isNullOrUndefined(layer.layers) || layer.layers.length === 0) {
            return;
        }
        for (const child of layer.layers) {
            if (isNullOrUndefined(child)) {
                continue;
            }
            (child as Layer).isVisible = isVisible;
            this.setChildLayerVisibility(child as Layer, isVisible);
        }
    }

    /**
     * Marks the layer as modified so the change is persisted on save.
     *
     * @param {Layer} layer - The modified layer.
     * @returns {void}
     * @private
     */
    private trackEditedLayer(layer: Layer): void {
        if (isNullOrUndefined(layer)) {
            return;
        }
        if (isNullOrUndefined(this.findEditedLayer(layer.layerId))) {
            this.editedLayers.push(layer);
        }
    }

    /**
     * Applies the disabled state to the locked layer nodes and removes it from
     * the editable ones.
     *
     * @private
     * @returns {void}
     */
    private updateDisabledNodes(): void {
        if (isNullOrUndefined(this.treeObj)) {
            return;
        }
        const disabledIds: string[] = [];
        const enabledIds: string[] = [];
        this.collectNodeStates(this.layerCollection, disabledIds, enabledIds);
        if (disabledIds.length > 0) {
            this.treeObj.disableNodes(disabledIds);
        }
        if (enabledIds.length > 0) {
            this.treeObj.enableNodes(enabledIds);
        }
    }

    /**
     * Collects the identifiers of the disabled and enabled nodes of the tree.
     *
     * @param {LayerNode[]} layers - Nodes to walk.
     * @param {string[]} disabledIds - Accumulator of disabled node identifiers.
     * @param {string[]} enabledIds - Accumulator of enabled node identifiers.
     * @private
     * @returns {void}
     */
    private collectNodeStates(layers: LayerNode[], disabledIds: string[], enabledIds: string[]): void {
        if (isNullOrUndefined(layers)) {
            return;
        }
        let index: number = 0;
        for (const node of layers) {
            if (isNullOrUndefined(node)) {
                index++;
                continue;
            }
            const nodeId: string = this.getLayerNodeId(node, index);
            if (node instanceof Layer) {
                if (node.isLocked) {
                    disabledIds.push(nodeId);
                } else {
                    enabledIds.push(nodeId);
                }
            } else {
                enabledIds.push(nodeId);
            }
            this.collectNodeStates(node.layers, disabledIds, enabledIds);
            index++;
        }
    }

    /**
     * Applies the node level presentation for a layer node - the node kind class,
     * the locked state, the checkbox for group nodes and the title alignment.
     *
     * @param {DrawNodeEventArgs} args - The draw node event arguments.
     *
     * @private
     * @returns {void}
     */
    private layerPanelBeforeOpen(args: DrawNodeEventArgs): void {
        if (isNullOrUndefined(args) || isNullOrUndefined(args.node)) {
            return;
        }
        const nodeData: ILayerTreeData = args.nodeData as ILayerTreeData;
        if (isNullOrUndefined(nodeData)) {
            return;
        }
        const textElement: HTMLElement = args.node.querySelector(':scope > div.e-text-content') as HTMLElement;
        if (isNullOrUndefined(textElement)) {
            return;
        }
        const checkBoxElement: HTMLElement = textElement.querySelector(':scope > div.e-treeview-checkbox') as HTMLElement;
        const level: number = parseInt(args.node.getAttribute('aria-level'), 10);
        const hasChildren: boolean = nodeData.hasChildren === true;
        args.node.classList.add('e-pv-layer-node');
        if (level <= 1) {
            args.node.classList.add('e-pv-layer-single');
        } else {
            args.node.classList.add('e-pv-layer-nested');
            if (hasChildren) {
                args.node.classList.add('e-pv-layer-parent');
            } else {
                args.node.classList.add('e-pv-layer-child');
            }
        }
        if (hasChildren) {
            args.node.classList.add('e-pv-layer-has-children');
        }

        if (nodeData.nodeType === 'group') {
            if (!isNullOrUndefined(checkBoxElement)) {
                checkBoxElement.style.display = 'none';
            }
            args.node.classList.add('e-pv-layer-group');
            textElement.classList.add('e-pv-layer-group-title');
            return;
        }
        if (nodeData.isLocked) {
            args.node.classList.add('e-pv-layer-locked');
            if (!isNullOrUndefined(checkBoxElement)) {
                checkBoxElement.setAttribute('aria-disabled', 'true');
            }
        }
        textElement.classList.add('e-pv-layer-title');
    }

    /**
     * Creates the layer context menu and wires the right-click handling for the
     * layer panel. TreeView does not expose a right-click event, so the standard
     * DOM contextmenu event is used instead.
     *
     * @private
     * @returns {void}
     */
    private createLayerContextMenu(): void {
        if (!isNullOrUndefined(this.layerContextMenuObj)) {
            return;
        }
        const contextMenuElement: HTMLElement = createElement('ul', {
            id: this.pdfViewer.element.id + '_layer_context_menu',
            className: 'e-pv-layer-context-menu'
        });
        this.pdfViewer.element.appendChild(contextMenuElement);
        this.layerContextMenuObj = new ContextMenu({
            target: '#' + this.pdfViewer.element.id + '_layer_view',
            items: [
                {
                    id: this.pdfViewer.element.id + '_layer_property',
                    iconCss: 'e-pv-edit-icon',
                    text: this.pdfViewer.localeObj.getConstant('Property')
                },
                {
                    id: this.pdfViewer.element.id + '_layer_delete',
                    iconCss: 'e-pv-delete-icon',
                    text: this.pdfViewer.localeObj.getConstant('Delete Context')
                }
            ],
            select: this.onLayerContextMenuSelect.bind(this),
            beforeOpen: this.onLayerContextMenuBeforeOpen.bind(this),
            beforeClose: this.onLayerContextMenuBeforeClose.bind(this)
        });
        this.layerContextMenuObj.appendTo(contextMenuElement);
        this.layerContextMenuHandler = (e: MouseEvent): void => {
            const target: HTMLElement = e.target as HTMLElement;
            if (isNullOrUndefined(target)) {
                return;
            }
            const li: HTMLElement = target.closest('li.e-list-item') as HTMLElement;
            if (isNullOrUndefined(li)) {
                return;
            }
            const nodeId: string = li.getAttribute('data-uid');
            if (isNullOrUndefined(nodeId) || nodeId === '') {
                return;
            }
            const layer: Layer | null = this.findLayerById(this.layerCollection, nodeId);
            if (isNullOrUndefined(layer)) {
                return;
            }
            this.currentLayerNodeId = nodeId;
            e.preventDefault();
            this.layerContextMenuObj.open(e.clientY, e.clientX);
        };
        this.layerView.addEventListener('contextmenu', this.layerContextMenuHandler);
    }

    /**
     * Cancels the menu open when the right-click is not on a layer row.
     *
     * @param {BeforeOpenCloseMenuEventArgs} args - The before open event arguments.
     *
     * @private
     * @returns {void}
     */
    private onLayerContextMenuBeforeOpen(args: BeforeOpenCloseMenuEventArgs): void {
        if (isNullOrUndefined(this.findLayerByNodeId(this.currentLayerNodeId))) {
            this.currentLayerNodeId = '';
            args.cancel = true;
        }
    }

    /**
     * Cancels the menu open when the right-click is not on a layer row.
     *
     * @param {BeforeOpenCloseMenuEventArgs} args - The before open event arguments.
     *
     * @private
     * @returns {void}
     */
    private onLayerContextMenuBeforeClose(args: BeforeOpenCloseMenuEventArgs): void {
        if (this.currentLayerNodeId) {
            args.cancel = false;
            this.currentLayerNodeId = '';
        }
    }

    /**
     * Handles the context menu selection.
     *
     * @param {MenuEventArgs} args - The select event arguments.
     *
     * @private
     * @returns {void}
     */
    private onLayerContextMenuSelect(args: MenuEventArgs): void {
        if (isNullOrUndefined(args.item)) {
            return;
        }
        const itemId: string = args.item.id || '';
        if (itemId.endsWith('_layer_property')) {
            this.openLayerPropertiesDialog();
        } else if (itemId.endsWith('_layer_delete')) {
            this.deleteLayerByNodeId(this.currentLayerNodeId);
        }
    }

    /**
     * Deletes a layer by its tree node identifier. The layer is removed from
     * the collection together with its descendants and the underlying document
     * layer collection is updated through the existing removal API.
     *
     * @param {string} nodeId - The tree node identifier.
     * @private
     * @returns {void}
     */
    private deleteLayerByNodeId(nodeId: string): void {
        const layer: Layer = this.findLayerByNodeId(nodeId);
        if (isNullOrUndefined(layer)) {
            return;
        }
        this.collectDescendantsToRemovedLayers(layer);
        this.remove(layer, true);
    }

    /**
     * Resolves the layer for the given tree node identifier by walking the layer collection.
     *
     * @param {string} nodeId - The tree node identifier.
     * @returns {Layer | null} The matching layer; otherwise, null.
     * @private
     */
    private findLayerByNodeId(nodeId: string): Layer | null {
        if (isNullOrUndefined(nodeId)) {
            return null;
        }
        return this.findLayerByNodeIdIn(this.layerCollection, nodeId);
    }

    /**
     * Finds a layer by its node identifier.
     *
     * @param {LayerNode[]} layers - Nodes to search.
     * @param {string} nodeId - Node identifier.
     * @returns {Layer | null} The matching layer; otherwise, null.
     * @private
     */
    private findLayerByNodeIdIn(layers: LayerNode[], nodeId: string): Layer | null {
        if (isNullOrUndefined(layers) || isNullOrUndefined(nodeId)) {
            return null;
        }
        let index: number = 0;
        for (const node of layers) {
            if (isNullOrUndefined(node)) {
                index++;
                continue;
            }
            if (node instanceof Layer) {
                if (this.getLayerNodeId(node, index) === nodeId) {
                    return node;
                }
            } else {
                const child: Layer | null = this.findLayerByNodeIdIn(node.layers, nodeId);
                if (!isNullOrUndefined(child)) {
                    return child;
                }
            }
            index++;
        }
        return null;
    }

    /**
     * Collects the descendant layers of the specified layer into the removed
     * layer collection so the deletion is persisted on save.
     *
     * @param {Layer} layer - The parent layer.
     *
     * @private
     * @returns {void}
     */
    private collectDescendantsToRemovedLayers(layer: Layer): void {
        if (isNullOrUndefined(layer) || isNullOrUndefined(layer.layers)) {
            return;
        }
        for (const child of layer.layers) {
            if (isNullOrUndefined(child)) {
                continue;
            }
            this.collectDescendantsToRemovedLayers(child as Layer);
            if (this.removedLayers.indexOf(child) === -1) {
                this.removedLayers.push(child);
            }
        }
    }

    /**
     * Opens the layer properties dialog for the currently selected layer node.
     *
     * @private
     * @returns {void}
     */
    private openLayerPropertiesDialog(): void {
        const layer: Layer | null = this.findLayerByNodeId(this.currentLayerNodeId);
        if (isNullOrUndefined(layer)) {
            return;
        }
        if (!isNullOrUndefined(this.layerPropertiesDialog)) {
            this.layerPropertiesDialog.destroy();
            this.layerPropertiesDialog = null;
        }
        const dialogElement: HTMLElement = createElement('div', {
            id: this.pdfViewer.element.id + '_layer_properties_dialog',
            className: 'e-pv-layer-properties-dialog'
        });
        this.pdfViewer.element.appendChild(dialogElement);
        // Build the dialog body.
        const content: HTMLElement = createElement('div', { className: 'e-pv-layer-properties-content' });
        // Layer Name
        const nameRow: HTMLElement = createElement('div', { className: 'e-pv-layer-property-row' });
        const nameLabel: HTMLElement = createElement('label', { className: 'e-pv-layer-property-label' });
        nameLabel.innerText = this.pdfViewer.localeObj.getConstant('Layer Name');
        const nameInput: HTMLInputElement = createElement('input', {
            className: 'e-input e-pv-layer-property-input',
            attrs: { type: 'text', value: layer.name }
        }) as HTMLInputElement;
        nameRow.appendChild(nameLabel);
        nameRow.appendChild(nameInput);
        // Locked / Visibility switches
        const toggleRow: HTMLElement = createElement('div', { className: 'e-pv-layer-property-row e-pv-layer-property-toggles' });
        const lockedContainer: HTMLElement = createElement('div', { className: 'e-pv-layer-property-toggle' });
        const lockedSwitchInput: HTMLInputElement = createElement('input') as HTMLInputElement;
        const lockedLabel: HTMLElement = createElement('label', { className: 'e-pv-layer-property-toggle-label' });
        lockedLabel.innerText = this.pdfViewer.localeObj.getConstant('Locked');
        lockedContainer.appendChild(lockedSwitchInput);
        lockedContainer.appendChild(lockedLabel);
        const visibilityContainer: HTMLElement = createElement('div', { className: 'e-pv-layer-property-toggle' });
        const visibilitySwitchInput: HTMLInputElement = createElement('input') as HTMLInputElement;
        const visibilityLabel: HTMLElement = createElement('label', { className: 'e-pv-layer-property-toggle-label' });
        visibilityLabel.innerText = this.pdfViewer.localeObj.getConstant('Visibility');
        visibilityContainer.appendChild(visibilitySwitchInput);
        visibilityContainer.appendChild(visibilityLabel);
        toggleRow.appendChild(lockedContainer);
        toggleRow.appendChild(visibilityContainer);
        // Print dropdown
        const printRow: HTMLElement = createElement('div', { className: 'e-pv-layer-property-row' });
        const printLabel: HTMLElement = createElement('label', { className: 'e-pv-layer-property-label' });
        printLabel.innerText = this.pdfViewer.localeObj.getConstant('Print text');
        const printInput: HTMLInputElement = createElement('input', {
            className: 'e-pv-layer-property-input'
        }) as HTMLInputElement;
        printRow.appendChild(printLabel);
        printRow.appendChild(printInput);
        content.appendChild(nameRow);
        content.appendChild(toggleRow);
        content.appendChild(printRow);
        this.layerPropertiesDialog = new Dialog({
            header: this.pdfViewer.localeObj.getConstant('Layer Properties'),
            showCloseIcon: true,
            closeOnEscape: true,
            isModal: true,
            width: '320px',
            content: content,
            target: this.pdfViewer.element,
            buttons: [
                {
                    buttonModel: { content: this.pdfViewer.localeObj.getConstant('Close') },
                    click: (): void => { this.closeLayerPropertiesDialog(); }
                },
                {
                    buttonModel: { content: this.pdfViewer.localeObj.getConstant('Save'), isPrimary: true },
                    click: (): void => {
                        this.saveLayerPropertiesDialog(layer, nameInput);
                    }
                }
            ],
            close: (): void => { this.closeLayerPropertiesDialog(); }
        });
        if (this.pdfViewer.enableRtl) {
            this.layerPropertiesDialog.enableRtl = true;
        }
        this.layerPropertiesDialog.appendTo(dialogElement);
        this.lockedSwitch = new Switch({ checked: layer.isLocked });
        this.lockedSwitch.appendTo(lockedSwitchInput);
        this.visibilitySwitch = new Switch({ checked: layer.isVisible });
        this.visibilitySwitch.appendTo(visibilitySwitchInput);
        this.printStateDropDown = new DropDownList({
            dataSource: [
                { text: this.getPrintStateLabel(LayerPrintState.AlwaysPrint), value: LayerPrintState.AlwaysPrint },
                { text: this.getPrintStateLabel(LayerPrintState.NeverPrint), value: LayerPrintState.NeverPrint },
                { text: this.getPrintStateLabel(LayerPrintState.PrintWhenVisible), value: LayerPrintState.PrintWhenVisible }
            ],
            fields: { text: 'text', value: 'value' },
            value: layer.printState,
            popupHeight: '180px'
        });
        this.printStateDropDown.appendTo(printInput);
    }

    /**
     * Returns the human readable label for a print state.
     *
     * @param {LayerPrintState} state - The print state.
     * @returns {string} The label.
     *
     * @private
     */
    private getPrintStateLabel(state: LayerPrintState): string {
        switch (state) {
        case LayerPrintState.NeverPrint:
            return this.pdfViewer.localeObj.getConstant('Never print');
        case LayerPrintState.PrintWhenVisible:
            return this.pdfViewer.localeObj.getConstant('Print when visible');
        case LayerPrintState.AlwaysPrint:
        default:
            return this.pdfViewer.localeObj.getConstant('Always print');
        }
    }

    /**
     * Persists the dialog values into the layer model.
     *
     * @param {Layer} layer - The layer being edited.
     * @param {HTMLInputElement} nameInput - The text input holding the name.
     *
     * @private
     * @returns {void}
     */
    private saveLayerPropertiesDialog(layer: Layer, nameInput: HTMLInputElement): void {
        if (isNullOrUndefined(layer)) {
            return;
        }
        const newName: string = (nameInput.value || '').trim();
        if (newName === '') {
            nameInput.focus();
            return;
        }
        const isVisible: boolean = this.visibilitySwitch ? this.visibilitySwitch.checked : layer.isVisible;
        if (isVisible !== layer.isVisible) {
            if (this.lockedSwitch.checked !== layer.isLocked) {
                layer.isLocked = false;
            }
            this.applyLayerVisibilityState(layer, isVisible);
        }
        if (this.lockedSwitch) {
            layer.isLocked = this.lockedSwitch.checked;
        }
        layer.name = newName;
        if (this.printStateDropDown) {
            layer.printState = this.printStateDropDown.value as LayerPrintState;
        }
        this.trackEditedLayer(layer);
        this.pdfViewerBase.updateDocumentEditedProperty(true);
        this.updateDisabledNodes();
        this.refreshLayerTree();
        this.closeLayerPropertiesDialog();
    }

    /**
     * Placeholder handler for the Add Layer icon click.
     * @private
     * @returns {void}
     */
    public addLayerIconClick(): void {
        this.openAddLayerDialog();
    }

    /**
     * Creates and opens the Add Layer dialog.
     *
     * @private
     * @returns {void}
     */
    private openAddLayerDialog(): void {
        if (!isNullOrUndefined(this.addLayerDialog)) {
            this.addLayerDialog.destroy();
            this.addLayerDialog = null;
        }
        const dialogElement: HTMLElement = createElement('div', {
            id: this.pdfViewer.element.id + '_add_layer_dialog',
            className: 'e-pv-add-layer-dialog'
        });
        this.pdfViewer.element.appendChild(dialogElement);
        const content: HTMLElement = createElement('div', { className: 'e-pv-add-layer-content' });
        const nameRow: HTMLElement = createElement('div', { className: 'e-pv-add-layer-row' });
        const nameLabel: HTMLElement = createElement('label', { className: 'e-pv-add-layer-label' });
        nameLabel.innerText = this.pdfViewer.localeObj.getConstant('Layer Name');
        const nameInput: HTMLInputElement = createElement('input', {
            className: 'e-input e-pv-add-layer-input',
            attrs: { type: 'text', placeholder: '' }
        }) as HTMLInputElement;
        nameRow.appendChild(nameLabel);
        nameRow.appendChild(nameInput);
        const categoryRow: HTMLElement = createElement('div', { className: 'e-pv-add-layer-row' });
        const categoryLabel: HTMLElement = createElement('label', { className: 'e-pv-add-layer-label' });
        categoryLabel.innerText = this.pdfViewer.localeObj.getConstant('Category');
        const categoryInput: HTMLInputElement = createElement('input', {
            className: 'e-pv-add-layer-input'
        }) as HTMLInputElement;
        categoryRow.appendChild(categoryLabel);
        categoryRow.appendChild(categoryInput);
        content.appendChild(nameRow);
        content.appendChild(categoryRow);
        this.addLayerDialog = new Dialog({
            header: this.pdfViewer.localeObj.getConstant('Add Layer'),
            showCloseIcon: true,
            closeOnEscape: true,
            isModal: true,
            width: '320px',
            content: content,
            target: this.pdfViewer.element,
            buttons: [
                {
                    buttonModel: { content: this.pdfViewer.localeObj.getConstant('Close') },
                    click: (): void => { this.closeAddLayerDialog(); }
                },
                {
                    buttonModel: { content: this.pdfViewer.localeObj.getConstant('Save'), isPrimary: true },
                    click: (): void => {
                        this.saveAddLayerDialog(nameInput);
                    }
                }
            ],
            close: (): void => { this.closeAddLayerDialog(); }
        });
        if (this.pdfViewer.enableRtl) {
            this.addLayerDialog.enableRtl = true;
        }
        this.addLayerDialog.appendTo(dialogElement);
        this.layerCategoryDropDown = new DropDownList({
            dataSource: [
                { text: this.pdfViewer.localeObj.getConstant('Layer'), value: LayerCategory.Layer },
                { text: this.pdfViewer.localeObj.getConstant('Group'), value: LayerCategory.Group }
            ],
            fields: { text: 'text', value: 'value' },
            value: LayerCategory.Layer,
            popupHeight: '160px'
        });
        this.layerCategoryDropDown.appendTo(categoryInput);
        nameInput.focus();
    }

    /**
     * Creates the layer or group entered in the Add Layer dialog and refreshes
     * the layer panel tree.
     *
     * @param {HTMLInputElement} nameInput - The text input holding the layer name.
     *
     * @private
     * @returns {void}
     */
    private saveAddLayerDialog(nameInput: HTMLInputElement): void {
        const layerName: string = (nameInput.value || '').trim();
        if (layerName === '') {
            nameInput.focus();
            return;
        }
        const category: LayerCategory = this.layerCategoryDropDown ?
            this.layerCategoryDropDown.value as LayerCategory : LayerCategory.Layer;
        if (category === LayerCategory.Group) {
            this.addGroup(layerName);
        } else {
            this.addLayer(layerName, true);
        }
        this.closeAddLayerDialog();
    }

    /**
     * Closes and disposes the Add Layer dialog. No layer is created.
     *
     * @private
     * @returns {void}
     */
    private closeAddLayerDialog(): void {
        if (isNullOrUndefined(this.addLayerDialog)) {
            return;
        }
        this.layerCategoryDropDown = null;
        this.addLayerDialog.hide();
        this.addLayerDialog.destroy();
        this.addLayerDialog = null;
    }

    /**
     * Creates a deep copy of the specified layer nodes and their descendants.
     *
     * @param {LayerNode[]} nodes - The nodes to clone.
     * @returns {LayerNode[]} The cloned layer hierarchy.
     * @private
     */
    private cloneLayerNodes(nodes: LayerNode[]): LayerNode[] {
        return nodes.map((node: LayerNode) => {
            if (node instanceof LayerGroup) {
                const group: LayerGroup = new LayerGroup();
                group.name = node.name;
                group.layers = this.cloneLayerNodes(node.layers);
                return group;
            }
            const layerNode: Layer = node as Layer;
            const layer: Layer = new Layer();
            layer.layerId = layerNode.layerId;
            layer.name = layerNode.name;
            layer.isLocked = layerNode.isLocked;
            layer.isVisible = layerNode.isVisible;
            layer.printState = layerNode.printState;
            layer.radioGroupId = layerNode.radioGroupId;
            layer.layers = this.cloneLayerNodes(layerNode.layers);
            return layer;
        });
    }

    /**
     * Placeholder handler for the Reset icon click.
     * @private
     * @returns {void}
     */
    public resetLayerViewClick(): void {
        const addedLayerIds: LayerNode[] = this.addedLayers.filter(
            (node: LayerNode) => node instanceof Layer && !isNullOrUndefined(node.layerId) && node.layerId !== ''
        );
        this.layerCollection = this.cloneLayerNodes(this.initialLayers);
        this.editedLayers = [];
        this.addedLayers = [];
        this.removedLayers = addedLayerIds;
        this.updateAnnotationVisibility();
        this.updateLayerButtonState();
        this.updateLayerEmptyState();
        if (!isNullOrUndefined(this.treeObj)) {
            this.refreshLayerTree();
        }
        this.applyLayerVisibility();
        this.pdfViewerBase.updateDocumentEditedProperty(false);
    }

    /**
     * Closes and disposes the layer properties dialog.
     *
     * @private
     * @returns {void}
     */
    private closeLayerPropertiesDialog(): void {
        if (isNullOrUndefined(this.layerPropertiesDialog)) {
            return;
        }
        this.lockedSwitch = null;
        this.visibilitySwitch = null;
        this.printStateDropDown = null;
        this.layerPropertiesDialog.hide();
        this.layerPropertiesDialog.destroy();
        this.layerPropertiesDialog = null;
    }

    /**
     * Finds the parent layer of the specified layer in the layer collection.
     *
     * @param {Layer} layer - The layer whose parent is required.
     * @returns {{ parent: Layer, collection: Layer[] } | null}
     * The parent layer and the collection it belongs to; otherwise, null.
     *
     * @private
     */
    public findParentLayerInfo(layer: LayerNode): { parent: LayerNode, collection: LayerNode[] } | null {
        return this.findParentLayerInfoIn(this.layerCollection, layer);
    }

    /**
     * Recursively locates the parent of the given target node.
     *
     * @param {LayerNode[]} layers - Nodes to search.
     * @param {LayerNode} target - The target node to find the parent of.
     * @returns {{ parent: LayerNode, collection: LayerNode[] } | null}
     * The parent node and the collection it belongs to; otherwise, null.
     * @private
     */
    private findParentLayerInfoIn(layers: LayerNode[], target: LayerNode): { parent: LayerNode, collection: LayerNode[] } | null {
        if (isNullOrUndefined(layers) || isNullOrUndefined(target)) {
            return null;
        }
        for (const layer of layers) {
            if (isNullOrUndefined(layer)) {
                continue;
            }
            if (layer instanceof LayerGroup && layer.layers && layer.layers.indexOf(target) !== -1) {
                return { parent: layer, collection: layer.layers };
            }
            else if (layer instanceof Layer && layer.layers && layer.layers.indexOf(target as Layer) !== -1) {
                return { parent: layer, collection: layer.layers };
            }
            if (layer.layers) {
                const result: { parent: LayerNode, collection: LayerNode[] } | null =
                    this.findParentLayerInfoIn(layer.layers, target);
                if (!isNullOrUndefined(result)) {
                    return result;
                }
            }
        }
        return null;
    }

    /**
     * Renders the annotations of every page again, so the annotations of a
     * hidden layer are not painted on the document.
     *
     * @private
     * @returns {void}
     */
    private refreshAnnotationsForLayerVisibility(): void {
        if (isNullOrUndefined(this.pdfViewer.annotationModule)) {
            return;
        }
        if (this.hiddenAnnotationLayerIds.length > 0 && this.pdfViewer.clearSelection) {
            const activePageId: number = this.pdfViewerBase.activeElements.activePageID;
            if (!isNullOrUndefined(activePageId)) {
                this.pdfViewer.clearSelection(activePageId);
            } else {
                this.pdfViewer.annotationModule.clearSelection();
            }
        }
        const pageCount: number = this.pdfViewerBase.pageCount;
        for (let i: number = 0; i < pageCount; i++) {
            this.pdfViewer.annotationModule.renderAnnotations(i, null, null, null);
        }
    }

    private clearAnnotationsFromRemovedLayer(node: LayerNode): void {
        if (node instanceof Layer) {
            const removedLayerId: string = node.layerId;
            for (const annotation of this.pdfViewer.annotations) {
                if (annotation.layer === removedLayerId) {
                    annotation.layer = '';
                    if (!isNullOrUndefined(this.pdfViewer.annotation)) {
                        this.pdfViewer.annotation.editAnnotation(annotation);
                    }
                }
            }
            if (this.pdfViewer.selectedItems && this.pdfViewer.selectedItems.annotations) {
                for (const selectedAnnot of this.pdfViewer.selectedItems.annotations) {
                    if ((selectedAnnot as { layer?: string }).layer === removedLayerId) {
                        (selectedAnnot as { layer?: string }).layer = '';
                    }
                }
            }
        }
        for (const child of node.layers) {
            this.clearAnnotationsFromRemovedLayer(child);
        }
    }

    /**
     * Evaluates whether a layer should be included in print preview and printed output
     * based on its `printState` and `isVisible` properties.
     *
     * @param {Layer} layer - The layer to evaluate.
     * @returns {boolean} True if the layer should be printed; otherwise, false.
     * @private
     */
    public shouldPrintLayer(layer: Layer): boolean {
        if (!layer) {
            return true;
        }
        switch (layer.printState) {
        case LayerPrintState.AlwaysPrint:
            return true;
        case LayerPrintState.NeverPrint:
            return false;
        case LayerPrintState.PrintWhenVisible:
            return layer.isVisible === true;
        default:
            return layer.isVisible === true;
        }
    }

    /**
     * Returns annotation IDs whose assigned layer should not be printed.
     *
     * @returns {string[]} Array of hidden annotation IDs for printing.
     * @private
     */
    public getPrintHiddenAnnotationLayerIds(): string[] {
        const hiddenIds: string[] = [];
        for (const annotation of this.pdfViewer.annotations) {
            if (annotation.layer) {
                const layer: Layer | null = this.findLayerById(
                    this.layerCollection,
                    annotation.layer
                );
                if (layer && !this.shouldPrintLayer(layer)) {
                    hiddenIds.push(annotation.annotationId);
                }
            }
        }
        return hiddenIds;
    }

    /**
     * @private
     * @returns {void}
     */
    public destroy(): void {
        if (!isNullOrUndefined(this.treeObj)) {
            this.treeObj.destroy();
            this.treeObj = null;
        }
        if (!isNullOrUndefined(this.layerView) && !isNullOrUndefined(this.layerContextMenuHandler)) {
            this.layerView.removeEventListener('contextmenu', this.layerContextMenuHandler);
            this.layerContextMenuHandler = null;
        }
        if (!isNullOrUndefined(this.layerContextMenuObj)) {
            this.layerContextMenuObj.destroy();
            this.layerContextMenuObj = null;
        }
        this.closeLayerPropertiesDialog();
        if (!isNullOrUndefined(this.layerView)) {
            this.layerView.remove();
        }
        this.layerView = null;
        this.pdfViewer = null;
        this.pdfViewerBase = null;
    }

    /**
     * @private
     * @returns {string} - Module name
     */
    public getModuleName(): string {
        return 'LayerView';
    }
}
