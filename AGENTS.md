# AGENTS.md

## Scope

Provisioning repo; no application code.

Unit tests live in `source/tests/unit`.

Integration tests live in `source/tests/integration`.

Current plan and status: `documentation/plan.md`.

## Layout

```text
mise/config.toml               Common config
mise/desktop.toml              Shared desktop config
mise/config.<profile>.toml     Profile config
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
- Shared desktop config: `mise/desktop.toml`.
- Profile config: `mise/config.<profile>.toml`.
- Repo paths: use `{{ config_root }}`.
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
mise run test-integration
mise run test-end-to-end
```

Keep desktop VM checks selective and manual.
