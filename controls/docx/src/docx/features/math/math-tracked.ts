import { MATH_NAMESPACE } from '@syncfusion/ej2-office-common';
import { OpenXmlChild, OpenXmlElement, WML_TRANSITIONAL_NAMESPACE } from '../../core/xml/index';

const WRAPPER_NAMES: ReadonlyArray<string> = ['ins', 'del', 'moveFrom', 'moveTo'];
const KEPT_ON_ACCEPT: ReadonlyArray<string> = ['ins', 'moveTo'];

/**
 * Whether the node is a tracked-change wrapper (`w:ins`, `w:del`, `w:moveFrom`, `w:moveTo`).
 *
 * @param {OpenXmlChild} node - The node.
 * @returns {boolean} The result.
 * @private
 */
export function isTrackedWrapper(node: OpenXmlChild): boolean {
    return node.kind === 'element'
        && node.namespaceUri === WML_TRANSITIONAL_NAMESPACE
        && WRAPPER_NAMES.indexOf(node.localName) >= 0;
}

/**
 * Whether the wrapper is an insertion (`w:ins`, `w:moveTo`); otherwise it is a deletion.
 *
 * @param {OpenXmlElement} wrapper - The wrapper.
 * @returns {boolean} The result.
 * @private
 */
export function isInsertWrapper(wrapper: OpenXmlElement): boolean {
    return KEPT_ON_ACCEPT.indexOf(wrapper.localName) >= 0;
}

/**
 * Whether the tree holds a tracked-change wrapper.
 *
 * @param {OpenXmlChild} node - The node.
 * @returns {boolean} The result.
 * @private
 */
export function hasTrackedWrapper(node: OpenXmlChild): boolean {
    return node.kind === 'element' && (isTrackedWrapper(node) || node.children.some(hasTrackedWrapper));
}

/**
 * Tracked-change wrappers of the tree in document order; nested wrappers follow their parent.
 *
 * @param {OpenXmlElement} root - The root.
 * @returns {OpenXmlElement[]} The wrappers.
 * @private
 */
export function collectTrackedWrappers(root: OpenXmlElement): OpenXmlElement[] {
    const found: OpenXmlElement[] = [];
    const walk: (node: OpenXmlChild) => void = (node: OpenXmlChild): void => {
        if (node.kind !== 'element') {
            return;
        }
        if (isTrackedWrapper(node)) {
            found.push(node);
        }
        node.children.forEach(walk);
    };
    walk(root);
    return found;
}

/**
 * Copy of the tree where every wrapper is replaced by its content, so the model sees every run.
 *
 * @param {OpenXmlElement} root - The root.
 * @returns {OpenXmlElement} The copy.
 * @private
 */
export function flattenTrackedWrappers(root: OpenXmlElement): OpenXmlElement {
    const flatten: (node: OpenXmlChild) => OpenXmlChild[] = (node: OpenXmlChild): OpenXmlChild[] => {
        if (node.kind !== 'element') {
            return [node];
        }
        const children: OpenXmlChild[] = [];
        node.children.forEach((child: OpenXmlChild) => children.push(...flatten(child)));
        return isTrackedWrapper(node) ? children : [{ ...node, children }];
    };
    return flatten(root)[0] as OpenXmlElement;
}

function isMathRun(node: OpenXmlChild): boolean {
    return node.kind === 'element' && node.namespaceUri === MATH_NAMESPACE && node.localName === 'r';
}

function hasRunContent(run: OpenXmlElement): boolean {
    return run.children.some((child: OpenXmlChild) => child.kind === 'element'
        && !(child.namespaceUri === WML_TRANSITIONAL_NAMESPACE && child.localName === 'rPr')
        && !(child.namespaceUri === MATH_NAMESPACE && child.localName === 'rPr'));
}

/**
 * Resolves one wrapper of the tree. Accepted insertions and rejected deletions keep their content;
 * the other content is removed, together with a math run that is left without text.
 * Nodes that are not on the path to the wrapper keep their identity.
 *
 * @param {OpenXmlElement} root - The root.
 * @param {OpenXmlElement} wrapper - The wrapper.
 * @param {boolean} acceptChange - True to accept, false to reject.
 * @returns {OpenXmlElement} The new root.
 * @private
 */
export function resolveTrackedWrapper(root: OpenXmlElement, wrapper: OpenXmlElement, acceptChange: boolean): OpenXmlElement {
    const keep: boolean = (KEPT_ON_ACCEPT.indexOf(wrapper.localName) >= 0) === acceptChange;
    const rebuild: (node: OpenXmlElement) => OpenXmlChild[] = (node: OpenXmlElement): OpenXmlChild[] => {
        if (node === wrapper) {
            return keep ? node.children.slice() : [];
        }
        if (!keep && marksFunction(node, wrapper)) {
            // The revision on m:ctrlPr belongs to the whole function (sSup, f, nary, d, ...): it goes with its content.
            return [];
        }
        if (!node.children.some((c: OpenXmlChild) => c === wrapper || (c.kind === 'element' && containsNode(c, wrapper)))) {
            return [node];
        }
        const children: OpenXmlChild[] = [];
        node.children.forEach((child: OpenXmlChild) => children.push(...(child.kind === 'element' ? rebuild(child) : [child])));
        const copy: OpenXmlElement = { ...node, children };
        if (isMathRun(node) && !hasRunContent(copy)) {
            return [];
        }
        return [copy];
    };
    return rebuild(root)[0] as OpenXmlElement;
}

/**
 * Whether the wrapper sits in the `m:ctrlPr` of a function's property container (`m:sSupPr`, `m:fPr`, ...),
 * that is, the revision marks the function itself.
 *
 * @param {OpenXmlElement} fn - The candidate function element.
 * @param {OpenXmlElement} wrapper - The wrapper.
 * @returns {boolean} The result.
 */
function marksFunction(fn: OpenXmlElement, wrapper: OpenXmlElement): boolean {
    if (fn.namespaceUri !== MATH_NAMESPACE) {
        return false;
    }
    return fn.children.some((pr: OpenXmlChild) => pr.kind === 'element'
        && pr.namespaceUri === MATH_NAMESPACE
        && /Pr$/.test(pr.localName)
        && pr.localName !== 'ctrlPr'
        && pr.children.some((ctrl: OpenXmlChild) => ctrl.kind === 'element'
            && ctrl.localName === 'ctrlPr'
            && ctrl.children.indexOf(wrapper) >= 0));
}

function containsNode(node: OpenXmlElement, target: OpenXmlElement): boolean {
    return node.children.some((c: OpenXmlChild) => c === target || (c.kind === 'element' && containsNode(c, target)));
}
