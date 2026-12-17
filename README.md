# atelier

Machine setup for Ubuntu desktops and servers.

## Prerequisites

```bash
sudo apt update
sudo apt install -y git curl ca-certificates
```

Install mise:

```bash
curl -fsSL https://mise.run | sh
exec "$SHELL" -l
```

## Bootstrap

```bash
mise -E work-desktop bootstrap \
  --from https://github.com/hurshb50/atelier.git \
  --from-dir ~/.dotfiles \
  --force-dotfiles \
  --yes
```

Profiles: `work-desktop`, `work-server`, `personal-desktop`, `personal-server`.

See [usage](documentation/usage.md), [development](documentation/development.md), and [ideas](documentation/ideas.md).
