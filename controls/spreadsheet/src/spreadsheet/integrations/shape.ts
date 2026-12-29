import { Spreadsheet } from '../base/index';
import { RichTextModel, ShapeModel, ShapeStyleModel, shapeTextEditModel } from '../../workbook/common/index';
import { ShapeType } from '../../workbook/common/enum';
import { RenderShapesArgs } from '../../workbook/common/interface';
import { setShape, deleteShape, refreshShapeObj, completeAction, shapeTextEdit, renderShapes, insertShapeFormat, readonlyAlert } from '../common/event';
import { beginAction, isReadOnlyCells } from '../../workbook/common/index';
import { activateShapeDrawMode, showShapePane, renderSidePanel, renderRichText, editOperation, editShapeText, removeShapeFormat, refreshShapePaneUI } from '../common/event';
import { getStartEvent, getMoveEvent, getEndEvent, overlay, getRowIdxFromClientY, getColIdxFromClientX, fillColor, focus } from '../common/index';
import { closest, EventHandler, getUniqueID, isNullOrUndefined } from '@syncfusion/ej2-base';
import { SheetModel, getSheet, addDPRValue, getCellAddress, getSheetIndex, getRangeIndexes, processShapeAddress, Workbook } from '../../workbook/index';
import { setShapeModel, deleteShapeModel } from '../../workbook/common/index';
import { Overlay } from '../services/overlay';
import { ShapeGeometryEngine, ShapePathGenerator } from './shapes/index';
import { BeforeOpenCloseMenuEventArgs, ItemModel, MenuEventArgs, MenuItemModel, Tab } from '@syncfusion/ej2-navigations';
import { Button } from '@syncfusion/ej2-buttons';
import { RadioButton } from '@syncfusion/ej2-buttons';
import { DropDownButton } from '@syncfusion/ej2-splitbuttons';
import { NumericTextBox, ChangeEventArgs as NumericChangeEventArgs, ColorPicker as ColorPickerComponent, ColorPickerEventArgs } from '@syncfusion/ej2-inputs';

const DEFAULT_SHAPE_WIDTH: number = 200;
const DEFAULT_SHAPE_HEIGHT: number = 200;
const DRAG_THRESHOLD: number = 5;
/**
 * The `SpreadsheetShape` module is used to handle shape actions in Spreadsheet.
 */
export class SpreadsheetShape {
    private parent: Spreadsheet;
    private isDrawMode: boolean = false;
    private selectedShapeType: ShapeType = null;
    private startX: number = 0;
    private startY: number = 0;
    private modelStartX: number;
    private modelStartY: number;
    private startRowIndex: number = 0;
    private startColIndex: number = 0;
    private referenceContainer: HTMLElement | null = null;
    private previewParentContainer: Element | null = null;
    private previewElement: HTMLElement | null = null;
    private mouseUpHandler: Function;
    private isShapePaneVisible: boolean = false;
    private shapeHeaderEl: HTMLElement;
    private shapeBodyEl: HTMLElement;
    private shapeInstances: Array<{ destroy: () => void }> = [];
    private selectedFillColor: string = '#176481';
    private selectedOutlineColor: string = '#176481';
    private selectedTextColor: string = '#176481';
    private pendingShapeRichText: { [key: string]: RichTextModel[] } = {};
    private originalShapeRichText: { [key: string]: RichTextModel[] } = {}
    private fillNoRadio: RadioButton;
    private fillSolidRadio: RadioButton;
    private lineNoRadio: RadioButton;
    private lineSolidRadio: RadioButton;
    private fillColorPicker: ColorPickerComponent;
    private outlineColorPicker: ColorPickerComponent;
    private textFillNoRadio: RadioButton;
    private textFillSolidRadio: RadioButton;
    private textColorPicker: ColorPickerComponent;
    private outlineWidthBox: NumericTextBox;
    private dashTypeDdb: DropDownButton;
    private fontSizeDdb: DropDownButton;
    private fontFamilyDdb: DropDownButton;
    private fontStyleDdb: DropDownButton;
    private fontWeightDdb: DropDownButton;
    private fillColorHolder: HTMLElement;
    private lineOptionsContainer: HTMLElement;
    private textColorWrapper: HTMLElement;
    /**
     * Constructor for SpreadsheetShape module.
     *
     * @param {Spreadsheet} parent - Constructor for SpreadsheetShape module.
     */
    constructor(parent: Spreadsheet) {
        this.parent = parent;
        this.addEventListener();
    }
    private activateDrawMode(args: { shapeType: ShapeType }): void {
        this.isDrawMode = true;
        this.selectedShapeType = args.shapeType;
        this.parent.element.classList.add('e-shape-draw-cursor');
        this.addDrawingEventListeners();
    }
    private deactivateDrawMode(): void {
        this.isDrawMode = false;
        this.selectedShapeType = null;
        this.referenceContainer = null;
        this.previewParentContainer = null;
        this.parent.element.classList.remove('e-shape-draw-cursor');
        this.removeDrawingEventListeners();
    }
    private addDrawingEventListeners(): void {
        const sheetPanel: HTMLElement = this.parent.element.querySelector('.e-sheet-panel') as HTMLElement;
        if (sheetPanel) {
            EventHandler.add(sheetPanel, getStartEvent(), this.onMouseDown, this);
            EventHandler.add(sheetPanel, getMoveEvent(), this.onMouseMove, this);
            if (!this.mouseUpHandler) {
                this.mouseUpHandler = this.onMouseUp.bind(this);
                EventHandler.add(document, getEndEvent(), this.mouseUpHandler, this);
            }
        }
    }
    private removeDrawingEventListeners(): void {
        const sheetPanel: HTMLElement = this.parent.element.querySelector('.e-sheet-panel') as HTMLElement;
        if (sheetPanel) {
            EventHandler.remove(sheetPanel, getStartEvent(), this.onMouseDown);
            EventHandler.remove(sheetPanel, getMoveEvent(), this.onMouseMove);
        }
        if (this.mouseUpHandler) {
            EventHandler.remove(document, getEndEvent(), this.mouseUpHandler);
            this.mouseUpHandler = null;
        }
    }
    private onMouseDown(e: MouseEvent): void {
        if (!this.isDrawMode) {
            return;
        }
        if (e.currentTarget) {
            e.preventDefault();
            e.stopPropagation();
        }
        const sheet: SheetModel = this.parent.getActiveSheet();
        const isFreezePane: boolean = !!(sheet.frozenRows || sheet.frozenColumns);
        const mouseClientX: number = e.clientX;
        const mouseClientY: number = e.clientY;
        const rowObj: { clientY: number, target?: Element, size?: number } = {
            clientY: mouseClientY,
            target: e.target as Element
        };
        const colObj: { clientX: number, target?: Element, size?: number } = {
            clientX: mouseClientX,
            target: e.target as Element
        };
        this.parent.notify(getRowIdxFromClientY, rowObj);
        this.parent.notify(getColIdxFromClientX, colObj);
        this.startRowIndex = rowObj.clientY;
        this.startColIndex = colObj.clientX;
        let contentContainer: HTMLElement;
        if (isFreezePane) {
            const frozenRow: number = this.parent.frozenRowCount(sheet);
            const frozenCol: number = this.parent.frozenColCount(sheet);
            if (this.startRowIndex < frozenRow || this.startColIndex < frozenCol) {
                this.previewParentContainer = this.parent.element.querySelector('#' + this.parent.element.id + '_sheet');
                contentContainer = this.parent.element.querySelector('#' + this.parent.element.id + '_sheet') as HTMLElement;
            } else {
                this.previewParentContainer = this.parent.getMainContent();
                contentContainer = this.parent.getMainContent();
            }
        } else {
            this.previewParentContainer = this.parent.getMainContent();
            contentContainer = this.parent.getMainContent();
        }
        const sheetRect: DOMRect | ClientRect = contentContainer.getBoundingClientRect();
        const scrollLeft: number = this.parent.getMainContent().scrollLeft;
        this.startX = mouseClientX - sheetRect.left + scrollLeft;
        this.startY = mouseClientY - sheetRect.top;
        const zoomFactor: number = this.parent.viewport.zoomFactor || 1;
        this.modelStartX = colObj.size / zoomFactor;
        this.modelStartY = rowObj.size / zoomFactor;
        this.referenceContainer = contentContainer;
        this.createPreviewElement(mouseClientX, mouseClientY);
    }
    private onMouseMove(e: MouseEvent): void {
        if (!this.isDrawMode || !this.previewElement) {
            return;
        }
        e.preventDefault();
        const contentContainer: HTMLElement = this.referenceContainer;
        const sheetRect: DOMRect | ClientRect = contentContainer.getBoundingClientRect();
        const mouseClientX: number = e.clientX;
        const mouseClientY: number = e.clientY;
        const scrollLeft: number = this.parent.getMainContent().scrollLeft;
        const currentX: number = mouseClientX - sheetRect.left + scrollLeft;
        const currentY: number = mouseClientY - sheetRect.top;
        const width: number = Math.abs(currentX - this.startX);
        const height: number = Math.abs(currentY - this.startY);
        const left: number = Math.min(this.startX, currentX);
        const top: number = Math.min(this.startY, currentY);
        this.updatePreviewElement(left, top, width, height);
    }
    private onMouseUp(e: MouseEvent): void {
        if (!this.isDrawMode || !this.previewElement) {
            return;
        }
        e.preventDefault();
        const zoomFactor: number = this.parent.viewport.zoomFactor || 1;
        const width: number = parseFloat(this.previewElement.style.width) || 0;
        const height: number = parseFloat(this.previewElement.style.height) || 0;
        let eleLeft: number = parseFloat(this.previewElement.style.left) / zoomFactor;
        let eleTop: number = parseFloat(this.previewElement.style.top) / zoomFactor;
        let left: number = this.modelStartX;
        let top: number = this.modelStartY;
        const isClickOperation: boolean = width <= DRAG_THRESHOLD && height <= DRAG_THRESHOLD;
        const finalWidth: number = isClickOperation ? DEFAULT_SHAPE_WIDTH : (width / zoomFactor);
        const finalHeight: number = isClickOperation ? DEFAULT_SHAPE_HEIGHT : (height / zoomFactor);
        if (isClickOperation) {
            left = this.modelStartX;
            top = this.modelStartY;
            eleLeft = this.startX / zoomFactor;
            eleTop = this.startY / zoomFactor;
        }
        this.createShape(finalWidth, finalHeight, left, top, eleLeft, eleTop);
        this.deactivateDrawMode();
    }
    private createPreviewElement(x: number, y: number): void {
        if (this.previewElement) {
            this.previewElement.remove();
        }
        this.previewElement = this.parent.createElement('div', {
            className: `e-ss-shape e-ss-${this.selectedShapeType.toLowerCase().replace(/\s+/g, '-')}`,
            styles: `position: absolute; left: ${x}px; top: ${y}px; width: 0px; height: 0px; z-index: 1;`
        });
        const previewShapeModel: ShapeModel = {
            id: 'preview',
            type: this.selectedShapeType,
            width: 100,
            height: 100,
            left: 0,
            top: 0
        };
        this.createShapeSVG(this.previewElement, previewShapeModel);
        if (this.previewParentContainer) {
            this.previewParentContainer.appendChild(this.previewElement);
        } else {
            const mainContent: HTMLElement = this.parent.getMainContent();
            if (mainContent) {
                mainContent.appendChild(this.previewElement);
            }
        }
    }
    private updatePreviewElement(left: number, top: number, width: number, height: number): void {
        if (this.previewElement) {
            this.previewElement.style.left = `${left}px`;
            this.previewElement.style.top = `${top}px`;
            this.previewElement.style.width = `${width}px`;
            this.previewElement.style.height = `${height}px`;
            const previewShapeModel: ShapeModel = {
                id: 'preview',
                type: this.selectedShapeType,
                width: width,
                height: height,
                left: left,
                top: top,
                style: {
                    backgroundColor: this.selectedShapeType === 'TextBox' ? '#FFFFFF' : '#176481',
                    outline: this.selectedShapeType === 'TextBox' ? '1px solid #BCBCBC' : '2px solid #000000',
                    color: this.selectedShapeType === 'TextBox' ? '#000000' : '#FFFFFF'
                }
            };
            this.previewElement.innerHTML = '';
            this.createShapeSVG(this.previewElement, previewShapeModel);
        }
    }
    private createShape(width: number, height: number, left: number, top: number, eleLeft: number, eleTop: number): void {
        const shapeModel: ShapeModel = {
            id: this.generateShapeId(this.parent.getActiveSheet()),
            address: [this.startRowIndex, this.startColIndex],
            type: this.selectedShapeType,
            isTextBox: this.selectedShapeType === 'TextBox',
            width: width,
            height: height,
            left: Number(addDPRValue(left).toFixed(2)),
            top: Number(addDPRValue(top).toFixed(2)),
            style: {
                backgroundColor: this.selectedShapeType === 'TextBox' ? '#FFFFFF' : '#176481',
                outline: this.selectedShapeType === 'TextBox' ? '1px solid #BCBCBC' : '2px solid #000000',
                color: this.selectedShapeType === 'TextBox' ? '#000000' : '#FFFFFF'
            }
        };
        const insertArgs: { options: ShapeModel, sheetIndex: number, cancel: boolean } = {
            options: this.getShapeCopy(shapeModel), sheetIndex: this.parent.activeSheetIndex, cancel: false };
        const insertBeginArgs: { action: string, eventArgs: object, skipReadOnly?: boolean } = {
            action: 'insertShape', eventArgs: insertArgs };
        this.parent.notify(beginAction, insertBeginArgs);
        if (insertArgs.cancel || (!insertBeginArgs.skipReadOnly && isReadOnlyCells(this.parent))) {
            if (!insertArgs.cancel) {
                this.parent.notify(readonlyAlert, null);
            }
            if (this.previewElement) {
                this.previewElement.remove();
                this.previewElement = null;
            }
            return;
        }
        const overlayService: Overlay = this.parent.serviceLocator.getService(overlay) as Overlay;
        const overlayProps: { element: HTMLElement, top: number, dprTop: number, left: number } =
            overlayService.insertOverlayElement(
                shapeModel.id as string, getCellAddress(this.startRowIndex, this.startColIndex), this.parent.activeSheetIndex);
        this.parent.notify(insertShapeFormat, { id: shapeModel.id });
        overlayProps.element.classList.add('e-ss-shape');
        overlayProps.element.classList.add(`e-ss-${(shapeModel.type as string).toLowerCase().replace(/\s+/g, '-')}`);
        const zoomFactor: number = this.parent.viewport.zoomFactor || 1;
        overlayProps.element.style.width = (shapeModel.width * zoomFactor) + 'px';
        overlayProps.element.style.height = (shapeModel.height * zoomFactor) + 'px';
        overlayProps.element.style.left = Number(addDPRValue(eleLeft * zoomFactor).toFixed(2)) + 'px';
        overlayProps.element.style.top = Number(addDPRValue(eleTop * zoomFactor).toFixed(2)) + 'px';
        this.createShapeSVG(overlayProps.element, shapeModel);
        if (this.previewElement) {
            this.previewElement.remove();
            this.previewElement = null;
        }
        this.parent.notify(setShapeModel, { options: [shapeModel] });
        this.parent.notify(completeAction, {
            eventArgs: { options: this.getShapeCopy(shapeModel), sheetIndex: this.parent.activeSheetIndex },
            action: 'insertShape'
        });
    }
    private setShape(args: { options: ShapeModel[], sheet?: number, isUndoRedo?: boolean, isPublic?: boolean, }): void {
        let firstShapeSheet: number = this.parent.activeSheetIndex;
        args.options.forEach((shape: ShapeModel, index: number) => {
            const sheetIndex: number = processShapeAddress(this.parent as Workbook, shape, args.sheet);
            if (!index) { firstShapeSheet = sheetIndex; }
            const sheetModel: SheetModel = getSheet(this.parent, sheetIndex);
            const existingShape: ShapeModel | undefined = sheetModel.shapes &&
            sheetModel.shapes.find((item: ShapeModel) => item.id === shape.id);
            if (existingShape) {
                this.updateShape(shape);
            } else {
                this.renderShape(shape, sheetIndex);
            }
            this.parent.notify(setShapeModel, { options: [shape], sheet: sheetIndex });
        });
        if (!args.isUndoRedo && !args.isPublic) {
            this.parent.notify(completeAction, {
                eventArgs: {
                    options: this.getShapeCopy(args.options[0]),
                    sheetIndex: firstShapeSheet
                },
                action: 'insertShape'
            });
        }
    }
    private renderShape(shapeModel: ShapeModel, sheetIndex: number): void {
        const overlayService: Overlay = this.parent.serviceLocator.getService(overlay) as Overlay;
        let range: string;
        if (Array.isArray(shapeModel.address)) {
            range = getCellAddress(shapeModel.address[0], shapeModel.address[1]);
        } else {
            range = getSheet(this.parent, sheetIndex).selectedRange;
            const indexes: number[] = getRangeIndexes(range);
            shapeModel.address = [indexes[0], indexes[1]];
        }
        const sheet: SheetModel = getSheet(this.parent, sheetIndex);
        shapeModel.id = shapeModel.id || this.generateShapeId(sheet);
        shapeModel.type = shapeModel.type || 'Rect';
        const overlayProps: { element: HTMLElement, top: number, dprTop: number, left: number } =
            overlayService.insertOverlayElement(shapeModel.id as string, range, sheetIndex);
        this.parent.notify(insertShapeFormat, { id: shapeModel.id });
        overlayProps.element.classList.add('e-ss-shape');
        overlayProps.element.classList.add(`e-ss-${(shapeModel.type as string).toLowerCase().replace(/\s+/g, '-')}`);
        shapeModel.width = isNullOrUndefined(shapeModel.width) ? 200 : shapeModel.width;
        shapeModel.height = isNullOrUndefined(shapeModel.height) ? 200 : shapeModel.height;
        if (sheet && (sheet.frozenRows || sheet.frozenColumns)) {
            overlayService.adjustFreezePaneSize(shapeModel, overlayProps.element, range);
        } else {
            const zoomFactor: number = this.parent.viewport.zoomFactor || 1;
            if (!isNullOrUndefined(shapeModel.top)) {
                overlayProps.element.style.top = Number(addDPRValue(shapeModel.top * zoomFactor).toFixed(2)) + 'px';
            }
            if (!isNullOrUndefined(shapeModel.left)) {
                overlayProps.element.style.left = Number(addDPRValue(shapeModel.left * zoomFactor).toFixed(2)) + 'px';
            }
        }
        const zoomFactor: number = this.parent.viewport.zoomFactor || 1;
        overlayProps.element.style.width = (shapeModel.width * zoomFactor) + 'px';
        overlayProps.element.style.height = (shapeModel.height * zoomFactor) + 'px';
        if (!isNullOrUndefined(shapeModel.rotation)) {
            overlayProps.element.style.transform = `rotate(${shapeModel.rotation}deg)`;
        }
        this.createShapeSVG(overlayProps.element, shapeModel);
        this.styleShapeOverlay(overlayProps.element, shapeModel);
    }
    private generateShapeId(sheet: SheetModel): string {
        let shapeId: string = getUniqueID('e_spreadsheet_shape_');
        while (sheet.shapes && sheet.shapes.some((shape: ShapeModel) => shape.id === shapeId)) {
            shapeId = getUniqueID('e_spreadsheet_shape_');
        }
        return shapeId;
    }
    private styleShapeOverlay(element: HTMLElement, shapeModel: ShapeModel): void {
        this.updateTextContent(element, shapeModel);
        const svgContainer: HTMLElement | null = element.querySelector(`#${shapeModel.id}_container`);
        if (svgContainer) {
            const svg: SVGSVGElement | null = svgContainer.querySelector('svg');
            if (svg) {
                svg.setAttribute('viewBox', `0 0 ${shapeModel.width} ${shapeModel.height}`);
                const pathGenerator: ShapePathGenerator | null = ShapeGeometryEngine.getPathGenerator((shapeModel.type as string));
                if (pathGenerator) {
                    const path: SVGPathElement | null = svg.querySelector('path');
                    if (path) {
                        const pathData: string = pathGenerator.getPath((shapeModel.width as number), (shapeModel.height as number));
                        path.setAttribute('d', pathData);
                        if (shapeModel.style) {
                            if (shapeModel.style.backgroundColor) {
                                path.setAttribute('fill', shapeModel.style.backgroundColor);
                            }
                            if (shapeModel.style.outline) {
                                const outlineParts: string[] = shapeModel.style.outline.split(' ');
                                const width: string = outlineParts[0];
                                const dashType: string = outlineParts[1];
                                const color: string = outlineParts.length > 2 ? outlineParts.slice(2).join(' ') : '';
                                path.setAttribute('stroke', color);
                                path.setAttribute('stroke-width', parseFloat(width).toString());
                                switch (dashType.toLowerCase()) {
                                case 'solid':
                                    path.removeAttribute('stroke-dasharray');
                                    break;
                                case 'dashed':
                                    path.setAttribute('stroke-dasharray', '8 4');
                                    break;
                                case 'dotted':
                                    path.setAttribute('stroke-dasharray', '2 2');
                                    break;
                                }
                            }
                        }
                    }
                }
            }
        }
    }
    private updateTextContent(element: HTMLElement, shapeModel: ShapeModel): void {
        const textContainer: HTMLElement | null = element.querySelector('.e-ss-textbox-container');
        if (!textContainer) {
            this.createTextBoxElement(element, shapeModel);
            return;
        }
        const config: { width: string, height: string, left: string, top: string } =
            this.shapeTextAreaConfig[shapeModel.type as string] ||
            { width: '100%', height: '100%', left: '0%', top: '0%' };
        textContainer.style.left = config.left;
        textContainer.style.top = config.top;
        textContainer.style.width = config.width;
        textContainer.style.height = config.height;
        const textContentElement: HTMLElement | null = textContainer.querySelector('.e-ss-textbox-content');
        if (textContentElement && !this.parent.isShapeTextEdit) {
            if (textContainer) {
                if (shapeModel.richText && shapeModel.richText.length) {
                    this.parent.notify(renderRichText, { container: textContentElement, richText: shapeModel.richText });
                } else {
                    textContentElement.innerText = shapeModel.text || '';
                }
                this.scaleShapeTextFont(textContentElement);
            }
            if (shapeModel.style) {
                if (shapeModel.style.fontFamily) {
                    textContentElement.style.fontFamily = shapeModel.style.fontFamily;
                } else {
                    textContentElement.style.fontFamily = '';
                }
                if (shapeModel.style.fontSize) {
                    textContentElement.style.fontSize = shapeModel.style.fontSize;
                } else {
                    textContentElement.style.fontSize = '';
                }
                if (shapeModel.style.fontWeight) {
                    textContentElement.style.fontWeight = shapeModel.style.fontWeight;
                } else {
                    textContentElement.style.fontWeight = '';
                }
                if (shapeModel.style.fontStyle) {
                    textContentElement.style.fontStyle = shapeModel.style.fontStyle;
                } else {
                    textContentElement.style.fontStyle = '';
                }
                if (shapeModel.style.textDecoration &&
                    shapeModel.style.textDecoration !== 'none') {
                    textContentElement.style.textDecoration = shapeModel.style.textDecoration;
                } else {
                    textContentElement.style.textDecoration = '';
                }
                if (shapeModel.style.color) {
                    textContentElement.style.color = shapeModel.style.color;
                } else {
                    textContentElement.style.color = shapeModel.type === 'TextBox' || shapeModel.isTextBox ? '#000000' : '#FFFFFF';
                }
            }
        }
    }
    private deleteShape(args: { id: string, isPublic?: boolean, isUndoRedo?: boolean }): void {
        const sheet: SheetModel = this.parent.getActiveSheet();
        const shapes: ShapeModel[] = this.getShapes(sheet);
        const shape: ShapeModel = shapes.find((shape: ShapeModel) => shape.id === args.id);
        if (!args.isUndoRedo && !args.isPublic && shape) {
            const deleteArgs: { options: ShapeModel, sheetIndex: number, cancel: boolean } = {
                options: this.getShapeCopy(shape), sheetIndex: this.parent.activeSheetIndex, cancel: false };
            const deleteBeginArgs: { action: string, eventArgs: object, skipReadOnly?: boolean } = {
                action: 'deleteShape', eventArgs: deleteArgs };
            this.parent.notify(beginAction, deleteBeginArgs);
            if (deleteArgs.cancel) {
                return;
            }
            if (!deleteBeginArgs.skipReadOnly && isReadOnlyCells(this.parent)) {
                this.parent.notify(readonlyAlert, null);
                return;
            }
        }
        const shapeElement: HTMLElement = document.getElementById(args.id) as HTMLElement;
        if (shapeElement) {
            shapeElement.remove();
        }
        this.parent.notify(removeShapeFormat, {});
        this.parent.notify(deleteShapeModel, { id: args.id, sheet: this.parent.activeSheetIndex });
        if (!args.isUndoRedo && !args.isPublic && shape) {
            this.parent.notify(completeAction, {
                eventArgs: { options: this.getShapeCopy(shape), sheetIndex: this.parent.activeSheetIndex },
                action: 'deleteShape'
            });
        }
    }
    private getShapeCopy(shape: ShapeModel): ShapeModel {
        const copy: ShapeModel = {
            id: shape.id, type: shape.type, address: Array.isArray(shape.address) ? shape.address.slice() : shape.address,
            left: shape.left, top: shape.top, width: shape.width, height: shape.height, text: shape.text,
            isTextBox: shape.isTextBox, rotation: shape.rotation, style: this.getShapeStyleCopy(shape.style)
        };
        if (shape.richText) {
            copy.richText = shape.richText.map((rcText: RichTextModel) => ({
                text: rcText.text,
                style: rcText.style ? {
                    backgroundColor: rcText.style.backgroundColor, color: rcText.style.color,
                    fontFamily: rcText.style.fontFamily, fontSize: rcText.style.fontSize, fontStyle: rcText.style.fontStyle,
                    fontWeight: rcText.style.fontWeight, textDecoration: rcText.style.textDecoration,
                    verticalAlign: rcText.style.verticalAlign
                } : undefined
            }));
        }
        return copy;
    }
    private getShapeStyleCopy(style: ShapeStyleModel): ShapeStyleModel {
        return style ? { backgroundColor: style.backgroundColor, outline: style.outline, color: style.color,
            fontFamily: style.fontFamily, fontWeight: style.fontWeight, fontStyle: style.fontStyle, fontSize: style.fontSize,
            textDecoration: style.textDecoration } : {};
    }
    private getShapes(sheet: SheetModel): ShapeModel[] {
        if (!sheet.shapes) {
            this.parent.setSheetPropertyOnMute(sheet, 'shapes', []);
        }
        return sheet.shapes;
    }
    private addEventListener(): void {
        this.parent.on(setShape, this.setShape, this);
        this.parent.on(deleteShape, this.deleteShape, this);
        this.parent.on(activateShapeDrawMode, this.activateDrawMode, this);
        this.parent.on(refreshShapeObj, this.refreshShapeObj, this);
        this.parent.on('refreshShapeSize', this.refreshShapeSize, this);
        this.parent.on(shapeTextEdit, this.handleShapeTextEdit, this);
        this.parent.on(editShapeText, this.handleEditShapeText, this);
        this.parent.on('changeSelectedShapeType', this.changeSelectedShapeType, this);
        this.parent.on('applyShapeStyle', this.applyShapeStyle, this);
        this.parent.on('applyShapeFillColor', this.applyShapeFillColor, this);
        this.parent.on('applyShapeOutlineStyle', this.applyShapeOutlineStyle, this);
        this.parent.on('applyShapeTextStyle', this.applyShapeTextStyle, this);
        this.parent.on('shapeStyleChange', this.handleShapeStyleChange, this);
        this.parent.on('storeShapeRichText', this.storeShapeRichText, this);
        this.parent.on(renderShapes, this.renderShapes, this);
        this.parent.on(showShapePane, this.showShapePane, this);
        this.parent.on(refreshShapePaneUI, this.refreshShapePaneUI, this);
    }
    private removeEventListener(): void {
        if (!this.parent.isDestroyed) {
            this.parent.off(setShape, this.setShape);
            this.parent.off(deleteShape, this.deleteShape);
            this.parent.off(activateShapeDrawMode, this.activateDrawMode);
            this.parent.off(refreshShapeObj, this.refreshShapeObj);
            this.parent.off('refreshShapeSize', this.refreshShapeSize);
            this.parent.off(shapeTextEdit, this.handleShapeTextEdit);
            this.parent.off(editShapeText, this.handleEditShapeText);
            this.parent.off('changeSelectedShapeType', this.changeSelectedShapeType);
            this.parent.off('applyShapeStyle', this.applyShapeStyle);
            this.parent.off('applyShapeFillColor', this.applyShapeFillColor);
            this.parent.off('applyShapeOutlineStyle', this.applyShapeOutlineStyle);
            this.parent.off('applyShapeTextStyle', this.applyShapeTextStyle);
            this.parent.off('shapeStyleChange', this.handleShapeStyleChange);
            this.parent.off(renderShapes, this.renderShapes);
            this.parent.off(showShapePane, this.showShapePane);
            this.parent.off('storeShapeRichText', this.storeShapeRichText);
            this.parent.off(refreshShapePaneUI, this.refreshShapePaneUI);
        }
        this.removeDrawingEventListeners();
    }
    private refreshShapeSize(args: {
        currentTop: number, currentLeft: number, currentHeight: number, currentWidth: number,
        prevHeight: number, prevWidth: number, id: string }): void {
        const shapeElement: HTMLElement = document.getElementById(args.id);
        if (shapeElement) {
            const sheet: SheetModel = getSheet(this.parent, this.parent.activeSheetIndex);
            if (sheet.shapes) {
                for (let i: number = 0; i < sheet.shapes.length; i++) {
                    const shape: ShapeModel = sheet.shapes[i as number];
                    if (shape.id === args.id) {
                        shape.top = args.currentTop;
                        shape.left = args.currentLeft;
                        shape.width = args.currentWidth;
                        shape.height = args.currentHeight;
                        if (args.currentWidth !== args.prevWidth || args.currentHeight !== args.prevHeight) {
                            this.styleShapeOverlay(shapeElement, shape);
                        }
                        break;
                    }
                }
            }
        }
    }
    private refreshShapeObj(args: {
        prevTop: number, prevLeft: number, currentTop: number, currentLeft: number,
        currentHeight: number, currentWidth: number, prevHeight: number, prevWidth: number,
        currentRowIdx?: number, currentColIdx?: number, prevRowIdx?: number,
        prevColIdx?: number, id: string, sheetIdx?: number, isUndoRedo?: boolean
    }): void {
        const sheetIndex: number = args.sheetIdx !== undefined ? args.sheetIdx : this.parent.activeSheetIndex;
        const sheet: SheetModel = getSheet(this.parent, sheetIndex);
        if (sheet.shapes) {
            for (let i: number = 0; i < sheet.shapes.length; i++) {
                const shape: ShapeModel = sheet.shapes[i as number];
                if (shape.id === args.id) {
                    const minWidth: number = 10;
                    const minHeight: number = 10;
                    const newWidth: number = Math.max(args.currentWidth, minWidth);
                    const newHeight: number = Math.max(args.currentHeight, minHeight);
                    shape.top = args.currentTop;
                    shape.left = args.currentLeft;
                    shape.width = newWidth;
                    shape.height = newHeight;
                    if (args.currentRowIdx !== undefined && args.currentColIdx !== undefined) {
                        shape.address = [args.currentRowIdx, args.currentColIdx];
                    }
                    if (args.isUndoRedo && sheetIndex === this.parent.activeSheetIndex) {
                        const shapeElement: HTMLElement = document.getElementById(args.id);
                        if (shapeElement) {
                            shapeElement.style.height = `${args.currentHeight}px`;
                            shapeElement.style.width = `${args.currentWidth}px`;
                            const frozenRow: number = this.parent.frozenRowCount(sheet);
                            const frozenCol: number = this.parent.frozenColCount(sheet);
                            if (frozenRow || frozenCol) {
                                if (args.currentRowIdx < frozenRow || args.currentColIdx < frozenCol) {
                                    this.parent.element.querySelector('#' + this.parent.element.id + '_sheet').appendChild(shapeElement);
                                } else {
                                    this.parent.getMainContent().appendChild(shapeElement);
                                }
                                this.parent.serviceLocator.getService<Overlay>(overlay).adjustFreezePaneSize(
                                    { top: args.currentTop, left: args.currentLeft }, shapeElement,
                                    getCellAddress(args.currentRowIdx, args.currentColIdx));
                                const shapeEle: HTMLElement = shapeElement.querySelector('.e-ss-shape');
                                if (shapeEle) {
                                    focus(shapeEle);
                                }
                            } else {
                                shapeElement.style.top = `${args.currentTop}px`;
                                shapeElement.style.left = `${args.currentLeft}px`;
                            }
                            this.styleShapeOverlay(shapeElement, shape);
                        }
                    }
                    break;
                }
            }
        }
        if (!args.isUndoRedo) {
            this.parent.notify(completeAction, { eventArgs: args, action: 'shapeRefresh' });
        }
    }
    private refreshShapePaneUI(): void {
        if (!this.parent.element.querySelector(`#${this.parent.element.id}_shape-format_panel`)) {
            return;
        }
        const activeShape: HTMLElement = this.parent.element.querySelector('.e-ss-overlay-active.e-ss-shape') as HTMLElement;
        if (!activeShape) {
            return;
        }
        const sheet: SheetModel = this.parent.getActiveSheet();
        if (!sheet || !sheet.shapes) {
            return;
        }
        const shape: ShapeModel = sheet.shapes.find((item: ShapeModel) => item.id === activeShape.id);
        if (!shape) {
            return;
        }
        const fillColor: string = shape.style && shape.style.backgroundColor ? shape.style.backgroundColor : 'transparent';
        this.selectedFillColor = fillColor !== 'transparent' ? fillColor : '#176481';
        if (this.fillColorPicker) {
            this.fillColorPicker.value = this.selectedFillColor;
            this.fillColorPicker.dataBind();
        }
        if (fillColor === 'transparent') {
            this.fillNoRadio.checked = true;
            this.fillNoRadio.dataBind();
            this.fillSolidRadio.checked = false;
            this.fillSolidRadio.dataBind();
        } else {
            this.fillNoRadio.checked = false;
            this.fillNoRadio.dataBind();
            this.fillSolidRadio.checked = true;
            this.fillSolidRadio.dataBind();
        }
        if (this.fillColorHolder) {
            this.fillColorHolder.style.display = fillColor === 'transparent' ? 'none' : '';
        }
        const outline: string = shape.style && shape.style.outline ? shape.style.outline : '0px solid #000000';
        const outlineParts: string[] = outline.split(' ');
        const lineWidth: number = parseFloat(outlineParts[0]);
        const dashType: string = outlineParts[1];
        const outlineColor: string = outlineParts.slice(2).join(' ');
        if (this.outlineColorPicker && outlineColor !== 'transparent') {
            this.outlineColorPicker.value = outlineColor;
            this.outlineColorPicker.dataBind();
        }

        if (this.outlineWidthBox) {
            this.outlineWidthBox.value = lineWidth;
            this.outlineWidthBox.dataBind();
        }
        const noLine: boolean = lineWidth <= 0;
        if (this.lineNoRadio && this.lineSolidRadio) {
            this.lineNoRadio.checked = noLine;
            this.lineNoRadio.dataBind();
            this.lineSolidRadio.checked = !noLine;
            this.lineSolidRadio.dataBind();
        }
        if (this.lineOptionsContainer) {
            this.lineOptionsContainer.style.display = noLine ? 'none' : '';
        }
        if (this.dashTypeDdb) {
            const iconEle: HTMLElement = this.dashTypeDdb.element.querySelector('.e-selected-icon') as HTMLElement;
            if (iconEle) {
                iconEle.classList.remove(
                    'e-shape-outline-1px',
                    'e-shape-outline-2px',
                    'e-shape-outline-3px',
                    'e-shape-outline-dashed',
                    'e-shape-outline-dotted'
                );
                if (dashType.toLowerCase() === 'dashed') {
                    iconEle.classList.add('e-shape-outline-dashed');
                } else if (dashType.toLowerCase() === 'dotted') {
                    iconEle.classList.add('e-shape-outline-dotted');
                } else {
                    const widthClass: string = lineWidth >= 3 ? 'e-shape-outline-3px' : lineWidth >= 2 ? 'e-shape-outline-2px' :
                        'e-shape-outline-1px';
                    iconEle.classList.add(widthClass);
                }
            }
        }
        const textColor: string = shape.style && shape.style.color ?
            shape.style.color :
            (shape.isTextBox ? '#000000' : '#FFFFFF');
        this.selectedTextColor = textColor;
        if (this.textColorPicker && textColor !== 'transparent') {
            this.textColorPicker.value = textColor;
            this.textColorPicker.dataBind();
        }
        if (this.textFillNoRadio && this.textFillSolidRadio) {
            const noTextFill: boolean = textColor === 'transparent';
            this.textFillNoRadio.checked = noTextFill;
            this.textFillNoRadio.dataBind();
            this.textFillSolidRadio.checked = !noTextFill;
            this.textFillSolidRadio.dataBind();
            if (this.textColorWrapper) {
                this.textColorWrapper.style.display = noTextFill ? 'none' : '';
            }
        }
        if (this.fontFamilyDdb) {
            this.fontFamilyDdb.content = shape.style && shape.style.fontFamily ? shape.style.fontFamily : 'Calibri';
            this.fontFamilyDdb.dataBind();
        }
        if (this.fontSizeDdb) {
            const fontSize: string = (shape.style && shape.style.fontSize ? shape.style.fontSize : '11pt').replace('pt', '');
            this.fontSizeDdb.content = fontSize;
            this.fontSizeDdb.dataBind();
        }
        if (this.fontStyleDdb) {
            this.fontStyleDdb.content = shape.style && shape.style.fontStyle === 'italic' ? 'Italic' : 'Normal';
            this.fontStyleDdb.dataBind();
        }
        if (this.fontWeightDdb) {
            this.fontWeightDdb.content = shape.style && shape.style.fontWeight === 'bold' ? 'Bold' : 'Normal';
            this.fontWeightDdb.dataBind();
        }
    }

    private handleShapeTextEdit(args: { id: string, text: string, richText?: RichTextModel[], sheetIndex: number }): void {
        const shapeElement: HTMLElement = document.getElementById(args.id);
        if (shapeElement) {
            if (shapeElement.querySelector('.e-ss-textbox-content')) {
                const textContainer: HTMLElement = shapeElement.querySelector('.e-ss-textbox-content') as HTMLElement;
                if (textContainer) {
                    if (args.richText && args.richText.length) {
                        this.parent.notify(renderRichText, { container: textContainer, richText: args.richText });
                    } else {
                        textContainer.innerText = args.text;
                    }
                }
            }
        }
        this.parent.notify(shapeTextEditModel, {
            id: args.id,
            text: args.text,
            richText: args.richText,
            sheet: args.sheetIndex
        });
    }
    private createShapeSVG(overlayElement: HTMLElement, shapeModel: ShapeModel): void {
        const svgContainer: HTMLElement = this.parent.createElement('div', { id: shapeModel.id + '_container', className: shapeModel.id + '_container' });
        svgContainer.style.position = 'relative';
        const svg: SVGSVGElement = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        svg.setAttribute('width', '100%');
        svg.setAttribute('height', '100%');
        svg.setAttribute('viewBox', `0 0 ${shapeModel.width} ${shapeModel.height}`);
        svg.setAttribute('overflow', 'visible');
        svg.setAttribute('preserveAspectRatio', 'none');
        const pathGenerator: ShapePathGenerator | null = ShapeGeometryEngine.getPathGenerator((shapeModel.type as string));
        if (pathGenerator) {
            const pathData: string = pathGenerator.getPath((shapeModel.width as number), (shapeModel.height as number));
            const path: SVGPathElement = document.createElementNS('http://www.w3.org/2000/svg', 'path');
            path.setAttribute('d', pathData);
            const isTextBox: boolean = shapeModel.type === 'TextBox' || shapeModel.isTextBox;
            const fillColor: string = (shapeModel.style && shapeModel.style.backgroundColor) ? shapeModel.style.backgroundColor :
                (isTextBox ? '#FFFFFF' : '#176481');
            const outline: string = (shapeModel.style && shapeModel.style.outline) ? shapeModel.style.outline :
                (isTextBox ? '1px solid #BCBCBC' : '2px solid #000000');
            const outlineParts: string[] = outline.split(' ');
            const strokeWidth: number = parseFloat(outlineParts[0]);
            const strokeColor: string = outlineParts.slice(2).join(' ');
            path.setAttribute('fill', fillColor);
            path.setAttribute('stroke', strokeColor);
            path.setAttribute('stroke-width', strokeWidth.toString());
            path.setAttribute('vector-effect', 'non-scaling-stroke');
            path.setAttribute('fill-rule', 'evenodd');
            svg.appendChild(path);
        }
        svgContainer.appendChild(svg);
        overlayElement.appendChild(svgContainer);
        this.createTextBoxElement(overlayElement, shapeModel);
    }
    private shapeTextAreaConfig: { [key: string]: { width: string, height: string, left: string, top: string } } = {
        'Rect': { width: '96%', height: '96%', left: '2%', top: '2%' },
        'RoundRect': { width: '80%', height: '80%', left: '10%', top: '10%' },
        'Snip1Rect': { width: '80%', height: '80%', left: '10%', top: '10%' },
        'Snip2SameRect': { width: '80%', height: '80%', left: '10%', top: '10%' },
        'Snip2DiagRect': { width: '80%', height: '80%', left: '10%', top: '10%' },
        'SnipRoundRect': { width: '80%', height: '80%', left: '10%', top: '10%' },
        'Round1Rect': { width: '80%', height: '80%', left: '10%', top: '10%' },
        'Round2SameRect': { width: '80%', height: '80%', left: '10%', top: '10%' },
        'Round2DiagRect': { width: '80%', height: '80%', left: '10%', top: '10%' },
        'TextBox': { width: '96%', height: '96%', left: '2%', top: '2%' },
        'Ellipse': { width: '70%', height: '70%', left: '15%', top: '15%' },
        'Diamond': { width: '50%', height: '50%', left: '25%', top: '25%' },
        'Parallelogram': { width: '50%', height: '90%', left: '25%', top: '5%' },
        'Trapezoid': { width: '60%', height: '75%', left: '20%', top: '20%' },
        'Pentagon': { width: '60%', height: '60%', left: '20%', top: '15%' },
        'Hexagon': { width: '60%', height: '60%', left: '20%', top: '20%' },
        'Heptagon': { width: '60%', height: '60%', left: '20%', top: '20%' },
        'Octagon': { width: '70%', height: '70%', left: '15%', top: '15%' },
        'Decagon': { width: '60%', height: '60%', left: '20%', top: '20%' },
        'Dodecagon': { width: '60%', height: '60%', left: '20%', top: '20%' },
        'Frame': { width: '50%', height: '50%', left: '25%', top: '25%' },
        'HalfFrame': { width: '50%', height: '50%', left: '25%', top: '25%' },
        'Pie': { width: '60%', height: '60%', left: '20%', top: '20%' },
        'Teardrop': { width: '55%', height: '55%', left: '22.5%', top: '22.5%' },
        'Chord': { width: '75%', height: '75%', left: '12.5%', top: '12.5%' },
        'Plus': { width: '95%', height: '25%', left: '2%', top: '37%' },
        'Donut': { width: '55%', height: '55%', left: '22.5%', top: '22.5%' },
        'Heart': { width: '45%', height: '40%', left: '27.5%', top: '35%' },
        'RightArrow': { width: '75%', height: '45%', left: '5%', top: '25%' },
        'LeftArrow': { width: '75%', height: '45%', left: '20%', top: '25%' },
        'UpArrow': { width: '35%', height: '75%', left: '32.5%', top: '20%' },
        'DownArrow': { width: '35%', height: '75%', left: '32.5%', top: '5%' },
        'LeftRightArrow': { width: '70%', height: '35%', left: '15%', top: '32.5%' },
        'UpDownArrow': { width: '35%', height: '70%', left: '32.5%', top: '15%' },
        'QuadArrow': { width: '70%', height: '15%', left: '15%', top: '42%' },
        'NotchedRightArrow': { width: '65%', height: '35%', left: '15%', top: '32.5%' },
        'StripedRightArrow': { width: '65%', height: '35%', left: '15%', top: '32.5%' },
        'HomePlate': { width: '65%', height: '90%', left: '5%', top: '5%' },
        'Chevron': { width: '50%', height: '50%', left: '32.5%', top: '25%' },
        'RightArrowCallout': { width: '55%', height: '96%', left: '2%', top: '2%' },
        'LeftArrowCallout': { width: '55%', height: '96%', left: '42%', top: '2%' },
        'UpArrowCallout': { width: '96%', height: '54%', left: '2%', top: '44%' },
        'DownArrowCallout': { width: '96%', height: '54%', left: '2%', top: '2%' },
        'MathPlus': { width: '60%', height: '15%', left: '20%', top: '42%' },
        'MathMinus': { width: '70%', height: '20%', left: '15%', top: '40%' },
        'MathMultiply': { width: '30%', height: '30%', left: '35%', top: '35%' },
        'MathDivide': { width: '75%', height: '15%', left: '13%', top: '42%' },
        'MathEqual': { width: '75%', height: '40%', left: '12%', top: '30%' },
        'Star4': { width: '35%', height: '35%', left: '32.5%', top: '32.5%' },
        'Star5': { width: '35%', height: '35%', left: '32.5%', top: '32.5%' },
        'Star6': { width: '40%', height: '40%', left: '30%', top: '30%' },
        'Star7': { width: '40%', height: '40%', left: '30%', top: '30%' },
        'Star8': { width: '45%', height: '45%', left: '27.5%', top: '27.5%' },
        'Star10': { width: '38%', height: '38%', left: '32%', top: '30%' },
        'Star12': { width: '38%', height: '32%', left: '32%', top: '32%' },
        'Star16': { width: '38%', height: '32%', left: '32%', top: '32%' },
        'Star24': { width: '38%', height: '32%', left: '32%', top: '32%' },
        'Star32': { width: '38%', height: '32%', left: '32%', top: '32%' }
    };
    private createTextBoxElement(overlayElement: HTMLElement, shapeModel: ShapeModel): void {
        const config: { width: string, height: string, left: string, top: string } =
            this.shapeTextAreaConfig[shapeModel.type as string] ||
            { width: '100%', height: '100%', left: '0%', top: '0%' };
        const textBoxContainer: HTMLElement = this.parent.createElement('div', {
            id: shapeModel.id + '_textbox_container',
            className: 'e-ss-textbox-container'
        });
        textBoxContainer.style.position = 'absolute';
        textBoxContainer.style.left = config.left;
        textBoxContainer.style.top = config.top;
        textBoxContainer.style.width = config.width;
        textBoxContainer.style.height = config.height;
        textBoxContainer.style.boxSizing = 'border-box';
        textBoxContainer.style.pointerEvents = 'auto'; // Ensure container can receive events
        textBoxContainer.style.zIndex = '2'; // Ensure text box is above other elements
        const textBox: HTMLDivElement = this.parent.createElement('div', {
            id: shapeModel.id + '_textbox',
            className: 'e-ss-textbox-content'
        }) as HTMLDivElement;
        textBox.style.width = '100%';
        textBox.style.height = '100%';
        textBox.style.padding = '5px';
        textBox.style.boxSizing = 'border-box';
        textBox.style.overflow = 'hidden';
        textBox.style.wordWrap = 'break-word';
        textBox.style.whiteSpace = 'pre-wrap';
        textBox.style.outline = 'none';
        textBox.style.fontFamily = 'Calibri';
        textBox.style.fontSize = '13px';
        textBox.style.pointerEvents = 'auto';
        textBox.style.zIndex = '3';
        textBox.style.cursor = 'text';
        if (textBoxContainer) {
            if (shapeModel.style && shapeModel.style.color) {
                textBox.style.color = shapeModel.style.color;
            } else {
                textBox.style.color = shapeModel.type === 'TextBox' ? '#000000' : '#FFFFFF';
            }
            if (shapeModel.richText && shapeModel.richText.length) {
                this.parent.notify(renderRichText, { container: textBox, richText: shapeModel.richText });
            } else {
                textBox.innerText = shapeModel.text || '';
            }
            this.scaleShapeTextFont(textBox);
        }
        if (shapeModel.isTextBox) {
            textBox.addEventListener('click', this.onTextBoxDoubleClick.bind(this, shapeModel.id as string));
            textBox.addEventListener('dblclick', this.onTextBoxDoubleClick.bind(this, shapeModel.id as string));
        } else {
            textBox.addEventListener('dblclick', this.onTextBoxDoubleClick.bind(this, shapeModel.id as string));
        }
        textBoxContainer.appendChild(textBox);
        overlayElement.appendChild(textBoxContainer);
    }
    private onTextBoxDoubleClick(shapeId: string, event: Event): void {
        event.stopPropagation();
        event.preventDefault();
        const textBox: HTMLDivElement = document.getElementById(shapeId + '_textbox') as HTMLDivElement;
        if (textBox) {
            if (textBox.contentEditable === 'true') { return; }
            const editArgs: { id: string, sheetIndex: number, cancel: boolean } = {
                id: shapeId, sheetIndex: this.parent.activeSheetIndex, cancel: false };
            const editBeginArgs: { action: string, eventArgs: object, skipReadOnly?: boolean } = {
                action: 'shapeTextEdit', eventArgs: editArgs };
            this.parent.notify(beginAction, editBeginArgs);
            if (editArgs.cancel) { return; }
            if (!editBeginArgs.skipReadOnly && isReadOnlyCells(this.parent)) {
                this.parent.notify(readonlyAlert, null);
                return;
            }
            const sheet: SheetModel = this.parent.getActiveSheet();
            const shape: ShapeModel = sheet.shapes && sheet.shapes.find((shape: ShapeModel) => shape.id === shapeId);
            this.originalShapeRichText = (shape && shape.richText ? this.getShapeCopy(shape).richText : []) as unknown as
                { [key: string]: RichTextModel[] };
            const originalValue: string = textBox.innerText || '';
            textBox.contentEditable = 'true';
            textBox.focus();
            this.parent.isShapeTextEdit = true;
            this.setShapeCursorPosition(textBox);
            textBox.dataset.originalText = originalValue;
            const onBlur: (e: FocusEvent) => void = (e: FocusEvent): void => {
                const target: HTMLElement = e.relatedTarget as HTMLElement;
                if (target && (closest(target, '.e-ribbon') || closest(target, '.e-shape-format-panel') ||
                    closest(target, '.e-dropdown-popup') || closest(target, '.e-popup') || target.classList.contains('e-btn-icon'))) {
                    textBox.focus();
                    return;
                }
                const newText: string = textBox.innerText || '';
                textBox.removeEventListener('blur', onBlur);
                textBox.removeEventListener('keydown', onKeyDown);
                textBox.contentEditable = 'false';
                this.parent.isShapeTextEdit = false;
                const textChanged: boolean = originalValue !== newText;
                const richTextChanged: boolean =
                    JSON.stringify(this.originalShapeRichText[shapeId as string] || []) !==
                    JSON.stringify(this.pendingShapeRichText[shapeId as string] || []);
                const richText: RichTextModel[] = this.pendingShapeRichText[shapeId as string] ||
                    this.originalShapeRichText[shapeId as string];
                if (textChanged || richTextChanged) {
                    this.parent.notify(shapeTextEdit, {
                        id: shapeId,
                        text: newText,
                        richText: richText,
                        sheetIndex: this.parent.activeSheetIndex
                    });
                    this.parent.notify(completeAction, {
                        eventArgs: {
                            id: shapeId,
                            before: originalValue,
                            after: newText,
                            beforeRichText: this.originalShapeRichText,
                            afterRichText: richText,
                            sheetIndex: this.parent.activeSheetIndex
                        },
                        action: 'shapeTextEdit'
                    });
                }
                delete this.pendingShapeRichText[shapeId as string];
                delete this.originalShapeRichText[shapeId as string];
            };
            const onKeyDown: (e: KeyboardEvent) => void = (e: KeyboardEvent): void => {
                if (e.key === 'Escape') {
                    e.preventDefault();
                    e.stopPropagation();
                    textBox.textContent = textBox.dataset.originalText || '';
                    delete this.pendingShapeRichText[shapeId as string];
                    delete this.originalShapeRichText[shapeId as string];
                    textBox.blur();
                }
                if (this.parent.isShapeTextEdit && e.ctrlKey && e.key.toLowerCase() === 'a') {
                    e.preventDefault();
                    e.stopPropagation();
                    const selection: Selection = window.getSelection();
                    const range: Range = document.createRange();
                    range.selectNodeContents(textBox);
                    selection.removeAllRanges();
                    selection.addRange(range);
                    return;
                }
            };
            textBox.addEventListener('blur', onBlur);
            textBox.addEventListener('keydown', onKeyDown);
        }
    }
    private setShapeCursorPosition(textBox: HTMLDivElement): void {
        if (textBox.textContent.length) {
            const selection: Selection = window.getSelection();
            const range: Range = document.createRange();
            const lastNode: HTMLElement = textBox.lastChild as HTMLElement;
            const isLastEle: boolean = lastNode && lastNode.nodeType === Node.ELEMENT_NODE;
            if (isLastEle && (lastNode.classList.contains('e-vert-sub') || lastNode.classList.contains('e-vert-super'))) {
                const tn: Text = document.createTextNode('\u200B');
                textBox.appendChild(tn);
                range.setStart(tn, 1);
                range.collapse(true);
            } else {
                const selectNode: Node = textBox.lastChild;
                if (selectNode && selectNode.nodeType === Node.ELEMENT_NODE && (selectNode as HTMLElement).tagName === 'BR') {
                    const tn: Text = document.createTextNode('\u200B');
                    textBox.appendChild(tn);
                    range.setStart(tn, 1);
                    range.collapse(true);
                }
                else {
                    range.setStart(isLastEle ? selectNode.firstChild : selectNode, (selectNode.textContent || '').length);
                    range.collapse(true);
                }
            }
            selection.removeAllRanges();
            selection.addRange(range);
        }
        textBox.focus();
    }
    private handleEditShapeText(args: { id: string }): void {
        const textBox: HTMLElement = document.getElementById(args.id + '_textbox');
        if (textBox) {
            textBox.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
        }
    }
    /**
     * To Remove the event listeners.
     *
     * @returns {void} - To Remove the event listeners.
     */
    public destroy(): void {
        this.removeEventListener();
        this.parent = null;
    }
    private updateShape(shapeModel: ShapeModel): void {
        const shapeElement: HTMLElement = document.getElementById(shapeModel.id as string);
        if (!shapeElement) {
            return;
        }
        shapeElement.style.width = `${shapeModel.width}px`;
        shapeElement.style.height = `${shapeModel.height}px`;
        if (!isNullOrUndefined(shapeModel.left)) {
            shapeElement.style.left = `${shapeModel.left}px`;
        }
        if (!isNullOrUndefined(shapeModel.top)) {
            shapeElement.style.top = `${shapeModel.top}px`;
        }
        if (!isNullOrUndefined(shapeModel.rotation)) {
            shapeElement.style.transform = `rotate(${shapeModel.rotation}deg)`;
        }
        this.styleShapeOverlay(shapeElement, shapeModel);
    }
    private changeSelectedShapeType(args: { shapeType: ShapeType, shapeId?: string,
        sheetIndex?: number, isUndoRedo?: boolean, isFromUpdateAction?: boolean }): void {
        let selectedShape: HTMLElement | null = null;
        let shapeId: string | null = null;
        let sheet: SheetModel | null = null;
        if (args.shapeId) {
            shapeId = args.shapeId;
            selectedShape = document.getElementById(shapeId);
            if (args.sheetIndex !== undefined && args.sheetIndex !== null) {
                sheet = this.parent.sheets[args.sheetIndex];
            }
        } else {
            selectedShape = this.parent.element.querySelector('.e-ss-overlay-active.e-ss-shape');
            if (selectedShape) {
                shapeId = selectedShape.id;
                sheet = this.parent.getActiveSheet();
            }
        }
        if (sheet && shapeId) {
            const shapes: ShapeModel[] = this.getShapes(sheet);
            const shapeIndex: number = shapes.findIndex((shape: ShapeModel) => shape.id === shapeId);
            if (shapeIndex > -1) {
                const shapeModel: ShapeModel = shapes[shapeIndex as number];
                const previousType: string = shapeModel.type;
                shapeModel.type = args.shapeType;
                if (selectedShape) {
                    selectedShape.classList.remove(`e-ss-${previousType.toLowerCase().replace(/\s+/g, '-')}`);
                    selectedShape.classList.add(`e-ss-${args.shapeType.toLowerCase().replace(/\s+/g, '-')}`);
                    this.styleShapeOverlay(selectedShape, shapeModel);
                }
                this.parent.notify(setShapeModel, { options: [shapeModel] });
                if (!args.isUndoRedo && !args.isFromUpdateAction) {
                    this.parent.notify(completeAction, {
                        eventArgs: {
                            id: shapeId, beforeType: previousType, afterType: args.shapeType,
                            sheetIndex: args.sheetIndex !== undefined ? args.sheetIndex : this.parent.activeSheetIndex
                        },
                        action: 'shapeTypeChange'
                    });
                }
            }
        }
    }
    private applyShapeStyle(args: { fillColor: string; outlineColor: string; textColor: string;
        styleIndex?: number; isUndoRedo?: boolean; }): void {
        const selectedShape: HTMLElement = this.parent.element.querySelector('.e-ss-overlay-active.e-ss-shape');
        if (selectedShape) {
            const shapeId: string = selectedShape.id;
            const sheet: SheetModel = this.parent.getActiveSheet();
            const shapes: ShapeModel[] = this.getShapes(sheet);
            const shapeIndex: number = shapes.findIndex((shape: ShapeModel) => shape.id === shapeId);
            if (shapeIndex > -1) {
                const shapeModel: ShapeModel = shapes[shapeIndex as number];
                const previousStyle: ShapeStyleModel = this.getShapeStyleCopy(shapeModel.style);
                if (!shapeModel.style) { shapeModel.style = {}; }
                if (args.fillColor) {
                    shapeModel.style.backgroundColor = args.fillColor;
                }
                if (args.outlineColor) {
                    shapeModel.style.outline = this.updateOutline(shapeModel.style.outline, { color: args.outlineColor });
                }
                if (args.textColor) { shapeModel.style.color = args.textColor; }
                this.styleShapeOverlay(selectedShape, shapeModel);
                this.parent.notify(setShapeModel, { options: [shapeModel] });
                if (!args.isUndoRedo) {
                    this.parent.notify(completeAction, {
                        eventArgs: {
                            id: shapeId,
                            beforeStyle: previousStyle,
                            afterStyle: this.getShapeStyleCopy(shapeModel.style),
                            sheetIndex: this.parent.activeSheetIndex
                        },
                        action: 'shapeStyleChange'
                    });
                }
            }
        }
    }
    private updateOutline(currentOutline: string, options: { width?: number; dashType?: string; color?: string; }): string {
        const outlineParts: string[] = (currentOutline || '1px solid black').split(' ');
        let width: string = outlineParts[0];
        let dashType: string = outlineParts[1];
        let color: string = outlineParts.slice(2).join(' ');
        if (options.width !== undefined) {
            width = `${options.width}px`;
        }
        if (options.dashType !== undefined) {
            dashType = options.dashType;
        }
        if (options.color !== undefined) {
            color = options.color;
        }
        return `${width} ${dashType} ${color}`;
    }
    private applyShapeTextStyle(args: { style?: ShapeStyleModel, isUndoRedo?: boolean }): void {
        const selectedShape: HTMLElement = this.parent.element.querySelector('.e-ss-overlay-active.e-ss-shape');
        if (selectedShape) {
            const shapeId: string = selectedShape.id;
            const sheet: SheetModel = this.parent.getActiveSheet();
            const shapes: ShapeModel[] = this.getShapes(sheet);
            const shapeIndex: number = shapes.findIndex((shape: ShapeModel) => shape.id === shapeId);
            if (shapeIndex > -1) {
                const shapeModel: ShapeModel = shapes[shapeIndex as number];
                if (!shapeModel.style) {
                    shapeModel.style = {};
                }
                const previousStyle: ShapeStyleModel = this.getShapeStyleCopy(shapeModel.style);
                if (args.style && args.style.textDecoration !== undefined) {
                    const newValue: string = args.style.textDecoration.toLowerCase();
                    const currentValue: string = (shapeModel.style.textDecoration || 'none').toLowerCase();
                    let finalTextDecoration: ShapeStyleModel['textDecoration'] = args.style.textDecoration;
                    if (currentValue === 'underline') {
                        finalTextDecoration = newValue === 'underline' ? 'none' : 'underline line-through';
                    } else if (currentValue === 'line-through') {
                        finalTextDecoration = newValue === 'line-through' ? 'none' : 'underline line-through';
                    } else if (currentValue === 'underline line-through') {
                        finalTextDecoration = newValue === 'underline' ? 'line-through' : 'underline';
                    }
                    args.style.textDecoration = finalTextDecoration;
                }
                if (args.style) {
                    Object.assign(shapeModel.style, args.style);
                    if (shapeModel.richText) {
                        for (let i: number = 0; i < shapeModel.richText.length; i++) {
                            const rcText: RichTextModel = shapeModel.richText[i as number];
                            rcText.style = Object.assign(rcText.style || {}, args.style);
                        }
                    }
                }
                this.styleShapeOverlay(selectedShape, shapeModel);
                this.parent.notify(setShapeModel, { options: [shapeModel] });
                if (!args.isUndoRedo) {
                    this.parent.notify(completeAction, {
                        eventArgs: {
                            id: shapeId,
                            beforeStyle: previousStyle,
                            afterStyle: this.getShapeStyleCopy(shapeModel.style),
                            sheetIndex: this.parent.activeSheetIndex
                        },
                        action: 'shapeTextStyleChange'
                    });
                }
            }
        }
    }
    private applyShapeFillColor(args: { color: string, isUndoRedo?: boolean }): void {
        const selectedShape: HTMLElement = this.parent.element.querySelector('.e-ss-overlay-active.e-ss-shape');
        if (selectedShape) {
            const shapeId: string = selectedShape.id;
            const sheet: SheetModel = this.parent.getActiveSheet();
            const shapes: ShapeModel[] = this.getShapes(sheet);
            const shapeIndex: number = shapes.findIndex((shape: ShapeModel) => shape.id === shapeId);
            if (shapeIndex > -1) {
                const shapeModel: ShapeModel = shapes[shapeIndex as number];
                if (!shapeModel.style) {
                    shapeModel.style = {};
                }
                const previousFillColor: string = shapeModel.style.backgroundColor || '';
                shapeModel.style.backgroundColor = args.color;
                this.styleShapeOverlay(selectedShape, shapeModel);
                this.parent.notify(setShapeModel, { options: [shapeModel] });
                if (!args.isUndoRedo) {
                    this.parent.notify(completeAction, {
                        eventArgs: {
                            id: shapeId,
                            beforeColor: previousFillColor,
                            afterColor: args.color,
                            sheetIndex: this.parent.activeSheetIndex
                        },
                        action: 'shapeFillColorChange'
                    });
                }
            }
        }
    }
    private applyShapeOutlineStyle(args: { color?: string; width?: number; dashType?: string; isUndoRedo?: boolean; }): void {
        const selectedShape: HTMLElement = this.parent.element.querySelector('.e-ss-overlay-active.e-ss-shape');
        if (selectedShape) {
            const shapeId: string = selectedShape.id;
            const sheet: SheetModel = this.parent.getActiveSheet();
            const shapes: ShapeModel[] = this.getShapes(sheet);
            const shapeIndex: number = shapes.findIndex((shape: ShapeModel) => shape.id === shapeId);
            if (shapeIndex > -1) {
                const shapeModel: ShapeModel = shapes[shapeIndex as number];
                if (!shapeModel.style) {
                    shapeModel.style = {};
                }
                const previousStyle: ShapeStyleModel = this.getShapeStyleCopy(shapeModel.style);
                shapeModel.style.outline = this.updateOutline(
                    shapeModel.style.outline, { width: args.width, dashType: args.dashType, color: args.color }
                );
                this.styleShapeOverlay(selectedShape, shapeModel);
                this.parent.notify(setShapeModel, { options: [shapeModel] });
                if (!args.isUndoRedo) {
                    this.parent.notify(
                        completeAction,
                        {
                            eventArgs: {
                                id: shapeId,
                                beforeStyle: previousStyle,
                                afterStyle: this.getShapeStyleCopy(shapeModel.style),
                                sheetIndex: this.parent.activeSheetIndex
                            },
                            action: 'shapeOutlineStyleChange'
                        }
                    );
                }
            }
        }
    }
    private handleShapeStyleChange(args: { id: string; sheetIndex: number; type?: ShapeType; style?: ShapeStyleModel; fillColor?: string;
        outlineColor?: string; outlineWidth?: number; outlineDashType?: string; isUndoRedo?: boolean; }): void {
        const sheet: SheetModel = getSheet(this.parent, args.sheetIndex);
        const shapes: ShapeModel[] = this.getShapes(sheet);
        const shapeIndex: number = shapes.findIndex((shape: ShapeModel) => shape.id === args.id);
        if (shapeIndex < 0) {
            return;
        }
        const shapeModel: ShapeModel = shapes[shapeIndex as number];
        if (!shapeModel.style) {
            shapeModel.style = {};
        }
        if (args.type !== undefined) {
            shapeModel.type = args.type;
        }
        if (args.style) {
            if (args.isUndoRedo) {
                shapeModel.style = this.getShapeStyleCopy(args.style);
            } else {
                Object.assign(shapeModel.style, args.style);
            }
        }
        if (args.fillColor !== undefined) {
            shapeModel.style.backgroundColor = args.fillColor;
        }
        if (args.outlineColor !== undefined || args.outlineWidth !== undefined || args.outlineDashType !== undefined) {
            shapeModel.style.outline = this.updateOutline(
                shapeModel.style.outline, { color: args.outlineColor, width: args.outlineWidth, dashType: args.outlineDashType }
            );
        }
        const shapeElement: HTMLElement = this.parent.element.querySelector(`#${args.id}`);
        if (shapeElement) { this.styleShapeOverlay(shapeElement, shapeModel); }
        this.parent.notify(setShapeModel, { options: [shapeModel] });
    }
    private storeShapeRichText(args: { shapeId: string, richText: RichTextModel[] }): void {
        if (!args.shapeId || !args.richText) {
            return;
        }
        this.pendingShapeRichText[args.shapeId] = args.richText;
    }
    private renderShapes(args: RenderShapesArgs): void {
        if (!args.sheet || !args.sheet.shapes || args.sheet.shapes.length === 0) {
            return;
        }
        const shapes: ShapeModel[] = args.sheet.shapes;
        const sheetIndex: number = getSheetIndex(this.parent, args.sheet.name);
        for (let i: number = 0; i < shapes.length; i++) {
            const shapeModel: ShapeModel = shapes[i as number];
            if (document.getElementById(shapeModel.id as string)) {
                continue;
            }
            this.renderShape(shapeModel, sheetIndex);
        }
    }
    private showShapePane(args: { show: boolean }): void {
        this.parent.notify(renderSidePanel, { show: args.show, isShape: true });
        if (!args.show) {
            if (this.shapeInstances.length) {
                this.shapeInstances.forEach((inst: { destroy: () => void }) => inst.destroy());
                this.shapeInstances = [];
            }
            const sidePanel: HTMLElement = this.parent.element.querySelector(`#${this.parent.element.id}_shape-format_panel`);
            if (sidePanel && sidePanel.parentElement) {
                sidePanel.parentElement.removeChild(sidePanel);
            }
            this.shapeHeaderEl = null;
            this.shapeBodyEl = null;
            this.isShapePaneVisible = false;
        } else {
            this.isShapePaneVisible = true;
            const sidePanel: HTMLElement = this.parent.element.querySelector(`#${this.parent.element.id}_shape-format_panel`);
            if (sidePanel) {
                sidePanel.innerHTML = '';
                const wrap: HTMLElement = this.parent.createElement('div', { className: 'e-shape-pane-wrap' });
                this.shapeHeaderEl = this.renderShapePaneHeader();
                wrap.appendChild(this.shapeHeaderEl);
                sidePanel.appendChild(wrap);
                this.renderShapePaneBody();
            }
        }
    }
    private renderShapePaneHeader(): HTMLElement {
        const header: HTMLElement = this.parent.createElement('div', { className: 'e-shape-pane-header' });
        const title: HTMLElement = this.parent.createElement('div', { className: 'e-shape-pane-title' });
        title.textContent = 'Format Shape';
        const closeBtnEl: HTMLButtonElement = this.parent.createElement('button', { className: 'e-shape-pane-close' }) as HTMLButtonElement;
        const closeBtn: Button = new Button({ cssClass: 'e-flat', iconCss: 'e-icons e-close' });
        closeBtn.createElement = this.parent.createElement;
        closeBtn.appendTo(closeBtnEl);
        EventHandler.add(closeBtnEl, 'click', () => this.showShapePane({ show: false }), this);
        this.shapeInstances.push(closeBtn);
        header.appendChild(title);
        header.appendChild(closeBtnEl);
        return header;
    }
    private renderShapePaneBody(): void {
        const panel: HTMLElement = this.parent.element.querySelector(`#${this.parent.element.id}_shape-format_panel`);
        this.shapeBodyEl = this.parent.createElement('div', { className: 'e-shape-pane-body' });
        panel.querySelector('.e-shape-pane-wrap').appendChild(this.shapeBodyEl);
        const tabHost: HTMLElement = this.parent.createElement('div', { className: 'e-shape-tab' });
        this.shapeBodyEl.appendChild(tabHost);
        const tabObj: Tab = new Tab({
            items: [
                {
                    header: { text: 'Shape Options' },
                    content: this.renderShapeFormatTab()
                },
                {
                    header: { text: 'Text Options' },
                    content: this.renderTextFormatTab()
                }
            ]
        });
        tabObj.appendTo(tabHost);
        this.shapeInstances.push(tabObj);
    }
    private renderShapeFormatTab(): HTMLElement {
        const content: HTMLElement = this.parent.createElement('div', { className: 'e-shape-format-tab' });
        this.renderFillSection(content);
        content.appendChild(this.parent.createElement('div', { className: 'e-shape-section-divider' }));
        this.renderLineSection(content);
        return content;
    }
    private renderTextFormatTab(): HTMLElement {
        const content: HTMLElement = this.parent.createElement('div', { className: 'e-shape-text-format-tab' });
        this.renderTextFillSection(content);
        content.appendChild(this.parent.createElement('div', { className: 'e-shape-section-divider' }));
        this.renderTextFontSection(content);
        return content;
    }
    private createOptionContainer(): HTMLElement {
        return this.parent.createElement('div', { className: 'e-shape-option-container' });
    }
    private renderFillSection(content: HTMLElement): void {
        const section: HTMLElement = this.parent.createElement('div', { className: 'e-shape-section' });
        const title: HTMLElement = this.parent.createElement('div', { className: 'e-shape-section-title' });
        title.textContent = 'Fill';
        section.appendChild(title);
        const noFillWrap: HTMLElement = this.parent.createElement('div');
        const solidFillWrap: HTMLElement = this.parent.createElement('div');
        section.appendChild(noFillWrap);
        section.appendChild(solidFillWrap);
        const noFillEle: HTMLInputElement = this.parent.createElement('input') as HTMLInputElement;
        const solidFillEle: HTMLInputElement = this.parent.createElement('input') as HTMLInputElement;
        noFillWrap.appendChild(noFillEle);
        solidFillWrap.appendChild(solidFillEle);
        this.fillColorHolder = this.parent.createElement('div', { className: 'e-shape-fill-color-wrapper' });
        const colorHolder: HTMLElement = this.fillColorHolder;
        section.appendChild(colorHolder);
        const colorLabel: HTMLElement = this.parent.createElement('div', { className: 'e-shape-option-label' });
        colorLabel.textContent = 'Color';
        colorHolder.appendChild(colorLabel);
        const pickerHolder: HTMLElement = this.parent.createElement('div', { className: 'e-shape-fill-picker' });
        colorHolder.appendChild(pickerHolder);
        this.fillNoRadio = new RadioButton({
            label: 'No Fill',
            name: 'shapeFillType',
            change: (): void => {
                colorHolder.style.display = 'none';
                this.parent.notify('applyShapeFillColor', { color: 'transparent' });
            }
        });
        this.fillNoRadio.appendTo(noFillEle);
        this.fillSolidRadio = new RadioButton({
            label: 'Solid Fill',
            name: 'shapeFillType',
            checked: true,
            change: (): void => {
                colorHolder.style.display = '';
                this.parent.notify('applyShapeFillColor', { color: this.selectedFillColor });
            }
        });
        this.fillSolidRadio.appendTo(solidFillEle);
        this.shapeInstances.push(this.fillNoRadio);
        this.shapeInstances.push(this.fillSolidRadio);
        this.renderShapeColorPicker(pickerHolder, 'fill');
        content.appendChild(section);
    }
    private renderLineSection(content: HTMLElement): void {
        const section: HTMLElement = this.parent.createElement('div', { className: 'e-shape-section' });
        const title: HTMLElement = this.parent.createElement('div', { className: 'e-shape-section-title' });
        title.textContent = 'Line';
        section.appendChild(title);
        const noLineWrap: HTMLElement = this.parent.createElement('div');
        const solidLineWrap: HTMLElement = this.parent.createElement('div');
        section.appendChild(noLineWrap);
        section.appendChild(solidLineWrap);
        const noLineEle: HTMLInputElement = this.parent.createElement('input') as HTMLInputElement;
        const solidLineEle: HTMLInputElement = this.parent.createElement('input') as HTMLInputElement;
        noLineWrap.appendChild(noLineEle);
        solidLineWrap.appendChild(solidLineEle);
        this.lineOptionsContainer = this.parent.createElement('div', { className: 'e-shape-line-options' });
        const lineOptionsContainer: HTMLElement = this.lineOptionsContainer;
        section.appendChild(lineOptionsContainer);
        this.lineNoRadio = new RadioButton({
            label: 'No Line',
            name: 'shapeLineType',
            change: (): void => {
                lineOptionsContainer.style.display = 'none';
                this.parent.notify('applyShapeOutlineStyle', { width: 0 });
            }
        });
        this.lineNoRadio.appendTo(noLineEle);
        this.lineSolidRadio = new RadioButton({
            label: 'Solid Line',
            name: 'shapeLineType',
            checked: true,
            change: (): void => {
                lineOptionsContainer.style.display = '';
                this.parent.notify('applyShapeOutlineStyle', { color: this.selectedOutlineColor, width: 1 });
            }
        });
        this.lineSolidRadio.appendTo(solidLineEle);
        this.shapeInstances.push(this.lineNoRadio);
        this.shapeInstances.push(this.lineSolidRadio);
        this.renderOutlineColorSection(lineOptionsContainer);
        this.renderWidthSection(lineOptionsContainer);
        this.renderDashTypeSection(lineOptionsContainer);
        content.appendChild(section);
    }
    private renderShapeColorPicker(container: HTMLElement, type: 'fill' | 'outline' | 'text'): void {
        const input: HTMLInputElement = this.parent.createElement('input', { attrs: { type: 'color' } }) as HTMLInputElement;
        container.appendChild(input);
        const picker: ColorPickerComponent =
            new ColorPickerComponent({
                value: '#176481ff',
                mode: 'Palette',
                presetColors: fillColor,
                showButtons: false,
                enableOpacity: false,
                enableRtl: this.parent.enableRtl,
                locale: this.parent.locale,
                cssClass: 'e-spreadsheet-color-popup',
                change: (args: ColorPickerEventArgs): void => {
                    const color: string = picker.getValue(args.currentValue.rgba);
                    switch (type) {
                    case 'fill':
                        this.selectedFillColor = color;
                        this.parent.notify('applyShapeFillColor', { color: color });
                        break;
                    case 'outline':
                        this.selectedOutlineColor = color;
                        this.parent.notify('applyShapeOutlineStyle', { color: color });
                        break;
                    case 'text':
                        this.selectedTextColor = color;
                        if (this.parent.isShapeTextEdit) {
                            this.parent.notify(editOperation, { action: 'richTextFormat', color: color });
                        } else {
                            this.parent.notify('applyShapeTextStyle', { style: { color: color } });
                        }
                        break;
                    }
                }
            });
        picker.createElement = this.parent.createElement;
        picker.appendTo(input);
        switch (type) {
        case 'fill':
            this.fillColorPicker = picker;
            break;
        case 'outline':
            this.outlineColorPicker = picker;
            break;
        case 'text':
            this.textColorPicker = picker;
            break;
        }
        this.shapeInstances.push(picker);
    }
    private renderOutlineColorSection(container: HTMLElement): void {
        const colorWrapper: HTMLElement = this.parent.createElement('div', { className: 'e-shape-fill-color-wrapper' });
        const label: HTMLElement = this.parent.createElement('div', { className: 'e-shape-option-label' });
        label.textContent = 'Color';
        colorWrapper.appendChild(label);
        const pickerContainer: HTMLElement = this.parent.createElement('div');
        colorWrapper.appendChild(pickerContainer);
        this.renderShapeColorPicker(pickerContainer, 'outline');
        container.appendChild(colorWrapper);
    }
    private renderWidthSection(container: HTMLElement): void {
        const label: HTMLElement = this.parent.createElement('div', { className: 'e-shape-option-label' });
        label.textContent = 'Width';
        const optionContainer: HTMLElement = this.createOptionContainer();
        optionContainer.appendChild(label);
        const widthElement: HTMLInputElement = this.parent.createElement('input') as HTMLInputElement;
        optionContainer.appendChild(widthElement);
        container.appendChild(optionContainer);
        this.outlineWidthBox = new NumericTextBox({
            value: 1,
            min: 0,
            max: 100,
            step: 1,
            decimals: 0,
            format: 'n0',
            change: (args: NumericChangeEventArgs): void => {
                this.parent.notify('applyShapeOutlineStyle', { width: Number(args.value) });
            }
        });
        this.outlineWidthBox.createElement = this.parent.createElement;
        this.outlineWidthBox.appendTo(widthElement);
        this.shapeInstances.push(this.outlineWidthBox);
    }
    private renderDashTypeSection(container: HTMLElement): void {
        const label: HTMLElement = this.parent.createElement('div', { className: 'e-shape-option-label' });
        label.textContent = 'Dash Type';
        const optionContainer: HTMLElement = this.createOptionContainer();
        optionContainer.appendChild(label);
        const button: HTMLButtonElement = this.parent.createElement('button', { attrs: { type: 'button' }}) as HTMLButtonElement;
        optionContainer.appendChild(button);
        container.appendChild(optionContainer);
        const items: MenuItemModel[] = [{ id: '1px' }, { id: '2px' }, { id: '3px' }, { id: 'dashed' }, { id: 'dotted' }];
        this.dashTypeDdb = new DropDownButton({
            cssClass: 'e-shape-dash-type-ddb',
            items: items,
            iconCss: 'e-icons e-selected-icon',
            select: (args: MenuEventArgs): void => {
                const iconEle: HTMLElement = this.dashTypeDdb.element.querySelector('.e-selected-icon');
                if (iconEle) {
                    iconEle.classList.remove(
                        'e-shape-outline-1px',
                        'e-shape-outline-2px',
                        'e-shape-outline-3px',
                        'e-shape-outline-dashed',
                        'e-shape-outline-dotted'
                    );
                    iconEle.classList.add(`e-shape-outline-${args.item.id}`);
                }
                let dashType: string = 'solid';
                let width: number;
                switch (args.item.id) {
                case '1px':
                    width = 1;
                    dashType = 'solid';
                    break;
                case '2px':
                    width = 2;
                    dashType = 'solid';
                    break;
                case '3px':
                    width = 3;
                    dashType = 'solid';
                    break;
                case 'dashed':
                    dashType = 'dashed';
                    break;
                case 'dotted':
                    dashType = 'dotted';
                    break;
                }
                this.parent.notify('applyShapeOutlineStyle', { width: width, dashType: dashType });
            }
        });
        this.dashTypeDdb.createElement = this.parent.createElement;
        this.dashTypeDdb.appendTo(button);
        const iconEle: HTMLElement = this.dashTypeDdb.element.querySelector('.e-selected-icon');
        if (iconEle) { iconEle.classList.add('e-shape-outline-1px'); }
        this.shapeInstances.push(this.dashTypeDdb);
    }
    private renderTextFillSection(content: HTMLElement): void {
        const section: HTMLElement = this.parent.createElement('div', { className: 'e-shape-section' });
        const title: HTMLElement = this.parent.createElement('div', { className: 'e-shape-section-title' });
        title.textContent = 'Text Fill';
        section.appendChild(title);
        const noFillWrap: HTMLElement = this.parent.createElement('div');
        const solidFillWrap: HTMLElement = this.parent.createElement('div');
        const noFillEle: HTMLInputElement = this.parent.createElement('input') as HTMLInputElement;
        const solidFillEle: HTMLInputElement = this.parent.createElement('input') as HTMLInputElement;
        noFillWrap.appendChild(noFillEle);
        solidFillWrap.appendChild(solidFillEle);
        section.appendChild(noFillWrap);
        section.appendChild(solidFillWrap);
        this.textColorWrapper = this.parent.createElement('div', { className: 'e-shape-fill-color-wrapper' });
        const colorWrapper: HTMLElement = this.textColorWrapper;
        section.appendChild(colorWrapper);
        this.textFillNoRadio = new RadioButton({
            label: 'No Fill',
            name: 'shapeTextFillType',
            change: (): void => {
                colorWrapper.style.display = 'none';
                this.parent.notify('applyShapeTextStyle', { style: { color: 'transparent' } });
            }
        });
        this.textFillSolidRadio = new RadioButton({
            label: 'Solid Fill',
            name: 'shapeTextFillType',
            checked: true,
            change: (): void => {
                colorWrapper.style.display = '';
                this.parent.notify('applyShapeTextStyle', { style: { color: this.selectedTextColor } });
            }
        });
        this.textFillNoRadio.appendTo(noFillEle);
        this.textFillSolidRadio.appendTo(solidFillEle);
        this.shapeInstances.push(this.textFillNoRadio);
        this.shapeInstances.push(this.textFillSolidRadio);
        this.renderTextColorPicker(colorWrapper);
        content.appendChild(section);
    }
    private renderTextColorPicker(container: HTMLElement): void {
        const label: HTMLElement = this.parent.createElement('div', { className: 'e-shape-option-label' });
        label.textContent = 'Color';
        container.appendChild(label);
        const pickerContainer: HTMLElement = this.parent.createElement('div');
        container.appendChild(pickerContainer);
        this.renderShapeColorPicker(pickerContainer, 'text');
    }
    private renderTextFontSection(content: HTMLElement): void {
        const section: HTMLElement = this.parent.createElement('div', { className: 'e-shape-section' });
        const title: HTMLElement = this.parent.createElement('div', { className: 'e-shape-section-title' });
        title.textContent = 'Text Font';
        section.appendChild(title);
        this.renderFontSize(section);
        this.renderFontFamily(section);
        this.renderFontStyle(section);
        this.renderFontWeight(section);
        content.appendChild(section);
    }
    private renderFontSize(container: HTMLElement): void {
        const label: HTMLElement = this.parent.createElement('div', { className: 'e-shape-option-label' });
        label.textContent = 'Font Size';
        const optionContainer: HTMLElement = this.createOptionContainer();
        optionContainer.appendChild(label);
        const button: HTMLButtonElement = this.parent.createElement('button') as HTMLButtonElement;
        optionContainer.appendChild(button);
        container.appendChild(optionContainer);
        this.fontSizeDdb = new DropDownButton({
            content: '11',
            cssClass: 'e-sf-size-ddb',
            items: [
                { text: '8' }, { text: '9' }, { text: '10' },
                { text: '11' }, { text: '12' }, { text: '14' },
                { text: '16' }, { text: '18' }, { text: '20' },
                { text: '22' }, { text: '24' }, { text: '26' },
                { text: '28' }, { text: '36' }, { text: '48' },
                { text: '72' }
            ],
            beforeOpen: (args: BeforeOpenCloseMenuEventArgs): void => {
                if (args.element.parentElement) {
                    args.element.parentElement.classList.add('e-shape-rp-ddb-popup');
                }
            },
            select: (args: MenuEventArgs): void => {
                this.fontSizeDdb.content = args.item.text;
                this.fontSizeDdb.dataBind();
                if (this.parent.isShapeTextEdit) {
                    this.parent.notify(editOperation, { action: 'richTextFormat', fontSize: `${args.item.text}pt` });
                } else {
                    this.parent.notify('applyShapeTextStyle', { style: { fontSize: `${args.item.text}pt` } });
                }
            }
        });
        this.fontSizeDdb.createElement = this.parent.createElement;
        this.fontSizeDdb.appendTo(button);
        this.shapeInstances.push(this.fontSizeDdb);
    }
    private getFontFamilyItems(): ItemModel[] {
        return [{ text: 'Arial' }, { text: 'Arial Black' }, { text: 'Axettac Demo' }, { text: 'Batang' }, { text: 'Book Antiqua' },
            { text: 'Calibri' }, { text: 'Comic Sans MS' }, { text: 'Courier' }, { text: 'Courier New' },
            { text: 'Din Condensed' }, { text: 'Georgia' }, { text: 'Helvetica' }, { text: 'Helvetica New' }, { text: 'Roboto' },
            { text: 'Tahoma' }, { text: 'Times New Roman' }, { text: 'Verdana' }];
    }
    private renderFontFamily(container: HTMLElement): void {
        const label: HTMLElement = this.parent.createElement('div', { className: 'e-shape-option-label' });
        label.textContent = 'Font Family';
        const optionContainer: HTMLElement = this.createOptionContainer();
        optionContainer.appendChild(label);
        const button: HTMLButtonElement = this.parent.createElement('button') as HTMLButtonElement;
        optionContainer.appendChild(button);
        container.appendChild(optionContainer);
        this.fontFamilyDdb =
            new DropDownButton({
                content: 'Calibri',
                cssClass: 'e-sf-family-ddb',
                createPopupOnClick: true,
                enableRtl: this.parent.enableRtl,
                items: this.getFontFamilyItems(),
                beforeOpen: (args: BeforeOpenCloseMenuEventArgs): void => {
                    if (args.element.parentElement) {
                        args.element.parentElement.classList.add('e-shape-rp-ddb-popup');
                    }
                },
                select: (args: MenuEventArgs): void => {
                    this.fontFamilyDdb.content = args.item.text;
                    this.fontFamilyDdb.dataBind();
                    if (this.parent.isShapeTextEdit) {
                        this.parent.notify(editOperation, { action: 'richTextFormat', fontFamily: args.item.text });
                    } else {
                        this.parent.notify('applyShapeTextStyle', { style: { fontFamily: args.item.text }});
                    }
                }
            });
        this.fontFamilyDdb.createElement = this.parent.createElement;
        this.fontFamilyDdb.appendTo(button);
        this.shapeInstances.push(this.fontFamilyDdb);
    }
    private renderFontStyle(container: HTMLElement): void {
        const label: HTMLElement = this.parent.createElement('div', { className: 'e-shape-option-label' });
        label.textContent = 'Font Style';
        const optionContainer: HTMLElement = this.createOptionContainer();
        optionContainer.appendChild(label);
        const button: HTMLButtonElement = this.parent.createElement('button') as HTMLButtonElement;
        optionContainer.appendChild(button);
        container.appendChild(optionContainer);
        this.fontStyleDdb = new DropDownButton({
            content: 'Normal',
            cssClass: 'e-sf-style-ddb',
            createPopupOnClick: true,
            enableRtl: this.parent.enableRtl,
            items: [
                { text: 'Normal' },
                { text: 'Italic' }
            ],
            select: (args: MenuEventArgs): void => {
                this.fontStyleDdb.content = args.item.text;
                this.fontStyleDdb.dataBind();
                if (this.parent.isShapeTextEdit) {
                    this.parent.notify(editOperation, { action: 'richTextFormat', fontStyle: args.item.text === 'Italic' ? 'italic' : 'normal' });
                    return;
                } else {
                    this.parent.notify('applyShapeTextStyle', { style: { fontStyle: args.item.text === 'Italic' ? 'italic' : 'normal' } });
                }
            }
        });
        this.fontStyleDdb.createElement = this.parent.createElement;
        this.fontStyleDdb.appendTo(button);
        this.shapeInstances.push(this.fontStyleDdb);
    }
    private renderFontWeight(container: HTMLElement): void {
        const label: HTMLElement = this.parent.createElement('div', {
            className: 'e-shape-option-label'
        });
        label.textContent = 'Font Weight';
        const optionContainer: HTMLElement = this.createOptionContainer();
        optionContainer.appendChild(label);
        const button: HTMLButtonElement = this.parent.createElement('button') as HTMLButtonElement;
        optionContainer.appendChild(button);
        container.appendChild(optionContainer);
        this.fontWeightDdb = new DropDownButton({
            content: 'Normal',
            cssClass: 'e-sf-weight-ddb',
            createPopupOnClick: true,
            enableRtl: this.parent.enableRtl,
            items: [
                { text: 'Normal' },
                { text: 'Bold' }
            ],
            select: (args: MenuEventArgs): void => {
                this.fontWeightDdb.content = args.item.text;
                this.fontWeightDdb.dataBind();
                if (this.parent.isShapeTextEdit) {
                    this.parent.notify(editOperation, { action: 'richTextFormat', fontWeight: args.item.text === 'Bold' ? 'bold' : 'normal' });
                    return;
                } else {
                    this.parent.notify('applyShapeTextStyle', { style: { fontWeight: args.item.text === 'Bold' ? 'bold' : 'normal' } });
                }
            }
        });
        this.fontWeightDdb.createElement = this.parent.createElement;
        this.fontWeightDdb.appendTo(button);
        this.shapeInstances.push(this.fontWeightDdb);
    }

    private scaleShapeTextFont(container: HTMLElement): void {
        const zoomFactor: number = this.parent.viewport.zoomFactor || 1;
        if (zoomFactor === 1) { return; }
        const spans: NodeListOf<HTMLSpanElement> = container.querySelectorAll('span');
        const elements: HTMLElement[] = spans.length ? [].slice.call(spans) : [container];
        for (let i: number = 0; i < elements.length; i++) {
            const el: HTMLElement = elements[i as number];
            const size: number = parseFloat(el.style.fontSize || getComputedStyle(el).fontSize);
            if (size) {
                el.style.fontSize = (size * zoomFactor) + 'px';
            }
        }
    }

    /**
     * Gets the module name.
     *
     * @returns {string} - Module name.
     */
    public getModuleName(): string {
        return 'spreadsheetShape';
    }
}
