# atelier

Machine setup for Ubuntu desktops and servers.

```bash
curl https://mise.run | sh
exec "$SHELL" -l
mise -E work-desktop bootstrap \
  --from https://github.com/hurshb50/atelier.git \
  --from-dir ~/.dotfiles \
  --force-dotfiles \
  --yes
```

Profiles: `work-desktop`, `work-server`, `personal-desktop`, `personal-server`.

See [usage](documentation/usage.md) and [development](documentation/development.md).
