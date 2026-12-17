import { describe, expect, it } from "bun:test";

import { formatStatus } from "../../../../provisioning/source/modules/terminal.ts";

describe("formatStatus", () => {
    it("formats status lines", () => {
        const pass = formatStatus("pass", "command: git");
        const warn = formatStatus("warn", "1Password agent socket missing");
        const fail = formatStatus("fail", "missing command: op");
        expect(pass).toBe("PASS  command: git");
        expect(warn).toBe("WARN  1Password agent socket missing");
        expect(fail).toBe("FAIL  missing command: op");
    });
});
