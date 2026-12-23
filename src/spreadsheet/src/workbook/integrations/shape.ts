import { RichTextModel, ShapeModel } from '../common/index';
import { Workbook, SheetModel, getSheet, getSheetIndex } from '../base/index';
import { getRangeIndexes } from '../common/address';
import { setShapeModel, deleteShapeModel, shapeTextEditModel} from '../common/index';
import { isNullOrUndefined } from '@syncfusion/ej2-base';

/**
 * The `WorkbookShape` module is used to handle shape actions in Spreadsheet.
 */
/**
 * Converts a string shape address ('Sheet1!C5' or 'C5') into zero-based [row, column] indexes and returns the sheet index.
 *
 * @param {Workbook} parent - Specifies the workbook.
 * @param {ShapeModel} shape - Specifies the shape model whose address is processed.
 * @param {number} sheetIdx - Specifies the sheet index to use when the address has no sheet name.
 * @returns {number} - The index of the sheet which holds the shape.
 * @hidden
 */
export function processShapeAddress(parent: Workbook, shape: ShapeModel, sheetIdx?: number): number {
    let sheetIndex: number = isNullOrUndefined(sheetIdx) ? parent.activeSheetIndex : sheetIdx;
    if (typeof shape.address === 'string' && shape.address) {
        const sepIdx: number = shape.address.lastIndexOf('!');
        if (sepIdx > -1) {
            sheetIndex = getSheetIndex(parent, shape.address.substring(0, sepIdx));
        }
        const indexes: number[] = getRangeIndexes(shape.address.substring(sepIdx + 1));
        shape.address = [indexes[0], indexes[1]];
    }
    return sheetIndex;
}

export class WorkbookShape {
    private parent: Workbook;

    /**
     * Constructor for WorkbookShape module.
     *
     * @param {Workbook} parent - Constructor for WorkbookShape module.
     */
    constructor(parent: Workbook) {
        this.parent = parent;
        this.addEventListener();
    }

    private setShape(args: { options: ShapeModel[], sheet?: number }): void {
        args.options.forEach((shape: ShapeModel) => {
            const sheetIndex: number = processShapeAddress(this.parent, shape, args.sheet);
            const sheet: SheetModel = getSheet(this.parent, sheetIndex);
            if (!sheet.shapes) {
                this.parent.setSheetPropertyOnMute(sheet, 'shapes', []);
            }
            const shapes: ShapeModel[] = sheet.shapes;
            if (isNullOrUndefined(shape.id)) {
                return;
            }
            const shapeIdx: number = shapes.findIndex((sheetShape: ShapeModel) => sheetShape.id === shape.id);
            if (shapeIdx > -1) {
                if (shapes[shapeIdx as number] !== shape) {
                    Object.assign(shapes[shapeIdx as number], shape);
                }
                this.parent.setSheetPropertyOnMute(sheet, 'shapes', shapes);
            } else {
                shapes.push(shape);
            }
        });
    }

    private deleteShape(args: { id: string, sheet: number }): void {
        const sheet: SheetModel = getSheet(this.parent, args.sheet);
        const shapes: ShapeModel[] = sheet.shapes || [];
        if (!shapes.length) { return; }
        const shapeIdx: number = shapes.findIndex((shape: ShapeModel) => shape.id === args.id);
        if (shapeIdx > -1) {
            shapes.splice(shapeIdx, 1);
        }
    }

    private onShapeTextEdit(args: { id: string, text: string, richText? : RichTextModel[], sheet: number }): void {
        const sheet: SheetModel = getSheet(this.parent, args.sheet);
        const shapes: ShapeModel[] = sheet.shapes || [];
        if (!shapes.length) { return; }
        for (let i: number = 0; i < shapes.length; i++) {
            const shape: ShapeModel = shapes[i as number];
            if (shape.id === args.id) {
                shape.text = args.text;
                if (args.richText) {
                    shape.richText = args.richText;
                }
                break;
            }
        }
    }

    private addEventListener(): void {
        this.parent.on(setShapeModel, this.setShape, this);
        this.parent.on(deleteShapeModel, this.deleteShape, this);
        this.parent.on(shapeTextEditModel, this.onShapeTextEdit, this);
    }

    private removeEventListener(): void {
        if (!this.parent.isDestroyed) {
            this.parent.off(setShapeModel, this.setShape);
            this.parent.off(deleteShapeModel, this.deleteShape);
            this.parent.off(shapeTextEditModel, this.onShapeTextEdit);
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

    /**
     * Get the workbook shape module name.
     *
     * @returns {string} - Get the module name.
     */
    public getModuleName(): string {
        return 'workbookShape';
    }
}
