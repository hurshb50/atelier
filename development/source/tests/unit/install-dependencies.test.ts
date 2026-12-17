import { describe, expect, it } from "bun:test";
import { tmpdir } from "node:os";
import { join } from "node:path";

import {
    BASE_BUILDER_NAME,
    buildAutoinstallConfiguration,
    buildBaseVirtualMachineArguments,
    DEVELOPMENT_HOST_PACKAGES,
} from "../../modules/install-dependencies.ts";

const AUTHORIZED_KEY = "ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAITestKey tester@example";

describe("install-dependencies helpers", () => {
    it("builds an autoinstall configuration", () => {
        const configuration = buildAutoinstallConfiguration({
            authorizedKey: `  ${AUTHORIZED_KEY}  `,
        });

        expect(configuration).toContain("#cloud-config");
        expect(configuration).toContain("autoinstall:");
        expect(configuration).toContain("username: tester");
        expect(configuration).toContain("install-server: true");
        expect(configuration).toContain(AUTHORIZED_KEY);
        expect(configuration).toContain("NOPASSWD:ALL");
        expect(configuration).toContain("AutomaticLogin=tester");
        expect(configuration).toContain("gnome-initial-setup-done");
        expect(configuration).toContain("shutdown: poweroff");
        expect(configuration).not.toContain("  ssh-ed25519");
    });

    it("builds desktop base virtual machine arguments", () => {
        const temporaryDirectory = tmpdir();
        const baseImagePath = join(temporaryDirectory, "base.qcow2");
        const imagePath = join(temporaryDirectory, "ubuntu.iso");
        const seedPath = join(temporaryDirectory, "seed.iso");

        const commandArguments = buildBaseVirtualMachineArguments({
            baseImagePath,
            imagePath,
            seedPath,
        });

        expect(commandArguments).toContain("virt-install");
        expect(commandArguments).toContain(BASE_BUILDER_NAME);
        expect(commandArguments).toContain("detect=on,name=linux2024");
        expect(commandArguments).toContain(`path=${baseImagePath},size=40,format=qcow2,bus=virtio`);
        expect(commandArguments).toContain(`${imagePath},kernel=/casper/vmlinuz,initrd=/casper/initrd`);
        expect(commandArguments).toContain("autoinstall");
        expect(commandArguments).toContain(`path=${seedPath},device=cdrom,readonly=on`);
    });

    it("includes host packages", () => {
        expect(DEVELOPMENT_HOST_PACKAGES).toContain("acl");
        expect(DEVELOPMENT_HOST_PACKAGES).toContain("cloud-image-utils");
        expect(DEVELOPMENT_HOST_PACKAGES).toContain("qemu-system-modules-spice");
        expect(DEVELOPMENT_HOST_PACKAGES).toContain("qemu-system-x86");
        expect(DEVELOPMENT_HOST_PACKAGES).toContain("virtinst");
    });
});
