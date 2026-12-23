/**
 * Minimal read-only reader of OLE compound storage (CFBF) used to pull the embedded PDF out of an Acrobat OLE object.
 * The bytes are only parsed as data; nothing in them is executed.
 */

const SIGNATURE: number[] = [0xD0, 0xCF, 0x11, 0xE0, 0xA1, 0xB1, 0x1A, 0xE1];
const END_OF_CHAIN: number = 0xFFFFFFFE;
const MAX_SECTOR: number = 0xFFFFFFFA;
const DIRECTORY_ENTRY_SIZE: number = 128;

/**
 * Reads the first stream with the given name (case-insensitive) from a compound storage.
 *
 * @param {Uint8Array} bytes - The compound storage bytes.
 * @param {string} streamName - The stream name, for example `CONTENTS`.
 * @returns {Uint8Array | undefined} The stream bytes, `undefined` when the bytes are not a valid storage or the
 * stream does not exist.
 * @private
 */
export function readCompoundStream(bytes: Uint8Array, streamName: string): Uint8Array | undefined {
    if (bytes.byteLength < 512 || SIGNATURE.some((value: number, index: number): boolean => bytes[index as number] !== value)) {
        return undefined;
    }
    const view: DataView = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const sectorShift: number = view.getUint16(0x1E, true);
    const miniShift: number = view.getUint16(0x20, true);
    if (sectorShift < 7 || sectorShift > 16 || miniShift > sectorShift) {
        return undefined;
    }
    const sectorSize: number = 1 << sectorShift;
    const miniSize: number = 1 << miniShift;
    const sectorCount: number = Math.floor((bytes.byteLength - 512 + sectorSize - 1) / sectorSize);
    const sectorOffset: (sector: number) => number = (sector: number): number => (sector + 1) * sectorSize;
    const readSector: (sector: number) => Uint8Array | undefined = (sector: number): Uint8Array | undefined => {
        const start: number = sectorOffset(sector);
        return sector > MAX_SECTOR || start + sectorSize > bytes.byteLength ? undefined : bytes.subarray(start, start + sectorSize);
    };

    // FAT sector list: 109 entries in the header, then the DIFAT chain.
    const fatSectors: number[] = [];
    for (let i: number = 0; i < 109; i++) {
        const sector: number = view.getUint32(0x4C + i * 4, true);
        if (sector <= MAX_SECTOR) {
            fatSectors.push(sector);
        }
    }
    let difat: number = view.getUint32(0x44, true);
    const perDifat: number = sectorSize / 4 - 1;
    for (let guard: number = 0; difat <= MAX_SECTOR && guard < sectorCount; guard++) {
        const data: Uint8Array | undefined = readSector(difat);
        if (data === undefined) {
            return undefined;
        }
        const dv: DataView = new DataView(data.buffer, data.byteOffset, data.byteLength);
        for (let i: number = 0; i < perDifat; i++) {
            const sector: number = dv.getUint32(i * 4, true);
            if (sector <= MAX_SECTOR) {
                fatSectors.push(sector);
            }
        }
        difat = dv.getUint32(perDifat * 4, true);
    }
    const fat: number[] = [];
    for (const fatSector of fatSectors) {
        const data: Uint8Array | undefined = readSector(fatSector);
        if (data === undefined) {
            return undefined;
        }
        const dv: DataView = new DataView(data.buffer, data.byteOffset, data.byteLength);
        for (let i: number = 0; i < sectorSize / 4; i++) {
            fat.push(dv.getUint32(i * 4, true));
        }
    }

    type SectorReader = (sector: number) => Uint8Array | undefined;
    const readChain: (start: number, table: number[], read: SectorReader, size: number) => Uint8Array | undefined = (
        start: number, table: number[], read: SectorReader, size: number
    ): Uint8Array | undefined => {
        const parts: Uint8Array[] = [];
        let total: number = 0;
        let sector: number = start;
        for (let guard: number = 0; sector <= MAX_SECTOR && guard <= table.length; guard++) {
            const part: Uint8Array | undefined = read(sector);
            if (part === undefined) {
                return undefined;
            }
            parts.push(part);
            total += part.byteLength;
            if (total >= size) {
                break;
            }
            sector = table[sector as number] === undefined ? END_OF_CHAIN : table[sector as number];
        }
        if (total < size) {
            return undefined;
        }
        const result: Uint8Array = new Uint8Array(size);
        let offset: number = 0;
        for (const part of parts) {
            const length: number = Math.min(part.byteLength, size - offset);
            result.set(part.subarray(0, length), offset);
            offset += length;
        }
        return result;
    };
    const readFatStream: (start: number, size: number) => Uint8Array | undefined = (start: number, size: number):
    Uint8Array | undefined => readChain(start, fat, readSector, size);

    // Directory
    const directoryParts: Uint8Array[] = [];
    let directorySector: number = view.getUint32(0x30, true);
    for (let guard: number = 0; directorySector <= MAX_SECTOR && guard <= fat.length; guard++) {
        const part: Uint8Array | undefined = readSector(directorySector);
        if (part === undefined) {
            return undefined;
        }
        directoryParts.push(part);
        directorySector = fat[directorySector as number] === undefined ? END_OF_CHAIN : fat[directorySector as number];
    }
    const directory: Uint8Array = new Uint8Array(directoryParts.length * sectorSize);
    for (let i: number = 0; i < directoryParts.length; i++) {
        directory.set(directoryParts[i as number], i * sectorSize);
    }
    const dir: DataView = new DataView(directory.buffer, directory.byteOffset, directory.byteLength);
    const entryCount: number = Math.floor(directory.byteLength / DIRECTORY_ENTRY_SIZE);
    const wanted: string = streamName.toUpperCase();
    let found: { start: number; size: number; } | undefined;
    let root: { start: number; size: number; } | undefined;
    for (let i: number = 0; i < entryCount; i++) {
        const base: number = i * DIRECTORY_ENTRY_SIZE;
        const type: number = directory[base + 66];
        const nameLength: number = dir.getUint16(base + 64, true);
        let name: string = '';
        for (let c: number = 0; c + 2 <= Math.min(nameLength, 64) - 2; c += 2) {
            name += String.fromCharCode(dir.getUint16(base + c, true));
        }
        const entry: { start: number; size: number; } = {
            start: dir.getUint32(base + 116, true),
            size: dir.getUint32(base + 120, true)
        };
        if (type === 5 && root === undefined) {
            root = entry;
        } else if (type === 2 && found === undefined && name.toUpperCase() === wanted) {
            found = entry;
        }
    }
    if (found === undefined) {
        return undefined;
    }
    if (found.size >= view.getUint32(0x38, true) || root === undefined) {
        return readFatStream(found.start, found.size);
    }

    // Mini stream
    const miniStream: Uint8Array | undefined = readFatStream(root.start, root.size);
    if (miniStream === undefined) {
        return undefined;
    }
    const miniFatBytes: Uint8Array | undefined = view.getUint32(0x3C, true) <= MAX_SECTOR
        ? readFatStream(view.getUint32(0x3C, true), view.getUint32(0x40, true) * sectorSize) : undefined;
    if (miniFatBytes === undefined) {
        return undefined;
    }
    const mfv: DataView = new DataView(miniFatBytes.buffer, miniFatBytes.byteOffset, miniFatBytes.byteLength);
    const miniFat: number[] = [];
    for (let i: number = 0; i + 4 <= miniFatBytes.byteLength; i += 4) {
        miniFat.push(mfv.getUint32(i, true));
    }
    return readChain(found.start, miniFat, (sector: number): Uint8Array | undefined => {
        const start: number = sector * miniSize;
        return start + miniSize > miniStream.byteLength ? undefined : miniStream.subarray(start, start + miniSize);
    }, found.size);
}
