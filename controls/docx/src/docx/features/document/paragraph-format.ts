import { arrayItem } from '../../core/compat/array-compat';
import { Revision } from '../revisions/collection';
import { FormatBase, FormatPropertyBag } from './format-base';
import { pointToTwips, twipsToPoint } from './length';
import { objectValues } from '../../core/compat/object-compat';
import { DocxError } from '../../core/errors/docx-error';
import { OpenXmlElement } from '../../core/xml/index';
import { alignmentFromJc, jcForNewAlignment, ParagraphAlignment } from './alignment';
import { Color, colorToHexWire } from './color';
import { parseOnOff, serializeOnOff } from './on-off';
import { BorderStyle as BorderStyleEnum } from './page-setup';
import {
    elementChildren,
    isWml,
    wValAttribute,
    wmlAttr,
    wmlElement
} from './wml';
import {
    CnfStyle,
    NormalizedCnfStyle,
    cnfStyleIsEmpty,
    normalizeCnfStyle,
    parseCnfStyle,
    serializeCnfStyle
} from '../tables/tbl-pr';
import { OpenXmlAttribute } from '../../core/xml/model';

// ---------------------------------------------------------------------------
// ParagraphFormat-owned pPr sub-types — §17.3.1 ECMA-376 Part 1
// ---------------------------------------------------------------------------

/**
 * Line spacing rule.
 *
 * @public
 */
export type LineSpacingRule = 'auto' | 'exact' | 'atLeast';
/**
 * Specifies the alignment of a tab stop.
 *
 * @public
 */
export enum TabJustification {
    /** Specifies the left justification. */
    Left = 'left',
    /** Specifies the center justification. */
    Center = 'center',
    /** Specifies the right justification. */
    Right = 'right',
    /** Specifies the decimal justification. */
    Decimal = 'decimal',
    /** Specifies the bar justification. */
    Bar = 'bar',
    /** Specifies the clear justification. */
    Clear = 'clear',
    /** Specifies the num justification. */
    Num = 'num',
    /** Specifies the start justification. */
    Start = 'start',
    /** Specifies the end justification. */
    End = 'end'
}
/**
 * Specifies the leader character of a tab stop.
 *
 * @public
 */
export enum TabLeader {
    /** Specifies the no leader. */
    NoLeader = 'none',
    /** Specifies the dot leader. */
    Dot = 'dot',
    /** Specifies the heavy leader. */
    Heavy = 'heavy',
    /** Specifies the hyphen leader. */
    Hyphen = 'hyphen',
    /** Specifies the middle dot leader. */
    MiddleDot = 'middleDot',
    /** Specifies the single leader. */
    Single = 'single'
}
/**
 * Represents a paragraph tab stop.
 *
 * @public
 */
export class Tab {
    private justificationValue: TabJustification = TabJustification.Left;
    private tabLeaderValue: TabLeader = TabLeader.NoLeader;
    private positionValue: number = 0;
    private deletePositionValue: number = 0;
    private deletePositionSet: boolean = false;
    private ownerCollection: TabCollection | undefined;

    /**
     * Initializes a new instance of the Tab class.
     *
     * @param {number} position - Specifies the position of the tab stop, in points.
     * @param {TabJustification} justification - Specifies the alignment of the tab stop.
     * @param {TabLeader} tabLeader - Specifies the leader character of the tab stop.
     * @private
     */
    constructor(position: number = 0, justification: TabJustification = TabJustification.Left, tabLeader: TabLeader = TabLeader.NoLeader) {
        this.positionValue = position;
        this.justificationValue = justification;
        this.tabLeaderValue = tabLeader;
    }

    /**
     * Gets or sets the tab justification.
     */
    get justification(): TabJustification {
        return this.justificationValue;
    }
    set justification(value: TabJustification) {
        this.justificationValue = value;
        this.onChange();
    }

    /**
     * Gets or sets the tab leader.
     */
    get tabLeader(): TabLeader {
        return this.tabLeaderValue;
    }
    set tabLeader(value: TabLeader) {
        this.tabLeaderValue = value;
        this.onChange();
    }

    /**
     * Gets or sets the tab position, in points.
     */
    get position(): number {
        return this.positionValue;
    }
    set position(value: number) {
        this.positionValue = value;
        this.onChange();
    }

    /**
     * Gets or sets the position, in twips, of the inherited tab that this tab clears.
     *
     * A tab that has no {@link Tab.position} and a delete position is written as a clear tab (`w:val="clear"`).
     */
    get deletePosition(): number {
        return this.deletePositionValue;
    }
    set deletePosition(value: number) {
        this.deletePositionValue = value;
        this.deletePositionSet = true;
        this.onChange();
    }

    /**
     * Whether this tab is a clear tab: it has no position and a delete position was set.
     *
     * @returns {boolean} `true` for a clear tab.
     * @private
     */
    isClearTab(): boolean {
        return this.positionValue === 0 && this.deletePositionSet;
    }

    /**
     * Creates a copy of this tab, without an owner collection.
     *
     * @returns {Tab} The cloned tab.
     */
    clone(): Tab {
        const copy: Tab = new Tab(this.positionValue, this.justificationValue, this.tabLeaderValue);
        copy.deletePositionValue = this.deletePositionValue;
        copy.deletePositionSet = this.deletePositionSet;
        return copy;
    }

    /**
     * @param {TabCollection | undefined} owner - The collection that holds the tab.
     * @returns {void}
     * @private
     */
    setOwner(owner: TabCollection | undefined): void {
        this.ownerCollection = owner;
    }

    private onChange(): void {
        if (this.ownerCollection !== undefined) {
            this.ownerCollection.onChange();
        }
    }
}
/**
 * Represents a collection of Tab objects in the paragraph.
 *
 * @public
 */
export class TabCollection {
    // Numeric index signature for TypeScript consumers (runtime via defineProperty).
    readonly [index: number]: Tab;
    private readonly owner: ParagraphFormat | undefined;
    private standalone: Tab[] = [];
    private cachedLength: number = 0;

    /**
     * @param {ParagraphFormat} owner - The owner paragraph format; `undefined` for a detached collection.
     * @private
     */
    constructor(owner?: ParagraphFormat) {
        this.owner = owner;
        this.syncIndexes();
    }

    /**
     * Gets the number of tabs in the collection.
     */
    get count(): number {
        return this.list().length;
    }

    /**
     * Adds a new tab at position 0.
     *
     * @returns {Tab} The newly added Tab object.
     */
    addTab(): Tab;
    /**
     * Adds a new tab at the specified position.
     *
     * @param {number} position - Specifies the position of the tab, in points.
     * @returns {Tab} The newly added Tab object.
     */
    addTab(position: number): Tab;
    /**
     * Adds a new tab with the specified position, justification and leader.
     *
     * @param {number} position - Specifies the position of the tab, in points.
     * @param {TabJustification} justification - Specifies the justification of the tab.
     * @param {TabLeader} leader - Specifies the leader of the tab.
     * @returns {Tab} The newly added Tab object.
     * @example
     * ```ts
     * paragraph.paragraphFormat.tabs.addTab(72, TabJustification.Right, TabLeader.Dot);
     * ```
     */
    addTab(position: number, justification: TabJustification, leader: TabLeader): Tab;
    addTab(position?: number, justification?: TabJustification, leader?: TabLeader): Tab {
        const tab: Tab = new Tab(
            position !== undefined ? position : 0,
            justification !== undefined ? justification : TabJustification.Left,
            leader !== undefined ? leader : TabLeader.NoLeader
        );
        this.attach(tab);
        return tab;
    }

    /**
     * Removes all the tabs of the collection.
     *
     * @returns {void}
     */
    clear(): void {
        this.writable().length = 0;
        this.onChange();
    }

    /**
     * Removes the tab at the specified index.
     *
     * @param {number} index - Specifies the zero-based index of the tab.
     * @returns {void}
     * @throws RangeError when the index is out of range.
     */
    removeAt(index: number): void {
        const tabs: Tab[] = this.list();
        if (index < 0 || index >= tabs.length) {
            throw new RangeError('TabCollection.removeAt: index out of range');
        }
        const removed: Tab = arrayItem(tabs, index);
        this.writable().splice(index, 1);
        removed.setOwner(undefined);
        this.onChange();
    }

    /**
     * Removes the tabs that are at the specified position.
     *
     * @param {number} position - Specifies the position of the tab, in points.
     * @returns {void}
     */
    removeByTabPosition(position: number): void {
        const tabs: Tab[] = this.writable();
        for (let i: number = 0; i < tabs.length;) {
            if (arrayItem(tabs, i).position === position) {
                arrayItem(tabs, i).setOwner(undefined);
                tabs.splice(i, 1);
            } else {
                i++;
            }
        }
        this.onChange();
    }

    /**
     * Creates a copy of the collection with a copy of every tab.
     *
     * @returns {TabCollection} The cloned collection.
     */
    clone(): TabCollection {
        const copy: TabCollection = new TabCollection();
        for (const tab of this.list()) {
            copy.attach(tab.clone());
        }
        return copy;
    }

    /**
     * Whether a tab exists at the specified position.
     *
     * @param {number} position - Specifies the position of the tab, in points.
     * @returns {boolean} `true` if a tab is at the position; otherwise, `false`.
     * @private
     */
    hasTabPosition(position: number): boolean {
        for (const tab of this.list()) {
            if (tab.position === position) {
                return true;
            }
        }
        return false;
    }

    /**
     * Sorts the tabs by position; a clear tab is sorted by its delete position.
     *
     * @returns {void}
     * @private
     */
    sortTabs(): void {
        const tabs: Tab[] = this.writable();
        const key: (tab: Tab) => number = (tab: Tab): number => tab.position !== 0 ? tab.position : tab.deletePosition;
        for (let i: number = 1; i < tabs.length; i++) {
            for (let j: number = 0; j < tabs.length - 1; j++) {
                const first: Tab = arrayItem(tabs, j);
                const second: Tab = arrayItem(tabs, j + 1);
                if (key(first) > key(second)) {
                    tabs.splice(j, 2, second, first);
                }
            }
        }
        this.onChange();
    }

    /**
     * Iterates the tabs of the collection.
     *
     * @returns {Iterator<Tab>} The iterator.
     */
    [Symbol.iterator](): Iterator<Tab> {
        return this.list().slice()[Symbol.iterator]();
    }

    /**
     * @returns {void}
     * @private
     */
    onChange(): void {
        if (this.owner !== undefined) {
            this.owner.notifyTabsChanged();
        }
        this.syncIndexes();
    }

    /**
     * Re-binds the tabs of the owner to this collection and refreshes the index properties.
     *
     * @returns {void}
     * @private
     */
    syncIndexes(): void {
        const tabs: Tab[] = this.list();
        for (const tab of tabs) {
            tab.setOwner(this);
        }
        const limit: number = Math.max(tabs.length, this.cachedLength);
        for (let i: number = 0; i < limit; i += 1) {
            const key: string = String(i);
            if (i < tabs.length) {
                Object.defineProperty(this, key, { value: arrayItem(tabs, i), writable: false, enumerable: true, configurable: true });
            } else {
                // eslint-disable-next-line security/detect-object-injection -- numeric index produced by this collection's own mirroring
                delete (this as unknown as Record<string, unknown>)[key];
            }
        }
        this.cachedLength = tabs.length;
    }

    private attach(tab: Tab): void {
        this.writable().push(tab);
        tab.setOwner(this);
        this.onChange();
    }

    private list(): Tab[] {
        if (this.owner === undefined) {
            return this.standalone;
        }
        const own: Tab[] | undefined = this.owner.readOwnTabs();
        return own !== undefined ? own : [];
    }

    private writable(): Tab[] {
        return this.owner === undefined ? this.standalone : this.owner.ownTabsForWrite();
    }
}
/**
 * Live single paragraph border edge.
 *
 * @private
 */
export class ParagraphBorderFace {
    private readonly owner: ParagraphFormat;
    private readonly edge: keyof ParagraphBorders;
    /**
     *  @private
     *
     * @param {ParagraphFormat} owner - The owner.
     * @param {ParagraphBorders} edge - The edge.
     */
    constructor(owner: ParagraphFormat, edge: keyof ParagraphBorders) {
        this.owner = owner;
        this.edge = edge;
    }
    private read(): ParagraphBorder | undefined {
        const bag: ParagraphBorders = this.owner.readBordersBag();
        return bag !== undefined ? bag[this.edge] : undefined;
    }
    private write(next: ParagraphBorder | undefined): void {
        const existing: ParagraphBorders = this.owner.readBordersBag();
        const bag: {
            top?: ParagraphBorder;
            left?: ParagraphBorder;
            bottom?: ParagraphBorder;
            right?: ParagraphBorder;
            between?: ParagraphBorder;
            bar?: ParagraphBorder;
        } = existing !== undefined ? { ...existing } : {};
        if (next === undefined) {
            delete bag[this.edge];
        }
        else {
            bag[this.edge] = next;
        }
        const empty: boolean =
            bag.top === undefined
            && bag.left === undefined
            && bag.bottom === undefined
            && bag.right === undefined
            && bag.between === undefined
            && bag.bar === undefined;
        this.owner.writeBordersBag(empty ? undefined : bag);
    }
    /**
     * Gets or sets the line style.
     */
    get borderType(): BorderStyle {
        const e: ParagraphBorder = this.read();
        return e !== undefined ? e.style : 'none';
    }
    set borderType(value: BorderStyle) {
        const cur: ParagraphBorder = this.read();
        this.write({
            ...cur,
            style: value,
            color: cur !== undefined ? cur.color : undefined,
            size: cur !== undefined ? cur.size : undefined,
            space: cur !== undefined ? cur.space : undefined
        });
    }
    /**
     * Gets or sets the color.
     */
    get color(): string | Color {
        const e: ParagraphBorder = this.read();
        return e !== undefined && e.color !== undefined ? e.color : 'auto';
    }
    set color(value: string | Color) {
        const cur: ParagraphBorder = this.read();
        this.write({
            ...cur,
            style: cur !== undefined ? cur.style : 'single',
            color: borderColorToWire(value),
            size: cur !== undefined ? cur.size : undefined,
            space: cur !== undefined ? cur.space : undefined
        });
    }
    /**
     * Gets or sets the thickness in points (public); stored as eighths of a point.
     */
    get lineWidth(): number {
        const e: ParagraphBorder = this.read();
        return e !== undefined && e.size !== undefined ? e.size / 8 : 0;
    }
    set lineWidth(value: number) {
        const cur: ParagraphBorder = this.read();
        this.write({
            ...cur,
            style: cur !== undefined ? cur.style : 'single',
            color: cur !== undefined ? cur.color : undefined,
            size: Math.round(value * 8),
            space: cur !== undefined ? cur.space : undefined
        });
    }
    /**
     * Gets or sets the space from text in points.
     */
    get space(): number {
        const e: ParagraphBorder = this.read();
        return e !== undefined && e.space !== undefined ? e.space : 0;
    }
    set space(value: number) {
        const cur: ParagraphBorder = this.read();
        this.write({
            ...cur,
            style: cur !== undefined ? cur.style : 'single',
            color: cur !== undefined ? cur.color : undefined,
            size: cur !== undefined ? cur.size : undefined,
            space: value
        });
    }
}
/**
 * Live paragraph borders with per-edge access. Whole-bag assign/clear via
 * {@link ParagraphFormat.setBorders}.
 *
 * @private
 */
export class ParagraphBordersFace {
    private readonly owner: ParagraphFormat;
    private topFace: ParagraphBorderFace | undefined;
    private leftFace: ParagraphBorderFace | undefined;
    private bottomFace: ParagraphBorderFace | undefined;
    private rightFace: ParagraphBorderFace | undefined;
    private betweenFace: ParagraphBorderFace | undefined;
    private barFace: ParagraphBorderFace | undefined;
    /**
     *  @private
     *
     * @param {ParagraphFormat} owner - The owner.
     */
    constructor(owner: ParagraphFormat) {
        this.owner = owner;
    }
    /**
     * Gets the top paragraph border.
     */
    get top(): ParagraphBorderFace {
        if (this.topFace === undefined) {
            this.topFace = new ParagraphBorderFace(this.owner, 'top');
        }
        return this.topFace;
    }
    /**
     * Gets the left paragraph border.
     */
    get left(): ParagraphBorderFace {
        if (this.leftFace === undefined) {
            this.leftFace = new ParagraphBorderFace(this.owner, 'left');
        }
        return this.leftFace;
    }
    /**
     * Gets the bottom paragraph border.
     */
    get bottom(): ParagraphBorderFace {
        if (this.bottomFace === undefined) {
            this.bottomFace = new ParagraphBorderFace(this.owner, 'bottom');
        }
        return this.bottomFace;
    }
    /**
     * Gets the right paragraph border.
     */
    get right(): ParagraphBorderFace {
        if (this.rightFace === undefined) {
            this.rightFace = new ParagraphBorderFace(this.owner, 'right');
        }
        return this.rightFace;
    }
    /**
     * Gets the border drawn between consecutive paragraphs that have identical border settings.
     */
    get between(): ParagraphBorderFace {
        if (this.betweenFace === undefined) {
            this.betweenFace = new ParagraphBorderFace(this.owner, 'between');
        }
        return this.betweenFace;
    }
    /**
     * Gets the bar border drawn on the outside edge of the paragraph.
     */
    get bar(): ParagraphBorderFace {
        if (this.barFace === undefined) {
            this.barFace = new ParagraphBorderFace(this.owner, 'bar');
        }
        return this.barFace;
    }
    /**
     * Sets the line style of all outer edges.
     *
     * @param {BorderStyle} value - Specifies the specifies the value.
     * @returns {void} Nothing.
     */
    set borderType(value: BorderStyle) {
        this.top.borderType = value;
        this.left.borderType = value;
        this.bottom.borderType = value;
        this.right.borderType = value;
    }
    /**
     * Sets the color of all outer edges as a hexadecimal RGB string, 'auto', or a {@link Color} value.
     *
     * @param {string | Color} value - Specifies the specifies the value.
     * @returns {void} Nothing.
     */
    set color(value: string | Color) {
        this.top.color = value;
        this.left.color = value;
        this.bottom.color = value;
        this.right.color = value;
    }
    /**
     * Sets the line width of all outer edges, in points.
     *
     * @param {number} value - Specifies the specifies the value.
     * @returns {void} Nothing.
     */
    set lineWidth(value: number) {
        this.top.lineWidth = value;
        this.left.lineWidth = value;
        this.bottom.lineWidth = value;
        this.right.lineWidth = value;
    }
    /**
     * Sets the distance between the text and all outer edges, in points.
     *
     * @param {number} value - Specifies the specifies the value.
     * @returns {void} Nothing.
     */
    set space(value: number) {
        this.top.space = value;
        this.left.space = value;
        this.bottom.space = value;
        this.right.space = value;
    }
}

/**
 * Normalize border color input to wire hex / `'auto'`.
 *
 * @param {string | Color} value - The value.
 * @returns {string} The result.
 * @private
 */
function borderColorToWire(value: string | Color): string {
    if (typeof value === 'number') {
        const hex: string = colorToHexWire(value);
        return hex.length > 0 ? hex : 'auto';
    }
    return value;
}

/**
 * Normalize shading fill/pattern-color input to wire hex / `'auto'`.
 * {@link Color} enum values become OOXML hex; {@link Color.Transparent}
 * maps to `'auto'`. Plain strings pass through for load-path compatibility.
 *
 * @param {string | Color} value - The value.
 * @returns {string} The result.
 * @private
 */
function shadingColorToWire(value: string | Color): string {
    if (typeof value === 'number') {
        const hex: string = colorToHexWire(value);
        return hex.length > 0 ? hex : 'auto';
    }
    return value;
}
/**
 * Paragraph border line style (`ST_Border` subset on `CT_Border/@w:val`).
 *
 * Authoring accepts string literals such as `'single'`; invalid tokens such as
 * `'abc'` fail at compile time. Wire tokens match the page-setup `BorderStyle`
 * enum; runtime known-set is derived from that enum (see `BORDER_STYLES`).
 *
 * @public
 */
export type BorderStyle =
    | 'nil'
    | 'none'
    | 'single'
    | 'thick'
    | 'double'
    | 'dotted'
    | 'dashed'
    | 'dotDash'
    | 'dotDotDash'
    | 'triple'
    | 'thinThickSmallGap'
    | 'thickThinSmallGap'
    | 'thinThickThinSmallGap'
    | 'thinThickMediumGap'
    | 'thickThinMediumGap'
    | 'thinThickThinMediumGap'
    | 'thinThickLargeGap'
    | 'thickThinLargeGap'
    | 'thinThickThinLargeGap'
    | 'wave'
    | 'doubleWave'
    | 'dashSmallGap'
    | 'dashDotStroked'
    | 'threeDEmboss'
    | 'threeDEngrave'
    | 'outset'
    | 'inset';
/**
 * A single paragraph border edge.
 *
 * @public
 */
export interface ParagraphBorder {
    /**
     * Gets the line style of the paragraph border.
     */
    readonly style: BorderStyle;
    /**
     * Gets the color of the paragraph border.
     */
    readonly color?: string;
    /**
     * Gets the width of the paragraph border line, in points.
     */
    readonly size?: number;
    /**
     * Gets the space between the paragraph border and the text, in points.
     */
    readonly space?: number;
    /**
     * Gets whether the paragraph border casts a shadow.
     */
    readonly shadow?: boolean;
    /**
     * Gets whether the paragraph border is drawn as a frame.
     */
    readonly frame?: boolean;
}
/**
 * Paragraph borders (`w:pBdr`). §17.3.1.24
 *
 * @public
 */
export interface ParagraphBorders {
    readonly top?: ParagraphBorder;
    readonly left?: ParagraphBorder;
    readonly bottom?: ParagraphBorder;
    readonly right?: ParagraphBorder;
    readonly between?: ParagraphBorder;
    readonly bar?: ParagraphBorder;
}
/**
 * Shading pattern.
 *
 * @public
 */
export type ShadingPattern = 'clear' | 'solid' | 'horzStripe' | 'vertStripe' | 'reverseDiagStripe' | 'diagStripe' | 'horzCross' | 'diagCross' | 'thinHorzStripe' | 'thinVertStripe' | 'thinReverseDiagStripe' | 'thinDiagStripe' | 'thinHorzCross' | 'thinDiagCross' | 'pct5' | 'pct10' | 'pct12' | 'pct15' | 'pct20' | 'pct25' | 'pct30' | 'pct35' | 'pct37' | 'pct40' | 'pct45' | 'pct50' | 'pct55' | 'pct60' | 'pct62' | 'pct65' | 'pct70' | 'pct75' | 'pct80' | 'pct85' | 'pct87' | 'pct90' | 'pct95';
/**
 * Paragraph text direction. / wml.xsd 798–813.
 * Twelve schema tokens; unknown loaded values round-trip via the format raw slot.
 *
 * @private
 */
export type ParagraphTextDirection =
    | 'lr'
    | 'rl'
    | 'tb'
    | 'tbV'
    | 'rlV'
    | 'lrV'
    | 'btLr'
    | 'lrTb'
    | 'lrTbV'
    | 'tbLrV'
    | 'tbRl'
    | 'tbRlV';

/**
 * Paragraph indentation bag.
 * Used by styles modeled payload codecs — not a `Paragraph` property surface.
 * Body authoring uses flat {@link ParagraphFormat} indent properties.
 * `left` may be negative (e.g. outdented list text).
 *
 * @public
 */
export interface ParagraphIndentation {
    /**
     * Gets the left indent, in points. The value can be negative for outdented text.
     */
    readonly left?: number;
    /**
     * Gets the right indent, in points.
     */
    readonly right?: number;
    /**
     * Gets the first line.
     */
    readonly firstLine?: number;
    /**
     * Gets the hanging indent, in points.
     */
    readonly hanging?: number;
}
/**
 * Paragraph spacing bag.
 * Used by styles modeled payload codecs — not a `Paragraph` property surface.
 * Body authoring uses flat {@link ParagraphFormat} spacing properties.
 *
 * @public
 */
export interface ParagraphSpacing {
    /**
     * Gets the spacing before the paragraph, in points.
     */
    readonly before?: number;
    /**
     * Gets the spacing after the paragraph, in points.
     */
    readonly after?: number;
    /**
     * Gets the line spacing value. Its meaning depends on the line spacing rule.
     */
    readonly line?: number;
    /**
     * Gets the line spacing.
     */
    readonly lineSpacing?: number;
    /**
     * Gets the line rule.
     */
    readonly lineRule?: LineSpacingRule;
    /**
     * Gets a value indicating whether the before autospacing option is enabled.
     */
    readonly beforeAutospacing?: boolean;
    /**
     * Gets a value indicating whether the after autospacing option is enabled.
     */
    readonly afterAutospacing?: boolean;
}
/**
 * Paragraph shading bag.
 * Used where a value-bag is required — not a `Paragraph` property surface.
 * Body authoring uses flat {@link ParagraphFormat} `backColor` / `foreColor` /
 * `shadingPattern`.
 *
 * @public
 */
export interface ParagraphShading {
    /**
     * Gets the background fill color of the shading.
     */
    readonly fill?: string;
    /**
     * Gets the foreground color of the shading pattern.
     */
    readonly color?: string;
    /**
     * Gets the shading pattern applied to the paragraph.
     */
    readonly pattern?: ShadingPattern;
}

/**
 * Specifies how the text of a paragraph is aligned vertically relative to the line.
 *
 * @private
 */
export type BaselineAlignment = 'auto' | 'top' | 'center' | 'baseline' | 'bottom';

/**
 * Host that owns a {@link ParagraphFormat} and receives mutation
 * notifications. Implemented by {@link Paragraph} — the host performs the
 * owner (detachment) check and invalidation.
 *
 * @private
 */
export interface ParagraphFormatHost {
    notifyParagraphFormatMutation(): void;
    /**
     * Optional effective resolver (Paragraph host). Style-hosted PF must omit this
     * so public getters stay direct/authored-only for style-chain walks.
     *
     * @private
     */
    resolveEffectiveParagraphValue?(key: string): unknown;
}

/**
 * Internal indents record (`w:ind`) — round-trip slots for spellings not
 * surfaced on the public flat properties. Authored values live in the flat
 * `*Indent` properties; `start`/`end`/`*Chars` twins are preserved verbatim
 * here when loaded and re-emitted on no-op saves.
 *
 * @private
 */
export interface ParagraphIndentsRecord {
    left?: number;
    right?: number;
    firstLine?: number;
    hanging?: number;
    start?: number;
    end?: number;
    leftChars?: number;
    rightChars?: number;
    firstLineChars?: number;
    hangingChars?: number;
}

/**
 * Internal spacing record (`w:spacing`) — authored values in the flat
 * properties plus `@w:beforeLines`/`@w:afterLines` round-trip slots.
 *
 * @private
 */
export interface ParagraphSpacingRecord {
    before?: number;
    after?: number;
    line?: number;
    lineRule?: LineSpacingRule;
    beforeAutospacing?: boolean;
    afterAutospacing?: boolean;
    beforeLines?: number;
    afterLines?: number;
}

/**
 * Height rule of a paragraph frame (`w:framePr/@w:hRule`).
 *
 * @private
 */
export enum FrameHeightRule {
    Auto = 'auto',
    AtLeast = 'atLeast',
    Exact = 'exact'
}

/**
 * Text wrapping around a paragraph frame (`w:framePr/@w:wrap`).
 *
 * @private
 */
export enum FrameWrapMode {
    Auto = 'auto',
    NotBeside = 'notBeside',
    Around = 'around',
    Tight = 'tight',
    Through = 'through',
    None = 'none'
}

/**
 * Horizontal anchor of a paragraph frame (`w:framePr/@w:hAnchor`).
 *
 * @private
 */
export enum FrameHorizontalAnchor {
    Margin = 'margin',
    Page = 'page',
    Text = 'text'
}

/**
 * Vertical anchor of a paragraph frame (`w:framePr/@w:vAnchor`).
 *
 * @private
 */
export enum FrameVerticalAnchor {
    Margin = 'margin',
    Page = 'page',
    Text = 'text'
}

/**
 * Relative horizontal alignment of a paragraph frame (`w:framePr/@w:xAlign`).
 *
 * @private
 */
export enum FrameXAlignment {
    Left = 'left',
    Center = 'center',
    Right = 'right',
    Inside = 'inside',
    Outside = 'outside'
}

/**
 * Relative vertical alignment of a paragraph frame (`w:framePr/@w:yAlign`).
 *
 * @private
 */
export enum FrameYAlignment {
    Inline = 'inline',
    Top = 'top',
    Center = 'center',
    Bottom = 'bottom',
    Inside = 'inside',
    Outside = 'outside'
}

/**
 * Drop cap type of a paragraph (`w:framePr/@w:dropCap`).
 *
 * @private
 */
export enum DropCapType {
    None = 'none',
    Drop = 'drop',
    Margin = 'margin'
}

/**
 * Paragraph frame (`w:framePr`). Lengths are in points; `undefined` members are not written.
 * Attributes this model does not know are kept in `unmodeled` so they round-trip.
 *
 * @private
 */
export interface ParagraphFrame {
    width?: number;
    height?: number;
    heightRule?: FrameHeightRule;
    horizontalDistanceFromText?: number;
    verticalDistanceFromText?: number;
    wrap?: FrameWrapMode;
    horizontalAnchor?: FrameHorizontalAnchor;
    verticalAnchor?: FrameVerticalAnchor;
    x?: number;
    xAlignment?: FrameXAlignment;
    y?: number;
    yAlignment?: FrameYAlignment;
    lockAnchor?: boolean;
    dropCap?: DropCapType;
    dropCapLines?: number;
    unmodeled?: OpenXmlAttribute[];
}

/**
 * Property keys of {@link ParagraphFormat}, the counterpart of the `WParagraphFormat.*Key` constants. Pass one to
 * {@link ParagraphFormat.hasKey} (set on this format) or {@link ParagraphFormat.hasValueWithParent} (set or inherited).
 *
 * @public
 */
export enum ParagraphFormatKey {
    AfterSpacing = 'afterSpacing',
    BarBorder = 'barBorder',
    BeforeSpacing = 'beforeSpacing',
    BetweenBorder = 'betweenBorder',
    Bidi = 'bidi',
    Frame = 'frame',
    BottomBorder = 'bottomBorder',
    ContextualSpacing = 'contextualSpacing',
    FirstLineIndent = 'firstLineIndent',
    HrAlignment = 'horizontalAlignment',
    KeepFollow = 'keepFollow',
    Keep = 'keepLines',
    LeftBorder = 'leftBorder',
    LeftIndent = 'leftIndent',
    LineSpacing = 'lineSpacing',
    OutlineLevel = 'outlineLevel',
    RightBorder = 'rightBorder',
    RightIndent = 'rightIndent',
    SpacingAfterAuto = 'afterAutospacing',
    SpacingBeforeAuto = 'beforeAutospacing',
    Tabs = 'tabs',
    TopBorder = 'topBorder',
    WidowControl = 'widowControl'
}

/**
 * Formatting snapshot for hydrate/serialize (ParagraphFormat module).
 * Wire-unit storage (twips numbers) for exact round-trips; the public
 * accessors convert to points.
 *
 * @private
 */
export interface ParagraphFormatSnapshot {
    pPrExtra: OpenXmlElement[];
    /** Raw `w:jc/@w:val` (unknown values preserved verbatim). */
    jcRaw: string | undefined;
    keepNextValue: boolean | undefined;
    keepLinesValue: boolean | undefined;
    pageBreakBeforeValue: boolean | undefined;
    /** API-only (no ECMA `w:pPr` child); store/hydrate/snapshot only. */
    pageBreakAfterValue: boolean | undefined;
    widowControlValue: boolean | undefined;
    bidiValue: boolean | undefined;
    outlineLevelValue: number | undefined;
    indentsValue: ParagraphIndentsRecord | undefined;
    spacingValue: ParagraphSpacingRecord | undefined;
    tabsValue: Tab[] | undefined;
    bordersValue: ParagraphBorders | undefined;
    shadingValue: ParagraphShading | undefined;
    frameValue: ParagraphFrame | undefined;
    suppressAutoHyphensValue: boolean | undefined;
    suppressLineNumbersValue: boolean | undefined;
    contextualSpacingValue: boolean | undefined;
    mirrorIndentsValue: boolean | undefined;
    adjustRightIndentValue: boolean | undefined;
    textDirectionValue: ParagraphTextDirection | undefined;
    /** Raw `w:textDirection/@w:val` for out-of-union tokens (round-trip only). */
    textDirectionRaw: string | undefined;
    baselineAlignmentValue: BaselineAlignment | undefined;
    /** Raw `w:textAlignment/@w:val` for out-of-union tokens. */
    baselineAlignmentRaw: string | undefined;
    snapToGridValue: boolean | undefined;
    wordWrapValue: boolean | undefined;
    overflowPunctuationValue: boolean | undefined;
    autoSpaceDEValue: boolean | undefined;
    autoSpaceDNValue: boolean | undefined;
    /**
     * Round-trip only — `w:kinsoku`.
     *
     * @private
     */
    kinsokuValue: boolean | undefined;
    /**
     * Round-trip only — `w:topLinePunct`.
     *
     * @private
     */
    topLinePunctuationValue: boolean | undefined;
}

/**
 * Batch-assign delta for {@link ParagraphFormat.assign}. One optional key
 * per public property (points / booleans / string unions — no `Length`
 * brand, ADR D1).
 *
 *  Internal assign delta. Not part of the public API.
 *
 * @private
 */
export interface ParagraphFormatDelta {
    horizontalAlignment?: ParagraphAlignment;
    keepFollow?: boolean;
    keepLines?: boolean;
    pageBreakBefore?: boolean;
    /** API-only; not serialized to OOXML. */
    pageBreakAfter?: boolean;
    widowControl?: boolean;
    bidi?: boolean;
    outlineLevel?: number;
    leftIndent?: number;
    rightIndent?: number;
    firstLineIndent?: number;
    beforeSpacing?: number;
    afterSpacing?: number;
    beforeAutospacing?: boolean;
    afterAutospacing?: boolean;
    beforeLines?: number;
    afterLines?: number;
    lineSpacing?: number;
    lineSpacingRule?: LineSpacingRule;
    lineSpacingCount?: number;
    tabs?: Tab[];
    borders?: ParagraphBorders;
    /** Hex `RRGGBB` / `'auto'`, or a {@link Color} enum value. */
    backColor?: string | Color;
    /** Hex `RRGGBB` / `'auto'`, or a {@link Color} enum value. */
    foreColor?: string | Color;
    shadingPattern?: ShadingPattern;
    suppressAutoHyphens?: boolean;
    suppressLineNumbers?: boolean;
    contextualSpacing?: boolean;
    mirrorIndents?: boolean;
    adjustRightIndent?: boolean;
    textDirection?: ParagraphTextDirection;
    baselineAlignment?: BaselineAlignment;
    snapToGrid?: boolean;
    wordWrap?: boolean;
    overflowPunctuation?: boolean;
    autoSpaceDE?: boolean;
    autoSpaceDN?: boolean;
}

/**
 * Legal `ST_TextDirection` tokens (12, wml.xsd 798–813).
 *
 * @private
 */
const TEXT_DIRECTIONS: Set<string> = new Set<string>([
    'lr',
    'rl',
    'tb',
    'tbV',
    'rlV',
    'lrV',
    'btLr',
    'lrTb',
    'lrTbV',
    'tbLrV',
    'tbRl',
    'tbRlV'
]);

/**
 * Legal `ST_TextAlignment` tokens (wml.xsd 817–825).
 *
 * @private
 */
const BASELINE_ALIGNMENTS: Set<string> = new Set<string>([
    'auto',
    'top',
    'center',
    'baseline',
    'bottom'
]);

/**
 * Shading patterns accepted for authored writes (§17.18.78 subset).
 *
 * @private
 */
const SHADING_PATTERNS: Set<string> = new Set<string>([
    'clear', 'solid', 'horzStripe', 'vertStripe', 'reverseDiagStripe', 'diagStripe',
    'horzCross', 'diagCross', 'thinHorzStripe', 'thinVertStripe', 'thinReverseDiagStripe',
    'thinDiagStripe', 'thinHorzCross', 'thinDiagCross', 'pct5', 'pct10', 'pct12', 'pct15',
    'pct20', 'pct25', 'pct30', 'pct35', 'pct37', 'pct40', 'pct45', 'pct50', 'pct55',
    'pct60', 'pct62', 'pct65', 'pct70', 'pct75', 'pct80', 'pct85', 'pct87', 'pct90', 'pct95'
]);

/**
 * Known `ST_Border` wire tokens for paragraph borders — derived from the
 * page-setup `BorderStyle` enum so the set stays single-sourced.
 *
 * @private
 */
const BORDER_STYLES: ReadonlySet<string> = new Set<string>(
    objectValues(BorderStyleEnum as unknown as { [key: string]: string })
);

/**
 * Empty snapshot factory.
 *
 * @returns {ParagraphFormatSnapshot} The result.
 * @private
 */
export function emptyParagraphFormatSnapshot(): ParagraphFormatSnapshot {
    return {
        pPrExtra: [],
        jcRaw: undefined,
        keepNextValue: undefined,
        keepLinesValue: undefined,
        pageBreakBeforeValue: undefined,
        pageBreakAfterValue: undefined,
        widowControlValue: undefined,
        bidiValue: undefined,
        outlineLevelValue: undefined,
        indentsValue: undefined,
        spacingValue: undefined,
        tabsValue: undefined,
        bordersValue: undefined,
        shadingValue: undefined,
        frameValue: undefined,
        suppressAutoHyphensValue: undefined,
        suppressLineNumbersValue: undefined,
        contextualSpacingValue: undefined,
        mirrorIndentsValue: undefined,
        adjustRightIndentValue: undefined,
        textDirectionValue: undefined,
        textDirectionRaw: undefined,
        baselineAlignmentValue: undefined,
        baselineAlignmentRaw: undefined,
        snapToGridValue: undefined,
        wordWrapValue: undefined,
        overflowPunctuationValue: undefined,
        autoSpaceDEValue: undefined,
        autoSpaceDNValue: undefined,
        kinsokuValue: undefined,
        topLinePunctuationValue: undefined
    };
}

// ---------------------------------------------------------------------------
// Validation helpers (ADR D9 taxonomy: RangeError for numeric ranges,
// DocxError('content/…') for tokens; unknown loaded values never throw).
// ---------------------------------------------------------------------------
function validateSignedExtentPoints(name: string, value: number): void {
    if (value < -1584 || value > 1584) {
        throw new RangeError(name + ' must be in [-1584, 1584] points, got ' + String(value));
    }
}
function validateNonNegativeExtentPoints(name: string, value: number): void {
    if (value < 0 || value > 1584) {
        throw new RangeError(name + ' must be in [0, 1584] points, got ' + String(value));
    }
}
function validateLineSpacingPoints(value: number): void {
    if (value < 0.7 || value > 1584) {
        throw new RangeError('lineSpacing must be in [0.7, 1584] points, got ' + String(value));
    }
}
function validateOutlineLevel(value: number): void {
    if (!isFinite(value) || Math.floor(value) !== value || value < 0 || value > 9) {
        throw new RangeError('outlineLevel must be an integer 0–9, got ' + String(value));
    }
}
function validateHexColor(name: string, value: string): void {
    if (!/^[0-9A-Fa-f]{6}$/.test(value) && value !== 'auto') {
        throw new DocxError('content/invalid-shading-pattern',
                            name + ' must be a six-digit hex color (RRGGBB) or "auto", got "' + value + '"');
    }
}

/**
 *  Ensure the internal indents record exists (does not notify).
 *
 * @param {ParagraphIndentsRecord | undefined} record - Specifies the record.
 * @returns {ParagraphIndentsRecord} Returns the result.
 */
function ensureIndents(record: ParagraphIndentsRecord | undefined): ParagraphIndentsRecord {
    return record === undefined ? {} : record;
}
function indentsRecordIsEmpty(record: ParagraphIndentsRecord): boolean {
    return record.left === undefined
        && record.right === undefined
        && record.firstLine === undefined
        && record.hanging === undefined
        && record.start === undefined
        && record.end === undefined
        && record.leftChars === undefined
        && record.rightChars === undefined
        && record.firstLineChars === undefined
        && record.hangingChars === undefined;
}
/**
 *  Ensure the internal spacing record exists (does not notify).
 *
 * @param {ParagraphSpacingRecord | undefined} record - Specifies the record.
 * @returns {ParagraphSpacingRecord} Returns the result.
 */
function ensureSpacing(record: ParagraphSpacingRecord | undefined): ParagraphSpacingRecord {
    return record === undefined ? {} : record;
}
function spacingRecordIsEmpty(record: ParagraphSpacingRecord): boolean {
    return record.before === undefined
        && record.after === undefined
        && record.line === undefined
        && record.lineRule === undefined
        && record.beforeAutospacing === undefined
        && record.afterAutospacing === undefined
        && record.beforeLines === undefined
        && record.afterLines === undefined;
}

const PARAGRAPH_FORMAT_DEFAULTS: { horizontalAlignment: 'start' | 'center' | 'end' | 'justify'; keepFollow: boolean; keepLines: boolean; pageBreakBefore: boolean; pageBreakAfter: boolean; widowControl: boolean; bidi: boolean; outlineLevel: number; leftIndent: number; rightIndent: number; firstLineIndent: number; beforeSpacing: number; afterSpacing: number; beforeAutospacing: boolean; afterAutospacing: boolean; beforeLines: number; afterLines: number; lineSpacing: number; lineSpacingRule: LineSpacingRule; lineSpacingCount: number; backColor: string; foreColor: string; suppressAutoHyphens: boolean; suppressLineNumbers: boolean; contextualSpacing: boolean; mirrorIndents: boolean; adjustRightIndent: boolean; baselineAlignment: BaselineAlignment; snapToGrid: boolean; wordWrap: boolean; overflowPunctuation: boolean; autoSpaceDE: boolean; autoSpaceDN: boolean; } = {
    horizontalAlignment: 'start' as ParagraphAlignment,
    keepFollow: false,
    keepLines: false,
    pageBreakBefore: false,
    pageBreakAfter: false,
    widowControl: true,
    bidi: false,
    outlineLevel: 9,
    leftIndent: 0,
    rightIndent: 0,
    firstLineIndent: 0,
    beforeSpacing: 0,
    afterSpacing: 0,
    beforeAutospacing: false,
    afterAutospacing: false,
    beforeLines: 0,
    afterLines: 0,
    lineSpacing: 12,
    lineSpacingRule: 'auto' as LineSpacingRule,
    lineSpacingCount: 1,
    backColor: '',
    foreColor: '',
    suppressAutoHyphens: false,
    suppressLineNumbers: false,
    contextualSpacing: false,
    mirrorIndents: false,
    adjustRightIndent: false,
    baselineAlignment: 'auto' as BaselineAlignment,
    snapToGrid: true,
    wordWrap: true,
    overflowPunctuation: true,
    autoSpaceDE: false,
    autoSpaceDN: false
};

/**
 * Represents the formatting of a paragraph, such as alignment, indentation, and spacing.
 *
 * @example
 * ```ts
 * paragraph.paragraphFormat.beforeSpacing = 18;
 * paragraph.paragraphFormat.lineSpacing = 10;
 * paragraph.paragraphFormat.firstLineIndent = 10;   // negative = hanging
 * paragraph.paragraphFormat.backColor = 'D3D3D3';
 * paragraph.paragraphFormat.horizontalAlignment = 'end';
 * ```
 * @public
 */
export class ParagraphFormat extends FormatBase {
    private readonly host: ParagraphFormatHost;

    private pPrExtra: OpenXmlElement[] = [];

    private jcRaw: string | undefined;
    private keepNextValue: boolean | undefined;
    private keepLinesValue: boolean | undefined;
    private pageBreakBeforeValue: boolean | undefined;
    private pageBreakAfterValue: boolean | undefined;
    private widowControlValue: boolean | undefined;
    private tabsCollection: TabCollection | undefined;
    private bordersFace: ParagraphBordersFace | undefined;
    private bidiValue: boolean | undefined;
    private outlineLevelValue: number | undefined;
    private indentsValue: ParagraphIndentsRecord | undefined;
    private spacingValue: ParagraphSpacingRecord | undefined;
    private tabsValue: Tab[] | undefined;
    private bordersValue: ParagraphBorders | undefined;
    private shadingValue: ParagraphShading | undefined;
    private frameValue: ParagraphFrame | undefined;
    private suppressAutoHyphensValue: boolean | undefined;
    private suppressLineNumbersValue: boolean | undefined;
    private contextualSpacingValue: boolean | undefined;
    private mirrorIndentsValue: boolean | undefined;
    private adjustRightIndentValue: boolean | undefined;
    private textDirectionValue: ParagraphTextDirection | undefined;
    private textDirectionRaw: string | undefined;
    private baselineAlignmentValue: BaselineAlignment | undefined;
    private baselineAlignmentRaw: string | undefined;
    private snapToGridValue: boolean | undefined;
    private wordWrapValue: boolean | undefined;
    private overflowPunctuationValue: boolean | undefined;
    private autoSpaceDEValue: boolean | undefined;
    private autoSpaceDNValue: boolean | undefined;
    private kinsokuValue: boolean | undefined;
    private topLinePunctuationValue: boolean | undefined;

    /**
     * @param {ParagraphFormatHost} host - The host.
     * @private
     */
    constructor(host: ParagraphFormatHost) {
        super();
        this.host = host;
    }

    private mutate(): void {
        this.host.notifyParagraphFormatMutation();
    }


    private effective<T>(key: string): T | undefined {
        const resolve: (key: string) => unknown = this.host.resolveEffectiveParagraphValue;
        const value: any = resolve !== undefined ? resolve.call(this.host, key) : undefined;
        return value !== undefined ? value as T : undefined;
    }

    private effectiveOrDefault<T>(key: string, defaultValue: T): T {
        const value: T = this.effective<T>(key);
        return value !== undefined ? value : defaultValue;
    }

    // ---- Group A: alignment (§2) ----

    /**
     * Gets or sets the horizontal alignment of the paragraph.
     *
     * If undefined, the alignment is inherited from the style.
     *
     * @public
     */
    get horizontalAlignment(): ParagraphAlignment | undefined {
        if (this.jcRaw !== undefined) {
            const value: ParagraphAlignment = alignmentFromJc(this.jcRaw);
            if (value !== undefined) {
                return value;
            }
        }
        return this.effective<ParagraphAlignment>('horizontalAlignment');
    }
    set horizontalAlignment(value: ParagraphAlignment | undefined) {
        if (value === undefined) {
            this.jcRaw = undefined;
            this.mutate();
            return;
        }
        const current: ParagraphAlignment = this.jcRaw === undefined ? undefined : alignmentFromJc(this.jcRaw);
        if (current === value) {
            return;
        }
        this.jcRaw = jcForNewAlignment(value);
        this.mutate();
    }

    // ---- Group A: keeps and breaks (§9) ----

    /**
     * Gets or sets the keep paragraph with the next.
     */
    get keepFollow(): boolean | undefined {
        if (this.keepNextValue !== undefined) {
            return this.keepNextValue;
        }
        return this.effective<boolean>('keepFollow');
    }
    set keepFollow(value: boolean | undefined) {
        this.keepNextValue = value;
        this.mutate();
    }

    /**
     * Gets or sets the keep all lines of the paragraph on one page.
     */
    get keepLines(): boolean | undefined {
        if (this.keepLinesValue !== undefined) {
            return this.keepLinesValue;
        }
        return this.effective<boolean>('keepLines');
    }
    set keepLines(value: boolean | undefined) {
        this.keepLinesValue = value;
        this.mutate();
    }

    /**
     * Gets or sets the force this paragraph onto a new page.
     */
    get pageBreakBefore(): boolean | undefined {
        if (this.pageBreakBeforeValue !== undefined) {
            return this.pageBreakBeforeValue;
        }
        return this.effective<boolean>('pageBreakBefore');
    }
    set pageBreakBefore(value: boolean | undefined) {
        this.pageBreakBeforeValue = value;
        this.mutate();
    }

    /**
     * Gets or sets a value indicating whether a page break is inserted after the paragraph.
     */
    get pageBreakAfter(): boolean | undefined {
        if (this.pageBreakAfterValue !== undefined) {
            return this.pageBreakAfterValue;
        }
        return this.effective<boolean>('pageBreakAfter');
    }
    set pageBreakAfter(value: boolean | undefined) {
        this.pageBreakAfterValue = value;
        this.mutate();
    }

    /**
     * Gets or sets the widow/orphan line control.
     */
    get widowControl(): boolean | undefined {
        if (this.widowControlValue !== undefined) {
            return this.widowControlValue;
        }
        return this.effective<boolean>('widowControl');
    }
    set widowControl(value: boolean | undefined) {
        this.widowControlValue = value;
        this.mutate();
    }

    /**
     * Gets or sets the right-to-left base flow.
     */
    get bidi(): boolean | undefined {
        if (this.bidiValue !== undefined) {
            return this.bidiValue;
        }
        return this.effective<boolean>('bidi');
    }
    set bidi(value: boolean | undefined) {
        this.bidiValue = value;
        this.mutate();
    }

    /**
     * Gets or sets the outline/navigation level: 0–8 = Heading 1–9, 9 = body text.
     */
    get outlineLevel(): number | undefined {
        if (this.outlineLevelValue !== undefined) {
            return this.outlineLevelValue;
        }
        return this.effective<number>('outlineLevel');
    }
    set outlineLevel(value: number | undefined) {
        if (value === undefined) {
            this.outlineLevelValue = undefined;
            this.mutate();
            return;
        }
        validateOutlineLevel(value);
        this.outlineLevelValue = value;
        this.mutate();
    }

    // ---- Group A: indents (§7; ADR D1/D2/D3) ----

    /**
     * Gets or sets the left indent of the paragraph, in points.
     *
     * Negative values move the paragraph into the margin. The value ranges from -1584 to 1584.
     */
    get leftIndent(): number | undefined {
        if (this.indentsValue !== undefined) {
            if (this.indentsValue.left !== undefined) {
                return twipsToPoint(this.indentsValue.left);
            }
            if (this.indentsValue.start !== undefined) {
                return twipsToPoint(this.indentsValue.start);
            }
        }
        return this.effective<number>('leftIndent');
    }
    set leftIndent(value: number | undefined) {
        const indents: ParagraphIndentsRecord = ensureIndents(this.indentsValue);
        if (value === undefined) {
            indents.left = undefined;
            this.indentsValue = indentsRecordIsEmpty(indents) ? undefined : indents;
            this.mutate();
            return;
        }
        validateSignedExtentPoints('leftIndent', value);
        indents.left = Math.round(value * 20);
        // Authored write supersedes loaded twins (ADR D11).
        indents.start = undefined;
        indents.leftChars = undefined;
        this.indentsValue = indentsRecordIsEmpty(indents) ? undefined : indents;
        this.mutate();
    }

    /**
     * Gets or sets the right indent of the paragraph, in points.
     *
     * Negative values move the paragraph into the margin. The value ranges from -1584 to 1584.
     */
    get rightIndent(): number | undefined {
        if (this.indentsValue !== undefined) {
            if (this.indentsValue.right !== undefined) {
                return twipsToPoint(this.indentsValue.right);
            }
            if (this.indentsValue.end !== undefined) {
                return twipsToPoint(this.indentsValue.end);
            }
        }
        return this.effective<number>('rightIndent');
    }
    set rightIndent(value: number | undefined) {
        const indents: ParagraphIndentsRecord = ensureIndents(this.indentsValue);
        if (value === undefined) {
            indents.right = undefined;
            this.indentsValue = indentsRecordIsEmpty(indents) ? undefined : indents;
            this.mutate();
            return;
        }
        validateSignedExtentPoints('rightIndent', value);
        indents.right = Math.round(value * 20);
        indents.end = undefined;
        indents.rightChars = undefined;
        this.indentsValue = indentsRecordIsEmpty(indents) ? undefined : indents;
        this.mutate();
    }

    /**
     * Gets or sets the first-line indent of the paragraph, in points.
     *
     * A positive value indents the first line, and a negative value creates a hanging indent. The value ranges from -1584 to 1584.
     */
    get firstLineIndent(): number | undefined {
        if (this.indentsValue !== undefined) {
            if (this.indentsValue.firstLine !== undefined) {
                return twipsToPoint(this.indentsValue.firstLine);
            }
            if (this.indentsValue.hanging !== undefined) {
                return -twipsToPoint(this.indentsValue.hanging);
            }
        }
        return this.effective<number>('firstLineIndent');
    }
    set firstLineIndent(value: number | undefined) {
        const indents: ParagraphIndentsRecord = ensureIndents(this.indentsValue);
        if (value === undefined) {
            indents.firstLine = undefined;
            indents.hanging = undefined;
            this.indentsValue = indentsRecordIsEmpty(indents) ? undefined : indents;
            this.mutate();
            return;
        }
        validateSignedExtentPoints('firstLineIndent', value);
        if (value < 0) {
            indents.firstLine = undefined;
            indents.hanging = Math.round(-value * 20);
        }
        else {
            indents.firstLine = Math.round(value * 20);
            indents.hanging = undefined;
        }
        indents.firstLineChars = undefined;
        this.indentsValue = indentsRecordIsEmpty(indents) ? undefined : indents;
        this.mutate();
    }

    // ---- Group A: spacing (§8; ADR D4) ----

    /**
     * Gets or sets the spacing before the paragraph, in points. The value ranges from 0 to 1584.
     */
    get beforeSpacing(): number | undefined {
        if (this.spacingValue !== undefined && this.spacingValue.before !== undefined) {
            return twipsToPoint(this.spacingValue.before);
        }
        return this.effective<number>('beforeSpacing');
    }
    set beforeSpacing(value: number | undefined) {
        const spacing: ParagraphSpacingRecord = ensureSpacing(this.spacingValue);
        if (value === undefined) {
            spacing.before = undefined;
            this.spacingValue = spacingRecordIsEmpty(spacing) ? undefined : spacing;
            this.mutate();
            return;
        }
        validateNonNegativeExtentPoints('beforeSpacing', value);
        spacing.before = Math.round(value * 20);
        if (spacing.beforeAutospacing === true) {
            spacing.beforeAutospacing = undefined;
        }
        spacing.beforeLines = undefined;
        this.spacingValue = spacingRecordIsEmpty(spacing) ? undefined : spacing;
        this.mutate();
    }

    /**
     * Gets or sets the spacing after the paragraph, in points. The value ranges from 0 to 1584.
     */
    get afterSpacing(): number | undefined {
        if (this.spacingValue !== undefined && this.spacingValue.after !== undefined) {
            return twipsToPoint(this.spacingValue.after);
        }
        return this.effective<number>('afterSpacing');
    }
    set afterSpacing(value: number | undefined) {
        const spacing: ParagraphSpacingRecord = ensureSpacing(this.spacingValue);
        if (value === undefined) {
            spacing.after = undefined;
            this.spacingValue = spacingRecordIsEmpty(spacing) ? undefined : spacing;
            this.mutate();
            return;
        }
        validateNonNegativeExtentPoints('afterSpacing', value);
        spacing.after = Math.round(value * 20);
        if (spacing.afterAutospacing === true) {
            spacing.afterAutospacing = undefined;
        }
        spacing.afterLines = undefined;
        this.spacingValue = spacingRecordIsEmpty(spacing) ? undefined : spacing;
        this.mutate();
    }

    /**
     * Gets or sets the automatic spacing above.
     */
    get beforeAutospacing(): boolean | undefined {
        if (this.spacingValue !== undefined && this.spacingValue.beforeAutospacing !== undefined) {
            return this.spacingValue.beforeAutospacing;
        }
        return this.effective<boolean>('beforeAutospacing');
    }
    set beforeAutospacing(value: boolean | undefined) {
        const spacing: ParagraphSpacingRecord = ensureSpacing(this.spacingValue);
        spacing.beforeAutospacing = value;
        this.spacingValue = spacingRecordIsEmpty(spacing) ? undefined : spacing;
        this.mutate();
    }

    /**
     * Gets or sets the automatic spacing below.
     */
    get afterAutospacing(): boolean | undefined {
        if (this.spacingValue !== undefined && this.spacingValue.afterAutospacing !== undefined) {
            return this.spacingValue.afterAutospacing;
        }
        return this.effective<boolean>('afterAutospacing');
    }
    set afterAutospacing(value: boolean | undefined) {
        const spacing: ParagraphSpacingRecord = ensureSpacing(this.spacingValue);
        spacing.afterAutospacing = value;
        this.spacingValue = spacingRecordIsEmpty(spacing) ? undefined : spacing;
        this.mutate();
    }

    /**
     * Gets or sets the before lines.
     */
    get beforeLines(): number | undefined {
        if (this.spacingValue !== undefined && this.spacingValue.beforeLines !== undefined) {
            return this.spacingValue.beforeLines;
        }
        return this.effective<number>('beforeLines');
    }
    set beforeLines(value: number | undefined) {
        const spacing: ParagraphSpacingRecord = ensureSpacing(this.spacingValue);
        spacing.beforeLines = value;
        this.spacingValue = spacingRecordIsEmpty(spacing) ? undefined : spacing;
        this.mutate();
    }

    /**
     * Gets or sets the line-grid spacing below in hundredths of a line.
     */
    get afterLines(): number | undefined {
        if (this.spacingValue !== undefined && this.spacingValue.afterLines !== undefined) {
            return this.spacingValue.afterLines;
        }
        return this.effective<number>('afterLines');
    }
    set afterLines(value: number | undefined) {
        const spacing: ParagraphSpacingRecord = ensureSpacing(this.spacingValue);
        spacing.afterLines = value;
        this.spacingValue = spacingRecordIsEmpty(spacing) ? undefined : spacing;
        this.mutate();
    }

    /**
     * Gets or sets the line spacing of the paragraph, in points, when the line spacing rule is 'atLeast' or 'exact'.
     *
     * The value ranges from 0.7 to 1584.
     */
    get lineSpacing(): number | undefined {
        if (this.spacingValue !== undefined && this.spacingValue.line !== undefined
        && this.spacingValue.lineRule !== 'auto') {
            return twipsToPoint(this.spacingValue.line);
        }
        return this.effective<number>('lineSpacing');
    }
    set lineSpacing(value: number | undefined) {
        const spacing: ParagraphSpacingRecord = ensureSpacing(this.spacingValue);
        if (value === undefined) {
            spacing.line = undefined;
            if (spacing.lineRule === 'exact' || spacing.lineRule === 'atLeast') {
                spacing.lineRule = undefined;
            }
            this.spacingValue = spacingRecordIsEmpty(spacing) ? undefined : spacing;
            this.mutate();
            return;
        }
        validateLineSpacingPoints(value);
        spacing.line = Math.round(value * 20);
        // ADR D4: points view leaves auto-count; default rule is exact unless
        // the author already chose atLeast.
        spacing.lineRule = spacing.lineRule === 'atLeast' ? 'atLeast' : 'exact';
        this.spacingValue = spacingRecordIsEmpty(spacing) ? undefined : spacing;
        this.mutate();
    }

    /**
     * Gets or sets how the line spacing is interpreted.
     *
     * The value 'auto' uses a multiple of single spacing, 'exact' uses exactly the given height, and 'atLeast' uses at least the given height.
     */
    get lineSpacingRule(): LineSpacingRule | undefined {
        if (this.spacingValue !== undefined && this.spacingValue.lineRule !== undefined) {
            return this.spacingValue.lineRule;
        }
        return this.effective<LineSpacingRule>('lineSpacingRule');
    }
    set lineSpacingRule(value: LineSpacingRule | undefined) {
        const spacing: ParagraphSpacingRecord = ensureSpacing(this.spacingValue);
        spacing.lineRule = value;
        this.spacingValue = spacingRecordIsEmpty(spacing) ? undefined : spacing;
        this.mutate();
    }

    /**
     * Gets or sets the line spacing count.
     */
    get lineSpacingCount(): number | undefined {
        if (this.spacingValue !== undefined
        && this.spacingValue.lineRule === 'auto'
        && this.spacingValue.line !== undefined) {
            return this.spacingValue.line / 240;
        }
        return this.effective<number>('lineSpacingCount');
    }
    set lineSpacingCount(value: number | undefined) {
        const spacing: ParagraphSpacingRecord = ensureSpacing(this.spacingValue);
        if (value === undefined) {
            if (spacing.lineRule === 'auto') {
                spacing.line = undefined;
                spacing.lineRule = undefined;
            }
            this.spacingValue = spacingRecordIsEmpty(spacing) ? undefined : spacing;
            this.mutate();
            return;
        }
        if (value < 0 || value > 100) {
            throw new RangeError('lineSpacingCount must be in [0, 100], got ' + String(value));
        }
        spacing.line = Math.round(value * 240);
        spacing.lineRule = 'auto';
        this.spacingValue = spacingRecordIsEmpty(spacing) ? undefined : spacing;
        this.mutate();
    }

    // ---- Group A: tabs (§11), borders (§12), shading (§13) ----

    /**
     * Gets the collection of tabs of the paragraph.
     */
    get tabs(): TabCollection {
        if (this.tabsCollection === undefined) {
            this.tabsCollection = new TabCollection(this);
        }
        this.tabsCollection.syncIndexes();
        return this.tabsCollection;
    }

    /**
     * The tabs of this format, falling back to the tabs of the style when the format has none.
     *
     * @returns {Tab[] | undefined} The tabs.
     * @private
     */
    readTabsBag(): Tab[] | undefined {
        if (this.tabsValue !== undefined) {
            return this.tabsValue;
        }
        return this.effective<Tab[]>('tabs');
    }

    /**
     * @returns {Tab[] | undefined} The tabs set on this format only.
     * @private
     */
    readOwnTabs(): Tab[] | undefined {
        return this.tabsValue;
    }

    /**
     * @returns {Tab[]} The tabs set on this format; created when there are none.
     * @private
     */
    ownTabsForWrite(): Tab[] {
        if (this.tabsValue === undefined) {
            this.tabsValue = [];
        }
        return this.tabsValue;
    }

    /**
     * Called by the tab collection after it changed.
     *
     * @returns {void}
     * @private
     */
    notifyTabsChanged(): void {
        if (this.tabsValue !== undefined && this.tabsValue.length === 0) {
            this.tabsValue = undefined;
        }
        this.mutate();
    }

    /**
     * Gets the borders of the paragraph.
     *
     * To replace or clear all borders at once, use {@link ParagraphFormat.setBorders}.
     */
    get borders(): ParagraphBordersFace {
        if (this.bordersFace === undefined) {
            this.bordersFace = new ParagraphBordersFace(this);
        }
        return this.bordersFace;
    }

    /**
     * Replace or clear the whole paragraph-borders bag.
     * Pass `undefined` to clear authored borders. Per-edge edits use
     * {@link ParagraphFormat.borders}.
     *
     * @returns {void}
     * @param {ParagraphBorders | undefined} value - Specifies the value.
     */
    setBorders(value: ParagraphBorders | undefined): void {
        this.bordersValue = value;
        this.mutate();
    }

    /**
     * Direct bag read for facades / serializers (avoids face getter recursion).
     *
     * @returns {ParagraphBorders | undefined} The result.
     * @private
     */
    readBordersBag(): ParagraphBorders | undefined {
        if (this.bordersValue !== undefined) {
            return this.bordersValue;
        }
        return this.effective<ParagraphBorders>('borders');
    }

    /**
     * @param {ParagraphBorders | undefined} value - The value.
     * @returns {void} Nothing is returned.
     * @private
     */
    writeBordersBag(value: ParagraphBorders | undefined): void {
        this.bordersValue = value;
        this.mutate();
    }

    /**
     * Gets or sets the background color of the paragraph as a hexadecimal RGB string, 'auto', or a {@link Color} value.
     *
     * Set to undefined to clear the background.
     */
    get backColor(): string | Color | undefined {
        if (this.shadingValue !== undefined && this.shadingValue.fill !== undefined) {
            return this.shadingValue.fill;
        }
        return this.effectiveOrDefault('backColor', PARAGRAPH_FORMAT_DEFAULTS.backColor);
    }
    set backColor(value: string | Color | undefined) {
        const shading: { fill?: string; color?: string; pattern?: ShadingPattern } =
            this.shadingValue === undefined ? {} : { ...this.shadingValue };
        if (value === undefined) {
            shading.fill = undefined;
        }
        else {
            const wire: string = shadingColorToWire(value);
            validateHexColor('backColor', wire);
            shading.fill = wire;
        }
        this.shadingValue = shadingHasEntries(shading) ? shading : undefined;
        this.mutate();
    }

    /**
     * Gets or sets the foreground color of the paragraph shading pattern as a hexadecimal RGB string, 'auto', or a {@link Color} value.
     *
     * Set to undefined to clear the color.
     */
    get foreColor(): string | Color | undefined {
        if (this.shadingValue !== undefined && this.shadingValue.color !== undefined) {
            return this.shadingValue.color;
        }
        return this.effectiveOrDefault('foreColor', PARAGRAPH_FORMAT_DEFAULTS.foreColor);
    }
    set foreColor(value: string | Color | undefined) {
        const shading: { fill?: string; color?: string; pattern?: ShadingPattern } =
            this.shadingValue === undefined ? {} : { ...this.shadingValue };
        if (value === undefined) {
            shading.color = undefined;
        }
        else {
            const wire: string = shadingColorToWire(value);
            validateHexColor('foreColor', wire);
            shading.color = wire;
        }
        this.shadingValue = shadingHasEntries(shading) ? shading : undefined;
        this.mutate();
    }

    /**
     * Shading pattern (`w:shd/@w:val`). Authoring an out-of-subset token
     * throws `DocxError('content/invalid-shading-pattern', …)`; unknown
     * loaded tokens round-trip via the parked-element path (never throw).
     *
     * @private
     */
    get shadingPattern(): ShadingPattern | undefined {
        if (this.shadingValue !== undefined && this.shadingValue.pattern !== undefined) {
            return this.shadingValue.pattern;
        }
        return this.effective<ShadingPattern>('shadingPattern');
    }
    set shadingPattern(value: ShadingPattern | undefined) {
        const shading: { fill?: string; color?: string; pattern?: ShadingPattern } =
            this.shadingValue === undefined ? {} : { ...this.shadingValue };
        if (value === undefined) {
            shading.pattern = undefined;
        }
        else {
            if (!SHADING_PATTERNS.has(value)) {
                throw new DocxError('content/invalid-shading-pattern',
                                    'shadingPattern must be an ST_Shd pattern token, got "' + value + '"');
            }
            shading.pattern = value;
        }
        this.shadingValue = shadingHasEntries(shading) ? shading : undefined;
        this.mutate();
    }

    // ---- Group A: misc on/off flags ----

    /**
     * Gets or sets a value indicating whether automatic hyphenation is disabled for the paragraph.
     */
    get suppressAutoHyphens(): boolean {
        if (this.suppressAutoHyphensValue !== undefined) {
            return this.suppressAutoHyphensValue;
        }
        return this.effectiveOrDefault('suppressAutoHyphens', PARAGRAPH_FORMAT_DEFAULTS.suppressAutoHyphens);
    }
    set suppressAutoHyphens(value: boolean | undefined) {
        this.suppressAutoHyphensValue = value;
        this.mutate();
    }

    /**
     * Gets or sets the exclude this paragraph from line numbering.
     */
    get suppressLineNumbers(): boolean {
        if (this.suppressLineNumbersValue !== undefined) {
            return this.suppressLineNumbersValue;
        }
        return this.effectiveOrDefault('suppressLineNumbers', PARAGRAPH_FORMAT_DEFAULTS.suppressLineNumbers);
    }
    set suppressLineNumbers(value: boolean | undefined) {
        this.suppressLineNumbersValue = value;
        this.mutate();
    }

    /**
     * Gets or sets the ignore before/after spacing between same-style paragraphs.
     */
    get contextualSpacing(): boolean {
        if (this.contextualSpacingValue !== undefined) {
            return this.contextualSpacingValue;
        }
        return this.effectiveOrDefault('contextualSpacing', PARAGRAPH_FORMAT_DEFAULTS.contextualSpacing);
    }
    set contextualSpacing(value: boolean | undefined) {
        this.contextualSpacingValue = value;
        this.mutate();
    }

    /**
     * Gets or sets the treat left/right indents as inside/outside for mirrored margins.
     */
    get mirrorIndents(): boolean {
        if (this.mirrorIndentsValue !== undefined) {
            return this.mirrorIndentsValue;
        }
        return this.effectiveOrDefault('mirrorIndents', PARAGRAPH_FORMAT_DEFAULTS.mirrorIndents);
    }
    set mirrorIndents(value: boolean | undefined) {
        this.mirrorIndentsValue = value;
        this.mutate();
    }

    /**
     * Gets or sets the auto-adjust right indent against the document grid.
     */
    get adjustRightIndent(): boolean {
        if (this.adjustRightIndentValue !== undefined) {
            return this.adjustRightIndentValue;
        }
        return this.effectiveOrDefault('adjustRightIndent', PARAGRAPH_FORMAT_DEFAULTS.adjustRightIndent);
    }
    set adjustRightIndent(value: boolean | undefined) {
        this.adjustRightIndentValue = value;
        this.mutate();
    }

    // ---- Group A: text direction (§15; ADR D11: 12 tokens) ----

    /**
     * Gets or sets the direction in which the text of the paragraph flows.
     *
     * If undefined, the direction is inherited from the style.
     */
    get textDirection(): ParagraphTextDirection | undefined {
        if (this.textDirectionValue !== undefined) {
            return this.textDirectionValue;
        }
        return this.effective<ParagraphTextDirection>('textDirection');
    }
    set textDirection(value: ParagraphTextDirection | undefined) {
        if (value === undefined) {
            this.textDirectionValue = undefined;
            this.textDirectionRaw = undefined;
            this.mutate();
            return;
        }
        if (!TEXT_DIRECTIONS.has(value)) {
            throw new DocxError('content/invalid-text-direction',
                                'textDirection must be an ST_TextDirection token, got "' + value + '"');
        }
        this.textDirectionValue = value;
        this.textDirectionRaw = undefined;
        this.mutate();
    }

    // ---- Group B: baseline alignment (§16; ADR D6) ----

    /**
     * Gets or sets the baseline alignment.
     */
    get baselineAlignment(): BaselineAlignment | undefined {
        if (this.baselineAlignmentValue !== undefined) {
            return this.baselineAlignmentValue;
        }
        return this.effective<BaselineAlignment>('baselineAlignment');
    }
    set baselineAlignment(value: BaselineAlignment | undefined) {
        if (value === undefined) {
            this.baselineAlignmentValue = undefined;
            this.baselineAlignmentRaw = undefined;
            this.mutate();
            return;
        }
        if (!BASELINE_ALIGNMENTS.has(value)) {
            throw new DocxError('content/invalid-baseline-alignment',
                                'baselineAlignment must be an ST_TextAlignment token, got "' + value + '"');
        }
        this.baselineAlignmentValue = value;
        this.baselineAlignmentRaw = undefined;
        this.mutate();
    }

    // ---- Group B: East-Asian / grid flags ----

    /**
     * Use document grid line pitch (`w:snapToGrid`).
     *
     * @private
     */
    get snapToGrid(): boolean {
        if (this.snapToGridValue !== undefined) {
            return this.snapToGridValue;
        }
        return this.effectiveOrDefault('snapToGrid', PARAGRAPH_FORMAT_DEFAULTS.snapToGrid);
    }
    set snapToGrid(value: boolean | undefined) {
        this.snapToGridValue = value;
        this.mutate();
    }

    /**
     * Break lines on word level (`w:wordWrap`).
     *
     * @private
     */
    get wordWrap(): boolean {
        if (this.wordWrapValue !== undefined) {
            return this.wordWrapValue;
        }
        return this.effectiveOrDefault('wordWrap', PARAGRAPH_FORMAT_DEFAULTS.wordWrap);
    }
    set wordWrap(value: boolean | undefined) {
        this.wordWrapValue = value;
        this.mutate();
    }

    /**
     * Allow trailing punctuation to extend beyond the line (`w:overflowPunct`).
     *
     * @private
     */
    get overflowPunctuation(): boolean {
        if (this.overflowPunctuationValue !== undefined) {
            return this.overflowPunctuationValue;
        }
        return this.effectiveOrDefault('overflowPunctuation', PARAGRAPH_FORMAT_DEFAULTS.overflowPunctuation);
    }
    set overflowPunctuation(value: boolean | undefined) {
        this.overflowPunctuationValue = value;
        this.mutate();
    }

    /**
     * Auto space between East-Asian and Latin text (`w:autoSpaceDE`).
     *
     * @private
     */
    get autoSpaceDE(): boolean {
        if (this.autoSpaceDEValue !== undefined) {
            return this.autoSpaceDEValue;
        }
        return this.effectiveOrDefault('autoSpaceDE', PARAGRAPH_FORMAT_DEFAULTS.autoSpaceDE);
    }
    set autoSpaceDE(value: boolean | undefined) {
        this.autoSpaceDEValue = value;
        this.mutate();
    }

    /**
     * Auto space between East-Asian text and numbers (`w:autoSpaceDN`).
     *
     * @private
     */
    get autoSpaceDN(): boolean {
        if (this.autoSpaceDNValue !== undefined) {
            return this.autoSpaceDNValue;
        }
        return this.effectiveOrDefault('autoSpaceDN', PARAGRAPH_FORMAT_DEFAULTS.autoSpaceDN);
    }
    set autoSpaceDN(value: boolean | undefined) {
        this.autoSpaceDNValue = value;
        this.mutate();
    }

    // ---- Group B: internal round-trip members (@private) ----

    /**
     * `w:kinsoku` — East-Asian line-breaking rules (round-trip only).
     *
     * @private
     */
    get kinsoku(): boolean | undefined {
        return this.kinsokuValue;
    }
    /**
     *  @private
     *
     * @param {boolean | undefined} value - The value.
     * @returns {void} Nothing is returned.
     */
    set kinsoku(value: boolean | undefined) {
        this.kinsokuValue = value;
        this.mutate();
    }

    // ---- paragraph frame (`w:framePr`) ----

    /**
     * The paragraph frame (`w:framePr`) that is set on this format, or `undefined` when the paragraph is not framed.
     * The members of the returned record are read-only copies; use the frame properties to change them.
     *
     * @private
     */
    get frame(): ParagraphFrame | undefined {
        if (this.frameValue !== undefined) {
            return this.frameValue;
        }
        // A detached copy has no host and so nothing to inherit from.
        return this.host === undefined ? undefined : this.effective<ParagraphFrame>('frame');
    }

    /**
     * Reads the frame set directly on this format (no style lookup).
     *
     * @returns {ParagraphFrame | undefined} The frame.
     * @private
     */
    readFrame(): ParagraphFrame | undefined {
        return this.frameValue;
    }

    private frameMember<K extends keyof ParagraphFrame>(key: K): ParagraphFrame[K] | undefined {
        const frame: ParagraphFrame | undefined = this.frame;
        return frame === undefined ? undefined : frame[key as string as K];
    }

    private setFrameMember<K extends keyof ParagraphFrame>(key: K, value: ParagraphFrame[K] | undefined): void {
        const next: ParagraphFrame = this.frameValue !== undefined ? cloneFrame(this.frameValue) : {};
        if (value === undefined) {
            delete next[key as string as K];
        }
        else {
            (next as { [member: string]: unknown })[key as string] = value; // eslint-disable-line security/detect-object-injection
        }
        // A frame with no remaining member is no frame; an empty `w:framePr` that was loaded keeps its entry only while untouched.
        this.frameValue = Object.keys(next).length === 0 ? undefined : next;
        this.mutate();
    }

    /**
     * Frame width in points (`w:framePr/@w:w`).
     *
     * @private
     */
    get frameWidth(): number | undefined {
        return this.frameMember('width');
    }
    set frameWidth(value: number | undefined) {
        this.setFrameMember('width', value);
    }

    /**
     * Frame height in points (`w:framePr/@w:h`); see {@link ParagraphFormat.frameHeightRule}.
     *
     * @private
     */
    get frameHeight(): number | undefined {
        return this.frameMember('height');
    }
    set frameHeight(value: number | undefined) {
        this.setFrameMember('height', value);
    }

    /**
     * Frame height rule (`w:framePr/@w:hRule`).
     *
     * @private
     */
    get frameHeightRule(): FrameHeightRule | undefined {
        return this.frameMember('heightRule');
    }
    set frameHeightRule(value: FrameHeightRule | undefined) {
        this.setFrameMember('heightRule', value);
    }

    /**
     * Horizontal distance between the frame and the surrounding text in points (`w:framePr/@w:hSpace`).
     *
     * @private
     */
    get frameHorizontalDistanceFromText(): number | undefined {
        return this.frameMember('horizontalDistanceFromText');
    }
    set frameHorizontalDistanceFromText(value: number | undefined) {
        this.setFrameMember('horizontalDistanceFromText', value);
    }

    /**
     * Vertical distance between the frame and the surrounding text in points (`w:framePr/@w:vSpace`).
     *
     * @private
     */
    get frameVerticalDistanceFromText(): number | undefined {
        return this.frameMember('verticalDistanceFromText');
    }
    set frameVerticalDistanceFromText(value: number | undefined) {
        this.setFrameMember('verticalDistanceFromText', value);
    }

    /**
     * Text wrapping around the frame (`w:framePr/@w:wrap`).
     *
     * @private
     */
    get wrapFrameAround(): FrameWrapMode | undefined {
        return this.frameMember('wrap');
    }
    set wrapFrameAround(value: FrameWrapMode | undefined) {
        this.setFrameMember('wrap', value);
    }

    /**
     * Horizontal anchor of the frame (`w:framePr/@w:hAnchor`).
     *
     * @private
     */
    get frameHorizontalAnchor(): FrameHorizontalAnchor | undefined {
        return this.frameMember('horizontalAnchor');
    }
    set frameHorizontalAnchor(value: FrameHorizontalAnchor | undefined) {
        this.setFrameMember('horizontalAnchor', value);
    }

    /**
     * Vertical anchor of the frame (`w:framePr/@w:vAnchor`).
     *
     * @private
     */
    get frameVerticalAnchor(): FrameVerticalAnchor | undefined {
        return this.frameMember('verticalAnchor');
    }
    set frameVerticalAnchor(value: FrameVerticalAnchor | undefined) {
        this.setFrameMember('verticalAnchor', value);
    }

    /**
     * Absolute horizontal position of the frame in points (`w:framePr/@w:x`).
     *
     * @private
     */
    get frameX(): number | undefined {
        return this.frameMember('x');
    }
    set frameX(value: number | undefined) {
        this.setFrameMember('x', value);
    }

    /**
     * Relative horizontal alignment of the frame (`w:framePr/@w:xAlign`).
     *
     * @private
     */
    get frameXAlignment(): FrameXAlignment | undefined {
        return this.frameMember('xAlignment');
    }
    set frameXAlignment(value: FrameXAlignment | undefined) {
        this.setFrameMember('xAlignment', value);
    }

    /**
     * Absolute vertical position of the frame in points (`w:framePr/@w:y`).
     *
     * @private
     */
    get frameY(): number | undefined {
        return this.frameMember('y');
    }
    set frameY(value: number | undefined) {
        this.setFrameMember('y', value);
    }

    /**
     * Relative vertical alignment of the frame (`w:framePr/@w:yAlign`).
     *
     * @private
     */
    get frameYAlignment(): FrameYAlignment | undefined {
        return this.frameMember('yAlignment');
    }
    set frameYAlignment(value: FrameYAlignment | undefined) {
        this.setFrameMember('yAlignment', value);
    }

    /**
     * Whether the frame anchor is locked to its paragraph (`w:framePr/@w:anchorLock`).
     *
     * @private
     */
    get lockFrameAnchor(): boolean | undefined {
        return this.frameMember('lockAnchor');
    }
    set lockFrameAnchor(value: boolean | undefined) {
        this.setFrameMember('lockAnchor', value);
    }

    /**
     * Drop cap type (`w:framePr/@w:dropCap`).
     *
     * @private
     */
    get dropCap(): DropCapType | undefined {
        return this.frameMember('dropCap');
    }
    set dropCap(value: DropCapType | undefined) {
        this.setFrameMember('dropCap', value);
    }

    /**
     * Number of lines a drop cap spans (`w:framePr/@w:lines`).
     *
     * @private
     */
    get dropCapLines(): number | undefined {
        return this.frameMember('dropCapLines');
    }
    set dropCapLines(value: number | undefined) {
        this.setFrameMember('dropCapLines', value);
    }

    /**
     * `w:topLinePunct` — punctuation at line start preference (round-trip only).
     *
     * @private
     */
    get topLinePunctuation(): boolean | undefined {
        return this.topLinePunctuationValue;
    }
    /**
     *  @private
     *
     * @param {boolean | undefined} value - The value.
     * @returns {void} Nothing is returned.
     */
    set topLinePunctuation(value: boolean | undefined) {
        this.topLinePunctuationValue = value;
        this.mutate();
    }

    /**
     * Raw loaded `w:textDirection/@w:val` for tokens outside the public union.
     *
     * @returns {string | undefined} The result.
     * @private
     */
    textDirectionRawValue(): string | undefined {
        return this.textDirectionRaw;
    }

    /**
     * Raw loaded `w:textAlignment/@w:val` for tokens outside the public union.
     *
     * @returns {string | undefined} The result.
     * @private
     */
    baselineAlignmentRawValue(): string | undefined {
        return this.baselineAlignmentRaw;
    }

    // ---- Lifecycle ----

    /**
     * Determines whether the property is explicitly set on this format. Accepts a {@link ParagraphFormatKey} (the
     * `WParagraphFormat.*Key` equivalent) or a raw property-bag key.
     *
     * @param {ParagraphFormatKey | string} key - The property key.
     * @returns {boolean} True when this format owns a value for the key.
     * @public
     */
    hasKey(key: ParagraphFormatKey | string): boolean {
        const owned: { [name: string]: boolean } = this.ownedProperties();
        if (Object.prototype.hasOwnProperty.call(owned, key)) {
            return owned[key as string];
        }
        return super.hasKey(key);
    }

    /**
     * Determines whether the property has a value on this format or anywhere it is inherited from (the paragraph style
     * chain and the document defaults). Mirrors `WParagraphFormat.HasValueWithParent`.
     *
     * @param {ParagraphFormatKey | string} key - The property key, for example `ParagraphFormatKey.LeftIndent`.
     * @returns {boolean} True when the property is set directly or inherited.
     * @public
     */
    hasValueWithParent(key: ParagraphFormatKey | string): boolean {
        if (this.hasKey(key)) {
            return true;
        }
        const sides: { [name: string]: string } = {};
        sides[ParagraphFormatKey.LeftBorder] = 'left';
        sides[ParagraphFormatKey.RightBorder] = 'right';
        sides[ParagraphFormatKey.TopBorder] = 'top';
        sides[ParagraphFormatKey.BottomBorder] = 'bottom';
        sides[ParagraphFormatKey.BetweenBorder] = 'between';
        sides[ParagraphFormatKey.BarBorder] = 'bar';
        if (Object.prototype.hasOwnProperty.call(sides, key)) {
            const borders: ParagraphBorders | undefined = this.effective<ParagraphBorders>('borders');
            return borders !== undefined && (borders as { [side: string]: unknown })[sides[key as string]] !== undefined;
        }
        return this.effective<unknown>(key) !== undefined;
    }

    private ownedProperties(): { [name: string]: boolean } {
        const snap: ParagraphFormatSnapshot = this.snapshot();
        const indents: ParagraphIndentsRecord = snap.indentsValue || {};
        const spacing: ParagraphSpacingRecord = snap.spacingValue || {};
        const borders: { [side: string]: unknown } = snap.bordersValue || {};
        const own: { [name: string]: boolean } = {};
        own[ParagraphFormatKey.Frame] = snap.frameValue !== undefined;
        own[ParagraphFormatKey.HrAlignment] = snap.jcRaw !== undefined;
        own[ParagraphFormatKey.KeepFollow] = snap.keepNextValue !== undefined;
        own[ParagraphFormatKey.Keep] = snap.keepLinesValue !== undefined;
        own[ParagraphFormatKey.WidowControl] = snap.widowControlValue !== undefined;
        own[ParagraphFormatKey.Bidi] = snap.bidiValue !== undefined;
        own[ParagraphFormatKey.OutlineLevel] = snap.outlineLevelValue !== undefined;
        own[ParagraphFormatKey.ContextualSpacing] = snap.contextualSpacingValue !== undefined;
        own[ParagraphFormatKey.LeftIndent] = indents.left !== undefined || indents.start !== undefined;
        own[ParagraphFormatKey.RightIndent] = indents.right !== undefined || indents.end !== undefined;
        own[ParagraphFormatKey.FirstLineIndent] = indents.firstLine !== undefined || indents.hanging !== undefined;
        own[ParagraphFormatKey.BeforeSpacing] = spacing.before !== undefined;
        own[ParagraphFormatKey.AfterSpacing] = spacing.after !== undefined;
        own[ParagraphFormatKey.SpacingBeforeAuto] = spacing.beforeAutospacing !== undefined;
        own[ParagraphFormatKey.SpacingAfterAuto] = spacing.afterAutospacing !== undefined;
        own[ParagraphFormatKey.LineSpacing] = spacing.line !== undefined;
        own[ParagraphFormatKey.Tabs] = snap.tabsValue !== undefined && snap.tabsValue.length > 0;
        own[ParagraphFormatKey.LeftBorder] = borders.left !== undefined;
        own[ParagraphFormatKey.RightBorder] = borders.right !== undefined;
        own[ParagraphFormatKey.TopBorder] = borders.top !== undefined;
        own[ParagraphFormatKey.BottomBorder] = borders.bottom !== undefined;
        own[ParagraphFormatKey.BetweenBorder] = borders.between !== undefined;
        own[ParagraphFormatKey.BarBorder] = borders.bar !== undefined;
        return own;
    }

    /**
     * Apply a partial delta. Uses setters — cross-property effects
     * (autospacing clearing, mutual line-slot clearing) apply.
     *
     * @returns {void}
     * @param {ParagraphFormatDelta} delta - Specifies the delta.
     * @public
     */
    assign(delta: ParagraphFormatDelta): void {
        if (delta.horizontalAlignment !== undefined) {
            this.horizontalAlignment = delta.horizontalAlignment;
        }
        if (delta.keepFollow !== undefined) {
            this.keepFollow = delta.keepFollow;
        }
        if (delta.keepLines !== undefined) {
            this.keepLines = delta.keepLines;
        }
        if (delta.pageBreakBefore !== undefined) {
            this.pageBreakBefore = delta.pageBreakBefore;
        }
        if (delta.pageBreakAfter !== undefined) {
            this.pageBreakAfter = delta.pageBreakAfter;
        }
        if (delta.widowControl !== undefined) {
            this.widowControl = delta.widowControl;
        }
        if (delta.bidi !== undefined) {
            this.bidi = delta.bidi;
        }
        if (delta.outlineLevel !== undefined) {
            this.outlineLevel = delta.outlineLevel;
        }
        if (delta.leftIndent !== undefined) {
            this.leftIndent = delta.leftIndent;
        }
        if (delta.rightIndent !== undefined) {
            this.rightIndent = delta.rightIndent;
        }
        if (delta.firstLineIndent !== undefined) {
            this.firstLineIndent = delta.firstLineIndent;
        }
        if (delta.beforeSpacing !== undefined) {
            this.beforeSpacing = delta.beforeSpacing;
        }
        if (delta.afterSpacing !== undefined) {
            this.afterSpacing = delta.afterSpacing;
        }
        if (delta.beforeAutospacing !== undefined) {
            this.beforeAutospacing = delta.beforeAutospacing;
        }
        if (delta.afterAutospacing !== undefined) {
            this.afterAutospacing = delta.afterAutospacing;
        }
        if (delta.beforeLines !== undefined) {
            this.beforeLines = delta.beforeLines;
        }
        if (delta.afterLines !== undefined) {
            this.afterLines = delta.afterLines;
        }
        if (delta.lineSpacing !== undefined) {
            this.lineSpacing = delta.lineSpacing;
        }
        if (delta.lineSpacingRule !== undefined) {
            this.lineSpacingRule = delta.lineSpacingRule;
        }
        if (delta.lineSpacingCount !== undefined) {
            this.lineSpacingCount = delta.lineSpacingCount;
        }
        if (delta.tabs !== undefined) {
            this.tabsValue = delta.tabs.map((tab: Tab): Tab => tab.clone());
            this.mutate();
        }
        if (delta.borders !== undefined) {
            this.setBorders(delta.borders);
        }
        if (delta.backColor !== undefined) {
            this.backColor = delta.backColor;
        }
        if (delta.foreColor !== undefined) {
            this.foreColor = delta.foreColor;
        }
        if (delta.shadingPattern !== undefined) {
            this.shadingPattern = delta.shadingPattern;
        }
        if (delta.suppressAutoHyphens !== undefined) {
            this.suppressAutoHyphens = delta.suppressAutoHyphens;
        }
        if (delta.suppressLineNumbers !== undefined) {
            this.suppressLineNumbers = delta.suppressLineNumbers;
        }
        if (delta.contextualSpacing !== undefined) {
            this.contextualSpacing = delta.contextualSpacing;
        }
        if (delta.mirrorIndents !== undefined) {
            this.mirrorIndents = delta.mirrorIndents;
        }
        if (delta.adjustRightIndent !== undefined) {
            this.adjustRightIndent = delta.adjustRightIndent;
        }
        if (delta.textDirection !== undefined) {
            this.textDirection = delta.textDirection;
        }
        if (delta.baselineAlignment !== undefined) {
            this.baselineAlignment = delta.baselineAlignment;
        }
        if (delta.snapToGrid !== undefined) {
            this.snapToGrid = delta.snapToGrid;
        }
        if (delta.wordWrap !== undefined) {
            this.wordWrap = delta.wordWrap;
        }
        if (delta.overflowPunctuation !== undefined) {
            this.overflowPunctuation = delta.overflowPunctuation;
        }
        if (delta.autoSpaceDE !== undefined) {
            this.autoSpaceDE = delta.autoSpaceDE;
        }
        if (delta.autoSpaceDN !== undefined) {
            this.autoSpaceDN = delta.autoSpaceDN;
        }
    }

    /**
     * Clear all typed formatting. Does not clear `pPrExtra`.
     *
     * @returns {void}
     * @public
     */
    clear(): void {
        this.jcRaw = undefined;
        this.keepNextValue = undefined;
        this.keepLinesValue = undefined;
        this.pageBreakBeforeValue = undefined;
        this.pageBreakAfterValue = undefined;
        this.widowControlValue = undefined;
        this.bidiValue = undefined;
        this.outlineLevelValue = undefined;
        this.indentsValue = undefined;
        this.spacingValue = undefined;
        this.tabsValue = undefined;
        this.bordersValue = undefined;
        this.shadingValue = undefined;
        this.frameValue = undefined;
        this.suppressAutoHyphensValue = undefined;
        this.suppressLineNumbersValue = undefined;
        this.contextualSpacingValue = undefined;
        this.mirrorIndentsValue = undefined;
        this.adjustRightIndentValue = undefined;
        this.textDirectionValue = undefined;
        this.textDirectionRaw = undefined;
        this.baselineAlignmentValue = undefined;
        this.baselineAlignmentRaw = undefined;
        this.snapToGridValue = undefined;
        this.wordWrapValue = undefined;
        this.overflowPunctuationValue = undefined;
        this.autoSpaceDEValue = undefined;
        this.autoSpaceDNValue = undefined;
        this.kinsokuValue = undefined;
        this.topLinePunctuationValue = undefined;
        this.mutate();
    }

    /**
     * The values explicitly set on this format (`FormatBase.PropertiesHash`), keyed by snapshot field.
     *
     * @returns {FormatPropertyBag} The bag.
     * @private
     */
    protected get propertyValues(): FormatPropertyBag {
        return this.snapshot() as unknown as FormatPropertyBag;
    }

    /**
     * Replaces the values explicitly set on this format; the bag is a complete {@link ParagraphFormatSnapshot}.
     *
     * @param {FormatPropertyBag} values - The bag.
     * @private
     */
    protected set propertyValues(values: FormatPropertyBag) {
        this.hydrate(values as unknown as ParagraphFormatSnapshot);
        this.mutate();
    }

    /**
     * Load a snapshot without set-path cross-property effects.
     *
     * @param {ParagraphFormatSnapshot} data - The data.
     * @returns {void} Nothing is returned.
     * @private
     */
    hydrate(data: ParagraphFormatSnapshot): void {
        this.pPrExtra = data.pPrExtra;
        this.jcRaw = data.jcRaw;
        this.keepNextValue = data.keepNextValue;
        this.keepLinesValue = data.keepLinesValue;
        this.pageBreakAfterValue = data.pageBreakAfterValue;
        this.pageBreakBeforeValue = data.pageBreakBeforeValue;
        this.widowControlValue = data.widowControlValue;
        this.bidiValue = data.bidiValue;
        this.outlineLevelValue = data.outlineLevelValue;
        this.indentsValue = data.indentsValue;
        this.spacingValue = data.spacingValue;
        this.tabsValue = data.tabsValue;
        this.bordersValue = data.bordersValue;
        this.shadingValue = data.shadingValue;
        this.frameValue = data.frameValue;
        this.suppressAutoHyphensValue = data.suppressAutoHyphensValue;
        this.suppressLineNumbersValue = data.suppressLineNumbersValue;
        this.contextualSpacingValue = data.contextualSpacingValue;
        this.mirrorIndentsValue = data.mirrorIndentsValue;
        this.adjustRightIndentValue = data.adjustRightIndentValue;
        this.textDirectionValue = data.textDirectionValue;
        this.textDirectionRaw = data.textDirectionRaw;
        this.baselineAlignmentValue = data.baselineAlignmentValue;
        this.baselineAlignmentRaw = data.baselineAlignmentRaw;
        this.snapToGridValue = data.snapToGridValue;
        this.wordWrapValue = data.wordWrapValue;
        this.overflowPunctuationValue = data.overflowPunctuationValue;
        this.autoSpaceDEValue = data.autoSpaceDEValue;
        this.autoSpaceDNValue = data.autoSpaceDNValue;
        this.kinsokuValue = data.kinsokuValue;
        this.topLinePunctuationValue = data.topLinePunctuationValue;
    }

    /**
     * @returns {ParagraphFormatSnapshot} The result.
     * @private
     */
    snapshot(): ParagraphFormatSnapshot {
        return {
            pPrExtra: this.pPrExtra,
            jcRaw: this.jcRaw,
            keepNextValue: this.keepNextValue,
            keepLinesValue: this.keepLinesValue,
            pageBreakAfterValue: this.pageBreakAfterValue,
            pageBreakBeforeValue: this.pageBreakBeforeValue,
            widowControlValue: this.widowControlValue,
            bidiValue: this.bidiValue,
            outlineLevelValue: this.outlineLevelValue,
            indentsValue: this.indentsValue,
            spacingValue: this.spacingValue,
            tabsValue: this.tabsValue,
            bordersValue: this.bordersValue,
            shadingValue: this.shadingValue,
            frameValue: this.frameValue,
            suppressAutoHyphensValue: this.suppressAutoHyphensValue,
            suppressLineNumbersValue: this.suppressLineNumbersValue,
            contextualSpacingValue: this.contextualSpacingValue,
            mirrorIndentsValue: this.mirrorIndentsValue,
            adjustRightIndentValue: this.adjustRightIndentValue,
            textDirectionValue: this.textDirectionValue,
            textDirectionRaw: this.textDirectionRaw,
            baselineAlignmentValue: this.baselineAlignmentValue,
            baselineAlignmentRaw: this.baselineAlignmentRaw,
            snapToGridValue: this.snapToGridValue,
            wordWrapValue: this.wordWrapValue,
            overflowPunctuationValue: this.overflowPunctuationValue,
            autoSpaceDEValue: this.autoSpaceDEValue,
            autoSpaceDNValue: this.autoSpaceDNValue,
            kinsokuValue: this.kinsokuValue,
            topLinePunctuationValue: this.topLinePunctuationValue
        };
    }

    /**
     * Parked children (`framePr`, `pPrChange`, unknowns, foreign invalid markup).
     * Mark `w:rPr` is owned by {@link Paragraph.breakCharacterFormat}, not parked here.
     * Read/write for the paragraph-owned serializer.
     *
     * @returns {OpenXmlElement[]} The result.
     * @private
     */
    extraChildren(): OpenXmlElement[] {
        return this.pPrExtra;
    }

    /**
     * Paragraph conditional formatting membership (`w:pPr/w:cnfStyle`).
     *
     * @returns {CnfStyle | undefined} The result.
     * @private
     */
    readCnfStyle(): CnfStyle | undefined {
        for (const child of this.pPrExtra) {
            if (isWml(child, 'cnfStyle')) {
                const state: CnfStyle = parseCnfStyle(child);
                return cnfStyleIsEmpty(state) ? undefined : state;
            }
        }
        return undefined;
    }

    /**
     * Write or clear paragraph `w:cnfStyle` in parked extra children.
     * `undefined` removes the element; a supplied state always writes
     * (including all-false normalized form).
     *
     * @param {NormalizedCnfStyle | CnfStyle | undefined} state - The state.
     * @returns {void} Nothing is returned.
     * @private
     */
    writeCnfStyle(state: NormalizedCnfStyle | CnfStyle | undefined): void {
    // Table updateConditionalFormatting may run before every paragraph is
    // body-attached; mutate only when the host is already bound.
        try {
            this.mutate();
        } catch (_e) {
            // Detached dual-hold: still update parked cnfStyle markup.
        }
        let existing: OpenXmlElement | undefined;
        let existingIndex: number = -1;
        for (const [i, child] of this.pPrExtra.entries()) {
            if (isWml(child, 'cnfStyle')) {
                existing = child;
                existingIndex = i;
                break;
            }
        }
        if (state === undefined) {
            if (existingIndex >= 0) {
                this.pPrExtra.splice(existingIndex, 1);
            }
            return;
        }
        const written: OpenXmlElement = serializeCnfStyle(normalizeCnfStyle(state), existing);
        if (existingIndex >= 0) {
            // eslint-disable-next-line security/detect-object-injection -- integer index bounded by the collection length (loop counter or range-checked argument); not a user-controlled property name
            this.pPrExtra[existingIndex] = written;
        } else {
            this.pPrExtra.push(written);
        }
    }

    /**
     * Materialize `w:pPr` children owned by this format (CT_PPrBase order).
     * Does not emit `pStyle` / `numPr` / `rPr` / `sectPr` — those stay on {@link Paragraph}.
     *
     * @param {ParagraphPPrInject} inject - The inject.
     * @returns {OpenXmlElement[]} The result.
     * @private
     */
    buildPPrChildren(inject?: ParagraphPPrInject): OpenXmlElement[] {
        return buildPPrChildrenFromSnapshot(this.snapshot(), inject);
    }

    /**
     * Creates the duplicate copy of this paragraph format.
     *
     * @returns {ParagraphFormat} Cloned paragraph format.
     *
     * ```typescript
     * let document: WordDocument = WordDocument.open(data);
     * let paragraph: Paragraph = document.sections[0].body.paragraphs[0];
     * paragraph.paragraphFormat.beforeSpacing = 12;
     * let clonedFormat: ParagraphFormat = paragraph.paragraphFormat.clone();
     * let next: Paragraph = document.sections[0].body.appendParagraph();
     * next.paragraphFormat.beforeSpacing = clonedFormat.beforeSpacing;
     * document.save('Result.docx');
     * ```
     * @public
     */
    clone(): ParagraphFormat {
        const cloned: ParagraphFormat = new ParagraphFormat(undefined);
        const snap: ParagraphFormatSnapshot = this.snapshot();
        // Indent and spacing records are mutated in place by the setters, so they must not be shared.
        cloned.hydrate({
            ...snap,
            indentsValue: snap.indentsValue === undefined ? undefined : { ...snap.indentsValue },
            spacingValue: snap.spacingValue === undefined ? undefined : { ...snap.spacingValue },
            frameValue: snap.frameValue === undefined ? undefined : cloneFrame(snap.frameValue),
            tabsValue: snap.tabsValue === undefined ? undefined : snap.tabsValue.map((tab: Tab): Tab => tab.clone()),
            pPrExtra: snap.pPrExtra.slice()
        });
        cloned.replaceRevisionsInternal(this.listRevisionsInternal());
        return cloned;
    }
}

/**
 *   `true` when the shading record carries any authored entry.
 *
 * @param {ParagraphShading} shading - The shading.
 * @returns {boolean} The result.
 * @private
 */
function shadingHasEntries(shading: ParagraphShading): boolean {
    return shading.fill !== undefined
        || shading.color !== undefined
        || shading.pattern !== undefined;
}

// ---------------------------------------------------------------------------
// parse + serialize codecs (CharacterFormat ownership pattern)
// ---------------------------------------------------------------------------

/**
 * Optional inject hooks for paragraph-owned children that must sit at fixed
 * CT_PPrBase / CT_PPr positions inside the materialised `w:pPr` list.
 *
 * @private
 */
export interface ParagraphPPrInject {
    /** Pre-built `w:numPr` element, emitted after `widowControl`. */
    numPr?: OpenXmlElement;
    /**
     * Pre-built mark `w:rPr` from {@link Paragraph.breakCharacterFormat},
     * emitted after `outlineLvl` and before `sectPr` (CT_PPr order).
     */
    rPr?: OpenXmlElement;
    /** Pre-built `w:sectPr` element, emitted after mark `rPr` and before `pPrChange`. */
    sectPr?: OpenXmlElement;
}

/**
 * Modeled `w:pPr` children owned by {@link ParagraphFormat}.
 * `pStyle` / `numPr` / `sectPr` stay on {@link Paragraph}.
 * Foreign non-schema `suppressHyphenation` is NOT modeled (parked).
 *
 * @private
 */
const MODELED_PPR: Set<string> = new Set([
    'framePr',
    'keepNext',
    'keepLines',
    'pageBreakBefore',
    'widowControl',
    'bidi',
    'jc',
    'outlineLvl',
    'ind',
    'spacing',
    'tabs',
    'pBdr',
    'shd',
    'suppressLineNumbers',
    'suppressAutoHyphens',
    'contextualSpacing',
    'textDirection',
    'textAlignment',
    'adjustRightInd',
    'overflowPunct',
    'autoSpaceDE',
    'autoSpaceDN',
    'snapToGrid',
    'wordWrap',
    'mirrorIndents',
    'kinsoku',
    'topLinePunct'
]);

/**
 * Schema-known children that stay parked in `pPrExtra` (deferred features /
 * markup-compat). Drain into schema slots on serialize.
 * Mark `w:rPr` is owned by {@link Paragraph.breakCharacterFormat} (not parked).
 *
 * @private
 */
const PPR_EXTRA_ONLY: Set<string> = new Set([
    'suppressOverlap',
    'textboxTightWrap',
    'divId',
    'cnfStyle',
    'pPrChange'
]);

const TAB_ALIGNMENTS: Set<string> = new Set<string>([
    'left',
    'center',
    'right',
    'decimal',
    'bar',
    'clear',
    'num',
    'start',
    'end'
]);

const TAB_LEADER_FROM_XML: { [token: string]: TabLeader } = {
    'dot': TabLeader.Dot,
    'hyphen': TabLeader.Hyphen,
    'underscore': TabLeader.Single,
    'heavy': TabLeader.Heavy,
    'middleDot': TabLeader.MiddleDot
};

function tabLeaderToXml(leader: TabLeader): string {
    switch (leader) {
    case TabLeader.Dot:
        return 'dot';
    case TabLeader.Hyphen:
        return 'hyphen';
    case TabLeader.Single:
        return 'underscore';
    case TabLeader.Heavy:
        return 'heavy';
    case TabLeader.MiddleDot:
        return 'middleDot';
    default:
        return 'none';
    }
}

function parseDecimalVal(raw: string | undefined): number | undefined {
    if (raw === undefined || !/^-?\d+$/.test(raw)) {
        return undefined;
    }
    return Number.parseInt(raw, 10);
}

function wmlAttrVal(el: OpenXmlElement, localName: string): string | undefined {
    let ts330: any;
    return ((ts330 = el.attributes.find(function (a: OpenXmlAttribute): boolean {
        return a.localName === localName && (a.prefix === 'w' || a.prefix === '');
    })), ts330 == null ? undefined : ts330.value);
}

function parseSignedTwipsAttr(el: OpenXmlElement, attrName: string): number | undefined {
    return parseDecimalVal(wmlAttrVal(el, attrName));
}

function parseNonNegTwipsAttr(el: OpenXmlElement, attrName: string): number | undefined {
    const n: number = parseDecimalVal(wmlAttrVal(el, attrName));
    if (n === undefined || n < 0) {
        return undefined;
    }
    return n;
}

function parseOnOffAttr(el: OpenXmlElement, attrName: string): boolean | undefined {
    const raw: string = wmlAttrVal(el, attrName);
    if (raw === '1' || raw === 'true') {
        return true;
    }
    if (raw === '0' || raw === 'false') {
        return false;
    }
    return undefined;
}

/**
 * Parse `w:ind` into a wire-twips {@link ParagraphIndentsRecord}.
 * Preserves `@start`/`@end`/`*Chars` for D2 round-trip.
 *
 * @param {OpenXmlElement} el - The el.
 * @returns {ParagraphIndentsRecord | undefined} The result.
 * @private
 */
export function parseIndentsRecord(el: OpenXmlElement): ParagraphIndentsRecord | undefined {
    const ind: ParagraphIndentsRecord = {};
    const left: number = parseSignedTwipsAttr(el, 'left');
    const right: number = parseSignedTwipsAttr(el, 'right');
    // A negative firstLine is not valid OOXML, but Word and DocIO read it as a hanging indent; keep it as `hanging` like the setter does.
    const rawFirstLine: number = parseSignedTwipsAttr(el, 'firstLine');
    const firstLine: number = rawFirstLine !== undefined && rawFirstLine >= 0 ? rawFirstLine : undefined;
    const ownHanging: number = parseNonNegTwipsAttr(el, 'hanging');
    const negativeFirstLine: number = rawFirstLine !== undefined && rawFirstLine < 0 ? -rawFirstLine : undefined;
    const hanging: number = ownHanging !== undefined ? ownHanging : negativeFirstLine;
    const start: number = parseSignedTwipsAttr(el, 'start');
    const end: number = parseSignedTwipsAttr(el, 'end');
    const leftChars: number = parseNonNegTwipsAttr(el, 'leftChars');
    const rightChars: number = parseNonNegTwipsAttr(el, 'rightChars');
    const firstLineChars: number = parseNonNegTwipsAttr(el, 'firstLineChars');
    const hangingChars: number = parseNonNegTwipsAttr(el, 'hangingChars');
    if (left !== undefined) { ind.left = left; }
    if (right !== undefined) { ind.right = right; }
    if (firstLine !== undefined) { ind.firstLine = firstLine; }
    if (hanging !== undefined) { ind.hanging = hanging; }
    if (start !== undefined) { ind.start = start; }
    if (end !== undefined) { ind.end = end; }
    if (leftChars !== undefined) { ind.leftChars = leftChars; }
    if (rightChars !== undefined) { ind.rightChars = rightChars; }
    if (firstLineChars !== undefined) { ind.firstLineChars = firstLineChars; }
    if (hangingChars !== undefined) { ind.hangingChars = hangingChars; }
    if (indentsRecordIsEmpty(ind)) {
        return undefined;
    }
    return ind;
}

/**
 * Parse `w:spacing` into a wire-unit {@link ParagraphSpacingRecord}.
 * Preserves `@beforeLines`/`@afterLines` for round-trip.
 *
 * @param {OpenXmlElement} el - The el.
 * @returns {ParagraphSpacingRecord | undefined} The result.
 * @private
 */
export function parseSpacingRecord(el: OpenXmlElement): ParagraphSpacingRecord | undefined {
    const sp: ParagraphSpacingRecord = {};
    const before: number = parseNonNegTwipsAttr(el, 'before');
    const after: number = parseNonNegTwipsAttr(el, 'after');
    const line: number = parseNonNegTwipsAttr(el, 'line');
    const lineRuleRaw: string = wmlAttrVal(el, 'lineRule');
    const lineRule: LineSpacingRule | undefined =
        lineRuleRaw === 'auto' || lineRuleRaw === 'exact' || lineRuleRaw === 'atLeast'
            ? lineRuleRaw
            : undefined;
    const beforeAutospacing: boolean = parseOnOffAttr(el, 'beforeAutospacing');
    const afterAutospacing: boolean = parseOnOffAttr(el, 'afterAutospacing');
    const beforeLines: number = parseSignedTwipsAttr(el, 'beforeLines');
    const afterLines: number = parseSignedTwipsAttr(el, 'afterLines');
    if (before !== undefined) { sp.before = before; }
    if (after !== undefined) { sp.after = after; }
    if (line !== undefined) { sp.line = line; }
    if (lineRule !== undefined) { sp.lineRule = lineRule; }
    if (beforeAutospacing !== undefined) { sp.beforeAutospacing = beforeAutospacing; }
    if (afterAutospacing !== undefined) { sp.afterAutospacing = afterAutospacing; }
    if (beforeLines !== undefined) { sp.beforeLines = beforeLines; }
    if (afterLines !== undefined) { sp.afterLines = afterLines; }
    if (spacingRecordIsEmpty(sp)) {
        return undefined;
    }
    return sp;
}

function parseTabs(el: OpenXmlElement): Tab[] {
    let ts331: any;
    const tabs: Tab[] = [];
    for (const child of elementChildren(el)) {
        if (!isWml(child, 'tab')) {
            continue;
        }
        const posRaw: string = wmlAttrVal(child, 'pos');
        // Some producers write a fractional position (`w:pos="8789.000244140625"`); Word and DocIO read it as the rounded twips value.
        const n: number = posRaw !== undefined && /^-?\d+\.?\d*$/.test(posRaw) ? Math.round(Number(posRaw)) : undefined;
        if (n === undefined) {
            continue;
        }
        const val: string = ((ts331 = wmlAttrVal(child, 'val')), ts331 != null ? ts331 : 'left');
        const tab: Tab = new Tab();
        if (val === 'clear') {
            // A clear tab keeps its position in twips as the delete position and has no position of its own.
            tab.deletePosition = n;
        } else {
            tab.justification = TAB_ALIGNMENTS.has(val) ? (val as TabJustification) : TabJustification.Left;
            tab.position = twipsToPoint(n);
        }
        const leaderRaw: string = wmlAttrVal(child, 'leader');
        if (leaderRaw !== undefined && Object.prototype.hasOwnProperty.call(TAB_LEADER_FROM_XML, leaderRaw)) {
            // eslint-disable-next-line security/detect-object-injection -- own-property check above
            tab.tabLeader = TAB_LEADER_FROM_XML[leaderRaw];
        }
        tabs.push(tab);
    }
    return tabs;
}

function parseBorderEdge(el: OpenXmlElement): ParagraphBorder | undefined {
    const styleRaw: string = wmlAttrVal(el, 'val');
    if (styleRaw === undefined) {
        return undefined;
    }
    // Known tokens match BorderStyle (BORDER_STYLES is single-sourced from the
    // page-setup BorderStyle enum). Unknown loaded ST_Border values are still
    // stored so serialize can round-trip; load never throws (ADR D9).
    const style: BorderStyle = BORDER_STYLES.has(styleRaw)
        ? styleRaw as BorderStyle
        : styleRaw as BorderStyle;
    const colorRaw: string = wmlAttrVal(el, 'color');
    const szRaw: string = wmlAttrVal(el, 'sz');
    const sz: number = szRaw !== undefined ? parseDecimalVal(szRaw) : undefined;
    const spaceRaw: string = wmlAttrVal(el, 'space');
    const space: number = spaceRaw !== undefined ? parseDecimalVal(spaceRaw) : undefined;
    const shadow: string = wmlAttrVal(el, 'shadow');
    const frame: string = wmlAttrVal(el, 'frame');
    return {
        style: style,
        ...(colorRaw !== undefined ? { color: colorRaw } : {}),
        ...(sz !== undefined ? { size: sz } : {}),
        ...(space !== undefined ? { space: space } : {}),
        ...(shadow !== undefined ? { shadow: isOn(shadow) } : {}),
        ...(frame !== undefined ? { frame: isOn(frame) } : {})
    };
}

/**
 * Whether an ST_OnOff attribute value switches the flag on.
 *
 * @param {string} value - The attribute value.
 * @returns {boolean} True for `1`, `true` or `on`.
 * @private
 */
function isOn(value: string): boolean {
    return value === '1' || value === 'true' || value === 'on';
}

function parsePBdr(el: OpenXmlElement): ParagraphBorders {
    let top: ParagraphBorder | undefined;
    let left: ParagraphBorder | undefined;
    let bottom: ParagraphBorder | undefined;
    let right: ParagraphBorder | undefined;
    let between: ParagraphBorder | undefined;
    let bar: ParagraphBorder | undefined;
    for (const child of elementChildren(el)) {
        if (!isWml(child, child.localName)) {
            continue;
        }
        const edge: ParagraphBorder = parseBorderEdge(child);
        if (edge === undefined) {
            continue;
        }
        if (child.localName === 'top') {
            top = edge;
        } else if (child.localName === 'left') {
            left = edge;
        } else if (child.localName === 'bottom') {
            bottom = edge;
        } else if (child.localName === 'right') {
            right = edge;
        } else if (child.localName === 'between') {
            between = edge;
        } else if (child.localName === 'bar') {
            bar = edge;
        }
    }
    return {
        ...(top !== undefined ? { top: top } : {}),
        ...(left !== undefined ? { left: left } : {}),
        ...(bottom !== undefined ? { bottom: bottom } : {}),
        ...(right !== undefined ? { right: right } : {}),
        ...(between !== undefined ? { between: between } : {}),
        ...(bar !== undefined ? { bar: bar } : {})
    };
}

function parseShd(el: OpenXmlElement): ParagraphShading {
    const fillRaw: string = wmlAttrVal(el, 'fill');
    const colorRaw: string = wmlAttrVal(el, 'color');
    const valRaw: string = wmlAttrVal(el, 'val');
    const pattern: ShadingPattern = valRaw !== undefined && SHADING_PATTERNS.has(valRaw)
        ? (valRaw as ShadingPattern)
        : undefined;
    return {
        ...(fillRaw !== undefined ? { fill: fillRaw } : {}),
        ...(colorRaw !== undefined ? { color: colorRaw } : {}),
        ...(pattern !== undefined ? { pattern: pattern } : {})
    };
}

function cloneFrame(frame: ParagraphFrame): ParagraphFrame {
    return { ...frame, ...(frame.unmodeled !== undefined ? { unmodeled: frame.unmodeled.slice() } : {}) };
}

function enumToken<T extends string>(values: { [key: string]: T }, raw: string | undefined): T | undefined {
    if (raw === undefined) {
        return undefined;
    }
    return objectValues(values).find((value: T): boolean => value === raw);
}

const FRAME_MODELED_ATTRIBUTES: ReadonlyArray<string> = ['w', 'h', 'hRule', 'hSpace', 'vSpace', 'wrap', 'hAnchor', 'vAnchor', 'x', 'xAlign', 'y', 'yAlign', 'anchorLock', 'dropCap', 'lines'];

function framePoints(raw: string | undefined): number | undefined {
    // The OOXML twips measures can carry a fraction; Word and DocIO read them rounded.
    return raw !== undefined && /^-?\d+\.?\d*$/.test(raw) ? twipsToPoint(Math.round(Number(raw))) : undefined;
}

/**
 * Parse `w:framePr`. Values that are not valid for their attribute are kept as unmodeled attributes, not dropped.
 *
 * @param {OpenXmlElement} el - The `w:framePr` element.
 * @returns {ParagraphFrame} The frame.
 * @private
 */
function parseFramePr(el: OpenXmlElement): ParagraphFrame {
    const frame: ParagraphFrame = {};
    const unmodeled: OpenXmlAttribute[] = [];
    for (const attribute of el.attributes) {
        if (attribute.prefix !== 'w' && attribute.prefix !== '') {
            unmodeled.push(attribute);
            continue;
        }
        const raw: string = attribute.value;
        let accepted: boolean = true;
        switch (attribute.localName) {
        case 'w': { const v: number | undefined = framePoints(raw); accepted = v !== undefined; if (accepted) { frame.width = v; } break; }
        case 'h': { const v: number | undefined = framePoints(raw); accepted = v !== undefined; if (accepted) { frame.height = v; } break; }
        case 'hRule': { const v: FrameHeightRule | undefined = enumToken(FrameHeightRule as unknown as { [k: string]: FrameHeightRule }, raw); accepted = v !== undefined; if (accepted) { frame.heightRule = v; } break; }
        case 'hSpace': { const v: number | undefined = framePoints(raw); accepted = v !== undefined; if (accepted) { frame.horizontalDistanceFromText = v; } break; }
        case 'vSpace': { const v: number | undefined = framePoints(raw); accepted = v !== undefined; if (accepted) { frame.verticalDistanceFromText = v; } break; }
        case 'wrap': { const v: FrameWrapMode | undefined = enumToken(FrameWrapMode as unknown as { [k: string]: FrameWrapMode }, raw); accepted = v !== undefined; if (accepted) { frame.wrap = v; } break; }
        case 'hAnchor': { const v: FrameHorizontalAnchor | undefined = enumToken(FrameHorizontalAnchor as unknown as { [k: string]: FrameHorizontalAnchor }, raw); accepted = v !== undefined; if (accepted) { frame.horizontalAnchor = v; } break; }
        case 'vAnchor': { const v: FrameVerticalAnchor | undefined = enumToken(FrameVerticalAnchor as unknown as { [k: string]: FrameVerticalAnchor }, raw); accepted = v !== undefined; if (accepted) { frame.verticalAnchor = v; } break; }
        case 'x': { const v: number | undefined = framePoints(raw); accepted = v !== undefined; if (accepted) { frame.x = v; } break; }
        case 'xAlign': { const v: FrameXAlignment | undefined = enumToken(FrameXAlignment as unknown as { [k: string]: FrameXAlignment }, raw); accepted = v !== undefined; if (accepted) { frame.xAlignment = v; } break; }
        case 'y': { const v: number | undefined = framePoints(raw); accepted = v !== undefined; if (accepted) { frame.y = v; } break; }
        case 'yAlign': { const v: FrameYAlignment | undefined = enumToken(FrameYAlignment as unknown as { [k: string]: FrameYAlignment }, raw); accepted = v !== undefined; if (accepted) { frame.yAlignment = v; } break; }
        case 'anchorLock': { const on: boolean = raw === '1' || raw === 'true' || raw === 'on'; accepted = on || raw === '0' || raw === 'false' || raw === 'off'; if (accepted) { frame.lockAnchor = on; } break; }
        case 'dropCap': { const v: DropCapType | undefined = enumToken(DropCapType as unknown as { [k: string]: DropCapType }, raw); accepted = v !== undefined; if (accepted) { frame.dropCap = v; } break; }
        case 'lines': { accepted = /^\d+$/.test(raw); if (accepted) { frame.dropCapLines = Number(raw); } break; }
        default: accepted = false;
        }
        if (!accepted) {
            unmodeled.push(attribute);
        }
    }
    if (unmodeled.length > 0) {
        frame.unmodeled = unmodeled;
    }
    // Children of w:framePr do not exist in the schema; nothing to keep.
    return frame;
}

function serializeFramePr(frame: ParagraphFrame): OpenXmlElement {
    const attrs: ReturnType<typeof wmlAttr>[] = [];
    const twips: (n: number) => string = (n: number): string => String(pointToTwips(n));
    if (frame.dropCap !== undefined) { attrs.push(wmlAttr('dropCap', frame.dropCap)); }
    if (frame.dropCapLines !== undefined) { attrs.push(wmlAttr('lines', String(frame.dropCapLines))); }
    if (frame.width !== undefined) { attrs.push(wmlAttr('w', twips(frame.width))); }
    if (frame.height !== undefined) { attrs.push(wmlAttr('h', twips(frame.height))); }
    if (frame.heightRule !== undefined) { attrs.push(wmlAttr('hRule', frame.heightRule)); }
    if (frame.horizontalDistanceFromText !== undefined) { attrs.push(wmlAttr('hSpace', twips(frame.horizontalDistanceFromText))); }
    if (frame.verticalDistanceFromText !== undefined) { attrs.push(wmlAttr('vSpace', twips(frame.verticalDistanceFromText))); }
    if (frame.wrap !== undefined) { attrs.push(wmlAttr('wrap', frame.wrap)); }
    if (frame.horizontalAnchor !== undefined) { attrs.push(wmlAttr('hAnchor', frame.horizontalAnchor)); }
    if (frame.verticalAnchor !== undefined) { attrs.push(wmlAttr('vAnchor', frame.verticalAnchor)); }
    if (frame.x !== undefined) { attrs.push(wmlAttr('x', twips(frame.x))); }
    if (frame.xAlignment !== undefined) { attrs.push(wmlAttr('xAlign', frame.xAlignment)); }
    if (frame.y !== undefined) { attrs.push(wmlAttr('y', twips(frame.y))); }
    if (frame.yAlignment !== undefined) { attrs.push(wmlAttr('yAlign', frame.yAlignment)); }
    if (frame.lockAnchor !== undefined) { attrs.push(wmlAttr('anchorLock', serializeOnOffAttr(frame.lockAnchor))); }
    return wmlElement('framePr', { attributes: [...attrs, ...(frame.unmodeled !== undefined ? frame.unmodeled : [])] });
}

function serializeOnOffAttr(value: boolean): string {
    return value ? '1' : '0';
}

/**
 * Parse `w:pPr` children into a {@link ParagraphFormatSnapshot}.
 * Invalid / unmodeled markup is parked in `pPrExtra` (never throws on load).
 * Does not consume `pStyle` / `numPr` / `rPr` / `sectPr` — callers handle those.
 *
 * @param {OpenXmlElement} pPrElement - The p pr element.
 * @returns {ParagraphFormatSnapshot} The result.
 * @private
 */
export function parseParagraphFormat(pPrElement: OpenXmlElement): ParagraphFormatSnapshot {
    const snap: ParagraphFormatSnapshot = emptyParagraphFormatSnapshot();
    const pPrExtra: OpenXmlElement[] = [];

    for (const prop of elementChildren(pPrElement)) {
        // Paragraph-owned children — skip (caller already handled, or ignore if orphan).
        if (isWml(prop, 'pStyle') || isWml(prop, 'numPr') || isWml(prop, 'rPr') || isWml(prop, 'sectPr')) {
            continue;
        }
        if (!isWml(prop, prop.localName)) {
            pPrExtra.push(prop);
            continue;
        }
        if (PPR_EXTRA_ONLY.has(prop.localName)) {
            pPrExtra.push(prop);
            continue;
        }
        // D5: foreign non-schema `w:suppressHyphenation` parks; never models.
        if (prop.localName === 'suppressHyphenation') {
            pPrExtra.push(prop);
            continue;
        }
        if (!MODELED_PPR.has(prop.localName)) {
            pPrExtra.push(prop);
            continue;
        }
        if (prop.localName === 'jc') {
            snap.jcRaw = wValAttribute(prop);
            continue;
        }
        if (prop.localName === 'outlineLvl') {
            const raw: string = wValAttribute(prop);
            if (raw !== undefined && /^-?\d+$/.test(raw)) {
                snap.outlineLevelValue = Number.parseInt(raw, 10);
            } else {
                pPrExtra.push(prop);
            }
            continue;
        }
        if (prop.localName === 'ind') {
            const parsed: ParagraphIndentsRecord = parseIndentsRecord(prop);
            if (parsed === undefined) {
                pPrExtra.push(prop);
            } else {
                snap.indentsValue = parsed;
            }
            continue;
        }
        if (prop.localName === 'spacing') {
            const parsed: ParagraphSpacingRecord = parseSpacingRecord(prop);
            if (parsed === undefined) {
                pPrExtra.push(prop);
            } else {
                snap.spacingValue = parsed;
            }
            continue;
        }
        if (prop.localName === 'tabs') {
            snap.tabsValue = parseTabs(prop);
            continue;
        }
        if (prop.localName === 'pBdr') {
            snap.bordersValue = parsePBdr(prop);
            continue;
        }
        if (prop.localName === 'shd') {
            snap.shadingValue = parseShd(prop);
            continue;
        }
        if (prop.localName === 'framePr') {
            snap.frameValue = parseFramePr(prop);
            continue;
        }
        if (prop.localName === 'textDirection') {
            const raw: string = wValAttribute(prop);
            if (raw === undefined) {
                pPrExtra.push(prop);
                continue;
            }
            if (TEXT_DIRECTIONS.has(raw)) {
                snap.textDirectionValue = raw as ParagraphTextDirection;
                snap.textDirectionRaw = undefined;
            } else {
                // Unknown token: keep raw for RT; typed getter returns undefined.
                snap.textDirectionValue = undefined;
                snap.textDirectionRaw = raw;
            }
            continue;
        }
        if (prop.localName === 'textAlignment') {
            const raw: string = wValAttribute(prop);
            if (raw === undefined) {
                pPrExtra.push(prop);
                continue;
            }
            if (BASELINE_ALIGNMENTS.has(raw)) {
                snap.baselineAlignmentValue = raw as BaselineAlignment;
                snap.baselineAlignmentRaw = undefined;
            } else {
                snap.baselineAlignmentValue = undefined;
                snap.baselineAlignmentRaw = raw;
            }
            continue;
        }

        const flag: boolean = parseOnOff(prop);
        if (flag === undefined) {
            pPrExtra.push(prop);
            continue;
        }
        if (prop.localName === 'keepNext') {
            snap.keepNextValue = flag;
        } else if (prop.localName === 'keepLines') {
            snap.keepLinesValue = flag;
        } else if (prop.localName === 'pageBreakBefore') {
            snap.pageBreakBeforeValue = flag;
        } else if (prop.localName === 'widowControl') {
            snap.widowControlValue = flag;
        } else if (prop.localName === 'bidi') {
            snap.bidiValue = flag;
        } else if (prop.localName === 'suppressLineNumbers') {
            snap.suppressLineNumbersValue = flag;
        } else if (prop.localName === 'suppressAutoHyphens') {
            snap.suppressAutoHyphensValue = flag;
        } else if (prop.localName === 'contextualSpacing') {
            snap.contextualSpacingValue = flag;
        } else if (prop.localName === 'adjustRightInd') {
            snap.adjustRightIndentValue = flag;
        } else if (prop.localName === 'overflowPunct') {
            snap.overflowPunctuationValue = flag;
        } else if (prop.localName === 'autoSpaceDE') {
            snap.autoSpaceDEValue = flag;
        } else if (prop.localName === 'autoSpaceDN') {
            snap.autoSpaceDNValue = flag;
        } else if (prop.localName === 'snapToGrid') {
            snap.snapToGridValue = flag;
        } else if (prop.localName === 'wordWrap') {
            snap.wordWrapValue = flag;
        } else if (prop.localName === 'mirrorIndents') {
            snap.mirrorIndentsValue = flag;
        } else if (prop.localName === 'kinsoku') {
            snap.kinsokuValue = flag;
        } else if (prop.localName === 'topLinePunct') {
            snap.topLinePunctuationValue = flag;
        } else {
            pPrExtra.push(prop);
        }
    }

    snap.pPrExtra = pPrExtra;
    return snap;
}

// ---------------------------------------------------------------------------
// Serialize helpers (wire units)
// ---------------------------------------------------------------------------

function pushOnOff(children: OpenXmlElement[], localName: string, value: boolean | undefined): void {
    if (value === undefined) {
        return;
    }
    children.push(serializeOnOff(localName, value));
}

function pushParkedNamed(
    children: OpenXmlElement[],
    remaining: OpenXmlElement[],
    localName: string
): OpenXmlElement[] {
    const kept: OpenXmlElement[] = [];
    for (const element of remaining) {
        if (isWml(element, localName)) {
            children.push(element);
        } else {
            kept.push(element);
        }
    }
    return kept;
}

/**
 * Serialize wire-twips indents record → `w:ind`.
 * D2: authored `left`/`right` plus any RT `start`/`end`/`*Chars` slots.
 *
 * @param {ParagraphIndentsRecord} ind - The ind.
 * @returns {OpenXmlElement} The result.
 * @private
 */
export function serializeIndentsRecord(ind: ParagraphIndentsRecord): OpenXmlElement {
    const attrs: ReturnType<typeof wmlAttr>[] = [];
    if (ind.left !== undefined) {
        attrs.push(wmlAttr('left', String(ind.left)));
    }
    if (ind.right !== undefined) {
        attrs.push(wmlAttr('right', String(ind.right)));
    }
    if (ind.start !== undefined) {
        attrs.push(wmlAttr('start', String(ind.start)));
    }
    if (ind.end !== undefined) {
        attrs.push(wmlAttr('end', String(ind.end)));
    }
    if (ind.hanging !== undefined) {
        attrs.push(wmlAttr('hanging', String(ind.hanging)));
    }
    if (ind.firstLine !== undefined) {
        attrs.push(wmlAttr('firstLine', String(ind.firstLine)));
    }
    if (ind.leftChars !== undefined) {
        attrs.push(wmlAttr('leftChars', String(ind.leftChars)));
    }
    if (ind.rightChars !== undefined) {
        attrs.push(wmlAttr('rightChars', String(ind.rightChars)));
    }
    if (ind.firstLineChars !== undefined) {
        attrs.push(wmlAttr('firstLineChars', String(ind.firstLineChars)));
    }
    if (ind.hangingChars !== undefined) {
        attrs.push(wmlAttr('hangingChars', String(ind.hangingChars)));
    }
    return wmlElement('ind', { attributes: attrs });
}

/**
 * Serialize wire-unit spacing record → `w:spacing`.
 *
 * @param {ParagraphSpacingRecord} sp - The sp.
 * @returns {OpenXmlElement} The result.
 * @private
 */
export function serializeSpacingRecord(sp: ParagraphSpacingRecord): OpenXmlElement {
    const attrs: ReturnType<typeof wmlAttr>[] = [];
    if (sp.before !== undefined) {
        attrs.push(wmlAttr('before', String(sp.before)));
    }
    if (sp.after !== undefined) {
        attrs.push(wmlAttr('after', String(sp.after)));
    }
    if (sp.beforeLines !== undefined) {
        attrs.push(wmlAttr('beforeLines', String(sp.beforeLines)));
    }
    if (sp.afterLines !== undefined) {
        attrs.push(wmlAttr('afterLines', String(sp.afterLines)));
    }
    if (sp.line !== undefined) {
        attrs.push(wmlAttr('line', String(sp.line)));
        // Schema default is auto; emit explicitly so consumers do not have to
        // apply the XSD default when @line is present without @lineRule.
        attrs.push(wmlAttr('lineRule', sp.lineRule !== undefined ? sp.lineRule : 'auto'));
    } else if (sp.lineRule !== undefined) {
        attrs.push(wmlAttr('lineRule', sp.lineRule));
    }
    if (sp.beforeAutospacing !== undefined) {
        attrs.push(wmlAttr('beforeAutospacing', sp.beforeAutospacing ? '1' : '0'));
    }
    if (sp.afterAutospacing !== undefined) {
        attrs.push(wmlAttr('afterAutospacing', sp.afterAutospacing ? '1' : '0'));
    }
    return wmlElement('spacing', { attributes: attrs });
}

function serializeTabs(tabs: Tab[]): OpenXmlElement {
    const children: OpenXmlElement[] = tabs.map(function (tab: Tab): OpenXmlElement {
        const clear: boolean = tab.isClearTab();
        const attrs: ReturnType<typeof wmlAttr>[] = [
            wmlAttr('val', clear ? 'clear' : tab.justification),
            wmlAttr('pos', String(clear ? Math.round(tab.deletePosition) : pointToTwips(tab.position)))
        ];
        if (tab.tabLeader !== TabLeader.NoLeader) {
            attrs.push(wmlAttr('leader', tabLeaderToXml(tab.tabLeader)));
        }
        return wmlElement('tab', { attributes: attrs });
    });
    return wmlElement('tabs', { children: children });
}

function serializeBorderEdge(localName: string, edge: ParagraphBorder): OpenXmlElement {
    const attrs: ReturnType<typeof wmlAttr>[] = [wmlAttr('val', edge.style)];
    if (edge.color !== undefined) {
        attrs.push(wmlAttr('color', edge.color));
    }
    if (edge.size !== undefined) {
        attrs.push(wmlAttr('sz', String(edge.size)));
    }
    if (edge.space !== undefined) {
        attrs.push(wmlAttr('space', String(edge.space)));
    }
    if (edge.shadow !== undefined) {
        attrs.push(wmlAttr('shadow', edge.shadow ? '1' : '0'));
    }
    if (edge.frame !== undefined) {
        attrs.push(wmlAttr('frame', edge.frame ? '1' : '0'));
    }
    return wmlElement(localName, { attributes: attrs });
}

function serializePBdr(borders: ParagraphBorders): OpenXmlElement {
    const children: OpenXmlElement[] = [];
    if (borders.top !== undefined) {
        children.push(serializeBorderEdge('top', borders.top));
    }
    if (borders.left !== undefined) {
        children.push(serializeBorderEdge('left', borders.left));
    }
    if (borders.bottom !== undefined) {
        children.push(serializeBorderEdge('bottom', borders.bottom));
    }
    if (borders.right !== undefined) {
        children.push(serializeBorderEdge('right', borders.right));
    }
    if (borders.between !== undefined) {
        children.push(serializeBorderEdge('between', borders.between));
    }
    if (borders.bar !== undefined) {
        children.push(serializeBorderEdge('bar', borders.bar));
    }
    return wmlElement('pBdr', { children: children });
}

function serializeShd(shd: ParagraphShading): OpenXmlElement {
    const attrs: ReturnType<typeof wmlAttr>[] = [];
    if (shd.pattern !== undefined) {
        attrs.push(wmlAttr('val', shd.pattern));
    }
    if (shd.color !== undefined) {
        attrs.push(wmlAttr('color', shd.color));
    }
    if (shd.fill !== undefined) {
        attrs.push(wmlAttr('fill', shd.fill));
    }
    return wmlElement('shd', { attributes: attrs });
}

/**
 * Materialize format-owned `w:pPr` children in CT_PPrBase / CT_PPr order.
 * Inject optional paragraph-owned `numPr` / `sectPr` at schema positions.
 * D5: never emits `w:suppressHyphenation` from typed state.
 *
 * @param {ParagraphFormatSnapshot} snap - The snap.
 * @param {ParagraphPPrInject} inject - The inject.
 * @returns {OpenXmlElement[]} The result.
 * @private
 */
export function buildPPrChildrenFromSnapshot(
    snap: ParagraphFormatSnapshot,
    inject?: ParagraphPPrInject
): OpenXmlElement[] {
    const children: OpenXmlElement[] = [];
    let remaining: OpenXmlElement[] = snap.pPrExtra.slice();

    pushOnOff(children, 'keepNext', snap.keepNextValue);
    pushOnOff(children, 'keepLines', snap.keepLinesValue);
    pushOnOff(children, 'pageBreakBefore', snap.pageBreakBeforeValue);
    if (snap.frameValue !== undefined) {
        children.push(serializeFramePr(snap.frameValue));
    }
    pushOnOff(children, 'widowControl', snap.widowControlValue);

    if (inject !== undefined && inject.numPr !== undefined) {
        children.push(inject.numPr);
    }

    pushOnOff(children, 'suppressLineNumbers', snap.suppressLineNumbersValue);

    if (snap.bordersValue !== undefined) {
        children.push(serializePBdr(snap.bordersValue));
    }
    if (snap.shadingValue !== undefined && shadingHasEntries(snap.shadingValue)) {
        children.push(serializeShd(snap.shadingValue));
    }
    if (snap.tabsValue !== undefined && snap.tabsValue.length > 0) {
        children.push(serializeTabs(snap.tabsValue));
    }

    // D5: only schema `w:suppressAutoHyphens` — never author-emit suppressHyphenation.
    pushOnOff(children, 'suppressAutoHyphens', snap.suppressAutoHyphensValue);
    pushOnOff(children, 'kinsoku', snap.kinsokuValue);
    pushOnOff(children, 'wordWrap', snap.wordWrapValue);
    pushOnOff(children, 'overflowPunct', snap.overflowPunctuationValue);
    pushOnOff(children, 'topLinePunct', snap.topLinePunctuationValue);
    pushOnOff(children, 'autoSpaceDE', snap.autoSpaceDEValue);
    pushOnOff(children, 'autoSpaceDN', snap.autoSpaceDNValue);
    pushOnOff(children, 'bidi', snap.bidiValue);
    pushOnOff(children, 'adjustRightInd', snap.adjustRightIndentValue);
    pushOnOff(children, 'snapToGrid', snap.snapToGridValue);

    if (snap.spacingValue !== undefined && !spacingRecordIsEmpty(snap.spacingValue)) {
        children.push(serializeSpacingRecord(snap.spacingValue));
    }
    if (snap.indentsValue !== undefined && !indentsRecordIsEmpty(snap.indentsValue)) {
        children.push(serializeIndentsRecord(snap.indentsValue));
    }

    pushOnOff(children, 'contextualSpacing', snap.contextualSpacingValue);
    pushOnOff(children, 'mirrorIndents', snap.mirrorIndentsValue);
    remaining = pushParkedNamed(children, remaining, 'suppressOverlap');

    if (snap.jcRaw !== undefined) {
        children.push(wmlElement('jc', { attributes: [wmlAttr('val', snap.jcRaw)] }));
    }

    // Prefer typed token; else raw unknown for RT.
    if (snap.textDirectionValue !== undefined) {
        children.push(wmlElement('textDirection', {
            attributes: [wmlAttr('val', snap.textDirectionValue)]
        }));
    } else if (snap.textDirectionRaw !== undefined) {
        children.push(wmlElement('textDirection', {
            attributes: [wmlAttr('val', snap.textDirectionRaw)]
        }));
    }

    if (snap.baselineAlignmentValue !== undefined) {
        children.push(wmlElement('textAlignment', {
            attributes: [wmlAttr('val', snap.baselineAlignmentValue)]
        }));
    } else if (snap.baselineAlignmentRaw !== undefined) {
        children.push(wmlElement('textAlignment', {
            attributes: [wmlAttr('val', snap.baselineAlignmentRaw)]
        }));
    }

    remaining = pushParkedNamed(children, remaining, 'textboxTightWrap');
    remaining = pushParkedNamed(children, remaining, 'divId');
    remaining = pushParkedNamed(children, remaining, 'cnfStyle');

    if (snap.outlineLevelValue !== undefined) {
        children.push(wmlElement('outlineLvl', {
            attributes: [wmlAttr('val', String(snap.outlineLevelValue))]
        }));
    }

    // Mark rPr is paragraph-owned (breakCharacterFormat); inject replaces parking.
    if (inject !== undefined && inject.rPr !== undefined) {
        children.push(inject.rPr);
    }

    if (inject !== undefined && inject.sectPr !== undefined) {
        children.push(inject.sectPr);
    }

    remaining = pushParkedNamed(children, remaining, 'pPrChange');

    // Any remaining parked / unknown / foreign (incl. suppressHyphenation if still present) at end.
    for (const element of remaining) {
        children.push(element);
    }

    return inPPrSchemaOrder(children);
}

/** `CT_PPr` child order; parked elements are slotted into it so the output stays schema-valid. */
const PPR_SCHEMA_ORDER: ReadonlyArray<string> = ['pStyle', 'keepNext', 'keepLines', 'pageBreakBefore', 'framePr', 'widowControl',
    'numPr', 'suppressLineNumbers', 'pBdr', 'shd', 'tabs', 'suppressAutoHyphens', 'kinsoku', 'wordWrap', 'overflowPunct',
    'topLinePunct', 'autoSpaceDE', 'autoSpaceDN', 'bidi', 'adjustRightInd', 'snapToGrid', 'spacing', 'ind', 'contextualSpacing',
    'mirrorIndents', 'suppressOverlap', 'jc', 'textDirection', 'textAlignment', 'textboxTightWrap', 'outlineLvl', 'divId',
    'cnfStyle', 'rPr', 'sectPr', 'pPrChange'];

/**
 * Stable-sorts `w:pPr` children into schema order; unknown (foreign) children keep their relative place at the end.
 *
 * @param {OpenXmlElement[]} children - The children.
 * @returns {OpenXmlElement[]} The children in schema order.
 * @private
 */
function inPPrSchemaOrder(children: OpenXmlElement[]): OpenXmlElement[] {
    const rank: (el: OpenXmlElement) => number = (el: OpenXmlElement): number => {
        const at: number = PPR_SCHEMA_ORDER.indexOf(el.localName);
        return at < 0 ? PPR_SCHEMA_ORDER.length : at;
    };
    return children
        .map((el: OpenXmlElement, at: number) => ({ el: el, at: at }))
        .sort((a: { el: OpenXmlElement; at: number }, b: { el: OpenXmlElement; at: number }) =>
            (rank(a.el) - rank(b.el)) || (a.at - b.at))
        .map((entry: { el: OpenXmlElement; at: number }) => entry.el);
}

// ---------------------------------------------------------------------------
// Styles-surface helpers (points bags + lineSpacing alias) — shared codecs
// ---------------------------------------------------------------------------

/**
 * Wire `w:spacing` → public points {@link ParagraphSpacing} with `lineSpacing` key.
 * Used by the styles feature; preserves prior payload shape.
 *
 * @param {OpenXmlElement} el - The el.
 * @returns {ParagraphSpacing | undefined} The result.
 * @private
 */
export function parseParagraphSpacingPoints(el: OpenXmlElement): ParagraphSpacing | undefined {
    if (!isWml(el, 'spacing')) {
        return undefined;
    }
    const record: ParagraphSpacingRecord = parseSpacingRecord(el);
    if (record === undefined) {
        return undefined;
    }
    // Styles surface historically omitted autospacing / *Lines; keep that shape.
    if (record.before === undefined
        && record.after === undefined
        && record.line === undefined
        && record.lineRule === undefined) {
        return undefined;
    }
    return {
        ...(record.before !== undefined ? { before: twipsToPoint(record.before) } : {}),
        ...(record.after !== undefined ? { after: twipsToPoint(record.after) } : {}),
        ...(record.line !== undefined ? { lineSpacing: twipsToPoint(record.line) } : {}),
        ...(record.lineRule !== undefined ? { lineRule: record.lineRule } : {})
    };
}

/**
 * Wire `w:ind` → public points {@link ParagraphIndentation}.
 *
 * @param {OpenXmlElement} el - The el.
 * @returns {ParagraphIndentation | undefined} The result.
 * @private
 */
export function parseParagraphIndentationPoints(el: OpenXmlElement): ParagraphIndentation | undefined {
    if (!isWml(el, 'ind')) {
        return undefined;
    }
    const record: ParagraphIndentsRecord = parseIndentsRecord(el);
    if (record === undefined) {
        return undefined;
    }
    // Styles surface: physical left/right only (matches prior codec).
    const left: number = record.left !== undefined
        ? twipsToPoint(record.left)
        : undefined;
    const right: number = record.right !== undefined
        ? twipsToPoint(record.right)
        : undefined;
    if (left === undefined && right === undefined
        && record.firstLine === undefined && record.hanging === undefined) {
        return undefined;
    }
    return {
        ...(left !== undefined ? { left: left } : {}),
        ...(right !== undefined ? { right: right } : {}),
        ...(record.firstLine !== undefined ? { firstLine: twipsToPoint(record.firstLine) } : {}),
        ...(record.hanging !== undefined ? { hanging: twipsToPoint(record.hanging) } : {})
    };
}

/**
 * Points {@link ParagraphSpacing} → `w:spacing` (styles `lineSpacing` key).
 *
 * @param {ParagraphSpacing} spacing - The spacing.
 * @returns {OpenXmlElement} The result.
 * @private
 */
export function serializeParagraphSpacingPoints(spacing: ParagraphSpacing): OpenXmlElement {
    const record: ParagraphSpacingRecord = {};
    if (spacing.before !== undefined) {
        record.before = pointToTwips(spacing.before);
    }
    if (spacing.after !== undefined) {
        record.after = pointToTwips(spacing.after);
    }
    const line: number = spacing.lineSpacing !== undefined
        ? spacing.lineSpacing
        : spacing.line;
    if (line !== undefined) {
        record.line = pointToTwips(line);
    }
    if (spacing.lineRule !== undefined) {
        record.lineRule = spacing.lineRule;
    }
    if (spacing.beforeAutospacing !== undefined) {
        record.beforeAutospacing = spacing.beforeAutospacing;
    }
    if (spacing.afterAutospacing !== undefined) {
        record.afterAutospacing = spacing.afterAutospacing;
    }
    return serializeSpacingRecord(record);
}

/**
 * Points {@link ParagraphIndentation} → `w:ind` (D2 left/right spellings).
 *
 * @param {ParagraphIndentation} indentation - The indentation.
 * @returns {OpenXmlElement} The result.
 * @private
 */
export function serializeParagraphIndentationPoints(indentation: ParagraphIndentation): OpenXmlElement {
    const record: ParagraphIndentsRecord = {};
    if (indentation.left !== undefined) {
        record.left = pointToTwips(indentation.left);
    }
    if (indentation.right !== undefined) {
        record.right = pointToTwips(indentation.right);
    }
    if (indentation.firstLine !== undefined) {
        record.firstLine = pointToTwips(indentation.firstLine);
    }
    if (indentation.hanging !== undefined) {
        record.hanging = pointToTwips(indentation.hanging);
    }
    return serializeIndentsRecord(record);
}
