/**
 * The run-log audit rules: the `$ <command>` exec line and the `> GET <url>`
 * request line every run's log sink receives ahead of its settled outcome.
 * Every command site (the service runners, the deploy and stop steps, the
 * acquire step's echo, the Get steps' extra-command emit) and every health
 * poll formats through these two builders, so the markers have one home.
 * The module is a leaf: it imports nothing and holds no state, which is what
 * lets the deploy steps consume the markers without a back-edge into the
 * adapter base (the value cycle TASK-007 finding 17 recorded, broken here by
 * TASK-017).
 * @module dsh-plugin-local-infer/core/run-log
 */

/**
 * COMMAND_LOG_PREFIX leads the exec audit rule's command line in every run
 * log: `$ ` then the command, newline-terminated. Every exec site (the service
 * runners, the adapters' auditRun, the acquire step's echo, the Get steps'
 * extra-command emit) formats through commandLogLine, so the marker has one
 * home. The marker is also exported for the test stubs that replay a real
 * service or runner's writes.
 */
export const COMMAND_LOG_PREFIX = '$ '

/**
 * commandLogLine formats one exec audit rule line: the COMMAND_LOG_PREFIX, the
 * command, and the newline. The `$ <command>` line reaches the run's log sink
 * before the child spawns.
 */
export function commandLogLine(command: string): string {
  return `${COMMAND_LOG_PREFIX}${command}\n`
}

/**
 * URL_LOG_PREFIX leads the URL audit rule's request line in every run log:
 * `> GET ` then the URL. The health polls format through urlLogLine, so the
 * marker has one home (the exec rule's URL twin).
 */
export const URL_LOG_PREFIX = '> GET '

/**
 * urlLogLine formats one URL audit rule line: the URL_LOG_PREFIX, the URL, an
 * optional settled verdict word the poll appends after a space (`ready`,
 * `still downloading: ...`), and the newline. The bare line reaches the run's
 * log sink before the first request; the verdict line lands after the poll
 * returns.
 */
export function urlLogLine(url: string, verdict?: string): string {
  return `${URL_LOG_PREFIX}${url}${verdict === undefined ? '' : ` ${verdict}`}\n`
}
