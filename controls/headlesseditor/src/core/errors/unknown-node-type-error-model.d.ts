
/**
* UnknownNodeTypeError — thrown when a deserialized document references a
* node type that is not registered in the supplied schema.
*/

export interface UnknownNodeTypeErrorModel {
    /**
    * UnknownNodeTypeError — thrown when a deserialized document references a
    * node type that is not registered in the supplied schema.
    */
    name: string = 'UnknownNodeTypeError';
    nodeType: string;
    nodePath: readonly number[];
}

