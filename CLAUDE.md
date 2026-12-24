# Estimate builder redesign

Prototype for a design exercise: a redesign of Homeforce's estimate builder.

- **Core idea:** the contractor BUILDS the options, the homeowner CHOOSES. This screen is for the contractor, so building fast comes first.
- UI copy, code and commit messages are in English.
- No backend, and no features beyond what was asked. Sending, status changes, sharing, pay over time, AI rewrite, plans and navigation are out of scope.
- Vite, React, TypeScript, Tailwind CSS and Motion. `npm run dev`, `npm run build`.

## Where things are
- `src/estimate.ts`: data, pricing math, `issues()` and the option diff
- `src/store.ts`: the one state both layouts share
- `src/Desktop.tsx`, `src/Phone.tsx`: the two layouts
- `src/Preview.tsx`: what the homeowner sees, never costs, margins or notes
- `src/index.css`: color tokens by role, light and dark

## Working here
- One commit per change, with no co-author or tool attribution.
- Check every change on desktop, at 390 px and in dark mode.
- On phone, costs are hidden by default: the homeowner may be looking at the screen.
- Respect reduced motion, and keep a button for anything a gesture does.
