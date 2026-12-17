/**
 * Event names published by Track Changes.
 *
 * @hidden
 */

/** Published after a user edit became one or more pending changes. */
export const TRACKING_CHANGE_RECORDED: string = 'trackingChangeRecorded';
/** Published after an accept or a reject finished, including a refused one. */
export const TRACKING_CHANGE_RESOLVED: string = 'trackingChangeResolved';
/** Published when an edit is of a kind this version cannot track. The edit is applied untracked. */
export const TRACKING_UNSUPPORTED: string = 'trackingUnsupported';
/** Published when a resolution was refused and the document was left unchanged. */
export const TRACKING_CONFLICT: string = 'trackingConflict';
