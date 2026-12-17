const UNCOLLAPSED_WIDTH = 240;

/**
 * Applies one preference.
 *
 * @param section - Section object to update.
 * @param key - Preference key.
 * @param value - Required value.
 *
 * @returns Whether the preference changed.
 *
 * @example
 * const changed = applyPreference({}, "enabled", true);
 */
function applyPreference(section: Record<string, unknown>, key: string, value: unknown): boolean {
    const matches = section[key] === value;
    const differs = !matches;

    if (differs) {
        section[key] = value;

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
 * Merges required Brave vertical tab preferences into existing preferences.
 *
 * @param current - Existing preferences, or null.
 *
 * @returns Updated preferences and whether they changed.
 *
 * @example
 * const result = mergeBravePreferences(null);
 */
function mergeBravePreferences(current: null | Record<string, unknown>): PreferencesResult {
    const base = current ?? {};
    const settings: Record<string, unknown> = { ...base };
    let changed = current === null;
    const brave = readSection(settings, "brave");
    const tabs = readSection(brave, "tabs");
    const tabSearch = readSection(settings, "tab_search");
    const verticalTabs = readSection(settings, "vertical_tabs");
    const enabledChanged = applyPreference(tabs, "vertical_tabs_enabled", true);
    const toggleChanged = applyPreference(tabs, "vertical_tabs_show_toggle_button", false);
    const collapsedChanged = applyPreference(verticalTabs, "collapsed_state", false);
    const widthChanged = applyPreference(verticalTabs, "uncollapsed_width", UNCOLLAPSED_WIDTH);
    const addressBarChanged = applyPreference(brave, "location_bar_is_wide", true);
    const sidePanelChanged = applyPreference(brave, "show_side_panel_button", false);
    const tabSearchChanged = applyPreference(tabSearch, "pinned_to_tabstrip", false);
    const tabChanges = [enabledChanged, toggleChanged, collapsedChanged, widthChanged, sidePanelChanged];
    const hasTabChanges = tabChanges.some(Boolean);
    changed ||= hasTabChanges || addressBarChanged || tabSearchChanged;
    brave.tabs = tabs;
    settings.brave = brave;
    settings.tab_search = tabSearch;
    settings.vertical_tabs = verticalTabs;

    return {
        changed,
        settings,
    };
}

/**
 * Reads a nested settings section.
 *
 * @param settings - Settings object.
 * @param key - Section key.
 *
 * @returns Copied section.
 *
 * @example
 * const section = readSection({}, "brave");
 */
function readSection(settings: Record<string, unknown>, key: string): Record<string, unknown> {
    const value = settings[key];
    const valid = isRecord(value);
    const invalid = !valid;

    if (invalid) {
        return {};
    }

    return { ...value };
}

interface PreferencesResult {
    /** Whether preferences changed. */
    changed: boolean;
    /** Merged preferences. */
    settings: Record<string, unknown>;
}

export { isRecord, mergeBravePreferences };
