import { describe, expect, it } from "bun:test";
import { join } from "node:path";

import {
    buildDesktopDomainConfiguration,
    checklistFor,
    isDesktopProfile,
    parseVirtualMachineAddress,
    PROFILES,
} from "../../modules/end-to-end.ts";

describe("end-to-end helpers", () => {
    it("recognizes desktop profiles", () => {
        const personalDesktop = isDesktopProfile("personal-desktop");
        const workDesktop = isDesktopProfile("work-desktop");
        const personalServer = isDesktopProfile("personal-server");
        const workServer = isDesktopProfile("work-server");
        expect(personalDesktop).toBe(true);
        expect(workDesktop).toBe(true);
        expect(personalServer).toBe(false);
        expect(workServer).toBe(false);
    });

    it("defines exactly four profiles", () => {
        expect(PROFILES).toEqual(["personal-desktop", "personal-server", "work-desktop", "work-server"]);
    });

    it("builds desktop checklist items", () => {
        const items = checklistFor("work-desktop");
        const combined = items.join("\n");
        expect(items).toContain("Fonts render correctly: Comic Code and Nerd Font symbols.");
        expect(combined).toContain("GNOME settings");
        expect(combined).toContain("Wallpaper");
        expect(combined).toContain("Zed");
        expect(combined).toContain("Brave");
        expect(combined).toContain("Jira");
        expect(combined).toContain("Secure Shell");
        expect(combined).toContain("reboot");
    });

    it("omits Jira from personal checklists", () => {
        const desktopItems = checklistFor("personal-desktop");
        const serverItems = checklistFor("personal-server");
        const desktop = desktopItems.join("\n");
        const server = serverItems.join("\n");
        expect(desktop).not.toContain("Jira");
        expect(server).not.toContain("Jira");
    });

    it("builds server checklist items", () => {
        const items = checklistFor("work-server");
        const combined = items.join("\n");
        expect(combined).toContain("Shell");
        expect(combined).toContain("1Password");
        expect(combined).toContain("GitHub");
        expect(combined).toContain("Jira");
        expect(combined).toContain("reboot");
    });

    it("parses a libvirt IPv4 address", () => {
        const address = [192, 168, 122, 42].join(".");
        const output = ` vnet0      52:54:00:11:22:33    ipv4         ${address}/24`;
        const parsed = parseVirtualMachineAddress(output);
        expect(parsed).toBe(address);
    });

    it("returns null when the address is missing", () => {
        const parsed = parseVirtualMachineAddress(" vnet0      no address");
        expect(parsed).toBeNull();
    });

    it("builds a domain configuration with an overlay", () => {
        const overlayPath = join("virtual-machines", "overlay&test.qcow2");

        const configuration = buildDesktopDomainConfiguration({
            name: "atelier-e2e-work-desktop",
            overlayPath,
        });

        expect(configuration).toContain("<name>atelier-e2e-work-desktop</name>");
        expect(configuration).toContain('<source file="virtual-machines/overlay&amp;test.qcow2"/>');
        expect(configuration).toContain('<source network="default"/>');
        expect(configuration).toContain('<graphics type="spice"');
    });
});
