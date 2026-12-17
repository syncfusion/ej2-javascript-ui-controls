import { Chart } from '../chart';
import { BoostDrawCommand, BoostGradient } from './boost-interface';
import { seriesKey } from './data-processor';

const VERTEX_SHADER: string = 'attribute vec2 a_pos;attribute vec2 a_uv;uniform vec2 u_scale;uniform vec2 u_offset;uniform float u_size;' +
    'varying vec2 v_uv;void main(){v_uv=a_uv;gl_Position=vec4(a_pos*u_scale+u_offset,0.0,1.0);gl_PointSize=u_size;}';
const FRAGMENT_SHADER: string = 'precision mediump float;uniform vec4 u_color;uniform float u_round;varying vec2 v_uv;' +
    'uniform float u_gt;uniform vec4 u_gc;uniform float u_gn;uniform float u_so[8];uniform vec4 u_sc[8];' +
    'void main(){float a=1.0;if(u_round>0.5){float d=length(gl_PointCoord-vec2(0.5))*2.0;if(d>1.0){discard;}' +
    'a=1.0-smoothstep(0.8,1.0,d);}' +
    'if(u_gt>0.5){float t;if(u_gt<1.5){vec2 p1=u_gc.xy;vec2 dd=u_gc.zw-u_gc.xy;float l=dot(dd,dd);' +
    't=l>0.0?dot(v_uv-p1,dd)/l:0.0;}else{t=length(v_uv-u_gc.xy)/max(u_gc.z,0.0001);}' +
    't=clamp(t,0.0,1.0);vec4 c=u_sc[0];' +
    'for(int i=1;i<8;i++){if(float(i)<u_gn){if(t>=u_so[i-1]){float d=u_so[i]-u_so[i-1];' +
    'float f=d>0.0?clamp((t-u_so[i-1])/d,0.0,1.0):1.0;c=mix(u_sc[i-1],u_sc[i],f);}}}' +
    'float al=c.a*u_color.a*a;gl_FragColor=vec4(c.rgb*al,al);return;}' +
    'gl_FragColor=vec4(u_color.rgb*u_color.a*a,u_color.a*a);}';

interface BufferEntry { buffer: WebGLBuffer; key: string; }

/**
 * Draws the queued commands of boosted series into a single WebGL canvas.
 * WebGL 2 is used when available, otherwise WebGL 1. The shaders are GLSL ES 1.00 and run on both.
 *
 * @private
 */
const GPU_BUDGET_MIN: number = 4194304;
const GPU_BUDGET_MAX: number = 33554432;

/**
 * Computes the maximum floats of one draw command from the GPU class and the device memory.
 *
 * @param {number} maxTextureSize - gl MAX_TEXTURE_SIZE.
 * @param {number} deviceMemory - navigator.deviceMemory in GB, when known.
 * @returns {number} Floats, clamped between 2^22 and 2^25.
 * @private
 */
export function computeGpuBudget(maxTextureSize: number, deviceMemory?: number): number {
    const memory: number = deviceMemory > 0 ? deviceMemory : 4;
    const tier: number = maxTextureSize >= 16384 ? 2 : maxTextureSize >= 8192 ? 1 : 0.5;
    return Math.min(GPU_BUDGET_MAX, Math.max(GPU_BUDGET_MIN, Math.round(GPU_BUDGET_MIN * memory / 4 * tier)));
}

export class WebGLRenderer {
    public canvas: HTMLCanvasElement;
    public isWebGL2: boolean = false;
    public isAvailable: boolean = false;
    public gpuBytes: number = 0;
    private gl: WebGLRenderingContext;
    private program: WebGLProgram;
    private buffers: { [key: string]: BufferEntry } = {};
    private locations: { [key: string]: WebGLUniformLocation } = {};
    private posLocation: number;
    private uvLocation: number;
    private maxPointSize: number = 64;
    private lostHandler: () => void;
    private restoredHandler: () => void;
    private lostListener: (e: Event) => void;
    private restoredListener: () => void;
    public pixelRatio: number = 1;
    /** Maximum floats of one draw command, adapted to the GPU at init. @private */
    public gpuBudget: number = GPU_BUDGET_MIN;
    private memoryHandler: () => void;

    public init(chart: Chart): boolean {
        this.canvas = document.createElement('canvas');
        this.canvas.id = chart.element.id + '_boost_canvas';
        this.canvas.style.cssText = 'position:absolute;left:0;top:0;pointer-events:none;';
        this.canvas.setAttribute('aria-hidden', 'true');
        const attrs: WebGLContextAttributes = { premultipliedAlpha: true, antialias: true, preserveDrawingBuffer: false, alpha: true,
            powerPreference: 'high-performance' };
        let gl: WebGLRenderingContext = null;
        try {
            gl = this.canvas.getContext('webgl2', attrs) as WebGLRenderingContext;
            this.isWebGL2 = !!gl;
            if (!gl) {
                gl = (this.canvas.getContext('webgl', attrs) || this.canvas.getContext('experimental-webgl', attrs)) as WebGLRenderingContext;
            }
        } catch (e) {
            gl = null;
        }
        if (!gl || !this.createProgram(gl)) {
            this.isAvailable = false;
            return false;
        }
        this.gl = gl;
        const range: Float32Array = gl.getParameter(gl.ALIASED_POINT_SIZE_RANGE);
        this.maxPointSize = range ? range[1] : 64;
        const nav: { deviceMemory?: number } = typeof navigator !== 'undefined' ? navigator as { deviceMemory?: number } : {};
        this.gpuBudget = computeGpuBudget(+gl.getParameter(gl.MAX_TEXTURE_SIZE), nav.deviceMemory);
        this.lostListener = (e: Event): void => {
            e.preventDefault(); this.isAvailable = false; this.buffers = {};
            if (this.lostHandler) { this.lostHandler(); }
        };
        this.restoredListener = (): void => {
            if (this.createProgram(this.gl)) { this.isAvailable = true; }
            if (this.restoredHandler) { this.restoredHandler(); }
        };
        this.canvas.addEventListener('webglcontextlost', this.lostListener, false);
        this.canvas.addEventListener('webglcontextrestored', this.restoredListener, false);
        this.isAvailable = true;
        return true;
    }

    public onGpuMemory(handler: () => void): void { this.memoryHandler = handler; }
    public onContextLost(handler: () => void): void { this.lostHandler = handler; }
    public onContextRestored(handler: () => void): void { this.restoredHandler = handler; }

    private createProgram(gl: WebGLRenderingContext): boolean {
        const compile: Function = (type: number, source: string): WebGLShader => {
            const shader: WebGLShader = gl.createShader(type);
            gl.shaderSource(shader, source);
            gl.compileShader(shader);
            return gl.getShaderParameter(shader, gl.COMPILE_STATUS) ? shader : null;
        };
        const vs: WebGLShader = compile(gl.VERTEX_SHADER, VERTEX_SHADER);
        const fs: WebGLShader = compile(gl.FRAGMENT_SHADER, FRAGMENT_SHADER);
        if (!vs || !fs) { return false; }
        const program: WebGLProgram = gl.createProgram();
        gl.attachShader(program, vs);
        gl.attachShader(program, fs);
        gl.linkProgram(program);
        if (!gl.getProgramParameter(program, gl.LINK_STATUS)) { return false; }
        this.program = program;
        this.posLocation = gl.getAttribLocation(program, 'a_pos');
        this.uvLocation = gl.getAttribLocation(program, 'a_uv');
        for (const name of ['u_scale', 'u_offset', 'u_size', 'u_color', 'u_round', 'u_gt', 'u_gc', 'u_gn', 'u_so', 'u_sc']) {
            this.locations[name as string] = gl.getUniformLocation(program, name);
        }
        return true;
    }

    /**
     * Resizes the backing store.
     *
     * @param {number} width - CSS width.
     * @param {number} height - CSS height.
     * @param {number} pixelRatio - Backing store scale.
     * @returns {void}
     *
     * @private
     */
    public resize(width: number, height: number, pixelRatio: number): void {
        this.pixelRatio = pixelRatio;
        const w: number = Math.max(1, Math.round(width * pixelRatio));
        const h: number = Math.max(1, Math.round(height * pixelRatio));
        if (this.canvas.width !== w || this.canvas.height !== h) {
            this.canvas.width = w; this.canvas.height = h;
        }
        this.canvas.style.width = width + 'px';
        this.canvas.style.height = height + 'px';
    }

    /**
     * Clears the canvas and draws all commands.
     *
     * @param {BoostDrawCommand[]} commands - Queued commands.
     * @param {number} width - CSS width of the canvas.
     * @param {number} height - CSS height of the canvas.
     * @returns {void}
     *
     * @private
     */
    public draw(commands: BoostDrawCommand[], width: number, height: number): void {
        const gl: WebGLRenderingContext = this.gl;
        const pr: number = this.pixelRatio;
        gl.viewport(0, 0, this.canvas.width, this.canvas.height);
        gl.disable(gl.SCISSOR_TEST);
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        gl.enable(gl.SCISSOR_TEST);
        gl.useProgram(this.program);
        const live: { [key: string]: boolean } = {};
        for (const cmd of commands) {
            const id: string = seriesKey(cmd.series) + '_' + cmd.primitive + (cmd.gl === 'LINE_STRIP' && cmd.primitive === 'Area' ? 'o' : '') + '_' + (cmd.slot || '');
            live[id as string] = true;
            let entry: BufferEntry = this.buffers[id as string];
            if (entry && entry.key !== cmd.key) {
                // Free the stale data first, so the peak GPU memory is not old plus new.
                gl.deleteBuffer(entry.buffer); delete this.buffers[id as string]; entry = null;
                const stale: BufferEntry = this.buffers[id + '#uv'];
                if (stale) { gl.deleteBuffer(stale.buffer); delete this.buffers[id + '#uv']; }
            }
            if (!entry) {
                entry = this.buffers[id as string] = { buffer: gl.createBuffer(), key: null };
            }
            gl.bindBuffer(gl.ARRAY_BUFFER, entry.buffer);
            if (entry.key !== cmd.key) {
                // GPU translated vertices stay valid across pan and zoom, so they are uploaded once.
                gl.bufferData(gl.ARRAY_BUFFER, cmd.vertices.subarray(0, cmd.floatCount), cmd.slot === 'g' ? gl.STATIC_DRAW : gl.DYNAMIC_DRAW);
                if (gl.getError() === gl.OUT_OF_MEMORY) {
                    gl.deleteBuffer(entry.buffer); delete this.buffers[id as string]; delete live[id as string];
                    if (this.memoryHandler) { this.memoryHandler(); }
                    continue;
                }
                entry.key = cmd.key;
            }
            gl.enableVertexAttribArray(this.posLocation);
            gl.vertexAttribPointer(this.posLocation, 2, gl.FLOAT, false, 0, 0);
            const gradient: BoostGradient = cmd.uvs && cmd.gradient ? cmd.gradient : null;
            if (gradient) {
                const uvId: string = id + '#uv';
                live[uvId as string] = true;
                let uvEntry: BufferEntry = this.buffers[uvId as string];
                if (!uvEntry) {
                    uvEntry = this.buffers[uvId as string] = { buffer: gl.createBuffer(), key: null };
                }
                gl.bindBuffer(gl.ARRAY_BUFFER, uvEntry.buffer);
                if (uvEntry.key !== cmd.key) {
                    gl.bufferData(gl.ARRAY_BUFFER, cmd.uvs.subarray(0, cmd.floatCount), gl.DYNAMIC_DRAW);
                    uvEntry.key = cmd.key;
                }
                gl.enableVertexAttribArray(this.uvLocation);
                gl.vertexAttribPointer(this.uvLocation, 2, gl.FLOAT, false, 0, 0);
                const offsets: Float32Array = new Float32Array(8);
                const colors: Float32Array = new Float32Array(32);
                for (let s: number = 0; s < gradient.offsets.length && s < 8; s++) {
                    offsets[s as number] = gradient.offsets[s as number];
                    for (let c: number = 0; c < 4; c++) { colors[s * 4 + c] = gradient.colors[s as number][c as number]; }
                }
                gl.uniform1f(this.locations['u_gt'], gradient.type);
                gl.uniform4f(this.locations['u_gc'], gradient.coords[0], gradient.coords[1], gradient.coords[2], gradient.coords[3]);
                gl.uniform1f(this.locations['u_gn'], Math.min(gradient.offsets.length, 8));
                gl.uniform1fv(this.locations['u_so'], offsets);
                gl.uniform4fv(this.locations['u_sc'], colors);
                gl.bindBuffer(gl.ARRAY_BUFFER, entry.buffer);
                gl.vertexAttribPointer(this.posLocation, 2, gl.FLOAT, false, 0, 0);
            } else {
                gl.disableVertexAttribArray(this.uvLocation);
                gl.uniform1f(this.locations['u_gt'], 0);
            }
            gl.scissor(Math.round(cmd.clip.x * pr), Math.round(this.canvas.height - (cmd.clip.y + cmd.clip.height) * pr),
                       Math.round(cmd.clip.width * pr), Math.round(cmd.clip.height * pr));
            gl.uniform2f(this.locations['u_scale'], cmd.matrix[0], cmd.matrix[1]);
            gl.uniform2f(this.locations['u_offset'], cmd.offset[0], cmd.offset[1]);
            gl.uniform4f(this.locations['u_color'], cmd.color[0], cmd.color[1], cmd.color[2], cmd.color[3]);
            gl.uniform1f(this.locations['u_size'], Math.min(Math.max(cmd.markerSize * pr, 1), this.maxPointSize));
            gl.uniform1f(this.locations['u_round'], cmd.round ? 1 : 0);
            const mode: number = gl[cmd.gl as string];
            for (const run of cmd.runs) {
                if (run[1] > 0) { gl.drawArrays(mode, run[0], run[1]); }
            }
        }
        let bytes: number = 0;
        for (const id of Object.keys(this.buffers)) {
            if (!live[id as string]) {
                gl.deleteBuffer(this.buffers[id as string].buffer);
                delete this.buffers[id as string];
            }
        }
        for (const cmd of commands) { bytes += cmd.floatCount * 4; }
        this.gpuBytes = bytes;
        gl.disable(gl.SCISSOR_TEST);
        if (width < 0 || height < 0) { gl.flush(); }
    }

    public clear(): void {
        if (this.isAvailable) {
            this.gl.clearColor(0, 0, 0, 0);
            this.gl.clear(this.gl.COLOR_BUFFER_BIT);
        }
    }

    public destroy(): void {
        if (this.canvas) {
            this.canvas.removeEventListener('webglcontextlost', this.lostListener, false);
            this.canvas.removeEventListener('webglcontextrestored', this.restoredListener, false);
            if (this.canvas.parentNode) { this.canvas.parentNode.removeChild(this.canvas); }
        }
        if (this.gl && this.isAvailable) {
            for (const id of Object.keys(this.buffers)) { this.gl.deleteBuffer(this.buffers[id as string].buffer); }
            if (this.program) { this.gl.deleteProgram(this.program); }
            const lose: { loseContext: Function } = this.gl.getExtension('WEBGL_lose_context') as { loseContext: Function };
            if (lose) { lose.loseContext(); }
        }
        this.buffers = {}; this.gl = null; this.isAvailable = false;
    }
}
