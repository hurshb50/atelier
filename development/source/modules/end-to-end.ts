const PROFILES = ["personal-desktop", "personal-server", "work-desktop", "work-server"];
const DESKTOP_PROFILES = new Set(["personal-desktop", "work-desktop"]);
const WORK_PROFILES = new Set(["work-desktop", "work-server"]);
const ADDRESS_PATTERN = /ipv4\s+(\d{1,3}(?:\.\d{1,3}){3})\//u;

const DESKTOP_CHECKLIST = [
    "GNOME settings persisted after reboot: dark theme, accent color, dock, and keyboard options.",
    "Fonts render correctly: Comic Code and Nerd Font symbols.",
    "Wallpaper appears in both light and dark modes.",
    "Zed launches with expected settings and keymap.",
    "Brave launches with expected policies and extensions.",
    "Shell opens with expected prompt, completion, and aliases.",
    "1Password app is signed in, with command-line interface and SSH agent enabled.",
    "GitHub authentication works: `ssh -T git@github.com` and `gh auth status`.",
];

const SERVER_CHECKLIST = [
    "Shell opens with expected prompt, completion, and aliases after reboot.",
    "1Password command-line interface sign-in works.",
    "GitHub authentication works: `ssh -T git@github.com` and `gh auth status`.",
];

const JIRA_ITEM = "Jira setup works with `mise run setup-jira`.";
const DESKTOP_SECURE_SHELL_ITEM = "Secure Shell works for GitHub and configured hosts.";
const SERVER_SECURE_SHELL_ITEM = "Secure Shell keys work for GitHub and configured hosts.";

/**
 * Builds a libvirt domain configuration for a disposable overlay.
 *
 * @param options - Domain name and overlay path.
 *
 * @returns Libvirt domain XML.
 *
 * @example
 * const configuration = buildDesktopDomainConfiguration({ name: "atelier-e2e", overlayPath: "/tmp/overlay.qcow2" });
 */
function buildDesktopDomainConfiguration(options: DesktopDomainOptions): string {
    const name = escapeXml(options.name);
    const overlayPath = escapeXml(options.overlayPath);

    return `<domain type="kvm">
  <name>${name}</name>
  <memory unit="GiB">4</memory>
  <vcpu>2</vcpu>
  <os>
    <type arch="x86_64">hvm</type>
    <boot dev="hd"/>
  </os>
  <features>
    <acpi/>
    <apic/>
  </features>
  <cpu mode="host-passthrough" check="none"/>
  <clock offset="utc"/>
  <on_poweroff>destroy</on_poweroff>
  <on_reboot>restart</on_reboot>
  <on_crash>destroy</on_crash>
  <devices>
    <disk type="file" device="disk">
      <driver name="qemu" type="qcow2"/>
      <source file="${overlayPath}"/>
      <target dev="vda" bus="virtio"/>
    </disk>
    <interface type="network">
      <source network="default"/>
      <model type="virtio"/>
    </interface>
    <serial type="pty">
      <target port="0"/>
    </serial>
    <console type="pty">
      <target type="serial" port="0"/>
    </console>
    <graphics type="spice" autoport="yes">
      <listen type="address" address="127.0.0.1"/>
    </graphics>
    <video>
      <model type="qxl"/>
    </video>
  </devices>
</domain>`;
}

/**
 * Lists manual checklist items for a profile.
 *
 * @param profile - Active profile.
 *
 * @returns Profile-specific checklist items.
 *
 * @example
 * const items = checklistFor("work-desktop");
 */
function checklistFor(profile: string): Array<string> {
    const isDesktop = DESKTOP_PROFILES.has(profile);
    const isWork = WORK_PROFILES.has(profile);
    const base = isDesktop ? DESKTOP_CHECKLIST : SERVER_CHECKLIST;
    const jiraItems = isWork ? [JIRA_ITEM] : [];
    const secureShellItem = isDesktop ? DESKTOP_SECURE_SHELL_ITEM : SERVER_SECURE_SHELL_ITEM;

    return [...base, ...jiraItems, secureShellItem];
}

/**
 * Escapes XML text.
 *
 * @param value - Text to escape.
 *
 * @returns Escaped text.
 *
 * @example
 * const escaped = escapeXml("a&b");
 */
function escapeXml(value: string): string {
    return value
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll('"', "&quot;")
        .replaceAll("'", "&apos;");
}

/**
 * Checks whether a profile is a desktop profile.
 *
 * @param profile - Active profile.
 *
 * @returns Whether the profile is a desktop profile.
 *
 * @example
 * const desktop = isDesktopProfile("work-desktop");
 */
function isDesktopProfile(profile: string): boolean {
    return DESKTOP_PROFILES.has(profile);
}

/**
 * Parses an IPv4 address from libvirt `domifaddr` output.
 *
 * @param output - Command output.
 *
 * @returns IPv4 address, or null when absent.
 *
 * @example
 * const address = parseVirtualMachineAddress(" vnet0 52:54:00:00:00:01 ipv4 192.168.122.10/24");
 */
function parseVirtualMachineAddress(output: string): null | string {
    const match = ADDRESS_PATTERN.exec(output);
    const address = match?.[1] ?? null;

    return address;
}

interface DesktopDomainOptions {
    /** Domain name. */
    name: string;
    /** Overlay disk path. */
    overlayPath: string;
}

export { buildDesktopDomainConfiguration, checklistFor, isDesktopProfile, parseVirtualMachineAddress, PROFILES };
