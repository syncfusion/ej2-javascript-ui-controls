import { CustomFormTemplate } from '../model/base';
import { PageNode, FormNode as RendererFormNode } from '@syncfusion/ej2-form-renderer';


/**
 * Form node types supported by FormBuilder, including page layouts.
 *
 * @private
 */
export type BuilderFormNode = RendererFormNode | PageNode;

/**
 * Form schema shape used by FormBuilder where page layouts are present.
 *
 * @private
 */
export interface BuilderFormSchema {
    version: string;
    components: BuilderFormNode[];
    settings?: {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        [key: string]: any;
    };
}

// eslint-disable-next-line jsdoc/require-param, valid-jsdoc, jsdoc/require-returns
/** @private */
export function isPageNode(node: RendererFormNode | PageNode | null | undefined): node is PageNode {
    return !!node && node.type === 'page';
}

/* eslint-disable @typescript-eslint/no-explicit-any */
/**
 * @private
 */
export interface PaletteComponent {
    /** The type identifier of the component (e.g., 'textbox', 'dropdown') */
    type: string;

    /** Display label shown in the palette UI */
    label: string;

    /** Optional CSS icon class for the component representation in the palette */
    icon?: string;

    /** Category grouping for the palette ('basic', 'layout', 'advanced', 'data', or 'templates') */
    category?: 'basic' | 'layout' | 'advanced' | 'data' | 'templates';

    /** Indicates if this palette item is a pre-defined template */
    isTemplate?: boolean;

    /** Template data associated with the item, if `isTemplate` is true */
    templateData?: CustomFormTemplate;
}

/**
 * Minimal representation of a palette item, containing only the component type.
 *
 * @private
 */
export type PaletteItem = Pick<PaletteComponent, 'type'>;

/** @private */
export interface LocalNavigator extends Navigator {
    clipboard: any;
}
