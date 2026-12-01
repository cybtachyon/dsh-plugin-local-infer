import type { EnginePlatformConfig, LaunchPlan } from './adapter.ts';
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
export declare function stampComposeArgs(plan: LaunchPlan, platform?: EnginePlatformConfig): void;
/**
 * DOCKER_SERVE_PORT is the container-side port the docker plans publish onto
 * the host: every shipped engine's image serves its OpenAI surface on 8080
 * inside the container, and the plan's host port (with the loopback-only
 * publish dockerRunArgv spells) is where the card reaches it.
 */
export declare const DOCKER_SERVE_PORT = 8080;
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
export declare function dockerRunArgv(options: {
    image: string;
    port: number;
    head?: readonly string[];
    tail?: readonly string[];
    command?: readonly string[];
}): string[];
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
