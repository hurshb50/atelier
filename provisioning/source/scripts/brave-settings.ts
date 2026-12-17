#!/usr/bin/env bun

import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { dirname, join } from "node:path";

import { isRecord, mergeBravePreferences } from "../modules/brave-settings.ts";
import { pathExists } from "../modules/files.ts";

const HOME_DIRECTORY = homedir();
const BRAVE_DIRECTORY = join(HOME_DIRECTORY, ".config/BraveSoftware/Brave-Browser");
const DEFAULT_PROFILE = "Default";
const JSON_INDENTATION = 2;
const PREFERENCES_NAME = "Preferences";
const PREFERENCES_PERMISSIONS = 0o600;

/**
 * Applies required Brave profile preferences.
 *
 * @example
 * await main();
 */
async function main(): Promise<void> {
    const paths = await preferencePaths();
    const updates = paths.map(async (path) => updatePreferencesFile(path));
    await Promise.all(updates);
}

/**
 * Parses JSON text.
 *
 * @param text - JSON text.
 *
 * @returns Parsed value, or undefined.
 *
 * @example
 * const value = parseJson("{}");
 */
function parseJson(text: string): unknown {
    try {
        const parsed: unknown = JSON.parse(text);

        return parsed;
    } catch {
        return undefined;
    }
}

/**
 * Parses existing Brave preferences.
 *
 * @param text - JSON text.
 *
 * @returns Parsed preferences, or null when invalid.
 *
 * @example
 * const preferences = parsePreferences("{}");
 */
function parsePreferences(text: string): null | Record<string, unknown> {
    const parsed = parseJson(text);
    const valid = isRecord(parsed);
    const invalid = !valid;

    if (invalid) {
        return null;
    }

    return parsed;
}

/**
 * Finds Brave profile preferences files.
 *
 * @returns Preferences file paths.
 *
 * @example
 * const paths = await preferencePaths();
 */
async function preferencePaths(): Promise<Array<string>> {
    const directoryExists = await pathExists(BRAVE_DIRECTORY);
    const directoryMissing = !directoryExists;
    const defaultPath = join(BRAVE_DIRECTORY, DEFAULT_PROFILE, PREFERENCES_NAME);

    if (directoryMissing) {
        return [defaultPath];
    }

    const entries = await readdir(BRAVE_DIRECTORY, { withFileTypes: true });
    const directories = entries.filter((entry) => entry.isDirectory());

    const checks = directories.map(async (entry) => {
        const path = join(BRAVE_DIRECTORY, entry.name, PREFERENCES_NAME);
        const exists = await pathExists(path);

        return exists ? path : null;
    });

    const results = await Promise.all(checks);
    const paths = results.filter((path) => path !== null);
    const hasPaths = paths.length > 0;

    if (hasPaths) {
        return paths;
    }

    return [defaultPath];
}

/**
 * Reads existing Brave preferences.
 *
 * @param path - Preferences file path.
 *
 * @returns Existing preferences, or null when missing or invalid.
 *
 * @example
 * const preferences = await readPreferences("/tmp/Preferences");
 */
async function readPreferences(path: string): Promise<null | Record<string, unknown>> {
    const exists = await pathExists(path);
    const missing = !exists;

    if (missing) {
        return null;
    }

    const text = await readFile(path, "utf8");

    return parsePreferences(text);
}

/**
 * Updates one Brave preferences file.
 *
 * @param path - Preferences file path.
 *
 * @example
 * await updatePreferencesFile("/tmp/Preferences");
 */
async function updatePreferencesFile(path: string): Promise<void> {
    const current = await readPreferences(path);
    const result = mergeBravePreferences(current);
    const unchanged = !result.changed;

    if (unchanged) {
        return;
    }

    const directory = dirname(path);
    await mkdir(directory, { recursive: true });
    const text = `${JSON.stringify(result.settings, null, JSON_INDENTATION)}\n`;
    await writeFile(path, text, { mode: PREFERENCES_PERMISSIONS });
}

const isMain = Bun.main === import.meta.path;

if (isMain) {
    await main();
}
