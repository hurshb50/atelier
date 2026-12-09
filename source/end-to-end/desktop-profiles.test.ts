import { describe, expect, it } from "bun:test";

const WORK_DESKTOP_IMAGE = "atelier-test";
const PERSONAL_DESKTOP_IMAGE = "atelier-test-personal-desktop";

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

describe("desktop profiles", () => {
    it.each([WORK_DESKTOP_IMAGE, PERSONAL_DESKTOP_IMAGE])("has desktop files in %s", async (image) => {
        const command = `set -e
test -L "$HOME/.bashrc"
test -L "$HOME/.config/zed/settings.json"
test -e "$HOME/.local/share/backgrounds/horizontal-wallpaper.jpeg"
test -e "$HOME/.local/share/fonts/nerd-fonts-symbols/symbols-nerd-font-regular.otf"
test -e "$HOME/.local/share/applications/dev.zed.Zed.desktop"
test -e "/etc/brave/policies/managed/mise.json"
test -e "/etc/brave/policies/managed/mise-extensions.json"`;

        const result = await runContainer(image, command);
        expect(result.exitCode).toBe(0);
    });

    it.each([
        ["work-desktop", WORK_DESKTOP_IMAGE],
        ["personal-desktop", PERSONAL_DESKTOP_IMAGE],
    ])("reruns bootstrap idempotently for %s", async (profile, image) => {
        const command = `cd "$HOME/.dotfiles"
mise -E ${profile} bootstrap --skip packages --skip services --force-dotfiles --yes`;

        const result = await runContainer(image, command);
        expect(result.exitCode).toBe(0);
    });

    it.each([WORK_DESKTOP_IMAGE, PERSONAL_DESKTOP_IMAGE])("runs teardown dry-run in %s", async (image) => {
        const command = `mise x http:bun@canary -- bun "$HOME/.dotfiles/source/scripts/teardown.ts" --dry-run`;
        const result = await runContainer(image, command);
        expect(result.exitCode).toBe(0);
        expect(result.stdout).toContain("Teardown mode: dry run");
    });

    it.each([
        ["work-desktop", WORK_DESKTOP_IMAGE],
        ["personal-desktop", PERSONAL_DESKTOP_IMAGE],
    ])("passes doctor for %s", async (profile, image) => {
        const command = `cd "$HOME/.dotfiles"
mise -E ${profile} run doctor`;

        const result = await runContainer(image, command);
        expect(result.exitCode).toBe(0);
        expect(result.stdout).toContain("Doctor summary");
        expect(result.stdout).toContain("0 fail");
    });

    it("installs Jira on work desktop only", async () => {
        const workCommand = `cd "$HOME/.dotfiles"
mise -E work-desktop tasks`;

        const personalCommand = `cd "$HOME/.dotfiles"
mise -E personal-desktop tasks`;

        const workResult = await runContainer(WORK_DESKTOP_IMAGE, workCommand);
        const personalResult = await runContainer(PERSONAL_DESKTOP_IMAGE, personalCommand);
        expect(workResult.exitCode).toBe(0);
        expect(workResult.stdout).toContain("setup-jira");
        expect(personalResult.exitCode).toBe(0);
        expect(personalResult.stdout).not.toContain("setup-jira");
    });
});
