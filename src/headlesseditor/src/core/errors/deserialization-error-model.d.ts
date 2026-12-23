
/**
* DeserializationError — thrown when DocumentSerializer cannot parse its input.
*
* Wraps the underlying parser error so callers do not have to catch two
* different exception types.
*/

export interface DeserializationErrorModel {
    /**
    * DeserializationError — thrown when DocumentSerializer cannot parse its input.
    *
    * Wraps the underlying parser error so callers do not have to catch two
    * different exception types.
    */
    name: string = 'DeserializationError';
    cause?: Error;
}

