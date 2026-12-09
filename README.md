# atelier

Machine setup and dotfiles for work and personal computers.

Common files are shared. A profile selects either `work` or `personal`.

## Fresh machine

Install mise first:

```bash
curl https://mise.run | sh
exec "$SHELL" -l
```

Then bootstrap one profile.

Work:

```bash
mise -E work bootstrap \
  --from git@github.com:you/atelier.git \
  --from-dir ~/.dotfiles \
  --yes
```

Personal:

```bash
mise -E personal bootstrap \
  --from git@github.com:you/atelier.git \
  --from-dir ~/.dotfiles \
  --yes
```

Replace the Git URL with your repository.

Use one profile per machine. Never apply both.

## What bootstrap does

- Clones the repo to `~/.dotfiles`.
- Links common dotfiles into `~`.
- Links the selected profile into `~`.
- Deploys that profile's global mise config.
- Installs apt packages and mise tools.
- Writes Brave policies.
- Clones and builds `ble.sh`.
- Installs the Zed desktop entry.
- Prints a manual checklist.

If existing files block the run, add `--force-dotfiles`.

## After bootstrap

Sign in to 1Password. Enable CLI integration and the SSH agent.

Then configure authentication.

Work:

```bash
cd ~/.dotfiles
MISE_ENV=work mise run setup-auth
MISE_ENV=work mise run setup-jira
```

Personal:

```bash
cd ~/.dotfiles
MISE_ENV=personal mise run setup-auth
```

`setup-jira` writes:

```text
~/.config/.jira/.config.yml
```

That file is not managed by this repo yet.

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
MISE_ENV=work mise dot apply
```

Changed files update automatically. New files need `mise dot apply`.

Use `MISE_ENV=personal` on personal machines.

## Update setup

Commit and push local changes first.

Then rerun bootstrap with `--update`:

```bash
mise -E work bootstrap \
  --from git@github.com:you/atelier.git \
  --from-dir ~/.dotfiles \
  --update \
  --yes
```

## Profiles

Each machine uses exactly one profile:

- `work`
- `personal`

Profile files live in `assets/<profile>`.

Switching profiles on one machine needs `--prune-dotfiles`.

## Check state

Run these from the checkout:

```bash
cd ~/.dotfiles
MISE_ENV=work mise bootstrap status
MISE_ENV=work mise dot status
```

Profile flags are required. Without them, both dotfile groups apply and conflict.

## Tasks

Shared task:

```bash
mise run teardown -- --dry-run
```

Work tasks:

```bash
MISE_ENV=work mise run setup-auth
MISE_ENV=work mise run setup-jira
```

Personal task:

```bash
MISE_ENV=personal mise run setup-auth
```

## Development checks

Bootstrap installs Bun dependencies. After changing `package.json`, run:

```bash
bun install
```

Run checks:

```bash
mise run format-check
mise run lint-check
mise run type-check
mise run test-unit
```

## Docker test

Build:

```bash
docker build -t atelier-test .
```

Run:

```bash
docker run --rm -it atelier-test
```

The Dockerfile runs `bootstrap` during build. It is not a full fresh-machine test.

Container limits:

- No systemd.
- No 1Password sign-in.
- No SSH agent.
- No GNOME session.
- Docker service is skipped.

## Layout

```text
.mise/
├── config.toml
├── config.work.toml
└── config.personal.toml

assets/
├── common/
│   ├── dotfiles/
│   ├── policies/
│   └── scripts/
├── work/
│   ├── dotfiles/
│   ├── policies/
│   └── scripts/
└── personal/
    ├── dotfiles/
    ├── policies/
    └── scripts/

source/
└── tests/
    ├── unit/
    ├── integration/
    └── end-to-end/

Dockerfile
README.md
AGENTS.md
```

## Related docs

- Bootstrap: https://mise.jdx.dev/bootstrap.html
- Dotfiles: https://mise.jdx.dev/dotfiles.html
- Groups: https://mise.jdx.dev/dotfiles/groups.html
