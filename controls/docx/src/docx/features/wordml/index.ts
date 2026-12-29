import { PackageError } from '../../core/errors/docx-error';
import { ResourceLimitOverrides } from '../../core/security/limits';
import { OpenXmlElement } from '../../core/xml/model';
import { decodeXmlBytes, parseXml } from '../../core/xml/parse';
import { flatOpcRootToZip, isFlatOpcRoot } from './flat-opc';
import { isWordMl2003Root, wordMl2003RootToZip } from './wordml-2003-reader';

export { FLAT_OPC_NAMESPACE, flatOpcToZip, isFlatOpcRoot, packageToFlatOpc } from './flat-opc';
export { WORDML_2003_NAMESPACE, wordMl2003ToZip } from './wordml-2003-reader';

/**
 * Converts a WordML XML document into the bytes of an equivalent ZIP based Open Packaging package.
 *
 * DocIO opens `FormatType.WordML` with the same two inputs: Word 2003 XML (`w:wordDocument`) and Flat OPC (`pkg:package`).
 *
 * @param {Uint8Array} bytes - The XML document bytes.
 * @param {ResourceLimitOverrides} limits - The optional resource limit overrides.
 * @returns {Uint8Array} The ZIP package bytes.
 * @throws PackageError when the document is neither Word 2003 XML nor Flat OPC.
 * @private
 */
export function wordMlToZip(bytes: Uint8Array, limits?: ResourceLimitOverrides): Uint8Array {
    const root: OpenXmlElement = parseXml(decodeXmlBytes(bytes), limits);
    if (isFlatOpcRoot(root)) {
        return flatOpcRootToZip(root, limits);
    }
    if (isWordMl2003Root(root)) {
        return wordMl2003RootToZip(root, limits);
    }
    throw new PackageError('package/invalid-wordml', 'The specified file is not a Word 2003 XML or Flat OPC document');
}
