import { lstat } from "node:fs/promises";

/**
 * Checks whether a path is a symbolic link.
 *
 * @param path - Path to inspect.
 *
 * @returns True when the path is a symbolic link.
 *
 * @example
 * const linked = await isSymlink("current");
 */
async function isSymlink(path: string): Promise<boolean> {
    const stats = await lstat(path);

    return stats.isSymbolicLink();
}

/**
 * Checks whether a path exists.
 *
 * @param path - Path to inspect.
 *
 * @returns True when the path exists.
 *
 * @example
 * const exists = await pathExists("file.txt");
 */
async function pathExists(path: string): Promise<boolean> {
    try {
        await lstat(path);

        return true;
    } catch {
        return false;
    }
}

export { isSymlink, pathExists };
