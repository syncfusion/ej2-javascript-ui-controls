/**
 * Collaborators of the shared document, read from the Yjs awareness the app passes in
 * `collaborationSettings.awareness`.
 *
 * Each connected client publishes a state object. The headless collaboration extension
 * writes the local identity to its `user` field (`{ name, color, ... }`), and remote
 * clients publish the same field, so a client with a `user` is a collaborator. The
 * awareness drops the state of a client that disconnects and emits `change`.
 */

import { CollaborationAwareness, AwarenessChange } from '@syncfusion/ej2-headless-editor';

/**
 * One active collaborator.
 *
 * @hidden
 */
export interface Collaborator {
    /** Stable key: the user `id` when the app sets one, else the awareness client id. */
    key: string;
    /** Display name, or an empty string when the user has none. */
    name: string;
    /** Ring and fallback avatar color, or an empty string. */
    color: string;
    /** Profile image URL, or an empty string. */
    avatarUrl: string;
    /** Whether this is the local user. */
    isLocal: boolean;
}

/**
 * Reads the collaborators from an awareness. The local user is first, then the remote
 * users by client id. A user that appears on several clients (for example two tabs) with the
 * same `id` is listed once.
 *
 * @param {CollaborationAwareness} awareness - Awareness to read.
 * @returns {Collaborator[]} Active collaborators.
 * @hidden
 */
export function readCollaborators(awareness: CollaborationAwareness): Collaborator[] {
    const local: Record<string, unknown> | null = awareness.getLocalState();
    const states: Map<number, Record<string, unknown>> = awareness.getStates();
    const clientIds: number[] = [];
    states.forEach((_state: Record<string, unknown>, clientId: number): void => {
        clientIds.push(clientId);
    });
    clientIds.sort((a: number, b: number): number => a - b);
    const found: Collaborator[] = [];
    const seen: Record<string, boolean> = {};
    for (let pass: number = 0; pass < 2; pass++) {
        for (let i: number = 0; i < clientIds.length; i++) {
            const state: Record<string, unknown> = states.get(clientIds[parseInt(i.toString(), 10)]);
            const isLocal: boolean = !!local && state === local;
            const user: Record<string, unknown> = state && state.user && typeof state.user === 'object' ?
                state.user as Record<string, unknown> : null;
            if (!user || isLocal !== (pass === 0)) {
                continue;
            }
            const key: string = typeof user.id === 'string' || typeof user.id === 'number' ?
                'id:' + user.id : 'client:' + clientIds[parseInt(i.toString(), 10)];
            if (seen[key as string]) {
                continue;
            }
            seen[key as string] = true;
            found.push({
                key: key,
                name: typeof user.name === 'string' ? user.name.trim() : '',
                color: typeof user.color === 'string' ? user.color : '',
                avatarUrl: typeof user.avatarUrl === 'string' ? user.avatarUrl : '',
                isLocal: isLocal
            });
        }
    }
    return found;
}

/**
 * Returns a string that changes only when something the UI shows changes.
 *
 * @param {Collaborator[]} collaborators - Collaborators.
 * @returns {string} Signature.
 */
function signatureOf(collaborators: Collaborator[]): string {
    return JSON.stringify(collaborators);
}

/**
 * Watches an awareness and reports the collaborators when the list the UI shows changes.
 * Awareness `change` also fires for cursor and selection moves; those do not change the
 * list, so they do not reach the callback.
 *
 * @hidden
 */
export class CollaboratorTracker {
    private awareness: CollaborationAwareness;
    private onChange: (collaborators: Collaborator[]) => void;
    private signature: string;
    private current: Collaborator[];
    private listener: (changes: AwarenessChange, origin: unknown) => void;

    constructor(awareness: CollaborationAwareness, onChange: (collaborators: Collaborator[]) => void) {
        this.awareness = awareness;
        this.onChange = onChange;
        this.current = readCollaborators(awareness);
        this.signature = signatureOf(this.current);
        this.listener = (): void => this.refresh();
        awareness.on('change', this.listener);
    }

    /**
     * The collaborators as of the last change.
     *
     * @returns {Collaborator[]} Collaborators.
     * @hidden
     */
    public getCollaborators(): Collaborator[] {
        return this.current;
    }

    /**
     * Reads the awareness again and calls back when the shown list changed.
     *
     * @returns {void}
     * @hidden
     */
    public refresh(): void {
        const next: Collaborator[] = readCollaborators(this.awareness);
        const signature: string = signatureOf(next);
        if (signature === this.signature) {
            return;
        }
        this.signature = signature;
        this.current = next;
        this.onChange(next);
    }

    /**
     * Removes the awareness listener.
     *
     * @returns {void}
     * @hidden
     */
    public destroy(): void {
        this.awareness.off('change', this.listener);
        this.onChange = null;
        this.awareness = null;
    }
}
