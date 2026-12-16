# Usage

Use exactly one profile per machine.

## Bootstrap

```bash
mise -E work-desktop bootstrap \
  --from https://github.com/hurshb50/atelier.git \
  --from-dir ~/.dotfiles \
  --force-dotfiles \
  --yes
```

Replace `work-desktop` with your profile.

## After bootstrap

Sign in to 1Password.

Run tasks from the checkout:

```bash
cd ~/.dotfiles
MISE_ENV=<profile> mise run setup-auth
MISE_ENV=work-desktop mise run setup-jira
```

`setup-jira` is work-only.

## Checks

```bash
cd ~/.dotfiles
MISE_ENV=<profile> mise run doctor
```

## Daily use

```bash
cd ~/.dotfiles
git pull
MISE_ENV=<profile> mise dot apply
```

## Update

Commit and push, then rerun bootstrap with `--update`.

## Teardown

```bash
mise run teardown -- --dry-run
```

## Troubleshooting

- Existing files: add `--force-dotfiles`.
- Profile conflicts: pass `-E`.
- Auth tasks require 1Password.
