import { CommandManager } from './manager';
import { TypedCommandsFacade, TypedCanFacade, TypedChain } from './typed-surface';
import { ChainResult } from './types';

/**
* facade.ts — Proxy-backed command facades
*
* No method definitions. All calls are routed dynamically at runtime via Proxy.
* Adding new commands requires zero changes here.
*
* Exports:
*   createCommandsFacade(manager) — routes property access to manager.execute()
*   createCanFacade(manager)      — routes property access to manager.canExecute()
*   createChainFacade(builder)    — routes property access to builder.execute(); .run()/.canRun() are terminal
*/

export interface ChainBuilderLikeModel {
    /**
    * facade.ts — Proxy-backed command facades
    *
    * No method definitions. All calls are routed dynamically at runtime via Proxy.
    * Adding new commands requires zero changes here.
    *
    * Exports:
    *   createCommandsFacade(manager) — routes property access to manager.execute()
    *   createCanFacade(manager)      — routes property access to manager.canExecute()
    *   createChainFacade(builder)    — routes property access to builder.execute(); .run()/.canRun() are terminal
    */
    execute(name: string, payload?: unknown): ChainBuilderLike;
    run(): ChainResult;
    canRun(): boolean;
}

