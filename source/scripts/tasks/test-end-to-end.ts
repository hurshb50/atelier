#!/usr/bin/env bun

import { readArgs, wantsHelp } from "../../modules/args.ts";
import { runCommand } from "../../modules/command.ts";
import { writeError, writeHeading, writeInfo, writeSuccess, writeUsage } from "../../modules/terminal.ts";

const DEFAULT_REF = "main";
const EXIT_FAILURE = 1;
const EXIT_INTERRUPT = 130;
const EXIT_TERMINATE = 143;

const IDEMPOTENCE_MARKERS = [
    "already installed",
    "already converged",
    "already current",
    "all files are applied",
    "all tools are installed",
];

const REF_PATTERN = /^[A-Za-z0-9._/-]+$/u;
const REPO_URL = "https://github.com/hurshb50/atelier.git";

const USAGE = `Usage: test-end-to-end [REF]

Run a fresh Multipass server end-to-end check.

Arguments:
  REF  Git ref to bootstrap from origin (default: ${DEFAULT_REF})

Options:
  -h, --help  Show this help.`;

const VM_IMAGE = "26.04";
const VM_NAME = "atelier-e2e-server";

/**
 * Runs the bootstrap command inside the VM.
 *
 * @param ref - Git ref to bootstrap.
 *
 * @returns Combined command output.
 *
 * @example
 * const output = await bootstrapRepository("main");
 */
async function bootstrapRepository(ref: string): Promise<string> {
    const from = `${REPO_URL}?ref=${ref}`;
    const command = `export PATH="$HOME/.local/bin:$PATH" && mise -E work-server bootstrap --from '${from}' --from-dir "$HOME/.dotfiles" --force-dotfiles --yes`;
    const result = await execVm(command);
    ensureSuccess(result, "bootstrap");

    return `${result.stdout}\n${result.stderr}`;
}

/**
 * Checks that the bootstrap rerun reports converged state.
 *
 * @param output - Rerun output.
 *
 * @example
 * checkIdempotence(output);
 */
function checkIdempotence(output: string): void {
    const missing = IDEMPOTENCE_MARKERS.filter((marker) => !output.includes(marker));
    const hasMissing = missing.length > 0;

    if (hasMissing) {
        const names = missing.join(", ");
        writeError(`Bootstrap rerun was not idempotent: missing ${names}`);
        writeInfo(output);
        process.exit(EXIT_FAILURE);
    }
}

/**
 * Deletes the test VM.
 *
 * @example
 * await deleteVm();
 */
async function deleteVm(): Promise<void> {
    const exists = await vmExists();
    const missing = !exists;

    if (missing) {
        return;
    }

    writeInfo(`Removing ${VM_NAME}...`);
    await runMultipass(["delete", "--purge", VM_NAME]);
}

/**
 * Exits when a command fails.
 *
 * @param result - Command result.
 * @param label - Step name.
 *
 * @example
 * ensureSuccess(result, "bootstrap");
 */
function ensureSuccess(result: CommandResult, label: string): void {
    const failed = result.exitCode !== 0;

    if (failed) {
        const stderr = result.stderr.trim();
        const hasStderr = stderr !== "";
        const output = hasStderr ? stderr : result.stdout.trim();
        writeError(`${label} failed: ${output}`);
        process.exit(EXIT_FAILURE);
    }
}

/**
 * Checks that the test VM name is unused.
 *
 * @example
 * await ensureVmAbsent();
 */
async function ensureVmAbsent(): Promise<void> {
    const exists = await vmExists();

    if (exists) {
        writeError(`Multipass VM already exists: ${VM_NAME}`);
        writeError(`Delete it with: multipass delete --purge ${VM_NAME}`);
        process.exit(EXIT_FAILURE);
    }
}

/**
 * Runs a command inside the VM.
 *
 * @param command - Shell command to run.
 *
 * @returns Command result.
 *
 * @example
 * const result = await execVm("mise --version");
 */
async function execVm(command: string): Promise<CommandResult> {
    return runMultipass(["exec", VM_NAME, "--", "bash", "-lc", command]);
}

/**
 * Handles interrupt signals.
 *
 * @example
 * handleInterrupt();
 */
function handleInterrupt(): void {
    void stopVm("SIGINT");
}

/**
 * Handles termination signals.
 *
 * @example
 * handleTerminate();
 */
function handleTerminate(): void {
    void stopVm("SIGTERM");
}

/**
 * Launches the test VM.
 *
 * @example
 * await launchVm();
 */
async function launchVm(): Promise<void> {
    writeInfo(`Launching ${VM_NAME}...`);
    const args = ["launch", VM_IMAGE, "--name", VM_NAME, "--cpus", "2", "--memory", "4G", "--disk", "20G"];
    const result = await runMultipass(args);
    ensureSuccess(result, "launch");
}

/**
 * Runs the end-to-end check.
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

    const [ref = DEFAULT_REF, ...extra] = args;
    const hasExtra = extra.length > 0;

    if (hasExtra) {
        const unexpected = extra.join(" ");
        writeError(`Unexpected arguments: ${unexpected}`);
        writeError("Run test-end-to-end --help for usage.");
        process.exit(EXIT_FAILURE);
    }

    const invalidRef = !REF_PATTERN.test(ref);

    if (invalidRef) {
        writeError(`Invalid Git ref: ${ref}`);
        process.exit(EXIT_FAILURE);
    }

    const hasMultipass = Bun.which("multipass") !== null;
    const missingMultipass = !hasMultipass;

    if (missingMultipass) {
        writeError("multipass is required.");
        process.exit(EXIT_FAILURE);
    }

    await ensureVmAbsent();
    writeHeading("Server end-to-end check");
    await runCheck(ref);
}

/**
 * Installs prerequisites and mise inside the VM.
 *
 * @example
 * await provisionVm();
 */
async function provisionVm(): Promise<void> {
    writeInfo("Installing prerequisites and mise...");

    const command =
        "sudo apt-get update && sudo apt-get install -y --no-install-recommends git curl ca-certificates && curl -fsSL https://mise.run | sh";

    const result = await execVm(command);
    ensureSuccess(result, "provision");
}

/**
 * Runs the full end-to-end check and cleans up.
 *
 * @param ref - Git ref to bootstrap.
 *
 * @example
 * await runCheck("main");
 */
async function runCheck(ref: string): Promise<void> {
    process.once("SIGINT", handleInterrupt);
    process.once("SIGTERM", handleTerminate);

    try {
        await launchVm();
        await provisionVm();
        writeInfo("Running bootstrap...");
        await bootstrapRepository(ref);
        await runDoctor();
        writeInfo("Rerunning bootstrap...");
        const output = await bootstrapRepository(ref);
        checkIdempotence(output);
        await runDoctor();
        writeSuccess("End-to-end server check passed.");
    } finally {
        process.off("SIGINT", handleInterrupt);
        process.off("SIGTERM", handleTerminate);
        await deleteVm();
    }
}

/**
 * Runs doctor inside the VM.
 *
 * @example
 * await runDoctor();
 */
async function runDoctor(): Promise<void> {
    writeInfo("Running doctor...");

    const command =
        'export PATH="$HOME/.local/bin:$PATH" && cd "$HOME/.dotfiles" && MISE_ENV=work-server mise run doctor';

    const result = await execVm(command);
    ensureSuccess(result, "doctor");
    const output = `${result.stdout}\n${result.stderr}`;
    const hasSummary = output.includes("Doctor summary:");
    const clean = output.includes("0 fail");
    const valid = hasSummary && clean;
    const invalid = !valid;

    if (invalid) {
        writeError("Doctor did not report a clean result.");
        writeInfo(output);
        process.exit(EXIT_FAILURE);
    }
}

/**
 * Runs the Multipass CLI.
 *
 * @param args - Arguments for multipass.
 *
 * @returns Command result.
 *
 * @example
 * const result = await runMultipass(["list"]);
 */
async function runMultipass(args: Array<string>): Promise<CommandResult> {
    return runCommand({
        args: ["multipass", ...args],
    });
}

/**
 * Deletes the VM before exiting after a signal.
 *
 * @param signal - Received signal.
 *
 * @example
 * await stopVm("SIGINT");
 */
async function stopVm(signal: NodeJS.Signals): Promise<void> {
    await deleteVm();
    const isInterrupt = signal === "SIGINT";
    const exitCode = isInterrupt ? EXIT_INTERRUPT : EXIT_TERMINATE;
    process.exit(exitCode);
}

/**
 * Checks whether the test VM exists.
 *
 * @returns Whether the VM exists.
 *
 * @example
 * const exists = await vmExists();
 */
async function vmExists(): Promise<boolean> {
    const result = await runMultipass(["info", VM_NAME]);
    const exists = result.exitCode === 0;

    return exists;
}

interface CommandResult {
    /** Process exit code. */
    exitCode: number;
    /** Standard error output. */
    stderr: string;
    /** Standard output. */
    stdout: string;
}

const isMain = Bun.main === import.meta.path;

if (isMain) {
    await main();
}
