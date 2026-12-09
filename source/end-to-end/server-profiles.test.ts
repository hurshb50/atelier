import { describe, expect, it } from "bun:test";

const WORK_SERVER_IMAGE = "atelier-test-server";
const PERSONAL_SERVER_IMAGE = "atelier-test-personal-server";

async function runContainer(image: string, command: string): Promise<RunResult> {
    const proc = Bun.spawn(["docker", "run", "--rm", image, "bash", "-lc", command], {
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

describe("server profiles", () => {
    it.each([WORK_SERVER_IMAGE, PERSONAL_SERVER_IMAGE])("has server-only files in %s", async (image) => {
        const command = `set -e
test -L "$HOME/.bashrc"
test -L "$HOME/.gitconfig"
test -L "$HOME/.config/mise/config.toml"
test -e "$HOME/.ssh/config"
test ! -e "$HOME/.config/zed"
test ! -e "$HOME/.local/share/backgrounds"
test ! -e "$HOME/.local/share/fonts"
test ! -e "/etc/brave/policies/managed"`;

        const result = await runContainer(image, command);
        expect(result.exitCode).toBe(0);
    });

    it.each([
        ["work-server", WORK_SERVER_IMAGE],
        ["personal-server", PERSONAL_SERVER_IMAGE],
    ])("reruns bootstrap idempotently for %s", async (profile, image) => {
        const command = `cd "$HOME/.dotfiles"
mise -E ${profile} bootstrap --skip packages --skip services --force-dotfiles --yes`;

        const result = await runContainer(image, command);
        expect(result.exitCode).toBe(0);
    });

    it.each([WORK_SERVER_IMAGE, PERSONAL_SERVER_IMAGE])("runs teardown dry-run in %s", async (image) => {
        const command = `mise x http:bun@canary -- bun "$HOME/.dotfiles/source/scripts/teardown.ts" --dry-run`;
        const result = await runContainer(image, command);
        expect(result.exitCode).toBe(0);
        expect(result.stdout).toContain("Teardown mode: dry run");
    });

    it("has Bun and Jira on work-server", async () => {
        const command = `set -e
mise x http:bun@canary -- bun --version
mise x -- jira version
grep -q jira-cli "$HOME/.config/mise/config.toml"`;

        const result = await runContainer(WORK_SERVER_IMAGE, command);
        expect(result.exitCode).toBe(0);
    });

    it("has Bun but no Jira on personal-server", async () => {
        const command = `set -e
mise x http:bun@canary -- bun --version
! grep -q jira-cli "$HOME/.config/mise/config.toml"`;

        const result = await runContainer(PERSONAL_SERVER_IMAGE, command);
        expect(result.exitCode).toBe(0);
    });

    it.each([
        ["work-server", WORK_SERVER_IMAGE],
        ["personal-server", PERSONAL_SERVER_IMAGE],
    ])("passes doctor for %s", async (profile, image) => {
        const command = `cd "$HOME/.dotfiles"
mise -E ${profile} run doctor`;

        const result = await runContainer(image, command);
        expect(result.exitCode).toBe(0);
        expect(result.stdout).toContain("Doctor summary");
        expect(result.stdout).toContain("0 fail");
    });

    it("lists Jira tasks only for work-server", async () => {
        const workCommand = `cd "$HOME/.dotfiles"
mise -E work-server tasks`;

        const personalCommand = `cd "$HOME/.dotfiles"
mise -E personal-server tasks`;

        const workResult = await runContainer(WORK_SERVER_IMAGE, workCommand);
        const personalResult = await runContainer(PERSONAL_SERVER_IMAGE, personalCommand);
        expect(workResult.exitCode).toBe(0);
        expect(workResult.stdout).toContain("setup-auth");
        expect(workResult.stdout).toContain("setup-jira");
        expect(personalResult.exitCode).toBe(0);
        expect(personalResult.stdout).toContain("setup-auth");
        expect(personalResult.stdout).not.toContain("setup-jira");
    });
});
