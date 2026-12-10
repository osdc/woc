# Frontend

SvelteKit 3 + Svelte 5 runes, plain CSS, no UI libraries, no icon images or emoji. Design source: the approved GNOME 2 / Clearlooks prototype (`~/claude-tmp-saved/woc-gnome/src.html`), toned down: flat orange primary buttons, outline red secondary buttons, no gloss or text shadows.

Imports use `#lib/...` (SvelteKit 3 removed `$lib`), with explicit `.ts` extensions for TypeScript modules.

## Tokens (`src/app.css`, `:root`)

| Group | Tokens |
| --- | --- |
| Surfaces | `--page` `--win` (window chrome) `--base` (content) `--alt` (zebra rows) `--band` (alternate sections) |
| Text | `--fg` `--fg2` `--fg3` `--link` `--acc` (accent text) |
| Lines | `--line` `--line2` |
| Buttons and panel | `--b1` `--b2` `--bbd` (button gradient and border), `--p1` `--p2` `--pbd` (top panel) |
| Tango Orange (primary) | `--d1` `--d2` `--dbd`, `--dfg` (text on orange), `--sel2` (selection, focus ring) |
| Scarlet Red (secondary) | `--r2` `--rbd` |
| Status | `--info*`, `--ok*`, `--mid*`, `--hard*`, `--sky*` (fg, bg, border triples) |
| Misc | `--sh` (frame shadow), `--ui` (Cantarell), `--mono` (Noto Sans Mono) |

Dark theme follows `prefers-color-scheme`; `data-theme="light|dark"` on `<html>` forces either.

Text on orange (`.btn.def`, selected rows) is dark (`--dfg`), not white: white on Tango Orange is 2.9:1 and fails WCAG AA.

## CSS building blocks

`.panel` top bar, `.pi` panel item, `.menu` dropdown, `.btn` (+ `.def` `.red` `.sm` `.lg` `.on`), `.seg` button group, `.entry` text field, `.cb` combo box, `.frame` / `.fh` / `.fb`, `.tv` tree view (`.rs` collapses rows to cards under 860 px, `.hm` hides a cell on mobile), `.bd` badge, `.dots` difficulty dots, `.lng` language dot, `.av` initials avatar, `.pb` progress bar (moving stripes, off under `prefers-reduced-motion`), `.ib` info bar, `.tabs` / `.tab`, `details.ex` expander, `.win` / `.tb` window, `.as*` setup assistant, `.opts` / `.opt` / `.scale` form controls, `.side` sidebar, `.toolbar`, `.status` status bar, `.path` location bar, `.dialog` error dialog.

## Components (`src/lib/ui`)

| Component | Props |
| --- | --- |
| `Button` | `href?` (renders `<a>`), `variant` `'def' \| 'red'`, `size` `'sm' \| 'lg'`, `on`, plus any button or anchor attribute |
| `Frame` | `title?`, `extra?` (string or snippet right of the header), `flat`, `class` |
| `TreeView<T>` | `cols` (string or `{label, num, hide, sr}`), `rows: T[]`, `row` snippet `(row, index)` returning a `<tr>`, `label`, `empty` |
| `Tabs` | `tabs: [id, label][]`, bindable `value`, `panel` (id of the tabpanel); arrow keys move between tabs |
| `Notice` | `tone` `'info' \| 'ok' \| 'bad'`, children, `action` snippet |
| `Progress` | `value` 0..1, `label`, `right?` |
| `Badge` | `difficulty?` (dots + label, `points` adds the score) or `tone` + children |
| `Window` | `title`, children (title bar with decorative window buttons) |
| `Avatar` | `login`, `xl` (initials on a colour derived from the login) |
| `Lang` | `lang` (language name with a colour dot) |
| `ProjectCard` | `p: Project` |

`util.ts`: `DIFF` (labels, points, dot count), `hue`, `langColor`, `initials`, `fmtDate`, `ago`, `daysUntil`, `timeline(season)` (season dates as labelled rows).

## Pages

`/` landing, `/projects` (client-side filters, list and grid), `/projects/[owner]/[repo]` (tabs, claim form), `/dashboard` (claims with release, PRs, points), `/mentor` (mail layout, approve / decline / assign), `/apply/[form]` (one question per screen, autosave, review, submit), `/leaderboard`, `/admin`, `+error.svelte`.

Action results follow the backend: `form.success` on success, `form.message` on failure, `form.errors` (by question id) for form submission.

## Form keyboard

Enter advances (validates required, url and email first), Shift+Enter adds a newline in long answers, Back returns, step list on the left jumps to any question. Every change is posted to `/api/forms/:id/draft` after 400 ms; pending saves are flushed before submit because the server submits the stored draft.
