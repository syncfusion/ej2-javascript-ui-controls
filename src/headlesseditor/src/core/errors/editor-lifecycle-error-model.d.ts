
/**
* EditorLifecycleError — typed error for invalid Editor lifecycle transitions.
*
* Canonical messages:
*   "Editor not initialized"   — mount() called before create()
*   "Editor already mounted"   — mount() called on an already-mounted editor
*   "Editor has been destroyed" — any operation after destroy()
*/

export interface EditorLifecycleErrorModel {
    /**
    * EditorLifecycleError — typed error for invalid Editor lifecycle transitions.
    *
    * Canonical messages:
    *   "Editor not initialized"   — mount() called before create()
    *   "Editor already mounted"   — mount() called on an already-mounted editor
    *   "Editor has been destroyed" — any operation after destroy()
    */
    name: string = 'EditorLifecycleError';
}

