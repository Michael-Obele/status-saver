# status-saver — agent instructions

Detected stack: Svelte, SvelteKit. Package manager: bun. Linter at time of writing: none. Update this header when the stack changes.

<!-- shadcn-lint:start (managed block: keep in sync with AI-Plans/.agents/skills/shadcn-lint/SKILL.md) -->
## Design-system lint (@shadcn/lint)

- Enforced by the `shadcn-lint` skill: load it before setting up or configuring `@shadcn/lint`, and read `docs/agent/shadcn-lint.md` when present.
- If `@shadcn/lint` is not installed yet, set it up on the next UI touch following that skill: it detects this project's existing linter (ESLint, Oxlint, Vite+, Biome, or none) and registers the plugin there without replacing it. Svelte/Vue projects with no linter get ESLint + `svelte-eslint-parser`, because Oxlint reads only `<script>` blocks and misses markup classes.
- After UI changes, run the project lint command (`bun run lint` in Bun projects) and fix every `@shadcn/lint` error. Follow the suggested alternative (size prop, theme token, spacing on the parent); do not suppress a rule without stating the design reason.
<!-- shadcn-lint:end -->
