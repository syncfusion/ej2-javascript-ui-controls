/**
 * Author resolver.
 *
 * The Headless Editor stores only the author id of a change. The resolver turns
 * the id into a name, an avatar and a colour from three sources:
 *
 * | Value  | 1st        | 2nd                      | 3rd                      | Fallback            |
 * |--------|------------|--------------------------|--------------------------|---------------------|
 * | Name   | Local user | Mention data source      | Collaboration presence   | The id              |
 * | Avatar | Local user | Collaboration presence   | Mention data source      | Initials (no image) |
 * | Colour | Local user | Collaboration presence   | Mention data source      | Colour from the id  |
 *
 * The local user is `trackChangesSettings.user`, else `collaborationSettings.cursor.user`.
 * The mention data source is read even when the mention extension is not loaded.
 */

import { isNullOrUndefined } from '@syncfusion/ej2-base';
import { CollaborationAwareness } from '@syncfusion/ej2-headless-editor';
import { RichTextEditorUI } from '../../../richtexteditor-ui/richtexteditor-ui';
import { TrackChangesUser, TrackedChangeAuthor } from '../interface';

/** One user found in a source. */
interface UserRecord {
    name?: string;
    color?: string;
    avatarUrl?: string;
}

/** Colours used for authors without a configured colour. Each has at least 3:1 contrast on white. */
const AUTHOR_COLORS: readonly string[] = [
    '#2563eb', '#16a34a', '#c026d3', '#ea580c', '#0891b2', '#7c3aed',
    '#db2777', '#4d7c0f', '#b45309', '#0f766e', '#9333ea', '#dc2626'
];

/**
 * Returns a stable colour for an id: the same id always gets the same colour.
 *
 * @param {string} id - Author id.
 * @returns {string} Hex colour.
 * @hidden
 */
export function colorFromId(id: string): string {
    let hash: number = 0;
    const text: string = String(id);
    for (let i: number = 0; i < text.length; i++) {
        hash = ((hash << 5) - hash + text.charCodeAt(i)) | 0;
    }
    return AUTHOR_COLORS[Math.abs(hash) % AUTHOR_COLORS.length];
}

/**
 * Returns the local user: `trackChangesSettings.user`, else `collaborationSettings.cursor.user`.
 * A user without an id is ignored.
 *
 * @param {RichTextEditorUI} editor - Editor.
 * @returns {TrackChangesUser | null} Local user, or `null`.
 * @hidden
 */
export function resolveLocalUser(editor: RichTextEditorUI): TrackChangesUser | null {
    const settings: { user?: TrackChangesUser } = editor.trackChangesSettings || {};
    if (settings.user && !isNullOrUndefined(settings.user.id) && settings.user.id !== '') {
        return settings.user;
    }
    type CursorSettings = { cursor?: { user?: TrackChangesUser } };
    const collab: CursorSettings = (editor.collaborationSettings || {}) as CursorSettings;
    const cursorUser: TrackChangesUser | undefined = collab.cursor ? collab.cursor.user : undefined;
    if (cursorUser && !isNullOrUndefined(cursorUser.id) && cursorUser.id !== '') {
        return { id: String(cursorUser.id), name: cursorUser.name, color: cursorUser.color, avatarUrl: cursorUser.avatarUrl };
    }
    return null;
}

/**
 * Turns author ids into display data. Lookups are cached until `invalidate()`.
 *
 * @hidden
 */
export class AuthorResolver {
    private editor: RichTextEditorUI;
    private cache: { [id: string]: TrackedChangeAuthor } = {};
    private presence: { [id: string]: UserRecord } | null = null;
    private directory: { [id: string]: UserRecord } | null = null;

    /**
     * @param {RichTextEditorUI} editor - Editor that owns the settings.
     */
    constructor(editor: RichTextEditorUI) {
        this.editor = editor;
    }

    /**
     * Clears the cached lookups. Call it after the settings, the mention data source or the presence changed.
     *
     * @returns {void}
     */
    public invalidate(): void {
        this.cache = {};
        this.presence = null;
        this.directory = null;
    }

    /**
     * Returns the display data of an author id.
     *
     * @param {string} id - Author id stored in the document.
     * @returns {TrackedChangeAuthor} Display data.
     */
    public resolve(id: string): TrackedChangeAuthor {
        const key: string = isNullOrUndefined(id) ? '' : String(id);
        if (Object.prototype.hasOwnProperty.call(this.cache, key)) {
            return this.cache[key as string];
        }
        const local: TrackChangesUser | null = resolveLocalUser(this.editor);
        const own: UserRecord = local && local.id === key ? local : {};
        const listed: UserRecord = this.getDirectory()[key as string] || {};
        const online: UserRecord = this.getPresence()[key as string] || {};
        const author: TrackedChangeAuthor = {
            id: key,
            name: first(own.name, listed.name, online.name) || key,
            color: first(own.color, online.color, listed.color) || colorFromId(key),
            avatarUrl: first(own.avatarUrl, online.avatarUrl, listed.avatarUrl) || undefined
        };
        if (this.isUnavailable(key)) {
            author.unavailable = true;
        }
        this.cache[key as string] = author;
        return author;
    }

    private isUnavailable(id: string): boolean {
        const mention: { unavailableIds?: string[] } = this.editor.mentionSettings || {};
        const ids: string[] = Array.isArray(mention.unavailableIds) ? mention.unavailableIds : [];
        return ids.indexOf(id) !== -1;
    }

    /* Users of `mentionSettings.dataSource`, keyed by `fields.value`. */
    private getDirectory(): { [id: string]: UserRecord } {
        if (this.directory) {
            return this.directory;
        }
        const result: { [id: string]: UserRecord } = {};
        const mention: { dataSource?: { [key: string]: Object }[]; fields?: { [key: string]: string } } =
            (this.editor.mentionSettings || {}) as { dataSource?: { [key: string]: Object }[]; fields?: { [key: string]: string } };
        const fields: { [key: string]: string } = mention.fields || {};
        const valueKey: string = fields['value'] || 'value';
        const textKey: string = fields['text'] || 'text';
        const avatarKey: string = fields['avatarUrl'] || 'avatarUrl';
        const colorKey: string = fields['color'] || 'color';
        const items: { [key: string]: Object }[] = Array.isArray(mention.dataSource) ? mention.dataSource : [];
        for (let i: number = 0; i < items.length; i++) {
            const item: { [key: string]: Object } = items[i as number];
            if (!item || isNullOrUndefined(item[valueKey as string])) {
                continue;
            }
            const id: string = String(item[valueKey as string]);
            if (!result[id as string]) {
                result[id as string] = {
                    name: text(item[textKey as string]),
                    avatarUrl: text(item[avatarKey as string]),
                    color: text(item[colorKey as string])
                };
            }
        }
        this.directory = result;
        return result;
    }

    /* Users published through the collaboration awareness, keyed by user id. */
    private getPresence(): { [id: string]: UserRecord } {
        if (this.presence) {
            return this.presence;
        }
        const result: { [id: string]: UserRecord } = {};
        type PresenceSettings = { awareness?: CollaborationAwareness };
        const settings: PresenceSettings = (this.editor.collaborationSettings || {}) as PresenceSettings;
        const awareness: CollaborationAwareness | undefined = settings.awareness;
        if (awareness && typeof awareness.getStates === 'function') {
            try {
                awareness.getStates().forEach((state: Record<string, unknown>): void => {
                    const user: { id?: unknown; name?: unknown; color?: unknown; avatarUrl?: unknown } =
                        state && typeof state['user'] === 'object' ? state['user'] as { id?: unknown } : null;
                    if (!user || isNullOrUndefined(user.id) || user.id === '') {
                        return;
                    }
                    const id: string = String(user.id);
                    if (!result[id as string]) {
                        result[id as string] = { name: text(user.name), color: text(user.color), avatarUrl: text(user.avatarUrl) };
                    }
                });
            } catch (e) {
                // A presence source that cannot be read leaves the other sources in place.
            }
        }
        this.presence = result;
        return result;
    }
}

/**
 * Returns the first non-empty string.
 *
 * @param {...string} values - Candidates.
 * @returns {string} First non-empty value, or `''`.
 */
function first(...values: (string | undefined)[]): string {
    for (let i: number = 0; i < values.length; i++) {
        const value: string | undefined = values[i as number];
        if (typeof value === 'string' && value.length > 0) {
            return value;
        }
    }
    return '';
}

/**
 * Converts a value to a string, or `undefined` when it is empty.
 *
 * @param {unknown} value - Value.
 * @returns {string | undefined} Text.
 */
function text(value: unknown): string | undefined {
    return isNullOrUndefined(value) || value === '' ? undefined : String(value);
}
