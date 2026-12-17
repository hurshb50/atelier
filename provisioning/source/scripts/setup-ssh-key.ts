#!/usr/bin/env bun

import { hostname } from "node:os";

import { readCommandArguments, wantsHelp } from "../modules/arguments.ts";
import { requireCommands, runOrExit } from "../modules/command.ts";
import { writeError, writeHeading, writeInfo, writeSuccess, writeUsage } from "../modules/terminal.ts";

const EXIT_FAILURE = 1;
const REQUIRED_COMMANDS = ["op"];

const USAGE = `Usage: setup-ssh-key [VAULT] [TITLE]

Create an Ed25519 SSH key in 1Password.

Arguments:
  VAULT       1Password vault; SSH_KEY_VAULT overrides it.
  TITLE       Item title; defaults to atelier-<hostname>.

Options:
  -h, --help  Show this help.`;

/**
 * Creates an SSH key item in 1Password.
 *
 * @param options - Item title and vault.
 *
 * @example
 * await createKey({ title: "atelier-host", vault: "Personal" });
 */
async function createKey(options: KeyOptions): Promise<void> {
    writeInfo("Creating SSH key in 1Password...");

    await runOrExit({
        commandArguments: [
            "op",
            "item",
            "create",
            "--category",
            "SSH Key",
            "--title",
            options.title,
            "--vault",
            options.vault,
            "--ssh-generate-key",
            "ed25519",
        ],
    });
}

/**
 * Runs the SSH key setup.
 *
 * @example
 * await main();
 */
async function main(): Promise<void> {
    const commandArguments = readCommandArguments();
    const help = wantsHelp(commandArguments);

    if (help) {
        writeUsage(USAGE);
        return;
    }

    const [defaultVault = "", defaultTitle = ""] = commandArguments;
    requireCommands(REQUIRED_COMMANDS);
    writeHeading("SSH key setup");
    const vault = resolveVault(defaultVault);
    const title = resolveTitle(defaultTitle);

    await createKey({
        title,
        vault,
    });

    writeSuccess(`SSH key created: ${title}`);
    writeInfo(`Vault: ${vault}`);
    writeInfo("Add the public key to target hosts.");
}

/**
 * Resolves the SSH key item title.
 *
 * @param defaultTitle - Requested title.
 *
 * @returns Item title.
 *
 * @example
 * const title = resolveTitle("");
 */
function resolveTitle(defaultTitle: string): string {
    const missing = defaultTitle === "";

    if (missing) {
        return `atelier-${hostname()}`;
    }

    return defaultTitle;
}

/**
 * Resolves the 1Password vault.
 *
 * @param defaultVault - Profile default vault.
 *
 * @returns Vault name.
 *
 * @example
 * const vault = resolveVault("Personal");
 */
function resolveVault(defaultVault: string): string {
    const configured = process.env.SSH_KEY_VAULT ?? "";
    const hasOverride = configured !== "";
    const vault = hasOverride ? configured : defaultVault;
    const missing = vault === "";

    if (missing) {
        writeError("Missing 1Password vault.");
        writeError("Pass VAULT or set SSH_KEY_VAULT.");
        process.exit(EXIT_FAILURE);
    }

    return vault;
}

interface KeyOptions {
    /** Item title. */
    title: string;
    /** 1Password vault name. */
    vault: string;
}

const isMain = Bun.main === import.meta.path;

if (isMain) {
    await main();
}
