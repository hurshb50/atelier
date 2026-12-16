# Development

## Checks

```bash
mise run format-check
mise run lint-check
mise run type-check
mise run test-unit
```

After changing `package.json`, run `bun install`.

Fix issues:

```bash
mise run format-fix
mise run lint-fix
```

## Docker

Build and run a local container:

```bash
docker build -t atelier .
docker run --rm -it atelier
```

Choose a profile:

```bash
docker build -t atelier --build-arg PROFILE=work-server .
```

The container has no systemd, D-Bus, or 1Password session.

## Continuous integration

Runs on pull requests and pushes to `main`.

Checks format, lint, type check, unit tests, and profile configuration.

See `AGENTS.md` for change rules.
