/**
 * ActiveX (OCX) control discovery for worksheets. INTERNAL (spreadsheet team) read model.
 *
 * ActiveX controls are stored as VML `x:ClientData ObjectType="Pict"` shapes carrying `x:MapOCX`,
 * a `<control>` element in the sheet `controls` block (ECMA-376-1 §18.3.1.20 / ECMA-376-4 x14 controlPr),
 * and an `xl/activeX/activeXN.xml` part (`ax:ocx`, ECMA-376-4 §14.5). The shapes themselves stay in the
 * form-controls foreign bag so load/save is unchanged; this module only derives a typed, read-only view.
 * The binary property stream (`activeXN.bin`) is never decoded or executed.
 */

import { OpcPackage } from '../core/package/opc-package';
import { OpcRelationship } from '../core/package/relationships';
import { decodeUtf8 } from '../core/xml/minimal-xml';

/** Known MS Forms 2.0 class ids mapped to a control kind. */
export type ActiveXControlKind =
    'commandButton' | 'comboBox' | 'optionButton' | 'checkBox' | 'textBox' | 'listBox' |
    'toggleButton' | 'scrollBar' | 'spinButton' | 'label' | 'image' | 'unknown';

const CLASS_KINDS: { [classId: string]: ActiveXControlKind } = {
    '{D7053240-CE69-11CD-A777-00DD01143C57}': 'commandButton',
    '{8BD21D30-EC42-11CE-9E0D-00AA006002F3}': 'comboBox',
    '{8BD21D50-EC42-11CE-9E0D-00AA006002F3}': 'optionButton',
    '{8BD21D40-EC42-11CE-9E0D-00AA006002F3}': 'checkBox',
    '{8BD21D10-EC42-11CE-9E0D-00AA006002F3}': 'textBox',
    '{8BD21D20-EC42-11CE-9E0D-00AA006002F3}': 'listBox',
    '{8BD21D60-EC42-11CE-9E0D-00AA006002F3}': 'toggleButton',
    '{DFD181E0-5E2F-11CE-A449-00AA004A803D}': 'scrollBar',
    '{79176FB0-B7F2-11CE-97EF-00AA006D2776}': 'spinButton',
    '{978C9E23-D4B0-11CE-BF2D-00AA003F40D0}': 'label',
    '{4C599241-6926-101B-9992-00000B65C6F9}': 'image'
};

/** Cell anchor corner (0-based col/row, EMU offsets as stored). */
export interface ActiveXAnchorPoint {
    column: number;
    columnOffset: number;
    row: number;
    rowOffset: number;
}

/** Read-only description of one ActiveX control on a worksheet. */
export interface ActiveXControl {
    /** Control name (`ComboBox1`), from the sheet `control/@name`, else the VML shape id. */
    readonly name: string;
    readonly kind: ActiveXControlKind;
    /** Upper-case `{GUID}` from `ax:ocx/@ax:classid`, or undefined when the part is missing. */
    readonly classId: string | undefined;
    /** VML shape number (`_x0000_s1027` is 1027). */
    readonly shapeId: number | undefined;
    /** Always `Pict` for ActiveX shapes. */
    readonly objectType: string;
    /** Anchor from `controlPr/anchor`, else from the VML `x:Anchor` (offsets are pixels there). */
    readonly from: ActiveXAnchorPoint | undefined;
    readonly to: ActiveXAnchorPoint | undefined;
    /** Resolved package part of the `ax:ocx` definition. */
    readonly partName: string | undefined;
    /** The original VML shape XML (unchanged). */
    readonly vmlShapeXml: string;
}

function attrOf(openTag: string, name: string): string | undefined {
    const m: RegExpExecArray = new RegExp('[\\s:]' + name + '\\s*=\\s*(?:"([^"]*)"|\'([^\']*)\')', 'i').exec(openTag);
    if (m === null) {
        return undefined;
    }
    return m[1] !== undefined ? m[1] : m[2];
}

function point(xml: string, tag: string): ActiveXAnchorPoint | undefined {
    const m: RegExpExecArray = new RegExp('<(?:\\w+:)?' + tag + '>([\\s\\S]*?)</(?:\\w+:)?' + tag + '>').exec(xml);
    if (m === null) {
        return undefined;
    }
    const num = (n: string): number => {
        const v: RegExpExecArray = new RegExp('<(?:\\w+:)?' + n + '>\\s*(-?\\d+)\\s*<').exec(m[1]);
        return v === null ? 0 : parseInt(v[1], 10);
    };
    return { column: num('col'), columnOffset: num('colOff'), row: num('row'), rowOffset: num('rowOff') };
}

interface SheetControlRef {
    name: string | undefined;
    relId: string | undefined;
    anchorFrom: ActiveXAnchorPoint | undefined;
    anchorTo: ActiveXAnchorPoint | undefined;
}

function readSheetControls(sheetXml: string): { [shapeId: string]: SheetControlRef } {
    const out: { [shapeId: string]: SheetControlRef } = {};
    const block: RegExpExecArray = /<controls[\s>][\s\S]*?<\/controls>/.exec(sheetXml);
    if (block === null) {
        return out;
    }
    const re: RegExp = /<control\s[^>]*?(?:\/>|>([\s\S]*?)<\/control>)/g;
    let m: RegExpExecArray = re.exec(block[0]);
    while (m !== null) {
        const open: string = /^<control\s[^>]*/.exec(m[0])[0];
        const shapeId: string = attrOf(open, 'shapeId');
        // mc:Fallback repeats the control without controlPr; keep the richest entry.
        if (shapeId !== undefined && (out[shapeId] === undefined || m[1] !== undefined)) {
            const body: string = m[1] !== undefined ? m[1] : '';
            const anchor: RegExpExecArray = /<(?:\w+:)?anchor[\s>][\s\S]*?<\/(?:\w+:)?anchor>/.exec(body);
            out[shapeId] = {
                name: attrOf(open, 'name'),
                relId: attrOf(open, 'id'),
                anchorFrom: anchor === null ? undefined : point(anchor[0], 'from'),
                anchorTo: anchor === null ? undefined : point(anchor[0], 'to')
            };
        }
        m = re.exec(block[0]);
    }
    return out;
}

/** True for a VML shape that is an ActiveX control (`ObjectType="Pict"` with `MapOCX`). */
export function isActiveXShapeXml(shapeXml: string): boolean {
    return /ObjectType\s*=\s*["']Pict["']/.test(shapeXml) && /<(?:\w+:)?MapOCX[\s/>]/.test(shapeXml);
}

/**
 * Build the ActiveX control list for one sheet.
 *
 * @param {OpcPackage} pkg - Loaded package.
 * @param {string} sheetPartName - Sheet part name.
 * @param {ReadonlyArray<string>} foreignShapesXml - VML shapes the form-control parser did not model.
 * @returns {ActiveXControl[]} Controls in VML order.
 */
export function collectActiveXControls(
    pkg: OpcPackage, sheetPartName: string, foreignShapesXml: ReadonlyArray<string>
): ActiveXControl[] {
    const shapes: string[] = foreignShapesXml.filter(isActiveXShapeXml);
    if (shapes.length === 0) {
        return [];
    }
    const sheetPart: any = pkg.getPart(sheetPartName);
    const refs: { [shapeId: string]: SheetControlRef } =
        sheetPart === undefined ? {} : readSheetControls(decodeUtf8(sheetPart.data));
    const rels: ReadonlyArray<OpcRelationship> = pkg.getRelationships(sheetPartName);
    return shapes.map((xml: string): ActiveXControl => {
        const open: string = /^<[^>]*>/.exec(xml.trim())[0];
        const rawId: string = attrOf(open, 'spid') !== undefined ? attrOf(open, 'spid') : attrOf(open, 'id');
        const idMatch: RegExpExecArray = /(\d+)\s*$/.exec(rawId === undefined ? '' : rawId);
        const shapeId: number = idMatch === null ? undefined : parseInt(idMatch[1], 10);
        const ref: SheetControlRef = shapeId === undefined ? undefined : refs[String(shapeId)];
        const rel: OpcRelationship = ref !== undefined && ref.relId !== undefined
            ? rels.find((r: OpcRelationship): boolean => r.id === ref.relId) : undefined;
        let partName: string;
        let classId: string;
        if (rel !== undefined && rel.targetMode !== 'External') {
            partName = rel.resolvedTarget;
            const part: any = pkg.getPart(partName);
            if (part !== undefined) {
                const c: RegExpExecArray = /classid\s*=\s*["']([^"']+)["']/i.exec(decodeUtf8(part.data));
                classId = c === null ? undefined : c[1].toUpperCase();
            }
        }
        let from: ActiveXAnchorPoint = ref !== undefined ? ref.anchorFrom : undefined;
        let to: ActiveXAnchorPoint = ref !== undefined ? ref.anchorTo : undefined;
        if (from === undefined) {
            const a: RegExpExecArray = /<(?:\w+:)?Anchor>([^<]*)</.exec(xml);
            const n: number[] = a === null ? [] : a[1].split(',').map((s: string): number => parseInt(s.trim(), 10));
            if (n.length === 8 && n.every((v: number): boolean => !isNaN(v))) {
                from = { column: n[0], columnOffset: n[1], row: n[2], rowOffset: n[3] };
                to = { column: n[4], columnOffset: n[5], row: n[6], rowOffset: n[7] };
            }
        }
        const kind: ActiveXControlKind = classId !== undefined && CLASS_KINDS[classId] !== undefined
            ? CLASS_KINDS[classId] : 'unknown';
        const vmlName: string = attrOf(open, 'id');
        const name: string = ref !== undefined && ref.name !== undefined ? ref.name : (vmlName !== undefined ? vmlName : '');
        return { name, kind, classId, shapeId, objectType: 'Pict', from, to, partName, vmlShapeXml: xml };
    });
}
