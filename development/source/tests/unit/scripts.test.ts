import { describe, expect, it } from "bun:test";
import { chmod, mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const SETUP_AUTHENTICATION_URL = new URL(
    "../../../../provisioning/source/scripts/setup-authentication.ts",
    import.meta.url,
);

const SETUP_JIRA_URL = new URL("../../../../provisioning/source/scripts/setup-jira.ts", import.meta.url);
const DOCTOR_URL = new URL("../../../../provisioning/source/scripts/doctor.ts", import.meta.url);
const INSTALL_DEPENDENCIES_URL = new URL("../../scripts/install-dependencies.ts", import.meta.url);
const TEST_INTEGRATION_URL = new URL("../../scripts/test-integration.ts", import.meta.url);
const TEST_END_TO_END_URL = new URL("../../scripts/test-end-to-end.ts", import.meta.url);
const SETUP_AUTHENTICATION = fileURLToPath(SETUP_AUTHENTICATION_URL);
const SETUP_JIRA = fileURLToPath(SETUP_JIRA_URL);
const DOCTOR = fileURLToPath(DOCTOR_URL);
const INSTALL_DEPENDENCIES = fileURLToPath(INSTALL_DEPENDENCIES_URL);
const TEST_INTEGRATION = fileURLToPath(TEST_INTEGRATION_URL);
const TEST_END_TO_END = fileURLToPath(TEST_END_TO_END_URL);
const TEMPORARY_DIRECTORY = tmpdir();
const TEMPORARY_PREFIX = join(TEMPORARY_DIRECTORY, "atelier-auth-");

const REMOVE_OPTIONS = {
    force: true,
    recursive: true,
};

function buildEnvironment(binaryDirectory: string, home: string): Record<string, string | undefined> {
    const path = process.env.PATH ?? "";

    return {
        ...process.env,
        GITHUB_TOKEN_REFERENCE: "",
        HOME: home,
        JIRA_TOKEN_REFERENCE: "",
        MISE_ENV: "work-server",
        PATH: `${binaryDirectory}:${path}`,
    };
}

async function createStubs(root: string): Promise<void> {
    const binaryDirectory = join(root, "bin");
    const home = join(root, "home");
    const opPath = join(binaryDirectory, "op");
    const ghPath = join(binaryDirectory, "gh");
    const jiraPath = join(binaryDirectory, "jira");
    await mkdir(binaryDirectory, { recursive: true });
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
    commandArguments: Array<string>,
    environment?: Record<string, string | undefined>,
): Promise<ScriptResult> {
    const childProcess = Bun.spawn([process.execPath, script, ...commandArguments], {
        env: environment ?? process.env,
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

async function withStubs(run: (environment: Record<string, string | undefined>) => Promise<void>): Promise<void> {
    const root = await mkdtemp(TEMPORARY_PREFIX);
    const binaryDirectory = join(root, "bin");
    const home = join(root, "home");

    try {
        await createStubs(root);
        const environment = buildEnvironment(binaryDirectory, home);
        await run(environment);
    } finally {
        await rm(root, REMOVE_OPTIONS);
    }
}

describe("setup-authentication", () => {
    it("prints help", async () => {
        const result = await runScript(SETUP_AUTHENTICATION, ["--help"]);
        expect(result.exitCode).toBe(0);
        expect(result.stderr).toBe("");
        expect(result.stdout).toContain("Usage: setup-authentication");
    });

    it("uses server guidance for server profiles", async () => {
        await withStubs(async (environment) => {
            const result = await runScript(SETUP_AUTHENTICATION, ["op://Work/GitHub/token"], environment);
            expect(result.exitCode).toBe(0);
            expect(result.stderr).toBe("");
            expect(result.stdout).toContain("Add SSH keys manually");
            expect(result.stdout).not.toContain("agent socket");
        });
    });

    it("rejects a missing reference", async () => {
        await withStubs(async (environment) => {
            const result = await runScript(SETUP_AUTHENTICATION, [], environment);
            expect(result.exitCode).toBe(1);
            expect(result.stderr).toContain("Missing default GitHub token reference.");
            expect(result.stdout).toContain("GitHub authentication");
        });
    });

    it("rejects a non-1Password reference", async () => {
        await withStubs(async (environment) => {
            const result = await runScript(SETUP_AUTHENTICATION, ["https://example.com/token"], environment);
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
        await withStubs(async (environment) => {
            const result = await runScript(SETUP_JIRA, [], environment);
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

describe("install-dependencies", () => {
    it("prints help", async () => {
        const result = await runScript(INSTALL_DEPENDENCIES, ["--help"]);
        expect(result.exitCode).toBe(0);
        expect(result.stderr).toBe("");
        expect(result.stdout).toContain("Usage: install-dependencies");
    });

    it("rejects unexpected arguments", async () => {
        const result = await runScript(INSTALL_DEPENDENCIES, ["extra"]);
        expect(result.exitCode).toBe(1);
        expect(result.stderr).toContain("Unexpected arguments: extra");
    });
});

describe("test-integration", () => {
    it("prints help", async () => {
        const result = await runScript(TEST_INTEGRATION, ["--help"]);
        expect(result.exitCode).toBe(0);
        expect(result.stderr).toBe("");
        expect(result.stdout).toContain("Usage: test-integration");
    });

    it("rejects a missing command", async () => {
        const result = await runScript(TEST_INTEGRATION, []);
        expect(result.exitCode).toBe(1);
        expect(result.stderr).toContain("Missing command.");
    });

    it("rejects an unknown command", async () => {
        const result = await runScript(TEST_INTEGRATION, ["unknown"]);
        expect(result.exitCode).toBe(1);
        expect(result.stderr).toContain("Unknown command: unknown");
    });

    it("rejects extra container arguments", async () => {
        const result = await runScript(TEST_INTEGRATION, ["container", "work-server"]);
        expect(result.exitCode).toBe(1);
        expect(result.stderr).toContain("Unexpected arguments: work-server");
    });

    it("rejects a missing virtual machine profile", async () => {
        const result = await runScript(TEST_INTEGRATION, ["virtual-machine"]);
        expect(result.exitCode).toBe(1);
        expect(result.stderr).toContain("Missing profile.");
    });

    it("rejects an unknown virtual machine profile", async () => {
        const result = await runScript(TEST_INTEGRATION, ["virtual-machine", "unknown"]);
        expect(result.exitCode).toBe(1);
        expect(result.stderr).toContain("Unknown profile: unknown");
    });
});

describe("test-end-to-end", () => {
    it("prints help", async () => {
        const result = await runScript(TEST_END_TO_END, ["--help"]);
        expect(result.exitCode).toBe(0);
        expect(result.stderr).toBe("");
        expect(result.stdout).toContain("Usage: test-end-to-end");
    });

    it("rejects a missing profile", async () => {
        const result = await runScript(TEST_END_TO_END, []);
        expect(result.exitCode).toBe(1);
        expect(result.stderr).toContain("Missing profile.");
    });

    it("rejects an unknown profile", async () => {
        const result = await runScript(TEST_END_TO_END, ["unknown"]);
        expect(result.exitCode).toBe(1);
        expect(result.stderr).toContain("Unknown profile: unknown");
    });

    it("rejects extra arguments", async () => {
        const result = await runScript(TEST_END_TO_END, ["work-server", "extra"]);
        expect(result.exitCode).toBe(1);
        expect(result.stderr).toContain("Unexpected arguments: extra");
    });
});

interface ScriptResult {
    exitCode: number;
    stderr: string;
    stdout: string;
}
