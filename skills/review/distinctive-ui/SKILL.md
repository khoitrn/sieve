---
name: distinctive-ui
description: >
  Build or review a user interface so it looks chosen, not generated: follow the
  project's existing design system first, otherwise derive a direction from the product
  itself, and check the result against the default patterns that make pages look
  AI-made. Use when building or changing any visible UI, or when the person says "this
  looks generic", "make it not look AI-made", "de-slop this", or "review the design".
version: 1.0.0
trigger-phrases:
  - "this looks generic"
  - "make it not look AI-made"
  - "de-slop this"
  - "review the design"
  - "build the page"
tags: [review, design, frontend]
last_reviewed: 2026-12-07
origin: sieve (informed by funboy322/avoid-ai-design and LeoStehlik/no-slop-ui, both MIT)
---

# Distinctive UI

Generated UI converges on the same page: a gradient, one default font, a centered hero over
three icon cards. Asked to fix that, it converges again on the "tasteful" alternatives. The
cure is a direction that comes from this product and this project, checked against both
sets of defaults.

## When to use

Any task that creates or changes something a person will look at: pages, components,
dashboards, empty and error states.

Not for: backend work, or copying a design the person supplied (follow it exactly).

## Procedure

1. **Find the existing system first.** Look for `DESIGN.md`, design tokens, a theme file,
   Tailwind config, global CSS variables, and sibling pages. If any exist, they are the
   contract: reuse their fonts, colors, spacing, radii and components. Do not restyle a
   project that already has a look.
2. **If there is no system, derive a direction from the product**, not from a style list.
   Ask what the product is made of: its data, its artifacts, its users' tools. Write the
   direction down before code, in `DESIGN.md`: 4 to 6 colors with roles, the typefaces and
   why, a layout idea, one signature detail. Show it to the person for a yes.
3. **Lead with the real thing.** Put the product's actual screen, data or artifact where a
   generic hero or a mock dashboard would go.
4. **Build from the system**, every page from the same tokens and components. Page two must
   not drift from page one.
5. **Check against first-order defaults** and remove any the brief did not ask for:
   purple or indigo gradients and gradient text; one default font for everything; centered
   hero plus three icon cards; `rounded-2xl shadow-lg` on every box; glass and blur panels;
   the same fade-up on every section; count-up stats; bounce hovers; "Elevate", "Seamless",
   "Powerful"; fake metrics, logos or testimonials.
6. **Check against second-order defaults** (what generated UI does after avoiding the first
   set): cream with a terracotta accent; near-black with one acid-green accent; tracked
   all-caps eyebrow labels over every heading; one colored word in the headline; decorative
   01 / 02 / 03 numbering; one-hue palettes. Ask of every move: would I have made this for
   any similar page? If yes, it is a default; replace it with a reason.
7. **Product states.** Empty, loading and error states say what happened and what to do next,
   in the product's words, not "Oops! Something went wrong" or "No items yet".
8. **Basics that are never optional:** text contrast meets WCAG AA, visible focus states,
   keyboard access, labels on inputs, `prefers-reduced-motion` honored.
9. **Look at it.** Screenshot at 1280, 390 and 320 px. Squint test: shrink it to a gray block
   outline; if it could be anyone's page, the layout is still a default.

## Exit criteria

- The page follows the existing design system, or a `DESIGN.md` the person approved.
- No first-order default remains, and every second-order default left in has a stated reason.
- Contrast, focus, keyboard and reduced-motion checks pass.
- Screenshots at three widths are attached to the report.

## Red flags

- You picked a palette or font before reading the project's existing styles.
- "Modern and clean" as the direction: that is the median, not a direction.
- Replacing Inter with the next most common font and calling it fixed.
- Invented numbers, logos or quotes to fill space.
- The page only looks right at desktop width.

## Forbidden actions

- Restyling an existing design system without the person asking.
- Placeholder content (Acme Inc, lorem ipsum, fake testimonials) in anything shipped.
- Removing accessibility features for looks.

## Required from the person

- A yes on a new direction (`DESIGN.md`) before a large visual change.

## Used by

builder (while building UI), verifier (reviewing UI work).
