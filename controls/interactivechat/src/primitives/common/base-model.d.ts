import { Component, INotifyPropertyChanged, NotifyPropertyChanges, Property, L10n, compile, select } from '@syncfusion/ej2-base';import { ExecutionStatus, RiskLevel, PRIMITIVE_STATUS_STRINGS } from './status';import { setState, StateValue } from './dom';
import {ComponentModel} from '@syncfusion/ej2-base';

/**
 * Interface for a class PrimitiveBase
 */
export interface PrimitiveBaseModel extends ComponentModel{

    /**
     * Specifies one or more CSS classes (separated by spaces) added to the root element.
     * Changing it swaps the classes without re-rendering.
     *
     * @default ''
     */
    cssClass?: string;

}