import { SlashCommandItems } from '../../common/types';

/**
 * Defines the type of the slash command item.
 */
export type SlashCommandType = 'Inline' | 'Basic Block' | 'Media';

/**
 * Represents a predefined slash command item model.
 */
export interface ISlashCommandModel {
    text?: string;
    command: SlashCommandItems;
    subCommand: string;
    type: SlashCommandType;
    iconCss: string;
    description?: string;
}

/**
 * Represents an injectable slash command item model tied to a module.
 */
export interface IModuleSlashCommandModel extends ISlashCommandModel {
    module: string;
}
