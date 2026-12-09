#!/usr/bin/env bun

import { readArgs } from "../modules/args.ts";
import { requireCommands, runCommand } from "../modules/command.ts";
import { writeStderr } from "../modules/log.ts";
import { readSecret } from "../modules/op.ts";

const EXIT_FAILURE = 1;
const REQUIRED_COMMANDS = ["jira", "op"];

/**
 * Runs the Jira initialization setup.
 *
 * @example
 * await main();
 */
async function main(): Promise<void> {
    const extraArgs = readArgs();
    requireCommands(REQUIRED_COMMANDS);
    const ref = resolveRef();

    await runJira({
        extraArgs,
        ref,
    });
}

/**
 * Resolves the Jira token reference.
 *
 * @returns Reference to read from 1Password.
 *
 * @example
 * const ref = resolveRef();
 */
function resolveRef(): string {
    const ref = process.env.JIRA_TOKEN_REF ?? "";
    const missing = ref === "";

    if (missing) {
        writeStderr("JIRA_TOKEN_REF is required.");
        writeStderr("Run with a work profile.");
        process.exit(EXIT_FAILURE);
    }

    const invalid = !ref.startsWith("op://");

    if (invalid) {
        writeStderr("JIRA_TOKEN_REF must start with op://.");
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
    const token = await readSecret(options.ref);

    const env = {
        ...process.env,
        JIRA_API_TOKEN: token,
    };

    const args = ["jira", "init", "--force", ...options.extraArgs];

    const result = await runCommand({
        args,
        env,
    });

    const failed = result.exitCode !== 0;

    if (failed) {
        const message = result.stderr.trim();
        writeStderr(message);
        process.exit(EXIT_FAILURE);
    }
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
