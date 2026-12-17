import { IMAGE_REL_TYPE } from '../package/constants';
import { OpcPackage } from '../package/package-model';
import { PackageRelationship } from '../package/relationships';
import { OoxmlElement } from '../xml/index';
import { createPictureMediaAccess, PictureMediaAccess } from './media-access';
import { countOfficeRelationshipAttributeReferences, countPackageInternalTargetReferences } from './remove-picture';

/**
 * Drops the image relationships of slides that no longer cite them, and the media parts nothing else uses.
 *
 * @remarks Editor-only (the editor keeps media alive while history can still bring a picture back, then calls this
 * before saving so no orphan parts are written). Pictures that are still on a slide are never touched.
 * @internal
 * @param {OpcPackage} pkg - The package.
 * @param {ReadonlyArray<{ partName: string; getRoot(): OoxmlElement }>} slides - Slides to clean.
 * @returns {number} Number of media parts deleted.
 */
export function pruneUnusedMedia(
    pkg: OpcPackage, slides: ReadonlyArray<{ readonly partName: string; getRoot(): OoxmlElement }>
): number {
    let deleted: number = 0;
    slides.forEach((slide: { readonly partName: string; getRoot(): OoxmlElement }): void => {
        const media: PictureMediaAccess = createPictureMediaAccess(pkg, slide.partName);
        const write: PictureMediaAccess['write'] = media.write;
        if (write === undefined) {
            return;
        }
        const root: OoxmlElement = slide.getRoot();
        const rels: ReadonlyArray<PackageRelationship> = media.getSlideRelationships();
        const unused: PackageRelationship[] = rels.filter((rel: PackageRelationship): boolean =>
            rel.type === IMAGE_REL_TYPE && rel.targetMode === 'Internal' && countOfficeRelationshipAttributeReferences(root, rel.id) === 0);
        if (unused.length === 0) {
            return;
        }
        const keep: PackageRelationship[] = rels.filter((rel: PackageRelationship): boolean => unused.indexOf(rel) < 0);
        write.setSlideRelationships(keep);
        const targets: string[] = [];
        unused.forEach((rel: PackageRelationship): void => {
            if (rel.targetPartName !== undefined && rel.targetPartName.indexOf('..') < 0 && targets.indexOf(rel.targetPartName) < 0) {
                targets.push(rel.targetPartName);
            }
        });
        targets.forEach((target: string): void => {
            if (countPackageInternalTargetReferences(write, target) === 0) {
                write.deletePart(target);
                write.removeContentTypeOverride(target);
                deleted++;
            }
        });
    });
    return deleted;
}
