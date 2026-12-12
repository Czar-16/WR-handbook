# WarRoom Project Handbook

A source grounded, offline friendly study site for explaining the WarRoom project in technical interviews. The app is separate from the WarRoom application; it contains a dated text source snapshot and does not import or modify WarRoom at runtime.

## Run locally

```sh
npm install
npm run dev
```

Open http://localhost:3000. The site itself has no backend or database. Study progress, question review marks, quiz scores, annotations, saved text highlights, and the selected theme are stored in this browser's localStorage.

## Draw and annotate

Open the floating toolbar on the right, enable Draw mode, then use the pen, highlighter, or whole-stroke eraser. Strokes are vector points stored per route; text highlights use the selected quote plus nearby text as an anchor. **My Notes** in the sidebar lists saved highlights and links back to them.

- `D` toggles drawing; `P`, `H`, and `E` select pen, highlighter, and eraser.
- `Ctrl/Cmd+Z` undoes; `Ctrl/Cmd+Shift+Z` redoes; `Esc` exits drawing mode.
- On touch devices, use **Scroll** to temporarily let gestures scroll the page, then switch back to Draw mode.
- Export all page annotations as JSON, import a JSON export, or export the current page as a PNG with its annotations.

## Build and deploy

```sh
npm run build
```

Next.js exports a static site to `out/`. You can serve it from any static file host or from a local HTTP server for offline study.

### Cloudflare Workers

The `wr-handbook` Worker serves `out/` directly. In **Workers & Pages → wr-handbook → Settings → Build**, set the build command to `npm run build` and the deploy command to `npx wrangler deploy`. If a previous setup added `npx opennextjs-cloudflare build` to either command, replace it with the corresponding command above. [Cloudflare Static Assets](https://developers.cloudflare.com/workers/static-assets/) · [Workers Builds configuration](https://developers.cloudflare.com/workers/ci-cd/builds/configuration/)

After a local build, use `npx wrangler dev` to preview the exported site or `npx wrangler deploy --dry-run` to verify the deployment configuration.

## Source snapshot

`public/source-files.json` contains text from the WarRoom checkout analyzed on Dec 12, 2026. `public/repository-inventory.json` lists all tracked paths, including binary asset names and sizes. `.env` and binaries are excluded from the text snapshot. The Tech Stack table uses the WarRoom snapshot’s manifest and lockfile. Explanations link to their supporting source, and personal context appears as interview prompts.

To refresh the snapshot from a nearby WarRoom checkout:

```sh
WARROOM_SOURCE=/absolute/path/to/warroom npm run refresh:snapshot
```

The default source path is `../../warroom` relative to this folder. Snapshot refresh only reads the WarRoom repository and writes handbook content under this folder.

## Contents

- Beginner-to-advanced learning path with plain-language explanations and worked examples
- Complete, source-generated inventory of every WarRoom page route and API handler, with methods, access notes, examples, and source links
- Overview, architecture diagrams, stack, full feature guide, data, security, decisions, STAR stories, limitations, and improvements
- Searchable project Q&A with flashcard, hidden answer, review, and shuffle controls
- Multiple choice and short answer quiz with local score history
- Searchable glossary and printable cheatsheet
- Read only source browser with source paths and line numbers
