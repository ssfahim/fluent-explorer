# Card schema

Two card types, closed. File names are kebab-case.

| type | lives in | copied from | answers |
|---|---|---|---|
| `object` | `objects/<cluster>/` | `_templates/object.md` | what a part is, what it owns, what a change to it hits |
| `process` | `processes/` | `_templates/process.md` | how a movement runs, step by step, with citations |

Frontmatter: `type`, `cluster` (objects), `universe` (`live` / `leftover` / `ghost`), `status`
(`stub` / `verified YYYY-MM-DD` / `stale`); citations are `path::name`, never line numbers, `entity` (the owning file), `description` (one line,
shown in the index), `consumes` / `produces` (processes: links to object cards).

Clusters: `windows` (what the user sees), `main-process` (parts of `app/main.js`), `on-disk`
(what is kept under the user's home).
