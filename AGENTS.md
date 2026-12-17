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
provisioning/dotfiles/common/  Shared dotfiles
provisioning/dotfiles/<layer>/ Shared dotfile layers
provisioning/dotfiles/<profile>/ Profile dotfile differences
provisioning/policies/common/  Shared policies
provisioning/policies/<profile>/ Profile policies
provisioning/scripts/          Provisioning scripts
provisioning/modules/          Provisioning helpers
source/mise/config.toml        Development tasks
source/scripts/                Development scripts
source/modules/                Development helpers
source/tests/unit/             Unit tests
source/tests/integration/      Docker integration tests
source/Dockerfile              Local container
documentation/                 Guides
```

## Rules

- Use one profile per machine: `work-desktop`, `work-server`, `personal-desktop`, `personal-server`.
- Never combine profiles.
- Shared dotfiles: `provisioning/dotfiles/common`.
- Shared layers: `provisioning/dotfiles/desktop`, `work`, `personal`.
- Profile dotfiles: `provisioning/dotfiles/<profile>` for differences.
- Policies: `provisioning/policies/common` and `provisioning/policies/<profile>`.
- Provisioning scripts: `provisioning/scripts`.
- Provisioning helpers: `provisioning/modules`.
- Development tasks: `source/mise/config.toml`.
- Development scripts: `source/scripts`.
- Development helpers: `source/modules`.
- Unit tests: `source/tests/unit`.
- Integration tests: `source/tests/integration`.
- Shared desktop configuration: `mise/desktop.toml`.
- Profile configuration: `mise/config.<profile>.toml`.
- Repository paths: use `{{ config_root }}`.
- `mise` sources: use `../provisioning/dotfiles/...` or `../provisioning/policies/...`.
- Keep `dotfiles.root = ".."`.
- `desktop.toml` is included, not selected.
- Keep provisioning code independent from development code.
- Target mise configurations must not reference `source/`.
- Run development commands from `source/` with `mise -C source`.
- Never commit secrets.
- Keep 1Password apt source cleanup.

## Validation

Run `bun install` in `source/` before development checks.

```bash
mise -C source run format-check
mise -C source run lint-check
mise -C source run type-check
mise -C source run test-unit
MISE_ENV=work-desktop mise config ls
MISE_ENV=work-server mise config ls
MISE_ENV=personal-desktop mise config ls
MISE_ENV=personal-server mise config ls
```

```bash
docker build -f source/Dockerfile -t atelier .
```

Heavy checks run on demand:

```bash
mise -C source run test-integration -- container
mise -C source run test-integration -- virtual-machine <profile>
mise -C source run test-end-to-end -- <profile>
```

Keep desktop virtual machine checks selective and manual.
