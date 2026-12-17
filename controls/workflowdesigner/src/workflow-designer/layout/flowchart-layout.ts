import { Diagram } from '@syncfusion/ej2-diagrams';
import { WorkflowCanvasSettingsModel } from '../models/workflow-settings-model';
import { WorkflowStep } from '../models/workflow-step';
import { DiagramMapper } from '../mapping/diagram-mapper';

type LayoutCallback = () => void;

/**
 * Runs the internal Syncfusion flowchart layout and writes positions back.
 *
 * @private
 */
export class ComplexHierarchicalTreeLayout {
    private readonly diagram: Diagram;
    private readonly mapper: DiagramMapper;

    /**
     * Creates a flowchart layout service.
     *
     * @param {Diagram} diagram - The Diagram instance to lay out.
     * @param {DiagramMapper} mapper - The mapper used to synchronize positions.
     * @private
     */
    public constructor(diagram: Diagram, mapper: DiagramMapper) {
        this.diagram = diagram;
        this.mapper = mapper;
    }

    /**
     * Runs flowchart layout when enabled and synchronizes executable positions.
     *
     * @param {WorkflowStep[]} steps - Public executable workflow steps.
     * @param {WorkflowCanvasSettingsModel} settings - Public workflow settings.
     * @param {LayoutCallback} [callback] - Invoked after a layout actually completes.
     * @param {boolean} [doLayout=true] - Whether to arrange the diagram automatically.
     * @returns {boolean} `true` when layout ran; otherwise `false`.
     * @private
     */
    public run(
        steps: WorkflowStep[],
        settings: WorkflowCanvasSettingsModel,
        callback?: LayoutCallback,
        doLayout: boolean = true
    ): boolean {
        this.diagram.protectPropertyChange(true);
        this.mapper.markStickyNotesExcluded();
        this.diagram.protectPropertyChange(false);
        if (doLayout) {
            this.diagram.doLayout();
        }
        this.diagram.fitToPage();
        this.mapper.syncPositionsFromDiagram(steps);
        if (callback) {
            callback();
        }
        return true;
    }

}
