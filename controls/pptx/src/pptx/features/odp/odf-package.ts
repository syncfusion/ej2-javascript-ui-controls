/**
 * ODF package (ZIP) read and write.
 *
 * @remarks
 * ODF 1.4 Part 2 §3.3: `mimetype` is the first entry, stored, with no extra field. Other
 * entries are stored in the order given. Reading reuses the core ZIP reader, so the same
 * entry-count, entry-size and expansion limits apply as for OPC packages.
 *
 * @packageDocumentation
 */
import { crc32 } from '../../core/package/crc32';
import { readZipEntries } from '../../core/package/zip-reader';
import { resolveLimits, SecurityLimits } from '../../core/security/limits';
import { ODF_PRESENTATION_MEDIA_TYPE } from '../../core/package/odf-detect';

/** One file to write into an ODF package. */
export interface OdfPackageEntry {
    /** Relative path inside the package, for example `content.xml`. */
    readonly name: string;
    /** File bytes. */
    readonly data: Uint8Array;
}

/**
 * Reads an ODF package into a map of relative entry name to bytes.
 *
 * @param {Uint8Array} input - Package bytes.
 * @param {Partial<SecurityLimits>} limits - Optional security limit overrides.
 * @returns {Promise<Map<string, Uint8Array>>} Entries keyed without a leading slash.
 */
export async function readOdfPackage(input: Uint8Array, limits?: Partial<SecurityLimits>): Promise<Map<string, Uint8Array>> {
    const entries: Map<string, Uint8Array> = await readZipEntries(input, resolveLimits(limits));
    const result: Map<string, Uint8Array> = new Map<string, Uint8Array>();
    entries.forEach((data: Uint8Array, name: string): void => {
        result.set(name.charAt(0) === '/' ? name.slice(1) : name, data);
    });
    return result;
}

function checkEntryName(name: string): void {
    const unsafe: boolean = name.length === 0
        || name.charAt(0) === '/'
        || name.indexOf('\\') >= 0
        || name.indexOf('\0') >= 0
        || name.split('/').indexOf('..') >= 0;
    if (unsafe) {
        throw new TypeError('Unsafe ODF package entry name: ' + name);
    }
}

/**
 * Builds an ODF presentation package.
 *
 * @param {ReadonlyArray<OdfPackageEntry>} entries - Files after `mimetype`, in order.
 * @returns {Uint8Array} ZIP bytes with `mimetype` first.
 */
export function writeOdfPackage(entries: ReadonlyArray<OdfPackageEntry>): Uint8Array {
    const encoder: TextEncoder = new TextEncoder();
    const all: OdfPackageEntry[] = [{ name: 'mimetype', data: encoder.encode(ODF_PRESENTATION_MEDIA_TYPE) }];
    for (let i: number = 0; i < entries.length; i++) {
        checkEntryName(entries[i].name);
        if (entries[i].name === 'mimetype') {
            throw new TypeError('The mimetype entry is written by writeOdfPackage');
        }
        all.push(entries[i]);
    }
    let localSize: number = 0;
    let centralSize: number = 0;
    const names: Uint8Array[] = [];
    for (let i: number = 0; i < all.length; i++) {
        const nameBytes: Uint8Array = encoder.encode(all[i].name);
        names.push(nameBytes);
        localSize += 30 + nameBytes.length + all[i].data.length;
        centralSize += 46 + nameBytes.length;
    }
    const out: Uint8Array = new Uint8Array(localSize + centralSize + 22);
    const view: DataView = new DataView(out.buffer);
    const offsets: number[] = [];
    let offset: number = 0;
    for (let i: number = 0; i < all.length; i++) {
        const data: Uint8Array = all[i].data;
        offsets.push(offset);
        view.setUint32(offset, 0x04034b50, true);
        view.setUint16(offset + 4, 20, true);
        view.setUint32(offset + 14, crc32(data), true);
        view.setUint32(offset + 18, data.length, true);
        view.setUint32(offset + 22, data.length, true);
        view.setUint16(offset + 26, names[i].length, true);
        offset += 30;
        out.set(names[i], offset);
        offset += names[i].length;
        out.set(data, offset);
        offset += data.length;
    }
    const centralStart: number = offset;
    for (let i: number = 0; i < all.length; i++) {
        const data: Uint8Array = all[i].data;
        view.setUint32(offset, 0x02014b50, true);
        view.setUint16(offset + 4, 20, true);
        view.setUint16(offset + 6, 20, true);
        view.setUint32(offset + 16, crc32(data), true);
        view.setUint32(offset + 20, data.length, true);
        view.setUint32(offset + 24, data.length, true);
        view.setUint16(offset + 28, names[i].length, true);
        view.setUint32(offset + 42, offsets[i], true);
        offset += 46;
        out.set(names[i], offset);
        offset += names[i].length;
    }
    view.setUint32(offset, 0x06054b50, true);
    view.setUint16(offset + 8, all.length, true);
    view.setUint16(offset + 10, all.length, true);
    view.setUint32(offset + 12, offset - centralStart, true);
    view.setUint32(offset + 16, centralStart, true);
    return out;
}
