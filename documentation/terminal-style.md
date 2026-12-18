# Terminal Style

Terminal output uses one shared visual language. Scripts build structured output, not raw lines. The renderer owns layout, glyphs, spacing, and color.

## Titles and Sections

- Document titles are bold, sentence case.
- Start scripts with a blank line, then a document title.
- Section headings are bold, sentence case, followed by one space and a rule.
- Rules use `────`; plain output uses `----`.
- A blank line follows each section heading.
- One blank line separates blocks.
- Do not add context to document titles.

```text
Application setup

Session ────

  ✓ Account             Signed in
```

## Status Rows

- Rows indent two spaces.
- Status glyphs are one cell wide.
- Labels are left aligned in an 18-character column.
- Values start after two spaces.
- Details align under values and use dim text.
- Values are readable sentence-case phrases.
- Specific literals use backticks.
- Neutral rows omit the status glyph.
- Warnings do not block completion; failures do.

```text
✓  pass      ×  fail      *  warn
```

Plain output uses `+`, `x`, and `*`.

## Tones

- Bold green: document titles and section headings.
- Bold default: row labels.
- Yellow: list markers, prompt numbers, prompt input markers, progress bullets, and warnings.
- Blue: commands, code blocks, and inline code.
- Dim: section rules and row details.
- Green: pass glyphs and success lines.
- Red: failure glyphs, failure values, error headings, and messages.
- Default: values and body prose.
- Color carries meaning; avoid decoration.

## Lists and Commands

- Ordered lists use `1.`, `2.`, and so on.
- Unordered lists use `•`; plain output uses `-`.
- Single-line commands use inline backticks.
- Multi-line commands use indented fenced blocks.
- Commands stand alone without a prompt character.
- Continuation lines align with the item text.
- Interactive prompts use numbered list markers.

```text
Next steps ────

  1. Sign in to the service.
  2. Run the setup command in the project directory.
  3. ```
     export PATH="$HOME/.local/bin:$PATH"
     task setup
     ```
  4. Restart the session.
```

## Reports

- Reports have an optional title and optional sections.
- Scripts print the title before progress or results.
- Use sections to group related rows or lists.
- Use neutral rows for reference details.
- `Next steps ────` comes last.
- Omit `Next steps` when nothing remains.
- Do not add summary sections.

```text
Settings

Connection ────

  SSH                   `ssh user@example`
  Local                 `bash setup.sh`

Next steps ────

  1. `task verify`
```

## Progress and Prompts

- Long-running steps use indented blue-bullet progress lines.
- Progress lines use sentence case; ongoing steps end with `...`.
- Separate progress blocks from reports with a blank line.
- Sections outside reports use the same heading style.
- Show one answer legend above the prompts.
- Legend entries show glyph, key, and meaning.
- Interactive prompts use one numbered line per item.
- Answer input sits inline at the end of each item.
- Invalid answers print one warning line.
- Completion prints one success line or error report.

```text
  • Preparing virtual machine...
  • Copying setup files...

Manual checklist ────

  ✓ y = pass    × n = fail    • s = skip

  1. Wallpaper appears in light and dark modes.  › y
```

## Errors

- Errors write to stderr.
- Start with `Error ────`.
- Status glyph is `×`.
- Detail lines indent four spaces.
- Add `Next steps` when a recovery command exists.

```text
Error ────

  × Unknown environment: `staging`
    Choose `production` or `local`.

Next steps ────

  1. `./setup.sh production`
```

## Terminal Modes

- TTY with UTF-8: Unicode glyphs, bold, dim, color.
- Nonempty `NO_COLOR`: keep Unicode, bold, and dim; remove color.
- Empty `NO_COLOR`: no effect.
- `TERM=dumb` or non-TTY: plain output, no ANSI, ASCII glyphs.
- Non-UTF-8 locale: ASCII glyphs.

## Implementation

- Rendering lives in `provisioning/source/modules/terminal.ts`.
- Scripts build `Report` objects and call `writeReport`.
- Errors use `writeErrorReport`.
- Progress uses `writeProgress`.
- Prompts use `formatLegend`, `formatPrompt`, `formatPromptMarker`, and `writeSectionHeading`.
- Renderer tests pin layout and tones.
