import { writeStderr } from "./log.ts";

const EXIT_FAILURE = 1;
const TEXT_ENCODER = new TextEncoder();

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
        const [command] = missing;
        writeStderr(`Missing required command: ${command}`);
        process.exit(EXIT_FAILURE);
    }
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
        return {
            exitCode: EXIT_FAILURE,
            stderr: "No command provided.",
            stdout: "",
        };
    }

    const path = env.PATH;
    const hasPath = path !== undefined;
    const whichOptions = hasPath ? { PATH: path } : {};
    const executable = Bun.which(command, whichOptions) ?? command;
    const args = [executable, ...options.args.slice(1)];
    const input = options.stdin;
    const hasInput = input !== undefined;
    const stdin = hasInput ? TEXT_ENCODER.encode(input) : "ignore";

    const proc = Bun.spawn(args, {
        env,
        stderr: "pipe",
        stdin,
        stdout: "pipe",
    });

    const exitCode = await proc.exited;
    const stdout = await new Response(proc.stdout).text();
    const stderr = await new Response(proc.stderr).text();

    return {
        exitCode,
        stderr,
        stdout,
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
    const failed = result.exitCode !== 0;

    if (failed) {
        const message = result.stderr.trim();
        writeStderr(message);
        process.exit(EXIT_FAILURE);
    }
}

interface CommandOptions {
    /** Arguments to execute. */
    args: Array<string>;
    /** Optional environment overrides. */
    env?: Record<string, string | undefined>;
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

export { requireCommands, runCommand, runOrExit };
