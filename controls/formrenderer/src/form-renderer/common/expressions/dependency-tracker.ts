/**
 * DependencyTracker - Extract and track field dependencies
 *
 * Analyzes expressions to find field references and build dependency graphs
 * Detects circular dependencies and calculates evaluation order
 *
 * @private
 */
export class DependencyTracker {

    private escapedBracePattern: RegExp = /\\{.*?\\}/g;

    /**
     * Extract field names referenced in expression.
     *
     * @param {string} expression - The expression to parse
     * @returns {string[]} Array of field names found in the expression
     */
    extractFieldReferences(expression: string): string[] {
        if (!expression) { return []; }

        const refs: Set<string> = new Set<string>();
        let match: RegExpExecArray | null;

        // Remove escaped braces first
        const cleanExpression: string = expression.replace(this.escapedBracePattern, '');

        // Extract field references from {field} syntax
        const fieldRefPattern: RegExp = /\{([^{}]+)\}/g;
        // eslint-disable-next-line no-cond-assign
        while ((match = fieldRefPattern.exec(cleanExpression)) !== null) {
            const ref: string = match[1].trim();

            // Skip if it's a function call or operator
            if (!this.isFunctionCall(ref) && !this.isOperator(ref)) {
                // Extract field name from nested paths
                // eslint-disable-next-line no-useless-escape
                const fieldName: string = ref.split(/[.\[\]]/)[0].trim();
                if (fieldName && !this.isKeyword(fieldName)) {
                    refs.add(fieldName);
                }
            }
        }

        // Extract identifiers from ${...} math expressions
        const mathExprPattern: RegExp = /\$\{([^}]+)\}/g;
        match = mathExprPattern.exec(cleanExpression);
        while (match !== null) {
            const mathExpr: string = match[1];

            // Extract all identifiers from the math expression
            // Match word boundaries followed by identifier characters
            // But skip if followed by ( or . (those are function calls or property access)
            // eslint-disable-next-line no-useless-escape
            const identPattern: RegExp = /\b([a-zA-Z_][a-zA-Z0-9_]*)\b(?!\s*[(\.])/g;
            const idMatch: RegExpExecArray | null = identPattern.exec(mathExpr);

            while (idMatch !== null) {
                const identifier: string = idMatch[1];

                // Skip keywords and constants
                if (!this.isKeyword(identifier) && identifier !== 'Math') {
                    refs.add(identifier);
                }
            }
        }

        return Array.from(refs);
    }

    /**
     * Build dependency graph from multiple expressions.
     *
     * @param {Record<string, string>} expressions - Map of field names to expressions
     * @returns {Record<string, string[]>} Dependency graph mapping field names to their dependencies
     */
    buildGraph(expressions: Record<string, string>): Record<string, string[]> {
        const graph: Record<string, string[]> = {};
        const keys: string[] = Object.keys(expressions);

        for (const fieldName of keys) {
            const deps: string[] = this.extractFieldReferences(expressions[fieldName as string]);
            graph[fieldName as string] = deps;
        }

        return graph;
    }

    /**
     * Detect circular dependencies using DFS.
     *
     * @param {Record<string, string[]>} graph - The dependency graph
     * @returns {Array<Array<string>>} Array of cycles found in the graph
     */
    detectCircularDependencies(graph: Record<string, string[]>): string[][] {
        const visited: Set<string> = new Set<string>();
        const recursionStack: Set<string> = new Set<string>();
        const cycles: string[][] = [];

        const visit: any = (node: string, path: string[]): void => {
            visited.add(node);
            recursionStack.add(node);
            path.push(node);

            const deps: string[] = graph[node as string] || [];
            for (const dep of deps) {
                if (!visited.has(dep)) {
                    visit(dep, [...path]);
                } else if (recursionStack.has(dep)) {
                    const cycleStart: number = path.indexOf(dep);
                    cycles.push([...path.slice(cycleStart), dep]);
                }
            }

            recursionStack.delete(node);
        };

        for (const node of Object.keys(graph)) {
            if (!visited.has(node)) {
                visit(node, []);
            }
        }

        return cycles;
    }

    /**
     * Get topological sort order for evaluation.
     *
     * @param {Record<string, string[]>} graph - The dependency graph
     * @returns {string[]} Topologically sorted array of field names
     */
    getTopologicalOrder(graph: Record<string, string[]>): string[] {
        const visited: Set<string> = new Set<string>();
        const order: string[] = [];

        const visit: any = (node: string): void => {
            if (visited.has(node)) { return; }
            visited.add(node);

            const deps: string[] = graph[node as string] || [];
            for (const dep of deps) {
                if (graph[dep as string]) {
                    visit(dep);
                }
            }

            order.push(node);
        };

        for (const node of Object.keys(graph)) {
            visit(node);
        }

        return order;
    }

    // Private helpers

    private isFunctionCall(ref: string): boolean {
        return /^\w+\s*\(/.test(ref);
    }

    private isOperator(ref: string): boolean {
        return /^[+\-*/()=!<>&|]/.test(ref);
    }

    private isKeyword(name: string): boolean {
        const keywords: string[] = ['PI', 'TRUE', 'FALSE', 'NULL', 'UNDEFINED', 'and', 'or', 'in'];
        return keywords.indexOf(name.toUpperCase()) !== -1;
    }
}
