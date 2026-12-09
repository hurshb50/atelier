# atelier

Machine setup for work and personal Ubuntu machines.

Four profiles. One per machine.

## Fresh machine

Install mise:

```bash
curl https://mise.run | sh
exec "$SHELL" -l
```

Bootstrap the matching profile:

```bash
mise -E work-desktop bootstrap \
  --from https://github.com/hurshb50/atelier.git \
  --from-dir ~/.dotfiles \
  --yes
```

Profiles:

- `work-desktop`
- `work-server`
- `personal-desktop`
- `personal-server`

Use one profile per machine.

Never combine profiles.

Add `--force-dotfiles` if files block the run.

Forks use their own URL.

## After bootstrap

Sign in to 1Password.

Enable CLI integration and the SSH agent.

Then run the matching auth tasks:

```bash
cd ~/.dotfiles
MISE_ENV=work-desktop mise run setup-auth
MISE_ENV=work-desktop mise run setup-jira
```

Run `setup-jira` on work profiles only.

Check the machine:

```bash
MISE_ENV=work-desktop mise run doctor
```

Reboot once to apply the Docker group.

## Documentation

- [Usage](docs/usage.md): profiles, auth, daily use, updates.
- [VM testing](docs/vm-testing.md): fresh-machine tests and cleanup.
- [Development](docs/development.md): checks, Docker, CI, layout.

## Related

- [mise bootstrap](https://mise.jdx.dev/bootstrap.html)
- [mise dotfiles](https://mise.jdx.dev/dotfiles.html)
- [mise dotfile groups](https://mise.jdx.dev/dotfiles/groups.html)
