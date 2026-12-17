import { writeStderr, writeStdout } from "./log.ts";

const ANSI_BOLD = "\u001B[1m";
const ANSI_GREEN = "\u001B[32m";
const ANSI_RED = "\u001B[31m";
const ANSI_RESET = "\u001B[0m";
const ANSI_YELLOW = "\u001B[33m";

const STATUS_LABELS: Record<Status, string> = {
    fail: "FAIL",
    pass: "PASS",
    warn: "WARN",
};

const STATUS_TONES: Record<Status, string> = {
    fail: ANSI_RED,
    pass: ANSI_GREEN,
    warn: ANSI_YELLOW,
};

/**
 * Applies color only to interactive streams without `NO_COLOR`.
 *
 * @param text - Text to style.
 * @param tone - ANSI color code.
 * @param isTty - Whether the target stream is a terminal.
 *
 * @returns Styled or plain text.
 *
 * @example
 * const text = colorize("done", ANSI_GREEN, true);
 */
function colorize(text: string, tone: string, isTty: boolean | undefined): string {
    const noColor = process.env.NO_COLOR !== undefined;
    const enabled = isTty === true && !noColor;
    const disabled = !enabled;

    if (disabled) {
        return text;
    }

    return `${tone}${text}${ANSI_RESET}`;
}

/**
 * Formats a status line for doctor output.
 *
 * @param status - Status severity.
 * @param message - Human-readable message.
 *
 * @returns Plain status line.
 *
 * @example
 * const line = formatStatus("pass", "command: git");
 */
function formatStatus(status: Status, message: string): string {
    const label = STATUS_LABELS[status];

    return `${label}  ${message}`;
}

/**
 * Writes an error line to standard error.
 *
 * @param message - Text to write.
 *
 * @example
 * writeError("Failed.");
 */
function writeError(message: string): void {
    const text = colorize(message, ANSI_RED, process.stderr.isTTY);
    writeStderr(text);
}

/**
 * Writes a heading to standard output.
 *
 * @param message - Heading text.
 *
 * @example
 * writeHeading("Setup");
 */
function writeHeading(message: string): void {
    const text = colorize(message, ANSI_BOLD, process.stdout.isTTY);
    writeStdout(text);
}

/**
 * Writes an informational line to standard output.
 *
 * @param message - Text to write.
 *
 * @example
 * writeInfo("Reading token...");
 */
function writeInfo(message: string): void {
    writeStdout(message);
}

/**
 * Writes a doctor status line to standard output.
 *
 * @param status - Status severity.
 * @param message - Human-readable message.
 *
 * @example
 * writeStatus("pass", "command: git");
 */
function writeStatus(status: Status, message: string): void {
    const line = formatStatus(status, message);
    const tone = STATUS_TONES[status];
    const text = colorize(line, tone, process.stdout.isTTY);
    writeStdout(text);
}

/**
 * Writes a success line to standard output.
 *
 * @param message - Text to write.
 *
 * @example
 * writeSuccess("Done.");
 */
function writeSuccess(message: string): void {
    const text = colorize(message, ANSI_GREEN, process.stdout.isTTY);
    writeStdout(text);
}

/**
 * Writes usage text to standard output.
 *
 * @param usage - Help and usage text.
 *
 * @example
 * writeUsage("Usage: task [options]");
 */
function writeUsage(usage: string): void {
    writeStdout(usage);
}

/**
 * Writes a warning line to standard output.
 *
 * @param message - Text to write.
 *
 * @example
 * writeWarning("Skipped.");
 */
function writeWarning(message: string): void {
    const text = colorize(message, ANSI_YELLOW, process.stdout.isTTY);
    writeStdout(text);
}

type Status = "fail" | "pass" | "warn";

export { formatStatus, writeError, writeHeading, writeInfo, writeStatus, writeSuccess, writeUsage, writeWarning };
