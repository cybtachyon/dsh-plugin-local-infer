import { autoRebuildEnabled } from './deploy-steps.ts'
import type { EnginePlatformConfig, LaunchPlan } from './adapter.ts'

/**
 * The compose plan defaults the up and down lines fall back to when the plan
 * names no compose file or profile. They are shared with the compose engine's
 * renderLaunch (the Hyper-Qwen adapter stamps the same pair onto its plan), so
 * a plan built from a bare config and the lines rendered from it can never
 * disagree on the file or the default profile.
 */
export const COMPOSE_DEFAULT_FILE = 'docker-compose.yml'
export const COMPOSE_DEFAULT_PROFILE = 'single'

/**
 * composeInvocation returns the `docker compose -f <file> <selection>` tokens
 * the up and down lines share, and whether the selection came from the plan's
 * card arguments. The user's compose arguments (the card's docker-tag field)
 * override the default profile: the flags the up step runs before the required
 * `up -d`. An empty field reads as "use the default profile", so the lines fall
 * back to the engine's own default. One split and fallback feeds both lines, so
 * the down step always names the file and selection the up step used.
 */
function composeInvocation(plan: LaunchPlan): { tokens: string[]; cardArgs: boolean } {
  const cardArgs = plan.composeArgs?.split(/\s+/).filter((token) => token !== '') ?? []
  const selection =
    cardArgs.length > 0 ? cardArgs : ['--profile', plan.profile ?? COMPOSE_DEFAULT_PROFILE]
  return {
    tokens: ['docker', 'compose', '-f', plan.composeFile ?? COMPOSE_DEFAULT_FILE, ...selection],
    cardArgs: cardArgs.length > 0,
  }
}

/**
 * stampComposeArgs stamps the platform config's docker-tag field onto a
 * compose plan as its compose arguments: the card's docker-tag field spells
 * the flags the up step selects (the profile), and the stamp makes the up
 * line, the card's Logs note, and the launch record the stop step later
 * downs from carry one selection. A non-compose plan is untouched, and a
 * platform that declares no docker tag leaves the plan's own arguments in
 * place (the engine default, or what renderLaunch stamped). The rule exists
 * once here: the base compose deploy and the ui's pre-launch note both call
 * it.
 */
export function stampComposeArgs(plan: LaunchPlan, platform?: EnginePlatformConfig): void {
  if (plan.kind !== 'compose') return
  if (platform?.dockerTag !== undefined) {
    plan.composeArgs = platform.dockerTag
  }
}

/**
 * DOCKER_SERVE_PORT is the container-side port the docker plans publish onto
 * the host: every shipped engine's image serves its OpenAI surface on 8080
 * inside the container, and the plan's host port (with the loopback-only
 * publish dockerRunArgv spells) is where the card reaches it.
 */
export const DOCKER_SERVE_PORT = 8080

/**
 * dockerRunArgv renders the `docker run` argv skeleton the docker-capable
 * engines' renderLaunch bodies share: the run prefix, the loopback-only port
 * publish (`127.0.0.1:<host port>:<DOCKER_SERVE_PORT>`, never the wildcard
 * interface), and the image in front of the serve command. Engine-specific
 * tokens ride the ordered lists so each engine's exact flag order survives:
 * `head` sits between the prefix and the publish (detach or `--rm`, `--gpus
 * all`, `--name <container>`; the engines order these differently), `tail`
 * sits between the publish and the image (ulimits, shared-memory and stop
 * flags, `-v` mounts, `-e` env flags), and `command` follows the image. The
 * engine spells its mount and env pairs from its own plan data.
 */
export function dockerRunArgv(options: {
  image: string
  port: number
  head?: readonly string[]
  tail?: readonly string[]
  command?: readonly string[]
}): string[] {
  return [
    'docker',
    'run',
    ...(options.head ?? []),
    '-p',
    `127.0.0.1:${options.port}:${DOCKER_SERVE_PORT}`,
    ...(options.tail ?? []),
    options.image,
    ...(options.command ?? []),
  ]
}

/**
 * formatLaunchCommand renders a launch plan as the shell command string the
 * deploy step runs to start the engine: the quoted argv joined for a process
 * or docker plan, or the `docker compose up` line for a compose plan. The
 * card's Logs section shows the line above the engine's own output, so a
 * user can read and copy the exact binary and arguments a launch started
 * with. The compose deploy runs this same string, so the printed line and
 * the host command cannot drift. The optional autoRebuild is the card's Auto
 * Rebuild checkbox as the deploy reads it: absent or true renders the
 * default `--pull always` (the up step re-pulls the image), false renders
 * `--pull missing` (the up step starts the already-present image), the same
 * skip rule the pull-guarded docker deploy follows. The card-arguments
 * branch carries its own flags and takes no pull clause. Returns undefined
 * when the plan names no command (a non-compose plan with no argv).
 */
export function formatLaunchCommand(
  plan: LaunchPlan,
  autoRebuild?: boolean,
): string | undefined {
  if (plan.kind === 'compose') {
    const invocation = composeInvocation(plan)
    // Auto Rebuild off keeps the image acquisition out of the up step:
    // compose starts the already-present image with the plan's parameters.
    const up = invocation.cardArgs
      ? ['up', '-d']
      : ['up', '--pull', autoRebuildEnabled(autoRebuild) ? 'always' : 'missing', '-d']
    return [...invocation.tokens, ...up].map(quoteArg).join(' ')
  }
  const argv = plan.argv
  if (argv === undefined || argv.length === 0) return undefined
  return argv.map(quoteArg).join(' ')
}

/**
 * formatComposeDownCommand renders the `docker compose down` line that stops a
 * compose plan: the same file and selection tokens the up line ran (the
 * plan's compose arguments, or the plan's profile over the engine default),
 * with no pull clause and no quoting. The base stop runs it through auditRun
 * for a compose plan, so the down step brings down exactly what the up step
 * started.
 */
export function formatComposeDownCommand(plan: LaunchPlan): string {
  return `${composeInvocation(plan).tokens.join(' ')} down`
}

/**
 * quoteArg renders one argv token for display: a token made only of shell-
 * safe characters rides bare, anything else lands in single quotes with
 * embedded quotes escaped, so the printed line pastes back into a shell
 * unchanged.
 */
function quoteArg(token: string): string {
  if (token !== '' && /^[A-Za-z0-9@%+=:,./_-]+$/.test(token)) return token
  return `'${token.replaceAll("'", "'\\''")}'`
}
