// Shared fixture builders for the service suites. `pnpm typecheck:tests`
// reads this file through packages/service/tsconfig.tests.json; vitest never
// collects it.

import type { LaunchPlan } from 'dsh-plugin-local-infer/core'

/**
 * processPlan is the LaunchPlan the fixture adapters render: a process plan
 * on the shared stub port and health URL, stamped with the rendering
 * adapter's own id (the provider-adapter convention).
 */
export function processPlan(engineId: string): LaunchPlan {
  return { engineId, kind: 'process', port: 8080, healthUrl: 'http://127.0.0.1:8080/health' }
}
