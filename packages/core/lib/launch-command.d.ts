import type { LaunchPlan } from './adapter.ts';
/**
 * The compose plan defaults the up and down lines fall back to when the plan
 * names no compose file or profile. They are shared with the compose engine's
 * renderLaunch (the Hyper-Qwen adapter stamps the same pair onto its plan), so
 * a plan built from a bare config and the lines rendered from it can never
 * disagree on the file or the default profile.
 */
export declare const COMPOSE_DEFAULT_FILE = "docker-compose.yml";
export declare const COMPOSE_DEFAULT_PROFILE = "single";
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
export declare function formatLaunchCommand(plan: LaunchPlan, autoRebuild?: boolean): string | undefined;
/**
 * formatComposeDownCommand renders the `docker compose down` line that stops a
 * compose plan: the same file and selection tokens the up line ran (the
 * plan's compose arguments, or the plan's profile over the engine default),
 * with no pull clause and no quoting. The base stop runs it through auditRun
 * for a compose plan, so the down step brings down exactly what the up step
 * started.
 */
export declare function formatComposeDownCommand(plan: LaunchPlan): string;
//# sourceMappingURL=launch-command.d.ts.map
