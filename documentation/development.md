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

## Integration

Run integration checks:

```bash
mise run test-integration -- container
mise run test-integration -- virtual-machine <profile>
```

`container` checks `work-server` in Docker.
`virtual-machine` checks one profile in Multipass.
Both use the local working tree.

Covers fresh bootstrap, doctor, and idempotent bootstrap rerun.
Run these on demand because they build a container image or virtual machine.

## End-to-end

Run a fresh Multipass server virtual machine check:

```bash
mise run test-end-to-end
mise run test-end-to-end -- <reference>
```

The script launches `atelier-e2e-server`, provisions the virtual machine, runs bootstrap, doctor, and an idempotent rerun, then removes the virtual machine.
It requires `multipass` and network access.

Desktop virtual machine checks stay selective and manual.
Containers and automated virtual machine checks cannot cover systemd, D-Bus, GNOME, interactive 1Password, or reboot behavior.

## Continuous integration

Runs on pull requests and pushes to `main`.

Checks format, lint, type check, unit tests, and profile configuration.

See `AGENTS.md` for change rules.
