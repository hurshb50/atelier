#!/usr/bin/env bun

import { readArgs, wantsHelp } from "../../modules/args.ts";
import { requireCommands, runOrExit } from "../../modules/command.ts";
import { readSecret } from "../../modules/op.ts";
import { writeError, writeHeading, writeInfo, writeSuccess, writeUsage } from "../../modules/terminal.ts";

const EXIT_FAILURE = 1;
const REQUIRED_COMMANDS = ["jira", "op"];

const USAGE = `Usage: setup-jira [REF] [EXTRA_ARGS...]

Initialize Jira CLI using a token from 1Password.

Arguments:
  REF         1Password token reference; JIRA_TOKEN_REF overrides it.
  EXTRA_ARGS  Arguments forwarded to jira init.

Options:
  -h, --help  Show this help.`;

/**
 * Runs the Jira initialization setup.
 *
 * @example
 * await main();
 */
async function main(): Promise<void> {
    const args = readArgs();
    const help = wantsHelp(args);

    if (help) {
        writeUsage(USAGE);
        return;
    }

    const [defaultRef = "", ...extraArgs] = args;
    requireCommands(REQUIRED_COMMANDS);
    writeHeading("Jira setup");
    const ref = resolveRef(defaultRef);

    await runJira({
        extraArgs,
        ref,
    });

    writeSuccess("Jira setup complete.");
}

/**
 * Resolves the Jira token reference.
 *
 * @param defaultRef - Profile default reference.
 *
 * @returns Reference to read from 1Password.
 *
 * @example
 * const ref = resolveRef("op://Work/Jira/token");
 */
function resolveRef(defaultRef: string): string {
    const configured = process.env.JIRA_TOKEN_REF ?? "";
    const hasOverride = configured !== "";
    const ref = hasOverride ? configured : defaultRef;
    const missing = ref === "";

    if (missing) {
        writeError("Missing Jira token reference.");
        writeError("Pass REF or set JIRA_TOKEN_REF.");
        process.exit(EXIT_FAILURE);
    }

    const invalid = !ref.startsWith("op://");

    if (invalid) {
        writeError("Jira token reference must start with op://.");
        process.exit(EXIT_FAILURE);
    }

    return ref;
}

/**
 * Initializes Jira with a 1Password token.
 *
 * @param options - Token reference and forwarded arguments.
 *
 * @example
 * await runJira({ extraArgs: [], ref: "op://Work/Jira/token" });
 */
async function runJira(options: JiraOptions): Promise<void> {
    writeInfo("Reading Jira token from 1Password...");
    const token = await readSecret(options.ref);

    const env = {
        ...process.env,
        JIRA_API_TOKEN: token,
    };

    const args = ["jira", "init", "--force", ...options.extraArgs];

    await runOrExit({
        args,
        env,
        interactive: true,
    });
}

interface JiraOptions {
    /** Extra arguments forwarded to `jira init`. */
    extraArgs: Array<string>;
    /** Jira token reference. */
    ref: string;
}

const isMain = Bun.main === import.meta.path;

if (isMain) {
    await main();
}
