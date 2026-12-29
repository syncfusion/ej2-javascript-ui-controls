/**
 * Shared participant stereotype shapes, used by the UML sequence and communication diagrams.
 */

/**
 * Configuration for a participant shape (stereotype or legacy).
 *
 * Defines the visual properties and geometric layout parameters for rendering
 * a participant in a sequence diagram.
 */
export interface StereotypeShapeConfig {
    /** SVG path data for rendering the shape */
    svgPath: string;
    /** Override width for this stereotype (default: 50 if omitted) */
    width?: number;
    /** Override height for this stereotype (default: 50 if omitted) */
    height?: number;
}

/**
 * Registry mapping participant stereotypes to their visual configurations.
 *
 * Contains entries for:
 * - 6 UML stereotypes: boundary, control, entity, database, collections, queue
 * - 2 legacy shapes: __actor (stick figure), __rectangle (default object)
 *
 * The registry is used by the shape selection logic to determine how to render
 * each participant based on its stereotype type.
 */
export const SHAPE_REGISTRY: Map<string, StereotypeShapeConfig> = new Map([
    ['boundary', {
        svgPath: 'M1.5 16L14.5 16M1.5 16L1.5 12M1.5 16L1.5 20M14.5 16C14.5 20.4183 18.0818 24 22.5001 24C26.9184 24 30.5001 20.4183 30.5001 16C30.5001 11.5817 26.9184 8 22.5001 8C18.0818 8 14.5 11.5817 14.5 16Z',
        width: 100,
        height: 50
    }],
    ['control', {
        svgPath: 'M14 6.5L13.7572 6.06292C13.5984 6.15111 13.5 6.31842 13.5 6.5C13.5 6.68158 13.5984 6.84889 13.7572 6.93708L14 6.5ZM23 1.5L23.4287 1.75725C23.5452 1.56317 23.5167 1.31507 23.3594 1.15239C23.202 0.9897 22.955 0.953005 22.7572 1.06292L23 1.5ZM23 11.5L22.7572 11.9371C22.955 12.047 23.202 12.0103 23.3594 11.8476C23.5167 11.6849 23.5452 11.4368 23.4287 11.2428L23 11.5ZM20 6.5L19.5713 6.24275C19.4762 6.40109 19.4762 6.59891 19.5713 6.75725L20 6.5ZM29 18H28.5C28.5 24.3513 23.3513 29.5 17 29.5V30V30.5C23.9036 30.5 29.5 24.9036 29.5 18H29ZM17 30V29.5C10.6487 29.5 5.5 24.3513 5.5 18H5H4.5C4.5 24.9036 10.0964 30.5 17 30.5V30ZM5 18H5.5C5.5 12.5468 9.29614 7.97896 14.3905 6.79723L14.2775 6.31016L14.1645 5.82309C8.62709 7.1076 4.5 12.0712 4.5 18H5ZM20.2473 6.44455L20.1123 6.92598C24.9519 8.28321 28.5 12.7279 28.5 18H29H29.5C29.5 12.268 25.6422 7.43823 20.3823 5.96313L20.2473 6.44455ZM14 6.5L14.2428 6.93708L23.2428 1.93708L23 1.5L22.7572 1.06292L13.7572 6.06292L14 6.5ZM14 6.5L13.7572 6.93708L22.7572 11.9371L23 11.5L23.2428 11.0629L14.2428 6.06292L14 6.5ZM23 11.5L23.4287 11.2428L20.4287 6.24275L20 6.5L19.5713 6.75725L22.5713 11.7572L23 11.5ZM20 6.5L20.4287 6.75725L23.4287 1.75725L23 1.5L22.5713 1.24275L19.5713 6.24275L20 6.5Z'
    }],
    ['entity', {
        svgPath: 'M2 29L30 29M29 16C29 23.1797 23.1797 29 16 29C8.8203 29 3 23.1797 3 16C3 8.8203 8.8203 3 16 3C23.1797 3 29 8.8203 29 16Z'
    }],
    ['database', {
        svgPath: 'M29 5C29 6.65685 23.1797 8 16 8C8.8203 8 3 6.65685 3 5M29 5C29 3.34315 23.1797 2 16 2C8.8203 2 3 3.34315 3 5M29 5V27C29 28.6569 23.1797 30 16 30C8.8203 30 3 28.6569 3 27V5M29 15C29 16.6569 23.1797 18 16 18C8.8203 18 3 16.6569 3 15'
    }],
    ['collections', {
        svgPath: 'M4.5 10.5V7.5H30.5V21.5H27.5M1.5 24.5V10.5H27.5V24.5H1.5Z'
    }],
    ['queue', {
        svgPath: 'M28 8L4 8C2.61929 8 1.5 11.5817 1.5 16C1.5 20.4183 2.61929 24 4 24H28M28 8C29.3807 8 30.5 11.5817 30.5 16C30.5 20.4183 29.3807 24 28 24M28 8C26.6193 8 25.5 11.5817 25.5 16C25.5 20.4183 26.6193 24 28 24'
    }]
]);

export const actor: string = 'M4.5000001,12.548 L18.5,12.548 C20.709,12.548 22.5,14.335995 22.5,16.542004 L22.5,32.516996 19.5,32.516996 19.5,24.529997 17.5,24.529997 17.5,43.5 12.5,43.5 12.5,35.512999 C12.5,34.960997 12.052002,34.514006 11.5,34.514006 10.947998,34.514006 10.5,34.960997 10.5,35.512999 L10.5,43.5 5.4999996,43.5 5.4999996,24.529997 3.5000001,24.529997 3.5000001,32.516996 0.5,32.516996 0.5,16.542004 C0.50000012,14.335995 2.2910005,12.548 4.5000001,12.548 z M11.499001,0.5 C14.305002,0.5 16.580004,2.795001 16.580004,5.6260009 16.580004,8.4570012 14.305002,10.752001 11.499001,10.752002 8.6939994,10.752001 6.4189988,8.4570012 6.4189988,5.6260009 6.4189988,2.795001 8.6939994,0.5 11.499001,0.5 z';
export const rectangle: string = 'M242,1078L231,1078L231,1067L242,1067z';

/**
 * Returns the SVG path of a participant stereotype.
 *
 * @param {string} stereotype - stereotype name (for example Actor, Database, Object).
 * @returns {string} path data, or the rectangle path when the stereotype has no dedicated shape.
 * @private
 */
export function getParticipantShapePath(stereotype: string): string {
    const key: string = stereotype ? stereotype.toLowerCase() : '';
    if (key === 'actor') {
        return actor;
    }
    const config: StereotypeShapeConfig = SHAPE_REGISTRY.get(key);
    return config ? config.svgPath : rectangle;
}
