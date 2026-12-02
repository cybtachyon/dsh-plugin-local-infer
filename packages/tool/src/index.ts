/**
 * The model-facing tools for the local-inference capability:
 * `local_infer_estimate`, `local_infer_launch`, `local_infer_status`, and
 * `local_infer_register`, each registered with its own timeout budget (launch
 * is long, estimate is fast), plus the system-prompt section that tells the
 * agent when to reach for them.
 *
 * The plugin ships as a placeholder: it injects the seam and registers
 * nothing, so the bundle loads with zero tools. The four tool entries and
 * the prompt section described above are not implemented yet.
 * @module dsh-plugin-local-infer/tool
 */

import type { Context } from '@deepseek-ai/cordis'

export const name = 'local-infer-tool'
export const inject = ['localInfer']

/**
 * Mount the model-facing tools. The body registers nothing yet, so the
 * bundle loads with zero tools.
 */
export function apply(ctx: Context): void {
  // Tools register their local_infer_* entries and prompt section here.
  void ctx
}

const plugin = { name, inject, apply }
export default plugin
