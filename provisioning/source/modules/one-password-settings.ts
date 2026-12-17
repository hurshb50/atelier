import { createHash } from "node:crypto";

const AUTH_TAGS_KEY = "authTags";
const SETTINGS_VERSION = 1;

const REQUIRED_SETTINGS: Record<string, unknown> = {
    "developers.cliSharedLockState.enabled": true,
    "developers.experience.enabled": true,
    "sshAgent.enabled": true,
};

/**
 * Applies one required setting.
 *
 * @param settings - Settings object to update.
 * @param key - Setting key.
 * @param value - Required value.
 *
 * @returns Whether the setting changed.
 *
 * @example
 * const changed = applyRequiredSetting({}, "sshAgent.enabled", true);
 */
function applyRequiredSetting(settings: Record<string, unknown>, key: string, value: unknown): boolean {
    const matches = settings[key] === value;
    const differs = !matches;

    if (differs) {
        settings[key] = value;

        return true;
    }

    return false;
}

/**
 * Builds an auth tag for one setting.
 *
 * @param key - Setting key.
 * @param value - Required value.
 *
 * @returns Base64 auth tag.
 *
 * @example
 * const tag = buildAuthTag("sshAgent.enabled", true);
 */
function buildAuthTag(key: string, value: unknown): string {
    const serialized = String(value);
    const input = `${key}=${serialized}`;
    const hash = createHash("sha256");
    hash.update(input);
    const tag = hash.digest("base64");

    return tag;
}

/**
 * Ensures an auth tag exists for one setting.
 *
 * @param tags - Auth tags object to update.
 * @param key - Setting key.
 * @param value - Required value.
 *
 * @returns Whether the auth tag changed.
 *
 * @example
 * const changed = ensureAuthTag({}, "sshAgent.enabled", true);
 */
function ensureAuthTag(tags: Record<string, unknown>, key: string, value: unknown): boolean {
    const existingTag = tags[key];
    const hasTag = typeof existingTag === "string" && existingTag !== "";
    const missing = !hasTag;

    if (missing) {
        tags[key] = buildAuthTag(key, value);

        return true;
    }

    return false;
}

/**
 * Checks whether a value is a plain object.
 *
 * @param value - Value to inspect.
 *
 * @returns Whether the value is a plain object.
 *
 * @example
 * const object = isRecord({});
 */
function isRecord(value: unknown): value is Record<string, unknown> {
    const object = typeof value === "object";
    const present = value !== null;
    const plain = !Array.isArray(value);

    return object && present && plain;
}

/**
 * Merges required 1Password developer settings into existing settings.
 *
 * @param current - Existing settings, or null.
 *
 * @returns Updated settings and whether they changed.
 *
 * @example
 * const result = mergeOnePasswordSettings(null);
 */
function mergeOnePasswordSettings(current: null | Record<string, unknown>): SettingsResult {
    const base = current ?? {};

    const settings: Record<string, unknown> = {
        ...base,
        version: SETTINGS_VERSION,
    };

    let changed = current === null;
    const tags = readAuthTags(settings[AUTH_TAGS_KEY]);
    const entries = Object.entries(REQUIRED_SETTINGS);

    for (const [key, value] of entries) {
        const settingChanged = applyRequiredSetting(settings, key, value);
        const tagChanged = ensureAuthTag(tags, key, value);
        changed ||= settingChanged || tagChanged;
    }

    settings[AUTH_TAGS_KEY] = tags;

    return {
        changed,
        settings,
    };
}

/**
 * Copies existing auth tags.
 *
 * @param value - Existing auth tags value.
 *
 * @returns Auth tags object.
 *
 * @example
 * const tags = readAuthTags({});
 */
function readAuthTags(value: unknown): Record<string, unknown> {
    const valid = isRecord(value);
    const invalid = !valid;

    if (invalid) {
        return {};
    }

    return { ...value };
}

interface SettingsResult {
    /** Whether settings changed. */
    changed: boolean;
    /** Merged settings. */
    settings: Record<string, unknown>;
}

export { isRecord, mergeOnePasswordSettings };
