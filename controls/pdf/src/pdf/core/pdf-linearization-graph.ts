import { _PdfDictionary, _PdfName, _PdfReference, _isName } from './pdf-primitives';
import { _PdfBaseStream } from './base-stream';
import { _PdfLinearizationHintTable, _PdfLinearizationOutlineMetric, _PdfLinearizationPageMetric, _PdfLinearizationSharedMetric } from './pdf-linearization-hint-table';
/**
 * Classification buckets for the parts of a linearized PDF (Annex F layout).
 *
 * @private
 */
export enum _PdfLinearizationPart {
    /** Catalog and open-document keys (ViewerPreferences, PageMode, Threads, OpenAction, AcroForm). */
    openDocument = 4,
    /** First page objects and its shared group. */
    firstPage = 6,
    /** Other-page private objects (referenced by exactly one non-first page). */
    otherPagePrivate = 7,
    /** Other-page shared objects (referenced by more than one other page). */
    otherPageShared = 8,
    /** Everything else (page tree, thumbnails, named destinations, ...). */
    other = 9
}
/**
 * A single object in the classified document graph.
 *
 * @private
 */
export type _PdfLinearizationObjectInfo = {
    /** Original object number in the source document. */
    sourceNumber: number;
    /** Renumbered object number in the linearized output. */
    newNumber: number;
    /** The part of the linearized document that owns this object. */
    part: _PdfLinearizationPart;
    /** The underlying object (dictionary, stream, array, etc.). */
    value: any; // eslint-disable-line
};
/**
 * Metrics describing how a single page interacts with the shared object set.
 *
 * @private
 */
type _PdfLinearizationPageReachability = {
    /** Page reference number. */
    pageNumber: number;
    /** All object numbers reachable from this page. */
    reachable: Set<number>;
    /** Identifier (index in global shared array) for each shared object referenced by this page. */
    sharedIdentifiers: number[];
    /** Number of references to each shared object from this page. */
    sharedNumerators: number[];
    /** Content stream object numbers of this page, in drawing order. */
    contentObjectNumbers: number[];
};
/**
 * Uncompressed hint stream bytes and the offsets of its tables.
 *
 * @private
 */
export type _PdfLinearizationHintResult = { bytes: number[]; sharedOffset: number; outlineOffset: number; };
/**
 * Graph analyzer for PDF linearization (ISO 32000-2 Annex F).
 *
 * Traverses an unlinearized PDF's object graph, classifies objects into
 * Annex F parts, pushes inherited attributes down to leaf pages, renumbers
 * objects contiguously with the second-half placed first, and generates the
 * hint stream metrics.
 *
 * @private
 */
export class _PdfLinearizationGraph {
    /**
     * Map of source object number to value.
     *
     * @private
     */
    private _objects: Map<number, any> = new Map<number, any>(); // eslint-disable-line
    /**
     * Trailer dictionary.
     *
     * @private
     */
    _trailer: _PdfDictionary;
    /**
     * Catalog dictionary.
     *
     * @private
     */
    private _catalog: _PdfDictionary;
    /**
     * Leaf page object numbers in document page order.
     *
     * @private
     */
    _pages: number[] = [];
    /**
     * Classification of each source object.
     *
     * @private
     */
    private _classification: Map<number, _PdfLinearizationPart> = new Map<number, _PdfLinearizationPart>();
    /**
     * Renumbering map: source object number -> new contiguous object number.
     *
     * @private
     */
    _renumberMap: Map<number, number> = new Map<number, number>();
    /**
     * Reverse map: new object number -> object info.
     *
     * @private
     */
    _newObjects: Map<number, _PdfLinearizationObjectInfo> = new Map<number, _PdfLinearizationObjectInfo>();
    /**
     * Reachability info per page.
     *
     * @private
     */
    private _pageReachability: _PdfLinearizationPageReachability[] = [];
    /**
     * Global list of shared object numbers (Part 8 + Part 6 shared).
     *
     * @private
     */
    private _sharedObjects: number[] = [];
    /**
     * Total number of objects in the second-half.
     *
     * @private
     */
    _secondHalfEnd: number = 0;
    /**
     * Object number assigned to the linearization dictionary.
     *
     * @private
     */
    _linDictNumber: number = 0;
    /**
     * Object number assigned to the first-page XRef stream (stream mode only).
     *
     * @private
     */
    _firstXRefStreamNumber: number = 0;
    /**
     * Object number assigned to the hint stream.
     *
     * @private
     */
    _hintStreamNumber: number = 0;
    /**
     * Object number assigned to the main XRef stream (stream mode only).
     *
     * @private
     */
    _mainXRefStreamNumber: number = 0;
    /**
     * Total number of objects (FirstHalfEnd + 1).
     *
     * @private
     */
    _totalObjects: number = 0;
    /**
     * Catalog source number.
     *
     * @private
     */
    _catalogSourceNumber: number = 0;
    /**
     * Initializes the graph from an existing crossReference cache map and trailer.
     *
     * @private
     * @param {Map<_PdfReference, any>} cacheMap - Parsed objects.
     * @param {_PdfDictionary} trailer - Document trailer dictionary.
     */
    constructor(cacheMap: Map<_PdfReference, any>, trailer: _PdfDictionary) { // eslint-disable-line
        this._trailer = trailer;
        cacheMap.forEach((val: any, ref: _PdfReference) => { // eslint-disable-line
            if (ref && typeof ref.objectNumber === 'number') {
                this._objects.set(ref.objectNumber, val);
            }
        });
        const rootRef: any = trailer.getRaw('Root'); // eslint-disable-line
        if (rootRef instanceof _PdfReference) {
            this._catalogSourceNumber = rootRef.objectNumber;
            const catVal: any = this._objects.get(rootRef.objectNumber); // eslint-disable-line
            this._catalog = catVal instanceof _PdfBaseStream ? catVal.dictionary : catVal;
        }
    }
    /**
     * Executes the graph analysis and produces the renumbering layout.
     *
     * @private
     * @param {boolean} isStream - True if cross reference streams are used.
     * @returns {void} Nothing.
     */
    _analyze(isStream: boolean): void {
        this._collectPages();
        this._pushDownInheritedAttributes();
        this._classifyObjects();
        this._assignObjectNumbers(isStream);
    }
    /**
     * Traverses the Pages tree to collect all leaf pages in document order.
     * Tolerates missing kids, cycles, and arbitrary subtrees.
     *
     * @private
     * @returns {void} Nothing.
     */
    private _collectPages(): void {
        this._pages = [];
        if (!this._catalog) {
            return;
        }
        const pagesRef: any = this._catalog.getRaw('Pages'); // eslint-disable-line
        if (!(pagesRef instanceof _PdfReference)) {
            return;
        }
        const visited: Set<number> = new Set<number>();
        const traverseNode: (nodeNum: number) => void = (nodeNum: number): void => {
            if (visited.has(nodeNum)) {
                return;
            }
            visited.add(nodeNum);
            const val: any = this._objects.get(nodeNum); // eslint-disable-line
            const dict: _PdfDictionary = val instanceof _PdfBaseStream ? val.dictionary : val;
            if (!dict || !(dict instanceof _PdfDictionary)) {
                return;
            }
            const typeName: any = dict.getRaw('Type'); // eslint-disable-line
            const isPages: boolean = _isName(typeName, 'Pages');
            const isPage: boolean = _isName(typeName, 'Page');
            if (isPage) {
                this._pages.push(nodeNum);
                return;
            }
            if (isPages || dict.has('Kids')) {
                const kids: any = dict.getRaw('Kids'); // eslint-disable-line
                if (Array.isArray(kids)) {
                    kids.forEach((k: any) => { // eslint-disable-line
                        if (k instanceof _PdfReference) {
                            traverseNode(k.objectNumber);
                        }
                    });
                }
            }
        };
        traverseNode(pagesRef.objectNumber);
    }
    /**
     * Pushes inherited `Resources`, `MediaBox`, `CropBox`, and `Rotate` attributes
     * down from ancestor Pages nodes into each leaf page so that page 0 is fully
     * self-contained.
     *
     * @private
     * @returns {void} Nothing.
     */
    private _pushDownInheritedAttributes(): void {
        if (!this._catalog) {
            return;
        }
        const pagesRef: any = this._catalog.getRaw('Pages'); // eslint-disable-line
        if (!(pagesRef instanceof _PdfReference)) {
            return;
        }
        const inheritableKeys: string[] = ['Resources', 'MediaBox', 'CropBox', 'Rotate'];
        const inheritedMap: Map<string, any> = new Map<string, any>(); // eslint-disable-line
        const traverseAndPush = (nodeNum: number, currentInherited: Map<string, any>): void => { // eslint-disable-line
            const val: any = this._objects.get(nodeNum); // eslint-disable-line
            const dict: _PdfDictionary = val instanceof _PdfBaseStream ? val.dictionary : val;
            if (!dict || !(dict instanceof _PdfDictionary)) {
                return;
            }
            const merged: Map<string, any> = new Map<string, any>(); // eslint-disable-line
            currentInherited.forEach((v: any, k: string) => merged.set(k, v)); // eslint-disable-line
            inheritableKeys.forEach((key: string) => {
                if (dict.has(key)) {
                    merged.set(key, dict.getRaw(key));
                }
            });
            const typeName: any = dict.getRaw('Type'); // eslint-disable-line
            if (_isName(typeName, 'Page')) {
                inheritableKeys.forEach((key: string) => {
                    if (!dict.has(key) && merged.has(key)) {
                        dict.set(key, merged.get(key));
                    }
                });
                if (!dict.has('Resources')) {
                    dict.set('Resources', new _PdfDictionary());
                }
                return;
            }
            const kids: any = dict.getRaw('Kids'); // eslint-disable-line
            if (Array.isArray(kids)) {
                kids.forEach((k: any) => { // eslint-disable-line
                    if (k instanceof _PdfReference) {
                        traverseAndPush(k.objectNumber, merged);
                    }
                });
            }
            if (_isName(typeName, 'Pages')) {
                inheritableKeys.forEach((key: string) => {
                    delete (dict as any)._map[key]; // eslint-disable-line
                });
            }
        };
        traverseAndPush(pagesRef.objectNumber, inheritedMap);
    }
    /**
     * Traverses the subgraph reachable from a starting object.
     * Stops at leaf Page objects so other pages are not traversed.
     *
     * @private
     * @param {number} startNum - Object number to start from.
     * @param {boolean} stopAtPages - True to stop at leaf Page objects other than the start object.
     * @returns {Set<number>} Reachable object numbers.
     */
    private _collectReachable(startNum: number, stopAtPages: boolean = true): Set<number> {
        const visited: Set<number> = new Set<number>();
        const queue: number[] = [startNum];
        const pageSet: Set<number> = new Set<number>();
        this._pages.forEach((p: number) => pageSet.add(p));
        while (queue.length > 0) {
            const current: number = queue.shift() as number;
            if (visited.has(current)) {
                continue;
            }
            visited.add(current);
            if (stopAtPages && current !== startNum && pageSet.has(current)) {
                continue;
            }
            const val: any = this._objects.get(current); // eslint-disable-line
            if (val === undefined || val === null) {
                continue;
            }
            this._extractReferences(val).forEach((refNum: number) => {
                if (!visited.has(refNum)) {
                    queue.push(refNum);
                }
            });
        }
        return visited;
    }
    /**
     * Recursively extracts all indirect object reference numbers from a value.
     *
     * @private
     * @param {any} val - Value to inspect.
     * @param {Set<any>} visitedValues - Values already visited.
     * @returns {number[]} Referenced object numbers.
     */
    private _extractReferences(val: any, visitedValues?: Set<any>): number[] { // eslint-disable-line
        const result: number[] = [];
        if (!visitedValues) {
            visitedValues = new Set<any>(); // eslint-disable-line
        }
        if (val === undefined || val === null || visitedValues.has(val)) {
            return result;
        }
        visitedValues.add(val);
        if (val instanceof _PdfReference) {
            result.push(val.objectNumber);
            return result;
        }
        if (val instanceof _PdfBaseStream) {
            val = val.dictionary;
        }
        if (val instanceof _PdfDictionary) {
            val.forEach((k: string, v: any) => { // eslint-disable-line
                if (k === 'Parent') {
                    return;
                }
                this._extractReferences(v, visitedValues).forEach((num: number) => result.push(num));
            });
        } else if (Array.isArray(val)) {
            val.forEach((item: any) => { // eslint-disable-line
                this._extractReferences(item, visitedValues).forEach((num: number) => result.push(num));
            });
        }
        return result;
    }
    /**
     * Classifies all reachable objects into Annex F parts.
     *
     * @private
     * @returns {void} Nothing.
     */
    private _classifyObjects(): void {
        this._classification.clear();
        this._pageReachability = [];
        const pageReachSets: Set<number>[] = [];
        const pageDirectRefs: Map<number, number[]> = new Map<number, number[]>();
        this._pages.forEach((pageNum: number) => {
            const reach: Set<number> = this._collectReachable(pageNum, true);
            pageReachSets.push(reach);
            const contentNums: number[] = [];
            const pageVal: any = this._objects.get(pageNum); // eslint-disable-line
            const pageDict: _PdfDictionary = pageVal instanceof _PdfBaseStream ? pageVal.dictionary : pageVal;
            if (pageDict && pageDict instanceof _PdfDictionary) {
                let contents: any = pageDict.getRaw('Contents'); // eslint-disable-line
                if (contents instanceof _PdfReference && this._objects.get(contents.objectNumber) instanceof Array) {
                    contents = this._objects.get(contents.objectNumber);
                }
                (Array.isArray(contents) ? contents : [contents]).forEach((item: any) => { // eslint-disable-line
                    if (item instanceof _PdfReference) {
                        contentNums.push(item.objectNumber);
                    }
                });
            }
            const directRefs: number[] = this._extractReferences(pageDict);
            pageDirectRefs.set(pageNum, directRefs);
            this._pageReachability.push({
                pageNumber: pageNum,
                reachable: reach,
                sharedIdentifiers: [],
                sharedNumerators: [],
                contentObjectNumbers: contentNums
            });
        });
        const otherPageRefCounts: Map<number, number> = new Map<number, number>();
        for (let i: number = 1; i < pageReachSets.length; i++) {
            pageReachSets[i].forEach((num: number) => { // eslint-disable-line security/detect-object-injection
                otherPageRefCounts.set(num, (otherPageRefCounts.get(num) || 0) + 1);
            });
        }
        const openDocKeys: string[] = ['ViewerPreferences', 'PageMode', 'Threads', 'OpenAction', 'AcroForm'];
        const part4Set: Set<number> = new Set<number>();
        if (this._catalogSourceNumber > 0) {
            part4Set.add(this._catalogSourceNumber);
            if (this._catalog) {
                openDocKeys.forEach((key: string) => {
                    const raw: any = this._catalog.getRaw(key); // eslint-disable-line
                    if (raw instanceof _PdfReference) {
                        this._collectReachable(raw.objectNumber, true).forEach((num: number) => part4Set.add(num));
                    }
                });
            }
        }
        part4Set.forEach((num: number) => {
            this._classification.set(num, _PdfLinearizationPart.openDocument);
        });
        const firstPageReach: Set<number> = pageReachSets.length > 0 ? pageReachSets[0] : new Set<number>();
        const part6SharedGroup: Set<number> = new Set<number>();
        firstPageReach.forEach((num: number) => {
            if (!this._classification.has(num)) {
                this._classification.set(num, _PdfLinearizationPart.firstPage);
                if (otherPageRefCounts.has(num)) {
                    part6SharedGroup.add(num);
                }
            }
        });
        if (this._catalog) {
            const pageModeVal: any = this._catalog.getRaw('PageMode'); // eslint-disable-line
            const isUseOutlines: boolean = (pageModeVal instanceof _PdfName && pageModeVal.name === 'UseOutlines') ||
                (typeof pageModeVal === 'string' && pageModeVal === 'UseOutlines');
            if (isUseOutlines) {
                const outlinesRef: any = this._catalog.getRaw('Outlines'); // eslint-disable-line
                if (outlinesRef instanceof _PdfReference) {
                    this._collectReachable(outlinesRef.objectNumber).forEach((num: number) => {
                        if (!this._classification.has(num)) {
                            this._classification.set(num, _PdfLinearizationPart.firstPage);
                        }
                    });
                }
            }
        }
        for (let i: number = 1; i < pageReachSets.length; i++) {
            pageReachSets[i].forEach((num: number) => { // eslint-disable-line security/detect-object-injection
                if (!this._classification.has(num)) {
                    const count: number = otherPageRefCounts.get(num);
                    if (count === 1) {
                        this._classification.set(num, _PdfLinearizationPart.otherPagePrivate);
                    } else {
                        this._classification.set(num, _PdfLinearizationPart.otherPageShared);
                    }
                }
            });
        }
        this._sharedObjects = [];
        part6SharedGroup.forEach((num: number) => {
            this._sharedObjects.push(num);
        });
        this._classification.forEach((part: _PdfLinearizationPart, num: number) => {
            if (part === _PdfLinearizationPart.otherPageShared) {
                this._sharedObjects.push(num);
            }
        });
        const sharedIndexMap: Map<number, number> = new Map<number, number>();
        this._sharedObjects.forEach((num: number, idx: number) => {
            sharedIndexMap.set(num, idx);
        });
        this._pageReachability.forEach((reach: _PdfLinearizationPageReachability) => {
            const pageShared: number[] = [];
            const direct: number[] = pageDirectRefs.get(reach.pageNumber);
            reach.reachable.forEach((num: number) => {
                if (sharedIndexMap.has(num)) {
                    pageShared.push(num);
                }
            });
            pageShared.sort((a: number, b: number) => (sharedIndexMap.get(a) as number) - (sharedIndexMap.get(b) as number));
            pageShared.forEach((num: number) => {
                reach.sharedIdentifiers.push(sharedIndexMap.get(num) as number);
                let numCount: number = 0;
                direct.forEach((d: number) => {
                    if (d === num) {
                        numCount++;
                    }
                });
                reach.sharedNumerators.push(Math.max(1, numCount));
            });
        });
        this._objects.forEach((val: any, num: number) => { // eslint-disable-line
            if (!this._classification.has(num)) {
                this._classification.set(num, _PdfLinearizationPart.other);
            }
        });
    }
    /**
     * Assigns contiguous object numbers per REQ-LIN-CREATE-07:
     * - Second half first: Parts 7, 8, 9 (and main XRef stream in stream mode) = 1..SecondHalfEnd
     * - First half second: LinDict, [first XRef stream], Part 4, Hint stream, Part 6.
     *
     * @private
     * @param {boolean} isStream - True if cross reference streams are used.
     * @returns {void} Nothing.
     */
    private _assignObjectNumbers(isStream: boolean): void {
        this._renumberMap.clear();
        this._newObjects.clear();
        let nextNumber: number = 1;
        const part7: number[] = [];
        const part8: number[] = [];
        const part9: number[] = [];
        const part4: number[] = [];
        const part6: number[] = [];
        this._classification.forEach((part: _PdfLinearizationPart, num: number) => {
            switch (part) {
            case _PdfLinearizationPart.otherPagePrivate:
                part7.push(num);
                break;
            case _PdfLinearizationPart.otherPageShared:
                part8.push(num);
                break;
            case _PdfLinearizationPart.other:
                part9.push(num);
                break;
            case _PdfLinearizationPart.openDocument:
                part4.push(num);
                break;
            case _PdfLinearizationPart.firstPage:
                part6.push(num);
                break;
            }
        });
        const outlinesRef: any = this._catalog ? this._catalog.getRaw('Outlines') : null; // eslint-disable-line
        if (outlinesRef instanceof _PdfReference) {
            const outlineOrder: number[] = [];
            this._collectReachable(outlinesRef.objectNumber).forEach((num: number) => outlineOrder.push(num));
            [part6, part9].forEach((bucket: number[]) => {
                const inOutline: number[] = outlineOrder.filter((n: number) => bucket.indexOf(n) >= 0);
                if (inOutline.length > 1) {
                    const rest: number[] = bucket.filter((n: number) => inOutline.indexOf(n) < 0);
                    bucket.length = 0;
                    rest.concat(inOutline).forEach((n: number) => bucket.push(n));
                }
            });
        }
        const assignBucket: (bucket: number[], part: _PdfLinearizationPart) => void =
            (bucket: number[], part: _PdfLinearizationPart): void => {
                bucket.forEach((sourceNum: number) => {
                    const assigned: number = nextNumber++;
                    this._renumberMap.set(sourceNum, assigned);
                    this._newObjects.set(assigned, {
                        sourceNumber: sourceNum,
                        newNumber: assigned,
                        part: part,
                        value: this._objects.get(sourceNum)
                    });
                });
            };
        assignBucket(part7, _PdfLinearizationPart.otherPagePrivate);
        assignBucket(part8, _PdfLinearizationPart.otherPageShared);
        assignBucket(part9, _PdfLinearizationPart.other);
        if (isStream) {
            this._mainXRefStreamNumber = nextNumber++;
        }
        this._secondHalfEnd = nextNumber - 1;
        this._linDictNumber = nextNumber++;
        if (isStream) {
            this._firstXRefStreamNumber = nextNumber++;
        }
        assignBucket(part4, _PdfLinearizationPart.openDocument);
        this._hintStreamNumber = nextNumber++;
        assignBucket(part6, _PdfLinearizationPart.firstPage);
        this._totalObjects = nextNumber;
    }
    /**
     * Builds the uncompressed hint stream byte content using `_PdfLinearizationHintTable`.
     *
     * @private
     * @param {Map<number, number>} offsets - Byte offsets of renumbered objects.
     * @param {Map<number, number>} lengths - Byte lengths of renumbered objects.
     * @returns {_PdfLinearizationHintResult} Uncompressed hint stream bytes and table offsets.
     */
    _buildHintStream(offsets: Map<number, number>, lengths: Map<number, number>): _PdfLinearizationHintResult {
        const pageMetrics: _PdfLinearizationPageMetric[] = [];
        this._pageReachability.forEach((reach: _PdfLinearizationPageReachability, pageIndex: number) => {
            const pageNewNum: number = this._renumberMap.get(reach.pageNumber);
            const pOffset: number = offsets.get(pageNewNum) || 0;
            const ownPart: _PdfLinearizationPart = pageIndex === 0 ?
                _PdfLinearizationPart.firstPage : _PdfLinearizationPart.otherPagePrivate;
            let pLength: number = 0;
            let ownCount: number = 0;
            const countSource: (src: number) => void = (src: number): void => {
                if (this._classification.get(src) === ownPart) {
                    pLength += lengths.get(this._renumberMap.get(src)) || 0;
                    ownCount++;
                }
            };
            if (pageIndex === 0) {
                this._classification.forEach((_p: _PdfLinearizationPart, src: number) => countSource(src));
            } else {
                reach.reachable.forEach(countSource);
            }
            pageMetrics.push({
                pageOffset: pOffset,
                pageLength: pLength,
                objectCount: ownCount,
                sharedIdentifiers: reach.sharedIdentifiers.slice(),
                sharedNumerators: reach.sharedNumerators.slice(),
                // Acrobat convention (ISO 32000-1 Annex F implementation notes 126/127): offset 0, length = page length.
                contentOffset: 0,
                contentLength: pLength
            });
        });
        const sharedMetrics: _PdfLinearizationSharedMetric[] = [];
        const firstPageSources: number[] = [];
        this._classification.forEach((part: _PdfLinearizationPart, src: number) => {
            if (part === _PdfLinearizationPart.firstPage) {
                firstPageSources.push(src);
            }
        });
        firstPageSources.sort((a: number, b: number) => this._renumberMap.get(a) - this._renumberMap.get(b));
        const sharedSources: number[] = firstPageSources.concat(
            this._sharedObjects.filter((src: number) => this._classification.get(src) !== _PdfLinearizationPart.firstPage)
        );
        const sharedIndex: Map<number, number> = new Map<number, number>();
        sharedSources.forEach((src: number, idx: number) => sharedIndex.set(src, idx));
        sharedSources.forEach((sourceNum: number) => {
            const newNum: number = this._renumberMap.get(sourceNum);
            sharedMetrics.push({
                objectNumber: newNum,
                offset: offsets.get(newNum) || 0,
                length: lengths.get(newNum) || 0
            });
        });
        pageMetrics.forEach((metric: _PdfLinearizationPageMetric, pageIndex: number) => {
            if (pageIndex === 0) {
                metric.sharedIdentifiers = [];
                metric.sharedNumerators = [];
                return;
            }
            metric.sharedIdentifiers = metric.sharedIdentifiers.map((id: number) => sharedIndex.get(this._sharedObjects[id]));  // eslint-disable-line security/detect-object-injection
        });
        let outlineMetric: _PdfLinearizationOutlineMetric = null;
        if (this._catalog) {
            const outlinesRef: any = this._catalog.getRaw('Outlines'); // eslint-disable-line
            if (outlinesRef instanceof _PdfReference) {
                const outlineSources: number[] = [];
                this._collectReachable(outlinesRef.objectNumber).forEach((num: number) => outlineSources.push(num));
                if (outlineSources.length > 0) {
                    const firstOutlineNum: number = this._renumberMap.get(outlineSources[0]);
                    let totalOutlineLength: number = 0;
                    outlineSources.forEach((src: number) => {
                        const rNum: number = this._renumberMap.get(src);
                        totalOutlineLength += lengths.get(rNum);
                    });
                    outlineMetric = {
                        firstObjectNumber: firstOutlineNum,
                        offset: offsets.get(firstOutlineNum),
                        count: outlineSources.length,
                        length: totalOutlineLength
                    };
                }
            }
        }
        const hintTable: _PdfLinearizationHintTable = new _PdfLinearizationHintTable();
        const result: { bytes: Uint8Array; sharedOffset: number; outlineOffset: number } =
            hintTable._encode(pageMetrics, sharedMetrics, outlineMetric, firstPageSources.length);
        return {
            bytes: Array.prototype.slice.call(result.bytes),
            sharedOffset: result.sharedOffset,
            outlineOffset: result.outlineOffset
        };
    }
}
