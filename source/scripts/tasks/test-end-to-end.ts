#!/usr/bin/env bun

import { readCommandArguments, wantsHelp } from "../../modules/arguments.ts";
import { runCommand } from "../../modules/command.ts";
import { writeError, writeHeading, writeInfo, writeSuccess, writeUsage } from "../../modules/terminal.ts";

const DEFAULT_REFERENCE = "main";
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

const REFERENCE_PATTERN = /^[A-Za-z0-9._/-]+$/u;
const REPOSITORY_URL = "https://github.com/hurshb50/atelier.git";

const USAGE = `Usage: test-end-to-end [REFERENCE]

Run a fresh Multipass server end-to-end check.

Arguments:
  REFERENCE  Git reference to bootstrap from origin (default: ${DEFAULT_REFERENCE})

Options:
  -h, --help  Show this help.`;

const VIRTUAL_MACHINE_IMAGE = "26.04";
const VIRTUAL_MACHINE_NAME = "atelier-e2e-server";

/**
 * Runs the bootstrap command inside the virtual machine.
 *
 * @param reference - Git reference to bootstrap.
 *
 * @returns Combined command output.
 *
 * @example
 * const output = await bootstrapRepository("main");
 */
async function bootstrapRepository(reference: string): Promise<string> {
    const from = `${REPOSITORY_URL}?ref=${reference}`;
    const command = `export PATH="$HOME/.local/bin:$PATH" && mise -E work-server bootstrap --from '${from}' --from-dir "$HOME/.dotfiles" --force-dotfiles --yes`;
    const result = await executeVirtualMachine(command);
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
 * Deletes the test virtual machine.
 *
 * @example
 * await deleteVirtualMachine();
 */
async function deleteVirtualMachine(): Promise<void> {
    const exists = await virtualMachineExists();
    const missing = !exists;

    if (missing) {
        return;
    }

    writeInfo(`Removing ${VIRTUAL_MACHINE_NAME}...`);
    await runMultipass(["delete", "--purge", VIRTUAL_MACHINE_NAME]);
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
 * Checks that the test virtual machine name is unused.
 *
 * @example
 * await ensureVirtualMachineAbsent();
 */
async function ensureVirtualMachineAbsent(): Promise<void> {
    const exists = await virtualMachineExists();

    if (exists) {
        writeError(`Multipass virtual machine already exists: ${VIRTUAL_MACHINE_NAME}`);
        writeError(`Delete it with: multipass delete --purge ${VIRTUAL_MACHINE_NAME}`);
        process.exit(EXIT_FAILURE);
    }
}

/**
 * Runs a command inside the virtual machine.
 *
 * @param command - Shell command to run.
 *
 * @returns Command result.
 *
 * @example
 * const result = await executeVirtualMachine("mise --version");
 */
async function executeVirtualMachine(command: string): Promise<CommandResult> {
    return runMultipass(["exec", VIRTUAL_MACHINE_NAME, "--", "bash", "-lc", command]);
}

/**
 * Handles interrupt signals.
 *
 * @example
 * handleInterrupt();
 */
function handleInterrupt(): void {
    void stopVirtualMachine("SIGINT");
}

/**
 * Handles termination signals.
 *
 * @example
 * handleTerminate();
 */
function handleTerminate(): void {
    void stopVirtualMachine("SIGTERM");
}

/**
 * Launches the test virtual machine.
 *
 * @example
 * await launchVirtualMachine();
 */
async function launchVirtualMachine(): Promise<void> {
    writeInfo(`Launching ${VIRTUAL_MACHINE_NAME}...`);

    const commandArguments = [
        "launch",
        VIRTUAL_MACHINE_IMAGE,
        "--name",
        VIRTUAL_MACHINE_NAME,
        "--cpus",
        "2",
        "--memory",
        "4G",
        "--disk",
        "20G",
    ];

    const result = await runMultipass(commandArguments);
    ensureSuccess(result, "launch");
}

/**
 * Runs the end-to-end check.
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

    const [reference = DEFAULT_REFERENCE, ...extraArguments] = commandArguments;
    const hasExtra = extraArguments.length > 0;

    if (hasExtra) {
        const unexpected = extraArguments.join(" ");
        writeError(`Unexpected arguments: ${unexpected}`);
        writeError("Run test-end-to-end --help for usage.");
        process.exit(EXIT_FAILURE);
    }

    const invalidReference = !REFERENCE_PATTERN.test(reference);

    if (invalidReference) {
        writeError(`Invalid Git reference: ${reference}`);
        process.exit(EXIT_FAILURE);
    }

    const hasMultipass = Bun.which("multipass") !== null;
    const missingMultipass = !hasMultipass;

    if (missingMultipass) {
        writeError("multipass is required.");
        process.exit(EXIT_FAILURE);
    }

    await ensureVirtualMachineAbsent();
    writeHeading("Server end-to-end check");
    await runCheck(reference);
}

/**
 * Installs prerequisites and mise inside the virtual machine.
 *
 * @example
 * await provisionVirtualMachine();
 */
async function provisionVirtualMachine(): Promise<void> {
    writeInfo("Installing prerequisites and mise...");

    const command =
        "sudo apt-get update && sudo apt-get install -y --no-install-recommends git curl ca-certificates && curl -fsSL https://mise.run | sh";

    const result = await executeVirtualMachine(command);
    ensureSuccess(result, "provision");
}

/**
 * Runs the full end-to-end check and cleans up.
 *
 * @param reference - Git reference to bootstrap.
 *
 * @example
 * await runCheck("main");
 */
async function runCheck(reference: string): Promise<void> {
    process.once("SIGINT", handleInterrupt);
    process.once("SIGTERM", handleTerminate);

    try {
        await launchVirtualMachine();
        await provisionVirtualMachine();
        writeInfo("Running bootstrap...");
        await bootstrapRepository(reference);
        await runDoctor();
        writeInfo("Rerunning bootstrap...");
        const output = await bootstrapRepository(reference);
        checkIdempotence(output);
        await runDoctor();
        writeSuccess("End-to-end server check passed.");
    } finally {
        process.off("SIGINT", handleInterrupt);
        process.off("SIGTERM", handleTerminate);
        await deleteVirtualMachine();
    }
}

/**
 * Runs doctor inside the virtual machine.
 *
 * @example
 * await runDoctor();
 */
async function runDoctor(): Promise<void> {
    writeInfo("Running doctor...");

    const command =
        'export PATH="$HOME/.local/bin:$PATH" && cd "$HOME/.dotfiles" && MISE_ENV=work-server mise run doctor';

    const result = await executeVirtualMachine(command);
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
 * Runs the Multipass command-line interface.
 *
 * @param commandArguments - Arguments for multipass.
 *
 * @returns Command result.
 *
 * @example
 * const result = await runMultipass(["list"]);
 */
async function runMultipass(commandArguments: Array<string>): Promise<CommandResult> {
    return runCommand({
        commandArguments: ["multipass", ...commandArguments],
    });
}

/**
 * Deletes the virtual machine before exiting after a signal.
 *
 * @param signal - Received signal.
 *
 * @example
 * await stopVirtualMachine("SIGINT");
 */
async function stopVirtualMachine(signal: NodeJS.Signals): Promise<void> {
    await deleteVirtualMachine();
    const isInterrupt = signal === "SIGINT";
    const exitCode = isInterrupt ? EXIT_INTERRUPT : EXIT_TERMINATE;
    process.exit(exitCode);
}

/**
 * Checks whether the test virtual machine exists.
 *
 * @returns Whether the virtual machine exists.
 *
 * @example
 * const exists = await virtualMachineExists();
 */
async function virtualMachineExists(): Promise<boolean> {
    const result = await runMultipass(["info", VIRTUAL_MACHINE_NAME]);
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
