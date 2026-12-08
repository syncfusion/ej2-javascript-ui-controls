import { ChildProperty, Property } from '@syncfusion/ej2-base';
import { WebMcpTool } from '../base/interface';

/**
 * Configures WebMCP integration for this component instance.
 * Consumed by `WebMcpRibbon` (when injected) at init time.
 * Requires `enableWebMcp === true` to take effect.
 */
export class RibbonWebMcpSettings extends ChildProperty<RibbonWebMcpSettings> {
    /**
     * Prefix used when registering WebMCP tool names so multiple instances can be differentiated
     * by the host. The registered tool name becomes `${name}_${toolName}`.
     * If null, undefined, or an empty/whitespace-only string, falls through to `parent.element.id`
     * then `getUniqueID('ribbon')`.
     *
     * @default null
     */
    @Property(null)
    public name: string;

    /**
     * Tool selection: non-empty `string[]` = allowlist of default-tool names; non-empty
     * `WebMcpTool[]` = custom tools; null = all default tools.
     * Custom tools REPLACE the defaults.
     *
     * @default null
     */
    @Property(null)
    public tools: string[] | WebMcpTool[];

    /**
     * Allowed origins for cross-origin iframe access.
     * Forwarded into every `modelContext.registerTool(…)` call, only when non-empty.
     *
     * @default null
     */
    @Property(null)
    public exposedTo: string[];
}
