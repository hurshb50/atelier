#!/usr/bin/env bun

import { homedir } from "node:os";

import { readArgs } from "../../modules/args.ts";
import { requireCommands, runOrExit } from "../../modules/command.ts";
import { isSocket } from "../../modules/files.ts";
import { writeStderr, writeStdout } from "../../modules/log.ts";
import { readSecret } from "../../modules/op.ts";

const EXIT_FAILURE = 1;
const REQUIRED_COMMANDS = ["gh", "op"];

const DESKTOP_STEPS = [
    "Remaining manual steps:",
    "1. Sign in to 1Password.",
    "2. Enable CLI integration.",
    "3. Enable SSH agent.",
    "4. Enable system authentication.",
    "5. Keep 1Password in the system tray.",
    "6. Add SSH keys to 1Password.",
    "7. Add public keys to GitHub.",
    "8. Test `ssh -T git@github.com`.",
    "9. Test `gh auth status`.",
    "10. Log out and back in for the Docker group.",
];

const SERVER_STEPS = [
    "Remaining manual steps:",
    "1. Add SSH keys manually if needed.",
    "2. Add public keys to GitHub.",
    "3. Test `ssh -T git@github.com`.",
    "4. Test `gh auth status`.",
    "5. Log out and back in for the Docker group.",
];

/**
 * Runs the GitHub authentication setup.
 *
 * @example
 * await main();
 */
async function main(): Promise<void> {
    const args = readArgs();
    const defaultRef = readDefaultRef(args);
    const profile = process.env.MISE_ENV ?? "";
    const isServer = profile.endsWith("-server");
    const isDesktop = !isServer;
    requireCommands(REQUIRED_COMMANDS);
    const ref = resolveRef(defaultRef);
    await signIn(ref);

    if (isDesktop) {
        await reportAgentSocket();
    }

    writeManualSteps(isServer);
}

/**
 * Reads the profile default reference from positional arguments.
 *
 * @param args - Command-line arguments.
 *
 * @returns Default reference, or an empty string when missing.
 *
 * @example
 * const ref = readDefaultRef(["op://Work/GitHub/token"]);
 */
function readDefaultRef(args: Array<string>): string {
    const [ref = ""] = args;

    return ref;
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
        writeStdout("1Password SSH agent socket found.");
        return;
    }

    writeStdout("1Password SSH agent socket missing.");
    writeStdout("Enable Settings -> Developer -> SSH agent.");
}

/**
 * Resolves the GitHub token reference.
 *
 * @param defaultRef - Profile default reference.
 *
 * @returns Reference to read from 1Password.
 *
 * @example
 * const ref = resolveRef("op://Work/GitHub/token");
 */
function resolveRef(defaultRef: string): string {
    const configured = process.env.GITHUB_TOKEN_REF ?? "";
    const hasOverride = configured !== "";
    const ref = hasOverride ? configured : defaultRef;
    const missing = ref === "";

    if (missing) {
        writeStderr("Missing default GitHub token reference.");
        process.exit(EXIT_FAILURE);
    }

    const invalid = !ref.startsWith("op://");

    if (invalid) {
        writeStderr("GITHUB_TOKEN_REF must start with op://.");
        process.exit(EXIT_FAILURE);
    }

    return ref;
}

/**
 * Signs in to GitHub with a 1Password token.
 *
 * @param ref - Token reference.
 *
 * @example
 * await signIn("op://Work/GitHub/token");
 */
async function signIn(ref: string): Promise<void> {
    writeStdout("Reading GitHub token from 1Password...");
    const token = await readSecret(ref);

    await runOrExit({
        args: ["gh", "auth", "login", "--with-token"],
        stdin: `${token}\n`,
    });

    await runOrExit({ args: ["gh", "auth", "setup-git"] });
}

/**
 * Prints the remaining manual steps.
 *
 * @param isServer - Whether the active profile is a server.
 *
 * @example
 * writeManualSteps(false);
 */
function writeManualSteps(isServer: boolean): void {
    const steps = isServer ? SERVER_STEPS : DESKTOP_STEPS;

    for (const step of steps) {
        writeStdout(step);
    }
}

const isMain = Bun.main === import.meta.path;

if (isMain) {
    await main();
}
