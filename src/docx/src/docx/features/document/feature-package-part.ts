/**
 * Optional feature-owned OPC package part state.
 *
 * Required on the public surface under `stripInternal` because document
 * package-part wiring and related exports reference this type.
 *
 * @private
 */
export interface FeaturePackagePart {
    /** Whether serialized output must replace the part on save. */
    isDirty(): boolean;
    /** UTF-8 payload for the package part. */
    serialize(): Uint8Array;
    /** Binary parts (for example images) that the serialized part refers to, with the relationships to them. */
    relatedParts?(): ReadonlyArray<FeatureRelatedPart>;
}

/**
 * A package part owned by a feature part (an image of a picture bullet) and the relationship that points to it.
 *
 * @private
 */
export interface FeatureRelatedPart {
    /** Logical part name, for example `/word/media/numbullet1.png`. */
    readonly partName: string;
    readonly contentType: string;
    readonly data: Uint8Array;
    /** The relationship id the serialized part uses. */
    readonly relationshipId: string;
    readonly relationshipType: string;
    /** Target relative to the owning part, for example `media/numbullet1.png`. */
    readonly target: string;
}
