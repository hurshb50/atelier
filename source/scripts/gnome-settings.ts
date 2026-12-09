#!/usr/bin/env bun

import { homedir, userInfo } from "node:os";
import { join } from "node:path";

import { runCommand } from "../modules/command.ts";
import { isSocket, pathExists } from "../modules/files.ts";
import { writeStdout } from "../modules/log.ts";

const HOME = homedir();
const WALLPAPER = `file://${HOME}/.local/share/backgrounds/horizontal-wallpaper.jpeg`;
const YARU_THEME_PATH = "/usr/share/themes/Yaru-sage-dark";

const THEME_SETTINGS: Array<GnomeSetting> = [
    {
        key: "gtk-theme",
        schema: "org.gnome.desktop.interface",
        value: "'Yaru-sage-dark'",
    },
    {
        key: "icon-theme",
        schema: "org.gnome.desktop.interface",
        value: "'Yaru-sage-dark'",
    },
];

const SETTINGS: Array<GnomeSetting> = [
    {
        key: "accent-color",
        schema: "org.gnome.desktop.interface",
        value: "'slate'",
    },
    {
        key: "clock-format",
        schema: "org.gnome.desktop.interface",
        value: "'24h'",
    },
    {
        key: "clock-show-seconds",
        schema: "org.gnome.desktop.interface",
        value: "false",
    },
    {
        key: "color-scheme",
        schema: "org.gnome.desktop.interface",
        value: "'prefer-dark'",
    },
    {
        key: "cursor-theme",
        schema: "org.gnome.desktop.interface",
        value: "'Yaru'",
    },
    {
        key: "font-name",
        schema: "org.gnome.desktop.interface",
        value: "'Ubuntu Sans 11'",
    },
    {
        key: "monospace-font-name",
        schema: "org.gnome.desktop.interface",
        value: "'Ubuntu Sans Mono 11'",
    },
    {
        key: "show-battery-percentage",
        schema: "org.gnome.desktop.interface",
        value: "false",
    },
    {
        key: "picture-options",
        schema: "org.gnome.desktop.background",
        value: "'zoom'",
    },
    {
        key: "picture-uri",
        schema: "org.gnome.desktop.background",
        value: `'${WALLPAPER}'`,
    },
    {
        key: "picture-uri-dark",
        schema: "org.gnome.desktop.background",
        value: `'${WALLPAPER}'`,
    },
    {
        key: "xkb-options",
        schema: "org.gnome.desktop.input-sources",
        value: "['caps:swapescape']",
    },
    {
        key: "autohide",
        schema: "org.gnome.shell.extensions.dash-to-dock",
        value: "true",
    },
    {
        key: "autohide-in-fullscreen",
        schema: "org.gnome.shell.extensions.dash-to-dock",
        value: "false",
    },
    {
        key: "background-opacity",
        schema: "org.gnome.shell.extensions.dash-to-dock",
        value: "0.8",
    },
    {
        key: "click-action",
        schema: "org.gnome.shell.extensions.dash-to-dock",
        value: "'focus-or-appspread'",
    },
    {
        key: "dash-max-icon-size",
        schema: "org.gnome.shell.extensions.dash-to-dock",
        value: "48",
    },
    {
        key: "dock-fixed",
        schema: "org.gnome.shell.extensions.dash-to-dock",
        value: "false",
    },
    {
        key: "dock-position",
        schema: "org.gnome.shell.extensions.dash-to-dock",
        value: "'BOTTOM'",
    },
    {
        key: "extend-height",
        schema: "org.gnome.shell.extensions.dash-to-dock",
        value: "false",
    },
    {
        key: "hot-keys",
        schema: "org.gnome.shell.extensions.dash-to-dock",
        value: "true",
    },
    {
        key: "icon-size-fixed",
        schema: "org.gnome.shell.extensions.dash-to-dock",
        value: "true",
    },
    {
        key: "isolate-locations",
        schema: "org.gnome.shell.extensions.dash-to-dock",
        value: "true",
    },
    {
        key: "isolate-monitors",
        schema: "org.gnome.shell.extensions.dash-to-dock",
        value: "false",
    },
    {
        key: "isolate-workspaces",
        schema: "org.gnome.shell.extensions.dash-to-dock",
        value: "false",
    },
    {
        key: "middle-click-action",
        schema: "org.gnome.shell.extensions.dash-to-dock",
        value: "'launch'",
    },
    {
        key: "multi-monitor",
        schema: "org.gnome.shell.extensions.dash-to-dock",
        value: "false",
    },
    {
        key: "preferred-monitor",
        schema: "org.gnome.shell.extensions.dash-to-dock",
        value: "-2",
    },
    {
        key: "preferred-monitor-by-connector",
        schema: "org.gnome.shell.extensions.dash-to-dock",
        value: "'primary'",
    },
    {
        key: "running-indicator-dominant-color",
        schema: "org.gnome.shell.extensions.dash-to-dock",
        value: "false",
    },
    {
        key: "running-indicator-style",
        schema: "org.gnome.shell.extensions.dash-to-dock",
        value: "'DOTS'",
    },
    {
        key: "scroll-action",
        schema: "org.gnome.shell.extensions.dash-to-dock",
        value: "'switch-workspace'",
    },
    {
        key: "scroll-switch-workspace",
        schema: "org.gnome.shell.extensions.dash-to-dock",
        value: "true",
    },
    {
        key: "shift-click-action",
        schema: "org.gnome.shell.extensions.dash-to-dock",
        value: "'launch'",
    },
    {
        key: "shift-middle-click-action",
        schema: "org.gnome.shell.extensions.dash-to-dock",
        value: "'minimize'",
    },
    {
        key: "show-mounts",
        schema: "org.gnome.shell.extensions.dash-to-dock",
        value: "false",
    },
    {
        key: "show-mounts-network",
        schema: "org.gnome.shell.extensions.dash-to-dock",
        value: "false",
    },
    {
        key: "show-mounts-only-mounted",
        schema: "org.gnome.shell.extensions.dash-to-dock",
        value: "true",
    },
    {
        key: "show-trash",
        schema: "org.gnome.shell.extensions.dash-to-dock",
        value: "false",
    },
    {
        key: "transparency-mode",
        schema: "org.gnome.shell.extensions.dash-to-dock",
        value: "'DEFAULT'",
    },
    {
        key: "workspace-agnostic-urgent-windows",
        schema: "org.gnome.shell.extensions.dash-to-dock",
        value: "true",
    },
    {
        key: "accel-profile",
        schema: "org.gnome.desktop.peripherals.touchpad",
        value: "'default'",
    },
    {
        key: "disable-while-typing",
        schema: "org.gnome.desktop.peripherals.touchpad",
        value: "true",
    },
    {
        key: "disable-while-typing-timeout",
        schema: "org.gnome.desktop.peripherals.touchpad",
        value: "500",
    },
    {
        key: "natural-scroll",
        schema: "org.gnome.desktop.peripherals.touchpad",
        value: "true",
    },
    {
        key: "speed",
        schema: "org.gnome.desktop.peripherals.touchpad",
        value: "0.0",
    },
    {
        key: "tap-to-click",
        schema: "org.gnome.desktop.peripherals.touchpad",
        value: "true",
    },
    {
        key: "accel-profile",
        schema: "org.gnome.desktop.peripherals.mouse",
        value: "'default'",
    },
    {
        key: "natural-scroll",
        schema: "org.gnome.desktop.peripherals.mouse",
        value: "false",
    },
    {
        key: "speed",
        schema: "org.gnome.desktop.peripherals.mouse",
        value: "0.0",
    },
    {
        key: "action-double-click-titlebar",
        schema: "org.gnome.desktop.wm.preferences",
        value: "'toggle-maximize'",
    },
    {
        key: "action-middle-click-titlebar",
        schema: "org.gnome.desktop.wm.preferences",
        value: "'lower'",
    },
    {
        key: "action-right-click-titlebar",
        schema: "org.gnome.desktop.wm.preferences",
        value: "'menu'",
    },
    {
        key: "button-layout",
        schema: "org.gnome.desktop.wm.preferences",
        value: "':minimize,maximize,close'",
    },
    {
        key: "focus-mode",
        schema: "org.gnome.desktop.wm.preferences",
        value: "'click'",
    },
    {
        key: "dynamic-workspaces",
        schema: "org.gnome.mutter",
        value: "false",
    },
    {
        key: "experimental-features",
        schema: "org.gnome.mutter",
        value: "['scale-monitor-framebuffer', 'xwayland-native-scaling']",
    },
    {
        key: "idle-delay",
        schema: "org.gnome.desktop.session",
        value: "300",
    },
    {
        key: "lock-delay",
        schema: "org.gnome.desktop.screensaver",
        value: "0",
    },
    {
        key: "show-weekdate",
        schema: "org.gnome.desktop.calendar",
        value: "false",
    },
    {
        key: "show-banners",
        schema: "org.gnome.desktop.notifications",
        value: "true",
    },
    {
        key: "event-sounds",
        schema: "org.gnome.desktop.sound",
        value: "true",
    },
    {
        key: "input-feedback-sounds",
        schema: "org.gnome.desktop.sound",
        value: "true",
    },
    {
        key: "show-home",
        schema: "org.gnome.shell.extensions.ding",
        value: "false",
    },
    {
        key: "show-trash",
        schema: "org.gnome.shell.extensions.ding",
        value: "false",
    },
    {
        key: "start-corner",
        schema: "org.gnome.shell.extensions.ding",
        value: "'bottom-right'",
    },
];

/**
 * Applies settings one at a time.
 *
 * @param settings - Settings to apply.
 *
 * @example
 * await applySettings(SETTINGS);
 */
async function applySettings(settings: Array<GnomeSetting>): Promise<void> {
    const [setting, ...remaining] = settings;
    const exhausted = setting === undefined;

    if (exhausted) {
        return;
    }

    await setKey(setting);
    await applySettings(remaining);
}

/**
 * Checks whether a D-Bus session is available.
 *
 * @returns True when a session bus address or socket exists.
 *
 * @example
 * const session = await hasSession();
 */
async function hasSession(): Promise<boolean> {
    const address = process.env.DBUS_SESSION_BUS_ADDRESS ?? "";
    const hasAddress = address !== "";
    const runtimeDir = process.env.XDG_RUNTIME_DIR ?? `/run/user/${userInfo().uid}`;
    const socketPath = join(runtimeDir, "bus");
    const socketPresent = await isSocket(socketPath);

    return hasAddress || socketPresent;
}

/**
 * Applies GNOME settings when a D-Bus session is available.
 *
 * @example
 * await main();
 */
async function main(): Promise<void> {
    const session = await hasSession();
    const missing = !session;

    if (missing) {
        writeStdout("No D-Bus session; skipping GNOME settings.");
        return;
    }

    await applySettings(SETTINGS);
    const hasTheme = await pathExists(YARU_THEME_PATH);

    if (hasTheme) {
        await applySettings(THEME_SETTINGS);
    }
}

/**
 * Applies one setting when the schema and key exist.
 *
 * @param setting - Setting to apply.
 *
 * @example
 * await setKey({ key: "accent-color", schema: "org.gnome.desktop.interface", value: "'slate'" });
 */
async function setKey(setting: GnomeSetting): Promise<void> {
    const schemas = await runCommand({
        args: ["gsettings", "list-schemas"],
    });

    const schemaLines = schemas.stdout.split("\n");
    const hasSchema = schemaLines.includes(setting.schema);
    const schemaMissing = !hasSchema;

    if (schemaMissing) {
        return;
    }

    const keys = await runCommand({
        args: ["gsettings", "list-keys", setting.schema],
    });

    const keyLines = keys.stdout.split("\n");
    const hasKey = keyLines.includes(setting.key);
    const keyMissing = !hasKey;

    if (keyMissing) {
        return;
    }

    await runCommand({
        args: ["gsettings", "set", setting.schema, setting.key, setting.value],
    });
}

interface GnomeSetting {
    /** GSettings key. */
    key: string;
    /** GSettings schema. */
    schema: string;
    /** Serialized value. */
    value: string;
}

await main();
