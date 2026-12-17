import { writeError } from "./terminal.ts";

const EXIT_FAILURE = 1;
const TEXT_ENCODER = new TextEncoder();

/**
 * Converts an unknown thrown value to text.
 *
 * @param error - Thrown value.
 *
 * @returns Error message.
 *
 * @example
 * const message = errorMessage(new Error("failed"));
 */
function errorMessage(error: unknown): string {
    const isError = error instanceof Error;

    if (isError) {
        return error.message;
    }

    return String(error);
}

/**
 * Executes a resolved command.
 *
 * @param options - Resolved command options.
 *
 * @returns Command result.
 *
 * @example
 * const result = await executeCommand(options);
 */
async function executeCommand(options: ExecuteOptions): Promise<CommandResult> {
    if (options.interactive) {
        return runInteractive(options.args, options.env);
    }

    const input = options.stdin;
    const hasInput = input !== undefined;
    const stdin = hasInput ? TEXT_ENCODER.encode(input) : "ignore";

    return runCaptured(options.args, options.env, stdin);
}

/**
 * Builds a failure result.
 *
 * @param message - Error message.
 *
 * @returns Failure result.
 *
 * @example
 * const result = failureResult("failed");
 */
function failureResult(message: string): CommandResult {
    return {
        exitCode: EXIT_FAILURE,
        stderr: message,
        stdout: "",
    };
}

/**
 * Exits when a required command is unavailable.
 *
 * @param commands - Commands that must exist on `PATH`.
 *
 * @example
 * requireCommands(["op", "gh"]);
 */
function requireCommands(commands: Array<string>): void {
    const missing = commands.filter((command) => Bun.which(command) === null);
    const hasMissing = missing.length > 0;

    if (hasMissing) {
        const names = missing.join(", ");
        writeError(`Missing required commands: ${names}`);
        process.exit(EXIT_FAILURE);
    }
}

/**
 * Runs a command and captures its streams.
 *
 * @param args - Command and arguments.
 * @param env - Environment.
 * @param stdin - Standard input bytes.
 *
 * @returns Command result.
 *
 * @example
 * const result = await runCaptured(["cat"], process.env, "hello");
 */
async function runCaptured(
    args: Array<string>,
    env: Record<string, string | undefined>,
    stdin: "ignore" | Uint8Array,
): Promise<CommandResult> {
    const proc = Bun.spawn(args, {
        env,
        stderr: "pipe",
        stdin,
        stdout: "pipe",
    });

    const stdoutResponse = new Response(proc.stdout);
    const stderrResponse = new Response(proc.stderr);
    const stdoutPromise = stdoutResponse.text();
    const stderrPromise = stderrResponse.text();
    const [exitCode, stdout, stderr] = await Promise.all([proc.exited, stdoutPromise, stderrPromise]);

    return {
        exitCode,
        stderr,
        stdout,
    };
}

/**
 * Runs a command and captures its output.
 *
 * @param options - Arguments, environment, and optional standard input.
 *
 * @returns Exit code, standard output, and standard error.
 *
 * @example
 * const result = await runCommand({ args: ["true"] });
 */
async function runCommand(options: CommandOptions): Promise<CommandResult> {
    const env = options.env ?? process.env;
    const command = options.args[0];
    const missingCommand = command === undefined;

    if (missingCommand) {
        return failureResult("No command provided.");
    }

    const path = env.PATH;
    const hasPath = path !== undefined;
    const whichOptions = hasPath ? { PATH: path } : {};
    const executable = Bun.which(command, whichOptions) ?? command;
    const args = [executable, ...options.args.slice(1)];
    const interactive = options.interactive === true;

    try {
        return await executeCommand({
            args,
            env,
            interactive,
            stdin: options.stdin,
        });
    } catch (error) {
        const message = errorMessage(error);

        return failureResult(message);
    }
}

/**
 * Runs a command with inherited terminal streams.
 *
 * @param args - Command and arguments.
 * @param env - Environment.
 *
 * @returns Command result.
 *
 * @example
 * const result = await runInteractive(["true"], process.env);
 */
async function runInteractive(args: Array<string>, env: Record<string, string | undefined>): Promise<CommandResult> {
    const proc = Bun.spawn(args, {
        env,
        stderr: "inherit",
        stdin: "inherit",
        stdout: "inherit",
    });

    const exitCode = await proc.exited;

    return {
        exitCode,
        stderr: "",
        stdout: "",
    };
}

/**
 * Runs a command and exits when it fails.
 *
 * @param options - Arguments, environment, and optional standard input.
 *
 * @example
 * await runOrExit({ args: ["true"] });
 */
async function runOrExit(options: CommandOptions): Promise<void> {
    const result = await runCommand(options);
    const succeeded = result.exitCode === 0;

    if (succeeded) {
        return;
    }

    const message = result.stderr.trim();
    const hasMessage = message !== "";

    if (hasMessage) {
        writeError(message);
    }

    process.exit(EXIT_FAILURE);
}

interface CommandOptions {
    /** Arguments to execute. */
    args: Array<string>;
    /** Optional environment overrides. */
    env?: Record<string, string | undefined>;
    /** Whether to inherit terminal input and output. */
    interactive?: boolean;
    /** Optional standard input. */
    stdin?: string;
}

interface CommandResult {
    /** Process exit code. */
    exitCode: number;
    /** Standard error output. */
    stderr: string;
    /** Standard output. */
    stdout: string;
}

interface ExecuteOptions {
    /** Resolved command and arguments. */
    args: Array<string>;
    /** Resolved environment. */
    env: Record<string, string | undefined>;
    /** Whether to inherit terminal streams. */
    interactive: boolean;
    /** Optional standard input. */
    stdin: string | undefined;
}

export { requireCommands, runCommand, runOrExit };
