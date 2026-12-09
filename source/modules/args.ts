const ARG_OFFSET = 2;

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

export { readArgs };
