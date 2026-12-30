# Web Design Notes

## Thesis

A private pocket utility for keeping status media: the favicon's green marks useful actions, the phone is the product's evidence, and clear words do the work instead of a fabricated app screenshot.

Avoid generic SaaS gradients, fake phone/dashboard mockups, and repetitive decorative card grids.

## Color roles

Values are carried from `src/routes/layout.css`.

| Role                          | Value                       | Use                                                    |
| ----------------------------- | --------------------------- | ------------------------------------------------------ |
| Background                    | `#101a14`                   | Page and browser surface                               |
| Foreground                    | `#f0f5f1`                   | Primary text                                           |
| Card / muted                  | `#19271e`                   | Secondary content surfaces                             |
| Card foreground               | `#f0f5f1`                   | Text on cards                                          |
| Primary                       | `#128c4b`                   | Brand action and emphasis, matching the favicon        |
| Primary foreground            | `#040a06`                   | Text/icons on the primary green fill (4.64:1 contrast) |
| Muted foreground              | `#a8b9ad`                   | Secondary copy                                         |
| Border                        | `rgba(240, 245, 241, 0.12)` | Low-emphasis separators                                |
| Primary contrast / focus ring | `#35b86f`                   | Small green text on dark surfaces and keyboard focus   |

## Type

- Family: Geist Variable with system sans-serif fallback.
- Body copy: 16px minimum; supporting copy may use 14px only for secondary details.
- Headings: 24px mobile section heading, 30px wide section heading, 36px mobile hero, 60px desktop hero; semibold with tight tracking.

## Layout and spacing

- Content max width: 72rem.
- Horizontal page padding: 1.25rem mobile, 2rem at `sm` and wider.
- Spacing follows Tailwind's 4px base scale; primary section padding 4rem mobile and 5rem desktop.
- Hero is a two-column layout only at large widths; stacks at narrow widths.

## Shape and depth

- Cards: 0.75rem radius; CTA surfaces: pill where the existing Button uses it.
- Borders stay subtle; no heavy outlines on content cards.
- No ambient drop shadows; use surface color and spacing for separation.

## Motion

- No decorative animation. Preserve browser reduced-motion preferences; native smooth scrolling is the only global motion behavior.

## Components

- Reuse the locally installed shadcn-svelte Vega Button and Card components.
- Use Lucide Svelte icons only as supporting, aria-hidden decoration beside text labels.
- Custom hero privacy panel is page-specific semantic content, not a mock interface.

## State and accessibility commitments

- This static landing page has no asynchronous content or form state.
- Latest release and all releases remain separate, clearly labeled links.
- Preserve logical heading order, semantic ordered/unordered lists, link names, keyboard focus rings, and readable contrast.
- Pair any icon with visible text; do not make color alone carry meaning.
