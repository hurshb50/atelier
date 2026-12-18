# Terminal Style

Provisioning output uses one shared visual language. Scripts build reports, not raw lines. The renderer owns layout, glyphs, spacing, and color.

## Titles and Sections

- Document titles are plain, bold, sentence case.
- Section headings are bold, sentence case, followed by one space and a rule.
- Rules use `────`; plain output uses `----`.
- One blank line separates blocks.
- Do not add context to document titles.

```text
Authentication setup

Session ────
  ✓ 1Password           Signed in
```

## Status Rows

- Rows indent two spaces.
- Status glyphs are one cell wide.
- Labels are left aligned in an 18-character column.
- Values start after two spaces.
- Details align under values and use dim text.
- Values are readable sentence-case phrases.
- Specific literals use backticks.

```text
✓  pass      ×  fail      *  warn
```

Plain output uses `+`, `x`, and `*`.

## Tones

- Bold: titles, headings, summaries.
- Dim: section rules and row details.
- Green: pass glyphs.
- Yellow: warning glyphs.
- Red: failure glyphs.
- Body text stays default foreground.
- Never color whole lines.

## Lists and Commands

- Ordered lists use `1.`, `2.`, and so on.
- Unordered lists use `•`; plain output uses `-`.
- Single-line commands use inline backticks.
- Multi-line commands use indented fenced blocks.
- Commands stand alone without a prompt character.
- Continuation lines align with the item text.

```text
Next steps ────
  1. Sign in to 1Password.
  2. Enable CLI integration and the SSH agent.
  3. ```
     export PATH="$HOME/.local/bin:$PATH"
     cd ~/.dotfiles
     mise run setup-authentication
     mise run doctor
     ```
  4. Reboot the machine.
```

## Summaries and Next Steps

- Every report has at most one final summary.
- `Summary ────` holds one status line.
- `Next steps ────` comes last.
- Omit `Next steps` when nothing remains.

```text
Summary ────
  ✓ Authentication is ready.

Next steps ────
  1. `mise run doctor`
```

## Doctor

- Default output shows failures and warnings only.
- Clean output shows only the title and summary.
- `--verbose` shows all checks grouped by section.
- Failures block completion; warnings do not.
- Summary counts use words.

```text
Doctor

System ────
  ✓ OS                  Ubuntu 24.04
  * Updates             Three packages are available

Summary ────
  * Doctor found one warning.
```

## Errors

- Errors write to stderr.
- Start with `Error ────`.
- Status glyph is `×`.
- Detail lines indent four spaces.
- Add `Next steps` when a recovery command exists.

```text
Error ────
  × Unknown profile: `laptop`
    Choose `desktop` or `server`.

Next steps ────
  1. `./bootstrap.sh desktop`
```

## Terminal Modes

- TTY with UTF-8: Unicode glyphs, bold, dim, color.
- Nonempty `NO_COLOR`: keep Unicode, bold, and dim; remove color.
- Empty `NO_COLOR`: no effect.
- `TERM=dumb` or non-TTY: plain output, no ANSI, ASCII glyphs.
- Non-UTF-8 locale: ASCII glyphs.

## Implementation

- Report rendering lives in `provisioning/source/modules/terminal.ts`.
- User-facing scripts build `Report` objects and call `writeReport`.
- Errors use `writeErrorReport`.
- Golden tests in `development/source/tests/unit/terminal.test.ts` pin the examples.
- Script tests pin exact authentication and doctor behavior.
