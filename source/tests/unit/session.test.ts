import { describe, expect, it } from "bun:test";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { hasSession } from "../../modules/session.ts";

const TEMP_DIR = tmpdir();
const TEMP_PREFIX = join(TEMP_DIR, "atelier-session-");

const REMOVE_OPTIONS = {
    force: true,
    recursive: true,
};

function restoreEnv(name: string, value: string | undefined): void {
    const missing = value === undefined;

    if (missing) {
        delete process.env[name];

        return;
    }

    process.env[name] = value;
}

describe("hasSession", () => {
    it("detects a session bus address", async () => {
        const previousAddress = process.env.DBUS_SESSION_BUS_ADDRESS;
        const previousRuntime = process.env.XDG_RUNTIME_DIR;
        const root = await mkdtemp(TEMP_PREFIX);

        try {
            process.env.DBUS_SESSION_BUS_ADDRESS = "unix:path=/tmp/fake";
            process.env.XDG_RUNTIME_DIR = root;
            const session = await hasSession();
            expect(session).toBe(true);
        } finally {
            restoreEnv("DBUS_SESSION_BUS_ADDRESS", previousAddress);
            restoreEnv("XDG_RUNTIME_DIR", previousRuntime);
            await rm(root, REMOVE_OPTIONS);
        }
    });

    it("reports no session without an address or socket", async () => {
        const previousAddress = process.env.DBUS_SESSION_BUS_ADDRESS;
        const previousRuntime = process.env.XDG_RUNTIME_DIR;
        const root = await mkdtemp(TEMP_PREFIX);

        try {
            process.env.DBUS_SESSION_BUS_ADDRESS = "";
            process.env.XDG_RUNTIME_DIR = root;
            const session = await hasSession();
            expect(session).toBe(false);
        } finally {
            restoreEnv("DBUS_SESSION_BUS_ADDRESS", previousAddress);
            restoreEnv("XDG_RUNTIME_DIR", previousRuntime);
            await rm(root, REMOVE_OPTIONS);
        }
    });

    it("detects a session bus socket", async () => {
        const previousAddress = process.env.DBUS_SESSION_BUS_ADDRESS;
        const previousRuntime = process.env.XDG_RUNTIME_DIR;
        const root = await mkdtemp(TEMP_PREFIX);
        const socketPath = join(root, "bus");

        const listener = Bun.listen({
            socket: {
                data(socket) {
                    socket.end();
                },
            },
            unix: socketPath,
        });

        try {
            process.env.DBUS_SESSION_BUS_ADDRESS = "";
            process.env.XDG_RUNTIME_DIR = root;
            const session = await hasSession();
            expect(session).toBe(true);
        } finally {
            listener.stop();
            restoreEnv("DBUS_SESSION_BUS_ADDRESS", previousAddress);
            restoreEnv("XDG_RUNTIME_DIR", previousRuntime);
            await rm(root, REMOVE_OPTIONS);
        }
    });
});
