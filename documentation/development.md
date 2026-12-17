# Development

Provisioning lives in `mise/` and `provisioning/`.

Development tooling lives in `development/`.

## Checks

Run development commands from `development/`:

```bash
cd development
bun install
mise run format-check
mise run lint-check
mise run type-check
mise run test-unit
```

After changing `package.json`, run `bun install` in `development/`.

Fix issues:

```bash
cd development
mise run format-fix
mise run lint-fix
```

## Docker

Build and run a local container from the repository root:

```bash
docker build -f development/Dockerfile -t atelier .
docker run --rm -it atelier
```

Choose a profile:

```bash
docker build -f development/Dockerfile -t atelier --build-arg PROFILE=work-server .
```

The container has no systemd, D-Bus, or 1Password session.

## Integration

Run integration checks from `development/`:

```bash
cd development
mise run test-integration -- container
mise run test-integration -- virtual-machine <profile>
```

`container` checks `work-server` in Docker.
`virtual-machine` checks one profile in Multipass.
Both use the local working tree.

Covers fresh bootstrap, doctor, and idempotent bootstrap rerun.
Run these on demand because they build a container image or virtual machine.

## End-to-end

Run a manual end-to-end check from `development/`:

```bash
cd development
mise run test-end-to-end -- <profile>
```

The working tree must be clean, and the current branch must match `origin`.
Desktop profiles use libvirt and `virt-viewer`; server profiles use Multipass.
The script runs bootstrap, doctor, an idempotent rerun, and a reboot automatically.
It then presents a profile-specific checklist and deletes the overlay and virtual machine afterward.
Answer `y` for pass, `n` for fail, or `s` to skip.

### Host prerequisites

Desktop:

```bash
sudo apt install git libvirt-daemon-system qemu-kvm qemu-utils openssh-client virt-viewer
```

Server:

```bash
sudo apt install git multipass
```

Desktop hosts also need the libvirt group and default network:

```bash
sudo usermod --append --groups libvirt "$(id -un)"
sudo virsh net-autostart default
sudo virsh net-start default
```

Log out and back in after changing groups.

### Desktop base virtual machine

Create one clean Ubuntu 26.04 Desktop virtual machine with:

- User `tester`.
- Passwordless sudo.
- OpenSSH server.
- Automatic login for `tester`.
- No 1Password sign-in or personal credentials.
- Public key from `~/.config/atelier/virtual-machines/test-key.pub` in `/home/tester/.ssh/authorized_keys`.

Create the local SSH key on the host:

```bash
mkdir -p ~/.config/atelier/virtual-machines
ssh-keygen -t ed25519 -N "" -f ~/.config/atelier/virtual-machines/test-key
```

Store the clean disk image at:

```text
~/.local/share/atelier/virtual-machines/ubuntu-26.04-desktop.qcow2
```

Never snapshot after signing in.
Each run creates a disposable overlay and deletes it afterward.

Desktop virtual machine checks stay selective and manual.
Containers and automated virtual machine checks cannot cover systemd, D-Bus, GNOME, interactive 1Password, or reboot behavior.

## Continuous integration

Runs on pull requests and pushes to `main`.

Checks format, lint, type check, unit tests, and profile configuration.

See `AGENTS.md` for change rules.
