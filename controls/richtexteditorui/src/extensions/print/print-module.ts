import { print, SanitizeHtmlHelper } from '@syncfusion/ej2-base';

/**
 * Internal adapter for isolated print preparation; not a package API.
 *
 * @hidden
 */
export interface PrintHost {
    document: Document;
    contentClasses: string;
    wrapperClasses?: string;
    getHtml: () => string;
    begin: () => boolean;
    complete: () => void;
    busy: (active: boolean) => void;
    open: () => Window;
}

/**
 * Prepares sanitized editor content and hands browser printing to EJ2 Base.
 *
 * @hidden
 */
export class PrintModule {
    private host: PrintHost;
    private active: boolean = false;
    private destroyed: boolean = false;

    public constructor(host: PrintHost) {
        this.host = host;
    }

    /**
     * Opens synchronously and reports completion of the handoff, not print invocation.
     *
     * @returns {void}
     * @hidden
     */
    public print(): void {
        if (this.destroyed) {
            throw new Error('Print module has been destroyed.');
        }
        if (this.active) {
            throw new Error('Print preparation is already active.');
        }
        this.active = true;
        let popup: Window = null;
        let handedOff: boolean = false;
        try {
            this.host.busy(true);
            if (!this.host.begin() || this.destroyed) {
                return;
            }
            popup = this.host.open();
            if (!popup) {
                return;
            }
            const content: HTMLElement = this.prepare();
            if (this.destroyed) {
                return;
            }
            print(content, popup);
            handedOff = true;
        } catch (error) {
            // Preparation and synchronous helper failures do not report completion.
        } finally {
            try {
                if (!handedOff && popup && !popup.closed) {
                    popup.close();
                }
            } finally {
                this.active = false;
                this.host.busy(false);
            }
        }
        if (handedOff && !this.destroyed) {
            this.host.complete();
        }
    }

    /**
     * Prevents further preparation; Base owns windows already handed off.
     *
     * @returns {void}
     * @hidden
     */
    public destroyModule(): void {
        this.destroyed = true;
    }

    /**
     * Constructs detached content using inert parsing and the EJ2 sanitizer policy.
     *
     * @returns {HTMLElement} Sanitized editor wrapper for the shared print helper.
     */
    private prepare(): HTMLElement {
        const parsed: Document = new DOMParser().parseFromString(SanitizeHtmlHelper.sanitize(this.host.getHtml()), 'text/html');
        const unsafe: NodeListOf<Element> = parsed.querySelectorAll('script,iframe,object,embed,base,link,meta,style,form');
        Array.prototype.forEach.call(unsafe, (element: Element): void => {
            element.parentNode.removeChild(element);
        });
        Array.prototype.forEach.call(parsed.body.querySelectorAll('*'), (element: Element): void => {
            Array.prototype.slice.call(element.attributes).forEach((attribute: Attr): void => {
                if (/^on/i.test(attribute.name) || attribute.name.toLowerCase() === 'srcdoc') {
                    element.removeAttribute(attribute.name);
                }
            });
            ['src', 'href', 'poster'].forEach((name: string): void => {
                if (element.hasAttribute(name)) {
                    const resolved: HTMLAnchorElement = this.host.document.createElement('a');
                    resolved.href = element.getAttribute(name);
                    element.setAttribute(name, resolved.href);
                }
            });
        });
        const content: HTMLDivElement = this.host.document.createElement('div');
        content.className = this.host.contentClasses;
        while (parsed.body.firstChild) {
            content.appendChild(this.host.document.importNode(parsed.body.firstChild, true));
            parsed.body.removeChild(parsed.body.firstChild);
        }
        const wrapper: HTMLDivElement = this.host.document.createElement('div');
        wrapper.className = this.host.wrapperClasses || '';
        wrapper.appendChild(content);
        return wrapper;
    }
}
