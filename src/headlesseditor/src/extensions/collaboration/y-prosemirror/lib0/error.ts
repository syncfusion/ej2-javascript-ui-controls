/**
 * Errors thrown by the binding. Ported from lib0@0.2.119 error.js.
 * MIT License, Copyright (c) 2019 Kevin Jahns. See ../upstream/LICENSE.lib0.
 */

export function methodUnimplemented(): Error {
    return new Error('Method unimplemented');
}

export function unexpectedCase(): Error {
    return new Error('Unexpected case');
}
