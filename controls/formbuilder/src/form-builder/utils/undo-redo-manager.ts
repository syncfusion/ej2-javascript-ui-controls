import { FormSchema } from '@syncfusion/ej2-form-renderer';
import {
    applyCommand,
    freezeCommand,
    invertCommand,
    UndoRedoCommand
} from './schema-mutations';

/* eslint-disable @typescript-eslint/no-explicit-any */

/** @private */
export interface SchemaState {
    schema: FormSchema;
    timestamp: number;
}

/**
 * @private
 */
export type UndoRedoStateChangeCallback = (canUndo: boolean, canRedo: boolean) => void;

/**
 * @private
 */
export class UndoRedoManager {
    private commandUndoStack: UndoRedoCommand[] = [];
    private commandRedoStack: UndoRedoCommand[] = [];
    private lastAppliedSchema: FormSchema | null = null;

    private maxStackSize: number;
    private stateChangeCallbacks: UndoRedoStateChangeCallback[] = [];

    // eslint-disable-next-line valid-jsdoc, jsdoc/require-param
    /**
     * @private
     */
    constructor(maxStackSize: number = 100) {
        this.maxStackSize = Math.max(1, maxStackSize);
    }

    // eslint-disable-next-line valid-jsdoc, jsdoc/require-param
    /**
     * @private
     */
    public pushState(schema: FormSchema): void {
        this.pushStateCommand(schema);
    }

    // eslint-disable-next-line valid-jsdoc, jsdoc/require-param
    /**
     * @private
     */
    public pushCommand(command: UndoRedoCommand, currentSchema: FormSchema): void {
        const frozen: UndoRedoCommand = freezeCommand(command);
        this.lastAppliedSchema = JSON.parse(JSON.stringify(currentSchema));
        this.commandUndoStack.push(frozen);

        if (this.commandUndoStack.length > this.maxStackSize) {
            this.commandUndoStack.shift();
        }

        this.commandRedoStack = [];
        this.notifyStateChange();
    }

    // eslint-disable-next-line valid-jsdoc, jsdoc/require-returns
    /**
     * @private
     */
    public getLastAppliedSchema(): FormSchema | null {
        return this.lastAppliedSchema
            ? JSON.parse(JSON.stringify(this.lastAppliedSchema))
            : null;
    }

    private pushStateCommand(schema: FormSchema): void {
        if (!this.lastAppliedSchema) {
            this.lastAppliedSchema = JSON.parse(JSON.stringify(schema));
            this.notifyStateChange();
            return;
        }

        const command: UndoRedoCommand | null = this.diffSchemas(this.lastAppliedSchema, schema);
        if (!command || command.type === 'noOp') {
            this.lastAppliedSchema = JSON.parse(JSON.stringify(schema));
            return;
        }

        this.lastAppliedSchema = JSON.parse(JSON.stringify(schema));
        this.commandUndoStack.push(command);

        if (this.commandUndoStack.length > this.maxStackSize) {
            this.commandUndoStack.shift();
        }

        this.commandRedoStack = [];
        this.notifyStateChange();
    }

    private diffSchemas(previous: FormSchema, current: FormSchema): UndoRedoCommand | null {
        const prevComponents: any[] = previous.components || [];
        const currComponents: any[] = current.components || [];

        if (JSON.stringify(prevComponents) === JSON.stringify(currComponents)
            && JSON.stringify(previous.settings) === JSON.stringify(current.settings)) {
            const noOp: UndoRedoCommand = {
                type: 'noOp',
                inverse: null as any
            };
            noOp.inverse = noOp;
            return noOp;
        }

        const settingsChanged: boolean = JSON.stringify(previous.settings)
            !== JSON.stringify(current.settings);
        const componentsIdentical: boolean = JSON.stringify(prevComponents) === JSON.stringify(currComponents);
        if (settingsChanged && componentsIdentical) {
            const cmd: UndoRedoCommand = {
                type: 'settings',
                previousSettings: JSON.parse(JSON.stringify(previous.settings)),
                nextSettings: JSON.parse(JSON.stringify(current.settings)),
                inverse: null as any
            };
            cmd.inverse = {
                type: 'settings',
                previousSettings: JSON.parse(JSON.stringify(current.settings)),
                nextSettings: JSON.parse(JSON.stringify(previous.settings)),
                inverse: cmd
            };
            return cmd;
        }

        const prevIds: string[] = prevComponents.map((c: any) => c.id);
        const currIds: string[] = currComponents.map((c: any) => c.id);
        const prevSet: Set<string> = new Set(prevIds);
        const currSet: Set<string> = new Set(currIds);
        const added: string[] = currIds.filter((id: string) => !prevSet.has(id));
        const removed: string[] = prevIds.filter((id: string) => !currSet.has(id));

        if (added.length === 1 && removed.length === 0 && currComponents.length === prevComponents.length + 1) {
            const insertedId: string = added[0] as string;
            const index: number = currComponents.findIndex((c: any) => c.id === insertedId);
            const node: any = JSON.parse(JSON.stringify(currComponents[index as number]));
            const cmd: UndoRedoCommand = {
                type: 'insert',
                location: { kind: 'root' },
                index: index,
                node: node,
                inverse: null as any
            };
            cmd.inverse = {
                type: 'remove',
                location: { kind: 'root' },
                index: index,
                node: node,
                inverse: cmd
            };
            return cmd;
        }

        if (removed.length === 1 && added.length === 0 && prevComponents.length === currComponents.length + 1) {
            const removedId: string = removed[0] as string;
            const index: number = prevComponents.findIndex((c: any) => c.id === removedId);
            const node: any = JSON.parse(JSON.stringify(prevComponents[index as number]));
            const cmd: UndoRedoCommand = {
                type: 'remove',
                location: { kind: 'root' },
                index: index,
                node: node,
                inverse: null as any
            };
            cmd.inverse = {
                type: 'insert',
                location: { kind: 'root' },
                index: index,
                node: node,
                inverse: cmd
            };
            return cmd;
        }

        if (added.length === 0 && removed.length === 0
            && prevIds.length === currIds.length
            && !prevIds.every((id: string, i: number) => currIds[i as number] === id)) {
            const cmd: UndoRedoCommand = {
                type: 'reorder',
                location: { kind: 'root' },
                previousOrder: prevIds.slice(),
                nextOrder: currIds.slice(),
                inverse: null as any
            };
            cmd.inverse = {
                type: 'reorder',
                location: { kind: 'root' },
                previousOrder: currIds.slice(),
                nextOrder: prevIds.slice(),
                inverse: cmd
            };
            return cmd;
        }

        const updates: UndoRedoCommand[] = [];
        for (const currComp of currComponents) {
            const prevComp: any = prevComponents.find((c: any) => c.id === currComp.id);
            if (!prevComp) { continue; }
            const diff: { key: string; previousValue: any; nextValue: any }[] = [];
            const allKeys: string[] = Array.from(
                new Set<string>([
                    ...Object.keys(prevComp),
                    ...Object.keys(currComp)
                ])
            );
            for (const key of allKeys) {
                if (key === 'children' || key === 'tabItems' || key === 'tableCells' || key === 'id') {
                    continue;
                }
                const prevVal: any = (prevComp as any)[key as string];
                const currVal: any = (currComp as any)[key as string];
                if (JSON.stringify(prevVal) !== JSON.stringify(currVal)) {
                    diff.push({ key: key, previousValue: prevVal, nextValue: currVal });
                }
            }
            if (diff.length > 0) {
                const changeList: { key: string; previousValue: any; nextValue: any }[] = diff;
                const updateCmd: UndoRedoCommand = {
                    type: 'batchPropertyChange',
                    fieldId: currComp.id,
                    changes: changeList,
                    inverse: null as any
                };
                updateCmd.inverse = {
                    type: 'batchPropertyChange',
                    fieldId: currComp.id,
                    changes: changeList.map((c: any) => ({
                        key: c.key,
                        previousValue: c.nextValue,
                        nextValue: c.previousValue
                    })),
                    inverse: updateCmd
                };
                updates.push(updateCmd);
            }
        }

        if (updates.length === 1) {
            return updates[0] as UndoRedoCommand;
        }
        if (updates.length > 1) {
            return updates[0] as UndoRedoCommand;
        }

        return null;
    }

    // eslint-disable-next-line valid-jsdoc, jsdoc/require-returns
    /**
     * @private
     */
    public async undo(): Promise<SchemaState> {
        return new Promise((resolve: (value: SchemaState) => void, reject: (reason?: any) => void) => {
            if (!this.canUndo()) {
                reject(new Error('Undo stack is empty'));
                return;
            }

            setTimeout(() => this.undoCommand(resolve, reject), 0);
        });
    }

    private undoCommand(
        resolve: (value: SchemaState) => void,
        reject: (reason?: any) => void
    ): void {
        const cmd: UndoRedoCommand | undefined = this.commandUndoStack.pop();
        if (!cmd) {
            reject(new Error('Failed to pop command stack'));
            return;
        }
        this.commandRedoStack.push(cmd);
        this.lastAppliedSchema = applyCommand(
            this.lastAppliedSchema || ({} as FormSchema),
            invertCommand(cmd)
        );
        this.notifyStateChange();
        resolve({
            schema: JSON.parse(JSON.stringify(this.lastAppliedSchema)),
            timestamp: Date.now()
        });
    }

    // eslint-disable-next-line valid-jsdoc, jsdoc/require-returns
    /**
     * @private
     */
    public async redo(): Promise<SchemaState> {
        return new Promise((resolve: (value: SchemaState) => void, reject: (reason?: any) => void) => {
            if (!this.canRedo()) {
                reject(new Error('Redo stack is empty'));
                return;
            }

            setTimeout(() => this.redoCommand(resolve, reject), 0);
        });
    }

    private redoCommand(
        resolve: (value: SchemaState) => void,
        reject: (reason?: any) => void
    ): void {
        const cmd: UndoRedoCommand | undefined = this.commandRedoStack.pop();
        if (!cmd) {
            reject(new Error('Failed to pop redo stack'));
            return;
        }
        this.commandUndoStack.push(cmd);
        this.lastAppliedSchema = applyCommand(
            this.lastAppliedSchema || ({} as FormSchema),
            cmd
        );
        this.notifyStateChange();
        resolve({
            schema: JSON.parse(JSON.stringify(this.lastAppliedSchema)),
            timestamp: Date.now()
        });
    }

    // eslint-disable-next-line valid-jsdoc, jsdoc/require-returns
    /**
     * @private
     */
    public canUndo(): boolean {
        return this.commandUndoStack.length > 0;
    }

    // eslint-disable-next-line valid-jsdoc, jsdoc/require-returns
    /**
     * @private
     */
    public canRedo(): boolean {
        return this.commandRedoStack.length > 0;
    }

    // eslint-disable-next-line valid-jsdoc, jsdoc/require-param
    /**
     * @private
     */
    public onUndoRedoStateChange(callback: UndoRedoStateChangeCallback): void {
        this.stateChangeCallbacks.push(callback);
    }

    // eslint-disable-next-line valid-jsdoc
    /**
     * @private
     */
    public clear(): void {
        this.commandUndoStack = [];
        this.commandRedoStack = [];
        this.lastAppliedSchema = null;
        this.notifyStateChange();
    }

    // eslint-disable-next-line valid-jsdoc, jsdoc/require-returns
    /**
     * @private
     */
    public getStackInfo(): { undoStackSize: number; redoStackSize: number } {
        return {
            undoStackSize: this.commandUndoStack.length,
            redoStackSize: this.commandRedoStack.length
        };
    }

    private notifyStateChange(): void {
        const canUndo: boolean = this.canUndo();
        const canRedo: boolean = this.canRedo();
        for (let i: number = 0; i < this.stateChangeCallbacks.length; i++) {
            try {
                this.stateChangeCallbacks[i as number](canUndo, canRedo);
            } catch (e) {
                // ignore
            }
        }
    }
}

export { invertCommand };
