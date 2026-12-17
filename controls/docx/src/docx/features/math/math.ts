import {
    MATH_NAMESPACE,
    MathFunctionType,
    OfficeMathRunElement,
    OfficeMath,
    OfficeMathCollection,
    OfficeMathFunctionBase,
    OfficeMathParagraph,
    OpenXmlElement,
    cloneOfficeMathParagraph,
    parseOfficeMathParagraph,
    serializeOfficeMathParagraph
} from '@syncfusion/ej2-office-common';
import { EntityType } from '../document/entity-type';
import { ItemContentRevision, ParagraphItem } from '../document/paragraph-item';
import { TextRange } from '../document/text-range';
import { isInsertWrapper, collectTrackedWrappers, flattenTrackedWrappers, hasTrackedWrapper, resolveTrackedWrapper } from './math-tracked';
import { Revision } from '../revisions/collection';
import { DocxMathAdapter } from './math-adapter';
import { forEachMathFunction, seedMathDefaults } from './math-defaults';

const MATH_PREFIX: string = 'm';

/**
 * Represents an equation in a paragraph.
 *
 * The equation content is available through {@link Math.mathParagraph}.
 *
 * @public
 */
export class Math extends ParagraphItem {
    /**
     * Gets the entity type of the item.
     *
     * @returns {EntityType} The entity type.
     * @public
     */
    get entityType(): EntityType {
        return EntityType.Math;
    }
    /**
     * Gets the math paragraph.
     */
    get mathParagraph(): OfficeMathParagraph {
        return this.paragraphValue;
    }

    private paragraphValue: OfficeMathParagraph;
    /** Source element kept verbatim while it still carries unresolved tracked changes. */
    private trackedSource: OpenXmlElement | undefined;
    /** Serialized model at parse time; a different serialization means the model was edited. */
    private trackedBaseline: string | undefined;

    private inlineValue: boolean;
    /** Document revisions that apply to the equation content. */
    private collectionRevisions: Revision[] = [];
    /** Functions parsed from a file; they keep their stored properties on save. */
    private readonly loaded: WeakSet<object> = new WeakSet<object>();

    /**
     * Creates an empty math item; the first equation is created on demand.
     * Initializes a new instance of the Math class.
     *
     * @param {boolean} isInline - Specifies whether the equation is inline. The default value is true.
     * @param {OfficeMathParagraph} mathParagraph - Specifies the equation content.
     */
    constructor(isInline: boolean = true, mathParagraph?: OfficeMathParagraph) {
        super();
        this.paragraphValue = mathParagraph !== undefined ? mathParagraph : new OfficeMathParagraph(new DocxMathAdapter());
        this.inlineValue = isInline;
        if (mathParagraph !== undefined) {
            forEachMathFunction(mathParagraph, (fn: OfficeMathFunctionBase) => this.loaded.add(fn));
        }
    }

    /**
     * Gets a value indicating whether the equation holds inserted content in a tracked change.
     *
     * @public
     */
    get isInsertRevision(): boolean {
        return this.listRevisionsInternal().some((revision: ItemContentRevision) => revision.kind === 'ins')
            || this.collectionRevisions.some((revision: Revision) => revision.RevisionType === 'insertion' || revision.RevisionType === 'moveTo')
            || this.trackedWrappers().some((wrapper: OpenXmlElement) => isInsertWrapper(wrapper));
    }

    /**
     * Gets a value indicating whether the equation holds deleted content in a tracked change.
     *
     * @public
     */
    get isDeleteRevision(): boolean {
        return this.listRevisionsInternal().some((revision: ItemContentRevision) => revision.kind === 'del')
            || this.collectionRevisions.some((revision: Revision) => revision.RevisionType === 'deletion' || revision.RevisionType === 'moveFrom')
            || this.trackedWrappers().some((wrapper: OpenXmlElement) => !isInsertWrapper(wrapper));
    }

    /**
     * @param {Revision} revision - The revision.
     * @returns {void} Nothing is returned.
     * @private
     */
    addCollectionRevision(revision: Revision): void {
        if (this.collectionRevisions.indexOf(revision) < 0) {
            this.collectionRevisions.push(revision);
        }
    }

    /**
     * @param {Revision} revision - The revision.
     * @returns {void} Nothing is returned.
     * @private
     */
    removeCollectionRevision(revision: Revision): void {
        this.collectionRevisions = this.collectionRevisions.filter((member: Revision) => member !== revision);
    }

    /**
     * @returns {Revision[]} The document revisions of the equation content.
     * @private
     */
    listCollectionRevisions(): Revision[] {
        return this.collectionRevisions.slice();
    }

    /**
     * Text ranges of every math run in the equation.
     *
     * @returns {TextRange[]} The runs.
     * @private
     */
    mathRuns(): TextRange[] {
        const runs: TextRange[] = [];
        forEachMathFunction(this.mathParagraph, (fn: OfficeMathFunctionBase) => {
            const item: unknown = (fn as OfficeMathRunElement).item;
            if (fn.type === MathFunctionType.RunElement && item instanceof TextRange) {
                runs.push(item);
            }
        });
        return runs;
    }

    /**
     * Gets a value indicating whether the equation is inline (true) or displayed on its own line (false).
     */
    get isInline(): boolean {
        return this.inlineValue;
    }

    set isInline(value: boolean) {
        this.mutate();
        this.inlineValue = value;
    }

    /**
     * Changes the equation to an inline equation.
     *
     * @returns {void}
     */
    changeToInline(): void {
        this.isInline = true;
    }

    /**
     * Changes the equation to a display equation.
     *
     * @returns {void}
     */
    changeToDisplay(): void {
        this.isInline = false;
    }

    /**
     * Gets the first equation of the item; creates one when none exists.
     */
    get equation(): OfficeMath {
        const maths: OfficeMathCollection = this.mathParagraph.maths;
        return maths.count > 0 ? maths.toArray()[0]! : maths.add();
    }

    /**
     * Creates a native Math item from an `m:oMath` or `m:oMathPara` element.
     *
     * @param {OpenXmlElement} element - The element.
     * @returns {Math | undefined} The result.
     * @private
     */
    static tryFromOpenXml(element: OpenXmlElement): Math | undefined {
        if (element.namespaceUri !== MATH_NAMESPACE || (element.localName !== 'oMath' && element.localName !== 'oMathPara')) {
            return undefined;
        }
        const tracked: boolean = hasTrackedWrapper(element);
        const source: OpenXmlElement = tracked ? flattenTrackedWrappers(element) : element;
        const parsed: OfficeMathParagraph = parseOfficeMathParagraph(source, new DocxMathAdapter());
        const math: Math = new Math(element.localName === 'oMath', parsed);
        if (tracked) {
            math.trackedSource = element;
            math.trackedBaseline = math.serializeModel();
        }
        return math;
    }

    /**
     * Creates a detached deep copy of this equation.
     *
     * @returns {Math} The copy; it owns its own math paragraph.
     *
     * ```typescript
     * let document: WordDocument = WordDocument.open(data);
     * let paragraph: Paragraph = document.sections[0].body.paragraphs[0];
     * let math: Math = paragraph.appendMath('x^2 + y^2 = z^2');
     * let clonedMath: Math = math.clone();
     * paragraph.items.add(clonedMath);
     * document.save('Result.docx');
     * ```
     * @public
     */
    clone(): Math {
        const copy: Math = new Math(this.inlineValue, cloneOfficeMathParagraph(this.mathParagraph));
        // The constructor treats every function as parsed; keep that only where the source did,
        // so code-created functions still receive Word defaults on save.
        const sources: OfficeMathFunctionBase[] = [];
        const copies: OfficeMathFunctionBase[] = [];
        forEachMathFunction(this.mathParagraph, (fn: OfficeMathFunctionBase) => sources.push(fn));
        forEachMathFunction(copy.mathParagraph, (fn: OfficeMathFunctionBase) => copies.push(fn));
        if (sources.length === copies.length) {
            const pending: OfficeMathFunctionBase[] = copies.slice();
            sources.forEach((fn: OfficeMathFunctionBase) => {
                const clone: OfficeMathFunctionBase | undefined = pending.shift();
                if (clone !== undefined && !this.loaded.has(fn)) {
                    copy.loaded.delete(clone);
                }
            });
        }
        return copy;
    }

    /**
     * Serializes the live model to OpenXML.
     *
     * @returns {OpenXmlElement} The result.
     * @private
     */
    toOpenXml(): OpenXmlElement {
        if (this.trackedSource !== undefined && this.trackedBaseline === this.serializeModel()) {
            return this.trackedSource;
        }
        this.trackedSource = undefined;
        return this.serializeModel2();
    }

    /**
     * Unresolved tracked-change wrappers (`w:ins`, `w:del`, `w:moveFrom`, `w:moveTo`) of the equation.
     *
     * @returns {OpenXmlElement[]} The wrappers, in document order.
     * @private
     */
    trackedWrappers(): OpenXmlElement[] {
        return this.trackedSource === undefined ? [] : collectTrackedWrappers(this.trackedSource);
    }

    /**
     * Resolves one tracked-change wrapper and rebuilds the equation model from the result.
     *
     * @param {OpenXmlElement} wrapper - The wrapper.
     * @param {boolean} acceptChange - True to accept, false to reject.
     * @returns {void} Nothing is returned.
     * @private
     */
    resolveTracked(wrapper: OpenXmlElement, acceptChange: boolean): void {
        if (this.trackedSource === undefined) {
            return;
        }
        const next: OpenXmlElement = resolveTrackedWrapper(this.trackedSource, wrapper, acceptChange);
        const parsed: OfficeMathParagraph = parseOfficeMathParagraph(flattenTrackedWrappers(next), new DocxMathAdapter());
        this.paragraphValue = parsed;
        forEachMathFunction(parsed, (fn: OfficeMathFunctionBase) => this.loaded.add(fn));
        if (hasTrackedWrapper(next)) {
            this.trackedSource = next;
            this.trackedBaseline = this.serializeModel();
        } else {
            this.trackedSource = undefined;
            this.trackedBaseline = undefined;
        }
    }

    private serializeModel(): string {
        return JSON.stringify(this.serializeModel2());
    }

    private serializeModel2(): OpenXmlElement {
        if (this.mathParagraph.maths.count === 0) {
            this.mathParagraph.maths.add();
        }
        seedMathDefaults(this.mathParagraph, this.loaded);
        // A bare m:oMath holds exactly one equation; several equations need m:oMathPara.
        const display: boolean = !this.inlineValue || this.mathParagraph.maths.count !== 1;
        const root: OpenXmlElement = serializeOfficeMathParagraph(this.mathParagraph, { prefix: MATH_PREFIX, display });
        return { ...root, namespaceDeclarations: [{ prefix: MATH_PREFIX, namespaceUri: MATH_NAMESPACE }] };
    }
}
