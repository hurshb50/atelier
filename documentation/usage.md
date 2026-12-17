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

### Desktop

Sign in to the 1Password app.

Bootstrap preconfigures command-line interface integration and the SSH agent.
Restart 1Password if it was already running.

### Server

Sign in with the command-line interface:

```bash
op account add --address my.1password.com --email you@example.com
eval $(op signin)
op vault list
```

Use your account's sign-in address.

For non-interactive use, set `OP_SERVICE_ACCOUNT_TOKEN`.

Sessions expire after 30 minutes of inactivity.

Run the authentication tasks in the same shell.

## Tasks

Run tasks from the checkout:

```bash
cd ~/.dotfiles
MISE_ENV=<profile> mise run setup-authentication
MISE_ENV=work-desktop mise run setup-jira
```

`setup-jira` is work-only.

Show task help with `mise run <task> -- --help`.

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

Commit and push, then rerun bootstrap:

```bash
mise -E work-desktop bootstrap \
  --from https://github.com/hurshb50/atelier.git \
  --from-dir ~/.dotfiles \
  --update \
  --force-dotfiles \
  --yes
```

Switching profiles on one machine needs `--prune-dotfiles`.

## Troubleshooting

- Existing files: add `--force-dotfiles`.
- Profile conflicts: pass `-E`.
- Authentication tasks require 1Password.
- Work desktop SSH hosts require `gcloud`.
