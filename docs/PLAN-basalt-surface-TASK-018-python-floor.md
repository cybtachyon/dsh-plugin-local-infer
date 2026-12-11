# TASK-018 Raise the Basalt Python floor to the 0.7.x requirement

## Objective

The plugin's Basalt Python dependency plan and its probe still work to a 3.10 floor.
Upstream 0.7.0 raised the `basalt serve` floor to Python 3.12, so the card can green-light
a machine that will fail at start. Bring the floor, the probe, and the prose to 3.12.

## Evidence

- TASK-016 found this while settling the `d7c2f0c9` anchor in
  `packages/providers/src/engines/basalt/basaltPython.ts`. That file kept its older
  anchor precisely because the claim changed and the fix was out of its scope.
- Upstream: the 0.7.0 release notes raise the serve floor to Python 3.12+, and
  `docs/platforms.md` at the baseline states the current floor. Re-derive both line
  numbers by grep in `/tmp/basalt/repo`; the clone is shallow and `d7c2f0c9` is
  unreachable in it.
- The probe assertion lives in the Basalt Python dep test and pins the interpreter tuple
  the plan accepts. Find it by grep for the version tuple, not by line number.

## Work

1. Read the whole Basalt Python file and its plan first: what the probe runs, what the
   install block does with the version, and what the prose promises the user.
2. Move every 3.10 floor to 3.12, including the probe's accepted floor, the install
   guidance, and any comment that justifies the older number. Where the older number was
   justified by a machine constraint, re-read that claim before replacing it, and report
   if it still binds.
3. Re-cite the file to the new baseline once the claim matches it, which is the other half
   of what TASK-016 deliberately left undone.
4. Prove it with the probe: show the version each of 3.10, 3.11, and 3.12 resolves to in
   the plan, before and after. Scratch outside the repo, deleted afterwards.

## Out of scope

No other engine's dependency plan, no other Basalt file, no test edits. When the probe
assertion goes red on the new floor, report file, line, and the literal, and leave it for
TASK-012.

## Definition of done

- `grep -rn "3\\.10" packages/providers/src/engines/basalt/` returns nothing outside a
  sentence that explicitly names 3.10 as a rejected version.
- The probe transcript is in the Result section, and the file carries the new baseline
  citation.
- `pnpm build`, `pnpm typecheck`, `pnpm lint` pass; report the red set before and after.
