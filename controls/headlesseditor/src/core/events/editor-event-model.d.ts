
/**
* EditorEvent<T> — base interface for all events flowing through the EventBus.
*
* - `type`    — unique string identifier for the event (e.g. `'contentChanged'`).
* - `payload` — strongly-typed data carried by the event.
*
* @public
*/

export interface EditorEventModel {
    /**
    * EditorEvent<T> — base interface for all events flowing through the EventBus.
    *
    * - `type`    — unique string identifier for the event (e.g. `'contentChanged'`).
    * - `payload` — strongly-typed data carried by the event.
    *
    * @public
    */
    type: string;
    payload: T;
}

