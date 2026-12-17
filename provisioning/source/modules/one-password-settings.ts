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
    const entries = Object.entries(REQUIRED_SETTINGS);

    for (const [key, value] of entries) {
        const updated = applyRequiredSetting(settings, key, value);
        changed ||= updated;
    }

    return {
        changed,
        settings,
    };
}

interface SettingsResult {
    /** Whether settings changed. */
    changed: boolean;
    /** Merged settings. */
    settings: Record<string, unknown>;
}

export { isRecord, mergeOnePasswordSettings };
