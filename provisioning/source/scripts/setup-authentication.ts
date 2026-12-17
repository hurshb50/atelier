#!/usr/bin/env bun

import { homedir } from "node:os";

import { readCommandArguments, wantsHelp } from "../modules/arguments.ts";
import { requireCommands, runCommand, runOrExit } from "../modules/command.ts";
import { isSocket } from "../modules/files.ts";
import { readSecret } from "../modules/one-password.ts";
import { writeError, writeHeading, writeInfo, writeSuccess, writeUsage, writeWarning } from "../modules/terminal.ts";

const DEFAULT_VAULT = "Personal";
const EXIT_FAILURE = 1;
const KEY_TITLE = "atelier-personal";
const REQUIRED_COMMANDS = ["gh", "op"];

const USAGE = `Usage: setup-authentication [REFERENCE]

Set up GitHub and the shared SSH key using 1Password.

Arguments:
  REFERENCE   1Password token reference; GITHUB_TOKEN_REFERENCE overrides it.

Options:
  -h, --help  Show this help.`;

const MANUAL_STEPS = ["1. Run `gh auth status` to verify."];

/**
 * Creates the shared SSH key item in 1Password.
 *
 * @param options - Item title and vault.
 *
 * @example
 * await createSshKey({ title: "atelier-personal", vault: "Personal" });
 */
async function createSshKey(options: KeyOptions): Promise<void> {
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
 * Ensures the shared SSH key exists in 1Password.
 *
 * @example
 * await ensureSshKey();
 */
async function ensureSshKey(): Promise<void> {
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

    await createSshKey(options);
    writeSuccess(`SSH key created: ${KEY_TITLE}`);
    writeInfo(`Vault: ${vault}`);
    writeInfo("Add the public key to target hosts.");
}

/**
 * Checks whether 1Password is signed in.
 *
 * @returns Whether 1Password is signed in.
 *
 * @example
 * const signedIn = await isOnePasswordSignedIn();
 */
async function isOnePasswordSignedIn(): Promise<boolean> {
    const result = await runCommand({
        commandArguments: ["op", "vault", "list"],
    });

    const signedIn = result.exitCode === 0;

    return signedIn;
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
 * Runs the authentication setup.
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
    writeHeading("Authentication setup");
    const signedIn = await isOnePasswordSignedIn();
    const signedOut = !signedIn;

    if (signedOut) {
        printSignInInstructions(isDesktop);
        process.exit(EXIT_FAILURE);
    }

    const reference = resolveReference(defaultReference);

    if (isDesktop) {
        await ensureSshKey();
    }

    await signIn(reference);
    writeSuccess("GitHub authentication complete.");

    if (isDesktop) {
        await reportAgentSocket();
    }

    writeManualSteps();
}

/**
 * Prints simple 1Password sign-in instructions.
 *
 * @param isDesktop - Whether the active profile is desktop.
 *
 * @example
 * printSignInInstructions(true);
 */
function printSignInInstructions(isDesktop: boolean): void {
    writeWarning("1Password sign-in required.");
    writeInfo("");

    if (isDesktop) {
        writeInfo("1. Open 1Password and sign in.");
        writeInfo("2. Enable system authentication in Settings -> Security.");
        writeInfo("3. In Settings -> Developer, enable CLI integration and SSH agent.");
        writeInfo("4. Confirm `op vault list` shows your vaults.");
        writeInfo("5. Rerun:");
        writeInfo("   mise run setup-authentication");
        return;
    }

    writeInfo("1. Sign in with the 1Password CLI:");
    writeInfo("   eval $(op account add --signin)");
    writeInfo("2. Rerun:");
    writeInfo("   mise run setup-authentication");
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
 * Prints the keys reported by `ssh-add -l`.
 *
 * @param output - Command output.
 *
 * @example
 * reportAgentKeyList("256 SHA256:test key (ED25519)");
 */
function reportAgentKeyList(output: string): void {
    const lines = output.trim().split("\n");
    writeSuccess("1Password SSH agent keys:");

    for (const line of lines) {
        writeInfo(`  ${line}`);
    }
}

/**
 * Lists keys available through the 1Password SSH agent.
 *
 * @param socket - 1Password SSH agent socket.
 *
 * @example
 * await reportAgentKeys("/home/me/.1password/agent.sock");
 */
async function reportAgentKeys(socket: string): Promise<void> {
    const sshAdd = Bun.which("ssh-add");
    const missing = sshAdd === null;

    if (missing) {
        writeWarning("ssh-add is missing.");
        return;
    }

    const environment = {
        ...process.env,
        SSH_AUTH_SOCK: socket,
    };

    const result = await runCommand({
        commandArguments: ["ssh-add", "-l"],
        environment,
    });

    const found = result.exitCode === 0;

    if (found) {
        reportAgentKeyList(result.stdout);
        return;
    }

    const noKeys = result.exitCode === 1;

    if (noKeys) {
        writeWarning("No SSH keys found in the 1Password agent.");
        writeInfo("Ensure the SSH agent is enabled and atelier-personal is in the Personal vault.");
        return;
    }

    const message = result.stderr.trim();
    const hasMessage = message !== "";
    const detail = hasMessage ? message : "ssh-add failed";
    writeWarning(`SSH agent check failed: ${detail}`);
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
        await reportAgentKeys(socket);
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
