#!/usr/bin/env bun

import { mkdir, readFile, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { dirname, join } from "node:path";

import { pathExists } from "../modules/files.ts";
import { isRecord, mergeOnePasswordSettings } from "../modules/one-password-settings.ts";

const HOME_DIRECTORY = homedir();
const JSON_INDENTATION = 2;
const SETTINGS_PERMISSIONS = 0o600;
const SETTINGS_PATH = join(HOME_DIRECTORY, ".config/1Password/settings/settings.json");

/**
 * Applies required 1Password developer settings.
 *
 * @example
 * await main();
 */
async function main(): Promise<void> {
    const current = await readSettings();
    const result = mergeOnePasswordSettings(current);
    const unchanged = !result.changed;

    if (unchanged) {
        return;
    }

    const directory = dirname(SETTINGS_PATH);
    await mkdir(directory, { recursive: true });
    const text = `${JSON.stringify(result.settings, null, JSON_INDENTATION)}\n`;
    await writeFile(SETTINGS_PATH, text, { mode: SETTINGS_PERMISSIONS });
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
 * Parses existing 1Password settings.
 *
 * @param text - JSON text.
 *
 * @returns Parsed settings, or null when invalid.
 *
 * @example
 * const settings = parseSettings("{}");
 */
function parseSettings(text: string): null | Record<string, unknown> {
    const parsed = parseJson(text);
    const valid = isRecord(parsed);
    const invalid = !valid;

    if (invalid) {
        return null;
    }

    return parsed;
}

/**
 * Reads existing 1Password settings.
 *
 * @returns Existing settings, or null when missing or invalid.
 *
 * @example
 * const settings = await readSettings();
 */
async function readSettings(): Promise<null | Record<string, unknown>> {
    const exists = await pathExists(SETTINGS_PATH);
    const missing = !exists;

    if (missing) {
        return null;
    }

    const text = await readFile(SETTINGS_PATH, "utf8");

    return parseSettings(text);
}

const isMain = Bun.main === import.meta.path;

if (isMain) {
    await main();
}
