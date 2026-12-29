/**
 * Wires bookmarks into the document model.
 *
 * Kept out of `./index`, which the document model itself imports: patching
 * `WordDocument.prototype` there would run before `WordDocument` is defined.
 *
 * @private
 */
import { WordDocument } from '../document/document';
import { setBodyMutationHook } from '../document/body';
import { BookmarkCollection, bookmarkCollectionFor, invalidateBookmarks } from './index';

setBodyMutationHook(invalidateBookmarks);

Object.defineProperty(WordDocument.prototype, 'bookmarks', {
    configurable: true,
    enumerable: false,
    get(this: WordDocument): BookmarkCollection {
        return bookmarkCollectionFor(this);
    }
});
