# VM testing

Use a disposable VM for fresh-machine tests.

A VM is isolated from the host.

A snapshot lets you rewind.

## Before you start

### Host requirements

- Linux host
- KVM enabled
- 8 GB free RAM
- 60 GB free disk

Check KVM:

```bash
test -e /dev/kvm && echo ok
```

### GPU check

Check the GPU:

```bash
lspci -k | grep -A3 -E 'VGA|3D'
```

AMD and Intel GPUs use kernel drivers.

No extra driver is needed.

### Host updates

Do host updates before VM work.

Keep host updates separate from VM work.

```bash
sudo apt update
sudo apt upgrade
```

On NVIDIA hosts, install the recommended driver:

```bash
sudo ubuntu-drivers install
```

If the command is missing:

```bash
sudo apt install ubuntu-drivers-common
```

This may change the driver branch.

Then reboot:

```bash
sudo reboot
```

After reboot, verify:

```bash
uname -r
nvidia-smi
```

Skip `nvidia-smi` on non-NVIDIA hosts.

If it fails, see Troubleshooting.

Keep one older kernel installed.

Then follow one section:

- Server VM
- Desktop VM

## Server VM

Use Multipass.

### 1. Install Multipass

```bash
sudo snap install multipass
```

### 2. Launch

```bash
multipass launch 26.04 --name atelier-server --cpus 2 --memory 4G --disk 30G
```

If the image name fails:

```bash
multipass find
```

### 3. Enter

```bash
multipass shell atelier-server
```

### 4. Snapshot

```bash
multipass snapshot atelier-server --name fresh --restart
```

### 5. Install prerequisites

```bash
sudo apt update
sudo apt install -y git curl
```

### 6. Install mise

```bash
curl https://mise.run | sh
exec "$SHELL" -l
```

### 7. Bootstrap

```bash
mise -E work-server bootstrap \
  --from https://github.com/hurshb50/atelier.git \
  --from-dir ~/.dotfiles \
  --yes
```

### 8. Reboot

```bash
sudo reboot
```

Reconnect:

```bash
multipass shell atelier-server
```

### 9. Check

```bash
cd ~/.dotfiles
MISE_ENV=work-server mise run doctor
```

### 10. Manual checks

- Sign in to 1Password
- Run `setup-auth`
- Run `setup-jira` on work

### 11. Test personal-server

Restore the snapshot:

```bash
multipass stop atelier-server
multipass restore atelier-server.fresh
multipass start atelier-server
multipass shell atelier-server
```

Repeat steps 5 to 10.

Use `personal-server` instead.

### 12. Cleanup

Keep the VM but remove snapshots:

```bash
multipass stop atelier-server
multipass snapshots
multipass delete atelier-server.fresh
multipass purge
```

Remove the VM:

```bash
multipass stop atelier-server
multipass delete atelier-server
multipass purge
```

Check space:

```bash
df -h /
sudo du -sh /var/snap/multipass
multipass list
```

## Desktop VM

Use virt-manager.

### 1. Install tools

```bash
sudo apt update
sudo apt install virt-manager libvirt-daemon-system qemu-system-x86 qemu-utils
sudo systemctl enable --now libvirtd
sudo usermod -aG libvirt "$USER"
```

Log out and back in.

Verify the display before creating VMs.

### 2. Download the ISO

Download Ubuntu 26.04 Desktop from `ubuntu.com/download/desktop`.

### 3. Create the VM

Open Virtual Machine Manager.

Create a VM from the ISO.

Name it `atelier-desktop`.

Use:

- 4 CPUs
- 8 GB RAM
- 60 GB disk
- Virtio video
- 3D acceleration

### 4. Snapshot

Use VM → Snapshots → Add.

Name it `fresh`.

### 5. Install prerequisites

```bash
sudo apt update
sudo apt install -y git curl
```

### 6. Install mise

```bash
curl https://mise.run | sh
exec "$SHELL" -l
```

### 7. Bootstrap

```bash
mise -E work-desktop bootstrap \
  --from https://github.com/hurshb50/atelier.git \
  --from-dir ~/.dotfiles \
  --yes
```

### 8. Reboot

```bash
sudo reboot
```

Reopen the VM console.

### 9. Check

```bash
cd ~/.dotfiles
MISE_ENV=work-desktop mise run doctor
```

### 10. Manual checks

- Sign in to 1Password
- Run `setup-auth`
- Run `setup-jira` on work
- Sign in to Brave
- Open Zed
- Check GNOME settings

### 11. Test personal-desktop

Restore `fresh` in virt-manager.

Repeat steps 5 to 10.

Use `personal-desktop` instead.

### 12. Cleanup

Inspect first:

```bash
virsh list --all
virsh domblklist atelier-desktop
virsh snapshot-list atelier-desktop
```

Delete a snapshot:

```bash
virsh snapshot-delete atelier-desktop fresh
```

Remove the VM and disks:

```bash
virsh destroy atelier-desktop
virsh undefine atelier-desktop --remove-all-storage
```

Delete a leftover disk:

```bash
sudo rm -f /var/lib/libvirt/images/atelier-desktop.qcow2
```

Remove the ISO:

```bash
rm ~/Downloads/ubuntu-26.04-*.iso
```

Check space:

```bash
sudo du -sh /var/lib/libvirt/images
df -h /
virsh list --all
```

## Troubleshooting

### Host shows one monitor

This section is NVIDIA-specific.

The host may have booted a new kernel.

NVIDIA modules may be missing.

Check:

```bash
uname -r
nvidia-smi
dpkg -l | grep linux-modules-nvidia
```

Fix:

```bash
ubuntu-drivers devices
sudo ubuntu-drivers install
sudo reboot
```

Or install matching modules for your branch.

Example for driver 595:

```bash
sudo apt install linux-modules-nvidia-595-open-generic-hwe-26.04
```

Do not copy `595` to another machine.

If the screen is unusable:

1. Reboot.
2. Open GRUB.
3. Choose Advanced options.
4. Boot the previous kernel.
5. Run the fix.
6. Reboot.
