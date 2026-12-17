import { ValidationError } from './validation-error';

/**
* SchemaValidationError — thrown when a document tree fails schema validation
* after deserialization. Carries the full ValidationError[] list so consumers
* can display every problem at once.
*/

export interface SchemaValidationErrorModel {
    /**
    * SchemaValidationError — thrown when a document tree fails schema validation
    * after deserialization. Carries the full ValidationError[] list so consumers
    * can display every problem at once.
    */
    name: string = 'SchemaValidationError';
    errors: ValidationError[];
}

