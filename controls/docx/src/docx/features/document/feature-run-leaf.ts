import { OpenXmlElement } from '../../core/xml/index';
import { WireRunGroup } from './text-range';
/**
 * Serializable run inner content provided by an optional feature module.
 *
 * @private
 */
export interface FeatureRunLeaf {
    toOpenXml(): OpenXmlElement;
    /**
     * Gives the leaf the run that holds it, so the leaf can expose the character formatting of that run.
     *
     * @param {WireRunGroup} group - The run group of the item that stores the leaf.
     * @returns {void} Nothing is returned.
     */
    bindRunGroup?(group: WireRunGroup): void;
}
