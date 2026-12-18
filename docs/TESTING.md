# Development verification

The following checks were completed in the development environment:

- TypeScript project check: `node node_modules/typescript/bin/tsc --noEmit` — passed.
- Dice notation parser checks: `1d20+6`, `2d6+3`, `1d8-1`, `1d100`, and `4d4+2` parsed as expected; unsupported `1d3+2`, malformed `2d20+foo`, and negative dice-count `1d6-2d8` were rejected.
- Supplied workbook inspection: `v2.1.9` is present; the importer field mapping was compared with the cached values in `Francois Cindervale.xlsx`. The generated example preset contains the six ability scores, saving throws, 18 skill rows, and four attacks present in that sheet.
- Archive integrity: the delivery ZIP passed `unzip -t`.

A full Vite production bundle and in-browser Owlbear Rodeo session were not run in this environment. The uploaded archive contains a Windows-native esbuild binary, while this build environment is Linux and network access to reinstall the Linux optional dependency was unavailable. The repository lockfile includes the Linux esbuild optional package, and the included GitHub Actions workflow runs `npm ci` and `npm run build` on `ubuntu-latest` when pushed to `main`. Confirm that workflow succeeds before publishing the extension in Owlbear Rodeo.
