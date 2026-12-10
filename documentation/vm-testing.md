# VM testing

Use a fresh, disposable VM for each test.

## Host preflight

Requirements: Linux, KVM, 8 GB RAM, 60 GB disk.

AMD and Intel need no extra driver steps.

```bash
test -e /dev/kvm && echo ok
```

Update the host:

```bash
sudo apt update
sudo apt upgrade
```

> **NVIDIA GPU?**
> Run `sudo ubuntu-drivers install` before rebooting.
> This may change the driver branch.

Reboot:

```bash
sudo reboot
```

After reboot, verify:

```bash
uname -r
```

> **NVIDIA GPU?**
> Also run `nvidia-smi`.
> If it fails, see [NVIDIA troubleshooting](#nvidia-troubleshooting).

Keep one older kernel installed.

## Server VM

Run Multipass commands on the host.

```bash
sudo snap install multipass
multipass launch 26.04 --name atelier-server --cpus 2 --memory 4G --disk 30G
```

If launch fails, check `multipass find`.

Enter the VM:

```bash
multipass shell atelier-server
```

The mise installer may warn about activation. Bootstrap does not need it.

Inside the VM, install prerequisites and mise:

```bash
sudo apt update
sudo apt install -y git curl
curl https://mise.run | sh
exec "$SHELL" -l
```

Bootstrap:

```bash
mise -E work-server bootstrap \
  --from https://github.com/hurshb50/atelier.git \
  --from-dir ~/.dotfiles \
  --force-dotfiles \
  --yes
```

Reboot:

```bash
sudo reboot
```

Reconnect and check:

```bash
multipass shell atelier-server
cd ~/.dotfiles
MISE_ENV=work-server mise run doctor
```

Manual checks:

- Sign in to 1Password CLI ([details](usage.md#server))
- Run `setup-auth`
- Run `setup-jira` on work

For `personal-server`, exit and delete the VM:

```bash
exit
```

On the host, relaunch it:

```bash
multipass stop atelier-server
multipass delete atelier-server
multipass purge
multipass launch 26.04 --name atelier-server --cpus 2 --memory 4G --disk 30G
multipass shell atelier-server
```

Repeat the test with `personal-server`.

Exit the VM:

```bash
exit
```

Cleanup on the host:

```bash
multipass stop atelier-server
multipass delete atelier-server
multipass purge
```

Check space with `df -h /` and `sudo du -sh /var/snap/multipass`.

## Desktop VM

```bash
sudo apt update
sudo apt install virt-manager libvirt-daemon-system qemu-system-x86 qemu-utils
sudo systemctl enable --now libvirtd
sudo usermod -aG libvirt "$USER"
```

Log out and back in.

Create `atelier-desktop` in Virtual Machine Manager from the Ubuntu 26.04 Desktop ISO. Use 4 CPUs, 8 GB RAM, 60 GB disk, Virtio video, and 3D acceleration.

The mise installer may warn about activation. Bootstrap does not need it.

Inside the VM, install prerequisites and mise:

```bash
sudo apt update
sudo apt install -y git curl
curl https://mise.run | sh
exec "$SHELL" -l
```

Bootstrap:

```bash
mise -E work-desktop bootstrap \
  --from https://github.com/hurshb50/atelier.git \
  --from-dir ~/.dotfiles \
  --force-dotfiles \
  --yes
```

Reboot:

```bash
sudo reboot
```

Reopen the console and check:

```bash
cd ~/.dotfiles
MISE_ENV=work-desktop mise run doctor
```

Manual checks:

- Sign in to 1Password app
- Run `setup-auth`
- Run `setup-jira` on work
- Sign in to Brave
- Open Zed
- Check GNOME settings

For `personal-desktop`, delete and recreate:

```bash
virsh destroy atelier-desktop
virsh undefine atelier-desktop --remove-all-storage
```

Create `atelier-desktop` again from the ISO, then repeat the test with `personal-desktop`.

Cleanup:

```bash
virsh destroy atelier-desktop
virsh undefine atelier-desktop --remove-all-storage
sudo rm -f /var/lib/libvirt/images/atelier-desktop.qcow2
rm ~/Downloads/ubuntu-26.04-*.iso
```

Check space with `df -h /` and `sudo du -sh /var/lib/libvirt/images`.

## NVIDIA troubleshooting

Only for NVIDIA hosts.

```bash
uname -r
nvidia-smi
dpkg -l | grep linux-modules-nvidia
```

Install the recommended driver:

```bash
ubuntu-drivers devices
sudo ubuntu-drivers install
sudo reboot
```

Install `ubuntu-drivers-common` if the command is missing.

This may change the driver branch. For a targeted fix, install modules for your branch. Example for 595:

```bash
sudo apt install linux-modules-nvidia-595-open-generic-hwe-26.04
```

If the screen is unusable, boot the previous kernel from GRUB, then run the fix.
