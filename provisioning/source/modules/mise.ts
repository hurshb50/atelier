import { runCommand } from "./command.ts";

const APPLIED_STATE = "applied";
const CURRENT_STATE = "current";
const INSTALLED_STATE = "installed";
const NOOP_ACTION = "noop";
const UNKNOWN_ACTION = "unknown";

/**
 * Checks bootstrap state reported by mise.
 *
 * @param options - Active profile and repository root.
 *
 * @returns Check results for declared resources.
 *
 * @example
 * const results = await checkBootstrap({ profile: "server", repositoryRoot: "/repository" });
 */
async function checkBootstrap(options: MiseOptions): Promise<Array<CheckResult>> {
    const result = await runMise(options, ["bootstrap", "status", "--json"]);
    const failed = result.exitCode !== 0;

    if (failed) {
        const message = result.stderr.trim();
        const hasMessage = message !== "";
        const detail = hasMessage ? `bootstrap status failed: ${message}` : "bootstrap status failed";

        return [
            {
                details: [detail],
                label: "Bootstrap",
                status: "fail",
                value: "Status check failed",
            },
        ];
    }

    const status = parseBootstrapStatus(result.stdout);
    const invalid = status === undefined;

    if (invalid) {
        return [
            {
                label: "Bootstrap",
                status: "fail",
                value: "Invalid status output",
            },
        ];
    }

    return [
        checkPackages(status.packages),
        checkResources(status.files),
        checkRepositories(status.repositories),
        checkServices(status.services),
        checkTools(status.tools),
    ];
}

/**
 * Checks deployed dotfiles with mise.
 *
 * @param options - Active profile and repository root.
 *
 * @returns Check result.
 *
 * @example
 * const result = await checkDotfiles({ profile: "desktop", repositoryRoot: "/repository" });
 */
async function checkDotfiles(options: MiseOptions): Promise<CheckResult> {
    const result = await runMise(options, ["dot", "status", "--json"]);
    const failed = result.exitCode !== 0;

    if (failed) {
        const message = result.stderr.trim();
        const hasMessage = message !== "";
        const detail = hasMessage ? `dot status failed: ${message}` : "dot status failed";

        return {
            details: [detail],
            label: "Dotfiles",
            status: "fail",
            value: "Status check failed",
        };
    }

    const parsed = parseJson(result.stdout);
    const valid = isRecord(parsed);
    const invalid = !valid;

    if (invalid) {
        return {
            label: "Dotfiles",
            status: "fail",
            value: "Invalid status output",
        };
    }

    const filesValue = parsed.files;
    const hasFiles = isArray(filesValue);
    const files = hasFiles ? filesValue : [];
    const editsValue = parsed.edits;
    const hasEdits = isArray(editsValue);
    const edits = hasEdits ? editsValue : [];
    const entries = [...files, ...edits];
    const records = recordsFrom(entries);
    const states: Array<string> = [];

    for (const entry of records) {
        const state = readString(entry, "state");
        states.push(state);
    }

    const failing = states.filter((state) => state !== APPLIED_STATE);
    const hasFailing = failing.length > 0;

    if (hasFailing) {
        return {
            details: [`${failing.length} entries differ; run \`mise dot apply\`.`],
            label: "Dotfiles",
            status: "fail",
            value: "Need attention",
        };
    }

    return {
        label: "Dotfiles",
        status: "pass",
        value: `${states.length} entries applied`,
    };
}

/**
 * Checks declared packages.
 *
 * @param packages - Package states.
 *
 * @returns Check result.
 *
 * @example
 * const result = checkPackages(packages);
 */
function checkPackages(packages: Array<BootstrapPackage>): CheckResult {
    const missing = packages.filter((item) => item.state !== INSTALLED_STATE);
    const hasMissing = missing.length > 0;

    if (hasMissing) {
        const names = missing.map((item) => `${item.name} (${item.state})`).join(", ");

        return {
            details: [names],
            label: "Packages",
            status: "fail",
            value: "Missing packages",
        };
    }

    return {
        label: "Packages",
        status: "pass",
        value: `${packages.length} installed`,
    };
}

/**
 * Checks declared repositories.
 *
 * @param repositories - Repository states.
 *
 * @returns Check result.
 *
 * @example
 * const result = checkRepositories(repositories);
 */
function checkRepositories(repositories: Array<BootstrapRepository>): CheckResult {
    const stale = repositories.filter((item) => item.state !== CURRENT_STATE);
    const hasStale = stale.length > 0;

    if (hasStale) {
        const details = stale.map((item) => `${item.name} (${item.state})`).join(", ");

        return {
            details: [details],
            label: "Repositories",
            status: "fail",
            value: "Need attention",
        };
    }

    return {
        label: "Repositories",
        status: "pass",
        value: `${repositories.length} current`,
    };
}

/**
 * Checks declared files and directories.
 *
 * @param resources - Resource states.
 *
 * @returns Check result.
 *
 * @example
 * const result = checkResources(resources);
 */
function checkResources(resources: Array<BootstrapResource>): CheckResult {
    const changed = resources.filter((item) => item.action !== NOOP_ACTION);
    const hasChanged = changed.length > 0;

    if (hasChanged) {
        const details = changed.map((item) => `${item.name} (${item.action})`).join(", ");
        const unknown = changed.every((item) => item.action === UNKNOWN_ACTION);
        const status = unknown ? "warn" : "fail";

        return {
            details: [details],
            label: "Files",
            status,
            value: "Need attention",
        };
    }

    return {
        label: "Files",
        status: "pass",
        value: `${resources.length} unchanged`,
    };
}

/**
 * Checks declared services.
 *
 * @param services - Service states.
 *
 * @returns Check result.
 *
 * @example
 * const result = checkServices(services);
 */
function checkServices(services: Array<BootstrapResource>): CheckResult {
    const changed = services.filter((item) => item.action !== NOOP_ACTION);
    const hasChanged = changed.length > 0;

    if (hasChanged) {
        const details = changed.map((item) => `${item.name} (${item.action})`).join(", ");

        return {
            details: [details],
            label: "Services",
            status: "warn",
            value: "Need attention",
        };
    }

    return {
        label: "Services",
        status: "pass",
        value: `${services.length} active`,
    };
}

/**
 * Checks declared tools.
 *
 * @param tools - Tool states.
 *
 * @returns Check result.
 *
 * @example
 * const result = checkTools(tools);
 */
function checkTools(tools: Array<BootstrapTool>): CheckResult {
    const missing = tools.filter((item) => item.state !== INSTALLED_STATE);
    const hasMissing = missing.length > 0;

    if (hasMissing) {
        const names = missing.map((item) => `${item.name} (${item.state})`).join(", ");

        return {
            details: [names],
            label: "Tools",
            status: "fail",
            value: "Need attention",
        };
    }

    return {
        label: "Tools",
        status: "pass",
        value: `${tools.length} installed`,
    };
}

/**
 * Checks whether a value is an array.
 *
 * @param value - Value to inspect.
 *
 * @returns True when the value is an array.
 *
 * @example
 * const array = isArray([]);
 */
function isArray(value: unknown): value is Array<unknown> {
    const array = Array.isArray(value);

    return array;
}

/**
 * Checks whether a value is a record.
 *
 * @param value - Value to inspect.
 *
 * @returns True when the value is a plain object.
 *
 * @example
 * const record = isRecord({});
 */
function isRecord(value: unknown): value is Record<string, unknown> {
    const record = typeof value === "object" && value !== null && !Array.isArray(value);

    return record;
}

/**
 * Parses packages from one manager entry.
 *
 * @param value - Package manager entry from mise.
 *
 * @returns Package statuses.
 *
 * @example
 * const packages = packageEntries({});
 */
function packageEntries(value: unknown): Array<BootstrapPackage> {
    const valid = isRecord(value);
    const invalid = !valid;

    if (invalid) {
        return [];
    }

    const entries = value.packages;
    const entriesValid = isArray(entries);
    const entriesInvalid = !entriesValid;

    if (entriesInvalid) {
        return [];
    }

    const records = recordsFrom(entries);
    const packages: Array<BootstrapPackage> = [];

    for (const entry of records) {
        const name = readString(entry, "package");
        const state = readString(entry, "state");

        packages.push({
            name,
            state,
        });
    }

    return packages;
}

/**
 * Parses mise bootstrap status JSON.
 *
 * @param text - Command output.
 *
 * @returns Parsed bootstrap status, or undefined.
 *
 * @example
 * const status = parseBootstrapStatus("{}");
 */
function parseBootstrapStatus(text: string): BootstrapStatus | undefined {
    const parsed = parseJson(text);
    const valid = isRecord(parsed);
    const invalid = !valid;

    if (invalid) {
        return undefined;
    }

    return {
        files: parseResources(parsed.files),
        packages: parsePackages(parsed.packages),
        repositories: parseRepositories(parsed.repos),
        services: parseResources(parsed.services),
        tools: parseTools(parsed.tools),
    };
}

/**
 * Parses JSON output.
 *
 * @param text - JSON text.
 *
 * @returns Parsed value, or undefined.
 *
 * @example
 * const value = parseJson("{}");
 */
function parseJson(text: string): unknown {
    try {
        const parsed: unknown = JSON.parse(text);

        return parsed;
    } catch {
        return undefined;
    }
}

/**
 * Parses package statuses.
 *
 * @param value - Package section from mise.
 *
 * @returns Package statuses.
 *
 * @example
 * const packages = parsePackages({});
 */
function parsePackages(value: unknown): Array<BootstrapPackage> {
    const valid = isRecord(value);
    const invalid = !valid;

    if (invalid) {
        return [];
    }

    const packages: Array<BootstrapPackage> = [];
    const managers = Object.values(value);

    for (const manager of managers) {
        const entries = packageEntries(manager);
        packages.push(...entries);
    }

    return packages;
}

/**
 * Parses repository statuses.
 *
 * @param value - Repository section from mise.
 *
 * @returns Repository statuses.
 *
 * @example
 * const repositories = parseRepositories([]);
 */
function parseRepositories(value: unknown): Array<BootstrapRepository> {
    const records = recordsFrom(value);
    const repositories: Array<BootstrapRepository> = [];

    for (const item of records) {
        const name = readString(item, "path_raw");
        const state = readString(item, "state");

        repositories.push({
            name,
            state,
        });
    }

    return repositories;
}

/**
 * Parses one resource status.
 *
 * @param item - Resource record from mise.
 *
 * @returns Resource statuses.
 *
 * @example
 * const resources = parseResource({});
 */
function parseResource(item: Record<string, unknown>): Array<BootstrapResource> {
    const id = item.id;
    const hasId = isRecord(id);

    if (hasId) {
        const action = readString(item, "action");
        const name = readString(id, "name");

        return [
            {
                action,
                name,
            },
        ];
    }

    return [];
}

/**
 * Parses resource statuses.
 *
 * @param value - Resource section from mise.
 *
 * @returns Resource statuses.
 *
 * @example
 * const resources = parseResources([]);
 */
function parseResources(value: unknown): Array<BootstrapResource> {
    const records = recordsFrom(value);
    const resources: Array<BootstrapResource> = [];

    for (const item of records) {
        const parsed = parseResource(item);
        resources.push(...parsed);
    }

    return resources;
}

/**
 * Parses tool statuses.
 *
 * @param value - Tool section from mise.
 *
 * @returns Tool statuses.
 *
 * @example
 * const tools = parseTools([]);
 */
function parseTools(value: unknown): Array<BootstrapTool> {
    const records = recordsFrom(value);
    const tools: Array<BootstrapTool> = [];

    for (const item of records) {
        const name = readString(item, "tool");
        const state = readString(item, "state");

        tools.push({
            name,
            state,
        });
    }

    return tools;
}

/**
 * Reads a string field from a record.
 *
 * @param record - Source record.
 * @param key - Field name.
 *
 * @returns String value, or an empty string.
 *
 * @example
 * const action = readString({ action: "noop" }, "action");
 */
function readString(record: Record<string, unknown>, key: string): string {
    const value = record[key];
    const isText = typeof value === "string";

    if (isText) {
        return value;
    }

    return "";
}

/**
 * Wraps one record value.
 *
 * @param value - Value to inspect.
 *
 * @returns Single-item list, or an empty list.
 *
 * @example
 * const records = recordFrom({});
 */
function recordFrom(value: unknown): Array<Record<string, unknown>> {
    const valid = isRecord(value);
    const invalid = !valid;

    if (invalid) {
        return [];
    }

    return [value];
}

/**
 * Extracts record values from an array.
 *
 * @param value - Value to inspect.
 *
 * @returns Record values.
 *
 * @example
 * const records = recordsFrom([]);
 */
function recordsFrom(value: unknown): Array<Record<string, unknown>> {
    const valid = isArray(value);
    const invalid = !valid;

    if (invalid) {
        return [];
    }

    const records: Array<Record<string, unknown>> = [];

    for (const item of value) {
        const parsed = recordFrom(item);
        records.push(...parsed);
    }

    return records;
}

/**
 * Runs a mise command for the active profile.
 *
 * @param options - Active profile and repository root.
 * @param commandArguments - mise arguments after the profile.
 *
 * @returns Command result.
 *
 * @example
 * const result = await runMise(options, ["dot", "status"]);
 */
async function runMise(options: MiseOptions, commandArguments: Array<string>): Promise<CommandResult> {
    const miseBinary = process.env.MISE_BIN ?? "mise";
    const trusted = process.env.MISE_TRUSTED_CONFIG_PATHS ?? "";
    const hasTrusted = trusted !== "";
    const paths = hasTrusted ? `${trusted}:${options.repositoryRoot}` : options.repositoryRoot;

    const environment = {
        ...process.env,
        MISE_TRUSTED_CONFIG_PATHS: paths,
    };

    return runCommand({
        commandArguments: [miseBinary, "-C", options.repositoryRoot, "-E", options.profile, ...commandArguments],
        environment,
    });
}

interface BootstrapPackage {
    /** Package name. */
    name: string;
    /** Package state. */
    state: string;
}

interface BootstrapRepository {
    /** Repository path. */
    name: string;
    /** Repository state. */
    state: string;
}

interface BootstrapResource {
    /** Resource action. */
    action: string;
    /** Resource name. */
    name: string;
}

interface BootstrapStatus {
    /** File and directory resources. */
    files: Array<BootstrapResource>;
    /** Package statuses. */
    packages: Array<BootstrapPackage>;
    /** Repository statuses. */
    repositories: Array<BootstrapRepository>;
    /** Service resources. */
    services: Array<BootstrapResource>;
    /** Tool statuses. */
    tools: Array<BootstrapTool>;
}

interface BootstrapTool {
    /** Tool name. */
    name: string;
    /** Tool state. */
    state: string;
}

interface CheckResult {
    /** Optional detail lines. */
    details?: Array<string>;
    /** Short row label. */
    label: string;
    /** Result severity. */
    status: CheckStatus;
    /** Readable value. */
    value: string;
}

interface CommandResult {
    /** Process exit code. */
    exitCode: number;
    /** Standard error output. */
    stderr: string;
    /** Standard output. */
    stdout: string;
}

interface MiseOptions {
    /** Active profile. */
    profile: string;
    /** Repository root directory. */
    repositoryRoot: string;
}

type CheckStatus = "fail" | "pass" | "warn";

export { checkBootstrap, checkDotfiles, type CheckResult };
