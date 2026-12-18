import { runCommand } from "./command.ts";
import { writeErrorReport } from "./terminal.ts";

const EXIT_FAILURE = 1;

/**
 * Reads a secret from 1Password and exits on failure.
 *
 * @param reference - 1Password secret reference.
 *
 * @returns Trimmed secret value.
 *
 * @example
 * const token = await readSecret("op://Personal/GitHub/token");
 */
async function readSecret(reference: string): Promise<string> {
    const result = await runCommand({
        commandArguments: ["op", "read", reference],
    });

    const failed = result.exitCode !== 0;

    if (failed) {
        const message = result.stderr.trim();
        const hasMessage = message !== "";
        const reportMessage = hasMessage ? message : "Could not read secret from 1Password.";

        writeErrorReport({
            detail: `Reference: \`${reference}\`.`,
            message: reportMessage,
        });

        process.exit(EXIT_FAILURE);
    }

    const value = result.stdout.trim();
    const empty = value === "";

    if (empty) {
        writeErrorReport({
            detail: `Reference: \`${reference}\`.`,
            message: "1Password returned an empty secret.",
        });

        process.exit(EXIT_FAILURE);
    }

    return value;
}

export { readSecret };
