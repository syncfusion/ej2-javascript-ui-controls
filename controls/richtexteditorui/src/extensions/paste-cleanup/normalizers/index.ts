/**
 * Default source normalizer registry.
 *
 * Adding a source: implement `ISourceNormalizer` in a new module and register it
 * here (or at runtime through `PasteCleanupModule.registerNormalizer`). No other
 * normalizer has to change.
 */

import { NormalizerRegistry } from '../pipeline/source-detector';
import { wordNormalizer } from './word';
import { excelNormalizer, outlookNormalizer, oneNoteNormalizer } from './office';
import { googleDocsNormalizer, googleSheetsNormalizer } from './google';
import {
    browserNormalizer, appleNormalizer, ideNormalizer, plainTextNormalizer, markdownNormalizer, genericNormalizer
} from './web';

/**
 * Creates a registry with every built-in normalizer.
 *
 * @returns {NormalizerRegistry} Registry.
 * @hidden
 */
export function createDefaultRegistry(): NormalizerRegistry {
    return new NormalizerRegistry()
        .register(wordNormalizer)
        .register(excelNormalizer)
        .register(outlookNormalizer)
        .register(oneNoteNormalizer)
        .register(googleDocsNormalizer)
        .register(googleSheetsNormalizer)
        .register(appleNormalizer)
        .register(ideNormalizer)
        .register(markdownNormalizer)
        .register(plainTextNormalizer)
        .register(browserNormalizer)
        .setFallback(genericNormalizer);
}

/**
 * Built-in source normalizers. These are implementation details of
 * `createDefaultRegistry`; register custom normalizers through
 * `PasteCleanupOptions.normalizers` instead.
 *
 * @hidden
 */
export {
    wordNormalizer, excelNormalizer, outlookNormalizer, oneNoteNormalizer, googleDocsNormalizer, googleSheetsNormalizer,
    browserNormalizer, appleNormalizer, ideNormalizer, plainTextNormalizer, markdownNormalizer, genericNormalizer
};
