#!/usr/bin/env bun

import { homedir } from "node:os";

import { readCommandArguments, wantsHelp } from "../modules/arguments.ts";
import { requireCommands, runOrExit } from "../modules/command.ts";
import { isSocket } from "../modules/files.ts";
import { readSecret } from "../modules/one-password.ts";
import { writeError, writeHeading, writeInfo, writeSuccess, writeUsage, writeWarning } from "../modules/terminal.ts";

const EXIT_FAILURE = 1;
const REQUIRED_COMMANDS = ["gh", "op"];

const USAGE = `Usage: setup-authentication [REFERENCE]

Sign in to GitHub using a token from 1Password.

Arguments:
  REFERENCE   1Password token reference; GITHUB_TOKEN_REFERENCE overrides it.

Options:
  -h, --help  Show this help.`;

const MANUAL_STEPS = ["1. Run `gh auth status` to verify."];

/**
 * Runs the GitHub authentication setup.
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

    const defaultReference = readDefaultReference(commandArguments);
    const profile = process.env.MISE_ENV ?? "";
    const isDesktop = profile !== "server";
    requireCommands(REQUIRED_COMMANDS);
    writeHeading("GitHub authentication");
    const reference = resolveReference(defaultReference);
    await signIn(reference);
    writeSuccess("GitHub authentication complete.");

    if (isDesktop) {
        await reportAgentSocket();
    }

    writeManualSteps();
}

/**
 * Reads the default reference from positional arguments.
 *
 * @param commandArguments - Command-line arguments.
 *
 * @returns Default reference, or an empty string when missing.
 *
 * @example
 * const reference = readDefaultReference(["op://Personal/GitHub/token"]);
 */
function readDefaultReference(commandArguments: Array<string>): string {
    const [reference = ""] = commandArguments;

    return reference;
}

/**
 * Reports whether the 1Password SSH agent socket exists.
 *
 * @example
 * await reportAgentSocket();
 */
async function reportAgentSocket(): Promise<void> {
    const home = homedir();
    const socket = `${home}/.1password/agent.sock`;
    const present = await isSocket(socket);

    if (present) {
        writeSuccess("1Password SSH agent socket found.");
        return;
    }

    writeWarning("1Password SSH agent socket missing.");
    writeInfo("Enable Settings -> Developer -> SSH agent.");
}

/**
 * Resolves the GitHub token reference.
 *
 * @param defaultReference - Profile default reference.
 *
 * @returns Reference to read from 1Password.
 *
 * @example
 * const reference = resolveReference("op://Personal/GitHub/token");
 */
function resolveReference(defaultReference: string): string {
    const configured = process.env.GITHUB_TOKEN_REFERENCE ?? "";
    const hasOverride = configured !== "";
    const reference = hasOverride ? configured : defaultReference;
    const missing = reference === "";

    if (missing) {
        writeError("Missing default GitHub token reference.");
        writeError("Run setup-authentication --help for usage.");
        process.exit(EXIT_FAILURE);
    }

    const invalid = !reference.startsWith("op://");

    if (invalid) {
        writeError("GitHub token reference must start with op://.");
        process.exit(EXIT_FAILURE);
    }

    return reference;
}

/**
 * Signs in to GitHub with a 1Password token.
 *
 * @param reference - Token reference.
 *
 * @example
 * await signIn("op://Personal/GitHub/token");
 */
async function signIn(reference: string): Promise<void> {
    writeInfo("Reading GitHub token from 1Password...");
    const token = await readSecret(reference);

    await runOrExit({
        commandArguments: ["gh", "auth", "login", "--with-token"],
        stdin: `${token}\n`,
    });

    await runOrExit({ commandArguments: ["gh", "auth", "setup-git"] });
}

/**
 * Prints the remaining manual steps.
 *
 * @example
 * writeManualSteps();
 */
function writeManualSteps(): void {
    writeHeading("Remaining manual steps");

    for (const step of MANUAL_STEPS) {
        writeInfo(step);
    }
}

const isMain = Bun.main === import.meta.path;

if (isMain) {
    await main();
}
