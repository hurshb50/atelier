import { describe, expect, it } from "bun:test";
import { chmod, mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { checkBootstrap, checkDotfiles } from "../../../../provisioning/source/modules/mise.ts";

const TEMPORARY_DIRECTORY = tmpdir();
const TEMPORARY_PREFIX = join(TEMPORARY_DIRECTORY, "atelier-mise-");

const REMOVE_OPTIONS = {
    force: true,
    recursive: true,
};

const PASSING_BOOTSTRAP = JSON.stringify({
    files: [
        {
            action: "noop",
            id: {
                kind: "file",
                name: "/etc/example",
            },
        },
    ],
    packages: {
        apt: {
            available: true,
            packages: [
                {
                    package: "git",
                    state: "installed",
                },
            ],
        },
    },
    repos: [
        {
            path_raw: "~/.local/share/blesh",
            state: "current",
        },
    ],
    services: [
        {
            action: "noop",
            id: {
                kind: "service",
                name: "docker",
            },
        },
    ],
    tools: [
        {
            state: "installed",
            tool: "gh",
        },
    ],
});

const FAILING_BOOTSTRAP = JSON.stringify({
    files: [
        {
            action: "create",
            id: {
                kind: "file",
                name: "/etc/brave/policies/managed/mise.json",
            },
        },
    ],
    packages: {
        apt: {
            available: true,
            packages: [
                {
                    package: "gawk",
                    state: "missing",
                },
            ],
        },
    },
    repos: [
        {
            path_raw: "~/.local/share/blesh",
            state: "conflict",
        },
    ],
    services: [
        {
            action: "unknown",
            id: {
                kind: "service",
                name: "docker",
            },
        },
    ],
    tools: [
        {
            state: "missing",
            tool: "gh",
        },
    ],
});

const UNKNOWN_FILE_BOOTSTRAP = JSON.stringify({
    files: [
        {
            action: "unknown",
            id: {
                kind: "file",
                name: "/etc/example",
            },
        },
    ],
    packages: {},
    repos: [],
    services: [],
    tools: [],
});

const APPLIED_DOTFILES = JSON.stringify({
    edits: [],
    files: [{ state: "applied" }, { state: "applied" }],
});

const FAILING_DOTFILES = JSON.stringify({
    edits: [],
    files: [{ state: "differs" }, { state: "missing" }],
});

function restoreEnvironment(name: string, value: string | undefined): void {
    const missing = value === undefined;

    if (missing) {
        delete process.env[name];

        return;
    }

    process.env[name] = value;
}

async function withMiseStub<T>(options: StubOptions, run: () => Promise<T>): Promise<T> {
    const root = await mkdtemp(TEMPORARY_PREFIX);
    const binaryDirectory = join(root, "bin");
    const output = join(root, "output.json");
    const error = join(root, "error.txt");
    const stub = join(binaryDirectory, "mise");
    await mkdir(binaryDirectory, { recursive: true });
    await writeFile(output, options.output);
    await writeFile(error, options.stderr);
    const script = `#!/bin/sh\ncat '${output}'\ncat '${error}' >&2\nexit ${options.exitCode}\n`;
    await writeFile(stub, script);
    await chmod(stub, 0o755);
    const previousPath = process.env.PATH;
    const previousBinary = process.env.MISE_BIN;
    process.env.PATH = `${binaryDirectory}:${previousPath ?? ""}`;
    process.env.MISE_BIN = "mise";

    try {
        return await run();
    } finally {
        restoreEnvironment("PATH", previousPath);
        restoreEnvironment("MISE_BIN", previousBinary);
        await rm(root, REMOVE_OPTIONS);
    }
}

const OPTIONS = {
    profile: "work-server",
    repositoryRoot: "/repository",
};

describe("checkBootstrap", () => {
    it("passes when mise reports converged state", async () => {
        const results = await withMiseStub(
            {
                exitCode: 0,
                output: PASSING_BOOTSTRAP,
                stderr: "",
            },
            async () => checkBootstrap(OPTIONS),
        );

        const statuses = results.map((result) => result.status);
        expect(statuses).toEqual(["pass", "pass", "pass", "pass", "pass"]);
        expect(results[0]?.message).toContain("1 installed");
        expect(results[1]?.message).toContain("1 unchanged");
        expect(results[2]?.message).toContain("1 current");
        expect(results[3]?.message).toContain("1 active");
        expect(results[4]?.message).toContain("1 installed");
    });

    it("reports package, file, repository, service, and tool issues", async () => {
        const results = await withMiseStub(
            {
                exitCode: 0,
                output: FAILING_BOOTSTRAP,
                stderr: "",
            },
            async () => checkBootstrap(OPTIONS),
        );

        const statuses = results.map((result) => result.status);
        expect(statuses).toEqual(["fail", "fail", "fail", "warn", "fail"]);
        expect(results[0]?.message).toContain("gawk (missing)");
        expect(results[1]?.message).toContain("mise.json (create)");
        expect(results[2]?.message).toContain("conflict");
        expect(results[3]?.message).toContain("docker (unknown)");
        expect(results[4]?.message).toContain("gh (missing)");
    });

    it("warns when file state is unknown", async () => {
        const results = await withMiseStub(
            {
                exitCode: 0,
                output: UNKNOWN_FILE_BOOTSTRAP,
                stderr: "",
            },
            async () => checkBootstrap(OPTIONS),
        );

        expect(results[1]?.status).toBe("warn");
        expect(results[1]?.message).toContain("/etc/example (unknown)");
    });

    it("fails on invalid output", async () => {
        const results = await withMiseStub(
            {
                exitCode: 0,
                output: "not json",
                stderr: "",
            },
            async () => checkBootstrap(OPTIONS),
        );

        expect(results).toEqual([
            {
                message: "bootstrap status: invalid output",
                status: "fail",
            },
        ]);
    });

    it("fails when mise exits unsuccessfully", async () => {
        const results = await withMiseStub(
            {
                exitCode: 2,
                output: "",
                stderr: "mise failed",
            },
            async () => checkBootstrap(OPTIONS),
        );

        expect(results).toEqual([
            {
                message: "bootstrap status failed: mise failed",
                status: "fail",
            },
        ]);
    });
});

describe("checkDotfiles", () => {
    it("passes when dotfiles are applied", async () => {
        const result = await withMiseStub(
            {
                exitCode: 0,
                output: APPLIED_DOTFILES,
                stderr: "",
            },
            async () => checkDotfiles(OPTIONS),
        );

        expect(result).toEqual({
            message: "dotfiles: 2 entries applied",
            status: "pass",
        });
    });

    it("fails when dotfiles differ", async () => {
        const result = await withMiseStub(
            {
                exitCode: 0,
                output: FAILING_DOTFILES,
                stderr: "",
            },
            async () => checkDotfiles(OPTIONS),
        );

        expect(result.status).toBe("fail");
        expect(result.message).toContain("2 entries; run mise dot apply");
    });

    it("fails on invalid output", async () => {
        const result = await withMiseStub(
            {
                exitCode: 0,
                output: "not json",
                stderr: "",
            },
            async () => checkDotfiles(OPTIONS),
        );

        expect(result).toEqual({
            message: "dot status: invalid output",
            status: "fail",
        });
    });
});

interface StubOptions {
    exitCode: number;
    output: string;
    stderr: string;
}
