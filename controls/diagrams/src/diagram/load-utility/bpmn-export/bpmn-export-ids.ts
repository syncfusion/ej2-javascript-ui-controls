const validId: RegExp = /^[A-Za-z_][A-Za-z0-9_.-]*$/;

/**
 * Hands out valid, unique XML ids for the elements of one export. The diagram model is never changed.
 *
 * @private
 */
export class BpmnExportIds {
    /** The element ids that could not be written as they are. */
    public invalid: string[] = [];
    /** The carried ids that could not be kept, because they are invalid or already taken. */
    public clashed: string[] = [];
    private map: { [id: string]: string } = {};
    private used: { [id: string]: boolean } = {};

    /**
     * Reserves the id an element carried from an imported document, when it is valid and not taken yet.
     *
     * @private
     * @param {string} id - The id of the diagram element.
     * @param {string} carried - The id the element had in the imported document.
     * @returns {void}
     */
    public carry(id: string, carried: string): void {
        if (typeof carried === 'string' && validId.test(carried) && !this.used[carried as string] && this.map[id as string] === undefined) {
            this.map[id as string] = carried;
            this.used[carried as string] = true;
        } else if (typeof carried === 'string' && carried) {
            this.clashed.push(id);
        }
    }

    /**
     * Tells whether a carried id was reserved for an element.
     *
     * @private
     * @param {string} id - The id of the diagram element.
     * @returns {boolean} True when the element writes its carried id.
     */
    public isCarried(id: string): boolean {
        return this.map[id as string] !== undefined;
    }

    /**
     * Gets the id written for an element. A valid, unused id is reused; any other id is replaced.
     *
     * @private
     * @param {string} id - The id of the diagram element.
     * @returns {string} The id to write.
     */
    public get(id: string): string {
        if (this.map[id as string] !== undefined) { return this.map[id as string]; }
        const reusable: boolean = validId.test(id) && !this.used[id as string];
        const written: string = reusable ? id : this.unique('id_' + id.replace(/[^A-Za-z0-9_.-]/g, '_'));
        if (!reusable) { this.invalid.push(id); }
        this.map[id as string] = written;
        this.used[written as string] = true;
        return written;
    }

    /**
     * Gets a unique id for a structural element (label, diagram interchange) derived from an element id.
     *
     * @private
     * @param {string} id - The id of the diagram element.
     * @param {string} suffix - The suffix that names the structural element.
     * @param {string} carried - The id the interchange record had in the imported document, kept when valid and free.
     * @returns {string} The id to write.
     */
    public derive(id: string, suffix: string, carried?: string): string {
        if (typeof carried === 'string' && validId.test(carried) && !this.used[carried as string]) {
            this.used[carried as string] = true;
            return carried;
        }
        const written: string = this.unique(this.get(id) + suffix);
        this.used[written as string] = true;
        return written;
    }

    /**
     * Reserves a unique id for a structural element that has no diagram element, for example the definitions root.
     *
     * @private
     * @param {string} candidate - The preferred id.
     * @returns {string} The candidate, or the candidate with a numeric suffix when it is taken.
     */
    public fresh(candidate: string): string {
        const written: string = this.unique(candidate);
        this.used[written as string] = true;
        return written;
    }

    private unique(candidate: string): string {
        let result: string = candidate;
        let count: number = 0;
        while (this.used[result as string]) { count++; result = candidate + '_' + count; }
        return result;
    }
}
