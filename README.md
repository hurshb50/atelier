# atelier

Machine setup and dotfiles for work and personal computers, desktop and server.

Common files are shared. A profile selects one of four machine types.

## Fresh machine

Install mise first:

```bash
curl https://mise.run | sh
exec "$SHELL" -l
```

Then bootstrap one profile.

```bash
mise -E work-desktop bootstrap \
  --from https://github.com/hurshb50/atelier.git \
  --from-dir ~/.dotfiles \
  --yes
```

Forks use their own URL.

Use the matching `-E` value for the machine:

- `work-desktop`
- `work-server`
- `personal-desktop`
- `personal-server`

Use one profile per machine. Never apply more than one.

## What bootstrap does

- Clones the repo to `~/.dotfiles`.
- Links common dotfiles into `~`.
- Links the selected profile into `~`.
- Deploys that profile's global mise config.
- Installs apt packages and mise tools.
- Writes Brave policies on desktop profiles.
- Clones and builds `ble.sh`.
- Installs the Zed desktop entry on desktop profiles.
- Prints a manual checklist.

If existing files block the run, add `--force-dotfiles`.

## After bootstrap

Sign in to 1Password. Enable CLI integration and the SSH agent.

Then configure authentication.

```bash
cd ~/.dotfiles
MISE_ENV=work-desktop mise run setup-auth
MISE_ENV=work-desktop mise run setup-jira
```

Use the matching profile for the machine:

| Profile | Commands |
|---|---|
| Work desktop | `setup-auth`, `setup-jira` |
| Work server | `setup-auth`, `setup-jira` |
| Personal desktop | `setup-auth` |
| Personal server | `setup-auth` |

`setup-jira` writes:

```text
~/.config/.jira/.config.yml
```

That file is not managed by this repo yet.

Work tasks default to `op://Work/Jira/token`.

## Check a fresh machine

Run the doctor after bootstrap:

```bash
cd ~/.dotfiles
MISE_ENV=work-desktop mise run doctor
```

It checks commands, packages, symlinks, fonts, and profiles.

Warnings cover manual items like 1Password and GNOME.

## VM test environment

Use a disposable VM for fresh-machine tests.

A VM is isolated from the host.

A snapshot saves state for a rewind.

### Install tools

```bash
sudo apt update
sudo apt install virt-manager libvirt-daemon-system qemu-system-x86 qemu-utils
sudo systemctl enable --now libvirtd
sudo usermod -aG libvirt "$USER"
sudo snap install multipass
```

Log out and back in after the group change.

### Server VM

Multipass is easiest for servers.

```bash
multipass launch 26.04 --name atelier-server --cpus 2 --memory 4G --disk 30G
multipass shell atelier-server
```

Check the image name if launch fails:

```bash
multipass find
```

Snapshot after the first boot:

```bash
multipass snapshot atelier-server --name fresh --restart
```

### Desktop VM

Open Virtual Machine Manager.

Create a VM from the Ubuntu 26.04 Desktop ISO.

Download it from `ubuntu.com/download/desktop`.

Use:

- 4 CPUs
- 8 GB RAM
- 60 GB disk
- Virtio video
- 3D acceleration

Take a snapshot named `fresh`.

### Test flow

Run these inside the VM.

Install prerequisites:

```bash
sudo apt update
sudo apt install -y git curl
```

Install mise:

```bash
curl https://mise.run | sh
exec "$SHELL" -l
```

Bootstrap:

```bash
mise -E work-server bootstrap \
  --from https://github.com/hurshb50/atelier.git \
  --from-dir ~/.dotfiles \
  --yes
```

Forks use their own URL.

Reboot for the Docker group.

```bash
sudo reboot
```

Reconnect to the VM.

```bash
multipass shell atelier-server
```

Check the machine:

```bash
cd ~/.dotfiles
MISE_ENV=work-server mise run doctor
```

Complete manual sign-ins.

Manual checks:

- Sign in to 1Password
- Run `setup-auth`
- Run `setup-jira` on work
- Sign in to Brave
- Open Zed

Desktop checks apply to desktops only.

Start with `work-server`.

Then run `work-desktop`.

Use the matching profile in every command.

Revert to `fresh` between profiles.

```bash
multipass stop atelier-server
multipass restore atelier-server.fresh
multipass start atelier-server
multipass shell atelier-server
```

Personal profiles reuse the same scripts.

### Cleanup

Replace names to match your VMs.

Snapshots consume disk.

`purge` frees deleted data.

Deletion is permanent.

Delete old snapshots first:

```bash
multipass stop atelier-server
multipass snapshots
multipass delete atelier-server.fresh
multipass purge
multipass start atelier-server
```

Remove Multipass VMs:

```bash
multipass stop atelier-server
multipass delete atelier-server
multipass purge
```

Inspect libvirt disks before deleting:

```bash
virsh list --all
virsh domblklist atelier-desktop
virsh snapshot-list atelier-desktop
```

Delete a libvirt snapshot to free space:

```bash
virsh snapshot-delete atelier-desktop fresh
```

Remove libvirt VMs and disks:

```bash
virsh destroy atelier-desktop
virsh undefine atelier-desktop --remove-all-storage
```

Delete leftover disks:

```bash
sudo rm -f /var/lib/libvirt/images/atelier-desktop.qcow2
```

GNOME Boxes keeps images here:

```bash
ls ~/.local/share/gnome-boxes/images
```

Delete the VM in the Boxes app.

Remove ISOs:

```bash
rm ~/Downloads/ubuntu-26.04-*.iso
```

Check free space:

```bash
sudo du -sh /var/lib/libvirt/images /var/snap/multipass
df -h /
multipass list
virsh list --all
```

Cloud VMs: delete the instance and its volumes.

## Daily use

Home files are symlinks into `~/.dotfiles`.

Edit them normally. Then commit and push:

```bash
cd ~/.dotfiles
git add -A
git commit -m "Update dotfiles"
git push
```

On another machine:

```bash
cd ~/.dotfiles
git pull
MISE_ENV=work-desktop mise dot apply
```

Changed files update automatically. New files need `mise dot apply`.

Use the `MISE_ENV` value that matches the machine.

## Update setup

Commit and push local changes first.

Then rerun bootstrap with `--update`:

```bash
mise -E work-desktop bootstrap \
  --from https://github.com/hurshb50/atelier.git \
  --from-dir ~/.dotfiles \
  --update \
  --yes
```

## Profiles

Each machine uses exactly one profile:

- `work-desktop`
- `work-server`
- `personal-desktop`
- `personal-server`

Profile files live in `assets/<profile>`.

Switching profiles on one machine needs `--prune-dotfiles`.

## Check state

Run these from the checkout:

```bash
cd ~/.dotfiles
MISE_ENV=work-desktop mise bootstrap status
MISE_ENV=work-desktop mise dot status
```

Profile flags are required. Without them, all four dotfile groups apply and conflict.

## Tasks

Shared task:

```bash
mise run teardown -- --dry-run
```

Work tasks:

```bash
MISE_ENV=work-desktop mise run setup-auth
MISE_ENV=work-desktop mise run setup-jira
```

Use the same commands with `MISE_ENV=work-server` on a work server.

Personal task:

```bash
MISE_ENV=personal-desktop mise run setup-auth
```

Use the same command with `MISE_ENV=personal-server` on a personal server.

## Development checks

Bootstrap installs Bun dependencies. After changing `package.json`, run:

```bash
bun install
```

Run checks:

```bash
mise run format-check
mise run lint-check
mise run type-check
mise run test-unit
mise run test-integration
mise run test-end-to-end
```

## Docker test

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

Build one profile with bake:

```bash
docker buildx bake work-server
```

The end-to-end tests use these images.

Run:

```bash
docker run --rm -it atelier-test
```

The Dockerfile runs `bootstrap` during build. It is not a full fresh-machine test.

Container limits:

- No systemd.
- No 1Password sign-in.
- No SSH agent.
- No GNOME session.
- Docker service is skipped.

## CI

GitHub Actions runs on push to `main`:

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

bunfig.toml
package.json
tsconfig.json
docker-bake.hcl
Dockerfile
README.md
AGENTS.md
```

## Related docs

- Bootstrap: https://mise.jdx.dev/bootstrap.html
- Dotfiles: https://mise.jdx.dev/dotfiles.html
- Groups: https://mise.jdx.dev/dotfiles/groups.html
