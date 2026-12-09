# AGENTS.md

Instructions and context for agents working in this repo.

## Purpose

`atelier` provisions work and personal Ubuntu machines, both desktop and server.

It installs packages, tools, dotfiles, policies, and authentication helpers.

There is no production application code. Development tests live in `source/`. CI is not configured yet.

## Architecture

Two config layers:

- Project config: `.mise/config.toml` and profile env files.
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
.mise/config.work-desktop.toml Work desktop selector and tasks
.mise/config.work-server.toml  Work server selector and tasks
.mise/config.personal-desktop.toml Personal desktop selector and tasks
.mise/config.personal-server.toml  Personal server selector and tasks
.github/workflows/ci.yml       CI workflow

source/unit/                   Unit tests
source/integration/            Integration tests
source/end-to-end/             End-to-end tests
assets/common/dotfiles/        Shared files
assets/common/policies/        Brave and 1Password policies
assets/common/scripts/         Shared scripts

assets/work-desktop/dotfiles/  Work desktop files
assets/work-desktop/policies/  Work desktop Brave extensions
assets/work-desktop/scripts/   Work desktop auth and Jira

assets/work-server/dotfiles/   Work server files
assets/work-server/scripts/    Work server auth and Jira

assets/personal-desktop/dotfiles/ Personal desktop files
assets/personal-desktop/policies/ Personal desktop Brave extensions
assets/personal-desktop/scripts/  Personal desktop auth

assets/personal-server/dotfiles/  Personal server files
assets/personal-server/scripts/   Personal server auth

Dockerfile                      Test harness
```

## Common commands

Fresh machine:

```bash
mise -E work-desktop bootstrap \
  --from git@github.com:you/atelier.git \
  --from-dir ~/.dotfiles \
  --yes
```

Repo-scoped commands:

```bash
cd ~/.dotfiles
MISE_ENV=work-desktop mise install
MISE_ENV=work-desktop mise run setup-auth
MISE_ENV=work-desktop mise run setup-jira
MISE_ENV=work-desktop mise bootstrap status
MISE_ENV=work-desktop mise dot apply --dry-run
```

Both work profiles run `setup-auth` and `setup-jira`. Both personal profiles run `setup-auth` only.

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

- Put it in `assets/common/scripts`.
- Reference it with `{{ config_root }}`.

Add a profile-specific auth script:

- Put it in `assets/<profile>/scripts`.
- Keep secrets in 1Password.

Add a machine tool:

- Put it in the profile global config under `assets/<profile>/dotfiles/.config/mise/config.toml`.

Add an apt package:

- Common: put it in `[bootstrap.packages]` in `.mise/config.toml`.
- Desktop-only: put it in both desktop profile configs.
- Persona-only: put it in both matching persona profiles.

Add a profile task:

- Put it in `.mise/config.<profile>.toml`.

Add a TypeScript test:

- Put it in `source/unit`.
- Run `mise run test-unit`.

Add an integration test:

- Put it in `source/integration`.
- Run `mise run test-integration`.

Add a Brave policy:

- Common policy: `assets/common/policies/brave/policies.json`, referenced by both desktop profiles.
- Desktop extensions: `assets/<desktop-profile>/policies/brave/extensions.json`.
- Servers do not deploy Brave files.

## Path rules

Inside `.mise/config.toml`:

- `[dotfiles]` and `[bootstrap.files]` sources resolve relative to the file.
- Use `../assets/...` from `.mise/`.
- `dotfiles.root = ".."` is required for group roots.
- `source/` holds development code and tests. It is not deployed.
- The four dotfile groups are independent. Do not apply two at once.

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
find assets -name '*.sh' -exec bash -n {} \;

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

Docker validation:

```bash
git add -A
git commit -m "Describe change"
docker build -t atelier-test .
docker build --build-arg PROFILE=work-server -t atelier-test-server .
docker build --build-arg PROFILE=personal-server -t atelier-test-personal-server .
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

## Known gaps

- CI runs on push to main.
- Integration tests cover auth, Jira, teardown, Zed, GNOME, and bootstrap files.
- End-to-end tests cover both server profiles.
- Desktop end-to-end tests are not automated yet.
- No Jira dotfile yet.
- Teardown does not fully reverse bootstrap.
- Docker is the main integration check.
