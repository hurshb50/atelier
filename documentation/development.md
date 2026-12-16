# Development

## Checks

Bootstrap installs Bun dependencies.

After changing `package.json`, run:

```bash
bun install
```

Run all checks:

```bash
mise run format-check
mise run lint-check
mise run type-check
mise run test-unit
mise run test-integration
mise run test-end-to-end
```

Fix formatting and lint issues:

```bash
mise run format-fix
mise run lint-fix
```

## Docker images

Build all four profiles in parallel:

```bash
mise run build-images
```

That runs `docker buildx bake` with `docker-bake.hcl`.

Shared stages install common and desktop packages once.

Tags:

- `atelier-test` (work desktop)
- `atelier-test-server`
- `atelier-test-personal-desktop`
- `atelier-test-personal-server`

Build one profile:

```bash
docker buildx bake work-server
```

Run an image:

```bash
docker run --rm -it atelier-test
```

The Dockerfile runs bootstrap during build.

It is not a full fresh-machine test.

Container limits:

- No systemd.
- No 1Password sign-in.
- No SSH agent.
- No GNOME session.
- Docker service is skipped.

## CI

GitHub Actions runs on push to `main` when `source/` or `assets/` change:

- Format
- Lint
- Type check
- Unit
- Integration
- All four profiles end-to-end

## Layout

```text
.mise/
├── config.toml
├── desktop.toml
├── config.work-desktop.toml
├── config.work-server.toml
├── config.personal-desktop.toml
└── config.personal-server.toml

assets/
├── common/
│   ├── dotfiles/
│   └── policies/
├── work-desktop/
│   ├── dotfiles/
│   └── policies/
├── work-server/
│   └── dotfiles/
├── personal-desktop/
│   ├── dotfiles/
│   └── policies/
└── personal-server/
    └── dotfiles/

source/
├── unit/
├── integration/
├── end-to-end/
├── scripts/
└── modules/

documentation/
├── usage.md
├── vm-testing.md
└── development.md

bunfig.toml
package.json
tsconfig.json
docker-bake.hcl
Dockerfile
README.md
AGENTS.md
```

## Scripts

Provisioning scripts live in `source/scripts`.

Shared helpers live in `source/modules`.

No barrel files.

Run scripts through Bun:

```bash
mise x http:bun@canary -- bun source/scripts/doctor.ts work-server
```

See `AGENTS.md` for change rules.
