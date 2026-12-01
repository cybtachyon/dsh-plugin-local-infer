# TASK-006: Carry the launched composeArgs on the stored launch record

Finding B4. The rule "a compose plan's `composeArgs` comes from
`platform.dockerTag`" is spelled twice: `packages/core/src/adapter.ts`
`deployComposePlan` (the up command) and `packages/ui/src/ops/engine.ts`
`applyComposeArgs` (called by `launchEngine`, before the Logs command note, and
by `stopEngine`, because `localInfer.stop(plan, onLog)` carries no platform).

## Decision (Question 3)

Carry `composeArgs` on the stored launch record. The stop then names the
profile the up command really used, which also fixes a live defect: editing the
card's docker tag while the engine runs currently makes `docker compose down`
select a stack that was never started.

## Constraint found while planning

A compose launch persists no launch record today: `persistLaunchRecord` in
`packages/ui/src/ops/engine.ts` returns when `result.pid === undefined`, and a
compose up starts no tracked child (`deployComposePlan` runs through `auditRun`).
So the record has to become persistable without a pid, and every `record.pid`
reader has to treat a pid-less record as "nothing to watch, nothing to adopt".
Reader inventory: `packages/core/src/launch-record.ts:69-70` (`reLinkRecord`),
`packages/service/src/index.ts:1055-1070` (the adopted-process watcher),
`packages/ui/src/ops/engine.ts:636` (the engine-death pid match) and `:729-730`
(the stop's pid stamp), plus `relinkStoredProviders`.

## Change

1. `packages/core/src/launch-record.ts`: `ProviderLaunchRecord.composeArgs?:
   string`, copied from the plan by `launchRecordFromPlan`; `pid` becomes
   optional and documented as absent for a deploy that started no tracked
   process.
2. `reLinkRecord`: a record without a pid answers 'foreign' (nothing to adopt,
   nothing to clear), never 'dead' or 'adopted'; document why.
3. `packages/service/src/index.ts`: the adopted-process watcher skips a
   pid-less record (no process to poll); document that a compose stack's
   liveness stays priced by the health probe.
4. `packages/ui/src/ops/engine.ts`:
   - `persistLaunchRecord` persists a compose launch (no pid, argv from the
     plan, `composeArgs` from the stamped plan).
   - `stopEngine` stamps `plan.composeArgs` from `target.launch?.composeArgs`
     when present and stops calling `applyComposeArgs`; the fallback (a record
     that predates this change, or no record) keeps today's platform lookup so
     an old stored config still downs its stack.
   - `handleEngineDeath`'s pid match and the stop's pid stamp guard the absent
     pid.
5. The launch-note path keeps one stamp call: extract the stamp rule into an
   exported core function next to `composeInvocation` in
   `packages/core/src/launch-command.ts` and have both `deployComposePlan` and
   the ui's pre-launch call it, so the rule itself exists once.

## Tests

- `packages/core/tests/launch-record.spec.ts`: the record carries `composeArgs`
  and persists with no pid; `reLinkRecord` on a pid-less record returns
  'foreign'.
- A ui ops spec: a compose launch persists the record; a stop after the platform
  docker tag changed downs the launched profile, not the current one; a stored
  record without `composeArgs` falls back to the platform lookup.
- Existing compose pins stay green: the `adapter-parity.spec.ts` compose blocks
  and the `launch-command.spec.ts` up and down pins.

## Note from the TASK-001 review

`NInferAdapter.resolveChatTemplate` mutates the caller's `plan.argv` in place
(`argv[index + 1] = localPath`), so a chat-template rewrite reaches whatever
record the caller stores from the plan. Pre-existing and out of scope here; read
it before deciding how much plan state the record should copy.

## Fallback

If a behavior pin (Hyper-Qwen provider status, the re-link path, or
`scripts/e2e-relink.mjs`) cannot hold with an optional pid, stop, keep the
platform lookup at stop, and report the blocker as a finding instead of forcing
the record.

## Definition of Done

- `grep -rn "dockerTag" packages --include=*.ts` outside tests shows the
  platform-config type, the one stamp rule, and the registry lookups; the stamp
  body exists once.
- The new pins are green and `pnpm build`, `pnpm test`, `pnpm lint` pass.

## Posture accepted at review

A compose launch persists its record whatever the health verdict says, so a
failed `compose up` also leaves one. Reviewed and kept: the record's only
consumers are `stopEngine` (a `compose down` over a never-started stack is a
no-op) and `reLinkProviders` (a pid-less record answers 'foreign', so relink
never clears or adopts it). Provider status comes from
`localInfer.providerStatuses`, which the detector prices from ports and launch
signatures rather than from records, so a lingering record changes no readout;
and a pid-less engine was never adopted before this change either, because a
compose launch persisted nothing. The persist is not gated on deploy success
because `LaunchResult` does not distinguish a deploy failure from a health
timeout, and the detail string is not a contract to parse. Cost: a record for a
failed compose launch sits in stored config until the next stop clears it.

Scope of the posture, widened at the TASK-007 review: the persist is not gated
on the Get steps either, so a launch whose Get steps failed (compose up never
ran) stores a pid-less, `composeArgs`-less record. Consumers read it the same
way: `stopEngine` falls back to the platform stamp and `reLinkRecord` answers
'foreign'. The posture therefore covers a never-attempted up as well as a failed
one, and the cost above is one inert stored record.

## Question answer

- Question 3 (stamp shape): carry `composeArgs` on the stored launch record.
