import { afterEach, beforeEach, describe, expect, it } from "bun:test";
import { chmod, mkdir, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

const ROOT = new URL("../../", import.meta.url);

async function makeFake(binDir: string, name: string, body: string): Promise<void> {
    const path = join(binDir, name);
    await Bun.write(path, `#!/usr/bin/env bash\n${body}\n`);
    await chmod(path, 0o755);
}

async function runScript(scriptPath: string, env: Record<string, string>): Promise<RunResult> {
    const proc = Bun.spawn([process.execPath, scriptPath], {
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

interface RunResult {
    exitCode: number;
    stderr: string;
    stdout: string;
}

describe("gnome-settings", () => {
    let binDir = "";
    let fakeLog = "";
    let tempHome = "";

    beforeEach(async () => {
        const baseDir = tmpdir();
        const prefix = join(baseDir, "atelier-gnome-");
        tempHome = await mkdtemp(prefix);
        binDir = join(tempHome, "bin");
        fakeLog = join(tempHome, "fake.log");
        await mkdir(binDir, { recursive: true });
    });

    afterEach(async () => {
        await rm(tempHome, {
            force: true,
            recursive: true,
        });
    });

    async function makeGsettingsFake(): Promise<void> {
        await makeFake(
            binDir,
            "gsettings",
            `printf '%s\n' "gsettings:$*" >> "$FAKE_LOG"
if [ "$1" = "list-schemas" ]; then
    printf '%s\n' "org.gnome.desktop.interface" "org.gnome.desktop.background"
elif [ "$1" = "list-keys" ]; then
    printf '%s\n' "accent-color" "clock-format" "clock-show-seconds" "color-scheme" "cursor-theme" "font-name" "monospace-font-name" "show-battery-percentage" "picture-options" "picture-uri" "picture-uri-dark"
fi`,
        );
    }

    async function runGnome(extraEnv: Record<string, string> = {}): Promise<RunResult> {
        const scriptPath = new URL("source/scripts/gnome-settings.ts", ROOT).pathname;

        const env = {
            FAKE_LOG: fakeLog,
            HOME: tempHome,
            PATH: `${binDir}:/usr/bin:/bin`,
            ...extraEnv,
        };

        return runScript(scriptPath, env);
    }

    it("applies settings with a D-Bus session", async () => {
        await makeGsettingsFake();

        const result = await runGnome({
            DBUS_SESSION_BUS_ADDRESS: "unix:path=fake-bus",
        });

        const log = await Bun.file(fakeLog).text();
        expect(result.exitCode).toBe(0);
        expect(log).toContain("gsettings:list-schemas");
        expect(log).toContain("gsettings:set org.gnome.desktop.interface accent-color 'slate'");
    });

    it("skips without a D-Bus session", async () => {
        const runtimeDir = join(tempHome, "runtime");

        const result = await runGnome({
            DBUS_SESSION_BUS_ADDRESS: "",
            XDG_RUNTIME_DIR: runtimeDir,
        });

        expect(result.exitCode).toBe(0);
        expect(result.stdout).toContain("No D-Bus session");
    });
});
