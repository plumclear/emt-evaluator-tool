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

The page stores nothing. Entries live in memory until Save PDF hands the PDF to the iPad share sheet (or downloads it on a computer). Unsaved sheets set aside with the Forms button also stay in memory only, listed under "Sheets in progress" on the start screen, and are gone when the page is closed or reloaded.
