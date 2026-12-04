# TASK-001 update-clone

Phase 1 - Clone update. Depends on: nothing.

Fast-forward `/home/derek/.cache/dsh/infer/basalt` to the ref chosen in Q1
(`git pull --ff-only`; the tree is clean at `f19f69e6`). Confirm a clean
tree afterwards. Record old SHA, new SHA, and the newest release tag in
PLAN-basalt-refresh.md under "Clone state".

**Decision (Q1):** fast-forward to `origin/main` HEAD.

## Definition of Done

- `git -C /home/derek/.cache/dsh/infer/basalt status --short` is empty.
- `git log -1` names the chosen ref.
- Clone state note recorded in PLAN-basalt-refresh.md.
