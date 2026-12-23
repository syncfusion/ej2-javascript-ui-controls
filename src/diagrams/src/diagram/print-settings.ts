/* eslint-disable jsdoc/require-param */
/* eslint-disable @typescript-eslint/no-unused-vars */
/* eslint-disable @typescript-eslint/ban-types */
/* eslint-disable valid-jsdoc */
/* eslint-disable jsdoc/require-returns */
/* eslint-disable @typescript-eslint/no-this-alias */
import { initializeTelemetryFeature } from '@syncfusion/ej2-base';
import { Browser, isBlazor } from '@syncfusion/ej2-base';
import { CanvasRenderer } from './rendering/canvas-renderer';
import { DiagramRenderer } from './rendering/renderer';
import { ConnectorModel } from './objects/connector-model';
import { NodeModel, ImageModel } from './objects/node-model';
import { Size } from './primitives/size';
import { DiagramRegions, SnapConstraints, PageOrientation } from './enum/enum';
import { setAttributeHtml, setAttributeSvg, createHtmlElement } from './utility/dom-util';
import { Rect } from './primitives/rect';
import { DiagramGradientModel, GradientModel, MarginModel } from './core/appearance-model';
import { createSvgElement, getHTMLLayer } from './utility/dom-util';
import { getDiagramLayerSvg } from './utility/dom-util';
import { checkBrowserInfo } from './utility/diagram-util';
import { Diagram } from './diagram';
import { BackgroundModel } from './diagram/page-settings-model';
import { IExportOptions } from './objects/interface/interfaces';
import { DiagramHtmlElement } from './core/elements/html-element';
import { DiagramNativeElement } from './core/elements/native-element';
import { DiagramElement } from './core/elements/diagram-element';
import { GroupableView } from './core/containers/container';
import { LinearGradient, RadialGradient } from './core/appearance';

let storeFormat: string;

/**
 * Print and Export Settings
 */
export class PrintAndExport {

    private diagram: Diagram;

    constructor(diagram: Diagram) {
        initializeTelemetryFeature('PrintandExport', 'Diagram');
        this.diagram = diagram;
    }

    private printWindow: Window = undefined;

    /**
     * To Export the diagram
     *
     * @private
     */
    public exportDiagram(options: IExportOptions): string | SVGElement {
        let fileType: string;
        let customBounds: boolean;
        let content: SVGElement;
        const content1: string = '';
        let data: string = 'data';
        //let mode: string;
        const buffers: string[] = [];
        let margin: MarginModel = options.margin || {};
        const region: DiagramRegions = options && options.region ? options.region : 'Content';
        // isBlazor code removed
        const mode: string = options && options.mode ? options.mode : 'Download';
        const bounds: Rect = this.getDiagramBounds(region, options);
        if (options.bounds) {
            customBounds = true;
            bounds.x = options.bounds.x ? options.bounds.x : bounds.x;
            bounds.y = options.bounds.y ? options.bounds.y : bounds.y;
            bounds.width = options.bounds.width || bounds.width;
            bounds.height = options.bounds.height || bounds.height;
        }
        margin = {
            top: margin.top !== undefined ? margin.top : 25,
            bottom: margin.bottom !== undefined ? margin.bottom : 25,
            right: margin.right !== undefined ? margin.right : 25,
            left: margin.left !== undefined ? margin.left : 25
        };
        const nodes: NodeModel[] = this.diagram.nodes;
        if (region !== 'PageSettings') {
            bounds.x -= margin.left;
            bounds.y -= margin.top;
            bounds.width += margin.left + margin.right;
            bounds.height += margin.top + margin.bottom;
        }
        const fileName: string = options.fileName || 'diagram';
        if (options.format !== 'SVG') {
            data = this.setCanvas(options, bounds, margin, mode, customBounds, region, fileName);
            if (data !== null) {
                return data;
            }
        } else {
            fileType = options.format;
            options.bounds = bounds;
            options.margin = margin;
            const svg: SVGElement = content = this.diagramAsSvg(options, margin);
            if (mode === 'Data') {
                // isBlazor code removed
                return content;
            }
            const buffer: string = new XMLSerializer().serializeToString(svg);
            buffers.push(buffer);
        }
        if (mode === 'Download' && data !== null) {
            let browserInfo: Browser;
            // Ensure this for Safari
            // if (Browser.info.name === 'msie' && Number(Browser.info.version) < 10 || Browser.info.name === 'webkit') {
            //     let info: string = Browser.info.name === 'webkit' ? 'Safari' : 'IE-9';
            //     alert('Downloading option is not supported in ' + info + ', Please use the returned data');
            //     return content;
            // } else {
            for (let b: number = 0; b < buffers.length; b++) {
                const blob: Blob = new Blob([buffers[parseInt(b.toString(), 10)]], { type: 'application/octet-stream' });
                if (Browser.info.name === 'msie') {
                    window.navigator.msSaveOrOpenBlob(blob, fileName + '.' + fileType);
                } else {
                    const pom: HTMLAnchorElement = createHtmlElement('a', { 'download': fileName + '.' + fileType }) as HTMLAnchorElement;
                    const url: string = URL.createObjectURL(blob);
                    pom.href = url;
                    const e: MouseEvent = document.createEvent('MouseEvents');
                    e.initMouseEvent('click', true, true, window, 0, 0, 0, 0, 0, false, false, false, false, 0, null);
                    pom.dispatchEvent(e);
                }
            }
        }
        return null;
    }
    private setCanvas(
        options: IExportOptions, bounds: Rect, margin: MarginModel, mode: string, customBounds: boolean,
        region: DiagramRegions, fileName: string): string {
        let content: string;
        options.bounds = bounds;
        options.region = region;
        const scaleX: string = 'scaleX';
        const scaleY: string = 'scaleY';
        const scaleOffsetX: string = 'scaleOffsetX';
        const scaleOffsetY: string = 'scaleOffsetY';
        this.setScaleValueforCanvas(options, bounds);
        const canvas: HTMLCanvasElement = this.diagramAsCanvas(
            {
                bounds: bounds, margin: margin, region: region, scaleX: options[`${scaleX}`],
                scaleY: options[`${scaleY}`], scaleOffsetX: options[`${scaleOffsetX}`], scaleOffsetY: options[`${scaleOffsetY}`]
            } as IExportOptions,
            customBounds);
        let image: string;
        if (options.format === 'JPG') {
            image = content = storeFormat = canvas.toDataURL('image/jpeg');
        }
        else if (options.format === 'BMP') {
            image = content = storeFormat = canvas.toDataURL('image/bmp');
        }
        else {
            image = content = storeFormat = canvas.toDataURL();
        }
        if (mode === 'Data') {
            return content;
        }
        this.canvasMultiplePage(options, canvas, margin, image, fileName);
        return null;
    }

    private canvasMultiplePage(
        options: IExportOptions, canvas: HTMLCanvasElement, margin: MarginModel, image: string, fileName: string): void {
        let images: HTMLElement | string[] = [];
        const imageData: string = image.substring(image.indexOf(':') + 1, image.indexOf(';'));
        let imageFormat: string = imageData.substring(imageData.indexOf('/') + 1);
        if (imageFormat === 'jpeg') {
            imageFormat = undefined;
        } else {
            imageFormat = imageFormat.toUpperCase();
        }
        const fileType: string = imageFormat || 'JPG';
        // 990395: Exported diagram image includes excessive blank space and misaligned content
        if (options.multiplePage && options.region !== 'Content') {
            options.pageHeight = options.pageHeight ? options.pageHeight : this.diagram.pageSettings.height;
            options.pageWidth = options.pageWidth ? options.pageWidth : this.diagram.pageSettings.width;
            options.pageHeight = options.pageHeight ? options.pageHeight : canvas.width;
            options.pageWidth = options.pageWidth ? options.pageWidth : canvas.height;
            margin = options.margin || {};
            if (options.pageOrientation) {
                if ((options.pageOrientation === 'Landscape' && options.pageHeight > options.pageWidth) ||
                    options.pageOrientation === 'Portrait' && options.pageWidth > options.pageHeight) {
                    const temp: number = options.pageWidth;
                    options.pageWidth = options.pageHeight;
                    options.pageHeight = temp;
                }
            }
            options.margin = {
                top: !isNaN(margin.top) ? margin.top : 0,
                bottom: !isNaN(margin.bottom) ? margin.bottom : 0,
                left: !isNaN(margin.left) ? margin.left : 0,
                right: !isNaN(margin.right) ? margin.right : 0
            };
            const attr: Object = {
                'id': this.diagram.element.id + '_printImage',
                'src': image
            };
            const img: HTMLImageElement = createHtmlElement('img', attr) as HTMLImageElement;
            img.onload = () => {
                images = this.getMultipleImage(img, options, true);
                this.exportImage(images, fileName, fileType, image);
            };
        } else {
            images = [image];
            this.exportImage(images, fileName, fileType, image);
        }
    }

    private exportImage(images: string[] | HTMLElement, fileName: string, fileType: string, image: string): void {
        const buffers: ArrayBuffer[] = [];
        const length: number = (!(images instanceof HTMLElement)) ? images.length : 0;
        for (let g: number = 0; g < length; g++) {
            image = images[parseInt(g.toString(), 10)];
            image = image.replace(/^data:[a-z]*;,/, '');
            const image1: string[] = image.split(',');
            const byteString: string = atob(image1[1]);
            const buffer: ArrayBuffer = new ArrayBuffer(byteString.length);
            const intArray: Uint8Array = new Uint8Array(buffer);
            for (let i: number = 0; i < byteString.length; i++) {
                intArray[parseInt(i.toString(), 10)] = byteString.charCodeAt(i);
            }
            buffers.push(buffer);
        }
        // Ensure this for safari
        // if (Browser.info.name === 'msie' && Number(Browser.info.version) < 10 || Browser.info.name === 'webkit') {
        //     let browserInfo: string = Browser.info.name === 'webkit' ? 'Safari' : 'IE-9';
        //     alert('Downloading option is not supported in ' + browserInfo + ', Please use the returned data');
        //     return content;
        // } else {
        for (let j: number = 0; j < buffers.length; j++) {
            const b: Blob = new Blob([buffers[parseInt(j.toString(), 10)]], { type: 'application/octet-stream' });
            if (Browser.info.name === 'msie') {
                window.navigator.msSaveOrOpenBlob(b, fileName + '.' + fileType);
            } else {
                const htmlElement: HTMLAnchorElement = createHtmlElement('a', { 'download': fileName + '.' + fileType }) as HTMLAnchorElement;
                const urlLink: string = URL.createObjectURL(b);
                htmlElement.href = urlLink;
                const mouseEvent: MouseEvent = document.createEvent('MouseEvents');
                mouseEvent.initMouseEvent('click', true, true, window, 0, 0, 0, 0, 0, false, false, false, false, 0, null);
                setTimeout(
                    () => {
                        htmlElement.dispatchEvent(mouseEvent);
                    },
                    ((j + 1) * 5));

            }
        }
    }
    /**   @private  */
    public getObjectsBound(options?: IExportOptions): Rect {
        const nodes: NodeModel[] = this.diagram.nodes;
        let nodebounds: Rect;
        for (const node of nodes) {
            if (node.visible) {
                if (((options.format !== 'SVG' && !(node instanceof DiagramNativeElement) && !(node instanceof DiagramHtmlElement))
                    || (options.format === 'SVG' && !(node instanceof DiagramHtmlElement)))) {
                    if (!nodebounds) {
                        nodebounds = node.wrapper.outerBounds;
                    } else {
                        nodebounds = nodebounds.uniteRect(node.wrapper.outerBounds);
                    }
                }
            }
        }
        const connectors: ConnectorModel[] = this.diagram.connectors;
        for (const connector of connectors) {
            if (connector.visible) {
                if (!nodebounds) {
                    nodebounds = connector.wrapper.outerBounds;
                } else {
                    nodebounds = nodebounds.uniteRect(connector.wrapper.outerBounds);
                }
            }
        }
        return nodebounds || new Rect(0, 0, 0, 0);
    }

    /**   @private  */
    public getDiagramBounds(mode?: string, options?: IExportOptions): Rect {
        const rect: Rect = this.getObjectsBound(options);
        let left: number = rect.left;
        let top: number = rect.top;
        let right: number = rect.right - rect.left;
        let bottom: number = rect.bottom - rect.top;
        if (mode !== 'Content') {
            if (this.diagram.pageSettings && this.diagram.pageSettings.multiplePage) {
                left = rect.left;
                top = rect.top;
                if (this.diagram.pageSettings.width) {
                    left = Math.floor(left / this.diagram.pageSettings.width) * this.diagram.pageSettings.width;
                    right = Math.ceil(
                        rect.right / this.diagram.pageSettings.width) * this.diagram.pageSettings.width - left;
                }
                if (this.diagram.pageSettings.height) {
                    top = Math.floor(top / this.diagram.pageSettings.height) * this.diagram.pageSettings.height;
                    bottom = Math.ceil(
                        rect.bottom / this.diagram.pageSettings.height) * this.diagram.pageSettings.height - top;
                }
                if ((rect.width === 0) && this.diagram.pageSettings.width !== null) {
                    right = this.diagram.pageSettings.width;
                }
                if ((rect.height === 0) && this.diagram.pageSettings.height !== null) {
                    bottom = this.diagram.pageSettings.height;
                }
            } else {
                if (this.diagram.pageSettings.width) {
                    left = 0;
                    right = this.diagram.pageSettings.width;
                }
                if (this.diagram.pageSettings.height) {
                    top = 0;
                    bottom = this.diagram.pageSettings.height;
                }
            }
        }
        //884801-After zooming and exporting the HTML content, the scroll Padding value is not considered
        if (this.diagram.scrollSettings.padding) {
            const scrollpadding: MarginModel = this.diagram.scrollSettings.padding;
            left -= scrollpadding.left;
            top -= scrollpadding.top;
            right += (scrollpadding.left + scrollpadding.right);
            bottom += (scrollpadding.top + scrollpadding.bottom);
        }
        const svgBounds: Rect = new Rect();
        svgBounds.x = left;
        svgBounds.y = top;
        svgBounds.width = right;
        svgBounds.height = bottom;
        return svgBounds;
    }

    private setScaleValueforCanvas(options: IExportOptions, bounds: Rect): void {
        const scaleX: string = 'scaleX';
        const scaleY: string = 'scaleY';
        const scaleOffsetX: string = 'scaleOffsetX';
        const scaleOffsetY: string = 'scaleOffsetY';
        options[`${scaleX}`] = 1;
        options[`${scaleY}`] = 1;
        options[`${scaleOffsetX}`] = 0;
        options[`${scaleOffsetY}`] = 0;
        // 990395: Exported diagram image includes excessive blank space and misaligned content
        const isContentRegion: boolean = options && options.region === 'Content';
        if (!isContentRegion) {
            options.pageHeight = options.pageHeight || this.diagram.pageSettings.height;
            options.pageWidth = options.pageWidth || this.diagram.pageSettings.width;
            let pageOrientation: PageOrientation = options.pageOrientation || this.diagram.pageSettings.orientation;
            if (!pageOrientation) {
                pageOrientation = 'Portrait';
            }
            if (pageOrientation === 'Portrait') {
                if (options.pageWidth > options.pageHeight) {
                    const temp: number = options.pageHeight;
                    options.pageHeight = options.pageWidth;
                    options.pageWidth = temp;
                }
            } else {
                if (options.pageHeight > options.pageWidth) {
                    const temp: number = options.pageWidth;
                    options.pageWidth = options.pageHeight;
                    options.pageHeight = temp;
                }
            }
            if (options.pageWidth && options.pageHeight && !options.multiplePage) {
                options.stretch = 'Meet';
            }
        }
        const height: number = isContentRegion ? bounds.height : (options.pageHeight || bounds.height);
        const width: number = isContentRegion ? bounds.width : (options.pageWidth || bounds.width);
        if (options.stretch === 'Stretch' || options.stretch === 'Meet' || options.stretch === 'Slice') {
            options[`${scaleX}`] = width / bounds.width;
            options[`${scaleY}`] = height / bounds.height;
            if (options.stretch === 'Meet') {
                options[`${scaleX}`] = options[`${scaleY}`] = Math.min(options[`${scaleX}`], options[`${scaleY}`]);
                options[`${scaleOffsetY}`] = (options.pageHeight - bounds.height * options[`${scaleX}`]) / 2;
                options[`${scaleOffsetX}`] = (options.pageWidth - bounds.width * options[`${scaleX}`]) / 2;
            } else if (options.stretch === 'Slice') {
                options[`${scaleX}`] = options[`${scaleY}`] = Math.max(options[`${scaleX}`], options[`${scaleY}`]);
            }
            bounds.width = width;
            bounds.height = height;
        }
        bounds.x *= options[`${scaleX}`];
        bounds.y *= options[`${scaleY}`];
    }

    private diagramAsSvg(options: IExportOptions, margin: MarginModel): SVGElement {
        const svg: SVGElement = this.diagram.createSvg(this.diagram.element.id + '_diagram_svg', options.bounds.width, options.bounds.height);
        document.body.appendChild(svg);
        let g: SVGElement = createSvgElement('g', { 'id': this.diagram.element.id + '_pageBackground' });
        const region: DiagramRegions = options && options.region ? options.region : 'Content';
        const bounds: Rect = this.getDiagramBounds(region, options);
        const left: number = bounds.x;
        const top: number = bounds.y;
        const width: number = bounds.width;
        const height: number = bounds.height;
        svg.appendChild(g);
        let attr: Object = {
            'x': String(left),
            'y': String(top), 'width': String(width), 'height': String(height)
        };
        setAttributeSvg(g, attr);
        this.setTransform(g, options.bounds, margin);
        const gradient: HTMLElement = document.getElementById(this.diagram.element.id + 'gradient_pattern');
        if (gradient) {
            // 914031: Export function breaks gradient background of nodes in the diagram
            svg.appendChild(gradient.cloneNode(true) as SVGElement);
        }
        attr = {
            'x': String(left),
            'y': String(top), 'width': String(width + margin.left + margin.right), 'height': String(height + margin.top + margin.bottom)
        };
        const backimage: SVGElement =
            document.getElementById(this.diagram.element.id + '_backgroundImageLayer').cloneNode(true) as SVGElement;
        setAttributeSvg(backimage, attr);
        svg.appendChild(backimage);
        this.setTransform(backimage, bounds, margin);
        const backRect: SVGElement = document.getElementById(this.diagram.element.id + '_backgroundLayerrect').cloneNode(true) as SVGElement;
        setAttributeSvg(backRect, attr);
        svg.appendChild(backRect);
        this.setTransform(backRect, bounds, margin);

        if (this.diagram.mode === 'SVG') {
            let element: HTMLElement;
            let i: number;
            const diagramLayerSVG: SVGSVGElement = getDiagramLayerSvg(this.diagram.element.id);
            svg.appendChild(diagramLayerSVG.getElementById(this.diagram.diagramLayer.id).cloneNode(true));
            for (i = 0; i < svg.childNodes.length; i++) {
                element = svg.childNodes[parseInt(i.toString(), 10)] as HTMLElement;
                if (element.id === this.diagram.element.id + '_diagramLayer') {
                    this.setTransform(element, bounds, margin);
                }
            }
            // The entry and exit points of a UML state machine are ports, which SVG mode draws in a layer of their own.
            const portsLayer: HTMLElement = this.diagram.umlStateMachineModule &&
                document.getElementById(this.diagram.element.id + '_diagramPorts');
            if (portsLayer && portsLayer.querySelector('[id^="sm_"]')) {
                const ports: HTMLElement = portsLayer.cloneNode(true) as HTMLElement;
                // Only the generated state machine ports are exported; the ports of other nodes keep the existing export behaviour.
                Array.prototype.slice.call(ports.children).forEach((child: Element) => {
                    if ((child.id || '').indexOf('sm_') !== 0 && !child.querySelector('[id^="sm_"]')) {
                        ports.removeChild(child);
                    }
                });
                ports.removeAttribute('transform');
                svg.appendChild(ports);
                this.setTransform(ports, bounds, margin);
            }
        } else {
            g = createSvgElement('g', { 'id': this.diagram.element.id + '_diagramLayer' });
            svg.appendChild(g);
            this.setTransform(g, options.bounds, margin);
            //renderLabels
            const renderer: DiagramRenderer = new DiagramRenderer('', null, true);
            const htmlLayer: HTMLElement = getHTMLLayer(this.diagram.element.id);
            this.diagram.renderDiagramElements(g, renderer, htmlLayer, false);
            // Post-process gradients for Canvas mode export
            this.processGradientsForCanvasExport(svg, this.diagram.element.id);
        }
        document.body.removeChild(svg);
        return svg;
    }
    private setTransform(element: HTMLElement | SVGElement, bounds: Rect, margin: MarginModel): void {
        element.setAttribute('transform', 'translate(' + (-bounds.x + margin.left) + ', ' +
            (-bounds.y + margin.top) + ')');
    }

    /**
     * Process gradients for Canvas mode SVG export
     * Creates gradient definitions in the EXPORT SVG
     *
     * @param svg - The export SVG element to add gradients to
     * @param diagramId - The diagram ID used for identifying gradient pattern elements
     * @returns void
     *
     * @remarks
     * In Canvas mode, gradient coordinates are not stored in node.style.gradient.
     * This method creates gradient elements with explicit default values to ensure
     * proper rendering in the exported SVG.
     *
     * @private
     */
    private processGradientsForCanvasExport(svg: SVGElement, diagramId: string): void {
        const svgSvgElement: SVGSVGElement = svg as SVGSVGElement;

        // Retrieve or create the defs element to hold gradient definitions
        let defsElement: Element = svgSvgElement.getElementById(diagramId + 'gradient_pattern');
        if (!defsElement) {
            defsElement = createSvgElement('defs', { id: diagramId + 'gradient_pattern' }) as SVGElement;
            svg.insertBefore(defsElement, svg.firstChild);
        }

        for (const node of this.diagram.nodes) {
            if (node.visible && node.style && node.style.gradient && node.style.gradient.type !== 'None') {
                // Find the node's CONTENT element
                const nodeContentElement: Element = svgSvgElement.getElementById(node.id + '_content');
                if (nodeContentElement) {
                    const gradientType: string = node.style.gradient.type;
                    const gradientId: string = node.id + '_content' + (gradientType === 'Linear' ? '_linear' : '_radial');

                    let gradientElement: SVGElement;

                    // Create gradient element with the correct ID and DEFAULT coordinates
                    if (gradientType === 'Linear') {
                        gradientElement = document.createElementNS('http://www.w3.org/2000/svg', 'linearGradient') as SVGElement;

                        // Set default linear gradient coordinates (left to right)
                        setAttributeSvg(gradientElement, {
                            'id': gradientId,
                            'x1': (node.style.gradient as LinearGradient).x1 + '%',
                            'y1': (node.style.gradient as LinearGradient).y1 + '%',
                            'x2': (node.style.gradient as LinearGradient).x2 + '%',
                            'y2': (node.style.gradient as LinearGradient).y2 + '%'
                        });
                    } else {
                        gradientElement = document.createElementNS('http://www.w3.org/2000/svg', 'radialGradient') as SVGElement;

                        // Set default radial gradient coordinates (center with 50% radius)
                        setAttributeSvg(gradientElement, {
                            'id': gradientId,
                            'cx': (node.style.gradient as RadialGradient).cx + '%',
                            'cy': (node.style.gradient as RadialGradient).cy + '%',
                            'r': (node.style.gradient as RadialGradient).r + '%',
                            'fx': (node.style.gradient as RadialGradient).fx + '%',
                            'fy': (node.style.gradient as RadialGradient).fy + '%'
                        });
                    }

                    // Add stop elements for each color
                    if (node.style.gradient.stops) {
                        for (let i: number = 0; i < node.style.gradient.stops.length; i++) {
                            const stop: any = node.style.gradient.stops[parseInt(i.toString(), 10)];
                            const stopElement: SVGElement = document.createElementNS('http://www.w3.org/2000/svg', 'stop');
                            setAttributeSvg(stopElement, { 'offset': (stop.offset / 100).toString(), 'style': 'stop-color:' + stop.color });
                            gradientElement.appendChild(stopElement);
                        }
                    }

                    // Add gradient to defs
                    defsElement.appendChild(gradientElement);

                    // Update node element's fill attribute to reference the gradient
                    (nodeContentElement as SVGElement).setAttribute('fill', `url(#${gradientId})`);
                }
            }
        }
    }

    private diagramAsCanvas(options: IExportOptions, customBounds: boolean): HTMLCanvasElement {
        const scaleX: string = 'scaleX';
        const scaleY: string = 'scaleY';
        const scaleOffsetX: string = 'scaleOffsetX';
        const scaleOffsetY: string = 'scaleOffsetY';
        let element: NodeModel | ConnectorModel;
        const elements: NodeModel[] | ConnectorModel[] = [];
        let region: Rect = options.bounds;
        const margin: MarginModel = options.margin;
        const mode: DiagramRegions = options.region;
        let pageBounds: Rect = this.getDiagramBounds(mode, options);
        const bgColor: string = this.diagram.pageSettings.background.color;
        const canvas: HTMLCanvasElement = CanvasRenderer.createCanvas(
            this.diagram.element.id + '_diagram', options.bounds.width, options.bounds.height);
        //canvas.setAttribute('style', 'position:absolute;top:135px;left:160px;');
        const context: CanvasRenderingContext2D = canvas.getContext('2d');
        context.translate(-region.x, -region.y);
        context.save();
        context.fillStyle = (this.diagram.pageSettings.background.color === 'transparent') ? 'white' :
            this.diagram.pageSettings.background.color;
        region = mode === 'Content' ? pageBounds : region;
        context.fillRect(region.x, region.y, region.width, region.height);
        const bgImg: BackgroundModel = this.diagram.pageSettings.background;
        if (bgImg && bgImg.source) {
            pageBounds = this.getDiagramBounds(mode, options);
            const image: HTMLImageElement = new Image();
            image.src = bgImg.source;
            const proportionX: number = pageBounds.width / image.width;
            const proportionY: number = pageBounds.height / image.height;
            let x: number = pageBounds.x;
            let y: number = pageBounds.y;
            let width: number = pageBounds.width;
            let height: number = pageBounds.height;
            const exportable: boolean = this.isImageExportable(bgImg);
            if (bgImg.scale !== 'None' && bgImg.align !== 'None') {
                const proportion: number = bgImg.scale === 'Meet' ? Math.min(proportionX, proportionY) : Math.max(proportionX, proportionY);
                width = proportion * image.width;
                height = proportion * image.height;
                if (bgImg.align.indexOf('xmid') > -1) {
                    x += (pageBounds.width - width) / 2;
                } else if (bgImg.align.indexOf('xmax') > -1) {
                    x = x + pageBounds.width - width;
                }
                if (bgImg.align.indexOf('ymid') > -1) {
                    y += (pageBounds.height - height) / 2;
                } else if (bgImg.align.indexOf('ymax') > -1) {
                    y = y + pageBounds.height - height;
                }
                if (this.diagram.pageSettings.background.color === 'none' || this.diagram.pageSettings.background.color === 'transparent') {
                    context.fillStyle = 'white';
                    context.fillRect(
                        pageBounds.x * options[`${scaleX}`], pageBounds.y * options[`${scaleY}`], pageBounds.width * options[`${scaleX}`],
                        pageBounds.height * options[`${scaleY}`]);
                }
                if (exportable) {
                    context.drawImage(image, x, y, proportion * image.width, proportion * image.height);
                }
            } else if (exportable) {
                context.drawImage(image, x, y, pageBounds.width, pageBounds.height);
            }
        } else {
            context.fillStyle = bgColor === 'transparent' ? 'white' : bgColor;
            context.fillRect(
                (pageBounds.x * options[`${scaleX}`]) - margin.left, (pageBounds.y * options[`${scaleY}`]) - margin.top,
                (pageBounds.width * options[`${scaleX}`]) + margin.left + margin.right,
                (options[`${scaleY}`] * pageBounds.height) + margin.top + margin.bottom);
        }
        const brColor: string = this.diagram.pageSettings.background.color;
        const brWidth: number = this.diagram.pageSettings.width;
        if (brWidth) {
            context.strokeStyle = brColor === 'none' ? 'transparent' : brColor;
            context.lineWidth = brWidth;
            context.strokeRect(
                pageBounds.x * options[`${scaleX}`], pageBounds.y * options[`${scaleY}`], pageBounds.width * options[`${scaleX}`],
                pageBounds.height * options[`${scaleY}`]);
        }
        context.restore();
        const htmlLayer: HTMLElement = getHTMLLayer(this.diagram.element.id);
        const renderer: DiagramRenderer = new DiagramRenderer('', null, false);
        this.updateObjectValue(options[`${scaleX}`], options[`${scaleOffsetX}`], options[`${scaleOffsetY}`], true);
        this.diagram.renderDiagramElements(canvas, renderer, htmlLayer, false, true);
        this.updateObjectValue(options[`${scaleX}`], options[`${scaleOffsetX}`], options[`${scaleOffsetY}`], false);
        return canvas;
    }

    private updateWrapper(
        canvas: GroupableView | DiagramElement[], value: number,
        scaleOffsetX: number, scaleOffsetY: number, isExport: boolean): void {
        if (canvas && (canvas as DiagramElement[]).length > 0) {
            for (let j: number = 0; j < (canvas as DiagramElement[]).length; j++) {
                if (canvas[parseInt(j.toString(), 10)].children) {
                    this.updateWrapper(canvas[parseInt(j.toString(), 10)].children, value, scaleOffsetX, scaleOffsetY, isExport);
                }
                canvas[parseInt(j.toString(), 10)].exportScaleValue.x = value;
                canvas[parseInt(j.toString(), 10)].exportScaleValue.y = value;
                canvas[parseInt(j.toString(), 10)].exportScaleOffset.x = scaleOffsetX;
                canvas[parseInt(j.toString(), 10)].exportScaleOffset.y = scaleOffsetY;
                canvas[parseInt(j.toString(), 10)].isExport = isExport;
            }
        }
    }

    private scaleGradientValue(node: NodeModel, scaleValue: number, isExport: boolean): void {
        if (node.style.gradient.stops.length > 0) {
            const gradients: DiagramGradientModel = node.style.gradient;
            if (node.style.gradient instanceof LinearGradient) {

                gradients.x1 = isExport ? gradients.x1 * scaleValue : gradients.x1 / scaleValue;
                gradients.y1 = isExport ? gradients.y1 * scaleValue : gradients.y1 / scaleValue;
                gradients.x2 = isExport ? gradients.x2 * scaleValue : gradients.x2 / scaleValue;
                gradients.y2 = isExport ? gradients.y2 * scaleValue : gradients.y2 / scaleValue;
            } else {
                gradients.fx = isExport ? gradients.fx * scaleValue : gradients.fx / scaleValue;
                gradients.fy = isExport ? gradients.fy * scaleValue : gradients.fy / scaleValue;
                gradients.cx = isExport ? gradients.cx * scaleValue : gradients.cx / scaleValue;
                gradients.cy = isExport ? gradients.cy * scaleValue : gradients.cy / scaleValue;
                gradients.r = isExport ? gradients.r * scaleValue : gradients.r / scaleValue;
            }
        }
    }
    private updateObjectValue(value: number, scaleOffsetX: number, scaleOffsetY: number, isExport: boolean): void {
        let wrapper: GroupableView;
        for (let i: number = 0; i < this.diagram.nodes.length; i++) {
            wrapper = this.diagram.nodes[parseInt(i.toString(), 10)].wrapper;
            this.scaleGradientValue(this.diagram.nodes[parseInt(i.toString(), 10)], value, isExport);
            this.updateWrapper(wrapper.children, value, scaleOffsetX, scaleOffsetY, isExport);
            wrapper.exportScaleValue.x = value;
            wrapper.exportScaleValue.y = value;
            wrapper.exportScaleOffset.x = scaleOffsetX;
            wrapper.exportScaleOffset.y = scaleOffsetY;
            wrapper.isExport = isExport;
        }
        for (let j: number = 0; j < this.diagram.connectors.length; j++) {
            wrapper = this.diagram.connectors[parseInt(j.toString(), 10)].wrapper;
            for (let k: number = 0; k < wrapper.children.length; k++) {
                wrapper.children[parseInt(k.toString(), 10)].isExport = isExport;
                if (isExport) {
                    wrapper.children[parseInt(k.toString(), 10)].exportScaleValue.x = value;
                    wrapper.children[parseInt(k.toString(), 10)].exportScaleValue.y = value;
                    wrapper.children[parseInt(k.toString(), 10)].exportScaleOffset.x = scaleOffsetX;
                    wrapper.children[parseInt(k.toString(), 10)].exportScaleOffset.y = scaleOffsetY;
                }
            }
        }
    }
    private isImageExportable(backgroundImage: BackgroundModel | ImageModel): boolean {
        let state: boolean = true;
        let content: string;
        let canvas: HTMLCanvasElement;
        if (backgroundImage.source) {
            try {
                canvas = CanvasRenderer.createCanvas(this.diagram.element.id + 'temp_canvas', 100, 100);
                const ctx: CanvasRenderingContext2D = canvas.getContext('2d');
                ctx.save();
                const image: HTMLImageElement = new Image();
                image.src = backgroundImage.source;
                ctx.drawImage(image, 0, 0, 100, 100);
                ctx.restore();
                content = canvas.toDataURL();
            } catch (e) {
                state = false;
            }
        }
        return state;
    }
    private getPrintCanvasStyle(img: HTMLImageElement, options: IExportOptions): Size {
        let width: number = 0;
        let height: number = 0;
        const size: Size = new Size();
        width = img.width;
        height = img.height;
        if (options.pageHeight || options.pageWidth) {
            height = options.pageHeight ? options.pageHeight : height;
            width = options.pageWidth ? options.pageWidth : width;
        }
        if (options.pageOrientation) {
            if ((options.pageOrientation === 'Landscape' && height > width) || options.pageOrientation === 'Portrait' && width > height) {
                const temp: number = width;
                width = height;
                height = temp;
            }
        }
        size.height = height;
        size.width = width;
        return size;
    }
    private getMultipleImage(img: HTMLImageElement, options: IExportOptions, isExport?: boolean): HTMLElement | string[] {
        const imageArray: string[] = [];
        const div: HTMLElement = createHtmlElement('div', {}) as HTMLDivElement;
        const pageSize: Size = this.getPrintCanvasStyle(img, options);
        //let pageWidth: number;
        //let pageHeight: number;
        const margin: MarginModel = options.margin;
        const mLeft: number = margin.left;
        const mTop: number = margin.top;
        const mRight: number = margin.right;
        const mBottom: number = margin.bottom;
        let x: number = 0;
        const y: number = 0;
        const pageWidth: number = pageSize.width + x;
        const pageHeight: number = pageSize.height + y;
        let drawnX: number = 0;
        let drawnY: number = 0;
        if (options && options.multiplePage) {
            div.style.height = 'auto';
            div.style.width = 'auto';
            const imgHeight: number = img.height;
            const imgWidth: number = img.width;
            //if (img) {
            let i: number = 0; let j: number = 0; let url: string; let clipWidth: number = 0; let clipHeight: number = 0;
            let ctx: CanvasRenderingContext2D; let canvas: HTMLCanvasElement;
            do {
                do {
                    clipWidth = pageSize.width;
                    clipHeight = pageSize.height;
                    if ((drawnX + pageSize.width) >= imgWidth) {
                        clipWidth = (imgWidth - drawnX);
                    }
                    if ((drawnY + pageSize.height) >= imgHeight) {
                        clipHeight = (imgHeight - drawnY);
                    }
                    canvas = CanvasRenderer.createCanvas(this.diagram.element.id + '_multiplePrint', pageSize.width, pageSize.height);
                    ctx = canvas.getContext('2d');
                    ctx.drawImage(
                        img, x + drawnX + mLeft,
                        y + drawnY + mTop,
                        clipWidth - mRight - mLeft,
                        clipHeight - mBottom - mTop,
                        0 + mLeft,
                        0 + mTop,
                        clipWidth - mRight - mLeft,
                        clipHeight - mBottom - mTop);

                    if ((drawnX + pageSize.width) >= imgWidth) {
                        drawnX -= (drawnX - imgWidth);
                    }
                    url = canvas.toDataURL();
                    ctx.restore();
                    drawnX += pageWidth;
                    if (isExport) {
                        imageArray.push(url);
                    } else {
                        this.printImage(div, url, i + '' + j, pageWidth + 'px;', pageHeight + 'px;');
                    }
                    i++;
                } while (drawnX < imgWidth);
                j++;
                i = x = drawnX = 0;
                if ((drawnY + pageSize.height) >= imgHeight) {
                    drawnY -= (drawnY - imgHeight);
                }
                drawnY += pageHeight;
            } while (drawnY < imgHeight);
            //}
        } else {
            const x: number = 0; const y: number = 0;
            const pageSize: Size = this.getPrintCanvasStyle(img, options);
            ///let pageWidth: number; let pageHeight: number;
            const pageWidth: number = pageSize.width;
            const pageHeight: number = pageSize.height;
            //let ctx: CanvasRenderingContext2D;
            //let canvas: HTMLCanvasElement;
            //let url: string;
            const canvas: HTMLCanvasElement = CanvasRenderer.createCanvas(this.diagram.element.id + '_diagram', pageWidth, pageHeight);
            const ctx: CanvasRenderingContext2D = canvas.getContext('2d');
            ctx.drawImage(
                img, x + mLeft, y + mTop, img.width - (mRight + mLeft), img.height - (mTop + mBottom),
                0 + mLeft, 0 + mTop, pageWidth - (mRight + mLeft), pageHeight - (mTop + mBottom));
            const url: string = canvas.toDataURL();
            ctx.restore();
            if (isExport) {
                imageArray.push(url);
            } else {
                this.printImage(div, url, 0);
            }
        }
        if (isExport) {
            return imageArray;
        } else {
            return div;
        }
    }

    private printImage(div: HTMLElement, url: string, i: string | number, pageWidth?: string, pageHeight?: string): void {
        let attr: Object = { 'class': 'e-diagram-print-page', 'style': 'width:' + pageWidth + 'height:' + pageHeight };
        const img: HTMLImageElement = createHtmlElement('img', attr) as HTMLImageElement;
        const innerDiv: HTMLDivElement = createHtmlElement('div', attr) as HTMLDivElement;
        attr = { 'id': this.diagram.element.id + '_multiplePrint_img' + i, 'style': 'float:left', 'src': url };
        setAttributeHtml(img, attr);
        innerDiv.appendChild(img);
        div.appendChild(innerDiv);
    }

    /**
     * To print the image
     *
     * @private
     */

    public print(options: IExportOptions): void {
        options.mode = 'Data';
        const url: string | SVGElement = this.exportDiagram(options);
        this.printImages(url, options);

    }

    private printImages(url: string | SVGElement, options: IExportOptions): void {
        const attr: Object = {
            'id': this.diagram.element.id + '_printImage',
            'src': url
        };
        options.margin = { top: 0, bottom: 0, right: 0, left: 0 };
        const img: HTMLImageElement = createHtmlElement('img', attr) as HTMLImageElement;
        img.onload = () => {
            const div: HTMLElement | string[] = this.getMultipleImage(img, options);
            // specify window parameters
            const printWind: Window = window.open('');
            this.printWindow = printWind;
            if (printWind != null) {
                if ((div instanceof HTMLElement)) {
                    printWind.document.write(
                        '<html><head><style> body{margin:0px;}  @media print { .e-diagram-print-page' +
                        '{page-break-after: left; }.e-diagram-print-page:last-child {page-break-after: avoid;}}' +
                        '</style><title></title></head>');
                    //833683-Need to close print window after closing the parent window
                    window.addEventListener('beforeunload', this.closePrintWindow);
                    printWind.addEventListener('load', () => {
                        setTimeout(() => {
                            printWind.window.print();
                            //To close new window once print window is closed
                            printWind.close();
                        }, 3000);
                    });
                    printWind.document.write('<center>' + div.innerHTML + '</center>');
                    printWind.document.close();
                }
            }
        };
    }

    //833683 - Method for closing the newly opened print window.
    private closePrintWindow = (): void => {
        if (this.printWindow && !this.printWindow.closed) {
            this.printWindow.close();
        }
    }

    private getContent(styleSheets?: StyleSheetList): string {
        const snapConstraints: SnapConstraints = this.diagram.snapSettings.constraints;
        this.diagram.snapSettings.constraints = (this.diagram.snapSettings.constraints & ~SnapConstraints.ShowLines);
        this.diagram.dataBind();
        this.diagram.clearSelection();
        styleSheets = styleSheets || document.styleSheets;
        let styleSheetRef: string = '';
        for (let i: number = 0; i < styleSheets.length; i++) {
            if (styleSheets[parseInt(i.toString(), 10)].href || typeof styleSheets[parseInt(i.toString(), 10)] === 'string') {
                styleSheetRef += '<link href=\'' + (styleSheets[parseInt(i.toString(), 10)].href || styleSheets[parseInt(i.toString(), 10)]) + '\' rel=\'stylesheet\' />';
            }
        }
        let htmlData: string = document.getElementById(this.diagram.element.id + 'content').innerHTML;
        const marginStyle: string = 'margin-left:' + 0 + 'px;margin-top:' + 0 + 'px;margin-right:'
            + 0 + 'px;margin-bottom:' + 0 + 'px;';
        htmlData = styleSheetRef + '<body style="margin: 0px; padding: 0px"><div style=\'' +
            marginStyle + '\'>' + htmlData + '</div></body>';
        htmlData = htmlData.replace(/ transform: t/g, ' -webkit-transform: t');
        this.diagram.snapSettings.constraints = snapConstraints;
        this.diagram.dataBind();
        return htmlData;
    }

    /** @private */
    public getDiagramContent(styleSheets?: StyleSheetList): string {
        if (this.diagram.scroller.currentZoom === 1) {
            const htmlData: string = this.getContent(styleSheets);
            /* tslint:disable */
            // eslint-disable-next-line quotes
            return checkBrowserInfo() ? htmlData.replace("url(" + location.protocol + '//' + location.host + location.pathname + "#diagram_pattern ", "url(#diagram_pattern)") : htmlData;
            /* tslint:enable */
        } else {
            const container: HTMLElement = document.getElementById(this.diagram.element.id + 'content');
            const scrollerX: number = container.scrollLeft;
            const scrollerY: number = container.scrollTop;
            const oldZoom: number = this.diagram.scrollSettings.currentZoom;
            const oldHorizontalOffset: number = this.diagram.scroller.horizontalOffset;
            const oldVerticalOffset: number = this.diagram.scroller.verticalOffset;
            const oldWidth: number = Number(String(this.diagram.width).split('%')[0]) ?
                container.clientWidth : Number(String(this.diagram.width).split('px')[0]);
            const oldHeight: number = Number(String(this.diagram.height).split('%')[0]) ?
                container.clientHeight : Number(String(this.diagram.height).split('px')[0]);
            const bounds: Rect = this.getDiagramBounds('', {});
            const wasViewportRestrictionBypassed: boolean = this.diagram.scroller.bypassViewportRestriction;
            this.diagram.scroller.bypassViewportRestriction = true;
            try {
                this.diagram.scroller.zoom((1 / oldZoom));
                let scrollX: number = 0;
                let scrollY: number = 0;
                scrollX = bounds.x;
                scrollY = bounds.y;
                this.diagram.scroller.transform = {
                    tx: -scrollX,
                    ty: -scrollY,
                    scale: this.diagram.scroller.currentZoom
                };
                this.diagram.scroller.horizontalOffset = -scrollX;
                this.diagram.scroller.verticalOffset = -scrollY;
                this.diagram.scroller.setSize();
                this.diagram.setSize(bounds.width, bounds.height);
                const htmlData: string = this.getContent(styleSheets);
                this.diagram.setSize(oldWidth, oldHeight);
                this.diagram.scroller.zoom(oldZoom / this.diagram.scrollSettings.currentZoom);
                this.diagram.dataBind();
                if (scrollerX || scrollerY) {
                    this.diagram.setOffset(scrollerX, scrollerY);
                } else {
                    this.diagram.scroller.transform = {
                        tx: (oldHorizontalOffset) / this.diagram.scroller.currentZoom,
                        ty: (oldVerticalOffset) / this.diagram.scroller.currentZoom,
                        scale: this.diagram.scroller.currentZoom
                    };
                    this.diagram.scroller.horizontalOffset = oldHorizontalOffset;
                    this.diagram.scroller.verticalOffset = oldVerticalOffset;
                }
                this.diagram.renderSelector(false);
                /* tslint:disable */
                // eslint-disable-next-line quotes
                return checkBrowserInfo() ? htmlData.replace("url(" + location.protocol + '//' + location.host + location.pathname + "#diagram_pattern ", "url(#diagram_pattern)") : htmlData;
                /* tslint:enable */
            } finally {
                this.diagram.scroller.bypassViewportRestriction = wasViewportRestrictionBypassed;
                if (this.diagram.scrollSettings.restrictNegativeAxis && !wasViewportRestrictionBypassed) {
                    this.diagram.scroller.enforceViewportRestriction();
                }
            }
        }
    }

    /** @private */
    public exportImages(image: string, options: IExportOptions): void {
        const region: DiagramRegions = options && options.region ? options.region : 'Content';
        let margin: MarginModel = options.margin || {};
        margin = {
            top: !isNaN(margin.top) ? margin.top : 0,
            bottom: !isNaN(margin.bottom) ? margin.bottom : 0,
            left: !isNaN(margin.left) ? margin.left : 0,
            right: !isNaN(margin.right) ? margin.right : 0
        };
        const bounds: Rect = this.getDiagramBounds(region, {});
        if (options.bounds) {
            bounds.x = (!isNaN(options.bounds.x) ? options.bounds.x : bounds.x);
            bounds.y = (!isNaN(options.bounds.y) ? options.bounds.y : bounds.y);
            bounds.width = (options.bounds.width || bounds.width);
            bounds.height = (options.bounds.height || bounds.height);
        }
        const img: HTMLImageElement = document.createElement('img');
        const attr: {} = {
            'src': image
        };
        setAttributeHtml(img, attr);
        const context: PrintAndExport = this;
        img.onload = () => {
            const canvas: HTMLCanvasElement = CanvasRenderer.createCanvas(
                context.diagram.element.id + 'innerImage', bounds.width + (margin.left + margin.right),
                bounds.height + (margin.top + margin.bottom));
            const ctx: CanvasRenderingContext2D = canvas.getContext('2d');
            ctx.fillStyle = context.diagram.pageSettings.background.color;
            ctx.fillRect(0, 0, bounds.width + (margin.left + margin.right), bounds.height + (margin.top + margin.bottom));
            ctx.drawImage(
                img, 0, 0, bounds.width, bounds.height,
                margin.left, margin.top, bounds.width, bounds.height);
            //898304 - exportImage function export images only in "png" format
            if (image && options.format === 'JPG') {
                image = canvas.toDataURL('image/jpeg');
            } else {
                image = canvas.toDataURL();
            }
            if (options.printOptions) {
                context.printImages(image, options);
                return;
            }
            ctx.restore();
            const fileName: string = options.fileName || 'diagram';
            this.canvasMultiplePage(options, canvas, margin, image, fileName);
        };
        //898304 - exportImage function export images only in "png" format
        if (options.format === 'SVG') {
            this.exportDiagram(options);
        }
    }

    /**
     *To destroy the ruler
     *
     * @returns {void} To destroy the ruler
     */

    public destroy(): void {
        /**
         * Destroys the Print and Export module
         */
        //833683 - unwire beforeunload event on destroy
        window.removeEventListener('beforeunload', this.closePrintWindow);
        this.printWindow = undefined;
    }

    /**
     * Get module name.
     */
    protected getModuleName(): string {
        /**
         * Returns the module name
         */
        return 'PrintandExport';

    }
}
