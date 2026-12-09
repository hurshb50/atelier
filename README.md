# atelier

Machine setup for work and personal Ubuntu machines.

**1. Install mise**

```bash
curl https://mise.run | sh
exec "$SHELL" -l
```

**2. Bootstrap the matching profile**

```bash
mise -E work-desktop bootstrap \
  --from https://github.com/hurshb50/atelier.git \
  --from-dir ~/.dotfiles \
  --force-dotfiles \
  --yes
```

Profiles:

- `personal-desktop`
- `personal-server`
- `work-desktop`
- `work-server`

## Documentation

- [Usage](documentation/usage.md)
- [VM testing](documentation/vm-testing.md)
- [Development](documentation/development.md)
