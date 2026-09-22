# `src/components/ui` (opt-in)

This project defaults to `src/components` for app-specific components. The
`src/components/ui` folder is an optional shadcn-style home for reusable,
self-contained UI primitives when you choose to adopt that pattern here.

It is fine to keep the defaults as-is. If you do add `src/components/ui`, keep
those components decoupled from app state and context so they can be dropped in
with a single import.

## GatewayFlow

- File: `src/components/ui/gateway-flow.tsx`
- Usage: `import GatewayFlow from "@/components/ui/gateway-flow";`
- This component renders a sandboxed iframe visualization. It has no React
  context dependencies and no Tailwind class conflicts.
- Props are optional; the defaults render a dark, full-bleed flow visualization.

### When to use it

Use it as a page-level background or section accent where a live, subtle motion
layer is wanted without adding canvas code to the main app bundle. It is not a
form or a dashboard widget; it is decorative/viz-only.
