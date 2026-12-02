/**
 * react-dispatcher: the shared hook-dispatcher test seam. React's hook
 * exports are thin delegates to the active dispatcher object, so the client
 * specs drive the real hook wrappers (useRef, useSyncExternalStore, and
 * friends) without a renderer by installing a stub dispatcher while they
 * call a hook or a render function.
 *
 * React 19 moved the holder: `H` on the
 * `__CLIENT_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE`
 * internals IS the active dispatcher (null between renders), where React 18
 * carried a `{ current }` box as
 * `__SECRET_INTERNALS_DO_NOT_USE_OR_YOU_WILL_BE_FIRED.ReactCurrentDispatcher`
 * (measured on react 19.3.1: a stub on `H` drives `React.useRef`).
 * @module dsh-plugin-local-infer/client/tests/react-dispatcher
 */

import * as react from 'react'

// reactInternals is the object whose `H` member the hook exports read the
// active dispatcher from, outside any component.
const reactInternals = (
  react as unknown as {
    __CLIENT_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE: {
      H: unknown
    }
  }
).__CLIENT_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE

/**
 * withDispatcher runs fn with the given dispatcher installed as the active
 * hook dispatcher (`H`), restoring the previous one (null between renders)
 * on the way out.
 */
export function withDispatcher<T>(dispatcher: unknown, fn: () => T): T {
  const previous = reactInternals.H
  reactInternals.H = dispatcher
  try {
    return fn()
  } finally {
    reactInternals.H = previous
  }
}
