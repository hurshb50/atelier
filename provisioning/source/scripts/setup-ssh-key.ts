#!/usr/bin/env bun

import { readCommandArguments, wantsHelp } from "../modules/arguments.ts";
import { requireCommands, runOrExit } from "../modules/command.ts";
import { writeError, writeHeading, writeInfo, writeSuccess, writeUsage } from "../modules/terminal.ts";

const DEFAULT_VAULT = "Personal";
const EXIT_FAILURE = 1;
const REQUIRED_COMMANDS = ["op"];

const USAGE = `Usage: setup-ssh-key <NAME>

Create an Ed25519 SSH key in 1Password as atelier-<NAME>.

Arguments:
  NAME        Key name; title becomes atelier-<NAME>.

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

    const [name = ""] = commandArguments;
    requireCommands(REQUIRED_COMMANDS);
    writeHeading("SSH key setup");
    const vault = resolveVault();
    const title = resolveTitle(name);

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
 * @param name - Requested key name.
 *
 * @returns Item title.
 *
 * @example
 * const title = resolveTitle("laptop");
 */
function resolveTitle(name: string): string {
    const missing = name === "";

    if (missing) {
        writeError("Missing SSH key name.");
        writeError("Run setup-ssh-key --help for usage.");
        process.exit(EXIT_FAILURE);
    }

    return `atelier-${name}`;
}

/**
 * Resolves the 1Password vault.
 *
 * @returns Vault name.
 *
 * @example
 * const vault = resolveVault();
 */
function resolveVault(): string {
    const configured = process.env.SSH_KEY_VAULT ?? "";
    const hasOverride = configured !== "";
    const vault = hasOverride ? configured : DEFAULT_VAULT;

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
