// Shared fixture type and helper for the suites that call `host.runStream`
// directly. `pnpm typecheck:tests` reads this file through
// packages/providers/tsconfig.tests.json; vitest never collects it.

import type { LifecycleHost } from '../../core/lib/index.js'

/**
 * StreamingHost is a LifecycleHost whose streaming surface is proven. The
 * interface marks `runStream` optional (a host that cannot stream omits it,
 * see the streamlessHost fixture in adapters.spec.ts), so every direct call
 * on the plain type has to narrow first.
 */
export type StreamingHost = LifecycleHost & {
  runStream: NonNullable<LifecycleHost['runStream']>
}

/**
 * streamingHost proves a host can stream: it returns the host with its
 * `runStream` member required, or throws when the member is genuinely
 * absent. The result is a shallow spread: the host methods close over their
 * state (the node host and the spec stubs bind no `this`), so the copied
 * members keep working.
 */
export function streamingHost(host: LifecycleHost): StreamingHost {
  const runStream = host.runStream
  if (runStream === undefined) throw new Error('the host cannot stream')
  return { ...host, runStream }
}
