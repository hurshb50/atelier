#!/usr/bin/env bun

import { readCommandArguments, wantsHelp } from "../modules/arguments.ts";
import { requireCommands, runCommand, runOrExit } from "../modules/command.ts";
import { writeHeading, writeInfo, writeSuccess, writeUsage } from "../modules/terminal.ts";

const DEFAULT_VAULT = "Personal";
const KEY_TITLE = "atelier-personal";
const REQUIRED_COMMANDS = ["op"];

const USAGE = `Usage: setup-ssh-key

Create the shared Ed25519 SSH key in 1Password as ${KEY_TITLE}.

Options:
  -h, --help  Show this help.

Environment:
  SSH_KEY_VAULT  Override the ${DEFAULT_VAULT} vault.`;

/**
 * Creates the shared SSH key item in 1Password.
 *
 * @param options - Item title and vault.
 *
 * @example
 * await createKey({ title: "atelier-personal", vault: "Personal" });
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
 * Checks whether the SSH key item already exists.
 *
 * @param options - Item title and vault.
 *
 * @returns Whether the item exists.
 *
 * @example
 * const exists = await keyExists({ title: "atelier-personal", vault: "Personal" });
 */
async function keyExists(options: KeyOptions): Promise<boolean> {
    const result = await runCommand({
        commandArguments: ["op", "item", "get", options.title, "--vault", options.vault],
    });

    const exists = result.exitCode === 0;

    return exists;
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

    requireCommands(REQUIRED_COMMANDS);
    writeHeading("SSH key setup");
    const vault = resolveVault();

    const options = {
        title: KEY_TITLE,
        vault,
    };

    const exists = await keyExists(options);

    if (exists) {
        writeSuccess(`SSH key already exists: ${KEY_TITLE}`);
        writeInfo(`Vault: ${vault}`);
        return;
    }

    await createKey(options);
    writeSuccess(`SSH key created: ${KEY_TITLE}`);
    writeInfo(`Vault: ${vault}`);
    writeInfo("Add the public key to target hosts.");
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
