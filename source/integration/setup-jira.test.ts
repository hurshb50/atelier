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

describe("setup-jira", () => {
    let binDir = "";
    let fakeLog = "";
    let tempHome = "";

    beforeEach(async () => {
        const baseDir = tmpdir();
        const prefix = join(baseDir, "atelier-jira-");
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

    async function makeJiraFakes(): Promise<void> {
        await makeFake(
            "op",
            `printf '%s\n' "op:$*" >> "$FAKE_LOG"
printf '%s' "test-token"`,
        );

        await makeFake("jira", `printf 'jira:token=%s args=%s\n' "$JIRA_API_TOKEN" "$*" >> "$FAKE_LOG"`);
    }

    async function runJira(
        profile: string,
        extraEnv: Record<string, string> = {},
        extraArgs: Array<string> = [],
    ): Promise<RunResult> {
        const script = new URL(`assets/${profile}/scripts/setup-jira.sh`, ROOT).pathname;

        const env = {
            FAKE_LOG: fakeLog,
            HOME: tempHome,
            PATH: `${binDir}:/usr/bin:/bin`,
            ...extraEnv,
        };

        const proc = Bun.spawn(["bash", script, ...extraArgs], {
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

    it.each([["work-desktop"], ["work-server"]])("configures Jira for %s", async (profile) => {
        await makeJiraFakes();

        const result = await runJira(profile, {
            JIRA_TOKEN_REF: "op://Work/Jira/token",
        });

        const log = await Bun.file(fakeLog).text();
        expect(result.exitCode).toBe(0);
        expect(log).toContain("op:read op://Work/Jira/token");
        expect(log).toContain("jira:token=test-token args=init --force");
    });

    it("forwards extra arguments", async () => {
        await makeJiraFakes();
        const result = await runJira("work-desktop", { JIRA_TOKEN_REF: "op://Work/Jira/token" }, ["--project", "SW"]);
        const log = await Bun.file(fakeLog).text();
        expect(result.exitCode).toBe(0);
        expect(log).toContain("args=init --force --project SW");
    });

    it("rejects a missing reference", async () => {
        await makeJiraFakes();

        const result = await runJira("work-desktop", {
            JIRA_TOKEN_REF: "",
        });

        expect(result.exitCode).toBe(1);
        expect(result.stderr).toContain("JIRA_TOKEN_REF is required");
    });

    it("rejects a non-op reference", async () => {
        await makeJiraFakes();

        const result = await runJira("work-desktop", {
            JIRA_TOKEN_REF: "https://example.com/token",
        });

        expect(result.exitCode).toBe(1);
        expect(result.stderr).toContain("must start with op://");
    });
});
