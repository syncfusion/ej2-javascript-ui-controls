
/**
* EditorTransaction — an opaque handle representing a pending state change.
*
* Constructed by internal PM helpers in `src/pm/`. Passed to
* `CommandContext.dispatch(transaction)` to commit the change.
* The `brand` property is a compile-time discriminant only.
*/

export interface EditorTransactionModel {
    /** Nominal brand — prevents accidental structural compatibility. */
    brand: 'EditorTransaction';
}

