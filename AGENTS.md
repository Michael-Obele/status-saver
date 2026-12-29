# status-saver — agent instructions

Detected stack: Svelte, SvelteKit. Package manager: bun. Linter at time of writing: none. Update this header when the stack changes.

<!-- shadcn-lint:start (managed block: keep in sync with AI-Plans/.agents/skills/shadcn-lint/SKILL.md) -->

## Design-system lint (@shadcn/lint)

- Enforced by the `shadcn-lint` skill: load it before setting up or configuring `@shadcn/lint`, and read `docs/agent/shadcn-lint.md` when present.
- After UI changes, run the project lint command (`bun run lint` in Bun projects) and fix every `@shadcn/lint` error. Follow the suggested alternative (size prop, theme token, spacing on the parent); do not suppress a rule without stating the design reason.

<!-- shadcn-lint:end -->
