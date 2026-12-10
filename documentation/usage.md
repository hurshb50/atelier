# Usage

## What bootstrap does

- Clones the repo to `~/.dotfiles`.
- Links common dotfiles into `~`.
- Links the selected profile into `~`.
- Deploys the global mise config.
- Installs apt packages and mise tools.
- Writes Brave policies on desktops.
- Clones and builds `ble.sh`.
- Installs the Zed desktop entry.
- Prints a manual checklist.

If existing files block the run, add `--force-dotfiles`.

## Profiles

Each machine uses exactly one profile:

- `work-desktop`
- `work-server`
- `personal-desktop`
- `personal-server`

Profile files live in `assets/<profile>`.

Switching profiles on one machine needs `--prune-dotfiles`.

## After bootstrap

### Desktop

Sign in to the 1Password app.

Enable CLI integration and the SSH agent.

### Server

Sign in with the CLI:

```bash
op account add --address my.1password.com --email you@example.com
eval $(op signin)
op vault list
```

Use your account's sign-in address.

The CLI asks for your secret key and password.

Get the secret key from 1Password on another device.

For non-interactive use, set `OP_SERVICE_ACCOUNT_TOKEN`.

Sessions expire after 30 minutes of inactivity.

Run the auth tasks in the same shell.

Then run the matching commands:

| Profile | Commands |
|---|---|
| Work desktop | `setup-auth`, `setup-jira` |
| Work server | `setup-auth`, `setup-jira` |
| Personal desktop | `setup-auth` |
| Personal server | `setup-auth` |

Example:

```bash
cd ~/.dotfiles
MISE_ENV=work-desktop mise run setup-auth
MISE_ENV=work-desktop mise run setup-jira
```

`setup-jira` writes:

```text
~/.config/.jira/.config.yml
```

That file is not managed by this repo yet.

Work tasks default to `op://Work/Jira/token`.

## Doctor

Run the doctor after bootstrap:

```bash
cd ~/.dotfiles
MISE_ENV=work-desktop mise run doctor
```

It checks commands, packages, symlinks, fonts, and profiles.

Warnings cover manual items like 1Password and GNOME.

## Daily use

Home files are symlinks into `~/.dotfiles`.

Edit them normally. Then commit and push:

```bash
cd ~/.dotfiles
git add -A
git commit -m "Update dotfiles"
git push
```

On another machine:

```bash
cd ~/.dotfiles
git pull
MISE_ENV=work-desktop mise dot apply
```

Changed files update automatically.

New files need `mise dot apply`.

## Update setup

Commit and push local changes first.

Then rerun bootstrap with `--update`:

```bash
mise -E work-desktop bootstrap \
  --from https://github.com/hurshb50/atelier.git \
  --from-dir ~/.dotfiles \
  --update \
  --force-dotfiles \
  --yes
```

## Check state

Run these from the checkout:

```bash
cd ~/.dotfiles
MISE_ENV=work-desktop mise bootstrap status
MISE_ENV=work-desktop mise dot status
```

Profile flags are required.

Without them, all four dotfile groups conflict.

## Tasks

Shared task:

```bash
mise run teardown -- --dry-run
```

Work tasks:

```bash
MISE_ENV=work-desktop mise run setup-auth
MISE_ENV=work-desktop mise run setup-jira
```

Personal task:

```bash
MISE_ENV=personal-desktop mise run setup-auth
```

Use the matching profile for each machine.

## Troubleshooting

- Existing dotfiles: add `--force-dotfiles`.
- Profile conflicts: add `-E` or `MISE_ENV`.
- Docker group: log out and back in.
- 1Password: sign-in stays manual.
- GNOME settings: requires a desktop session.
- Auth tasks: require a 1Password session.
