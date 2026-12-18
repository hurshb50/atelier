#!/usr/bin/env bun

import { chmod, mkdtemp, rm, writeFile } from "node:fs/promises";
import { homedir, tmpdir } from "node:os";
import { join } from "node:path";
import { createInterface } from "node:readline";
import { fileURLToPath } from "node:url";

import { readCommandArguments, wantsHelp } from "../../../provisioning/source/modules/arguments.ts";
import { runCommand } from "../../../provisioning/source/modules/command.ts";
import { pathExists } from "../../../provisioning/source/modules/files.ts";
import {
    writeError,
    writeHeading,
    writeInfo,
    writeSuccess,
    writeUsage,
    writeWarning,
} from "../../../provisioning/source/modules/terminal.ts";
import {
    buildDesktopDomainConfiguration,
    checklistFor,
    instructionsFor,
    isDesktopProfile,
    parseVirtualMachineAddress,
    PROFILES,
} from "../modules/end-to-end.ts";

const EXIT_FAILURE = 1;
const TEMPORARY_DIRECTORY_PERMISSIONS = 0o755;
const EXIT_INTERRUPT = 130;
const EXIT_TERMINATE = 143;
const REPOSITORY_URL = "https://github.com/hurshb50/atelier.git";
const BOOTSTRAP_SCRIPT_URL = new URL("../../../bootstrap.sh", import.meta.url);
const BOOTSTRAP_SCRIPT_PATH = fileURLToPath(BOOTSTRAP_SCRIPT_URL);
const MULTIPASS_IMAGE = "26.04";
const VIRTUAL_MACHINE_PREFIX = "atelier-end-to-end-";
const LIBVIRT_CONNECTION = "qemu:///system";
const DESKTOP_SSH_USER = "tester";
const HOME_DIRECTORY = homedir();
const BASE_IMAGE_PATH = "/var/lib/libvirt/images/atelier/ubuntu-26.04-desktop.qcow2";
const SSH_KEY_PATH = join(HOME_DIRECTORY, ".config/atelier/virtual-machines/test-key");
const BRANCH_PATTERN = /^[A-Za-z0-9._/-]+$/u;
const WHITESPACE_PATTERN = /\s+/u;
const STARTUP_ATTEMPTS = 90;
const REBOOT_ATTEMPTS = 90;
const VIRTUAL_MACHINE_DELAY_MS = 2000;
const BOOT_ID_COMMAND = "cat /proc/sys/kernel/random/boot_id";

const IDEMPOTENCE_MARKERS = [
    "already installed",
    "already converged",
    "all files are applied",
    "all tools are installed",
];

const SSH_OPTIONS = [
    "-o",
    "BatchMode=yes",
    "-o",
    "ConnectTimeout=5",
    "-o",
    "StrictHostKeyChecking=no",
    "-o",
    "UserKnownHostsFile=/dev/null",
];

const REMOVE_OPTIONS = {
    force: true,
    recursive: true,
};

const USAGE = `Usage: test-end-to-end <profile> [--no-bootstrap]

Run a manual end-to-end check using a pushed branch.

Arguments:
  profile  One of: ${PROFILES.join(", ")}

Options:
  --no-bootstrap  Skip automatic bootstrap for manual setup.
  -h, --help      Show this help.`;

let activeDesktopDomainName: null | string = null;
let activeVirtualMachineName: null | string = null;
let temporaryDirectory: null | string = null;

/**
 * Reads one line from the checklist input.
 *
 * @param reader - Checklist input reader.
 * @param prompt - Prompt text.
 *
 * @returns Answer text.
 *
 * @example
 * const answer = await askQuestion(reader, "Continue? ");
 */
async function askQuestion(reader: ChecklistReader, prompt: string): Promise<string> {
    // eslint-disable-next-line promise/avoid-new
    return new Promise((resolve) => {
        reader.question(prompt, resolve);
    });
}

/**
 * Bootstraps the desktop virtual machine from the pushed branch.
 *
 * @param address - Virtual machine SSH address.
 * @param profile - Active profile.
 * @param branch - Pushed branch name.
 *
 * @returns Combined command output.
 *
 * @throws {Error} When bootstrap fails.
 *
 * @example
 * const output = await bootstrapDesktop("192.168.122.10", "desktop", "main");
 */
async function bootstrapDesktop(address: string, profile: string, branch: string): Promise<string> {
    await copyDesktopBootstrapScript(address);
    const source = buildBootstrapSource(branch);
    const command = buildBootstrapCommand(profile, source);
    const result = await executeDesktopSsh(address, command);
    ensureSuccess(result, "bootstrap");

    return `${result.stdout}\n${result.stderr}`;
}

/**
 * Runs or prepares the desktop bootstrap step.
 *
 * @param options - Desktop bootstrap options.
 *
 * @returns Manual bootstrap command, or null when bootstrap ran automatically.
 *
 * @example
 * const command = await bootstrapDesktopForCheck({ address: "192.168.122.10", branch: "main", noBootstrap: true, profile: "desktop" });
 */
async function bootstrapDesktopForCheck(options: DesktopBootstrapOptions): Promise<null | string> {
    const { address, branch, noBootstrap, profile } = options;

    if (noBootstrap) {
        const script = await buildManualBootstrapScript(branch);
        await copyDesktopBootstrapScript(address, script);

        return buildManualBootstrapCommand(profile);
    }

    writeInfo("Running bootstrap...");
    await bootstrapDesktop(address, profile, branch);
    await runDesktopDoctor(address);
    writeInfo("Rerunning bootstrap...");
    const output = await bootstrapDesktop(address, profile, branch);
    checkIdempotence(output);
    await runDesktopDoctor(address);
    await rebootDesktop(address);
    await runDesktopDoctor(address);

    return null;
}

/**
 * Bootstraps the server virtual machine from the pushed branch.
 *
 * @param name - Virtual machine name.
 * @param profile - Active profile.
 * @param branch - Pushed branch name.
 *
 * @returns Combined command output.
 *
 * @throws {Error} When bootstrap fails.
 *
 * @example
 * const output = await bootstrapServer("atelier-end-to-end-server", "server", "main");
 */
async function bootstrapServer(name: string, profile: string, branch: string): Promise<string> {
    await copyServerBootstrapScript(name);
    const source = buildBootstrapSource(branch);
    const command = buildBootstrapCommand(profile, source);
    const result = await executeMultipass(name, command);
    ensureSuccess(result, "bootstrap");

    return `${result.stdout}\n${result.stderr}`;
}

/**
 * Runs or prepares the server bootstrap step.
 *
 * @param options - Server bootstrap options.
 *
 * @returns Manual bootstrap command, or null when bootstrap ran automatically.
 *
 * @example
 * const command = await bootstrapServerForCheck({ branch: "main", name: "atelier-end-to-end-server", noBootstrap: true, profile: "server" });
 */
async function bootstrapServerForCheck(options: ServerBootstrapOptions): Promise<null | string> {
    const { branch, name, noBootstrap, profile } = options;

    if (noBootstrap) {
        const script = await buildManualBootstrapScript(branch);
        await copyServerBootstrapScript(name, script);

        return buildManualBootstrapCommand(profile);
    }

    writeInfo("Running bootstrap...");
    await bootstrapServer(name, profile, branch);
    await runServerDoctor(name);
    writeInfo("Rerunning bootstrap...");
    const output = await bootstrapServer(name, profile, branch);
    checkIdempotence(output);
    await runServerDoctor(name);
    await rebootServer(name);
    await runServerDoctor(name);

    return null;
}

/**
 * Builds the bootstrap shell command.
 *
 * @param profile - Active profile.
 * @param source - Repository source.
 *
 * @returns Shell command.
 *
 * @example
 * const command = buildBootstrapCommand("server", "https://example.com/repo.git?ref=main");
 */
function buildBootstrapCommand(profile: string, source: string): string {
    return `ATELIER_REPOSITORY_URL="${source}" MISE_GITHUB_ATTESTATIONS=false MISE_SLSA=false bash /tmp/atelier-bootstrap.sh "${profile}"`;
}

/**
 * Builds the repository source for a pushed branch.
 *
 * @param branch - Pushed branch name.
 *
 * @returns Repository source.
 *
 * @example
 * const source = buildBootstrapSource("main");
 */
function buildBootstrapSource(branch: string): string {
    return `${REPOSITORY_URL}?ref=${branch}`;
}

/**
 * Builds the manual bootstrap command.
 *
 * @param profile - Active profile.
 *
 * @returns Shell command.
 *
 * @example
 * const command = buildManualBootstrapCommand("desktop");
 */
function buildManualBootstrapCommand(profile: string): string {
    return `bash /tmp/atelier-bootstrap.sh ${profile}`;
}

/**
 * Builds the wrapped bootstrap script for manual runs.
 *
 * @param branch - Pushed branch name.
 *
 * @returns Bootstrap script content.
 *
 * @example
 * const script = await buildManualBootstrapScript("main");
 */
async function buildManualBootstrapScript(branch: string): Promise<string> {
    const script = await Bun.file(BOOTSTRAP_SCRIPT_PATH).text();
    const source = buildBootstrapSource(branch);

    const configuration = [
        "#!/usr/bin/env bash",
        "",
        `export ATELIER_REPOSITORY_URL="${source}"`,
        "export MISE_GITHUB_ATTESTATIONS=false",
        "export MISE_SLSA=false",
        "",
    ].join("\n");

    return `${configuration}${script}`;
}

/**
 * Checks that the bootstrap rerun reports converged state.
 *
 * @param output - Rerun output.
 *
 * @throws {Error} When the rerun is not idempotent.
 *
 * @example
 * checkIdempotence(output);
 */
function checkIdempotence(output: string): void {
    const missing = IDEMPOTENCE_MARKERS.filter((marker) => !output.includes(marker));
    const hasMissing = missing.length > 0;

    if (hasMissing) {
        const names = missing.join(", ");
        writeInfo(output);
        throw new Error(`Bootstrap rerun was not idempotent: missing ${names}`);
    }
}

/**
 * Removes a desktop libvirt domain.
 *
 * @param name - Domain name.
 *
 * @example
 * await cleanupDesktopDomain("atelier-end-to-end-desktop");
 */
async function cleanupDesktopDomain(name: string): Promise<void> {
    const exists = await desktopDomainExists(name);
    const missing = !exists;

    if (missing) {
        return;
    }

    writeInfo(`Removing ${name}...`);
    await runVirsh(["destroy", name]);
    await runVirsh(["undefine", name]);
}

/**
 * Deletes a Multipass virtual machine.
 *
 * @param name - Virtual machine name.
 *
 * @example
 * await cleanupMultipassVirtualMachine("atelier-end-to-end-server");
 */
async function cleanupMultipassVirtualMachine(name: string): Promise<void> {
    const exists = await virtualMachineExists(name);
    const missing = !exists;

    if (missing) {
        return;
    }

    writeInfo(`Removing ${name}...`);
    await runMultipass(["delete", "--purge", name]);
}

/**
 * Cleans up active virtual machines, domains, and temporary files.
 *
 * @example
 * await cleanupResources();
 */
async function cleanupResources(): Promise<void> {
    const domainName = activeDesktopDomainName;
    activeDesktopDomainName = null;
    const hasDomain = domainName !== null;

    if (hasDomain) {
        await cleanupDesktopDomain(domainName);
    }

    const virtualMachineName = activeVirtualMachineName;
    activeVirtualMachineName = null;
    const hasVirtualMachine = virtualMachineName !== null;

    if (hasVirtualMachine) {
        await cleanupMultipassVirtualMachine(virtualMachineName);
    }

    await removeTemporaryArtifacts();
}

/**
 * Copies the bootstrap script into the desktop virtual machine.
 *
 * @param address - Virtual machine SSH address.
 * @param scriptContent - Script content to copy, or null for the local script.
 *
 * @throws {Error} When the copy fails.
 *
 * @example
 * await copyDesktopBootstrapScript("192.168.122.10");
 */
async function copyDesktopBootstrapScript(address: string, scriptContent: null | string = null): Promise<void> {
    writeInfo("Copying bootstrap script...");
    const script = scriptContent ?? (await Bun.file(BOOTSTRAP_SCRIPT_PATH).text());

    const result = await runCommand({
        commandArguments: [
            "ssh",
            "-i",
            SSH_KEY_PATH,
            ...SSH_OPTIONS,
            `${DESKTOP_SSH_USER}@${address}`,
            "cat > /tmp/atelier-bootstrap.sh",
        ],
        stdin: script,
    });

    ensureSuccess(result, "copy bootstrap script");
}

/**
 * Copies the bootstrap script into the server virtual machine.
 *
 * @param name - Virtual machine name.
 * @param scriptContent - Script content to copy, or null for the local script.
 *
 * @throws {Error} When the copy fails.
 *
 * @example
 * await copyServerBootstrapScript("atelier-end-to-end-server");
 */
async function copyServerBootstrapScript(name: string, scriptContent: null | string = null): Promise<void> {
    writeInfo("Copying bootstrap script...");
    const usesLocalScript = scriptContent === null;

    if (usesLocalScript) {
        const result = await runMultipass(["transfer", BOOTSTRAP_SCRIPT_PATH, `${name}:/tmp/atelier-bootstrap.sh`]);
        ensureSuccess(result, "copy bootstrap script");

        return;
    }

    const temporaryParent = homedir();
    const temporaryPrefix = join(temporaryParent, "atelier-end-to-end-");
    const directory = await mkdtemp(temporaryPrefix);

    try {
        const scriptPath = join(directory, "bootstrap.sh");
        await writeFile(scriptPath, scriptContent);
        const result = await runMultipass(["transfer", scriptPath, `${name}:/tmp/atelier-bootstrap.sh`]);
        ensureSuccess(result, "copy bootstrap script");
    } finally {
        await rm(directory, {
            force: true,
            recursive: true,
        });
    }
}

/**
 * Creates a copy-on-write overlay from the base desktop image.
 *
 * @param overlayPath - Overlay disk path.
 *
 * @throws {Error} When creating the overlay fails.
 *
 * @example
 * await createDesktopOverlay("/tmp/overlay.qcow2");
 */
async function createDesktopOverlay(overlayPath: string): Promise<void> {
    const result = await runCommand({
        commandArguments: ["qemu-img", "create", "-f", "qcow2", "-F", "qcow2", "-b", BASE_IMAGE_PATH, overlayPath],
    });

    ensureSuccess(result, "overlay");
}

/**
 * Checks whether a libvirt domain exists.
 *
 * @param name - Domain name.
 *
 * @returns Whether the domain exists.
 *
 * @example
 * const exists = await desktopDomainExists("atelier-end-to-end-desktop");
 */
async function desktopDomainExists(name: string): Promise<boolean> {
    const result = await runVirsh(["dominfo", name]);
    const exists = result.exitCode === 0;

    return exists;
}

/**
 * Removes a stale desktop domain before starting a check.
 *
 * @param name - Domain name.
 *
 * @example
 * await ensureDesktopDomainAbsent("atelier-end-to-end-desktop");
 */
async function ensureDesktopDomainAbsent(name: string): Promise<void> {
    const exists = await desktopDomainExists(name);

    if (exists) {
        writeWarning(`Removing stale libvirt domain: ${name}`);
        await cleanupDesktopDomain(name);
    }
}

/**
 * Checks the desktop base image and SSH key.
 *
 * @example
 * await ensureDesktopHostArtifacts();
 */
async function ensureDesktopHostArtifacts(): Promise<void> {
    const baseExists = await pathExists(BASE_IMAGE_PATH);
    const baseMissing = !baseExists;

    if (baseMissing) {
        writeError(`Desktop base image is missing: ${BASE_IMAGE_PATH}`);
        writeError("See documentation/development.md for base virtual machine setup.");
        process.exit(EXIT_FAILURE);
    }

    const keyExists = await pathExists(SSH_KEY_PATH);
    const keyMissing = !keyExists;

    if (keyMissing) {
        writeError(`Desktop SSH key is missing: ${SSH_KEY_PATH}`);
        writeError("See documentation/development.md for base virtual machine setup.");
        process.exit(EXIT_FAILURE);
    }
}

/**
 * Checks host tools and desktop base artifacts.
 *
 * @param profile - Active profile.
 *
 * @example
 * await ensureHostTools("desktop");
 */
async function ensureHostTools(profile: string): Promise<void> {
    const desktop = isDesktopProfile(profile);
    const required = desktop ? ["git", "qemu-img", "ssh", "virsh"] : ["git", "multipass"];
    const missing = required.filter((command) => Bun.which(command) === null);
    const hasMissing = missing.length > 0;

    if (hasMissing) {
        const names = missing.join(", ");
        writeError(`Missing required commands: ${names}`);

        const instruction =
            desktop ?
                "Install them with: sudo apt install git libvirt-daemon-system qemu-system-x86 qemu-utils openssh-client virt-viewer"
            :   "Install git with sudo apt install git and Multipass with sudo snap install multipass";

        writeError(instruction);
        process.exit(EXIT_FAILURE);
    }

    if (desktop) {
        await ensureDesktopHostArtifacts();
    }
}

/**
 * Checks that the Multipass virtual machine name is unused.
 *
 * @param name - Virtual machine name.
 *
 * @example
 * await ensureMultipassVirtualMachineAbsent("atelier-end-to-end-server");
 */
async function ensureMultipassVirtualMachineAbsent(name: string): Promise<void> {
    const exists = await virtualMachineExists(name);

    if (exists) {
        writeError(`Multipass virtual machine already exists: ${name}`);
        writeError(`Delete it with: multipass delete --purge ${name}`);
        process.exit(EXIT_FAILURE);
    }
}

/**
 * Throws when a command fails.
 *
 * @param result - Command result.
 * @param label - Step name.
 *
 * @throws {Error} When the command failed.
 *
 * @example
 * ensureSuccess(result, "bootstrap");
 */
function ensureSuccess(result: CommandResult, label: string): void {
    const failed = result.exitCode !== 0;

    if (failed) {
        const message = failedMessage(result, label);
        throw new Error(message);
    }
}

/**
 * Runs a command inside the desktop virtual machine over SSH.
 *
 * @param address - Virtual machine SSH address.
 * @param command - Shell command to run.
 *
 * @returns Command result.
 *
 * @example
 * const result = await executeDesktopSsh("192.168.122.10", "mise --version");
 */
async function executeDesktopSsh(address: string, command: string): Promise<CommandResult> {
    return runCommand({
        commandArguments: ["ssh", "-i", SSH_KEY_PATH, ...SSH_OPTIONS, `${DESKTOP_SSH_USER}@${address}`, command],
    });
}

/**
 * Runs a command inside the server virtual machine.
 *
 * @param name - Virtual machine name.
 * @param command - Shell command to run.
 *
 * @returns Command result.
 *
 * @example
 * const result = await executeMultipass("atelier-end-to-end-server", "mise --version");
 */
async function executeMultipass(name: string, command: string): Promise<CommandResult> {
    return runMultipass(["exec", name, "--", "bash", "-lc", command]);
}

/**
 * Builds the failure message for a command result.
 *
 * @param result - Command result.
 * @param label - Step name.
 *
 * @returns Failure message.
 *
 * @example
 * const message = failedMessage(result, "bootstrap");
 */
function failedMessage(result: CommandResult, label: string): string {
    const stderr = result.stderr.trim();
    const hasStderr = stderr !== "";
    const output = hasStderr ? stderr : result.stdout.trim();

    return `${label} failed: ${output}`;
}

/**
 * Reads the desktop virtual machine boot identifier.
 *
 * @param address - Virtual machine SSH address.
 *
 * @returns Boot identifier.
 *
 * @throws {Error} When reading the boot identifier fails.
 *
 * @example
 * const bootId = await getDesktopBootId("192.168.122.10");
 */
async function getDesktopBootId(address: string): Promise<string> {
    const result = await executeDesktopSsh(address, BOOT_ID_COMMAND);
    ensureSuccess(result, "boot identifier");

    return result.stdout.trim();
}

/**
 * Reads the server virtual machine boot identifier.
 *
 * @param name - Virtual machine name.
 *
 * @returns Boot identifier.
 *
 * @throws {Error} When reading the boot identifier fails.
 *
 * @example
 * const bootId = await getServerBootId("atelier-end-to-end-server");
 */
async function getServerBootId(name: string): Promise<string> {
    const result = await executeMultipass(name, BOOT_ID_COMMAND);
    ensureSuccess(result, "boot identifier");

    return result.stdout.trim();
}

/**
 * Handles interrupt signals.
 *
 * @example
 * handleInterrupt();
 */
function handleInterrupt(): void {
    void stopAfterSignal("SIGINT");
}

/**
 * Handles termination signals.
 *
 * @example
 * handleTerminate();
 */
function handleTerminate(): void {
    void stopAfterSignal("SIGTERM");
}

/**
 * Launches the server virtual machine.
 *
 * @param name - Virtual machine name.
 *
 * @throws {Error} When launch fails.
 *
 * @example
 * await launchMultipassVirtualMachine("atelier-end-to-end-server");
 */
async function launchMultipassVirtualMachine(name: string): Promise<void> {
    writeInfo(`Launching ${name}...`);

    const commandArguments = [
        "launch",
        MULTIPASS_IMAGE,
        "--name",
        name,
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
 * Opens the graphical viewer or prints a fallback command.
 *
 * @param name - Domain name.
 *
 * @example
 * launchViewer("atelier-end-to-end-desktop");
 */
function launchViewer(name: string): void {
    const command = `virt-viewer --connect ${LIBVIRT_CONNECTION} ${name}`;
    const hasViewer = Bun.which("virt-viewer") !== null;
    const missing = !hasViewer;

    if (missing) {
        writeWarning("virt-viewer is not installed; connect manually.");
        writeInfo(command);
        return;
    }

    writeInfo("Opening virtual machine viewer...");

    const viewer = Bun.spawn(["virt-viewer", "--connect", LIBVIRT_CONNECTION, name], {
        stderr: "ignore",
        stdin: "ignore",
        stdout: "ignore",
    });

    viewer.unref();
}

/**
 * Runs the end-to-end command-line interface.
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

    const noBootstrap = commandArguments.includes("--no-bootstrap");
    const remainingArguments = commandArguments.filter((argument) => argument !== "--no-bootstrap");
    const profile = readProfile(remainingArguments);

    try {
        await ensureHostTools(profile);
        const branch = await verifyRepositoryState();
        const desktop = isDesktopProfile(profile);

        const passed =
            desktop ?
                await runDesktopCheck(profile, branch, noBootstrap)
            :   await runServerCheck(profile, branch, noBootstrap);

        const exitCode = passed ? 0 : EXIT_FAILURE;
        process.exit(exitCode);
    } catch (error) {
        const isError = error instanceof Error;
        const message = isError ? error.message : String(error);
        writeError(message);
        process.exit(EXIT_FAILURE);
    }
}

/**
 * Creates and starts the disposable desktop virtual machine.
 *
 * @param name - Domain name.
 *
 * @returns Virtual machine SSH address.
 *
 * @throws {Error} When preparation fails.
 *
 * @example
 * const address = await prepareDesktopVirtualMachine("atelier-end-to-end-desktop");
 */
async function prepareDesktopVirtualMachine(name: string): Promise<string> {
    writeInfo("Preparing desktop virtual machine...");
    const temporaryParent = tmpdir();
    const temporaryPrefix = join(temporaryParent, "atelier-end-to-end-");
    const directory = await mkdtemp(temporaryPrefix);
    temporaryDirectory = directory;
    await chmod(directory, TEMPORARY_DIRECTORY_PERMISSIONS);
    const overlayPath = join(directory, "overlay.qcow2");
    const domainPath = join(directory, "domain.xml");
    await createDesktopOverlay(overlayPath);
    const accessArguments = ["setfacl", "-m", "u:libvirt-qemu:rw-", overlayPath];
    const accessResult = await runCommand({ commandArguments: accessArguments });
    ensureSuccess(accessResult, "overlay permissions");

    const domainOptions = {
        name,
        overlayPath,
    };

    const configuration = buildDesktopDomainConfiguration(domainOptions);
    await writeFile(domainPath, configuration);
    const defineResult = await runVirsh(["define", domainPath]);
    ensureSuccess(defineResult, "define");
    const startResult = await runVirsh(["start", name]);
    ensureSuccess(startResult, "start");

    return waitForDesktopSsh(name);
}

/**
 * Presents the manual checklist.
 *
 * @param profile - Active profile.
 * @param bootstrapCommand - Bootstrap command shown for manual setup, or null.
 *
 * @returns Whether every answered item passed.
 *
 * @example
 * const passed = await presentChecklist("server", null);
 */
async function presentChecklist(profile: string, bootstrapCommand: null | string = null): Promise<boolean> {
    const items = checklistFor(profile);

    const reader = createInterface({
        input: process.stdin,
        output: process.stdout,
    });

    const instructions = instructionsFor(profile, bootstrapCommand);
    writeHeading("Manual setup");

    for (const instruction of instructions) {
        writeInfo(`- ${instruction}`);
    }

    writeHeading("Manual checklist");
    writeInfo("Answer y for pass, n for fail, or s to skip.");
    const results = await readChecklistAnswers(reader, items);
    reader.close();
    const passedCount = results.filter((answer) => answer === "pass").length;
    const failedCount = results.filter((answer) => answer === "fail").length;
    const skippedCount = results.filter((answer) => answer === "skip").length;
    writeInfo(`Checklist summary: ${passedCount} pass, ${failedCount} fail, ${skippedCount} skip`);
    const failed = failedCount > 0;

    if (failed) {
        writeError("Manual checklist failed.");
        return false;
    }

    writeSuccess("Manual checklist passed.");

    return true;
}

/**
 * Reads one checklist answer.
 *
 * @param reader - Checklist input reader.
 * @param item - Checklist item.
 *
 * @returns Checklist answer.
 *
 * @example
 * const answer = await readChecklistAnswer(reader, "Shell works.");
 */
async function readChecklistAnswer(reader: ChecklistReader, item: string): Promise<ChecklistAnswer> {
    const answerText = await askQuestion(reader, `${item} [y/n/s]: `);
    const trimmed = answerText.trim();
    const normalized = trimmed.toLowerCase();
    const isPass = normalized === "y";

    if (isPass) {
        return "pass";
    }

    const isFail = normalized === "n";

    if (isFail) {
        return "fail";
    }

    const isSkip = normalized === "s";

    if (isSkip) {
        return "skip";
    }

    writeInfo("Answer y, n, or s.");

    return readChecklistAnswer(reader, item);
}

/**
 * Reads all checklist answers.
 *
 * @param reader - Checklist input reader.
 * @param items - Remaining checklist items.
 *
 * @returns Checklist answers.
 *
 * @example
 * const answers = await readChecklistAnswers(reader, items);
 */
async function readChecklistAnswers(reader: ChecklistReader, items: Array<string>): Promise<Array<ChecklistAnswer>> {
    const [item, ...remaining] = items;
    const missing = item === undefined;

    if (missing) {
        return [];
    }

    const answer = await readChecklistAnswer(reader, item);
    const rest = await readChecklistAnswers(reader, remaining);

    return [answer, ...rest];
}

/**
 * Reads and validates the profile argument.
 *
 * @param commandArguments - Command-line arguments.
 *
 * @returns Valid profile name.
 *
 * @example
 * const profile = readProfile(["server"]);
 */
function readProfile(commandArguments: Array<string>): string {
    const [profile = "", ...remaining] = commandArguments;
    const hasRemaining = remaining.length > 0;

    if (hasRemaining) {
        const unexpected = remaining.join(" ");
        writeError(`Unexpected arguments: ${unexpected}`);
        writeError("Run test-end-to-end --help for usage.");
        process.exit(EXIT_FAILURE);
    }

    const missingProfile = profile === "";

    if (missingProfile) {
        writeError("Missing profile.");
        writeError("Run test-end-to-end --help for usage.");
        process.exit(EXIT_FAILURE);
    }

    const valid = PROFILES.includes(profile);
    const invalid = !valid;

    if (invalid) {
        const expected = PROFILES.join(", ");
        writeError(`Unknown profile: ${profile}`);
        writeError(`Expected one of: ${expected}`);
        writeError("Run test-end-to-end --help for usage.");
        process.exit(EXIT_FAILURE);
    }

    return profile;
}

/**
 * Checks whether the desktop virtual machine is ready over SSH.
 *
 * @param address - Virtual machine SSH address, or null.
 *
 * @returns Ready SSH address, or null.
 *
 * @example
 * const readyAddress = await readyDesktopAddress("192.168.122.10");
 */
async function readyDesktopAddress(address: null | string): Promise<null | string> {
    const missing = address === null;

    if (missing) {
        return null;
    }

    const result = await executeDesktopSsh(address, "true");
    const ready = result.exitCode === 0;
    const readyAddress = ready ? address : null;

    return readyAddress;
}

/**
 * Reboots the desktop virtual machine and waits for it to return.
 *
 * @param address - Virtual machine SSH address.
 *
 * @throws {Error} When reboot confirmation times out.
 *
 * @example
 * await rebootDesktop("192.168.122.10");
 */
async function rebootDesktop(address: string): Promise<void> {
    writeInfo("Rebooting desktop virtual machine...");
    const previousBootId = await getDesktopBootId(address);
    await executeDesktopSsh(address, "sudo reboot");
    await waitForDesktopBootChange(address, previousBootId);
}

/**
 * Reboots the server virtual machine and waits for it to return.
 *
 * @param name - Virtual machine name.
 *
 * @throws {Error} When reboot confirmation times out.
 *
 * @example
 * await rebootServer("atelier-end-to-end-server");
 */
async function rebootServer(name: string): Promise<void> {
    writeInfo("Rebooting server virtual machine...");
    const previousBootId = await getServerBootId(name);
    const result = await runMultipass(["restart", name]);
    ensureSuccess(result, "reboot");
    await waitForServerBootChange(name, previousBootId);
}

/**
 * Removes local temporary artifacts.
 *
 * @example
 * await removeTemporaryArtifacts();
 */
async function removeTemporaryArtifacts(): Promise<void> {
    const directory = temporaryDirectory;
    temporaryDirectory = null;
    const missing = directory === null;

    if (missing) {
        return;
    }

    await rm(directory, REMOVE_OPTIONS);
}

/**
 * Prints how to connect to the end-to-end virtual machine.
 *
 * @param profile - Active profile.
 * @param target - SSH address or virtual machine name.
 *
 * @example
 * reportConnection("server", "atelier-end-to-end-server");
 */
function reportConnection(profile: string, target: string): void {
    const desktop = isDesktopProfile(profile);

    if (desktop) {
        writeInfo(`Viewer command: virt-viewer --connect ${LIBVIRT_CONNECTION} ${target}`);
        writeInfo(`SSH command: ssh -i ${SSH_KEY_PATH} ${DESKTOP_SSH_USER}@${target}`);
        return;
    }

    writeInfo(`Connect with: multipass shell ${target}`);
}

/**
 * Runs the desktop end-to-end check.
 *
 * @param profile - Active profile.
 * @param branch - Pushed branch name.
 * @param noBootstrap - Whether bootstrap runs manually.
 *
 * @returns Whether the checklist passed.
 *
 * @example
 * const passed = await runDesktopCheck("desktop", "main", false);
 */
async function runDesktopCheck(profile: string, branch: string, noBootstrap: boolean): Promise<boolean> {
    const name = `${VIRTUAL_MACHINE_PREFIX}${profile}`;
    await ensureDesktopDomainAbsent(name);
    activeDesktopDomainName = name;
    process.once("SIGINT", handleInterrupt);
    process.once("SIGTERM", handleTerminate);

    try {
        writeHeading(`${profile} end-to-end check`);
        const address = await prepareDesktopVirtualMachine(name);

        const bootstrapCommand = await bootstrapDesktopForCheck({
            address,
            branch,
            noBootstrap,
            profile,
        });

        launchViewer(name);
        reportConnection(profile, address);
        return await presentChecklist(profile, bootstrapCommand);
    } finally {
        process.off("SIGINT", handleInterrupt);
        process.off("SIGTERM", handleTerminate);
        await cleanupResources();
    }
}

/**
 * Runs doctor inside the desktop virtual machine.
 *
 * @param address - Virtual machine SSH address.
 *
 * @throws {Error} When doctor fails or reports a failure.
 *
 * @example
 * await runDesktopDoctor("192.168.122.10");
 */
async function runDesktopDoctor(address: string): Promise<void> {
    writeInfo("Running doctor...");
    const command = `export PATH="$HOME/.local/bin:$PATH" && cd "$HOME/.dotfiles" && mise run doctor`;
    const result = await executeDesktopSsh(address, command);
    ensureSuccess(result, "doctor");
    const output = `${result.stdout}\n${result.stderr}`;
    validateDoctorOutput(output);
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
 * Runs the server end-to-end check.
 *
 * @param profile - Active profile.
 * @param branch - Pushed branch name.
 * @param noBootstrap - Whether bootstrap runs manually.
 *
 * @returns Whether the checklist passed.
 *
 * @example
 * const passed = await runServerCheck("server", "main", false);
 */
async function runServerCheck(profile: string, branch: string, noBootstrap: boolean): Promise<boolean> {
    const name = `${VIRTUAL_MACHINE_PREFIX}${profile}`;
    await ensureMultipassVirtualMachineAbsent(name);
    activeVirtualMachineName = name;
    process.once("SIGINT", handleInterrupt);
    process.once("SIGTERM", handleTerminate);

    try {
        writeHeading(`${profile} end-to-end check`);
        await launchMultipassVirtualMachine(name);

        const bootstrapCommand = await bootstrapServerForCheck({
            branch,
            name,
            noBootstrap,
            profile,
        });

        reportConnection(profile, name);
        return await presentChecklist(profile, bootstrapCommand);
    } finally {
        process.off("SIGINT", handleInterrupt);
        process.off("SIGTERM", handleTerminate);
        await cleanupResources();
    }
}

/**
 * Runs doctor inside the server virtual machine.
 *
 * @param name - Virtual machine name.
 *
 * @throws {Error} When doctor fails or reports a failure.
 *
 * @example
 * await runServerDoctor("atelier-end-to-end-server");
 */
async function runServerDoctor(name: string): Promise<void> {
    writeInfo("Running doctor...");
    const command = `export PATH="$HOME/.local/bin:$PATH" && cd "$HOME/.dotfiles" && mise run doctor`;
    const result = await executeMultipass(name, command);
    ensureSuccess(result, "doctor");
    const output = `${result.stdout}\n${result.stderr}`;
    validateDoctorOutput(output);
}

/**
 * Runs the libvirt command-line interface.
 *
 * @param commandArguments - Arguments for virsh.
 *
 * @returns Command result.
 *
 * @example
 * const result = await runVirsh(["list"]);
 */
async function runVirsh(commandArguments: Array<string>): Promise<CommandResult> {
    return runCommand({
        commandArguments: ["virsh", "--connect", LIBVIRT_CONNECTION, ...commandArguments],
    });
}

/**
 * Cleans up artifacts and exits after a signal.
 *
 * @param signal - Received signal.
 *
 * @example
 * await stopAfterSignal("SIGINT");
 */
async function stopAfterSignal(signal: NodeJS.Signals): Promise<void> {
    await cleanupResources();
    const isInterrupt = signal === "SIGINT";
    const exitCode = isInterrupt ? EXIT_INTERRUPT : EXIT_TERMINATE;
    process.exit(exitCode);
}

/**
 * Checks whether a command result reports a clean doctor run.
 *
 * @param output - Doctor output.
 *
 * @throws {Error} When doctor reports a failure.
 *
 * @example
 * validateDoctorOutput(output);
 */
function validateDoctorOutput(output: string): void {
    const hasSummary = output.includes("Doctor summary:");
    const clean = output.includes("0 fail");
    const valid = hasSummary && clean;
    const invalid = !valid;

    if (invalid) {
        writeInfo(output);
        throw new Error("Doctor did not report a clean result.");
    }
}

/**
 * Verifies the working tree and pushed branch state.
 *
 * @returns Current branch name.
 *
 * @throws {Error} When the tree or branch state is not ready.
 *
 * @example
 * const branch = await verifyRepositoryState();
 */
async function verifyRepositoryState(): Promise<string> {
    const statusResult = await runCommand({
        commandArguments: ["git", "status", "--porcelain"],
    });

    const statusFailed = statusResult.exitCode !== 0;

    if (statusFailed) {
        const message = failedMessage(statusResult, "git status");
        throw new Error(message);
    }

    const dirty = statusResult.stdout.trim() !== "";

    if (dirty) {
        throw new Error("Working tree is not clean. Commit or stash changes, then rerun.");
    }

    const branchResult = await runCommand({
        commandArguments: ["git", "symbolic-ref", "--short", "HEAD"],
    });

    const branchFailed = branchResult.exitCode !== 0;

    if (branchFailed) {
        throw new Error("HEAD is detached. Check out a branch and push it.");
    }

    const branch = branchResult.stdout.trim();
    const validBranch = BRANCH_PATTERN.test(branch);
    const invalidBranch = !validBranch;

    if (invalidBranch) {
        throw new Error(`Branch name is not supported: ${branch}`);
    }

    const remoteResult = await runCommand({
        commandArguments: ["git", "ls-remote", "--heads", "origin", branch],
    });

    const remoteFailed = remoteResult.exitCode !== 0;

    if (remoteFailed) {
        const message = failedMessage(remoteResult, "git ls-remote");
        throw new Error(message);
    }

    const remoteLine = remoteResult.stdout.trim();
    const remoteMissing = remoteLine === "";

    if (remoteMissing) {
        throw new Error(`Branch ${branch} is not on origin. Push it with: git push -u origin ${branch}`);
    }

    const remoteCommit = remoteLine.split(WHITESPACE_PATTERN)[0] ?? "";

    const headResult = await runCommand({
        commandArguments: ["git", "rev-parse", "HEAD"],
    });

    const headFailed = headResult.exitCode !== 0;

    if (headFailed) {
        const message = failedMessage(headResult, "git rev-parse");
        throw new Error(message);
    }

    const localCommit = headResult.stdout.trim();
    const mismatch = localCommit !== remoteCommit;

    if (mismatch) {
        throw new Error(`Local commit does not match origin/${branch}. Push or pull first.`);
    }

    return branch;
}

/**
 * Finds the desktop virtual machine IPv4 address.
 *
 * @param name - Domain name.
 *
 * @returns IPv4 address, or null when not available.
 *
 * @example
 * const address = await virtualMachineAddress("atelier-end-to-end-desktop");
 */
async function virtualMachineAddress(name: string): Promise<null | string> {
    const result = await runVirsh(["domifaddr", name, "--source", "lease"]);
    const failed = result.exitCode !== 0;

    if (failed) {
        return null;
    }

    return parseVirtualMachineAddress(result.stdout);
}

/**
 * Checks whether a Multipass virtual machine exists.
 *
 * @param name - Virtual machine name.
 *
 * @returns Whether the virtual machine exists.
 *
 * @example
 * const exists = await virtualMachineExists("atelier-end-to-end-server");
 */
async function virtualMachineExists(name: string): Promise<boolean> {
    const result = await runMultipass(["info", name]);
    const exists = result.exitCode === 0;

    return exists;
}

/**
 * Waits for the desktop virtual machine to boot with a new identifier.
 *
 * @param address - Virtual machine SSH address.
 * @param previousBootId - Boot identifier before reboot.
 * @param attempt - Current attempt number.
 *
 * @throws {Error} When reboot confirmation times out.
 *
 * @example
 * await waitForDesktopBootChange("192.168.122.10", "boot-id");
 */
async function waitForDesktopBootChange(address: string, previousBootId: string, attempt = 0): Promise<void> {
    const result = await executeDesktopSsh(address, BOOT_ID_COMMAND);
    const succeeded = result.exitCode === 0;
    const currentBootId = result.stdout.trim();
    const changed = currentBootId !== previousBootId;
    const nonEmpty = currentBootId !== "";
    const ready = succeeded && changed && nonEmpty;

    if (ready) {
        return;
    }

    const exhausted = attempt + 1 >= REBOOT_ATTEMPTS;

    if (exhausted) {
        throw new Error("Timed out waiting for the desktop virtual machine to reboot.");
    }

    await Bun.sleep(VIRTUAL_MACHINE_DELAY_MS);
    await waitForDesktopBootChange(address, previousBootId, attempt + 1);
}

/**
 * Waits for SSH access to the desktop virtual machine.
 *
 * @param name - Domain name.
 * @param attempt - Current attempt number.
 *
 * @returns Virtual machine SSH address.
 *
 * @throws {Error} When SSH access times out.
 *
 * @example
 * const address = await waitForDesktopSsh("atelier-end-to-end-desktop");
 */
async function waitForDesktopSsh(name: string, attempt = 0): Promise<string> {
    const address = await virtualMachineAddress(name);
    const readyAddress = await readyDesktopAddress(address);
    const ready = readyAddress !== null;

    if (ready) {
        return readyAddress;
    }

    const exhausted = attempt + 1 >= STARTUP_ATTEMPTS;

    if (exhausted) {
        throw new Error("Timed out waiting for the desktop virtual machine SSH server.");
    }

    await Bun.sleep(VIRTUAL_MACHINE_DELAY_MS);
    return waitForDesktopSsh(name, attempt + 1);
}

/**
 * Waits for the server virtual machine to boot with a new identifier.
 *
 * @param name - Virtual machine name.
 * @param previousBootId - Boot identifier before reboot.
 * @param attempt - Current attempt number.
 *
 * @throws {Error} When reboot confirmation times out.
 *
 * @example
 * await waitForServerBootChange("atelier-end-to-end-server", "boot-id");
 */
async function waitForServerBootChange(name: string, previousBootId: string, attempt = 0): Promise<void> {
    const result = await executeMultipass(name, BOOT_ID_COMMAND);
    const succeeded = result.exitCode === 0;
    const currentBootId = result.stdout.trim();
    const changed = currentBootId !== previousBootId;
    const nonEmpty = currentBootId !== "";
    const ready = succeeded && changed && nonEmpty;

    if (ready) {
        return;
    }

    const exhausted = attempt + 1 >= REBOOT_ATTEMPTS;

    if (exhausted) {
        throw new Error("Timed out waiting for the server virtual machine to reboot.");
    }

    await Bun.sleep(VIRTUAL_MACHINE_DELAY_MS);
    await waitForServerBootChange(name, previousBootId, attempt + 1);
}

interface ChecklistReader {
    /** Prompts for input and calls the callback with the answer. */
    question: (prompt: string, callback: (answer: string) => void) => void;
}

interface CommandResult {
    /** Process exit code. */
    exitCode: number;
    /** Standard error output. */
    stderr: string;
    /** Standard output. */
    stdout: string;
}

interface DesktopBootstrapOptions {
    /** Virtual machine SSH address. */
    address: string;
    /** Pushed branch name. */
    branch: string;
    /** Whether bootstrap runs manually. */
    noBootstrap: boolean;
    /** Active profile. */
    profile: string;
}

interface ServerBootstrapOptions {
    /** Pushed branch name. */
    branch: string;
    /** Virtual machine name. */
    name: string;
    /** Whether bootstrap runs manually. */
    noBootstrap: boolean;
    /** Active profile. */
    profile: string;
}

type ChecklistAnswer = "fail" | "pass" | "skip";

const isMain = Bun.main === import.meta.path;

if (isMain) {
    await main();
}
