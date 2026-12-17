#!/usr/bin/env bun

import { homedir } from "node:os";

import { runCommand } from "../modules/command.ts";
import { pathExists } from "../modules/files.ts";
import { hasSession } from "../modules/session.ts";

const HOME = homedir();
const WALLPAPER = `file://${HOME}/.local/share/backgrounds/horizontal-wallpaper.jpeg`;
const YARU_THEME_PATH = "/usr/share/themes/Yaru-sage-dark";
const keyCache = new Map<string, Set<string>>();
let schemaCache: Set<string> | undefined;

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
        key: "clock-show-date",
        schema: "org.gnome.desktop.interface",
        value: "false",
    },
    {
        key: "clock-show-seconds",
        schema: "org.gnome.desktop.interface",
        value: "false",
    },
    {
        key: "clock-show-weekday",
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
        key: "favorite-apps",
        schema: "org.gnome.shell",
        value: "[]",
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
 * Lists keys for one schema once per process.
 *
 * @param schema - GSettings schema name.
 *
 * @returns Available key names.
 *
 * @example
 * const keys = await listKeys("org.gnome.desktop.interface");
 */
async function listKeys(schema: string): Promise<Set<string>> {
    const cached = keyCache.get(schema);
    const hasCache = cached !== undefined;

    if (hasCache) {
        return cached;
    }

    const result = await runCommand({
        commandArguments: ["gsettings", "list-keys", schema],
    });

    const lines = result.stdout.split("\n");
    const keys = new Set(lines);
    keyCache.set(schema, keys);

    return keys;
}

/**
 * Lists GNOME schemas once per process.
 *
 * @returns Available schema names.
 *
 * @example
 * const schemas = await listSchemas();
 */
async function listSchemas(): Promise<Set<string>> {
    const cached = schemaCache;
    const hasCache = cached !== undefined;

    if (hasCache) {
        return cached;
    }

    const result = await runCommand({
        commandArguments: ["gsettings", "list-schemas"],
    });

    const lines = result.stdout.split("\n");
    const schemas = new Set(lines);
    schemaCache = schemas;

    return schemas;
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
    const schemas = await listSchemas();
    const hasSchema = schemas.has(setting.schema);
    const schemaMissing = !hasSchema;

    if (schemaMissing) {
        return;
    }

    const keys = await listKeys(setting.schema);
    const hasKey = keys.has(setting.key);
    const keyMissing = !hasKey;

    if (keyMissing) {
        return;
    }

    await runCommand({
        commandArguments: ["gsettings", "set", setting.schema, setting.key, setting.value],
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
