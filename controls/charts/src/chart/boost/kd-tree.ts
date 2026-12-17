import { BoostSeriesData, IHoverIndex } from './boost-interface';

/**
 * Binary search index for data sorted by x. Ready immediately.
 *
 * @private
 */
export class SortedXIndex implements IHoverIndex {
    public ready: boolean = false;
    private data: BoostSeriesData;
    public build(data: BoostSeriesData, chunkSize: number, done: () => void): void {
        this.data = data; this.ready = true; done();
    }
    public cancel(): void { /* nothing to cancel */ }
    public nearestX(x: number): number {
        const d: BoostSeriesData = this.data;
        let lo: number = 0; let hi: number = d.length - 1;
        while (lo < hi) {
            const mid: number = (lo + hi) >> 1;
            if (d.x[mid as number] < x) { lo = mid + 1; } else { hi = mid; }
        }
        if (lo > 0 && Math.abs(d.x[lo - 1] - x) <= Math.abs(d.x[lo as number] - x)) { lo--; }
        // skip gaps
        let best: number = -1; let bestDist: number = Infinity;
        for (let i: number = lo; i < d.length && i < lo + 50; i++) {
            if (!isNaN(d.y[i as number])) { best = i; bestDist = Math.abs(d.x[i as number] - x); break; }
        }
        for (let i: number = lo - 1; i >= 0 && i > lo - 50; i--) {
            if (!isNaN(d.y[i as number])) { if (Math.abs(d.x[i as number] - x) < bestDist) { best = i; } break; }
        }
        return best;
    }
    public nearest(x: number, y: number, maxDistPx: number, pxPerX: number, pxPerY: number): number {
        const d: BoostSeriesData = this.data;
        const center: number = this.nearestX(x);
        if (center < 0) { return -1; }
        let best: number = -1; let bestDist: number = maxDistPx * maxDistPx;
        for (let dir: number = -1; dir <= 1; dir += 2) {
            for (let i: number = center; i >= 0 && i < d.length; i += dir) {
                const dx: number = (d.x[i as number] - x) * pxPerX;
                if (dx * dx > bestDist) { break; }
                if (isNaN(d.y[i as number])) { continue; }
                const dy: number = (d.y[i as number] - y) * pxPerY;
                const dist: number = dx * dx + dy * dy;
                if (dist <= bestDist) { bestDist = dist; best = i; }
            }
        }
        return best;
    }
    public range(xMin: number, xMax: number, yMin: number, yMax: number): number[] {
        const d: BoostSeriesData = this.data;
        const result: number[] = [];
        let lo: number = 0; let hi: number = d.length;
        while (lo < hi) {
            const mid: number = (lo + hi) >> 1;
            if (d.x[mid as number] < xMin) { lo = mid + 1; } else { hi = mid; }
        }
        for (let i: number = lo; i < d.length && d.x[i as number] <= xMax; i++) {
            if (d.y[i as number] >= yMin && d.y[i as number] <= yMax) { result.push(i); }
        }
        return result;
    }
}

/**
 * Implicit 2-d tree for unsorted data. It is built in chunks on animation frames.
 *
 * @private
 */
export class KdTreeIndex implements IHoverIndex {
    public ready: boolean = false;
    private data: BoostSeriesData;
    private idx: Uint32Array;
    private handle: number = 0;
    private cancelled: boolean = false;

    public build(data: BoostSeriesData, chunkSize: number, done: () => void): void {
        this.data = data; this.cancelled = false; this.ready = false;
        let count: number = 0;
        for (let i: number = 0; i < data.length; i++) { if (!isNaN(data.y[i as number])) { count++; } }
        this.idx = new Uint32Array(count);
        for (let i: number = 0, j: number = 0; i < data.length; i++) { if (!isNaN(data.y[i as number])) { this.idx[j++] = i; } }
        const stack: number[][] = [[0, count, 0]];
        const step: () => void = (): void => {
            if (this.cancelled) { return; }
            let budget: number = chunkSize;
            while (stack.length && budget > 0) {
                const job: number[] = stack.pop();
                const lo: number = job[0]; const hi: number = job[1];
                if (hi - lo <= 1) { continue; }
                const mid: number = (lo + hi) >> 1;
                this.select(lo, hi - 1, mid, job[2] & 1);
                budget -= hi - lo;
                stack.push([lo, mid, job[2] + 1], [mid + 1, hi, job[2] + 1]);
            }
            if (stack.length) {
                this.handle = requestAnimationFrame(step);
            } else {
                this.ready = true; done();
            }
        };
        this.handle = requestAnimationFrame(step);
    }
    public cancel(): void {
        this.cancelled = true;
        if (this.handle) { cancelAnimationFrame(this.handle); this.handle = 0; }
    }
    private key(i: number, axis: number): number {
        const p: number = this.idx[i as number];
        return axis ? this.data.y[p as number] : this.data.x[p as number];
    }
    private swap(a: number, b: number): void {
        const t: number = this.idx[a as number]; this.idx[a as number] = this.idx[b as number]; this.idx[b as number] = t;
    }
    // Quickselect so that idx[k] holds the median on the axis.
    private select(left: number, right: number, k: number, axis: number): void {
        while (right > left) {
            const pivot: number = this.key((left + right) >> 1, axis);
            let i: number = left; let j: number = right;
            while (i <= j) {
                while (this.key(i, axis) < pivot) { i++; }
                while (this.key(j, axis) > pivot) { j--; }
                if (i <= j) { this.swap(i, j); i++; j--; }
            }
            if (k <= j) { right = j; } else if (k >= i) { left = i; } else { return; }
        }
    }
    public nearest(x: number, y: number, maxDistPx: number, pxPerX: number, pxPerY: number): number {
        if (!this.ready) { return -1; }
        const state: { best: number, dist: number } = { best: -1, dist: maxDistPx * maxDistPx };
        this.search(0, this.idx.length, 0, x, y, pxPerX, pxPerY, state);
        return state.best;
    }
    private search(lo: number, hi: number, depth: number, x: number, y: number, sx: number, sy: number,
                   state: { best: number, dist: number }): void {
        if (hi <= lo) { return; }
        const mid: number = (lo + hi) >> 1;
        const p: number = this.idx[mid as number];
        const dx: number = (this.data.x[p as number] - x) * sx;
        const dy: number = (this.data.y[p as number] - y) * sy;
        const dist: number = dx * dx + dy * dy;
        if (dist <= state.dist) { state.dist = dist; state.best = p; }
        const diff: number = (depth & 1) ? dy : dx;
        // diff is (node - query): query lies on the left side when diff > 0
        const first: boolean = diff > 0;
        if (first) {
            this.search(lo, mid, depth + 1, x, y, sx, sy, state);
        } else {
            this.search(mid + 1, hi, depth + 1, x, y, sx, sy, state);
        }
        if (diff * diff <= state.dist) {
            if (first) {
                this.search(mid + 1, hi, depth + 1, x, y, sx, sy, state);
            } else {
                this.search(lo, mid, depth + 1, x, y, sx, sy, state);
            }
        }
    }
    public nearestX(x: number): number {
        if (!this.ready) { return -1; }
        let best: number = -1; let dist: number = Infinity;
        for (let i: number = 0; i < this.idx.length; i++) {
            const d: number = Math.abs(this.data.x[this.idx[i as number]] - x);
            if (d < dist) { dist = d; best = this.idx[i as number]; }
        }
        return best;
    }
    public range(xMin: number, xMax: number, yMin: number, yMax: number): number[] {
        const result: number[] = [];
        if (!this.ready) { return result; }
        this.rangeSearch(0, this.idx.length, 0, xMin, xMax, yMin, yMax, result);
        return result;
    }
    private rangeSearch(lo: number, hi: number, depth: number, x0: number, x1: number, y0: number, y1: number, out: number[]): void {
        if (hi <= lo) { return; }
        const mid: number = (lo + hi) >> 1;
        const p: number = this.idx[mid as number];
        const px: number = this.data.x[p as number]; const py: number = this.data.y[p as number];
        if (px >= x0 && px <= x1 && py >= y0 && py <= y1) { out.push(p); }
        const v: number = (depth & 1) ? py : px;
        const min: number = (depth & 1) ? y0 : x0; const max: number = (depth & 1) ? y1 : x1;
        if (min <= v) { this.rangeSearch(lo, mid, depth + 1, x0, x1, y0, y1, out); }
        if (max >= v) { this.rangeSearch(mid + 1, hi, depth + 1, x0, x1, y0, y1, out); }
    }
}
