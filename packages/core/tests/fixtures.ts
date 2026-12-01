// Shared fixture builders for the core suites. `pnpm typecheck:tests` reads
// this file through packages/core/tsconfig.tests.json; vitest never collects
// it.

import type { LaunchPlan } from '../src/index.ts'

/**
 * processPlan is the LaunchPlan the fixture adapters render: a process plan
 * on the shared stub port and health URL, stamped with the rendering
 * adapter's own id (the provider-adapter convention). Spread it and add the
 * members a case needs.
 */
export function processPlan(engineId: string): LaunchPlan {
  return { engineId, kind: 'process', port: 8080, healthUrl: 'http://127.0.0.1:8080/health' }
}

/**
 * neverSpawn is the LifecycleHost `spawn` member for stub hosts whose suites
 * never spawn through: reaching it throws naming the mistake, instead of
 * handing back a fake handle a wrong path would silently use.
 */
export function neverSpawn(): never {
  throw new Error('the fixture host is never spawned through')
}
