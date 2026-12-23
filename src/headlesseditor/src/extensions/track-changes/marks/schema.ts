/**
 * Schema contributions of Track Changes: three marks, the node attributes that
 * carry node-level changes, and their DOM output.
 *
 * Every mark sets `excludes: []` so marks of one type can stack. That is how a
 * change by a second author nests inside a change by a first author.
 *
 * @hidden
 */

import type { MarkDefinition } from '../../../core/schema/types/mark-definition';
import type { AttributeDefinition } from '../../../core/schema/types/attribute-definition';
import type {
    DOMOutputDescriptor, ExtensionDOMSpecs, GlobalAttributeDefinition, GlobalAttributeSpec
} from '../../../core/extensions/types';
import {
    TRACKED_ATTR_PREFIX, TRACKED_BLOCK, TRACKED_DELETION, TRACKED_FORMAT, TRACKED_INSERTION, TRACKED_NODE_TYPE, readJson
} from './marks';

function stamp(): AttributeDefinition[] {
    return [
        { name: 'changeId', type: 'string', default: '' },
        { name: 'author', type: 'string', default: '' },
        { name: 'capturedAt', type: 'number', default: 0 },
        { name: 'resolution', type: 'string', default: '' }
    ];
}

/**
 * The mark definitions.
 *
 * @returns {MarkDefinition[]} The three tracking marks.
 * @hidden
 */
export function trackingMarkDefinitions(): MarkDefinition[] {
    return [
        {
            name: TRACKED_INSERTION,
            inclusive: true,
            excludes: [],
            attrs: stamp().concat([{ name: 'groupId', type: 'string', default: '' }])
        },
        {
            name: TRACKED_DELETION,
            inclusive: false,
            excludes: [],
            attrs: stamp().concat([{ name: 'groupId', type: 'string', default: '' }])
        },
        {
            name: TRACKED_FORMAT,
            inclusive: false,
            excludes: [],
            attrs: stamp().concat([
                { name: 'markType', type: 'string', default: '' },
                { name: 'action', type: 'string', default: '' },
                { name: 'originalAttrs', type: 'string', default: '' },
                { name: 'proposedAttrs', type: 'string', default: '' }
            ])
        }
    ];
}

function markOutput(kind: string, tag: string, cls: string): (attrs: Record<string, unknown>) => DOMOutputDescriptor {
    return (attrs: Record<string, unknown>): DOMOutputDescriptor => {
        const output: Record<string, string> = {
            class: cls,
            'data-tracked': kind,
            'data-change-id': String(attrs['changeId'] || ''),
            'data-author': String(attrs['author'] || '')
        };
        if (attrs['markType']) {
            output['data-mark-type'] = String(attrs['markType']);
        }
        return [tag, output, 0];
    };
}

/**
 * The DOM output of the marks. They have no parse rules: tracking data does not
 * travel through copied HTML, so pasted text is captured as a normal insertion.
 *
 * @returns {ExtensionDOMSpecs} The DOM specs.
 * @hidden
 */
export function trackingDomSpecs(): ExtensionDOMSpecs {
    return {
        marks: {
            [TRACKED_INSERTION]: { toDOM: markOutput('inserted', 'ins', 'e-tc-inserted') },
            [TRACKED_DELETION]: { toDOM: markOutput('deleted', 'del', 'e-tc-removed') },
            [TRACKED_FORMAT]: { toDOM: markOutput('format', 'span', 'e-tc-format') }
        }
    };
}

function infoSpec(dataName: string): GlobalAttributeSpec {
    return {
        default: null,
        type: 'string',
        omitWhenNull: true,
        renderHTML: (value: unknown): Record<string, string> | null => {
            const info: { changeId?: string } | undefined = readJson<{ changeId?: string }>(value);
            return info && info.changeId ? { [dataName]: info.changeId } : null;
        }
    };
}

/**
 * The node attributes that carry node-level tracking data.
 *
 * Each changed attribute has its own key (`trackedAttr_<name>`) so that two
 * authors changing different attributes of one node keep both original values.
 *
 * @param {string[]} attributeNames - Attribute names that may carry a pending change.
 * @returns {GlobalAttributeDefinition[]} The global attribute definitions.
 * @hidden
 */
export function trackingGlobalAttributes(attributeNames: readonly string[]): GlobalAttributeDefinition[] {
    const attributes: Record<string, GlobalAttributeSpec> = {
        [TRACKED_BLOCK]: infoSpec('data-tracked-block'),
        [TRACKED_NODE_TYPE]: infoSpec('data-tracked-node-type')
    };
    attributeNames.forEach((name: string): void => {
        attributes[TRACKED_ATTR_PREFIX + name] = infoSpec('data-tracked-attr-' + name.toLowerCase());
    });
    return [{ types: ['*'], attributes }];
}
