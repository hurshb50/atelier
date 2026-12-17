import { describe, expect, it } from "bun:test";

const BUNFIG_PATH = new URL("../../../bunfig.toml", import.meta.url);
const EXPECTED_PRINT_WIDTH = 120;

describe("bunfig", () => {
    it("uses the agreed formatting width", async () => {
        const text = await Bun.file(BUNFIG_PATH).text();
        const parsed = Bun.TOML.parse(text);

        expect(parsed).toMatchObject({
            fmt: { printWidth: EXPECTED_PRINT_WIDTH },
        });
    });
});
