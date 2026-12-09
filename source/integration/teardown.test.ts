import { afterEach, beforeEach, describe, expect, it } from "bun:test";
import { chmod, mkdir, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

const ROOT = new URL("../../", import.meta.url);

interface RunResult {
    exitCode: number;
    stderr: string;
    stdout: string;
}

describe("teardown", () => {
    let binDir = "";
    let fakeLog = "";
    let tempHome = "";

    beforeEach(async () => {
        const baseDir = tmpdir();
        const prefix = join(baseDir, "atelier-teardown-");
        tempHome = await mkdtemp(prefix);
        binDir = join(tempHome, "bin");
        fakeLog = join(tempHome, "fake.log");
        await mkdir(binDir);
    });

    afterEach(async () => {
        await rm(tempHome, {
            force: true,
            recursive: true,
        });
    });

    async function makeFake(name: string, body: string): Promise<void> {
        const path = join(binDir, name);
        await Bun.write(path, `#!/usr/bin/env bash\n${body}\n`);
        await chmod(path, 0o755);
    }

    async function makeTeardownFakes(): Promise<void> {
        await makeFake("dpkg-query", `printf '%s\n' "install ok installed"`);
        await makeFake("sudo", `printf 'sudo:%s\n' "$*" >> "$FAKE_LOG"`);
    }

    async function runTeardown(args: Array<string>): Promise<RunResult> {
        const script = new URL("source/scripts/teardown.ts", ROOT).pathname;

        const env = {
            FAKE_LOG: fakeLog,
            HOME: tempHome,
            PATH: `${binDir}:/usr/bin:/bin`,
        };

        const bun = process.execPath;

        const proc = Bun.spawn([bun, script, ...args], {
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

    it("prints a dry-run plan", async () => {
        await makeTeardownFakes();
        const result = await runTeardown(["--dry-run", "--purge-data"]);
        expect(result.exitCode).toBe(0);
        expect(result.stdout).toContain("Teardown mode: dry run");
        expect(result.stdout).toContain("[dry-run]");
        expect(result.stdout).toContain("google-chrome-stable");
        expect(result.stdout).toContain("zoxide");
    });

    it("requires --purge-data for user data", async () => {
        await makeTeardownFakes();
        const result = await runTeardown(["--dry-run"]);
        expect(result.exitCode).toBe(0);
        expect(result.stdout).toContain("User data was not removed. Add --purge-data.");
    });

    it("rejects unknown flags", async () => {
        await makeTeardownFakes();
        const result = await runTeardown(["--unknown"]);
        expect(result.exitCode).toBe(1);
        expect(result.stderr).toContain("Unknown argument");
    });
});
