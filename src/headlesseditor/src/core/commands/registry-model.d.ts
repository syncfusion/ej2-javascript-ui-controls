import { Command, UnknownCommandError, DuplicateCommandError } from './types';

/**
* CommandRegistration — a record stored for each registered command.
*/

export interface CommandRegistrationModel {
    /**
    * CommandRegistration — a record stored for each registered command.
    */
    command: Command<unknown>;
    source: 'builtin' | 'extension';
    extensionName?: string;
}

