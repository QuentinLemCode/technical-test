/**
 * The API contract is defined once, in the backend. `export type` is erased at build time,
 * so no backend code ends up in the bundle, and both sides cannot drift apart.
 */
export type * from '../../backend/src/types'
