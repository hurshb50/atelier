# VM testing

Use a disposable VM for fresh-machine tests.

A VM is isolated from the host.

A snapshot lets you rewind.

## Host requirements

- Linux host
- KVM enabled
- 8 GB free RAM
- 60 GB free disk

Check KVM:

```bash
test -e /dev/kvm && echo ok
```

## Host preflight

Do host updates before VM work.

Keep host updates separate from VM work.

Apply pending updates:

```bash
sudo apt update
sudo apt upgrade
```

On NVIDIA hosts, install matching modules:

```bash
sudo apt install linux-modules-nvidia-595-open-generic-hwe-26.04
```

Replace `595` with your driver version.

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

Keep one older kernel installed for fallback.

## Install tools

Install only what you need.

### Multipass

```bash
sudo snap install multipass
```

### virt-manager

```bash
sudo apt update
sudo apt install virt-manager libvirt-daemon-system qemu-system-x86 qemu-utils
sudo systemctl enable --now libvirtd
sudo usermod -aG libvirt "$USER"
```

Log out and back in.

Verify the display before creating VMs.

## Server VM

Multipass is easiest for servers.

### 1. Launch

```bash
multipass launch 26.04 --name atelier-server --cpus 2 --memory 4G --disk 30G
```

If the image name fails:

```bash
multipass find
```

### 2. Enter

```bash
multipass shell atelier-server
```

### 3. Snapshot

```bash
multipass snapshot atelier-server --name fresh --restart
```

## Desktop VM

Use virt-manager.

1. Open Virtual Machine Manager.
2. Download the Ubuntu 26.04 Desktop ISO.
3. Create a VM from the ISO.

Use:

- 4 CPUs
- 8 GB RAM
- 60 GB disk
- Virtio video
- 3D acceleration

Take a snapshot named `fresh`.

Use VM → Snapshots → Add.

## Run the test

Run these inside the VM.

Use the profile matching the VM.

### 1. Prepare

```bash
sudo apt update
sudo apt install -y git curl
```

### 2. Install mise

```bash
curl https://mise.run | sh
exec "$SHELL" -l
```

### 3. Bootstrap

```bash
mise -E work-server bootstrap \
  --from https://github.com/hurshb50/atelier.git \
  --from-dir ~/.dotfiles \
  --yes
```

### 4. Reboot

Reboot for the Docker group.

```bash
sudo reboot
```

Reconnect to the VM.

Desktop: reopen the console.

```bash
multipass shell atelier-server
```

### 5. Check

```bash
cd ~/.dotfiles
MISE_ENV=work-server mise run doctor
```

### 6. Manual checks

- Sign in to 1Password
- Run `setup-auth`
- Run `setup-jira` on work
- Sign in to Brave
- Open Zed

Desktop checks apply to desktops only.

### 7. Repeat

Start with `work-server`.

Then run `work-desktop`.

Use the matching profile in every command.

Revert before each profile:

```bash
multipass stop atelier-server
multipass restore atelier-server.fresh
multipass start atelier-server
multipass shell atelier-server
```

Personal profiles reuse the same scripts.

## Troubleshooting

### One monitor after reboot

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
sudo apt install linux-modules-nvidia-595-open-generic-hwe-26.04
sudo reboot
```

Replace `595` with your driver version.

If the screen is unusable:

1. Reboot.
2. Open GRUB.
3. Choose Advanced options.
4. Boot the previous kernel.
5. Run the fix.
6. Reboot.

### Multipass image missing

```bash
multipass find
```

Use the listed Ubuntu name.

## Cleanup

Stop and delete VMs when done.

Deletion is permanent.

### Multipass snapshots

Snapshots consume disk.

```bash
multipass stop atelier-server
multipass snapshots
multipass delete atelier-server.fresh
multipass purge
```

### Multipass VM

```bash
multipass stop atelier-server
multipass delete atelier-server
multipass purge
```

### libvirt VM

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

### GNOME Boxes

Images live here:

```bash
ls ~/.local/share/gnome-boxes/images
```

Delete the VM in the app.

### ISOs

```bash
rm ~/Downloads/ubuntu-26.04-*.iso
```

### Check space

```bash
sudo du -sh /var/lib/libvirt/images /var/snap/multipass
df -h /
multipass list
virsh list --all
```

### Cloud VMs

Delete the instance and volumes.
