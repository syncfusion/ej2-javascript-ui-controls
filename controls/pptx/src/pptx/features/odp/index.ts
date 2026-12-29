/**
 * Compatibility entry for the built-in OpenDocument Presentation converter.
 *
 * @packageDocumentation
 */
import { registerOdpFeature } from '../../core/package/odp-bridge';

registerOdpFeature();

export { odpConverter } from './converter';
export {
    ConversionDiagnostic, ConversionSeverity, OdpConversionResult, OdpConverter, ODP_FEATURE_ID, enableOdp
} from '../../core/package/odp-bridge';
