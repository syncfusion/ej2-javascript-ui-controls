import { ConditionType, FormNode } from '../form-renderer/types/form-schema';

/**
 * Represents the runtime state of a single dynamic panel.
 *
 * A dynamic panel is a layout container. It owns a *template* — the child
 * fields authored in the builder — and every instance of the panel is a copy
 * of that template whose children carry a unique id and name.
 *
 * The copies are pushed into the schema, in the `children` of the panel, so
 * that they are rendered, validated, conditioned and submitted by exactly the
 * same code path as any other field of the form.
 *
 * @private
 */
export interface DynamicPanelState {
    /**
     * The id of the owning panel component.
     */
    panelId: string;

    /**
     * The template children authored for the panel. They are never rendered
     * directly — they are copied once per instance.
     */
    template: FormNode[];

    /**
     * The instances of the panel. Every instance holds the copies of the
     * template children that belong to it.
     */
    instances: DynamicPanelInstance[];

    /**
     * The minimum number of instances the panel must always hold.
     */
    minPanels: number;

    /**
     * The maximum number of instances the panel may hold.
     */
    maxPanels: number;

    /**
     * Whether the "Add new" control is rendered.
     */
    showAddButton: boolean;

    /**
     * Whether the "Remove" control is rendered.
     */
    showRemoveButton: boolean;

    /**
     * The text of the "Add new" control.
     */
    addPanelText: string;

    /**
     * The text of the "Remove" control.
     */
    removePanelText: string;

    /**
     * Enables instance paging.
     */
    allowPaging: boolean;

    /**
     * Number of instances displayed on each page.
     */
    pageSize: number;

    /**
     * The currently selected page.
     */
    currentPage: number;

    /**
     * The title rendered for tab view instances.
     */
    tabTitle: string;
    /**
     * The dynamic panel presentation mode.
     */
    viewType: 'list' | 'page' | 'tab';

    /**
     * The selected tab index when the panel uses tab view.
     */
    selectedTabIndex: number;

    /**
     * The index given to the next instance that is added. The index of an
     * instance never changes, so that the values of an instance are not lost
     * when another instance is removed.
     */
    nextIndex: number;
}

/**
 * Describes one instance of a dynamic panel's template group.
 *
 * @private
 */
export interface DynamicPanelInstance {
    /**
     * The zero-based index of this instance within the panel.
     */
    index: number;

    /**
     * The suffix used to namespace this instance's children.
     * For example an instance `0` of panel `panel_1` yields `panel_1_0`.
     */
    suffix: string;

    /**
     * The copies of the template children that belong to this instance.
     */
    children: FormNode[];
}

/**
 * Builds the per-instance suffix for a panel instance.
 *
 * @param {string} panelId - The id of the owning panel.
 * @param {number} index - The zero-based index of the instance.
 * @returns {string} The suffix appended to the template child's id and name.
 *
 * @private
 */
export function buildInstanceSuffix(panelId: string, index: number): string {
    return `${panelId}_${index}`;
}

/**
 * Creates a deep copy of a condition, so that a copy of the template can be
 * rewritten without changing the template itself.
 *
 * @param {ConditionType} condition - The condition to copy.
 * @returns {ConditionType} The copy of the condition.
 *
 * @private
 */
function copyCondition(condition: ConditionType): ConditionType {
    if (!condition) {
        return condition;
    }
    const composite: any = condition as any;
    if (Array.isArray(composite.rules)) {
        return {
            condition: composite.condition,
            rules: composite.rules.map((rule: any) => copyCondition(rule))
        } as ConditionType;
    }
    return { ...composite } as ConditionType;
}

/**
 * Rewrites the field references of a condition so that they point at the
 * copy of the referenced field that belongs to the same instance.
 *
 * A condition is authored against the template, so it refers to the template
 * ids. In a copy of the template the referenced field lives under the same
 * suffix, so the reference has to be rewritten with it.
 *
 * @param {ConditionType} condition - The condition to rewrite.
 * @param {string} suffix - The suffix of the instance the condition belongs to.
 * @param {string[]} templateIds - The ids of the template children.
 * @returns {ConditionType} The rewritten condition.
 *
 * @private
 */
export function rewriteCondition(
    condition: ConditionType,
    suffix: string,
    templateIds: string[]
): ConditionType {
    if (!condition) {
        return condition;
    }
    const composite: any = condition as any;
    if (Array.isArray(composite.rules)) {
        return {
            condition: composite.condition,
            rules: composite.rules.map((rule: any) => rewriteCondition(rule, suffix, templateIds))
        } as ConditionType;
    }
    const rule: any = condition as any;
    if (typeof rule.field !== 'string') {
        return condition;
    }
    // A reference to a field of the template points at the copy of that field
    // in the same instance. A reference to a field outside the panel is left
    // alone, so that a condition may also use a value of the form.
    if (templateIds.indexOf(rule.field) !== -1) {
        return { ...rule, field: `${rule.field}_${suffix}` } as ConditionType;
    }
    return condition;
}

/**
 * Rewrites the field references of every condition of a component.
 *
 * The conditions are copied first, so that the template keeps the references
 * it was authored with.
 *
 * @param {FormNode} component - The component whose conditions are rewritten.
 * @param {string} suffix - The suffix of the instance the component belongs to.
 * @param {string[]} templateIds - The ids of the template children.
 * @returns {void}
 *
 * @private
 */
export function rewriteComponentConditions(
    component: FormNode,
    suffix: string,
    templateIds: string[]
): void {
    const conditions: any = (component as any).conditions;
    if (!conditions) {
        return;
    }
    // The conditions of the copy are copied first, so that the template keeps
    // the references it was authored with.
    const copied: any = { ...conditions };
    const keys: string[] = [
        'visibleWhen', 'hideWhen', 'readOnlyWhen',
        'disabledWhen', 'requiredWhen'
    ];
    keys.forEach((key: string) => {
        if (copied[key as string]) {
            copied[key as string] = rewriteCondition(copyCondition(copied[key as string]), suffix, templateIds);
        }
    });
    if (copied.setValueWhen && copied.setValueWhen.condition) {
        copied.setValueWhen = {
            ...copied.setValueWhen,
            condition: rewriteCondition(
                copyCondition(copied.setValueWhen.condition), suffix, templateIds
            )
        };
    }
    (component as any).conditions = copied;
}

/**
 * Rewrites the field references of an expression so that they point at the
 * copy of the referenced field that belongs to the same instance.
 *
 * @param {string} expression - The expression to rewrite.
 * @param {string} suffix - The suffix of the instance the expression belongs to.
 * @param {string[]} templateIds - The ids of the template children.
 * @param {string[]} templateNames - The names of the template children.
 * @returns {string} The rewritten expression.
 *
 * @private
 */
export function rewriteExpression(
    expression: string,
    suffix: string,
    templateIds: string[],
    templateNames: string[]
): string {
    if (!expression) {
        return expression;
    }
    let result: string = expression;
    templateIds.forEach((id: string) => {
        if (!id) {
            return;
        }
        // eslint-disable-next-line security/detect-non-literal-regexp
        const reference: RegExp = new RegExp(`\\{\\s*${id}\\s*\\}`, 'g');
        result = result.replace(reference, `{${id}_${suffix}}`);
    });
    templateNames.forEach((name: string) => {
        if (!name) {
            return;
        }
        // eslint-disable-next-line security/detect-non-literal-regexp
        const reference: RegExp = new RegExp(`\\{\\s*${name}\\s*\\}`, 'g');
        result = result.replace(reference, `{${name}_${suffix}}`);
    });
    return result;
}

/**
 * Rewrites the field references of the custom validation rules of a
 * component, so that a rule may refer to a sibling of the same instance.
 *
 * @param {FormNode} component - The component whose rules are rewritten.
 * @param {string} suffix - The suffix of the instance the component belongs to.
 * @param {string[]} templateIds - The ids of the template children.
 * @param {string[]} templateNames - The names of the template children.
 * @returns {void}
 *
 * @private
 */
export function rewriteCustomValidation(
    component: FormNode,
    suffix: string,
    templateIds: string[],
    templateNames: string[]
): void {
    const rules: any[] = (component as any).customValidation;
    if (!Array.isArray(rules)) {
        return;
    }
    (component as any).customValidation = rules.map((rule: any) => {
        if (!rule || typeof rule.expression !== 'string') {
            return { ...rule };
        }
        return {
            ...rule,
            expression: rewriteExpression(rule.expression, suffix, templateIds, templateNames)
        };
    });
}

/**
 * Creates a copy of a template child for the given instance.
 *
 * The copy keeps the logical identity of the template child through the
 * `templateId` back-reference, while `id` and `name` become unique per
 * instance so that the DOM, the EJ2 form validator and the error slots can
 * address each copy independently.
 *
 * @param {FormNode} child - The template child to copy.
 * @param {string} suffix - The instance suffix to append to the child's id and name.
 * @param {string} [panelId] - The id of the owning dynamic panel.
 * @param {number} [instanceIndex] - The zero-based index of the owning instance.
 * @returns {FormNode} The copy of the template child.
 *
 * @private
 */
export function cloneChildForInstance(
    child: FormNode,
    suffix: string,
    panelId?: string,
    instanceIndex?: number
): FormNode {
    const clone: FormNode = { ...child };
    clone.id = `${child.id}_${suffix}`;
    clone.name = `${child.name}_${suffix}`;

    // Preserve the logical (template) identity so the submit payload can map
    // the instance values back to the authored field names.
    (clone as any).templateId = child.id;
    (clone as any).templateName = (child as any).templateName || child.name;

    // Mark the owning panel and instance, so that the renderer can tell the
    // copies of a panel apart from the fields of the form.
    if (panelId !== undefined) {
        (clone as any).__panelId = panelId;
    }
    if (instanceIndex !== undefined) {
        (clone as any).__instanceIndex = instanceIndex;
    }

    // Nested containers must be copied recursively.
    if (child.children && child.children.length) {
        clone.children = child.children.map((nested: FormNode) =>
            cloneChildForInstance(nested, suffix, panelId, instanceIndex));
    }
    if (child.tabItems && child.tabItems.length) {
        clone.tabItems = child.tabItems.map((tab: { header: string; content?: FormNode[] }) => ({
            header: tab.header,
            content: tab.content
                ? tab.content.map((nested: FormNode) =>
                    cloneChildForInstance(nested, suffix, panelId, instanceIndex))
                : tab.content
        }));
    }
    if (child.tableCells && child.tableCells.length) {
        clone.tableCells = child.tableCells.map((row: FormNode[][]) =>
            row.map((cell: FormNode[]) => cell.map((nested: FormNode) =>
                cloneChildForInstance(nested, suffix, panelId, instanceIndex))));
    }

    return clone;
}

/**
 * Creates a copy of every template child for the given instance, and points
 * the conditions and the expressions of the copies at the copies of the
 * fields they refer to.
 *
 * @param {FormNode[]} template - The template children authored for the panel.
 * @param {string} suffix - The suffix of the instance.
 * @param {string} panelId - The id of the owning dynamic panel.
 * @param {number} instanceIndex - The zero-based index of the instance.
 * @returns {FormNode[]} The copies of the template children.
 *
 * @private
 */
export function buildInstanceChildren(
    template: FormNode[],
    suffix: string,
    panelId: string,
    instanceIndex: number
): FormNode[] {
    const templateIds: string[] = template.map((child: FormNode) => child.id);
    const templateNames: string[] = template.map((child: FormNode) => child.name);
    const children: FormNode[] = template.map((child: FormNode) =>
        cloneChildForInstance(child, suffix, panelId, instanceIndex));

    const rewriteCopy: (node: FormNode) => void = (node: FormNode): void => {
        rewriteComponentConditions(node, suffix, templateIds);
        rewriteCustomValidation(node, suffix, templateIds, templateNames);
        if (node.expressionValue) {
            node.expressionValue = rewriteExpression(
                node.expressionValue, suffix, templateIds, templateNames
            );
        }
        if (node.children) {
            node.children.forEach((child: FormNode) => rewriteCopy(child));
        }
        if (node.tabItems) {
            node.tabItems.forEach((tab: { content?: FormNode[] }) => {
                if (tab.content) {
                    tab.content.forEach((child: FormNode) => rewriteCopy(child));
                }
            });
        }
        if (node.tableCells) {
            node.tableCells.forEach((row: FormNode[][]) => row.forEach((cell: FormNode[]) =>
                cell.forEach((child: FormNode) => rewriteCopy(child))));
        }
    };

    children.forEach((child: FormNode) => rewriteCopy(child));

    return children;
}

/**
 * Creates the runtime state for a dynamic panel component.
 *
 * @param {FormNode} component - The dynamic panel component from the schema.
 * @returns {DynamicPanelState} The initialised panel state.
 *
 * @private
 */
export function createPanelState(component: FormNode): DynamicPanelState {
    const minPanels: number = typeof component.minPanels === 'number' && component.minPanels >= 0
        ? component.minPanels : 1;
    const maxPanels: number = typeof component.maxPanels === 'number' && component.maxPanels >= minPanels
        ? component.maxPanels : Math.max(minPanels, 5);
    const requested: number = typeof component.panelCount === 'number' && component.panelCount >= 0
        ? component.panelCount : minPanels;
    const initialCount: number = Math.min(Math.max(requested, minPanels), maxPanels);

    return {
        panelId: component.id,
        template: component.children || [],
        instances: [],
        minPanels: minPanels,
        maxPanels: maxPanels,
        showAddButton: component.showAddButton !== false,
        showRemoveButton: component.showRemoveButton !== false,
        addPanelText: component.addPanelText || 'Add new',
        removePanelText: component.removePanelText || 'Remove',
        viewType: component.viewType || (component.allowPaging === true ? 'page' : 'list'),
        allowPaging: component.viewType === 'page' || (component.viewType === undefined && component.allowPaging === true),
        pageSize: typeof component.pageSize === 'number' && component.pageSize > 0 ? component.pageSize : 10,
        currentPage: 1,
        tabTitle: component.tabTitle || 'Tab',
        selectedTabIndex: 0,
        nextIndex: initialCount
    };
}

/**
 * Materialises a set of instances from the panel's template group.
 *
 * @param {FormNode[]} template - The template children authored for the panel.
 * @param {number} count - The number of instances to materialise.
 * @param {string} panelId - The id of the owning panel, used to build instance suffixes.
 * @returns {DynamicPanelInstance[]} The materialised instances.
 *
 * @private
 */
export function materialiseInstances(
    template: FormNode[],
    count: number,
    panelId: string
): DynamicPanelInstance[] {
    const instances: DynamicPanelInstance[] = [];
    for (let i: number = 0; i < count; i++) {
        const suffix: string = buildInstanceSuffix(panelId, i);
        instances.push({
            index: i,
            suffix: suffix,
            children: buildInstanceChildren(template, suffix, panelId, i)
        });
    }
    return instances;
}

/**
 * Resolves the logical (template) id of a namespaced instance child.
 *
 * @param {string} instanceChildId - The id of a copy of a template child.
 * @returns {string} The id of the template child it was copied from.
 *
 * @private
 */
export function resolveTemplateId(instanceChildId: string): string {
    const match: RegExpMatchArray | null = instanceChildId.match(/^(.*)_[A-Za-z0-9]+_\d+$/);
    return match ? match[1] : instanceChildId;
}

/**
 * Aggregates the values of the instances of a panel into a collection of
 * objects, one object per instance.
 *
 * A child that is hidden — by `visible: false` or by a condition — is left out
 * of the object entirely, and an instance with no submitted values is omitted.
 * Unchecked checkbox and switch fields are submitted as `false`.
 *
 * @param {FormNode} panel - The dynamic panel component.
 * @param {DynamicPanelState} state - The runtime state of the panel.
 * @param {Record<string, any>} values - The full form value map, keyed by component id.
 * @returns {Record<string, any>[]} The collection of objects produced by the panel.
 *
 * @private
 */
export function aggregatePanelValue(
    panel: FormNode,
    state: DynamicPanelState,
    values: Record<string, any>
): Record<string, any>[] {
    const collection: Record<string, any>[] = [];

    state.instances.forEach((instance: DynamicPanelInstance) => {
        const entry: Record<string, any> = {};
        instance.children.forEach((child: FormNode) => {
            const templateId: string = (child as any).templateId;
            if (!templateId) {
                return;
            }
            const templateChild: FormNode | undefined = state.template.find((t: FormNode) => t.id === templateId);
            if (!templateChild) {
                return;
            }
            // A hidden child is not part of the submitted data. Its value is
            // kept in the form state, so it comes back if the child is shown
            // again.
            if (child.visible === false || (child as any).__hidden) {
                return;
            }
            const storedValue: any = values[child.id];
            const value: any = storedValue === undefined || storedValue === null
                ? (child.type === 'checkbox' || child.type === 'switch' ? false : undefined)
                : storedValue;
            if (value === undefined || (child.type === 'dynamicPanel' &&
                Array.isArray(value) && value.length === 0)) {
                return;
            }
            entry[(templateChild as any).templateName || templateChild.name] = value;
        });
        if (Object.keys(entry).length > 0) {
            collection.push(entry);
        }
    });

    return collection;
}
