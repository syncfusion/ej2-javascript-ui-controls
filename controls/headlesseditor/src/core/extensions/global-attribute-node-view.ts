/**
 * global-attribute-node-view.ts — applies `globalAttributes` DOM output to NodeViews.
 *
 * A NodeView builds its own DOM, so the `toDOM` wrapping done by the extension
 * compiler does not reach it. This helper wraps a NodeView constructor so the
 * contributed DOM attributes are set on the NodeView's outer element when it is
 * created and refreshed whenever the NodeView accepts an update.
 *
 * Internal only.
 */

import { NodeViewConstructor, NodeViewDescriptor } from './types';
import { CssDeclaration, parseCssDeclarations } from '../utils/css-declarations';

/** What a wrapped NodeView last applied to its element, so it can be undone. */
interface AppliedAttributes {
    /** Plain DOM attributes set on the element. */
    readonly attributes: readonly string[];
    /** CSS properties set on the element's inline style. */
    readonly styleProperties: readonly string[];
}

const NOTHING_APPLIED: AppliedAttributes = { attributes: [], styleProperties: [] };

/**
 * Sets one CSS declaration on an element, honouring a trailing `!important`.
 *
 * @param {HTMLElement} element - Element to style.
 * @param {CssDeclaration} declaration - Declaration to set.
 * @returns {void}
 */
function setStyleDeclaration(element: HTMLElement, declaration: CssDeclaration): void {
    const important: boolean = /!\s*important\s*$/i.test(declaration.value);
    const value: string = important ? declaration.value.replace(/!\s*important\s*$/i, '').trim() : declaration.value;
    element.style.setProperty(declaration.property, value, important ? 'important' : '');
}

/**
 * Removes what was previously applied and applies the new DOM attributes.
 * A CSS property the element already sets on its own (not applied here) is
 * left alone, so the NodeView's own styles win.
 *
 * @param {HTMLElement} element - The NodeView's outer element.
 * @param {Record<string, string>} rendered - DOM attributes to apply.
 * @param {AppliedAttributes} previous - What the last call applied.
 * @returns {AppliedAttributes} What this call applied.
 * @hidden
 */
export function applyRenderedAttributes(
    element: HTMLElement,
    rendered: Record<string, string>,
    previous: AppliedAttributes
): AppliedAttributes {
    previous.styleProperties.forEach((property: string): void => {
        element.style.removeProperty(property);
    });
    previous.attributes.forEach((name: string): void => {
        element.removeAttribute(name);
    });
    const attributes: string[] = [];
    const styleProperties: string[] = [];
    Object.keys(rendered).forEach((name: string): void => {
        const value: string = rendered[`${name}`];
        if (name === 'style') {
            parseCssDeclarations(value).forEach((declaration: CssDeclaration): void => {
                if (!element.style.getPropertyValue(declaration.property)) {
                    setStyleDeclaration(element, declaration);
                    styleProperties.push(declaration.property);
                }
            });
        } else if (!element.hasAttribute(name)) {
            element.setAttribute(name, value);
            attributes.push(name);
        }
    });
    return { attributes, styleProperties };
}

/**
 * Wraps a NodeView constructor so the DOM attributes rendered for the node's
 * attributes are kept on the NodeView's outer element.
 *
 * @param {NodeViewConstructor} constructor - The NodeView constructor to wrap.
 * @param {Function} render - Renders the contributed DOM attributes for a node's attributes.
 * @returns {NodeViewConstructor} The wrapped constructor.
 * @hidden
 */
export function wrapNodeViewConstructor(
    constructor: NodeViewConstructor,
    render: (attrs: Record<string, unknown>) => Record<string, string>
): NodeViewConstructor {
    return (attrs: Record<string, unknown>, view: unknown, getPos: () => number | undefined, hasContent?: boolean): NodeViewDescriptor => {
        const descriptor: NodeViewDescriptor = constructor(attrs, view, getPos, hasContent);
        if (!descriptor || !descriptor.dom) {
            return descriptor;
        }
        let applied: AppliedAttributes = applyRenderedAttributes(descriptor.dom, render(attrs), NOTHING_APPLIED);
        const update: NodeViewDescriptor['update'] = descriptor.update;
        if (!update) {
            // Without `update` ProseMirror rebuilds the NodeView on every attribute
            // change, so the constructor wrapper above already covers it.
            return descriptor;
        }
        // Delegate to the original descriptor (it may keep methods on a prototype)
        // and only replace `update`.
        const wrapped: { update?: NodeViewDescriptor['update'] } = Object.create(descriptor);
        wrapped.update = (updatedAttrs: Record<string, unknown>, updatedHasContent?: boolean): boolean => {
            const accepted: boolean = update.call(descriptor, updatedAttrs, updatedHasContent);
            if (accepted) {
                applied = applyRenderedAttributes(descriptor.dom, render(updatedAttrs), applied);
            }
            return accepted;
        };
        return wrapped as unknown as NodeViewDescriptor;
    };
}
