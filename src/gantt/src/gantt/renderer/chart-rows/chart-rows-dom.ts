import { isNullOrUndefined, compile } from '@syncfusion/ej2-base';
import { Gantt } from '../../base/gantt';
import { DateProcessor } from '../../base/date-processor';
import { IGanttData } from '../../base/interface';

/**
 * All shared field declarations for the `ChartRows` chain, plus the minimal HTML
 * template engine (string -> element tree -> DOM) used to build taskbar markup
 * without going through the browser's own HTML parser.
 *
 * Depth 0 - nothing here calls a sibling method defined in a layer above it,
 * which is why it sits at the bottom of the chain and holds the field
 * declarations for the whole class.
 *
 * One layer of the `ChartRows` class, not a collaborator. `ChartRows` extends the
 * top of this chain, so every member below is part of `ChartRows` at runtime.
 * See ./chart-rows.ts for the full chain.
 */
export abstract class ChartRowsDom extends DateProcessor {
    public ganttChartTableBody: Element;
    public taskTable: HTMLElement;
    protected parent: Gantt;
    public taskBarHeight: number = 0;
    public milestoneHeight: number = 0;
    protected milesStoneRadius: number = 0;
    public baselineTop: number = 0;
    public baselineHeight: number = 8;
    protected baselineColor: string;
    protected isGridRowRefreshed: boolean = false;
    protected parentTaskbarTemplateFunction: Function;
    protected leftTaskLabelTemplateFunction: Function;
    protected rightTaskLabelTemplateFunction: Function;
    protected taskLabelTemplateFunction: Function;
    protected childTaskbarTemplateFunction: Function;
    protected milestoneTemplateFunction: Function;
    protected baselineTemplateFunction: Function;
    protected templateData: IGanttData;
    protected touchLeftConnectorpoint: string = '';
    protected touchRightConnectorpoint: string = '';
    public connectorPointWidth: number;
    protected connectorPointMargin: number;
    public taskBarMarginTop: number;
    public milestoneMarginTop: number;
    protected dropSplit: boolean = false;
    protected refreshedTr: Element[] = [];
    protected refreshedData: IGanttData[] = [];
    protected isUpdated: boolean = true;
    private tagRegex: RegExp = /<\/?(\w+)([^>]*?)(\/?)>/g;
    private attributeRegex: RegExp = /([\w-]+)\s*=\s*"([^"]*)"/g;
    protected taskBaselineTemplateNode: NodeList = null;
    protected isMultiTaskbarEnabled: boolean = false;

    /**
     * To compile template string.
     *
     * @param {string} template .
     * @returns {Function} .
     * @private
     */
    public templateCompiler(template: string | Function): Function {
        if (!isNullOrUndefined(template) && template !== '') {
            try {
                if (typeof template !== 'function' && document.querySelectorAll(template).length) {
                    return compile(document.querySelector(template).innerHTML.trim(), this.parent);
                } else {
                    return compile(template, this.parent);
                }
            } catch (e) {
                return compile(template, this.parent);
            }
        }
        return null;
    }

    /**
     * @param {string} templateName .
     * @returns {string} .
     * @private
     */
    public getTemplateID(templateName: string): string {
        const ganttID: string = this.parent.element.id;
        return ganttID + templateName;
    }

    protected isTemplate(template: string): boolean {
        let result: boolean = false;
        for (let i: number = 0; i < this.parent.ganttColumns.length; i++) {
            if (template === this.parent.ganttColumns[i as number].field) {
                result = true;
                break;
            }
        }
        if (typeof template !== 'string' || template.indexOf('#') === 0 || template.indexOf('<') > -1
        || template.indexOf('$') > -1 || !result) {
            result = true;
        } else {
            result = false;
        }
        return result;
    }

    protected createDivElement(template: string): NodeList {
        const div: HTMLElement = document.createElement('div');
        const elements: HTMLElement[] = this.parseTemplate(template);
        elements.forEach((element: HTMLElement) => div.appendChild(element));
        return div.childNodes;
    }

    // Parses the HTML string into an array of HTMLElement objects.
    private parseTemplate(htmlString: string): HTMLElement[] {
        const elementTree: any[] = this.parseHtmlStringToElementTree(htmlString);
        return elementTree.map((element: any) => this.constructElementFromNode(element));
    }

    // Parses the HTML string into a tree of elements using a regular expression.
    private parseHtmlStringToElementTree(html: string): any[] {
        const result: any[] = [];
        const stack: any[] = [];
        let match: RegExpExecArray | null;
        let lastIndex: number = 0;
        /* eslint-disable-next-line */
        while ((match = this.tagRegex.exec(html)) !== null) {
            const [fullMatch, tagName, attributeString = ''] = match;
            const innerText: string = html.substring(lastIndex, match.index).trim();
            lastIndex = this.tagRegex.lastIndex;
            const element: any = { tagName, attributes: attributeString, children: [] };
            if (fullMatch.startsWith('</')) {
                if (stack.length > 0 && innerText) {
                    stack[stack.length - 1].value = innerText;
                }
                stack.pop();
            } else {
                if (!fullMatch.endsWith('/>')) {
                    if (stack.length > 0) {
                        stack[stack.length - 1].children.push(element);
                    } else {
                        result.push(element);
                    }
                    stack.push(element);
                }
            }
        }
        return result;
    }

    // Constructs an HTMLElement from the given node object by setting its attributes and recursively adding children.
    private constructElementFromNode(node: any): HTMLElement {
        const element: HTMLElement = document.createElement(node.tagName);
        if (node.value) {
            element.textContent = node.value;
        }
        this.setAttributes(element, node.attributes);
        node.children.forEach((childNode: any) => {
            const childElement: HTMLElement = this.constructElementFromNode(childNode);
            element.appendChild(childElement);
        });
        return element;
    }
    // Sets the attributes of an element based on the parsed attribute string.
    private setAttributes(element: HTMLElement, attributesString: string): void {
        let match: RegExpExecArray | null;
        function fixStyleQuotes(htmlString: string): string {
            return htmlString.replace(/style=([^"'\s][^ >]*)/g, 'style="$1"');
        }
        attributesString = fixStyleQuotes(attributesString);
        /* eslint-disable-next-line */
        while ((match = this.attributeRegex.exec(attributesString)) !== null) {
            const [, key, value] = match;
            if (key === 'class') {
                element.className = value;
            } else if (key === 'style') {
                element.style.cssText = this.cleanStyleString(value);
            } else {
                element.setAttribute(key, value);
            }
        }
    }

    // Cleans and formats the style string to ensure proper CSS syntax.
    private cleanStyleString(style: string): string {
        return style.split(';').map((s: string) => s.trim()).filter(Boolean).join('; ');
    }
}
