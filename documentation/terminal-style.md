# Terminal Style

Terminal output uses one shared visual language. Scripts build structured output, not raw lines. The renderer owns layout, glyphs, spacing, and color.

## Titles and Sections

- Document titles are plain, bold, sentence case.
- Section headings are bold, sentence case, followed by one space and a rule.
- Rules use `────`; plain output uses `----`.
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

- Bold: titles and headings.
- Dim: section rules and row details.
- Cyan: titles, headings, labels, markers, prompts, commands, and inline code.
- Green: pass glyphs and success lines.
- Yellow: warning glyphs, warning values, and warning lines.
- Red: failure glyphs, failure values, error headings, and messages.
- Body prose uses default foreground.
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

- Reports have a title and optional sections.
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

- Long-running steps may print one plain progress line.
- Progress lines use sentence case and end with `...`.
- Sections outside reports use the same heading style.
- State accepted answers once above the prompts.
- Invalid answers print one warning line.
- Completion prints one success line or error report.

```text
Manual checklist ────
Answer y for pass, n for fail, or s to skip.

  1. Wallpaper appears in light and dark modes. [y/n/s]:
  2. Profile settings persist after restart. [y/n/s]:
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
- Prompts use `formatPrompt` and `writeSectionHeading`.
- Renderer tests pin layout and tones.
