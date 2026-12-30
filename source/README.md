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

Copy `dist/index.html` over `EMT Evaluator Tool.html`.

Sheets are mirrored to the tab's sessionStorage (key `emt-eval-unsaved-v1`), so an accidental reload does not lose them and a sheet whose PDF was already saved can be reopened and saved again. The start screen lists them under "Sheets in progress" (unsaved, or changed since their PDF) and "Saved sheets". A sheet leaves the store when it is discarded or cleared there, and the browser drops the store when the tab closes. No localStorage, cookies or IndexedDB, and nothing is sent to a server.
