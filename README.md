# Estimate builder redesign

React, TypeScript, Tailwind CSS and Motion. Design exercise based on two screenshots.

    npm install
    npm run dev

## The idea
The contractor builds the options and the homeowner chooses, so this screen is optimized for building. Every item exists once and says which options include it.

## Where to look
- `src/estimate.ts`: data and pricing math
- `src/Desktop.tsx`, `src/Phone.tsx`: the two layouts, on one shared state
- `src/AddItem.tsx`: the add flow
- `src/Preview.tsx`: the homeowner view
- `src/index.css`: light and dark tokens, named by role

## Notes
- The Better option uses the lines and prices from the screenshots. Good and Best use sample line items chosen to match the totals shown.
- The big system had no cost row in the screenshot. Its cost here is derived from the option's profit.
- Photos are crops of the screenshot. Their names, times and uploaders are sample data.
- An estimate can have one to four options.
- The Screen size switch is only for reviewing. The layout follows the screen width.
- Sending, status changes, sharing photos, pay over time, AI rewrite, plans and navigation are out of scope. Their buttons say so. Images for each option were left out on purpose.
- Preview shows what the homeowner sees: a card and a price for each option, then a grid with the differences first. Choosing one there is only for trying it out. It never includes costs, margins, labor hours or notes.
- Measured items are priced per unit, but their labor hours are for the whole job. Items billed by the hour use that quantity as their labor.
- Items in the same category are alternatives: the preview compares them in one row, named after the category, as long as every option has one. Otherwise each item gets its own row, so a missing or misspelled category never looks like a missing item. The sample price book sets some, and any item can have its own.

## Deploy
Static build, no environment variables. `vercel.json` has the settings.

    npx vercel login
    npx vercel --prod
