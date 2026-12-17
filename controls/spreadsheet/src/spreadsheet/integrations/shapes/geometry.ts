import {
    RectanglePathGenerator,
    RoundedRectanglePathGenerator,
    EllipsePathGenerator,
    SnipSingleCornerRectanglePathGenerator,
    SnipSameSideCornerRectanglePathGenerator,
    SnipDiagonalCornerRectanglePathGenerator,
    SnipAndRoundSingleCornerRectanglePathGenerator,
    RoundSingleCornerRectanglePathGenerator,
    RoundSameSideCornerRectanglePathGenerator,
    RoundDiagonalCornerRectanglePathGenerator,
    DiamondPathGenerator,
    ParallelogramPathGenerator,
    TrapezoidPathGenerator,
    PentagonPathGenerator,
    HexagonPathGenerator,
    HeptagonPathGenerator,
    OctagonPathGenerator,
    DecagonPathGenerator,
    DodecagonPathGenerator,
    FramePathGenerator,
    HalfFramePathGenerator,
    PiePathGenerator,
    TeardropPathGenerator,
    ChordPathGenerator,
    CrossPathGenerator,
    HollowCirclePathGenerator,
    HeartPathGenerator,
    RightArrowPathGenerator,
    LeftArrowPathGenerator,
    UpArrowPathGenerator,
    DownArrowPathGenerator,
    LeftRightArrowPathGenerator,
    UpDownArrowPathGenerator,
    QuadArrowPathGenerator,
    NotchedRightArrowPathGenerator,
    StripedRightArrowPathGenerator,
    HomePlatePathGenerator,
    ChevronPathGenerator,
    RightArrowCalloutPathGenerator,
    LeftArrowCalloutPathGenerator,
    UpArrowCalloutPathGenerator,
    DownArrowCalloutPathGenerator,
    PlusPathGenerator,
    MinusPathGenerator,
    MultiplyPathGenerator,
    DivisionPathGenerator,
    EqualPathGenerator,
    Star4PathGenerator,
    Star5PathGenerator,
    Star6PathGenerator,
    Star7PathGenerator,
    Star8PathGenerator,
    Star10PathGenerator,
    Star12PathGenerator,
    Star16PathGenerator,
    Star24PathGenerator,
    Star32PathGenerator,
    RectangularCalloutPathGenerator,
    RoundedRectangularCalloutPathGenerator,
    FlowchartProcessPathGenerator,
    FlowchartDecisionPathGenerator,
    FlowchartDataPathGenerator,
    FlowchartTerminatorPathGenerator,
    FlowchartConnectorPathGenerator,
    FlowchartOffPageConnectorPathGenerator,
    FlowchartDelayPathGenerator
} from './shape-renderer';

/**
 * Interface for shape path generators.
 */
export interface ShapePathGenerator {
    /**
     * Generate SVG path for a shape.
     *
     * @param {number} width - Width of the shape.
     * @param {number} height - Height of the shape.
     * @param {number[]} adjustments - Optional adjustment values.
     * @returns {string} SVG path data.
     */
    getPath(width: number, height: number, adjustments?: number[]): string;
}

export class ShapeGeometryEngine {

    /**
     * Get path generator for a specific shape type.
     *
     * @param {string} shapeType - Type of shape.
     * @returns {ShapePathGenerator} Path generator for the shape type.
     */
    public static getPathGenerator(shapeType: string): ShapePathGenerator | null {
        switch (shapeType) {
        case 'Rect':
            return new RectanglePathGenerator();
        case 'RoundRect':
            return new RoundedRectanglePathGenerator();
        case 'Snip1Rect':
            return new SnipSingleCornerRectanglePathGenerator();
        case 'Snip2SameRect':
            return new SnipSameSideCornerRectanglePathGenerator();
        case 'Snip2DiagRect':
            return new SnipDiagonalCornerRectanglePathGenerator();
        case 'SnipRoundRect':
            return new SnipAndRoundSingleCornerRectanglePathGenerator();
        case 'Round1Rect':
            return new RoundSingleCornerRectanglePathGenerator();
        case 'Round2SameRect':
            return new RoundSameSideCornerRectanglePathGenerator();
        case 'Round2DiagRect':
            return new RoundDiagonalCornerRectanglePathGenerator();
        case 'TextBox':
            return new RectanglePathGenerator();
        case 'Ellipse':
            return new EllipsePathGenerator();
        case 'Diamond':
            return new DiamondPathGenerator();
        case 'Parallelogram':
            return new ParallelogramPathGenerator();
        case 'Trapezoid':
            return new TrapezoidPathGenerator();
        case 'Pentagon':
            return new PentagonPathGenerator();
        case 'Hexagon':
            return new HexagonPathGenerator();
        case 'Heptagon':
            return new HeptagonPathGenerator();
        case 'Octagon':
            return new OctagonPathGenerator();
        case 'Decagon':
            return new DecagonPathGenerator();
        case 'Dodecagon':
            return new DodecagonPathGenerator();
        case 'Frame':
            return new FramePathGenerator();
        case 'HalfFrame':
            return new HalfFramePathGenerator();
        case 'Pie':
            return new PiePathGenerator();
        case 'Teardrop':
            return new TeardropPathGenerator();
        case 'Chord':
            return new ChordPathGenerator();
        case 'Plus':
            return new CrossPathGenerator();
        case 'Donut':
            return new HollowCirclePathGenerator();
        case 'Heart':
            return new HeartPathGenerator();
        case 'RightArrow':
            return new RightArrowPathGenerator();
        case 'LeftArrow':
            return new LeftArrowPathGenerator();
        case 'UpArrow':
            return new UpArrowPathGenerator();
        case 'DownArrow':
            return new DownArrowPathGenerator();
        case 'LeftRightArrow':
            return new LeftRightArrowPathGenerator();
        case 'UpDownArrow':
            return new UpDownArrowPathGenerator();
        case 'QuadArrow':
            return new QuadArrowPathGenerator();
        case 'NotchedRightArrow':
            return new NotchedRightArrowPathGenerator();
        case 'StripedRightArrow':
            return new StripedRightArrowPathGenerator();
        case 'HomePlate':
            return new HomePlatePathGenerator();
        case 'Chevron':
            return new ChevronPathGenerator();
        case 'RightArrowCallout':
            return new RightArrowCalloutPathGenerator();
        case 'LeftArrowCallout':
            return new LeftArrowCalloutPathGenerator();
        case 'UpArrowCallout':
            return new UpArrowCalloutPathGenerator();
        case 'DownArrowCallout':
            return new DownArrowCalloutPathGenerator();
        case 'MathPlus':
            return new PlusPathGenerator();
        case 'MathMinus':
            return new MinusPathGenerator();
        case 'MathMultiply':
            return new MultiplyPathGenerator();
        case 'MathDivide':
            return new DivisionPathGenerator();
        case 'MathEqual':
            return new EqualPathGenerator();
        case 'Star4':
            return new Star4PathGenerator();
        case 'Star5':
            return new Star5PathGenerator();
        case 'Star6':
            return new Star6PathGenerator();
        case 'Star7':
            return new Star7PathGenerator();
        case 'Star8':
            return new Star8PathGenerator();
        case 'Star10':
            return new Star10PathGenerator();
        case 'Star12':
            return new Star12PathGenerator();
        case 'Star16':
            return new Star16PathGenerator();
        case 'Star24':
            return new Star24PathGenerator();
        case 'Star32':
            return new Star32PathGenerator();
        case 'WedgeRectCallout':
            return new RectangularCalloutPathGenerator();
        case 'WedgeRoundRectCallout':
            return new RoundedRectangularCalloutPathGenerator();
        case 'FlowChartProcess':
            return new FlowchartProcessPathGenerator();
        case 'FlowChartAlternateProcess':
            return new RoundedRectanglePathGenerator();
        case 'FlowChartDecision':
            return new FlowchartDecisionPathGenerator();
        case 'FlowChartInputOutput':
            return new FlowchartDataPathGenerator();
        case 'FlowChartTerminator':
            return new FlowchartTerminatorPathGenerator();
        case 'FlowChartConnector':
            return new FlowchartConnectorPathGenerator();
        case 'FlowChartOffpageConnector':
            return new FlowchartOffPageConnectorPathGenerator();
        case 'FlowChartDelay':
            return new FlowchartDelayPathGenerator();
        default:
            return null;
        }
    }
}
