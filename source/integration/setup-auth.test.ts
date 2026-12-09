import { afterEach, beforeEach, describe, expect, it } from "bun:test";
import { chmod, mkdir, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

const ROOT = new URL("../../", import.meta.url);

const DEFAULT_REFS: Record<string, string> = {
    "personal-desktop": "op://Personal/GitHub/token",
    "personal-server": "op://Personal/GitHub/token",
    "work-desktop": "op://Work/GitHub/token",
    "work-server": "op://Work/GitHub/token",
};

interface RunResult {
    exitCode: number;
    stderr: string;
    stdout: string;
}

describe("setup-auth", () => {
    let binDir = "";
    let fakeLog = "";
    let tempHome = "";

    beforeEach(async () => {
        const baseDir = tmpdir();
        const prefix = join(baseDir, "atelier-auth-");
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

    async function makeAuthFakes(): Promise<void> {
        await makeFake(
            "op",
            `printf '%s\n' "op:$*" >> "$FAKE_LOG"
printf '%s' "test-token"`,
        );

        await makeFake(
            "gh",
            `printf '%s\n' "gh:$*" >> "$FAKE_LOG"
if [ "$1" = "auth" ] && [ "$2" = "login" ]; then
    cat > "$FAKE_STDIN"
fi`,
        );
    }

    async function runAuth(profile: string, extraEnv: Record<string, string> = {}): Promise<RunResult> {
        const script = new URL("source/scripts/setup-auth.ts", ROOT).pathname;
        const defaultRef = DEFAULT_REFS[profile] ?? "";

        const env = {
            FAKE_LOG: fakeLog,
            FAKE_STDIN: join(tempHome, "stdin"),
            HOME: tempHome,
            PATH: `${binDir}:/usr/bin:/bin`,
            ...extraEnv,
        };

        const proc = Bun.spawn([process.execPath, script, defaultRef], {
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

    it.each([
        ["work-desktop", "op://Work/GitHub/token"],
        ["work-server", "op://Work/GitHub/token"],
        ["personal-desktop", "op://Personal/GitHub/token"],
        ["personal-server", "op://Personal/GitHub/token"],
    ])("reads the %s default ref", async (profile, ref) => {
        await makeAuthFakes();
        const result = await runAuth(profile);
        const log = await Bun.file(fakeLog).text();
        expect(result.exitCode).toBe(0);
        expect(log).toContain(`op:read ${ref}`);
        expect(log).toContain("gh:auth login --with-token");
        expect(log).toContain("gh:auth setup-git");
    });

    it("honors GITHUB_TOKEN_REF", async () => {
        await makeAuthFakes();

        const result = await runAuth("work-desktop", {
            GITHUB_TOKEN_REF: "op://Custom/GitHub/token",
        });

        const log = await Bun.file(fakeLog).text();
        expect(result.exitCode).toBe(0);
        expect(log).toContain("op:read op://Custom/GitHub/token");
    });

    it("rejects a non-op reference", async () => {
        await makeAuthFakes();

        const result = await runAuth("work-desktop", {
            GITHUB_TOKEN_REF: "https://example.com/token",
        });

        expect(result.exitCode).toBe(1);
        expect(result.stderr).toContain("must start with op://");
    });
});
