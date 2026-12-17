# Plan

Definitive implementation plan.

Update the current stage below when needed.

No change log.

## Assumptions

- Keep mise bootstrap and mise dotfiles.
- Keep TypeScript and Bun.
- Keep strict lint standards for agents.
- Use one profile per machine.
- Use pull requests with squash merges.
- Keep the repo minimal and intuitive.
- Do not add Ansible, Nix, or Chezmoi.
- Target fresh Ubuntu machines.
- Track future ideas in `documentation/ideas.md`.

## Current Step

Stage 2: Improve repo shape.

## Stage 1: Stabilize — Done

- CI runs on pull requests with profile validation.
- Command runner handles errors and interactive input.
- Jira setup is interactive.
- Server profiles no longer use the desktop SSH agent.
- Removed obsolete scripts and debsig assets.
- Added baseline tests, docs, Docker fixes, and PR template.

## Stage 2: Improve Repo Shape — Current

Change structure without changing behavior.

Target shape:

```text
mise/
├── config.toml
├── desktop.toml
└── config.<profile>.toml

dotfiles/
├── common/
├── desktop/
├── work/
├── personal/
├── work-desktop/
└── personal-desktop/

policies/
├── common/
├── work-desktop/
└── personal-desktop/

source/
├── scripts/
│   ├── tasks/
│   └── hooks/
├── modules/
└── tests/
    └── unit/
```

Tasks:

- Move `.mise/` to `mise/`.
- Replace `assets/` with `dotfiles/` and `policies/`.
- Move shared fonts, wallpapers, and Zed files into `desktop/`.
- Move shared work config and skills into `work/`.
- Move shared personal config into `personal/`.
- Keep profile folders for differences only.
- Do not create `server/` until shared server files exist.
- Split scripts into `tasks/` and `hooks/`.
- Move `source/unit/` to `source/tests/unit/`.
- Update tests, config paths, imports, tasks, README, and AGENTS.
- Update Docker build if paths change.

Validation:

- Format, lint, type check, and unit tests.
- All four profile checks.
- Desktop and server Docker builds.
- Desktop and server container doctor checks.

## Stage 3: Polish Scripts — Pending

- Add `source/modules/terminal.ts`.
- Turn tasks into small CLIs with help and usage.
- Keep hooks quiet and internal.
- Keep scripts thin over modules.
- Shrink `doctor` around live checks mise cannot do.
- Cache GNOME schema lookups.
- Avoid runtime npm dependencies.

## Stage 4: Build Test Confidence — Pending

- Expand unit tests for modules and scripts.
- Add a Docker integration test for the server profile.
- Add a local end-to-end Multipass script.
- Keep heavy checks manual or on demand.
- Keep container limits explicit.

## Stage 5: Future Features — Pending

Track details in `documentation/ideas.md` until started:

- Neovim migration.
- Codelia font experiment.
- Machine drift tracking.
- Shared lint config with the monorepo.
- Pin Bun to stable when `bun lint` ships there.
