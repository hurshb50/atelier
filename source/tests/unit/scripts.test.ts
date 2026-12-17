import { describe, expect, it } from "bun:test";
import { chmod, mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const SETUP_AUTH_URL = new URL("../../scripts/tasks/setup-auth.ts", import.meta.url);
const SETUP_JIRA_URL = new URL("../../scripts/tasks/setup-jira.ts", import.meta.url);
const DOCTOR_URL = new URL("../../scripts/tasks/doctor.ts", import.meta.url);
const SETUP_AUTH = fileURLToPath(SETUP_AUTH_URL);
const SETUP_JIRA = fileURLToPath(SETUP_JIRA_URL);
const DOCTOR = fileURLToPath(DOCTOR_URL);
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
        GITHUB_TOKEN_REF: "",
        HOME: home,
        JIRA_TOKEN_REF: "",
        MISE_ENV: "work-server",
        PATH: `${bin}:${path}`,
    };
}

async function createStubs(root: string): Promise<void> {
    const bin = join(root, "bin");
    const home = join(root, "home");
    const opPath = join(bin, "op");
    const ghPath = join(bin, "gh");
    const jiraPath = join(bin, "jira");
    await mkdir(bin, { recursive: true });
    await mkdir(home, { recursive: true });
    await writeFile(opPath, "#!/bin/sh\nprintf 'token\\n'\n");
    await writeFile(ghPath, "#!/bin/sh\nexit 0\n");
    await writeFile(jiraPath, "#!/bin/sh\nexit 0\n");
    await chmod(opPath, 0o755);
    await chmod(ghPath, 0o755);
    await chmod(jiraPath, 0o755);
}

async function runScript(
    script: string,
    args: Array<string>,
    env?: Record<string, string | undefined>,
): Promise<ScriptResult> {
    const proc = Bun.spawn([process.execPath, script, ...args], {
        env: env ?? process.env,
        stderr: "pipe",
        stdin: "ignore",
        stdout: "pipe",
    });

    const stdoutResponse = new Response(proc.stdout);
    const stderrResponse = new Response(proc.stderr);
    const stdoutPromise = stdoutResponse.text();
    const stderrPromise = stderrResponse.text();
    const [exitCode, stdout, stderr] = await Promise.all([proc.exited, stdoutPromise, stderrPromise]);

    return {
        exitCode,
        stderr,
        stdout,
    };
}

async function withStubs(run: (env: Record<string, string | undefined>) => Promise<void>): Promise<void> {
    const root = await mkdtemp(TEMP_PREFIX);
    const bin = join(root, "bin");
    const home = join(root, "home");

    try {
        await createStubs(root);
        const env = buildEnv(bin, home);
        await run(env);
    } finally {
        await rm(root, REMOVE_OPTIONS);
    }
}

describe("setup-auth", () => {
    it("prints help", async () => {
        const result = await runScript(SETUP_AUTH, ["--help"]);
        expect(result.exitCode).toBe(0);
        expect(result.stderr).toBe("");
        expect(result.stdout).toContain("Usage: setup-auth");
    });

    it("uses server guidance for server profiles", async () => {
        await withStubs(async (env) => {
            const result = await runScript(SETUP_AUTH, ["op://Work/GitHub/token"], env);
            expect(result.exitCode).toBe(0);
            expect(result.stderr).toBe("");
            expect(result.stdout).toContain("Add SSH keys manually");
            expect(result.stdout).not.toContain("agent socket");
        });
    });

    it("rejects a missing reference", async () => {
        await withStubs(async (env) => {
            const result = await runScript(SETUP_AUTH, [], env);
            expect(result.exitCode).toBe(1);
            expect(result.stderr).toContain("Missing default GitHub token reference.");
            expect(result.stdout).toContain("GitHub authentication");
        });
    });

    it("rejects a non-1Password reference", async () => {
        await withStubs(async (env) => {
            const result = await runScript(SETUP_AUTH, ["https://example.com/token"], env);
            expect(result.exitCode).toBe(1);
            expect(result.stderr).toContain("GitHub token reference must start with op://.");
        });
    });
});

describe("setup-jira", () => {
    it("prints help", async () => {
        const result = await runScript(SETUP_JIRA, ["--help"]);
        expect(result.exitCode).toBe(0);
        expect(result.stderr).toBe("");
        expect(result.stdout).toContain("Usage: setup-jira");
    });

    it("rejects a missing reference", async () => {
        await withStubs(async (env) => {
            const result = await runScript(SETUP_JIRA, [], env);
            expect(result.exitCode).toBe(1);
            expect(result.stderr).toContain("Missing Jira token reference.");
            expect(result.stdout).toContain("Jira setup");
        });
    });
});

describe("doctor", () => {
    it("prints help", async () => {
        const result = await runScript(DOCTOR, ["--help"]);
        expect(result.exitCode).toBe(0);
        expect(result.stderr).toBe("");
        expect(result.stdout).toContain("Usage: doctor");
    });

    it("rejects an unknown profile", async () => {
        const result = await runScript(DOCTOR, ["unknown"]);
        expect(result.exitCode).toBe(1);
        expect(result.stderr).toContain("Unknown profile: unknown");
    });

    it("rejects a missing profile", async () => {
        const result = await runScript(DOCTOR, []);
        expect(result.exitCode).toBe(1);
        expect(result.stderr).toContain("Missing profile.");
    });
});

interface ScriptResult {
    exitCode: number;
    stderr: string;
    stdout: string;
}
