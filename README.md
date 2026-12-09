# atelier

Dotfiles and machine setup for work and personal computers.

The repo drives setup. Home files are symlinks into the repo checkout.

## New machine

Install mise first:

```bash
curl https://mise.run | sh
exec "$SHELL" -l
```

Then pick a profile.

Work:

```bash
mise -E work bootstrap \
  --from git@github.com:you/atelier.git \
  --from-dir ~/.dotfiles \
  --skip tools,task \
  --yes
```

Personal:

```bash
mise -E personal bootstrap \
  --from git@github.com:you/atelier.git \
  --from-dir ~/.dotfiles \
  --skip tools,task \
  --yes
```

Replace the Git URL with your repository.

## What this does

- Clones the repo to `~/.dotfiles`.
- Links common dotfiles into `~`.
- Links the chosen profile into `~`.
- Deploys that profile's global mise config.
- Skips Bun and dev tasks.

If existing files block the run, add `--force-dotfiles`.

## Edit and push

Your home files link into `~/.dotfiles`.

Edit them normally. Then commit and push:

```bash
cd ~/.dotfiles
git add -A
git commit -m "Update dotfiles"
git push
```

## Another machine

```bash
cd ~/.dotfiles
git pull
mise dot apply
```

Changed files update automatically. New files need `mise dot apply`.

## Update setup

Run the same profile command with `--update`:

```bash
mise -E work bootstrap \
  --from git@github.com:you/atelier.git \
  --from-dir ~/.dotfiles \
  --update \
  --skip tools,task \
  --yes
```

Commit and push local changes first.

## Development

Bun is installed only inside this repo.

```bash
cd ~/.dotfiles
mise install
mise run test-unit
```

Available tasks:

```text
mise run format-fix
mise run lint-check
mise run type-check
mise run test-unit
mise run test-end-to-end
```

## Profiles

Each machine uses one profile:

- `work`
- `personal`

Profile files live in `assets/<profile>/dotfiles`.

Never apply both profiles on one machine.

Switching profiles? Add `--prune-dotfiles`.

## Check state

```bash
mise bootstrap status
mise dot status
```

## Layout

```text
assets/common/dotfiles/       Shared dotfiles
assets/work/dotfiles/         Work profile
assets/personal/dotfiles/     Personal profile
.mise/config.toml             Setup recipe
.mise/config.work.toml        Work selector
.mise/config.personal.toml    Personal selector
source/                       atelier source
```

## Related docs

- Bootstrap: https://mise.jdx.dev/bootstrap.html
- Dotfiles: https://mise.jdx.dev/dotfiles.html
- Groups: https://mise.jdx.dev/dotfiles/groups.html
