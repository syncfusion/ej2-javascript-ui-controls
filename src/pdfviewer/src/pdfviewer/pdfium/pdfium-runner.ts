import { Rect, Size } from './../ej2-drawings/index';

declare let importScripts: (...scripts: string[]) => void;
/**
 *@returns {void}
 */
export function PdfiumRunner(): void {
    const moduleString: string = 'Module';
    let pageLoaded: boolean = false;
    let moduleLoaded: boolean = false;
    const FPDF: any = {};
    let readBlockPtr: any;
    // Layer (optional content) support: names of hidden layers and per-page cache of layer object paths.
    let hiddenLayers: string[] = [];
    let layerObjectCache: any = {};
    let layerScratch: any = null;
    // eslint-disable-next-line
    var pdfiumWindow: any = pdfiumWindow ? pdfiumWindow : {};
    let documentDetails: DocumentInfo;
    const PDFiumModule: any = typeof ((pdfiumWindow as any)[`${moduleString}`]) !== 'undefined' ? ((pdfiumWindow as any)[`${moduleString}`]) : {};
    const F64: Float64ArrayConstructor = Float64Array;
    const H: any = (t: Float64ArrayConstructor, s: number, d: number[]) => (f: any) => {
        const [m, ...a] = (pdfiumWindow as any).heap(t, s);
        const v: number = f(...a.map((x: any) => x.p));
        if (!v) {
            m.free();
            return d;
        }
        const r: number[] = a.map((x: any) => x.v);
        m.free();
        return r;
    };

    Object.assign(FPDF, {
        LCD_TEXT: 0x02, // Set if using text rendering optimized for LCD display.
        NO_NATIVETEXT: 0x04, // Don't use the native text output available on some platforms
        GRAYSCALE: 0x08, // Grayscale output.
        DEBUG_INFO: 0x80, // Set if you want to get some debug info. Please discuss with Foxit first if you need to collect debug info.
        NO_CATCH: 0x100, // Set if you don't want to catch exception.
        RENDER_LIMITEDIMAGECACHE: 0x200, // Limit image cache size.
        RENDER_FORCEHALFTONE: 0x400, // Always use halftone for image stretching.
        PRINTING: 0x800, // Render for printing.
        REVERSE_BYTE_ORDER: 0x10, // Set whether render in a reverse Byte order, this flag only.
        // eslint-disable-next-line
        Bitmap_Gray: 1,
        // eslint-disable-next-line
        Bitmap_BGR: 2,
        // eslint-disable-next-line
        Bitmap_BGRx: 3,
        // eslint-disable-next-line
        Bitmap_BGRA: 4,
        LAST_ERROR: { // Last error types
            SUCCESS: 0,
            UNKNOWN: 1,
            FILE: 2,
            FORMAT: 3,
            PASSWORD: 4,
            SECURITY: 5,
            PAGE: 6
        }
    });

    /**
     *@returns {void}
     */
    function initializeFPDF(): void {
        (FPDF as any).Init = PDFiumModule.cwrap('FPDF_InitLibrary');
        (FPDF as any).RenderPageBitmap = PDFiumModule.cwrap('FPDF_RenderPageBitmap', '', ['number', 'number', 'number', 'number', 'number', 'number', 'number', 'number']);
        (FPDF as any).RenderPageBitmapWithMatrix = PDFiumModule.cwrap('FPDF_RenderPageBitmapWithMatrix', '', ['number', 'number', 'number', 'number', 'number']);
        // eslint-disable-next-line
        (FPDF as any).Bitmap_FillRect = PDFiumModule.cwrap('FPDFBitmap_FillRect', '', ['number', 'number', 'number', 'number', 'number', 'number']);
        // eslint-disable-next-line
        (FPDF as any).Bitmap_CreateEx = PDFiumModule.cwrap('FPDFBitmap_CreateEx', 'number', ['number', 'number', 'number', 'number', 'number']);
        // eslint-disable-next-line
        (FPDF as any).Bitmap_Destroy = PDFiumModule.cwrap('FPDFBitmap_Destroy', '', ['number']);
        (FPDF as any).LoadPage = PDFiumModule.cwrap('FPDF_LoadPage', 'number', ['number', 'number']);
        (FPDF as any).ClosePage = PDFiumModule.cwrap('FPDF_ClosePage', '', ['number']);
        (FPDF as any).LoadCustomDocument = PDFiumModule.cwrap('FPDF_LoadCustomDocument', 'number', ['number', 'string']);
        (FPDF as any).LoadMemDocument = PDFiumModule.cwrap('FPDF_LoadMemDocument', 'number', ['number', 'number', 'string']);
        (FPDF as any).GetPageSizeByIndex = PDFiumModule.cwrap('FPDF_GetPageSizeByIndex', 'number', ['number', 'number', 'number', 'number']);
        (FPDF as any).GetLastError = PDFiumModule.cwrap('FPDF_GetLastError', 'number');
        (FPDF as any).GetPageCount = PDFiumModule.cwrap('FPDF_GetPageCount', 'number', ['number']);
        (FPDF as any).CloseDocument = PDFiumModule.cwrap('FPDF_CloseDocument', '', ['number']);
        (FPDF as any).DestroyLibrary = PDFiumModule.cwrap('FPDF_DestroyLibrary');
        (FPDF as any).LoadTextPage = PDFiumModule.cwrap('FPDFText_LoadPage', 'number', ['number']);
        (FPDF as any).CloseTextPage = PDFiumModule.cwrap('FPDFText_ClosePage', '', ['number']);
        (FPDF as any).TextCountChars = PDFiumModule.cwrap('FPDFText_CountChars', 'number', ['number']);
        (FPDF as any).GetUnicodeChar = PDFiumModule.cwrap('FPDFText_GetUnicode', 'number', ['number']);
        (FPDF as any).GetCharBox = PDFiumModule.cwrap('FPDFText_GetCharBox', 'number', ['number', 'number', 'number', 'number', 'number']);
        (FPDF as any).GetPageRotation = PDFiumModule.cwrap('FPDFPage_GetRotation', 'number', ['number']);
        (FPDF as any).GetCharAngle = PDFiumModule.cwrap('FPDFText_GetCharAngle', 'number', ['number']);
        (FPDF as any).TextFindStart = PDFiumModule.cwrap('FPDFText_FindStart', '', ['number', 'number', 'number', 'number']);
        (FPDF as any).TextFindClose = PDFiumModule.cwrap('FPDFText_FindClose', '', ['number']);
        (FPDF as any).TextFindNext = PDFiumModule.cwrap('FPDFText_FindNext', '', ['number']);
        (FPDF as any).TextFindResultIndex = PDFiumModule.cwrap('FPDFText_GetSchResultIndex', '', ['number']);
        (FPDF as any).TextFindCount = PDFiumModule.cwrap('FPDFText_GetSchCount', '', ['number']);
        (FPDF as any).GetPageHeight = PDFiumModule.cwrap('FPDF_GetPageHeight', 'number', ['number']);
        (FPDF as any).GetPageHeight = PDFiumModule.cwrap('FPDF_GetPageHeight', 'number', ['number']);
        (FPDF as any).GetPageWidth = PDFiumModule.cwrap('FPDF_GetPageWidth', 'number', ['number']);
        (FPDF as any).GetAnnotCount = PDFiumModule.cwrap('FPDFPage_GetAnnotCount', 'number', ['number']);
        (FPDF as any).GetAnnot = PDFiumModule.cwrap('FPDFPage_GetAnnot', 'number', ['number', 'number']);
        (FPDF as any).CloseAnnot = PDFiumModule.cwrap('FPDFPage_CloseAnnot', '', ['number']);
        (FPDF as any).RemoveAnnot = PDFiumModule.cwrap('FPDFPage_RemoveAnnot', 'number', ['number', 'number']);
        (FPDF as any).AnnotGetRect = PDFiumModule.cwrap('FPDFAnnot_GetRect', 'number', ['number', 'number']);
        (FPDF as any).AnnotGetSubtype = PDFiumModule.cwrap('FPDFAnnot_GetSubtype', 'number', ['number']);
        (FPDF as any).AnnotGetStringValue = PDFiumModule.cwrap('FPDFAnnot_GetStringValue', 'number', ['number', 'string', 'number', 'number']);
        (FPDF as any).CreateNewDocument = PDFiumModule.cwrap('FPDF_CreateNewDocument', 'number', []);
        (FPDF as any).ImportPages = PDFiumModule.cwrap('FPDF_ImportPages', 'number', ['number', 'number', 'string', 'number']);
        (FPDF as any).SetPageRotation = PDFiumModule.cwrap('FPDFPage_SetRotation', '', ['number', 'number']);
        (FPDF as any).CountObjects = PDFiumModule.cwrap('FPDFPage_CountObjects', 'number', ['number']);
        (FPDF as any).GetObject = PDFiumModule.cwrap('FPDFPage_GetObject', 'number', ['number', 'number']);
        (FPDF as any).RemoveObject = PDFiumModule.cwrap('FPDFPage_RemoveObject', 'number', ['number', 'number']);
        (FPDF as any).DestroyObject = PDFiumModule.cwrap('FPDFPageObj_Destroy', '', ['number']);
        (FPDF as any).GenerateContent = PDFiumModule.cwrap('FPDFPage_GenerateContent', 'number', ['number']);
        (FPDF as any).GetCropBox = PDFiumModule.cwrap('FPDFPage_GetCropBox', 'number', ['number', 'number', 'number', 'number', 'number']);
        (FPDF as any).GetMediaBox = PDFiumModule.cwrap('FPDFPage_GetMediaBox', 'number', ['number', 'number', 'number', 'number', 'number']);
        // Layer (optional content) support
        (FPDF as any).GetObjectType = PDFiumModule.cwrap('FPDFPageObj_GetType', 'number', ['number']);
        (FPDF as any).CountMarks = PDFiumModule.cwrap('FPDFPageObj_CountMarks', 'number', ['number']);
        (FPDF as any).GetMark = PDFiumModule.cwrap('FPDFPageObj_GetMark', 'number', ['number', 'number']);
        (FPDF as any).MarkGetName = PDFiumModule.cwrap('FPDFPageObjMark_GetName', 'number', ['number', 'number', 'number', 'number']);
        (FPDF as any).MarkGetParamString = PDFiumModule.cwrap('FPDFPageObjMark_GetParamStringValue', 'number', ['number', 'number', 'number', 'number', 'number']);
        (FPDF as any).SetObjectActive = PDFiumModule.cwrap('FPDFPageObj_SetIsActive', 'number', ['number', 'number']);
        (FPDF as any).FormCountObjects = PDFiumModule.cwrap('FPDFFormObj_CountObjects', 'number', ['number']);
        (FPDF as any).FormGetObject = PDFiumModule.cwrap('FPDFFormObj_GetObject', 'number', ['number', 'number']);
        (pdfiumWindow as any).heap = (J: any, s: number) => {
            let E: any;
            switch (J) {
            case Int8Array: E = PDFiumModule.HEAP8; break;
            case Int16Array: E = PDFiumModule.HEAP16; break;
            case Int32Array: E = PDFiumModule.HEAP32; break;
            case Uint8Array: E = PDFiumModule.HEAPU8; break;
            case Uint16Array: E = PDFiumModule.HEAPU16; break;
            case Uint32Array: E = PDFiumModule.HEAPU32; break;
            case Float32Array: E = PDFiumModule.HEAPF32; break;
            case Float64Array: E = PDFiumModule.HEAPF64; break;
            }
            const Z: number = J.BYTES_PER_ELEMENT;
            const mallocFunction: any = PDFiumModule.asm && PDFiumModule.asm.malloc
                ? PDFiumModule.asm.malloc
                : PDFiumModule._malloc;
            const m: number = mallocFunction(s * Z);
            const a: any[] = Array(1 + s);
            const freeFunction: any = PDFiumModule.asm && PDFiumModule.asm.free
                ? PDFiumModule.asm.free
                : PDFiumModule._free;
            a[0] = ({ s, J, Z, E, m, free: () => freeFunction(m) });
            for (let i: number = 0; i < s; i++) { a[i + 1] = ({ p: m + (i * Z), get v(): any { return E[m / Z + i]; } }); }
            return a;
        };
    }


    /**
     *@returns {void}
     */
    function checkIfEverythingWasLoaded(): void {
        pageLoaded = true;
        if (pageLoaded || moduleLoaded) {
            startApp();
        }
    }

    PDFiumModule.onRuntimeInitialized = function (): void {
        moduleLoaded = true;
        checkIfEverythingWasLoaded();
    };

    /**
     *@returns {void}
     */
    function startApp(): void {
        initializeFPDF();
        if (pdfiumWindow.loaded) {
            pdfiumWindow.loaded();
        }
    }

    pdfiumWindow.onload = function (): void {
        pageLoaded = true;
        checkIfEverythingWasLoaded();
    };

    pdfiumWindow.loaded = function (): void {
        ctx.postMessage({ message: 'loaded' });
    };

    const ctx: Worker = self as any;
    ctx.onmessage = function (event: any): void {
        if (event.data.message === 'initialLoading') {
            importScripts(event.data.url + '/pdfium.js');
            PDFiumModule.url = event.data.url;
            PDFiumModule.onRuntimeInitialized = function (): void {
                moduleLoaded = true;
                checkIfEverythingWasLoaded();
                if (event.data.fonts && Object.keys(event.data.fonts).length > 0) {
                    const filePath: string = '/usr/share/fonts/';
                    if (PDFiumModule.FS && PDFiumModule.FS.createPath) {
                        PDFiumModule.FS.createPath('/', filePath, true, true);
                    } else {
                        PDFiumModule.FS_createPath('/', filePath, true, true);
                    }
                    for (const key in event.data.fonts) {
                        if (event.data.fonts[`${key}`] && key.indexOf('fallbackfonts') === -1) {
                            if (PDFiumModule.FS && PDFiumModule.FS.createDataFile) {
                                PDFiumModule.FS.createDataFile(filePath + key, null, event.data.fonts[`${key}`], true, true, true);
                            } else {
                                PDFiumModule.FS_createDataFile(filePath + key, null, event.data.fonts[`${key}`], true, true, true);
                            }
                        }
                    }
                }
            };
            (this as any)['PDFiumModule'](PDFiumModule);
        }
        else if (event.data.message === 'LoadPageCollection') {
            hiddenLayers = Array.isArray(event.data.hiddenLayers) ? event.data.hiddenLayers.slice() : [];
            layerObjectCache = {};
            if (documentDetails && event.data.skipOnReload) {
                const freeFunction: any = PDFiumModule.asm && PDFiumModule.asm.free
                    ? PDFiumModule.asm.free
                    : PDFiumModule._free;
                freeFunction(documentDetails.processor.wasmData.wasmBuffer);
                FPDF.CloseDocument(documentDetails.processor.wasmData.wasm);
                FPDF.DestroyLibrary();
                if (PDFiumModule.removeFunction && readBlockPtr) {
                    PDFiumModule.removeFunction(readBlockPtr);
                }
                documentDetails = null;
            }
            pdfiumWindow.fileByteArray = event.data.uploadedFile;
            const fileSize: number = pdfiumWindow.fileByteArray.length;
            FPDF.Init();
            if (PDFiumModule.asm && PDFiumModule.asm.malloc) {
                const wasmBuffer: number = PDFiumModule.asm.malloc(fileSize);
                PDFiumModule.HEAPU8.set(pdfiumWindow.fileByteArray, wasmBuffer);
                pdfiumWindow.fileByteArray = null;
                documentDetails = new DocumentInfo({
                    wasm: FPDF.LoadMemDocument(wasmBuffer, fileSize, event.data.password),
                    wasmBuffer: wasmBuffer
                });
            } else {
                const mallocFunction: any = PDFiumModule.asm && PDFiumModule.asm.malloc
                    ? PDFiumModule.asm.malloc
                    : PDFiumModule._malloc;
                const wasmBuffer: number = mallocFunction(fileSize);
                // create a custom loader for progressive loading
                const loader: any = createPDFCustomLoader(event.data.uploadedFile);

                // register the readBlock function in the wasm table
                readBlockPtr = PDFiumModule.addFunction((param: any, position: any, pBuf: any, size: any) => {
                    return loader.readBlock(position, pBuf, size);
                }, 'iiiii');

                const structSize: number = 12;
                const ptr: any = mallocFunction(structSize);
                const FPDF_FILEACCESS: any = {
                    mFileLen: loader.getFileSize(),
                    mGetBlock: readBlockPtr,
                    mParam: null
                };
                PDFiumModule.setValue(ptr, FPDF_FILEACCESS.mFileLen, 'i32');
                PDFiumModule.setValue(ptr + 4, FPDF_FILEACCESS.mGetBlock, '*');
                PDFiumModule.setValue(ptr + 8, FPDF_FILEACCESS.mParam ? FPDF_FILEACCESS.mParam : 0, '*');

                // console.log('Loading PDF document using custom loader...');

                // load the document using the custom loader
                const docHandle: any = FPDF.LoadCustomDocument(ptr, event.data.password);
                documentDetails = new DocumentInfo({
                    wasm: docHandle,
                    wasmBuffer: wasmBuffer
                });
            }
            pdfiumWindow.fileByteArray = null;
            ctx.postMessage({ message: 'PageLoaded', pageIndex: event.data.pageIndex, isZoomMode: event.data.isZoomMode});
        }
        else if (event.data.message === 'LoadPageStampCollection') {
            const fileSize: number = event.data.uploadedFile.length;
            FPDF.Init();
            const mallocFunction: any = PDFiumModule.asm && PDFiumModule.asm.malloc
                ? PDFiumModule.asm.malloc
                : PDFiumModule._malloc;
            const wasmBuffer: number = mallocFunction(fileSize);
            PDFiumModule.HEAPU8.set(event.data.uploadedFile, wasmBuffer);
            const documentDetailsNew: DocumentInfo = new DocumentInfo({
                wasm: FPDF.LoadMemDocument(wasmBuffer, fileSize, event.data.password),
                wasmBuffer: wasmBuffer
            });
            documentDetailsNew.pageSizes = new SizeF(event.data.pageSize[0], event.data.pageSize[1]);
            documentDetailsNew.pageRotation.push(event.data.rotation);
            const firstPage: Page = documentDetailsNew.getPage(event.data.pageIndex);
            const ImageData: any = event.data;
            const data: object = firstPage.render(null, ImageData.zoomFactor, false, null, null, null, true);
            (data as any).message = 'LoadedStamp';
            (data as any).annotName = event.data.AnnotName;
            (data as any).rubberStampAnnotationPageNumber = event.data.rubberStampAnnotationPageNumber;
            (data as any).annotationOrder = event.data.annotationOrder;
            (data as any).collectionOrder = event.data.collectionOrder;
            (data as any).isFormField = event.data.isFormField;
            if ((data as any).isFormField) {
                (data as any).message = 'LoadedStampForFormFields';
                (data as any).formFieldName = event.data.formFieldName;
                (data as any).formFieldList = event.data.formFieldList;
                (data as any).formFields = event.data.rubberStampAnnotation;
                (data as any).PageIndex = event.data.PageIndex;
            }
            ctx.postMessage(data);
        }
        if (documentDetails) {
            if (event.data.message === 'renderPage') {
                const firstPage: Page = documentDetails.getPage(event.data.pageIndex);
                const imageData: any = event.data;
                const data: any = firstPage.render(null, imageData.zoomFactor, imageData.isTextNeed, null, null,
                                                   imageData.textDetailsId, null, event.data.cropBoxRect, event.data.mediaBoxRect,
                                                   null, null, null, event.data.zoomRatio);
                if (event.data.ShowAnnotationAppearance) {
                    data.appearanceImages = documentDetails.processor.collectPageAppearances(event.data.pageIndex, imageData.zoomFactor);
                }
                ctx.postMessage(data);
            } else if (event.data.message === 'activeViewPortPageRender') {
                const firstPage: Page = documentDetails.getPage(event.data.pageIndex);
                const ImageData: any = event.data;
                const data: object = firstPage.activeViewPortRender(ImageData.zoomFactor, ImageData.textDetailsId,
                                                                    ImageData.viewportBounds, event.data.zoomRatio);
                ctx.postMessage(data);
            }
            else if (event.data.message === 'renderPageSearch') {
                const firstPage: Page = documentDetails.getPage(event.data.pageIndex);
                const ImageData: any = event.data;
                const data: object = firstPage.render(null, ImageData.zoomFactor, ImageData.isTextNeed, null, null,
                                                      ImageData.textDetailsId, null, event.data.cropBoxRect);
                (data as any).message = 'imageRenderedSearch';
                ctx.postMessage(data);
            }
            else if (event.data.message.indexOf('extractText') !== -1) {
                const firstPage: Page = documentDetails.getPage(event.data.pageIndex);
                const ImageData: any = event.data;
                const isSkipCharacterBounds: boolean = event.data.isSkipCharacterBounds;
                const data: object = firstPage.render('extractText', ImageData.zoomFactor, ImageData.isTextNeed, null, null,
                                                      ImageData.textDetailsId, null, null, null, null, isSkipCharacterBounds);
                (data as any).message = event.data.message;
                (data as any).isLayout = event.data.isLayout;
                (data as any).isRenderText = event.data.isRenderText;
                (data as any).jsonObject = event.data.jsonObject;
                (data as any).requestType = event.data.requestType;
                (data as any).annotationObject = event.data.annotationObject;
                (data as any).pageIndex = event.data.pageIndex;
                (data as any).options = event.data.options;
                (data as any).isAPI = event.data.isAPI;
                (data as any).isNeedToRender = event.data.isNeedToRender;
                ctx.postMessage(data);
            }
            else if (event.data.message === 'searchText') {
                const pagesCount: number = FPDF.GetPageCount(documentDetails.processor.wasmData.wasm);
                const startIndex: number = event.data.startIndex;
                const endIndex: number = event.data.endIndex;
                const isMatchCase: number = (event.data.matchCase === true) ? 1 : 0;
                const originalSearchTerm: string = event.data.searchWord;
                let totalOccurrencesCount: number = 0;
                const pageSearchCounts: any = {};
                const freeFunction: any = PDFiumModule.asm && PDFiumModule.asm.free ? PDFiumModule.asm.free : PDFiumModule._free;
                const normalizeStringForSearch: (s: string) => string = (s: string) => {
                    if (!s) { return s; }
                    const hasCurly: any = /[\u2018\u2019\u201B\u02BC\uFF07\u201C\u201D\uFF02]/.test(s);
                    return hasCurly
                        ? s.normalize('NFKC')
                            // eslint-disable-next-line
                            .replace(/[\u2018\u2019\u201B\u02BC\uFF07]/g, "'")
                            .replace(/[\u201C\u201D\uFF02]/g, '"')
                            .replace(/\u00A0/g, ' ')
                            // eslint-disable-next-line
                            .replace(/(\w)[’‘]/g, "$1'")
                        : s.replace(/'/g, '’').replace(/"/g, '”');
                };
                const normalizedSearchTerm: any = normalizeStringForSearch(originalSearchTerm);
                const needsNormalizedSearch: boolean = originalSearchTerm !== normalizedSearchTerm;
                const createSearch: any = (textPage: any, term: string) => {
                    const buffer: any = new Uint16Array(term.length + 1);
                    for (let i: number = 0; i < term.length; i++) {
                        buffer[i as number] = term.charCodeAt(i);
                    }
                    buffer[term.length] = 0;
                    const mallocFunction: any = PDFiumModule.asm && PDFiumModule.asm.malloc
                        ? PDFiumModule.asm.malloc
                        : PDFiumModule._malloc;
                    const pointer: number = mallocFunction(buffer.length * buffer.BYTES_PER_ELEMENT);
                    PDFiumModule.HEAPU16.set(buffer, pointer / Uint16Array.BYTES_PER_ELEMENT);
                    const handle: any = FPDF.TextFindStart(textPage, pointer, isMatchCase, 0);
                    return { handle, pointer };
                };
                for (let a: number = startIndex; a < endIndex; a++) {
                    const page: any = FPDF.LoadPage(documentDetails.processor.wasmData.wasm, a);
                    const textPage: any = FPDF.LoadTextPage(page);
                    const pageHeight: any = FPDF.GetPageHeight(page);
                    let search: { handle: any, pointer: number };
                    let pageHasMatches: boolean = false;
                    const originalSearch: any = createSearch(textPage, originalSearchTerm);
                    if (FPDF.TextFindNext(originalSearch.handle)) {
                        pageHasMatches = true;
                        FPDF.TextFindClose(originalSearch.handle);
                        search = {
                            handle: FPDF.TextFindStart(textPage, originalSearch.pointer, isMatchCase, 0),
                            pointer: originalSearch.pointer
                        };
                    } else {
                        FPDF.TextFindClose(originalSearch.handle);
                        freeFunction(originalSearch.pointer);
                    }
                    if (!pageHasMatches && needsNormalizedSearch) {
                        search = createSearch(textPage, normalizedSearchTerm);
                    } else if (!pageHasMatches) {
                        FPDF.ClosePage(page);
                        continue;
                    }
                    let pageOccurrence: number = -1;
                    while (FPDF.TextFindNext(search.handle)) {
                        totalOccurrencesCount++;
                        pageOccurrence++;
                        const charLength: any = FPDF.TextFindCount(search.handle);
                        const charStartIndex: any = FPDF.TextFindResultIndex(search.handle);
                        if (!pageSearchCounts[parseInt(a.toString(), 10)]) {
                            pageSearchCounts[parseInt(a.toString(), 10)] = { Indices: [], Bounds: {}, PageOccurrence: 0 };
                        }
                        if (!pageSearchCounts[parseInt(a.toString(), 10)].Bounds[parseInt(pageOccurrence.toString(), 10)]) {
                            pageSearchCounts[parseInt(a.toString(), 10)].Bounds[parseInt(pageOccurrence.toString(), 10)] = [];
                        }
                        pageSearchCounts[parseInt(a.toString(), 10)].Indices.push(startIndex);
                        let charLeft: number = Number.POSITIVE_INFINITY;
                        let charRight: number = 0;
                        let charBottom: number = Number.POSITIVE_INFINITY;
                        let charTop: number = 0;
                        for (let i: number = 0; i < charLength; i++) {
                            const resultPage: any = FPDF.GetUnicodeChar(textPage, charStartIndex + i);
                            const character: string = String.fromCharCode(resultPage);
                            if (character !== '\r') {
                                if (character !== '\n') {
                                    const result: any = H(F64, 4, [-1, -1, -1, -1])((left: any, right: any, bottom: any, top: any) =>
                                        FPDF.GetCharBox(textPage, charStartIndex + i, left, right, bottom, top)
                                    );
                                    charLeft = Math.min(charLeft, result[0]);
                                    charRight = Math.max(charRight, result[1]);
                                    charBottom = Math.min(charBottom, result[2]);
                                    charTop = Math.max(charTop, result[3]);
                                }
                            }
                            if (character === '\r') {
                                const characterBounds: RectAngle = new RectAngle((charLeft * (96 / 72)), ((pageHeight - (charTop - charBottom) - charBottom) * (96 / 72)), ((charRight - charLeft) * (96 / 72)), ((charTop - charBottom) * (96 / 72)), '', null);
                                pageSearchCounts[parseInt(a.toString(), 10)].Bounds[parseInt(pageOccurrence.toString(), 10)]
                                    .push(characterBounds);
                                pageSearchCounts[parseInt(a.toString(), 10)].Bounds[parseInt(pageOccurrence.toString(), 10)].sort(
                                    (a: any, b: any): number => {
                                        return a.Top === b.Top ? a.Left - b.Left : a.Top - b.Top;
                                    });
                                charLeft = Number.POSITIVE_INFINITY;
                                charRight = 0;
                                charBottom = Number.POSITIVE_INFINITY;
                                charTop = 0;
                            }
                        }
                        const characterBounds: RectAngle = new RectAngle((charLeft * (96 / 72)), ((pageHeight - (charTop - charBottom) - charBottom) * (96 / 72)), ((charRight - charLeft) * (96 / 72)), ((charTop - charBottom) * (96 / 72)), '', null);
                        pageSearchCounts[parseInt(a.toString(), 10)].Bounds[parseInt(pageOccurrence.toString(), 10)].push(characterBounds);
                        pageSearchCounts[parseInt(a.toString(), 10)].Bounds[parseInt(pageOccurrence.toString(), 10)].sort(
                            (a: any, b: any): number => {
                                return a.Top === b.Top ? a.Left - b.Left : a.Top - b.Top;
                            });
                        pageSearchCounts[parseInt(a.toString(), 10)].PageOccurrence = pageOccurrence + 1;
                    }
                    FPDF.TextFindClose(search.handle);
                    freeFunction(search.pointer);
                    FPDF.ClosePage(page);
                }
                const result: any = {
                    totalSearchCount: totalOccurrencesCount,
                    resultPages: pageSearchCounts,
                    message: 'textSearched',
                    searchWord: originalSearchTerm,
                    matchCase: event.data.matchCase,
                    isRequestsend: event.data.isRequestsend,
                    isCompletedSearch: (endIndex === pagesCount) ? true : false,
                    endIndex: endIndex
                };
                ctx.postMessage(result);
            }
            else if (event.data.message === 'renderThumbnail') {
                // eslint-disable-next-line
                const thumbnail: Promise<any> = new Promise((resolve, reject) => {
                    try {
                        const firstPage: Page = documentDetails.getPage(event.data.pageIndex);
                        if (firstPage.processor !== null && firstPage.processor !== undefined) {
                            const data: object = firstPage.render('thumbnail', null, event.data.isTextNeed, null, null, null, null, event.data.cropBoxRect, event.data.mediaBoxRect, null, event.data.isSkipCharacterBounds, event.data.imageSize);
                            (data as any).isRenderText = event.data.isRenderText;
                            (data as any).jsonObject = event.data.jsonObject;
                            (data as any).requestType = event.data.requestType;
                            resolve(data);
                        }
                    } catch (error) {
                        reject(error);
                    }
                });

                thumbnail.then((results: any) => {
                    ctx.postMessage(results);
                });
            }
            else if (event.data.message === 'renderPreviewTileImage') {
                const firstPage: Page = documentDetails.getPage(event.data.pageIndex);
                const data: object = firstPage.render('thumbnail', null, event.data.isTextNeed, null, null, null, null, null, null, null, event.data.isSkipCharacterBounds, event.data.imageSize);
                (data as any).message = 'renderPreviewTileImage';
                (data as any).isRenderText = event.data.isRenderText;
                (data as any).jsonObject = event.data.jsonObject;
                (data as any).requestType = event.data.requestType;
                (data as any).startIndex = event.data.startIndex;
                (data as any).endIndex = event.data.endIndex;
                (data as any).imageSize = event.data.imageSize;
                (data as any).initialLoad = event.data.initialLoad;
                ctx.postMessage(data);
            }
            else if (event.data.message === 'printImage') {
                const firstPage: Page = documentDetails.getPage(event.data.pageIndex);
                const data: object = firstPage.render('print', null, false, event.data.printScaleFactor, event.data.printDevicePixelRatio);
                ctx.postMessage(data);
            }
            else if (event.data.message === 'extractImage' || event.data.message === 'extractImages' ||
                     (event.data.message as string).indexOf('extractImage_') === 0 ||
                     (event.data.message as string).indexOf('extractImages_') === 0) {
                const firstPage: Page = documentDetails.getPage(event.data.pageIndex);
                const ImageData: any = event.data;
                const data: object = firstPage.render('extractImage', ImageData.zoomFactor, ImageData.isTextNeed, null, null,
                                                      ImageData.textDetailsId, null, null, null, event.data.size);
                (data as any).message = event.data.message;
                ctx.postMessage(data);
            }
            else if (event.data.message === 'renderImageAsTile') {
                const values: any = event.data;
                const firstPage: Page = documentDetails.getPage(event.data.pageIndex);
                const data: object = firstPage.renderTileImage(values.tileX, values.tileY, values.tileXCount, values.tileYCount,
                                                               values.zoomFactor, event.data.isTextNeed, event.data.textDetailsId,
                                                               event.data.cropBoxRect, event.data.mediaBoxRect);
                ctx.postMessage(data);
            }
            else if (event.data.message === 'renderImageAsTileSearch') {
                const values: any = event.data;
                const firstPage: Page = documentDetails.getPage(event.data.pageIndex);
                const data: object = firstPage.renderTileImage(values.tileX, values.tileY, values.tileXCount, values.tileYCount,
                                                               values.zoomFactor, event.data.isTextNeed, event.data.textDetailsId,
                                                               event.data.cropBoxRect, event.data.mediaBoxRect);
                (data as any).message = 'renderTileImageSearch';
                ctx.postMessage(data);
            }
            else if (event.data.message === 'getLayers') {
                ctx.postMessage(getDocumentLayers(event.data.startIndex, event.data.endIndex, event.data.requestId));
            }
            else if (event.data.message === 'setLayerVisibility') {
                hiddenLayers = Array.isArray(event.data.hiddenLayers) ? event.data.hiddenLayers.slice() : [];
                ctx.postMessage({ message: 'layerVisibilityChanged', hiddenLayers: hiddenLayers, requestId: event.data.requestId });
            }
            else if (event.data.message === 'renderAnnotationImage') {
                const data: any = documentDetails.processor.renderAnnotationImage(event.data.pageIndex, event.data.annotName,
                                                                                  event.data.annotIndex, event.data.zoomFactor);
                data.requestId = event.data.requestId;
                if (data.value) {
                    ctx.postMessage(data, [data.value.buffer]);
                } else {
                    ctx.postMessage(data);
                }
            }
            else if (event.data.message === 'unloadFPDF') {
                if (documentDetails) {
                    const freeFunction: any = PDFiumModule.asm && PDFiumModule.asm.free
                        ? PDFiumModule.asm.free
                        : PDFiumModule._free;
                    freeFunction(documentDetails.processor.wasmData.wasmBuffer);
                    FPDF.CloseDocument(documentDetails.processor.wasmData.wasm);
                    FPDF.DestroyLibrary();
                    if (PDFiumModule.removeFunction && readBlockPtr) {
                        PDFiumModule.removeFunction(readBlockPtr);
                    }
                    documentDetails = null;
                }
            }
        }
        if (event.data.message === 'unloadFPDF') {
            ctx.postMessage({ message: '' });
        }
    };

    /**
     * Allocates (once) the scratch memory used while reading marked-content names.
     *
     * @returns {any} - pointers to a UTF-16 buffer, an out-length slot and the ASCII key "Name".
     */
    function getLayerScratch(): any {
        if (!layerScratch) {
            const mallocFunction: any = PDFiumModule.asm && PDFiumModule.asm.malloc ? PDFiumModule.asm.malloc : PDFiumModule._malloc;
            const bufferSize: number = 1024;
            layerScratch = {
                buffer: mallocFunction(bufferSize), size: bufferSize, outLength: mallocFunction(4),
                nameKey: mallocFunction(8)
            };
            const key: string = 'Name';
            for (let i: number = 0; i < key.length; i++) {
                PDFiumModule.HEAPU8[layerScratch.nameKey + i] = key.charCodeAt(i);
            }
            PDFiumModule.HEAPU8[layerScratch.nameKey + key.length] = 0;
        }
        return layerScratch;
    }

    /**
     * @param {number} pointer - address of a UTF-16LE string.
     * @param {number} byteLength - length in bytes including the 2-byte terminator.
     * @returns {string} - decoded string.
     */
    function readUtf16(pointer: number, byteLength: number): string {
        let text: string = '';
        const start: number = pointer / 2;
        const end: number = start + (byteLength / 2) - 1;
        for (let i: number = start; i < end; i++) {
            text += String.fromCharCode(PDFiumModule.HEAPU16[parseInt(i.toString(), 10)]);
        }
        return text;
    }

    /**
     * Returns the layer (OCG) name of a page object, from its /OC marked-content tag, or null when it is not in a layer.
     *
     * @param {any} pageObject - page object handle.
     * @returns {string} - layer name or null.
     */
    function getObjectLayerName(pageObject: any): string {
        const markCount: number = FPDF.CountMarks(pageObject);
        if (markCount <= 0) {
            return null;
        }
        const scratch: any = getLayerScratch();
        for (let m: number = 0; m < markCount; m++) {
            const mark: any = FPDF.GetMark(pageObject, m);
            // Mark name must be "OC": UTF-16LE 'O','C',0 => 6 bytes.
            if (!mark || !FPDF.MarkGetName(mark, scratch.buffer, scratch.size, scratch.outLength) ||
                PDFiumModule.HEAP32[scratch.outLength / 4] !== 6 || PDFiumModule.HEAPU16[scratch.buffer / 2] !== 79 ||
                PDFiumModule.HEAPU16[(scratch.buffer / 2) + 1] !== 67) {
                continue;
            }
            // For an OCG the mark parameters are the OCG dictionary itself (/Type /OCG, /Name (...)).
            if (FPDF.MarkGetParamString(mark, scratch.nameKey, scratch.buffer, scratch.size, scratch.outLength)) {
                return readUtf16(scratch.buffer, PDFiumModule.HEAP32[scratch.outLength / 4]);
            }
        }
        return null;
    }

    /**
     * Scans a page (including objects inside Form XObjects) and groups object paths by layer name.
     * A path is the object index on the page, or an array of indices for objects nested inside form objects.
     *
     * @param {any} page - page handle.
     * @returns {any} - { layers: { [name]: path[] }, order: string[] }
     */
    function scanPageLayers(page: any): any {
        const layers: any = {};
        const order: string[] = [];
        const visit: any = (count: number, getObject: (index: number) => any, parentPath: number[]): void => {
            for (let i: number = 0; i < count; i++) {
                const pageObject: any = getObject(i);
                if (!pageObject) {
                    continue;
                }
                const name: string = getObjectLayerName(pageObject);
                if (name !== null) {
                    if (!layers[`${name}`]) {
                        layers[`${name}`] = [];
                        order.push(name);
                    }
                    layers[`${name}`].push(parentPath.length === 0 ? i : parentPath.concat(i));
                }
                if (FPDF.GetObjectType(pageObject) === 5) { // FPDF_PAGEOBJ_FORM: layers can be nested inside forms
                    visit(FPDF.FormCountObjects(pageObject), (j: number) => FPDF.FormGetObject(pageObject, j), parentPath.concat(i));
                }
            }
        };
        visit(FPDF.CountObjects(page), (i: number) => FPDF.GetObject(page, i), []);
        return { layers: layers, order: order };
    }

    /**
     * @param {any} page - page handle.
     * @param {number} pageIndex - page index (cache key).
     * @returns {any} - cached scan result for the page.
     */
    function getPageLayers(page: any, pageIndex: number): any {
        let entry: any = layerObjectCache[parseInt(pageIndex.toString(), 10)];
        if (!entry) {
            entry = scanPageLayers(page);
            layerObjectCache[parseInt(pageIndex.toString(), 10)] = entry;
        }
        return entry;
    }

    /**
     * Loads a page for rendering and deactivates every object that belongs to a hidden layer.
     * Deactivated objects are skipped by the renderer; the document itself is not modified
     * (the next FPDF_LoadPage parses the page again with all objects active).
     *
     * @param {any} documentHandle - document handle.
     * @param {number} pageIndex - page index.
     * @returns {any} - page handle; close it with FPDF.ClosePage.
     */
    function loadPageForRendering(documentHandle: any, pageIndex: number): any {
        const page: any = FPDF.LoadPage(documentHandle, pageIndex);
        if (!page || hiddenLayers.length === 0 || !documentDetails || documentHandle !== documentDetails.processor.wasmData.wasm) {
            return page;
        }
        if (typeof FPDF.SetObjectActive !== 'function') {
            hiddenLayers = [];
            return page;
        }
        const entry: any = getPageLayers(page, pageIndex);
        for (let h: number = 0; h < hiddenLayers.length; h++) {
            const paths: any[] = entry.layers[hiddenLayers[parseInt(h.toString(), 10)]];
            if (!paths) {
                continue;
            }
            for (let p: number = 0; p < paths.length; p++) {
                const path: any = paths[parseInt(p.toString(), 10)];
                let pageObject: any;
                if (typeof path === 'number') {
                    pageObject = FPDF.GetObject(page, path);
                } else {
                    pageObject = FPDF.GetObject(page, path[0]);
                    for (let k: number = 1; k < path.length && pageObject; k++) {
                        pageObject = FPDF.FormGetObject(pageObject, path[parseInt(k.toString(), 10)]);
                    }
                }
                if (pageObject) {
                    FPDF.SetObjectActive(pageObject, 0);
                }
            }
        }
        return page;
    }

    /**
     * Lists the layers used by the pages in [startIndex, endIndex).
     *
     * @param {number} startIndex - first page (default 0).
     * @param {number} endIndex - page after the last one (default page count).
     * @param {any} requestId - echoed back.
     * @returns {any} - layersLoaded message.
     */
    function getDocumentLayers(startIndex: number, endIndex: number, requestId: any): any {
        const documentHandle: any = documentDetails.processor.wasmData.wasm;
        const pageCount: number = FPDF.GetPageCount(documentHandle);
        const start: number = Math.max(0, startIndex ? startIndex : 0);
        const end: number = Math.min(pageCount, (endIndex !== undefined && endIndex !== null) ? endIndex : pageCount);
        const layerMap: any = {};
        const layers: any[] = [];
        const pages: any[] = [];
        for (let pageIndex: number = start; pageIndex < end; pageIndex++) {
            const page: any = FPDF.LoadPage(documentHandle, pageIndex);
            if (!page) {
                continue;
            }
            const entry: any = getPageLayers(page, pageIndex);
            const pageLayers: any[] = [];
            for (let i: number = 0; i < entry.order.length; i++) {
                const name: string = entry.order[parseInt(i.toString(), 10)];
                const objectCount: number = entry.layers[`${name}`].length;
                pageLayers.push({ name: name, objectCount: objectCount });
                if (!layerMap[`${name}`]) {
                    layerMap[`${name}`] = { name: name, objectCount: 0, pages: [], visible: hiddenLayers.indexOf(name) === -1 };
                    layers.push(layerMap[`${name}`]);
                }
                layerMap[`${name}`].objectCount += objectCount;
                layerMap[`${name}`].pages.push(pageIndex);
            }
            const pageSize: number[] = documentDetails.processor.getPageSize(pageIndex);
            pages.push({ pageIndex: pageIndex, width: pageSize[0], height: pageSize[1], layers: pageLayers });
            FPDF.ClosePage(page);
        }
        return { message: 'layersLoaded', requestId: requestId, pageCount: pageCount, startIndex: start, endIndex: end,
            layers: layers, pages: pages, hiddenLayers: hiddenLayers };
    }

    /**
     * @param {any} data - jsonObject
     * @returns {any} - any
     */
    function createPDFCustomLoader(data: any): any{
        return {
            getFileSize: () => data.length,
            readBlock: (offset: number, buffer: number, length: number) => {
                if (offset + length > data.length) {
                    console.error('Requested chunk is out of bounds');
                    return 0; // Return zero for error if out of bounds
                }

                for (let i: number = 0; i < length; i++) {
                    PDFiumModule.HEAPU8[buffer + i] = data[offset + i];
                }

                return 1;
            }
        };
    }

    class Page {
        public index: number;
        public src: string;
        public processor: Processor;
        constructor(index: number, processor?: Processor) {
            this.index = index;
            this.src = null;
            this.processor = processor;
        }
        public render(message: any, zoomFactor?: number, isTextNeed?: boolean, printScaleFactor?: any,
                      printDevicePixelRatio?: number, textDetailsId?: any, isTransparent?: boolean,
                      cropBoxRect?: Rect, mediaBoxRect?: Rect, size?: Size, isSkipCharacterBounds?: boolean,
                      imageSize?: number, zoomRatio?: number): object {
            return this.processor.render(this.index, message, zoomFactor, isTextNeed, printScaleFactor,
                                         printDevicePixelRatio, textDetailsId, isTransparent, cropBoxRect, mediaBoxRect, size,
                                         isSkipCharacterBounds, imageSize, zoomRatio);
        }
        public activeViewPortRender(zoomFactor: number, textDetailsId: any, viewPortBounds: any, zoomRatio: number): object {
            return this.processor.activeViewPortRender(this.index, zoomFactor, textDetailsId, viewPortBounds, zoomRatio);
        }
        public renderTileImage(x: any, y: any, tileX: any, tileY: any, zoomFactor?: number, isTextNeed?: boolean,
                               textDetailsId?: any, cropBoxRect?: Rect, mediaBoxRect?: Rect): object {
            return this.processor.renderTileImage(this.index, x, y, tileX, tileY, zoomFactor, isTextNeed, textDetailsId,
                                                  cropBoxRect, mediaBoxRect);
        }
    }

    class RectAngle {
        public X: number;
        public Y: number;
        public Width: number;
        public Height: number;
        public Bottom: number;
        public Right: number;
        public Top: number;
        public Left: number;
        public Text: string;
        public Rotation: number;
        constructor(X: number, Y: number, Width: number, Height: number, Text: string, Rotation: number) {
            this.X = X;
            this.Y = Y;
            this.Width = Width;
            this.Height = Height;
            this.Bottom = this.Y + this.Height;
            this.Right = this.X + this.Width;
            this.Top = this.Y;
            this.Left = this.X;
            this.Rotation = Rotation;
            this.Text = Text;
        }
    }

    class Processor {
        public wasmData: any;
        public TextBounds: any = [];
        public TextContent: any = [];
        public CharacterBounds: any = [];
        public Rotation: number;
        public PageText: string = '';
        constructor(wasmData: any) {
            this.wasmData = wasmData;
        }

        public renderAnnotationImage(pageIndex: number, annotName: string, annotIndex: number, zoomFactor: number): any {
            const result: any = { message: 'annotationImageRendered', pageIndex: pageIndex, annotName: annotName };
            const mallocFunction: any = PDFiumModule.asm && PDFiumModule.asm.malloc ? PDFiumModule.asm.malloc : PDFiumModule._malloc;
            const freeFunction: any = PDFiumModule.asm && PDFiumModule.asm.free ? PDFiumModule.asm.free : PDFiumModule._free;
            const scale: number = (96 / 72) * (zoomFactor ? zoomFactor : 1);
            let sourcePage: any = 0;
            let sourceAnnot: any = 0;
            let tempDocument: any = 0;
            let page: any = 0;
            let bitmap: any = 0;
            let heap: any = 0;
            try {
                sourcePage = (FPDF as any).LoadPage(this.wasmData.wasm, pageIndex);
                if (!sourcePage) {
                    result.error = 'page not found';
                    return result;
                }
                const targetIndex: number = this.findAnnotationIndex(sourcePage, annotName, annotIndex);
                if (targetIndex < 0) {
                    result.error = 'annotation not found';
                    return result;
                }
                sourceAnnot = (FPDF as any).GetAnnot(sourcePage, targetIndex);
                const rect: number[] = H(Float32Array, 4, null)((rectPointer: any) => (FPDF as any).AnnotGetRect(sourceAnnot, rectPointer));
                result.subtype = (FPDF as any).AnnotGetSubtype(sourceAnnot);
                result.annotName = this.getAnnotationString(sourceAnnot, 'NM');
                result.annotIndex = targetIndex;
                (FPDF as any).CloseAnnot(sourceAnnot);
                sourceAnnot = 0;
                (FPDF as any).ClosePage(sourcePage);
                sourcePage = 0;
                if (!rect) {
                    result.error = 'annotation rectangle not available';
                    return result;
                }
                const left: number = Math.min(rect[0], rect[2]);
                const right: number = Math.max(rect[0], rect[2]);
                const bottom: number = Math.min(rect[1], rect[3]);
                const top: number = Math.max(rect[1], rect[3]);
                if (right - left <= 0 || top - bottom <= 0) {
                    result.error = 'annotation has an empty rectangle';
                    return result;
                }
                const width: number = Math.max(1, Math.ceil((right - left) * scale));
                const height: number = Math.max(1, Math.ceil((top - bottom) * scale));
                tempDocument = (FPDF as any).CreateNewDocument();
                if (!tempDocument || !(FPDF as any).ImportPages(tempDocument, this.wasmData.wasm, (pageIndex + 1).toString(), 0)) {
                    result.error = 'page could not be copied';
                    return result;
                }
                page = (FPDF as any).LoadPage(tempDocument, 0);
                for (let i: number = (FPDF as any).CountObjects(page) - 1; i >= 0; i--) {
                    const pageObject: any = (FPDF as any).GetObject(page, i);
                    if ((FPDF as any).RemoveObject(page, pageObject)) {
                        (FPDF as any).DestroyObject(pageObject);
                    }
                }
                (FPDF as any).GenerateContent(page);
                for (let j: number = (FPDF as any).GetAnnotCount(page) - 1; j >= 0; j--) {
                    if (j !== targetIndex) {
                        (FPDF as any).RemoveAnnot(page, j);
                    }
                }
                (FPDF as any).SetPageRotation(page, 0);
                const pageBox: number[] = this.getPageBoxOrigin(page);
                const pageWidth: number = (FPDF as any).GetPageWidth(page);
                const pageHeight: number = (FPDF as any).GetPageHeight(page);
                heap = mallocFunction(width * height * 4);
                bitmap = (FPDF as any).Bitmap_CreateEx(width, height, (FPDF as any).Bitmap_BGRA, heap, width * 4);
                (FPDF as any).Bitmap_FillRect(bitmap, 0, 0, width, height, 0x00FFFFFF);
                const renderAnnotationFlag: number = 0x01;
                (FPDF as any).RenderPageBitmap(
                    bitmap, page,
                    Math.round(-(left - pageBox[0]) * scale),
                    Math.round(-(pageBox[1] - top) * scale),
                    Math.round(pageWidth * scale),
                    Math.round(pageHeight * scale),
                    0,
                    renderAnnotationFlag | (FPDF as any).REVERSE_BYTE_ORDER);
                const pixels: Uint8Array = PDFiumModule.HEAPU8.slice(heap, heap + (width * height * 4));
                result.value = pixels;
                result.width = width;
                result.height = height;
                result.zoomFactor = zoomFactor ? zoomFactor : 1;
                result.bounds = {
                    x: (left - pageBox[0]) * scale,
                    y: (pageBox[1] - top) * scale,
                    width: width,
                    height: height
                };
                return result;
            } catch (e) {
                result.error = e && e.message ? e.message : 'annotation appearance render failed';
                return result;
            } finally {
                if (bitmap) { (FPDF as any).Bitmap_Destroy(bitmap); }
                if (heap) { freeFunction(heap); }
                if (sourceAnnot) { (FPDF as any).CloseAnnot(sourceAnnot); }
                if (sourcePage) { (FPDF as any).ClosePage(sourcePage); }
                if (page) { (FPDF as any).ClosePage(page); }
                if (tempDocument) { (FPDF as any).CloseDocument(tempDocument); }
            }
        }

        public collectPageAppearances(pageIndex: number, zoomFactor: number): any[] {
            const appearances: any[] = [];
            const page: number =
                FPDF.LoadPage(this.wasmData.wasm, pageIndex);
            if (!page) {
                return appearances;
            }
            try {
                const annotCount: number =
                    FPDF.GetAnnotCount(page);
                for (let i: number = 0; i < annotCount; i++) {
                    const annot: number = FPDF.GetAnnot(page, i);
                    if (!annot) {
                        continue;
                    }
                    const annotName: string = this.getAnnotationString(annot, 'NM');
                    const annotationIT: string = this.getAnnotationString(annot, 'IT');
                    FPDF.CloseAnnot(annot);
                    let cacheKey: string = annotName;
                    if ((!cacheKey || cacheKey === '') && annotationIT) {
                        cacheKey = Math.abs(i).toString(36);
                    }
                    if (!cacheKey) {
                        // No /NM and no /IT: the image cannot be matched to a viewer annotation, and an
                        // empty key would collide with annotations that are still being drawn.
                        continue;
                    }
                    const imageData: any = this.renderAnnotationImage(pageIndex, annotName, i, zoomFactor);
                    if (imageData && imageData.value) {
                        imageData.cacheKey = cacheKey;
                        appearances.push(imageData);
                    }
                }
                return appearances;
            } finally {
                FPDF.ClosePage(page);
            }
        }
        private findAnnotationIndex(page: any, annotName: string, annotIndex: number): number {
            const count: number = (FPDF as any).GetAnnotCount(page);
            if (annotName) {
                for (let i: number = 0; i < count; i++) {
                    const annot: any = (FPDF as any).GetAnnot(page, i);
                    const name: string = this.getAnnotationString(annot, 'NM');
                    (FPDF as any).CloseAnnot(annot);
                    if (name === annotName) {
                        return i;
                    }
                }
                return -1;
            }
            return (annotIndex !== undefined && annotIndex !== null && annotIndex >= 0 && annotIndex < count) ? annotIndex : -1;
        }

        private getAnnotationString(annot: any, key: string): string {
            const byteLength: number = (FPDF as any).AnnotGetStringValue(annot, key, 0, 0);
            if (byteLength <= 2) {
                return '';
            }
            const mallocFunction: any = PDFiumModule.asm && PDFiumModule.asm.malloc ? PDFiumModule.asm.malloc : PDFiumModule._malloc;
            const freeFunction: any = PDFiumModule.asm && PDFiumModule.asm.free ? PDFiumModule.asm.free : PDFiumModule._free;
            const buffer: number = mallocFunction(byteLength);
            (FPDF as any).AnnotGetStringValue(annot, key, buffer, byteLength);
            let text: string = '';
            const start: number = buffer / 2;
            const end: number = start + (byteLength / 2) - 1;
            for (let i: number = start; i < end; i++) {
                text += String.fromCharCode(PDFiumModule.HEAPU16[parseInt(i.toString(), 10)]);
            }
            freeFunction(buffer);
            return text;
        }

        private getPageBoxOrigin(page: any): number[] {
            let box: number[] = H(Float32Array, 4, null)((l: any, b: any, r: any, t: any) => (FPDF as any).GetCropBox(page, l, b, r, t));
            if (!box) {
                box = H(Float32Array, 4, null)((l: any, b: any, r: any, t: any) => (FPDF as any).GetMediaBox(page, l, b, r, t));
            }
            if (!box) {
                return [0, (FPDF as any).GetPageHeight(page)];
            }
            return [Math.min(box[0], box[2]), Math.max(box[1], box[3])];
        }

        public getPageSize(i: number = 0): number[] {
            return H(F64, 2, [-1, -1])((w: any, h: any) => (FPDF as any).GetPageSizeByIndex(this.wasmData.wasm, i, w, h)).
                map((v: number) => parseInt((v * (96 / 72)).toString(), 10));
        }

        public getCharBounds(pagePointer: any, i: number = 0): number[] {
            return H(F64, 4, [-1, -1, -1, -1])((left: any, right: any, bottom: any, top: any) => (FPDF as any).
                GetCharBox(pagePointer, i, left, right, bottom, top));
        }

        public getRender(i: number = 0, w: any, h: any, isTextNeed: boolean, isTransparent?: boolean,
                         cropBoxRect?: Rect, mediaBoxRect?: Rect, isSkipCharacterBounds?: boolean): any {
            const flag: any = (FPDF as any).REVERSE_BYTE_ORDER;
            const mallocFunction: any = PDFiumModule.asm && PDFiumModule.asm.malloc
                ? PDFiumModule.asm.malloc
                : PDFiumModule._malloc;
            const heap: any = mallocFunction(w * h * 4);
            PDFiumModule.HEAPU8.fill(0, heap, heap + (w * h * 4));
            const bmap: any = (FPDF as any).Bitmap_CreateEx(w, h, (FPDF as any).Bitmap_BGRA, heap, w * 4);
            const page: any = loadPageForRendering(this.wasmData.wasm, i);
            (FPDF as any).Bitmap_FillRect(bmap, 0, 0, w, h, isTransparent ? 0x00FFFFFF : 0xFFFFFFFF);
            (FPDF as any).RenderPageBitmap(bmap, page, 0, 0, w, h, 0, flag);
            (FPDF as any).Bitmap_Destroy(bmap);
            this.textExtraction(page, i, isTextNeed, cropBoxRect, mediaBoxRect, isSkipCharacterBounds);
            (FPDF as any).ClosePage(page);
            return heap;
        }

        public getRenderWithOffset(pageIndex: number, renderWidth: number, renderHeight: number, viewerPortBounds: any): any {
            const mallocFn: any = PDFiumModule.asm && PDFiumModule.asm.malloc
                ? PDFiumModule.asm.malloc
                : PDFiumModule._malloc;
            const freeFn: any = PDFiumModule.asm && PDFiumModule.asm.free
                ? PDFiumModule.asm.free
                : PDFiumModule._free;

            const page: any = loadPageForRendering(this.wasmData.wasm, pageIndex);
            // Viewport coordinates
            const viewportWidth: number = viewerPortBounds.width;
            const viewportHeight: number = viewerPortBounds.height;
            const viewportX: number = viewerPortBounds.x;
            const viewportY: number = viewerPortBounds.y;
            const canvasWidth: number = viewerPortBounds.canvasWidth;
            const canvasHeight: number = viewerPortBounds.canvasHeight;
            // Calculate ratio between rendered page and current visible page
            const scaleX: number = renderWidth / canvasWidth;
            const scaleY: number = renderHeight / canvasHeight;

            const extraPercent: number = 0.1;
            const extraWidth: number = viewportWidth * extraPercent;
            const extraHeight: number = viewportHeight * extraPercent;
            const leftExtra: number = viewerPortBounds.isLeftEdge ? 0 : Math.min(extraWidth, viewportX);
            const topExtra: number = viewerPortBounds.isTopEdge ? 0 : Math.min(extraHeight, viewportY);
            const rightExtra: number = viewerPortBounds.isRightEdge ? 0 : extraWidth;
            const bottomExtra: number = viewerPortBounds.isBottomEdge ? 0 : extraHeight;
            // Scale viewport into render space
            const sourceX: number = Math.ceil((viewportX - leftExtra) * scaleX);
            const sourceY: number = Math.ceil((viewportY - topExtra) * scaleY);
            const bitmapWidth: number = Math.ceil((viewportWidth + leftExtra + rightExtra) * scaleX);
            const bitmapHeight: number = Math.ceil((viewportHeight + topExtra + bottomExtra) * scaleY);
            // Bitmap allocation
            const heap: any = mallocFn(bitmapWidth * bitmapHeight * 4);
            PDFiumModule.HEAPU8.fill(255, heap, heap + bitmapWidth * bitmapHeight * 4);
            const bitmap: any = FPDF.Bitmap_CreateEx(bitmapWidth, bitmapHeight, FPDF.Bitmap_BGRA, heap, bitmapWidth * 4);
            FPDF.Bitmap_FillRect( bitmap, 0, 0, bitmapWidth, bitmapHeight, 0xFFFFFFFF);
            FPDF.RenderPageBitmap(bitmap, page, -sourceX, -sourceY, renderWidth, renderHeight, 0, FPDF.REVERSE_BYTE_ORDER);
            const imageData: any = PDFiumModule.HEAPU8.slice( heap, heap + bitmapWidth * bitmapHeight * 4);
            FPDF.Bitmap_Destroy(bitmap);
            FPDF.ClosePage(page);
            freeFn(heap);
            return {
                imageData: imageData,
                width: bitmapWidth,
                height: bitmapHeight,
                extraLeft: leftExtra,
                extraTop: topExtra
            };
        }

        public textExtraction(pagePointer: any, pageIndex: number, isTextNeed: boolean, cropBoxRect?: Rect,
                              mediaBoxRect?: Rect, isSkipCharacterBounds?: boolean): void {
            if (isTextNeed) {
                // eslint-disable-next-line
                let [pageWidth, pageHeight] = this.getPageSize(pageIndex);
                if (mediaBoxRect && cropBoxRect && mediaBoxRect.y !== cropBoxRect.y) {
                    pageHeight = pageHeight + this.pointerToPixelConverter(mediaBoxRect && mediaBoxRect.y ? mediaBoxRect.y : 0);
                }
                const textPage: any = (FPDF as any).LoadTextPage(pagePointer);
                const pageRotation: any = (FPDF as any).GetPageRotation(pagePointer);
                const totalCharacterCount: any = (FPDF as any).TextCountChars(textPage);
                this.TextBounds = [];
                this.TextContent = [];
                this.CharacterBounds = [];
                let pageText: string = '';
                let minTop: number = 0;
                let maxBottom: number = 0;
                let minLeft: number = 0;
                let maxRight: number = 0;
                let top: any = [];
                let bottom: any = [];
                let left: any = [];
                let right: any = [];
                let wordBounds: any = [];
                let word: string = '';
                let wordMinLeft: number = 0;
                let wordMaxRight: number = 0;
                let wordMinTop: number = 0;
                let wordMaxBottom: number = 0;
                let wordRotation: number = 0;
                let wordStart: boolean = true;
                let isZeroWidthSpace: boolean = false;
                let isPreviousSpace: boolean = false;
                let startNewLine: boolean = false;
                const maximumSpaceForNewLine: number = 11;
                for (let charCount: number = 0; charCount <= totalCharacterCount; charCount++) {
                    if (!isSkipCharacterBounds) {
                        const result: any = (FPDF as any).GetUnicodeChar(textPage, charCount);
                        let rotationRadian: any = (FPDF as any).GetCharAngle(textPage, charCount);
                        const character: string = String.fromCharCode(result);
                        let [charLeft, charRight, charBottom, charTop] = this.getCharBounds(textPage, charCount);
                        let X: number = this.pointerToPixelConverter(charLeft) -
                        this.pointerToPixelConverter(mediaBoxRect && mediaBoxRect.x ? mediaBoxRect.x : (cropBoxRect ? cropBoxRect.x : 0));
                        let Y: number = (pageHeight + this.pointerToPixelConverter(cropBoxRect && cropBoxRect.y ? cropBoxRect.y : 0)) -
                        this.pointerToPixelConverter(charTop);
                        let Width: number = this.pointerToPixelConverter(charRight - charLeft);
                        let Height: number = this.pointerToPixelConverter(charTop - charBottom);
                        let rotationAngle: number = parseInt((rotationRadian * 180 / Math.PI).toString(), 10);
                        if (charCount < totalCharacterCount) {
                            pageText += character;
                            if (rotationAngle === 270 && pageRotation === 1) {
                                const newX: number =
                                    this.pointerToPixelConverter(charBottom) -
                                    this.pointerToPixelConverter(cropBoxRect && cropBoxRect.x ? cropBoxRect.x : 0);
                                const newY: number =
                                    this.pointerToPixelConverter(charLeft);
                                Height = this.pointerToPixelConverter(Height);
                                const currentCharacterBounds: RectAngle = new RectAngle(newX, newY, Width, Height, character,
                                                                                        rotationAngle);
                                this.CharacterBounds.push(currentCharacterBounds);
                            }
                            else {
                                const currentCharacterBounds: RectAngle = new RectAngle(X, Y, Width, Height, character, rotationAngle);
                                this.CharacterBounds.push(currentCharacterBounds);
                            }
                        }
                        if (pageRotation === 1 || pageRotation === 3) {
                            Y = (pageWidth) - this.pointerToPixelConverter(charTop);
                        }
                        switch (character) {
                        case '\0': {
                            // eslint-disable-next-line
                            minTop = Math.min.apply(Math, top);
                            // eslint-disable-next-line
                            maxBottom = Math.max.apply(Math, bottom);
                            // eslint-disable-next-line
                            minLeft = Math.min.apply(Math, left);
                            // eslint-disable-next-line
                            maxRight = Math.max.apply(Math, right);
                            const newWordBounds: RectAngle = new RectAngle(wordMinLeft, wordMinTop, wordMaxRight - wordMinLeft,
                                                                           wordMaxBottom - wordMinTop, word, wordRotation);
                            wordBounds.push(newWordBounds);
                            this.textBoundsCalculation(wordBounds, minTop, maxBottom, maxRight, minLeft,
                                                       pageRotation, pageWidth, pageHeight, totalCharacterCount);
                            wordBounds = [];
                            wordStart = true;
                            isPreviousSpace = false;
                            word = '';
                            top = [];
                            left = [];
                            bottom = [];
                            right = [];
                            minTop = 0;
                            maxBottom = 0;
                            minLeft = 0;
                            maxRight = 0;
                            break;
                        }
                        case '\r':
                            if (charCount < totalCharacterCount) {
                                const characterBounds: RectAngle = new RectAngle(X, Y, Width, Height, '\r\n', rotationAngle);
                                top.push(characterBounds.Top);
                                bottom.push(characterBounds.Bottom);
                                left.push(characterBounds.Left);
                                right.push(characterBounds.Right);
                                // eslint-disable-next-line
                                minTop = Math.min.apply(Math, top);
                                // eslint-disable-next-line
                                maxBottom = Math.max.apply(Math, bottom);
                                // eslint-disable-next-line
                                minLeft = Math.min.apply(Math, left);
                                // eslint-disable-next-line
                                maxRight = Math.max.apply(Math, right);
                                let newWordBounds: any;
                                if (wordStart === false) {
                                    newWordBounds = new RectAngle(wordMinLeft, wordMinTop, wordMaxRight - wordMinLeft,
                                                                  wordMaxBottom - wordMinTop, word, wordRotation);
                                    wordBounds.push(newWordBounds);
                                }
                                wordBounds.push(characterBounds);
                                this.textBoundsCalculation(wordBounds, minTop, maxBottom, maxRight, minLeft, pageRotation,
                                                           pageWidth, pageHeight, totalCharacterCount);
                                wordBounds = [];
                                wordStart = true;
                                isPreviousSpace = false;
                                word = '';
                                top = [];
                                left = [];
                                bottom = [];
                                right = [];
                                minTop = 0;
                                maxBottom = 0;
                                minLeft = 0;
                                maxRight = 0;
                                pageText += '\n';
                                rotationRadian = (FPDF as any).GetCharAngle(textPage, charCount);
                                [charLeft, charRight, charBottom, charTop] = this.getCharBounds(textPage, charCount);
                                X = this.pointerToPixelConverter(charLeft);
                                Y = (pageHeight) - this.pointerToPixelConverter(charTop);
                                Width = this.pointerToPixelConverter(charRight - charLeft);
                                Height = this.pointerToPixelConverter(charTop - charBottom);
                                rotationAngle = parseInt((rotationRadian * 180 / Math.PI).toString(), 10);
                                const currentCharacterBounds: RectAngle = new RectAngle(X, Y, Width, Height, character, rotationAngle);
                                this.CharacterBounds.push(currentCharacterBounds);
                                charCount++;
                            }
                            break;
                        case '\u0002':
                        case '\ufffe':
                            {
                                const characterBounds: any = new RectAngle(X, Y, Width, Height, character, rotationAngle);
                                top.push(characterBounds.Top);
                                bottom.push(characterBounds.Bottom);
                                left.push(characterBounds.Left);
                                right.push(characterBounds.Right);
                                // eslint-disable-next-line
                                minTop = Math.min.apply(Math, top);
                                // eslint-disable-next-line
                                maxBottom = Math.max.apply(Math, bottom);
                                // eslint-disable-next-line
                                minLeft = Math.min.apply(Math, left);
                                // eslint-disable-next-line
                                maxRight = Math.max.apply(Math, right);
                                let newWordBounds: any;
                                if (wordStart === false) {
                                    newWordBounds = new RectAngle(wordMinLeft, wordMinTop, wordMaxRight - wordMinLeft,
                                                                  wordMaxBottom - wordMinTop, word, wordRotation);
                                    wordBounds.push(newWordBounds);
                                }
                                if (character === '\u0002') {
                                    wordBounds.push(characterBounds);
                                }
                                this.textBoundsCalculation(wordBounds, minTop, maxBottom, maxRight, minLeft, pageRotation,
                                                           pageWidth, pageHeight, totalCharacterCount);
                                wordBounds = [];
                                wordStart = true;
                                isPreviousSpace = false;
                                word = '';
                                top = [];
                                left = [];
                                bottom = [];
                                right = [];
                                minTop = 0;
                                maxBottom = 0;
                                minLeft = 0;
                                maxRight = 0;
                            }
                            break;
                        default:
                            if (Width === 0 || Height === 0) {
                                isZeroWidthSpace = true;
                                // eslint-disable-next-line
                                minTop = Math.min.apply(Math, top);
                                // eslint-disable-next-line
                                maxBottom = Math.max.apply(Math, bottom);
                                // eslint-disable-next-line
                                minLeft = Math.min.apply(Math, left);
                                // eslint-disable-next-line
                                maxRight = Math.max.apply(Math, right);
                                let newWordBounds: any = new RectAngle(wordMinLeft, wordMinTop, wordMaxRight - wordMinLeft,
                                                                       wordMaxBottom - wordMinTop, word, wordRotation);
                                wordBounds.push(newWordBounds);
                                const characterBounds: RectAngle = new RectAngle(X, Y, Width, Height, character, rotationAngle);
                                wordMinTop = characterBounds.Top;
                                wordMaxBottom = characterBounds.Bottom;
                                wordMinLeft = characterBounds.Left;
                                wordMaxRight = characterBounds.Right;
                                word = character;
                                wordRotation = wordBounds[wordBounds.length - 1].Rotation;
                                newWordBounds = new RectAngle(wordMinLeft, wordMinTop, wordMaxRight - wordMinLeft,
                                                              wordMaxBottom - wordMinTop, word, wordRotation);
                                wordBounds.push(newWordBounds);
                                wordMinTop = 0;
                                wordMaxBottom = 0;
                                wordMinLeft = 0;
                                wordMaxRight = 0;
                                word = '';
                                wordRotation = 0;
                                wordStart = true;
                                isPreviousSpace = true;
                            }
                            else {
                                if (wordStart === true) {
                                    wordMinTop = Y;
                                    wordMaxBottom = Y + Height;
                                    wordMinLeft = X;
                                    wordMaxRight = X + Width;
                                }
                                const characterBounds: RectAngle = new RectAngle(X, Y, Width, Height, character, rotationAngle);
                                if (character !== ' ') {
                                    if (isPreviousSpace && wordBounds.length > 0 && (rotationAngle === wordBounds[0].Rotation)) {
                                        if ((rotationAngle === 180 || rotationAngle === 0) &&
                                        (Math.abs(characterBounds.Y - wordBounds[0].Y) > maximumSpaceForNewLine)) {
                                            startNewLine = true;
                                        }
                                        if ((rotationAngle === 270 || rotationAngle === 90) &&
                                        (Math.abs(characterBounds.X - wordBounds[0].X) > maximumSpaceForNewLine)) {
                                            startNewLine = true;
                                        }
                                    }
                                    if ((isZeroWidthSpace && wordBounds.length >= 1 &&
                                        wordBounds[wordBounds.length - 1].Rotation !== characterBounds.Rotation) || startNewLine) {
                                        isZeroWidthSpace = false;
                                        startNewLine = false;
                                        // eslint-disable-next-line
                                        minTop = Math.min.apply(Math, top);
                                        // eslint-disable-next-line
                                        maxBottom = Math.max.apply(Math, bottom);
                                        // eslint-disable-next-line
                                        minLeft = Math.min.apply(Math, left);
                                        // eslint-disable-next-line
                                        maxRight = Math.max.apply(Math, right);
                                        let newWordBounds: any;
                                        if (wordStart === false) {
                                            newWordBounds = new RectAngle(wordMinLeft, wordMinTop,
                                                                          wordMaxRight - wordMinLeft, wordMaxBottom - wordMinTop,
                                                                          word, wordRotation);
                                            wordBounds.push(newWordBounds);
                                        }
                                        this.textBoundsCalculation(wordBounds, minTop, maxBottom, maxRight, minLeft,
                                                                   pageRotation, pageWidth, pageHeight, totalCharacterCount);
                                        wordBounds = [];
                                        wordStart = true;
                                        word = '';
                                        top = [];
                                        left = [];
                                        bottom = [];
                                        right = [];
                                        minTop = 0;
                                        maxBottom = 0;
                                        minLeft = 0;
                                        maxRight = 0;
                                    }
                                    top.push(characterBounds.Top);
                                    bottom.push(characterBounds.Bottom);
                                    left.push(characterBounds.Left);
                                    right.push(characterBounds.Right);
                                    wordMinTop = Math.min(wordMinTop, characterBounds.Top);
                                    wordMaxBottom = Math.max(wordMaxBottom, characterBounds.Bottom);
                                    wordMinLeft = Math.min(wordMinLeft, characterBounds.Left);
                                    wordMaxRight = Math.max(wordMaxRight, characterBounds.Right);
                                    word += character;
                                    wordRotation = characterBounds.Rotation;
                                    wordStart = false;
                                    isPreviousSpace = false;
                                } else {
                                    let newWordBounds: RectAngle = new RectAngle(wordMinLeft, wordMinTop, wordMaxRight - wordMinLeft,
                                                                                 wordMaxBottom - wordMinTop, word, wordRotation);
                                    wordBounds.push(newWordBounds);
                                    wordMinTop = characterBounds.Top;
                                    wordMaxBottom = characterBounds.Bottom;
                                    wordMinLeft = characterBounds.Left;
                                    wordMaxRight = characterBounds.Right;
                                    word = character;
                                    wordRotation = characterBounds.Rotation;
                                    newWordBounds = new RectAngle(wordMinLeft, wordMinTop, wordMaxRight - wordMinLeft,
                                                                  wordMaxBottom - wordMinTop, word, wordRotation);
                                    wordBounds.push(newWordBounds);
                                    wordMinTop = 0;
                                    wordMaxBottom = 0;
                                    wordMinLeft = 0;
                                    wordMaxRight = 0;
                                    word = '';
                                    wordRotation = 0;
                                    wordStart = true;
                                    isPreviousSpace = true;
                                }
                            }
                            break;
                        }
                    }
                    else {
                        const result: any = (FPDF as any).GetUnicodeChar(textPage, charCount);
                        const character: string = String.fromCharCode(result);
                        if (charCount < totalCharacterCount) {
                            pageText += character;
                        }
                    }
                }
                (FPDF as any).CloseTextPage(textPage);
                this.Rotation = pageRotation;
                this.PageText = pageText;
            }
        }

        public pointerToPixelConverter(pointerValue: number): number {
            return (pointerValue * (96 / 72));
        }

        public textBoundsCalculation(wordBounds: any, minTop: number, maxBottom: number, maxRight: number,
                                     minLeft: number, pageRotation: number, pageWidth: number, pageHeight: number,
                                     totalCharacterCount: number): void {
            let newWordBounds: any;
            let hasInBetweenRotation: boolean = false;
            let inBetweenRotatedText: string = '';
            const maximumSpaceBetweenWords: number = 30;
            const minimumSpaceBetweenWords: number = 5;
            const sentence: string = wordBounds.reduce((word: string, rect: any) => word + rect.Text, '');
            const isRTLText: boolean = this.checkIsRtlText(sentence);
            if (totalCharacterCount >= 5000) {
                const newWordBoundsCollection: any = [];
                let k: number = 0;
                const updateBounds: any = (rect: any, bounds: { minX: number, minY: number, maxX: number, maxY: number }) => {
                    bounds.minX = Math.min(bounds.minX, rect.X);
                    bounds.minY = Math.min(bounds.minY, rect.Y);
                    bounds.maxX = Math.max(bounds.maxX, rect.X + rect.Width);
                    bounds.maxY = Math.max(bounds.maxY, rect.Y + rect.Height);
                };
                const getMostFrequentLineHeight: any = (lineHeights: number[], defaultHeight: number): number => {
                    return lineHeights.sort((a: any, b: any) =>
                        lineHeights.filter((v: any) => v === a).length - lineHeights.filter((v: any) => v === b).length
                    ).pop() || defaultHeight;
                };
                for (let i: number = 0; i < wordBounds.length; i++) {
                    let diff: number = 0;
                    if (i < wordBounds.length - 1) {
                        diff = wordBounds[parseInt((i + 1).toString(), 10)].Left - wordBounds[parseInt(i.toString(), 10)].Right;
                    }
                    if (diff >= minimumSpaceBetweenWords && wordBounds[parseInt(i.toString(), 10)].Text !== '\r\n') {
                        const bounds: any = {
                            minX: wordBounds[parseInt(k.toString(), 10)].X,
                            minY: wordBounds[parseInt(k.toString(), 10)].Y,
                            maxX: wordBounds[parseInt(k.toString(), 10)].X,
                            maxY: wordBounds[parseInt(k.toString(), 10)].Y
                        };
                        let inBetweenRotatedText: string = '';
                        const lineHeights: number[] = [];
                        for (let j: number = k; j <= i; j++) {
                            const rect: any = wordBounds[parseInt(j.toString(), 10)];
                            updateBounds(rect, bounds);
                            lineHeights.push(rect.Height);
                            inBetweenRotatedText += rect.Text;
                        }
                        const combinedWidth: number = bounds.maxX - bounds.minX;
                        const combinedHeight: number = bounds.maxY - bounds.minY;
                        const newWordBounds: any = new RectAngle(bounds.minX, bounds.minY, combinedWidth, combinedHeight,
                                                                 inBetweenRotatedText, wordBounds[0].Rotation);
                        newWordBoundsCollection.push(newWordBounds);
                        k = i + 1;
                    } else if (newWordBoundsCollection.length === 0 && i === wordBounds.length - 1) {
                        const bounds: any = { minX: wordBounds[0].X, minY: wordBounds[0].Y, maxX: wordBounds[0].X, maxY: wordBounds[0].Y };
                        wordBounds.forEach((rect: any) => {
                            updateBounds(rect, bounds);
                        });
                        const combinedWidth: number = bounds.maxX - bounds.minX;
                        const combinedHeight: number = bounds.maxY - bounds.minY;
                        const inBetweenRotatedText: string = wordBounds.map((rect: any) => rect.Text).join('');
                        const newWordBounds: any = new RectAngle(bounds.minX, bounds.minY, combinedWidth, combinedHeight,
                                                                 inBetweenRotatedText, wordBounds[0].Rotation);
                        wordBounds = [newWordBounds];
                    } else if (i === wordBounds.length - 1) {
                        const bounds: any = {
                            minX: wordBounds[parseInt(k.toString(), 10)].X,
                            minY: wordBounds[parseInt(k.toString(), 10)].Y,
                            maxX: wordBounds[parseInt(k.toString(), 10)].X,
                            maxY: wordBounds[parseInt(k.toString(), 10)].Y
                        };
                        let inBetweenRotatedText: string = '';
                        const lineHeights: number[] = [];
                        for (let j: number = k; j <= i; j++) {
                            const rect: any = wordBounds[parseInt(j.toString(), 10)];
                            updateBounds(rect, bounds);
                            lineHeights.push(rect.Height);
                            inBetweenRotatedText += rect.Text;
                        }
                        const combinedWidth: number = bounds.maxX - bounds.minX;
                        const combinedHeight: number = bounds.maxY - bounds.minY;
                        const newWordBounds: any = new RectAngle(bounds.minX, bounds.minY, combinedWidth, combinedHeight,
                                                                 inBetweenRotatedText, wordBounds[0].Rotation);
                        newWordBoundsCollection.push(newWordBounds);
                    }
                }
                if (newWordBoundsCollection.length > 0) {
                    wordBounds = newWordBoundsCollection;
                }
            }
            for (let count: number = 0; count < wordBounds.length; count++) {
                const textRotation: number = wordBounds[parseInt(count.toString(), 10)].Rotation;
                if (textRotation === 0 || textRotation === 180) {
                    if (hasInBetweenRotation) {
                        this.TextBounds.push(newWordBounds);
                        this.TextContent.push(inBetweenRotatedText);
                        inBetweenRotatedText = '';
                    }
                    hasInBetweenRotation = false;
                    if (pageRotation === 0) {
                        newWordBounds = new RectAngle(wordBounds[parseInt(count.toString(), 10)].Left, minTop,
                                                      wordBounds[parseInt(count.toString(), 10)].Width, maxBottom - minTop,
                                                      wordBounds[parseInt(count.toString(), 10)].Text, textRotation);
                    } else if (pageRotation === 1) {
                        newWordBounds = new RectAngle(pageWidth - minTop, wordBounds[parseInt(count.toString(), 10)].Left,
                                                      wordBounds[parseInt(count.toString(), 10)].Width, maxBottom - minTop,
                                                      wordBounds[parseInt(count.toString(), 10)].Text, textRotation);
                    } else if (pageRotation === 2) {
                        newWordBounds = new RectAngle(pageWidth - wordBounds[parseInt(count.toString(), 10)].Left, pageHeight - minTop,
                                                      wordBounds[parseInt(count.toString(), 10)].Width, maxBottom - minTop,
                                                      wordBounds[parseInt(count.toString(), 10)].Text, textRotation);
                    } else if (pageRotation === 3) {
                        newWordBounds = new RectAngle(minTop, pageHeight - wordBounds[parseInt(count.toString(), 10)].Left,
                                                      wordBounds[parseInt(count.toString(), 10)].Width, maxBottom - minTop,
                                                      wordBounds[parseInt(count.toString(), 10)].Text, textRotation);
                    }
                } else if (textRotation === 90 || textRotation === 270) {
                    if (hasInBetweenRotation) {
                        this.TextBounds.push(newWordBounds);
                        this.TextContent.push(inBetweenRotatedText);
                        inBetweenRotatedText = '';
                    }
                    hasInBetweenRotation = false;
                    if (pageRotation === 0) {
                        newWordBounds = new RectAngle(minLeft, wordBounds[parseInt(count.toString(), 10)].Top, maxRight - minLeft,
                                                      wordBounds[parseInt(count.toString(), 10)].Height,
                                                      wordBounds[parseInt(count.toString(), 10)].Text,
                                                      textRotation);
                    } else if (pageRotation === 1) {
                        newWordBounds = new RectAngle(pageWidth - wordBounds[parseInt(count.toString(), 10)].Top, minLeft,
                                                      maxRight - minLeft, wordBounds[parseInt(count.toString(), 10)].Height,
                                                      wordBounds[parseInt(count.toString(), 10)].Text, textRotation);
                    } else if (pageRotation === 2) {
                        newWordBounds = new RectAngle(pageWidth - minLeft, pageHeight - wordBounds[parseInt(count.toString(), 10)].Top,
                                                      maxRight - minLeft, wordBounds[parseInt(count.toString(), 10)].Height,
                                                      wordBounds[parseInt(count.toString(), 10)].Text, textRotation);
                    } else if (pageRotation === 3) {
                        newWordBounds = new RectAngle(wordBounds[parseInt(count.toString(), 10)].Top, pageHeight - minLeft,
                                                      maxRight - minLeft, wordBounds[parseInt(count.toString(), 10)].Height,
                                                      wordBounds[parseInt(count.toString(), 10)].Text, textRotation);
                    }
                } else if (!hasInBetweenRotation) {
                    hasInBetweenRotation = true;
                    inBetweenRotatedText += wordBounds[parseInt(count.toString(), 10)].Text;
                    if (pageRotation === 0) {
                        newWordBounds = new RectAngle(wordBounds[parseInt(count.toString(), 10)].Left, minTop, maxRight - minLeft,
                                                      maxBottom - minTop, wordBounds[parseInt(count.toString(), 10)].Text, textRotation);
                    } else if (pageRotation === 1) {
                        newWordBounds = new RectAngle(pageWidth - minTop, wordBounds[parseInt(count.toString(), 10)].Left,
                                                      maxRight - minLeft, maxBottom - minTop,
                                                      wordBounds[parseInt(count.toString(), 10)].Text, textRotation);
                    } else if (pageRotation === 2) {
                        newWordBounds = new RectAngle(pageWidth - wordBounds[parseInt(count.toString(), 10)].Left,
                                                      pageHeight - minTop, maxRight - minLeft, maxBottom - minTop,
                                                      wordBounds[parseInt(count.toString(), 10)].Text,
                                                      textRotation);
                    } else if (pageRotation === 3) {
                        newWordBounds = new RectAngle(minTop, pageHeight - wordBounds[parseInt(count.toString(), 10)].Left,
                                                      maxRight - minLeft, maxBottom - minTop,
                                                      wordBounds[parseInt(count.toString(), 10)].Text, textRotation);
                    }
                } else {
                    inBetweenRotatedText += wordBounds[parseInt(count.toString(), 10)].Text;
                }
                if (!hasInBetweenRotation && wordBounds[parseInt(count.toString(), 10)].Text === ' ' && count !== 0 && count + 1 <= wordBounds.length) {
                    if (!isRTLText) {
                        if (count + 1 !== wordBounds.length) {
                            let spaceWidth: number = 0;
                            switch (textRotation) {
                            case 0:
                                spaceWidth = wordBounds[count + 1].Left - (wordBounds[count - 1].Left + wordBounds[count - 1].Width);
                                if (maximumSpaceBetweenWords < spaceWidth || spaceWidth < 0) {
                                    spaceWidth = 0;
                                }
                                if (pageRotation === 0) {
                                    newWordBounds = new RectAngle(wordBounds[count - 1].Left + wordBounds[count - 1].Width,
                                                                  minTop, spaceWidth, maxBottom - minTop,
                                                                  wordBounds[parseInt(count.toString(), 10)].Text,
                                                                  textRotation);
                                } else if (pageRotation === 1) {
                                    newWordBounds = new RectAngle(pageWidth - minTop,
                                                                  wordBounds[count - 1].Left + wordBounds[count - 1].Width, spaceWidth,
                                                                  maxBottom - minTop,
                                                                  wordBounds[parseInt(count.toString(), 10)].Text, textRotation);
                                } else if (pageRotation === 2) {
                                    newWordBounds = new RectAngle(pageWidth - (wordBounds[count - 1].Left +
                                        wordBounds[count - 1].Width), pageHeight - minTop, spaceWidth, maxBottom - minTop,
                                                                  wordBounds[parseInt(count.toString(), 10)].Text, textRotation);
                                } else if (pageRotation === 3) {
                                    newWordBounds = new RectAngle(minTop, pageHeight - (wordBounds[count - 1].Left +
                                        wordBounds[count - 1].Width), spaceWidth, maxBottom - minTop,
                                                                  wordBounds[parseInt(count.toString(), 10)].Text, textRotation);
                                }
                                break;
                            case 90:
                                spaceWidth = wordBounds[count + 1].Top - (wordBounds[count - 1].Top + wordBounds[count - 1].Height);
                                if (maximumSpaceBetweenWords < spaceWidth || spaceWidth < 0) {
                                    spaceWidth = 0;
                                }
                                if (pageRotation === 0) {
                                    newWordBounds = new RectAngle(minLeft, wordBounds[count - 1].Top + wordBounds[count - 1].Height,
                                                                  maxRight - minLeft, spaceWidth,
                                                                  wordBounds[parseInt(count.toString(), 10)].Text,
                                                                  textRotation);
                                } else if (pageRotation === 1) {
                                    newWordBounds = new RectAngle(pageWidth - (wordBounds[count - 1].Top +
                                        wordBounds[count - 1].Height), minLeft, maxRight - minLeft, spaceWidth,
                                                                  wordBounds[parseInt(count.toString(), 10)].Text, textRotation);
                                } else if (pageRotation === 2) {
                                    newWordBounds = new RectAngle(pageWidth - minLeft, pageHeight - (wordBounds[count - 1].Top +
                                        wordBounds[count - 1].Height), maxRight - minLeft, spaceWidth,
                                                                  wordBounds[parseInt(count.toString(), 10)].Text, textRotation);
                                } else if (pageRotation === 3) {
                                    newWordBounds = new RectAngle((wordBounds[count - 1].Top + wordBounds[count - 1].Height),
                                                                  pageHeight - minLeft, maxRight - minLeft, spaceWidth,
                                                                  wordBounds[parseInt(count.toString(), 10)].Text, textRotation);
                                }
                                break;
                            case 180:
                                spaceWidth = wordBounds[count - 1].Left - (wordBounds[count + 1].Left + wordBounds[count + 1].Width);
                                if (maximumSpaceBetweenWords < spaceWidth || spaceWidth < 0) {
                                    spaceWidth = 0;
                                }
                                if (pageRotation === 0) {
                                    newWordBounds = new RectAngle(wordBounds[count + 1].Left + wordBounds[count + 1].Width,
                                                                  minTop, spaceWidth, maxBottom - minTop,
                                                                  wordBounds[parseInt(count.toString(), 10)].Text,
                                                                  textRotation);
                                } else if (pageRotation === 1) {
                                    newWordBounds = new RectAngle(pageWidth - minTop, wordBounds[count + 1].Left +
                                        wordBounds[count + 1].Width, spaceWidth, maxBottom - minTop,
                                                                  wordBounds[parseInt(count.toString(), 10)].Text, textRotation);
                                } else if (pageRotation === 2) {
                                    newWordBounds = new RectAngle(pageWidth - (wordBounds[count + 1].Left +
                                        wordBounds[count + 1].Width), pageHeight - minTop, spaceWidth, maxBottom - minTop,
                                                                  wordBounds[parseInt(count.toString(), 10)].Text, textRotation);
                                } else if (pageRotation === 3) {
                                    newWordBounds = new RectAngle(minTop, pageHeight - (wordBounds[count + 1].Left +
                                        wordBounds[count + 1].Width), spaceWidth, maxBottom - minTop,
                                                                  wordBounds[parseInt(count.toString(), 10)].Text, textRotation);
                                }
                                break;
                            case 270:
                                spaceWidth = wordBounds[count - 1].Top - (wordBounds[count + 1].Top + wordBounds[count + 1].Height);
                                if (maximumSpaceBetweenWords < spaceWidth || spaceWidth < 0) {
                                    spaceWidth = 0;
                                }
                                if (pageRotation === 0) {
                                    newWordBounds = new RectAngle(minLeft, wordBounds[count + 1].Top + wordBounds[count + 1].Height,
                                                                  maxRight - minLeft, spaceWidth,
                                                                  wordBounds[parseInt(count.toString(), 10)].Text, textRotation);
                                } else if (pageRotation === 1) {
                                    newWordBounds = new RectAngle(pageWidth - (wordBounds[count + 1].Top +
                                        wordBounds[count + 1].Height), minLeft, maxRight - minLeft, spaceWidth,
                                                                  wordBounds[parseInt(count.toString(), 10)].Text, textRotation);
                                } else if (pageRotation === 2) {
                                    newWordBounds = new RectAngle(pageWidth - minLeft, pageHeight -
                                        (wordBounds[count + 1].Top + wordBounds[count + 1].Height), maxRight - minLeft,
                                                                  spaceWidth, wordBounds[parseInt(count.toString(), 10)].Text,
                                                                  textRotation);
                                } else if (pageRotation === 3) {
                                    newWordBounds = new RectAngle((wordBounds[count + 1].Top + wordBounds[count + 1].Height),
                                                                  pageHeight - minLeft, maxRight - minLeft, spaceWidth,
                                                                  wordBounds[parseInt(count.toString(), 10)].Text, textRotation);
                                }
                                break;
                            }
                        } else {
                            switch (textRotation) {
                            case 90:
                                if (pageRotation === 0) {
                                    newWordBounds = new RectAngle(minLeft, wordBounds[count - 1].Top + wordBounds[count - 1].Height,
                                                                  maxRight - minLeft, wordBounds[parseInt(count.toString(), 10)].Height,
                                                                  wordBounds[parseInt(count.toString(), 10)].Text, textRotation);
                                } else if (pageRotation === 1) {
                                    newWordBounds = new RectAngle(pageWidth - (wordBounds[count - 1].Top +
                                        wordBounds[count - 1].Height), minLeft, maxRight - minLeft,
                                                                  wordBounds[parseInt(count.toString(), 10)].Height,
                                                                  wordBounds[parseInt(count.toString(), 10)].Text, textRotation);
                                } else if (pageRotation === 2) {
                                    newWordBounds = new RectAngle(pageWidth - minLeft, pageHeight -
                                        (wordBounds[count - 1].Top + wordBounds[count - 1].Height),
                                                                  maxRight - minLeft, wordBounds[parseInt(count.toString(), 10)].Height,
                                                                  wordBounds[parseInt(count.toString(), 10)].Text, textRotation);
                                } else if (pageRotation === 3) {
                                    newWordBounds = new RectAngle((wordBounds[count - 1].Top + wordBounds[count - 1].Height),
                                                                  pageHeight - minLeft, maxRight - minLeft,
                                                                  wordBounds[parseInt(count.toString(), 10)].Height,
                                                                  wordBounds[parseInt(count.toString(), 10)].Text, textRotation);
                                }
                                break;
                            case 270:
                                if (pageRotation === 0) {
                                    newWordBounds = new RectAngle(minLeft, wordBounds[count - 1].Top -
                                        wordBounds[parseInt(count.toString(), 10)].Height, maxRight - minLeft,
                                                                  wordBounds[parseInt(count.toString(), 10)].Height,
                                                                  wordBounds[parseInt(count.toString(), 10)].Text, textRotation);
                                } else if (pageRotation === 1) {
                                    newWordBounds = new RectAngle(pageWidth - (wordBounds[count - 1].Top -
                                        wordBounds[parseInt(count.toString(), 10)].Height), minLeft, maxRight - minLeft,
                                                                  wordBounds[parseInt(count.toString(), 10)].Height,
                                                                  wordBounds[parseInt(count.toString(), 10)].Text, textRotation);
                                } else if (pageRotation === 2) {
                                    newWordBounds = new RectAngle(pageWidth - minLeft, pageHeight -
                                        wordBounds[count - 1].Top - wordBounds[parseInt(count.toString(), 10)].Height,
                                                                  maxRight - minLeft, wordBounds[parseInt(count.toString(), 10)].Height,
                                                                  wordBounds[parseInt(count.toString(), 10)].Text, textRotation);
                                } else if (pageRotation === 3) {
                                    newWordBounds = new RectAngle((wordBounds[count - 1].Top -
                                        wordBounds[parseInt(count.toString(), 10)].Height), pageHeight - minLeft,
                                                                  maxRight - minLeft, wordBounds[parseInt(count.toString(), 10)].Height,
                                                                  wordBounds[parseInt(count.toString(), 10)].Text, textRotation);
                                }
                                break;
                            case 180:
                                if (pageRotation === 0) {
                                    newWordBounds = new RectAngle(wordBounds[count - 1].Left -
                                        wordBounds[parseInt(count.toString(), 10)].Width, minTop,
                                                                  wordBounds[parseInt(count.toString(), 10)].Width, maxBottom - minTop,
                                                                  wordBounds[parseInt(count.toString(), 10)].Text, textRotation);
                                } else if (pageRotation === 1) {
                                    newWordBounds = new RectAngle((pageWidth - minTop), wordBounds[count - 1].Left -
                                    wordBounds[parseInt(count.toString(), 10)].Width,
                                                                  wordBounds[parseInt(count.toString(), 10)].Width, maxBottom - minTop,
                                                                  wordBounds[parseInt(count.toString(), 10)].Text, textRotation);
                                } else if (pageRotation === 2) {
                                    newWordBounds = new RectAngle(pageWidth - (wordBounds[count - 1].Left -
                                        wordBounds[parseInt(count.toString(), 10)].Width), pageHeight - minTop,
                                                                  wordBounds[parseInt(count.toString(), 10)].Width, maxBottom - minTop,
                                                                  wordBounds[parseInt(count.toString(), 10)].Text, textRotation);
                                } else if (pageRotation === 3) {
                                    newWordBounds = new RectAngle(minTop, pageHeight - (wordBounds[count - 1].Left -
                                        wordBounds[parseInt(count.toString(), 10)].Width),
                                                                  wordBounds[parseInt(count.toString(), 10)].Width, maxBottom - minTop,
                                                                  wordBounds[parseInt(count.toString(), 10)].Text, textRotation);
                                }
                                break;
                            case 0:
                                if (pageRotation === 0) {
                                    newWordBounds = new RectAngle(wordBounds[count - 1].Left + wordBounds[count - 1].Width,
                                                                  minTop, wordBounds[parseInt(count.toString(), 10)].Width,
                                                                  maxBottom - minTop,
                                                                  wordBounds[parseInt(count.toString(), 10)].Text, textRotation);
                                } else if (pageRotation === 1) {
                                    newWordBounds = new RectAngle(pageWidth - minTop, wordBounds[count - 1].Left +
                                        wordBounds[count - 1].Width, wordBounds[parseInt(count.toString(), 10)].Width,
                                                                  maxBottom - minTop, wordBounds[parseInt(count.toString(), 10)].Text,
                                                                  textRotation);
                                } else if (pageRotation === 2) {
                                    newWordBounds = new RectAngle(pageWidth - (wordBounds[count - 1].Left +
                                        wordBounds[count - 1].Width), pageHeight - minTop,
                                                                  wordBounds[parseInt(count.toString(), 10)].Width, maxBottom - minTop,
                                                                  wordBounds[parseInt(count.toString(), 10)].Text, textRotation);
                                } else if (pageRotation === 3) {
                                    newWordBounds = new RectAngle(minTop, pageHeight - (wordBounds[count - 1].Left +
                                        wordBounds[count - 1].Width), wordBounds[parseInt(count.toString(), 10)].Width,
                                                                  maxBottom - minTop, wordBounds[parseInt(count.toString(), 10)].Text,
                                                                  textRotation);
                                }
                                break;
                            }
                        }
                    } else if (isRTLText && count + 1 !== wordBounds.length) {
                        let spaceWidth: number = (wordBounds[count - 1].Left - (wordBounds[count + 1].Left + wordBounds[count + 1].Width));
                        if (maximumSpaceBetweenWords < spaceWidth || spaceWidth < 0) {
                            spaceWidth = 0;
                        }
                        newWordBounds = new RectAngle((wordBounds[count + 1].Left + wordBounds[count + 1].Width), minTop,
                                                      spaceWidth, maxBottom - minTop, wordBounds[parseInt(count.toString(), 10)].Text,
                                                      wordBounds[parseInt(count.toString(), 10)].Rotation);
                    } else if (isRTLText) {
                        newWordBounds = new RectAngle((wordBounds[count - 1].Left -
                            wordBounds[parseInt(count.toString(), 10)].Width), minTop,
                                                      wordBounds[parseInt(count.toString(), 10)].Width, maxBottom - minTop,
                                                      wordBounds[parseInt(count.toString(), 10)].Text,
                                                      wordBounds[parseInt(count.toString(), 10)].Rotation);
                    }
                }
                if (!hasInBetweenRotation) {
                    this.TextBounds.push(newWordBounds);
                    this.TextContent.push(wordBounds[parseInt(count.toString(), 10)].Text);
                }
            }
            if (hasInBetweenRotation) {
                this.TextBounds.push(newWordBounds);
                this.TextContent.push(inBetweenRotatedText);
            }
        }

        public checkIsRtlText(text: string): boolean {
            const ltrChars: string = 'A-Za-z\\u00C0-\\u00D6\\u00D8-\\u00F6\\u00F8-\\u02B8\\u0300-\\u0590\\u0800-\\u1FFF' + '\\u2C00-\\uFB1C\\uFDFE-\\uFE6F\\uFEFD-\\uFFFF';
            const rtlChars: string = '\\u0591-\\u07FF\\uFB1D-\\uFDFD\\uFE70-\\uFEFC';
            // eslint-disable-next-line
            const rtlDirCheck: any = new RegExp('^[^' + ltrChars + ']*[' + rtlChars + ']');
            return rtlDirCheck.test(text);
        }

        public getPageRender(n: number = 0, w: any, h: any, isTextNeed: boolean, isTransparent?: boolean,
                             cropBoxRect?: Rect, mediaBoxRect?: Rect, isSkipCharacterBounds?: boolean): any {
            const pageRenderPtr: any = this.getRender(n, w, h, isTextNeed, isTransparent, cropBoxRect, mediaBoxRect, isSkipCharacterBounds);
            let pageRenderData: any[] = [];
            pageRenderData = PDFiumModule.HEAPU8.slice(pageRenderPtr, pageRenderPtr + (w * h * 4));
            const freeFunction: any = PDFiumModule.asm && PDFiumModule.asm.free
                ? PDFiumModule.asm.free
                : PDFiumModule._free;
            freeFunction(pageRenderPtr);
            return pageRenderData;
        }

        public activeViewPortRender(n: number = 0, zoomFactor: number, textDetailsId: any,
                                    viewportBounds: any, zoomRatio: number): object {
            let [w, h] = this.getPageSize(n);
            if (isNaN(w) && isNaN(h)) {
                const page: any = FPDF.LoadPage(this.wasmData.wasm, n);
                h = this.pointerToPixelConverter(FPDF.GetPageHeight(page));
                w = this.pointerToPixelConverter(FPDF.GetPageWidth(page));
            }
            const scaleFactor: number = 1.5;
            let newWidth: number = Math.max(1, Math.ceil((w) * scaleFactor));
            let newHeight: number = Math.max(1, Math.ceil((h) * scaleFactor));
            const maxPixelDimension: number = 4096;
            const scaleCap: number = maxPixelDimension / Math.max(newWidth, newHeight);
            if (scaleCap < 1) {
                newWidth = Math.max(1, Math.ceil(newWidth * scaleCap));
                newHeight = Math.max(1, Math.ceil(newHeight * scaleCap));
            }
            // Reduce the zoom factor if the new image size still exceeds the memory limit
            while (((newWidth * newHeight * 4) * 2) >= 2147483648) {
                zoomFactor = zoomFactor - 0.1;
                newWidth = Math.max(1, Math.ceil(this.pointerToPixelConverter(w) * zoomFactor));
                newHeight = Math.max(1, Math.ceil(this.pointerToPixelConverter(h) * zoomFactor));
            }
            const data: any = this.getRenderWithOffset(n, w * zoomRatio, h * zoomRatio, viewportBounds);
            return { value: data.imageData, width: data.width, height: data.height, pageWidth: w, pageHeight: h, pageIndex: n, message: 'imageRendered',
                rotation: this.Rotation, zoomFactor: zoomFactor, textDetailsId: textDetailsId, enableActiveViewerPort: true,
                extractLeft: data.extraLeft, extractTop: data.extraTop, zoomRatio: zoomRatio, existingViewerBounds: viewportBounds  };
        }

        public render(n: number = 0, message: any, zoomFactor: number, isTextNeed: boolean, printScaleFactor: any,
                      printDevicePixelRatio: number, textDetailsId: any, isTransparent?: boolean,
                      cropBoxRect?: Rect, mediaBoxRect?: Rect, size?: Size, isSkipCharacterBounds?: boolean,
                      imageSize?: number, zoomRatio?: number): object {
            let [w, h] = this.getPageSize(n);
            if (isNaN(w) && isNaN(h)) {
                const page: any = FPDF.LoadPage(this.wasmData.wasm, n);
                h = this.pointerToPixelConverter(FPDF.GetPageHeight(page));
                w = this.pointerToPixelConverter(FPDF.GetPageWidth(page));
            }
            const scaleFactor: number = 1.5;
            const thumbnailWidth: number = 99.7;
            const thumbnailHeight: number = 141;
            if (message === 'thumbnail') {
                const newWidth: number = Math.round(thumbnailWidth * scaleFactor * (imageSize ? imageSize : 1));
                const newHeight: number = Math.round(thumbnailHeight * scaleFactor * (imageSize ? imageSize : 1));
                const data: any = this.getPageRender(n, newWidth, newHeight, isTextNeed, null, cropBoxRect, mediaBoxRect,
                                                     isSkipCharacterBounds);
                return { value: data, width: newWidth, height: newHeight, pageIndex: n, message: 'renderThumbnail', textBounds: this.TextBounds, textContent: this.TextContent, rotation: this.Rotation, pageText: this.PageText, characterBounds: this.CharacterBounds, zoomFactor: zoomFactor, isTextNeed: isTextNeed, textDetailsId: textDetailsId, imageSize: imageSize };
            }
            else if (message === 'print') {
                //An A0 piece of paper measures 33.1 × 46.8 inches, with 46.8 inches being the greater dimension. The pixel value of 46.8 inches is 4493px. If the document size is too large, we may not be able to display the image. Therefore, we should consider the maximum size of A0 paper if the page size is greater than 4493 pixels.
                const maxPageSize: number = 4493;
                const scaleFactor: number = 1.5;
                const whichIsBigger: 'Width' | 'Height' = (w > h) ? 'Width' : 'Height';
                let maxWidth: number = w;
                let maxHeight: number = h;
                if (whichIsBigger === 'Width') {
                    maxWidth = (w > maxPageSize) ? maxPageSize : w;
                    if (maxWidth === maxPageSize) {
                        maxHeight = h / (w / maxPageSize);
                    }
                } else {
                    maxHeight = (h > maxPageSize) ? maxPageSize : h;
                    if (maxHeight === maxPageSize) {
                        maxWidth = w / (h / maxPageSize);
                    }
                }
                const newWidth: number = Math.round(maxWidth * printScaleFactor * scaleFactor);
                const newHeight: number = Math.round(maxHeight * printScaleFactor * scaleFactor);
                const data: any = this.getPageRender(n, newWidth, newHeight, false, null, null, null, isSkipCharacterBounds);
                return { value: data, width: newWidth, height: newHeight, pageIndex: n, pageWidth: w, pageHeight: h, message: 'printImage', printDevicePixelRatio };
            }
            else {
                let newWidth: number = Math.round(((size && size !== null) ? size.width : w) * scaleFactor * zoomFactor);
                let newHeight: number = Math.round(((size && size !== null) ? size.height : h) * scaleFactor * zoomFactor);
                const maxPixelDimension: number = message === 'extractImage' ? 1 : 4096;
                const scaleCap: number = maxPixelDimension / Math.max(newWidth, newHeight);
                if (scaleCap < 1 && maxPixelDimension !== 1) {
                    newWidth = Math.max(1, Math.ceil(newWidth * scaleCap));
                    newHeight = Math.max(1, Math.ceil(newHeight * scaleCap));
                }
                // Reduce the zoom factor if the new image size exceeds the memory limit
                while (((newWidth * newHeight * 4) * 2) >= 2147483648) {
                    zoomFactor = zoomFactor - 0.1;
                    newWidth = Math.round(this.pointerToPixelConverter(w) * zoomFactor);
                    newHeight = Math.round(this.pointerToPixelConverter(h) * zoomFactor);
                }
                let data: any = null;
                let isLowImage: boolean = false;
                const zoomValue: number = zoomRatio ? zoomRatio : zoomFactor;
                if (w * h * 4 > 30000000 && zoomRatio) {
                    newWidth = Math.floor(w * zoomValue);
                    newHeight = Math.floor(h * zoomValue);
                    isLowImage = true;
                }
                if (message === 'extractText') {
                    const page: any = FPDF.LoadPage(this.wasmData.wasm, n);
                    this.textExtraction(page, n, isTextNeed, cropBoxRect, mediaBoxRect, isSkipCharacterBounds);
                    FPDF.ClosePage(page);
                }
                else {
                    data = this.getPageRender(n, newWidth, newHeight, isTextNeed, isTransparent, cropBoxRect, mediaBoxRect,
                                              isSkipCharacterBounds);
                }
                return { value: data, width: newWidth, height: newHeight, pageWidth: w, pageHeight: h, pageIndex: n, message: 'imageRendered', textBounds: this.TextBounds, textContent: this.TextContent, rotation: this.Rotation, pageText: this.PageText, characterBounds: this.CharacterBounds, zoomFactor: zoomFactor, isTextNeed: isTextNeed, textDetailsId: textDetailsId, isLowImage: isLowImage };
            }
        }

        public renderTileImage(n: number = 0, tileX: any, tileY: any, xCount: any, yCount: any, zoomFactor: number,
                               isTextNeed: boolean, textDetailsId: any, cropBoxRect?: Rect, mediaBoxRect?: Rect): object {
            const [w, h] = this.getPageSize(n);
            const newWidth: number = Math.round(w * 1.5 * zoomFactor);
            const newHeight: number = Math.round(h * 1.5 * zoomFactor);
            const w1: number = Math.round(newWidth / xCount);
            const h1: number = Math.round(newHeight / yCount);
            const flag: any = FPDF.REVERSE_BYTE_ORDER;
            const mallocFunction: any = PDFiumModule.asm && PDFiumModule.asm.malloc
                ? PDFiumModule.asm.malloc
                : PDFiumModule._malloc;
            const heap: any = mallocFunction(w1 * h1 * 4);
            PDFiumModule.HEAPU8.fill(0, heap, heap + (w1 * h1 * 4));
            const bmap: any = FPDF.Bitmap_CreateEx(w1, h1, 4, heap, w1 * 4);
            const page: any = loadPageForRendering(this.wasmData.wasm, n);
            FPDF.Bitmap_FillRect(bmap, 0, 0, w1, h1, 0xFFFFFFFF);
            FPDF.RenderPageBitmap(bmap, page, -tileX * w1, -tileY * h1, newWidth, newHeight, 0, flag);
            FPDF.Bitmap_Destroy(bmap);
            this.textExtraction(page, n, isTextNeed, cropBoxRect, mediaBoxRect);
            FPDF.ClosePage(page);
            const pageRenderPtr: any = heap;
            let data: any[] = [];
            data = PDFiumModule.HEAPU8.slice(pageRenderPtr, pageRenderPtr + (w1 * h1 * 4));
            const freeFunction: any = PDFiumModule.asm && PDFiumModule.asm.free
                ? PDFiumModule.asm.free
                : PDFiumModule._free;
            freeFunction(pageRenderPtr);
            if (tileX === 0 && tileY === 0) {
                return {
                    value: data,
                    w: w1,
                    h: h1,
                    noTileX: xCount,
                    noTileY: yCount,
                    x: tileX,
                    y: tileY,
                    pageIndex: n,
                    message: 'renderTileImage',
                    textBounds: this.TextBounds,
                    textContent: this.TextContent,
                    rotation: this.Rotation,
                    pageText: this.PageText,
                    characterBounds: this.CharacterBounds,
                    textDetailsId: textDetailsId,
                    isTextNeed: isTextNeed,
                    zoomFactor: zoomFactor
                };
            } else {
                return {
                    value: data,
                    w: w1,
                    h: h1,
                    noTileX: xCount,
                    noTileY: yCount,
                    x: tileX,
                    y: tileY,
                    pageIndex: n,
                    message: 'renderTileImage',
                    textDetailsId: textDetailsId,
                    isTextNeed: isTextNeed,
                    zoomFactor: zoomFactor
                };
            }
        }

        public getLastError(): any {
            const lastError: any = (FPDF as any).GetLastError();
            switch (lastError) {
            case (FPDF as any).LAST_ERROR.SUCCESS:
                return 'success';
            case (FPDF as any).LAST_ERROR.UNKNOWN:
                return 'unknown error';
            case (FPDF as any).LAST_ERROR.FILE:
                return 'file not found or could not be opened';
            case (FPDF as any).LAST_ERROR.FORMAT:
                return 'file not in PDF format or corrupted';
            case (FPDF as any).LAST_ERROR.PASSWORD:
                return 'password required or incorrect password';
            case (FPDF as any).LAST_ERROR.SECURITY:
                return 'unsupported security scheme';
            case (FPDF as any).LAST_ERROR.PAGE:
                return 'page not found or content error';
            default:
                return 'unknown error';
            }
        }
    }

    /**
     * @hidden
     */
    class SizeF {
        public Width: number;
        public Height: number;
        public IsEmpty: boolean;
        constructor(Width: number, Height: number) {
            this.Width = Width;
            this.Height = Height;
            this.IsEmpty = Width === 0 ? (Height === 0 ? true : false) : false;
        }
    }

    class DocumentInfo {
        public processor: Processor;
        public pages: any[] = [];
        public pageSizes: any = {};
        public pageRotation: any = [];
        constructor(wasmData: any) {
            this.processor = new Processor(wasmData);
        }

        public setPages(pagesCount: any): void {
            this.pages = Array(pagesCount).fill(null);
        }

        public getPage(index: any): any {
            let page: any = this.pages[parseInt(index.toString(), 10)];
            if (!page) {
                page = new Page(index, this.processor);
                this.pages[parseInt(index.toString(), 10)] = page;
            }
            return page;
        }
    }
}
