#!/usr/bin/env bun

import { readCommandArguments, wantsHelp } from "../../modules/arguments.ts";
import { requireCommands, runOrExit } from "../../modules/command.ts";
import { readSecret } from "../../modules/one-password.ts";
import { writeError, writeHeading, writeInfo, writeSuccess, writeUsage } from "../../modules/terminal.ts";

const EXIT_FAILURE = 1;
const REQUIRED_COMMANDS = ["jira", "op"];

const USAGE = `Usage: setup-jira [REFERENCE] [EXTRA_ARGUMENTS...]

Initialize the Jira command-line interface using a token from 1Password.

Arguments:
  REFERENCE        1Password token reference; JIRA_TOKEN_REFERENCE overrides it.
  EXTRA_ARGUMENTS  Arguments forwarded to jira init.

Options:
  -h, --help  Show this help.`;

/**
 * Runs the Jira initialization setup.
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

    const [defaultReference = "", ...extraArguments] = commandArguments;
    requireCommands(REQUIRED_COMMANDS);
    writeHeading("Jira setup");
    const reference = resolveReference(defaultReference);

    await runJira({
        extraArguments,
        reference,
    });

    writeSuccess("Jira setup complete.");
}

/**
 * Resolves the Jira token reference.
 *
 * @param defaultReference - Profile default reference.
 *
 * @returns Reference to read from 1Password.
 *
 * @example
 * const reference = resolveReference("op://Work/Jira/token");
 */
function resolveReference(defaultReference: string): string {
    const configured = process.env.JIRA_TOKEN_REFERENCE ?? "";
    const hasOverride = configured !== "";
    const reference = hasOverride ? configured : defaultReference;
    const missing = reference === "";

    if (missing) {
        writeError("Missing Jira token reference.");
        writeError("Pass REFERENCE or set JIRA_TOKEN_REFERENCE.");
        process.exit(EXIT_FAILURE);
    }

    const invalid = !reference.startsWith("op://");

    if (invalid) {
        writeError("Jira token reference must start with op://.");
        process.exit(EXIT_FAILURE);
    }

    return reference;
}

/**
 * Initializes Jira with a 1Password token.
 *
 * @param options - Token reference and forwarded arguments.
 *
 * @example
 * await runJira({ extraArguments: [], reference: "op://Work/Jira/token" });
 */
async function runJira(options: JiraOptions): Promise<void> {
    writeInfo("Reading Jira token from 1Password...");
    const token = await readSecret(options.reference);

    const environment = {
        ...process.env,
        JIRA_API_TOKEN: token,
    };

    const commandArguments = ["jira", "init", "--force", ...options.extraArguments];

    await runOrExit({
        commandArguments,
        environment,
        interactive: true,
    });
}

interface JiraOptions {
    /** Extra arguments forwarded to `jira init`. */
    extraArguments: Array<string>;
    /** Jira token reference. */
    reference: string;
}

const isMain = Bun.main === import.meta.path;

if (isMain) {
    await main();
}
