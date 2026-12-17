import { describe, expect, it } from "bun:test";
import { chmod, mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const SCRIPT_URL = new URL("../../scripts/tasks/setup-auth.ts", import.meta.url);
const SETUP_AUTH = fileURLToPath(SCRIPT_URL);
const TEMP_DIR = tmpdir();
const TEMP_PREFIX = join(TEMP_DIR, "atelier-auth-");

const REMOVE_OPTIONS = {
    force: true,
    recursive: true,
};

function buildEnv(bin: string, home: string): Record<string, string | undefined> {
    const path = process.env.PATH ?? "";

    return {
        ...process.env,
        HOME: home,
        MISE_ENV: "work-server",
        PATH: `${bin}:${path}`,
    };
}

async function createStubs(root: string): Promise<void> {
    const bin = join(root, "bin");
    const home = join(root, "home");
    const opPath = join(bin, "op");
    const ghPath = join(bin, "gh");
    await mkdir(bin, { recursive: true });
    await mkdir(home, { recursive: true });
    await writeFile(opPath, "#!/bin/sh\nprintf 'token\\n'\n");
    await writeFile(ghPath, "#!/bin/sh\nexit 0\n");
    await chmod(opPath, 0o755);
    await chmod(ghPath, 0o755);
}

describe("setup-auth", () => {
    it("uses server guidance for server profiles", async () => {
        const root = await mkdtemp(TEMP_PREFIX);
        const bin = join(root, "bin");
        const home = join(root, "home");

        try {
            await createStubs(root);
            const env = buildEnv(bin, home);

            const proc = Bun.spawn([process.execPath, SETUP_AUTH, "op://Work/GitHub/token"], {
                env,
                stderr: "pipe",
                stdin: "ignore",
                stdout: "pipe",
            });

            const stdoutResponse = new Response(proc.stdout);
            const stderrResponse = new Response(proc.stderr);
            const stdoutPromise = stdoutResponse.text();
            const stderrPromise = stderrResponse.text();
            const [exitCode, stdout, stderr] = await Promise.all([proc.exited, stdoutPromise, stderrPromise]);
            expect(exitCode).toBe(0);
            expect(stderr).toBe("");
            expect(stdout).toContain("Add SSH keys manually");
            expect(stdout).not.toContain("agent socket");
        } finally {
            await rm(root, REMOVE_OPTIONS);
        }
    });
});
