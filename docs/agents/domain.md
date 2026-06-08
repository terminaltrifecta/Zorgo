# Domain Docs

How engineering skills should consume this repo's domain documentation when exploring the codebase.

## Before exploring, read these

- **`CONTEXT-MAP.md`** at the repo root — it points to one `CONTEXT.md` per context area. Read each one relevant to the topic.
- **`docs/adr/`** — system-wide architectural decisions. Read ADRs that touch the area you're about to work in.
- **`docs/<area>/adr/`** — context-scoped decisions for a specific app area.

If any of these files don't exist, **proceed silently**. Don't flag their absence; don't suggest creating them upfront. The producer skill (`/grill-with-docs`) creates them lazily when terms or decisions actually get resolved.

## File structure

This is a multi-context monorepo. All documentation lives under `docs/` — nothing is scattered inside app folders.

```
/
├── CONTEXT-MAP.md                  ← root map pointing to each context
└── docs/
    ├── adr/                        ← system-wide decisions
    ├── agents/                     ← skill config (this directory)
    ├── zorgo_pos/
    │   ├── CONTEXT.md
    │   └── adr/
    ├── zorgo_kiosk/
    │   ├── CONTEXT.md
    │   └── adr/
    ├── zorgo_backend/
    │   ├── CONTEXT.md
    │   └── adr/
    ├── zorgo_site/
    │   ├── CONTEXT.md
    │   └── adr/
    ├── zorgo_kds/
    │   ├── CONTEXT.md
    │   └── adr/
    └── restaurants/
        ├── CONTEXT.md
        └── adr/
```

Each context maps to a top-level app under `apps/*`. Feature-level docs (cross-cutting, not app-specific) live at the root of `docs/`.

## Use the glossary's vocabulary

When your output names a domain concept (in an issue title, a refactor proposal, a hypothesis, a test name), use the term as defined in the relevant `CONTEXT.md`. Don't drift to synonyms the glossary explicitly avoids.

If the concept you need isn't in the glossary yet, that's a signal — either you're inventing language the project doesn't use (reconsider) or there's a real gap (note it for `/grill-with-docs`).

## Flag ADR conflicts

If your output contradicts an existing ADR, surface it explicitly rather than silently overriding:

> _Contradicts ADR-0007 (event-sourced orders) — but worth reopening because…_
