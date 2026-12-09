const EXIT_FAILURE = 1;

/**
 * Runs a command and captures its output.
 *
 * @param options - Arguments and environment for the command.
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

    const proc = Bun.spawn(args, {
        env,
        stderr: "pipe",
        stdin: "ignore",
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

interface CommandOptions {
    /** Arguments to execute. */
    args: Array<string>;
    /** Optional environment overrides. */
    env?: Record<string, string>;
}

interface CommandResult {
    /** Process exit code. */
    exitCode: number;
    /** Standard error output. */
    stderr: string;
    /** Standard output. */
    stdout: string;
}

export { runCommand };
