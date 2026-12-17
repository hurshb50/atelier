import { userInfo } from "node:os";
import { join } from "node:path";

import { isSocket } from "./files.ts";

/**
 * Checks whether a D-Bus session is available.
 *
 * @returns True when a session bus address or socket exists.
 *
 * @example
 * const session = await hasSession();
 */
async function hasSession(): Promise<boolean> {
    const address = process.env.DBUS_SESSION_BUS_ADDRESS ?? "";
    const hasAddress = address !== "";
    const runtimeDirectory = process.env.XDG_RUNTIME_DIR ?? `/run/user/${userInfo().uid}`;
    const socketPath = join(runtimeDirectory, "bus");
    const socketPresent = await isSocket(socketPath);

    return hasAddress || socketPresent;
}

export { hasSession };
