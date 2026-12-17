import { defineExtension } from '../../core/extensions/define-extension';
import type {    ExtensionDefinition,    ExtensionScope,    GlobalAttributeDefinition,    GlobalAttributeParseContext} from '../../core/extensions/types';
import {    CssDeclaration,    isUniformBorderSide,    isUnsafeCssDeclaration,    parseCssDeclarations,    serializeCssDeclarations} from '../../core/utils/css-declarations';

/**
* Configuration options for the inline styles extension.
*/

export interface InlineStylesOptionsModel {
    /**
    * CSS properties to keep. `null` keeps every property that is not denied,
    * unsafe or already represented by another attribute. An entry ending in
    * `*` matches a prefix, for example `'border*'`.
    *
    * @default null
    */
    allowedProperties?: readonly string[] | null;
    /**
    * CSS properties that are never kept. An entry ending in `*` matches a prefix.
    *
    * @default ['mso-*']
    */
    deniedProperties?: readonly string[];
    /**
    * Node types that receive the `inlineStyles` attribute; `'*'` means every node
    * except the document root and text.
    *
    * @default ['*']
    */
    nodes?: readonly string[];
    /**
    * Node types skipped by the `'*'` node target.
    *
    * @default ['hard_break', 'codeBlock', 'image', 'imageInline']
    */
    excludeNodes?: readonly string[];
    /**
    * Mark types that receive the `inlineStyles` attribute; `'*'` means every mark.
    *
    * @default ['*']
    */
    marks?: readonly string[];
    /**
    * Mark types skipped by the `'*'` mark target.
    *
    * @default ['commentThread', 'trackedDeletion']
    */
    excludeMarks?: readonly string[];
}

