# Restructure Plan

Hursh's plan for `hw_testsuite`, copied from Notion. It includes the linked page, "Example: Fixing Calibration."

You can't read Notion. If the plan changes, Hursh pastes the new text, and this file gets updated.

## Goals

- Keep critical code reliable, safe, and tested.
- Let experiments move fast on top of it.
- Keep everyone on `main`, not long-lived branches.
- Make the repository approachable.
- Improve testing infrastructure and coverage.

## Areas

**`experimental/`:** new ideas, prototypes, one-off tests.
- Merges after checks pass. No review.
- Can import stable code and existing files.
- No guarantees. May change or break anytime.

**`stable/`:** code, tests, and files people rely on.
- Merges after review and checks.
- Imports only stable code.
- Won't break supported workflows.
- Documented in `docs/`, organized by workflow.

**Existing files:** today's code, like `src/` and `scripts/`.
- Merges after checks pass.
- Can import anything.
- Shrinks over time. Each file is deleted, or moved into an area.

Only changes to `stable/`, `pyproject.toml`, and `uv.lock` need review.

Most work starts in `experimental/`. It moves to `stable/` once it proves useful and gains tests.

## Existing Code

- When code moves to stable, Hursh updates what used it, then removes the old version.
- Hursh may edit files or move them into `experimental/`. He tells affected people first.
- Documentation is removed along with its code. General learning material stays.
- A note on the documentation home page explains the change.

## Planned Layout

```
hw_testsuite/
├── .github/       Continuous integration checks
├── docs/          Learning material and repository specifics
├── experimental/  Anything unreviewed
├── stable/        Reviewed files people rely on
├── AGENTS.md      Guidance for coding agents
└── README.md      Overview and links into docs/
```

## Reminders for Users

- **`AGENTS.md`:** agents put new scripts in `experimental/`. "Stabilize" means add tests and run stable's checks.
- **Pull request checks:** flag `stable/` edits, dependency changes, and stable code importing non-stable code. Each tells the user what to do next.

## Workflows

Stable will support five workflows:

- **Device setup:** verify firmware version, flash motor profile settings.
- **Calibration:** measure and set sensor offsets.
- **Motor characterization:** measure speed, torque, temperature, efficiency.
- **Analysis:** derive results from recordings, never overwriting them.
- **Experiment tracking:** link each test to its settings, equipment, results.

Each runs on its own. A simple runner chains them for a standard motor test. Experiments can combine them in new ways.

## Testing

| Level | Runs on | Proves |
| --- | --- | --- |
| Unit | Any machine, continuous integration | Logic works |
| Integration | Roadkill bench | Drives electronics |
| End-to-end | Dyno | Physical results correct |

- **Roadkill:** benchtop setup, electrically like a robot. Has motor drivers, no motors.
- **Dyno:** equipment that loads a motor and measures performance.
- **Golden motor:** a reference motor for end-to-end dyno runs.

Each team has its own dynos and roadkills.

## Steps

1. **Set up areas:** `stable/`, `experimental/`, and continuous integration checks.
2. **Map usage:** what the code does, what uses it, who runs it.
3. **Review:** keep, refactor, replace, or remove it.
4. **Stabilize:** move it to `stable/`, with its own tests and documentation.

Steps 2 to 4 repeat for each part of the existing code.

## Scope

From Nick's cleanup proposal:

- **Will do:** smaller codebase, reliable dyno, automated drive setup, one entry point.
- **Postponed:** standard tools replacing custom code, new data formats, Capture DSB.

## Promises to Users

- Nothing changes until the new folders are announced.
- Existing code keeps working. Users hear before anything they use changes.
- Hursh updates their code, and tags them on the pull request.
- Changes that affect them are announced.

## Example: Fixing Calibration

One problem, from report to removal. `hw calibrate` is a made-up name.

1. **Report:** `hw test calibrate` fails on a brand-new motor. The operator files a Dynamometer ticket.
2. **Build in stable:** Hursh first checks who runs the script and what depends on it. The old script stays untouched.

   ```
   stable/calibration/            New calibration code
   stable/tests/calibration/      Its tests
   docs/workflows/calibration.md  How to run it
   tools/cli.py                   Adds the new command
   ```

   Logic never touches hardware, so tests run on any laptop. Drive code is tested by hand on a dyno.
3. **Pull request:** links the ticket and records the hand test. Checks: existing tests, stable tests, import check, Ruff. Stable tests cover at least 80% of stable code. One approval required.
4. **Both run together:** `hw test calibrate` is old, `hw calibrate` is new. A Slack post tags people who calibrate.
5. **Users move:** the operator tries it, and confirms on the ticket.
6. **Removal:** once the new version does everything, one pull request points the old command at it, deletes the old script, and updates documentation. A Slack post announces it.
