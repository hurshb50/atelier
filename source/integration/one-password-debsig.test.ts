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

describe("one-password-debsig", () => {
    let binDir = "";
    let fakeLog = "";
    let tempHome = "";

    beforeEach(async () => {
        const baseDir = tmpdir();
        const prefix = join(baseDir, "atelier-debsig-");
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

    async function makeSudoFake(): Promise<void> {
        const path = join(binDir, "sudo");
        await Bun.write(path, `#!/usr/bin/env bash\nprintf 'sudo:%s\\n' "$*" >> "$FAKE_LOG"\n`);
        await chmod(path, 0o755);
    }

    async function runDebsig(extraArgs: Array<string> = []): Promise<RunResult> {
        const script = new URL("source/scripts/one-password-debsig.ts", ROOT).pathname;

        const env = {
            FAKE_LOG: fakeLog,
            HOME: tempHome,
            PATH: `${binDir}:/usr/bin:/bin`,
        };

        const proc = Bun.spawn([process.execPath, script, ...extraArgs], {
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

    it("installs the policy and keyring", async () => {
        await makeSudoFake();
        const result = await runDebsig([ROOT.pathname]);
        const log = await Bun.file(fakeLog).text();
        expect(result.exitCode).toBe(0);

        expect(log).toContain(
            "sudo:install -d -m 0755 /etc/debsig/policies/AC2D62742012EA22 /usr/share/debsig/keyrings/AC2D62742012EA22",
        );

        expect(log).toContain("1password.pol");
        expect(log).toContain("debsig.gpg");
    });

    it("resolves the repository root by default", async () => {
        await makeSudoFake();
        const result = await runDebsig();
        const log = await Bun.file(fakeLog).text();
        expect(result.exitCode).toBe(0);
        expect(log).toContain("/assets/common/policies/one-password/1password.pol");
        expect(log).toContain("/assets/common/policies/one-password/debsig.gpg");
    });
});
