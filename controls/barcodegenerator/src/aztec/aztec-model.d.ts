import { Component, Property, L10n } from '@syncfusion/ej2-base';import { INotifyPropertyChanged, Complex, Event, EmitType } from '@syncfusion/ej2-base';import { RenderingMode, BarcodeExportType } from '../barcode/enum/enum';import { DisplayTextModel } from '../barcode/primitives/displaytext-model';import { MarginModel } from '../barcode/primitives/margin-model';import { DisplayText } from '../barcode/primitives/displaytext';import { Margin } from '../barcode/primitives/margin';import { BarcodeRenderer } from '../barcode/rendering/renderer';import { exportAsImage } from '../barcode/utility/barcode-util';import { AztecSymbolForm } from './encoder/aztec-candidates';import { encodeAztec, AztecEncodeResult } from './encoder/aztec-encoder';import { AztecInvalidEventArgs, AztecInvalidReason, AztecRenderState } from './aztec-validator';import { validateAztecInput, aztecLocaleKey } from './aztec-validator';import { AztecCaption, AztecLayout, AZTEC_CANVAS_SCALE } from './rendering/aztec-renderer';import { computeAztecLayout, drawAztec, measureAztecCaption } from './rendering/aztec-renderer';
import {ComponentModel} from '@syncfusion/ej2-base';

/**
 * Interface for a class AztecGenerator
 */
export interface AztecGeneratorModel extends ComponentModel{

    /**
     * Defines the value of the Aztec barcode to be rendered.
     *
     * @default undefined
     */
    value?: string;

    /**
     * Defines the Aztec symbol form.
     * Auto - Chooses the smallest Compact or Full-range symbol. The layers value may restrict
     * selection to Compact or Full-range symbols.
     * Compact - Compact symbols only (1 to 4 layers).
     * Full - Full-range symbols only (1 to 32 layers).
     *
     * @default 'Auto'
     */
    symbolForm?: AztecSymbolForm;

    /**
     * Defines the number of data layers around the bullseye. Set 0 to choose it automatically.
     * Compact symbols have 1 to 4 layers and Full-range symbols 1 to 32.
     * With symbolForm set to Auto, a nonzero value of 1–4 restricts selection
     * to Compact symbols; 5–32 restricts it to Full-range symbols. The encoder
     * chooses the smallest fitting layer within the selected form.
     *
     * @default 0
     */
    layers?: number;

    /**
     * Defines the error correction as a percentage of the symbol, as a whole number from 5 to 95.
     * Three extra error correction codewords are always added, as ISO/IEC 24778 recommends.
     *
     * @default 23
     */
    errorCorrectionPercentage?: number;

    /**
     * Defines the width of the Aztec barcode.
     *
     * @default '100%'
     */
    width?: string | number;

    /**
     * Defines the height of the Aztec barcode.
     *
     * @default '100%'
     */
    height?: string | number;

    /**
     * Defines the rendering mode.
     * * SVG - Renders the symbol as SVG elements
     * * Canvas - Renders the symbol in a canvas
     *
     * @default 'SVG'
     */
    mode?: RenderingMode;

    /**
     * Defines the margin around the Aztec barcode.
     *
     * @default ''
     */
    margin?: MarginModel;

    /**
     * Defines the text properties for the Aztec barcode. Long text is shortened
     * with an ellipsis to fit the width.
     *
     * @default ''
     */
    displayText?: DisplayTextModel;

    /**
     * Defines the color of the dark modules.
     *
     * @default 'black'
     */
    foreColor?: string;

    /**
     * Defines the background color of the Aztec barcode.
     *
     * @default 'white'
     */
    backgroundColor?: string;

    /**
     * Triggers when the value or a property is invalid or the value does not fit.
     * The arguments are of type AztecInvalidEventArgs.
     *
     * @event
     */
    invalid?: EmitType<AztecInvalidEventArgs>;

}