# EMT Evaluator Tool: source

The tool the evaluators use is the single file `EMT Evaluator Tool.html` one folder up.
It is built from the files here.

- `src/forms.js`: every check sheet (rows, points, critical fails) and the Mod/exam menu. Edit this to revise a sheet. Totals and pass marks (70%, rounded up) are worked out from the rows.
- `src/app.js`: the screen (taps, notes, clock, signature, save).
- `src/pdf.js`: draws the PDF so it looks like the paper form.
- `src/core.js`: scoring shared by the screen and the PDF.
- `src/style.css`, `src/index.template.html`: look and page shell.
- `vendor/`: the logo and the jsPDF library (v4.2.1, MIT license) that writes the PDF.

Rebuild after an edit (needs Node.js):

    mkdir -p vendor/package/dist && cp vendor/jspdf.umd.min.js vendor/package/dist/
    node build.mjs        # writes dist/index.html

Copy `dist/index.html` over `EMT Evaluator Tool.html`, and over `public/index.html` in the repository to change the live site.

Sheets are mirrored to the tab's sessionStorage (key `emt-eval-unsaved-v1`), so an accidental reload does not lose them and a sheet whose PDF was already saved can be reopened and saved again. The start screen lists them under "Sheets in progress" (unsaved, or changed since their PDF) and "Saved sheets". A sheet leaves the store when it is discarded or cleared there, and the browser drops the store when the tab closes. No localStorage, cookies or IndexedDB, and nothing is sent to a server.

## Filing PDFs in the county folder

`worker/index.js` (at the repo root) is the Cloudflare Worker. It serves the page from `public/` and answers `/api/save`. When the Worker has the secrets `FLOW_URL` (the HTTP URL of the Power Automate flow that creates the file in SharePoint) and `UPLOAD_CODE` (the evaluator code), Save PDF sends the PDF to `/api/save`, which checks the code and passes the file to the flow. The flow address is never in the page. Without the secrets it answers `configured: false` and Save PDF hands the PDF to the device as before. The secrets are set in the Cloudflare dashboard on the Worker `emt-evaluator-tool` (Settings, Variables and Secrets, type Secret), never in this repository.

The repo root must not hold a `functions` folder beside the page: `wrangler deploy` then takes it for a Pages project and refuses to deploy. `wrangler.jsonc` names the Worker, its entry file and `public/` as the assets folder.

The flow: trigger "When an HTTP request is received" (anyone can trigger, body `{ fileName, pdfBase64 }`), then SharePoint "Create file" with file name `triggerBody()?['fileName']` and content `base64ToBinary(triggerBody()?['pdfBase64'])`, then "Response" with status 200.

Tests: `node source/test/relay.mjs` checks the Worker, `test/central.mjs` checks the page against a stand-in relay.
