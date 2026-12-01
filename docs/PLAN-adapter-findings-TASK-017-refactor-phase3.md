# TASK-017: Refactor pass over Phase 3

Review the files touched by the previous 9 commits and identify the following code risks:
 - **Multiple Sources of Truth**: Same calculations done in multiple places.
 - **Duplicate Code**: Nearly-identical code in multiple methods.
 - **Bloaters**: Too many things done in a single method or class.
 - **Data Clumps**: Single variables that travel in a group for multiple methods.
 - **Shotgun Edits**: Commits with singular changes that touch multiple files.
 - **Feature Envy**: Method where over 50% of the code manipulates a different class.
 - **Magic Numbers**: Literals without context in method bodies.
 - **Overengineering**: Methods with single lines of code or slim classes.
Then address and resolve each risk.

## Scope

The commits behind TASK-008 through TASK-016: the eight new
`packages/*/tsconfig.tests.json`, the root `package.json` scripts, `.gitignore`,
`AGENTS.md`, `.github/workflows/ci.yml`, the fixtures in all eight
`packages/*/tests`, and `packages/core/src/{adapter,models,spec-render}.ts`.

"The previous 9 commits" means these nine task commits, in order: `1800364`
(TASK-008), `1ed3712` (009), `b8f2871` (010), `d4f27e2` (011), `667168a` (012),
`ef7b503` (013), `2e3951b` (014), `34f233e` (015), `6415a80` (016). The
`docs(plan)` and `docs(agents)` commits interleaved between them are bookkeeping;
read them only for the Shotgun Edits check.

## Extra findings in scope here

- Follow-up 8: fold the four latent client-spec idioms (`selectOf`'s
  `children(row).find(...) as El`, `tagTone`'s `children(chip)[0]!`,
  `cancelButton!.props.onClick`, `renderRow`'s `?.` on `.find()`) into the
  `nth` / guard idiom that TASK-013 established.
- Follow-up 9: correct the `AGENTS.md` Architecture brace list to the eight
  packages while reading that file for the Shotgun Edits check.
- TASK-016 errata to weigh, not to re-litigate: its site table's line numbers are
  pre-`6415a80` (adapter 934 measured 971, NInfer 325/332 measured 338/345) and
  the `spec-render.ts` rows describe the wrong arms (120/123 are the
  `customArgEnv` guards, 148 is `envFromSpecs`'s value-undefined skip). No code
  change follows from this; confirm the closed sites stay closed.

## Risks this pass must weigh

- **Duplicate Code**: TASK-009 to TASK-014 repeat the same fixture corrections
  (a `LaunchPlan` literal with `engineId`, a widened `LifecycleHost` stub, a
  `HardwareProfile` builder). Lift a shared fixture builder where three or more
  copies appear inside one package, keeping each spec's intent readable.
- **Shotgun Edits**: `package.json`, `AGENTS.md`, and `ci.yml` name the same
  commands; read all three together and fix any drift.
- **Multiple Sources of Truth**: any per-engine extension list a type fix
  reintroduced next to the TASK-004 declarations.
- **Overengineering**: a fixture helper used by one call site stays inline.

## Definition of Done

- Each of the eight risk headings gets a one-line verdict (resolved, or not
  present with the reason) in the commit message body.
- `pnpm build`, `pnpm typecheck:tests`, `pnpm test`, `pnpm test:coverage`, and
  `pnpm lint` all green, and the test count is unchanged.
