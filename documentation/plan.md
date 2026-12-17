# Plan

Definitive implementation plan for `atelier`.

This file is the starting point for fresh agent sessions.

Update only the current stage marker when progress changes.

Do not turn this file into a change log.

## Purpose

`atelier` provisions Ubuntu desktops and servers.

It manages:

- Apt packages and repositories
- mise tools
- Dotfiles
- Brave and 1Password policies
- Authentication helpers
- Desktop configuration

Target OS: Ubuntu 26.04.

There is no application code.

## Current State

Stages 1 through 4 are complete and merged.

Stage 5 is current.

Repository layout today:

```text
mise/
  config.toml
  desktop.toml
  config.<profile>.toml

assets/
  dotfiles/
    common/
    desktop/
    work/
    personal/
    work-desktop/
    personal-desktop/
  policies/
    common/
    work-desktop/
    personal-desktop/

source/
  scripts/
    tasks/
    hooks/
  modules/
  tests/
    integration/
    unit/

documentation/
  usage.md
  development.md
  ideas.md
  plan.md

.github/
  workflows/continuous-integration.yml
  pull_request_template.md
```

## Requirements And Decisions

These decisions reflect prior discussion.

Change them only with a deliberate plan update.

### Provisioning

- Keep mise bootstrap and mise dotfiles.
- Do not add Ansible, Nix, or Chezmoi.
- Keep one profile per machine:
  - `work-desktop`
  - `work-server`
  - `personal-desktop`
  - `personal-server`
- Never combine profiles.
- Keep 1Password apt source cleanup. It is intentional.
- Never commit secrets.

### Language And Tooling

- Keep TypeScript and Bun in this repo.
- The user has a future separate monorepo for TypeScript + Bun, Python + uv, and Rust + Cargo.
- Do not bring Python or Rust into this repo without a new decision.
- Keep the strict lint configuration in `bunfig.toml`.
  - It exists for deterministic agent output.
  - It will be reused with the monorepo later.
  - Do not trim it just to reduce line count.
- Bun currently uses canary because `bun lint` is unavailable in stable 1.4.5.
- Pin Bun to stable when `bun lint` ships there.
- Do not install Bun development dependencies during bootstrap.
- `bun install` is for development and CI only.

### Repository UX

- Keep the repo simple and obvious without an agent.
- Use `modules`, not `lib`.
- Put scripts and tests under `source/`.
- Group dotfiles and policies under `assets/`.
- Use one clear home for each file.
- Keep documentation short and minimal.
- Track future ideas in `documentation/ideas.md`.
- No abbreviations in new file names or workflow names where practical.

### Scripts

- Scripts are split into user-facing tasks and internal hooks.
- Tasks should feel like small CLIs:
  - Clear purpose
  - `--help` and usage
  - Simple flags
  - Clean errors
  - Predictable exit codes
  - Small styled terminal output
- Hooks stay internal and quiet.
- Keep scripts thin over modules.
- Tests import the same modules.
- Avoid runtime npm dependencies. Scripts run during bootstrap.
- Presentation belongs in a small shared module, not mixed into logic.
- Avoid heavy TUI frameworks.

### Dotfile Grouping

Group by deployment scope, not by tool.

Layers:

- `common/`: all profiles
- `desktop/`: desktop profiles
- `work/`: work profiles
- `personal/`: personal profiles
- `<profile>/`: profile differences only

Rules:

- Create a folder only when multiple profiles genuinely share files.
- Create a tool group only for an independently swappable tool, such as Zed versus Neovim.
- Do not create `server/` until shared server files exist.
- Profile dotfile groups are compositions.

Expected compositions after Stage 2:

- `work-desktop`: `desktop`, `work`, `work-desktop`
- `work-server`: `work`
- `personal-desktop`: `desktop`, `personal`, `personal-desktop`
- `personal-server`: `personal`

Common dotfiles remain always active through `[dotfiles]`.

Current shared candidates:

- `desktop`: fonts, wallpapers, shared Zed keymap and agents file
- `work`: shared work mise config, Git config, Dynamometer skill
- `personal`: shared personal mise config, Git config

Verify files are identical before moving them.

### Testing

Use clear names:

- Unit tests: config checks and pure logic
- Integration tests: Docker provisioning and task checks
- End-to-end tests: fresh VM checks

Do not call them smoke tests.

Testing expectations:

- Fast tests run on every pull request.
- Integration tests run in Docker.
- End-to-end tests are manually triggered locally with Multipass.
- Hosted GitHub Actions usually lack reliable KVM, so avoid VM matrices there.
- Containers cannot test systemd, D-Bus, GNOME, interactive 1Password, or reboot.
- Desktop VM checks are selective.
- Use stub commands and temporary homes. Never use real secrets in tests.

### Delivery Workflow

- Work through pull requests.
- Keep PR descriptions structured:
  - What changed
  - Why
  - Validation
- Validation covers test changes and checks beyond CI.
- Do not repeat CI status in the PR description.
- Squash merge only.
- Squash title = PR title.
- Squash message = PR body.
- Remote branches auto-delete after merge.
- Clean up the local branch after merge and return to `main`.
- No direct commits to `main`.

## Current Scripts

### Tasks

- `source/scripts/setup-auth.ts`
  - User CLI.
  - Reads GitHub token from 1Password.
  - Signs in with `gh`.
  - Uses server-specific guidance when `MISE_ENV` ends with `-server`.
- `source/scripts/setup-jira.ts`
  - User CLI for work profiles.
  - Reads Jira token from 1Password.
  - Runs `jira init --force` interactively.
- `source/scripts/doctor.ts`
  - User CLI per profile.
  - Checks commands, tools, packages, symlinks, files, fonts, Docker, and desktop-only checks.
  - Intentionally will be shrunk in Stage 3.

### Hooks

- `source/scripts/gnome-settings.ts`
  - Desktop hook.
  - Skips without a D-Bus session.
  - Currently repeats schema lookups and will be improved.
- `source/scripts/zed-desktop-entry.ts`
  - Desktop hook.
  - Writes the Zed desktop entry.
  - Temporary until Neovim migration.

### Removed In Stage 1

- `teardown.ts`
- `post-bootstrap.ts`
- `one-password-debsig.ts`
- 1Password debsig policy assets

Do not reintroduce these without a new decision.

### Modules

- `args.ts`
- `command.ts`: supports captured and interactive commands; drains streams; catches failures
- `files.ts`
- `log.ts`
- `op.ts`: rejects empty secrets
- `session.ts`

## Stage 1: Stabilize — Done

Delivered:

- Pull-request CI with profile validation
- Expanded unit tests
- Fixed command runner
- Interactive Jira setup
- Server auth cleanup
- Removed obsolete scripts and debsig assets
- Docker context and Git init fixes
- Documentation prerequisites and updates
- Structured PR template

## Stage 2: Improve Repo Shape — Done

Goal: change structure without changing behavior.

Target shape:

```text
mise/
  config.toml
  desktop.toml
  config.<profile>.toml

assets/
  dotfiles/
    common/
    desktop/
    work/
    personal/
    work-desktop/
    personal-desktop/
  policies/
    common/
    work-desktop/
    personal-desktop/

source/
  scripts/
    tasks/
    hooks/
  modules/
  tests/
    unit/
```

Tasks:

- Move `.mise/` to `mise/`.
- Group dotfiles and policies under `assets/`.
- Move shared desktop assets into `assets/dotfiles/desktop/`.
- Move shared work assets into `assets/dotfiles/work/`.
- Move shared personal assets into `assets/dotfiles/personal/`.
- Keep profile folders for differences only.
- Remove duplicate fonts and wallpapers.
- Keep policies split by shared versus desktop profile.
- Split user scripts into `source/scripts/tasks/`.
- Split hook scripts into `source/scripts/hooks/`.
- Move `source/unit/` to `source/tests/unit/`.
- Update tests, imports, config paths, group roots, tasks, README, and AGENTS.
- Keep behavior unchanged.

Do not create `server/` yet.

Validation:

- Format check
- Lint check
- Type check
- Unit tests
- All four profile config, task, and plan checks
- Desktop Docker build
- Server Docker build
- Desktop and server container doctor checks

## Stage 3: Polish Scripts — Done

- Add `source/modules/terminal.ts`.
- Keep presentation minimal and dependency-free.
- Add help and usage to user tasks.
- Add descriptions to mise tasks.
- Keep hooks quiet and internal.
- Keep scripts as thin entry points.
- Shrink `doctor` around checks mise cannot provide.
- Use mise bootstrap and dot status for declared state.
- Cache GNOME schema lookups.
- Keep tests focused on module logic.

## Stage 4: Build Test Confidence — Done

- Expand unit tests for modules and scripts.
- Add Docker integration test for the server profile.
- Cover bootstrap, doctor, and idempotent rerun.
- Add local Multipass server end-to-end script.
- Keep desktop VM checks selective.
- Keep heavier checks manual or on demand.

## Stage 5: Future Features — Current

Track details in `documentation/ideas.md` until work starts:

- Neovim migration
  - Do not add Neovim config now.
  - Add later as `assets/dotfiles/.../.config/nvim`.
  - Install Neovim through mise with a pinned version.
  - Run plugin sync as a task, not bootstrap.
  - Remove Zed hook and config after parity.
- Codelia font experiment
  - Keep Comic Code for code.
  - Test Codelia for prose in Zed agent and markdown preview.
  - Both fonts are paid retail fonts; verify license coverage and repo privacy.
  - Neovim TUI inherits terminal font; GUI Neovim uses one family.
  - Deduplicate fonts before adding more.
- Machine drift tracking
  - Optional read-only task.
  - Use mise status and dot status.
  - Optionally save a local baseline of manual apt packages, snaps, flatpaks, and mise tools.
  - Track names, not versions.
  - Never refresh baseline automatically.
- Shared lint configuration with the monorepo.
- Provision `gcloud` for work desktop SSH hosts.

## Fresh Agent Checklist

1. Read `AGENTS.md`.
2. Read this plan and `documentation/ideas.md`.
3. Check the current stage marker.
4. Stay within the current stage.
5. Use a branch and pull request.
6. Keep the PR description structured.
7. Run required validation.
8. Clean up merged branches locally.
