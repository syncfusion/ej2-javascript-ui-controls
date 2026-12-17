/* Alignment class mapping: legacy class -> modern class. */
const alignmentMap: { [key: string]: string } = {
    'e-img-left-wrap': 'e-img-wrap-left',
    'e-img-right-wrap': 'e-img-wrap-right',
    'e-img-left': 'e-img-align-left',
    'e-img-center': 'e-img-align-center',
    'e-img-right': 'e-img-align-right'
};

/**
 * Migrates legacy Syncfusion Rich Text Editor HTML content to the Modern Rich Text Editor
 *
 * Legacy image representations (`e-rte-image` inline/break images and
 * `span.e-img-caption-container` caption wrappers) are transformed into
 * the modern `figure.e-img-figure` / `img.e-img-core-element` structure.
 *
 * @param {string} legacyHtml - The legacy HTML content string.
 * @returns {string} A sanitized, modernized HTML content string compatible with the new RTE UI structure.
 * @public
 */
export function migrateFromRichTextEditor(legacyHtml: string): string {
    if (!legacyHtml || legacyHtml.trim() === '') {
        return '';
    }
    const parser: DOMParser = new DOMParser();
    const doc: Document = parser.parseFromString(legacyHtml, 'text/html');
    // 1. First process Caption Containers (to avoid double-processing inner images later)
    const captionContainers: NodeListOf<HTMLElement> =
        doc.body.querySelectorAll('span.e-img-caption-container');
    for (let i: number = 0; i < captionContainers.length; i++) {
        const spanContainer: HTMLElement = captionContainers[i as number];
        const figure: HTMLElement = doc.createElement('figure');
        figure.className = 'e-img-figure';
        // Inherit the alignment classes onto the new figure container.
        applyAlignment(figure, spanContainer.classList);
        // Extract the inner image and modernize it.
        const img: HTMLImageElement | null = spanContainer.querySelector('img.e-rte-image');
        if (img) {
            modernizeImage(img, true);
            // The alignment lives on the figure now; strip legacy alignment classes from the image.
            const legacyClasses: string[] = Object.keys(alignmentMap);
            for (let j: number = 0; j < legacyClasses.length; j++) {
                img.classList.remove(legacyClasses[j as number]);
            }
            figure.appendChild(img);
        }
        // Extract the caption text and build the modern figcaption.
        const captionText: HTMLElement | null = spanContainer.querySelector('span.e-img-caption-text');
        if (captionText) {
            const figcaption: HTMLElement = doc.createElement('figcaption');
            figcaption.className = 'e-img-figcaption';
            figcaption.textContent = captionText.textContent ? captionText.textContent.trim() : '';
            figure.appendChild(figcaption);
        }
        // Replace the legacy multi-span structure with the modern figure.
        if (spanContainer.parentNode) {
            spanContainer.parentNode.replaceChild(figure, spanContainer);
        }
    }
    // 2. Next process standalone images (Inline & Break modes)
    const images: NodeListOf<HTMLImageElement> = doc.body.querySelectorAll('img.e-rte-image');
    for (let i: number = 0; i < images.length; i++) {
        const img: HTMLImageElement = images[i as number];
        if (img.classList.contains('e-img-break')) {
            // Break mode: wrap the image inside a modern figure.
            const figure: HTMLElement = doc.createElement('figure');
            figure.className = 'e-img-figure';
            modernizeImage(img, true, ['e-img-break']);
            if (img.parentNode) {
                img.parentNode.replaceChild(figure, img);
            }
            figure.appendChild(img);
        } else {
            // Inline mode: modernize in place.
            modernizeImage(img, false);
            applyAlignment(img, img.classList);
        }
    }
    // 3. Migrate legacy checklist lists into modern taskList / taskItem markup.
    const checklists: NodeListOf<HTMLElement> = doc.body.querySelectorAll('ul.e-rte-checklist');
    for (let i: number = 0; i < checklists.length; i++) {
        const checklist: HTMLElement = checklists[i as number];
        checklist.classList.remove('e-rte-checklist');
        if (checklist.classList.length === 0) {
            checklist.removeAttribute('class');
        }
        checklist.setAttribute('data-type', 'taskList');
        const childNodes: NodeListOf<ChildNode> = checklist.childNodes;
        for (let j: number = 0; j < childNodes.length; j++) {
            const child: ChildNode = childNodes[j as number];
            if (child.nodeType === Node.ELEMENT_NODE && (child as Element).tagName === 'LI') {
                (child as HTMLElement).setAttribute('data-type', 'taskItem');
            }
        }
    }
    return doc.body.innerHTML;
}

/**
 * Adds the modern alignment class matching a legacy alignment class.
 *
 * @param {Element} element - The element receiving the modern class.
 * @param {DOMTokenList} classList - The legacy class list to inspect.
 * @returns {void}
 */
export function applyAlignment(element: Element, classList: DOMTokenList): void {
    const legacyClasses: string[] = Object.keys(alignmentMap);
    for (let i: number = 0; i < legacyClasses.length; i++) {
        if (classList.contains(legacyClasses[i as number])) {
            // Remove the legacy alignment class before adding the modern one.
            element.classList.remove(legacyClasses[i as number]);
            element.classList.add(alignmentMap[legacyClasses[i as number]]);
            break;
        }
    }
}

/**
 * Removes legacy image classes and adds the modern core classes.
 *
 * @param {HTMLImageElement} img - The image element to modernize.
 * @param {boolean} isBlock - Whether the image should receive the block class.
 * @param {string[]} extraLegacyClasses - Additional legacy classes to remove (e.g. `e-img-break`).
 * @returns {void}
 */
export function modernizeImage(img: HTMLImageElement, isBlock: boolean, extraLegacyClasses?: string[]): void {
    img.classList.remove('e-rte-image');
    if (extraLegacyClasses && extraLegacyClasses.length > 0) {
        for (let i: number = 0; i < extraLegacyClasses.length; i++) {
            img.classList.remove(extraLegacyClasses[i as number]);
        }
    }
    img.classList.add('e-img-core-element');
    if (isBlock) {
        img.classList.add('e-img-block');
    }
}
