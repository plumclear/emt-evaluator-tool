# EMT Evaluator Tool

Web page evaluators open on an iPad to score EMT practical exams. `public/index.html` is the whole tool.
Each sheet leaves as a PDF through the share sheet. Sheets, unsaved and saved, are also held in that browser tab only (sessionStorage) so an evaluator can get back to them, until they are cleared or the tab is closed. Nothing is sent anywhere unless the county folder relay is switched on (see `source/README.md`).

Source and build notes are in `source/`.

Hosting: a Cloudflare Worker named `emt-evaluator-tool` (see `wrangler.jsonc`) serves `public/` and runs `worker/index.js` for `/api/save`. Cloudflare builds and deploys it on every push to `main` with `npx wrangler deploy`.
