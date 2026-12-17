import { FindOptions } from './types';

/**
* A query the search plugin can execute, or a validation failure.
*/

export interface CompiledSearchQueryModel {
    /**
    * A query the search plugin can execute, or a validation failure.
    */
    valid: boolean;
    pattern: RegExp | null;
    error?: string;
    literal: string;
    options: FindOptions;
}

