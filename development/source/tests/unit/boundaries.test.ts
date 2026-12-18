import { describe, expect, it } from "bun:test";
import { readdir } from "node:fs/promises";

const REPOSITORY_ROOT = new URL("../../../../", import.meta.url);
const PROVISIONING_DIRECTORIES = ["provisioning/source/scripts", "provisioning/source/modules"];
const DEVELOPMENT_IMPORT_PATTERN = /from\s+["'][^"']*(?:development|source)\//u;
const RAW_ANSI_PATTERN = /\\u001B|\\x1B/u;
const RAW_WRITER_PATTERN = /write(?:Heading|Info|Status|Success|Warning)\(/u;

async function listFiles(directory: string, extension: string): Promise<Array<string>> {
    const url = new URL(`${directory}/`, REPOSITORY_ROOT);
    const entries = await readdir(url, { recursive: true });

    return entries
        .filter((name) => name.endsWith(extension))
        .map((name) => `${directory}/${name}`)
        .toSorted();
}

async function readText(relativePath: string): Promise<string> {
    const url = new URL(relativePath, REPOSITORY_ROOT);
    const file = Bun.file(url);
    const text = await file.text();

    return text;
}

describe("repository boundaries", () => {
    it("keeps development paths out of target mise configurations", async () => {
        const files = await listFiles("mise", ".toml");
        const reads = files.map(async (path) => readText(path));
        const texts = await Promise.all(reads);

        for (const text of texts) {
            const withoutProvisioningSource = text.replaceAll("provisioning/source/", "");
            expect(withoutProvisioningSource).not.toContain("source/");
            expect(text).not.toContain("development/");
        }
    });

    it("keeps development tasks out of the root mise configuration", async () => {
        const text = await readText("mise/config.toml");
        expect(text).not.toContain("[tasks.");
    });

    it("keeps provisioning code independent from development", async () => {
        const checks = PROVISIONING_DIRECTORIES.map(async (directory) => listFiles(directory, ".ts"));
        const lists = await Promise.all(checks);
        const files = lists.flat();
        const reads = files.map(async (path) => readText(path));
        const texts = await Promise.all(reads);

        for (const text of texts) {
            expect(text).not.toMatch(DEVELOPMENT_IMPORT_PATTERN);
        }
    });

    it("keeps provisioning scripts on the report renderer", async () => {
        const files = await listFiles("provisioning/source/scripts", ".ts");
        const reads = files.map(async (path) => readText(path));
        const texts = await Promise.all(reads);

        for (const text of texts) {
            expect(text).not.toMatch(RAW_WRITER_PATTERN);
            expect(text).not.toMatch(RAW_ANSI_PATTERN);
        }
    });
});
