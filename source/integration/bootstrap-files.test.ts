import { describe, expect, it } from "bun:test";

const ROOT = new URL("../../", import.meta.url);

async function runPlan(profile: string): Promise<RunResult> {
    const proc = Bun.spawn(["mise", "-E", profile, "bootstrap", "plan"], {
        cwd: ROOT.pathname,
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

describe("bootstrap files", () => {
    it.each(["work-desktop", "personal-desktop"])("plans Brave files for %s", async (profile) => {
        const result = await runPlan(profile);
        expect(result.exitCode).toBe(0);
        expect(result.stdout).toContain("file:/etc/brav");
    });

    it.each(["work-server", "personal-server"])("does not plan Brave files for %s", async (profile) => {
        const result = await runPlan(profile);
        expect(result.exitCode).toBe(0);
        expect(result.stdout).not.toContain("file:/etc/brav");
    });
});
