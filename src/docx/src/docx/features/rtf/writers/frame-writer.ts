import { OpenXmlAttribute, OpenXmlElement } from '../../../core/xml/model';
import { ParagraphFormat } from '../../document/paragraph-format';
import { wmlAttr, wmlElement } from '../../document/wml';
import { _RtfFrame } from '../state/frame-state';

/**
 * Writes the frame properties of a paragraph as `w:pPr/w:framePr`, and the overlap state as `w:pPr/w:suppressOverlap`.
 * Only a property that a control word set is written. A drop cap writes `w:dropCap` and `w:lines`.
 * `\nowrap` maps to `w:wrap="notBeside"` (the text does not flow beside the frame).
 *
 * @param {ParagraphFormat} target - The DOM paragraph format.
 * @param {_RtfFrame} frame - The collected frame.
 * @returns {void}
 * @private
 */
export function _writeFrame(target: ParagraphFormat, frame: _RtfFrame): void {
    const attrs: OpenXmlAttribute[] = [];
    const add: (name: string, value: number | string | undefined) => void = (name: string, value: number | string | undefined): void => {
        if (value !== undefined) {
            attrs.push(wmlAttr(name, String(value)));
        }
    };
    if (frame.dropCapType === 1 || frame.dropCapType === 2) {
        add('dropCap', frame.dropCapType === 1 ? 'drop' : 'margin');
        add('lines', frame.dropCapLines);
    }
    add('w', frame.width);
    if (frame.heightRule !== 'auto') {
        add('h', frame.height);
    }
    add('hRule', frame.heightRule);
    add('hSpace', frame.hSpace);
    add('vSpace', frame.vSpace);
    add('wrap', frame.noWrap === true ? 'notBeside' : undefined);
    add('hAnchor', frame.hAnchor);
    add('vAnchor', frame.vAnchor);
    add('x', frame.x);
    add('xAlign', frame.xAlign);
    add('y', frame.y);
    add('yAlign', frame.yAlign);
    if (frame.anchorLock !== undefined) {
        attrs.push(wmlAttr('anchorLock', frame.anchorLock ? '1' : '0'));
    }
    const extra: OpenXmlElement[] = target.extraChildren();
    const kept: OpenXmlElement[] = extra.filter((e: OpenXmlElement) => e.localName !== 'framePr' && e.localName !== 'suppressOverlap');
    extra.length = 0;
    kept.forEach((e: OpenXmlElement) => { extra.push(e); });
    if (attrs.length > 0) {
        extra.push(wmlElement('framePr', { attributes: attrs }));
    }
    // An explicit \absnoovrlp wins; \overlay alone allows overlap.
    const noOverlap: boolean | undefined = frame.noOverlap !== undefined ? frame.noOverlap : frame.overlay === true ? false : undefined;
    if (noOverlap !== undefined) {
        extra.push(wmlElement('suppressOverlap', { attributes: [wmlAttr('val', noOverlap ? '1' : '0')] }));
    }
}
