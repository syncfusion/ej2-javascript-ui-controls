import { isFeatureRegistered, registerFeature } from '../registry/feature-registry';
import { SecurityLimits } from '../security/limits';

/** How a construct was handled while converting between ODP and Office Open XML. */
export type ConversionSeverity = 'approximated' | 'dropped';

/**
 * One construct that could not be converted exactly. Listed in {@link Presentation.conversionDiagnostics}.
 */
export interface ConversionDiagnostic {
    /** Stable machine-readable code, for example `odp.unit.unsupported`. */
    readonly code: string;
    /** Element or attribute name in the source format. */
    readonly element: string;
    /** Where it was found, for example `slide 2 frame 3`. */
    readonly location: string;
    /** Human-readable explanation. */
    readonly message: string;
    /** `dropped` when nothing was kept, `approximated` when a near equivalent was written. */
    readonly severity: ConversionSeverity;
}

/** Result of one conversion. */
export interface OdpConversionResult {
    readonly bytes: Uint8Array;
    readonly diagnostics: ConversionDiagnostic[];
    /**
     * Notes text by zero-based slide index (ODP to PPTX only). Core adds the notes parts through the notes feature,
     * because notes need a notes master that the converter does not build.
     */
    readonly notes?: ReadonlyArray<{ readonly slide: number; readonly text: string }>;
}

/**
 * Built-in OpenDocument Presentation converter.
 *
 * @remarks Both directions take and return package bytes, so conversion does not depend on the live presentation.
 * @internal
 */
export interface OdpConverter {
    /** Builds a PPTX package from an ODP package, starting from the parts of `template`. */
    odpToPptx(odp: Uint8Array, template: Uint8Array, limits: SecurityLimits): Promise<OdpConversionResult>;
    /** Builds an ODP package from a PPTX package. */
    pptxToOdp(pptx: Uint8Array, limits: SecurityLimits): Promise<OdpConversionResult>;
}

/** Registry id of the built-in ODP converter. */
export const ODP_FEATURE_ID: string = 'odp';

/**
 * Records the built-in converter in the feature registry without changing the registry on core import.
 *
 * @internal
 * @returns {void} Nothing.
 */
export function registerOdpFeature(): void {
    if (!isFeatureRegistered(ODP_FEATURE_ID)) {
        registerFeature({ id: ODP_FEATURE_ID });
    }
}

/**
 * Registers built-in OpenDocument Presentation support in the feature registry.
 *
 * @remarks Optional. Opening or saving ODP registers it automatically; no extra module is loaded.
 * @returns {Promise<void>} Resolves when ODP support is registered.
 */
export async function enableOdp(): Promise<void> {
    registerOdpFeature();
}
