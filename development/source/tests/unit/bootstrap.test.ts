import { describe, expect, it } from "bun:test";
import { fileURLToPath } from "node:url";

const BOOTSTRAP_SCRIPT_URL = new URL("../../../../bootstrap.sh", import.meta.url);
const BOOTSTRAP_SCRIPT = fileURLToPath(BOOTSTRAP_SCRIPT_URL);

async function runBootstrap(commandArguments: Array<string>): Promise<BootstrapResult> {
    const childProcess = Bun.spawn(["bash", BOOTSTRAP_SCRIPT, ...commandArguments], {
        stderr: "pipe",
        stdin: "ignore",
        stdout: "pipe",
    });

    const stdoutResponse = new Response(childProcess.stdout);
    const stderrResponse = new Response(childProcess.stderr);
    const stdoutPromise = stdoutResponse.text();
    const stderrPromise = stderrResponse.text();
    const [exitCode, stdout, stderr] = await Promise.all([childProcess.exited, stdoutPromise, stderrPromise]);

    return {
        exitCode,
        stderr,
        stdout,
    };
}

describe("bootstrap script", () => {
    it("prints help", async () => {
        const result = await runBootstrap(["--help"]);
        expect(result.exitCode).toBe(0);
        expect(result.stderr).toBe("");
        expect(result.stdout).toContain("Usage: bootstrap.sh");
    });

    it("rejects a missing profile", async () => {
        const result = await runBootstrap([]);
        expect(result.exitCode).toBe(1);
        expect(result.stderr).toContain("Error ----");
        expect(result.stderr).toContain("Unknown profile: `missing`");
    });

    it("rejects an unknown profile", async () => {
        const result = await runBootstrap(["unknown"]);
        expect(result.exitCode).toBe(1);
        expect(result.stderr).toContain("Unknown profile: `unknown`");
        expect(result.stderr).toContain("./bootstrap.sh desktop");
    });
});

interface BootstrapResult {
    exitCode: number;
    stderr: string;
    stdout: string;
}
