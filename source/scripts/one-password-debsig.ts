#!/usr/bin/env bun

import { join, resolve } from "node:path";

import { readArgs } from "../modules/args.ts";
import { runOrExit } from "../modules/command.ts";

const DIRECTORY_MODE = "0755";
const FILE_MODE = "0644";
const POLICY_DIR = "/etc/debsig/policies/AC2D62742012EA22";
const KEYRING_DIR = "/usr/share/debsig/keyrings/AC2D62742012EA22";

/**
 * Installs the 1Password debsig policy and keyring.
 *
 * @example
 * await main();
 */
async function main(): Promise<void> {
    const args = readArgs();
    const root = resolveRoot(args);
    const policySource = join(root, "assets/common/policies/one-password/1password.pol");
    const keyringSource = join(root, "assets/common/policies/one-password/debsig.gpg");
    const policyTarget = join(POLICY_DIR, "1password.pol");
    const keyringTarget = join(KEYRING_DIR, "debsig.gpg");

    await runOrExit({
        args: ["sudo", "install", "-d", "-m", DIRECTORY_MODE, POLICY_DIR, KEYRING_DIR],
    });

    await runOrExit({
        args: ["sudo", "install", "-m", FILE_MODE, policySource, policyTarget],
    });

    await runOrExit({
        args: ["sudo", "install", "-m", FILE_MODE, keyringSource, keyringTarget],
    });
}

/**
 * Resolves the repository root from arguments or the script location.
 *
 * @param args - Command-line arguments.
 *
 * @returns Absolute repository root.
 *
 * @example
 * const root = resolveRoot(["/home/user/.dotfiles"]);
 */
function resolveRoot(args: Array<string>): string {
    const [root = ""] = args;
    const hasRoot = root !== "";

    if (hasRoot) {
        return root;
    }

    return resolve(import.meta.dir, "../..");
}

await main();
