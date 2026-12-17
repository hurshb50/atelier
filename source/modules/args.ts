const ARG_OFFSET = 2;
const HELP_FLAGS = new Set(["--help", "-h"]);

/**
 * Reads command-line arguments without runtime prefixes.
 *
 * @returns Arguments passed to the script.
 *
 * @example
 * const args = readArgs();
 */
function readArgs(): Array<string> {
    return process.argv.slice(ARG_OFFSET);
}

/**
 * Checks whether any argument requests help.
 *
 * @param args - Command-line arguments.
 *
 * @returns True when help was requested.
 *
 * @example
 * const help = wantsHelp(["--help"]);
 */
function wantsHelp(args: Array<string>): boolean {
    const help = args.some((arg) => HELP_FLAGS.has(arg));

    return help;
}

export { readArgs, wantsHelp };
