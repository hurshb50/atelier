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

async function runScript(
    scriptPath: string,
    env: Record<string, string>,
    extraArgs: Array<string> = [],
): Promise<RunResult> {
    const proc = Bun.spawn([process.execPath, scriptPath, ...extraArgs], {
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

describe("zed-desktop-entry", () => {
    let binDir = "";
    let fakeLog = "";
    let tempHome = "";
    let zedApp = "";
    let zedBin = "";

    beforeEach(async () => {
        const baseDir = tmpdir();
        const prefix = join(baseDir, "atelier-zed-");
        tempHome = await mkdtemp(prefix);
        binDir = join(tempHome, "bin");
        fakeLog = join(tempHome, "fake.log");
        zedApp = join(tempHome, "zed.app");
        zedBin = join(zedApp, "bin", "zed");
        await mkdir(binDir, { recursive: true });
        const zedBinDir = join(zedApp, "bin");
        await mkdir(zedBinDir, { recursive: true });
        await Bun.write(zedBin, "#!/usr/bin/env bash\n");
        await chmod(zedBin, 0o755);
        const applicationsDir = join(zedApp, "share", "applications");
        await mkdir(applicationsDir, { recursive: true });
        const desktopPath = join(applicationsDir, "dev.zed.Zed.desktop");

        await Bun.write(
            desktopPath,
            `[Desktop Entry]
TryExec=zed
Exec=zed %U
Icon=zed
`,
        );

        const iconDir = join(zedApp, "share", "icons", "hicolor", "512x512", "apps");
        await mkdir(iconDir, { recursive: true });
        const iconPath = join(iconDir, "zed.png");
        await Bun.write(iconPath, "");
    });

    afterEach(async () => {
        await rm(tempHome, {
            force: true,
            recursive: true,
        });
    });

    async function runZed(extraEnv: Record<string, string> = {}): Promise<RunResult> {
        const scriptPath = new URL("source/scripts/zed-desktop-entry.ts", ROOT).pathname;

        const env = {
            FAKE_LOG: fakeLog,
            FAKE_ZED_BIN: zedBin,
            HOME: tempHome,
            PATH: `${binDir}:/usr/bin:/bin`,
            ...extraEnv,
        };

        return runScript(scriptPath, env, ["work-desktop"]);
    }

    it("writes the desktop entry", async () => {
        await makeFake(
            binDir,
            "mise",
            `printf '%s\n' "$*" >> "$FAKE_LOG"
printf '%s\n' "$FAKE_ZED_BIN"`,
        );

        const result = await runZed();
        const log = await Bun.file(fakeLog).text();
        const destination = join(tempHome, ".local", "share", "applications", "dev.zed.Zed.desktop");
        const text = await Bun.file(destination).text();
        const expectedIcon = join(zedApp, "share", "icons", "hicolor", "512x512", "apps", "zed.png");
        expect(result.exitCode).toBe(0);
        expect(log).toContain("-E work-desktop which zed");
        expect(text).toContain(`TryExec=${zedBin}`);
        expect(text).toContain(`Exec=${zedBin}`);
        expect(text).toContain(`Icon=${expectedIcon}`);
    });

    it("skips when Zed is missing", async () => {
        await makeFake(binDir, "mise", "printf ''");
        const result = await runZed();
        expect(result.exitCode).toBe(0);
        expect(result.stdout).toContain("Zed is not installed");
    });
});
