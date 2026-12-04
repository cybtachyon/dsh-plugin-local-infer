# TASK-011 live-validation

Phase 4 - Validation. Depends on: TASK-010.

Ask the user to: restart DSH, run a full Auto-Rebuild of the current Basalt
engine powering this session, then send a continue message. Pause the goal,
end the turn, and await the continue message.

On continuation confirm:

- The rebuilt checkout SHA matches the TASK-001 ref.
- The engine start banner reports the new version and the video line
  (`video  on/off` with reason).
- The rendered `~/.cache/dsh/infer/config/basalt/basalt_config.json` matches
  the plugin's expected envelope.
- `/v1/models` lists the served alias; the health endpoint answers.

## Definition of Done

- Physical evidence (checkout SHA, config bytes, health response, pid start
  time) recorded under "Execution log" in PLAN-basalt-refresh.md.
