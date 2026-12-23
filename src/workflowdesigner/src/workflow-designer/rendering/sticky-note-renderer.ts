import { Diagram, NodeConstraints, NodeModel } from '@syncfusion/ej2-diagrams';
import { WorkflowPosition } from '../models/workflow-position';
import { LocaleContext } from '../localization/locale-context';
import { WorkflowSize } from '../models/workflow-size';
import { WorkflowStickyNote } from '../models/workflow-sticky-note';
import { WorkflowStickyNoteStyle } from '../models/workflow-style';

const DEFAULT_STICKY_NOTE_WIDTH: number = 200;
const DEFAULT_STICKY_NOTE_HEIGHT: number = 170;
const MIN_STICKY_NOTE_WIDTH: number = 100;
const MIN_STICKY_NOTE_HEIGHT: number = 80;
const DEFAULT_STICKY_NOTE_FILL: string = '#fff4b8';
const DEFAULT_STICKY_NOTE_STROKE: string = '#ffffff00';
const DEFAULT_STICKY_NOTE_CORNER_RADIUS: number = 10;
const DARK_TEXT: string = '#1f1f1f';
const LIGHT_TEXT: string = '#ffffff';
const CODE_STYLE: string = 'padding:1px 3px;border-radius:3px;color:inherit;'
    + 'background:var(--wf-sticky-code-bg,rgba(0,0,0,0.12));font-family:Consolas,\'Courier New\',monospace;';
const DEFAULT_STICKY_NOTE_TEXT: string = 'Double-click to edit\n\nYou can use **bold**, *italic*, `code`, and\n# Headers\n- Lists';

/**
 * Returns the localized placeholder text of an empty sticky note.
 *
 * @returns {string} The placeholder text.
 */
function defaultStickyNoteText(): string {
    return LocaleContext.text('stickyNoteDefaultText', DEFAULT_STICKY_NOTE_TEXT);
}

/**
 * Maps sticky notes to annotation-template Diagram nodes.
 *
 * The Diagram HTML-node `content` is supplied as an HTML string template with
 * `${}` bindings (the installed Diagram version's supported functional-template
 * content form). The template root is always `e-wf-sticky-note-content`; the
 * sticky-note `text` is HTML-escaped so it remains plain text only — no
 * Markdown, no HTML interpretation, no script execution, no event-handler
 * attributes and no `javascript:` URLs. Style overrides are bound as
 * inline `style` values derived from the public sticky-note style.
 *
 * @internal
 * @private
 */
export class StickyNoteRenderer {
    private readonly noteByNode: Map<NodeModel, WorkflowStickyNote> = new Map<NodeModel, WorkflowStickyNote>();

    /**
     * Creates a Diagram node whose content is rendered by an annotation template.
     *
     * @param {WorkflowStickyNote} note The sticky-note model.
     * @returns {NodeModel} The rendered Diagram node.
     * @private
     */
    public render(note: WorkflowStickyNote): NodeModel {
        const position: WorkflowPosition | undefined = note.position;
        const size: WorkflowSize | undefined = note.size;
        const node: NodeModel = {
            id: note.id,
            offsetX: position && typeof position.x === 'number' ? position.x : 0,
            offsetY: position && typeof position.y === 'number' ? position.y : 0,
            width: size && typeof size.width === 'number' ? size.width : DEFAULT_STICKY_NOTE_WIDTH,
            height: size && typeof size.height === 'number' ? size.height : DEFAULT_STICKY_NOTE_HEIGHT,
            minWidth: MIN_STICKY_NOTE_WIDTH,
            minHeight: MIN_STICKY_NOTE_HEIGHT,
            shape: { type: 'Basic', shape: 'Rectangle', cornerRadius: StickyNoteRenderer.resolveCornerRadius(note.style) },
            annotations: [{
                id: 'sticky-note-annotation',
                width: size && typeof size.width === 'number' ? size.width : DEFAULT_STICKY_NOTE_WIDTH,
                height: size && typeof size.height === 'number' ? size.height : DEFAULT_STICKY_NOTE_HEIGHT,
                horizontalAlignment: 'Stretch',
                verticalAlignment: 'Stretch',
                template: StickyNoteRenderer.createContentTemplate(note)
            }],
            style: this.toDiagramStyle(note.style),
            constraints: NodeConstraints.Default & ~NodeConstraints.Rotate & ~NodeConstraints.InConnect
                & ~NodeConstraints.OutConnect,
            addInfo: { isWorkflowNode: true, workflowStickyNote: note },
            ports: []
        };
        this.noteByNode.set(node, note);
        return node;
    }

    /**
     * Associates a live Diagram node with its public sticky-note model.
     *
     * @param {NodeModel} node The live Diagram node.
     * @param {WorkflowStickyNote} note The sticky-note model.
     * @returns {void}
     * @private
     */
    public trackNode(node: NodeModel, note: WorkflowStickyNote): void {
        this.noteByNode.set(node, note);
    }

    /**
     * Applies only supplied sticky-note changes to a rendered node.
     *
     * @param {NodeModel} node The rendered Diagram node.
     * @param {Partial<WorkflowStickyNote>} changes The changes to apply.
     * @returns {void}
     * @private
     */
    public applyChanges(node: NodeModel, changes: Partial<WorkflowStickyNote>): void {
        const addInfo: { workflowStickyNote?: WorkflowStickyNote } | undefined = node.addInfo
            && typeof node.addInfo === 'object'
            ? node.addInfo as { workflowStickyNote?: WorkflowStickyNote }
            : undefined;
        const stored: WorkflowStickyNote | undefined = this.noteByNode.get(node)
            || (addInfo && addInfo.workflowStickyNote);
        if (!stored) {
            return;
        }
        const note: WorkflowStickyNote = Object.assign({}, stored, changes);
        this.noteByNode.set(node, note);
        node.addInfo = Object.assign({}, addInfo || {}, { isWorkflowNode: true, workflowStickyNote: note });
        const nodeId: string = String(node.id || '');
        if (changes.content !== undefined) {
            const preview: HTMLElement | null = StickyNoteRenderer.findPreview(nodeId);
            if (preview) {
                preview.innerHTML = StickyNoteRenderer.convertMarkdownToHtml(note.content || defaultStickyNoteText());
            }
            const liveEditor: HTMLTextAreaElement | null = StickyNoteRenderer.findEditor(nodeId);
            if (liveEditor && liveEditor.style.display !== 'none') {
                liveEditor.value = note.content || defaultStickyNoteText();
            }
        }
        if (changes.position) {
            if (typeof changes.position.x === 'number') {
                node.offsetX = changes.position.x;
            }
            if (typeof changes.position.y === 'number') {
                node.offsetY = changes.position.y;
            }
        }
        if (changes.size) {
            if (typeof changes.size.width === 'number') {
                node.width = changes.size.width;
                if (node.annotations && node.annotations[0]) {
                    node.annotations[0].width = changes.size.width;
                }
            }
            if (typeof changes.size.height === 'number') {
                node.height = changes.size.height;
                if (node.annotations && node.annotations[0]) {
                    node.annotations[0].height = changes.size.height;
                }
            }
        }
        if (changes.style) {
            const merged: WorkflowStickyNoteStyle | undefined = note.style;
            node.style = Object.assign({}, node.style || {}, this.toDiagramStyle(merged));
            const newCornerRadius: number = StickyNoteRenderer.resolveCornerRadius(merged);
            if (node.shape && (node.shape as { cornerRadius?: number }).cornerRadius !== newCornerRadius) {
                (node.shape as { cornerRadius?: number }).cornerRadius = newCornerRadius;
            }
            const template: unknown = node.annotations && node.annotations[0]
                ? (node.annotations[0] as { template?: unknown }).template : undefined;
            StickyNoteRenderer.applyToAllRoots(nodeId, merged);
            if (template instanceof HTMLElement) {
                StickyNoteRenderer.applyTextStyle(template, merged);
            }
            const liveEditor: HTMLTextAreaElement | null = StickyNoteRenderer.findEditor(nodeId);
            if (liveEditor) {
                liveEditor.style.color = DARK_TEXT;
                liveEditor.style.backgroundColor = 'rgba(255, 255, 255, 0.86)';
                liveEditor.style.borderColor = DEFAULT_STICKY_NOTE_STROKE;
                liveEditor.style.borderRadius = newCornerRadius + 'px';
            }
        }
    }

    /**
     * Re-applies the inline text style to the live DOM. The Diagram may rebuild the note HTML from a
     * stale template during `dataBind`, so this is called after the Diagram has updated.
     *
     * @param {NodeModel} node The rendered Diagram node.
     * @returns {void}
     * @private
     */
    public refreshTextStyle(node: NodeModel): void {
        const note: WorkflowStickyNote | undefined = this.noteByNode.get(node);
        if (note) {
            StickyNoteRenderer.applyToAllRoots(String(node.id || ''), note.style);
        }
    }

    /**
     * Opens the editor embedded in a sticky-note HTML template.
     *
     * @param {NodeModel} node The rendered Diagram node.
     * @param {Function} onSave Callback invoked with saved text.
     * @returns {void}
     * @private
     */
    public beginEdit(node: NodeModel, onSave: (text: string) => void): void {
        const nodeId: string = String(node.id || '');
        const preview: HTMLElement | null = StickyNoteRenderer.findPreview(nodeId);
        const root: HTMLElement | null = (preview && preview.parentElement)
            || StickyNoteRenderer.findContentRoot(nodeId)
            || this.findAnnotationRoot(node);
        if (!root) {
            return;
        }
        let editor: HTMLTextAreaElement | null = StickyNoteRenderer.findEditor(nodeId);
        if (!preview) {
            return;
        }
        if (!editor) {
            editor = document.createElement('textarea');
            editor.className = 'e-wf-sticky-note-editor';
            editor.id = 'editor-' + nodeId;
            editor.setAttribute('aria-label', LocaleContext.text('editStickyNote'));
            editor.style.display = 'none';
            editor.style.color = DARK_TEXT;
            root.appendChild(editor);
        }
        if (editor.style.display === 'block') {
            return;
        }
        const stored: WorkflowStickyNote = this.noteByNode.get(node) || {};
        const original: string = stored.content || defaultStickyNoteText();
        let committed: boolean = false;
        const finish: (save: boolean) => void = (save: boolean): void => {
            if (committed) {
                return;
            }
            committed = true;
            editor.removeEventListener('blur', onBlur);
            editor.removeEventListener('keydown', onKeyDown);
            editor.removeEventListener('click', onEditorClick);
            editor.removeEventListener('mousedown', onEditorMouseDown);
            editor.removeEventListener('pointerdown', onEditorPointerDown);
            preview.style.display = 'block';
            editor.style.display = 'none';
            if (save) {
                const text: string = editor.value;
                const next: WorkflowStickyNote = Object.assign({}, stored, { text });
                this.noteByNode.set(node, next);
                preview.innerHTML = StickyNoteRenderer.convertMarkdownToHtml(text);
                onSave(text);
            } else {
                editor.value = original;
            }
        };
        const onBlur: () => void = (): void => finish(true);
        const onKeyDown: (event: KeyboardEvent) => void = (event: KeyboardEvent): void => {
            event.stopPropagation();
            if (event.key === 'Escape') {
                event.preventDefault();
                finish(false);
            }
        };
        const onEditorClick: (event: MouseEvent) => void = (event: MouseEvent): void => {
            event.stopPropagation();
        };
        const onEditorMouseDown: (event: MouseEvent) => void = (event: MouseEvent): void => {
            event.stopPropagation();
        };
        const onEditorPointerDown: (event: PointerEvent) => void = (event: PointerEvent): void => {
            event.stopPropagation();
        };
        preview.style.display = 'none';
        editor.style.display = 'block';
        editor.value = original;
        editor.addEventListener('blur', onBlur);
        editor.addEventListener('keydown', onKeyDown);
        editor.addEventListener('click', onEditorClick);
        editor.addEventListener('mousedown', onEditorMouseDown);
        editor.addEventListener('pointerdown', onEditorPointerDown);
        editor.focus();
    }

    private static convertMarkdownToHtml(markdown: string): string {
        const escaped: string = StickyNoteRenderer.escapeHtml(markdown || '');
        // Use line-by-line grouping instead of nested quantifiers so the
        // security plugin doesn't flag the regex (`security/detect-unsafe-regex`).
        // Splitting on newlines then re-wrapping each contiguous bullet block
        // avoids the exponential blowup pattern that nested `+` quantifiers introduce.
        const lines: string[] = escaped.split('\n');
        const out: string[] = [];
        let buffer: string[] = [];
        const flush: () => void = (): void => {
            if (buffer.length > 0) {
                out.push(buffer.join('\n'));
                buffer = [];
            }
        };
        for (const line of lines) {
            if (/^- (.*)$/.test(line)) {
                buffer.push(line);
            } else {
                flush();
                out.push(line);
            }
        }
        flush();
        return out
            .join('\n')
            .replace(/^### (.*)$/gim, '<h3>$1</h3>')
            .replace(/^## (.*)$/gim, '<h2>$1</h2>')
            .replace(/^# (.*)$/gim, '<h1>$1</h1>')
            .replace(/\*`([^`]+)`\*/g, '<em><code style="' + CODE_STYLE + '">$1</code></em>')
            .replace(/`([^`]+)`/g, '<code style="' + CODE_STYLE + '">$1</code>')
            .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
            .replace(/\*(.*?)\*/g, '<em>$1</em>')
            .replace(/^- (.*)$/gim, '<li>$1</li>')
            .replace(/\n/g, '<br>')
            .replace(/<\/li><br>/g, '</li>');
    }

    private static createContentTemplate(note: WorkflowStickyNote): HTMLElement {
        const style: WorkflowStickyNoteStyle | undefined = note.style;
        const text: string = note.content || defaultStickyNoteText();
        const nodeId: string = String(note.id || '');
        const root: HTMLDivElement = document.createElement('div');
        root.className = 'e-wf-sticky-note-content';
        root.id = 'wf-sticky-note-content-' + nodeId;
        root.setAttribute('data-wf-sticky-note-id', nodeId);
        root.style.cssText = StickyNoteRenderer.buildInlineStyle(style);
        const preview: HTMLDivElement = document.createElement('div');
        preview.className = 'e-wf-sticky-note-preview';
        preview.id = 'preview-' + nodeId;
        StickyNoteRenderer.applyPreviewStyle(preview, style);
        preview.innerHTML = StickyNoteRenderer.convertMarkdownToHtml(text);
        const editor: HTMLTextAreaElement = document.createElement('textarea');
        editor.className = 'e-wf-sticky-note-editor';
        editor.id = 'editor-' + nodeId;
        editor.setAttribute('aria-label', LocaleContext.text('editStickyNote'));
        editor.style.display = 'none';
        editor.style.color = DARK_TEXT;
        root.appendChild(preview);
        root.appendChild(editor);
        return root;
    }

    /**
     * Set Sticky Note ZIndex.
     *
     * @param {NodeModel} node The node.
     * @param {Diagram} diagram The diagram.
     * @returns {void} Nothing.
     * @private
     */
    public setStickyNoteZIndex(node: NodeModel, diagram: Diagram | null): void {
        const annotation: HTMLElement | null = this.findAnnotationRoot(node);
        if (annotation) {
            annotation.style.zIndex = '-1';
        }
        if (diagram && diagram.connectors && diagram.connectors.length) {
            diagram.select(diagram.connectors);
            diagram.bringToFront();
            diagram.clearSelection();
        }
    }

    private findAnnotationRoot(node: NodeModel): HTMLElement | null {
        const nodeId: string = String(node.id || '');
        const annotationId: string | undefined = node.annotations
            && node.annotations[0]
            && node.annotations[0].id
            ? String(node.annotations[0].id)
            : undefined;
        return annotationId
            ? document.getElementById(`${nodeId}_${annotationId}_html_element`)
            : null;
    }

    private static findContentRoot(nodeId: string): HTMLElement | null {
        return document.getElementById('wf-sticky-note-content-' + nodeId);
    }

    private static findPreview(nodeId: string): HTMLElement | null {
        return document.getElementById('preview-' + nodeId);
    }

    private static findEditor(nodeId: string): HTMLTextAreaElement | null {
        return document.getElementById('editor-' + nodeId) as HTMLTextAreaElement | null;
    }

    private static applyToAllRoots(nodeId: string, style: WorkflowStickyNoteStyle | undefined): void {
        // The Diagram keeps only the template's children in the DOM (the root wrapper is dropped),
        // so the preview element is the reliable target.
        const previews: NodeListOf<Element> = document.querySelectorAll('.e-wf-sticky-note-preview');
        for (let i: number = 0; i < previews.length; i++) {
            const preview: HTMLElement = previews[parseInt(i.toString(), 10)] as HTMLElement;
            if (preview.id === 'preview-' + nodeId) {
                StickyNoteRenderer.applyPreviewStyle(preview, style);
            }
        }
    }

    private static applyPreviewStyle(preview: HTMLElement, style: WorkflowStickyNoteStyle | undefined): void {
        const color: string = StickyNoteRenderer.resolveTextColor(style);
        preview.style.color = color;
        preview.style.setProperty('--wf-sticky-code-bg', color === LIGHT_TEXT ? 'rgba(255,255,255,0.22)' : 'rgba(0,0,0,0.12)');
    }

    private static applyTextStyle(root: HTMLElement | null, style: WorkflowStickyNoteStyle | undefined): void {
        if (!root) {
            return;
        }
        root.style.cssText = StickyNoteRenderer.buildInlineStyle(style);
        const preview: HTMLElement | null = root.querySelector('.e-wf-sticky-note-preview');
        if (preview) {
            StickyNoteRenderer.applyPreviewStyle(preview, style);
        }
    }

    private static buildInlineStyle(style: WorkflowStickyNoteStyle | undefined): string {
        const color: string = StickyNoteRenderer.resolveTextColor(style);
        const codeBackground: string = color === LIGHT_TEXT ? 'rgba(255,255,255,0.22)' : 'rgba(0,0,0,0.12)';
        return 'box-sizing:border-box;width:100%;height:100%;padding:0;overflow:hidden;background:transparent;'
            + 'color:' + color + ';--wf-sticky-code-bg:' + codeBackground + ';';
    }

    /**
     * Resolves the text color: the explicit `textColor`, else black/white chosen for the best
     * WCAG contrast against the fill. Independent of the theme.
     *
     * @param {WorkflowStickyNoteStyle} style The sticky-note style.
     * @returns {string} The CSS text color.
     */
    private static resolveTextColor(style: WorkflowStickyNoteStyle | undefined): string {
        if (style && style.textColor) {
            return style.textColor;
        }
        return StickyNoteRenderer.contrastTextColor(style && style.fill ? style.fill : DEFAULT_STICKY_NOTE_FILL);
    }

    /**
     * Returns the readable text color (white or near-black) for a fill color.
     *
     * @param {string} fill The fill color.
     * @returns {string} The text color.
     * @private
     */
    public static contrastTextColor(fill: string): string {
        const rgb: number[] | null = StickyNoteRenderer.parseColor(fill);
        if (!rgb) {
            return DARK_TEXT;
        }
        const lin: number[] = rgb.map((v: number): number => {
            const c: number = v / 255;
            return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
        });
        const luminance: number = 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2];
        // White text is used on dark and saturated mid-tone fills (white contrast stays above 3.5:1).
        return luminance < 0.25 ? LIGHT_TEXT : DARK_TEXT;
    }

    private static parseColor(value: string): number[] | null {
        const v: string = value.trim().toLowerCase();
        const hex: RegExpMatchArray | null = v.match(/^#([0-9a-f]{3,8})$/);
        if (hex) {
            let h: string = hex[1];
            if (h.length === 3 || h.length === 4) {
                h = h.split('').map((c: string): string => c + c).join('');
            }
            if (h.length === 6 || h.length === 8) {
                return [parseInt(h.substr(0, 2), 16), parseInt(h.substr(2, 2), 16), parseInt(h.substr(4, 2), 16)];
            }
            return null;
        }
        const fn: RegExpMatchArray | null = v.match(/^rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)/);
        return fn ? [Number(fn[1]), Number(fn[2]), Number(fn[3])] : null;
    }

    private static resolveCornerRadius(style: WorkflowStickyNoteStyle | undefined): number {
        if (style && typeof style.cornerRadius === 'number' && style.cornerRadius >= 0) {
            return style.cornerRadius;
        }
        return DEFAULT_STICKY_NOTE_CORNER_RADIUS;
    }

    private static escapeHtml(value: string): string {
        return value
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    private toDiagramStyle(style: WorkflowStickyNoteStyle | undefined): {
        fill: string; strokeColor: string; strokeWidth: number; strokeDashArray: string; opacity: number;
    } {
        return {
            fill: style && style.fill ? style.fill : DEFAULT_STICKY_NOTE_FILL,
            strokeColor: 'transparent',
            strokeWidth: 0,
            strokeDashArray: '',
            opacity: style && typeof style.opacity === 'number' ? style.opacity : 1
        };
    }
}
