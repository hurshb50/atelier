# AGENTS.md

Instructions and context for agents working in this repo.

## Purpose

`atelier` provisions work and personal Ubuntu machines, both desktop and server.

It installs packages, tools, dotfiles, policies, and authentication helpers.

There is no production application code. Development tests live in `source/`. CI runs on push to main for `source/` and `assets/` changes.

## Architecture

Two config layers:

- Project config: `.mise/config.toml`, shared desktop module, and profile env files.
- Global config: deployed to `~/.config/mise/config.toml` from `assets/<profile>/dotfiles`.

Profiles are selected with `-E`:

```bash
mise -E work-desktop ...
mise -E work-server ...
mise -E personal-desktop ...
mise -E personal-server ...
```

Each machine uses exactly one profile. Never combine profiles.

## File map

```text
.mise/config.toml              Common bootstrap recipe
.mise/desktop.toml             Shared desktop module
.mise/config.work-desktop.toml Work desktop selector and tasks
.mise/config.work-server.toml  Work server selector and tasks
.mise/config.personal-desktop.toml Personal desktop selector and tasks
.mise/config.personal-server.toml  Personal server selector and tasks
.github/workflows/ci.yml       CI workflow

source/unit/                   Unit tests
source/integration/            Integration tests
source/end-to-end/             End-to-end tests
source/scripts/                Provisioning scripts (TypeScript)
source/modules/                Shared helpers (TypeScript)

bunfig.toml                    Format and lint configuration
package.json                   Bun dependencies
tsconfig.json                  TypeScript configuration

assets/common/dotfiles/        Shared files
assets/common/policies/        Brave and 1Password policies

assets/work-desktop/dotfiles/  Work desktop files
assets/work-desktop/policies/  Work desktop Brave extensions

assets/work-server/dotfiles/   Work server files

assets/personal-desktop/dotfiles/ Personal desktop files
assets/personal-desktop/policies/ Personal desktop Brave extensions

assets/personal-server/dotfiles/  Personal server files

documentation/usage.md           User guide
documentation/vm-testing.md      VM test guide
documentation/development.md     Development guide

Dockerfile                      Test harness
docker-bake.hcl                 Parallel image builds
```

## Common commands

Fresh machine:

```bash
mise -E work-desktop bootstrap \
  --from git@github.com:you/atelier.git \
  --from-dir ~/.dotfiles \
  --force-dotfiles \
  --yes
```

Repo-scoped commands:

```bash
cd ~/.dotfiles
MISE_ENV=work-desktop mise install
MISE_ENV=work-desktop mise run setup-auth
MISE_ENV=work-desktop mise run setup-jira
MISE_ENV=work-desktop mise run doctor
MISE_ENV=work-desktop mise bootstrap status
MISE_ENV=work-desktop mise dot apply --dry-run
```

Both work profiles run `setup-auth` and `setup-jira`. Both personal profiles run `setup-auth` only.

`doctor` checks the bootstrapped state for the active profile.

Shared teardown:

```bash
mise run teardown -- --dry-run
```

Development checks:

Bootstrap installs Bun dependencies. After changing `package.json`, run `bun install`.

```bash
mise run format-check
mise run lint-check
mise run type-check
mise run test-unit
```

Fix formatting and lint issues:

```bash
mise run format-fix
mise run lint-fix
```

## Change guide

Add a shared dotfile:

- Put it in `assets/common/dotfiles`.

Add a profile dotfile:

- Put it in `assets/<profile>/dotfiles`.

Add a shared script:

- Put it in `source/scripts`.
- Put reusable helpers in `source/modules`; no barrel files.
- Run it with `{{ mise_bin | quote }} x http:bun@canary -- bun`.
- Use `{{ config_root }}` for repo paths.

Add a profile-specific default:

- Pass it as an argument from `.mise/config.<profile>.toml`.
- Keep shared behavior in `source/scripts`.
- Keep secrets in 1Password.

Add a machine tool:

- Put it in the profile global config under `assets/<profile>/dotfiles/.config/mise/config.toml`.

Add an apt package:

- Common: put it in `[bootstrap.packages]` in `.mise/config.toml`.
- Desktop-only: put it in `.mise/desktop.toml`.
- Persona-only: put it in both matching persona profiles.

Add shared desktop config:

- Put it in `.mise/desktop.toml`.
- Both desktop profiles include it.

Add a profile task:

- Put it in `.mise/config.<profile>.toml`.

Add a TypeScript test:

- Put it in `source/unit`.
- Run `mise run test-unit`.

Add an integration test:

- Put it in `source/integration`.
- Run `mise run test-integration`.

Add a doctor check:

- Put it in `source/scripts/doctor.ts`.
- Warn for manual items.

Add a Brave policy:

- Common policy: `assets/common/policies/brave/policies.json`, referenced by `.mise/desktop.toml`.
- Desktop extensions: `assets/<desktop-profile>/policies/brave/extensions.json`.
- Servers do not deploy Brave files.

## Path rules

Inside `.mise/`:

- `[dotfiles]` and `[bootstrap.files]` sources resolve relative to the file.
- Use `../assets/...` from `.mise/`.
- `dotfiles.root = ".."` is required for group roots.
- `source/` holds development code and tests. It is not deployed.
- The four dotfile groups are independent. Do not apply two at once.
- `desktop.toml` is included, not selected.

In hooks and tasks:

- Use `{{ config_root }}` for repo paths.
- Do not use `mise_config_dir`; it points at `~/.config/mise`.

## Secrets

Never commit secrets.

GitHub:

- Work default: `op://Work/GitHub/token`.
- Personal default: `op://Personal/GitHub/token`.
- Override with `GITHUB_TOKEN_REF`.

Jira:

- Work default reference: `op://Work/Jira/token`.
- Set through `JIRA_TOKEN_REF`.
- The `.bashrc` `jira` wrapper injects `JIRA_API_TOKEN` per call.

1Password sign-in stays manual.

## Validation

Run these before finishing changes:

```bash
mise run format-check
mise run lint-check
mise run type-check
mise run test-unit
mise run test-integration
mise run test-end-to-end

MISE_ENV=work-desktop mise config ls
MISE_ENV=work-server mise config ls
MISE_ENV=personal-desktop mise config ls
MISE_ENV=personal-server mise config ls

MISE_ENV=work-desktop mise bootstrap --dry-run --only files
MISE_ENV=work-server mise bootstrap --dry-run --only files
MISE_ENV=personal-desktop mise bootstrap --dry-run --only files
MISE_ENV=personal-server mise bootstrap --dry-run --only files
```

Fresh-machine VM test:

- Follow `documentation/vm-testing.md`.
- Run `mise run doctor` after reboot.

Docker validation:

```bash
git add -A
git commit -m "Describe change"
mise run build-images
docker run --rm -it atelier-test
```

## Important gotchas

- `--from` clones the committed repo. Commit before rebuilding.
- `mise dot apply` and `bootstrap status` need the checkout and `-E`.
- Without `-E`, all groups apply and conflict.
- Docker has no systemd, so services are skipped.
- Docker has no 1Password session, so auth tasks cannot complete.
- Desktop hooks skip without D-Bus.
- `jira` config is generated, not managed.
- `teardown` is partial; it removes legacy items only.
- Apt source cleanup for 1Password is intentional. Do not remove it.
- Hooks install Bun with `mise x` before running TypeScript scripts.
- Shared image stages build common and desktop packages once.

## Known gaps

- CI runs on push to main for `source/` and `assets/` changes.
- Integration tests cover auth, Jira, teardown, Zed, GNOME, debsig, and bootstrap files.
- End-to-end tests cover all four profiles.
- No Jira dotfile yet.
- Teardown does not fully reverse bootstrap.
- Docker is the main integration check.
- No automated fresh-VM bootstrap test yet.
