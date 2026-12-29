/**
 * Node `fs` file helpers shared by workbook open/save and CSV export.
 *
 * Moved verbatim from `workbook/workbook.ts`; messages and behavior are unchanged.
 *
 * @private
 */

import { InvalidArgumentError, IoError } from './errors';

/**
 * Minimal Node `fs` surface used by path open/save.
 * Intentionally structural so we never take a bundler-visible `fs` import.
 */
interface NodeFsBufferLike {
  buffer: ArrayBufferLike;
  byteOffset: number;
  byteLength: number;
}

interface NodeFsErrno {
  message?: string;
}

interface NodeFsModule {
  promises?: {
    readFile?: (path: string) => Promise<NodeFsBufferLike | Uint8Array>;
    writeFile?: (path: string, data: Uint8Array) => Promise<void>;
  };
  readFile?: (
    path: string,
    callback: (err: NodeFsErrno | null, data?: NodeFsBufferLike | Uint8Array) => void,
  ) => void;
  writeFile?: (
    path: string,
    data: Uint8Array,
    callback: (err: NodeFsErrno | null) => void,
  ) => void;
}

interface ProcessWithBuiltinModule {
  getBuiltinModule?: (id: string) => unknown;
}

function isNodeFsModule(value: unknown): value is NodeFsModule {
  return value != null && typeof value === 'object';
}

function toUint8ArrayFromFsRead(buffer: NodeFsBufferLike | Uint8Array): Uint8Array {
  if (buffer instanceof Uint8Array) {
    return new Uint8Array(buffer.buffer, buffer.byteOffset, buffer.byteLength);
  }
  return new Uint8Array(buffer.buffer, buffer.byteOffset, buffer.byteLength);
}

/**
 * Load Node `fs` without a bundler-visible module specifier.
 *
 * Static or dynamic `import('fs/promises')` is rewritten by Rollup into an
 * external during `global-scripts` UMD packaging and crashes without browser
 * globals (`TypeError` reading `.length` / `.name` on missing `output.globals`).
 * Uses `process.getBuiltinModule` (no import graph edge). No `eval` fallback is
 * used, so bundlers do not warn; runtimes without it cannot load files by path.
 */
function loadNodeFs(): NodeFsModule | undefined {
  try {
    // Resolve `process` without a compile-time Node ambient (`@types/node` is
    // intentionally absent from this package's `tsconfig` types list).
    let proc: ProcessWithBuiltinModule | undefined;
    try {
      // @ts-ignore process is Node-only; not present in browser lib types
      if (typeof process !== 'undefined') {
        // @ts-ignore
        proc = process as ProcessWithBuiltinModule;
      }
    } catch {
      proc = undefined;
    }
    if (proc != null && typeof proc.getBuiltinModule === 'function') {
      const builtin = proc.getBuiltinModule('fs');
      if (isNodeFsModule(builtin)) {
        return builtin;
      }
    }
  } catch {
    // continue to require fallback
  }
  return undefined;
}

function nodeFsReadFile(
  fs: NodeFsModule | undefined,
): (path: string) => Promise<NodeFsBufferLike | Uint8Array> {
  if (fs != null && fs.promises != null && typeof fs.promises.readFile === 'function') {
    const readFile = fs.promises.readFile;
    return (path: string) => readFile(path);
  }
  if (fs != null && typeof fs.readFile === 'function') {
    const readFile = fs.readFile;
    return (path: string) =>
      new Promise((resolve, reject) => {
        readFile(path, (err: NodeFsErrno | null, data?: NodeFsBufferLike | Uint8Array) => {
          if (err) {
            reject(err);
          } else if (data == null) {
            reject(new Error('fs.readFile returned no data'));
          } else {
            resolve(data);
          }
        });
      });
  }
  throw new IoError(
    'open(filePath) requires the Node.js filesystem and is not available in this environment',
  );
}

function nodeFsWriteFile(
  fs: NodeFsModule | undefined,
): (path: string, data: Uint8Array) => Promise<void> {
  if (fs != null && fs.promises != null && typeof fs.promises.writeFile === 'function') {
    const writeFile = fs.promises.writeFile;
    return (path: string, data: Uint8Array) => writeFile(path, data);
  }
  if (fs != null && typeof fs.writeFile === 'function') {
    const writeFile = fs.writeFile;
    return (path: string, data: Uint8Array) =>
      new Promise((resolve, reject) => {
        writeFile(path, data, (err: NodeFsErrno | null) => {
          if (err) {
            reject(err);
          } else {
            resolve();
          }
        });
      });
  }
  throw new IoError(
    'save(filePath) requires the Node.js filesystem and is not available in this environment',
  );
}

/**
 * Read package bytes from a local path via Node `fs`.
 * Node `fs` is resolved only at call time and is not a static bundle dependency.
 */
export async function readWorkbookFromPath(filePath: string): Promise<Uint8Array> {
  if (typeof filePath !== 'string' || filePath.trim().length === 0) {
    throw new InvalidArgumentError('open(filePath) requires a non-empty file path string');
  }
  let readFile: (path: string) => Promise<NodeFsBufferLike | Uint8Array>;
  try {
    readFile = nodeFsReadFile(loadNodeFs());
  } catch (err) {
    if (err instanceof IoError) {
      throw err;
    }
    throw new IoError(
      'open(filePath) requires the Node.js filesystem and is not available in this environment',
      { cause: err },
    );
  }
  try {
    const buffer = await readFile(filePath);
    return toUint8ArrayFromFsRead(buffer);
  } catch (err) {
    const detail = err instanceof Error ? err.message : String(err);
    throw new IoError(`Failed to read workbook from "${filePath}": ${detail}`, { cause: err });
  }
}

/**
 * Write bytes to a local path via Node `fs`.
 * Node `fs` is resolved only at call time and is not a static bundle dependency.
 *
 * @private
 */
export async function writeBytesToPath(
  filePath: string,
  bytes: Uint8Array,
  apiName: string,
  noun: string,
  unavailableHint?: string,
): Promise<void> {
  if (typeof filePath !== 'string' || filePath.trim().length === 0) {
    throw new InvalidArgumentError(`${apiName} requires a non-empty file path string`);
  }
  let writeFile: (path: string, data: Uint8Array) => Promise<void>;
  try {
    writeFile = nodeFsWriteFile(loadNodeFs());
  } catch (err) {
    if (err instanceof IoError && unavailableHint === undefined) {
      throw err;
    }
    throw new IoError(
      `${apiName} requires the Node.js filesystem and is not available in this environment` +
        (unavailableHint === undefined ? '' : `. ${unavailableHint}`),
      { cause: err },
    );
  }
  try {
    await writeFile(filePath, bytes);
  } catch (err) {
    const detail = err instanceof Error ? err.message : String(err);
    throw new IoError(`Failed to write ${noun} to "${filePath}": ${detail}`, { cause: err });
  }
}

/**
 * Write package bytes to a local path via Node `fs`.
 *
 * @private
 */
export async function writeWorkbookToPath(filePath: string, bytes: Uint8Array): Promise<void> {
  await writeBytesToPath(filePath, bytes, 'save(filePath)', 'workbook');
}
