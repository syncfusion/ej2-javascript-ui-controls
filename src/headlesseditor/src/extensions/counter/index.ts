import { counterExtension as extension } from './counter';

/**
 * Character and word counting for a document, with optional limits.
 *
 * @public
 */
export const counterExtension: typeof extension = extension;

export type {
    CountMode,
    CountUnitOptions,
    CounterExtensionOptions,
    CountReadOptions,
    CounterStorage
} from './counter';

export default counterExtension;
