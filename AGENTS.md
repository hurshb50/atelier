# AGENTS.md

Instructions and context for agents working in this repo.

## Purpose

`atelier` provisions work and personal Ubuntu machines.

It installs packages, tools, dotfiles, policies, and authentication helpers.

There is no application code. There are no automated tests or CI.

## Architecture

Two config layers:

- Project config: `.mise/config.toml` and profile env files.
- Global config: deployed to `~/.config/mise/config.toml` from `source/<profile>/dotfiles`.

Profiles are selected with `-E`:

```bash
mise -E work ...
mise -E personal ...
```

`work` and `personal` groups must never apply together.

## File map

```text
.mise/config.toml              Bootstrap recipe
.mise/config.work.toml         Work selector and tasks
.mise/config.personal.toml     Personal selector and tasks

source/common/dotfiles/        Shared files
source/common/policies/        Brave and 1Password policies
source/common/scripts/         Shared scripts

source/work/dotfiles/          Work files
source/work/policies/          Work Brave extensions
source/work/scripts/           Work auth and Jira

source/personal/dotfiles/      Personal files
source/personal/policies/      Personal Brave extensions
source/personal/scripts/       Personal auth

Dockerfile                      Test harness
```

## Common commands

Fresh machine:

```bash
mise -E work bootstrap \
  --from git@github.com:you/atelier.git \
  --from-dir ~/.dotfiles \
  --yes
```

Repo-scoped commands:

```bash
cd ~/.dotfiles
MISE_ENV=work mise install
MISE_ENV=work mise run setup-auth
MISE_ENV=work mise run setup-jira
MISE_ENV=work mise bootstrap status
MISE_ENV=work mise dot apply --dry-run
```

Personal:

```bash
MISE_ENV=personal mise run setup-auth
```

Shared teardown:

```bash
mise run teardown -- --dry-run
```

## Change guide

Add a shared dotfile:

- Put it in `source/common/dotfiles`.

Add a profile dotfile:

- Put it in `source/<profile>/dotfiles`.

Add a shared script:

- Put it in `source/common/scripts`.
- Reference it with `{{ config_root }}`.

Add a profile-specific auth script:

- Put it in `source/<profile>/scripts`.
- Keep secrets in 1Password.

Add a machine tool:

- Put it in the profile global config under `source/<profile>/dotfiles/.config/mise/config.toml`.

Add an apt package:

- Put it in `[bootstrap.packages]` in `.mise/config.toml`.

Add a profile task:

- Put it in `.mise/config.<profile>.toml`.

Add a Brave policy:

- Common policy: `source/common/policies/brave/policies.json`.
- Profile extensions: `source/<profile>/policies/brave/extensions.json`.

## Path rules

Inside `.mise/config.toml`:

- `[dotfiles]` and `[bootstrap.files]` sources resolve relative to the file.
- Use `../source/...` from `.mise/`.
- `dotfiles.root = ".."` is required for group roots.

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
for f in source/common/scripts/*.sh source/work/scripts/*.sh source/personal/scripts/*.sh; do
  bash -n "$f"
done

MISE_ENV=work mise config ls
MISE_ENV=work mise tasks
MISE_ENV=personal mise tasks

MISE_ENV=work mise bootstrap --dry-run --only files
```

Docker validation:

```bash
git add -A
git commit -m "Describe change"
docker build -t atelier-test .
docker run --rm -it atelier-test
```

## Important gotchas

- `--from` clones the committed repo. Commit before rebuilding.
- `mise dot apply` and `bootstrap status` need the checkout and `-E`.
- Without `-E`, both groups apply and conflict.
- Docker has no systemd, so services are skipped.
- Docker has no 1Password session, so auth tasks cannot complete.
- Desktop hooks skip without D-Bus.
- `jira` config is generated, not managed.
- `teardown` is partial; it removes legacy items only.
- Apt source cleanup for 1Password is intentional. Do not remove it.

## Known gaps

- No automated tests or CI.
- No Jira dotfile yet.
- Teardown does not fully reverse bootstrap.
- Desktop packages apply to both profiles.
- Docker is the main integration check.
