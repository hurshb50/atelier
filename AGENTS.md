# AGENTS.md

## Scope

Provisioning repository; no application code.

Unit tests live in `source/tests/unit`.

Integration tests live in `source/tests/integration`.

Current plan and status: `documentation/plan.md`.

## Layout

```text
mise/config.toml               Common configuration
mise/desktop.toml              Shared desktop configuration
mise/config.<profile>.toml     Profile configuration
assets/dotfiles/common/        Shared dotfiles
assets/dotfiles/<layer>/       Shared dotfile layers
assets/dotfiles/<profile>/     Profile dotfile differences
assets/policies/common/        Shared policies
assets/policies/<profile>/     Profile policies
source/tests/unit/             Unit tests
source/tests/integration/      Docker integration tests
source/scripts/tasks/          User tasks
source/scripts/hooks/          Internal hooks
source/modules/                Shared helpers
documentation/                 Guides
Dockerfile                     Local container
```

## Rules

- Use one profile per machine: `work-desktop`, `work-server`, `personal-desktop`, `personal-server`.
- Never combine profiles.
- Shared dotfiles: `assets/dotfiles/common`.
- Shared layers: `assets/dotfiles/desktop`, `work`, `personal`.
- Profile dotfiles: `assets/dotfiles/<profile>` for differences.
- Policies: `assets/policies/common` and `assets/policies/<profile>`.
- Tasks: `source/scripts/tasks`.
- Hooks: `source/scripts/hooks`.
- Helpers: `source/modules`.
- Unit tests: `source/tests/unit`.
- Integration tests: `source/tests/integration`.
- Shared desktop configuration: `mise/desktop.toml`.
- Profile configuration: `mise/config.<profile>.toml`.
- Repository paths: use `{{ config_root }}`.
- `mise` sources: use `../assets/dotfiles/...` or `../assets/policies/...`.
- Keep `dotfiles.root = ".."`.
- `desktop.toml` is included, not selected.
- Never commit secrets.
- Keep 1Password apt source cleanup.

## Validation

Run `bun install` before development checks.

```bash
mise run format-check
mise run lint-check
mise run type-check
mise run test-unit
MISE_ENV=work-desktop mise config ls
MISE_ENV=work-server mise config ls
MISE_ENV=personal-desktop mise config ls
MISE_ENV=personal-server mise config ls
```

```bash
docker build -t atelier .
```

Heavy checks run on demand:

```bash
mise run test-integration -- container
mise run test-integration -- virtual-machine <profile>
mise run test-end-to-end -- <profile>
```

Keep desktop virtual machine checks selective and manual.
